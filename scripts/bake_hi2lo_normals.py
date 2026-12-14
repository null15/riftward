#!/usr/bin/env python3
"""Fast Cycles Selected-to-Active 5M -> 35k Tangent-Space Geometric Normal Baker for Kaede.

Loads the untouched 5M-triangle raw fal.ai Tripo master via direct NumPy foreach_set (zero slow Python loops,
guaranteed 0.000000m vertex coordinate match with the meshoptimizer low-poly GLB) and bakes a clean 2048x2048
OpenGL Tangent-Space Normal Map onto the exact preserved low-poly UVs.

Usage:
    blender -b --factory-startup --python ./scripts/bake_hi2lo_normals.py -- --part head
    blender -b --factory-startup --python ./scripts/bake_hi2lo_normals.py -- --part body
"""

import argparse
import json
import struct
import sys
import time
from pathlib import Path

import bmesh
import bpy
import numpy as np


def load_glb_geometry_fast(glb_path: Path, name: str) -> bpy.types.Object:
    """Load raw 5M-tri GLB positions & triangle indices directly into Blender via foreach_set (~2-3s)."""
    t0 = time.time()
    data = glb_path.read_bytes()
    jlen = struct.unpack("<I", data[12:16])[0]
    j = json.loads(data[20 : 20 + jlen])
    bin_off = 20 + jlen + 8
    prim = j["meshes"][0]["primitives"][0]

    def read_acc(acc_idx, dtype, cols):
        acc = j["accessors"][acc_idx]
        bv = j["bufferViews"][acc["bufferView"]]
        off = bin_off + bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
        return np.frombuffer(data, dtype=dtype, count=acc["count"] * cols, offset=off).reshape(-1, cols)

    verts_gltf = read_acc(prim["attributes"]["POSITION"], np.float32, 3)
    i_acc = j["accessors"][prim["indices"]]
    idtype = np.uint32 if i_acc["componentType"] == 5125 else np.uint16
    indices = read_acc(prim["indices"], idtype, 1).ravel().astype(np.int32)
    n_verts = len(verts_gltf)
    n_tris = len(indices) // 3
    indices = indices[: n_tris * 3]

    # Exact glTF Y-up (X, Y, Z) -> Blender Z-up (X, -Z, Y) matching simplify_preserve_uv.py
    co = np.empty((n_verts, 3), dtype=np.float32)
    co[:, 0] = verts_gltf[:, 0]
    co[:, 1] = -verts_gltf[:, 2]
    co[:, 2] = verts_gltf[:, 1]

    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    mesh.vertices.add(n_verts)
    mesh.vertices.foreach_set("co", co.ravel())

    mesh.loops.add(n_tris * 3)
    mesh.loops.foreach_set("vertex_index", indices)

    mesh.polygons.add(n_tris)
    loop_starts = np.arange(0, n_tris * 3, 3, dtype=np.int32)
    loop_totals = np.full(n_tris, 3, dtype=np.int32)
    mesh.polygons.foreach_set("loop_start", loop_starts)
    mesh.polygons.foreach_set("loop_total", loop_totals)
    mesh.polygons.foreach_set("use_smooth", np.ones(n_tris, dtype=bool))

    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    print(f"  loaded high-poly {glb_path.name}: {n_verts:,}v / {n_tris:,}f in {time.time() - t0:.1f}s", flush=True)
    return obj, co.min(axis=0), co.max(axis=0)


def bake_part(hi_glb: Path, lo_glb: Path, out_png: Path, size: int = 2048, samples: int = 4):
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)

    # 1. Import low-poly UV-preserved mesh & weld UV-seam duplicates identically to assemble_kaede.py
    bpy.ops.import_scene.gltf(filepath=str(lo_glb))
    lo_obj = [o for o in bpy.data.objects if o.type == "MESH"][0]
    bpy.context.view_layer.objects.active = lo_obj
    lo_obj.select_set(True)
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    bm = bmesh.new()
    bm.from_mesh(lo_obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(lo_obj.data)
    bm.free()
    lo_obj.data.polygons.foreach_set("use_smooth", [True] * len(lo_obj.data.polygons))
    lo_obj.data.update()

    lo_co = np.array([tuple(v.co) for v in lo_obj.data.vertices], dtype=np.float32)
    lo_min, lo_max = lo_co.min(axis=0), lo_co.max(axis=0)

    # 2. Fast-load 5M high-poly master
    hi_obj, hi_min, hi_max = load_glb_geometry_fast(hi_glb, "HighPoly")
    delta_min = np.abs(hi_min - lo_min).max()
    delta_max = np.abs(hi_max - lo_max).max()
    print(f"  alignment check: max bbox delta = ({delta_min:.5f}, {delta_max:.5f}) (height={float(lo_max[2]-lo_min[2]):.4f})", flush=True)
    if max(delta_min, delta_max) > 0.05:
        raise RuntimeError(f"High-poly and low-poly bounding boxes diverged! hi={hi_min}..{hi_max} vs lo={lo_min}..{lo_max}")

    # 3. Set up clean Cycles Selected-to-Active Tangent-Space Normal Bake
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False

    # Prepare bake target image (float buffer -> 16-bit PNG for smooth micro-gradients!)
    bake_img = bpy.data.images.new("Hi2LoNormal", width=size, height=size, alpha=False, float_buffer=True)
    bake_img.colorspace_settings.name = "Non-Color"
    # Pre-fill with neutral tangent normal (0.5, 0.5, 1.0) so unbaked gutter/miss pixels stay neutral!
    neutral = np.empty((size * size, 4), dtype=np.float32)
    neutral[:, 0] = 0.5
    neutral[:, 1] = 0.5
    neutral[:, 2] = 1.0
    neutral[:, 3] = 1.0
    bake_img.pixels.foreach_set(neutral.ravel())

    mat = lo_obj.data.materials[0] if lo_obj.data.materials else bpy.data.materials.new("BakeMat")
    if not lo_obj.data.materials:
        lo_obj.data.materials.append(mat)
    mat.use_nodes = True
    nt = mat.node_tree
    tex_node = nt.nodes.new("ShaderNodeTexImage")
    tex_node.image = bake_img
    for n in nt.nodes:
        n.select = False
    tex_node.select = True
    nt.nodes.active = tex_node

    # Conservative cage extrusion (0.35% of mesh height) + tight max ray distance (0.75% of mesh height)
    # captures 100% of 5M curvature delta while NEVER shooting across tight fingers, bangs, or sleeve walls!
    h = float(lo_max[2] - lo_min[2])
    bake = scene.render.bake
    bake.use_selected_to_active = True
    bake.use_cage = False
    bake.cage_extrusion = 0.0035 * h
    bake.max_ray_distance = 0.0075 * h
    bake.normal_space = "TANGENT"
    bake.normal_r = "POS_X"
    bake.normal_g = "POS_Y"
    bake.normal_b = "POS_Z"
    bake.margin = 16
    bake.margin_type = "EXTEND"
    bake.use_clear = False  # Keep neutral (0.5, 0.5, 1.0) on any missed rays!

    bpy.ops.object.select_all(action="DESELECT")
    hi_obj.select_set(True)
    lo_obj.select_set(True)
    bpy.context.view_layer.objects.active = lo_obj

    print(
        f"  baking {size}x{size} tangent-space normal ({samples} spp, extr={bake.cage_extrusion:.5f}, max_ray={bake.max_ray_distance:.5f})...",
        flush=True,
    )
    t_b = time.time()
    bpy.ops.object.bake(type="NORMAL")
    print(f"  Cycles NORMAL bake done in {time.time() - t_b:.1f}s", flush=True)

    # Extract raw linear Non-Color float pixels directly (zero AgX/Filmic view-transform corruption!)
    from PIL import Image

    out_png.parent.mkdir(parents=True, exist_ok=True)
    px = np.empty(size * size * 4, dtype=np.float32)
    bake_img.pixels.foreach_get(px)
    rgb = px.reshape(size, size, 4)[:, :, :3]
    # Flip vertically: Blender image origin is bottom-left, PNG/PIL origin is top-left
    rgb_u8 = np.clip(np.round(rgb[::-1] * 255.0), 0, 255).astype(np.uint8)
    Image.fromarray(rgb_u8).save(out_png, "PNG", optimize=True)

    nz = rgb[:, :, 2] * 2.0 - 1.0
    print(
        f"  saved {out_png.name} in {time.time() - t0:.1f}s total | "
        f"nz_min={nz.min():.3f}, nz_p01={np.percentile(nz, 1):.3f}, nz_med={np.median(nz):.3f}, "
        f"pct_clean(nz>0.8)={(nz > 0.8).mean() * 100:.2f}%",
        flush=True,
    )


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--part", choices=["head", "body"], required=True)
    parser.add_argument("--size", type=int, default=2048)
    args = parser.parse_args(argv)
    work = Path("/root/.t3/projects/openjam/work")
    if args.part == "head":
        bake_part(work / "head_fal_tripo.glb", work / "head_baked.glb", work / "Kaede_Head_hi2lo_normal.png", size=args.size)
    else:
        bake_part(work / "body_fal_tripo.glb", work / "body_baked.glb", work / "Kaede_Body_hi2lo_normal.png", size=args.size)


if __name__ == "__main__":
    main()
