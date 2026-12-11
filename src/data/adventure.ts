import type { AdventureDef } from '../sim/types';

/**
 * Adventure tiers (DESIGN.md section 3.7). Tier N multiplies enemy HP and the
 * wave threat budget; the bonus eases in over the first `rampWaves` waves.
 * From tier 2 each tier adds one affix, drawn with the run seed, so tier 3 has
 * two different affixes and so on.
 */
export const ADVENTURE: AdventureDef = {
  maxTier: 10,
  hpPerTier: 0.4,
  countPerTier: 0.12,
  rampWaves: 6,
  affixes: [
    { id: 'swift', name: 'Swift', description: 'Enemies move 15% faster.', speed: 0.15 },
    { id: 'plated', name: 'Plated', description: 'Enemies have 4 more armor.', armor: 4 },
    { id: 'frenzied', name: 'Frenzied', description: 'Enemies below half HP move 35% faster.', enrage: { below: 0.5, speed: 0.35 } },
    { id: 'regenerating', name: 'Regenerating', description: 'Enemies regain 1.5% of their HP every second.', regen: 0.015 },
    { id: 'unyielding', name: 'Unyielding', description: 'Stuns, slows and knockbacks are 40% weaker.', tenacity: 0.4 },
  ],
  contractSizePerTier: 0.2,
  contractRewardPerTier: 0.3,
  contractRarityUpTier: 3,
};
