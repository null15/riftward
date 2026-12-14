import type { TipView } from './tutorial';
import type { BuildingId } from '@/data/buildings';
import { ARMOR_TYPE_NAMES } from '@/data/enemies';
import { ATTACK_TYPE_NAMES } from '@/data/heroes';
import { PROGRESSION } from '@/data/progression';
import { RUNES } from '@/data/runes';
import { accountTitle, everCleared, highestTier, levelRewards, levelXp, prestigeBlocker, runeOwner, ruleText, xpToReach, type Account, type LevelReward } from '@/meta/account';
import { capacity, equipBlocker, unequipBlocker, unlocked, unlockText, usedCapacity } from '@/meta/runes';
import { startLives } from '@/sim/perks';
import {
  ARMOR_TYPES,
  RARITIES,
  attacksResistedBy,
  enemyModsFor,
  attacksStrongAgainst,
  awayAt,
  commandPrice,
  dropChance,
  expeditionAffinity,
  expeditionBlocker,
  expeditionChance,
  expeditionReturnWave,
  movePrice,
  nextRarity,
  portalSlots,
  portalUnlocks,
  statsWith,
  strongAgainst,
  trainPrice,
  upcomingWaves,
  weakAgainst,
  waveMakeup,
  xpNeeded,
  type ArmorType,
  type AttackType,
  type Attribute,
  type ContractState,
  type ExpeditionDef,
  type HeroState,
  type HeroStats,
  type HeroTrait,
  type ItemInstance,
  type Rarity,
  type Sim,
  type StatKey,
  type TalentDef,
  type WaveMakeup,
} from '@/sim';
import type {
  AccountView,
  ArmorMatchView,
  BuilderView,
  ContractView,
  ContractsView,
  EconomyView,
  EnemyView,
  FinishState,
  HeroView,
  HeroTraitView,
  ExpeditionAffinityView,
  HudSnapshot,
  ItemView,
  LevelStepView,
  RunesView,
  MatchupView,
  NextWaveView,
  ResultView,
  RewardView,
  RosterView,
  ShopView,
  StashView,
  SummaryView,
  MeterRow,
  MeterView,
  TalentPickView,
  TalentStatView,
  TalentSlotView,
  ClearStepView,
  TierStepView,
  TipLine,
  TipTone,
  TopView,
  FrontPanel,
  SettingsView,
} from '@/ui/store';
import { affixText, effectParts, effectText, itemIcon, itemLines, num, percent, rewardShort, rewardText, talentLines } from './describe';

/** View state owned by the app: everything the HUD shows that is not sim state. */
export interface ViewState {
  selectedUid: number | null;
  /** Heroes picked together with a drag box (two or more), or empty. */
  groupUids: number[];
  /** The enemy whose stats are shown. */
  enemyId: number | null;
  /** The Builder is selected. */
  builder: boolean;
  /** Focus fire is armed: the next enemy click gives the order. */
  targeting: boolean;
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
  /** Damage each hero dealt in the waves already over, by hero uid, for the damage meter's run column. */
  runDamage: Record<number, number>;
  /**
   * Damage each hero dealt to elites and bosses (ask A46: "show dmg to boss/elite as well for current run & total"):
   * this wave's, and the run's banked from the waves already over. Counted by the app from the sim's damage events.
   */
  bossDamage: { wave: Record<number, number>; run: Record<number, number> };
  meter: { open: boolean; tab: 'wave' | 'run' };
  result: ResultView | null;
  menuOpen: boolean;
  /** The title screen, shown at boot until the player presses Begin in the camp. */
  titleOpen: boolean;
  /** Which front screen shows while `titleOpen`: the title, the camp (account and Adventure pick) or Settings. */
  panel: FrontPanel;
  /** Settings is open over the in-run menu (`menuOpen` stays set, so the run waits). */
  menuSettings: boolean;
  notice: string | null;
  /** The first-run tip to show, worked out by the app (src/app/tutorial.ts). */
  tip: TipView | null;
}

export function newViewState(): ViewState {
  return {
    selectedUid: null,
    groupUids: [],
    enemyId: null,
    builder: false,
    targeting: false,
    building: null,
    placingUid: null,
    paused: false,
    talentFor: null,
    talentSnoozed: false,
    summary: null,
    runDamage: {},
    bossDamage: { wave: {}, run: {} },
    meter: { open: true, tab: 'wave' },
    result: null,
    menuOpen: false,
    titleOpen: false,
    panel: 'title',
    menuSettings: false,
    notice: null,
    tip: null,
  };
}

const ATTRIBUTE_LABEL: Record<Attribute, string> = { str: 'Strength', agi: 'Agility', int: 'Intelligence' };
/** Shorter names for the hero card, where two stats share a row. */
const ATTRIBUTE_CARD: Record<Attribute, string> = { str: 'Strength', agi: 'Agility', int: 'Intellect' };
const ATTRIBUTES: Attribute[] = ['str', 'agi', 'int'];

const ownedHeroes = (sim: Sim): HeroState[] => [...sim.state.heroes, ...sim.state.bench];

/** Icons in the HUD sheet for the traits a destination favours or shuns (ask A48). */
// The HUD's own attribute and attack-type icons, the ones the hero card and the Tavern use.
const ATTRIBUTE_ICON: Record<Attribute, string> = { str: 'a-str', agi: 'a-agi', int: 'a-int' };
const ATTACK_ICON: Record<AttackType, string> = { light: 'at-light', heavy: 'at-heavy', piercing: 'at-piercing', arcane: 'at-arcane', celestial: 'at-celestial' };

function traitView(trait: HeroTrait): HeroTraitView {
  if ('attribute' in trait) return { kind: 'attribute', id: trait.attribute, label: ATTRIBUTE_LABEL[trait.attribute], icon: ATTRIBUTE_ICON[trait.attribute] };
  return { kind: 'attack', id: trait.attack, label: `${ATTACK_TYPE_NAMES[trait.attack]} attack`, icon: ATTACK_ICON[trait.attack] };
}

function affinityView(sim: Sim, hero: HeroState, def: ExpeditionDef): ExpeditionAffinityView {
  const a = expeditionAffinity(sim, hero, def);
  return a > 0 ? 'favoured' : a < 0 ? 'shunned' : 'neutral';
}

function itemView(sim: Sim, item: ItemInstance): ItemView {
  const def = sim.itemDefs.get(item.defId)!;
  const shop = sim.content.balance.shop;
  return {
    uid: item.uid,
    defId: def.id,
    name: def.name,
    icon: itemIcon(def),
    rarity: def.rarity,
    lines: itemLines(def),
    sell: Math.floor(shop.itemPrice[def.rarity] * shop.sellRefund),
    level: item.level,
    affixes: item.affixes.map(affixText),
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
    maxBaseHp: startLives(sim.content.balance.baseHp, sim.perks),
    speed: s.speed,
    paused: view.paused,
    enemiesLeft: s.phase === 'prep' ? (upcoming?.spawns.length ?? 0) + signed : s.enemies.length + s.spawns.length - s.spawnCursor,
    focus: s.focusId !== null || s.heroes.some((h) => h.focusId !== null),
    benched: s.bench.length,
    fielded: s.heroes.length,
    talentsWaiting: ownedHeroes(sim).reduce((sum, h) => sum + h.offers.filter((o) => o !== null).length, 0),
    contractsSigned: s.contracts.filter((c) => c.accepted).length,
    contractsMax: s.portal.length,
    notice: view.notice,
  };
}

function shopView(sim: Sim): ShopView {
  const s = sim.state;
  // The shop trades during waves too (owner, 2026-12-12); it is shut only once the run is over.
  const open = s.phase === 'prep' || s.phase === 'combat';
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
        defId: def.id,
        name: def.name,
        icon: itemIcon(def),
        rarity: def.rarity,
        lines: itemLines(def),
        price: offer.price,
        locked: offer.locked,
        affordable: offer.price <= s.gold,
        level: offer.level,
        affixes: offer.affixes.map(affixText),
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
      progress: index < s.heroes.length && h.progress < 1 ? h.progress : null,
      talentReady: h.offers.some((o) => o !== null),
      waveDamage: Math.round(h.waveDamage),
      waveKills: h.waveKills,
    };
  });
  const away = s.expeditions.map((e) => {
    const def = sim.heroDefs.get(e.hero.defId)!;
    const dest = sim.expeditions.find((x) => x.id === e.expeditionId)!;
    return {
      uid: e.hero.uid,
      heroId: def.id,
      name: def.name,
      color: def.visual.color,
      level: e.hero.level,
      expeditionId: dest.id,
      destination: dest.name,
      returnWave: e.returnWave,
      wavesLeft: Math.max(0, e.returnWave - 1 - (s.phase === 'prep' ? s.wave : s.wave - 1)),
      chance: expeditionChance(sim, e.hero, dest),
      canRecall: s.phase === 'prep' && e.sentWave === s.wave + 1,
    };
  });
  return {
    heroes,
    away,
    selectedUid: view.selectedUid,
    groupUids: view.groupUids.filter((uid) => s.heroes.some((h) => h.uid === uid)),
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
  const onField = s.heroes.includes(hero);
  const k = balance.attr;
  const pct = (x: number) => percent(Math.round(x * 1000) / 1000);
  const mainLine = (key: Attribute): TipLine[] =>
    key === def.primary ? [`Her main attribute: each point also adds ${num(k.damagePerPrimary)} damage to her attacks.`] : [];
  const per = (x: string): string => `+${x} per point`;
  // What each attribute does, with her current totals (DESIGN.md section 3.2; formulas in src/sim/stats.ts).
  // Rows, one fact each, so a tooltip reads at a glance (ask A15).
  const attributeTip: Record<Attribute, TipLine[]> = {
    str: [
      { label: 'Stun and knockback power', value: per(pct(k.stunPowerPerStr)) },
      ...mainLine('str'),
      { label: 'Her stun power now', value: pct(st.stunPower), tone: 'str' },
    ],
    agi: [
      { label: 'Attack speed', value: per(pct(k.attackSpeedPerAgi)) },
      { label: 'Critical chance', value: per(pct(k.critPerAgi)) },
      ...mainLine('agi'),
    ],
    int: [
      { label: 'Ability power', value: per(num(k.abilityPowerPerInt)) },
      { label: 'Mana', value: per(num(k.manaPerInt)) },
      { label: 'Mana per second', value: per(num(k.manaRegenPerInt)) },
      ...mainLine('int'),
      { label: 'Her ability power now', value: num(Math.round(st.abilityPower)), tone: 'int' },
      { label: 'Her mana per second now', value: num(Math.round(st.manaRegen * 10) / 10), tone: 'mana' },
    ],
  };
  // What items and talents add on top of her base and level growth, shown small after the value.
  const bonus = (key: Attribute): string | undefined => {
    const extra = Math.round(st[key]) - Math.round(def.baseAttributes[key] + def.growth[key] * (hero.level - 1));
    return extra > 0 ? `+${extra}` : extra < 0 ? `${extra}` : undefined;
  };
  const attribute = (key: Attribute) => ({ label: ATTRIBUTE_CARD[key], value: String(Math.round(st[key])), hi: key === def.primary, extra: bonus(key), tip: attributeTip[key] });
  return {
    uid: hero.uid,
    heroId: def.id,
    name: def.name,
    title: def.title,
    rarity: def.rarity,
    primary: def.primary,
    color: def.visual.color,
    onField,
    level: hero.level,
    levelCap: balance.levelCap,
    xp: maxed ? 0 : Math.floor(hero.xp),
    xpNeeded: maxed ? 0 : xpNeeded(sim, hero),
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
      {
        label: 'Damage',
        value: num(Math.round(st.damage)),
        hi: false,
        tip: ['Damage of each attack, before the target\'s armour.', { label: `Per point of ${ATTRIBUTE_LABEL[def.primary]} (main)`, value: `+${num(k.damagePerPrimary)}` }],
      },
      attribute('str'),
      { label: 'Speed', value: st.attackSpeed.toFixed(2), hi: false, tip: ['Attacks per second.', { label: 'Per point of Agility', value: `+${pct(k.attackSpeedPerAgi)}` }] },
      attribute('agi'),
      { label: 'Range', value: num(Math.round(st.range * 10) / 10), hi: false, tip: ['How far she reaches, in road tiles.'] },
      attribute('int'),
      {
        label: 'Critical',
        value: percent(Math.round(st.critChance * 100) / 100),
        hi: false,
        extra: `×${num(st.critMultiplier)}`,
        tip: [
          'Chance that an attack is a critical hit.',
          { label: 'Critical damage', value: `×${num(st.critMultiplier)}`, tone: 'gold' },
          { label: 'Per point of Agility', value: `+${pct(k.critPerAgi)}` },
          { label: 'Highest chance', value: pct(balance.critCap) },
        ],
      },
      {
        label: 'Mana',
        value: String(Math.round(st.maxMana)),
        hi: false,
        tip: ['Spent on her active talents.', { label: 'Regained per second', value: num(Math.round(st.manaRegen * 10) / 10), tone: 'mana' }, 'Intelligence adds more.'],
      },
    ],
    innate: def.innate.map(effectText),
    talents: talentSlots(sim, hero),
    items: hero.items.map((item) => (item ? itemView(sim, item) : null)),
    prep: s.phase === 'prep',
    sellValue: Math.floor(balance.shop.heroPrice[def.rarity] * balance.shop.sellRefund),
    finish: onField && hero.progress < 1 ? { progress: hero.progress, state: finishState(sim, hero) } : null,
    movePrice: onField ? movePrice(sim, hero) : null,
    canMove: s.phase === 'prep' && (!onField || s.gold >= movePrice(sim, hero)),
  };
}

/** What the Builder does about an unfinished hero. */
function finishState(sim: Sim, hero: HeroState): FinishState {
  const b = sim.state.builder;
  if (b.job !== hero.uid) return 'waiting';
  return b.working ? 'working' : 'walking';
}

function stashView(sim: Sim, view: ViewState): StashView {
  const s = sim.state;
  const need = sim.content.balance.mergeCount;
  // Weakest first (lowest item level, then fewest affixes): a quick merge spends what the player needs least.
  const byRarity = new Map<Rarity, number[]>();
  const weakest = [...s.stash].sort((a, b) => a.level - b.level || a.affixes.length - b.affixes.length);
  for (const item of weakest) {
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
    // The result's rarity is rolled (ask A21); the forge shows the odds, in percent of the rarities it can make.
    const weights = sim.content.balance.mergeOdds[rarity] ?? {};
    const usable = RARITIES.filter((r) => sim.itemsByRarity[r].length > 0 && (weights[r] ?? 0) > 0);
    const total = usable.reduce((sum, r) => sum + weights[r]!, 0);
    const odds = usable.map((r) => ({ rarity: r, chance: Math.round((weights[r]! / total) * 100) }));
    merges.push({ rarity, into, uids: uids.slice(0, need), odds });
  }
  const hero = view.selectedUid === null ? undefined : ownedHeroes(sim).find((h) => h.uid === view.selectedUid);
  return {
    items: s.stash.map((item) => itemView(sim, item)),
    merges,
    mergeCount: need,
    equipTo: hero ? { uid: hero.uid, name: sim.heroDefs.get(hero.defId)!.name, free: hero.items.some((i) => i === null) } : null,
  };
}

/** The stats a talent card can show, in its reading order, with a label, an icon and a format. */
const STAT_ROWS: { key: StatKey; label: string; icon: string; format: (x: number) => string }[] = [
  { key: 'str', label: 'Strength', icon: 'a-str', format: (x) => String(Math.round(x)) },
  { key: 'agi', label: 'Agility', icon: 'a-agi', format: (x) => String(Math.round(x)) },
  { key: 'int', label: 'Intelligence', icon: 'a-int', format: (x) => String(Math.round(x)) },
  { key: 'damage', label: 'Damage', icon: 'sword', format: (x) => String(Math.round(x)) },
  { key: 'attackSpeed', label: 'Attack speed', icon: 'bolt', format: (x) => x.toFixed(2) },
  { key: 'range', label: 'Range', icon: 'range', format: (x) => num(Math.round(x * 10) / 10) },
  { key: 'critChance', label: 'Crit chance', icon: 'crit', format: (x) => `${Math.round(x * 100)}%` },
  { key: 'critMultiplier', label: 'Crit damage', icon: 'crit', format: (x) => `×${num(Math.round(x * 100) / 100)}` },
  { key: 'abilityPower', label: 'Spell power', icon: 'mana', format: (x) => String(Math.round(x)) },
  { key: 'stunPower', label: 'Stun power', icon: 'skull', format: (x) => `×${num(Math.round(x * 100) / 100)}` },
  { key: 'maxMana', label: 'Mana', icon: 'mana', format: (x) => String(Math.round(x)) },
  { key: 'manaRegen', label: 'Mana regen', icon: 'mana', format: (x) => `${num(Math.round(x * 10) / 10)}/s` },
];

/** The stats that differ between two sets, as card rows; the stats a talent names come first, at most `max`. */
function statRows(from: HeroStats, to: HeroStats, named: ReadonlySet<StatKey>, seconds: number | null, max: number): TalentStatView[] {
  const rows = STAT_ROWS.filter((r) => r.format(from[r.key]) !== r.format(to[r.key]));
  rows.sort((a, b) => Number(named.has(b.key)) - Number(named.has(a.key)));
  return rows.slice(0, max).map((r) => ({ label: r.label, icon: r.icon, before: r.format(from[r.key]), after: r.format(to[r.key]), seconds }));
}

/**
 * A talent's numbers on her (round 5 mockup `07-talent`): her stats now and with the talent's always-on bonuses,
 * then what its buffs add while they last. Computed by the sim's `statsWith`; nothing changes.
 */
function talentStats(sim: Sim, hero: HeroState, talent: TalentDef): TalentStatView[] {
  const own = talent.effects.flatMap((e) => (e.kind === 'stat' || (e.kind === 'aura' && e.self !== false) ? e.mods : []));
  const buffs = talent.effects.flatMap((e) =>
    e.kind === 'active' || e.kind === 'trigger' ? e.actions.flatMap((a) => (a.do === 'buff' ? [a] : [])) : [],
  );
  const now = hero.stats;
  const withOwn = own.length > 0 ? statsWith(sim, hero, own) : now;
  const rows = statRows(now, withOwn, new Set(own.map((m) => m.stat)), null, 4);
  for (const buff of buffs) {
    if (rows.length >= 4) break;
    const lasting = statsWith(sim, hero, [...own, ...buff.mods]);
    rows.push(...statRows(withOwn, lasting, new Set(buff.mods.map((m) => m.stat)), buff.seconds, 4 - rows.length));
  }
  return rows;
}

function talentPickView(sim: Sim, view: ViewState): TalentPickView | null {
  const s = sim.state;
  if (s.phase === 'won' || s.phase === 'lost') return null;
  const heroes = ownedHeroes(sim);
  const waiting = heroes.flatMap((h) => h.offers.flatMap((offer, slot) => (offer ? [{ hero: h, slot }] : [])));
  if (waiting.length === 0) return null;
  // Only the cards the player asked for open (a star on the roster and the card marks the others).
  // Opening the next offer by itself buried a newly hired hero under windows (owner, 2026-12-12).
  const open = view.talentFor ? waiting.find((w) => w.hero.uid === view.talentFor!.heroUid && w.slot === view.talentFor!.slot) : undefined;
  if (!open) return null;
  const { hero, slot } = open;
  const def = sim.heroDefs.get(hero.defId)!;
  return {
    heroUid: hero.uid,
    heroId: def.id,
    color: def.visual.color,
    heroName: def.name,
    heroLevel: hero.level,
    primary: def.primary,
    title: def.title,
    slot,
    ultimate: slot === sim.content.balance.talentSlotLevels.length - 1,
    cards: hero.offers[slot]!.map((id) => {
      const talent = sim.talentDefs.get(id)!;
      // The main effect is the first that is not a plain stat, so a talent that adds a stat and acts on hit
      // stamps "On hit".
      const parts = talent.effects.map(effectParts);
      const main = parts.find((p) => p.when !== 'Always on') ?? parts[0]!;
      const stats = talentStats(sim, hero, talent);
      // A plain stat bonus reads from its rows; its sentence stays only when the rows could not show it.
      const text = parts.flatMap((p, i) =>
        talent.effects[i]!.kind === 'stat' && stats.length > 0 ? [] : [p === main || p.when === main.when ? p.text : `${p.when}: ${p.text}`],
      );
      return {
        id,
        name: talent.name,
        kind: talent.kind,
        lines: talentLines(talent),
        when: main.when,
        mana: main.mana ?? null,
        cooldown: main.cooldown ?? null,
        chance: main.chance ?? null,
        text,
        stats,
      };
    }),
    more: waiting.length - 1,
    path: sim.content.balance.talentSlotLevels.map((level, i) => {
      const picked = hero.talents[i] ? sim.talentDefs.get(hero.talents[i]!)! : null;
      return {
        level,
        state: picked ? 'picked' : i === slot ? 'now' : hero.offers[i] ? 'waiting' : 'locked',
        ultimate: i === sim.content.balance.talentSlotLevels.length - 1,
        name: picked?.name ?? null,
        kind: picked?.kind ?? null,
      };
    }),
  };
}

function contractsView(sim: Sim): ContractsView {
  const s = sim.state;
  const names = new Map(sim.content.contracts.map((c) => [c.id, c.name]));
  const view = (c: ContractState): ContractView => {
    const enemy = sim.enemyDefs.get(c.enemyId);
    return {
      id: c.id,
      slot: c.slot,
      difficulty: c.difficulty,
      name: names.get(c.defId) ?? c.defId,
      enemyId: c.enemyId,
      enemyName: enemy?.name ?? c.enemyId,
      enemyKind: enemy?.kind ?? 'regular',
      count: c.count,
      reward: rewardText(c.reward),
      rewardShort: rewardShort(c.reward),
      rewardKind: c.reward.kind,
      rewardRarity: c.reward.kind === 'item' ? c.reward.rarity : null,
      accepted: c.accepted,
      leaked: c.leaked,
      level: c.level,
    };
  };
  return {
    open: s.phase === 'prep',
    max: s.portal.length,
    accepted: s.contracts.filter((c) => c.accepted).length,
    list: s.contracts.map(view),
    slots: portalSlots(sim).map((p) => ({
      slot: p.slot,
      difficulty: p.difficulty,
      contract: p.contract && view(p.contract),
      readyIn: p.readyIn,
      readyWave: p.contract ? 0 : s.portal[p.slot]!.readyWave,
      cooldown: p.cooldown,
      level: p.level,
      maxLevel: sim.content.balance.portal.maxLevel,
    })),
    attunement: s.attunement,
    unlocks: portalUnlocks(sim).map((u) => ({ attunement: u.attunement, kind: u.kind, id: u.id, name: u.name, text: u.text, reached: u.reached })),
    expeditions: sim.expeditions.map((def) => {
      const there = awayAt(sim, def.id);
      const total = Object.values(def.item).reduce((sum, w) => sum + (w ?? 0), 0);
      return {
        id: def.id,
        name: def.name,
        text: def.text,
        tier: def.tier,
        attunement: def.attunement,
        unlocked: s.attunement >= def.attunement,
        waves: def.waves,
        level: def.level,
        gold: def.gold,
        xp: def.xp,
        items: RARITIES.filter((r) => (def.item[r] ?? 0) > 0).map((r) => ({ rarity: r, chance: total > 0 ? def.item[r]! / total : 0 })),
        reward: `${def.gold} gold, ${def.xp} XP, item`,
        failShare: sim.content.balance.expedition.failShare,
        away: there
          ? {
              uid: there.hero.uid,
              heroId: there.hero.defId,
              name: sim.heroDefs.get(there.hero.defId)!.name,
              returnWave: there.returnWave,
              chance: expeditionChance(sim, there.hero, def),
              affinity: affinityView(sim, there.hero, def),
            }
          : null,
        blocker: expeditionBlocker(sim, def),
        returnWave: expeditionReturnWave(sim, def),
        chances: ownedHeroes(sim).map((h) => ({
          uid: h.uid,
          name: sim.heroDefs.get(h.defId)!.name,
          level: h.level,
          chance: expeditionChance(sim, h, def),
          affinity: affinityView(sim, h, def),
        })),
        favours: def.favours ? traitView(def.favours) : null,
        shuns: def.shuns ? traitView(def.shuns) : null,
        favouredBonus: sim.content.balance.expedition.affinity?.favoured ?? 0,
        shunnedPenalty: sim.content.balance.expedition.affinity?.shunned ?? 0,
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
      const r = account.heroStats[h.id];
      return {
        heroId: h.id,
        name: h.name,
        title: h.title,
        color: h.visual.color,
        attackType: h.attack.type,
        attackName: ATTACK_TYPE_NAMES[h.attack.type],
        unlocked,
        rule: unlocked || !rule ? null : ruleText(rule),
        runs: r?.runs ?? 0,
        wins: r?.wins ?? 0,
        kills: r?.kills ?? 0,
        damage: r?.damage ?? 0,
        bestLevel: r?.bestLevel ?? 0,
        mvps: r?.mvps ?? 0,
      };
    }),
    stats: { ...account.stats },
    title: accountTitle(PROGRESSION, account.level),
    nextTitle: PROGRESSION.titles.find((t) => t.level > account.level) ?? null,
    totalXp: xpToReach(PROGRESSION, account.level) + account.xp,
    track: levelTrack(account, sim),
    ladder: tierLadder(account, sim),
    clears: clearSteps(account, sim),
    history: account.history.map((r) => ({
      ...r,
      heroes: r.heroes.map((h) => ({ heroId: h.id, name: sim.heroDefs.get(h.id)?.name ?? h.id, level: h.level, damage: h.damage })),
    })),
    highestCleared: account.highestCleared,
    prestige: {
      stars: account.prestige,
      maxStars: RUNES.prestige.maxStars,
      needCleared: RUNES.prestige.needCleared,
      blocker: prestigeBlocker(account, RUNES),
      track: Array.from({ length: RUNES.prestige.maxStars }, (_, i) => ({
        star: i + 1,
        capacity: capacity(RUNES, { ...runeOwner(account), prestige: i + 1 }),
        runes: RUNES.runes.filter((r) => r.unlock.kind === 'prestige' && r.unlock.stars === i + 1).map((r) => r.id),
      })),
    },
    runes: runesView(account),
  };
}

/** Levels shown on the Progression track: from 1 to a few past the account's, and at least to the last title. */
const TRACK_AHEAD = 6;

/** A rune as a reward chip: its name, icon and school colour. */
function runeReward(runeId: string): RewardView {
  const rune = RUNES.runes.find((r) => r.id === runeId);
  const color = RUNES.schools.find((s) => s.id === rune?.school)?.color;
  return { kind: 'rune', text: rune?.name ?? runeId, runeId, ...(rune ? { icon: rune.icon } : {}), ...(color ? { color } : {}) };
}

function rewardView(r: LevelReward, sim: Sim): RewardView {
  if (r.kind === 'capacity') return { kind: 'capacity', text: `+${r.count} rune capacity` };
  if (r.kind === 'rune') return runeReward(r.runeId);
  if (r.kind === 'hero') return { kind: 'hero', text: sim.heroDefs.get(r.heroId)?.name ?? r.heroId, heroId: r.heroId };
  return { kind: 'title', text: r.name };
}

function levelTrack(account: Account, sim: Sim): LevelStepView[] {
  const lastTitle = PROGRESSION.titles[PROGRESSION.titles.length - 1]?.level ?? 1;
  const last = Math.max(account.level + TRACK_AHEAD, lastTitle);
  return Array.from({ length: last }, (_, i) => {
    const level = i + 1;
    const state = level < account.level ? 'done' : level === account.level ? 'now' : level === account.level + 1 ? 'next' : 'later';
    return { level, state, xp: level > 1 ? levelXp(PROGRESSION, level - 1) : 0, rewards: levelRewards(PROGRESSION, RUNES, level).map((r) => rewardView(r, sim)) };
  });
}

function tierLadder(account: Account, sim: Sim): TierStepView[] {
  const adv = sim.content.adventure;
  const top = highestTier(account, adv.maxTier);
  return Array.from({ length: adv.maxTier }, (_, i) => {
    const tier = i + 1;
    const r = account.tierStats[tier];
    return {
      tier,
      state: tier <= account.highestCleared ? 'cleared' : tier <= top ? 'open' : 'locked',
      hp: adv.hp[tier - 1] ?? 1,
      affixes: Math.min(adv.affixes.length, tier - 1),
      enemies: adv.countPerTier * (tier - 1),
      runs: r?.runs ?? 0,
      wins: r?.wins ?? 0,
      bestWave: r?.bestWave ?? 0,
      fastestWin: r?.fastestWin ?? 0,
    };
  });
}

/** The Adventures whose first clear gives something: a hero, a rune, or the right to prestige. */
function clearSteps(account: Account, sim: Sim): ClearStepView[] {
  const cleared = everCleared(account);
  const steps: ClearStepView[] = [];
  for (let tier = 1; tier <= sim.content.adventure.maxTier; tier++) {
    const rewards: RewardView[] = [];
    for (const u of PROGRESSION.heroUnlocks)
      if (u.rule.kind === 'clear' && u.rule.tier === tier) rewards.push({ kind: 'hero', text: sim.heroDefs.get(u.heroId)?.name ?? u.heroId, heroId: u.heroId });
    for (const r of RUNES.runes) if (r.unlock.kind === 'clear' && r.unlock.tier === tier) rewards.push(runeReward(r.id));
    if (tier === RUNES.prestige.needCleared) rewards.push({ kind: 'prestige', text: 'Prestige' });
    if (rewards.length) steps.push({ tier, done: tier <= cleared, rewards });
  }
  return steps;
}

function runesView(account: Account): RunesView {
  const owner = runeOwner(account);
  const ids = account.runes;
  const cap = capacity(RUNES, owner);
  const used = usedCapacity(RUNES, ids);
  return {
    capacity: cap,
    used,
    free: Math.max(0, cap - used),
    owned: RUNES.runes.filter((r) => unlocked(r, owner)).length,
    total: RUNES.runes.length,
    equipped: [...ids],
    nextCapacity: RUNES.capacity.levels.find((l) => l > account.level) ?? null,
    schools: RUNES.schools.map((school) => ({
      id: school.id,
      name: school.name,
      color: school.color,
      icon: school.icon,
      runes: RUNES.runes
        .filter((r) => r.school === school.id)
        .map((r) => {
          const on = ids.includes(r.id);
          return {
            id: r.id,
            name: r.name,
            icon: r.icon,
            color: school.color,
            cost: r.cost,
            text: r.text,
            drawback: r.drawback ?? null,
            owned: unlocked(r, owner),
            equipped: on,
            unlock: unlockText(r),
            block: on ? unequipBlocker(RUNES, owner, ids, r.id) : equipBlocker(RUNES, owner, ids, r.id),
          };
        }),
    })),
  };
}

const ENEMY_KIND = { regular: 'Regular', elite: 'Elite', boss: 'Boss' } as const;
const seconds = (t: number): string => `${t < 1 ? Math.round(t * 10) / 10 : Math.round(t)} s`;

/** The inspected enemy, with its numbers as the sim uses them right now (DESIGN.md, "Enemy card"). */
export function enemyView(sim: Sim, view: ViewState): EnemyView | null {
  if (view.enemyId === null) return null;
  const enemy = sim.state.enemies.find((e) => e.id === view.enemyId && e.hp > 0);
  const def = enemy && sim.enemyDefs.get(enemy.defId);
  if (!enemy || !def) return null;
  const mods = enemyModsFor(sim, enemy);
  const trait = enemy.trait === null ? undefined : sim.traitDefs.get(enemy.trait);
  const balance = sim.content.balance;
  const strongest = (kind: string): { value: number; time: number } => {
    let value = 0;
    let time = 0;
    for (const st of enemy.statuses) {
      if (st.kind !== kind) continue;
      value = kind === 'burn' ? value + st.value : Math.max(value, st.value);
      time = Math.max(time, st.time);
    }
    return { value, time };
  };
  const slow = strongest('slow');
  const shred = strongest('shred');
  const mark = strongest('mark');
  const burn = strongest('burn');

  const baseArmor = def.armor + mods.armor;
  const armor = baseArmor - shred.value;
  const armorTip = [
    armor > 0 ? `Every hit on it loses ${num(armor)} damage.` : armor < 0 ? `Every hit on it deals ${num(-armor)} extra damage.` : 'Hits on it lose nothing.',
    `A hit still deals at least ${balance.minDamage}. Burns ignore armour.`,
  ];
  if (mods.armor !== 0) armorTip.push(`This Adventure's affixes${trait?.armor ? ` and its ${trait.name} pack` : ''} add ${num(mods.armor)}.`);
  if (shred.value > 0) armorTip.push(`Shredded by ${num(shred.value)} right now (base ${num(baseArmor)}).`);

  const enraged = mods.enrageSpeed > 0 && enemy.hp < enemy.maxHp * mods.enrageBelow;
  let speed = def.speed * mods.speed * (enraged ? 1 + mods.enrageSpeed : 1);
  if (slow.value > 0) speed *= 1 - Math.min(balance.crowdControl.slowCap, slow.value);
  if (enemy.stun > 0) speed = 0;
  const speedTip = ['Cells of road it walks each second.'];
  if (enemy.stun > 0) speedTip.push('Stunned: it stands still.');
  else if (slow.value > 0) speedTip.push(`Slowed by ${percent(Math.min(balance.crowdControl.slowCap, slow.value))} right now.`);
  if (enraged) speedTip.push(`Enraged: ${percent(mods.enrageSpeed)} faster.`);

  // Bounty and experience grow with the wave it walks in (the kill pays def × the wave's multiplier).
  const wave = sim.waves[sim.state.wave - 1];
  const tenths = (v: number): string => num(Math.round(v * 10) / 10);
  const stats: EnemyView['stats'] = [
    { label: 'Armour', value: num(armor), tip: armorTip },
    { label: 'Speed', value: num(Math.round(speed * 10) / 10), tip: speedTip },
    {
      label: 'Bounty',
      value: tenths(def.bounty * (wave ? wave.bountyMult : 1)),
      tip: ['Gold paid when it dies. It grows a little every wave; fractions add up.'],
    },
    {
      label: 'Experience',
      value: tenths(def.xp * (wave ? wave.xpMult : 1)),
      tip: ['Shared by the heroes that hurt it, by damage dealt.'],
    },
    {
      label: 'Leak',
      value: def.endsRun ? 'Run' : num(def.leak),
      tip: def.endsRun ? ['If it reaches the citadel, the run is lost.'] : [`Citadel HP lost if it gets through.`],
    },
  ];

  const traits: string[] = [];
  if (def.kind === 'boss') traits.push('Boss: if it reaches the citadel, the run is lost.');
  else if (def.kind === 'elite') traits.push('Elite: tough, and it pays well.');
  traits.push(armorTrait(sim, enemy.armorType));
  if (enemy.contractId !== null) traits.push('Sent through the Portal: if it gets through, the contract fails.');
  if (def.drop) traits.push('Drops an item when it dies.');
  else {
    const chance = dropChance(sim, def, enemy.contractId !== null);
    if (chance > 0) traits.push(`${percent(Math.round(chance * 1000) / 1000)} chance to drop an item when it dies.`);
  }
  if (mods.regen > 0) traits.push(`Regenerates ${percent(mods.regen)} of its health each second.`);
  if (mods.control < 1) traits.push(`Shrugs off ${percent(1 - mods.control)} of stuns, slows and knockback.`);
  if (mods.enrageSpeed > 0) traits.push(`Below ${percent(mods.enrageBelow)} health it runs ${percent(mods.enrageSpeed)} faster.`);

  const statuses: string[] = [];
  if (enemy.stun > 0) statuses.push(`Stunned ${seconds(enemy.stun)}`);
  if (slow.value > 0) statuses.push(`Slowed ${percent(Math.min(balance.crowdControl.slowCap, slow.value))} for ${seconds(slow.time)}`);
  if (shred.value > 0) statuses.push(`Armour -${num(shred.value)} for ${seconds(shred.time)}`);
  if (mark.value > 0) statuses.push(`Takes ${percent(mark.value)} more damage for ${seconds(mark.time)}`);
  if (burn.value > 0) statuses.push(`Burning ${num(Math.round(burn.value))} per second for ${seconds(burn.time)}`);

  return {
    id: enemy.id,
    defId: enemy.defId,
    pact: enemy.contractId !== null && enemy.contractId !== undefined,
    name: def.name,
    kind: ENEMY_KIND[def.kind],
    color: def.visual.color,
    hp: Math.max(0, Math.ceil(enemy.hp)),
    maxHp: Math.round(enemy.maxHp),
    stats,
    armor: { type: enemy.armorType, name: ARMOR_TYPE_NAMES[enemy.armorType], tip: armorColumn(sim, enemy.armorType) },
    trait: trait ? { name: trait.name, description: trait.description } : null,
    traits,
    statuses,
    focus: sim.state.focusId === enemy.id,
  };
}

function builderView(sim: Sim, view: ViewState): BuilderView {
  const s = sim.state;
  const focusId = s.focusId;
  const enemy = focusId === null ? undefined : s.enemies.find((e) => e.id === focusId && e.hp > 0);
  const name = (hero: HeroState) => sim.heroDefs.get(hero.defId)!.name;
  const job = s.builder.job === null ? undefined : s.heroes.find((h) => h.uid === s.builder.job);
  return {
    selected: view.builder,
    targeting: view.targeting,
    focus: enemy ? (sim.enemyDefs.get(enemy.defId)?.name ?? null) : null,
    job: job ? { name: name(job), progress: job.progress, working: s.builder.working } : null,
    waiting: s.heroes.filter((h) => h.progress < 1 && h !== job).map(name),
  };
}

// ---------- economy ----------
//
// Command, Train, matchups and the coming wave (DESIGN.md sections 3.2 and 3.4).

function armorMatch(sim: Sim, attack: AttackType, armorType: ArmorType): ArmorMatchView {
  return { armorType, name: ARMOR_TYPE_NAMES[armorType], multiplier: sim.content.balance.damageTable[attack][armorType] };
}

function matchupView(sim: Sim, heroId: string, fullName: string, attack: AttackType): MatchupView {
  return {
    heroId,
    heroName: fullName.split(' ')[0]!,
    attackType: attack,
    attackName: ATTACK_TYPE_NAMES[attack],
    strong: strongAgainst(sim.content, attack).map((a) => armorMatch(sim, attack, a)),
    weak: weakAgainst(sim.content, attack).map((a) => armorMatch(sim, attack, a)),
    table: ARMOR_TYPES.map((a) => armorMatch(sim, attack, a)),
  };
}

/** "Heavy armour: Kaede and Orrin deal it more damage; Brann and Juno less." */
/** The damage table's column for one armour type, best attack first: "Light (Kaede) ×1.5". */
function armorColumn(sim: Sim, armorType: ArmorType): TipLine[] {
  const table = sim.content.balance.damageTable;
  return (Object.keys(table) as AttackType[])
    .map((attack) => ({ attack, multiplier: table[attack][armorType] }))
    .sort((a, b) => b.multiplier - a.multiplier)
    .map(({ attack, multiplier }) => {
      const names = sim.content.heroes.filter((h) => h.attack.type === attack).map((h) => h.name.split(' ')[0]!);
      const tone: TipTone | undefined = multiplier > 1 ? 'good' : multiplier < 1 ? 'bad' : undefined;
      return { label: `${ATTACK_TYPE_NAMES[attack]}${names.length > 0 ? ` (${names.join(', ')})` : ''}`, value: `×${num(multiplier)}`, tone };
    });
}

function armorTrait(sim: Sim, armorType: ArmorType): string {
  const heroes = (types: AttackType[]): string[] =>
    sim.content.heroes.filter((h) => types.includes(h.attack.type)).map((h) => h.name.split(' ')[0]!);
  const strong = heroes(attacksStrongAgainst(sim.content, armorType));
  const weak = heroes(attacksResistedBy(sim.content, armorType));
  const parts = [`${strong.length > 0 ? strong.join(', ') : 'no hero'} deal${strong.length === 1 ? 's' : ''} it more damage`];
  if (weak.length > 0) parts.push(`${weak.join(', ')} less`);
  const label = armorType === 'unarmored' ? ARMOR_TYPE_NAMES[armorType] : `${ARMOR_TYPE_NAMES[armorType]} armour`;
  return `${label}: ${parts.join('; ')}.`;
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
      // Command trades during waves too, like the shop (A14); Train stays between waves.
      canBuy: (prep || s.phase === 'combat') && price !== null && s.gold >= price && s.heroes.length + s.bench.length > 0,
    },
    train: ownedHeroes(sim).map((h) => {
      const cost = trainPrice(sim, h);
      return { heroUid: h.uid, price: cost, canTrain: prep && cost !== null && s.gold >= cost };
    }),
    matchups: sim.content.heroes.map((h) => matchupView(sim, h.id, h.name, h.attack.type)),
    nextWave: makeup && waveView(sim, makeup),
    upcoming: upcomingWaves(sim, 3).map((w) => waveView(sim, w)),
  };
}

const KIND_ORDER = { boss: 0, elite: 1, regular: 2 } as const;

function waveView(sim: Sim, makeup: WaveMakeup): NextWaveView {
  const s = sim.state;
  // The running wave counts down each kind (round 5 mockup `08-combat`): on the road plus still in the rift.
  const running = s.phase === 'combat' && makeup.wave === s.wave;
  return {
    wave: makeup.wave,
    kind: makeup.kind,
    // Bosses and elites first, so a busy wave never hides one behind "+N" in the dock.
    enemies: [...makeup.enemies].sort((a, b) => KIND_ORDER[sim.enemyDefs.get(a.enemyId)!.kind] - KIND_ORDER[sim.enemyDefs.get(b.enemyId)!.kind]).map((e) => {
      const trait = e.trait === null ? undefined : sim.traitDefs.get(e.trait);
      let left: number | null = null;
      let hp: number | null = null;
      if (running) {
        // A kind can come in two packs (with and without a wave trait): each row counts its own pack.
        const alive = s.enemies.filter((x) => x.defId === e.enemyId && x.trait === e.trait && x.hp > 0);
        left = alive.length + s.spawns.slice(s.spawnCursor).filter((x) => x.enemyId === e.enemyId && (x.trait ?? null) === e.trait).length;
        if (sim.enemyDefs.get(e.enemyId)!.kind !== 'regular' && alive.length > 0) {
          hp = alive.reduce((n, x) => n + x.hp, 0) / alive.reduce((n, x) => n + x.maxHp, 0);
        }
      }
      return {
        left,
        hp,
        enemyId: e.enemyId,
        name: sim.enemyDefs.get(e.enemyId)!.name,
        armorType: e.armorType,
        armorName: ARMOR_TYPE_NAMES[e.armorType],
        trait: trait ? { id: trait.id, name: trait.name, description: trait.description } : null,
        count: e.count,
        fromContracts: e.fromContracts,
      };
    }),
  };
}

function meterView(sim: Sim, view: ViewState): MeterView {
  const s = sim.state;
  const live = s.phase === 'combat';
  const seconds = s.waveTime;
  const rows: MeterRow[] = ownedHeroes(sim).map((h) => {
    const def = sim.heroDefs.get(h.defId)!;
    const wave = Math.round(h.waveDamage);
    const before = view.runDamage[h.uid] ?? 0;
    const bossWave = Math.round(view.bossDamage.wave[h.uid] ?? 0);
    return {
      uid: h.uid,
      heroId: h.defId,
      name: def.name,
      color: def.visual.color,
      wave,
      dps: seconds > 0.5 ? Math.round(h.waveDamage / seconds) : 0,
      run: Math.round(before + (live ? h.waveDamage : 0)),
      bossWave,
      bossRun: Math.round((view.bossDamage.run[h.uid] ?? 0) + (live ? bossWave : 0)),
    };
  });
  const key = view.meter.tab === 'wave' ? 'wave' : 'run';
  rows.sort((a, b) => b[key] - a[key] || a.uid - b.uid);
  return {
    open: view.meter.open,
    tab: view.meter.tab,
    wave: s.wave,
    live,
    seconds: Math.round(seconds),
    rows,
    waveTotal: rows.reduce((t, r) => t + r.wave, 0),
    runTotal: rows.reduce((t, r) => t + r.run, 0),
    bossWaveTotal: rows.reduce((t, r) => t + r.bossWave, 0),
    bossRunTotal: rows.reduce((t, r) => t + r.bossRun, 0),
  };
}

/** Builds the whole HUD view model. Cheap enough to run a few times per second. */
/** The player's settings, shown on the Settings screen. Not sim state and not view state: the app reads them from their own stores. */
export const DEFAULT_PREFS: SettingsView = { volume: 0.8, muted: false, music: 1, effects: 1, voice: 1, fps: true, uiScale: 1 };

export function buildSnapshot(sim: Sim, view: ViewState, account: Account, prefs: SettingsView = DEFAULT_PREFS): HudSnapshot {
  const phase = sim.state.phase;
  return {
    top: topView(sim, view),
    building: view.building,
    tip: view.titleOpen || view.menuOpen || view.result ? null : view.tip,
    shop: shopView(sim),
    roster: rosterView(sim, view),
    hero: heroView(sim, view),
    enemy: enemyView(sim, view),
    builder: builderView(sim, view),
    stash: stashView(sim, view),
    talentPick: talentPickView(sim, view),
    contracts: contractsView(sim),
    summary: view.result ? null : view.summary,
    meter: meterView(sim, view),
    result: view.result,
    account: accountView(account, sim),
    menu: {
      open: view.menuOpen,
      title: view.titleOpen,
      panel: view.panel,
      running: phase === 'prep' || phase === 'combat',
      settingsOpen: view.menuOpen && view.menuSettings,
      settings: prefs,
    },
    economy: economyView(sim),
  };
}
