import type { Attribute, BalanceDef, HeroDef, HeroStats, StatKey, StatModifier } from './types';

/**
 * The only place hero stats are computed. Level growth, attribute effects and
 * every modifier (items, talents, auras, buffs) all pass through here.
 *
 * Attribute effects (DESIGN.md section 3.2):
 * - The primary attribute adds attack damage.
 * - Strength adds stun and knockback power.
 * - Agility adds attack speed and crit chance.
 * - Intelligence adds ability power, maximum mana and mana regeneration.
 */
export function deriveHeroStats(
  def: HeroDef,
  level: number,
  balance: BalanceDef,
  mods: readonly StatModifier[] = [],
): HeroStats {
  const add: Partial<Record<StatKey, number>> = {};
  const mul: Partial<Record<StatKey, number>> = {};
  for (const m of mods) {
    if (m.add) add[m.stat] = (add[m.stat] ?? 0) + m.add;
    if (m.mul) mul[m.stat] = (mul[m.stat] ?? 0) + m.mul;
  }
  const apply = (stat: StatKey, base: number): number => (base + (add[stat] ?? 0)) * Math.max(0, 1 + (mul[stat] ?? 0));
  const attribute = (a: Attribute): number => apply(a, def.baseAttributes[a] + def.growth[a] * (level - 1));

  const str = attribute('str');
  const agi = attribute('agi');
  const int = attribute('int');
  const primary = def.primary === 'str' ? str : def.primary === 'agi' ? agi : int;
  const k = balance.attr;

  return {
    str,
    agi,
    int,
    damage: apply('damage', def.attack.baseDamage + primary * k.damagePerPrimary),
    attackSpeed: Math.max(0.1, apply('attackSpeed', def.attack.baseSpeed * (1 + agi * k.attackSpeedPerAgi))),
    range: apply('range', def.attack.range),
    critChance: Math.min(balance.critCap, Math.max(0, apply('critChance', balance.baseCrit + agi * k.critPerAgi))),
    critMultiplier: apply('critMultiplier', balance.critMultiplier),
    abilityPower: apply('abilityPower', int * k.abilityPowerPerInt),
    stunPower: apply('stunPower', 1 + str * k.stunPowerPerStr),
    maxMana: apply('maxMana', balance.mana.base + int * k.manaPerInt),
    manaRegen: apply('manaRegen', balance.mana.regenBase + int * k.manaRegenPerInt),
  };
}

/** XP needed to go from `level` to `level + 1`. */
export function xpToNext(level: number, balance: BalanceDef): number {
  return Math.round(balance.xpBase * Math.pow(balance.xpGrowth, level - 1));
}
