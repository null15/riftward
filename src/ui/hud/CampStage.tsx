import { forwardRef, useEffect, useState, type ReactNode } from 'react';
import { useSection } from '@/ui/context';
import { stageSize } from './camp';
import { layerZoom } from './scale';
import './camp.css';

/**
 * The stage the camp and Settings are drawn on (ask A56): the mockup's frame in its own units, 1080 tall and at least
 * 1728 wide, zoomed to fill the window (`stageSize`). It sits in the HUD layer, which is already zoomed by
 * `layerZoom`, so it zooms by what is left. Window dimensions are measured on resize only, never per frame; the zoom
 * ratio updates synchronously with `settings.uiScale` so Settings never shifts while dragging the UI scale slider.
 */
export interface Stage {
  /** Stage size in units, and CSS pixels per unit on screen. */
  w: number;
  h: number;
  scale: number;
  /** The zoom on top of the HUD layer's. */
  zoom: number;
}

export function useStage(): Stage {
  const menu = useSection('menu');
  const [win, setWin] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }));
  useEffect(() => {
    const onResize = () => setWin({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const { scale, w, h } = stageSize(win.width, win.height);
  return { scale, w, h, zoom: scale / layerZoom(win.height, menu.settings.uiScale, menu.title) };
}

/** The stage's box. Its class `camp` carries the skin (camp.css) and the five type steps at the mockup's sizes. */
export const CampStage = forwardRef<HTMLDivElement, { stage: Stage; className?: string; children: ReactNode; label: string }>(function CampStage(
  { stage, className, children, label },
  ref,
) {
  return (
    <div
      ref={ref}
      className={`camp pe ${className ?? ''}`}
      role="region"
      aria-label={label}
      tabIndex={-1}
      style={{ width: `${stage.w}px`, height: `${stage.h}px`, zoom: stage.zoom }}
    >
      {children}
    </div>
  );
});
