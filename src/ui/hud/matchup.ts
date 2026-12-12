import type { ArmorType } from '@/sim';
import type { EconomyView, MatchupView } from '@/ui/store';

// Words for the attack and armour types (DESIGN.md 3.2, ask A17) on hero cards, Tavern offers, the
// enemy card and the wave plates.

/** "Heavy armour", but "Unarmoured" alone. */
export const armorLabel = (armorType: ArmorType, armorName: string): string => (armorType === 'unarmored' ? armorName : `${armorName} armour`);

const pct = (multiplier: number): string => `${Math.round(Math.abs(multiplier - 1) * 100)}%`;

/** A hero's attack type and matchups, or undefined for a hero the content does not know. */
export const matchupOf = (economy: EconomyView, heroId: string): MatchupView | undefined =>
  economy.matchups.find((m) => m.heroId === heroId);

/** "Light attack": short enough for a card or an offer row. */
export const matchupShort = (m: MatchupView): string => `${m.attackName} attack`;

/** "Light attack: +50% vs Heavy, +20% vs Unarmoured; -40% vs Spirit ...", for a hero's tooltip. */
export function matchupSentence(m: MatchupView): string {
  const strong = m.strong.map((s) => `+${pct(s.multiplier)} vs ${s.name}`);
  const weak = m.weak.map((w) => `-${pct(w.multiplier)} vs ${w.name}`);
  return `${m.attackName} attack: ${[strong.join(', '), weak.join(', ')].filter(Boolean).join('; ')}.`;
}

/** "Kaede and Juno deal it more damage.", for an armour type. */
export function armorSentence(economy: EconomyView, armorType: ArmorType): string {
  const names = economy.matchups.filter((m) => m.strong.some((s) => s.armorType === armorType)).map((m) => m.heroName);
  if (names.length === 0) return 'No hero deals it extra damage.';
  return `${names.join(', ')} deal${names.length === 1 ? 's' : ''} it more damage.`;
}
