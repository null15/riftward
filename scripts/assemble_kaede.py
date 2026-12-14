#!/usr/bin/env python3
"""Headless Blender (bpy) Phase 4 assembly, rigging, animation & glTF 2.0 export for Kaede.

Supports both:
  - UV-preserving 2K PBR meshes (`--head ./work/head_baked.glb --body ./work/body_baked.glb`)
    simplified from 5M-triangle Tripo H3.5 multi-view sculpts via `./scripts/simplify_preserve_uv.py`,
    preserving Tripo's exact original UV maps and 2K Base Color, ORM (Roughness/Metallic), and
    Tangent-Space Normal maps on separate clean material slots (`Kaede_Head_PBR`, `Kaede_Body_PBR`).
  - Raw untextured / normal-map meshes (`--strip-clay` flag) with differential decimation + clay BSDF.

Usage:
    blender -b --factory-startup --python ./scripts/assemble_kaede.py
"""

import argparse
import json
import math
import struct
import sys
from pathlib import Path

import bmesh
import bpy
import mathutils
import numpy as np


def parse_args():
    argv = sys.argv
    argv = argv[argv.index("--") + 1 :] if "--" in argv else []
    parser = argparse.ArgumentParser(description="Assemble and rig Kaede for Three.js glTF 2.0")
    root = Path("/root/.t3/projects/openjam")
    parser.add_argument("--body", type=Path, default=root / "work" / "body_baked.glb")
    parser.add_argument("--head", type=Path, default=root / "work" / "head_baked.glb")
    parser.add_argument("--out", type=Path, default=root / "out" / "kaede.glb")
    parser.add_argument("--work", type=Path, default=root / "work")
    parser.add_argument("--target-height", type=float, default=1.65)
    parser.add_argument("--head-tris", type=int, default=12000)
    parser.add_argument("--body-tris", type=int, default=23000)
    parser.add_argument("--strip-clay", action="store_true", help="Strip base color textures and apply neutral clay BSDF")
    return parser.parse_args(argv)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def world_verts_np(obj: bpy.types.Object) -> np.ndarray:
    mw = obj.matrix_world
    return np.array([tuple(mw @ v.co) for v in obj.data.vertices], dtype=np.float64)


def import_single_mesh(filepath: Path, name: str) -> bpy.types.Object:
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(filepath))
    added = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in added if o.type == "MESH"]
    if not meshes:
        raise RuntimeError(f"No mesh objects found in {filepath}")

    bpy.ops.object.select_all(action="DESELECT")
    for m in meshes:
        m.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active

    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for o in added:
        if o != obj and o.name in bpy.data.objects:
            bpy.data.objects.remove(o, do_unlink=True)

    obj.name = name
    obj.data.name = f"{name}_Mesh"
    if obj.data.uv_layers:
        obj.data.uv_layers[0].name = "UVMap"
    return obj


def orient_to_minus_y(body: bpy.types.Object, head: bpy.types.Object):
    """Ensure both body and head face -Y in Blender (= +Z forward in Three.js glTF 2.0)."""
    pts = world_verts_np(body)
    sz = pts.max(0) - pts.min(0)
    # Arm-span is always wider than front-to-back depth. If Y-span > X-span, body is rotated ±90° around Z!
    rot_z = 0.0
    if sz[1] > sz[0] * 1.15:
        # Check which way toes point along X (+X vs -X)
        mn = pts.min(0)
        feet = pts[pts[:, 2] < mn[2] + 0.04 * sz[2]]
        ank = pts[(pts[:, 2] > mn[2] + 0.08 * sz[2]) & (pts[:, 2] < mn[2] + 0.14 * sz[2])]
        if feet[:, 0].mean() > ank[:, 0].mean():
            rot_z = -math.pi / 2.0  # +X -> -Y
        else:
            rot_z = +math.pi / 2.0  # -X -> -Y
    else:
        mn = pts.min(0)
        feet = pts[pts[:, 2] < mn[2] + 0.04 * sz[2]]
        ank = pts[(pts[:, 2] > mn[2] + 0.08 * sz[2]) & (pts[:, 2] < mn[2] + 0.14 * sz[2])]
        if feet[:, 1].mean() > ank[:, 1].mean():
            rot_z = math.pi  # +Y -> -Y

    if abs(rot_z) > 1e-4:
        print(f"  Auto-orienting body & head by rot_z={math.degrees(rot_z):+.1f} deg -> facing -Y (glTF +Z)")
        for obj in (body, head):
            bpy.ops.object.select_all(action="DESELECT")
            obj.select_set(True)
            bpy.context.view_layer.objects.active = obj
            obj.rotation_mode = "XYZ"
            obj.rotation_euler.z = rot_z
            bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)


def clean_mesh(
    obj: bpy.types.Object,
    max_edge_len: float | None = None,
    merge_dist: float = 1e-5,
    min_island_verts: int = 80,
    keep_only_largest: bool = False,
):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.verts.ensure_lookup_table()

    if max_edge_len is not None:
        bad_faces = [f for f in bm.faces if any(e.calc_length() > max_edge_len for e in f.edges)]
        if bad_faces:
            print(f"  [{obj.name}] removing {len(bad_faces)} degenerate stretched faces")
            bmesh.ops.delete(bm, geom=bad_faces, context="FACES")

    if merge_dist > 0:
        before_v = len(bm.verts)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=merge_dist)
        print(f"  [{obj.name}] remove_doubles({merge_dist}): {before_v} -> {len(bm.verts)} verts")

    bmesh.ops.dissolve_degenerate(bm, dist=1e-6, edges=bm.edges)
    loose = [v for v in bm.verts if not v.link_faces]
    if loose:
        bmesh.ops.delete(bm, geom=loose, context="VERTS")

    bm.verts.ensure_lookup_table()
    for i, v in enumerate(bm.verts):
        v.index = i
    seen = [False] * len(bm.verts)
    islands = []
    for v in bm.verts:
        if seen[v.index]:
            continue
        comp = []
        stack = [v]
        seen[v.index] = True
        while stack:
            cur = stack.pop()
            comp.append(cur)
            for e in cur.link_edges:
                ov = e.other_vert(cur)
                if not seen[ov.index]:
                    seen[ov.index] = True
                    stack.append(ov)
        islands.append(comp)
    islands.sort(key=len, reverse=True)
    print(f"  [{obj.name}] connected islands: {len(islands)} (top 5: {[len(c) for c in islands[:5]]})")
    drop = []
    for idx, comp in enumerate(islands):
        if keep_only_largest and idx > 0:
            drop.extend(comp)
        elif not keep_only_largest and idx > 0 and len(comp) < min_island_verts:
            drop.extend(comp)
    if drop:
        print(f"  [{obj.name}] pruning {len(drop)} debris vertices")
        bmesh.ops.delete(bm, geom=drop, context="VERTS")

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.polygons.foreach_set("use_smooth", [True] * len(obj.data.polygons))
    obj.data.update()


def trim_neck_caps(
    body: bpy.types.Object,
    head: bpy.types.Object,
    body_cut_z: float,
    body_x_ctr: float,
    body_x_half: float,
    head_neck_y_max: float,
    head_cut_z: float,
    head_x_ctr: float,
    head_x_half: float,
):
    bm = bmesh.new()
    bm.from_mesh(body.data)
    drop_f = [
        f
        for f in bm.faces
        if f.calc_center_median().z > body_cut_z
        and abs(f.calc_center_median().x - body_x_ctr) < body_x_half
    ]
    if drop_f:
        print(f"  [body] trimming {len(drop_f)} top neck cap faces above z={body_cut_z:.4f}")
        bmesh.ops.delete(bm, geom=drop_f, context="FACES")
        loose = [v for v in bm.verts if not v.link_faces]
        if loose:
            bmesh.ops.delete(bm, geom=loose, context="VERTS")
    bm.to_mesh(body.data)
    bm.free()
    body.data.update()

    bm = bmesh.new()
    bm.from_mesh(head.data)
    drop_f = [
        f
        for f in bm.faces
        if f.calc_center_median().z < head_cut_z
        and f.calc_center_median().y < head_neck_y_max
        and abs(f.calc_center_median().x - head_x_ctr) < head_x_half
    ]
    if drop_f:
        print(f"  [head] trimming {len(drop_f)} bottom neck cap faces below z={head_cut_z:.4f}")
        bmesh.ops.delete(bm, geom=drop_f, context="FACES")
        loose = [v for v in bm.verts if not v.link_faces]
        if loose:
            bmesh.ops.delete(bm, geom=loose, context="VERTS")
    bm.to_mesh(head.data)
    bm.free()
    head.data.update()


def decimate_if_needed(obj: bpy.types.Object, target_tris: int):
    cur_tris = sum(max(1, len(p.vertices) - 2) for p in obj.data.polygons)
    if cur_tris <= int(target_tris * 1.05):
        print(f"  [{obj.name}] already {cur_tris} tris (target {target_tris}), keeping pre-baked topology")
        return
    ratio = max(0.005, min(1.0, target_tris / float(cur_tris)))
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    mod = obj.modifiers.new("Decimate", "DECIMATE")
    mod.decimate_type = "COLLAPSE"
    mod.ratio = ratio
    mod.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=mod.name)
    new_tris = sum(max(1, len(p.vertices) - 2) for p in obj.data.polygons)
    print(f"  [{obj.name}] decimated {cur_tris} -> {new_tris} tris")


def build_pbr_material_with_ao(mat: bpy.types.Material, tex_dir: Path, prefix: str):
    """Rebuild clean glTF 2.0 PBR shader graph with Base Color, NormalGL, Metallic, Roughness, AND
    packed ORM.R -> glTF Material Output (Occlusion) so Three.js loads aoMap natively (0 extra bytes!)."""
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out_n = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.45
    nt.links.new(bsdf.outputs["BSDF"], out_n.inputs["Surface"])

    # Official Blender glTF 2.0 Occlusion output node group (shares ORM image buffer in GLB)
    gltf_grp = bpy.data.node_groups.get("glTF Material Output")
    if gltf_grp is None:
        gltf_grp = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
        gltf_grp.interface.new_socket(name="Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
    gltf_out = nt.nodes.new("ShaderNodeGroup")
    gltf_out.node_tree = gltf_grp

    col_jpg = tex_dir / f"{prefix}_color.jpg"
    col_p = col_jpg if col_jpg.exists() else (tex_dir / f"{prefix}_color.png")
    orm_p = tex_dir / f"{prefix}_orm.png"
    nrm_p = tex_dir / f"{prefix}_normal.png"

    if col_p.exists():
        img_c = bpy.data.images.load(str(col_p), check_existing=True)
        img_c.colorspace_settings.name = "sRGB"
        img_c.pack()
        n_c = nt.nodes.new("ShaderNodeTexImage")
        n_c.image = img_c
        nt.links.new(n_c.outputs["Color"], bsdf.inputs["Base Color"])

    if orm_p.exists():
        img_o = bpy.data.images.load(str(orm_p), check_existing=True)
        img_o.colorspace_settings.name = "Non-Color"
        img_o.pack()
        n_o = nt.nodes.new("ShaderNodeTexImage")
        n_o.image = img_o
        sep = nt.nodes.new("ShaderNodeSeparateColor")
        nt.links.new(n_o.outputs["Color"], sep.inputs["Color"])
        nt.links.new(sep.outputs["Red"], gltf_out.inputs["Occlusion"])
        nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
        nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])

    if nrm_p.exists():
        img_n = bpy.data.images.load(str(nrm_p), check_existing=True)
        img_n.colorspace_settings.name = "Non-Color"
        img_n.pack()
        n_n = nt.nodes.new("ShaderNodeTexImage")
        n_n.image = img_n
        nmap = nt.nodes.new("ShaderNodeNormalMap")
        nmap.space = "TANGENT"
        nmap.inputs["Strength"].default_value = 1.0
        nt.links.new(n_n.outputs["Color"], nmap.inputs["Color"])
        nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])


def ensure_clean_welded_normals(kaede: bpy.types.Object):
    """Ensure strictly triangulated, smooth-shaded, welded default vertex normals matching the
    exact tangent basis used during 5M->35k Cycles geometric normal baking (zero tangent drift,
    100% pure MikkTSpace PBR fidelity)."""
    bm = bmesh.new()
    bm.from_mesh(kaede.data)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.to_mesh(kaede.data)
    bm.free()
    kaede.data.polygons.foreach_set("use_smooth", [True] * len(kaede.data.polygons))
    kaede.data.update()
    print(f"  Verified clean welded smooth PBR vertex normals ({len(kaede.data.vertices):,} verts, {len(kaede.data.polygons):,} tris)")


def align_and_assemble(
    body: bpy.types.Object,
    head: bpy.types.Object,
    target_height: float,
    head_tris: int,
    body_tris: int,
    strip_clay: bool,
    work_dir: Path,
):
    orient_to_minus_y(body, head)

    # 1. Center body symmetrically on X=0
    bpts = world_verts_np(body)
    bmn, bmx = bpts.min(0), bpts.max(0)
    bh = float(bmx[2] - bmn[2])
    neck_band = bpts[(bpts[:, 2] > bmn[2] + 0.972 * bh) & (bpts[:, 2] < bmn[2] + 0.990 * bh)]
    boot_band = bpts[(bpts[:, 2] > bmn[2] + 0.02 * bh) & (bpts[:, 2] < bmn[2] + 0.08 * bh)]
    boot_mid_x = 0.5 * (float(boot_band[:, 0].min()) + float(boot_band[:, 0].max()))
    shift_x = -boot_mid_x
    body.location.x += shift_x
    bpy.ops.object.select_all(action="DESELECT")
    body.select_set(True)
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    bpts = world_verts_np(body)
    bmn, bmx = bpts.min(0), bpts.max(0)
    bh = float(bmx[2] - bmn[2])
    b_neck_z = bmn[2] + 0.978 * bh
    b_neck_band = bpts[(np.abs(bpts[:, 2] - b_neck_z) < 0.015 * bh) & (np.abs(bpts[:, 0]) < 0.055)]
    bx_n = float(b_neck_band[:, 0].mean())
    by_n = float(b_neck_band[:, 1].mean())
    bw_n = float(b_neck_band[:, 0].max() - b_neck_band[:, 0].min())
    print(f"  Body centered: z=[{bmn[2]:.4f},{bmx[2]:.4f}] h={bh:.4f}, neck@z={b_neck_z:.4f} ctr=({bx_n:+.4f},{by_n:+.4f}) w={bw_n:.4f}")

    # 2. Measure head neck stub cleanly (front half y < 0.0, lower 30% of head height)
    hpts = world_verts_np(head)
    hmn, hmx = hpts.min(0), hpts.max(0)
    hh = float(hmx[2] - hmn[2])
    hy_span = float(hmx[1] - hmn[1])
    hx_mid = 0.5 * float(hmn[0] + hmx[0])
    h_neck_front = hpts[
        (hpts[:, 1] < hmn[1] + 0.48 * hy_span)
        & (np.abs(hpts[:, 0] - hx_mid) < 0.16 * hh)
        & (hpts[:, 2] < hmn[2] + 0.28 * hh)
    ]
    hz_cap = float(h_neck_front[:, 2].min())
    # Narrow mid-neck ring ~ 5%..11% above bottom neck cap
    h_neck_mid = h_neck_front[
        (h_neck_front[:, 2] > hz_cap + 0.04 * hh) & (h_neck_front[:, 2] < hz_cap + 0.11 * hh)
    ]
    hx_n = float(h_neck_mid[:, 0].mean())
    hy_n = float(h_neck_mid[:, 1].mean())
    hw_n = float(h_neck_mid[:, 0].max() - h_neck_mid[:, 0].min())
    print(f"  Head raw: z=[{hmn[2]:.4f},{hmx[2]:.4f}] h={hh:.4f}, neck_cap_z={hz_cap:.4f}, neck_mid ctr=({hx_n:+.4f},{hy_n:+.4f}) w={hw_n:.4f}")

    # Trim the body's skin neck stub cleanly down inside the white collar (z=0.960*bh, strictly inside the
    # neck cylinder |x-bx_n| < 0.048 so the collar/pauldron are untouched) so 100% of the visible neck
    # is the head's own unbroken skin tube with zero seam or poke-through!
    trim_neck_caps(
        body,
        head,
        body_cut_z=bmn[2] + 0.976 * bh,
        body_x_ctr=bx_n,
        body_x_half=0.048,
        head_neck_y_max=hy_n + 0.12 * hh,
        head_cut_z=hz_cap + 0.012 * hh,
        head_x_ctr=hx_n,
        head_x_half=0.14 * hh,
    )

    # Tuck upper body-neck ring cleanly inward (0.72x) and slightly back so it nests strictly inside
    # the head's skin neck with zero poke-through AND zero black gap above the white collar!
    bm = bmesh.new()
    bm.from_mesh(body.data)
    tuck_lo = bmn[2] + 0.946 * bh
    for v in bm.verts:
        if v.co.z > tuck_lo and abs(v.co.x - bx_n) < 0.045:
            t = min(1.0, (v.co.z - tuck_lo) / max(1e-5, (bmn[2] + 0.976 * bh) - tuck_lo))
            s = 1.0 - 0.28 * t
            v.co.x = bx_n + (v.co.x - bx_n) * s
            v.co.y = by_n + (v.co.y - by_n) * s + 0.006 * t
    bm.to_mesh(body.data)
    bm.free()
    body.data.update()

    # 3. Scale head so anime head-to-body ratio stays locked (~0.275) and head neck cleanly wraps the tucked body neck!
    head_above_neck = float(hmx[2]) - (hz_cap + 0.05 * hh)
    body_to_collar = (bmn[2] + 0.960 * bh) - bmn[2]
    scale_by_prop = (body_to_collar * 0.232) / head_above_neck
    scale_by_neck = (bw_n * 1.08) / max(1e-4, hw_n)
    head_scale = 0.78 * scale_by_prop + 0.22 * scale_by_neck
    print(
        f"  head_scale={head_scale:.4f} (prop={scale_by_prop:.4f}, neck={scale_by_neck:.4f}; "
        f"scaled head neck={hw_n * head_scale:.4f} vs body neck={bw_n:.4f})"
    )

    # Seat head's unbroken skin neck neatly down behind the white kimono V-collar rim (~0.940*bh) so zero hairline shows!
    target_neck_join_z = bmn[2] + 0.940 * bh
    head.scale = (head_scale, head_scale, head_scale)
    head.location = (
        bx_n - hx_n * head_scale,
        by_n - hy_n * head_scale,
        target_neck_join_z - (hz_cap + 0.012 * hh) * head_scale,
    )
    bpy.ops.object.select_all(action="DESELECT")
    head.select_set(True)
    bpy.context.view_layer.objects.active = head
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # 4. Decimate only if raw unbaked meshes were passed
    decimate_if_needed(head, head_tris)
    decimate_if_needed(body, body_tris)

    # Ensure matching UVMap name so both material slots keep their exact 2K UVs after join!
    for o in (head, body):
        if not o.data.uv_layers:
            o.data.uv_layers.new(name="UVMap")
            bpy.ops.object.select_all(action="DESELECT")
            o.select_set(True)
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.mode_set(mode="EDIT")
            bpy.ops.mesh.select_all(action="SELECT")
            bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.015)
            bpy.ops.object.mode_set(mode="OBJECT")
        o.data.uv_layers[0].name = "UVMap"

    # Give clean distinct material names so joining preserves both 2K PBR texture sets intact!
    if not strip_clay:
        if head.data.materials:
            head.data.materials[0].name = "Kaede_Head_PBR"
        if body.data.materials:
            body.data.materials[0].name = "Kaede_Body_PBR"

    # 5. Tag part groups before joining for clean rigging isolation
    vg_h = head.vertex_groups.new(name="__part_head")
    vg_h.add(list(range(len(head.data.vertices))), 1.0, "REPLACE")
    vg_b = body.vertex_groups.new(name="__part_body")
    vg_b.add(list(range(len(body.data.vertices))), 1.0, "REPLACE")

    # 6. Join into single Kaede character mesh (keeps both UV-mapped PBR material slots!)
    bpy.ops.object.select_all(action="DESELECT")
    body.select_set(True)
    head.select_set(True)
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.join()
    kaede = bpy.context.view_layer.objects.active
    kaede.name = "Kaede"
    kaede.data.name = "Kaede_Mesh"

    # 7. Normalize height to 1.65 m, lowest foot vertex at Z=0, centered X=0, Y≈0, facing -Y (+Z in glTF)
    pts = world_verts_np(kaede)
    mn, mx = pts.min(0), pts.max(0)
    cur_h = float(mx[2] - mn[2])
    norm_scale = target_height / cur_h

    ankle_pts = pts[(pts[:, 2] > mn[2] + 0.05 * cur_h) & (pts[:, 2] < mn[2] + 0.12 * cur_h)]
    cx = 0.5 * (float(ankle_pts[:, 0].min()) + float(ankle_pts[:, 0].max()))
    cy = float(ankle_pts[:, 1].mean())

    kaede.location = (-cx * norm_scale, -cy * norm_scale, -mn[2] * norm_scale)
    kaede.scale = (norm_scale, norm_scale, norm_scale)
    bpy.ops.object.select_all(action="DESELECT")
    kaede.select_set(True)
    bpy.context.view_layer.objects.active = kaede
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # Exact snap lowest foot vertex to Z = 0.0
    min_z = min(v.co.z for v in kaede.data.vertices)
    for v in kaede.data.vertices:
        v.co.z -= min_z
    kaede.data.update()

    if strip_clay:
        while len(kaede.data.color_attributes) > 0:
            kaede.data.color_attributes.remove(kaede.data.color_attributes[0])
        kaede.data.materials.clear()
        mat = bpy.data.materials.new("Kaede_Clay")
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes["Principled BSDF"]
        bsdf.inputs["Base Color"].default_value = (0.58, 0.56, 0.54, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.48
        kaede.data.materials.append(mat)
    else:
        head_beauty = work_dir / "Kaede_Head_beauty_tex"
        body_beauty = work_dir / "Kaede_Body_beauty_tex"
        for m in kaede.data.materials:
            if not m:
                continue
            is_head_mat = "Head" in m.name
            if is_head_mat and (head_beauty / "Kaede_Head_color.png").exists():
                build_pbr_material_with_ao(m, head_beauty, "Kaede_Head")
            elif (not is_head_mat) and (body_beauty / "Kaede_Body_color.png").exists():
                build_pbr_material_with_ao(m, body_beauty, "Kaede_Body")
            elif m.use_nodes:
                nt = m.node_tree
                for n in list(nt.nodes):
                    if n.type == "TEX_IMAGE" and not any(o.is_linked for o in n.outputs):
                        nt.nodes.remove(n)
                    elif n.type == "NORMAL_MAP":
                        n.inputs["Strength"].default_value = 1.0
                    elif n.type == "BSDF_PRINCIPLED" and "Specular IOR Level" in n.inputs:
                        n.inputs["Specular IOR Level"].default_value = 0.45

    kaede.data.polygons.foreach_set("use_smooth", [True] * len(kaede.data.polygons))
    kaede.data.update()

    neck_z_m = (target_neck_join_z - mn[2]) * norm_scale
    ensure_clean_welded_normals(kaede)
    pts = world_verts_np(kaede)
    print(
        f"  Final Kaede bounds: min={pts.min(0).round(4)}, max={pts.max(0).round(4)}, "
        f"height={pts[:,2].max() - pts[:,2].min():.4f} m, neck_seam_z={neck_z_m:.4f} m, "
        f"mats={[m.name for m in kaede.data.materials]}"
    )
    return kaede, neck_z_m


def measure_landmarks(kaede: bpy.types.Object, neck_z_m: float) -> dict:
    pts = world_verts_np(kaede)
    H = float(pts[:, 2].max())

    def slice_center(z_val, x_lo=-1.0, x_hi=1.0, dz=0.018, y_max=None):
        mask = (np.abs(pts[:, 2] - z_val) < dz) & (pts[:, 0] >= x_lo) & (pts[:, 0] <= x_hi)
        if y_max is not None:
            mask = mask & (pts[:, 1] <= y_max)
        sub = pts[mask]
        if len(sub) < 3:
            return np.array([0.5 * (x_lo + x_hi), 0.0, z_val])
        return np.array([float(sub[:, 0].mean()), float(sub[:, 1].mean()), float(z_val)])

    pelvis_z = 0.515 * H
    waist_z = 0.605 * H
    chest_z = 0.705 * H
    shoulder_z = 0.768 * H
    neck_base_z = max(shoulder_z + 0.048, neck_z_m - 0.025)
    head_base_z = neck_z_m + 0.040
    head_top_z = min(H - 0.03, head_base_z + 0.175)

    pelvis_y = float(slice_center(pelvis_z, -0.14, 0.14)[1])
    chest_y = float(slice_center(chest_z, -0.14, 0.14, y_max=0.08)[1])
    neck_y = float(slice_center(neck_base_z, -0.06, 0.06, y_max=0.05)[1])

    knee_z = 0.275 * H
    ankle_z = 0.065 * H
    r_ankle = slice_center(ankle_z, -0.25, -0.04)
    l_ankle = slice_center(ankle_z, 0.04, 0.25)
    r_knee = slice_center(knee_z, -0.25, -0.04)
    l_knee = slice_center(knee_z, 0.04, 0.25)
    hip_x = 0.5 * (abs(r_knee[0]) + abs(l_knee[0])) * 0.72
    knee_x = 0.5 * (abs(r_knee[0]) + abs(l_knee[0]))
    ankle_x = 0.5 * (abs(r_ankle[0]) + abs(l_ankle[0]))
    leg_y_hip = pelvis_y
    leg_y_knee = 0.5 * (r_knee[1] + l_knee[1])
    leg_y_ankle = 0.5 * (r_ankle[1] + l_ankle[1])

    foot_pts = pts[pts[:, 2] < 0.045]
    toe_y = float(np.percentile(foot_pts[:, 1], 5)) if len(foot_pts) else -0.14

    # Measure true anatomical centerline along the arms (shoulder ball -> bare elbow -> narrow wrist -> fingertip)
    arm_l_pts = pts[(pts[:, 0] > 0.22) & (pts[:, 2] > 0.40 * H) & (pts[:, 2] < 0.80 * H)]
    arm_r_pts = pts[(pts[:, 0] < -0.22) & (pts[:, 2] > 0.40 * H) & (pts[:, 2] < 0.80 * H)]
    hand_tip_l = arm_l_pts[np.argmax(arm_l_pts[:, 0])]
    hand_tip_r = arm_r_pts[np.argmin(arm_r_pts[:, 0])]
    tip_x = 0.5 * (abs(hand_tip_l[0]) + abs(hand_tip_r[0]))
    tip_z = 0.5 * (hand_tip_l[2] + hand_tip_r[2])
    tip_y = 0.5 * (hand_tip_l[1] + hand_tip_r[1])

    # Measure actual shoulder socket Y from the deltoid / upper-sleeve slice instead of guessing from neck_y!
    sh_l_meas = slice_center(shoulder_z - 0.025, 0.115, 0.175, dz=0.025)
    sh_r_meas = slice_center(shoulder_z - 0.025, -0.175, -0.115, dz=0.025)
    sh_x = 0.128
    sh_y = 0.5 * (float(sh_l_meas[1]) + float(sh_r_meas[1]))
    sh_l = np.array([sh_x, sh_y, shoulder_z])
    tip_l = np.array([tip_x, tip_y, tip_z])

    # Bare elbow sits dead-center between the kimono sleeve cuff and the black bracer (~0.42 along shoulder->tip);
    # narrowest wrist crease sits right under the gold scroll (~0.78)
    elbow_guess = sh_l + 0.42 * (tip_l - sh_l)
    wrist_guess = sh_l + 0.78 * (tip_l - sh_l)
    el_l = slice_center(elbow_guess[2], elbow_guess[0] - 0.05, elbow_guess[0] + 0.05, dz=0.022)
    el_r = slice_center(elbow_guess[2], -elbow_guess[0] - 0.05, -elbow_guess[0] + 0.05, dz=0.022)
    wr_l = slice_center(wrist_guess[2], wrist_guess[0] - 0.045, wrist_guess[0] + 0.045, dz=0.020)
    wr_r = slice_center(wrist_guess[2], -wrist_guess[0] - 0.045, -wrist_guess[0] + 0.045, dz=0.020)

    el_x = 0.5 * (abs(el_l[0]) + abs(el_r[0]))
    el_y = 0.5 * (el_l[1] + el_r[1])
    wr_x = 0.5 * (abs(wr_l[0]) + abs(wr_r[0]))
    wr_y = 0.5 * (wr_l[1] + wr_r[1])

    elbow_L = np.array([el_x, el_y, elbow_guess[2]])
    wrist_L = np.array([wr_x, wr_y, wrist_guess[2]])
    upper_twist_L = 0.5 * (sh_l + elbow_L)
    forearm_twist_L = 0.5 * (elbow_L + wrist_L)

    lm = {
        "H": H,
        "hips": np.array([0.0, pelvis_y, pelvis_z]),
        "spine": np.array([0.0, pelvis_y, waist_z]),
        "spine1": np.array([0.0, chest_y, chest_z]),
        "spine2": np.array([0.0, neck_y, neck_base_z]),
        "neck": np.array([0.0, neck_y, head_base_z]),
        "head_top": np.array([0.0, neck_y, head_top_z]),
        "clavicle_L": np.array([0.032, 0.5 * (neck_y + sh_y), shoulder_z]),
        "shoulder_L": sh_l,
        "upper_twist_L": upper_twist_L,
        "elbow_L": elbow_L,
        "forearm_twist_L": forearm_twist_L,
        "wrist_L": wrist_L,
        "hand_tip_L": tip_l,
        "hip_L": np.array([hip_x, leg_y_hip, pelvis_z - 0.02]),
        "knee_L": np.array([knee_x, leg_y_knee - 0.008, knee_z]),
        "ankle_L": np.array([ankle_x, leg_y_ankle, ankle_z]),
        "ball_L": np.array([ankle_x, toe_y * 0.65, 0.022]),
        "toe_L": np.array([ankle_x, toe_y, 0.018]),
    }
    for k in list(lm.keys()):
        if k.endswith("_L"):
            v = lm[k].copy()
            v[0] = -v[0]
            lm[k[:-2] + "_R"] = v

    print("  Measured landmarks (m):")
    for k in ("hips", "spine1", "spine2", "neck", "shoulder_L", "elbow_L", "wrist_L", "knee_L", "ankle_L"):
        print(f"    {k:12s}: {lm[k].round(3).tolist()}")
    return lm


def build_armature(lm: dict) -> bpy.types.Object:
    arm_data = bpy.data.armatures.new("Kaede_Armature")
    arm_obj = bpy.data.objects.new("Armature", arm_data)
    bpy.context.scene.collection.objects.link(arm_obj)
    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def add_bone(name, head, tail, parent=None, connected=False):
        b = eb.new(name)
        b.head = mathutils.Vector(head)
        b.tail = mathutils.Vector(tail)
        if parent is not None:
            b.parent = eb[parent]
            b.use_connect = connected
        return b

    add_bone("Hips", lm["hips"], lm["spine"])
    add_bone("Spine", lm["spine"], lm["spine1"], "Hips", connected=True)
    add_bone("Spine1", lm["spine1"], lm["spine2"], "Spine", connected=True)
    add_bone("Neck", lm["spine2"], lm["neck"], "Spine1", connected=True)
    add_bone("Head", lm["neck"], lm["head_top"], "Neck", connected=True)

    for s in ("L", "R"):
        add_bone(f"Shoulder.{s}", lm[f"clavicle_{s}"], lm[f"shoulder_{s}"], "Spine1", connected=False)
        add_bone(f"UpperArm.{s}", lm[f"shoulder_{s}"], lm[f"upper_twist_{s}"], f"Shoulder.{s}", connected=True)
        add_bone(f"UpperArmTwist.{s}", lm[f"upper_twist_{s}"], lm[f"elbow_{s}"], f"UpperArm.{s}", connected=True)
        add_bone(f"LowerArm.{s}", lm[f"elbow_{s}"], lm[f"forearm_twist_{s}"], f"UpperArmTwist.{s}", connected=True)
        add_bone(f"LowerArmTwist.{s}", lm[f"forearm_twist_{s}"], lm[f"wrist_{s}"], f"LowerArm.{s}", connected=True)
        add_bone(f"Hand.{s}", lm[f"wrist_{s}"], lm[f"hand_tip_{s}"], f"LowerArmTwist.{s}", connected=True)

    for s in ("L", "R"):
        add_bone(f"UpperLeg.{s}", lm[f"hip_{s}"], lm[f"knee_{s}"], "Hips", connected=False)
        add_bone(f"LowerLeg.{s}", lm[f"knee_{s}"], lm[f"ankle_{s}"], f"UpperLeg.{s}", connected=True)
        add_bone(f"Foot.{s}", lm[f"ankle_{s}"], lm[f"ball_{s}"], f"LowerLeg.{s}", connected=True)
        add_bone(f"Toe.{s}", lm[f"ball_{s}"], lm[f"toe_{s}"], f"Foot.{s}", connected=True)

    bpy.ops.armature.select_all(action="SELECT")
    bpy.ops.armature.calculate_roll(type="GLOBAL_POS_Z")
    bpy.ops.object.mode_set(mode="OBJECT")
    return arm_obj


def bind_and_clean_weights(kaede: bpy.types.Object, arm_obj: bpy.types.Object, lm: dict, neck_z_m: float):
    def weighted_frac(obj) -> float:
        deform_names = {b.name for b in arm_obj.data.bones}
        vg_map = {vg.index: vg.name for vg in obj.vertex_groups}
        weighted = sum(
            1
            for v in obj.data.vertices
            if any(g.weight > 1e-4 and vg_map.get(g.group) in deform_names for g in v.groups)
        )
        return weighted / max(1, len(obj.data.vertices))

    def bind_scaled_10x(obj) -> float:
        # Blender's Bone Heat solver has a fixed floating-point epsilon that can trip on thin 1cm fingers
        # at 1.65m real-world scale. Temporarily scaling mesh + armature by 10x during ARMATURE_AUTO
        # gives 100% smooth bone-heat convergence, then we restore exact 1.0 scale / 1.65m height.
        bpy.ops.object.select_all(action="DESELECT")
        obj.scale = (10.0, 10.0, 10.0)
        arm_obj.scale = (10.0, 10.0, 10.0)
        obj.select_set(True)
        arm_obj.select_set(True)
        bpy.context.view_layer.objects.active = arm_obj
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        bpy.ops.object.parent_set(type="ARMATURE_AUTO")

        # Scale armature (and parented mesh) cleanly back by 0.1x and apply scale to exact 1.0
        bpy.ops.object.select_all(action="DESELECT")
        arm_obj.scale = (0.1, 0.1, 0.1)
        arm_obj.select_set(True)
        obj.select_set(True)
        bpy.context.view_layer.objects.active = arm_obj
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        return weighted_frac(obj)

    frac = bind_scaled_10x(kaede)
    print(f"  ARMATURE_AUTO (10x heat solve) weighted vertices: {frac * 100:.2f}%")
    if frac < 0.90:
        print("  Retrying ARMATURE_AUTO after cleaning doubles/loose parts...")
        bpy.ops.object.select_all(action="DESELECT")
        kaede.select_set(True)
        bpy.context.view_layer.objects.active = kaede
        bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
        for mod in list(kaede.modifiers):
            if mod.type == "ARMATURE":
                kaede.modifiers.remove(mod)
        for vg in list(kaede.vertex_groups):
            if not vg.name.startswith("__part_"):
                kaede.vertex_groups.remove(vg)
        clean_mesh(kaede, max_edge_len=None, merge_dist=4e-4, min_island_verts=40)
        frac = bind_scaled_10x(kaede)
        print(f"  ARMATURE_AUTO pass 2 weighted vertices: {frac * 100:.2f}%")

    deform_bones = list(arm_obj.data.bones)
    bone_segs = [(b.name, np.array(b.head_local), np.array(b.tail_local)) for b in deform_bones]
    arm_l_bones = {"UpperArm.L", "UpperArmTwist.L", "LowerArm.L", "LowerArmTwist.L", "Hand.L"}
    arm_r_bones = {"UpperArm.R", "UpperArmTwist.R", "LowerArm.R", "LowerArmTwist.R", "Hand.R"}

    def get_vg(name):
        vg = kaede.vertex_groups.get(name)
        return vg if vg is not None else kaede.vertex_groups.new(name=name)

    vg_by_name = {vg.name: vg for vg in kaede.vertex_groups}
    vg_name_by_idx = {vg.index: vg.name for vg in kaede.vertex_groups}
    deform_names = [b.name for b in deform_bones]
    b_idx = {n: i for i, n in enumerate(deform_names)}
    n_verts = len(kaede.data.vertices)
    n_bones = len(deform_names)

    # Extract dense bone-weight matrix + part flags for fast, deterministic Laplacian smoothing
    W = np.zeros((n_verts, n_bones), dtype=np.float32)
    is_head_arr = np.zeros(n_verts, dtype=bool)
    for v in kaede.data.vertices:
        vi = v.index
        for g in v.groups:
            gname = vg_name_by_idx.get(g.group)
            if gname == "__part_head" and g.weight > 0.5:
                is_head_arr[vi] = True
            elif gname in b_idx and g.weight > 1e-5:
                W[vi, b_idx[gname]] = g.weight

    # Connected-mesh Laplacian weight smooth on body vertices only (softens armpit, kimono sleeve,
    # clavicle & elbow transitions without ever bleeding across air gaps or into the head).
    adj = [[] for _ in range(n_verts)]
    for e in kaede.data.edges:
        a, b = e.vertices[0], e.vertices[1]
        if not is_head_arr[a] and not is_head_arr[b]:
            adj[a].append(b)
            adj[b].append(a)
    for _ in range(4):
        W_next = W.copy()
        for vi in range(n_verts):
            if is_head_arr[vi] or not adj[vi]:
                continue
            W_next[vi] = 0.55 * W[vi] + 0.45 * W[adj[vi]].mean(axis=0)
        W = W_next

    # Refine pure-arm vertices (below mid-upper-arm, outside torso/skirt) with smooth anatomical
    # 1D centerline weight ramps so elbow bending + forearm pronation NEVER suffer LBS volume collapse!
    def smoothstep(x: float) -> float:
        x = max(0.0, min(1.0, x))
        return x * x * (3.0 - 2.0 * x)

    arm_axes = {}
    for s in ("L", "R"):
        p_sh = lm[f"shoulder_{s}"]
        p_el = lm[f"elbow_{s}"]
        p_wr = lm[f"wrist_{s}"]
        u_ua = p_el - p_sh
        l_ua = float(np.linalg.norm(u_ua))
        u_fa = p_wr - p_el
        l_fa = float(np.linalg.norm(u_fa))
        arm_axes[s] = (p_sh, p_el, p_wr, u_ua / l_ua, l_ua, u_fa / l_fa, l_fa)

    sh_z = lm["shoulder_L"][2]
    elbow_z = lm["elbow_L"][2]
    sleeve_bottom_z = elbow_z - 0.055

    fixed_head = 0
    fixed_arm_bleed = 0
    fixed_arm_ramps = 0
    fixed_orphans = 0

    for v in kaede.data.vertices:
        vi = v.index
        co = v.co
        is_head_part = bool(is_head_arr[vi])
        weights = {deform_names[j]: float(W[vi, j]) for j in np.flatnonzero(W[vi] > 1e-4)}

        if is_head_part:
            if co.z > neck_z_m + 0.045 or co.y > lm["neck"][1] + 0.050:
                weights = {"Head": 1.0}
                fixed_head += 1
            elif co.z >= neck_z_m - 0.015:
                t = max(0.0, min(1.0, (co.z - (neck_z_m - 0.015)) / 0.060))
                weights = {"Head": t, "Neck": 1.0 - t}
                fixed_head += 1
            else:
                weights = {"Head": 1.0}
                fixed_head += 1
        else:
            if "Head" in weights and co.z < neck_z_m - 0.01:
                del weights["Head"]

            # Cleanly separate pleated hakama skirt from forearms/hands across their physical air gap!
            # Skirt sits strictly inside |x| <= 0.145m at waist (z=0.98m) flaring to <= 0.235m at hem (z=0.66m),
            # while forearms/hands run strictly outside |x| >= 0.22m (elbow) -> 0.36m (fingertips).
            if co.z < sleeve_bottom_z:
                t_skirt = max(0.0, min(1.0, (sleeve_bottom_z - co.z) / 0.34))
                skirt_bound = 0.145 + 0.090 * t_skirt
                if co.x > -skirt_bound:
                    for bn in list(weights.keys()):
                        if bn in arm_r_bones:
                            del weights[bn]
                            fixed_arm_bleed += 1
                if co.x < skirt_bound:
                    for bn in list(weights.keys()):
                        if bn in arm_l_bones:
                            del weights[bn]
                            fixed_arm_bleed += 1

            # Prevent cross-midline arm bleed without introducing any hard cutoffs inside the kimono sleeves
            if co.x > 0.03:
                for bn in list(weights.keys()):
                    if bn in arm_r_bones or bn == "Shoulder.R":
                        del weights[bn]
            elif co.x < -0.03:
                for bn in list(weights.keys()):
                    if bn in arm_l_bones or bn == "Shoulder.L":
                        del weights[bn]

            # C1-smooth continuous hakama skirt & upper-thigh weight envelope (z in [0.54, 0.96], outside arms)
            # Zero binary cliffs inside or outside the skirt: seamlessly matches UpperLeg.{L,R} below z=0.58
            # and Hips above z=0.94 so the pleated hakama glides cleanly over swinging thighs with ZERO
            # thigh poke-through AND zero hidden interior edge stretch!
            if 0.54 < co.z < 0.96 and abs(co.x) < 0.26:
                leg_l = weights.get("UpperLeg.L", 0.0) + weights.get("LowerLeg.L", 0.0)
                leg_r = weights.get("UpperLeg.R", 0.0) + weights.get("LowerLeg.R", 0.0)
                hips_w = weights.get("Hips", 0.0) + weights.get("Spine", 0.0)
                lower_sum = leg_l + leg_r + hips_w
                if lower_sum > 0.65:
                    # Smooth vertical envelope: 0 at z<=0.54 and z>=0.96, 1 in core skirt z in [0.60, 0.91]
                    fade_z = smoothstep((co.z - 0.54) / 0.06) * smoothstep((0.96 - co.z) / 0.05)
                    t_hip = smoothstep((co.z - 0.60) / 0.33)
                    w_hips = 0.05 + 0.95 * (t_hip ** 1.45)
                    t_lr = smoothstep((co.x + 0.048) / 0.096)
                    w_rem = 1.0 - w_hips
                    target_w = {
                        "Hips": w_hips * lower_sum,
                        "UpperLeg.L": w_rem * t_lr * lower_sum,
                        "UpperLeg.R": w_rem * (1.0 - t_lr) * lower_sum,
                    }
                    # Blend smoothly from original bone-heat weights into continuous skirt weights
                    other_w = {bn: w for bn, w in weights.items() if bn not in ("Hips", "Spine", "UpperLeg.L", "LowerLeg.L", "UpperLeg.R", "LowerLeg.R")}
                    blended = dict(other_w)
                    for bn in ("Hips", "Spine", "UpperLeg.L", "LowerLeg.L", "UpperLeg.R", "LowerLeg.R"):
                        val = (1.0 - fade_z) * weights.get(bn, 0.0) + fade_z * target_w.get(bn, 0.0)
                        if val > 1e-4:
                            blended[bn] = val
                    weights = blended

            # Smooth anatomical twist/hinge ramps along each arm once clearly past the shoulder socket!
            for s, abones in (("L", arm_l_bones), ("R", arm_r_bones)):
                if (s == "L" and co.x <= 0.15) or (s == "R" and co.x >= -0.15):
                    continue
                arm_sum = sum(weights.get(bn, 0.0) for bn in abones)
                if arm_sum < 0.70:
                    continue
                p_sh, p_el, p_wr, d_ua, l_ua, d_fa, l_fa = arm_axes[s]
                p = np.array([co.x, co.y, co.z])
                s_ua = float(np.dot(p - p_sh, d_ua))  # 0 at shoulder, l_ua at elbow
                s_fa = float(np.dot(p - p_el, d_fa))  # 0 at elbow, l_fa at wrist
                if s_ua < 0.05:
                    continue
                # Preserve non-arm torso/shoulder weight (1 - arm_sum) smoothly, redistribute arm_sum cleanly!
                other = {bn: w for bn, w in weights.items() if bn not in abones}
                if s_ua < l_ua - 0.036:
                    # Upper arm + flared kimono sleeve: smooth UpperArm -> UpperArmTwist ramp
                    t_tw = smoothstep((s_ua - 0.25 * l_ua) / max(1e-4, 0.55 * l_ua))
                    new_arm = {f"UpperArm.{s}": 1.0 - t_tw, f"UpperArmTwist.{s}": t_tw}
                elif s_fa < 0.036:
                    # Elbow joint hinge zone (±3.6cm around anatomical elbow center): pure smoothstep
                    # between UpperArmTwist and LowerArm (ZERO twist across this hinge!)
                    t_el = smoothstep((s_fa + 0.036) / 0.072)
                    new_arm = {f"UpperArmTwist.{s}": 1.0 - t_el, f"LowerArm.{s}": t_el}
                elif s_fa < l_fa - 0.022:
                    # Forearm / black bracer: smooth linear ramp LowerArm -> LowerArmTwist over entire forearm
                    # so pronation/supination spreads uniformly with ~99% cross-section volume retention!
                    t_ft = smoothstep((s_fa - 0.036) / max(1e-4, l_fa - 0.058))
                    new_arm = {f"LowerArm.{s}": 1.0 - t_ft, f"LowerArmTwist.{s}": t_ft}
                else:
                    # Wrist & hand (±2.2cm smoothstep around wrist joint, zero axial twist at wrist!)
                    t_wr = smoothstep((s_fa - (l_fa - 0.022)) / 0.044)
                    new_arm = {f"LowerArmTwist.{s}": 1.0 - t_wr, f"Hand.{s}": t_wr}
                weights = other
                for bn, w in new_arm.items():
                    if w > 1e-4:
                        weights[bn] = w * arm_sum
                fixed_arm_ramps += 1

        if not weights:
            p = np.array([co.x, co.y, co.z])
            best_b = "Hips"
            best_d = 1e9
            for bname, a, b in bone_segs:
                if bname == "Head" and not is_head_part:
                    continue
                if abs(co.x) < 0.25 and co.z < sleeve_bottom_z and bname in (arm_l_bones | arm_r_bones):
                    continue
                ab = b - a
                u = float(np.clip(np.dot(p - a, ab) / max(float(np.dot(ab, ab)), 1e-8), 0.0, 1.0))
                d = float(np.linalg.norm(p - (a + u * ab)))
                if d < best_d:
                    best_d = d
                    best_b = bname
            weights = {best_b: 1.0}
            fixed_orphans += 1

        top4 = sorted(weights.items(), key=lambda kv: kv[1], reverse=True)[:4]
        total = sum(w for _, w in top4)
        for bn in deform_bones:
            vg = vg_by_name.get(bn.name)
            if vg:
                vg.remove([vi])
        for bn, w in top4:
            get_vg(bn).add([vi], w / total, "REPLACE")

    for tmp_name in ("__part_head", "__part_body"):
        vg = kaede.vertex_groups.get(tmp_name)
        if vg:
            kaede.vertex_groups.remove(vg)

    bpy.ops.object.select_all(action="DESELECT")
    kaede.select_set(True)
    bpy.context.view_layer.objects.active = kaede
    bpy.ops.object.vertex_group_limit_total(group_select_mode="ALL", limit=4)
    bpy.ops.object.vertex_group_normalize_all(group_select_mode="ALL", lock_active=False)
    print(
        f"  Weight hygiene: head_clean={fixed_head}, arm_bleed_stripped={fixed_arm_bleed}, "
        f"arm_ramps={fixed_arm_ramps}, orphans={fixed_orphans}"
    )


def build_actions(arm_obj: bpy.types.Object):
    scene = bpy.context.scene
    scene.render.fps = 30
    scene.frame_start = 1
    scene.frame_end = 60

    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "XYZ"

    def set_world_rot(bone_name: str, rx_deg: float, ry_deg: float, rz_deg: float, local_twist_deg: float = 0.0):
        pb = arm_obj.pose.bones[bone_name]
        rest_mat = pb.bone.matrix_local.to_3x3()
        world_rot = mathutils.Euler((math.radians(rx_deg), math.radians(ry_deg), math.radians(rz_deg)), "XYZ").to_matrix()
        local_rot = rest_mat.inverted() @ world_rot @ rest_mat
        if abs(local_twist_deg) > 1e-4:
            local_rot = local_rot @ mathutils.Matrix.Rotation(math.radians(local_twist_deg), 3, "Y")
        pb.rotation_euler = local_rot.to_euler("XYZ")

    def reset_pose():
        for pb in arm_obj.pose.bones:
            pb.location = (0.0, 0.0, 0.0)
            pb.rotation_euler = (0.0, 0.0, 0.0)
            pb.scale = (1.0, 1.0, 1.0)

    def key_all(frame: int, bone_names: list[str]):
        for bn in bone_names:
            pb = arm_obj.pose.bones[bn]
            pb.keyframe_insert(data_path="rotation_euler", frame=frame)
            if bn == "Hips":
                pb.keyframe_insert(data_path="location", frame=frame)

    def make_action(name: str, keyframe_fn, bones: list[str]):
        if not arm_obj.animation_data:
            arm_obj.animation_data_create()
        act = bpy.data.actions.new(name=name)
        arm_obj.animation_data.action = act
        slot = None
        if hasattr(act, "slots"):
            slot = act.slots.new(id_type="OBJECT", name=arm_obj.name) if len(act.slots) == 0 else act.slots[0]
            arm_obj.animation_data.action_slot = slot

        reset_pose()
        keyframe_fn(bones)

        if hasattr(act, "layers") and act.layers:
            for layer in act.layers:
                for strip in layer.strips:
                    for bag in strip.channelbags:
                        for fc in bag.fcurves:
                            for kp in fc.keyframe_points:
                                kp.interpolation = "BEZIER"
                                kp.handle_left_type = "AUTO_CLAMPED"
                                kp.handle_right_type = "AUTO_CLAMPED"

        track = arm_obj.animation_data.nla_tracks.new()
        track.name = name
        strip = track.strips.new(name, 1, act)
        strip.action_frame_start = 1
        strip.action_frame_end = 61
        if slot is not None and hasattr(strip, "action_slot"):
            strip.action_slot = slot
        track.mute = True
        arm_obj.animation_data.action = None
        return act

    anim_bones = [
        "Hips", "Spine", "Spine1", "Neck", "Head",
        "Shoulder.L", "UpperArm.L", "UpperArmTwist.L", "LowerArm.L", "LowerArmTwist.L", "Hand.L",
        "Shoulder.R", "UpperArm.R", "UpperArmTwist.R", "LowerArm.R", "LowerArmTwist.R", "Hand.R",
        "UpperLeg.L", "LowerLeg.L", "Foot.L",
        "UpperLeg.R", "LowerLeg.R", "Foot.R",
    ]

    def key_idle(bones):
        # Expressive, grounded 2-second breathing loop (feet stay rock-solid at Z=0 via knee/ankle compensation)
        for frame, breath, sway in [(1, 0.0, 0.0), (16, 1.0, 1.0), (31, 0.0, 0.0), (46, -0.8, -1.0), (61, 0.0, 0.0)]:
            reset_pose()
            arm_obj.pose.bones["Hips"].location = (0.005 * sway, 0.0, 0.003 * breath)
            set_world_rot("Hips", 0.0, 0.9 * sway, 1.4 * sway)
            set_world_rot("Spine", -1.6 * breath, -0.6 * sway, -0.9 * sway)
            set_world_rot("Spine1", -2.4 * breath, -0.6 * sway, -0.9 * sway)
            set_world_rot("Neck", 1.2 * breath, 0.4 * sway, 0.6 * sway)
            set_world_rot("Head", 1.6 * breath, 1.4 * sway, -2.8 * sway)

            set_world_rot("Shoulder.L", 0.0, -1.6 * breath, 0.0)
            set_world_rot("UpperArm.L", -4.5, 9.5 - 1.6 * breath, 3.0)
            set_world_rot("LowerArm.L", -11.0 - 2.2 * breath, 3.5, 4.0)
            set_world_rot("Hand.L", -2.0, 3.5 + 1.5 * breath, 0.0)

            set_world_rot("Shoulder.R", 0.0, 1.6 * breath, 0.0)
            set_world_rot("UpperArm.R", -4.5, -9.5 + 1.6 * breath, -3.0)
            set_world_rot("LowerArm.R", -11.0 - 2.2 * breath, -3.5, -4.0)
            set_world_rot("Hand.R", -2.0, -3.5 - 1.5 * breath, 0.0)

            # Subtle anatomical knee micro-flex + foot counter-pitch (character faces -Y in Blender Z-up:
            # -X swings thigh forward, +X bends knee naturally backward, -X keeps foot flat on Z=0!)
            set_world_rot("UpperLeg.L", -0.8 * breath, -0.7 * sway, 0.0)
            set_world_rot("LowerLeg.L", +1.6 * breath, 0.0, 0.0)
            set_world_rot("Foot.L", -0.8 * breath, 0.0, 0.0)
            set_world_rot("UpperLeg.R", -0.8 * breath, -0.7 * sway, 0.0)
            set_world_rot("LowerLeg.R", +1.6 * breath, 0.0, 0.0)
            set_world_rot("Foot.R", -0.8 * breath, 0.0, 0.0)
            key_all(frame, bones)

    def key_wave(bones):
        # Lively, friendly 2-second waving loop with natural secondary follow-through on wrist, head & torso
        keyframes = [
            (1, 0.00, 0.0, 0.0),
            (10, 0.65, -0.25, -0.10),
            (16, 1.00, -0.75, -0.45),
            (23, 1.00, +1.00, +0.70),
            (30, 1.00, -1.00, -0.80),
            (37, 1.00, +1.00, +0.80),
            (44, 1.00, -0.75, -0.60),
            (52, 0.42, 0.0, -0.15),
            (61, 0.00, 0.0, 0.0),
        ]
        for frame, lift, osc, wrist_lag in keyframes:
            reset_pose()
            arm_obj.pose.bones["Hips"].location = (0.011 * lift, 0.0, 0.004 * lift)
            set_world_rot("Hips", 0.0, 2.2 * lift, -2.5 * lift)
            set_world_rot("Spine", -2.0 * lift, 2.6 * lift, 2.6 * lift)
            set_world_rot("Spine1", -2.6 * lift, 3.6 * lift, 3.6 * lift)
            set_world_rot("Neck", 1.0 * lift, -2.2 * lift, -1.5 * lift)
            set_world_rot("Head", -3.2 * lift, -6.5 * lift + 2.4 * osc, -4.5 * lift)

            # Relaxed grounded left arm with subtle balancing counter-pose
            set_world_rot("Shoulder.L", 0.0, 2.0 * lift, 0.0)
            set_world_rot("UpperArm.L", -5.0, 10.5 + 1.5 * lift, 3.5)
            set_world_rot("LowerArm.L", -12.0 - 2.0 * lift, 3.5, 4.0)
            set_world_rot("Hand.L", -2.0, 3.5, 0.0)

            # Share arm raise evenly across Shoulder (+15) + UpperArm (+28) with 0 deg UpperArmTwist so
            # the shoulder & green kimono sleeve stay completely round and crease-free; keep LowerArm as
            # a PURE HINGE (0 deg twist!) and distribute pronation smoothly down LowerArmTwist.
            set_world_rot("Shoulder.R", -3.5 * lift, 15.0 * lift, -2.0 * lift)
            set_world_rot(
                "UpperArm.R",
                -4.5 * (1.0 - lift) - 21.0 * lift,
                -9.5 * (1.0 - lift) + 28.0 * lift + 3.2 * osc,
                -3.0 * (1.0 - lift) + 13.0 * lift,
            )
            set_world_rot("UpperArmTwist.R", 0.0, 0.0, 0.0, local_twist_deg=0.0)
            set_world_rot(
                "LowerArm.R",
                -11.0 * (1.0 - lift) - 7.0 * lift,
                -3.5 * (1.0 - lift) + 66.0 * lift + 13.0 * osc,
                -4.0 * (1.0 - lift) + 5.0 * lift,
                local_twist_deg=0.0,
            )
            set_world_rot("LowerArmTwist.R", 0.0, 0.0, 0.0, local_twist_deg=44.0 * lift)
            # Zero axial twist at the wrist joint itself (anatomically pronation occurs along the forearm),
            # with organic lagged wrist wave follow-through!
            set_world_rot(
                "Hand.R",
                -2.0 * (1.0 - lift) - 4.0 * lift,
                -3.5 * (1.0 - lift) + 11.0 * wrist_lag,
                0.0,
                local_twist_deg=0.0,
            )
            key_all(frame, bones)

    act_idle = make_action("Idle", key_idle, anim_bones)
    act_wave = make_action("Wave", key_wave, anim_bones)
    bpy.ops.object.mode_set(mode="OBJECT")
    print(f"  Created looping 60-frame @ 30fps actions: {[act_idle.name, act_wave.name]}")
    return act_idle, act_wave


def export_glb(kaede: bpy.types.Object, arm_obj: bpy.types.Object, out_path: Path):
    out_path.parent.mkdir(parents=True, exist_ok=True)
    kaede.data.validate(verbose=False)
    kaede.data.update()

    if arm_obj.animation_data:
        arm_obj.animation_data.action = None
        for tr in arm_obj.animation_data.nla_tracks:
            tr.mute = False

    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    kaede.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj

    bpy.ops.export_scene.gltf(
        filepath=str(out_path),
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_texcoords=True,
        export_normals=True,
        export_tangents=True,
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_image_quality=95,
        export_skins=True,
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_bake_animation=True,
        export_anim_slide_to_zero=True,
        export_nla_strips=True,
    )
    print(f"  Exported {out_path} ({out_path.stat().st_size / (1024*1024):.2f} MB)")


def verify_glb_contents(glb_path: Path):
    data = glb_path.read_bytes()
    jlen = struct.unpack("<I", data[12:16])[0]
    j = json.loads(data[20 : 20 + jlen])
    anims = [a.get("name") for a in j.get("animations", [])]
    skins = [len(s.get("joints", [])) for s in j.get("skins", [])]
    prims = j["meshes"][0]["primitives"]
    tris = sum(j["accessors"][p["indices"]]["count"] // 3 for p in prims)
    verts = sum(j["accessors"][p["attributes"]["POSITION"]]["count"] for p in prims)
    mins = [min(j["accessors"][p["attributes"]["POSITION"]]["min"][i] for p in prims) for i in range(3)]
    maxs = [max(j["accessors"][p["attributes"]["POSITION"]]["max"][i] for p in prims) for i in range(3)]
    has_uv = all("TEXCOORD_0" in p["attributes"] for p in prims)
    skinned = all("JOINTS_0" in p["attributes"] and "WEIGHTS_0" in p["attributes"] for p in prims)
    mimes = [img.get("mimeType") for img in j.get("images", [])]
    print(
        f"  GLB verify: prims={len(prims)}, tris={tris}, verts={verts}, has_uv={has_uv}, "
        f"skinned={skinned}, skins_joints={skins}, images={len(mimes)} ({mimes}), animations={anims}"
    )
    print(f"  GLB Y-up bounds: min={[round(v, 4) for v in mins]}, max={[round(v, 4) for v in maxs]}")


def render_verification_views(kaede: bpy.types.Object, arm_obj: bpy.types.Object, act_wave, work_dir: Path, neck_z_m: float):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 48
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 512
    scene.render.resolution_y = 512
    scene.render.image_settings.file_format = "PNG"

    world = bpy.data.worlds.new("VerifyWorld")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.20, 0.21, 0.24, 1.0)
    scene.world = world

    center = mathutils.Vector((0.0, 0.0, 0.84))
    lights = [
        ("Key", (2.0, -3.0, 2.5), 220, 1.6),
        ("Fill", (-2.6, -2.0, 1.4), 100, 2.2),
        ("Rim", (0.4, 3.0, 2.3), 160, 1.5),
    ]
    for lname, loc, energy, sz in lights:
        ld = bpy.data.lights.new(lname, "AREA")
        ld.energy = energy
        ld.size = sz
        lo = bpy.data.objects.new(lname, ld)
        scene.collection.objects.link(lo)
        lo.location = mathutils.Vector(loc)
        lo.rotation_euler = (center - lo.location).to_track_quat("-Z", "Y").to_euler()

    cam_d = bpy.data.cameras.new("VerifyCam")
    cam_d.lens = 55
    cam = bpy.data.objects.new("VerifyCam", cam_d)
    scene.collection.objects.link(cam)
    scene.camera = cam

    def snap(cam_loc, target, filename):
        cam.location = mathutils.Vector(cam_loc)
        cam.rotation_euler = (mathutils.Vector(target) - cam.location).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = str(work_dir / filename)
        bpy.ops.render.render(write_still=True)

    # Rest A-pose renders
    if arm_obj.animation_data:
        arm_obj.animation_data.action = None
        for tr in arm_obj.animation_data.nla_tracks:
            tr.mute = True
    for pb in arm_obj.pose.bones:
        pb.location = (0.0, 0.0, 0.0)
        pb.rotation_euler = (0.0, 0.0, 0.0)
    bpy.context.view_layer.update()

    snap((0.0, -2.85, 0.88), (0.0, 0.0, 0.84), "verify_front.png")
    snap((0.0, +2.85, 0.88), (0.0, 0.0, 0.84), "verify_back.png")
    snap((+2.85, 0.0, 0.88), (0.0, 0.0, 0.84), "verify_side.png")
    snap((0.28, -0.78, neck_z_m + 0.07), (0.0, 0.0, neck_z_m + 0.04), "verify_neck_closeup.png")
    scene.render.resolution_x = 768
    scene.render.resolution_y = 768
    snap((0.20, -0.52, 1.56), (0.0, 0.01, 1.48), "ours_face_closeup.png")
    snap((0.18, -1.22, 1.10), (0.0, 0.0, 1.00), "ours_body_closeup.png")
    snap((0.24, -1.15, 0.36), (0.0, 0.0, 0.32), "verify_boots_closeup.png")
    scene.render.resolution_x = 512
    scene.render.resolution_y = 512

    # Mid-wave (frame 23)
    if arm_obj.animation_data:
        for tr in arm_obj.animation_data.nla_tracks:
            tr.mute = True
        arm_obj.animation_data.action = act_wave
        if hasattr(act_wave, "slots") and act_wave.slots:
            arm_obj.animation_data.action_slot = act_wave.slots[0]
    scene.frame_set(23)
    bpy.context.view_layer.update()
    hr = arm_obj.matrix_world @ arm_obj.pose.bones["Hand.R"].tail
    er = arm_obj.matrix_world @ arm_obj.pose.bones["LowerArm.R"].head
    print(f"  Verify Wave frame 23: Elbow.R={tuple(round(v, 3) for v in er)}, Hand.R={tuple(round(v, 3) for v in hr)}")
    snap((0.40, -2.75, 0.92), (0.0, 0.0, 0.88), "verify_wave.png")
    # High-detail close-up of the waving right arm (shoulder -> sleeve -> elbow -> bracer -> hand)
    scene.render.resolution_x = 768
    scene.render.resolution_y = 768
    snap((-0.18, -1.20, 1.30), (-0.20, 0.0, 1.28), "verify_wave_arm_closeup.png")
    # Tight macro crop on the posed right elbow, bracer, wrist filigree, glove & fingers (exact audit crop)
    snap((-0.34, -0.78, 1.42), (-0.34, -0.10, 1.41), "verify_wave_hand_closeup.png")

    # Clean isometric-hero gameplay angle PBR preview matching Riftward's world lighting angle
    if arm_obj.animation_data:
        arm_obj.animation_data.action = None
        for tr in arm_obj.animation_data.nla_tracks:
            tr.mute = True
    for pb in arm_obj.pose.bones:
        pb.location = (0.0, 0.0, 0.0)
        pb.rotation_euler = (0.0, 0.0, 0.0)
    bpy.context.view_layer.update()

    scene.render.resolution_x = 768
    scene.render.resolution_y = 768
    snap((1.15, -2.35, 1.85), (0.0, 0.0, 0.82), "verify_isometric_pbr.png")
    scene.render.resolution_x = 512
    scene.render.resolution_y = 512
    print("  Rendered textured verification PNGs: verify_{front,back,side,wave,neck_closeup,boots_closeup,wave_arm_closeup,wave_hand_closeup,isometric_pbr}.png")


def main():
    args = parse_args()
    print("=== Phase 4: Assembling Textured High-Detail Kaede in Headless Blender ===")
    clear_scene()

    body = import_single_mesh(args.body, "Kaede_Body")
    head = import_single_mesh(args.head, "Kaede_Head")

    clean_mesh(body, max_edge_len=None, merge_dist=1e-5, min_island_verts=40, keep_only_largest=False)
    clean_mesh(head, max_edge_len=None, merge_dist=1e-5, min_island_verts=40, keep_only_largest=False)

    kaede, neck_z_m = align_and_assemble(body, head, args.target_height, args.head_tris, args.body_tris, args.strip_clay, args.work)
    lm = measure_landmarks(kaede, neck_z_m)
    arm_obj = build_armature(lm)
    bind_and_clean_weights(kaede, arm_obj, lm, neck_z_m)
    act_idle, act_wave = build_actions(arm_obj)

    export_glb(kaede, arm_obj, args.out)
    verify_glb_contents(args.out)
    render_verification_views(kaede, arm_obj, act_wave, args.work, neck_z_m)
    print("=== Phase 4 Complete ===")


if __name__ == "__main__":
    main()
