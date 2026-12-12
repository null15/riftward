import { OK, fail, findHero, type Sim } from './core';
import { currentItemLevel, rollAffixes } from './gear';
import { recomputeAllStats } from './heroes';
import { pick } from './rng';
import type { CommandResult, ItemInstance, ItemSource, Rarity, StatModifier } from './types';
import { RARITIES, rollRarity } from './rarity';

/**
 * Adds a new item to the stash. Its level is `level` (default: the wave being prepared or fought) and
 * its affixes are rolled for its rarity and level, unless `affixes` are given (a shop offer's).
 */
export function giveItem(sim: Sim, itemId: string, source: ItemSource, level?: number, affixes?: StatModifier[]): ItemInstance {
  const def = sim.itemDefs.get(itemId);
  if (!def) throw new Error(`unknown item "${itemId}"`);
  const itemLevel = level ?? currentItemLevel(sim);
  const item: ItemInstance = { uid: sim.state.nextId++, defId: itemId, level: itemLevel, affixes: affixes ?? rollAffixes(sim, def.rarity, itemLevel) };
  sim.state.stash.push(item);
  sim.events.push({ type: 'itemGained', itemUid: item.uid, itemId, source });
  return item;
}

/** Adds a random item of one rarity to the stash. Returns null when the rarity has no items. */
export function giveRandomItem(sim: Sim, rarity: Rarity, source: ItemSource, level?: number): ItemInstance | null {
  const pool = sim.itemsByRarity[rarity];
  if (pool.length === 0) return null;
  return giveItem(sim, pick(sim.state, pool).id, source, level);
}

export function equipItem(sim: Sim, itemUid: number, heroUid: number, slot?: number): CommandResult {
  const s = sim.state;
  const index = s.stash.findIndex((i) => i.uid === itemUid);
  if (index < 0) return fail('that item is not in the stash');
  const hero = findHero(sim, heroUid);
  if (!hero) return fail('no such hero');
  const target = slot ?? hero.items.findIndex((i) => i === null);
  if (!Number.isInteger(target) || target < 0 || target >= hero.items.length) {
    return fail(slot === undefined ? 'the inventory is full' : 'no such inventory slot');
  }
  const item = s.stash.splice(index, 1)[0]!;
  const previous = hero.items[target];
  if (previous) s.stash.push(previous);
  hero.items[target] = item;
  recomputeAllStats(sim);
  return OK;
}

export function unequipItem(sim: Sim, heroUid: number, slot: number): CommandResult {
  const hero = findHero(sim, heroUid);
  if (!hero) return fail('no such hero');
  const item = hero.items[slot];
  if (!item) return fail('that inventory slot is empty');
  hero.items[slot] = null;
  sim.state.stash.push(item);
  recomputeAllStats(sim);
  return OK;
}

/**
 * Merge: `mergeCount` stash items of one rarity become one random item whose rarity is rolled
 * from `mergeOdds` (mostly the same rarity, sometimes one up, rarely two). Its level is the highest
 * of the three and the current wave; its affixes are rolled anew.
 */
export function mergeItems(sim: Sim, itemUids: readonly number[]): CommandResult {
  const s = sim.state;
  const need = sim.content.balance.mergeCount;
  if (itemUids.length !== need || new Set(itemUids).size !== need) return fail(`a merge needs ${need} different items`);
  const items = itemUids.map((uid) => s.stash.find((i) => i.uid === uid));
  if (items.some((i) => !i)) return fail('every item must be in the stash');
  const rarity = sim.itemDefs.get(items[0]!.defId)!.rarity;
  if (items.some((i) => sim.itemDefs.get(i!.defId)!.rarity !== rarity)) return fail('the items must share one rarity');
  const odds = sim.content.balance.mergeOdds[rarity];
  const usable = (r: Rarity): boolean => sim.itemsByRarity[r].length > 0 && (odds?.[r] ?? 0) > 0;
  if (!odds || !RARITIES.some(usable)) return fail('these items cannot be merged further');

  const level = Math.max(currentItemLevel(sim), ...items.map((i) => i!.level));
  s.stash = s.stash.filter((i) => !itemUids.includes(i.uid));
  const rolled = rollRarity(s, odds, usable)!;
  const result = giveRandomItem(sim, rolled, 'merge', level)!;
  s.stats.itemsMerged += 1;
  sim.events.push({ type: 'itemsMerged', consumed: [...itemUids], itemUid: result.uid, itemId: result.defId, from: rarity, rarity: rolled });
  return OK;
}

export function sellItem(sim: Sim, itemUid: number): CommandResult {
  const s = sim.state;
  const index = s.stash.findIndex((i) => i.uid === itemUid);
  if (index < 0) return fail('that item is not in the stash');
  const item = s.stash.splice(index, 1)[0]!;
  const shop = sim.content.balance.shop;
  const gold = Math.floor(shop.itemPrice[sim.itemDefs.get(item.defId)!.rarity] * shop.sellRefund);
  s.gold += gold;
  sim.events.push({ type: 'itemSold', itemUid: item.uid, itemId: item.defId, gold });
  return OK;
}
