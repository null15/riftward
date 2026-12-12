import type { EnemyMods } from './core';
import { rngSeed, sample, type RngHolder } from './rng';
import type { AffixDef, Content, WaveTraitDef } from './types';

/** Adventure tiers (DESIGN.md section 3.7): tier N scales enemies, and each tier from 2 adds one affix. */

export function clampTier(content: Content, tier: number | undefined): number {
  const t = Math.floor(tier ?? 1);
  return Math.min(content.adventure.maxTier, Math.max(1, Number.isFinite(t) ? t : 1));
}

/** The affixes of a run: tier - 1 different ones, drawn with the run seed. */
export function pickAffixes(content: Content, tier: number, seed: number): AffixDef[] {
  const rng: RngHolder = { rng: rngSeed(seed ^ 0x2f6e2b1d) };
  return sample(rng, content.adventure.affixes, Math.max(0, tier - 1));
}

export function enemyModsOf(affixes: readonly AffixDef[]): EnemyMods {
  const mods: EnemyMods = { armor: 0, speed: 1, enrageBelow: 0, enrageSpeed: 0, regen: 0, control: 1 };
  for (const a of affixes) {
    mods.armor += a.armor ?? 0;
    mods.speed += a.speed ?? 0;
    mods.regen += a.regen ?? 0;
    mods.control *= 1 - (a.tenacity ?? 0);
    if (a.enrage) {
      mods.enrageBelow = Math.max(mods.enrageBelow, a.enrage.below);
      mods.enrageSpeed += a.enrage.speed;
    }
  }
  return mods;
}

/** A pack's modifiers: the run's affixes plus its wave trait's armor and speed. */
export function traitModsOf(affixes: readonly AffixDef[], trait: WaveTraitDef): EnemyMods {
  const mods = enemyModsOf(affixes);
  mods.armor += trait.armor ?? 0;
  mods.speed += trait.speed ?? 0;
  return mods;
}

/** Share of the tier bonus that applies in a wave: it eases in over the first `rampWaves` waves. */
function ramp(content: Content, wave: number): number {
  return Math.min(1, wave / Math.max(1, content.adventure.rampWaves));
}

export function tierHpMult(content: Content, tier: number, wave: number): number {
  const table = content.adventure.hp;
  const mult = table[Math.min(tier, table.length) - 1] ?? 1;
  return 1 + (mult - 1) * ramp(content, wave);
}

export function tierCountMult(content: Content, tier: number, wave: number): number {
  return 1 + content.adventure.countPerTier * (tier - 1) * ramp(content, wave);
}
