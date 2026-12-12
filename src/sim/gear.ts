import type { Sim } from './core';
import { nextRange, pickWeighted, type RngHolder } from './rng';
import type { Rarity, StatModifier } from './types';

/**
 * Rolled item stats (DESIGN.md 3.3, "Rolled stats"; ask A27). Every item rolls affixes when it is made:
 * `BalanceDef.gear.count` of them for its rarity, each a different stat, worth more on a higher item
 * level and a higher rarity. They live on the item instance and reach a hero only as `StatModifier`
 * values in `collectModifiers` (rule 5). They are drawn from the run's second stream, `state.gearRng`,
 * so the main stream is the same with or without them.
 */

/** Seed offset of the gear stream, so it never runs in step with the main one. */
const GEAR_SEED = 0x5bd1e995;

export function gearSeed(seed: number): number {
  return (seed ^ GEAR_SEED) >>> 0;
}

/** The level of an item made now: the wave being prepared or fought. */
export function currentItemLevel(sim: Sim): number {
  const s = sim.state;
  return Math.max(1, s.phase === 'prep' ? s.wave + 1 : s.wave);
}

/** Rolls the affixes of an item of this rarity and level. */
export function rollAffixes(sim: Sim, rarity: Rarity, level: number): StatModifier[] {
  const gear = sim.content.balance.gear;
  const count = gear.count[rarity];
  if (count <= 0) return [];
  const holder: RngHolder = { rng: sim.state.gearRng };
  const pool = gear.affixes.slice();
  const out: StatModifier[] = [];
  for (let i = 0; i < count && pool.length > 0; i++) {
    const index = pickWeighted(holder, pool.map((a) => a.weight));
    if (index < 0) break;
    const affix = pool.splice(index, 1)[0]!;
    const raw = (affix.base + affix.perLevel * level) * gear.scale[rarity] * nextRange(holder, gear.roll.min, gear.roll.max);
    const value = Number((Math.max(1, Math.round(raw / affix.step)) * affix.step).toFixed(4));
    out.push(affix.mode === 'add' ? { stat: affix.stat, add: value } : { stat: affix.stat, mul: value });
  }
  sim.state.gearRng = holder.rng;
  return out;
}
