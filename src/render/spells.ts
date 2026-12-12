import { Color, Vector3 } from 'three';
import type { Effects } from './effects';

/**
 * The look of an active spell, phase by phase, so it always reads as "she cast this": a charge on the
 * caster (a rune circle opens under her feet, light gathers into her hands), a release at her hands, the
 * spell travelling or growing out from her, and a clear impact. Each function only emits effects; the
 * timing lives in combat.ts, which knows when the sim's hits should show.
 */

const white = new Color('#ffffff');
const hot = new Color();
const soft = new Color();
const p = new Vector3();
const q = new Vector3();
const v = new Vector3();

/** Light colours for a hero colour: `hot` near white and bright, `soft` the colour itself, a little dimmer. */
function tones(color: Color, strength = 1): void {
  hot.copy(color).lerp(white, 0.5).multiplyScalar(1.9 * strength);
  soft.copy(color).multiplyScalar(0.9 * strength);
}

/** The charge opens: a rune circle under her feet and a glow in her hands that swells until the release. */
export function chargeStart(fx: Effects, hands: Vector3, feet: Vector3, color: Color, charge: number, big: boolean): void {
  tones(color);
  fx.sigil(feet, soft, big ? 1.9 : 1.35, charge + 0.45, big ? 2.2 : 1.6);
  if (big) fx.sigil(feet, hot, 0.8, charge + 0.3, -3);
  fx.glow(hands, hot, 0.25, charge, (big ? 1.6 : 1.0) / charge);
  if (big) fx.column(feet, soft, 4.5, 0.9, charge + 0.2);
}

/** One beat of the charge: motes drawn in from around her into her hands. */
export function chargeTick(fx: Effects, hands: Vector3, color: Color, big: boolean): void {
  tones(color);
  const n = big ? 3 : 2;
  for (let i = 0; i < n; i++) {
    const angle = Math.random() * Math.PI * 2;
    const rise = Math.random() * 1.4 - 0.5;
    const reach = (big ? 1.9 : 1.4) * (0.7 + Math.random() * 0.3);
    p.set(hands.x + Math.cos(angle) * reach, hands.y + rise, hands.z + Math.sin(angle) * reach);
    const life = 0.22;
    v.subVectors(hands, p).divideScalar(life);
    fx.glow(p, i === 0 ? hot : soft, 0.22, life, -0.4, v);
  }
}

/** The release at her hands: a flash, a burst ring at her feet and a short flare of light. */
export function release(fx: Effects, hands: Vector3, feet: Vector3, color: Color, big: boolean): void {
  tones(color, big ? 1.3 : 1);
  fx.glow(hands, hot, big ? 2.4 : 1.6, 0.18, 4);
  fx.ring(feet, hot, big ? 2.2 : 1.4, 0.35);
}

/** The impact of a spell bolt: a flash, a shock ring, a column of light and splinters in her colour. */
export function impact(fx: Effects, at: Vector3, color: Color, radius: number, big: boolean): void {
  tones(color, big ? 1.3 : 1.1);
  fx.glow(at, hot, Math.max(2, radius * 0.9), 0.24, 5);
  p.copy(at).setY(0.1);
  fx.ring(p, hot, radius, 0.42);
  fx.ring(p, soft, radius * 0.55, 0.3);
  fx.column(p, soft, big ? 6 : 3.6, big ? 1.4 : 1, 0.35);
  fx.debris(at, hot, big ? 12 : 8, 6, 0.08);
}

/** An area blast: `impact` plus a rune circle drawn at the area's exact radius, so the player sees its reach. */
export function blast(fx: Effects, at: Vector3, color: Color, radius: number, big: boolean): void {
  impact(fx, at, color, radius, big);
  tones(color, 0.8);
  p.copy(at).setY(0.12);
  fx.sigil(p, soft, radius, 0.55, 1.5);
}

/** A nova: shock rings out from her feet to the radius, a dome of light on her, rubble thrown out. */
export function nova(fx: Effects, feet: Vector3, chest: Vector3, color: Color, radius: number, big: boolean): void {
  tones(color, big ? 1.3 : 1.1);
  fx.ring(feet, hot, radius, 0.45);
  fx.ring(feet, soft, radius * 0.7, 0.38);
  fx.sigil(feet, soft, radius, 0.6, 2);
  fx.glow(chest, hot, 3, 0.25, 6);
  fx.debris(feet, soft, big ? 16 : 10, radius * 1.4, 0.09);
}

/**
 * A line spell sweeping from `from` to `to` over `time` seconds: a wide soft band and a hot core, laid
 * down segment by segment so the wave visibly runs out from her.
 */
export function sweep(fx: Effects, from: Vector3, to: Vector3, color: Color, width: number, time: number): void {
  tones(color);
  const segments = 8;
  for (let i = 0; i < segments; i++) {
    p.lerpVectors(from, to, i / segments);
    q.lerpVectors(from, to, (i + 1) / segments);
    const delay = (time * i) / segments;
    fx.streak(p, q, soft, width, 0.34, delay);
    fx.streak(p, q, hot, width * 0.25, 0.26, delay);
  }
}

/** A storm called on the whole map: a pillar of light from her into the sky. */
export function stormCall(fx: Effects, feet: Vector3, color: Color): void {
  tones(color, 1.3);
  fx.column(feet, hot, 14, 1.3, 0.7);
  fx.column(feet, soft, 14, 3, 0.5);
  fx.ring(feet, hot, 3, 0.5);
}

/** One strike of a storm: a bolt of light falling on the enemy, and a flash where it lands. */
export function skyStrike(fx: Effects, at: Vector3, color: Color): void {
  tones(color, 1.2);
  p.copy(at);
  p.y += 9;
  q.copy(at).setY(0.1);
  fx.streak(p, q, soft, 0.7, 0.22);
  fx.streak(p, q, hot, 0.2, 0.18);
  fx.glow(at, hot, 1.8, 0.2, 3);
  fx.ring(q, hot, 1.2, 0.3);
}

/** A self or ally buff: light rising round her and a ring at her feet; for allies, a thread of light to each. */
export function empower(fx: Effects, feet: Vector3, chest: Vector3, color: Color, allies: readonly Vector3[], radius: number): void {
  tones(color, 1.2);
  fx.rise(feet, color);
  fx.column(feet, soft, 3.4, 1.6, 0.5);
  fx.glow(chest, hot, 2, 0.25, 3);
  if (radius > 0) fx.ring(feet, hot, radius, 0.5);
  for (const ally of allies) {
    fx.streak(chest, ally, soft, 0.18, 0.3);
    p.copy(ally).setY(feet.y);
    fx.rise(p, color);
  }
}
