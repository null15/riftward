import { OK, fail, findHero, type Sim } from './core';
import { levelUp } from './heroes';
import { giveRandomItem } from './items';
import { oddsAtWave, rollRarity } from './rarity';
import { nextFloat } from './rng';
import type { CommandResult, EnemyDef, EnemyGroup, EnemyState, HeroState, WaveKind } from './types';

/**
 * The economy systems beside the shop (DESIGN.md section 3.4): Command (how
 * many heroes may stand on the field), Train (a level for gold), the price of
 * moving a hero, item drops from regular enemies, bane matchups, and the
 * make-up of the coming wave.
 */

// ---------- Command ----------

/** Price of the next Command, or null when the cap is at its maximum. */
export function commandPrice(sim: Sim): number | null {
  const def = sim.content.balance.command;
  const bought = sim.state.command - def.start;
  if (sim.state.command >= def.max) return null;
  return def.price.base + def.price.step * bought;
}

/** True when one more hero may come off the bench onto the field. */
export function hasCommandRoom(sim: Sim): boolean {
  return sim.state.heroes.length < sim.state.command;
}

export function buyCommand(sim: Sim): CommandResult {
  const s = sim.state;
  if (s.phase !== 'prep') return fail('Command is bought between waves');
  const price = commandPrice(sim);
  if (price === null) return fail('Command is at its maximum');
  if (s.gold < price) return fail('not enough gold');
  if (s.heroes.length + s.bench.length === 0) return fail('hire a hero first');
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
  return balance.train.base + balance.train.perLevel * (hero.level - 1);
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

/** Gold to move a hero already on the field: dearer with each of her earlier moves. */
export function movePrice(sim: Sim, hero: HeroState): number {
  const move = sim.content.balance.move;
  return move.base + move.step * hero.moves;
}

// ---------- drops ----------

/** Chance that a kill of this regular enemy drops an item. */
export function dropChance(sim: Sim, def: EnemyDef, contract: boolean): number {
  const drops = sim.content.balance.drops;
  return Math.min(1, drops.perThreat * def.threat * (contract ? drops.contractMult : 1));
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

// ---------- bane ----------

/** Damage multiplier of a hero against an enemy: 1 plus her bane bonus when the enemy is in her bane group. */
export function baneMultiplier(sim: Sim, hero: HeroState, enemy: EnemyDef): number {
  const bane = sim.heroDefs.get(hero.defId)!.bane;
  return bane === enemy.group ? 1 + sim.content.balance.bane[bane] : 1;
}

// ---------- wave make-up ----------

export interface WaveMakeupEntry {
  enemyId: string;
  group: EnemyGroup;
  /** All enemies of this type in the wave, contract enemies included. */
  count: number;
  /** How many of `count` the signed portal contracts add. */
  fromContracts: number;
}

export interface WaveMakeup {
  /** 1-based wave number. */
  wave: number;
  kind: WaveKind;
  /** One entry per enemy type, in order of first appearance. */
  enemies: WaveMakeupEntry[];
}

/**
 * What the wave holds that the player faces: between waves the next wave plus
 * the contracts signed so far, during a wave the running one. Null when no
 * wave is left. Read only: computed from the wave list and the contracts.
 */
export function waveMakeup(sim: Sim): WaveMakeup | null {
  const s = sim.state;
  const combat = s.phase === 'combat';
  const wave = sim.waves[combat ? s.wave - 1 : s.wave];
  if (!wave) return null;
  const entries = new Map<string, WaveMakeupEntry>();
  const add = (enemyId: string, count: number, contract: boolean): void => {
    let entry = entries.get(enemyId);
    if (!entry) {
      entry = { enemyId, group: sim.enemyDefs.get(enemyId)!.group, count: 0, fromContracts: 0 };
      entries.set(enemyId, entry);
    }
    entry.count += count;
    if (contract) entry.fromContracts += count;
  };
  if (combat) {
    for (const spawn of s.spawns) add(spawn.enemyId, 1, spawn.contractId !== undefined);
  } else {
    for (const spawn of wave.spawns) add(spawn.enemyId, 1, false);
    for (const c of s.contracts) if (c.accepted) add(c.enemyId, c.count, true);
  }
  return { wave: wave.number, kind: wave.kind, enemies: [...entries.values()] };
}
