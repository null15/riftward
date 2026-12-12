import type { RunPerks } from '../sim/perks';
import type { StatModifier } from '../sim/types';

/**
 * Runes (DESIGN.md section 3.7, "Runes", ask A31): what the account brings into a run. Each rune costs
 * capacity; the account's capacity grows with its level and its prestige stars, so the runes it owns always
 * outnumber what it can wear and every run starts with a choice. Pacts are runes with a drawback: some give
 * capacity back. The rules (unlocks, capacity, equipping, the perks a set gives) are in `src/meta/runes.ts`.
 */

export type SchoolId = 'coffers' | 'command' | 'ward' | 'rift';

/** What a rune adds to the run's perks. Numbers add up across runes. */
export type PerkDelta = Partial<Omit<RunPerks, 'heroMods'>> & { heroMods?: StatModifier[] };

/** How a rune is unlocked: owned from the start, at an account level, by clearing an Adventure, or by a prestige star. */
export type RuneUnlock = { kind: 'start' } | { kind: 'level'; level: number } | { kind: 'clear'; tier: number } | { kind: 'prestige'; stars: number };

export interface RuneDef {
  id: string;
  name: string;
  school: SchoolId;
  /** Symbol name in the HUD icon sheet. */
  icon: string;
  /** Capacity it takes while equipped. A pact may cost nothing or less: a negative cost gives capacity. */
  cost: number;
  /** What it gives. */
  text: string;
  /** A pact's price, shown in the bad colour. */
  drawback?: string;
  perks: PerkDelta;
  unlock: RuneUnlock;
}

export interface SchoolDef {
  id: SchoolId;
  name: string;
  /** Accent of the school in the HUD. */
  color: string;
}

export interface RunesDef {
  schools: SchoolDef[];
  runes: RuneDef[];
  capacity: {
    /** Capacity at level 1 without prestige. */
    base: number;
    /** Account levels that each give one more capacity. */
    levels: number[];
    /** Capacity each prestige star gives. */
    perPrestige: number;
  };
  prestige: {
    /** The Adventure an account must have cleared to prestige. */
    needCleared: number;
    maxStars: number;
  };
}

const mul = (stat: StatModifier['stat'], value: number): StatModifier => ({ stat, mul: value });
const add = (stat: StatModifier['stat'], value: number): StatModifier => ({ stat, add: value });
const start = { kind: 'start' } as const;
const level = (n: number): RuneUnlock => ({ kind: 'level', level: n });
const clear = (tier: number): RuneUnlock => ({ kind: 'clear', tier });
const star = (stars: number): RuneUnlock => ({ kind: 'prestige', stars });

export const RUNES: RunesDef = {
  schools: [
    { id: 'coffers', name: 'Coffers', color: '#e8b54a' },
    { id: 'command', name: 'Command', color: '#4fc3a1' },
    { id: 'ward', name: 'Ward', color: '#7fa2ff' },
    { id: 'rift', name: 'Pacts', color: '#e23fc6' },
  ],
  runes: [
    // Coffers: gold at the start and gold that grows.
    { id: 'war-chest', name: 'War Chest', school: 'coffers', icon: 'coins', cost: 1, text: '+15 starting gold.', perks: { startGold: 15 }, unlock: start },
    { id: 'haggler', name: 'Haggler', school: 'coffers', icon: 'reroll', cost: 1, text: 'The first reroll of each prep phase is free.', perks: { freeRerolls: 1 }, unlock: start },
    { id: 'interest', name: 'Interest', school: 'coffers', icon: 'bag', cost: 2, text: 'After each wave, gain 5% of your unspent gold (at most 10).', perks: { interest: 0.05, interestCap: 10 }, unlock: level(4) },
    { id: 'recruiter', name: 'Recruiter', school: 'coffers', icon: 'flag', cost: 1, text: 'Tavern heroes cost 10% less.', perks: { heroDiscount: 0.1 }, unlock: level(8) },
    { id: 'arms-dealer', name: 'Arms Dealer', school: 'coffers', icon: 'sword', cost: 1, text: 'Armoury items cost 12% less.', perks: { itemDiscount: 0.12 }, unlock: clear(2) },
    { id: 'quartermaster', name: 'Quartermaster', school: 'coffers', icon: 'chest', cost: 2, text: 'Start with a random Common item in the stash.', perks: { startItems: 1 }, unlock: level(13) },
    { id: 'bounty-board', name: 'Bounty Board', school: 'coffers', icon: 'skull', cost: 2, text: 'Elites and bosses give 40% more gold.', perks: { eliteGold: 0.4 }, unlock: clear(4) },
    { id: 'loaded-dice', name: 'Loaded Dice', school: 'coffers', icon: 'reroll', cost: 1, text: 'Two more free rerolls in each prep phase.', perks: { freeRerolls: 2 }, unlock: level(19) },
    { id: 'treasury', name: 'Treasury', school: 'coffers', icon: 'coins', cost: 3, text: '+35 starting gold. After each wave, gain 5% of your unspent gold (at most 15).', perks: { startGold: 35, interest: 0.05, interestCap: 15 }, unlock: star(2) },
    // Command: heroes that grow faster and hit harder.
    { id: 'drillmaster', name: 'Drillmaster', school: 'command', icon: 'xp', cost: 1, text: 'Heroes earn 8% more XP.', perks: { heroXp: 0.08 }, unlock: start },
    { id: 'swift-builder', name: 'Swift Builder', school: 'command', icon: 'move', cost: 1, text: 'The Builder walks and builds 25% faster.', perks: { builderSpeed: 0.25 }, unlock: level(2) },
    { id: 'field-marshal', name: 'Field Marshal', school: 'command', icon: 'crest', cost: 2, text: '+1 starting Command.', perks: { startCommand: 1 }, unlock: level(7) },
    { id: 'drill-yard', name: 'Drill Yard', school: 'command', icon: 'scroll', cost: 1, text: 'Train costs 12% less.', perks: { trainDiscount: 0.12 }, unlock: level(10) },
    { id: 'vanguard', name: 'Vanguard', school: 'command', icon: 'blade', cost: 2, text: 'Heroes deal 6% more attack damage.', perks: { heroMods: [mul('damage', 0.06)] }, unlock: clear(3) },
    { id: 'quickdraw', name: 'Quickdraw', school: 'command', icon: 'bolt', cost: 2, text: 'Heroes attack 6% faster.', perks: { heroMods: [mul('attackSpeed', 0.06)] }, unlock: level(14) },
    { id: 'arcanum', name: 'Arcanum', school: 'command', icon: 'mana', cost: 2, text: 'Heroes regain mana 15% faster.', perks: { heroMods: [mul('manaRegen', 0.15)] }, unlock: level(17) },
    { id: 'keen-edge', name: 'Keen Edge', school: 'command', icon: 'crit', cost: 2, text: '+5% critical chance.', perks: { heroMods: [add('critChance', 0.05)] }, unlock: clear(6) },
    { id: 'warlord', name: 'Warlord', school: 'command', icon: 'crest', cost: 3, text: 'Heroes deal 8% more attack damage and earn 10% more XP.', perks: { heroMods: [mul('damage', 0.08)], heroXp: 0.1 }, unlock: star(3) },
    // Ward: more lives and a Ward that forgives.
    { id: 'stone-ward', name: 'Stone Ward', school: 'ward', icon: 'heart', cost: 1, text: '+3 starting lives.', perks: { startLives: 3 }, unlock: start },
    { id: 'pact-broker', name: 'Pact Broker', school: 'ward', icon: 'portal', cost: 1, text: 'Contract rewards are 12% higher.', perks: { contractReward: 0.12 }, unlock: clear(1) },
    { id: 'watchtower', name: 'Watchtower', school: 'ward', icon: 'range', cost: 2, text: 'Heroes have +0.25 range.', perks: { heroMods: [add('range', 0.25)] }, unlock: level(5) },
    { id: 'bulwark', name: 'Bulwark', school: 'ward', icon: 'shield', cost: 2, text: 'The first 3 enemies through cost no lives (never a boss).', perks: { freeLeaks: 3 }, unlock: level(11) },
    { id: 'mending', name: 'Mending', school: 'ward', icon: 'check', cost: 2, text: 'The Ward regains a life after every fifth wave.', perks: { mendEvery: 5 }, unlock: clear(5) },
    { id: 'concussion', name: 'Concussion', school: 'ward', icon: 'anklet', cost: 1, text: 'Stuns and knockbacks are 15% stronger.', perks: { heroMods: [mul('stunPower', 0.15)] }, unlock: level(16) },
    { id: 'ward-battery', name: 'Ward Battery', school: 'ward', icon: 'heart', cost: 1, text: '+2 starting lives. The first enemy through costs no lives (never a boss).', perks: { startLives: 2, freeLeaks: 1 }, unlock: level(22) },
    { id: 'sentinel', name: 'Sentinel', school: 'ward', icon: 'spyglass', cost: 3, text: 'Heroes have +0.4 range.', perks: { heroMods: [add('range', 0.4)] }, unlock: clear(8) },
    { id: 'bastion', name: 'Bastion', school: 'ward', icon: 'shield', cost: 3, text: '+5 starting lives. The first 2 enemies through cost no lives (never a boss).', perks: { startLives: 5, freeLeaks: 2 }, unlock: star(1) },
    // Pacts: power with a price.
    { id: 'rift-bargain', name: 'Rift Bargain', school: 'rift', icon: 'portal', cost: 0, text: '+60 starting gold.', drawback: 'Enemies have 8% more HP.', perks: { startGold: 60, enemyHp: 0.08 }, unlock: clear(9) },
    { id: 'greed-pact', name: 'Greed Pact', school: 'rift', icon: 'coins', cost: 1, text: 'Every kill gives 25% more gold.', drawback: 'Enemies have 12% more HP.', perks: { bounty: 0.25, enemyHp: 0.12 }, unlock: clear(7) },
    { id: 'glass-edge', name: 'Glass Edge', school: 'rift', icon: 'blade', cost: 1, text: 'Heroes deal 15% more attack damage.', drawback: 'Tavern heroes cost 20% more.', perks: { heroMods: [mul('damage', 0.15)], heroDiscount: -0.2 }, unlock: level(23) },
    { id: 'oath-of-haste', name: 'Oath of Haste', school: 'rift', icon: 'bolt', cost: 1, text: 'Heroes attack 15% faster.', drawback: 'The Builder is 35% slower.', perks: { heroMods: [mul('attackSpeed', 0.15)], builderSpeed: -0.35 }, unlock: star(4) },
    { id: 'martyr', name: "Martyr's Oath", school: 'rift', icon: 'star', cost: 1, text: 'Heroes deal 25% more attack damage.', drawback: 'The Ward starts with 10 fewer lives.', perks: { heroMods: [mul('damage', 0.25)], startLives: -10 }, unlock: clear(10) },
    { id: 'blood-pact', name: 'Blood Pact', school: 'rift', icon: 'heart', cost: -1, text: 'Gives 1 capacity.', drawback: 'The Ward starts with 6 fewer lives.', perks: { startLives: -6 }, unlock: level(20) },
    { id: 'hunger-pact', name: 'Hunger Pact', school: 'rift', icon: 'xp', cost: -2, text: 'Gives 2 capacity.', drawback: 'Heroes earn 20% less XP. Train costs 20% more.', perks: { heroXp: -0.2, trainDiscount: -0.2 }, unlock: level(25) },
    { id: 'void-pact', name: 'Void Pact', school: 'rift', icon: 'skull', cost: -3, text: 'Gives 3 capacity.', drawback: 'Enemies have 15% more HP.', perks: { enemyHp: 0.15 }, unlock: star(5) },
  ],
  capacity: { base: 3, levels: [3, 6, 9, 12, 15, 18, 21, 24], perPrestige: 2 },
  prestige: { needCleared: 5, maxStars: 5 },
};
