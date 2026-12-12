import { OK, fail, type Sim } from './core';
import { rollAffixes } from './gear';
import { createHero, levelUp } from './heroes';
import { giveItem } from './items';
import { discounted } from './perks';
import { oddsAtWave, rollRarity } from './rarity';
import { pick } from './rng';
import type { CommandResult, HeroDef, ShopKind, ShopState } from './types';

export function emptyShop(sim: Sim): ShopState {
  const shop = sim.content.balance.shop;
  return {
    heroes: new Array<null>(shop.heroSlots).fill(null),
    items: new Array<null>(shop.itemSlots).fill(null),
    rerolls: 0,
    rerollCost: shop.reroll.base,
  };
}

/** The wave the next shop belongs to: the wave the player is preparing for. */
function shopWave(sim: Sim): number {
  return Math.min(sim.state.wave + 1, sim.waves.length);
}

/** Heroes the player owns: on the field, on the bench and away on expeditions. */
function ownedHeroCount(sim: Sim): number {
  return sim.state.heroes.length + sim.state.bench.length + sim.state.expeditions.length;
}

/** Heroes the shop may still offer: in the run's pool, not owned, not already in a shop slot. */
function availableHeroes(sim: Sim): HeroDef[] {
  const s = sim.state;
  const taken = new Set<string>();
  for (const h of s.heroes) taken.add(h.defId);
  for (const h of s.bench) taken.add(h.defId);
  for (const e of s.expeditions) taken.add(e.hero.defId);
  for (const offer of s.shop.heroes) if (offer) taken.add(offer.heroId);
  const out: HeroDef[] = [];
  for (const id of s.heroPool) {
    const def = sim.heroDefs.get(id);
    if (def && !taken.has(id)) out.push(def);
  }
  return out;
}

/** Price of the cheapest hero in the run's pool, or 0 when the pool is empty. */
function cheapestHeroPrice(sim: Sim): number {
  const s = sim.state;
  const prices = sim.content.balance.shop.heroPrice;
  let best = 0;
  for (const id of s.heroPool) {
    const def = sim.heroDefs.get(id);
    if (!def) continue;
    const price = prices[def.rarity];
    if (best === 0 || price < best) best = price;
  }
  return best;
}

/**
 * A player without a hero must keep enough gold for one, so the run cannot be
 * lost in the shop before the first wave.
 */
function wouldStrand(sim: Sim, cost: number): boolean {
  return ownedHeroCount(sim) === 0 && sim.state.gold - cost < cheapestHeroPrice(sim);
}

/**
 * Fills every shop slot that is not locked. Locked offers stay where they are.
 * While the player owns no hero, at least one hero offer is affordable.
 * `kind` limits the roll to the hero offers (the Tavern) or the item offers
 * (the Armoury); without it both are rolled.
 */
export function rollShop(sim: Sim, reroll: boolean, kind?: ShopKind): void {
  const s = sim.state;
  const def = sim.content.balance.shop;
  const wave = shopWave(sim);
  const total = sim.waves.length;

  const heroOdds = oddsAtWave(def.heroOdds, wave, total);
  for (let slot = 0; slot < def.heroSlots && kind !== 'item'; slot++) {
    if (s.shop.heroes[slot]?.locked) continue;
    s.shop.heroes[slot] = null;
    const available = availableHeroes(sim);
    const rarity = rollRarity(s, heroOdds, (r) => available.some((h) => h.rarity === r));
    if (!rarity) continue;
    const hero = pick(s, available.filter((h) => h.rarity === rarity));
    s.shop.heroes[slot] = { heroId: hero.id, price: heroPrice(sim, hero), locked: false };
  }

  if (kind !== 'item' && ownedHeroCount(sim) === 0 && !s.shop.heroes.some((o) => o && o.price <= s.gold)) {
    const slot = s.shop.heroes.findIndex((o) => !o?.locked);
    if (slot >= 0) {
      s.shop.heroes[slot] = null;
      const affordable = availableHeroes(sim).filter((h) => heroPrice(sim, h) <= s.gold);
      if (affordable.length > 0) {
        const hero = pick(s, affordable);
        s.shop.heroes[slot] = { heroId: hero.id, price: heroPrice(sim, hero), locked: false };
      }
    }
  }

  const itemOdds = oddsAtWave(def.itemOdds, wave, total);
  for (let slot = 0; slot < def.itemSlots && kind !== 'hero'; slot++) {
    if (s.shop.items[slot]?.locked) continue;
    const rarity = rollRarity(s, itemOdds, (r) => sim.itemsByRarity[r].length > 0);
    if (!rarity) {
      s.shop.items[slot] = null;
      continue;
    }
    const item = pick(s, sim.itemsByRarity[rarity]);
    s.shop.items[slot] = {
      itemId: item.id,
      price: discounted(def.itemPrice[item.rarity], sim.perks.itemDiscount),
      locked: false,
      // The offer is the item itself: its level and affixes are rolled now and shown before it is bought.
      level: wave,
      affixes: rollAffixes(sim, item.rarity, wave),
    };
  }

  sim.events.push(kind ? { type: 'shopRolled', reroll, kind } : { type: 'shopRolled', reroll });
}

/** A Tavern hero's price, after the runes' discount (Recruiter, Glass Edge). */
function heroPrice(sim: Sim, hero: HeroDef): number {
  return discounted(sim.content.balance.shop.heroPrice[hero.rarity], sim.perks.heroDiscount);
}

/** The next reroll's price: the runes' free rerolls first, then the rising price of the phase, after the runes' discount. */
function rerollPrice(sim: Sim): number {
  const def = sim.content.balance.shop.reroll;
  const paid = sim.state.shop.rerolls - sim.perks.freeRerolls;
  return paid < 0 ? 0 : discounted(def.base + def.step * paid, sim.perks.rerollDiscount);
}

/** The free roll at the start of every prep phase. */
export function openShop(sim: Sim): void {
  const s = sim.state;
  s.shop.rerolls = 0;
  s.shop.rerollCost = rerollPrice(sim);
  rollShop(sim, false);
}

export function buyHero(sim: Sim, slot: number): CommandResult {
  const s = sim.state;
  const offer = s.shop.heroes[slot];
  if (!offer) return fail('nothing to buy in that slot');
  if (s.gold < offer.price) return fail('not enough gold');
  s.gold -= offer.price;
  s.shop.heroes[slot] = null;
  const hero = createHero(sim, offer.heroId);
  sim.events.push({ type: 'heroBought', heroUid: hero.uid, heroId: hero.defId, price: offer.price });
  // Veteran recruits (a rune): she arrives some levels up, like levels from XP, never past the cap.
  for (let i = 0; i < sim.perks.recruitLevels && hero.level < sim.content.balance.levelCap; i++) levelUp(sim, hero);
  return OK;
}

export function buyItem(sim: Sim, slot: number): CommandResult {
  const s = sim.state;
  const offer = s.shop.items[slot];
  if (!offer) return fail('nothing to buy in that slot');
  if (s.gold < offer.price) return fail('not enough gold');
  if (wouldStrand(sim, offer.price)) return fail('keep enough gold for your first hero');
  s.gold -= offer.price;
  s.shop.items[slot] = null;
  giveItem(sim, offer.itemId, 'shop', offer.level, offer.affixes);
  return OK;
}

/**
 * Pays for a new roll. The Tavern rerolls its heroes and the Armoury its items
 * (`kind`); both share one price, which rises with every reroll of the phase.
 */
export function rerollShop(sim: Sim, kind?: ShopKind): CommandResult {
  const s = sim.state;
  const cost = s.shop.rerollCost;
  if (s.gold < cost) return fail('not enough gold');
  if (wouldStrand(sim, cost)) return fail('keep enough gold for your first hero');
  s.gold -= cost;
  s.shop.rerolls += 1;
  s.shop.rerollCost = rerollPrice(sim);
  rollShop(sim, true, kind);
  return OK;
}

export function lockOffer(sim: Sim, kind: 'hero' | 'item', slot: number, locked: boolean): CommandResult {
  const s = sim.state;
  const offer = kind === 'hero' ? s.shop.heroes[slot] : s.shop.items[slot];
  if (!offer) return fail('nothing to lock in that slot');
  offer.locked = locked;
  return OK;
}
