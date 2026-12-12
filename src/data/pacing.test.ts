import { describe, expect, it } from 'vitest';
import { playRun } from '../../tools/balance/bot';
import { doNothing, passive, sensible } from '../../tools/balance/policy';
import { createSim, runHeadless, type SimEvent } from '../sim';
import { CONTENT } from './index';
import { PROGRESSION } from './progression';

/**
 * Whole-game checks with the real content, played by the balance bot's
 * policies (tools/balance). These guard the pacing rule of DESIGN.md section
 * 1 (shop, talent, portal offer and MVP by wave 3) and the determinism rule,
 * not exact balance numbers.
 */

const pool = PROGRESSION.starterHeroes;

function play(seed: number, tier: number, stopAfterWave?: number) {
  const sim = createSim(CONTENT, seed, { tier, heroPool: pool });
  const policy = sensible();
  const result = runHeadless(sim, {
    maxSteps: 2_000_000,
    keepEvents: true,
    stopAfterWave,
    onPrep: policy.onPrep,
    onEvents: policy.onEvents,
  });
  return { sim, result };
}

describe('pacing', () => {
  it('a new account can buy a hero in the first shop, whatever the seed', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const sim = createSim(CONTENT, seed, { heroPool: pool });
      const prices = sim.state.shop.heroes.flatMap((o) => (o ? [o.price] : []));
      expect(prices.length).toBeGreaterThan(0);
      expect(Math.min(...prices)).toBeLessThanOrEqual(sim.state.gold);
      for (const offer of sim.state.shop.heroes) if (offer) expect(pool).toContain(offer.heroId);
    }
  });

  it('by the end of wave 3 the player has bought, picked a talent, seen a portal offer and an MVP', () => {
    for (const seed of [3, 11, 20261211]) {
      const first = createSim(CONTENT, seed, { heroPool: pool });
      expect(first.state.contracts.length).toBe(CONTENT.balance.contractOffers);

      const { sim, result } = play(seed, 1, 3);
      expect(result.outcome).toBe('stopped');
      const types = new Set(result.events.map((e) => e.type));
      for (const type of ['heroBought', 'heroPlaced', 'talentOffered', 'talentPicked', 'waveEnd', 'shopRolled'] as const) {
        expect(types.has(type), `${type} (seed ${seed})`).toBe(true);
      }
      const ends = result.events.filter((e): e is Extract<SimEvent, { type: 'waveEnd' }> => e.type === 'waveEnd');
      expect(ends.map((e) => e.wave)).toEqual([1, 2, 3]);
      for (const end of ends) expect(end.mvp).not.toBeNull();
      expect(sim.state.contracts.length).toBe(CONTENT.balance.contractOffers);
      expect(sim.state.stats.leaks).toBe(0);
    }
  });
});

describe('whole runs', () => {
  it('the same seed and the same policy give the same final state', () => {
    const a = play(4242, 2);
    const b = play(4242, 2);
    expect(a.result.outcome).not.toBe('timeout');
    expect(a.result.steps).toBe(b.result.steps);
    expect(JSON.stringify(a.sim.state)).toBe(JSON.stringify(b.sim.state));
    expect(JSON.stringify(play(4243, 2).sim.state)).not.toBe(JSON.stringify(a.sim.state));
  }, 30_000); // three whole runs: about 3 s alone, over 5 s on a busy machine

  it('a passive player (a hero or two, nothing else) loses Adventure 1 and starts leaking around wave 5', () => {
    const firstLeaks: number[] = [];
    for (let seed = 1; seed <= 9; seed++) {
      const run = playRun(CONTENT, seed * 7919, 1, pool, passive());
      expect(run.won, `seed ${seed}`).toBe(false);
      expect(run.heroes).toBeLessThanOrEqual(2);
      firstLeaks.push(run.waveLeaks.findIndex((leaks) => leaks > 0) + 1);
    }
    const median = [...firstLeaks].sort((a, b) => a - b)[4]!;
    expect(median).toBeGreaterThanOrEqual(3);
    expect(median).toBeLessThanOrEqual(6);
  });

  it('doing nothing loses on the first waves, a sensible player gets far', () => {
    const idle = playRun(CONTENT, 7919, 1, pool, doNothing);
    expect(idle.won).toBe(false);
    expect(idle.cleared).toBeLessThanOrEqual(2);

    const played = playRun(CONTENT, 7919, 1, pool, sensible());
    expect(played.cleared).toBeGreaterThanOrEqual(15);
    expect(played.heroes).toBeGreaterThanOrEqual(3);
  });
});
