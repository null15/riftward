import type { ItemDef } from '../sim/types';
import { TARGET, add, aura, buffSelf, burn, chain, circle, damage, knockback, mana, mark, nova, on, pct, shred, slow, stun } from './fx';

/**
 * Item roster. Common and Uncommon items are plain stats. Rare and better items
 * carry exactly one passive, written in the effect vocabulary of sim/types.ts.
 * Prices come from the rarity (balance.ts). Three items of one rarity merge
 * into one random item of the next rarity.
 */
export const ITEMS: ItemDef[] = [
  // ---------- common ----------
  { id: 'iron-band', name: 'Iron Band', rarity: 'common', mods: [add('str', 6)] },
  { id: 'swift-anklet', name: 'Swift Anklet', rarity: 'common', mods: [add('agi', 6)] },
  { id: 'sage-charm', name: 'Sage Charm', rarity: 'common', mods: [add('int', 6)] },
  { id: 'whetstone', name: 'Whetstone', rarity: 'common', mods: [add('damage', 8)] },
  { id: 'hunting-gloves', name: 'Hunting Gloves', rarity: 'common', mods: [pct('attackSpeed', 0.1)] },
  { id: 'spyglass', name: 'Spyglass', rarity: 'common', mods: [add('range', 0.4)] },
  { id: 'mana-vial', name: 'Mana Vial', rarity: 'common', mods: [add('maxMana', 25), add('manaRegen', 0.8)] },

  // ---------- uncommon ----------
  { id: 'ogre-gauntlets', name: 'Ogre Gauntlets', rarity: 'uncommon', mods: [add('str', 12), pct('stunPower', 0.1)] },
  { id: 'windrunner-boots', name: 'Windrunner Boots', rarity: 'uncommon', mods: [add('agi', 10), pct('attackSpeed', 0.08)] },
  { id: 'star-codex', name: 'Star Codex', rarity: 'uncommon', mods: [add('int', 12), pct('abilityPower', 0.1)] },
  { id: 'serrated-blade', name: 'Serrated Blade', rarity: 'uncommon', mods: [add('damage', 14), add('critChance', 0.05)] },
  { id: 'farsight-lens', name: 'Farsight Lens', rarity: 'uncommon', mods: [add('range', 0.7), pct('damage', 0.06)] },
  { id: 'focus-crystal', name: 'Focus Crystal', rarity: 'uncommon', mods: [add('maxMana', 40), add('manaRegen', 1.5), add('abilityPower', 8)] },

  // ---------- rare ----------
  {
    id: 'stormcoil',
    name: 'Stormcoil',
    rarity: 'rare',
    mods: [pct('attackSpeed', 0.15)],
    passive: on('hit', [damage(chain(2, 2, 1, true), { flat: 15, ad: 0.2, ap: 0.3 })], { chance: 0.25 }),
  },
  {
    id: 'frostbrand',
    name: 'Frostbrand',
    rarity: 'rare',
    mods: [add('damage', 18)],
    passive: on('hit', [slow(TARGET, 0.2, 2)]),
  },
  {
    id: 'ember-heart',
    name: 'Ember Heart',
    rarity: 'rare',
    mods: [add('int', 14)],
    passive: on('hit', [burn(TARGET, { flat: 4, ap: 0.25 }, 3)]),
  },
  {
    id: 'breaker-maul',
    name: 'Breaker Maul',
    rarity: 'rare',
    mods: [add('str', 16)],
    passive: on('hit', [damage(TARGET, { ad: 0.6 }), stun(TARGET, 0.8)], { every: 5 }),
  },
  {
    id: 'hunters-sigil',
    name: "Hunter's Sigil",
    rarity: 'rare',
    mods: [add('critChance', 0.1)],
    passive: on('crit', [mark(TARGET, 0.12, 4)]),
  },

  // ---------- epic ----------
  {
    id: 'riftblade',
    name: 'Riftblade',
    rarity: 'epic',
    mods: [add('damage', 30), pct('attackSpeed', 0.15)],
    passive: on('hit', [shred(TARGET, 5, 4)]),
  },
  {
    id: 'staff-of-nine-suns',
    name: 'Staff of Nine Suns',
    rarity: 'epic',
    mods: [add('int', 25), pct('abilityPower', 0.25)],
    passive: on('cast', [mana(12)]),
  },
  {
    id: 'titans-girdle',
    name: "Titan's Girdle",
    rarity: 'epic',
    mods: [add('str', 28), pct('stunPower', 0.2)],
    passive: on('hit', [knockback(TARGET, 1)], { chance: 0.15 }),
  },
  {
    id: 'phantom-cloak',
    name: 'Phantom Cloak',
    rarity: 'epic',
    mods: [add('agi', 24), add('critChance', 0.12)],
    passive: on('kill', [buffSelf(5, [pct('attackSpeed', 0.1)], 5)]),
  },
  {
    id: 'war-drum',
    name: 'War Drum',
    rarity: 'epic',
    mods: [add('str', 10), add('agi', 10), add('int', 10)],
    passive: aura(2.5, pct('attackSpeed', 0.1)),
  },

  // ---------- legendary ----------
  {
    id: 'worldsplitter',
    name: 'Worldsplitter',
    rarity: 'legendary',
    mods: [add('damage', 50), add('critMultiplier', 0.5)],
    passive: on('crit', [damage(circle(1.4, true), { ad: 0.6 })]),
  },
  {
    id: 'heart-of-the-rift',
    name: 'Heart of the Rift',
    rarity: 'legendary',
    mods: [add('int', 40), add('maxMana', 80), add('manaRegen', 3)],
    passive: on('cast', [damage(nova(2.5), { ap: 1 })]),
  },
  {
    id: 'crown-of-the-crossroads',
    name: 'Crown of the Crossroads',
    rarity: 'legendary',
    mods: [add('str', 15), add('agi', 15), add('int', 15)],
    passive: aura(3, pct('damage', 0.12), pct('abilityPower', 0.12)),
  },
];
