import { describe, expect, it } from 'vitest';
import { CONTENT } from '../data';
import { awayAt, expeditionBlocker, expeditionChance } from './expeditions';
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
    const content = fixture([destination(), destination({ id: 'far', attunement: 3 }), destination({ id: 'long', waves: 3 })]);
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
    const hero = grantHero(sim, 'kaede');
    const def = CONTENT.expeditions[1]!; // recommended level 6
    const at = (level: number) => {
      hero.level = level;
      return Math.round(expeditionChance(sim, hero, def) * 100);
    };
    expect([at(1), at(4), at(6), at(7), at(8), at(12)]).toEqual([40, 55, 75, 85, 95, 95]);
  });

  it('the jam content: four destinations, nearer ones first, each opened by attunement', () => {
    const list = CONTENT.expeditions;
    expect(list).toHaveLength(4);
    for (let i = 1; i < list.length; i++) {
      expect(list[i]!.attunement).toBeGreaterThan(list[i - 1]!.attunement);
      expect(list[i]!.level).toBeGreaterThan(list[i - 1]!.level);
      expect(list[i]!.gold).toBeGreaterThan(list[i - 1]!.gold);
    }
    for (const e of list) expect(e.waves).toBeGreaterThanOrEqual(1);
    for (const e of list) expect(e.waves).toBeLessThanOrEqual(3);
    expect(list[0]!.attunement).toBeLessThanOrEqual(1);
  });
});
