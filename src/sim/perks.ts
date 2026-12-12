import type { StatModifier } from './types';

/**
 * What the account's loadout gives one run (DESIGN.md section 3.7, "Loadout"). Plain numbers, so the sim
 * stays free of the account: the app works them out from the loadout (`src/meta/loadout.ts`) and passes them
 * in `SimOptions.perks`. Every field at its `NO_PERKS` value changes nothing.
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
  /** Leaks per wave that cost no lives (the first ones; never a boss). */
  freeLeaks: number;
  /** Extra share of the gold elites and bosses give. */
  eliteGold: number;
  /** A life comes back after every this many waves cleared; 0 = never. */
  mendEvery: number;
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
  heroMods: Object.freeze([]) as unknown as StatModifier[],
}) as RunPerks;
