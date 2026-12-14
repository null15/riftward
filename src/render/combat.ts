import { type Camera, Color, type Scene, Vector3 } from 'three';
import { type AttackFx, type EnemyState, type HeroState, pointAt, type Sim, type SimEvent } from '@/sim';
import type { Effects } from './effects';
import type { EnemyBodies } from './enemies';
import type { Floaters } from './floaters';
import { fxDelta } from './fx/debug';
import { createKits, type Kits } from './fx/kits';
import { type CastCtx, flatDir, type HeroKit, type Shape, type SpellLook, type StrikeCtx } from './fx/kit';
import { createMotion } from './fx/motion';
import { drawStatuses, type StatusContext } from './fx/status';
import type { HeroVisual } from './heroes';
import { CELL, HERO_HEIGHT, TILE_HEIGHT } from './layout';
import { createProjectiles, type ShotStyle } from './projectiles';

/**
 * Turns the sim's combat events into what the player sees, in order: the hero swings or casts, a
 * projectile or spell leaves her, and only when it lands does the enemy flash, the number rise and a
 * killed enemy burst. The sim has already applied every hit at once; this view holds the feedback back
 * (a "delivery") until the visual arrives, keeps a killed enemy's body standing until then, and keeps
 * its health bar full by the damage still in flight. It never changes the sim.
 *
 * What each hero's attack, procs and spells look like comes from her kit (fx/kits.ts); this file owns
 * the timing. It also moves bodies hit hard (a hop, a knock-back slide, fx/motion.ts) and marks enemies
 * that are stunned, slowed, marked or burning (fx/status.ts).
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
  /**
   * The distance along the road to draw a living enemy at, from where the sim puts it this frame. A
   * knocked-back enemy holds its place until the blow lands, then slides back.
   */
  bodyDist(enemyId: number, dist: number): number;
  /** Extra height of an enemy's body: the hop of a hard hit. */
  lift(enemyId: number): number;
  /** Draws the bodies of enemies killed by a blow still in flight. Call between `bodies.begin` and `bodies.end`. */
  drawGhosts(bodies: EnemyBodies): void;
  dispose(): void;
}

/**
 * A moment combat feedback lands on screen, for the sound: a blow or bolt arrives (`strike`), a spell's
 * effect lands (`cast`: a bolt or drop arriving, or a line, nova, storm or buff leaving her), or a killed
 * enemy bursts (`kill`). Each delivery reports its landing once. When no visual can carry it (every
 * record in flight), it lands at once, so a sound is never lost.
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

/** Seconds of charge before a spell leaves her hands; ultimates (slot 4) charge longer. */
const CHARGE = 0.34;
const CHARGE_ULTIMATE = 0.52;
/** A nova's ring takes this long to reach its edge. */
const NOVA_TIME = 0.45;
/** A storm's strikes fall over this long, one after another. */
const STORM_SPREAD = 0.45;
const STORM_LEAD = 0.18;
/** Where a dropped spell falls from, relative to its target: high up and a little beyond it. */
const DROP_FROM = new Vector3(0.8, 11, -4);
/** How far out of a body's centre, as a share of its radius, a hit is drawn (see skin). */
const SKIN = 0.85;
/** The longest step the combat view takes at once (see update). */
const SUB_STEP = 1 / 30;
const MAX_DELIVERIES = 320;
const MAX_GHOSTS = 96;
/** Enemies a spell without damage (a flash, a curse, a burning ground) is drawn on, at most. */
const MAX_MARKS = 40;

type DamageEvent = Extract<SimEvent, { type: 'damage' }>;
type KillEvent = Extract<SimEvent, { type: 'kill' }>;
type CastEvent = Extract<SimEvent, { type: 'abilityCast' }>;

/** One blow or spell whose feedback waits for its visual to arrive. Pooled. It is the kits' cast and strike context. */
interface Delivery extends CastCtx, StrikeCtx {
  live: boolean;
  kind: 'strike' | 'cast';
  kit: HeroKit;
  look: SpellLook;
  /** Set once its landing has been reported, so a delivery never sounds twice. */
  sounded: boolean;
  fx: AttackFx;
  style: ShotStyle;
  amount: number;
  /** Proc hits of a strike, or every hit of a cast. */
  hits: DamageEvent[];
  /** When each hit shows, in seconds of the delivery's age. Infinity until known, NaN once shown. */
  times: number[];
  kills: KillEvent[];
  /** Enemies a spell without damage is drawn on, and when. NaN once drawn. */
  marks: number[];
  markTimes: number[];
  /** A strike has landed and only its procs are left. */
  landed: boolean;
  /** Every hit has shown. */
  done: boolean;
  released: boolean;
  /** When the cast is over, in seconds of its age. */
  end: number;
  chest: Vector3;
  allyPoints: Vector3[];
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
  const motion = createMotion();
  // Kits may fly shots that carry no hit (an arrow of a rain); the projectiles are made below.
  const kits: Kits = createKits(effects, {
    shoot: (style, from, to, color, scale) => projectiles.launch(style, from, to, -1, color, false, null, scale),
  });

  const deliveries: Delivery[] = [];
  for (let i = 0; i < MAX_DELIVERIES; i++) {
    const kit = kits.of('');
    deliveries.push({
      live: false,
      kind: 'strike',
      kit,
      look: kit.spell,
      heroUid: 0,
      defId: '',
      talentId: '',
      sounded: false,
      fx: 'slash',
      style: kit.shot,
      color: new Color(),
      enemyId: -1,
      amount: 0,
      crit: false,
      hits: [],
      times: [],
      kills: [],
      marks: [],
      markTimes: [],
      landed: false,
      done: false,
      shape: 'target',
      big: false,
      reach: 0,
      width: 0,
      seconds: 0,
      age: 0,
      charge: 0,
      since: 0,
      released: false,
      end: 0,
      from: new Vector3(),
      to: new Vector3(),
      hands: new Vector3(),
      feet: new Vector3(),
      chest: new Vector3(),
      aim: new Vector3(),
      dir: new Vector3(1, 0, 0),
      allies: [],
      allyPoints: Array.from({ length: 12 }, () => new Vector3()),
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
      d.marks.length = 0;
      d.markTimes.length = 0;
      (d.allies as Vector3[]).length = 0;
      d.done = false;
      d.landed = false;
      d.sounded = false;
      d.released = false;
      d.age = 0;
      d.since = 0;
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
  const isHeld = (enemyId: number): boolean => inFlight.has(enemyId);

  // ---------- positions ----------
  const byId = new Map<number, EnemyState>();
  let alpha = 1;
  const point = { x: 0, y: 0 };
  /** A living enemy's body, where the render draws it this frame. */
  function locate(enemyId: number, out: Vector3): boolean {
    const e = byId.get(enemyId);
    if (!e) return false;
    pointAt(sim.map, e.prevDist + (e.dist - e.prevDist) * alpha + motion.slide(enemyId), point);
    out.set(wx(point.x), ctx.enemyRadius * ctx.enemyScale(e.defId) + motion.lift(enemyId), wz(point.y));
    return true;
  }
  /** The camera, as of the last frame: hits are drawn on the side of a body that faces it. */
  const eye = new Vector3(0, 40, 40);
  const toEye = new Vector3();
  /**
   * Moves a point at a body's centre out to its skin on the camera's side. A flash inside the body is
   * hidden by it; on the skin it reads, and the enemy stays visible behind the light.
   */
  function skin(out: Vector3, scale: number): Vector3 {
    toEye.subVectors(eye, out);
    const length = toEye.length();
    if (length > 1e-3) out.addScaledVector(toEye, (ctx.enemyRadius * scale * SKIN) / length);
    return out;
  }
  /** Where a blow or spell meets a living enemy: its body, on the side facing the camera. */
  function aimAt(enemyId: number, out: Vector3): boolean {
    if (!locate(enemyId, out)) return false;
    skin(out, ctx.enemyScale(byId.get(enemyId)!.defId));
    return true;
  }
  /** Where a hit shows: the enemy's body if it still lives, else where the hit found it. */
  function hitPoint(e: DamageEvent, out: Vector3): Vector3 {
    if (aimAt(e.enemyId, out)) return out;
    const ghost = findGhost(e.enemyId);
    if (ghost) return skin(out.set(ghost.x, ctx.enemyRadius * ghost.k, ghost.z), ghost.k);
    return skin(out.set(wx(e.x), ctx.enemyRadius, wz(e.y)), 1);
  }
  const heroByUid = (uid: number): HeroState | undefined => sim.state.heroes.find((h) => h.uid === uid);
  const heroColors = new Map<string, Color>();
  const heroColor = (defId: string): Color => {
    let color = heroColors.get(defId);
    if (!color) heroColors.set(defId, (color = new Color(sim.heroDefs.get(defId)?.visual.color ?? '#ffffff')));
    return color;
  };
  const fxOf = (defId: string): AttackFx => sim.heroDefs.get(defId)?.visual.fx ?? 'slash';
  /** Her hands (or exact weapon muzzle, when the model has one), reaching towards the aim. */
  function handsOf(hero: HeroState, aimX: number, aimZ: number, out: Vector3): Vector3 {
    const view = ctx.heroViews.get(hero.uid);
    if (view?.muzzle?.(aimX, aimZ, out)) return out;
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
  const ghostAt = new Vector3();
  function addGhost(kill: KillEvent): void {
    if (ghostCount >= MAX_GHOSTS || findGhost(kill.enemyId)) return;
    const g = ghosts[ghostCount++]!;
    g.enemyId = kill.enemyId;
    g.defId = kill.enemyDefId;
    g.body = ctx.enemyBody(kill.enemyId, kill.enemyDefId);
    // A body knocked back by the blow that killed it still stands where it was drawn.
    if (locate(kill.enemyId, ghostAt)) {
      g.x = ghostAt.x;
      g.z = ghostAt.z;
    } else {
      g.x = wx(kill.x);
      g.z = wz(kill.y);
    }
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
  const prev = new Vector3();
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
  /** Where hit i's chain comes from: the hit before it, or where the blow or spell landed. */
  function prevOf(d: Delivery, i: number, out: Vector3): Vector3 {
    if (i <= 0) return out.copy(d.to);
    return hitPoint(d.hits[i - 1]!, out);
  }
  /** Shows a delivery's hits (and marks) whose time has come; true when none is left. */
  function showDue(d: Delivery): boolean {
    let left = 0;
    for (let i = 0; i < d.hits.length; i++) {
      const time = d.times[i]!;
      if (Number.isNaN(time)) continue;
      if (time > d.age) {
        left++;
        continue;
      }
      const hit = d.hits[i]!;
      prevOf(d, i, prev);
      hitPoint(hit, at);
      clearPending(hit.enemyId, hit.amount);
      d.times[i] = NaN;
      if (d.kind === 'strike') {
        ctx.flash(hit.enemyId, 0.7);
        d.kit.proc(effects, d, at, prev, i);
        if (d.kit.procKick > 0) motion.kick(hit.enemyId, d.kit.procKick / ctx.enemyScale(enemyDefOf(hit.enemyId)));
      } else {
        sound(d);
        const ability = hit.source === 'ability';
        ctx.flash(hit.enemyId, ability ? 1 : 0.7);
        d.look.hit(effects, d, at, i, prev);
        if (ability) floaters.pop(lift.copy(at).setY(at.y + 0.9), `${Math.round(hit.amount)}`, hit.crit ? 'crit' : 'ability');
        if (d.look.kick > 0) motion.kick(hit.enemyId, d.look.kick / ctx.enemyScale(enemyDefOf(hit.enemyId)));
      }
      deliverKills(d, hit.enemyId);
    }
    for (let j = 0; j < d.marks.length; j++) {
      const time = d.markTimes[j]!;
      if (Number.isNaN(time)) continue;
      if (time > d.age) {
        left++;
        continue;
      }
      d.markTimes[j] = NaN;
      if (!aimAt(d.marks[j]!, at)) continue;
      sound(d);
      d.look.hit(effects, d, at, j, j === 0 ? d.to : prev);
      prev.copy(at);
    }
    return left === 0;
  }
  const enemyDefOf = (enemyId: number): string => byId.get(enemyId)?.defId ?? '';

  // ---------- projectiles ----------
  const projectiles = createProjectiles<Delivery | null>(ctx.scene, effects, ctx.quality, (d, landAt, landFrom, _style, crit) => {
    if (d === null) return;
    if (d.kind === 'strike') landStrike(d, landAt, landFrom, crit);
    else landCast(d, landAt);
  });

  function landStrike(d: Delivery, landAt: Vector3, landFrom: Vector3, crit: boolean): void {
    sound(d);
    d.to.copy(landAt);
    d.from.copy(landFrom);
    d.crit = crit;
    d.kit.strike(effects, d);
    clearPending(d.enemyId, d.amount);
    ctx.flash(d.enemyId, 1);
    if (d.kit.kick > 0) motion.kick(d.enemyId, (d.kit.kick * (crit ? 1.4 : 1)) / ctx.enemyScale(enemyDefOf(d.enemyId)));
    if (d.crit) floaters.pop(lift.copy(landAt).setY(landAt.y + 0.9), `${Math.round(d.amount)}`, 'crit');
    deliverKills(d, d.enemyId);
    // Her procs show by her kit's timing: a chain jumps one enemy after another, a pierce runs on.
    d.landed = true;
    d.age = 0;
    for (let i = 0; i < d.hits.length; i++) {
      prevOf(d, i, prev);
      hitPoint(d.hits[i]!, at);
      d.times[i] = Math.max(0, d.kit.procStart(effects, d, at, prev, i));
    }
    if (showDue(d)) finish(d);
  }
  /** A delivery whose every hit has shown: what is still held (a hit that joined late) shows now. */
  function finish(d: Delivery): void {
    for (let i = 0; i < d.hits.length; i++) {
      if (Number.isNaN(d.times[i] ?? 0)) continue;
      clearPending(d.hits[i]!.enemyId, d.hits[i]!.amount);
      ctx.flash(d.hits[i]!.enemyId, 0.7);
    }
    deliverKills(d, null);
    d.live = false;
  }

  function landCast(d: Delivery, landAt: Vector3): void {
    // The bolt or drop of a targeted spell has arrived: its impact, then its hits by its stagger.
    sound(d);
    d.to.copy(landAt);
    d.landed = true;
    d.look.land?.(effects, d, landAt);
    for (let i = 0; i < d.hits.length; i++) d.times[i] = d.age + i * d.look.stagger;
    if (showDue(d)) {
      deliverKills(d, null);
      d.done = true;
    }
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
      soundStrike(hero.defId, fxOf(hero.defId), e.crit);
      lastDamage = null;
      return;
    }
    d.kind = 'strike';
    d.heroUid = hero.uid;
    d.defId = hero.defId;
    d.talentId = '';
    d.kit = kits.of(hero.defId);
    d.fx = fxOf(hero.defId);
    d.style = d.kit.shot;
    d.color.copy(heroColor(hero.defId));
    d.enemyId = e.enemyId;
    d.amount = e.amount;
    d.crit = e.crit;
    addPending(e.enemyId, e.amount);
    open.set(hero.uid, d);
    lastRef.d = d;
    lastRef.enemyId = e.enemyId;
    lastDamage = lastRef;
    handsOf(hero, at.x, at.z, d.from);
    d.to.copy(at);
    d.kit.launch(effects, d);
    projectiles.launch(d.style, d.from, at, e.enemyId, d.color, e.crit, d);
  }

  /** The longest timed part of a talent's actions (a stun, slow, burn or buff), in seconds. */
  function longest(actions: readonly { do: string }[]): number {
    let seconds = 0;
    for (const action of actions) if ('seconds' in action && typeof action.seconds === 'number') seconds = Math.max(seconds, action.seconds);
    return seconds;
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
    d.kit = kits.of(hero.defId);
    d.look = kits.look(d.kit, e.talentId);
    d.fx = fxOf(hero.defId);
    d.style = d.look.shot ?? d.kit.shot;
    d.color.copy(heroColor(hero.defId));
    d.enemyId = e.targetId ?? -1;
    d.amount = 0;
    d.crit = false;
    d.big = e.slot >= 3;
    d.charge = d.big ? CHARGE_ULTIMATE : CHARGE;
    d.since = -d.charge;
    d.seconds = longest(active.actions);
    // The spell's look follows the area of its first action that touches enemies.
    let shape: Shape = 'buff';
    d.reach = 0;
    d.width = 0;
    for (const action of active.actions) {
      if (action.do === 'buff') {
        if (action.who === 'allies') d.reach = (action.radius ?? 0) * CELL;
        continue;
      }
      if (!('area' in action)) continue;
      const area = action.area;
      shape = area.shape;
      if (area.shape === 'circle' || area.shape === 'nova') d.reach = area.radius * CELL;
      else if (area.shape === 'line') {
        d.reach = area.length * CELL;
        d.width = area.width * CELL;
      } else if (area.shape === 'chain') d.reach = area.radius * CELL;
      break;
    }
    if (shape !== 'buff' && shape !== 'nova' && shape !== 'all' && e.targetId === null) shape = 'nova';
    d.shape = shape;
    d.aim.set(wx(e.x), ctx.enemyRadius, wz(e.y));
    if (e.targetId !== null) aimAt(e.targetId, d.aim);
    handsOf(hero, d.aim.x, d.aim.z, d.hands);
    feetOf(hero, d.feet);
    d.chest.copy(d.feet).setY(d.hands.y);
    flatDir(d.feet, d.aim, d.dir);
    d.to.copy(d.aim);
    d.from.copy(d.hands);
    d.end = d.charge + 0.6;
    open.set(hero.uid, d);
    lastDamage = null;

    // The charge runs on the paced clock (see update); her clip runs on real time, so it gets the real lead.
    ctx.heroViews.get(hero.uid)?.cast(d.aim.x, d.aim.z, d.charge / Math.sqrt(sim.state.speed));
    const name = talent?.name;
    if (name) floaters.pop(scratch.set(d.feet.x, TILE_HEIGHT + HERO_HEIGHT * 1.15, d.feet.z), name, 'cast', sim.heroDefs.get(hero.defId)?.visual.color);
  }

  /** Enemies a spell without damage is drawn on: those in reach of her (a nova), or all (a storm). */
  function gatherMarks(d: Delivery): void {
    if (d.hits.length > 0 || (d.shape !== 'nova' && d.shape !== 'all')) return;
    const r2 = (d.reach / CELL) ** 2;
    const hero = heroByUid(d.heroUid);
    for (const e of sim.state.enemies) {
      if (d.marks.length >= MAX_MARKS) break;
      if (d.shape === 'nova' && hero && (e.x - hero.col - 0.5) ** 2 + (e.y - hero.row - 0.5) ** 2 > r2) continue;
      d.marks.push(e.id);
      d.markTimes.push(Infinity);
    }
  }

  function releaseCast(d: Delivery): void {
    d.released = true;
    d.since = 0;
    const hero = heroByUid(d.heroUid);
    if (hero) {
      // She may have turned; aim again at where the target is now.
      if (d.enemyId >= 0) aimAt(d.enemyId, d.aim);
      handsOf(hero, d.aim.x, d.aim.z, d.hands);
      flatDir(d.feet, d.aim, d.dir);
    }
    d.chest.copy(d.feet).setY(d.hands.y);
    d.to.copy(d.aim);
    gatherMarks(d);
    if (d.shape === 'buff') gatherAllies(d, hero);
    d.look.release(effects, d);
    const t0 = d.age;
    d.end = t0 + 0.6 + d.look.linger;
    switch (d.shape) {
      case 'target':
      case 'circle':
      case 'chain': {
        // A spell bolt flown from her hands, or dropped from the sky, landing with the impact (landCast).
        if (d.enemyId < 0 || !aimAt(d.enemyId, scratch2)) scratch2.copy(d.aim).setY(ctx.enemyRadius);
        const scale = d.look.shot ? 1 : d.look.scale;
        if (d.look.via === 'drop') {
          scratch.copy(scratch2).add(DROP_FROM);
          projectiles.launch(d.style, scratch, scratch2, d.enemyId, d.color, true, d, scale);
        } else projectiles.launch(d.style, d.hands, scratch2, d.enemyId, d.color, true, d, scale);
        d.end = t0 + 0.9 + d.look.linger;
        return;
      }
      case 'line': {
        // A wave runs from her along the line; each enemy shows its hit as the wave passes it.
        sound(d);
        const time = d.look.sweepTime;
        scratch2.copy(d.feet).addScaledVector(d.dir, d.reach);
        scratch2.y = d.hands.y * 0.6;
        projectiles.launch(d.style, d.hands, scratch2, -1, d.color, true, null, d.look.shot ? 1 : d.look.scale, time);
        for (let i = 0; i < d.hits.length; i++) {
          const hit = d.hits[i]!;
          const along = Math.max(0, (wx(hit.x) - d.feet.x) * d.dir.x + (wz(hit.y) - d.feet.z) * d.dir.z);
          d.times[i] = t0 + time * Math.min(1, along / Math.max(1e-3, d.reach));
        }
        d.end = t0 + time + 0.4 + d.look.linger;
        return;
      }
      case 'nova': {
        sound(d);
        const timeOf = (x: number, y: number): number => {
          const share = Math.min(1, Math.hypot(wx(x) - d.feet.x, wz(y) - d.feet.z) / Math.max(1e-3, d.reach));
          // The ring's reach grows as 1 - (1 - k)^3 over its life; show each hit as the ring passes it.
          return t0 + NOVA_TIME * (1 - Math.cbrt(1 - share * 0.98));
        };
        for (let i = 0; i < d.hits.length; i++) d.times[i] = timeOf(d.hits[i]!.x, d.hits[i]!.y);
        for (let j = 0; j < d.marks.length; j++) {
          const e = byId.get(d.marks[j]!);
          d.markTimes[j] = e ? timeOf(e.x, e.y) : t0;
        }
        d.end = t0 + NOVA_TIME + 0.3 + d.look.linger;
        return;
      }
      case 'all': {
        // A storm sounds with its first strike.
        const n = d.hits.length;
        for (let i = 0; i < n; i++) d.times[i] = t0 + STORM_LEAD + (n > 1 ? (STORM_SPREAD * i) / (n - 1) : 0);
        const m = d.marks.length;
        for (let j = 0; j < m; j++) d.markTimes[j] = t0 + STORM_LEAD + (m > 1 ? (STORM_SPREAD * j) / (m - 1) : 0);
        if (n === 0 && m === 0) sound(d);
        d.end = t0 + STORM_LEAD + STORM_SPREAD + 0.4 + d.look.linger;
        return;
      }
      case 'buff': {
        sound(d);
        d.done = true;
        d.end = t0 + 0.1 + d.look.linger;
        return;
      }
    }
  }
  function gatherAllies(d: Delivery, hero: HeroState | undefined): void {
    const allies = d.allies as Vector3[];
    allies.length = 0;
    if (d.reach <= 0 || !hero) return;
    const r2 = (d.reach / CELL) ** 2;
    let n = 0;
    for (const ally of sim.state.heroes) {
      if (ally === hero) continue;
      const dx = ally.col - hero.col;
      const dy = ally.row - hero.row;
      if (dx * dx + dy * dy > r2 || n >= d.allyPoints.length) continue;
      allies.push(d.allyPoints[n++]!.set(wx(ally.col + 0.5), d.hands.y, wz(ally.row + 0.5)));
    }
  }

  function updateCast(d: Delivery, dt: number): void {
    d.age += dt;
    d.since = d.age - d.charge;
    if (!d.released) {
      if (d.enemyId >= 0) {
        aimAt(d.enemyId, d.aim);
        const hero = heroByUid(d.heroUid);
        if (hero) handsOf(hero, d.aim.x, d.aim.z, d.hands);
      }
      d.look.charge(effects, d, Math.min(1, d.age / d.charge), dt);
      if (d.age >= d.charge) releaseCast(d);
      return;
    }
    d.look.travel?.(effects, d, dt);
    if (!d.done && showDue(d) && (d.shape !== 'target' && d.shape !== 'circle' && d.shape !== 'chain' ? true : d.sounded)) {
      deliverKills(d, null);
      d.done = true;
    }
    if (d.done && d.age >= d.end) finish(d);
  }

  function updateStrike(d: Delivery, dt: number): void {
    d.age += dt;
    if (showDue(d)) finish(d);
  }

  const statusCtx: StatusContext = {
    locate,
    radius: (defId) => ctx.enemyRadius * ctx.enemyScale(defId),
    heroColor: (uid) => {
      const hero = heroByUid(uid);
      return hero ? heroColor(hero.defId) : null;
    },
  };
  let clock = 0;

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
          if (d && d.live && !d.done && !d.landed && (e.source === 'proc' || (e.source === 'ability' && d.kind === 'cast'))) {
            d.hits.push(e);
            d.times.push(Infinity);
            addPending(e.enemyId, e.amount);
            lastRef.d = d;
            lastRef.enemyId = e.enemyId;
            lastDamage = lastRef;
            return;
          }
          lastDamage = null;
          hitPoint(e, at);
          if (e.source === 'burn') {
            // Burns tick quietly: a faint warm flicker, no number. The flames are the status markers.
            ctx.flash(e.enemyId, 0.3);
            if (Math.random() < 0.3) effects.spark(at, hero ? heroColor(hero.defId) : ember, 0.4);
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

    update(rawDt, frameAlpha, camera) {
      const dt = fxDelta(rawDt);
      alpha = frameAlpha;
      eye.copy(camera.position);
      byId.clear();
      for (const e of sim.state.enemies) byId.set(e.id, e);
      // A long frame (a slow machine, or a dev clock step) runs in short steps, so a sweep lays every
      // segment, a chain jumps in order and what each step spawns ages from that step (effects.advance).
      const steps = Math.max(1, Math.ceil(dt / SUB_STEP - 1e-6));
      const h = dt / steps;
      // Faster game speeds hurry the effects a little, so a shot never trails far behind its target.
      const paced = h * Math.sqrt(sim.state.speed);
      for (let j = 0; j < steps; j++) {
        clock += h;
        // A charge draws itself each step; only the last step's copy is kept (no stacked glare).
        effects.clearNow();
        for (const d of deliveries) {
          if (!d.live) continue;
          if (d.kind === 'cast') updateCast(d, paced);
          else if (d.landed) updateStrike(d, paced);
        }
        projectiles.update(paced, camera, aimAt);
        motion.update(h, isHeld);
        effects.advance(h);
      }
      motion.endFrame();
      drawStatuses(effects, sim.state.enemies, statusCtx, clock, dt);
    },

    pending(enemyId) {
      return inFlight.get(enemyId) ?? 0;
    },

    bodyDist(enemyId, dist) {
      return motion.body(enemyId, dist);
    },

    lift(enemyId) {
      return motion.lift(enemyId);
    },

    drawGhosts(bodies) {
      for (let i = 0; i < ghostCount; i++) {
        const g = ghosts[i]!;
        bodies.add(g.body, g.enemyId, g.x, g.z, g.yaw, g.k, 0.35, g.color, motion.lift(g.enemyId));
      }
    },

    dispose() {
      projectiles.dispose();
    },
  };
  return api;
}
