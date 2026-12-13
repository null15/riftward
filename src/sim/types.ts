import type { RunPerks } from './perks';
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
export type RarityWeights = Record<Rarity, number>;
/**
 * Matchups (DESIGN.md 3.2): every hero has one attack type and every enemy one
 * armour type. `BalanceDef.damageTable` multiplies a hero's damage, after flat
 * armor, by the pair's entry, from every source the hero owns.
 */
export type AttackType = 'light' | 'heavy' | 'piercing' | 'arcane' | 'celestial';
export type ArmorType = 'unarmored' | 'light' | 'heavy' | 'spirit' | 'flying' | 'fortified';

// ---------- effect vocabulary ----------
//
// Hero attack styles, talents and item passives are all written with the types
// in this block. A new hero, item or talent needs no code unless it needs a new
// Effect, Action or Area kind.

/** A number built from the acting hero's stats: flat + ad * damage + ap * abilityPower. */
export interface Amount {
  flat?: number;
  /** Share of the hero's attack damage. */
  ad?: number;
  /** Share of the hero's ability power. */
  ap?: number;
}

/** Which enemies an action reaches. "Target" is the enemy that was hit, killed or chosen by a cast. */
export type Area =
  | { shape: 'target' }
  /** Every enemy within `radius` of the target. */
  | { shape: 'circle'; radius: number; skipTarget?: boolean }
  /** Every enemy within `radius` of the hero. */
  | { shape: 'nova'; radius: number }
  /** A strip from the hero through the target, `length` long and `width` wide. */
  | { shape: 'line'; length: number; width: number; skipTarget?: boolean }
  /** The target, then up to `jumps` more enemies, each within `radius` of the one before. Damage is multiplied by `falloff` per jump. */
  | { shape: 'chain'; jumps: number; radius: number; falloff?: number; skipTarget?: boolean }
  /** Every enemy on the map. */
  | { shape: 'all' };

/** Timed conditions on an enemy. slow: speed share lost. shred: armor removed. mark: extra damage taken share. burn: damage per second. */
export type EnemyStatusKind = 'slow' | 'shred' | 'mark' | 'burn';

export type Action =
  | { do: 'damage'; area: Area; amount: Amount }
  /** Duration scales with the hero's stun power. Bosses are immune. */
  | { do: 'stun'; area: Area; seconds: number }
  /** Pushes enemies back along the path. Distance scales with the hero's stun power. Bosses are immune. */
  | { do: 'knockback'; area: Area; cells: number }
  | { do: 'status'; area: Area; status: 'slow' | 'shred' | 'mark'; value: number; seconds: number }
  /** Damage over time. `amount` is per second and ignores armor. */
  | { do: 'burn'; area: Area; amount: Amount; seconds: number }
  /** Timed stat modifiers on the hero, or on every hero within `radius` cells of it (the hero included). */
  | { do: 'buff'; who: 'self' | 'allies'; radius?: number; mods: StatModifier[]; seconds: number; maxStacks?: number }
  /** Restores mana to the hero. */
  | { do: 'mana'; amount: number }
  | { do: 'gold'; amount: number }
  /** Permanent stat growth for the rest of the run, up to `cap` in total from this effect. */
  | { do: 'grow'; stat: StatKey; add: number; cap: number };

export type TriggerEvent =
  /** A basic attack landed. */
  | 'hit'
  /** A basic attack landed as a critical hit. */
  | 'crit'
  /** The hero killed an enemy (attack, proc, ability or burn). */
  | 'kill'
  /** The hero cast an active talent. */
  | 'cast';

/** How an auto-cast active chooses its target among the enemies in cast range. */
export type TargetRule =
  /** The focus-fire target, otherwise the enemy furthest along the path. */
  | 'first'
  /** The enemy with the most HP left. */
  | 'strongest'
  /** The enemy with the most other enemies near it. */
  | 'cluster'
  /** No enemy target (novas and buffs). Still waits for an enemy in range, so the cast is not wasted. */
  | 'self';

export type Effect =
  /** Always-on stat modifiers. */
  | { kind: 'stat'; mods: StatModifier[] }
  /** Stat modifiers for every hero within `radius` cells. The owner is included unless `self` is false. */
  | { kind: 'aura'; radius: number; mods: StatModifier[]; self?: boolean }
  /** Runs the actions when the event happens. `chance` rolls per event, `every` fires on every Nth event. */
  | { kind: 'trigger'; on: TriggerEvent; chance?: number; every?: number; actions: Action[] }
  /** Cast automatically when the cooldown is over, the hero has the mana and the target rule finds a target. */
  | { kind: 'active'; cooldown: number; mana: number; target: TargetRule; /** Cast range in cells. Default: the hero's attack range. */ range?: number; actions: Action[] };

export type PassiveEffect = Exclude<Effect, { kind: 'active' }>;

export type TalentKind = 'passive' | 'active' | 'ultimate';

export interface TalentDef {
  /** Unique across all heroes, for example "brann.shield-slam". */
  id: string;
  name: string;
  /** Slots 1 to 3 offer passives and actives, slot 4 offers ultimates only. */
  kind: TalentKind;
  /** At most one effect may be an `active`. */
  effects: Effect[];
}

export interface HeroDef {
  id: string;
  name: string;
  /** Class name shown under the hero name, for example "Blade Dancer". */
  title: string;
  /** One line for the shop card. */
  blurb: string;
  primary: Attribute;
  /** Sets the shop price and how often the shop offers the hero. */
  rarity: Rarity;
  baseAttributes: Attributes;
  /** Attribute gain per hero level. */
  growth: Attributes;
  attack: {
    /** Her attack type: with the enemy's armour type it picks a damage multiplier (`BalanceDef.damageTable`). */
    type: AttackType;
    baseDamage: number;
    /** Attacks per second before Agility is applied. */
    baseSpeed: number;
    range: number;
  };
  /** The hero's built-in attack style (splash, cleave, chain, stun chance and so on). */
  innate: PassiveEffect[];
  /** Talent pool. Needs at least 6 non-ultimates and 4 ultimates so offers vary between runs. */
  talents: TalentDef[];
  /** Render hints. The sim ignores them. */
  visual: { color: string; fx: AttackFx };
}

/**
 * How a hero's basic attack is drawn. A render hint only: the sim resolves every
 * hit at once, whatever the look.
 * slash: a cut at the target. smash: a blow with a shock ring on the ground.
 * shot: a thin fast tracer. orb: a bolt that flies to the target and bursts.
 * beam: a wide ray that runs past the target. lightning: a jagged arc that also
 * jumps between the enemies a chain hits.
 */
export type AttackFx = 'slash' | 'smash' | 'shot' | 'orb' | 'beam' | 'lightning';

export interface ItemDef {
  id: string;
  name: string;
  rarity: Rarity;
  mods: StatModifier[];
  /** Rare and better items carry exactly one passive effect. */
  passive?: PassiveEffect;
}

export type EnemyKind = 'regular' | 'elite' | 'boss';

export interface EnemyDef {
  id: string;
  name: string;
  kind: EnemyKind;
  /** Armour type: with a hero's attack type it picks a damage multiplier (`BalanceDef.damageTable`). */
  armorType: ArmorType;
  hp: number;
  speed: number;
  /** Flat damage reduction per hit. */
  armor: number;
  /** Gold paid on kill. May be a fraction: the part below one gold is carried to the next kill. */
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
  /**
   * Item dropped into the stash on every kill: rarity weights (elites and
   * bosses). Regular enemies have no table of their own: they drop by chance
   * from `BalanceDef.drops`.
   */
  drop?: Partial<RarityWeights>;
  /** Render hints. The sim ignores them. */
  visual: { color: string; scale: number };
}

export interface MapDef {
  id: string;
  /** Name shown to the player; the id when left out. */
  name?: string;
  cols: number;
  rows: number;
  /** Ordered path cells as [col, row]. Consecutive cells must be orthogonal neighbours. */
  path: ReadonlyArray<readonly [number, number]>;
  /**
   * Width of the road in cells, 1 if left out. Each path cell is the north-west
   * corner of a square of road this wide, and enemies walk through the middle
   * of the squares. A wide road only keeps heroes further from the enemies:
   * the enemies still walk in a single line.
   */
  pathWidth?: number;
  /**
   * Clickable buildings, each on its own ground off the road: the building's id,
   * its north-west cell and its size in cells. No hero stands and the Builder
   * never walks on a building; each opens a window of the HUD (DESIGN.md,
   * "Buildings"). Every other cell off the road is ground a hero may stand on.
   */
  buildings?: ReadonlyArray<MapBuilding>;
  /**
   * The cell the Builder starts on, as [col, row]: off the road and the buildings. Without it the Builder
   * starts on the first cell that is neither.
   */
  builder?: readonly [number, number];
}

export interface MapBuilding {
  id: string;
  col: number;
  row: number;
  cols: number;
  rows: number;
}

export interface ShopDef {
  heroSlots: number;
  itemSlots: number;
  heroPrice: RarityWeights;
  itemPrice: RarityWeights;
  /** Share of the price paid back when a hero or an item is sold. */
  sellRefund: number;
  /** Cost of the nth reroll inside one prep phase = base + step * (n - 1). */
  reroll: { base: number; step: number };
  /** Rarity weights in the first and in the last wave's shop. Waves between are interpolated. */
  heroOdds: { first: RarityWeights; last: RarityWeights };
  itemOdds: { first: RarityWeights; last: RarityWeights };
}

export interface BalanceDef {
  baseHp: number;
  startGold: number;
  levelCap: number;
  /** XP needed for level n+1 = round(xpBase * xpGrowth^(n-1)). */
  xpBase: number;
  xpGrowth: number;
  /**
   * Share of every kill's XP that all heroes on the field split equally. The
   * rest goes to the heroes that damaged the enemy, by damage share.
   */
  xpShared: number;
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
    manaPerInt: number;
    manaRegenPerInt: number;
  };
  mana: { base: number; regenBase: number };
  /** Hero level that unlocks each talent slot. The last slot is the ultimate slot. */
  talentSlotLevels: number[];
  /** Cards shown per talent offer. */
  talentOfferSize: number;
  inventorySlots: number;
  /** Items of one rarity consumed by a merge. */
  mergeCount: number;
  /**
   * Rarity odds of a merge's result, by the rarity of the items merged (DESIGN.md 3.3). A rarity
   * left out cannot be merged further.
   */
  mergeOdds: Partial<Record<Rarity, Partial<RarityWeights>>>;
  /** Seconds between two damage ticks of a burn. */
  burnInterval: number;
  crowdControl: {
    /** Largest total slow on one enemy. */
    slowCap: number;
    /** Multiplier on slow strength against bosses. */
    bossSlow: number;
    /** Multiplier on stun time and knockback distance against elites. Bosses are immune. */
    eliteFactor: number;
    /** Longest unbroken stun in seconds, however many stuns are stacked on top of each other. */
    stunCap: number;
    /** Seconds after a stun ends in which the enemy cannot be stunned again. */
    stunGrace: number;
    /** Cells an enemy must walk past the spot of its last knockback before it can be knocked back again. */
    knockbackGap: number;
  };
  waveClearGold: { base: number; perWave: number };
  /**
   * Command: how many heroes may stand on the field at once. Benched heroes do
   * not count. The run starts at `start`; the nth purchase (at the Tavern,
   * between waves) costs `prices[n - 1]` and adds one, up to `max`
   * (`prices` holds max - start entries).
   */
  command: { start: number; max: number; prices: number[] };
  /** Train: gold for one hero level between waves, base + perLevel * (level - 1), up to the level cap. */
  train: { base: number; perLevel: number };
  /**
   * The Builder (DESIGN.md 3.2): it walks at `speed` cells per second and finishes a newly placed hero in
   * `finishSeconds` of work while it stands beside her.
   */
  builder: { speed: number; finishSeconds: number };
  /** Moving a hero already on the field, between waves: base + step * (her earlier moves) gold. */
  move: { base: number; step: number };
  /**
   * Item drops from regular enemies. A kill drops an item with chance
   * perThreat * threat, times `contractMult` for an enemy a portal contract
   * brought. The rarity odds run from `first` (wave 1) to `last` (the final wave).
   */
  drops: { perThreat: number; contractMult: number; odds: { first: RarityWeights; last: RarityWeights } };
  /**
   * Damage multiplier of each attack type against each armour type, applied
   * after flat armor to every hit and burn of a hero (1.5 = 50% more damage).
   */
  damageTable: Record<AttackType, Record<ArmorType, number>>;
  shop: ShopDef;
  /**
   * The Portal's slots (DESIGN.md 3.5): slot i holds contracts of difficulty i + 1, and after a
   * signed contract's wave starts it refills `cooldowns[i]` waves later.
   */
  portal: PortalDef;
  /** Expeditions (DESIGN.md 3.5, ask A27): her success chance and what a failure still brings. */
  expedition: ExpeditionRulesDef;
  /** Rolled item stats (DESIGN.md 3.3, ask A27). */
  gear: GearDef;
}

/**
 * Rolled item stats (DESIGN.md 3.3, "Rolled stats"; ask A27: "gear stats"). Every item rolls `count`
 * affixes for its rarity when it is made, each a different stat from `affixes`. An affix's value is
 * (base + perLevel * item level) * scale[rarity] * a roll between `roll.min` and `roll.max`, rounded to
 * its `step`. The item level is the wave it was made on (plus the slot level for a contract's reward,
 * plus the destination's bonus for an expedition's).
 */
export interface GearDef {
  count: RarityWeights;
  scale: RarityWeights;
  roll: { min: number; max: number };
  affixes: GearAffixDef[];
}

export interface GearAffixDef {
  stat: StatKey;
  /** 'add' gives a flat value, 'mul' a share (0.05 = +5%). */
  mode: 'add' | 'mul';
  base: number;
  perLevel: number;
  /** Relative chance to be rolled. */
  weight: number;
  /** The value is rounded to this step, and never rolls below it. */
  step: number;
}

/**
 * Success chance of an expedition = base + perLevel * (her level - the recommended level), plus the
 * destination's affinity for her, held between min and max. A failure brings `failShare` of the gold and
 * XP and no item.
 */
export interface ExpeditionRulesDef {
  chance: { base: number; perLevel: number; min: number; max: number };
  failShare: number;
  /** Points a destination adds to the chance of a hero it favours, and takes from one it shuns (ask A48). None: 0. */
  affinity?: { favoured: number; shunned: number };
}

/** What a destination favours or shuns in a hero (ask A48): her main attribute or her attack type. */
export type HeroTrait = { attribute: Attribute } | { attack: AttackType };

/**
 * A destination a hero can be sent to through the Portal between waves (DESIGN.md 3.5, ask A27). She
 * leaves the field for `waves` waves and comes back to the bench with the loot.
 */
export interface ExpeditionDef {
  id: string;
  name: string;
  /** One short line for the HUD. */
  text: string;
  /** 1 (nearest) to 4 (deepest). */
  tier: number;
  /** Portal attunement that opens it (0 = open from the start). */
  attunement: number;
  /** Waves she is away: she misses this many waves and is back in the prep phase after the last. */
  waves: number;
  /** Recommended hero level: at it her chance is `ExpeditionRulesDef.chance.base`. */
  level: number;
  gold: number;
  /** XP for her alone. */
  xp: number;
  /** Rarity weights of the item a success brings. */
  item: Partial<RarityWeights>;
  /** Added to the wave number to give the loot's item level. */
  itemLevel: number;
  /** Heroes with this trait get `ExpeditionRulesDef.affinity.favoured` more chance here (ask A48). */
  favours?: HeroTrait;
  /** Heroes with this trait get `ExpeditionRulesDef.affinity.shunned` less chance here. */
  shuns?: HeroTrait;
}

/**
 * The Portal's slot levels and attunement (DESIGN.md 3.5, ask A27). Every slot starts a run at level 1;
 * each signed contract raises its slot's level by one when its wave starts (a "use"), up to `maxLevel`.
 * The run's uses add up to the Portal's attunement, and attunement thresholds unlock the `perks` and the
 * expedition destinations (`ExpeditionDef.attunement`).
 */
export interface PortalDef {
  cooldowns: number[];
  maxLevel: number;
  /** Contract enemies: count multiplier = 1 + countPerLevel * (level - 1). */
  countPerLevel: number;
  /** Contract gold and XP: multiplier = 1 + rewardPerLevel * (level - 1). */
  rewardPerLevel: number;
  /** At each of these slot levels, item rewards are one rarity better. */
  rarityUpLevels: number[];
  perks: PortalPerkDef[];
}

/** A run-wide bonus the Portal's attunement unlocks. One optional effect per field; reached perks add up. */
export interface PortalPerkDef {
  id: string;
  name: string;
  /** Short text for the HUD. */
  text: string;
  /** Attunement (contracts used this run) that unlocks it. */
  attunement: number;
  /** Waves taken off every slot's cooldown (a slot always rests at least 1). */
  cooldown?: number;
  /** A paid contract also drops an item, rolled from the wave's drop odds. */
  spoils?: boolean;
  /** Extra share of the bounty contract enemies pay (0.5 = 50% more). */
  tithe?: number;
}

export interface WaveCurveDef {
  totalWaves: number;
  /** Threat budget for wave n = base + linear*n + quadratic*n^2. */
  budget: { base: number; linear: number; quadratic: number };
  /** Enemy HP multiplier for wave n = 1 + linear*(n-1) + quadratic*(n-1)^2 + cubic*(n-1)^3. */
  hpGrowth: { linear: number; quadratic: number; cubic: number };
  /**
   * Regular enemies get `start` times their HP on wave 1, fading in a straight
   * line to 1x on wave `until`. Early mobs take several hits; elites and bosses
   * keep the plain curve. The boost and the Adventure tier HP multiplier do not
   * stack: the larger of the two applies.
   */
  regularHp: { start: number; until: number };
  /** Kill XP multiplier for wave n = 1 + xpGrowth*(n-1), so late heroes catch up and levels keep pace with enemy HP. */
  xpGrowth: number;
  /** Kill gold multiplier for wave n = 1 + bountyGrowth*(n-1). */
  bountyGrowth: number;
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
  /** Spawns are spaced `factor` times wider in wave 1, easing to normal after `waves` waves. */
  earlySpacing: { waves: number; factor: number };
  /** Pack traits (DESIGN.md 3.6): from wave `traitFromWave` each pack of regulars gets one with chance `traitChance`. */
  traits: WaveTraitDef[];
  traitChance: number;
  traitFromWave: number;
}

/**
 * A wave trait: one pack of regular enemies in a wave is changed, drawn with the run seed. Its
 * budget cost (`threat`) keeps the wave on the threat curve: a pack of enemies that cost twice the
 * threat has half as many.
 */
export interface WaveTraitDef {
  id: string;
  name: string;
  description: string;
  /** Regular enemy ids it may apply to. */
  kinds: string[];
  /** HP multiplier. */
  hp?: number;
  /** Speed share added (0.3 = 30% faster). */
  speed?: number;
  /** Flat armor added. */
  armor?: number;
  /** The pack's armour type, in place of its kind's. */
  armorType?: ArmorType;
  /** Budget cost of each enemy of the pack, as a multiple of its kind's threat. */
  threat: number;
}

/** One optional enemy modifier per field. Affixes of a run are added together. */
export interface AffixDef {
  id: string;
  name: string;
  description: string;
  /** Flat armor added to every enemy. */
  armor?: number;
  /** Speed share added (0.15 = 15% faster). */
  speed?: number;
  /** Below `below` share of HP, enemies gain `speed` share of speed. */
  enrage?: { below: number; speed: number };
  /** Share of max HP regained per second. */
  regen?: number;
  /** Share of every stun, slow and knockback that is ignored (0.4 = 40% shorter). */
  tenacity?: number;
}

export interface AdventureDef {
  maxTier: number;
  /** Enemy HP multiplier of each tier, tier 1 first: one entry per tier up to maxTier. */
  hp: number[];
  /** Wave threat budget multiplier = 1 + countPerTier * (tier - 1). */
  countPerTier: number;
  /**
   * The tier multipliers ease in: wave n gets the share n / rampWaves of the
   * bonus, the full bonus from wave `rampWaves` on. The first minutes of a run
   * stay friendly on every tier.
   */
  rampWaves: number;
  /** From tier 2, each tier adds one of these, drawn with the run seed. */
  affixes: AffixDef[];
  /** Contract size multiplier = 1 + contractSizePerTier * (tier - 1). */
  contractSizePerTier: number;
  /** Contract gold and XP multiplier = 1 + contractRewardPerTier * (tier - 1). */
  contractRewardPerTier: number;
  /** From this tier, item rewards of contracts are one rarity better. */
  contractRarityUpTier: number;
}

/** Gold and XP rewards are `perBudget` times the wave's threat budget (`waveBudget`), so they keep pace with the waves. */
export type ContractRewardDef =
  | { kind: 'gold'; perBudget: number }
  | { kind: 'item'; rarity: Rarity }
  | { kind: 'xp'; perBudget: number };

export interface ContractDef {
  id: string;
  name: string;
  /** Portal difficulty, 1 (easiest) to 5 (hardest): a slot draws only contracts of its own difficulty. */
  difficulty: number;
  /** First wave (1-based) whose prep phase may offer this contract. */
  minWave: number;
  /** Relative chance to be offered. */
  weight: number;
  /** A named enemy, or 'regular' for one regular enemy type unlocked at that wave. */
  enemyId: string;
  /**
   * For 'regular': a share of the wave's threat budget (count = size * budget / enemy threat).
   * For a named enemy: the count.
   */
  size: number;
  reward: ContractRewardDef;
}

export interface Content {
  heroes: HeroDef[];
  items: ItemDef[];
  enemies: EnemyDef[];
  contracts: ContractDef[];
  /** Expedition destinations, nearest first. */
  expeditions: ExpeditionDef[];
  map: MapDef;
  balance: BalanceDef;
  waves: WaveCurveDef;
  adventure: AdventureDef;
}

/** Options of one run. Everything else comes from content and the seed. */
export interface SimOptions {
  /** Adventure tier, 1-based. Default 1. */
  tier?: number;
  /** Hero ids the shop may offer (the account's unlocked heroes). Default: every hero. */
  heroPool?: readonly string[];
  /** What the account's runes give this run (DESIGN.md 3.7). Default: nothing. */
  perks?: RunPerks;
}

// ---------- generated waves ----------

export type WaveKind = 'normal' | 'elite' | 'boss' | 'final';

export interface WaveSpawn {
  /** Seconds after the wave started. */
  t: number;
  enemyId: string;
  /** Set for enemies that belong to an accepted portal contract. */
  contractId?: number;
  /** Wave trait of the enemy's pack (`WaveTraitDef.id`). */
  trait?: string;
}

export interface WaveDef {
  /** 1-based wave number. */
  number: number;
  kind: WaveKind;
  /** HP multiplier of elites and bosses. */
  hpMult: number;
  /** HP multiplier of regular enemies: like hpMult, with the early boost (WaveCurveDef.regularHp) in place of the tier multiplier when larger. */
  regularHpMult: number;
  xpMult: number;
  bountyMult: number;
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
  /** Multiplier on stun durations and knockback distances. */
  stunPower: number;
  maxMana: number;
  /** Mana per second, in combat only. */
  manaRegen: number;
}

export type StatKey = keyof HeroStats;

/**
 * One bonus to one stat. `add` is applied first, then `mul` as an additive
 * percentage (0.1 = +10%). Items, talents, auras and buffs feed these into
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

export interface ItemInstance {
  uid: number;
  defId: string;
  /** Item level: the wave it was made on, plus the slot level (contracts) or the destination's bonus (expeditions). */
  level: number;
  /** Rolled affixes (DESIGN.md 3.3): stat modifiers on top of the item's own. */
  affixes: StatModifier[];
}

export interface HeroBuff {
  /** Identifies the effect and action that gave the buff, so a new application refreshes it. */
  key: number;
  mods: StatModifier[];
  /** Seconds left. */
  time: number;
  stacks: number;
}

export interface HeroState {
  uid: number;
  defId: string;
  /** Build tile. -1 while the hero sits on the bench. */
  col: number;
  row: number;
  /**
   * How far the Builder has finished her, 0 to 1. A hero placed from the bench starts at 0; below 1 she does
   * not attack, cast, give auras or earn experience. Benching resets it, a paid move keeps it.
   */
  progress: number;
  /** Paid moves on the field this run. Each makes the next one dearer. */
  moves: number;
  level: number;
  /** Levels bought with Train. XP keeps its own pace: the next level from XP needs xpToNext(level - trained). */
  trained: number;
  /** XP towards the next level. */
  xp: number;
  /** Seconds until the next attack. */
  cooldown: number;
  mana: number;
  /** Focus-fire order for this hero only. Falls back to the global order. */
  focusId: number | null;
  stats: HeroStats;
  /** Picked talent id per ability slot, null while empty. */
  talents: (string | null)[];
  /** Rolled talent offer per ability slot, null when there is none to pick. */
  offers: (string[] | null)[];
  /** Seconds until the active talent in each slot is ready. */
  slotCooldowns: number[];
  /** Inventory slots. */
  items: (ItemInstance | null)[];
  buffs: HeroBuff[];
  /** Permanent growth from `grow` actions, by effect key. */
  grown: Record<number, StatModifier>;
  /** Event counters for `every` triggers, by effect key. */
  counters: Record<number, number>;
  waveDamage: number;
  waveKills: number;
  waveTopHit: number;
  totalDamage: number;
  totalKills: number;
}

export interface EnemyStatus {
  kind: EnemyStatusKind;
  value: number;
  /** Seconds left. */
  time: number;
  /** Hero uid that applied it. One status per kind and hero; the strongest slow, shred and mark count, burns add up. */
  by: number;
  /** Burn only: seconds since the last damage tick. */
  tick: number;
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
  /** Seconds stunned without a break. Limits how long stacked stuns can hold an enemy. */
  stunned: number;
  /** Seconds left in which a new stun does nothing. */
  stunGrace: number;
  /** Path distance the enemy must reach before a knockback moves it again. */
  pushGate: number;
  statuses: EnemyStatus[];
  /** Portal contract this enemy belongs to, or null. */
  contractId: number | null;
  /** Its armour type: its kind's, unless a wave trait changed it. */
  armorType: ArmorType;
  /** The wave trait of its pack (`WaveTraitDef.id`), or null. */
  trait: string | null;
  /** Damage dealt per hero uid, used to split XP. */
  damageBy: Record<number, number>;
}

export interface ShopHeroOffer {
  heroId: string;
  price: number;
  locked: boolean;
}

export interface ShopItemOffer {
  itemId: string;
  price: number;
  locked: boolean;
  /** The item's level and affixes, rolled with the offer: the item bought is this one. */
  level: number;
  affixes: StatModifier[];
}

export interface ShopState {
  /** One entry per slot. null = sold or nothing left to offer. */
  heroes: (ShopHeroOffer | null)[];
  items: (ShopItemOffer | null)[];
  /** Rerolls bought in this prep phase. */
  rerolls: number;
  rerollCost: number;
}

export type ContractReward =
  | { kind: 'gold'; amount: number }
  | { kind: 'item'; rarity: Rarity }
  | { kind: 'xp'; amount: number };

export interface ContractState {
  id: number;
  defId: string;
  /** The Portal slot it sits in, 0 (left) to 4 (right). */
  slot: number;
  /** 1 (easiest) to 5 (hardest). */
  difficulty: number;
  /** Its slot's level when it was scaled: more enemies and a better reward per level. */
  level: number;
  enemyId: string;
  count: number;
  reward: ContractReward;
  accepted: boolean;
  /** Set during the wave when one of the contract's enemies reaches the citadel. */
  leaked: boolean;
}

export interface PortalSlotState {
  /** 1 (easiest) to 5 (hardest). */
  difficulty: number;
  /** After a signed contract: the wave whose prep phase refills the slot. 0 before any. */
  readyWave: number;
  /** 1 at run start; +1 each time a signed contract of this slot starts its wave, up to `PortalDef.maxLevel`. */
  level: number;
}

/** A hero away on an expedition (DESIGN.md 3.5, ask A27). She is in neither `heroes` nor `bench`. */
export interface ExpeditionState {
  expeditionId: string;
  hero: HeroState;
  /** The first wave she misses. */
  sentWave: number;
  /** The wave whose prep phase she is back in, on the bench. */
  returnWave: number;
}

/** Totals of the run, for the end screen and the account's lifetime stats. */
export interface RunStats {
  kills: number;
  leaks: number;
  damage: number;
  goldEarned: number;
  itemsMerged: number;
  contractsWon: number;
  contractsFailed: number;
  wavesCleared: number;
  /** Command bought at the Tavern. */
  commandBought: number;
  /** Hero levels bought with Train. */
  levelsTrained: number;
  /** Items dropped by killed enemies (regular, elite and boss). */
  itemsDropped: number;
  /** Damage dealt where the attack type is strong against the armour type (multiplier above 1). */
  strongDamage: number;
  /** Damage dealt where the armour type resists the attack type (multiplier below 1). */
  weakDamage: number;
  /** Expeditions that came back, and how many of them failed. */
  expeditions: number;
  expeditionsFailed: number;
}

/**
 * The Builder: the player's own unit. It walks the map (never through a building) and finishes heroes newly
 * placed on the field, one at a time. It also gives the focus-fire order, which is not a walk.
 */
export interface BuilderState {
  /** Position in cells: the middle of cell (c, r) is (c + 0.5, r + 0.5). */
  x: number;
  y: number;
  /** Position one step earlier, for render interpolation. */
  prevX: number;
  prevY: number;
  /** The hero it is sent to finish, or null. */
  job: number | null;
  /** Cells still to walk to, as tile keys (row * cols + col), the next first. Empty while it stands. */
  route: number[];
  /** True while it stands beside its job and works on her. */
  working: boolean;
  /**
   * The exact point a move order asked for, inside the route's last cell (ask A44: it walks to the spot clicked,
   * not the cell's middle). Absent for a walk to a hero.
   */
  dest?: { x: number; y: number };
}

/** Plain data only: JSON.stringify(state) is a complete, comparable snapshot. */
export interface SimState {
  tick: number;
  /** Leaks of this run that cost no lives so far (the Bulwark runes). */
  freeLeaksUsed: number;
  rng: number;
  /**
   * A second seeded stream, for item affixes only (DESIGN.md 3.3): rolling them never moves the main
   * stream, so shop, drop and combat rolls stay where they were before items had affixes.
   */
  gearRng: number;
  phase: Phase;
  tier: number;
  /** Ids of this run's affixes. */
  affixes: string[];
  /** Waves started so far. During combat this is the current wave number (1-based). */
  wave: number;
  /** Seconds since the current wave started. */
  waveTime: number;
  /** Spawn list of the running wave: the generated wave plus accepted contracts. */
  spawns: WaveSpawn[];
  /** Index of the next entry in `spawns`. */
  spawnCursor: number;
  gold: number;
  /** Fraction of a gold piece left over from kill bounties, below 1. */
  goldCarry: number;
  /** Command: the most heroes allowed on the field at once. */
  command: number;
  baseHp: number;
  speed: GameSpeed;
  /** Focus-fire order for every hero without an order of their own. */
  focusId: number | null;
  nextId: number;
  /** Hero ids the shop may offer in this run. */
  heroPool: string[];
  builder: BuilderState;
  /** Heroes on the field. */
  heroes: HeroState[];
  /** Owned heroes that are not on the field. */
  bench: HeroState[];
  enemies: EnemyState[];
  /** Items owned but not equipped. */
  stash: ItemInstance[];
  shop: ShopState;
  /**
   * The contracts in the Portal's slots, by slot: offers (accepted = signed for the next wave), and
   * during a wave the signed contracts of the running wave and the offers that wait unsigned.
   */
  contracts: ContractState[];
  /** The Portal's slots, left (easiest) to right (hardest). */
  portal: PortalSlotState[];
  /** The Portal's attunement: contracts used this run (signed, counted when their wave starts). */
  attunement: number;
  /** Heroes away on expeditions, in the order they were sent. */
  expeditions: ExpeditionState[];
  stats: RunStats;
}

// ---------- commands (input) ----------

/** The two halves of the shop: heroes (sold at the Tavern) and items (sold at the Armoury). */
export type ShopKind = 'hero' | 'item';

export type Command =
  /** Buys the hero in a shop slot. The hero goes to the bench. Prep phase only. */
  | { type: 'buyHero'; slot: number }
  /** Buys the item in a shop slot. The item goes to the stash. Prep phase only. */
  | { type: 'buyItem'; slot: number }
  /** Replaces every unlocked shop offer, or only the hero or item offers. Costs more each time inside one prep phase. */
  | { type: 'rerollShop'; kind?: ShopKind }
  /** A locked offer survives rerolls and carries over to the next prep phase. */
  | { type: 'lockOffer'; kind: 'hero' | 'item'; slot: number; locked: boolean }
  /**
   * Puts an owned hero on a free build tile. From the bench: any time; she starts unfinished and the Builder
   * is sent to her. From another tile: prep phase only, costs gold (see BalanceDef.move) and keeps her progress.
   */
  | { type: 'placeHero'; heroUid: number; col: number; row: number }
  /** Takes a hero off the field. Prep phase only. */
  | { type: 'benchHero'; heroUid: number }
  /** Sells a hero for part of its price. Its items return to the stash. Prep phase only. */
  | { type: 'sellHero'; heroUid: number }
  /** Moves an item from the stash into a hero's inventory. Without `slot` the first free slot is used; an occupied slot swaps. */
  | { type: 'equipItem'; itemUid: number; heroUid: number; slot?: number }
  | { type: 'unequipItem'; heroUid: number; slot: number }
  /** Merges stash items of one rarity into one random item; its rarity is rolled (BalanceDef.mergeOdds). */
  | { type: 'mergeItems'; itemUids: number[] }
  | { type: 'sellItem'; itemUid: number }
  /** Picks one card of the open offer in a hero's ability slot (0-based). */
  | { type: 'pickTalent'; heroUid: number; slot: number; talentId: string }
  /** Signs or unsigns a portal contract on offer. Between waves; any number may be signed. */
  | { type: 'setContract'; contractId: number; accepted: boolean }
  /** Buys one more Command (room for one more hero on the field). Prep phase only. */
  | { type: 'buyCommand' }
  /** Buys one level for an owned hero. Prep phase only. */
  | { type: 'trainHero'; heroUid: number }
  /**
   * Sends a hero, from the field or the bench, through the Portal to an open destination. Prep phase
   * only; one hero per destination; at least one hero stays home; she must be back before the last wave.
   */
  | { type: 'sendExpedition'; heroUid: number; expeditionId: string }
  /** Calls back a hero sent in this prep phase, before her first wave away starts. She goes to the bench. */
  | { type: 'recallExpedition'; heroUid: number }
  | { type: 'startWave' }
  /** Sends the Builder to finish an unfinished hero on the field. Its current job, if any, waits. Any phase. */
  | { type: 'builderFinish'; heroUid: number }
  /**
   * Walks the Builder to a cell. It drops its job; the hero keeps her progress. Any phase. With `x` and `y` (in
   * cells, inside that cell) it ends on that exact point instead of the cell's middle.
   */
  | { type: 'builderMove'; col: number; row: number; x?: number; y?: number }
  /** Focus fire. With heroUids the order is for those heroes, without it for all heroes. null clears it. */
  | { type: 'setFocus'; enemyId: number | null; heroUids?: number[] }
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

/** What dealt a hit. Only 'attack' is a hero's own basic attack. */
export type DamageSource = 'attack' | 'proc' | 'ability' | 'burn';
export type ItemSource = 'shop' | 'drop' | 'contract' | 'merge' | 'loadout' | 'expedition';

export type SimEvent =
  | { type: 'waveStart'; wave: number; kind: WaveKind; contracts: number }
  /**
   * `splash` is true for every hit that is not the basic attack's own hit on its
   * target (procs, abilities, burns). heroUid is 0 when the hero is gone (a burn outliving a sold hero).
   */
  | { type: 'damage'; heroUid: number; enemyId: number; amount: number; crit: boolean; splash: boolean; source: DamageSource; x: number; y: number }
  | { type: 'kill'; heroUid: number; enemyId: number; enemyDefId: string; gold: number; x: number; y: number }
  | { type: 'leak'; enemyId: number; enemyDefId: string; hpLost: number; baseHp: number }
  | { type: 'levelUp'; heroUid: number; level: number }
  | { type: 'waveEnd'; wave: number; gold: number; mvp: WaveMvp | null }
  | { type: 'runWon' }
  | { type: 'runLost'; wave: number; reason: 'baseDestroyed' | 'bossLeaked' }
  | { type: 'heroBought'; heroUid: number; heroId: string; price: number }
  /** `price` is the gold a move on the field cost, 0 from the bench. */
  | { type: 'heroPlaced'; heroUid: number; col: number; row: number; fromBench: boolean; price: number }
  /** The Builder finished a hero: from now on she fights. */
  | { type: 'heroFinished'; heroUid: number; col: number; row: number }
  | { type: 'heroBenched'; heroUid: number }
  | { type: 'heroSold'; heroUid: number; heroId: string; gold: number }
  | { type: 'shopRolled'; reroll: boolean; kind?: ShopKind }
  | { type: 'itemGained'; itemUid: number; itemId: string; source: ItemSource }
  /** `from` is the rarity of the items merged, `rarity` the rarity the roll gave the result. */
  | { type: 'itemsMerged'; consumed: number[]; itemUid: number; itemId: string; from: Rarity; rarity: Rarity }
  | { type: 'itemSold'; itemUid: number; itemId: string; gold: number }
  /** A talent offer was rolled for an ability slot (0-based). */
  | { type: 'talentOffered'; heroUid: number; slot: number }
  | { type: 'talentPicked'; heroUid: number; slot: number; talentId: string }
  /** An active talent was cast. x, y is the target enemy's position, or the hero's for self casts. */
  | { type: 'abilityCast'; heroUid: number; talentId: string; slot: number; targetId: number | null; x: number; y: number }
  /** Paid (or lost) at wave end. */
  | { type: 'contractResult'; contractId: number; success: boolean; reward: ContractReward }
  /**
   * A wave start raised the Portal's attunement past a threshold: a perk or an expedition
   * destination is open from now on. Comes before `waveStart`.
   */
  | { type: 'portalUnlocked'; attunement: number; kind: 'perk' | 'expedition'; id: string; name: string }
  /** A hero left through the Portal. She is back on the bench in the prep phase of `returnWave`. */
  | { type: 'expeditionSent'; heroUid: number; heroId: string; expeditionId: string; returnWave: number; chance: number }
  /** A hero sent in this prep phase was called back to the bench. */
  | { type: 'expeditionRecalled'; heroUid: number; heroId: string; expeditionId: string }
  /**
   * A hero came back to the bench with what she brought: gold, XP for her and on a success an item
   * (its `itemGained` event, source 'expedition', comes first). Comes after the wave's `waveEnd`.
   */
  | {
      type: 'expeditionReturned';
      heroUid: number;
      heroId: string;
      expeditionId: string;
      success: boolean;
      gold: number;
      xp: number;
      itemUid: number | null;
      itemId: string | null;
      rarity: Rarity | null;
    }
  | { type: 'commandBought'; command: number; price: number }
  /** A level bought with Train. A `levelUp` event for the same level comes first. */
  | { type: 'heroTrained'; heroUid: number; level: number; price: number }
  /**
   * A killed enemy dropped an item where it died. An `itemGained` event with
   * source 'drop' comes first. `contract` is true for an enemy a portal contract brought.
   */
  | { type: 'itemDropped'; itemUid: number; itemId: string; rarity: Rarity; enemyId: number; enemyDefId: string; contract: boolean; x: number; y: number };
