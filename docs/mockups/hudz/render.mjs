#!/usr/bin/env node
/**
 * Renders hudz mockups to PNG with the headless Chrome under ~/.t3/tools.
 * Usage: node docs/mockups/hudz/render.mjs [NN ...] [--size 1920x1080]
 * Writes renders/NN-general.png and renders/NN-hero.png (with a size suffix when not 1920x1080).
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const args = process.argv.slice(2);
let size = '1920x1080';
const si = args.indexOf('--size');
if (si >= 0) { size = args[si + 1]; args.splice(si, 2); }
const [w, h] = size.split('x').map(Number);
const root = path.join(os.homedir(), '.t3/tools/chrome-headless-shell/linux64');
const version = fs.readdirSync(root).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).at(-1);
const chrome = path.join(root, version, 'chrome-headless-shell');
const files = fs.readdirSync(HERE).filter((f) => /^\d\d-.*\.html$/.test(f))
  .filter((f) => args.length === 0 || args.includes(f.slice(0, 2)));
fs.mkdirSync(path.join(HERE, 'renders'), { recursive: true });
for (const f of files) {
  const m = fs.readFileSync(path.join(HERE, f), 'utf8').match(/states:\s*([\w -]+)/);
  const states = m ? m[1].trim().split(/\s+/) : ['general', 'hero'];
  for (const state of states) {
    const suffix = size === '1920x1080' ? '' : `-${size}`;
    const out = path.join(HERE, 'renders', `${f.slice(0, 2)}-${state}${suffix}.png`);
    const url = `file://${path.join(HERE, f)}${state === 'general' ? '' : '#' + state}`;
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'hudz-'));
    spawnSync(chrome, ['--no-sandbox', '--hide-scrollbars', `--window-size=${w},${h}`, '--force-device-scale-factor=1',
      '--allow-file-access-from-files', `--user-data-dir=${profile}`, '--virtual-time-budget=5000', `--screenshot=${out}`, url],
      { stdio: 'ignore', timeout: 60000 });
    fs.rmSync(profile, { recursive: true, force: true });
    console.log(fs.existsSync(out) ? `wrote ${path.relative(HERE, out)}` : `FAILED ${out}`);
  }
}
