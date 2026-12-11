import type { ContractDef } from '../sim/types';

/**
 * Portal contracts (DESIGN.md section 3.5). Each prep phase offers three of the
 * contracts whose `minWave` has been reached. `enemyId: 'regular'` draws one
 * regular enemy type unlocked at that wave; `size` is then a threat budget.
 * For a named enemy `size` is the count. The Adventure tier scales size and reward.
 */
export const CONTRACTS: ContractDef[] = [
  {
    id: 'scouting-party',
    name: 'Scouting Party',
    minWave: 1,
    weight: 10,
    enemyId: 'regular',
    size: { base: 3, perWave: 0.9 },
    reward: { kind: 'gold', base: 16, perWave: 4 },
  },
  {
    id: 'rift-surge',
    name: 'Rift Surge',
    minWave: 1,
    weight: 8,
    enemyId: 'regular',
    size: { base: 6, perWave: 1.8 },
    reward: { kind: 'gold', base: 30, perWave: 8 },
  },
  {
    id: 'trial-of-arms',
    name: 'Trial of Arms',
    minWave: 1,
    weight: 8,
    enemyId: 'regular',
    size: { base: 4, perWave: 1.2 },
    reward: { kind: 'xp', base: 20, perWave: 8 },
  },
  {
    id: 'smugglers-cache',
    name: "Smuggler's Cache",
    minWave: 1,
    weight: 7,
    enemyId: 'regular',
    size: { base: 4, perWave: 1.1 },
    reward: { kind: 'item', rarity: 'uncommon' },
  },
  {
    id: 'relic-hunt',
    name: 'Relic Hunt',
    minWave: 6,
    weight: 6,
    enemyId: 'regular',
    size: { base: 8, perWave: 2.2 },
    reward: { kind: 'item', rarity: 'rare' },
  },
  {
    id: 'knights-challenge',
    name: "Knight's Challenge",
    minWave: 4,
    weight: 6,
    enemyId: 'rift-knight',
    size: { base: 1, perWave: 0 },
    reward: { kind: 'item', rarity: 'rare' },
  },
  {
    id: 'champions-purse',
    name: "Champion's Purse",
    minWave: 7,
    weight: 5,
    enemyId: 'rift-knight',
    size: { base: 1, perWave: 0 },
    reward: { kind: 'gold', base: 50, perWave: 10 },
  },
  {
    id: 'twin-knights',
    name: 'Twin Knights',
    minWave: 12,
    weight: 4,
    enemyId: 'rift-knight',
    size: { base: 2, perWave: 0 },
    reward: { kind: 'item', rarity: 'epic' },
  },
  {
    id: 'abyssal-wager',
    name: 'Abyssal Wager',
    minWave: 18,
    weight: 3,
    enemyId: 'rift-knight',
    size: { base: 3, perWave: 0 },
    reward: { kind: 'item', rarity: 'legendary' },
  },
];
