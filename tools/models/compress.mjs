#!/usr/bin/env node
/**
 * Meshopt-compresses the hero models in a built `dist/` (DESIGN.md section 1,
 * "Download budget"). Runs after `vite build`, as part of `node --run build`.
 *
 * The sources in `public/models/` stay raw: the rig tools (`tools/meshy/reweight.py`,
 * `scripts/reanimate_v2_heroes.py`) parse GLB bytes themselves and cannot read
 * meshopt buffers. Only the build gets the compressed copies.
 *
 * Which files: every `models/*.glb` that `src/render/heroes.ts` names. Enemy models
 * are left raw (their unrigged path bakes node transforms into the geometry; not
 * checked under quantization yet).
 *
 * Settings: gltf-transform's `meshopt()` defaults, level "high" (positions 14 bits,
 * normals 10, UVs 12, weights 8). The owner compared these against the originals
 * on 2026-12-13 and approved them.
 *
 * Usage: node tools/models/compress.mjs [distDir]   (default: dist)
 */
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const root = new URL('../../', import.meta.url).pathname;
const dist = join(root, process.argv[2] ?? 'dist');

const heroSource = await readFile(join(root, 'src/render/heroes.ts'), 'utf8');
const files = [...new Set(heroSource.match(/models\/[\w.-]+\.glb/g) ?? [])].sort();
if (files.length === 0) throw new Error('No hero models found in src/render/heroes.ts');

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

let before = 0;
let after = 0;
for (const file of files) {
  const path = join(dist, file);
  const size = (await stat(path).catch(() => null))?.size;
  if (size === undefined) {
    console.log(`  skip ${file}: not in the build`);
    continue;
  }
  const doc = await io.read(path);
  if (doc.getRoot().listExtensionsUsed().some((e) => e.extensionName === 'EXT_meshopt_compression')) {
    console.log(`  skip ${file}: already compressed`);
    continue;
  }
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'high' }));
  await io.write(path, doc);
  const out = (await stat(path)).size;
  before += size;
  after += out;
  console.log(`  ${file}: ${(size / 1e6).toFixed(2)} MB -> ${(out / 1e6).toFixed(2)} MB`);
}
if (before > 0) console.log(`meshopt: ${(before / 1e6).toFixed(2)} MB -> ${(after / 1e6).toFixed(2)} MB`);
