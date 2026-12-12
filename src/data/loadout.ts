import type { RunPerks } from '../sim/perks';
import type { StatModifier } from '../sim/types';

/**
 * The account loadout (DESIGN.md section 3.7, "Loadout", ask A16): a talent tree in three branches, bought
 * with points from account level and prestige, chosen before a run. The rules that spend points and turn a
 * loadout into run perks are in `src/meta/loadout.ts`.
 */

export type BranchId = 'coffers' | 'command' | 'ward';

/** What one rank of a node adds to the run's perks. Numbers add up rank by rank. */
export type PerkDelta = Partial<Omit<RunPerks, 'heroMods'>> & { heroMods?: StatModifier[] };

export interface LoadoutNode {
  id: string;
  name: string;
  /** Symbol name in the HUD icon sheet. */
  icon: string;
  /**
   * What the node does. A number in braces is the value of one rank; the HUD multiplies it by the rank it
   * shows ("+{10} starting gold" reads "+20 starting gold" at rank 2).
   */
  text: string;
  branch: BranchId;
  /** 1 at the top of the branch to 4 at the bottom. */
  row: number;
  /** 0, 1 or 2: left, middle or right in its row. */
  col: number;
  maxRank: number;
  perRank: PerkDelta;
  /** Nodes above it; one point in any of them opens it. Empty for the top row. */
  requires: string[];
  /** Options of one choice node share this id: points go into one of them only. */
  choice?: string;
}

export interface BranchDef {
  id: BranchId;
  name: string;
  /** One line under the branch's name. */
  text: string;
  /** Accent of the branch in the HUD. */
  color: string;
}

export interface LoadoutDef {
  branches: BranchDef[];
  nodes: LoadoutNode[];
  /** Points for each account level above 1. */
  pointsPerLevel: number;
  /** Points for each prestige star. */
  pointsPerPrestige: number;
  /** Row n of a branch needs `rowGate * (n - 1)` points spent in the rows above it, in that branch. */
  rowGate: number;
  prestige: {
    /** The Adventure an account must have cleared to prestige. */
    needCleared: number;
    maxStars: number;
  };
}

export const LOADOUT: LoadoutDef = {
  branches: [
    { id: 'coffers', name: 'Coffers', text: 'Gold at the start and gold that grows.', color: '#e8b54a' },
    { id: 'command', name: 'Command', text: 'Heroes that grow faster and hit harder.', color: '#4fc3a1' },
    { id: 'ward', name: 'Ward', text: 'More lives and a Ward that forgives.', color: '#7fa2ff' },
  ],
  nodes: [
    // Coffers
    { id: 'war-chest', name: 'War Chest', icon: 'coins', text: '+{10} starting gold.', branch: 'coffers', row: 1, col: 0, maxRank: 3, perRank: { startGold: 10 }, requires: [] },
    { id: 'haggler', name: 'Haggler', icon: 'reroll', text: 'The first reroll of each prep phase is free.', branch: 'coffers', row: 1, col: 2, maxRank: 1, perRank: { freeRerolls: 1 }, requires: [] },
    {
      id: 'interest',
      name: 'Interest',
      icon: 'bag',
      text: 'At the end of each wave, gain {4}% of your unspent gold (at most {10}).',
      branch: 'coffers',
      row: 2,
      col: 1,
      maxRank: 2,
      perRank: { interest: 0.04, interestCap: 10 },
      requires: ['war-chest', 'haggler'],
    },
    { id: 'quartermaster', name: 'Quartermaster', icon: 'chest', text: 'Start each run with a random Common item in the stash.', branch: 'coffers', row: 3, col: 1, maxRank: 1, perRank: { startItems: 1 }, requires: ['interest'] },
    { id: 'recruiter', name: 'Recruiter', icon: 'flag', text: 'Heroes at the Tavern cost {10}% less.', branch: 'coffers', row: 4, col: 1, maxRank: 1, perRank: { heroDiscount: 0.1 }, requires: ['quartermaster'], choice: 'coffers-4' },
    { id: 'arms-dealer', name: 'Arms Dealer', icon: 'sword', text: 'Items at the Armoury cost {10}% less.', branch: 'coffers', row: 4, col: 1, maxRank: 1, perRank: { itemDiscount: 0.1 }, requires: ['quartermaster'], choice: 'coffers-4' },
    // Command
    { id: 'drillmaster', name: 'Drillmaster', icon: 'xp', text: 'Heroes earn {5}% more experience.', branch: 'command', row: 1, col: 0, maxRank: 3, perRank: { heroXp: 0.05 }, requires: [] },
    { id: 'field-marshal', name: 'Field Marshal', icon: 'crest', text: 'Start each run with {1} more Command.', branch: 'command', row: 1, col: 2, maxRank: 1, perRank: { startCommand: 1 }, requires: [] },
    {
      id: 'swift-builder',
      name: 'Swift Builder',
      icon: 'move',
      text: 'The Builder walks and builds {15}% faster.',
      branch: 'command',
      row: 2,
      col: 1,
      maxRank: 2,
      perRank: { builderSpeed: 0.15 },
      requires: ['drillmaster', 'field-marshal'],
    },
    { id: 'drill-yard', name: 'Drill Yard', icon: 'scroll', text: 'Train costs {10}% less.', branch: 'command', row: 3, col: 1, maxRank: 2, perRank: { trainDiscount: 0.1 }, requires: ['swift-builder'] },
    {
      id: 'vanguard',
      name: 'Vanguard',
      icon: 'blade',
      text: 'Heroes deal {6}% more attack damage.',
      branch: 'command',
      row: 4,
      col: 1,
      maxRank: 1,
      perRank: { heroMods: [{ stat: 'damage', mul: 0.06 }] },
      requires: ['drill-yard'],
      choice: 'command-4',
    },
    {
      id: 'arcanum',
      name: 'Arcanum',
      icon: 'mana',
      text: 'Heroes regain mana {20}% faster.',
      branch: 'command',
      row: 4,
      col: 1,
      maxRank: 1,
      perRank: { heroMods: [{ stat: 'manaRegen', mul: 0.2 }] },
      requires: ['drill-yard'],
      choice: 'command-4',
    },
    // Ward
    { id: 'stone-ward', name: 'Stone Ward', icon: 'heart', text: 'The Ward starts with {2} more lives.', branch: 'ward', row: 1, col: 0, maxRank: 3, perRank: { startLives: 2 }, requires: [] },
    { id: 'pact-broker', name: 'Pact Broker', icon: 'portal', text: 'Contract rewards are {10}% higher.', branch: 'ward', row: 1, col: 2, maxRank: 2, perRank: { contractReward: 0.1 }, requires: [] },
    {
      id: 'watchtower',
      name: 'Watchtower',
      icon: 'range',
      text: 'Heroes have +{0.3} range.',
      branch: 'ward',
      row: 2,
      col: 1,
      maxRank: 1,
      perRank: { heroMods: [{ stat: 'range', add: 0.3 }] },
      requires: ['stone-ward', 'pact-broker'],
    },
    { id: 'bulwark', name: 'Bulwark', icon: 'shield', text: 'The first enemy through each wave costs no lives (never a boss).', branch: 'ward', row: 3, col: 1, maxRank: 1, perRank: { freeLeaks: 1 }, requires: ['watchtower'] },
    { id: 'bounty-board', name: 'Bounty Board', icon: 'skull', text: 'Elites and bosses give {50}% more gold.', branch: 'ward', row: 4, col: 1, maxRank: 1, perRank: { eliteGold: 0.5 }, requires: ['bulwark'], choice: 'ward-4' },
    { id: 'mending', name: 'Mending', icon: 'check', text: 'The Ward regains a life after every fifth wave.', branch: 'ward', row: 4, col: 1, maxRank: 1, perRank: { mendEvery: 5 }, requires: ['bulwark'], choice: 'ward-4' },
  ],
  pointsPerLevel: 1,
  pointsPerPrestige: 2,
  rowGate: 2,
  prestige: { needCleared: 5, maxStars: 5 },
};
