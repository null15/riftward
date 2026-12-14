/**
 * The HUD layer's zoom for a window height.
 *
 * The legacy baseline was drawn for 860 px tall, never smaller, and up to 1.5 times on a tall screen (`legacyHudZoom`).
 * The in-game HUD is shrunk from that baseline by `/ 1.3` so the default `1.0x` UI scale is ~30% smaller and setting
 * UI scale to `1.3x` restores the exact previous size. The front title screen stays on `legacyHudZoom`, while the
 * Camp and Settings stage (`CampStage.tsx`) divides out whichever zoom the `.hud` layer is using so its 1080p frame
 * always fills the window cleanly.
 */

export const UI_SCALE_MIN = 0.5;
export const UI_SCALE_MAX = 1.5;
export const UI_SCALE_DEFAULT = 1;
export const UI_SCALE_STEP = 0.05;
/** Setting the UI scale to 1.3x restores the exact pre-shrink HUD size. */
export const HUD_LEGACY_SCALE = 1.3;

export const legacyHudZoom = (height: number): number => Math.min(1.5, Math.max(1, height / 860));

export const clampUiScale = (scale: number): number => {
  if (!Number.isFinite(scale)) return UI_SCALE_DEFAULT;
  const clamped = Math.min(UI_SCALE_MAX, Math.max(UI_SCALE_MIN, scale));
  return Math.round(clamped * 20) / 20;
};

export const hudZoom = (height: number, uiScale = UI_SCALE_DEFAULT): number =>
  (legacyHudZoom(height) / HUD_LEGACY_SCALE) * clampUiScale(uiScale);

export const layerZoom = (height: number, uiScale: number, titleOpen: boolean): number =>
  titleOpen ? legacyHudZoom(height) : hudZoom(height, uiScale);
