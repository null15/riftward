import { Color, Vector3 } from 'three';
import type { Effects, SpriteStyle } from '../../effects';
import { DECAL, SHAPE } from '../../fxTextures';
import { CELL, HERO_HEIGHT } from '../../layout';
import type { ShotStyle } from '../../projectiles';
import { baseSpell, EMBERS, emit, FLAME, FLASH, grounded, type HeroKit, hot, type KitTools, soft } from '../kit';

/**
 * Aurel, the sunforged templar: a thrown sun-hammer that sets enemies alight, and every fourth blow
 * bursts and stuns. Her look is the sun: the hammer lands in a flare that leaves a scorch mark, embers
 * lifting off and falling, a sun rising over her head as she charges, pillars of light from the sky, and
 * ground that keeps burning with flames round its edge.
 */
const HAMMER: ShotStyle = { kind: 'hammer', speed: 26, size: 0.9, arc: 0.7, trail: 1.3 };
const FALLING_HAMMER: ShotStyle = { kind: 'hammer', speed: 40, size: 1.6, arc: 0, trail: 3, fall: true, flight: 0.3 };
/** The sun that climbs over her for Dawnbreak. */
const RISING_SUN: SpriteStyle = { life: 0.7, grow: 3, spin: 1.2, gravity: 0, drag: 1.4, paint: false, fadeIn: 0.05, align: false, aspect: 1 };
const scorch = new Color('#22160c');
const flame = new Color('#ffb347');

export function aurelKit(_fx: Effects, _tools: KitTools): HeroKit {
  const p = new Vector3();
  const q = new Vector3();
  const vel = new Vector3();
  const tint = new Color();

  /** A flame tongue licking up at `at`. */
  function lick(fx: Effects, at: Vector3, color: Color, size: number): void {
    vel.set((Math.random() - 0.5) * 0.6, 1.8 + Math.random(), (Math.random() - 0.5) * 0.6);
    fx.sprite(at, SHAPE.flame, tint.copy(flame).lerp(color, 0.4).multiplyScalar(1.6), size, FLAME, vel);
  }
  /** Sunfire landing on the road: a flare, a scorch and a sunburst cooling out of it, embers. */
  function sunfire(fx: Effects, at: Vector3, color: Color, radius: number, embers: number): void {
    grounded(at, q);
    fx.sprite(at, SHAPE.sun, hot(color, 1.3), radius * 1.2, FLASH);
    fx.scar(q, DECAL.scorch, scorch, radius * 0.55, 2.4);
    fx.mark(q, DECAL.sunburst, hot(color, 0.9), radius * 0.75, 0.6);
    fx.sparks(at, tint.copy(flame).multiplyScalar(1.8), embers, 5, EMBERS);
  }

  return {
    shot: HAMMER,
    kick: 1.6,
    procKick: 3,
    launch() {},
    strike(fx, c) {
      sunfire(fx, c.to, c.color, c.crit ? 1.6 : 1.1, c.crit ? 8 : 4);
      fx.glow(c.to, hot(c.color), c.crit ? 1.6 : 1.1, 0.14, 2);
    },
    procStart: () => 0.03,
    proc(fx, c, at, _prev, index) {
      // Every fourth blow (and a kill under Pyre) bursts: a sunburst wide as the burst, flames on each.
      if (index === 0) {
        grounded(c.to, q);
        fx.mark(q, DECAL.sunburst, hot(c.color, 1.1), 1.3 * CELL * 0.8, 0.7);
        fx.ring(q, hot(c.color), 1.3 * CELL, 0.4);
        fx.sparks(c.to, tint.copy(flame).multiplyScalar(1.8), 10, 6, EMBERS);
      }
      lick(fx, at, c.color, 0.6);
    },
    spell: {
      ...baseSpell(),
      kick: 2.5,
      charge(fx, c, k, dt) {
        // A sun rises over her head and embers lift from her feet.
        p.copy(c.feet).setY(c.hands.y + 1.2 + 0.5 * k);
        fx.spriteNow(p, SHAPE.sun, soft(c.color, 0.6 + 0.6 * k), 0.4 + k * (c.big ? 2 : 1.3), c.age * 1.5, 1);
        for (let n = emit(c.big ? 26 : 16, dt); n > 0; n--) {
          const a = Math.random() * Math.PI * 2;
          q.set(c.feet.x + Math.cos(a) * 0.7, c.feet.y + 0.1, c.feet.z + Math.sin(a) * 0.7);
          fx.sparks(q, tint.copy(flame).multiplyScalar(1.6), 1, 3, EMBERS);
        }
      },
      release(fx, c) {
        fx.sprite(c.hands, SHAPE.flare, hot(c.color, 1.4), 2.2, FLASH);
        fx.ring(c.feet, hot(c.color), 1.8, 0.35);
      },
      land(fx, c, at) {
        sunfire(fx, at, c.color, 2, 10);
      },
      hit(fx, c, at) {
        lick(fx, at, c.color, 0.7);
        fx.spark(at, c.color, 1.1);
      },
    },
    spells: {
      'aurel.sunstrike': {
        via: 'drop',
        shot: FALLING_HAMMER,
        kick: 3.5,
        land(fx, c, at) {
          // The hammer falls in a pillar of sunlight.
          grounded(at, p);
          fx.column(p, hot(c.color, 1.2), 11, 1.5, 0.45);
          fx.column(p, soft(c.color), 11, 3, 0.35);
          sunfire(fx, at, c.color, 2.4, 14);
        },
      },
      'aurel.consecrate': {
        linger: 4,
        release(fx, c) {
          fx.sprite(c.hands, SHAPE.flare, hot(c.color, 1.4), 2.4, FLASH);
          fx.ring(c.feet, hot(c.color), c.reach, 0.5);
          fx.scar(c.feet, DECAL.scorch, scorch, c.reach * 0.8, Math.max(2, c.seconds + 1));
        },
        travel(fx, c, dt) {
          // The ground burns while the curse lasts: a sunburst glowing on it, flames round its edge.
          if (c.since > c.seconds) return;
          const fade = Math.min(1, (c.seconds - c.since) * 1.5) * Math.min(1, c.since * 6);
          fx.markNow(c.feet, DECAL.sunburst, soft(c.color, 0.34 * fade), c.reach * 0.95, c.since * 0.3, 1, true);
          for (let n = emit(fx.lite ? 8 : 16, dt); n > 0; n--) {
            const a = Math.random() * Math.PI * 2;
            p.set(c.feet.x + Math.cos(a) * c.reach * 0.9, 0.2, c.feet.z + Math.sin(a) * c.reach * 0.9);
            lick(fx, p, c.color, 0.5 + Math.random() * 0.3);
          }
        },
        hit(fx, c, at) {
          lick(fx, at, c.color, 0.8);
        },
      },
      'aurel.dawnbreak': {
        kick: 3,
        release(fx, c) {
          // A sun climbs out of her into the sky.
          p.copy(c.feet).setY(c.hands.y + 1.5);
          vel.set(0, 7, -1.5);
          fx.sprite(p, SHAPE.sun, soft(c.color, 1.3), 2.4, RISING_SUN, vel);
          fx.sprite(c.hands, SHAPE.flare, hot(c.color, 1.6), 3.4, FLASH);
          fx.column(c.feet, soft(c.color), 12, 2, 0.6);
          fx.ring(c.feet, hot(c.color), 3, 0.5);
        },
        hit(fx, c, at) {
          // Then a beam of it falls on each enemy.
          grounded(at, p);
          fx.column(p, hot(c.color, 1.1), 12, 1.1, 0.3);
          sunfire(fx, at, c.color, 1.6, 6);
        },
      },
      'aurel.solar-avatar': {
        linger: 8,
        release(fx, c) {
          fx.sprite(c.hands, SHAPE.flare, hot(c.color, 1.5), 3, FLASH);
          fx.ring(c.feet, hot(c.color), 2, 0.45);
          fx.rise(c.feet, c.color);
        },
        travel(fx, c, dt) {
          // While the avatar lasts a small sun burns over her head and a sunburst turns under her feet.
          // The sun stays close to her head: higher up, the RTS camera puts it over the enemies.
          if (c.since > c.seconds) return;
          const fade = Math.min(1, (c.seconds - c.since) * 2) * Math.min(1, c.since * 5);
          p.copy(c.feet).setY(HERO_HEIGHT + 0.6);
          fx.spriteNow(p, SHAPE.sun, soft(c.color, 0.6 * fade), 0.8, c.since * 0.8, fade);
          fx.markNow(c.feet, DECAL.sunburst, soft(c.color, 0.3 * fade), 1.7, -c.since * 0.5, 1, true);
          if (emit(6, dt) > 0) fx.sparks(c.feet, tint.copy(flame).multiplyScalar(1.6), 1, 3, EMBERS);
        },
      },
    },
  };
}
