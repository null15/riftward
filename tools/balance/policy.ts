import {
  ARMOR_TYPES,
  RARITIES,
  commandPrice,
  dispatch,
  expeditionBlocker,
  expeditionChance,
  spawnHp,
  trainPrice,
  upcomingWaves,
  waveBudget,
  type ArmorType,
  type AttackType,
  type EnemyDef,
  type ExpeditionDef,
  type HeroDef,
  type HeroState,
  type ItemDef,
  type Sim,
  type SimEvent,
  type StatKey,
} from '../../src/sim';

/**
 * Player policies for headless runs. A policy only uses `dispatch`, exactly
 * like the HUD, so whatever it achieves a player can achieve too.
 */
export interface Policy {
  name: string;
  /** Called before every wave. */
  onPrep(sim: Sim): void;
  /** Called during combat after a step that produced events. */
  onEvents(sim: Sim, events: readonly SimEvent[]): void;
}

/** Buys nothing and places nothing. The run must be lost early. */
export const doNothing: Policy = { name: 'nothing', onPrep() {}, onEvents() {} };

export interface SensibleOptions {
  /** Buy and equip items, merge spares. */
  items: boolean;
  /** Pick talents. */
  talents: boolean;
  /** Accept portal contracts when the last wave went well. */
  contracts: boolean;
  /** Most contracts signed per wave (the rules allow any number). */
  contractLimit: number;
  /** Reroll the shop with spare gold. */
  rerolls: boolean;
  /** Buy Command when a hired hero has no room on the field. Off: the team stays at the starting Command. */
  command: boolean;
  /** Train heroes with spare gold. */
  train: boolean;
  /** Use items that regular enemies drop. Off: such items stay in the stash, unused. */
  drops: boolean;
  /** Prefer heroes whose attack type beats the armour of the coming waves, when hiring and when choosing who fights. */
  matchups: boolean;
  /** Most heroes hired in a run. */
  maxHeroes: number;
  /** Between waves, move heroes that had nothing to shoot at. Off: a hero stays where she was first placed. */
  regroup: boolean;
  /** Send heroes Command keeps off the field, and with a big team the weakest one, on expeditions. */
  expeditions: boolean;
}

const ALL_ON: SensibleOptions = {
  items: true,
  talents: true,
  contracts: true,
  contractLimit: Infinity,
  rerolls: true,
  command: true,
  train: true,
  drops: true,
  matchups: true,
  maxHeroes: Infinity,
  regroup: true,
  expeditions: true,
};

/**
 * A passive player, like the owner's playtest ("I bought Kaede and I havent
 * done much"): hires one or two heroes (buying the Command the second needs),
 * places them, picks the talent cards that open on their own, and does
 * nothing else: no items, no Train, no contracts, no rerolls, no moves.
 * Adventure 1 must beat it.
 */
export const passive = (): Policy =>
  sensible(
    {
      items: false,
      contracts: false,
      rerolls: false,
      train: false,
      drops: false,
      matchups: false,
      maxHeroes: 2,
      regroup: false,
      expeditions: false,
    },
    'passive',
  );

/**
 * A sensible but not expert player: buys every hero it can afford and field
 * (buying Command for her when needed), preferring heroes whose attack type
 * beats the armour of the coming waves; puts each on the free tile that covers the most path where
 * enemies have been seen, moves a hero that had nothing to shoot at, spends the
 * rest on items, gives each item (bought or dropped) to the hero it suits best,
 * merges spares, trains the cheapest hero with spare gold, picks a talent as
 * soon as one is offered (an arbitrary card of the three), and signs portal
 * contracts while the citadel is not taking damage, more of them the longer
 * the waves stay clean. With matchups, Train and items also go first to the
 * heroes whose attack type beats the coming armour.
 */
export function sensible(options: Partial<SensibleOptions> = {}, name = 'sensible'): Policy {
  const opt = { ...ALL_ON, ...options };
  /** Leaks seen in the wave that just ended, to judge how safe a contract is. */
  let leaksBefore = 0;
  let cleanWaves = 0;
  /** How far along the path enemies got in the running wave, and the stretch the team should cover. */
  let reached = 0;
  let front = FIRST_FRONT;
  /** How far down the road (0 to 1) enemies got in the last wave that was not a boss wave. */
  let lastReach = 0;
  /** Contract threat signed for the coming wave, and for the last wave that was not a boss wave and did not leak (shares of a wave's budget). */
  let signedShare = 0;
  let handled = 0;
  let wasBossWave = false;
  /** Items regular enemies dropped, when the policy must not use them. */
  const ignored = new Set<number>();

  function onPrep(sim: Sim): void {
    const s = sim.state;
    const leaks = s.stats.leaks - leaksBefore;
    leaksBefore = s.stats.leaks;
    cleanWaves = s.wave === 0 ? 0 : leaks === 0 ? cleanWaves + 1 : 0;
    // A boss walks far down the road whatever the team does: the front and the
    // contract appetite follow the last wave that was not a boss wave.
    const last = sim.waves[s.wave - 1];
    if (last && last.kind !== 'boss' && last.kind !== 'final') {
      front = Math.max(FIRST_FRONT, Math.min(sim.map.length, reached + 3));
      lastReach = reached / sim.map.length;
      handled = leaks === 0 ? signedShare : 0;
    }
    signedShare = 0;
    reached = 0;
    // A boss walks the whole path and must not leak: cover as much path as possible instead of the entrance.
    const next = sim.waves[s.wave];
    const bossWave = next !== undefined && (next.kind === 'boss' || next.kind === 'final');
    const stretch = bossWave ? sim.map.length : front;

    if (opt.talents) pickTalents(sim);
    shop(sim, opt);
    // A hero that had nothing to shoot at moves up to where the fighting is.
    // Before and after a boss wave everybody takes a new position.
    const regroup = bossWave !== wasBossWave;
    wasBossWave = bossWave;
    if (s.wave > 0 && opt.regroup) {
      for (const hero of [...s.heroes]) {
        if (regroup || hero.waveDamage === 0) dispatch(sim, { type: 'benchHero', heroUid: hero.uid });
      }
    }
    if (opt.matchups) fieldForMatchups(sim);
    placeBench(sim, stretch, opt.matchups);
    if (opt.expeditions) sendExpeditions(sim, cleanWaves);
    if (opt.items) manageItems(sim, ignored, opt.matchups);
    if (opt.train) train(sim, 0, false, opt.matchups);
    if (opt.talents) pickTalents(sim);
    if (opt.contracts) signedShare = signContracts(sim, cleanWaves, lastReach, handled, opt.contractLimit);
  }

  function onEvents(sim: Sim, events: readonly SimEvent[]): void {
    for (const enemy of sim.state.enemies) if (enemy.dist > reached) reached = enemy.dist;
    for (const e of events) {
      if (e.type === 'itemDropped' && !opt.drops && sim.enemyDefs.get(e.enemyDefId)!.kind === 'regular') ignored.add(e.itemUid);
    }
    for (const e of events) {
      if (e.type === 'talentOffered' && opt.talents) pickTalents(sim);
      else if (e.type === 'itemGained' && opt.items) manageItems(sim, ignored, opt.matchups);
    }
  }

  return { name, onPrep, onEvents };
}

// ---------- talents ----------

function pickTalents(sim: Sim): void {
  const s = sim.state;
  for (const hero of [...s.heroes, ...s.bench]) {
    for (let slot = 0; slot < hero.offers.length; slot++) {
      // Picking one card can open the next slot's offer, so read the offer fresh each time.
      const offer = hero.offers[slot];
      if (!offer) continue;
      // An arbitrary but repeatable choice: the bot is not a talent expert.
      const index = (hero.uid * 7 + slot * 3 + s.wave) % offer.length;
      dispatch(sim, { type: 'pickTalent', heroUid: hero.uid, slot, talentId: offer[index]! });
    }
  }
}

// ---------- shop ----------

function shop(sim: Sim, opt: SensibleOptions): void {
  const s = sim.state;
  for (let round = 0; round < 3; round++) {
    // Heroes first: the best one the gold allows, as long as she can take the field
    // (with one more Command if needed). With matchups, a hero whose attack type beats
    // the armour of the coming waves counts for more than her price.
    for (;;) {
      const owned = s.heroes.length + s.bench.length;
      const extra = owned < s.command ? 0 : opt.command ? commandPrice(sim) : null;
      if (extra === null || owned >= opt.maxHeroes) break;
      let best = -1;
      let bestScore = 0;
      for (let slot = 0; slot < s.shop.heroes.length; slot++) {
        const offer = s.shop.heroes[slot];
        if (!offer || offer.price + extra > s.gold) continue;
        const def = sim.heroDefs.get(offer.heroId)!;
        const score = offer.price * (opt.matchups ? typeValue(sim, def.attack.type, comingShares(sim, 3)) : 1);
        if (score > bestScore) {
          best = slot;
          bestScore = score;
        }
      }
      if (best < 0 || !dispatch(sim, { type: 'buyHero', slot: best }).ok) break;
    }
    // Room on the field for every hero bought.
    if (opt.command) {
      while (s.heroes.length + s.bench.length > s.command && dispatch(sim, { type: 'buyCommand' }).ok) {
        // bought one
      }
    }

    // Keep gold for the next hero, and her Command, while the team is small.
    const owned = s.heroes.length + s.bench.length;
    const wanted = Math.min(5, s.heroPool.length);
    const command = opt.command && owned >= s.command && owned < wanted ? (commandPrice(sim) ?? 0) : 0;
    const reserve = (owned < 3 ? 70 : owned < wanted ? 40 : 0) + command;

    // A level that opens a talent slot is worth more than another item.
    if (opt.train && round === 0) train(sim, reserve, true, opt.matchups);

    if (opt.items) {
      const slots = s.shop.items
        .map((offer, slot) => ({ offer, slot }))
        .filter((x) => x.offer !== null)
        .sort((a, b) => b.offer!.price - a.offer!.price);
      for (const { offer, slot } of slots) {
        if (s.gold - offer!.price >= reserve) dispatch(sim, { type: 'buyItem', slot });
      }
    }

    const spare = 80 + s.wave * 12;
    if (!opt.rerolls || s.gold < s.shop.rerollCost + spare || !dispatch(sim, { type: 'rerollShop' }).ok) break;
  }
}

// ---------- matchups ----------

type Shares = Record<ArmorType, number>;

/**
 * Share of the enemy HP of each armour type over the next `waves` waves, as the HUD's wave preview
 * shows them (`upcomingWaves`: pack traits included, contracts signed so far on the next wave).
 */
function comingShares(sim: Sim, waves: number): Shares {
  const shares = Object.fromEntries(ARMOR_TYPES.map((a) => [a, 0])) as Shares;
  let total = 0;
  for (const makeup of upcomingWaves(sim, waves)) {
    const wave = sim.waves[makeup.wave - 1]!;
    for (const entry of makeup.enemies) {
      const trait = entry.trait === null ? undefined : sim.traitDefs.get(entry.trait);
      const hp = spawnHp(sim.enemyDefs.get(entry.enemyId)!, wave, trait) * entry.count;
      shares[entry.armorType] += hp;
      total += hp;
    }
  }
  if (total > 0) for (const a of ARMOR_TYPES) shares[a] /= total;
  return shares;
}

/** The damage multiplier an attack type averages over the coming enemy HP (1 when nothing is coming). */
function typeValue(sim: Sim, attack: AttackType, shares: Shares): number {
  const row = sim.content.balance.damageTable[attack];
  let value = 0;
  let total = 0;
  for (const a of ARMOR_TYPES) {
    value += shares[a] * row[a];
    total += shares[a];
  }
  return total > 0 ? value / total : 1;
}

/** A rough measure of a hero's strength: her price, her level, her items. */
function power(sim: Sim, hero: HeroState): number {
  const def = sim.heroDefs.get(hero.defId)!;
  const items = hero.items.filter((i) => i !== null).length;
  return sim.content.balance.shop.heroPrice[def.rarity] * (1 + 0.15 * (hero.level - 1)) * (1 + 0.08 * items);
}

/** How much the hero is worth in the next wave. */
function matchupValue(sim: Sim, hero: HeroState, shares: Shares): number {
  return power(sim, hero) * typeValue(sim, sim.heroDefs.get(hero.defId)!.attack.type, shares);
}

/**
 * When more heroes are owned than Command allows on the field, the ones worth
 * most against the next wave fight: the best benched hero replaces the weakest
 * fielded one when she is worth at least 10% more.
 */
function fieldForMatchups(sim: Sim): void {
  const s = sim.state;
  if (s.bench.length === 0 || s.heroes.length < s.command) return;
  const shares = comingShares(sim, 1);
  const bench = [...s.bench].sort((a, b) => matchupValue(sim, b, shares) - matchupValue(sim, a, shares))[0]!;
  const field = [...s.heroes].sort((a, b) => matchupValue(sim, a, shares) - matchupValue(sim, b, shares))[0]!;
  // One swap per wave; placeBench then puts the better hero in the freed place.
  if (matchupValue(sim, bench, shares) > 1.1 * matchupValue(sim, field, shares)) dispatch(sim, { type: 'benchHero', heroUid: field.uid });
}

// ---------- expeditions ----------

/** Least chance the bot accepts for a deeper destination; below it the nearest open one will do. */
const EXPEDITION_CHANCE = 0.6;
/** A big team: with this many heroes on the field and two clean waves, the weakest may go too. */
const EXPEDITION_TEAM = 5;

/**
 * Sends heroes through the Portal (DESIGN.md 3.5). Every hero Command keeps on the bench goes, to the
 * deepest open destination where her chance is at least 60% (else the nearest open one). With five
 * heroes on the field and two clean waves behind, the weakest fielded hero goes too, on a trip that
 * misses no elite or boss wave. One hero per destination; the rules keep one hero home.
 */
function sendExpeditions(sim: Sim, cleanWaves: number): void {
  const s = sim.state;
  const best = (hero: HeroState, ok: (def: ExpeditionDef) => boolean): ExpeditionDef | null => {
    const open = sim.content.expeditions.filter((d) => expeditionBlocker(sim, d) === null && ok(d));
    const sure = open.filter((d) => expeditionChance(sim, hero, d) >= EXPEDITION_CHANCE);
    return sure.at(-1) ?? open[0] ?? null;
  };
  for (const hero of [...s.bench]) {
    const def = best(hero, () => true);
    if (def) dispatch(sim, { type: 'sendExpedition', heroUid: hero.uid, expeditionId: def.id });
  }
  if (s.heroes.length < EXPEDITION_TEAM || cleanWaves < 2) return;
  const quiet = (def: ExpeditionDef): boolean => {
    for (let w = s.wave; w < s.wave + def.waves; w++) if (sim.waves[w]?.kind !== 'normal') return false;
    return true;
  };
  const weakest = [...s.heroes].sort((a, b) => power(sim, a) - power(sim, b))[0]!;
  const def = best(weakest, quiet);
  if (def) dispatch(sim, { type: 'sendExpedition', heroUid: weakest.uid, expeditionId: def.id });
}

// ---------- training ----------

/**
 * Buys levels for heroes on the field and keeps `reserve` gold. With
 * `slotsOnly`, only levels that open a talent slot (before the items);
 * otherwise any level with gold to spare, the cheapest first (the lowest hero).
 * With `matchups`, a hero whose attack type suits the coming waves counts as
 * cheaper: her price is divided by her type's average multiplier.
 */
function train(sim: Sim, reserve: number, slotsOnly: boolean, matchups: boolean): void {
  const s = sim.state;
  const slotLevels = sim.content.balance.talentSlotLevels;
  const keep = reserve + (slotsOnly ? 20 + 4 * s.wave : 40 + 6 * s.wave);
  const shares = matchups ? comingShares(sim, 3) : null;
  for (;;) {
    let best: HeroState | null = null;
    let bestPrice = Infinity;
    for (const hero of s.heroes) {
      const price = trainPrice(sim, hero);
      if (price === null || s.gold - price < keep) continue;
      if (slotsOnly && !slotLevels.includes(hero.level + 1)) continue;
      const cost = shares ? price / typeValue(sim, sim.heroDefs.get(hero.defId)!.attack.type, shares) : price;
      if (cost < bestPrice) {
        best = hero;
        bestPrice = cost;
      }
    }
    if (!best || !dispatch(sim, { type: 'trainHero', heroUid: best.uid }).ok) return;
  }
}

// ---------- placement ----------

/** Cells of path the first hero is asked to cover, counted from the rift. */
const FIRST_FRONT = 12;
/** Path sample points per cell. */
const SAMPLES_PER_CELL = 4;

function pathSamples(sim: Sim): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  const points = sim.map.points;
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i]!;
    const b = points[i + 1]!;
    for (let k = 0; k < SAMPLES_PER_CELL; k++) {
      const f = k / SAMPLES_PER_CELL;
      out.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
    }
  }
  return out;
}

/**
 * Puts every benched hero on the free tile that covers the most path inside
 * the front: the first `front` cells, where enemies have actually been seen.
 * Path beyond the front counts a little, so ties go to the tile with more reach.
 */
function placeBench(sim: Sim, front: number, matchups: boolean): void {
  const s = sim.state;
  if (s.bench.length === 0) return;
  const samples = pathSamples(sim);
  const { cols } = sim.map.def;
  const frontSamples = front * SAMPLES_PER_CELL;
  // Command may not hold everyone: with matchups the heroes worth most against the next wave go first.
  const order = [...s.bench];
  if (matchups) {
    const shares = comingShares(sim, 1);
    order.sort((a, b) => matchupValue(sim, b, shares) - matchupValue(sim, a, shares));
  }
  for (const hero of order) {
    if (s.heroes.length >= s.command) return;
    // How many heroes already cover each sample: a covered stretch is worth a little less.
    const covered = samples.map((p) => {
      let n = 0;
      for (const h of s.heroes) if (Math.hypot(p.x - (h.col + 0.5), p.y - (h.row + 0.5)) <= h.stats.range) n += 1;
      return n;
    });
    const r2 = hero.stats.range * hero.stats.range;
    let best: { col: number; row: number } | null = null;
    let bestScore = -1;
    for (const key of sim.map.buildTiles) {
      const col = key % cols;
      const row = Math.floor(key / cols);
      if (s.heroes.some((h) => h.col === col && h.row === row)) continue;
      let score = 0;
      for (let i = 0; i < samples.length; i++) {
        const dx = samples[i]!.x - (col + 0.5);
        const dy = samples[i]!.y - (row + 0.5);
        if (dx * dx + dy * dy <= r2) score += (i < frontSamples ? 1 : 0.1) / (1 + 0.1 * covered[i]!);
      }
      if (score > bestScore) {
        bestScore = score;
        best = { col, row };
      }
    }
    if (best) dispatch(sim, { type: 'placeHero', heroUid: hero.uid, col: best.col, row: best.row });
  }
}

// ---------- items ----------

/** How much a hero of this primary attribute gains from one stat, 0 to 1. */
function statWeight(hero: HeroDef, stat: StatKey): number {
  const caster = hero.primary === 'int';
  switch (stat) {
    case 'str':
    case 'agi':
    case 'int':
      return stat === hero.primary ? 1 : stat === 'agi' && !caster ? 0.5 : 0.25;
    case 'damage':
    case 'attackSpeed':
    case 'critChance':
    case 'critMultiplier':
      return caster ? 0.5 : 1;
    case 'abilityPower':
      return caster ? 1 : 0.15;
    case 'maxMana':
    case 'manaRegen':
      return caster ? 0.8 : 0.4;
    case 'range':
      return 0.8;
    case 'stunPower':
      return hero.primary === 'str' ? 0.6 : 0.1;
  }
}

function fit(hero: HeroDef, item: ItemDef): number {
  let sum = 0;
  for (const m of item.mods) sum += statWeight(hero, m.stat);
  return item.mods.length > 0 ? sum / item.mods.length : 0;
}

const rank = (sim: Sim, defId: string): number => RARITIES.indexOf(sim.itemDefs.get(defId)!.rarity);

function manageItems(sim: Sim, ignored: ReadonlySet<number>, matchups: boolean): void {
  const s = sim.state;
  const heroes = (): HeroState[] => [...s.heroes, ...s.bench];
  const stash = () => s.stash.filter((i) => !ignored.has(i.uid));
  // With matchups, a hero whose attack type beats the coming armour gets more out of an item.
  const shares = matchups ? comingShares(sim, 3) : null;
  const typeFit = (hero: HeroState): number => (shares ? typeValue(sim, sim.heroDefs.get(hero.defId)!.attack.type, shares) : 1);
  for (let pass = 0; pass < 12; pass++) {
    let changed = false;

    // Best items first, each to the hero it suits best that still has a free slot.
    for (const item of stash().sort((a, b) => rank(sim, b.defId) - rank(sim, a.defId))) {
      const def = sim.itemDefs.get(item.defId)!;
      let best: HeroState | null = null;
      let bestScore = 0;
      for (const hero of heroes()) {
        if (!hero.items.some((i) => i === null)) continue;
        // Carries first: a hero that deals more of the damage gets more out of an item.
        const score = fit(sim.heroDefs.get(hero.defId)!, def) * (1 + hero.totalDamage / (1 + s.stats.damage)) * typeFit(hero);
        if (score > bestScore) {
          best = hero;
          bestScore = score;
        }
      }
      if (best && dispatch(sim, { type: 'equipItem', itemUid: item.uid, heroUid: best.uid }).ok) changed = true;
    }

    // Everything is full: swap in a stash item for the weakest equipped item of a lower rarity.
    for (const item of stash().sort((a, b) => rank(sim, b.defId) - rank(sim, a.defId))) {
      let target: { hero: HeroState; slot: number; rank: number } | null = null;
      for (const hero of heroes()) {
        hero.items.forEach((equipped, slot) => {
          if (!equipped) return;
          const r = rank(sim, equipped.defId);
          if (r < rank(sim, item.defId) && (!target || r < target.rank)) target = { hero, slot, rank: r };
        });
      }
      const t = target as { hero: HeroState; slot: number; rank: number } | null;
      if (t && dispatch(sim, { type: 'equipItem', itemUid: item.uid, heroUid: t.hero.uid, slot: t.slot }).ok) changed = true;
    }

    // Spares that nobody can carry: merge three of a rarity into one of the next.
    for (const rarity of RARITIES) {
      const same = stash().filter((i) => sim.itemDefs.get(i.defId)!.rarity === rarity);
      if (same.length >= sim.content.balance.mergeCount && heroes().every((h) => h.items.every((i) => i !== null))) {
        const uids = same.slice(0, sim.content.balance.mergeCount).map((i) => i.uid);
        if (dispatch(sim, { type: 'mergeItems', itemUids: uids }).ok) changed = true;
      }
    }
    if (!changed) break;
  }
}

// ---------- contracts ----------

/**
 * Extra enemies a sensible player takes on, as a share of the next wave's
 * threat budget, after 1, 2, 3, 4 and 5 or more clean waves in a row.
 */
const CONTRACT_APPETITE = [0, 0.35, 0.6, 1, 1.2, 1.5];
/** The most the appetite grows from one wave to the next, as a share of a wave. */
const CONTRACT_STEP = 0.35;
/**
 * How far down the road (share of its length) enemies of the last wave that
 * was not a boss wave got: below the first value the appetite holds, below
 * the second it is halved, past it nothing is signed. A boss wave has a small
 * threat budget, so it says little about the next one.
 */
const SAFE_REACH = [0.35, 0.55];

/**
 * Signs portal contracts while the Ward is safe: nothing while a lone hero
 * holds the field, before a boss, after a leak or below 60% of the Ward's
 * HP; otherwise contracts up to a share of the next wave's threat that grows
 * with the clean waves behind (`CONTRACT_APPETITE`) and shrinks when the last
 * wave got far down the road (`SAFE_REACH`). It grows step by step: at most
 * `CONTRACT_STEP` of a wave more than the last wave that was held without a
 * leak. Hardest slot first, since a harder slot pays more for each enemy.
 * Elites only after three clean waves, one Rift Knight at a time. At most
 * `most` contracts a wave. Returns the share of the wave's budget signed.
 */
function signContracts(sim: Sim, cleanWaves: number, lastReach: number, handled: number, most: number): number {
  const s = sim.state;
  if (s.heroes.length < 2) return 0;
  const nextWave = sim.waves[s.wave];
  if (!nextWave || nextWave.kind === 'boss' || nextWave.kind === 'final') return 0;
  if (cleanWaves < 1 || s.baseHp < sim.content.balance.baseHp * 0.6) return 0;
  const budget = waveBudget(sim.content.waves, s.wave + 1);
  const safety = lastReach < SAFE_REACH[0]! ? 1 : lastReach < SAFE_REACH[1]! ? 0.5 : 0;
  const appetite = Math.min(CONTRACT_APPETITE[Math.min(cleanWaves, CONTRACT_APPETITE.length - 1)]!, handled + CONTRACT_STEP);
  let room = appetite * budget * safety;
  let taken = 0;
  let signed = 0;
  for (const contract of [...s.contracts].sort((a, b) => b.difficulty - a.difficulty)) {
    if (signed >= most) break;
    const def = sim.enemyDefs.get(contract.enemyId)!;
    if (def.kind !== 'regular' && (cleanWaves < 3 || contract.count > 1)) continue;
    const threat = contract.count * threatOf(sim, def);
    if (threat > room) continue;
    if (dispatch(sim, { type: 'setContract', contractId: contract.id, accepted: true }).ok) {
      signed += 1;
      room -= threat;
      taken += threat;
    }
  }
  return taken / budget;
}

/** Elites and bosses cost no wave budget: count them by HP, in Rift Slimes (the first regular). */
function threatOf(sim: Sim, def: EnemyDef): number {
  if (def.threat > 0) return def.threat;
  const unit = sim.content.enemies.find((e) => e.kind === 'regular')!;
  return (def.hp / unit.hp) * unit.threat;
}
