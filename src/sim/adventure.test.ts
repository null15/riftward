import { describe, expect, it } from 'vitest';
import { CONTENT } from '../data';
import { enemyModsOf, pickAffixes } from './adventure';
import { DT } from './core';
import { createSim, drainEvents, step, type Sim } from './sim';
import { fieldHero, spawnEnemy, startEmptyWave, tinyContent } from './testkit';
import type { AffixDef, Content, PassiveEffect } from './types';
import { buildWaves } from './waves';

const run = (sim: Sim, seconds: number) => {
  for (let i = 0; i < Math.round(seconds / DT); i++) step(sim);
  return drainEvents(sim);
};

function withAffix(affix: AffixDef, innate: PassiveEffect[] = []): Content {
  const content = tinyContent({ innate });
  content.adventure = { ...content.adventure, affixes: [affix] };
  return content;
}

describe('tier scaling', () => {
  it('createSim takes a tier: enemies get more HP and waves get bigger', () => {
    const t1 = createSim(CONTENT, 7);
    const t2 = createSim(CONTENT, 7, { tier: 2 });
    const t3 = createSim(CONTENT, 7, { tier: 3 });
    expect([t1.tier, t2.tier, t3.tier]).toEqual([1, 2, 3]);
    expect([t1.state.tier, t3.state.tier]).toEqual([1, 3]);
    const adv = CONTENT.adventure;
    // From wave `rampWaves` on the whole tier bonus applies.
    for (const n of [adv.rampWaves - 1, 9, 24]) {
      expect(t2.waves[n]!.hpMult).toBeCloseTo((t1.waves[n]!.hpMult * adv.hp[1]!) / adv.hp[0]!);
      expect(t3.waves[n]!.hpMult).toBeCloseTo((t1.waves[n]!.hpMult * adv.hp[2]!) / adv.hp[0]!);
    }
    const count = (sim: Sim) => sim.waves.reduce((sum, w) => sum + w.spawns.length, 0);
    // The first waves get only part of the bonus, so the whole run grows by a little less than countPerTier.
    expect(count(t2)).toBeGreaterThan(count(t1) * (1 + adv.countPerTier / 2));
    expect(count(t3)).toBeGreaterThan(count(t2) * (1 + adv.countPerTier / 2));
    // The schedule of elites and bosses does not move.
    expect(t3.waves.map((w) => w.kind)).toEqual(t1.waves.map((w) => w.kind));
  });

  it('eases the tier bonus in over the first waves, so every tier opens with a playable wave 1', () => {
    const adv = CONTENT.adventure;
    expect(adv.rampWaves).toBeGreaterThan(1);
    const t1 = createSim(CONTENT, 7);
    const t3 = createSim(CONTENT, 7, { tier: 3 });
    for (let n = 1; n <= adv.rampWaves; n++) {
      const share = n / adv.rampWaves;
      const tierMult = (tier: number) => 1 + (adv.hp[tier - 1]! - 1) * share;
      expect(t3.waves[n - 1]!.hpMult).toBeCloseTo((t1.waves[n - 1]!.hpMult * tierMult(3)) / tierMult(1));
    }
    expect(t3.waves[0]!.spawns.length).toBeLessThanOrEqual(Math.ceil(t1.waves[0]!.spawns.length * (1 + (2 * adv.countPerTier) / adv.rampWaves)) + 1);
  });

  it('has one HP multiplier per tier; a tier adds HP or an affix', () => {
    const adv = CONTENT.adventure;
    expect(adv.hp).toHaveLength(adv.maxTier);
    for (let t = 1; t < adv.maxTier; t++) {
      expect(adv.hp[t]!).toBeGreaterThanOrEqual(adv.hp[0]!);
      // A tier that adds an affix may trim HP a little (the last affix is a big step), never by much.
      expect(adv.hp[t]!).toBeGreaterThanOrEqual(adv.hp[t - 1]! - 0.05);
    }
    // Tiers that add no affix must add HP.
    for (let t = adv.affixes.length + 1; t < adv.maxTier; t++) expect(adv.hp[t]!).toBeGreaterThan(adv.hp[t - 1]!);
  });

  it('clamps the tier to the supported range', () => {
    expect(createSim(CONTENT, 7, { tier: 0 }).tier).toBe(1);
    expect(createSim(CONTENT, 7, { tier: 2.9 }).tier).toBe(2);
    expect(createSim(CONTENT, 7, { tier: 9999 }).tier).toBe(CONTENT.adventure.maxTier);
    expect(createSim(CONTENT, 7, { tier: Number.NaN }).tier).toBe(1);
  });

  it('buildWaves is deterministic per seed and tier', () => {
    expect(buildWaves(CONTENT, 11, 2)).toEqual(buildWaves(CONTENT, 11, 2));
    expect(buildWaves(CONTENT, 11, 2)).not.toEqual(buildWaves(CONTENT, 11, 1));
  });
});

describe('affixes', () => {
  it('tier 1 has none, and each tier from 2 adds one different affix', () => {
    const total = CONTENT.adventure.affixes.length;
    expect(total).toBeGreaterThanOrEqual(4);
    for (let seed = 1; seed <= 30; seed++) {
      for (let tier = 1; tier <= CONTENT.adventure.maxTier; tier++) {
        const sim = createSim(CONTENT, seed, { tier });
        const expected = Math.min(total, tier - 1);
        expect(sim.affixes).toHaveLength(expected);
        expect(new Set(sim.affixes.map((a) => a.id)).size).toBe(expected);
        expect(sim.state.affixes).toEqual(sim.affixes.map((a) => a.id));
      }
    }
  });

  it('are drawn with the run seed', () => {
    expect(pickAffixes(CONTENT, 2, 5)).toEqual(pickAffixes(CONTENT, 2, 5));
    const firsts = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) firsts.add(pickAffixes(CONTENT, 2, seed)[0]!.id);
    expect(firsts.size).toBe(CONTENT.adventure.affixes.length);
  });

  it('add up into one set of enemy modifiers', () => {
    expect(enemyModsOf([])).toEqual({ armor: 0, speed: 1, enrageBelow: 0, enrageSpeed: 0, regen: 0, control: 1 });
    const mods = enemyModsOf(CONTENT.adventure.affixes);
    expect(mods.armor).toBeGreaterThan(0);
    expect(mods.speed).toBeGreaterThan(1);
    expect(mods.regen).toBeGreaterThan(0);
    expect(mods.control).toBeLessThan(1);
    expect(mods.enrageSpeed).toBeGreaterThan(0);
  });

  it('armor: every enemy takes less from each hit', () => {
    const sim = createSim(withAffix({ id: 'a', name: 'A', description: '', armor: 25 }), 1, { tier: 2 });
    fieldHero(sim, 'tester', 10, 0);
    startEmptyWave(sim);
    const enemy = spawnEnemy(sim, 'dummy', 12);
    run(sim, 0.5);
    expect(enemy.hp).toBe(10_000 - 75);
  });

  it('speed and enrage: enemies walk faster, and faster still when hurt', () => {
    const sim = createSim(
      withAffix({ id: 's', name: 'S', description: '', speed: 0.5, enrage: { below: 0.5, speed: 1 } }),
      1,
      { tier: 2 },
    );
    startEmptyWave(sim);
    const healthy = spawnEnemy(sim, 'walker', 2);
    const hurt = spawnEnemy(sim, 'walker', 2);
    hurt.hp = hurt.maxHp * 0.4;
    run(sim, 1);
    expect(healthy.dist).toBeCloseTo(2 + 1.5);
    expect(hurt.dist).toBeCloseTo(2 + 3);
  });

  it('regen: enemies heal a share of their HP every second, never above the maximum', () => {
    const sim = createSim(withAffix({ id: 'r', name: 'R', description: '', regen: 0.02 }), 1, { tier: 2 });
    startEmptyWave(sim);
    const hurt = spawnEnemy(sim, 'dummy', 2);
    hurt.hp = 5000;
    const full = spawnEnemy(sim, 'dummy', 3);
    run(sim, 3);
    expect(hurt.hp).toBe(5000 + 3 * 200);
    expect(full.hp).toBe(10_000);
  });

  it('tenacity: stuns, slows and knockbacks are weaker', () => {
    const control: PassiveEffect = {
      kind: 'trigger',
      on: 'hit',
      actions: [
        { do: 'stun', area: { shape: 'target' }, seconds: 1 },
        { do: 'knockback', area: { shape: 'target' }, cells: 1 },
        { do: 'status', area: { shape: 'target' }, status: 'slow', value: 0.5, seconds: 4 },
      ],
    };
    const sim = createSim(withAffix({ id: 't', name: 'T', description: '', tenacity: 0.4 }, [control]), 1, { tier: 2 });
    fieldHero(sim, 'tester', 10, 0);
    startEmptyWave(sim);
    const enemy = spawnEnemy(sim, 'dummy', 12);
    run(sim, DT);
    expect(enemy.stun).toBeCloseTo(0.6);
    expect(enemy.dist).toBeCloseTo(12 - 0.6);
    expect(enemy.statuses.find((s) => s.kind === 'slow')!.value).toBeCloseTo(0.3);
  });
});
