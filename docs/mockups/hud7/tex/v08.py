#!/usr/bin/env python3
"""v08 Woven cloth: the textures of the tapestry camp, drawn from noise and geometry (numpy and PIL only).

Writes tex/v08-*.webp next to this script:
  ground   512  the tapestry's indigo linen (plain weave, slubbed threads): the sea and the cloth under the map
  land     512  chambray (indigo warp, pale weft): the appliqued island
  body     512  heavy indigo linen in hopsack: every panel, plate, ribbon backing and the dossier banner
  well     256  dense dark sateen, calm: where words and numbers sit
  face     256  pressed wool felt: buttons, key caps, badges
  felt     512  near-black indigo felt: the wall behind the tapestry when the map is zoomed out
  satin    128  grey satin stitch at 45 degrees, overlaid on a colour for every coloured fill (bars, badges, Begin)
  ribbon   128  grey grosgrain ribs, overlaid on a ribbon's colour
  weave    128  grey 2/2 twill, overlaid on a woven patch's colour (rune cards)
  wood     512x128  turned ash for the rods (shaded into a cylinder in CSS)
  st-ochre, st-teal, st-pale   48  running-stitch border images (border-image, 16 px slices)
Every tile wraps seamlessly. Run: python3 -I docs/mockups/hud7/tex/v08.py
"""
import os
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))


def save(name, arr, q=84, alpha=False):
    arr = np.clip(arr, 0, 255).astype(np.uint8)
    img = Image.fromarray(arr, 'RGBA' if alpha else ('RGB' if arr.ndim == 3 else 'L'))
    if img.mode == 'L':
        img = img.convert('RGB')
    path = os.path.join(HERE, 'v08-%s.webp' % name)
    img.save(path, 'WEBP', quality=q, method=6, lossless=False)
    print('%-12s %6.1f KB' % (name, os.path.getsize(path) / 1024))


def pnoise(h, w, sigma, seed):
    """Periodic smooth noise in [-1, 1]: white noise low-passed in the Fourier domain (wraps by construction)."""
    rng = np.random.default_rng(seed)
    n = rng.standard_normal((h, w))
    fy = np.fft.fftfreq(h)[:, None]
    fx = np.fft.fftfreq(w)[None, :]
    g = np.exp(-((fx ** 2 + fy ** 2) * (2 * np.pi * sigma) ** 2) / 2)
    out = np.real(np.fft.ifft2(np.fft.fft2(n) * g))
    out -= out.mean()
    return out / (np.abs(out).max() + 1e-9)


def hexrgb(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], dtype=float)


def mix(a, b, t):
    t = np.asarray(t)[..., None]
    return a * (1 - t) + b * t


def weave(n, pitch, pattern, warp, weft, gap, seed, wobble=1.2, slub=0.18, fibre=0.06, contrast=1.0, warp_var=0.10, weft_var=0.10):
    """A woven cloth: threads as cylinders that dip where they pass under. pattern(i, j) -> True where warp is on top."""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:n, 0:n].astype(float)
    k = n // pitch
    # Threads waver a little: periodic offsets.
    u = x + wobble * pnoise(n, n, 18, seed + 1) * 1.0
    v = y + wobble * pnoise(n, n, 18, seed + 2) * 1.0
    i = np.floor(u / pitch).astype(int) % k
    j = np.floor(v / pitch).astype(int) % k
    a = (u / pitch) % 1.0  # across the warp
    b = (v / pitch) % 1.0  # across the weft
    # Slubs: each thread swells and thins along its length.
    sw = pnoise(n, k, 3, seed + 3)  # warp thickness, varies along y per thread column
    sf = pnoise(k, n, 3, seed + 4)  # weft thickness, varies along x per thread row
    tw = 0.80 + slub * sw[y.astype(int), i]
    tf = 0.80 + slub * sf[j, x.astype(int)]
    on = pattern(i, j)
    # Warp profile across a and its dip along b at the ends of the float.
    def prof(t, width):
        d = np.abs(t - 0.5) / (width / 2)
        return np.clip(1 - d ** 2, 0, 1) ** 0.5
    pw = prof(a, tw)
    pf = prof(b, tf)
    hw = pw * (0.55 + 0.45 * np.sin(np.pi * b) ** 0.6)
    hf = pf * (0.55 + 0.45 * np.sin(np.pi * a) ** 0.6)
    h = np.where(on, np.where(pw > 0, hw, hf * 0.7), np.where(pf > 0, hf, hw * 0.7))
    is_warp = np.where(on, pw > 0, ~(pf > 0) & (pw > 0))
    cover = np.maximum(pw, pf) > 0
    # Per-thread tone.
    wv = 1 + warp_var * rng.standard_normal(k)
    fv = 1 + weft_var * rng.standard_normal(k)
    tone = np.where(is_warp, wv[i], fv[j])
    # Along-thread tone drift (uneven dye).
    drift = 1 + 0.06 * pnoise(n, n, 24, seed + 5)
    col = np.where(is_warp[..., None], warp[None, None, :], weft[None, None, :])
    shade = (0.42 + 0.75 * h) ** contrast
    # Light from the top left: brighten the upper-left flank of each thread.
    gy, gx = np.gradient(h)
    shade = shade * (1 + 0.35 * (-gx - gy))
    rgb = col * (shade * tone * drift)[..., None]
    rgb = np.where(cover[..., None], rgb, gap[None, None, :] * (0.9 + 0.2 * np.random.default_rng(seed + 6).random((n, n)))[..., None])
    # Fibre fuzz.
    fz = pnoise(n, n, 0.7, seed + 7)
    rgb = rgb * (1 + fibre * fz)[..., None]
    return rgb


def plain(i, j):
    return (i + j) % 2 == 0


def hopsack(i, j):
    return ((i // 2) + (j // 2)) % 2 == 0


def twill(i, j):
    return (i + j) % 4 < 2


def satin8(i, j):
    return (3 * i + j) % 8 != 0


# ---------- ground: indigo linen for the tapestry ----------
ground = weave(512, 8, plain, hexrgb('#222b56'), hexrgb('#1d254d'), hexrgb('#0d1230'), 11, wobble=1.4, slub=0.22, fibre=0.07, warp_var=0.11, weft_var=0.09)
ground *= (1 + 0.05 * pnoise(512, 512, 40, 12))[..., None]
save('ground', ground)

# ---------- land: chambray, indigo warp and pale weft ----------
land = weave(512, 8, plain, hexrgb('#3a4b7c'), hexrgb('#8191b8'), hexrgb('#27325c'), 21, wobble=1.3, slub=0.2, fibre=0.05, contrast=0.6, warp_var=0.07, weft_var=0.06)
land = land * 0.55 + hexrgb('#55669a') * 0.45
land *= (1 + 0.06 * pnoise(512, 512, 50, 22))[..., None]
save('land', land)

# ---------- body: heavy hopsack linen for panels ----------
body = weave(512, 8, hopsack, hexrgb('#24305c'), hexrgb('#1f2a52'), hexrgb('#0a0e22'), 31, wobble=1.0, slub=0.16, fibre=0.06, contrast=0.9, warp_var=0.08, weft_var=0.07)
body = body * 0.82 + hexrgb('#1c2549') * 0.18
body *= (1 + 0.05 * pnoise(512, 512, 60, 32))[..., None]
save('body', body)

# ---------- well: calm dark sateen ----------
well = weave(256, 4, satin8, hexrgb('#1a2246'), hexrgb('#171e3e'), hexrgb('#10152e'), 41, wobble=0.5, slub=0.08, fibre=0.03, contrast=0.6, warp_var=0.04, weft_var=0.04)
well = well * 0.55 + hexrgb('#161d3b') * 0.45
well *= (1 + 0.03 * pnoise(256, 256, 30, 42))[..., None]
save('well', well, q=88)


# ---------- felt (pressed wool): fibres laid at random ----------
def felt(n, base, seed, amount=0.16, lines=9000):
    rng = np.random.default_rng(seed)
    img = np.zeros((n, n))
    for _ in range(lines):
        x0, y0 = rng.random(2) * n
        ang = rng.random() * np.pi
        L = 4 + rng.random() * 10
        steps = int(L * 2)
        t = np.linspace(0, L, steps)
        xs = (x0 + np.cos(ang) * t).astype(int) % n
        ys = (y0 + np.sin(ang) * t).astype(int) % n
        img[ys, xs] += rng.choice([-1, 1]) * (0.4 + rng.random() * 0.6)
    # soften
    f = np.fft.fft2(img)
    fy = np.fft.fftfreq(n)[:, None]
    fx = np.fft.fftfreq(n)[None, :]
    img = np.real(np.fft.ifft2(f * np.exp(-((fx ** 2 + fy ** 2) * (2 * np.pi * 0.6) ** 2) / 2)))
    img /= np.abs(img).max() + 1e-9
    mott = pnoise(n, n, 22, seed + 1)
    t = 1 + amount * img + 0.06 * mott
    return base[None, None, :] * t[..., None]


face = felt(256, hexrgb('#34416f'), 51, amount=0.22, lines=7000)
save('face', face, q=86)
wall = felt(512, hexrgb('#0e1328'), 61, amount=0.28, lines=26000)
wall *= (1 + 0.08 * pnoise(512, 512, 70, 62))[..., None]
save('felt', wall)


# ---------- satin: grey satin stitch at 45 degrees (overlay) ----------
def satin(n, P, L, seed):
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:n, 0:n].astype(float)
    d = (x + y) % n           # across the stitches (wraps every n)
    s = (x - y) % n           # along the stitches
    k = (d // P).astype(int)
    a = (d % P) / P
    off = rng.random(n // P + 1) * L
    tone = 1 + 0.08 * rng.standard_normal(n // P + 1)
    along = ((s + off[k]) % L) / L
    prof = np.clip(1 - ((a - 0.5) / 0.48) ** 2, 0, 1) ** 0.5
    ends = np.clip(np.minimum(along, 1 - along) / 0.06, 0, 1) ** 0.5
    sheen = 0.5 + 0.5 * np.cos(2 * np.pi * (along - 0.35))
    v = 128 + 70 * (prof * ends - 0.55) * tone[k] + 22 * sheen * prof - 10
    v += 6 * pnoise(n, n, 0.8, seed + 1)
    return v


save('satin', np.repeat(satin(128, 8, 64, 71)[..., None], 3, 2), q=88)


# ---------- ribbon: grosgrain ribs (overlay) ----------
def grosgrain(n, seed):
    y, x = np.mgrid[0:n, 0:n].astype(float)
    rib = 0.5 + 0.5 * np.cos(2 * np.pi * y / 4)
    warp = 0.5 + 0.5 * np.cos(2 * np.pi * x / 2)
    v = 128 + 36 * (rib - 0.5) + 6 * (warp - 0.5) * rib
    v += 10 * pnoise(n, n, 10, seed)
    v += 4 * pnoise(n, n, 0.7, seed + 1)
    return v


save('ribbon', np.repeat(grosgrain(128, 81)[..., None], 3, 2), q=88)

# ---------- weave: 2/2 twill (overlay) ----------
tw = weave(128, 4, twill, hexrgb('#808080'), hexrgb('#7a7a7a'), hexrgb('#404040'), 91, wobble=0.3, slub=0.06, fibre=0.03, contrast=0.8, warp_var=0.03, weft_var=0.03)
tw = tw.mean(axis=2)
tw = 128 + (tw - tw.mean()) * 0.9
save('weave', np.repeat(tw[..., None], 3, 2), q=88)


# ---------- wood: turned ash, horizontal grain ----------
def wood(w, h, seed):
    y, x = np.mgrid[0:h, 0:w].astype(float)
    warp = 6 * pnoise(h, w, 20, seed) + 2 * pnoise(h, w, 5, seed + 1)
    rings = np.sin(2 * np.pi * (y + warp) / 8.0) * 0.5 + 0.5
    rings = rings ** 3
    fine = pnoise(h, w, 0.8, seed + 2)
    streak = pnoise(h, w, 12, seed + 3)
    base = mix(hexrgb('#8a6038'), hexrgb('#5a3b20'), rings * 0.7)
    base = base * (1 + 0.08 * streak + 0.05 * fine)[..., None]
    return base


save('wood', wood(512, 128, 101))


# ---------- running-stitch border images ----------
def stitch_border(thread, seed, S=16):
    """A 3x3 nine-patch (S px slices) with transparent cloth and one running stitch in the middle of each edge band."""
    rng = np.random.default_rng(seed)
    N = 3 * S
    sc = 4  # supersample
    M = N * sc
    y, x = (np.mgrid[0:M, 0:M].astype(float) + 0.5) / sc
    c = S / 2  # the stitch runs along the middle of the band
    rgb = np.zeros((M, M, 3))
    alpha = np.zeros((M, M))
    col = hexrgb(thread)

    def seg(x0, y0, x1, y1, wdt=2.6):
        nonlocal rgb, alpha
        dx, dy = x1 - x0, y1 - y0
        L2 = dx * dx + dy * dy
        t = np.clip(((x - x0) * dx + (y - y0) * dy) / L2, 0, 1)
        px, py = x0 + t * dx, y0 + t * dy
        d = np.hypot(x - px, y - py)
        r = wdt / 2
        inside = d < r
        # shadow below right
        ds = np.hypot(x - px - 0.7, y - py - 0.9)
        sh = np.clip(1 - ds / (r + 1.0), 0, 1) * 0.55
        alpha_s = np.where(inside, 0, sh)
        # thread shading: highlight on the top-left of the cylinder, twist stripes along it
        nx = (x - px) / r
        ny = (y - py) / r
        lit = np.clip(1 - np.hypot(nx + 0.35, ny + 0.45) * 0.8, 0, 1)
        ln = np.sqrt(L2)
        tw = 0.88 + 0.12 * np.cos(2 * np.pi * (t * ln) / 1.6 + (nx - ny) * 2)
        body = col * (0.55 + 0.6 * lit)[..., None] * tw[..., None]
        a_t = np.clip((r - d) * sc / 2, 0, 1)
        rgb = np.where(a_t[..., None] > 0, body * a_t[..., None] + rgb * (1 - a_t[..., None]), rgb)
        alpha = np.maximum(alpha, np.maximum(a_t, alpha_s))

    def hole(px_, py_):
        nonlocal rgb, alpha
        d = np.hypot(x - px_, y - py_)
        a_h = np.clip(1 - d / 1.3, 0, 1) * 0.6
        rgb = np.where((a_h > alpha)[..., None], rgb * 0.3, rgb)
        alpha = np.maximum(alpha, a_h)

    st = 10.0  # stitch length in a 16 px tile, gap 6
    for k in range(3):  # top, bottom bands: tiles at column k
        pass
    # edges: one stitch centred in each edge tile (top, bottom, left, right)
    for (ox, oy, horiz) in [(S, 0, True), (S, 2 * S, True), (0, S, False), (2 * S, S, False)]:
        jit = rng.uniform(-0.4, 0.4)
        if horiz:
            x0, x1 = ox + (S - st) / 2, ox + (S + st) / 2
            yy = oy + c + jit
            hole(x0 - 0.6, yy); hole(x1 + 0.6, yy)
            seg(x0, yy, x1, yy)
        else:
            y0, y1 = oy + (S - st) / 2, oy + (S + st) / 2
            xx = ox + c + jit
            hole(xx, y0 - 0.6); hole(xx, y1 + 0.6)
            seg(xx, y0, xx, y1)
    # corners: an L stitch that turns the corner
    for (cx, cy, sx, sy) in [(c, c, 1, 1), (2 * S + c, c, -1, 1), (c, 2 * S + c, 1, -1), (2 * S + c, 2 * S + c, -1, -1)]:
        hole(cx, cy)
        seg(cx, cy, cx + sx * (S - c - 2), cy)
        seg(cx, cy, cx, cy + sy * (S - c - 2))
    # downsample
    rgb = rgb.reshape(N, sc, N, sc, 3).mean(axis=(1, 3))
    alpha = alpha.reshape(N, sc, N, sc).mean(axis=(1, 3))
    out = np.zeros((N, N, 4))
    a = np.clip(alpha, 1e-4, 1)
    out[..., :3] = np.where(alpha[..., None] > 0, rgb / 1, 0)
    # un-premultiply the thread; the shadow is black
    out[..., :3] = np.clip(out[..., :3], 0, 255)
    out[..., 3] = alpha * 255
    return out


save('st-ochre', stitch_border('#e2a63e', 111), q=95, alpha=True)
save('st-teal', stitch_border('#45c2b1', 112), q=95, alpha=True)
save('st-pale', stitch_border('#a9b4d8', 113), q=95, alpha=True)
