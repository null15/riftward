#!/usr/bin/env python3
"""Decimates the 827k-face CC0 Victorian Revolver to ~3.8k tris, bakes 827k+4K PBR maps
(BaseColor, Normal, ORM=AO+Roughness+Metallic) into crisp 1024px WebP textures, normalizes
weapon axes (+Z muzzle, +Y up, grip center at origin, 0.36m length), exports
`work/victorian_revolver_baked.glb`, and renders a side-by-side audit (`work/revolver_bake_compare.png`).
"""
import math
from pathlib import Path

import bpy
import numpy as np
from mathutils import Euler, Vector
from PIL import Image, ImageDraw

ROOT = Path('/root/.t3/projects/openjam')
WORK = ROOT / 'work'
RAW_GLB = WORK / 'victorian_revolver_raw.glb'
OUT_GLB = WORK / 'victorian_revolver_baked.glb'

TARGET_TRIS = 5500
TEX_SIZE = 1024
TARGET_LEN = 0.36  # 36 cm stylized heroic western revolver (reads crisply at RTS zoom!)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(RAW_GLB))

    hi = next(o for o in bpy.data.objects if o.type == 'MESH')
    hi.name = 'Revolver_High'

    # Apply any import transforms first
    bpy.ops.object.select_all(action='DESELECT')
    hi.select_set(True)
    bpy.context.view_layer.objects.active = hi
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # Measure raw Blender bounds:
    # Raw glTF: -X = muzzle, +Y = top, ±Z = thickness -> Blender: -X = muzzle, +Z = top, ±Y = thickness
    pts = np.array([v.co[:] for v in hi.data.vertices], dtype=float)
    bmin, bmax = pts.min(0), pts.max(0)
    raw_len = bmax[0] - bmin[0]
    print(f'Raw Blender bounds: min={bmin.round(3)} max={bmax.round(3)} len={raw_len:.3f} tris={len(hi.data.polygons)}')

    # Grip center in raw Blender space:
    # From X-slice profile: barrel is X=-0.95..-0.18, cylinder=-0.18..+0.38, grip=+0.45..+0.95 (palm sits around X=+0.58, Z=-0.14)
    grip_center = Vector((0.58, 0.0, -0.12))
    scale = TARGET_LEN / raw_len

    # Shift grip center to origin, scale to TARGET_LEN, and rotate +90 deg around Z so -X (muzzle) -> -Y (glTF +Z forward!)
    # Check: rot_Z(+90 deg) maps (-1, 0, 0) -> (0, -1, 0) = Blender -Y = glTF +Z forward! And +Z stays +Z = glTF +Y up!
    for v in hi.data.vertices:
        p = (v.co - grip_center) * scale
        # rot_Z(+90): (x, y, z) -> (-y, x, z) -> (-1, 0, 0) becomes (0, -1, 0)!!
        v.co = Vector((-p.y, p.x, p.z))
    hi.data.update()

    pts2 = np.array([v.co[:] for v in hi.data.vertices], dtype=float)
    print(f'Normalized Blender bounds: min={pts2.min(0).round(3)} max={pts2.max(0).round(3)} (muzzle is min Y = {pts2[:,1].min():.3f})')

    # Duplicate to low-poly target
    lo = hi.copy()
    lo.data = hi.data.copy()
    lo.name = 'Revolver'
    bpy.context.collection.objects.link(lo)

    bpy.ops.object.select_all(action='DESELECT')
    lo.select_set(True)
    bpy.context.view_layer.objects.active = lo

    # Decimate cleanly to ~TARGET_TRIS
    dec = lo.modifiers.new('Decimate', 'DECIMATE')
    dec.decimate_type = 'COLLAPSE'
    dec.ratio = min(1.0, TARGET_TRIS / max(1, len(lo.data.polygons)))
    dec.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=dec.name)

    # Clean doubles, triangulate, shade smooth, and Smart UV Project
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=0.0001)
    bpy.ops.mesh.quads_convert_to_tris()
    bpy.ops.uv.smart_project(angle_limit=math.radians(66.0), island_margin=0.006)
    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.shade_smooth()
    print(f'Low-poly revolver: {len(lo.data.vertices)} verts, {len(lo.data.polygons)} tris')

    # Setup Cycles CPU bake (tight ray cage so trigger guard & cylinder gaps never cross-bake!)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 16
    scene.cycles.use_denoising = False
    scene.render.bake.use_selected_to_active = True
    scene.render.bake.cage_extrusion = 0.0028
    scene.render.bake.max_ray_distance = 0.0065
    scene.render.bake.margin = 10
    scene.render.bake.margin_type = 'EXTEND'

    # Prepare fresh material on low-poly for baking target
    lo_mat = bpy.data.materials.new('Revolver_PBR')
    lo_mat.use_nodes = True
    lo.data.materials.clear()
    lo.data.materials.append(lo_mat)
    nt = lo_mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')

    def new_bake_img(name, is_data=False):
        img = bpy.data.images.new(name, width=TEX_SIZE, height=TEX_SIZE, alpha=False, float_buffer=False)
        img.colorspace_settings.name = 'Non-Color' if is_data else 'sRGB'
        return img

    img_col = new_bake_img('Revolver_Albedo', is_data=False)
    img_nrm = new_bake_img('Revolver_Normal', is_data=True)
    img_rgh = new_bake_img('Revolver_Rough', is_data=True)
    img_met = new_bake_img('Revolver_Metal', is_data=True)
    img_ao = new_bake_img('Revolver_AO', is_data=True)

    bake_tex = nt.nodes.new('ShaderNodeTexImage')

    def select_for_bake():
        bpy.ops.object.select_all(action='DESELECT')
        hi.select_set(True)
        lo.select_set(True)
        bpy.context.view_layer.objects.active = lo
        nt.nodes.active = bake_tex

    # Helper to bake ANY BSDF input socket via Emission (works cleanly for 100% metallic brass & steel!)
    hi_mat = hi.data.materials[0]
    hi_nt = hi_mat.node_tree
    hi_bsdf = next(n for n in hi_nt.nodes if n.type == 'BSDF_PRINCIPLED')
    hi_out = next(n for n in hi_nt.nodes if n.type == 'OUTPUT_MATERIAL')
    orig_surf_link = hi_out.inputs['Surface'].links[0].from_socket

    def bake_socket_via_emit(socket_name, target_img):
        emit = hi_nt.nodes.new('ShaderNodeEmission')
        sock = hi_bsdf.inputs[socket_name]
        if sock.is_linked:
            hi_nt.links.new(sock.links[0].from_socket, emit.inputs['Color'])
        else:
            v = sock.default_value
            if isinstance(v, (float, int)):
                emit.inputs['Color'].default_value = (float(v), float(v), float(v), 1.0)
            else:
                emit.inputs['Color'].default_value = tuple(v)
        hi_nt.links.new(emit.outputs['Emission'], hi_out.inputs['Surface'])
        bake_tex.image = target_img
        select_for_bake()
        bpy.ops.object.bake(type='EMIT')
        hi_nt.links.new(orig_surf_link, hi_out.inputs['Surface'])
        hi_nt.nodes.remove(emit)

    # 1. Bake BaseColor via EMIT (exact brass/steel/walnut color with zero metallic darkening!)
    print('Baking BaseColor (EMIT)...')
    bake_socket_via_emit('Base Color', img_col)

    # 2. Bake Tangent Normal (827k geometry + 4K source normal combined!)
    print('Baking Normal...')
    bake_tex.image = img_nrm
    select_for_bake()
    bpy.ops.object.bake(type='NORMAL')

    # 3. Bake Roughness via EMIT
    print('Baking Roughness (EMIT)...')
    bake_socket_via_emit('Roughness', img_rgh)

    # 4. Bake Metallic via EMIT
    print('Baking Metallic (EMIT)...')
    bake_socket_via_emit('Metallic', img_met)

    # 5. Bake AO
    print('Baking AO...')
    bake_tex.image = img_ao
    select_for_bake()
    bpy.ops.object.bake(type='AO')

    # Save each baked image through Blender's own color-managed PNG writer (zero double-gamma!), then pack WebP via Pillow
    def save_and_load_rgb(bimg, tmp_name):
        p = WORK / tmp_name
        bimg.filepath_raw = str(p)
        bimg.file_format = 'PNG'
        bimg.save()
        return np.array(Image.open(p).convert('RGB'), dtype=np.uint8)

    col_rgb = save_and_load_rgb(img_col, 'tmp_rev_col.png')
    nrm_rgb = save_and_load_rgb(img_nrm, 'tmp_rev_nrm.png')
    ao_rgb = save_and_load_rgb(img_ao, 'tmp_rev_ao.png')
    rgh_rgb = save_and_load_rgb(img_rgh, 'tmp_rev_rgh.png')
    met_rgb = save_and_load_rgb(img_met, 'tmp_rev_met.png')
    orm_rgb = np.stack([ao_rgb[:, :, 0], rgh_rgb[:, :, 0], met_rgb[:, :, 0]], axis=-1)

    p_col = WORK / 'revolver_albedo.webp'
    p_nrm = WORK / 'revolver_normal.webp'
    p_orm = WORK / 'revolver_orm.webp'
    Image.fromarray(col_rgb, 'RGB').save(p_col, 'WEBP', quality=92, method=6)
    Image.fromarray(nrm_rgb, 'RGB').save(p_nrm, 'WEBP', quality=96, method=6)
    Image.fromarray(orm_rgb, 'RGB').save(p_orm, 'WEBP', quality=92, method=6)
    print(f'WebP textures: albedo={p_col.stat().st_size//1024}KB normal={p_nrm.stat().st_size//1024}KB orm={p_orm.stat().st_size//1024}KB')

    # Wire final PBR Principled BSDF on low-poly revolver using the WebP maps
    nt.nodes.remove(bake_tex)

    def load_tex(path, non_color=False):
        t = nt.nodes.new('ShaderNodeTexImage')
        im = bpy.data.images.load(str(path))
        im.colorspace_settings.name = 'Non-Color' if non_color else 'sRGB'
        t.image = im
        return t

    t_col = load_tex(p_col, False)
    t_nrm = load_tex(p_nrm, True)
    t_orm = load_tex(p_orm, True)

    sep = nt.nodes.new('ShaderNodeSeparateColor')
    nrm_node = nt.nodes.new('ShaderNodeNormalMap')
    gltf_out = nt.nodes.new('ShaderNodeGroup')
    # Create standard glTF Settings group so glTF exporter writes occlusionTexture from ORM.R!
    ng = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
    ng.interface.new_socket(name='Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
    gltf_out.node_tree = ng

    nt.links.new(t_col.outputs['Color'], bsdf.inputs['Base Color'])
    nt.links.new(t_orm.outputs['Color'], sep.inputs['Color'])
    nt.links.new(sep.outputs['Red'], gltf_out.inputs['Occlusion'])
    nt.links.new(sep.outputs['Green'], bsdf.inputs['Roughness'])
    nt.links.new(sep.outputs['Blue'], bsdf.inputs['Metallic'])
    nt.links.new(t_nrm.outputs['Color'], nrm_node.inputs['Color'])
    nt.links.new(nrm_node.outputs['Normal'], bsdf.inputs['Normal'])

    # Mark custom prop extra for Riftward
    lo['prop'] = True

    # Export ONLY the baked low-poly revolver
    bpy.ops.object.select_all(action='DESELECT')
    lo.select_set(True)
    bpy.context.view_layer.objects.active = lo
    bpy.ops.export_scene.gltf(
        filepath=str(OUT_GLB),
        export_format='GLB',
        use_selection=True,
        export_image_format='WEBP',
        export_image_quality=92,
        export_extras=True,
        export_apply=True,
    )
    print(f'Exported {OUT_GLB} ({OUT_GLB.stat().st_size / 1024:.1f} KB)')

    # Side-by-side comparison render: High 827k (left) vs Baked 3.8k (right)
    world = bpy.data.worlds.new('W')
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (0.18, 0.20, 0.24, 1.0)
    bg.inputs['Strength'].default_value = 1.1

    ld = bpy.data.lights.new('Key', type='AREA')
    ld.energy = 18
    ld.size = 0.6
    lo_l = bpy.data.objects.new('Key', ld)
    scene.collection.objects.link(lo_l)
    lo_l.location = (0.45, -0.35, 0.45)
    lo_l.rotation_euler = (Vector((0, -0.10, 0.04)) - lo_l.location).to_track_quat('-Z', 'Y').to_euler()

    cam_d = bpy.data.cameras.new('Cam')
    cam_d.lens = 55
    cam = bpy.data.objects.new('Cam', cam_d)
    scene.collection.objects.link(cam)
    scene.camera = cam
    scene.render.resolution_x = 512
    scene.render.resolution_y = 384
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = 'AgX'

    cam.location = Vector((0.36, -0.22, 0.14))
    cam.rotation_euler = (Vector((0.0, -0.11, 0.03)) - cam.location).to_track_quat('-Z', 'Y').to_euler()

    # Render High
    lo.hide_render = True
    hi.hide_render = False
    p_hi = WORK / 'tmp_rev_hi.png'
    scene.render.filepath = str(p_hi)
    bpy.ops.render.render(write_still=True)

    # Render Baked Low
    hi.hide_render = True
    lo.hide_render = False
    p_lo = WORK / 'tmp_rev_lo.png'
    scene.render.filepath = str(p_lo)
    bpy.ops.render.render(write_still=True)

    im_hi = Image.open(p_hi).convert('RGB')
    im_lo = Image.open(p_lo).convert('RGB')
    cmp_im = Image.new('RGB', (1024, 384))
    cmp_im.paste(im_hi, (0, 0))
    cmp_im.paste(im_lo, (512, 0))
    d = ImageDraw.Draw(cmp_im)
    d.rectangle([8, 8, 280, 32], fill=(15, 17, 22))
    d.text((14, 14), f'Original Meshy ({len(hi.data.polygons):,} tris, 56 MB)', fill=(240, 244, 250))
    d.rectangle([520, 8, 920, 32], fill=(15, 17, 22))
    d.text((526, 14), f'Baked Game-Ready ({len(lo.data.polygons):,} tris, {OUT_GLB.stat().st_size//1024} KB)', fill=(140, 240, 170))
    cmp_im.save(WORK / 'revolver_bake_compare.png', optimize=True)
    print('Wrote work/revolver_bake_compare.png')


if __name__ == '__main__':
    main()
