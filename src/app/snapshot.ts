import type { BuildingId } from '@/data/buildings';
import { ENEMY_GROUP_NAMES } from '@/data/enemies';
import { PROGRESSION } from '@/data/progression';
import { highestTier, levelXp, ruleText, type Account } from '@/meta/account';
import {
  RARITIES,
  commandPrice,
  nextRarity,
  trainPrice,
  waveMakeup,
  xpToNext,
  type Attribute,
  type EnemyGroup,
  type HeroState,
  type ItemInstance,
  type Rarity,
  type Sim,
  type WaveKind,
} from '@/sim';
import type {
  AccountView,
  ContractsView,
  HeroView,
  HudSnapshot,
  ItemView,
  ResultView,
  RosterView,
  ShopView,
  StashView,
  SummaryView,
  TalentPickView,
  TalentSlotView,
  TopView,
} from '@/ui/store';
import { effectText, itemIcon, itemLines, num, percent, rewardText, talentLines } from './describe';

/** View state owned by the app: everything the HUD shows that is not sim state. */
export interface ViewState {
  selectedUid: number | null;
  /** The building whose window is open. */
  building: BuildingId | null;
  /** Hero waiting for a tile click. */
  placingUid: number | null;
  paused: boolean;
  /** Talent cards the player opened by hand. */
  talentFor: { heroUid: number; slot: number } | null;
  /** The player closed the talent cards; they stay closed until the next prep phase. */
  talentSnoozed: boolean;
  summary: SummaryView | null;
  result: ResultView | null;
  menuOpen: boolean;
  notice: string | null;
}

export function newViewState(): ViewState {
  return {
    selectedUid: null,
    building: null,
    placingUid: null,
    paused: false,
    talentFor: null,
    talentSnoozed: false,
    summary: null,
    result: null,
    menuOpen: false,
    notice: null,
  };
}

const ATTRIBUTE_LABEL: Record<Attribute, string> = { str: 'Strength', agi: 'Agility', int: 'Intelligence' };
/** Shorter names for the hero card, where two stats share a row. */
const ATTRIBUTE_CARD: Record<Attribute, string> = { str: 'Strength', agi: 'Agility', int: 'Intellect' };
const ATTRIBUTES: Attribute[] = ['str', 'agi', 'int'];

const ownedHeroes = (sim: Sim): HeroState[] => [...sim.state.heroes, ...sim.state.bench];

function itemView(sim: Sim, item: ItemInstance): ItemView {
  const def = sim.itemDefs.get(item.defId)!;
  const shop = sim.content.balance.shop;
  return {
    uid: item.uid,
    name: def.name,
    icon: itemIcon(def),
    rarity: def.rarity,
    lines: itemLines(def),
    sell: Math.floor(shop.itemPrice[def.rarity] * shop.sellRefund),
  };
}

function topView(sim: Sim, view: ViewState): TopView {
  const s = sim.state;
  const total = sim.waves.length;
  const wave = s.phase === 'prep' ? Math.min(s.wave + 1, total) : s.wave;
  const upcoming = sim.waves[wave - 1];
  const signed = s.contracts.reduce((sum, c) => sum + (c.accepted ? c.count : 0), 0);
  return {
    phase: s.phase,
    mapName: sim.map.def.name ?? sim.map.def.id,
    wave,
    totalWaves: total,
    waveKind: upcoming?.kind ?? 'normal',
    tier: sim.tier,
    affixes: sim.affixes.map((a) => ({ name: a.name, description: a.description })),
    gold: s.gold,
    baseHp: s.baseHp,
    maxBaseHp: sim.content.balance.baseHp,
    speed: s.speed,
    paused: view.paused,
    enemiesLeft: s.phase === 'prep' ? (upcoming?.spawns.length ?? 0) + signed : s.enemies.length + s.spawns.length - s.spawnCursor,
    focus: s.focusId !== null || s.heroes.some((h) => h.focusId !== null),
    benched: s.bench.length,
    fielded: s.heroes.length,
    talentsWaiting: ownedHeroes(sim).reduce((sum, h) => sum + h.offers.filter((o) => o !== null).length, 0),
    contractsSigned: s.contracts.filter((c) => c.accepted).length,
    contractsMax: sim.content.balance.maxContracts,
    notice: view.notice,
  };
}

function shopView(sim: Sim): ShopView {
  const s = sim.state;
  const open = s.phase === 'prep';
  return {
    open,
    heroes: s.shop.heroes.map((offer, slot) => {
      if (!offer) return null;
      const def = sim.heroDefs.get(offer.heroId)!;
      return {
        slot,
        heroId: def.id,
        name: def.name,
        title: def.title,
        blurb: def.blurb,
        rarity: def.rarity,
        primary: def.primary,
        color: def.visual.color,
        price: offer.price,
        locked: offer.locked,
        affordable: offer.price <= s.gold,
      };
    }),
    items: s.shop.items.map((offer, slot) => {
      if (!offer) return null;
      const def = sim.itemDefs.get(offer.itemId)!;
      return {
        slot,
        name: def.name,
        icon: itemIcon(def),
        rarity: def.rarity,
        lines: itemLines(def),
        price: offer.price,
        locked: offer.locked,
        affordable: offer.price <= s.gold,
      };
    }),
    rerollCost: s.shop.rerollCost,
    canReroll: open && s.gold >= s.shop.rerollCost,
  };
}

function rosterView(sim: Sim, view: ViewState): RosterView {
  const s = sim.state;
  const heroes = ownedHeroes(sim).map((h, index) => {
    const def = sim.heroDefs.get(h.defId)!;
    return {
      uid: h.uid,
      heroId: def.id,
      name: def.name,
      rarity: def.rarity,
      primary: def.primary,
      color: def.visual.color,
      level: h.level,
      onField: index < s.heroes.length,
      talentReady: h.offers.some((o) => o !== null),
      waveDamage: Math.round(h.waveDamage),
      waveKills: h.waveKills,
    };
  });
  return {
    heroes,
    selectedUid: view.selectedUid,
    placingUid: view.placingUid,
    topDamage: heroes.reduce((max, h) => Math.max(max, h.waveDamage), 0),
  };
}

function talentSlots(sim: Sim, hero: HeroState): TalentSlotView[] {
  const levels = sim.content.balance.talentSlotLevels;
  return levels.map((unlockLevel, slot) => {
    const ultimate = slot === levels.length - 1;
    const picked = hero.talents[slot];
    if (picked) {
      const def = sim.talentDefs.get(picked)!;
      return {
        slot,
        unlockLevel,
        ultimate,
        state: 'picked',
        name: def.name,
        kind: def.kind,
        lines: talentLines(def),
        cooldown: Math.ceil(hero.slotCooldowns[slot] ?? 0),
      };
    }
    const state = hero.offers[slot] ? 'offer' : hero.level < unlockLevel ? 'locked' : 'waiting';
    return { slot, unlockLevel, ultimate, state, name: null, kind: null, lines: [], cooldown: 0 };
  });
}

function heroView(sim: Sim, view: ViewState): HeroView | null {
  const s = sim.state;
  const hero = view.selectedUid === null ? undefined : ownedHeroes(sim).find((h) => h.uid === view.selectedUid);
  if (!hero) return null;
  const def = sim.heroDefs.get(hero.defId)!;
  const balance = sim.content.balance;
  const st = hero.stats;
  const maxed = hero.level >= balance.levelCap;
  const attribute = (key: Attribute) => ({ label: ATTRIBUTE_CARD[key], value: String(Math.round(st[key])), hi: key === def.primary });
  return {
    uid: hero.uid,
    heroId: def.id,
    name: def.name,
    title: def.title,
    rarity: def.rarity,
    primary: def.primary,
    color: def.visual.color,
    onField: s.heroes.includes(hero),
    level: hero.level,
    levelCap: balance.levelCap,
    xp: maxed ? 0 : Math.floor(hero.xp),
    xpNeeded: maxed ? 0 : xpToNext(hero.level, balance),
    mana: Math.floor(hero.mana),
    maxMana: Math.round(st.maxMana),
    attributes: ATTRIBUTES.map((key) => ({ key, label: ATTRIBUTE_LABEL[key], value: Math.round(st[key]) })),
    stats: [
      { label: 'Damage', value: num(Math.round(st.damage * 10) / 10) },
      { label: 'Attacks / s', value: st.attackSpeed.toFixed(2) },
      { label: 'Range', value: num(st.range) },
      { label: 'Crit', value: `${percent(Math.round(st.critChance * 100) / 100)} ×${num(st.critMultiplier)}` },
      { label: 'Ability power', value: num(Math.round(st.abilityPower)) },
      { label: 'Stun power', value: percent(Math.round(st.stunPower * 100) / 100) },
      { label: 'Mana / s', value: num(Math.round(st.manaRegen * 10) / 10) },
    ],
    card: [
      { label: 'Damage', value: num(Math.round(st.damage)), hi: false },
      attribute('str'),
      { label: 'Speed', value: st.attackSpeed.toFixed(2), hi: false },
      attribute('agi'),
      { label: 'Range', value: num(Math.round(st.range * 10) / 10), hi: false },
      attribute('int'),
      { label: 'Critical', value: percent(Math.round(st.critChance * 100) / 100), hi: false },
      { label: 'Mana', value: String(Math.round(st.maxMana)), hi: false },
    ],
    innate: def.innate.map(effectText),
    talents: talentSlots(sim, hero),
    items: hero.items.map((item) => (item ? itemView(sim, item) : null)),
    prep: s.phase === 'prep',
    sellValue: Math.floor(balance.shop.heroPrice[def.rarity] * balance.shop.sellRefund),
    focus: hero.focusId !== null,
  };
}

function stashView(sim: Sim, view: ViewState): StashView {
  const s = sim.state;
  const need = sim.content.balance.mergeCount;
  const byRarity = new Map<Rarity, number[]>();
  for (const item of s.stash) {
    const rarity = sim.itemDefs.get(item.defId)!.rarity;
    const list = byRarity.get(rarity) ?? [];
    list.push(item.uid);
    byRarity.set(rarity, list);
  }
  const merges: StashView['merges'] = [];
  for (const rarity of RARITIES) {
    const uids = byRarity.get(rarity);
    const into = nextRarity(rarity);
    if (!uids || uids.length < need || !into || sim.itemsByRarity[into].length === 0) continue;
    merges.push({ rarity, into, uids: uids.slice(0, need) });
  }
  const hero = view.selectedUid === null ? undefined : ownedHeroes(sim).find((h) => h.uid === view.selectedUid);
  return {
    items: s.stash.map((item) => itemView(sim, item)),
    merges,
    mergeCount: need,
    equipTo: hero ? { uid: hero.uid, name: sim.heroDefs.get(hero.defId)!.name, free: hero.items.some((i) => i === null) } : null,
  };
}

function talentPickView(sim: Sim, view: ViewState): TalentPickView | null {
  const s = sim.state;
  if (s.phase === 'won' || s.phase === 'lost') return null;
  const heroes = ownedHeroes(sim);
  const waiting = heroes.flatMap((h) => h.offers.flatMap((offer, slot) => (offer ? [{ hero: h, slot }] : [])));
  if (waiting.length === 0) return null;
  // Cards the player asked for come first. Between waves the next waiting offer opens by itself.
  let open = view.talentFor ? waiting.find((w) => w.hero.uid === view.talentFor!.heroUid && w.slot === view.talentFor!.slot) : undefined;
  if (!open && s.phase === 'prep' && !view.talentSnoozed) open = waiting[0];
  if (!open) return null;
  const { hero, slot } = open;
  return {
    heroUid: hero.uid,
    heroName: sim.heroDefs.get(hero.defId)!.name,
    heroLevel: hero.level,
    slot,
    ultimate: slot === sim.content.balance.talentSlotLevels.length - 1,
    cards: hero.offers[slot]!.map((id) => {
      const def = sim.talentDefs.get(id)!;
      return { id, name: def.name, kind: def.kind, lines: talentLines(def) };
    }),
    more: waiting.length - 1,
  };
}

function contractsView(sim: Sim): ContractsView {
  const s = sim.state;
  const names = new Map(sim.content.contracts.map((c) => [c.id, c.name]));
  return {
    open: s.phase === 'prep',
    max: sim.content.balance.maxContracts,
    accepted: s.contracts.filter((c) => c.accepted).length,
    list: s.contracts.map((c) => {
      const enemy = sim.enemyDefs.get(c.enemyId);
      return {
        id: c.id,
        name: names.get(c.defId) ?? c.defId,
        enemyName: enemy?.name ?? c.enemyId,
        enemyKind: enemy?.kind ?? 'regular',
        count: c.count,
        reward: rewardText(c.reward),
        accepted: c.accepted,
        leaked: c.leaked,
      };
    }),
  };
}

export function accountView(account: Account, sim: Sim): AccountView {
  const top = highestTier(account, sim.content.adventure.maxTier);
  const rules = new Map(PROGRESSION.heroUnlocks.map((u) => [u.heroId, u.rule]));
  return {
    level: account.level,
    xp: account.xp,
    xpNeeded: levelXp(PROGRESSION, account.level),
    tiers: Array.from({ length: top }, (_, i) => i + 1),
    heroes: sim.content.heroes.map((h) => {
      const unlocked = account.unlockedHeroes.includes(h.id);
      const rule = rules.get(h.id);
      return { name: h.name, title: h.title, color: h.visual.color, unlocked, rule: unlocked || !rule ? null : ruleText(rule) };
    }),
    stats: { ...account.stats },
  };
}

// ---------- economy ----------
//
// Command, Train, banes and the coming wave (DESIGN.md sections 3.2 and 3.4).
// The HUD has no controls for them yet. These types live here until the HUD
// adopts them: then they move to src/ui/store.ts, `economy` joins
// `HudSnapshot`, and 'economy' joins the store's SECTIONS list.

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

export interface BaneView {
  heroId: string;
  group: EnemyGroup;
  groupName: string;
  /** Damage bonus against the group, 0.3 = 30% more. */
  bonus: number;
}

export interface WaveEnemyView {
  enemyId: string;
  name: string;
  group: EnemyGroup;
  groupName: string;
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
  /** The bane of every hero in the content, for hero cards and Tavern offers. */
  banes: BaneView[];
  /** Between waves the next wave with the contracts signed so far; during a wave the running one. Null after the last wave. */
  nextWave: NextWaveView | null;
}

export function economyView(sim: Sim): EconomyView {
  const s = sim.state;
  const prep = s.phase === 'prep';
  const price = commandPrice(sim);
  const makeup = waveMakeup(sim);
  return {
    command: {
      cap: s.command,
      used: s.heroes.length,
      max: sim.content.balance.command.max,
      nextPrice: price,
      canBuy: prep && price !== null && s.gold >= price && s.heroes.length + s.bench.length > 0,
    },
    train: ownedHeroes(sim).map((h) => {
      const cost = trainPrice(sim, h);
      return { heroUid: h.uid, price: cost, canTrain: prep && cost !== null && s.gold >= cost };
    }),
    banes: sim.content.heroes.map((h) => ({
      heroId: h.id,
      group: h.bane,
      groupName: ENEMY_GROUP_NAMES[h.bane],
      bonus: sim.content.balance.bane[h.bane],
    })),
    nextWave: makeup && {
      wave: makeup.wave,
      kind: makeup.kind,
      enemies: makeup.enemies.map((e) => ({
        enemyId: e.enemyId,
        name: sim.enemyDefs.get(e.enemyId)!.name,
        group: e.group,
        groupName: ENEMY_GROUP_NAMES[e.group],
        count: e.count,
        fromContracts: e.fromContracts,
      })),
    },
  };
}

/** What `buildSnapshot` returns: the HUD snapshot plus the economy section the HUD has not adopted yet. */
export type GameSnapshot = HudSnapshot & { economy: EconomyView };

/** Builds the whole HUD view model. Cheap enough to run a few times per second. */
export function buildSnapshot(sim: Sim, view: ViewState, account: Account): GameSnapshot {
  const phase = sim.state.phase;
  return {
    top: topView(sim, view),
    building: view.building,
    shop: shopView(sim),
    roster: rosterView(sim, view),
    hero: heroView(sim, view),
    stash: stashView(sim, view),
    talentPick: talentPickView(sim, view),
    contracts: contractsView(sim),
    summary: view.result ? null : view.summary,
    result: view.result,
    account: accountView(account, sim),
    menu: { open: view.menuOpen, running: phase === 'prep' || phase === 'combat' },
    economy: economyView(sim),
  };
}
