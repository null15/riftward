#!/usr/bin/env python3
"""
Bakes the few textures the round 2 mockups use into tex/. Each mockup has its
own function, named after it; values were measured on the owner's reference
for that mockup. Run: python3 docs/mockups/hud2/textures.py [name ...]
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
TEX = os.path.join(HERE, 'tex')
os.makedirs(TEX, exist_ok=True)


def noise(h, w, seed, scale=1.0, octaves=1):
    """Tileable value noise in 0..1 (sum of wrapped random grids, bilinear)."""
    rng = np.random.default_rng(seed)
    out = np.zeros((h, w))
    amp, total = 1.0, 0.0
    for o in range(octaves):
        cells = max(1, int(round(w / (scale * 2 ** -o * 8))))
        g = rng.random((cells, cells))
        ys = np.linspace(0, cells, h, endpoint=False)
        xs = np.linspace(0, cells, w, endpoint=False)
        y0 = np.floor(ys).astype(int); x0 = np.floor(xs).astype(int)
        fy = (ys - y0)[:, None]; fx = (xs - x0)[None, :]
        fy = fy * fy * (3 - 2 * fy); fx = fx * fx * (3 - 2 * fx)
        a = g[y0 % cells][:, x0 % cells]; b = g[y0 % cells][:, (x0 + 1) % cells]
        c = g[(y0 + 1) % cells][:, x0 % cells]; d = g[(y0 + 1) % cells][:, (x0 + 1) % cells]
        out += amp * (a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy)
        total += amp; amp *= 0.5
    return out / total


def save(name, rgb, alpha=None):
    rgb = np.clip(rgb, 0, 255).astype(np.uint8)
    if alpha is None:
        Image.fromarray(rgb, 'RGB').save(os.path.join(TEX, name), quality=92, method=6)
    else:
        a = np.clip(alpha, 0, 255).astype(np.uint8)
        Image.fromarray(np.dstack([rgb, a]), 'RGBA').save(os.path.join(TEX, name), quality=92, method=6)
    print(name, rgb.shape[1], 'x', rgb.shape[0])


def mmo():
    """Dark slate MMO windows (owner's R6 and R7). Body (55, 55, 59), very fine grain; a warm bronze title bar."""
    n = noise(256, 256, 11, 0.25, 3) - 0.5
    grain = np.random.default_rng(12).normal(0, 1.0, (256, 256))
    body = np.dstack([55 + 5 * n + grain, 55 + 5 * n + grain, 59 + 5 * n + grain])
    save('mmo-body.webp', body)
    # Title bar: (138, 112, 78) at the top left to (98, 77, 54) at the bottom right, a faint large chevron at the right.
    h, w = 64, 1024
    x = np.linspace(0, 1, w)[None, :]; y = np.linspace(0, 1, h)[:, None]
    t = 0.65 * x + 0.35 * y
    base = np.array([138, 112, 78]) * (1 - t[..., None]) + np.array([98, 77, 54]) * t[..., None]
    base += (noise(h, w, 13, 0.5, 2)[..., None] - 0.5) * 6
    over = Image.new('L', (w, h), 0); d = ImageDraw.Draw(over)
    for k, cx in enumerate((w - 170, w - 120)):
        d.line([(cx - 70, h + 10), (cx, -10), (cx + 70, h + 10)], fill=26 - 8 * k, width=14)
    over = np.asarray(over.filter(ImageFilter.GaussianBlur(1.2))).astype(float)[..., None]
    save('mmo-title.webp', base + over)
    # Dark title bar of the secondary window, (44, 44, 48) with the same grain.
    dark = np.dstack([44 + 4 * n[:64, :256], 44 + 4 * n[:64, :256], 48 + 4 * n[:64, :256]])
    save('mmo-title-dark.webp', np.tile(dark, (1, 4, 1)))


def _frame(name, outer, knurl_hi, knurl_lo, inner, size=64, b=8):
    """A nine-slice frame strip, b px wide, transparent inside: outer line, a knurled band, inner line, a dark line."""
    img = np.zeros((size, size, 4))
    def ring(d, rgb, a=255):
        img[d, d:size - d, :3] = rgb; img[size - 1 - d, d:size - d, :3] = rgb
        img[d:size - d, d, :3] = rgb; img[d:size - d, size - 1 - d, :3] = rgb
        img[d, d:size - d, 3] = a; img[size - 1 - d, d:size - d, 3] = a
        img[d:size - d, d, 3] = a; img[d:size - d, size - 1 - d, 3] = a
    ring(0, np.array(outer) * 0.55, 200)
    ring(1, outer)
    # Knurl: small diamonds along the band (rows 2..4), bright and dark alternating every 3 px.
    for d in (2, 3, 4):
        ring(d, knurl_lo)
    for i in range(size):
        for d, ph in ((2, 0), (3, 1), (4, 0)):
            if (i + ph) % 3 == 0:
                for (y, x) in ((d, i), (size - 1 - d, i), (i, d), (i, size - 1 - d)):
                    if d <= y < size - d and d <= x < size - d or y in (d, size - 1 - d) or x in (d, size - 1 - d):
                        img[y, x, :3] = knurl_hi; img[y, x, 3] = 255
    ring(5, np.array(knurl_lo) * 0.8)
    ring(6, inner)
    ring(7, (4, 8, 10), 230)
    save(name, img[..., :3], img[..., 3])


def gothic():
    """Gothic panels (owner's R10 and R15). Slate backdrop (25, 30, 30) with grain 4.4; panels (13, 15, 14) with grain 1.6;
    steel double frame with a knurled band; the active panel in gold."""
    h, w = 288, 1280
    n1 = noise(h, w, 21, 2.0, 4); n2 = noise(h, w, 22, 0.6, 3)
    rng = np.random.default_rng(23)
    grain = rng.normal(0, 2.2, (h, w))
    base = np.array([24, 29, 30])[None, None, :] + ((n1 - 0.5) * 14 + (n2 - 0.5) * 6 + grain)[..., None]
    # Scratches: thin light strokes, few.
    over = Image.new('L', (w, h), 0); d = ImageDraw.Draw(over)
    for _ in range(70):
        x, y = rng.uniform(0, w), rng.uniform(0, h); a = rng.uniform(-0.5, 0.5); L = rng.uniform(10, 60)
        d.line([(x, y), (x + L * np.cos(a), y + L * np.sin(a))], fill=int(rng.uniform(6, 16)), width=1)
    base += np.asarray(over).astype(float)[..., None] * np.array([0.9, 1.0, 1.05])
    save('goth-slate.webp', base)
    hp, wp = 256, 512
    m = noise(hp, wp, 24, 1.5, 3)
    panel = np.array([13, 15, 14])[None, None, :] + ((m - 0.5) * 5 + rng.normal(0, 1.2, (hp, wp)))[..., None]
    save('goth-panel.webp', panel)
    _frame('goth-frame.webp', (106, 123, 129), (118, 134, 140), (46, 55, 59), (73, 80, 84))
    _frame('goth-frame-gold.webp', (214, 178, 104), (236, 204, 132), (88, 66, 34), (170, 136, 74))


def navy():
    """Navy windows with thin gold frames (owner's R12 and R14). Upper body (26, 29, 33), lower body (10, 18, 26), grain about 1.6."""
    h, w = 512, 512
    n = noise(h, w, 31, 1.0, 3) - 0.5
    g = np.random.default_rng(32).normal(0, 1.0, (h, w))
    t = np.linspace(0, 1, h)[:, None]
    top = np.array([24, 28, 34]); bot = np.array([10, 18, 27])
    base = top * (1 - t[..., None]) + bot * t[..., None] + (n * 5 + g)[..., None]
    save('navy-body.webp', base)


def _paper(name, w, h, seed, margin=14):
    """One sheet of watercolour paper with a torn, wet edge, baked at its exact size plus a margin for the edge."""
    H, W = h + 2 * margin, w + 2 * margin
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    # Signed distance inside a rounded rectangle (positive inside), radius 10.
    r = 10.0
    qx = np.abs(xx - W / 2) - (w / 2 - r); qy = np.abs(yy - H / 2) - (h / 2 - r)
    outside = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r
    sdf = -outside
    # A soft, wavy deckle edge: slow waves of about 3 px and a little fibre of about 0.6 px.
    sdf += (noise(H, W, seed, 5.0, 2) - 0.5) * 7 + (noise(H, W, seed + 1, 0.5, 2) - 0.5) * 1.2
    alpha = np.clip((sdf + 0.8) / 1.6, 0, 1)
    # Paper (241, 244, 247), cloudy blue-grey washes towards (212, 223, 230).
    wash = noise(H, W, seed + 2, 6.0, 4)
    wash = np.clip((wash - 0.42) * 2.4, 0, 1) ** 1.4
    soft = noise(H, W, seed + 3, 1.5, 3)
    paper = np.array([241, 244, 247.0]); cloud = np.array([212, 223, 230.0])
    rgb = paper * (1 - 0.55 * wash[..., None]) + cloud * 0.55 * wash[..., None]
    rgb += ((soft - 0.5) * 7)[..., None]
    # Pigment gathers at the wet edge: a darker band of 3 to 8 px, (205, 217, 223).
    band = np.clip(1 - np.maximum(sdf, 0) / (4.0 + 6 * noise(H, W, seed + 4, 2.0, 2)), 0, 1) ** 0.7
    rgb = rgb * (1 - 0.75 * band[..., None]) + np.array([206, 218, 224.0]) * 0.75 * band[..., None]
    # Fine grain and a few long fibres.
    rng = np.random.default_rng(seed + 5)
    rgb += rng.normal(0, 1.4, (H, W))[..., None]
    over = Image.new('L', (W, H), 0); d = ImageDraw.Draw(over)
    for _ in range(int(W * H / 9000)):
        x, y = rng.uniform(0, W), rng.uniform(0, H); a = rng.uniform(0, np.pi); L = rng.uniform(20, 90)
        d.line([(x, y), (x + L * np.cos(a), y + L * np.sin(a))], fill=int(rng.uniform(4, 10)), width=1)
    over = np.asarray(over.filter(ImageFilter.GaussianBlur(0.6))).astype(float)
    rgb -= over[..., None] * np.array([1.0, 0.8, 0.7])
    # A soft shadow under the sheet so it lifts off the battlefield.
    sh = np.asarray(Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5))).astype(float) / 255
    sh = np.roll(sh, 3, axis=0)
    a = alpha * 0.97 + (1 - alpha) * sh * 0.28
    k = alpha / np.maximum(a, 1e-3)
    rgb = rgb * k[..., None] + np.array([30, 40, 48.0]) * (1 - k[..., None])
    save(name, rgb, a * 255)


def watercolour():
    """Watercolour paper sheets (owner's R8 and R4): paper (241, 244, 247), washes (212, 223, 230), wet edge (205, 217, 223)."""
    _paper('wc-shop.webp', 372, 452, 51)
    _paper('wc-hero.webp', 372, 648, 61)
    _paper('wc-wave.webp', 384, 160, 71)


def tickets():
    """Ticket paper (owner's R9): icy white (228, 247, 253) with lavender brush washes (212, 224, 245), streaks running across."""
    h, w = 512, 512
    a = np.asarray(Image.fromarray((noise(512, 128, 81, 1.0, 4) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)).astype(float) / 255
    b = noise(h, w, 82, 2.0, 3)
    t = np.clip((a - 0.45) * 2.2, 0, 1)
    base = np.array([230, 248, 253.0]) * (1 - t[..., None]) + np.array([212, 224, 245.0]) * t[..., None]
    base += ((b - 0.5) * 10)[..., None] * np.array([0.6, 0.8, 1.0])
    base += np.random.default_rng(83).normal(0, 1.0, (h, w))[..., None]
    save('tk-paper.webp', base)


def grunge():
    """Black plate with a faint diamond damask (owner's R5): body (18, 18, 18), diamond rims about 11 levels lighter, mottled."""
    h = w = 512
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    p = 64.0  # diamond pitch, 8 per tile so it repeats
    u = (xx / p) % 1 - 0.5; v = (yy / p) % 1 - 0.5
    u2 = ((xx + p / 2) / p) % 1 - 0.5; v2 = ((yy + p / 2) / p) % 1 - 0.5
    d1 = np.abs(u) + np.abs(v); d2 = np.abs(u2) + np.abs(v2)
    rim = np.exp(-((d1 - 0.36) / 0.035) ** 2) + np.exp(-((d2 - 0.36) / 0.035) ** 2)
    core = np.clip(1 - d1 / 0.16, 0, 1) + np.clip(1 - d2 / 0.16, 0, 1)
    mott = noise(h, w, 91, 3.0, 4); fine = noise(h, w, 92, 0.4, 2)
    fade = np.clip((noise(h, w, 93, 4.0, 2) - 0.3) * 2, 0.45, 1)
    v = 18 + 11 * rim * fade - 7 * core * fade + (mott - 0.5) * 14 + (fine - 0.5) * 4
    v = v + np.random.default_rng(94).normal(0, 1.1, (h, w))
    save('gr-plate.webp', np.dstack([v, v * 0.99, v * 0.98]))


def wood():
    """Dark wood planks (owner's R1): body (57, 43, 34), vertical grain, plank seams (22, 16, 12), a little warmth in the grain."""
    h = w = 512
    # Grain: noise stretched 8 times along y, so streaks run vertically.
    g = np.asarray(Image.fromarray((noise(64, 512, 101, 0.5, 5) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)).astype(float) / 255
    g2 = np.asarray(Image.fromarray((noise(128, 512, 102, 0.25, 3) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)).astype(float) / 255
    m = noise(h, w, 103, 3.0, 3)
    f = np.asarray(Image.fromarray((noise(16, 512, 105, 0.12, 2) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)).astype(float) / 255
    streak = np.clip((f - 0.5) * 3, -1, 1)
    base = np.array([57, 43, 34.0])[None, None, :] * (0.8 + 0.34 * g[..., None] + 0.2 * (g2[..., None] - 0.5) + 0.16 * (m[..., None] - 0.5) + 0.16 * streak[..., None])
    base[..., 0] *= 1 + 0.06 * (g2 - 0.5)
    # Planks of 64 to 96 px with a dark seam and a faint lit edge.
    xs = [0, 84, 148, 236, 316, 404, 468, 512]
    seam = np.zeros(w)
    for x in xs[1:-1]:
        seam[x - 1:x + 1] = 1.0
    lit = np.zeros(w)
    for x in xs[1:-1]:
        lit[x + 1] = 0.5
    base = base * (1 - 0.62 * seam[None, :, None]) + np.array([20, 14, 10.0]) * 0.62 * seam[None, :, None]
    base += lit[None, :, None] * np.array([18, 13, 9.0])
    # Each plank a touch lighter or darker.
    rng = np.random.default_rng(104)
    for a, b in zip(xs[:-1], xs[1:]):
        base[:, a:b] *= rng.uniform(0.9, 1.08)
    base += rng.normal(0, 1.2, (h, w))[..., None]
    save('wd-plank.webp', base)


def cards():
    """Card parts (owner's R13 and R3): rule plate parchment (154, 136, 106), event parchment (209, 187, 135), header red (90, 19, 10), card back slate (63, 66, 63)."""
    h = w = 256
    def mottled(seed, col, amp, grain=1.6):
        a = noise(h, w, seed, 2.0, 4); b = noise(h, w, seed + 1, 0.4, 2)
        v = np.array(col, float)[None, None, :] * (1 + amp * (a[..., None] - 0.5) + 0.25 * amp * (b[..., None] - 0.5))
        return v + np.random.default_rng(seed + 2).normal(0, grain, (h, w))[..., None]
    save('cd-parch.webp', mottled(111, (156, 138, 108), 0.22))
    save('cd-parch-l.webp', mottled(114, (210, 189, 138), 0.18))
    save('cd-red.webp', mottled(117, (96, 22, 12), 0.45, 2.2))
    save('cd-back.webp', mottled(120, (60, 66, 64), 0.4, 2.0))


def sepia():
    """Sepia ink wash (owner's R2): our own battlefield capture redrawn in ink, from dark (41, 35, 30) to paper (196, 171, 134), and a worn tan frame (128, 100, 74)."""
    src = Image.open(os.path.join(HERE, 'art', 'world.jpg')).convert('L').resize((1280, 720), Image.LANCZOS)
    lum = np.asarray(src).astype(float) / 255
    soft = np.asarray(src.filter(ImageFilter.GaussianBlur(6))).astype(float) / 255
    edges = np.asarray(src.filter(ImageFilter.FIND_EDGES).filter(ImageFilter.GaussianBlur(0.8))).astype(float) / 255
    h, w = lum.shape
    wash = noise(h, w, 131, 8.0, 4)
    paper = noise(h, w, 132, 0.6, 2)
    t = np.clip(0.55 * soft + 0.25 * lum + 0.35 * (wash - 0.5) + 0.22, 0, 1)
    t = np.clip(t - 1.6 * edges, 0, 1) ** 0.7
    dark = np.array([41, 35, 30.0]); light = np.array([196, 171, 134.0])
    rgb = dark * (1 - t[..., None]) + light * t[..., None]
    rgb += ((paper - 0.5) * 12)[..., None]
    rgb += np.random.default_rng(133).normal(0, 1.5, (h, w))[..., None]
    save('sp-world.webp', rgb)
    fh = fw = 256
    m = noise(fh, fw, 134, 1.5, 4); pits = noise(fh, fw, 135, 0.3, 2)
    fr = np.array([128, 100, 74.0])[None, None, :] * (0.85 + 0.35 * (m[..., None] - 0.5)) - (np.clip(pits - 0.62, 0, 1) * 160)[..., None]
    save('sp-frame.webp', fr + np.random.default_rng(136).normal(0, 2, (fh, fw))[..., None])


if __name__ == '__main__':
    names = sys.argv[1:] or [k for k, v in list(globals().items()) if callable(v) and v.__module__ == '__main__' and not k.startswith('_') and k not in ('noise', 'save')]
    for name in names:
        globals()[name]()
