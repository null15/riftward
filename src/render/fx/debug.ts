/**
 * A dev-only clock for the combat effects, so a still can be taken mid-flight on a machine that renders a
 * few frames a second. `window.__fx.scale` slows (or with 0 freezes) every effect, projectile and cast;
 * `__fx.step(seconds)` moves a frozen clock on by that much on the next frame. `__fx.stats` counts what is
 * live and the peak since the last `__fx.reset()`. In a production build the clock always runs at 1.
 */
export interface FxStats {
  /** Live records per pool this frame, and the peak of their sum since the last reset. */
  live: Record<string, number>;
  peak: number;
  peakAt: Record<string, number>;
}

const clock = { scale: 1, pending: 0, frame: -1 };
export const fxStats: FxStats = { live: {}, peak: 0, peakAt: {} };

/**
 * The effects' time step for a frame of `dt` real seconds. The combat view and the effects both ask; the
 * first ask of a frame sets it and `fxFrameEnd` clears it, so both move by the same amount.
 */
export function fxDelta(dt: number): number {
  if (!import.meta.env.DEV) return dt;
  if (clock.frame < 0) {
    clock.frame = dt * clock.scale + clock.pending;
    clock.pending = 0;
  }
  return clock.frame;
}

/** Records the live count of one pool this frame (dev builds only). */
export function fxCount(pool: string, live: number): void {
  if (!import.meta.env.DEV) return;
  fxStats.live[pool] = live;
}

/** Call once per frame after every pool has counted. */
export function fxFrameEnd(): void {
  if (!import.meta.env.DEV) return;
  clock.frame = -1;
  let sum = 0;
  for (const key in fxStats.live) sum += fxStats.live[key]!;
  if (sum > fxStats.peak) {
    fxStats.peak = sum;
    for (const key in fxStats.live) fxStats.peakAt[key] = fxStats.live[key]!;
  }
}

if (import.meta.env.DEV && typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).__fx = {
    get scale() {
      return clock.scale;
    },
    set scale(value: number) {
      clock.scale = Math.max(0, value);
    },
    step(seconds: number) {
      clock.pending += Math.max(0, seconds);
    },
    stats: fxStats,
    reset() {
      fxStats.peak = 0;
      fxStats.peakAt = {};
    },
  };
}
