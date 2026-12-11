import { describe, expect, it } from 'vitest';
import { CONTENT } from '../data';
import { STARTER_PLACEMENTS } from '../data/starters';
import { runHeadless } from './headless';
import { createSim, dispatch, drainEvents, step, type Sim } from './sim';
import { deriveHeroStats, xpToNext } from './stats';
import type { Content, SimEvent } from './types';

function placeStarters(sim: Sim): void {
  for (const p of STARTER_PLACEMENTS) {
    const res = dispatch(sim, { type: 'placeHero', ...p });
    expect(res).toEqual({ ok: true });
  }
}

/** Steps until `done` returns true for a drained batch of events. Returns everything seen. */
function runUntil(sim: Sim, done: (batch: SimEvent[]) => boolean, maxSteps = 20_000): SimEvent[] {
  const seen: SimEvent[] = [];
  for (let i = 0; i < maxSteps; i++) {
    step(sim);
    const batch = drainEvents(sim);
    seen.push(...batch);
    if (done(batch)) return seen;
  }
  throw new Error('runUntil: condition not reached');
}

describe('determinism', () => {
  const play = (seed: number): string => {
    const sim = createSim(CONTENT, seed);
    placeStarters(sim);
    dispatch(sim, { type: 'startWave' });
    for (let i = 0; i < 1500; i++) {
      if (i === 200 && sim.state.enemies[0]) dispatch(sim, { type: 'setFocus', enemyId: sim.state.enemies[0].id });
      if (sim.state.phase === 'prep') dispatch(sim, { type: 'startWave' });
      step(sim);
    }
    return JSON.stringify(sim.state);
  };

  it('same seed and same commands give the same state', () => {
    expect(play(1234)).toBe(play(1234));
  });

  it('a different seed gives a different run', () => {
    expect(play(1234)).not.toBe(play(99));
  });
});

describe('commands', () => {
  it('rejects bad placements and accepts a move only between waves', () => {
    const sim = createSim(CONTENT, 1);
    expect(dispatch(sim, { type: 'placeHero', heroId: 'nobody', col: 7, row: 3 }).ok).toBe(false);
    expect(dispatch(sim, { type: 'placeHero', heroId: 'kaede', col: 5, row: 4 }).ok).toBe(false); // path
    expect(dispatch(sim, { type: 'placeHero', heroId: 'kaede', col: 39, row: 27 }).ok).toBe(false); // not next to the path
    expect(dispatch(sim, { type: 'placeHero', heroId: 'kaede', col: 40, row: 3 }).ok).toBe(false); // outside the map
    expect(dispatch(sim, { type: 'placeHero', heroId: 'kaede', col: 7, row: 3 }).ok).toBe(true);
    expect(dispatch(sim, { type: 'placeHero', heroId: 'juno', col: 7, row: 3 }).ok).toBe(false); // occupied

    // Heroes are unique: placing the same hero again moves it.
    expect(dispatch(sim, { type: 'placeHero', heroId: 'kaede', col: 7, row: 5 }).ok).toBe(true);
    expect(sim.state.heroes).toHaveLength(1);
    expect(sim.state.heroes[0]).toMatchObject({ col: 7, row: 5 });

    expect(dispatch(sim, { type: 'startWave' }).ok).toBe(true);
    expect(dispatch(sim, { type: 'startWave' }).ok).toBe(false);
    expect(dispatch(sim, { type: 'placeHero', heroId: 'kaede', col: 7, row: 3 }).ok).toBe(false);
    expect(dispatch(sim, { type: 'setSpeed', speed: 3 }).ok).toBe(true);
    expect(sim.state.speed).toBe(3);
  });

  it('does not advance during the prep phase', () => {
    const sim = createSim(CONTENT, 1);
    step(sim);
    step(sim);
    expect(sim.state.tick).toBe(0);
    expect(sim.state.phase).toBe('prep');
  });
});

describe('leaks', () => {
  it('an undefended enemy costs base HP when it reaches the citadel', () => {
    const sim = createSim(CONTENT, 7);
    dispatch(sim, { type: 'startWave' });
    const seen = runUntil(sim, (batch) => batch.some((e) => e.type === 'leak'));
    const leak = seen.find((e) => e.type === 'leak');
    expect(leak).toMatchObject({ type: 'leak', hpLost: 1, baseHp: CONTENT.balance.baseHp - 1 });
    expect(sim.state.baseHp).toBe(CONTENT.balance.baseHp - 1);
  });

  it('enough leaks lose the run', () => {
    const sim = createSim({ ...CONTENT, balance: { ...CONTENT.balance, baseHp: 3 } }, 7);
    dispatch(sim, { type: 'startWave' });
    const seen = runUntil(sim, (batch) => batch.some((e) => e.type === 'runLost'));
    expect(seen.at(-1)).toMatchObject({ type: 'runLost', reason: 'baseDestroyed', wave: 1 });
    expect(sim.state.phase).toBe('lost');
    expect(dispatch(sim, { type: 'startWave' }).ok).toBe(false);
  });

  it('a leaked boss loses the run outright', () => {
    const oneWave: Content = { ...CONTENT, waves: { ...CONTENT.waves, totalWaves: 1, finalWave: 1, eliteWaves: [], bossWaves: [] } };
    const sim = createSim(oneWave, 7);
    dispatch(sim, { type: 'startWave' });
    const seen = runUntil(sim, (batch) => batch.some((e) => e.type === 'runLost'), 60_000);
    expect(seen.at(-1)).toMatchObject({ type: 'runLost', reason: 'bossLeaked' });
    expect(sim.state.baseHp).toBeGreaterThan(0);
  });
});

describe('winning', () => {
  it('clearing the last wave wins the run', () => {
    const short: Content = { ...CONTENT, waves: { ...CONTENT.waves, totalWaves: 2, finalWave: 99, eliteWaves: [], bossWaves: [] } };
    const sim = createSim(short, 3);
    placeStarters(sim);
    const result = runHeadless(sim, { maxSteps: 40_000, keepEvents: true });
    expect(result.outcome).toBe('won');
    expect(result.events.filter((e) => e.type === 'waveEnd').map((e) => (e.type === 'waveEnd' ? e.wave : 0))).toEqual([1, 2]);
    expect(result.events.at(-1)).toEqual({ type: 'runWon' });
    expect(sim.state.baseHp).toBe(CONTENT.balance.baseHp);
  });
});

describe('combat rewards', () => {
  it('kills pay gold and XP, and heroes level up', () => {
    const sim = createSim(CONTENT, 42);
    placeStarters(sim);
    const result = runHeadless(sim, { maxSteps: 60_000, keepEvents: true, stopAfterWave: 4 });
    expect(result.outcome).toBe('stopped');
    const kills = result.events.filter((e) => e.type === 'kill');
    expect(kills.length).toBeGreaterThan(20);
    const bounty = kills.reduce((sum, e) => sum + (e.type === 'kill' ? e.gold : 0), 0);
    const clears = result.events.reduce((sum, e) => sum + (e.type === 'waveEnd' ? e.gold : 0), 0);
    expect(sim.state.gold).toBe(CONTENT.balance.startGold + bounty + clears);

    const levelUps = result.events.filter((e) => e.type === 'levelUp');
    expect(levelUps.length).toBeGreaterThan(0);
    const leveled = sim.state.heroes.find((h) => h.level > 1)!;
    const def = CONTENT.heroes.find((h) => h.id === leveled.defId)!;
    expect(leveled.stats).toEqual(deriveHeroStats(def, leveled.level, CONTENT.balance));
    expect(leveled.stats.damage).toBeGreaterThan(deriveHeroStats(def, 1, CONTENT.balance).damage);
    expect(leveled.xp).toBeLessThan(xpToNext(leveled.level, CONTENT.balance));
  });

  it('waveEnd names the hero with the most damage as MVP', () => {
    const sim = createSim(CONTENT, 42);
    placeStarters(sim);
    dispatch(sim, { type: 'startWave' });
    const seen = runUntil(sim, (batch) => batch.some((e) => e.type === 'waveEnd'));
    const end = seen.find((e) => e.type === 'waveEnd');
    if (end?.type !== 'waveEnd' || !end.mvp) throw new Error('expected a waveEnd with an MVP');

    const damageByHero = new Map<number, number>();
    for (const e of seen) {
      if (e.type !== 'damage') continue;
      damageByHero.set(e.heroUid, (damageByHero.get(e.heroUid) ?? 0) + e.amount);
    }
    const top = [...sim.state.heroes].sort((a, b) => b.waveDamage - a.waveDamage)[0]!;
    expect(end.wave).toBe(1);
    expect(end.mvp.heroUid).toBe(top.uid);
    expect(end.mvp.damage).toBe(top.waveDamage);
    expect(end.mvp.damage).toBeGreaterThan(0);
    // Credited damage never exceeds raw hit damage (overkill is not counted).
    expect(end.mvp.damage).toBeLessThanOrEqual(damageByHero.get(top.uid)!);
    expect(sim.state.phase).toBe('prep');
  });

  it('focus fire overrides the default target', () => {
    const sim = createSim(CONTENT, 5);
    dispatch(sim, { type: 'placeHero', heroId: 'juno', col: 7, row: 3 });
    dispatch(sim, { type: 'startWave' });
    const juno = sim.state.heroes[0]!;
    const inRange = () =>
      sim.state.enemies.filter((e) => Math.hypot(e.x - (juno.col + 0.5), e.y - (juno.row + 0.5)) <= juno.stats.range - 0.3);
    runUntil(sim, () => inRange().length >= 2);
    // Default target is the leader. Order the hero onto the enemy at the back instead.
    const back = inRange().sort((a, b) => a.dist - b.dist)[0]!;
    expect(dispatch(sim, { type: 'setFocus', enemyId: back.id, heroUid: juno.uid }).ok).toBe(true);
    const seen = runUntil(sim, (batch) => batch.some((e) => e.type === 'damage'));
    expect(seen.find((e) => e.type === 'damage')).toMatchObject({ enemyId: back.id });
    expect(dispatch(sim, { type: 'setFocus', enemyId: 999_999 }).ok).toBe(false);
  });
});

describe('hero stats', () => {
  const kaede = CONTENT.heroes.find((h) => h.id === 'kaede')!;

  it('applies attribute effects', () => {
    const s = deriveHeroStats(kaede, 1, CONTENT.balance);
    expect(s.agi).toBe(25);
    expect(s.damage).toBe(kaede.attack.baseDamage + 25 * CONTENT.balance.attr.damagePerPrimary);
    expect(s.attackSpeed).toBeCloseTo(kaede.attack.baseSpeed * (1 + 25 * CONTENT.balance.attr.attackSpeedPerAgi));
    expect(s.critChance).toBeCloseTo(CONTENT.balance.baseCrit + 25 * CONTENT.balance.attr.critPerAgi);
  });

  it('applies modifiers through the same function', () => {
    const base = deriveHeroStats(kaede, 3, CONTENT.balance);
    const modded = deriveHeroStats(kaede, 3, CONTENT.balance, [
      { stat: 'agi', add: 10 },
      { stat: 'damage', mul: 0.5 },
      { stat: 'range', add: 1 },
    ]);
    expect(modded.agi).toBe(base.agi + 10);
    expect(modded.range).toBe(base.range + 1);
    // +10 Agility raises damage (primary attribute) before the +50% multiplier.
    expect(modded.damage).toBeCloseTo((base.damage + 10 * CONTENT.balance.attr.damagePerPrimary) * 1.5);
    expect(modded.attackSpeed).toBeGreaterThan(base.attackSpeed);
  });
});
