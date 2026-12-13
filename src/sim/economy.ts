import { OK, fail, findHero, type Sim } from './core';
import { discounted, shareMult } from './perks';
import { levelUp } from './heroes';
import { giveRandomItem } from './items';
import { oddsAtWave, rollRarity } from './rarity';
import { nextFloat } from './rng';
import type { ArmorType, CommandResult, EnemyDef, EnemyState, HeroState, WaveDef, WaveKind, WaveSpawn } from './types';

/**
 * The economy systems beside the shop (DESIGN.md section 3.4): Command (how
 * many heroes may stand on the field), Train (a level for gold), the price of
 * moving a hero, item drops from regular enemies, and the make-up of the
 * coming wave.
 */

// ---------- Command ----------

/** Price of the next Command, after the runes' discount, or null when the cap is at its maximum. */
export function commandPrice(sim: Sim): number | null {
  const def = sim.content.balance.command;
  const bought = sim.state.command - def.start;
  if (sim.state.command >= def.max) return null;
  const price = def.prices[bought];
  return price === undefined ? null : discounted(price, sim.perks.commandDiscount);
}

/** True when one more hero may come off the bench onto the field. */
export function hasCommandRoom(sim: Sim): boolean {
  return sim.state.heroes.length < sim.state.command;
}

export function buyCommand(sim: Sim): CommandResult {
  const s = sim.state;
  const price = commandPrice(sim);
  if (price === null) return fail('Command is at its maximum');
  if (s.gold < price) return fail('not enough gold');
  if (s.heroes.length + s.bench.length + s.expeditions.length === 0) return fail('hire a hero first');
  s.gold -= price;
  s.command += 1;
  s.stats.commandBought += 1;
  sim.events.push({ type: 'commandBought', command: s.command, price });
  return OK;
}

// ---------- Train ----------

/** Gold for one more level of this hero, or null at the level cap. */
export function trainPrice(sim: Sim, hero: HeroState): number | null {
  const balance = sim.content.balance;
  if (hero.level >= balance.levelCap) return null;
  return discounted(balance.train.base + balance.train.perLevel * (hero.level - 1), sim.perks.trainDiscount);
}

/**
 * Buys one level. Works like a level from XP: stats grow, talent slots open
 * at the same levels. XP towards the next level is kept, and so is the XP
 * the next level needs (see xpNeeded).
 */
export function trainHero(sim: Sim, heroUid: number): CommandResult {
  const s = sim.state;
  if (s.phase !== 'prep') return fail('heroes train between waves');
  const hero = findHero(sim, heroUid);
  if (!hero) return fail('no such hero');
  const price = trainPrice(sim, hero);
  if (price === null) return fail('she is at the level cap');
  if (s.gold < price) return fail('not enough gold');
  s.gold -= price;
  s.stats.levelsTrained += 1;
  hero.trained += 1;
  levelUp(sim, hero);
  sim.events.push({ type: 'heroTrained', heroUid: hero.uid, level: hero.level, price });
  return OK;
}

// ---------- moves ----------

/** Gold to move a hero already on the field: dearer with each of her earlier moves, after the runes' discount. */
export function movePrice(sim: Sim, hero: HeroState): number {
  const move = sim.content.balance.move;
  return discounted(move.base + move.step * hero.moves, sim.perks.moveDiscount);
}

// ---------- drops ----------

/** Chance that a kill of this regular enemy drops an item, with the runes' share. */
export function dropChance(sim: Sim, def: EnemyDef, contract: boolean): number {
  const drops = sim.content.balance.drops;
  return Math.min(1, drops.perThreat * def.threat * (contract ? drops.contractMult : 1) * shareMult(sim.perks.dropChance));
}

/**
 * Rolls the drop of a killed enemy. Elites and bosses drop from their own
 * table on every kill; regular enemies drop by chance, with rarity odds that
 * improve with the wave. Every roll uses the run's seeded RNG.
 */
export function rollKillDrop(sim: Sim, def: EnemyDef, enemy: EnemyState): void {
  const s = sim.state;
  const contract = enemy.contractId !== null;
  let weights = def.drop;
  if (!weights) {
    if (def.kind !== 'regular') return;
    if (nextFloat(s) >= dropChance(sim, def, contract)) return;
    weights = oddsAtWave(sim.content.balance.drops.odds, Math.max(1, s.wave), sim.waves.length);
  }
  const table = weights;
  const rarity = rollRarity(s, table, (r) => sim.itemsByRarity[r].length > 0 && (table[r] ?? 0) > 0);
  if (!rarity) return;
  const item = giveRandomItem(sim, rarity, 'drop');
  if (!item) return;
  s.stats.itemsDropped += 1;
  sim.events.push({
    type: 'itemDropped',
    itemUid: item.uid,
    itemId: item.defId,
    rarity,
    enemyId: enemy.id,
    enemyDefId: def.id,
    contract,
    x: enemy.x,
    y: enemy.y,
  });
}

// ---------- wave make-up ----------

export interface WaveMakeupEntry {
  enemyId: string;
  /** The pack's armour type: its kind's, unless its trait changed it. */
  armorType: ArmorType;
  /** The pack's wave trait (`WaveTraitDef.id`), or null. */
  trait: string | null;
  /** All enemies of this kind and trait in the wave, contract enemies included. */
  count: number;
  /** How many of `count` the signed portal contracts add. */
  fromContracts: number;
}

export interface WaveMakeup {
  /** 1-based wave number. */
  wave: number;
  kind: WaveKind;
  /** One entry per enemy kind and trait, in order of first appearance. */
  enemies: WaveMakeupEntry[];
}

function makeupOf(sim: Sim, wave: WaveDef, spawns: readonly WaveSpawn[]): WaveMakeup {
  const entries = new Map<string, WaveMakeupEntry>();
  for (const spawn of spawns) {
    const trait = spawn.trait ?? null;
    const key = `${spawn.enemyId}|${trait ?? ''}`;
    let entry = entries.get(key);
    if (!entry) {
      const armorType = (trait !== null ? sim.traitDefs.get(trait)?.armorType : undefined) ?? sim.enemyDefs.get(spawn.enemyId)!.armorType;
      entry = { enemyId: spawn.enemyId, armorType, trait, count: 0, fromContracts: 0 };
      entries.set(key, entry);
    }
    entry.count += 1;
    if (spawn.contractId !== undefined) entry.fromContracts += 1;
  }
  return { wave: wave.number, kind: wave.kind, enemies: [...entries.values()] };
}

/** The spawns signed portal contracts add to the next wave, between waves. */
function signedSpawns(sim: Sim): WaveSpawn[] {
  const out: WaveSpawn[] = [];
  for (const c of sim.state.contracts) {
    if (!c.accepted) continue;
    for (let i = 0; i < c.count; i++) out.push({ t: 0, enemyId: c.enemyId, contractId: c.id });
  }
  return out;
}

/**
 * What the wave holds that the player faces: between waves the next wave plus
 * the contracts signed so far, during a wave the running one. Null when no
 * wave is left. Read only: computed from the wave list and the contracts.
 */
export function waveMakeup(sim: Sim): WaveMakeup | null {
  const s = sim.state;
  if (s.phase === 'combat') {
    const wave = sim.waves[s.wave - 1];
    return wave ? makeupOf(sim, wave, s.spawns) : null;
  }
  const wave = sim.waves[s.wave];
  return wave ? makeupOf(sim, wave, [...wave.spawns, ...signedSpawns(sim)]) : null;
}

/**
 * The next `count` waves (ask A23: "see what mobs will spawn next and the 2
 * after it"): between waves the coming wave, with the contracts signed so far,
 * and the ones after it; during a wave the ones after the running wave. Fewer
 * near the end of the run. Waves are drawn at run start, so this never changes
 * except for the signed contracts.
 */
export function upcomingWaves(sim: Sim, count = 3): WaveMakeup[] {
  const s = sim.state;
  const first = s.phase === 'combat' ? s.wave : s.phase === 'prep' ? s.wave : sim.waves.length;
  const out: WaveMakeup[] = [];
  for (let i = first; i < Math.min(sim.waves.length, first + count); i++) {
    const wave = sim.waves[i]!;
    const contracts = i === s.wave && s.phase === 'prep' ? signedSpawns(sim) : [];
    out.push(makeupOf(sim, wave, [...wave.spawns, ...contracts]));
  }
  return out;
}
