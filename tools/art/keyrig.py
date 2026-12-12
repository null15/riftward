#!/usr/bin/env python3
"""Builds the two animation rig textures for the title's key art (key.webp), read by `AnimatedKeyArt.tsx`.

Usage: python3 tools/art/keyrig.py   (rerun whenever key.webp changes; writes src/ui/hud/tex/key-*.png)

The two textures:

  1. key-rig.png   (320x180 RGBA):
       R: Wind/cloth/hair sway amplitude (ponytail, tassel, outer bangs, crimson ribbons, sleeves, hakama).
       G: Rift plasma & aura turbulence weight (strictly 0 on Kaede's face/body/hands).
       B: 2.5D depth mask (0 = distant storm & rift, 1 = Kaede foreground figure).
       A: Flow zone ID (~64 ponytail, ~128 tassel, ~192 ribbons/sleeves, ~240 rift surge).

  2. key-blink.png (440x80 RGBA, covers orig 2560x1440 rect x=1655..1875, y=272..352):
       Left half  (x 0..220):   RGB = diffused seamless eyelid skin, A = eye mask (hair/brows protected).
       Right half (x 220..440): RGB = final closed eyelid with tapered anime lashes, A = vertical wipe t (0..1).

Dev time only. Needs Pillow and NumPy.
"""
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'src' / 'ui' / 'hud' / 'art' / 'key.webp'
OUT = ROOT / 'src' / 'ui' / 'hud' / 'tex'

RIG_W, RIG_H = 320, 180
EX0, EY0, EX1, EY1 = 1655, 272, 1875, 352


def gblur(img: np.ndarray, sigma: float) -> np.ndarray:
    r = max(1, int(math.ceil(sigma * 3)))
    x = np.arange(-r, r + 1, dtype=np.float32)
    k = np.exp(-0.5 * (x / sigma) ** 2)
    k /= k.sum()
    pad = np.pad(img, ((0, 0), (r, r)) if img.ndim == 2 else ((0, 0), (r, r), (0, 0)), mode='edge')
    out = sum(k[i] * pad[:, i:i + img.shape[1]] for i in range(len(k)))
    pad2 = np.pad(out, ((r, r), (0, 0)) if img.ndim == 2 else ((r, r), (0, 0), (0, 0)), mode='edge')
    return sum(k[i] * pad2[i:i + img.shape[0], :] for i in range(len(k)))


def poly_mask(size: tuple[int, int], pts_pct: list[tuple[float, float]], blur: float = 0.0) -> np.ndarray:
    w, h = size
    img = Image.new('L', (w, h), 0)
    ImageDraw.Draw(img).polygon([(x * w, y * h) for x, y in pts_pct], fill=255)
    if blur > 0:
        img = img.filter(ImageFilter.GaussianBlur(blur))
    return np.asarray(img, dtype=np.float32) / 255.0


def radial_ramp(w: int, h: int, cx: float, cy: float, r0: float, r1: float) -> np.ndarray:
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    dx = (xx / w - cx) * (w / h)
    dy = (yy / h - cy)
    dist = np.sqrt(dx * dx + dy * dy)
    t = np.clip((dist - r0) / max(1e-5, r1 - r0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def quad_bez(p0, p1, p2, n=48):
    t = np.linspace(0.0, 1.0, n)[:, None]
    u = 1.0 - t
    return u * u * np.array(p0) + 2 * u * t * np.array(p1) + t * t * np.array(p2)


def build_rig(src_im: Image.Image) -> None:
    small = src_im.resize((RIG_W, RIG_H), Image.LANCZOS)
    rgb = np.asarray(small, dtype=np.float32) / 255.0
    r_px, g_px, b_px = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]

    magenta_chroma = np.clip((r_px * 0.75 + b_px * 0.55) - g_px * 1.15, 0.0, 1.0)
    lum = 0.299 * r_px + 0.587 * g_px + 0.114 * b_px
    plasma_score = np.clip(magenta_chroma * 2.2 + np.clip(lum - 0.78, 0.0, 1.0) * 1.8, 0.0, 1.0)

    kaede_core = poly_mask((RIG_W, RIG_H), [
        (0.675, 0.000), (0.725, 0.000), (0.765, 0.030), (0.790, 0.070),
        (0.840, 0.085), (0.945, 0.055), (1.000, 0.080), (1.000, 0.355),
        (0.920, 0.420), (0.835, 0.390), (0.805, 0.365), (0.818, 0.435),
        (0.890, 0.545), (0.865, 0.605), (0.835, 0.655), (0.810, 0.745),
        (0.790, 0.805), (0.840, 0.905), (0.865, 1.000), (0.455, 1.000),
        (0.495, 0.890), (0.530, 0.810), (0.410, 0.900), (0.315, 0.955),
        (0.325, 0.845), (0.355, 0.760), (0.460, 0.755), (0.545, 0.720),
        (0.560, 0.675), (0.505, 0.640), (0.445, 0.610), (0.455, 0.530),
        (0.515, 0.465), (0.575, 0.425), (0.615, 0.365), (0.625, 0.310),
        (0.595, 0.250), (0.605, 0.145), (0.640, 0.065),
    ], blur=1.8)

    rigid_body = poly_mask((RIG_W, RIG_H), [
        (0.640, 0.085), (0.745, 0.085), (0.760, 0.210), (0.755, 0.305),
        (0.800, 0.355), (0.822, 0.465), (0.842, 0.585), (0.825, 0.675),
        (0.765, 0.790), (0.825, 0.955), (0.795, 0.995), (0.700, 0.860),
        (0.585, 0.755), (0.540, 0.660), (0.485, 0.590), (0.505, 0.520),
        (0.580, 0.450), (0.615, 0.360), (0.630, 0.240),
    ], blur=2.8)

    face_lock = poly_mask((RIG_W, RIG_H), [
        (0.630, 0.030), (0.755, 0.030), (0.762, 0.275), (0.735, 0.340),
        (0.655, 0.335), (0.625, 0.250),
    ], blur=2.2)

    ponytail_poly = poly_mask((RIG_W, RIG_H), [
        (0.735, 0.000), (1.000, 0.000), (1.000, 0.445),
        (0.890, 0.445), (0.815, 0.365), (0.765, 0.240), (0.745, 0.130),
    ], blur=3.2)
    w_ponytail = ponytail_poly * radial_ramp(RIG_W, RIG_H, 0.725, 0.075, 0.07, 0.42) * (1.0 - face_lock)

    tassel_poly = poly_mask((RIG_W, RIG_H), [
        (0.752, 0.062), (0.796, 0.062), (0.805, 0.205), (0.760, 0.205),
    ], blur=1.5)
    w_tassel = tassel_poly * radial_ramp(RIG_W, RIG_H, 0.768, 0.045, 0.02, 0.16) * 0.72

    left_bangs_poly = poly_mask((RIG_W, RIG_H), [
        (0.555, 0.110), (0.642, 0.110), (0.645, 0.355), (0.575, 0.355),
    ], blur=2.8)
    w_left_bangs = left_bangs_poly * radial_ramp(RIG_W, RIG_H, 0.665, 0.195, 0.05, 0.18) * (1.0 - face_lock) * 0.55

    ribbon_poly = poly_mask((RIG_W, RIG_H), [
        (0.305, 0.740), (0.595, 0.715), (0.610, 0.840), (0.565, 0.960),
        (0.495, 0.960), (0.415, 1.000), (0.305, 1.000),
    ], blur=3.2)
    w_ribbons = ribbon_poly * radial_ramp(RIG_W, RIG_H, 0.605, 0.745, 0.05, 0.42) * (1.0 - rigid_body * 0.85)

    sleeve_l = poly_mask((RIG_W, RIG_H), [
        (0.435, 0.505), (0.515, 0.475), (0.545, 0.615), (0.475, 0.670), (0.435, 0.605),
    ], blur=2.8) * (1.0 - rigid_body) * 0.42
    sleeve_r = poly_mask((RIG_W, RIG_H), [
        (0.790, 0.485), (0.895, 0.510), (0.885, 0.625), (0.785, 0.620),
    ], blur=2.8) * (1.0 - rigid_body) * 0.38

    hakama_poly = poly_mask((RIG_W, RIG_H), [
        (0.470, 0.815), (0.715, 0.820), (0.855, 0.910), (0.865, 1.000), (0.455, 1.000),
    ], blur=3.2)
    yy_norm = np.linspace(0.0, 1.0, RIG_H, dtype=np.float32)[:, None]
    w_hakama = hakama_poly * np.clip((yy_norm - 0.80) / 0.20, 0.0, 1.0) * (1.0 - rigid_body) * 0.25

    wind_r = np.clip(np.maximum.reduce([w_ponytail, w_tassel, w_left_bangs, w_ribbons, sleeve_l, sleeve_r, w_hakama]), 0.0, 1.0)
    wind_r *= (1.0 - face_lock)

    rift_poly = poly_mask((RIG_W, RIG_H), [
        (0.485, 0.000), (0.610, 0.000), (0.555, 0.280), (0.480, 0.520),
        (0.395, 0.660), (0.310, 0.580), (0.405, 0.310),
    ], blur=5.5)
    aura_zone = poly_mask((RIG_W, RIG_H), [
        (0.240, 0.000), (1.000, 0.000), (1.000, 1.000), (0.240, 1.000),
    ], blur=9.0)

    char_solid = np.clip(rigid_body + face_lock, 0.0, 1.0)
    bg_plasma = np.clip(plasma_score * aura_zone * (1.0 - char_solid * 0.98), 0.0, 1.0)
    rift_core = np.clip(rift_poly * (0.45 + 0.55 * plasma_score) * (1.0 - char_solid), 0.0, 1.0)
    turbulence_g = np.clip(np.maximum(bg_plasma * 0.85, rift_core), 0.0, 1.0)
    turbulence_g = gblur(turbulence_g, 1.2)

    depth_arr = gblur(np.clip(kaede_core, 0.0, 1.0), 4.0)

    flow_a = np.full((RIG_H, RIG_W), 0.94, dtype=np.float32)
    flow_a = np.where((w_ponytail > 0.05) | (w_left_bangs > 0.05), 0.25, flow_a)
    flow_a = np.where(w_tassel > 0.08, 0.50, flow_a)
    flow_a = np.where((w_ribbons > 0.05) | (sleeve_l > 0.05) | (sleeve_r > 0.05) | (w_hakama > 0.05), 0.75, flow_a)

    rgba = np.stack([
        (wind_r * 255).round().astype(np.uint8),
        (turbulence_g * 255).round().astype(np.uint8),
        (depth_arr * 255).round().astype(np.uint8),
        (flow_a * 255).round().astype(np.uint8),
    ], axis=-1)
    rig_path = OUT / 'key-rig.png'
    Image.fromarray(rgba, mode='RGBA').save(rig_path, 'PNG', optimize=True)
    print(f'Wrote {rig_path} ({rig_path.stat().st_size / 1024:.1f} KB)')


def build_blink(src_im: Image.Image) -> None:
    arr = np.asarray(src_im, dtype=np.float32)
    EW, EH = EX1 - EX0, EY1 - EY0
    crop = arr[EY0:EY1, EX0:EX1, :3].copy()

    eyes_spec = [
        dict(
            up=((1672, 304), (1701, 294), (1736, 313)),
            lo=((1674, 326), (1704, 344), (1734, 332)),
            poly=[
                (1672, 305), (1686, 299), (1704, 297), (1722, 304), (1736, 313),
                (1734, 332), (1716, 338), (1696, 339), (1680, 333), (1673, 320),
            ],
            closed=((1674, 323), (1704, 335), (1734, 329)),
            crease=((1685, 310), (1705, 313), (1723, 318)),
        ),
        dict(
            up=((1783, 313), (1815, 286), (1852, 289)),
            lo=((1785, 323), (1822, 334), (1850, 306)),
            poly=[
                (1783, 313), (1798, 299), (1817, 290), (1838, 287), (1852, 290),
                (1851, 304), (1841, 321), (1820, 329), (1798, 327), (1785, 322),
            ],
            closed=((1785, 319), (1819, 326), (1850, 305)),
            crease=((1796, 307), (1818, 301), (1839, 299)),
        ),
    ]

    hair_protect = Image.new('L', (EW, EH), 0)
    hp_draw = ImageDraw.Draw(hair_protect)
    # Center hair lock
    hp_draw.polygon([
        (1748 - EX0, 272 - EY0), (1762 - EX0, 272 - EY0),
        (1736 - EX0, 352 - EY0), (1723 - EX0, 352 - EY0),
    ], fill=255)
    # Left & right outer dark hair locks
    hp_draw.polygon([
        (1655 - EX0, 272 - EY0), (1673 - EX0, 272 - EY0),
        (1672 - EX0, 352 - EY0), (1655 - EX0, 352 - EY0),
    ], fill=255)
    hp_draw.polygon([
        (1852 - EX0, 272 - EY0), (1875 - EX0, 272 - EY0),
        (1875 - EX0, 352 - EY0), (1851 - EX0, 352 - EY0),
    ], fill=255)
    # Eyebrows
    hp_draw.polygon([
        (1655 - EX0, 272 - EY0), (1744 - EX0, 272 - EY0),
        (1736 - EX0, 304 - EY0), (1700 - EX0, 292 - EY0), (1655 - EX0, 294 - EY0),
    ], fill=255)
    hp_draw.polygon([
        (1774 - EX0, 272 - EY0), (1870 - EX0, 272 - EY0),
        (1870 - EX0, 285 - EY0), (1813 - EX0, 284 - EY0), (1776 - EX0, 305 - EY0),
    ], fill=255)
    hair_protect = hair_protect.filter(ImageFilter.GaussianBlur(1.1))
    hp_arr = np.asarray(hair_protect, dtype=np.float32) / 255.0

    eye_raw_im = Image.new('L', (EW, EH), 0)
    for spec in eyes_spec:
        ImageDraw.Draw(eye_raw_im).polygon([(x - EX0, y - EY0) for x, y in spec['poly']], fill=255)
    eye_exclude = np.asarray(eye_raw_im.filter(ImageFilter.MaxFilter(9)), dtype=np.float32) / 255.0

    skin_valid = (
        (eye_exclude < 0.5) &
        (crop[:, :, 0] > 195) & (crop[:, :, 0] < 252) &
        (crop[:, :, 1] > 120) & (crop[:, :, 1] < 205) &
        (crop[:, :, 2] > 95) & (crop[:, :, 2] < 175) &
        ((crop[:, :, 0] - crop[:, :, 1]) > 25)
    )
    w_f = skin_valid.astype(np.float32)
    c_f = crop * w_f[:, :, None]
    cur_c = crop.copy()
    for sigma in (18.0, 10.0, 5.0):
        wb = gblur(w_f, sigma)
        cb = gblur(c_f, sigma)
        filled = cb / np.maximum(wb, 1e-5)[:, :, None]
        cur_c = np.where(skin_valid[:, :, None], crop, filled)
        w_f = np.where(skin_valid, 1.0, np.clip(wb * 3.0, 0.0, 1.0))
        c_f = cur_c * w_f[:, :, None]
    smooth_skin = gblur(cur_c, 3.0)

    closed_skin = crop.copy()
    eye_mask_total = np.zeros((EH, EW), dtype=np.float32)
    eye_ty = np.zeros((EH, EW), dtype=np.float32)

    for spec in eyes_spec:
        up_pts = quad_bez(*spec['up'], 64)
        lo_pts = quad_bez(*spec['lo'], 64)
        m_im = Image.new('L', (EW, EH), 0)
        ImageDraw.Draw(m_im).polygon([(x - EX0, y - EY0) for x, y in spec['poly']], fill=255)
        m_im = m_im.filter(ImageFilter.GaussianBlur(1.4))
        m_arr = (np.asarray(m_im, dtype=np.float32) / 255.0) * (1.0 - hp_arr)

        xs_up, ys_up = up_pts[:, 0] - EX0, up_pts[:, 1] - EY0
        xs_lo, ys_lo = lo_pts[:, 0] - EX0, lo_pts[:, 1] - EY0
        x_min = max(0, int(np.floor(min(xs_up.min(), xs_lo.min()))) - 1)
        x_max = min(EW - 1, int(np.ceil(max(xs_up.max(), xs_lo.max()))) + 1)

        for x in range(x_min, x_max + 1):
            y_top = float(np.interp(x, xs_up, ys_up))
            y_bot = float(np.interp(x, xs_lo, ys_lo))
            if y_bot <= y_top + 1.0:
                continue
            for y in range(max(0, int(y_top) - 2), min(EH, int(y_bot) + 3)):
                if m_arr[y, x] > 0.01:
                    t = np.clip((y - y_top) / max(1.0, y_bot - y_top), 0.0, 1.0)
                    base_col = smooth_skin[y, x]
                    top_sh = 1.0 - 0.11 * ((1.0 - t) ** 1.4)
                    col = base_col * np.array([top_sh, top_sh * 0.94, top_sh * 0.93])
                    closed_skin[y, x] = closed_skin[y, x] * (1.0 - m_arr[y, x]) + col * m_arr[y, x]
                    eye_ty[y, x] = max(eye_ty[y, x], t)
        eye_mask_total = np.maximum(eye_mask_total, m_arr)

    SS = 4
    cl_big = Image.fromarray(np.clip(closed_skin, 0, 255).astype(np.uint8), 'RGB').resize((EW * SS, EH * SS), Image.LANCZOS).convert('RGBA')
    ov_big = Image.new('RGBA', (EW * SS, EH * SS), (0, 0, 0, 0))
    od = ImageDraw.Draw(ov_big)
    for spec in eyes_spec:
        cr = (quad_bez(*spec['crease'], 32) - np.array([EX0, EY0])) * SS
        od.line([tuple(p) for p in cr], fill=(145, 76, 66, 95), width=int(1.2 * SS))
        cl = (quad_bez(*spec['closed'], 48) - np.array([EX0, EY0])) * SS
        top_edge, bot_edge = [], []
        n = len(cl)
        for i, (px, py) in enumerate(cl):
            u = i / (n - 1)
            thick = (0.7 + 3.6 * (math.sin(math.pi * u) ** 0.72)) * SS
            top_edge.append((px, py - thick * 0.55))
            bot_edge.append((px, py + thick * 0.45))
        od.polygon(top_edge + list(reversed(bot_edge)), fill=(22, 11, 18, 255))

    hp_big = Image.fromarray((hp_arr * 255).astype(np.uint8)).resize((EW * SS, EH * SS), Image.BILINEAR)
    ov_arr = np.asarray(ov_big, dtype=np.float32)
    ov_arr[:, :, 3] *= (1.0 - np.asarray(hp_big, dtype=np.float32) / 255.0)
    cl_big = Image.alpha_composite(cl_big, Image.fromarray(ov_arr.astype(np.uint8), 'RGBA'))
    closed_final = np.asarray(cl_big.resize((EW, EH), Image.LANCZOS).convert('RGB'), dtype=np.float32)

    # Pack side-by-side 440x80 RGBA:
    # Left half:  RGB = closed_skin,  A = eye_mask_total
    # Right half: RGB = closed_final, A = eye_ty
    left_rgba = np.dstack([np.clip(closed_skin, 0, 255), np.clip(eye_mask_total * 255, 0, 255)]).round().astype(np.uint8)
    right_rgba = np.dstack([np.clip(closed_final, 0, 255), np.clip(eye_ty * 255, 0, 255)]).round().astype(np.uint8)
    packed = np.concatenate([left_rgba, right_rgba], axis=1)
    blink_path = OUT / 'key-blink.png'
    Image.fromarray(packed, mode='RGBA').save(blink_path, 'PNG', optimize=True)
    print(f'Wrote {blink_path} ({blink_path.stat().st_size / 1024:.1f} KB)')


def main() -> None:
    src_im = Image.open(SRC).convert('RGB')
    build_rig(src_im)
    build_blink(src_im)


if __name__ == '__main__':
    main()
