import { type Camera, Color, type Scene, Vector3 } from 'three';
import { type AttackFx, type EnemyState, type HeroState, pointAt, type Sim, type SimEvent } from '@/sim';
import type { Effects } from './effects';
import type { EnemyBodies } from './enemies';
import type { Floaters } from './floaters';
import type { HeroVisual } from './heroes';
import { CELL, HERO_HEIGHT, TILE_HEIGHT } from './layout';
import { createProjectiles, type ShotStyle } from './projectiles';
import * as spells from './spells';

/**
 * Turns the sim's combat events into what the player sees, in order: the hero swings or casts, a
 * projectile or spell leaves her, and only when it lands does the enemy flash, the number rise and a
 * killed enemy burst. The sim has already applied every hit at once; this view holds the feedback back
 * (a "delivery") until the visual arrives, keeps a killed enemy's body standing until then, and keeps
 * its health bar full by the damage still in flight. It never changes the sim.
 */
export interface CombatView {
  /** Takes one sim event. Handles damage, kill and abilityCast; ignores the rest. */
  handle(e: SimEvent): void;
  /** Call after the last event of a batch. */
  endBatch(): void;
  /** Advances projectiles and casts. `alpha` is the render's interpolation between sim steps. */
  update(dt: number, alpha: number, camera: Camera): void;
  /** Damage the sim has dealt to an enemy that has not landed on screen yet. */
  pending(enemyId: number): number;
  /** Draws the bodies of enemies killed by a blow still in flight. Call between `bodies.begin` and `bodies.end`. */
  drawGhosts(bodies: EnemyBodies): void;
  dispose(): void;
}

/**
 * A moment combat feedback lands on screen, for the sound: a blow or bolt arrives (`strike`), a spell's
 * effect lands (`cast`: a bolt arriving, or a line, nova, storm or buff leaving her), or a killed enemy
 * bursts (`kill`). Each delivery reports its landing once. When no visual can carry it (every record in
 * flight), it lands at once, so a sound is never lost.
 */
export type Landing =
  | { kind: 'strike'; heroDefId: string; fx: AttackFx; crit: boolean }
  | { kind: 'cast'; heroDefId: string; talentId: string; big: boolean }
  | { kind: 'kill'; enemyDefId: string; gold: number };

export interface CombatContext {
  sim: Sim;
  scene: Scene;
  effects: Effects;
  floaters: Floaters;
  quality: 'high' | 'low';
  heroViews: ReadonlyMap<number, HeroVisual>;
  /** Sim cell coordinates to world X and Z. */
  wx(x: number): number;
  wz(y: number): number;
  /** Radius of a scale-1 enemy body. */
  enemyRadius: number;
  enemyColor(defId: string): Color;
  enemyScale(defId: string): number;
  /** The body a live (or just killed) enemy is drawn with: its def id, or its portal contract variant. */
  enemyBody(enemyId: number, defId: string): string;
  /** Starts an enemy's white hit flash at `strength` (0..1). */
  flash(enemyId: number, strength: number): void;
  /** Called when a blow, a spell or a kill lands on screen (the sound plays then, not at the sim event). */
  onLand?(landing: Landing): void;
}

/**
 * Each hero's projectile. Brann is the one melee hero (2.7 cells), but even he stands 1.5 cells or more
 * from the road, so he too sends a short sword wave that ends in his cut: nothing lands on an enemy
 * without a visible line back to the hero.
 */
const SHOTS: Record<string, ShotStyle> = {
  kaede: { kind: 'crescent', speed: 30, size: 1.25, arc: 0.1, trail: 1.7 },
  brann: { kind: 'cleave', speed: 34, size: 1.5, arc: 0, trail: 1.1 },
  hilde: { kind: 'quake', speed: 26, size: 1.15, arc: 0, trail: 1.5 },
  juno: { kind: 'tracer', speed: 80, size: 0.75, arc: 0, trail: 3.4 },
  orrin: { kind: 'spark', speed: 34, size: 1.05, arc: 0.3, trail: 1.9 },
  lysa: { kind: 'orb', speed: 22, size: 1.2, arc: 0.9, trail: 1.5 },
  ilyra: { kind: 'lance', speed: 60, size: 0.95, arc: 0, trail: 3.6 },
  aurel: { kind: 'hammer', speed: 26, size: 0.9, arc: 0.7, trail: 1.3 },
  elowen: { kind: 'tracer', speed: 46, size: 0.85, arc: 0.45, trail: 2.4 },
};
/** A hero without an entry above flies by her attack look. */
const BY_FX: Record<AttackFx, ShotStyle> = {
  slash: SHOTS.kaede!,
  smash: SHOTS.hilde!,
  shot: SHOTS.juno!,
  lightning: SHOTS.orrin!,
  orb: SHOTS.lysa!,
  beam: SHOTS.ilyra!,
};

/** Seconds of charge before a spell leaves her hands; ultimates (slot 4) charge longer. */
const CHARGE = 0.34;
const CHARGE_ULTIMATE = 0.52;
/** Spell projectiles are this much bigger than the hero's basic shot. */
const SPELL_SCALE = 1.9;
/** How long a line spell takes to run its length, and a nova to reach its edge. */
const SWEEP_TIME = 0.24;
const NOVA_TIME = 0.45;
/** A storm's strikes fall over this long, one after another. */
const STORM_SPREAD = 0.45;
const MAX_DELIVERIES = 320;
const MAX_GHOSTS = 96;

type DamageEvent = Extract<SimEvent, { type: 'damage' }>;
type KillEvent = Extract<SimEvent, { type: 'kill' }>;
type CastEvent = Extract<SimEvent, { type: 'abilityCast' }>;
type Shape = 'target' | 'circle' | 'nova' | 'line' | 'chain' | 'all' | 'buff';

/** One blow or spell whose feedback waits for its visual to arrive. Pooled. */
interface Delivery {
  live: boolean;
  kind: 'strike' | 'cast';
  heroUid: number;
  defId: string;
  /** The spell a cast delivery carries; empty for a strike. */
  talentId: string;
  /** Set once its landing has been reported, so a delivery never sounds twice. */
  sounded: boolean;
  fx: AttackFx;
  style: ShotStyle;
  color: Color;
  /** The enemy the blow or spell was aimed at, or -1. */
  enemyId: number;
  amount: number;
  crit: boolean;
  /** Proc hits of a strike, or every hit of a cast. */
  hits: DamageEvent[];
  /** For a cast: when each hit shows, in seconds from the cast. NaN once shown. */
  times: number[];
  kills: KillEvent[];
  /** Set when the projectile has landed (strike) or every hit has shown (cast). */
  done: boolean;
  // Cast only.
  shape: Shape;
  big: boolean;
  /** Area size in world units: radius, or line length. */
  reach: number;
  width: number;
  age: number;
  charge: number;
  released: boolean;
  tick: number;
  /** When the cast is over, in seconds from the cast. */
  end: number;
  hands: Vector3;
  feet: Vector3;
  aim: Vector3;
}

interface Ghost {
  enemyId: number;
  defId: string;
  /** Body kind for `EnemyBodies.add`: a portal contract enemy keeps its variant after death. */
  body: string;
  x: number;
  z: number;
  yaw: number;
  k: number;
  color: Color;
}

export function createCombatView(ctx: CombatContext): CombatView {
  const { sim, effects, floaters, wx, wz } = ctx;
  const white = new Color('#ffffff');
  const ember = new Color('#ff8a3d');
  /** Allies a buff reaches, as points reused from a fixed set. */
  const allies: Vector3[] = [];
  const allyPoints: Vector3[] = Array.from({ length: 16 }, () => new Vector3());

  const deliveries: Delivery[] = [];
  for (let i = 0; i < MAX_DELIVERIES; i++) {
    deliveries.push({
      live: false,
      kind: 'strike',
      heroUid: 0,
      defId: '',
      talentId: '',
      sounded: false,
      fx: 'slash',
      style: SHOTS.kaede!,
      color: new Color(),
      enemyId: -1,
      amount: 0,
      crit: false,
      hits: [],
      times: [],
      kills: [],
      done: false,
      shape: 'target',
      big: false,
      reach: 0,
      width: 0,
      age: 0,
      charge: 0,
      released: false,
      tick: 0,
      end: 0,
      hands: new Vector3(),
      feet: new Vector3(),
      aim: new Vector3(),
    });
  }
  let cursor = 0;
  /** A free delivery record, or null when all are in flight (the hit then shows at once). */
  function take(): Delivery | null {
    for (let n = 0; n < MAX_DELIVERIES; n++) {
      cursor = (cursor + 1) % MAX_DELIVERIES;
      const d = deliveries[cursor]!;
      if (d.live) continue;
      d.live = true;
      d.hits.length = 0;
      d.times.length = 0;
      d.kills.length = 0;
      d.done = false;
      d.sounded = false;
      d.released = false;
      d.age = 0;
      d.tick = 0;
      return d;
    }
    return null;
  }

  const ghosts: Ghost[] = [];
  for (let i = 0; i < MAX_GHOSTS; i++) ghosts.push({ enemyId: -1, defId: '', body: '', x: 0, z: 0, yaw: 0, k: 1, color: new Color() });
  let ghostCount = 0;

  /** Damage in flight per enemy, so its health bar drops when the blow lands. */
  const inFlight = new Map<number, number>();
  const addPending = (enemyId: number, amount: number): void => {
    inFlight.set(enemyId, (inFlight.get(enemyId) ?? 0) + amount);
  };
  const clearPending = (enemyId: number, amount: number): void => {
    const left = (inFlight.get(enemyId) ?? 0) - amount;
    if (left > 0.5) inFlight.set(enemyId, left);
    else inFlight.delete(enemyId);
  };

  // ---------- positions ----------
  const byId = new Map<number, EnemyState>();
  let alpha = 1;
  const point = { x: 0, y: 0 };
  /** A living enemy's body, where the render draws it this frame. */
  function locate(enemyId: number, out: Vector3): boolean {
    const e = byId.get(enemyId);
    if (!e) return false;
    pointAt(sim.map, e.prevDist + (e.dist - e.prevDist) * alpha, point);
    out.set(wx(point.x), ctx.enemyRadius * ctx.enemyScale(e.defId), wz(point.y));
    return true;
  }
  /** Where a hit shows: the enemy's body if it still lives, else where the hit found it. */
  function hitPoint(e: DamageEvent, out: Vector3): Vector3 {
    if (locate(e.enemyId, out)) return out;
    const ghost = findGhost(e.enemyId);
    const k = ghost ? ghost.k : 1;
    return out.set(wx(e.x), ctx.enemyRadius * k, wz(e.y));
  }
  const heroByUid = (uid: number): HeroState | undefined => sim.state.heroes.find((h) => h.uid === uid);
  const heroColors = new Map<string, Color>();
  const heroColor = (defId: string): Color => {
    let color = heroColors.get(defId);
    if (!color) heroColors.set(defId, (color = new Color(sim.heroDefs.get(defId)?.visual.color ?? '#ffffff')));
    return color;
  };
  const styleOf = (defId: string): ShotStyle => SHOTS[defId] ?? BY_FX[sim.heroDefs.get(defId)?.visual.fx ?? 'slash'];
  /** Her hands, at weapon height, reaching a little towards the aim. */
  function handsOf(hero: HeroState, aimX: number, aimZ: number, out: Vector3): Vector3 {
    const x = wx(hero.col + 0.5);
    const z = wz(hero.row + 0.5);
    let dx = aimX - x;
    let dz = aimZ - z;
    const length = Math.hypot(dx, dz);
    if (length > 1e-3) {
      dx /= length;
      dz /= length;
    } else dx = dz = 0;
    return out.set(x + dx * 0.4, TILE_HEIGHT + HERO_HEIGHT * 0.6, z + dz * 0.4);
  }
  const feetOf = (hero: HeroState, out: Vector3): Vector3 => out.set(wx(hero.col + 0.5), TILE_HEIGHT + 0.04, wz(hero.row + 0.5));

  // ---------- ghosts ----------
  function findGhost(enemyId: number): Ghost | undefined {
    for (let i = 0; i < ghostCount; i++) if (ghosts[i]!.enemyId === enemyId) return ghosts[i];
    return undefined;
  }
  /** The road's heading at a point, so a ghost keeps facing the way it walked. */
  function headingAt(x: number, y: number): number {
    const points = sim.map.points;
    let best = Infinity;
    let yaw = 0;
    for (let i = 0; i + 1 < points.length; i++) {
      const a = points[i]!;
      const b = points[i + 1]!;
      const t = Math.max(0, Math.min(1, (x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)));
      const d = (a.x + (b.x - a.x) * t - x) ** 2 + (a.y + (b.y - a.y) * t - y) ** 2;
      if (d < best) {
        best = d;
        yaw = Math.atan2(b.x - a.x, b.y - a.y);
      }
    }
    return yaw;
  }
  function addGhost(kill: KillEvent): void {
    if (ghostCount >= MAX_GHOSTS || findGhost(kill.enemyId)) return;
    const g = ghosts[ghostCount++]!;
    g.enemyId = kill.enemyId;
    g.defId = kill.enemyDefId;
    g.body = ctx.enemyBody(kill.enemyId, kill.enemyDefId);
    g.x = wx(kill.x);
    g.z = wz(kill.y);
    g.yaw = headingAt(kill.x, kill.y);
    g.k = ctx.enemyScale(kill.enemyDefId);
    g.color.copy(ctx.enemyColor(kill.enemyDefId));
  }
  function dropGhost(enemyId: number): void {
    for (let i = 0; i < ghostCount; i++) {
      if (ghosts[i]!.enemyId !== enemyId) continue;
      const last = ghosts[ghostCount - 1]!;
      const g = ghosts[i]!;
      ghosts[i] = last;
      ghosts[ghostCount - 1] = g;
      ghostCount--;
      return;
    }
  }

  // ---------- landings (for the sound) ----------
  const landStrikeMsg = { kind: 'strike' as const, heroDefId: '', fx: 'slash' as AttackFx, crit: false };
  const landCastMsg = { kind: 'cast' as const, heroDefId: '', talentId: '', big: false };
  const landKillMsg = { kind: 'kill' as const, enemyDefId: '', gold: 0 };
  function soundStrike(defId: string, fx: AttackFx, crit: boolean): void {
    if (!ctx.onLand) return;
    landStrikeMsg.heroDefId = defId;
    landStrikeMsg.fx = fx;
    landStrikeMsg.crit = crit;
    ctx.onLand(landStrikeMsg);
  }
  function soundCast(defId: string, talentId: string, big: boolean): void {
    if (!ctx.onLand) return;
    landCastMsg.heroDefId = defId;
    landCastMsg.talentId = talentId;
    landCastMsg.big = big;
    ctx.onLand(landCastMsg);
  }
  /** A delivery's landing, reported once. */
  function sound(d: Delivery): void {
    if (d.sounded) return;
    d.sounded = true;
    if (d.kind === 'strike') soundStrike(d.defId, d.fx, d.crit);
    else soundCast(d.defId, d.talentId, d.big);
  }

  // ---------- feedback ----------
  const at = new Vector3();
  const from = new Vector3();
  const lift = new Vector3();
  function killed(e: KillEvent): void {
    const ghost = findGhost(e.enemyId);
    const k = ctx.enemyScale(e.enemyDefId);
    at.set(ghost ? ghost.x : wx(e.x), ctx.enemyRadius * k, ghost ? ghost.z : wz(e.y));
    dropGhost(e.enemyId);
    effects.burst(at, ctx.enemyColor(e.enemyDefId), k);
    if (ctx.onLand) {
      landKillMsg.enemyDefId = e.enemyDefId;
      landKillMsg.gold = e.gold;
      ctx.onLand(landKillMsg);
    }
    if (e.gold > 0) floaters.pop(lift.copy(at).setY(at.y + ctx.enemyRadius * k + 0.3), `+${e.gold}`, 'gold');
  }
  function deliverKills(d: Delivery, enemyId: number | null): void {
    for (let i = d.kills.length - 1; i >= 0; i--) {
      const kill = d.kills[i]!;
      if (enemyId !== null && kill.enemyId !== enemyId) continue;
      killed(kill);
      d.kills.splice(i, 1);
    }
  }
  /** A single ability hit shows: flash, spark and its number. */
  function showAbilityHit(d: Delivery, e: DamageEvent): void {
    hitPoint(e, at);
    clearPending(e.enemyId, e.amount);
    ctx.flash(e.enemyId, e.source === 'ability' ? 1 : 0.7);
    effects.spark(at, d.color, e.source === 'ability' ? 1.2 : 0.6);
    if (e.source === 'ability') floaters.pop(lift.copy(at).setY(at.y + 0.9), `${Math.round(e.amount)}`, e.crit ? 'crit' : 'ability');
  }

  // ---------- projectiles ----------
  const projectiles = createProjectiles<Delivery | null>(ctx.scene, effects, ctx.quality, (d, landAt, landFrom, _style, crit) => {
    if (d === null) return;
    if (d.kind === 'strike') landStrike(d, landAt, landFrom, crit);
    else landCast(d, landAt);
  });

  function landStrike(d: Delivery, landAt: Vector3, landFrom: Vector3, crit: boolean): void {
    sound(d);
    effects.strike(d.fx, landFrom, landAt, d.color, crit);
    clearPending(d.enemyId, d.amount);
    ctx.flash(d.enemyId, 1);
    if (d.crit) floaters.pop(lift.copy(landAt).setY(landAt.y + 0.9), `${Math.round(d.amount)}`, 'crit');
    from.copy(landAt);
    let fromId = d.enemyId;
    for (const hit of d.hits) {
      clearPending(hit.enemyId, hit.amount);
      ctx.flash(hit.enemyId, 0.7);
      hitPoint(hit, at);
      if (d.fx === 'lightning') {
        if (hit.enemyId !== fromId) effects.arc(from, at, d.color);
        from.copy(at);
        fromId = hit.enemyId;
      } else {
        effects.spark(at, d.color, 0.55);
      }
    }
    // A blow or bolt whose splash hit something shows the splash as a ring on the ground.
    if (d.hits.length > 0 && (d.fx === 'smash' || d.fx === 'orb')) effects.ring(landAt, d.color, 1.25 * CELL, 0.32);
    deliverKills(d, null);
    d.live = false;
  }

  function landCast(d: Delivery, landAt: Vector3): void {
    // The bolt of a targeted spell has arrived: the impact, then every hit at once.
    sound(d);
    if (d.shape === 'circle') spells.blast(effects, landAt, d.color, d.reach, d.big);
    else spells.impact(effects, landAt, d.color, d.shape === 'chain' ? 1.4 : 1.8, d.big);
    from.copy(landAt);
    let fromId = d.enemyId;
    for (let i = 0; i < d.hits.length; i++) {
      const hit = d.hits[i]!;
      if (d.shape === 'chain' && hit.enemyId !== fromId) {
        hitPoint(hit, at);
        effects.arc(from, at, d.color);
        from.copy(at);
        fromId = hit.enemyId;
      }
      showAbilityHit(d, hit);
      d.times[i] = NaN;
    }
    deliverKills(d, null);
    d.done = true;
  }

  // ---------- events ----------
  /** Each hero's open delivery: procs and kills that follow her blow or cast in the same step join it. */
  const open = new Map<number, Delivery>();
  /** The delivery the last damage event joined, so the kill that follows it joins too. */
  let lastDamage: { d: Delivery; enemyId: number } | null = null;
  const lastRef = { d: null as unknown as Delivery, enemyId: 0 };
  const scratch = new Vector3();
  const scratch2 = new Vector3();

  function strike(e: DamageEvent, hero: HeroState): void {
    const d = take();
    const view = ctx.heroViews.get(hero.uid);
    hitPoint(e, at);
    view?.attack(at.x, at.z);
    if (!d) {
      // Every record is in flight: show the hit, and sound it, at once.
      ctx.flash(e.enemyId, 1);
      soundStrike(hero.defId, sim.heroDefs.get(hero.defId)?.visual.fx ?? 'slash', e.crit);
      lastDamage = null;
      return;
    }
    d.kind = 'strike';
    d.heroUid = hero.uid;
    d.defId = hero.defId;
    d.talentId = '';
    d.fx = sim.heroDefs.get(hero.defId)?.visual.fx ?? 'slash';
    d.style = styleOf(hero.defId);
    d.color.copy(heroColor(hero.defId));
    d.enemyId = e.enemyId;
    d.amount = e.amount;
    d.crit = e.crit;
    addPending(e.enemyId, e.amount);
    open.set(hero.uid, d);
    lastRef.d = d;
    lastRef.enemyId = e.enemyId;
    lastDamage = lastRef;
    projectiles.launch(d.style, handsOf(hero, at.x, at.z, scratch), at, e.enemyId, d.color, e.crit, d);
  }

  function cast(e: CastEvent, hero: HeroState): void {
    const talent = sim.talentDefs.get(e.talentId);
    const active = talent?.effects.find((x) => x.kind === 'active');
    const d = take();
    if (!d || !active || active.kind !== 'active') {
      // Nothing to draw it with: its sound still lands, at once.
      if (d) d.live = false;
      soundCast(hero.defId, e.talentId, e.slot >= 3);
      open.delete(hero.uid);
      return;
    }
    d.kind = 'cast';
    d.heroUid = hero.uid;
    d.defId = hero.defId;
    d.talentId = e.talentId;
    d.fx = sim.heroDefs.get(hero.defId)?.visual.fx ?? 'slash';
    d.style = styleOf(hero.defId);
    d.color.copy(heroColor(hero.defId));
    d.enemyId = e.targetId ?? -1;
    d.amount = 0;
    d.crit = false;
    d.big = e.slot >= 3;
    d.charge = d.big ? CHARGE_ULTIMATE : CHARGE;
    // The spell's look follows the area of its first action that touches enemies.
    d.shape = 'buff';
    d.reach = 0;
    d.width = 0;
    for (const action of active.actions) {
      if (action.do === 'buff') {
        if (action.who === 'allies') d.reach = (action.radius ?? 0) * CELL;
        continue;
      }
      if (!('area' in action)) continue;
      const area = action.area;
      d.shape = area.shape;
      if (area.shape === 'circle' || area.shape === 'nova') d.reach = area.radius * CELL;
      else if (area.shape === 'line') {
        d.reach = area.length * CELL;
        d.width = area.width * CELL;
      } else if (area.shape === 'chain') d.reach = area.radius * CELL;
      break;
    }
    if (d.shape !== 'buff' && d.shape !== 'nova' && d.shape !== 'all' && e.targetId === null) d.shape = 'nova';
    d.aim.set(wx(e.x), 0, wz(e.y));
    if (e.targetId !== null) locate(e.targetId, d.aim);
    handsOf(hero, d.aim.x, d.aim.z, d.hands);
    feetOf(hero, d.feet);
    d.end = d.charge + 0.6;
    open.set(hero.uid, d);
    lastDamage = null;

    // The charge runs on the paced clock (see update); her clip runs on real time, so it gets the real lead.
    ctx.heroViews.get(hero.uid)?.cast(d.aim.x, d.aim.z, d.charge / Math.sqrt(sim.state.speed));
    spells.chargeStart(effects, d.hands, d.feet, d.color, d.charge, d.big);
    const name = talent?.name;
    if (name) floaters.pop(scratch.set(d.feet.x, TILE_HEIGHT + HERO_HEIGHT * 1.15, d.feet.z), name, 'cast', sim.heroDefs.get(hero.defId)?.visual.color);
  }

  function releaseCast(d: Delivery): void {
    d.released = true;
    const hero = heroByUid(d.heroUid);
    if (hero) {
      // She may have turned; aim again at where the target is now.
      if (d.enemyId >= 0) locate(d.enemyId, d.aim);
      handsOf(hero, d.aim.x, d.aim.z, d.hands);
    }
    spells.release(effects, d.hands, d.feet, d.color, d.big);
    // A line, nova, storm or buff lands as it leaves her; a bolt sounds when it arrives (landCast).
    if (d.shape !== 'target' && d.shape !== 'circle' && d.shape !== 'chain') sound(d);
    const t0 = d.age;
    switch (d.shape) {
      case 'target':
      case 'circle':
      case 'chain': {
        // A spell bolt: the hero's own projectile, much bigger, landing with the impact (landCast).
        if (d.enemyId < 0 || !locate(d.enemyId, scratch2)) scratch2.copy(d.aim).setY(ctx.enemyRadius);
        projectiles.launch(d.style, d.hands, scratch2, d.enemyId, d.color, true, d, SPELL_SCALE);
        d.end = t0 + 0.9;
        return;
      }
      case 'line': {
        // A wave runs from her along the line; each enemy shows its hit as the wave passes it.
        scratch.subVectors(d.aim, d.feet).setY(0);
        if (scratch.lengthSq() < 1e-6) scratch.set(1, 0, 0);
        scratch.normalize();
        scratch2.copy(d.feet).addScaledVector(scratch, d.reach);
        scratch2.y = d.hands.y * 0.6;
        const start = lift.copy(d.hands);
        spells.sweep(effects, start, scratch2, d.color, Math.max(0.6, d.width * 0.8), SWEEP_TIME);
        projectiles.launch(d.style, start, scratch2, -1, d.color, true, null, SPELL_SCALE);
        for (let i = 0; i < d.hits.length; i++) {
          const hit = d.hits[i]!;
          const along = Math.max(0, (wx(hit.x) - d.feet.x) * scratch.x + (wz(hit.y) - d.feet.z) * scratch.z);
          d.times[i] = t0 + SWEEP_TIME * Math.min(1, along / Math.max(1e-3, d.reach));
        }
        d.end = t0 + SWEEP_TIME + 0.4;
        return;
      }
      case 'nova': {
        scratch.copy(d.feet);
        scratch.y = d.hands.y;
        spells.nova(effects, d.feet, scratch, d.color, Math.max(1.5, d.reach), d.big);
        for (let i = 0; i < d.hits.length; i++) {
          const hit = d.hits[i]!;
          const share = Math.min(1, Math.hypot(wx(hit.x) - d.feet.x, wz(hit.y) - d.feet.z) / Math.max(1e-3, d.reach));
          // The ring's reach grows as 1 - (1 - k)^3 over its life; show each hit as the ring passes it.
          d.times[i] = t0 + NOVA_TIME * (1 - Math.cbrt(1 - share * 0.98));
        }
        d.end = t0 + NOVA_TIME + 0.3;
        return;
      }
      case 'all': {
        spells.stormCall(effects, d.feet, d.color);
        const n = d.hits.length;
        for (let i = 0; i < n; i++) d.times[i] = t0 + 0.18 + (n > 1 ? (STORM_SPREAD * i) / (n - 1) : 0);
        d.end = t0 + 0.18 + STORM_SPREAD + 0.4;
        return;
      }
      case 'buff': {
        scratch.copy(d.feet);
        scratch.y = d.hands.y;
        allies.length = 0;
        if (d.reach > 0 && hero) {
          const r2 = (d.reach / CELL) ** 2;
          let n = 0;
          for (const ally of sim.state.heroes) {
            if (ally === hero) continue;
            const dx = ally.col - hero.col;
            const dy = ally.row - hero.row;
            if (dx * dx + dy * dy > r2 || n >= allyPoints.length) continue;
            allies.push(allyPoints[n++]!.set(wx(ally.col + 0.5), d.hands.y, wz(ally.row + 0.5)));
          }
        }
        spells.empower(effects, d.feet, scratch, d.color, allies, d.reach);
        d.done = true;
        d.end = t0 + 0.1;
        return;
      }
    }
  }
  function updateCast(d: Delivery, dt: number): void {
    d.age += dt;
    if (!d.released) {
      d.tick += dt;
      if (d.tick > (ctx.quality === 'high' ? 0.03 : 0.06)) {
        d.tick = 0;
        spells.chargeTick(effects, d.hands, d.color, d.big);
      }
      if (d.age >= d.charge) releaseCast(d);
      return;
    }
    // Hits of a line, nova or storm show one by one, each at its own moment.
    if (d.shape === 'line' || d.shape === 'nova' || d.shape === 'all') {
      let left = 0;
      for (let i = 0; i < d.hits.length; i++) {
        const time = d.times[i]!;
        if (Number.isNaN(time)) continue;
        if (time > d.age) {
          left++;
          continue;
        }
        const hit = d.hits[i]!;
        if (d.shape === 'all') spells.skyStrike(effects, hitPoint(hit, at), d.color);
        showAbilityHit(d, hit);
        deliverKills(d, hit.enemyId);
        d.times[i] = NaN;
      }
      if (left === 0) {
        deliverKills(d, null);
        d.done = true;
      }
    }
    if (d.done && d.age >= d.end) {
      // Anything still held (a hit that joined late) shows now.
      for (let i = 0; i < d.hits.length; i++) if (!Number.isNaN(d.times[i] ?? 0)) showAbilityHit(d, d.hits[i]!);
      deliverKills(d, null);
      d.live = false;
    }
  }

  const api: CombatView = {
    handle(e) {
      switch (e.type) {
        case 'damage': {
          const hero = e.heroUid ? heroByUid(e.heroUid) : undefined;
          if (e.source === 'attack' && hero) {
            strike(e, hero);
            return;
          }
          const d = hero ? open.get(hero.uid) : undefined;
          if (d && d.live && !d.done && (e.source === 'proc' || (e.source === 'ability' && d.kind === 'cast'))) {
            d.hits.push(e);
            d.times.push(d.kind === 'cast' && !d.released ? Infinity : d.age);
            addPending(e.enemyId, e.amount);
            lastRef.d = d;
            lastRef.enemyId = e.enemyId;
            lastDamage = lastRef;
            return;
          }
          lastDamage = null;
          hitPoint(e, at);
          if (e.source === 'burn') {
            // Burns tick quietly: a faint warm flicker, no number.
            ctx.flash(e.enemyId, 0.3);
            if (Math.random() < 0.5) effects.spark(at, ember, 0.4);
            return;
          }
          ctx.flash(e.enemyId, e.source === 'ability' ? 1 : 0.7);
          effects.spark(at, hero ? heroColor(hero.defId) : white, e.source === 'ability' ? 1.2 : 0.55);
          if (e.source === 'ability') floaters.pop(lift.copy(at).setY(at.y + 0.9), `${Math.round(e.amount)}`, e.crit ? 'crit' : 'ability');
          return;
        }
        case 'kill': {
          // A kill by a blow or spell still on its way waits for it; the body stays standing until then.
          const held = lastDamage !== null && lastDamage.enemyId === e.enemyId && lastDamage.d.live && !lastDamage.d.done;
          if (held) {
            lastDamage!.d.kills.push(e);
            addGhost(e);
          } else killed(e);
          lastDamage = null;
          return;
        }
        case 'abilityCast': {
          const hero = heroByUid(e.heroUid);
          if (hero) cast(e, hero);
          return;
        }
        default:
          return;
      }
    },

    endBatch() {
      open.clear();
      lastDamage = null;
    },

    update(dt, frameAlpha, camera) {
      alpha = frameAlpha;
      byId.clear();
      for (const e of sim.state.enemies) byId.set(e.id, e);
      // Faster game speeds hurry the effects a little, so a shot never trails far behind its target.
      const paced = dt * Math.sqrt(sim.state.speed);
      for (const d of deliveries) if (d.live && d.kind === 'cast') updateCast(d, paced);
      projectiles.update(paced, camera, locate);
    },

    pending(enemyId) {
      return inFlight.get(enemyId) ?? 0;
    },

    drawGhosts(bodies) {
      for (let i = 0; i < ghostCount; i++) {
        const g = ghosts[i]!;
        bodies.add(g.body, g.enemyId, g.x, g.z, g.yaw, g.k, 0.35, g.color, 0);
      }
    },

    dispose() {
      projectiles.dispose();
    },
  };
  return api;
}
