#!/usr/bin/env python3
"""Downloads the full 52-bone (+30 finger bones!) neural-rigged Make-It-Animatable GLB/FBX
for our 35k Kaede by properly accumulating Gradio streaming diff updates."""
import json
import urllib.request
import uuid
from pathlib import Path

from scripts.run_neural_rig import MESH_ONLY, ROOT, download_file_obj, gradio_call, gradio_upload


def collect_paths(obj, found):
    if isinstance(obj, dict):
        if obj.get('path') and (obj.get('url') or obj.get('orig_name') or str(obj['path']).endswith(('.glb', '.fbx', '.obj', '.ply'))):
            found[obj['path']] = obj
        for v in obj.values():
            collect_paths(v, found)
    elif isinstance(obj, list):
        for v in obj:
            collect_paths(v, found)


def main():
    base = 'https://jasongzy-make-it-animatable.hf.space'
    cfg = json.loads(urllib.request.urlopen(f'{base}/config', timeout=15).read())
    fn_idx = next(d['id'] for d in cfg['dependencies'] if d.get('api_name') == 'pipeline')

    info = json.loads(urllib.request.urlopen(f'{base}/gradio_api/info', timeout=15).read())
    first_anim = info['named_endpoints']['/lambda_3']['parameters'][0]['type']['enum'][0]
    anim_file = gradio_call(base, '/lambda_3', [first_anim], timeout=60)[0]

    remote_path = gradio_upload(base, MESH_ONLY)
    file_data = {'path': remote_path, 'orig_name': 'kaede_mesh_only.glb', 'meta': {'_type': 'gradio.FileData'}}

    sh = uuid.uuid4().hex[:11]
    # Run with No Fingers=False (ALL 52 BONES!), Input Rest Pose='A-pose', Use Normal=True,
    # Weight Post-Processing=True, Reset to Rest=False (exact 1:1 A-pose vertex alignment!)
    payload = json.dumps({
        'data': [None, file_data, False, 'A-pose', [], False, 0.01, True, True, 'LeftArm', False, anim_file, True, True],
        'event_data': None,
        'fn_index': fn_idx,
        'trigger_id': 0,
        'session_hash': sh,
    }).encode()

    req = urllib.request.Request(
        f'{base}/gradio_api/queue/join',
        data=payload,
        headers={'Content-Type': 'application/json', 'User-Agent': 'curl/8.0'},
    )
    print('join:', urllib.request.urlopen(req, timeout=30).read().decode())

    found = {}
    req2 = urllib.request.Request(
        f'{base}/gradio_api/queue/data?session_hash={sh}',
        headers={'Accept': 'text/event-stream', 'User-Agent': 'curl/8.0'},
    )
    with urllib.request.urlopen(req2, timeout=240) as r:
        for line in r:
            s = line.decode('utf-8', 'replace').strip()
            if not s.startswith('data:'):
                continue
            obj = json.loads(s[5:].strip())
            msg = obj.get('msg')
            if msg == 'log':
                print('  LOG:', obj.get('log'))
            elif msg in ('process_generating', 'process_completed'):
                collect_paths(obj, found)
                if msg == 'process_completed':
                    break

    out_dir = ROOT / 'work' / 'mia'
    out_dir.mkdir(parents=True, exist_ok=True)
    print(f'\nCaptured {len(found)} output files:')
    for p, fobj in found.items():
        name = Path(fobj.get('orig_name') or p).name
        # Skip input mesh or input anim echo
        if name == 'kaede_mesh_only.glb' or name == first_anim:
            continue
        dst = out_dir / name
        print(f'  -> {name} ({p})')
        try:
            download_file_obj(base, fobj, dst)
        except Exception as e:
            print(f'     download err: {e}')


if __name__ == '__main__':
    main()
