#!/usr/bin/env python3
"""Reanimates all 7 non-Kaede Riftward heroes (Brann, Orrin, Juno, Hilde, Lysa, Ilyra, Aurel)
with 100% unique, full-proportion CC0 (Quaternius UAL1/UAL2) + cleaned in-place optical mocap
Idle, Attack1, Attack2, and Cast animations — $0 cost!

Reads originals from `work/v2_backups/<hero>-v2.glb`, preserves 100% bit-identical 40k geometry,
UVs, skin weights, and WebP PBR textures, garbage-collects dead old animation buffers, and
writes crisp, grounded, in-place 30fps clips to `public/models/<hero>-v2.glb`.
"""
import json
import struct
from pathlib import Path

import numpy as np

ROOT = Path('/root/.t3/projects/openjam')
BACKUPS = ROOT / 'work' / 'v2_backups'
OUT_DIR = ROOT / 'public' / 'models'
UAL1_PATH = ROOT / 'work' / 'ual' / 'AnimationLibrary_Godot_Standard.gltf'
UAL2_PATH = ROOT / 'work' / 'ual' / 'UAL2_Standard.glb'

FPS = 30

COMP = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NCOMP = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}

UAL1_MAP = {
    'DEF-hips': 'Hips',
    'DEF-spine.001': 'Spine',
    'DEF-spine.002': 'Spine1',
    'DEF-spine.003': 'Spine2',
    'DEF-neck': 'Neck',
    'DEF-head': 'Head',
    'DEF-shoulder.L': 'LeftShoulder',
    'DEF-upper_arm.L': 'LeftArm',
    'DEF-forearm.L': 'LeftForeArm',
    'DEF-hand.L': 'LeftHand',
    'DEF-shoulder.R': 'RightShoulder',
    'DEF-upper_arm.R': 'RightArm',
    'DEF-forearm.R': 'RightForeArm',
    'DEF-hand.R': 'RightHand',
    'DEF-thigh.L': 'LeftUpLeg',
    'DEF-shin.L': 'LeftLeg',
    'DEF-foot.L': 'LeftFoot',
    'DEF-toe.L': 'LeftToeBase',
    'DEF-thigh.R': 'RightUpLeg',
    'DEF-shin.R': 'RightLeg',
    'DEF-foot.R': 'RightFoot',
    'DEF-toe.R': 'RightToeBase',
}

UAL2_MAP = {
    'pelvis': 'Hips',
    'spine_01': 'Spine',
    'spine_02': 'Spine1',
    'spine_03': 'Spine2',
    'neck_01': 'Neck',
    'Head': 'Head',
    'clavicle_l': 'LeftShoulder',
    'upperarm_l': 'LeftArm',
    'lowerarm_l': 'LeftForeArm',
    'hand_l': 'LeftHand',
    'clavicle_r': 'RightShoulder',
    'upperarm_r': 'RightArm',
    'lowerarm_r': 'RightForeArm',
    'hand_r': 'RightHand',
    'thigh_l': 'LeftUpLeg',
    'calf_l': 'LeftLeg',
    'foot_l': 'LeftFoot',
    'ball_l': 'LeftToeBase',
    'thigh_r': 'RightUpLeg',
    'calf_r': 'RightLeg',
    'foot_r': 'RightFoot',
    'ball_r': 'RightToeBase',
}

MIXAMO_BONES = [
    'Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head',
    'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
    'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
    'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase',
    'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase',
]


def swap_lr(name: str) -> str:
    if name.startswith('Left'):
        return 'Right' + name[4:]
    if name.startswith('Right'):
        return 'Left' + name[5:]
    return name


# ---------------------------------------------------------------- IO & Math

def read_gltf_or_glb(path: Path):
    if path.suffix == '.gltf':
        doc = json.loads(path.read_text(encoding='utf-8'))
        return doc, (path.parent / doc['buffers'][0]['uri']).read_bytes()
    data = path.read_bytes()
    n = struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:20 + n].decode('utf-8'))
    start = 20 + n + 8
    blen = struct.unpack_from('<I', data, start - 8)[0]
    return doc, data[start:start + blen]


def read_acc(doc, binary, index):
    a = doc['accessors'][index]
    v = doc['bufferViews'][a['bufferView']]
    off = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    dt = np.dtype(COMP[a['componentType']])
    k = NCOMP[a['type']]
    stride = v.get('byteStride')
    if stride and stride != dt.itemsize * k:
        raw = np.frombuffer(binary, np.uint8, count=stride * a['count'], offset=off).reshape(a['count'], stride)
        out = raw[:, :dt.itemsize * k].copy().view(dt).reshape(a['count'], k)
    else:
        out = np.frombuffer(binary, dt, count=a['count'] * k, offset=off).reshape(a['count'], k).copy()
    if a.get('normalized') and dt.kind in 'iu':
        out = out.astype(np.float64) / np.iinfo(dt).max
    return out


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


def slerp(a, b, t):
    d = float(np.dot(a, b))
    if d < 0:
        b, d = -b, -d
    if d > 0.9995:
        r = a + t * (b - a)
        return r / np.linalg.norm(r)
    th = np.arccos(np.clip(d, -1.0, 1.0))
    return (np.sin((1.0 - t) * th) * a + np.sin(t * th) * b) / np.sin(th)


def slerp_m(m0, m1, t):
    return q2m(slerp(m2q(m0), m2q(m1), t))


def ortho(m):
    u, _, vt = np.linalg.svd(m)
    r = u @ vt
    return r if np.linalg.det(r) > 0 else u @ np.diag([1.0, 1.0, -1.0]) @ vt


def rotation_of(m):
    r = m[:3, :3]
    return r / np.linalg.norm(r, axis=0)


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


def ease(t):
    t = min(1.0, max(0.0, float(t)))
    return t * t * (3.0 - 2.0 * t)


MIRROR_X = np.diag([-1.0, 1.0, 1.0])


def mirror_rot_x(R):
    """Reflect a 3D world rotation matrix across the YZ plane (X -> -X) while preserving det=+1."""
    return ortho(MIRROR_X @ R @ MIRROR_X)


# ---------------------------------------------------------------- Source Rig

class SourceRig:
    def __init__(self, path: Path):
        self.path = path
        self.doc, self.bin = read_gltf_or_glb(path)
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
        self._cache = {}
        self.rest_world = self.world(self.pose())

    def duration(self, clip_name):
        anim = self.clips[clip_name]
        return float(max(read_acc(self.doc, self.bin, s['input']).max() for s in anim['samplers']))

    def _get_anim(self, clip_name):
        if clip_name not in self._cache:
            anim = self.clips[clip_name]
            entries = []
            for ch in anim['channels']:
                s = anim['samplers'][ch['sampler']]
                times = read_acc(self.doc, self.bin, s['input']).ravel()
                values = read_acc(self.doc, self.bin, s['output']).astype(float)
                if s.get('interpolation') == 'CUBICSPLINE':
                    values = values.reshape(len(times), 3, -1)[:, 1]
                entries.append((ch['target']['node'], ch['target']['path'], times, values))
            self._cache[clip_name] = entries
        return self._cache[clip_name]

    def pose(self, clip_name=None, t=0.0):
        trs = [[a.copy() for a in r] for r in self.rest]
        if clip_name:
            for node, path, times, values in self._get_anim(clip_name):
                k = int(np.clip(np.searchsorted(times, t) - 1, 0, len(times) - 1))
                k2 = min(k + 1, len(times) - 1)
                u = 0.0 if k2 == k else float(np.clip((t - times[k]) / (times[k2] - times[k]), 0.0, 1.0))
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


# ---------------------------------------------------------------- Target V2 Meshy Skeleton

class V2HeroSkeleton:
    def __init__(self, doc, binary):
        self.doc = doc
        self.bin = binary
        self.nodes = doc['nodes']
        self.node_parent = {c: i for i, n in enumerate(self.nodes) for c in n.get('children', [])}

        joints = doc['skins'][0]['joints']
        self.node_ids = list(joints)
        self.names = [self.nodes[j]['name'].replace('mixamorig:', '') for j in joints]
        self.at = {n: k for k, n in enumerate(self.names)}
        pos_map = {j: k for k, j in enumerate(joints)}
        self.parent = [pos_map.get(self.node_parent.get(j), -1) for j in joints]
        self.order = sorted(range(len(joints)), key=self.depth)

        hips_node = self.node_ids[self.at['Hips']]
        arm_node = self.node_parent.get(hips_node, -1)
        if arm_node >= 0:
            an = self.nodes[arm_node]
            self.arm_r = q2m(np.array(an.get('rotation', [0, 0, 0, 1]), dtype=float))
            self.arm_t = np.array(an.get('translation', [0, 0, 0]), dtype=float)
            self.arm_s = np.array(an.get('scale', [1, 1, 1]), dtype=float)
        else:
            self.arm_r = np.eye(3)
            self.arm_t = np.zeros(3)
            self.arm_s = np.ones(3)

        self.rest_t = [np.array(self.nodes[j].get('translation', [0, 0, 0]), dtype=float) for j in joints]
        self.rest_q = [np.array(self.nodes[j].get('rotation', [0, 0, 0, 1]), dtype=float) for j in joints]
        self.rest_r, self.rest_p = self.world(self.rest_q, self.rest_t[self.at['Hips']])

        # Analytical T-pose for zero-offset UAL1 / UAL2 retargeting
        self.tpose_r = [r.copy() for r in self.rest_r]
        for side, target_dir in (('Left', np.array([1.0, 0.0, 0.0])), ('Right', np.array([-1.0, 0.0, 0.0]))):
            for part in ('Arm', 'ForeArm', 'Hand'):
                k = self.at[f'{side}{part}']
                dR = align(self.rest_r[k][:, 1], target_dir)
                self.tpose_r[k] = ortho(dR @ self.rest_r[k])
        for side in ('Left', 'Right'):
            for part in ('UpLeg', 'Leg'):
                k = self.at[f'{side}{part}']
                dR = slerp_m(np.eye(3), align(self.rest_r[k][:, 1], np.array([0.0, -1.0, 0.0])), 0.65)
                self.tpose_r[k] = ortho(dR @ self.rest_r[k])

    def depth(self, k):
        d = 0
        while self.parent[k] >= 0:
            k = self.parent[k]
            d += 1
        return d

    def world(self, local_q, hips_local_t):
        rots = [None] * len(self.names)
        poss = [None] * len(self.names)
        for k in self.order:
            p = self.parent[k]
            r = q2m(local_q[k])
            if p < 0:
                rots[k] = self.arm_r @ r
                poss[k] = self.arm_t + self.arm_r @ (hips_local_t * self.arm_s)
            else:
                rots[k] = rots[p] @ r
                poss[k] = poss[p] + rots[p] @ self.rest_t[k]
        return rots, poss

    def locals_from_world(self, world_r, hips_world_p):
        qs = []
        for k in range(len(self.names)):
            p = self.parent[k]
            if p < 0:
                qs.append(m2q(self.arm_r.T @ world_r[k]))
            else:
                qs.append(m2q(world_r[p].T @ world_r[k]))
        hips_local_t = (self.arm_r.T @ (hips_world_p - self.arm_t)) / self.arm_s
        return qs, hips_local_t


# ---------------------------------------------------------------- Retargeting Helpers

def grounded(skel: V2HeroSkeleton, frames):
    feet = (skel.at['LeftFoot'], skel.at['RightFoot'])
    rest_foot = min(skel.rest_p[k][1] for k in feet)
    out = []
    for qs, hips_local_t in frames:
        _, p = skel.world(qs, hips_local_t)
        low = min(p[k][1] for k in feet)
        hips_world = p[skel.at['Hips']] - np.array([0.0, low - rest_foot, 0.0], dtype=float)
        new_hips_local = (skel.arm_r.T @ (hips_world - skel.arm_t)) / skel.arm_s
        out.append((qs, new_hips_local))
    return out


def retarget_ual(
    src: SourceRig,
    clip_name: str,
    bone_map: dict,
    skel: V2HeroSkeleton,
    *,
    src_hips_name: str,
    hold_xz: bool = True,
    mirror: bool = False,
    speed: float = 1.0,
    t_start: float = 0.0,
    t_end: float = None,
    loop: bool = False,
):
    rest_src = src.rest_world
    hips_src_idx = src.index[src_hips_name]
    height_ratio = skel.rest_p[skel.at['Hips']][1] / max(rest_src[hips_src_idx][1, 3], 0.1)

    dur_full = src.duration(clip_name)
    t0 = max(0.0, t_start)
    t1 = dur_full if t_end is None else min(dur_full, t_end)
    out_dur = max(0.2, (t1 - t0) / speed)
    n = max(4, int(round(out_dur * FPS)) + 1)

    frames = []
    start_hips_w = None
    hips_k = skel.at['Hips']
    mapped_targets = set(bone_map.values())

    for f in range(n):
        t = t0 + (t1 - t0) * (f / (n - 1))
        w = src.world(src.pose(clip_name, t))
        world_r = [r.copy() for r in skel.tpose_r]
        for s_name, t_name in bone_map.items():
            si = src.index[s_name]
            dR = rotation_of(w[si]) @ rotation_of(rest_src[si]).T
            if mirror:
                dR = mirror_rot_x(dR)
                t_name_out = swap_lr(t_name)
            else:
                t_name_out = t_name
            tk = skel.at[t_name_out]
            world_r[tk] = ortho(dR @ skel.tpose_r[tk])

        delta_h = (w[hips_src_idx][:3, 3] - rest_src[hips_src_idx][:3, 3]) * height_ratio
        if mirror:
            delta_h[0] = -delta_h[0]
        hips_w = skel.rest_p[hips_k] + delta_h
        if hold_xz:
            if start_hips_w is None:
                start_hips_w = hips_w.copy()
            hips_w = np.array([start_hips_w[0], hips_w[1], start_hips_w[2]], dtype=float)

        qs, hips_local_t = skel.locals_from_world(world_r, hips_w)
        for k, nm in enumerate(skel.names):
            if nm not in mapped_targets:
                qs[k] = skel.rest_q[k].copy()
        frames.append((qs, hips_local_t))

    frames = grounded(skel, frames)
    if loop:
        frames[-1] = ([q.copy() for q in frames[0][0]], frames[0][1].copy())
    return frames


def retarget_meshy(
    src_meshy: SourceRig,
    clip_name: str,
    skel: V2HeroSkeleton,
    *,
    hold_xz: bool = True,
    mirror: bool = False,
    speed: float = 1.0,
    t_start: float = 0.0,
    t_end: float = None,
):
    """Cross-retarget any full-proportion A-pose Meshy mocap clip cleanly onto any v2 hero,
    held strictly in-place, optional left-right mirror, grounded to Y=0."""
    rest_src = src_meshy.rest_world
    hips_src_idx = src_meshy.index['mixamorig:Hips']
    height_ratio = skel.rest_p[skel.at['Hips']][1] / max(rest_src[hips_src_idx][1, 3], 0.1)

    dur_full = src_meshy.duration(clip_name)
    t0 = max(0.0, t_start)
    t1 = dur_full if t_end is None else min(dur_full, t_end)
    out_dur = max(0.25, (t1 - t0) / speed)
    n = max(4, int(round(out_dur * FPS)) + 1)

    frames = []
    start_hips_w = None
    hips_k = skel.at['Hips']
    mapped = set(MIXAMO_BONES)

    for f in range(n):
        t = t0 + (t1 - t0) * (f / (n - 1))
        w = src_meshy.world(src_meshy.pose(clip_name, t))
        world_r = [r.copy() for r in skel.rest_r]
        for nm in MIXAMO_BONES:
            si = src_meshy.index['mixamorig:' + nm]
            dR = rotation_of(w[si]) @ rotation_of(rest_src[si]).T
            if mirror:
                dR = mirror_rot_x(dR)
                t_nm = swap_lr(nm)
            else:
                t_nm = nm
            tk = skel.at[t_nm]
            world_r[tk] = ortho(dR @ skel.rest_r[tk])

        delta_h = (w[hips_src_idx][:3, 3] - rest_src[hips_src_idx][:3, 3]) * height_ratio
        if mirror:
            delta_h[0] = -delta_h[0]
        hips_w = skel.rest_p[hips_k] + delta_h
        if hold_xz:
            if start_hips_w is None:
                start_hips_w = hips_w.copy()
            hips_w = np.array([start_hips_w[0], hips_w[1], start_hips_w[2]], dtype=float)

        qs, hips_local_t = skel.locals_from_world(world_r, hips_w)
        for k, nm in enumerate(skel.names):
            if nm not in mapped:
                qs[k] = skel.rest_q[k].copy()
        frames.append((qs, hips_local_t))

    return grounded(skel, frames)


def blend_frame(fa, fb, u):
    return [slerp(a, b, u) for a, b in zip(fa[0], fb[0])], fa[1] * (1.0 - u) + fb[1] * u


def concat_smooth(skel: V2HeroSkeleton, segments: list, cross_frames: int = 4):
    """Concatenate multiple animation frame lists with smooth quaternion crossfades."""
    out = list(segments[0])
    for seg in segments[1:]:
        cf = min(cross_frames, len(out), len(seg))
        if cf > 0:
            tail = out[-cf:]
            head = seg[:cf]
            blended = [blend_frame(tail[i], head[i], ease((i + 1) / (cf + 1))) for i in range(cf)]
            out = out[:-cf] + blended + list(seg[cf:])
        else:
            out.extend(seg)
    return grounded(skel, out)


def pad_with_idle(skel: V2HeroSkeleton, core_frames, idle_frame, lead_sec: float = 0.0, tail_sec: float = 0.0):
    out = []
    n_lead = int(round(lead_sec * FPS))
    for i in range(n_lead):
        out.append(blend_frame(idle_frame, core_frames[0], ease(i / n_lead)))
    out.extend(core_frames)
    n_tail = int(round(tail_sec * FPS))
    for i in range(1, n_tail + 1):
        out.append(blend_frame(core_frames[-1], idle_frame, ease(i / n_tail)))
    return grounded(skel, out)


def rot_axis(axis, deg: float):
    """Rodrigues 3x3 rotation matrix around `axis` by `deg` degrees."""
    a = np.asarray(axis, dtype=float)
    n = np.linalg.norm(a)
    if n < 1e-9 or abs(deg) < 1e-7:
        return np.eye(3)
    a = a / n
    th = np.radians(deg)
    c, s = np.cos(th), np.sin(th)
    k = np.array([[0.0, -a[2], a[1]], [a[2], 0.0, -a[0]], [-a[1], a[0], 0.0]], dtype=float)
    return np.eye(3) + s * k + (1.0 - c) * (k @ k)


def _unit(v):
    v = np.asarray(v, dtype=float)
    n = np.linalg.norm(v)
    return v / n if n > 1e-9 else np.array([0.0, -1.0, 0.0], dtype=float)


def solve_arm_chain(
    skel: V2HeroSkeleton,
    side: str,
    upper_dir,
    fore_dir,
    hand_dir=None,
    *,
    shoulder_lift_deg: float = 0.0,
    arm_roll_deg: float = 0.0,
    fore_roll_deg: float = 0.0,
):
    """Anatomically twist-clean world-space rotations for Shoulder -> Arm -> ForeArm -> Hand.

    Propagates child orientations through the skeleton's own rest-pose relative matrices so elbows
    and wrists bend cleanly without corkscrewing.
    """
    sh_k = skel.at[f'{side}Shoulder']
    ar_k = skel.at[f'{side}Arm']
    fa_k = skel.at[f'{side}ForeArm']
    ha_k = skel.at[f'{side}Hand']

    sign = 1.0 if side == 'Left' else -1.0
    # Collarbone lift around forward (+Z) axis lifts the shoulder cap upward when arm raises high
    sh_R = ortho(rot_axis([0.0, 0.0, sign], shoulder_lift_deg) @ skel.rest_r[sh_k])

    # Upper arm: align rest bone-Y to desired upper_dir, then apply controlled axial roll
    u_dir = _unit(upper_dir)
    dR_arm = align(skel.rest_r[ar_k][:, 1], u_dir)
    arm_R = ortho(rot_axis(u_dir, arm_roll_deg) @ dR_arm @ skel.rest_r[ar_k])

    # Forearm: carry rest local alignment from arm, swing bone-Y to fore_dir, then apply axial roll
    rel_fa = skel.rest_r[ar_k].T @ skel.rest_r[fa_k]
    fa_base = arm_R @ rel_fa
    f_dir = _unit(fore_dir)
    dR_fa = align(fa_base[:, 1], f_dir)
    fa_R = ortho(rot_axis(f_dir, fore_roll_deg) @ dR_fa @ fa_base)

    # Hand: carry rest local alignment from forearm, optionally swing to hand_dir
    rel_ha = skel.rest_r[fa_k].T @ skel.rest_r[ha_k]
    ha_base = fa_R @ rel_ha
    if hand_dir is not None:
        h_dir = _unit(hand_dir)
        ha_R = ortho(align(ha_base[:, 1], h_dir) @ ha_base)
    else:
        ha_R = ortho(ha_base)

    return {
        f'{side}Shoulder': sh_R,
        f'{side}Arm': arm_R,
        f'{side}ForeArm': fa_R,
        f'{side}Hand': ha_R,
    }


def _sample_loop_frame(frames, frac: float):
    """Sample a frame list smoothly at normalized time `frac` in [0, 1]."""
    if len(frames) == 1:
        return frames[0]
    pos = (frac % 1.0) * (len(frames) - 1)
    i0 = int(np.floor(pos))
    i1 = min(i0 + 1, len(frames) - 1)
    return blend_frame(frames[i0], frames[i1], pos - i0)


def apply_pose_overlay(
    skel: V2HeroSkeleton,
    base_frames,
    key_specs: list,
    *,
    dur_sec: float = None,
    upright: float = 0.0,
    loop: bool = False,
):
    """Layer smooth world-space spine/head/arm choreography on top of a living mocap base clip.

    Each entry in `key_specs` is `(t_frac, spec_dict)` sorted by `t_frac` in [0.0, 1.0].
    Supported keys in `spec_dict`:
      - torso_yaw, torso_pitch, torso_roll (degrees, distributed smoothly across Spine/Spine1/Spine2)
      - head_yaw, head_pitch, head_roll (degrees, world-space delta on Neck/Head)
      - left_arm / right_arm: dict(upper, fore, hand=None, sh_lift=0, arm_roll=0, fore_roll=0, blend=1.0)
      - right_arm_delta: dict(axis=[1,0,0], deg=0.0)  (additive world kick on top of mocap right arm!)
    """
    n = len(base_frames) if dur_sec is None else max(4, int(round(dur_sec * FPS)) + 1)
    hips_k = skel.at['Hips']
    spine_chain = [('Spine', 0.25), ('Spine1', 0.35), ('Spine2', 0.40)]
    spine_ks = [skel.at[nm] for nm, _ in spine_chain]
    head_chain = [('Neck', 0.35), ('Head', 0.65)]

    def interp_scalar(k0, k1, u, key, default=0.0):
        return float(k0.get(key, default)) * (1.0 - u) + float(k1.get(key, default)) * u

    def interp_arm_spec(s0, s1, u):
        if s0 is None and s1 is None:
            return None
        if s0 is None:
            s0 = s1
        if s1 is None:
            s1 = s0
        upper = _unit(_unit(s0['upper']) * (1.0 - u) + _unit(s1['upper']) * u)
        fore = _unit(_unit(s0['fore']) * (1.0 - u) + _unit(s1['fore']) * u)
        h0, h1 = s0.get('hand'), s1.get('hand')
        hand = None
        if h0 is not None or h1 is not None:
            ha = _unit(h0 if h0 is not None else s0['fore'])
            hb = _unit(h1 if h1 is not None else s1['fore'])
            hand = _unit(ha * (1.0 - u) + hb * u)
        return {
            'upper': upper,
            'fore': fore,
            'hand': hand,
            'sh_lift': interp_scalar(s0, s1, u, 'sh_lift', 0.0),
            'arm_roll': interp_scalar(s0, s1, u, 'arm_roll', 0.0),
            'fore_roll': interp_scalar(s0, s1, u, 'fore_roll', 0.0),
            'blend': interp_scalar(s0, s1, u, 'blend', 1.0),
        }

    # Pre-solve world arm rotations at each keyframe so SLERP arcs stay smooth even across 180 deg sweeps
    solved_keys = []
    for tf, sp in key_specs:
        entry = dict(sp)
        for side_key, side_name in (('left_arm', 'Left'), ('right_arm', 'Right')):
            if side_key in sp and sp[side_key] is not None:
                a = sp[side_key]
                entry[side_key + '_R'] = solve_arm_chain(
                    skel,
                    side_name,
                    a['upper'],
                    a['fore'],
                    a.get('hand'),
                    shoulder_lift_deg=a.get('sh_lift', 0.0),
                    arm_roll_deg=a.get('arm_roll', 0.0),
                    fore_roll_deg=a.get('fore_roll', 0.0),
                )
        solved_keys.append((tf, entry))

    out = []
    for f in range(n):
        tf = f / (n - 1)
        qs, hips_local_t = _sample_loop_frame(base_frames, tf) if dur_sec is not None else base_frames[f]
        world_r, world_p = skel.world(qs, hips_local_t)
        world_r = [r.copy() for r in world_r]

        # Locate bracketing keyframes
        k0, k1, u = solved_keys[0][1], solved_keys[0][1], 0.0
        for idx in range(len(solved_keys) - 1):
            t_a, s_a = solved_keys[idx]
            t_b, s_b = solved_keys[idx + 1]
            if tf <= t_b or idx == len(solved_keys) - 2:
                k0, k1 = s_a, s_b
                u = ease(0.0 if t_b <= t_a else (tf - t_a) / (t_b - t_a))
                break

        # 1. Optional upright posture stabilization (removes slouch/crouch while keeping organic breath)
        if upright > 0.0:
            for nm in ('Spine', 'Spine1', 'Spine2', 'Neck', 'Head'):
                bk = skel.at[nm]
                world_r[bk] = slerp_m(world_r[bk], skel.rest_r[bk], upright)

        # 2. Smooth torso yaw/pitch/roll distributed along spine
        tyaw = interp_scalar(k0, k1, u, 'torso_yaw', 0.0)
        tpitch = interp_scalar(k0, k1, u, 'torso_pitch', 0.0)
        troll = interp_scalar(k0, k1, u, 'torso_roll', 0.0)
        cum_R = np.eye(3)
        for nm, frac_w in spine_chain:
            bk = skel.at[nm]
            step_R = rot_axis([0, 1, 0], tyaw * frac_w) @ rot_axis([1, 0, 0], tpitch * frac_w) @ rot_axis([0, 0, 1], troll * frac_w)
            cum_R = ortho(step_R @ cum_R)
            world_r[bk] = ortho(cum_R @ world_r[bk])
        # Propagate torso twist cleanly into Neck, Head, and both arm chains before arm overrides
        for nm in ('Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
                   'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'):
            bk = skel.at[nm]
            world_r[bk] = ortho(cum_R @ world_r[bk])

        # 3. Head poise (can counter-rotate torso yaw so hero keeps eyes locked on target!)
        hyaw = interp_scalar(k0, k1, u, 'head_yaw', 0.0)
        hpitch = interp_scalar(k0, k1, u, 'head_pitch', 0.0)
        hroll = interp_scalar(k0, k1, u, 'head_roll', 0.0)
        h_cum = np.eye(3)
        for nm, frac_w in head_chain:
            bk = skel.at[nm]
            step_R = rot_axis([0, 1, 0], hyaw * frac_w) @ rot_axis([1, 0, 0], hpitch * frac_w) @ rot_axis([0, 0, 1], hroll * frac_w)
            h_cum = ortho(step_R @ h_cum)
            world_r[bk] = ortho(h_cum @ world_r[bk])

        # 4. Arm overrides (SLERP pre-solved world rotations + inherit torso twist cleanly!)
        for side_key, side_name in (('left_arm', 'Left'), ('right_arm', 'Right')):
            rk = side_key + '_R'
            if rk in k0 or rk in k1:
                r0 = k0.get(rk) or k1.get(rk)
                r1 = k1.get(rk) or k0.get(rk)
                b0 = k0.get(side_key, {}).get('blend', 1.0) if k0.get(side_key) else 0.0
                b1 = k1.get(side_key, {}).get('blend', 1.0) if k1.get(side_key) else 0.0
                bw = b0 * (1.0 - u) + b1 * u
                # Follow torso rotation subtly (45%) so arm moves organically with chest without losing target aim!
                chest_follow = slerp_m(np.eye(3), cum_R, 0.35)
                for bnm in (f'{side_name}Shoulder', f'{side_name}Arm', f'{side_name}ForeArm', f'{side_name}Hand'):
                    bk = skel.at[bnm]
                    target_R = ortho(chest_follow @ slerp_m(r0[bnm], r1[bnm], u))
                    world_r[bk] = slerp_m(world_r[bk], target_R, bw)

        # 5. Additive world kick on top of mocap right arm (great for crisp gun recoil!)
        if 'right_arm_delta' in k0 or 'right_arm_delta' in k1:
            d0 = k0.get('right_arm_delta') or {'axis': [1, 0, 0], 'deg': 0.0}
            d1 = k1.get('right_arm_delta') or {'axis': [1, 0, 0], 'deg': 0.0}
            ax = _unit(np.asarray(d0['axis'], dtype=float) * (1.0 - u) + np.asarray(d1['axis'], dtype=float) * u)
            dg = float(d0['deg']) * (1.0 - u) + float(d1['deg']) * u
            kick_arm = rot_axis(ax, dg * 0.70)
            kick_fore = rot_axis(ax, dg * 1.00)
            kick_hand = rot_axis(ax, dg * 1.25)
            world_r[skel.at['RightArm']] = ortho(kick_arm @ world_r[skel.at['RightArm']])
            world_r[skel.at['RightForeArm']] = ortho(kick_fore @ world_r[skel.at['RightForeArm']])
            world_r[skel.at['RightHand']] = ortho(kick_hand @ world_r[skel.at['RightHand']])

        # 6. Optional exact 2-bone analytical IK locking LeftHand onto a support point relative to RightHand!
        # Keeps two-handed revolver support hand glued cleanly to the grip through every breathing/recoil frame.
        if 'left_ik_to_right' in k0 or 'left_ik_to_right' in k1:
            ik0 = k0.get('left_ik_to_right') or k1.get('left_ik_to_right')
            ik1 = k1.get('left_ik_to_right') or k0.get('left_ik_to_right')
            off = np.asarray(ik0['offset'], dtype=float) * (1.0 - u) + np.asarray(ik1['offset'], dtype=float) * u
            pole = _unit(np.asarray(ik0.get('pole', [0.72, -0.68, -0.15]), dtype=float))
            froll = float(ik0.get('fore_roll', 0.0)) * (1.0 - u) + float(ik1.get('fore_roll', 0.0)) * u
            hdir_loc = _unit(np.asarray(ik0.get('hand_dir_rh', [0.35, 0.88, 0.10]), dtype=float))

            # Recompute exact world positions of RightHand and LeftArm after spine/right-arm updates!
            tmp_qs, tmp_ht = skel.locals_from_world(world_r, world_p[hips_k])
            cur_r, cur_p = skel.world(tmp_qs, tmp_ht)

            # Slight natural LeftShoulder forward reach toward the centerline support grip
            lsh_k = skel.at['LeftShoulder']
            world_r[lsh_k] = ortho(rot_axis([0, 1, 0], -14.0) @ rot_axis([0, 0, 1], 4.0) @ skel.rest_r[lsh_k])
            world_r[lsh_k] = ortho(slerp_m(np.eye(3), cum_R, 0.35) @ world_r[lsh_k])
            tmp_qs, tmp_ht = skel.locals_from_world(world_r, world_p[hips_k])
            cur_r, cur_p = skel.world(tmp_qs, tmp_ht)

            la_k = skel.at['LeftArm']
            lfa_k = skel.at['LeftForeArm']
            lh_k = skel.at['LeftHand']
            rh_k = skel.at['RightHand']

            S = cur_p[la_k]
            T = cur_p[rh_k] + cur_r[rh_k] @ off
            L1 = float(np.linalg.norm(skel.rest_t[lfa_k]))
            L2 = float(np.linalg.norm(skel.rest_t[lh_k]))
            vec = T - S
            d = float(np.linalg.norm(vec))
            d_clamped = float(np.clip(d, abs(L1 - L2) + 0.01, (L1 + L2) * 0.996))
            dir_st = vec / max(d, 1e-6)
            cos_a = float(np.clip((L1 * L1 + d_clamped * d_clamped - L2 * L2) / (2.0 * L1 * d_clamped), -1.0, 1.0))
            sin_a = float(np.sqrt(max(0.0, 1.0 - cos_a * cos_a)))
            perp = pole - float(np.dot(pole, dir_st)) * dir_st
            perp = _unit(perp)
            E = S + dir_st * (L1 * cos_a) + perp * (L1 * sin_a)

            u_dir = _unit(E - S)
            f_dir = _unit(T - E)
            h_dir_world = _unit(cur_r[rh_k] @ hdir_loc)

            # Solve LeftArm -> LeftForeArm -> LeftHand cleanly with controlled forearm roll so palm cups inward/upward!
            dR_la = align(skel.rest_r[la_k][:, 1], u_dir)
            la_R = ortho(rot_axis(u_dir, float(ik0.get('arm_roll', -10.0))) @ dR_la @ skel.rest_r[la_k])
            rel_fa = skel.rest_r[la_k].T @ skel.rest_r[lfa_k]
            fa_base = la_R @ rel_fa
            fa_R = ortho(rot_axis(f_dir, froll) @ align(fa_base[:, 1], f_dir) @ fa_base)
            rel_ha = skel.rest_r[lfa_k].T @ skel.rest_r[lh_k]
            ha_base = fa_R @ rel_ha
            ha_R = ortho(align(ha_base[:, 1], h_dir_world) @ ha_base)
            # Align LeftHand palm normal (+X local in LeftHand) cleanly upward/inward to cup RightHand & walnut grip!
            want_palm = _unit(cur_r[rh_k] @ np.asarray(ik0.get('palm_rh', [0.45, -0.15, 0.88]), dtype=float))
            # Project current & desired palm normal perpendicular to h_dir_world and apply exact axial twist
            cur_p_vec = ha_R[:, 0] - float(np.dot(ha_R[:, 0], h_dir_world)) * h_dir_world
            des_p_vec = want_palm - float(np.dot(want_palm, h_dir_world)) * h_dir_world
            if np.linalg.norm(cur_p_vec) > 1e-4 and np.linalg.norm(des_p_vec) > 1e-4:
                cur_p_vec /= np.linalg.norm(cur_p_vec)
                des_p_vec /= np.linalg.norm(des_p_vec)
                ang = float(np.degrees(np.arctan2(np.dot(np.cross(cur_p_vec, des_p_vec), h_dir_world), np.clip(np.dot(cur_p_vec, des_p_vec), -1.0, 1.0))))
                ha_R = ortho(rot_axis(h_dir_world, ang) @ ha_R)

            world_r[la_k] = la_R
            world_r[lfa_k] = fa_R
            world_r[lh_k] = ha_R

        new_qs, new_hips_t = skel.locals_from_world(world_r, world_p[hips_k])
        for k, nm in enumerate(skel.names):
            if any(s in nm for s in ('_End', 'headfront')):
                new_qs[k] = skel.rest_q[k].copy()
        out.append((new_qs, new_hips_t))

    out = grounded(skel, out)
    if loop:
        out[-1] = ([q.copy() for q in out[0][0]], out[0][1].copy())
    return out


# ---------------------------------------------------------------- Lossless GLB Rewriter

def write_reanimated_glb(backup_doc, backup_bin, skel: V2HeroSkeleton, clips: dict, out_path: Path):
    doc = json.loads(json.dumps(backup_doc))
    old_bvs = doc['bufferViews']
    old_accs = doc['accessors']

    live_acc_ids = set()
    for m in doc.get('meshes', []):
        for pr in m.get('primitives', []):
            for ai in pr.get('attributes', {}).values():
                live_acc_ids.add(ai)
            if 'indices' in pr:
                live_acc_ids.add(pr['indices'])
            for tgt in pr.get('targets', []):
                for ai in tgt.values():
                    live_acc_ids.add(ai)
    for sk in doc.get('skins', []):
        if 'inverseBindMatrices' in sk:
            live_acc_ids.add(sk['inverseBindMatrices'])

    live_bv_ids = {old_accs[ai]['bufferView'] for ai in live_acc_ids}
    for im in doc.get('images', []):
        if 'bufferView' in im:
            live_bv_ids.add(im['bufferView'])

    new_bin = bytearray()
    bv_remap = {}
    new_bvs = []
    for old_i in sorted(live_bv_ids):
        bv = dict(old_bvs[old_i])
        off = bv.get('byteOffset', 0)
        ln = bv['byteLength']
        chunk = backup_bin[off:off + ln]
        while len(new_bin) % 4:
            new_bin.append(0)
        bv['byteOffset'] = len(new_bin)
        bv['buffer'] = 0
        new_bin.extend(chunk)
        bv_remap[old_i] = len(new_bvs)
        new_bvs.append(bv)

    acc_remap = {}
    new_accs = []
    for old_i in sorted(live_acc_ids):
        a = dict(old_accs[old_i])
        a['bufferView'] = bv_remap[a['bufferView']]
        acc_remap[old_i] = len(new_accs)
        new_accs.append(a)

    for m in doc.get('meshes', []):
        for pr in m.get('primitives', []):
            pr['attributes'] = {k: acc_remap[v] for k, v in pr['attributes'].items()}
            if 'indices' in pr:
                pr['indices'] = acc_remap[pr['indices']]
            for tgt in pr.get('targets', []):
                for k in list(tgt.keys()):
                    tgt[k] = acc_remap[tgt[k]]
    for sk in doc.get('skins', []):
        if 'inverseBindMatrices' in sk:
            sk['inverseBindMatrices'] = acc_remap[sk['inverseBindMatrices']]
    for im in doc.get('images', []):
        if 'bufferView' in im:
            im['bufferView'] = bv_remap[im['bufferView']]

    doc['bufferViews'] = new_bvs
    doc['accessors'] = new_accs
    doc['animations'] = []

    def add_acc(array: np.ndarray, kind: str, minmax: bool = False):
        array = np.ascontiguousarray(array)
        while len(new_bin) % 4:
            new_bin.append(0)
        raw = array.tobytes()
        bv_idx = len(doc['bufferViews'])
        doc['bufferViews'].append({'buffer': 0, 'byteOffset': len(new_bin), 'byteLength': len(raw)})
        new_bin.extend(raw)
        ctype = {np.float32: 5126, np.uint32: 5125, np.uint16: 5123, np.uint8: 5121}[array.dtype.type]
        a = {'bufferView': bv_idx, 'componentType': ctype, 'count': int(array.shape[0]), 'type': kind}
        if minmax:
            flat = array.reshape(array.shape[0], -1)
            a['min'] = [float(x) for x in flat.min(0)]
            a['max'] = [float(x) for x in flat.max(0)]
        acc_idx = len(doc['accessors'])
        doc['accessors'].append(a)
        return acc_idx

    active_ks = [k for k, nm in enumerate(skel.names) if not any(s in nm for s in ('_End', 'headfront'))]
    hips_k = skel.at['Hips']
    hips_node = skel.node_ids[hips_k]

    for cname, frames in clips.items():
        times = np.arange(len(frames), dtype=np.float32) / FPS
        t_acc = add_acc(times.reshape(-1, 1), 'SCALAR', minmax=True)
        anim = {'name': cname, 'samplers': [], 'channels': []}
        for k in active_ks:
            qs = np.stack([f[0][k] for f in frames]).astype(np.float64)
            for i in range(1, len(qs)):
                if np.dot(qs[i], qs[i - 1]) < 0:
                    qs[i] = -qs[i]
            anim['samplers'].append({'input': t_acc, 'output': add_acc(qs.astype(np.float32), 'VEC4'), 'interpolation': 'LINEAR'})
            anim['channels'].append({'sampler': len(anim['samplers']) - 1, 'target': {'node': skel.node_ids[k], 'path': 'rotation'}})
        hips_arr = np.stack([f[1] for f in frames]).astype(np.float32)
        anim['samplers'].append({'input': t_acc, 'output': add_acc(hips_arr, 'VEC3'), 'interpolation': 'LINEAR'})
        anim['channels'].append({'sampler': len(anim['samplers']) - 1, 'target': {'node': hips_node, 'path': 'translation'}})
        doc['animations'].append(anim)

    while len(new_bin) % 4:
        new_bin.append(0)
    doc['buffers'] = [{'byteLength': len(new_bin)}]
    jb = json.dumps(doc, separators=(',', ':')).encode('utf-8')
    while len(jb) % 4:
        jb += b' '

    total = 12 + 8 + len(jb) + 8 + len(new_bin)
    out = bytearray()
    out.extend(struct.pack('<III', 0x46546C67, 2, total))
    out.extend(struct.pack('<II', len(jb), 0x4E4F534A))
    out.extend(jb)
    out.extend(struct.pack('<II', len(new_bin), 0x004E4942))
    out.extend(new_bin)
    out_path.write_bytes(out)


# ---------------------------------------------------------------- All 7 Heroes (100% Full-Proportion Mocap!)

def main():
    ual1 = SourceRig(UAL1_PATH)
    ual2 = SourceRig(UAL2_PATH)
    meshy = {h: SourceRig(BACKUPS / f'{h}-v2.glb') for h in ('brann', 'orrin', 'juno', 'hilde', 'lysa', 'ilyra', 'aurel')}

    def u1(clip, skel, **kw):
        return retarget_ual(ual1, clip, UAL1_MAP, skel, src_hips_name='DEF-hips', **kw)

    def u2(clip, skel, **kw):
        return retarget_ual(ual2, clip, UAL2_MAP, skel, src_hips_name='pelvis', **kw)

    def build_hero(hid: str, recipe):
        src_self = meshy[hid]
        skel = V2HeroSkeleton(src_self.doc, src_self.bin)
        clips = recipe(skel)

        out_path = OUT_DIR / f'{hid}-v2.glb'
        write_reanimated_glb(src_self.doc, src_self.bin, skel, clips, out_path)

        old_mb = (BACKUPS / f'{hid}-v2.glb').stat().st_size / (1024 * 1024)
        new_mb = out_path.stat().st_size / (1024 * 1024)
        summary = ', '.join(f'{k}({(len(v)-1)/FPS:.2f}s)' for k, v in clips.items())
        print(f'{hid:8s}  {old_mb:.2f}MB -> {new_mb:.2f}MB  |  {summary}')

    # 1. BRANN IRONVOW — Bulwark Knight (left-arm shield guard, heavy melee strike + left Shield Bash + Earthsplitter slam)
    def recipe_brann(skel):
        idle = u2('Idle_Shield_Loop', skel, loop=True)
        atk1 = pad_with_idle(skel, u2('Sword_Regular_A', skel, speed=0.65), idle[0], lead_sec=0.22, tail_sec=0.28)
        atk2 = pad_with_idle(skel, u2('Shield_OneShot', skel, speed=0.95), idle[0], lead_sec=0.18, tail_sec=0.22)
        cast = retarget_meshy(meshy['brann'], 'Charged_Slash', skel, hold_xz=True, speed=1.05)  # 2.10s heavy Earthsplitter cleave, release 1.05s
        return {'Idle': idle, 'Attack1': atk1, 'Attack2': atk2, 'Cast': cast}

    # 2. ORRIN VASHT — Storm Scribe (poised scholar stance, alternating smooth R/L storm bolts + sky-calling Tempest)
    def recipe_orrin(skel):
        idle = u1('Idle_Talking_Loop', skel, speed=0.80, loop=True)
        # Smooth right-hand & left-hand storm bolt casts — zero Meshy mage_soell_cast spasms!
        atk1_core = concat_smooth(skel, [
            u1('Spell_Simple_Enter', skel, mirror=True, speed=1.05),
            u1('Spell_Simple_Shoot', skel, mirror=True, speed=0.95),
        ], cross_frames=3)
        atk1 = pad_with_idle(skel, atk1_core, idle[0], lead_sec=0.14, tail_sec=0.34)
        atk2_core = concat_smooth(skel, [
            u1('Spell_Simple_Enter', skel, speed=1.05),
            u1('Spell_Simple_Shoot', skel, speed=0.95),
        ], cross_frames=3)
        atk2 = pad_with_idle(skel, atk2_core, idle[0], lead_sec=0.14, tail_sec=0.34)
        cast = retarget_meshy(meshy['orrin'], 'Charged_Spell_Cast', skel, hold_xz=True, t_start=0.10, t_end=2.55, speed=1.10)  # 2.23s, release 1.25s
        return {'Idle': idle, 'Attack1': atk1, 'Attack2': atk2, 'Cast': cast}

    # 3. JUNO VALE — Gunslinger (relaxed standing Idle after 3s rest, zero-waist-twist Isosceles two-handed revolver aim + recoil + Rift Rail)
    def recipe_juno(skel):
        # Use Idle_Loop (0.8 deg spine twist!) as the full-body base for ALL clips instead of Pistol_Idle_Loop
        # (whose 26 deg Spine1->Spine2 twist candy-wrapper-pinched Juno's slim corset waist!).
        idle = u1('Idle_Loop', skel, loop=True)  # 2.50s calm relaxed gunslinger standing at ease (hands by holsters!)
        # Centered two-handed Isosceles gunslinger aim: right arm angles gently inward to centerline so the revolver
        # sits dead-center in front of her chest; right wrist angles DOWN ~20 deg along the walnut grip; left fist
        # embraces directly over her right fist via exact 2-bone analytical IK!
        juno_aim_right = {
            'upper': (0.04, -0.20, 0.98),
            'fore': (0.14, 0.02, 0.99),
            'hand': (-0.02, -0.34, 0.94),
            'sh_lift': 2.0,
            'arm_roll': 10.0,
            'fore_roll': -8.0,
        }
        juno_aim_right_breath = {
            'upper': (0.04, -0.17, 0.98),
            'fore': (0.14, 0.04, 0.99),
            'hand': (-0.02, -0.32, 0.95),
            'sh_lift': 3.0,
            'arm_roll': 10.0,
            'fore_roll': -8.0,
        }
        # Anatomically exact thumbs-forward two-handed revolver grip relative to RightHand local frame:
        # LeftHand wrist sits outside the left walnut face (X=-0.054, Y=+0.004, Z=+0.006), pointing straight
        # forward along the left side of the grip with palm facing straight RIGHT (+X) into the walnut panel;
        # her curled left fingers then arc 122 deg cleanly OVER the front of her right fingers right below
        # the trigger guard (zero clipping through the grip, zero overhang past the right knuckles!).
        juno_support_left = {
            'offset': [-0.054, 0.004, 0.006],
            'hand_dir_rh': [0.12, 0.99, 0.04],
            'palm_rh': [0.99, -0.12, 0.00],
            'pole': [0.76, -0.62, -0.14],
            'arm_roll': -10.0,
            'fore_roll': 6.0,
        }

        ready = apply_pose_overlay(skel, idle, [
            (0.00, {'torso_yaw': 6.0, 'head_yaw': -5.0, 'right_arm': juno_aim_right, 'left_ik_to_right': juno_support_left}),
            (0.50, {'torso_yaw': 6.0, 'torso_pitch': -1.0, 'head_yaw': -5.0, 'right_arm': juno_aim_right_breath, 'left_ik_to_right': juno_support_left}),
            (1.00, {'torso_yaw': 6.0, 'head_yaw': -5.0, 'right_arm': juno_aim_right, 'left_ik_to_right': juno_support_left}),
        ], dur_sec=1.67, upright=0.35, loop=True)

        # Attack1 (1.23s): crisp two-handed deadeye revolver shot with snappy upward muzzle recoil kick
        atk1 = apply_pose_overlay(skel, idle, [
            (0.00, {'torso_yaw': 6.0, 'head_yaw': -5.0, 'right_arm': juno_aim_right, 'left_ik_to_right': juno_support_left, 'right_arm_delta': {'axis': [1, 0, 0], 'deg': 0.0}}),
            (0.32, {'torso_yaw': 6.0, 'head_yaw': -5.0, 'right_arm': juno_aim_right, 'left_ik_to_right': juno_support_left, 'right_arm_delta': {'axis': [1, 0, 0], 'deg': 2.0}}),
            (0.46, {'torso_yaw': 5.0, 'torso_pitch': -3.5, 'head_yaw': -4.0, 'right_arm': juno_aim_right, 'left_ik_to_right': juno_support_left, 'right_arm_delta': {'axis': [1, 0, 0], 'deg': -16.0}}),
            (0.68, {'torso_yaw': 6.0, 'torso_pitch': 0.0, 'head_yaw': -5.0, 'right_arm': juno_aim_right, 'left_ik_to_right': juno_support_left, 'right_arm_delta': {'axis': [1, 0, 0], 'deg': -3.0}}),
            (1.00, {'torso_yaw': 6.0, 'head_yaw': -5.0, 'right_arm': juno_aim_right, 'left_ik_to_right': juno_support_left, 'right_arm_delta': {'axis': [1, 0, 0], 'deg': 0.0}}),
        ], dur_sec=1.23, upright=0.35)

        # Attack2 (1.23s): snappy alternate two-handed follow-up shot
        atk2 = apply_pose_overlay(skel, idle, [
            (0.00, {'torso_yaw': 6.0, 'head_yaw': -5.0, 'right_arm': juno_aim_right, 'left_ik_to_right': juno_support_left, 'right_arm_delta': {'axis': [1, 0, 0], 'deg': 0.0}}),
            (0.28, {'torso_yaw': 9.0, 'head_yaw': -8.0, 'right_arm': juno_aim_right, 'left_ik_to_right': juno_support_left, 'right_arm_delta': {'axis': [1, 0.15, 0], 'deg': 4.0}}),
            (0.46, {'torso_yaw': 3.0, 'torso_pitch': -4.0, 'head_yaw': -2.0, 'right_arm': juno_aim_right, 'left_ik_to_right': juno_support_left, 'right_arm_delta': {'axis': [0.96, -0.20, 0.14], 'deg': -19.0}}),
            (0.70, {'torso_yaw': 6.0, 'torso_pitch': 0.0, 'head_yaw': -5.0, 'right_arm': juno_aim_right, 'left_ik_to_right': juno_support_left, 'right_arm_delta': {'axis': [1, 0, 0], 'deg': -2.5}}),
            (1.00, {'torso_yaw': 6.0, 'head_yaw': -5.0, 'right_arm': juno_aim_right, 'left_ik_to_right': juno_support_left, 'right_arm_delta': {'axis': [1, 0, 0], 'deg': 0.0}}),
        ], dur_sec=1.23, upright=0.35)

        # Cast (1.63s, release 0.85s): dramatic braced two-handed Rift Rail charge -> heavy recoil blast -> recovery to Ready
        cast = apply_pose_overlay(skel, idle, [
            (0.00, {'torso_yaw': 6.0, 'head_yaw': -5.0, 'right_arm': juno_aim_right, 'left_ik_to_right': juno_support_left, 'right_arm_delta': {'axis': [1, 0, 0], 'deg': 0.0}}),
            (0.22, {'torso_yaw': 8.0, 'torso_pitch': 1.5, 'head_yaw': -7.0, 'right_arm': juno_aim_right, 'left_ik_to_right': juno_support_left, 'right_arm_delta': {'axis': [1, 0, 0], 'deg': -2.0}}),
            (0.48, {'torso_yaw': 9.0, 'torso_pitch': 2.0, 'head_yaw': -8.0, 'right_arm': juno_aim_right, 'left_ik_to_right': juno_support_left, 'right_arm_delta': {'axis': [1, 0, 0], 'deg': -4.0}}),
            (0.56, {'torso_yaw': 2.0, 'torso_pitch': -5.5, 'head_yaw': -2.0, 'right_arm': juno_aim_right, 'left_ik_to_right': juno_support_left, 'right_arm_delta': {'axis': [1, 0, 0], 'deg': -24.0}}),
            (0.76, {'torso_yaw': 5.0, 'torso_pitch': -2.0, 'head_yaw': -4.0, 'right_arm': juno_aim_right, 'left_ik_to_right': juno_support_left, 'right_arm_delta': {'axis': [1, 0, 0], 'deg': -6.0}}),
            (1.00, {'torso_yaw': 6.0, 'torso_pitch': 0.0, 'head_yaw': -5.0, 'right_arm': juno_aim_right, 'left_ik_to_right': juno_support_left, 'right_arm_delta': {'axis': [1, 0, 0], 'deg': 0.0}}),
        ], dur_sec=1.63, upright=0.35)
        return {'Idle': idle, 'Ready': ready, 'Attack1': atk1, 'Attack2': atk2, 'Cast': cast}

    # 4. HILDE VARR — Rift Breaker (athletic heavy brawler stance, overhead hammer smash + brutal hook + 360 Rift Quake spin)
    def recipe_hilde(skel):
        idle = u1('Sword_Idle', skel, speed=0.85, loop=True)  # 1.97s wide athletic heavy-warrior guard!
        atk1 = retarget_meshy(meshy['hilde'], 'Heavy_Hammer_Swing', skel, hold_xz=True, t_start=0.10, t_end=1.70, speed=1.10)
        atk2 = pad_with_idle(skel, u2('Melee_Hook', skel, speed=0.65), idle[0], lead_sec=0.22, tail_sec=0.26)
        cast = retarget_meshy(meshy['hilde'], 'Axe_Spin_Attack', skel, hold_xz=True, t_start=0.10, t_end=2.40, speed=1.05)  # 2.20s, release 1.15s
        return {'Idle': idle, 'Attack1': atk1, 'Attack2': atk2, 'Cast': cast}

    # 5. LYSA MORROW — Rift Witch (brooding orb-aloft witch stance, alternating smooth L/R dark bolts + Rift Collapse)
    def recipe_lysa(skel):
        idle = u1('Idle_Torch_Loop', skel, speed=0.62, loop=True)
        atk1_core = concat_smooth(skel, [
            u1('Spell_Simple_Enter', skel, speed=0.95),
            u1('Spell_Simple_Shoot', skel, speed=0.85),
        ], cross_frames=3)
        atk1 = pad_with_idle(skel, atk1_core, idle[0], lead_sec=0.12, tail_sec=0.36)
        atk2_core = concat_smooth(skel, [
            u1('Spell_Simple_Enter', skel, mirror=True, speed=0.95),
            u1('Spell_Simple_Shoot', skel, mirror=True, speed=0.85),
        ], cross_frames=3)
        atk2 = pad_with_idle(skel, atk2_core, idle[0], lead_sec=0.12, tail_sec=0.36)
        cast_core = concat_smooth(skel, [
            u1('Spell_Simple_Enter', skel, speed=0.85),
            u1('Spell_Simple_Idle_Loop', skel, t_start=0.0, t_end=0.85, speed=1.0),
            u1('Spell_Simple_Shoot', skel, mirror=True, speed=0.60),
        ], cross_frames=4)
        cast = pad_with_idle(skel, cast_core, idle[0], lead_sec=0.0, tail_sec=0.40)  # ~2.35s intense Rift Collapse, release 1.45s
        return {'Idle': idle, 'Attack1': atk1, 'Attack2': atk2, 'Cast': cast}

    # 6. ILYRA VENN — Star Lancer (regal upright Star Lancer stance, twin sweeping celestial lance strikes + in-place Starfall)
    def recipe_ilyra(skel):
        idle = u2('Idle_Lantern_Loop', skel, loop=True)
        atk1 = u1('Sword_Attack', skel, hold_xz=True, speed=1.10)  # 1.36s sweeping right-side celestial lance strike
        atk2 = u1('Sword_Attack', skel, hold_xz=True, mirror=True, speed=1.10)  # 1.36s graceful opposite-side lance sweep!
        cast = retarget_meshy(meshy['ilyra'], 'Charged_Spell_Cast_1', skel, hold_xz=True, t_start=0.50, t_end=3.30, speed=1.10)  # 2.55s in-place Starfall, release 1.45s
        return {'Idle': idle, 'Attack1': atk1, 'Attack2': atk2, 'Cast': cast}

    # 7. AUREL KESTRANE — Sunforged Templar (100% upright, stately, dignified royal paladin stance & solar judgment!)
    def recipe_aurel(skel):
        breath_base = u1('Idle_Loop', skel, speed=0.78, loop=True)  # 3.20s serene slow breathing base

        # Dignified royal paladin rest pose (tall straight spine, soft graceful elbow bend, zero slouch!)
        idle_R = {'upper': (-0.30, -0.92, 0.14), 'fore': (-0.18, -0.78, 0.56), 'hand': (-0.12, -0.72, 0.68), 'sh_lift': 0.0}
        idle_L = {'upper': (0.28, -0.94, -0.06), 'fore': (0.20, -0.88, 0.36), 'hand': (0.16, -0.86, 0.44), 'sh_lift': 0.0}
        idle_R_inhale = {'upper': (-0.32, -0.91, 0.16), 'fore': (-0.18, -0.74, 0.60), 'hand': (-0.12, -0.68, 0.72), 'sh_lift': 2.0}
        idle_L_inhale = {'upper': (0.30, -0.93, -0.04), 'fore': (0.22, -0.86, 0.38), 'hand': (0.16, -0.84, 0.46), 'sh_lift': 1.5}

        idle = apply_pose_overlay(skel, breath_base, [
            (0.00, {'head_pitch': -2.0, 'right_arm': idle_R, 'left_arm': idle_L}),
            (0.50, {'torso_pitch': -2.0, 'head_pitch': -3.0, 'right_arm': idle_R_inhale, 'left_arm': idle_L_inhale}),
            (1.00, {'head_pitch': -2.0, 'right_arm': idle_R, 'left_arm': idle_L}),
        ], upright=0.62, loop=True)

        # Attack1 (1.35s): Noble Upright Right-Hand Solar Hammer Hurl — graceful high windup -> poised chest-height release!
        atk1_wind_R = {'upper': (-0.42, 0.68, 0.28), 'fore': (-0.16, 0.88, 0.44), 'hand': (-0.12, 0.78, 0.60), 'sh_lift': 15.0}
        atk1_wind_L = {'upper': (0.36, -0.78, 0.38), 'fore': (-0.28, -0.10, 0.94), 'hand': (-0.32, -0.04, 0.94), 'sh_lift': 4.0}
        # Slight natural 15 deg elbow curve (upper slightly lower, fore aimed forward-level) so arm feels alive, not ramrod stiff!
        atk1_cast_R = {'upper': (-0.22, -0.16, 0.96), 'fore': (-0.08, 0.06, 0.99), 'hand': (-0.06, 0.14, 0.98), 'sh_lift': 5.0}
        atk1_cast_L = {'upper': (0.44, -0.82, -0.22), 'fore': (0.34, -0.86, 0.12), 'hand': (0.28, -0.88, 0.20), 'sh_lift': 0.0}
        atk1 = apply_pose_overlay(skel, breath_base, [
            (0.00, {'head_pitch': -2.0, 'right_arm': idle_R, 'left_arm': idle_L}),
            (0.30, {'torso_yaw': -15.0, 'torso_pitch': -4.0, 'head_yaw': 13.0, 'head_pitch': -4.0, 'right_arm': atk1_wind_R, 'left_arm': atk1_wind_L}),
            (0.54, {'torso_yaw': 12.0, 'torso_pitch': 4.0, 'head_yaw': -10.0, 'head_pitch': -1.0, 'right_arm': atk1_cast_R, 'left_arm': atk1_cast_L}),
            (0.72, {'torso_yaw': 9.0, 'torso_pitch': 3.0, 'head_yaw': -8.0, 'head_pitch': -1.0, 'right_arm': atk1_cast_R, 'left_arm': atk1_cast_L}),
            (1.00, {'head_pitch': -2.0, 'right_arm': idle_R, 'left_arm': idle_L}),
        ], dur_sec=1.35, upright=0.68)

        # Attack2 (1.35s): Regal Left-Hand Radiant Sunflare — tall alternating opposite-hand solar cast, zero crouch!
        atk2_wind_L = {'upper': (0.44, 0.52, 0.42), 'fore': (0.14, 0.78, 0.60), 'hand': (0.10, 0.70, 0.70), 'sh_lift': 12.0}
        atk2_wind_R = {'upper': (-0.36, -0.80, 0.34), 'fore': (0.24, -0.14, 0.94), 'hand': (0.28, -0.06, 0.94), 'sh_lift': 3.0}
        atk2_cast_L = {'upper': (0.22, -0.14, 0.96), 'fore': (0.08, 0.08, 0.99), 'hand': (0.06, 0.16, 0.98), 'sh_lift': 5.0}
        atk2_cast_R = {'upper': (-0.44, -0.82, -0.20), 'fore': (-0.34, -0.84, 0.14), 'hand': (-0.28, -0.86, 0.22), 'sh_lift': 0.0}
        atk2 = apply_pose_overlay(skel, breath_base, [
            (0.00, {'head_pitch': -2.0, 'right_arm': idle_R, 'left_arm': idle_L}),
            (0.30, {'torso_yaw': 15.0, 'torso_pitch': -3.0, 'head_yaw': -13.0, 'head_pitch': -3.0, 'left_arm': atk2_wind_L, 'right_arm': atk2_wind_R}),
            (0.54, {'torso_yaw': -12.0, 'torso_pitch': 4.0, 'head_yaw': 10.0, 'head_pitch': -1.0, 'left_arm': atk2_cast_L, 'right_arm': atk2_cast_R}),
            (0.72, {'torso_yaw': -9.0, 'torso_pitch': 3.0, 'head_yaw': 8.0, 'head_pitch': -1.0, 'left_arm': atk2_cast_L, 'right_arm': atk2_cast_R}),
            (1.00, {'head_pitch': -2.0, 'right_arm': idle_R, 'left_arm': idle_L}),
        ], dur_sec=1.35, upright=0.68)

        # Cast (2.25s, release 1.20s): Majestic Dawnbreak Invocation — tall sky-raise + oath over heart -> royal judgment decree!
        cast_sky_R = {'upper': (-0.26, 0.90, 0.26), 'fore': (-0.12, 0.96, 0.24), 'hand': (-0.10, 0.95, 0.28), 'sh_lift': 22.0}
        cast_sky_R2 = {'upper': (-0.22, 0.92, 0.22), 'fore': (-0.08, 0.97, 0.20), 'hand': (-0.06, 0.96, 0.24), 'sh_lift': 24.0}
        # Left hand held solemnly in front of chest/heart (plenty of +Z clearance so zero chest armor clipping!)
        cast_oath_L = {'upper': (0.34, -0.72, 0.56), 'fore': (-0.52, 0.32, 0.78), 'hand': (-0.60, 0.36, 0.70), 'sh_lift': 4.0}
        cast_decree_R = {'upper': (-0.20, -0.10, 0.97), 'fore': (-0.06, 0.12, 0.99), 'hand': (-0.04, 0.20, 0.97), 'sh_lift': 7.0}
        cast_decree_L = {'upper': (0.52, -0.76, -0.24), 'fore': (0.42, -0.80, -0.26), 'hand': (0.36, -0.82, -0.28), 'sh_lift': 2.0}
        cast = apply_pose_overlay(skel, breath_base, [
            (0.00, {'head_pitch': -2.0, 'right_arm': idle_R, 'left_arm': idle_L}),
            (0.24, {'torso_yaw': -6.0, 'torso_pitch': -4.0, 'head_yaw': 5.0, 'head_pitch': -9.0, 'right_arm': cast_sky_R, 'left_arm': cast_oath_L}),
            (0.43, {'torso_yaw': -4.0, 'torso_pitch': -5.0, 'head_yaw': 3.0, 'head_pitch': -11.0, 'right_arm': cast_sky_R2, 'left_arm': cast_oath_L}),
            (0.54, {'torso_yaw': 10.0, 'torso_pitch': 4.0, 'head_yaw': -8.0, 'head_pitch': 0.0, 'right_arm': cast_decree_R, 'left_arm': cast_decree_L}),
            (0.74, {'torso_yaw': 8.0, 'torso_pitch': 3.0, 'head_yaw': -6.0, 'head_pitch': 0.0, 'right_arm': cast_decree_R, 'left_arm': cast_decree_L}),
            (1.00, {'head_pitch': -2.0, 'right_arm': idle_R, 'left_arm': idle_L}),
        ], dur_sec=2.25, upright=0.72)

        return {'Idle': idle, 'Attack1': atk1, 'Attack2': atk2, 'Cast': cast}

    for hid, recipe in [
        ('brann', recipe_brann),
        ('orrin', recipe_orrin),
        ('juno', recipe_juno),
        ('hilde', recipe_hilde),
        ('lysa', recipe_lysa),
        ('ilyra', recipe_ilyra),
        ('aurel', recipe_aurel),
    ]:
        build_hero(hid, recipe)


if __name__ == '__main__':
    main()
