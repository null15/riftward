import type { RunPerks } from './perks';
import type { MapRuntime } from './map';
import type {
  AffixDef,
  CommandResult,
  Content,
  EnemyDef,
  ExpeditionDef,
  EnemyState,
  HeroDef,
  ItemDef,
  Rarity,
  SimEvent,
  SimState,
  TalentDef,
  WaveDef,
  WaveTraitDef,
} from './types';

/** Simulation steps per second of game time. */
export const TICK_RATE = 30;
/** Seconds of game time per step. */
export const DT = 1 / TICK_RATE;

/** Enemy modifiers of a run: the sum of its affixes. */
export interface EnemyMods {
  armor: number;
  /** Speed multiplier. */
  speed: number;
  enrageBelow: number;
  /** Extra speed multiplier share below `enrageBelow` HP. */
  enrageSpeed: number;
  regen: number;
  /** Multiplier on stun, slow and knockback (1 = full effect). */
  control: number;
}

/**
 * A running simulation. `state` is plain serializable data. Everything else is
 * derived from content, seed and options, and never changes during a run.
 */
export interface Sim {
  readonly content: Content;
  readonly map: MapRuntime;
  readonly tier: number;
  readonly affixes: readonly AffixDef[];
  readonly enemyMods: EnemyMods;
  /** Wave traits by id, and the enemy modifiers of a pack with each: the run's affixes plus the trait. */
  readonly traitDefs: ReadonlyMap<string, WaveTraitDef>;
  readonly traitMods: ReadonlyMap<string, EnemyMods>;
  readonly waves: readonly WaveDef[];
  readonly heroDefs: ReadonlyMap<string, HeroDef>;
  readonly talentDefs: ReadonlyMap<string, TalentDef>;
  readonly itemDefs: ReadonlyMap<string, ItemDef>;
  readonly itemsByRarity: Readonly<Record<Rarity, readonly ItemDef[]>>;
  readonly enemyDefs: ReadonlyMap<string, EnemyDef>;
  /** The run's expedition destinations (ask A48): one of each tier, drawn with the run seed, nearest first. */
  readonly expeditions: readonly ExpeditionDef[];
  /** The runes' perks for this run; `NO_PERKS` without runes. */
  readonly perks: RunPerks;
  readonly state: SimState;
  /** Events since the last drainEvents call. */
  events: SimEvent[];
}

export const OK: CommandResult = { ok: true };
export const fail = (reason: string): CommandResult => ({ ok: false, reason });

/** The modifiers that apply to one enemy: the run's affixes, plus its pack's wave trait. */
export function enemyModsFor(sim: Sim, enemy: EnemyState): EnemyMods {
  return (enemy.trait !== null && sim.traitMods.get(enemy.trait)) || sim.enemyMods;
}

/** Any owned hero, on the field or on the bench. */
export function findHero(sim: Sim, heroUid: number) {
  const s = sim.state;
  return s.heroes.find((h) => h.uid === heroUid) ?? s.bench.find((h) => h.uid === heroUid);
}

export function isOnField(sim: Sim, heroUid: number): boolean {
  return sim.state.heroes.some((h) => h.uid === heroUid);
}
