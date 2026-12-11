import type { HeroDef } from '../sim/types';

/**
 * Hero roster. To add a hero: add an entry here, add its assets, and it becomes
 * available to the game. New attack behaviours need a new field on
 * HeroDef.attack and handling in sim/sim.ts.
 */
export const HEROES: HeroDef[] = [
  {
    id: 'brann',
    name: 'Brann Ironvow',
    title: 'Bulwark Knight',
    primary: 'str',
    rarity: 'common',
    baseAttributes: { str: 24, agi: 12, int: 8 },
    growth: { str: 3.2, agi: 1.2, int: 0.8 },
    // Short reach, heavy hits, stuns. Wants a tile at a bend in the path.
    attack: { baseDamage: 22, baseSpeed: 0.8, range: 2.2, stun: { chance: 0.2, seconds: 0.6 } },
    visual: { color: '#ff7a59' },
  },
  {
    id: 'kaede',
    name: 'Kaede Ashwind',
    title: 'Blade Dancer',
    primary: 'agi',
    rarity: 'rare',
    baseAttributes: { str: 13, agi: 25, int: 9 },
    growth: { str: 1.3, agi: 3.0, int: 0.9 },
    // Fast single-target attacks with a high crit rate.
    attack: { baseDamage: 10, baseSpeed: 1.25, range: 3.0 },
    visual: { color: '#58e39a' },
  },
  {
    id: 'lysa',
    name: 'Lysa Morrow',
    title: 'Rift Witch',
    primary: 'int',
    rarity: 'rare',
    baseAttributes: { str: 9, agi: 11, int: 26 },
    growth: { str: 0.8, agi: 1.1, int: 3.3 },
    // Slow bolts that splash. Strong against packs, weak against armor.
    attack: { baseDamage: 8, baseSpeed: 0.7, range: 4.3, splash: { radius: 1.1, apRatio: 0.6 } },
    visual: { color: '#7aa2ff' },
  },
  {
    id: 'juno',
    name: 'Juno Vale',
    title: 'Gunslinger',
    primary: 'agi',
    rarity: 'uncommon',
    baseAttributes: { str: 11, agi: 22, int: 12 },
    growth: { str: 1.0, agi: 2.8, int: 1.2 },
    // Longest range in the starter set. Covers two stretches of path from one tile.
    attack: { baseDamage: 14, baseSpeed: 1.0, range: 4.9 },
    visual: { color: '#f2c14e' },
  },
];
