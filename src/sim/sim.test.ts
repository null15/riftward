import { describe, expect, it } from 'vitest';
import { CONTENT } from '../data';
import { runHeadless } from './headless';
import { collectModifiers } from './heroes';
import { createSim, dispatch, drainEvents, step, type Sim } from './sim';
import { movePrice } from './economy';
import { deriveHeroStats, xpToNext } from './stats';
import { fieldHero, grantHero, heroTiles, plainCell, type Cell } from './testkit';
import type { Content, SimEvent } from './types';

/** The four heroes of the first build, each on the best free tile of the map. */
const STARTERS = ['brann', 'juno', 'lysa', 'kaede'];

function placeStarters(sim: Sim): void {
  for (const heroId of STARTERS) fieldHero(sim, heroId);
}

/** Steps until `done` returns true for a drained batch of events. Returns everything seen. */
function runUntil(sim: Sim, done: (batch: SimEvent[]) => boolean, maxSteps = 20_000): SimEvent[] {
  const seen: SimEvent[] = [];
  for (let i = 0; i < maxSteps; i++) {
    step(sim);
    const batch = drainEvents(sim);
    seen.push(...batch);
    if (done(batch)) return seen;
  }
  throw new Error('runUntil: condition not reached');
}

describe('determinism', () => {
  const play = (seed: number): string => {
    const sim = createSim(CONTENT, seed);
    placeStarters(sim);
    dispatch(sim, { type: 'startWave' });
    for (let i = 0; i < 1500; i++) {
      if (i === 200 && sim.state.enemies[0]) dispatch(sim, { type: 'setFocus', enemyId: sim.state.enemies[0].id });
      if (sim.state.phase === 'prep') dispatch(sim, { type: 'startWave' });
      step(sim);
    }
    return JSON.stringify(sim.state);
  };

  it('same seed and same commands give the same state', () => {
    expect(play(1234)).toBe(play(1234));
  });

  it('a different seed gives a different run', () => {
    expect(play(1234)).not.toBe(play(99));
  });
});

describe('commands', () => {
  it('rejects bad placements and accepts a move only between waves', () => {
    const sim = createSim(CONTENT, 1);
    sim.state.command = 2;
    const kaede = grantHero(sim, 'kaede');
    const juno = grantHero(sim, 'juno');
    const [a, b] = heroTiles(sim) as [Cell, Cell];
    const [roadCol, roadRow] = sim.map.def.path[3]!;
    const plain = plainCell(sim);
    expect(sim.state.bench.map((h) => h.uid)).toEqual([kaede.uid, juno.uid]);
    expect(dispatch(sim, { type: 'placeHero', heroUid: 999, ...a }).ok).toBe(false);
    expect(dispatch(sim, { type: 'placeHero', heroUid: kaede.uid, col: roadCol, row: roadRow }).ok).toBe(false); // road
    expect(dispatch(sim, { type: 'placeHero', heroUid: kaede.uid, ...plain }).ok).toBe(false); // not a hero tile
    expect(dispatch(sim, { type: 'placeHero', heroUid: kaede.uid, col: sim.map.def.cols, row: 0 }).ok).toBe(false); // outside the map
    expect(dispatch(sim, { type: 'placeHero', heroUid: kaede.uid, ...a }).ok).toBe(true);
    expect(dispatch(sim, { type: 'placeHero', heroUid: juno.uid, ...a }).ok).toBe(false); // occupied
    expect(drainEvents(sim)).toEqual([{ type: 'heroPlaced', heroUid: kaede.uid, ...a, fromBench: true, price: 0 }]);

    // Placing a fielded hero again moves it, for gold.
    const gold = sim.state.gold;
    expect(dispatch(sim, { type: 'placeHero', heroUid: kaede.uid, ...b }).ok).toBe(true);
    expect(sim.state.heroes).toHaveLength(1);
    expect(sim.state.heroes[0]).toMatchObject(b);
    expect(sim.state.gold).toBe(gold - CONTENT.balance.move.base);
    expect(drainEvents(sim)).toEqual([{ type: 'heroPlaced', heroUid: kaede.uid, ...b, fromBench: false, price: CONTENT.balance.move.base }]);

    expect(dispatch(sim, { type: 'startWave' }).ok).toBe(true);
    expect(dispatch(sim, { type: 'startWave' }).ok).toBe(false);
    // Combat: no moving, no benching, no selling. A benched hero may still join.
    expect(dispatch(sim, { type: 'placeHero', heroUid: kaede.uid, ...a }).ok).toBe(false);
    expect(dispatch(sim, { type: 'benchHero', heroUid: kaede.uid }).ok).toBe(false);
    expect(dispatch(sim, { type: 'sellHero', heroUid: kaede.uid }).ok).toBe(false);
    expect(dispatch(sim, { type: 'placeHero', heroUid: juno.uid, ...a }).ok).toBe(true);
    expect(sim.state.bench).toHaveLength(0);
    expect(dispatch(sim, { type: 'setSpeed', speed: 3 }).ok).toBe(true);
    expect(sim.state.speed).toBe(3);
  });

  it('places a hero on any cell but the road and the buildings, and says why not', () => {
    const sim = createSim(CONTENT, 1);
    const { cols, rows } = sim.map.def;
    sim.state.command = 8;
    const kaede = grantHero(sim, 'kaede');
    let placed = 0;
    for (let key = 0; key < cols * rows; key++) {
      const cell = { col: key % cols, row: Math.floor(key / cols) };
      const result = dispatch(sim, { type: 'placeHero', heroUid: kaede.uid, ...cell });
      if (sim.map.pathTiles.has(key)) expect(result).toEqual({ ok: false, reason: 'heroes cannot stand on the road' });
      else if (sim.map.buildingTiles.has(key)) expect(result).toEqual({ ok: false, reason: 'a building stands there' });
      else {
        expect(result).toEqual({ ok: true });
        placed += 1;
        dispatch(sim, { type: 'benchHero', heroUid: kaede.uid });
      }
    }
    expect(placed).toBe(sim.map.buildTiles.size);
  });

  it('prices each move of a hero on the field higher than her last, and keeps her progress', () => {
    const sim = createSim(CONTENT, 1);
    const { base, step: rise } = CONTENT.balance.move;
    const kaede = grantHero(sim, 'kaede');
    const juno = grantHero(sim, 'juno');
    sim.state.command = 2;
    const [a, b, c] = heroTiles(sim) as [Cell, Cell, Cell];
    sim.state.gold = 1000;
    // From the bench placing is free.
    expect(dispatch(sim, { type: 'placeHero', heroUid: kaede.uid, ...a }).ok).toBe(true);
    expect(dispatch(sim, { type: 'placeHero', heroUid: juno.uid, ...c }).ok).toBe(true);
    expect(sim.state.gold).toBe(1000);
    expect(movePrice(sim, kaede)).toBe(base);
    for (let i = 0; i < 30; i++) step(sim);
    kaede.progress = 0.5; // half finished when she moves
    expect(dispatch(sim, { type: 'placeHero', heroUid: kaede.uid, ...b }).ok).toBe(true);
    expect(dispatch(sim, { type: 'placeHero', heroUid: kaede.uid, ...a }).ok).toBe(true);
    expect(sim.state.gold).toBe(1000 - base - (base + rise));
    expect(kaede.moves).toBe(2);
    expect(kaede.progress).toBe(0.5);
    // Each hero counts her own moves.
    expect(movePrice(sim, kaede)).toBe(base + 2 * rise);
    expect(movePrice(sim, juno)).toBe(base);
    // Short of gold: refused, nothing changes.
    sim.state.gold = base + 2 * rise - 1;
    expect(dispatch(sim, { type: 'placeHero', heroUid: kaede.uid, ...b })).toEqual({ ok: false, reason: `not enough gold: moving her costs ${base + 2 * rise}` });
    expect(kaede).toMatchObject({ ...a, moves: 2 });
    // Benching and placing again is free, but she starts over.
    expect(dispatch(sim, { type: 'benchHero', heroUid: kaede.uid }).ok).toBe(true);
    expect(dispatch(sim, { type: 'placeHero', heroUid: kaede.uid, ...b }).ok).toBe(true);
    expect(sim.state.gold).toBe(base + 2 * rise - 1);
    expect(kaede.progress).toBe(0);
  });

  it('benches a hero between waves and keeps its progress', () => {
    const sim = createSim(CONTENT, 1);
    const kaede = fieldHero(sim, 'kaede');
    expect(dispatch(sim, { type: 'benchHero', heroUid: kaede.uid })).toEqual({ ok: true });
    expect(sim.state.heroes).toHaveLength(0);
    expect(sim.state.bench[0]).toMatchObject({ uid: kaede.uid, col: -1, row: -1 });
    expect(drainEvents(sim)).toEqual([{ type: 'heroBenched', heroUid: kaede.uid }]);
    expect(dispatch(sim, { type: 'benchHero', heroUid: kaede.uid }).ok).toBe(false); // already on the bench
  });

  it('does not advance during the prep phase', () => {
    const sim = createSim(CONTENT, 1);
    step(sim);
    step(sim);
    expect(sim.state.tick).toBe(0);
    expect(sim.state.phase).toBe('prep');
  });

  it('starts every run in the prep phase with gold, a shop and contracts, and no heroes', () => {
    const sim = createSim(CONTENT, 77);
    expect(sim.state).toMatchObject({ phase: 'prep', wave: 0, gold: CONTENT.balance.startGold, heroes: [], bench: [], tier: 1 });
    expect(sim.state.shop.heroes.filter(Boolean).length).toBeGreaterThan(0);
    expect(sim.state.contracts).toHaveLength(CONTENT.balance.portal.cooldowns.length);
    expect(drainEvents(sim)).toEqual([]);
  });
});

describe('leaks', () => {
  it('an undefended enemy costs base HP when it reaches the citadel', () => {
    const sim = createSim(CONTENT, 7);
    dispatch(sim, { type: 'startWave' });
    const seen = runUntil(sim, (batch) => batch.some((e) => e.type === 'leak'));
    const leak = seen.find((e) => e.type === 'leak');
    expect(leak).toMatchObject({ type: 'leak', hpLost: 1, baseHp: CONTENT.balance.baseHp - 1 });
    expect(sim.state.baseHp).toBe(CONTENT.balance.baseHp - 1);
  });

  it('enough leaks lose the run', () => {
    const sim = createSim({ ...CONTENT, balance: { ...CONTENT.balance, baseHp: 3 } }, 7);
    dispatch(sim, { type: 'startWave' });
    const seen = runUntil(sim, (batch) => batch.some((e) => e.type === 'runLost'));
    expect(seen.at(-1)).toMatchObject({ type: 'runLost', reason: 'baseDestroyed', wave: 1 });
    expect(sim.state.phase).toBe('lost');
    expect(dispatch(sim, { type: 'startWave' }).ok).toBe(false);
  });

  it('a leaked boss loses the run outright', () => {
    const oneWave: Content = { ...CONTENT, waves: { ...CONTENT.waves, totalWaves: 1, finalWave: 1, eliteWaves: [], bossWaves: [] } };
    const sim = createSim(oneWave, 7);
    dispatch(sim, { type: 'startWave' });
    const seen = runUntil(sim, (batch) => batch.some((e) => e.type === 'runLost'), 60_000);
    expect(seen.at(-1)).toMatchObject({ type: 'runLost', reason: 'bossLeaked' });
    expect(sim.state.baseHp).toBeGreaterThan(0);
  });
});

describe('winning', () => {
  it('clearing the last wave wins the run', () => {
    const short: Content = { ...CONTENT, waves: { ...CONTENT.waves, totalWaves: 2, finalWave: 99, eliteWaves: [], bossWaves: [] } };
    const sim = createSim(short, 3);
    placeStarters(sim);
    const result = runHeadless(sim, { maxSteps: 40_000, keepEvents: true });
    expect(result.outcome).toBe('won');
    expect(result.events.filter((e) => e.type === 'waveEnd').map((e) => (e.type === 'waveEnd' ? e.wave : 0))).toEqual([1, 2]);
    expect(result.events.at(-1)).toEqual({ type: 'runWon' });
    expect(sim.state.baseHp).toBe(CONTENT.balance.baseHp);
  });
});

describe('combat rewards', () => {
  it('kills pay gold and XP, and heroes level up', () => {
    const sim = createSim(CONTENT, 42);
    placeStarters(sim);
    const result = runHeadless(sim, { maxSteps: 60_000, keepEvents: true, stopAfterWave: 4 });
    expect(result.outcome).toBe('stopped');
    const kills = result.events.filter((e) => e.type === 'kill');
    expect(kills.length).toBeGreaterThan(20);
    const bounty = kills.reduce((sum, e) => sum + (e.type === 'kill' ? e.gold : 0), 0);
    const clears = result.events.reduce((sum, e) => sum + (e.type === 'waveEnd' ? e.gold : 0), 0);
    expect(sim.state.gold).toBe(CONTENT.balance.startGold + bounty + clears);
    expect(sim.state.stats).toMatchObject({ kills: kills.length, goldEarned: bounty + clears, wavesCleared: 4, leaks: 0 });

    const levelUps = result.events.filter((e) => e.type === 'levelUp');
    expect(levelUps.length).toBeGreaterThan(0);
    const leveled = sim.state.heroes.find((h) => h.level > 1)!;
    const def = CONTENT.heroes.find((h) => h.id === leveled.defId)!;
    expect(leveled.stats).toEqual(deriveHeroStats(def, leveled.level, CONTENT.balance, collectModifiers(sim, leveled)));
    expect(leveled.stats.damage).toBeGreaterThan(deriveHeroStats(def, 1, CONTENT.balance).damage);
    expect(leveled.xp).toBeLessThan(xpToNext(leveled.level, CONTENT.balance));
  });

  it('waveEnd names the hero with the most damage as MVP', () => {
    const sim = createSim(CONTENT, 42);
    placeStarters(sim);
    dispatch(sim, { type: 'startWave' });
    const seen = runUntil(sim, (batch) => batch.some((e) => e.type === 'waveEnd'));
    const end = seen.find((e) => e.type === 'waveEnd');
    if (end?.type !== 'waveEnd' || !end.mvp) throw new Error('expected a waveEnd with an MVP');

    const damageByHero = new Map<number, number>();
    for (const e of seen) {
      if (e.type !== 'damage') continue;
      damageByHero.set(e.heroUid, (damageByHero.get(e.heroUid) ?? 0) + e.amount);
    }
    const top = [...sim.state.heroes].sort((a, b) => b.waveDamage - a.waveDamage)[0]!;
    expect(end.wave).toBe(1);
    expect(end.mvp.heroUid).toBe(top.uid);
    expect(end.mvp.damage).toBe(top.waveDamage);
    expect(end.mvp.damage).toBeGreaterThan(0);
    // Credited damage never exceeds raw hit damage (overkill is not counted).
    expect(end.mvp.damage).toBeLessThanOrEqual(damageByHero.get(top.uid)!);
    expect(sim.state.phase).toBe('prep');
  });

  it('focus fire overrides the default target', () => {
    // Tough enemies, so several are in range at once.
    const tough: Content = { ...CONTENT, enemies: CONTENT.enemies.map((e) => ({ ...e, hp: e.hp * 20 })) };
    const sim = createSim(tough, 5);
    const juno = fieldHero(sim, 'juno');
    dispatch(sim, { type: 'startWave' });
    const inRange = () =>
      sim.state.enemies.filter((e) => Math.hypot(e.x - (juno.col + 0.5), e.y - (juno.row + 0.5)) <= juno.stats.range - 0.3);
    runUntil(sim, () => inRange().length >= 2);
    // Default target is the leader. Order the hero onto the enemy at the back instead.
    const back = inRange().sort((a, b) => a.dist - b.dist)[0]!;
    expect(dispatch(sim, { type: 'setFocus', enemyId: back.id, heroUids: [juno.uid] }).ok).toBe(true);
    const seen = runUntil(sim, (batch) => batch.some((e) => e.type === 'damage' && e.source === 'attack'));
    expect(seen.find((e) => e.type === 'damage' && e.source === 'attack')).toMatchObject({ enemyId: back.id });
    expect(dispatch(sim, { type: 'setFocus', enemyId: 999_999 }).ok).toBe(false);
  });

  it('focus fire takes one hero, several heroes, or everyone', () => {
    // Tough enemies, so two are alive at once. They cost no citadel HP, so the wave ends without ending the run.
    const tough: Content = { ...CONTENT, enemies: CONTENT.enemies.map((e) => ({ ...e, hp: e.hp * 20, leak: 0 })) };
    const sim = createSim(tough, 5);
    const juno = fieldHero(sim, 'juno');
    const kaede = fieldHero(sim, 'kaede');
    const lysa = fieldHero(sim, 'lysa');
    dispatch(sim, { type: 'startWave' });
    runUntil(sim, () => sim.state.enemies.length >= 2);
    const [a, b] = sim.state.enemies;

    expect(dispatch(sim, { type: 'setFocus', enemyId: a!.id, heroUids: [juno.uid, kaede.uid] })).toEqual({ ok: true });
    expect([juno.focusId, kaede.focusId, lysa.focusId, sim.state.focusId]).toEqual([a!.id, a!.id, null, null]);

    // An order without heroes is for everyone and replaces the personal orders.
    expect(dispatch(sim, { type: 'setFocus', enemyId: b!.id })).toEqual({ ok: true });
    expect([juno.focusId, kaede.focusId, lysa.focusId, sim.state.focusId]).toEqual([null, null, null, b!.id]);

    expect(dispatch(sim, { type: 'setFocus', enemyId: a!.id, heroUids: [lysa.uid] })).toEqual({ ok: true });
    expect(dispatch(sim, { type: 'setFocus', enemyId: null, heroUids: [lysa.uid] })).toEqual({ ok: true });
    expect(lysa.focusId).toBeNull();
    expect(dispatch(sim, { type: 'setFocus', enemyId: a!.id, heroUids: [424242] }).ok).toBe(false);

    // Orders end with the wave.
    dispatch(sim, { type: 'setFocus', enemyId: a!.id, heroUids: [juno.uid] });
    runUntil(sim, (batch) => batch.some((e) => e.type === 'waveEnd'));
    expect([juno.focusId, sim.state.focusId]).toEqual([null, null]);
  });
});

describe('hero stats', () => {
  const kaede = CONTENT.heroes.find((h) => h.id === 'kaede')!;

  it('applies attribute effects', () => {
    const s = deriveHeroStats(kaede, 1, CONTENT.balance);
    const k = CONTENT.balance.attr;
    expect(s.agi).toBe(25);
    expect(s.damage).toBe(kaede.attack.baseDamage + 25 * k.damagePerPrimary);
    expect(s.attackSpeed).toBeCloseTo(kaede.attack.baseSpeed * (1 + 25 * k.attackSpeedPerAgi));
    expect(s.critChance).toBeCloseTo(CONTENT.balance.baseCrit + 25 * k.critPerAgi);
    // Intelligence feeds ability power, the mana pool and mana regeneration.
    expect(s.abilityPower).toBeCloseTo(s.int * k.abilityPowerPerInt);
    expect(s.maxMana).toBeCloseTo(CONTENT.balance.mana.base + s.int * k.manaPerInt);
    expect(s.manaRegen).toBeCloseTo(CONTENT.balance.mana.regenBase + s.int * k.manaRegenPerInt);
    const smart = deriveHeroStats(kaede, 1, CONTENT.balance, [{ stat: 'int', add: 10 }]);
    expect(smart.manaRegen).toBeGreaterThan(s.manaRegen);
    expect(smart.maxMana).toBeGreaterThan(s.maxMana);
  });

  it('applies modifiers through the same function', () => {
    const base = deriveHeroStats(kaede, 3, CONTENT.balance);
    const modded = deriveHeroStats(kaede, 3, CONTENT.balance, [
      { stat: 'agi', add: 10 },
      { stat: 'damage', mul: 0.5 },
      { stat: 'range', add: 1 },
    ]);
    expect(modded.agi).toBe(base.agi + 10);
    expect(modded.range).toBe(base.range + 1);
    // +10 Agility raises damage (primary attribute) before the +50% multiplier.
    expect(modded.damage).toBeCloseTo((base.damage + 10 * CONTENT.balance.attr.damagePerPrimary) * 1.5);
    expect(modded.attackSpeed).toBeGreaterThan(base.attackSpeed);
  });
});
