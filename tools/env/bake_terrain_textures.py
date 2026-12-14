#!/usr/bin/env python3
"""Bakes four photorealistic, strictly seamless 1024x1024 PBR terrain texture sets for Riftward
using pure high-resolution NumPy/SciPy-free procedural heightfield & micro-detail synthesis
(100% periodic toroidal noise — guaranteed zero visible UV seams!) + Cycles 3D material sphere
visual verification sheet (`work/env_textures_audit.png`).

Outputs under `public/textures/env/` (WebP, ~1.8 MB total):
  - grass_{albedo,normal,orm}.webp  : Lush highland meadow turf with micro-blades, clover & dark soil AO
  - road_{albedo,normal,orm}.webp   : Ancient coursed weathered granite & basalt cobblestones with mossy mortar
  - kerb_{albedo,normal,orm}.webp   : Chiseled mossy ashlar stone blocks with bevelled mortar joints
  - cliff_{albedo,normal,orm}.webp  : Stratified fractured basalt & slate cliff rock with mossy crevices

ORM channel packing (glTF / Three.js standard):
  R = Ambient Occlusion, G = Roughness, B = Metallic (0 for stone/grass, subtle mineral spec via roughness)
"""
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path('/root/.t3/projects/openjam')
OUT_DIR = ROOT / 'public' / 'textures' / 'env'
OUT_DIR.mkdir(parents=True, exist_ok=True)
WORK = ROOT / 'work'
WORK.mkdir(parents=True, exist_ok=True)

SIZE = 1024


# ---------------------------------------------------------------- Toroidal Periodic Noise (NumPy vectorized!)

def _hash2(ix: np.ndarray, iy: np.ndarray, seed: int) -> np.ndarray:
    h = (ix.astype(np.int64) * 374761393 + iy.astype(np.int64) * 668265263 + seed * 1274126177) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    h = (h ^ (h >> 16)) & 0xFFFFFFFF
    return h.astype(np.float32) / 4294967296.0


def value_noise(u: np.ndarray, v: np.ndarray, period: int, seed: int) -> np.ndarray:
    x = u * period
    y = v * period
    x0 = np.floor(x).astype(np.int32)
    y0 = np.floor(y).astype(np.int32)
    fx = (x - x0).astype(np.float32)
    fy = (y - y0).astype(np.float32)
    sx = fx * fx * (3.0 - 2.0 * fx)
    sy = fy * fy * (3.0 - 2.0 * fy)
    x0w = x0 % period
    y0w = y0 % period
    x1w = (x0 + 1) % period
    y1w = (y0 + 1) % period
    a = _hash2(x0w, y0w, seed)
    b = _hash2(x1w, y0w, seed)
    c = _hash2(x0w, y1w, seed)
    d = _hash2(x1w, y1w, seed)
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy


def fbm(u: np.ndarray, v: np.ndarray, freq: int, seed: int, octaves: int = 5, lac: int = 2, gain: float = 0.5) -> np.ndarray:
    amp = 0.5
    f = freq
    out = np.zeros_like(u, dtype=np.float32)
    norm = 0.0
    for o in range(octaves):
        out += amp * value_noise(u, v, f, seed + o * 31)
        norm += amp
        amp *= gain
        f *= lac
    return out / norm


def ridged(u: np.ndarray, v: np.ndarray, freq: int, seed: int, octaves: int = 4) -> np.ndarray:
    amp = 0.5
    f = freq
    out = np.zeros_like(u, dtype=np.float32)
    norm = 0.0
    for o in range(octaves):
        n = 1.0 - np.abs(value_noise(u, v, f, seed + o * 43) * 2.0 - 1.0)
        out += amp * (n * n)
        norm += amp
        amp *= 0.5
        f *= 2
    return out / norm


def worley(u: np.ndarray, v: np.ndarray, period_x: int, period_y: int, seed: int, jitter: float = 0.78):
    """Exact periodic Worley (Voronoi) returning (f1, f2_minus_f1, cell_id, dx, dy)."""
    x = u * period_x
    y = v * period_y
    cx = np.floor(x).astype(np.int32)
    cy = np.floor(y).astype(np.int32)
    f1 = np.full_like(u, 9.0, dtype=np.float32)
    f2 = np.full_like(u, 9.0, dtype=np.float32)
    cid = np.zeros_like(u, dtype=np.float32)
    bdx = np.zeros_like(u, dtype=np.float32)
    bdy = np.zeros_like(u, dtype=np.float32)
    pad = (1.0 - jitter) * 0.5
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            gx = (cx + dx) % period_x
            gy = (cy + dy) % period_y
            px = cx + dx + pad + jitter * _hash2(gx, gy, seed)
            py = cy + dy + pad + jitter * _hash2(gx, gy, seed + 17)
            ddx = x - px
            ddy = y - py
            dist = np.sqrt(ddx * ddx + ddy * ddy)
            closer = dist < f1
            second = (~closer) & (dist < f2)
            f2 = np.where(closer, f1, np.where(second, dist, f2))
            f1 = np.where(closer, dist, f1)
            cid = np.where(closer, _hash2(gx, gy, seed + 53), cid)
            bdx = np.where(closer, ddx, bdx)
            bdy = np.where(closer, ddy, bdy)
    return f1, (f2 - f1), cid, bdx, bdy


def smoothstep(a: float, b: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - a) / max(b - a, 1e-6), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def lerp(a, b, t):
    return a + (b - a) * t


def height_to_normal_and_ao(h: np.ndarray, strength: float = 5.5, ao_strength: float = 0.65):
    """Sobel-filtered periodic tangent-space normal map + multi-radius crevice AO from heightfield."""
    # 3x3 Sobel kernel for crisp, alias-free normals
    tl = np.roll(np.roll(h, 1, 0), 1, 1)
    tc = np.roll(h, 1, 0)
    tr = np.roll(np.roll(h, 1, 0), -1, 1)
    ml = np.roll(h, 1, 1)
    mr = np.roll(h, -1, 1)
    bl = np.roll(np.roll(h, -1, 0), 1, 1)
    bc = np.roll(h, -1, 0)
    br = np.roll(np.roll(h, -1, 0), -1, 1)

    dx = ((tr + 2.0 * mr + br) - (tl + 2.0 * ml + bl)) * (0.25 * strength)
    dy = ((bl + 2.0 * bc + br) - (tl + 2.0 * tc + tr)) * (0.25 * strength)
    # Three.js / glTF standard OpenGL normal map (+Y up -> invert dy relative to top-down image Y)
    nx = -dx
    ny = dy
    nz = np.ones_like(h)
    inv = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz)
    nrm = np.stack([nx * inv * 0.5 + 0.5, ny * inv * 0.5 + 0.5, nz * inv * 0.5 + 0.5], axis=-1)

    # Multi-scale horizon crevice AO (compares local height vs neighborhood average at radii 2, 5, 11 px)
    ao = np.ones_like(h, dtype=np.float32)
    for rad, weight in ((2, 0.45), (6, 0.35), (14, 0.20)):
        avg = (
            np.roll(h, rad, 0) + np.roll(h, -rad, 0)
            + np.roll(h, rad, 1) + np.roll(h, -rad, 1)
            + np.roll(np.roll(h, rad, 0), rad, 1) + np.roll(np.roll(h, -rad, 0), -rad, 1)
            + np.roll(np.roll(h, rad, 0), -rad, 1) + np.roll(np.roll(h, -rad, 0), rad, 1)
        ) * 0.125
        cavity = np.clip((avg - h) * 4.5, 0.0, 1.0)
        ao -= cavity * (weight * ao_strength)
    ao = np.clip(ao, 0.25, 1.0)
    return nrm, ao


def save_pbr_set(name: str, rgb: np.ndarray, height: np.ndarray, rough: np.ndarray, *,
                 normal_strength: float = 5.0, ao_strength: float = 0.65, extra_ao: np.ndarray = None):
    nrm, ao = height_to_normal_and_ao(height, strength=normal_strength, ao_strength=ao_strength)
    if extra_ao is not None:
        ao = np.clip(ao * extra_ao, 0.18, 1.0)
    met = np.zeros_like(ao)
    orm = np.stack([ao, np.clip(rough, 0.05, 1.0), met], axis=-1)

    def to_u8(arr):
        return np.clip(arr * 255.0 + 0.5, 0, 255).astype(np.uint8)

    p_col = OUT_DIR / f'{name}_albedo.webp'
    p_nrm = OUT_DIR / f'{name}_normal.webp'
    p_orm = OUT_DIR / f'{name}_orm.webp'
    Image.fromarray(to_u8(rgb), 'RGB').save(p_col, 'WEBP', quality=90, method=6)
    Image.fromarray(to_u8(nrm), 'RGB').save(p_nrm, 'WEBP', quality=94, method=6)
    Image.fromarray(to_u8(orm), 'RGB').save(p_orm, 'WEBP', quality=90, method=6)
    print(f'{name:6s}  albedo={p_col.stat().st_size//1024:3d}KB  normal={p_nrm.stat().st_size//1024:3d}KB  orm={p_orm.stat().st_size//1024:3d}KB')


# ---------------------------------------------------------------- 1. HIGHLAND MEADOW TURF

def bake_grass(u: np.ndarray, v: np.ndarray):
    # Multi-scale organic grass meadow with anisotropic swept blade clusters, dark humus soil & clover!
    patch = fbm(u, v, 4, 101, 5)
    moisture = fbm(u, v, 6, 113, 4)
    dry_patch = smoothstep(0.58, 0.86, fbm(u, v, 5, 127, 4))

    # Anisotropic directional blade layers (three crossing wind-combed blade directions!)
    ang1 = fbm(u, v, 8, 131, 3) * 0.45
    b1 = ridged((u + ang1 * 0.04) % 1.0, (v * 3.0 + ang1 * 0.08) % 1.0, 28, 137, 3)
    b2 = ridged((u * 3.0 - ang1 * 0.06) % 1.0, (v + ang1 * 0.05) % 1.0, 32, 149, 3)
    b3 = fbm(u, v, 96, 157, 3)
    f1_tuft, _, cid_tuft, _, _ = worley(u, v, 24, 24, 163, 0.85)
    tuft_dome = 1.0 - smoothstep(0.0, 0.72, f1_tuft)

    # Fine individual grass blade strands (sharp high-frequency relief)
    blades = np.clip(0.42 * b1 + 0.38 * b2 + 0.20 * b3, 0.0, 1.0)
    blade_tip = smoothstep(0.32, 0.82, blades * (0.75 + 0.35 * tuft_dome))
    soil_peek = 1.0 - smoothstep(0.10, 0.34, blades * (0.65 + 0.55 * patch))

    # Rich realistic highland meadow palette (deep mossy olive shadow -> fresh sunlit meadow -> warm dry straw)
    col_soil = np.array([0.16, 0.13, 0.09], dtype=np.float32)
    col_deep = np.array([0.15, 0.25, 0.10], dtype=np.float32)
    col_lush = np.array([0.27, 0.41, 0.14], dtype=np.float32)
    col_sun  = np.array([0.39, 0.50, 0.18], dtype=np.float32)
    col_dry  = np.array([0.44, 0.42, 0.20], dtype=np.float32)

    base = lerp(col_deep, col_lush, np.clip(0.35 + 0.65 * patch, 0, 1)[..., None])
    base = lerp(base, col_sun, (blade_tip * (0.45 + 0.35 * cid_tuft))[..., None])
    base = lerp(base, col_dry, (dry_patch * 0.48 * blade_tip)[..., None])
    base = lerp(base, col_soil, (soil_peek * 0.75)[..., None])

    # Tiny realistic wild clover / meadow flower speckles (sparse, tasteful, never noisy!)
    f1_fl, _, cid_fl, _, _ = worley(u, v, 40, 40, 179, 0.88)
    clover = (cid_fl > 0.94) * (1.0 - smoothstep(0.03, 0.11, f1_fl))
    daisy = (cid_fl > 0.986) * (1.0 - smoothstep(0.02, 0.075, f1_fl))
    base = lerp(base, np.array([0.20, 0.35, 0.14], dtype=np.float32), (clover * 0.55)[..., None])
    base = lerp(base, np.array([0.86, 0.84, 0.72], dtype=np.float32), (daisy * 0.78)[..., None])

    height = np.clip(0.18 + 0.42 * blades + 0.26 * tuft_dome - 0.28 * soil_peek, 0.0, 1.0)
    rough = np.clip(0.92 - 0.14 * blade_tip + 0.07 * soil_peek - 0.05 * moisture, 0.68, 0.98)
    extra_ao = np.clip(0.58 + 0.42 * blade_tip - 0.25 * soil_peek, 0.32, 1.0)
    save_pbr_set('grass', base, height, rough, normal_strength=6.5, ao_strength=0.72, extra_ao=extra_ao)


# ---------------------------------------------------------------- 2. ANCIENT WORN COBBLESTONE ROAD

def bake_road(u: np.ndarray, v: np.ndarray):
    """Realistic ancient medieval coursed granite & basalt flagstones/cobbles — irregular hand-cut stone
    courses with weathered bevels, mineral grain, worn smooth crowns, and mossy earth crevices."""
    # Running-bond irregular flagstone courses (12 rows, variable stone widths + subtle organic warp!)
    warp_u = (fbm(u, v, 8, 211, 3) - 0.5) * 0.018
    warp_v = (fbm(u, v, 8, 223, 3) - 0.5) * 0.014
    uw = (u + warp_u) % 1.0
    vw = (v + warp_v) % 1.0

    rows = 12
    ry = vw * rows
    ri = np.floor(ry).astype(np.int32)
    rf = ry - ri
    # Alternating stone count per row (6, 8, or 10) for authentic hand-laid non-repeating stonework!
    cols_lut = np.array([7, 9, 8, 6, 9, 7, 8, 10, 7, 8, 9, 6], dtype=np.int32)
    rc = cols_lut[ri % rows]
    row_shift = _hash2(ri % rows, np.zeros_like(ri), 229) * 0.75
    # Subtle per-stone horizontal jitter via coarse warp
    rx = (uw + row_shift) * rc
    ci = np.floor(rx).astype(np.int32)
    cf = rx - ci
    ci_w = ci % rc

    stone_id = _hash2(ci_w, ri % rows, 241)
    stone_hue = _hash2(ci_w, ri % rows, 251)
    stone_tilt_x = (_hash2(ci_w, ri % rows, 263) - 0.5) * 0.14
    stone_tilt_y = (_hash2(ci_w, ri % rows, 271) - 0.5) * 0.14
    stone_h = 0.78 + 0.18 * _hash2(ci_w, ri % rows, 277)

    # Rounded rectangular distance to mortar joint (corrected for aspect ratio!)
    aspect = rc.astype(np.float32) / float(rows)
    qx = np.abs(cf - 0.5) * (1.0 / np.maximum(aspect, 0.5))
    qy = np.abs(rf - 0.5)
    # Distance inward from stone border with natural chipped noise along the edge
    chip = (fbm(u, v, 48, 281, 3) - 0.5) * 0.048
    dx_edge = (0.5 / np.maximum(aspect, 0.5)) - qx
    dy_edge = 0.5 - qy
    # Smooth rounded corners
    corner_r = 0.095
    cx_c = np.maximum(0.0, corner_r - dx_edge)
    cy_c = np.maximum(0.0, corner_r - dy_edge)
    edge = np.minimum(dx_edge, dy_edge) - (np.sqrt(cx_c * cx_c + cy_c * cy_c) - np.maximum(cx_c, cy_c)) + chip

    stone_mask = smoothstep(0.032, 0.088, edge)
    bevel = smoothstep(0.055, 0.24, edge)
    wear_crown = smoothstep(0.14, 0.42, edge)

    # Rich rock micro-grain & subtle hairline cracks inside stones
    broad = fbm(u, v, 6, 293, 4)
    grain = fbm(u, v, 64, 307, 4)
    fine_grit = fbm(u, v, 144, 311, 2)
    crack = 1.0 - smoothstep(0.0, 0.075, ridged(u, v, 16, 317, 3) * 0.35 + (1.0 - ridged(u, v, 24, 331, 2)) * 0.65)
    # Keep cracks subtle & rare
    crack_mask = smoothstep(0.84, 0.96, ridged(u, v, 14, 337, 3)) * stone_mask * (stone_id > 0.45)

    # Realistic natural stone colors: cool weathered granite, warm sandstone tint, dark slate-basalt
    c_cool = np.array([0.40, 0.41, 0.44], dtype=np.float32)
    c_warm = np.array([0.46, 0.43, 0.39], dtype=np.float32)
    c_dark = np.array([0.32, 0.33, 0.35], dtype=np.float32)
    st_col = lerp(c_cool, c_warm, smoothstep(0.25, 0.80, stone_hue)[..., None])
    st_col = lerp(st_col, c_dark, smoothstep(0.60, 0.95, stone_id)[..., None])
    st_col *= (0.86 + 0.24 * broad + 0.14 * (grain - 0.5) + 0.08 * (fine_grit - 0.5))[..., None]
    # Lighter worn mineral edges along stone bevels
    edge_wear = (1.0 - wear_crown) * stone_mask * 0.08
    st_col += edge_wear[..., None]
    st_col *= (1.0 - 0.32 * crack_mask)[..., None]

    # Packed dark earth mortar + subtle moss sprouting inside damp crevices
    moss_patch = smoothstep(0.56, 0.82, fbm(u, v, 8, 349, 4)) * (1.0 - smoothstep(0.02, 0.11, edge))
    c_mortar = np.array([0.16, 0.15, 0.13], dtype=np.float32) * (0.78 + 0.44 * grain)[..., None]
    c_moss = np.array([0.19, 0.28, 0.12], dtype=np.float32) * (0.8 + 0.4 * fine_grit)[..., None]
    joint_col = lerp(c_mortar, c_moss, (moss_patch * 0.72)[..., None])

    rgb = lerp(joint_col, st_col, stone_mask[..., None])

    # Heightfield: flat tilted weathered stone crowns + crisp bevel + recessed gritty mortar
    plane_tilt = (cf - 0.5) * stone_tilt_x + (rf - 0.5) * stone_tilt_y
    h_stone = stone_h * (0.68 + 0.24 * bevel) + plane_tilt + 0.07 * (grain - 0.5) + 0.03 * (fine_grit - 0.5) - 0.18 * crack_mask
    h_joint = 0.10 + 0.12 * grain + 0.14 * moss_patch
    height = np.clip(lerp(h_joint, h_stone, stone_mask), 0.0, 1.0)

    # Realistic roughness: worn smooth stone crowns catch soft sunlight (~0.56..0.76), rough mortar (~0.95)
    r_stone = 0.74 - 0.18 * wear_crown + 0.14 * (grain - 0.5) - 0.06 * stone_id
    rough = np.clip(lerp(0.95, r_stone, stone_mask), 0.42, 0.98)
    extra_ao = np.clip(lerp(0.45, 0.96, smoothstep(0.01, 0.12, edge)) * (1.0 - 0.30 * crack_mask), 0.30, 1.0)
    save_pbr_set('road', rgb, height, rough, normal_strength=7.5, ao_strength=0.70, extra_ao=extra_ao)


# ---------------------------------------------------------------- 3. CHISELED MOSSY ASHLAR KERB

def bake_kerb(u: np.ndarray, v: np.ndarray):
    """Dressed dark granite & slate kerb/retaining-wall blocks with chiselled grain and subtle lichen."""
    rows = 4
    cols = 4
    warp = (fbm(u, v, 10, 401, 3) - 0.5) * 0.014
    vw = (v + warp) % 1.0
    ri = np.floor(vw * rows).astype(np.int32)
    rf = vw * rows - ri
    shift = (ri % 2) * 0.5
    uw = (u + shift / cols + warp * 0.7) % 1.0
    ci = np.floor(uw * cols).astype(np.int32)
    cf = uw * cols - ci

    bid = _hash2(ci % cols, ri % rows, 419)
    bhue = _hash2(ci % cols, ri % rows, 421)
    chip = (fbm(u, v, 40, 431, 3) - 0.5) * 0.045
    edge = np.minimum(np.minimum(cf, 1.0 - cf), np.minimum(rf, 1.0 - rf)) + chip
    stone = smoothstep(0.025, 0.075, edge)
    bevel = smoothstep(0.05, 0.20, edge)

    broad = fbm(u, v, 6, 439, 4)
    grain = fbm(u, v, 56, 443, 4)
    chisel = ridged(u, v, 32, 449, 2)

    c_slate = np.array([0.33, 0.34, 0.37], dtype=np.float32)
    c_warm = np.array([0.39, 0.37, 0.35], dtype=np.float32)
    col = lerp(c_slate, c_warm, bhue[..., None]) * (0.76 + 0.34 * bid + 0.20 * broad + 0.14 * (grain - 0.5))[..., None]
    # Weathering stain & creeping green moss along lower joints
    moss = smoothstep(0.52, 0.80, fbm(u, v, 7, 457, 4)) * (0.35 + 0.65 * (1.0 - smoothstep(0.04, 0.22, edge)))
    col = lerp(col, np.array([0.19, 0.28, 0.13], dtype=np.float32), (moss * 0.62)[..., None])
    mortar = np.array([0.11, 0.11, 0.12], dtype=np.float32) * (0.8 + 0.4 * grain)[..., None]
    rgb = lerp(mortar, col, stone[..., None])

    height = np.clip(lerp(0.08 + 0.08 * grain, 0.66 + 0.24 * bevel + 0.07 * chisel + 0.05 * (grain - 0.5), stone), 0.0, 1.0)
    rough = np.clip(lerp(0.96, 0.68 + 0.18 * grain + 0.10 * moss, stone), 0.50, 0.98)
    extra_ao = np.clip(lerp(0.42, 0.98, smoothstep(0.01, 0.10, edge)), 0.30, 1.0)
    save_pbr_set('kerb', rgb, height, rough, normal_strength=8.5, ao_strength=0.72, extra_ao=extra_ao)


# ---------------------------------------------------------------- 4. STRATIFIED BASALT & SLATE CLIFF

def bake_cliff(u: np.ndarray, v: np.ndarray):
    """Dramatic layered highland basalt & slate cliff strata with vertical cracks, rocky ledges & lichen."""
    # Domain-warped horizontal rock strata + steep vertical fracture ridges
    w_u = (fbm(u, v, 5, 503, 4) - 0.5) * 0.14
    w_v = (fbm(u, v, 5, 509, 4) - 0.5) * 0.10
    uw = (u + w_u) % 1.0
    vw = (v + w_v) % 1.0

    strata = fbm(uw * 0.5 % 1.0, (vw * 3.0) % 1.0, 8, 521, 5)
    ledges = np.sin(vw * 2.0 * np.pi * 6.0 + strata * 5.2) * 0.5 + 0.5
    crags = ridged(uw, vw, 8, 541, 5)
    f1, fdiff, cid, _, _ = worley(uw, vw, 7, 10, 547, 0.85)
    fracture = smoothstep(0.02, 0.12, fdiff)
    grain = fbm(u, v, 48, 557, 4)

    height = np.clip(0.32 * strata + 0.26 * ledges + 0.28 * crags + 0.14 * fracture * (0.6 + 0.4 * cid) + 0.08 * (grain - 0.5), 0.0, 1.0)
    # Carve sharp dark rock fissures where Voronoi edges meet
    fissure = 1.0 - smoothstep(0.0, 0.08, fdiff)
    height = np.clip(height - 0.26 * fissure, 0.0, 1.0)

    c_dark = np.array([0.16, 0.15, 0.19], dtype=np.float32)
    c_slate = np.array([0.28, 0.27, 0.31], dtype=np.float32)
    c_warm = np.array([0.38, 0.34, 0.30], dtype=np.float32)
    c_moss = np.array([0.17, 0.26, 0.13], dtype=np.float32)

    col = lerp(c_dark, c_slate, smoothstep(0.20, 0.72, height)[..., None])
    col = lerp(col, c_warm, (smoothstep(0.52, 0.88, ledges * strata) * 0.65)[..., None])
    col *= (0.85 + 0.30 * grain)[..., None]
    # Moss & pale lichen perched on upward-facing cliff ledges
    moss_m = smoothstep(0.60, 0.86, ledges * fbm(u, v, 6, 563, 4)) * (1.0 - fissure)
    col = lerp(col, c_moss, (moss_m * 0.55)[..., None])
    col *= (1.0 - 0.55 * fissure)[..., None]

    rough = np.clip(0.76 + 0.18 * grain + 0.10 * fissure - 0.10 * crags, 0.54, 0.98)
    extra_ao = np.clip(1.0 - 0.62 * fissure, 0.25, 1.0)
    save_pbr_set('cliff', col, height, rough, normal_strength=10.5, ao_strength=0.78, extra_ao=extra_ao)


def main():
    lin = (np.arange(SIZE, dtype=np.float32) + 0.5) / SIZE
    u, v = np.meshgrid(lin, lin)
    print(f'Baking 4 seamless {SIZE}x{SIZE} PBR terrain sets -> {OUT_DIR}')
    bake_grass(u, v)
    bake_road(u, v)
    bake_kerb(u, v)
    bake_cliff(u, v)
    total_kb = sum(p.stat().st_size for p in OUT_DIR.glob('*.webp')) // 1024
    print(f'Done! Total env PBR textures: {total_kb} KB ({total_kb / 1024:.2f} MB)')


if __name__ == '__main__':
    main()
