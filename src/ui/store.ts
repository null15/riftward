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

export interface RosterView {
  heroes: RosterHeroView[];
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
  card: { label: string; value: string; hi: boolean; /** What the number means, shown on hover. */ tip: TipLine[] }[];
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
  /** One entry per rarity that has enough items for a merge. */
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
  slot: number;
  ultimate: boolean;
  cards: TalentCardView[];
  /** Other offers waiting after this one. */
  more: number;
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
  /** What each effect does; an effect that acts at another moment than the main one keeps its lead-in. */
  text: string[];
}

export interface ContractView {
  id: number;
  /** Its Portal slot, 0 (left) to 4 (right), and its difficulty, 1 (easiest) to 5 (hardest). */
  slot: number;
  difficulty: number;
  name: string;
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
  loadout: LoadoutView;
  /** Cosmetic rank from the level (`PROGRESSION.titles`), and the next one with the level that gives it. */
  title: string;
  nextTitle: { level: number; name: string } | null;
  /** XP earned since level 1. */
  totalXp: number;
  /** Every level from 1 to a few past the account's, with what each one gives. */
  track: LevelStepView[];
  /** Every Adventure with its state, its difficulty, what clearing it gives and the account's record on it. */
  ladder: TierStepView[];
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
  kind: 'points' | 'hero' | 'title' | 'tier' | 'prestige';
  text: string;
  heroId?: string;
}

export interface LevelStepView {
  level: number;
  /** done: reached; now: the account's level; next: the one it is working toward; later: beyond. */
  state: 'done' | 'now' | 'next' | 'later';
  /** XP this level takes to reach from the one before. */
  xp: number;
  rewards: RewardView[];
}

export interface TierStepView {
  tier: number;
  state: 'cleared' | 'open' | 'locked';
  /** Enemy HP multiplier at full strength. */
  hp: number;
  /** Random affixes the run draws. */
  affixes: number;
  rewards: RewardView[];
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
}

/** The account talent tree (DESIGN.md section 3.7, "Loadout"). */
export interface LoadoutView {
  /** Points from level and prestige. */
  total: number;
  spent: number;
  free: number;
  /** The next point: the account level that brings it, the XP still needed and about how many waves of Adventure 1 that is. */
  nextPoint: { level: number; xp: number; waves: number };
  branches: LoadoutBranchView[];
}

export interface LoadoutBranchView {
  id: string;
  name: string;
  text: string;
  color: string;
  spent: number;
  /** Points each row needs spent above it, by row (index 0 = row 1). */
  gates: number[];
  nodes: LoadoutNodeView[];
}

export interface LoadoutNodeView {
  id: string;
  name: string;
  icon: string;
  /** What it does at its rank (at rank 1 while it has none). */
  text: string;
  /** What the next rank would make it, or null at its highest rank. */
  next: string | null;
  rank: number;
  maxRank: number;
  /** 1 to 4, top to bottom. */
  row: number;
  /** 0 to 2, left to right. */
  col: number;
  /** Nodes above it (its edges). */
  requires: string[];
  /** Options of one choice node share this id. */
  choice: string | null;
  /** Why it cannot take a rank now, or null when it can. */
  addBlock: string | null;
  /** Why it cannot give a rank back now, or null when it can. */
  removeBlock: string | null;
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

/** The player's settings. Levels are 0 to 1. */
export interface SettingsView {
  volume: number;
  muted: boolean;
  music: number;
  effects: number;
  voice: number;
  /** The frame-rate readout is shown (F2). */
  fps: boolean;
}

export interface MenuView {
  open: boolean;
  /** The title screen is up: the game behind it waits and the general HUD is hidden. */
  title: boolean;
  /** Which front screen shows while `title` is up. */
  panel: FrontPanel;
  /** A run is in progress, so starting another one abandons it. */
  running: boolean;
  settings: SettingsView;
}

/**
 * One line of a tooltip (ask A15, "Improve tooltips so it looks cleaner ... like newlines, colors"). A string is
 * a sentence; its numbers and attribute names are coloured as it is drawn. A row is a label with its value on the
 * right, coloured by tone. A hint ("Click to ...") goes to a dim footer under a rule.
 */
export type TipTone = 'gold' | 'good' | 'bad' | 'str' | 'agi' | 'int' | 'mana' | 'accent';
export type TipLine = string | { label: string; value: string; tone?: TipTone } | { hint: string };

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
  setAudio(levels: Partial<Omit<SettingsView, 'fps'>>): void;
  /** Shows or hides the frame-rate readout (F2). Saved at once. */
  toggleFps(): void;
  /** Adds (1) or takes back (-1) a rank of a loadout node. Saved at once; applies from the next run. */
  loadout(nodeId: string, delta: 1 | -1): void;
  /** Takes back every loadout point. */
  resetLoadout(): void;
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
