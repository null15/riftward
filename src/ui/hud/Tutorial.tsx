import { useEffect, useRef } from 'react';
import { useActions, useSection } from '@/ui/context';
import type { TipView } from '@/ui/store';

/** The element a tip points at, wherever it lives (HUD, or a building nameplate drawn by the renderer). */
function findAnchor(anchor: NonNullable<TipView['anchor']>): HTMLElement | null {
  const HUD_ANCHORS: Partial<Record<NonNullable<TipView['anchor']>, string>> = {
    start: '.hud .go .start',
    // The first hero's portrait: the roster column also holds the Builder and runs down the whole edge.
    roster: '.hud .roster .chip-btn:not(.builder-chip)',
    builder: '.hud .builder-chip',
    stash: '.hud .stash',
  };
  const selector = HUD_ANCHORS[anchor] ?? `.bld-tag[data-building="${anchor}"]`;
  const el = document.querySelector<HTMLElement>(selector);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 ? el : null;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** Layer pixels under the top bar (it ends at 58; the roster starts at 80). */
const TOP_BAR = 68;

/**
 * A first-run tip (src/app/tutorial.ts): a small plate with an arrow at the
 * thing it names, and a soft ring around that thing. Nameplates move with the
 * camera, so the plate follows its target every frame by writing styles
 * directly; React renders only when the tip changes (rule 6).
 */
export function TipCallout() {
  const tip = useSection('tip');
  const { dismissTip, skipTips } = useActions();
  const plate = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const id = tip?.id;
  const anchor = tip?.anchor ?? null;

  useEffect(() => {
    if (!id) return;
    let raf = 0;
    const place = () => {
      raf = requestAnimationFrame(place);
      const el = plate.current;
      const halo = ring.current;
      if (!el || !halo) return;
      // The HUD layer is scaled with CSS zoom; window pixels are divided by it to get layer pixels.
      const layer = el.closest<HTMLElement>('.hud');
      const zoom = Number.parseFloat(layer?.style.zoom || '1') || 1;
      const width = window.innerWidth / zoom;
      const height = window.innerHeight / zoom;
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const target = anchor ? findAnchor(anchor) : null;
      let x = width / 2 - w / 2;
      let y = 76;
      let side = 'none';
      let arrowX = w / 2;
      let arrowY = h / 2;
      if (target) {
        const r = target.getBoundingClientRect();
        const left = r.left / zoom;
        const top = r.top / zoom;
        const right = r.right / zoom;
        const bottom = r.bottom / zoom;
        const cx = (left + right) / 2;
        // Beside a target on the left edge (the roster), so the plate hides neither the top bar nor the
        // portraits under it. Otherwise below the target when it sits in the upper half and there is room,
        // or above it.
        if (right < width * 0.15) {
          x = right + 14;
          // Kept below the top bar, which the roster starts under.
          y = clamp((top + bottom) / 2 - h / 2, TOP_BAR, height - h - 8);
          arrowY = clamp((top + bottom) / 2 - y, 16, h - 16);
          side = 'right';
        } else if (top < height / 2 && bottom + 14 + h < height - 8) {
          y = bottom + 14;
          side = 'below';
        } else {
          y = top - 14 - h;
          side = 'above';
        }
        if (side !== 'right') {
          x = clamp(cx - w / 2, 8, width - w - 8);
          arrowX = clamp(cx - x, 16, w - 16);
        }
        halo.style.display = 'block';
        halo.style.transform = `translate(${left - 6}px, ${top - 6}px)`;
        halo.style.width = `${right - left + 12}px`;
        halo.style.height = `${bottom - top + 12}px`;
      } else {
        halo.style.display = 'none';
      }
      el.style.transform = `translate(${Math.round(x)}px, ${Math.round(clamp(y, 8, height - h - 8))}px)`;
      el.style.setProperty('--ax', `${Math.round(arrowX)}px`);
      el.style.setProperty('--ay', `${Math.round(arrowY)}px`);
      if (el.dataset.side !== side) el.dataset.side = side;
    };
    raf = requestAnimationFrame(place);
    return () => cancelAnimationFrame(raf);
  }, [id, anchor]);

  if (!tip) return null;
  return (
    <>
      <div ref={ring} className="tip-ring" aria-hidden="true" />
      <div ref={plate} className="plate pe tipcallout" role="status" aria-live="polite">
        <div className="tc-hd">
          <span className="cap">{tip.title}</span>
          <span className="sub num">
            {tip.step}/{tip.total}
          </span>
        </div>
        <p className="sub">{tip.text}</p>
        <div className="tc-ft">
          <button type="button" className="link" onClick={skipTips}>
            Skip tips
          </button>
          <button type="button" className="btn" onClick={dismissTip}>
            Got it
          </button>
        </div>
      </div>
    </>
  );
}
