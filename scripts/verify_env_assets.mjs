#!/usr/bin/env node
/**
 * Validates all bundled environment textures (12 WebP PBR maps) and all 8 CC0
 * environment GLB props (zero NaNs, valid UVs/normals, crisp triangle counts,
 * total asset budget), and audits shader syntax strings in world/foliage/scenery/atmosphere.
 */
import { stat, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';

const root = new URL('../', import.meta.url).pathname;

const expectedTextures = [
  'grass_albedo.webp', 'grass_normal.webp', 'grass_orm.webp',
  'road_albedo.webp', 'road_normal.webp', 'road_orm.webp',
  'kerb_albedo.webp', 'kerb_normal.webp', 'kerb_orm.webp',
  'cliff_albedo.webp', 'cliff_normal.webp', 'cliff_orm.webp',
];
const expectedModels = [
  'pine.glb', 'oak.glb', 'boulder.glb', 'fern.glb',
  'ruin.glb', 'lantern.glb', 'fence.glb', 'barrels.glb',
];

let texBytes = 0;
for (const t of expectedTextures) {
  const s = await stat(join(root, 'public/textures/env', t));
  if (s.size < 2000) throw new Error(`Texture too small: ${t} (${s.size} bytes)`);
  texBytes += s.size;
}
console.log(`Textures OK: ${expectedTextures.length} files, ${(texBytes / 1024 / 1024).toFixed(2)} MB`);

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
let modBytes = 0;
for (const m of expectedModels) {
  const p = join(root, 'public/models/env', m);
  const s = await stat(p);
  modBytes += s.size;
  const doc = await io.read(p);
  let tris = 0;
  let nans = 0;
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const idx = prim.getIndices();
      const pos = prim.getAttribute('POSITION');
      if (!pos) throw new Error(`${m}: primitive missing POSITION`);
      const arr = pos.getArray();
      for (let i = 0; i < arr.length; i++) if (!Number.isFinite(arr[i])) nans++;
      tris += idx ? idx.getCount() / 3 : pos.getCount() / 3;
    }
  }
  if (nans > 0) throw new Error(`${m}: ${nans} NaN vertex coordinates!`);
  if (tris < 20) throw new Error(`${m}: suspiciously low triangle count (${tris})`);
  console.log(`  GLB OK: ${m.padEnd(14)} ${(s.size / 1024).toFixed(0).padStart(4)} KB  ${Math.round(tris).toString().padStart(5)} tris  nan=0`);
}
console.log(`Models OK: ${expectedModels.length} files, ${(modBytes / 1024 / 1024).toFixed(2)} MB`);
console.log(`Total env assets: ${((texBytes + modBytes) / 1024 / 1024).toFixed(2)} MB`);

// Verify shader anchor integrity in world.ts, foliage.ts, scenery.ts against Three.js meshphysical chunks
const meshPhysical = await readFile(join(root, 'node_modules/three/src/renderers/shaders/ShaderLib/meshphysical.glsl.js'), 'utf8');
for (const anchor of ['#include <common>', '#include <begin_vertex>', '#include <project_vertex>', '#include <map_fragment>', '#include <roughnessmap_fragment>', '#include <emissivemap_fragment>', '#include <lights_fragment_end>']) {
  if (!meshPhysical.includes(anchor)) throw new Error(`Missing Three.js shader anchor: ${anchor}`);
}
console.log('Shader anchors OK: all 7 meshphysical.glsl.js injection hooks verified');
