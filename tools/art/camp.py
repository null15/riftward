#!/usr/bin/env python3
"""The camp's textures (ask A56, round 7's v10 "Rift light", `docs/mockups/hud7/tex/v10.py` ported for the game).

  python3 -I tools/art/camp.py [job ...]      jobs: iron glass well face lit scan frame bevel sigil beams rift spill island

Writes src/ui/hud/tex/camp-*.webp (sixteen files, about 0.9 MB together), used by src/ui/hud/camp.css. Everything is
drawn here from noise and geometry with NumPy and Pillow; no reference pixels, no downloaded or generated images.
Dev time only; the build ships the webp files.

Tiling (each wraps without a seam: spectral noise is periodic, lines are drawn with their wrapped copies):
  camp-iron      the table: dark cast iron, machining marks, scratches and pits (512);
  camp-glass     smoked obsidian glass for every panel (512). Alpha 0.93: the game draws no backdrop blur under it
                 (a blur over the WebGL canvas costs frames), so it is a little more opaque than the mockup's 0.86;
  camp-well      the calm well every word and number sits on: near black, almost no grain (256);
  camp-face      the face of a button: polished obsidian a shade lighter than the glass (256);
  camp-lit       a mid-grey light grain with faint scan rows that CSS lays over a colour (overlay), so a bar or a
                 lit button is light, never a flat swatch (256);
  camp-scan      scanlines for the projected map and the projected panels (RGBA, 256).

Sprites (RGBA, drawn at twice their CSS size where they carry lines):
  camp-frame     the etched edge of a glass panel, a 9-slice for border-image (slice 40, 20 px): a groove, a faint
                 glowing hairline and lit corner brackets;
  camp-bevel     the etched edge of an iron part (the sigil rail): an engraved double line and four rivets;
  camp-sigil     an etched iron medallion, the handle of a section; camp-sigil-on the same with its channels lit;
  camp-beam-c, camp-beam-o, camp-beam-l
                 light pillars: cleared (teal), open (violet-white, tall), locked (dim);
  camp-rift      the rift's glow on the table;   camp-spill  the projector's soft light spilled on the iron;
  camp-map       the island as projected light: contour wireframe from a height field, the coast, a survey grid
                 (1700 x 1150, the size of the map plane). The mockup brightened it in CSS (`filter: brightness(1.35)
                 saturate(1.1)`); here that is baked in, so the page needs no filter on the moving plane.
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

TEX = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'ui', 'hud', 'tex')
SIZES = {}


def save(name, rgb, alpha=None, lossless=True, q=90):
    rgb = np.clip(rgb, 0, 255).astype(np.uint8)
    if alpha is None:
        img = Image.fromarray(rgb, 'RGB')
    else:
        img = Image.fromarray(np.dstack([rgb, np.clip(alpha, 0, 255).astype(np.uint8)]), 'RGBA')
    path = os.path.join(TEX, name)
    if lossless:
        img.save(path, lossless=True, method=6)
    else:
        img.save(path, quality=q, alpha_quality=95, method=6)
    SIZES[name] = os.path.getsize(path)
    print('%-18s %5d x %-5d %7.1f KB' % (name, rgb.shape[1], rgb.shape[0], SIZES[name] / 1024))


def spectral(h, w, seed, beta=2.0, sx=1.0, sy=1.0, fmax=None):
    """Periodic noise (wraps on both axes): white noise shaped by 1 / f^beta. sx, sy stretch it (brushing)."""
    rng = np.random.default_rng(seed)
    F = np.fft.fft2(rng.standard_normal((h, w)))
    fy = np.fft.fftfreq(h)[:, None] * sy
    fx = np.fft.fftfreq(w)[None, :] * sx
    f = np.sqrt(fx * fx + fy * fy)
    f[0, 0] = 1.0
    amp = f ** (-beta / 2.0)
    if fmax:
        amp *= np.exp(-(f / fmax) ** 2)
    amp[0, 0] = 0.0
    n = np.real(np.fft.ifft2(F * amp))
    return (n - n.mean()) / (n.std() + 1e-9)


def sample_wrap(img, ys, xs):
    """Bilinear sample with wrap-around."""
    h, w = img.shape
    y0 = np.floor(ys).astype(int); x0 = np.floor(xs).astype(int)
    fy = ys - y0; fx = xs - x0
    y0 %= h; x0 %= w; y1 = (y0 + 1) % h; x1 = (x0 + 1) % w
    a = img[y0, x0] * (1 - fx) + img[y0, x1] * fx
    b = img[y1, x0] * (1 - fx) + img[y1, x1] * fx
    return a * (1 - fy) + b * fy


def tint(rgb, v):
    return np.array(rgb, float)[None, None, :] * v[..., None]


def wrapped_lines(n, lines, width, scale=2):
    """Draws line segments on an n x n tile with their wrapped copies, antialiased by supersampling. Returns 0..1."""
    S = n * scale
    im = Image.new('L', (S, S), 0)
    d = ImageDraw.Draw(im)
    for (x0, y0, x1, y1, v) in lines:
        for ox in (-n, 0, n):
            for oy in (-n, 0, n):
                d.line([((x0 + ox) * scale, (y0 + oy) * scale), ((x1 + ox) * scale, (y1 + oy) * scale)], fill=int(v * 255), width=max(1, int(width * scale)))
    im = im.resize((n, n), Image.LANCZOS)
    return np.asarray(im, float) / 255.0


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- iron: the table and the rail
def iron():
    n = 512
    mottle = spectral(n, n, 11, beta=2.6)
    mid = spectral(n, n, 12, beta=1.6)
    brushed = spectral(n, n, 13, beta=1.8, sx=0.08, sy=1.0)  # long along x: machining marks
    grain = np.random.default_rng(14).normal(0, 1, (n, n))
    rng = np.random.default_rng(15)
    lines = []
    for _ in range(70):
        x, y = rng.uniform(0, n, 2)
        a = rng.normal(0.35, 0.5)
        L = rng.uniform(12, 90)
        lines.append((x, y, x + np.cos(a) * L, y + np.sin(a) * L, rng.uniform(0.25, 0.8)))
    scr = wrapped_lines(n, lines, 0.8)
    pits = (spectral(n, n, 16, beta=0.3) > 3.1).astype(float)
    pits = np.asarray(Image.fromarray((pits * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7)), float) / 255
    v = 27 + 3.6 * mottle + 1.8 * mid + 1.8 * brushed + 1.4 * grain + 12 * scr - 12 * pits
    rgb = tint((0.86, 0.92, 1.12), v)
    save('camp-iron.webp', rgb)


# ---------------------------------------------------------------- obsidian glass, wells, faces
def glass():
    n = 512
    wx = spectral(n, n, 21, beta=3.0) * 22
    wy = spectral(n, n, 22, beta=3.0) * 22
    yy, xx = np.mgrid[0:n, 0:n].astype(float)
    base = spectral(n, n, 23, beta=2.2)
    smoke = sample_wrap(base, yy + wy, xx + wx)
    fine = spectral(n, n, 24, beta=1.0)
    # sheen: soft diagonal bands, periodic in the tile
    sheen = np.sin((xx + yy) * 2 * np.pi * 2 / n + 0.6 * spectral(n, n, 25, beta=3.2)) * 0.5 + 0.5
    sheen = sheen ** 6
    flecks = (np.random.default_rng(26).random((n, n)) > 0.9993).astype(float)
    flecks = np.asarray(Image.fromarray((flecks * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6)), float) / 255
    v = 1.0 + 0.10 * smoke + 0.03 * fine + 0.10 * sheen
    rgb = tint((15, 14, 24), v) + tint((60, 55, 90), flecks * 0.8)
    alpha = np.full((n, n), 0.93 * 255) + 6 * smoke
    save('camp-glass.webp', rgb, alpha)


def well():
    n = 256
    a = spectral(n, n, 31, beta=2.4)
    g = np.random.default_rng(32).normal(0, 1, (n, n))
    v = 1.0 + 0.06 * a + 0.025 * g
    save('camp-well.webp', tint((9, 9, 15), v))


def face():
    n = 256
    a = spectral(n, n, 41, beta=2.2)
    b = spectral(n, n, 42, beta=1.6, sx=0.12, sy=1.0)
    g = np.random.default_rng(43).normal(0, 1, (n, n))
    v = 1.0 + 0.07 * a + 0.05 * b + 0.03 * g
    save('camp-face.webp', tint((29, 28, 43), v))


def lit():
    n = 256
    a = spectral(n, n, 51, beta=1.2)
    rows = (np.arange(n) % 4 == 0).astype(float)[:, None] * np.ones((1, n))
    g = np.random.default_rng(52).normal(0, 1, (n, n))
    v = 128 + 9 * a + 5 * g - 14 * rows
    save('camp-lit.webp', np.dstack([v, v, v]))


def scan():
    n = 256
    rows = np.arange(n)
    dark = ((rows % 4) == 0).astype(float) * 0.55 + ((rows % 4) == 1).astype(float) * 0.18
    flick = np.random.default_rng(61).normal(0, 1, n)
    flick = np.convolve(np.tile(flick, 3), np.ones(9) / 9, 'same')[n:2 * n]
    a = (dark + 0.05 * np.clip(flick, -2, 2))[:, None] * np.ones((1, n))
    g = np.random.default_rng(62).normal(0, 1, (n, n))
    a = np.clip(a + 0.03 * g, 0, 1)
    rgb = np.zeros((n, n, 3))
    save('camp-scan.webp', rgb, a * 255)


# ---------------------------------------------------------------- etched edges (9-slice)
def frame():
    """Glass panel edge. 128 px, slice 40, shown at 20 px: everything drawn at 2x."""
    n, s = 128, 40
    im = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    glow = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(im); g = ImageDraw.Draw(glow)
    # outer dark line, then an etched groove (dark over light), then the glowing hairline
    d.rectangle([0, 0, n - 1, n - 1], outline=(0, 0, 0, 235), width=2)
    d.rectangle([2, 2, n - 3, n - 3], outline=(150, 160, 210, 46), width=2)
    d.rectangle([7, 7, n - 8, n - 8], outline=(0, 0, 0, 200), width=2)
    d.rectangle([9, 9, n - 10, n - 10], outline=(190, 200, 255, 40), width=1)
    g.rectangle([13, 13, n - 14, n - 14], outline=(176, 160, 255, 150), width=2)
    d.rectangle([13, 13, n - 14, n - 14], outline=(214, 206, 255, 120), width=1)
    # lit corner brackets and a small diamond at each corner
    L = 34
    for cx, cy, sx, sy in ((0, 0, 1, 1), (n - 1, 0, -1, 1), (0, n - 1, 1, -1), (n - 1, n - 1, -1, -1)):
        x0, y0 = cx + sx * 4, cy + sy * 4
        for dd in (d, g):
            col = (232, 226, 255, 235) if dd is d else (170, 150, 255, 255)
            w = 2 if dd is d else 5
            dd.line([(x0, y0), (x0 + sx * L, y0)], fill=col, width=w)
            dd.line([(x0, y0), (x0, y0 + sy * L)], fill=col, width=w)
        px, py = cx + sx * 13, cy + sy * 13
        d.polygon([(px, py - 4), (px + 4, py), (px, py + 4), (px - 4, py)], fill=(240, 236, 255, 220))
    glow = glow.filter(ImageFilter.GaussianBlur(3.2))
    out = Image.alpha_composite(glow, im)
    out.save(os.path.join(TEX, 'camp-frame.webp'), lossless=True, method=6)
    SIZES['camp-frame.webp'] = os.path.getsize(os.path.join(TEX, 'camp-frame.webp'))
    print('%-18s %5d x %-5d %7.1f KB' % ('camp-frame.webp', n, n, SIZES['camp-frame.webp'] / 1024))


def bevel():
    """Iron edge for the rail: lit from above, engraved double line, rivets in the corners. 128 px, slice 40."""
    n = 128
    yy, xx = np.mgrid[0:n, 0:n].astype(float)
    e = np.minimum(np.minimum(xx, n - 1 - xx), np.minimum(yy, n - 1 - yy))
    rgb = np.zeros((n, n, 3)); a = np.zeros((n, n))
    # bevel band 0..8 px: top and left lighter, bottom and right darker
    band = e < 9
    light = np.where(yy < n / 2, 1.0, -1.0) * (np.abs(yy - n / 2) >= np.abs(xx - n / 2)) + \
        np.where(xx < n / 2, 0.6, -0.6) * (np.abs(xx - n / 2) > np.abs(yy - n / 2))
    v = 34 + 22 * light * (1 - e / 9)
    rgb[band] = np.stack([v * 0.9, v * 0.95, v * 1.1], -1)[band]
    a[band] = 255
    a[e < 1] = 255; rgb[e < 1] = 4
    # engraved double line at 13 and 17 px
    for r in (13, 18):
        ring = np.abs(e - r) < 0.9
        rgb[ring] = (4, 5, 8); a[ring] = 200
        ring2 = np.abs(e - (r + 1.3)) < 0.6
        rgb[ring2] = (95, 102, 125); a[ring2] = 110
    im = Image.fromarray(np.dstack([np.clip(rgb, 0, 255), a]).astype(np.uint8), 'RGBA')
    d = ImageDraw.Draw(im)
    for cx, cy in ((26, 26), (n - 27, 26), (26, n - 27), (n - 27, n - 27)):
        d.ellipse([cx - 6, cy - 6, cx + 6, cy + 6], fill=(10, 11, 15, 255))
        d.ellipse([cx - 5, cy - 5, cx + 4, cy + 4], fill=(70, 75, 92, 255))
        d.ellipse([cx - 3, cy - 4, cx, cy - 1], fill=(150, 156, 178, 255))
    im.save(os.path.join(TEX, 'camp-bevel.webp'), lossless=True, method=6)
    SIZES['camp-bevel.webp'] = os.path.getsize(os.path.join(TEX, 'camp-bevel.webp'))
    print('%-18s %5d x %-5d %7.1f KB' % ('camp-bevel.webp', n, n, SIZES['camp-bevel.webp'] / 1024))


# ---------------------------------------------------------------- sigil medallion
def sigil(lit_on):
    n = 160
    c = (n - 1) / 2
    yy, xx = np.mgrid[0:n, 0:n].astype(float)
    dx, dy = xx - c, yy - c
    r = np.sqrt(dx * dx + dy * dy)
    ang = np.arctan2(dy, dx)
    R = 76
    inside = r < R
    # height: a dome rim 0..10 px from the edge, flat face, a recessed inner well
    rim = smoothstep(R, R - 9, r)
    h = rim * 1.0 - smoothstep(41, 39, r) * 0.6
    gy, gx = np.gradient(h)
    shade = np.clip(-(gx * -0.6 + gy * -0.8) * 6, -1, 1)
    noise = spectral(n, n, 71, beta=2.0) * 0.6 + np.random.default_rng(72).normal(0, 1, (n, n)) * 0.3
    v = 30 + 30 * shade + 4 * noise - 12 * (r < 40)
    # engraved channels: two rings, 24 ticks, four diamonds
    ch = np.zeros((n, n))
    for rr in (66, 47):
        ch = np.maximum(ch, smoothstep(1.4, 0.4, np.abs(r - rr)))
    tick = (np.abs(((ang / (2 * np.pi) * 24) % 1) - 0.5) > 0.44) & (r > 52) & (r < 62)
    ch = np.maximum(ch, tick.astype(float))
    for k in range(4):
        a0 = k * np.pi / 2 - np.pi / 2
        px, py = c + np.cos(a0) * 56.5, c + np.sin(a0) * 56.5
        dd = np.abs(xx - px) + np.abs(yy - py)
        ch = np.maximum(ch, smoothstep(5, 3.5, dd))
    rgb = tint((0.88, 0.93, 1.12), v)
    edge_dark = np.clip(1 - np.abs(r - R + 0.5), 0, 1)
    rgb = rgb * (1 - 0.8 * edge_dark[..., None])
    if lit_on:
        glow = np.asarray(Image.fromarray((ch * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.5)), float) / 255
        light = np.clip(ch * 1.0 + glow * 0.9, 0, 1)
        rgb = rgb * (1 - light[..., None]) + tint((222, 212, 255), light)
        rgb += tint((120, 90, 255), glow * 0.35)
    else:
        lip = np.roll(ch, 2, axis=0) * (1 - ch)
        rgb = rgb * (1 - 0.8 * ch[..., None]) + tint((96, 102, 128), lip * 0.7)
    alpha = np.clip(R + 0.5 - r, 0, 1) * 255
    save('camp-sigil-on.webp' if lit_on else 'camp-sigil.webp', rgb, alpha)


# ---------------------------------------------------------------- light pillars
def beam(name, core, glowc, w=96, h=448, power=1.6, top=0.0, strength=1.0, seed=81):
    xx = np.arange(w) - (w - 1) / 2
    prof_core = np.exp(-(xx / 2.6) ** 2)
    body = smoothstep(17, 11, np.abs(xx)) * 0.30 + smoothstep(13, 11.5, np.abs(xx)) * smoothstep(9, 12.5, np.abs(xx)) * 0.22
    prof_glow = body + np.exp(-(xx / 20.0) ** 2) * 0.30 + np.exp(-(xx / 40.0) ** 2) * 0.12
    y = np.arange(h)[:, None] / (h - 1)       # 0 at the top, 1 at the foot
    fall = y ** power
    if top:
        fall = np.maximum(fall, top * np.exp(-((y - 0.03) / 0.05) ** 2))
    rng = np.random.default_rng(seed)
    flick = np.convolve(rng.normal(0, 1, h + 20), np.ones(7) / 7, 'same')[10:h + 10][:, None]
    bands = 0.86 + 0.14 * np.sin(np.arange(h)[:, None] * 2 * np.pi / 6.0)
    mod = np.clip(bands * (1 + 0.12 * flick), 0, 1.3)
    a_core = prof_core[None, :] * fall * mod
    a_glow = prof_glow[None, :] * fall * mod
    a = np.clip((a_core + a_glow) * strength, 0, 1)
    # colour: core colour where the core dominates, glow colour outside
    t = np.clip(a_core / (a_core + a_glow + 1e-6), 0, 1)[..., None]
    rgb = np.array(core, float)[None, None, :] * t + np.array(glowc, float)[None, None, :] * (1 - t)
    save(name, rgb, a * 255, lossless=False, q=92)


def rift():
    n = 384
    c = (n - 1) / 2
    yy, xx = np.mgrid[0:n, 0:n].astype(float)
    dx, dy = (xx - c) / c, (yy - c) / c
    r = np.sqrt(dx * dx + dy * dy)
    ang = np.arctan2(dy, dx)
    rays = spectral(1, 512, 91, beta=1.4)[0]
    ri = sample_wrap(np.tile(rays, (2, 1)), np.zeros_like(ang), (ang / (2 * np.pi) % 1) * 512)
    cloud = spectral(n, n, 92, beta=2.4)
    a = np.exp(-(r / 0.42) ** 2) * 0.85 + np.exp(-(r / 0.75) ** 2) * 0.25 * (1 + 0.4 * ri) + 0.08 * cloud * np.exp(-(r / 0.6) ** 2)
    a *= smoothstep(1.0, 0.8, r)
    a = np.clip(a, 0, 1)
    core = np.exp(-(r / 0.18) ** 2)
    rgb = tint((150, 92, 255), np.ones_like(r)) * (1 - core[..., None]) + tint((236, 224, 255), core)
    save('camp-rift.webp', rgb, a * 255, lossless=False, q=90)


def spill():
    n = 256
    c = (n - 1) / 2
    yy, xx = np.mgrid[0:n, 0:n].astype(float)
    r = np.sqrt(((xx - c) / c) ** 2 + ((yy - c) / c) ** 2)
    a = np.exp(-(r / 0.55) ** 2) * 0.5 * smoothstep(1.0, 0.7, r)
    a = a + np.random.default_rng(95).normal(0, 0.004, a.shape)
    rgb = tint((96, 150, 230), np.ones_like(r))
    save('camp-spill.webp', rgb, np.clip(a, 0, 1) * 255, lossless=False, q=92)


# ---------------------------------------------------------------- the island as projected light
def island():
    W, H = 1700, 1150
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    # smooth noise on a square periodic field, cropped (it need not tile): low frequencies only, so contours run clean
    N = 1024
    n1 = spectral(N, N, 101, beta=3.6, fmax=0.02)
    n2 = spectral(N, N, 102, beta=3.0, fmax=0.045)
    n3 = spectral(N, N, 103, beta=3.4, fmax=0.02)
    sx, sy = xx * (N / W) * 0.6, yy * (N / H) * 0.6
    warp = sample_wrap(n3, sy, sx) * 85
    a = sample_wrap(n1, sy, sx)
    b = sample_wrap(n2, sy, sx)
    cx, cy, rx, ry = 860, 585, 790, 515
    u = (xx + warp * 0.9 - cx) / rx
    v = (yy - warp * 0.7 - cy) / ry
    m = 1 - (u * u + v * v)

    def bump(x0, y0, sx_, sy_, amp):
        return amp * np.exp(-(((xx - x0) / sx_) ** 2 + ((yy - y0) / sy_) ** 2))
    h = 0.55 * m + 0.13 * a + 0.04 * b
    h += bump(960, 150, 330, 130, 0.50) + bump(600, 210, 210, 110, 0.30) + bump(1310, 250, 230, 140, 0.28)
    h += bump(1430, 640, 190, 220, 0.24) + bump(1150, 860, 170, 110, 0.12) + bump(300, 520, 150, 230, 0.10)
    h -= bump(840, 590, 250, 170, 0.08)
    # contour lines: distance to the nearest iso line, in pixels
    step = 0.036
    f = h / step
    gy, gx = np.gradient(f)
    gm = np.sqrt(gx * gx + gy * gy) + 1e-3
    dist = np.abs(f - np.round(f)) / gm
    idx = np.round(f)
    major = (idx % 5 == 0)
    width = np.where(major, 1.3, 0.85)
    line = np.clip(1 - dist / width, 0, 1)
    land = h > 0
    coast = np.clip(1 - np.abs(h) / (gm * step) / 1.7, 0, 1)
    shelf = np.where(~land, line * np.clip(1 + h / 0.16, 0, 1) * 0.30, 0)
    hl = np.clip(h / 0.85, 0, 1)
    la = np.where(land, line * (0.40 + 0.38 * major) * (0.75 + 0.5 * hl), 0)
    # survey grid, very faint, over everything
    g1 = (np.minimum(xx % 50, 50 - xx % 50) < 0.6) | (np.minimum(yy % 50, 50 - yy % 50) < 0.6)
    g2 = (np.minimum(xx % 250, 250 - xx % 250) < 0.9) | (np.minimum(yy % 250, 250 - yy % 250) < 0.9)
    grid = g1 * 0.06 + g2 * 0.08
    fillv = land * (0.045 + 0.05 * hl)
    alpha = np.clip(la + coast * 0.95 + shelf + grid + fillv, 0, 1)
    # colour: ice blue low, pale violet high; violet near the rift (top)
    lo = np.array((110, 196, 236), float); hi = np.array((196, 178, 255), float)
    t = np.clip(hl * 1.2, 0, 1)[..., None]
    rgb = lo[None, None] * (1 - t) + hi[None, None] * t
    rv = np.exp(-(((xx - 960) / 260) ** 2 + ((yy - 110) / 170) ** 2))[..., None]
    rgb = rgb * (1 - 0.6 * rv) + np.array((176, 120, 255), float)[None, None] * 0.6 * rv
    coastc = np.array((190, 236, 255), float)[None, None]
    cw = np.clip((coast * 0.95 / (alpha + 1e-6))[..., None], 0, 1)
    rgb = rgb * (1 - cw) + coastc * cw
    # the projection fades at its edges
    e = np.minimum(np.minimum(xx, W - 1 - xx), np.minimum(yy, H - 1 - yy))
    alpha *= smoothstep(0, 70, e)
    # The mockup's CSS filter on the plane, baked: brightness(1.35) then saturate(1.1), as CSS's colour matrices.
    rgb = np.clip(rgb * 1.35, 0, 255)
    sat = 1.1
    m = np.array([[0.213 + 0.787 * sat, 0.715 - 0.715 * sat, 0.072 - 0.072 * sat],
                  [0.213 - 0.213 * sat, 0.715 + 0.285 * sat, 0.072 - 0.072 * sat],
                  [0.213 - 0.213 * sat, 0.715 - 0.715 * sat, 0.072 + 0.928 * sat]])
    rgb = np.clip(rgb @ m.T, 0, 255)
    save('camp-map.webp', rgb, alpha * 255, lossless=False, q=82)


JOBS = {
    'iron': iron, 'glass': glass, 'well': well, 'face': face, 'lit': lit, 'scan': scan, 'frame': frame, 'bevel': bevel,
    'sigil': lambda: (sigil(False), sigil(True)),
    'beams': lambda: (beam('camp-beam-c.webp', (225, 255, 248), (64, 214, 192), power=0.75, top=0.4, strength=1.25, seed=81),
                      beam('camp-beam-o.webp', (250, 246, 255), (166, 140, 255), power=0.9, top=0.5, strength=1.0, seed=82),
                      beam('camp-beam-l.webp', (170, 178, 196), (90, 98, 120), power=1.2, top=0.3, strength=0.7, seed=83)),
    'rift': rift, 'spill': spill, 'island': island,
}

if __name__ == '__main__':
    import sys
    for k in (sys.argv[1:] or JOBS):
        JOBS[k]()
    total = sum(SIZES.values())
    print('total %.1f KB in %d files' % (total / 1024, len(SIZES)))
