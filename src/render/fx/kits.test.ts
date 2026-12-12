import { describe, expect, it } from 'vitest';
import { HEROES } from '../../data/heroes';
import type { Effects } from '../effects';
import { createKits, KIT_IDS } from './kits';

/**
 * Each hero's look is keyed by her id and her talent ids. A renamed hero or talent would quietly fall back
 * to the generic look, so these tests tie the kits to the hero data.
 */
const kits = createKits({} as Effects, { shoot() {} });

describe('hero effect kits', () => {
  it('has a kit for every hero', () => {
    expect([...KIT_IDS].sort()).toEqual(HEROES.map((h) => h.id).sort());
    for (const hero of HEROES) expect(kits.of(hero.id)).not.toBe(kits.of('no-such-hero'));
  });

  it('draws only talents its hero has, and only ones that cast', () => {
    for (const hero of HEROES) {
      const casts = new Set(hero.talents.filter((t) => t.effects.some((e) => e.kind === 'active')).map((t) => t.id));
      for (const id of Object.keys(kits.of(hero.id).spells)) expect(casts, `${hero.id}: ${id}`).toContain(id);
    }
  });

  it('merges a talent look over her defaults', () => {
    const kit = kits.of('brann');
    const look = kits.look(kit, 'brann.earthsplitter');
    expect(look.hit).toBe(kit.spells['brann.earthsplitter']!.hit);
    expect(look.charge).toBe(kit.spell.charge);
    expect(kits.look(kit, 'brann.iron-oath')).toBe(kit.spell);
  });
});
