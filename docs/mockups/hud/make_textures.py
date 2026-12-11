#!/usr/bin/env python3
"""
Bakes the materials of the HUD mockups: parchment, walnut planks, slate and
metal trim. Everything is procedural (numpy noise, height fields lit from the
top left), so the HUD ships no painted art it does not own.

Each material is a nine-slice skin for CSS `border-image ... fill round`: the
corners are unique, the edges and the middle tile. A skin of size S with
border B therefore holds one texture that repeats every P = S - 2B pixels.

Run: python3 docs/mockups/hud/make_textures.py   (needs numpy and Pillow)
"""
import os
import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tex')
os.makedirs(OUT, exist_ok=True)


# ---------- noise ----------
def lattice(P, gy, gx, seed):
    """Smooth noise in 0..1, P x P, that tiles: a random gy x gx lattice, bicubic upsampled."""
    # The lattice must divide the period: take the nearest count that does.
    divisors = [n for n in range(1, P + 1) if P % n == 0]
    gy = min(divisors, key=lambda n: abs(np.log(n / gy)))
    gx = min(divisors, key=lambda n: abs(np.log(n / gx)))
    r = np.random.default_rng(seed).random((gy, gx), dtype=np.float32)
    pad = 2
    rp = np.pad(r, pad, mode='wrap')
    sy, sx = P // gy, P // gx
    im = Image.fromarray(rp).resize(((gx + 2 * pad) * sx, (gy + 2 * pad) * sy), Image.BICUBIC)
    return np.clip(np.asarray(im)[pad * sy:pad * sy + P, pad * sx:pad * sx + P], 0, 1)


def fbm(P, grids, seed):
    total = sum(a for _, _, a in grids)
    return sum(a * lattice(P, gy, gx, seed + 13 * i) for i, (gy, gx, a) in enumerate(grids)) / total


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    t = np.asarray(t, dtype=np.float32)
    if t.ndim == 2 and np.ndim(a) + np.ndim(b) > 0 and (np.ndim(a) == 1 or np.ndim(b) == 1 or np.ndim(a) == 3 or np.ndim(b) == 3):
        t = t[..., None]
    return a + (np.asarray(b, dtype=np.float32) - a) * t


def extend(tex, S, B):
    """Lays a texture of period P = S - 2B over an S x S skin so that the middle starts at (B, B)."""
    reps = (2, 2) + ((1,) if tex.ndim == 3 else ())
    return np.roll(np.tile(tex, reps), (B, B), axis=(0, 1))[:S, :S]


# ---------- shapes and light ----------
def grid(S):
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    return yy + 0.5, xx + 0.5


def inside(S, radius):
    """Distance in pixels from the skin's rounded outline, positive inwards."""
    yy, xx = grid(S)
    qx = np.abs(xx - S / 2) - (S / 2 - radius)
    qy = np.abs(yy - S / 2) - (S / 2 - radius)
    return -(np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - radius)


LIGHT = np.array([-0.45, -0.65, 0.61], dtype=np.float32)
LIGHT /= np.linalg.norm(LIGHT)
HALF = LIGHT + np.array([0, 0, 1], dtype=np.float32)
HALF /= np.linalg.norm(HALF)


def normals(height, k):
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * k
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * k
    n = np.stack([-dx, -dy, np.ones_like(height)], -1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True)


def light(height, k, shininess=None):
    """Diffuse light relative to a flat surface (1 = flat), and a specular term if asked."""
    n = normals(height, k)
    diffuse = np.clip(n @ LIGHT, 0, None) / LIGHT[2]
    if shininess is None:
        return diffuse
    return diffuse, np.clip(n @ HALF, 0, 1) ** shininess


def blur(a, sigma):
    """Gaussian blur of a float field (Pillow cannot blur float images)."""
    reach = max(1, int(sigma * 3 + 0.5))
    kernel = np.exp(-0.5 * (np.arange(-reach, reach + 1) / sigma) ** 2).astype(np.float32)
    kernel /= kernel.sum()
    out = a.astype(np.float32)
    for axis in (0, 1):
        padded = np.pad(out, [(reach, reach) if i == axis else (0, 0) for i in (0, 1)], mode='edge')
        out = sum(k * np.take(padded, np.arange(i, i + a.shape[axis]), axis=axis) for i, k in enumerate(kernel))
    return out


def save(name, rgb, alpha):
    rgba = np.dstack([np.clip(rgb, 0, 1), np.clip(alpha, 0, 1)])
    Image.fromarray((rgba * 255 + 0.5).astype(np.uint8), 'RGBA').save(os.path.join(OUT, name + '.webp'), quality=92, method=6)


# ---------- parchment ----------
def parchment(S=512, B=64, seed=11):
    P = S - 2 * B
    blot = fbm(P, [(3, 3, 1), (6, 6, 0.6), (12, 12, 0.35)], seed)
    mott = fbm(P, [(24, 24, 1), (48, 48, 0.6), (96, 96, 0.4)], seed + 1)
    fibre = np.maximum(lattice(P, 192, 12, seed + 2), lattice(P, 12, 192, seed + 3))
    grain = lattice(P, P, P, seed + 4)
    stain = fbm(P, [(4, 4, 1), (8, 8, 0.5), (16, 16, 0.25)], seed + 5)
    col = np.array([0.905, 0.825, 0.645], dtype=np.float32) * (0.9 + 0.2 * blot)[..., None]
    col = col * (0.965 + 0.07 * mott)[..., None] * (0.985 + 0.03 * grain)[..., None]
    # Fibres, tea stains with a darker rim, and specks.
    col = col * (1 - 0.07 * smoothstep(0.72, 0.9, fibre))[..., None]
    col = mix(col, col * np.array([0.9, 0.82, 0.66], dtype=np.float32), 0.75 * smoothstep(0.6, 0.68, stain))
    col = col * (1 - 0.08 * smoothstep(0.03, 0.0, np.abs(stain - 0.61)))[..., None]
    col = col * (1 - 0.35 * (grain > 0.992))[..., None]
    # Ripples: the sheet does not lie flat, and it was folded once each way.
    yy, xx = grid(P)
    fold = 0.05 * np.abs(((yy / P + 0.63) % 1) - 0.5) * 2 + 0.035 * np.abs(((xx / P + 0.38) % 1) - 0.5) * 2
    height = blot * 1.0 + 0.2 * mott + fold * 6
    col = extend(col, S, B) * (0.5 + 0.5 * light(extend(height, S, B), 7.0))[..., None]
    # Torn, scorched edge.
    deckle = extend(fbm(P, [(16, 16, 1), (48, 48, 0.6), (96, 96, 0.35)], seed + 6), S, B)
    d = inside(S, 20) + (deckle - 0.5) * 10 - 8
    burn = np.exp(-np.clip(d, 0, None) / 12)
    col = mix(col, np.array([0.45, 0.27, 0.11], dtype=np.float32), 0.72 * burn)
    col = mix(col, np.array([0.2, 0.11, 0.05], dtype=np.float32), 0.7 * smoothstep(2.2, 0.2, d))
    sheet = smoothstep(-0.7, 0.7, d)
    # A tight shadow on whatever the sheet lies on.
    shadow = 0.5 * smoothstep(-7, 0.5, d)
    alpha = sheet + (1 - sheet) * shadow
    save('parchment', col * (sheet / np.maximum(alpha, 1e-4))[..., None], alpha)


# ---------- walnut planks ----------
def planks(P, seed, plank=48):
    rng = np.random.default_rng(seed)
    count = P // plank
    streak = fbm(P, [(96, 2, 1), (192, 4, 0.7), (P, 8, 0.45)], seed + 1)
    wave = fbm(P, [(8, 2, 1), (16, 4, 0.5)], seed + 2)
    pore = lattice(P, P, P // 4, seed + 3)
    yy, _ = grid(P)
    local = (yy % plank) / plank
    col = np.zeros((P, P, 3), dtype=np.float32)
    height = np.zeros((P, P), dtype=np.float32)
    dark = np.array([0.15, 0.085, 0.05], dtype=np.float32)
    lightc = np.array([0.47, 0.29, 0.155], dtype=np.float32)
    for p in range(count):
        rows = slice(p * plank, (p + 1) * plank)
        shift = int(rng.integers(0, P))
        s = np.roll(streak[rows], shift, axis=1)
        w = np.roll(wave[rows], shift, axis=1)
        rings = 0.5 + 0.5 * np.sin(2 * np.pi * (local[rows] * (1.4 + rng.random()) + w * 3.2 + rng.random()))
        g = np.clip(0.5 * s + 0.5 * rings ** 1.6 - 0.12 * (np.roll(pore[rows], shift, axis=1) > 0.86), 0, 1)
        tone = 0.78 + 0.34 * rng.random()
        warm = np.array([1.0 + 0.06 * rng.random(), 1.0, 1.0 - 0.08 * rng.random()], dtype=np.float32)
        col[rows] = mix(dark, lightc, g) * tone * warm
        edge = np.minimum(local[rows], 1 - local[rows]) * plank
        height[rows] = smoothstep(0, 3.2, edge) + 0.1 * s
        col[rows] *= (0.55 + 0.45 * smoothstep(0, 1.6, edge))[..., None]
    return col, height


def wood(S=512, B=64, seed=31):
    P = S - 2 * B
    col, height = planks(P, seed)
    col = extend(col, S, B)
    d = inside(S, 10)
    diffuse, spec = light(extend(height, S, B) + smoothstep(0, 5, d), 2.6, 18)
    col = col * (0.42 + 0.58 * diffuse)[..., None] + 0.05 * spec[..., None]
    # The panel darkens towards its rim, where the trim will sit.
    col = col * (0.72 + 0.28 * smoothstep(8, 46, d))[..., None]
    save('wood', col, smoothstep(0.3, 1.6, d))


# ---------- slate ----------
def slate(S=512, B=64, seed=51):
    P = S - 2 * B
    broad = fbm(P, [(3, 3, 1), (6, 6, 0.6), (12, 12, 0.4)], seed)
    fine = fbm(P, [(48, 48, 1), (96, 96, 0.7), (192, 192, 0.5)], seed + 1)
    vein = 1 - np.abs(2 * fbm(P, [(4, 4, 1), (8, 8, 0.5), (16, 16, 0.25)], seed + 2) - 1)
    # Hairline cracks, broken up so they do not close into loops.
    crack = smoothstep(0.975, 0.997, vein) * smoothstep(0.5, 0.62, lattice(P, 6, 6, seed + 4))
    layers = fbm(P, [(64, 4, 1), (128, 8, 0.6)], seed + 3)
    col = np.array([0.2, 0.215, 0.27], dtype=np.float32) * (0.72 + 0.5 * broad)[..., None]
    col = col * (0.88 + 0.24 * fine)[..., None] * (0.94 + 0.12 * layers)[..., None]
    col = mix(col, np.array([0.33, 0.3, 0.27], dtype=np.float32), 0.25 * smoothstep(0.55, 0.8, broad))
    height = 0.7 * broad + 0.35 * fine + 0.25 * layers - 0.5 * crack
    d = inside(S, 9)
    diffuse, spec = light(extend(height, S, B) + 2.2 * smoothstep(0, 7, d), 3.2, 14)
    col = extend(col, S, B) * (0.38 + 0.62 * diffuse)[..., None] + 0.06 * spec[..., None]
    col = col * (0.8 + 0.2 * smoothstep(6, 40, d))[..., None]
    save('slate', col, smoothstep(0.3, 1.6, d))


# ---------- stitched leather ----------
def leather(name='leather', S=512, B=64, tint=(0.36, 0.17, 0.09), seed=131):
    P = S - 2 * B
    broad = fbm(P, [(3, 3, 1), (6, 6, 0.6), (12, 12, 0.4)], seed)
    a = fbm(P, [(64, 64, 1), (128, 128, 0.6)], seed + 1)
    b = fbm(P, [(96, 96, 1), (192, 192, 0.5)], seed + 2)
    # Pebble grain: small cushions with creases between them.
    pebble = smoothstep(0.3, 0.7, a) * 0.65 + 0.35 * b
    crease = 1 - np.abs(2 * fbm(P, [(8, 8, 1), (16, 16, 0.5), (32, 32, 0.3)], seed + 3) - 1)
    crease = smoothstep(0.95, 0.995, crease) * smoothstep(0.45, 0.6, lattice(P, 6, 6, seed + 4))
    col = np.array(tint, dtype=np.float32) * (0.62 + 0.6 * broad)[..., None] * (0.78 + 0.4 * pebble)[..., None]
    # Wear: the hide is paler where hands have rubbed it.
    col = mix(col, np.array([0.55, 0.34, 0.2], dtype=np.float32), 0.3 * smoothstep(0.6, 0.85, broad))
    height = 0.55 * pebble + 0.5 * broad - 0.6 * crease
    d = inside(S, 12)
    yy, xx = grid(S)
    along = np.where(np.minimum(yy, S - yy) < np.minimum(xx, S - xx), xx, yy)
    seam = np.exp(-((d - 15) / 2.2) ** 2)
    dash = smoothstep(0.0, 1.2, 4.5 - np.abs(((along - B) % 16) - 8))
    thread = np.exp(-((d - 15) / 1.5) ** 2) * dash
    h = extend(height, S, B) + 2.6 * smoothstep(0, 9, d) - 1.1 * seam + 1.6 * thread
    diffuse, spec = light(h, 2.4, 9)
    col = extend(col, S, B) * (1 - 0.45 * seam)[..., None]
    col = mix(col, np.array([0.8, 0.66, 0.42], dtype=np.float32), np.clip(thread, 0, 1))
    col = col * (0.4 + 0.6 * diffuse)[..., None] + 0.07 * spec[..., None]
    col = col * (0.74 + 0.26 * smoothstep(4, 34, d))[..., None]
    save(name, col, smoothstep(0.3, 1.6, d))


# ---------- metal trim ----------
METALS = {
    'bronze': ([0.6, 0.43, 0.2], [0.12, 0.07, 0.03], [1.0, 0.88, 0.62]),
    'gold': ([0.88, 0.67, 0.25], [0.28, 0.15, 0.04], [1.0, 0.95, 0.72]),
    'silver': ([0.7, 0.73, 0.78], [0.16, 0.18, 0.23], [1.0, 1.0, 1.0]),
    'jade': ([0.3, 0.68, 0.46], [0.05, 0.17, 0.12], [0.85, 1.0, 0.9]),
    'sapphire': ([0.3, 0.5, 0.88], [0.05, 0.1, 0.27], [0.85, 0.93, 1.0]),
    'amethyst': ([0.62, 0.38, 0.88], [0.15, 0.07, 0.27], [0.95, 0.88, 1.0]),
}
GEMS = {'ruby': [0.8, 0.07, 0.13], 'sapphire': [0.1, 0.3, 0.9], 'emerald': [0.05, 0.6, 0.3], 'topaz': [0.95, 0.6, 0.08]}


def trim(name, S=512, B=64, metal='bronze', gem='ruby', bar=(3.0, 15.0), bead=19.5, rivets=96, plate=40.0, radius=12, seed=71):
    """A metal frame with a transparent middle: a rounded bar, a thin inner bead, rivets and corner plates."""
    P = S - 2 * B
    yy, xx = grid(S)
    d = inside(S, radius)
    xc = np.minimum(xx, S - xx)
    yc = np.minimum(yy, S - yy)
    mid = (bar[0] + bar[1]) / 2
    half = (bar[1] - bar[0]) / 2
    t = (d - mid) / half
    height = np.where(np.abs(t) < 1, np.sqrt(np.clip(1 - t * t, 0, 1)) ** 0.8, 0).astype(np.float32)
    height -= 0.22 * np.exp(-(t / 0.2) ** 2) * (np.abs(t) < 1)
    mask = (np.abs(t) < 1).astype(np.float32)
    if bead:
        tb = (d - bead) / 2.0
        height = np.maximum(height, np.where(np.abs(tb) < 1, 0.5 * np.sqrt(np.clip(1 - tb * tb, 0, 1)), 0))
        mask = np.maximum(mask, (np.abs(tb) < 1).astype(np.float32))
    if rivets:
        # Along the straight edges only, repeating with the skin's period.
        along_x = ((xx - B) % rivets) - rivets / 2
        along_y = ((yy - B) % rivets) - rivets / 2
        r = 3.6
        for rho in (np.hypot(along_x, yc - mid), np.hypot(along_y, xc - mid)):
            dome = np.where(rho < r, 0.75 + 0.75 * np.sqrt(np.clip(1 - (rho / r) ** 2, 0, 1)), 0)
            height = np.maximum(height, dome)
    gem_mask = np.zeros_like(height)
    if plate:
        e = np.minimum(np.minimum(d - 2, plate - xc), np.minimum(plate - yc, (plate * 1.62 - xc - yc) / 1.414))
        body = 0.85 * smoothstep(0, 3.2, e)
        cx = cy = plate * 0.47
        rho = np.hypot(xc - cx, yc - cy)
        body -= 0.25 * np.exp(-((rho - 13.5) / 1.3) ** 2) * (e > 3)
        body = np.maximum(body, np.where(rho < 9.5, 0.85 + 0.8 * np.sqrt(np.clip(1 - (rho / 9.5) ** 2, 0, 1)), 0) * (e > 0))
        height = np.where(e > 0, np.maximum(body, 0), height)
        mask = np.maximum(mask, (e > 0).astype(np.float32))
        gem_mask = smoothstep(5.6, 4.8, rho)
    base, dark, glint = (np.array(c, dtype=np.float32) for c in METALS[metal])
    scratch = extend(fbm(P, [(P, 16, 1), (16, P, 1), (96, 96, 0.8)], seed), S, B)
    diffuse, spec = light(height, 2.4, 26)
    occlusion = smoothstep(0.03, 0.55, blur(height, 1.2))
    col = mix(dark, base, occlusion) * (0.9 + 0.2 * scratch)[..., None]
    col = col * (0.2 + 0.8 * diffuse)[..., None] + glint * (0.8 * spec)[..., None]
    if plate:
        # The stone: deep colour, a hard glint top left, light gathering bottom right.
        g = np.array(GEMS[gem], dtype=np.float32)
        cx = cy = plate * 0.47
        gx, gy = (xc - cx) / 5.2, (yc - cy) / 5.2
        # Mirror back to screen directions so every corner is lit from the top left.
        sx = np.where(xx < S / 2, gx, -gx)
        sy = np.where(yy < S / 2, gy, -gy)
        inner = np.clip(0.35 + 0.9 * (sx + sy) * 0.5, 0.1, 1.3)
        stone = g * inner[..., None] + 0.95 * np.exp(-(((sx + 0.42) ** 2 + (sy + 0.45) ** 2) / 0.07))[..., None]
        col = mix(col, stone, gem_mask)
    alpha = np.clip(blur(mask, 0.55) * 1.25 - 0.12, 0, 1)
    # The trim throws a shadow on the panel under it.
    shadow = np.roll(blur(mask, 3.2), (4, 3), axis=(0, 1)) * 0.6 * (1 - alpha)
    out_alpha = alpha + (1 - alpha) * shadow
    save(name, col * (alpha / np.maximum(out_alpha, 1e-4))[..., None], out_alpha)


# ---------- small parts ----------
def socket(name='socket', S=96, B=24, metal='bronze', seed=91):
    """A recessed dark square with a thin metal rim: item slots, portrait wells, talent sockets."""
    P = S - 2 * B
    d = inside(S, 7)
    fine = extend(fbm(P, [(24, 24, 1), (48, 48, 0.7)], seed), S, B)
    well = np.array([0.075, 0.07, 0.085], dtype=np.float32) * (0.75 + 0.5 * fine)[..., None]
    # The well is deepest right under its top and left walls.
    yy, xx = grid(S)
    well = well * (0.35 + 0.65 * smoothstep(3, 16, np.minimum(xx, yy)))[..., None] + 0.035 * smoothstep(14, 4, np.minimum(S - xx, S - yy))[..., None]
    t = (d - 3.2) / 2.6
    rim_h = np.where(np.abs(t) < 1, np.sqrt(np.clip(1 - t * t, 0, 1)), 0).astype(np.float32)
    base, dark, glint = (np.array(c, dtype=np.float32) for c in METALS[metal])
    diffuse, spec = light(rim_h, 2.2, 22)
    rim = mix(dark, base, smoothstep(0.05, 0.6, rim_h)) * (0.35 + 0.65 * diffuse)[..., None] + glint * (0.7 * spec)[..., None]
    rim_mask = smoothstep(0.02, 0.25, rim_h)
    save(name, mix(well, rim, rim_mask), smoothstep(0.2, 1.3, d))


def button(name, S=64, B=12, tint=(0.5, 0.31, 0.13), metal='bronze', seed=101):
    """A raised plate with a metal rim, for buttons. `tint` is the face colour."""
    P = S - 2 * B
    d = inside(S, 7)
    streak = extend(fbm(P, [(40, 4, 1), (40, 8, 0.6), (40, 40, 0.5)], seed), S, B)
    face_h = smoothstep(5.5, 10.5, d) * 0.9 + 0.06 * streak
    diffuse, spec = light(face_h, 2.0, 16)
    face = np.array(tint, dtype=np.float32) * (0.8 + 0.4 * streak)[..., None] * (0.45 + 0.55 * diffuse)[..., None] + 0.08 * spec[..., None]
    yy, _ = grid(S)
    face = face * (1.12 - 0.3 * (yy / S))[..., None]
    t = (d - 3.3) / 2.7
    rim_h = np.where(np.abs(t) < 1, np.sqrt(np.clip(1 - t * t, 0, 1)), 0).astype(np.float32)
    base, dark, glint = (np.array(c, dtype=np.float32) for c in METALS[metal])
    rd, rs = light(rim_h, 2.2, 22)
    rim = mix(dark, base, smoothstep(0.05, 0.6, rim_h)) * (0.35 + 0.65 * rd)[..., None] + glint * (0.7 * rs)[..., None]
    save(name, mix(face, rim, smoothstep(0.02, 0.25, rim_h)), smoothstep(0.2, 1.3, d))


def ring(name, S=128, metal='bronze', seed=111):
    """A round metal frame with a transparent middle, for medallion portraits. Drawn at any size."""
    yy, xx = grid(S)
    rho = np.hypot(xx - S / 2, yy - S / 2)
    t = (rho - (S / 2 - 9)) / 7.0
    height = np.where(np.abs(t) < 1, np.sqrt(np.clip(1 - t * t, 0, 1)) ** 0.8, 0).astype(np.float32)
    height -= 0.2 * np.exp(-(t / 0.2) ** 2) * (np.abs(t) < 1)
    ang = np.arctan2(yy - S / 2, xx - S / 2)
    studs = np.zeros_like(height)
    for k in range(8):
        a = k * np.pi / 4 + np.pi / 8
        r = np.hypot(xx - (S / 2 + np.cos(a) * (S / 2 - 9)), yy - (S / 2 + np.sin(a) * (S / 2 - 9)))
        studs = np.maximum(studs, np.where(r < 3.4, 0.8 + 0.7 * np.sqrt(np.clip(1 - (r / 3.4) ** 2, 0, 1)), 0))
    height = np.maximum(height, studs)
    base, dark, glint = (np.array(c, dtype=np.float32) for c in METALS[metal])
    diffuse, spec = light(height, 2.4, 26)
    col = mix(dark, base, smoothstep(0.03, 0.55, blur(height, 1.0))) * (0.2 + 0.8 * diffuse)[..., None] + glint * (0.8 * spec)[..., None]
    mask = (height > 0.02).astype(np.float32)
    alpha = np.clip(blur(mask, 0.55) * 1.25 - 0.12, 0, 1)
    # Inner shadow on the picture, cast by the frame.
    shadow = 0.55 * smoothstep(S / 2 - 30, S / 2 - 14, rho) * (rho < S / 2 - 9) * (1 - alpha)
    out_alpha = alpha + (1 - alpha) * shadow
    save(name, col * (alpha / np.maximum(out_alpha, 1e-4))[..., None], out_alpha)


def disc(name, S=96, kind='seal', seed=121):
    """A wax seal or a gold coin: a domed disc with an embossed mark."""
    yy, xx = grid(S)
    wobble = lattice(S, 8, 8, seed)
    ang = np.arctan2(yy - S / 2, xx - S / 2)
    rho = np.hypot(xx - S / 2, yy - S / 2)
    if kind == 'seal':
        edge = S / 2 - 7 + 3.5 * np.sin(ang * 5 + 1.3) * (0.4 + wobble) + 2 * np.sin(ang * 11)
        dome = np.sqrt(np.clip(1 - (rho / (edge + 6)) ** 2, 0, 1)) * 0.7
        emboss = 0.35 * smoothstep(1.6, 0.4, np.abs(rho - edge * 0.62)) - 0.3 * smoothstep(edge * 0.5, edge * 0.42, rho)
        star = np.abs(np.cos(ang * 2.5)) * edge * 0.2 + edge * 0.16
        emboss += 0.5 * smoothstep(star, star - 3, rho)
        height = dome + emboss * (rho < edge - 4) + 0.5 * smoothstep(edge - 6, edge - 1, rho) * (rho < edge)
        base, dark, glint, shine = [0.62, 0.07, 0.08], [0.22, 0.02, 0.03], [1.0, 0.75, 0.7], 34
    else:
        edge = np.full_like(rho, S / 2 - 5)
        rim = 0.55 * smoothstep(edge - 9, edge - 6, rho)
        diamond = np.abs(xx - S / 2) * 0.8 + np.abs(yy - S / 2)
        height = 0.3 + rim + 0.5 * smoothstep(17, 14, diamond) - 0.25 * smoothstep(9, 7, diamond)
        base, dark, glint, shine = [0.95, 0.72, 0.2], [0.42, 0.22, 0.03], [1.0, 0.97, 0.75], 30
    diffuse, spec = light(height * (rho < edge), 3.0, shine)
    base, dark, glint = (np.array(c, dtype=np.float32) for c in (base, dark, glint))
    col = mix(dark, base, 0.25 + 0.75 * np.clip(diffuse, 0, 1.2) / 1.2) * (0.92 + 0.16 * wobble)[..., None] + glint * (0.75 * spec)[..., None]
    alpha = smoothstep(0.8, -0.8, rho - edge)
    shadow = 0.5 * np.roll(blur(alpha, 2.5), (3, 2), axis=(0, 1)) * (1 - alpha)
    out_alpha = alpha + (1 - alpha) * shadow
    save(name, col * (alpha / np.maximum(out_alpha, 1e-4))[..., None], out_alpha)


if __name__ == '__main__':
    ring('ring-bronze')
    ring('ring-gold', metal='gold')
    disc('seal')
    disc('coin', S=64, kind='coin')
    parchment()
    wood()
    slate()
    leather()
    trim('trim-bronze')
    trim('trim-gold', metal='gold', gem='sapphire')
    for metal, gem in (('silver', 'sapphire'), ('jade', 'emerald'), ('sapphire', 'sapphire'), ('amethyst', 'ruby'), ('gold', 'ruby')):
        trim('card-' + metal, S=256, B=40, metal=metal, gem=gem, bar=(2.0, 12.0), bead=15.5, rivets=0, plate=30.0, radius=10)
    trim('thin-bronze', S=192, B=24, bar=(1.5, 8.5), bead=0, rivets=0, plate=0, radius=7)
    trim('thin-gold', S=192, B=24, metal='gold', bar=(1.5, 8.5), bead=0, rivets=0, plate=0, radius=7)
    socket()
    button('button-wood')
    button('button-green', tint=(0.2, 0.42, 0.16), metal='gold')
    button('button-red', tint=(0.5, 0.13, 0.1))
    for f in sorted(os.listdir(OUT)):
        if f.endswith('.webp'):
            print(f, os.path.getsize(os.path.join(OUT, f)))
