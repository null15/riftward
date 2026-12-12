import { Color, Vector3 } from 'three';
import type { Effects, SpriteStyle } from '../../effects';
import { SHAPE } from '../../fxTextures';
import type { ShotStyle } from '../../projectiles';
import { baseSpell, emit, FLASH, flatDir, type HeroKit, hot, type KitTools, PETAL, soft, UP } from '../kit';

/**
 * Kaede, the blade dancer: fast single-target cuts and critical hits that shred elites and bosses. Her
 * look is the clean cut: a wind crescent that lands as a crisp stroke, a crit that crosses it, a second
 * cut a beat later for her afterimage, petals torn loose and drifting down, and her flurries are many
 * strokes at many angles on one target.
 */
const WIND: ShotStyle = { kind: 'crescent', speed: 30, size: 1.25, arc: 0.1, trail: 1.7 };
const GALE: ShotStyle = { kind: 'crescent', speed: 32, size: 2.6, arc: 0, trail: 2.6 };
const QUICK: ShotStyle = { kind: 'crescent', speed: 48, size: 1.7, arc: 0, trail: 2.2 };
/** A crescent blade flung outward, spinning. */
const SPIN_BLADE: SpriteStyle = { life: 0.5, grow: 0.6, spin: 16, gravity: 0, drag: 0.4, paint: false, fadeIn: 0, align: false, aspect: 1 };
const petal = new Color('#ffd6e4');
/** An afterimage cut comes this long after the blow. */
const ECHO = 0.09;

export function kaedeKit(_fx: Effects, _tools: KitTools): HeroKit {
  const p = new Vector3();
  const q = new Vector3();
  const dir = new Vector3();
  const vel = new Vector3();
  const tint = new Color();

  /** Petals torn loose at `at`, blown along `along`. */
  function petals(fx: Effects, at: Vector3, color: Color, count: number, along: Vector3 | null): void {
    const n = fx.lite ? Math.ceil(count / 2) : count;
    tint.copy(petal).lerp(color, 0.45);
    for (let i = 0; i < n; i++) {
      vel.set(Math.random() - 0.5, Math.random() * 0.8 + 0.4, Math.random() - 0.5).multiplyScalar(4);
      if (along) vel.addScaledVector(along, 3);
      fx.sprite(at, SHAPE.petal, tint, 0.22 + Math.random() * 0.12, PETAL, vel, Math.random() * 6);
    }
  }
  /** A crisp cut, or a cross of two for a crit, with the flare where the blade bit. */
  function cut(fx: Effects, from: Vector3, at: Vector3, color: Color, crit: boolean, big = false): void {
    fx.strike('slash', from, at, color, crit || big);
    if (crit || big) {
      fx.strike('slash', from, at, color, true);
      fx.sprite(at, SHAPE.flare, hot(color, 1.4), big ? 3.2 : 2.2, FLASH, undefined, Math.random() * Math.PI);
    }
  }

  return {
    shot: WIND,
    kick: 0,
    procKick: 0.8,
    launch() {},
    strike(fx, c) {
      cut(fx, c.from, c.to, c.color, c.crit);
      flatDir(c.from, c.to, dir);
      petals(fx, c.to, c.color, c.crit ? 5 : 2, dir);
    },
    procStart(fx, c, at, prev) {
      // Her afterimage cuts the same enemy a beat later; a crit's chain flies on as a small crescent.
      if (at.distanceToSquared(c.to) < 0.4) return ECHO;
      fx.streak(prev, at, hot(c.color, 0.7), 0.16, 0.1);
      return 0.05;
    },
    proc(fx, c, at, prev) {
      cut(fx, prev, at, c.color, false);
      petals(fx, at, c.color, 1, null);
    },
    spell: {
      ...baseSpell(),
      kick: 1.5,
      charge(fx, c, k, dt) {
        // Petals spiral in to her and a glint runs along the blade at her hands.
        for (let n = emit(c.big ? 26 : 18, dt); n > 0; n--) {
          const a = Math.random() * Math.PI * 2;
          const r = 1.5 + Math.random() * 0.6;
          p.set(c.hands.x + Math.cos(a) * r, c.hands.y - 0.6 + Math.random() * 1.2, c.hands.z + Math.sin(a) * r);
          vel.set(-Math.cos(a) * r * 2.2 - Math.sin(a) * 3, 0.4, -Math.sin(a) * r * 2.2 + Math.cos(a) * 3);
          tint.copy(petal).lerp(c.color, 0.45);
          fx.sprite(p, SHAPE.petal, tint, 0.24, PETAL, vel, a);
        }
        fx.spriteNow(c.hands, SHAPE.flare, hot(c.color, 0.6 + k), 0.4 + k * (c.big ? 2 : 1.3), 0, 1, false, 0.6);
      },
      release(fx, c) {
        fx.sprite(c.hands, SHAPE.flare, hot(c.color, 1.3), 2, FLASH);
        petals(fx, c.hands, c.color, 5, c.dir);
      },
      hit(fx, c, at) {
        cut(fx, c.hands, at, c.color, false);
        petals(fx, at, c.color, 2, c.dir);
      },
    },
    spells: {
      'kaede.wind-slash': {
        shot: GALE,
        sweepTime: 0.22,
        travel(fx, c, dt) {
          if (c.since > 0.22) return;
          p.copy(c.feet).addScaledVector(c.dir, c.reach * (c.since / 0.22)).setY(c.hands.y * 0.6);
          if (emit(30, dt) > 0) petals(fx, p, c.color, 1, c.dir);
        },
      },
      'kaede.gale-step': {
        linger: 4,
        release(fx, c) {
          // A whirlwind wraps her: ribbons climbing round her in a helix, petals whirled up.
          const turns = 10;
          for (let i = 0; i < turns; i++) {
            const a0 = (i / turns) * Math.PI * 4;
            const a1 = ((i + 1) / turns) * Math.PI * 4;
            p.set(c.feet.x + Math.cos(a0) * 0.9, c.feet.y + 0.2 + (i / turns) * 2.4, c.feet.z + Math.sin(a0) * 0.9);
            q.set(c.feet.x + Math.cos(a1) * 0.9, c.feet.y + 0.2 + ((i + 1) / turns) * 2.4, c.feet.z + Math.sin(a1) * 0.9);
            fx.streak(p, q, soft(c.color, 1.2), 0.22, 0.4, i * 0.02);
          }
          petals(fx, c.feet, c.color, 8, UP);
          fx.ring(c.feet, hot(c.color), 1.6, 0.4);
        },
        travel(fx, c, dt) {
          // While it lasts, two crescents circle her waist and petals lift off her.
          if (c.since > c.seconds) return;
          const fade = Math.min(1, (c.seconds - c.since) * 2);
          for (let i = 0; i < 2; i++) {
            const a = c.since * 9 + i * Math.PI;
            p.set(c.feet.x + Math.cos(a) * 0.8, c.feet.y + 1 + i * 0.4, c.feet.z + Math.sin(a) * 0.8);
            fx.spriteNow(p, SHAPE.crescent, hot(c.color, 0.8), 0.55, a + Math.PI / 2, 0.8 * fade);
          }
          if (emit(5, dt) > 0) petals(fx, p.copy(c.feet).setY(c.feet.y + 1), c.color, 1, UP);
        },
      },
      'kaede.thousand-cuts': {
        shot: QUICK,
        stagger: 0.08,
        kick: 0.8,
        land(fx, c, at) {
          fx.sprite(at, SHAPE.flare, hot(c.color, 1.2), 2, FLASH);
        },
        hit(fx, c, at, index) {
          // Each cut from a new angle; the last is a cross that throws it up in a burst of petals.
          q.set(at.x + Math.cos(index * 2.3) * 2, at.y + 0.6, at.z + Math.sin(index * 2.3) * 2);
          const last = index >= 4;
          cut(fx, q, at, c.color, last, last);
          petals(fx, at, c.color, last ? 8 : 2, null);
        },
      },
      'kaede.storm-of-blades': {
        kick: 2,
        release(fx, c) {
          // Blades spiral out from her to the edge of the storm.
          fx.sprite(c.hands, SHAPE.flare, hot(c.color, 1.4), 2.6, FLASH);
          fx.ring(c.feet, hot(c.color), c.reach, 0.45);
          const n = fx.lite ? 6 : 10;
          p.copy(c.feet).setY(c.hands.y * 0.7);
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2;
            vel.set(Math.cos(a) * 7 - Math.sin(a) * 3, 0, Math.sin(a) * 7 + Math.cos(a) * 3);
            fx.sprite(p, SHAPE.crescent, hot(c.color, 1.1), 1.2, SPIN_BLADE, vel, a);
          }
          petals(fx, c.feet, c.color, 10, null);
        },
      },
    },
  };
}
