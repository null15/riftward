import { Color, Vector3 } from 'three';
import type { Effects } from '../../effects';
import { DECAL, SHAPE } from '../../fxTextures';
import { CELL } from '../../layout';
import type { ShotStyle } from '../../projectiles';
import { baseSpell, BOULDER, type CastCtx, CRACK, DUST, emit, FLASH, flatDir, grounded, type HeroKit, hot, HOT_ROCK, IRON, type KitTools, mix, RUBBLE, soft, yawOf } from '../kit';

/**
 * Brann, the bulwark knight: few blows, each heavy, and stuns. His look is iron and stone: a sword wave
 * that lands as a heavy cut throwing iron sparks, a thrown shield that clangs, the road cracking and
 * rubble flying when he pounds it, and enemies jolted off their feet.
 */
const SWORD_WAVE: ShotStyle = { kind: 'cleave', speed: 34, size: 1.5, arc: 0, trail: 1.1 };
const SHIELD: ShotStyle = { kind: 'shield', speed: 26, size: 1.3, arc: 0.6, trail: 1.4 };
const iron = new Color('#ffd9a8');
/** Earthsplitter's fissure runs its length in this long, in four segments. */
const SPLIT_TIME = 0.34;
const SEGMENTS = 4;
const stone = new Color('#8f8a84');

export function brannKit(_fx: Effects, _tools: KitTools): HeroKit {
  const p = new Vector3();
  const q = new Vector3();
  const dir = new Vector3();
  const aim = new Vector3();

  /** Segment i of the fissure along a line spell: a dark split and the glow cooling out of it. */
  function fissure(fx: Effects, c: CastCtx, i: number): void {
    const length = c.reach / SEGMENTS;
    p.copy(c.feet).addScaledVector(c.dir, length * (i + 0.5)).setY(0.07);
    const width = Math.max(1.4, c.width * 1.2);
    fx.scar(p, DECAL.fissure, CRACK, width * 0.5, 3.2, yawOf(c.dir), (length * 1.2) / width);
    fx.mark(p, DECAL.fissure, hot(c.color, 1.1), width * 0.5, 0.9, yawOf(c.dir), (length * 1.2) / width);
  }

  /** Iron sparks thrown off a blow along `dir`, tipped up. */
  function clang(fx: Effects, at: Vector3, color: Color, count: number, speed: number, along: Vector3): void {
    aim.copy(along).setY(0.7).normalize();
    fx.sparks(at, mix(iron, color, 0.25).multiplyScalar(2.2), count, speed, IRON, aim);
  }

  return {
    shot: SWORD_WAVE,
    kick: 2.6,
    procKick: 2.2,
    launch() {},
    strike(fx, c) {
      // A heavy cut that rings: the smash, an iron flare, a spray of sparks along the blow, dust off the road.
      fx.strike('smash', c.from, c.to, c.color, c.crit);
      fx.sprite(c.to, SHAPE.flare, mix(iron, c.color, 0.3).multiplyScalar(2), c.crit ? 2.6 : 1.7, FLASH, undefined, Math.random() * Math.PI);
      flatDir(c.from, c.to, dir);
      clang(fx, c.to, c.color, c.crit ? 16 : 9, c.crit ? 10 : 8, dir);
      fx.sparks(grounded(c.to), stone, 3, 2.5, DUST);
    },
    procStart: () => 0,
    proc(fx, c, at, _prev, index) {
      // His splash is a shock through the ground round the target: a ring, a crack, rubble.
      if (index === 0) {
        grounded(c.to, p);
        fx.ring(p, hot(c.color, 0.9), 1.1 * CELL, 0.3);
        fx.scar(p, DECAL.crack, CRACK, 1.1, 1.4);
        fx.chunks(p, stone, 3, 5, RUBBLE);
      }
      fx.sparks(grounded(at, q), stone, 2, 2, DUST);
    },
    spell: {
      ...baseSpell(),
      kick: 3,
      charge(fx, c, k, dt) {
        // His shield comes up glowing in his hands; dust is drawn in along the ground; an ultimate cracks the ground under him.
        p.copy(c.hands).addScaledVector(c.dir, 0.3);
        fx.spriteNow(p, SHAPE.shield, mix(iron, c.color, 0.35).multiplyScalar(0.8 + k), 0.6 + k * (c.big ? 1.1 : 0.7), 0, 0.5 + 0.5 * k, false, 1.1);
        for (let n = emit(26, dt); n > 0; n--) {
          const a = Math.random() * Math.PI * 2;
          const r = 1.6 + Math.random() * 0.8;
          p.set(c.feet.x + Math.cos(a) * r, 0.15, c.feet.z + Math.sin(a) * r);
          q.set(-Math.cos(a) * r * 4, 0.3, -Math.sin(a) * r * 4);
          fx.glow(p, soft(c.color, 0.5), 0.3, 0.25, -0.6, q);
        }
        if (c.big) fx.markNow(c.feet, DECAL.crack, hot(c.color, 0.6 * k), 1.2 + k, 0.4, k, true);
      },
      release(fx, c) {
        fx.sprite(c.hands, SHAPE.flare, hot(c.color, 1.2), 1.4, FLASH);
        fx.ring(c.feet, hot(c.color), c.big ? 2.2 : 1.4, 0.3);
        if (c.shape === 'nova') {
          // He pounds the ground: radial cracks, rubble out, dust rolling flat.
          fx.scar(c.feet, DECAL.crack, CRACK, c.reach * 0.75, 2.6);
          fx.mark(c.feet, DECAL.crack, hot(c.color, 0.9), c.reach * 0.75, 0.6);
          fx.ring(c.feet, hot(c.color), c.reach, 0.45);
          fx.ring(c.feet, soft(c.color), c.reach * 0.6, 0.38);
          fx.chunks(c.feet, stone, c.big ? 14 : 10, c.big ? 9 : 7, c.big ? BOULDER : RUBBLE);
          fx.sparks(c.feet, stone, 12, c.reach * 2.2, DUST);
        }
      },
      hit(fx, c, at) {
        fx.sparks(grounded(at, q), stone, 3, 3, DUST);
        fx.spark(at, c.color, 1);
      },
    },
    spells: {
      'brann.shield-slam': {
        shot: SHIELD,
        kick: 5,
        land(fx, c, at) {
          // The clang: a white-hot flare, a fan of iron sparks, a ring.
          fx.sprite(at, SHAPE.flare, hot(c.color, 1.4), 2.6, FLASH);
          clang(fx, at, c.color, 16, 9, c.dir);
          fx.ring(grounded(at, p), hot(c.color), 1.6, 0.35);
        },
        hit(fx, c, at) {
          fx.spark(at, c.color, 1.3);
        },
      },
      'brann.earthsplitter': {
        sweepTime: SPLIT_TIME,
        kick: 7,
        release(fx, c) {
          fx.sprite(c.hands, SHAPE.flare, hot(c.color, 1.3), 2, FLASH);
          fx.ring(c.feet, hot(c.color), 2, 0.3);
          fissure(fx, c, 0);
        },
        travel(fx, c, dt) {
          // The fissure tears open segment by segment as the wave runs, rock spikes erupting at its head.
          if (c.since > SPLIT_TIME + 0.05) return;
          const before = Math.min(1, Math.max(0, (c.since - dt) / SPLIT_TIME));
          const front = Math.min(1, c.since / SPLIT_TIME);
          for (let i = 1; i < SEGMENTS; i++) if (before < i / SEGMENTS && i / SEGMENTS <= front) fissure(fx, c, i);
          if (front < 1) {
            p.copy(c.feet).addScaledVector(c.dir, front * c.reach).setY(0.1);
            if (emit(50, dt) > 0) fx.chunks(p, stone, 2, 8, HOT_ROCK);
            if (emit(30, dt) > 0) fx.sparks(p, stone, 2, 4, DUST);
          }
        },
        hit(fx, c, at) {
          fx.chunks(grounded(at, q), stone, 3, 7, RUBBLE);
          fx.spark(at, c.color, 1.2);
        },
      },
      'brann.avalanche': {
        kick: 5,
        release(fx, c) {
          // Boulders roll out from him low and fast; the ground caves under his feet.
          fx.sprite(c.hands, SHAPE.flare, hot(c.color, 1.3), 2.2, FLASH);
          fx.scar(c.feet, DECAL.crater, CRACK, c.reach * 0.5, 3);
          fx.mark(c.feet, DECAL.crack, hot(c.color, 0.8), c.reach * 0.7, 0.5);
          fx.ring(c.feet, hot(c.color), c.reach, 0.5);
          fx.ring(c.feet, soft(c.color), c.reach * 0.7, 0.4);
          for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2 + Math.random() * 0.4;
            dir.set(Math.cos(a), 0.35, Math.sin(a)).normalize();
            fx.chunks(c.feet, stone, 1, 11, BOULDER, dir);
          }
          fx.sparks(c.feet, stone, 16, c.reach * 2.6, DUST);
        },
        hit(fx, c, at) {
          fx.chunks(grounded(at, q), stone, 2, 6, RUBBLE);
          fx.spark(at, c.color, 1.2);
        },
      },
    },
  };
}
