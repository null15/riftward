import type { ExpeditionDef } from '../sim/types';

/**
 * Expedition destinations (DESIGN.md 3.5, ask A27: "heroes can be sent on adventure to collect but
 * unavailable to defend for whatever long adventure is"). Between waves the player sends a hero through
 * the Portal; she misses `waves` waves and comes back to the bench with gold, XP for her and, on a
 * success, an item. The Portal's attunement (contracts used this run) opens each destination; deeper
 * ones take longer, want a higher level and bring better loot. One hero per destination at a time.
 */
export const EXPEDITIONS: ExpeditionDef[] = [
  {
    id: 'outskirts',
    name: 'Shattered Outskirts',
    text: "Ruins at the rift's edge.",
    tier: 1,
    attunement: 1,
    waves: 1,
    level: 3,
    gold: 40,
    xp: 80,
    item: { common: 60, uncommon: 35, rare: 5 },
    itemLevel: 2,
  },
  {
    id: 'archive',
    name: 'Drowned Archive',
    text: 'Flooded vaults of old lore.',
    tier: 2,
    attunement: 5,
    waves: 2,
    level: 6,
    gold: 100,
    xp: 220,
    item: { uncommon: 50, rare: 42, epic: 8 },
    itemLevel: 4,
  },
  {
    id: 'wastes',
    name: 'Ember Wastes',
    text: 'Ash plains beyond the rift.',
    tier: 3,
    attunement: 10,
    waves: 2,
    level: 9,
    gold: 170,
    xp: 600,
    item: { rare: 55, epic: 40, legendary: 5 },
    itemLevel: 6,
  },
  {
    id: 'heart',
    name: 'Heart of the Rift',
    text: 'Where the rift was born.',
    tier: 4,
    attunement: 16,
    waves: 3,
    level: 12,
    gold: 300,
    xp: 1600,
    item: { epic: 70, legendary: 30 },
    itemLevel: 8,
  },
];
