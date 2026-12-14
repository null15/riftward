#!/usr/bin/env python3
"""Headless Blender Cycles visual verifier for Kaede's new combat animations & PBR sword props.

Renders 8 key moments across Idle (sheathed), Ready (low guard), Draw (grip + cut),
Attack1, Attack2, Spell (release), and Sheathe, plus a labeled 4x2 contact sheet at
work/combat_poses_sheet.png AND a close-up of her hand grip & sash scabbard at
work/combat_grip_closeup.png so every single pose, knee, elbow, and grip is visually audited.
"""
import math
import os
from pathlib import Path

import bpy
from mathutils import Matrix, Vector
from PIL import Image, ImageDraw, ImageFont

ROOT = Path('/root/.t3/projects/openjam')
GLB = ROOT / 'out' / 'kaede.glb'
WORK = ROOT / 'work'


def setup_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(GLB))

    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 28
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 576
    scene.render.resolution_y = 576
    scene.render.film_transparent = False
    scene.render.fps = 30
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.view_settings.exposure = -0.15

    # Neutral studio environment so metallic blade & gold trim catch crisp reflections
    world = bpy.data.worlds.new('Studio')
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    bg = nt.nodes.new('ShaderNodeBackground')
    bg.inputs['Color'].default_value = (0.28, 0.30, 0.34, 1.0)
    bg.inputs['Strength'].default_value = 0.85
    out = nt.nodes.new('ShaderNodeOutputWorld')
    nt.links.new(bg.outputs['Background'], out.inputs['Surface'])

    # Three-point studio lighting
    def add_light(name, loc, target, energy, size, color=(1, 1, 1)):
        ld = bpy.data.lights.new(name, type='AREA')
        ld.energy = energy
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name, ld)
        scene.collection.objects.link(lo)
        lo.location = loc
        direction = Vector(target) - Vector(loc)
        lo.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
        return lo

    add_light('Key', (2.0, -2.5, 2.7), (0, 0, 0.9), 210, 1.8, (1.0, 0.97, 0.93))
    add_light('Fill', (-2.3, -1.8, 1.7), (0, 0, 0.85), 85, 2.5, (0.88, 0.93, 1.0))
    add_light('Rim', (-0.8, 2.4, 2.2), (0, 0, 1.0), 150, 1.6, (0.90, 0.96, 1.0))

    # Subtle matte floor disk at Z = 0 so grounding & foot contact are immediately obvious
    bpy.ops.mesh.primitive_circle_add(vertices=64, radius=1.2, fill_type='NGON', location=(0, 0, 0))
    floor = bpy.context.active_object
    floor.name = 'GroundDisk'
    fm = bpy.data.materials.new('FloorMat')
    fm.use_nodes = True
    bsdf = fm.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (0.18, 0.20, 0.23, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.85
    floor.data.materials.append(fm)

    cam_data = bpy.data.cameras.new('Cam')
    cam_data.lens = 52
    cam = bpy.data.objects.new('Cam', cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam
    return scene, cam


def aim_camera(cam, loc, target, lens=52):
    cam.data.lens = lens
    cam.location = Vector(loc)
    direction = Vector(target) - Vector(loc)
    cam.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()


def set_blade_state(in_hand: bool):
    blade = bpy.data.objects['Blade']
    steel = bpy.data.objects['BladeSteel']
    anchor = bpy.data.objects['BladeGrip' if in_hand else 'BladeSheath']
    blade.parent = anchor
    blade.matrix_parent_inverse = Matrix.Identity(4)
    blade.location = (0, 0, 0)
    blade.rotation_mode = 'QUATERNION'
    blade.rotation_quaternion = (1, 0, 0, 0)
    blade.scale = (1, 1, 1)
    steel.hide_render = not in_hand
    steel.hide_viewport = not in_hand


def set_pose(arm, clip_name: str, time_sec: float):
    action = bpy.data.actions[clip_name]
    if arm.animation_data is None:
        arm.animation_data_create()
    arm.animation_data.action = action
    # Blender 5.0 slotted actions support
    if hasattr(action, 'slots') and len(action.slots) > 0:
        arm.animation_data.action_slot = action.slots[0]
    frame_float = 1.0 + time_sec * 30.0
    bpy.context.scene.frame_set(int(round(frame_float)))
    bpy.context.view_layer.update()


def main():
    scene, cam = setup_scene()
    arm = bpy.data.objects['Armature']
    print('Imported actions:', [a.name for a in bpy.data.actions])
    print('Imported objects:', [o.name for o in bpy.data.objects])

    shots = [
        ('idle', 'Idle (Sheathed)', 'Idle', 0.0, False, (0.95, -2.45, 1.05), (0.0, 0.0, 0.85), 50),
        ('ready', 'Ready (Low Guard)', 'Ready', 0.5, True, (0.95, -2.45, 1.05), (0.0, 0.0, 0.85), 50),
        ('draw_grip', 'Draw 0.25s (Grip)', 'Draw', 0.25, False, (0.95, -2.35, 1.05), (0.05, 0.0, 0.88), 50),
        ('draw_cut', 'Draw 0.42s (Iai Cut)', 'Draw', 0.42, True, (0.90, -2.55, 1.08), (0.0, 0.0, 0.86), 48),
        ('attack1', 'Attack1 (Slash 0.70s)', 'Attack1', 0.70, True, (1.15, -2.55, 1.12), (0.0, 0.0, 0.86), 46),
        ('attack2', 'Attack2 (Charged 1.10s)', 'Attack2', 1.10, True, (1.15, -2.60, 1.12), (0.0, 0.0, 0.86), 46),
        ('spell', 'Spell (Combo 3.05s)', 'Spell', 3.05, True, (1.20, -2.75, 1.15), (0.0, 0.0, 0.86), 45),
        ('sheathe', 'Sheathe (0.40s)', 'Sheathe', 0.40, True, (0.95, -2.35, 1.05), (0.05, 0.0, 0.88), 50),
    ]

    rendered = []
    for key, label, clip, t, in_hand, cam_loc, cam_tgt, lens in shots:
        set_pose(arm, clip, t)
        set_blade_state(in_hand)
        bpy.context.view_layer.update()
        aim_camera(cam, cam_loc, cam_tgt, lens)
        out_path = WORK / f'combat_{key}.png'
        scene.render.filepath = str(out_path)
        bpy.ops.render.render(write_still=True)
        rendered.append((label, out_path))

    # Macro close-ups: left-hip scabbard (Idle), right-hand curled katana fist (Ready), & two-handed Draw grip!
    macro_imgs = []
    # 1) Left-hip sash & scabbard close-up (Idle)
    set_pose(arm, 'Idle', 0.0)
    set_blade_state(False)
    bpy.context.view_layer.update()
    aim_camera(cam, (0.85, -0.95, 1.08), (0.10, -0.02, 0.92), 60)
    p1 = WORK / 'combat_macro_scabbard.png'
    scene.render.filepath = str(p1)
    bpy.ops.render.render(write_still=True)
    macro_imgs.append(('Scabbard & Relaxed Hand (Idle)', p1))

    # 2) Right-hand curled katana fist macro (Ready - auto-tracked to BladeGrip!)
    set_pose(arm, 'Ready', 0.4)
    set_blade_state(True)
    bpy.context.view_layer.update()
    grip_w = bpy.data.objects['BladeGrip'].matrix_world.translation.copy()
    aim_camera(cam, grip_w + Vector((-0.55, -0.65, 0.20)), grip_w, 65)
    p2 = WORK / 'combat_macro_grip.png'
    scene.render.filepath = str(p2)
    bpy.ops.render.render(write_still=True)
    macro_imgs.append(('Curled Katana Fist (Ready)', p2))

    # 3) Draw 0.25s close-up (both curled hands + shoulder/sleeve clearance!)
    set_pose(arm, 'Draw', 0.25)
    set_blade_state(False)
    bpy.context.view_layer.update()
    aim_camera(cam, (0.75, -1.15, 1.05), (0.04, -0.08, 0.96), 55)
    p3 = WORK / 'combat_macro_draw.png'
    scene.render.filepath = str(p3)
    bpy.ops.render.render(write_still=True)
    macro_imgs.append(('Iaijutsu Draw Grip (0.25s)', p3))

    # Assemble 4x2 contact sheet
    tile = 576
    sheet = Image.new('RGB', (tile * 4, tile * 2), (24, 26, 30))
    draw = ImageDraw.Draw(sheet)
    for idx, (label, path) in enumerate(rendered):
        im = Image.open(path).convert('RGB')
        x = (idx % 4) * tile
        y = (idx // 4) * tile
        sheet.paste(im, (x, y))
        draw.rectangle([x + 10, y + 10, x + 290, y + 40], fill=(15, 17, 22))
        draw.text((x + 18, y + 18), label, fill=(240, 244, 250))
    sheet.save(WORK / 'combat_poses_sheet.png', optimize=True)

    # Assemble 3x1 macro closeup sheet
    macro = Image.new('RGB', (tile * len(macro_imgs), tile), (24, 26, 30))
    mdraw = ImageDraw.Draw(macro)
    for idx, (label, path) in enumerate(macro_imgs):
        im = Image.open(path).convert('RGB')
        x = idx * tile
        macro.paste(im, (x, 0))
        mdraw.rectangle([x + 10, 10, x + 330, 40], fill=(15, 17, 22))
        mdraw.text((x + 18, 18), label, fill=(240, 244, 250))
    macro.save(WORK / 'combat_grip_closeup.png', optimize=True)
    print('Saved combat_poses_sheet.png and combat_grip_closeup.png')


if __name__ == '__main__':
    main()
