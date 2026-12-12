import { describe, expect, it } from 'vitest';
import { CONTENT } from '../data';
import { trainPrice } from './economy';
import { runHeadless } from './headless';
import { grantXp } from './heroes';
import { NO_PERKS, discounted, type RunPerks } from './perks';
import { createSim, dispatch, drainEvents, step, type Sim } from './sim';
import { fieldHero, grantGold, grantHero, spawnEnemy, startEmptyWave } from './testkit';
import type { SimEvent } from './types';

/** The runes' perks in the sim (DESIGN.md 3.7, "Runes"): each one where it happens, and none without runes. */

const perks = (over: Partial<RunPerks>): RunPerks => ({ ...NO_PERKS, ...over });

function play(sim: Sim, waves: number) {
  for (const heroId of ['brann', 'juno', 'lysa', 'kaede']) fieldHero(sim, heroId);
  return runHeadless(sim, { maxSteps: 80_000, stopAfterWave: waves });
}

function stepUntil(sim: Sim, done: (e: SimEvent) => boolean, maxSteps = 2_000): SimEvent {
  for (let i = 0; i < maxSteps; i++) {
    step(sim);
    const hit = drainEvents(sim).find(done);
    if (hit) return hit;
  }
  throw new Error('stepUntil: no such event');
}

describe('rune perks in the sim', () => {
  it('no runes play exactly as before, and the same seed and runes give the same run', () => {
    const plain = createSim(CONTENT, 9);
    const none = createSim(CONTENT, 9, { perks: NO_PERKS });
    play(plain, 3);
    play(none, 3);
    expect(JSON.stringify(none.state)).toBe(JSON.stringify(plain.state));

    const full = perks({ startGold: 30, startItems: 1, interest: 0.08, interestCap: 20, heroXp: 0.15, freeLeaks: 1, mendEvery: 5 });
    const a = createSim(CONTENT, 9, { perks: full });
    const b = createSim(CONTENT, 9, { perks: full });
    play(a, 3);
    play(b, 3);
    expect(JSON.stringify(a.state)).toBe(JSON.stringify(b.state));
    expect(JSON.stringify(a.state)).not.toBe(JSON.stringify(plain.state));
  });

  it('starts the run with more gold, Command, lives and a Common item', () => {
    const sim = createSim(CONTENT, 4, { perks: perks({ startGold: 30, startCommand: 1, startLives: 6, startItems: 1 }) });
    const s = sim.state;
    expect(s.gold).toBe(CONTENT.balance.startGold + 30);
    expect(s.command).toBe(CONTENT.balance.command.start + 1);
    expect(s.baseHp).toBe(CONTENT.balance.baseHp + 6);
    expect(s.stash).toHaveLength(1);
    expect(sim.itemDefs.get(s.stash[0]!.defId)!.rarity).toBe('common');
    expect(drainEvents(sim)).toEqual([]);
  });

  it('takes the discounts off Tavern, Armoury and Train prices', () => {
    const shop = CONTENT.balance.shop;
    const sim = createSim(CONTENT, 4, { perks: perks({ heroDiscount: 0.1, itemDiscount: 0.1, trainDiscount: 0.2 }) });
    for (const offer of sim.state.shop.heroes) {
      if (offer) expect(offer.price).toBe(discounted(shop.heroPrice[sim.heroDefs.get(offer.heroId)!.rarity], 0.1));
    }
    for (const offer of sim.state.shop.items) {
      if (offer) expect(offer.price).toBe(discounted(shop.itemPrice[sim.itemDefs.get(offer.itemId)!.rarity], 0.1));
    }
    const hero = grantHero(sim, 'kaede');
    const full = CONTENT.balance.train.base;
    expect(trainPrice(sim, hero)).toBe(discounted(full, 0.2));
  });

  it('makes the first reroll of each prep phase free', () => {
    const sim = createSim(CONTENT, 4, { perks: perks({ freeRerolls: 1 }) });
    const gold = sim.state.gold;
    expect(sim.state.shop.rerollCost).toBe(0);
    expect(dispatch(sim, { type: 'rerollShop' }).ok).toBe(true);
    expect(sim.state.gold).toBe(gold);
    expect(sim.state.shop.rerollCost).toBe(CONTENT.balance.shop.reroll.base);
  });

  it('gives heroes more XP and the runes\' stat modifiers', () => {
    const plain = createSim(CONTENT, 4);
    const sim = createSim(CONTENT, 4, { perks: perks({ heroXp: 0.1, heroMods: [{ stat: 'damage', mul: 0.06 }] }) });
    const a = grantHero(plain, 'kaede');
    const b = grantHero(sim, 'kaede');
    grantXp(plain, a, 1);
    grantXp(sim, b, 1);
    expect(b.xp).toBeCloseTo(a.xp * 1.1);
    const placed = fieldHero(sim, 'juno');
    const reference = fieldHero(plain, 'juno');
    expect(placed.stats.damage).toBeCloseTo(reference.stats.damage * 1.06);
  });

  it('lets the first leaks of a run through for free, never a boss', () => {
    const sim = createSim(CONTENT, 4, { perks: perks({ freeLeaks: 1 }) });
    fieldHero(sim, 'kaede');
    startEmptyWave(sim);
    const lives = sim.state.baseHp;
    const end = sim.map.length - 0.01;
    spawnEnemy(sim, 'rift-slime', end);
    spawnEnemy(sim, 'rift-slime', end - 3);
    expect(stepUntil(sim, (e) => e.type === 'leak')).toMatchObject({ hpLost: 0, baseHp: lives });
    const second = stepUntil(sim, (e) => e.type === 'leak');
    expect(second).toMatchObject({ hpLost: CONTENT.enemies.find((e) => e.id === 'rift-slime')!.leak });

    const boss = createSim(CONTENT, 4, { perks: perks({ freeLeaks: 1 }) });
    startEmptyWave(boss);
    spawnEnemy(boss, 'rift-tyrant', boss.map.length - 0.01);
    expect(stepUntil(boss, (e) => e.type === 'leak')).toMatchObject({ hpLost: CONTENT.enemies.find((e) => e.id === 'rift-tyrant')!.leak });
  });

  it('pays interest on kept gold and mends a life after every fifth wave', () => {
    const sim = createSim(CONTENT, 4, { perks: perks({ interest: 0.08, interestCap: 20, mendEvery: 5 }) });
    fieldHero(sim, 'kaede');
    startEmptyWave(sim);
    sim.state.gold = 100;
    sim.state.baseHp -= 3;
    sim.state.stats.wavesCleared = 4;
    const clear = CONTENT.balance.waveClearGold;
    const end = stepUntil(sim, (e) => e.type === 'waveEnd');
    expect(end).toMatchObject({ gold: Math.round(clear.base + clear.perWave * 1) + 8 });
    expect(sim.state.gold).toBe(100 + Math.round(clear.base + clear.perWave) + 8);
    expect(sim.state.baseHp).toBe(CONTENT.balance.baseHp - 2);
  });

  it('raises contract gold and XP rewards', () => {
    const plain = createSim(CONTENT, 4);
    const sim = createSim(CONTENT, 4, { perks: perks({ contractReward: 0.5 }) });
    const pairs = plain.state.contracts.map((c, i) => [c.reward, sim.state.contracts[i]!.reward] as const);
    expect(pairs.length).toBeGreaterThan(0);
    for (const [a, b] of pairs) {
      if (a.kind === 'item' || b.kind === 'item') continue;
      expect(b.amount).toBe(Math.round(a.amount * 1.5));
    }
  });

  it('pays more gold for each kill', () => {
    const killGold = (bounty: number): number => {
      const sim = createSim(CONTENT, 4, { perks: perks({ bounty }) });
      fieldHero(sim, 'kaede');
      startEmptyWave(sim);
      spawnEnemy(sim, 'construct', 2, 1);
      spawnEnemy(sim, 'construct', 2.2, 1);
      let gold = 0;
      for (let i = 0; i < 2; i++) gold += (stepUntil(sim, (e) => e.type === 'kill') as Extract<SimEvent, { type: 'kill' }>).gold;
      return gold;
    };
    expect(killGold(1)).toBe(killGold(0) * 2);
  });

  it('spawns enemies with more HP', () => {
    const firstHp = (enemyHp: number): number => {
      const sim = createSim(CONTENT, 4, { perks: perks({ enemyHp }) });
      dispatch(sim, { type: 'startWave' });
      for (let i = 0; i < 2_000 && sim.state.enemies.length === 0; i++) step(sim);
      return sim.state.enemies[0]!.maxHp;
    };
    expect(firstHp(0.1)).toBeCloseTo(firstHp(0) * 1.1);
  });

  it('a pact takes away, but never below one life, no gold or one Command', () => {
    const sim = createSim(CONTENT, 4, { perks: perks({ startLives: -500, startGold: -500, startCommand: -5, heroDiscount: -0.2, trainDiscount: -0.2 }) });
    expect(sim.state.baseHp).toBe(1);
    expect(sim.state.gold).toBe(0);
    expect(sim.state.command).toBe(1);
    const shop = CONTENT.balance.shop;
    for (const offer of sim.state.shop.heroes) {
      if (offer) expect(offer.price).toBe(Math.round(shop.heroPrice[sim.heroDefs.get(offer.heroId)!.rarity] * 1.2));
    }
    expect(trainPrice(sim, grantHero(sim, 'kaede'))).toBe(Math.round(CONTENT.balance.train.base * 1.2));
  });

  it('finishes heroes sooner with a faster Builder', () => {
    const finishSteps = (speed: number): number => {
      const sim = createSim(CONTENT, 4, { perks: perks({ builderSpeed: speed }) });
      grantGold(sim, 500);
      const hero = grantHero(sim, 'kaede');
      const cell = { col: 3, row: 2 };
      expect(dispatch(sim, { type: 'placeHero', heroUid: hero.uid, col: cell.col, row: cell.row }).ok).toBe(true);
      for (let i = 1; i < 5_000; i++) {
        step(sim);
        if (hero.progress >= 1) return i;
      }
      throw new Error('never finished');
    };
    expect(finishSteps(0.3)).toBeLessThan(finishSteps(0) * 0.85);
  });
});
