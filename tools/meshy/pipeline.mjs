#!/usr/bin/env node
// Dev-time asset pipeline: concept image -> 3D model -> rig -> animation clips, via the Meshy API v2.
// Never shipped. Needs MESHY_API_KEY in the environment. Every step spends credits, so each
// finished step is recorded in tools/meshy/state/<id>.json and is skipped on the next run.
// A file that is missing on disk is downloaded again from the recorded task, at no cost.
//
//   node tools/meshy/pipeline.mjs anims <search>          list library animations (find action ids)
//   node tools/meshy/pipeline.mjs run <briefId> [--to concept|model|rig|anim] [--redo <step>]
//        A brief with `"views": [front, side, back...]` (image files under the repo, front first) skips the concept
//        task: the views are concept sheets drawn elsewhere (DESIGN.md section 5), and the model step sends them to
//        Multi-Image to 3D, with the brief's `"model"` options (ai_model, geometry_resolution, texture_resolution...).
//        A brief with `"source": "<path to a .glb under the repo>"` skips concept and model: the file is copied to
//        assets-src/<briefId>/model.glb and sent to rigging as a data URI (at most 100 MB, 380,000 triangles).
//   node tools/meshy/pipeline.mjs portrait <briefId> [--redo]  2D upper-body portrait from the concept, transparent (6 credits)
//   node tools/meshy/pipeline.mjs balance                 print the credit balance (free)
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
//            multi-image-to-3d (views), meshy-7.5 mesh, 4K texture 30, Ultra geometry +5
//   rig      biped auto-rig (also returns walk + run clips)  5
//   anim     library clips, joined into one GLB              3 per clip
//   portrait image-to-image, nano-banana-2, from the concept   6
//
// A brief picks its style prompt with `style` (default "hero"), its pose with `pose` (default "a-pose";
// null for any pose) and stops before rigging with `"rig": false`. Task ids are saved as soon as a task
// is created, so a run that stops while polling resumes the same task on the next run.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, existsSync, renameSync, copyFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const API = 'https://api.meshy.ai/openapi/v2';
const API_V1 = 'https://api.meshy.ai/openapi/v1';
const STEPS = ['concept', 'model', 'rig', 'anim'];
const KEY = process.env.MESHY_API_KEY;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(method, path, body, base = API) {
  if (!KEY) throw new Error('MESHY_API_KEY is not set');
  const res = await fetch(base + path, {
    method,
    headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${text.slice(0, 400)}`);
  return { json: text ? JSON.parse(text) : null, retryAfter: Number(res.headers.get('retry-after')) || 5 };
}

/**
 * Creates a task, or resumes one created earlier, and polls the shared Tasks route until it ends.
 * `slot` is the step's record in the state file: the task id is saved there right after the POST,
 * so a run that dies while polling resumes the same task instead of paying for a new one.
 * A failed or cancelled task is forgotten, so the next run creates it again.
 */
async function runTask(path, body, label, slot, save, base = API) {
  // The v2 API polls every task on one route; v1 polls each kind of task on its own.
  const poll = (id) => (base === API ? `/tasks/${id}` : `${path}/${id}`);
  let task, retryAfter = 5;
  if (slot.task && slot.pending) {
    ({ json: task, retryAfter } = await call('GET', poll(slot.task), undefined, base));
    process.stdout.write(`${label}: resuming task ${task.id}`);
  } else {
      ({ json: task, retryAfter } = await call('POST', path, body, base));
      // The create call answers with the task id, either as `result` or as a whole task.
      const id = typeof task?.result === 'string' ? task.result : task.id;
      slot.task = id;
      slot.pending = true;
      save();
      process.stdout.write(`${label}: task ${id}`);
      if (!task.status) ({ json: task, retryAfter } = await call('GET', poll(id), undefined, base));
    }
    while (!['SUCCEEDED', 'FAILED', 'CANCELED'].includes(task.status)) {
      await sleep(retryAfter * 1000);
      ({ json: task, retryAfter } = await call('GET', poll(task.id), undefined, base));
      process.stdout.write('.');
    }
    process.stdout.write(` ${task.status}\n`);
    if (task.status !== 'SUCCEEDED') {
      delete slot.task;
      delete slot.pending;
      save();
      throw new Error(`${label} ${task.status}: ${task.task_error?.message ?? 'unknown error'}`);
    }
    delete slot.pending;
    save();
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

  /** A step is finished when its task id is recorded and no longer marked pending. */
  const done = (slot) => Boolean(slot?.task && !slot.pending);

  /** The style prompt for a brief: `briefs.styles[brief.style]`, the hero style by default. */
  function stylePrompt(briefs, brief) {
    const name = brief.style ?? 'hero';
    const style = briefs.styles?.[name];
    if (!style) throw new Error(`no style "${name}" in tools/meshy/briefs.json`);
    return style;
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
    // Heroes are drawn in A-pose for rigging; enemies and props take any pose (`"pose": null` in the brief).
    const pose = brief.pose === undefined ? 'a-pose' : brief.pose;

    if (brief.source) {
      const file = join(raw, 'model.glb');
      if (!existsSync(file)) { mkdirSync(raw, { recursive: true }); copyFileSync(join(ROOT, brief.source), file); }
    } else if (brief.views) {
      await modelFromViews(id, brief, state, save, raw, pose, last);
    } else {
    if (!done(state.concept)) {
      state.concept ??= {};
      await runTask('/text-to-image', {
        ai_model: 'nano-banana-2',
        prompt: `${stylePrompt(briefs, brief)} ${brief.prompt}`,
        ...(pose ? { pose_mode: pose } : {}),
        background: 'transparent',
      }, `${id} concept`, state.concept, save);
    }
    await fetchOutput(state.concept.task, (o) => o.image_urls?.[0], join(raw, 'concept.png'));
    if (last < 1) return;

    if (!done(state.model)) {
      state.model ??= {};
      await runTask('/image-to-3d', {
        input_task_id: state.concept.task,
        ai_model: 'meshy-t2.5',
        texture_model: 'meshy-n1',
        target_polycount: brief.polycount ?? 18000,
        ...(pose ? { pose_mode: pose } : {}),
        target_formats: ['glb'],
      }, `${id} model`, state.model, save);
    }
    await fetchOutput(state.model.task, (o) => o.model_urls?.glb, join(raw, 'model.glb'));
  }
  if (last < 1) return;
  // Unrigged units (most enemies) stop at the model: `"rig": false` in the brief.
  if (last < 2 || brief.rig === false) return;

  if (!done(state.rig)) {
    state.rig ??= {};
    // A model made outside this pipeline goes to rigging as a GLB data URI instead of a task id.
    const input = brief.source
      ? { model_url: `data:model/gltf-binary;base64,${readFileSync(join(raw, 'model.glb')).toString('base64')}` }
      : { input_task_id: state.model.task };
    await runTask('/rigging', {
      ...input,
      animation_type: brief.rig ?? 'biped',
      height_meters: brief.height ?? 1.7,
    }, `${id} rig`, state.rig, save);
  }
  await fetchOutput(state.rig.task, (o) => o.rigged_character_glb_url, join(raw, 'rigged.glb'));
  await fetchOutput(state.rig.task, (o) => o.basic_animations?.walking_glb_url, join(raw, 'walking.glb'));
  await fetchOutput(state.rig.task, (o) => o.basic_animations?.running_glb_url, join(raw, 'running.glb'));
  if (last < 3 || !brief.actions?.length) return;

  if (!done(state.anim)) {
    state.anim ??= { actions: brief.actions };
    await runTask('/animations', { rig_task_id: state.rig.task, action_ids: brief.actions }, `${id} anim`, state.anim, save);
  }
  await fetchOutput(state.anim.task, (o) => o.animation_glb_url, join(raw, 'clips.glb'));
}

/**
 * The concept and model steps for a brief whose concept views were drawn outside Meshy: the front view is
 * copied to concept.<its extension>, and the views go to Multi-Image to 3D (v1 API) with the brief's `model` options.
 * The v1 task id is recorded like any other, so rigging takes it as its input task.
 */
async function modelFromViews(id, brief, state, save, raw, pose, last) {
  const files = brief.views.map((v) => join(ROOT, v));
  for (const f of files) if (!existsSync(f)) throw new Error(`${id}: view ${f.replace(ROOT + '/', '')} is missing`);
  mkdirSync(raw, { recursive: true });
  const concept = join(raw, `concept${extname(files[0])}`);
  if (!existsSync(concept)) copyFileSync(files[0], concept);
  if (last < 1) return;
  if (!done(state.model)) {
    state.model ??= { api: 'v1/multi-image-to-3d' };
    const mime = (f) => (f.endsWith('.png') ? 'image/png' : f.endsWith('.webp') ? 'image/webp' : 'image/jpeg');
    await runTask('/multi-image-to-3d', {
      image_urls: files.map((f) => `data:${mime(f)};base64,${readFileSync(f).toString('base64')}`),
      ai_model: 'meshy-7.5',
      ...(brief.model ?? {}),
      ...(pose ? { pose_mode: pose } : {}),
      target_formats: ['glb'],
    }, `${id} model`, state.model, save, API_V1);
  }
  const file = join(raw, 'model.glb');
  if (!existsSync(file)) {
    const { json: task } = await call('GET', `/multi-image-to-3d/${state.model.task}`, undefined, API_V1);
    if (task.model_urls?.glb) await download(task.model_urls.glb, file);
    // Kept in case the remesh face count was a poor guess: a remesh of this costs less than a new model.
    if (task.model_urls?.pre_remeshed_glb) await download(task.model_urls.pre_remeshed_glb, join(raw, 'pre-remeshed.glb'));
  }
}

/** The prompt for a hero's 2D portrait, drawn from her concept sheet. */
const PORTRAIT_PROMPT = 'The same character as in the reference image, same face, hair, outfit and colours. Upper-body portrait from the waist up: the picture shows only her head, shoulders, arms and torso, cut off at the waist, and her legs are not in the picture. '
  + 'three-quarter view turned slightly to the left, confident heroic pose with one hand raised near the chest, looking at the viewer. '
  + 'High quality anime key art illustration, clean crisp line art, cel shading with soft highlights, detailed expressive eyes, '
  + 'sharp focus on the face. Nothing held in the hands, no text, no frame, plain background.';

/**
 * Draws a hero's 2D portrait from her concept sheet with Image to Image (6 credits) and saves it
 * with a transparent background to assets-src/<id>/portrait.png. tools/portraits.py cuts the game images from it.
 */
async function portrait(id, redo) {
  const stateFile = join(HERE, 'state', `${id}.json`);
  const state = JSON.parse(readFileSync(stateFile, 'utf8'));
  const save = () => writeFileSync(stateFile, JSON.stringify(state, null, 2) + '\n');
  if (!done(state.concept)) throw new Error(`run the concept step for "${id}" first`);
  const file = join(ROOT, 'assets-src', id, 'portrait.png');
  if (redo) { delete state.portrait; save(); if (existsSync(file)) renameSync(file, file.replace('.png', `-${Date.now()}.png`)); }
  if (!done(state.portrait)) {
    state.portrait ??= {};
    await runTask('/image-to-image', {
      ai_model: 'nano-banana-2',
      input_task_id: state.concept.task,
      prompt: PORTRAIT_PROMPT,
      aspect_ratio: '3:4',
      background: 'transparent',
    }, `${id} portrait`, state.portrait, save);
  }
  await fetchOutput(state.portrait.task, (o) => o.image_urls?.[0], file);
}

/** Prints the account's credit balance. Free. */
async function balance() {
  const { json } = await call('GET', '/balance');
  console.log(`credits: ${json.balance}`);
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
  // The most finished raw file: clips joined on the rig, the rig with its walk, the bare rig, or an unrigged model.
  let source = ['clips.glb', 'walking.glb', 'rigged.glb', 'model.glb'].map((f) => join(raw, f)).find((f) => existsSync(f));
  if (!source) throw new Error(`no raw model for "${id}" in assets-src/${id}`);
  if (texture) {
    // The repainted texture was made for model.glb. It fits the rigged model only if rigging kept the texture, and so the UVs.
    const original = readGlb(readFileSync(join(raw, 'model.glb')));
    const rigged = readGlb(readFileSync(source));
    // Each file has its own image order, so the base colour is found through its material.
    if (!imageBytes(original, baseColourImage(original)).equals(imageBytes(rigged, baseColourImage(rigged)))) throw new Error('rigging changed the texture, so the repainted one may not fit');
    source = join(raw, `clips-${texture}.glb`);
    writeFileSync(source, withImage(rigged, baseColourImage(rigged), readFileSync(join(raw, `${texture}.png`))));
  }
  // Heroes are the main attraction (owner, 2026-12-12): a brief may keep a larger texture with `"texture": 2048`.
  const size = String(JSON.parse(readFileSync(join(HERE, 'briefs.json'), 'utf8')).units[id]?.texture ?? 1024);
  gt('resize', source, tmp, '--width', size, '--height', size);
  gt('webp', tmp, tmp, '--quality', '88');
  if (!source.endsWith('model.glb')) gt('resample', tmp, tmp);
  // Many copies on screen at once (regular enemies): fewer triangles, set per brief with `"simplify": <ratio>`.
  const ratio = JSON.parse(readFileSync(join(HERE, 'briefs.json'), 'utf8')).units[id]?.simplify;
  if (ratio) gt('simplify', tmp, tmp, '--ratio', String(ratio), '--error', '0.002');
  // A brief with `"keepLeaves": true` keeps empty nodes: anchors the game hangs a prop on (Kaede v3's BladeGrip).
  const keepLeaves = JSON.parse(readFileSync(join(HERE, 'briefs.json'), 'utf8')).units[id]?.keepLeaves;
  gt('prune', tmp, out, ...(keepLeaves ? ['--keep-leaves', 'true'] : []));
}

/** Splits a GLB file into its JSON document and its binary buffer. */
function readGlb(file) {
  const jsonLength = file.readUInt32LE(12);
  const json = JSON.parse(file.subarray(20, 20 + jsonLength).toString('utf8'));
  const binStart = 20 + jsonLength + 8;
  return { json, bin: file.subarray(binStart, binStart + file.readUInt32LE(binStart - 8)) };
}
/** The index of the image the first material uses as its base colour. */
function baseColourImage({ json }) {
  return json.textures[json.materials[0].pbrMetallicRoughness.baseColorTexture.index].source;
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
  else if (cmd === 'portrait' && arg) await portrait(arg, rest.includes('--redo'));
  else if (cmd === 'balance') await balance();
  else if (cmd === 'run' && arg) {
    const to = flag('--to') ?? 'anim', redo = flag('--redo');
    if (!STEPS.includes(to) || (redo && !STEPS.includes(redo))) throw new Error(`steps are: ${STEPS.join(', ')}`);
    await run(arg, to, redo);
  } else { console.error('usage: pipeline.mjs anims [search] | balance | run <briefId> [--to step] [--redo step] | portrait <briefId> [--redo] | retex <briefId> | pack <briefId> [--texture retex]'); process.exit(1); }
} catch (e) { console.error(String(e.message ?? e)); process.exit(1); }
