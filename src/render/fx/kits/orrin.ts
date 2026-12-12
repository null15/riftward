import { Color, Vector3 } from 'three';
import type { Effects } from '../../effects';
import { DECAL, SHAPE } from '../../fxTextures';
import type { ShotStyle } from '../../projectiles';
import { baseSpell, dark, emit, FLASH, grounded, type HeroKit, hot, type KitTools, RUNE, soft, STATIC } from '../kit';

/**
 * Orrin, the storm scribe: lightning that jumps from enemy to enemy, best against packs. His look is
 * forked violet lightning: chain hits leap one after another, storm glyphs circle him as he charges, and
 * his storm calls bolts down from the sky that scorch the road and spit sparks.
 */
const BALL: ShotStyle = { kind: 'spark', speed: 34, size: 1.05, arc: 0.3, trail: 1.9 };
const BIG_BALL: ShotStyle = { kind: 'spark', speed: 26, size: 2.1, arc: 0, trail: 2.6 };
const scorch = new Color('#1a1426');
/** A chain leaps one enemy every this many seconds. */
const JUMP = 0.055;

export function orrinKit(_fx: Effects, _tools: KitTools): HeroKit {
  const p = new Vector3();
  const q = new Vector3();
  const sky = new Vector3();

  /** A bolt from the sky onto `at`: forked, scorching the ground, spitting sparks. */
  function skyBolt(fx: Effects, at: Vector3, color: Color, width: number): void {
    sky.set(at.x + (Math.random() - 0.5) * 2, at.y + 11, at.z - 1.5 + (Math.random() - 0.5) * 2);
    fx.bolt(sky, at, hot(color, 1.1), width, 0.22, 0, 2);
    grounded(at, q);
    fx.scar(q, DECAL.scorch, scorch, 0.8, 1.6);
    fx.mark(q, DECAL.crack, hot(color, 0.7), 0.7, 0.35);
    fx.sparks(q, hot(color, 1.2), 6, 6, STATIC);
    fx.glow(q, hot(color), 1.8, 0.16, 4);
  }

  return {
    shot: BALL,
    kick: 0,
    procKick: 1.2,
    launch(fx, c) {
      fx.sparks(c.from, hot(c.color), 2, 4, STATIC);
    },
    strike(fx, c) {
      fx.glow(c.to, hot(c.color), c.crit ? 1.5 : 1, 0.12, 2);
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * Math.PI * 2;
        p.set(c.to.x + Math.cos(a) * 0.8, c.to.y + (Math.random() - 0.3) * 0.8, c.to.z + Math.sin(a) * 0.8);
        fx.bolt(c.to, p, c.color, 0.14, 0.1, 0, 0);
      }
      fx.sparks(c.to, hot(c.color), c.crit ? 8 : 4, 5, STATIC);
    },
    procStart: (_fx, _c, _at, _prev, index) => 0.03 + index * JUMP,
    proc(fx, c, at, prev) {
      // The chain leaps: a forked bolt from the last enemy to this one, a crackle where it lands.
      fx.bolt(prev, at, c.color, 0.36, 0.16, 0, 1);
      fx.sparks(at, hot(c.color), 3, 4, STATIC);
    },
    spell: {
      ...baseSpell(),
      kick: 2,
      charge(fx, c, k, dt) {
        // Arcs crackle round him and storm glyphs circle his chest, climbing as the charge builds.
        for (let n = emit(c.big ? 30 : 20, dt); n > 0; n--) {
          const a = Math.random() * Math.PI * 2;
          p.set(c.hands.x + Math.cos(a) * 0.9, c.hands.y + (Math.random() - 0.5) * 1.4, c.hands.z + Math.sin(a) * 0.9);
          q.copy(p).set(p.x + (Math.random() - 0.5) * 0.9, p.y + (Math.random() - 0.5) * 0.9, p.z + (Math.random() - 0.5) * 0.9);
          fx.bolt(p, q, c.color, 0.12, 0.07, 0, 0);
        }
        const glyphs = c.big ? 4 : 3;
        for (let i = 0; i < glyphs; i++) {
          const a = c.age * 3.2 + (i * Math.PI * 2) / glyphs;
          p.set(c.feet.x + Math.cos(a) * 1.15, c.feet.y + 0.6 + k * 1.4, c.feet.z + Math.sin(a) * 1.15);
          fx.spriteNow(p, SHAPE.glyph, hot(c.color, 0.6 + 0.5 * k), 0.45, 0, 0.5 + 0.5 * k);
        }
        if (c.big && k > 0.4 && emit(8, dt) > 0) {
          sky.copy(c.hands).setY(c.hands.y + 10);
          fx.bolt(sky, c.hands, hot(c.color), 0.3, 0.1, 0, 1);
        }
      },
      release(fx, c) {
        fx.sprite(c.hands, SHAPE.flare, hot(c.color, 1.3), 1.8, FLASH);
        fx.sparks(c.hands, hot(c.color), 6, 6, STATIC);
      },
      hit(fx, c, at) {
        fx.sparks(at, hot(c.color), 3, 4, STATIC);
        fx.spark(at, c.color, 1.1);
      },
    },
    spells: {
      'orrin.thunderclap': {
        kick: 3,
        release(fx, c) {
          // A clap of light on him, the ground scorched, arcs flung out to the edge of its reach.
          fx.sprite(c.hands, SHAPE.flare, hot(c.color, 1.5), 3.2, FLASH);
          fx.glow(c.hands, hot(c.color), 3, 0.22, 6);
          fx.ring(c.feet, hot(c.color), c.reach, 0.45);
          fx.ring(c.feet, soft(c.color), c.reach * 0.6, 0.35);
          fx.scar(c.feet, DECAL.scorch, scorch, c.reach * 0.55, 2.2);
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + Math.random() * 0.5;
            p.set(c.feet.x + Math.cos(a) * c.reach, 0.15, c.feet.z + Math.sin(a) * c.reach);
            fx.bolt(c.hands, p, c.color, 0.26, 0.18, 0, 0);
          }
        },
        hit(fx, c, at) {
          fx.bolt(c.hands, at, hot(c.color, 0.9), 0.3, 0.16, 0, 1);
          fx.sparks(at, hot(c.color), 4, 5, STATIC);
        },
      },
      'orrin.ball-lightning': {
        shot: BIG_BALL,
        sweepTime: 0.44,
        travel(fx, c, dt) {
          // The ball rolls the line throwing arcs into the road.
          if (c.since > 0.44) return;
          p.copy(c.feet).addScaledVector(c.dir, c.reach * Math.min(1, c.since / 0.44)).setY(c.hands.y * 0.6);
          for (let n = emit(26, dt); n > 0; n--) {
            const a = Math.random() * Math.PI * 2;
            q.set(p.x + Math.cos(a) * 1.4, 0.1, p.z + Math.sin(a) * 1.4);
            fx.bolt(p, q, c.color, 0.18, 0.1, 0, 0);
            fx.sparks(q, hot(c.color), 2, 3, STATIC);
          }
        },
        hit(fx, c, at) {
          p.copy(at).setY(at.y + 0.6);
          fx.bolt(p, at, hot(c.color), 0.32, 0.14, 0, 1);
          fx.sparks(at, hot(c.color), 4, 5, STATIC);
        },
      },
      'orrin.tempest': {
        kick: 3,
        release(fx, c) {
          // He calls the storm: a bolt from his hands to the sky, a flash, a ring.
          sky.copy(c.hands).setY(c.hands.y + 14);
          fx.bolt(c.hands, sky, hot(c.color, 1.2), 0.6, 0.35, 0, 2);
          fx.column(c.feet, soft(c.color), 12, 1.6, 0.5);
          fx.sprite(c.hands, SHAPE.flare, hot(c.color, 1.5), 3, FLASH);
          fx.ring(c.feet, hot(c.color), 3, 0.5);
        },
        hit(fx, c, at) {
          skyBolt(fx, at, c.color, 0.55);
        },
      },
      'orrin.stormcallers-mark': {
        shot: BIG_BALL,
        kick: 4,
        land(fx, c, at) {
          // A great bolt onto the strongest, and storm glyphs rising round it.
          skyBolt(fx, at, c.color, 0.9);
          skyBolt(fx, at, c.color, 0.4);
          fx.sparks(at, hot(c.color), 10, 7, STATIC);
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            p.set(at.x + Math.cos(a) * 1.1, at.y - 0.3, at.z + Math.sin(a) * 1.1);
            q.set(0, 1.6, 0);
            fx.sprite(p, SHAPE.glyph, hot(c.color, 0.9), 0.5, RUNE, q);
          }
          fx.scar(grounded(at, p), DECAL.scorch, dark(c.color, 0.15), 1.2, 2);
        },
        hit(fx, c, at) {
          fx.spark(at, c.color, 1.3);
        },
      },
    },
  };
}
