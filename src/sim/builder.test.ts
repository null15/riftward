import { describe, expect, it } from 'vitest';
import { CONTENT } from '../data';
import { WORK_REACH } from './builder';
import { DT } from './core';
import { finishHeroes } from './headless';
import { createSim, dispatch, drainEvents, step, type Sim } from './sim';
import { fieldHero, grantHero, heroTiles, spawnEnemy, startEmptyWave, tinyContent, type Cell } from './testkit';
import type { HeroState, SimEvent } from './types';

/** Steps until `done` is true, at most `max` steps. Returns the events seen. */
function stepUntil(sim: Sim, done: () => boolean, max = 30 * 60): SimEvent[] {
  const seen: SimEvent[] = [];
  for (let i = 0; i < max && !done(); i++) {
    step(sim);
    seen.push(...drainEvents(sim));
  }
  if (!done()) throw new Error('stepUntil: not reached');
  return seen;
}

/** Places a benched hero with the command a player sends. */
function place(sim: Sim, hero: HeroState, cell: Cell): void {
  const result = dispatch(sim, { type: 'placeHero', heroUid: hero.uid, col: cell.col, row: cell.row });
  if (!result.ok) throw new Error(result.reason);
}

const finishSteps = (sim: Sim): number => Math.ceil(sim.content.balance.builder.finishSeconds / DT);

describe('the Builder finishes new heroes', () => {
  it('starts a placed hero at 0% and walks over to finish her, in the prep phase', () => {
    const sim = createSim(CONTENT, 1);
    const kaede = grantHero(sim, 'kaede');
    const [cell] = heroTiles(sim) as [Cell];
    const start = { x: sim.state.builder.x, y: sim.state.builder.y };
    place(sim, kaede, cell);
    expect(kaede.progress).toBe(0);
    expect(sim.state.builder.job).toBe(kaede.uid);
    expect(sim.state.builder.route.length).toBeGreaterThan(0);

    // Prep stays untimed: the Builder moves, the wave clock does not.
    step(sim);
    expect(sim.state.tick).toBe(0);
    expect(sim.state.waveTime).toBe(0);
    expect(sim.state.phase).toBe('prep');
    expect(Math.hypot(sim.state.builder.x - start.x, sim.state.builder.y - start.y)).toBeCloseTo(sim.content.balance.builder.speed * DT, 6);

    const events = stepUntil(sim, () => kaede.progress >= 1);
    expect(events.filter((e) => e.type === 'heroFinished')).toEqual([{ type: 'heroFinished', heroUid: kaede.uid, col: cell.col, row: cell.row }]);
    const b = sim.state.builder;
    expect(Math.hypot(cell.col + 0.5 - b.x, cell.row + 0.5 - b.y)).toBeLessThanOrEqual(WORK_REACH);
    expect(b.job).toBeNull();
    expect(b.working).toBe(false);
  });

  it('ends a move order on the exact point clicked (ask A44)', () => {
    const sim = createSim(CONTENT, 1);
    expect(dispatch(sim, { type: 'builderMove', col: 0, row: 11, x: 0.23, y: 11.81 }).ok).toBe(true);
    stepUntil(sim, () => sim.state.builder.route.length === 0);
    expect(sim.state.builder.x).toBeCloseTo(0.23, 9);
    expect(sim.state.builder.y).toBeCloseTo(11.81, 9);
    // A point outside the cell is kept just inside it, and a walk to a hero forgets the point.
    expect(dispatch(sim, { type: 'builderMove', col: 2, row: 9, x: 7, y: -3 }).ok).toBe(true);
    expect(sim.state.builder.dest).toEqual({ x: 2.95, y: 9.05 });
  });

  it('never walks through a building', () => {
    const sim = createSim(CONTENT, 1);
    const { cols } = sim.map.def;
    // From the start cell beside the Tavern to the far west of the map and back.
    for (const [col, row] of [
      [0, 11],
      [16, 0],
      [16, 11],
    ] as const) {
      expect(dispatch(sim, { type: 'builderMove', col, row }).ok).toBe(true);
      stepUntil(sim, () => {
        const b = sim.state.builder;
        const key = Math.floor(b.y) * cols + Math.floor(b.x);
        expect(sim.map.buildingTiles.has(key)).toBe(false);
        return b.route.length === 0;
      });
      expect(sim.state.builder.x).toBe(col + 0.5);
      expect(sim.state.builder.y).toBe(row + 0.5);
    }
  });

  it('can reach and finish a hero on every cell a hero may stand on', () => {
    for (const key of [...createSim(CONTENT, 1).map.buildTiles]) {
      const sim = createSim(CONTENT, 1);
      const hero = grantHero(sim, 'kaede');
      const { cols } = sim.map.def;
      place(sim, hero, { col: key % cols, row: Math.floor(key / cols) });
      finishHeroes(sim);
      expect(hero.progress).toBe(1);
    }
  });

  it('goes to the last hero placed; an earlier one waits for a right-click', () => {
    const sim = createSim(CONTENT, 1);
    sim.state.command = 2;
    const [a, b] = heroTiles(sim) as [Cell, Cell];
    const kaede = grantHero(sim, 'kaede');
    const juno = grantHero(sim, 'juno');
    place(sim, kaede, a);
    step(sim);
    place(sim, juno, b);
    expect(sim.state.builder.job).toBe(juno.uid);
    stepUntil(sim, () => juno.progress >= 1);
    expect(kaede.progress).toBe(0);
    // Idle now: it does not go on to Kaede by itself.
    for (let i = 0; i < 90; i++) step(sim);
    expect(sim.state.builder.job).toBeNull();
    expect(kaede.progress).toBe(0);

    expect(dispatch(sim, { type: 'builderFinish', heroUid: kaede.uid })).toEqual({ ok: true });
    expect(sim.state.builder.job).toBe(kaede.uid);
    stepUntil(sim, () => kaede.progress >= 1);
  });

  it('refuses to finish a hero that is finished or not on the field', () => {
    const sim = createSim(CONTENT, 1);
    const kaede = fieldHero(sim, 'kaede');
    const juno = grantHero(sim, 'juno');
    expect(dispatch(sim, { type: 'builderFinish', heroUid: kaede.uid }).ok).toBe(false);
    expect(dispatch(sim, { type: 'builderFinish', heroUid: juno.uid }).ok).toBe(false);
    expect(dispatch(sim, { type: 'builderFinish', heroUid: 999 }).ok).toBe(false);
  });

  it('keeps her progress when the Builder is called away, and resumes from it', () => {
    const sim = createSim(CONTENT, 1);
    const kaede = grantHero(sim, 'kaede');
    const [cell] = heroTiles(sim) as [Cell];
    place(sim, kaede, cell);
    stepUntil(sim, () => kaede.progress >= 0.4);
    const kept = kaede.progress;
    expect(kept).toBeLessThan(1);

    const away = { col: 16, row: 6 };
    expect(dispatch(sim, { type: 'builderMove', ...away })).toEqual({ ok: true });
    expect(sim.state.builder.job).toBeNull();
    stepUntil(sim, () => sim.state.builder.route.length === 0);
    expect(kaede.progress).toBe(kept);

    dispatch(sim, { type: 'builderFinish', heroUid: kaede.uid });
    const walkStart = sim.state.builder.route.length;
    expect(walkStart).toBeGreaterThan(0);
    // Once it stands beside her again, the rest of the work takes only what was left.
    stepUntil(sim, () => sim.state.builder.working);
    let worked = 0;
    stepUntil(sim, () => {
      if (kaede.progress >= 1) return true;
      worked += 1;
      return false;
    });
    expect(worked).toBeLessThanOrEqual(Math.ceil((1 - kept) * finishSteps(sim)) + 1);
  });

  it('refuses walks onto a building or off the map', () => {
    const sim = createSim(CONTENT, 1);
    const tavern = sim.map.def.buildings!.find((b) => b.id === 'tavern')!;
    expect(dispatch(sim, { type: 'builderMove', col: tavern.col, row: tavern.row }).ok).toBe(false);
    expect(dispatch(sim, { type: 'builderMove', col: -1, row: 0 }).ok).toBe(false);
    expect(dispatch(sim, { type: 'builderMove', col: 0, row: sim.map.def.rows }).ok).toBe(false);
    expect(dispatch(sim, { type: 'builderMove', col: 0.5, row: 0 }).ok).toBe(false);
  });

  it('starts over when benched, and drops the job', () => {
    const sim = createSim(CONTENT, 1);
    const kaede = grantHero(sim, 'kaede');
    const [a, b] = heroTiles(sim) as [Cell, Cell];
    place(sim, kaede, a);
    stepUntil(sim, () => kaede.progress > 0.2);
    expect(dispatch(sim, { type: 'benchHero', heroUid: kaede.uid }).ok).toBe(true);
    expect(kaede.progress).toBe(0);
    expect(sim.state.builder.job).toBeNull();
    place(sim, kaede, b);
    expect(kaede.progress).toBe(0);
    expect(sim.state.builder.job).toBe(kaede.uid);
  });

  it('keeps working in combat, and a hero fights only once finished', () => {
    const sim = createSim(tinyContent(), 1);
    const hero = grantHero(sim, 'tester');
    sim.state.command = 2;
    place(sim, hero, { col: 2, row: 0 });
    startEmptyWave(sim);
    const enemy = spawnEnemy(sim, 'dummy', 2, 100_000);
    enemy.dist = 2;
    // Unfinished: in range of an enemy, yet no attack, no cast, no experience.
    const seen = stepUntil(sim, () => hero.progress > 0.5);
    expect(seen.some((e) => e.type === 'damage')).toBe(false);
    expect(hero.waveDamage).toBe(0);
    expect(hero.xp).toBe(0);
    // The Builder finishes her during the wave; from then on she attacks.
    const after = stepUntil(sim, () => sim.state.enemies[0]!.hp < 100_000);
    expect(after.some((e) => e.type === 'heroFinished')).toBe(true);
    expect(hero.progress).toBe(1);
  });

  it('an unfinished hero takes no share of the kill experience', () => {
    const content = tinyContent();
    content.heroes.push({ ...content.heroes[0]!, id: 'late' });
    content.enemies.find((e) => e.id === 'weak')!.xp = 50;
    content.balance.xpShared = 1; // all of it shared by the field
    const sim = createSim(content, 1);
    const fighter = fieldHero(sim, 'tester', 2, 0);
    const late = grantHero(sim, 'late');
    place(sim, late, { col: 20, row: 2 });
    startEmptyWave(sim);
    spawnEnemy(sim, 'weak', 2);
    stepUntil(sim, () => sim.state.enemies.length === 0, 300);
    expect(late.progress).toBeLessThan(1);
    expect(fighter.xp).toBe(50);
    expect(late.xp).toBe(0);
  });
});

describe('determinism with the Builder', () => {
  const play = (seed: number): string => {
    const sim = createSim(CONTENT, seed);
    const tiles = heroTiles(sim);
    sim.state.command = 4;
    const heroes = ['kaede', 'juno', 'brann'].map((id) => grantHero(sim, id));
    place(sim, heroes[0]!, tiles[0]!);
    for (let i = 0; i < 20; i++) step(sim);
    place(sim, heroes[1]!, tiles[3]!);
    place(sim, heroes[2]!, tiles[6]!);
    for (let i = 0; i < 40; i++) step(sim);
    dispatch(sim, { type: 'builderMove', col: 8, row: 10 });
    for (let i = 0; i < 25; i++) step(sim);
    dispatch(sim, { type: 'builderFinish', heroUid: heroes[0]!.uid });
    finishHeroes(sim);
    dispatch(sim, { type: 'startWave' });
    for (let i = 0; i < 600; i++) step(sim);
    return JSON.stringify(sim.state);
  };

  it('same seed and same commands give the same state, prep steps included', () => {
    expect(play(77)).toBe(play(77));
  });
});
