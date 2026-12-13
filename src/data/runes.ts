import type { RunPerks } from '../sim/perks';
import type { StatModifier } from '../sim/types';

/**
 * Runes (DESIGN.md section 3.7, "Runes", ask A31): what the account brings into a run. Each rune costs
 * capacity; the account's capacity grows with its level and its prestige stars, so the runes it owns always
 * outnumber what it can wear and every run starts with a choice. Pacts are runes with a drawback: some give
 * capacity back. Ask A34 ("They're like cards, like in back 4 blood ... include negative stuff so you get a good
 * effect but theres tradeoff"): most runes added since pair a bonus with a real drawback in any school, like
 * those cards. `text` and `drawback` are short and number-first (the HUD shows them as cards, the bonus in the
 * good colour and the drawback in the bad one). The rules (unlocks, capacity, equipping, the perks a set gives)
 * are in `src/meta/runes.ts`.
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
  /** Its price, shown in the bad colour: every pact has one, and most runes of ask A34. Never cosmetic. */
  drawback?: string;
  perks: PerkDelta;
  unlock: RuneUnlock;
}

export interface SchoolDef {
  id: SchoolId;
  name: string;
  /** Accent of the school in the HUD. */
  color: string;
  /** Symbol name in the HUD icon sheet: the school's filter in the camp's collection. */
  icon: string;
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
    { id: 'coffers', name: 'Coffers', color: '#e8b54a', icon: 'coins' },
    { id: 'command', name: 'Command', color: '#4fc3a1', icon: 'crest' },
    { id: 'ward', name: 'Ward', color: '#7fa2ff', icon: 'shield' },
    { id: 'rift', name: 'Pacts', color: '#e23fc6', icon: 'portal' },
  ],
  runes: [
    // Coffers: gold at the start and gold that grows.
    { id: 'war-chest', name: 'War Chest', school: 'coffers', icon: 'coins', cost: 1, text: '+15 starting gold.', perks: { startGold: 15 }, unlock: start },
    { id: 'haggler', name: 'Haggler', school: 'coffers', icon: 'reroll', cost: 1, text: '+1 free reroll in each prep phase.', perks: { freeRerolls: 1 }, unlock: start },
    { id: 'interest', name: 'Interest', school: 'coffers', icon: 'bag', cost: 2, text: '+5% interest on unspent gold after each wave (at most 10).', perks: { interest: 0.05, interestCap: 10 }, unlock: level(4) },
    { id: 'recruiter', name: 'Recruiter', school: 'coffers', icon: 'flag', cost: 1, text: '-10% Tavern prices.', perks: { heroDiscount: 0.1 }, unlock: level(8) },
    { id: 'arms-dealer', name: 'Arms Dealer', school: 'coffers', icon: 'sword', cost: 1, text: '-12% Armoury prices.', perks: { itemDiscount: 0.12 }, unlock: clear(2) },
    { id: 'quartermaster', name: 'Quartermaster', school: 'coffers', icon: 'chest', cost: 2, text: '+1 random Common item in the stash at the start.', perks: { startItems: 1 }, unlock: level(13) },
    { id: 'bounty-board', name: 'Bounty Board', school: 'coffers', icon: 'skull', cost: 2, text: '+40% gold from elites and bosses.', perks: { eliteGold: 0.4 }, unlock: clear(4) },
    { id: 'loaded-dice', name: 'Loaded Dice', school: 'coffers', icon: 'reroll', cost: 1, text: '+2 free rerolls in each prep phase.', perks: { freeRerolls: 2 }, unlock: level(19) },
    { id: 'treasury', name: 'Treasury', school: 'coffers', icon: 'coins', cost: 3, text: '+35 starting gold. +5% interest on unspent gold after each wave (at most 15).', perks: { startGold: 35, interest: 0.05, interestCap: 15 }, unlock: star(2) },
    // Coffers, ask A34: most new cards trade a bonus for a price.
    { id: 'scavenger', name: 'Scavenger', school: 'coffers', icon: 'bag', cost: 1, text: '+60% item drop chance.', drawback: '+10% Armoury prices.', perks: { dropChance: 0.6, itemDiscount: -0.1 }, unlock: start },
    { id: 'bargain-bin', name: 'Bargain Bin', school: 'coffers', icon: 'reroll', cost: 1, text: '-50% reroll prices.', drawback: '+5% Armoury prices.', perks: { rerollDiscount: 0.5, itemDiscount: -0.05 }, unlock: level(6) },
    { id: 'tax-collector', name: 'Tax Collector', school: 'coffers', icon: 'coins', cost: 1, text: '+12% gold for a cleared wave.', drawback: '+20% Train prices.', perks: { waveGold: 0.12, trainDiscount: -0.2 }, unlock: level(9) },
    { id: 'smugglers-cache', name: "Smuggler's Cache", school: 'coffers', icon: 'chest', cost: 1, text: '+2 random Common items in the stash at the start.', drawback: '-40 starting gold.', perks: { startItems: 2, startGold: -40 }, unlock: clear(1) },
    { id: 'muster-roll', name: 'Muster Roll', school: 'coffers', icon: 'flag', cost: 1, text: '-40% Command prices.', drawback: '+10% Tavern prices.', perks: { commandDiscount: 0.4, heroDiscount: -0.1 }, unlock: level(12) },
    { id: 'prospector', name: 'Prospector', school: 'coffers', icon: 'coins', cost: 2, text: '+20% gold from every kill.', drawback: '-10% hero XP.', perks: { bounty: 0.2, heroXp: -0.1 }, unlock: clear(3) },
    { id: 'golden-hoard', name: 'Golden Hoard', school: 'coffers', icon: 'bag', cost: 2, text: '+10% interest on unspent gold after each wave (at most 20).', drawback: '+50% reroll prices.', perks: { interest: 0.1, interestCap: 20, rerollDiscount: -0.5 }, unlock: level(18) },
    { id: 'fence', name: 'Fence', school: 'coffers', icon: 'sword', cost: 1, text: '-20% Armoury prices.', drawback: '-40% item drop chance.', perks: { itemDiscount: 0.2, dropChance: -0.4 }, unlock: clear(5) },
    { id: 'treasure-hunter', name: 'Treasure Hunter', school: 'coffers', icon: 'skull', cost: 1, text: '+75% gold from elites and bosses.', drawback: '+5% HP for elites and bosses.', perks: { eliteGold: 0.75, bossHp: 0.05 }, unlock: clear(6) },
    { id: 'windfall', name: 'Windfall', school: 'coffers', icon: 'chest', cost: 2, text: '+100 starting gold.', drawback: '-25% gold for a cleared wave.', perks: { startGold: 100, waveGold: -0.25 }, unlock: level(21) },
    { id: 'royal-charter', name: 'Royal Charter', school: 'coffers', icon: 'crest', cost: 3, text: '-10% Tavern prices. -15% Command prices.', perks: { heroDiscount: 0.1, commandDiscount: 0.15 }, unlock: star(3) },
    // Command: heroes that grow faster and hit harder.
    { id: 'drillmaster', name: 'Drillmaster', school: 'command', icon: 'xp', cost: 1, text: '+8% hero XP.', perks: { heroXp: 0.08 }, unlock: start },
    { id: 'swift-builder', name: 'Swift Builder', school: 'command', icon: 'move', cost: 1, text: '+25% Builder speed (walking and building).', perks: { builderSpeed: 0.25 }, unlock: level(2) },
    { id: 'field-marshal', name: 'Field Marshal', school: 'command', icon: 'crest', cost: 2, text: '+1 starting Command.', perks: { startCommand: 1 }, unlock: level(7) },
    { id: 'drill-yard', name: 'Drill Yard', school: 'command', icon: 'scroll', cost: 1, text: '-12% Train prices.', perks: { trainDiscount: 0.12 }, unlock: level(10) },
    { id: 'vanguard', name: 'Vanguard', school: 'command', icon: 'blade', cost: 2, text: '+6% attack damage.', perks: { heroMods: [mul('damage', 0.06)] }, unlock: clear(3) },
    { id: 'quickdraw', name: 'Quickdraw', school: 'command', icon: 'bolt', cost: 2, text: '+6% attack speed.', perks: { heroMods: [mul('attackSpeed', 0.06)] }, unlock: level(14) },
    { id: 'arcanum', name: 'Arcanum', school: 'command', icon: 'mana', cost: 2, text: '+15% mana regeneration.', perks: { heroMods: [mul('manaRegen', 0.15)] }, unlock: level(17) },
    { id: 'keen-edge', name: 'Keen Edge', school: 'command', icon: 'crit', cost: 2, text: '+5% critical chance.', perks: { heroMods: [add('critChance', 0.05)] }, unlock: clear(6) },
    { id: 'warlord', name: 'Warlord', school: 'command', icon: 'crest', cost: 3, text: '+8% attack damage. +10% hero XP.', perks: { heroMods: [mul('damage', 0.08)], heroXp: 0.1 }, unlock: star(3) },
    // Command, ask A34.
    { id: 'forced-march', name: 'Forced March', school: 'command', icon: 'move', cost: 1, text: '+50% Builder speed (walking and building).', drawback: '-5% attack speed.', perks: { builderSpeed: 0.5, heroMods: [mul('attackSpeed', -0.05)] }, unlock: level(3) },
    { id: 'veteran-recruits', name: 'Veteran Recruits', school: 'command', icon: 'xp', cost: 1, text: '+1 level for every hero hired at the Tavern.', drawback: '+15% Tavern prices.', perks: { recruitLevels: 1, heroDiscount: -0.15 }, unlock: level(6) },
    { id: 'bloodlust', name: 'Bloodlust', school: 'command', icon: 'bolt', cost: 1, text: '+12% attack speed.', drawback: '-0.3 range.', perks: { heroMods: [mul('attackSpeed', 0.12), add('range', -0.3)] }, unlock: level(9) },
    { id: 'killer-instinct', name: 'Killer Instinct', school: 'command', icon: 'crit', cost: 1, text: '+12% critical chance.', drawback: '-4% attack damage.', perks: { heroMods: [add('critChance', 0.12), mul('damage', -0.04)] }, unlock: level(12) },
    { id: 'quick-study', name: 'Quick Study', school: 'command', icon: 'scroll', cost: 1, text: '+20% hero XP.', drawback: '+25% Train prices.', perks: { heroXp: 0.2, trainDiscount: -0.25 }, unlock: level(15) },
    { id: 'executioner', name: 'Executioner', school: 'command', icon: 'blade', cost: 1, text: '+0.3 critical multiplier.', drawback: '-10% mana regeneration.', perks: { heroMods: [add('critMultiplier', 0.3), mul('manaRegen', -0.1)] }, unlock: level(21) },
    { id: 'field-engineer', name: 'Field Engineer', school: 'command', icon: 'gear', cost: 1, text: '-60% prices to move a hero. +25% Builder speed.', perks: { moveDiscount: 0.6, builderSpeed: 0.25 }, unlock: level(24) },
    { id: 'spellweaver', name: 'Spellweaver', school: 'command', icon: 'mana', cost: 1, text: '+40% mana regeneration.', drawback: '-4% attack damage.', perks: { heroMods: [mul('manaRegen', 0.4), mul('damage', -0.04)] }, unlock: clear(4) },
    { id: 'drill-sergeant', name: 'Drill Sergeant', school: 'command', icon: 'crest', cost: 1, text: '-30% Train prices.', drawback: '-8% hero XP.', perks: { trainDiscount: 0.3, heroXp: -0.08 }, unlock: clear(5) },
    { id: 'overcharge', name: 'Overcharge', school: 'command', icon: 'star', cost: 2, text: '+25% ability power.', drawback: '-15% mana regeneration.', perks: { heroMods: [mul('abilityPower', 0.25), mul('manaRegen', -0.15)] }, unlock: clear(7) },
    // Ward: more lives and a Ward that forgives.
    { id: 'stone-ward', name: 'Stone Ward', school: 'ward', icon: 'heart', cost: 1, text: '+3 starting lives.', perks: { startLives: 3 }, unlock: start },
    { id: 'pact-broker', name: 'Pact Broker', school: 'ward', icon: 'portal', cost: 1, text: '+12% contract rewards.', perks: { contractReward: 0.12 }, unlock: clear(1) },
    { id: 'watchtower', name: 'Watchtower', school: 'ward', icon: 'range', cost: 2, text: '+0.25 range.', perks: { heroMods: [add('range', 0.25)] }, unlock: level(5) },
    { id: 'bulwark', name: 'Bulwark', school: 'ward', icon: 'shield', cost: 2, text: '3 leaks cost no lives (the first, never a boss).', perks: { freeLeaks: 3 }, unlock: level(11) },
    { id: 'mending', name: 'Mending', school: 'ward', icon: 'check', cost: 2, text: '+1 life after every fifth wave.', perks: { mendEvery: 5 }, unlock: clear(5) },
    { id: 'concussion', name: 'Concussion', school: 'ward', icon: 'anklet', cost: 1, text: '+15% stun and knockback power.', perks: { heroMods: [mul('stunPower', 0.15)] }, unlock: level(16) },
    { id: 'ward-battery', name: 'Ward Battery', school: 'ward', icon: 'heart', cost: 1, text: '+2 starting lives. 1 leak costs no lives (the first, never a boss).', perks: { startLives: 2, freeLeaks: 1 }, unlock: level(22) },
    { id: 'sentinel', name: 'Sentinel', school: 'ward', icon: 'spyglass', cost: 3, text: '+0.4 range.', perks: { heroMods: [add('range', 0.4)] }, unlock: clear(8) },
    { id: 'bastion', name: 'Bastion', school: 'ward', icon: 'shield', cost: 3, text: '+5 starting lives. 2 leaks cost no lives (the first, never a boss).', perks: { startLives: 5, freeLeaks: 2 }, unlock: star(1) },
    // Ward, ask A34.
    { id: 'last-stand', name: 'Last Stand', school: 'ward', icon: 'heart', cost: 1, text: '+8 starting lives.', drawback: '-5% gold from every kill.', perks: { startLives: 8, bounty: -0.05 }, unlock: level(8) },
    { id: 'insurance', name: 'Insurance', school: 'ward', icon: 'shield', cost: 1, text: '2 leaks cost no lives (the first, never a boss).', drawback: '-20 starting gold.', perks: { freeLeaks: 2, startGold: -20 }, unlock: level(9) },
    { id: 'pathfinder', name: 'Pathfinder', school: 'ward', icon: 'spyglass', cost: 1, text: '+15% expedition success chance.', perks: { expeditionChance: 0.15 }, unlock: level(10) },
    { id: 'sunder', name: 'Sunder', school: 'ward', icon: 'gloves', cost: 2, text: '-3 enemy armour.', drawback: '+5% enemy speed.', perks: { enemyArmor: -3, enemySpeed: 0.05 }, unlock: level(14) },
    { id: 'fine-print', name: 'Fine Print', school: 'ward', icon: 'portal', cost: 1, text: '+30% contract rewards.', drawback: '+15% enemies in every contract.', perks: { contractReward: 0.3, contractEnemies: 0.15 }, unlock: clear(1) },
    { id: 'mire', name: 'Mire', school: 'ward', icon: 'anklet', cost: 2, text: '-8% enemy speed.', drawback: '+4% enemy HP.', perks: { enemySpeed: -0.08, enemyHp: 0.04 }, unlock: clear(2) },
    { id: 'long-watch', name: 'Long Watch', school: 'ward', icon: 'range', cost: 1, text: '+0.4 range.', drawback: '-8% attack speed.', perks: { heroMods: [add('range', 0.4), mul('attackSpeed', -0.08)] }, unlock: clear(2) },
    { id: 'giant-slayer', name: 'Giant Slayer', school: 'ward', icon: 'skull', cost: 1, text: '-20% HP for elites and bosses.', drawback: '+3% enemy speed.', perks: { bossHp: -0.2, enemySpeed: 0.03 }, unlock: clear(8) },
    { id: 'warding-glyphs', name: 'Warding Glyphs', school: 'ward', icon: 'shield', cost: 3, text: '-1 enemy armour. -4% enemy speed.', perks: { enemyArmor: -1, enemySpeed: -0.04 }, unlock: star(2) },
    // Pacts: power with a price.
    { id: 'rift-bargain', name: 'Rift Bargain', school: 'rift', icon: 'portal', cost: 0, text: '+60 starting gold.', drawback: '+8% enemy HP.', perks: { startGold: 60, enemyHp: 0.08 }, unlock: clear(9) },
    { id: 'greed-pact', name: 'Greed Pact', school: 'rift', icon: 'coins', cost: 1, text: '+25% gold from every kill.', drawback: '+12% enemy HP.', perks: { bounty: 0.25, enemyHp: 0.12 }, unlock: clear(7) },
    { id: 'glass-edge', name: 'Glass Edge', school: 'rift', icon: 'blade', cost: 1, text: '+15% attack damage.', drawback: '+20% Tavern prices.', perks: { heroMods: [mul('damage', 0.15)], heroDiscount: -0.2 }, unlock: level(23) },
    { id: 'oath-of-haste', name: 'Oath of Haste', school: 'rift', icon: 'bolt', cost: 1, text: '+15% attack speed.', drawback: '-35% Builder speed.', perks: { heroMods: [mul('attackSpeed', 0.15)], builderSpeed: -0.35 }, unlock: star(4) },
    { id: 'martyr', name: "Martyr's Oath", school: 'rift', icon: 'star', cost: 1, text: '+25% attack damage.', drawback: '-10 starting lives.', perks: { heroMods: [mul('damage', 0.25)], startLives: -10 }, unlock: clear(10) },
    { id: 'blood-pact', name: 'Blood Pact', school: 'rift', icon: 'heart', cost: -1, text: '+1 capacity.', drawback: '-6 starting lives.', perks: { startLives: -6 }, unlock: level(20) },
    { id: 'hunger-pact', name: 'Hunger Pact', school: 'rift', icon: 'xp', cost: -2, text: '+2 capacity.', drawback: '-20% hero XP. +20% Train prices.', perks: { heroXp: -0.2, trainDiscount: -0.2 }, unlock: level(25) },
    { id: 'void-pact', name: 'Void Pact', school: 'rift', icon: 'skull', cost: -3, text: '+3 capacity.', drawback: '+15% enemy HP.', perks: { enemyHp: 0.15 }, unlock: star(5) },
    // Pacts, ask A34.
    { id: 'debt-pact', name: 'Debt Pact', school: 'rift', icon: 'coins', cost: -1, text: '+1 capacity.', drawback: '-30 starting gold.', perks: { startGold: -30 }, unlock: start },
    { id: 'war-council', name: 'War Council', school: 'rift', icon: 'crest', cost: 0, text: '+1 starting Command. -30% Command prices.', drawback: '-3 starting lives.', perks: { startCommand: 1, commandDiscount: 0.3, startLives: -3 }, unlock: level(3) },
    { id: 'iron-tide', name: 'Iron Tide', school: 'rift', icon: 'shield', cost: -1, text: '+1 capacity.', drawback: '+1 enemy armour.', perks: { enemyArmor: 1 }, unlock: level(13) },
    { id: 'quicksilver-pact', name: 'Quicksilver Pact', school: 'rift', icon: 'bolt', cost: 1, text: '+15% attack speed.', drawback: '+30% Tavern prices.', perks: { heroMods: [mul('attackSpeed', 0.15)], heroDiscount: -0.3 }, unlock: level(26) },
    { id: 'doomsayer', name: 'Doomsayer', school: 'rift', icon: 'skull', cost: -2, text: '+2 capacity.', drawback: '+5% enemy speed.', perks: { enemySpeed: 0.05 }, unlock: level(28) },
    { id: 'gamblers-pact', name: "Gambler's Pact", school: 'rift', icon: 'reroll', cost: -1, text: '+1 capacity.', drawback: '+15% Armoury prices. +15% reroll prices.', perks: { itemDiscount: -0.15, rerollDiscount: -0.15 }, unlock: clear(2) },
    { id: 'lost-maps', name: 'Lost Maps', school: 'rift', icon: 'portal', cost: -1, text: '+1 capacity.', drawback: '-20% expedition success chance. -5% contract rewards.', perks: { expeditionChance: -0.2, contractReward: -0.05 }, unlock: clear(4) },
    { id: 'exposed-flank', name: 'Exposed Flank', school: 'rift', icon: 'skull', cost: -2, text: '+2 capacity.', drawback: '+20% HP for elites and bosses.', perks: { bossHp: 0.2 }, unlock: clear(6) },
    { id: 'blood-money', name: 'Blood Money', school: 'rift', icon: 'heart', cost: 1, text: '+30% gold from every kill.', drawback: '-4 starting lives.', perks: { bounty: 0.3, startLives: -4 }, unlock: clear(8) },
    { id: 'frenzy-pact', name: 'Frenzy Pact', school: 'rift', icon: 'star', cost: 1, text: '+20% attack damage. +5% attack speed.', drawback: '+15% enemy HP. +5% enemy speed.', perks: { heroMods: [mul('damage', 0.2), mul('attackSpeed', 0.05)], enemyHp: 0.15, enemySpeed: 0.05 }, unlock: star(4) },
  ],
  capacity: { base: 3, levels: [3, 6, 9, 12, 15, 18, 21, 24], perPrestige: 2 },
  prestige: { needCleared: 5, maxStars: 5 },
};
