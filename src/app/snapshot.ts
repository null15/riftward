import type { TipView } from './tutorial';
import type { BuildingId } from '@/data/buildings';
import { PROGRESSION } from '@/data/progression';
import { highestTier, levelXp, ruleText, type Account } from '@/meta/account';
import { RARITIES, nextRarity, xpToNext, type Attribute, type HeroState, type ItemInstance, type Rarity, type Sim } from '@/sim';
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
  /** Heroes picked together with a drag box (two or more), or empty. */
  groupUids: number[];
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
  /** The title screen, shown at boot until the player presses Play. */
  titleOpen: boolean;
  notice: string | null;
  /** The first-run tip to show, worked out by the app (src/app/tutorial.ts). */
  tip: TipView | null;
}

export function newViewState(): ViewState {
  return {
    selectedUid: null,
    groupUids: [],
    building: null,
    placingUid: null,
    paused: false,
    talentFor: null,
    talentSnoozed: false,
    summary: null,
    result: null,
    menuOpen: false,
    titleOpen: false,
    notice: null,
    tip: null,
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
  const k = balance.attr;
  const pct = (x: number) => percent(Math.round(x * 1000) / 1000);
  const mainLine = (key: Attribute) =>
    key === def.primary ? [`Her main attribute: each point also adds ${num(k.damagePerPrimary)} damage to her attacks.`] : [];
  // What each attribute does, with her current totals (DESIGN.md section 3.2; formulas in src/sim/stats.ts).
  const attributeTip: Record<Attribute, string[]> = {
    str: [
      `Each point adds ${pct(k.stunPowerPerStr)} stun and knockback power.`,
      ...mainLine('str'),
      `Her stun power now: ${pct(st.stunPower)}.`,
    ],
    agi: [
      `Each point adds ${pct(k.attackSpeedPerAgi)} attack speed and ${pct(k.critPerAgi)} critical chance.`,
      ...mainLine('agi'),
    ],
    int: [
      `Each point adds ${num(k.abilityPowerPerInt)} ability power, ${num(k.manaPerInt)} mana and ${num(k.manaRegenPerInt)} mana per second.`,
      ...mainLine('int'),
      `Her ability power now: ${num(Math.round(st.abilityPower))}. Mana per second: ${num(Math.round(st.manaRegen * 10) / 10)}.`,
    ],
  };
  const attribute = (key: Attribute) => ({ label: ATTRIBUTE_CARD[key], value: String(Math.round(st[key])), hi: key === def.primary, tip: attributeTip[key] });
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
      {
        label: 'Damage',
        value: num(Math.round(st.damage)),
        hi: false,
        tip: ['Damage of each attack, before the target\'s armour.', `${ATTRIBUTE_LABEL[def.primary]}, her main attribute, adds ${num(k.damagePerPrimary)} per point.`],
      },
      attribute('str'),
      { label: 'Speed', value: st.attackSpeed.toFixed(2), hi: false, tip: ['Attacks per second.', `Each point of Agility adds ${pct(k.attackSpeedPerAgi)}.`] },
      attribute('agi'),
      { label: 'Range', value: num(Math.round(st.range * 10) / 10), hi: false, tip: ['How far she reaches, in road tiles.'] },
      attribute('int'),
      {
        label: 'Critical',
        value: percent(Math.round(st.critChance * 100) / 100),
        hi: false,
        tip: [`Chance that an attack deals ×${num(st.critMultiplier)} damage.`, `Each point of Agility adds ${pct(k.critPerAgi)}, up to ${pct(balance.critCap)}.`],
      },
      {
        label: 'Mana',
        value: String(Math.round(st.maxMana)),
        hi: false,
        tip: ['Spent on her active talents.', `She regains ${num(Math.round(st.manaRegen * 10) / 10)} per second. Intelligence adds more.`],
      },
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
  // Only the cards the player asked for open (a star on the roster and the card marks the others).
  // Opening the next offer by itself buried a newly hired hero under windows (owner, 2026-12-12).
  const open = view.talentFor ? waiting.find((w) => w.hero.uid === view.talentFor!.heroUid && w.slot === view.talentFor!.slot) : undefined;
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
      return { heroId: h.id, name: h.name, title: h.title, color: h.visual.color, unlocked, rule: unlocked || !rule ? null : ruleText(rule) };
    }),
    stats: { ...account.stats },
  };
}

/** Builds the whole HUD view model. Cheap enough to run a few times per second. */
export function buildSnapshot(sim: Sim, view: ViewState, account: Account): HudSnapshot {
  const phase = sim.state.phase;
  return {
    top: topView(sim, view),
    building: view.building,
    tip: view.titleOpen || view.menuOpen || view.result ? null : view.tip,
    shop: shopView(sim),
    roster: rosterView(sim, view),
    hero: heroView(sim, view),
    stash: stashView(sim, view),
    talentPick: talentPickView(sim, view),
    contracts: contractsView(sim),
    summary: view.result ? null : view.summary,
    result: view.result,
    account: accountView(account, sim),
    menu: { open: view.menuOpen, title: view.titleOpen, running: phase === 'prep' || phase === 'combat' },
  };
}
