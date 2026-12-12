import type { ArmorType, Attribute } from '@/sim';
import type { EconomyView, MatchupView, TipLine } from '@/ui/store';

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

export const ATTRIBUTE_NAME = { str: 'Strength', agi: 'Agility', int: 'Intelligence' } as const;

/** Her damage against each armour type as coloured chips under a heading, best first (ask A52). */
export function matchupLines(m: MatchupView): TipLine[] {
  const chips = [
    ...m.strong.map((s) => ({ text: `+${pct(s.multiplier)} ${s.name}`, tone: 'good' as const })),
    ...m.weak.map((w) => ({ text: `-${pct(w.multiplier)} ${w.name}`, tone: 'bad' as const })),
  ];
  return chips.length > 0 ? [{ section: 'Damage vs armour' }, { chips }] : [];
}

/**
 * A hero's tooltip lines in sections (ask A52): main attribute first, then class and attack type, then what
 * she does, then her damage against each armour type. `cls` is left out where the title already names it.
 */
export function heroTipLines(hero: { primary: Attribute; cls?: string; bane?: MatchupView; about: string[]; aboutHeading?: string | null }): TipLine[] {
  const lines: TipLine[] = [{ label: 'Main attribute', value: ATTRIBUTE_NAME[hero.primary], tone: hero.primary }];
  if (hero.cls) lines.push({ label: 'Class', value: hero.cls });
  if (hero.bane) lines.push({ label: 'Attack', value: hero.bane.attackName, cls: `atk-${hero.bane.attackType}` });
  if (hero.about.length > 0) {
    if (hero.aboutHeading !== null) lines.push({ section: hero.aboutHeading ?? 'Innate' });
    lines.push(...hero.about);
  }
  if (hero.bane) lines.push(...matchupLines(hero.bane));
  return lines;
}

/** "Kaede and Juno deal it more damage.", for an armour type. */
export function armorSentence(economy: EconomyView, armorType: ArmorType): string {
  const names = economy.matchups.filter((m) => m.strong.some((s) => s.armorType === armorType)).map((m) => m.heroName);
  if (names.length === 0) return 'No hero deals it extra damage.';
  return `${names.join(', ')} deal${names.length === 1 ? 's' : ''} it more damage.`;
}
