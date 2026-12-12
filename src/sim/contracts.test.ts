import { describe, expect, it } from 'vitest';
import { CONTENT } from '../data';
import { portalSlots, portalUnlocks, refreshPortal } from './contracts';
import { createSim, dispatch, drainEvents, step, type Sim } from './sim';
import { fieldHero, spawnEnemy, tinyContent } from './testkit';
import type { Content, ContractDef, ItemDef, PortalDef, SimEvent } from './types';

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
  difficulty: 1,
  minWave: 1,
  weight: 1,
  enemyId: 'weak',
  size: 3,
  reward: { kind: 'gold', perBudget: 50 },
  ...over,
});

/** Fixture content where the hero one-shots `weak` enemies and the wave itself is a single weak enemy (budget 1). */
function fixture(contracts: ContractDef[], over: Partial<Content> = {}): Content {
  const content = tinyContent({}, { contracts, ...over });
  content.enemies = content.enemies.map((e) => (e.id === 'weak' ? { ...e, speed: 1 } : { ...e, threat: 1000, minWave: 99 }));
  return content;
}

describe('the Portal', () => {
  it('has five slots, easiest left, each holding a contract of its difficulty from wave 1', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const sim = createSim(CONTENT, seed);
      const offers = sim.state.contracts;
      expect(offers.map((c) => c.slot)).toEqual([0, 1, 2, 3, 4]);
      expect(offers.map((c) => c.difficulty)).toEqual([1, 2, 3, 4, 5]);
      expect(portalSlots(sim).map((p) => [p.difficulty, p.contract?.id, p.readyIn])).toEqual(offers.map((c) => [c.difficulty, c.id, 0]));
      for (const c of offers) {
        const def = CONTENT.contracts.find((d) => d.id === c.defId)!;
        expect(def.minWave).toBe(1);
        expect(def.difficulty).toBe(c.difficulty);
        expect(c.count).toBeGreaterThanOrEqual(1);
        expect(c.accepted).toBe(false);
        expect(sim.enemyDefs.get(c.enemyId)!.kind).toBe('regular');
        if (c.reward.kind !== 'item') expect(c.reward.amount).toBeGreaterThan(0);
      }
    }
  });

  it('harder slots bring more enemies and pay more gold for each', () => {
    const threat: number[][] = [[], [], [], [], []];
    const goldPerThreat: number[][] = [[], [], [], [], []];
    for (let seed = 1; seed <= 80; seed++) {
      const sim = createSim(CONTENT, seed);
      sim.state.wave = 11; // preparing wave 12
      sim.state.contracts = [];
      refreshPortal(sim);
      for (const c of sim.state.contracts) {
        const def = sim.enemyDefs.get(c.enemyId)!;
        if (def.kind !== 'regular') continue;
        threat[c.slot]!.push(c.count * def.threat);
        if (c.reward.kind === 'gold') goldPerThreat[c.slot]!.push(c.reward.amount / (c.count * def.threat));
      }
    }
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    for (let d = 1; d < 5; d++) {
      expect(mean(threat[d]!), `difficulty ${d + 1}`).toBeGreaterThan(mean(threat[d - 1]!));
      expect(mean(goldPerThreat[d]!), `difficulty ${d + 1}`).toBeGreaterThan(mean(goldPerThreat[d - 1]!) * 0.95);
    }
  });

  it('later waves unlock Rift Knight contracts in the hard slots only', () => {
    const kinds = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      const sim = createSim(CONTENT, seed);
      sim.state.wave = 19; // preparing wave 20
      sim.state.contracts = [];
      refreshPortal(sim);
      for (const c of sim.state.contracts) {
        const kind = sim.enemyDefs.get(c.enemyId)!.kind;
        kinds.add(`${kind}:${c.reward.kind}`);
        if (kind !== 'regular') expect(c.difficulty).toBeGreaterThanOrEqual(4);
      }
    }
    expect(kinds.has('elite:item')).toBe(true);
    expect(kinds.has('regular:gold')).toBe(true);
    expect(kinds.has('regular:xp')).toBe(true);
  });
});

describe('signing', () => {
  it('the player may sign any number, and only between waves', () => {
    const sim = createSim(CONTENT, 3);
    fieldHero(sim, 'brann');
    const offers = [...sim.state.contracts];
    for (const c of offers) expect(dispatch(sim, { type: 'setContract', contractId: c.id, accepted: true })).toEqual({ ok: true });
    expect(dispatch(sim, { type: 'setContract', contractId: offers[0]!.id, accepted: false })).toEqual({ ok: true });
    expect(dispatch(sim, { type: 'setContract', contractId: 123456, accepted: true }).ok).toBe(false);
    expect(sim.state.contracts.map((x) => x.accepted)).toEqual([false, true, true, true, true]);

    dispatch(sim, { type: 'startWave' });
    expect(drainEvents(sim)).toContainEqual({ type: 'waveStart', wave: 1, kind: 'normal', contracts: 4 });
    // The unsigned offer waits in its slot through the wave.
    expect(sim.state.contracts.map((x) => x.id)).toEqual(offers.map((c) => c.id));
    expect(dispatch(sim, { type: 'setContract', contractId: offers[1]!.id, accepted: false })).toEqual({ ok: false, reason: 'contracts are signed between waves' });
    expect(dispatch(sim, { type: 'setContract', contractId: offers[0]!.id, accepted: true })).toEqual({ ok: false, reason: 'contracts are signed between waves' });
  });

  it('an unsigned offer stays from wave to wave and keeps pace with the wave it would join', () => {
    const sim = createSim(CONTENT, 5);
    const before = sim.state.contracts.map((c) => ({ ...c, reward: { ...c.reward } }));
    sim.state.wave = 11; // as if eleven waves went by without signing
    refreshPortal(sim);
    expect(sim.state.contracts.map((c) => [c.id, c.defId, c.enemyId])).toEqual(before.map((c) => [c.id, c.defId, c.enemyId]));
    for (let i = 0; i < before.length; i++) {
      const now = sim.state.contracts[i]!;
      if (sim.enemyDefs.get(now.enemyId)!.kind === 'regular') expect(now.count).toBeGreaterThan(before[i]!.count);
      const was = before[i]!.reward;
      if (now.reward.kind !== 'item' && was.kind !== 'item') expect(now.reward.amount).toBeGreaterThan(was.amount);
    }
  });

  it('a signed slot cools down from its wave\'s start and refills with the same difficulty', () => {
    const sim = createSim(fixture([contract({})]), 1);
    fieldHero(sim, 'tester', 10, 0);
    const offer = sim.state.contracts[0]!;
    expect(offer.slot).toBe(0);
    // Only difficulty 1 has a contract in the fixture: the other slots stay empty.
    expect(sim.state.contracts).toHaveLength(1);
    dispatch(sim, { type: 'setContract', contractId: offer.id, accepted: true });
    dispatch(sim, { type: 'startWave' });
    const cooldown = sim.content.balance.portal.cooldowns[0]!;
    expect(cooldown).toBe(2);
    expect(portalSlots(sim)[0]).toMatchObject({ contract: { id: offer.id, accepted: true }, readyIn: 0 });
    finishWave(sim);
    // Between waves 1 and 2 the slot is empty; it refills before wave 3.
    expect(sim.state.contracts).toEqual([]);
    expect(portalSlots(sim)[0]).toMatchObject({ difficulty: 1, contract: null, readyIn: 1 });
    dispatch(sim, { type: 'startWave' });
    expect(portalSlots(sim)[0]!.readyIn).toBe(0); // it refills in the coming prep phase
    finishWave(sim);
    const refill = sim.state.contracts[0]!;
    expect(refill).toMatchObject({ slot: 0, difficulty: 1, accepted: false });
    expect(refill.id).not.toBe(offer.id);
  });

  it('signed enemies join the next wave, tagged with their contract', () => {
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
    // The result comes after the wave end, and the signed slot is empty until its cooldown is over.
    expect(events.findIndex((e) => e.type === 'contractResult')).toBeGreaterThan(events.findIndex((e) => e.type === 'waveEnd'));
    expect(sim.state.contracts).toEqual([]);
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
    const content = fixture([contract({ enemyId: 'weak', size: 1 })]);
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
    const content = fixture([contract({ reward: { kind: 'xp', perBudget: 150 } })]);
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

  it('an unsigned contract adds nothing and pays nothing', () => {
    const sim = createSim(fixture([contract({})]), 1);
    fieldHero(sim, 'tester', 10, 0);
    dispatch(sim, { type: 'startWave' });
    expect(sim.state.contracts.every((c) => !c.accepted)).toBe(true);
    expect(sim.state.spawns.every((s) => s.contractId === undefined)).toBe(true);
    expect(finishWave(sim).some((e) => e.type === 'contractResult')).toBe(false);
  });
});

describe('tiers', () => {
  it('higher Adventures offer bigger contracts with better loot', () => {
    const defs = [
      contract({ id: 'gold' }),
      contract({ id: 'item', difficulty: 2, reward: { kind: 'item', rarity: 'rare' } }),
      contract({ id: 'best', difficulty: 3, reward: { kind: 'item', rarity: 'legendary' } }),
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

describe('slot levels and attunement (ask A27)', () => {
  /** Fixture with a Portal that scales by half per level and has three perks and two destinations. */
  function leveled(contracts: ContractDef[], portal: Partial<PortalDef> = {}, items: ItemDef[] = []): Content {
    const content = fixture(contracts, { items });
    content.balance = {
      ...content.balance,
      portal: { ...content.balance.portal, maxLevel: 3, countPerLevel: 0.5, rewardPerLevel: 0.5, rarityUpLevels: [3], ...portal },
    };
    return content;
  }
  /** Signs every offer, plays the wave out, and returns its events. */
  function playSigned(sim: Sim): SimEvent[] {
    for (const c of sim.state.contracts) dispatch(sim, { type: 'setContract', contractId: c.id, accepted: true });
    dispatch(sim, { type: 'startWave' });
    return [...drainEvents(sim), ...finishWave(sim)];
  }

  it('a signed slot gains a level when its wave starts; unsigned slots stay at 1', () => {
    const sim = createSim(leveled([contract({}), contract({ id: 'two', difficulty: 2 })]), 1);
    fieldHero(sim, 'tester', 10, 0);
    expect(sim.state.portal.map((p) => p.level)).toEqual([1, 1, 1, 1, 1]);
    const first = sim.state.contracts.find((c) => c.slot === 0)!;
    dispatch(sim, { type: 'setContract', contractId: first.id, accepted: true });
    expect(sim.state.portal[0]!.level).toBe(1); // signing alone is not a use
    dispatch(sim, { type: 'startWave' });
    expect(sim.state.portal.map((p) => p.level)).toEqual([2, 1, 1, 1, 1]);
    expect(sim.state.attunement).toBe(1);
    expect(portalSlots(sim)[0]!.level).toBe(2);
  });

  it('unsigning before the wave starts costs nothing', () => {
    const sim = createSim(leveled([contract({})]), 1);
    fieldHero(sim, 'tester', 10, 0);
    const offer = sim.state.contracts[0]!;
    dispatch(sim, { type: 'setContract', contractId: offer.id, accepted: true });
    dispatch(sim, { type: 'setContract', contractId: offer.id, accepted: false });
    dispatch(sim, { type: 'startWave' });
    expect(sim.state.portal[0]!.level).toBe(1);
    expect(sim.state.attunement).toBe(0);
  });

  it('a higher level brings more enemies and a better reward, up to the maximum level', () => {
    const sim = createSim(leveled([contract({})], { cooldowns: [1, 1, 1, 1, 1] }), 1);
    fieldHero(sim, 'tester', 10, 0);
    const seen: Array<[number, number, number]> = [];
    for (let wave = 0; wave < 4; wave++) {
      const offer = sim.state.contracts[0]!;
      seen.push([offer.level, offer.count, offer.reward.kind === 'gold' ? offer.reward.amount : 0]);
      playSigned(sim);
    }
    // Level 1: 3 enemies for 50 gold; +50% each per level; the fixture's maximum level is 3.
    expect(seen).toEqual([
      [1, 3, 50],
      [2, 5, 75],
      [3, 6, 100],
      [3, 6, 100],
    ]);
    expect(sim.state.attunement).toBe(4);
  });

  it('item rewards are one rarity better from the stated levels', () => {
    const items: ItemDef[] = [
      { id: 'gem', name: 'Gem', rarity: 'rare', mods: [] },
      { id: 'jewel', name: 'Jewel', rarity: 'epic', mods: [] },
    ];
    const sim = createSim(leveled([contract({ reward: { kind: 'item', rarity: 'rare' } })], { cooldowns: [1, 1, 1, 1, 1] }, items), 1);
    fieldHero(sim, 'tester', 10, 0);
    const rarities: string[] = [];
    for (let wave = 0; wave < 3; wave++) {
      const offer = sim.state.contracts[0]!;
      rarities.push(offer.reward.kind === 'item' ? offer.reward.rarity : '-');
      playSigned(sim);
    }
    expect(rarities).toEqual(['rare', 'rare', 'epic']);
    expect(sim.state.stash.map((i) => i.defId)).toEqual(['gem', 'gem', 'jewel']);
  });

  it('lists every threshold with what it unlocks, and reports each once as it is reached', () => {
    const perks: PortalDef['perks'] = [
      { id: 'quick', name: 'Quick', text: 'Rest less.', attunement: 2, cooldown: 1 },
      { id: 'tithe', name: 'Tithe', text: 'More gold.', attunement: 3, tithe: 1 },
    ];
    const content = leveled([contract({}), contract({ id: 'two', difficulty: 2 })], { perks, cooldowns: [1, 1, 1, 1, 1] });
    content.expeditions = [
      { id: 'near', name: 'Near', text: '', tier: 1, attunement: 1, waves: 1, level: 1, gold: 1, xp: 1, item: { common: 1 }, itemLevel: 0 },
      { id: 'far', name: 'Far', text: '', tier: 2, attunement: 3, waves: 1, level: 1, gold: 1, xp: 1, item: { common: 1 }, itemLevel: 0 },
    ];
    const sim = createSim(content, 1);
    fieldHero(sim, 'tester', 10, 0);
    expect(portalUnlocks(sim).map((u) => [u.attunement, u.kind, u.id, u.reached])).toEqual([
      [1, 'expedition', 'near', false],
      [2, 'perk', 'quick', false],
      [3, 'expedition', 'far', false],
      [3, 'perk', 'tithe', false],
    ]);
    const events = playSigned(sim); // two contracts: attunement 0 to 2
    expect(sim.state.attunement).toBe(2);
    expect(events.filter((e) => e.type === 'portalUnlocked')).toEqual([
      { type: 'portalUnlocked', attunement: 1, kind: 'expedition', id: 'near', name: 'Near' },
      { type: 'portalUnlocked', attunement: 2, kind: 'perk', id: 'quick', name: 'Quick' },
    ]);
    const later = playSigned(sim);
    expect(later.filter((e) => e.type === 'portalUnlocked').map((e) => (e.type === 'portalUnlocked' ? e.id : ''))).toEqual(['far', 'tithe']);
    expect(portalUnlocks(sim).every((u) => u.reached)).toBe(true);
  });

  it('perks: a shorter rest, an item with each paid contract, and more gold from contract enemies', () => {
    const items: ItemDef[] = [{ id: 'pebble', name: 'Pebble', rarity: 'common', mods: [] }];
    const perks: PortalDef['perks'] = [
      { id: 'quick', name: 'Quick', text: '', attunement: 1, cooldown: 1 },
      { id: 'spoils', name: 'Spoils', text: '', attunement: 1, spoils: true },
      { id: 'tithe', name: 'Tithe', text: '', attunement: 1, tithe: 1 },
    ];
    const content = leveled([contract({})], { perks, countPerLevel: 0, rewardPerLevel: 0 }, items);
    const sim = createSim(content, 1);
    fieldHero(sim, 'tester', 10, 0);
    expect(portalSlots(sim)[0]!.cooldown).toBe(2);
    const goldBefore = sim.state.gold;
    const events = playSigned(sim);
    const kills = events.filter((e) => e.type === 'kill');
    // The 3 contract enemies pay double bounty (1 + tithe 1): 3 extra gold.
    expect(kills.reduce((sum, e) => sum + (e.type === 'kill' ? e.gold : 0), 0)).toBe(kills.length + 3);
    expect(sim.state.gold).toBe(goldBefore + kills.length + 3 + 10 + 50);
    // Pact Spoils: the paid contract dropped an item too.
    expect(sim.state.stash.map((i) => i.defId)).toEqual(['pebble']);
    // Quickened: the slot rests 1 wave instead of 2, so it is back in this prep phase.
    expect(portalSlots(sim)[0]!.cooldown).toBe(1);
    expect(sim.state.contracts).toHaveLength(1);
  });
});
