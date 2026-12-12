#!/usr/bin/env node
/**
 * Generates Riftward's sounds, music and voices with ElevenLabs, and records every paid call so
 * nothing is ever bought twice. Dev-time only: nothing here ships, and the key never leaves the
 * environment.
 *
 *   node --env-file=/root/.config/riftward/elevenlabs.env tools/audio/elevenlabs.mjs <command>
 *
 * Commands:
 *   credits                      credits used and left, and this job's spend against its cap
 *   plan [FILTER...]             briefs not made yet, with the estimated cost of each
 *   make FILTER... [--dry]       makes the matching briefs (sfx, music, line), one at a time
 *   design VOICE [--dry]         designs a voice from its brief: three previews to choose from
 *   save-voice VOICE PREVIEW     keeps preview 1, 2 or 3 of VOICE's design as an account voice
 *   stt FILE                     transcribes FILE (to check a spoken line)
 *
 * FILTER is a brief id or a prefix ending in `*` (`spell/*`, `voice/kaede/*`).
 *
 * Briefs (what to make) are in tools/audio/elevenlabs-briefs.json. The ledger (what was made: the
 * exact request, its hash, the request id, the credits before and after, the file) is
 * tools/audio/elevenlabs-log.json. A brief whose request hash is in the ledger is never sent again;
 * change its prompt or settings to buy a new take, and give it a new id. Raw downloads go to the
 * ledger's `raw` folder, outside the repository (worktrees come and go; paid files must not).
 * `tools/audio/master.py` masters them into public/audio.
 *
 * Spending rules: the balance is read before every call, and a call whose estimate would take this
 * job past the ledger's `cap` is refused. A failed call is logged with the credits it took and stops
 * the batch; nothing is retried automatically.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const BRIEFS = join(HERE, 'elevenlabs-briefs.json');
const LOG = join(HERE, 'elevenlabs-log.json');
const API = 'https://api.elevenlabs.io';

/** Credits per unit, measured by the first call of each kind (see the ledger's `rates`). */
const DEFAULT_RATES = { sfxPerSecond: 40, sfxAuto: 200, musicPerSecond: 15, ttsPerChar: 1, designPerCall: 1000 };

const key = process.env.ELEVENLABS_API_KEY;

function readJson(path, fallback) {
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : fallback;
}
function writeJson(path, value) {
  writeFileSync(path, `${JSON.stringify(value, null, 1)}\n`);
}
const ledger = () => readJson(LOG, null);
function saveLedger(log) {
  writeJson(LOG, log);
}

function headers(extra = {}) {
  if (!key) throw new Error('ELEVENLABS_API_KEY is not set (run with --env-file)');
  return { 'xi-api-key': key, ...extra };
}

/** Response headers worth keeping. Never the request's. */
const KEEP = ['request-id', 'x-request-id', 'character-cost', 'x-character-count', 'history-item-id', 'song-id', 'content-type'];
function kept(response) {
  const out = {};
  for (const name of KEEP) {
    const value = response.headers.get(name);
    if (value !== null) out[name] = value;
  }
  return out;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** The account's balance. Free to read, but rate limited: a 429 waits and asks again. */
async function subscription() {
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(`${API}/v1/user/subscription`, { headers: headers() });
    if (r.status === 429 && attempt < 6) {
      await sleep(2000 * 2 ** attempt);
      continue;
    }
    if (!r.ok) throw new Error(`subscription: ${r.status}`);
    const d = await r.json();
    return { used: d.character_count, limit: d.character_limit, voices: d.voice_slots_used, voiceLimit: d.voice_limit };
  }
}

/**
 * The balance for the spending guard, read at most every 30 s: the endpoint is rate limited, and the
 * ledger's own sum covers the calls in between (spentBy takes the higher of the two).
 */
let cached = null;
async function balance() {
  if (!cached || Date.now() - cached.at > 30000) cached = { at: Date.now(), sub: await subscription() };
  return cached.sub;
}

/**
 * The balance after a call, read only when the response did not say what it cost. Never fatal: a paid
 * result must reach the ledger even if the balance cannot be read (its cost is then settled later).
 */
async function afterCall(response, before) {
  if (response.headers.get('character-cost') !== null) return before;
  try {
    return await subscription();
  } catch {
    return before;
  }
}

const hashOf = (request) => createHash('sha256').update(JSON.stringify(request)).digest('hex').slice(0, 16);

function matches(id, filters) {
  if (filters.length === 0) return true;
  return filters.some((f) => (f.endsWith('*') ? id.startsWith(f.slice(0, -1)) : id === f));
}

function rates(log) {
  return { ...DEFAULT_RATES, ...(log.rates ?? {}) };
}

/** The exact request a brief makes. Its hash is the brief's identity in the ledger. */
function requestOf(brief, voices) {
  switch (brief.kind) {
    case 'sfx':
      return {
        // A second or third take of one prompt: part of the hash, never sent.
        ...(brief.take > 1 ? { take: brief.take } : {}),
        endpoint: '/v1/sound-generation',
        query: { output_format: brief.format ?? 'mp3_44100_128' },
        body: {
          text: brief.text,
          model_id: brief.model ?? 'eleven_text_to_sound_v2',
          ...(brief.duration ? { duration_seconds: brief.duration } : {}),
          prompt_influence: brief.influence ?? 0.5,
          ...(brief.loop ? { loop: true } : {}),
        },
      };
    case 'music':
      return {
        ...(brief.take > 1 ? { take: brief.take } : {}),
        endpoint: '/v1/music',
        query: { output_format: brief.format ?? 'mp3_44100_128' },
        body: {
          prompt: brief.prompt,
          music_length_ms: brief.lengthMs,
          model_id: brief.model ?? 'music_v2_5',
          force_instrumental: true,
        },
      };
    case 'line': {
      const voice = voices[brief.voice];
      if (!voice?.voice_id) throw new Error(`${brief.id}: voice ${brief.voice} has not been saved yet (design, then save-voice)`);
      return {
        endpoint: `/v1/text-to-speech/${voice.voice_id}`,
        query: { output_format: brief.format ?? 'mp3_44100_128' },
        body: {
          text: brief.text,
          model_id: brief.model ?? 'eleven_v3',
          ...(brief.settings ? { voice_settings: brief.settings } : {}),
          ...(brief.seed !== undefined ? { seed: brief.seed } : {}),
        },
      };
    }
    default:
      throw new Error(`${brief.id}: unknown kind ${brief.kind}`);
  }
}

function estimate(brief, log) {
  const r = rates(log);
  if (brief.kind === 'sfx') return brief.duration ? Math.ceil(brief.duration * r.sfxPerSecond) : r.sfxAuto;
  if (brief.kind === 'music') return Math.ceil((brief.lengthMs / 1000) * r.musicPerSecond);
  if (brief.kind === 'line') return Math.ceil(brief.text.length * r.ttsPerChar);
  return 0;
}

const extOf = (format) => (format.startsWith('mp3') ? 'mp3' : format.startsWith('pcm') ? 'wav' : format.split('_')[0]);

/** Raw PCM (16-bit little-endian) wrapped in a WAV header. */
function wav(pcm, rate, channels) {
  const head = Buffer.alloc(44);
  head.write('RIFF', 0);
  head.writeUInt32LE(36 + pcm.length, 4);
  head.write('WAVE', 8);
  head.write('fmt ', 12);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(channels, 22);
  head.writeUInt32LE(rate, 24);
  head.writeUInt32LE(rate * channels * 2, 28);
  head.writeUInt16LE(channels * 2, 32);
  head.writeUInt16LE(16, 34);
  head.write('data', 36);
  head.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([head, pcm]);
}

/** Credits this job has spent: the ledger's sum, or the account's count if that is higher (it lags a call or two). */
function spentBy(log, sub) {
  return Math.max(sub.used - log.baseline.used, log.entries.reduce((sum, e) => sum + (e.cost ?? 0), 0));
}

/** What a call cost: the response's `character-cost` header, else the change in the account's count. */
function costOf(response, before, after) {
  const header = Number(response?.headers.get('character-cost'));
  return Number.isFinite(header) && response.headers.get('character-cost') !== null ? header : after.used - before.used;
}

/** Refuses a call that would take this job past its cap. Returns the balance before the call. */
async function guard(log, cost, what) {
  const sub = await balance();
  log.entries = ledger().entries;
  const spent = spentBy(log, sub);
  if (spent + cost > log.cap) {
    throw new Error(`${what}: refused, the job has spent ${spent} of its ${log.cap} credits and this would cost about ${cost}`);
  }
  if (sub.used + cost > sub.limit) throw new Error(`${what}: refused, the account has ${sub.limit - sub.used} credits left`);
  return sub;
}

/** Appends to the ledger as it is on disk now, so two runs at once never lose each other's rows. */
async function record(log, entry) {
  const fresh = ledger();
  fresh.entries.push(entry);
  saveLedger(fresh);
  log.entries = fresh.entries;
}

async function makeOne(brief, log, briefs, dry) {
  const request = requestOf(brief, log.voices);
  const hash = hashOf(request);
  const done = log.entries.find((e) => e.hash === hash && e.ok);
  if (done) {
    console.log(`skip  ${brief.id}: made on ${done.date} (${done.file})`);
    return;
  }
  const cost = estimate(brief, log);
  const ext = extOf(request.query.output_format);
  const file = join(brief.kind === 'line' ? 'voice' : brief.kind, `${brief.id.replaceAll('/', '__')}.${ext}`);
  const path = join(log.raw, file);
  if (existsSync(path)) {
    console.log(`skip  ${brief.id}: ${path} exists`);
    return;
  }
  if (dry) {
    console.log(`would make ${brief.id} (~${cost} credits) -> ${path}`);
    return;
  }
  const before = await guard(log, cost, brief.id);
  const url = `${API}${request.endpoint}?${new URLSearchParams(request.query)}`;
  const started = Date.now();
  let response;
  try {
    response = await fetch(url, { method: 'POST', headers: headers({ 'content-type': 'application/json' }), body: JSON.stringify(request.body) });
  } catch (error) {
    const after = await subscription();
    await record(log, { id: brief.id, kind: brief.kind, hash, request, date: new Date().toISOString(), ok: false, error: String(error), cost: after.used - before.used });
    throw error;
  }
  if (!response.ok) {
    const text = (await response.text()).slice(0, 600);
    const after = await subscription();
    await record(log, {
      id: brief.id,
      kind: brief.kind,
      hash,
      request,
      date: new Date().toISOString(),
      ok: false,
      status: response.status,
      error: text,
      headers: kept(response),
      cost: costOf(response, before, after),
    });
    throw new Error(`${brief.id}: ${response.status} ${text}`);
  }
  let bytes = Buffer.from(await response.arrayBuffer());
  const format = request.query.output_format;
  // Raw PCM carries no channel count: sound effects and music come back in stereo.
  if (format.startsWith('pcm_')) bytes = wav(bytes, Number(format.split('_')[1]), brief.channels ?? 2);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, bytes);
  const after = await afterCall(response, before);
  const spent = costOf(response, before, after);
  await record(log, {
    id: brief.id,
    kind: brief.kind,
    hash,
    request,
    date: new Date().toISOString(),
    ok: true,
    file,
    bytes: bytes.length,
    seconds: Math.round((Date.now() - started) / 100) / 10,
    headers: kept(response),
    creditsBefore: before.used,
    cost: spent,
  });
  console.log(`made  ${brief.id}: ${spent} credits (estimate ${cost}), ${bytes.length} bytes -> ${path}`);
  void briefs;
}

async function design(name, log, briefs, dry) {
  const brief = briefs.voices.find((v) => v.id === name);
  if (!brief) throw new Error(`no voice brief ${name}`);
  const body = {
    voice_description: brief.description,
    model_id: brief.model ?? 'eleven_ttv_v3',
    text: brief.text,
    ...(brief.loudness !== undefined ? { loudness: brief.loudness } : {}),
    ...(brief.guidance !== undefined ? { guidance_scale: brief.guidance } : {}),
    ...(brief.seed !== undefined ? { seed: brief.seed } : {}),
  };
  const request = { endpoint: '/v1/text-to-voice/design', query: {}, body };
  const hash = hashOf(request);
  const done = log.entries.find((e) => e.hash === hash && e.ok);
  if (done) {
    console.log(`skip  design ${name}: made on ${done.date}`);
    return;
  }
  const r = rates(log);
  if (dry) {
    console.log(`would design ${name} (~${r.designPerCall} credits)`);
    return;
  }
  const before = await guard(log, r.designPerCall, `design ${name}`);
  const response = await fetch(`${API}${request.endpoint}`, { method: 'POST', headers: headers({ 'content-type': 'application/json' }), body: JSON.stringify(body) });
  if (!response.ok) {
    const text = (await response.text()).slice(0, 600);
    const after = await subscription();
    await record(log, { id: `design/${name}`, kind: 'design', hash, request, date: new Date().toISOString(), ok: false, status: response.status, error: text, cost: costOf(response, before, after) });
    throw new Error(`design ${name}: ${response.status} ${text}`);
  }
  const data = await response.json();
  const previews = [];
  data.previews.forEach((preview, index) => {
    const file = join('design', `${name}-${index + 1}.mp3`);
    mkdirSync(join(log.raw, 'design'), { recursive: true });
    writeFileSync(join(log.raw, file), Buffer.from(preview.audio_base_64, 'base64'));
    previews.push({ preview: index + 1, generated_voice_id: preview.generated_voice_id, file, seconds: preview.duration_secs });
  });
  const after = await afterCall(response, before);
  await record(log, {
    id: `design/${name}`,
    kind: 'design',
    hash,
    request,
    date: new Date().toISOString(),
    ok: true,
    previews,
    headers: kept(response),
    creditsBefore: before.used,
    creditsAfter: after.used,
    cost: costOf(response, before, after),
  });
  console.log(`designed ${name}: ${costOf(response, before, after)} credits, previews in ${join(log.raw, 'design')}`);
}

async function saveVoice(name, pick, log, briefs) {
  const brief = briefs.voices.find((v) => v.id === name);
  const made = [...log.entries].reverse().find((e) => e.id === `design/${name}` && e.ok);
  if (!brief || !made) throw new Error(`design ${name} first`);
  const preview = made.previews.find((p) => p.preview === Number(pick));
  if (!preview) throw new Error(`no preview ${pick} for ${name}`);
  if (log.voices[name]?.voice_id) throw new Error(`${name} is already saved as ${log.voices[name].voice_id}`);
  const sub = await subscription();
  if (sub.voices >= sub.voiceLimit) throw new Error('no free voice slot on the account');
  const body = {
    voice_name: `Riftward ${brief.name}`,
    voice_description: brief.description,
    generated_voice_id: preview.generated_voice_id,
    labels: { project: 'riftward', hero: name },
  };
  const response = await fetch(`${API}/v1/text-to-voice`, { method: 'POST', headers: headers({ 'content-type': 'application/json' }), body: JSON.stringify(body) });
  if (!response.ok) throw new Error(`save ${name}: ${response.status} ${(await response.text()).slice(0, 400)}`);
  const data = await response.json();
  // Saving a designed voice is free; the account's count moves only by other calls that lag.
  const cost = 0;
  const fresh = ledger();
  fresh.voices[name] = { voice_id: data.voice_id, preview: Number(pick), generated_voice_id: preview.generated_voice_id, name: body.voice_name, date: new Date().toISOString(), cost };
  saveLedger(fresh);
  console.log(`saved ${name} as ${data.voice_id} (${cost} credits)`);
}

async function stt(file, log) {
  const before = await guard(log, 50, `stt ${file}`);
  const form = new FormData();
  form.append('model_id', 'scribe_v1');
  form.append('file', new Blob([readFileSync(file)]), file.split('/').pop());
  const response = await fetch(`${API}/v1/speech-to-text`, { method: 'POST', headers: headers(), body: form });
  const after = await afterCall(response, before);
  if (!response.ok) throw new Error(`stt: ${response.status} ${(await response.text()).slice(0, 400)}`);
  const data = await response.json();
  const cost = costOf(response, before, after);
  const fresh = ledger();
  fresh.stt ??= [];
  fresh.stt.push({ file: file.split('/').pop(), date: new Date().toISOString(), text: data.text, cost });
  fresh.entries.push({ id: `stt/${file.split('/').pop()}`, kind: 'stt', date: new Date().toISOString(), ok: true, cost });
  saveLedger(fresh);
  console.log(JSON.stringify({ text: data.text, cost }));
}

/** A brief with `takes: n` stands for n briefs: the first keeps its id, the others are `id@2`, `id@3`. */
function takes(brief, kind) {
  return Array.from({ length: brief.takes ?? 1 }, (_, i) => ({ ...brief, kind, take: i + 1, id: i === 0 ? brief.id : `${brief.id}@${i + 1}` }));
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  const dry = rest.includes('--dry');
  const args = rest.filter((a) => a !== '--dry');
  const log = ledger();
  if (!log) throw new Error(`no ledger at ${LOG}`);
  const briefs = readJson(BRIEFS, { sfx: [], music: [], voices: [], lines: [] });
  const all = [
    ...briefs.sfx.flatMap((b) => takes(b, 'sfx')),
    ...briefs.music.flatMap((b) => takes(b, 'music')),
    ...briefs.lines.map((b) => ({ ...b, kind: 'line' })),
  ];
  switch (command) {
    case 'credits': {
      const sub = await subscription();
      const spent = spentBy(log, sub);
      console.log(`account: ${sub.used} of ${sub.limit} used, ${sub.limit - sub.used} left; voices ${sub.voices}/${sub.voiceLimit}`);
      console.log(`this job: ${spent} of its ${log.cap} cap (${log.cap - spent} left); ledger sum ${log.entries.reduce((s, e) => s + (e.cost ?? 0), 0)}`);
      return;
    }
    case 'plan': {
      let total = 0;
      for (const brief of all.filter((b) => matches(b.id, args))) {
        let request;
        try {
          request = requestOf(brief, log.voices);
        } catch (error) {
          console.log(`wait  ${brief.id}: ${error.message}`);
          total += estimate(brief, log);
          continue;
        }
        const hash = hashOf(request);
        if (log.entries.some((e) => e.hash === hash && e.ok)) continue;
        const cost = estimate(brief, log);
        total += cost;
        console.log(`todo  ${brief.id} ~${cost}`);
      }
      console.log(`estimated total: ${total} credits`);
      return;
    }
    case 'make': {
      if (args.length === 0) throw new Error('make needs a filter');
      for (const brief of all.filter((b) => matches(b.id, args))) await makeOne(brief, log, briefs, dry);
      return;
    }
    case 'design':
      return design(args[0], log, briefs, dry);
    case 'save-voice':
      return saveVoice(args[0], args[1], log, briefs);
    case 'stt':
      return stt(args[0], log);
    default:
      console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 24).join('\n'));
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
