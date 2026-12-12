import type { BaneView, EconomyView } from '@/ui/store';

const pct = (share: number): string => `${Math.round(share * 100)}%`;

/** A hero's bane, or undefined for a hero the content does not know. */
export const baneOf = (economy: EconomyView, heroId: string): BaneView | undefined => economy.banes.find((b) => b.heroId === heroId);

/** "+30% vs Constructs": short enough for a card or an offer row. */
export const baneShort = (bane: BaneView): string => `+${pct(bane.bonus)} vs ${bane.groupName}`;

/** "Deals 30% more damage to Constructs.", for a hero's tooltip. */
export const baneSentence = (bane: BaneView): string => `Deals ${pct(bane.bonus)} more damage to ${bane.groupName}.`;

/** "Brann and Aurel deal 30% more damage to them.", for an enemy group. */
export function groupSentence(economy: EconomyView, group: string): string {
  const banes = economy.banes.filter((b) => b.group === group);
  if (banes.length === 0) return 'No hero deals them extra damage.';
  const names = banes.map((b) => b.heroName).join(' and ');
  return `${names} deal${banes.length === 1 ? 's' : ''} ${pct(banes[0]!.bonus)} more damage to them.`;
}
