import { Color, Vector3 } from 'three';
import type { Effects, SpriteStyle } from '../../effects';
import { DECAL, SHAPE } from '../../fxTextures';
import { CELL } from '../../layout';
import type { ShotStyle } from '../../projectiles';
import { baseSpell, CRYSTAL, emit, FLASH, grounded, type HeroKit, hot, type KitTools, soft } from '../kit';

/**
 * Lysa, the rift witch: slow bolts that burst on impact, for packs. Her look is the rift: a void orb
 * lobbed over the road that pulls light in before it bursts in a ring as wide as its splash, rift shards
 * thrown out, motes orbiting her as she charges, and spells that open holes in the world (a turning
 * vortex, a tear in the sky, a black sphere) before they throw everything back.
 */
const VOID_ORB: ShotStyle = { kind: 'orb', speed: 22, size: 1.2, arc: 0.9, trail: 1.5 };
const BIG_ORB: ShotStyle = { kind: 'orb', speed: 20, size: 2.3, arc: 1.4, trail: 2 };
const FALLING_ORB: ShotStyle = { kind: 'orb', speed: 30, size: 2.6, arc: 0, trail: 3.5, fall: true, flight: 0.42 };
/** A dark core that swells then collapses. */
const CORE: SpriteStyle = { life: 0.34, grow: -4, spin: 0, gravity: 0, drag: 0, paint: true, fadeIn: 0, align: false, aspect: 1 };
/** Event Horizon's black sphere: bigger, and it holds a little longer. */
const SPHERE: SpriteStyle = { ...CORE, life: 0.42, grow: -5 };
const night = new Color('#0b0f2a');
const shard = new Color('#c9d6ff');
const splashReach = 1.3 * CELL;

export function lysaKit(_fx: Effects, _tools: KitTools): HeroKit {
  const p = new Vector3();
  const q = new Vector3();
  const vel = new Vector3();

  /** Light pulled in to a point from round it, for an implosion. */
  function inward(fx: Effects, at: Vector3, color: Color, radius: number, count: number, life: number): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      p.set(at.x + Math.cos(a) * radius, at.y + (Math.random() - 0.5) * radius * 0.4, at.z + Math.sin(a) * radius);
      vel.subVectors(at, p).divideScalar(life);
      fx.glow(p, hot(color, 0.8), 0.4, life, -0.6, vel);
    }
  }
  /** A burst: the dark core, a flash, a ring at the exact reach and rift shards thrown out. */
  function burst(fx: Effects, at: Vector3, color: Color, reach: number, size: number): void {
    fx.sprite(at, SHAPE.orb, night, 1.6 * size, CORE);
    fx.sprite(at, SHAPE.flare, hot(color, 1.3), 2.4 * size, FLASH);
    fx.glow(at, hot(color), 1.6 * size, 0.22, 4);
    grounded(at, q);
    fx.ring(q, hot(color), reach, 0.4);
    fx.mark(q, DECAL.vortex, soft(color, 0.8), reach * 0.6, 0.45, Math.random() * 6, 1, -5);
    fx.chunks(at, shard, Math.round(5 * size), 6, CRYSTAL);
  }

  return {
    shot: VOID_ORB,
    kick: 0,
    procKick: 1.4,
    launch() {},
    strike(fx, c) {
      inward(fx, c.to, c.color, 1, fx.lite ? 3 : 5, 0.1);
      fx.glow(c.to, hot(c.color), c.crit ? 2 : 1.4, 0.2, 3);
      grounded(c.to, q);
      fx.ring(q, hot(c.color, 0.9), splashReach * 0.6, 0.3);
      fx.chunks(c.to, shard, c.crit ? 4 : 2, 4, CRYSTAL);
    },
    procStart: () => 0.04,
    proc(fx, c, at, _prev, index) {
      // Her splash: the ring reaches its full width, and each enemy caught in it flickers.
      if (index === 0) fx.ring(grounded(c.to, q), soft(c.color, 1.2), splashReach, 0.34);
      fx.glow(at, hot(c.color, 0.8), 0.8, 0.14, 2);
    },
    spell: {
      ...baseSpell(),
      shot: BIG_ORB,
      kick: 2,
      charge(fx, c, k) {
        // Three motes orbit her; a vortex turns under her feet; a dark core swells in her hands.
        const motes = c.big ? 4 : 3;
        for (let i = 0; i < motes; i++) {
          const a = c.age * 6 + (i * Math.PI * 2) / motes;
          p.set(c.feet.x + Math.cos(a) * 1, c.hands.y + Math.sin(a * 2) * 0.25, c.feet.z + Math.sin(a) * 1);
          fx.spriteNow(p, SHAPE.orb, hot(c.color, 0.7 + 0.5 * k), 0.35 + 0.25 * k, 0, 1);
        }
        fx.markNow(c.feet, DECAL.vortex, soft(c.color, 0.3 + 0.5 * k), 1 + 0.6 * k, -c.age * 3, 1, true);
        fx.spriteNow(c.hands, SHAPE.orb, night, 0.3 + k * (c.big ? 1 : 0.6), 0, 0.9, true);
      },
      release(fx, c) {
        fx.sprite(c.hands, SHAPE.flare, hot(c.color, 1.3), 1.8, FLASH);
        if (c.shape === 'all') fx.column(c.feet, soft(c.color), 10, 1.4, 0.5);
      },
      land(fx, c, at) {
        burst(fx, at, c.color, Math.max(2, c.reach), c.big ? 1.6 : 1.1);
      },
      hit(fx, c, at) {
        fx.glow(at, hot(c.color), 1.1, 0.16, 3);
        fx.chunks(at, shard, 1, 4, CRYSTAL);
      },
    },
    spells: {
      'lysa.gravity-well': {
        linger: 3.5,
        kick: 0,
        land(fx, c, at) {
          burst(fx, at, c.color, c.reach, 1);
          grounded(at, q);
          fx.scar(q, DECAL.vortex, night, c.reach * 0.85, Math.max(1, c.seconds), Math.random() * 6);
        },
        travel(fx, c, dt) {
          // While the slow lasts, a vortex turns on the ground and motes spiral into it.
          if (!c.landed || c.since > c.seconds + 0.4) return;
          const fade = Math.min(1, (c.seconds + 0.4 - c.since) * 1.5);
          grounded(c.to, q);
          fx.markNow(q, DECAL.vortex, soft(c.color, 0.6 * fade), c.reach * 0.9, -c.since * 2.4, 1, true);
          for (let n = emit(fx.lite ? 12 : 24, dt); n > 0; n--) {
            const a = Math.random() * Math.PI * 2;
            const r = c.reach * (0.8 + Math.random() * 0.3);
            p.set(q.x + Math.cos(a) * r, 0.25 + Math.random() * 0.6, q.z + Math.sin(a) * r);
            vel.set(-Math.cos(a) * r * 1.6 - Math.sin(a) * r * 2, -0.3, -Math.sin(a) * r * 1.6 + Math.cos(a) * r * 2);
            fx.glow(p, hot(c.color, 0.6), 0.3, 0.5, -0.4, vel);
          }
        },
      },
      'lysa.rift-collapse': {
        via: 'drop',
        shot: FALLING_ORB,
        kick: 5,
        travel(fx, c) {
          // A tear opens in the air over the cluster and the orb falls through it.
          if (c.landed || c.since > 0.42) return;
          const k = Math.min(1, c.since / 0.42);
          p.copy(c.aim).setY(c.aim.y + 9);
          q.copy(c.aim).setY(c.aim.y + 2.5);
          fx.streak(p, q, soft(c.color, 0.8), 0.3 + 1.4 * k, 0.05);
          fx.streak(p, q, hot(c.color, 1.2), 0.08 + 0.3 * k, 0.05);
        },
        land(fx, c, at) {
          inward(fx, at, c.color, c.reach, fx.lite ? 6 : 12, 0.14);
          burst(fx, at, c.color, c.reach, 1.8);
          fx.scar(grounded(at, q), DECAL.crater, night, c.reach * 0.5, 3);
        },
      },
      'lysa.entropy': {
        hit(fx, c, at) {
          // A dark mote falls on each and a small vortex opens under it.
          p.copy(at).setY(at.y + 4);
          vel.set(0, -16, 0);
          fx.glow(p, hot(c.color, 0.8), 0.6, 0.25, -1, vel);
          fx.sprite(at, SHAPE.orb, night, 0.9, CORE);
          fx.mark(grounded(at, q), DECAL.vortex, soft(c.color, 0.8), 0.7, 0.9, 0, 1, -4);
          fx.chunks(at, shard, 1, 3, CRYSTAL);
        },
      },
      'lysa.event-horizon': {
        kick: 6,
        land(fx, c, at) {
          // A black sphere swallows the light, then everything is thrown back.
          fx.sprite(at, SHAPE.orb, night, 3.4, SPHERE);
          inward(fx, at, c.color, c.reach * 1.1, fx.lite ? 8 : 14, 0.16);
          burst(fx, at, c.color, c.reach, 1.6);
          fx.ring(grounded(at, q), soft(c.color, 1.2), c.reach * 1.3, 0.5);
          fx.scar(q, DECAL.crater, night, c.reach * 0.45, 2.6);
        },
      },
    },
  };
}
