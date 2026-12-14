#!/usr/bin/env python3
"""4K-to-2K Semantic PBR, Albedo & RNM Normal Beautifier for Kaede.

Combines:
  1. True 3D geometric self-AO baked cleanly in headless Blender Cycles onto the exact meshoptimizer UVs.
  2. Exact 3D-to-UV rasterized spatial region masks (face, eyes, cheeks, lips, hairpin, hands, arms,
     bracers, boots, boot steel toes, tights, midriff, armor, white V-collar).
  3. 4K Normal-to-Cavity micro-detail extraction (from Tripo's 4K NormalGL) + optional 5M->35k cage-baked
     geometric normal map composited via Reoriented Normal Mapping (RNM).
  4. Semantic PBR material calibration with whitelisted leather/metal/eye zones (zero glossy skin or
     latex tights bleed) and lossless PNG export for ORM & NormalGL (eliminating JPEG 4:2:0 chroma bleed!).
  5. Debug UV mask overlays (`debug_head_masks.png`, `debug_body_masks.png`) for visual QA.

Usage:
    blender -b --factory-startup --python ./scripts/beautify_textures.py -- --stage blender
    python3 ./scripts/beautify_textures.py --stage textures
"""

import argparse
import sys
import time
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw


def bake_self_ao(glb_path: Path, out_ao_png: Path, size: int = 1024, samples: int = 20):
    """Bake clean, zero-ray-miss geometric self-AO onto the mesh's exact preserved UVs."""
    import bmesh
    import bpy

    if out_ao_png.exists():
        print(f"  reusing existing self-AO -> {out_ao_png.name}", flush=True)
        return
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(glb_path))
    obj = [o for o in bpy.data.objects if o.type == "MESH"][0]
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.polygons.foreach_set("use_smooth", [True] * len(obj.data.polygons))
    obj.data.update()

    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False

    zs = [v.co.z for v in obj.data.vertices]
    h = max(zs) - min(zs)
    world = bpy.data.worlds.new("AOWorld")
    world.light_settings.distance = 0.14 * h
    scene.world = world

    ao_img = bpy.data.images.new("BakedAO", width=size, height=size, alpha=False)
    ao_img.colorspace_settings.name = "Non-Color"

    mat = obj.data.materials[0]
    nt = mat.node_tree
    tex_node = nt.nodes.new("ShaderNodeTexImage")
    tex_node.image = ao_img
    for n in nt.nodes:
        n.select = False
    tex_node.select = True
    nt.nodes.active = tex_node

    scene.render.bake.margin = 16
    scene.render.bake.margin_type = "EXTEND"
    bpy.ops.object.bake(type="AO")

    ao_img.filepath_raw = str(out_ao_png)
    ao_img.file_format = "PNG"
    ao_img.save()
    print(f"  baked self-AO -> {out_ao_png.name} ({size}x{size}) in {time.time() - t0:.1f}s", flush=True)


def extract_mesh_uv_geometry(glb_path: Path, out_npz: Path):
    """Export oriented normalized triangle 3D centers (facing -Y, Z-up, min_z=0, h=1.0) and UV triangles to NPZ."""
    import math
    import bpy

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(glb_path))
    obj = [o for o in bpy.data.objects if o.type == "MESH"][0]
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    obj.rotation_mode = "XYZ"
    obj.rotation_euler.z = -math.pi / 2.0  # Tripo +X -> Blender -Y forward
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    verts = np.array([tuple(v.co) for v in obj.data.vertices], dtype=np.float32)
    mn, mx = verts.min(0), verts.max(0)
    h = float(mx[2] - mn[2])
    cx = 0.5 * float(mn[0] + mx[0])
    cy = 0.5 * float(mn[1] + mx[1])
    verts_n = np.column_stack([(verts[:, 0] - cx) / h, (verts[:, 1] - cy) / h, (verts[:, 2] - mn[2]) / h])

    uv_layer = obj.data.uv_layers[0].data
    n_polys = len(obj.data.polygons)
    tri_ctrs = np.zeros((n_polys, 3), dtype=np.float32)
    tri_uvs = np.zeros((n_polys, 3, 2), dtype=np.float32)
    for fi, poly in enumerate(obj.data.polygons):
        vs = list(poly.vertices)[:3]
        ls = list(poly.loop_indices)[:3]
        tri_ctrs[fi] = verts_n[vs].mean(axis=0)
        for ci, li in enumerate(ls):
            u, v = uv_layer[li].uv
            tri_uvs[fi, ci] = (u, 1.0 - v)
    np.savez_compressed(out_npz, tri_ctrs=tri_ctrs, tri_uvs=tri_uvs)
    print(f"  saved UV geometry -> {out_npz.name} ({n_polys:,} tris)", flush=True)


def run_blender_stage(work: Path):
    bake_self_ao(work / "head_baked.glb", work / "Kaede_Head_ao.png", size=1024, samples=20)
    extract_mesh_uv_geometry(work / "head_baked.glb", work / "Kaede_Head_uvgeom.npz")
    bake_self_ao(work / "body_baked.glb", work / "Kaede_Body_ao.png", size=1024, samples=20)
    extract_mesh_uv_geometry(work / "body_baked.glb", work / "Kaede_Body_uvgeom.npz")


def rasterize_uv_mask(tri_uvs: np.ndarray, tri_sel: np.ndarray, size: int, dilate_px: int = 6, blur_sigma: float = 2.5) -> np.ndarray:
    """Rasterize selected 3D triangles into a smooth float32 [0, 1] UV mask."""
    import cv2

    rs = min(1024, size)
    scale = rs / float(size)
    img = Image.new("L", (rs, rs), 0)
    draw = ImageDraw.Draw(img)
    idxs = np.flatnonzero(tri_sel)
    for fi in idxs:
        pts = [(float(tri_uvs[fi, c, 0]) * rs, float(tri_uvs[fi, c, 1]) * rs) for c in range(3)]
        draw.polygon(pts, fill=255)
    m = np.asarray(img, dtype=np.uint8)
    dp = max(1, int(round(dilate_px * scale)))
    if dilate_px > 0:
        k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (dp * 2 + 1, dp * 2 + 1))
        m = cv2.dilate(m, k)
    mf = m.astype(np.float32) / 255.0
    if blur_sigma > 0:
        mf = cv2.GaussianBlur(mf, (0, 0), max(0.5, blur_sigma * scale))
    if rs != size:
        mf = cv2.resize(mf, (size, size), interpolation=cv2.INTER_LINEAR)
    return np.clip(mf, 0.0, 1.0)


def rasterize_uv_weights(tri_uvs: np.ndarray, tri_w: np.ndarray, size: int, dilate_px: int = 8, blur_sigma: float = 10.0) -> np.ndarray:
    """Rasterize continuous [0, 1] 3D triangle weights into a soft UV heatmap."""
    import cv2

    rs = min(1024, size)
    scale = rs / float(size)
    img = Image.new("L", (rs, rs), 0)
    draw = ImageDraw.Draw(img)
    idxs = np.flatnonzero(tri_w > 0.02)
    for fi in idxs:
        val = int(np.clip(tri_w[fi] * 255.0, 0, 255))
        pts = [(float(tri_uvs[fi, c, 0]) * rs, float(tri_uvs[fi, c, 1]) * rs) for c in range(3)]
        draw.polygon(pts, fill=val)
    m = np.asarray(img, dtype=np.uint8)
    dp = max(1, int(round(dilate_px * scale)))
    if dilate_px > 0:
        k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (dp * 2 + 1, dp * 2 + 1))
        m = cv2.dilate(m, k)
    mf = m.astype(np.float32) / 255.0
    if blur_sigma > 0:
        mf = cv2.GaussianBlur(mf, (0, 0), max(0.5, blur_sigma * scale))
    if rs != size:
        mf = cv2.resize(mf, (size, size), interpolation=cv2.INTER_LINEAR)
    return np.clip(mf, 0.0, 1.0)


def rnm_blend(n_base: np.ndarray, n_detail: np.ndarray) -> np.ndarray:
    """Stephen Hill & Colin Barre-Brisebois Reoriented Normal Mapping (RNM) in OpenGL tangent space."""
    t = n_base.copy()
    t[:, :, 2] += 1.0
    u = n_detail.copy()
    u[:, :, 0] *= -1.0
    u[:, :, 1] *= -1.0
    dot_tu = t[:, :, 0] * u[:, :, 0] + t[:, :, 1] * u[:, :, 1] + t[:, :, 2] * u[:, :, 2]
    r = t * (dot_tu / np.maximum(t[:, :, 2], 1e-4))[:, :, None] - u
    inv_l = 1.0 / np.sqrt(r[:, :, 0] ** 2 + r[:, :, 1] ** 2 + r[:, :, 2] ** 2 + 1e-8)
    return r * inv_l[:, :, None]


def load_clean_hi2lo_normal(path: Path, size: int) -> tuple[np.ndarray, np.ndarray]:
    """Load Cycles 5M->35k tangent-space geometric normal and return (unit_vec[-1,1], safe_confidence[0,1]).
    Morphologically guards tight-crevice backface/ray-miss pixels (nz < 0.72) back to neutral (0, 0, 1)."""
    import cv2

    if not path.exists():
        neutral = np.zeros((size, size, 3), dtype=np.float32)
        neutral[:, :, 2] = 1.0
        return neutral, np.zeros((size, size), dtype=np.float32)

    img = load_2k(path, size).astype(np.float32) / 255.0 * 2.0 - 1.0
    nz = img[:, :, 2]
    # Detect backface/grazing crevice ray misses and sharp ray-miss discontinuities
    grad_z = np.abs(cv2.Sobel(nz, cv2.CV_32F, 1, 0, ksize=3)) + np.abs(cv2.Sobel(nz, cv2.CV_32F, 0, 1, ksize=3))
    bad = (nz < 0.70) | (grad_z > 1.2)
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
    bad_dil = cv2.dilate(bad.astype(np.uint8) * 255, k).astype(np.float32) / 255.0
    bad_soft = cv2.GaussianBlur(bad_dil, (0, 0), 2.0)

    # Smoothstep confidence strictly high on clean front-facing hits (nz in 0.72..0.90)
    t_z = np.clip((nz - 0.70) / 0.20, 0.0, 1.0)
    conf_z = t_z * t_z * (3.0 - 2.0 * t_z)
    conf = np.clip(conf_z * (1.0 - bad_soft), 0.0, 1.0)

    # Blend invalid pixels cleanly back to neutral (0, 0, 1) and renormalize
    nx = img[:, :, 0] * conf
    ny = img[:, :, 1] * conf
    nz_c = img[:, :, 2] * conf + 1.0 * (1.0 - conf)
    inv_l = 1.0 / np.sqrt(nx * nx + ny * ny + nz_c * nz_c + 1e-8)
    clean = np.stack([nx * inv_l, ny * inv_l, nz_c * inv_l], axis=-1)
    return clean, conf


def vec_to_nrm_u8(vec: np.ndarray) -> np.ndarray:
    inv_l = 1.0 / np.sqrt(vec[:, :, 0] ** 2 + vec[:, :, 1] ** 2 + np.maximum(vec[:, :, 2], 0.05) ** 2 + 1e-8)
    out = np.empty_like(vec, dtype=np.float32)
    out[:, :, 0] = (vec[:, :, 0] * inv_l * 0.5 + 0.5) * 255.0
    out[:, :, 1] = (vec[:, :, 1] * inv_l * 0.5 + 0.5) * 255.0
    out[:, :, 2] = (np.maximum(vec[:, :, 2], 0.05) * inv_l * 0.5 + 0.5) * 255.0
    return np.clip(out, 0, 255).astype(np.uint8)


def scale_vec_normal(vec: np.ndarray, strength: np.ndarray) -> np.ndarray:
    nx = vec[:, :, 0] * strength
    ny = vec[:, :, 1] * strength
    nz = np.maximum(vec[:, :, 2], 0.05)
    inv_l = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz + 1e-8)
    return np.stack([nx * inv_l, ny * inv_l, nz * inv_l], axis=-1)


def compute_normal_cavity(nrm_rgb: np.ndarray, out_size: int = 2048):
    """Extract multi-scale Normal-to-Cavity occlusion & ridge highlight from NormalGL."""
    import cv2

    nx = (nrm_rgb[:, :, 0].astype(np.float32) / 255.0) * 2.0 - 1.0
    ny = (nrm_rgb[:, :, 1].astype(np.float32) / 255.0) * 2.0 - 1.0
    div_fine = cv2.Sobel(nx, cv2.CV_32F, 1, 0, ksize=3) + cv2.Sobel(ny, cv2.CV_32F, 0, 1, ksize=3)
    div_med = cv2.Sobel(cv2.GaussianBlur(nx, (0, 0), 2.5), cv2.CV_32F, 1, 0, ksize=3) + \
              cv2.Sobel(cv2.GaussianBlur(ny, (0, 0), 2.5), cv2.CV_32F, 0, 1, ksize=3)
    curv = 0.55 * div_fine + 0.45 * div_med
    cavity = np.clip(1.0 + np.minimum(curv, 0.0) * 0.32, 0.72, 1.0)
    ridge = np.clip(np.maximum(curv, 0.0) * 0.35, 0.0, 1.0)
    if cavity.shape[0] != out_size:
        cavity = cv2.resize(cavity, (out_size, out_size), interpolation=cv2.INTER_AREA)
        ridge = cv2.resize(ridge, (out_size, out_size), interpolation=cv2.INTER_AREA)
    return cavity, ridge


def adjust_normal_strength(nrm_rgb: np.ndarray, strength_map: np.ndarray) -> np.ndarray:
    """Scale tangent-space normal XY perturbation per pixel and renormalize Z cleanly."""
    nx = ((nrm_rgb[:, :, 0].astype(np.float32) / 255.0) * 2.0 - 1.0) * strength_map
    ny = ((nrm_rgb[:, :, 1].astype(np.float32) / 255.0) * 2.0 - 1.0) * strength_map
    nz = (nrm_rgb[:, :, 2].astype(np.float32) / 255.0) * 2.0 - 1.0
    nz = np.maximum(nz, 0.05)
    inv_len = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz + 1e-8)
    out = np.empty_like(nrm_rgb, dtype=np.float32)
    out[:, :, 0] = (nx * inv_len * 0.5 + 0.5) * 255.0
    out[:, :, 1] = (ny * inv_len * 0.5 + 0.5) * 255.0
    out[:, :, 2] = (nz * inv_len * 0.5 + 0.5) * 255.0
    return np.clip(out, 0, 255).astype(np.uint8)


def soft_mask(cond: np.ndarray, blur_sigma: float = 1.5) -> np.ndarray:
    import cv2

    m = cond.astype(np.float32)
    if blur_sigma > 0:
        m = cv2.GaussianBlur(m, (0, 0), blur_sigma)
    return np.clip(m, 0.0, 1.0)


def save_debug_overlay(base_rgb: np.ndarray, named_masks: list[tuple[np.ndarray, tuple[int, int, int]]], out_path: Path):
    """Save a 512x512 tinted overlay showing every semantic PBR mask for visual QA."""
    canvas = (base_rgb.astype(np.float32) * 0.35)
    for m, rgb in named_masks:
        c = np.array(rgb, dtype=np.float32)[None, None, :]
        a = (m * 0.65)[:, :, None]
        canvas = canvas * (1.0 - a) + c * a
    Image.fromarray(np.clip(canvas, 0, 255).astype(np.uint8)).resize((512, 512), Image.Resampling.LANCZOS).save(out_path, "PNG")


def load_2k(path: Path, size: int = 2048) -> np.ndarray:
    img = Image.open(path).convert("RGB")
    if img.size != (size, size):
        img = img.resize((size, size), Image.Resampling.LANCZOS)
    return np.asarray(img, dtype=np.uint8)


def beautify_head(work: Path):
    import cv2

    t0 = time.time()
    print("\n=== Beautifying Kaede Head 4K -> 2K PBR Maps (Iter 1: Exact Masks + Lossless ORM/Normal) ===", flush=True)
    tex_4k = work / "Kaede_Head_4k_tex"
    out_dir = work / "Kaede_Head_beauty_tex"
    out_dir.mkdir(parents=True, exist_ok=True)
    ao_path = work / "Kaede_Head_ao.png"

    S = 2048
    col = load_2k(tex_4k / "Kaede_Head_color.png", S)
    orm = load_2k(tex_4k / "Kaede_Head_orm.png", S)
    nrm_4k = np.asarray(Image.open(tex_4k / "Kaede_Head_normal.png").convert("RGB"), dtype=np.uint8)
    nrm = np.asarray(Image.fromarray(nrm_4k).resize((S, S), Image.Resampling.LANCZOS), dtype=np.uint8)
    hi2lo_vec, hi2lo_conf = load_clean_hi2lo_normal(work / "Kaede_Head_hi2lo_normal.png", S)
    ao_baked = np.asarray(Image.open(ao_path).convert("L").resize((S, S), Image.Resampling.LANCZOS), dtype=np.float32) / 255.0

    # Derive 5M-aware cavity & ridge highlights directly from clean 5M->35k geometric normal + Tripo micro-detail!
    nrm_tripo_v = nrm.astype(np.float32) / 255.0 * 2.0 - 1.0
    nrm_rnm_full = vec_to_nrm_u8(rnm_blend(hi2lo_vec, nrm_tripo_v))
    cavity, ridge = compute_normal_cavity(nrm_rnm_full, out_size=S)

    npz = np.load(work / "Kaede_Head_uvgeom.npz")
    ctrs, uvs = npz["tri_ctrs"], npz["tri_uvs"]
    y_front = float(np.percentile(ctrs[:, 1], 3))

    # Exact measured 3D regions (from tri_ctrs audit: iris z=[0.463,0.589], sclera z=[0.492,0.528])
    m3d_face = rasterize_uv_mask(uvs, (ctrs[:, 1] < y_front + 0.30) & (ctrs[:, 2] < 0.72) & (np.abs(ctrs[:, 0]) < 0.28), S, dilate_px=7, blur_sigma=4.0)
    # Tightly bounded to actual eyeballs (stops strictly above lower cheekbone z=0.455!)
    m3d_eyes = rasterize_uv_mask(
        uvs,
        (ctrs[:, 1] < y_front + 0.13) & (ctrs[:, 2] > 0.460) & (ctrs[:, 2] < 0.560) & (np.abs(ctrs[:, 0]) > 0.032) & (np.abs(ctrs[:, 0]) < 0.178),
        S, dilate_px=3, blur_sigma=1.5,
    )
    # Under-chin / upper-neck baked shadow zone (measured z=[0.20, 0.34] where Tripo baked dark studio shadow)
    m3d_underchin = rasterize_uv_mask(
        uvs,
        (ctrs[:, 1] < y_front + 0.28) & (ctrs[:, 2] > 0.16) & (ctrs[:, 2] < 0.35) & (np.abs(ctrs[:, 0]) < 0.22),
        S, dilate_px=8, blur_sigma=6.0,
    )
    m3d_hairpin = rasterize_uv_mask(uvs, (ctrs[:, 0] > 0.14) & (ctrs[:, 2] > 0.55), S, dilate_px=5, blur_sigma=2.5)

    # Soft anime cheek blush Gaussians on left & right cheekbones
    d_l = np.sqrt(((ctrs[:, 0] - 0.105) / 0.072) ** 2 + ((ctrs[:, 1] - (y_front + 0.06)) / 0.09) ** 2 + ((ctrs[:, 2] - 0.375) / 0.052) ** 2)
    d_r = np.sqrt(((ctrs[:, 0] + 0.105) / 0.072) ** 2 + ((ctrs[:, 1] - (y_front + 0.06)) / 0.09) ** 2 + ((ctrs[:, 2] - 0.375) / 0.052) ** 2)
    cheek_w = np.maximum(np.exp(-0.5 * d_l ** 2), np.exp(-0.5 * d_r ** 2))
    m3d_cheeks = rasterize_uv_weights(uvs, cheek_w, S, dilate_px=8, blur_sigma=12.0)

    # Delicate sculpted lip line Gaussian (measured z=0.390, y_min=-0.353)
    d_lip = np.sqrt((ctrs[:, 0] / 0.038) ** 2 + ((ctrs[:, 1] - (y_front + 0.015)) / 0.045) ** 2 + ((ctrs[:, 2] - 0.388) / 0.013) ** 2)
    m3d_lips = rasterize_uv_weights(uvs, np.exp(-0.5 * d_lip ** 2), S, dilate_px=4, blur_sigma=4.0)

    hsv = cv2.cvtColor(col, cv2.COLOR_RGB2HSV).astype(np.float32)
    h_ch, s_ch, v_ch = hsv[:, :, 0], hsv[:, :, 1], hsv[:, :, 2]
    r_ch, g_ch, b_ch = col[:, :, 0].astype(np.float32), col[:, :, 1].astype(np.float32), col[:, :, 2].astype(np.float32)
    min_rgb = np.minimum(np.minimum(r_ch, g_ch), b_ch)

    # Surgical eye segmentation (measured iris H=19, S=133 vs adjacent warm skin H=11, S=77!):
    m_amber_iris = soft_mask((m3d_eyes > 0.35) & (h_ch >= 14) & (h_ch <= 32) & (s_ch > 88) & (v_ch > 55), 0.9)
    m_sclera = soft_mask(
        (m3d_eyes > 0.35) & (min_rgb > 160) & ((r_ch - b_ch) < 15) & (np.abs(r_ch - g_ch) < 11) & (s_ch < 32),
        0.8,
    )
    m_eye_surface = np.clip(m_amber_iris + m_sclera, 0.0, 1.0)

    # Include shadowed under-chin/neck skin (v down to 85) inside face/neck regions so delighting reaches it cleanly
    m_skin_raw = (v_ch > 125) & (r_ch > g_ch + 3) & (g_ch > b_ch + 2) & (s_ch < 120) & (h_ch < 25)
    m_shadow_skin_raw = (m3d_underchin > 0.25) & (v_ch > 85) & (r_ch > g_ch + 6) & (g_ch > b_ch + 5) & (s_ch < 165) & (h_ch < 22)
    m_red = soft_mask(((h_ch < 10) | (h_ch > 168)) & (s_ch > 90) & (v_ch > 55), 1.5)
    m_silver = soft_mask((m3d_hairpin > 0.2) & (s_ch < 42) & (v_ch > 105), 1.5)
    m_face_skin = soft_mask((m_skin_raw | m_shadow_skin_raw) & (m_eye_surface < 0.20), 2.0) * m3d_face
    m_all_skin = soft_mask((m_skin_raw | m_shadow_skin_raw) & (m_eye_surface < 0.20), 2.0)
    m_hair = soft_mask((v_ch < 120) & (s_ch < 65) & (m_red < 0.2) & (m_silver < 0.2) & (m3d_eyes < 0.35) & (m_shadow_skin_raw == 0), 1.5)

    save_debug_overlay(
        col,
        [
            (m_all_skin, (255, 200, 160)),
            (m_eye_surface, (0, 255, 255)),
            (m_hair, (80, 90, 220)),
            (m_red, (255, 50, 60)),
            (m_silver, (255, 255, 255)),
        ],
        work / "debug_head_masks.png",
    )

    # --- 1. Albedo Beautification & Physics-Guided Delighting ---
    col_f = col.astype(np.float32)

    # Measure clean lit mid-face porcelain tone for accurate under-chin & under-bangs delighting
    lit_face_px = col_f[(m_face_skin > 0.7) & (v_ch > 205) & (ao_baked > 0.90)]
    clean_face_rgb = np.median(lit_face_px, axis=0) if len(lit_face_px) > 200 else np.array([228.0, 196.0, 174.0], dtype=np.float32)

    # Delight murky brown baked studio shadow under the chin/jawline & under bangs (keeps gentle 30% contour!)
    chin_shadow_w = soft_mask((m3d_underchin > 0.25) & (m_all_skin > 0.35) & (v_ch < 200), 4.0)
    chin_deficit = np.clip((205.0 - v_ch) / 95.0, 0.0, 1.0)
    chin_lift = (chin_shadow_w * chin_deficit * 0.68)[:, :, None]
    col_f = col_f * (1.0 - chin_lift) + (clean_face_rgb * 0.93)[None, None, :] * chin_lift

    # Inverse-AO delighting on forehead/neck skin under hair bangs (prevents double-darkening with real AO/GI!)
    ao_skin_gain = np.clip(1.0 / np.maximum(0.68, 0.42 + 0.58 * ao_baked), 1.0, 1.24)
    col_f = col_f * (1.0 + (ao_skin_gain - 1.0)[:, :, None] * m_all_skin[:, :, None] * 0.75)

    # Edge-preserving porcelain skin bilateral denoise (keeps lashes/brows/lip line razor crisp!)
    col_bilat = cv2.bilateralFilter(np.clip(col_f, 0, 255).astype(np.uint8), d=7, sigmaColor=20, sigmaSpace=10).astype(np.float32)
    col_f = col_f * (1.0 - m_all_skin[:, :, None] * 0.72) + col_bilat * (m_all_skin[:, :, None] * 0.72)

    # Warm luminous anime porcelain skin lift + soft rosy cheekbone blush + delicate natural lip glaze
    skin_warm = np.stack([col_f[:, :, 0] * 1.028, col_f[:, :, 1] * 1.015, col_f[:, :, 2] * 1.006], axis=-1)
    col_f = col_f * (1.0 - m_all_skin[:, :, None] * 0.85) + skin_warm * (m_all_skin[:, :, None] * 0.85)
    blush_alpha = (m3d_cheeks * m_face_skin * 0.095)[:, :, None]
    blush_col = np.array([248.0, 172.0, 166.0], dtype=np.float32)[None, None, :]
    col_f = col_f * (1.0 - blush_alpha) + blush_col * blush_alpha
    lip_alpha = (m3d_lips * m_face_skin * 0.14)[:, :, None]
    lip_col = np.array([232.0, 152.0, 142.0], dtype=np.float32)[None, None, :]
    col_f = col_f * (1.0 - lip_alpha) + lip_col * lip_alpha

    # Vivid golden-amber iris (extra luminous lower-iris richness) + pure clean neutral-white sclera
    hsv_cur = cv2.cvtColor(np.clip(col_f, 0, 255).astype(np.uint8), cv2.COLOR_RGB2HSV).astype(np.float32)
    hsv_cur[:, :, 1] = np.clip(hsv_cur[:, :, 1] * (1.0 + 0.36 * m_amber_iris), 0, 255)
    hsv_cur[:, :, 2] = np.clip(hsv_cur[:, :, 2] * (1.0 + 0.18 * m_amber_iris + 0.09 * m_sclera), 0, 255)
    # Neutralize any faint yellow cast on sclera so eye whites look luminous & pure
    hsv_cur[:, :, 1] = np.clip(hsv_cur[:, :, 1] * (1.0 - 0.35 * m_sclera), 0, 255)
    hsv_cur[:, :, 1] = np.clip(hsv_cur[:, :, 1] * (1.0 + 0.18 * m_red), 0, 255)
    hsv_cur[:, :, 2] = np.clip(hsv_cur[:, :, 2] * (1.0 + 0.05 * m_red), 0, 255)
    col_f = cv2.cvtColor(np.clip(hsv_cur, 0, 255).astype(np.uint8), cv2.COLOR_HSV2RGB).astype(np.float32)

    # Hair: clean cool charcoal-ink tone with subtle sculpted strand ridge gleam
    hair_lifted = np.stack([
        col_f[:, :, 0] * (0.96 + 0.06 * ridge),
        col_f[:, :, 1] * (0.97 + 0.06 * ridge),
        col_f[:, :, 2] * (1.01 + 0.07 * ridge),
    ], axis=-1)
    col_f = col_f * (1.0 - m_hair[:, :, None]) + hair_lifted * m_hair[:, :, None]

    # Silver hairpin polish
    col_f = col_f * (1.0 + 0.05 * m_silver[:, :, None])

    # Crisp unsharp strictly on hair, eyes, hairpin & red braid (NOT on smooth skin)
    blur_u = cv2.GaussianBlur(col_f, (0, 0), 1.2)
    sharp_w = np.clip((1.0 - m_all_skin) * 0.34 + m3d_eyes * 0.22, 0.0, 0.50)[:, :, None]
    col_f = col_f + (col_f - blur_u) * sharp_w
    col_out = np.clip(col_f, 0, 255).astype(np.uint8)

    # --- 2. 5M->35k Geometric Normal + Tripo Micro-Detail via Reoriented Normal Mapping (RNM) ---
    # Keep porcelain face/cheek skin silk-smooth (0.12x) so Genshin custom normals stay spotless, while
    # restoring 5-million-triangle sculpted relief onto hair locks, braided hair tie weave & silver bell hairpin!
    hi_str = np.full((S, S), 0.72, dtype=np.float32)
    hi_str = hi_str * (1.0 - m_all_skin) + 0.12 * m_all_skin
    hi_str = hi_str * (1.0 - m_eye_surface) + 0.08 * m_eye_surface
    hi_str = hi_str * (1.0 - m_hair) + 0.76 * m_hair
    hi_str = hi_str * (1.0 - m_red) + 0.92 * m_red
    hi_str = hi_str * (1.0 - m_silver) + 0.90 * m_silver

    # Gently denoise ultra-high-freq micro-grain on hair hi2lo while keeping sculpted strands razor crisp
    hi_hair_smooth = cv2.GaussianBlur(hi2lo_vec, (0, 0), 0.65)
    hi_base = hi2lo_vec * (1.0 - m_hair[:, :, None] * 0.35) + hi_hair_smooth * (m_hair[:, :, None] * 0.35)
    hi_scaled = scale_vec_normal(hi_base, hi_str)

    nrm_smooth_skin = cv2.GaussianBlur(nrm, (0, 0), 3.0)
    nrm_blend = nrm.astype(np.float32)
    nrm_blend = nrm_blend * (1.0 - m_all_skin[:, :, None] * 0.85) + nrm_smooth_skin.astype(np.float32) * (m_all_skin[:, :, None] * 0.85)
    detail_v = nrm_blend / 255.0 * 2.0 - 1.0
    det_str = np.ones((S, S), dtype=np.float32)
    det_str = det_str * (1.0 - m_all_skin) + 0.14 * m_all_skin
    det_str = det_str * (1.0 - m_hair) + 0.85 * m_hair
    det_str = det_str * (1.0 - m_red) + 1.05 * m_red
    det_str = det_str * (1.0 - m_silver) + 1.05 * m_silver
    detail_scaled = scale_vec_normal(detail_v, det_str)

    nrm_out = vec_to_nrm_u8(rnm_blend(hi_scaled, detail_scaled))

    # --- 3. Semantic PBR ORM (R=AO, G=Roughness, B=Metallic) — Saved LOSSLESS PNG! ---
    orig_g = orm[:, :, 1].astype(np.float32) / 255.0
    orig_b = orm[:, :, 2].astype(np.float32) / 255.0

    ao_comb = np.clip(ao_baked * (0.68 + 0.32 * cavity), 0.50, 1.0)
    ao_final = ao_comb * (1.0 - m_all_skin) + np.maximum(ao_comb, 0.90) * m_all_skin
    ao_final = ao_final * (1.0 - m3d_eyes) + 1.0 * m3d_eyes

    # Roughness: velvety matte skin (0.76), silky satin-matte hair (0.50-0.56), matte-satin braid (0.58),
    # brushed silver hairpin (0.22), wet cornea STRICTLY on iris + true neutral white sclera (0.09)!
    rough = np.clip(0.45 + 0.45 * orig_g, 0.56, 0.88)
    rough = rough * (1.0 - m_all_skin) + 0.76 * m_all_skin
    # Subtle soft satin sheen on sculpted lips (0.56) for natural anime life
    m_lip_skin = m3d_lips * m_face_skin
    rough = rough * (1.0 - m_lip_skin * 0.65) + 0.56 * (m_lip_skin * 0.65)
    rough = rough * (1.0 - m_hair) + np.clip(0.48 + 0.12 * orig_g, 0.48, 0.58) * m_hair
    rough = rough * (1.0 - m_red) + 0.58 * m_red
    rough = rough * (1.0 - m_silver) + 0.22 * m_silver
    rough = rough * (1.0 - m_eye_surface) + 0.09 * m_eye_surface

    # Metallic: strictly silver bell hairpin (0.90), zero everywhere else (no shiny hair specular!)
    metal = np.zeros((S, S), dtype=np.float32)
    metal = np.maximum(metal, m_silver * 0.90)

    orm_out = np.stack([
        np.clip(ao_final * 255.0, 0, 255),
        np.clip(rough * 255.0, 0, 255),
        np.clip(metal * 255.0, 0, 255),
    ], axis=-1).astype(np.uint8)

    # Save 4:4:4 quality-95 JPEG for Color + 100% LOSSLESS PNG for ORM & NormalGL (zero chroma bleed!)
    Image.fromarray(col_out).save(out_dir / "Kaede_Head_color.jpg", "JPEG", quality=95, subsampling=0)
    Image.fromarray(col_out).save(out_dir / "Kaede_Head_color.png", "PNG")
    Image.fromarray(orm_out).save(out_dir / "Kaede_Head_orm.png", "PNG", optimize=True)
    Image.fromarray(nrm_out).save(out_dir / "Kaede_Head_normal.png", "PNG", optimize=True)
    print(f"  saved Head 2K maps (eye_px={(m_eye_surface>0.5).sum():,}, skin_px={(m_all_skin>0.5).sum():,}) in {time.time() - t0:.1f}s", flush=True)


def beautify_body(work: Path):
    import cv2

    t0 = time.time()
    print("\n=== Beautifying Kaede Body 4K -> 2K PBR Maps (Iter 1: Whitelisted Leather + Matte Tights/Midriff) ===", flush=True)
    tex_4k = work / "Kaede_Body_4k_tex"
    out_dir = work / "Kaede_Body_beauty_tex"
    out_dir.mkdir(parents=True, exist_ok=True)
    ao_path = work / "Kaede_Body_ao.png"

    S = 2048
    col = load_2k(tex_4k / "Kaede_Body_color.png", S)
    orm = load_2k(tex_4k / "Kaede_Body_orm.png", S)
    nrm_4k = np.asarray(Image.open(tex_4k / "Kaede_Body_normal.png").convert("RGB"), dtype=np.uint8)
    nrm = np.asarray(Image.fromarray(nrm_4k).resize((S, S), Image.Resampling.LANCZOS), dtype=np.uint8)
    hi2lo_vec, hi2lo_conf = load_clean_hi2lo_normal(work / "Kaede_Body_hi2lo_normal.png", S)
    ao_baked = np.asarray(Image.open(ao_path).convert("L").resize((S, S), Image.Resampling.LANCZOS), dtype=np.float32) / 255.0

    # Derive 5M-aware cavity & ridge highlights directly from clean 5M->35k geometric normal + Tripo micro-detail!
    nrm_tripo_v = nrm.astype(np.float32) / 255.0 * 2.0 - 1.0
    nrm_rnm_full = vec_to_nrm_u8(rnm_blend(hi2lo_vec, nrm_tripo_v))
    cavity, ridge = compute_normal_cavity(nrm_rnm_full, out_size=S)

    npz = np.load(work / "Kaede_Body_uvgeom.npz")
    ctrs, uvs = npz["tri_ctrs"], npz["tri_uvs"]

    # Exact measured 3D spatial masks:
    # - boots end cleanly at z=0.255; tights span z=[0.255, 0.445]
    # - dark midriff undershirt spans z=[0.770, 0.840], |x|<0.125
    # - leather is WHITELISTED strictly to boots (z < 0.255) and arm bracers/gloves (|x| > 0.155, z in [0.44, 0.75])
    m3d_hands = rasterize_uv_mask(uvs, (np.abs(ctrs[:, 0]) > 0.19) & (ctrs[:, 2] > 0.48) & (ctrs[:, 2] < 0.68), S, dilate_px=6, blur_sigma=3.0)
    m3d_arms = rasterize_uv_mask(uvs, (np.abs(ctrs[:, 0]) > 0.12) & (ctrs[:, 2] > 0.62) & (ctrs[:, 2] < 0.84), S, dilate_px=5, blur_sigma=2.5)
    m3d_bracers = rasterize_uv_mask(uvs, (np.abs(ctrs[:, 0]) > 0.155) & (ctrs[:, 2] > 0.44) & (ctrs[:, 2] < 0.75), S, dilate_px=5, blur_sigma=2.5)
    m3d_boots = rasterize_uv_mask(uvs, ctrs[:, 2] < 0.255, S, dilate_px=4, blur_sigma=2.0)
    m3d_tights = rasterize_uv_mask(uvs, (ctrs[:, 2] >= 0.255) & (ctrs[:, 2] <= 0.450) & (np.abs(ctrs[:, 0]) < 0.165), S, dilate_px=4, blur_sigma=2.5)
    m3d_midriff = rasterize_uv_mask(uvs, (ctrs[:, 2] >= 0.765) & (ctrs[:, 2] <= 0.840) & (np.abs(ctrs[:, 0]) < 0.125), S, dilate_px=4, blur_sigma=2.0)
    m3d_armor = rasterize_uv_mask(uvs, (ctrs[:, 0] > 0.065) & (ctrs[:, 2] > 0.81), S, dilate_px=5, blur_sigma=2.5)
    m3d_boot_toes = rasterize_uv_mask(uvs, (ctrs[:, 2] < 0.068) & (ctrs[:, 1] < 0.01), S, dilate_px=5, blur_sigma=2.5)
    m3d_collar = rasterize_uv_mask(uvs, (np.abs(ctrs[:, 0]) < 0.078) & (ctrs[:, 1] < 0.025) & (ctrs[:, 2] > 0.80), S, dilate_px=5, blur_sigma=2.5)

    hsv = cv2.cvtColor(col, cv2.COLOR_RGB2HSV).astype(np.float32)
    h_ch, s_ch, v_ch = hsv[:, :, 0], hsv[:, :, 1], hsv[:, :, 2]
    r_ch, g_ch, b_ch = col[:, :, 0].astype(np.float32), col[:, :, 1].astype(np.float32), col[:, :, 2].astype(np.float32)

    m_skin_raw = (v_ch > 130) & (r_ch > g_ch + 4) & (g_ch > b_ch + 2) & (s_ch < 118) & (h_ch < 23)
    m_skin = soft_mask(m_skin_raw & ((m3d_hands > 0.15) | (m3d_arms > 0.15) | (m3d_collar > 0.25)), 1.5)
    # Rich gold embroidery, wrist scrolls, sleeve trim, armor borders, hakama hem clouds
    m_gold = soft_mask((h_ch >= 14) & (h_ch <= 34) & (s_ch >= 42) & (v_ch >= 82) & (m_skin < 0.22), 1.2)
    # Crimson waist sash & bow
    m_crimson = soft_mask(((h_ch < 10) | (h_ch > 164)) & (s_ch > 75) & (v_ch > 45) & (m_skin < 0.2), 1.5)
    # Emerald kimono & deep teal hakama (extended down to v > 18 so deep pleat shadows stay matte cloth!)
    m_green_teal = soft_mask((h_ch >= 52) & (h_ch <= 114) & (s_ch > 28) & (v_ch > 18) & (m3d_armor < 0.4), 1.5)
    # White V-collar cloth
    m_white_collar = soft_mask((m3d_collar > 0.25) & (s_ch < 42) & (v_ch > 135) & (m_skin < 0.28), 1.5)
    # Samurai shoulder armor sage-celadon lacquered plates (excluding gold trim)
    m_armor_plate = soft_mask((m3d_armor > 0.30) & (m_gold < 0.35) & (v_ch > 60), 1.5)
    # Brushed steel boot toe caps
    m_boot_steel = soft_mask((m3d_boot_toes > 0.30) & (s_ch < 38) & (v_ch > 90), 1.5)
    # Whitelisted leather ONLY on boots & bracers/gloves (never tights, midriff, or sleeve lining!)
    dark_neutral = (v_ch < 110) & (s_ch < 68) & (m_gold < 0.2) & (m_crimson < 0.2) & (m_green_teal < 0.2) & (m_boot_steel < 0.3) & (m_skin < 0.2)
    m_boot_leather = soft_mask(dark_neutral & (m3d_boots > 0.35) & (m3d_tights < 0.35), 1.5)
    m_bracer_leather = soft_mask(dark_neutral & (m3d_bracers > 0.35), 1.5)
    m_matte_dark_cloth = soft_mask(dark_neutral & ((m3d_tights > 0.30) | (m3d_midriff > 0.30)), 1.5)

    save_debug_overlay(
        col,
        [
            (m_skin, (255, 200, 160)),
            (m_green_teal, (40, 210, 140)),
            (m_crimson, (255, 45, 70)),
            (m_gold, (255, 215, 40)),
            (m_armor_plate, (150, 220, 200)),
            (m_boot_steel, (255, 255, 255)),
            (m_bracer_leather, (180, 90, 255)),
            (m_boot_leather, (150, 100, 60)),
            (m_matte_dark_cloth, (40, 120, 255)),
        ],
        work / "debug_body_masks.png",
    )

    # --- 1. Albedo Beautification & Physics-Guided Delighting ---
    col_f = col.astype(np.float32)

    # Heal brownish muddy AO smudges on bare fingers/knuckles AND inside upper-arm kimono sleeve openings!
    arm_hand_zone = np.maximum(m3d_hands, m3d_arms)
    arm_skin_area = (arm_hand_zone > 0.30) & (r_ch > g_ch + 3) & (g_ch > b_ch + 3) & (v_ch > 72) & (s_ch < 145) & (m_gold < 0.25) & (m_green_teal < 0.2)
    clean_arm_px = col_f[arm_skin_area & (v_ch > 192) & (ao_baked > 0.88)]
    if len(clean_arm_px) > 50:
        clean_skin_rgb = np.median(clean_arm_px, axis=0)
        # Fingers/knuckles muddy AO + sleeve-interior dark brownish band on bare upper arm
        mud_raw = arm_skin_area & (v_ch < 185) & (v_ch > 72) & ((r_ch - b_ch) > 10)
        m_mud = soft_mask(mud_raw, 2.5) * arm_hand_zone
        deficit = np.clip((198.0 - v_ch) / 105.0, 0.0, 1.0)
        lift_w = (m_mud * (0.45 + 0.42 * deficit))[:, :, None]
        col_f = col_f * (1.0 - lift_w) + (clean_skin_rgb * 0.94)[None, None, :] * lift_w

    # Physics-guided inverse-AO delighting on cloth (emerald kimono, teal hakama pleats, crimson sash, white collar)
    # Strips double-darkening from baked Tripo studio shadows so real-time aoMap + Cycles GI + Riftward toon pop cleanly!
    ao_cloth_gain = np.clip(1.0 / np.maximum(0.62, 0.36 + 0.64 * ao_baked), 1.0, 1.32)
    cloth_delight_mask = np.clip(m_green_teal * 0.78 + m_crimson * 0.72 + m_white_collar * 0.82, 0.0, 0.85)
    col_f = col_f * (1.0 + (ao_cloth_gain - 1.0)[:, :, None] * cloth_delight_mask[:, :, None])

    # Remove chalky baked white specular hotspot speckles on the crimson waist bow knot!
    knot_spec = (m_crimson > 0.30) & (v_ch > 138) & (s_ch < 155)
    if knot_spec.any():
        clean_red_px = col_f[(m_crimson > 0.75) & (v_ch > 85) & (v_ch < 155) & (s_ch > 155)]
        if len(clean_red_px) > 50:
            rich_crimson = np.median(clean_red_px, axis=0) * 1.12
            m_kspec = soft_mask(knot_spec, 2.0)
            col_f = col_f * (1.0 - m_kspec[:, :, None] * 0.65) + rich_crimson[None, None, :] * (m_kspec[:, :, None] * 0.65)

    # Porcelain skin bilateral denoise + warm lift on bare arms/hands
    col_bilat = cv2.bilateralFilter(np.clip(col_f, 0, 255).astype(np.uint8), d=7, sigmaColor=20, sigmaSpace=10).astype(np.float32)
    col_f = col_f * (1.0 - m_skin[:, :, None] * 0.72) + col_bilat * (m_skin[:, :, None] * 0.72)
    skin_warm = np.stack([col_f[:, :, 0] * 1.028, col_f[:, :, 1] * 1.014, col_f[:, :, 2] * 1.005], axis=-1)
    col_f = col_f * (1.0 - m_skin[:, :, None] * 0.85) + skin_warm * (m_skin[:, :, None] * 0.85)

    # Balanced HSV vibrancy matching kaede_3d_color.png (antique champagne-gold, NOT harsh orange!)
    hsv_cur = cv2.cvtColor(np.clip(col_f, 0, 255).astype(np.uint8), cv2.COLOR_RGB2HSV).astype(np.float32)
    hsv_cur[:, :, 1] = np.clip(hsv_cur[:, :, 1] * (1.0 + 0.16 * m_gold), 0, 255)
    hsv_cur[:, :, 2] = np.clip(hsv_cur[:, :, 2] * (1.0 + 0.08 * m_gold + 0.06 * m_gold * ridge), 0, 255)
    hsv_cur[:, :, 1] = np.clip(hsv_cur[:, :, 1] * (1.0 + 0.18 * m_crimson), 0, 255)
    hsv_cur[:, :, 2] = np.clip(hsv_cur[:, :, 2] * (1.0 + 0.05 * m_crimson), 0, 255)
    hsv_cur[:, :, 1] = np.clip(hsv_cur[:, :, 1] * (1.0 + 0.14 * m_green_teal), 0, 255)
    hsv_cur[:, :, 1] = np.clip(hsv_cur[:, :, 1] * (1.0 - 0.25 * m_white_collar), 0, 255)
    hsv_cur[:, :, 2] = np.clip(hsv_cur[:, :, 2] * (1.0 + 0.07 * m_white_collar), 0, 255)
    col_f = cv2.cvtColor(np.clip(hsv_cur, 0, 255).astype(np.uint8), cv2.COLOR_HSV2RGB).astype(np.float32)

    col_f = col_f * (1.0 + 0.05 * m_armor_plate[:, :, None] * ridge[:, :, None])
    col_f = col_f * (1.0 + 0.02 * m_boot_steel[:, :, None])
    blur_u = cv2.GaussianBlur(col_f, (0, 0), 1.2)
    sharp_w = np.clip((1.0 - m_skin) * 0.34, 0.0, 0.38)[:, :, None]
    col_f = col_f + (col_f - blur_u) * sharp_w
    col_out = np.clip(col_f, 0, 255).astype(np.uint8)

    # --- 2. 5M->35k Geometric Normal + Tripo Micro-Detail via Reoriented Normal Mapping (RNM) ---
    # Restores 5M-triangle ZBrush relief onto armor plates, gold embroidery scrolls, boot laces,
    # crimson bow folds, hakama pleats & kimono cuffs while keeping bare skin & matte tights silky smooth!
    hi_str = np.full((S, S), 0.78, dtype=np.float32)
    hi_str = hi_str * (1.0 - m_skin) + 0.22 * m_skin
    hi_str = hi_str * (1.0 - m_matte_dark_cloth) + 0.32 * m_matte_dark_cloth
    hi_str = hi_str * (1.0 - m_gold) + 0.90 * m_gold
    hi_str = hi_str * (1.0 - m_armor_plate) + 0.92 * m_armor_plate
    hi_str = hi_str * (1.0 - m_boot_leather) + 0.92 * m_boot_leather
    hi_str = hi_str * (1.0 - m_boot_steel) + 0.40 * m_boot_steel
    hi_str = hi_str * (1.0 - m_bracer_leather) + 0.80 * m_bracer_leather
    hi_str = hi_str * (1.0 - m_crimson) + 0.78 * m_crimson
    hi_str = hi_str * (1.0 - m_green_teal) + 0.78 * m_green_teal

    # Smooth micro-grain strictly on glossy brushed steel toe caps & cast antique gold so specular gleams stay silky!
    hi_steel_sm = cv2.GaussianBlur(hi2lo_vec, (0, 0), 1.3)
    hi_gold_sm = cv2.GaussianBlur(hi2lo_vec, (0, 0), 0.65)
    hi_base = hi2lo_vec * (1.0 - m_boot_steel[:, :, None] * 0.75) + hi_steel_sm * (m_boot_steel[:, :, None] * 0.75)
    hi_base = hi_base * (1.0 - m_gold[:, :, None] * 0.35) + hi_gold_sm * (m_gold[:, :, None] * 0.35)
    hi_scaled = scale_vec_normal(hi_base, hi_str)

    nrm_smooth_skin = cv2.GaussianBlur(nrm, (0, 0), 3.0)
    nrm_blend = nrm.astype(np.float32)
    nrm_blend = nrm_blend * (1.0 - m_skin[:, :, None] * 0.80) + nrm_smooth_skin.astype(np.float32) * (m_skin[:, :, None] * 0.80)
    detail_v = nrm_blend / 255.0 * 2.0 - 1.0
    det_str = np.ones((S, S), dtype=np.float32)
    det_str = det_str * (1.0 - m_skin) + 0.18 * m_skin
    det_str = det_str * (1.0 - m_matte_dark_cloth) + 0.45 * m_matte_dark_cloth
    det_str = det_str * (1.0 - m_gold) + 1.15 * m_gold
    det_str = det_str * (1.0 - m_armor_plate) + 1.10 * m_armor_plate
    detail_scaled = scale_vec_normal(detail_v, det_str)

    nrm_out = vec_to_nrm_u8(rnm_blend(hi_scaled, detail_scaled))

    # --- 3. Semantic PBR ORM (R=AO, G=Roughness, B=Metallic) — Saved LOSSLESS PNG! ---
    orig_g = orm[:, :, 1].astype(np.float32) / 255.0

    ao_comb = np.clip(ao_baked * (0.68 + 0.32 * cavity), 0.46, 1.0)
    ao_final = ao_comb * (1.0 - m_skin) + np.maximum(ao_comb, 0.86) * m_skin
    ao_final = ao_final * (1.0 - m_white_collar) + np.maximum(ao_comb, 0.80) * m_white_collar

    # Default EVERYTHING unknown to matte woven fabric (0.82), then selectively assign sheen!
    rough = np.clip(0.74 + 0.16 * orig_g, 0.76, 0.88)
    rough = rough * (1.0 - m_green_teal) + 0.82 * m_green_teal
    rough = rough * (1.0 - m_white_collar) + 0.84 * m_white_collar
    rough = rough * (1.0 - m_matte_dark_cloth) + 0.86 * m_matte_dark_cloth
    rough = rough * (1.0 - m_crimson) + 0.58 * m_crimson
    rough = rough * (1.0 - m_skin) + 0.72 * m_skin
    rough = rough * (1.0 - m_boot_leather) + 0.50 * m_boot_leather
    rough = rough * (1.0 - m_bracer_leather) + 0.46 * m_bracer_leather
    rough = rough * (1.0 - m_armor_plate) + 0.38 * m_armor_plate
    rough = rough * (1.0 - m_gold) + 0.29 * m_gold
    rough = rough * (1.0 - m_boot_steel) + 0.28 * m_boot_steel

    # Strictly whitelisted metallic (zero metallic on tights, midriff, cloth, or skin!)
    metal = np.zeros((S, S), dtype=np.float32)
    metal = np.maximum(metal, m_boot_leather * 0.02)
    metal = np.maximum(metal, m_bracer_leather * 0.03)
    metal = np.maximum(metal, m_armor_plate * 0.28)
    metal = np.maximum(metal, m_gold * 0.86)
    metal = np.maximum(metal, m_boot_steel * 0.85)

    orm_out = np.stack([
        np.clip(ao_final * 255.0, 0, 255),
        np.clip(rough * 255.0, 0, 255),
        np.clip(metal * 255.0, 0, 255),
    ], axis=-1).astype(np.uint8)

    Image.fromarray(col_out).save(out_dir / "Kaede_Body_color.jpg", "JPEG", quality=95, subsampling=0)
    Image.fromarray(col_out).save(out_dir / "Kaede_Body_color.png", "PNG")
    Image.fromarray(orm_out).save(out_dir / "Kaede_Body_orm.png", "PNG", optimize=True)
    Image.fromarray(nrm_out).save(out_dir / "Kaede_Body_normal.png", "PNG", optimize=True)
    print(
        f"  saved Body 2K maps (tights/midriff={(m_matte_dark_cloth>0.5).sum():,}, "
        f"boots={(m_boot_leather>0.5).sum():,}, bracers={(m_bracer_leather>0.5).sum():,}) in {time.time() - t0:.1f}s",
        flush=True,
    )


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]
    parser = argparse.ArgumentParser()
    parser.add_argument("--stage", choices=["blender", "textures"], required=True)
    args = parser.parse_args(argv)
    work = Path("/root/.t3/projects/openjam/work")
    if args.stage == "blender":
        run_blender_stage(work)
    else:
        beautify_head(work)
        beautify_body(work)
        print("\n=== Semantic PBR Beautification Complete ===", flush=True)


if __name__ == "__main__":
    main()
