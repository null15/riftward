#!/usr/bin/env node
// Dev-time asset pipeline: concept image -> 3D model -> rig -> animation clips, via the Meshy API v2.
// Never shipped. Needs MESHY_API_KEY in the environment. Every step spends credits, so each
// finished step is recorded in tools/meshy/state/<id>.json and is skipped on the next run.
// A file that is missing on disk is downloaded again from the recorded task, at no cost.
//
//   node tools/meshy/pipeline.mjs anims <search>          list library animations (find action ids)
//   node tools/meshy/pipeline.mjs run <briefId> [--to concept|model|rig|anim] [--redo <step>]
//   node tools/meshy/pipeline.mjs retex <briefId>         repaint the model with meshy-7, guided by the concept image (10 credits)
//   node tools/meshy/pipeline.mjs pack <briefId>          shrink clips.glb into public/models/<id>.glb (no key, no credits)
//        --texture retex                                  use the repainted texture from the retex step
//
// The key is read from the environment. On this machine it is stored outside the repo:
//   node --env-file=/root/.config/riftward/meshy.env tools/meshy/pipeline.mjs run <briefId>
// Look at a result with the dev server running: /tools/meshy/view.html?id=<briefId>
//
// Steps and credit cost (docs.meshy.ai/api/pricing, read 2026-12-11):
//   concept  text-to-image, nano-banana-2, A-pose            6
//   model    image-to-3d, meshy-t2.5 mesh + meshy-n1 colour  15
//   rig      biped auto-rig (also returns walk + run clips)  5
//   anim     library clips, joined into one GLB              3 per clip
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const API = 'https://api.meshy.ai/openapi/v2';
const STEPS = ['concept', 'model', 'rig', 'anim'];
const KEY = process.env.MESHY_API_KEY;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(method, path, body) {
  if (!KEY) throw new Error('MESHY_API_KEY is not set');
  const res = await fetch(API + path, {
    method,
    headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${text.slice(0, 400)}`);
  return { json: text ? JSON.parse(text) : null, retryAfter: Number(res.headers.get('retry-after')) || 5 };
}

/** Creates a task and polls the shared Tasks route until it ends. Returns the finished task. */
async function runTask(path, body, label) {
  let { json: task, retryAfter } = await call('POST', path, body);
  process.stdout.write(`${label}: task ${task.id}`);
  while (!['SUCCEEDED', 'FAILED', 'CANCELED'].includes(task.status)) {
    await sleep(retryAfter * 1000);
    ({ json: task, retryAfter } = await call('GET', `/tasks/${task.id}`));
    process.stdout.write('.');
  }
  process.stdout.write(` ${task.status}\n`);
  if (task.status !== 'SUCCEEDED') throw new Error(`${label} ${task.status}: ${task.task_error?.message ?? 'unknown error'}`);
  return task;
}

/** Downloads a finished task's file if it is not on disk yet. Costs no credits. */
async function fetchOutput(taskId, pick, file) {
  if (existsSync(file)) return;
  const { json: task } = await call('GET', `/tasks/${taskId}`);
  const url = pick(task.output ?? {});
  if (url) await download(url, file);
}

async function download(url, file) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`download ${file} -> ${res.status}`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  console.log('  saved', file.replace(ROOT + '/', ''));
}

async function listAnims(search) {
  const q = search ? `?search=${encodeURIComponent(search)}` : '';
  const { json } = await call('GET', `/animations/library${q}`);
  for (const a of json.result ?? json.data ?? json) console.log(a.action_id, a.key ?? a.name, '|', a.category ?? '', a.sub_category ?? '');
}

async function run(id, to, redo) {
  const briefs = JSON.parse(readFileSync(join(HERE, 'briefs.json'), 'utf8'));
  const brief = briefs.units[id];
  if (!brief) throw new Error(`no brief "${id}" in tools/meshy/briefs.json`);
  const stateFile = join(HERE, 'state', `${id}.json`);
  const state = existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, 'utf8')) : {};
  const save = () => { mkdirSync(dirname(stateFile), { recursive: true }); writeFileSync(stateFile, JSON.stringify(state, null, 2) + '\n'); };
  if (redo) for (const s of STEPS.slice(STEPS.indexOf(redo))) delete state[s];
  const raw = join(ROOT, 'assets-src', id); // raw downloads, git-ignored
  const last = STEPS.indexOf(to);

  if (!state.concept) {
    const t = await runTask('/text-to-image', {
      ai_model: 'nano-banana-2',
      prompt: `${briefs.style} ${brief.prompt}`,
      pose_mode: 'a-pose',
      background: 'transparent',
    }, 'concept');
    state.concept = { task: t.id };
    save();
  }
  await fetchOutput(state.concept.task, (o) => o.image_urls?.[0], join(raw, 'concept.png'));
  if (last < 1) return;

  if (!state.model) {
    const t = await runTask('/image-to-3d', {
      input_task_id: state.concept.task,
      ai_model: 'meshy-t2.5',
      texture_model: 'meshy-n1',
      target_polycount: brief.polycount ?? 18000,
      pose_mode: 'a-pose',
      target_formats: ['glb'],
    }, 'model');
    state.model = { task: t.id };
    save();
  }
  await fetchOutput(state.model.task, (o) => o.model_urls?.glb, join(raw, 'model.glb'));
  if (last < 2) return;

  if (!state.rig) {
    const t = await runTask('/rigging', {
      input_task_id: state.model.task,
      animation_type: brief.rig ?? 'biped',
      height_meters: brief.height ?? 1.7,
    }, 'rig');
    state.rig = { task: t.id };
    save();
  }
  await fetchOutput(state.rig.task, (o) => o.rigged_character_glb_url, join(raw, 'rigged.glb'));
  await fetchOutput(state.rig.task, (o) => o.basic_animations?.walking_glb_url, join(raw, 'walking.glb'));
  await fetchOutput(state.rig.task, (o) => o.basic_animations?.running_glb_url, join(raw, 'running.glb'));
  if (last < 3 || !brief.actions?.length) return;

  if (!state.anim) {
    const t = await runTask('/animations', { rig_task_id: state.rig.task, action_ids: brief.actions }, 'anim');
    state.anim = { task: t.id, actions: brief.actions };
    save();
  }
  await fetchOutput(state.anim.task, (o) => o.animation_glb_url, join(raw, 'clips.glb'));
}

/**
 * Makes the shipped model from the raw download: 1024 px WebP texture, resampled
 * clips, unused data removed. About 1.1 MB for an 18k triangle hero.
 */
function pack(id, texture) {
  const raw = join(ROOT, 'assets-src', id);
  const tmp = join(raw, 'pack.glb');
  const out = join(ROOT, 'public', 'models', `${id}.glb`);
  mkdirSync(dirname(out), { recursive: true });
  const gt = (...args) => execFileSync('corepack', ['npx', '--yes', '@gltf-transform/cli@4.5.1', ...args], { stdio: 'inherit' });
  let source = join(raw, 'clips.glb');
  if (texture) {
    // The repainted texture was made for model.glb. It fits the rigged model only if rigging kept the texture, and so the UVs.
    const original = readGlb(readFileSync(join(raw, 'model.glb')));
    const rigged = readGlb(readFileSync(source));
    if (!imageBytes(original, 0).equals(imageBytes(rigged, 0))) throw new Error('rigging changed the texture, so the repainted one may not fit');
    source = join(raw, `clips-${texture}.glb`);
    writeFileSync(source, withImage(rigged, 0, readFileSync(join(raw, `${texture}.png`))));
  }
  gt('resize', source, tmp, '--width', '1024', '--height', '1024');
  gt('webp', tmp, tmp, '--quality', '88');
  gt('resample', tmp, tmp);
  gt('prune', tmp, out);
}

/** Splits a GLB file into its JSON document and its binary buffer. */
function readGlb(file) {
  const jsonLength = file.readUInt32LE(12);
  const json = JSON.parse(file.subarray(20, 20 + jsonLength).toString('utf8'));
  const binStart = 20 + jsonLength + 8;
  return { json, bin: file.subarray(binStart, binStart + file.readUInt32LE(binStart - 8)) };
}
function imageBytes({ json, bin }, index) {
  const view = json.bufferViews[json.images[index].bufferView];
  return bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength);
}
/** Returns a GLB file like the given one, with one image replaced by a PNG. */
function withImage({ json, bin }, index, png) {
  const target = json.images[index].bufferView;
  const parts = [];
  let length = 0;
  // Lay every buffer view out again, in its old order, each on a 4 byte boundary.
  const order = json.bufferViews.map((view, i) => ({ view, i })).sort((a, b) => (a.view.byteOffset ?? 0) - (b.view.byteOffset ?? 0));
  for (const { view, i } of order) {
    const bytes = i === target ? png : bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength);
    view.byteOffset = length;
    view.byteLength = bytes.length;
    const padding = (4 - (bytes.length % 4)) % 4;
    parts.push(bytes, Buffer.alloc(padding));
    length += bytes.length + padding;
  }
  json.images[index].mimeType = 'image/png';
  json.buffers[0].byteLength = length;
  let text = Buffer.from(JSON.stringify(json), 'utf8');
  text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, ' ')]);
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); // "glTF"
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + 8 + text.length + 8 + length, 8);
  const chunk = (size, type) => { const b = Buffer.alloc(8); b.writeUInt32LE(size, 0); b.writeUInt32LE(type, 4); return b; };
  return Buffer.concat([header, chunk(text.length, 0x4e4f534a), text, chunk(length, 0x004e4942), ...parts]);
}

/**
 * Repaints the model's texture with Meshy 7, which draws faces more sharply than N1.
 * The mesh and its UV layout are kept, so the new texture fits the rigged model as is.
 * Saves retex.glb and retex.png next to the other raw files.
 */
async function retex(id) {
  const stateFile = join(HERE, 'state', `${id}.json`);
  const state = JSON.parse(readFileSync(stateFile, 'utf8'));
  if (!state.model) throw new Error(`run the model step for "${id}" first`);
  const raw = join(ROOT, 'assets-src', id);
  const V1 = 'https://api.meshy.ai/openapi/v1';
  const v1 = async (method, path, body) => {
    const res = await fetch(V1 + path, {
      method,
      headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${text.slice(0, 400)}`);
    return JSON.parse(text);
  };
  if (!KEY) throw new Error('MESHY_API_KEY is not set');
  if (!state.retex) {
    const concept = readFileSync(join(raw, 'concept.png')).toString('base64');
    const created = await v1('POST', '/retexture', {
      input_task_id: state.model.task,
      image_style_url: `data:image/png;base64,${concept}`,
      ai_model: 'meshy-7',
      enable_original_uv: true,
      enable_pbr: false,
      target_formats: ['glb'],
    });
    state.retex = { task: created.result ?? created.id };
    writeFileSync(stateFile, JSON.stringify(state, null, 2) + '\n');
    process.stdout.write(`retex: task ${state.retex.task}`);
  }
  let task = await v1('GET', `/retexture/${state.retex.task}`);
  while (!['SUCCEEDED', 'FAILED', 'CANCELED'].includes(task.status)) {
    await sleep(5000);
    task = await v1('GET', `/retexture/${state.retex.task}`);
    process.stdout.write('.');
  }
  process.stdout.write(` ${task.status}\n`);
  if (task.status !== 'SUCCEEDED') throw new Error(`retex ${task.status}: ${task.task_error?.message ?? 'unknown error'}`);
  if (task.model_urls?.glb && !existsSync(join(raw, 'retex.glb'))) await download(task.model_urls.glb, join(raw, 'retex.glb'));
  const colour = task.texture_urls?.[0]?.base_color;
  if (colour && !existsSync(join(raw, 'retex.png'))) await download(colour, join(raw, 'retex.png'));
}

const [cmd, arg, ...rest] = process.argv.slice(2);
const flag = (name) => { const i = rest.indexOf(name); return i >= 0 ? rest[i + 1] : undefined; };
try {
  if (cmd === 'anims') await listAnims(arg);
  else if (cmd === 'pack' && arg) pack(arg, flag('--texture'));
  else if (cmd === 'retex' && arg) await retex(arg);
  else if (cmd === 'run' && arg) {
    const to = flag('--to') ?? 'anim', redo = flag('--redo');
    if (!STEPS.includes(to) || (redo && !STEPS.includes(redo))) throw new Error(`steps are: ${STEPS.join(', ')}`);
    await run(arg, to, redo);
  } else { console.error('usage: pipeline.mjs anims [search] | run <briefId> [--to step] [--redo step] | retex <briefId> | pack <briefId> [--texture retex]'); process.exit(1); }
} catch (e) { console.error(String(e.message ?? e)); process.exit(1); }
