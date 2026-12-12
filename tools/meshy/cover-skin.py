#!/usr/bin/env python3
"""Paints bare skin around one spot of a model as cloth, in its base colour texture. Dev-time only.

Used for Elowen (DESIGN.md section 5): the imported model left the side of her chest bare, and every hero is
fully dressed. The skin is found on the mesh, not in the texture: starting from the triangles nearest the seed
point, the fill spreads to neighbouring triangles whose texels are skin coloured, up to `--radius` from the seed.
Those triangles are drawn into a mask in texture space, and the skin coloured texels inside it take the cloth
colour, keeping the texture's light and dark so folds still read. Writes a PNG for `pipeline.mjs pack --texture`.

  python3 -I tools/meshy/cover-skin.py assets-src/elowen/clips.glb assets-src/elowen/covered.png \\
      --seed 0.195,1.37,0.075 --radius 0.11 --cloth 34,60,44 [--seed ... (more spots, each with its own fill)]

Positions are in the GLB's own units (the rigged clips are 1.7 tall, feet at 0, facing +Z).
`--debug out.png` also writes the texture with the mask in red, to check what was taken.
"""
import argparse
import io
import json
import struct
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

COMPONENT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
WIDTH = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def read_glb(path):
    data = open(path, 'rb').read()
    json_length = struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:20 + json_length])
    bin_start = 20 + json_length + 8
    return doc, data[bin_start:bin_start + struct.unpack_from('<I', data, bin_start - 8)[0]]


def accessor(doc, buf, index):
    a = doc['accessors'][index]
    view = doc['bufferViews'][a['bufferView']]
    offset = view.get('byteOffset', 0) + a.get('byteOffset', 0)
    dtype, width = np.dtype(COMPONENT[a['componentType']]), WIDTH[a['type']]
    stride = view.get('byteStride')
    if stride and stride != dtype.itemsize * width:
        rows = np.frombuffer(buf, np.uint8, count=stride * a['count'], offset=offset).reshape(a['count'], stride)
        return rows[:, :dtype.itemsize * width].copy().view(dtype).reshape(a['count'], width)
    return np.frombuffer(buf, dtype, count=a['count'] * width, offset=offset).reshape(a['count'], width)


def base_colour(doc, buf):
    texture = doc['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']
    view = doc['bufferViews'][doc['images'][doc['textures'][texture]['source']]['bufferView']]
    start = view.get('byteOffset', 0)
    return Image.open(io.BytesIO(buf[start:start + view['byteLength']])).convert('RGB')


def is_skin(rgb):
    """Pale and warm: red above blue and green. The hair is as pale but neutral or lilac, the cloth is darker."""
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    top, bottom = rgb.max(-1), rgb.min(-1)
    return (top > 150) & (top - bottom < 75) & (r - b >= 8) & (r - g >= 4)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('glb')
    ap.add_argument('out')
    ap.add_argument('--seed', action='append', required=True, help='x,y,z of a bare spot')
    ap.add_argument('--radius', type=float, default=0.1)
    ap.add_argument('--cloth', default='34,60,44', help='r,g,b of the cloth')
    ap.add_argument('--debug')
    args = ap.parse_args()

    doc, buf = read_glb(args.glb)
    prim = doc['meshes'][0]['primitives'][0]
    pos = accessor(doc, buf, prim['attributes']['POSITION']).astype(np.float64)
    uv = accessor(doc, buf, prim['attributes']['TEXCOORD_0']).astype(np.float64)
    tris = accessor(doc, buf, prim['indices']).reshape(-1, 3).astype(np.int64)
    image = base_colour(doc, buf)
    tex = np.asarray(image).astype(np.int32)
    h, w = tex.shape[:2]

    # A triangle's colour: the mean of its texels at the corners and the centre.
    samples = np.concatenate([uv[tris], uv[tris].mean(1, keepdims=True)], 1)
    px = np.clip((samples[..., 0] * w).astype(int), 0, w - 1)
    py = np.clip((samples[..., 1] * h).astype(int), 0, h - 1)
    skin_tri = is_skin(tex[py, px].mean(1))
    centre = pos[tris].mean(1)

    # Neighbours share an edge once vertices split at texture seams are welded by position.
    key = np.round(pos / 1e-5).astype(np.int64)
    _, weld = np.unique(key, axis=0, return_inverse=True)
    weld = weld.reshape(-1)
    edges = {}
    for t, (a, b, c) in enumerate(weld[tris]):
        for e in ((a, b), (b, c), (c, a)):
            edges.setdefault((min(e), max(e)), []).append(t)
    neighbours = [[] for _ in range(len(tris))]
    for ts in edges.values():
        for t in ts:
            neighbours[t].extend(x for x in ts if x != t)

    taken = np.zeros(len(tris), bool)
    for seed_text in args.seed:
        seed = np.array([float(v) for v in seed_text.split(',')])
        near = np.linalg.norm(centre - seed, axis=1)
        start = [int(t) for t in np.argsort(near)[:12] if skin_tri[t]]
        if not start:
            sys.exit(f'no skin near {seed_text}')
        stack = start
        while stack:
            t = stack.pop()
            if taken[t] or not skin_tri[t] or near[t] > args.radius:
                continue
            taken[t] = True
            stack.extend(neighbours[t])
        print(f'seed {seed_text}: {int(taken.sum())} triangles so far')

    mask = Image.new('L', (w, h), 0)
    draw = ImageDraw.Draw(mask)
    for t in np.nonzero(taken)[0]:
        draw.polygon([(u * w, v * h) for u, v in uv[tris[t]]], fill=255)
    mask = mask.filter(ImageFilter.MaxFilter(7))  # cover the seams and the bleed around each chart
    inside = (np.asarray(mask) > 0) & is_skin(tex)

    # Keep the light and dark of the skin, smoothed so small marks go, as the shading of the cloth.
    luma = np.asarray(image.convert('L').filter(ImageFilter.GaussianBlur(5))).astype(np.float64)
    shade = np.clip(luma / max(1.0, luma[inside].mean()), 0.7, 1.2)
    cloth = np.array([float(v) for v in args.cloth.split(',')])
    out = tex.astype(np.float64)
    out[inside] = cloth * shade[inside][:, None]
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(args.out)
    print(f'{int(inside.sum())} texels painted -> {args.out}')
    if args.debug:
        dbg = tex.copy()
        dbg[inside] = [255, 0, 0]
        Image.fromarray(dbg.astype(np.uint8)).save(args.debug)


if __name__ == '__main__':
    main()
