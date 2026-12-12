import { Color, Vector3 } from 'three';
import type { Effects } from '../../effects';
import { DECAL, SHAPE } from '../../fxTextures';
import type { ShotStyle } from '../../projectiles';
import { baseSpell, CRYSTAL, emit, FLASH, flatDir, grounded, type HeroKit, hot, type KitTools, soft, STARDUST, TWINKLE } from '../kit';

/**
 * Ilyra, the star lancer: a beam of starlight through every enemy in a line. Her look is starlight in
 * straight lines: a lance that runs on through its target and twinkles on each enemy it passes, a
 * constellation drawn round her as she charges, comets falling into an area, a prism splitting light from
 * enemy to enemy, and a beam held along the whole line.
 */
const LANCE: ShotStyle = { kind: 'lance', speed: 60, size: 0.95, arc: 0, trail: 3.6 };
const BIG_LANCE: ShotStyle = { kind: 'lance', speed: 70, size: 1.8, arc: 0, trail: 6 };
const COMET: ShotStyle = { kind: 'comet', speed: 40, size: 0.9, arc: 0, trail: 3.6, fall: true, flight: 0.34 };
const starlight = new Color('#f4fbff');
const violet = new Color('#c7a6ff');
/** The lance's speed through the line, for the pierce's timing, in world units per second. */
const PIERCE_SPEED = 60;

export function ilyraKit(fx0: Effects, tools: KitTools): HeroKit {
  const p = new Vector3();
  const q = new Vector3();
  const r = new Vector3();
  const dir = new Vector3();
  const sideStep = new Vector3();
  const vel = new Vector3();
  const tint = new Color();

  /** A star glint on an enemy and a pinch of dust. */
  function twinkle(fx: Effects, at: Vector3, color: Color, size: number): void {
    fx.sprite(at, SHAPE.star, hot(color, 1.3), size, TWINKLE, undefined, Math.random() * Math.PI);
    fx.sparks(at, hot(color, 1.1), 2, 3, STARDUST);
  }
  /** Where a comet of a starfall lands: a glint, a ring, dust. */
  const cometImpact = (at: Vector3, _from: Vector3, color: Color): void => {
    grounded(at, r);
    twinkle(fx0, r, color, 1.2);
    fx0.ring(r, hot(color, 0.9), 1, 0.3);
    fx0.mark(r, DECAL.stardust, hot(color, 0.6), 0.8, 0.6);
  };
  const SMALL_COMET: ShotStyle = { ...COMET, size: 0.6, trail: 2.6, impact: cometImpact };

  return {
    shot: LANCE,
    kick: 0,
    procKick: 0.6,
    launch() {},
    strike(fx, c) {
      fx.strike('beam', c.from, c.to, c.color, c.crit);
      twinkle(fx, c.to, c.color, c.crit ? 1.4 : 0.9);
    },
    procStart(fx, c, at, prev) {
      // The lance runs on through the line: each enemy behind lights up as it passes.
      flatDir(c.from, c.to, dir);
      const along = (at.x - c.to.x) * dir.x + (at.z - c.to.z) * dir.z;
      if (along > 0) {
        fx.streak(prev, at, hot(c.color, 0.8), 0.12, 0.12);
        return along / PIERCE_SPEED;
      }
      return 0.02;
    },
    proc(fx, c, at) {
      twinkle(fx, at, c.color, 0.8);
    },
    spell: {
      ...baseSpell(),
      kick: 2,
      charge(fx, c, k) {
        // A constellation forms round her and folds into her hands; an ultimate lights a star overhead.
        const n = 6;
        const radius = 1.6 * (1 - 0.65 * k);
        for (let i = 0; i <= n; i++) {
          const a = c.age * 0.9 + (i * Math.PI * 2) / n;
          const y = c.hands.y + Math.sin(i * 2.1) * 0.6 * (1 - k);
          q.copy(p);
          p.set(c.hands.x + Math.cos(a) * radius, y, c.hands.z + Math.sin(a) * radius);
          if (i < n) fx.spriteNow(p, SHAPE.star, hot(c.color, 0.7 + 0.6 * k), 0.38, a * 2, 1);
          if (i > 0) fx.streak(q, p, soft(c.color, 0.8), 0.05, 0.04);
        }
        if (c.big) {
          r.copy(c.feet).setY(c.hands.y + 1.8);
          fx.spriteNow(r, SHAPE.star, hot(c.color, 1 + k), 0.5 + 2.4 * k, c.age * 2, 1);
        }
      },
      release(fx, c) {
        fx.sprite(c.hands, SHAPE.flare, hot(c.color, 1.4), 2.2, FLASH);
        fx.sparks(c.hands, hot(c.color), 8, 5, STARDUST);
      },
      hit(fx, c, at) {
        twinkle(fx, at, c.color, 1);
      },
    },
    spells: {
      'ilyra.starfall': {
        via: 'drop',
        shot: COMET,
        kick: 2.2,
        travel(_fx, c, dt) {
          // More comets rain into the area round the first.
          if (c.since > 0.4) return;
          for (let n = emit(_fx.lite ? 7 : 14, dt); n > 0; n--) {
            const a = Math.random() * Math.PI * 2;
            const d = Math.sqrt(Math.random()) * c.reach;
            q.set(c.aim.x + Math.cos(a) * d, 0.1, c.aim.z + Math.sin(a) * d);
            p.set(q.x + 0.8 + (Math.random() - 0.5), 11, q.z - 4 + (Math.random() - 0.5));
            tools.shoot(SMALL_COMET, p, q, c.color);
          }
        },
        land(fx, c, at) {
          grounded(at, q);
          fx.sprite(q, SHAPE.flare, hot(c.color, 1.4), 3, FLASH);
          fx.ring(q, hot(c.color), c.reach, 0.42);
          fx.mark(q, DECAL.stardust, hot(c.color, 0.8), c.reach * 0.8, 0.8);
          fx.sparks(q, hot(c.color, 1.2), 12, 7, STARDUST);
        },
      },
      'ilyra.prism': {
        shot: BIG_LANCE,
        stagger: 0.06,
        kick: 1.2,
        land(fx, c, at) {
          // A prism catches the lance at the first enemy...
          fx.sprite(at, SHAPE.star, hot(c.color, 1.5), 2.4, TWINKLE);
          fx.chunks(at, starlight, 5, 5, CRYSTAL);
        },
        hit(fx, c, at, _index, prev) {
          // ...and splits it from enemy to enemy in three colours.
          flatDir(prev, at, dir);
          sideStep.set(-dir.z, 0, dir.x).multiplyScalar(0.14);
          fx.streak(prev, at, hot(c.color, 1.1), 0.12, 0.16);
          p.copy(prev).add(sideStep);
          q.copy(at).add(sideStep);
          fx.streak(p, q, tint.copy(violet).multiplyScalar(1.5), 0.08, 0.16);
          p.copy(prev).sub(sideStep);
          q.copy(at).sub(sideStep);
          fx.streak(p, q, tint.copy(starlight).multiplyScalar(1.6), 0.06, 0.16);
          twinkle(fx, at, c.color, 1);
        },
      },
      'ilyra.blinding-flash': {
        release(fx, c) {
          // A star bursts on her, too bright to look at.
          p.copy(c.feet).setY(c.hands.y + 0.4);
          fx.sprite(p, SHAPE.flare, tint.copy(starlight).multiplyScalar(2), 7, FLASH);
          fx.sprite(p, SHAPE.star, hot(c.color, 1.6), 4, TWINKLE);
          fx.glow(p, hot(c.color, 1.2), 4, 0.3, 8);
          fx.ring(c.feet, hot(c.color), c.reach, 0.45);
          fx.ring(c.feet, soft(c.color), c.reach * 0.6, 0.35);
          fx.mark(c.feet, DECAL.stardust, hot(c.color, 0.7), c.reach * 0.7, 0.7);
        },
        hit(fx, c, at) {
          twinkle(fx, at, c.color, 1.1);
        },
      },
      'ilyra.supernova': {
        kick: 3,
        release(fx, c) {
          // The star overhead swells and bursts: a flare, rings to the edge, star shards raining.
          p.copy(c.feet).setY(c.hands.y + 1.8);
          fx.sprite(p, SHAPE.flare, tint.copy(starlight).multiplyScalar(2), 8, FLASH);
          fx.glow(p, hot(c.color, 1.3), 5, 0.35, 10);
          fx.ring(c.feet, hot(c.color), c.reach, 0.5);
          fx.ring(c.feet, soft(c.color), c.reach * 0.65, 0.4);
          fx.scar(c.feet, DECAL.scorch, tint.copy(c.color).multiplyScalar(0.12), c.reach * 0.5, 2.5);
          fx.mark(c.feet, DECAL.stardust, hot(c.color, 0.9), c.reach * 0.9, 1);
          fx.sparks(p, hot(c.color, 1.2), 30, 10, STARDUST);
          fx.chunks(p, starlight, 14, 9, CRYSTAL);
        },
      },
      'ilyra.lance-of-dawn': {
        shot: BIG_LANCE,
        sweepTime: 0.18,
        kick: 4,
        release(fx, c) {
          // A beam held along the whole line, thick and white at its heart.
          fx.sprite(c.hands, SHAPE.flare, hot(c.color, 1.6), 3, FLASH);
          q.copy(c.feet).addScaledVector(c.dir, c.reach).setY(c.hands.y * 0.6);
          const width = Math.max(1.4, c.width);
          fx.streak(c.hands, q, soft(c.color, 1.1), width, 0.55);
          fx.streak(c.hands, q, hot(c.color, 1.1), width * 0.35, 0.5);
          fx.streak(c.hands, q, tint.copy(starlight).multiplyScalar(1.8), width * 0.1, 0.45);
        },
        travel(fx, c, dt) {
          // Stars stream down the beam while it holds.
          if (c.since > 0.45) return;
          for (let n = emit(fx.lite ? 20 : 40, dt); n > 0; n--) {
            const t = Math.random();
            p.copy(c.hands).lerp(q.copy(c.feet).addScaledVector(c.dir, c.reach).setY(c.hands.y * 0.6), t);
            vel.copy(c.dir).multiplyScalar(14);
            fx.sprite(p, SHAPE.star, hot(c.color, 1.2), 0.35, TWINKLE, vel);
          }
        },
      },
    },
  };
}
