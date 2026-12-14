#!/usr/bin/env python3
"""Attaches the baked CC0 Victorian Revolver (`work/victorian_revolver_baked.glb`) cleanly
as a child node `Revolver` (`extras.prop = true`) under `mixamorig:RightHand` inside
`public/models/juno-v2.glb`, and gently curls Juno's right-hand glove fingers around the
walnut grip using length-preserving constant-curvature bending.

Reads from `work/juno_v2_nogun.glb` so repeated tweaks never double-curl or duplicate nodes.
"""
import json
import math
import shutil
import struct
from pathlib import Path

import numpy as np

import reanimate_v2_heroes as r

ROOT = Path('/root/.t3/projects/openjam')
WORK = ROOT / 'work'
NOGUN_GLB = WORK / 'juno_v2_nogun.glb'
REV_GLB = WORK / 'victorian_revolver_baked.glb'
OUT_GLB = ROOT / 'public' / 'models' / 'juno-v2.glb'


def curl_juno_right_hand(doc: dict, binary: bytearray):
    """Curl Juno's right-hand fingers gently around the walnut grip in RightHand local space,
    preserving exact finger length, UVs, and skin weights."""
    sk = r.V2HeroSkeleton(doc, bytes(binary))
    rh_idx = sk.at['RightHand']
    ibms = r.read_acc(doc, bytes(binary), doc['skins'][0]['inverseBindMatrices']).reshape(-1, 4, 4)
    ibm_rh = ibms[rh_idx].T  # col-major -> row-major (mesh space -> RightHand bone-local)
    inv_ibm_rh = np.linalg.inv(ibm_rh)  # RightHand bone-local -> mesh space
    rot_m2l = ibm_rh[:3, :3]
    rot_l2m = inv_ibm_rh[:3, :3]

    prim = doc['meshes'][0]['primitives'][0]
    pos_acc_i = prim['attributes']['POSITION']
    nrm_acc_i = prim['attributes']['NORMAL']
    jnt = r.read_acc(doc, bytes(binary), prim['attributes']['JOINTS_0'])
    wgt = r.read_acc(doc, bytes(binary), prim['attributes']['WEIGHTS_0'])
    rh_w = np.where(jnt == rh_idx, wgt, 0.0).sum(axis=1)

    pos = r.read_acc(doc, bytes(binary), pos_acc_i).astype(np.float64)
    nrm = r.read_acc(doc, bytes(binary), nrm_acc_i).astype(np.float64)

    y_knuckle = 0.086
    x_knuckle = 0.008
    l_finger = 0.076

    moved = 0
    for i in range(len(pos)):
        w = float(rh_w[i])
        if w < 0.25:
            continue
        p_h = np.array([pos[i, 0], pos[i, 1], pos[i, 2], 1.0])
        loc = (ibm_rh @ p_h)[:3]
        lx, ly, lz = float(loc[0]), float(loc[1]), float(loc[2])

        # Exclude wrist/palm (ly <= y_knuckle) and thumb bulb (lx < -0.028 and ly < 0.118)
        dy = ly - y_knuckle
        if dy <= 0.0:
            continue
        if lx < -0.028 and ly < 0.118 and lz > 0.032:
            continue

        # Smooth wider blend between index finger (48 deg on trigger) and lower 3 fingers (124 deg on walnut grip)
        # so zero mesh sliver pinches between the index and middle finger!
        idx_blend = np.clip((lz - 0.024) / 0.026, 0.0, 1.0)
        total_deg = 124.0 * (1.0 - idx_blend) + 48.0 * idx_blend
        # Smooth ramp on weight so boundary verts at wrist/thumb never crease
        eff = np.clip((w - 0.25) / 0.55, 0.0, 1.0)
        total_rad = math.radians(total_deg) * eff

        kappa = total_rad / l_finger
        if abs(kappa) < 1e-6:
            continue
        phi = kappa * dy
        dx = lx - x_knuckle
        xc = -(1.0 - math.cos(phi)) / kappa
        yc = math.sin(phi) / kappa
        nx = x_knuckle + xc + dx * math.cos(phi)
        ny = y_knuckle + yc + dx * math.sin(phi)

        new_loc = np.array([nx, ny, lz, 1.0])
        new_pos = (inv_ibm_rh @ new_loc)[:3]
        pos[i] = new_pos

        # Rotate normal by +phi around bone-local +Z
        ln = rot_m2l @ nrm[i]
        c, s = math.cos(phi), math.sin(phi)
        ln2 = np.array([ln[0] * c - ln[1] * s, ln[0] * s + ln[1] * c, ln[2]])
        mn2 = rot_l2m @ ln2
        nn = np.linalg.norm(mn2)
        if nn > 1e-9:
            nrm[i] = mn2 / nn
        moved += 1

    # Write modified POSITION and NORMAL back into interleaved/non-interleaved bufferView cleanly!
    def write_acc_vec3(acc_i: int, arr: np.ndarray):
        a = doc['accessors'][acc_i]
        v = doc['bufferViews'][a['bufferView']]
        base = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        stride = v.get('byteStride') or 12
        arr32 = np.ascontiguousarray(arr.astype(np.float32))
        if stride == 12:
            raw = arr32.tobytes()
            binary[base:base + len(raw)] = raw
        else:
            for idx in range(len(arr32)):
                off = base + idx * stride
                binary[off:off + 12] = arr32[idx].tobytes()
        if 'min' in a:
            a['min'] = [float(x) for x in arr32.min(0)]
            a['max'] = [float(x) for x in arr32.max(0)]

    write_acc_vec3(pos_acc_i, pos)
    write_acc_vec3(nrm_acc_i, nrm)
    print(f'Curled {moved} Juno right-hand finger vertices around grip.')


def curl_juno_left_hand(doc: dict, binary: bytearray):
    """Softly curl Juno's left support hand fingers (~76 deg) into a natural cupped pistol-support hand
    that wraps cleanly around her right knuckles & walnut grip (and looks relaxed in Idle too!)."""
    sk = r.V2HeroSkeleton(doc, bytes(binary))
    lh_idx = sk.at['LeftHand']
    ibms = r.read_acc(doc, bytes(binary), doc['skins'][0]['inverseBindMatrices']).reshape(-1, 4, 4)
    ibm_lh = ibms[lh_idx].T
    inv_ibm_lh = np.linalg.inv(ibm_lh)
    rot_m2l = ibm_lh[:3, :3]
    rot_l2m = inv_ibm_lh[:3, :3]

    prim = doc['meshes'][0]['primitives'][0]
    pos_acc_i = prim['attributes']['POSITION']
    nrm_acc_i = prim['attributes']['NORMAL']
    jnt = r.read_acc(doc, bytes(binary), prim['attributes']['JOINTS_0'])
    wgt = r.read_acc(doc, bytes(binary), prim['attributes']['WEIGHTS_0'])
    lh_w = np.where(jnt == lh_idx, wgt, 0.0).sum(axis=1)

    pos = r.read_acc(doc, bytes(binary), pos_acc_i).astype(np.float64)
    nrm = r.read_acc(doc, bytes(binary), nrm_acc_i).astype(np.float64)

    y_knuckle = 0.094
    x_knuckle = -0.008
    l_finger = 0.080

    moved = 0
    for i in range(len(pos)):
        w = float(lh_w[i])
        if w < 0.25:
            continue
        p_h = np.array([pos[i, 0], pos[i, 1], pos[i, 2], 1.0])
        loc = (ibm_lh @ p_h)[:3]
        lx, ly, lz = float(loc[0]), float(loc[1]), float(loc[2])

        dy = ly - y_knuckle
        if dy <= 0.0:
            continue
        # Protect left thumb (protrudes into +X local for ly < 0.120)
        if lx > 0.024 and ly < 0.120:
            continue

        eff = np.clip((w - 0.25) / 0.55, 0.0, 1.0)
        total_rad = math.radians(122.0) * eff
        kappa = total_rad / l_finger
        if abs(kappa) < 1e-6:
            continue
        # LeftHand palm faces +X local -> bend +Y fingertips tightly into +X palm (rotation by -phi around +Z)
        # Also pull splayed fingers gently together along Z so they form a clean compact support fist (no claw gaps!).
        phi = kappa * dy
        dx = lx - x_knuckle
        xc = +(1.0 - math.cos(phi)) / kappa
        yc = math.sin(phi) / kappa
        nx = x_knuckle + xc + dx * math.cos(phi)
        ny = y_knuckle + yc - dx * math.sin(phi)
        splay_close = 0.42 * np.clip(dy / l_finger, 0.0, 1.0) * eff
        nz = lz + (-0.008 - lz) * splay_close

        new_loc = np.array([nx, ny, nz, 1.0])
        pos[i] = (inv_ibm_lh @ new_loc)[:3]

        ln = rot_m2l @ nrm[i]
        c, s = math.cos(-phi), math.sin(-phi)
        ln2 = np.array([ln[0] * c - ln[1] * s, ln[0] * s + ln[1] * c, ln[2]])
        mn2 = rot_l2m @ ln2
        nn = np.linalg.norm(mn2)
        if nn > 1e-9:
            nrm[i] = mn2 / nn
        moved += 1

    def write_acc_vec3(acc_i: int, arr: np.ndarray):
        a = doc['accessors'][acc_i]
        v = doc['bufferViews'][a['bufferView']]
        base = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        stride = v.get('byteStride') or 12
        arr32 = np.ascontiguousarray(arr.astype(np.float32))
        if stride == 12:
            raw = arr32.tobytes()
            binary[base:base + len(raw)] = raw
        else:
            for idx in range(len(arr32)):
                off = base + idx * stride
                binary[off:off + 12] = arr32[idx].tobytes()
        if 'min' in a:
            a['min'] = [float(x) for x in arr32.min(0)]
            a['max'] = [float(x) for x in arr32.max(0)]

    write_acc_vec3(pos_acc_i, pos)
    write_acc_vec3(nrm_acc_i, nrm)
    print(f'Curled {moved} Juno left-hand support finger vertices.')


def fix_juno_torso_skin_weights(doc: dict, binary: bytearray):
    """Eliminate leaked LeftArm/RightArm (and low LeftShoulder/RightShoulder) skin weights on Juno's
    stomach/corset/ribcage (Meshy auto-rigging leaked up to 0.89 arm weight onto Y=1.10..1.30 |X|<0.11,
    which squeezed her waist flat whenever both arms raised forward!). Transfers leaked weights cleanly
    onto Spine/Spine1/Spine2 and renormalizes."""
    sk = r.V2HeroSkeleton(doc, bytes(binary))
    arm_ids = {sk.at[nm] for nm in ('LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm') if nm in sk.at}
    sh_ids = {sk.at[nm] for nm in ('LeftShoulder', 'RightShoulder') if nm in sk.at}
    sp0 = sk.at['Spine']
    sp1 = sk.at['Spine1']
    sp2 = sk.at['Spine2']

    prim = doc['meshes'][0]['primitives'][0]
    pos = r.read_acc(doc, bytes(binary), prim['attributes']['POSITION']).astype(np.float64)
    jnt_acc_i = prim['attributes']['JOINTS_0']
    wgt_acc_i = prim['attributes']['WEIGHTS_0']
    jnt = r.read_acc(doc, bytes(binary), jnt_acc_i).copy()
    wgt = r.read_acc(doc, bytes(binary), wgt_acc_i).astype(np.float64).copy()

    fixed = 0
    for i in range(len(pos)):
        x, y, z = float(pos[i, 0]), float(pos[i, 1]), float(pos[i, 2])
        ax = abs(x)
        if y < 1.02 or y > 1.34 or ax > 0.130:
            continue

        # Smooth mask: 1.0 strictly inside torso (|X| <= 0.098, Y <= 1.27), ramping smoothly to 0 across armpit/deltoid
        mx = 1.0 - np.clip((ax - 0.098) / 0.030, 0.0, 1.0)
        my_arm = 1.0 - np.clip((y - 1.27) / 0.065, 0.0, 1.0)
        my_sh = 1.0 - np.clip((y - 1.23) / 0.060, 0.0, 1.0)
        clean_arm = float(mx * my_arm)
        clean_sh = float(mx * my_sh)
        if clean_arm <= 0.01 and clean_sh <= 0.01:
            continue

        # Accumulate weights in a dict {joint_idx: weight}
        wmap = {}
        reassigned = 0.0
        for k in range(4):
            ji = int(jnt[i, k])
            wi = float(wgt[i, k])
            if wi <= 0.0:
                continue
            if ji in arm_ids and clean_arm > 0.0:
                drop = wi * clean_arm
                reassigned += drop
                wi -= drop
            elif ji in sh_ids and clean_sh > 0.0:
                drop = wi * clean_sh
                reassigned += drop
                wi -= drop
            if wi > 1e-6:
                wmap[ji] = wmap.get(ji, 0.0) + wi

        if reassigned <= 1e-4:
            continue

        # Distribute reassigned weight smoothly along the spine based on vertex height Y
        if y < 1.15:
            t = np.clip((y - 1.06) / 0.09, 0.0, 1.0)
            wmap[sp0] = wmap.get(sp0, 0.0) + reassigned * (1.0 - t)
            wmap[sp1] = wmap.get(sp1, 0.0) + reassigned * t
        else:
            t = np.clip((y - 1.18) / 0.12, 0.0, 1.0)
            wmap[sp1] = wmap.get(sp1, 0.0) + reassigned * (1.0 - t)
            wmap[sp2] = wmap.get(sp2, 0.0) + reassigned * t

        # Keep top 4 weights and renormalize to sum == 1.0
        top4 = sorted(wmap.items(), key=lambda kv: -kv[1])[:4]
        s = sum(v for _, v in top4)
        jnt[i] = 0
        wgt[i] = 0.0
        for k, (ji, wi) in enumerate(top4):
            jnt[i, k] = ji
            wgt[i, k] = wi / s if s > 1e-9 else 0.0
        fixed += 1

    # Write modified JOINTS_0 and WEIGHTS_0 back into interleaved bufferView cleanly!
    def write_acc(acc_i: int, arr: np.ndarray, dtype):
        a = doc['accessors'][acc_i]
        v = doc['bufferViews'][a['bufferView']]
        base = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        arr_c = np.ascontiguousarray(arr.astype(dtype))
        elem_bytes = arr_c.shape[1] * arr_c.dtype.itemsize
        stride = v.get('byteStride') or elem_bytes
        if stride == elem_bytes:
            raw = arr_c.tobytes()
            binary[base:base + len(raw)] = raw
        else:
            for idx in range(len(arr_c)):
                off = base + idx * stride
                binary[off:off + elem_bytes] = arr_c[idx].tobytes()

    j_dt = r.COMP[doc['accessors'][jnt_acc_i]['componentType']]
    write_acc(jnt_acc_i, jnt, j_dt)
    write_acc(wgt_acc_i, wgt, np.float32)
    print(f'Cleaned leaked arm/shoulder skin weights on {fixed} Juno torso/stomach vertices.')


def merge_revolver_into_juno(juno_doc: dict, juno_bin: bytearray, rev_doc: dict, rev_bin: bytes):
    """Append all mesh/material/texture/image/accessor/bufferView resources from `rev_doc`
    into `juno_doc` and attach `Revolver` (`extras.prop = true`) under `mixamorig:RightHand`."""
    # Ensure EXT_texture_webp is declared
    for field in ('extensionsUsed', 'extensionsRequired'):
        exts = juno_doc.setdefault(field, [])
        for e in rev_doc.get(field, []):
            if e not in exts:
                exts.append(e)

    # 1. BufferViews
    bv_off = len(juno_doc['bufferViews'])
    for bv in rev_doc['bufferViews']:
        while len(juno_bin) % 4:
            juno_bin.append(0)
        src_off = bv.get('byteOffset', 0)
        ln = bv['byteLength']
        nbv = dict(bv)
        nbv['buffer'] = 0
        nbv['byteOffset'] = len(juno_bin)
        juno_bin.extend(rev_bin[src_off:src_off + ln])
        juno_doc['bufferViews'].append(nbv)

    # 2. Accessors
    acc_off = len(juno_doc['accessors'])
    for a in rev_doc['accessors']:
        na = dict(a)
        if 'bufferView' in na:
            na['bufferView'] += bv_off
        juno_doc['accessors'].append(na)

    # 3. Images
    img_off = len(juno_doc.get('images', []))
    juno_doc.setdefault('images', [])
    for im in rev_doc.get('images', []):
        nim = dict(im)
        if 'bufferView' in nim:
            nim['bufferView'] += bv_off
        juno_doc['images'].append(nim)

    # 4. Samplers
    smp_off = len(juno_doc.get('samplers', []))
    juno_doc.setdefault('samplers', [])
    for sm in rev_doc.get('samplers', []):
        juno_doc['samplers'].append(dict(sm))

    # 5. Textures
    tex_off = len(juno_doc.get('textures', []))
    juno_doc.setdefault('textures', [])
    for tx in rev_doc.get('textures', []):
        ntx = json.loads(json.dumps(tx))
        if 'source' in ntx:
            ntx['source'] += img_off
        if 'sampler' in ntx:
            ntx['sampler'] += smp_off
        if 'extensions' in ntx and 'EXT_texture_webp' in ntx['extensions']:
            ntx['extensions']['EXT_texture_webp']['source'] += img_off
        juno_doc['textures'].append(ntx)

    # 6. Materials
    mat_off = len(juno_doc.get('materials', []))
    juno_doc.setdefault('materials', [])
    for mt in rev_doc.get('materials', []):
        nmt = json.loads(json.dumps(mt))
        pbr = nmt.get('pbrMetallicRoughness', {})
        for k in ('baseColorTexture', 'metallicRoughnessTexture'):
            if k in pbr:
                pbr[k]['index'] += tex_off
        for k in ('normalTexture', 'occlusionTexture', 'emissiveTexture'):
            if k in nmt:
                nmt[k]['index'] += tex_off
        juno_doc['materials'].append(nmt)

    # 7. Meshes
    mesh_off = len(juno_doc['meshes'])
    for m in rev_doc['meshes']:
        nm = json.loads(json.dumps(m))
        for pr in nm['primitives']:
            pr['attributes'] = {k: v + acc_off for k, v in pr['attributes'].items()}
            if 'indices' in pr:
                pr['indices'] += acc_off
            if 'material' in pr:
                pr['material'] += mat_off
        juno_doc['meshes'].append(nm)

    # 8. Attach Revolver node under mixamorig:RightHand
    rh_node_id = next(i for i, nd in enumerate(juno_doc['nodes']) if nd.get('name') == 'mixamorig:RightHand')

    # Revolver normalized axes: +Z = muzzle, +Y = top/sight, +X = side
    # Juno's RightHand wrist is angled DOWN ~20 deg along the slanted walnut grip, so counter-pitch
    # the revolver +20 deg UP (`rot_axis([1,0,0], -20)`) to keep the barrel laser-level forward while
    # aligning knuckles & lower 3 fingers cleanly below the trigger guard and index finger on the trigger!
    R_base = np.array([
        [-1.0, 0.0, 0.0],
        [0.0, 0.0, 1.0],
        [0.0, 1.0, 0.0],
    ], dtype=float)
    R_fine = r.rot_axis([1, 0, 0], -20.0) @ r.rot_axis([0, 1, 0], -2.0)
    q_rev = r.m2q(r.ortho(R_base @ R_fine))

    muzzle_node_idx = len(juno_doc['nodes'])
    juno_doc['nodes'].append({
        'name': 'RevolverMuzzle',
        'translation': [0.0, 0.082, 0.292],
        'extras': {'prop': True},
    })

    rev_node_idx = len(juno_doc['nodes'])
    juno_doc['nodes'].append({
        'name': 'Revolver',
        'mesh': mesh_off,
        'translation': [-0.022, 0.078, 0.028],
        'rotation': [float(x) for x in q_rev],
        'scale': [1.0, 1.0, 1.0],
        'children': [muzzle_node_idx],
        'extras': {'prop': True},
    })
    juno_doc['nodes'][rh_node_id].setdefault('children', []).append(rev_node_idx)
    print(f'Attached Revolver (#{rev_node_idx}) + RevolverMuzzle (#{muzzle_node_idx}) under mixamorig:RightHand (#{rh_node_id})')


def write_glb(doc: dict, binary: bytearray, out_path: Path):
    while len(binary) % 4:
        binary.append(0)
    doc['buffers'] = [{'byteLength': len(binary)}]
    jb = json.dumps(doc, separators=(',', ':')).encode('utf-8')
    while len(jb) % 4:
        jb += b' '
    total = 12 + 8 + len(jb) + 8 + len(binary)
    out = bytearray()
    out.extend(struct.pack('<III', 0x46546C67, 2, total))
    out.extend(struct.pack('<II', len(jb), 0x4E4F534A))
    out.extend(jb)
    out.extend(struct.pack('<II', len(binary), 0x004E4942))
    out.extend(binary)
    out_path.write_bytes(out)
    print(f'Wrote {out_path} ({out_path.stat().st_size / (1024 * 1024):.2f} MB)')


def main():
    if not NOGUN_GLB.exists():
        shutil.copy2(OUT_GLB, NOGUN_GLB)
        print(f'Backed up clean no-gun Juno to {NOGUN_GLB}')

    juno_doc, juno_bin_ro = r.read_gltf_or_glb(NOGUN_GLB)
    rev_doc, rev_bin = r.read_gltf_or_glb(REV_GLB)
    juno_bin = bytearray(juno_bin_ro)

    fix_juno_torso_skin_weights(juno_doc, juno_bin)
    curl_juno_right_hand(juno_doc, juno_bin)
    curl_juno_left_hand(juno_doc, juno_bin)
    merge_revolver_into_juno(juno_doc, juno_bin, rev_doc, rev_bin)
    write_glb(juno_doc, juno_bin, OUT_GLB)


if __name__ == '__main__':
    main()
