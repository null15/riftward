#!/usr/bin/env node
/**
 * Captures the round 5 backdrops from the running game, with no HUD, at 1920 x 1080, and dumps the run's real
 * numbers (waves, heroes, shop, stash, contracts, Portal) to art/capture.json for the mockups to quote.
 *
 * Needs the dev server: `node --run dev -- --port 5210 --strictPort`. Starts its own headless Chrome (the newest
 * chrome-headless-shell under ~/.t3/tools), on SwiftShader but reporting a GPU name, so the battlefield builds its
 * high quality tier. Stops that Chrome when done.
 *
 * The run: seed 11, Adventure 1. Six heroes bought and placed by hand (gold and Command raised for the capture
 * only), trained to levels 1 to 5, waves 1 to 4 played headless with two easy contracts signed a wave, items
 * bought at the Armoury, then wave 5 (the Rift Knight elite) started for the combat shot.
 *
 * Shots (art/*.jpg): camp (key art behind the camp, panel hidden), prep (prep of wave 5, whole map), hero (Kaede
 * selected, range shown), combat (wave 5 under way, the elite on the road).
 *
 * Run: node docs/mockups/hud5/capture.mjs [port]
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const ART = path.join(HERE, 'art');
const PORT = Number(process.argv[2] || 5210);
const DEBUG = 9341;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function chromeBinary() {
  const root = path.join(os.homedir(), '.t3/tools/chrome-headless-shell/linux64');
  const versions = fs.readdirSync(root).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  return path.join(root, versions.at(-1), 'chrome-headless-shell');
}

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'hud5-capture-'));
const chrome = spawn(chromeBinary(), [
  '--no-sandbox', `--remote-debugging-port=${DEBUG}`, '--window-size=1920,1080', '--force-device-scale-factor=1',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars',
  `--user-data-dir=${profile}`, 'about:blank',
], { stdio: 'ignore' });

let ws, nextId = 0;
const pending = new Map();
const send = (method, params = {}) => new Promise((resolve) => {
  const id = ++nextId;
  pending.set(id, resolve);
  ws.send(JSON.stringify({ id, method, params }));
});
async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400));
  return r.result?.result?.value;
}
async function shot(name) {
  await sleep(12000); // SwiftShader draws a frame every few seconds: let floaters fade and the camera settle
  const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
  fs.writeFileSync(path.join(ART, `${name}.jpg`), Buffer.from(r.result.data, 'base64'));
  console.log('shot', name);
}

try {
  for (let i = 0; i < 50; i++) {
    try { await fetch(`http://127.0.0.1:${DEBUG}/json/version`); break; } catch { await sleep(200); }
  }
  const tab = await (await fetch(`http://127.0.0.1:${DEBUG}/json/new?about:blank`, { method: 'PUT' })).json();
  ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  // Report a GPU so the battlefield picks its high quality tier (it drops to low on SwiftShader).
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `
    for (const C of [WebGLRenderingContext, WebGL2RenderingContext]) {
      const g = C.prototype.getParameter;
      C.prototype.getParameter = function (p) { return p === 0x9246 ? 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060)' : g.call(this, p); };
    }` });
  await send('Page.navigate', { url: `http://localhost:${PORT}/?seed=11` });
  for (let i = 0; i < 120 && !(await evaluate('!!window.__riftward && !!window.__battlefield').catch(() => false)); i++) await sleep(500);
  await sleep(4000);

  // The camp: the key art behind it, with the camp's own panel hidden.
  await evaluate(`(() => { __riftward.actions.setPanel('camp');
    const s = document.createElement('style'); s.id = 'hide'; s.textContent = '.ink-front .hub, .fps-meter { visibility: hidden !important; }';
    document.head.append(s); })()`);
  await shot('camp');

  // The run.
  await evaluate(`(() => {
    document.getElementById('hide').textContent = '#app > div:not(:first-child), .fps-meter, #app > div:first-child > :not(canvas) { visibility: hidden !important; }';
    const R = __riftward; R.actions.play(1); const s = R.sim.state;
    s.gold = 9000; s.command = 8; // capture only: more heroes than wave 1 could pay for
    const at = { kaede: [7, 5], brann: [12, 3], lysa: [10, 2], elowen: [10, 6], juno: [6, 7], orrin: [3, 3] };
    for (const id of Object.keys(at)) { s.shop.heroes[0] = { heroId: id, price: 50, locked: false }; R.send({ type: 'buyHero', slot: 0 }); }
    for (const h of [...s.bench]) R.send({ type: 'placeHero', heroUid: h.uid, col: at[h.defId][0], row: at[h.defId][1] });
    for (const h of s.heroes) { R.send({ type: 'builderFinish', heroUid: h.uid }); for (let k = 0; k < 8 && h.progress < 1; k++) R.advance(3); }
    const lv = { kaede: 4, brann: 3, lysa: 2, elowen: 2 };
    for (const h of s.heroes) for (let i = 1; i < (lv[h.defId] || 1); i++) R.send({ type: 'trainHero', heroUid: h.uid });
    const pick = () => { for (const h of s.heroes) for (let i = 0; i < 4; i++) if (h.offers[i] && !h.talents[i] && !(h.defId === 'kaede' && i > 0)) R.send({ type: 'pickTalent', heroUid: h.uid, slot: i, talentId: h.offers[i][0] }); };
    pick();
    for (let w = 0; w < 4; w++) {
      for (const c of s.contracts.slice(0, 2)) if (c && !c.accepted) R.send({ type: 'setContract', contractId: c.id, accepted: true });
      R.send({ type: 'startWave' });
      for (let i = 0; i < 20 && s.phase === 'combat'; i++) R.advance(30);
      pick();
    }
    // Kaede reaches level 5 now, after her slot 1 talent, so her slot 2 offer waits.
    const k = s.heroes.find((h) => h.defId === 'kaede'); R.send({ type: 'trainHero', heroUid: k.uid });
    // A stash: buy what the Armoury offers, three times, then equip three on Kaede.
    for (let r = 0; r < 3; r++) { for (let i = 0; i < 4; i++) R.send({ type: 'buyItem', slot: i }); R.send({ type: 'rerollShop', kind: 'item' }); }
    const stash = [...s.stash];
    stash.slice(0, 3).forEach((it, i) => R.send({ type: 'equipItem', itemUid: it.uid, heroUid: k.uid, slot: i }));
    R.send({ type: 'builderMove', col: 14, row: 7 }); R.advance(4);
    R.actions.select(null);
  })()`);

  // Data for the mockups. Raw sim state, trimmed to what the HUD shows.
  const data = await evaluate(`(() => {
    const sim = __riftward.sim, s = sim.state;
    const wave = (i) => { const x = sim.waves[i - 1]; const c = {}; for (const sp of x.spawns) { const key = sp.enemyId + (sp.trait ? '/' + sp.trait : ''); c[key] = (c[key] || 0) + 1; } return { wave: i, kind: x.kind, groups: c }; };
    const clean = (o) => JSON.parse(JSON.stringify(o, (k, v) => (k === 'rng' || k === 'gearRng' ? undefined : v)));
    return clean({ wave: s.wave, phase: s.phase, gold: s.gold, baseHp: s.baseHp, command: s.command, attunement: s.attunement,
      waves: [5, 6, 7, 8].map(wave), heroes: s.heroes, bench: s.bench, stash: s.stash, shop: s.shop,
      contracts: s.contracts, portal: s.portal, expeditions: s.expeditions, affixes: s.affixes, stats: s.stats });
  })()`);
  fs.writeFileSync(path.join(ART, 'capture.json'), JSON.stringify(data, null, 1));
  console.log('data: wave', data.wave, data.phase, 'heroes', data.heroes.length, 'stash', data.stash.length);

  // Whole map: the furthest zoom, centred (the camera clamps the pan there).
  await evaluate(`(() => { const c = document.querySelector('#app canvas');
    c.dispatchEvent(new WheelEvent('wheel', { deltaY: 600, clientX: 960, clientY: 540, bubbles: true, cancelable: true })); })()`);
  await shot('prep');
  const kaede = data.heroes.find((h) => h.defId === 'kaede').uid;
  await evaluate(`__riftward.actions.select(${kaede})`);
  await shot('hero');
  await evaluate(`(() => { const R = __riftward; R.actions.select(null); R.send({ type: 'startWave' }); R.advance(17); })()`);
  await shot('combat');
  const combat = await evaluate(`(() => { const s = __riftward.sim.state;
    return { waveTime: s.waveTime, enemies: s.enemies.map((e) => ({ defId: e.defId, hp: Math.round(e.hp), maxHp: Math.round(e.maxHp) })),
      spawnsLeft: s.spawns.length - s.spawnCursor, heroes: s.heroes.map((h) => ({ defId: h.defId, level: h.level, waveDamage: Math.round(h.waveDamage), totalDamage: Math.round(h.totalDamage), waveKills: h.waveKills, totalKills: h.totalKills })) }; })()`);
  fs.writeFileSync(path.join(ART, 'capture-combat.json'), JSON.stringify(combat, null, 1));
  console.log('combat: enemies', combat.enemies.length);
} finally {
  ws?.close();
  chrome.kill();
  await sleep(500);
  fs.rmSync(profile, { recursive: true, force: true });
}
