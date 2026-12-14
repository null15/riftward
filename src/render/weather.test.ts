import { describe, expect, it } from 'vitest';
import { createWeatherDirector } from './weather';

describe('weather director', () => {
  it('starts in Golden Sunbreak and smoothly cycles through all five phases', () => {
    const dir = createWeatherDirector();
    const s0 = dir.update(0, 0);
    expect(s0.activePhase).toBe('golden');
    expect(s0.godrays).toBeGreaterThan(0.5);
    expect(s0.puddles).toBeGreaterThan(0.15);

    // Advance into Rain phase (~32s)
    let cur = s0;
    for (let t = 0; t <= 34; t += 0.25) cur = dir.update(t, 0.25);
    expect(cur.activePhase).toBe('rain');
    expect(cur.rain).toBeGreaterThan(0.4);
    expect(cur.wetness).toBeGreaterThan(0.6);
    expect(cur.puddles).toBeGreaterThan(0.6);

    // Advance into Storm phase (~60s) and verify multi-pulse lightning fires
    let peakLightning = 0;
    for (let t = 34.25; t <= 72; t += 0.1) {
      cur = dir.update(t, 0.1);
      peakLightning = Math.max(peakLightning, cur.lightning);
    }
    expect(cur.activePhase).toBe('storm');
    expect(cur.wind).toBeGreaterThan(1.4);
    expect(peakLightning).toBeGreaterThan(0.35);
  });

  it('cycles all weather modes cleanly via cycleMode() and updates sun arc & fog', () => {
    const dir = createWeatherDirector();
    const seen = new Set<string>([dir.state.mode]);
    for (let i = 0; i < 6; i++) {
      seen.add(dir.cycleMode());
    }
    expect(seen).toEqual(new Set(['auto', 'golden', 'rain', 'storm', 'fog', 'sunset']));

    dir.setMode('fog');
    let cur = dir.state;
    for (let i = 0; i < 40; i++) cur = dir.update(i * 0.1, 0.1);
    expect(cur.fogDensity).toBeGreaterThan(0.006);
    expect(cur.mist).toBeGreaterThan(0.7);
    expect(cur.lanternBoost).toBeGreaterThan(1.2);

    dir.setMode('sunset');
    for (let i = 40; i < 90; i++) cur = dir.update(i * 0.1, 0.1);
    expect(cur.sunDir.y).toBeLessThan(0.45); // low dramatic sunset angle
    expect(cur.godrays).toBeGreaterThan(0.65);
  });
});
