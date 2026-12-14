#!/usr/bin/env node
/** Verifies all 8 Riftward hero GLBs in Three.js GLTFLoader (three@0.187.0). */
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

if (typeof globalThis.self === 'undefined') globalThis.self = globalThis;
if (typeof globalThis.createImageBitmap === 'undefined') {
  globalThis.createImageBitmap = async () => ({ width: 1024, height: 1024, close() {} });
}

const EXPECT = {
  'kaede-pbr.glb': { loops: ['Idle', 'Ready', 'Wave'], req: ['Idle', 'Ready', 'Draw', 'Sheathe', 'Attack1', 'Attack2', 'Spell'] },
  'brann-v2.glb':  { loops: ['Idle'], req: ['Idle', 'Attack1', 'Attack2', 'Cast'] },
  'orrin-v2.glb':  { loops: ['Idle'], req: ['Idle', 'Attack1', 'Attack2', 'Cast'] },
  'juno-v2.glb':   { loops: ['Idle', 'Ready'], req: ['Idle', 'Ready', 'Attack1', 'Attack2', 'Cast'], props: ['Revolver', 'RevolverMuzzle'] },
  'hilde-v2.glb':  { loops: ['Idle'], req: ['Idle', 'Attack1', 'Attack2', 'Cast'] },
  'lysa-v2.glb':   { loops: ['Idle'], req: ['Idle', 'Attack1', 'Attack2', 'Cast'] },
  'ilyra-v2.glb':  { loops: ['Idle'], req: ['Idle', 'Attack1', 'Attack2', 'Cast'] },
  'aurel-v2.glb':  { loops: ['Idle'], req: ['Idle', 'Attack1', 'Attack2', 'Cast'] },
};

const loader = new GLTFLoader();
let ok = true;

for (const [file, spec] of Object.entries(EXPECT)) {
  const full = path.resolve('/root/.t3/projects/openjam/public/models', file);
  const raw = fs.readFileSync(full);
  const gltf = await new Promise((res, rej) => loader.parse(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength), '', res, rej));
  const clips = Object.fromEntries(gltf.animations.map((c) => [c.name, c]));

  let nanTracks = 0;
  for (const c of gltf.animations) {
    for (const tr of c.tracks) {
      for (let i = 0; i < tr.values.length; i++) {
        if (!Number.isFinite(tr.values[i])) nanTracks++;
      }
    }
  }
  const missing = spec.req.filter((r) => !clips[r]);
  const badLoops = [];
  for (const ln of spec.loops) {
    const c = clips[ln];
    if (!c) continue;
    let mx = 0;
    for (const tr of c.tracks) {
      const s = tr.getValueSize(), v = tr.values, n = v.length / s;
      if (n < 2) continue;
      let d = 0;
      for (let k = 0; k < s; k++) d = Math.max(d, Math.abs(v[k] - v[(n - 1) * s + k]));
      if (s === 4) {
        let dn = 0;
        for (let k = 0; k < 4; k++) dn = Math.max(dn, Math.abs(v[k] + v[(n - 1) * 4 + k]));
        d = Math.min(d, dn);
      }
      mx = Math.max(mx, d);
    }
    if (mx > 1e-4) badLoops.push(`${ln}=${mx.toFixed(6)}`);
  }

  const missingProps = (spec.props ?? []).filter((p) => {
    const node = gltf.scene.getObjectByName(p);
    return !node || !node.userData?.prop;
  });

  const line = `${file.padEnd(16)} ${(raw.length / 1e6).toFixed(2)}MB  clips=[${gltf.animations.map((a) => `${a.name}:${a.duration.toFixed(2)}s`).join(', ')}]  nan=${nanTracks}  missing=${missing.length}  badLoops=${badLoops.length}  missingProps=${missingProps.length}`;
  console.log(line);
  if (nanTracks || missing.length || badLoops.length || missingProps.length) ok = false;
}

if (!ok) {
  console.error('HERO VERIFY FAILED');
  process.exit(1);
}
console.log('ALL 8 HEROES PASSED THREE.JS GLTFLOADER VERIFICATION!');
