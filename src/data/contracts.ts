import type { ContractDef } from '../sim/types';

/**
 * Portal contracts (DESIGN.md section 3.5, ask A18). The Portal has five
 * slots, one per difficulty; each draws from the contracts of its difficulty
 * whose `minWave` has been reached. `enemyId: 'regular'` draws one regular kind
 * unlocked at that wave, and `size` is then a share of the wave's threat
 * budget; for a named enemy `size` is the count. Gold and XP rewards are
 * `perBudget` times the wave's budget, so an offer that waits keeps pace with
 * the waves. The Adventure tier scales size and reward.
 *
 * Harder slots bring more enemies and pay more for each: about 1.6 gold per
 * threat on difficulty 1, rising to 2.4 on difficulty 5. Contract enemies also
 * pay their bounty, so a signed contract pays twice. Every difficulty has a
 * contract from wave 1 (regular packs only); Rift Knights come from wave 8.
 */
export const CONTRACTS: ContractDef[] = [
  // ---------- difficulty 1: a fifth of the wave again ----------
  { id: 'scouting-party', name: 'Scouting Party', difficulty: 1, minWave: 1, weight: 10, enemyId: 'regular', size: 0.2, reward: { kind: 'gold', perBudget: 0.32 } },
  { id: 'stray-pack', name: 'Stray Pack', difficulty: 1, minWave: 1, weight: 6, enemyId: 'regular', size: 0.2, reward: { kind: 'xp', perBudget: 0.5 } },

  // ---------- difficulty 2: a third ----------
  { id: 'rift-surge', name: 'Rift Surge', difficulty: 2, minWave: 1, weight: 10, enemyId: 'regular', size: 0.35, reward: { kind: 'gold', perBudget: 0.63 } },
  { id: 'trial-of-arms', name: 'Trial of Arms', difficulty: 2, minWave: 1, weight: 7, enemyId: 'regular', size: 0.35, reward: { kind: 'xp', perBudget: 0.9 } },
  { id: 'smugglers-cache', name: "Smuggler's Cache", difficulty: 2, minWave: 1, weight: 7, enemyId: 'regular', size: 0.35, reward: { kind: 'item', rarity: 'uncommon' } },

  // ---------- difficulty 3: half ----------
  { id: 'rift-torrent', name: 'Rift Torrent', difficulty: 3, minWave: 1, weight: 10, enemyId: 'regular', size: 0.55, reward: { kind: 'gold', perBudget: 1.1 } },
  { id: 'proving-ground', name: 'Proving Ground', difficulty: 3, minWave: 1, weight: 6, enemyId: 'regular', size: 0.55, reward: { kind: 'xp', perBudget: 1.5 } },
  { id: 'relic-hunt', name: 'Relic Hunt', difficulty: 3, minWave: 6, weight: 6, enemyId: 'regular', size: 0.55, reward: { kind: 'item', rarity: 'rare' } },

  // ---------- difficulty 4: most of a wave, or a Rift Knight ----------
  { id: 'rift-flood', name: 'Rift Flood', difficulty: 4, minWave: 1, weight: 8, enemyId: 'regular', size: 0.8, reward: { kind: 'gold', perBudget: 1.76 } },
  { id: 'knights-challenge', name: "Knight's Challenge", difficulty: 4, minWave: 8, weight: 6, enemyId: 'rift-knight', size: 1, reward: { kind: 'item', rarity: 'rare' } },
  { id: 'champions-purse', name: "Champion's Purse", difficulty: 4, minWave: 10, weight: 5, enemyId: 'rift-knight', size: 1, reward: { kind: 'gold', perBudget: 1.76 } },

  // ---------- difficulty 5: a second wave, or several Rift Knights ----------
  { id: 'the-breach', name: 'The Breach', difficulty: 5, minWave: 1, weight: 8, enemyId: 'regular', size: 1.2, reward: { kind: 'gold', perBudget: 2.9 } },
  { id: 'twin-knights', name: 'Twin Knights', difficulty: 5, minWave: 14, weight: 5, enemyId: 'rift-knight', size: 2, reward: { kind: 'item', rarity: 'epic' } },
  { id: 'abyssal-wager', name: 'Abyssal Wager', difficulty: 5, minWave: 18, weight: 2, enemyId: 'rift-knight', size: 3, reward: { kind: 'item', rarity: 'legendary' } },
];
