import { describe, expect, it } from 'vitest';
import { CONTENT } from '../data';
import { PROGRESSION } from '../data/progression';
import { awayAt, drawExpeditions, expeditionAffinity, expeditionBlocker, expeditionChance, hasTrait } from './expeditions';
import { runHeadless } from './headless';
import { createSim, dispatch, drainEvents, step, type Sim } from './sim';
import { fieldHero, grantHero, grantItem, tinyContent } from './testkit';
import type { Content, ExpeditionDef, ItemDef, SimEvent } from './types';

const destination = (over: Partial<ExpeditionDef> = {}): ExpeditionDef => ({
  id: 'near',
  name: 'Near',
  text: '',
  tier: 1,
  attunement: 0,
  waves: 1,
  level: 1,
  gold: 40,
  xp: 150,
  item: { rare: 1 },
  itemLevel: 2,
  ...over,
});

const items: ItemDef[] = [
  { id: 'pebble', name: 'Pebble', rarity: 'common', mods: [] },
  { id: 'gem', name: 'Gem', rarity: 'rare', mods: [] },
];

/**
 * Two heroes ("tester" and "second", 100 damage each) on a lane where each wave is one weak enemy that
 * walks; the fixture's XP is 100 per level and its enemies give none.
 */
function fixture(expeditions: ExpeditionDef[], chance = 1): Content {
  const content = tinyContent({}, { expeditions, items });
  content.heroes.push({ ...content.heroes[0]!, id: 'second', name: 'Second' });
  content.enemies = content.enemies.map((e) => (e.id === 'weak' ? { ...e, speed: 1 } : { ...e, threat: 1000, minWave: 99 }));
  content.balance = { ...content.balance, expedition: { chance: { base: chance, perLevel: 0.1, min: chance, max: chance }, failShare: 0.4 } };
  return content;
}

function finishWave(sim: Sim): SimEvent[] {
  dispatch(sim, { type: 'startWave' });
  const seen: SimEvent[] = drainEvents(sim);
  for (let i = 0; i < 60_000 && sim.state.phase === 'combat'; i++) {
    step(sim);
    seen.push(...drainEvents(sim));
  }
  return seen;
}

describe('sending a hero', () => {
  it('takes her off the field: her cell is free and she does not count against Command', () => {
    const sim = createSim(fixture([destination()]), 1);
    const a = fieldHero(sim, 'tester', 10, 0);
    const b = grantHero(sim, 'second');
    sim.state.command = 1;
    expect(dispatch(sim, { type: 'placeHero', heroUid: b.uid, col: 10, row: 2 }).ok).toBe(false);
    expect(dispatch(sim, { type: 'sendExpedition', heroUid: a.uid, expeditionId: 'near' })).toEqual({ ok: true });
    expect(drainEvents(sim)).toContainEqual({ type: 'expeditionSent', heroUid: a.uid, heroId: 'tester', expeditionId: 'near', returnWave: 2, chance: 1 });
    expect(sim.state.heroes).toEqual([]);
    expect(sim.state.bench.map((h) => h.uid)).toEqual([b.uid]);
    expect(sim.state.expeditions).toEqual([{ expeditionId: 'near', hero: a, sentWave: 1, returnWave: 2 }]);
    expect([a.col, a.row, a.progress, a.waveDamage]).toEqual([-1, -1, 0, 0]);
    expect(awayAt(sim, 'near')?.hero).toBe(a);
    // Her cell and her Command are free for the other hero.
    expect(dispatch(sim, { type: 'placeHero', heroUid: b.uid, col: 10, row: 0 })).toEqual({ ok: true });
    // An away hero takes no orders.
    expect(dispatch(sim, { type: 'trainHero', heroUid: a.uid }).ok).toBe(false);
    expect(dispatch(sim, { type: 'sellHero', heroUid: a.uid }).ok).toBe(false);
  });

  it('may go from the bench', () => {
    const sim = createSim(fixture([destination()]), 1);
    fieldHero(sim, 'tester', 10, 0);
    const b = grantHero(sim, 'second');
    expect(dispatch(sim, { type: 'sendExpedition', heroUid: b.uid, expeditionId: 'near' })).toEqual({ ok: true });
    expect(sim.state.bench).toEqual([]);
    expect(sim.state.heroes).toHaveLength(1);
  });

  it('is refused during a wave, before the attunement opens it, while it is taken, for the last hero home and too late in the run', () => {
    const content = fixture([destination(), destination({ id: 'far', tier: 2, attunement: 3 }), destination({ id: 'long', tier: 3, waves: 3 })]);
    const sim = createSim(content, 1);
    const a = fieldHero(sim, 'tester', 10, 0);
    const b = grantHero(sim, 'second');
    const send = (heroUid: number, expeditionId: string) => dispatch(sim, { type: 'sendExpedition', heroUid, expeditionId });
    expect(send(a.uid, 'nowhere')).toEqual({ ok: false, reason: 'no such destination' });
    expect(send(9999, 'near')).toEqual({ ok: false, reason: 'no such hero at home' });
    expect(send(a.uid, 'far')).toEqual({ ok: false, reason: 'opens at attunement 3' });
    sim.state.attunement = 3;
    expect(expeditionBlocker(sim, content.expeditions[1]!)).toBeNull();
    expect(send(a.uid, 'near').ok).toBe(true);
    expect(send(b.uid, 'near')).toEqual({ ok: false, reason: 'a hero is already there' });
    expect(send(b.uid, 'far')).toEqual({ ok: false, reason: 'keep one hero home' });
    expect(send(a.uid, 'far')).toEqual({ ok: false, reason: 'no such hero at home' });
    // The fixture has 5 waves: sent before wave 3, a 3-wave trip would be back before wave 6.
    sim.state.wave = 2;
    expect(expeditionBlocker(sim, content.expeditions[2]!)).toBe('too late: she would miss the last wave');
    sim.state.wave = 1;
    expect(expeditionBlocker(sim, content.expeditions[2]!)).toBeNull();
    sim.state.wave = 0;
    dispatch(sim, { type: 'placeHero', heroUid: b.uid, col: 10, row: 0 });
    dispatch(sim, { type: 'startWave' });
    expect(expeditionBlocker(sim, content.expeditions[1]!)).toBe('heroes leave between waves');
  });

  it('can be called back before her first wave away starts, not after', () => {
    const sim = createSim(fixture([destination({ waves: 2 })]), 1);
    const a = fieldHero(sim, 'tester', 10, 0);
    fieldHero(sim, 'second', 12, 0);
    dispatch(sim, { type: 'sendExpedition', heroUid: a.uid, expeditionId: 'near' });
    expect(dispatch(sim, { type: 'recallExpedition', heroUid: a.uid })).toEqual({ ok: true });
    expect(sim.state.bench.map((h) => h.uid)).toEqual([a.uid]);
    expect(sim.state.expeditions).toEqual([]);
    dispatch(sim, { type: 'sendExpedition', heroUid: a.uid, expeditionId: 'near' });
    finishWave(sim);
    expect(dispatch(sim, { type: 'recallExpedition', heroUid: a.uid })).toEqual({ ok: false, reason: 'she has already left' });
  });
});

describe('coming back', () => {
  it('after her waves she is on the bench with gold, XP and an item, and keeps her own items', () => {
    const sim = createSim(fixture([destination({ waves: 2 })]), 1);
    const a = fieldHero(sim, 'tester', 10, 0);
    fieldHero(sim, 'second', 12, 0);
    const worn = grantItem(sim, 'pebble');
    dispatch(sim, { type: 'equipItem', itemUid: worn.uid, heroUid: a.uid });
    dispatch(sim, { type: 'sendExpedition', heroUid: a.uid, expeditionId: 'near' });
    drainEvents(sim);
    // Wave 1: she is away and earns nothing.
    finishWave(sim);
    expect(sim.state.expeditions).toHaveLength(1);
    expect(a.level).toBe(1);
    // Wave 2 ends: she is back for the prep phase of wave 3.
    const goldBefore = sim.state.gold;
    const events = finishWave(sim);
    expect(sim.state.expeditions).toEqual([]);
    expect(sim.state.bench.map((h) => h.uid)).toEqual([a.uid]);
    const back = events.find((e) => e.type === 'expeditionReturned')!;
    const gem = sim.state.stash.find((i) => i.defId === 'gem')!;
    expect(back).toEqual({
      type: 'expeditionReturned',
      heroUid: a.uid,
      heroId: 'tester',
      expeditionId: 'near',
      success: true,
      gold: 40,
      xp: 150,
      itemUid: gem.uid,
      itemId: 'gem',
      rarity: 'rare',
    });
    expect(events.findIndex((e) => e.type === 'expeditionReturned')).toBeGreaterThan(events.findIndex((e) => e.type === 'waveEnd'));
    expect(events).toContainEqual({ type: 'itemGained', itemUid: gem.uid, itemId: 'gem', source: 'expedition' });
    expect(sim.state.gold).toBe(goldBefore + 1 + 10 + 40); // a kill, the wave clear, the expedition
    // 150 XP at 100 per level: level 2 with 50 to spare.
    expect([a.level, a.xp]).toEqual([2, 50]);
    expect(a.items[0]).toBe(worn);
    expect(sim.state.stats).toMatchObject({ expeditions: 1, expeditionsFailed: 0 });
    // Back home she is placed like any benched hero.
    expect(dispatch(sim, { type: 'placeHero', heroUid: a.uid, col: 10, row: 0 })).toEqual({ ok: true });
  });

  it('a failed expedition brings part of the gold and XP and no item', () => {
    const sim = createSim(fixture([destination()], 0), 1);
    const a = fieldHero(sim, 'tester', 10, 0);
    fieldHero(sim, 'second', 12, 0);
    dispatch(sim, { type: 'sendExpedition', heroUid: a.uid, expeditionId: 'near' });
    const events = finishWave(sim);
    expect(events).toContainEqual(expect.objectContaining({ type: 'expeditionReturned', success: false, gold: 16, xp: 60, itemUid: null, rarity: null }));
    expect(sim.state.stash).toEqual([]);
    expect(sim.state.stats).toMatchObject({ expeditions: 1, expeditionsFailed: 1 });
  });

  it('the Tavern does not offer a hero who is away', () => {
    const content = fixture([destination({ waves: 3 })]);
    const sim = createSim(content, 1);
    const a = fieldHero(sim, 'tester', 10, 0);
    grantHero(sim, 'second');
    dispatch(sim, { type: 'sendExpedition', heroUid: a.uid, expeditionId: 'near' });
    sim.state.gold = 1000;
    for (let i = 0; i < 20; i++) {
      dispatch(sim, { type: 'rerollShop', kind: 'hero' });
      expect(sim.state.shop.heroes.some((o) => o?.heroId === 'tester')).toBe(false);
    }
  });
});

describe('chance', () => {
  it('follows her level against the recommended level, within the limits', () => {
    const sim = createSim(CONTENT, 1);
    const hero = grantHero(sim, 'kaede'); // neither favoured nor shunned there
    const def = CONTENT.expeditions.find((e) => e.id === 'archive')!; // recommended level 6
    const at = (level: number) => {
      hero.level = level;
      return Math.round(expeditionChance(sim, hero, def) * 100);
    };
    expect([at(1), at(4), at(6), at(7), at(8), at(12)]).toEqual([40, 55, 75, 85, 95, 95]);
  });

  it('the jam pool: two or three destinations for each tier I to IV; a tier shares its attunement, length, level and loot', () => {
    const pool = CONTENT.expeditions;
    expect(pool.length).toBeGreaterThanOrEqual(10);
    expect(new Set(pool.map((e) => e.id)).size).toBe(pool.length);
    const tiers = [1, 2, 3, 4].map((t) => pool.filter((e) => e.tier === t));
    expect(tiers.reduce((n, list) => n + list.length, 0)).toBe(pool.length);
    const loot = (e: (typeof pool)[number]) => [e.attunement, e.waves, e.level, e.gold, e.xp, e.itemLevel, e.item];
    for (const list of tiers) {
      expect(list.length).toBeGreaterThanOrEqual(2);
      expect(list.length).toBeLessThanOrEqual(3);
      for (const e of list) expect(loot(e)).toEqual(loot(list[0]!));
    }
    // The attunement thresholds of ask A27 stay: one per tier.
    expect(tiers.map((list) => list[0]!.attunement)).toEqual([1, 5, 10, 16]);
    for (let i = 1; i < tiers.length; i++) {
      expect(tiers[i]![0]!.level).toBeGreaterThan(tiers[i - 1]![0]!.level);
      expect(tiers[i]![0]!.gold).toBeGreaterThan(tiers[i - 1]![0]!.gold);
    }
    for (const e of pool) expect(e.waves).toBeGreaterThanOrEqual(1);
    for (const e of pool) expect(e.waves).toBeLessThanOrEqual(3);
  });

  it('every destination favours a trait and shuns another, never both in one hero; every hero is favoured somewhere', () => {
    for (const e of CONTENT.expeditions) {
      expect(e.favours).toBeTruthy();
      expect(e.shuns).toBeTruthy();
      expect(CONTENT.heroes.some((h) => hasTrait(h, e.favours))).toBe(true);
      expect(CONTENT.heroes.some((h) => hasTrait(h, e.shuns))).toBe(true);
      for (const h of CONTENT.heroes) expect(hasTrait(h, e.favours) && hasTrait(h, e.shuns)).toBe(false);
    }
    for (const h of CONTENT.heroes) expect(CONTENT.expeditions.some((e) => hasTrait(h, e.favours))).toBe(true);
    // A new account's five heroes find a favourite at every tier I destination.
    const starters = PROGRESSION.starterHeroes.map((id) => CONTENT.heroes.find((h) => h.id === id)!);
    for (const e of CONTENT.expeditions.filter((x) => x.tier === 1)) expect(starters.some((h) => hasTrait(h, e.favours))).toBe(true);
  });
});

describe("the run's destinations (ask A48)", () => {
  const firstOfEachTier = (): Content => ({ ...CONTENT, expeditions: [1, 2, 3, 4].map((t) => CONTENT.expeditions.find((e) => e.tier === t)!) });

  it('draws one of each tier with the run seed, nearest first: the same seed gives the same four, and every destination comes up', () => {
    const sim = createSim(CONTENT, 11);
    expect(sim.expeditions.map((e) => e.tier)).toEqual([1, 2, 3, 4]);
    expect(createSim(CONTENT, 11).expeditions).toEqual(sim.expeditions);
    expect(drawExpeditions(CONTENT, 11)).toEqual(sim.expeditions);
    const seen = new Set<string>();
    for (let seed = 1; seed <= 80; seed++) for (const e of drawExpeditions(CONTENT, seed)) seen.add(e.id);
    expect([...seen].sort()).toEqual(CONTENT.expeditions.map((e) => e.id).sort());
  });

  it('draws from a stream of its own: the same seed and commands give the same waves, shop, contracts and run with or without the draw', () => {
    // A seed whose draw differs from the one-per-tier pool, so the test means something.
    let seed = 1;
    while (drawExpeditions(CONTENT, seed).every((e, i) => e.id === firstOfEachTier().expeditions[i]!.id)) seed++;
    const play = (content: Content) => {
      const sim = createSim(content, seed);
      const start = { waves: JSON.stringify(sim.waves), rng: sim.state.rng, shop: JSON.stringify(sim.state.shop), contracts: JSON.stringify(sim.state.contracts) };
      for (const heroId of ['brann', 'juno', 'lysa', 'kaede']) fieldHero(sim, heroId);
      runHeadless(sim, {
        maxSteps: 120_000,
        stopAfterWave: 4,
        // Sign the easiest contract each wave, so the Portal's thresholds are crossed too.
        onPrep: (s) => {
          const offer = s.state.contracts.find((c) => c.slot === 0 && !c.accepted);
          if (offer) dispatch(s, { type: 'setContract', contractId: offer.id, accepted: true });
        },
      });
      return { ...start, state: JSON.stringify(sim.state), ids: sim.expeditions.map((e) => e.id) };
    };
    const drawn = play(CONTENT);
    const fixed = play(firstOfEachTier());
    expect(drawn.ids).not.toEqual(fixed.ids);
    expect({ ...drawn, ids: [] }).toEqual({ ...fixed, ids: [] });
  });

  it('refuses a destination of the pool that this run did not draw', () => {
    const sim = createSim(CONTENT, 11);
    const other = CONTENT.expeditions.find((e) => !sim.expeditions.includes(e))!;
    const a = fieldHero(sim, 'brann');
    fieldHero(sim, 'juno');
    sim.state.attunement = 99;
    expect(dispatch(sim, { type: 'sendExpedition', heroUid: a.uid, expeditionId: other.id })).toEqual({ ok: false, reason: 'no such destination' });
    expect(dispatch(sim, { type: 'sendExpedition', heroUid: a.uid, expeditionId: sim.expeditions[0]!.id })).toEqual({ ok: true });
  });
});

describe('affinity (ask A48)', () => {
  it('a favoured hero gains 15 points, a shunned one loses 15, inside the limits', () => {
    const sim = createSim(CONTENT, 4);
    const def = CONTENT.expeditions.find((e) => e.id === 'outskirts')!; // favours Strength, shuns Intelligence
    const brann = grantHero(sim, 'brann'); // Strength
    const orrin = grantHero(sim, 'orrin'); // Intelligence
    const juno = grantHero(sim, 'juno'); // Agility
    expect([brann, orrin, juno].map((h) => expeditionAffinity(sim, h, def))).toEqual([1, -1, 0]);
    const at = (level: number) =>
      [brann, orrin, juno].map((h) => {
        h.level = level;
        return Math.round(expeditionChance(sim, h, def) * 100);
      });
    expect(at(def.level)).toEqual([90, 60, 75]);
    expect(at(def.level + 1)).toEqual([95, 70, 85]);
    expect(at(def.level + 4)).toEqual([95, 95, 95]);
    expect(at(1)).toEqual([70, 40, 55]);
  });

  it('an attack type counts too: the best hero to send changes with the destination', () => {
    const sim = createSim(CONTENT, 4);
    const archive = CONTENT.expeditions.find((e) => e.id === 'archive')!; // favours Arcane, shuns Heavy
    const quarry = CONTENT.expeditions.find((e) => e.id === 'iron-quarry')!; // favours Heavy, shuns Arcane
    const brann = grantHero(sim, 'brann'); // Heavy
    const lysa = grantHero(sim, 'lysa'); // Arcane
    brann.level = lysa.level = archive.level;
    expect(expeditionChance(sim, lysa, archive)).toBeGreaterThan(expeditionChance(sim, brann, archive));
    expect(expeditionChance(sim, brann, quarry)).toBeGreaterThan(expeditionChance(sim, lysa, quarry));
  });
});
