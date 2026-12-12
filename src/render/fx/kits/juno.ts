import { Color, Vector3 } from 'three';
import type { Effects, SpriteStyle } from '../../effects';
import { DECAL, SHAPE } from '../../fxTextures';
import type { ShotStyle } from '../../projectiles';
import { baseSpell, CASING, dark, DUST, emit, FLASH, flatDir, grounded, type HeroKit, HOLD, hot, IRON, type KitTools, soft, TWINKLE, UP } from '../kit';

/**
 * Juno, the gunslinger: the longest reach and precise single shots. Her look is a gun's: a muzzle flare
 * and a brass casing flying from every shot, a tracer, a puff of road dust where it hits, a reticle
 * locking on before a big shot, and every fourth round punching on through the line.
 */
const TRACER: ShotStyle = { kind: 'tracer', speed: 80, size: 0.75, arc: 0, trail: 3.4 };
const RAIL: ShotStyle = { kind: 'rail', speed: 220, size: 0.8, arc: 0, trail: 30 };
const BIG_RAIL: ShotStyle = { kind: 'rail', speed: 260, size: 1.4, arc: 0, trail: 30, flight: 0.06 };
const VOLLEY: ShotStyle = { kind: 'tracer', speed: 90, size: 0.6, arc: 0, trail: 2.6 };
const MUZZLE: SpriteStyle = { life: 0.07, grow: 4, spin: 0, gravity: 0, drag: 0, paint: false, fadeIn: 0, align: true, aspect: 0.45 };
const brass = new Color('#d6a443');
const road = new Color('#a8a093');
const smoke = new Color('#6d6658');
/** Tracer speed for pierce timing, in world units per second. */
const PIERCE_SPEED = 70;

export function junoKit(_fx: Effects, tools: KitTools): HeroKit {
  const p = new Vector3();
  const q = new Vector3();
  const dir = new Vector3();
  const side = new Vector3();
  const vel = new Vector3();

  /** The muzzle flare along her aim and a casing thrown off to the side. */
  function fire(fx: Effects, hands: Vector3, target: Vector3, color: Color, size: number): void {
    flatDir(hands, target, dir);
    vel.copy(dir).multiplyScalar(0.4);
    fx.sprite(hands, SHAPE.flare, hot(color, 1.3), size, MUZZLE, vel);
    side.crossVectors(dir, UP).addScaledVector(UP, 1.1).normalize();
    fx.chunks(hands, brass, 1, 4.5, CASING, side);
  }
  /** Is `at` on the line of fire beyond the target, the way a pierce goes? Returns how far beyond, or -1. */
  function beyond(c: { from: Vector3; to: Vector3 }, at: Vector3): number {
    flatDir(c.from, c.to, dir);
    const along = (at.x - c.to.x) * dir.x + (at.z - c.to.z) * dir.z;
    const off = Math.abs((at.x - c.to.x) * dir.z - (at.z - c.to.z) * dir.x);
    return along > 0.2 && off < 1.6 ? along : -1;
  }

  return {
    shot: TRACER,
    kick: 0.8,
    procKick: 1,
    launch(fx, c) {
      fire(fx, c.from, c.to, c.color, 0.9);
    },
    strike(fx, c) {
      flatDir(c.from, c.to, dir);
      fx.glow(c.to, hot(c.color), c.crit ? 1.5 : 1, 0.1, 2);
      fx.sprite(c.to, SHAPE.flare, hot(c.color, 1.2), c.crit ? 1.8 : 1.1, FLASH, undefined, Math.random() * Math.PI);
      fx.sparks(c.to, hot(c.color, 1.1), c.crit ? 10 : 5, 6, IRON, dir);
      fx.sparks(grounded(c.to, p), road, 2, 2.2, DUST);
      // A crit is a clean headshot: the reticle snaps shut on it.
      if (c.crit) fx.sprite(c.to, SHAPE.reticle, soft(c.color, 1.3), 1.4, TWINKLE);
    },
    procStart(fx, c, at, prev) {
      const far = beyond(c, at);
      if (far >= 0) return far / PIERCE_SPEED;
      // A ricochet: it glances off with a spark and flies on.
      fx.sparks(prev, hot(c.color), 3, 5, IRON);
      return 0.06;
    },
    proc(fx, c, at, prev) {
      fx.streak(prev, at, hot(c.color, 0.8), 0.1, 0.12);
      fx.sparks(at, hot(c.color), 3, 5, IRON);
      fx.sparks(grounded(at, p), road, 1, 2, DUST);
    },
    spell: {
      ...baseSpell(),
      kick: 2,
      shot: TRACER,
      scale: 1,
      charge(fx, c, k) {
        // A reticle locks onto the target and tightens; a glint grows at the muzzle.
        if (c.shape !== 'buff') {
          fx.spriteNow(c.aim, SHAPE.reticle, soft(c.color, 0.7 + 0.6 * k), 3.2 - 1.8 * k, k * 2.4, 0.35 + 0.65 * k);
        }
        fx.spriteNow(c.hands, SHAPE.flare, hot(c.color, 0.6 + k), 0.3 + k * (c.big ? 1.6 : 0.9), 0, 1);
      },
      release(fx, c) {
        fire(fx, c.hands, c.aim, c.color, 1.6);
      },
      hit(fx, c, at) {
        fx.sparks(at, hot(c.color), 4, 6, IRON, c.dir);
        fx.sparks(grounded(at, p), road, 2, 2.4, DUST);
      },
    },
    spells: {
      'juno.piercing-round': {
        shot: RAIL,
        sweepTime: 0.12,
        kick: 3,
        release(fx, c) {
          // One round through the whole line, and the smoke it leaves hangs a moment.
          fire(fx, c.hands, c.aim, c.color, 2);
          q.copy(c.feet).addScaledVector(c.dir, c.reach).setY(c.hands.y * 0.6);
          fx.streak(c.hands, q, smoke, 0.4, 0.7);
          fx.streak(c.hands, q, hot(c.color, 0.6), 0.08, 0.25);
        },
      },
      'juno.suppressing-fire': {
        shot: VOLLEY,
        linger: 0.1,
        kick: 1.4,
        travel(fx, c, dt) {
          // A burst into the area: tracers raking the ground, dust kicked up, casings pouring out.
          if (c.since > 0.42) return;
          for (let n = emit(26, dt); n > 0; n--) {
            const a = Math.random() * Math.PI * 2;
            const r = Math.sqrt(Math.random()) * c.reach;
            q.set(c.aim.x + Math.cos(a) * r, 0.1, c.aim.z + Math.sin(a) * r);
            tools.shoot(VOLLEY, c.hands, q, c.color);
          }
          if (emit(14, dt) > 0) fire(fx, c.hands, c.aim, c.color, 0.9);
        },
        land(fx, c, at) {
          fx.ring(grounded(at, p), soft(c.color), c.reach, 0.4);
          fx.sparks(p, road, 8, 4, DUST);
        },
      },
      'juno.bullet-storm': {
        linger: 6,
        release(fx, c) {
          // She spins up: casings fountain, glints whirl round her waist.
          fx.sprite(c.hands, SHAPE.flare, hot(c.color, 1.3), 2.2, FLASH);
          fx.ring(c.feet, hot(c.color), 1.8, 0.4);
          fx.chunks(c.hands, brass, 10, 5, CASING);
        },
        travel(fx, c, dt) {
          if (c.since > c.seconds) return;
          const fade = Math.min(1, (c.seconds - c.since) * 2);
          for (let i = 0; i < 3; i++) {
            const a = c.since * 7 + (i * Math.PI * 2) / 3;
            p.set(c.feet.x + Math.cos(a) * 0.75, c.feet.y + 0.9, c.feet.z + Math.sin(a) * 0.75);
            fx.spriteNow(p, SHAPE.star, hot(c.color, 0.9), 0.3, a, 0.8 * fade);
          }
          fx.markNow(c.feet, DECAL.stardust, hot(c.color, 0.45 * fade), 1, c.since * 2, 1, true);
          if (emit(3, dt) > 0) fx.chunks(c.hands, brass, 1, 4, CASING);
        },
      },
      'juno.rift-rail': {
        shot: BIG_RAIL,
        kick: 7,
        charge(fx, c, k) {
          // A long lock: the reticle closes, rings of charge stack at the muzzle.
          fx.spriteNow(c.aim, SHAPE.reticle, soft(c.color, 0.8 + 0.6 * k), 3.6 - 2.2 * k, -k * 3, 0.4 + 0.6 * k);
          fx.spriteNow(c.aim, SHAPE.reticle, soft(c.color, 0.5), 1.2 + 2 * (1 - k), k * 2, 0.3 * k);
          for (let i = 0; i < 3; i++) {
            p.copy(c.hands).addScaledVector(c.dir, 0.3 + i * 0.35);
            fx.spriteNow(p, SHAPE.orb, hot(c.color, 0.4 + 0.5 * k), (0.3 + 0.25 * i) * k, 0, k);
          }
          fx.spriteNow(c.hands, SHAPE.flare, hot(c.color, 0.8 + k), 0.4 + 2.2 * k, 0, 1);
        },
        land(fx, c, at) {
          // The rail beam hangs along its path through and past the target, rings along it.
          fire(fx, c.hands, at, c.color, 2.6);
          q.copy(at).addScaledVector(c.dir, 6);
          fx.streak(c.hands, q, soft(c.color, 1.2), 0.9, 0.42);
          fx.streak(c.hands, q, hot(c.color, 1.2), 0.3, 0.36);
          for (let i = 1; i <= 4; i++) {
            p.lerpVectors(c.hands, at, i / 5);
            fx.sprite(p, SHAPE.reticle, soft(c.color, 1), 0.7, HOLD, undefined, 0, i * 0.03);
          }
          fx.sprite(at, SHAPE.flare, hot(c.color, 1.5), 3.4, FLASH);
          fx.sparks(at, hot(c.color, 1.2), 16, 10, IRON, c.dir);
          fx.scar(grounded(at, p), DECAL.scorch, dark(c.color, 0.2), 1, 1.8);
        },
      },
    },
  };
}
