/** Public surface of the simulation. Renderer, UI and tools import from here. */
export { DT, TICK_RATE, createSim, dispatch, drainEvents, step, type Sim } from './sim';
export { buildMap, pointAt, tileKey, type MapRuntime } from './map';
export { deriveHeroStats, xpToNext } from './stats';
export { buildWaves } from './waves';
export type * from './types';
