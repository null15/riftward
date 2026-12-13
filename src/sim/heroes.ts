import { assignJob, heroLeftOrMoved, isFinished } from './builder';
import { OK, fail, findHero, type Sim } from './core';
import { movePrice } from './economy';
import { tileKey } from './map';
import { sample } from './rng';
import { deriveHeroStats, xpToNext } from './stats';
import type { CommandResult, Effect, HeroState, HeroStats, StatModifier } from './types';

// ---------- effects a hero carries ----------

/** Effect keys: innate effects 0.., talent effects 100 + slot * 10 + index, item passives 1000 + item uid. */
const TALENT_KEY = 100;
const ITEM_KEY = 1000;

/**
 * Calls `fn` for every effect the hero has: its innate attack style, its picked
 * talents and the passives of its equipped items. `key` is stable for the run
 * and identifies the effect on this hero (for counters, buffs and growth).
 */
export function forEachEffect(sim: Sim, hero: HeroState, fn: (effect: Effect, key: number, slot: number) => void): void {
  const def = sim.heroDefs.get(hero.defId)!;
  for (let i = 0; i < def.innate.length; i++) fn(def.innate[i]!, i, -1);
  for (let slot = 0; slot < hero.talents.length; slot++) {
    const id = hero.talents[slot];
    if (!id) continue;
    const effects = sim.talentDefs.get(id)!.effects;
    for (let i = 0; i < effects.length; i++) fn(effects[i]!, TALENT_KEY + slot * 10 + i, slot);
  }
  for (const item of hero.items) {
    if (!item) continue;
    const passive = sim.itemDefs.get(item.defId)!.passive;
    if (passive) fn(passive, ITEM_KEY + item.uid, -1);
  }
}

// ---------- stats ----------

function scaled(mod: StatModifier, stacks: number): StatModifier {
  return { stat: mod.stat, add: mod.add === undefined ? undefined : mod.add * stacks, mul: mod.mul === undefined ? undefined : mod.mul * stacks };
}

/** Every stat modifier that applies to the hero right now. */
export function collectModifiers(sim: Sim, hero: HeroState): StatModifier[] {
  const mods: StatModifier[] = [];
  const onField = hero.col >= 0;
  for (const item of hero.items) {
    if (!item) continue;
    for (const m of sim.itemDefs.get(item.defId)!.mods) mods.push(m);
    // Rolled affixes (DESIGN.md 3.3) count like the item's own stats.
    for (const m of item.affixes) mods.push(m);
  }
  // Auras come only from finished heroes: an unfinished one is not at work yet.
  forEachEffect(sim, hero, (effect) => {
    if (effect.kind === 'stat') for (const m of effect.mods) mods.push(m);
    else if (effect.kind === 'aura' && isFinished(hero) && effect.self !== false) for (const m of effect.mods) mods.push(m);
  });
  if (onField) {
    for (const other of sim.state.heroes) {
      if (other === hero || !isFinished(other)) continue;
      const dx = other.col - hero.col;
      const dy = other.row - hero.row;
      const d2 = dx * dx + dy * dy;
      forEachEffect(sim, other, (effect) => {
        if (effect.kind === 'aura' && d2 <= effect.radius * effect.radius) for (const m of effect.mods) mods.push(m);
      });
    }
  }
  for (const buff of hero.buffs) {
    for (const m of buff.mods) mods.push(buff.stacks === 1 ? m : scaled(m, buff.stacks));
  }
  for (const key in hero.grown) mods.push(hero.grown[key]!);
  for (const m of sim.perks.heroMods) mods.push(m);
  return mods;
}

/**
 * The hero's stats with `extra` modifiers on top of everything that applies to her now. Changes nothing: the
 * talent pick shows a talent's numbers before and after with it (round 5 mockup `07-talent`).
 */
export function statsWith(sim: Sim, hero: HeroState, extra: readonly StatModifier[]): HeroStats {
  return deriveHeroStats(sim.heroDefs.get(hero.defId)!, hero.level, sim.content.balance, [...collectModifiers(sim, hero), ...extra]);
}

/** Recomputes one hero's stats. The only caller of deriveHeroStats during a run. */
export function recomputeStats(sim: Sim, hero: HeroState): void {
  hero.stats = deriveHeroStats(sim.heroDefs.get(hero.defId)!, hero.level, sim.content.balance, collectModifiers(sim, hero));
  if (hero.mana > hero.stats.maxMana) hero.mana = hero.stats.maxMana;
}

/** Recomputes every owned hero. Called after anything that can change an aura: placement, talents, items. */
export function recomputeAllStats(sim: Sim): void {
  for (const h of sim.state.heroes) recomputeStats(sim, h);
  for (const h of sim.state.bench) recomputeStats(sim, h);
}

// ---------- creation ----------

/** Creates a hero on the bench at level 1 and rolls its first talent offer. */
export function createHero(sim: Sim, heroId: string): HeroState {
  const def = sim.heroDefs.get(heroId);
  if (!def) throw new Error(`unknown hero "${heroId}"`);
  const balance = sim.content.balance;
  const slots = balance.talentSlotLevels.length;
  const stats = deriveHeroStats(def, 1, balance);
  const hero: HeroState = {
    uid: sim.state.nextId++,
    defId: def.id,
    col: -1,
    row: -1,
    progress: 0,
    moves: 0,
    level: 1,
    trained: 0,
    xp: 0,
    cooldown: 0,
    mana: stats.maxMana,
    focusId: null,
    stats,
    talents: new Array<string | null>(slots).fill(null),
    offers: new Array<string[] | null>(slots).fill(null),
    slotCooldowns: new Array<number>(slots).fill(0),
    items: new Array<null>(balance.inventorySlots).fill(null),
    buffs: [],
    grown: {},
    counters: {},
    waveDamage: 0,
    waveKills: 0,
    waveTopHit: 0,
    totalDamage: 0,
    totalKills: 0,
  };
  sim.state.bench.push(hero);
  recomputeStats(sim, hero); // innate stat effects
  hero.mana = hero.stats.maxMana;
  ensureOffers(sim, hero);
  return hero;
}

// ---------- XP and talents ----------

export function grantXp(sim: Sim, hero: HeroState, amount: number): void {
  const balance = sim.content.balance;
  if (hero.level >= balance.levelCap) return;
  hero.xp += amount * (1 + sim.perks.heroXp);
  while (hero.level < balance.levelCap && hero.xp >= xpNeeded(sim, hero)) {
    hero.xp -= xpNeeded(sim, hero);
    levelUp(sim, hero);
  }
}

/**
 * XP for the hero's next level. Trained levels do not count: XP keeps the pace
 * of the levels earned in combat, so a level bought with Train stays a level ahead.
 */
export function xpNeeded(sim: Sim, hero: HeroState): number {
  return xpToNext(hero.level - hero.trained, sim.content.balance);
}

/**
 * One level, from XP or bought with Train: the event, the new stats and any
 * talent slot the level opens. The caller checks the level cap.
 */
export function levelUp(sim: Sim, hero: HeroState): void {
  hero.level += 1;
  if (hero.level >= sim.content.balance.levelCap) hero.xp = 0;
  sim.events.push({ type: 'levelUp', heroUid: hero.uid, level: hero.level });
  recomputeStats(sim, hero);
  ensureOffers(sim, hero);
}

/**
 * Rolls the talent offer of every ability slot that is unlocked, empty and has
 * no offer yet. An offer is rolled once and stays until a card is picked.
 * The regular slots open one at a time, in order, so two open offers can never
 * hold the same card. The last slot draws from the ultimates only.
 */
export function ensureOffers(sim: Sim, hero: HeroState): void {
  const { talentSlotLevels, talentOfferSize } = sim.content.balance;
  const def = sim.heroDefs.get(hero.defId)!;
  const ultimateSlot = talentSlotLevels.length - 1;
  for (let slot = 0; slot < talentSlotLevels.length; slot++) {
    if (hero.talents[slot] || hero.offers[slot]) continue;
    if (hero.level < talentSlotLevels[slot]!) continue;
    const ultimate = slot === ultimateSlot;
    if (!ultimate && hero.offers.some((offer, i) => offer !== null && i < ultimateSlot)) continue;
    const pool = def.talents.filter((t) => (t.kind === 'ultimate') === ultimate && !hero.talents.includes(t.id));
    if (pool.length === 0) continue;
    hero.offers[slot] = sample(sim.state, pool, talentOfferSize).map((t) => t.id);
    sim.events.push({ type: 'talentOffered', heroUid: hero.uid, slot });
  }
}

export function pickTalent(sim: Sim, heroUid: number, slot: number, talentId: string): CommandResult {
  const hero = findHero(sim, heroUid);
  if (!hero) return fail('no such hero');
  const offer = hero.offers[slot];
  if (!offer) return fail('no talent offer in that slot');
  if (!offer.includes(talentId)) return fail('that talent is not on offer');
  hero.talents[slot] = talentId;
  hero.offers[slot] = null;
  hero.slotCooldowns[slot] = 0;
  sim.events.push({ type: 'talentPicked', heroUid: hero.uid, slot, talentId });
  recomputeAllStats(sim);
  ensureOffers(sim, hero);
  return OK;
}

// ---------- field, bench, sale ----------

export function placeHero(sim: Sim, heroUid: number, col: number, row: number): CommandResult {
  const s = sim.state;
  const mapDef = sim.map.def;
  if (!Number.isInteger(col) || !Number.isInteger(row) || col < 0 || row < 0 || col >= mapDef.cols || row >= mapDef.rows) {
    return fail('outside the map');
  }
  const key = tileKey(mapDef, col, row);
  if (sim.map.pathTiles.has(key)) return fail('heroes cannot stand on the road');
  if (!sim.map.buildTiles.has(key)) return fail('a building stands there');
  const benchIndex = s.bench.findIndex((h) => h.uid === heroUid);
  const hero = benchIndex >= 0 ? s.bench[benchIndex]! : s.heroes.find((h) => h.uid === heroUid);
  if (!hero) return fail('no such hero');
  if (s.heroes.some((h) => h.col === col && h.row === row)) return fail('another hero stands there');
  if (benchIndex < 0 && s.phase !== 'prep') return fail('heroes can only move between waves');
  // Command limits the heroes on the field; moving a hero that already stands there is always allowed.
  if (benchIndex >= 0 && s.heroes.length >= s.command) return fail('no Command left: buy more at the Tavern or bench a hero');
  // A move on the field costs gold, more for each of her earlier moves; she keeps her progress.
  const price = benchIndex >= 0 ? 0 : movePrice(sim, hero);
  if (s.gold < price) return fail(`not enough gold: moving her costs ${price}`);

  if (price > 0) {
    s.gold -= price;
    hero.moves += 1;
  }
  if (benchIndex >= 0) {
    s.bench.splice(benchIndex, 1);
    s.heroes.push(hero);
    hero.cooldown = 0;
    hero.progress = 0;
  }
  hero.col = col;
  hero.row = row;
  recomputeAllStats(sim);
  sim.events.push({ type: 'heroPlaced', heroUid: hero.uid, col, row, fromBench: benchIndex >= 0, price });
  // A new hero takes the Builder at once, ahead of any earlier one (the last placed wins).
  if (benchIndex >= 0) assignJob(sim, hero);
  else heroLeftOrMoved(sim, hero);
  return OK;
}

export function benchHero(sim: Sim, heroUid: number): CommandResult {
  const s = sim.state;
  if (s.phase !== 'prep') return fail('heroes can only leave the field between waves');
  const index = s.heroes.findIndex((h) => h.uid === heroUid);
  if (index < 0) return fail('that hero is not on the field');
  const hero = s.heroes.splice(index, 1)[0]!;
  hero.col = -1;
  hero.row = -1;
  hero.progress = 0; // placed again, she starts over
  hero.focusId = null;
  hero.buffs = [];
  s.bench.push(hero);
  heroLeftOrMoved(sim, hero);
  recomputeAllStats(sim);
  sim.events.push({ type: 'heroBenched', heroUid: hero.uid });
  return OK;
}

export function sellHero(sim: Sim, heroUid: number): CommandResult {
  const s = sim.state;
  if (s.phase !== 'prep') return fail('heroes can only be sold between waves');
  const hero = findHero(sim, heroUid);
  if (!hero) return fail('no such hero');
  const def = sim.heroDefs.get(hero.defId)!;
  const shop = sim.content.balance.shop;
  const gold = Math.floor(shop.heroPrice[def.rarity] * shop.sellRefund);
  for (const item of hero.items) if (item) s.stash.push(item);
  s.heroes = s.heroes.filter((h) => h !== hero);
  s.bench = s.bench.filter((h) => h !== hero);
  hero.col = -1;
  hero.row = -1;
  heroLeftOrMoved(sim, hero);
  s.gold += gold;
  recomputeAllStats(sim);
  sim.events.push({ type: 'heroSold', heroUid: hero.uid, heroId: hero.defId, gold });
  return OK;
}
