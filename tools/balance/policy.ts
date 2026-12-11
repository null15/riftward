import { RARITIES, dispatch, type HeroDef, type HeroState, type ItemDef, type Sim, type SimEvent, type StatKey } from '../../src/sim';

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
  /** Reroll the shop with spare gold. */
  rerolls: boolean;
}

const ALL_ON: SensibleOptions = { items: true, talents: true, contracts: true, rerolls: true };

/**
 * A sensible but not expert player: buys every hero it can afford, puts each on
 * the free tile that covers the most path where enemies have been seen, moves
 * a hero that had nothing to shoot at, spends the rest on items, gives
 * each item to the hero it suits best, merges spares, picks a talent as soon as
 * one is offered (an arbitrary card of the three), and signs portal contracts
 * while the citadel is not taking damage.
 */
export function sensible(options: Partial<SensibleOptions> = {}, name = 'sensible'): Policy {
  const opt = { ...ALL_ON, ...options };
  /** Leaks seen in the wave that just ended, to judge how safe a contract is. */
  let leaksBefore = 0;
  let cleanWaves = 0;
  /** How far along the path enemies got in the running wave, and the stretch the team should cover. */
  let reached = 0;
  let front = FIRST_FRONT;
  let wasBossWave = false;

  function onPrep(sim: Sim): void {
    const s = sim.state;
    const leaks = s.stats.leaks - leaksBefore;
    leaksBefore = s.stats.leaks;
    cleanWaves = s.wave === 0 ? 0 : leaks === 0 ? cleanWaves + 1 : 0;
    if (s.wave > 0) front = Math.max(FIRST_FRONT, Math.min(sim.map.length, reached + 3));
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
    if (s.wave > 0) {
      for (const hero of [...s.heroes]) {
        if (regroup || hero.waveDamage === 0) dispatch(sim, { type: 'benchHero', heroUid: hero.uid });
      }
    }
    placeBench(sim, stretch);
    if (opt.items) manageItems(sim);
    if (opt.talents) pickTalents(sim);
    if (opt.contracts) signContracts(sim, cleanWaves);
  }

  function onEvents(sim: Sim, events: readonly SimEvent[]): void {
    for (const enemy of sim.state.enemies) if (enemy.dist > reached) reached = enemy.dist;
    for (const e of events) {
      if (e.type === 'talentOffered' && opt.talents) pickTalents(sim);
      else if (e.type === 'itemGained' && opt.items) manageItems(sim);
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
    // Heroes first, the most expensive one the gold allows.
    for (;;) {
      let best = -1;
      for (let slot = 0; slot < s.shop.heroes.length; slot++) {
        const offer = s.shop.heroes[slot];
        if (offer && offer.price <= s.gold && (best < 0 || offer.price > s.shop.heroes[best]!.price)) best = slot;
      }
      if (best < 0 || !dispatch(sim, { type: 'buyHero', slot: best }).ok) break;
    }

    if (opt.items) {
      // Keep gold for the next hero while the team is small.
      const owned = s.heroes.length + s.bench.length;
      const reserve = owned < 3 ? 70 : owned < Math.min(5, s.heroPool.length) ? 40 : 0;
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
function placeBench(sim: Sim, front: number): void {
  const s = sim.state;
  if (s.bench.length === 0) return;
  const samples = pathSamples(sim);
  const { cols } = sim.map.def;
  const frontSamples = front * SAMPLES_PER_CELL;
  for (const hero of [...s.bench]) {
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

function manageItems(sim: Sim): void {
  const s = sim.state;
  const heroes = (): HeroState[] => [...s.heroes, ...s.bench];
  for (let pass = 0; pass < 12; pass++) {
    let changed = false;

    // Best items first, each to the hero it suits best that still has a free slot.
    for (const item of [...s.stash].sort((a, b) => rank(sim, b.defId) - rank(sim, a.defId))) {
      const def = sim.itemDefs.get(item.defId)!;
      let best: HeroState | null = null;
      let bestScore = 0;
      for (const hero of heroes()) {
        if (!hero.items.some((i) => i === null)) continue;
        // Carries first: a hero that deals more of the damage gets more out of an item.
        const score = fit(sim.heroDefs.get(hero.defId)!, def) * (1 + hero.totalDamage / (1 + s.stats.damage));
        if (score > bestScore) {
          best = hero;
          bestScore = score;
        }
      }
      if (best && dispatch(sim, { type: 'equipItem', itemUid: item.uid, heroUid: best.uid }).ok) changed = true;
    }

    // Everything is full: swap in a stash item for the weakest equipped item of a lower rarity.
    for (const item of [...s.stash].sort((a, b) => rank(sim, b.defId) - rank(sim, a.defId))) {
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
      const same = s.stash.filter((i) => sim.itemDefs.get(i.defId)!.rarity === rarity);
      if (same.length >= sim.content.balance.mergeCount && heroes().every((h) => h.items.every((i) => i !== null))) {
        const uids = same.slice(0, sim.content.balance.mergeCount).map((i) => i.uid);
        if (dispatch(sim, { type: 'mergeItems', itemUids: uids }).ok) changed = true;
      }
    }
    if (!changed) break;
  }
}

// ---------- contracts ----------

function signContracts(sim: Sim, cleanWaves: number): void {
  const s = sim.state;
  if (s.heroes.length === 0) return;
  const nextWave = sim.waves[s.wave];
  // Never on top of a boss, never while the citadel is bleeding.
  if (!nextWave || nextWave.kind === 'boss' || nextWave.kind === 'final') return;
  if (cleanWaves < 1 || s.baseHp < sim.content.balance.baseHp * 0.6) return;
  let signed = 0;
  const limit = cleanWaves >= 3 ? 2 : 1;
  for (const contract of s.contracts) {
    if (signed >= limit) break;
    const elite = sim.enemyDefs.get(contract.enemyId)!.kind !== 'regular';
    if (elite && (cleanWaves < 3 || contract.count > 1)) continue;
    if (dispatch(sim, { type: 'setContract', contractId: contract.id, accepted: true }).ok) signed += 1;
  }
}
