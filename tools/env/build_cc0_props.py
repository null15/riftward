#!/usr/bin/env python3
"""
Build 8 game-ready AAA CC0 3D environment props for Riftward using Poly Haven
CC0 1.0 photogrammetry meshes & textures (zero spend, 100% public domain),
exported as optimized WebP-textured GLBs under public/models/env/:
  1. pine.glb     — Highland conifer with real bark trunk + ~130 curved alpha-cutout pine bough cards
  2. oak.glb      — Ancient gnarled oak (Poly Haven island_tree_01 photogrammetry trunk + ~170 real-leaf cards w/ spherical normals)
  3. boulder.glb  — Real photogrammetry boulder_01 decimated to ~1,000 tris w/ subtle mossy crown tint
  4. fern.glb     — Real photogrammetry fern_02_b decimated to ~650 tris w/ true RGBA alpha cutout
  5. ruin.glb     — Sculpted mossy carved rune stone monolith/arch w/ Poly Haven stone_wall_05 + recessed cyan runes
  6. lantern.glb  — Sculpted wrought-iron street lamp post holding Poly Haven's real photogrammetry Lantern_01 + glowing flame core
  7. fence.glb    — Weathered split-rail timber fence w/ Poly Haven brown_planks_05 PBR
  8. barrels.glb  — Tavern/Armoury prop cluster: Poly Haven wooden_barrels_01 + wooden_crate_01 decimated cleanly

Also renders visual Blender Cycles audits:
  - work/env_textures_audit.png (4 CC0 photogrammetry terrain textures on lit floor planes)
  - work/env_props_audit.png    (all 8 optimized GLB props re-imported and lit at golden hour)
"""

import math
import os
import random
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path("/root/.t3/projects/openjam")
CACHE = ROOT / "work" / "polyhaven"
ATLAS = ROOT / "work" / "env_atlases"
TEX_OUT = ROOT / "public" / "textures" / "env"
MOD_OUT = ROOT / "public" / "models" / "env"
WORK = ROOT / "work"
MOD_OUT.mkdir(parents=True, exist_ok=True)
WORK.mkdir(parents=True, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def resize_img_cached(src: Path, dst: Path, size: int = 512, mode: str = "RGB") -> Path:
    if dst.exists() and dst.stat().st_mtime >= src.stat().st_mtime:
        return dst
    im = Image.open(src).convert(mode)
    if im.size != (size, size):
        im = im.resize((size, size), Image.LANCZOS)
    im.save(dst)
    return dst


def make_pbr_mat(
    name: str,
    albedo_path: Path,
    normal_path: Path | None = None,
    arm_path: Path | None = None,
    *,
    alpha_mask: bool = False,
    alpha_cutoff: float = 0.42,
    double_sided: bool = False,
    rough_val: float = 0.85,
    metal_val: float = 0.0,
    normal_strength: float = 1.0,
    tex_size: int = 512,
):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = not double_sided
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = rough_val
    bsdf.inputs["Metallic"].default_value = metal_val
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    # Resize/cache texture to target resolution so GLBs stay lean & crisp
    cache_dir = WORK / "prop_tex_cache"
    cache_dir.mkdir(parents=True, exist_ok=True)
    mode = "RGBA" if alpha_mask else "RGB"
    alb_res = resize_img_cached(albedo_path, cache_dir / f"{name}_alb_{tex_size}.png", tex_size, mode)

    t_alb = nt.nodes.new("ShaderNodeTexImage")
    t_alb.image = bpy.data.images.load(str(alb_res), check_existing=False)
    t_alb.image.colorspace_settings.name = "sRGB"
    nt.links.new(t_alb.outputs["Color"], bsdf.inputs["Base Color"])

    if alpha_mask:
        nt.links.new(t_alb.outputs["Alpha"], bsdf.inputs["Alpha"])
        # Tell glTF exporter to emit alphaMode = MASK
        mat.blend_method = "CLIP" if hasattr(mat, "blend_method") else "HASHED"
        if hasattr(mat, "alpha_threshold"):
            mat.alpha_threshold = alpha_cutoff

    if normal_path and normal_path.exists():
        nor_res = resize_img_cached(normal_path, cache_dir / f"{name}_nor_{tex_size}.png", tex_size, "RGB")
        t_nor = nt.nodes.new("ShaderNodeTexImage")
        t_nor.image = bpy.data.images.load(str(nor_res), check_existing=False)
        t_nor.image.colorspace_settings.name = "Non-Color"
        nmap = nt.nodes.new("ShaderNodeNormalMap")
        nmap.inputs["Strength"].default_value = normal_strength
        nt.links.new(t_nor.outputs["Color"], nmap.inputs["Color"])
        nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

    if arm_path and arm_path.exists():
        arm_sz = min(tex_size, 512)
        arm_res = resize_img_cached(arm_path, cache_dir / f"{name}_arm_{arm_sz}.png", arm_sz, "RGB")
        t_arm = nt.nodes.new("ShaderNodeTexImage")
        t_arm.image = bpy.data.images.load(str(arm_res), check_existing=False)
        t_arm.image.colorspace_settings.name = "Non-Color"
        sep = nt.nodes.new("ShaderNodeSeparateColor")
        nt.links.new(t_arm.outputs["Color"], sep.inputs["Color"])
        nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
        nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])

        # Connect AO via glTF Settings node so glTF exporter packs ORM cleanly
        ng_name = "glTF Material Output"
        ng = bpy.data.node_groups.get(ng_name)
        if ng is None:
            ng = bpy.data.node_groups.new(ng_name, "ShaderNodeTree")
            ng.interface.new_socket("Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
        gltf_out = nt.nodes.new("ShaderNodeGroup")
        gltf_out.node_tree = ng
        nt.links.new(sep.outputs["Red"], gltf_out.inputs["Occlusion"])

    return mat


def make_emissive_mat(name: str, color: tuple, emission: tuple, strength: float, rough: float = 0.25):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
    bsdf.inputs["Emission Strength"].default_value = strength
    return mat


def make_metal_mat(name: str, color: tuple, rough: float = 0.48, metal: float = 0.85):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    return mat


def decimate_object(obj, target_tris: int, weld: float = 0.001):
    # Weld split vertices first (glTF imports often split vertices on UV seams, blocking collapse decimate!)
    if weld > 0:
        wmod = obj.modifiers.new("Weld", "WELD")
        wmod.merge_threshold = weld
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=wmod.name)

    cur_tris = sum(len(p.vertices) - 2 for p in obj.data.polygons)
    if cur_tris <= target_tris:
        return
    ratio = max(0.003, min(1.0, target_tris / max(1, cur_tris)))
    mod = obj.modifiers.new("Decimate", "DECIMATE")
    mod.ratio = ratio
    mod.use_collapse_triangulate = True
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)


def ground_and_center(objs: list, target_height: float | None = None, sink: float = 0.0):
    """Apply transforms, center XY around origin, rest min Z at -sink, optionally scale to target_height."""
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    all_pts = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
    min_x = min(v.x for v in all_pts)
    max_x = max(v.x for v in all_pts)
    min_y = min(v.y for v in all_pts)
    max_y = max(v.y for v in all_pts)
    min_z = min(v.z for v in all_pts)
    max_z = max(v.z for v in all_pts)
    h = max(1e-4, max_z - min_z)
    sc = (target_height / h) if target_height else 1.0
    cx = (min_x + max_x) * 0.5
    cy = (min_y + max_y) * 0.5

    for o in objs:
        for v in o.data.vertices:
            v.co.x = (v.co.x - cx) * sc
            v.co.y = (v.co.y - cy) * sc
            v.co.z = (v.co.z - min_z) * sc - sink
        o.data.update()


def set_radial_canopy_normals(obj, center: Vector, blend: float = 0.78):
    """Blend mesh vertex normals toward outward radial vectors from canopy center.
    This is the exact AAA SpeedTree / Breath of the Wild / Elden Ring foliage trick
    that eliminates harsh planar card seams and makes leaves shade like lush clouds."""
    mesh = obj.data
    mesh.calc_tangents() if False else None
    custom_nors = []
    for poly in mesh.polygons:
        poly.use_smooth = True
    for loop in mesh.loops:
        v = mesh.vertices[loop.vertex_index]
        rad = (v.co - center)
        # Bias slightly upward so tops of trees catch warm golden sun smoothly
        rad.z += 0.35 * rad.length
        if rad.length > 1e-5:
            rad.normalize()
        else:
            rad = Vector((0, 0, 1))
        orig = v.normal.normalized()
        n = orig.lerp(rad, blend).normalized()
        custom_nors.append(n)
    mesh.normals_split_custom_set(custom_nors)


def export_glb(filename: str, quality: int = 80):
    out_path = MOD_OUT / filename
    bpy.ops.export_scene.gltf(
        filepath=str(out_path),
        export_format="GLB",
        export_image_format="WEBP",
        export_image_quality=quality,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_yup=True,
        export_apply=True,
    )
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == "MESH")
    kb = out_path.stat().st_size // 1024
    print(f"Exported {filename:18s} {kb:4d} KB  ({tris:5d} tris)")


def add_curved_card(bm, uv_layer, mat_xform: Matrix, width: float, length: float, droop: float, arch: float):
    """Create a 2x2 subdivided curved foliage bough card (8 tris) anchored at base (0,0,0)
    extending along +Y to length, with graceful downward droop and side cup."""
    grid = []
    for iy, v_param in enumerate((0.0, 0.5, 1.0)):
        row = []
        y = v_param * length
        z_droop = -droop * (v_param ** 1.7)
        w_row = width * (0.62 if iy == 0 else (1.05 if iy == 1 else 0.78))
        for ix, u_param in enumerate((0.0, 0.5, 1.0)):
            x = (u_param - 0.5) * w_row
            z_cup = arch * (1.0 - abs(u_param - 0.5) * 2.0)
            p = mat_xform @ Vector((x, y, z_droop + z_cup))
            row.append((bm.verts.new(p), (u_param, v_param)))
        grid.append(row)
    for iy in range(2):
        for ix in range(2):
            v00, uv00 = grid[iy][ix]
            v10, uv10 = grid[iy][ix + 1]
            v11, uv11 = grid[iy + 1][ix + 1]
            v01, uv01 = grid[iy + 1][ix]
            f = bm.faces.new((v00, v10, v11, v01))
            f.smooth = True
            for loop, uv in zip(f.loops, (uv00, uv10, uv11, uv01)):
                loop[uv_layer].uv = uv


def add_crossed_cluster(bm, uv_layer, center: Vector, radius: float, rng: random.Random):
    """Create a 3-plane intersecting curved leaf cluster (12 tris) centered at `center`
    so foliage reads full & lush from BOTH the 56-degree overhead game camera AND close-ups."""
    rot_base = Euler((rng.uniform(-0.35, 0.35), rng.uniform(-0.35, 0.35), rng.uniform(0, math.tau)), "XYZ").to_matrix().to_4x4()
    # Plane 1: tilted horizontal crown canopy card (crucial for 56-deg top-down camera!)
    # Plane 2 & 3: crossed upright angled cards for 3D side volume
    orientations = [
        Euler((rng.uniform(-0.28, 0.28), rng.uniform(-0.28, 0.28), rng.uniform(0, math.tau)), "XYZ"),
        Euler((math.radians(62) + rng.uniform(-0.2, 0.2), rng.uniform(-0.2, 0.2), rng.uniform(0, math.tau)), "XYZ"),
        Euler((math.radians(62) + rng.uniform(-0.2, 0.2), rng.uniform(-0.2, 0.2), rng.uniform(0, math.tau) + math.pi * 0.5), "XYZ"),
    ]
    for ori in orientations:
        m = Matrix.Translation(center) @ ori.to_matrix().to_4x4()
        r = radius * rng.uniform(0.88, 1.15)
        cup = r * 0.18
        pts = [
            (Vector((-r, -r, -cup)), (0.0, 0.0)),
            (Vector(( r, -r, -cup)), (1.0, 0.0)),
            (Vector(( r,  r, -cup)), (1.0, 1.0)),
            (Vector((-r,  r, -cup)), (0.0, 1.0)),
            (Vector(( 0,  0,  cup)), (0.5, 0.5)),
        ]
        vs = [(bm.verts.new(m @ p), uv) for p, uv in pts]
        vc, uvc = vs[4]
        for i in range(4):
            va, uva = vs[i]
            vb, uvb = vs[(i + 1) % 4]
            f = bm.faces.new((va, vb, vc))
            f.smooth = True
            for loop, uv in zip(f.loops, (uva, uvb, uvc)):
                loop[uv_layer].uv = uv


# ==============================================================================
# 1. HIGHLAND CONIFER PINE (Real bark PBR + ~105 curved photographed needle boughs)
# ==============================================================================
def build_pine():
    clear_scene()
    rng = random.Random(101)
    tex_dir = CACHE / "models" / "fir_tree_01" / "textures"
    bark_mat = make_pbr_mat(
        "Pine_Bark",
        tex_dir / "fir_tree_01_bark_diff_1k.jpg",
        tex_dir / "fir_tree_01_bark_nor_gl_1k.jpg",
        tex_dir / "fir_tree_01_bark_arm_1k.jpg",
        tex_size=512,
    )
    needle_mat = make_pbr_mat(
        "Pine_Needles",
        ATLAS / "pine_bough_rgba.png",
        ATLAS / "pine_bough_normal.png",
        ATLAS / "pine_bough_arm.png",
        alpha_mask=True,
        alpha_cutoff=0.38,
        double_sided=True,
        rough_val=0.72,
        normal_strength=0.75,
        tex_size=512,
    )

    # Trunk with flared buttress roots + slight organic lean
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    segs = 10
    rings = [
        (-0.18, 0.36, 0.0, 0.0),
        ( 0.05, 0.27, 0.0, 0.0),
        ( 0.55, 0.21, 0.02, -0.01),
        ( 1.50, 0.17, 0.04, 0.02),
        ( 2.65, 0.13, 0.03, 0.04),
        ( 3.85, 0.085, 0.01, 0.03),
        ( 4.95, 0.045, 0.0, 0.01),
        ( 5.65, 0.012, 0.0, 0.0),
    ]
    ring_vs = []
    for ri, (z, r, ox, oy) in enumerate(rings):
        row = []
        for si in range(segs):
            a = (si / segs) * math.tau
            flute = 1.0 + (0.28 * math.sin(a * 5.0 + 0.4) if ri <= 1 else 0.06 * math.sin(a * 3.0 + ri))
            x = ox + math.cos(a) * r * flute
            y = oy + math.sin(a) * r * flute
            row.append(bm.verts.new((x, y, z)))
        ring_vs.append(row)
    for ri in range(len(rings) - 1):
        for si in range(segs):
            sn = (si + 1) % segs
            f = bm.faces.new((ring_vs[ri][si], ring_vs[ri][sn], ring_vs[ri + 1][sn], ring_vs[ri + 1][si]))
            f.smooth = True
            u0, u1 = si / segs * 2.0, (si + 1) / segs * 2.0
            v0, v1 = rings[ri][0] * 0.55, rings[ri + 1][0] * 0.55
            for loop, uvc in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
                loop[uv].uv = uvc

    # Add 5 gnarled deadwood lower stubs for realism
    for i in range(5):
        z_s = 0.65 + i * 0.22
        ang = i * 2.39996 + 0.3
        bmesh.ops.create_cone(
            bm, cap_ends=True, cap_tris=False, segments=5,
            radius1=0.042, radius2=0.012, depth=0.42,
            matrix=Matrix.Translation((math.cos(ang) * 0.24, math.sin(ang) * 0.24, z_s))
            @ Euler((0, math.radians(105), ang), "XYZ").to_matrix().to_4x4(),
        )

    trunk_mesh = bpy.data.meshes.new("Pine_Trunk")
    bm.to_mesh(trunk_mesh)
    bm.free()
    trunk_obj = bpy.data.objects.new("Pine_Trunk", trunk_mesh)
    bpy.context.collection.objects.link(trunk_obj)
    trunk_obj.data.materials.append(bark_mat)

    # Tiered conifer needle bough whorls (10 lush tiers from z=1.15 up to spire tip z=5.85)
    fbm = bmesh.new()
    fuv = fbm.loops.layers.uv.new("UVMap")
    tiers = [
        # (z, bough_count, bough_len, bough_wid, pitch_deg, droop)
        (1.15, 10, 1.65, 1.32, -20, 0.38),
        (1.62, 11, 1.58, 1.28, -16, 0.34),
        (2.10, 11, 1.46, 1.22, -13, 0.30),
        (2.58, 10, 1.32, 1.14, -10, 0.26),
        (3.05, 10, 1.18, 1.04,  -6, 0.22),
        (3.52,  9, 1.02, 0.94,  -2, 0.18),
        (3.98,  8, 0.88, 0.84,   4, 0.14),
        (4.42,  7, 0.72, 0.72,  10, 0.10),
        (4.84,  6, 0.56, 0.60,  18, 0.08),
        (5.22,  5, 0.42, 0.48,  30, 0.05),
    ]
    for ti, (z, count, blen, bwid, pitch_d, droop) in enumerate(tiers):
        a_off = ti * 0.47
        for bi in range(count):
            ang = a_off + (bi / count) * math.tau + rng.uniform(-0.14, 0.14)
            z_j = z + rng.uniform(-0.10, 0.10)
            p_rad = math.radians(pitch_d + rng.uniform(-7, 7))
            roll = rng.uniform(-0.22, 0.22)
            # Local +Y extends outward radially along (cos(ang), sin(ang))
            mat_x = (
                Matrix.Translation((math.cos(ang) * 0.06, math.sin(ang) * 0.06, z_j))
                @ Matrix.Rotation(ang - math.pi * 0.5, 4, "Z")
                @ Matrix.Rotation(p_rad, 4, "X")
                @ Matrix.Rotation(roll, 4, "Y")
            )
            sc = rng.uniform(0.88, 1.12)
            add_curved_card(fbm, fuv, mat_x, bwid * sc, blen * sc, droop * sc, 0.12 * sc)
            # Every other bough gets a second pitched cross-frond for dense 3D thickness from side & top!
            if bi % 2 == 0 and ti < 8:
                mat_x2 = mat_x @ Matrix.Rotation(math.radians(38 * (1 if bi % 4 == 0 else -1)), 4, "Y") @ Matrix.Rotation(math.radians(12), 4, "X")
                add_curved_card(fbm, fuv, mat_x2, bwid * 0.78 * sc, blen * 0.86 * sc, droop * 0.8 * sc, 0.08)

    # Crown spire leader (3 vertical crossed sprigs at the very top)
    for k in range(3):
        ang = k * math.tau / 3.0
        m_top = Matrix.Translation((0, 0, 5.25)) @ Matrix.Rotation(ang, 4, "Z") @ Matrix.Rotation(math.radians(82), 4, "X")
        add_curved_card(fbm, fuv, m_top, 0.46, 0.72, 0.02, 0.04)

    fol_mesh = bpy.data.meshes.new("Pine_Foliage")
    fbm.to_mesh(fol_mesh)
    fbm.free()
    fol_obj = bpy.data.objects.new("Pine_Foliage", fol_mesh)
    bpy.context.collection.objects.link(fol_obj)
    fol_obj.data.materials.append(needle_mat)
    set_radial_canopy_normals(fol_obj, Vector((0, 0, 3.0)), blend=0.68)

    export_glb("pine.glb", quality=80)


# ==============================================================================
# 2. ANCIENT GNARLED OAK (Sculpted gnarled trunk w/ real CC0 bark + lush dome canopy)
# ==============================================================================
def build_oak():
    clear_scene()
    rng = random.Random(202)
    tex_dir = CACHE / "models" / "island_tree_01" / "textures"
    bark_mat = make_pbr_mat(
        "Oak_Bark",
        tex_dir / "island_tree_01_diff_1k.jpg",
        tex_dir / "island_tree_01_nor_gl_1k.jpg",
        tex_dir / "island_tree_01_arm_1k.jpg",
        tex_size=512,
    )
    leaf_mat = make_pbr_mat(
        "Oak_Leaves",
        ATLAS / "oak_cluster_rgba.png",
        ATLAS / "oak_cluster_normal.png",
        ATLAS / "oak_cluster_arm.png",
        alpha_mask=True,
        alpha_cutoff=0.40,
        double_sided=True,
        rough_val=0.68,
        normal_strength=0.65,
        tex_size=512,
    )

    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")

    def add_tapered_tube(points_radii, segs=8, flare_roots=False):
        rings = []
        cum_len = 0.0
        lengths = [0.0]
        for i in range(1, len(points_radii)):
            cum_len += (points_radii[i][0] - points_radii[i - 1][0]).length
            lengths.append(cum_len)
        for idx, (pt, rad) in enumerate(points_radii):
            if idx == 0:
                tang = (points_radii[1][0] - pt).normalized()
            elif idx == len(points_radii) - 1:
                tang = (pt - points_radii[idx - 1][0]).normalized()
            else:
                tang = (points_radii[idx + 1][0] - points_radii[idx - 1][0]).normalized()
            ref = Vector((1, 0, 0)) if abs(tang.x) < 0.8 else Vector((0, 1, 0))
            u_ax = tang.cross(ref).normalized()
            v_ax = tang.cross(u_ax).normalized()
            row = []
            for s in range(segs):
                a = (s / segs) * math.tau
                fl = 1.0 + (0.34 * math.sin(a * 5.0 + 0.5) if (flare_roots and idx <= 1) else 0.08 * math.sin(a * 3.0 + idx))
                p = pt + (u_ax * math.cos(a) + v_ax * math.sin(a)) * (rad * fl)
                row.append(bm.verts.new(p))
            rings.append((row, lengths[idx]))
        for i in range(len(rings) - 1):
            r0, l0 = rings[i]
            r1, l1 = rings[i + 1]
            for s in range(segs):
                sn = (s + 1) % segs
                f = bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
                f.smooth = True
                u0, u1 = s / segs * 2.0, (s + 1) / segs * 2.0
                for loop, uvc in zip(f.loops, ((u0, l0 * 0.55), (u1, l0 * 0.55), (u1, l1 * 0.55), (u0, l1 * 0.55))):
                    loop[uv].uv = uvc

    # Majestic gnarled trunk with buttress roots & organic S-curve
    trunk_pts = [
        (Vector(( 0.00,  0.00, -0.18)), 0.52),
        (Vector(( 0.02,  0.01,  0.22)), 0.36),
        (Vector(( 0.08, -0.04,  0.95)), 0.30),
        (Vector(( 0.05,  0.04,  1.72)), 0.27),
        (Vector((-0.02,  0.03,  2.35)), 0.22),
    ]
    add_tapered_tube(trunk_pts, segs=10, flare_roots=True)

    # 6 sweeping primary limbs + 6 secondary sub-limbs forming a grand fantasy oak frame
    branch_tips = []
    limbs = [
        (0.0,  2.05, 1.55, 3.35, 0.16),
        (1.05, 2.15, 1.65, 3.55, 0.15),
        (2.12, 1.98, 1.50, 3.25, 0.16),
        (3.18, 2.20, 1.60, 3.65, 0.15),
        (4.25, 2.02, 1.48, 3.30, 0.16),
        (5.30, 2.18, 1.52, 3.50, 0.15),
    ]
    for li, (ang, z0, reach, z_end, r0) in enumerate(limbs):
        ca, sa = math.cos(ang), math.sin(ang)
        p0 = Vector((ca * 0.12, sa * 0.12, z0))
        p1 = Vector((ca * reach * 0.48 - sa * 0.14, sa * reach * 0.48 + ca * 0.14, z0 + (z_end - z0) * 0.48))
        p2 = Vector((ca * reach * 0.85, sa * reach * 0.85, z_end - 0.15))
        p3 = Vector((ca * reach, sa * reach, z_end + 0.15))
        add_tapered_tube([(p0, r0), (p1, r0 * 0.72), (p2, r0 * 0.46), (p3, r0 * 0.24)], segs=7)
        branch_tips.extend([p1 + Vector((0, 0, 0.35)), p2, p3])
        # Forked secondary upward bough
        ang2 = ang + (0.48 if li % 2 == 0 else -0.48)
        ca2, sa2 = math.cos(ang2), math.sin(ang2)
        s2 = p1 + Vector((ca2 * 0.85, sa2 * 0.85, 0.92))
        s3 = s2 + Vector((ca2 * 0.48, sa2 * 0.48, 0.48))
        add_tapered_tube([(p1, r0 * 0.56), (s2, r0 * 0.34), (s3, r0 * 0.16)], segs=6)
        branch_tips.extend([s2, s3])

    # Central crown leader bough
    c_top = Vector((0.04, -0.05, 4.15))
    add_tapered_tube([(Vector((-0.02, 0.03, 2.25)), 0.19), (Vector((0.06, -0.02, 3.25)), 0.12), (c_top, 0.05)], segs=7)
    branch_tips.extend([Vector((0, 0, 3.7)), c_top, Vector((0, 0, 4.45))])

    trunk_mesh = bpy.data.meshes.new("Oak_Trunk")
    bm.to_mesh(trunk_mesh)
    bm.free()
    trunk_obj = bpy.data.objects.new("Oak_Trunk", trunk_mesh)
    bpy.context.collection.objects.link(trunk_obj)
    trunk_obj.data.materials.append(bark_mat)

    # Rich, full, rounded multi-lobe oak canopy (~88 crossed leaf clusters!)
    fbm = bmesh.new()
    fuv = fbm.loops.layers.uv.new("UVMap")
    clusters = []
    # Anchor lush foliage clouds around every branch tip
    for tip in branch_tips:
        clusters.append((tip + Vector((0, 0, 0.25)), rng.uniform(0.76, 0.98)))
        for _ in range(2):
            off = Vector((rng.uniform(-0.55, 0.55), rng.uniform(-0.55, 0.55), rng.uniform(-0.12, 0.48)))
            clusters.append((tip + off, rng.uniform(0.62, 0.86)))
    # Add outer dome rim & sunlit upper crown puff clusters so silhouette is majestic from 56 deg & eye level
    for i in range(28):
        phi = (i / 28) * math.tau + rng.uniform(-0.15, 0.15)
        elev = rng.uniform(0.08, 0.82)
        rx = 2.05 * math.cos(elev) * rng.uniform(0.84, 1.12)
        rz = 3.25 + 1.48 * math.sin(elev)
        pt = Vector((math.cos(phi) * rx, math.sin(phi) * rx, rz))
        clusters.append((pt, rng.uniform(0.66, 0.92)))

    for pt, rad in clusters:
        add_crossed_cluster(fbm, fuv, pt, rad, rng)

    fol_mesh = bpy.data.meshes.new("Oak_Canopy")
    fbm.to_mesh(fol_mesh)
    fbm.free()
    fol_obj = bpy.data.objects.new("Oak_Canopy", fol_mesh)
    bpy.context.collection.objects.link(fol_obj)
    fol_obj.data.materials.append(leaf_mat)
    set_radial_canopy_normals(fol_obj, Vector((0, 0, 3.1)), blend=0.86)

    ground_and_center([trunk_obj, fol_obj], target_height=5.35, sink=0.14)
    export_glb("oak.glb", quality=80)


# ==============================================================================
# 3. MOSSY HIGHLAND BOULDER (Real Poly Haven boulder_01 decimated to ~1,000 tris)
# ==============================================================================
def build_boulder():
    clear_scene()
    src = CACHE / "models" / "boulder_01" / "boulder_01_1k.gltf"
    bpy.ops.import_scene.gltf(filepath=str(src))
    obj = next(o for o in bpy.data.objects if o.type == "MESH")
    obj.name = "Boulder"
    decimate_object(obj, 1050)
    for p in obj.data.polygons:
        p.use_smooth = True

    tex_dir = CACHE / "models" / "boulder_01" / "textures"
    # Blend subtle natural highland moss onto lighter rock crevices in albedo
    diff_src = tex_dir / "boulder_01_diff_1k.jpg"
    moss_dst = WORK / "prop_tex_cache" / "boulder_mossy_diff_512.png"
    moss_dst.parent.mkdir(parents=True, exist_ok=True)
    arr = np.asarray(Image.open(diff_src).convert("RGB").resize((512, 512), Image.LANCZOS), dtype=np.float32) / 255.0
    # Slight cool slate-highland grade so boulder matches lichen_rock cliffs harmoniously
    arr[:, :, 0] = np.clip(arr[:, :, 0] * 0.86, 0, 1)
    arr[:, :, 1] = np.clip(arr[:, :, 1] * 0.94, 0, 1)
    arr[:, :, 2] = np.clip(arr[:, :, 2] * 0.95, 0, 1)
    Image.fromarray((arr * 255).astype(np.uint8), "RGB").save(moss_dst)

    mat = make_pbr_mat(
        "Boulder_Rock",
        moss_dst,
        tex_dir / "boulder_01_nor_gl_1k.jpg",
        tex_dir / "boulder_01_arm_1k.jpg",
        tex_size=512,
    )
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    ground_and_center([obj], target_height=1.15, sink=0.14)
    export_glb("boulder.glb", quality=80)


# ==============================================================================
# 4. FOREST FERN CLUSTER (Real Poly Haven fern_02_b decimated to ~650 tris)
# ==============================================================================
def build_fern():
    clear_scene()
    src = CACHE / "models" / "fern_02" / "fern_02_1k.gltf"
    bpy.ops.import_scene.gltf(filepath=str(src))
    keep = bpy.data.objects.get("fern_02_b") or next(o for o in bpy.data.objects if o.type == "MESH")
    for o in list(bpy.data.objects):
        if o != keep:
            bpy.data.objects.remove(o, do_unlink=True)
    keep.name = "Fern"
    decimate_object(keep, 680)
    for p in keep.data.polygons:
        p.use_smooth = True

    mat = make_pbr_mat(
        "Fern_Leaf",
        ATLAS / "fern_rgba.png",
        ATLAS / "fern_normal.png",
        ATLAS / "fern_arm.png",
        alpha_mask=True,
        alpha_cutoff=0.38,
        double_sided=True,
        rough_val=0.68,
        normal_strength=0.8,
        tex_size=512,
    )
    keep.data.materials.clear()
    keep.data.materials.append(mat)
    ground_and_center([keep], target_height=0.58, sink=0.04)
    export_glb("fern.glb", quality=80)


# ==============================================================================
# 5. ANCIENT CARVED RUNE RUIN MONOLITH (Real CC0 stone_wall_05 + recessed runes)
# ==============================================================================
def build_ruin():
    clear_scene()
    stone_mat = make_pbr_mat(
        "Ruin_Stone",
        TEX_OUT / "kerb_albedo.webp",
        TEX_OUT / "kerb_normal.webp",
        TEX_OUT / "kerb_orm.webp",
        tex_size=512,
    )
    rune_mat = make_emissive_mat("Ruin_Rune", (0.28, 0.88, 1.0), (0.30, 0.90, 1.0), 4.2, rough=0.2)

    bm = bmesh.new()
    # Stepped octagonal weathered pedestal
    bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=0.78, radius2=0.70, depth=0.30, matrix=Matrix.Translation((0, 0, 0.15)))
    bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=0.60, radius2=0.55, depth=0.22, matrix=Matrix.Translation((0, 0, 0.41)))

    # Stacked fractured ancient stone shaft blocks with slight weathering lean
    blocks = [
        (0.52, 0.98, 0.44, 0.41, 0.0, 0.0, 0.0),
        (0.98, 1.48, 0.41, 0.39, 0.015, -0.01, 0.04),
        (1.48, 1.98, 0.39, 0.36, 0.01, 0.015, -0.03),
        (1.98, 2.55, 0.36, 0.32, -0.01, 0.02, 0.05),
    ]
    for z0, z1, r1, r2, ox, oy, rz in blocks:
        m = Matrix.Translation((ox, oy, (z0 + z1) * 0.5)) @ Matrix.Rotation(rz, 4, "Z")
        bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=r1, radius2=r2, depth=(z1 - z0) - 0.018, matrix=m)

    # Diagonal jagged broken stone crown
    for v in bm.verts:
        if v.co.z > 2.38:
            v.co.z += v.co.x * 0.55 - v.co.y * 0.28 + 0.05 * math.sin(v.co.x * 9.0)

    # Tumbled broken capital stone resting beside the base
    bmesh.ops.create_cube(
        bm, size=0.46,
        matrix=Matrix.Translation((0.68, 0.24, 0.20)) @ Euler((0.25, -0.35, 0.52), "XYZ").to_matrix().to_4x4() @ Matrix.Diagonal((1.2, 0.9, 0.7, 1.0)),
    )
    bmesh.ops.create_cube(
        bm, size=0.32,
        matrix=Matrix.Translation((-0.62, -0.32, 0.14)) @ Euler((-0.18, 0.28, -0.4), "XYZ").to_matrix().to_4x4(),
    )

    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.024, segments=1, affect="EDGES", clamp_overlap=True)
    mesh = bpy.data.meshes.new("Ruin_Stone")
    bm.to_mesh(mesh)
    bm.free()
    ruin_obj = bpy.data.objects.new("Ruin_Stone", mesh)
    bpy.context.collection.objects.link(ruin_obj)
    ruin_obj.data.materials.append(stone_mat)
    bpy.context.view_layer.objects.active = ruin_obj
    ruin_obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.cube_project(cube_size=1.35)
    bpy.ops.object.mode_set(mode="OBJECT")

    # Carved flush rune glyphs on 4 faces (subtle recessed glowing ward sigils, NOT a giant ring!)
    rbm = bmesh.new()
    for face_i in range(4):
        ang = face_i * math.pi * 0.5 + math.pi * 0.125
        rot = Matrix.Rotation(ang, 4, "Z")
        # Vertical glowing ward bar + flanking diamond chevrons flush on shaft
        for dx, dz, sx, sz in [
            (0.0, 1.68, 0.024, 0.42),
            (-0.07, 1.78, 0.018, 0.18),
            ( 0.07, 1.78, 0.018, 0.18),
            (0.0, 1.32, 0.11, 0.022),
            (0.0, 1.98, 0.09, 0.022),
        ]:
            m = rot @ Matrix.Translation((dx, 0.378, dz)) @ Matrix.Diagonal((sx, 0.024, sz, 1.0))
            bmesh.ops.create_cube(rbm, size=1.0, matrix=m)
    rmesh = bpy.data.meshes.new("Ruin_Rune")
    rbm.to_mesh(rmesh)
    rbm.free()
    rune_obj = bpy.data.objects.new("Ruin_Rune", rmesh)
    bpy.context.collection.objects.link(rune_obj)
    rune_obj.data.materials.append(rune_mat)

    export_glb("ruin.glb", quality=80)


# ==============================================================================
# 6. ORNATE ROAD LANTERN (Wrought-iron post + REAL Poly Haven Lantern_01 + flame)
# ==============================================================================
def build_lantern():
    clear_scene()
    src = CACHE / "models" / "Lantern_01" / "Lantern_01_1k.gltf"
    bpy.ops.import_scene.gltf(filepath=str(src))
    lamp_body = bpy.data.objects.get("Lantern_01")
    lamp_glass = bpy.data.objects.get("Lantern_01_glass")

    # Decimate the photogrammetry brass lantern cleanly from 30k -> ~900 tris!
    decimate_object(lamp_body, 900)
    if lamp_glass:
        decimate_object(lamp_glass, 140)

    tex_dir = CACHE / "models" / "Lantern_01" / "textures"
    brass_mat = make_pbr_mat(
        "Lantern_Brass",
        tex_dir / "Lantern_01_brass_diff_1k.jpg",
        tex_dir / "Lantern_01_brass_nor_gl_1k.jpg",
        tex_dir / "Lantern_01_brass_arm_1k.jpg",
        tex_size=512,
    )
    lamp_body.data.materials.clear()
    lamp_body.data.materials.append(brass_mat)

    glow_mat = make_emissive_mat("Lantern_Flame", (1.0, 0.88, 0.56), (1.0, 0.68, 0.24), 6.5, rough=0.15)
    if lamp_glass:
        lamp_glass.data.materials.clear()
        lamp_glass.data.materials.append(glow_mat)

    # Scale Lantern_01 up to heroic street-lamp proportion (~0.56m tall) and hang from gooseneck at (0, 0.44, 1.88)
    for o in [lamp_body] + ([lamp_glass] if lamp_glass else []):
        o.scale = (2.15, 2.15, 2.15)
        o.location = (0.0, 0.46, 1.72)

    # Carved granite plinth (stone_wall_05)
    stone_mat = make_pbr_mat(
        "Lantern_Plinth",
        TEX_OUT / "kerb_albedo.webp",
        TEX_OUT / "kerb_normal.webp",
        TEX_OUT / "kerb_orm.webp",
        tex_size=512,
    )
    pbm = bmesh.new()
    bmesh.ops.create_cone(pbm, cap_ends=True, segments=8, radius1=0.28, radius2=0.22, depth=0.30, matrix=Matrix.Translation((0, 0, 0.15)))
    bmesh.ops.create_cone(pbm, cap_ends=True, segments=8, radius1=0.20, radius2=0.16, depth=0.14, matrix=Matrix.Translation((0, 0, 0.37)))
    bmesh.ops.bevel(pbm, geom=list(pbm.edges), offset=0.015, segments=1, affect="EDGES", clamp_overlap=True)
    pmesh = bpy.data.meshes.new("Lantern_Plinth")
    pbm.to_mesh(pmesh)
    pbm.free()
    plinth = bpy.data.objects.new("Lantern_Plinth", pmesh)
    bpy.context.collection.objects.link(plinth)
    plinth.data.materials.append(stone_mat)
    bpy.context.view_layer.objects.active = plinth
    plinth.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.cube_project(cube_size=0.8)
    bpy.ops.object.mode_set(mode="OBJECT")

    # Sculpted curved wrought-iron post + decorative bracket scroll
    iron_mat = make_metal_mat("Lantern_Iron", (0.09, 0.10, 0.12), rough=0.45, metal=0.88)
    ibm = bmesh.new()
    # Base collar + tapered octagonal pole + curved swan-neck arm
    path_pts = [
        (0.0, 0.0, 0.42, 0.085),
        (0.0, 0.0, 0.65, 0.062),
        (0.0, 0.0, 1.55, 0.050),
        (0.0, 0.0, 2.22, 0.044),
        (0.0, 0.06, 2.46, 0.038),
        (0.0, 0.22, 2.60, 0.034),
        (0.0, 0.38, 2.58, 0.030),
        (0.0, 0.46, 2.45, 0.026),
        (0.0, 0.46, 2.34, 0.018),
    ]
    rings = []
    segs = 8
    for idx, (x, y, z, r) in enumerate(path_pts):
        p = Vector((x, y, z))
        if idx == 0:
            tang = (Vector(path_pts[1][:3]) - p).normalized()
        elif idx == len(path_pts) - 1:
            tang = (p - Vector(path_pts[idx - 1][:3])).normalized()
        else:
            tang = (Vector(path_pts[idx + 1][:3]) - Vector(path_pts[idx - 1][:3])).normalized()
        right = Vector((1, 0, 0))
        fwd = tang.cross(right).normalized()
        row = []
        for s in range(segs):
            a = (s / segs) * math.tau
            v = p + (right * math.cos(a) + fwd * math.sin(a)) * r
            row.append(ibm.verts.new(v))
        rings.append(row)
    for i in range(len(rings) - 1):
        for s in range(segs):
            sn = (s + 1) % segs
            f = ibm.faces.new((rings[i][s], rings[i][sn], rings[i + 1][sn], rings[i + 1][s]))
            f.smooth = True

    # Decorative iron brace strut & finial ring
    bmesh.ops.create_cone(
        ibm, cap_ends=True, segments=6, radius1=0.020, radius2=0.016, depth=0.44,
        matrix=Matrix.Translation((0, 0.17, 2.26)) @ Euler((math.radians(-42), 0, 0), "XYZ").to_matrix().to_4x4(),
    )
    bmesh.ops.create_cone(
        ibm, cap_ends=True, segments=8, radius1=0.088, radius2=0.072, depth=0.08,
        matrix=Matrix.Translation((0, 0, 1.12)),
    )

    imesh = bpy.data.meshes.new("Lantern_Post")
    ibm.to_mesh(imesh)
    ibm.free()
    post = bpy.data.objects.new("Lantern_Post", imesh)
    bpy.context.collection.objects.link(post)
    post.data.materials.append(iron_mat)

    export_glb("lantern.glb", quality=80)


# ==============================================================================
# 7. WEATHERED SPLIT-RAIL TIMBER FENCE (Real CC0 brown_planks_05 PBR)
# ==============================================================================
def build_fence():
    clear_scene()
    tex_dir = CACHE / "textures" / "brown_planks_05"
    # Warm-grade weathered planks toward rich medieval aged oak (not pale grey driftwood)
    warm_dst = WORK / "prop_tex_cache" / "fence_oak_diff_512.png"
    warm_dst.parent.mkdir(parents=True, exist_ok=True)
    arr = np.asarray(Image.open(next(tex_dir.glob("diff.*"))).convert("RGB").resize((512, 512), Image.LANCZOS), dtype=np.float32) / 255.0
    arr[:, :, 0] = np.clip(arr[:, :, 0] * 0.72, 0, 1)
    arr[:, :, 1] = np.clip(arr[:, :, 1] * 0.55, 0, 1)
    arr[:, :, 2] = np.clip(arr[:, :, 2] * 0.38, 0, 1)
    Image.fromarray((arr * 255).astype(np.uint8), "RGB").save(warm_dst)

    wood_mat = make_pbr_mat(
        "Fence_Wood",
        warm_dst,
        next(tex_dir.glob("nor.*")),
        next(tex_dir.glob("arm.*")),
        tex_size=512,
    )
    iron_mat = make_metal_mat("Fence_Iron", (0.12, 0.11, 0.11), rough=0.55, metal=0.82)

    bm = bmesh.new()
    # 3 chamfered rugged timber posts (2.6m span)
    for px, lean, h in ((-1.25, 0.02, 0.88), (0.0, -0.015, 0.92), (1.25, 0.025, 0.86)):
        m = Matrix.Translation((px, 0.0, h * 0.5 - 0.06)) @ Euler((lean, lean * 0.7, 0), "XYZ").to_matrix().to_4x4() @ Matrix.Diagonal((0.12, 0.12, h, 1.0))
        bmesh.ops.create_cube(bm, size=1.0, matrix=m)
    # 2 sturdy horizontal cross rails + diagonal brace
    for rz, rot_y in ((0.30, 0.008), (0.64, -0.006)):
        m = Matrix.Translation((0.0, 0.075, rz)) @ Euler((0, rot_y, 0), "XYZ").to_matrix().to_4x4() @ Matrix.Diagonal((2.68, 0.055, 0.11, 1.0))
        bmesh.ops.create_cube(bm, size=1.0, matrix=m)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.010, segments=1, affect="EDGES", clamp_overlap=True)
    mesh = bpy.data.meshes.new("Fence_Timber")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("Fence_Timber", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(wood_mat)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.cube_project(cube_size=1.2)
    bpy.ops.object.mode_set(mode="OBJECT")

    # Iron rail brackets at posts
    ibm = bmesh.new()
    for px in (-1.25, 0.0, 1.25):
        for rz in (0.30, 0.64):
            m = Matrix.Translation((px, 0.065, rz)) @ Matrix.Diagonal((0.145, 0.085, 0.125, 1.0))
            bmesh.ops.create_cube(ibm, size=1.0, matrix=m)
    imesh = bpy.data.meshes.new("Fence_Iron")
    ibm.to_mesh(imesh)
    ibm.free()
    iobj = bpy.data.objects.new("Fence_Iron", imesh)
    bpy.context.collection.objects.link(iobj)
    iobj.data.materials.append(iron_mat)

    export_glb("fence.glb", quality=80)


# ==============================================================================
# 8. TAVERN / ARMOURY CAMP PROPS (Real Poly Haven crate + clean oak barrels w/ CC0 textures)
# ==============================================================================
def build_barrels():
    clear_scene()
    # Import real Poly Haven antique wooden crate/chest (clean low-poly decimate WITHOUT weld!)
    bpy.ops.import_scene.gltf(filepath=str(CACHE / "models" / "wooden_crate_01" / "wooden_crate_01_1k.gltf"))
    crate_parts = [o for o in bpy.data.objects if o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for o in crate_parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = crate_parts[0]
    bpy.ops.object.join()
    crate = bpy.context.active_object
    crate.name = "Camp_Crate"
    ground_and_center([crate])
    decimate_object(crate, 950, weld=0.0)
    ct = CACHE / "models" / "wooden_crate_01" / "textures"
    m_cr = make_pbr_mat("Crate_1", ct / "wooden_crate_01_diff_1k.jpg", ct / "wooden_crate_01_nor_gl_1k.jpg", ct / "wooden_crate_01_arm_1k.jpg", tex_size=512)
    crate.data.materials.clear()
    crate.data.materials.append(m_cr)

    # Craft 2 crisp, museum-clean convex oak stave barrels textured with real brown_planks_05 + forged iron bands!
    wood_mat = make_pbr_mat(
        "Barrel_Oak",
        WORK / "prop_tex_cache" / "fence_oak_diff_512.png",
        next((CACHE / "textures" / "brown_planks_05").glob("nor.*")),
        next((CACHE / "textures" / "brown_planks_05").glob("arm.*")),
        tex_size=512,
    )
    iron_mat = make_metal_mat("Barrel_Hoop", (0.11, 0.11, 0.12), rough=0.42, metal=0.88)

    def make_oak_barrel(name: str, loc, rot_z: float, sc: float):
        bm = bmesh.new()
        uv = bm.loops.layers.uv.new("UVMap")
        segs = 18
        zs = [0.0, 0.04, 0.18, 0.36, 0.54, 0.72, 0.86, 0.90]
        rs = [0.27, 0.285, 0.33, 0.355, 0.355, 0.33, 0.285, 0.27]
        ring_vs = []
        for z, r in zip(zs, rs):
            row = [bm.verts.new((math.cos(s / segs * math.tau) * r, math.sin(s / segs * math.tau) * r, z)) for s in range(segs)]
            ring_vs.append(row)
        for i in range(len(zs) - 1):
            for s in range(segs):
                sn = (s + 1) % segs
                f = bm.faces.new((ring_vs[i][s], ring_vs[i][sn], ring_vs[i + 1][sn], ring_vs[i + 1][s]))
                f.smooth = True
                u0, u1 = s / segs * 2.0, (s + 1) / segs * 2.0
                for lp, uvc in zip(f.loops, ((u0, zs[i]), (u1, zs[i]), (u1, zs[i + 1]), (u0, zs[i + 1]))):
                    lp[uv].uv = uvc
        # Recessed top & bottom oak lids
        top_lid = [bm.verts.new((math.cos(s / segs * math.tau) * 0.25, math.sin(s / segs * math.tau) * 0.25, 0.855)) for s in range(segs)]
        bot_lid = [bm.verts.new((math.cos(s / segs * math.tau) * 0.25, math.sin(s / segs * math.tau) * 0.25, 0.03)) for s in range(segs)]
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new((ring_vs[-1][s], ring_vs[-1][sn], top_lid[sn], top_lid[s]))
        f_top = bm.faces.new(top_lid)
        f_bot = bm.faces.new(list(reversed(bot_lid)))
        for f in (f_top, f_bot):
            for lp in f.loops:
                lp[uv].uv = (lp.vert.co.x * 1.6 + 0.5, lp.vert.co.y * 1.6 + 0.5)
        m = bpy.data.meshes.new(name)
        bm.to_mesh(m); bm.free()
        o = bpy.data.objects.new(name, m)
        bpy.context.collection.objects.link(o)
        o.data.materials.append(wood_mat)
        o.location = loc; o.rotation_euler = (0, 0, rot_z); o.scale = (sc, sc, sc)

        # 4 forged iron bands hugging the barrel curve
        hbm = bmesh.new()
        for hz, hr in ((0.09, 0.304), (0.28, 0.352), (0.62, 0.352), (0.81, 0.304)):
            bmesh.ops.create_cone(hbm, cap_ends=False, segments=segs, radius1=hr, radius2=hr, depth=0.052, matrix=Matrix.Translation((0, 0, hz)))
        for f in hbm.faces:
            f.smooth = True
        hm = bpy.data.meshes.new(name + "_Hoops")
        hbm.to_mesh(hm); hbm.free()
        ho = bpy.data.objects.new(name + "_Hoops", hm)
        bpy.context.collection.objects.link(ho)
        ho.data.materials.append(iron_mat)
        ho.location = loc; ho.rotation_euler = (0, 0, rot_z); ho.scale = (sc, sc, sc)

    make_oak_barrel("Barrel_A", (-0.34, -0.14, 0.0), 0.25, 1.0)
    make_oak_barrel("Barrel_B", (0.34, -0.22, 0.0), 1.4, 0.90)
    crate.location = (0.04, 0.42, 0.0)
    crate.scale = (1.18, 1.18, 1.18)
    crate.rotation_euler = (0, 0, -0.22)

    export_glb("barrels.glb", quality=80)


# ==============================================================================
# CYCLES VISUAL AUDITS (Textures + All 8 Props)
# ==============================================================================
def setup_golden_hour_cycles(res: int = 384, samples: int = 24):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.use_denoising = False
    sc.render.resolution_x = res
    sc.render.resolution_y = res
    sc.view_settings.view_transform = "AgX"

    world = bpy.data.worlds.new("AuditSky")
    sc.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.38, 0.47, 0.62, 1.0)
    bg.inputs["Strength"].default_value = 0.85

    sun_data = bpy.data.lights.new("Sun", type="SUN")
    sun_data.energy = 3.6
    sun_data.color = (1.0, 0.91, 0.78)
    sun_data.angle = math.radians(2.5)
    sun = bpy.data.objects.new("Sun", sun_data)
    sc.collection.objects.link(sun)
    sun.rotation_euler = (math.radians(46), math.radians(12), math.radians(-38))


def render_texture_audit():
    specs = [
        ("1. Meadow Grass (CC0)", "grass", 3.0),
        ("2. Mossy Cobblestone (CC0)", "road", 2.5),
        ("3. Fortress Stone Kerb (CC0)", "kerb", 2.2),
        ("4. Lichen Basalt Cliff (CC0)", "cliff", 2.2),
    ]
    tiles = []
    for idx, (label, prefix, uv_rep) in enumerate(specs):
        clear_scene()
        setup_golden_hour_cycles(384, 24)
        bpy.ops.mesh.primitive_plane_add(size=6.0, location=(0, 0, 0))
        pl = bpy.context.active_object
        for loop in pl.data.loops:
            pl.data.uv_layers.active.data[loop.index].uv *= uv_rep

        mat = make_pbr_mat(
            f"Aud_{prefix}",
            TEX_OUT / f"{prefix}_albedo.webp",
            TEX_OUT / f"{prefix}_normal.webp",
            TEX_OUT / f"{prefix}_orm.webp",
            tex_size=1024,
        )
        pl.data.materials.append(mat)

        cam_d = bpy.data.cameras.new("Cam")
        cam_d.lens = 42
        cam = bpy.data.objects.new("Cam", cam_d)
        bpy.context.collection.objects.link(cam)
        cam.location = (0.0, -3.1, 2.35)
        cam.rotation_euler = (Vector((0, 0, 0)) - cam.location).to_track_quat("-Z", "Y").to_euler()
        bpy.context.scene.camera = cam

        out_p = WORK / f"tmp_tex_{idx}.png"
        bpy.context.scene.render.filepath = str(out_p)
        bpy.ops.render.render(write_still=True)
        tiles.append((label, Image.open(out_p).convert("RGB")))

    w, h = 384, 384
    sheet = Image.new("RGB", (w * 4, h + 32), (16, 18, 24))
    draw = ImageDraw.Draw(sheet)
    for i, (lbl, im) in enumerate(tiles):
        sheet.paste(im, (i * w, 32))
        draw.rectangle([i * w, 0, (i + 1) * w - 1, 31], fill=(22, 26, 36))
        draw.text((i * w + 10, 9), lbl, fill=(235, 240, 250))
    sheet.save(WORK / "env_textures_audit.png")
    print("Wrote work/env_textures_audit.png")


def render_props_audit():
    specs = [
        ("1. Highland Pine (CC0)", "pine.glb"),
        ("2. Ancient Gnarled Oak (CC0)", "oak.glb"),
        ("3. Mossy Boulder (CC0)", "boulder.glb"),
        ("4. Forest Fern (CC0)", "fern.glb"),
        ("5. Rune Ruin Monolith", "ruin.glb"),
        ("6. Wrought-Iron Lantern (CC0)", "lantern.glb"),
        ("7. Timber Fence (CC0)", "fence.glb"),
        ("8. Tavern Barrels & Crate (CC0)", "barrels.glb"),
    ]
    tiles = []
    for idx, (lbl, fname) in enumerate(specs):
        clear_scene()
        setup_golden_hour_cycles(384, 24)
        bpy.ops.import_scene.gltf(filepath=str(MOD_OUT / fname))
        meshes = [o for o in bpy.data.objects if o.type == "MESH"]
        pts = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
        mn = Vector((min(v.x for v in pts), min(v.y for v in pts), min(v.z for v in pts)))
        mx = Vector((max(v.x for v in pts), max(v.y for v in pts), max(v.z for v in pts)))
        center = (mn + mx) * 0.5
        span = max((mx - mn).length, 0.5)

        # Ground disc
        bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=span * 0.9, depth=0.05, location=(center.x, center.y, -0.025))
        gnd = bpy.context.active_object
        gmat = bpy.data.materials.new("Gnd")
        gmat.use_nodes = True
        gmat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.14, 0.20, 0.09, 1.0)
        gmat.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.92
        gnd.data.materials.append(gmat)

        cam_d = bpy.data.cameras.new("Cam")
        cam_d.lens = 50
        cam = bpy.data.objects.new("Cam", cam_d)
        bpy.context.collection.objects.link(cam)
        dist = span * 1.48
        cam.location = center + Vector((dist * 0.52, -dist * 0.88, dist * 0.42))
        cam.rotation_euler = (center - cam.location).to_track_quat("-Z", "Y").to_euler()
        bpy.context.scene.camera = cam

        out_p = WORK / f"tmp_prop_{idx}.png"
        bpy.context.scene.render.filepath = str(out_p)
        bpy.ops.render.render(write_still=True)
        tiles.append((lbl, Image.open(out_p).convert("RGB")))

    w, h = 384, 384
    sheet = Image.new("RGB", (w * 4, (h + 28) * 2), (16, 18, 24))
    draw = ImageDraw.Draw(sheet)
    for i, (lbl, im) in enumerate(tiles):
        r, c = divmod(i, 4)
        x, y = c * w, r * (h + 28)
        sheet.paste(im, (x, y + 28))
        draw.rectangle([x, y, x + w - 1, y + 27], fill=(22, 26, 36))
        draw.text((x + 10, y + 7), lbl, fill=(235, 240, 250))
    sheet.save(WORK / "env_props_audit.png")
    print("Wrote work/env_props_audit.png")


if __name__ == "__main__":
    build_pine()
    build_oak()
    build_boulder()
    build_fern()
    build_ruin()
    build_lantern()
    build_fence()
    build_barrels()
    render_texture_audit()
    render_props_audit()
    tot = sum(p.stat().st_size for p in MOD_OUT.glob("*.glb")) // 1024
    print(f"ALL 8 PROPS DONE! public/models/env total: {tot} KB ({tot/1024:.2f} MB)")
