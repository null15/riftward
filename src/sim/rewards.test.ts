import { describe, expect, it } from 'vitest';
import { DT } from './core';
import { createSim, drainEvents, step, type Sim } from './sim';
import { fieldHero, spawnEnemy, startEmptyWave, tinyContent } from './testkit';
import type { Content, SimEvent } from './types';
import { buildWaves } from './waves';

/**
 * Kill rewards on the tiny fixture: the hero on tile (10, 0) kills a 10 HP
 * enemy at distance 10 with one hit. A second hero on tile (25, 0) is out of
 * range and deals no damage.
 */

function content(change: (c: Content) => void): Content {
  const c = tinyContent();
  c.enemies.push({ ...c.enemies.find((e) => e.id === 'weak')!, id: 'prey', xp: 10, bounty: 0.4 });
  change(c);
  return c;
}

function run(sim: Sim, seconds: number): SimEvent[] {
  const seen: SimEvent[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    step(sim);
    seen.push(...drainEvents(sim));
  }
  return seen;
}

const killGold = (events: SimEvent[]): number[] => events.flatMap((e) => (e.type === 'kill' ? [e.gold] : []));

describe('bounties', () => {
  it('pays fractions of a gold piece as whole coins and carries the rest', () => {
    const sim = createSim(content(() => {}), 1);
    fieldHero(sim, 'tester', 10, 0);
    startEmptyWave(sim);
    const before = sim.state.gold;
    for (let i = 0; i < 5; i++) spawnEnemy(sim, 'prey', 10);
    const paid = killGold(run(sim, 6));
    // 0.4 per kill: 0.4, 0.8, 1.2, 1.6, 2.0
    expect(paid).toEqual([0, 0, 1, 0, 1]);
    // The last kill also ends the wave, which pays the wave clear reward of 10.
    expect(sim.state.gold).toBe(before + 2 + 10);
    expect(sim.state.stats.goldEarned).toBe(2 + 10);
    expect(sim.state.goldCarry).toBeCloseTo(0);
  });

  it('grow with the wave when the curve says so', () => {
    const c = content((x) => {
      x.waves.bountyGrowth = 0.5;
      x.waves.xpGrowth = 0.25;
    });
    const waves = buildWaves(c, 1);
    expect(waves.map((w) => w.bountyMult)).toEqual([1, 1.5, 2, 2.5, 3]);
    expect(waves.map((w) => w.xpMult)).toEqual([1, 1.25, 1.5, 1.75, 2]);

    const sim = createSim(c, 1);
    const hero = fieldHero(sim, 'tester', 10, 0);
    sim.state.wave = 2; // the next wave is wave 3: bounty x2, XP x1.5
    startEmptyWave(sim);
    expect(sim.state.wave).toBe(3);
    spawnEnemy(sim, 'prey', 10);
    expect(killGold(run(sim, 1))).toEqual([0]);
    expect(sim.state.goldCarry).toBeCloseTo(0.8);
    expect(hero.xp).toBeCloseTo(15);
  });
});

describe('experience', () => {
  it('goes to the heroes that dealt the damage when nothing is shared', () => {
    const sim = createSim(content(() => {}), 1);
    const near = fieldHero(sim, 'tester', 10, 0);
    const far = fieldHero(sim, 'tester', 25, 0);
    startEmptyWave(sim);
    spawnEnemy(sim, 'prey', 10);
    run(sim, 1);
    expect(near.xp).toBeCloseTo(10);
    expect(far.xp).toBe(0);
  });

  it('shares part of it equally among every hero on the field', () => {
    const sim = createSim(
      content((x) => {
        x.balance.xpShared = 0.5;
      }),
      1,
    );
    const near = fieldHero(sim, 'tester', 10, 0);
    const far = fieldHero(sim, 'tester', 25, 0);
    startEmptyWave(sim);
    spawnEnemy(sim, 'prey', 10);
    run(sim, 1);
    // 10 XP: 5 shared between two heroes, 5 to the hero that dealt the damage.
    expect(near.xp).toBeCloseTo(7.5);
    expect(far.xp).toBeCloseTo(2.5);
  });
});
