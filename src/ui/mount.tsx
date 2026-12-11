import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Hud, type HudProps } from '@/ui/Hud';

/** Mounts the React HUD into `container`, layered over the canvas. */
export function mountHud(container: HTMLElement, props: HudProps): void {
  createRoot(container).render(
    <StrictMode>
      <Hud {...props} />
    </StrictMode>,
  );
}
