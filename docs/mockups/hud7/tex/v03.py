#!/usr/bin/env python3
"""
Round 7, variant v03, Cartographer's blueprint: bakes the materials into tex/v03-*.webp from noise and geometry
(numpy and PIL only, no reference pixels). Tiling textures use FFT-filtered noise, periodic by construction, and
every stroke that crosses a tile edge is drawn again one tile over, so they wrap without a seam.

  v03-cyan    512  cyanotype paper, Prussian blue: brushed-on sensitiser streaks, mottled exposure, fibres, grain
  v03-vellum  512  drafting vellum, RGBA (about 0.9 alpha, so the blueprint shows through): cloudy formation,
                   fibres, a faint pencil grain
  v03-well    256  the calm sheet under words and numbers: smoother and whiter than the vellum
  v03-card    256  Bristol board for buttons, key caps and index tabs: a fine tooth
  v03-ink     256  blueprint board for the primary button and the stop discs: a calmer Prussian blue
  v03-grain   256  mid-grey pencil grain that CSS lays over a colour (overlay), so a fill is a coloured-pencil mark
  v03-tape    192 x 56  masking tape, RGBA: crepe wrinkles, fibres, torn ends
  v03-lines   2240 x 1320  the map's linework as white on transparent: contours (every fifth heavier), hachures on
                   the peaks, a dashed coast with three offshore lines, rivers, a lake with water lines, tree marks
                   and summit marks. Map coordinates: the image's (0, 0) is map (-160, -120); the frames place it.
                   The road, the stops and the leaders are SVG in the frames, so the road's corridor is kept clear.

Run: python3 -I docs/mockups/hud7/tex/v03.py
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

TEX = os.path.dirname(os.path.abspath(__file__))


def save(name, rgb, alpha=None, quality=88, lossless=False):
    rgb = np.clip(rgb, 0, 255).astype(np.uint8)
    if alpha is None:
        img = Image.fromarray(rgb, 'RGB')
    else:
        img = Image.fromarray(np.dstack([rgb, np.clip(alpha, 0, 255).astype(np.uint8)]), 'RGBA')
    path = os.path.join(TEX, name)
    if lossless:
        img.save(path, lossless=True, method=6)
    else:
        img.save(path, quality=quality, alpha_quality=100, method=6)
    print('%-16s %5d x %-5d %7.1f KB' % (name, img.width, img.height, os.path.getsize(path) / 1024))


def fnoise(h, w, seed, k0, aniso=(1.0, 1.0), power=None):
    """Periodic noise, std 1. k0: the cut-off in cycles per image; aniso stretches it (kx, ky divisors)."""
    rng = np.random.default_rng(seed)
    F = np.fft.fft2(rng.normal(0, 1, (h, w)))
    ky = np.fft.fftfreq(h)[:, None] * h / aniso[1]
    kx = np.fft.fftfreq(w)[None, :] * w / aniso[0]
    k = np.sqrt(kx * kx + ky * ky)
    if power is None:
        filt = np.exp(-(k / k0) ** 2)
    else:
        filt = 1.0 / np.maximum(k, 1.0) ** power * np.exp(-(k / k0) ** 2)
    n = np.real(np.fft.ifft2(F * filt))
    return (n - n.mean()) / (n.std() + 1e-9)


def wrap_draw(n, fn):
    """Draws on an n x n L canvas, every shape repeated one tile over in each direction, so it tiles."""
    img = Image.new('L', (n, n), 0)
    d = ImageDraw.Draw(img)
    for oy in (-n, 0, n):
        for ox in (-n, 0, n):
            fn(d, ox, oy)
    return np.asarray(img, float) / 255.0


def fibres(n, seed, count, length, width=1):
    rng = np.random.default_rng(seed)
    segs = []
    for _ in range(count):
        x, y = rng.uniform(0, n, 2)
        a = rng.uniform(0, np.pi)
        L = rng.uniform(*length)
        pts = []
        for t in np.linspace(0, 1, 7):
            a += rng.normal(0, 0.18)
            pts.append((x, y))
            x += np.cos(a) * L / 6
            y += np.sin(a) * L / 6
        segs.append((pts, rng.uniform(0.35, 1.0)))

    def draw(d, ox, oy):
        for pts, v in segs:
            d.line([(px + ox, py + oy) for px, py in pts], fill=int(255 * v), width=width)
    return wrap_draw(n, draw)


def tint(rgb, v):
    return np.array(rgb, float)[None, None, :] * v[..., None]


# ---------------------------------------------------------------- cyanotype paper
def cyan():
    n = 512
    mott = fnoise(n, n, 11, 2.2) * 0.022 + fnoise(n, n, 12, 9) * 0.010
    brush = fnoise(n, n, 13, 26, aniso=(14.0, 1.0)) * 0.018
    fine = np.random.default_rng(14).normal(0, 1, (n, n)) * 0.022
    fib = fibres(n, 15, 160, (10, 34))
    fib = np.asarray(Image.fromarray((fib * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6)), float) / 255
    v = 1 + mott + brush + fine
    deep = np.array([14, 50, 98], float)
    lite = np.array([32, 86, 142], float)
    t = np.clip(0.5 + mott * 4.0, 0, 1)[..., None]
    base = deep[None, None, :] * (1 - t) + lite[None, None, :] * t
    rgb = base * v[..., None] + fib[..., None] * np.array([26, 30, 34])[None, None, :] * 0.55
    save('v03-cyan.webp', rgb, quality=95)


# ---------------------------------------------------------------- vellum and the light sheets
def vellum():
    n = 512
    cloud = fnoise(n, n, 21, 5) * 0.55 + fnoise(n, n, 22, 16) * 0.45
    fib = fibres(n, 23, 260, (8, 26))
    fib = np.asarray(Image.fromarray((fib * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.5)), float) / 255
    smudge = np.clip(fnoise(n, n, 24, 2.2), 0, None)
    pencil = fnoise(n, n, 25, 90, aniso=(1.0, 6.0)) * 0.5 + np.random.default_rng(26).normal(0, 1, (n, n)) * 0.5
    v = 1 + cloud * 0.013 - smudge * 0.011 + pencil * 0.010 - fib * 0.03
    rgb = tint((231, 236, 237), v)
    rgb[..., 2] += cloud * 1.5
    alpha = 255 * np.clip(0.905 + cloud * 0.018 + fib * 0.03, 0, 1)
    save('v03-vellum.webp', rgb, alpha, quality=95)


def well():
    n = 256
    cloud = fnoise(n, n, 31, 4) * 0.6 + fnoise(n, n, 32, 14) * 0.4
    fine = np.random.default_rng(33).normal(0, 1, (n, n))
    v = 1 + cloud * 0.009 + fine * 0.006
    save('v03-well.webp', tint((244, 247, 247), v), lossless=True)


def card():
    n = 256
    tooth = fnoise(n, n, 41, 70) * 0.6 + np.random.default_rng(42).normal(0, 1, (n, n)) * 0.4
    cloud = fnoise(n, n, 43, 4)
    v = 1 + tooth * 0.014 + cloud * 0.008
    save('v03-card.webp', tint((241, 245, 246), v), lossless=True)


def ink():
    n = 256
    mott = fnoise(n, n, 51, 3) * 0.05 + fnoise(n, n, 52, 12) * 0.02
    brush = fnoise(n, n, 53, 20, aniso=(10.0, 1.0)) * 0.02
    fine = np.random.default_rng(54).normal(0, 1, (n, n)) * 0.012
    save('v03-ink.webp', tint((22, 70, 128), 1 + mott + brush + fine), quality=95)


def grain():
    n = 256
    hatch = fnoise(n, n, 61, 60, aniso=(1.0, 5.0))
    rot = np.asarray(Image.fromarray(((hatch - hatch.min()) / np.ptp(hatch) * 255).astype(np.uint8)).rotate(0), float) / 255 - 0.5
    fine = np.random.default_rng(62).normal(0, 1, (n, n))
    v = 128 + rot * 36 + fine * 10 + fnoise(n, n, 63, 6) * 6
    save('v03-grain.webp', np.dstack([v, v, v]), quality=84)


def tape():
    w, h = 192, 56
    rng = np.random.default_rng(71)
    crepe = fnoise(h, w, 72, 40, aniso=(0.22, 6.0))
    fib = fnoise(h, w, 73, 60) * 0.5 + rng.normal(0, 1, (h, w)) * 0.5
    v = 1 + crepe * 0.035 + fib * 0.02
    rgb = tint((214, 207, 182), v)
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    # long edges: a little wobble; ends: torn
    top = 3 + fnoise(1, w, 74, 18)[0] * 0.8
    bot = h - 3 + fnoise(1, w, 75, 18)[0] * 0.8
    left = 7 + np.cumsum(rng.normal(0, 1.6, h)) * 0.5
    left = 7 + (left - left.mean()) + rng.uniform(-3, 3, h)
    right = w - 7 + rng.uniform(-4, 4, h) + np.sin(np.arange(h) * 1.3) * 2
    inside = (yy > top[None, :]) & (yy < bot[None, :]) & (xx > left[:, None]) & (xx < right[:, None])
    a = inside.astype(float)
    a = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6)), float) / 255
    alpha = 255 * a * np.clip(0.84 + crepe * 0.03, 0, 1)
    save('v03-tape.webp', rgb, alpha, quality=90)


# ---------------------------------------------------------------- the map's linework
# The route, in map coordinates (the frames use the same points): Ward, 1, 2, a hairpin, 3 to 6, a hairpin, 7 to 10,
# the rift. Only used here to keep the terrain's lines out of the road's corridor.
ROUTE = [(900, 1010), (1150, 975), (1420, 950), (1650, 870), (1400, 790), (1110, 770), (820, 770), (540, 740),
         (300, 660), (520, 580), (830, 570), (1450, 560), (1640, 380), (1460, 200)]
STOPS = [ROUTE[i] for i in (0, 1, 2, 4, 5, 6, 7, 9, 10, 11, 12, 13)]
OX, OY, MW, MH = -160, -120, 2240, 1320
S = 2  # supersampling for the drawn strokes


def catmull(P, steps=24):
    out = []
    for i in range(len(P) - 1):
        p0, p1, p2, p3 = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        for t in np.linspace(0, 1, steps, endpoint=False):
            u = 1 - t
            out.append((u ** 3 * p1[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t ** 3 * p2[0],
                        u ** 3 * p1[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t ** 3 * p2[1]))
    out.append(P[-1])
    return out


def blurred(mask, r):
    img = Image.fromarray(np.clip(mask * 255, 0, 255).astype(np.uint8))
    return np.asarray(img.filter(ImageFilter.GaussianBlur(r)), float) / 255


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def march(f, step):
    """Marching squares at level 0 on f (sampled every `step` px): polylines in image pixels."""
    h, w = f.shape
    a, b, c, d = f[:-1, :-1], f[:-1, 1:], f[1:, 1:], f[1:, :-1]
    idx = (a > 0) * 1 + (b > 0) * 2 + (c > 0) * 4 + (d > 0) * 8
    ii, jj = np.nonzero((idx > 0) & (idx < 15))

    def ept(e, i, j):  # edge id -> point
        kind = e[0]
        if kind == 'h':  # (i, j)-(i, j+1)
            fa, fb = f[i, j], f[i, j + 1]
            t = fa / (fa - fb)
            return ((j + t) * step, i * step)
        fa, fb = f[i, j], f[i + 1, j]
        t = fa / (fa - fb)
        return (j * step, (i + t) * step)

    T, R, B, L = (lambda i, j: ('h', i, j)), (lambda i, j: ('v', i, j + 1)), (lambda i, j: ('h', i + 1, j)), (lambda i, j: ('v', i, j))
    table = {1: [(L, T)], 2: [(T, R)], 3: [(L, R)], 4: [(R, B)], 5: [(L, T), (R, B)], 6: [(T, B)], 7: [(L, B)],
             8: [(B, L)], 9: [(T, B)], 10: [(T, R), (B, L)], 11: [(R, B)], 12: [(R, L)], 13: [(T, R)], 14: [(L, T)]}
    adj = {}
    for i, j in zip(ii, jj):
        for e1, e2 in table[int(idx[i, j])]:
            k1, k2 = e1(i, j), e2(i, j)
            adj.setdefault(k1, []).append(k2)
            adj.setdefault(k2, []).append(k1)
    seen, lines = set(), []
    for start in list(adj):
        if start in seen:
            continue
        # walk to an end (or round a loop)
        line = [start]
        seen.add(start)
        cur = start
        while True:
            nx = [k for k in adj[cur] if k not in seen]
            if not nx:
                break
            cur = nx[0]
            seen.add(cur)
            line.append(cur)
        cur = start
        while True:
            nx = [k for k in adj[cur] if k not in seen]
            if not nx:
                break
            cur = nx[0]
            seen.add(cur)
            line.insert(0, cur)
        if len(line) > 3:
            lines.append([ept(k, k[1], k[2]) for k in line])
    return lines


def dashed(d, pts, on, off, width, fill):
    acc, draw_on, seg = 0.0, True, [pts[0]]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        L = np.hypot(x1 - x0, y1 - y0)
        pos = 0.0
        while pos < L:
            left = (on if draw_on else off) - acc
            take = min(left, L - pos)
            pos += take
            acc += take
            px, py = x0 + (x1 - x0) * pos / L, y0 + (y1 - y0) * pos / L
            if draw_on:
                seg.append((px, py))
            if acc >= (on if draw_on else off) - 1e-6:
                if draw_on and len(seg) > 1:
                    d.line(seg, fill=fill, width=width, joint='curve')
                draw_on, acc, seg = not draw_on, 0.0, [(px, py)]
    if draw_on and len(seg) > 1:
        d.line(seg, fill=fill, width=width, joint='curve')


def lines():
    H, W = MH, MW
    ys, xs = np.mgrid[0:H, 0:W].astype(float)
    X, Y = xs + OX, ys + OY

    # Road corridor and stop clearings (map px).
    road = Image.new('L', (W, H), 0)
    dr = ImageDraw.Draw(road)
    rp = [(x - OX, y - OY) for x, y in catmull(ROUTE)]
    dr.line(rp, fill=255, width=14, joint='curve')
    for x, y in STOPS:
        dr.ellipse([x - OX - 46, y - OY - 46, x - OX + 46, y - OY + 46], fill=255)
    road = np.asarray(road, float) / 255
    corr_n = np.clip(blurred(road, 9) * 1.6, 0, 1)        # the clear strip under the road and stops
    corr_w = np.clip(blurred(road, 60) * 2.2, 0, 1)       # keeps the coast and forests away

    # Island: a squarish disc, wobbled; never within reach of the road.
    p = 3.0
    r = (np.abs((X - 960) / 885) ** p + np.abs((Y - 566) / 528) ** p) ** (1 / p)
    wob = fnoise(H, W, 81, 7) * 0.05 + fnoise(H, W, 82, 22) * 0.016 + fnoise(H, W, 83, 60) * 0.004
    coast = 1 - r - wob + corr_w * 0.07
    land = coast > 0

    # Height: coastal plain, rolling hills, a range across the north with its peaks where the road climbs.
    inner = smooth(0.0, 0.42, coast)
    def g(cx, cy, sx, sy, a):
        return a * np.exp(-(((X - cx) / sx) ** 2 + ((Y - cy) / sy) ** 2))
    mtn = (g(1470, 190, 260, 200, 1.0) + g(1060, 150, 300, 170, 0.85) + g(560, 170, 260, 180, 0.8) +
           g(1760, 420, 160, 200, 0.45) + g(260, 300, 200, 220, 0.4))
    rn = np.clip(1 - np.abs(fnoise(H, W, 84, 9)), 0, 1)
    hills = fnoise(H, W, 85, 6)
    lowland = smooth(500, 1000, Y)
    Hh = (0.24 * inner + 0.62 * np.clip(mtn, 0, 1.25) * (0.62 + 0.38 * rn ** 1.5) + 0.05 * hills * inner * (1 - 0.5 * lowland))
    Hh = np.where(land, Hh, -0.05)

    # Lake: flatten it so no contour crosses.
    lake_r = np.sqrt(((X - 300) / 94) ** 2 + ((Y - 430) / 54) ** 2) + fnoise(H, W, 86, 40) * 0.05
    lake = lake_r < 1
    Hh = np.where(lake_r < 1.25, np.minimum(Hh, np.percentile(Hh[lake], 20)), Hh)

    # Contours by distance to the nearest level (anti-aliased, one px), every fifth heavier.
    K = 22
    fy, fx = np.gradient(Hh * K)
    gm = np.maximum(np.hypot(fx, fy), 1e-4)
    f = Hh * K
    dist = np.abs(f - np.round(f)) / gm
    minor = np.clip(1.0 - (dist - 0.45), 0, 1)
    f5 = f / 5
    d5 = np.abs(f5 - np.round(f5)) * 5 / gm
    major = np.clip(1.0 - (d5 - 0.85), 0, 1)
    cont = np.maximum(minor * 0.24, major * 0.46)
    cont *= land & ~lake
    cont *= smooth(0.004, 0.03, coast)  # no contour on the coastline itself
    cont *= 1 - corr_n * 0.85

    # Drawn strokes at twice the size.
    big = Image.new('L', (W * S, H * S), 0)
    d = ImageDraw.Draw(big)

    # Hachures on the peaks: short strokes down the slope, denser and darker as it steepens.
    gy, gx = np.gradient(Hh)
    slope = np.hypot(gx, gy)
    rng = np.random.default_rng(87)
    sp = 7.0
    for y0 in np.arange(0, H, sp):
        for x0 in np.arange(0, W, sp):
            x, y = x0 + rng.uniform(-2.5, 2.5), y0 + rng.uniform(-2.5, 2.5)
            iy, ix = int(y), int(x)
            if iy >= H or ix >= W or not land[iy, ix] or lake[iy, ix]:
                continue
            h, s = Hh[iy, ix], slope[iy, ix]
            if h < 0.36 or s < 0.0016 or corr_n[iy, ix] > 0.25:
                continue
            k = smooth(0.0016, 0.006, s) * smooth(0.36, 0.6, h)
            if rng.uniform() > 0.35 + 0.65 * k:
                continue
            ux, uy = -gx[iy, ix] / s, -gy[iy, ix] / s
            L = 4 + 9 * k
            v = int(255 * (0.28 + 0.36 * k) * (1 - corr_n[iy, ix]))
            d.line([(x * S, y * S), ((x + ux * L) * S, (y + uy * L) * S)], fill=v, width=2)

    # Summit marks.
    for cx, cy in ((1060, 150), (560, 170), (1760, 410), (250, 300)):
        px, py = (cx - OX) * S, (cy - OY) * S
        d.polygon([(px, py - 13 * S), (px - 9 * S, py + 6 * S), (px + 9 * S, py + 6 * S)], outline=210, width=3)

    # Coast: dashed, then three offshore lines (levels of the blurred land mask).
    shore = march(coast[::2, ::2], 2)
    for pl in shore:
        if len(pl) > 6:
            dashed(d, [(x * S, y * S) for x, y in pl], 16 * S, 7 * S, 5, 235)
    lb = blurred(land.astype(float), 16)
    for lev, val in ((0.30, 120), (0.13, 80), (0.045, 50)):
        for pl in march((lb - lev)[::2, ::2], 2):
            if len(pl) > 10:
                d.line([(x * S, y * S) for x, y in pl], fill=val, width=2, joint='curve')

    # Lake: shore line and water lines.
    for pl in march((1 - lake_r)[::2, ::2], 2):
        if len(pl) > 6:
            d.line([(x * S, y * S) for x, y in pl], fill=230, width=3, joint='curve')
    wl = Image.new('L', (W * S, H * S), 0)
    dw = ImageDraw.Draw(wl)
    for yy in range(int((430 - 60 - OY) * S), int((430 + 60 - OY) * S), 7 * S):
        dw.line([(0, yy), (W * S, yy)], fill=120, width=2)
    lake_big = Image.fromarray((lake & (lake_r < 0.86)).astype(np.uint8) * 255).resize((W * S, H * S))
    big = Image.fromarray(np.maximum(np.asarray(big), np.minimum(np.asarray(wl), np.asarray(lake_big))))
    d = ImageDraw.Draw(big)

    # Rivers: wiggled polylines, widening downstream.
    def river(pts, w0, w1, seed):
        rr = np.random.default_rng(seed)
        P = catmull(pts, 18)
        P = np.array(P)
        t = np.linspace(0, 1, len(P))
        tan = np.gradient(P, axis=0)
        nrm = np.stack([-tan[:, 1], tan[:, 0]], 1) / (np.linalg.norm(tan, axis=1)[:, None] + 1e-9)
        wig = np.convolve(rr.normal(0, 1, len(P)), np.ones(5) / 5, 'same') * 5
        P = P + nrm * wig[:, None]
        for i in range(len(P) - 1):
            wd = w0 + (w1 - w0) * t[i]
            d.line([((P[i][0] - OX) * S, (P[i][1] - OY) * S), ((P[i + 1][0] - OX) * S, (P[i + 1][1] - OY) * S)],
                   fill=215, width=max(2, int(round(wd * S))))
    river([(1180, 250), (1130, 380), (1105, 480), (1090, 566), (1030, 660), (965, 772), (985, 870), (1030, 990), (1050, 1110)], 1.1, 2.6, 91)
    river([(470, 300), (400, 350), (352, 400)], 1.0, 1.5, 92)
    river([(222, 466), (170, 560), (135, 650), (96, 730)], 1.4, 2.0, 93)
    river([(1740, 290), (1770, 420), (1800, 540), (1845, 640)], 1.0, 1.8, 94)

    # Woods: little tree marks in a few lowland patches, clear of the road.
    blobs = fnoise(H, W, 95, 7)
    woods = (blobs > 1.35) & land & ~lake & (Hh < 0.42) & (corr_w < 0.55) & (coast > 0.05)
    placed = []
    for _ in range(9000):
        x, y = rng.uniform(0, W), rng.uniform(0, H)
        if not woods[int(y), int(x)]:
            continue
        if any((x - a) ** 2 + (y - b) ** 2 < 14 ** 2 for a, b in placed[-120:]):
            continue
        placed.append((x, y))
        px, py = x * S, y * S
        d.ellipse([px - 4 * S, py - 4 * S, px + 4 * S, py + 4 * S], outline=150, width=3)
        d.line([(px, py + 4 * S), (px, py + 7 * S)], fill=150, width=3)

    strokes = np.asarray(big.resize((W, H), Image.LANCZOS), float) / 255
    a = np.clip(np.maximum(cont, strokes), 0, 1)
    a = np.round(a * 48) / 48  # few levels: the linework compresses well
    white = np.full((H, W, 3), (240, 247, 255), float)
    save('v03-lines.webp', white, a * 255, lossless=True)
    print('stops on land:', all(coast[int(y - OY), int(x - OX)] > 0.04 for x, y in STOPS))


if __name__ == '__main__':
    cyan()
    vellum()
    well()
    card()
    ink()
    grain()
    tape()
    lines()
