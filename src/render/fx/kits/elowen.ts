import { Color, Vector3 } from 'three';
import type { Effects, SpriteStyle } from '../../effects';
import { DECAL, SHAPE } from '../../fxTextures';
import type { ShotStyle } from '../../projectiles';
import { baseSpell, DUST, emit, FLASH, flatDir, grounded, type HeroKit, HOLD, hot, type KitTools, LEAF, PETAL, soft, STARDUST } from '../kit';

/**
 * Elowen, the wildwood ranger: long arrows, every third splitting on to two more enemies, and marks that
 * make enemies take more. Her look is the hunt: a real arrow in a lob that sticks where it lands, leaves
 * shaken loose, split arrows flying on from the target, a bowstring glint as she draws, arrows rising and
 * raining into an area, thorns binding a target and a moon over her when she hunts.
 */
const ARROW: ShotStyle = { kind: 'arrow', speed: 46, size: 0.85, arc: 0.45, trail: 2.4 };
const BIG_ARROW: ShotStyle = { kind: 'arrow', speed: 44, size: 1.4, arc: 0.3, trail: 3.6 };
const HEART_ARROW: ShotStyle = { kind: 'arrow', speed: 50, size: 1.9, arc: 0.15, trail: 5 };
const FALLING_ARROW: ShotStyle = { kind: 'arrow', speed: 40, size: 1, arc: 0, trail: 2, fall: true, flight: 0.34 };
/** An arrow stuck in the ground or a body: painted, turned along its flight, fading. */
const STUCK: SpriteStyle = { life: 0.8, grow: 0, spin: 0, gravity: 0, drag: 30, paint: true, fadeIn: 0, align: true, aspect: 0.36 };
/** An arrow in flight drawn as a sprite (a split, a fan): turned along its velocity. */
const FLYING: SpriteStyle = { life: 0.2, grow: 0, spin: 0, gravity: 0, drag: 0, paint: true, fadeIn: 0, align: true, aspect: 0.36 };
/** Verdant Volley's arrows fanning out to the edge of its reach, low and fast. */
const FAN_ARROW: ShotStyle = { kind: 'arrow', speed: 22, size: 1.4, arc: 0.12, trail: 3 };
/** The bowstring's snap. */
const TWANG: SpriteStyle = { life: 0.08, grow: 3, spin: 0, gravity: 0, drag: 0, paint: false, fadeIn: 0, align: false, aspect: 0.25 };
const leaf = new Color('#5d8f3a');
const moon = new Color('#e8eeff');
const thorn = new Color('#1c2a12');
/** Split arrows fly at this speed, in world units per second. */
const SPLIT_SPEED = 34;

export function elowenKit(fx0: Effects, tools: KitTools): HeroKit {
  const p = new Vector3();
  const q = new Vector3();
  const dir = new Vector3();
  const vel = new Vector3();
  const tint = new Color();

  /** An arrow left standing where it hit, pointing the way it flew. */
  function stick(fx: Effects, at: Vector3, along: Vector3, color: Color, size: number): void {
    vel.copy(along).multiplyScalar(0.3);
    fx.sprite(at, SHAPE.arrow, tint.copy(color).multiplyScalar(0.8), size, STUCK, vel);
  }
  const rainImpact = (at: Vector3, from: Vector3, color: Color): void => {
    dir.subVectors(at, from).normalize();
    grounded(at, q);
    q.y += 0.25;
    stick(fx0, q, dir, color, 1.2);
    fx0.glow(q, hot(color, 0.8), 0.7, 0.14, 2);
    fx0.sparks(q, leaf, 1, 2, DUST);
  };
  const RAIN_ARROW: ShotStyle = { ...FALLING_ARROW, size: 1.1, trail: 2.6, impact: rainImpact };

  return {
    shot: ARROW,
    kick: 0.6,
    procKick: 0.6,
    launch(fx, c) {
      flatDir(c.from, c.to, dir);
      fx.sprite(c.from, SHAPE.flare, hot(c.color, 1.1), 0.7, TWANG, undefined, Math.PI / 2);
    },
    strike(fx, c) {
      dir.subVectors(c.to, c.from).normalize();
      stick(fx, c.to, dir, c.color, c.crit ? 1.3 : 1);
      fx.glow(c.to, hot(c.color), c.crit ? 1.5 : 1, 0.1, 2);
      fx.chunks(c.to, leaf, c.crit ? 5 : 3, 3, LEAF);
      fx.sprite(c.to, SHAPE.flare, hot(c.color, 1.3), c.crit ? 2.2 : 1.1, FLASH, undefined, Math.random() * Math.PI);
    },
    procStart(fx, c, at, prev) {
      // The arrow splits: a new arrow flies on from the last enemy to this one.
      const time = Math.max(0.05, prev.distanceTo(at) / SPLIT_SPEED);
      vel.subVectors(at, prev).divideScalar(time);
      fx.sprite(prev, SHAPE.arrow, c.color, 0.95, FLYING, vel);
      return time;
    },
    proc(fx, c, at, prev) {
      dir.subVectors(at, prev).normalize();
      stick(fx, at, dir, c.color, 0.9);
      fx.chunks(at, leaf, 1, 3, LEAF);
    },
    spell: {
      ...baseSpell(),
      shot: BIG_ARROW,
      kick: 2,
      charge(fx, c, k, dt) {
        // A glint runs up the bowstring; leaves drift in to her; an ultimate raises a moon.
        fx.spriteNow(c.hands, SHAPE.flare, hot(c.color, 0.6 + k), 0.4 + k * 1.2, Math.PI / 2, 1, false, 0.4);
        for (let n = emit(16, dt); n > 0; n--) {
          const a = Math.random() * Math.PI * 2;
          const r = 1.4 + Math.random() * 0.6;
          p.set(c.hands.x + Math.cos(a) * r, c.hands.y + (Math.random() - 0.3), c.hands.z + Math.sin(a) * r);
          vel.set(-Math.cos(a) * r * 2.4, -0.2, -Math.sin(a) * r * 2.4);
          fx.sprite(p, SHAPE.petal, tint.copy(leaf).lerp(c.color, 0.5), 0.26, PETAL, vel, a);
        }
        if (c.big) {
          p.copy(c.feet).setY(c.hands.y + 1.6 + 0.4 * k);
          fx.spriteNow(p, SHAPE.moon, tint.copy(moon).multiplyScalar(0.6 + 0.8 * k), 0.5 + 1.4 * k, 0, k);
        }
      },
      release(fx, c) {
        fx.sprite(c.hands, SHAPE.flare, hot(c.color, 1.3), 1.8, TWANG, undefined, Math.PI / 2);
        fx.chunks(c.hands, leaf, 4, 3, LEAF);
      },
      land(fx, c, at) {
        dir.subVectors(at, c.hands).normalize();
        stick(fx, at, dir, c.color, 1.4);
        fx.sprite(at, SHAPE.flare, hot(c.color, 1.3), 2.4, FLASH);
        fx.chunks(at, leaf, 6, 4, LEAF);
      },
      hit(fx, c, at) {
        fx.glow(at, hot(c.color), 1, 0.14, 2);
        fx.chunks(at, leaf, 2, 3, LEAF);
      },
    },
    spells: {
      'elowen.rain-of-arrows': {
        via: 'drop',
        shot: FALLING_ARROW,
        kick: 1,
        release(fx, c) {
          // A volley loosed high into the air...
          fx.sprite(c.hands, SHAPE.flare, hot(c.color, 1.2), 1.6, TWANG, undefined, Math.PI / 2);
          const n = fx.lite ? 4 : 8;
          for (let i = 0; i < n; i++) {
            vel.set(c.dir.x * 6 + (Math.random() - 0.5) * 3, 22, c.dir.z * 6 + (Math.random() - 0.5) * 3);
            fx.sprite(c.hands, SHAPE.arrow, c.color, 0.9, FLYING, vel, 0, i * 0.02);
          }
        },
        travel(_fx, c, dt) {
          // ...rains down all over the area.
          if (c.since > 0.5 || c.since < 0.06) return;
          for (let n = emit(_fx.lite ? 16 : 32, dt); n > 0; n--) {
            const a = Math.random() * Math.PI * 2;
            const d = Math.sqrt(Math.random()) * c.reach;
            q.set(c.aim.x + Math.cos(a) * d, 0.1, c.aim.z + Math.sin(a) * d);
            p.set(q.x + 0.8 + (Math.random() - 0.5), 11, q.z - 4 + (Math.random() - 0.5));
            tools.shoot(RAIN_ARROW, p, q, c.color);
          }
        },
        land(fx, c, at) {
          grounded(at, q);
          fx.ring(q, soft(c.color), c.reach, 0.4);
          fx.sparks(q, leaf, 6, 3, DUST);
        },
      },
      'elowen.binding-shot': {
        kick: 2,
        land(fx, c, at) {
          // Thorns burst from the ground and bind it: a ring of thorns for as long as the stun.
          dir.subVectors(at, c.hands).normalize();
          stick(fx, at, dir, c.color, 1.4);
          grounded(at, q);
          const hold = Math.max(0.8, c.seconds);
          fx.scar(q, DECAL.thorns, thorn, 1.1, hold + 0.6);
          fx.mark(q, DECAL.thorns, hot(c.color, 0.9), 1.1, hold, 0, 1, 0.6);
          fx.chunks(q, leaf, 8, 4, LEAF);
        },
      },
      'elowen.verdant-volley': {
        kick: 2,
        release(fx, c) {
          // Arrows fan out all round her to the edge of the volley.
          fx.sprite(c.hands, SHAPE.flare, hot(c.color, 1.4), 2.4, FLASH);
          fx.ring(c.feet, soft(c.color, 0.8), c.reach, 0.5);
          const n = fx.lite ? 10 : 18;
          p.copy(c.feet).setY(c.hands.y * 0.8);
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2 + Math.random() * 0.2;
            q.set(c.feet.x + Math.cos(a) * c.reach, 0.3, c.feet.z + Math.sin(a) * c.reach);
            tools.shoot(FAN_ARROW, p, q, c.color);
          }
          fx.chunks(c.feet, leaf, 12, 5, LEAF);
        },
        hit(fx, c, at) {
          dir.subVectors(at, c.feet).setY(0).normalize();
          stick(fx, at, dir, c.color, 1);
          fx.chunks(at, leaf, 2, 3, LEAF);
        },
      },
      'elowen.moonlit-hunt': {
        linger: 7,
        release(fx, c) {
          p.copy(c.feet).setY(c.hands.y + 1);
          vel.set(0, 2.5, 0);
          fx.sprite(p, SHAPE.moon, tint.copy(moon).multiplyScalar(1.4), 1.6, HOLD, vel);
          fx.ring(c.feet, tint.copy(moon).multiplyScalar(1.2), 1.8, 0.5);
          fx.rise(c.feet, moon);
        },
        travel(fx, c, dt) {
          // A moon hangs over her while the hunt lasts, shedding silver motes.
          if (c.since > c.seconds) return;
          const fade = Math.min(1, (c.seconds - c.since) * 2) * Math.min(1, c.since * 4);
          p.copy(c.feet).setY(c.hands.y + 1.8);
          fx.spriteNow(p, SHAPE.moon, tint.copy(moon).multiplyScalar(1.1 * fade), 1.3, 0.3, fade);
          if (emit(5, dt) > 0) fx.sparks(p, tint.copy(moon).multiplyScalar(1.3), 1, 1.5, STARDUST);
        },
      },
      'elowen.heartseeker': {
        shot: HEART_ARROW,
        kick: 6,
        land(fx, c, at) {
          // A heavy arrow drives through: a flare, a burst of green light and leaves, the reticle of her mark.
          dir.subVectors(at, c.hands).normalize();
          stick(fx, at, dir, c.color, 2);
          fx.sprite(at, SHAPE.flare, hot(c.color, 1.6), 3.4, FLASH);
          fx.sparks(at, hot(c.color, 1.2), 14, 9, STARDUST, dir);
          fx.sprite(at, SHAPE.reticle, soft(c.color, 1.2), 2.4, HOLD);
          fx.chunks(at, leaf, 8, 5, LEAF);
        },
      },
    },
  };
}
