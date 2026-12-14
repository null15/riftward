#!/usr/bin/env python3
"""Adds full Riftward combat animations and full-PBR katana + scabbard props
to our high-detail 35k PBR Kaede (`work/kaede_base.glb` -> `out/kaede.glb`).

Preserves 100% bit-identical character geometry, welded smooth normals, MikkTSpace
tangents, 2K PBR textures, 25-joint dual-twist rig, and existing `Idle` + `Wave` clips.

Adds:
  Props (with full PBR baseColor + normal + metallicRoughness from assets-src/kaede-v3):
    - Scabbard (extras.prop='scabbard'), child of Hips, snugly tucked at her crimson left-hip sash
    - BladeSheath -> Blade (extras.prop='blade') -> [BladeSteel, BladeHilt], child of Hips
    - BladeGrip, child of Hand.R, anatomically aligned to her right palm & thumb

  Animation clips (30 fps, grounded via lowest ankle, dual-twist distributed across
  UpperArmTwist.{L,R} and LowerArmTwist.{L,R} with exact rigid-body invariance):
    - Idle    (existing 2.00 s loop, preserved bit-identical)
    - Wave    (existing 2.00 s loop, preserved bit-identical)
    - Ready   (2.00 s loop, two-bone IK low combat guard built on Idle breathing)
    - Draw    (0.60 s, two-bone IK iai draw-cut from crimson sash scabbard; swap 0.25 s, cut 0.38 s)
    - Sheathe (0.80 s, two-bone IK return into scabbard mouth; swap 0.55 s)
    - Attack1 (1.50 s, retargeted from Slash with exact blade-world alignment)
    - Attack2 (2.20 s, retargeted from Charged_Slash with exact blade-world alignment)
    - Spell   (4.50 s, retargeted from Weapon_Combo_2 held in place; final cut at 3.05 s)
"""
import io
import json
import os
import struct
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path('/root/.t3/projects/openjam')
BASE_GLB = ROOT / 'work' / 'kaede_base.glb'
OUT_GLB = ROOT / 'out' / 'kaede.glb'
V3_CLIPS = ROOT / 'assets-src' / 'kaede-v3' / 'clips.glb'
V3_BLADE = ROOT / 'assets-src' / 'kaede-v3' / 'work' / 'blade-s.glb'
V3_SCAB = ROOT / 'assets-src' / 'kaede-v3' / 'work' / 'scabbard-s.glb'

FPS = 30

# Proportional to Kaede's 1.65 m stature (vs 1.70 m v3): ~1.02 m katana, ~0.73 m scabbard.
BLADE_SCALE = 0.535
SCABBARD_SCALE = 0.385
GRIP = 0.57

# Exact local mouth center of Scabbard mesh (x>0.88) and tsuba guard center of BladeHilt mesh (x=0.41)
# measured directly from clips.glb so the tsuba mates flush with the scabbard mouth (0.0 mm step)
# and the steel slides dead-center inside the scabbard during Draw and Sheathe.
SCAB_MOUTH_LOCAL = np.array([0.945, 0.120, -0.042], dtype=float)
BLADE_GUARD_LOCAL = np.array([0.410, 0.006, -0.002], dtype=float)

# Scabbard mouth measured against Kaede's actual crimson left-hip sash surface,
# threading cleanly between her flared hakama (x~0.16) and left forearm (x~0.28).
MOUTH = np.array([0.140, 0.960, 0.155], dtype=float)
MOUTH_DIR = np.array([-0.08, 0.36, 0.93], dtype=float)
MOUTH_DIR /= np.linalg.norm(MOUTH_DIR)

# Anatomical right-hand palm grip in Hand.R local space:
# Hand.R axes at rest: +Y = along fingers (down-out), -X = forward along thumb (+Z world),
# -Z = inward palm normal (+X world).
# Blade axes: -X = tip, -Y = cutting edge, +Z = flat of blade.
# So in Hand.R local space: blade +X -> +X_hand (tip points along -X_hand = thumb/forward),
# blade +Y (spine) -> -Y_hand (cutting edge points along +Y_hand = fingers),
# blade +Z -> -Z_hand (inward palm).
GRIP_AT = np.array([-0.012, 0.062, -0.022], dtype=float)
GRIP_AXES = np.diag([1.0, -1.0, -1.0])

DRAW_SWAP = 0.25
SHEATHE_SWAP = 0.55

# Bone mapping: v3 clips.glb bone -> our Kaede bone.
# Spine01 (mid-torso) -> Spine, Spine (top chest) -> Spine1 so full cumulative torso twist/lean
# transfers 100% into Shoulder.{L,R}, Neck, and Head while distributing bend smoothly 50/50.
V3_TO_OURS = {
    'Hips': 'Hips',
    'Spine01': 'Spine',
    'Spine': 'Spine1',
    'neck': 'Neck',
    'Head': 'Head',
    'LeftShoulder': 'Shoulder.L',
    'LeftArm': 'UpperArm.L',
    'LeftForeArm': 'LowerArm.L',
    'LeftHand': 'Hand.L',
    'RightShoulder': 'Shoulder.R',
    'RightArm': 'UpperArm.R',
    'RightForeArm': 'LowerArm.R',
    'RightHand': 'Hand.R',
    'LeftUpLeg': 'UpperLeg.L',
    'LeftLeg': 'LowerLeg.L',
    'LeftFoot': 'Foot.L',
    'LeftToeBase': 'Toe.L',
    'RightUpLeg': 'UpperLeg.R',
    'RightLeg': 'LowerLeg.R',
    'RightFoot': 'Foot.R',
    'RightToeBase': 'Toe.R',
}

COMP = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NCOMP = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


# ---------------------------------------------------------------- GLB IO

def read_glb(path: Path):
    data = path.read_bytes()
    n = struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:20 + n].decode('utf-8'))
    start = 20 + n + 8
    blen = struct.unpack_from('<I', data, start - 8)[0]
    return doc, data[start:start + blen]


def read_accessor(doc, binary, index):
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
        out = np.frombuffer(binary, dtype, count=acc['count'] * k, offset=offset).reshape(acc['count'], k).copy()
    if acc.get('normalized') and dtype.kind in 'iu':
        out = out.astype(np.float64) / np.iinfo(dtype).max
    return out


def read_image_bytes(doc, binary, tex_idx):
    im = doc['images'][doc['textures'][tex_idx]['source']]
    bv = doc['bufferViews'][im['bufferView']]
    off = bv.get('byteOffset', 0)
    return binary[off:off + bv['byteLength']], im.get('mimeType', 'image/png')


# ---------------------------------------------------------------- Math & Quaternions (x, y, z, w)

def q2m(q):
    x, y, z, w = q
    return np.array([
        [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
        [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
        [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
    ], dtype=float)


def m2q(m):
    t = float(np.trace(m))
    if t > 0:
        s = np.sqrt(t + 1.0) * 2.0
        q = [(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, 0.25 * s]
    elif m[0, 0] > m[1, 1] and m[0, 0] > m[2, 2]:
        s = np.sqrt(1.0 + m[0, 0] - m[1, 1] - m[2, 2]) * 2.0
        q = [0.25 * s, (m[0, 1] + m[1, 0]) / s, (m[0, 2] + m[2, 0]) / s, (m[2, 1] - m[1, 2]) / s]
    elif m[1, 1] > m[2, 2]:
        s = np.sqrt(1.0 + m[1, 1] - m[0, 0] - m[2, 2]) * 2.0
        q = [(m[0, 1] + m[1, 0]) / s, 0.25 * s, (m[1, 2] + m[2, 1]) / s, (m[0, 2] - m[2, 0]) / s]
    else:
        s = np.sqrt(1.0 + m[2, 2] - m[0, 0] - m[1, 1]) * 2.0
        q = [(m[0, 2] + m[2, 0]) / s, (m[1, 2] + m[2, 1]) / s, 0.25 * s, (m[1, 0] - m[0, 1]) / s]
    q = np.array(q, dtype=float)
    return q / np.linalg.norm(q)


def q_mul(a, b):
    ax, ay, az, aw = a
    bx, by, bz, bw = b
    return np.array([
        aw * bx + ax * bw + ay * bz - az * by,
        aw * by - ax * bz + ay * bw + az * bx,
        aw * bz + ax * by - ay * bx + az * bw,
        aw * bw - ax * bx - ay * by - az * bz,
    ], dtype=float)


def q_conj(q):
    return np.array([-q[0], -q[1], -q[2], q[3]], dtype=float)


def slerp(a, b, t):
    d = float(np.dot(a, b))
    if d < 0:
        b, d = -b, -d
    if d > 0.9995:
        r = a + t * (b - a)
        return r / np.linalg.norm(r)
    th = np.arccos(np.clip(d, -1.0, 1.0))
    return (np.sin((1.0 - t) * th) * a + np.sin(t * th) * b) / np.sin(th)


def ortho(m):
    u, _, vt = np.linalg.svd(m)
    r = u @ vt
    return r if np.linalg.det(r) > 0 else u @ np.diag([1.0, 1.0, -1.0]) @ vt


def align(a, b):
    a = a / np.linalg.norm(a)
    b = b / np.linalg.norm(b)
    v = np.cross(a, b)
    c = float(np.dot(a, b))
    if c < -0.9999:
        axis = np.cross(a, [1, 0, 0] if abs(a[0]) < 0.9 else [0, 1, 0])
        axis /= np.linalg.norm(axis)
        return 2.0 * np.outer(axis, axis) - np.eye(3)
    k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]], dtype=float)
    return np.eye(3) + k + (k @ k) / (1.0 + c)


def rot_y(deg):
    a = np.radians(deg)
    return np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]], dtype=float)


def frame(x_dir, up_hint):
    x = x_dir / np.linalg.norm(x_dir)
    y = up_hint - x * np.dot(up_hint, x)
    y /= np.linalg.norm(y)
    return np.column_stack([x, y, np.cross(x, y)])


def ease(t):
    t = min(1.0, max(0.0, float(t)))
    return t * t * (3.0 - 2.0 * t)


def mat(r, t, s=1.0):
    m = np.eye(4)
    m[:3, :3] = r * s
    m[:3, 3] = t
    return m


def trs_of(m):
    s = float(np.linalg.norm(m[:3, 0]))
    return [float(x) for x in m[:3, 3]], [float(x) for x in m2q(ortho(m[:3, :3]))], [s, s, s]


def rotation_of(m):
    r = m[:3, :3]
    return r / np.linalg.norm(r, axis=0)


def extract_y_twist(q):
    """Extract pure +Y axial twist quaternion (canonical w >= 0)."""
    tw = np.array([0.0, float(q[1]), 0.0, float(q[3])], dtype=float)
    n = np.linalg.norm(tw)
    if n < 1e-8:
        return np.array([0.0, 0.0, 0.0, 1.0], dtype=float)
    tw /= n
    if tw[3] < 0:
        tw = -tw
    return tw


# ---------------------------------------------------------------- Rig & Skeleton Helpers

class Rig:
    def __init__(self, path: Path):
        self.doc, self.bin = read_glb(path)
        self.nodes = self.doc['nodes']
        self.index = {n.get('name'): i for i, n in enumerate(self.nodes)}
        self.parent = {c: i for i, n in enumerate(self.nodes) for c in n.get('children', [])}
        self.rest = [
            (
                np.array(n.get('translation', [0, 0, 0]), dtype=float),
                np.array(n.get('rotation', [0, 0, 0, 1]), dtype=float),
                np.array(n.get('scale', [1, 1, 1]), dtype=float),
            )
            for n in self.nodes
        ]
        self.clips = {a['name']: a for a in self.doc.get('animations', [])}

    def duration(self, clip_name):
        anim = self.clips[clip_name]
        return float(max(read_accessor(self.doc, self.bin, s['input']).max() for s in anim['samplers']))

    def pose(self, clip_name=None, t=0.0):
        trs = [[a.copy() for a in r] for r in self.rest]
        if clip_name:
            anim = self.clips[clip_name]
            for ch in anim['channels']:
                s = anim['samplers'][ch['sampler']]
                times = read_accessor(self.doc, self.bin, s['input']).ravel()
                values = read_accessor(self.doc, self.bin, s['output']).astype(float)
                if s.get('interpolation') == 'CUBICSPLINE':
                    values = values.reshape(len(times), 3, -1)[:, 1]
                k = int(np.clip(np.searchsorted(times, t) - 1, 0, len(times) - 1))
                k2 = min(k + 1, len(times) - 1)
                u = 0.0 if k2 == k else float(np.clip((t - times[k]) / (times[k2] - times[k]), 0.0, 1.0))
                path, node = ch['target']['path'], ch['target']['node']
                if path == 'rotation':
                    trs[node][1] = slerp(values[k], values[k2], u)
                elif path == 'translation':
                    trs[node][0] = values[k] * (1.0 - u) + values[k2] * u
                elif path == 'scale':
                    trs[node][2] = values[k] * (1.0 - u) + values[k2] * u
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


class OurSkeleton:
    """25-joint dual-twist skeleton directly from out/kaede.glb (already in metres)."""

    def __init__(self, rig: Rig):
        joints = rig.doc['skins'][0]['joints']
        self.node_ids = list(joints)
        self.names = [rig.nodes[j]['name'] for j in joints]
        pos = {j: k for k, j in enumerate(joints)}
        self.parent = [pos.get(rig.parent.get(j), -1) for j in joints]
        self.offset = [rig.rest[j][0].copy() for j in joints]
        self.rest_q = [rig.rest[j][1].copy() for j in joints]
        self.order = sorted(range(len(joints)), key=self.depth)
        self.at = {n: k for k, n in enumerate(self.names)}

    def depth(self, k):
        d = 0
        while self.parent[k] >= 0:
            k = self.parent[k]
            d += 1
        return d

    def world(self, local_q, hips_t=None):
        rots = [None] * len(self.names)
        poss = [None] * len(self.names)
        for k in self.order:
            p = self.parent[k]
            off = hips_t if (p < 0 and hips_t is not None) else self.offset[k]
            r = q2m(local_q[k])
            if p < 0:
                rots[k], poss[k] = r, np.array(off, dtype=float)
            else:
                rots[k] = rots[p] @ r
                poss[k] = poss[p] + rots[p] @ off
        return rots, poss

    def locals_from_world(self, world_r):
        return [
            m2q(world_r[k] if self.parent[k] < 0 else world_r[self.parent[k]].T @ world_r[k])
            for k in range(len(self.names))
        ]


# ---------------------------------------------------------------- Exact Dual-Twist Distribution

def distribute_arm_twists(skel: OurSkeleton, local):
    """Distribute upper-arm and forearm axial +Y roll across UpperArmTwist & LowerArmTwist.

    Because twist bones lie purely on +Y (with child offsets purely on +Y), splitting
    axial +Y roll across (UpperArm, UpperArmTwist) and (LowerArm, LowerArmTwist, Hand)
    is an EXACT rigid-body identity: elbow/wrist positions and hand world rotations stay
    bit-identical while shoulder pauldrons and forearm leather bracers deform smoothly
    with zero candy-wrapper pinching.
    """
    out = [q.copy() for q in local]
    ident = np.array([0.0, 0.0, 0.0, 1.0], dtype=float)
    for side in ('L', 'R'):
        ku = skel.at[f'UpperArm.{side}']
        kut = skel.at[f'UpperArmTwist.{side}']
        kl = skel.at[f'LowerArm.{side}']
        klt = skel.at[f'LowerArmTwist.{side}']
        kh = skel.at[f'Hand.{side}']

        # Collapse any existing twist first so redistribution is idempotent.
        qu_full = q_mul(out[ku], out[kut])
        q_u_delta = q_mul(q_conj(skel.rest_q[ku]), qu_full)
        q_u_tw = extract_y_twist(q_u_delta)
        q_u_half = slerp(ident, q_u_tw, 0.50)
        out[ku] = q_mul(qu_full, q_conj(q_u_half))
        out[kut] = q_u_half

        # Forearm + wrist roll -> LowerArmTwist carries 55% of wrist pronation + 45% of forearm roll.
        # Collapse LowerArmTwist into Hand first: R_l * R_lt * R_h = R_l * (R_lt * R_h)
        qh_full = q_mul(out[klt], out[kh])
        q_h_rel = q_mul(qh_full, q_conj(skel.rest_q[kh]))
        q_h_tw = extract_y_twist(q_h_rel)
        q_h_share = slerp(ident, q_h_tw, 0.55)

        q_l_delta = q_mul(q_conj(skel.rest_q[kl]), out[kl])
        q_l_tw = extract_y_twist(q_l_delta)
        q_l_share = slerp(ident, q_l_tw, 0.45)

        out[kl] = q_mul(out[kl], q_conj(q_l_share))
        out[klt] = q_mul(q_l_share, q_h_share)
        out[kh] = q_mul(q_conj(q_h_share), qh_full)
    return out


# ---------------------------------------------------------------- Retargeting + Grounding

def retarget_clip(src: Rig, clip_name: str, skel: OurSkeleton, height_ratio: float, hold_xz=False):
    """World-space delta retargeting from v3 clips.glb onto our 25-joint rig,
    aligning Hand.R directly to v3's BladeGrip world orientation so the katana sits
    squarely in Kaede's palm AND leads every slash with the exact cutting edge."""
    rest_src = src.world(src.pose())
    rest_r, rest_p = skel.world(skel.rest_q)
    hips_src = src.index['Hips']
    v3_grip_idx = src.index['BladeGrip']

    n = int(round(src.duration(clip_name) * FPS)) + 1
    frames = []
    start_hips = None

    for f in range(n):
        w = src.world(src.pose(clip_name, f / FPS))
        world_r = [r.copy() for r in rest_r]

        for s_name, t_name in V3_TO_OURS.items():
            si = src.index[s_name]
            tk = skel.at[t_name]
            world_r[tk] = rotation_of(w[si]) @ rotation_of(rest_src[si]).T @ rest_r[tk]

        # Keep twist bones at rest relative to their parent before twist distribution
        for side in ('L', 'R'):
            world_r[skel.at[f'UpperArmTwist.{side}']] = world_r[skel.at[f'UpperArm.{side}']]
            world_r[skel.at[f'LowerArmTwist.{side}']] = world_r[skel.at[f'LowerArm.{side}']]

        # Align Hand.R so our BladeGrip matches v3's exact blade world orientation!
        v3_blade_r = ortho(rotation_of(w[v3_grip_idx]))
        world_r[skel.at['Hand.R']] = ortho(v3_blade_r @ GRIP_AXES.T)

        local = skel.locals_from_world(world_r)
        local = distribute_arm_twists(skel, local)

        delta_h = (w[hips_src][:3, 3] - rest_src[hips_src][:3, 3]) * height_ratio
        hips = rest_p[skel.at['Hips']] + delta_h
        if hold_xz:
            if start_hips is None:
                start_hips = hips.copy()
            hips = np.array([start_hips[0], hips[1], start_hips[2]], dtype=float)
        frames.append((local, hips))
    return frames


def grounded(skel: OurSkeleton, frames):
    """Keep the lower ankle at its rest height every frame so boots stay planted at Y=0."""
    _, rest_p = skel.world(skel.rest_q)
    feet = (skel.at['Foot.L'], skel.at['Foot.R'])
    rest_foot = min(rest_p[k][1] for k in feet)
    out = []
    for local, hips in frames:
        _, p = skel.world(local, hips)
        low = min(p[k][1] for k in feet)
        out.append((local, hips - np.array([0.0, low - rest_foot, 0.0], dtype=float)))
    return out


# ---------------------------------------------------------------- Native 2-Bone IK (Ready / Draw / Sheathe)

def two_bone_arm(skel: OurSkeleton, local, hips_t, side: str, wrist_target, hand_world_r, pole):
    """Two-bone IK on our dual-twist arm chain, followed by exact twist redistribution."""
    out = [q.copy() for q in local]
    ku = skel.at[f'UpperArm.{side}']
    kut = skel.at[f'UpperArmTwist.{side}']
    kl = skel.at[f'LowerArm.{side}']
    klt = skel.at[f'LowerArmTwist.{side}']
    kh = skel.at[f'Hand.{side}']

    # Temporarily zero twist bones for clean analytical 2-bone solve
    ident = np.array([0.0, 0.0, 0.0, 1.0], dtype=float)
    out[ku] = q_mul(out[ku], out[kut])
    out[kut] = ident.copy()
    out[kh] = q_mul(out[klt], out[kh])
    out[klt] = ident.copy()

    rots, poss = skel.world(out, hips_t)
    a, b, c = poss[ku], poss[kl], poss[kh]
    l1 = float(np.linalg.norm(b - a))
    l2 = float(np.linalg.norm(c - b))
    to = wrist_target - a
    d = float(np.clip(np.linalg.norm(to), 0.05, l1 + l2 - 1e-4))
    n = to / np.linalg.norm(to)
    m = pole - n * np.dot(pole, n)
    m /= np.linalg.norm(m)
    cos_a = float(np.clip((l1 * l1 + d * d - l2 * l2) / (2.0 * l1 * d), -1.0, 1.0))
    elbow = a + l1 * (cos_a * n + np.sqrt(max(0.0, 1.0 - cos_a * cos_a)) * m)
    wrist = a + n * d

    upper_r = align(b - a, elbow - a) @ rots[ku]
    pu = skel.parent[ku]
    out[ku] = m2q(rots[pu].T @ upper_r)

    lower_r = upper_r @ q2m(out[kl])
    cur = lower_r @ (skel.offset[klt] + skel.offset[kh])
    lower_r = align(cur, wrist - elbow) @ lower_r
    out[kl] = m2q(upper_r.T @ lower_r)

    if hand_world_r is not None:
        out[kh] = m2q(lower_r.T @ hand_world_r)

    return distribute_arm_twists(skel, out)


def sample_existing_clip(rig: Rig, skel: OurSkeleton, clip_name: str):
    """Sample our existing Idle clip at 30 fps (exact loop)."""
    dur = rig.duration(clip_name)
    n = int(round(dur * FPS)) + 1
    hips_node = skel.node_ids[skel.at['Hips']]
    frames = []
    for f in range(n):
        t = min(dur, f / FPS)
        trs = rig.pose(clip_name, t)
        local = [trs[j][1].copy() for j in skel.node_ids]
        hips = trs[hips_node][0].copy()
        frames.append((local, hips))
    # Guarantee exact loop closure on frame 0 and -1
    frames[-1] = ([q.copy() for q in frames[0][0]], frames[0][1].copy())
    return frames


def author_ready_draw_sheathe(skel: OurSkeleton, idle_frames):
    """Author Ready (2.0 s loop), Draw (0.6 s iai draw-cut), and Sheathe (0.8 s) natively on our rig."""
    hips_k = skel.at['Hips']
    hip_r_k = skel.at['UpperLeg.R']
    sp_k = skel.at['Spine']
    sp1_k = skel.at['Spine1']

    # --- Ready: low guard built on every frame of our Idle breathing (exact loop!) ---
    ready = []
    for local, hips_t in idle_frames:
        rots, poss = skel.world(local, hips_t)
        r_h = rots[hips_k]
        # Hold katana cleanly outside her right flared hakama skirt, tip forward & down, edge leading down
        wrist = poss[hip_r_k] + r_h @ np.array([-0.14, 0.06, 0.21])
        tip = r_h @ np.array([-0.26, -0.45, 0.85])
        blade_r = frame(-tip, r_h @ np.array([0.0, 1.0, 0.0]))
        hand_r = ortho(blade_r @ GRIP_AXES.T)
        posed = two_bone_arm(skel, local, hips_t, 'R', wrist, hand_r, r_h @ np.array([-0.65, -0.45, -0.60]))
        ready.append((posed, hips_t.copy()))
    ready[-1] = ([q.copy() for q in ready[0][0]], ready[0][1].copy())

    # --- Scabbard, BladeSheath, and BladeGrip anchors in exact rest/Idle[0] frame ---
    base_local, hips_t = [q.copy() for q in idle_frames[0][0]], idle_frames[0][1].copy()
    rest_r, rest_p = skel.world(base_local, hips_t)
    hips_m = mat(rest_r[hips_k], rest_p[hips_k])

    d = MOUTH_DIR
    scab_r = frame(d, np.array([0.0, 1.0, 0.0]))
    scab_world = mat(scab_r, MOUTH - scab_r @ (SCAB_MOUTH_LOCAL * SCABBARD_SCALE), SCABBARD_SCALE)
    sheath_world = mat(scab_r, MOUTH - scab_r @ (BLADE_GUARD_LOCAL * BLADE_SCALE), BLADE_SCALE)
    grip_local = mat(GRIP_AXES, GRIP_AT - GRIP_AXES @ np.array([GRIP * BLADE_SCALE, 0.0, 0.0]), BLADE_SCALE)
    hand_at_sheath = sheath_world @ np.linalg.inv(grip_local)

    anchors = {
        'scabbard': np.linalg.inv(hips_m) @ scab_world,
        'sheath': np.linalg.inv(hips_m) @ sheath_world,
        'grip': grip_local,
    }

    hand_r_g = ortho(hand_at_sheath[:3, :3])
    wrist_g = hand_at_sheath[:3, 3]
    right_pole = np.array([-0.85, -0.55, 0.25])
    left_pole = np.array([0.75, -0.45, -0.45])
    # Left hand steadies the scabbard just behind the mouth
    left_at = MOUTH - d * 0.07 + np.array([0.030, -0.020, 0.0])

    def with_twist(local, deg):
        out = [q.copy() for q in local]
        for k, share in ((sp_k, 0.45), (sp1_k, 0.55)):
            r = q2m(out[k]) @ rot_y(deg * share)
            out[k] = m2q(r)
        return out

    def ik_right(local, wrist, hand_r):
        return two_bone_arm(skel, local, hips_t, 'R', wrist, hand_r, right_pole)

    def ik_left(local, weight):
        if weight <= 0.0:
            return local
        _, poss = skel.world(local, hips_t)
        start = poss[skel.at['Hand.L']]
        goal = start + (left_at - start) * weight
        return two_bone_arm(skel, local, hips_t, 'L', goal, None, left_pole)

    def blend(a, b, t):
        return [slerp(x, y, t) for x, y in zip(a, b)]

    # Level iai draw-cut sweep from left-hip scabbard out to front-right, edge leading
    def level(deg):
        a = np.radians(deg)
        tip = np.array([np.sin(a), 0.0, np.cos(a)])
        back = np.array([np.cos(a), 0.0, -np.sin(a)])
        return frame(-tip, back)

    sweep = [(0.0, scab_r), (0.30, level(70)), (0.62, level(10)), (1.0, level(-37))]

    def sweep_r(v):
        for (v0, r0), (v1, r1) in zip(sweep, sweep[1:]):
            if v <= v1:
                q = slerp(m2q(r0), m2q(r1), (v - v0) / (v1 - v0))
                return ortho(q2m(q) @ GRIP_AXES.T)
        return ortho(sweep[-1][1] @ GRIP_AXES.T)

    shoulder_r = skel.world(base_local, hips_t)[1][skel.at['UpperArm.R']]
    wrist_cut = shoulder_r + np.array([-0.20, -0.11, 0.40])
    wrist_out = wrist_g + d * 0.16

    # --- Draw (0.60 s) ---
    draw = []
    n_draw = int(round(0.60 * FPS)) + 1
    grip_pose = ik_left(ik_right(with_twist(base_local, 20), wrist_g, hand_r_g), 1.0)
    for f in range(n_draw):
        t = f / FPS
        if t <= DRAW_SWAP:
            u = ease(t / DRAW_SWAP)
            local = blend(base_local, grip_pose, u)
        else:
            u = ease((t - DRAW_SWAP) / 0.20)
            local = with_twist(base_local, 20.0 - 36.0 * u)
            if u < 0.35:
                v = u / 0.35
                wrist = wrist_g + (wrist_out - wrist_g) * v
                hand_r = hand_r_g
            else:
                v = (u - 0.35) / 0.65
                ctrl = (wrist_out + wrist_cut) * 0.5 + np.array([0.05, 0.05, 0.20])
                wrist = (1 - v) ** 2 * wrist_out + 2 * (1 - v) * v * ctrl + v * v * wrist_cut
                hand_r = sweep_r(v)
            local = ik_right(local, wrist, hand_r)
            local = ik_left(local, 1.0 - ease((t - DRAW_SWAP) / 0.15))
        draw.append((local, hips_t.copy()))

    # --- Sheathe (0.80 s) ---
    sheathe = []
    n_sh = int(round(0.80 * FPS)) + 1
    wrist_in = wrist_g + d * 0.24
    lead_pose = ik_left(ik_right(with_twist(base_local, 15), wrist_in, hand_r_g), 1.0)
    for f in range(n_sh):
        t = f / FPS
        if t <= 0.30:
            local = blend(ready[0][0], lead_pose, ease(t / 0.30))
        elif t <= SHEATHE_SWAP:
            u = ease((t - 0.30) / (SHEATHE_SWAP - 0.30))
            local = with_twist(base_local, 15.0 + 5.0 * u)
            local = ik_right(local, wrist_in + (wrist_g - wrist_in) * u, hand_r_g)
            local = ik_left(local, 1.0)
        else:
            u = ease((t - SHEATHE_SWAP) / (0.80 - SHEATHE_SWAP))
            local = blend(grip_pose, base_local, u)
        sheathe.append((local, hips_t.copy()))

    return ready, draw, sheathe, anchors


# ---------------------------------------------------------------- Prop Extraction + GLB Appender

def resize_image_bytes(raw_bytes: bytes, size: int, fmt: str, quality: int = 92) -> tuple[bytes, str]:
    im = Image.open(io.BytesIO(raw_bytes)).convert('RGB')
    if im.size[0] != size or im.size[1] != size:
        im = im.resize((size, size), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    if fmt == 'JPEG':
        im.save(buf, 'JPEG', quality=quality, subsampling=0)
        return buf.getvalue(), 'image/jpeg'
    im.save(buf, 'PNG', optimize=True)
    return buf.getvalue(), 'image/png'


class GLBAppender:
    """Appends bufferViews, accessors, images, textures, materials, meshes, nodes, and animations
    directly onto our clean base GLB without touching a single byte of Kaede's existing geometry."""

    def __init__(self, doc: dict, binary: bytes):
        self.doc = doc
        self.bin = bytearray(binary)

    def add_view(self, data: bytes, target=None):
        while len(self.bin) % 4:
            self.bin.append(0)
        bv = {'buffer': 0, 'byteOffset': len(self.bin), 'byteLength': len(data)}
        if target is not None:
            bv['target'] = target
        self.bin.extend(data)
        self.doc['bufferViews'].append(bv)
        return len(self.doc['bufferViews']) - 1

    def add_acc(self, array: np.ndarray, kind: str, target=None, minmax=False):
        array = np.ascontiguousarray(array)
        ctype = {np.float32: 5126, np.uint32: 5125, np.uint16: 5123, np.uint8: 5121}[array.dtype.type]
        a = {
            'bufferView': self.add_view(array.tobytes(), target),
            'componentType': ctype,
            'count': int(array.shape[0]),
            'type': kind,
        }
        if minmax:
            flat = array.reshape(array.shape[0], -1)
            a['min'] = [float(x) for x in flat.min(0)]
            a['max'] = [float(x) for x in flat.max(0)]
        self.doc['accessors'].append(a)
        return len(self.doc['accessors']) - 1

    def add_texture(self, name: str, data: bytes, mime: str):
        bv = self.add_view(data)
        self.doc['images'].append({'bufferView': bv, 'mimeType': mime, 'name': name})
        im_idx = len(self.doc['images']) - 1
        self.doc['textures'].append({'sampler': 0, 'source': im_idx})
        return len(self.doc['textures']) - 1

    def add_pbr_material(self, name: str, color_tex: int, normal_tex: int, mr_tex: int):
        mat_def = {
            'name': name,
            'doubleSided': True,
            'pbrMetallicRoughness': {
                'baseColorTexture': {'index': color_tex},
                'metallicRoughnessTexture': {'index': mr_tex},
                'metallicFactor': 1.0,
                'roughnessFactor': 1.0,
            },
            'normalTexture': {'index': normal_tex},
        }
        self.doc['materials'].append(mat_def)
        return len(self.doc['materials']) - 1

    def add_mesh(self, name: str, pos, nor, uv, tri, mat_idx: int):
        attrs = {
            'POSITION': self.add_acc(pos.astype(np.float32), 'VEC3', 34962, minmax=True),
            'NORMAL': self.add_acc(nor.astype(np.float32), 'VEC3', 34962),
            'TEXCOORD_0': self.add_acc(uv.astype(np.float32), 'VEC2', 34962),
        }
        idx = tri.astype(np.uint32).ravel()
        if idx.max() < 65536:
            idx = idx.astype(np.uint16)
        self.doc['meshes'].append({
            'name': name,
            'primitives': [{'attributes': attrs, 'indices': self.add_acc(idx, 'SCALAR', 34963), 'material': mat_idx}],
        })
        return len(self.doc['meshes']) - 1

    def add_node(self, **fields):
        self.doc['nodes'].append({k: v for k, v in fields.items() if v is not None})
        return len(self.doc['nodes']) - 1

    def add_animation(self, name: str, skel: OurSkeleton, frames):
        times = np.arange(len(frames), dtype=np.float32) / FPS
        t_acc = self.add_acc(times.reshape(-1, 1), 'SCALAR', minmax=True)
        anim = {'name': name, 'samplers': [], 'channels': []}
        for k, node_id in enumerate(skel.node_ids):
            qs = np.stack([f[0][k] for f in frames]).astype(np.float64)
            # Enforce hemisphere sign continuity for shortest-arc slerp
            for i in range(1, len(qs)):
                if np.dot(qs[i], qs[i - 1]) < 0:
                    qs[i] = -qs[i]
            anim['samplers'].append({
                'input': t_acc,
                'output': self.add_acc(qs.astype(np.float32), 'VEC4'),
                'interpolation': 'LINEAR',
            })
            anim['channels'].append({
                'sampler': len(anim['samplers']) - 1,
                'target': {'node': node_id, 'path': 'rotation'},
            })
        hips = np.stack([f[1] for f in frames]).astype(np.float32)
        anim['samplers'].append({
            'input': t_acc,
            'output': self.add_acc(hips, 'VEC3'),
            'interpolation': 'LINEAR',
        })
        anim['channels'].append({
            'sampler': len(anim['samplers']) - 1,
            'target': {'node': skel.node_ids[skel.at['Hips']], 'path': 'translation'},
        })
        self.doc['animations'].append(anim)

    def save(self, path: Path):
        while len(self.bin) % 4:
            self.bin.append(0)
        self.doc['buffers'][0]['byteLength'] = len(self.bin)
        jbytes = json.dumps(self.doc, separators=(',', ':')).encode('utf-8')
        while len(jbytes) % 4:
            jbytes += b' '
        total = 12 + 8 + len(jbytes) + 8 + len(self.bin)
        out = bytearray()
        out.extend(struct.pack('<III', 0x46546C67, 2, total))
        out.extend(struct.pack('<II', len(jbytes), 0x4E4F534A))
        out.extend(jbytes)
        out.extend(struct.pack('<II', len(self.bin), 0x004E4942))
        out.extend(self.bin)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(out)


def extract_prop_pbr(glb_path: Path, prefix: str, app: GLBAppender):
    doc, binary = read_glb(glb_path)
    mat0 = doc['materials'][0]
    pbr = mat0['pbrMetallicRoughness']
    raw_c, _ = read_image_bytes(doc, binary, pbr['baseColorTexture']['index'])
    raw_n, _ = read_image_bytes(doc, binary, mat0['normalTexture']['index'])
    raw_mr, _ = read_image_bytes(doc, binary, pbr['metallicRoughnessTexture']['index'])

    c_bytes, c_mime = resize_image_bytes(raw_c, 1024, 'JPEG', quality=94)
    n_bytes, n_mime = resize_image_bytes(raw_n, 1024, 'PNG')
    mr_bytes, mr_mime = resize_image_bytes(raw_mr, 512, 'PNG')

    tc = app.add_texture(f'{prefix}_color', c_bytes, c_mime)
    tn = app.add_texture(f'{prefix}_normal', n_bytes, n_mime)
    tmr = app.add_texture(f'{prefix}_orm', mr_bytes, mr_mime)
    return app.add_pbr_material(f'{prefix}_PBR', tc, tn, tmr)


def load_clips_mesh(doc, binary, mesh_name: str):
    m = next(m for m in doc['meshes'] if m.get('name') == mesh_name)
    pr = m['primitives'][0]
    pos = read_accessor(doc, binary, pr['attributes']['POSITION']).astype(np.float32)
    nor = read_accessor(doc, binary, pr['attributes']['NORMAL']).astype(np.float32)
    uv = read_accessor(doc, binary, pr['attributes']['TEXCOORD_0']).astype(np.float32)
    tri = read_accessor(doc, binary, pr['indices']).reshape(-1, 3).astype(np.uint32)
    return pos, nor, uv, tri


def main():
    base_rig = Rig(BASE_GLB)
    skel = OurSkeleton(base_rig)
    v3_rig = Rig(V3_CLIPS)

    _, our_rest_p = skel.world(skel.rest_q)
    v3_rest = v3_rig.world(v3_rig.pose())
    height_ratio = our_rest_p[skel.at['Hips']][1] / v3_rest[v3_rig.index['Hips']][1, 3]
    print(f'Hips height ratio: ours={our_rest_p[skel.at["Hips"]][1]:.3f}m / v3={v3_rest[v3_rig.index["Hips"]][1,3]:.3f}m = {height_ratio:.4f}')

    # 1. Sample our existing clean Idle loop and author Ready, Draw, Sheathe natively with 2-bone IK
    idle_frames = sample_existing_clip(base_rig, skel, 'Idle')
    ready_frames, draw_frames, sheathe_frames, anchors = author_ready_draw_sheathe(skel, idle_frames)

    # 2. Retarget Attack1 (Slash), Attack2 (Charged_Slash), Spell (Weapon_Combo_2) with exact blade alignment + dual twist
    new_clips = {
        'Ready': ready_frames,
        'Draw': draw_frames,
        'Sheathe': sheathe_frames,
        'Attack1': grounded(skel, retarget_clip(v3_rig, 'Slash', skel, height_ratio, hold_xz=False)),
        'Attack2': grounded(skel, retarget_clip(v3_rig, 'Charged_Slash', skel, height_ratio, hold_xz=False)),
        'Spell': grounded(skel, retarget_clip(v3_rig, 'Weapon_Combo_2', skel, height_ratio, hold_xz=True)),
    }

    # Diagnostic ankle grounding report
    rest_foot = min(our_rest_p[skel.at['Foot.L']][1], our_rest_p[skel.at['Foot.R']][1])
    for name, frames in new_clips.items():
        lows = []
        for local, hips in frames:
            _, p = skel.world(local, hips)
            lows.append(min(p[skel.at['Foot.L']][1], p[skel.at['Foot.R']][1]))
        print(f'  {name:10s} {len(frames)/FPS:4.2f}s ({len(frames):3d}f)  ankle delta [{min(lows)-rest_foot:+.4f}, {max(lows)-rest_foot:+.4f}] m')

    # 3. Append PBR props & new clips cleanly onto base_rig
    app = GLBAppender(base_rig.doc, base_rig.bin)

    blade_mat = extract_prop_pbr(V3_BLADE, 'Blade', app)
    scab_mat = extract_prop_pbr(V3_SCAB, 'Scabbard', app)

    bs_pos, bs_nor, bs_uv, bs_tri = load_clips_mesh(v3_rig.doc, v3_rig.bin, 'BladeSteel')
    bh_pos, bh_nor, bh_uv, bh_tri = load_clips_mesh(v3_rig.doc, v3_rig.bin, 'BladeHilt')
    sc_pos, sc_nor, sc_uv, sc_tri = load_clips_mesh(v3_rig.doc, v3_rig.bin, 'Scabbard')

    steel_node = app.add_node(name='BladeSteel', mesh=app.add_mesh('BladeSteel', bs_pos, bs_nor, bs_uv, bs_tri, blade_mat))
    hilt_node = app.add_node(name='BladeHilt', mesh=app.add_mesh('BladeHilt', bh_pos, bh_nor, bh_uv, bh_tri, blade_mat))
    blade_node = app.add_node(name='Blade', children=[steel_node, hilt_node], extras={'prop': 'blade'})

    t, q, s = trs_of(anchors['sheath'])
    sheath_node = app.add_node(name='BladeSheath', translation=t, rotation=q, scale=s, children=[blade_node])
    t, q, s = trs_of(anchors['grip'])
    grip_node = app.add_node(name='BladeGrip', translation=t, rotation=q, scale=s)
    t, q, s = trs_of(anchors['scabbard'])
    scab_node = app.add_node(
        name='Scabbard',
        mesh=app.add_mesh('Scabbard', sc_pos, sc_nor, sc_uv, sc_tri, scab_mat),
        translation=t,
        rotation=q,
        scale=s,
        extras={'prop': 'scabbard'},
    )

    hips_node_id = skel.node_ids[skel.at['Hips']]
    hand_r_node_id = skel.node_ids[skel.at['Hand.R']]
    app.doc['nodes'][hips_node_id].setdefault('children', []).extend([scab_node, sheath_node])
    app.doc['nodes'][hand_r_node_id].setdefault('children', []).append(grip_node)

    for name, frames in new_clips.items():
        app.add_animation(name, skel, frames)

    app.save(OUT_GLB)
    print(f'\nWrote {OUT_GLB} ({OUT_GLB.stat().st_size / (1024*1024):.2f} MB) with clips: {[a["name"] for a in app.doc["animations"]]}')


if __name__ == '__main__':
    main()
