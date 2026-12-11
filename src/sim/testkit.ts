import type { Sim } from './core';
import { createHero, placeHero } from './heroes';
import { giveItem } from './items';
import { pointAt } from './map';
import { dispatch } from './sim';
import type { Content, EnemyDef, EnemyState, HeroDef, HeroState, ItemInstance } from './types';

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

/** Puts an item in the stash for free. */
export function grantItem(sim: Sim, itemId: string): ItemInstance {
  const item = giveItem(sim, itemId, 'drop');
  sim.events = [];
  return item;
}

export function grantGold(sim: Sim, amount: number): void {
  sim.state.gold += amount;
}

/** Buys nothing: grants a hero and puts it on a build tile. */
export function fieldHero(sim: Sim, heroId: string, col: number, row: number): HeroState {
  const hero = grantHero(sim, heroId);
  const result = placeHero(sim, hero.uid, col, row);
  if (!result.ok) throw new Error(`fieldHero: ${result.reason}`);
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
    statuses: [],
    contractId: null,
    damageBy: {},
  };
  pointAt(sim.map, dist, enemy);
  sim.state.enemies.push(enemy);
  return enemy;
}

// ---------- a tiny content set with round numbers ----------

const enemy = (id: string, over: Partial<EnemyDef>): EnemyDef => ({
  id,
  name: id,
  kind: 'regular',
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
        attack: { baseDamage: 100, baseSpeed: 1, range: 3 },
        innate: [],
        talents: [],
        visual: { color: '#ffffff' },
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
      burnInterval: 0.5,
      crowdControl: { slowCap: 0.7, bossSlow: 0.5, eliteFactor: 0.5 },
      waveClearGold: { base: 10, perWave: 0 },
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
      maxContracts: 2,
      contractOffers: 3,
    },
    waves: {
      totalWaves: 5,
      budget: { base: 1, linear: 0, quadratic: 0 },
      hpGrowth: { linear: 0, quadratic: 0, cubic: 0 },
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
    },
    adventure: {
      maxTier: 10,
      hpPerTier: 0.5,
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
