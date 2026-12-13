import type { ExpeditionDef } from '../sim/types';

/**
 * Expedition destinations (DESIGN.md 3.5, ask A27: "heroes can be sent on adventure to collect but
 * unavailable to defend for whatever long adventure is"). Between waves the player sends a hero through
 * the Portal; she misses `waves` waves and comes back to the bench with gold, XP for her and, on a
 * success, an item. The Portal's attunement (contracts used this run) opens each destination; deeper
 * ones take longer, want a higher level and bring better loot. One hero per destination at a time.
 *
 * Ask A48 ("expeditions are randomized each run that u start and so their best hero may vary"): the pool
 * holds three destinations per tier, and each run draws one of each tier with the run seed. A tier's
 * destinations share its attunement, length, level and loot; they differ in the hero they favour (a
 * main attribute or an attack type: a clear bonus to her chance) and the one they shun (a penalty), so
 * the best hero to send changes from run to run. No hero is both favoured and shunned by one destination.
 */

const TIER_1 = { tier: 1, attunement: 1, waves: 1, level: 3, gold: 40, xp: 80, item: { common: 65, uncommon: 32, rare: 3 }, itemLevel: 2 } as const;
const TIER_2 = { tier: 2, attunement: 5, waves: 2, level: 6, gold: 100, xp: 220, item: { uncommon: 55, rare: 40, epic: 5 }, itemLevel: 4 } as const;
const TIER_3 = { tier: 3, attunement: 10, waves: 2, level: 9, gold: 170, xp: 600, item: { uncommon: 25, rare: 55, epic: 19, legendary: 1 }, itemLevel: 6 } as const;
const TIER_4 = { tier: 4, attunement: 16, waves: 3, level: 12, gold: 300, xp: 1600, item: { rare: 35, epic: 60, legendary: 5 }, itemLevel: 8 } as const;

export const EXPEDITIONS: ExpeditionDef[] = [
  // Tier I: each main attribute is favoured once.
  { id: 'outskirts', name: 'Shattered Outskirts', text: "Ruins at the rift's edge.", ...TIER_1, item: { ...TIER_1.item }, favours: { attribute: 'str' }, shuns: { attribute: 'int' } },
  { id: 'thornwood', name: 'Thornwood', text: 'A briar maze that hides old caches.', ...TIER_1, item: { ...TIER_1.item }, favours: { attribute: 'agi' }, shuns: { attack: 'heavy' } },
  { id: 'mirror-lake', name: 'Mirror Lake', text: "Still water that shows the rift's dreams.", ...TIER_1, item: { ...TIER_1.item }, favours: { attribute: 'int' }, shuns: { attribute: 'str' } },
  // Tier II.
  { id: 'archive', name: 'Drowned Archive', text: 'Flooded vaults of old lore.', ...TIER_2, item: { ...TIER_2.item }, favours: { attack: 'arcane' }, shuns: { attack: 'heavy' } },
  { id: 'iron-quarry', name: 'Iron Quarry', text: 'Collapsed mines full of rift ore.', ...TIER_2, item: { ...TIER_2.item }, favours: { attack: 'heavy' }, shuns: { attack: 'arcane' } },
  { id: 'skyreach', name: 'Skyreach Cliffs', text: 'Rift wings nest on the high crags.', ...TIER_2, item: { ...TIER_2.item }, favours: { attack: 'piercing' }, shuns: { attack: 'heavy' } },
  // Tier III.
  { id: 'wastes', name: 'Ember Wastes', text: 'Ash plains beyond the rift.', ...TIER_3, item: { ...TIER_3.item }, favours: { attribute: 'str' }, shuns: { attribute: 'agi' } },
  { id: 'shard-dunes', name: 'Shard Dunes', text: 'Dunes of rift glass that cut the slow.', ...TIER_3, item: { ...TIER_3.item }, favours: { attribute: 'agi' }, shuns: { attribute: 'str' } },
  { id: 'fallen-star', name: 'Fallen Star', text: 'A crater where a star struck the rift.', ...TIER_3, item: { ...TIER_3.item }, favours: { attack: 'celestial' }, shuns: { attack: 'arcane' } },
  // Tier IV.
  { id: 'heart', name: 'Heart of the Rift', text: 'Where the rift was born.', ...TIER_4, item: { ...TIER_4.item }, favours: { attribute: 'int' }, shuns: { attack: 'light' } },
  { id: 'hollow-throne', name: 'Hollow Throne', text: 'The empty court of the first rift lord.', ...TIER_4, item: { ...TIER_4.item }, favours: { attack: 'light' }, shuns: { attack: 'celestial' } },
  { id: 'maw', name: 'Maw of Echoes', text: 'A pit that answers every sound.', ...TIER_4, item: { ...TIER_4.item }, favours: { attack: 'celestial' }, shuns: { attack: 'piercing' } },
];
