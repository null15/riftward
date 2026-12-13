#!/usr/bin/env python3
"""
Bakes variant v02's materials (the war table) into tex/v02-*.webp. Everything is drawn here from noise and
geometry with numpy and PIL; no reference pixels. Tiling textures wrap without a seam (the noise is periodic:
white noise shaped in the frequency domain, so every tile edge meets its opposite edge).

  v02-walnut   the table: oiled walnut planks running into the distance (512 x 1024, tiles);
  v02-leather  tooled panel leather, pebbled, mottled (512, tiles);
  v02-well     the calm, smooth dark leather that holds words and numbers (256, tiles);
  v02-face     the lighter leather of a button or a tab (256, tiles);
  v02-brass    brushed brass for plates, coins, Begin (256, tiles);
  v02-linen    the cloth's weave, near white, laid over the painted map with multiply (256, tiles);
  v02-paper    kraft paper for the record tags (256, tiles);
  v02-oak      honey oak for the carved tokens (256, tiles);
  v02-iron     dark iron for locks and the locked tokens' badges (128, tiles);
  v02-map      the painted cloth map of The Crossroads (1240 x 1040, not a tile): relief, river, forests,
               mountains, the coast, the rift, the road, the hem and the fold creases;
  v02-frame    a border-image: a stitched seam with brass corner caps (RGBA 192);
  v02-studs    a border-image: a row of brass studs (RGBA 96);
  v02-rivet    one domed brass rivet with its shadow (RGBA 64).

The road and its stops are listed once here (STOPS) and again in parts/v02-table.html; both draw the same
Catmull-Rom curve through them.

Run: python3 -I docs/mockups/hud7/tex/v02.py
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

TEX = os.path.dirname(os.path.abspath(__file__))

# Map units (the cloth is 1240 x 1040). The Ward, Adventures 1 to 10, the rift.
MAP_W, MAP_H = 1240, 1040
STOPS = [(610, 968), (450, 884), (288, 780), (500, 688), (760, 716), (1000, 624), (930, 482), (660, 446), (390, 392), (520, 252), (800, 232), (1010, 112)]


def save(name, rgb, alpha=None, lossy=None):
    rgb = np.clip(rgb, 0, 255).astype(np.uint8)
    img = Image.fromarray(rgb, 'RGB') if alpha is None else Image.fromarray(np.dstack([rgb, np.clip(alpha, 0, 255).astype(np.uint8)]), 'RGBA')
    path = os.path.join(TEX, name)
    if lossy:
        img.save(path, quality=lossy, method=6)
    else:
        img.save(path, lossless=True, method=6)
    print('%-16s %4d x %4d  %6.1f KB' % (name, rgb.shape[1], rgb.shape[0], os.path.getsize(path) / 1024))


def fnoise(h, w, seed, beta=2.0, ax=1.0, ay=1.0, lo=0.0, hi=None):
    """Periodic noise, zero mean, unit deviation. beta sets the falloff (higher: smoother); ax, ay weigh the x and y
    frequencies (ay > ax gives features long in y); lo and hi band-limit in cycles per tile."""
    rng = np.random.default_rng(seed)
    F = np.fft.fft2(rng.normal(size=(h, w)))
    fy = np.fft.fftfreq(h)[:, None] * h * ay
    fx = np.fft.fftfreq(w)[None, :] * w * ax
    r = np.sqrt(fx * fx + fy * fy)
    r[0, 0] = 1.0
    amp = r ** (-beta / 2)
    amp[0, 0] = 0
    if lo:
        amp[r < lo] = 0
    if hi:
        amp[r > hi] = 0
    n = np.real(np.fft.ifft2(F * amp))
    return (n - n.mean()) / (n.std() + 1e-9)


def worley(n, cells, seed):
    """Periodic cellular noise: distances to the nearest and second nearest feature point, in cell units."""
    rng = np.random.default_rng(seed)
    pts = rng.random((cells, cells, 2))
    cs = n / cells
    yy, xx = np.mgrid[0:n, 0:n] + 0.5
    cy = (yy // cs).astype(int)
    cx = (xx // cs).astype(int)
    d1 = np.full((n, n), 9e9)
    d2 = np.full((n, n), 9e9)
    for oy in (-1, 0, 1):
        for ox in (-1, 0, 1):
            ny = (cy + oy) % cells
            nx = (cx + ox) % cells
            py = (cy + oy + pts[ny, nx, 0]) * cs
            px = (cx + ox + pts[ny, nx, 1]) * cs
            d = np.hypot(yy - py, xx - px)
            d2 = np.where(d < d1, d1, np.minimum(d2, d))
            d1 = np.minimum(d1, d)
    return d1 / cs, d2 / cs


def lerp(a, b, t):
    a = np.array(a, float)
    b = np.array(b, float)
    return a + (b - a) * t[..., None]


def ramp(t, stops):
    """Colour ramp: t in 0..1 through [(pos, (r, g, b)), ...]."""
    t = np.clip(t, 0, 1)
    out = np.zeros(t.shape + (3,))
    for (p0, c0), (p1, c1) in zip(stops[:-1], stops[1:]):
        m = (t >= p0) & (t <= p1)
        k = ((t - p0) / max(p1 - p0, 1e-6))[m]
        out[m] = np.array(c0, float) + (np.array(c1, float) - np.array(c0, float)) * k[:, None]
    return out


def shade(hgt, strength, lx=-1.0, ly=-1.0):
    """Lambert-ish relief from a periodic height field, lit from the top left."""
    gx = (np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)) / 2
    gy = (np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)) / 2
    l = np.array([lx, ly]) / np.hypot(lx, ly)
    return 1 + strength * (-(gx * l[0] + gy * l[1]))


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- walnut table
def walnut():
    W, H, P = 512, 1024, 128
    rng = np.random.default_rng(7)
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    warp = fnoise(H, W, 11, 3.2, ax=1, ay=7)
    warp2 = fnoise(H, W, 12, 2.4, ax=1, ay=4)
    figure = fnoise(H, W, 13, 3.0, ax=1, ay=3)
    pores = fnoise(H, W, 14, 0.6, ax=1, ay=10)
    out = np.zeros((H, W, 3))
    for i in range(W // P):
        m = (xx >= i * P) & (xx < (i + 1) * P)
        xl = xx - i * P
        off = rng.random() * 10
        t = xl * rng.uniform(0.07, 0.11) + 2.6 * warp + 0.8 * warp2 + off
        g = 0.5 + 0.5 * np.cos(2 * np.pi * t)
        lines = g ** 7
        fine = (0.5 + 0.5 * np.cos(2 * np.pi * (t * 3.1 + 0.3 * warp2))) ** 4
        fig = smooth(0.5 + 0.28 * figure + 0.15 * np.sin(2 * np.pi * (xl / P + off)))
        col = ramp(fig, [(0, (40, 24, 15)), (0.5, (74, 46, 28)), (1, (104, 68, 42))])
        col *= (1 - 0.38 * lines - 0.12 * fine)[..., None]
        col *= (1 - 0.22 * np.clip(pores - 1.2, 0, 2))[..., None]
        tone = rng.uniform(0.86, 1.1)
        col *= tone
        out[m] = col[m]
    # Oiled sheen: a soft warm lift along the grain.
    sheen = np.clip(fnoise(H, W, 15, 3.5, ax=1, ay=5), 0, None) * 0.07
    out += sheen[..., None] * np.array([120, 80, 40])
    # Seams between planks and a butt joint in each plank.
    for i in range(W // P):
        x0 = i * P
        out[:, x0:x0 + 2] *= 0.28
        out[:, (x0 + 2) % W] *= 1.18
        out[:, (x0 - 1) % W] *= 0.7
        for jy in (rng.integers(40, H // 2 - 40), rng.integers(H // 2 + 40, H - 40)):
            out[jy:jy + 2, x0 + 2:x0 + P] *= 0.3
            out[jy + 2, x0 + 2:x0 + P] *= 1.15
    out *= (1 + 0.03 * np.random.default_rng(16).normal(size=(H, W)))[..., None]
    save('v02-walnut.webp', out, lossy=86)


# ---------------------------------------------------------------- leathers
def leather(n, seed, base, light, dark, pebble=1.0, cells=72, mottle=1.0, crease=1.0):
    d1, d2 = worley(n, cells, seed)
    peb = np.sqrt(np.clip((d2 - d1) * 2.2, 0, 1))
    mot = fnoise(n, n, seed + 1, 3.2)
    mot2 = fnoise(n, n, seed + 2, 2.2, lo=6)
    cr = 1 - np.abs(fnoise(n, n, seed + 3, 2.6, ax=1, ay=2.5, lo=3))
    cr = np.clip((cr - 0.86) / 0.14, 0, 1) ** 2
    hgt = pebble * peb * 0.9 - crease * cr * 1.4
    lit = shade(hgt, 0.55)
    t = smooth(0.5 + 0.11 * mottle * mot + 0.07 * mottle * mot2)
    col = ramp(t, [(0, dark), (0.5, base), (1, light)])
    col *= lit[..., None]
    col *= (1 - 0.16 * pebble * (1 - peb))[..., None]
    col *= (1 + 0.02 * np.random.default_rng(seed + 4).normal(size=(n, n)))[..., None]
    return col


def leathers():
    save('v02-leather.webp', leather(512, 21, (78, 49, 32), (104, 68, 44), (50, 31, 21), 1.0, 96, 1.0, 1.0))
    save('v02-well.webp', leather(256, 31, (40, 26, 19), (48, 32, 23), (33, 21, 15), 0.35, 48, 0.6, 0.25))
    save('v02-face.webp', leather(256, 41, (98, 64, 41), (122, 82, 53), (72, 46, 30), 0.8, 48, 0.8, 0.6))


# ---------------------------------------------------------------- metals, cloth, paper, wood
def brass():
    n = 256
    br = fnoise(n, n, 51, 1.2, ax=14, ay=1)
    mot = fnoise(n, n, 52, 3.0)
    tar = np.clip(fnoise(n, n, 53, 2.6) - 0.9, 0, None)
    t = 0.58 + 0.07 * br + 0.09 * mot - 0.1 * tar
    col = ramp(t, [(0, (92, 62, 24)), (0.45, (178, 132, 58)), (0.7, (214, 170, 88)), (1, (246, 214, 140))])
    save('v02-brass.webp', col)


def iron():
    n = 128
    mot = fnoise(n, n, 61, 2.8)
    sp = fnoise(n, n, 62, 0.8)
    t = 0.45 + 0.1 * mot + 0.05 * sp
    col = ramp(t, [(0, (30, 31, 33)), (0.5, (74, 76, 80)), (1, (128, 130, 134))])
    save('v02-iron.webp', col)


def linen():
    n, p = 256, 4
    rng = np.random.default_rng(71)
    yy, xx = np.mgrid[0:n, 0:n].astype(float)
    cx = (xx // p).astype(int)
    cy = (yy // p).astype(int)
    over = (cx + cy) % 2 == 0
    fx = (xx % p + 0.5) / p
    fy = (yy % p + 0.5) / p
    warp_t = rng.uniform(0.9, 1.04, n // p)[cx]
    weft_t = rng.uniform(0.9, 1.04, n // p)[cy]
    slub_v = fnoise(n, n, 72, 1.6, ax=1, ay=9)
    slub_h = fnoise(n, n, 73, 1.6, ax=9, ay=1)
    prof_v = np.sin(np.pi * fx) ** 0.6 * (1 + 0.03 * slub_v) * warp_t
    prof_h = np.sin(np.pi * fy) ** 0.6 * (1 + 0.03 * slub_h) * weft_t
    v = np.where(over, 0.84 + 0.16 * prof_v, 0.84 + 0.16 * prof_h)
    gap = np.minimum(np.minimum(fx, 1 - fx), np.minimum(fy, 1 - fy))
    v *= 1 - 0.1 * np.clip(0.18 - gap, 0, None) / 0.18
    v *= 1 + 0.025 * fnoise(n, n, 74, 3)
    col = np.stack([v * 255, v * 248, v * 236], -1)
    save('v02-linen.webp', col)


def paper():
    n = 256
    mot = fnoise(n, n, 81, 2.8)
    fine = fnoise(n, n, 82, 0.9)
    big = Image.new('L', (3 * n, 3 * n), 128)
    d = ImageDraw.Draw(big)
    rng = np.random.default_rng(83)
    for _ in range(900):
        x, y = rng.uniform(n, 2 * n, 2)
        a = rng.uniform(0, np.pi)
        L = rng.uniform(4, 16)
        c = int(rng.choice([100, 150, 165]))
        for ox in (-n, 0, n):
            for oy in (-n, 0, n):
                d.line([(x + ox, y + oy), (x + ox + L * np.cos(a), y + oy + L * np.sin(a))], fill=c, width=1)
    fib = np.asarray(big.filter(ImageFilter.GaussianBlur(0.6)).crop((n, n, 2 * n, 2 * n))).astype(float) / 128 - 1
    t = 0.55 + 0.07 * mot + 0.02 * fine + 0.12 * fib
    col = ramp(t, [(0, (120, 86, 52)), (0.55, (178, 138, 94)), (1, (214, 178, 132))])
    save('v02-paper.webp', col)


def oak():
    n = 256
    warp = fnoise(n, n, 91, 3.0, ax=6, ay=1)
    warp2 = fnoise(n, n, 92, 2.2, ax=3, ay=1)
    yy, xx = np.mgrid[0:n, 0:n].astype(float)
    t = yy * (8 / n) + 0.9 * warp + 0.3 * warp2
    g = (0.5 + 0.5 * np.cos(2 * np.pi * t)) ** 5
    fig = smooth(0.5 + 0.12 * fnoise(n, n, 93, 3.6))
    col = ramp(fig, [(0, (150, 104, 60)), (0.5, (190, 142, 88)), (1, (222, 178, 118))])
    col *= (1 - 0.22 * g)[..., None]
    col *= (1 - 0.05 * np.clip(fnoise(n, n, 94, 1.6, ax=8, ay=1) - 1.0, 0, 2))[..., None]
    save('v02-oak.webp', col)


# ---------------------------------------------------------------- sprites
def rivet_img(s, r, base=(196, 150, 72)):
    """A domed brass head of radius r (pixels) centred in an s x s RGBA image, with a soft cast shadow."""
    yy, xx = np.mgrid[0:s, 0:s].astype(float) + 0.5
    c = s / 2
    dx = (xx - c) / r
    dy = (yy - c) / r
    d = np.hypot(dx, dy)
    inside = np.clip((1 - d) * r, 0, 1)
    z = np.sqrt(np.clip(1 - d * d, 0, 1))
    lx, ly, lz = -0.5, -0.6, 0.62
    lam = np.clip(dx * lx + dy * ly + z * lz, 0, 1) / np.hypot(np.hypot(lx, ly), lz)
    spec = np.clip(lam, 0, 1) ** 18
    v = 0.35 + 0.75 * lam
    col = np.array(base, float)[None, None, :] * v[..., None] + spec[..., None] * np.array([255, 236, 190]) * 0.75
    rim = np.clip((d - 0.82) / 0.18, 0, 1)
    col *= (1 - 0.45 * rim)[..., None]
    sh = np.exp(-(((xx - c - r * 0.25) / (r * 1.05)) ** 2 + ((yy - c - r * 0.4) / (r * 1.05)) ** 2) * 2.2)
    alpha = np.maximum(inside, sh * 0.75)
    col = col * inside[..., None]
    a = np.maximum(alpha, 1e-6)
    col = col / a[..., None] * inside[..., None]
    return col, alpha * 255, inside


def rivet():
    col, a, _ = rivet_img(64, 22)
    save('v02-rivet.webp', col, a)


def frame():
    """192 x 192 border-image: corners 72 px with a brass corner cap and a rivet; edges with a stitched seam."""
    S, C = 192, 72
    img = np.zeros((S, S, 3))
    alpha = np.zeros((S, S))
    # Stitches: on every edge, 30 px in from the outside; slanted dashes of waxed thread with their holes.
    big = Image.new('L', (S * 4, S * 4), 0)
    hole = Image.new('L', (S * 4, S * 4), 0)
    d = ImageDraw.Draw(big)
    dh = ImageDraw.Draw(hole)
    k = 4
    inset = 30
    period = 16
    for side in range(4):
        for i in range(-2, S // period + 2):
            a0 = i * period + 3
            a1 = a0 + 10
            if side == 0:
                p0, p1 = (a0, inset - 1), (a1, inset + 1)
            elif side == 1:
                p0, p1 = (a0, S - inset - 1), (a1, S - inset + 1)
            elif side == 2:
                p0, p1 = (inset - 1, a0), (inset + 1, a1)
            else:
                p0, p1 = (S - inset - 1, a0), (S - inset + 1, a1)
            d.line([(p0[0] * k, p0[1] * k), (p1[0] * k, p1[1] * k)], fill=255, width=int(2.6 * k))
            for p in (p0, p1):
                dh.ellipse([p[0] * k - 2.2 * k, p[1] * k - 2.2 * k, p[0] * k + 2.2 * k, p[1] * k + 2.2 * k], fill=255)
    th = np.asarray(big.resize((S, S), Image.LANCZOS)).astype(float) / 255
    ho = np.asarray(hole.resize((S, S), Image.LANCZOS)).astype(float) / 255
    # The seam's groove: a faint dark line the thread sits in.
    yy, xx = np.mgrid[0:S, 0:S].astype(float) + 0.5
    edge_d = np.minimum.reduce([np.abs(yy - inset), np.abs(yy - (S - inset)), np.abs(xx - inset), np.abs(xx - (S - inset))])
    groove = np.clip(1 - edge_d / 2.2, 0, 1) * 0.45
    within = (yy > inset - 3) & (yy < S - inset + 3) & (xx > inset - 3) & (xx < S - inset + 3)
    groove *= within
    thread = np.array([214, 190, 150], float)
    img += thread * th[..., None]
    shadow_a = np.maximum(groove, ho * 0.65)
    alpha = np.maximum(th * 0.95, shadow_a)
    img = np.where(th[..., None] > 0.05, img / np.maximum(th, 1e-3)[..., None] * 1.0, img)
    img = np.clip(img, 0, 255) * (th[..., None] > 0.05)
    # Brass corner caps: a quarter shape that wraps the corner, bevelled, with a rivet.
    cap = np.zeros((S, S))
    capcol = np.zeros((S, S, 3))
    for cx0, cy0, sx, sy in ((0, 0, 1, 1), (S, 0, -1, 1), (0, S, 1, -1), (S, S, -1, -1)):
        lx = (xx - cx0) * sx
        ly = (yy - cy0) * sy
        r = 6.0
        shape = (lx + ly < 64) & (lx >= 0) & (ly >= 0)
        sd = (64 - (lx + ly)) / np.sqrt(2)
        m = np.clip(sd, 0, 1) * (lx >= 0) * (ly >= 0)
        # round the outer corner
        cdist = np.hypot(np.clip(r - lx, 0, None), np.clip(r - ly, 0, None))
        m *= np.clip(r - cdist + 0.5, 0, 1)
        bev = np.clip(sd / 5, 0, 1)
        br = fnoise(S, S, 101, 1.4, ax=10, ay=1)
        v = 0.72 + 0.06 * br
        v = v * (0.6 + 0.4 * bev)
        lightside = np.where((lx < 6) | (ly < 6), 1.15, 1.0)
        c = np.array([196, 150, 72], float)[None, None, :] * (v * lightside)[..., None]
        edge_line = np.clip(1 - np.abs(sd - 1.2), 0, 1)
        c *= (1 - 0.45 * edge_line)[..., None]
        sel = m > cap
        capcol[sel] = c[sel]
        cap = np.maximum(cap, m)
    # rivets on the caps
    rc, ra, rin = rivet_img(24, 6.5)
    for cx0, cy0 in ((20, 20), (S - 20, 20), (20, S - 20), (S - 20, S - 20)):
        y0, x0 = cy0 - 12, cx0 - 12
        a = ra / 255
        region = capcol[y0:y0 + 24, x0:x0 + 24]
        capcol[y0:y0 + 24, x0:x0 + 24] = region * (1 - a[..., None]) + rc * a[..., None] * (rin[..., None] > 0) + region * a[..., None] * (rin[..., None] == 0) * 0.55
    # cap shadow on the leather
    capimg = Image.fromarray((cap * 255).astype(np.uint8))
    capsh = np.asarray(capimg.filter(ImageFilter.GaussianBlur(3)).transform((S, S), Image.AFFINE, (1, 0, -2, 0, 1, -3))).astype(float) / 255
    out = img * (1 - cap[..., None]) + capcol * cap[..., None]
    a_all = np.maximum(alpha * (1 - cap), cap)
    a_all = np.maximum(a_all, capsh * 0.6)
    out = np.where((cap[..., None] < 0.02) & (th[..., None] < 0.05), 0, out)
    save('v02-frame.webp', out, a_all * 255)


def studs():
    """96 x 96 border-image: brass studs every 16 px along each edge, 12 px in; a stud on each corner."""
    S = 96
    img = np.zeros((S, S, 3))
    alpha = np.zeros((S, S))
    rc, ra, rin = rivet_img(20, 5.2)
    pts = set()
    for i in range(S // 16):
        c = 8 + i * 16
        pts |= {(c, 12), (c, S - 12), (12, c), (S - 12, c)}
    for (x, y) in pts:
        x0, y0 = x - 10, y - 10
        a = ra / 255
        if x0 < 0 or y0 < 0 or x0 + 20 > S or y0 + 20 > S:
            continue
        reg = img[y0:y0 + 20, x0:x0 + 20]
        rega = alpha[y0:y0 + 20, x0:x0 + 20]
        img[y0:y0 + 20, x0:x0 + 20] = np.where(a[..., None] > rega[..., None], rc, reg)
        alpha[y0:y0 + 20, x0:x0 + 20] = np.maximum(rega, ra)
    save('v02-studs.webp', img, alpha)


# ---------------------------------------------------------------- the painted map
def catmull(points, steps=40):
    """The same curve the HTML draws: Catmull-Rom through the points as cubic Beziers (tension 1/6)."""
    P = [np.array(p, float) for p in points]
    out = []
    for i in range(len(P) - 1):
        p0, p1, p2, p3 = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
        c1 = p1 + (p2 - p0) / 6
        c2 = p2 - (p3 - p1) / 6
        for t in np.linspace(0, 1, steps, endpoint=False):
            u = 1 - t
            out.append(u ** 3 * p1 + 3 * u * u * t * c1 + 3 * u * t * t * c2 + t ** 3 * p2)
    out.append(P[-1])
    return np.array(out)


def dist_to_poly(poly, W, H, step=1):
    """Distance from each pixel to a polyline (dense samples), computed on a grid."""
    from PIL import Image as _I
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    d = np.full((H, W), 9e9)
    # sample densely then take nearest sample (cheap and good enough at these scales)
    seg = []
    for a, b in zip(poly[:-1], poly[1:]):
        L = max(1, int(np.hypot(*(b - a)) / 2))
        for t in np.linspace(0, 1, L, endpoint=False):
            seg.append(a + (b - a) * t)
    seg = np.array(seg)
    for chunk in np.array_split(seg, max(1, len(seg) // 64)):
        for p in chunk:
            d = np.minimum(d, (xx - p[0]) ** 2 + (yy - p[1]) ** 2)
    return np.sqrt(d)


def painted_map():
    W, H = MAP_W, MAP_H
    rng = np.random.default_rng(301)
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    road = catmull(STOPS, 30)
    # The river runs from a spring under the rift to the sea past the Ward, meandering down the valley the road keeps to.
    river_pts = [(880, 150), (700, 200), (560, 300), (520, 400), (660, 470), (790, 560), (720, 640), (600, 700), (430, 760),
                 (420, 840), (540, 930), (560, 1000), (590, 1060)]
    river = catmull(river_pts, 30)
    print('distance fields...')
    d_road = dist_to_poly(road, W, H)
    d_river = dist_to_poly(river, W, H)
    # Height: low in the south, peaks in the north, a valley along the river.
    h = 0.32 + 0.38 * smooth((620 - yy) / 520)
    h += 0.1 * fnoise(H, W, 302, 3.6)
    ridged = 1 - np.abs(fnoise(H, W, 303, 3.4, hi=60))
    h += 0.24 * ridged ** 2 * smooth((420 - yy) / 300)
    h -= 0.16 * np.exp(-(d_river / 110) ** 2)
    # The sea along the south edge, west of the river's mouth and east of it a little.
    coast = 985 - 46 * np.sin(xx / 170) - 22 * fnoise(H, W, 305, 3.4)
    sea = smooth((yy - coast) / 14)
    lake = smooth((1 - np.hypot((xx - 190) / 92, (yy - 560) / 58)) * 6 + 0.2 * fnoise(H, W, 306, 3))
    # Colour by height: meadow, grass, hills, rock, snow; a painted (posterised, soft) look.
    hq = np.round(h * 14) / 14 * 0.6 + h * 0.4
    land = ramp(hq, [(0.0, (124, 132, 82)), (0.3, (132, 136, 84)), (0.45, (150, 140, 88)), (0.58, (156, 132, 92)),
                     (0.7, (138, 118, 98)), (0.86, (146, 134, 120)), (1.0, (176, 168, 156)), (1.2, (206, 200, 188))])
    moist = smooth(0.5 + 0.35 * fnoise(H, W, 307, 3.0))
    land *= (1 - 0.1 * moist)[..., None]
    land[..., 1] *= 1 + 0.05 * moist
    # Relief shading from the height, lit from the north west.
    gx = np.gradient(h, axis=1) * 42
    gy = np.gradient(h, axis=0) * 42
    lam = np.clip(0.62 - 0.55 * gx - 0.55 * gy, 0.15, 1.15)
    land *= (0.6 + 0.48 * lam)[..., None]
    # Brush streaks.
    brush = fnoise(H, W, 308, 2.4, ax=3, ay=1, hi=160)
    land *= (1 + 0.035 * brush)[..., None]
    # Violet bloom around the rift.
    rx, ry = STOPS[-1]
    rift_glow = np.exp(-(((xx - rx) / 140) ** 2 + ((yy - ry) / 90) ** 2))
    land = land * (1 - 0.45 * rift_glow[..., None]) + np.array([118, 72, 160]) * 0.45 * rift_glow[..., None]
    # Water.
    water = ramp(smooth(0.5 + 0.3 * fnoise(H, W, 309, 3)), [(0, (66, 92, 104)), (1, (88, 118, 128))])
    img = land * (1 - sea[..., None]) + water * sea[..., None]
    img = img * (1 - lake[..., None]) + water * lake[..., None]
    shore = np.clip(1 - np.abs(sea - 0.5) * 2, 0, 1) + np.clip(1 - np.abs(lake - 0.5) * 2, 0, 1)
    img *= (1 - 0.45 * np.clip(shore, 0, 1))[..., None]
    pil = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))
    # Supersampled ink layer for strokes.
    K = 2
    ink = Image.new('RGBA', (W * K, H * K), (0, 0, 0, 0))
    d = ImageDraw.Draw(ink)
    # Sea hatching: short wave strokes parallel to the coast.
    for _ in range(170):
        x = rng.uniform(20, W - 20)
        y = rng.uniform(940, H - 30)
        if sea[int(y), int(x)] < 0.95:
            continue
        L = rng.uniform(14, 26)
        d.arc([(x - L) * K, (y - 4) * K, (x + L) * K, (y + 6) * K], 200, 340, fill=(214, 228, 226, 90), width=2 * K)
    # Lake ripples.
    for _ in range(60):
        a = rng.uniform(0, 2 * np.pi)
        x, y = 190 + 96 * np.cos(a), 560 + 62 * np.sin(a)
        for j in range(3):
            dx = rng.uniform(-3, 3)
            d.line([((x + dx) * K, y * K), ((x + dx + rng.uniform(-2, 2)) * K, (y - rng.uniform(5, 9)) * K)], fill=(60, 70, 40, 200), width=K)
    for _ in range(9):
        x, y, L = rng.uniform(140, 240), rng.uniform(535, 585), rng.uniform(10, 18)
        d.line([((x - L) * K, y * K), ((x + L) * K, y * K)], fill=(196, 216, 216, 70), width=K)
    # River: a dark bank, the water, a light glint; it widens towards the sea.
    n = len(river)
    for layer, (colr, extra) in enumerate((((38, 54, 62, 210), 5), ((82, 118, 134, 255), 0), ((150, 186, 194, 150), -4))):
        for i in range(n - 1):
            w = (5 + 13 * i / n) + extra
            if w <= 0:
                continue
            a, b = river[i], river[i + 1]
            d.line([(a[0] * K, a[1] * K), (b[0] * K, b[1] * K)], fill=colr, width=int(w * K))
            d.ellipse([a[0] * K - w * K / 2, a[1] * K - w * K / 2, a[0] * K + w * K / 2, a[1] * K + w * K / 2], fill=colr)
    # Forests: clusters of painted trees on the slopes, kept off the road, the river and the water.
    fm = fnoise(H, W, 310, 3.4)
    trees = []
    for _ in range(4200):
        x = rng.uniform(40, W - 40)
        y = rng.uniform(140, H - 60)
        ix, iy = int(x), int(y)
        if fm[iy, ix] < 0.45 or d_road[iy, ix] < 34 or d_river[iy, ix] < 22 or sea[iy, ix] > 0.1 or lake[iy, ix] > 0.1 or h[iy, ix] > 0.78:
            continue
        if np.hypot(x - rx, y - ry) < 120:
            continue
        trees.append((x, y, rng.uniform(5.5, 8.5)))
    trees.sort(key=lambda t: t[1])
    for x, y, r in trees:
        d.ellipse([(x - r * 0.9) * K, (y + r * 0.2) * K, (x + r * 1.2) * K, (y + r * 1.0) * K], fill=(22, 28, 16, 90))
        g_ = int(rng.integers(-8, 8))
        d.ellipse([(x - r) * K, (y - r) * K, (x + r) * K, (y + r * 0.7) * K], fill=(58 + g_, 74 + g_, 44, 255))
        d.ellipse([(x - r * 0.7) * K, (y - r * 0.85) * K, (x + r * 0.2) * K, (y - r * 0.05) * K], fill=(96, 114, 66, 200))
    # Mountains: ranges of painted peaks, each with a lit west face, a shaded east face hatched in ink, back to front.
    peaks = []
    for _ in range(1400):
        x = rng.uniform(70, W - 70)
        y = rng.uniform(120, 440)
        ix, iy = int(x), int(y)
        if h[iy, ix] < 0.64 or d_road[iy, ix] < 44 or d_river[iy, ix] < 30 or np.hypot(x - rx, y - ry) < 84:
            continue
        if any(np.hypot((x - px) * 0.75, y - py) < 34 for px, py, _ in peaks):
            continue
        peaks.append((x, y, rng.uniform(16, 30) * (0.8 + 0.9 * min(1, (h[iy, ix] - 0.64) / 0.36))))
    peaks.sort(key=lambda t: t[1])
    P = lambda pts: [(p[0] * K, p[1] * K) for p in pts]
    for x, y, s in peaks:
        lean = rng.uniform(-0.25, 0.25) * s
        top = (x + lean, y - s * rng.uniform(0.95, 1.25))
        left = (x - s * rng.uniform(1.0, 1.4), y + s * 0.25)
        right = (x + s * rng.uniform(1.0, 1.4), y + s * 0.25)
        sh1 = (x - s * 0.55, y - s * rng.uniform(0.35, 0.55))
        sh2 = (x + s * 0.6, y - s * rng.uniform(0.3, 0.5))
        foot = (x + lean * 0.3 + s * 0.15, y + s * 0.25)
        outline = [left, sh1, top, sh2, right]
        d.polygon(P([left, sh1, top, foot]), fill=(164, 148, 124, 255))
        d.polygon(P([foot, top, sh2, right]), fill=(102, 88, 74, 255))
        for k_ in range(1, 6):
            t = k_ / 6
            a0 = (top[0] + (right[0] - top[0]) * t * 0.9, top[1] + (right[1] - top[1]) * t * 0.9)
            a1 = (a0[0] - s * 0.18, a0[1] + s * 0.32)
            d.line(P([a0, a1]), fill=(60, 48, 40, 120), width=K)
        if s > 30:
            snow = [(top[0] - s * 0.26, top[1] + s * 0.4), (top[0] - s * 0.08, top[1] + s * 0.28), (top[0] + s * 0.04, top[1] + s * 0.4), (top[0] + s * 0.2, top[1] + s * 0.32)]
            d.polygon(P([snow[0], top, snow[3], snow[2], snow[1]]), fill=(226, 220, 206, 235))
        d.line(P(outline), fill=(56, 42, 32, 210), width=int(1.4 * K))
    # The road: a pale track with an umber edge (the lit route and its stops are drawn over it in HTML).
    for colr, w in (((70, 50, 32, 200), 9), ((196, 176, 132, 235), 5)):
        for i in range(len(road) - 1):
            a, b = road[i], road[i + 1]
            d.line([(a[0] * K, a[1] * K), (b[0] * K, b[1] * K)], fill=colr, width=int(w * K))
            d.ellipse([a[0] * K - w * K / 2, a[1] * K - w * K / 2, a[0] * K + w * K / 2, a[1] * K + w * K / 2], fill=colr)
    # Bridges where the road crosses the river.
    for i in range(len(road) - 1):
        a = road[i]
        ix, iy = int(np.clip(a[0], 0, W - 1)), int(np.clip(a[1], 0, H - 1))
        if d_river[iy, ix] < 3.2 and sea[iy, ix] < 0.5:
            b = road[min(i + 2, len(road) - 1)]
            t = (b - a) / (np.hypot(*(b - a)) + 1e-6)
            nrm = np.array([-t[1], t[0]])
            for s_ in (-1, 1):
                p0 = a - t * 12 + nrm * 6 * s_
                p1 = a + t * 12 + nrm * 6 * s_
                d.line([(p0[0] * K, p0[1] * K), (p1[0] * K, p1[1] * K)], fill=(44, 30, 18, 255), width=int(2.4 * K))
    # The rift: a violet tear.
    tear = [(0, -40), (7, -18), (-2, -6), (12, 10), (2, 22), (8, 42), (-8, 18), (0, 6), (-14, -10), (-2, -22)]
    d.polygon([((rx + x * 1.2) * K, (ry + y * 1.2) * K) for x, y in tear], fill=(206, 150, 255, 255), outline=(70, 30, 110, 255))
    d.polygon([((rx + x * 0.6) * K, (ry + y * 0.6) * K) for x, y in tear], fill=(248, 236, 255, 255))
    # A compass rose in the south-east corner, inked.
    cx, cy = 1110, 880
    for ang, L, wdt in ((0, 52, 10), (90, 52, 10), (180, 52, 10), (270, 52, 10), (45, 30, 7), (135, 30, 7), (225, 30, 7), (315, 30, 7)):
        a = np.radians(ang - 90)
        tip = (cx + L * np.cos(a), cy + L * np.sin(a))
        sl = (cx + wdt * np.cos(a - np.pi / 2), cy + wdt * np.sin(a - np.pi / 2))
        sr = (cx + wdt * np.cos(a + np.pi / 2), cy + wdt * np.sin(a + np.pi / 2))
        d.polygon([(p[0] * K, p[1] * K) for p in (sl, tip, (cx, cy))], fill=(214, 196, 150, 220))
        d.polygon([(p[0] * K, p[1] * K) for p in (sr, tip, (cx, cy))], fill=(70, 50, 32, 220))
    d.ellipse([(cx - 60) * K, (cy - 60) * K, (cx + 60) * K, (cy + 60) * K], outline=(70, 50, 32, 170), width=2 * K)
    d.ellipse([(cx - 66) * K, (cy - 66) * K, (cx + 66) * K, (cy + 66) * K], outline=(70, 50, 32, 110), width=K)
    # The painted border: a double rule inside the hem.
    for inset, wdt, al in ((40, 3, 210), (48, 1.4, 170)):
        d.rectangle([inset * K, inset * K, (W - inset) * K, (H - inset) * K], outline=(58, 40, 26, al), width=int(wdt * K))
    ink = ink.resize((W, H), Image.LANCZOS)
    pil = pil.convert('RGBA')
    pil.alpha_composite(ink)
    img = np.asarray(pil.convert('RGB')).astype(float)
    # The hem: a folded band along the edge, a shade darker, with a stitched line.
    edge = np.minimum.reduce([xx, yy, W - 1 - xx, H - 1 - yy])
    hem = smooth((24 - edge) / 6)
    img *= (1 - 0.22 * hem)[..., None]
    img *= (1 - 0.35 * np.clip(1 - np.abs(edge - 24) / 1.5, 0, 1))[..., None]
    stitch = (np.abs(edge - 14) < 1.3) & ((((xx + yy) // 9) % 2) == 0)
    img[stitch] = img[stitch] * 0.4 + np.array([200, 180, 140]) * 0.6
    # Fold creases: the cloth was folded in three across and in two down.
    for fx in (W / 3, 2 * W / 3):
        dd = xx - fx
        img *= (1 + 0.07 * np.exp(-(dd / 6) ** 2) * np.sign(-dd + 0.01) - 0.05 * np.exp(-(dd / 1.6) ** 2))[..., None]
    dd = yy - H / 2
    img *= (1 + 0.07 * np.exp(-(dd / 6) ** 2) * np.sign(-dd + 0.01) - 0.05 * np.exp(-(dd / 1.6) ** 2))[..., None]
    # Age: soft stains and a darker rim.
    st = np.clip(fnoise(H, W, 311, 3.6) - 1.1, 0, None)
    img *= (1 - 0.1 * st)[..., None]
    vig = np.clip(np.hypot((xx - W / 2) / (W * 0.62), (yy - H / 2) / (H * 0.62)), 0, 1)
    img *= (1 - 0.22 * vig ** 3)[..., None]
    save('v02-map.webp', img, lossy=82)


if __name__ == '__main__':
    walnut()
    leathers()
    brass()
    iron()
    linen()
    paper()
    oak()
    rivet()
    frame()
    studs()
    painted_map()
