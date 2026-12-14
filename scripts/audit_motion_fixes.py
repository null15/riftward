#!/usr/bin/env python3
"""Multi-frame Cycles visual motion audit for Juno, Orrin, Lysa, Aurel, and Ilyra fixes."""
from pathlib import Path
import bpy
from mathutils import Vector
from PIL import Image, ImageDraw

ROOT = Path('/root/.t3/projects/openjam')
WORK = ROOT / 'work'

# Each row: (label, [(hero_glb, clip_name, time_sec, cam_mode, caption), ...])
ROWS = [
    ('juno', [
        ('juno-v2', 'Idle',    0.50, 'full',  'Juno: Idle (relaxed)'),
        ('juno-v2', 'Ready',   0.50, 'full',  'Juno: Ready (1-hand aim)'),
        ('juno-v2', 'Ready',   0.50, 'hands', 'Juno: Ready HANDS ZOOM'),
        ('juno-v2', 'Attack1', 0.56, 'full',  'Juno: Atk1 (0.56s kick)'),
        ('juno-v2', 'Attack2', 0.56, 'full',  'Juno: Atk2 (0.56s kick)'),
        ('juno-v2', 'Cast',    0.92, 'full',  'Juno: Cast (0.92s blast)'),
    ]),
    ('orrin', [
        ('orrin-v2', 'Idle',    0.50, 'full', 'Orrin: Idle'),
        ('orrin-v2', 'Attack1', 0.48, 'full', 'Orrin: Atk1 (0.48s raise)'),
        ('orrin-v2', 'Attack1', 0.80, 'full', 'Orrin: Atk1 (0.80s cast)'),
        ('orrin-v2', 'Attack2', 0.48, 'full', 'Orrin: Atk2 (0.48s raise)'),
        ('orrin-v2', 'Attack2', 0.80, 'full', 'Orrin: Atk2 (0.80s cast)'),
        ('orrin-v2', 'Cast',    1.25, 'full', 'Orrin: Cast (1.25s)'),
    ]),
    ('lysa', [
        ('lysa-v2', 'Idle',    0.50, 'full', 'Lysa: Idle'),
        ('lysa-v2', 'Attack1', 0.50, 'full', 'Lysa: Atk1 (0.50s)'),
        ('lysa-v2', 'Attack1', 0.85, 'full', 'Lysa: Atk1 (0.85s)'),
        ('lysa-v2', 'Attack2', 0.50, 'full', 'Lysa: Atk2 (0.50s)'),
        ('lysa-v2', 'Attack2', 0.85, 'full', 'Lysa: Atk2 (0.85s)'),
        ('lysa-v2', 'Cast',    1.45, 'full', 'Lysa: Cast (1.45s)'),
    ]),
    ('aurel_1', [
        ('aurel-v2', 'Idle',    0.80, 'full', 'Aurel: Idle (regal)'),
        ('aurel-v2', 'Attack1', 0.40, 'full', 'Aurel: Atk1 windup'),
        ('aurel-v2', 'Attack1', 0.72, 'full', 'Aurel: Atk1 R-hurl'),
        ('aurel-v2', 'Attack2', 0.40, 'full', 'Aurel: Atk2 windup'),
        ('aurel-v2', 'Attack2', 0.72, 'full', 'Aurel: Atk2 L-flare'),
        ('aurel-v2', 'Attack1', 0.72, 'game', 'Aurel: Atk1 TOP-DOWN'),
    ]),
    ('aurel_2_ilyra', [
        ('aurel-v2', 'Cast',    0.54, 'full', 'Aurel: Cast rise'),
        ('aurel-v2', 'Cast',    0.96, 'full', 'Aurel: Cast zenith'),
        ('aurel-v2', 'Cast',    1.22, 'full', 'Aurel: Cast decree'),
        ('juno-v2',  'Ready',   0.50, 'side', 'Juno: Ready PROFILE'),
        ('orrin-v2', 'Attack2', 0.80, 'game', 'Orrin: Atk2 TOP-DOWN'),
        ('ilyra-v2', 'Attack2', 0.65, 'full', 'Ilyra: Atk2 L-lance'),
    ]),
]

tile = 320
cols = 6
sheet = Image.new('RGB', (tile * cols, tile * len(ROWS)), (24, 26, 30))
draw = ImageDraw.Draw(sheet)

loaded_hid = None

def load_hero(hid):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 30  # MUST set 30fps BEFORE glTF import so frames match seconds 1:1!
    glb = ROOT / 'public' / 'models' / f'{hid}.glb'
    bpy.ops.import_scene.gltf(filepath=str(glb))

    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 12
    scene.cycles.use_denoising = True
    scene.render.resolution_x = tile
    scene.render.resolution_y = tile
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
    return scene, cam, arm, h, mid_z

ctx = None
for row_i, (_, items) in enumerate(ROWS):
    for col_i, (hid, cname, t, cam_mode, caption) in enumerate(items):
        if loaded_hid != hid:
            ctx = load_hero(hid)
            loaded_hid = hid
        scene, cam, arm, h, mid_z = ctx
        if cam_mode == 'hands':
            cam.location = Vector((-1.10 * h / 1.65, -0.85 * h / 1.65, mid_z + 0.36 * h / 1.65))
            cam.rotation_euler = (Vector((0.0, -0.25, mid_z + 0.28 * h / 1.65)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
        elif cam_mode == 'side':
            cam.location = Vector((-2.35 * h / 1.65, -0.55 * h / 1.65, mid_z + 0.14 * h / 1.65))
            cam.rotation_euler = (Vector((0.0, -0.15, mid_z + 0.06 * h / 1.65)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
        elif cam_mode == 'game':
            # Elevated Riftward 3/4 gameplay camera (~50 deg pitch looking down at the hero!)
            cam.location = Vector((0.85 * h / 1.65, -1.75 * h / 1.65, mid_z + 2.15 * h / 1.65))
            cam.rotation_euler = (Vector((0.0, -0.10, mid_z)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
        else:
            cam.location = Vector((1.05 * h / 1.65, -2.55 * h / 1.65, mid_z + 0.14 * h / 1.65))
            cam.rotation_euler = (Vector((0, 0, mid_z)) - cam.location).to_track_quat('-Z', 'Y').to_euler()

        act = bpy.data.actions.get(cname)
        if act:
            if arm.animation_data is None:
                arm.animation_data_create()
            arm.animation_data.action = act
            if hasattr(act, 'slots') and len(act.slots) > 0:
                arm.animation_data.action_slot = act.slots[0]
            scene.frame_set(int(round(1 + t * 30)))
            bpy.context.view_layer.update()

        outp = WORK / f'tmp_fix_{row_i}_{col_i}.png'
        scene.render.filepath = str(outp)
        bpy.ops.render.render(write_still=True)
        im = Image.open(outp).convert('RGB')
        sheet.paste(im, (col_i * tile, row_i * tile))
        draw.rectangle([col_i * tile + 4, row_i * tile + 4, col_i * tile + 295, row_i * tile + 26], fill=(15, 17, 22))
        draw.text((col_i * tile + 8, row_i * tile + 9), caption, fill=(240, 244, 250))

sheet.save(WORK / 'hero_fixes_filmstrip.png', optimize=True)
print('Wrote work/hero_fixes_filmstrip.png')
