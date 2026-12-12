import { type Camera, Vector3 } from 'three';

/**
 * Text that floats up from the battlefield: critical hits, ability damage, gold
 * from kills, level ups, cast names and lost lives. Each is a DOM element in a
 * layer over the canvas, so it uses the HUD's typeface and stays crisp at any
 * pixel ratio. Elements come from a fixed pool and move by transform only.
 * Ordinary hits show no number: the hit flash and the health bar carry them,
 * and a number for every hit buries the ones that matter.
 */
export type FloaterKind = 'crit' | 'ability' | 'gold' | 'level' | 'cast' | 'leak' | 'drop';

export interface Floaters {
  /** Shows text rising from a world position. `color` overrides the kind's colour (cast names use the hero's). */
  pop(at: Vector3, text: string, kind: FloaterKind, color?: string): void;
  /** Flashes the screen edges red once, for a leak. */
  alarm(): void;
  update(dt: number, camera: Camera, width: number, height: number): void;
  dispose(): void;
}

const POOL = 48;

interface Style {
  size: number;
  color: string;
  weight: number;
  /** Seconds on screen. */
  life: number;
  /** Pixels risen over the whole life. */
  rise: number;
}

const STYLES: Record<FloaterKind, Style> = {
  crit: { size: 22, color: '#ffb14d', weight: 800, life: 0.8, rise: 46 },
  ability: { size: 18, color: '#9fe6ff', weight: 800, life: 0.8, rise: 40 },
  gold: { size: 15, color: '#ffd66b', weight: 800, life: 0.9, rise: 34 },
  level: { size: 17, color: '#ffe9a8', weight: 800, life: 1.3, rise: 40 },
  cast: { size: 15, color: '#ffffff', weight: 700, life: 1.1, rise: 30 },
  leak: { size: 24, color: '#ff5468', weight: 800, life: 1.1, rise: 44 },
  // An item a killed enemy dropped: its name in its rarity's colour, held a little longer than gold.
  drop: { size: 16, color: '#e3e8ec', weight: 800, life: 1.6, rise: 38 },
};

interface Floater {
  el: HTMLDivElement;
  pos: Vector3;
  style: Style;
  age: number;
  /** Small sideways drift so numbers from one burst do not stack on one line. */
  drift: number;
  live: boolean;
  /** Born order, to reuse the oldest when the pool is full. */
  born: number;
}

export function createFloaters(container: HTMLElement): Floaters {
  const layer = document.createElement('div');
  layer.className = 'fx-floaters';
  layer.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;contain:strict';
  container.appendChild(layer);

  const vignette = document.createElement('div');
  vignette.style.cssText =
    'position:absolute;inset:0;pointer-events:none;opacity:0;box-shadow:inset 0 0 140px 36px rgba(255,40,64,0.55);will-change:opacity';
  layer.appendChild(vignette);
  let alarmLeft = 0;

  const pool: Floater[] = [];
  for (let i = 0; i < POOL; i++) {
    const el = document.createElement('div');
    el.style.cssText =
      "position:absolute;left:0;top:0;white-space:nowrap;font-family:'Mulish HUD',system-ui,sans-serif;" +
      'font-variant-numeric:lining-nums tabular-nums;letter-spacing:0.01em;display:none;will-change:transform,opacity;' +
      'transform-origin:50% 100%;' +
      'text-shadow:0 1px 0 #000,0 0 3px rgba(0,0,0,0.9),0 0 8px rgba(0,0,0,0.6)';
    layer.appendChild(el);
    pool.push({ el, pos: new Vector3(), style: STYLES.gold, age: 0, drift: 0, live: false, born: 0 });
  }
  let born = 0;
  /** The HUD's scale: text grows with the window height, from 1 at 860 px to 1.5. */
  let ui = 1;
  const projected = new Vector3();

  return {
    pop(at, text, kind, color) {
      let f = pool.find((x) => !x.live);
      if (!f) f = pool.reduce((a, b) => (b.born < a.born ? b : a));
      const style = STYLES[kind];
      f.live = true;
      f.born = born++;
      f.pos.copy(at);
      f.style = style;
      f.age = 0;
      f.drift = (Math.random() - 0.5) * 24;
      f.el.textContent = text;
      f.el.style.color = color ?? style.color;
      f.el.style.fontWeight = String(style.weight);
      f.el.style.fontSize = `${Math.round(style.size * ui)}px`;
      // Hidden until the next update places it, so it never flashes at the corner.
      f.el.style.opacity = '0';
      f.el.style.display = 'block';
    },

    alarm() {
      alarmLeft = 0.7;
    },

    update(dt, camera, width, height) {
      ui = Math.min(1.5, Math.max(1, height / 860));
      for (const f of pool) {
        if (!f.live) continue;
        f.age += dt;
        const k = f.age / f.style.life;
        if (k >= 1) {
          f.live = false;
          f.el.style.display = 'none';
          continue;
        }
        projected.copy(f.pos).project(camera);
        if (projected.z > 1) {
          f.el.style.opacity = '0';
          continue;
        }
        const ease = 1 - (1 - k) ** 2;
        const x = ((projected.x + 1) / 2) * width + f.drift * ease;
        const y = ((1 - projected.y) / 2) * height - f.style.rise * ui * ease;
        // A quick overshoot on arrival makes a crit land like a hit.
        const pop = k < 0.12 ? 0.7 + (k / 0.12) * 0.5 : 1.2 - Math.min(0.2, (k - 0.12) * 1.2);
        // Transform only: changing the font size every frame would lay the text out again.
        f.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-100%) scale(${pop.toFixed(3)})`;
        f.el.style.opacity = k > 0.65 ? ((1 - k) / 0.35).toFixed(2) : '1';
      }
      if (alarmLeft > 0) {
        alarmLeft = Math.max(0, alarmLeft - dt);
        vignette.style.opacity = (alarmLeft / 0.7).toFixed(2);
      }
    },

    dispose() {
      layer.remove();
    },
  };
}
