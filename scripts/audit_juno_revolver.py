#!/usr/bin/env python3
"""6-panel Cycles audit of Juno holding the baked Victorian Revolver (macro grip + recoil + Idle)."""
from pathlib import Path
import bpy
from mathutils import Vector
from PIL import Image, ImageDraw

ROOT = Path('/root/.t3/projects/openjam')
WORK = ROOT / 'work'
GLB = ROOT / 'public' / 'models' / 'juno-v2.glb'

tile = 384
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 30
bpy.ops.import_scene.gltf(filepath=str(GLB))

scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 18
scene.cycles.use_denoising = True
scene.render.resolution_x = tile
scene.render.resolution_y = tile
scene.view_settings.view_transform = 'AgX'

world = bpy.data.worlds.new('W')
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get('Background')
bg.inputs['Color'].default_value = (0.24, 0.26, 0.30, 1.0)
bg.inputs['Strength'].default_value = 1.0

ld = bpy.data.lights.new('Key', type='AREA')
ld.energy = 260
ld.size = 1.8
lo = bpy.data.objects.new('Key', ld)
scene.collection.objects.link(lo)
lo.location = (1.8, -2.4, 2.5)
lo.rotation_euler = (Vector((0, 0, 1.1)) - lo.location).to_track_quat('-Z', 'Y').to_euler()

ld2 = bpy.data.lights.new('Rim', type='AREA')
ld2.energy = 120
ld2.size = 1.5
lo2 = bpy.data.objects.new('Rim', ld2)
scene.collection.objects.link(lo2)
lo2.location = (-2.0, 1.4, 2.2)
lo2.rotation_euler = (Vector((0, 0, 1.1)) - lo2.location).to_track_quat('-Z', 'Y').to_euler()

cam_d = bpy.data.cameras.new('Cam')
cam_d.lens = 50
cam = bpy.data.objects.new('Cam', cam_d)
scene.collection.objects.link(cam)
scene.camera = cam

arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
rev = bpy.data.objects.get('Revolver')
print('Revolver object in Blender:', rev, 'parent:', rev.parent if rev else None, 'bone:', rev.parent_bone if rev else None)

def set_pose(clip_name, t_sec, show_gun=True):
    act = bpy.data.actions.get(clip_name)
    if act:
        if arm.animation_data is None:
            arm.animation_data_create()
        arm.animation_data.action = act
        if hasattr(act, 'slots') and len(act.slots) > 0:
            arm.animation_data.action_slot = act.slots[0]
        scene.frame_set(int(round(1 + t_sec * 30)))
        bpy.context.view_layer.update()
    if rev:
        rev.hide_render = not show_gun

def rev_center():
    if not rev:
        return Vector((-0.10, -0.55, 1.30))
    pts = [rev.matrix_world @ Vector(c) for c in rev.bound_box]
    return sum(pts, Vector((0, 0, 0))) / 8.0

shots = [
    ('Ready',   0.50, True,  'macro_out', '1. Grip Macro (Outer Right)'),
    ('Ready',   0.50, True,  'macro_in',  '2. Grip Macro (Inner Left)'),
    ('Ready',   0.50, True,  'macro_top', '3. Grip Macro (Front-Top)'),
    ('Attack1', 0.56, True,  'macro_34',  '4. Attack1 Hands 3/4 Zoom'),
    ('Ready',   0.50, True,  'profile',   '5. Ready Side Profile'),
    ('Cast',    0.92, True,  'hero34',    '6. Cast Rift Rail Blast'),
]

sheet = Image.new('RGB', (tile * 3, tile * 2), (24, 26, 30))
draw = ImageDraw.Draw(sheet)

for idx, (clip, t, show_gun, mode, title) in enumerate(shots):
    set_pose(clip, t, show_gun)
    rc = rev_center()
    if mode == 'macro_out':
        cam_d.lens = 65
        cam.location = rc + Vector((-0.44, -0.14, 0.08))
        cam.rotation_euler = (rc - cam.location).to_track_quat('-Z', 'Y').to_euler()
    elif mode == 'macro_in':
        cam_d.lens = 65
        cam.location = rc + Vector((0.40, -0.22, 0.10))
        cam.rotation_euler = (rc - cam.location).to_track_quat('-Z', 'Y').to_euler()
    elif mode == 'macro_top':
        cam_d.lens = 60
        cam.location = rc + Vector((0.18, -0.38, 0.34))
        cam.rotation_euler = (rc + Vector((0.0, 0.08, -0.02)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    elif mode == 'macro_34':
        cam_d.lens = 55
        cam.location = rc + Vector((0.45, -0.75, 0.12))
        cam.rotation_euler = (rc + Vector((0.02, 0.14, -0.04)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    elif mode == 'profile':
        cam_d.lens = 45
        cam.location = Vector((-2.30, -0.45, 1.10))
        cam.rotation_euler = (Vector((0.0, -0.22, 1.02)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    else:
        cam_d.lens = 45
        cam.location = Vector((1.05, -2.45, 1.15))
        cam.rotation_euler = (Vector((0.0, -0.10, 0.96)) - cam.location).to_track_quat('-Z', 'Y').to_euler()

    outp = WORK / f'tmp_juno_rev_{idx}.png'
    scene.render.filepath = str(outp)
    bpy.ops.render.render(write_still=True)
    im = Image.open(outp).convert('RGB')
    col, row = idx % 3, idx // 3
    sheet.paste(im, (col * tile, row * tile))
    draw.rectangle([col * tile + 6, row * tile + 6, col * tile + 280, row * tile + 30], fill=(15, 17, 22))
    draw.text((col * tile + 12, row * tile + 12), title, fill=(240, 244, 250))

sheet.save(WORK / 'juno_revolver_audit.png', optimize=True)
print('Wrote work/juno_revolver_audit.png')
