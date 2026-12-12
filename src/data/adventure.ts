import type { AdventureDef } from '../sim/types';

/**
 * Adventure tiers (DESIGN.md section 3.7). Tier N multiplies enemy HP and the
 * wave threat budget; the bonus eases in over the first `rampWaves` waves.
 * From tier 2 each tier adds one affix, drawn with the run seed, so tier 3 has
 * two different affixes and so on.
 *
 * Tuned with the balance bot (tools/balance) for a steady fall in win rate
 * from tier to tier. The steps are small because the outcome is steep: on
 * Adventure 1, 30% more enemy HP takes a sensible player from about 95% wins
 * to about 45%. At these values the affixes are mostly flavour (each moves
 * the bot's win rate by a few points), so HP carries the curve; tiers 7 to 10
 * add no affix at all (there are five).
 */
export const ADVENTURE: AdventureDef = {
  maxTier: 10,
  hpPerTier: 0.065,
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
