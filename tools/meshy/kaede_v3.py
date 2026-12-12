#!/usr/bin/env python3
"""Builds Kaede v3 (assets-src/kaede-v3/clips.glb) from the owner's Meshy-site upload, for `pipeline.mjs pack kaede-v3`.

The upload (assets-src/kaede-v3/upload/) is a rigged character with one clip (Weapon_Combo_2), a drawn blade and a
scabbard as separate unrigged models (DESIGN.md section 5). This script:

  1. bakes the rig into metres: the Armature's 0.01 scale moves into the bone offsets, and the inverse bind matrices
     are made again, so the file reads like every other hero (metres, no scaled parent);
  2. retargets v2 Kaede's clips (public/models/kaede-v2.glb: Idle, Right_Hand_Sword_Slash, Charged_Slash) onto the
     new rig: each bone's change from its rest pose in world space is copied, and the hips' travel is scaled by the
     ratio of hip heights. Both rigs come from Meshy's rigger and share their rest pose within about 14 degrees;
  3. keeps Weapon_Combo_2, held in place (its hips walk a metre forward);
  4. authors Ready (the idle with the blade held low, for while it is drawn), Draw (an iai draw-cut: the right hand takes the hilt at her left hip, draws and cuts across) and Sheathe
     (the blade is brought to the scabbard mouth and slid home) with two-bone IK on both arms; the left hand holds
     the scabbard by its mouth, as a swordswoman's does;
  5. adds the props: the scabbard through her sash on the left hip, and the blade, split into its steel and its
     hilt (the steel is hidden while sheathed, since the generated blade is wider than the generated scabbard).
     Two empty anchors hold the blade: BladeSheath under the hips and BladeGrip under the right hand. The blade
     starts in the sheath; the game moves it between them at the times in DRAW_SWAP and SHEATHE_SWAP. Prop nodes
     carry `extras.prop`, so the game leaves them out of the model's height.

Run from the repo root:
  python3 -I tools/meshy/kaede_v3.py
  node tools/meshy/pipeline.mjs pack kaede-v3
"""
import io
import json
import os
import struct
import subprocess

import numpy as np
from PIL import Image

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
SRC = os.path.join(ROOT, 'assets-src', 'kaede-v3')
V2 = os.path.join(ROOT, 'public', 'models', 'kaede-v2.glb')
FPS = 30

# Blade and scabbard come normalised to 1.9 m along +x. These make the katana 1.05 m long (0.73 m of steel), and the
# scabbard just longer than the steel.
BLADE_SCALE = 0.55
SCABBARD_SCALE = 0.395
# Along the blade model's x: the steel ends here (the habaki and the hilt are above), the guard meets the scabbard
# mouth here, and the right hand closes here.
STEEL_END = 0.38
GUARD = 0.41
GRIP = 0.62
# Where the scabbard mouth sits in the rest pose, in metres (she faces +z; her left is +x), and which way the mouth
# points: forward, a little in, and up about 25 degrees, the tip behind her left hip.
MOUTH = np.array([0.095, 1.0, 0.14])
MOUTH_DIR = np.array([-0.2, 0.42, 0.88])
# The blade in her right hand, in the hand bone's frame (+Y along the fingers, +Z the thumb, -X the palm): the tip
# along the thumb, the edge towards the fingers, the hilt across the palm.
GRIP_AT = np.array([-0.02, 0.075, 0.0])
GRIP_AXES = np.array([[0, 0, -1], [0, -1, 0], [-1, 0, 0]], float).T  # columns: blade x, y, z in hand space
# Seconds into Draw and Sheathe at which the blade changes hands (the game reads these through heroes.ts).
DRAW_SWAP = 0.25
SHEATHE_SWAP = 0.55

V2_MAP = {
    'Hips': 'Hips', 'Spine': 'Spine02', 'Spine1': 'Spine01', 'Spine2': 'Spine', 'Neck': 'neck', 'Head': 'Head',
    'LeftShoulder': 'LeftShoulder', 'LeftArm': 'LeftArm', 'LeftForeArm': 'LeftForeArm', 'LeftHand': 'LeftHand',
    'RightShoulder': 'RightShoulder', 'RightArm': 'RightArm', 'RightForeArm': 'RightForeArm', 'RightHand': 'RightHand',
    'LeftUpLeg': 'LeftUpLeg', 'LeftLeg': 'LeftLeg', 'LeftFoot': 'LeftFoot', 'LeftToeBase': 'LeftToeBase',
    'RightUpLeg': 'RightUpLeg', 'RightLeg': 'RightLeg', 'RightFoot': 'RightFoot', 'RightToeBase': 'RightToeBase',
}
V2_CLIPS = [('Idle', 'Idle'), ('Right_Hand_Sword_Slash', 'Slash'), ('Charged_Slash', 'Charged_Slash')]

COMP = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NCOMP = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


# ---------------------------------------------------------------- GLB in

def read_glb(path):
    data = open(path, 'rb').read()
    n = struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:20 + n])
    start = 20 + n + 8
    return doc, data[start:start + struct.unpack_from('<I', data, start - 8)[0]]


def accessor(doc, binary, index):
    acc = doc['accessors'][index]
    view = doc['bufferViews'][acc['bufferView']]
    offset = view.get('byteOffset', 0) + acc.get('byteOffset', 0)
    dtype = np.dtype(COMP[acc['componentType']])
    k = NCOMP[acc['type']]
    stride = view.get('byteStride')
    if stride and stride != dtype.itemsize * k:
        raw = np.frombuffer(binary, np.uint8, count=stride * acc['count'], offset=offset).reshape(acc['count'], stride)
        out = raw[:, :dtype.itemsize * k].copy().view(dtype).reshape(acc['count'], k)
    else:
        out = np.frombuffer(binary, dtype, count=acc['count'] * k, offset=offset).reshape(acc['count'], k)
    if acc.get('normalized') and dtype.kind in 'iu':
        out = out.astype(np.float64) / np.iinfo(dtype).max
    return out


def image_bytes(doc, binary, texture_index):
    image = doc['images'][doc['textures'][texture_index]['source']]
    view = doc['bufferViews'][image['bufferView']]
    offset = view.get('byteOffset', 0)
    return binary[offset:offset + view['byteLength']], image.get('mimeType', 'image/png')


# ---------------------------------------------------------------- rotations

def q2m(q):
    x, y, z, w = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                     [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


def m2q(m):
    t = np.trace(m)
    if t > 0:
        s = np.sqrt(t + 1.0) * 2
        q = [(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, 0.25 * s]
    elif m[0, 0] > m[1, 1] and m[0, 0] > m[2, 2]:
        s = np.sqrt(1.0 + m[0, 0] - m[1, 1] - m[2, 2]) * 2
        q = [0.25 * s, (m[0, 1] + m[1, 0]) / s, (m[0, 2] + m[2, 0]) / s, (m[2, 1] - m[1, 2]) / s]
    elif m[1, 1] > m[2, 2]:
        s = np.sqrt(1.0 + m[1, 1] - m[0, 0] - m[2, 2]) * 2
        q = [(m[0, 1] + m[1, 0]) / s, 0.25 * s, (m[1, 2] + m[2, 1]) / s, (m[0, 2] - m[2, 0]) / s]
    else:
        s = np.sqrt(1.0 + m[2, 2] - m[0, 0] - m[1, 1]) * 2
        q = [(m[0, 2] + m[2, 0]) / s, (m[1, 2] + m[2, 1]) / s, 0.25 * s, (m[1, 0] - m[0, 1]) / s]
    q = np.array(q)
    return q / np.linalg.norm(q)


def slerp(a, b, t):
    d = float(np.dot(a, b))
    if d < 0:
        b, d = -b, -d
    if d > 0.9995:
        r = a + t * (b - a)
        return r / np.linalg.norm(r)
    th = np.arccos(d)
    return (np.sin((1 - t) * th) * a + np.sin(t * th) * b) / np.sin(th)


def ortho(m):
    u, _, vt = np.linalg.svd(m)
    r = u @ vt
    return r if np.linalg.det(r) > 0 else u @ np.diag([1, 1, -1]) @ vt


def align(a, b):
    """The smallest rotation taking direction a to direction b."""
    a = a / np.linalg.norm(a)
    b = b / np.linalg.norm(b)
    v = np.cross(a, b)
    c = float(np.dot(a, b))
    if c < -0.9999:
        axis = np.cross(a, [1, 0, 0] if abs(a[0]) < 0.9 else [0, 1, 0])
        axis /= np.linalg.norm(axis)
        return 2 * np.outer(axis, axis) - np.eye(3)
    k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + k + k @ k / (1 + c)


def rot_y(deg):
    a = np.radians(deg)
    return np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])


def frame(x_dir, up_hint):
    """A rotation whose x axis is x_dir and whose y axis is as close to up_hint as it can be."""
    x = x_dir / np.linalg.norm(x_dir)
    y = up_hint - x * np.dot(up_hint, x)
    y /= np.linalg.norm(y)
    return np.column_stack([x, y, np.cross(x, y)])


def ease(t):
    t = min(1.0, max(0.0, t))
    return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- a rig: node tree, rest pose, clips, FK

class Rig:
    def __init__(self, path):
        self.doc, self.bin = read_glb(path)
        self.nodes = self.doc['nodes']
        self.index = {n.get('name'): i for i, n in enumerate(self.nodes)}
        self.parent = {c: i for i, n in enumerate(self.nodes) for c in n.get('children', [])}
        self.rest = [(np.array(n.get('translation', [0, 0, 0]), float), np.array(n.get('rotation', [0, 0, 0, 1]), float),
                      np.array(n.get('scale', [1, 1, 1]), float)) for n in self.nodes]
        self.clips = {a['name']: a for a in self.doc.get('animations', [])}

    def duration(self, clip):
        anim = self.clips[clip]
        return float(max(accessor(self.doc, self.bin, s['input']).max() for s in anim['samplers']))

    def pose(self, clip=None, t=0.0):
        """Local [t, q, s] per node at time t of a clip (the rest pose without one)."""
        trs = [[a.copy() for a in r] for r in self.rest]
        if clip:
            anim = self.clips[clip]
            for ch in anim['channels']:
                s = anim['samplers'][ch['sampler']]
                times = accessor(self.doc, self.bin, s['input']).ravel()
                values = accessor(self.doc, self.bin, s['output']).astype(float)
                if s.get('interpolation') == 'CUBICSPLINE':
                    values = values.reshape(len(times), 3, -1)[:, 1]
                k = int(np.clip(np.searchsorted(times, t) - 1, 0, len(times) - 1))
                k2 = min(k + 1, len(times) - 1)
                u = 0.0 if k2 == k else float(np.clip((t - times[k]) / (times[k2] - times[k]), 0, 1))
                path, node = ch['target']['path'], ch['target']['node']
                if path == 'rotation':
                    trs[node][1] = slerp(values[k], values[k2], u)
                elif path == 'translation':
                    trs[node][0] = values[k] * (1 - u) + values[k2] * u
                elif path == 'scale':
                    trs[node][2] = values[k] * (1 - u) + values[k2] * u
        return trs

    def world(self, trs):
        out = [None] * len(self.nodes)

        def get(i):
            if out[i] is None:
                m = np.eye(4)
                m[:3, :3] = q2m(trs[i][1]) * trs[i][2]
                m[:3, 3] = trs[i][0]
                out[i] = (get(self.parent[i]) if i in self.parent else np.eye(4)) @ m
            return out[i]

        for i in range(len(self.nodes)):
            get(i)
        return out


def rotation_of(m):
    r = m[:3, :3]
    return r / np.linalg.norm(r, axis=0)


# ---------------------------------------------------------------- the new skeleton (metres, no scaled parent)

class Skeleton:
    """Bones as [name, parent index or -1, rest offset in metres, rest rotation]; poses are local rotations."""

    def __init__(self, rig):
        joints = rig.doc['skins'][0]['joints']
        self.names = [rig.nodes[j]['name'] for j in joints]
        self.src = joints
        pos = {j: k for k, j in enumerate(joints)}
        self.parent = [pos.get(rig.parent.get(j), -1) for j in joints]
        self.offset = [rig.rest[j][0] * 0.01 for j in joints]  # cm under the Armature's 0.01 scale, now metres
        self.rest_q = [rig.rest[j][1].copy() for j in joints]
        self.order = sorted(range(len(joints)), key=self.depth)
        self.at = {n: k for k, n in enumerate(self.names)}
        # The Armature has scale 0.01 and nothing else, so the hips' world rest is its offset.

    def depth(self, k):
        d = 0
        while self.parent[k] >= 0:
            k = self.parent[k]
            d += 1
        return d

    def world(self, local_q, hips_t=None):
        """World rotation and position of every bone for local rotations (and a hips offset)."""
        rots = [None] * len(self.names)
        poss = [None] * len(self.names)
        for k in self.order:
            p = self.parent[k]
            off = hips_t if (p < 0 and hips_t is not None) else self.offset[k]
            r = q2m(local_q[k])
            if p < 0:
                rots[k], poss[k] = r, np.array(off, float)
            else:
                rots[k] = rots[p] @ r
                poss[k] = poss[p] + rots[p] @ off
        return rots, poss

    def locals_from_world(self, world_r):
        return [m2q(world_r[k] if self.parent[k] < 0 else world_r[self.parent[k]].T @ world_r[k])
                for k in range(len(self.names))]


# ---------------------------------------------------------------- retargeting

def retarget(src, clip, skel, height_ratio):
    rest_src = src.world(src.pose())
    rest_r, rest_p = skel.world(skel.rest_q)
    hips_src = src.index['mixamorig:Hips']
    frames = []
    n = int(round(src.duration(clip) * FPS)) + 1
    for f in range(n):
        w = src.world(src.pose(clip, f / FPS))
        world_r = list(rest_r)
        for s_name, t_name in V2_MAP.items():
            i = src.index['mixamorig:' + s_name]
            k = skel.at[t_name]
            world_r[k] = rotation_of(w[i]) @ rotation_of(rest_src[i]).T @ rest_r[k]
        # Bones with no source (the head's end markers) keep their rest pose under the moved head.
        local = skel.locals_from_world(world_r)
        for k, name in enumerate(skel.names):
            if name not in V2_MAP.values():
                local[k] = skel.rest_q[k]
        hips = rest_p[skel.at['Hips']] + (w[hips_src][:3, 3] - rest_src[hips_src][:3, 3]) * height_ratio
        frames.append((local, hips))
    return frames


def combo_in_place(rig, skel):
    clip = 'Weapon_Combo_2'
    n = int(round(rig.duration(clip) * FPS)) + 1
    start = None
    frames = []
    for f in range(n):
        trs = rig.pose(clip, f / FPS)
        local = [trs[j][1].copy() for j in skel.src]
        hips = trs[skel.src[skel.at['Hips']]][0] * 0.01
        if start is None:
            start = hips.copy()
        hips = np.array([start[0], hips[1], start[2]])
        frames.append((local, hips))
    return frames


def grounded(skel, frames):
    """Moves the hips up or down each frame so the lower ankle stays at its rest height: the two rigs bend their
    legs differently at rest, so a copied pose can lift her feet off the ground or sink them."""
    _, rest_p = skel.world(skel.rest_q)
    feet = (skel.at['LeftFoot'], skel.at['RightFoot'])
    rest_foot = min(rest_p[k][1] for k in feet)
    out = []
    for local, hips in frames:
        _, p = skel.world(local, hips)
        low = min(p[k][1] for k in feet)
        out.append((local, hips - np.array([0.0, low - rest_foot, 0.0])))
    return out


# ---------------------------------------------------------------- IK

def two_bone(skel, local, hips_t, upper, lower, hand, wrist_target, hand_world_r, pole):
    """Bends upper and lower so the wrist reaches the target with the elbow towards `pole`, then sets the hand's
    world rotation (when given). The forearm takes half the hand's roll about it, so neither wrist nor elbow wraps."""
    ku, kl, kh = skel.at[upper], skel.at[lower], skel.at[hand]
    rots, poss = skel.world(local, hips_t)
    a, b, c = poss[ku], poss[kl], poss[kh]
    l1, l2 = np.linalg.norm(b - a), np.linalg.norm(c - b)
    to = wrist_target - a
    d = float(np.clip(np.linalg.norm(to), 0.05, l1 + l2 - 1e-4))
    n = to / np.linalg.norm(to)
    m = pole - n * np.dot(pole, n)
    m /= np.linalg.norm(m)
    cos_a = np.clip((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)
    elbow = a + l1 * (cos_a * n + np.sqrt(1 - cos_a * cos_a) * m)
    wrist = a + n * d
    upper_r = align(b - a, elbow - a) @ rots[ku]
    pu = skel.parent[ku]
    local[ku] = m2q(rots[pu].T @ upper_r)
    lower_r = upper_r @ q2m(local[kl])
    cur = lower_r @ skel.offset[kh]
    lower_r = align(cur, wrist - elbow) @ lower_r
    local[kl] = m2q(upper_r.T @ lower_r)
    if hand_world_r is not None:
        hq = m2q(lower_r.T @ hand_world_r)
        # Half the roll about the forearm (its +Y, along which the hand sits) goes into the forearm.
        twist = np.array([0, hq[1], 0, hq[3]])
        twist /= np.linalg.norm(twist)
        tw = q2m(slerp(np.array([0.0, 0, 0, 1]), twist, 0.5))
        lower_r = lower_r @ tw
        local[kl] = m2q(upper_r.T @ lower_r)
        local[kh] = m2q(lower_r.T @ hand_world_r)
    return local


def mat(r, t, s=1.0):
    m = np.eye(4)
    m[:3, :3] = r * s
    m[:3, 3] = t
    return m


def ready_from_idle(skel, idle_frames):
    """Ready: the idle with the blade drawn. The right hand holds it low at her right hip, tip forward and down, edge
    down, so between cuts she waits in a low guard instead of waving the blade past her head."""
    out = []
    hips_k, hip_k = skel.at['Hips'], skel.at['RightUpLeg']
    for local, hips_t in idle_frames:
        rots, poss = skel.world(local, hips_t)
        r_h = rots[hips_k]
        wrist = poss[hip_k] + r_h @ np.array([-0.06, 0.08, 0.22])
        tip = r_h @ np.array([-0.3, -0.45, 0.85])
        blade_r = frame(-tip, r_h @ np.array([0, 1.0, 0]))
        local = two_bone(skel, [q.copy() for q in local], hips_t, 'RightArm', 'RightForeArm', 'RightHand', wrist,
                         ortho(blade_r @ GRIP_AXES.T), r_h @ np.array([-0.6, -0.5, -0.6]))
        out.append((local, hips_t))
    return out


def author_draw_and_sheathe(skel, idle_frame, ready_frame):
    """Draw and Sheathe, on the first frame of the retargeted idle; Sheathe starts from the first frame of Ready."""
    base_local, hips_t = [q.copy() for q in idle_frame[0]], idle_frame[1].copy()
    rest_r, rest_p = skel.world(base_local, hips_t)
    hips_k = skel.at['Hips']
    hips_m = mat(rest_r[hips_k], rest_p[hips_k])

    # Scabbard and sheathed blade, in world space for this base pose, then in hips space.
    d = MOUTH_DIR / np.linalg.norm(MOUTH_DIR)
    scab_r = frame(d, np.array([0, 1.0, 0]))
    scab_world = mat(scab_r, MOUTH - d * 0.95 * SCABBARD_SCALE, SCABBARD_SCALE)
    sheath_world = mat(scab_r, MOUTH - d * GUARD * BLADE_SCALE, BLADE_SCALE)
    grip_local = mat(GRIP_AXES, GRIP_AT - GRIP_AXES @ np.array([GRIP * BLADE_SCALE, 0, 0]), BLADE_SCALE)
    hand_at_sheath = sheath_world @ np.linalg.inv(grip_local)  # where the hand is when it holds the sheathed hilt
    anchors = {
        'scabbard': np.linalg.inv(hips_m) @ scab_world,
        'sheath': np.linalg.inv(hips_m) @ sheath_world,
        'grip': grip_local,
    }

    hand_r_g = ortho(hand_at_sheath[:3, :3])
    wrist_g = hand_at_sheath[:3, 3]
    right_pole = np.array([-0.6, -0.5, -0.6])
    left_pole = np.array([0.7, -0.5, -0.4])
    # The left hand rests on the scabbard just behind the mouth, thumb on the guard.
    left_at = MOUTH - d * 0.06 + np.array([0.03, -0.03, 0.0])
    sb = skel.at['Spine01']
    top = skel.at['Spine']

    def with_twist(local, deg):
        out = [q.copy() for q in local]
        for k, share in ((sb, 0.5), (top, 0.5)):
            r = q2m(out[k]) @ rot_y(deg * share)
            out[k] = m2q(r)
        return out

    def ik_right(local, wrist, hand_r):
        return two_bone(skel, local, hips_t, 'RightArm', 'RightForeArm', 'RightHand', wrist, hand_r, right_pole)

    def ik_left(local, weight):
        if weight <= 0:
            return local
        rots, poss = skel.world(local, hips_t)
        start = poss[skel.at['LeftHand']]
        goal = start + (left_at - start) * weight
        return two_bone(skel, local, hips_t, 'LeftArm', 'LeftForeArm', 'LeftHand', goal, None, left_pole)

    def blend(a, b, t):
        return [slerp(x, y, t) for x, y in zip(a, b)]

    # Draw-cut: reach the hilt, slide it out along the scabbard, then cut across to her front right. The tip sweeps
    # level from her left, through forward, to her front right (the angle from +z towards +x), the edge leading.
    def level(deg):
        a = np.radians(deg)
        tip = np.array([np.sin(a), 0.0, np.cos(a)])
        back = np.array([np.cos(a), 0.0, -np.sin(a)])  # the cut turns the tip towards -x, so the back trails at +x
        return frame(-tip, back)  # blade +x runs from the tip to the hilt

    sweep = [(0.0, scab_r), (0.3, level(70)), (0.62, level(10)), (1.0, level(-37))]

    def sweep_r(v):
        for (v0, r0), (v1, r1) in zip(sweep, sweep[1:]):
            if v <= v1:
                q = slerp(m2q(r0), m2q(r1), (v - v0) / (v1 - v0))
                return ortho(q2m(q) @ GRIP_AXES.T)
        return ortho(sweep[-1][1] @ GRIP_AXES.T)
    shoulder = skel.world(base_local, hips_t)[1][skel.at['RightArm']]
    wrist_cut = shoulder + np.array([-0.2, -0.12, 0.42])
    wrist_out = wrist_g + d * 0.16

    draw = []
    n = int(round(0.6 * FPS)) + 1
    grip_pose = ik_right(with_twist(base_local, 14), wrist_g, hand_r_g)
    grip_pose = ik_left(grip_pose, 1.0)
    for f in range(n):
        t = f / FPS
        if t <= DRAW_SWAP:
            u = ease(t / DRAW_SWAP)
            local = blend(base_local, grip_pose, u)
        else:
            u = ease((t - DRAW_SWAP) / 0.2)
            twist = 14 - 30 * u
            local = with_twist(base_local, twist)
            if u < 0.35:
                v = u / 0.35
                wrist = wrist_g + (wrist_out - wrist_g) * v
                hand_r = hand_r_g
            else:
                v = (u - 0.35) / 0.65
                # A quadratic arc from the scabbard mouth, out in front of her, to the end of the cut.
                ctrl = (wrist_out + wrist_cut) / 2 + np.array([0.05, 0.05, 0.2])
                wrist = (1 - v) ** 2 * wrist_out + 2 * (1 - v) * v * ctrl + v * v * wrist_cut
                hand_r = sweep_r(v)
            local = ik_right(local, wrist, hand_r)
            local = ik_left(local, 1.0 - ease((t - DRAW_SWAP) / 0.15))
        draw.append((local, hips_t))

    # Sheathe: bring the steel to the mouth, slide it home, let go, hands back to rest.
    sheathe = []
    n = int(round(0.8 * FPS)) + 1
    wrist_in = wrist_g + d * 0.24
    lead_pose = ik_left(ik_right(with_twist(base_local, 10), wrist_in, hand_r_g), 1.0)
    for f in range(n):
        t = f / FPS
        if t <= 0.3:
            local = blend(ready_frame[0], lead_pose, ease(t / 0.3))
        elif t <= SHEATHE_SWAP:
            u = ease((t - 0.3) / (SHEATHE_SWAP - 0.3))
            local = with_twist(base_local, 10 + 4 * u)
            local = ik_right(local, wrist_in + (wrist_g - wrist_in) * u, hand_r_g)
            local = ik_left(local, 1.0)
        else:
            u = ease((t - SHEATHE_SWAP) / (0.8 - SHEATHE_SWAP))
            local = blend(grip_pose, base_local, u)
        sheathe.append((local, hips_t))
    return draw, sheathe, anchors


# ---------------------------------------------------------------- props

def gt(*args):
    subprocess.run(['corepack', 'npx', '--yes', '@gltf-transform/cli@4.5.1', *args], check=True, stdout=subprocess.DEVNULL)


def load_prop(name):
    """A simplified prop: positions, normals, uvs, triangles and a 512 px base colour (PNG bytes)."""
    small = os.path.join(SRC, 'work', f'{name}-s.glb')
    if not os.path.exists(small):
        os.makedirs(os.path.dirname(small), exist_ok=True)
        gt('simplify', os.path.join(SRC, 'upload', f'{name}.glb'), small, '--ratio', '0.012', '--error', '0.002')
    doc, binary = read_glb(small)
    prim = doc['meshes'][0]['primitives'][0]
    pos = accessor(doc, binary, prim['attributes']['POSITION']).astype(np.float32)
    nor = accessor(doc, binary, prim['attributes']['NORMAL']).astype(np.float32)
    uv = accessor(doc, binary, prim['attributes']['TEXCOORD_0']).astype(np.float32)
    tri = accessor(doc, binary, prim['indices']).reshape(-1, 3).astype(np.uint32)
    raw, _ = image_bytes(doc, binary, doc['materials'][prim.get('material', 0)]['pbrMetallicRoughness']['baseColorTexture']['index'])
    img = Image.open(io.BytesIO(raw)).convert('RGB').resize((512, 512), Image.LANCZOS)
    out = io.BytesIO()
    img.save(out, 'PNG')
    return pos, nor, uv, tri, out.getvalue()


def split(pos, tri, keep):
    """Triangles whose centre passes `keep`, with their vertices renumbered."""
    tris = tri[keep(pos[tri].mean(axis=1))]
    used = np.unique(tris)
    remap = np.full(len(pos), -1, np.int64)
    remap[used] = np.arange(len(used))
    return used, remap[tris].astype(np.uint32)


# ---------------------------------------------------------------- GLB out

class Writer:
    def __init__(self):
        self.doc = {'asset': {'version': '2.0', 'generator': 'riftward tools/meshy/kaede_v3.py'}, 'buffers': [],
                    'bufferViews': [], 'accessors': [], 'nodes': [], 'meshes': [], 'materials': [],
                    'textures': [], 'images': [], 'samplers': [{}], 'skins': [], 'animations': [], 'scenes': [], 'scene': 0}
        self.bin = bytearray()

    def view(self, data, target=None):
        while len(self.bin) % 4:
            self.bin.append(0)
        v = {'buffer': 0, 'byteOffset': len(self.bin), 'byteLength': len(data)}
        if target:
            v['target'] = target
        self.bin += data
        self.doc['bufferViews'].append(v)
        return len(self.doc['bufferViews']) - 1

    def acc(self, array, kind, target=None, minmax=False, normalized=False):
        array = np.ascontiguousarray(array)
        ctype = {np.float32: 5126, np.uint32: 5125, np.uint16: 5123, np.uint8: 5121}[array.dtype.type]
        a = {'bufferView': self.view(array.tobytes(), target), 'componentType': ctype,
             'count': int(array.shape[0]), 'type': kind}
        if normalized:
            a['normalized'] = True
        if minmax:
            flat = array.reshape(array.shape[0], -1)
            a['min'] = [float(x) for x in flat.min(0)]
            a['max'] = [float(x) for x in flat.max(0)]
        self.doc['accessors'].append(a)
        return len(self.doc['accessors']) - 1

    def material(self, name, png_or_jpeg, mime, double=True):
        self.doc['images'].append({'bufferView': self.view(png_or_jpeg), 'mimeType': mime})
        self.doc['textures'].append({'source': len(self.doc['images']) - 1, 'sampler': 0})
        self.doc['materials'].append({'name': name, 'doubleSided': double, 'pbrMetallicRoughness': {
            'baseColorTexture': {'index': len(self.doc['textures']) - 1}, 'metallicFactor': 0.0, 'roughnessFactor': 1.0}})
        return len(self.doc['materials']) - 1

    def mesh(self, name, pos, nor, uv, tri, material, joints=None, weights=None):
        attrs = {'POSITION': self.acc(pos.astype(np.float32), 'VEC3', 34962, minmax=True),
                 'NORMAL': self.acc(nor.astype(np.float32), 'VEC3', 34962),
                 'TEXCOORD_0': self.acc(uv.astype(np.float32), 'VEC2', 34962)}
        if joints is not None:
            attrs['JOINTS_0'] = self.acc(joints.astype(np.uint8 if joints.max() < 256 else np.uint16), 'VEC4', 34962)
            attrs['WEIGHTS_0'] = self.acc(weights.astype(np.float32), 'VEC4', 34962)
        idx = tri.astype(np.uint32).ravel()
        if idx.max() < 65536:
            idx = idx.astype(np.uint16)
        self.doc['meshes'].append({'name': name, 'primitives': [
            {'attributes': attrs, 'indices': self.acc(idx, 'SCALAR', 34963), 'material': material}]})
        return len(self.doc['meshes']) - 1

    def node(self, **fields):
        self.doc['nodes'].append({k: v for k, v in fields.items() if v is not None})
        return len(self.doc['nodes']) - 1

    def save(self, path):
        while len(self.bin) % 4:
            self.bin.append(0)
        self.doc['buffers'] = [{'byteLength': len(self.bin)}]
        text = json.dumps(self.doc, separators=(',', ':')).encode()
        text += b' ' * ((4 - len(text) % 4) % 4)
        out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(text) + 8 + len(self.bin))
        out += struct.pack('<II', len(text), 0x4E4F534A) + text
        out += struct.pack('<II', len(self.bin), 0x004E4942) + bytes(self.bin)
        with open(path, 'wb') as f:
            f.write(out)


def trs_of(m):
    s = float(np.linalg.norm(m[:3, 0]))
    return [float(x) for x in m[:3, 3]], [float(x) for x in m2q(ortho(m[:3, :3]))], [s, s, s]


def main():
    rig = Rig(os.path.join(SRC, 'upload', 'character.glb'))
    skel = Skeleton(rig)
    src = Rig(V2)

    rest_r, rest_p = skel.world(skel.rest_q)
    src_rest = src.world(src.pose())
    ratio = rest_p[skel.at['Hips']][1] / src_rest[src.index['mixamorig:Hips']][1, 3]

    clips = {}
    for source, name in V2_CLIPS:
        clips[name] = grounded(skel, retarget(src, source, skel, ratio))
    clips['Weapon_Combo_2'] = grounded(skel, combo_in_place(rig, skel))
    clips['Ready'] = ready_from_idle(skel, clips['Idle'])
    draw, sheathe, anchors = author_draw_and_sheathe(skel, clips['Idle'][0], clips['Ready'][0])
    clips['Draw'] = draw
    clips['Sheathe'] = sheathe

    # Feet and hands, as a check: the lowest ankle per clip against the rest ankle.
    rest_foot = min(rest_p[skel.at['LeftFoot']][1], rest_p[skel.at['RightFoot']][1])
    for name, frames in clips.items():
        lows = []
        for local, hips in frames:
            _, p = skel.world(local, hips)
            lows.append(min(p[skel.at['LeftFoot']][1], p[skel.at['RightFoot']][1]))
        print(f'{name:16s} {len(frames) / FPS:4.2f} s  lowest ankle {min(lows) - rest_foot:+.3f} m, highest {max(lows) - rest_foot:+.3f} m from rest')

    w = Writer()
    # Character mesh: positions are already metres; the inverse bind matrices are made again for the metre rig.
    prim = rig.doc['meshes'][0]['primitives'][0]
    get = lambda key: accessor(rig.doc, rig.bin, prim['attributes'][key])
    pos, nor, uv = get('POSITION'), get('NORMAL'), get('TEXCOORD_0')
    joints, weights = get('JOINTS_0').astype(np.uint16), get('WEIGHTS_0').astype(np.float32)
    weights = weights / weights.sum(1, keepdims=True)
    tri = accessor(rig.doc, rig.bin, prim['indices']).reshape(-1, 3)
    mat0 = rig.doc['materials'][prim.get('material', 0)]
    raw, mime = image_bytes(rig.doc, rig.bin, mat0['pbrMetallicRoughness']['baseColorTexture']['index'])
    body_mat = w.material('Kaede', raw, mime)
    body_mesh = w.mesh('Kaede', pos, nor, uv, tri, body_mat, joints, weights)

    # Check: the old skin and the new rest pose put the vertices in the same place.
    old_ibm = accessor(rig.doc, rig.bin, rig.doc['skins'][0]['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
    old_world = rig.world(rig.pose())
    sample = np.arange(0, len(pos), 97)
    err = 0.0
    for v in sample:
        p_old = sum(weights[v, i] * (old_world[skel.src[joints[v, i]]] @ old_ibm[joints[v, i]] @ np.r_[pos[v], 1])[:3] for i in range(4))
        err = max(err, float(np.linalg.norm(p_old - pos[v])))
    print(f'bind check: rest pose moves a vertex at most {err * 1000:.2f} mm')

    bone_nodes = []
    for k, name in enumerate(skel.names):
        bone_nodes.append(w.node(name=name, translation=[float(x) for x in skel.offset[k]],
                                 rotation=[float(x) for x in skel.rest_q[k]]))
    for k, p in enumerate(skel.parent):
        if p >= 0:
            w.doc['nodes'][bone_nodes[p]].setdefault('children', []).append(bone_nodes[k])
    ibm = np.stack([np.linalg.inv(mat(rest_r[k], rest_p[k])) for k in range(len(skel.names))])
    ibm_acc = w.acc(ibm.transpose(0, 2, 1).reshape(-1, 16).astype(np.float32), 'MAT4')
    w.doc['skins'].append({'joints': bone_nodes, 'inverseBindMatrices': ibm_acc, 'skeleton': bone_nodes[skel.at['Hips']]})

    # Props.
    b_pos, b_nor, b_uv, b_tri, b_png = load_prop('blade')
    s_pos, s_nor, s_uv, s_tri, s_png = load_prop('scabbard')
    blade_mat = w.material('Blade', b_png, 'image/png')
    scab_mat = w.material('Scabbard', s_png, 'image/png')
    parts = []
    for part, keep in (('BladeSteel', lambda c: c[:, 0] < STEEL_END), ('BladeHilt', lambda c: c[:, 0] >= STEEL_END)):
        used, tris = split(b_pos, b_tri, keep)
        parts.append(w.node(name=part, mesh=w.mesh(part, b_pos[used], b_nor[used], b_uv[used], tris, blade_mat)))
    blade = w.node(name='Blade', children=parts, extras={'prop': 'blade'})
    t, q, s = trs_of(anchors['sheath'])
    sheath = w.node(name='BladeSheath', translation=t, rotation=q, scale=s, children=[blade])
    t, q, s = trs_of(anchors['grip'])
    grip = w.node(name='BladeGrip', translation=t, rotation=q, scale=s)
    t, q, s = trs_of(anchors['scabbard'])
    scab = w.node(name='Scabbard', mesh=w.mesh('Scabbard', s_pos, s_nor, s_uv, s_tri, scab_mat), translation=t,
                  rotation=q, scale=s, extras={'prop': 'scabbard'})
    hips_node = w.doc['nodes'][bone_nodes[skel.at['Hips']]]
    hips_node.setdefault('children', []).extend([scab, sheath])
    w.doc['nodes'][bone_nodes[skel.at['RightHand']]].setdefault('children', []).append(grip)

    body = w.node(name='Kaede', mesh=body_mesh, skin=0)
    armature = w.node(name='Armature', children=[bone_nodes[skel.at['Hips']]])
    w.doc['scenes'].append({'nodes': [armature, body]})

    for name, frames in clips.items():
        times = np.arange(len(frames), dtype=np.float32) / FPS
        t_acc = w.acc(times.reshape(-1, 1), 'SCALAR', minmax=True)
        anim = {'name': name, 'samplers': [], 'channels': []}
        for k in range(len(skel.names)):
            qs = np.stack([f[0][k] for f in frames]).astype(np.float64)
            for i in range(1, len(qs)):  # keep neighbouring keys on the same side, so slerp takes the short way
                if np.dot(qs[i], qs[i - 1]) < 0:
                    qs[i] = -qs[i]
            anim['samplers'].append({'input': t_acc, 'output': w.acc(qs.astype(np.float32), 'VEC4'), 'interpolation': 'LINEAR'})
            anim['channels'].append({'sampler': len(anim['samplers']) - 1, 'target': {'node': bone_nodes[k], 'path': 'rotation'}})
        hips = np.stack([f[1] for f in frames]).astype(np.float32)
        anim['samplers'].append({'input': t_acc, 'output': w.acc(hips, 'VEC3'), 'interpolation': 'LINEAR'})
        anim['channels'].append({'sampler': len(anim['samplers']) - 1, 'target': {'node': bone_nodes[skel.at['Hips']], 'path': 'translation'}})
        w.doc['animations'].append(anim)

    out = os.path.join(SRC, 'clips.glb')
    w.save(out)
    print(f'wrote {out} ({os.path.getsize(out) / 1e6:.1f} MB); draw swaps at {DRAW_SWAP} s, sheathe at {SHEATHE_SWAP} s')


if __name__ == '__main__':
    main()
