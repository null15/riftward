import type { Sim } from './core';
import { createHero, placeHero, recomputeAllStats } from './heroes';
import { giveItem } from './items';
import { pointAt } from './map';
import { dispatch } from './sim';
import type { ArmorType, AttackType, Content, EnemyDef, EnemyState, HeroDef, HeroState, ItemInstance } from './types';

/**
 * Shortcuts for tests only: they skip the shop so a test can set up the exact
 * heroes and items it needs. The game and the balance bot must use commands.
 */

/** Puts a hero on the bench for free. */
export function grantHero(sim: Sim, heroId: string): HeroState {
  const hero = createHero(sim, heroId);
  sim.events = [];
  return hero;
}

/** Puts an item in the stash for free, at item level 1 and without affixes, so a test knows its stats. */
export function grantItem(sim: Sim, itemId: string): ItemInstance {
  const item = giveItem(sim, itemId, 'drop', 1, []);
  sim.events = [];
  return item;
}

export function grantGold(sim: Sim, amount: number): void {
  sim.state.gold += amount;
}

export interface Cell {
  col: number;
  row: number;
}

/**
 * The map's hero tiles, best first: the tile that sees the most road within
 * `reach` cells leads, and of two equal tiles the one nearer the rift. Tests
 * take their tiles from here instead of writing coordinates, so they survive
 * a new map.
 */
export function heroTiles(sim: Sim, reach = 2): Cell[] {
  const { cols } = sim.map.def;
  const point = { x: 0, y: 0 };
  const scored = [...sim.map.buildTiles].map((key) => {
    const cell = { col: key % cols, row: Math.floor(key / cols) };
    let seen = 0;
    let first = Infinity;
    for (let d = 0; d <= sim.map.length; d += 0.5) {
      pointAt(sim.map, d, point);
      if (Math.hypot(point.x - (cell.col + 0.5), point.y - (cell.row + 0.5)) > reach) continue;
      seen += 1;
      if (first === Infinity) first = d;
    }
    return { cell, seen, first, key };
  });
  scored.sort((a, b) => b.seen - a.seen || a.first - b.first || a.key - b.key);
  return scored.map((s) => s.cell);
}

/** A cell that is neither road nor hero tile (under a building), for tests of refused placements. */
export function plainCell(sim: Sim): Cell {
  const { cols, rows } = sim.map.def;
  for (let key = 0; key < cols * rows; key++) {
    if (!sim.map.pathTiles.has(key) && !sim.map.buildTiles.has(key)) return { col: key % cols, row: Math.floor(key / cols) };
  }
  throw new Error('plainCell: every cell is road or hero tile');
}

/**
 * Buys nothing: grants a hero and puts it on a build tile, finished (the
 * Builder's work skipped). Without a tile the hero takes the best free one
 * (see heroTiles). Raises Command for free when the field is full.
 */
export function fieldHero(sim: Sim, heroId: string, col?: number, row?: number): HeroState {
  const hero = grantHero(sim, heroId);
  if (sim.state.heroes.length >= sim.state.command) sim.state.command = sim.state.heroes.length + 1;
  let cell: Cell | undefined = col === undefined || row === undefined ? undefined : { col, row };
  cell ??= heroTiles(sim).find((t) => !sim.state.heroes.some((h) => h.col === t.col && h.row === t.row));
  if (!cell) throw new Error('fieldHero: no free hero tile');
  const result = placeHero(sim, hero.uid, cell.col, cell.row);
  if (!result.ok) throw new Error(`fieldHero: ${result.reason}`);
  hero.progress = 1;
  const builder = sim.state.builder;
  if (builder.job === hero.uid) {
    builder.job = null;
    builder.route = [];
    builder.working = false;
  }
  recomputeAllStats(sim);
  sim.events = [];
  return hero;
}

/** Starts the next wave without its generated enemies, so a test controls exactly what is on the path. */
export function startEmptyWave(sim: Sim): void {
  const s = sim.state;
  s.contracts = [];
  const result = dispatch(sim, { type: 'startWave' });
  if (!result.ok) throw new Error(`startEmptyWave: ${result.reason}`);
  s.spawns = [];
  s.enemies = [];
  sim.events = [];
}

/** Puts one enemy on the path at `dist` cells from the start. */
export function spawnEnemy(sim: Sim, enemyId: string, dist: number, hp?: number): EnemyState {
  const def = sim.enemyDefs.get(enemyId);
  if (!def) throw new Error(`unknown enemy "${enemyId}"`);
  const enemy: EnemyState = {
    id: sim.state.nextId++,
    defId: def.id,
    hp: hp ?? def.hp,
    maxHp: hp ?? def.hp,
    dist,
    prevDist: dist,
    x: 0,
    y: 0,
    stun: 0,
    stunned: 0,
    stunGrace: 0,
    pushGate: 0,
    statuses: [],
    contractId: null,
    armorType: def.armorType,
    trait: null,
    damageBy: {},
  };
  pointAt(sim.map, dist, enemy);
  sim.state.enemies.push(enemy);
  return enemy;
}

// ---------- a tiny content set with round numbers ----------

/** A damage table of ones: every attack type deals plain damage to every armour type. */
export function evenTable(): Record<AttackType, Record<ArmorType, number>> {
  const row = (): Record<ArmorType, number> => ({ unarmored: 1, light: 1, heavy: 1, spirit: 1, flying: 1, fortified: 1 });
  return { light: row(), heavy: row(), piercing: row(), arcane: row(), celestial: row() };
}

const enemy = (id: string, over: Partial<EnemyDef>): EnemyDef => ({
  id,
  name: id,
  kind: 'regular',
  armorType: over.kind === 'regular' || over.kind === undefined ? 'unarmored' : 'fortified',
  hp: 10_000,
  speed: 0,
  armor: 0,
  bounty: 1,
  xp: 0,
  leak: 1,
  endsRun: false,
  threat: 1,
  minWave: 1,
  visual: { color: '#ffffff', scale: 1 },
  ...over,
});

/**
 * Content for effect tests: a straight 30-cell path on row 1 (build tiles on
 * rows 0 and 2), enemies that stand still unless stated, and one hero "tester"
 * with 100 damage, 1 attack per second, range 3, 50 ability power, 100 mana,
 * no crits and no attribute scaling. Pass the hero's innate effects and talents.
 */
export function tinyContent(hero: Partial<HeroDef> = {}, over: Partial<Content> = {}): Content {
  const path: [number, number][] = [];
  for (let col = 0; col < 30; col++) path.push([col, 1]);
  const rarities = { common: 10, uncommon: 20, rare: 30, epic: 40, legendary: 50 };
  return {
    heroes: [
      {
        id: 'tester',
        name: 'Tester',
        title: 'Fixture',
        blurb: '',
        primary: 'str',
        rarity: 'common',
        baseAttributes: { str: 10, agi: 10, int: 10 },
        growth: { str: 0, agi: 0, int: 0 },
        attack: { type: 'light', baseDamage: 100, baseSpeed: 1, range: 3 },
        innate: [],
        talents: [],
        visual: { color: '#ffffff', fx: 'slash' },
        ...hero,
      },
    ],
    items: [],
    enemies: [
      enemy('dummy', {}),
      enemy('weak', { hp: 10 }),
      enemy('armored', { armor: 30 }),
      enemy('walker', { speed: 1 }),
      enemy('elite', { kind: 'elite', leak: 5 }),
      enemy('boss', { kind: 'boss', endsRun: true }),
    ],
    contracts: [],
    expeditions: [],
    map: { id: 'lane', cols: 30, rows: 3, path },
    balance: {
      baseHp: 20,
      startGold: 100,
      levelCap: 15,
      xpBase: 100,
      xpGrowth: 1,
      xpShared: 0,
      baseCrit: 0,
      critCap: 1,
      critMultiplier: 2,
      minDamage: 1,
      attr: {
        damagePerPrimary: 0,
        attackSpeedPerAgi: 0,
        critPerAgi: 0,
        stunPowerPerStr: 0,
        abilityPowerPerInt: 5,
        manaPerInt: 0,
        manaRegenPerInt: 0,
      },
      mana: { base: 100, regenBase: 10 },
      talentSlotLevels: [1, 4, 8, 12],
      talentOfferSize: 3,
      inventorySlots: 6,
      mergeCount: 3,
      mergeOdds: { common: { uncommon: 1 }, uncommon: { rare: 1 }, rare: { epic: 1 }, epic: { legendary: 1 } },
      burnInterval: 0.5,
      crowdControl: { slowCap: 0.7, bossSlow: 0.5, eliteFactor: 0.5, stunCap: 100, stunGrace: 0, knockbackGap: 0 },
      waveClearGold: { base: 10, perWave: 0 },
      command: { start: 10, max: 12, prices: [10, 20] },
      train: { base: 10, perLevel: 10 },
      builder: { speed: 4, finishSeconds: 2 },
      move: { base: 10, step: 15 },
      drops: { perThreat: 0, contractMult: 1, odds: { first: rarities, last: rarities } },
      damageTable: evenTable(),
      shop: {
        heroSlots: 3,
        itemSlots: 4,
        heroPrice: rarities,
        itemPrice: rarities,
        sellRefund: 0.5,
        reroll: { base: 5, step: 5 },
        heroOdds: { first: rarities, last: rarities },
        itemOdds: { first: rarities, last: rarities },
      },
      portal: { cooldowns: [2, 2, 3, 3, 4], maxLevel: 10, countPerLevel: 0, rewardPerLevel: 0, rarityUpLevels: [], perks: [] },
      expedition: { chance: { base: 0.75, perLevel: 0.1, min: 0.4, max: 0.95 }, failShare: 0.4 },
      // No affixes in the fixture: its items have exactly their own stats.
      gear: { count: { common: 0, uncommon: 0, rare: 0, epic: 0, legendary: 0 }, scale: rarities, roll: { min: 1, max: 1 }, affixes: [] },
    },
    waves: {
      totalWaves: 5,
      budget: { base: 1, linear: 0, quadratic: 0 },
      hpGrowth: { linear: 0, quadratic: 0, cubic: 0 },
      regularHp: { start: 1, until: 1 },
      xpGrowth: 0,
      bountyGrowth: 0,
      eliteWaves: [],
      bossWaves: [],
      finalWave: 99,
      eliteId: 'elite',
      bossId: 'boss',
      finalBossId: 'boss',
      bossWaveBudgetFactor: 1,
      spawnInterval: { min: 1, max: 1 },
      groupGap: 1,
      earlySpacing: { waves: 1, factor: 1 },
      traits: [],
      traitChance: 0,
      traitFromWave: 99,
    },
    adventure: {
      maxTier: 10,
      hp: [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5],
      countPerTier: 0.5,
      rampWaves: 1,
      affixes: [],
      contractSizePerTier: 0.5,
      contractRewardPerTier: 0.5,
      contractRarityUpTier: 3,
    },
    ...over,
  };
}
