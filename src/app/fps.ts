/**
 * The frame-rate readout (owner, 2026-12-12: "I cant see my FPS", ask A01).
 * Plain DOM, written twice a second from real requestAnimationFrame intervals
 * (rule 6: React never renders per frame). On by default; F2 hides and shows
 * it, and the choice is kept under `riftward.fps`.
 */

const KEY = 'riftward.fps';
const WINDOW_MS = 500;

export interface FpsMeter {
  /** Call once per animation frame with its timestamp. */
  tick(now: number): void;
  toggle(): void;
  /** The readout is on. */
  readonly shown: boolean;
}

function stored(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

export function createFpsMeter(parent: HTMLElement): FpsMeter {
  const el = document.createElement('div');
  el.className = 'fps-meter';
  el.setAttribute('aria-hidden', 'true');
  el.title = 'Frames per second, and the slowest frame in the last half second. F2 hides it.';
  parent.appendChild(el);

  let shown = stored();
  el.hidden = !shown;
  let windowStart = -1;
  let previous = -1;
  let frames = 0;
  let worst = 0;

  return {
    get shown() {
      return shown;
    },
    tick(now) {
      if (previous >= 0) worst = Math.max(worst, now - previous);
      previous = now;
      if (windowStart < 0) windowStart = now;
      frames++;
      const elapsed = now - windowStart;
      if (elapsed < WINDOW_MS) return;
      if (shown) {
        const fps = Math.round((frames * 1000) / elapsed);
        el.textContent = `${fps} fps · ${Math.round(worst)} ms`;
        el.dataset.tone = fps >= 55 ? 'good' : fps >= 45 ? 'ok' : 'low';
      }
      windowStart = now;
      frames = 0;
      worst = 0;
    },
    toggle() {
      shown = !shown;
      el.hidden = !shown;
      try {
        localStorage.setItem(KEY, shown ? 'on' : 'off');
      } catch {
        // storage blocked: the choice lasts for this visit only
      }
    },
  };
}
