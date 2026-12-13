#!/usr/bin/env python3
"""
v09 Watercolour atlas: bakes this variant's materials into tex/v09-*.webp. Everything is drawn here from noise
and geometry (numpy and PIL only, no reference pixels). Run: python3 -I docs/mockups/hud7/tex/v09.py

Tiling textures (each wraps without a seam; noise is made periodic in the FFT, blurs wrap):
  v09-page   the atlas page the map is painted on: cool white cold-press paper, a shade greyer than a sheet (512);
  v09-sheet  a loose sheet or card: brighter, finer tooth, calm enough to carry ink text (320, the rim's period);
  v09-well   a calm pale wash where words and numbers sit (256);
  v09-wash   a neutral wash, white to light grey with granulation, laid over a colour with multiply, so every
             coloured fill (stops, bars, buttons, rune washes) is one pigment settling into the paper (256).

Shaped pieces (RGBA):
  v09-rim    a deckled edge with its soft cast shadow, used as a border-image drawn outside a sheet's box
             (448 px, slice 44, edges periodic in 360 px so `round` repeats join);
  v09-rim-s  the same for small paper (tabs, notes, chips on the map): 184 px, slice 22, period 140;
  v09-stroke a horizontal brush stroke (white, alpha is the stroke), used as a mask for painted bands and fills.

The map:
  v09-map    the painted washes of The Crossroads (sea, sage and ochre land, forests, mountains, the lake, the
             rift's bloom), white where nothing is painted, laid over the page with multiply. Its coast, rivers,
             road and stops are ink drawn in parts/v09-map.html from the same point lists as below (ISLAND, LAKE,
             RIVERS, FORESTS, OCHRE, PEAKS): keep the two in step.
"""
import os
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = HERE


# ---------------------------------------------------------------- helpers
def freqs(h, w):
    fy = np.fft.fftfreq(h)[:, None]
    fx = np.fft.fftfreq(w)[None, :]
    return np.sqrt(fx * fx + fy * fy)


def fnoise(h, w, seed, size, beta=2.5, hp=None):
    """Periodic noise, unit variance: features about `size` px, power-law roll-off; hp cuts features above hp px."""
    rng = np.random.default_rng(seed)
    F = np.fft.fft2(rng.standard_normal((h, w)))
    f = freqs(h, w)
    filt = 1.0 / (1.0 + (f * size) ** beta)
    if hp:
        filt = filt * (1.0 - np.exp(-(f * hp) ** 2))
    n = np.real(np.fft.ifft2(F * filt))
    return (n - n.mean()) / (n.std() + 1e-9)


def gblur(a, sigma):
    """Gaussian blur with wrap-around (FFT), so tiles stay seamless."""
    if sigma <= 0:
        return a
    f = freqs(*a.shape)
    return np.real(np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * (np.pi * sigma * f) ** 2)))


def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def save(name, rgb, alpha=None, lossy=None):
    rgb = np.clip(np.round(rgb), 0, 255).astype(np.uint8)
    if alpha is None:
        img = Image.fromarray(rgb, 'RGB')
    else:
        img = Image.fromarray(np.dstack([rgb, np.clip(np.round(alpha), 0, 255).astype(np.uint8)]), 'RGBA')
    path = os.path.join(OUT, name)
    if lossy:
        img.save(path, quality=lossy, method=6)
    else:
        img.save(path, lossless=True, method=6)
    m = rgb.reshape(-1, 3).mean(0)
    print('%-14s %4d x %-4d %7.1f KB  mean rgb %5.1f %5.1f %5.1f' % (name, rgb.shape[1], rgb.shape[0], os.path.getsize(path) / 1024, *m))
    return m


def tooth(n, seed, size, rough):
    """Cold-press tooth: a height field lit from the top left. Returns (shade, height), both about unit scale."""
    h = fnoise(n, n, seed, size, 3.0) + rough * fnoise(n, n, seed + 1, size * 2.6, 2.5)
    h = gblur(h, 0.6)
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5
    shade = -(gx * 0.7 + gy * 0.7)
    return shade / (shade.std() + 1e-9), h / (h.std() + 1e-9)


def fibres(n, seed, count, length, amp):
    """A few faint short fibres, wrapped at the tile's edges."""
    rng = np.random.default_rng(seed)
    out = np.zeros((n, n))
    for _ in range(count):
        x, y = rng.random(2) * n
        a = rng.random() * np.pi
        L = length * (0.5 + rng.random())
        bend = (rng.random() - 0.5) * 0.06
        for t in np.linspace(0, L, int(L * 2)):
            a += bend
            xi, yi = int(x + np.cos(a) * t) % n, int(y + np.sin(a) * t) % n
            out[yi, xi] += amp
    return gblur(out, 0.5)


def paper(n, seed, base, size, rough, k_shade, k_height, fib=0):
    sh, ht = tooth(n, seed, size, rough)
    low = fnoise(n, n, seed + 7, n / 3, 2.0)
    v = k_shade * sh - k_height * ht + 0.8 * low
    if fib:
        v = v + fibres(n, seed + 9, fib, 18, 1.0) * 1.6
    rgb = np.array(base, float)[None, None, :] + v[..., None] * np.array([1.0, 1.0, 0.95])[None, None, :]
    return rgb


# ---------------------------------------------------------------- tiles
def bake_tiles():
    # The page under the map: cool white, a little grey, a clear tooth (it is seen through the washes).
    m = save('v09-page.webp', paper(512, 11, (233, 237, 240), 3.2, 0.55, 2.6, 1.3, fib=60), lossy=90)
    assert m[0] <= m[2], 'page must be cool'
    # A sheet: brighter, finer, calmer: ink text sits on it.
    m = save('v09-sheet.webp', paper(320, 21, (246, 248, 249), 2.6, 0.45, 1.5, 0.8, fib=24), lossy=92)
    assert m[0] <= m[2], 'sheet must be cool'
    # A well: a pale cool wash, darker where pigment settled into the tooth.
    n = 256
    sh, ht = tooth(n, 31, 2.8, 0.5)
    low = fnoise(n, n, 33, 70, 2.0)
    d = 0.15 + 0.014 * low + 0.012 * np.clip(-ht, 0, None)
    pig = np.array([168, 192, 206], float)
    rgb = 251.0 * (1 - d[..., None] * (1 - pig / 255.0)[None, None, :]) + 1.0 * sh[..., None]
    m = save('v09-well.webp', rgb, lossy=94)
    assert m[0] <= m[2]
    # The neutral wash for colour: multiply it over a colour.
    sh, ht = tooth(n, 41, 2.4, 0.6)
    low = fnoise(n, n, 43, 48, 2.2)
    bloom = smooth(0.9, 1.6, fnoise(n, n, 45, 26, 2.6))
    v = 0.94 + 0.016 * low - 0.016 * np.clip(-ht, 0, None) + 0.01 * sh - 0.016 * bloom
    save('v09-wash.webp', np.repeat(np.clip(v, 0, 1)[..., None] * 255, 3, 2), lossy=94)


# ---------------------------------------------------------------- deckle rim
def rim(name, S, w, P, base_d, amp, sigma, dy, alpha_s, seed, fine):
    """A deckled edge and its shadow, drawn outside a box of (S - 2w) px inside an S x S image.
    The paper reaches base_d +- amp px beyond the box, periodic in P along each side so `round` repeats join."""
    assert S - 2 * w == P
    yy, xx = np.mgrid[0:S, 0:S].astype(float) + 0.5
    rng = np.random.default_rng(seed)

    def edge_fn(k):
        t = np.arange(P)
        F = np.fft.fft(rng.standard_normal(P))
        f = np.abs(np.fft.fftfreq(P))
        n1 = np.real(np.fft.ifft(F / (1 + (f * 26) ** 2.2)))
        n1 = n1 / (n1.std() + 1e-9)
        F2 = np.fft.fft(rng.standard_normal(P))
        n2 = np.real(np.fft.ifft(F2 / (1 + (f * 5) ** 2)))
        n2 = n2 / (n2.std() + 1e-9)
        return base_d + amp * n1 * 0.55 + fine * n2 * 0.5

    top, bot, lef, rig = edge_fn(0), edge_fn(1), edge_fn(2), edge_fn(3)
    ix = ((xx - w).astype(int)) % P
    iy = ((yy - w).astype(int)) % P
    lo, hi = w, S - w
    ox = np.maximum(np.maximum(lo - xx, xx - hi), 0)
    oy = np.maximum(np.maximum(lo - yy, yy - hi), 0)
    dT = np.where(yy < S / 2, top[ix], bot[ix])
    dL = np.where(xx < S / 2, lef[iy], rig[iy])
    # signed distance (positive outside) of the paper edge
    dist_edge = np.where(ox == 0, oy - dT, np.where(oy == 0, ox - dL, np.sqrt(ox * ox + oy * oy) - 0.5 * (dT + dL)))
    inside_box = (ox == 0) & (oy == 0)
    dist_edge = np.where(inside_box, -10, dist_edge)
    a_p = 1 - smooth(-0.9, 0.7, dist_edge)
    # deckle is thin paper: a little translucent in its last 2 px
    a_p = a_p * (1 - 0.18 * smooth(-2.6, -0.4, dist_edge))
    # paper colour: same family as v09-sheet, periodic in P from the box corner
    tile = paper(P, 21, (246, 248, 249), 2.6, 0.45, 1.5, 0.8)
    col = tile[iy, ix]
    # the deckle's torn fibres catch light on the top left and sit in shade on the bottom right
    side = np.clip(((xx - S / 2) + (yy - S / 2)) / (S / 2), -1, 1)
    near = smooth(-2.8, -0.2, dist_edge)
    col = col * (1 - (0.035 * np.clip(side, 0, 1) * near)[..., None]) + (5 * np.clip(-side, 0, 1) * near)[..., None]
    # shadow: the whole sheet's shape, blurred and dropped
    full = np.where(inside_box, 1.0, 1 - smooth(-0.9, 0.7, dist_edge))
    pad = int(sigma * 4 + dy + 4)
    fp = np.pad(full, pad, mode='edge')
    sh = gblur(fp, sigma)[pad:-pad, pad:-pad]
    sh = np.roll(sh, int(dy), 0)
    sh[:int(dy)] = sh[int(dy)]
    ct = np.roll(gblur(np.pad(full, 8, mode='edge'), 1.4)[8:-8, 8:-8], 1, 0)
    a_s = np.clip(alpha_s * sh + 0.16 * ct, 0, 0.6) * (1 - inside_box)
    scol = np.array([36, 52, 66], float)
    A = a_p + a_s * (1 - a_p)
    rgb = (col * a_p[..., None] + scol[None, None, :] * (a_s * (1 - a_p))[..., None]) / np.maximum(A, 1e-6)[..., None]
    A = np.where(inside_box, 0, A)
    save(name, rgb, A * 255)


# ---------------------------------------------------------------- brush stroke (a mask)
def stroke():
    W, H = 640, 72
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    rng = np.random.default_rng(5)
    # ragged top and bottom: 1D noise along x
    def n1d(seed, size, n=W):
        F = np.fft.fft(np.random.default_rng(seed).standard_normal(n))
        f = np.abs(np.fft.fftfreq(n))
        v = np.real(np.fft.ifft(F / (1 + (f * size) ** 2)))
        return v / v.std()
    top = 7 + 2.2 * n1d(1, 40) + 0.8 * n1d(2, 4)
    bot = H - 7 + 2.2 * n1d(3, 40) + 0.8 * n1d(4, 4)
    # tapered ends that break into bristles
    lend = 8 + 3 * n1d(6, 10, H)[:, None]
    rend = W - 12 - 5 * np.abs(n1d(7, 8, H))[:, None]
    a = smooth(-1, 1, yy - top[None, :]) * smooth(-1, 1, bot[None, :] - yy)
    a = a * smooth(-2, 6, xx - lend) * smooth(-2, 18, rend - xx)
    # dry-brush streaks along the stroke, stronger at the tail
    streak = fnoise(H, W * 4, 8, 1.5, 2.0)
    streak = np.array(Image.fromarray(((streak - streak.min()) / np.ptp(streak) * 255).astype(np.uint8)).resize((W, H), Image.BILINEAR), float) / 255
    dry = smooth(0.55, 1.0, xx / W) * 0.75 + 0.08
    a = a * (1 - dry * smooth(0.45, 0.8, streak))
    # pooled edges: a little denser along the top and bottom
    pool = 1 + 0.1 * (smooth(3, 0, np.abs(yy - top[None, :])) + smooth(3, 0, np.abs(bot[None, :] - yy)))
    a = np.clip(a * 0.92 * pool, 0, 1)
    save('v09-stroke.webp', np.full((H, W, 3), 255.0), a * 255)


# ---------------------------------------------------------------- the map
# Map coordinates (screen pixels at view [1, 0, 0]). The coast below is detailed from ISLAND by coast(), printed
# by this script and pasted into parts/v09-map.html (V9_COAST, V9_ISLETS): keep the two in step.
ISLAND = [(1180, 46), (1290, 80), (1400, 52), (1510, 96), (1574, 180), (1660, 236), (1700, 340), (1640, 430),
          (1700, 520), (1764, 600), (1724, 684), (1632, 722), (1592, 800), (1644, 876), (1604, 948), (1500, 944),
          (1420, 992), (1340, 1032), (1250, 1058), (1160, 1074), (1050, 1052), (940, 1030), (830, 994), (740, 942),
          (700, 862), (742, 782), (700, 724), (636, 664), (668, 590), (740, 540), (720, 450), (770, 346), (830, 262),
          (900, 186), (980, 118), (1080, 66)]
ISLETS = [[(1780, 830), (1826, 808), (1856, 842), (1832, 884), (1788, 872)],
          [(556, 326), (604, 306), (634, 344), (606, 380), (562, 368)],
          [(1772, 296), (1800, 284), (1820, 310), (1796, 332)]]
LAKE = [(1150, 506), (1214, 488), (1268, 512), (1262, 560), (1204, 580), (1150, 566)]
RIVERS = [[(1262, 538), (1340, 560), (1420, 610), (1500, 600), (1590, 640), (1700, 652)],
          [(1040, 210), (1000, 290), (980, 380), (920, 460), (860, 560), (790, 640), (680, 690)]]
FORESTS = [(890, 610, 70, 46), (1480, 820, 80, 44), (1430, 290, 60, 40), (1110, 880, 54, 34), (800, 430, 44, 30), (1570, 470, 46, 60)]
OCHRE = [(1180, 800, 190, 104), (1560, 650, 70, 90), (930, 990, 120, 46), (1000, 520, 70, 60)]
RIFT = (1236, 112)
WARD = (1160, 1028)
MX0, MY0, MW, MH, MF = 360, -200, 1720, 1460, 0.75   # map image origin, size in map units, pixels per unit


def catmull(pts, closed=True, steps=24):
    P = np.array(pts, float)
    n = len(P)
    out = []
    rng = range(n) if closed else range(n - 1)
    for i in rng:
        p0 = P[(i - 1) % n] if closed else P[max(i - 1, 0)]
        p1 = P[i]
        p2 = P[(i + 1) % n] if closed else P[i + 1]
        p3 = P[(i + 2) % n] if closed else P[min(i + 2, n - 1)]
        c1 = p1 + (p2 - p0) / 6
        c2 = p2 - (p3 - p1) / 6
        for t in np.linspace(0, 1, steps, endpoint=False):
            u = 1 - t
            out.append(u ** 3 * p1 + 3 * u * u * t * c1 + 3 * u * t * t * c2 + t ** 3 * p2)
    if not closed:
        out.append(P[-1])
    return np.array(out)


def coast(pts, seed, amps, step=6.0):
    """A detailed closed coast: the smooth curve through pts, resampled every `step` units and pushed along its
    normal by periodic 1D noise (amps: (amplitude, feature length) pairs)."""
    c = catmull(pts, True, 16)
    seg = np.sqrt(((np.roll(c, -1, 0) - c) ** 2).sum(1))
    s = np.concatenate([[0], np.cumsum(seg)])
    L = s[-1]
    n = int(L / step)
    t = np.linspace(0, L, n, endpoint=False)
    cc = np.vstack([c, c[:1]])
    x = np.interp(t, s, cc[:, 0]); y = np.interp(t, s, cc[:, 1])
    tx = np.roll(x, -1) - np.roll(x, 1); ty = np.roll(y, -1) - np.roll(y, 1)
    ln = np.sqrt(tx * tx + ty * ty) + 1e-9
    nx, ny = ty / ln, -tx / ln
    off = np.zeros(n)
    rng = np.random.default_rng(seed)
    f = np.abs(np.fft.fftfreq(n)) * n / L
    for amp, size in amps:
        v = np.real(np.fft.ifft(np.fft.fft(rng.standard_normal(n)) / (1 + (f * size) ** 2.4)))
        off += amp * v / (v.std() + 1e-9)
    return np.round(np.stack([x + nx * off, y + ny * off], 1)).astype(int)


COAST = coast(ISLAND, 7, [(14, 220), (5, 46), (2.2, 14), (0.9, 5)])
ISLET_COASTS = [coast(p, 20 + i, [(4, 30), (1.4, 8)], 5.0) for i, p in enumerate(ISLETS)]


def raw_mask(pts, h, w):
    from PIL import ImageDraw
    ss = 2
    img = Image.new('L', (w * ss, h * ss), 0)
    c = (np.array(pts, float) - [MX0, MY0]) * MF * ss
    ImageDraw.Draw(img).polygon([tuple(p) for p in c], fill=255)
    return np.array(img.resize((w, h), Image.LANCZOS), float) / 255


def poly_mask(pts, h, w):
    return raw_mask(catmull(pts, True), h, w)


def line_mask(pts, h, w, width):
    from PIL import ImageDraw
    ss = 2
    img = Image.new('L', (w * ss, h * ss), 0)
    c = (catmull(pts, False) - [MX0, MY0]) * MF * ss
    ImageDraw.Draw(img).line([tuple(p) for p in c], fill=255, width=int(width * MF * ss), joint='curve')
    return np.array(img.resize((w, h), Image.LANCZOS), float) / 255


def grid(h, w):
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    return xx / MF + MX0, yy / MF + MY0


def ellipse_mask(cx, cy, rx, ry, h, w):
    X, Y = grid(h, w)
    return np.clip(1 - np.sqrt(((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2), 0, 1)


def wash(field, thresh, seed, rag=0.06, rag_size=10, fib=0.004):
    """A wash from a soft field: a wavy edge where the field crosses thresh, a few fibres where it breaks."""
    h, w = field.shape
    near = smooth(0.0, 0.06, gblur(field, 14 * MF))   # noise only near the shape: no stray specks far away
    f = field + near * (rag * fnoise(h, w, seed, rag_size * MF, 2.4) + fib * fnoise(h, w, seed + 1, 1.6, 2.0))
    return smooth(thresh - 0.01, thresh + 0.01, f)


def glaze(img, mask, pig, dens, seed, pool=0.35, gran=0.10, var=0.18, pool_w=5):
    """Lays a transparent wash over img: density varies, pigment pools at the wet edge and settles in the tooth."""
    h, w = mask.shape
    low = fnoise(h, w, seed + 3, 110 * MF, 2.2)
    gr = np.tanh(fnoise(h, w, seed + 4, 2.4, 2.0))
    edge = np.clip(mask - gblur(mask, pool_w * MF), 0, 1)
    d = dens * (1 + var * low) * (1 + gran * gr) + pool * edge * 1.6
    d = np.clip(d * mask, 0, 1)
    pig = np.array(pig, float) / 255.0
    return img * (1 - d[..., None] * (1 - pig)[None, None, :])


def bake_map():
    w, h = int(MW * MF), int(MH * MF)
    img = np.ones((h, w, 3)) * 255.0
    X, Y = grid(h, w)
    land = raw_mask(COAST, h, w)
    for c in ISLET_COASTS:
        land = np.maximum(land, raw_mask(c, h, w))
    # Sea: a broad pale glaze that fades out into the paper with a wavy wet edge, then one hugging the coast.
    far = gblur(land, 120 * MF)
    sea1 = wash(np.clip(far * 2.2, 0, 1), 0.2, 101, rag=0.07, rag_size=70) * (1 - land)
    img = glaze(img, sea1, (132, 160, 180), 0.26, 110, pool=0.32, gran=0.12, var=0.4, pool_w=12)
    mid = gblur(land, 60 * MF)
    sea15 = wash(np.clip(mid * 2.0, 0, 1), 0.3, 115, rag=0.06, rag_size=40) * (1 - land)
    img = glaze(img, sea15, (128, 156, 178), 0.14, 118, pool=0.3, gran=0.1, var=0.4, pool_w=8)
    near = gblur(land, 22 * MF)
    sea2 = wash(near, 0.16, 121, rag=0.04, rag_size=16) * (1 - smooth(0.3, 0.7, land))
    img = glaze(img, sea2, (106, 140, 164), 0.24, 130, pool=0.45, gran=0.12, var=0.25, pool_w=5)
    # Land: sage, a ragged edge that does not quite meet the ink coast.
    shrink = gblur(land, 4 * MF)
    land_w = wash(shrink, 0.58, 141, rag=0.07, rag_size=12)
    img = glaze(img, land_w, (166, 190, 146), 0.38, 150, pool=0.3, gran=0.1, var=0.35, pool_w=6)
    # A second, lighter sage over the lowlands, broken by noise: the land is not one flat colour.
    lo = smooth(0.15, 0.45, fnoise(h, w, 160, 140 * MF, 2.4)) * land_w
    img = glaze(img, wash(lo, 0.5, 161, rag=0.05, rag_size=20), (150, 178, 132), 0.16, 162, pool=0.25)
    # Ochre plains and fields.
    for i, (cx, cy, rx, ry) in enumerate(OCHRE):
        e = ellipse_mask(cx, cy, rx, ry, h, w)
        m = wash(gblur(e, 8 * MF), 0.22, 200 + i, rag=0.07, rag_size=26) * land_w
        img = glaze(img, m, (216, 178, 110), 0.40, 210 + i, pool=0.35, gran=0.12, var=0.3)
    # The northern hills: grey-violet patches along the north, darker toward the rift.
    hills = smooth(330, 120, Y) * smooth(900, 1010, X) * smooth(1620, 1500, X)
    hills = hills * smooth(-0.3, 0.4, fnoise(h, w, 300, 50 * MF, 2.4) + 0.4)
    m = wash(gblur(hills, 6 * MF), 0.3, 301, rag=0.08, rag_size=22) * land_w
    img = glaze(img, m, (156, 150, 176), 0.34, 310, pool=0.42, gran=0.12, var=0.35)
    # Forests: deep sage, blotted twice.
    for i, (cx, cy, rx, ry) in enumerate(FORESTS):
        e = ellipse_mask(cx, cy, rx, ry, h, w)
        m = wash(gblur(e, 6 * MF), 0.24, 400 + i, rag=0.08, rag_size=14) * land_w
        img = glaze(img, m, (110, 146, 110), 0.38, 410 + i, pool=0.42, gran=0.12, var=0.3)
        m2 = wash(gblur(e, 6 * MF), 0.5, 420 + i, rag=0.1, rag_size=10) * land_w
        img = glaze(img, m2, (96, 132, 100), 0.18, 430 + i, pool=0.4)
    # The lake and the rivers' washes (their ink is drawn in the part).
    lake = poly_mask(LAKE, h, w)
    lk = wash(gblur(lake, 4 * MF), 0.42, 500, rag=0.04, rag_size=10)
    img = glaze(img, lk, (112, 152, 180), 0.5, 510, pool=0.5)
    for i, r in enumerate(RIVERS):
        lm = line_mask(r, h, w, 10)
        m = wash(gblur(lm, 2.5 * MF), 0.3, 520 + i, rag=0.06, rag_size=6) * land_w
        img = glaze(img, m, (120, 158, 184), 0.38, 530 + i, pool=0.3)
    # The rift: a violet bloom, wet in wet (soft edge), a darker core.
    rx, ry = RIFT
    r1 = ellipse_mask(rx, ry, 160, 110, h, w)
    b1 = gblur(r1, 12 * MF)
    m = smooth(0.0, 0.7, b1 + 0.08 * fnoise(h, w, 600, 30 * MF, 2.2) * smooth(0, 0.05, b1))
    img = glaze(img, m, (156, 110, 200), 0.40, 610, pool=0.15, gran=0.12, var=0.4, pool_w=14)
    r2 = ellipse_mask(rx, ry, 64, 50, h, w)
    b2 = gblur(r2, 6 * MF)
    m = smooth(0.1, 0.6, b2 + 0.08 * fnoise(h, w, 620, 14 * MF, 2.2) * smooth(0, 0.05, b2))
    img = glaze(img, m, (126, 72, 182), 0.34, 630, pool=0.3)
    # The Ward: a teal wash where the road meets the south coast.
    wx, wy = WARD
    b3 = gblur(ellipse_mask(wx, wy, 70, 44, h, w), 5 * MF)
    m = smooth(0.05, 0.5, b3 + 0.05 * fnoise(h, w, 700, 10 * MF, 2.2) * smooth(0, 0.04, b3))
    img = glaze(img, m, (96, 178, 168), 0.38, 710, pool=0.45)
    # Fade everything into the paper at the image's edges, so no rectangle shows when the map pans.
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    fade = smooth(0, 60, np.minimum(np.minimum(xx, w - 1 - xx), np.minimum(yy, h - 1 - yy)))
    img = 255 - (255 - img) * fade[..., None]
    save('v09-map.webp', img, lossy=86)


if __name__ == '__main__':
    bake_tiles()
    rim('v09-rim.webp', 448, 44, 360, 6.0, 2.0, 8.0, 5, 0.26, 61, 0.22)
    rim('v09-rim-s.webp', 184, 22, 140, 3.6, 1.1, 3.6, 2, 0.24, 71, 0.18)
    stroke()
    bake_map()
    import json
    print('V9_COAST =', json.dumps(COAST.tolist(), separators=(',', ':')))
    print('V9_ISLETS =', json.dumps([c.tolist() for c in ISLET_COASTS], separators=(',', ':')))
    total = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT) if f.startswith('v09-') and f.endswith('.webp'))
    print('total %.1f KB' % (total / 1024))
