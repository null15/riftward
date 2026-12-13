import { forwardRef, useEffect, useState, type ReactNode } from 'react';
import { stageSize } from './camp';
import { hudZoom } from './scale';
import './camp.css';

/**
 * The stage the camp and Settings are drawn on (ask A56): the mockup's frame in its own units, 1080 tall and at least
 * 1728 wide, zoomed to fill the window (`stageSize`). It sits in the HUD layer, which is already zoomed by
 * `hudZoom`, so it zooms by what is left. Measured on resize only, never per frame.
 */
export interface Stage {
  /** Stage size in units, and CSS pixels per unit on screen. */
  w: number;
  h: number;
  scale: number;
  /** The zoom on top of the HUD layer's. */
  zoom: number;
}

const measure = (): Stage => {
  const { scale, w, h } = stageSize(window.innerWidth, window.innerHeight);
  return { scale, w, h, zoom: scale / hudZoom(window.innerHeight) };
};

export function useStage(): Stage {
  const [stage, setStage] = useState(measure);
  useEffect(() => {
    const onResize = () => setStage(measure());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return stage;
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
