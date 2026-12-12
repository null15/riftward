import type { ArmorType, EnemyDef } from '../sim/types';

/** Names of the armour types, for the HUD (DESIGN.md 3.2). */
export const ARMOR_TYPE_NAMES: Record<ArmorType, string> = {
  unarmored: 'Unarmoured',
  light: 'Light',
  heavy: 'Heavy',
  spirit: 'Spirit',
  flying: 'Flying',
  fortified: 'Fortified',
};

/**
 * Enemy roster. Regular enemies are picked by the wave generator once
 * `minWave` is reached and cost `threat` from the wave budget. Elites and
 * bosses are placed by the schedule in balance.ts (WAVES) and by portal
 * contracts. `drop` is the rarity table of the item an elite or boss leaves;
 * regular enemies drop by chance (balance.ts, `drops`). `armorType` is the
 * kind's armour type; with a hero's attack type it picks a damage multiplier
 * (balance.ts, `damageTable`). A wave trait may change it for one pack.
 */
export const ENEMIES: EnemyDef[] = [
  {
    id: 'rift-slime',
    name: 'Rift Slime',
    kind: 'regular',
    armorType: 'unarmored',
    hp: 40,
    speed: 1.0,
    armor: 0,
    bounty: 1,
    xp: 3,
    leak: 1,
    endsRun: false,
    threat: 1,
    minWave: 1,
    visual: { color: '#9a57e0', scale: 1 },
  },
  {
    id: 'swarmling',
    name: 'Swarmling',
    kind: 'regular',
    armorType: 'light',
    hp: 14,
    speed: 1.45,
    armor: 0,
    bounty: 0.45,
    xp: 1.4,
    leak: 1,
    endsRun: false,
    threat: 0.45,
    // From wave 2 (was 3), so the second wave can already differ between runs (ask A23).
    minWave: 2,
    visual: { color: '#e07aa8', scale: 0.65 },
  },
  {
    id: 'wisp',
    name: 'Void Wisp',
    kind: 'regular',
    armorType: 'spirit',
    hp: 26,
    speed: 1.9,
    armor: 0,
    bounty: 1.1,
    xp: 3.5,
    leak: 1,
    endsRun: false,
    threat: 1.2,
    minWave: 4,
    visual: { color: '#6fe9ff', scale: 0.8 },
  },
  {
    id: 'construct',
    name: 'Shard Construct',
    kind: 'regular',
    armorType: 'heavy',
    hp: 110,
    speed: 0.7,
    armor: 4,
    bounty: 3.2,
    xp: 10,
    leak: 1,
    endsRun: false,
    threat: 3.5,
    minWave: 6,
    visual: { color: '#8f9bb3', scale: 1.35 },
  },
  {
    id: 'rift-knight',
    name: 'Rift Knight',
    kind: 'elite',
    armorType: 'fortified',
    // Tough enough to leak now and then on Adventure 1 (5 lives each, mostly on wave 15):
    // the elite is where a sensible player loses a few lives without losing the run.
    // 1000 (was 1400) since banes went (ask A17): Fortified resists piercing and arcane.
    hp: 1000,
    speed: 0.8,
    armor: 3,
    bounty: 25,
    xp: 60,
    leak: 5,
    endsRun: false,
    threat: 0,
    minWave: 0,
    drop: { uncommon: 55, rare: 40, epic: 5 },
    visual: { color: '#6a2fb8', scale: 1.9 },
  },
  {
    id: 'rift-tyrant',
    name: 'Rift Tyrant',
    kind: 'boss',
    armorType: 'fortified',
    hp: 320,
    speed: 0.55,
    armor: 4,
    bounty: 70,
    xp: 200,
    leak: 0,
    endsRun: true,
    threat: 0,
    minWave: 0,
    drop: { rare: 55, epic: 42, legendary: 3 },
    visual: { color: '#ff4d6d', scale: 2.6 },
  },
  {
    id: 'world-eater',
    name: 'The World Eater',
    kind: 'boss',
    armorType: 'fortified',
    hp: 520,
    speed: 0.45,
    armor: 8,
    bounty: 300,
    xp: 0,
    leak: 0,
    endsRun: true,
    threat: 0,
    minWave: 0,
    visual: { color: '#ffd66b', scale: 3.4 },
  },
];
