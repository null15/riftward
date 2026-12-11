/**
 * Deterministic PRNG (mulberry32). The whole generator state is one uint32 that
 * lives on the object passed in, so it serializes together with the sim state.
 * All gameplay randomness must go through here (DESIGN.md section 4, rule 4).
 */
export interface RngHolder {
  rng: number;
}

export function rngSeed(seed: number): number {
  return seed >>> 0;
}

/** Returns a float in [0, 1) and advances the holder's state. */
export function nextFloat(holder: RngHolder): number {
  holder.rng = (holder.rng + 0x6d2b79f5) >>> 0;
  let t = holder.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Returns an integer in [0, n). */
export function nextInt(holder: RngHolder, n: number): number {
  return Math.floor(nextFloat(holder) * n);
}

/** Returns a float in [min, max). */
export function nextRange(holder: RngHolder, min: number, max: number): number {
  return min + nextFloat(holder) * (max - min);
}
