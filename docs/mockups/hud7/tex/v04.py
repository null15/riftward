#!/usr/bin/env python3
"""
v04 Slate and chalk in a wooden frame: bakes the variant's materials into tex/v04-*.webp. Everything is drawn here
from noise and geometry with numpy and PIL; no reference pixels. Tiling textures are made from FFT-filtered noise
(periodic by construction) and from marks drawn on a 3 x 3 canvas of which the centre is kept, so they wrap with
no seam.

  v04-slate     the big board: matte blue-green slate with faint eraser swipes and old chalk haze (512, tiles);
  v04-well      a wiped patch: calmer, darker slate where words and numbers sit (256, tiles);
  v04-face      the face of a raised slate tile (buttons, rune tiles), a shade lighter (256, tiles);
  v04-wood-h    worn oak for the frame and the ledge, grain along x (512 x 256, tiles);
  v04-wood-v    the same oak with the grain along y, for the frame's sides (256 x 512, tiles);
  v04-light     sanded beech for key caps and switch knobs, quiet enough for dark text (256, tiles);
  v04-paint     a mid-grey painted-wood grain that CSS lays over a colour (overlay): the Begin plank (256, tiles);
  v04-chalk     a mid-grey chalk-scribble grain for coloured fills (bars, boxes, pips) (256, tiles);
  v04-frame     the wooden frame of a tablet, a 9-slice for border-image (slice 40, middles one wood period);
  v04-peg       a turned wooden peg seen end-on, sanded face, lit from the top left (RGBA, 128);
  v04-smudge    the eraser halo round a wiped patch, a 9-slice (slice 64, RGBA, white dust);
  v04-props     chalk sticks and a felt eraser lying on the ledge (RGBA, 520 x 64).

Run: python3 -I docs/mockups/hud7/tex/v04.py
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))


def save(name, rgb, alpha=None, lossless=True, q=90):
    rgb = np.clip(rgb, 0, 255).astype(np.uint8)
    img = Image.fromarray(rgb, 'RGB') if alpha is None else Image.fromarray(np.dstack([rgb, np.clip(alpha, 0, 255).astype(np.uint8)]), 'RGBA')
    path = os.path.join(HERE, name)
    if lossless:
        img.save(path, lossless=True, method=6)
    else:
        img.save(path, quality=q, method=6)
    print('%-16s %4d x %-4d %7d bytes' % (name, rgb.shape[1], rgb.shape[0], os.path.getsize(path)))


def fnoise(h, w, seed, beta=2.0, ax=1.0, ay=1.0, lo=1.0):
    """Periodic noise, h x w, with a 1/f^beta spectrum. ax > 1 stretches features along x, ay along y."""
    rng = np.random.default_rng(seed)
    wn = rng.normal(0, 1, (h, w))
    ky = np.fft.fftfreq(h)[:, None] * h
    kx = np.fft.fftfreq(w)[None, :] * w
    f = np.sqrt((kx * ax) ** 2 + (ky * ay) ** 2)
    f[0, 0] = 1
    amp = 1 / np.maximum(f, lo) ** beta
    amp[0, 0] = 0
    out = np.real(np.fft.ifft2(np.fft.fft2(wn) * amp))
    out -= out.min()
    return out / out.max()


def band(h, w, seed, lo, hi, ax=1.0, ay=1.0):
    """Periodic noise limited to frequencies between lo and hi (in cycles per tile)."""
    rng = np.random.default_rng(seed)
    wn = rng.normal(0, 1, (h, w))
    ky = np.fft.fftfreq(h)[:, None] * h
    kx = np.fft.fftfreq(w)[None, :] * w
    f = np.sqrt((kx * ax) ** 2 + (ky * ay) ** 2)
    m = ((f >= lo) & (f <= hi)).astype(float)
    out = np.real(np.fft.ifft2(np.fft.fft2(wn) * m))
    return out / (np.abs(out).max() + 1e-9)


def wrapped(h, w, draw, blur=0.0, mode='L'):
    """Draws on a 3 x 3 tiled canvas and keeps the centre, so marks wrap across the edges."""
    big = Image.new(mode, (3 * w, 3 * h), 0)
    draw(ImageDraw.Draw(big), w, h)
    if blur:
        big = big.filter(ImageFilter.GaussianBlur(blur))
    return np.asarray(big.crop((w, h, 2 * w, 2 * h))).astype(float) / 255


def grain(h, w, seed, s=1.0):
    return np.random.default_rng(seed).normal(0, s, (h, w))


def ramp(v, stops):
    """Maps v in [0, 1] through colour stops [(t, (r, g, b)), ...]."""
    v = np.clip(v, 0, 1)
    ts = np.array([t for t, _ in stops])
    cs = np.array([c for _, c in stops], float)
    out = np.zeros(v.shape + (3,))
    for i in range(3):
        out[..., i] = np.interp(v, ts, cs[:, i])
    return out


def seam(name, a):
    """Prints the wrap-edge step against the mean interior step: a seamless tile has a ratio near 1."""
    a = a.astype(float)
    if a.ndim == 3:
        a = a.mean(axis=2)
    ex = np.abs(a[:, 0] - a[:, -1]).mean() / (np.abs(np.diff(a, axis=1)).mean() + 1e-9)
    ey = np.abs(a[0] - a[-1]).mean() / (np.abs(np.diff(a, axis=0)).mean() + 1e-9)
    print('  seam %-12s x %.2f  y %.2f' % (name, ex, ey))


# ---------------------------------------------------------------- slate
def swipes(h, w, seed, n, length, width, curve=0.0):
    rng = np.random.default_rng(seed)

    def d(dr, W, H):
        for _ in range(n):
            x, y = rng.uniform(0, W), rng.uniform(0, H)
            L = rng.uniform(*length)
            ang = rng.normal(0, 0.12)
            bend = rng.normal(0, curve)
            pts = []
            for t in np.linspace(0, 1, 24):
                px = x + np.cos(ang) * L * t
                py = y + np.sin(ang) * L * t + bend * L * (t - 0.5) ** 2
                pts.append((px, py))
            v = int(rng.uniform(60, 255))
            for ox in (0, W, 2 * W):
                for oy in (0, H, 2 * H):
                    dr.line([(px + ox, py + oy) for px, py in pts], fill=v, width=int(rng.uniform(*width)))
    return d


def slate():
    n = 512
    mott = fnoise(n, n, 11, 1.6) - 0.5
    cloud = fnoise(n, n, 12, 2.2) - 0.5
    cleave = fnoise(n, n, 13, 1.4, ax=10.0) - 0.5
    fine = grain(n, n, 14)
    haze = np.clip((fnoise(n, n, 15, 2.4) - 0.52) * 2.2, 0, 1)  # old chalk not quite wiped off
    sw = wrapped(n, n, swipes(n, n, 16, 70, (160, 420), (10, 26), 0.25), blur=5)
    sw2 = wrapped(n, n, swipes(n, n, 17, 160, (40, 160), (1, 3), 0.1), blur=0.8)
    v = 1 + mott * 0.10 + cloud * 0.06 + cleave * 0.05 + fine * 0.022
    base = np.array((38, 48, 51), float)
    rgb = base[None, None, :] * v[..., None]
    chalk = np.array((205, 216, 214), float)
    a = haze * 0.06 + sw * 0.04 + sw2 * 0.035
    rgb = rgb * (1 - a[..., None]) + chalk[None, None, :] * a[..., None]
    save('v04-slate.webp', rgb)
    seam('slate', rgb)


def well():
    n = 256
    v = 1 + (fnoise(n, n, 21, 1.8) - 0.5) * 0.07 + (fnoise(n, n, 22, 1.2, ax=14.0) - 0.5) * 0.05 + grain(n, n, 23) * 0.015
    rgb = np.array((27, 35, 38), float)[None, None, :] * v[..., None]
    sw = wrapped(n, n, swipes(n, n, 24, 40, (80, 220), (6, 14), 0.1), blur=4)
    a = sw * 0.018
    rgb = rgb * (1 - a[..., None]) + np.array((190, 200, 200), float)[None, None, :] * a[..., None]
    save('v04-well.webp', rgb)
    seam('well', rgb)


def face():
    n = 256
    v = 1 + (fnoise(n, n, 31, 1.7) - 0.5) * 0.10 + (fnoise(n, n, 32, 1.3, ax=9.0) - 0.5) * 0.07 + grain(n, n, 33) * 0.025
    rgb = np.array((54, 66, 69), float)[None, None, :] * v[..., None]
    save('v04-face.webp', rgb)
    seam('face', rgb)


# ---------------------------------------------------------------- wood
def wood_value(h, w, seed, rings=9, warp=0.9):
    """Grain along x: growth rings bent by a slow warp, long streaks, pores, wear and a few scratches. Values ~0..1."""
    yy = np.arange(h)[:, None] / h
    wp = (fnoise(h, w, seed, 2.6, ax=4.0) - 0.5) * warp + (fnoise(h, w, seed + 1, 2.0, ax=2.0) - 0.5) * 0.25
    ph = (yy + wp) * rings
    r = 0.5 + 0.5 * np.sin(2 * np.pi * ph)
    r = r ** 2.2  # late wood: thin dark lines
    streak = fnoise(h, w, seed + 2, 1.2, ax=24.0) - 0.5
    fine = fnoise(h, w, seed + 3, 0.9, ax=40.0) - 0.5
    rng = np.random.default_rng(seed + 4)

    def pores(d, W, H):
        for _ in range(int(900 * W * H / (512 * 256))):
            x, y = rng.uniform(0, W), rng.uniform(0, H)
            L = rng.uniform(4, 16)
            for ox in (0, W, 2 * W):
                for oy in (0, H, 2 * H):
                    d.line([(x + ox, y + oy), (x + L + ox, y + oy)], fill=int(rng.uniform(120, 255)), width=1)
    po = wrapped(h, w, pores, blur=0.4)

    def scratch(d, W, H):
        for _ in range(int(26 * W * H / (512 * 256))):
            x, y = rng.uniform(0, W), rng.uniform(0, H)
            L = rng.uniform(20, 90); a = rng.uniform(-0.9, 0.9)
            for ox in (0, W, 2 * W):
                for oy in (0, H, 2 * H):
                    d.line([(x + ox, y + oy), (x + ox + np.cos(a) * L, y + oy + np.sin(a) * L)], fill=int(rng.uniform(90, 200)), width=1)
    sc = wrapped(h, w, scratch, blur=0.3)
    wear = np.clip((fnoise(h, w, seed + 5, 2.4) - 0.45) * 2.0, 0, 1)
    v = 0.52 - r * 0.22 + streak * 0.30 + fine * 0.16 - po * 0.16 + sc * 0.10 + wear * 0.14 + grain(h, w, seed + 6) * 0.02
    return v


OAK = [(0.0, (44, 28, 18)), (0.30, (78, 51, 31)), (0.55, (112, 76, 46)), (0.80, (146, 104, 66)), (1.0, (176, 134, 92))]


def woods():
    v = wood_value(256, 512, 41)
    rgb = ramp(v, OAK)
    save('v04-wood-h.webp', rgb, lossless=False, q=92)
    seam('wood-h', rgb)
    save('v04-wood-v.webp', np.transpose(rgb, (1, 0, 2)), lossless=False, q=92)
    # Sanded beech: pale, quiet grain, for dark text.
    n = 256
    lv = 0.55 + (fnoise(n, n, 51, 1.2, ax=20.0) - 0.5) * 0.22 + (fnoise(n, n, 52, 2.0, ax=3.0) - 0.5) * 0.12 + grain(n, n, 53) * 0.015
    rgb = ramp(lv, [(0.0, (150, 112, 70)), (0.5, (196, 160, 113)), (1.0, (222, 192, 146))])
    save('v04-light.webp', rgb)
    seam('light', rgb)
    # Paint over wood (grey, mean ~128): grain shows through, brush marks, worn edges of the paint.
    pv = wood_value(n, n, 61, rings=5, warp=0.6)
    brush = fnoise(n, n, 62, 1.1, ax=30.0) - 0.5
    worn = np.clip((fnoise(n, n, 63, 2.3) - 0.62) * 3.0, 0, 1)
    g = 128 + (pv - 0.5) * 34 + brush * 26 + worn * 18 + grain(n, n, 64) * 3
    save('v04-paint.webp', np.dstack([g, g, g]))
    seam('paint', g)


# ---------------------------------------------------------------- chalk grain
def chalk():
    n = 256
    rng = np.random.default_rng(71)

    def strokes(d, W, H):
        for _ in range(260):
            x, y = rng.uniform(0, W), rng.uniform(0, H)
            L = rng.uniform(30, 90); a = rng.normal(-0.75, 0.12)
            for ox in (0, W, 2 * W):
                for oy in (0, H, 2 * H):
                    d.line([(x + ox, y + oy), (x + ox + np.cos(a) * L, y + oy + np.sin(a) * L)], fill=int(rng.uniform(140, 255)), width=int(rng.uniform(2, 5)))
    s = wrapped(n, n, strokes, blur=0.7)
    tooth = fnoise(n, n, 72, 0.6)  # the slate's tooth breaks every stroke
    holes = np.clip((tooth - 0.42) * 4, 0, 1)
    g = 104 + s * 78 * (0.5 + 0.5 * holes) + (fnoise(n, n, 73, 2.0) - 0.5) * 26 + grain(n, n, 74) * 6
    save('v04-chalk.webp', np.dstack([g, g, g]))
    seam('chalk', g)


# ---------------------------------------------------------------- tablet frame (9-slice)
def frame():
    B, M = 40, 256
    S = 2 * B + M
    # a long wood strip, periodic over M, B tall; the same strip, turned, makes the sides.
    strip = ramp(wood_value(B * 4, M, 81, rings=3, warp=0.5)[:B], OAK)
    img = np.zeros((S, S, 3))
    alpha = np.zeros((S, S))
    yy, xx = np.mgrid[0:S, 0:S].astype(float)
    # distance into the frame from each side
    dt, db, dl, dr = yy, S - 1 - yy, xx, S - 1 - xx
    side = np.argmin(np.stack([dt, db, dl, dr]), axis=0)  # mitred corners
    d = np.min(np.stack([dt, db, dl, dr]), axis=0)
    inside = d < B
    for k in range(4):
        m = (side == k) & inside
        if k == 0:
            img[m] = strip[(dt[m]).astype(int) % B, ((xx[m] - B) % M).astype(int)]
        elif k == 1:
            img[m] = strip[(db[m]).astype(int) % B, ((xx[m] - B + 97) % M).astype(int)]
        elif k == 2:
            img[m] = strip[(dl[m]).astype(int) % B, ((yy[m] - B + 31) % M).astype(int)]
        else:
            img[m] = strip[(dr[m]).astype(int) % B, ((yy[m] - B + 173) % M).astype(int)]
    alpha[inside] = 255
    # Profile across the moulding (t = 0 outer edge, 1 inner edge): a rounded outer bead, a flat, a chamfer down to
    # the slate. Lit from the top left: the normal's x/y component depends on which side we are on.
    t = d / B
    slope = np.where(t < 0.22, 1 - t / 0.22, np.where(t < 0.72, 0.0, -(t - 0.72) / 0.28 * 1.4))
    nx = np.select([side == 2, side == 3], [-1, 1], 0)
    ny = np.select([side == 0, side == 1], [-1, 1], 0)
    light = -(nx * -0.6 + ny * -0.8)  # +1 when facing the light
    shade = 1 + slope * light * 0.42
    shade *= np.where(t > 0.94, 0.45, 1)  # dark lip at the slate
    shade *= np.where(t < 0.03, 0.55, 1)  # dark outer line
    # mitre joints: a fine dark line on the diagonals
    diag = (np.abs(dt - dl) < 1.0) | (np.abs(dt - dr) < 1.0) | (np.abs(db - dl) < 1.0) | (np.abs(db - dr) < 1.0)
    shade *= np.where(diag & inside, 0.6, 1)
    # rubbed edges: the bead is lighter where hands wore it
    wear = np.clip((fnoise(S, S, 82, 2.2) - 0.5) * 2, 0, 1) * (t < 0.3)
    img = img * shade[..., None] + wear[..., None] * 22
    save('v04-frame.webp', img, alpha, lossless=False, q=92)


# ---------------------------------------------------------------- peg
def peg():
    S = 128
    c = (S - 1) / 2
    yy, xx = np.mgrid[0:S, 0:S].astype(float)
    r = np.hypot(xx - c, yy - c) / (S / 2 - 3)
    ang = np.arctan2(yy - c, xx - c)
    # end grain: rings round an off-centre pith, wobbled
    pr = np.hypot(xx - c + 9, yy - c - 5) / S
    wob = (fnoise(S, S, 91, 2.4) - 0.5) * 0.06
    rings = 0.5 + 0.5 * np.sin((pr + wob) * 2 * np.pi * 11)
    rays = (fnoise(S, S, 92, 1.0, ax=1.0) - 0.5) * 0.1
    v = 0.62 + rings * 0.12 + rays + grain(S, S, 93) * 0.012
    rgb = ramp(v, [(0.0, (120, 84, 48)), (0.5, (184, 142, 92)), (1.0, (222, 186, 136))])
    # bevel: the rim (r 0.78 to 1) rolls off, lit from the top left
    nxy = np.stack([np.cos(ang), np.sin(ang)])
    facing = -(nxy[0] * -0.6 + nxy[1] * -0.8)
    rim = np.clip((r - 0.76) / 0.24, 0, 1)
    shade = 1 + rim * facing * 0.5 - rim ** 3 * 0.25
    rgb = rgb * shade[..., None]
    # the darker side grain on the rim
    rgb = rgb * (1 - rim[..., None] * 0.18)
    alpha = np.clip((1 - r) * S / 2, 0, 1) * 255
    save('v04-peg.webp', rgb, alpha)


# ---------------------------------------------------------------- smudge (eraser halo, 9-slice)
def smudge():
    S, E = 256, 64  # the patch's edge sits E px in from the image edge
    yy, xx = np.mgrid[0:S, 0:S].astype(float)
    dx = np.maximum(np.maximum(E - xx, xx - (S - 1 - E)), 0)
    dy = np.maximum(np.maximum(E - yy, yy - (S - 1 - E)), 0)
    out = np.hypot(dx, dy)  # distance outside the patch
    ins = np.minimum(np.minimum(xx - E, (S - 1 - E) - xx), np.minimum(yy - E, (S - 1 - E) - yy))
    rng = np.random.default_rng(101)
    big = Image.new('L', (S, S), 0)
    d = ImageDraw.Draw(big)
    for _ in range(140):  # eraser strokes along the edges, running past them
        horiz = rng.random() < 0.65
        if horiz:
            y = rng.choice([rng.uniform(E - 40, E + 14), rng.uniform(S - E - 14, S - E + 40)])
            x0 = rng.uniform(-40, S * 0.6); L = rng.uniform(60, 200)
            d.line([(x0, y), (x0 + L, y + rng.normal(0, 4))], fill=int(rng.uniform(60, 200)), width=int(rng.uniform(4, 14)))
        else:
            x = rng.choice([rng.uniform(E - 40, E + 14), rng.uniform(S - E - 14, S - E + 40)])
            y0 = rng.uniform(-40, S * 0.6); L = rng.uniform(60, 200)
            d.line([(x, y0), (x + rng.normal(0, 4), y0 + L)], fill=int(rng.uniform(60, 200)), width=int(rng.uniform(4, 14)))
    st = np.asarray(big.filter(ImageFilter.GaussianBlur(3.5))).astype(float) / 255
    tooth = np.clip((fnoise(S, S, 102, 0.8) - 0.35) * 2.2, 0, 1)
    halo = np.exp(-out / 18) * (out > 0) + np.clip(1 - ins / 10, 0, 1) * (ins >= 0) * 0.55
    a = np.clip(halo * 0.22 + st * 0.30 * np.exp(-out / 30), 0, 1) * (0.55 + 0.45 * tooth)
    a *= np.clip((S / 2 - np.maximum(np.abs(xx - S / 2), np.abs(yy - S / 2))) / 6, 0, 1)  # nothing at the image edge
    rgb = np.ones((S, S, 3)) * np.array((214, 224, 222))
    save('v04-smudge.webp', rgb, a * 255)


# ---------------------------------------------------------------- props on the ledge
def props():
    W, H, S = 520, 64, 3
    img = Image.new('RGBA', (W * S, H * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    def stick(x, y, L, col, ang):
        r = 7 * S
        ca, sa = np.cos(ang), np.sin(ang)
        # body as a polygon with shading bands
        for i in range(r * 2):
            o = i - r
            k = 1 - (o / r) ** 2
            shade = 0.62 + 0.45 * (1 - (o + r * 0.5) ** 2 / (r * 1.5) ** 2)
            cc = tuple(int(min(255, ch * shade)) for ch in col) + (255,)
            x0, y0 = x * S - sa * o, y * S + ca * o
            d.line([(x0, y0), (x0 + ca * L * S, y0 + sa * L * S)], fill=cc, width=2)
        # worn, rounded end
        ex, ey = x * S + ca * L * S, y * S + sa * L * S
        d.ellipse([ex - r, ey - r, ex + r, ey + r], fill=tuple(int(ch * 0.9) for ch in col) + (255,))
    stick(40, 40, 86, (236, 238, 234), -0.05)
    stick(150, 44, 52, (242, 222, 120), 0.04)
    stick(430, 42, 64, (130, 214, 200), -0.03)
    stick(214, 46, 30, (200, 172, 240), 0.1)
    # felt eraser: a wooden back with a grey felt sole, dusty
    ex, ey, ew, eh = 270, 16, 132, 40
    d.rounded_rectangle([ex * S, (ey + 22) * S, (ex + ew) * S, (ey + eh) * S], radius=4 * S, fill=(150, 154, 156, 255))
    d.rounded_rectangle([ex * S, ey * S, (ex + ew) * S, (ey + 24) * S], radius=6 * S, fill=(126, 86, 52, 255))
    small = img.resize((W, H), Image.LANCZOS)
    a = np.asarray(small).astype(float)
    rgb, al = a[..., :3], a[..., 3]
    # texture: wood grain on the eraser back, felt fuzz and chalk dust on the sole and the stick ends
    yy, xx = np.mgrid[0:H, 0:W]
    wv = np.pad(wood_value(64, 512, 111, rings=4), ((0, 0), (0, W - 512)), mode='wrap')[:H, :W]
    back = (xx >= ex) & (xx < ex + ew) & (yy >= ey) & (yy < ey + 22)
    rgb[back] = rgb[back] * (0.75 + wv[back][:, None] * 0.6)
    sole = (xx >= ex) & (xx < ex + ew) & (yy >= ey + 22) & (yy < ey + eh)
    fuzz = grain(H, W, 112, 1.0)
    rgb[sole] = rgb[sole] * (0.9 + fuzz[sole][:, None] * 0.05) + 30
    # top-light: lighter on the upper half of everything
    rgb = rgb * (1.08 - (yy / H)[..., None] * 0.22)
    # a soft shadow on the ledge under each thing
    sh = np.asarray(Image.fromarray(al.astype(np.uint8)).filter(ImageFilter.GaussianBlur(4))).astype(float)
    sh = np.vstack([np.zeros((4, W)), sh[:-4]]) * 0.6
    out_a = np.maximum(al, sh)
    rgb = np.where((al > 0)[..., None], rgb, 0)
    rgb = rgb * (al / np.maximum(out_a, 1))[..., None]
    save('v04-props.webp', rgb, out_a)


if __name__ == '__main__':
    slate(); well(); face(); woods(); chalk(); frame(); peg(); smudge(); props()
    total = sum(os.path.getsize(os.path.join(HERE, f)) for f in os.listdir(HERE) if f.startswith('v04-') and f.endswith('.webp'))
    print('total %d bytes' % total)
