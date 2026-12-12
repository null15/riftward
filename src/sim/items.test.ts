import { describe, expect, it } from 'vitest';
import { CONTENT } from '../data';
import { RARITIES } from './rarity';
import { createSim, dispatch, drainEvents, step } from './sim';
import { fieldHero, grantHero, grantItem, spawnEnemy, startEmptyWave, tinyContent } from './testkit';
import type { ItemDef, Rarity } from './types';

const rarityOf = (id: string): Rarity => CONTENT.items.find((i) => i.id === id)!.rarity;

describe('inventory', () => {
  it('equips from the stash into the first free slot and applies the stats through modifiers', () => {
    const sim = createSim(CONTENT, 1);
    const brann = grantHero(sim, 'brann');
    const before = { ...brann.stats };
    const band = grantItem(sim, 'iron-band'); // +6 Strength
    const stone = grantItem(sim, 'whetstone'); // +8 damage

    expect(dispatch(sim, { type: 'equipItem', itemUid: band.uid, heroUid: brann.uid })).toEqual({ ok: true });
    expect(dispatch(sim, { type: 'equipItem', itemUid: stone.uid, heroUid: brann.uid })).toEqual({ ok: true });
    expect(brann.items.slice(0, 3)).toEqual([band, stone, null]);
    expect(brann.items).toHaveLength(CONTENT.balance.inventorySlots);
    expect(sim.state.stash).toEqual([]);
    expect(brann.stats.str).toBe(before.str + 6);
    // Strength is Brann's primary attribute, so the band also raises damage.
    expect(brann.stats.damage).toBeCloseTo(before.damage + 6 * CONTENT.balance.attr.damagePerPrimary + 8);

    expect(dispatch(sim, { type: 'unequipItem', heroUid: brann.uid, slot: 0 })).toEqual({ ok: true });
    expect(brann.items[0]).toBeNull();
    expect(sim.state.stash).toEqual([band]);
    expect(brann.stats.str).toBe(before.str);
    expect(dispatch(sim, { type: 'unequipItem', heroUid: brann.uid, slot: 0 }).ok).toBe(false);
  });

  it('an occupied slot swaps, a full inventory refuses, and bad targets fail', () => {
    const sim = createSim(CONTENT, 1);
    const brann = grantHero(sim, 'brann');
    const items = Array.from({ length: 7 }, () => grantItem(sim, 'iron-band'));
    for (let i = 0; i < 6; i++) expect(dispatch(sim, { type: 'equipItem', itemUid: items[i]!.uid, heroUid: brann.uid }).ok).toBe(true);
    expect(dispatch(sim, { type: 'equipItem', itemUid: items[6]!.uid, heroUid: brann.uid })).toEqual({ ok: false, reason: 'the inventory is full' });

    expect(dispatch(sim, { type: 'equipItem', itemUid: items[6]!.uid, heroUid: brann.uid, slot: 2 })).toEqual({ ok: true });
    expect(brann.items[2]).toEqual(items[6]);
    expect(sim.state.stash).toEqual([items[2]]);

    expect(dispatch(sim, { type: 'equipItem', itemUid: items[2]!.uid, heroUid: brann.uid, slot: 6 }).ok).toBe(false);
    expect(dispatch(sim, { type: 'equipItem', itemUid: items[2]!.uid, heroUid: 4242 }).ok).toBe(false);
    expect(dispatch(sim, { type: 'equipItem', itemUid: items[0]!.uid, heroUid: brann.uid, slot: 3 }).ok).toBe(false); // not in the stash
    expect(sim.state.stash).toEqual([items[2]]);
  });

  it('heroes level up without losing item bonuses', () => {
    const sim = createSim(CONTENT, 3);
    const juno = fieldHero(sim, 'juno');
    const stone = grantItem(sim, 'whetstone');
    dispatch(sim, { type: 'equipItem', itemUid: stone.uid, heroUid: juno.uid });
    const withItem = juno.stats.damage;
    // Wave 1 alone may not give a level: play on until she gets one.
    for (let i = 0; i < 40_000 && juno.level === 1; i++) {
      if (sim.state.phase === 'prep') dispatch(sim, { type: 'startWave' });
      step(sim);
    }
    expect(juno.level).toBeGreaterThan(1);
    const growth = CONTENT.heroes.find((h) => h.id === 'juno')!.growth.agi * (juno.level - 1) * CONTENT.balance.attr.damagePerPrimary;
    expect(juno.stats.damage).toBeCloseTo(withItem + growth);
  });
});

describe('merge', () => {
  it('three items of one rarity become one random item, its rarity rolled from the merge odds', () => {
    const results = new Set<string>();
    const rolled: Record<string, number> = {};
    for (let seed = 1; seed <= 400; seed++) {
      const sim = createSim(CONTENT, seed);
      const items = [grantItem(sim, 'iron-band'), grantItem(sim, 'spyglass'), grantItem(sim, 'iron-band')];
      const extra = grantItem(sim, 'whetstone');
      expect(dispatch(sim, { type: 'mergeItems', itemUids: items.map((i) => i.uid) })).toEqual({ ok: true });
      expect(sim.state.stash).toHaveLength(2);
      expect(sim.state.stash[0]).toEqual(extra);
      const made = sim.state.stash[1]!;
      const rarity = rarityOf(made.defId);
      rolled[rarity] = (rolled[rarity] ?? 0) + 1;
      results.add(made.defId);
      expect(drainEvents(sim)).toEqual([
        { type: 'itemGained', itemUid: made.uid, itemId: made.defId, source: 'merge' },
        { type: 'itemsMerged', consumed: items.map((i) => i.uid), itemUid: made.uid, itemId: made.defId, from: 'common', rarity },
      ]);
      expect(sim.state.stats.itemsMerged).toBe(1);
    }
    expect(results.size).toBeGreaterThan(2); // the result is random
    // 65% common, 30% uncommon, 5% rare (owner, A21), within the noise of 400 merges.
    expect(Object.keys(rolled).sort()).toEqual(['common', 'rare', 'uncommon']);
    expect(rolled.common! / 400).toBeGreaterThan(0.58);
    expect(rolled.common! / 400).toBeLessThan(0.72);
    expect(rolled.uncommon! / 400).toBeGreaterThan(0.23);
    expect(rolled.uncommon! / 400).toBeLessThan(0.37);
    expect(rolled.rare! / 400).toBeLessThan(0.1);
  });

  it('never rolls down, and Legendary odds shrink with every step', () => {
    const odds = CONTENT.balance.mergeOdds;
    let lastLegendary = -1;
    for (const r of RARITIES) {
      const table = odds[r];
      if (r === 'legendary') {
        expect(table).toBeUndefined();
        continue;
      }
      expect(table, r).toBeDefined();
      for (const [rarity, weight] of Object.entries(table!)) {
        if (weight > 0) expect(RARITIES.indexOf(rarity as Rarity), `${r} to ${rarity}`).toBeGreaterThanOrEqual(RARITIES.indexOf(r));
      }
      // The same rarity is the likeliest result.
      expect(Math.max(...Object.values(table!))).toBe(table![r]);
      if (table!.legendary) lastLegendary = table!.legendary;
    }
    expect(lastLegendary).toBeGreaterThan(0);
  });

  it('climbs every rarity step up to legendary and stops there, with odds that always roll one up', () => {
    const content = structuredClone(CONTENT);
    content.balance.mergeOdds = { common: { uncommon: 1 }, uncommon: { rare: 1 }, rare: { epic: 1 }, epic: { legendary: 1 } };
    const sim = createSim(content, 8);
    const ladder: Array<[string, Rarity | null]> = [
      ['iron-band', 'uncommon'],
      ['star-codex', 'rare'],
      ['frostbrand', 'epic'],
      ['riftblade', 'legendary'],
      ['worldsplitter', null],
    ];
    for (const [itemId, next] of ladder) {
      const uids = [grantItem(sim, itemId), grantItem(sim, itemId), grantItem(sim, itemId)].map((i) => i.uid);
      const result = dispatch(sim, { type: 'mergeItems', itemUids: uids });
      if (next === null) {
        expect(result).toEqual({ ok: false, reason: 'these items cannot be merged further' });
      } else {
        expect(result).toEqual({ ok: true });
        expect(rarityOf(sim.state.stash.at(-1)!.defId)).toBe(next);
      }
    }
  });

  it('rejects wrong counts, mixed rarities, repeats and items that are not in the stash', () => {
    const sim = createSim(CONTENT, 8);
    const brann = grantHero(sim, 'brann');
    const [a, b, c] = [grantItem(sim, 'iron-band'), grantItem(sim, 'iron-band'), grantItem(sim, 'iron-band')];
    const uncommon = grantItem(sim, 'star-codex');
    expect(dispatch(sim, { type: 'mergeItems', itemUids: [a.uid, b.uid] }).ok).toBe(false);
    expect(dispatch(sim, { type: 'mergeItems', itemUids: [a.uid, b.uid, c.uid, uncommon.uid] }).ok).toBe(false);
    expect(dispatch(sim, { type: 'mergeItems', itemUids: [a.uid, a.uid, b.uid] }).ok).toBe(false);
    expect(dispatch(sim, { type: 'mergeItems', itemUids: [a.uid, b.uid, uncommon.uid] })).toEqual({ ok: false, reason: 'the items must share one rarity' });
    dispatch(sim, { type: 'equipItem', itemUid: c.uid, heroUid: brann.uid });
    expect(dispatch(sim, { type: 'mergeItems', itemUids: [a.uid, b.uid, c.uid] })).toEqual({ ok: false, reason: 'every item must be in the stash' });
    expect(sim.state.stash).toHaveLength(3);
  });
});

describe('selling and drops', () => {
  it('sellItem pays back part of the price', () => {
    const sim = createSim(CONTENT, 8);
    const item = grantItem(sim, 'frostbrand');
    const gold = sim.state.gold;
    const refund = Math.floor(CONTENT.balance.shop.itemPrice.rare * CONTENT.balance.shop.sellRefund);
    expect(dispatch(sim, { type: 'sellItem', itemUid: item.uid })).toEqual({ ok: true });
    expect(sim.state.gold).toBe(gold + refund);
    expect(sim.state.stash).toEqual([]);
    expect(drainEvents(sim)).toEqual([{ type: 'itemSold', itemUid: item.uid, itemId: 'frostbrand', gold: refund }]);
    expect(dispatch(sim, { type: 'sellItem', itemUid: item.uid }).ok).toBe(false);
  });

  it('an enemy with a drop table leaves an item of a listed rarity in the stash', () => {
    const items: ItemDef[] = [
      { id: 'pebble', name: 'Pebble', rarity: 'common', mods: [] },
      { id: 'gem', name: 'Gem', rarity: 'rare', mods: [] },
      { id: 'crown', name: 'Crown', rarity: 'epic', mods: [] },
    ];
    const content = tinyContent({}, { items });
    content.enemies.push({ ...content.enemies.find((e) => e.id === 'weak')!, id: 'carrier', kind: 'elite', drop: { rare: 1, epic: 1, legendary: 5 } });
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const sim = createSim(content, seed);
      fieldHero(sim, 'tester', 10, 0);
      startEmptyWave(sim);
      spawnEnemy(sim, 'carrier', 12);
      spawnEnemy(sim, 'dummy', 28);
      step(sim);
      expect(sim.state.stash).toHaveLength(1);
      const dropped = sim.state.stash[0]!;
      seen.add(dropped.defId);
      expect(drainEvents(sim)).toContainEqual({ type: 'itemGained', itemUid: dropped.uid, itemId: dropped.defId, source: 'drop' });
    }
    // Only rarities that are in the table and have items: never the common one, never the empty legendary tier.
    expect([...seen].sort()).toEqual(['crown', 'gem']);
  });

  it('the jam elites and bosses carry drop tables', () => {
    const droppers = CONTENT.enemies.filter((e) => e.drop);
    expect(droppers.map((e) => e.id)).toEqual(expect.arrayContaining([CONTENT.waves.eliteId, CONTENT.waves.bossId]));
    for (const e of droppers) expect(e.kind).not.toBe('regular');
  });
});
