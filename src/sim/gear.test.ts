import { describe, expect, it } from 'vitest';
import { CONTENT } from '../data';
import { rollAffixes } from './gear';
import { giveItem, giveRandomItem } from './items';
import { RARITIES } from './rarity';
import { createSim, dispatch, drainEvents, step, type Sim } from './sim';
import { fieldHero, grantHero, tinyContent } from './testkit';
import type { Content, ContractDef, ExpeditionDef, GearDef, ItemDef } from './types';

const gem: ItemDef = { id: 'gem', name: 'Gem', rarity: 'rare', mods: [{ stat: 'damage', add: 10 }] };
const pebble: ItemDef = { id: 'pebble', name: 'Pebble', rarity: 'common', mods: [] };
const jewel: ItemDef = { id: 'jewel', name: 'Jewel', rarity: 'epic', mods: [] };

/** The fixture with one affix (flat damage, base 0 and 1 per item level, no roll spread) on Rare items. */
function oneAffix(over: Partial<GearDef> = {}): Content {
  const content = tinyContent({}, { items: [pebble, gem, jewel] });
  content.balance = {
    ...content.balance,
    gear: {
      count: { common: 0, uncommon: 1, rare: 1, epic: 1, legendary: 1 },
      scale: { common: 1, uncommon: 1, rare: 1, epic: 1, legendary: 1 },
      roll: { min: 1, max: 1 },
      affixes: [{ stat: 'damage', mode: 'add', base: 0, perLevel: 1, weight: 1, step: 1 }],
      ...over,
    },
  };
  return content;
}

function finishWave(sim: Sim): void {
  dispatch(sim, { type: 'startWave' });
  for (let i = 0; i < 60_000 && sim.state.phase === 'combat'; i++) step(sim);
  drainEvents(sim);
}

describe('rolled affixes', () => {
  it('count by rarity, each a different stat, on the jam content', () => {
    const sim = createSim(CONTENT, 1);
    const want = CONTENT.balance.gear.count;
    for (const rarity of RARITIES) {
      for (let i = 0; i < 40; i++) {
        const affixes = rollAffixes(sim, rarity, 1 + (i % 30));
        expect(affixes).toHaveLength(want[rarity]);
        expect(new Set(affixes.map((a) => a.stat)).size).toBe(affixes.length);
        for (const a of affixes) expect((a.add ?? 0) + (a.mul ?? 0)).toBeGreaterThan(0);
      }
    }
    expect([want.common, want.uncommon, want.rare, want.epic, want.legendary]).toEqual([0, 1, 2, 2, 3]);
  });

  it('are worth more on a higher item level and a higher rarity', () => {
    const sim = createSim(CONTENT, 2);
    // Each stat's mean value, rolled many times, by level and rarity.
    const mean = (rarity: 'uncommon' | 'legendary', level: number): Record<string, number> => {
      const sum: Record<string, number> = {};
      const n: Record<string, number> = {};
      for (let i = 0; i < 400; i++) {
        for (const a of rollAffixes(sim, rarity, level)) {
          sum[a.stat] = (sum[a.stat] ?? 0) + (a.add ?? a.mul ?? 0);
          n[a.stat] = (n[a.stat] ?? 0) + 1;
        }
      }
      return Object.fromEntries(Object.keys(sum).map((k) => [k, sum[k]! / n[k]!]));
    };
    const low = mean('uncommon', 3);
    const high = mean('uncommon', 25);
    const best = mean('legendary', 25);
    for (const stat of Object.keys(low)) {
      expect(high[stat], stat).toBeGreaterThan(low[stat]!);
      expect(best[stat], stat).toBeGreaterThan(high[stat]!);
    }
  });

  it('use their own stream: the shop, drops and combat roll the same with or without them', () => {
    const plain: Content = { ...CONTENT, balance: { ...CONTENT.balance, gear: { ...CONTENT.balance.gear, count: { common: 0, uncommon: 0, rare: 0, epic: 0, legendary: 0 } } } };
    const a = createSim(CONTENT, 7);
    const b = createSim(plain, 7);
    for (const sim of [a, b]) {
      sim.state.gold = 10_000;
      for (let i = 0; i < 10; i++) dispatch(sim, { type: 'rerollShop' });
    }
    expect(a.state.rng).toBe(b.state.rng);
    expect(a.state.shop.items.map((o) => o?.itemId)).toEqual(b.state.shop.items.map((o) => o?.itemId));
    expect(a.state.shop.items.some((o) => o && o.affixes.length > 0)).toBe(true);
    expect(b.state.shop.items.every((o) => o && o.affixes.length === 0)).toBe(true);
  });

  it("enter her stats as modifiers, like the item's own, and leave with it", () => {
    const sim = createSim(oneAffix(), 1);
    const hero = fieldHero(sim, 'tester', 10, 0);
    const item = giveItem(sim, 'gem', 'drop', 7);
    expect(item.affixes).toEqual([{ stat: 'damage', add: 7 }]);
    expect(hero.stats.damage).toBe(100);
    dispatch(sim, { type: 'equipItem', itemUid: item.uid, heroUid: hero.uid });
    expect(hero.stats.damage).toBe(117); // 100 + the gem's 10 + its rolled 7
    dispatch(sim, { type: 'unequipItem', heroUid: hero.uid, slot: 0 });
    expect(hero.stats.damage).toBe(100);
  });
});

describe('item level', () => {
  it('a shop offer carries its level and affixes, and the item bought is that one', () => {
    const content = oneAffix();
    content.balance = { ...content.balance, shop: { ...content.balance.shop, itemOdds: { first: { common: 0, uncommon: 0, rare: 1, epic: 0, legendary: 0 }, last: { common: 0, uncommon: 0, rare: 1, epic: 0, legendary: 0 } } } };
    const sim = createSim(content, 1);
    grantHero(sim, 'tester');
    const offer = sim.state.shop.items[0]!;
    expect(offer).toMatchObject({ itemId: 'gem', level: 1, affixes: [{ stat: 'damage', add: 1 }] });
    sim.state.gold = 1000;
    dispatch(sim, { type: 'buyItem', slot: 0 });
    expect(sim.state.stash[0]).toMatchObject({ defId: 'gem', level: 1, affixes: [{ stat: 'damage', add: 1 }] });
  });

  it('is the wave for a drop, the highest of the three and the wave for a merge', () => {
    const sim = createSim(oneAffix(), 1);
    sim.state.wave = 4; // preparing wave 5
    expect(giveRandomItem(sim, 'rare', 'drop')!.level).toBe(5);
    const uids = [giveItem(sim, 'gem', 'drop', 2).uid, giveItem(sim, 'gem', 'drop', 9).uid, giveItem(sim, 'gem', 'drop', 3).uid];
    expect(dispatch(sim, { type: 'mergeItems', itemUids: uids })).toEqual({ ok: true });
    // The fixture merges three Rares into an Epic.
    expect(sim.state.stash.at(-1)).toMatchObject({ defId: 'jewel', level: 9, affixes: [{ stat: 'damage', add: 9 }] });
  });

  it('is the wave plus the slot level for a contract reward', () => {
    const contract: ContractDef = { id: 'c', name: 'C', difficulty: 1, minWave: 1, weight: 1, enemyId: 'weak', size: 1, reward: { kind: 'item', rarity: 'rare' } };
    const content = oneAffix();
    content.contracts = [contract];
    content.enemies = content.enemies.map((e) => (e.id === 'weak' ? { ...e, speed: 1 } : { ...e, threat: 1000, minWave: 99 }));
    content.balance = { ...content.balance, portal: { ...content.balance.portal, cooldowns: [1, 1, 1, 1, 1] } };
    const sim = createSim(content, 1);
    fieldHero(sim, 'tester', 10, 0);
    for (let wave = 1; wave <= 2; wave++) {
      dispatch(sim, { type: 'setContract', contractId: sim.state.contracts[0]!.id, accepted: true });
      finishWave(sim);
    }
    // Wave 1 at slot level 1, wave 2 at slot level 2.
    expect(sim.state.stash.map((i) => i.level)).toEqual([2, 4]);
  });

  it("is the wave plus the destination's bonus for expedition loot", () => {
    const near: ExpeditionDef = { id: 'near', name: 'Near', text: '', tier: 1, attunement: 0, waves: 2, level: 1, gold: 0, xp: 0, item: { rare: 1 }, itemLevel: 5 };
    const content = oneAffix();
    content.expeditions = [near];
    content.balance = { ...content.balance, expedition: { chance: { base: 1, perLevel: 0, min: 1, max: 1 }, failShare: 0 } };
    content.heroes.push({ ...content.heroes[0]!, id: 'second' });
    content.enemies = content.enemies.map((e) => (e.id === 'weak' ? { ...e, speed: 1 } : { ...e, threat: 1000, minWave: 99 }));
    const sim = createSim(content, 1);
    const a = fieldHero(sim, 'tester', 10, 0);
    fieldHero(sim, 'second', 12, 0);
    dispatch(sim, { type: 'sendExpedition', heroUid: a.uid, expeditionId: 'near' });
    finishWave(sim);
    finishWave(sim);
    // Back after wave 2: item level 2 + 5.
    expect(sim.state.stash).toEqual([expect.objectContaining({ defId: 'gem', level: 7, affixes: [{ stat: 'damage', add: 7 }] })]);
  });
});
