import { og } from '@opengamehq/sdk';

/**
 * OpenGame's platform hooks (DESIGN.md section 1, "Time to playable").
 *
 * The game never waits on the platform: review runs offline and the game must
 * also run outside OpenGame, so nothing here is awaited and every call is
 * guarded. Outside an OpenGame frame the SDK uses its local mock and fetches
 * nothing.
 */
export function startPlatform(): void {
  try {
    void og.init().catch(() => undefined);
  } catch {
    // No platform: the game plays the same.
  }
}

let readySent = false;

/**
 * Reports the first playable frame, once: the first frame of a run drawn with
 * the title and the camp gone, when the player can act on the battlefield.
 * OpenGame measures time to playable up to this call; without it, it guesses
 * from when the frame stops changing, and the title's key art never stops.
 */
export function reportPlayable(): void {
  if (readySent) return;
  readySent = true;
  try {
    og.ready();
  } catch {
    // No platform: nothing to report to.
  }
}
