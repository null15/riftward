import type { AdventureDef } from '../sim/types';

/**
 * Adventure tiers (DESIGN.md section 3.7). Tier N multiplies enemy HP and the
 * wave threat budget; the bonus eases in over the first `rampWaves` waves.
 * From tier 2 each tier adds one affix, drawn with the run seed, so tier 3 has
 * two different affixes and so on.
 *
 * Tuned with the balance bot (tools/balance, `--pool real`) for the heroes a
 * player has on each tier: five on Adventure 1, seven on 2, all eight from 3.
 * The two big HP steps (tiers 2 and 3) make up for the new heroes. Tiers 3
 * to 6 share one HP value: each adds an affix, and with Command, Train and
 * banes in the game an affix costs a sensible player 7 to 27 points of win
 * rate at Adventure 5 (Swift the most). From tier 7, with no affix left, HP
 * carries the curve. The outcome is steep: 0.01 more HP moves the win rate
 * by 2 to 5 points in the middle of the curve.
 */
export const ADVENTURE: AdventureDef = {
  maxTier: 10,
  // Enemy HP multiplier per tier, tier 1 first (was 1 + 0.065 per tier).
  hp: [1.1, 1.26, 1.39, 1.39, 1.39, 1.39, 1.44, 1.51, 1.54, 1.58],
  countPerTier: 0.02,
  rampWaves: 6,
  affixes: [
    { id: 'swift', name: 'Swift', description: 'Enemies move 8% faster.', speed: 0.08 },
    { id: 'plated', name: 'Plated', description: 'Enemies have 5 more armor.', armor: 5 },
    { id: 'frenzied', name: 'Frenzied', description: 'Enemies below half HP move 12% faster.', enrage: { below: 0.5, speed: 0.12 } },
    { id: 'regenerating', name: 'Regenerating', description: 'Enemies regain 0.15% of their HP every second.', regen: 0.0015 },
    { id: 'unyielding', name: 'Unyielding', description: 'Stuns, slows and knockbacks are 12% weaker.', tenacity: 0.12 },
  ],
  contractSizePerTier: 0.05,
  contractRewardPerTier: 0.05,
  // Past maxTier, so off. One rarity better on every item contract was worth
  // more than two tiers of difficulty and made Adventure 3 easier than 2.
  contractRarityUpTier: 11,
};
