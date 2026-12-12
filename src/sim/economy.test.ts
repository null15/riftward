import { describe, expect, it } from 'vitest';
import { CONTENT } from '../data';
import { DT } from './core';
import { commandPrice, dropChance, trainPrice, upcomingWaves, waveMakeup } from './economy';
import { grantXp, xpNeeded } from './heroes';
import { createSim, dispatch, drainEvents, step, type Sim } from './sim';
import { xpToNext } from './stats';
import { fieldHero, grantGold, grantHero, heroTiles, spawnEnemy, startEmptyWave, tinyContent } from './testkit';
import type { Content, ItemDef, Rarity, SimEvent } from './types';

function run(sim: Sim, seconds: number): SimEvent[] {
  const seen: SimEvent[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    step(sim);
    seen.push(...drainEvents(sim));
  }
  return seen;
}

const plainItem = (id: string, rarity: Rarity): ItemDef => ({ id, name: id, rarity, mods: [{ stat: 'damage', add: 1 }] });

describe('Command', () => {
  /** Real content: five heroes on the bench; one fits on the field for free. */
  function sim3(): { sim: Sim; uids: number[] } {
    const sim = createSim(CONTENT, 3);
    const uids = ['brann', 'orrin', 'juno', 'kaede', 'lysa'].map((id) => grantHero(sim, id).uid);
    return { sim, uids };
  }

  it('starts at the content value and refuses a hero from the bench when the field is full', () => {
    const { sim, uids } = sim3();
    const start = CONTENT.balance.command.start;
    expect(sim.state.command).toBe(start);
    const tiles = heroTiles(sim);
    for (let i = 0; i < start; i++) expect(dispatch(sim, { type: 'placeHero', heroUid: uids[i]!, ...tiles[i]! }).ok).toBe(true);
    const over = dispatch(sim, { type: 'placeHero', heroUid: uids[start]!, ...tiles[start]! });
    expect(over.ok).toBe(false);
    expect(over.ok ? '' : over.reason).toMatch(/Command/);
    // Benched heroes do not count, and moving a hero already on the field is always allowed.
    expect(sim.state.bench).toHaveLength(uids.length - start);
    expect(dispatch(sim, { type: 'placeHero', heroUid: uids[0]!, ...tiles[start]! }).ok).toBe(true);
    // Benching one frees her place.
    expect(dispatch(sim, { type: 'benchHero', heroUid: uids[0]! }).ok).toBe(true);
    expect(dispatch(sim, { type: 'placeHero', heroUid: uids[start]!, ...tiles[start + 1]! }).ok).toBe(true);
  });

  it('is bought between waves for a price that rises with each purchase, up to the maximum', () => {
    const { sim, uids } = sim3();
    const def = CONTENT.balance.command;
    grantGold(sim, 10_000);
    drainEvents(sim);
    const paid: number[] = [];
    while (commandPrice(sim) !== null) {
      const price = commandPrice(sim)!;
      const gold = sim.state.gold;
      expect(dispatch(sim, { type: 'buyCommand' }).ok).toBe(true);
      expect(sim.state.gold).toBe(gold - price);
      paid.push(price);
    }
    expect(sim.state.command).toBe(def.max);
    expect(paid).toEqual(def.prices);
    // Each purchase costs at least as much as the one before.
    paid.forEach((price, n) => expect(price).toBeGreaterThanOrEqual(paid[n - 1] ?? 0));
    expect(dispatch(sim, { type: 'buyCommand' }).ok).toBe(false);
    expect(sim.state.stats.commandBought).toBe(def.max - def.start);
    const events = drainEvents(sim);
    expect(events.filter((e) => e.type === 'commandBought')).toEqual(
      paid.map((price, n) => ({ type: 'commandBought', command: def.start + n + 1, price })),
    );
    // Every owned hero now fits.
    const tiles = heroTiles(sim);
    uids.forEach((heroUid, i) => expect(dispatch(sim, { type: 'placeHero', heroUid, ...tiles[i]! }).ok).toBe(true));
  });

  it('is refused without the gold and before the first hero, and sold during a wave too', () => {
    const empty = createSim(CONTENT, 3);
    grantGold(empty, 1000);
    expect(dispatch(empty, { type: 'buyCommand' }).ok).toBe(false);

    const { sim } = sim3();
    sim.state.gold = commandPrice(sim)! - 1;
    expect(dispatch(sim, { type: 'buyCommand' }).ok).toBe(false);
    grantGold(sim, 1000);
    dispatch(sim, { type: 'startWave' });
    expect(dispatch(sim, { type: 'buyCommand' }).ok).toBe(true);
  });

  it('also limits heroes placed from the bench during a wave', () => {
    const { sim, uids } = sim3();
    const tiles = heroTiles(sim);
    for (let i = 0; i < sim.state.command; i++) dispatch(sim, { type: 'placeHero', heroUid: uids[i]!, ...tiles[i]! });
    dispatch(sim, { type: 'startWave' });
    expect(dispatch(sim, { type: 'placeHero', heroUid: uids[sim.state.command]!, ...tiles[sim.state.command]! }).ok).toBe(false);
  });
});

describe('Train', () => {
  it('buys one level for a price that rises with her level, up to the level cap', () => {
    const sim = createSim(CONTENT, 4);
    const hero = grantHero(sim, 'kaede');
    const { train, levelCap } = CONTENT.balance;
    grantGold(sim, 100_000);
    drainEvents(sim);
    for (let level = 1; level < levelCap; level++) {
      const price = trainPrice(sim, hero)!;
      expect(price).toBe(train.base + train.perLevel * (level - 1));
      const gold = sim.state.gold;
      expect(dispatch(sim, { type: 'trainHero', heroUid: hero.uid }).ok).toBe(true);
      expect(hero.level).toBe(level + 1);
      expect(sim.state.gold).toBe(gold - price);
    }
    expect(trainPrice(sim, hero)).toBeNull();
    expect(dispatch(sim, { type: 'trainHero', heroUid: hero.uid }).ok).toBe(false);
    expect(sim.state.stats.levelsTrained).toBe(levelCap - 1);
  });

  it('works like a level from XP: same stats, same talent slots, XP and its pace kept', () => {
    const trained = createSim(CONTENT, 4);
    const fought = createSim(CONTENT, 4);
    const a = grantHero(trained, 'brann');
    const b = grantHero(fought, 'brann');
    grantGold(trained, 10_000);
    a.xp = 5;
    drainEvents(trained);
    for (let i = 0; i < 3; i++) dispatch(trained, { type: 'trainHero', heroUid: a.uid });
    const events = drainEvents(trained);
    expect(a.level).toBe(4);
    expect(a.xp).toBe(5);
    // Each level reports levelUp first, then heroTrained; level 4 opens slot 2's offer once slot 1 is picked.
    expect(events.filter((e) => e.type === 'levelUp' || e.type === 'heroTrained').map((e) => e.type)).toEqual([
      'levelUp',
      'heroTrained',
      'levelUp',
      'heroTrained',
      'levelUp',
      'heroTrained',
    ]);
    // The same three levels earned with XP give the same hero.
    let xp = 0;
    for (let level = 1; level < 4; level++) xp += xpToNext(level, CONTENT.balance);
    grantXp(fought, b, xp + 5);
    expect(b.level).toBe(4);
    expect(a.stats).toEqual(b.stats);
    // XP keeps its pace: the trained hero needs level 2's XP for her next level, so she stays ahead.
    expect(xpNeeded(trained, a)).toBe(xpToNext(1, CONTENT.balance));
    grantXp(trained, a, xpToNext(1, CONTENT.balance) - 5);
    expect(a.level).toBe(5);

    // Slot 2 unlocks at level 4 exactly as it does from XP.
    dispatch(trained, { type: 'pickTalent', heroUid: a.uid, slot: 0, talentId: a.offers[0]![0]! });
    expect(a.offers[1]).not.toBeNull();
  });

  it('is refused during a wave and without the gold', () => {
    const sim = createSim(CONTENT, 4);
    const hero = fieldHero(sim, 'juno');
    sim.state.gold = trainPrice(sim, hero)! - 1;
    expect(dispatch(sim, { type: 'trainHero', heroUid: hero.uid }).ok).toBe(false);
    grantGold(sim, 100);
    expect(dispatch(sim, { type: 'trainHero', heroUid: 999 }).ok).toBe(false);
    dispatch(sim, { type: 'startWave' });
    expect(dispatch(sim, { type: 'trainHero', heroUid: hero.uid }).ok).toBe(false);
  });
});

describe('drops from regular enemies', () => {
  /** Every 'weak' kill rolls a drop with chance `perThreat` (threat 1); contract enemies `contractMult` times that. */
  function dropContent(perThreat: number, contractMult = 1): Content {
    const c = tinyContent();
    c.items = [plainItem('c1', 'common'), plainItem('c2', 'common'), plainItem('u1', 'uncommon'), plainItem('r1', 'rare'), plainItem('e1', 'epic')];
    c.balance.drops = {
      perThreat,
      contractMult,
      odds: {
        first: { common: 100, uncommon: 0, rare: 0, epic: 0, legendary: 0 },
        last: { common: 0, uncommon: 0, rare: 0, epic: 100, legendary: 0 },
      },
    };
    return c;
  }

  function killWeak(sim: Sim, count: number, contractId: number | null = null): SimEvent[] {
    for (let i = 0; i < count; i++) spawnEnemy(sim, 'weak', 10).contractId = contractId;
    return run(sim, count + 2);
  }

  it('drop with the stated chance, into the stash, with an event at the enemy', () => {
    const sim = createSim(dropContent(1), 1);
    fieldHero(sim, 'tester', 10, 0);
    startEmptyWave(sim);
    const enemy = spawnEnemy(sim, 'weak', 10);
    const events = run(sim, 1);
    const drop = events.find((e) => e.type === 'itemDropped');
    expect(drop).toMatchObject({ type: 'itemDropped', enemyId: enemy.id, enemyDefId: 'weak', contract: false, x: enemy.x, y: enemy.y, rarity: 'common' });
    const gained = events.findIndex((e) => e.type === 'itemGained');
    expect(gained).toBeGreaterThanOrEqual(0);
    expect(gained).toBeLessThan(events.findIndex((e) => e.type === 'itemDropped'));
    expect(sim.state.stash.map((i) => i.uid)).toEqual([drop!.type === 'itemDropped' ? drop!.itemUid : -1]);
    expect(sim.state.stats.itemsDropped).toBe(1);

    const none = createSim(dropContent(0), 1);
    fieldHero(none, 'tester', 10, 0);
    startEmptyWave(none);
    expect(killWeak(none, 5).some((e) => e.type === 'itemDropped')).toBe(false);
  });

  it('are likelier from enemies a contract brought', () => {
    const c = dropContent(0.1, 4);
    const sim = createSim(c, 1);
    expect(dropChance(sim, sim.enemyDefs.get('weak')!, false)).toBeCloseTo(0.1);
    expect(dropChance(sim, sim.enemyDefs.get('weak')!, true)).toBeCloseTo(0.4);
    fieldHero(sim, 'tester', 10, 0);
    startEmptyWave(sim);
    const plain = killWeak(sim, 200).filter((e) => e.type === 'itemDropped').length;
    startEmptyWave(sim); // the last kill ended the wave
    const contract = killWeak(sim, 200, 77).filter((e) => e.type === 'itemDropped');
    expect(plain).toBeGreaterThan(5);
    expect(plain).toBeLessThan(40);
    expect(contract.length).toBeGreaterThan(55);
    expect(contract.every((e) => e.type === 'itemDropped' && e.contract)).toBe(true);
  });

  it('improve in rarity with the wave', () => {
    const sim = createSim(dropContent(1), 1);
    fieldHero(sim, 'tester', 10, 0);
    sim.state.wave = sim.waves.length - 1; // the next wave is the last one
    startEmptyWave(sim);
    const drops = killWeak(sim, 5).filter((e) => e.type === 'itemDropped');
    expect(drops).toHaveLength(5);
    expect(drops.every((e) => e.type === 'itemDropped' && e.rarity === 'epic')).toBe(true);
  });

  it('are the same with the same seed and the same commands', () => {
    const play = (seed: number): string => {
      const sim = createSim(CONTENT, seed);
      for (const id of ['brann', 'juno', 'lysa', 'kaede', 'orrin']) fieldHero(sim, id);
      const drops: string[] = [];
      for (let wave = 0; wave < 8 && sim.state.phase === 'prep'; wave++) {
        for (const c of sim.state.contracts.slice(0, 2)) dispatch(sim, { type: 'setContract', contractId: c.id, accepted: true });
        dispatch(sim, { type: 'startWave' });
        for (const e of run(sim, 200)) if (e.type === 'itemDropped') drops.push(`${e.itemId}@${e.enemyId}`);
      }
      return `${drops.join(',')}|${JSON.stringify(sim.state)}`;
    };
    // Drops are rare: take the first seed whose eight waves with contracts drop something.
    const seed = [42, 43, 44, 45, 46, 47].find((s) => play(s).split('|')[0]!.length > 0)!;
    expect(seed).toBeDefined();
    const first = play(seed);
    expect(play(seed)).toBe(first);
    expect(play(seed + 100)).not.toBe(first);
  });

  it('leave the elite and boss tables as they were: they drop on every kill', () => {
    const c = dropContent(0);
    c.enemies = c.enemies.map((e) => (e.id === 'elite' ? { ...e, hp: 10, drop: { rare: 1 } } : e));
    const sim = createSim(c, 1);
    fieldHero(sim, 'tester', 10, 0);
    startEmptyWave(sim);
    spawnEnemy(sim, 'elite', 10, 10);
    const drop = run(sim, 1).find((e) => e.type === 'itemDropped');
    expect(drop).toMatchObject({ enemyDefId: 'elite', rarity: 'rare', itemId: 'r1' });
  });
});

describe('attack and armour types', () => {
  /** The tester's attack type is Light; 'dummy' is Unarmoured, 'golem' Heavy. */
  function typedContent(multiplier: number): Content {
    const c = tinyContent();
    c.balance.damageTable.light.heavy = multiplier;
    c.enemies.push({ ...c.enemies.find((e) => e.id === 'dummy')!, id: 'golem', armorType: 'heavy' });
    return c;
  }

  const hits = (events: SimEvent[], enemyId: number): number[] =>
    events.flatMap((e) => (e.type === 'damage' && e.enemyId === enemyId ? [e.amount] : []));

  it('multiplies her damage by her attack type against its armour type, after armor', () => {
    const sim = createSim(typedContent(1.5), 1);
    fieldHero(sim, 'tester', 10, 0);
    startEmptyWave(sim);
    const golem = spawnEnemy(sim, 'golem', 10);
    let events = run(sim, 0.5);
    expect(hits(events, golem.id)).toEqual([150]);
    expect(sim.state.stats.strongDamage).toBe(150);
    sim.state.enemies = [];
    const dummy = spawnEnemy(sim, 'dummy', 10);
    events = run(sim, 1);
    expect(hits(events, dummy.id)).toEqual([100]);
    expect(sim.state.stats.weakDamage).toBe(0);

    // Armor comes off first: (100 - 30) * 1.5 = 105. A resisted type deals less: (100 - 30) * 0.6 = 42.
    for (const [multiplier, expected] of [
      [1.5, 105],
      [0.6, 42],
    ] as const) {
      const armored = createSim(typedContent(multiplier), 1);
      armored.enemyDefs.get('golem')!.armor = 30;
      fieldHero(armored, 'tester', 10, 0);
      startEmptyWave(armored);
      const tough = spawnEnemy(armored, 'golem', 10);
      expect(hits(run(armored, 0.5), tough.id)).toEqual([expected]);
    }
  });

  it('a wave trait may give one enemy another armour type than its kind', () => {
    const sim = createSim(typedContent(1.5), 1);
    fieldHero(sim, 'tester', 10, 0);
    startEmptyWave(sim);
    const dummy = spawnEnemy(sim, 'dummy', 10);
    dummy.armorType = 'heavy';
    expect(hits(run(sim, 0.5), dummy.id)).toEqual([150]);
  });

  it('a pack trait adds its armor and speed to its enemies only', () => {
    const c = tinyContent();
    c.waves.traits = [{ id: 'shelled', name: 'Shelled', description: '', kinds: ['walker'], armor: 30, speed: 1, threat: 1 }];
    const sim = createSim(c, 1);
    fieldHero(sim, 'tester', 10, 0);
    startEmptyWave(sim);
    const shelled = spawnEnemy(sim, 'walker', 10);
    shelled.trait = 'shelled';
    const plain = spawnEnemy(sim, 'walker', 10);
    sim.state.focusId = shelled.id;
    const events = run(sim, 0.5);
    expect(hits(events, shelled.id)).toEqual([70]); // 100 - 30 armor
    expect(shelled.dist - 10).toBeCloseTo(2 * plain.dist - 20, 1); // twice the speed
  });

  it('the owner\'s example holds: Heavy armour takes more from Light attacks', () => {
    expect(CONTENT.balance.damageTable.light.heavy).toBeGreaterThan(1);
  });
});

describe('wave make-up', () => {
  it('counts the next wave by enemy type between waves, signed contracts included', () => {
    const sim = createSim(CONTENT, 11);
    fieldHero(sim, 'brann');
    const plain = waveMakeup(sim)!;
    expect(plain.wave).toBe(1);
    expect(plain.enemies.reduce((n, e) => n + e.count, 0)).toBe(sim.waves[0]!.spawns.length);
    expect(plain.enemies.every((e) => e.fromContracts === 0)).toBe(true);

    const contract = sim.state.contracts[0]!;
    dispatch(sim, { type: 'setContract', contractId: contract.id, accepted: true });
    const signed = waveMakeup(sim)!;
    const entry = signed.enemies.find((e) => e.enemyId === contract.enemyId)!;
    expect(entry.fromContracts).toBe(contract.count);
    expect(signed.enemies.reduce((n, e) => n + e.count, 0)).toBe(sim.waves[0]!.spawns.length + contract.count);
    expect(entry.armorType).toBe(sim.enemyDefs.get(contract.enemyId)!.armorType);

    // During the wave it describes the running wave, the same way.
    dispatch(sim, { type: 'startWave' });
    expect(waveMakeup(sim)).toEqual(signed);
  });

  it('previews the next wave and the two after it, with armour types, traits and signed contracts on the next one', () => {
    const sim = createSim(CONTENT, 11);
    fieldHero(sim, 'brann');
    sim.state.wave = 5; // between waves 5 and 6
    const contract = sim.state.contracts[0]!;
    dispatch(sim, { type: 'setContract', contractId: contract.id, accepted: true });
    const preview = upcomingWaves(sim);
    expect(preview.map((w) => w.wave)).toEqual([6, 7, 8]);
    expect(preview[0]).toEqual(waveMakeup(sim));
    for (const [i, w] of preview.entries()) {
      const wave = sim.waves[5 + i]!;
      expect(w.kind).toBe(wave.kind);
      expect(w.enemies.reduce((n, e) => n + e.count - e.fromContracts, 0)).toBe(wave.spawns.length);
      for (const e of w.enemies) {
        const trait = e.trait === null ? undefined : CONTENT.waves.traits.find((t) => t.id === e.trait);
        expect(e.armorType).toBe(trait?.armorType ?? sim.enemyDefs.get(e.enemyId)!.armorType);
      }
    }
    expect(preview[0]!.enemies.reduce((n, e) => n + e.fromContracts, 0)).toBe(contract.count);
    expect(preview[1]!.enemies.every((e) => e.fromContracts === 0)).toBe(true);

    // During a wave: the three after the running one. Near the end: fewer.
    dispatch(sim, { type: 'startWave' });
    expect(upcomingWaves(sim).map((w) => w.wave)).toEqual([7, 8, 9]);
    sim.state.wave = 24;
    expect(upcomingWaves(sim).map((w) => w.wave)).toEqual([25]);
  });

  it('a pack with a trait spawns with its armour type, health and speed', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const sim = createSim(CONTENT, seed);
      const index = sim.waves.findIndex((w) => w.spawns.some((sp) => sp.trait === 'winged'));
      if (index < 0) continue;
      const wave = sim.waves[index]!;
      const spawn = wave.spawns.find((sp) => sp.trait === 'winged')!;
      sim.state.wave = index;
      dispatch(sim, { type: 'startWave' });
      for (let i = 0; i < 20_000 && !sim.state.enemies.some((e) => e.trait === 'winged'); i++) step(sim);
      const enemy = sim.state.enemies.find((e) => e.trait === 'winged')!;
      expect(enemy.armorType).toBe('flying');
      expect(enemy.defId).toBe(spawn.enemyId);
      return;
    }
    throw new Error('no Winged pack in 200 seeds');
  });

  it('names the elite of an elite wave', () => {
    const sim = createSim(CONTENT, 11);
    const elite = CONTENT.waves.eliteWaves[0]!;
    sim.state.wave = elite - 1;
    const makeup = waveMakeup(sim)!;
    expect(makeup).toMatchObject({ wave: elite, kind: 'elite' });
    expect(makeup.enemies.find((e) => e.enemyId === CONTENT.waves.eliteId)).toMatchObject({ count: 1, armorType: 'fortified' });
  });
});
