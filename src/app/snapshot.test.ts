import { describe, expect, it } from 'vitest';
import { CONTENT } from '@/data';
import { PROGRESSION } from '@/data/progression';
import { newAccount } from '@/meta/account';
import { createSim, dispatch, runHeadless, type Sim } from '@/sim';
import { buildSnapshot, newViewState } from './snapshot';

/** The HUD view model, built from real content without a browser. */

const account = newAccount(PROGRESSION);
const newSim = (seed = 5): Sim => createSim(CONTENT, seed, { heroPool: account.unlockedHeroes });

function cheapestHeroSlot(sim: Sim): number {
  const offers = sim.state.shop.heroes;
  let best = -1;
  offers.forEach((o, slot) => {
    if (o && (best < 0 || o.price < offers[best]!.price)) best = slot;
  });
  return best;
}

describe('HUD snapshot', () => {
  it('opens a run in the shop with three hero offers, four item offers and three contracts', () => {
    const sim = newSim();
    const snap = buildSnapshot(sim, newViewState(), account);
    expect(snap.top).toMatchObject({ phase: 'prep', wave: 1, totalWaves: 25, tier: 1, gold: CONTENT.balance.startGold, fielded: 0, benched: 0 });
    expect(snap.shop.open).toBe(true);
    expect(snap.shop.heroes).toHaveLength(3);
    expect(snap.shop.items).toHaveLength(4);
    expect(snap.shop.heroes.some((h) => h?.affordable)).toBe(true);
    for (const item of snap.shop.items) expect(item!.lines.length).toBeGreaterThan(0);
    expect(snap.contracts).toMatchObject({ open: true, accepted: 0, max: CONTENT.balance.maxContracts });
    expect(snap.contracts.list).toHaveLength(3);
    expect(snap.hero).toBeNull();
    expect(snap.talentPick).toBeNull();
    expect(snap.result).toBeNull();
    expect(snap.account.tiers).toEqual([1]);
    expect(snap.account.heroes.filter((h) => !h.unlocked).every((h) => h.rule !== null)).toBe(true);
    // The snapshot is plain data: the store compares sections as JSON.
    expect(JSON.parse(JSON.stringify(snap))).toEqual(snap);
  });

  it('offers the first talent as soon as a hero is bought, and shows the hero panel', () => {
    const sim = newSim();
    expect(dispatch(sim, { type: 'buyHero', slot: cheapestHeroSlot(sim) }).ok).toBe(true);
    const hero = sim.state.bench[0]!;
    const view = { ...newViewState(), selectedUid: hero.uid, placingUid: hero.uid };
    const snap = buildSnapshot(sim, view, account);

    expect(snap.roster.heroes).toHaveLength(1);
    expect(snap.roster.heroes[0]).toMatchObject({ uid: hero.uid, onField: false, talentReady: true, level: 1 });
    expect(snap.roster.placingUid).toBe(hero.uid);
    expect(snap.talentPick).toMatchObject({ heroUid: hero.uid, slot: 0, ultimate: false, more: 0 });
    expect(snap.talentPick!.cards).toHaveLength(3);
    for (const card of snap.talentPick!.cards) expect(card.lines.length).toBeGreaterThan(0);

    const panel = snap.hero!;
    expect(panel.onField).toBe(false);
    expect(panel.attributes.map((a) => a.key)).toEqual(['str', 'agi', 'int']);
    expect(panel.stats.map((s) => s.label)).toContain('Damage');
    expect(panel.talents.map((t) => t.state)).toEqual(['offer', 'locked', 'locked', 'locked']);
    expect(panel.talents.map((t) => t.unlockLevel)).toEqual(CONTENT.balance.talentSlotLevels);
    expect(panel.items).toHaveLength(CONTENT.balance.inventorySlots);
    expect(panel.maxMana).toBeGreaterThan(0);

    // "Decide later" hides the cards; asking for them by hand brings them back.
    expect(buildSnapshot(sim, { ...view, talentSnoozed: true }, account).talentPick).toBeNull();
    expect(buildSnapshot(sim, { ...view, talentSnoozed: true, talentFor: { heroUid: hero.uid, slot: 0 } }, account).talentPick).not.toBeNull();

    const card = snap.talentPick!.cards[0]!;
    expect(dispatch(sim, { type: 'pickTalent', heroUid: hero.uid, slot: 0, talentId: card.id }).ok).toBe(true);
    const after = buildSnapshot(sim, view, account);
    expect(after.talentPick).toBeNull();
    expect(after.hero!.talents[0]).toMatchObject({ state: 'picked', name: card.name });
  });

  it('gives the new HUD its map name, open building, waiting talents and an eight-entry hero card', () => {
    const sim = newSim();
    const closed = buildSnapshot(sim, newViewState(), account);
    expect(closed.building).toBeNull();
    expect(closed.top).toMatchObject({ mapName: CONTENT.map.name, talentsWaiting: 0, contractsSigned: 0, contractsMax: CONTENT.balance.maxContracts });
    expect(buildSnapshot(sim, { ...newViewState(), building: 'tavern' }, account).building).toBe('tavern');
    for (const offer of closed.shop.heroes) if (offer) expect(offer.heroId).toBeTruthy();
    for (const item of closed.shop.items) if (item) expect(item.icon).toBeTruthy();

    dispatch(sim, { type: 'buyHero', slot: cheapestHeroSlot(sim) });
    const hero = sim.state.bench[0]!;
    const snap = buildSnapshot(sim, { ...newViewState(), selectedUid: hero.uid }, account);
    expect(snap.top.talentsWaiting).toBe(1);
    expect(snap.roster.heroes[0]!.heroId).toBe(hero.defId);
    const card = snap.hero!.card;
    expect(card.map((c) => c.label)).toEqual(['Damage', 'Strength', 'Speed', 'Agility', 'Range', 'Intellect', 'Critical', 'Mana']);
    // Exactly one attribute, the hero's primary, is marked.
    expect(card.filter((c) => c.hi)).toHaveLength(1);
  });

  it('lists stash items, merges and the equip target', () => {
    const sim = newSim();
    sim.state.gold = 10_000;
    dispatch(sim, { type: 'buyHero', slot: cheapestHeroSlot(sim) });
    const hero = sim.state.bench[0]!;
    // Buy items until three of one rarity are in the stash.
    for (let i = 0; i < 40 && buildSnapshot(sim, newViewState(), account).stash.merges.length === 0; i++) {
      for (let slot = 0; slot < sim.state.shop.items.length; slot++) dispatch(sim, { type: 'buyItem', slot });
      dispatch(sim, { type: 'rerollShop' });
    }
    const snap = buildSnapshot(sim, { ...newViewState(), selectedUid: hero.uid }, account);
    expect(snap.stash.items.length).toBeGreaterThanOrEqual(3);
    expect(snap.stash.equipTo).toMatchObject({ uid: hero.uid, free: true });
    const merge = snap.stash.merges[0]!;
    expect(merge.uids).toHaveLength(CONTENT.balance.mergeCount);
    const count = sim.state.stash.length;
    expect(dispatch(sim, { type: 'mergeItems', itemUids: merge.uids }).ok).toBe(true);
    expect(sim.state.stash.length).toBe(count - 2);

    const item = sim.state.stash[0]!;
    expect(dispatch(sim, { type: 'equipItem', itemUid: item.uid, heroUid: hero.uid }).ok).toBe(true);
    expect(buildSnapshot(sim, { ...newViewState(), selectedUid: hero.uid }, account).hero!.items[0]).toMatchObject({ uid: item.uid });
  });

  it('closes the shop during a wave and counts the enemies still to come', () => {
    const sim = newSim();
    dispatch(sim, { type: 'buyHero', slot: cheapestHeroSlot(sim) });
    const before = buildSnapshot(sim, newViewState(), account);
    expect(before.top.enemiesLeft).toBe(sim.waves[0]!.spawns.length);
    dispatch(sim, { type: 'startWave' });
    const snap = buildSnapshot(sim, newViewState(), account);
    expect(snap.top).toMatchObject({ phase: 'combat', wave: 1 });
    expect(snap.top.enemiesLeft).toBe(sim.waves[0]!.spawns.length);
    expect(snap.shop.open).toBe(false);
    expect(snap.contracts.open).toBe(false);
    expect(snap.menu).toEqual({ open: false, running: true });
  });

  it('still builds after a lost run', () => {
    const sim = newSim();
    const result = runHeadless(sim, { maxSteps: 200_000 });
    expect(result.outcome).toBe('lost');
    const snap = buildSnapshot(sim, newViewState(), account);
    expect(snap.top.phase).toBe('lost');
    expect(snap.menu.running).toBe(false);
    expect(snap.talentPick).toBeNull();
  });

  it('reports Command, Train prices, every bane and the coming wave', () => {
    const sim = newSim();
    const start = buildSnapshot(sim, newViewState(), account).economy;
    const def = CONTENT.balance.command;
    expect(start.command).toEqual({ cap: def.start, used: 0, max: def.max, nextPrice: def.price.base, canBuy: false });
    expect(start.train).toEqual([]);
    expect(start.banes.map((b) => b.heroId)).toEqual(CONTENT.heroes.map((h) => h.id));
    for (const b of start.banes) expect(b.groupName.length).toBeGreaterThan(0);
    expect(start.nextWave).toMatchObject({ wave: 1, kind: 'normal' });
    expect(start.nextWave!.enemies.reduce((n, e) => n + e.count, 0)).toBe(sim.waves[0]!.spawns.length);

    dispatch(sim, { type: 'buyHero', slot: cheapestHeroSlot(sim) });
    const hero = sim.state.bench[0]!;
    sim.state.gold = 1000;
    const hired = buildSnapshot(sim, newViewState(), account).economy;
    expect(hired.command.canBuy).toBe(true);
    expect(hired.train).toEqual([{ heroUid: hero.uid, price: CONTENT.balance.train.base, canTrain: true }]);

    const contract = sim.state.contracts[0]!;
    dispatch(sim, { type: 'setContract', contractId: contract.id, accepted: true });
    const signed = buildSnapshot(sim, newViewState(), account).economy.nextWave!;
    expect(signed.enemies.find((e) => e.enemyId === contract.enemyId)!.fromContracts).toBe(contract.count);

    dispatch(sim, { type: 'startWave' });
    const combat = buildSnapshot(sim, newViewState(), account).economy;
    expect(combat.command.canBuy).toBe(false);
    expect(combat.train[0]!.canTrain).toBe(false);
    expect(JSON.parse(JSON.stringify(combat))).toEqual(combat);
  });
});
