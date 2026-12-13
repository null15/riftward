import { describe, expect, it } from 'vitest';
import { CONTENT } from '@/data';
import { RUNES } from '@/data/runes';
import { createSim } from '@/sim';
import { NO_PERKS } from '@/sim/perks';
import { capacity, equip, equipBlocker, runePerks, sanitizeRunes, unequip, unequipBlocker, unlocked, usedCapacity, type RuneOwner } from './runes';

const fresh: RuneOwner = { level: 1, prestige: 0, everCleared: 0 };
const veteran: RuneOwner = { level: 30, prestige: 5, everCleared: 10 };
const rune = (id: string) => RUNES.runes.find((r) => r.id === id)!;
/** Owned runes that are not pacts, in data order, adding up to exactly `target` capacity. */
function fill(owner: RuneOwner, target: number): string[] {
  const out: string[] = [];
  let sum = 0;
  for (const r of RUNES.runes) {
    if (r.school === 'rift' || !unlocked(r, owner) || sum + r.cost > target) continue;
    out.push(r.id);
    sum += r.cost;
  }
  expect(sum).toBe(target);
  return out;
}

describe('rune data', () => {
  it('every rune has a unique id, a known school and a non-empty text', () => {
    const ids = RUNES.runes.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const r of RUNES.runes) {
      expect(RUNES.schools.some((s) => s.id === r.school)).toBe(true);
      expect(r.text.length).toBeGreaterThan(0);
    }
  });

  it('only pacts cost nothing or give capacity, and every pact names its price', () => {
    for (const r of RUNES.runes) {
      if (r.cost <= 0) expect(r.school).toBe('rift');
      if (r.school === 'rift') expect(r.drawback).toBeTruthy();
    }
  });

  it('a fresh account owns a few runes and can fill its capacity', () => {
    const owned = RUNES.runes.filter((r) => unlocked(r, fresh));
    expect(owned.length).toBeGreaterThanOrEqual(3);
    expect(owned.reduce((sum, r) => sum + Math.max(0, r.cost), 0)).toBeGreaterThanOrEqual(capacity(RUNES, fresh));
  });

  it('the worst stack of gold drawbacks and Tavern markups still hires a first hero', () => {
    const ids = ['debt-pact', 'smugglers-cache', 'insurance', 'glass-edge', 'quicksilver-pact', 'veteran-recruits', 'muster-roll'];
    for (let seed = 1; seed <= 20; seed++) {
      const sim = createSim(CONTENT, seed, { perks: runePerks(RUNES, ids) });
      expect(sim.state.shop.heroes.some((o) => o !== null && o.price <= sim.state.gold)).toBe(true);
    }
  });

  it('every drawback is a line of its own, and no string uses a middle dot or a bullet', () => {
    for (const r of RUNES.runes) for (const line of [r.name, r.text, r.drawback ?? '']) expect(line).not.toMatch(/[\u00b7\u2022]/);
  });

  it('a veteran owns every rune', () => {
    expect(RUNES.runes.every((r) => unlocked(r, veteran))).toBe(true);
  });
});

describe('capacity', () => {
  it('grows with milestone levels and prestige stars', () => {
    expect(capacity(RUNES, fresh)).toBe(RUNES.capacity.base);
    expect(capacity(RUNES, { ...fresh, level: 3 })).toBe(RUNES.capacity.base + 1);
    expect(capacity(RUNES, { ...fresh, level: 9 })).toBe(RUNES.capacity.base + 3);
    expect(capacity(RUNES, { ...fresh, prestige: 2 })).toBe(RUNES.capacity.base + 2 * RUNES.capacity.perPrestige);
  });

  it('counts a pact that gives capacity as negative use', () => {
    expect(usedCapacity(RUNES, ['war-chest', 'interest'])).toBe(3);
    expect(usedCapacity(RUNES, ['war-chest', 'blood-pact'])).toBe(0);
  });
});

describe('equip and unequip', () => {
  it('equips owned runes while they fit, in the order put on', () => {
    let ids: readonly string[] = [];
    for (const id of ['war-chest', 'haggler', 'stone-ward']) ids = equip(RUNES, fresh, ids, id);
    expect(ids).toEqual(['war-chest', 'haggler', 'stone-ward']);
    expect(equipBlocker(RUNES, fresh, ids, 'drillmaster')).toBe('Needs 1 capacity (0 free).');
    expect(equip(RUNES, fresh, ids, 'drillmaster')).toBe(ids);
  });

  it('refuses a locked rune with how to unlock it, and a rune already on', () => {
    expect(equipBlocker(RUNES, fresh, [], 'interest')).toBe('Reach account level 4.');
    expect(equipBlocker(RUNES, fresh, [], 'pact-broker')).toBe('Clear Adventure 1.');
    expect(equipBlocker(RUNES, fresh, ['war-chest'], 'war-chest')).toBe('Already equipped.');
  });

  it('a pact that gives capacity makes room, and cannot come off while that room is used', () => {
    const owner: RuneOwner = { level: 20, prestige: 0, everCleared: 0 };
    const cap = capacity(RUNES, owner);
    let ids: readonly string[] = ['blood-pact'];
    // Fill the capacity with the pact's extra one: cap + 1 worth of runes.
    for (const id of fill(owner, cap + 1)) ids = equip(RUNES, owner, ids, id);
    expect(usedCapacity(RUNES, ids)).toBe(cap);
    expect(unequipBlocker(RUNES, owner, ids, 'blood-pact')).toBe('Other runes need the capacity it gives.');
    expect(unequip(RUNES, owner, ids, 'blood-pact')).toBe(ids);
    const lighter = unequip(RUNES, owner, ids, 'war-chest');
    expect(lighter).not.toContain('war-chest');
    expect(unequip(RUNES, owner, lighter, 'blood-pact')).not.toContain('blood-pact');
  });
});

describe('a stored set', () => {
  it('drops unknown, repeated and locked ids and what no longer fits, keeping the order', () => {
    expect(sanitizeRunes(RUNES, ['haggler', 'no-such', 'haggler', 'interest', 'war-chest', 'stone-ward', 'drillmaster'], fresh)).toEqual([
      'haggler',
      'war-chest',
      'stone-ward',
    ]);
  });

  it('keeps runes a pact pays for even when the pact was put on last', () => {
    const owner: RuneOwner = { level: 20, prestige: 0, everCleared: 0 };
    const cap = capacity(RUNES, owner);
    const set = fill(owner, cap + 1);
    expect(sanitizeRunes(RUNES, [...set, 'blood-pact'], owner)).toEqual([...set, 'blood-pact']);
  });

  it('is empty for anything but an array', () => {
    expect(sanitizeRunes(RUNES, { 'war-chest': 2 }, fresh)).toEqual([]);
    expect(sanitizeRunes(RUNES, undefined, fresh)).toEqual([]);
  });
});

describe('run perks', () => {
  it('no runes give the run nothing', () => {
    expect(runePerks(RUNES, [])).toEqual({ ...NO_PERKS, heroMods: [] });
  });

  it('adds the numbers of every rune and keeps each hero modifier', () => {
    const perks = runePerks(RUNES, ['war-chest', 'treasury', 'watchtower', 'rift-bargain']);
    expect(perks.startGold).toBe(15 + 35 + 60);
    expect(perks.interest).toBeCloseTo(0.05);
    expect(perks.enemyHp).toBeCloseTo(0.08);
    expect(perks.heroMods).toEqual(rune('watchtower').perks.heroMods);
  });

  it('a pact can take away: lives, XP, a discount', () => {
    const perks = runePerks(RUNES, ['blood-pact', 'hunger-pact', 'glass-edge']);
    expect(perks.startLives).toBe(-6);
    expect(perks.heroXp).toBeCloseTo(-0.2);
    expect(perks.trainDiscount).toBeCloseTo(-0.2);
    expect(perks.heroDiscount).toBeCloseTo(-0.2);
  });
});
