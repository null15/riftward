import { describe, expect, it } from 'vitest';
import { RARITIES, buildWaves, createSim, deriveHeroStats, spawnHp } from '../sim';
import type { Action, Attribute, Effect, Rarity } from '../sim/types';
import { CONTENT } from './index';

/** Walks all content data and checks the rules the simulation and the design rely on. */

const { heroes, items, enemies, contracts, balance, waves, adventure } = CONTENT;
const unique = (ids: string[]): boolean => new Set(ids).size === ids.length;

function actionsOf(effect: Effect): Action[] {
  return effect.kind === 'trigger' || effect.kind === 'active' ? effect.actions : [];
}

function checkEffect(effect: Effect, where: string): void {
  if (effect.kind === 'stat' || effect.kind === 'aura') expect(effect.mods.length, where).toBeGreaterThan(0);
  if (effect.kind === 'aura') expect(effect.radius, where).toBeGreaterThan(0);
  if (effect.kind === 'trigger') {
    expect(effect.actions.length, where).toBeGreaterThan(0);
    if (effect.chance !== undefined) {
      expect(effect.chance, where).toBeGreaterThan(0);
      expect(effect.chance, where).toBeLessThanOrEqual(1);
    }
    if (effect.every !== undefined) expect(effect.every, where).toBeGreaterThanOrEqual(2);
  }
  if (effect.kind === 'active') {
    expect(effect.actions.length, where).toBeGreaterThan(0);
    expect(effect.cooldown, where).toBeGreaterThan(0);
    expect(effect.mana, where).toBeGreaterThan(0);
    // A cast without an enemy target can only use areas that need none.
    if (effect.target === 'self') {
      for (const a of effect.actions) if ('area' in a) expect(['nova', 'all'], where).toContain(a.area.shape);
    }
  }
  for (const a of actionsOf(effect)) {
    if (a.do === 'status' && a.status !== 'shred') {
      expect(a.value, where).toBeGreaterThan(0);
      expect(a.value, where).toBeLessThan(1);
    }
    if ('seconds' in a) expect(a.seconds, where).toBeGreaterThan(0);
    if (a.do === 'damage' || a.do === 'burn') {
      expect((a.amount.flat ?? 0) + (a.amount.ad ?? 0) + (a.amount.ap ?? 0), where).toBeGreaterThan(0);
    }
  }
}

describe('heroes', () => {
  it('eight unique heroes, at least two per primary attribute', () => {
    expect(heroes).toHaveLength(8);
    expect(unique(heroes.map((h) => h.id))).toBe(true);
    expect(unique(heroes.map((h) => h.name))).toBe(true);
    for (const attribute of ['str', 'agi', 'int'] as Attribute[]) {
      expect(heroes.filter((h) => h.primary === attribute).length, attribute).toBeGreaterThanOrEqual(2);
    }
    for (const id of ['brann', 'kaede', 'lysa', 'juno']) expect(heroes.some((h) => h.id === id), id).toBe(true);
  });

  it('every hero has a class, a rarity, stats, growth and its own attack style', () => {
    for (const h of heroes) {
      expect(h.title.length, h.id).toBeGreaterThan(0);
      expect(h.blurb.length, h.id).toBeGreaterThan(0);
      expect(RARITIES, h.id).toContain(h.rarity);
      expect(h.baseAttributes[h.primary], h.id).toBe(Math.max(h.baseAttributes.str, h.baseAttributes.agi, h.baseAttributes.int));
      expect(h.growth[h.primary], h.id).toBe(Math.max(h.growth.str, h.growth.agi, h.growth.int));
      expect(h.attack.baseDamage, h.id).toBeGreaterThan(0);
      expect(h.attack.baseSpeed, h.id).toBeGreaterThan(0);
      expect(h.attack.range, h.id).toBeGreaterThan(0);
      h.innate.forEach((e, i) => checkEffect(e, `${h.id} innate ${i}`));
    }
    // No two heroes share the same attack numbers and style.
    expect(unique(heroes.map((h) => JSON.stringify([h.attack, h.innate])))).toBe(true);
    // Every rarity that the shop can roll for a first hero exists at or below the starting gold.
    expect(heroes.some((h) => balance.shop.heroPrice[h.rarity] <= balance.startGold)).toBe(true);
  });

  it('every pool has at least 6 regular talents and 4 ultimates, so offers vary', () => {
    for (const h of heroes) {
      expect(h.talents.filter((t) => t.kind !== 'ultimate').length, h.id).toBeGreaterThanOrEqual(6);
      expect(h.talents.filter((t) => t.kind === 'ultimate').length, h.id).toBeGreaterThanOrEqual(4);
      // Both passives and actives are on offer.
      expect(h.talents.some((t) => t.kind === 'passive'), h.id).toBe(true);
      expect(h.talents.some((t) => t.kind === 'active'), h.id).toBe(true);
    }
  });

  it('talent ids are unique and prefixed with the hero id; kinds match their effects', () => {
    const all = heroes.flatMap((h) => h.talents);
    expect(unique(all.map((t) => t.id))).toBe(true);
    for (const h of heroes) {
      expect(unique(h.talents.map((t) => t.name)), h.id).toBe(true);
      for (const t of h.talents) {
        expect(t.id.startsWith(`${h.id}.`), t.id).toBe(true);
        expect(t.effects.length, t.id).toBeGreaterThan(0);
        const actives = t.effects.filter((e) => e.kind === 'active').length;
        if (t.kind === 'active') expect(actives, t.id).toBe(1);
        if (t.kind === 'passive') expect(actives, t.id).toBe(0);
        expect(actives, t.id).toBeLessThanOrEqual(1);
        t.effects.forEach((e, i) => checkEffect(e, `${t.id} effect ${i}`));
      }
    }
  });

  it('a hero can pay for every active at the level its slot unlocks, without items', () => {
    const ultimateLevel = balance.talentSlotLevels.at(-1)!;
    for (const h of heroes) {
      for (const t of h.talents) {
        const level = t.kind === 'ultimate' ? ultimateLevel : 1;
        const { maxMana } = deriveHeroStats(h, level, balance);
        for (const e of t.effects) if (e.kind === 'active') expect(e.mana, t.id).toBeLessThanOrEqual(maxMana);
      }
    }
  });
});

describe('items', () => {
  it('about 24 items across all five rarities', () => {
    expect(items.length).toBeGreaterThanOrEqual(22);
    expect(items.length).toBeLessThanOrEqual(30);
    expect(unique(items.map((i) => i.id))).toBe(true);
    expect(unique(items.map((i) => i.name))).toBe(true);
    // Every rarity has items: each is a shop tier and a merge target.
    for (const r of RARITIES) expect(items.filter((i) => i.rarity === r).length, r).toBeGreaterThanOrEqual(3);
  });

  it('Rare and better items carry exactly one passive, lower rarities none', () => {
    const withPassive: Rarity[] = ['rare', 'epic', 'legendary'];
    for (const item of items) {
      expect(item.mods.length, item.id).toBeGreaterThan(0);
      if (withPassive.includes(item.rarity)) {
        expect(item.passive, item.id).toBeDefined();
        checkEffect(item.passive!, item.id);
      } else {
        expect(item.passive, item.id).toBeUndefined();
      }
    }
  });

  it('cover attributes, damage, attack speed, range, crit, ability power and mana', () => {
    const stats = new Set(items.flatMap((i) => i.mods.map((m) => m.stat)));
    for (const stat of ['str', 'agi', 'int', 'damage', 'attackSpeed', 'range', 'critChance', 'abilityPower', 'maxMana', 'manaRegen'] as const) {
      expect(stats.has(stat), stat).toBe(true);
    }
  });

  it('Command starts at one hero and has a price, never falling, for every step to the maximum', () => {
    // Owner, 2026-12-12: Command "start should be 1/1".
    expect(balance.command.start).toBe(1);
    expect(balance.command.prices).toHaveLength(balance.command.max - balance.command.start);
    balance.command.prices.forEach((price, n) => expect(price).toBeGreaterThanOrEqual(balance.command.prices[n - 1] ?? 1));
  });

  it('prices rise with rarity', () => {
    for (const table of [balance.shop.itemPrice, balance.shop.heroPrice]) {
      for (let i = 1; i < RARITIES.length; i++) expect(table[RARITIES[i]!]).toBeGreaterThan(table[RARITIES[i - 1]!]);
    }
    expect(balance.shop.sellRefund).toBeGreaterThan(0);
    expect(balance.shop.sellRefund).toBeLessThan(1);
  });
});

describe('enemies, waves and contracts', () => {
  it('scheduled enemies exist and drops name rarities that have items', () => {
    expect(unique(enemies.map((e) => e.id))).toBe(true);
    const kindOf = (id: string) => enemies.find((e) => e.id === id)?.kind;
    expect(kindOf(waves.eliteId)).toBe('elite');
    expect(kindOf(waves.bossId)).toBe('boss');
    expect(kindOf(waves.finalBossId)).toBe('boss');
    expect(enemies.some((e) => e.kind === 'regular' && e.minWave <= 1)).toBe(true);
    for (const e of enemies) {
      for (const r of Object.keys(e.drop ?? {}) as Rarity[]) expect(items.some((i) => i.rarity === r), `${e.id} ${r}`).toBe(true);
    }
  });

  it('contracts resolve, and wave 1 can already offer three without an elite', () => {
    expect(unique(contracts.map((c) => c.id))).toBe(true);
    for (const c of contracts) {
      if (c.enemyId !== 'regular') expect(enemies.some((e) => e.id === c.enemyId), c.id).toBe(true);
      expect(c.weight, c.id).toBeGreaterThan(0);
      expect(c.size.base + c.size.perWave * c.minWave, c.id).toBeGreaterThan(0);
      if (c.reward.kind === 'item') expect(items.some((i) => i.rarity === (c.reward as { rarity: Rarity }).rarity), c.id).toBe(true);
    }
    const first = contracts.filter((c) => c.minWave <= 1);
    expect(first.length).toBeGreaterThanOrEqual(balance.contractOffers);
    for (const c of first) expect(c.enemyId, c.id).toBe('regular');
    // All three reward kinds exist.
    expect(new Set(contracts.map((c) => c.reward.kind))).toEqual(new Set(['gold', 'item', 'xp']));
    expect(balance.maxContracts).toBe(2);
    expect(balance.contractOffers).toBe(3);
  });

  it('affixes are unique and each changes something', () => {
    expect(adventure.affixes.length).toBeGreaterThanOrEqual(4);
    expect(unique(adventure.affixes.map((a) => a.id))).toBe(true);
    for (const a of adventure.affixes) {
      expect(a.description.length, a.id).toBeGreaterThan(0);
      expect(a.armor ?? a.speed ?? a.regen ?? a.tenacity ?? a.enrage, a.id).toBeDefined();
    }
  });

  // A hit is one basic attack with no crit and no talent proc: damage minus armor.
  const hits = (hp: number, armor: number, damage: number) => Math.ceil(hp / Math.max(balance.minDamage, damage - armor));

  it('wave 1 has no one-shots: a level-1 hero with no items needs three hits or more on every wave-1 regular, on every tier', () => {
    for (let tier = 1; tier <= adventure.maxTier; tier++) {
      const wave1 = buildWaves(CONTENT, 1, tier)[0]!;
      for (const e of enemies.filter((x) => x.kind === 'regular' && x.minWave <= 1)) {
        for (const h of heroes) {
          const damage = deriveHeroStats(h, 1, balance).damage;
          expect(hits(spawnHp(e, wave1), e.armor, damage), `${h.id} on ${e.id}, tier ${tier}`).toBeGreaterThanOrEqual(3);
        }
      }
    }
  });

  it('mobs outgrow levels: from wave 10 even a level-capped hero with no items needs more hits than on wave 1', () => {
    const run = buildWaves(CONTENT, 1, 1);
    const slime = enemies.find((e) => e.kind === 'regular' && e.minWave <= 1)!;
    for (const h of heroes) {
      const first = hits(spawnHp(slime, run[0]!), slime.armor, deriveHeroStats(h, 1, balance).damage);
      const capped = deriveHeroStats(h, balance.levelCap, balance).damage;
      let last = first;
      for (const n of [10, 15, 20, 25]) {
        const now = hits(spawnHp(slime, run[n - 1]!), slime.armor, capped);
        expect(now, `${h.id} wave ${n}`).toBeGreaterThan(last);
        last = now;
      }
    }
  });

  it('the whole content set starts a run on every tier', () => {
    for (let tier = 1; tier <= adventure.maxTier; tier++) expect(() => createSim(CONTENT, 1, { tier })).not.toThrow();
  });
});
