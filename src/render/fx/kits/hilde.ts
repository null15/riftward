import { Color, Vector3 } from 'three';
import type { Effects, SpriteStyle } from '../../effects';
import { DECAL, SHAPE } from '../../fxTextures';
import { CELL } from '../../layout';
import type { ShotStyle } from '../../projectiles';
import { baseSpell, BOULDER, dark, DUST, emit, FLASH, grounded, type HeroKit, hot, HOT_ROCK, type KitTools, PEBBLE, RUBBLE, soft } from '../kit';

/**
 * Hilde, the rift breaker: wide blows that hit every enemy near the target and shove them back. Her look
 * is the ground breaking: her shock runs through the road and cracks it where it lands, the pack round
 * the target hops, pebbles float up round her as she gathers a swing, and her big blows fall from above
 * into craters that throw rock and send enemies sliding back.
 */
const QUAKE: ShotStyle = { kind: 'quake', speed: 26, size: 1.15, arc: 0, trail: 1.5 };
const MAUL: ShotStyle = { kind: 'cleave', speed: 40, size: 2.4, arc: 0, trail: 3, fall: true, flight: 0.3 };
const GREAT_MAUL: ShotStyle = { kind: 'cleave', speed: 40, size: 3.4, arc: 0, trail: 4, fall: true, flight: 0.4 };
const stone = new Color('#8a8079');
/** A crescent of sound rolling out from her, turned along its flight. */
const CRY: SpriteStyle = { life: 0.42, grow: 2.5, spin: 0, gravity: 0, drag: 0.8, paint: false, fadeIn: 0, align: true, aspect: 1.2 };

export function hildeKit(_fx: Effects, _tools: KitTools): HeroKit {
  const p = new Vector3();
  const q = new Vector3();
  const vel = new Vector3();

  /** A blow landing in the road: a crater, a crack glowing out of it, rock and dust thrown. */
  function crater(fx: Effects, at: Vector3, color: Color, radius: number, big: boolean): void {
    grounded(at, p);
    fx.sprite(p, SHAPE.flare, hot(color, 1.4), big ? 4 : 3, FLASH);
    fx.scar(p, DECAL.crater, dark(color, 0.18), radius * 0.6, 3);
    fx.scar(p, DECAL.crack, dark(color, 0.14), radius * 0.95, 2.6);
    fx.mark(p, DECAL.crack, hot(color, 0.9), radius * 0.95, 0.6);
    fx.ring(p, hot(color), radius, 0.4);
    fx.ring(p, soft(color), radius * 0.6, 0.3);
    fx.chunks(p, stone, big ? 12 : 9, big ? 10 : 8, RUBBLE);
    fx.chunks(p, stone, big ? 5 : 2, big ? 8 : 6, big ? BOULDER : HOT_ROCK);
    fx.sparks(p, stone, 10, radius * 2.4, DUST);
  }

  return {
    shot: QUAKE,
    kick: 2.2,
    procKick: 3.2,
    launch() {},
    strike(fx, c) {
      grounded(c.to, p);
      fx.scar(p, DECAL.crack, dark(c.color, 0.2), c.crit ? 1.1 : 0.8, 1.3);
      fx.mark(p, DECAL.crack, hot(c.color, 0.8), c.crit ? 1.1 : 0.8, 0.3);
      fx.ring(p, hot(c.color, 0.9), c.crit ? 1.6 : 1.1, 0.28);
      fx.chunks(p, stone, c.crit ? 5 : 3, 5, RUBBLE);
      fx.glow(c.to, hot(c.color), c.crit ? 1.4 : 0.9, 0.12, 2);
    },
    procStart: () => 0.02,
    proc(fx, c, at, _prev, index) {
      // Her splash is the whole pack jolted: a wide ring at the target, dust under each.
      if (index === 0) fx.ring(grounded(c.to, p), hot(c.color, 0.8), 1.3 * CELL, 0.32);
      fx.sparks(grounded(at, q), stone, 2, 2.2, DUST);
    },
    spell: {
      ...baseSpell(),
      kick: 3,
      charge(fx, c, k, dt) {
        // Pebbles lift off the ground round her and a rift crack glows under her feet.
        for (let n = emit(c.big ? 22 : 14, dt); n > 0; n--) {
          const a = Math.random() * Math.PI * 2;
          const r = 0.9 + Math.random() * 0.9;
          p.set(c.feet.x + Math.cos(a) * r, 0.1, c.feet.z + Math.sin(a) * r);
          fx.chunks(p, stone, 1, 1.8, PEBBLE);
        }
        fx.markNow(c.feet, DECAL.crack, hot(c.color, 0.3 + 0.6 * k), 1 + 0.7 * k, c.age, 1, true);
      },
      release(fx, c) {
        fx.sprite(c.hands, SHAPE.flare, hot(c.color, 1.3), 2, FLASH);
        fx.ring(c.feet, hot(c.color), 1.6, 0.3);
        if (c.shape === 'nova') crater(fx, c.feet, c.color, c.reach, c.big);
      },
      land(fx, c, at) {
        crater(fx, at, c.color, Math.max(2, c.reach), c.big);
      },
      hit(fx, c, at) {
        fx.sparks(grounded(at, q), stone, 3, 3, DUST);
        fx.spark(at, c.color, 1.1);
      },
    },
    spells: {
      'hilde.breaker-swing': {
        via: 'drop',
        shot: MAUL,
        kick: 4.5,
      },
      'hilde.war-cry': {
        release(fx, c) {
          // A roar: rings of force roll out from her, crescents of sound fly, a thread to each ally.
          fx.sprite(c.hands, SHAPE.flare, hot(c.color, 1.3), 2.4, FLASH);
          const reach = Math.max(3, c.reach);
          fx.ring(c.feet, hot(c.color), reach, 0.5);
          fx.ring(c.feet, soft(c.color), reach * 0.7, 0.42);
          fx.ring(c.feet, soft(c.color, 0.7), reach * 0.4, 0.34);
          p.copy(c.feet).setY(c.hands.y);
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            vel.set(Math.cos(a) * 9, 0, Math.sin(a) * 9);
            fx.sprite(p, SHAPE.crescent, hot(c.color, 1.1), 1.1, CRY, vel);
          }
          for (const ally of c.allies) {
            fx.streak(c.hands, ally, soft(c.color, 1.1), 0.22, 0.4);
            fx.rise(q.copy(ally).setY(c.feet.y), c.color);
          }
          fx.rise(c.feet, c.color);
        },
      },
      'hilde.rift-quake': {
        kick: 6,
        release(fx, c) {
          fx.sprite(c.hands, SHAPE.flare, hot(c.color, 1.5), 3, FLASH);
          crater(fx, c.feet, c.color, c.reach, true);
        },
        travel(fx, c, dt) {
          // Rock spikes erupt where the quake's front is.
          if (c.since > 0.45) return;
          const front = c.reach * (1 - (1 - Math.min(1, c.since / 0.45)) ** 3);
          for (let n = emit(60, dt); n > 0; n--) {
            const a = Math.random() * Math.PI * 2;
            p.set(c.feet.x + Math.cos(a) * front, 0.1, c.feet.z + Math.sin(a) * front);
            fx.chunks(p, stone, 1, 8, HOT_ROCK);
          }
        },
      },
      'hilde.gravity-hammer': {
        via: 'drop',
        shot: GREAT_MAUL,
        kick: 7,
        travel(fx, c, dt) {
          // Before it falls, light and grit are dragged in to where it will land.
          if (c.landed || c.since > 0.4) return;
          for (let n = emit(46, dt); n > 0; n--) {
            const a = Math.random() * Math.PI * 2;
            const r = c.reach * (0.9 + Math.random() * 0.3);
            p.set(c.aim.x + Math.cos(a) * r, 0.3 + Math.random() * 0.8, c.aim.z + Math.sin(a) * r);
            vel.set(-Math.cos(a) * r * 3.4, 0, -Math.sin(a) * r * 3.4);
            fx.glow(p, hot(c.color, 0.7), 0.35, 0.28, -0.6, vel);
          }
        },
      },
    },
  };
}
