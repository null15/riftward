import { Color, Vector3 } from 'three';
import type { AttackFx } from '@/sim';
import type { ChunkStyle, Effects, SparkStyle, SpriteStyle } from '../effects';
import type { ShotStyle } from '../projectiles';

/**
 * The parts every hero's look is made of. A kit says how her basic attack flies and lands, how its extra
 * hits (procs) show, how she charges a spell and how each of her spells looks, phase by phase. The combat
 * view owns the timing (when a hit shows, when it sounds); a kit only emits effects at those moments.
 * Looks are keyed by talent id and fall back to her default, so a talent added later still draws.
 */

/** A basic attack, at launch and when it lands. Reused: read it during the call only. */
export interface StrikeCtx {
  defId: string;
  /** Her hands at the launch. */
  from: Vector3;
  /** Where the blow landed: the enemy's body. */
  to: Vector3;
  color: Color;
  crit: boolean;
  enemyId: number;
}

export type Shape = 'target' | 'circle' | 'nova' | 'line' | 'chain' | 'all' | 'buff';

/** A spell in progress, as a kit sees it. The combat view's cast record; read it, never keep it. */
export interface CastCtx {
  defId: string;
  talentId: string;
  /** An ultimate (slot 4). */
  big: boolean;
  shape: Shape;
  hands: Vector3;
  feet: Vector3;
  /** Where she aims: the target's body, or the cast's point on the ground. */
  aim: Vector3;
  /** Flat unit direction from her feet to the aim. */
  dir: Vector3;
  color: Color;
  /** Area size in world units: radius, or line length. */
  reach: number;
  width: number;
  /** The longest timed part of the talent (a slow, a stun, a buff), in seconds; 0 without one. */
  seconds: number;
  /** Seconds since the cast event. */
  age: number;
  /** Seconds of charge before the release. */
  charge: number;
  /** Seconds since the release; negative while charging. */
  since: number;
  /** A bolt or drop has arrived (at `to`). */
  landed: boolean;
  /** Where it landed, or the aim until then. */
  to: Vector3;
  enemyId: number;
  heroUid: number;
  /** Allies a buff reaches (buff shape only). */
  allies: readonly Vector3[];
}

export interface SpellLook {
  /** How a targeted, circle or chain spell arrives: flown from her hands, or dropped from the sky on the aim. */
  via: 'bolt' | 'drop';
  /** The flying or falling thing; without one, her basic shot at `scale`. */
  shot: ShotStyle | null;
  scale: number;
  /** Seconds between its hits after it lands (a flurry of cuts); 0 shows them together. */
  stagger: number;
  /** A line spell takes this long to run its length. */
  sweepTime: number;
  /** Upward kick given to each enemy its hits show on, in units per second. */
  kick: number;
  /** Seconds the cast keeps running `travel` after its hits (a vortex that lingers). */
  linger: number;
  /** Every frame of the charge; k runs 0 to 1. */
  charge(fx: Effects, c: CastCtx, k: number, dt: number): void;
  /** The moment it leaves her. */
  release(fx: Effects, c: CastCtx): void;
  /** Every frame after the release while the cast lives; `c.since` is the time since the release. */
  travel: ((fx: Effects, c: CastCtx, dt: number) => void) | null;
  /** A bolt or drop arrives at `at`. */
  land: ((fx: Effects, c: CastCtx, at: Vector3) => void) | null;
  /** One enemy's hit shows at `at`; `prev` is the hit before it (or the landing point), for chains. */
  hit(fx: Effects, c: CastCtx, at: Vector3, index: number, prev: Vector3): void;
}

export interface HeroKit {
  /** Her basic attack's projectile. */
  shot: ShotStyle;
  /** Upward kick of her basic hit on its target, and of each proc hit. */
  kick: number;
  procKick: number;
  /** At the launch of a basic attack: a muzzle flash, a casing, a bowstring. */
  launch(fx: Effects, c: StrikeCtx): void;
  /** Her basic attack lands. */
  strike(fx: Effects, c: StrikeCtx): void;
  /**
   * At the landing, for each extra hit: starts whatever carries it there (a split arrow, a ricochet) and
   * returns the seconds until it shows.
   */
  procStart(fx: Effects, c: StrikeCtx, at: Vector3, prev: Vector3, index: number): number;
  /** One extra hit of her attack shows at `at`; `prev` is the hit before it. */
  proc(fx: Effects, c: StrikeCtx, at: Vector3, prev: Vector3, index: number): void;
  /** Her spell defaults. */
  spell: SpellLook;
  /** Talent id to the parts of its look that differ from her defaults. */
  spells: Record<string, Partial<SpellLook>>;
}

/** What a kit may do besides drawing effects: fly a shot that carries no hit (an arrow of a rain). */
export interface KitTools {
  shoot(style: ShotStyle, from: Vector3, to: Vector3, color: Color, scale?: number): void;
}

/** How many of a thing to emit this frame at `perSecond`, on average, whatever the frame rate. */
export const emit = (perSecond: number, dt: number): number => Math.floor(perSecond * dt + Math.random());

// ---------- colour helpers ----------

const white = new Color('#ffffff');
const hotColor = new Color();
const softColor = new Color();
const darkColor = new Color();
const mixColor = new Color();
/** Her colour lifted towards white and brightened: hot light. Shared scratch, copied by every effect. */
export function hot(color: Color, strength = 1): Color {
  return hotColor.copy(color).lerp(white, 0.5).multiplyScalar(1.8 * strength);
}
/** Her colour as light, a little dimmed. */
export function soft(color: Color, strength = 1): Color {
  return softColor.copy(color).multiplyScalar(0.9 * strength);
}
/** Her colour darkened for paint on the ground: a scar, a scorch. */
export function dark(color: Color, share = 0.25): Color {
  return darkColor.copy(color).multiplyScalar(share);
}
/** A fixed colour mixed with hers. */
export function mix(base: Color, color: Color, share: number): Color {
  return mixColor.copy(base).lerp(color, share);
}

// ---------- shared styles ----------

/** Ink for broken ground: near black with a little warmth, never her colour (a red crack reads as blood or rust). */
export const CRACK = new Color('#1a1612');

/** Hot iron sparks: fast, thin, falling hard and skipping off the road. */
export const IRON: SparkStyle = { life: 0.55, width: 0.13, stretch: 0.05, gravity: 26, drag: 1.2, bounce: 0.45, up: 0.55, spread: 0.6 };
/** Embers: slow, rising a little before they fall, long-lived. */
export const EMBERS: SparkStyle = { life: 0.95, width: 0.15, stretch: 0.06, gravity: 4, drag: 1.8, bounce: 0.2, up: 0.9, spread: 0.7 };
/** Electric spits: very fast, very short. */
export const STATIC: SparkStyle = { life: 0.26, width: 0.11, stretch: 0.035, gravity: 6, drag: 3, bounce: 0.5, up: 0.4, spread: 0.9 };
/** Star dust: glittering motes that drift down. */
export const STARDUST: SparkStyle = { life: 0.85, width: 0.15, stretch: 0.025, gravity: 7, drag: 2, bounce: 0.35, up: 0.8, spread: 0.8 };
/** Dust thrown off the road by a hit: soft, short, low. */
export const DUST: SparkStyle = { life: 0.5, width: 0.34, stretch: 0.02, gravity: 6, drag: 4, bounce: 0, up: 0.35, spread: 0.8 };

/** Road rubble: grey stone that tumbles and skips. */
export const RUBBLE: ChunkStyle = { life: 1.4, size: 0.19, shape: [1, 0.8, 1.1], gravity: 26, drag: 0.4, bounce: 0.35, up: 0.75, spread: 0.6, spin: 9, flutter: 0, glow: 0 };
/** Big boulders for an avalanche or quake. */
export const BOULDER: ChunkStyle = { life: 1.8, size: 0.38, shape: [1, 0.85, 1.1], gravity: 26, drag: 0.2, bounce: 0.3, up: 0.45, spread: 0.5, spin: 5, flutter: 0, glow: 0 };
/** Rock that glows with her colour and cools. */
export const HOT_ROCK: ChunkStyle = { life: 1.3, size: 0.21, shape: [1, 0.8, 1.1], gravity: 26, drag: 0.4, bounce: 0.35, up: 0.8, spread: 0.6, spin: 9, flutter: 0, glow: 1.6 };
/** A spent brass casing: thrown sideways, spinning, bouncing with a ring. */
export const CASING: ChunkStyle = { life: 1.2, size: 0.1, shape: [0.55, 1.7, 0.55], gravity: 24, drag: 0.3, bounce: 0.5, up: 0.6, spread: 0.35, spin: 22, flutter: 0, glow: 0.3 };
/** A leaf: light, drifting and swaying down. */
export const LEAF: ChunkStyle = { life: 1.6, size: 0.17, shape: [1.3, 0.18, 0.8], gravity: 4, drag: 2.2, bounce: 0, up: 0.85, spread: 0.7, spin: 7, flutter: 1.3, glow: 0.25 };
/** A splinter of light: a crystal shard that glints and falls. */
export const CRYSTAL: ChunkStyle = { life: 0.9, size: 0.13, shape: [0.6, 1.8, 0.6], gravity: 20, drag: 0.6, bounce: 0.4, up: 0.8, spread: 0.6, spin: 14, flutter: 0, glow: 2.2 };
/** A pebble that floats up during a charge. */
export const PEBBLE: ChunkStyle = { life: 0.9, size: 0.12, shape: [1, 0.85, 1], gravity: -1.2, drag: 2.5, bounce: 0, up: 1, spread: 0.3, spin: 4, flutter: 0, glow: 0.6 };

const sprite = (s: Partial<SpriteStyle>): SpriteStyle => ({ life: 0.4, grow: 0, spin: 0, gravity: 0, drag: 0, paint: false, fadeIn: 0, align: false, aspect: 1, ...s });
/** A flare that blooms and fades in a blink. */
export const FLASH = sprite({ life: 0.16, grow: 6 });
/** A star glint that turns as it fades. */
export const TWINKLE = sprite({ life: 0.4, grow: -0.6, spin: 3 });
/** A flame tongue that rises and thins. */
export const FLAME = sprite({ life: 0.55, grow: -0.6, drag: 1.5, fadeIn: 0.05, aspect: 1.4 });
/** A petal blown along, turning as it goes. */
export const PETAL = sprite({ life: 0.9, spin: 5, gravity: 2.5, drag: 1.6, paint: true, fadeIn: 0.05, aspect: 0.6 });
/** A crescent blade spinning out. */
export const BLADE = sprite({ life: 0.45, spin: 18, drag: 0.6 });
/** A ring of sound or force that swells. */
export const SWELL = sprite({ life: 0.4, grow: 9, paint: false });
/** A painted shape that holds then fades (a reticle, a moon, a halo). */
export const HOLD = sprite({ life: 0.6, fadeIn: 0.08 });
/** An arrow stuck in the ground, painted, fading. */
export const STUCK = sprite({ life: 0.7, paint: true, aspect: 0.36 });
/** A rune that drifts up and fades. */
export const RUNE = sprite({ life: 0.6, grow: 0.4, fadeIn: 0.06, drag: 1 });

// ---------- scratch ----------

const scratchA = new Vector3();
const scratchB = new Vector3();
const scratchC = new Vector3();
const UP = new Vector3(0, 1, 0);
/** A point on a ring about `at`, at angle `a` and radius `r`, at height `y`. Returns shared scratch. */
export function around(at: Vector3, a: number, r: number, y = at.y, out = scratchA): Vector3 {
  return out.set(at.x + Math.cos(a) * r, y, at.z + Math.sin(a) * r);
}
/** `at` lifted by `dy`. Returns shared scratch. */
export function lifted(at: Vector3, dy: number, out = scratchB): Vector3 {
  return out.copy(at).setY(at.y + dy);
}
/** `at` on the ground. Returns shared scratch. */
export function grounded(at: Vector3, out = scratchC): Vector3 {
  return out.copy(at).setY(0.08);
}
/** Flat unit direction from a to b (x, z), or +x. */
export function flatDir(a: Vector3, b: Vector3, out: Vector3): Vector3 {
  out.set(b.x - a.x, 0, b.z - a.z);
  if (out.lengthSq() < 1e-6) out.set(1, 0, 0);
  return out.normalize();
}
/** The angle about Y that turns +x towards a flat direction, for ground marks. */
export function yawOf(dir: Vector3): number {
  return Math.atan2(-dir.z, dir.x);
}
export { UP };

// ---------- the generic kit ----------

/** The kit of a hero without her own: her attack look by kind, and the plain spell phases. */
export function genericKit(fx: AttackFx, shot: ShotStyle): HeroKit {
  return {
    shot,
    kick: 0,
    procKick: 0,
    launch() {},
    strike(effects, c) {
      effects.strike(fx, c.from, c.to, c.color, c.crit);
    },
    procStart: () => 0,
    proc(effects, c, hitAt, prev) {
      if (fx === 'lightning') effects.arc(prev, hitAt, c.color);
      else effects.spark(hitAt, c.color, 0.55);
    },
    spell: baseSpell(),
    spells: {},
  };
}

/** The plain spell phases: a glow drawn into her hands, a flash, and a shape by the spell's area. */
export function baseSpell(): SpellLook {
  const at = new Vector3();
  return {
    via: 'bolt',
    shot: null,
    scale: 1.9,
    stagger: 0,
    sweepTime: 0.24,
    kick: 2,
    linger: 0,
    charge(effects, c, k, dt) {
      if (emit(30, dt) > 0) {
        const a = Math.random() * Math.PI * 2;
        around(c.hands, a, 1.2, c.hands.y + Math.random() - 0.4, at);
        scratchB.subVectors(c.hands, at).multiplyScalar(4);
        effects.glow(at, soft(c.color), 0.22, 0.22, -0.4, scratchB);
      }
      effects.spriteNow(c.hands, 0, hot(c.color, 0.6 + k), 0.4 + k * (c.big ? 1.6 : 1), 0, 1);
    },
    release(effects, c) {
      effects.glow(c.hands, hot(c.color, c.big ? 1.3 : 1), c.big ? 2.4 : 1.6, 0.18, 4);
      effects.ring(c.feet, hot(c.color), c.big ? 2.2 : 1.4, 0.35);
      if (c.shape === 'nova') {
        effects.ring(c.feet, hot(c.color), c.reach, 0.45);
        effects.debris(c.feet, soft(c.color), c.big ? 16 : 10, c.reach * 1.4, 0.09);
      } else if (c.shape === 'line') {
        scratchA.copy(c.feet).addScaledVector(c.dir, c.reach).setY(c.hands.y * 0.6);
        effects.streak(c.hands, scratchA, soft(c.color), Math.max(0.6, c.width * 0.8), 0.34);
      } else if (c.shape === 'all') {
        effects.column(c.feet, hot(c.color, 1.3), 14, 1.3, 0.7);
      } else if (c.shape === 'buff') {
        effects.rise(c.feet, c.color);
        effects.column(c.feet, soft(c.color), 3.4, 1.6, 0.5);
        for (const ally of c.allies) effects.streak(c.hands, ally, soft(c.color), 0.18, 0.3);
      }
    },
    travel: null,
    land(effects, c, landAt) {
      effects.glow(landAt, hot(c.color), 2, 0.24, 5);
      effects.ring(grounded(landAt), hot(c.color), c.shape === 'circle' ? c.reach : 1.8, 0.42);
      effects.debris(landAt, hot(c.color), c.big ? 12 : 8, 6, 0.08);
    },
    hit(effects, c, hitAt, _index, prev) {
      if (c.shape === 'chain') effects.arc(prev, hitAt, c.color);
      if (c.shape === 'all') effects.streak(lifted(hitAt, 9, at), grounded(hitAt), soft(c.color), 0.7, 0.22);
      effects.spark(hitAt, c.color, 1.2);
    },
  };
}
