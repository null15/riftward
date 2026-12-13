import type { AdventureDef } from '../sim/types';

/**
 * Adventure tiers (DESIGN.md section 3.7). Tier N multiplies enemy HP and the
 * wave threat budget; the bonus eases in over the first `rampWaves` waves.
 * From tier 2 each tier adds one affix, drawn with the run seed, so tier 3 has
 * two different affixes and so on.
 *
 * Tuned with the balance bot (tools/balance, `--pool real`) for the heroes a
 * player has on each tier: five on Adventure 1, seven on 2, eight on 3, all
 * nine from 4. The two big HP steps (tiers 2 and 3) make up for the new
 * heroes and, since the attack and armour types (ask A17), for the types
 * they cover. Tiers 4 to 6 add an affix each and trim HP a little, because
 * the last affixes are the steepest steps. From tier 7, with no affix left,
 * HP carries the curve. 0.01 more HP moves the win rate by 1 to 5 points.
 * Retuned once after asks A17 to A23 (DESIGN.md 3.7): 91, 77, 61, 47, 40,
 * 33, 26, 18, 19 and 12% (600 seeds on 1, 2, 3, 5, 7 and 10, 300 on the rest).
 */
export const ADVENTURE: AdventureDef = {
  maxTier: 10,
  // Enemy HP multiplier per tier, tier 1 first (was 1 + 0.065 per tier). Retuned for ask A27 (rolled
  // gear stats, Portal levels, expeditions) with the steeper late-wave curve (hpGrowth.cubic 0.0085):
  // was 1.0, 1.38, 1.57, 1.55, 1.52, 1.48, 1.53, 1.57, 1.62 and 1.7. Adventures 4 to 6 trimmed for ask A58 (Elowen
  // left the pool there): they were 1.55, 1.52 and 1.49.
  hp: [1.0, 1.2, 1.47, 1.5, 1.47, 1.47, 1.57, 1.62, 1.65, 1.68],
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
