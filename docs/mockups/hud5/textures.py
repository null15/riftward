#!/usr/bin/env python3
"""
Bakes the round 5 materials into tex/. Everything is drawn here from noise and geometry (numpy and PIL); no
reference pixels. Two skins share one set of shapes:

  graphite (gr-*)  round 4's 01, the pick: cleaved slate with strata and hairlines, teal accent in CSS;
  gunmetal (gm-*)  round 4's 07: brushed dark metal, lime accent in CSS.

Tiling textures (each wraps without a seam):
  gr-body  the frame material of every panel (512 px);
  gr-well  the dark well that holds words and numbers, never flat black (256 px);
  gr-face  the face of a button or slot, a shade lighter than the body (256 px);
  gr-strip a title strip, brushed along its length (512 x 64);
  grain    a mid-grey grain that CSS lays over a colour (background-blend-mode), so even a bar fill is a material;
  gm-body, gm-face, gm-well  the gunmetal set; gm-brushed and gm-frame are round 4's variant 07 body and cut-corner
                             frame (docs/mockups/hud4/tex/v07-*.webp), copied, not baked here.

Shaped consoles (RGBA, drawn at their size on a 1920 x 1080 screen): a silhouette, lit as a height field from the
top left, so every edge has a bevel and a dark outer line, with the body texture inside. A real build would cut
them into three slices (two ends and a middle that stretches).
  console-a      layout A, the full-width Warcraft-style console with a raised crown in the middle;
  console-b      layout B, the compact centre dock with raised shoulders;
  console-h      the hero card that replaces the dock when a hero is selected (a tower for her portrait);
  console-b-gm   console-b in gunmetal (frame 11).

Run: python3 docs/mockups/hud5/textures.py
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
TEX = os.path.join(HERE, 'tex')
os.makedirs(TEX, exist_ok=True)
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(HERE, '..', 'hud2'))
from textures import noise  # noqa: E402  (tileable value noise, shared since round 2)


def save(name, rgb, alpha=None):
    rgb = np.clip(rgb, 0, 255).astype(np.uint8)
    img = Image.fromarray(rgb, 'RGB') if alpha is None else Image.fromarray(np.dstack([rgb, np.clip(alpha, 0, 255).astype(np.uint8)]), 'RGBA')
    img.save(os.path.join(TEX, name), lossless=True, method=6)  # lossy WebP flattens dark grain
    print(name, rgb.shape[1], 'x', rgb.shape[0])


def tint(base, v):
    return np.array(base, float)[None, None, :] * v[..., None]


def grain(h, w, seed, s=1.0):
    return np.random.default_rng(seed).normal(0, s, (h, w))


def stretched(n, seed, sy, sx, scale=1.0, octaves=3):
    """Tileable noise of size n, stretched sy times vertically and sx times horizontally."""
    h, w = n // sy, n // sx
    g = noise(h, w, seed, scale * min(h, w) / n, octaves)
    ys = np.arange(n) / sy; xs = np.arange(n) / sx
    y0 = np.floor(ys).astype(int); x0 = np.floor(xs).astype(int)
    fy = (ys - y0)[:, None]; fx = (xs - x0)[None, :]
    a = g[y0 % h][:, x0 % w]; b = g[y0 % h][:, (x0 + 1) % w]
    c = g[(y0 + 1) % h][:, x0 % w]; d = g[(y0 + 1) % h][:, (x0 + 1) % w]
    return a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy


def wrapped(n, draw, blur=0.0):
    """Draws on a 3 x 3 tiled canvas and keeps the centre, so marks wrap across the edges."""
    big = Image.new('L', (3 * n, 3 * n), 0)
    draw(ImageDraw.Draw(big), n)
    if blur:
        big = big.filter(ImageFilter.GaussianBlur(blur))
    return np.asarray(big.crop((n, n, 2 * n, 2 * n))).astype(float) / 255


def graphite_value(n, seed):
    """Cleaved graphite: strata along x, a cloud, fine grain and a few bright cleavage hairlines."""
    strata = stretched(n, seed, 1, 8, 1.0, 3) - 0.5
    cloud = noise(n, n, seed + 1, 6, 3) - 0.5
    rng = np.random.default_rng(seed + 2)

    def cleave(d, n):
        for _ in range(int(9 * (n / 256) ** 2)):
            y = rng.uniform(0, n); x = rng.uniform(0, n); L = rng.uniform(40, 150)
            for oy in (0, n, 2 * n):
                for ox in (0, n, 2 * n):
                    d.line([(x + ox, y + oy), (x + L + ox, y + oy + rng.uniform(-2, 2))], fill=255, width=1)
    lines = wrapped(n, cleave, 0.4)
    return 1 + strata * 0.3 + cloud * 0.2 + grain(n, n, seed + 3) * 0.05 + lines * 0.35


def brushed_value(n, seed):
    brush = stretched(n, seed, 1, 32, 1.0, 2) - 0.5
    return 1 + brush * 0.22 + grain(n, n, seed + 1) * 0.03 + (noise(n, n, seed + 2, 6, 2) - 0.5) * 0.08


def tiles():
    save('gr-body.webp', tint((33, 38, 45), graphite_value(512, 101)))
    # The well: darker and finer, with a faint mottle so it never reads as a flat black.
    n = 256
    v = 1 + (noise(n, n, 111, 5, 4) - 0.5) * 0.22 + grain(n, n, 112) * 0.06 + (stretched(n, 113, 1, 6, 1.0, 2) - 0.5) * 0.12
    save('gr-well.webp', tint((17, 20, 24), v))
    save('gr-face.webp', tint((44, 50, 58), graphite_value(256, 121) * 0.5 + 0.5))
    h, w = 64, 512
    brush = stretched(512, 131, 1, 16, 1.0, 2)[:h] - 0.5
    save('gr-strip.webp', tint((42, 49, 58), np.linspace(1.16, 0.9, h)[:, None] + brush * 0.16 + grain(h, w, 132, 0.025)))
    # Grain for coloured fills: mean 128, so `overlay` keeps the colour and adds the material.
    v = 128 + (noise(n, n, 141, 4, 3) - 0.5) * 40 + grain(n, n, 142) * 9 + (stretched(n, 143, 1, 12, 1.0, 2) - 0.5) * 20
    save('grain.webp', np.dstack([v, v, v]))
    # Gunmetal.
    save('gm-body.webp', tint((54, 58, 62), brushed_value(256, 701)))
    save('gm-face.webp', tint((66, 71, 76), brushed_value(256, 711)))
    v = 1 + (noise(n, n, 721, 5, 3) - 0.5) * 0.18 + grain(n, n, 722) * 0.05 + (stretched(n, 723, 1, 24, 1.0, 2) - 0.5) * 0.12
    save('gm-well.webp', tint((21, 23, 25), v))


def lit_slab(w, h, poly, body, groove=None, S=2, light=(-0.55, -0.8)):
    """A slab of `body` (a tiling texture array) in the silhouette `poly`, lit as a height field.

    The mask is blurred into a rounded height, its gradient is lit from the top left, and the outer edge gets a
    dark line. `groove` (another polygon) is cut in as a thin recessed line, the divider of the owner's three
    layers (frame, divider, well)."""
    big = Image.new('L', (w * S, h * S), 0)
    ImageDraw.Draw(big).polygon([(x * S, y * S) for x, y in poly], fill=255)
    mask = np.asarray(big.resize((w, h), Image.LANCZOS)).astype(float) / 255
    height = np.asarray(Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3.2))).astype(float) / 255
    gy, gx = np.gradient(height)
    lx, ly = light
    shade = -(gx * lx + gy * ly) * 9.0  # positive on edges that face the light
    th, tw = body.shape[:2]
    tex = np.tile(body, (h // th + 1, w // tw + 1, 1))[:h, :w].astype(float)
    rgb = tex * (1 + np.clip(shade, -0.6, 0.9))[..., None]
    if groove is not None:
        g = Image.new('L', (w * S, h * S), 0)
        ImageDraw.Draw(g).line([(x * S, y * S) for x, y in groove + groove[:1]], fill=255, width=2 * S)
        g = np.asarray(g.resize((w, h), Image.LANCZOS)).astype(float) / 255
        lip = np.roll(g, 1, axis=0)  # a lit lower lip under the groove
        rgb = rgb * (1 - 0.55 * g)[..., None] + (lip * (1 - g) * 22)[..., None]
    # Dark outer line: the mask's rim.
    eroded = np.asarray(Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3))).astype(float) / 255
    rim = np.clip(mask - eroded, 0, 1)
    rgb = rgb * (1 - 0.75 * rim)[..., None]
    alpha = mask * 255
    return rgb, alpha


def inset(poly, d):
    """Moves every vertex of a convex-ish outline d pixels towards the centroid's side (good enough for these
    gentle shapes, whose vertices are all on the outer hull)."""
    cx = sum(p[0] for p in poly) / len(poly); cy = sum(p[1] for p in poly) / len(poly)
    out = []
    for x, y in poly:
        dx, dy = cx - x, cy - y
        out.append((x + d * np.sign(dx) if abs(dx) > 1 else x, y + d * np.sign(dy) if abs(dy) > 1 else y))
    return out


def consoles():
    gr = np.asarray(Image.open(os.path.join(TEX, 'gr-body.webp')).convert('RGB')).astype(float)
    gm = np.asarray(Image.open(os.path.join(TEX, 'gm-brushed.webp')).convert('RGB')).astype(float)

    # Layout A: full width, 248 tall; the base's top edge at y 48, a crown rising to y 0 between x 600 and 1320.
    w, h = 1920, 248
    a = [(0, 52), (560, 52), (600, 8), (612, 0), (1308, 0), (1320, 8), (1360, 52), (1920, 52), (1920, h), (0, h)]
    rgb, al = lit_slab(w, h, a, gr, groove=[(10, 62), (566, 62), (606, 16), (1314, 16), (1354, 62), (1910, 62), (1910, h - 6), (10, h - 6)])
    save('console-a.webp', rgb, al)

    # Layout B: the compact dock, 1120 x 232; shoulders at both ends rise 24 px above the middle's top edge.
    w, h = 1120, 232
    b = [(0, 22), (14, 8), (22, 0), (248, 0), (264, 24), (856, 24), (872, 0), (1098, 0), (1106, 8), (1120, 22), (1120, h), (0, h)]
    groove = [(10, 26), (26, 10), (244, 10), (258, 34), (862, 34), (876, 10), (1094, 10), (1110, 26), (1110, h - 8), (10, h - 8)]
    rgb, al = lit_slab(w, h, b, gr, groove=groove)
    save('console-b.webp', rgb, al)
    rgb, al = lit_slab(w, h, b, gm, groove=groove)
    save('console-b-gm.webp', rgb, al)

    # The hero card: 1280 x 312, a tower for her portrait on the left rising 40 px above the rest.
    w, h = 1280, 312
    c = [(0, 14), (14, 0), (300, 0), (314, 14), (322, 40), (1262, 40), (1280, 58), (1280, h), (0, h)]
    groove = [(10, 18), (18, 10), (296, 10), (306, 22), (314, 50), (1258, 50), (1270, 62), (1270, h - 8), (10, h - 8)]
    rgb, al = lit_slab(w, h, c, gr, groove=groove)
    save('console-h.webp', rgb, al)


if __name__ == '__main__':
    tiles()
    consoles()
