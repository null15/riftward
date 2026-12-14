#!/usr/bin/env node
/**
 * Real Three.js (three@0.187.0) GLTFLoader + Riftward heroes.ts compatibility verifier
 * for ./out/kaede.glb (or a custom GLB path passed as argv[2]).
 */

import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

if (typeof globalThis.self === 'undefined') globalThis.self = globalThis;
if (typeof globalThis.createImageBitmap === 'undefined') {
  globalThis.createImageBitmap = async () => ({ width: 2048, height: 2048, close() {} });
}

const glbPath = path.resolve(process.argv[2] || '/root/.t3/projects/openjam/out/kaede.glb');
const raw = fs.readFileSync(glbPath);
const arrayBuf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);

const loader = new GLTFLoader();
const gltf = await new Promise((resolve, reject) => loader.parse(arrayBuf, '', resolve, reject));

function isProp(node) {
  for (let at = node; at; at = at.parent) if (at.userData?.prop) return true;
  return false;
}

gltf.scene.updateMatrixWorld(true);
const charBox = new THREE.Box3();
gltf.scene.traverse((node) => {
  if (node.isMesh && !isProp(node)) charBox.expandByObject(node);
});
const charSize = charBox.getSize(new THREE.Vector3());

let charTris = 0;
let propTris = 0;
let totalVerts = 0;
const skinnedMeshes = [];
const propMeshes = [];
let maxWeightErr = 0;
let maxNormErr = 0;
let nanCount = 0;

gltf.scene.traverse((node) => {
  if (!node.isMesh) return;
  const g = node.geometry;
  const idx = g.index;
  const pos = g.attributes.position;
  const nrm = g.attributes.normal;
  const tan = g.attributes.tangent;
  const uv = g.attributes.uv;
  const sw = g.attributes.skinWeight;
  const tris = idx ? idx.count / 3 : pos.count / 3;
  const prop = isProp(node);
  if (prop) propTris += tris;
  else charTris += tris;
  totalVerts += pos.count;

  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
    if (!Number.isFinite(px) || !Number.isFinite(py) || !Number.isFinite(pz)) nanCount++;
    if (nrm) {
      const l = Math.hypot(nrm.getX(i), nrm.getY(i), nrm.getZ(i));
      maxNormErr = Math.max(maxNormErr, Math.abs(l - 1.0));
    }
    if (sw) {
      const s = sw.getX(i) + sw.getY(i) + sw.getZ(i) + sw.getW(i);
      maxWeightErr = Math.max(maxWeightErr, Math.abs(s - 1.0));
    }
  }

  const m = node.material;
  const entry = {
    name: node.name,
    isSkinnedMesh: Boolean(node.isSkinnedMesh),
    joints: node.skeleton ? node.skeleton.bones.length : 0,
    tris,
    verts: pos.count,
    mat: m?.name,
    hasMap: Boolean(m?.map),
    hasNormalMap: Boolean(m?.normalMap),
    hasRoughnessMap: Boolean(m?.roughnessMap),
    hasMetalnessMap: Boolean(m?.metalnessMap),
    hasAoMap: Boolean(m?.aoMap),
    hasUV: Boolean(uv),
    hasTangent: Boolean(tan),
    riftwardMatOk: Boolean(m && !Array.isArray(m) && m.isMeshStandardMaterial && m.map),
  };
  if (prop) propMeshes.push(entry);
  else skinnedMeshes.push(entry);
});

const swordNodes = ['Blade', 'BladeSteel', 'BladeHilt', 'BladeSheath', 'BladeGrip', 'Scabbard'].reduce((acc, k) => {
  acc[k] = Boolean(gltf.scene.getObjectByName(k));
  return acc;
}, {});

const animStats = gltf.animations.map((clip) => {
  let maxLoopDelta = 0;
  for (const track of clip.tracks) {
    const stride = track.getValueSize();
    const vals = track.values;
    const n = vals.length / stride;
    if (n >= 2) {
      let d = 0;
      for (let k = 0; k < stride; k++) d = Math.max(d, Math.abs(vals[k] - vals[(n - 1) * stride + k]));
      if (stride === 4) {
        let dNeg = 0;
        for (let k = 0; k < 4; k++) dNeg = Math.max(dNeg, Math.abs(vals[k] + vals[(n - 1) * 4 + k]));
        d = Math.min(d, dNeg);
      }
      maxLoopDelta = Math.max(maxLoopDelta, d);
    }
  }
  return {
    name: clip.name,
    durationSec: Number(clip.duration.toFixed(4)),
    tracks: clip.tracks.length,
    maxLoopClosureDelta: Number(maxLoopDelta.toFixed(8)),
  };
});

const jlen = raw.readUInt32LE(12);
const doc = JSON.parse(raw.subarray(20, 20 + jlen).toString('utf8'));
const images = (doc.images || []).map((im) => ({
  name: im.name,
  mimeType: im.mimeType,
  kb: Number((doc.bufferViews[im.bufferView].byteLength / 1024).toFixed(1)),
}));

console.log(JSON.stringify({
  file: path.basename(glbPath),
  threeRevision: THREE.REVISION,
  fileSizeMB: Number((raw.length / (1024 * 1024)).toFixed(2)),
  charTris,
  propTris,
  totalVerts,
  charBoundsMin: [Number(charBox.min.x.toFixed(4)), Number(charBox.min.y.toFixed(4)), Number(charBox.min.z.toFixed(4))],
  charBoundsMax: [Number(charBox.max.x.toFixed(4)), Number(charBox.max.y.toFixed(4)), Number(charBox.max.z.toFixed(4))],
  heightM: Number(charSize.y.toFixed(4)),
  nanCount,
  maxNormalLenErr: Number(maxNormErr.toFixed(6)),
  maxSkinWeightSumErr: Number(maxWeightErr.toFixed(6)),
  swordNodes,
  skinnedMeshes,
  propMeshes,
  animations: animStats,
  images,
}, null, 2));

const fail = (msg) => { console.error('VERIFY FAIL:', msg); process.exit(1); };
if (charTris < 25000 || charTris > 35000) fail(`character tri count ${charTris} outside [25000, 35000]`);
if (Math.abs(charSize.y - 1.65) > 0.005) fail(`height ${charSize.y} != 1.65m`);
if (Math.abs(charBox.min.y) > 0.002) fail(`min.y ${charBox.min.y} != 0`);
if (nanCount > 0) fail(`found ${nanCount} NaN vertices`);
if (maxWeightErr > 1e-3) fail(`skin weight sum error ${maxWeightErr}`);
if (maxNormErr > 1e-2) fail(`vertex normal length error ${maxNormErr}`);
if (!skinnedMeshes.every((s) => s.isSkinnedMesh && s.hasMap && s.hasNormalMap && s.hasRoughnessMap && s.hasMetalnessMap && s.hasAoMap && s.hasTangent && s.riftwardMatOk)) {
  fail('missing PBR texture / tangent / Riftward compatibility on a character mesh');
}
if (!propMeshes.every((p) => p.hasMap && p.hasNormalMap && p.hasRoughnessMap && p.hasMetalnessMap && p.riftwardMatOk)) {
  fail('missing PBR texture on a prop mesh');
}
for (const [k, ok] of Object.entries(swordNodes)) {
  if (!ok) fail(`missing sword node: ${k}`);
}
const clipMap = Object.fromEntries(animStats.map((a) => [a.name, a]));
for (const req of ['Idle', 'Wave', 'Ready', 'Draw', 'Sheathe', 'Attack1', 'Attack2', 'Spell']) {
  if (!clipMap[req]) fail(`missing clip: ${req}`);
}
for (const loopClip of ['Idle', 'Wave', 'Ready']) {
  if (clipMap[loopClip].maxLoopClosureDelta > 1e-5) fail(`loop clip ${loopClip} closure ${clipMap[loopClip].maxLoopClosureDelta}`);
}
console.log('ALL THREE.JS & RIFTWARD VERIFICATION CHECKS PASSED!');
