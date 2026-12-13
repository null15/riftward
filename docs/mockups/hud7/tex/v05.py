#!/usr/bin/env python3
"""
v05 Navigator's table: bakes the variant's materials into tex/v05-*.webp. Everything is drawn here from noise and
geometry (numpy and PIL); no reference pixels, nothing downloaded or generated elsewhere.

Tiling (each wraps without a seam):
  v05-felt        the table's dark bottle-green felt (512);
  v05-brass       antique brushed brass, brushed along x: frames, rails, plates (512);
  v05-brass-face  polished brass, calm, for anything that carries engraved text (256);
  v05-steel       blued steel, finely brushed: the wells every light word and number sits on (256);
  v05-glass       dark smoked glass: the body of every panel (512);
  v05-dust        dust and hairline scratches with alpha, laid over the chart as its glass sheet (512).
Shaped (RGBA, drawn larger than shown so the browser downsamples them):
  v05-chart       the engraved chart of The Crossroads under the glass (lossy; covers the sheet, map x 26..1894,
                  y 22..986: water lines, stippled shallows, hachured hills, contours, forests, rivers, a lake,
                  grid, rhumb lines and a graduated border). The road and its stops are drawn by the frames on top;
                  ROUTE below is the same list as parts/v05-map.html.
  v05-rose        the brass compass rose (400);
  v05-knob        a knurled brass knob seen from above (128);
  v05-bezel       the loupe's brass ring: knurled rim, circular-brushed band, chamfer into the lens (640);
  v05-case        a 9-slice frame of brass corner brackets for the rune cases (96, slice 32).

Run: python3 -I docs/mockups/hud7/tex/v05.py
"""
import math, os
import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))

# Map coordinates (screen pixels at the camera's rest view). Ward, Adventures 1 to 10, the rift.
ROUTE = [(215, 690), (430, 828), (760, 868), (1120, 872), (1480, 826), (1712, 628), (1630, 400), (1320, 338),
         (980, 360), (640, 328), (392, 300), (205, 172)]
COAST = [(170, 116), (238, 108), (300, 146), (350, 200), (420, 236), (510, 252), (600, 262), (700, 272), (800, 288),
         (900, 296), (990, 292), (1090, 284), (1190, 262), (1300, 258), (1420, 276), (1540, 298), (1650, 312),
         (1745, 360), (1795, 450), (1818, 560), (1810, 672), (1774, 772), (1702, 856), (1600, 912), (1470, 930),
         (1320, 944), (1160, 950), (1000, 942), (840, 946), (680, 938), (540, 916), (420, 900), (310, 866),
         (222, 800), (152, 722), (124, 640), (138, 560), (196, 504), (266, 470), (292, 430), (256, 396),
         (190, 382), (138, 330), (114, 258), (120, 186)]
LAKE = (742, 598, 76, 44, -12)  # cx, cy, rx, ry, rotation in degrees
RIVERS = [[(742, 598), (790, 660), (840, 712), (900, 760), (930, 820), (952, 900), (960, 946)],
          [(1160, 560), (1150, 480), (1170, 420), (1150, 350), (1170, 300), (1160, 270)],
          [(560, 600), (480, 560), (420, 530), (350, 500), (290, 470)],
          [(1500, 560), (1560, 620), (1640, 680), (1700, 740), (1760, 780)]]
SHEET = (26, 22, 1894, 986)
ROSE = (1790, 880)


def save(name, rgb, alpha=None, lossless=True, q=90):
    rgb = np.clip(rgb, 0, 255).astype(np.uint8)
    img = Image.fromarray(rgb, 'RGB') if alpha is None else Image.fromarray(np.dstack([rgb, np.clip(alpha, 0, 255).astype(np.uint8)]), 'RGBA')
    path = os.path.join(HERE, name)
    if lossless:
        img.save(path, lossless=True, method=6)
    else:
        img.save(path, quality=q, method=6)
    print('%-18s %5d x %-5d %4d KB' % (name, rgb.shape[1], rgb.shape[0], os.path.getsize(path) // 1024))


def fnoise(h, w, seed, beta=2.0, ax=1.0, ay=1.0, rot=0.0, cut=None):
    """Tileable noise (FFT), unit variance. beta: spectral slope; ax, ay stretch the frequencies (ax > 1 makes
    streaks along x); rot turns the stretch; cut: Gaussian low-pass in cycles per pixel."""
    rng = np.random.default_rng(seed)
    F = np.fft.fft2(rng.normal(size=(h, w)))
    fy = np.fft.fftfreq(h)[:, None]; fx = np.fft.fftfreq(w)[None, :]
    c, s = math.cos(rot), math.sin(rot)
    u, v = fx * c + fy * s, -fx * s + fy * c
    f = np.sqrt((u * ax) ** 2 + (v * ay) ** 2); f[0, 0] = 1
    F = F * f ** (-beta / 2)
    if cut:
        F = F * np.exp(-(np.sqrt(fx ** 2 + fy ** 2) / cut) ** 2)
    F[0, 0] = 0
    n = np.real(np.fft.ifft2(F))
    return (n - n.mean()) / (n.std() + 1e-9)


def gauss(a, sigma):
    """Gaussian blur through the FFT, edges padded so nothing wraps."""
    p = int(3 * sigma) + 2
    b = np.pad(a, p, mode='edge')
    h, w = b.shape
    fy = np.fft.fftfreq(h)[:, None]; fx = np.fft.fftfreq(w)[None, :]
    g = np.exp(-2 * (math.pi * sigma) ** 2 * (fx ** 2 + fy ** 2))
    return np.real(np.fft.ifft2(np.fft.fft2(b) * g))[p:-p, p:-p]


def ramp(v, stops):
    """Maps v (0..1) through colour stops [(t, (r, g, b)), ...]."""
    v = np.clip(v, 0, 1)
    ts = [t for t, _ in stops]
    out = np.zeros(v.shape + (3,))
    for k in range(3):
        out[..., k] = np.interp(v, ts, [c[k] for _, c in stops])
    return out


def strokes_tile(n, count, seed, length, angle, spread, width=1, scale=3):
    """Short strokes on a wrapping tile: drawn on a 3 x 3 canvas and folded back. Returns -1..1 (dark..light)."""
    rng = np.random.default_rng(seed)
    big = Image.new('L', (3 * n * scale // scale, 3 * n), 128)
    d = ImageDraw.Draw(big)
    for _ in range(count):
        x, y = rng.uniform(n, 2 * n), rng.uniform(n, 2 * n)
        a = angle + rng.normal(0, spread)
        L = rng.uniform(*length)
        v = int(128 + rng.choice([-1, 1]) * rng.uniform(30, 110))
        d.line([(x, y), (x + math.cos(a) * L, y + math.sin(a) * L)], fill=v, width=width)
    a = (np.asarray(big, float) - 128) / 128
    out = np.zeros((n, n))
    for i in range(3):
        for j in range(3):
            out += a[i * n:(i + 1) * n, j * n:(j + 1) * n]
    return out


# ---------------------------------------------------------------- tiling materials

def felt():
    n = 512
    fine = fnoise(n, n, 11, beta=0.6)
    fib = strokes_tile(n, 9000, 12, (3, 10), 0, math.pi, 1)
    fib = gauss(np.tile(fib, (3, 3)), 0.6)[n:2 * n, n:2 * n]
    mott = fnoise(n, n, 13, beta=3.2)
    v = 0.5 + 0.10 * fine + 0.16 * fib + 0.07 * mott
    rgb = ramp(v, [(0, (8, 18, 15)), (0.5, (22, 44, 37)), (1, (46, 76, 64))])
    save('v05-felt.webp', rgb, lossless=False, q=88)


def brushed(n, seed, amp, mott_amp, scratches):
    br = fnoise(n, n, seed, beta=1.3, ax=60, ay=1)
    br2 = fnoise(n, n, seed + 1, beta=0.8, ax=140, ay=1)
    mott = fnoise(n, n, seed + 2, beta=3.0)
    sc = strokes_tile(n, scratches, seed + 3, (40, 220), 0, 0.03, 1) if scratches else 0
    cross = strokes_tile(n, scratches // 6, seed + 4, (8, 40), 0, 1.4, 1) if scratches else 0
    return amp * (0.6 * br + 0.4 * br2) + mott_amp * mott + 0.05 * sc + 0.03 * cross


def brass():
    n = 512
    v = 0.52 + brushed(n, 21, 0.06, 0.07, 500)
    pat = np.clip(fnoise(n, n, 25, beta=3.4) - 1.2, 0, None)  # a few darker tarnish clouds
    v = v - 0.10 * pat
    rgb = ramp(v, [(0, (62, 42, 14)), (0.32, (128, 96, 46)), (0.55, (176, 138, 74)), (0.8, (214, 180, 112)), (1, (246, 222, 162))])
    save('v05-brass.webp', rgb, lossless=False, q=90)


def brass_face():
    n = 256
    v = 0.6 + brushed(n, 31, 0.025, 0.03, 120)
    rgb = ramp(v, [(0, (90, 64, 26)), (0.4, (160, 124, 62)), (0.6, (198, 160, 92)), (0.85, (232, 202, 138)), (1, (250, 232, 180))])
    save('v05-brass-face.webp', rgb)


def steel():
    n = 256
    v = 0.5 + brushed(n, 41, 0.035, 0.035, 80)
    tint = fnoise(n, n, 45, beta=3.0)
    rgb = ramp(v, [(0, (10, 13, 16)), (0.5, (30, 36, 42)), (1, (64, 74, 82))])
    rgb[..., 2] += 3 * tint
    save('v05-steel.webp', rgb)


def glass():
    n = 512
    low = fnoise(n, n, 51, beta=3.4)
    streak = fnoise(n, n, 52, beta=1.6, ax=1, ay=18, rot=math.radians(-28))
    fine = fnoise(n, n, 53, beta=0.4)
    v = 0.5 + 0.05 * low + 0.025 * streak + 0.012 * fine
    rgb = ramp(v, [(0, (6, 10, 11)), (0.5, (18, 27, 29)), (1, (44, 58, 60))])
    rng = np.random.default_rng(54)
    for _ in range(260):  # dust specks caught in the glass
        y, x = rng.integers(0, n, 2)
        rgb[y, x] += rng.uniform(10, 34)
    save('v05-glass.webp', rgb)


def dust():
    n = 512
    rng = np.random.default_rng(61)
    a = np.zeros((n, n))
    for _ in range(900):
        y, x = rng.integers(0, n, 2)
        a[y, x] = rng.uniform(0.15, 0.6)
    a = np.maximum(a, 0.5 * gauss(np.tile(a, (3, 3)), 0.7)[n:2 * n, n:2 * n] * 6)
    sc = np.abs(strokes_tile(n, 70, 62, (30, 160), -0.5, 0.9, 1))
    a = np.clip(a + 0.35 * sc, 0, 1)
    save('v05-dust.webp', np.full((n, n, 3), 236.0), alpha=255 * 0.55 * a)


# ---------------------------------------------------------------- the chart

def catmull(pts, closed=True, per=24):
    P = list(pts)
    out = []
    m = len(P)
    rng = range(m) if closed else range(m - 1)
    for i in rng:
        p0 = P[(i - 1) % m] if closed else P[max(i - 1, 0)]
        p1 = P[i]; p2 = P[(i + 1) % m] if closed else P[i + 1]
        p3 = P[(i + 2) % m] if closed else P[min(i + 2, m - 1)]
        for k in range(per):
            t = k / per; t2 = t * t; t3 = t2 * t
            out.append(tuple(0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3) for j in range(2)))
    if not closed:
        out.append(P[-1])
    return out


def wobble(pts, seed, amps=((9, 0.05), (4, 0.16), (1.6, 0.5)), closed=True):
    """Displaces a dense polyline along its normals with a few sines of arc length (a fractal coast)."""
    rng = np.random.default_rng(seed)
    P = np.array(pts, float)
    d = np.roll(P, -1, 0) - np.roll(P, 1, 0)
    nrm = np.stack([d[:, 1], -d[:, 0]], 1); nrm /= np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-9
    seg = np.linalg.norm(np.diff(np.vstack([P, P[:1]]), axis=0), axis=1)
    s = np.concatenate([[0], np.cumsum(seg)[:-1]])
    off = np.zeros(len(P))
    for amp, f in amps:
        for _ in range(3):
            off += amp / 3 * np.sin(s * f * rng.uniform(0.6, 1.4) + rng.uniform(0, 6.3))
    if not closed:
        off *= np.minimum(1, np.minimum(s, s[-1] - s) / 30)
    return [tuple(p) for p in P + nrm * off[:, None]]


def mask_poly(pts, W, H, k, ox, oy, ss=2):
    img = Image.new('L', (W * ss, H * ss), 0)
    ImageDraw.Draw(img).polygon([((x - ox) * k * ss, (y - oy) * k * ss) for x, y in pts], fill=255)
    return np.asarray(img.resize((W, H), Image.LANCZOS), float) / 255


def line_at(f, level, width, gm=None):
    """Alpha of an iso-line of f at level, width pixels wide."""
    if gm is None:
        gy, gx = np.gradient(f)
        gm = np.sqrt(gx * gx + gy * gy) + 1e-6
    return np.clip(1 - np.abs(f - level) / (gm * width / 2), 0, 1)


def phi(x):
    return 0.5 * (1 + math.erf(x / math.sqrt(2)))


def chart():
    k = 1.2  # chart pixels per map pixel
    ox, oy, X1, Y1 = SHEET
    W, H = int((X1 - ox) * k), int((Y1 - oy) * k)
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    mx, my = xx / k + ox, yy / k + oy  # map coordinates of every chart pixel

    coast = wobble(catmull(COAST, True, 22), 71)
    land = mask_poly(coast, W, H, k, ox, oy)
    t = np.linspace(0, 2 * math.pi, 120, endpoint=False)
    cx, cy, rx, ry, rot = LAKE
    cr, sr = math.cos(math.radians(rot)), math.sin(math.radians(rot))
    lk = [(cx + rx * math.cos(a) * cr - ry * math.sin(a) * sr, cy + rx * math.cos(a) * sr + ry * math.sin(a) * cr) for a in t]
    lake = mask_poly(wobble(lk, 72, ((5, 0.06), (2, 0.2))), W, H, k, ox, oy)
    land = np.clip(land - lake, 0, 1)
    sea = 1 - land

    # Offsets of the coast through blurs of the land mask: near lines crisp, far ones smoother.
    b6, b20, b60 = gauss(land, 6 * k), gauss(land, 20 * k), gauss(land, 60 * k)
    inland = np.clip((b60 - 0.5) * 2, 0, 1)  # 0 at the coast, 1 deep inland

    # Height: a gentle inland rise, a ridged range across the middle, a few hills; the lowlands stay calm.
    soft = fnoise(H, W, 81, beta=4.2)
    rid = np.clip(1 - 0.8 * np.abs(fnoise(H, W, 82, beta=3.4, cut=0.03)), 0, 1)

    def bump(x0, y0, x1, y1, rad, ht):
        vx, vy = x1 - x0, y1 - y0
        L2 = vx * vx + vy * vy or 1
        t = np.clip(((mx - x0) * vx + (my - y0) * vy) / L2, 0, 1)
        d = np.hypot(mx - (x0 + t * vx), my - (y0 + t * vy))
        return ht * np.exp(-(d / rad) ** 2)
    hills = (bump(640, 560, 1380, 540, 95, 1.0) * (0.45 + 0.75 * rid ** 1.5) + bump(220, 230, 300, 250, 60, 0.5)
             + bump(1560, 520, 1640, 640, 90, 0.6) * (0.6 + 0.5 * rid) + bump(470, 690, 600, 740, 70, 0.4)
             + bump(1240, 720, 1320, 760, 60, 0.35))
    h = inland * (0.16 + 0.05 * soft) + hills * np.clip(inland * 3, 0, 1)
    h = gauss(h, 1.2)
    gy, gx = np.gradient(h * 900)
    slope = np.sqrt(gx * gx + gy * gy)
    shade = (-gx * 0.7 - gy * 0.7) / np.sqrt(1 + gx * gx + gy * gy)  # light from the north-west

    # Colours: paper on land, a grey-green sea, lighter in the shallows.
    paper = fnoise(H, W, 83, beta=1.0)
    stain = fnoise(H, W, 84, beta=3.6)
    near = np.clip(b20 * 2.2, 0, 1)  # sea next to land
    sea_rgb = ramp(0.35 + 0.65 * near + 0.05 * stain, [(0, (36, 56, 62)), (0.6, (56, 80, 84)), (1, (84, 106, 104))])
    low = np.clip(1 - h * 2.2, 0, 1)
    land_rgb = ramp(0.5 + 0.9 * h + 0.06 * stain, [(0, (112, 112, 82)), (0.5, (132, 124, 94)), (1, (168, 156, 124))])
    land_rgb *= (1 + 0.28 * shade)[..., None]
    land_rgb[..., 1] += 6 * low
    rgb = sea_rgb * sea[..., None] + land_rgb * land[..., None]
    rgb *= (1 + 0.025 * paper)[..., None]

    ink_land = np.array([46, 40, 28.0]); ink_sea = np.array([22, 36, 42.0])

    def put(alpha, col, strength=1.0):
        nonlocal rgb
        a = np.clip(alpha * strength, 0, 1)[..., None]
        rgb = rgb * (1 - a) + np.array(col, float) * a

    # Grid of meridians and parallels, then the rhumb lines from the rose, both faint and on the sea only.
    grid = np.zeros((H, W))
    for gxp in range(160, 1900, 160):
        grid = np.maximum(grid, np.clip(1 - np.abs(mx - gxp) * k / 0.8, 0, 1))
    for gyp in range(140, 1000, 160):
        grid = np.maximum(grid, np.clip(1 - np.abs(my - gyp) * k / 0.8, 0, 1))
    put(grid * (0.7 * sea + 0.3 * land), (130, 150, 146), 0.3)
    ang = np.arctan2(my - ROSE[1], mx - ROSE[0])
    dist = np.hypot(mx - ROSE[0], my - ROSE[1])
    rh = np.zeros((H, W))
    for i in range(32):
        a0 = i * math.pi / 16
        dd = np.abs(np.angle(np.exp(1j * (ang - a0)))) * dist
        rh = np.maximum(rh, np.clip(1 - dd * k / 0.7, 0, 1) * (np.cos(ang - a0) > 0))
    put(rh * sea * (dist > 100), (140, 162, 156), 0.34)

    # Stippled shallows and depth soundings.
    rng = np.random.default_rng(85)
    st = rng.random((H, W))
    put((st < 0.16 * near ** 2.2) * sea, ink_sea, 0.55)
    put((st > 1 - 0.05 * np.clip(b60 * 4, 0, 1)) * sea * (1 - near), (110, 130, 128), 0.35)
    # Water lines: the engraver's offsets of the coast.
    for d, w, s, a in [(4, 1.3, 6, 0.85), (9, 1.1, 6, 0.7), (15, 1.0, 6, 0.55), (24, 1.0, 20, 0.45), (36, 0.9, 20, 0.34), (52, 0.9, 20, 0.24)]:
        f = b6 if s == 6 else b20
        put(line_at(f, phi(-d / s), w * k) * sea, ink_sea, a)
    # Depth contour, dotted.
    dots = ((np.floor(mx / 5) + np.floor(my / 5)) % 2 == 0)
    put(line_at(b60, phi(-110 / 60), 1.1 * k) * sea * dots, (120, 140, 138), 0.5)

    # Land: contours, hachures, forests, rivers, the coast itself.
    for lv in np.arange(0.24, 1.3, 0.11):
        put(line_at(h, lv, 1.0 * k) * land, (92, 80, 56), 0.42)
    hach = Image.new('L', (W * 2, H * 2), 0)
    dh = ImageDraw.Draw(hach)
    pts = rng.random((60000, 2)) * [W, H]
    for x, y in pts:
        xi, yi = int(x), int(y)
        if land[yi, xi] < 0.9 or slope[yi, xi] < 1.6 or rng.random() > 0.5:
            continue
        s = min(slope[yi, xi], 6)
        ux, uy = gx[yi, xi] / slope[yi, xi], gy[yi, xi] / slope[yi, xi]
        L = (2.0 + 1.4 * s) * k
        dh.line([(2 * x, 2 * y), (2 * (x - ux * L), 2 * (y - uy * L))], fill=int(min(255, 60 + 32 * s)), width=2)
    hach = np.asarray(hach.resize((W, H), Image.LANCZOS), float) / 255
    put(hach * land * (0.55 + 0.45 * (shade < 0.05)), ink_land, 0.85)

    forest = fnoise(H, W, 86, beta=2.8)
    fz = (forest > 0.5) & (hills < 0.12) & (inland > 0.1)
    tree = Image.new('L', (W * 2, H * 2), 0)
    dt = ImageDraw.Draw(tree)
    gs = 9 * k
    for j in range(int(H / gs)):
        for i in range(int(W / gs)):
            x = (i + 0.5 + 0.35 * (j % 2)) * gs + rng.normal(0, 1.2)
            y = (j + 0.5) * gs + rng.normal(0, 1.2)
            xi, yi = int(min(x, W - 1)), int(min(y, H - 1))
            if not fz[yi, xi] or land[yi, xi] < 0.95:
                continue
            r = 2.6 * k * 2
            dt.ellipse([2 * x - r, 2 * y - r, 2 * x + r, 2 * y + r], outline=200, width=2)
            dt.line([(2 * x, 2 * y + r), (2 * x, 2 * y + r + 3 * k)], fill=200, width=2)
    tree = np.asarray(tree.resize((W, H), Image.LANCZOS), float) / 255
    put(tree * land, (58, 62, 40), 0.9)

    riv = Image.new('L', (W * 2, H * 2), 0)
    dr = ImageDraw.Draw(riv)
    for i, R in enumerate(RIVERS):
        P = wobble(catmull(R, False, 10), 90 + i, ((5, 0.08), (2, 0.3)), closed=False)
        for q in range(len(P) - 1):
            wdt = int(2 * k * (1.0 + 2.2 * q / len(P)))
            dr.line([((P[q][0] - ox) * k * 2, (P[q][1] - oy) * k * 2), ((P[q + 1][0] - ox) * k * 2, (P[q + 1][1] - oy) * k * 2)], fill=255, width=max(2, wdt))
    riv = np.asarray(riv.resize((W, H), Image.LANCZOS), float) / 255
    put(riv * land, (58, 84, 90), 0.95)
    put(line_at(gauss(riv, 0.8), 0.25, 1.0 * k) * land, ink_sea, 0.6)
    put(line_at(lake, 0.5, 1.2 * k), ink_sea, 0.8)

    put(line_at(land, 0.5, 2.0 * k), (30, 32, 26), 1.0)  # the coast, strongest line on the sheet

    # Border: neat lines and a graduated band, alternate segments filled.
    bw = 16 * k
    e = np.minimum.reduce([xx, yy, W - 1 - xx, H - 1 - yy])
    band = (e >= 4 * k) & (e < 4 * k + bw)
    seg = ((np.where(np.minimum(xx, W - 1 - xx) < np.minimum(yy, H - 1 - yy), my, mx) // 40) % 2 == 0)
    frame = np.where(band, np.where(seg, 1.0, 0.0), 0)
    rgb = np.where(band[..., None], np.where(seg[..., None], [44, 40, 30], [168, 158, 128]), rgb)
    put(line_at(e, 4 * k, 1.2 * k), (34, 30, 22), 1)
    put(line_at(e, 4 * k + bw, 1.2 * k), (34, 30, 22), 1)
    put(line_at(e, 4 * k + bw + 5 * k, 1.0 * k), (34, 30, 22), 0.8)
    margin = e < 4 * k
    rgb = np.where(margin[..., None], ramp(0.5 + 0.08 * paper, [(0, (120, 112, 88)), (1, (170, 160, 128))]), rgb)

    # Under glass: a cool cast, a little darker, the sheet's edges a touch deeper.
    vig = np.clip(1 - 0.22 * (np.hypot((xx / W - 0.5) * 1.3, (yy / H - 0.5) * 1.6)) ** 2, 0, 1)
    rgb = rgb * vig[..., None] * [0.86, 0.9, 0.92]
    save('v05-chart.webp', rgb, lossless=False, q=82)


# ---------------------------------------------------------------- shaped brass pieces

def lit_disc(n, seed):
    """Polar helpers for round brass parts: radius (0..1 at the edge), angle, a circular-brushed brass value."""
    yy, xx = np.mgrid[0:n, 0:n].astype(float)
    c = (n - 1) / 2
    dx, dy = (xx - c) / c, (yy - c) / c
    r = np.hypot(dx, dy); a = np.arctan2(dy, dx)
    rng = np.random.default_rng(seed)
    # circular brushing: noise along the angle, fine across the radius
    rings = np.zeros_like(r)
    for f, w in [(90, 0.5), (210, 0.3), (430, 0.2)]:
        ph = rng.uniform(0, 6.3, 4)
        rings += w * (np.sin(r * f + ph[0] + 0.6 * np.sin(a * 3 + ph[1])) * 0.5 + 0.5 * np.sin(r * f * 1.7 + ph[2]))
    sheen = 0.5 + 0.5 * np.cos(2 * (a + math.pi / 4))  # anisotropic highlight of turned metal
    return r, a, rings, sheen


def brass_col(v):
    return ramp(v, [(0, (52, 34, 10)), (0.3, (122, 90, 40)), (0.55, (184, 146, 80)), (0.8, (228, 196, 128)), (1, (255, 240, 196))])


def rose():
    n = 400
    r, a, rings, sheen = lit_disc(n, 101)
    v = np.full_like(r, 0.0)
    alpha = np.zeros_like(r)
    # outer ring with degree ticks
    ring = (r > 0.84) & (r < 0.98)
    v = np.where(ring, 0.56 + 0.05 * rings + 0.14 * sheen, v)
    alpha = np.where(ring, 1, alpha)
    deg = (np.degrees(a) + 360) % 360
    tick = (np.abs(((deg + 0.5) % 5) - 0.5) < 0.35) & (r > 0.90) & (r < 0.97)
    tick10 = (np.abs(((deg + 0.5) % 10) - 0.5) < 0.45) & (r > 0.86) & (r < 0.97)
    v = np.where(tick | tick10, 0.12, v)
    for rr in (0.84, 0.86, 0.975):
        v = np.where(np.abs(r - rr) < 0.004, 0.15, v)
    # the star: points as kite shapes, each split into a lit half and a shaded half
    img = Image.new('L', (n * 2, n * 2), 0); lit = Image.new('L', (n * 2, n * 2), 0)
    di, dl = ImageDraw.Draw(img), ImageDraw.Draw(lit)
    C = n
    pts = []
    for i in range(32):
        ang = -math.pi / 2 + i * math.pi / 16
        L = 0.92 if i % 8 == 0 else 0.70 if i % 4 == 0 else 0.52 if i % 2 == 0 else 0.40
        wdt = 0.13 if i % 8 == 0 else 0.11 if i % 4 == 0 else 0.07 if i % 2 == 0 else 0.05
        pts.append((i, ang, L, wdt))
    for i, ang, L, wdt in sorted(pts, key=lambda p: p[2]):
        tip = (C + math.cos(ang) * L * C, C + math.sin(ang) * L * C)
        lft = (C + math.cos(ang - math.pi / 2) * wdt * C, C + math.sin(ang - math.pi / 2) * wdt * C)
        rgt = (C + math.cos(ang + math.pi / 2) * wdt * C, C + math.sin(ang + math.pi / 2) * wdt * C)
        di.polygon([lft, tip, rgt, (C, C)], fill=255)
        dl.polygon([lft, tip, (C, C)], fill=255)
        dl.polygon([rgt, tip, (C, C)], fill=0)
        di.line([lft, tip, rgt], fill=255, width=2)
    star = np.asarray(img.resize((n, n), Image.LANCZOS), float) / 255
    half = np.asarray(lit.resize((n, n), Image.LANCZOS), float) / 255
    sv = 0.34 + 0.34 * half + 0.05 * rings
    v = np.where(star > 0.02, sv * star + v * (1 - star), v)
    alpha = np.maximum(alpha, star)
    boss = r < 0.07
    v = np.where(boss, 0.75 - 0.4 * r / 0.07, v)
    alpha = np.where(boss, 1, alpha)
    rgb = brass_col(v)
    edge = np.clip(1 - np.abs(r - 0.98) / 0.006, 0, 1)
    rgb = rgb * (1 - 0.6 * edge[..., None])
    save('v05-rose.webp', rgb, alpha=255 * alpha)


def knob():
    n = 128
    r, a, rings, sheen = lit_disc(n, 111)
    knurl = 0.5 + 0.5 * np.cos(a * 48)
    light = -np.cos(a + math.pi / 4)  # up-left lit
    v = np.where(r > 0.80, 0.42 + 0.18 * knurl + 0.14 * light, 0.0)
    dome = np.clip(1 - (r / 0.8) ** 2, 0, 1)
    face = 0.52 + 0.06 * rings + 0.12 * sheen + 0.16 * np.sqrt(dome) * (-np.cos(a + math.pi / 4)) * (r / 0.8)
    v = np.where(r <= 0.80, face, v)
    v = np.where(np.abs(r - 0.80) < 0.025, 0.2, v)
    v = np.where(np.abs(r - 0.66) < 0.012, 0.3, v)
    alpha = np.clip((1 - r) * n / 2, 0, 1)
    save('v05-knob.webp', brass_col(v), alpha=255 * alpha)


def bezel():
    n = 640
    r, a, rings, sheen = lit_disc(n, 121)
    R0 = 1.0; ri = 0.75  # lens edge (shown: 280 px outer radius, 210 lens)
    light = -np.cos(a + math.pi / 4)
    knurl = 0.5 + 0.5 * np.cos(a * 180)
    v = np.zeros_like(r)
    rim = (r > 0.955)
    v = np.where(rim, 0.40 + 0.2 * knurl + 0.16 * light, v)
    band = (r > 0.79) & (r <= 0.955)
    v = np.where(band, 0.60 + 0.04 * rings + 0.16 * sheen, v)
    cham = (r > ri) & (r <= 0.79)
    v = np.where(cham, 0.45 - 0.22 * light, v)
    for rr, dark in [(0.955, 0.16), (0.79, 0.18), (0.80, 0.78)]:
        v = np.where(np.abs(r - rr) < 0.0035, dark, v)
    alpha = np.clip((R0 - r) * n / 2, 0, 1) * np.clip((r - ri) * n / 2, 0, 1)
    save('v05-bezel.webp', brass_col(v), alpha=255 * alpha)


def case():
    n = 96; s = 2
    img = Image.new('L', (n * s, n * s), 0); lit = Image.new('L', (n * s, n * s), 0)
    d, dl = ImageDraw.Draw(img), ImageDraw.Draw(lit)
    L, T = 26 * s, 6 * s
    for cx, cy in [(0, 0), (1, 0), (0, 1), (1, 1)]:
        x0 = 0 if cx == 0 else n * s; y0 = 0 if cy == 0 else n * s
        sx = 1 if cx == 0 else -1; sy = 1 if cy == 0 else -1
        poly = [(x0, y0), (x0 + sx * L, y0), (x0 + sx * L, y0 + sy * T), (x0 + sx * T, y0 + sy * T), (x0 + sx * T, y0 + sy * L), (x0, y0 + sy * L)]
        d.polygon(poly, fill=255)
        dl.polygon(poly[:3] + [(x0 + sx * T, y0 + sy * T), (x0 + sx * T, y0 + sy * L), (x0, y0 + sy * L)], fill=150)
        rx, ry = x0 + sx * 3.4 * s, y0 + sy * 3.4 * s  # rivet in the corner
        d.ellipse([rx - 2.6 * s, ry - 2.6 * s, rx + 2.6 * s, ry + 2.6 * s], fill=255)
        dl.ellipse([rx - 2.6 * s, ry - 2.6 * s, rx + 2.6 * s, ry + 2.6 * s], fill=255)
        dl.ellipse([rx - 1.2 * s, ry - 1.2 * s, rx + 2.4 * s, ry + 2.4 * s], fill=60)
    m = np.asarray(img.resize((n, n), Image.LANCZOS), float) / 255
    l = np.asarray(lit.resize((n, n), Image.LANCZOS), float) / 255
    yy, xx = np.mgrid[0:n, 0:n]
    gr = 0.5 + 0.04 * fnoise(n, n, 131, beta=1.2, ax=40)
    edge = (m > 0.1) & (m < 0.9)
    v = gr * 0.55 + 0.45 * l
    v = np.where(edge, v * 0.5, v)
    save('v05-case.webp', brass_col(v), alpha=255 * m)


if __name__ == '__main__':
    import sys
    ALL = [felt, brass, brass_face, steel, glass, dust, rose, knob, bezel, case, chart]
    pick = sys.argv[1:]
    for fn in ALL:
        if not pick or fn.__name__ in pick:
            fn()
