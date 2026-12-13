import type { EnemyMods } from './core';
import type { StatModifier } from './types';

/**
 * What the account's runes give one run (DESIGN.md section 3.7, "Runes"). Plain numbers, so the sim stays free
 * of the account: the app works them out from the equipped runes (`src/meta/runes.ts`) and passes them in
 * `SimOptions.perks`. Every field at its `NO_PERKS` value changes nothing. A pact's drawback is a negative
 * value: a share below 0 raises a price or lowers a reward, and fewer lives never go below one.
 */
export interface RunPerks {
  /** Gold added to the run's starting gold. */
  startGold: number;
  /** Command added to the run's starting Command. */
  startCommand: number;
  /** Lives added to the Ward's starting lives. */
  startLives: number;
  /** Random Common items put in the stash when the run starts. */
  startItems: number;
  /** Rerolls in each prep phase that cost nothing (the first ones). */
  freeRerolls: number;
  /** Share of unspent gold paid at each wave's end. */
  interest: number;
  /** Most gold the interest pays at one wave's end. */
  interestCap: number;
  /** Extra share of XP every hero earns (0.1 = 10% more). */
  heroXp: number;
  /** Extra share of the Builder's walking and building speed. */
  builderSpeed: number;
  /** Share taken off Train prices. */
  trainDiscount: number;
  /** Share taken off Tavern hero prices. */
  heroDiscount: number;
  /** Share taken off Armoury item prices. */
  itemDiscount: number;
  /** Extra share of every contract reward. */
  contractReward: number;
  /** Leaks per run that cost no lives (the first ones; never a boss). */
  freeLeaks: number;
  /** Extra share of the gold elites and bosses give. */
  eliteGold: number;
  /** A life comes back after every this many waves cleared; 0 = never. */
  mendEvery: number;
  /** Extra share of the gold every kill gives. */
  bounty: number;
  /** Extra share of every enemy's HP (a pact's drawback). */
  enemyHp: number;
  /** Extra share of the gold a cleared wave pays (interest not included). */
  waveGold: number;
  /** Share taken off Command prices. */
  commandDiscount: number;
  /** Share taken off the price of each paid reroll. */
  rerollDiscount: number;
  /** Share taken off the price of moving a hero on the field. */
  moveDiscount: number;
  /** Extra share of a regular enemy's chance to drop an item. */
  dropChance: number;
  /** Extra share of every enemy's speed (below 0: slower). */
  enemySpeed: number;
  /** Armor added to every enemy (below 0: less armor). */
  enemyArmor: number;
  /** Extra share of the HP of elites and bosses, on top of `enemyHp`. */
  bossHp: number;
  /** Points added to every expedition's success chance (0.1 = 10 points), before its limits. */
  expeditionChance: number;
  /** Levels a hero bought at the Tavern arrives with, on top of level 1 (never past the level cap). */
  recruitLevels: number;
  /** Extra share of the enemies every contract brings. */
  contractEnemies: number;
  /** Stat modifiers every hero gets, applied in `deriveHeroStats`. */
  heroMods: StatModifier[];
}

export const NO_PERKS: RunPerks = Object.freeze({
  startGold: 0,
  startCommand: 0,
  startLives: 0,
  startItems: 0,
  freeRerolls: 0,
  interest: 0,
  interestCap: 0,
  heroXp: 0,
  builderSpeed: 0,
  trainDiscount: 0,
  heroDiscount: 0,
  itemDiscount: 0,
  contractReward: 0,
  freeLeaks: 0,
  eliteGold: 0,
  mendEvery: 0,
  bounty: 0,
  enemyHp: 0,
  waveGold: 0,
  commandDiscount: 0,
  rerollDiscount: 0,
  moveDiscount: 0,
  dropChance: 0,
  enemySpeed: 0,
  enemyArmor: 0,
  bossHp: 0,
  expeditionChance: 0,
  recruitLevels: 0,
  contractEnemies: 0,
  heroMods: Object.freeze([]) as unknown as StatModifier[],
}) as RunPerks;

/*
 * The runes' arithmetic, kept here so `sim.ts` only asks these at the moment a price, a reward or a leak
 * happens. Each one is the identity under `NO_PERKS`.
 */

/** A price with a share taken off (a negative share adds to it): whole gold, never below 1 unless it was free already. */
export function discounted(price: number, share: number): number {
  if (price <= 0 || share === 0) return price;
  return Math.max(1, Math.round(price * (1 - share)));
}

/** A reward raised by a share (a negative share lowers it): whole gold, never below 0. */
export function boosted(amount: number, share: number): number {
  if (share === 0) return amount;
  return Math.max(0, Math.round(amount * (1 + share)));
}

/** Gold the interest pays at a wave's end on the gold left unspent. */
export function interestGold(gold: number, perks: RunPerks): number {
  if (perks.interest <= 0 || gold <= 0) return 0;
  return Math.min(perks.interestCap, Math.floor(gold * perks.interest));
}

/** Whether a reroll costs nothing: the first `freeRerolls` of each prep phase do. */
export function rerollIsFree(rerollsThisPrep: number, perks: RunPerks): boolean {
  return rerollsThisPrep < perks.freeRerolls;
}

/** Whether a leak costs no lives: the first `freeLeaks` of the run do, and never a boss's. */
export function leakIsFree(freeLeaksUsed: number, perks: RunPerks, boss: boolean): boolean {
  return !boss && freeLeaksUsed < perks.freeLeaks;
}

/** Lives after a wave is cleared: one comes back after every `mendEvery`th, up to the run's starting lives. */
export function mendedLives(lives: number, startLives: number, wavesCleared: number, perks: RunPerks): number {
  if (perks.mendEvery <= 0 || wavesCleared <= 0 || wavesCleared % perks.mendEvery !== 0) return lives;
  return Math.max(lives, Math.min(startLives, lives + 1));
}

/** A share multiplier, 1 + share, never below 0: the identity (exactly 1) under `NO_PERKS`. */
export function shareMult(share: number): number {
  return share === 0 ? 1 : Math.max(0, 1 + share);
}

/**
 * The run's starting gold: the balance's and the runes', never below 0, and never below what the cheapest
 * Tavern hero costs after the runes' markups (unless the balance itself starts with less), so a stack of
 * gold drawbacks can never leave a run unable to hire its first hero. The balance's own gold without runes.
 */
export function startGold(baseGold: number, perks: RunPerks, cheapestHero: number): number {
  return Math.max(0, baseGold + perks.startGold, Math.min(baseGold, cheapestHero));
}

/** The Ward's starting lives: the balance's and the runes', never below one (a pact may take lives). */
export function startLives(baseHp: number, perks: RunPerks): number {
  return Math.max(1, baseHp + perks.startLives);
}

/** Enemy modifiers with the runes' enemy speed and armor added: the same numbers under `NO_PERKS`. */
export function withEnemyPerks(mods: EnemyMods, perks: RunPerks): EnemyMods {
  if (perks.enemySpeed === 0 && perks.enemyArmor === 0) return mods;
  return { ...mods, speed: Math.max(0.1, mods.speed + perks.enemySpeed), armor: mods.armor + perks.enemyArmor };
}
