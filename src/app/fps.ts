/**
 * The frame-rate readout (owner, 2026-12-12: "I cant see my FPS", ask A01).
 * Plain DOM, written twice a second from real requestAnimationFrame intervals
 * (rule 6: React never renders per frame). On by default; F2 hides and shows
 * it, and the choice is kept under `riftward.fps`. It can be dragged anywhere
 * (ask A36); its place is kept under `riftward.fps.pos` as a share of the
 * window, and a double-click puts it back in its corner.
 */

const KEY = 'riftward.fps';
const POS_KEY = 'riftward.fps.pos';

interface Place {
  /** Left and top edges as a share of the parent's width and height. */
  x: number;
  y: number;
}

function storedPlace(): Place | null {
  try {
    const raw = localStorage.getItem(POS_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Place;
    return Number.isFinite(p.x) && Number.isFinite(p.y) ? p : null;
  } catch {
    return null;
  }
}

function savePlace(place: Place | null): void {
  try {
    if (place) localStorage.setItem(POS_KEY, JSON.stringify(place));
    else localStorage.removeItem(POS_KEY);
  } catch {
    // storage blocked: the place lasts for this visit only
  }
}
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
  el.title = 'Frames per second, and the slowest frame in the last half second. Drag to move, double-click to reset, F2 hides it.';
  parent.appendChild(el);

  // Dragging (ask A36). The place is a share of the parent, so it holds through a resize.
  let place = storedPlace();
  const apply = () => {
    if (!place) {
      el.style.left = el.style.top = el.style.right = el.style.bottom = '';
      return;
    }
    const maxX = Math.max(0, parent.clientWidth - el.offsetWidth);
    const maxY = Math.max(0, parent.clientHeight - el.offsetHeight);
    el.style.left = `${Math.round(Math.min(maxX, Math.max(0, place.x * parent.clientWidth)))}px`;
    el.style.top = `${Math.round(Math.min(maxY, Math.max(0, place.y * parent.clientHeight)))}px`;
    el.style.right = el.style.bottom = 'auto';
  };
  apply();
  window.addEventListener('resize', apply);
  el.addEventListener('pointerdown', (down) => {
    if (down.button !== 0) return;
    down.preventDefault();
    down.stopPropagation();
    el.setPointerCapture(down.pointerId);
    el.classList.add('dragging');
    const box = el.getBoundingClientRect();
    const host = parent.getBoundingClientRect();
    const dx = down.clientX - box.left;
    const dy = down.clientY - box.top;
    const move = (e: PointerEvent) => {
      place = { x: (e.clientX - dx - host.left) / Math.max(1, host.width), y: (e.clientY - dy - host.top) / Math.max(1, host.height) };
      apply();
    };
    const up = () => {
      el.classList.remove('dragging');
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      savePlace(place);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  });
  el.addEventListener('dblclick', (e) => {
    e.stopPropagation();
    place = null;
    savePlace(null);
    apply();
  });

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
        el.textContent = `${fps} fps  ${Math.round(worst)} ms`;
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
