import { describe, expect, it } from 'vitest';
import { DT } from './core';
import { finishHeroes } from './headless';
import { createSim, dispatch, drainEvents, step, type Sim } from './sim';
import { fieldHero, grantHero, grantItem, spawnEnemy, startEmptyWave, tinyContent } from './testkit';
import type { Action, Area, Content, EnemyState, HeroState, ItemDef, PassiveEffect, SimEvent, TalentDef } from './types';

/**
 * The effect vocabulary, tested on the tiny fixture content: a straight lane,
 * enemies that stand still, and one hero with 100 damage, 1 attack per second,
 * range 3, 50 ability power and 100 mana. The hero stands on tile (10, 0), one
 * cell above the path cell at distance 10.
 */

const TARGET: Area = { shape: 'target' };
const onHit = (actions: Action[], opts: { chance?: number; every?: number } = {}): PassiveEffect => ({
  kind: 'trigger',
  on: 'hit',
  ...opts,
  actions,
});

function setup(innate: PassiveEffect[] = [], over: { talents?: TalentDef[]; content?: Partial<Content> } = {}): { sim: Sim; hero: HeroState } {
  const sim = createSim(tinyContent({ innate, talents: over.talents ?? [] }, over.content), 1);
  const hero = fieldHero(sim, 'tester', 10, 0);
  if (over.talents?.length) {
    const result = dispatch(sim, { type: 'pickTalent', heroUid: hero.uid, slot: 0, talentId: over.talents[0]!.id });
    if (!result.ok) throw new Error(result.reason);
  }
  startEmptyWave(sim);
  return { sim, hero };
}

/** Steps the sim for `seconds` of game time and returns the events. */
function run(sim: Sim, seconds: number): SimEvent[] {
  const seen: SimEvent[] = [];
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) {
    step(sim);
    seen.push(...drainEvents(sim));
  }
  return seen;
}

type DamageEvent = Extract<SimEvent, { type: 'damage' }>;
const hitsOn = (events: SimEvent[], enemy: EnemyState, source?: DamageEvent['source']): DamageEvent[] =>
  events.filter((e): e is DamageEvent => e.type === 'damage' && e.enemyId === enemy.id && (source === undefined || e.source === source));
const amounts = (events: SimEvent[], enemy: EnemyState, source?: DamageEvent['source']): number[] =>
  hitsOn(events, enemy, source).map((e) => e.amount);

describe('basic attacks', () => {
  it('hits the enemy furthest along the path once per attack interval', () => {
    const { sim, hero } = setup();
    const back = spawnEnemy(sim, 'dummy', 9);
    const front = spawnEnemy(sim, 'dummy', 12);
    const outOfRange = spawnEnemy(sim, 'dummy', 14);
    const events = run(sim, 3.5);
    expect(amounts(events, front)).toEqual([100, 100, 100, 100]);
    expect(hitsOn(events, front)[0]).toMatchObject({ heroUid: hero.uid, crit: false, splash: false, source: 'attack', x: 12.5, y: 1.5 });
    expect(amounts(events, back)).toEqual([]);
    expect(amounts(events, outOfRange)).toEqual([]);
    expect(front.hp).toBe(10_000 - 400);
    expect(hero.waveDamage).toBe(400);
    expect(sim.state.stats.damage).toBe(400);
  });

  it('armor is a flat reduction and a hit never deals less than the minimum', () => {
    const { sim } = setup();
    const armored = spawnEnemy(sim, 'armored', 12);
    expect(amounts(run(sim, 0.5), armored)).toEqual([70]);

    const weakHero = setup([{ kind: 'stat', mods: [{ stat: 'damage', add: -95 }] }]);
    const wall = spawnEnemy(weakHero.sim, 'armored', 12);
    expect(amounts(run(weakHero.sim, 0.5), wall)).toEqual([1]);
  });

  it('crits multiply the damage and are flagged', () => {
    const { sim } = setup([{ kind: 'stat', mods: [{ stat: 'critChance', add: 1 }, { stat: 'critMultiplier', add: 0.5 }] }]);
    const enemy = spawnEnemy(sim, 'dummy', 12);
    const events = run(sim, 0.5);
    expect(hitsOn(events, enemy)).toHaveLength(1);
    expect(hitsOn(events, enemy)[0]).toMatchObject({ amount: 250, crit: true });
  });
});

describe('triggers', () => {
  it('a hit trigger runs its actions on every basic attack', () => {
    const { sim } = setup([onHit([{ do: 'damage', area: TARGET, amount: { flat: 5, ad: 0.1, ap: 0.2 } }])]);
    const enemy = spawnEnemy(sim, 'dummy', 12);
    const events = run(sim, 1.5);
    expect(amounts(events, enemy, 'attack')).toEqual([100, 100]);
    // 5 + 10% of 100 damage + 20% of 50 ability power
    expect(amounts(events, enemy, 'proc')).toEqual([25, 25]);
    expect(hitsOn(events, enemy, 'proc')[0]).toMatchObject({ splash: true, crit: false });
  });

  it('chance 0 never fires and chance 1 always fires', () => {
    for (const [chance, expected] of [
      [0, 0],
      [1, 4],
    ] as const) {
      const { sim } = setup([onHit([{ do: 'damage', area: TARGET, amount: { flat: 7 } }], { chance })]);
      const enemy = spawnEnemy(sim, 'dummy', 12);
      expect(amounts(run(sim, 3.5), enemy, 'proc')).toHaveLength(expected);
    }
  });

  it('`every` fires on every Nth event', () => {
    const { sim } = setup([onHit([{ do: 'damage', area: TARGET, amount: { flat: 7 } }], { every: 3 })]);
    const enemy = spawnEnemy(sim, 'dummy', 12);
    const events = run(sim, 6.5); // 7 attacks
    expect(amounts(events, enemy, 'attack')).toHaveLength(7);
    expect(amounts(events, enemy, 'proc')).toEqual([7, 7]); // after attacks 3 and 6
  });

  it('a crit trigger fires only on critical hits', () => {
    const crit: PassiveEffect = { kind: 'trigger', on: 'crit', actions: [{ do: 'damage', area: TARGET, amount: { flat: 9 } }] };
    const never = setup([crit]);
    const a = spawnEnemy(never.sim, 'dummy', 12);
    expect(amounts(run(never.sim, 2.5), a, 'proc')).toEqual([]);

    const always = setup([crit, { kind: 'stat', mods: [{ stat: 'critChance', add: 1 }] }]);
    const b = spawnEnemy(always.sim, 'dummy', 12);
    expect(amounts(run(always.sim, 2.5), b, 'proc')).toEqual([9, 9, 9]);
  });

  it('a kill trigger fires for kills, pays gold and can chain two kills deep, no further', () => {
    const { sim, hero } = setup([
      {
        kind: 'trigger',
        on: 'kill',
        actions: [
          { do: 'gold', amount: 5 },
          { do: 'damage', area: { shape: 'chain', jumps: 1, radius: 1.2, skipTarget: true }, amount: { flat: 50 } },
        ],
      },
    ]);
    // Four weak enemies in a row, 1 cell apart, plus one far away that keeps the wave open.
    const row = [12, 11, 10, 9].map((d) => spawnEnemy(sim, 'weak', d));
    spawnEnemy(sim, 'dummy', 28);
    const goldBefore = sim.state.gold;
    const events = run(sim, 0.5);
    // The attack kills the first, its trigger kills the second, that trigger kills the third, and the chain stops.
    expect(row.map((e) => e.hp > 0)).toEqual([false, false, false, true]);
    expect(events.filter((e) => e.type === 'kill')).toHaveLength(3);
    expect(hero.waveKills).toBe(3);
    // 3 bounties of 1 gold, and the gold action ran for the first two kills only.
    expect(sim.state.gold).toBe(goldBefore + 3 + 10);
  });

  it('proc damage does not fire hit triggers again', () => {
    const { sim } = setup([onHit([{ do: 'damage', area: { shape: 'circle', radius: 1 }, amount: { flat: 10 } }])]);
    const enemy = spawnEnemy(sim, 'dummy', 12);
    const events = run(sim, 0.5);
    expect(amounts(events, enemy)).toEqual([100, 10]);
  });
});

describe('areas', () => {
  const flat40 = (area: Area): PassiveEffect => onHit([{ do: 'damage', area, amount: { flat: 40 } }]);

  it('circle hits everything near the target and can skip the target', () => {
    const { sim } = setup([flat40({ shape: 'circle', radius: 1, skipTarget: true })]);
    const target = spawnEnemy(sim, 'dummy', 12);
    const near = spawnEnemy(sim, 'dummy', 11.5);
    const edge = spawnEnemy(sim, 'dummy', 11);
    const far = spawnEnemy(sim, 'dummy', 9);
    const events = run(sim, 0.5);
    expect(amounts(events, target)).toEqual([100]);
    expect(amounts(events, near)).toEqual([40]);
    expect(amounts(events, edge)).toEqual([40]);
    expect(amounts(events, far)).toEqual([]);

    const withTarget = setup([flat40({ shape: 'circle', radius: 1 })]);
    const t2 = spawnEnemy(withTarget.sim, 'dummy', 12);
    expect(amounts(run(withTarget.sim, 0.5), t2)).toEqual([100, 40]);
  });

  it('nova is centred on the hero, not on the target', () => {
    const { sim } = setup([flat40({ shape: 'nova', radius: 1.5 })]);
    const target = spawnEnemy(sim, 'dummy', 12.5); // 2.2 cells from the hero
    const below = spawnEnemy(sim, 'dummy', 10); // 1 cell from the hero
    const events = run(sim, 0.5);
    expect(amounts(events, target)).toEqual([100]);
    expect(amounts(events, below)).toEqual([40]);
  });

  it('line runs from the hero through the target', () => {
    // Hero at (10.5, 0.5). The target sits straight below it, so the strip points down across the lane.
    const { sim, hero } = setup([flat40({ shape: 'line', length: 4, width: 1, skipTarget: true })]);
    hero.focusId = null;
    const target = spawnEnemy(sim, 'dummy', 10);
    const inside = spawnEnemy(sim, 'dummy', 9.7); // 0.3 cells off the centre line
    const outside = spawnEnemy(sim, 'dummy', 9); // 1 cell off
    dispatch(sim, { type: 'setFocus', enemyId: target.id });
    const events = run(sim, 0.5);
    expect(amounts(events, target)).toEqual([100]);
    expect(amounts(events, inside)).toEqual([40]);
    expect(amounts(events, outside)).toEqual([]);
  });

  it('line reaches only as far as its length', () => {
    // Target far to the right: the strip runs along the lane.
    // The target is 2.7 cells from the hero.
    const { sim } = setup([flat40({ shape: 'line', length: 3, width: 3 })]);
    const target = spawnEnemy(sim, 'dummy', 12.5);
    const behindHero = spawnEnemy(sim, 'dummy', 8);
    const events = run(sim, 0.5);
    expect(amounts(events, target)).toEqual([100, 40]);
    expect(amounts(events, behindHero)).toEqual([]);

    const short = setup([flat40({ shape: 'line', length: 1.5, width: 3 })]);
    const t2 = spawnEnemy(short.sim, 'dummy', 12.5);
    expect(amounts(run(short.sim, 0.5), t2)).toEqual([100]);
  });

  it('chain jumps to the nearest enemy each time and loses damage per jump', () => {
    const { sim } = setup([flat40({ shape: 'chain', jumps: 2, radius: 1.2, falloff: 0.5 })]);
    const e12 = spawnEnemy(sim, 'dummy', 12);
    const e11 = spawnEnemy(sim, 'dummy', 11);
    const e10 = spawnEnemy(sim, 'dummy', 10);
    const e9 = spawnEnemy(sim, 'dummy', 9);
    const lonely = spawnEnemy(sim, 'dummy', 20);
    const events = run(sim, 0.5);
    expect(amounts(events, e12)).toEqual([100, 40]);
    expect(amounts(events, e11)).toEqual([20]);
    expect(amounts(events, e10)).toEqual([10]);
    expect(amounts(events, e9)).toEqual([]);
    expect(amounts(events, lonely)).toEqual([]);
  });

  it('all reaches every enemy on the map', () => {
    const { sim } = setup([flat40({ shape: 'all' })]);
    const target = spawnEnemy(sim, 'dummy', 12);
    const far = spawnEnemy(sim, 'dummy', 28);
    const events = run(sim, 0.5);
    expect(amounts(events, target)).toEqual([100, 40]);
    expect(amounts(events, far)).toEqual([40]);
  });
});

describe('enemy statuses', () => {
  it('stun stops an enemy for its duration, scaled by stun power', () => {
    const { sim } = setup([onHit([{ do: 'stun', area: TARGET, seconds: 0.5 }]), { kind: 'stat', mods: [{ stat: 'stunPower', add: 1 }] }]);
    const walker = spawnEnemy(sim, 'walker', 12);
    run(sim, DT); // the walker moves one step, then the hero's first attack stuns it for 0.5 * 2 seconds
    expect(walker.stun).toBeCloseTo(1);
    const distAfterHit = walker.dist;
    run(sim, 0.9);
    expect(walker.dist).toBeCloseTo(distAfterHit);
    run(sim, 0.2); // the stun ends 1 second after the hit; the next attack has already stunned it again
    expect(walker.stun).toBeGreaterThan(0.5);
  });

  it('bosses ignore stun and knockback, elites take half', () => {
    const { sim } = setup([
      onHit([
        { do: 'stun', area: { shape: 'all' }, seconds: 2 },
        { do: 'knockback', area: { shape: 'all' }, cells: 2 },
      ]),
    ]);
    const regular = spawnEnemy(sim, 'dummy', 12);
    const elite = spawnEnemy(sim, 'elite', 11);
    const boss = spawnEnemy(sim, 'boss', 10);
    run(sim, DT);
    expect([regular.stun, elite.stun, boss.stun]).toEqual([2, 1, 0]);
    expect([regular.dist, elite.dist, boss.dist]).toEqual([10, 10, 10]);
    expect(regular.x).toBe(10.5);
  });

  it('knockback never pushes an enemy before the start of the path', () => {
    const { sim } = setup([onHit([{ do: 'knockback', area: { shape: 'all' }, cells: 50 }])]);
    spawnEnemy(sim, 'dummy', 12);
    const other = spawnEnemy(sim, 'dummy', 3);
    run(sim, DT);
    expect(other.dist).toBe(0);
    expect(other.x).toBe(0.5);
  });

  describe('limits that keep crowd control from holding an enemy for good', () => {
    const withLimits = (limits: Partial<Content['balance']['crowdControl']>): Partial<Content> => {
      const balance = tinyContent().balance;
      return { balance: { ...balance, crowdControl: { ...balance.crowdControl, ...limits } } };
    };
    // 2 second stuns from a hero that attacks once per second: without limits the walker never moves again.
    const stunner: PassiveEffect[] = [onHit([{ do: 'stun', area: TARGET, seconds: 1 }]), { kind: 'stat', mods: [{ stat: 'stunPower', add: 1 }] }];

    it('an unbroken stun is capped, and a grace follows in which stuns do nothing', () => {
      const { sim } = setup(stunner, { content: withLimits({ stunCap: 1.5, stunGrace: 1 }) });
      const walker = spawnEnemy(sim, 'walker', 10);
      run(sim, DT); // hit at 0 s: stunned, but only for the cap of 1.5 s
      expect(walker.stun).toBeCloseTo(1.5);
      const held = walker.dist;
      run(sim, 1.2); // hit at 1 s cannot extend the stun past the cap
      expect(walker.dist).toBeCloseTo(held);
      expect(walker.stun).toBeCloseTo(0.3);
      run(sim, 1.2); // stun over at 1.5 s; the hit at 2 s falls into the grace and does nothing
      expect(walker.stun).toBe(0);
      expect(walker.dist - held).toBeGreaterThan(0.8);
      run(sim, 0.7); // grace over at 2.5 s; the hit at 3 s stuns again
      expect(walker.stun).toBeGreaterThan(0);
    });

    it('a knockback needs the enemy to walk past the spot of its last one', () => {
      const pusher: PassiveEffect[] = [onHit([{ do: 'knockback', area: TARGET, cells: 1 }])];
      const after = (limits: Partial<Content['balance']['crowdControl']>): number => {
        const { sim } = setup(pusher, { content: withLimits(limits) });
        const walker = spawnEnemy(sim, 'walker', 11, 1_000_000);
        run(sim, 4);
        return walker.dist;
      };
      // Gap 0: the walker must get back to the spot it was pushed from, so every second hit pushes it.
      const pushedOften = after({ knockbackGap: 0 });
      expect(pushedOften).toBeLessThan(13.1);
      // Gap of 5 cells: pushed once at 11, then free until 16, which is outside the hero's reach.
      expect(after({ knockbackGap: 5 })).toBeGreaterThan(pushedOften + 0.9);
    });

    it('the strongest stun and knockback team cannot stop an enemy from crossing the lane', () => {
      const pin: PassiveEffect[] = [
        ...stunner,
        onHit([
          { do: 'stun', area: { shape: 'all' }, seconds: 5 },
          { do: 'knockback', area: { shape: 'all' }, cells: 5 },
        ]),
      ];
      const { sim } = setup(pin, { content: withLimits({ stunCap: 1, stunGrace: 0.5, knockbackGap: 1 }) });
      spawnEnemy(sim, 'walker', 0, 1_000_000_000);
      const events = run(sim, 400);
      expect(events.some((e) => e.type === 'leak')).toBe(true);
    });
  });

  it('slow reduces speed, the strongest slow counts, and it wears off', () => {
    const speedOf = (innate: PassiveEffect[], enemyId = 'walker'): number => {
      const { sim } = setup(innate);
      const walker = spawnEnemy(sim, enemyId, 8);
      run(sim, DT); // first attack applies the slow
      const from = walker.dist;
      run(sim, 0.6);
      return (walker.dist - from) / 0.6;
    };
    const slowBy = (value: number, seconds = 5): PassiveEffect => onHit([{ do: 'status', area: TARGET, status: 'slow', value, seconds }]);
    expect(speedOf([])).toBeCloseTo(1);
    expect(speedOf([slowBy(0.4)])).toBeCloseTo(0.6);
    expect(speedOf([slowBy(0.4), slowBy(0.25)])).toBeCloseTo(0.6); // one hero: its strongest slow
    expect(speedOf([slowBy(0.95)])).toBeCloseTo(0.3); // capped at 70%
    expect(speedOf([slowBy(0.4, 0.3)])).toBeCloseTo(0.8); // half of the 0.6 s window is slowed

    // Bosses take half the slow.
    const content = tinyContent({ innate: [slowBy(0.4)] });
    content.enemies.push({ ...content.enemies.find((e) => e.id === 'boss')!, id: 'walking-boss', speed: 1 });
    const sim = createSim(content, 1);
    fieldHero(sim, 'tester', 10, 0);
    startEmptyWave(sim);
    const boss = spawnEnemy(sim, 'walking-boss', 8);
    run(sim, DT);
    const from = boss.dist;
    run(sim, 0.6);
    expect((boss.dist - from) / 0.6).toBeCloseTo(0.8);
  });

  it('shred lowers armor, even below zero', () => {
    const { sim } = setup([onHit([{ do: 'status', area: { shape: 'all' }, status: 'shred', value: 40, seconds: 5 }])]);
    const armored = spawnEnemy(sim, 'armored', 12);
    // First hit: 100 - 30 armor. Later hits: 100 - (30 - 40).
    expect(amounts(run(sim, 1.5), armored)).toEqual([70, 110]);
  });

  it('mark raises all damage taken', () => {
    const { sim } = setup([onHit([{ do: 'status', area: TARGET, status: 'mark', value: 0.5, seconds: 5 }])]);
    const enemy = spawnEnemy(sim, 'dummy', 12);
    expect(amounts(run(sim, 1.5), enemy)).toEqual([100, 150]);
  });

  it('burn deals its damage per second over time, ignores armor and credits the hero', () => {
    const { sim, hero } = setup([onHit([{ do: 'burn', area: { shape: 'all' }, amount: { flat: 10, ap: 0.2 }, seconds: 2 }], { every: 100 })]);
    hero.counters[0] = 99; // the next hit is the hundredth: burn once, then never again in this test
    spawnEnemy(sim, 'dummy', 12);
    const armored = spawnEnemy(sim, 'armored', 28); // out of attack range, burned by the `all` area
    const events = run(sim, 3);
    const ticks = hitsOn(events, armored, 'burn');
    // 20 damage per second for 2 seconds, in half-second ticks, armor ignored.
    expect(ticks.map((e) => e.amount)).toEqual([10, 10, 10, 10]);
    expect(ticks[0]).toMatchObject({ heroUid: hero.uid, splash: true });
    expect(armored.statuses).toEqual([]);
    expect(armored.damageBy[hero.uid]).toBe(40);
  });

  it('a burn can kill and the kill counts for its hero', () => {
    const { sim, hero } = setup([onHit([{ do: 'burn', area: { shape: 'all' }, amount: { flat: 30 }, seconds: 2 }], { every: 100 })]);
    hero.counters[0] = 99;
    spawnEnemy(sim, 'dummy', 12);
    const weak = spawnEnemy(sim, 'weak', 28);
    const events = run(sim, 1);
    expect(weak.hp).toBeLessThanOrEqual(0);
    expect(events).toContainEqual(expect.objectContaining({ type: 'kill', heroUid: hero.uid, enemyId: weak.id }));
    expect(sim.state.enemies.includes(weak)).toBe(false);
  });
});

describe('hero-side actions', () => {
  it('buff: timed modifiers that refresh, stack up to a cap and expire', () => {
    const { sim, hero } = setup([
      onHit([{ do: 'buff', who: 'self', mods: [{ stat: 'damage', add: 10 }], seconds: 1.5, maxStacks: 3 }]),
    ]);
    const enemy = spawnEnemy(sim, 'dummy', 12);
    const events = run(sim, 4.5); // 5 attacks
    // The buff lands after each hit: +10, +20, then capped at +30.
    expect(amounts(events, enemy)).toEqual([100, 110, 120, 130, 130]);
    expect(hero.buffs).toHaveLength(1);
    expect(hero.buffs[0]).toMatchObject({ stacks: 3 });

    // Out of targets, the buff runs out and the stats return to base.
    enemy.dist = 28;
    enemy.x = 28.5;
    run(sim, 2);
    expect(hero.buffs).toEqual([]);
    expect(hero.stats.damage).toBe(100);
  });

  it('an allies buff reaches heroes within its radius, the caster included', () => {
    const content = tinyContent({
      innate: [onHit([{ do: 'buff', who: 'allies', radius: 2, mods: [{ stat: 'range', add: 1 }], seconds: 5 }])],
    });
    content.heroes.push({ ...content.heroes[0]!, id: 'bystander', innate: [], attack: { type: 'light', baseDamage: 1, baseSpeed: 1, range: 0.1 } });
    const sim = createSim(content, 1);
    const caster = fieldHero(sim, 'tester', 10, 0);
    const near = fieldHero(sim, 'bystander', 11, 0);
    startEmptyWave(sim);
    spawnEnemy(sim, 'dummy', 12);
    run(sim, 0.5);
    expect(caster.stats.range).toBe(4);
    expect(near.stats.range).toBeCloseTo(1.1);
    expect(near.buffs).toHaveLength(1);

    const farSim = createSim(content, 1);
    fieldHero(farSim, 'tester', 10, 0);
    const far = fieldHero(farSim, 'bystander', 13, 0);
    startEmptyWave(farSim);
    spawnEnemy(farSim, 'dummy', 12);
    run(farSim, 0.5);
    expect(far.stats.range).toBeCloseTo(0.1);
  });

  it('buffs end with the wave', () => {
    const { sim, hero } = setup([onHit([{ do: 'buff', who: 'self', mods: [{ stat: 'damage', add: 50 }], seconds: 60 }])]);
    spawnEnemy(sim, 'weak', 12);
    run(sim, 0.5);
    expect(sim.state.phase).toBe('prep');
    expect(hero.buffs).toEqual([]);
    expect(hero.stats.damage).toBe(100);
  });

  it('mana restores mana up to the maximum, gold pays gold', () => {
    const { sim, hero } = setup([onHit([{ do: 'mana', amount: 30 }, { do: 'gold', amount: 3 }])]);
    spawnEnemy(sim, 'dummy', 12);
    hero.mana = 0;
    const goldBefore = sim.state.gold;
    run(sim, DT);
    expect(hero.mana).toBeCloseTo(30 + 10 * DT); // plus one step of regeneration
    expect(sim.state.gold).toBe(goldBefore + 3);
    expect(sim.state.stats.goldEarned).toBe(3);
    hero.mana = 90;
    run(sim, 1);
    expect(hero.mana).toBe(100);
  });

  it('grow adds a permanent stat bonus up to its cap', () => {
    const { sim, hero } = setup([onHit([{ do: 'grow', stat: 'damage', add: 4, cap: 10 }])]);
    const enemy = spawnEnemy(sim, 'dummy', 12);
    const events = run(sim, 4.5);
    expect(amounts(events, enemy)).toEqual([100, 104, 108, 110, 110]);
    expect(Object.values(hero.grown)).toEqual([{ stat: 'damage', add: 10 }]);
    // Permanent: it survives the end of the wave.
    enemy.hp = 1;
    run(sim, 1);
    expect(sim.state.phase).toBe('prep');
    expect(hero.stats.damage).toBe(110);
  });

  it('a kill trigger with `every` grows on every Nth kill only (Iron Oath, Swift Quiver)', () => {
    const everyThirdKill: PassiveEffect = { kind: 'trigger', on: 'kill', every: 3, actions: [{ do: 'grow', stat: 'damage', add: 5, cap: 20 }] };
    const { sim, hero } = setup([everyThirdKill]);
    const grown = () => Object.values(hero.grown).reduce((sum, g) => sum + (g.add ?? 0), 0);
    // Seven one-HP enemies on one spot (the wave ends with the last); the hero kills one a second.
    for (let i = 0; i < 7; i++) spawnEnemy(sim, 'dummy', 12, 1);
    const afterKill: number[] = [];
    for (let i = 0; i < 400 && afterKill.length < 7; i++) {
      step(sim);
      for (const e of drainEvents(sim)) if (e.type === 'kill') afterKill.push(grown());
    }
    // Kills 1 to 7: +5 on the 3rd and the 6th, nothing in between.
    expect(afterKill).toEqual([0, 0, 5, 5, 5, 10, 10]);
  });
});

describe('auras', () => {
  const auraContent = (self?: boolean): Content => {
    const content = tinyContent({ innate: [{ kind: 'aura', radius: 2, mods: [{ stat: 'damage', mul: 0.5 }], self }] });
    content.heroes.push({ ...content.heroes[0]!, id: 'friend', innate: [] });
    return content;
  };

  it('reaches heroes within the radius and follows every move', () => {
    const sim = createSim(auraContent(), 1);
    const owner = fieldHero(sim, 'tester', 10, 0);
    const friend = fieldHero(sim, 'friend', 12, 0);
    expect(owner.stats.damage).toBe(150);
    expect(friend.stats.damage).toBe(150);

    dispatch(sim, { type: 'placeHero', heroUid: friend.uid, col: 13, row: 0 });
    expect(friend.stats.damage).toBe(100);
    dispatch(sim, { type: 'placeHero', heroUid: friend.uid, col: 10, row: 2 });
    expect(friend.stats.damage).toBe(150);

    // A benched owner gives nothing; a benched hero receives nothing.
    dispatch(sim, { type: 'benchHero', heroUid: owner.uid });
    expect(owner.stats.damage).toBe(100);
    expect(friend.stats.damage).toBe(100);
    // Placed again she starts unfinished, and gives nothing until the Builder finishes her.
    dispatch(sim, { type: 'placeHero', heroUid: owner.uid, col: 10, row: 0 });
    expect(friend.stats.damage).toBe(100);
    finishHeroes(sim);
    expect(friend.stats.damage).toBe(150);
    dispatch(sim, { type: 'sellHero', heroUid: owner.uid });
    expect(friend.stats.damage).toBe(100);
  });

  it('can exclude its owner', () => {
    const sim = createSim(auraContent(false), 1);
    const owner = fieldHero(sim, 'tester', 10, 0);
    const friend = fieldHero(sim, 'friend', 11, 0);
    expect(owner.stats.damage).toBe(100);
    expect(friend.stats.damage).toBe(150);
  });
});

describe('active talents', () => {
  const bolt = (over: Partial<Extract<TalentDef['effects'][number], { kind: 'active' }>> = {}): TalentDef => ({
    id: 'tester.bolt',
    name: 'Bolt',
    kind: 'active',
    effects: [{ kind: 'active', cooldown: 4, mana: 60, target: 'first', actions: [{ do: 'damage', area: TARGET, amount: { ap: 2 } }], ...over }],
  });
  const quiet: PassiveEffect = { kind: 'stat', mods: [{ stat: 'damage', add: -100 }, { stat: 'manaRegen', add: -10 }] };

  it('casts on its own when mana, cooldown and a target allow it', () => {
    const { sim, hero } = setup([], { talents: [bolt()] });
    const enemy = spawnEnemy(sim, 'dummy', 12);
    expect(hero.mana).toBe(100);
    const events = run(sim, DT);
    expect(events).toContainEqual({ type: 'abilityCast', heroUid: hero.uid, talentId: 'tester.bolt', slot: 0, targetId: enemy.id, x: 12.5, y: 1.5 });
    expect(amounts(events, enemy, 'ability')).toEqual([100]); // 2 x 50 ability power
    expect(hitsOn(events, enemy, 'ability')[0]).toMatchObject({ splash: true });
    expect(hero.mana).toBe(40);
    expect(hero.slotCooldowns[0]).toBe(4);

    // Mana regenerates 10 per second: the second cast waits for the 4 s cooldown.
    const later = run(sim, 4.2);
    expect(later.filter((e) => e.type === 'abilityCast')).toHaveLength(1);
  });

  it('waits for mana', () => {
    const { sim, hero } = setup([quiet], { talents: [bolt({ cooldown: 0.1 })] });
    spawnEnemy(sim, 'dummy', 12);
    hero.mana = 100;
    const events = run(sim, 3);
    // 100 mana, no regeneration: one cast of 60, then it cannot pay again.
    expect(events.filter((e) => e.type === 'abilityCast')).toHaveLength(1);
    expect(hero.mana).toBeCloseTo(40);
  });

  it('does not cast without a target in cast range, and `range` overrides the attack range', () => {
    const { sim, hero } = setup([], { talents: [bolt()] });
    spawnEnemy(sim, 'dummy', 16);
    expect(run(sim, 1).filter((e) => e.type === 'abilityCast')).toEqual([]);
    expect(hero.mana).toBe(100);

    const long = setup([], { talents: [bolt({ range: 8 })] });
    spawnEnemy(long.sim, 'dummy', 16);
    expect(run(long.sim, DT).filter((e) => e.type === 'abilityCast')).toHaveLength(1);
  });

  it('target rules: first, strongest, cluster and self', () => {
    const cast = (target: 'first' | 'strongest' | 'cluster' | 'self'): { events: SimEvent[]; enemies: EnemyState[]; hero: HeroState } => {
      const actions: Action[] =
        target === 'self'
          ? [{ do: 'damage', area: { shape: 'nova', radius: 1.2 }, amount: { flat: 33 } }]
          : [{ do: 'damage', area: TARGET, amount: { flat: 33 } }];
      const { sim, hero } = setup([quiet], { talents: [bolt({ target, actions })] });
      const enemies = [
        spawnEnemy(sim, 'dummy', 12.8), // furthest along
        spawnEnemy(sim, 'dummy', 11, 20_000), // most HP
        spawnEnemy(sim, 'dummy', 8.5), // three close together
        spawnEnemy(sim, 'dummy', 8.2),
        spawnEnemy(sim, 'dummy', 7.9),
        spawnEnemy(sim, 'dummy', 10.2), // right below the hero
      ];
      return { events: run(sim, DT), enemies, hero };
    };
    const hitIndex = (r: ReturnType<typeof cast>): number[] =>
      r.enemies.flatMap((e, i) => (amounts(r.events, e, 'ability').length > 0 ? [i] : []));

    expect(hitIndex(cast('first'))).toEqual([0]);
    expect(hitIndex(cast('strongest'))).toEqual([1]);
    expect(hitIndex(cast('cluster'))).toEqual([2]); // the pack of three; ties go to the one furthest along
    const self = cast('self');
    expect(hitIndex(self)).toEqual([5]);
    expect(self.events.find((e) => e.type === 'abilityCast')).toMatchObject({ targetId: null, x: 10.5, y: 0.5 });
  });

  it('focus fire also aims first-target actives', () => {
    const { sim } = setup([quiet], { talents: [bolt()] });
    const front = spawnEnemy(sim, 'dummy', 12);
    const back = spawnEnemy(sim, 'dummy', 9);
    dispatch(sim, { type: 'setFocus', enemyId: back.id });
    const events = run(sim, DT);
    expect(amounts(events, back, 'ability')).toHaveLength(1);
    expect(amounts(events, front)).toEqual([]);
  });

  it('a cast trigger fires after a cast', () => {
    const { sim, hero } = setup([{ kind: 'trigger', on: 'cast', actions: [{ do: 'mana', amount: 25 }] }], { talents: [bolt()] });
    spawnEnemy(sim, 'dummy', 12);
    run(sim, DT);
    expect(hero.mana).toBe(100 - 60 + 25);
  });

  it('refills mana and readies every active at the start of a wave', () => {
    const { sim, hero } = setup([quiet], { talents: [bolt()] });
    const enemy = spawnEnemy(sim, 'dummy', 12);
    run(sim, DT);
    expect(hero.mana).toBeLessThan(100);
    enemy.hp = 0;
    sim.state.enemies = [];
    spawnEnemy(sim, 'weak', 28, 1);
    sim.state.enemies[0]!.hp = 0;
    run(sim, DT);
    expect(sim.state.phase).toBe('prep');
    startEmptyWave(sim);
    expect(hero.mana).toBe(hero.stats.maxMana);
    expect(hero.slotCooldowns).toEqual([0, 0, 0, 0]);
  });
});

describe('item passives use the same vocabulary', () => {
  it('an equipped item adds its stats and its passive, and loses both when unequipped', () => {
    const blade: ItemDef = {
      id: 'test-blade',
      name: 'Test Blade',
      rarity: 'rare',
      mods: [{ stat: 'damage', add: 20 }],
      passive: onHit([{ do: 'damage', area: TARGET, amount: { flat: 11 } }]),
    };
    const sim = createSim(tinyContent({}, { items: [blade] }), 1);
    const hero = fieldHero(sim, 'tester', 10, 0);
    const item = grantItem(sim, 'test-blade');
    expect(dispatch(sim, { type: 'equipItem', itemUid: item.uid, heroUid: hero.uid })).toEqual({ ok: true });
    expect(hero.stats.damage).toBe(120);
    startEmptyWave(sim);
    const enemy = spawnEnemy(sim, 'dummy', 12);
    expect(amounts(run(sim, 0.5), enemy)).toEqual([120, 11]);

    // Items may change hands during a wave.
    expect(dispatch(sim, { type: 'unequipItem', heroUid: hero.uid, slot: 0 })).toEqual({ ok: true });
    expect(hero.stats.damage).toBe(100);
    expect(amounts(run(sim, 1), enemy)).toEqual([100]);
  });

  it('a benched hero keeps its items but takes no part in the wave', () => {
    const sim = createSim(tinyContent(), 1);
    const hero = grantHero(sim, 'tester');
    startEmptyWave(sim);
    const enemy = spawnEnemy(sim, 'dummy', 12);
    expect(amounts(run(sim, 1), enemy)).toEqual([]);
    expect(hero.col).toBe(-1);
  });
});
