import type { LoadoutDef, LoadoutNode } from '@/data/loadout';
import { NO_PERKS, type RunPerks } from '@/sim/perks';

/**
 * The loadout's rules (DESIGN.md section 3.7, "Loadout"): points, which node may take or give back a rank,
 * repair of a stored loadout, and the run perks a loadout gives. Pure functions over a map of ranks by node id.
 */

/** Ranks by node id. A node without an entry has rank 0. */
export type Ranks = Readonly<Record<string, number>>;

const rankOf = (ranks: Ranks, id: string): number => ranks[id] ?? 0;

/** Loadout points an account has, spent or not. */
export function loadoutPoints(def: LoadoutDef, level: number, prestige: number): number {
  return Math.max(0, level - 1) * def.pointsPerLevel + Math.max(0, prestige) * def.pointsPerPrestige;
}

export function spentPoints(ranks: Ranks): number {
  let sum = 0;
  for (const value of Object.values(ranks)) sum += value;
  return sum;
}

/** Points spent in one branch on rows above `row`. */
function spentAbove(def: LoadoutDef, ranks: Ranks, branch: string, row: number): number {
  let sum = 0;
  for (const node of def.nodes) if (node.branch === branch && node.row < row) sum += rankOf(ranks, node.id);
  return sum;
}

/** Points a row needs spent above it in its branch. */
export const rowNeeds = (def: LoadoutDef, row: number): number => def.rowGate * (row - 1);

/** Why a node may not take another rank right now, or null when it may. */
export function addBlocker(def: LoadoutDef, ranks: Ranks, id: string, points: number): string | null {
  const node = def.nodes.find((n) => n.id === id);
  if (!node) return 'Unknown talent.';
  if (rankOf(ranks, id) >= node.maxRank) return 'At its highest rank.';
  if (node.choice && def.nodes.some((n) => n.choice === node.choice && n.id !== id && rankOf(ranks, n.id) > 0)) return 'Only one of this pair.';
  const gate = rowNeeds(def, node.row);
  const above = spentAbove(def, ranks, node.branch, node.row);
  if (above < gate) return `Needs ${gate} points in the rows above (${above} spent).`;
  if (node.requires.length > 0 && !node.requires.some((r) => rankOf(ranks, r) > 0)) {
    const names = node.requires.map((r) => def.nodes.find((n) => n.id === r)?.name ?? r);
    return `Needs a point in ${names.join(' or ')}.`;
  }
  if (spentPoints(ranks) >= points) return 'No points left.';
  return null;
}

/** Every taken node still meets its edge and its row gate. */
function valid(def: LoadoutDef, ranks: Ranks): boolean {
  for (const node of def.nodes) {
    if (rankOf(ranks, node.id) === 0) continue;
    if (spentAbove(def, ranks, node.branch, node.row) < rowNeeds(def, node.row)) return false;
    if (node.requires.length > 0 && !node.requires.some((r) => rankOf(ranks, r) > 0)) return false;
  }
  return true;
}

/** Why a node may not give a rank back right now, or null when it may. */
export function removeBlocker(def: LoadoutDef, ranks: Ranks, id: string): string | null {
  if (rankOf(ranks, id) <= 0) return 'No points in it.';
  const next = { ...ranks, [id]: rankOf(ranks, id) - 1 };
  return valid(def, next) ? null : 'A talent below depends on it.';
}

/** The ranks with one more in `id`, or the same object when that is not allowed. */
export function addRank(def: LoadoutDef, ranks: Ranks, id: string, points: number): Ranks {
  return addBlocker(def, ranks, id, points) === null ? { ...ranks, [id]: rankOf(ranks, id) + 1 } : ranks;
}

/** The ranks with one less in `id`, or the same object when that is not allowed. */
export function removeRank(def: LoadoutDef, ranks: Ranks, id: string): Ranks {
  if (removeBlocker(def, ranks, id) !== null) return ranks;
  const next: Record<string, number> = { ...ranks, [id]: rankOf(ranks, id) - 1 };
  if (next[id] === 0) delete next[id];
  return next;
}

/**
 * Repairs a stored loadout: unknown ids, bad numbers and ranks above a node's maximum go, then the ranks are
 * bought again from the top of each branch while the rules and the points allow, so whatever is kept is legal.
 */
export function sanitizeRanks(def: LoadoutDef, raw: unknown, points: number): Ranks {
  const wanted = new Map<string, number>();
  if (typeof raw === 'object' && raw !== null && !Array.isArray(raw)) {
    for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
      const node = def.nodes.find((n) => n.id === id);
      if (!node || typeof value !== 'number' || !Number.isFinite(value)) continue;
      const rank = Math.min(node.maxRank, Math.floor(value));
      if (rank > 0) wanted.set(id, rank);
    }
  }
  let ranks: Ranks = {};
  const order: LoadoutNode[] = [...def.nodes].sort((a, b) => a.row - b.row);
  // A rank bought in a lower row can open a gate for nothing above it, so one pass from the top keeps every
  // rank that was legal; a second pass picks up nothing new but costs little and guards the order.
  for (let pass = 0; pass < 2; pass++) {
    for (const node of order) {
      while (rankOf(ranks, node.id) < (wanted.get(node.id) ?? 0)) {
        const next = addRank(def, ranks, node.id, points);
        if (next === ranks) break;
        ranks = next;
      }
    }
  }
  return ranks;
}

/** The perks a loadout gives one run. */
export function runPerks(def: LoadoutDef, ranks: Ranks): RunPerks {
  const perks: RunPerks = { ...NO_PERKS, heroMods: [] };
  const numbers = perks as unknown as Record<string, number>;
  for (const node of def.nodes) {
    const rank = rankOf(ranks, node.id);
    if (rank === 0) continue;
    for (const [key, value] of Object.entries(node.perRank)) {
      if (key === 'heroMods') continue;
      numbers[key] = (numbers[key] ?? 0) + (value as number) * rank;
    }
    for (const mod of node.perRank.heroMods ?? []) {
      perks.heroMods.push({ stat: mod.stat, ...(mod.add !== undefined ? { add: mod.add * rank } : {}), ...(mod.mul !== undefined ? { mul: mod.mul * rank } : {}) });
    }
  }
  return perks;
}

/** A node's text at a rank: each number in braces times the rank, rounded to two decimals. */
export function nodeText(node: LoadoutNode, rank: number): string {
  const r = Math.max(1, rank);
  return node.text.replace(/\{([\d.]+)\}/g, (_, n: string) => String(Math.round(Number(n) * r * 100) / 100));
}
