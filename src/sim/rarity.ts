import { pickWeighted, type RngHolder } from './rng';
import type { Rarity, RarityWeights } from './types';

/** Lowest to highest. */
export const RARITIES: readonly Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

/** The rarity one step above, or null for legendary. */
export function nextRarity(rarity: Rarity): Rarity | null {
  return RARITIES[RARITIES.indexOf(rarity) + 1] ?? null;
}

/** Rarity weights for a wave: a straight line from `first` (wave 1) to `last` (the final wave). */
export function oddsAtWave(odds: { first: RarityWeights; last: RarityWeights }, wave: number, totalWaves: number): RarityWeights {
  const f = totalWaves <= 1 ? 1 : Math.min(1, Math.max(0, (wave - 1) / (totalWaves - 1)));
  const out = {} as RarityWeights;
  for (const r of RARITIES) out[r] = odds.first[r] + (odds.last[r] - odds.first[r]) * f;
  return out;
}

/**
 * Rolls a rarity from weights, among the rarities `available` accepts.
 * Returns null when none is available. Always consumes exactly one random number.
 */
export function rollRarity(holder: RngHolder, weights: Partial<RarityWeights>, available: (rarity: Rarity) => boolean): Rarity | null {
  const usable = RARITIES.map((r) => (available(r) ? (weights[r] ?? 0) : 0));
  let index = pickWeighted(holder, usable);
  // Every weighted rarity is unavailable: fall back to the lowest available one.
  if (index < 0) index = RARITIES.findIndex((r) => available(r));
  return index < 0 ? null : RARITIES[index]!;
}
