#!/usr/bin/env python3
"""
Download the 3 studio alpha masks from Poly Haven (CC0), trim terrain WebP sizes
to ~2 MB without visual loss, and synthesize the lush Oak Leaf Cluster RGBA +
Pine Bough Sprig RGBA atlases from Poly Haven's photographed real leaves & pine
needles for our game-ready Blender prop assembly.
"""

import json
import math
import random
import urllib.request
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

ROOT = Path("/root/.t3/projects/openjam")
CACHE = ROOT / "work" / "polyhaven"
ATLAS_DIR = ROOT / "work" / "env_atlases"
TEX_OUT = ROOT / "public" / "textures" / "env"
ATLAS_DIR.mkdir(parents=True, exist_ok=True)
UA = {"User-Agent": "RiftwardEnvTool/1.0"}


def fetch_json(url: str) -> dict:
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode())


def download(url: str, dst: Path) -> Path:
    if dst.exists() and dst.stat().st_size > 100:
        return dst
    dst.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as r:
        dst.write_bytes(r.read())
    return dst


def fetch_alpha(asset_id: str, key: str, out_name: str) -> Path:
    info = fetch_json(f"https://api.polyhaven.com/files/{asset_id}")
    block = info[key]["1k"]
    url = (block.get("png") or block.get("jpg"))["url"]
    return download(url, CACHE / "models" / asset_id / "textures" / out_name)


def recompress_terrain_textures():
    """Keep 1024px crisp albedo/normal at WebP Q78-Q82 and 512px ORM at Q82 (~2 MB total)."""
    for prefix in ("grass", "road", "kerb", "cliff"):
        for kind, target_sz, q in (("albedo", 1024, 78), ("normal", 1024, 80), ("orm", 512, 82)):
            p = TEX_OUT / f"{prefix}_{kind}.webp"
            im = Image.open(p).convert("RGB")
            if im.size != (target_sz, target_sz):
                im = im.resize((target_sz, target_sz), Image.LANCZOS)
            im.save(p, format="WEBP", quality=q, method=6)
    tot = sum(p.stat().st_size for p in TEX_OUT.glob("*.webp")) // 1024
    print(f"Recompressed terrain textures: {tot} KB ({tot/1024:.2f} MB)")


def keep_largest_component(alp_img: Image.Image, rgb_img: Image.Image | None = None, min_lum: float = 0.0) -> Image.Image:
    """Keep only the largest connected alpha island inside a crop box and kill black fringe."""
    a = np.asarray(alp_img, dtype=np.uint8).copy()
    if rgb_img is not None and min_lum > 0.0:
        arr = np.asarray(rgb_img, dtype=np.float32) / 255.0
        lum = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
        a[lum < min_lum] = 0
    lbl, n = ndimage.label(a > 64)
    if n > 1:
        sizes = ndimage.sum(a > 64, lbl, range(1, n + 1))
        best = int(np.argmax(sizes)) + 1
        mask = ndimage.binary_dilation(lbl == best, iterations=2)
        a[~mask] = 0
    return Image.fromarray(a, "L")


def build_pine_bough_atlas(alpha_path: Path):
    """Build a single clean 512x512 RGBA pine-bough fan from Poly Haven's photographed
    fir_tree_01_twig sprigs + true studio alpha mask, ready for lush curved pine cards."""
    tex_dir = CACHE / "models" / "fir_tree_01" / "textures"
    diff = Image.open(tex_dir / "fir_tree_01_twig_diff_1k.jpg").convert("RGB")
    nor = Image.open(tex_dir / "fir_tree_01_twig_nor_gl_1k.jpg").convert("RGB")
    arm = Image.open(tex_dir / "fir_tree_01_twig_arm_1k.jpg").convert("RGB")
    alp = Image.open(alpha_path).convert("L").resize(diff.size, Image.LANCZOS)

    da = np.asarray(diff, dtype=np.float32) / 255.0
    da[:, :, 0] = np.clip(da[:, :, 0] * 0.88, 0, 1)
    da[:, :, 1] = np.clip(da[:, :, 1] * 1.14, 0, 1)
    da[:, :, 2] = np.clip(da[:, :, 2] * 0.86, 0, 1)
    diff_rich = Image.fromarray((da * 255).astype(np.uint8), "RGB")

    crops = [
        (300, 390, 650, 780),
        (640, 20, 960, 385),
        (620, 440, 945, 815),
        (185, 35, 445, 345),
    ]
    cleaned_crops = []
    for box in crops:
        c_rgb = diff_rich.crop(box)
        c_alp = keep_largest_component(alp.crop(box))
        cleaned_crops.append((c_rgb, c_alp, nor.crop(box), arm.crop(box)))

    S = 512
    out_rgba = Image.new("RGBA", (S, S), (32, 54, 24, 0))
    out_nor = Image.new("RGB", (S, S), (128, 128, 255))
    out_arm = Image.new("RGB", (S, S), (220, 190, 0))

    # Subtle tapered woody branch stem (hidden inside needles toward top)
    d_stem = ImageDraw.Draw(out_rgba)
    d_stem.polygon([(250, 508), (262, 508), (258, 175), (254, 175)], fill=(68, 47, 32, 255))

    placements = [
        (0, 0.90,  50, 152, 378, False),
        (1, 0.90, -50, 360, 378, True),
        (2, 0.88,  34, 170, 292, False),
        (2, 0.88, -34, 342, 292, True),
        (0, 0.92,  20, 202, 218, False),
        (1, 0.92, -20, 310, 218, True),
        (3, 0.92,  58, 126, 315, False),
        (3, 0.92, -58, 386, 315, True),
        (0, 0.95,  38, 165, 255, True),
        (1, 0.95, -38, 347, 255, False),
        (0, 0.94,   4, 254, 162, False),
        (1, 0.86,  -5, 258, 285, False),
        (2, 0.80,  10, 252, 372, True),
    ]

    for cidx, sc, ang, cx, cy, fx in placements:
        c_rgb, c_alp, c_nor, c_arm = cleaned_crops[cidx]
        if fx:
            c_rgb = c_rgb.transpose(Image.FLIP_LEFT_RIGHT)
            c_alp = c_alp.transpose(Image.FLIP_LEFT_RIGHT)
            c_nor = c_nor.transpose(Image.FLIP_LEFT_RIGHT)
            c_arm = c_arm.transpose(Image.FLIP_LEFT_RIGHT)
        nw = max(16, int(c_rgb.width * sc))
        nh = max(16, int(c_rgb.height * sc))
        c_rgb = c_rgb.resize((nw, nh), Image.LANCZOS)
        c_alp = c_alp.resize((nw, nh), Image.LANCZOS)
        c_nor = c_nor.resize((nw, nh), Image.LANCZOS)
        c_arm = c_arm.resize((nw, nh), Image.LANCZOS)

        c_rgba = Image.merge("RGBA", (*c_rgb.split(), c_alp)).rotate(ang, resample=Image.BICUBIC, expand=True)
        c_nor_r = c_nor.rotate(ang, resample=Image.BICUBIC, expand=True, fillcolor=(128, 128, 255))
        c_arm_r = c_arm.rotate(ang, resample=Image.BICUBIC, expand=True, fillcolor=(220, 190, 0))
        mask_r = c_rgba.split()[3]

        px = cx - c_rgba.width // 2
        py = cy - c_rgba.height // 2
        out_rgba.paste(c_rgba, (px, py), mask_r)
        out_nor.paste(c_nor_r, (px, py), mask_r)
        out_arm.paste(c_arm_r, (px, py), mask_r)

    arr = np.asarray(out_rgba, dtype=np.uint8).copy()
    alpha = arr[:, :, 3]
    solid = alpha > 24
    mean_rgb = arr[solid, :3].mean(axis=0).astype(np.uint8) if solid.any() else np.array([34, 58, 26], np.uint8)
    dil = Image.fromarray(arr[:, :, :3], "RGB")
    bg = Image.new("RGB", (S, S), tuple(int(x) for x in mean_rgb))
    bg.paste(dil, (0, 0), Image.fromarray(alpha, "L"))
    blurred = bg.filter(ImageFilter.GaussianBlur(radius=5))
    blurred.paste(dil, (0, 0), Image.fromarray((alpha > 60).astype(np.uint8) * 255, "L"))
    final_rgba = Image.merge("RGBA", (*blurred.split(), Image.fromarray(alpha, "L")))

    final_rgba.save(ATLAS_DIR / "pine_bough_rgba.png")
    out_nor.save(ATLAS_DIR / "pine_bough_normal.png")
    out_arm.save(ATLAS_DIR / "pine_bough_arm.png")
    print(f"Built pine_bough atlas (coverage={float((alpha > 110).mean())*100:.1f}%)")


def build_oak_cluster_atlas(alpha_path: Path):
    """Build a lush 512x512 RGBA leaf-cluster branch card using the 8 REAL photographed
    leaves from Poly Haven island_tree_01_leaves (+ real alpha, normal, ARM)."""
    tex_dir = CACHE / "models" / "island_tree_01" / "textures"
    diff = Image.open(tex_dir / "island_tree_01_leaves_diff_1k.jpg").convert("RGB")
    nor = Image.open(tex_dir / "island_tree_01_leaves_nor_gl_1k.jpg").convert("RGB")
    arm = Image.open(tex_dir / "island_tree_01_leaves_arm_1k.jpg").convert("RGB")
    alp = Image.open(alpha_path).convert("L").resize(diff.size, Image.LANCZOS)

    leaf_boxes = [
        (10, 15, 160, 460),
        (165, 18, 350, 405),
        (355, 25, 495, 405),
        (515, 40, 670, 405),
        (685, 18, 835, 425),
        (10, 620, 190, 1005),
        (215, 575, 395, 1005),
        (415, 600, 580, 1005),
    ]
    leaves = []
    for box in leaf_boxes:
        c_rgb = diff.crop(box)
        c_alp = keep_largest_component(alp.crop(box), c_rgb, min_lum=0.055)
        # Slightly erode 1px to kill any residual dark JPEG edge halo on the black backdrop
        a_er = ndimage.binary_erosion(np.asarray(c_alp) > 100, iterations=1)
        c_alp = Image.fromarray((a_er * 255).astype(np.uint8), "L")
        c_nor = nor.crop(box)
        c_arm = arm.crop(box)
        da = np.asarray(c_rgb, dtype=np.float32) / 255.0
        da[:, :, 0] = np.clip(da[:, :, 0] * 0.90, 0, 1)
        da[:, :, 1] = np.clip(da[:, :, 1] * 1.15, 0, 1)
        da[:, :, 2] = np.clip(da[:, :, 2] * 0.84, 0, 1)
        leaves.append((
            Image.fromarray((da * 255).astype(np.uint8), "RGB"),
            c_alp,
            c_nor,
            c_arm,
        ))

    S = 512
    out_rgba = Image.new("RGBA", (S, S), (45, 76, 28, 0))
    out_nor = Image.new("RGB", (S, S), (128, 128, 255))
    out_arm = Image.new("RGB", (S, S), (225, 175, 0))

    d_tw = ImageDraw.Draw(out_rgba)
    d_tw.line([(256, 440), (256, 260), (170, 165)], fill=(66, 48, 33, 255), width=7)
    d_tw.line([(256, 260), (340, 165)], fill=(66, 48, 33, 255), width=7)

    rng = random.Random(42)
    leaf_spots = []
    for ring, (count, r_min, r_max, sc_min, sc_max, shade) in enumerate([
        (20, 15, 92, 0.35, 0.45, 0.78),
        (24, 80, 152, 0.33, 0.44, 0.95),
        (22, 138, 196, 0.28, 0.39, 1.08),
    ]):
        for i in range(count):
            ang_pos = (i / count) * math.tau + rng.uniform(-0.22, 0.22) + ring * 0.31
            rad = rng.uniform(r_min, r_max)
            cx = int(S * 0.5 + math.cos(ang_pos) * rad)
            cy = int(S * 0.5 + math.sin(ang_pos) * rad * 0.95)
            rot_deg = -math.degrees(ang_pos) + 90.0 + rng.uniform(-28.0, 28.0)
            sc = rng.uniform(sc_min, sc_max)
            idx = rng.randrange(len(leaves))
            leaf_spots.append((idx, sc, rot_deg, cx, cy, shade, rng.random() < 0.5))

    for idx, sc, ang, cx, cy, shade, fx in leaf_spots:
        c_rgb, c_alp, c_nor, c_arm = leaves[idx]
        arr_l = np.asarray(c_rgb, dtype=np.float32) * shade
        c_rgb2 = Image.fromarray(np.clip(arr_l, 0, 255).astype(np.uint8), "RGB")
        if fx:
            c_rgb2 = c_rgb2.transpose(Image.FLIP_LEFT_RIGHT)
            c_alp = c_alp.transpose(Image.FLIP_LEFT_RIGHT)
            c_nor = c_nor.transpose(Image.FLIP_LEFT_RIGHT)
            c_arm = c_arm.transpose(Image.FLIP_LEFT_RIGHT)
        nw = max(12, int(c_rgb2.width * sc))
        nh = max(12, int(c_rgb2.height * sc))
        c_rgb2 = c_rgb2.resize((nw, nh), Image.LANCZOS)
        c_alp2 = c_alp.resize((nw, nh), Image.LANCZOS)
        c_nor2 = c_nor.resize((nw, nh), Image.LANCZOS)
        c_arm2 = c_arm.resize((nw, nh), Image.LANCZOS)

        c_rgba = Image.merge("RGBA", (*c_rgb2.split(), c_alp2)).rotate(ang, resample=Image.BICUBIC, expand=True)
        c_nor_r = c_nor2.rotate(ang, resample=Image.BICUBIC, expand=True, fillcolor=(128, 128, 255))
        c_arm_r = c_arm2.rotate(ang, resample=Image.BICUBIC, expand=True, fillcolor=(225, 175, 0))
        mask_r = c_rgba.split()[3]

        px = cx - c_rgba.width // 2
        py = cy - c_rgba.height // 2
        out_rgba.paste(c_rgba, (px, py), mask_r)
        out_nor.paste(c_nor_r, (px, py), mask_r)
        out_arm.paste(c_arm_r, (px, py), mask_r)

    arr = np.asarray(out_rgba, dtype=np.uint8).copy()
    alpha = arr[:, :, 3]
    solid = alpha > 24
    mean_rgb = arr[solid, :3].mean(axis=0).astype(np.uint8)
    dil = Image.fromarray(arr[:, :, :3], "RGB")
    bg = Image.new("RGB", (S, S), tuple(int(x) for x in mean_rgb))
    bg.paste(dil, (0, 0), Image.fromarray(alpha, "L"))
    blurred = bg.filter(ImageFilter.GaussianBlur(radius=5))
    blurred.paste(dil, (0, 0), Image.fromarray((alpha > 60).astype(np.uint8) * 255, "L"))
    final_rgba = Image.merge("RGBA", (*blurred.split(), Image.fromarray(alpha, "L")))

    final_rgba.save(ATLAS_DIR / "oak_cluster_rgba.png")
    out_nor.save(ATLAS_DIR / "oak_cluster_normal.png")
    out_arm.save(ATLAS_DIR / "oak_cluster_arm.png")
    print(f"Built oak_cluster atlas (coverage={float((alpha > 110).mean())*100:.1f}%)")


def build_fern_rgba(alpha_path: Path):
    """Pack fern_02_diff + fern_02_alpha into clean 512x512 RGBA + normal + arm."""
    tex_dir = CACHE / "models" / "fern_02" / "textures"
    diff = Image.open(tex_dir / "fern_02_diff_1k.jpg").convert("RGB").resize((512, 512), Image.LANCZOS)
    alp = Image.open(alpha_path).convert("L").resize((512, 512), Image.LANCZOS)
    nor = Image.open(tex_dir / "fern_02_nor_gl_1k.jpg").convert("RGB").resize((512, 512), Image.LANCZOS)
    arm = Image.open(tex_dir / "fern_02_arm_1k.jpg").convert("RGB").resize((512, 512), Image.LANCZOS)
    # Dilate edge RGB so zero fringe
    arr = np.asarray(diff, dtype=np.uint8)
    a = np.asarray(alp, dtype=np.uint8)
    solid = a > 30
    mean_rgb = arr[solid].mean(axis=0).astype(np.uint8) if solid.any() else np.array([45, 78, 30], np.uint8)
    bg = Image.new("RGB", (512, 512), tuple(int(x) for x in mean_rgb))
    bg.paste(diff, (0, 0), alp)
    bl = bg.filter(ImageFilter.GaussianBlur(radius=3))
    bl.paste(diff, (0, 0), Image.fromarray((a > 60).astype(np.uint8) * 255, "L"))
    Image.merge("RGBA", (*bl.split(), alp)).save(ATLAS_DIR / "fern_rgba.png")
    nor.save(ATLAS_DIR / "fern_normal.png")
    arm.save(ATLAS_DIR / "fern_arm.png")
    print("Built fern RGBA atlas")


if __name__ == "__main__":
    recompress_terrain_textures()
    a_fir = fetch_alpha("fir_tree_01", "twig_alpha", "fir_tree_01_twig_alpha_1k.png")
    a_oak = fetch_alpha("island_tree_01", "leaves_alpha", "island_tree_01_leaves_alpha_1k.png")
    a_fern = fetch_alpha("fern_02", "Alpha", "fern_02_alpha_1k.png")
    build_pine_bough_atlas(a_fir)
    build_oak_cluster_atlas(a_oak)
    build_fern_rgba(a_fern)
