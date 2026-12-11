import { describe, expect, it } from 'vitest';
import { CONTENT } from '../data';
import { createSim, dispatch, drainEvents, step, type Sim } from './sim';
import { fieldHero, spawnEnemy, tinyContent } from './testkit';
import type { Content, ContractDef, ItemDef, SimEvent } from './types';

function finishWave(sim: Sim): SimEvent[] {
  const seen: SimEvent[] = [];
  for (let i = 0; i < 60_000 && sim.state.phase === 'combat'; i++) {
    step(sim);
    seen.push(...drainEvents(sim));
  }
  return seen;
}

const contract = (over: Partial<ContractDef>): ContractDef => ({
  id: 'c',
  name: 'Contract',
  minWave: 1,
  weight: 1,
  enemyId: 'weak',
  size: { base: 3, perWave: 0 },
  reward: { kind: 'gold', base: 40, perWave: 10 },
  ...over,
});

/** Fixture content where the hero one-shots `weak` enemies and the wave itself is a single weak enemy. */
function fixture(contracts: ContractDef[], over: Partial<Content> = {}): Content {
  const content = tinyContent({}, { contracts, ...over });
  content.enemies = content.enemies.map((e) => (e.id === 'weak' ? { ...e, speed: 1 } : { ...e, threat: 1000, minWave: 99 }));
  return content;
}

describe('offers', () => {
  it('every prep phase offers three different contracts with a stated enemy count and reward', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const sim = createSim(CONTENT, seed);
      const offers = sim.state.contracts;
      expect(offers).toHaveLength(3);
      expect(new Set(offers.map((c) => c.defId)).size).toBe(3);
      for (const c of offers) {
        const def = CONTENT.contracts.find((d) => d.id === c.defId)!;
        expect(def.minWave).toBe(1);
        expect(c.count).toBeGreaterThanOrEqual(1);
        expect(c.accepted).toBe(false);
        expect(sim.enemyDefs.get(c.enemyId)!.kind).toBe('regular');
        if (c.reward.kind !== 'item') expect(c.reward.amount).toBeGreaterThan(0);
      }
    }
  });

  it('later waves unlock elite contracts and bigger rewards', () => {
    const kinds = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      const sim = createSim(CONTENT, seed);
      fieldHero(sim, 'brann', 7, 3);
      sim.state.wave = 19; // roll as if preparing wave 20
      dispatch(sim, { type: 'startWave' });
      sim.state.enemies = [];
      sim.state.spawns = [];
      spawnEnemy(sim, 'rift-slime', 2, 1);
      finishWave(sim);
      for (const c of sim.state.contracts) kinds.add(`${sim.enemyDefs.get(c.enemyId)!.kind}:${c.reward.kind}`);
    }
    expect(kinds.has('elite:item')).toBe(true);
    expect(kinds.has('regular:gold')).toBe(true);
    expect(kinds.has('regular:xp')).toBe(true);
  });
});

describe('accepting', () => {
  it('the player may accept up to two, and only between waves', () => {
    const sim = createSim(CONTENT, 3);
    fieldHero(sim, 'brann', 7, 3);
    const [a, b, c] = sim.state.contracts;
    expect(dispatch(sim, { type: 'setContract', contractId: a!.id, accepted: true })).toEqual({ ok: true });
    expect(dispatch(sim, { type: 'setContract', contractId: b!.id, accepted: true })).toEqual({ ok: true });
    expect(dispatch(sim, { type: 'setContract', contractId: c!.id, accepted: true })).toEqual({ ok: false, reason: 'only 2 contracts per wave' });
    expect(dispatch(sim, { type: 'setContract', contractId: a!.id, accepted: false })).toEqual({ ok: true });
    expect(dispatch(sim, { type: 'setContract', contractId: c!.id, accepted: true })).toEqual({ ok: true });
    expect(dispatch(sim, { type: 'setContract', contractId: 123456, accepted: true }).ok).toBe(false);
    expect(sim.state.contracts.map((x) => x.accepted)).toEqual([false, true, true]);

    dispatch(sim, { type: 'startWave' });
    expect(drainEvents(sim)).toContainEqual({ type: 'waveStart', wave: 1, kind: 'normal', contracts: 2 });
    expect(sim.state.contracts.map((x) => x.id)).toEqual([b!.id, c!.id]); // declined offers are gone
    expect(dispatch(sim, { type: 'setContract', contractId: b!.id, accepted: false })).toEqual({ ok: false, reason: 'contracts are signed between waves' });
  });

  it('accepted enemies join the next wave, tagged with their contract', () => {
    const sim = createSim(fixture([contract({})]), 1);
    fieldHero(sim, 'tester', 10, 0);
    const offer = sim.state.contracts[0]!;
    expect(offer).toMatchObject({ enemyId: 'weak', count: 3, reward: { kind: 'gold', amount: 50 } });
    const plain = createSim(fixture([contract({})]), 1);
    plain.state.contracts = [];
    dispatch(plain, { type: 'startWave' });

    dispatch(sim, { type: 'setContract', contractId: offer.id, accepted: true });
    dispatch(sim, { type: 'startWave' });
    expect(sim.state.spawns).toHaveLength(plain.state.spawns.length + 3);
    expect(sim.state.spawns.filter((s) => s.contractId === offer.id)).toHaveLength(3);
    for (let i = 1; i < sim.state.spawns.length; i++) expect(sim.state.spawns[i]!.t).toBeGreaterThanOrEqual(sim.state.spawns[i - 1]!.t);

    const tagged = new Set<number>();
    for (let i = 0; i < 2000 && sim.state.phase === 'combat'; i++) {
      step(sim);
      for (const e of sim.state.enemies) if (e.contractId === offer.id) tagged.add(e.id);
    }
    expect(tagged.size).toBe(3);
  });
});

describe('rewards', () => {
  it('pays gold at wave end when none of the contract enemies leaked', () => {
    const sim = createSim(fixture([contract({})]), 1);
    fieldHero(sim, 'tester', 10, 0);
    const offer = sim.state.contracts[0]!;
    dispatch(sim, { type: 'setContract', contractId: offer.id, accepted: true });
    dispatch(sim, { type: 'startWave' });
    const goldBefore = sim.state.gold;
    const events = finishWave(sim);
    const kills = events.filter((e) => e.type === 'kill').length;
    expect(kills).toBe(sim.waves[0]!.spawns.length + 3);
    expect(events).toContainEqual({ type: 'contractResult', contractId: offer.id, success: true, reward: { kind: 'gold', amount: 50 } });
    // bounty 1 per kill + wave clear 10 + contract 50
    expect(sim.state.gold).toBe(goldBefore + kills + 10 + 50);
    expect(sim.state.stats).toMatchObject({ contractsWon: 1, contractsFailed: 0 });
    // The result comes after the wave end, and new offers are rolled for the next prep phase.
    expect(events.findIndex((e) => e.type === 'contractResult')).toBeGreaterThan(events.findIndex((e) => e.type === 'waveEnd'));
    expect(sim.state.contracts).toHaveLength(1);
    expect(sim.state.contracts[0]!.id).not.toBe(offer.id);
  });

  it('pays nothing when one of its enemies reaches the citadel', () => {
    const sim = createSim(fixture([contract({})]), 1);
    // No hero: everything leaks.
    const offer = sim.state.contracts[0]!;
    dispatch(sim, { type: 'setContract', contractId: offer.id, accepted: true });
    dispatch(sim, { type: 'startWave' });
    const goldBefore = sim.state.gold;
    const events = finishWave(sim);
    expect(events).toContainEqual({ type: 'contractResult', contractId: offer.id, success: false, reward: { kind: 'gold', amount: 50 } });
    expect(sim.state.gold).toBe(goldBefore + 10); // wave clear gold only
    expect(sim.state.stats).toMatchObject({ contractsWon: 0, contractsFailed: 1 });
    expect(sim.state.baseHp).toBe(20 - (sim.waves[0]!.spawns.length + 3));
  });

  it('a leak of a normal wave enemy does not void the contract', () => {
    const content = fixture([contract({ enemyId: 'weak', size: { base: 1, perWave: 0 } })]);
    const sim = createSim(content, 1);
    const hero = fieldHero(sim, 'tester', 10, 0);
    const offer = sim.state.contracts[0]!;
    dispatch(sim, { type: 'setContract', contractId: offer.id, accepted: true });
    dispatch(sim, { type: 'startWave' });
    // An extra, untagged enemy slips past: the hero is ordered onto a target it cannot reach.
    const runner = spawnEnemy(sim, 'weak', 14);
    expect(runner.contractId).toBeNull();
    const events = finishWave(sim);
    expect(events.some((e) => e.type === 'leak' && e.enemyId === runner.id)).toBe(true);
    expect(events).toContainEqual(expect.objectContaining({ type: 'contractResult', success: true }));
    expect(hero.waveKills).toBeGreaterThan(0);
  });

  it('pays an item of the stated rarity', () => {
    const items: ItemDef[] = [
      { id: 'pebble', name: 'Pebble', rarity: 'common', mods: [] },
      { id: 'gem', name: 'Gem', rarity: 'rare', mods: [] },
    ];
    const sim = createSim(fixture([contract({ reward: { kind: 'item', rarity: 'rare' } })], { items }), 1);
    fieldHero(sim, 'tester', 10, 0);
    const offer = sim.state.contracts[0]!;
    expect(offer.reward).toEqual({ kind: 'item', rarity: 'rare' });
    dispatch(sim, { type: 'setContract', contractId: offer.id, accepted: true });
    dispatch(sim, { type: 'startWave' });
    const events = finishWave(sim);
    expect(sim.state.stash.map((i) => i.defId)).toEqual(['gem']);
    expect(events).toContainEqual({ type: 'itemGained', itemUid: sim.state.stash[0]!.uid, itemId: 'gem', source: 'contract' });
  });

  it('pays XP to every hero on the field', () => {
    const content = fixture([contract({ reward: { kind: 'xp', base: 150, perWave: 0 } })]);
    content.heroes.push({ ...content.heroes[0]!, id: 'second' });
    const sim = createSim(content, 1);
    const a = fieldHero(sim, 'tester', 10, 0);
    const b = fieldHero(sim, 'second', 20, 0);
    const offer = sim.state.contracts[0]!;
    expect(offer.reward).toEqual({ kind: 'xp', amount: 150 });
    dispatch(sim, { type: 'setContract', contractId: offer.id, accepted: true });
    dispatch(sim, { type: 'startWave' });
    finishWave(sim);
    // The fixture needs 100 XP per level and its enemies give none.
    expect([a.level, a.xp, b.level, b.xp]).toEqual([2, 50, 2, 50]);
  });

  it('a declined contract adds nothing and pays nothing', () => {
    const sim = createSim(fixture([contract({})]), 1);
    fieldHero(sim, 'tester', 10, 0);
    dispatch(sim, { type: 'startWave' });
    expect(sim.state.contracts).toEqual([]);
    expect(sim.state.spawns.every((s) => s.contractId === undefined)).toBe(true);
    expect(finishWave(sim).some((e) => e.type === 'contractResult')).toBe(false);
  });
});

describe('tiers', () => {
  it('higher Adventures offer bigger contracts with better loot', () => {
    const defs = [
      contract({ id: 'gold' }),
      contract({ id: 'item', reward: { kind: 'item', rarity: 'rare' } }),
      contract({ id: 'best', reward: { kind: 'item', rarity: 'legendary' } }),
    ];
    const at = (tier: number) => {
      const sim = createSim(fixture(defs), 1, { tier });
      return Object.fromEntries(sim.state.contracts.map((c) => [c.defId, c]));
    };
    const t1 = at(1);
    const t3 = at(3);
    // The fixture scales size and reward by 50% per tier and upgrades item rarity from tier 3.
    expect(t1.gold).toMatchObject({ count: 3, reward: { kind: 'gold', amount: 50 } });
    expect(t3.gold).toMatchObject({ count: 6, reward: { kind: 'gold', amount: 100 } });
    expect(t1.item!.reward).toEqual({ kind: 'item', rarity: 'rare' });
    expect(t3.item!.reward).toEqual({ kind: 'item', rarity: 'epic' });
    expect(t3.best!.reward).toEqual({ kind: 'item', rarity: 'legendary' });
  });
});
