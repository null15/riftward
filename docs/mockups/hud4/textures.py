#!/usr/bin/env python3
"""
Bakes the textures of the round 4 variants into tex/, one or two per variant
(vNN-*.webp). The base (round 3 skin B) reuses ../hud3/tex/sl-*.webp, which
build.py finds by itself. Every body texture tiles. Frames that are not plain
lines are drawn as their own tileable texture and shown through a transparent
border (background: body padding-box, frame border-box), or as a nine-slice
(border-image) where the corners are cut, so none needs clip-path or a filter.

Run: python3 docs/mockups/hud4/textures.py [vNN ...]
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
TEX = os.path.join(HERE, 'tex')
os.makedirs(TEX, exist_ok=True)
sys.dont_write_bytecode = True  # keep ../hud2 free of __pycache__
sys.path.insert(0, os.path.join(HERE, '..', 'hud2'))
from textures import noise  # noqa: E402  (tileable value noise, shared with round 2)


def save(name, rgb, alpha=None):
    rgb = np.clip(rgb, 0, 255).astype(np.uint8)
    if alpha is None:
        img = Image.fromarray(rgb, 'RGB')
    else:
        img = Image.fromarray(np.dstack([rgb, np.clip(alpha, 0, 255).astype(np.uint8)]), 'RGBA')
    img.save(os.path.join(TEX, name), lossless=True, quality=100, method=6)  # lossy WebP flattens dark grain
    print(name, rgb.shape[1], 'x', rgb.shape[0])


def tint(base, v):
    return np.array(base, float)[None, None, :] * v[..., None]


def stretched(n, seed, sy, sx, scale=1.0, octaves=3):
    """Tileable noise of size n, stretched sy times vertically and sx times horizontally (wrapping)."""
    h, w = n // sy, n // sx
    g = noise(h, w, seed, scale * min(h, w) / n, octaves)
    ys = np.arange(n) / sy; xs = np.arange(n) / sx
    y0 = np.floor(ys).astype(int); x0 = np.floor(xs).astype(int)
    fy = (ys - y0)[:, None]; fx = (xs - x0)[None, :]
    a = g[y0 % h][:, x0 % w]; b = g[y0 % h][:, (x0 + 1) % w]
    c = g[(y0 + 1) % h][:, x0 % w]; d = g[(y0 + 1) % h][:, (x0 + 1) % w]
    return a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy


def grain(n, seed, s=1.0, m=None):
    return np.random.default_rng(seed).normal(0, s, (n, m or n))


def wrapped_layer(n, draw, blur=0.0, mode='L'):
    """Draws on a 3x3 tiled canvas and keeps the centre, so marks wrap across the edges."""
    big = Image.new(mode, (3 * n, 3 * n), 0)
    draw(ImageDraw.Draw(big), n)
    if blur:
        big = big.filter(ImageFilter.GaussianBlur(blur))
    return np.asarray(big.crop((n, n, 2 * n, 2 * n))).astype(float) / 255


def v01():
    """Graphite, cleaved: the pick's slate with visible strata, a fine grain and a few bright cleavage hairlines."""
    n = 256
    strata = stretched(n, 101, 1, 8, 1.0, 3) - 0.5
    cloud = noise(n, n, 102, 6, 3) - 0.5
    rng = np.random.default_rng(103)

    def cleave(d, n):
        for _ in range(9):
            y = rng.uniform(0, n); x = rng.uniform(0, n); L = rng.uniform(40, 140)
            for oy in (0, n, 2 * n):
                for ox in (0, n, 2 * n):
                    d.line([(x + ox, y + oy), (x + L + ox, y + oy + rng.uniform(-2, 2))], fill=255, width=1)
    lines = wrapped_layer(n, cleave, 0.4)
    v = 1 + strata * 0.16 + cloud * 0.12 + grain(n, 104) * 0.03 + lines * 0.22
    save('v01-body.webp', tint((33, 38, 45), v))
    h, w = 48, 512
    brush = stretched(512, 105, 1, 16, 1.0, 2)[:h] - 0.5
    ramp = np.linspace(1.2, 0.9, h)[:, None]
    save('v01-strip.webp', tint((42, 49, 58), ramp + brush * 0.16 + grain(h, 106, 0.025, w)))


def v02():
    """Frost: pale blue-grey slate with rime crystals (bright specks with short rays) and a steel-blue strip."""
    n = 256
    cloud = noise(n, n, 201, 5, 4) - 0.5
    rng = np.random.default_rng(202)

    def specks(d, n):
        for _ in range(140):
            x, y = rng.uniform(0, n, 2); r = rng.uniform(1.0, 2.6); a = rng.uniform(0, np.pi)
            for oy in (0, n, 2 * n):
                for ox in (0, n, 2 * n):
                    cx, cy = x + ox, y + oy
                    for k in range(3):
                        t = a + k * np.pi / 3
                        d.line([(cx - r * np.cos(t), cy - r * np.sin(t)), (cx + r * np.cos(t), cy + r * np.sin(t))], fill=120, width=1)
                    d.point((cx, cy), fill=200)
    ice = wrapped_layer(n, specks, 0.3)
    v = 1 + cloud * 0.08 + grain(n, 203) * 0.018
    rgb = tint((178, 192, 206), v) + ice[..., None] * np.array([60, 58, 50])[None, None, :]
    save('v02-body.webp', rgb)
    h, w = 48, 512
    brush = stretched(512, 204, 1, 16, 1.0, 2)[:h] - 0.5
    ramp = np.linspace(1.15, 0.88, h)[:, None]
    save('v02-strip.webp', tint((58, 84, 112), ramp + brush * 0.14 + grain(h, 205, 0.02, w)))


def v03():
    """Basalt: near-black volcanic rock with vesicles (pits darker at the top, a lit lower lip) and a sawn strip."""
    n = 256
    cloud = noise(n, n, 301, 4, 4) - 0.5
    rng = np.random.default_rng(302)
    pits = [(rng.uniform(0, n), rng.uniform(0, n), rng.uniform(1.2, 4.5)) for _ in range(160)]

    def dark(d, n):
        for x, y, r in pits:
            for oy in (0, n, 2 * n):
                for ox in (0, n, 2 * n):
                    d.ellipse([x + ox - r, y + oy - r * 0.8, x + ox + r, y + oy + r * 0.8], fill=255)

    def lip(d, n):
        for x, y, r in pits:
            for oy in (0, n, 2 * n):
                for ox in (0, n, 2 * n):
                    d.arc([x + ox - r, y + oy - r * 0.8 + 1, x + ox + r, y + oy + r * 0.8 + 1], 20, 160, fill=255, width=1)
    hole = wrapped_layer(n, dark, 0.5); rim = wrapped_layer(n, lip, 0.4)
    v = 1 + cloud * 0.2 + grain(n, 303) * 0.06 - hole * 0.38 + rim * 0.4
    save('v03-body.webp', tint((30, 28, 30), v))
    h, w = 48, 512
    saw = stretched(512, 304, 1, 32, 1.0, 1)[:h] - 0.5
    ramp = np.linspace(1.15, 0.85, h)[:, None]
    save('v03-strip.webp', tint((44, 40, 42), ramp + saw * 0.2 + grain(h, 305, 0.04, w)))


def v04():
    """Verdigris: a dark green-grey slate body, and a copper edge with patina blooms for the frame band."""
    n = 256
    cloud = noise(n, n, 401, 6, 4) - 0.5
    save('v04-body.webp', tint((31, 38, 38), 1 + cloud * 0.18 + grain(n, 402) * 0.03))
    m = 128
    patina = noise(m, m, 403, 1.0, 4)
    p = np.clip((patina - 0.46) * 5, 0, 1)
    speck = np.clip(grain(m, 404) * 0.5 + 0.5, 0, 1)
    copper = tint((168, 98, 56), 1 + (noise(m, m, 405, 1, 3) - 0.5) * 0.5 + grain(m, 406) * 0.05)
    green = tint((78, 150, 132), 1 + (speck - 0.5) * 0.14)
    save('v04-edge.webp', copper * (1 - p[..., None]) + green * p[..., None])


def v05():
    """Obsidian: black volcanic glass with faint conchoidal ripples (rings round a few wrapped centres)."""
    n = 256
    yy, xx = np.mgrid[0:n, 0:n].astype(float)
    rip = np.zeros((n, n))
    rng = np.random.default_rng(501)
    for _ in range(4):
        cx, cy = rng.uniform(0, n, 2)
        dx = np.minimum(abs(xx - cx), n - abs(xx - cx)); dy = np.minimum(abs(yy - cy), n - abs(yy - cy))
        d = np.hypot(dx, dy)
        rip += np.sin(d / rng.uniform(5, 9)) * np.exp(-d / 70)
    v = 1 + rip * 0.22 + (noise(n, n, 502, 6, 3) - 0.5) * 0.14 + grain(n, 503) * 0.025
    save('v05-body.webp', tint((17, 15, 23), v))


def v06():
    """Limestone: pale warm stone with pores and a few fossil shell flecks, for the frames and title strips."""
    n = 256
    cloud = noise(n, n, 601, 5, 4) - 0.5
    rng = np.random.default_rng(602)

    def pores(d, n):
        for _ in range(420):
            x, y = rng.uniform(0, n, 2); r = rng.uniform(0.5, 1.6)
            for oy in (0, n, 2 * n):
                for ox in (0, n, 2 * n):
                    d.ellipse([x + ox - r, y + oy - r, x + ox + r, y + oy + r], fill=255)

    def shells(d, n):
        for _ in range(10):
            x, y = rng.uniform(0, n, 2); r = rng.uniform(3, 7); a = rng.uniform(0, 360)
            for oy in (0, n, 2 * n):
                for ox in (0, n, 2 * n):
                    d.arc([x + ox - r, y + oy - r, x + ox + r, y + oy + r], a, a + 200, fill=255, width=1)
    v = 1 + cloud * 0.07 + grain(n, 603) * 0.025 - wrapped_layer(n, pores, 0.4) * 0.22 - wrapped_layer(n, shells, 0.3) * 0.16
    save('v06-stone.webp', tint((198, 191, 176), v))


def v07():
    """Gunmetal: brushed dark metal, and a nine-slice frame with cut corners and a bevel (border-image, 64 px, slice 14)."""
    n = 256
    brush = stretched(n, 701, 1, 32, 1.0, 2) - 0.5
    v = 1 + brush * 0.22 + grain(n, 702, 1, n) * 0.03 + (noise(n, n, 703, 6, 2) - 0.5) * 0.08
    save('v07-body.webp', tint((54, 58, 62), v))
    s, b, c = 64, 14, 12  # size, border, corner cut
    S = 4  # supersample
    big = Image.new('RGBA', (s * S, s * S), (0, 0, 0, 0)); d = ImageDraw.Draw(big)
    def octagon(inset, cut):
        i, k, e = inset * S, cut * S, (s - inset) * S
        return [(i + k, i), (e - k, i), (e, i + k), (e, e - k), (e - k, e), (i + k, e), (i, e - k), (i, i + k)]
    d.polygon(octagon(0, c), fill=(12, 14, 16, 255))          # outer dark line
    d.polygon(octagon(1, c - 0.4), fill=(132, 140, 148, 255))  # bright bevel
    d.polygon(octagon(3, c - 1.2), fill=(78, 84, 90, 255))     # frame face
    d.polygon(octagon(b - 3, c - 4.6), fill=(30, 33, 36, 255)) # inner groove
    d.polygon(octagon(b - 1, c - 5.4), fill=(0, 0, 0, 0))      # open centre
    big.resize((s, s), Image.LANCZOS).save(os.path.join(TEX, 'v07-frame.webp'), quality=95, method=6, lossless=True)
    print('v07-frame.webp', s, 'x', s)


def v08():
    """Storm: blue slate with fine slanting rain streaks."""
    n = 256
    cloud = noise(n, n, 801, 5, 4) - 0.5
    rng = np.random.default_rng(802)

    def rain(d, n):
        for _ in range(110):
            x, y = rng.uniform(0, n, 2); L = rng.uniform(10, 34); f = int(rng.uniform(90, 255))
            for oy in (0, n, 2 * n):
                for ox in (0, n, 2 * n):
                    d.line([(x + ox, y + oy), (x + ox - L * 0.3, y + oy + L)], fill=f, width=1)
    v = 1 + cloud * 0.16 + grain(n, 803) * 0.025 + wrapped_layer(n, rain, 0.35) * 0.18
    save('v08-body.webp', tint((34, 43, 58), v))


def v09():
    """Moss: grey-green slate with pale lichen rosettes (rings with a lighter rim) and a few dark moss flecks."""
    n = 256
    cloud = noise(n, n, 901, 5, 4) - 0.5
    rng = np.random.default_rng(902)
    spots = [(rng.uniform(0, n), rng.uniform(0, n), rng.uniform(3, 9)) for _ in range(34)]

    def fill(d, n):
        for x, y, r in spots:
            for oy in (0, n, 2 * n):
                for ox in (0, n, 2 * n):
                    for k in range(5):
                        jx, jy = rng.normal(0, r * 0.35, 2); rr = r * rng.uniform(0.35, 0.7)
                        d.ellipse([x + ox + jx - rr, y + oy + jy - rr, x + ox + jx + rr, y + oy + jy + rr], fill=150)
    lichen = wrapped_layer(n, fill, 0.8)
    lichen = np.clip(lichen * (0.6 + noise(n, n, 903, 0.6, 2)), 0, 1)
    base = tint((44, 48, 44), 1 + cloud * 0.16 + grain(n, 904) * 0.03)
    pale = np.array([150, 160, 112], float)[None, None, :] * (1 + grain(n, 905, 0.06)[..., None])
    save('v09-body.webp', base * (1 - lichen[..., None] * 0.4) + pale * lichen[..., None] * 0.4)


def v10():
    """Midnight ink: deep blue-black with sparse long fibres, as in dark rag paper."""
    n = 256
    rng = np.random.default_rng(1001)

    def fibres(d, n):
        for _ in range(60):
            x, y = rng.uniform(0, n, 2); a = rng.uniform(0, np.pi); L = rng.uniform(8, 30)
            for oy in (0, n, 2 * n):
                for ox in (0, n, 2 * n):
                    d.line([(x + ox, y + oy), (x + ox + L * np.cos(a), y + oy + L * np.sin(a))], fill=255, width=1)
    v = 1 + (noise(n, n, 1002, 5, 3) - 0.5) * 0.14 + grain(n, 1003) * 0.03 + wrapped_layer(n, fibres, 0.5) * 0.25
    save('v10-body.webp', tint((12, 17, 30), v))


if __name__ == '__main__':
    wanted = sys.argv[1:]
    for fn in (v01, v02, v03, v04, v05, v06, v07, v08, v09, v10):
        if not wanted or fn.__name__ in wanted:
            fn()
