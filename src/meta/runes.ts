import type { RuneDef, RunesDef } from '@/data/runes';
import { NO_PERKS, type RunPerks } from '@/sim/perks';

/**
 * The runes' rules (DESIGN.md section 3.7, "Runes"): which runes an account owns, its capacity, which rune may
 * be equipped or taken off, repair of a stored set, and the run perks a set gives. Pure functions; a set is the
 * list of equipped rune ids in the order they were put on.
 */

/** What the rules need to know about the account. */
export interface RuneOwner {
  level: number;
  prestige: number;
  /** Highest Adventure ever won, prestige or not. */
  everCleared: number;
}

const byId = (def: RunesDef, id: string): RuneDef | undefined => def.runes.find((r) => r.id === id);

/** The account's capacity: the base, one for each milestone level reached, and some for each prestige star. */
export function capacity(def: RunesDef, owner: RuneOwner): number {
  return def.capacity.base + def.capacity.levels.filter((l) => owner.level >= l).length + owner.prestige * def.capacity.perPrestige;
}

export function unlocked(rune: RuneDef, owner: RuneOwner): boolean {
  const u = rune.unlock;
  switch (u.kind) {
    case 'start':
      return true;
    case 'level':
      return owner.level >= u.level;
    case 'clear':
      return owner.everCleared >= u.tier;
    case 'prestige':
      return owner.prestige >= u.stars;
  }
}

/** How a rune is unlocked, for a locked rune's tooltip. */
export function unlockText(rune: RuneDef): string {
  const u = rune.unlock;
  switch (u.kind) {
    case 'start':
      return 'Owned from the start.';
    case 'level':
      return `Reach account level ${u.level}.`;
    case 'clear':
      return `Clear Adventure ${u.tier}.`;
    case 'prestige':
      return `Earn prestige star ${u.stars}.`;
  }
}

/** Capacity a set takes; a pact with a negative cost gives some back. */
export function usedCapacity(def: RunesDef, ids: readonly string[]): number {
  let sum = 0;
  for (const id of ids) sum += byId(def, id)?.cost ?? 0;
  return sum;
}

/** Why a rune may not be equipped now, or null when it may. */
export function equipBlocker(def: RunesDef, owner: RuneOwner, ids: readonly string[], id: string): string | null {
  const rune = byId(def, id);
  if (!rune) return 'Unknown rune.';
  if (ids.includes(id)) return 'Already equipped.';
  if (!unlocked(rune, owner)) return unlockText(rune);
  const free = capacity(def, owner) - usedCapacity(def, ids);
  if (rune.cost > free) return `Needs ${rune.cost} capacity (${Math.max(0, free)} free).`;
  return null;
}

/** Why a rune may not be taken off now, or null when it may: a pact's capacity may be holding other runes. */
export function unequipBlocker(def: RunesDef, owner: RuneOwner, ids: readonly string[], id: string): string | null {
  if (!ids.includes(id)) return 'Not equipped.';
  const rest = ids.filter((r) => r !== id);
  if (usedCapacity(def, rest) > capacity(def, owner)) return 'Other runes need the capacity it gives.';
  return null;
}

/** The set with the rune put on, or the same array when that is not allowed. */
export function equip(def: RunesDef, owner: RuneOwner, ids: readonly string[], id: string): readonly string[] {
  return equipBlocker(def, owner, ids, id) === null ? [...ids, id] : ids;
}

/** The set with the rune taken off, or the same array when that is not allowed. */
export function unequip(def: RunesDef, owner: RuneOwner, ids: readonly string[], id: string): readonly string[] {
  return unequipBlocker(def, owner, ids, id) === null ? ids.filter((r) => r !== id) : ids;
}

/**
 * Repairs a stored set: unknown, locked and repeated ids go, then the runes are put on again while they fit,
 * the pacts that give capacity first, so whatever is kept is legal.
 */
export function sanitizeRunes(def: RunesDef, raw: unknown, owner: RuneOwner): string[] {
  if (!Array.isArray(raw)) return [];
  const wanted = raw.filter((id, i): id is string => typeof id === 'string' && raw.indexOf(id) === i);
  const order = [...wanted.filter((id) => (byId(def, id)?.cost ?? 0) < 0), ...wanted.filter((id) => (byId(def, id)?.cost ?? 0) >= 0)];
  let ids: readonly string[] = [];
  for (const id of order) ids = equip(def, owner, ids, id);
  // Keep the player's order for the ones that stayed.
  return wanted.filter((id) => ids.includes(id));
}

/** The perks a set gives one run. No runes give `NO_PERKS`'s values. */
export function runePerks(def: RunesDef, ids: readonly string[]): RunPerks {
  const perks: RunPerks = { ...NO_PERKS, heroMods: [] };
  const numbers = perks as unknown as Record<string, number>;
  for (const id of ids) {
    const rune = byId(def, id);
    if (!rune) continue;
    for (const [key, value] of Object.entries(rune.perks)) {
      if (key === 'heroMods') continue;
      numbers[key] = (numbers[key] ?? 0) + (value as number);
    }
    for (const mod of rune.perks.heroMods ?? []) perks.heroMods.push({ ...mod });
  }
  return perks;
}
