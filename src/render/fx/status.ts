import { Color, Vector3 } from 'three';
import type { EnemyState } from '@/sim';
import type { Effects } from '../effects';
import { DECAL, SHAPE } from '../fxTextures';
import { EMBERS, FLAME } from './kit';

/**
 * Markers that say what is being done to an enemy, in the colour of the hero who did it: stars circling
 * over a stunned head, a dragging swirl under a slowed one, a lock-on reticle round a marked one, flames
 * licking off a burning one. They are thin and small and sit above or below the body, never over it, so
 * a crowded road still reads. A control hero's work shows as long as it lasts.
 */
export interface StatusContext {
  /** A living enemy's body position this frame, or false. */
  locate(enemyId: number, out: Vector3): boolean;
  /** Radius of an enemy's body in world units. */
  radius(defId: string): number;
  /** The colour of the hero with this uid, or null when she is gone. */
  heroColor(heroUid: number): Color | null;
}

/** Enemies past this many get no markers: a full road is read by its first ones. */
const MAX_MARKED = 90;
const stunColor = new Color('#fff1b8').multiplyScalar(1.6);
const fallback = new Color('#ffffff');

const at = new Vector3();
const p = new Vector3();
const vel = new Vector3();
const tint = new Color();

export function drawStatuses(fx: Effects, enemies: readonly EnemyState[], ctx: StatusContext, time: number, dt: number): void {
  const n = Math.min(enemies.length, MAX_MARKED);
  const flameRate = fx.lite ? 2.5 : 5;
  for (let i = 0; i < n; i++) {
    const e = enemies[i]!;
    if (e.stun <= 0 && e.statuses.length === 0) continue;
    if (!ctx.locate(e.id, at)) continue;
    const r = ctx.radius(e.defId);
    if (e.stun > 0) {
      // Three stars circling just over the head.
      const y = at.y + r + 0.3;
      for (let k = 0; k < 3; k++) {
        const a = time * 5 + e.id + (k * Math.PI * 2) / 3;
        p.set(at.x + Math.cos(a) * r * 0.75, y + Math.sin(a * 2) * 0.05, at.z + Math.sin(a) * r * 0.55);
        fx.spriteNow(p, SHAPE.star, stunColor, 0.34, a, 0.9);
      }
    }
    let slowBy = -1;
    let markBy = -1;
    let burnBy = -1;
    for (const s of e.statuses) {
      if (s.kind === 'slow' && slowBy < 0) slowBy = s.by;
      else if (s.kind === 'mark' && markBy < 0) markBy = s.by;
      else if (s.kind === 'burn' && burnBy < 0) burnBy = s.by;
    }
    if (slowBy >= 0) {
      // A slow swirl dragging at its feet.
      p.set(at.x, 0, at.z);
      const color = ctx.heroColor(slowBy) ?? fallback;
      fx.markNow(p, DECAL.vortex, tint.copy(color).multiplyScalar(0.7), r * 1.25, -time * 1.6 + e.id, 1, true);
    }
    if (markBy >= 0) {
      // A lock-on reticle round the body, turning slowly.
      const color = ctx.heroColor(markBy) ?? fallback;
      fx.spriteNow(at, SHAPE.reticle, tint.copy(color).multiplyScalar(1.3), r * 2.9, time * 0.8 + e.id, 0.75);
    }
    if (burnBy >= 0 && Math.random() < dt * flameRate) {
      // Flames lick up off it now and then, with an ember.
      const color = ctx.heroColor(burnBy) ?? fallback;
      p.set(at.x + (Math.random() - 0.5) * r, at.y + (Math.random() - 0.2) * r, at.z + (Math.random() - 0.5) * r);
      vel.set(0, 1.6 + Math.random(), 0);
      fx.sprite(p, SHAPE.flame, tint.copy(color).multiplyScalar(1.5), 0.42 + Math.random() * 0.2, FLAME, vel);
      if (Math.random() < 0.5) fx.sparks(p, tint, 1, 2.5, EMBERS);
    }
  }
}
