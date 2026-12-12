import type { ArmorType, AttackType, Content } from './types';

/**
 * Attack and armour types (DESIGN.md 3.2). Every hero has one attack type,
 * every enemy one armour type, and the content's damage table multiplies a
 * hero's damage after flat armor by the entry of the pair. It applies to every
 * source the hero owns: attacks, procs, abilities and burns.
 */

export const ATTACK_TYPES: readonly AttackType[] = ['light', 'heavy', 'piercing', 'arcane', 'celestial'];
export const ARMOR_TYPES: readonly ArmorType[] = ['unarmored', 'light', 'heavy', 'spirit', 'flying', 'fortified'];

/** Damage multiplier of one attack type against one armour type. */
export function damageMultiplier(content: Content, attack: AttackType, armor: ArmorType): number {
  return content.balance.damageTable[attack][armor];
}

/** The armour types an attack type deals more damage to, strongest first. */
export function strongAgainst(content: Content, attack: AttackType): ArmorType[] {
  const row = content.balance.damageTable[attack];
  return ARMOR_TYPES.filter((a) => row[a] > 1).sort((a, b) => row[b] - row[a]);
}

/** The armour types that resist an attack type, most resistant first. */
export function weakAgainst(content: Content, attack: AttackType): ArmorType[] {
  const row = content.balance.damageTable[attack];
  return ARMOR_TYPES.filter((a) => row[a] < 1).sort((a, b) => row[a] - row[b]);
}

/** The attack types that deal more damage to an armour type, best first. */
export function attacksStrongAgainst(content: Content, armor: ArmorType): AttackType[] {
  const table = content.balance.damageTable;
  return ATTACK_TYPES.filter((t) => table[t][armor] > 1).sort((a, b) => table[b][armor] - table[a][armor]);
}

/** The attack types an armour type resists, most resisted first. */
export function attacksResistedBy(content: Content, armor: ArmorType): AttackType[] {
  const table = content.balance.damageTable;
  return ATTACK_TYPES.filter((t) => table[t][armor] < 1).sort((a, b) => table[a][armor] - table[b][armor]);
}
