#!/usr/bin/env python3
"""Moves skin weight off the arm bones where it does not belong, and pins held props to a hand.

Meshy's auto-rig sometimes weights a long cape, hair or a quiver to the arms, so the cloth lifts
like a sail whenever the arms rise. This rewrites JOINTS_0/WEIGHTS_0 in place (same layout, same
file size) from a small JSON config:

  chains  each arm: the bones whose position draws the limb ("bones", shoulder to hand), the joints
          whose weight may move ("weighted"), and how far the last bone reaches past the hand.
  keep    [inner, outer] in metres: arm weight within `inner` of the limb stays, past `outer` it
          moves to the body, and it fades between.
  body    [[joint, height], ...] in rising height: moved weight goes to the body joint for the
          vertex's height, blended between the two nearest.
  rigid   held props: every vertex within radius[0] of a polyline (and inside `min`/`max` when
          given) is weighted fully to `joint`, fading back over radius[1]. Without `joint` the prop
          keeps the rig's own weights instead (a bow spread over the arm bones may hold its pose
          better than one fixed to the hand).
  skin    {"min_top", "max_gb", "min_rg"}: a vertex whose texel is this bright and this pink is bare
          skin and keeps all its weight (moving it stretches an arm's skin into a web under the arm).
  smooth  rounds of averaging over the mesh where moved weight meets kept weight, so the stretch
          spreads over a band instead of one row of triangles.

Positions are the bind pose in the mesh's own units, read from the skin's inverse bind matrices.

  python3 -I tools/meshy/reweight.py <in.glb> <out.glb> --config tools/meshy/reweight/<id>.json

Stats go to stdout. Input and output may be the same file only if you keep a copy of the original.
"""
import argparse
import io
import json
import struct

import numpy as np

COMP = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NCOMP = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def read_glb(path):
    data = bytearray(open(path, 'rb').read())
    n = struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(bytes(data[20:20 + n]))
    return data, doc, 20 + n + 8


def view_of(doc, data, bin_start, index):
    """The accessor's array, and where its bytes start in the file (tightly packed views only)."""
    a = doc['accessors'][index]
    v = doc['bufferViews'][a['bufferView']]
    dt = np.dtype(COMP[a['componentType']])
    k = NCOMP[a['type']]
    if v.get('byteStride') not in (None, dt.itemsize * k):
        raise SystemExit(f'accessor {index} is interleaved; not supported')
    start = bin_start + v.get('byteOffset', 0) + a.get('byteOffset', 0)
    arr = np.frombuffer(bytes(data[start:start + a['count'] * k * dt.itemsize]), dt).reshape(a['count'], k)
    return arr, start, a


def seg_dist(p, a, b):
    v = b - a
    t = np.clip(((p - a) @ v) / max(v @ v, 1e-12), 0, 1)
    return np.linalg.norm(p - (a + t[:, None] * v), axis=1)


def poly_dist(p, pts):
    pts = np.asarray(pts, float)
    return np.min([seg_dist(p, pts[i], pts[i + 1]) for i in range(len(pts) - 1)], axis=0)


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('src')
    ap.add_argument('out')
    ap.add_argument('--config', required=True)
    args = ap.parse_args()
    cfg = json.load(open(args.config))

    data, doc, bin_start = read_glb(args.src)
    skin = doc['skins'][0]
    names = [doc['nodes'][n]['name'] for n in skin['joints']]
    jid = {name: i for i, name in enumerate(names)}
    ibm, _, _ = view_of(doc, data, bin_start, skin['inverseBindMatrices'])
    bind = np.array([np.linalg.inv(m.reshape(4, 4).T)[:3, 3] for m in ibm.astype(np.float64)])

    prim = doc['meshes'][0]['primitives'][0]
    pos, _, _ = view_of(doc, data, bin_start, prim['attributes']['POSITION'])
    pos = pos.astype(np.float64)
    joints, jstart, ja = view_of(doc, data, bin_start, prim['attributes']['JOINTS_0'])
    weights, wstart, wa = view_of(doc, data, bin_start, prim['attributes']['WEIGHTS_0'])
    if wa['componentType'] != 5126:
        raise SystemExit('only float weights are supported')
    n = len(pos)
    # Vertices at one position are one point of the surface (UV seams split them); edges join points.
    _, weld = np.unique(np.round(pos, 5), axis=0, return_inverse=True)
    weld = weld.ravel()
    tri = weld[np.asarray(view_of(doc, data, bin_start, prim['indices'])[0], np.int64).reshape(-1, 3)]
    edges = np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]])
    edges = np.unique(np.sort(edges, 1), axis=0)
    edges = edges[edges[:, 0] != edges[:, 1]]
    m = weld.max() + 1
    deg = np.bincount(edges.ravel(), minlength=m)

    def neighbour_share(flag):
        acc = np.zeros(m)
        np.add.at(acc, edges[:, 0], flag[edges[:, 1]])
        np.add.at(acc, edges[:, 1], flag[edges[:, 0]])
        return acc / np.maximum(deg, 1)

    skin = np.zeros(n, bool)
    if 'skin' in cfg:
        from PIL import Image
        mat = doc['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']
        img = doc['images'][doc['textures'][mat]['source']]
        v = doc['bufferViews'][img['bufferView']]
        tex = np.asarray(Image.open(io.BytesIO(bytes(data[bin_start + v.get('byteOffset', 0):bin_start + v.get('byteOffset', 0) + v['byteLength']]))).convert('RGB')).astype(int)
        uv, _, _ = view_of(doc, data, bin_start, prim['attributes']['TEXCOORD_0'])
        th, tw = tex.shape[:2]
        c = tex[np.clip((uv[:, 1] % 1) * th, 0, th - 1).astype(int), np.clip((uv[:, 0] % 1) * tw, 0, tw - 1).astype(int)]
        k = cfg['skin']
        raw = (c.max(1) >= k['min_top']) & (c[:, 1] - c[:, 2] <= k['max_gb']) & (c[:, 0] - c[:, 1] >= k['min_rg'])
        # Pale cloth has skin-coloured flecks: open the mask (shrink, then grow back inside the raw
        # mask) so only patches of skin remain.
        raw_p = np.zeros(m, bool)
        np.logical_or.at(raw_p, weld, raw)
        p = raw_p.copy()
        for _ in range(k.get('open', 2)):
            p &= neighbour_share(p.astype(float)) >= 0.75
        for _ in range(k.get('open', 2)):
            p |= raw_p & (neighbour_share(p.astype(float)) > 0)
        skin = p[weld]
    # Dense weight table: one column per joint.
    dense = np.zeros((n, len(names)))
    np.add.at(dense, (np.repeat(np.arange(n), 4), joints.astype(np.int64).ravel()), weights.astype(np.float64).ravel())
    before = dense.copy()

    # 1. Arm weight far from its limb moves to the body.
    heights = np.array([h for _, h in cfg['body']])
    body_ids = [jid[j] for j, _ in cfg['body']]
    inner, outer = cfg['keep']
    moved_total = 0.0
    arm_core = np.zeros(n, bool)
    for chain in cfg['chains']:
        bones = [bind[jid[b]] for b in chain['bones']]
        tip = bones[-1] + chain['reach'] * (bones[-1] - bones[-2]) / np.linalg.norm(bones[-1] - bones[-2])
        d = poly_dist(pos, bones + [tip])
        go = smoothstep(inner, outer, d)
        go[skin] = 0
        cols = [jid[j] for j in chain['weighted']]
        arm_core |= (go == 0) & (dense[:, cols].sum(1) > 0.5)
        moved = dense[:, cols] * go[:, None]
        dense[:, cols] -= moved
        amount = moved.sum(1)
        moved_total += amount.sum()
        # Share between the two body joints around the vertex's height.
        y = pos[:, 1]
        k = np.clip(np.searchsorted(heights, y) - 1, 0, len(heights) - 2)
        t = np.clip((y - heights[k]) / (heights[k + 1] - heights[k]), 0, 1)
        for i in range(n):
            if amount[i] > 0:
                dense[i, body_ids[k[i]]] += amount[i] * (1 - t[i])
                dense[i, body_ids[k[i] + 1]] += amount[i] * t[i]

    # 2. Held props follow one joint rigidly.
    pinned = np.zeros(n, bool)
    for prop in cfg.get('rigid', []):
        d = np.min([poly_dist(pos, line) for line in prop['lines']], axis=0)
        r0, r1 = prop['radius']
        s = 1 - smoothstep(r0, r1, d)
        lo = np.array(prop.get('min', [-1e9] * 3))
        hi = np.array(prop.get('max', [1e9] * 3))
        s[~np.all((pos >= lo) & (pos <= hi), axis=1)] = 0
        if 'joint' in prop:
            target = np.zeros(len(names))
            target[jid[prop['joint']]] = 1
        else:
            target = before
        dense = dense * (1 - s[:, None]) + target * s[:, None]
        pinned |= s > 0.5

    # 3. Smooth the seams. Where cloth that now follows the body meets an arm or a prop, one row of
    # triangles would take all the stretch; averaging over the mesh spreads it across a band instead.
    # Only vertices that had arm weight move; the arm core, the pinned props and everything else hold.
    rounds = cfg.get('smooth', 0)
    if rounds:
        arm_cols = sorted({jid[j] for c in cfg['chains'] for j in c['weighted']})
        free_v = (before[:, arm_cols].sum(1) > 0.01) & ~pinned & ~arm_core & ~skin
        free = np.zeros(m, bool)
        np.logical_or.at(free, weld, free_v)
        fixed_any = np.zeros(m, bool)
        np.logical_or.at(fixed_any, weld, ~free_v)
        free &= ~fixed_any  # a welded point shared with a held vertex holds
        w_welded = np.zeros((m, len(names)))
        count = np.bincount(weld, minlength=m)[:, None]
        np.add.at(w_welded, weld, dense)
        w_welded /= count
        for _ in range(rounds):
            acc = np.zeros_like(w_welded)
            np.add.at(acc, edges[:, 0], w_welded[edges[:, 1]])
            np.add.at(acc, edges[:, 1], w_welded[edges[:, 0]])
            avg = acc / np.maximum(deg, 1)[:, None]
            w_welded[free] = 0.5 * w_welded[free] + 0.5 * avg[free]
        dense[free[weld]] = w_welded[weld][free[weld]]

    # 4. Back to four influences per vertex, renormalised.
    top = np.argsort(-dense, axis=1)[:, :4]
    w = np.take_along_axis(dense, top, axis=1)
    w /= w.sum(1, keepdims=True)
    top[w == 0] = 0
    changed = np.abs(np.take_along_axis(before, top, 1) - w).max(1) > 1e-4
    data[jstart:jstart + joints.nbytes] = top.astype(joints.dtype).tobytes()
    data[wstart:wstart + weights.nbytes] = w.astype(np.float32).tobytes()
    open(args.out, 'wb').write(data)
    print(f'skin vertices held {int(skin.sum())}')
    print(f'vertices {n}, changed {int(changed.sum())}, arm weight moved {moved_total:.0f}, pinned to a prop {int(pinned.sum())}')


if __name__ == '__main__':
    main()
