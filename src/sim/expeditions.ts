import { heroLeftOrMoved } from './builder';
import { OK, fail, type Sim } from './core';
import { grantXp, recomputeAllStats, recomputeStats } from './heroes';
import { giveRandomItem } from './items';
import { rollRarity } from './rarity';
import { nextFloat, pick, rngSeed, type RngHolder } from './rng';
import type { CommandResult, Content, ExpeditionDef, ExpeditionState, HeroDef, HeroState, HeroTrait } from './types';

/**
 * Expeditions (DESIGN.md 3.5, ask A27: "heroes can be sent on adventure to collect but unavailable to
 * defend for whatever long adventure is"). Between waves the player sends a hero, from the field or the
 * bench, through the Portal to a destination its attunement has opened. She leaves at once: her cell is
 * free, she does not count against Command, the shop does not offer her again, and her items stay on
 * her. She misses `waves` waves and is back on the bench in the prep phase after the last of them, with
 * gold, XP for her and, on a success, an item. Her chance follows her level against the destination's
 * recommended level; a failure still brings part of the gold and XP. The roll is made when she returns,
 * with the run's RNG, so a run that sends nobody draws nothing.
 */

/** Seed offset of the stream that draws a run's destinations, so the run's own RNG never sees the draw. */
const DESTINATION_SEED = 0x6a09e667;

/**
 * A run's destinations (ask A48: "expeditions are randomized each run that u start"): one of each tier in
 * the pool, nearest first, drawn from a stream of the run seed (like the affixes), never from the run's
 * RNG, so the draw changes no wave, shop or contract roll.
 */
export function drawExpeditions(content: Content, seed: number): ExpeditionDef[] {
  const holder: RngHolder = { rng: rngSeed(seed ^ DESTINATION_SEED) };
  const tiers = [...new Set(content.expeditions.map((e) => e.tier))].sort((a, b) => a - b);
  return tiers.map((tier) => pick(holder, content.expeditions.filter((e) => e.tier === tier)));
}

/** A destination of this run by id, or undefined. */
export function runExpedition(sim: Sim, expeditionId: string): ExpeditionDef | undefined {
  return sim.expeditions.find((e) => e.id === expeditionId);
}

/** Whether a hero has a trait: her main attribute or her attack type. */
export function hasTrait(def: HeroDef, trait: HeroTrait | undefined): boolean {
  if (!trait) return false;
  return 'attribute' in trait ? def.primary === trait.attribute : def.attack.type === trait.attack;
}

/** 1 when the destination favours her, -1 when it shuns her, 0 otherwise (ask A48). */
export function expeditionAffinity(sim: Sim, hero: HeroState, def: ExpeditionDef): -1 | 0 | 1 {
  const heroDef = sim.heroDefs.get(hero.defId)!;
  if (hasTrait(heroDef, def.favours)) return 1;
  if (hasTrait(heroDef, def.shuns)) return -1;
  return 0;
}

/**
 * Her chance of success at a destination: her level against the recommended level, the destination's
 * affinity for her (ask A48) and the runes' points, held between the limits.
 */
export function expeditionChance(sim: Sim, hero: HeroState, def: ExpeditionDef): number {
  const rules = sim.content.balance.expedition;
  const c = rules.chance;
  const affinity = expeditionAffinity(sim, hero, def);
  const bonus = affinity > 0 ? (rules.affinity?.favoured ?? 0) : affinity < 0 ? -(rules.affinity?.shunned ?? 0) : 0;
  return Math.min(c.max, Math.max(c.min, c.base + c.perLevel * (hero.level - def.level) + bonus + sim.perks.expeditionChance));
}

/** The wave whose prep phase a hero sent now would be back in. */
export function expeditionReturnWave(sim: Sim, def: ExpeditionDef): number {
  return sim.state.wave + 1 + def.waves;
}

/** The hero away at a destination, or undefined. */
export function awayAt(sim: Sim, expeditionId: string): ExpeditionState | undefined {
  return sim.state.expeditions.find((e) => e.expeditionId === expeditionId);
}

/**
 * Why nobody can be sent to a destination now, or null when somebody can (DESIGN.md 3.5): between waves,
 * once the attunement opened it, while nobody is there, and when she would be back before the last wave.
 */
export function expeditionBlocker(sim: Sim, def: ExpeditionDef): string | null {
  const s = sim.state;
  if (s.phase !== 'prep') return 'heroes leave between waves';
  if (s.attunement < def.attunement) return `opens at attunement ${def.attunement}`;
  if (awayAt(sim, def.id)) return 'a hero is already there';
  if (expeditionReturnWave(sim, def) > sim.waves.length) return 'too late: she would miss the last wave';
  return null;
}

export function sendExpedition(sim: Sim, heroUid: number, expeditionId: string): CommandResult {
  const s = sim.state;
  const def = runExpedition(sim, expeditionId);
  if (!def) return fail('no such destination');
  const blocker = expeditionBlocker(sim, def);
  if (blocker) return fail(blocker);
  const fieldIndex = s.heroes.findIndex((h) => h.uid === heroUid);
  const benchIndex = s.bench.findIndex((h) => h.uid === heroUid);
  if (fieldIndex < 0 && benchIndex < 0) return fail('no such hero at home');
  if (s.heroes.length + s.bench.length <= 1) return fail('keep one hero home');

  const hero = fieldIndex >= 0 ? s.heroes.splice(fieldIndex, 1)[0]! : s.bench.splice(benchIndex, 1)[0]!;
  hero.col = -1;
  hero.row = -1;
  hero.progress = 0; // back home she starts over, like a benched hero
  hero.focusId = null;
  hero.buffs = [];
  // Her last wave is counted already: the damage meter must not count it again when she is back.
  hero.waveDamage = 0;
  hero.waveKills = 0;
  hero.waveTopHit = 0;
  if (fieldIndex >= 0) heroLeftOrMoved(sim, hero);
  const returnWave = expeditionReturnWave(sim, def);
  s.expeditions.push({ expeditionId: def.id, hero, sentWave: s.wave + 1, returnWave });
  recomputeAllStats(sim);
  sim.events.push({ type: 'expeditionSent', heroUid: hero.uid, heroId: hero.defId, expeditionId: def.id, returnWave, chance: expeditionChance(sim, hero, def) });
  return OK;
}

export function recallExpedition(sim: Sim, heroUid: number): CommandResult {
  const s = sim.state;
  if (s.phase !== 'prep') return fail('heroes are called back between waves');
  const index = s.expeditions.findIndex((e) => e.hero.uid === heroUid);
  if (index < 0) return fail('she is not away');
  const away = s.expeditions[index]!;
  if (away.sentWave !== s.wave + 1) return fail('she has already left');
  s.expeditions.splice(index, 1);
  s.bench.push(away.hero);
  recomputeStats(sim, away.hero);
  sim.events.push({ type: 'expeditionRecalled', heroUid: away.hero.uid, heroId: away.hero.defId, expeditionId: away.expeditionId });
  return OK;
}

/**
 * Called at a wave's end, going into the prep phase of wave `state.wave + 1`: every hero due back comes
 * to the bench with her loot. Draws from the run's RNG only for a hero who returns.
 */
export function returnExpeditions(sim: Sim): void {
  const s = sim.state;
  const coming = s.wave + 1;
  const due = s.expeditions.filter((e) => e.returnWave <= coming);
  if (due.length === 0) return;
  s.expeditions = s.expeditions.filter((e) => e.returnWave > coming);
  const rules = sim.content.balance.expedition;
  for (const away of due) {
    const def = runExpedition(sim, away.expeditionId)!;
    const hero = away.hero;
    const success = nextFloat(s) < expeditionChance(sim, hero, def);
    const share = success ? 1 : rules.failShare;
    const gold = Math.round(def.gold * share);
    const xp = Math.round(def.xp * share);
    s.bench.push(hero);
    s.gold += gold;
    s.stats.goldEarned += gold;
    s.stats.expeditions += 1;
    if (!success) s.stats.expeditionsFailed += 1;
    let item = null;
    if (success) {
      const rarity = rollRarity(s, def.item, (r) => sim.itemsByRarity[r].length > 0 && (def.item[r] ?? 0) > 0);
      if (rarity) item = giveRandomItem(sim, rarity, 'expedition', s.wave + def.itemLevel);
    }
    recomputeStats(sim, hero);
    grantXp(sim, hero, xp);
    sim.events.push({
      type: 'expeditionReturned',
      heroUid: hero.uid,
      heroId: hero.defId,
      expeditionId: def.id,
      success,
      gold,
      xp,
      itemUid: item ? item.uid : null,
      itemId: item ? item.defId : null,
      rarity: item ? sim.itemDefs.get(item.defId)!.rarity : null,
    });
  }
}
