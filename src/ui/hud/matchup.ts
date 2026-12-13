import type { ArmorType, Attribute } from '@/sim';
import type { EconomyView, MatchupView, TipLine, TipRow } from '@/ui/store';
import type { TipContent } from './kit';

// Words for the attack and armour types (DESIGN.md 3.2, ask A17) on hero cards, Tavern offers, the
// enemy card and the wave plates.

/** "Heavy armour", but "Unarmoured" alone. */
export const armorLabel = (armorType: ArmorType, armorName: string): string => (armorType === 'unarmored' ? armorName : `${armorName} armour`);


/** A hero's attack type and matchups, or undefined for a hero the content does not know. */
export const matchupOf = (economy: EconomyView, heroId: string): MatchupView | undefined =>
  economy.matchups.find((m) => m.heroId === heroId);

/** "Light attack": short enough for a card or an offer row. */
export const matchupShort = (m: MatchupView): string => `${m.attackName} attack`;

export const ATTRIBUTE_NAME = { str: 'Strength', agi: 'Agility', int: 'Intelligence' } as const;

/**
 * Her damage against every armour type in two columns under her attack type (ask A52, round 5 mockup
 * `06-tooltips`): each armour with its icon, above 100% green, below red.
 */
export function matchupLines(m: MatchupView, heading = true): TipLine[] {
  const grid: TipRow[] = m.table.map((a) => ({
    icon: `ar-${a.armorType}`,
    label: a.name,
    value: `${Math.round(a.multiplier * 100)}%`,
    tone: a.multiplier > 1.001 ? 'good' : a.multiplier < 0.999 ? 'bad' : undefined,
  }));
  if (grid.length === 0) return [];
  return heading ? [{ section: matchupShort(m) }, { grid }] : [{ grid }];
}

/**
 * A hero's tooltip (ask A52, round 5 mockup `06-tooltips`): her head and level by the name, her main attribute
 * in its colour and then her class under it, what she does, then her damage against each armour type.
 */
export function heroTip(hero: {
  heroId: string;
  name: string;
  level?: number;
  primary: Attribute;
  cls?: string;
  titleClass?: string;
  bane?: MatchupView;
  about: string[];
  aboutHeading?: string | null;
  more?: TipLine[];
}): TipContent {
  const lines: TipLine[] = [];
  if (hero.about.length > 0) {
    if (hero.aboutHeading !== null) lines.push({ section: hero.aboutHeading ?? 'Innate' });
    lines.push(...hero.about);
  }
  if (hero.bane) lines.push(...matchupLines(hero.bane));
  if (hero.more) lines.push(...hero.more);
  return {
    title: hero.name,
    sub: [ATTRIBUTE_NAME[hero.primary], hero.cls].filter(Boolean).join(' · '),
    titleClass: hero.titleClass,
    pic: { hero: hero.heroId, level: hero.level },
    lines,
  };
}

/** "Kaede and Juno deal it more damage.", for an armour type. */
export function armorSentence(economy: EconomyView, armorType: ArmorType): string {
  const names = economy.matchups.filter((m) => m.strong.some((s) => s.armorType === armorType)).map((m) => m.heroName);
  if (names.length === 0) return 'No hero deals it extra damage.';
  return `${names.join(', ')} deal${names.length === 1 ? 's' : ''} it more damage.`;
}
