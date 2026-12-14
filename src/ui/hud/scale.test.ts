import { describe, expect, it } from 'vitest';
import {
  HUD_LEGACY_SCALE,
  UI_SCALE_DEFAULT,
  UI_SCALE_MAX,
  UI_SCALE_MIN,
  clampUiScale,
  hudZoom,
  layerZoom,
  legacyHudZoom,
} from './scale';

describe('in-game HUD scale', () => {
  it('shrinks default 1.0x from the legacy baseline so 1.3x restores the exact old size', () => {
    for (const h of [640, 720, 860, 1080, 1440, 2160]) {
      expect(hudZoom(h, HUD_LEGACY_SCALE)).toBeCloseTo(legacyHudZoom(h), 10);
      expect(hudZoom(h, UI_SCALE_DEFAULT)).toBeCloseTo(legacyHudZoom(h) / 1.3, 10);
      expect(hudZoom(h)).toBeCloseTo(hudZoom(h, 1), 10);
    }
  });

  it('clamps uiScale to [0.5, 1.5] on 0.05 steps and falls back to 1.0 on invalid input', () => {
    expect(clampUiScale(0.2)).toBe(UI_SCALE_MIN);
    expect(clampUiScale(2.5)).toBe(UI_SCALE_MAX);
    expect(clampUiScale(1.3)).toBe(1.3);
    expect(clampUiScale(1.03)).toBe(1.05);
    expect(clampUiScale(Number.NaN)).toBe(UI_SCALE_DEFAULT);
    expect(clampUiScale(Number.POSITIVE_INFINITY)).toBe(UI_SCALE_DEFAULT);
  });

  it('keeps the title screen on legacy zoom while applying uiScale in-game', () => {
    expect(layerZoom(1080, 1.0, true)).toBe(legacyHudZoom(1080));
    expect(layerZoom(1080, 0.5, true)).toBe(legacyHudZoom(1080));
    expect(layerZoom(1080, 1.0, false)).toBe(hudZoom(1080, 1.0));
    expect(layerZoom(1080, 1.3, false)).toBeCloseTo(legacyHudZoom(1080), 10);
  });
});
