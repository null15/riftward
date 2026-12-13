/**
 * The HUD layer's zoom for a window height: drawn for 860 px tall, never smaller, and up to 1.5 times on a tall
 * screen (`Hud.tsx`). The camp and Settings stage (`CampStage.tsx`) zooms again inside it to fill the window by
 * height, so it divides by this.
 */
export const hudZoom = (height: number): number => Math.min(1.5, Math.max(1, height / 860));
