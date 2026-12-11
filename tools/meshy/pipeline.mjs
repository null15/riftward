#!/usr/bin/env node
// Dev-time asset pipeline: concept image -> 3D model -> rig -> animation clips, via the Meshy API v2.
// Never shipped. Needs MESHY_API_KEY in the environment. Every step spends credits, so each
// finished step is recorded in tools/meshy/state/<id>.json and is skipped on the next run.
// A file that is missing on disk is downloaded again from the recorded task, at no cost.
//
//   node tools/meshy/pipeline.mjs anims <search>          list library animations (find action ids)
//   node tools/meshy/pipeline.mjs run <briefId> [--to concept|model|rig|anim] [--redo <step>]
//
// Steps and credit cost (docs.meshy.ai/api/pricing, read 2026-12-11):
//   concept  text-to-image, nano-banana-2, A-pose            6
//   model    image-to-3d, meshy-t2.5 mesh + meshy-n1 colour  15
//   rig      biped auto-rig (also returns walk + run clips)  5
//   anim     library clips, joined into one GLB              3 per clip
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const API = 'https://api.meshy.ai/openapi/v2';
const STEPS = ['concept', 'model', 'rig', 'anim'];
const KEY = process.env.MESHY_API_KEY;
if (!KEY) { console.error('MESHY_API_KEY is not set'); process.exit(1); }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(method, path, body) {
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

const [cmd, arg, ...rest] = process.argv.slice(2);
const flag = (name) => { const i = rest.indexOf(name); return i >= 0 ? rest[i + 1] : undefined; };
try {
  if (cmd === 'anims') await listAnims(arg);
  else if (cmd === 'run' && arg) {
    const to = flag('--to') ?? 'anim', redo = flag('--redo');
    if (!STEPS.includes(to) || (redo && !STEPS.includes(redo))) throw new Error(`steps are: ${STEPS.join(', ')}`);
    await run(arg, to, redo);
  } else { console.error('usage: pipeline.mjs anims [search] | run <briefId> [--to step] [--redo step]'); process.exit(1); }
} catch (e) { console.error(String(e.message ?? e)); process.exit(1); }
