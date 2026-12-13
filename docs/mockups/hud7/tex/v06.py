#!/usr/bin/env python3
"""
v06 textures: frosted acrylic over a dusk map (round 7, ask A55). Numpy and PIL only, drawn from noise and
geometry; writes only tex/v06-*.webp next to this script. Run: python3 -I docs/mockups/hud7/tex/v06.py

  v06-map.webp     the camp's map: a clean vector topographic map of The Crossroads at dusk (hypsometric sand and
                   sage bands, thin contour lines with index lines, a bathymetric sea, rivers, a lake, a graticule).
                   2560 x 1440, map coordinates -320..2240 x -180..1260 (a frame's view maps them to the screen);
                   its rim fades into v06-sea so the map can zoom out.
  v06-sea.webp     deep dusk water, seamless 512 tile (the stage behind the map).
  v06-dusk.webp    the dusk light over the map, screen space: warm afterglow from the west, violet shade in the east.
  v06-frost.webp   frosted acrylic, seamless 512 tile: milky scatter (alpha) with slow mottling and a fine sandblast grain.
  v06-sheen.webp   the light on a big pane, stretched to it: a bright top edge, a broad top glow, a soft diagonal.
  v06-btn.webp     the light on a pill (buttons, chips, the dock), stretched: lit top half, soft lower shade.
  v06-well.webp    a calm recessed well, seamless 256 tile: dark tint with a fine low-contrast grain.
  v06-bead-*.webp  the road's stops: warm glass (cleared), white-hot glass (open), frosted glass (locked).
  v06-halo.webp    a bead's soft halo, a glow sprite.
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))


def save(img, name, q=86, lossless=False):
    path = os.path.join(HERE, 'v06-%s.webp' % name)
    img.save(path, 'WEBP', quality=q, method=6, lossless=lossless)
    print('%-22s %4d x %-4d %7.1f KB' % (os.path.basename(path), img.width, img.height, os.path.getsize(path) / 1024))


def spectral(h, w, beta, seed, fmax=None, fmin=None, aniso=(1.0, 1.0)):
    """Periodic (seamless) noise with a 1/f^beta spectrum, zero mean, unit deviation. Frequencies in cycles/px."""
    rng = np.random.default_rng(seed)
    F = np.fft.fft2(rng.standard_normal((h, w)))
    fy = np.fft.fftfreq(h)[:, None] * aniso[1]
    fx = np.fft.fftfreq(w)[None, :] * aniso[0]
    f = np.sqrt(fx * fx + fy * fy)
    f[0, 0] = 1.0
    amp = f ** (-beta / 2.0)
    if fmax:
        amp *= np.exp(-(f / fmax) ** 2)
    if fmin:
        amp *= 1.0 - np.exp(-(f / fmin) ** 2)
    amp[0, 0] = 0.0
    out = np.real(np.fft.ifft2(F * amp))
    return (out - out.mean()) / (out.std() + 1e-9)


def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def rgba(rgb, a):
    out = np.dstack([np.clip(rgb, 0, 255), np.clip(a, 0, 1) * 255.0]).astype(np.uint8)
    return Image.fromarray(out, 'RGBA')


# ------------------------------------------------------------------------------------------------ the road
# Ward, Adventures 1 to 10, the rift, in map coordinates (view [1, 0, 0] puts them on a 1920 x 1080 screen).
# The same list is in parts/v06-map.html.
P = [(250, 836), (560, 852), (880, 818), (1190, 842), (1468, 690), (1180, 566), (860, 548), (520, 520),
     (560, 300), (880, 282), (1200, 300), (1520, 276)]


def catmull(points, n=40):
    out = []
    for i in range(len(points) - 1):
        p0 = np.array(points[max(0, i - 1)], float); p1 = np.array(points[i], float)
        p2 = np.array(points[i + 1], float); p3 = np.array(points[min(len(points) - 1, i + 2)], float)
        c1 = p1 + (p2 - p0) / 6.0; c2 = p2 - (p3 - p1) / 6.0
        for t in np.linspace(0, 1, n, endpoint=False):
            u = 1 - t
            out.append(u ** 3 * p1 + 3 * u * u * t * c1 + 3 * u * t * t * c2 + t ** 3 * p2)
    out.append(np.array(points[-1], float))
    return np.array(out)


ROAD = catmull(P)

# ------------------------------------------------------------------------------------------------ the map
X0, Y0, MW, MH = -320, -180, 2560, 1440
DEEP = np.array([11, 37, 51], float)


def road_distance(scale):
    """Distance (map px) from each cell of a grid at 1/scale resolution to the road polyline."""
    h, w = MH // scale, MW // scale
    ys = (np.arange(h) * scale + Y0 + scale / 2)[:, None]
    xs = (np.arange(w) * scale + X0 + scale / 2)[None, :]
    d = np.full((h, w), 1e9)
    for a, b in zip(ROAD[:-1], ROAD[1:]):
        ab = b - a; L = ab @ ab
        t = np.clip(((xs - a[0]) * ab[0] + (ys - a[1]) * ab[1]) / L, 0, 1)
        d = np.minimum(d, np.hypot(xs - (a[0] + t * ab[0]), ys - (a[1] + t * ab[1])))
    return d


def blur(a, sigma):
    """Separable Gaussian blur of a float array (edges reflected)."""
    r = int(3 * sigma + 1)
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2); k /= k.sum()
    p = np.pad(a, r, mode='reflect')
    p = np.apply_along_axis(lambda v: np.convolve(v, k, 'valid'), 0, p)
    return np.apply_along_axis(lambda v: np.convolve(v, k, 'valid'), 1, p)


def upsample(a, scale):
    im = Image.fromarray(a.astype(np.float32), 'F').resize((a.shape[1] * scale, a.shape[0] * scale), Image.BICUBIC)
    return np.asarray(im, dtype=np.float64)


def contour_alpha(f, width):
    """Anti-aliased lines where f crosses an integer: distance to the line in px from |f - round f| / |grad f|."""
    gy, gx = np.gradient(f)
    dist = np.abs(f - np.round(f)) / (np.hypot(gx, gy) + 1e-6)
    return np.clip(width / 2.0 + 0.5 - dist, 0, 1)


def zero_line(v, width):
    """An anti-aliased line where v crosses zero."""
    gy, gx = np.gradient(v)
    return np.clip(width / 2.0 + 0.5 - np.abs(v) / (np.hypot(gx, gy) + 1e-6), 0, 1)


def make_map():
    d4 = road_distance(4)
    d = upsample(d4, 4)
    ys = (np.arange(MH) + Y0)[:, None] * np.ones((1, MW))
    xs = (np.arange(MW) + X0)[None, :] * np.ones((MH, 1))

    low = spectral(MH, MW, 4.2, 11, fmax=1 / 120.0)
    mid = spectral(MH, MW, 3.0, 12, fmax=1 / 40.0)
    hills = spectral(MH, MW, 3.6, 13, fmax=1 / 70.0)
    ridge = 1 - np.abs(spectral(MH, MW, 3.2, 14, fmax=1 / 55.0, aniso=(0.7, 1.3)))

    # Coast: about 245 px from the road, pushed in and out by noise; a bay in the south-east, capes east and west.
    R = 245.0
    dc = d + 100 * low + 24 * mid
    dc -= 150 * np.exp(-(((xs - 1720) / 180) ** 2 + ((ys - 420) / 160) ** 2))      # eastern headland
    dc += 150 * np.exp(-(((xs - 1500) / 150) ** 2 + ((ys - 1000) / 120) ** 2))     # south-eastern bay
    dc -= 110 * np.exp(-(((xs - 140) / 140) ** 2 + ((ys - 600) / 200) ** 2))       # western cape
    dc -= 60 * np.exp(-(((xs - 900) / 420) ** 2 + ((ys - 60) / 110) ** 2))         # the northern range's shore
    c = (R - dc) / R                                                                # > 0 on land

    away = sstep(12, 120, d + 34 * mid + 20 * hills)
    e = 0.03 + 0.15 * sstep(0.0, 0.5, c) + 0.022 * mid + 0.03 * low
    e += 0.24 * np.clip(hills * 0.45 + 0.5, 0, 1.2) * away * sstep(0.05, 0.45, c)
    north = sstep(250, 60, ys) * sstep(-40, 260, xs) * sstep(1850, 1450, xs)
    e += 0.42 * north * (0.4 + 0.6 * ridge) * away * sstep(0.0, 0.35, c)
    q = ((xs - 842) / 132) ** 2 + ((ys - 694) / 56) ** 2 + 0.45 * mid
    e -= 0.9 * np.exp(-np.clip(q, 0, None) ** 1.3)                                 # the lake in the lower bowl
    land_e = np.where(c > 0, e, -0.01)
    depth = np.clip(-c, 0, None)                                                     # 0 at the coast, grows offshore
    lake = (c > 0) & (e < 0)
    elev = np.where(c > 0, np.where(lake, e * 0.6, land_e), -depth * 1.4)

    # Hypsometric bands: sand by the shore, sages inland, grey-green and pale stone on the high ground.
    land_cols = np.array([
        (178, 158, 126), (160, 152, 120), (138, 146, 116), (121, 138, 111), (107, 128, 106), (97, 119, 101),
        (92, 112, 100), (98, 114, 106), (112, 124, 118), (130, 139, 134), (150, 156, 152), (168, 172, 169),
        (184, 187, 184), (196, 198, 196)], float)
    sea_cols = np.array([(33, 88, 99), (27, 76, 89), (22, 64, 78), (17, 53, 67), (14, 45, 59), DEEP], float)
    step = 0.05
    lb = np.clip(np.floor(np.clip(elev, 0, None) / step).astype(int), 0, len(land_cols) - 1)
    rgb = land_cols[lb]
    wf = np.clip(depth / 0.085, 0, None)                                             # water band index, offshore
    lakef = np.clip(-e / 0.12, 0, None)
    wb = np.where(lake, np.clip(np.floor(lakef), 0, 3), np.clip(np.floor(wf), 0, len(sea_cols) - 1)).astype(int)
    water = (c <= 0) | lake
    rgb = np.where(water[..., None], sea_cols[wb], rgb)

    # Forests: darker sage patches with a sprinkle of tree dots, on the lower slopes, away from the road.
    veg = spectral(MH, MW, 3.4, 21, fmax=1 / 30.0)
    vm = sstep(0.55, 0.75, veg) * sstep(0.10, 0.16, elev) * sstep(0.62, 0.5, elev) * sstep(30, 60, d) * (~water)
    rgb = rgb * (1 - 0.13 * vm[..., None]) + np.array([-4, 2, -2]) * vm[..., None]
    rng = np.random.default_rng(5)
    dots = np.zeros((MH, MW))
    gy, gx = np.mgrid[0:MH:9, 0:MW:9]
    jy = (gy + rng.integers(0, 5, gy.shape) + (gx // 9 % 2) * 4).clip(0, MH - 1)
    jx = (gx + rng.integers(0, 5, gx.shape)).clip(0, MW - 1)
    dots[jy, jx] = 1
    dots = np.asarray(Image.fromarray((dots * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7)), float) / 255 * 2.2
    rgb = rgb * (1 - 0.32 * np.clip(dots, 0, 1)[..., None] * vm[..., None])

    # Contour lines: thin dark lines on land, every fifth stronger; pale lines offshore; a crisp bright coast.
    fl = np.clip(elev, 0, None) / step
    ca = contour_alpha(fl, 0.7) * (elev > step * 0.5) * (~water)
    idx = (np.abs(np.round(fl) % 4) < 0.5)
    ca_i = contour_alpha(fl, 1.3) * (elev > step * 0.5) * (~water) * idx
    line = np.array([46, 58, 48], float)
    ch = contour_alpha(fl - 0.5, 0.6) * (elev > step * 0.5) * (~water)                        # half-interval lines
    a = np.clip(ca * 0.36 + ca_i * 0.3 + ch * 0.15, 0, 0.62)
    rgb = rgb * (1 - a[..., None]) + line * a[..., None]
    wa = contour_alpha(wf, 0.7) * (c <= 0) * (wf < 4.5) * (wf > 0.5) * sstep(4.6, 1.0, wf)
    la = contour_alpha(lakef, 0.7) * lake * (lakef > 0.5)
    wl = np.array([120, 178, 182], float)
    a = np.clip(wa * 0.3 + la * 0.3, 0, 0.5)
    rgb = rgb * (1 - a[..., None]) + wl * a[..., None]
    co = np.maximum(zero_line(c, 1.4), zero_line(np.where(c > 0, e, 1.0), 1.4) * (c > 0.02))
    coast = np.array([226, 214, 182], float)
    rgb = rgb * (1 - 0.72 * co[..., None]) + coast * 0.72 * co[..., None]

    img = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), 'RGB')

    # Rivers from the northern range: drawn at twice the size and reduced, so they come out anti-aliased.
    S = 2
    layer = Image.new('RGBA', (MW * S, MH * S), (0, 0, 0, 0))
    dr = ImageDraw.Draw(layer)
    rivers = [
        [(1010, 70), (985, 160), (1012, 250), (990, 360), (1030, 450), (960, 560), (905, 640), (880, 672)],
        [(828, 730), (812, 800), (846, 880), (826, 960), (858, 1040), (848, 1110)],
        [(430, 120), (398, 210), (340, 300), (312, 400), (238, 470), (150, 540), (40, 590), (-40, 610)],
        [(1610, 150), (1650, 250), (1630, 330), (1700, 400), (1790, 430), (1900, 470)],
    ]
    rr = np.random.default_rng(9)
    for k, pts in enumerate(rivers):
        pts = catmull([(x + rr.normal(0, 6), y + rr.normal(0, 6)) for x, y in pts], 18)
        n = len(pts)
        for i in range(n - 1):
            wdt = (1.6 + 2.6 * i / n) * S
            a0 = ((pts[i][0] - X0) * S, (pts[i][1] - Y0) * S)
            a1 = ((pts[i + 1][0] - X0) * S, (pts[i + 1][1] - Y0) * S)
            dr.line([a0, a1], fill=(150, 205, 210, 110), width=int(round(wdt + 2 * S)))
        for i in range(n - 1):
            wdt = (1.6 + 2.6 * i / n) * S
            a0 = ((pts[i][0] - X0) * S, (pts[i][1] - Y0) * S)
            a1 = ((pts[i + 1][0] - X0) * S, (pts[i + 1][1] - Y0) * S)
            dr.line([a0, a1], fill=(30, 84, 98, 255), width=int(round(wdt)))
    layer = layer.resize((MW, MH), Image.LANCZOS)
    la = np.asarray(layer, float)
    la[..., 3] *= sstep(-0.004, 0.01, c) * (1 - lake * 1.0)
    layer = Image.fromarray(la.astype(np.uint8), 'RGBA')
    img = Image.alpha_composite(img.convert('RGBA'), layer)

    # Graticule: a faint grid every 160 map px with crosses where the lines meet.
    g = Image.new('RGBA', (MW, MH), (0, 0, 0, 0))
    gd = ImageDraw.Draw(g)
    for x in range(-320, 2241, 160):
        gd.line([(x - X0, 0), (x - X0, MH)], fill=(220, 236, 240, 13), width=1)
    for y in range(-160, 1261, 160):
        gd.line([(0, y - Y0), (MW, y - Y0)], fill=(220, 236, 240, 13), width=1)
    for x in range(-320, 2241, 160):
        for y in range(-160, 1261, 160):
            cx, cy = x - X0, y - Y0
            gd.line([(cx - 7, cy), (cx + 7, cy)], fill=(230, 242, 246, 40), width=1)
            gd.line([(cx, cy - 7), (cx, cy + 7)], fill=(230, 242, 246, 40), width=1)
    img = Image.alpha_composite(img, g)

    # Dusk grade: warmer in the west, cooler and darker toward the east and the rim; fade the rim into the sea.
    arr = np.asarray(img, float)
    u = (xs - X0) / MW; v = (ys - Y0) / MH
    warm = np.clip(1 - u * 1.4, 0, 1) * 0.06
    arr[..., 0] *= 0.93 + warm * 1.2
    arr[..., 1] *= 0.92 + warm * 0.4
    arr[..., 2] *= 0.98 - warm * 0.5
    rim = np.minimum.reduce([xs - X0, X0 + MW - xs, ys - Y0, Y0 + MH - ys])
    fade = sstep(40, 300, rim)
    arr[..., :3] = arr[..., :3] * fade[..., None] + DEEP * (1 - fade[..., None])
    arr[..., 3] = 255 * sstep(0, 140, rim)
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGBA')


def make_sea():
    n = 512
    m = spectral(n, n, 3.6, 31, fmax=1 / 30.0)
    gr = spectral(n, n, 0.0, 32, fmax=0.45)
    rgb = DEEP[None, None, :] * (1 + 0.035 * m[..., None]) + 2.2 * gr[..., None]
    return Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), 'RGB')


def make_dusk():
    w, h = 960, 540
    y, x = np.mgrid[0:h, 0:w] / np.array([h, w])[:, None, None]
    # Afterglow from the west horizon, violet shade in the east, a vignette, dither against banding.
    glow = np.exp(-(((x + 0.08) / 0.55) ** 2 + ((y - 0.15) / 0.7) ** 2))
    east = sstep(0.35, 1.05, x) * (0.6 + 0.4 * y)
    vig = sstep(0.55, 1.05, np.hypot((x - 0.5) * 1.15, (y - 0.5) * 1.35) * 1.4)
    warm = np.array([255, 158, 108], float); violet = np.array([38, 26, 92], float); black = np.array([4, 10, 18], float)
    aw = 0.20 * glow; av = 0.32 * east; ak = 0.42 * vig
    a = 1 - (1 - aw) * (1 - av) * (1 - ak)
    col = (warm * aw[..., None] + violet * av[..., None] + black * ak[..., None]) / np.maximum(aw + av + ak, 1e-6)[..., None]
    a = a + np.random.default_rng(3).normal(0, 0.004, a.shape)
    return rgba(col, a)


def make_frost():
    n = 512
    mott = spectral(n, n, 3.2, 41, fmax=1 / 18.0)                      # slow milky variation of the scatter
    cloud = spectral(n, n, 2.2, 42, fmax=1 / 5.0)                      # mid grain clusters
    fine = spectral(n, n, 0.0, 43, fmax=0.5)                           # sandblast grain
    streak = spectral(n, n, 2.6, 44, fmax=1 / 6.0, aniso=(0.25, 2.2))  # faint drawn lines in the sheet
    a = 0.13 + 0.03 * mott + 0.012 * cloud + 0.014 * fine + 0.006 * streak   # milk, no sparkle (it read as stars)
    tone = 236 + 10 * mott[..., None] + 6 * fine[..., None]
    rgb = np.dstack([tone[..., 0] - 6, tone[..., 0], tone[..., 0] + 6])
    return rgba(rgb, a)


def make_sheen():
    n = 512
    y, x = np.mgrid[0:n, 0:n] / float(n)
    top = 0.30 * np.exp(-y / 0.018) + 0.10 * np.exp(-y / 0.16)
    diag = 0.045 * np.exp(-(((x * 0.8 + y * 0.6) - 0.42) / 0.16) ** 2) + 0.03 * np.exp(-(((x * 0.8 + y * 0.6) - 0.75) / 0.05) ** 2)
    left = 0.05 * np.exp(-x / 0.02) * (1 - y * 0.7)
    white = top + diag + left
    dark = 0.16 * sstep(0.62, 1.0, y)
    a = white + dark
    col = np.dstack([np.full((n, n), 248.0), np.full((n, n), 252.0), np.full((n, n), 255.0)])
    col = col * (white / np.maximum(a, 1e-6))[..., None] + np.array([2, 10, 18]) * (dark / np.maximum(a, 1e-6))[..., None]
    a = a + np.random.default_rng(4).normal(0, 0.004, a.shape)
    return rgba(col, a)


def make_btn():
    w, h = 256, 96
    y, x = np.mgrid[0:h, 0:w] / np.array([h, w])[:, None, None]
    white = 0.26 * np.exp(-y / 0.08) + 0.10 * sstep(0.62, 0.0, y)
    dark = 0.14 * sstep(0.55, 1.0, y)
    g = spectral(h, w, 0.0, 51, fmax=0.5)
    a = white + dark + 0.012 * g
    col = np.dstack([np.full((h, w), 250.0)] * 3) * (white / np.maximum(white + dark, 1e-6))[..., None]
    return rgba(col, a)


def make_well():
    n = 256
    fine = spectral(n, n, 0.0, 61, fmax=0.45)
    mott = spectral(n, n, 3.0, 62, fmax=1 / 24.0)
    a = 0.10 + 0.025 * fine + 0.02 * mott
    tone = 18 + 10 * fine
    rgb = np.dstack([tone * 0.6, tone * 1.1, tone * 1.4])
    return rgba(rgb, a)


def sphere(size, core, rim, hi_a, frost=False, seed=0):
    S = size * 4
    y, x = (np.mgrid[0:S, 0:S] + 0.5) / S * 2 - 1
    r = np.hypot(x, y)
    inside = sstep(1.0, 0.985, r)
    z = np.sqrt(np.clip(1 - r * r, 0, 1))
    core = np.array(core, float); rim = np.array(rim, float)
    t = sstep(0.0, 1.0, r) ** 1.4
    col = core * (1 - t[..., None]) + rim * t[..., None]
    light = np.clip(-0.45 * x - 0.6 * y + 0.66 * z, 0, 1)
    col = col * (0.78 + 0.32 * light[..., None])
    inner = np.exp(-((x - 0.1) ** 2 + (y - 0.22) ** 2) / 0.18)                           # light caught in the glass
    col = col + np.array([255, 245, 225]) * 0.22 * inner[..., None]
    spec = np.exp(-(((x + 0.34) / 0.3) ** 2 + ((y + 0.42) / 0.18) ** 2))                 # the window highlight
    col = col * (1 - hi_a * spec[..., None]) + 255 * hi_a * spec[..., None]
    edge = sstep(0.8, 0.98, r)
    col = col * (1 - 0.25 * edge[..., None])
    alpha = inside
    if frost:
        g = spectral(S, S, 1.2, seed, fmax=0.2)
        col = col + 9 * g[..., None]
        alpha = inside * (0.74 + 0.18 * (1 - r) + 0.03 * g)
    im = rgba(col, alpha)
    return im.resize((size, size), Image.LANCZOS)


def make_halo():
    n = 256
    y, x = (np.mgrid[0:n, 0:n] + 0.5) / n * 2 - 1
    r = np.hypot(x, y)
    g = spectral(n, n, 2.4, 71, fmax=1 / 6.0)
    a = 0.62 * np.exp(-(r / 0.42) ** 2) + 0.16 * np.exp(-(r / 0.8) ** 2)
    a = a * (1 + 0.08 * g) * sstep(1.0, 0.9, r)
    col = np.dstack([np.full((n, n), 255.0), 196 + 30 * np.exp(-(r / 0.3) ** 2), 132 + 70 * np.exp(-(r / 0.25) ** 2)])
    return rgba(col, a)


JOBS = {
    'map': lambda: save(make_map(), 'map', q=84),
    'sea': lambda: save(make_sea(), 'sea', q=80),
    'dusk': lambda: save(make_dusk(), 'dusk', q=88),
    'frost': lambda: save(make_frost(), 'frost', q=88),
    'sheen': lambda: save(make_sheen(), 'sheen', q=90),
    'btn': lambda: save(make_btn(), 'btn', q=90),
    'well': lambda: save(make_well(), 'well', q=88),
    'beads': lambda: (save(sphere(160, (255, 226, 186), (236, 136, 72), 0.6), 'bead-warm', q=92),
                      save(sphere(160, (255, 250, 238), (255, 186, 112), 0.75), 'bead-hot', q=92),
                      save(sphere(160, (236, 242, 246), (168, 186, 198), 0.45, frost=True, seed=81), 'bead-frost', q=92)),
    'halo': lambda: save(make_halo(), 'halo', q=90),
}

if __name__ == '__main__':
    import sys
    for k in (sys.argv[1:] or JOBS):   # e.g. `v06.py map` remakes only the map
        JOBS[k]()
