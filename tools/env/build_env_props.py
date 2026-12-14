#!/usr/bin/env python3
"""Builds realistic, game-ready PBR 3D environment props for Riftward in headless Blender
using `bmesh` organic sculpting + shared procedural WebP PBR textures (furrowed bark,
layered foliage, weathered oak timber, forged iron, carved stone), exports compact GLBs
under `public/models/env/`, and renders TWO visual Cycles audit sheets:
  - `work/env_textures_audit.png` (all 4 baked 1024px terrain materials on lit 3D geometry!)
  - `work/env_props_audit.png`    (all 7 sculpted 3D props!)
"""
import math
import random
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector
from PIL import Image, ImageDraw

ROOT = Path('/root/.t3/projects/openjam')
TEX_DIR = ROOT / 'public' / 'textures' / 'env'
OUT_DIR = ROOT / 'public' / 'models' / 'env'
OUT_DIR.mkdir(parents=True, exist_ok=True)
WORK = ROOT / 'work'
WORK.mkdir(parents=True, exist_ok=True)


# ---------------------------------------------------------------- Compact Procedural PBR Textures for Props

def _noise2(u, v, px, py, seed):
    x, y = u * px, v * py
    x0, y0 = np.floor(x).astype(np.int32), np.floor(y).astype(np.int32)
    fx, fy = (x - x0).astype(np.float32), (y - y0).astype(np.float32)
    sx, sy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    def h(ix, iy):
        v0 = (ix.astype(np.int64) * 374761393 + iy.astype(np.int64) * 668265263 + seed * 1274126177) & 0xFFFFFFFF
        v0 = ((v0 ^ (v0 >> 13)) * 1274126177) & 0xFFFFFFFF
        return ((v0 ^ (v0 >> 16)) & 0xFFFFFFFF).astype(np.float32) / 4294967296.0
    a, b = h(x0 % px, y0 % py), h((x0 + 1) % px, y0 % py)
    c, d = h(x0 % px, (y0 + 1) % py), h((x0 + 1) % px, (y0 + 1) % py)
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy


def _fbm2(u, v, fx, fy, seed, octs=4):
    amp, out, norm = 0.5, np.zeros_like(u, dtype=np.float32), 0.0
    for o in range(octs):
        out += amp * _noise2(u, v, fx * (2 ** o), fy * (2 ** o), seed + o * 29)
        norm += amp
        amp *= 0.5
    return out / norm


def _save_prop_maps(name, rgb, height, rough, metal=None, nrm_strength=6.0):
    tl = np.roll(np.roll(height, 1, 0), 1, 1)
    tc = np.roll(height, 1, 0)
    tr = np.roll(np.roll(height, 1, 0), -1, 1)
    ml = np.roll(height, 1, 1)
    mr = np.roll(height, -1, 1)
    bl = np.roll(np.roll(height, -1, 0), 1, 1)
    bc = np.roll(height, -1, 0)
    br = np.roll(np.roll(height, -1, 0), -1, 1)
    dx = ((tr + 2 * mr + br) - (tl + 2 * ml + bl)) * (0.25 * nrm_strength)
    dy = ((bl + 2 * bc + br) - (tl + 2 * tc + tr)) * (0.25 * nrm_strength)
    inv = 1.0 / np.sqrt(dx * dx + dy * dy + 1.0)
    nrm = np.stack([-dx * inv * 0.5 + 0.5, dy * inv * 0.5 + 0.5, inv * 0.5 + 0.5], axis=-1)
    ao = np.clip(0.55 + 0.45 * height, 0.35, 1.0)
    met = np.zeros_like(ao) if metal is None else metal
    orm = np.stack([ao, np.clip(rough, 0.15, 0.98), met], axis=-1)

    def sv(arr, suf, q=88):
        p = WORK / f'prop_{name}_{suf}.webp'
        Image.fromarray(np.clip(arr * 255 + 0.5, 0, 255).astype(np.uint8), 'RGB').save(p, 'WEBP', quality=q, method=6)
        return p

    return sv(rgb, 'col', 88), sv(nrm, 'nrm', 92), sv(orm, 'orm', 86)


def generate_prop_textures():
    sz = 512
    lin = (np.arange(sz, dtype=np.float32) + 0.5) / sz
    u, v = np.meshgrid(lin, lin)

    # 1. Furrowed highland tree bark (vertical ridges, mossy crevices)
    w = (_fbm2(u, v, 4, 4, 701, 3) - 0.5) * 0.08
    furrow = 1.0 - np.abs(_fbm2((u + w) % 1.0, v, 14, 3, 709, 4) * 2.0 - 1.0)
    grain = _fbm2(u, v, 40, 12, 719, 3)
    h_bark = np.clip(0.65 * (furrow ** 1.4) + 0.35 * grain, 0, 1)
    moss = np.clip((_fbm2(u, v, 5, 5, 727, 3) - 0.55) * 3.0, 0, 1) * (1.0 - h_bark * 0.7)
    c_dark = np.array([0.13, 0.09, 0.07], dtype=np.float32)
    c_lit = np.array([0.30, 0.23, 0.17], dtype=np.float32)
    c_moss = np.array([0.16, 0.26, 0.11], dtype=np.float32)
    col_bark = (c_dark + (c_lit - c_dark) * h_bark[..., None]) * (1 - 0.45 * moss[..., None]) + c_moss * (0.45 * moss[..., None])
    bark_maps = _save_prop_maps('bark', col_bark, h_bark, 0.86 + 0.10 * (1 - h_bark), nrm_strength=8.0)

    # 2. Layered organic foliage canopy (rich overlapping leaf clusters with deep interior shadow!)
    leaf1 = _fbm2(u, v, 16, 16, 733, 4)
    leaf2 = 1.0 - np.abs(_fbm2(u, v, 32, 32, 743, 3) * 2.0 - 1.0)
    h_leaf = np.clip(0.55 * leaf1 + 0.45 * leaf2, 0, 1)
    c_sh = np.array([0.16, 0.24, 0.11], dtype=np.float32)
    c_hi = np.array([0.46, 0.58, 0.28], dtype=np.float32)
    col_leaf = c_sh + (c_hi - c_sh) * (h_leaf ** 1.15)[..., None]
    leaf_maps = _save_prop_maps('foliage', col_leaf, h_leaf, 0.72 + 0.20 * (1 - h_leaf), nrm_strength=6.5)

    # 3. Pine needle bough texture (directional needle sprays!)
    needles = 1.0 - np.abs(_fbm2(u, v, 44, 10, 751, 3) * 2.0 - 1.0)
    tuft = _fbm2(u, v, 10, 10, 757, 4)
    h_pine = np.clip(0.58 * needles + 0.42 * tuft, 0, 1)
    cp_sh = np.array([0.08, 0.16, 0.10], dtype=np.float32)
    cp_hi = np.array([0.22, 0.36, 0.18], dtype=np.float32)
    col_pine = cp_sh + (cp_hi - cp_sh) * h_pine[..., None]
    pine_maps = _save_prop_maps('pine', col_pine, h_pine, 0.76 + 0.18 * (1 - h_pine), nrm_strength=7.0)

    # 4. Weathered oak timber planks (barrels & fences)
    plank = _fbm2(u, v, 6, 36, 761, 4)
    knot = np.clip(1.0 - np.abs(_fbm2(u, v, 12, 6, 769, 3) * 2 - 1), 0, 1)
    h_wood = np.clip(0.70 * plank + 0.30 * knot, 0, 1)
    cw_d = np.array([0.18, 0.12, 0.08], dtype=np.float32)
    cw_l = np.array([0.40, 0.28, 0.18], dtype=np.float32)
    col_wood = cw_d + (cw_l - cw_d) * h_wood[..., None]
    wood_maps = _save_prop_maps('wood', col_wood, h_wood, 0.78 + 0.16 * (1 - h_wood), nrm_strength=5.5)

    return {'bark': bark_maps, 'foliage': leaf_maps, 'pine': pine_maps, 'wood': wood_maps}


# ---------------------------------------------------------------- Blender Material Helpers

def make_pbr_mat(name, col_p, nrm_p, orm_p, *, double_sided=False, use_vcol=True, roughness_mult=1.0, metallic_mult=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = not double_sided
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')

    def load(p, non_color=False):
        t = nt.nodes.new('ShaderNodeTexImage')
        im = bpy.data.images.load(str(p), check_existing=True)
        im.colorspace_settings.name = 'Non-Color' if non_color else 'sRGB'
        t.image = im
        return t

    t_col = load(col_p, False)
    t_nrm = load(nrm_p, True)
    t_orm = load(orm_p, True)

    if use_vcol:
        vc = nt.nodes.new('ShaderNodeVertexColor')
        vc.layer_name = 'Col'
        mix_n = nt.nodes.new('ShaderNodeMix')
        mix_n.data_type = 'RGBA'
        mix_n.blend_type = 'MULTIPLY'
        mix_n.inputs['Factor'].default_value = 1.0
        nt.links.new(t_col.outputs['Color'], mix_n.inputs[6])
        nt.links.new(vc.outputs['Color'], mix_n.inputs[7])
        nt.links.new(mix_n.outputs[2], bsdf.inputs['Base Color'])
    else:
        nt.links.new(t_col.outputs['Color'], bsdf.inputs['Base Color'])

    sep = nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(t_orm.outputs['Color'], sep.inputs['Color'])
    nt.links.new(sep.outputs['Green'], bsdf.inputs['Roughness'])
    if metallic_mult > 0.0:
        bsdf.inputs['Metallic'].default_value = metallic_mult
    else:
        nt.links.new(sep.outputs['Blue'], bsdf.inputs['Metallic'])

    nrm_n = nt.nodes.new('ShaderNodeNormalMap')
    nt.links.new(t_nrm.outputs['Color'], nrm_n.inputs['Color'])
    nt.links.new(nrm_n.outputs['Normal'], bsdf.inputs['Normal'])

    # Standard glTF occlusion socket
    ng = bpy.data.node_groups.get('glTF Material Output') or bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
    if 'Occlusion' not in [s.name for s in ng.interface.items_tree]:
        ng.interface.new_socket(name='Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
    gout = nt.nodes.new('ShaderNodeGroup')
    gout.node_tree = ng
    nt.links.new(sep.outputs['Red'], gout.inputs['Occlusion'])
    return mat


def make_solid_mat(name, color, roughness=0.5, metallic=0.0, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = (*color, 1.0)
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = metallic
    if emission is not None and emission_strength > 0:
        bsdf.inputs['Emission Color'].default_value = (*emission, 1.0)
        bsdf.inputs['Emission Strength'].default_value = emission_strength
    return mat


def finalize_mesh(bm, name, mat, smooth=True, smart_uv=False):
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    if smart_uv:
        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.01)
        bpy.ops.object.mode_set(mode='OBJECT')
    return obj


def add_tube(bm, uv_layer, col_layer, pts, radii, segs=8, u_scale=1.0, v_scale=0.5, shade_fn=None, cap_top=True):
    """Add an organic tapered curved tube/trunk/branch with clean cylindrical UVs & vertex AO."""
    rings = []
    v_acc = 0.0
    for idx, (pt, rad) in enumerate(zip(pts, radii)):
        p = Vector(pt)
        if idx > 0:
            v_acc += (p - Vector(pts[idx - 1])).length * v_scale
        if idx == 0:
            tang = (Vector(pts[1]) - p).normalized()
        elif idx == len(pts) - 1:
            tang = (p - Vector(pts[idx - 1])).normalized()
        else:
            tang = (Vector(pts[idx + 1]) - Vector(pts[idx - 1])).normalized()
        ref = Vector((1, 0, 0)) if abs(tang.x) < 0.85 else Vector((0, 1, 0))
        side1 = tang.cross(ref).normalized()
        side2 = tang.cross(side1).normalized()
        ring = []
        for s in range(segs):
            a = (s / segs) * math.tau
            # Subtle organic bark fluting on root flare
            flute = 1.0 + (0.18 * math.sin(a * 4.0 + 0.5) if idx == 0 else 0.04 * math.sin(a * 3.0 + idx))
            off = (side1 * math.cos(a) + side2 * math.sin(a)) * (rad * flute)
            ring.append(bm.verts.new(p + off))
        rings.append((ring, v_acc, idx / max(1, len(pts) - 1)))

    for r_i in range(len(rings) - 1):
        r0, v0, t0 = rings[r_i]
        r1, v1, t1 = rings[r_i + 1]
        for s in range(segs):
            sn = (s + 1) % segs
            f = bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
            u0, u1 = (s / segs) * u_scale, ((s + 1) / segs) * u_scale
            uvs = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
            ts = [t0, t0, t1, t1]
            for loop, uv, tt in zip(f.loops, uvs, ts):
                loop[uv_layer].uv = uv
                c = shade_fn(loop.vert.co, tt) if shade_fn else (1.0, 1.0, 1.0, 1.0)
                loop[col_layer] = c
    if cap_top:
        top_ring, vt, _ = rings[-1]
        f = bm.faces.new(top_ring)
        for loop in f.loops:
            loop[uv_layer].uv = (0.5, vt)
            loop[col_layer] = (0.85, 0.85, 0.85, 1.0)


def export_selected(objs, out_path: Path):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(
        filepath=str(out_path),
        export_format='GLB',
        use_selection=True,
        export_image_format='WEBP',
        export_image_quality=88,
        export_apply=True,
    )
    tris = sum(len(o.data.polygons) for o in objs if o.type == 'MESH')
    print(f'Exported {out_path.name:18s}  {out_path.stat().st_size // 1024:3d} KB  ({tris} polys)')


# ---------------------------------------------------------------- 1. HIGHLAND ALPINE PINE

def build_pine(prop_tex):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rng = random.Random(101)
    mat_bark = make_pbr_mat('Pine_Bark', *prop_tex['bark'])
    mat_pine = make_pbr_mat('Pine_Needles', *prop_tex['pine'], double_sided=True)

    # Gnarled tapered trunk with root flare
    bm_t = bmesh.new()
    uv_t = bm_t.loops.layers.uv.new('UVMap')
    col_t = bm_t.loops.layers.color.new('Col')
    pts = [(0.0, 0.0, -0.15), (0.04, -0.02, 0.85), (0.09, 0.03, 2.0), (0.05, 0.05, 3.2), (-0.02, 0.02, 4.4), (0.0, 0.0, 5.4)]
    rads = [0.42, 0.25, 0.20, 0.14, 0.08, 0.02]
    add_tube(bm_t, uv_t, col_t, pts, rads, segs=8, u_scale=1.2, v_scale=0.65,
             shade_fn=lambda co, t: (0.65 + 0.35 * t, 0.65 + 0.35 * t, 0.65 + 0.35 * t, 1.0))
    trunk = finalize_mesh(bm_t, 'Pine_Trunk', mat_bark)

    # Layered sculpted drooping bough fronds (6 irregular tiers, 30 sculpted curved pine boughs!)
    bm_f = bmesh.new()
    uv_f = bm_f.loops.layers.uv.new('UVMap')
    col_f = bm_f.loops.layers.color.new('Col')

    tiers = [
        (1.45, 2.05, 7, 0.28),
        (2.15, 1.78, 7, 0.24),
        (2.85, 1.48, 6, 0.20),
        (3.52, 1.15, 5, 0.18),
        (4.18, 0.82, 5, 0.14),
        (4.78, 0.48, 4, 0.10),
    ]
    for ti, (z_base, reach, count, droop) in enumerate(tiers):
        t_h = ti / (len(tiers) - 1)
        a_off = ti * 0.72
        for bi in range(count):
            ang = a_off + (bi / count) * math.tau + rng.uniform(-0.22, 0.22)
            r_len = reach * rng.uniform(0.84, 1.16)
            w_half = r_len * rng.uniform(0.30, 0.40)
            z0 = z_base + rng.uniform(-0.14, 0.14)
            ca, sa = math.cos(ang), math.sin(ang)
            tx, ty = -sa, ca

            # Sculpted 3D vaulted needle frond (3 longitudinal steps x 3 cross-section pts = curved tufted bough!)
            rows = []
            for li, lf in enumerate((0.0, 0.42, 0.78, 1.0)):
                rad_l = lf * r_len
                # Arch up slightly mid-bough then droop gracefully at tips
                z_l = z0 + math.sin(lf * math.pi) * 0.14 - (lf ** 1.5) * droop * r_len
                w_l = w_half * math.sin(max(0.08, lf) * math.pi * 0.92) * (1.15 - 0.35 * lf)
                # Center spine higher than side edges -> rich volumetric 3D frond!
                arch_z = w_l * 0.38
                p_l = Vector((ca * rad_l - tx * w_l, sa * rad_l - ty * w_l, z_l - arch_z * 0.5))
                p_c = Vector((ca * rad_l, sa * rad_l, z_l + arch_z))
                p_r = Vector((ca * rad_l + tx * w_l, sa * rad_l + ty * w_l, z_l - arch_z * 0.5))
                rows.append((bm_f.verts.new(p_l), bm_f.verts.new(p_c), bm_f.verts.new(p_r), lf))

            for li in range(len(rows) - 1):
                l0, c0, r0, f0 = rows[li]
                l1, c1, r1, f1 = rows[li + 1]
                for quad, u0, u1 in (((l0, c0, c1, l1), 0.0, 0.5), ((c0, r0, r1, c1), 0.5, 1.0)):
                    face = bm_f.faces.new(quad)
                    for loop, (uu, vv, ff) in zip(face.loops, [(u0, f0, f0), (u1, f0, f0), (u1, f1, f1), (u0, f1, f1)]):
                        loop[uv_f].uv = (uu, vv)
                        # Deep shadowed interior near trunk -> sunlit lush highland pine tips & crown!
                        sh = 0.42 + 0.44 * ff + 0.24 * t_h
                        warm = 0.06 * ff * t_h
                        loop[col_f] = (min(1.15, sh + warm), min(1.15, sh + warm * 0.6), min(1.05, sh * 0.94), 1.0)

    # Crown spire tuft
    for bi in range(4):
        ang = bi * math.pi * 0.5 + 0.4
        ca, sa = math.cos(ang), math.sin(ang)
        v0 = bm_f.verts.new((0, 0, 5.62))
        v1 = bm_f.verts.new((ca * 0.34 - sa * 0.16, sa * 0.34 + ca * 0.16, 4.95))
        v2 = bm_f.verts.new((ca * 0.34 + sa * 0.16, sa * 0.34 - ca * 0.16, 4.95))
        face = bm_f.faces.new((v0, v1, v2))
        for loop, uv, s in zip(face.loops, [(0.5, 1.0), (0.0, 0.0), (1.0, 0.0)], [1.12, 0.85, 0.85]):
            loop[uv_f].uv = uv
            loop[col_f] = (s, s, s * 0.95, 1.0)

    foliage = finalize_mesh(bm_f, 'Pine_Foliage', mat_pine)
    export_selected([trunk, foliage], OUT_DIR / 'pine.glb')


# ---------------------------------------------------------------- 2. ANCIENT GNARLED HIGHLAND OAK

def build_oak(prop_tex):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rng = random.Random(202)
    mat_bark = make_pbr_mat('Oak_Bark', *prop_tex['bark'])
    mat_leaf = make_pbr_mat('Oak_Canopy', *prop_tex['foliage'])

    bm_t = bmesh.new()
    uv_t = bm_t.loops.layers.uv.new('UVMap')
    col_t = bm_t.loops.layers.color.new('Col')

    # Gnarled main trunk
    main_pts = [(0.0, 0.0, -0.15), (0.08, -0.05, 0.7), (0.16, 0.06, 1.55), (0.06, 0.12, 2.35)]
    add_tube(bm_t, uv_t, col_t, main_pts, [0.54, 0.34, 0.27, 0.21], segs=9, u_scale=1.4, v_scale=0.6,
             shade_fn=lambda co, t: (0.62 + 0.35 * t, 0.62 + 0.35 * t, 0.62 + 0.35 * t, 1.0))
    # 4 twisted primary limbs reaching into the canopy
    limbs = [
        [(0.08, 0.10, 2.15), (0.65, 0.45, 2.85), (1.30, 0.72, 3.35)],
        [(0.06, 0.10, 2.20), (-0.70, 0.38, 2.95), (-1.28, 0.62, 3.45)],
        [(0.05, 0.08, 2.10), (0.20, -0.78, 2.80), (0.48, -1.32, 3.25)],
        [(0.06, 0.12, 2.25), (-0.38, -0.58, 3.15), (-0.65, -0.95, 3.85)],
    ]
    for lpts in limbs:
        add_tube(bm_t, uv_t, col_t, lpts, [0.16, 0.11, 0.06], segs=6, u_scale=0.8, v_scale=0.7,
                 shade_fn=lambda co, t: (0.78, 0.76, 0.74, 1.0))
    trunk = finalize_mesh(bm_t, 'Oak_Trunk', mat_bark)

    # Organic sculpted multi-lobe volumetric leaf clusters (15 overlapping billowy clusters -> rich canopy silhouette!)
    bm_c = bmesh.new()
    clusters = [
        # (x, y, z, rx, ry, rz)
        (0.0, 0.1, 4.15, 1.35, 1.25, 0.92),
        (1.25, 0.72, 3.48, 1.15, 1.05, 0.80),
        (-1.22, 0.62, 3.55, 1.18, 1.08, 0.82),
        (0.50, -1.25, 3.32, 1.12, 1.02, 0.78),
        (-0.68, -0.92, 3.92, 1.08, 1.02, 0.82),
        (1.65, -0.25, 3.18, 0.90, 0.88, 0.68),
        (-1.55, -0.35, 3.22, 0.92, 0.86, 0.70),
        (0.18, 1.32, 3.52, 0.96, 0.92, 0.72),
        (0.85, 0.25, 4.35, 0.95, 0.88, 0.70),
        (-0.82, 0.18, 4.38, 0.92, 0.86, 0.70),
        (0.05, -0.45, 4.55, 0.88, 0.85, 0.66),
        (0.95, -0.82, 3.68, 0.84, 0.80, 0.65),
    ]
    for cx, cy, cz, rx, ry, rz in clusters:
        ret = bmesh.ops.create_icosphere(bm_c, subdivisions=2, radius=1.0)
        for v in ret['verts']:
            # Sculpt organic bumpy leaf-puff lobes (NOT smooth balloons!)
            p = v.co
            bump = (
                1.0
                + 0.18 * math.sin(p.x * 5.2 + cx * 3.1) * math.cos(p.y * 4.8 + cy * 2.7)
                + 0.14 * math.sin(p.z * 6.1 + cz * 2.3)
                + rng.uniform(-0.06, 0.06)
            )
            # Slightly flatten undersides of leaf puffs for realistic gravity droop
            z_mod = p.z * (0.72 if p.z < 0 else 1.08)
            v.co = Vector((cx + p.x * rx * bump, cy + p.y * ry * bump, cz + z_mod * rz * bump))

    uv_c = bm_c.loops.layers.uv.new('UVMap')
    col_c = bm_c.loops.layers.color.new('Col')
    center = Vector((0.0, 0.0, 3.65))
    for f in bm_c.faces:
        n = f.normal
        for loop in f.loops:
            p = loop.vert.co
            # Triplanar-style UVs for seamless foliage detail
            if abs(n.z) > 0.6:
                loop[uv_c].uv = (p.x * 0.55, p.y * 0.55)
            elif abs(n.x) > abs(n.y):
                loop[uv_c].uv = (p.y * 0.55, p.z * 0.55)
            else:
                loop[uv_c].uv = (p.x * 0.55, p.z * 0.55)
            # Rich volumetric ambient occlusion: deep dark-green core & undersides -> luminous sunlit crown!
            rad_out = min(1.0, (p - center).length / 2.3)
            up_light = max(0.0, min(1.0, (p.z - 2.65) / 2.2))
            sky_n = 0.5 + 0.5 * n.z
            sh = 0.36 + 0.36 * up_light + 0.24 * rad_out + 0.20 * sky_n
            # Subtle warm sunlit highlight on upper leaves
            loop[col_c] = (min(1.18, sh * 1.04), min(1.16, sh * 1.02), min(1.05, sh * 0.88), 1.0)

    canopy = finalize_mesh(bm_c, 'Oak_Canopy', mat_leaf)
    export_selected([trunk, canopy], OUT_DIR / 'oak.glb')


# ---------------------------------------------------------------- 3. MOSS-CAPPED CLIFF BOULDER

def build_boulder():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mat_rock = make_pbr_mat(
        'Boulder_Stone',
        TEX_DIR / 'cliff_albedo.webp',
        TEX_DIR / 'cliff_normal.webp',
        TEX_DIR / 'cliff_orm.webp',
    )
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0)
    # Sculpt crisp angular fractured granite/basalt planes
    planes = [
        (Vector((0.8, 0.3, 0.5)).normalized(), 0.72),
        (Vector((-0.7, 0.5, 0.4)).normalized(), 0.76),
        (Vector((0.2, -0.8, 0.5)).normalized(), 0.74),
        (Vector((-0.4, -0.5, 0.75)).normalized(), 0.70),
        (Vector((0.1, 0.2, 1.0)).normalized(), 0.66),
        (Vector((0.0, 0.0, -1.0)).normalized(), 0.42),
    ]
    for v in bm.verts:
        p = v.co.copy()
        p.x *= 1.28
        p.y *= 0.96
        p.z *= 0.82
        for pn, d in planes:
            proj = p.dot(pn)
            if proj > d:
                p -= pn * ((proj - d) * 0.62)
        crag = 0.08 * math.sin(p.x * 5.1 + 0.7) * math.cos(p.y * 4.7) + 0.05 * math.sin(p.z * 7.3)
        p += p.normalized() * crag
        p.z += 0.36  # sit solidly embedded in the ground
        v.co = p

    bm.normal_update()
    uv_l = bm.loops.layers.uv.new('UVMap')
    col_l = bm.loops.layers.color.new('Col')
    for f in bm.faces:
        n = f.normal
        for loop in f.loops:
            p = loop.vert.co
            if abs(n.z) > 0.65:
                loop[uv_l].uv = (p.x * 0.42, p.y * 0.42)
            elif abs(n.x) > abs(n.y):
                loop[uv_l].uv = (p.y * 0.42, p.z * 0.42)
            else:
                loop[uv_l].uv = (p.x * 0.42, p.z * 0.42)
            # Mossy green cap on upward-facing boulder surfaces + grounded base AO
            moss = max(0.0, min(1.0, (n.z - 0.52) / 0.38)) * max(0.0, min(1.0, (p.z - 0.20) / 0.5))
            base_ao = 0.58 + 0.42 * max(0.0, min(1.0, (p.z + 0.05) / 0.65))
            r = base_ao * (1.0 - 0.32 * moss)
            g = base_ao * (1.0 + 0.14 * moss)
            b = base_ao * (1.0 - 0.42 * moss)
            loop[col_l] = (r, g, b, 1.0)

    obj = finalize_mesh(bm, 'Boulder', mat_rock, smooth=False)
    # Apply slight smooth shading via auto-smooth feel: smooth on facets looks great with normal map
    for p in obj.data.polygons:
        p.use_smooth = True
    export_selected([obj], OUT_DIR / 'boulder.glb')


# ---------------------------------------------------------------- 4. WEATHERED ANCIENT RUNE PILLAR

def build_ruin():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mat_stone = make_pbr_mat(
        'Ruin_Stone',
        TEX_DIR / 'kerb_albedo.webp',
        TEX_DIR / 'kerb_normal.webp',
        TEX_DIR / 'kerb_orm.webp',
    )
    mat_rune = make_solid_mat('Ruin_Rune', (0.45, 0.88, 1.0), roughness=0.3, emission=(0.45, 0.88, 1.0), emission_strength=2.2)

    bm = bmesh.new()
    uv_l = bm.loops.layers.uv.new('UVMap')
    col_l = bm.loops.layers.color.new('Col')

    def add_box(cx, cy, cz, sx, sy, sz, shade=0.92, tilt_y=0.0):
        m = Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(tilt_y, 4, 'Y') @ Matrix.Diagonal((sx, sy, sz, 1))
        ret = bmesh.ops.create_cube(bm, size=1.0, matrix=m)
        for v in ret['verts']:
            for f in v.link_faces:
                n = f.normal
                for loop in f.loops:
                    p = loop.vert.co
                    loop[uv_l].uv = (p.x * 0.55 + p.y * 0.55, p.z * 0.55)
                    ao = shade * (0.72 + 0.28 * max(0.0, min(1.0, p.z / 2.2)))
                    loop[col_l] = (ao, ao * 1.01, ao * 1.02, 1.0)

    # Two-tiered weathered plinth base
    add_box(0, 0, 0.14, 1.12, 1.12, 0.28, shade=0.84)
    add_box(0, 0, 0.36, 0.88, 0.88, 0.18, shade=0.92)

    # Fluted octagonal broken column shaft (cleanly angled fracture at top!)
    segs = 12
    z_rings = [0.44, 0.95, 1.48, 1.98, 2.45]
    rings = []
    for ri, z in enumerate(z_rings):
        ring = []
        for s in range(segs):
            a = (s / segs) * math.tau
            flute = 0.34 if s % 2 == 0 else 0.305
            # Fractured diagonal shear on the top ring!
            zf = z + (0.38 * math.cos(a + 0.5) + 0.12 * math.sin(a * 3.0) if ri == len(z_rings) - 1 else 0.0)
            ring.append(bm.verts.new((math.cos(a) * flute, math.sin(a) * flute, zf)))
        rings.append((ring, ri))
    for ri in range(len(rings) - 1):
        r0, _ = rings[ri]
        r1, _ = rings[ri + 1]
        for s in range(segs):
            sn = (s + 1) % segs
            f = bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
            for loop in f.loops:
                p = loop.vert.co
                loop[uv_l].uv = (math.atan2(p.y, p.x) * 0.35, p.z * 0.55)
                ao = 0.78 + 0.26 * min(1.0, p.z / 2.4)
                loop[col_l] = (ao, ao, ao * 1.02, 1.0)
    top_f = bm.faces.new(rings[-1][0])
    for loop in top_f.loops:
        loop[uv_l].uv = (loop.vert.co.x, loop.vert.co.y)
        loop[col_l] = (0.76, 0.78, 0.75, 1.0)

    # Fallen broken drum chunk resting beside the plinth
    add_box(0.68, 0.28, 0.17, 0.52, 0.44, 0.34, shade=0.80, tilt_y=0.22)
    stone = finalize_mesh(bm, 'Ruin_Stone', mat_stone, smooth=False)

    # Faint glowing carved rune collar inlaid around column mid-height
    bm_r = bmesh.new()
    bmesh.ops.create_cone(bm_r, cap_ends=False, segments=12, radius1=0.348, radius2=0.348, depth=0.07, matrix=Matrix.Translation((0, 0, 1.48)))
    rune = finalize_mesh(bm_r, 'Ruin_Rune', mat_rune, smooth=False)
    export_selected([stone, rune], OUT_DIR / 'ruin.glb')


# ---------------------------------------------------------------- 5. MEDIEVAL WROUGHT-IRON ROAD LANTERN

def build_lantern():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mat_iron = make_solid_mat('Lantern_Iron', (0.14, 0.15, 0.18), roughness=0.45, metallic=0.82)
    mat_stone = make_pbr_mat('Lantern_Base', TEX_DIR / 'kerb_albedo.webp', TEX_DIR / 'kerb_normal.webp', TEX_DIR / 'kerb_orm.webp', use_vcol=False)
    mat_glow = make_solid_mat('Lantern_Glass', (1.0, 0.78, 0.36), roughness=0.25, emission=(1.0, 0.68, 0.24), emission_strength=3.4)

    # Stone plinth
    bm_s = bmesh.new()
    bmesh.ops.create_cone(bm_s, cap_ends=True, segments=6, radius1=0.22, radius2=0.16, depth=0.34, matrix=Matrix.Translation((0, 0, 0.17)))
    stone = finalize_mesh(bm_s, 'Lantern_Plinth', mat_stone, smooth=False, smart_uv=True)

    # Forged-iron post + curved gooseneck arm + hexagonal lantern cap & base
    bm_i = bmesh.new()
    uv_i = bm_i.loops.layers.uv.new('UVMap')
    col_i = bm_i.loops.layers.color.new('Col')
    post_pts = [(0, 0, 0.30), (0, 0, 1.75), (0.04, 0, 2.08), (0.20, 0, 2.24), (0.40, 0, 2.20), (0.48, 0, 2.04)]
    add_tube(bm_i, uv_i, col_i, post_pts, [0.055, 0.042, 0.036, 0.032, 0.028, 0.024], segs=6)
    # Lantern roof cap & bottom finial hanging at (0.48, 0, 1.78)
    bmesh.ops.create_cone(bm_i, cap_ends=True, segments=6, radius1=0.19, radius2=0.03, depth=0.16, matrix=Matrix.Translation((0.48, 0, 1.98)))
    bmesh.ops.create_cone(bm_i, cap_ends=True, segments=6, radius1=0.04, radius2=0.13, depth=0.10, matrix=Matrix.Translation((0.48, 0, 1.60)))
    iron = finalize_mesh(bm_i, 'Lantern_Iron', mat_iron, smooth=False)

    # Warm glowing amber lantern housing
    bm_g = bmesh.new()
    bmesh.ops.create_cone(bm_g, cap_ends=True, segments=6, radius1=0.10, radius2=0.13, depth=0.28, matrix=Matrix.Translation((0.48, 0, 1.78)))
    glow = finalize_mesh(bm_g, 'Lantern_Glow', mat_glow, smooth=False)
    export_selected([stone, iron, glow], OUT_DIR / 'lantern.glb')


# ---------------------------------------------------------------- 6. SPLIT-RAIL TIMBER FENCE & 7. CAMP BARRELS

def build_fence(prop_tex):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mat_wood = make_pbr_mat('Fence_Wood', *prop_tex['wood'])
    bm = bmesh.new()
    uv_l = bm.loops.layers.uv.new('UVMap')
    col_l = bm.loops.layers.color.new('Col')

    def plank(cx, cy, cz, sx, sy, sz, rx=0.0, ry=0.0, rz=0.0, shade=0.9):
        m = Matrix.Translation((cx, cy, cz)) @ Euler((rx, ry, rz)).to_matrix().to_4x4() @ Matrix.Diagonal((sx, sy, sz, 1))
        ret = bmesh.ops.create_cube(bm, size=1.0, matrix=m)
        for v in ret['verts']:
            for f in v.link_faces:
                for loop in f.loops:
                    p = loop.vert.co
                    loop[uv_l].uv = ((p.x + p.y) * 0.55, p.z * 0.55)
                    ao = shade * (0.72 + 0.28 * max(0.0, min(1.0, p.z / 0.9)))
                    loop[col_l] = (ao, ao, ao, 1.0)

    # 3 weathered posts + 4 rustic split rails spanning 3.2 units along X
    plank(-1.45, 0.0, 0.42, 0.14, 0.14, 0.92, ry=0.04, shade=0.88)
    plank(0.02, 0.03, 0.44, 0.15, 0.14, 0.96, ry=-0.03, shade=0.92)
    plank(1.48, -0.02, 0.41, 0.14, 0.14, 0.90, ry=0.05, shade=0.86)
    plank(-0.72, 0.05, 0.68, 1.56, 0.07, 0.11, ry=-0.03, shade=0.95)
    plank(-0.72, 0.05, 0.34, 1.54, 0.07, 0.11, ry=0.02, shade=0.85)
    plank(0.75, -0.04, 0.66, 1.56, 0.07, 0.11, ry=0.03, shade=0.93)
    plank(0.75, -0.04, 0.32, 1.55, 0.07, 0.11, ry=-0.02, shade=0.84)

    obj = finalize_mesh(bm, 'Fence', mat_wood, smooth=False)
    export_selected([obj], OUT_DIR / 'fence.glb')


def build_barrels(prop_tex):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mat_wood = make_pbr_mat('Barrel_Wood', *prop_tex['wood'])
    mat_iron = make_solid_mat('Barrel_Iron', (0.18, 0.19, 0.22), roughness=0.45, metallic=0.80)

    bm_w = bmesh.new()
    uv_w = bm_w.loops.layers.uv.new('UVMap')
    col_w = bm_w.loops.layers.color.new('Col')
    bm_i = bmesh.new()

    def add_barrel(cx, cy, cz, h=0.72, r=0.26, tilt=0.0):
        pts = [(cx, cy, cz), (cx, cy, cz + h * 0.25), (cx, cy, cz + h * 0.5), (cx, cy, cz + h * 0.75), (cx, cy, cz + h)]
        rads = [r * 0.86, r * 0.98, r * 1.03, r * 0.98, r * 0.86]
        add_tube(bm_w, uv_w, col_w, pts, rads, segs=10, u_scale=1.5, v_scale=1.2,
                 shade_fn=lambda co, t: (0.78 + 0.22 * t, 0.76 + 0.22 * t, 0.74 + 0.22 * t, 1.0))
        for zf, rf in ((0.22, 0.99), (0.78, 0.99)):
            bmesh.ops.create_cone(bm_i, cap_ends=False, segments=10, radius1=r * rf, radius2=r * rf, depth=0.055,
                                  matrix=Matrix.Translation((cx, cy, cz + h * zf)))

    add_barrel(-0.28, -0.10, 0.0, 0.72, 0.26)
    add_barrel(0.28, -0.18, 0.0, 0.68, 0.24)
    # Small wooden supply crate tucked beside the two barrels
    m = Matrix.Translation((0.02, 0.34, 0.26)) @ Matrix.Rotation(0.32, 4, 'Z') @ Matrix.Diagonal((0.54, 0.50, 0.52, 1))
    ret = bmesh.ops.create_cube(bm_w, size=1.0, matrix=m)
    for v in ret['verts']:
        for f in v.link_faces:
            for loop in f.loops:
                p = loop.vert.co
                loop[uv_w].uv = ((p.x + p.y) * 0.8, p.z * 0.8)
                loop[col_w] = (0.90, 0.86, 0.80, 1.0)

    wood = finalize_mesh(bm_w, 'Barrels_Wood', mat_wood, smooth=False)
    iron = finalize_mesh(bm_i, 'Barrels_Iron', mat_iron, smooth=False)
    export_selected([wood, iron], OUT_DIR / 'barrels.glb')


# ---------------------------------------------------------------- Cycles Visual Audits (Textures + Props!)

def render_audits():
    # 1. Terrain PBR texture audit sheet (4 lit 3D tiles side by side under golden-hour sun!)
    tile = 320
    sheet_t = Image.new('RGB', (tile * 4, tile), (20, 22, 26))
    draw_t = ImageDraw.Draw(sheet_t)
    for idx, (nm, label) in enumerate([
        ('grass', '1. Highland Meadow (1024px PBR)'),
        ('road',  '2. Ancient Cobblestone (1024px PBR)'),
        ('kerb',  '3. Chiseled Mossy Kerb (1024px PBR)'),
        ('cliff', '4. Stratified Basalt Cliff (1024px PBR)'),
    ]):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        scene = bpy.context.scene
        scene.render.engine = 'CYCLES'
        scene.cycles.device = 'CPU'
        scene.cycles.samples = 16
        scene.cycles.use_denoising = True
        scene.render.resolution_x = tile
        scene.render.resolution_y = tile
        scene.view_settings.view_transform = 'AgX'

        world = bpy.data.worlds.new('W')
        scene.world = world
        world.use_nodes = True
        bg = world.node_tree.nodes.get('Background')
        bg.inputs['Color'].default_value = (0.25, 0.30, 0.42, 1.0)
        bg.inputs['Strength'].default_value = 0.7

        ld = bpy.data.lights.new('Sun', type='SUN')
        ld.energy = 3.2
        ld.color = (1.0, 0.93, 0.82)
        lo = bpy.data.objects.new('Sun', ld)
        scene.collection.objects.link(lo)
        lo.rotation_euler = Euler((math.radians(42), math.radians(15), math.radians(-35)))

        bpy.ops.mesh.primitive_plane_add(size=4.0)
        pl = bpy.context.active_object
        mat = make_pbr_mat(nm, TEX_DIR / f'{nm}_albedo.webp', TEX_DIR / f'{nm}_normal.webp', TEX_DIR / f'{nm}_orm.webp', use_vcol=False)
        pl.data.materials.append(mat)
        # Repeat UVs 1.5x to visually prove seamless tiling!
        for loop in pl.data.uv_layers.active.data:
            loop.uv = (loop.uv.x * 1.5, loop.uv.y * 1.5)

        cam_d = bpy.data.cameras.new('Cam')
        cam_d.lens = 45
        cam = bpy.data.objects.new('Cam', cam_d)
        scene.collection.objects.link(cam)
        scene.camera = cam
        cam.location = Vector((0.0, -2.55, 2.55))
        cam.rotation_euler = (Vector((0, 0, 0)) - cam.location).to_track_quat('-Z', 'Y').to_euler()

        p_out = WORK / f'tmp_env_tex_{idx}.png'
        scene.render.filepath = str(p_out)
        bpy.ops.render.render(write_still=True)
        sheet_t.paste(Image.open(p_out).convert('RGB'), (idx * tile, 0))
        draw_t.rectangle([idx * tile + 4, 4, idx * tile + 305, 28], fill=(15, 17, 22))
        draw_t.text((idx * tile + 10, 10), label, fill=(240, 244, 250))

    sheet_t.save(WORK / 'env_textures_audit.png', optimize=True)
    print('Wrote work/env_textures_audit.png')

    # 2. All 6 sculpted 3D environment props studio sheet
    props = [
        ('pine.glb',    '1. Highland Pine',    (4.6, -5.5, 3.8), (0, 0, 2.5)),
        ('oak.glb',     '2. Ancient Oak',      (4.8, -5.6, 3.8), (0, 0, 2.5)),
        ('boulder.glb', '3. Mossy Boulder',    (2.1, -2.6, 1.5), (0, 0, 0.55)),
        ('ruin.glb',    '4. Rune Ruin Pillar', (2.8, -3.5, 2.2), (0.2, 0, 1.25)),
        ('lantern.glb', '5. Road Lantern',     (2.2, -2.8, 1.8), (0.2, 0, 1.15)),
        ('fence.glb',   '6. Timber Fence',     (2.4, -3.2, 1.5), (0, 0, 0.45)),
    ]
    sheet_p = Image.new('RGB', (tile * 3, tile * 2), (20, 22, 26))
    draw_p = ImageDraw.Draw(sheet_p)
    for idx, (fname, label, cloc, target) in enumerate(props):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=str(OUT_DIR / fname))
        scene = bpy.context.scene
        scene.render.engine = 'CYCLES'
        scene.cycles.device = 'CPU'
        scene.cycles.samples = 16
        scene.cycles.use_denoising = True
        scene.render.resolution_x = tile
        scene.render.resolution_y = tile
        scene.view_settings.view_transform = 'AgX'

        world = bpy.data.worlds.new('W')
        scene.world = world
        world.use_nodes = True
        bg = world.node_tree.nodes.get('Background')
        bg.inputs['Color'].default_value = (0.16, 0.19, 0.25, 1.0)
        bg.inputs['Strength'].default_value = 0.85

        ld = bpy.data.lights.new('Sun', type='SUN')
        ld.energy = 3.0
        ld.color = (1.0, 0.92, 0.80)
        lo = bpy.data.objects.new('Sun', ld)
        scene.collection.objects.link(lo)
        lo.rotation_euler = Euler((math.radians(38), math.radians(20), math.radians(-30)))

        # Ground shadow catcher disc
        bpy.ops.mesh.primitive_circle_add(radius=4.0, fill_type='NGON')
        gd = bpy.context.active_object
        gd.data.materials.append(make_solid_mat('Floor', (0.22, 0.28, 0.16), roughness=0.92))

        cam_d = bpy.data.cameras.new('Cam')
        cam_d.lens = 45
        cam = bpy.data.objects.new('Cam', cam_d)
        scene.collection.objects.link(cam)
        scene.camera = cam
        cam.location = Vector(cloc)
        cam.rotation_euler = (Vector(target) - cam.location).to_track_quat('-Z', 'Y').to_euler()

        p_out = WORK / f'tmp_env_prop_{idx}.png'
        scene.render.filepath = str(p_out)
        bpy.ops.render.render(write_still=True)
        col_i, row_i = idx % 3, idx // 3
        sheet_p.paste(Image.open(p_out).convert('RGB'), (col_i * tile, row_i * tile))
        draw_p.rectangle([col_i * tile + 4, row_i * tile + 4, col_i * tile + 260, row_i * tile + 28], fill=(15, 17, 22))
        draw_p.text((col_i * tile + 10, row_i * tile + 10), label, fill=(240, 244, 250))

    sheet_p.save(WORK / 'env_props_audit.png', optimize=True)
    print('Wrote work/env_props_audit.png')


def main():
    prop_tex = generate_prop_textures()
    build_pine(prop_tex)
    build_oak(prop_tex)
    build_boulder()
    build_ruin()
    build_lantern()
    build_fence(prop_tex)
    build_barrels(prop_tex)
    render_audits()
    total_kb = sum(p.stat().st_size for p in OUT_DIR.glob('*.glb')) // 1024
    print(f'Done! Total env prop GLBs: {total_kb} KB ({total_kb / 1024:.2f} MB)')


if __name__ == '__main__':
    main()
