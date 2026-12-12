import { describe, expect, it } from 'vitest';
import { CUES, type CueDef } from './assets';
import { CueGate, RANK_WINDOW, TakeBag } from './gate';

const defs: Record<string, CueDef> = CUES;

describe('retrigger and voice limits', () => {
  it('holds a cue back for its minimum interval', () => {
    const gate = new CueGate(defs);
    const interval = defs['hit.slash']!.minInterval!;
    expect(gate.admit('hit.slash', 10, 0.05)).toBe('play');
    expect(gate.admit('hit.slash', 10 + interval / 2, 0.05)).toBe('interval');
    expect(gate.admit('hit.slash', 10 + interval * 1.01, 0.05)).toBe('play');
  });

  it('caps the voices of one cue until one ends', () => {
    const gate = new CueGate(defs);
    const max = defs['death.large']!.maxVoices!;
    const gap = defs['death.large']!.minInterval! * 1.01;
    for (let i = 0; i < max; i++) expect(gate.admit('death.large', i * gap, 5)).toBe('play');
    expect(gate.admit('death.large', max * gap, 5)).toBe('voices');
    expect(gate.admit('death.large', 5.01, 5)).toBe('play');
  });

  it('starts one sound for 500 hits delivered at once', () => {
    const gate = new CueGate(defs);
    let played = 0;
    for (let i = 0; i < 500; i++) if (gate.admit('hit.shot', 3, 0.3) === 'play') played++;
    expect(played).toBe(1);
  });

  it('keeps 4x speed with hundreds of hits under the cue’s ceiling', () => {
    const gate = new CueGate(defs);
    const def = defs['hit.smash']!;
    let played = 0;
    // A hit every 5 ms for 10 s: 2,000 hits.
    for (let i = 0; i < 2000; i++) if (gate.admit('hit.smash', i * 0.005, 0.5) === 'play') played++;
    const byInterval = 10 / def.minInterval! + 1;
    const byVoices = (10 / 0.5) * def.maxVoices! + def.maxVoices!;
    expect(played).toBeLessThanOrEqual(Math.min(byInterval, byVoices));
    expect(played).toBeGreaterThan(10);
  });

  it('lets a purchase outrank the click and the window close of the same press', () => {
    const gate = new CueGate(defs);
    expect(gate.admit('eco.buyHero', 1, 0.7)).toBe('play');
    expect(gate.admit('ui.select', 1, 0.2)).toBe('rank');
    expect(gate.admit('ui.close', 1.01, 0.2)).toBe('rank');
    expect(gate.admit('ui.click', 1.02, 0.05)).toBe('rank');
    expect(gate.admit('ui.click', 1 + RANK_WINDOW + 0.01, 0.05)).toBe('play');
  });

  it('lets an open outrank its own click, but not the reverse', () => {
    const gate = new CueGate(defs);
    expect(gate.admit('ui.open', 2, 0.2)).toBe('play');
    expect(gate.admit('ui.click', 2, 0.05)).toBe('rank');
    const other = new CueGate(defs);
    expect(other.admit('ui.click', 2, 0.05)).toBe('play');
    expect(other.admit('ui.open', 2, 0.2)).toBe('play');
  });

  it('never lets combat silence the interface', () => {
    const gate = new CueGate(defs);
    expect(gate.admit('hit.slash', 4, 0.3)).toBe('play');
    expect(gate.admit('death.small', 4, 0.3)).toBe('play');
    expect(gate.admit('eco.gold', 4, 0.3)).toBe('play');
    expect(gate.admit('ui.click', 4, 0.05)).toBe('play');
  });

  it('forgets everything for a new run', () => {
    const gate = new CueGate(defs);
    gate.admit('battle.leak', 1, 1);
    gate.clear();
    expect(gate.admit('battle.leak', 1, 1)).toBe('play');
  });
});

describe('take bags', () => {
  it('never repeats a take twice in a row and uses every take', () => {
    let seed = 7;
    const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const bag = new TakeBag(3, random);
    const draws = Array.from({ length: 300 }, () => bag.next());
    for (let i = 1; i < draws.length; i++) expect(draws[i]).not.toBe(draws[i - 1]);
    expect(new Set(draws)).toEqual(new Set([0, 1, 2]));
  });

  it('plays the only take of a single-file cue', () => {
    const bag = new TakeBag(1);
    expect([bag.next(), bag.next()]).toEqual([0, 0]);
  });
});
