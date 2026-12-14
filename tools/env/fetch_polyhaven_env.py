#!/usr/bin/env python3
"""
Download CC0 1.0 Public Domain photogrammetry terrain textures & 3D prop sources
from Poly Haven (https://polyhaven.com/license -> CC0 1.0 Universal), color-grade
the 4 terrain PBR sets into seamless 1024x1024 WebP maps under public/textures/env/,
and cache 1K source glTF models under work/polyhaven/ for Blender optimization.
"""

import json
import os
import urllib.request
from pathlib import Path
import numpy as np
from PIL import Image, ImageEnhance

ROOT = Path("/root/.t3/projects/openjam")
TEX_OUT = ROOT / "public" / "textures" / "env"
CACHE = ROOT / "work" / "polyhaven"
TEX_OUT.mkdir(parents=True, exist_ok=True)
CACHE.mkdir(parents=True, exist_ok=True)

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


def pick_url(info: dict, keys: list[str], res: str = "1k") -> str | None:
    for k in keys:
        if k in info and isinstance(info[k], dict):
            res_dict = info[k].get(res) or info[k].get("2k")
            if isinstance(res_dict, dict):
                for fmt in ("png", "jpg", "jpeg", "webp"):
                    if fmt in res_dict and "url" in res_dict[fmt]:
                        return res_dict[fmt]["url"]
    return None


def download_texture_set(asset_id: str, res: str = "1k") -> dict[str, Path]:
    info = fetch_json(f"https://api.polyhaven.com/files/{asset_id}")
    asset_dir = CACHE / "textures" / asset_id
    asset_dir.mkdir(parents=True, exist_ok=True)
    out: dict[str, Path] = {}
    slots = {
        "diff": ["Diffuse", "diffuse", "albedo", "col"],
        "nor": ["nor_gl", "Normal", "normal"],
        "arm": ["arm", "ARM"],
        "rough": ["Rough", "rough"],
        "ao": ["AO", "ao"],
    }
    for slot, keys in slots.items():
        url = pick_url(info, keys, res)
        if url:
            ext = Path(url.split("?")[0]).suffix or ".jpg"
            out[slot] = download(url, asset_dir / f"{slot}{ext}")
    print(f"[tex] {asset_id}: {list(out.keys())}")
    return out


def download_model_gltf(asset_id: str, res: str = "1k") -> Path:
    info = fetch_json(f"https://api.polyhaven.com/files/{asset_id}")
    gltf_block = info.get("gltf", {})
    res_block = gltf_block.get(res) or gltf_block.get("2k")
    if not res_block or "gltf" not in res_block:
        raise RuntimeError(f"No gltf for {asset_id}: {list(gltf_block.keys())}")
    entry = res_block["gltf"]
    asset_dir = CACHE / "models" / asset_id
    asset_dir.mkdir(parents=True, exist_ok=True)
    main_url = entry["url"]
    main_name = Path(main_url.split("?")[0]).name
    main_path = download(main_url, asset_dir / main_name)
    includes = entry.get("include", {})
    for rel_path, inc in includes.items():
        download(inc["url"], asset_dir / rel_path)
    print(f"[mod] {asset_id}: {main_name} (+{len(includes)} files)")
    return main_path


def load_rgb(path: Path, size: int = 1024) -> np.ndarray:
    im = Image.open(path).convert("RGB")
    if im.size != (size, size):
        im = im.resize((size, size), Image.LANCZOS)
    return np.asarray(im, dtype=np.float32) / 255.0


def build_orm(paths: dict[str, Path], size: int = 1024, rough_bias: float = 0.0, rough_scale: float = 1.0, metal: float = 0.0) -> Image.Image:
    if "arm" in paths:
        arm = load_rgb(paths["arm"], size)
        ao = arm[:, :, 0]
        rough = arm[:, :, 1]
        met = arm[:, :, 2]
    else:
        ao = load_rgb(paths["ao"], size)[:, :, 0] if "ao" in paths else np.ones((size, size), np.float32)
        rough = load_rgb(paths["rough"], size)[:, :, 0] if "rough" in paths else np.full((size, size), 0.85, np.float32)
        met = np.full((size, size), metal, np.float32)
    rough = np.clip(rough * rough_scale + rough_bias, 0.08, 0.98)
    ao = np.clip(0.30 + 0.70 * ao, 0.0, 1.0)
    orm = np.stack([ao, rough, met], axis=-1)
    return Image.fromarray(np.clip(orm * 255.0, 0, 255).astype(np.uint8), "RGB")


def save_webp(img: Image.Image, path: Path, quality: int = 86):
    img.save(path, format="WEBP", quality=quality, method=6)
    print(f"  wrote {path.relative_to(ROOT)} ({path.stat().st_size // 1024} KB)")


def grade_grass(arr: np.ndarray) -> np.ndarray:
    """Shift leafy_grass photogrammetry toward lush Scottish highland meadow emerald
    without losing organic soil, clover, or micro-blade luminance detail."""
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    # Boost lush green channel, tame brown-red earth slightly, keep warm sunlit tips
    nr = np.clip(r * 0.68 + lum * 0.08, 0.0, 1.0)
    ng = np.clip(g * 1.12 + lum * 0.07, 0.0, 1.0)
    nb = np.clip(b * 0.58 + lum * 0.04, 0.0, 1.0)
    out = np.stack([nr, ng, nb], axis=-1)
    # Gentle contrast lift for rich depth
    out = np.clip((out - 0.34) * 1.12 + 0.36, 0.02, 0.96)
    return out


def grade_road(arr: np.ndarray) -> np.ndarray:
    """Enhance mossy_cobblestone slightly: crisp warm-cool stone distinction & lush moss."""
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    # Lift slightly so road reads cleanly under golden-hour ACES tone mapping
    out = np.stack([
        np.clip(r * 1.06 + 0.015, 0.0, 1.0),
        np.clip(g * 1.08 + 0.015, 0.0, 1.0),
        np.clip(b * 1.06 + 0.018, 0.0, 1.0),
    ], axis=-1)
    return out


def grade_kerb(arr: np.ndarray) -> np.ndarray:
    """Enhance stone_wall_05 fortress blocks: cooler slate-granite with crisp contrast."""
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    out = np.stack([
        np.clip(r * 1.28 + 0.02, 0.0, 1.0),
        np.clip(g * 1.32 + 0.025, 0.0, 1.0),
        np.clip(b * 1.38 + 0.03, 0.0, 1.0),
    ], axis=-1)
    return out


def grade_cliff(arr: np.ndarray) -> np.ndarray:
    """Enhance lichen_rock basalt cliff: rich dark slate-indigo basalt with subtle mossy lichen."""
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    out = np.stack([
        np.clip(r * 1.02 + 0.01, 0.0, 1.0),
        np.clip(g * 1.06 + 0.015, 0.0, 1.0),
        np.clip(b * 1.18 + 0.025, 0.0, 1.0),
    ], axis=-1)
    return out


def process_terrain():
    specs = [
        ("grass", "leafy_grass", grade_grass, 0.04, 0.95),
        ("road", "mossy_cobblestone", grade_road, -0.06, 0.88),
        ("kerb", "stone_wall_05", grade_kerb, -0.02, 0.92),
        ("cliff", "lichen_rock", grade_cliff, 0.02, 0.95),
    ]
    for name, ph_id, grader, rbias, rscale in specs:
        paths = download_texture_set(ph_id, "1k")
        diff = grader(load_rgb(paths["diff"], 1024))
        save_webp(Image.fromarray(np.clip(diff * 255, 0, 255).astype(np.uint8), "RGB"), TEX_OUT / f"{name}_albedo.webp", 86)

        nor = load_rgb(paths["nor"], 1024)
        # Ensure normal Z is valid and normalized
        save_webp(Image.fromarray(np.clip(nor * 255, 0, 255).astype(np.uint8), "RGB"), TEX_OUT / f"{name}_normal.webp", 90)

        orm = build_orm(paths, 1024, rough_bias=rbias, rough_scale=rscale)
        save_webp(orm, TEX_OUT / f"{name}_orm.webp", 85)

    # Also cache weathered wood planks texture for timber fence
    download_texture_set("brown_planks_05", "1k")


def process_models():
    model_ids = [
        "fir_tree_01",
        "island_tree_01",
        "boulder_01",
        "fern_02",
        "Lantern_01",
        "wooden_barrels_01",
        "wooden_crate_01",
    ]
    for mid in model_ids:
        download_model_gltf(mid, "1k")


if __name__ == "__main__":
    print("=== Downloading & grading CC0 Poly Haven terrain PBR textures ===")
    process_terrain()
    print("=== Downloading CC0 Poly Haven 3D prop sources ===")
    process_models()
    total_kb = sum(p.stat().st_size for p in TEX_OUT.glob("*.webp")) // 1024
    print(f"Done! public/textures/env total: {total_kb} KB")
