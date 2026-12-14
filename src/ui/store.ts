import type { BuildingId } from '@/data/buildings';
import type { ArmorType, AttackType, Attribute, Command, GameSpeed, Phase, Rarity, RunStats, TalentKind, WaveKind } from '@/sim';

/**
 * What the HUD shows. The app layer builds a snapshot from sim state; the UI
 * never reads the sim. The snapshot is split into sections so a panel only
 * renders again when its own section changed.
 */

export interface TopView {
  phase: Phase;
  /** Name of the map, for the place on the top bar. */
  mapName: string;
  /** Wave shown to the player: the running wave, or the next one during prep. */
  wave: number;
  totalWaves: number;
  waveKind: WaveKind;
  tier: number;
  affixes: { name: string; description: string }[];
  gold: number;
  baseHp: number;
  maxBaseHp: number;
  speed: GameSpeed;
  paused: boolean;
  /** Enemies on the path plus enemies still to spawn. */
  enemiesLeft: number;
  /** True while any focus-fire order stands. */
  focus: boolean;
  /** Owned heroes that are not on the field. A wave started with heroes on the bench is a common mistake. */
  benched: number;
  fielded: number;
  /** Talent offers waiting for a pick, over all owned heroes. */
  talentsWaiting: number;
  /** Portal contracts signed for the next wave, and the number of Portal slots (no other limit). */
  contractsSigned: number;
  contractsMax: number;
  /** Short message about the last command that failed, or a hint. */
  notice: string | null;
}

export interface ShopHeroView {
  slot: number;
  heroId: string;
  name: string;
  title: string;
  blurb: string;
  rarity: Rarity;
  primary: Attribute;
  color: string;
  price: number;
  locked: boolean;
  affordable: boolean;
}

export interface ItemView {
  uid: number;
  /** Item id (`src/data/items.ts`), for its painted icon. */
  defId: string;
  name: string;
  /** Symbol name in the HUD icon sheet. */
  icon: string;
  rarity: Rarity;
  lines: string[];
  /** Gold paid when sold from the stash. */
  sell: number;
  /** Item level (DESIGN.md 3.3): the wave it was made on, plus the slot level or the destination's bonus. */
  level: number;
  /** Its rolled affixes as short lines, for its tooltip: "+12 Damage", "+5% Attack speed". */
  affixes: string[];
}

export interface ShopItemView {
  slot: number;
  /** Item id (`src/data/items.ts`), for its painted icon. */
  defId: string;
  name: string;
  icon: string;
  rarity: Rarity;
  lines: string[];
  price: number;
  locked: boolean;
  affordable: boolean;
  /** The offer's item level and rolled affixes (the item bought is this one): "+12 Damage". */
  level: number;
  affixes: string[];
}

export interface ShopView {
  /** The shop trades between waves and during them, until the run ends. */
  open: boolean;
  heroes: (ShopHeroView | null)[];
  items: (ShopItemView | null)[];
  rerollCost: number;
  canReroll: boolean;
}

export interface RosterHeroView {
  uid: number;
  heroId: string;
  name: string;
  rarity: Rarity;
  primary: Attribute;
  color: string;
  level: number;
  onField: boolean;
  /** On the field but not finished by the Builder yet: her progress 0 to 1. Null when finished or benched. */
  progress: number | null;
  /** A talent offer waits for a pick. */
  talentReady: boolean;
  waveDamage: number;
  waveKills: number;
}

/** A hero away on an expedition (ask A27): off the field and the bench until she returns. */
export interface AwayHeroView {
  uid: number;
  heroId: string;
  name: string;
  color: string;
  level: number;
  expeditionId: string;
  /** The destination's name. */
  destination: string;
  /** She is back on the bench in the prep phase of this wave. */
  returnWave: number;
  /** Waves still to end before she is back (1 = she returns after the coming or running wave). */
  wavesLeft: number;
  /** Her chance of success, 0 to 1. */
  chance: number;
  /** She was sent in this prep phase and may still be called back. */
  canRecall: boolean;
}

export interface RosterView {
  heroes: RosterHeroView[];
  /** Heroes away on expeditions, in the order they left. */
  away: AwayHeroView[];
  selectedUid: number | null;
  /** Heroes on the field picked together with a drag box; two or more, or empty. */
  groupUids: number[];
  /** Hero waiting for a tile click, or null. */
  placingUid: number | null;
  /** Largest wave damage among the heroes, for the damage bars. */
  topDamage: number;
}

export interface TalentSlotView {
  slot: number;
  unlockLevel: number;
  ultimate: boolean;
  /** locked: level too low. waiting: an earlier slot must be picked first. offer: cards wait. picked: has a talent. */
  state: 'locked' | 'waiting' | 'offer' | 'picked';
  name: string | null;
  kind: TalentKind | null;
  lines: string[];
  /** Picked actives: seconds until ready, 0 when ready. */
  cooldown: number;
}

export interface HeroView {
  uid: number;
  heroId: string;
  name: string;
  title: string;
  rarity: Rarity;
  primary: Attribute;
  color: string;
  onField: boolean;
  level: number;
  levelCap: number;
  xp: number;
  xpNeeded: number;
  mana: number;
  maxMana: number;
  attributes: { key: Attribute; label: string; value: number }[];
  stats: { label: string; value: string }[];
  /** The eight numbers on the hero card, in reading order (left column then right, row by row); `hi` marks the primary attribute. */
  card: {
    label: string;
    value: string;
    hi: boolean;
    /** A small second number after the value: what items and talents add to an attribute, a critical hit's multiplier. */
    extra?: string;
    /** What the number means, shown on hover. */
    tip: TipLine[];
  }[];
  innate: string[];
  talents: TalentSlotView[];
  items: (ItemView | null)[];
  /** Moving, benching and selling are for the prep phase. */
  prep: boolean;
  sellValue: number;
  /** Unfinished on the field: her progress 0 to 1 and what the Builder does about her. Null when finished or benched. */
  finish: { progress: number; state: FinishState } | null;
  /** Gold for her next move on the field, null on the bench (placing from the bench is free). */
  movePrice: number | null;
  /** She can be moved now: between waves, with the gold. */
  canMove: boolean;
}

/** working: the Builder stands beside her and works. walking: it is on its way to her. waiting: it is busy elsewhere or idle. */
export type FinishState = 'working' | 'walking' | 'waiting';

/** The Builder: the player's unit that gives the focus-fire order (src/render/builder.ts). */
export interface BuilderView {
  selected: boolean;
  /** Focus fire is armed: the next click on an enemy gives the order. */
  targeting: boolean;
  /** Name of the enemy under the standing order, or null. */
  focus: string | null;
  /** The hero it is sent to finish, or null when idle. */
  job: { name: string; progress: number; working: boolean } | null;
  /** Unfinished heroes on the field it is not working on. */
  waiting: string[];
}

/** The enemy the player clicked: what it is, how tough it is and what is on it right now. */
export interface EnemyView {
  id: number;
  /** Its kind, for its icon. */
  defId: string;
  /** A signed Portal contract brought it. */
  pact: boolean;
  name: string;
  /** Regular, Elite or Boss. */
  kind: string;
  color: string;
  hp: number;
  maxHp: number;
  /** Numbers in the stat well; each explains itself on hover. */
  stats: { label: string; value: string; tip: TipLine[] }[];
  /** Its armour type (this pack's, if a wave trait changed it) with the damage table's column for it (ask A17). */
  armor: { type: ArmorType; name: string; tip: TipLine[] };
  /** Its pack's wave trait, or null. */
  trait: { name: string; description: string } | null;
  /** Plain sentences about what makes it special. */
  traits: string[];
  /** Effects on it now, with seconds left. */
  statuses: string[];
  /** Every hero without an order of her own is focusing it. */
  focus: boolean;
}

export interface StashView {
  items: ItemView[];
  /** One entry per rarity that has enough items for a merge, lowest rarity first; `uids` are its weakest items. */
  merges: { rarity: Rarity; into: Rarity; uids: number[]; odds: { rarity: Rarity; chance: number }[] }[];
  mergeCount: number;
  /** Selected hero that an item click equips, or null. */
  equipTo: { uid: number; name: string; free: boolean } | null;
}

export interface TalentPickView {
  heroUid: number;
  /** Her def id (for her art) and colour. */
  heroId: string;
  color: string;
  heroName: string;
  heroLevel: number;
  /** Her main attribute and class, under her name. */
  primary: Attribute;
  title: string;
  slot: number;
  ultimate: boolean;
  cards: TalentCardView[];
  /** Other offers waiting after this one. */
  more: number;
  /** Her talent slots in order, for the path along the bottom: what each holds or when it opens. */
  path: TalentPathView[];
}

/** One slot on the talent path: picked (with its talent), the one being picked now, or still to come. */
export interface TalentPathView {
  level: number;
  state: 'picked' | 'now' | 'waiting' | 'locked';
  ultimate: boolean;
  name: string | null;
  kind: TalentKind | null;
}

/** A stat a talent changes, as she has it now and as she would with the talent (or while its buff lasts). */
export interface TalentStatView {
  label: string;
  /** An `Icon` name. */
  icon: string;
  before: string;
  after: string;
  /** Seconds, when the change lasts only while a buff does. */
  seconds: number | null;
}

/** One talent card of a pick, in parts (ask A10): when it acts and what it costs, then what it does. */
export interface TalentCardView {
  id: string;
  name: string;
  kind: TalentKind;
  /** The whole text, as a tooltip shows it. */
  lines: string[];
  /** When the card's main effect acts: "On hit", "Every 3rd hit", "Cast", "Always on", "Aura". */
  when: string;
  /** Mana cost and cooldown in seconds of an active; the chance of a trigger, 0 to 1. */
  mana: number | null;
  cooldown: number | null;
  chance: number | null;
  /** What each effect does; an effect that acts at another moment than the main one keeps its lead-in. A plain stat
   * bonus is left out: `stats` shows it. */
  text: string[];
  /** The stats it changes, before and after (round 5 mockup `07-talent`). */
  stats: TalentStatView[];
}

export interface ContractView {
  id: number;
  /** Its Portal slot, 0 (left) to 4 (right), and its difficulty, 1 (easiest) to 5 (hardest). */
  slot: number;
  difficulty: number;
  name: string;
  /** The enemy kind it adds, for its icon. */
  enemyId: string;
  enemyName: string;
  enemyKind: 'regular' | 'elite' | 'boss';
  count: number;
  reward: string;
  /** The reward in a few words for a Portal card: "+24 gold", "+30 XP each", "Rare item". */
  rewardShort: string;
  rewardKind: 'gold' | 'xp' | 'item';
  /** The item's rarity for an item reward, else null. */
  rewardRarity: Rarity | null;
  accepted: boolean;
  leaked: boolean;
  /** Its slot's level when it was offered (ask A27): more enemies and a better reward per level. */
  level: number;
}

/** One Portal slot (DESIGN.md 3.5, ask A18), left (easiest) to right (hardest). */
export interface PortalSlotView {
  slot: number;
  /** 1 (easiest) to 5 (hardest): the HUD's difficulty mark. */
  difficulty: number;
  /** The contract in the slot, or null while it cools down. */
  contract: ContractView | null;
  /** Prep phases until an empty slot refills (1 = before the wave after next); 0 while it holds a contract. */
  readyIn: number;
  /** The wave whose prep phase refills an empty slot; 0 while it holds a contract. */
  readyWave: number;
  /** Waves the slot rests after its contract is signed, counted from the start of that wave. */
  cooldown: number;
  /** The slot's level (ask A27), 1 at run start, +1 each time its contract's wave starts, up to `maxLevel`. */
  level: number;
  maxLevel: number;
}

/** One expedition destination (ask A27), sent to from the Portal. */
export interface ExpeditionView {
  id: string;
  name: string;
  /** One short flavour line. */
  text: string;
  /** 1 (nearest) to 4 (deepest). */
  tier: number;
  /** Attunement that opens it, and whether it is open. */
  attunement: number;
  unlocked: boolean;
  /** Waves she is away. */
  waves: number;
  /** Recommended hero level. */
  level: number;
  gold: number;
  /** XP for her. */
  xp: number;
  /** The item a success brings: each rarity's chance, 0 to 1. */
  items: { rarity: Rarity; chance: number }[];
  /** The reward in a few words: "40 gold, 80 XP, item". */
  reward: string;
  /** Gold and XP share a failure still brings (no item). */
  failShare: number;
  /** The hero there now, or null. */
  away: { uid: number; heroId: string; name: string; returnWave: number; chance: number; affinity: ExpeditionAffinityView } | null;
  /** Why nobody can be sent now, or null when somebody can. */
  blocker: string | null;
  /** She would be back in the prep phase of this wave if sent now. */
  returnWave: number;
  /** Every hero at home (field, then bench) and her chance here, 0 to 1. */
  chances: { uid: number; name: string; level: number; chance: number; affinity: ExpeditionAffinityView }[];
  /** What the destination favours in a hero (ask A48): a clear bonus to her chance. Null: nothing. */
  favours: HeroTraitView | null;
  /** What it shuns: a penalty to her chance. Null: nothing. */
  shuns: HeroTraitView | null;
  /** Chance points a favoured hero gains here and a shunned one loses, 0 to 1 (0.15 = 15 points). */
  favouredBonus: number;
  shunnedPenalty: number;
}

/** How a destination sees a hero (ask A48): it favours her, shuns her, or neither. */
export type ExpeditionAffinityView = 'favoured' | 'shunned' | 'neutral';

/** A hero trait a destination favours or shuns (ask A48): a main attribute or an attack type. */
export interface HeroTraitView {
  kind: 'attribute' | 'attack';
  /** The attribute ('str', 'agi', 'int') or the attack type ('light', 'heavy' and so on). */
  id: string;
  /** Short label: "Strength", "Arcane attack". */
  label: string;
  /** Symbol name in the HUD icon sheet. */
  icon: string;
}

/** One attunement threshold of the Portal (ask A27): a perk or an expedition destination. */
export interface PortalUnlockView {
  /** Attunement (contracts used this run) that unlocks it. */
  attunement: number;
  kind: 'perk' | 'expedition';
  id: string;
  name: string;
  /** One short line: what the perk does, or the destination's flavour. */
  text: string;
  reached: boolean;
}

export interface ContractsView {
  /** Offers can be signed between waves, any number of them. */
  open: boolean;
  /** The number of Portal slots: there is no other limit on signing. */
  max: number;
  accepted: number;
  /** The contracts in the slots, left to right: offers, signed ones, and during a wave those that wait. */
  list: ContractView[];
  /** The five slots, left (easiest) to right (hardest), each with its contract or its cooldown (ask A18). */
  slots: PortalSlotView[];
  /** The Portal's attunement (ask A27): contracts used this run, counted when their wave starts. */
  attunement: number;
  /** Every attunement threshold, lowest first, with what it unlocks and whether it is reached. */
  unlocks: PortalUnlockView[];
  /** Expedition destinations, nearest first, open or not. */
  expeditions: ExpeditionView[];
}

export interface SummaryView {
  wave: number;
  gold: number;
  mvp: { heroId: string; name: string; title: string; color: string; damage: number; kills: number; topHit: number } | null;
  heroes: { name: string; color: string; damage: number; kills: number }[];
  contracts: { name: string; success: boolean; reward: string }[];
  leaks: number;
}

/** One hero's line on the damage meter (ask A04). */
export interface MeterRow {
  uid: number;
  heroId: string;
  name: string;
  color: string;
  /** Damage in the meter's wave. */
  wave: number;
  /** Damage per second over that wave so far. */
  dps: number;
  /** Damage over the whole run, the meter's wave included. */
  run: number;
  /** Of those, the damage to elites and bosses (ask A46). */
  bossWave: number;
  bossRun: number;
}

/**
 * The damage meter (owner, 2026-12-12, asks A03 and A04): every owned hero's damage and DPS this wave, and her
 * damage over the run. It replaces the after-wave summary window, so nothing needs closing between waves.
 */
export interface MeterView {
  open: boolean;
  tab: 'wave' | 'run';
  /** The wave the Wave tab counts: the running one in combat, the last one between waves; 0 before wave 1. */
  wave: number;
  /** True while that wave is running. */
  live: boolean;
  /** Seconds of that wave so far. */
  seconds: number;
  rows: MeterRow[];
  waveTotal: number;
  runTotal: number;
  bossWaveTotal: number;
  bossRunTotal: number;
}

export interface AccountView {
  level: number;
  xp: number;
  xpNeeded: number;
  /** Adventure tiers the account may start. */
  tiers: number[];
  /** Highest Adventure cleared; 0 = none. */
  highestCleared: number;
  heroes: AccountHeroView[];
  stats: AccountStatsView;
  prestige: PrestigeView;
  runes: RunesView;
  /** Cosmetic rank from the level (`PROGRESSION.titles`), and the next one with the level that gives it. */
  title: string;
  nextTitle: { level: number; name: string } | null;
  /** XP earned since level 1. */
  totalXp: number;
  /** Every level from 1 to a few past the account's, with what each one gives. */
  track: LevelStepView[];
  /** Every Adventure with its state, its difficulty and the account's record on it. */
  ladder: TierStepView[];
  /** What a first clear of an Adventure gives (a hero, a rune, prestige), in tier order. Shown on Progress. */
  clears: ClearStepView[];
  /** Newest first. */
  history: RunView[];
}

export interface AccountStatsView {
  runs: number;
  wins: number;
  kills: number;
  bestWave: number;
  waves: number;
  damage: number;
  goldEarned: number;
  leaks: number;
  itemsMerged: number;
  itemsDropped: number;
  contractsWon: number;
  contractsFailed: number;
  levelsTrained: number;
  seconds: number;
  bestKills: number;
}

export interface AccountHeroView {
  heroId: string;
  name: string;
  title: string;
  color: string;
  attackType: AttackType;
  attackName: string;
  unlocked: boolean;
  rule: string | null;
  /** Her numbers over the recorded runs she ended on the field; zeros when she has none. */
  runs: number;
  wins: number;
  kills: number;
  damage: number;
  bestLevel: number;
  mvps: number;
}

export interface RewardView {
  kind: 'capacity' | 'rune' | 'hero' | 'title' | 'tier' | 'prestige';
  text: string;
  heroId?: string;
  /** A rune reward's id, to find its bonus in `RunesView`. */
  runeId?: string;
  /** A rune's icon and its school's colour. */
  icon?: string;
  color?: string;
}

export interface LevelStepView {
  level: number;
  /** done: reached; now: the account's level; next: the one it is working toward; later: beyond. */
  state: 'done' | 'now' | 'next' | 'later';
  /** XP this level takes to reach from the one before. */
  xp: number;
  rewards: RewardView[];
}

export interface ClearStepView {
  tier: number;
  done: boolean;
  rewards: RewardView[];
}

export interface TierStepView {
  tier: number;
  state: 'cleared' | 'open' | 'locked';
  /** Enemy HP multiplier at full strength. */
  hp: number;
  /** Random affixes the run draws. */
  affixes: number;
  /** Extra share of enemies in each wave. */
  enemies: number;
  runs: number;
  wins: number;
  bestWave: number;
  /** Seconds, 0 while it has no win. */
  fastestWin: number;
}

export interface RunView {
  at: number;
  tier: number;
  won: boolean;
  waves: number;
  totalWaves: number;
  kills: number;
  damage: number;
  gold: number;
  leaks: number;
  seconds: number;
  xp: number;
  stars: number;
  reason: string;
  heroes: { heroId: string; name: string; level: number; damage: number }[];
}

export interface PrestigeView {
  stars: number;
  maxStars: number;
  /** The Adventure an account must have cleared to prestige. */
  needCleared: number;
  /** Why the account may not prestige now, or null when it may. */
  blocker: string | null;
  /** Every star from 1 to `maxStars`: the rune capacity at the account's level with that many stars, and the runes it unlocks. */
  track: PrestigeStarView[];
}

export interface PrestigeStarView {
  star: number;
  capacity: number;
  /** Rune ids this star unlocks. */
  runes: string[];
}

/** The account's runes (DESIGN.md section 3.7, "Runes"). */
export interface RunesView {
  capacity: number;
  /** Capacity the equipped runes take; pacts that give capacity count against it. */
  used: number;
  free: number;
  owned: number;
  total: number;
  /** Equipped rune ids in the order they were put on. */
  equipped: string[];
  /** The next level that gives capacity, or null past the last one. */
  nextCapacity: number | null;
  schools: RuneSchoolView[];
}

export interface RuneSchoolView {
  id: string;
  name: string;
  color: string;
  /** Symbol name in the HUD icon sheet. */
  icon: string;
  runes: RuneView[];
}

export interface RuneView {
  id: string;
  name: string;
  icon: string;
  color: string;
  /** Capacity it takes; negative for a pact that gives some. */
  cost: number;
  text: string;
  /** A pact's price, or null. */
  drawback: string | null;
  owned: boolean;
  equipped: boolean;
  /** How it is unlocked. */
  unlock: string;
  /** Why a click would do nothing now (equip or take off), or null. */
  block: string | null;
}

export interface ResultView {
  won: boolean;
  tier: number;
  wavesCleared: number;
  totalWaves: number;
  reason: string;
  stats: RunStats;
  xp: number;
  levelBefore: number;
  levelAfter: number;
  newHeroes: string[];
  newTier: number | null;
  /** False when the browser refused to store the account. */
  saved: boolean;
}

/** The front screens (ask A31): the title (Play, Settings), the camp behind Play, and Settings. */
export type FrontPanel = 'title' | 'camp' | 'settings';

/** The player's settings. Sound levels are 0 to 1; `uiScale` is 0.5 to 1.5 (1 is the default shrunk HUD, 1.3 restores legacy size). */
export interface SettingsView {
  volume: number;
  muted: boolean;
  music: number;
  effects: number;
  voice: number;
  /** The frame-rate readout is shown (F2). */
  fps: boolean;
  /** In-game HUD scale multiplier (0.5..1.5, default 1.0). */
  uiScale: number;
}

export interface MenuView {
  open: boolean;
  /** The title screen is up: the game behind it waits and the general HUD is hidden. */
  title: boolean;
  /** Which front screen shows while `title` is up. */
  panel: FrontPanel;
  /** A run is in progress, so starting another one abandons it. */
  running: boolean;
  /** Settings is open over the in-run menu (the run waits under it, the battlefield still drawn). */
  settingsOpen: boolean;
  settings: SettingsView;
}

/**
 * One line of a tooltip (ask A15, "Improve tooltips so it looks cleaner ... like newlines, colors"). A string is
 * a sentence; its numbers and attribute names are coloured as it is drawn. A row is a label with its value on the
 * right, coloured by tone. A hint ("Click to ...") goes to a dim footer under a rule.
 */
export type TipTone = 'gold' | 'good' | 'bad' | 'str' | 'agi' | 'int' | 'mana' | 'accent';
/** A label and its value on one row, with an optional icon before the label (round 5 mockup `06-tooltips`). */
export interface TipRow {
  label: string;
  value: string;
  tone?: TipTone;
  /** An extra class on the value, such as an attack type's colour. */
  cls?: string;
  /** An icon (an `Icon` name) before the label. */
  icon?: string;
  /** A class on the icon and the label, such as an armour type's colour. */
  labelCls?: string;
}
export type TipLine =
  | string
  | TipRow
  | { hint: string }
  /** A small heading under a rule that starts a group of lines. */
  | { section: string }
  /** Short coloured tags in a wrapping row. */
  | { chips: { text: string; tone?: TipTone }[] }
  /** Rows in two columns, such as a hero's damage against each armour type. */
  | { grid: TipRow[] };

/** A first-run tip (src/app/tutorial.ts). */
export interface TipView {
  id: string;
  title: string;
  text: string;
  /** What it points at: a building nameplate, Start wave, the roster, the stash, or nothing. */
  anchor: 'tavern' | 'armoury' | 'portal' | 'start' | 'roster' | 'stash' | 'builder' | 'talent' | 'command' | null;
  step: number;
  total: number;
}

// ---------- economy (DESIGN.md sections 3.2 and 3.4) ----------

export interface CommandView {
  /** Heroes allowed on the field now. */
  cap: number;
  /** Heroes on the field. */
  used: number;
  /** Highest cap that can be bought. */
  max: number;
  /** Price of the next Command, null at the maximum. */
  nextPrice: number | null;
  /** Between waves, with the gold, below the maximum and with a hero hired. */
  canBuy: boolean;
}

export interface TrainView {
  heroUid: number;
  /** Gold for her next level, null at the level cap. */
  price: number | null;
  canTrain: boolean;
}

/** One armour type and the multiplier an attack type deals to it. */
export interface ArmorMatchView {
  armorType: ArmorType;
  /** "Heavy", "Unarmoured" ... */
  name: string;
  /** 1.5 = 50% more damage, 0.6 = 40% less. */
  multiplier: number;
}

/** A hero's attack type and how it fares against each armour type (DESIGN.md 3.2). */
export interface MatchupView {
  heroId: string;
  /** Her first name, as the HUD names heroes in sentences. */
  heroName: string;
  attackType: AttackType;
  attackName: string;
  /** Armour types she deals more damage to, best first. */
  strong: ArmorMatchView[];
  /** Armour types that resist her, most resistant first. */
  weak: ArmorMatchView[];
  /** Her multiplier against every armour type, in the damage table's order (the hero card's table). */
  table: ArmorMatchView[];
}

export interface WaveEnemyView {
  enemyId: string;
  name: string;
  armorType: ArmorType;
  armorName: string;
  /** The pack's wave trait (Swift, Winged ...), or null. */
  trait: { id: string; name: string; description: string } | null;
  count: number;
  /** How many of `count` signed portal contracts add. */
  fromContracts: number;
  /** During the running wave: how many are on the road or still to come out of the rift. Null between waves. */
  left: number | null;
  /** During the running wave, for an elite or a boss on the road: the share of its health left, 0 to 1. */
  hp: number | null;
}

export interface NextWaveView {
  wave: number;
  kind: WaveKind;
  enemies: WaveEnemyView[];
}

export interface EconomyView {
  command: CommandView;
  /** One entry per owned hero, field first, then bench. */
  train: TrainView[];
  /** The attack type and matchups of every hero in the content, for hero cards and Tavern offers. */
  matchups: MatchupView[];
  /** Between waves the next wave with the contracts signed so far; during a wave the running one. Null after the last wave. */
  nextWave: NextWaveView | null;
  /**
   * The next three waves (fewer at the end of the run): between waves the coming one, with the
   * contracts signed so far, and the two after it; during a wave the three after the running one.
   */
  upcoming: NextWaveView[];
}

export interface HudSnapshot {
  top: TopView;
  tip: TipView | null;
  /** The building whose window is open, or null. One window at a time. */
  building: BuildingId | null;
  shop: ShopView;
  roster: RosterView;
  hero: HeroView | null;
  /** The enemy being inspected, or null. */
  enemy: EnemyView | null;
  builder: BuilderView;
  stash: StashView;
  talentPick: TalentPickView | null;
  contracts: ContractsView;
  summary: SummaryView | null;
  meter: MeterView;
  result: ResultView | null;
  account: AccountView;
  menu: MenuView;
  /** Command, Train, matchups and the coming wave. */
  economy: EconomyView;
}

/** Everything the HUD may ask for. Sim commands go through `send`; the rest is view state owned by the app. */
export interface HudActions {
  /** Sends a command to the sim; true when it was taken. */
  send(command: Command): boolean;
  select(heroUid: number | null): void;
  /** Opens a building's window (and deselects the hero), or closes it with null. */
  openBuilding(id: BuildingId | null): void;
  /** Starts tile placement for a hero, or cancels it with null. */
  place(heroUid: number | null): void;
  /** Selects the Builder (and clears every other selection); `pan` also turns the camera to it. */
  selectBuilder(pan?: boolean): void;
  /** Arms focus fire, so the next click on an enemy gives the order, or disarms it. Selects the Builder. */
  aimFocus(on: boolean): void;
  /** Shows an enemy's stats (and clears the hero selection), or hides them with null. */
  inspect(enemyId: number | null): void;
  /** Opens the talent cards of one hero slot. */
  openTalent(heroUid: number, slot: number): void;
  /** Hides the talent cards until the next prep phase. */
  closeTalent(): void;
  closeSummary(): void;
  /** Opens or folds the damage meter. */
  toggleMeter(): void;
  setMeterTab(tab: 'wave' | 'run'): void;
  /** "Got it" on the shown tip. */
  dismissTip(): void;
  /** "Skip tips": no more first-run tips. */
  skipTips(): void;
  togglePause(): void;
  setMenu(open: boolean): void;
  /** Starts a new Adventure. The run in progress, if any, is abandoned. */
  newRun(tier: number): void;
  /** Leaves the camp into the given Adventure. */
  play(tier: number): void;
  /** Shows one of the front screens over the title's world. */
  setPanel(panel: FrontPanel): void;
  /** Leaves the run for the camp. The run in progress, if any, is abandoned. */
  toCamp(): void;
  /** Changes sound levels or mute. Saved at once. */
  setAudio(levels: Partial<Omit<SettingsView, 'fps' | 'uiScale'>>): void;
  /** Shows or hides the frame-rate readout (F2). Saved at once. */
  toggleFps(): void;
  /** Sets the in-game HUD scale (0.5..1.5, default 1.0). Saved at once. */
  setUiScale(scale: number): void;
  /** Puts a rune on, or takes it off when it is on. Saved at once; applies from the next run. */
  toggleRune(runeId: string): void;
  /** Takes every rune off that may come off. */
  clearRunes(): void;
  /** Resets the cleared Adventures for a prestige star (DESIGN.md section 3.7). */
  prestige(): void;
}

export interface HudStore {
  get(): HudSnapshot;
  /** Replaces the snapshot. A section that did not change keeps its object, and subscribers hear nothing when no section changed. */
  set(next: HudSnapshot): void;
  subscribe(listener: () => void): () => void;
}

const SECTIONS: (keyof HudSnapshot)[] = [
  'top',
  'tip',
  'building',
  'shop',
  'roster',
  'hero',
  'enemy',
  'builder',
  'stash',
  'talentPick',
  'contracts',
  'summary',
  'meter',
  'result',
  'account',
  'menu',
  'economy',
];

/**
 * Tiny external store for React (useSyncExternalStore). The game loop pushes a
 * snapshot on sim events and a few times per second; sections are compared by
 * value, so React only renders the panels whose data changed, never per frame.
 */
export function createHudStore(initial: HudSnapshot): HudStore {
  let current = initial;
  const encoded = new Map<keyof HudSnapshot, string>();
  for (const key of SECTIONS) encoded.set(key, JSON.stringify(initial[key]));
  const listeners = new Set<() => void>();
  return {
    get: () => current,
    set(next) {
      let merged: HudSnapshot | null = null;
      for (const key of SECTIONS) {
        const text = JSON.stringify(next[key]);
        if (text === encoded.get(key)) continue;
        encoded.set(key, text);
        merged ??= { ...current };
        (merged as unknown as Record<string, unknown>)[key] = next[key];
      }
      if (!merged) return;
      current = merged;
      for (const listener of listeners) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
