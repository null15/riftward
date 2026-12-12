import { describe, expect, it } from 'vitest';
import { CONTENT } from '../data';
import { oddsAtWave } from './rarity';
import { createSim, dispatch, drainEvents, step } from './sim';
import { grantGold, grantHero, heroTiles } from './testkit';
import type { Content, Rarity, SimEvent } from './types';

const shopDef = CONTENT.balance.shop;
const heroRarity = (id: string): Rarity => CONTENT.heroes.find((h) => h.id === id)!.rarity;
const itemRarity = (id: string): Rarity => CONTENT.items.find((i) => i.id === id)!.rarity;

/** Starts the wave and steps until it is over (nothing defends, so enemies leak). */
function playWave(sim: ReturnType<typeof createSim>): SimEvent[] {
  dispatch(sim, { type: 'startWave' });
  const seen: SimEvent[] = [];
  for (let i = 0; i < 40_000 && sim.state.phase === 'combat'; i++) {
    step(sim);
    seen.push(...drainEvents(sim));
  }
  return seen;
}

describe('first shop', () => {
  it('always offers a hero the starting gold can buy, on any seed and after rerolls', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const sim = createSim(CONTENT, seed);
      const { shop } = sim.state;
      expect(shop.heroes).toHaveLength(shopDef.heroSlots);
      expect(shop.items).toHaveLength(shopDef.itemSlots);
      expect(shop.items.every((o) => o !== null)).toBe(true);
      expect(shop.heroes.some((o) => o !== null && o.price <= sim.state.gold)).toBe(true);
      // Each hero is unique: no two slots offer the same one.
      const ids = shop.heroes.filter((o) => o !== null).map((o) => o.heroId);
      expect(new Set(ids).size).toBe(ids.length);

      // Reroll as often as the shop allows: an affordable hero is still there.
      while (dispatch(sim, { type: 'rerollShop' }).ok) {
        expect(sim.state.shop.heroes.some((o) => o !== null && o.price <= sim.state.gold)).toBe(true);
      }
      const cheapest = Math.min(...sim.state.shop.heroes.filter((o) => o !== null).map((o) => o.price));
      expect(sim.state.gold).toBeGreaterThanOrEqual(cheapest);
    }
  });

  it('keeps a player without a hero from spending the gold for the first hero', () => {
    const sim = createSim(CONTENT, 4);
    const cheapestHero = Math.min(...CONTENT.heroes.map((h) => shopDef.heroPrice[h.rarity]));
    // Buy items until the shop refuses.
    for (let round = 0; round < 20; round++) {
      for (let slot = 0; slot < shopDef.itemSlots; slot++) dispatch(sim, { type: 'buyItem', slot });
      dispatch(sim, { type: 'rerollShop' });
    }
    expect(sim.state.gold).toBeGreaterThanOrEqual(cheapestHero);
    expect(dispatch(sim, { type: 'rerollShop' })).toEqual({ ok: false, reason: 'keep enough gold for your first hero' });
    const slot = sim.state.shop.heroes.findIndex((o) => o !== null && o.price <= sim.state.gold);
    expect(dispatch(sim, { type: 'buyHero', slot })).toEqual({ ok: true });
  });
});

describe('buying', () => {
  it('buyHero pays the price, puts the hero on the bench and never offers it again', () => {
    const sim = createSim(CONTENT, 9);
    const slot = sim.state.shop.heroes.findIndex((o) => o !== null && o.price <= sim.state.gold);
    const offer = sim.state.shop.heroes[slot]!;
    expect(offer.price).toBe(shopDef.heroPrice[heroRarity(offer.heroId)]);
    const goldBefore = sim.state.gold;

    expect(dispatch(sim, { type: 'buyHero', slot })).toEqual({ ok: true });
    expect(sim.state.gold).toBe(goldBefore - offer.price);
    expect(sim.state.shop.heroes[slot]).toBeNull();
    expect(sim.state.bench).toHaveLength(1);
    const hero = sim.state.bench[0]!;
    expect(hero).toMatchObject({ defId: offer.heroId, level: 1, col: -1, row: -1 });
    expect(hero.mana).toBe(hero.stats.maxMana);
    const events = drainEvents(sim);
    expect(events).toContainEqual({ type: 'heroBought', heroUid: hero.uid, heroId: offer.heroId, price: offer.price });
    expect(events).toContainEqual({ type: 'talentOffered', heroUid: hero.uid, slot: 0 });

    expect(dispatch(sim, { type: 'buyHero', slot })).toEqual({ ok: false, reason: 'nothing to buy in that slot' });
    grantGold(sim, 10_000);
    for (let i = 0; i < 60; i++) {
      dispatch(sim, { type: 'rerollShop' });
      expect(sim.state.shop.heroes.some((o) => o?.heroId === offer.heroId)).toBe(false);
    }
  });

  it('refuses a hero the player cannot afford', () => {
    const sim = createSim({ ...CONTENT, balance: { ...CONTENT.balance, startGold: 0 } }, 9);
    const slot = sim.state.shop.heroes.findIndex((o) => o !== null);
    expect(dispatch(sim, { type: 'buyHero', slot })).toEqual({ ok: false, reason: 'not enough gold' });
    expect(sim.state.bench).toHaveLength(0);
  });

  it('buyItem pays the price and puts the item in the stash', () => {
    const sim = createSim(CONTENT, 9);
    grantHero(sim, 'brann');
    const offer = sim.state.shop.items[0]!;
    expect(offer.price).toBe(shopDef.itemPrice[itemRarity(offer.itemId)]);
    const goldBefore = sim.state.gold;
    expect(dispatch(sim, { type: 'buyItem', slot: 0 })).toEqual({ ok: true });
    expect(sim.state.gold).toBe(goldBefore - offer.price);
    expect(sim.state.shop.items[0]).toBeNull();
    expect(sim.state.stash.map((i) => i.defId)).toEqual([offer.itemId]);
    expect(drainEvents(sim)).toEqual([{ type: 'itemGained', itemUid: sim.state.stash[0]!.uid, itemId: offer.itemId, source: 'shop' }]);
    expect(dispatch(sim, { type: 'buyItem', slot: 0 }).ok).toBe(false);
  });

  it('stays open during a wave (owner, 2026-12-12: buy and lock during a run)', () => {
    const sim = createSim(CONTENT, 9);
    grantHero(sim, 'brann');
    sim.state.gold = 1000;
    dispatch(sim, { type: 'startWave' });
    for (const cmd of [
      { type: 'lockOffer', kind: 'item', slot: 0, locked: true },
      { type: 'buyHero', slot: 0 },
      { type: 'buyItem', slot: 1 },
      { type: 'rerollShop' },
      { type: 'buyCommand' },
    ] as const) {
      expect(dispatch(sim, cmd)).toEqual({ ok: true });
    }
  });
});

describe('reroll and lock', () => {
  it('reroll costs more each time and resets in the next prep phase', () => {
    const sim = createSim(CONTENT, 21);
    grantHero(sim, 'brann');
    grantGold(sim, 1000);
    const { base, step: stepCost } = shopDef.reroll;
    let gold = sim.state.gold;
    for (let n = 0; n < 4; n++) {
      expect(sim.state.shop.rerollCost).toBe(base + stepCost * n);
      expect(dispatch(sim, { type: 'rerollShop' })).toEqual({ ok: true });
      gold -= base + stepCost * n;
      expect(sim.state.gold).toBe(gold);
      expect(drainEvents(sim)).toEqual([{ type: 'shopRolled', reroll: true }]);
    }
    expect(sim.state.shop.rerolls).toBe(4);

    const seen = playWave(sim);
    expect(seen).toContainEqual({ type: 'shopRolled', reroll: false });
    expect(sim.state.shop).toMatchObject({ rerolls: 0, rerollCost: base });
  });

  it('the Tavern rerolls only heroes and the Armoury only items, at one shared price', () => {
    const sim = createSim(CONTENT, 21);
    grantHero(sim, 'brann');
    grantGold(sim, 1000);
    const { base, step: stepCost } = shopDef.reroll;
    let items = JSON.stringify(sim.state.shop.items);
    let heroes = JSON.stringify(sim.state.shop.heroes);
    for (let n = 0; n < 6; n++) {
      const kind = n % 2 === 0 ? 'hero' : 'item';
      const gold = sim.state.gold;
      expect(dispatch(sim, { type: 'rerollShop', kind })).toEqual({ ok: true });
      expect(sim.state.gold).toBe(gold - (base + stepCost * n));
      expect(drainEvents(sim)).toEqual([{ type: 'shopRolled', reroll: true, kind }]);
      // The other half of the shop keeps its offers.
      if (kind === 'hero') expect(JSON.stringify(sim.state.shop.items)).toBe(items);
      else expect(JSON.stringify(sim.state.shop.heroes)).toBe(heroes);
      items = JSON.stringify(sim.state.shop.items);
      heroes = JSON.stringify(sim.state.shop.heroes);
    }
  });

  it('a locked offer survives rerolls and the next prep phase until it is unlocked', () => {
    const sim = createSim(CONTENT, 33);
    grantHero(sim, 'brann');
    grantGold(sim, 1000);
    const hero = sim.state.shop.heroes.findIndex((o) => o !== null);
    const lockedHero = sim.state.shop.heroes[hero]!.heroId;
    const lockedItem = sim.state.shop.items[2]!.itemId;
    expect(dispatch(sim, { type: 'lockOffer', kind: 'hero', slot: hero, locked: true })).toEqual({ ok: true });
    expect(dispatch(sim, { type: 'lockOffer', kind: 'item', slot: 2, locked: true })).toEqual({ ok: true });

    const otherItems = new Set<string>();
    for (let i = 0; i < 12; i++) {
      dispatch(sim, { type: 'rerollShop' });
      expect(sim.state.shop.heroes[hero]).toMatchObject({ heroId: lockedHero, locked: true });
      expect(sim.state.shop.items[2]).toMatchObject({ itemId: lockedItem, locked: true });
      // The same hero is never offered in a second slot.
      expect(sim.state.shop.heroes.filter((o) => o?.heroId === lockedHero)).toHaveLength(1);
      otherItems.add(sim.state.shop.items[0]!.itemId);
    }
    expect(otherItems.size).toBeGreaterThan(1); // unlocked slots do change

    playWave(sim);
    expect(sim.state.phase).toBe('prep');
    expect(sim.state.shop.heroes[hero]).toMatchObject({ heroId: lockedHero, locked: true });
    expect(sim.state.shop.items[2]).toMatchObject({ itemId: lockedItem, locked: true });

    expect(dispatch(sim, { type: 'lockOffer', kind: 'item', slot: 2, locked: false })).toEqual({ ok: true });
    expect(sim.state.shop.items[2]!.locked).toBe(false);
    sim.state.shop.items[1] = null;
    expect(dispatch(sim, { type: 'lockOffer', kind: 'item', slot: 1, locked: true }).ok).toBe(false);
  });
});

describe('selling a hero', () => {
  it('pays back part of the price, returns its items and frees the hero for the shop', () => {
    const sim = createSim(CONTENT, 12);
    const slot = sim.state.shop.heroes.findIndex((o) => o !== null && o.price <= sim.state.gold);
    const offer = sim.state.shop.heroes[slot]!;
    dispatch(sim, { type: 'buyHero', slot });
    const hero = sim.state.bench[0]!;
    grantGold(sim, 500);
    dispatch(sim, { type: 'buyItem', slot: 0 });
    const item = sim.state.stash[0]!;
    dispatch(sim, { type: 'equipItem', itemUid: item.uid, heroUid: hero.uid });
    dispatch(sim, { type: 'placeHero', heroUid: hero.uid, ...heroTiles(sim)[0]! });
    drainEvents(sim);

    const goldBefore = sim.state.gold;
    const refund = Math.floor(offer.price * shopDef.sellRefund);
    expect(refund).toBeGreaterThan(0);
    expect(refund).toBeLessThan(offer.price);
    expect(dispatch(sim, { type: 'sellHero', heroUid: hero.uid })).toEqual({ ok: true });
    expect(sim.state.gold).toBe(goldBefore + refund);
    expect(sim.state.heroes).toHaveLength(0);
    expect(sim.state.bench).toHaveLength(0);
    expect(sim.state.stash).toEqual([item]);
    expect(drainEvents(sim)).toEqual([{ type: 'heroSold', heroUid: hero.uid, heroId: offer.heroId, gold: refund }]);
    expect(dispatch(sim, { type: 'sellHero', heroUid: hero.uid }).ok).toBe(false);

    // The sold hero can come back through the shop.
    let seenAgain = false;
    for (let i = 0; i < 80 && !seenAgain; i++) {
      dispatch(sim, { type: 'rerollShop' });
      grantGold(sim, 100);
      seenAgain = sim.state.shop.heroes.some((o) => o?.heroId === offer.heroId);
    }
    expect(seenAgain).toBe(true);
  });
});

describe('shop odds and the hero pool', () => {
  it('rarity odds improve with the wave number', () => {
    for (const odds of [shopDef.heroOdds, shopDef.itemOdds]) {
      const early = oddsAtWave(odds, 1, 25);
      const mid = oddsAtWave(odds, 13, 25);
      const late = oddsAtWave(odds, 25, 25);
      expect(early).toEqual(odds.first);
      expect(late).toEqual(odds.last);
      const share = (w: Record<Rarity, number>, r: Rarity) => w[r] / (w.common + w.uncommon + w.rare + w.epic + w.legendary);
      expect(share(mid, 'common')).toBeLessThan(share(early, 'common'));
      expect(share(late, 'common')).toBeLessThan(share(mid, 'common'));
      expect(share(late, 'epic') + share(late, 'legendary')).toBeGreaterThan(share(early, 'epic') + share(early, 'legendary'));
    }
  });

  it('late shops really hold better items than early shops', () => {
    const rank: Record<Rarity, number> = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 };
    const average = (wave: number): number => {
      let sum = 0;
      let n = 0;
      for (let seed = 1; seed <= 40; seed++) {
        const sim = createSim(CONTENT, seed);
        sim.state.wave = wave - 1; // the shop reads the wave it prepares for
        grantHero(sim, 'brann');
        grantGold(sim, 100_000);
        for (let i = 0; i < 5; i++) {
          dispatch(sim, { type: 'rerollShop' });
          for (const o of sim.state.shop.items) {
            sum += rank[itemRarity(o!.itemId)];
            n += 1;
          }
        }
      }
      return sum / n;
    };
    expect(average(25)).toBeGreaterThan(average(1) + 1);
  });

  it('offers only heroes from the run pool', () => {
    const pool = ['brann', 'juno'];
    const sim = createSim(CONTENT, 5, { heroPool: pool });
    expect(sim.state.heroPool).toEqual(pool);
    grantGold(sim, 10_000);
    for (let i = 0; i < 30; i++) {
      for (const o of sim.state.shop.heroes) if (o) expect(pool).toContain(o.heroId);
      dispatch(sim, { type: 'rerollShop' });
    }
    // Buy both: the shop has no hero left to offer.
    for (let i = 0; i < 30 && sim.state.bench.length < 2; i++) {
      for (let slot = 0; slot < shopDef.heroSlots; slot++) dispatch(sim, { type: 'buyHero', slot });
      dispatch(sim, { type: 'rerollShop' });
    }
    expect(sim.state.bench.map((h) => h.defId).sort()).toEqual(pool);
    dispatch(sim, { type: 'rerollShop' });
    expect(sim.state.shop.heroes).toEqual([null, null, null]);
  });

  it('survives content without items', () => {
    const bare: Content = { ...CONTENT, items: [] };
    const sim = createSim(bare, 5);
    expect(sim.state.shop.items).toEqual([null, null, null, null]);
  });
});
