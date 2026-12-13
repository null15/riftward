#!/usr/bin/env python3
"""
Bakes round 7's variant v07, carved stone: granite slabs with chiselled bevels and inlaid green stone. Everything
is drawn here from noise and geometry (numpy and PIL); no reference pixels. One light for every surface: from the
upper left (west-north-west), low, so a relief casts long shadows to the lower right.

Tiling textures (each wraps without a seam):
  v07-granite  the slab: a mid-grey granite, a mosaic of feldspar and smoky quartz crystals with black biotite
               flecks (512 px);
  v07-chisel   the same granite dressed with diagonal tool marks: bevels, grooves and the floor (256 px);
  v07-well     honed black stone, nearly calm: every word and number sits on it (256 px);
  v07-face     honed light granite, low contrast: buttons and key caps (256 px);
  v07-jade     polished green stone with soft veins: the road, primary buttons, capacity cells (256 px);
  v07-iron     dark forged iron: lock badges (128 px);
  v07-speck    a mid-grey crystal speckle (mean 128) that CSS lays over a colour or the relief (256 px).

Pictures (not tiling):
  v07-relief   the map, 1920 x 1080: a carved stone tablet of The Crossroads, a height field (terraced land,
               ridged mountains, a bay and a tarn carved with ripple lines, rivers, stippled forests, the causeway's
               bed, the Ward's bastion, the rift's fissure, a chamfered rim) lit from the side with marched shadows;
  v07-gem-*    the stops: an octagonal step-cut gem in a chiselled granite collar, at twice display size:
               cleared (emerald), open (bright jade), locked (dull grey);
  v07-cg-*     small cut gems in each rune school's colour, for rune costs.

Run: python3 -I docs/mockups/hud7/tex/v07.py [tiles] [gems] [relief]   (no argument: all)
"""
import os
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
LIGHT2 = np.array([-0.82, -0.57])  # towards the light, image axes (x right, y down)
LIGHT2 = LIGHT2 / np.linalg.norm(LIGHT2)


def save(name, rgb, alpha=None, lossless=True, q=88):
    rgb = np.clip(rgb, 0, 255).astype(np.uint8)
    img = Image.fromarray(rgb, 'RGB') if alpha is None else Image.fromarray(np.dstack([rgb, np.clip(alpha, 0, 255).astype(np.uint8)]), 'RGBA')
    path = os.path.join(HERE, name)
    if lossless:
        img.save(path, lossless=True, method=6)
    else:
        img.save(path, quality=q, method=6)
    print('%-22s %5d x %-5d %7.1f KB' % (name, rgb.shape[1], rgb.shape[0], os.path.getsize(path) / 1024))


# ---------------------------------------------------------------- noise

def fnoise(h, w, seed, beta=2.0, lo=1.0, hi=None, ax=1.0, ay=1.0):
    """Periodic noise from filtered white noise (so it tiles): power ~ 1/f^beta between lo and hi cycles a tile.
    ax, ay stretch it (a larger ax makes features shorter along x)."""
    r = np.random.default_rng(seed)
    F = np.fft.fft2(r.standard_normal((h, w)))
    fy = np.fft.fftfreq(h)[:, None] * h * ay
    fx = np.fft.fftfreq(w)[None, :] * w * ax
    f = np.sqrt(fx ** 2 + fy ** 2)
    f[0, 0] = 1
    amp = f ** (-beta / 2)
    amp[f < lo] = 0
    if hi:
        amp = amp * np.exp(-(f / hi) ** 2)
    out = np.real(np.fft.ifft2(F * amp))
    return (out - out.mean()) / (out.std() + 1e-9)


def voronoi(h, w, cell, seed, wrap=True):
    """Jittered-grid Voronoi: the nearest site's id, F1 and F2. Tiles when h and w are multiples of cell."""
    gh, gw = h // cell + (0 if wrap else 2), w // cell + (0 if wrap else 2)
    r = np.random.default_rng(seed)
    pts = r.uniform(0.08, 0.92, (gh, gw, 2))
    ys, xs = np.mgrid[0:h, 0:w].astype(float) + 0.5
    cy = (ys // cell).astype(int)
    cx = (xs // cell).astype(int)
    best = np.full((h, w), 1e9); second = np.full((h, w), 1e9); ids = np.zeros((h, w), int)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            ny, nx = cy + dy, cx + dx
            my, mx = ny % gh, nx % gw
            py = (ny + pts[my, mx, 0]) * cell
            px = (nx + pts[my, mx, 1]) * cell
            d = np.hypot(ys - py, xs - px)
            idv = my * gw + mx
            m = d < best
            second = np.where(m, best, np.minimum(second, d))
            ids = np.where(m, idv, ids)
            best = np.where(m, d, best)
    return ids, best, second


def hashf(ids, seed):
    """A repeatable value in [0, 1) for each integer id."""
    x = (ids.astype(np.int64) * 2654435761 + seed * 97531) % 4294967296
    x = (x ^ (x >> 13)) * 1274126177 % 4294967296
    return (x % 100003) / 100003.0


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def blur(a, s):
    """Gaussian blur through the FFT (wraps; fine for tiles, and the relief pads first)."""
    h, w = a.shape
    fy = np.fft.fftfreq(h)[:, None]
    fx = np.fft.fftfreq(w)[None, :]
    g = np.exp(-2 * (np.pi * s) ** 2 * (fx ** 2 + fy ** 2))
    return np.real(np.fft.ifft2(np.fft.fft2(a) * g))


# ---------------------------------------------------------------- granite family

def granite_value(n, seed, coarse=8, fine=4, bio=0.11):
    """A granite value map in about [0, 1]: crystals of feldspar and smoky quartz, black biotite flecks."""
    ids, f1, f2 = voronoi(n, n, coarse, seed)
    hv = hashf(ids, seed)
    quartz = hv < 0.30
    v = np.where(quartz, 0.60 + 0.05 * hashf(ids, seed + 1), 0.71 + 0.07 * hashf(ids, seed + 2))
    v = v - 0.035 * smooth(1.6, 0.0, f2 - f1)  # crystal boundaries
    fid, g1, g2 = voronoi(n, n, fine, seed + 5)
    fh = hashf(fid, seed + 6)
    flake = (fh < bio) & (g1 < fine * 0.5)
    v = np.where(flake, 0.22 + 0.10 * hashf(fid, seed + 7), v)
    v = v + 0.05 * fnoise(n, n, seed + 8, 2.6, 1, 10) + 0.018 * fnoise(n, n, seed + 9, 0.6, 30)
    warm = 0.5 + 0.5 * np.tanh(2 * fnoise(n, n, seed + 10, 3, 1, 6))  # a faint warm or cool drift of feldspar
    return np.clip(v, 0, 1), warm, quartz


def granite_rgb(n, seed, base=(170, 174, 176), contrast=1.0, lift=0.0, **kw):
    v, warm, quartz = granite_value(n, seed, **kw)
    m = v.mean()
    v = m + (v - m) * contrast + lift
    tint = np.stack([1.0 + 0.025 * warm, 1.0 + 0.005 * warm, 1.0 - 0.02 * warm], -1)
    tint = np.where(quartz[..., None], np.array([0.96, 0.98, 1.03]), tint)
    return v[..., None] * np.array(base, float) * tint


def chisel_marks(n, seed, period=8):
    """Diagonal tool marks: parallel shallow grooves, wavering, tileable (n a multiple of period)."""
    ys, xs = np.mgrid[0:n, 0:n].astype(float)
    wob = 1.3 * fnoise(n, n, seed, 3, 1, 5)
    s = np.sin(2 * np.pi * (xs + ys) / period + wob)
    depth = 0.5 + 0.5 * fnoise(n, n, seed + 1, 2.5, 1, 8)
    return np.clip(s, -1, 1) * np.clip(depth, 0, 1)


def tiles():
    g = granite_rgb(512, 11, base=(150, 154, 155), contrast=0.62, bio=0.06)
    save('v07-granite.webp', g, lossless=False, q=86)

    c = granite_rgb(256, 21, base=(146, 150, 151), contrast=0.75, bio=0.08)
    marks = chisel_marks(256, 23)
    c = c * (1 + 0.11 * marks)[..., None]
    save('v07-chisel.webp', c, lossless=False, q=86)

    n = 256
    v = 1 + 0.05 * fnoise(n, n, 31, 3, 1, 8) + 0.015 * fnoise(n, n, 32, 0.5, 40)
    fid, g1, _ = voronoi(n, n, 8, 33)
    glint = (hashf(fid, 34) < 0.07) & (g1 < 2.0)
    v = v + 0.10 * glint
    vein = np.exp(-((fnoise(n, n, 35, 3.2, 1, 6) - 0.4) * 9) ** 2)
    v = v + 0.05 * vein
    save('v07-well.webp', v[..., None] * np.array([27, 30, 32], float), lossless=True)

    f = granite_rgb(256, 41, base=(160, 164, 165), contrast=0.45, lift=0.06, coarse=8, fine=4, bio=0.10)
    save('v07-face.webp', f, lossless=False, q=88)

    # Jade: a cloudy green body, a few pale veins and dark inclusions, polished (no grain).
    cloud = fnoise(n, n, 51, 3.4, 1, 8)
    hue = fnoise(n, n, 52, 3.4, 1, 5)
    base = np.array([42, 118, 78], float)[None, None] * (1 + 0.13 * cloud)[..., None]
    base = base + np.stack([7 * hue, 5 * hue, -3 * hue], -1)
    vein = np.exp(-((fnoise(n, n, 53, 3.0, 1, 6, ax=1.0, ay=0.6) - 0.3) * 14) ** 2)
    base = base * (1 - 0.30 * vein[..., None]) + np.array([150, 214, 176.0]) * 0.30 * vein[..., None]
    mott = smooth(0.6, 1.6, fnoise(n, n, 54, 2.2, 3, 24))
    base = base * (1 + 0.12 * mott)[..., None]
    inc = smooth(2.0, 2.7, fnoise(n, n, 55, 1.6, 4, 40))
    base = base * (1 - 0.45 * inc[..., None]) + np.array([14, 50, 34.0]) * 0.45 * inc[..., None]
    save('v07-jade.webp', base, lossless=False, q=90)

    # Iron: dark, hammered (shallow dimples), a faint bloom of oxide.
    m = 128
    _, d1, _ = voronoi(m, m, 16, 61)
    dimple = (d1 / 11.0) ** 2
    v = 1 + 0.10 * np.clip(dimple, 0, 1) + 0.04 * fnoise(m, m, 62, 1, 10)
    ox = smooth(0.9, 2.2, fnoise(m, m, 63, 3, 1, 6))
    rgb = v[..., None] * np.array([50, 54, 58], float)
    rgb = rgb * (1 - 0.25 * ox[..., None]) + np.array([86, 70, 58.0]) * 0.25 * ox[..., None]
    save('v07-iron.webp', rgb, lossless=False, q=90)

    sv, _, _ = granite_value(256, 71, coarse=8, fine=4, bio=0.15)
    s = 128 + (sv - sv.mean()) * 70
    save('v07-speck.webp', np.dstack([s, s, s]), lossless=False, q=88)


# ---------------------------------------------------------------- the relief

W, H = 1920, 1080
ROAD = [(160, 940), (360, 940), (360, 730), (590, 730), (590, 520), (820, 520), (820, 300), (1840, 300)]


def dist_polyline(X, Y, pts):
    d = np.full(X.shape, 1e9)
    for (x1, y1), (x2, y2) in zip(pts, pts[1:]):
        vx, vy = x2 - x1, y2 - y1
        L2 = vx * vx + vy * vy
        t = np.clip(((X - x1) * vx + (Y - y1) * vy) / L2, 0, 1)
        d = np.minimum(d, np.hypot(X - (x1 + t * vx), Y - (y1 + t * vy)))
    return d


def wiggle(pts, seed, amp, step=12):
    """Resamples a polyline every `step` px and pushes it sideways by smooth noise (a river's meander)."""
    r = np.random.default_rng(seed)
    out = []
    for (x1, y1), (x2, y2) in zip(pts, pts[1:]):
        n = max(2, int(np.hypot(x2 - x1, y2 - y1) / step))
        for i in range(n):
            t = i / n
            out.append((x1 + (x2 - x1) * t, y1 + (y2 - y1) * t))
    out.append(pts[-1])
    out = np.array(out)
    k = len(out)
    off = np.cumsum(r.normal(0, 1, (k, 2)), 0)
    off = off - np.linspace(off[0], off[-1], k)
    off = off / (np.abs(off).max() + 1e-9) * amp
    return [tuple(p) for p in out + off]


def relief():
    Y, X = np.mgrid[0:H, 0:W].astype(float)
    nb = lambda s, b, lo, hi=None, **k: fnoise(H, W, s, b, lo, hi, **k)

    # Land: rising to the north and west, a bay sunk into the south-east, the sea along the south.
    h = 0.20 + 0.36 * (1 - Y / H) ** 1.2 + 0.06 * (1 - X / W)
    h -= 0.30 * np.exp(-(((X - 1480) / 330) ** 2 + ((Y - 890) / 170) ** 2))
    h -= 0.24 * smooth(1000, 1075, Y + 30 * nb(2, 3.5, 1, 14)) * smooth(520, 720, X)
    h += 0.05 * nb(3, 3.6, 1, 9) + 0.006 * nb(4, 2.6, 6, 24)
    for cx, cy, rx, ry, a in [(150, 600, 110, 160, 0.09), (520, 880, 130, 60, 0.05), (230, 250, 170, 100, 0.07),
                              (700, 640, 90, 70, 0.05), (1010, 470, 120, 90, 0.06), (1660, 560, 150, 110, 0.08),
                              (1780, 860, 110, 120, 0.07), (1420, 905, 56, 30, 0.10)]:
        h += a * np.exp(-(((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2))
    # A tarn on the western plateau.
    h -= 0.12 * np.exp(-(((X - 470) / 95) ** 4 + ((Y - 385) / 50) ** 4) ** 0.5 * 1.4)

    # Terraces: flat benches cut with an even chiselled bevel, like a stepped model cut from one block.
    L = 11
    level = np.floor(np.clip(h, 0, 1.2) * L)
    pad = 32
    ht = blur(np.pad(level / L, pad, mode='edge'), 2.4)[pad:-pad, pad:-pad]

    # Mountains: a ridged multifractal along the north and around the rift, on top of the benches.
    rid = np.zeros_like(h); amp = 1.0; tot = 0
    for o in range(4):
        n_ = fnoise(H, W, 50 + o, 2.0, 5 * 2 ** o, 14 * 2 ** o)
        rid += amp * (1 - np.clip(np.abs(n_) / 2.2, 0, 1)) ** 5
        tot += amp; amp *= 0.5
    rid = rid / tot
    mN = smooth(250, 120, Y + 26 * nb(6, 3.5, 1, 12)) * smooth(40, 220, X) * smooth(1880, 1640, X)
    mR = np.exp(-(((X - 1830) / 110) ** 2 + ((Y - 300) / 210) ** 2))
    ht = ht + (0.62 * mN + 0.5 * mR) * rid ** 1.3 + 0.02 * mN

    # Water: everything below the waterline is a flat carved field with ripple grooves.
    wl = 0.13
    water = smooth(wl + 0.005, wl - 0.005, ht)
    wave = 0.5 + 0.5 * np.sin(2 * np.pi * (Y + 7 * nb(7, 3, 2, 40) + 0.08 * X * np.sin(Y / 140)) / 11)
    ripple = -0.008 * smooth(0.72, 0.95, wave)
    ht = ht * (1 - water) + (wl - 0.03 + ripple) * water

    # Rivers: carved channels from the ranges to the bay and the sea.
    rivers = [[(1150, 110), (1125, 250), (1185, 420), (1260, 610)],
              [(1575, 140), (1560, 300), (1515, 470)],
              [(300, 290), (262, 520), (205, 760), (118, 1030)],
              [(700, 120), (690, 300), (740, 440)]]
    for i, r in enumerate(rivers):
        d = dist_polyline(X, Y, wiggle(r, 80 + i, 26))
        ht = ht - 0.04 * np.exp(-(d / 5.0) ** 2) + 0.006 * np.exp(-((d - 9) / 3) ** 2)

    # Forests: stippled domes in patches on the middle benches.
    fmask = smooth(0.45, 1.0, nb(8, 3.4, 2, 24)) * (1 - water) * smooth(0.18, 0.24, ht) * smooth(0.62, 0.5, ht)
    _, fd, _ = voronoi(H - H % 9, W - W % 9, 9, 9)
    fd = np.pad(fd, ((0, H % 9), (0, W % 9)), mode='edge')
    dome = np.sqrt(np.clip(1 - (fd / 4.2) ** 2, 0, 1))
    ht = ht + 0.012 * dome * fmask

    # The causeway's bed: a smooth embankment along the road (the green inlay is laid over it in the page).
    dr = dist_polyline(X, Y, ROAD)
    pad = 64
    hp = np.pad(ht, pad, mode='edge')
    sm = blur(hp, 26)[pad:-pad, pad:-pad]
    bed = smooth(34, 22, dr)
    ht = ht * (1 - bed) + (np.maximum(sm, wl + 0.02) + 0.012) * bed
    # A kerb: a low raised line along each side of the bed.
    ht = ht + 0.006 * np.exp(-((dr - 25) / 2.2) ** 2)

    # The Ward: a square bastion with four round towers, at the road's start.
    wx, wy = 160, 940
    sq = np.maximum(np.abs(X - wx), np.abs(Y - wy))
    bast = smooth(42, 38, sq)
    tow = np.zeros_like(X)
    for ox in (-38, 38):
        for oy in (-38, 38):
            tow = np.maximum(tow, smooth(15, 12, np.hypot(X - wx - ox, Y - wy - oy)))
    court = smooth(26, 23, sq)
    top = sm[wy, wx] + 0.07
    ht = ht * (1 - bast) + top * bast
    ht = ht - 0.025 * court + 0.05 * tow * (1 - court)

    # The rift: a jagged fissure split deep into the massif, its lips broken up.
    rift = [(1832, 176), (1846, 214), (1828, 250), (1852, 300), (1836, 352), (1856, 404), (1842, 440)]
    dfz = dist_polyline(X, Y, rift)
    taper = smooth(170, 220, Y) * smooth(450, 400, Y)
    ht = ht + 0.05 * np.exp(-(dfz / 26) ** 2) * (1 + 0.6 * nb(10, 1.5, 10, 120))
    ht = ht - 0.32 * smooth(6.5, 1.5, dfz) * taper

    # The rim: a raised frame with an inner chamfer, and an outer bevel where the tablet ends.
    e = np.minimum(np.minimum(X, W - 1 - X), np.minimum(Y, H - 1 - Y))
    frame = 0.66
    inner = np.minimum(ht, frame - 0.03 + 0.6 * smooth(40, 140, e))
    ht = np.where(e < 22, frame, np.where(e < 36, frame + (inner - frame) * smooth(22, 36, e), inner))
    ht = ht - 0.03 * smooth(6, 0, e)

    # ---- light: diffuse, marched shadows, cavities
    Hpx = 130.0
    hz = ht * Hpx
    gy, gx = np.gradient(hz)
    nz = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1)
    elev = np.radians(30)
    lx, ly, lz = LIGHT2[0] * np.cos(elev), LIGHT2[1] * np.cos(elev), np.sin(elev)
    diff = np.clip((-gx * lx - gy * ly + lz) * nz, 0, 1)

    P = 260
    hp = np.pad(hz, P, mode='edge')
    occ = np.zeros_like(hz)
    tan = np.tan(elev)
    for k in range(1, 130):
        t = k * 1.8
        dx, dy = int(round(t * LIGHT2[0])), int(round(t * LIGHT2[1]))
        sh = hp[P + dy:P + dy + H, P + dx:P + dx + W]
        occ = np.maximum(occ, (sh - (hz + t * tan)) / (0.06 * t + 1.5))
    shadow = 1 - 0.82 * np.clip(occ, 0, 1)

    hpz = np.pad(hz, 64, mode='edge')
    cav = np.clip((blur(hpz, 7)[64:-64, 64:-64] - hz) * 0.05, 0, 0.45) + np.clip((blur(hpz, 24)[64:-64, 64:-64] - hz) * 0.012, 0, 0.25)
    ao = 1 - cav

    # ---- colour: strata that shift a little per bench, cool water, pale peaks, a violet stain at the rift
    lv = np.clip(level, 0, 12).astype(int)
    strata = np.array([[1.00, 1.00, 1.00], [0.97, 1.00, 1.03], [1.03, 1.01, 0.97], [0.99, 1.02, 1.00], [1.02, 0.99, 0.98],
                       [0.97, 0.99, 1.02], [1.02, 1.02, 0.99], [0.98, 1.00, 1.01], [1.01, 0.99, 0.99], [0.99, 1.01, 1.02],
                       [1.02, 1.00, 0.98], [0.98, 0.99, 1.00], [1.00, 1.00, 1.00]])
    bright = 1 + 0.035 * np.sin(lv * 2.3)
    alb = np.array([90, 93, 92], float)[None, None] * strata[lv] * bright[..., None]
    alb = alb * (1 + 0.05 * nb(12, 3, 2, 50))[..., None]
    peak = smooth(0.62, 0.95, ht) * (1 - smooth(20, 30, e))
    alb = alb * (1 + 0.12 * peak[..., None])
    water = water * smooth(30, 40, e)
    alb = alb * (1 - water[..., None]) + np.array([62, 72, 80.0]) * water[..., None]
    roadc = smooth(30, 20, dr)
    alb = alb * (1 - 0.6 * roadc[..., None]) + np.array([112, 114, 110.0]) * 0.6 * roadc[..., None]
    stain = np.exp(-(((X - 1842) / 90) ** 2 + ((Y - 310) / 170) ** 2))
    alb = alb * (1 - 0.25 * stain[..., None]) + np.array([96, 80, 120.0]) * 0.25 * stain[..., None]
    alb = alb * (1 - 0.12 * smooth(22, 0, e))[..., None]

    lit = 0.27 + 1.0 * diff * shadow
    rgb = alb * lit[..., None] * ao[..., None]
    # Wet sheen on the water: a soft glint where the ripples face the light.
    rgb = rgb + (18 * water * np.clip(diff - 0.5, 0, 1) * shadow)[..., None]
    save('v07-relief.webp', rgb, lossless=False, q=80)


# ---------------------------------------------------------------- gems

def gem(name, size, color, kind='cut', S=4):
    """An octagonal step-cut gem in a chiselled granite collar, rendered at S x and scaled to `size` px."""
    n = size * S
    c = (n - 1) / 2
    Y, X = np.mgrid[0:n, 0:n].astype(float)
    R = n / 2 / 1.32  # the gem's apothem; the collar reaches 1.3
    u, v = (X - c) / R, (Y - c) / R
    au, av = np.abs(u), np.abs(v)
    dg = (au + av) / np.sqrt(2)
    d = np.maximum(np.maximum(au, av), dg)
    sector = np.where(d == au, np.where(u > 0, 0, 4), np.where(d == av, np.where(v > 0, 2, 6), 0))
    sector = np.where((d == dg) & (d > np.maximum(au, av)), np.where(u > 0, np.where(v > 0, 1, 7), np.where(v > 0, 3, 5)), sector)

    T = 0.58
    rings = [(0, T, 0.0), (T, 0.78, 0.85), (0.78, 0.93, 1.5), (0.93, 1.0, 2.8)]
    hgt = np.zeros_like(d)
    ring = np.zeros(d.shape, int)
    acc = 1.0
    for i, (a, b2, slope) in enumerate(rings):
        m = (d >= a) & (d < b2)
        hgt = np.where(m, acc - (d - a) * slope, hgt)
        ring = np.where(m, i, ring)
        acc -= (b2 - a) * slope
    gemm = d < 1.0
    # collar: slopes outwards and down from the gem's girdle
    col = (d >= 1.0) & (d < 1.30)
    chz = 0.30 - (d - 1.0) * 1.05
    chz = np.where(d < 1.04, 0.30 - (1.04 - d) * 3, chz)  # a seam
    hgt = np.where(col, chz, hgt)

    gy, gx = np.gradient(hgt * R * 0.55)
    nrm = np.sqrt(gx ** 2 + gy ** 2 + 1)
    elev = np.radians(42)
    L = np.array([LIGHT2[0] * np.cos(elev), LIGHT2[1] * np.cos(elev), np.sin(elev)])
    diff = np.clip((-gx * L[0] - gy * L[1] + L[2]) / nrm, 0, 1)
    # specular: half vector with the viewer straight above
    Hh = L + np.array([0, 0, 1.0]); Hh /= np.linalg.norm(Hh)
    spec = np.clip((-gx * Hh[0] - gy * Hh[1] + Hh[2]) / nrm, 0, 1)

    col_c = np.array(color, float)
    fid = np.where(ring == 0, -1, sector * 4 + ring)
    spark = 0.78 + 0.5 * hashf(fid, 7 if kind != 'dull' else 3)
    if kind == 'dull':
        spark = 0.9 + 0.15 * hashf(fid, 3)
    body = col_c[None, None] * (0.38 + 0.62 * diff)[..., None] * spark[..., None]
    # the table: a calm, slightly darker window with one soft reflection band, so a number reads on it
    tab = d < T
    band = np.exp(-(((u + v) * 0.7 + 0.25) / 0.35) ** 2)
    tk = 0.50 if kind == 'bright' else 0.62
    tabc = col_c[None, None] * (tk + 0.16 * (1 - (d / T) ** 2))[..., None] + (np.array([255, 255, 255.0]) - col_c) * 0.10 * band[..., None] * (kind != 'dull')
    body = np.where(tab[..., None], tabc, body)
    ex = 140 if kind != 'dull' else 18
    sp = spec ** ex * (1.0 if kind != 'dull' else 0.25)
    body = body + (255 * 0.85 * sp)[..., None] * (~tab)[..., None]
    # facet edges: a fine bright line where facets meet, brighter towards the light
    edge = np.zeros(d.shape, bool)
    for sy, sx in ((1, 0), (0, 1)):
        edge |= (np.roll(fid, sy, 0) != fid) | (np.roll(fid, sx, 1) != fid)
    edge &= gemm
    edgec = 40 + 50 * (0.5 + 0.5 * np.clip(-(u * LIGHT2[0] + v * LIGHT2[1]), -1, 1))
    body = body + (edge * edgec * (0.35 if kind == 'dull' else 1.0))[..., None]
    # a glow from within (bright stones only)
    if kind == 'bright':
        body = body + np.array([40, 70, 50.0]) * np.exp(-(d / 0.6) ** 2)[..., None]

    # collar: granite, lit as a bevel
    gr = granite_rgb(256, 91, base=(176, 180, 181), contrast=0.5, coarse=8, fine=4, bio=0.08)
    reps = n // 256 + 1
    gt = np.tile(gr, (reps, reps, 1))[:n, :n]
    colc = gt * (0.42 + 0.78 * diff)[..., None]
    colc = colc * (1 - 0.65 * smooth(1.06, 1.0, d))[..., None]
    rgb = np.where(gemm[..., None], body, colc)
    alpha = smooth(1.30, 1.285, d) * 255
    img = Image.fromarray(np.dstack([np.clip(rgb, 0, 255), alpha]).astype(np.uint8), 'RGBA')
    img = img.resize((size * 2, size * 2), Image.LANCZOS)
    a = np.asarray(img).astype(float)
    save(name, a[..., :3], a[..., 3], lossless=False, q=92)


def gems():
    gem('v07-gem-green.webp', 64, (34, 156, 96))
    gem('v07-gem-open.webp', 84, (88, 224, 150), kind='bright')
    gem('v07-gem-grey.webp', 56, (112, 116, 118), kind='dull')
    for school, colr in [('coffers', (222, 168, 58)), ('command', (62, 186, 150)), ('ward', (104, 140, 236)), ('rift', (206, 60, 178))]:
        gem('v07-cg-%s.webp' % school, 44, colr)


if __name__ == '__main__':
    import sys
    only = sys.argv[1:]
    if not only or 'tiles' in only:
        tiles()
    if not only or 'gems' in only:
        gems()
    if not only or 'relief' in only:
        relief()
    total = sum(os.path.getsize(os.path.join(HERE, f)) for f in os.listdir(HERE) if f.startswith('v07-'))
    print('total %.1f KB' % (total / 1024))
