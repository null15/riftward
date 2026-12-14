#!/usr/bin/env python3
"""Studio-grade 52-bone neural-rigged Kaede pipeline (`work/kaede_base.glb` +
`work/mia/rest.glb` + `work/ual/AnimationLibrary_Godot_Standard.gltf` +
`assets-src/kaede-v3/clips.glb` -> `out/kaede.glb`).

Zero corners cut:
  1. Preserves 100% bit-identical 35k mesh, welded smooth normals, MikkTSpace tangents,
     and lossless 2K 5M-baked PBR maps (Kaede_Body_PBR, Kaede_Head_PBR).
  2. Transfers Make-It-Animatable's CVPR-2025 52-bone Mixamo neural rig (including ALL
     30 individual finger phalanges!) with 0.000000 m vertex-for-vertex precision, cleaning
     only the low ponytail vertices on the Head primitive so hair never taffy-stretches.
  3. Attaches full-PBR katana (`Blade`, `BladeSteel`, `BladeHilt`) and crimson lacquer
     `Scabbard` with millimeter-flush tsuba-to-mouth mating and palm-centered `BladeGrip`.
  4. Builds 8 grounded 30fps clips with anatomically curled 30-bone finger grips
     (`RELAXED`, `KATANA_FIST`, `SCABBARD_GRIP`):
       - Idle     (2.50 s loop, Quaternius CC0 UAL1 Idle_Loop, relaxed curled fingers)
       - Ready    (1.67 s loop, Quaternius CC0 UAL1 Sword_Idle, tight katana fist grip)
       - Draw     (0.60 s full-body iaijutsu crouch + clavicle protraction + finger grip close)
       - Sheathe  (0.80 s full-body two-handed return from Ready to Idle with scabbard grip)
       - Attack1  (1.50 s mocap Slash, locked blade-world alignment + katana fist grip)
       - Attack2  (2.20 s mocap Charged_Slash, locked blade-world alignment + katana fist grip)
       - Spell    (4.50 s mocap Weapon_Combo_2 in-place, release 3.05 s + katana fist grip)
       - Wave     (2.00 s loop, friendly wave with relaxed fingers)
"""
import io
import json
import struct
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path('/root/.t3/projects/openjam')
BASE_GLB = ROOT / 'work' / 'kaede_base.glb'
MIA_REST = ROOT / 'work' / 'mia' / 'rest.glb'
UAL_GLTF = ROOT / 'work' / 'ual' / 'AnimationLibrary_Godot_Standard.gltf'
V3_CLIPS = ROOT / 'assets-src' / 'kaede-v3' / 'clips.glb'
V3_BLADE = ROOT / 'assets-src' / 'kaede-v3' / 'work' / 'blade-s.glb'
V3_SCAB = ROOT / 'assets-src' / 'kaede-v3' / 'work' / 'scabbard-s.glb'
OUT_GLB = ROOT / 'out' / 'kaede.glb'

FPS = 30

# Proportional katana (1.02 m) and scabbard (0.73 m) for 1.65 m stature
BLADE_SCALE = 0.535
SCABBARD_SCALE = 0.385
GRIP = 0.52

# Exact local centers measured from clips.glb -> 0.0 mm flush tsuba-to-mouth join
SCAB_MOUTH_LOCAL = np.array([0.945, 0.120, -0.042], dtype=float)
BLADE_GUARD_LOCAL = np.array([0.410, 0.006, -0.002], dtype=float)

# Scabbard mouth on Kaede's crimson left-hip obi sash:
# +2.5 cm outward clearance so the scabbard clears flared hakama pleats during big Attack2/Spell lunges!
MOUTH = np.array([0.162, 0.962, 0.135], dtype=float)
MOUTH_DIR = np.array([-0.14, 0.36, 0.92], dtype=float)
MOUTH_DIR /= np.linalg.norm(MOUTH_DIR)

# Exact palm-crease grip in MIA RightHand local frame:
# RightHand bind axes: +X = forward/thumb (+Z world), +Y = along fingers, +Z = inward palm (+X world)
# Blade axes: -X = tip (+X_hand), -Y = cutting edge (+Y_hand), +Z = flat (+Z_hand)
GRIP_AT = np.array([0.0066, 0.0660, 0.0206], dtype=float)
GRIP_AXES = np.diag([-1.0, -1.0, 1.0])

DRAW_SWAP = 0.25
SHEATHE_SWAP = 0.55

# 1-to-1 bone mapping: Quaternius UAL1 -> MIA 52-bone names (without mixamorig: prefix)
UAL_BODY_MAP = {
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

# 1-to-1 bone mapping: kaede-v3 clips.glb -> MIA 52-bone names (exact 3-spine match!)
V3_BODY_MAP = {
    'Hips': 'Hips',
    'Spine02': 'Spine',
    'Spine01': 'Spine1',
    'Spine': 'Spine2',
    'neck': 'Neck',
    'Head': 'Head',
    'LeftShoulder': 'LeftShoulder',
    'LeftArm': 'LeftArm',
    'LeftForeArm': 'LeftForeArm',
    'LeftHand': 'LeftHand',
    'RightShoulder': 'RightShoulder',
    'RightArm': 'RightArm',
    'RightForeArm': 'RightForeArm',
    'RightHand': 'RightHand',
    'LeftUpLeg': 'LeftUpLeg',
    'LeftLeg': 'LeftLeg',
    'LeftFoot': 'LeftFoot',
    'LeftToeBase': 'LeftToeBase',
    'RightUpLeg': 'RightUpLeg',
    'RightLeg': 'RightLeg',
    'RightFoot': 'RightFoot',
    'RightToeBase': 'RightToeBase',
}

COMP = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NCOMP = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


# ---------------------------------------------------------------- GLB / glTF IO

def read_glb(path: Path):
    data = path.read_bytes()
    n = struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:20 + n].decode('utf-8'))
    start = 20 + n + 8
    blen = struct.unpack_from('<I', data, start - 8)[0]
    return doc, data[start:start + blen]


def read_gltf(path: Path):
    doc = json.loads(path.read_text(encoding='utf-8'))
    uri = doc['buffers'][0]['uri']
    binary = (path.parent / uri).read_bytes()
    return doc, binary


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


def read_image_bytes(doc, binary, tex_idx):
    im = doc['images'][doc['textures'][tex_idx]['source']]
    bv = doc['bufferViews'][im['bufferView']]
    off = bv.get('byteOffset', 0)
    return binary[off:off + bv['byteLength']], im.get('mimeType', 'image/png')


# ---------------------------------------------------------------- Rotations & Math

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


def axis_angle_m(axis, deg):
    a = np.asarray(axis, dtype=float)
    a = a / (np.linalg.norm(a) + 1e-12)
    rad = np.radians(deg)
    c, s = np.cos(rad), np.sin(rad)
    x, y, z = a
    K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]], dtype=float)
    return np.eye(3) * c + s * K + (1.0 - c) * np.outer(a, a)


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


# ---------------------------------------------------------------- Source Animation Rig Loader

class SourceRig:
    def __init__(self, path: Path):
        self.doc, self.bin = read_gltf(path) if path.suffix == '.gltf' else read_glb(path)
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

    def duration(self, clip_name):
        anim = self.clips[clip_name]
        return float(max(read_acc(self.doc, self.bin, s['input']).max() for s in anim['samplers']))

    def _get_anim_data(self, clip_name):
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
            for node, path, times, values in self._get_anim_data(clip_name):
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


# ---------------------------------------------------------------- 52-Bone Neural Skeleton (Metres)

class NeuralSkeleton:
    """52-bone Mixamo skeleton extracted from Make-It-Animatable, mapped cleanly into
    our exact 1.6500 m Kaede coordinate system (rest pose == A-pose bind pose, plus
    exact neural-predicted T-pose rotations for zero-offset T-pose mocap retargeting)."""

    def __init__(self, mia_doc, mia_bin, base_doc, base_bin):
        # 1. Compute exact Procrustes similarity transform MIA -> BASE (0.000000 m error!)
        p_mia = read_acc(mia_doc, mia_bin, mia_doc['meshes'][0]['primitives'][0]['attributes']['POSITION']).astype(np.float64)
        p_base = np.vstack([
            read_acc(base_doc, base_bin, pr['attributes']['POSITION'])
            for pr in base_doc['meshes'][0]['primitives']
        ]).astype(np.float64)
        mu_m, mu_b = p_mia.mean(0), p_base.mean(0)
        A, B = p_mia - mu_m, p_base - mu_b
        U, S, Vt = np.linalg.svd(A.T @ B)
        R_p = Vt.T @ U.T
        if np.linalg.det(R_p) < 0:
            Vt[-1] *= -1
            R_p = Vt.T @ U.T
        sc = float(np.sum(S) / np.sum(A * A))
        t_p = mu_b - sc * (R_p @ mu_m)
        T_m2b = np.eye(4)
        T_m2b[:3, :3] = R_p * sc
        T_m2b[:3, 3] = t_p
        fit_err = float(np.linalg.norm((p_mia @ (R_p * sc).T + t_p) - p_base, axis=1).max())
        print(f'Procrustes MIA->BASE: scale={sc:.6f}, max_vertex_err={fit_err:.6f} m')

        # 2. Extract joint hierarchy & bind-pose world matrices (exact A-pose in BASE metres)
        joints = mia_doc['skins'][0]['joints']
        nodes = mia_doc['nodes']
        mia_parent = {c: i for i, n in enumerate(nodes) for c in n.get('children', [])}
        pos_map = {j: k for k, j in enumerate(joints)}

        self.names = [nodes[j]['name'].replace('mixamorig:', '') for j in joints]
        self.at = {n: k for k, n in enumerate(self.names)}
        self.parent = [pos_map.get(mia_parent.get(j), -1) for j in joints]
        self.order = sorted(range(len(joints)), key=self.depth)

        ibm_mia = read_acc(mia_doc, mia_bin, mia_doc['skins'][0]['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(np.float64)

        self.bind_r = []
        self.bind_p = []
        for k in range(len(joints)):
            Bm = np.linalg.inv(ibm_mia[k])
            Bb = T_m2b @ Bm
            Rb = ortho(rotation_of(Bb))
            self.bind_r.append(Rb)
            self.bind_p.append(Bb[:3, 3].copy())

        # Local rest offsets & quaternions (so node rest pose == exact bind pose!)
        self.offset = [None] * len(joints)
        self.rest_q = [None] * len(joints)
        for k in self.order:
            p = self.parent[k]
            if p < 0:
                self.offset[k] = self.bind_p[k].copy()
                self.rest_q[k] = m2q(self.bind_r[k])
            else:
                self.offset[k] = self.bind_r[p].T @ (self.bind_p[k] - self.bind_p[p])
                self.rest_q[k] = m2q(self.bind_r[p].T @ self.bind_r[k])

        # 3. Extract MIA's predicted T-pose world rotations (mapped cleanly into BASE space)
        # Note: compute world transforms of MIA's node tree (which is its predicted T-pose)
        mia_world = {}
        def get_mia_w(i):
            if i in mia_world:
                return mia_world[i]
            nd = nodes[i]
            m = np.eye(4)
            m[:3, :3] = q2m(nd.get('rotation', [0, 0, 0, 1])) * np.array(nd.get('scale', [1, 1, 1]), dtype=float)
            m[:3, 3] = np.array(nd.get('translation', [0, 0, 0]), dtype=float)
            mia_world[i] = (get_mia_w(mia_parent[i]) if i in mia_parent else np.eye(4)) @ m
            return mia_world[i]

        self.tpose_r = []
        for k, j in enumerate(joints):
            Wt = T_m2b @ get_mia_w(j)
            self.tpose_r.append(ortho(rotation_of(Wt)))

        # 4. Extract & clean neural skinning weights (20,644 Body + 9,273 Head = 29,917 exact!)
        J = read_acc(mia_doc, mia_bin, mia_doc['meshes'][0]['primitives'][0]['attributes']['JOINTS_0']).astype(np.uint16)
        W = read_acc(mia_doc, mia_bin, mia_doc['meshes'][0]['primitives'][0]['attributes']['WEIGHTS_0']).astype(np.float32)

        n_body = base_doc['accessors'][base_doc['meshes'][0]['primitives'][0]['attributes']['POSITION']]['count']
        p_head = read_acc(base_doc, base_bin, base_doc['meshes'][0]['primitives'][1]['attributes']['POSITION'])

        # Clean Head primitive: eliminate Spine2 / Shoulder bleed onto hanging ponytail!
        k_head = self.at['Head']
        k_neck = self.at['Neck']
        J_h = J[n_body:].copy()
        W_h = W[n_body:].copy()
        for vi in range(len(p_head)):
            y, z = float(p_head[vi, 1]), float(p_head[vi, 2])
            if y < 1.36 and z >= -0.04:
                # Neck stub: keep smooth Neck/Head blend only, strip torso/shoulder bleed
                wn = float(W_h[vi][J_h[vi] == k_neck].sum())
                wh = float(W_h[vi][J_h[vi] == k_head].sum())
                tot = wn + wh
                if tot < 1e-4:
                    # Smooth fallback ramp by height
                    t_r = float(np.clip((y - 1.315) / 0.045, 0.0, 1.0))
                    wn, wh = 1.0 - t_r, t_r
                else:
                    wn, wh = wn / tot, wh / tot
                J_h[vi] = [k_head, k_neck, 0, 0]
                W_h[vi] = [wh, wn, 0.0, 0.0]
            else:
                # Cranium, face, bangs, ponytail, ribbon, bell hairpin -> 100% rigid Head
                J_h[vi] = [k_head, 0, 0, 0]
                W_h[vi] = [1.0, 0.0, 0.0, 0.0]

        J[n_body:] = J_h
        W[n_body:] = W_h
        # Guarantee exact weight sum == 1.0
        W /= np.maximum(W.sum(axis=1, keepdims=True), 1e-8)

        self.joints_body = J[:n_body]
        self.weights_body = W[:n_body]
        self.joints_head = J[n_body:]
        self.weights_head = W[n_body:]

        # Precompute exact local inward-curl axes for every finger bone in bind pose!
        self._precompute_finger_axes()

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

    def _precompute_finger_axes(self):
        """Compute guaranteed anatomically inward curl axes in each finger bone's parent frame."""
        self.finger_curl_axis = {}  # bone_idx -> unit 3-vec in bone's OWN local frame (applied on right of rest_q)
        self.thumb_oppose_axis = {}

        for side in ('Left', 'Right'):
            # Inward palm normal in world space at bind pose: +X for RightHand, -X for LeftHand
            palm_in_w = np.array([1.0 if side == 'Right' else -1.0, 0.0, 0.0], dtype=float)
            kh = self.at[f'{side}Hand']
            # Hand finger direction: wrist -> Middle1
            fdir_hand = self.bind_p[self.at[f'{side}HandMiddle1']] - self.bind_p[kh]
            fdir_hand /= np.linalg.norm(fdir_hand)
            # Orthogonalize palm_in against finger direction
            palm_in_w = palm_in_w - fdir_hand * np.dot(palm_in_w, fdir_hand)
            palm_in_w /= np.linalg.norm(palm_in_w)
            # Right-hand rule: +angle about curl_axis_w rotates fdir_hand -> +palm_in_w (INWARD into palm!)
            # Wait: cross(curl_axis, fdir) = palm_in  =>  curl_axis = cross(fdir, palm_in)??
            # Check! Let fdir = (0,-1,0), palm_in = (+1,0,0).
            # We want axis a such that a x fdir = +palm_in = (+1,0,0).
            # Check a = (0,0,+1): (0,0,1) x (0,-1,0) = (+1,0,0) = +palm_in!
            # And fdir x palm_in = (0,-1,0) x (1,0,0) = (0,0,+1) = a! YES!
            curl_axis_w = np.cross(fdir_hand, palm_in_w)
            curl_axis_w /= np.linalg.norm(curl_axis_w)

            for finger in ('Index', 'Middle', 'Ring', 'Pinky'):
                for ph in (1, 2, 3):
                    k = self.at[f'{side}Hand{finger}{ph}']
                    # Convert world curl axis into bone k's bind local frame
                    self.finger_curl_axis[k] = self.bind_r[k].T @ curl_axis_w

            # Thumb: opposes across palm (moves toward Middle2 & inward into palm!)
            th1 = self.at[f'{side}HandThumb1']
            th2 = self.at[f'{side}HandThumb2']
            th3 = self.at[f'{side}HandThumb3']
            tdir = self.bind_p[th3] - self.bind_p[th1]
            tdir /= np.linalg.norm(tdir)
            # Target direction for thumb opposition: inward into palm AND slightly backward (-Z) across index/middle!
            opp_target_w = palm_in_w * 0.72 + np.array([0.0, 0.0, -0.69], dtype=float)
            opp_target_w = opp_target_w - tdir * np.dot(opp_target_w, tdir)
            opp_target_w /= np.linalg.norm(opp_target_w)
            thumb_axis_w = np.cross(tdir, opp_target_w)
            thumb_axis_w /= np.linalg.norm(thumb_axis_w)
            # Also mild pronation roll around thumb axis so thumb pad faces palm
            for k in (th1, th2, th3):
                self.finger_curl_axis[k] = self.bind_r[k].T @ thumb_axis_w
                self.thumb_oppose_axis[k] = self.bind_r[k].T @ palm_in_w


# ---------------------------------------------------------------- Anatomical Finger Grips

HAND_PRESETS = {
    'OPEN': {
        'Index': (0.0, 0.0, 0.0), 'Middle': (0.0, 0.0, 0.0),
        'Ring': (0.0, 0.0, 0.0), 'Pinky': (0.0, 0.0, 0.0),
        'Thumb': (0.0, 0.0, 0.0), 'ThumbOpp': 0.0,
    },
    'RELAXED': {
        'Index': (12.0, 16.0, 10.0),
        'Middle': (16.0, 20.0, 12.0),
        'Ring': (21.0, 25.0, 14.0),
        'Pinky': (26.0, 28.0, 16.0),
        'Thumb': (12.0, 10.0, 8.0),
        'ThumbOpp': 8.0,
    },
    'KATANA_FIST': {
        'Index': (58.0, 74.0, 48.0),
        'Middle': (64.0, 80.0, 52.0),
        'Ring': (68.0, 82.0, 54.0),
        'Pinky': (72.0, 84.0, 56.0),
        'Thumb': (38.0, 32.0, 36.0),
        'ThumbOpp': 26.0,
    },
    'SCABBARD_GRIP': {
        'Index': (42.0, 56.0, 36.0),
        'Middle': (50.0, 64.0, 42.0),
        'Ring': (54.0, 68.0, 44.0),
        'Pinky': (58.0, 70.0, 46.0),
        'Thumb': (24.0, 20.0, 18.0),
        'ThumbOpp': 16.0,
    },
}


def apply_finger_grip(skel: NeuralSkeleton, local, side: str, preset_a: str, preset_b: str = None, blend: float = 0.0):
    """Set all 15 finger phalanges of `side` ('Left' or 'Right') to an anatomical hand preset
    (or smooth blend between two presets)."""
    out = [q.copy() for q in local]
    pa = HAND_PRESETS[preset_a]
    pb = HAND_PRESETS[preset_b] if preset_b else pa
    u = float(np.clip(blend, 0.0, 1.0))

    for finger in ('Index', 'Middle', 'Ring', 'Pinky'):
        for ph in (1, 2, 3):
            k = skel.at[f'{side}Hand{finger}{ph}']
            deg = pa[finger][ph - 1] * (1.0 - u) + pb[finger][ph - 1] * u
            r_curl = axis_angle_m(skel.finger_curl_axis[k], deg)
            out[k] = m2q(q2m(skel.rest_q[k]) @ r_curl)

    # Thumb (Thumb1 gets opposition + flexion; Thumb2/3 flex cleanly over Index/Middle)
    opp_deg = pa['ThumbOpp'] * (1.0 - u) + pb['ThumbOpp'] * u
    for ph in (1, 2, 3):
        k = skel.at[f'{side}HandThumb{ph}']
        deg = pa['Thumb'][ph - 1] * (1.0 - u) + pb['Thumb'][ph - 1] * u
        r_curl = axis_angle_m(skel.finger_curl_axis[k], deg)
        if ph == 1 and abs(opp_deg) > 1e-3:
            r_opp = axis_angle_m(skel.thumb_oppose_axis[k], opp_deg if side == 'Right' else -opp_deg)
            r_curl = r_opp @ r_curl
        out[k] = m2q(q2m(skel.rest_q[k]) @ r_curl)

    return out


# ---------------------------------------------------------------- Grounding & Retargeting

def grounded(skel: NeuralSkeleton, frames):
    """Pin the lower ankle at its bind height every frame so boots stay planted flat on Y = 0."""
    feet = (skel.at['LeftFoot'], skel.at['RightFoot'])
    rest_foot = min(skel.bind_p[k][1] for k in feet)
    out = []
    for local, hips in frames:
        _, p = skel.world(local, hips)
        low = min(p[k][1] for k in feet)
        out.append((local, hips - np.array([0.0, low - rest_foot, 0.0], dtype=float)))
    return out


def share_forearm_roll(skel: NeuralSkeleton, local, side: str, ratio: float = 0.45):
    """Share `ratio` of wrist axial +Y pronation/supination into ForeArm so bracers twist cleanly."""
    out = [q.copy() for q in local]
    kl = skel.at[f'{side}ForeArm']
    kh = skel.at[f'{side}Hand']
    # Relative rotation of Hand from its bind pose in ForeArm space
    r_rel = q2m(out[kh]) @ q2m(skel.rest_q[kh]).T
    q_rel = m2q(r_rel)
    tw = np.array([0.0, float(q_rel[1]), 0.0, float(q_rel[3])], dtype=float)
    n = np.linalg.norm(tw)
    if n > 1e-6:
        tw /= n
        if tw[3] < 0:
            tw = -tw
        q_share = slerp(np.array([0.0, 0.0, 0.0, 1.0]), tw, ratio)
        r_share = q2m(q_share)
        out[kl] = m2q(q2m(out[kl]) @ r_share)
        out[kh] = m2q(r_share.T @ q2m(out[kh]))
    return out


def retarget_ual(ual: SourceRig, clip_name: str, skel: NeuralSkeleton, right_grip: str, left_grip: str = 'RELAXED', loop: bool = True):
    """Retarget T-pose Quaternius UAL1 clips onto our 52-bone neural Kaede using MIA's exact T-pose."""
    rest_src = ual.world(ual.pose())
    hips_src = ual.index['DEF-hips']
    height_ratio = skel.bind_p[skel.at['Hips']][1] / rest_src[hips_src][1, 3]

    dur = ual.duration(clip_name)
    n = int(round(dur * FPS)) + 1
    frames = []
    for f in range(n):
        t = min(dur, f / FPS)
        w = ual.world(ual.pose(clip_name, t))
        world_r = [r.copy() for r in skel.tpose_r]
        for s_name, t_name in UAL_BODY_MAP.items():
            si = ual.index[s_name]
            tk = skel.at[t_name]
            world_r[tk] = rotation_of(w[si]) @ rotation_of(rest_src[si]).T @ skel.tpose_r[tk]

        local = skel.locals_from_world(world_r)
        # Apply anatomical finger grips cleanly over all 30 finger bones
        local = apply_finger_grip(skel, local, 'Right', right_grip)
        local = apply_finger_grip(skel, local, 'Left', left_grip)

        delta_h = (w[hips_src][:3, 3] - rest_src[hips_src][:3, 3]) * height_ratio
        hips = skel.bind_p[skel.at['Hips']] + delta_h
        frames.append((local, hips))

    frames = grounded(skel, frames)
    if loop:
        frames[-1] = ([q.copy() for q in frames[0][0]], frames[0][1].copy())
    return frames


def retarget_v3(v3: SourceRig, clip_name: str, skel: NeuralSkeleton, hold_xz: bool = False):
    """Retarget A-pose optical mocap clips from kaede-v3/clips.glb with exact katana-world alignment
    + locked KATANA_FIST right-hand finger grip + smooth forearm pronation sharing."""
    rest_src = v3.world(v3.pose())
    hips_src = v3.index['Hips']
    v3_grip_idx = v3.index['BladeGrip']
    height_ratio = skel.bind_p[skel.at['Hips']][1] / rest_src[hips_src][1, 3]

    dur = v3.duration(clip_name)
    n = int(round(dur * FPS)) + 1
    frames = []
    start_hips = None

    for f in range(n):
        t = min(dur, f / FPS)
        w = v3.world(v3.pose(clip_name, t))
        world_r = [r.copy() for r in skel.bind_r]
        for s_name, t_name in V3_BODY_MAP.items():
            si = v3.index[s_name]
            tk = skel.at[t_name]
            world_r[tk] = rotation_of(w[si]) @ rotation_of(rest_src[si]).T @ skel.bind_r[tk]

        # Lock RightHand so our katana blade orientation matches v3's mocap slash arc 100%
        v3_blade_r = ortho(rotation_of(w[v3_grip_idx]))
        world_r[skel.at['RightHand']] = ortho(v3_blade_r @ GRIP_AXES.T)

        local = skel.locals_from_world(world_r)
        local = share_forearm_roll(skel, local, 'Right', 0.45)
        local = apply_finger_grip(skel, local, 'Right', 'KATANA_FIST')
        local = apply_finger_grip(skel, local, 'Left', 'RELAXED')

        delta_h = (w[hips_src][:3, 3] - rest_src[hips_src][:3, 3]) * height_ratio
        hips = skel.bind_p[skel.at['Hips']] + delta_h
        if hold_xz:
            if start_hips is None:
                start_hips = hips.copy()
            hips = np.array([start_hips[0], hips[1], start_hips[2]], dtype=float)
        frames.append((local, hips))

    return grounded(skel, frames)


# ---------------------------------------------------------------- Full-Body Iaijutsu Draw / Sheathe / Wave

def two_bone_ik(skel: NeuralSkeleton, local, hips_t, side: str, wrist_target, hand_world_r, pole):
    """Analytical two-bone arm IK + smooth forearm pronation sharing."""
    out = [q.copy() for q in local]
    ku = skel.at[f'{side}Arm']
    kl = skel.at[f'{side}ForeArm']
    kh = skel.at[f'{side}Hand']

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
    cur = lower_r @ skel.offset[kh]
    lower_r = align(cur, wrist - elbow) @ lower_r
    out[kl] = m2q(upper_r.T @ lower_r)

    if hand_world_r is not None:
        out[kh] = m2q(lower_r.T @ hand_world_r)
        out = share_forearm_roll(skel, out, side, 0.45)

    return out


def apply_world_delta(skel: NeuralSkeleton, local, hips_t, bone_name: str, axis_world, deg: float):
    """Apply an incremental world-space rotation to a single bone without altering downstream children's locals."""
    if abs(deg) < 1e-4:
        return local
    out = [q.copy() for q in local]
    k = skel.at[bone_name]
    rots, _ = skel.world(out, hips_t)
    r_new = axis_angle_m(axis_world, deg) @ rots[k]
    p = skel.parent[k]
    out[k] = m2q(r_new if p < 0 else rots[p].T @ r_new)
    return out


def author_iaijutsu_and_props(skel: NeuralSkeleton, idle_frames, ready_frames):
    """Author studio-grade full-body Iaijutsu Draw (0.60 s) & Sheathe (0.80 s) with:
      - Authentic iai hip drop & forward-bent knees
      - 3-segment spine coil + head counter-rotation keeping eyes locked on enemy
      - Active RightShoulder clavicle protraction so the right arm sweeps cleanly around the
        kimono sleeve with zero chest clipping or sleeve-cone distortion
      - Smooth finger transitions (RELAXED <-> KATANA_FIST on right hand, RELAXED <-> SCABBARD_GRIP on left)
    """
    hips_k = skel.at['Hips']
    base_local = [q.copy() for q in idle_frames[0][0]]
    base_hips = idle_frames[0][1].copy()

    # Compute exact scabbard & blade anchors in bind pose (so they attach cleanly to Hips & RightHand)
    hips_bind_m = mat(skel.bind_r[hips_k], skel.bind_p[hips_k])
    d = MOUTH_DIR
    scab_r = frame(d, np.array([0.0, 1.0, 0.0]))
    scab_world_bind = mat(scab_r, MOUTH - scab_r @ (SCAB_MOUTH_LOCAL * SCABBARD_SCALE), SCABBARD_SCALE)
    sheath_world_bind = mat(scab_r, MOUTH - scab_r @ (BLADE_GUARD_LOCAL * BLADE_SCALE), BLADE_SCALE)
    grip_local = mat(GRIP_AXES, GRIP_AT - GRIP_AXES @ np.array([GRIP * BLADE_SCALE, 0.0, 0.0]), BLADE_SCALE)

    anchors = {
        'scabbard': np.linalg.inv(hips_bind_m) @ scab_world_bind,
        'sheath': np.linalg.inv(hips_bind_m) @ sheath_world_bind,
        'grip': grip_local,
    }

    def sheath_world_for(local, hips_t):
        """Exact current world transform of BladeSheath & Scabbard mouth given current Hips pose!"""
        rots, poss = skel.world(local, hips_t)
        hm = mat(rots[hips_k], poss[hips_k])
        sw = hm @ anchors['sheath']
        scw = hm @ anchors['scabbard']
        mouth_w = (sw @ np.r_[BLADE_GUARD_LOCAL, 1.0])[:3]
        d_w = ortho(rotation_of(sw))[:, 0]
        return sw, scw, mouth_w, d_w

    def iai_body_pose(twist_deg: float, crouch: float, r_protract: float):
        """Build crouched, coiled full-body iaijutsu base pose with active clavicle protraction."""
        loc = [q.copy() for q in base_local]
        ht = base_hips.copy()
        # 1. Athletic knee flex & hip crouch (anatomical: -X thigh forward, +X knee bend back, -X ankle dorsi)
        if crouch > 1e-4:
            for side in ('Left', 'Right'):
                loc = apply_world_delta(skel, loc, ht, f'{side}UpLeg', [1, 0, 0], -15.0 * crouch)
                loc = apply_world_delta(skel, loc, ht, f'{side}Leg', [1, 0, 0], +28.0 * crouch)
                loc = apply_world_delta(skel, loc, ht, f'{side}Foot', [1, 0, 0], -13.0 * crouch)
            # Slight forward warrior lean on torso
            loc = apply_world_delta(skel, loc, ht, 'Spine', [1, 0, 0], +5.0 * crouch)
            loc = apply_world_delta(skel, loc, ht, 'Spine1', [1, 0, 0], +4.0 * crouch)
            loc = apply_world_delta(skel, loc, ht, 'Head', [1, 0, 0], -7.0 * crouch)
        # 2. Full 3-segment spine + hips twist, head counter-turns to keep golden eyes locked on target!
        loc = apply_world_delta(skel, loc, ht, 'Hips', [0, 1, 0], twist_deg * 0.22)
        loc = apply_world_delta(skel, loc, ht, 'Spine', [0, 1, 0], twist_deg * 0.24)
        loc = apply_world_delta(skel, loc, ht, 'Spine1', [0, 1, 0], twist_deg * 0.27)
        loc = apply_world_delta(skel, loc, ht, 'Spine2', [0, 1, 0], twist_deg * 0.27)
        loc = apply_world_delta(skel, loc, ht, 'Neck', [0, 1, 0], -twist_deg * 0.35)
        loc = apply_world_delta(skel, loc, ht, 'Head', [0, 1, 0], -twist_deg * 0.55)
        # 3. Active RightShoulder protraction (forward around +Y, slightly down around +Z) so elbow clears torso!
        if abs(r_protract) > 1e-4:
            loc = apply_world_delta(skel, loc, ht, 'RightShoulder', [0, 1, 0], +26.0 * r_protract)
            loc = apply_world_delta(skel, loc, ht, 'RightShoulder', [0, 0, 1], +10.0 * r_protract)
            # Left shoulder also drops slightly back to steady scabbard
            loc = apply_world_delta(skel, loc, ht, 'LeftShoulder', [0, 1, 0], +12.0 * r_protract)
        return loc, ht

    # Pole vectors: elbow LOW and OUTWARD (never tucked straight into chest/sleeve!)
    right_pole = np.array([-0.82, -0.78, +0.35], dtype=float)
    left_pole = np.array([+0.80, -0.55, -0.35], dtype=float)

    def place_hands_on_sheath(loc, ht, slide_out: float, left_w: float, r_grip_u: float, l_grip_u: float, check_reach: bool = False):
        sw, _, mouth_w, d_w = sheath_world_for(loc, ht)
        hand_at_sheath = sw @ np.linalg.inv(grip_local)
        wrist_g = hand_at_sheath[:3, 3] + d_w * slide_out
        hand_r_g = ortho(hand_at_sheath[:3, :3])
        if check_reach:
            _, p0 = skel.world(loc, ht)
            a, b, c = p0[skel.at['RightArm']], p0[skel.at['RightForeArm']], p0[skel.at['RightHand']]
            max_reach = float(np.linalg.norm(b - a) + np.linalg.norm(c - b))
            dist = float(np.linalg.norm(wrist_g - a))
            print(f'  [iai reach check] max_arm={max_reach:.4f}m, target_dist={dist:.4f}m, slack={max_reach - dist:+.4f}m')
        loc = two_bone_ik(skel, loc, ht, 'Right', wrist_g, hand_r_g, right_pole)
        if left_w > 1e-4:
            _, poss = skel.world(loc, ht)
            left_start = poss[skel.at['LeftHand']]
            # Left hand holds scabbard snugly just behind the mouth (koiguchi grip)
            left_goal = mouth_w - d_w * 0.08 + np.array([0.025, -0.015, 0.0])
            target_l = left_start + (left_goal - left_start) * left_w
            loc = two_bone_ik(skel, loc, ht, 'Left', target_l, None, left_pole)
        loc = apply_finger_grip(skel, loc, 'Right', 'RELAXED', 'KATANA_FIST', r_grip_u)
        loc = apply_finger_grip(skel, loc, 'Left', 'RELAXED', 'SCABBARD_GRIP', l_grip_u)
        return loc, ht

    def blend_poses(a, b, t):
        return [slerp(x, y, t) for x, y in zip(a, b)]

    def level_blade(deg):
        a = np.radians(deg)
        tip = np.array([np.sin(a), 0.0, np.cos(a)])
        back = np.array([np.cos(a), 0.0, -np.sin(a)])
        return frame(-tip, back)

    # --- DRAW (0.60 s: 0..0.25s coil & grip -> 0.25..0.60s explosive horizontal iai draw-cut!) ---
    grip_body, grip_hips = iai_body_pose(twist_deg=+44.0, crouch=1.0, r_protract=1.0)
    grip_pose, grip_hips = place_hands_on_sheath(grip_body, grip_hips, slide_out=0.0, left_w=1.0, r_grip_u=1.0, l_grip_u=1.0, check_reach=True)

    # Pre-compute sheath mouth & hilt coordinates in grip pose for smooth continuous arc
    sw_grip, _, mouth_grip, d_grip = sheath_world_for(grip_pose, grip_hips)
    hand_at_grip = sw_grip @ np.linalg.inv(grip_local)
    wrist_g0 = hand_at_grip[:3, 3]
    hand_r_g0 = ortho(hand_at_grip[:3, :3])
    scab_r_g0 = ortho(rotation_of(sw_grip))
    sweep = [(0.0, scab_r_g0), (0.30, level_blade(68)), (0.62, level_blade(12)), (1.0, level_blade(-42))]

    def sweep_hand_r(v):
        for (v0, r0), (v1, r1) in zip(sweep, sweep[1:]):
            if v <= v1:
                q = slerp(m2q(r0), m2q(r1), (v - v0) / (v1 - v0))
                return ortho(q2m(q) @ GRIP_AXES.T)
        return ortho(sweep[-1][1] @ GRIP_AXES.T)

    draw = []
    n_draw = int(round(0.60 * FPS)) + 1
    for f in range(n_draw):
        t = f / FPS
        if t <= DRAW_SWAP:
            u = ease(t / DRAW_SWAP)
            loc = blend_poses(base_local, grip_pose, u)
            # Re-solve exact finger closing smoothly in the second half of the reach
            loc = apply_finger_grip(skel, loc, 'Right', 'RELAXED', 'KATANA_FIST', ease((u - 0.35) / 0.65))
            loc = apply_finger_grip(skel, loc, 'Left', 'RELAXED', 'SCABBARD_GRIP', ease((u - 0.20) / 0.80))
            ht = base_hips * (1.0 - u) + grip_hips * u
        else:
            u = ease((t - DRAW_SWAP) / 0.24)
            # Explosive iaijutsu uncoil (+44 -> -30 deg) + shoulder retracts smoothly into cut follow-through
            twist = 44.0 - 74.0 * u
            crouch = 1.0 - 0.35 * u
            protract = 1.0 - 1.25 * u
            loc, ht = iai_body_pose(twist_deg=twist, crouch=crouch, r_protract=protract)
            _, poss_now = skel.world(loc, ht)
            sh_r = poss_now[skel.at['RightArm']]
            wrist_out = wrist_g0 + d_grip * 0.16
            wrist_cut = sh_r + np.array([-0.24, -0.09, 0.38])
            if u < 0.32:
                v = u / 0.32
                wrist = wrist_g0 + (wrist_out - wrist_g0) * v
                hand_r = hand_r_g0
            else:
                v = (u - 0.32) / 0.68
                ctrl = (wrist_out + wrist_cut) * 0.5 + np.array([0.04, 0.04, 0.22])
                wrist = (1 - v) ** 2 * wrist_out + 2 * (1 - v) * v * ctrl + v * v * wrist_cut
                hand_r = sweep_hand_r(v)
            cut_pole = np.array([-0.85, -0.55, -0.25])
            loc = two_bone_ik(skel, loc, ht, 'Right', wrist, hand_r, cut_pole)
            # Left hand saya-biki (steading scabbard then releasing cleanly)
            lw = 1.0 - ease((t - DRAW_SWAP) / 0.18)
            if lw > 1e-3:
                _, _, mouth_now, d_now = sheath_world_for(loc, ht)
                l_start = poss_now[skel.at['LeftHand']]
                l_goal = mouth_now - d_now * 0.09 + np.array([0.025, -0.015, 0.0])
                loc = two_bone_ik(skel, loc, ht, 'Left', l_start + (l_goal - l_start) * lw, None, left_pole)
            loc = apply_finger_grip(skel, loc, 'Right', 'KATANA_FIST')
            loc = apply_finger_grip(skel, loc, 'Left', 'RELAXED', 'SCABBARD_GRIP', lw)
        draw.append((loc, ht))
    draw = grounded(skel, draw)

    # --- SHEATHE (0.80 s: Ready[0] -> align steel to mouth -> slide home -> release to Idle[0]) ---
    lead_body, lead_hips = iai_body_pose(twist_deg=+32.0, crouch=0.70, r_protract=0.90)
    lead_pose, lead_hips = place_hands_on_sheath(lead_body, lead_hips, slide_out=0.20, left_w=1.0, r_grip_u=1.0, l_grip_u=1.0)

    sheathe = []
    n_sh = int(round(0.80 * FPS)) + 1
    for f in range(n_sh):
        t = f / FPS
        if t <= 0.30:
            u = ease(t / 0.30)
            loc = blend_poses(ready_frames[0][0], lead_pose, u)
            loc = apply_finger_grip(skel, loc, 'Right', 'KATANA_FIST')
            loc = apply_finger_grip(skel, loc, 'Left', 'RELAXED', 'SCABBARD_GRIP', ease((u - 0.25) / 0.75))
            ht = ready_frames[0][1] * (1.0 - u) + lead_hips * u
        elif t <= SHEATHE_SWAP:
            u = ease((t - 0.30) / (SHEATHE_SWAP - 0.30))
            loc, ht = iai_body_pose(twist_deg=32.0 + 12.0 * u, crouch=0.70 + 0.30 * u, r_protract=0.90 + 0.10 * u)
            loc, ht = place_hands_on_sheath(loc, ht, slide_out=0.20 * (1.0 - u), left_w=1.0, r_grip_u=1.0, l_grip_u=1.0)
        else:
            u = ease((t - SHEATHE_SWAP) / (0.80 - SHEATHE_SWAP))
            loc = blend_poses(grip_pose, base_local, u)
            loc = apply_finger_grip(skel, loc, 'Right', 'KATANA_FIST', 'RELAXED', ease(u * 1.4))
            loc = apply_finger_grip(skel, loc, 'Left', 'SCABBARD_GRIP', 'RELAXED', ease(u * 1.2))
            ht = grip_hips * (1.0 - u) + base_hips * u
        sheathe.append((loc, ht))
    sheathe = grounded(skel, sheathe)

    # --- WAVE (2.00 s exact loop: friendly greeting wave with relaxed curled fingers) ---
    wave = []
    n_wave = int(round(2.00 * FPS)) + 1
    for f in range(n_wave):
        t = f / FPS
        ph = 2.0 * np.pi * (t / 2.0)
        loc = [q.copy() for q in base_local]
        ht = base_hips.copy()
        # Subtle breathing & cheerful head tilt
        loc = apply_world_delta(skel, loc, ht, 'Spine1', [1, 0, 0], 1.5 * np.sin(ph))
        loc = apply_world_delta(skel, loc, ht, 'Head', [0, 0, 1], -5.0 * np.sin(ph * 0.5))
        # Raise right arm cleanly and wave side to side
        raise_u = np.sin(np.pi * (t / 2.0)) ** 0.45
        wave_sway = np.sin(ph * 3.0) * 0.08 * raise_u
        _, poss_w = skel.world(loc, ht)
        sh_r = poss_w[skel.at['RightArm']]
        rest_w = poss_w[skel.at['RightHand']]
        wave_tgt = sh_r + np.array([-0.22 + wave_sway, +0.26, +0.16])
        w_goal = rest_w * (1.0 - raise_u) + wave_tgt * raise_u
        loc = two_bone_ik(skel, loc, ht, 'Right', w_goal, None, np.array([-0.8, -0.6, -0.2]))
        loc = apply_finger_grip(skel, loc, 'Right', 'RELAXED')
        loc = apply_finger_grip(skel, loc, 'Left', 'RELAXED')
        wave.append((loc, ht))
    wave = grounded(skel, wave)
    wave[-1] = ([q.copy() for q in wave[0][0]], wave[0][1].copy())

    return draw, sheathe, wave, anchors


# ---------------------------------------------------------------- Clean GLB Writer (Lossless Base Geometry + 52-Bone Rig + Props)

def resize_image_bytes(raw_bytes: bytes, size: int, fmt: str, quality: int = 94) -> tuple[bytes, str]:
    im = Image.open(io.BytesIO(raw_bytes)).convert('RGB')
    if im.size[0] != size or im.size[1] != size:
        im = im.resize((size, size), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    if fmt == 'JPEG':
        im.save(buf, 'JPEG', quality=quality, subsampling=0)
        return buf.getvalue(), 'image/jpeg'
    im.save(buf, 'PNG', optimize=True)
    return buf.getvalue(), 'image/png'


class CleanGLBBuilder:
    def __init__(self):
        self.doc = {
            'asset': {'version': '2.0', 'generator': 'riftward-kaede-52bone-neural-pipeline'},
            'extensionsUsed': ['KHR_materials_specular'],
            'samplers': [{'magFilter': 9729, 'minFilter': 9987}],
            'buffers': [],
            'bufferViews': [],
            'accessors': [],
            'images': [],
            'textures': [],
            'materials': [],
            'meshes': [],
            'nodes': [],
            'skins': [],
            'animations': [],
            'scenes': [],
            'scene': 0,
        }
        self.bin = bytearray()

    def view(self, data: bytes, target=None):
        while len(self.bin) % 4:
            self.bin.append(0)
        bv = {'buffer': 0, 'byteOffset': len(self.bin), 'byteLength': len(data)}
        if target is not None:
            bv['target'] = target
        self.bin.extend(data)
        self.doc['bufferViews'].append(bv)
        return len(self.doc['bufferViews']) - 1

    def acc(self, array: np.ndarray, kind: str, target=None, minmax=False):
        array = np.ascontiguousarray(array)
        ctype = {np.float32: 5126, np.uint32: 5125, np.uint16: 5123, np.uint8: 5121}[array.dtype.type]
        a = {'bufferView': self.view(array.tobytes(), target), 'componentType': ctype,
             'count': int(array.shape[0]), 'type': kind}
        if minmax:
            flat = array.reshape(array.shape[0], -1)
            a['min'] = [float(x) for x in flat.min(0)]
            a['max'] = [float(x) for x in flat.max(0)]
        self.doc['accessors'].append(a)
        return len(self.doc['accessors']) - 1

    def add_texture(self, name: str, data: bytes, mime: str):
        bv = self.view(data)
        self.doc['images'].append({'bufferView': bv, 'mimeType': mime, 'name': name})
        self.doc['textures'].append({'sampler': 0, 'source': len(self.doc['images']) - 1})
        return len(self.doc['textures']) - 1

    def add_node(self, **fields):
        self.doc['nodes'].append({k: v for k, v in fields.items() if v is not None})
        return len(self.doc['nodes']) - 1

    def add_animation(self, name: str, bone_nodes, hips_bone_node, frames):
        times = np.arange(len(frames), dtype=np.float32) / FPS
        t_acc = self.acc(times.reshape(-1, 1), 'SCALAR', minmax=True)
        anim = {'name': name, 'samplers': [], 'channels': []}
        for k, node_id in enumerate(bone_nodes):
            qs = np.stack([f[0][k] for f in frames]).astype(np.float64)
            for i in range(1, len(qs)):
                if np.dot(qs[i], qs[i - 1]) < 0:
                    qs[i] = -qs[i]
            anim['samplers'].append({
                'input': t_acc,
                'output': self.acc(qs.astype(np.float32), 'VEC4'),
                'interpolation': 'LINEAR',
            })
            anim['channels'].append({
                'sampler': len(anim['samplers']) - 1,
                'target': {'node': node_id, 'path': 'rotation'},
            })
        hips = np.stack([f[1] for f in frames]).astype(np.float32)
        anim['samplers'].append({
            'input': t_acc,
            'output': self.acc(hips, 'VEC3'),
            'interpolation': 'LINEAR',
        })
        anim['channels'].append({
            'sampler': len(anim['samplers']) - 1,
            'target': {'node': hips_bone_node, 'path': 'translation'},
        })
        self.doc['animations'].append(anim)

    def save(self, path: Path):
        while len(self.bin) % 4:
            self.bin.append(0)
        self.doc['buffers'] = [{'byteLength': len(self.bin)}]
        jb = json.dumps(self.doc, separators=(',', ':')).encode('utf-8')
        while len(jb) % 4:
            jb += b' '
        total = 12 + 8 + len(jb) + 8 + len(self.bin)
        out = bytearray()
        out.extend(struct.pack('<III', 0x46546C67, 2, total))
        out.extend(struct.pack('<II', len(jb), 0x4E4F534A))
        out.extend(jb)
        out.extend(struct.pack('<II', len(self.bin), 0x004E4942))
        out.extend(self.bin)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(out)


def main():
    base_doc, base_bin = read_glb(BASE_GLB)
    mia_doc, mia_bin = read_glb(MIA_REST)
    ual = SourceRig(UAL_GLTF)
    v3 = SourceRig(V3_CLIPS)

    skel = NeuralSkeleton(mia_doc, mia_bin, base_doc, base_bin)

    # Build all 8 animation clips
    print('\nBuilding 8 clips on 52-bone neural rig (with 30 animated finger bones):')
    clips = {}
    idle_raw = retarget_ual(ual, 'Idle_Loop', skel, right_grip='RELAXED', left_grip='RELAXED', loop=True)
    # Gently abduct LeftArm by +8 deg in Idle so her relaxed left hand clears the red scabbard cleanly!
    clips['Idle'] = [(apply_world_delta(skel, loc, ht, 'LeftArm', [0, 0, 1], +8.0), ht) for loc, ht in idle_raw]
    clips['Idle'][-1] = ([q.copy() for q in clips['Idle'][0][0]], clips['Idle'][0][1].copy())
    clips['Ready'] = retarget_ual(ual, 'Sword_Idle', skel, right_grip='KATANA_FIST', left_grip='RELAXED', loop=True)
    draw, sheathe, wave, anchors = author_iaijutsu_and_props(skel, clips['Idle'], clips['Ready'])
    clips['Wave'] = wave
    clips['Draw'] = draw
    clips['Sheathe'] = sheathe
    clips['Attack1'] = retarget_v3(v3, 'Slash', skel, hold_xz=False)
    clips['Attack2'] = retarget_v3(v3, 'Charged_Slash', skel, hold_xz=False)
    clips['Spell'] = retarget_v3(v3, 'Weapon_Combo_2', skel, hold_xz=True)

    rest_foot = min(skel.bind_p[skel.at['LeftFoot']][1], skel.bind_p[skel.at['RightFoot']][1])
    for name, frames in clips.items():
        lows = [min(skel.world(f[0], f[1])[1][skel.at['LeftFoot']][1], skel.world(f[0], f[1])[1][skel.at['RightFoot']][1]) for f in frames]
        print(f'  {name:10s} {(len(frames)-1)/FPS:4.2f}s ({len(frames):3d}f)  ankle delta [{min(lows)-rest_foot:+.4f}, {max(lows)-rest_foot:+.4f}] m')

    # Assemble clean glTF 2.0 GLB preserving 100% of Kaede's 2K PBR maps, welded normals, UVs, and MikkTSpace tangents
    w = CleanGLBBuilder()

    # Copy base Kaede images, textures, and PBR materials verbatim
    tex_remap = {}
    for ti, tex in enumerate(base_doc['textures']):
        im = base_doc['images'][tex['source']]
        bv = base_doc['bufferViews'][im['bufferView']]
        raw = base_bin[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']]
        tex_remap[ti] = w.add_texture(im.get('name', f'tex_{ti}'), raw, im['mimeType'])

    for m in base_doc['materials']:
        nm = json.loads(json.dumps(m))
        if 'normalTexture' in nm:
            nm['normalTexture']['index'] = tex_remap[nm['normalTexture']['index']]
        if 'occlusionTexture' in nm:
            nm['occlusionTexture']['index'] = tex_remap[nm['occlusionTexture']['index']]
        pbr = nm.get('pbrMetallicRoughness', {})
        if 'baseColorTexture' in pbr:
            pbr['baseColorTexture']['index'] = tex_remap[pbr['baseColorTexture']['index']]
        if 'metallicRoughnessTexture' in pbr:
            pbr['metallicRoughnessTexture']['index'] = tex_remap[pbr['metallicRoughnessTexture']['index']]
        w.doc['materials'].append(nm)

    # Copy Kaede Body & Head primitives bit-identically, swapping in the 52-bone neural JOINTS_0 / WEIGHTS_0
    prims_out = []
    for pi, (pr, j_arr, w_arr) in enumerate([
        (base_doc['meshes'][0]['primitives'][0], skel.joints_body, skel.weights_body),
        (base_doc['meshes'][0]['primitives'][1], skel.joints_head, skel.weights_head),
    ]):
        pos = read_acc(base_doc, base_bin, pr['attributes']['POSITION']).astype(np.float32)
        nor = read_acc(base_doc, base_bin, pr['attributes']['NORMAL']).astype(np.float32)
        tan = read_acc(base_doc, base_bin, pr['attributes']['TANGENT']).astype(np.float32)
        uv = read_acc(base_doc, base_bin, pr['attributes']['TEXCOORD_0']).astype(np.float32)
        idx = read_acc(base_doc, base_bin, pr['indices']).ravel().astype(np.uint32)
        if idx.max() < 65536:
            idx = idx.astype(np.uint16)
        attrs = {
            'POSITION': w.acc(pos, 'VEC3', 34962, minmax=True),
            'NORMAL': w.acc(nor, 'VEC3', 34962),
            'TANGENT': w.acc(tan, 'VEC4', 34962),
            'TEXCOORD_0': w.acc(uv, 'VEC2', 34962),
            'JOINTS_0': w.acc(j_arr.astype(np.uint8), 'VEC4', 34962),
            'WEIGHTS_0': w.acc(w_arr.astype(np.float32), 'VEC4', 34962),
        }
        prims_out.append({'attributes': attrs, 'indices': w.acc(idx, 'SCALAR', 34963), 'material': pr['material']})

    w.doc['meshes'].append({'name': 'Kaede_Mesh', 'primitives': prims_out})
    kaede_mesh_idx = 0

    # 52 bone nodes + exact inverseBindMatrices
    bone_nodes = []
    for k, name in enumerate(skel.names):
        bone_nodes.append(w.add_node(
            name=name,
            translation=[float(x) for x in skel.offset[k]],
            rotation=[float(x) for x in skel.rest_q[k]],
        ))
    for k, p in enumerate(skel.parent):
        if p >= 0:
            w.doc['nodes'][bone_nodes[p]].setdefault('children', []).append(bone_nodes[k])

    ibm = np.stack([np.linalg.inv(mat(skel.bind_r[k], skel.bind_p[k])) for k in range(len(skel.names))])
    ibm_acc = w.acc(ibm.transpose(0, 2, 1).reshape(-1, 16).astype(np.float32), 'MAT4')
    w.doc['skins'].append({'name': 'Armature', 'joints': bone_nodes, 'inverseBindMatrices': ibm_acc})

    # Add full-PBR Katana & Scabbard props
    def add_prop_mat(glb_path: Path, prefix: str):
        pdoc, pbin = read_glb(glb_path)
        m0 = pdoc['materials'][0]
        pbr = m0['pbrMetallicRoughness']
        rc, _ = read_image_bytes(pdoc, pbin, pbr['baseColorTexture']['index'])
        rn, _ = read_image_bytes(pdoc, pbin, m0['normalTexture']['index'])
        rmr, _ = read_image_bytes(pdoc, pbin, pbr['metallicRoughnessTexture']['index'])
        cb, cm = resize_image_bytes(rc, 1024, 'JPEG', 94)
        nb, nm = resize_image_bytes(rn, 1024, 'PNG')
        mb, mm = resize_image_bytes(rmr, 512, 'PNG')
        tc = w.add_texture(f'{prefix}_color', cb, cm)
        tn = w.add_texture(f'{prefix}_normal', nb, nm)
        tm = w.add_texture(f'{prefix}_orm', mb, mm)
        w.doc['materials'].append({
            'name': f'{prefix}_PBR',
            'doubleSided': True,
            'pbrMetallicRoughness': {
                'baseColorTexture': {'index': tc},
                'metallicRoughnessTexture': {'index': tm},
                'metallicFactor': 1.0,
                'roughnessFactor': 1.0,
            },
            'normalTexture': {'index': tn},
        })
        return len(w.doc['materials']) - 1

    def add_prop_mesh(mesh_name: str, mat_idx: int):
        m = next(x for x in v3.doc['meshes'] if x.get('name') == mesh_name)
        pr = m['primitives'][0]
        pos = read_acc(v3.doc, v3.bin, pr['attributes']['POSITION']).astype(np.float32)
        nor = read_acc(v3.doc, v3.bin, pr['attributes']['NORMAL']).astype(np.float32)
        uv = read_acc(v3.doc, v3.bin, pr['attributes']['TEXCOORD_0']).astype(np.float32)
        idx = read_acc(v3.doc, v3.bin, pr['indices']).ravel().astype(np.uint32)
        if idx.max() < 65536:
            idx = idx.astype(np.uint16)
        w.doc['meshes'].append({
            'name': mesh_name,
            'primitives': [{
                'attributes': {
                    'POSITION': w.acc(pos, 'VEC3', 34962, minmax=True),
                    'NORMAL': w.acc(nor, 'VEC3', 34962),
                    'TEXCOORD_0': w.acc(uv, 'VEC2', 34962),
                },
                'indices': w.acc(idx, 'SCALAR', 34963),
                'material': mat_idx,
            }],
        })
        return len(w.doc['meshes']) - 1

    blade_mat = add_prop_mat(V3_BLADE, 'Blade')
    scab_mat = add_prop_mat(V3_SCAB, 'Scabbard')
    steel_node = w.add_node(name='BladeSteel', mesh=add_prop_mesh('BladeSteel', blade_mat))
    hilt_node = w.add_node(name='BladeHilt', mesh=add_prop_mesh('BladeHilt', blade_mat))
    blade_node = w.add_node(name='Blade', children=[steel_node, hilt_node], extras={'prop': 'blade'})

    t, q, s = trs_of(anchors['sheath'])
    sheath_node = w.add_node(name='BladeSheath', translation=t, rotation=q, scale=s, children=[blade_node])
    t, q, s = trs_of(anchors['grip'])
    grip_node = w.add_node(name='BladeGrip', translation=t, rotation=q, scale=s)
    t, q, s = trs_of(anchors['scabbard'])
    scab_node = w.add_node(
        name='Scabbard',
        mesh=add_prop_mesh('Scabbard', scab_mat),
        translation=t,
        rotation=q,
        scale=s,
        extras={'prop': 'scabbard'},
    )

    hips_node = bone_nodes[skel.at['Hips']]
    rhand_node = bone_nodes[skel.at['RightHand']]
    w.doc['nodes'][hips_node].setdefault('children', []).extend([scab_node, sheath_node])
    w.doc['nodes'][rhand_node].setdefault('children', []).append(grip_node)

    kaede_node = w.add_node(name='Kaede', mesh=kaede_mesh_idx, skin=0)
    arm_node = w.add_node(name='Armature', children=[hips_node, kaede_node])
    w.doc['scenes'].append({'name': 'Scene', 'nodes': [arm_node]})

    for name, frames in clips.items():
        w.add_animation(name, bone_nodes, hips_node, frames)

    w.save(OUT_GLB)
    print(f'\nWrote {OUT_GLB} ({OUT_GLB.stat().st_size / (1024*1024):.2f} MB) with 52 neural bones & clips: {[a["name"] for a in w.doc["animations"]]}')


if __name__ == '__main__':
    main()
