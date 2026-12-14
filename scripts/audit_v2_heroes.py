#!/usr/bin/env python3
"""Visual Cycles audit sheet for all 7 reanimated Riftward heroes (Idle | Attack1 | Attack2 | Cast)."""
from pathlib import Path
import bpy
from mathutils import Vector
from PIL import Image, ImageDraw

ROOT = Path('/root/.t3/projects/openjam')
WORK = ROOT / 'work'

# (hero, idle_t, atk1_t, atk2_t, cast_t)
HERO_SHOTS = [
    ('brann-v2', 0.50, 0.50, 0.60, 0.90),
    ('orrin-v2', 0.50, 0.60, 0.55, 1.45),
    ('juno-v2',  0.50, 0.55, 0.60, 0.95),
    ('hilde-v2', 0.50, 0.55, 0.80, 1.20),
    ('lysa-v2',  0.50, 0.60, 0.80, 1.45),
    ('ilyra-v2', 0.50, 0.65, 0.70, 1.45),
    ('aurel-v2', 0.50, 0.72, 0.70, 1.20),
]

tile = 320
sheet = Image.new('RGB', (tile * 4, tile * len(HERO_SHOTS)), (24, 26, 30))
draw = ImageDraw.Draw(sheet)

for row, (hid, t_idle, t_a1, t_a2, t_cast) in enumerate(HERO_SHOTS):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    glb = ROOT / 'public' / 'models' / f'{hid}.glb'
    bpy.ops.import_scene.gltf(filepath=str(glb))

    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 14
    scene.cycles.use_denoising = True
    scene.render.resolution_x = tile
    scene.render.resolution_y = tile
    scene.render.fps = 30
    scene.view_settings.view_transform = 'AgX'

    world = bpy.data.worlds.new('W')
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (0.28, 0.30, 0.34, 1.0)
    bg.inputs['Strength'].default_value = 0.9

    ld = bpy.data.lights.new('Key', type='AREA')
    ld.energy = 240
    ld.size = 2.0
    lo = bpy.data.objects.new('Key', ld)
    scene.collection.objects.link(lo)
    lo.location = (2.0, -2.5, 2.7)
    lo.rotation_euler = (Vector((0, 0, 0.9)) - lo.location).to_track_quat('-Z', 'Y').to_euler()

    cam_d = bpy.data.cameras.new('Cam')
    cam_d.lens = 45
    cam = bpy.data.objects.new('Cam', cam_d)
    scene.collection.objects.link(cam)
    scene.camera = cam

    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    mesh_objs = [o for o in bpy.data.objects if o.type == 'MESH']
    zs = [((o.matrix_world @ Vector(c)).z) for o in mesh_objs for c in o.bound_box]
    h = max(zs) - min(zs)
    mid_z = 0.5 * (min(zs) + max(zs))
    cam.location = Vector((0.85 * h / 1.65, -2.55 * h / 1.65, mid_z + 0.12 * h / 1.65))
    cam.rotation_euler = (Vector((0, 0, mid_z)) - cam.location).to_track_quat('-Z', 'Y').to_euler()

    for col, (cname, t) in enumerate([('Idle', t_idle), ('Attack1', t_a1), ('Attack2', t_a2), ('Cast', t_cast)]):
        act = bpy.data.actions.get(cname)
        if act:
            if arm.animation_data is None:
                arm.animation_data_create()
            arm.animation_data.action = act
            if hasattr(act, 'slots') and len(act.slots) > 0:
                arm.animation_data.action_slot = act.slots[0]
            scene.frame_set(int(round(1 + t * 30)))
            bpy.context.view_layer.update()
        outp = WORK / f'tmp_reanim_{hid}_{col}.png'
        scene.render.filepath = str(outp)
        bpy.ops.render.render(write_still=True)
        im = Image.open(outp).convert('RGB')
        sheet.paste(im, (col * tile, row * tile))
        draw.rectangle([col * tile + 4, row * tile + 4, col * tile + 250, row * tile + 26], fill=(15, 17, 22))
        draw.text((col * tile + 8, row * tile + 9), f'{hid}: {cname} ({t:.2f}s)', fill=(240, 244, 250))

sheet.save(WORK / 'heroes_v2_reanimated_audit.png', optimize=True)
print('Wrote work/heroes_v2_reanimated_audit.png')
