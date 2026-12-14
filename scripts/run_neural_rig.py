#!/usr/bin/env python3
"""Exports clean unrigged 35k geometry from work/kaede_base.glb and runs BOTH
CVPR 2025 Make-It-Animatable (52-bone Mixamo + full fingers on A10G GPU)
and SIGGRAPH 2025 UniRig via their public Gradio APIs.
"""
import json
import mimetypes
import struct
import urllib.request
import uuid
from pathlib import Path

import numpy as np

ROOT = Path('/root/.t3/projects/openjam')
BASE_GLB = ROOT / 'work' / 'kaede_base.glb'
MESH_ONLY = ROOT / 'work' / 'kaede_mesh_only.glb'


def read_glb(path: Path):
    data = path.read_bytes()
    n = struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:20 + n].decode('utf-8'))
    start = 20 + n + 8
    blen = struct.unpack_from('<I', data, start - 8)[0]
    return doc, data[start:start + blen]


def read_acc(doc, b, idx):
    COMP = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
    NCOMP = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
    a = doc['accessors'][idx]
    v = doc['bufferViews'][a['bufferView']]
    off = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    dt = np.dtype(COMP[a['componentType']])
    k = NCOMP[a['type']]
    return np.frombuffer(b, dt, count=a['count'] * k, offset=off).reshape(a['count'], k).copy()


def export_clean_mesh_only():
    """Merge Body + Head primitives into one clean unrigged geometry-only GLB
    preserving exact vertex positions & welded normals."""
    doc, b = read_glb(BASE_GLB)
    pos_list, nor_list, idx_list = [], [], []
    v_off = 0
    for pr in doc['meshes'][0]['primitives']:
        p = read_acc(doc, b, pr['attributes']['POSITION']).astype(np.float32)
        n = read_acc(doc, b, pr['attributes']['NORMAL']).astype(np.float32)
        i = read_acc(doc, b, pr['indices']).ravel().astype(np.uint32) + v_off
        pos_list.append(p)
        nor_list.append(n)
        idx_list.append(i)
        v_off += len(p)
    pos = np.ascontiguousarray(np.vstack(pos_list), dtype=np.float32)
    nor = np.ascontiguousarray(np.vstack(nor_list), dtype=np.float32)
    idx = np.ascontiguousarray(np.concatenate(idx_list), dtype=np.uint32)

    bin_buf = bytearray()
    bvs, accs = [], []

    def add_arr(arr, kind, target, minmax=False):
        while len(bin_buf) % 4:
            bin_buf.append(0)
        off = len(bin_buf)
        raw = arr.tobytes()
        bin_buf.extend(raw)
        bvs.append({'buffer': 0, 'byteOffset': off, 'byteLength': len(raw), 'target': target})
        ctype = 5126 if arr.dtype == np.float32 else 5125
        a = {'bufferView': len(bvs) - 1, 'componentType': ctype, 'count': int(arr.shape[0]), 'type': kind}
        if minmax:
            a['min'] = [float(x) for x in arr.min(0)]
            a['max'] = [float(x) for x in arr.max(0)]
        accs.append(a)
        return len(accs) - 1

    p_acc = add_arr(pos, 'VEC3', 34962, minmax=True)
    n_acc = add_arr(nor, 'VEC3', 34962, minmax=False)
    i_acc = add_arr(idx, 'SCALAR', 34963, minmax=False)

    while len(bin_buf) % 4:
        bin_buf.append(0)

    out_doc = {
        'asset': {'version': '2.0', 'generator': 'kaede-neural-rig-prep'},
        'scene': 0,
        'scenes': [{'nodes': [0]}],
        'nodes': [{'name': 'Kaede', 'mesh': 0}],
        'meshes': [{
            'name': 'Kaede',
            'primitives': [{'attributes': {'POSITION': p_acc, 'NORMAL': n_acc}, 'indices': i_acc}],
        }],
        'buffers': [{'byteLength': len(bin_buf)}],
        'bufferViews': bvs,
        'accessors': accs,
    }
    jb = json.dumps(out_doc, separators=(',', ':')).encode('utf-8')
    while len(jb) % 4:
        jb += b' '
    total = 12 + 8 + len(jb) + 8 + len(bin_buf)
    out = bytearray()
    out.extend(struct.pack('<III', 0x46546C67, 2, total))
    out.extend(struct.pack('<II', len(jb), 0x4E4F534A))
    out.extend(jb)
    out.extend(struct.pack('<II', len(bin_buf), 0x004E4942))
    out.extend(bin_buf)
    MESH_ONLY.write_bytes(out)
    print(f'Wrote {MESH_ONLY} ({len(out)/1024:.1f} KB, verts={len(pos)}, tris={len(idx)//3})')


def gradio_upload(base_url: str, path: Path) -> str:
    boundary = uuid.uuid4().hex
    fname = path.name
    data = path.read_bytes()
    body = (
        f'--{boundary}\r\n'
        f'Content-Disposition: form-data; name="files"; filename="{fname}"\r\n'
        f'Content-Type: application/octet-stream\r\n\r\n'
    ).encode('utf-8') + data + f'\r\n--{boundary}--\r\n'.encode('utf-8')
    req = urllib.request.Request(
        f'{base_url}/gradio_api/upload',
        data=body,
        headers={'Content-Type': f'multipart/form-data; boundary={boundary}', 'User-Agent': 'curl/8.0'},
    )
    with urllib.request.urlopen(req, timeout=60) as r:
        paths = json.loads(r.read().decode('utf-8'))
    return paths[0]


def gradio_call(base_url: str, endpoint: str, data_list: list, timeout=300):
    payload = json.dumps({'data': data_list}).encode('utf-8')
    req = urllib.request.Request(
        f'{base_url}/gradio_api/call{endpoint}',
        data=payload,
        headers={'Content-Type': 'application/json', 'User-Agent': 'curl/8.0'},
    )
    with urllib.request.urlopen(req, timeout=60) as r:
        ev = json.loads(r.read().decode('utf-8'))['event_id']
    print(f'  [{base_url}] {endpoint} event_id={ev}')

    sse_req = urllib.request.Request(
        f'{base_url}/gradio_api/call{endpoint}/{ev}',
        headers={'Accept': 'text/event-stream', 'User-Agent': 'curl/8.0'},
    )
    event_type = None
    with urllib.request.urlopen(sse_req, timeout=timeout) as r:
        for raw_line in r:
            line = raw_line.decode('utf-8', 'replace').strip()
            if not line:
                continue
            if line.startswith('event:'):
                event_type = line[6:].strip()
            elif line.startswith('data:'):
                payload_str = line[5:].strip()
                if event_type == 'complete':
                    return json.loads(payload_str)
                elif event_type == 'error':
                    raise RuntimeError(f'Gradio error: {payload_str}')
                elif event_type == 'heartbeat':
                    pass
                else:
                    print(f'    sse [{event_type}]: {payload_str[:160]}')
    raise RuntimeError('SSE stream ended without complete event')


def download_file_obj(base_url: str, obj, out_path: Path):
    if not obj:
        return False
    url = None
    if isinstance(obj, dict):
        url = obj.get('url') or (f"{base_url}/gradio_api/file={obj['path']}" if obj.get('path') else None)
    elif isinstance(obj, str):
        url = obj if obj.startswith('http') else f'{base_url}/gradio_api/file={obj}'
    if not url:
        return False
    req = urllib.request.Request(url, headers={'User-Agent': 'curl/8.0'})
    with urllib.request.urlopen(req, timeout=120) as r:
        raw = r.read()
    out_path.write_bytes(raw)
    print(f'  downloaded -> {out_path} ({len(raw)/1024:.1f} KB)')
    return True


def run_make_it_animatable():
    base = 'https://jasongzy-make-it-animatable.hf.space'
    print('\n=== Running Make-It-Animatable (52-bone Mixamo + Fingers, A-pose, Use Normal=True) ===')
    remote_path = gradio_upload(base, MESH_ONLY)
    file_data = {'path': remote_path, 'meta': {'_type': 'gradio.FileData'}}

    # Grab exact default animation file from /gradio_api/info so schema matches
    info = json.loads(urllib.request.urlopen(f'{base}/gradio_api/info', timeout=20).read())
    default_anim = info['named_endpoints']['/pipeline']['parameters'][10]['parameter_default']

    # /pipeline params:
    # 0: Input 3D Model
    # 1: No Fingers -> False (INCLUDE ALL 30 FINGER BONES!)
    # 2: Input Rest Pose -> 'A-pose'
    # 3: Input Rest Parts -> []
    # 4: Input is GS -> False
    # 5: Opacity Threshold -> 0.01
    # 6: Use Normal -> True
    # 7: Weight Post-Processing -> True
    # 8: Bone Name -> 'LeftArm'
    # 9: Reset to Rest -> False (preserve our exact A-pose geometry!)
    # 10: Animation File -> default_anim
    # 11: Retarget -> True
    # 12: In Place -> True
    res = gradio_call(base, '/pipeline', [
        file_data, False, 'A-pose', [], False, 0.01, True, True, 'LeftArm', False, default_anim, True, True
    ], timeout=300)
    print(f'  MIA returned {len(res)} outputs')
    for idx, item in enumerate(res):
        if isinstance(item, dict):
            print(f'    out[{idx}]: {item.get("orig_name") or item.get("path")}')
    # out[5], out[6] = Rest Pose (Model3d); out[7], out[8] = Animatable Model (Model3d, File)
    if len(res) >= 9:
        for idx, stem in [(5, 'kaede_mia_rest5'), (6, 'kaede_mia_rest6'), (7, 'kaede_mia_anim7'), (8, 'kaede_mia_anim_file')]:
            item = res[idx]
            if isinstance(item, dict) and item.get('path'):
                ext = Path(item['path']).suffix or '.glb'
                download_file_obj(base, item, ROOT / 'work' / f'{stem}{ext}')


def run_unirig():
    base = 'https://jasongzy-unirig.hf.space'
    print('\n=== Running UniRig (SIGGRAPH 2025 VAST-AI neural rigger) ===')
    remote_path = gradio_upload(base, MESH_ONLY)
    file_data = {'path': remote_path, 'meta': {'_type': 'gradio.FileData'}}
    res = gradio_call(base, '/process_pipeline', [file_data, 'glb'], timeout=300)
    print(f'  UniRig returned {len(res)} outputs: {res}')
    if res and isinstance(res[0], dict):
        ext = Path(res[0].get('path', 'out.glb')).suffix or '.glb'
        download_file_obj(base, res[0], ROOT / 'work' / f'kaede_unirig{ext}')


if __name__ == '__main__':
    export_clean_mesh_only()
    try:
        run_make_it_animatable()
    except Exception as e:
        print('MIA failed:', e)
    try:
        run_unirig()
    except Exception as e:
        print('UniRig failed:', e)
