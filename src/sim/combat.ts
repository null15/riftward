import { isFinished } from './builder';
import { DT, TICK_RATE, enemyModsFor, type Sim } from './core';
import { forEachEffect, grantXp, recomputeStats } from './heroes';
import { rollKillDrop } from './economy';
import { pointAt } from './map';
import { contractTithe } from './contracts';
import { leakIsFree } from './perks';
import { nextFloat } from './rng';
import type {
  Action,
  Amount,
  Area,
  DamageSource,
  EnemyState,
  EnemyStatusKind,
  HeroState,
  TargetRule,
  TriggerEvent,
} from './types';

/**
 * Combat rules: hero attacks, auto-cast actives, the effect vocabulary
 * (triggers and actions), enemy statuses, damage, kills and enemy movement.
 */

/** A kill made by a kill trigger may fire kill triggers once more, then the chain stops. */
const MAX_TRIGGER_DEPTH = 2;
/** The 'cluster' target rule counts enemies within this many cells. */
const CLUSTER_RADIUS = 1.5;

// ---------- heroes ----------

export function heroAct(sim: Sim, hero: HeroState): void {
  const s = sim.state;
  if (hero.mana < hero.stats.maxMana) hero.mana = Math.min(hero.stats.maxMana, hero.mana + hero.stats.manaRegen * DT);

  if (hero.buffs.length > 0) {
    let expired = false;
    for (const buff of hero.buffs) {
      buff.time -= DT;
      if (buff.time <= 0) expired = true;
    }
    if (expired) {
      hero.buffs = hero.buffs.filter((b) => b.time > 0);
      recomputeStats(sim, hero);
    }
  }

  castActives(sim, hero);

  hero.cooldown -= DT;
  if (hero.cooldown > 0) return;
  const target = firstTarget(sim, hero, hero.stats.range);
  if (!target) {
    hero.cooldown = 0; // ready the moment something walks into range
    return;
  }
  hero.cooldown += 1 / hero.stats.attackSpeed;
  const crit = hero.stats.critChance > 0 && nextFloat(s) < hero.stats.critChance;
  dealDamage(sim, hero, target, hero.stats.damage * (crit ? hero.stats.critMultiplier : 1), 'attack', crit, 0);
  fireTriggers(sim, hero, 'hit', target, 1);
  if (crit) fireTriggers(sim, hero, 'crit', target, 1);
}

function castActives(sim: Sim, hero: HeroState): void {
  for (let slot = 0; slot < hero.talents.length; slot++) {
    if (hero.slotCooldowns[slot]! > 0) {
      hero.slotCooldowns[slot] = Math.max(0, hero.slotCooldowns[slot]! - DT);
      continue;
    }
    const id = hero.talents[slot];
    if (!id) continue;
    const effects = sim.talentDefs.get(id)!.effects;
    for (let i = 0; i < effects.length; i++) {
      const effect = effects[i]!;
      if (effect.kind !== 'active') continue;
      if (hero.mana < effect.mana) break;
      const found = chooseTarget(sim, hero, effect.target, effect.range ?? hero.stats.range);
      if (!found) break;
      const target = effect.target === 'self' ? null : found;
      hero.mana -= effect.mana;
      hero.slotCooldowns[slot] = effect.cooldown;
      sim.events.push({
        type: 'abilityCast',
        heroUid: hero.uid,
        talentId: id,
        slot,
        targetId: target ? target.id : null,
        x: target ? target.x : hero.col + 0.5,
        y: target ? target.y : hero.row + 0.5,
      });
      runActions(sim, hero, effect.actions, target, 100 + slot * 10 + i, 'ability', 0);
      fireTriggers(sim, hero, 'cast', target, 1);
      break;
    }
  }
}

/** Focus-fire target if it is in range, otherwise the enemy furthest along the path. */
function firstTarget(sim: Sim, hero: HeroState, range: number): EnemyState | null {
  const s = sim.state;
  const hx = hero.col + 0.5;
  const hy = hero.row + 0.5;
  const r2 = range * range;
  const focusId = hero.focusId ?? s.focusId;
  let best: EnemyState | null = null;
  for (const e of s.enemies) {
    if (e.hp <= 0) continue;
    const dx = e.x - hx;
    const dy = e.y - hy;
    if (dx * dx + dy * dy > r2) continue;
    if (e.id === focusId) return e;
    if (!best || e.dist > best.dist) best = e;
  }
  return best;
}

function chooseTarget(sim: Sim, hero: HeroState, rule: TargetRule, range: number): EnemyState | null {
  if (rule === 'first' || rule === 'self') return firstTarget(sim, hero, range);
  const enemies = sim.state.enemies;
  const hx = hero.col + 0.5;
  const hy = hero.row + 0.5;
  const r2 = range * range;
  let best: EnemyState | null = null;
  let bestScore = -1;
  for (const e of enemies) {
    if (e.hp <= 0) continue;
    const dx = e.x - hx;
    const dy = e.y - hy;
    if (dx * dx + dy * dy > r2) continue;
    let score = e.hp;
    if (rule === 'cluster') {
      score = 0;
      for (const o of enemies) {
        if (o.hp <= 0) continue;
        const ox = o.x - e.x;
        const oy = o.y - e.y;
        if (ox * ox + oy * oy <= CLUSTER_RADIUS * CLUSTER_RADIUS) score += 1;
      }
    }
    // Ties go to the enemy furthest along the path.
    if (score > bestScore || (score === bestScore && best !== null && e.dist > best.dist)) {
      best = e;
      bestScore = score;
    }
  }
  return best;
}

// ---------- effect vocabulary ----------

function fireTriggers(sim: Sim, hero: HeroState, on: TriggerEvent, target: EnemyState | null, depth: number): void {
  forEachEffect(sim, hero, (effect, key) => {
    if (effect.kind !== 'trigger' || effect.on !== on) return;
    if (effect.every !== undefined) {
      const count = (hero.counters[key] ?? 0) + 1;
      if (count < effect.every) {
        hero.counters[key] = count;
        return;
      }
      hero.counters[key] = 0;
    }
    if (effect.chance !== undefined && nextFloat(sim.state) >= effect.chance) return;
    runActions(sim, hero, effect.actions, target, key, 'proc', depth);
  });
}

function amountOf(hero: HeroState, amount: Amount): number {
  return (amount.flat ?? 0) + (amount.ad ?? 0) * hero.stats.damage + (amount.ap ?? 0) * hero.stats.abilityPower;
}

interface AreaHit {
  enemy: EnemyState;
  /** Damage multiplier (chain falloff). */
  scale: number;
}

/** The living enemies an area reaches. `target` may be dead (kill triggers); its position still anchors the area. */
function resolveArea(sim: Sim, hero: HeroState, area: Area, target: EnemyState | null): AreaHit[] {
  const enemies = sim.state.enemies;
  const hits: AreaHit[] = [];
  switch (area.shape) {
    case 'target':
      if (target && target.hp > 0) hits.push({ enemy: target, scale: 1 });
      break;

    case 'all':
      for (const e of enemies) if (e.hp > 0) hits.push({ enemy: e, scale: 1 });
      break;

    case 'nova':
    case 'circle': {
      if (area.shape === 'circle' && !target) break;
      const cx = area.shape === 'circle' ? target!.x : hero.col + 0.5;
      const cy = area.shape === 'circle' ? target!.y : hero.row + 0.5;
      const skip = area.shape === 'circle' && area.skipTarget ? target : null;
      const r2 = area.radius * area.radius;
      for (const e of enemies) {
        if (e.hp <= 0 || e === skip) continue;
        const dx = e.x - cx;
        const dy = e.y - cy;
        if (dx * dx + dy * dy <= r2) hits.push({ enemy: e, scale: 1 });
      }
      break;
    }

    case 'line': {
      if (!target) break;
      const hx = hero.col + 0.5;
      const hy = hero.row + 0.5;
      let ux = target.x - hx;
      let uy = target.y - hy;
      const len = Math.hypot(ux, uy);
      if (len < 1e-6) {
        ux = 1;
        uy = 0;
      } else {
        ux /= len;
        uy /= len;
      }
      const half = area.width / 2;
      for (const e of enemies) {
        if (e.hp <= 0 || (area.skipTarget && e === target)) continue;
        const dx = e.x - hx;
        const dy = e.y - hy;
        const along = dx * ux + dy * uy;
        if (along < 0 || along > area.length) continue;
        if (Math.abs(dx * uy - dy * ux) <= half) hits.push({ enemy: e, scale: 1 });
      }
      break;
    }

    case 'chain': {
      if (!target) break;
      const falloff = area.falloff ?? 1;
      const r2 = area.radius * area.radius;
      const used = new Set<EnemyState>([target]);
      let scale = 1;
      if (!area.skipTarget) {
        if (target.hp > 0) hits.push({ enemy: target, scale });
        scale *= falloff;
      }
      let from = target;
      for (let jump = 0; jump < area.jumps; jump++) {
        let next: EnemyState | null = null;
        let nextD2 = r2;
        for (const e of enemies) {
          if (e.hp <= 0 || used.has(e)) continue;
          const dx = e.x - from.x;
          const dy = e.y - from.y;
          const d2 = dx * dx + dy * dy;
          if (d2 <= nextD2) {
            next = e;
            nextD2 = d2;
          }
        }
        if (!next) break;
        used.add(next);
        hits.push({ enemy: next, scale });
        scale *= falloff;
        from = next;
      }
      break;
    }
  }
  return hits;
}

function runActions(
  sim: Sim,
  hero: HeroState,
  actions: readonly Action[],
  target: EnemyState | null,
  key: number,
  source: DamageSource,
  depth: number,
): void {
  const s = sim.state;
  for (let i = 0; i < actions.length; i++) {
    const action = actions[i]!;
    switch (action.do) {
      case 'damage': {
        const raw = amountOf(hero, action.amount);
        for (const hit of resolveArea(sim, hero, action.area, target)) {
          dealDamage(sim, hero, hit.enemy, raw * hit.scale, source, false, depth);
        }
        break;
      }
      case 'stun':
        for (const hit of resolveArea(sim, hero, action.area, target)) stunEnemy(sim, hero, hit.enemy, action.seconds);
        break;
      case 'knockback':
        for (const hit of resolveArea(sim, hero, action.area, target)) knockBack(sim, hero, hit.enemy, action.cells);
        break;
      case 'status':
        for (const hit of resolveArea(sim, hero, action.area, target)) {
          applyStatus(sim, hero, hit.enemy, action.status, action.value, action.seconds);
        }
        break;
      case 'burn': {
        const perSecond = amountOf(hero, action.amount);
        for (const hit of resolveArea(sim, hero, action.area, target)) {
          applyStatus(sim, hero, hit.enemy, 'burn', perSecond * hit.scale, action.seconds);
        }
        break;
      }
      case 'buff': {
        const buffKey = key * 8 + i;
        if (action.who === 'self') {
          addBuff(sim, hero, buffKey, action);
          break;
        }
        const r2 = action.radius === undefined ? Infinity : action.radius * action.radius;
        for (const ally of s.heroes) {
          if (!isFinished(ally)) continue; // an unfinished hero is not at work yet
          const dx = ally.col - hero.col;
          const dy = ally.row - hero.row;
          if (dx * dx + dy * dy <= r2) addBuff(sim, ally, buffKey * 4096 + hero.uid, action);
        }
        break;
      }
      case 'mana':
        hero.mana = Math.min(hero.stats.maxMana, hero.mana + action.amount);
        break;
      case 'gold':
        s.gold += action.amount;
        s.stats.goldEarned += action.amount;
        break;
      case 'grow': {
        const growKey = key * 8 + i;
        const current = hero.grown[growKey]?.add ?? 0;
        if (current >= action.cap) break;
        hero.grown[growKey] = { stat: action.stat, add: Math.min(action.cap, current + action.add) };
        recomputeStats(sim, hero);
        break;
      }
    }
  }
}

function addBuff(sim: Sim, hero: HeroState, key: number, action: Extract<Action, { do: 'buff' }>): void {
  const existing = hero.buffs.find((b) => b.key === key);
  if (existing) {
    existing.time = action.seconds;
    const stacks = Math.min(action.maxStacks ?? 1, existing.stacks + 1);
    if (stacks === existing.stacks) return;
    existing.stacks = stacks;
  } else {
    hero.buffs.push({ key, mods: action.mods, time: action.seconds, stacks: 1 });
  }
  recomputeStats(sim, hero);
}

// ---------- enemy statuses ----------

/**
 * Crowd control can never hold an enemy for good: an unbroken stun is capped,
 * a short grace follows every stun, and a knockback needs the enemy to walk
 * past the spot of its last one first. Without these limits a stun and
 * knockback team can pin a regenerating enemy at the rift and the wave never ends.
 */
function stunEnemy(sim: Sim, hero: HeroState, enemy: EnemyState, seconds: number): void {
  const kind = sim.enemyDefs.get(enemy.defId)!.kind;
  if (kind === 'boss') return;
  const cc = sim.content.balance.crowdControl;
  if (enemy.stun <= 0 && enemy.stunGrace > 0) return;
  const factor = kind === 'elite' ? cc.eliteFactor : 1;
  const wanted = seconds * hero.stats.stunPower * factor * sim.enemyMods.control;
  enemy.stun = Math.max(enemy.stun, Math.min(wanted, cc.stunCap - enemy.stunned));
}

function knockBack(sim: Sim, hero: HeroState, enemy: EnemyState, cells: number): void {
  const kind = sim.enemyDefs.get(enemy.defId)!.kind;
  if (kind === 'boss') return;
  if (enemy.dist < enemy.pushGate) return;
  const cc = sim.content.balance.crowdControl;
  const factor = kind === 'elite' ? cc.eliteFactor : 1;
  enemy.pushGate = enemy.dist + cc.knockbackGap;
  enemy.dist = Math.max(0, enemy.dist - cells * hero.stats.stunPower * factor * sim.enemyMods.control);
  pointAt(sim.map, enemy.dist, enemy);
}

function applyStatus(sim: Sim, hero: HeroState, enemy: EnemyState, kind: EnemyStatusKind, value: number, seconds: number): void {
  if (kind === 'slow') {
    value *= sim.enemyMods.control;
    if (sim.enemyDefs.get(enemy.defId)!.kind === 'boss') value *= sim.content.balance.crowdControl.bossSlow;
  }
  if (value <= 0 || seconds <= 0) return;
  for (const st of enemy.statuses) {
    if (st.kind === kind && st.by === hero.uid) {
      st.value = Math.max(st.value, value);
      st.time = Math.max(st.time, seconds);
      return;
    }
  }
  enemy.statuses.push({ kind, value, time: seconds, by: hero.uid, tick: 0 });
}

// ---------- damage and kills ----------

/**
 * Applies one hit. `hero` is null only for a burn whose hero has left the field.
 * Armor is a flat reduction per hit; burns ignore it. Shred lowers armor (below
 * zero too, which adds damage), a mark raises the damage taken.
 */
export function dealDamage(
  sim: Sim,
  hero: HeroState | null,
  enemy: EnemyState,
  raw: number,
  source: DamageSource,
  crit: boolean,
  depth: number,
): void {
  if (enemy.hp <= 0) return;
  const s = sim.state;
  const def = sim.enemyDefs.get(enemy.defId)!;
  let armor = source === 'burn' ? 0 : def.armor + enemyModsFor(sim, enemy).armor;
  let mark = 0;
  let shred = 0;
  for (const st of enemy.statuses) {
    if (st.kind === 'mark' && st.value > mark) mark = st.value;
    else if (st.kind === 'shred' && st.value > shred) shred = st.value;
  }
  if (source !== 'burn') armor -= shred;
  // The attack type against the armour type multiplies what is left after armor, so it means the same
  // against every enemy. A burn outliving its hero keeps no type.
  const matchup = hero ? sim.content.balance.damageTable[sim.heroDefs.get(hero.defId)!.attack.type][enemy.armorType] : 1;
  const amount = Math.max(sim.content.balance.minDamage, Math.round((raw - armor) * (1 + mark) * matchup));
  const credited = Math.min(amount, enemy.hp); // overkill does not count towards MVP or XP
  enemy.hp -= amount;
  s.stats.damage += credited;
  if (matchup > 1) s.stats.strongDamage += credited;
  else if (matchup < 1) s.stats.weakDamage += credited;
  if (hero) {
    enemy.damageBy[hero.uid] = (enemy.damageBy[hero.uid] ?? 0) + credited;
    hero.waveDamage += credited;
    hero.totalDamage += credited;
    if (amount > hero.waveTopHit) hero.waveTopHit = amount;
  }
  sim.events.push({
    type: 'damage',
    heroUid: hero ? hero.uid : 0,
    enemyId: enemy.id,
    amount,
    crit,
    splash: source !== 'attack',
    source,
    x: enemy.x,
    y: enemy.y,
  });
  if (enemy.hp > 0) return;

  const wave = sim.waves[s.wave - 1];
  // Bounties may be fractions of a gold piece: pay the whole part and carry the rest.
  const eliteGold = def.kind === 'regular' ? 0 : sim.perks.eliteGold;
  // The Portal's Rift Tithe: contract enemies pay more.
  const tithe = enemy.contractId === null ? 0 : contractTithe(sim);
  const owed = def.bounty * (wave ? wave.bountyMult : 1) * Math.max(0, 1 + sim.perks.bounty + eliteGold) * (1 + tithe) + s.goldCarry;
  const bounty = Math.floor(owed + 1e-9);
  s.goldCarry = owed - bounty;
  const xp = def.xp * (wave ? wave.xpMult : 1);
  s.stats.kills += 1;
  s.gold += bounty;
  s.stats.goldEarned += bounty;
  if (hero) {
    hero.waveKills += 1;
    hero.totalKills += 1;
  }
  sim.events.push({
    type: 'kill',
    heroUid: hero ? hero.uid : 0,
    enemyId: enemy.id,
    enemyDefId: def.id,
    gold: bounty,
    x: enemy.x,
    y: enemy.y,
  });
  // Part of the XP is shared by the whole field, so supports and late arrivals keep up.
  // The rest is split by damage share.
  // Unfinished heroes earn nothing and take no share.
  const fighting = s.heroes.filter(isFinished);
  const shared = (xp * sim.content.balance.xpShared) / Math.max(1, fighting.length);
  const earned = xp * (1 - sim.content.balance.xpShared);
  for (const h of fighting) {
    const dealt = Math.min(enemy.damageBy[h.uid] ?? 0, enemy.maxHp);
    const amount = shared + (earned * dealt) / enemy.maxHp;
    if (amount > 0) grantXp(sim, h, amount);
  }
  rollKillDrop(sim, def, enemy);
  if (hero && depth < MAX_TRIGGER_DEPTH) fireTriggers(sim, hero, 'kill', enemy, depth + 1);
}

// ---------- enemies ----------

/**
 * Ticks statuses, moves every enemy and handles leaks. Sets the phase to 'lost'
 * when a leak ends the run.
 */
export function updateEnemies(sim: Sim): void {
  const s = sim.state;
  const balance = sim.content.balance;
  // Regeneration comes from the run's affixes only; a wave trait changes armor and speed.
  const regenTick = sim.enemyMods.regen > 0 && s.tick % TICK_RATE === 0;
  // Kills inside this loop (burns, kill triggers) never remove entries; the step filters once at its end.
  for (const e of s.enemies) {
    if (e.hp <= 0) continue;
    const def = sim.enemyDefs.get(e.defId)!;
    const mods = enemyModsFor(sim, e);
    e.prevDist = e.dist;

    let slow = 0;
    if (e.statuses.length > 0) {
      let expired = false;
      for (let i = 0; i < e.statuses.length; i++) {
        const st = e.statuses[i]!;
        // A status counts for the whole step in which it runs out.
        if (st.kind === 'slow' && st.value > slow) slow = st.value;
        st.time -= DT;
        const over = st.time <= 1e-9;
        if (st.kind === 'burn') {
          st.tick += DT;
          if (st.tick >= balance.burnInterval - 1e-9 || (over && st.tick > 1e-6)) {
            const burner = s.heroes.find((h) => h.uid === st.by) ?? null;
            dealDamage(sim, burner, e, st.value * st.tick, 'burn', false, 0);
            st.tick = 0;
          }
        }
        if (over) expired = true;
      }
      if (e.hp <= 0) continue;
      if (expired) e.statuses = e.statuses.filter((st) => st.time > 1e-9);
    }

    if (regenTick && e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + Math.max(1, Math.round(e.maxHp * mods.regen)));

    if (e.stun > 0) {
      e.stun = Math.max(0, e.stun - DT);
      e.stunned += DT;
      if (e.stun <= 1e-9) {
        e.stun = 0;
        e.stunned = 0;
        e.stunGrace = balance.crowdControl.stunGrace;
      }
    } else {
      if (e.stunGrace > 0) e.stunGrace = Math.max(0, e.stunGrace - DT);
      let speed = def.speed * mods.speed;
      if (mods.enrageSpeed > 0 && e.hp < e.maxHp * mods.enrageBelow) speed *= 1 + mods.enrageSpeed;
      if (slow > 0) speed *= 1 - Math.min(balance.crowdControl.slowCap, slow);
      e.dist += speed * DT;
    }
    if (e.dist < sim.map.length) {
      pointAt(sim.map, e.dist, e);
      continue;
    }

    // Reached the citadel.
    e.hp = 0;
    // The Bulwark rune forgives the first leaks of a wave, never a boss.
    const free = leakIsFree(s.freeLeaksUsed, sim.perks, def.kind === 'boss' || def.endsRun === true);
    if (free) s.freeLeaksUsed += 1;
    const hpLost = free ? 0 : def.leak;
    s.baseHp = Math.max(0, s.baseHp - hpLost);
    s.stats.leaks += 1;
    if (e.contractId !== null) {
      const contract = s.contracts.find((c) => c.id === e.contractId);
      if (contract) contract.leaked = true;
    }
    sim.events.push({ type: 'leak', enemyId: e.id, enemyDefId: def.id, hpLost, baseHp: s.baseHp });
    if (def.endsRun || s.baseHp <= 0) {
      s.phase = 'lost';
      sim.events.push({ type: 'runLost', wave: s.wave, reason: def.endsRun ? 'bossLeaked' : 'baseDestroyed' });
      return;
    }
  }
}
