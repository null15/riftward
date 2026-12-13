/** Public surface of the simulation. Renderer, UI and tools import from here. */
export { DT, TICK_RATE, createSim, dispatch, drainEvents, step, type Sim } from './sim';
export { enemyModsFor, findHero, type EnemyMods } from './core';
export { statsWith, xpNeeded } from './heroes';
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
export { awayAt, drawExpeditions, expeditionAffinity, expeditionBlocker, expeditionChance, expeditionReturnWave, hasTrait, runExpedition } from './expeditions';
export { finishHeroes, runHeadless, type HeadlessOptions, type HeadlessResult } from './headless';
export { WORK_REACH, isFinished } from './builder';
export { contractTithe, portalSlots, portalUnlocks, reachedPerks, slotCooldown, type PortalSlotView, type PortalUnlock } from './contracts';
export { ARMOR_TYPES, ATTACK_TYPES, attacksResistedBy, attacksStrongAgainst, damageMultiplier, strongAgainst, weakAgainst } from './matchups';
export type * from './types';
