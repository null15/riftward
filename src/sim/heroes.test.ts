import { describe, expect, it } from 'vitest';
import { CONTENT } from '../data';
import { grantXp } from './heroes';
import { createSim, dispatch, drainEvents, type Sim } from './sim';
import { xpToNext } from './stats';
import { grantHero, heroTiles } from './testkit';
import type { HeroState, TalentDef } from './types';

const def = (heroId: string) => CONTENT.heroes.find((h) => h.id === heroId)!;
const talent = (id: string): TalentDef => CONTENT.heroes.flatMap((h) => h.talents).find((t) => t.id === id)!;
const SLOT_LEVELS = CONTENT.balance.talentSlotLevels;

function levelTo(sim: Sim, hero: HeroState, level: number): void {
  while (hero.level < level) grantXp(sim, hero, xpToNext(hero.level, CONTENT.balance));
}

function pickFirst(sim: Sim, hero: HeroState, slot: number): string {
  const talentId = hero.offers[slot]![0]!;
  expect(dispatch(sim, { type: 'pickTalent', heroUid: hero.uid, slot, talentId })).toEqual({ ok: true });
  return talentId;
}

describe('talent slots', () => {
  it('unlock at hero level 1, 4, 7 and 10', () => {
    expect(SLOT_LEVELS).toEqual([1, 4, 7, 10]);
    const sim = createSim(CONTENT, 1);
    const hero = grantHero(sim, 'kaede');
    const open = (): boolean[] => hero.offers.map((o, i) => o !== null || hero.talents[i] !== null);
    expect(open()).toEqual([true, false, false, false]);
    pickFirst(sim, hero, 0);
    levelTo(sim, hero, 3);
    expect(open()).toEqual([true, false, false, false]);
    levelTo(sim, hero, 4);
    expect(open()).toEqual([true, true, false, false]);
    pickFirst(sim, hero, 1);
    levelTo(sim, hero, 8);
    expect(open()).toEqual([true, true, true, false]);
    pickFirst(sim, hero, 2);
    levelTo(sim, hero, 12);
    expect(open()).toEqual([true, true, true, true]);
  });

  it('a new hero gets three different cards from its own regular pool', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const sim = createSim(CONTENT, seed);
      const hero = grantHero(sim, 'lysa');
      const offer = hero.offers[0]!;
      expect(offer).toHaveLength(CONTENT.balance.talentOfferSize);
      expect(new Set(offer).size).toBe(3);
      for (const id of offer) {
        expect(def('lysa').talents.some((t) => t.id === id)).toBe(true);
        expect(talent(id).kind).not.toBe('ultimate');
      }
      expect(hero.offers.slice(1)).toEqual([null, null, null]);
    }
  });

  it('offers vary between runs', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      const sim = createSim(CONTENT, seed);
      seen.add([...grantHero(sim, 'brann').offers[0]!].sort().join('|'));
    }
    expect(seen.size).toBeGreaterThan(8);
  });

  it('the last slot offers ultimates only, and that offer varies too', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const sim = createSim(CONTENT, seed);
      const hero = grantHero(sim, 'juno');
      levelTo(sim, hero, 12);
      const offer = hero.offers[3]!;
      expect(offer).toHaveLength(3);
      for (const id of offer) expect(talent(id).kind).toBe('ultimate');
      seen.add([...offer].sort().join('|'));
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  it('an offer is rolled once and stays until a card is picked', () => {
    const sim = createSim(CONTENT, 5);
    const hero = grantHero(sim, 'orrin');
    const offer = [...hero.offers[0]!];
    dispatch(sim, { type: 'placeHero', heroUid: hero.uid, ...heroTiles(sim)[0]! });
    sim.state.gold += 500;
    for (let i = 0; i < 5; i++) dispatch(sim, { type: 'rerollShop' });
    levelTo(sim, hero, 7);
    dispatch(sim, { type: 'benchHero', heroUid: hero.uid });
    expect(hero.offers[0]).toEqual(offer);
  });
});

describe('pickTalent', () => {
  it('takes a card from the offer, closes the offer and reports it', () => {
    const sim = createSim(CONTENT, 2);
    const hero = grantHero(sim, 'brann');
    const offer = hero.offers[0]!;
    const notOffered = def('brann').talents.find((t) => !offer.includes(t.id))!;
    expect(dispatch(sim, { type: 'pickTalent', heroUid: hero.uid, slot: 0, talentId: notOffered.id })).toEqual({
      ok: false,
      reason: 'that talent is not on offer',
    });
    expect(dispatch(sim, { type: 'pickTalent', heroUid: hero.uid, slot: 1, talentId: offer[0]! }).ok).toBe(false); // locked slot
    expect(dispatch(sim, { type: 'pickTalent', heroUid: 999, slot: 0, talentId: offer[0]! }).ok).toBe(false);

    const picked = offer[1]!;
    expect(dispatch(sim, { type: 'pickTalent', heroUid: hero.uid, slot: 0, talentId: picked })).toEqual({ ok: true });
    expect(hero.talents).toEqual([picked, null, null, null]);
    expect(hero.offers[0]).toBeNull();
    expect(drainEvents(sim)).toEqual([{ type: 'talentPicked', heroUid: hero.uid, slot: 0, talentId: picked }]);
    expect(dispatch(sim, { type: 'pickTalent', heroUid: hero.uid, slot: 0, talentId: offer[0]! }).ok).toBe(false); // already picked
  });

  it('a stat talent changes the hero through deriveHeroStats and survives level-ups', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const sim = createSim(CONTENT, seed);
      const hero = grantHero(sim, 'brann');
      if (!hero.offers[0]!.includes('brann.iron-oath')) continue;
      const before = hero.stats;
      dispatch(sim, { type: 'pickTalent', heroUid: hero.uid, slot: 0, talentId: 'brann.iron-oath' }); // +8 Strength, +10% damage, then more per kill
      expect(hero.stats.str).toBe(before.str + 8);
      expect(hero.stats.damage).toBeCloseTo((before.damage + 8 * CONTENT.balance.attr.damagePerPrimary) * 1.1);
      levelTo(sim, hero, 2);
      expect(hero.stats.str).toBeCloseTo(before.str + 8 + def('brann').growth.str);
      return;
    }
    throw new Error('iron-oath was never offered');
  });

  it('never offers a talent the hero already has, through a whole build', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const sim = createSim(CONTENT, seed);
      for (const heroDef of CONTENT.heroes) {
        const hero = grantHero(sim, heroDef.id);
        levelTo(sim, hero, CONTENT.balance.levelCap);
        // Only one regular offer is open at a time, so two open offers can never share a card.
        expect(hero.offers.slice(0, 3).filter(Boolean)).toHaveLength(1);
        for (let slot = 0; slot < 4; slot++) {
          const offer = hero.offers[slot]!;
          expect(offer).toHaveLength(3);
          for (const id of offer) expect(hero.talents).not.toContain(id);
          pickFirst(sim, hero, slot);
        }
        expect(new Set(hero.talents).size).toBe(4);
        expect(hero.offers).toEqual([null, null, null, null]);
      }
    }
  });

  it('opens the next regular slot when a skipped pick is finally made', () => {
    const sim = createSim(CONTENT, 3);
    const hero = grantHero(sim, 'hilde');
    levelTo(sim, hero, 9); // slots 1 to 3 are unlocked, nothing picked yet
    expect(hero.offers.map((o) => o !== null)).toEqual([true, false, false, false]);
    drainEvents(sim);
    pickFirst(sim, hero, 0);
    expect(hero.offers.map((o) => o !== null)).toEqual([false, true, false, false]);
    expect(drainEvents(sim)).toContainEqual({ type: 'talentOffered', heroUid: hero.uid, slot: 1 });
    pickFirst(sim, hero, 1);
    expect(hero.offers.map((o) => o !== null)).toEqual([false, false, true, false]);
  });
});

describe('levels', () => {
  it('stop at the level cap and report every level', () => {
    const sim = createSim(CONTENT, 3);
    const hero = grantHero(sim, 'kaede');
    drainEvents(sim);
    grantXp(sim, hero, 1e9);
    expect(hero.level).toBe(CONTENT.balance.levelCap);
    expect(hero.xp).toBe(0);
    const ups = drainEvents(sim).filter((e) => e.type === 'levelUp');
    expect(ups).toHaveLength(CONTENT.balance.levelCap - 1);
    expect(ups.at(-1)).toEqual({ type: 'levelUp', heroUid: hero.uid, level: CONTENT.balance.levelCap });
  });
});
