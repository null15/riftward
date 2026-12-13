import { describe, expect, it } from 'vitest';
import { CONTENT } from '../data';
import { commandPrice, dropChance, movePrice, trainPrice } from './economy';
import { expeditionChance } from './expeditions';
import { runHeadless } from './headless';
import { grantXp } from './heroes';
import { NO_PERKS, boosted, discounted, type RunPerks } from './perks';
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

  it('a pact takes away, but never below one life, the gold of the cheapest hero or one Command', () => {
    const sim = createSim(CONTENT, 4, { perks: perks({ startLives: -500, startGold: -500, startCommand: -5, heroDiscount: -0.2, trainDiscount: -0.2 }) });
    expect(sim.state.baseHp).toBe(1);
    // A Common hero (50 gold) with the 20% markup: the run can still hire its first hero.
    expect(sim.state.gold).toBe(discounted(CONTENT.balance.shop.heroPrice.common, -0.2));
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

describe('the perk kinds of ask A34 (cards with a price)', () => {
  it('raises or lowers the gold of a cleared wave, interest apart', () => {
    const waveGold = (share: number): number => {
      const sim = createSim(CONTENT, 4, { perks: perks({ waveGold: share }) });
      fieldHero(sim, 'kaede');
      startEmptyWave(sim);
      const end = stepUntil(sim, (e) => e.type === 'waveEnd') as Extract<SimEvent, { type: 'waveEnd' }>;
      return end.gold;
    };
    const clear = CONTENT.balance.waveClearGold;
    const base = Math.round(clear.base + clear.perWave);
    expect(waveGold(0)).toBe(base);
    expect(waveGold(0.5)).toBe(boosted(base, 0.5));
    expect(waveGold(-0.25)).toBe(boosted(base, -0.25));
  });

  it('takes a share off Command, rerolls and moves, or adds one', () => {
    const command = CONTENT.balance.command;
    const sim = createSim(CONTENT, 4, { perks: perks({ commandDiscount: 0.4, rerollDiscount: 0.4, moveDiscount: -0.5 }) });
    grantGold(sim, 500);
    grantHero(sim, 'juno');
    expect(commandPrice(sim)).toBe(discounted(command.prices[0]!, 0.4));
    const gold = sim.state.gold;
    expect(dispatch(sim, { type: 'buyCommand' }).ok).toBe(true);
    expect(sim.state.gold).toBe(gold - discounted(command.prices[0]!, 0.4));
    expect(commandPrice(sim)).toBe(discounted(command.prices[1]!, 0.4));
    const reroll = CONTENT.balance.shop.reroll;
    expect(sim.state.shop.rerollCost).toBe(discounted(reroll.base, 0.4));
    expect(dispatch(sim, { type: 'rerollShop' }).ok).toBe(true);
    expect(sim.state.shop.rerollCost).toBe(discounted(reroll.base + reroll.step, 0.4));
    const hero = fieldHero(sim, 'kaede');
    hero.moves = 2;
    const move = CONTENT.balance.move;
    expect(movePrice(sim, hero)).toBe(discounted(move.base + 2 * move.step, -0.5));
    // A real move is charged that price.
    const before = sim.state.gold;
    const cell = [...sim.map.buildTiles].map((key) => ({ col: key % sim.map.def.cols, row: Math.floor(key / sim.map.def.cols) })).find((c) => (c.col !== hero.col || c.row !== hero.row) && !sim.state.heroes.some((h) => h.col === c.col && h.row === c.row))!;
    expect(dispatch(sim, { type: 'placeHero', heroUid: hero.uid, col: cell.col, row: cell.row }).ok).toBe(true);
    expect(sim.state.gold).toBe(before - discounted(move.base + 2 * move.step, -0.5));
  });

  it('a stack of gold drawbacks and Tavern markups still leaves gold for the first hero', () => {
    const shop = CONTENT.balance.shop;
    // Debt Pact, Smuggler's Cache and Insurance (-90 gold) with four Tavern markups (+75%).
    const sim = createSim(CONTENT, 4, { perks: perks({ startGold: -90, heroDiscount: -0.75 }) });
    expect(sim.state.gold).toBe(discounted(shop.heroPrice.common, -0.75));
    const slot = sim.state.shop.heroes.findIndex((o) => o !== null && o.price <= sim.state.gold);
    expect(slot).toBeGreaterThanOrEqual(0);
    expect(dispatch(sim, { type: 'buyHero', slot }).ok).toBe(true);
    // A small drawback leaves the gold as the runes say: the floor only catches a dead start.
    expect(createSim(CONTENT, 4, { perks: perks({ startGold: -30 }) }).state.gold).toBe(CONTENT.balance.startGold - 30);
  });

  it('changes the drop chance of regular enemies, never below zero', () => {
    const def = CONTENT.enemies.find((e) => e.id === 'construct')!;
    const plain = createSim(CONTENT, 4);
    const more = createSim(CONTENT, 4, { perks: perks({ dropChance: 0.4 }) });
    const none = createSim(CONTENT, 4, { perks: perks({ dropChance: -2 }) });
    expect(dropChance(more, def, false)).toBeCloseTo(dropChance(plain, def, false) * 1.4);
    expect(dropChance(more, def, true)).toBeCloseTo(dropChance(plain, def, true) * 1.4);
    expect(dropChance(none, def, false)).toBe(0);
  });

  it('makes enemies faster or slower and adds armor, on every wave trait too', () => {
    const walked = (over: Partial<RunPerks>): number => {
      const sim = createSim(CONTENT, 4, { perks: perks(over) });
      startEmptyWave(sim);
      const enemy = spawnEnemy(sim, 'rift-slime', 1);
      for (let i = 0; i < 30; i++) step(sim);
      return enemy.dist - 1;
    };
    expect(walked({ enemySpeed: 0.1 })).toBeCloseTo(walked({}) * 1.1);
    expect(walked({ enemySpeed: -0.08 })).toBeCloseTo(walked({}) * 0.92);
    const plain = createSim(CONTENT, 4, { tier: 3 });
    const sim = createSim(CONTENT, 4, { tier: 3, perks: perks({ enemyArmor: -3, enemySpeed: 0.05 }) });
    expect(sim.enemyMods.armor).toBe(plain.enemyMods.armor - 3);
    expect(sim.enemyMods.speed).toBeCloseTo(plain.enemyMods.speed + 0.05);
    for (const [id, mods] of plain.traitMods) {
      expect(sim.traitMods.get(id)!.armor).toBe(mods.armor - 3);
      expect(sim.traitMods.get(id)!.speed).toBeCloseTo(mods.speed + 0.05);
    }
    // Armor enters every hit: less armor, more damage from a weak hit.
    const hit = (enemyArmor: number): number => {
      const s = createSim(CONTENT, 4, { perks: perks({ enemyArmor }) });
      fieldHero(s, 'orrin');
      startEmptyWave(s);
      spawnEnemy(s, 'construct', 3, 10_000);
      return (stepUntil(s, (e) => e.type === 'damage' && !e.crit && e.source === 'attack') as Extract<SimEvent, { type: 'damage' }>).amount;
    };
    expect(hit(-3)).toBeGreaterThan(hit(0));
    expect(hit(3)).toBeLessThan(hit(0));
  });

  it('gives elites and bosses more or less HP, and leaves regular enemies alone', () => {
    const spawned = (bossHp: number) => {
      const sim = createSim(CONTENT, 4, { perks: perks({ bossHp }) });
      const elite = sim.waves.findIndex((w) => w.kind === 'elite');
      sim.state.wave = elite; // the prep phase of the first elite wave
      sim.state.contracts = [];
      dispatch(sim, { type: 'startWave' });
      const seen = new Map<string, number>();
      for (let i = 0; i < 20_000 && sim.state.spawnCursor < sim.state.spawns.length; i++) {
        step(sim);
        for (const e of sim.state.enemies) if (!seen.has(e.defId)) seen.set(e.defId, e.maxHp);
        for (const e of sim.state.enemies) e.hp = 0; // keep the road clear so no leak ends the run
      }
      return seen;
    };
    const plain = spawned(0);
    const tough = spawned(0.2);
    const eliteId = CONTENT.waves.eliteId;
    expect(tough.get(eliteId)).toBeCloseTo(plain.get(eliteId)! * 1.2);
    for (const [id, hp] of plain) if (id !== eliteId) expect(tough.get(id)).toBe(hp);
  });

  it('adds points to every expedition chance, inside its limits', () => {
    const plain = createSim(CONTENT, 4);
    const sim = createSim(CONTENT, 4, { perks: perks({ expeditionChance: 0.15 }) });
    const worse = createSim(CONTENT, 4, { perks: perks({ expeditionChance: -0.25 }) });
    const def = CONTENT.expeditions[0]!;
    const chance = (s: Sim, level: number) => {
      const hero = grantHero(s, 'kaede');
      hero.level = level;
      return expeditionChance(s, hero, def);
    };
    expect(chance(sim, def.level)).toBeCloseTo(chance(plain, def.level) + 0.15);
    expect(chance(worse, def.level)).toBeCloseTo(chance(plain, def.level) - 0.25);
    const rules = CONTENT.balance.expedition.chance;
    expect(chance(sim, def.level + 10)).toBe(rules.max);
    expect(chance(worse, 1)).toBe(rules.min);
  });

  it('hires Tavern heroes some levels up, never past the cap', () => {
    const sim = createSim(CONTENT, 4, { perks: perks({ recruitLevels: 1 }) });
    grantGold(sim, 1000);
    const slot = sim.state.shop.heroes.findIndex((o) => o !== null);
    expect(dispatch(sim, { type: 'buyHero', slot }).ok).toBe(true);
    const hero = sim.state.bench.at(-1)!;
    expect(hero.level).toBe(2);
    expect(hero.xp).toBe(0);
    expect(drainEvents(sim).filter((e) => e.type === 'levelUp')).toEqual([{ type: 'levelUp', heroUid: hero.uid, level: 2 }]);
    const capped = createSim(CONTENT, 4, { perks: perks({ recruitLevels: 99 }) });
    grantGold(capped, 1000);
    dispatch(capped, { type: 'buyHero', slot: capped.state.shop.heroes.findIndex((o) => o !== null) });
    expect(capped.state.bench.at(-1)!.level).toBe(CONTENT.balance.levelCap);
  });

  it('puts more or fewer enemies in every contract', () => {
    const counts = (contractEnemies: number) => createSim(CONTENT, 4, { perks: perks({ contractEnemies }) }).state.contracts.map((c) => c.count);
    const plain = counts(0);
    const more = counts(1);
    expect(plain.length).toBeGreaterThan(0);
    more.forEach((n, i) => expect(n).toBeGreaterThanOrEqual(plain[i]!));
    expect(more.reduce((a, b) => a + b, 0)).toBeGreaterThan(1.8 * plain.reduce((a, b) => a + b, 0));
    expect(counts(-1).every((n) => n === 1)).toBe(true);
  });
});
