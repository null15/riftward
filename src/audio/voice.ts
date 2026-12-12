import type { SimEvent } from '@/sim/types';
import { isCueId, type CueId } from './assets';
import type { AudioLookup } from './mapping';

/**
 * The heroes' voice lines ("barks"): when a hero speaks, and which line. Pure, so it is tested in Node;
 * the engine plays what it picks on the voice bus.
 *
 * Rules, so the heroes never chatter over the game:
 * - one line at a time: none starts until the last has ended and a short gap has passed (a line that
 *   cannot start now is dropped, never queued, so nobody answers something long past);
 * - each hero waits a cooldown per kind of line (hired, placed, level up, cast);
 * - frequent events speak only by chance (a level-up, a cast), and cast lines from any heroes keep
 *   a few seconds apart; an ultimate speaks almost always;
 * - when one batch of events offers several lines, the player's own action (hiring, placing) wins.
 */

export type Bark = 'hired' | 'placed' | 'levelUp' | 'cast';

export const BARKS: Record<Bark, { chance: number; cooldown: number }> = {
  hired: { chance: 1, cooldown: 4 },
  placed: { chance: 1, cooldown: 20 },
  levelUp: { chance: 0.5, cooldown: 40 },
  cast: { chance: 0.3, cooldown: 18 },
};
/** An ultimate's cast line. */
export const ULTIMATE_BARK = { chance: 0.9, cooldown: 8 };
/** Seconds of quiet after a line before the next may start. */
export const BARK_GAP = 0.6;
/** Seconds between two cast lines of any heroes (an ultimate ignores it). */
export const CAST_GAP = 5;
/** How long a line is taken to last until the engine reports its real length. */
const ASSUMED_LENGTH = 2;

export interface BarkRequest {
  heroId: string;
  bark: Bark;
  ultimate: boolean;
}

const ORDER: Record<Bark, number> = { hired: 0, placed: 1, cast: 2, levelUp: 3 };

/** What each event of a batch would have a hero say, before any rule. */
export function barksFor(events: readonly SimEvent[], lookup: AudioLookup): BarkRequest[] {
  const out: BarkRequest[] = [];
  for (const e of events) {
    switch (e.type) {
      case 'heroBought':
        out.push({ heroId: e.heroId, bark: 'hired', ultimate: false });
        break;
      case 'heroPlaced': {
        // A move from one tile to another is not a new arrival.
        const heroId = e.fromBench ? lookup.heroDefId(e.heroUid) : undefined;
        if (heroId) out.push({ heroId, bark: 'placed', ultimate: false });
        break;
      }
      case 'levelUp': {
        const heroId = lookup.heroDefId(e.heroUid);
        if (heroId) out.push({ heroId, bark: 'levelUp', ultimate: false });
        break;
      }
      case 'abilityCast': {
        const heroId = lookup.heroDefId(e.heroUid);
        if (heroId) out.push({ heroId, bark: 'cast', ultimate: lookup.talentKind(e.talentId) === 'ultimate' });
        break;
      }
      default:
        break;
    }
  }
  return out;
}

export const barkCue = (heroId: string, bark: Bark): CueId | null => {
  const id = `voice.${heroId}.${bark}`;
  return isCueId(id) ? id : null;
};

export class VoiceDirector {
  private busyUntil = -Infinity;
  private lastCast = -Infinity;
  private readonly last = new Map<string, number>();

  constructor(private readonly random: () => number = Math.random) {}

  /** The one line to speak for these requests at `now` (seconds), or null. Call `spoke` once it plays. */
  pick(requests: readonly BarkRequest[], now: number): CueId | null {
    if (requests.length === 0 || now < this.busyUntil) return null;
    const ordered = [...requests].sort((a, b) => ORDER[a.bark] - ORDER[b.bark] || Number(b.ultimate) - Number(a.ultimate));
    for (const request of ordered) {
      const cue = barkCue(request.heroId, request.bark);
      if (!cue) continue;
      const rule = request.bark === 'cast' && request.ultimate ? ULTIMATE_BARK : BARKS[request.bark];
      const key = `${request.heroId}.${request.bark}`;
      if (now - (this.last.get(key) ?? -Infinity) < rule.cooldown) continue;
      if (request.bark === 'cast' && !request.ultimate && now - this.lastCast < CAST_GAP) continue;
      if (this.random() >= rule.chance) continue;
      this.last.set(key, now);
      if (request.bark === 'cast') this.lastCast = now;
      this.busyUntil = now + ASSUMED_LENGTH + BARK_GAP;
      return cue;
    }
    return null;
  }

  /** The picked line started at `now` and lasts `seconds`. */
  spoke(now: number, seconds: number): void {
    this.busyUntil = now + seconds + BARK_GAP;
  }

  reset(): void {
    this.busyUntil = -Infinity;
    this.lastCast = -Infinity;
    this.last.clear();
  }
}
