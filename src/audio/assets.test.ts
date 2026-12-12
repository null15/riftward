import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CUES, MUSIC, allFiles, type CueDef } from './assets';

/**
 * The asset map, the files on disk, the build script's list and the credits
 * must agree both ways: a missing file is a silent 404 in the game, and a file
 * nothing names is dead weight with no credit check.
 */
const ROOT = join(import.meta.dirname, '..', '..');
const AUDIO = join(ROOT, 'public', 'audio');

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [relative(AUDIO, full).split('\\').join('/')];
  });
}

const onDisk = walk(AUDIO).sort();
const named = [...new Set(allFiles())].sort();

describe('audio assets', () => {
  it('has a file on disk for every name in the asset map, and nothing else', () => {
    expect(named.length).toBeGreaterThan(50);
    expect(onDisk).toEqual(named);
  });

  it('builds exactly these files from tools/audio/sources.json', () => {
    const spec = JSON.parse(readFileSync(join(ROOT, 'tools', 'audio', 'sources.json'), 'utf8')) as {
      sounds: { out: string }[];
      music: { out: string }[];
    };
    expect([...spec.sounds, ...spec.music].map((s) => s.out).sort()).toEqual(onDisk);
  });

  it('credits and measures every shipped file', () => {
    const credits = readFileSync(join(ROOT, 'docs', 'AUDIO_CREDITS.md'), 'utf8');
    const levels = readFileSync(join(ROOT, 'docs', 'AUDIO_LEVELS.md'), 'utf8');
    for (const file of onDisk) {
      expect(credits, file).toContain(`| \`${file}\` |`);
      expect(levels, file).toContain(`| \`${file}\` |`);
    }
    expect(credits).not.toMatch(/CC-BY|OGA-BY|GPL/);
  });

  it('stays under the size budget', () => {
    const bytes = onDisk.reduce((sum, file) => sum + statSync(join(AUDIO, file)).size, 0);
    expect(bytes).toBeLessThan(10 * 1024 * 1024);
  });

  it('gives every cue sane limits', () => {
    const cues: [string, CueDef][] = Object.entries(CUES);
    for (const [id, def] of cues) {
      expect(def.files.length, id).toBeGreaterThan(0);
      expect(def.gain ?? 1, id).toBeLessThanOrEqual(1.5);
      expect(def.minInterval ?? 0.06, id).toBeGreaterThanOrEqual(0.03);
      expect(def.maxVoices ?? 3, id).toBeLessThanOrEqual(4);
      expect(def.pitch ?? 0, id).toBeLessThanOrEqual(2);
    }
    for (const [id, def] of Object.entries(MUSIC)) expect(def.loopSeconds, id).toBeGreaterThan(30);
  });
});
