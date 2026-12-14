#!/usr/bin/env python3
"""Full-body rigging deformation stress test on ./out/kaede.glb.

Poses Kaede into 3 extreme test poses (Left-Arm Pauldron Raise, Walk/Combat Leg Stride,
Torso Twist + Head Turn), measures worst-case edge-stretch ratios per body region, and
renders fast 512x512 Cycles visual inspection PNGs to ./work/stress_*.png.
"""

import math
from pathlib import Path

import bpy
import mathutils
import numpy as np


def main():
    work = Path("/root/.t3/projects/openjam/work")
    glb = Path("/root/.t3/projects/openjam/out/kaede.glb")

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(glb))

    arm = [o for o in bpy.data.objects if o.type == "ARMATURE"][0]
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    # Join or evaluate all meshes in rest pose to measure baseline edge lengths
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 512
    scene.render.resolution_y = 512
    scene.render.image_settings.file_format = "PNG"

    world = bpy.data.worlds.new("StressWorld")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.20, 0.21, 0.24, 1.0)
    scene.world = world

    center = mathutils.Vector((0.0, 0.0, 0.84))
    for lname, loc, energy, sz in [
        ("Key", (2.0, -3.0, 2.5), 220, 1.6),
        ("Fill", (-2.6, -2.0, 1.4), 100, 2.2),
        ("Rim", (0.4, 3.0, 2.3), 150, 1.5),
    ]:
        ld = bpy.data.lights.new(lname, "AREA")
        ld.energy = energy
        ld.size = sz
        lo = bpy.data.objects.new(lname, ld)
        scene.collection.objects.link(lo)
        lo.location = mathutils.Vector(loc)
        lo.rotation_euler = (center - lo.location).to_track_quat("-Z", "Y").to_euler()

    cam_d = bpy.data.cameras.new("StressCam")
    cam_d.lens = 55
    cam = bpy.data.objects.new("StressCam", cam_d)
    scene.collection.objects.link(cam)
    scene.camera = cam

    # Clear active animation so we can drive arbitrary stress poses cleanly
    if arm.animation_data:
        arm.animation_data.action = None
        for tr in arm.animation_data.nla_tracks:
            tr.mute = True

    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="POSE")
    for pb in arm.pose.bones:
        pb.rotation_mode = "XYZ"

    def reset_pose():
        for pb in arm.pose.bones:
            pb.location = (0.0, 0.0, 0.0)
            pb.rotation_euler = (0.0, 0.0, 0.0)
            pb.scale = (1.0, 1.0, 1.0)

    def set_world_rot(bone_name: str, rx_deg: float, ry_deg: float, rz_deg: float, local_twist_deg: float = 0.0):
        pb = arm.pose.bones[bone_name]
        rest_mat = (arm.matrix_world.to_3x3() @ pb.bone.matrix_local.to_3x3())
        world_rot = mathutils.Euler((math.radians(rx_deg), math.radians(ry_deg), math.radians(rz_deg)), "XYZ").to_matrix()
        local_rot = rest_mat.inverted() @ world_rot @ rest_mat
        if abs(local_twist_deg) > 1e-4:
            local_rot = local_rot @ mathutils.Matrix.Rotation(math.radians(local_twist_deg), 3, "Y")
        pb.rotation_euler = local_rot.to_euler("XYZ")

    def eval_edge_lengths():
        deps = bpy.context.evaluated_depsgraph_get()
        all_lens = []
        for m in meshes:
            me = m.evaluated_get(deps).to_mesh()
            mw = m.matrix_world
            co = np.array([tuple(mw @ v.co) for v in me.vertices], dtype=np.float64)
            e_idx = np.array([(e.vertices[0], e.vertices[1]) for e in me.edges], dtype=np.int32)
            lens = np.linalg.norm(co[e_idx[:, 0]] - co[e_idx[:, 1]], axis=1)
            all_lens.append(lens)
            m.evaluated_get(deps).to_mesh_clear()
        return np.concatenate(all_lens)

    def snap(cam_loc, target, fname):
        cam.location = mathutils.Vector(cam_loc)
        cam.rotation_euler = (mathutils.Vector(target) - cam.location).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = str(work / fname)
        bpy.ops.render.render(write_still=True)

    reset_pose()
    bpy.context.view_layer.update()
    rest_lens = eval_edge_lengths()
    valid_e = rest_lens > 1e-4

    def report_stretch(label: str):
        bpy.context.view_layer.update()
        cur = eval_edge_lengths()
        ratios = cur[valid_e] / rest_lens[valid_e]
        p99 = float(np.percentile(ratios, 99.5))
        mx = float(ratios.max())
        mn = float(ratios.min())
        print(f"  [Stress: {label:18s}] edge ratio: min={mn:.3f}, p99.5={p99:.3f}, max={mx:.3f} (edges>2x: {int((ratios>2.0).sum())})", flush=True)

    # 1. Left Arm + Samurai Pauldron Raise
    reset_pose()
    set_world_rot("Shoulder.L", 0.0, -14.0, 0.0)
    set_world_rot("UpperArm.L", -15.0, -34.0, -8.0)
    set_world_rot("LowerArm.L", -10.0, -58.0, -4.0)
    set_world_rot("LowerArmTwist.L", 0.0, 0.0, 0.0, local_twist_deg=-32.0)
    report_stretch("LeftArm_Pauldron")
    snap((0.55, -1.25, 1.32), (0.14, 0.0, 1.24), "stress_pauldron_arm.png")

    # 2. Anatomical Combat / Walk Stride (character faces -Y in Blender Z-up:
    #    -X swings thigh forward (-Y), +X bends knee naturally backward (+Y)!)
    reset_pose()
    set_world_rot("Hips", -3.0, 0.0, -8.0)
    set_world_rot("Spine", 2.0, 0.0, 6.0)
    # Front (right) leg stepping forward: thigh -28 deg forward, knee +24 deg backward bend!
    set_world_rot("UpperLeg.R", -28.0, 0.0, 0.0)
    set_world_rot("LowerLeg.R", +24.0, 0.0, 0.0)
    set_world_rot("Foot.R", +4.0, 0.0, 0.0)
    # Back (left) leg pushing off: thigh +20 deg backward, knee +32 deg backward bend!
    set_world_rot("UpperLeg.L", +20.0, 0.0, 0.0)
    set_world_rot("LowerLeg.L", +32.0, 0.0, 0.0)
    set_world_rot("Foot.L", -18.0, 0.0, 0.0)
    # Counter-swinging arms (left forward -X, right back +X)
    set_world_rot("UpperArm.L", -16.0, 10.0, 0.0)
    set_world_rot("LowerArm.L", -24.0, 12.0, 0.0)
    set_world_rot("UpperArm.R", +18.0, -10.0, 0.0)
    set_world_rot("LowerArm.R", -20.0, -12.0, 0.0)
    report_stretch("Stride_Legs_Skirt")
    snap((-1.90, -1.75, 0.84), (0.0, 0.0, 0.72), "stress_stride.png")

    # 3. Torso Twist + Head Turn (Neck Seam + Collar + Sash)
    reset_pose()
    set_world_rot("Spine", -2.0, 0.0, 10.0)
    set_world_rot("Spine1", -2.0, 0.0, 12.0)
    set_world_rot("Neck", 2.0, 0.0, 10.0)
    set_world_rot("Head", -5.0, 4.0, 18.0)
    report_stretch("Twist_Neck_Turn")
    snap((0.45, -1.05, 1.38), (0.0, 0.0, 1.32), "stress_neck_twist.png")

    bpy.ops.object.mode_set(mode="OBJECT")
    print("=== Stress test complete ===", flush=True)


if __name__ == "__main__":
    main()
