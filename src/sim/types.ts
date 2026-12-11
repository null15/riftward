/**
 * Shared types for the simulation: content definitions (filled in by src/data),
 * runtime state, commands (input) and events (output).
 *
 * Units: distances are in map cells, time is in seconds, speeds in cells/second.
 */

// ---------- content definitions ----------

export type Attribute = 'str' | 'agi' | 'int';
export type Attributes = Record<Attribute, number>;
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export interface HeroDef {
  id: string;
  name: string;
  /** Class name shown under the hero name, for example "Blade Dancer". */
  title: string;
  primary: Attribute;
  rarity: Rarity;
  baseAttributes: Attributes;
  /** Attribute gain per hero level. */
  growth: Attributes;
  attack: {
    baseDamage: number;
    /** Attacks per second before Agility is applied. */
    baseSpeed: number;
    range: number;
    /** Extra hit on every other enemy near the target. Damage = abilityPower * apRatio. */
    splash?: { radius: number; apRatio: number };
    /** Chance per hit to stun. Duration scales with the hero's stun power (Strength). Bosses are immune. */
    stun?: { chance: number; seconds: number };
  };
  /** Render hints. The sim ignores them. */
  visual: { color: string };
}

export type EnemyKind = 'regular' | 'elite' | 'boss';

export interface EnemyDef {
  id: string;
  name: string;
  kind: EnemyKind;
  hp: number;
  speed: number;
  /** Flat damage reduction per hit. */
  armor: number;
  /** Gold paid on kill. */
  bounty: number;
  /** XP paid on kill, split between heroes by damage share. */
  xp: number;
  /** Base HP lost when this enemy reaches the citadel. */
  leak: number;
  /** A leak of this enemy loses the run outright (bosses). */
  endsRun: boolean;
  /** Cost against the wave threat budget. Unused for elites and bosses. */
  threat: number;
  /** First wave (1-based) in which the generator may use this enemy. */
  minWave: number;
  /** Render hints. The sim ignores them. */
  visual: { color: string; scale: number };
}

export interface MapDef {
  id: string;
  cols: number;
  rows: number;
  /** Ordered path cells as [col, row]. Consecutive cells must be orthogonal neighbours. */
  path: ReadonlyArray<readonly [number, number]>;
  /**
   * Cells a hero may stand on, as [col, row], chosen by the map designer.
   * Without this list every cell that touches the path is buildable.
   */
  spots?: ReadonlyArray<readonly [number, number]>;
}

export interface BalanceDef {
  baseHp: number;
  startGold: number;
  levelCap: number;
  /** XP needed for level n+1 = round(xpBase * xpGrowth^(n-1)). */
  xpBase: number;
  xpGrowth: number;
  baseCrit: number;
  critCap: number;
  critMultiplier: number;
  /** A hit never deals less than this after armor. */
  minDamage: number;
  attr: {
    damagePerPrimary: number;
    attackSpeedPerAgi: number;
    critPerAgi: number;
    stunPowerPerStr: number;
    abilityPowerPerInt: number;
  };
  waveClearGold: { base: number; perWave: number };
}

export interface WaveCurveDef {
  totalWaves: number;
  /** Threat budget for wave n = base + linear*n + quadratic*n^2. */
  budget: { base: number; linear: number; quadratic: number };
  /** Enemy HP multiplier for wave n = 1 + linear*(n-1) + quadratic*(n-1)^2. */
  hpGrowth: { linear: number; quadratic: number };
  /** Waves (1-based) where an elite joins mid-wave. */
  eliteWaves: number[];
  /** Waves (1-based) where a boss arrives with a reduced regular wave. */
  bossWaves: number[];
  finalWave: number;
  eliteId: string;
  bossId: string;
  finalBossId: string;
  /** Share of the normal budget that accompanies a boss. */
  bossWaveBudgetFactor: number;
  /** Seconds between two spawns inside a group. */
  spawnInterval: { min: number; max: number };
  /** Pause in seconds between two groups. */
  groupGap: number;
}

export interface Content {
  heroes: HeroDef[];
  enemies: EnemyDef[];
  map: MapDef;
  balance: BalanceDef;
  waves: WaveCurveDef;
}

// ---------- generated waves ----------

export type WaveKind = 'normal' | 'elite' | 'boss' | 'final';

export interface WaveSpawn {
  /** Seconds after the wave started. */
  t: number;
  enemyId: string;
}

export interface WaveDef {
  /** 1-based wave number. */
  number: number;
  kind: WaveKind;
  hpMult: number;
  /** Sorted by t. */
  spawns: WaveSpawn[];
}

// ---------- derived hero stats ----------

export interface HeroStats extends Attributes {
  damage: number;
  /** Attacks per second. */
  attackSpeed: number;
  range: number;
  critChance: number;
  critMultiplier: number;
  abilityPower: number;
  /** Multiplier on stun durations. */
  stunPower: number;
}

export type StatKey = keyof HeroStats;

/**
 * One bonus to one stat. `add` is applied first, then `mul` as an additive
 * percentage (0.1 = +10%). Items and talents will feed these into
 * deriveHeroStats; nothing else may change hero stats.
 */
export interface StatModifier {
  stat: StatKey;
  add?: number;
  mul?: number;
}

// ---------- runtime state ----------

export type Phase = 'prep' | 'combat' | 'won' | 'lost';
export type GameSpeed = 1 | 2 | 3;

export interface HeroState {
  uid: number;
  defId: string;
  col: number;
  row: number;
  level: number;
  /** XP towards the next level. */
  xp: number;
  /** Seconds until the next attack. */
  cooldown: number;
  /** Focus-fire order for this hero only. Falls back to the global order. */
  focusId: number | null;
  stats: HeroStats;
  waveDamage: number;
  waveKills: number;
  waveTopHit: number;
  totalDamage: number;
  totalKills: number;
}

export interface EnemyState {
  id: number;
  defId: string;
  hp: number;
  maxHp: number;
  /** Distance travelled along the path, in cells. */
  dist: number;
  /** Distance one step earlier, for render interpolation. */
  prevDist: number;
  x: number;
  y: number;
  /** Seconds of stun left. */
  stun: number;
  /** Damage dealt per hero uid, used to split XP. */
  damageBy: Record<number, number>;
}

/** Plain data only: JSON.stringify(state) is a complete, comparable snapshot. */
export interface SimState {
  tick: number;
  rng: number;
  phase: Phase;
  /** Waves started so far. During combat this is the current wave number (1-based). */
  wave: number;
  /** Seconds since the current wave started. */
  waveTime: number;
  /** Index of the next entry in the current wave's spawn list. */
  spawnCursor: number;
  gold: number;
  baseHp: number;
  speed: GameSpeed;
  /** Focus-fire order for every hero without an order of their own. */
  focusId: number | null;
  nextId: number;
  heroes: HeroState[];
  enemies: EnemyState[];
}

// ---------- commands (input) ----------

export type Command =
  /** Puts a hero on a build tile. A hero that is already on the field moves there (prep phase only). */
  | { type: 'placeHero'; heroId: string; col: number; row: number }
  | { type: 'startWave' }
  /** Focus fire. With heroUid the order is for that hero, without it for all heroes. null clears it. */
  | { type: 'setFocus'; enemyId: number | null; heroUid?: number }
  | { type: 'setSpeed'; speed: GameSpeed };

export type CommandResult = { ok: true } | { ok: false; reason: string };

// ---------- events (output) ----------

export interface WaveMvp {
  heroUid: number;
  heroId: string;
  damage: number;
  kills: number;
  topHit: number;
}

export type SimEvent =
  | { type: 'waveStart'; wave: number; kind: WaveKind }
  | { type: 'damage'; heroUid: number; enemyId: number; amount: number; crit: boolean; splash: boolean; x: number; y: number }
  | { type: 'kill'; heroUid: number; enemyId: number; enemyDefId: string; gold: number; x: number; y: number }
  | { type: 'leak'; enemyId: number; enemyDefId: string; hpLost: number; baseHp: number }
  | { type: 'levelUp'; heroUid: number; level: number }
  | { type: 'waveEnd'; wave: number; gold: number; mvp: WaveMvp | null }
  | { type: 'runWon' }
  | { type: 'runLost'; wave: number; reason: 'baseDestroyed' | 'bossLeaked' };
