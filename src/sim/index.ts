/** Public surface of the simulation. Renderer, UI and tools import from here. */
export { DT, TICK_RATE, createSim, dispatch, drainEvents, step, type Sim } from './sim';
export { enemyModsFor, findHero, type EnemyMods } from './core';
export { xpNeeded } from './heroes';
export { buildMap, pointAt, tileKey, type MapRuntime } from './map';
export { deriveHeroStats, xpToNext } from './stats';
export { RARITIES, nextRarity, oddsAtWave } from './rarity';
export { buildWaves, spawnHp, waveBudget } from './waves';
export {
  commandPrice,
  dropChance,
  movePrice,
  trainPrice,
  upcomingWaves,
  waveMakeup,
  type WaveMakeup,
  type WaveMakeupEntry,
} from './economy';
export { finishHeroes, runHeadless, type HeadlessOptions, type HeadlessResult } from './headless';
export { WORK_REACH, isFinished } from './builder';
export { portalSlots, type PortalSlotView } from './contracts';
export { ARMOR_TYPES, ATTACK_TYPES, attacksResistedBy, attacksStrongAgainst, damageMultiplier, strongAgainst, weakAgainst } from './matchups';
export type * from './types';
