import { buildMap, pointAt, tileKey, type MapRuntime } from './map';
import { nextFloat, rngSeed } from './rng';
import { deriveHeroStats, xpToNext } from './stats';
import type {
  Command,
  CommandResult,
  Content,
  EnemyDef,
  EnemyState,
  HeroDef,
  HeroState,
  SimEvent,
  SimState,
  WaveDef,
  WaveMvp,
} from './types';
import { buildWaves } from './waves';

/** Simulation steps per second of game time. */
export const TICK_RATE = 30;
/** Seconds of game time per step. */
export const DT = 1 / TICK_RATE;

/**
 * A running simulation. `state` is plain serializable data. Everything else is
 * derived from content + seed and never changes during a run.
 */
export interface Sim {
  readonly content: Content;
  readonly map: MapRuntime;
  readonly waves: readonly WaveDef[];
  readonly heroDefs: ReadonlyMap<string, HeroDef>;
  readonly enemyDefs: ReadonlyMap<string, EnemyDef>;
  readonly state: SimState;
  /** Events since the last drainEvents call. */
  events: SimEvent[];
}

export function createSim(content: Content, seed: number): Sim {
  const waves = buildWaves(content, seed);
  const enemyDefs = new Map(content.enemies.map((e) => [e.id, e]));
  for (const wave of waves) {
    for (const s of wave.spawns) {
      if (!enemyDefs.has(s.enemyId)) throw new Error(`wave ${wave.number} uses unknown enemy "${s.enemyId}"`);
    }
  }
  return {
    content,
    map: buildMap(content.map),
    waves,
    heroDefs: new Map(content.heroes.map((h) => [h.id, h])),
    enemyDefs,
    state: {
      tick: 0,
      rng: rngSeed(seed),
      phase: 'prep',
      wave: 0,
      waveTime: 0,
      spawnCursor: 0,
      gold: content.balance.startGold,
      baseHp: content.balance.baseHp,
      speed: 1,
      focusId: null,
      nextId: 1,
      heroes: [],
      enemies: [],
    },
    events: [],
  };
}

/** Returns the events produced since the last call and clears the queue. */
export function drainEvents(sim: Sim): SimEvent[] {
  const out = sim.events;
  sim.events = [];
  return out;
}

// ---------- commands ----------

const OK: CommandResult = { ok: true };
const fail = (reason: string): CommandResult => ({ ok: false, reason });

/** The only way the outside world changes the simulation. */
export function dispatch(sim: Sim, cmd: Command): CommandResult {
  const s = sim.state;
  if (s.phase === 'won' || s.phase === 'lost') return fail('the run is over');

  switch (cmd.type) {
    case 'placeHero': {
      const def = sim.heroDefs.get(cmd.heroId);
      if (!def) return fail(`unknown hero "${cmd.heroId}"`);
      const { def: mapDef } = sim.map;
      if (cmd.col < 0 || cmd.row < 0 || cmd.col >= mapDef.cols || cmd.row >= mapDef.rows) return fail('outside the map');
      if (!sim.map.buildTiles.has(tileKey(mapDef, cmd.col, cmd.row))) return fail('not a build tile');
      if (s.heroes.some((h) => h.col === cmd.col && h.row === cmd.row)) return fail('tile is occupied');
      const existing = s.heroes.find((h) => h.defId === cmd.heroId);
      if (existing) {
        if (s.phase !== 'prep') return fail('heroes can only move between waves');
        existing.col = cmd.col;
        existing.row = cmd.row;
        return OK;
      }
      s.heroes.push({
        uid: s.nextId++,
        defId: def.id,
        col: cmd.col,
        row: cmd.row,
        level: 1,
        xp: 0,
        cooldown: 0,
        focusId: null,
        stats: deriveHeroStats(def, 1, sim.content.balance),
        waveDamage: 0,
        waveKills: 0,
        waveTopHit: 0,
        totalDamage: 0,
        totalKills: 0,
      });
      return OK;
    }

    case 'startWave': {
      if (s.phase !== 'prep') return fail('a wave is already running');
      const wave = sim.waves[s.wave];
      if (!wave) return fail('no waves left');
      s.wave += 1;
      s.phase = 'combat';
      s.waveTime = 0;
      s.spawnCursor = 0;
      for (const h of s.heroes) {
        h.cooldown = 0;
        h.waveDamage = 0;
        h.waveKills = 0;
        h.waveTopHit = 0;
      }
      sim.events.push({ type: 'waveStart', wave: wave.number, kind: wave.kind });
      return OK;
    }

    case 'setFocus': {
      if (cmd.enemyId !== null && !s.enemies.some((e) => e.id === cmd.enemyId && e.hp > 0)) return fail('no such enemy');
      if (cmd.heroUid === undefined) {
        s.focusId = cmd.enemyId;
        return OK;
      }
      const hero = s.heroes.find((h) => h.uid === cmd.heroUid);
      if (!hero) return fail('no such hero');
      hero.focusId = cmd.enemyId;
      return OK;
    }

    case 'setSpeed': {
      if (cmd.speed !== 1 && cmd.speed !== 2 && cmd.speed !== 3) return fail('speed must be 1, 2 or 3');
      s.speed = cmd.speed;
      return OK;
    }
  }
}

// ---------- step ----------

/**
 * Advances the simulation by one fixed step of DT seconds. Does nothing outside
 * the combat phase: the prep phase is untimed. Game speed is the caller's job
 * (call step more often); `state.speed` only records the player's choice.
 */
export function step(sim: Sim): void {
  const s = sim.state;
  if (s.phase !== 'combat') return;
  const wave = sim.waves[s.wave - 1]!;

  s.tick += 1;
  s.waveTime += DT;

  spawnDue(sim, wave);
  moveEnemies(sim);
  if (s.phase !== 'combat') return; // a leak ended the run

  for (const hero of s.heroes) heroAct(sim, hero);

  if (s.enemies.some((e) => e.hp <= 0)) s.enemies = s.enemies.filter((e) => e.hp > 0);
  if (s.spawnCursor >= wave.spawns.length && s.enemies.length === 0) endWave(sim, wave);
}

function spawnDue(sim: Sim, wave: WaveDef): void {
  const s = sim.state;
  while (s.spawnCursor < wave.spawns.length && wave.spawns[s.spawnCursor]!.t <= s.waveTime) {
    const def = sim.enemyDefs.get(wave.spawns[s.spawnCursor]!.enemyId)!;
    const hp = Math.round(def.hp * wave.hpMult);
    const start = sim.map.points[0]!;
    s.enemies.push({
      id: s.nextId++,
      defId: def.id,
      hp,
      maxHp: hp,
      dist: 0,
      prevDist: 0,
      x: start.x,
      y: start.y,
      stun: 0,
      damageBy: {},
    });
    s.spawnCursor += 1;
  }
}

function moveEnemies(sim: Sim): void {
  const s = sim.state;
  let leaked = false;
  for (const e of s.enemies) {
    const def = sim.enemyDefs.get(e.defId)!;
    e.prevDist = e.dist;
    if (e.stun > 0) {
      e.stun = Math.max(0, e.stun - DT);
    } else {
      e.dist += def.speed * DT;
    }
    if (e.dist < sim.map.length) {
      pointAt(sim.map, e.dist, e);
      continue;
    }

    // Reached the citadel.
    leaked = true;
    e.hp = 0;
    s.baseHp = Math.max(0, s.baseHp - def.leak);
    sim.events.push({ type: 'leak', enemyId: e.id, enemyDefId: def.id, hpLost: def.leak, baseHp: s.baseHp });
    if (def.endsRun || s.baseHp <= 0) {
      s.phase = 'lost';
      sim.events.push({ type: 'runLost', wave: s.wave, reason: def.endsRun ? 'bossLeaked' : 'baseDestroyed' });
      return;
    }
  }
  if (leaked) s.enemies = s.enemies.filter((e) => e.hp > 0);
}

function heroAct(sim: Sim, hero: HeroState): void {
  hero.cooldown -= DT;
  if (hero.cooldown > 0) return;

  const target = pickTarget(sim, hero);
  if (!target) {
    hero.cooldown = 0; // ready the moment something walks into range
    return;
  }
  hero.cooldown += 1 / hero.stats.attackSpeed;

  const s = sim.state;
  const def = sim.heroDefs.get(hero.defId)!;
  const crit = hero.stats.critChance > 0 && nextFloat(s) < hero.stats.critChance;
  const raw = hero.stats.damage * (crit ? hero.stats.critMultiplier : 1);
  // Read the impact point first: the target may die from this hit.
  const tx = target.x;
  const ty = target.y;
  dealDamage(sim, hero, target, raw, crit, false);

  const stun = def.attack.stun;
  if (stun && target.hp > 0 && sim.enemyDefs.get(target.defId)!.kind !== 'boss' && nextFloat(s) < stun.chance) {
    target.stun = Math.max(target.stun, stun.seconds * hero.stats.stunPower);
  }

  const splash = def.attack.splash;
  if (splash) {
    const r2 = splash.radius * splash.radius;
    const splashDamage = hero.stats.abilityPower * splash.apRatio;
    for (const other of s.enemies) {
      if (other === target || other.hp <= 0) continue;
      const dx = other.x - tx;
      const dy = other.y - ty;
      if (dx * dx + dy * dy <= r2) dealDamage(sim, hero, other, splashDamage, false, true);
    }
  }
}

/** Focus-fire target if it is in range, otherwise the enemy furthest along the path. */
function pickTarget(sim: Sim, hero: HeroState): EnemyState | null {
  const s = sim.state;
  const hx = hero.col + 0.5;
  const hy = hero.row + 0.5;
  const r2 = hero.stats.range * hero.stats.range;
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

function dealDamage(sim: Sim, hero: HeroState, enemy: EnemyState, raw: number, crit: boolean, splash: boolean): void {
  const s = sim.state;
  const def = sim.enemyDefs.get(enemy.defId)!;
  const amount = Math.max(sim.content.balance.minDamage, Math.round(raw - def.armor));
  const credited = Math.min(amount, enemy.hp); // overkill does not count towards MVP or XP
  enemy.hp -= amount;
  enemy.damageBy[hero.uid] = (enemy.damageBy[hero.uid] ?? 0) + credited;
  hero.waveDamage += credited;
  hero.totalDamage += credited;
  if (amount > hero.waveTopHit) hero.waveTopHit = amount;
  sim.events.push({ type: 'damage', heroUid: hero.uid, enemyId: enemy.id, amount, crit, splash, x: enemy.x, y: enemy.y });
  if (enemy.hp > 0) return;

  hero.waveKills += 1;
  hero.totalKills += 1;
  s.gold += def.bounty;
  sim.events.push({ type: 'kill', heroUid: hero.uid, enemyId: enemy.id, enemyDefId: def.id, gold: def.bounty, x: enemy.x, y: enemy.y });
  // XP is split by damage share, so supports and openers level alongside finishers.
  for (const h of s.heroes) {
    const dealt = enemy.damageBy[h.uid];
    if (dealt) grantXp(sim, h, (def.xp * dealt) / enemy.maxHp);
  }
}

function grantXp(sim: Sim, hero: HeroState, amount: number): void {
  const balance = sim.content.balance;
  if (hero.level >= balance.levelCap) return;
  hero.xp += amount;
  while (hero.level < balance.levelCap && hero.xp >= xpToNext(hero.level, balance)) {
    hero.xp -= xpToNext(hero.level, balance);
    hero.level += 1;
    hero.stats = deriveHeroStats(sim.heroDefs.get(hero.defId)!, hero.level, balance);
    sim.events.push({ type: 'levelUp', heroUid: hero.uid, level: hero.level });
  }
  if (hero.level >= balance.levelCap) hero.xp = 0;
}

function endWave(sim: Sim, wave: WaveDef): void {
  const s = sim.state;
  const reward = sim.content.balance.waveClearGold;
  const gold = Math.round(reward.base + reward.perWave * wave.number);
  s.gold += gold;
  s.focusId = null;
  for (const h of s.heroes) h.focusId = null;

  let mvp: WaveMvp | null = null;
  for (const h of s.heroes) {
    if (h.waveDamage > 0 && (!mvp || h.waveDamage > mvp.damage)) {
      mvp = { heroUid: h.uid, heroId: h.defId, damage: h.waveDamage, kills: h.waveKills, topHit: h.waveTopHit };
    }
  }
  sim.events.push({ type: 'waveEnd', wave: wave.number, gold, mvp });

  if (wave.number >= sim.waves.length) {
    s.phase = 'won';
    sim.events.push({ type: 'runWon' });
  } else {
    s.phase = 'prep';
  }
}
