import type { CueDef } from './assets';

/**
 * Decides whether a cue may start now. Pure: the clock is passed in (the audio
 * context's clock in the game, a number in tests), so a fast-forward that
 * delivers 500 hits in one call still starts one sound.
 */

export const DEFAULT_MAX_VOICES = 3;
export const DEFAULT_MIN_INTERVAL = 0.06;
/** How long a ranked sound holds back the lower-ranked sounds of the same action, in seconds. */
export const RANK_WINDOW = 0.08;

export type GateVerdict = 'play' | 'interval' | 'voices' | 'rank';

export class CueGate {
  private readonly lastStart = new Map<string, number>();
  private readonly ends = new Map<string, number[]>();
  /** When a cue of each rank last started. */
  private readonly rankAt = [-Infinity, -Infinity, -Infinity];

  constructor(private readonly defs: Readonly<Record<string, CueDef>>) {}

  /**
   * Checks the cue against its limits at time `at` and, if it may play for
   * `seconds`, records it. Returns why it may not.
   */
  admit(cue: string, at: number, seconds: number): GateVerdict {
    const def = this.defs[cue];
    if (!def) return 'voices';
    const rank = def.rank;
    if (rank !== undefined) {
      for (let higher = rank + 1; higher <= 2; higher++) {
        if (at - this.rankAt[higher]! < RANK_WINDOW) return 'rank';
      }
    }
    const last = this.lastStart.get(cue);
    if (last !== undefined && at - last < (def.minInterval ?? DEFAULT_MIN_INTERVAL)) return 'interval';
    const live = (this.ends.get(cue) ?? []).filter((end) => end > at);
    if (live.length >= (def.maxVoices ?? DEFAULT_MAX_VOICES)) {
      this.ends.set(cue, live);
      return 'voices';
    }
    live.push(at + seconds);
    this.ends.set(cue, live);
    this.lastStart.set(cue, at);
    if (rank !== undefined) this.rankAt[rank] = Math.max(this.rankAt[rank]!, at);
    return 'play';
  }

  /** Forgets everything, for a new run. */
  clear(): void {
    this.lastStart.clear();
    this.ends.clear();
    this.rankAt.fill(-Infinity);
  }
}

/**
 * A shuffled bag of take indices: every take plays once before any repeats, and
 * a refill never starts with the take that just played.
 */
export class TakeBag {
  private bag: number[] = [];
  private last = -1;

  constructor(
    private readonly size: number,
    private readonly random: () => number = Math.random,
  ) {}

  next(): number {
    if (this.size <= 1) return 0;
    if (this.bag.length === 0) {
      this.bag = Array.from({ length: this.size }, (_, i) => i);
      for (let i = this.bag.length - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [this.bag[i], this.bag[j]] = [this.bag[j]!, this.bag[i]!];
      }
      if (this.bag[this.bag.length - 1] === this.last) this.bag.reverse();
    }
    this.last = this.bag.pop()!;
    return this.last;
  }
}
