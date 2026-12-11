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

/** Returns a random element. The array must not be empty. */
export function pick<T>(holder: RngHolder, items: readonly T[]): T {
  return items[nextInt(holder, items.length)]!;
}

/**
 * Returns the index of one entry, chosen with probability weight / total.
 * Returns -1 when no weight is positive. Always consumes exactly one random number.
 */
export function pickWeighted(holder: RngHolder, weights: readonly number[]): number {
  const roll = nextFloat(holder);
  let total = 0;
  for (const w of weights) if (w > 0) total += w;
  if (total <= 0) return -1;
  let left = roll * total;
  let last = -1;
  for (let i = 0; i < weights.length; i++) {
    const w = weights[i]!;
    if (w <= 0) continue;
    last = i;
    left -= w;
    if (left < 0) return i;
  }
  return last;
}

/** Returns up to `count` distinct elements in random order. */
export function sample<T>(holder: RngHolder, items: readonly T[], count: number): T[] {
  const pool = items.slice();
  const out: T[] = [];
  while (out.length < count && pool.length > 0) out.push(pool.splice(nextInt(holder, pool.length), 1)[0]!);
  return out;
}
