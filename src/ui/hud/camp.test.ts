import { describe, expect, it } from 'vitest';
import {
  DOSSIER,
  MARGIN,
  PANEL,
  clearTipTop,
  dossierRect,
  pillars,
  project,
  roadPoints,
  sectionLayout,
  settingsFlag,
  spreadTags,
  stageSize,
  stopTipBox,
  type Camera,
  type Rect,
  type Section,
  type StopState,
} from './camp';

/**
 * The camp's projection is the mockup's CSS 3D, done by hand (ask A56). These are the points the mockup's own page
 * measured with the browser (`docs/mockups/hud7/frames/v10-*.html`, 1920 x 1080): the Ward, Adventures 1 to 10 and
 * the rift, each with its local scale.
 */
const REF: Record<string, { cam: number[]; pts: number[][] }> = {
  adventure: { cam: [990, 560, 1, 45], pts: [[1001.5, 915.1, 1.154], [843.8, 906.6, 1.151], [673.8, 858.3, 1.13], [473.1, 819.8, 1.113], [388.4, 719.6, 1.069], [288.8, 627.8, 1.03], [343.5, 523.7, 0.984], [392.9, 426.6, 0.942], [546.0, 353.9, 0.91], [729.5, 305.7, 0.889], [927.7, 269.1, 0.874], [1145.3, 279.6, 0.878]] },
  runes: { cam: [960, 178, 0.85, 74, 90], pts: [[588.9, 180.3, 0.853], [613.5, 149.5, 0.813], [671.3, 118.3, 0.773], [719.1, 84.6, 0.73], [810.5, 68.2, 0.708], [896.3, 49.5, 0.684], [995.9, 53.2, 0.689], [1099.0, 56.8, 0.694], [1191.9, 80.6, 0.725], [1271.2, 115.8, 0.77], [1350.4, 161.7, 0.829], [1369.6, 222.2, 0.907]] },
  progress: { cam: [1462, 470, 0.55, 45], pts: [[1467.9, 652.6, 0.594], [1386.7, 648.5, 0.593], [1297.7, 625.0, 0.587], [1191.5, 606.0, 0.583], [1141.2, 555.1, 0.57], [1081.4, 506.8, 0.559], [1103.9, 449.9, 0.545], [1124.8, 394.6, 0.532], [1207.5, 351.9, 0.522], [1311.2, 322.8, 0.515], [1425.7, 300.4, 0.509], [1552.4, 306.8, 0.511]] },
  prestige: { cam: [930, 748, 0.64, 56], pts: [[937.1, 921.0, 0.711], [839.8, 917.1, 0.71], [734.0, 894.2, 0.7], [608.3, 875.9, 0.693], [551.6, 827.4, 0.673], [484.5, 782.0, 0.654], [514.6, 729.6, 0.632], [542.2, 679.5, 0.612], [639.3, 641.3, 0.596], [758.6, 615.7, 0.585], [888.8, 596.0, 0.577], [1032.5, 601.6, 0.58]] },
  records: { cam: [750, 540, 0.78, 45], pts: [[758.7, 807.9, 0.871], [639.6, 801.7, 0.869], [510.2, 766.2, 0.857], [356.6, 737.7, 0.847], [287.8, 662.6, 0.822], [206.6, 592.5, 0.798], [244.0, 511.6, 0.77], [278.2, 434.6, 0.744], [396.7, 376.0, 0.724], [541.8, 336.7, 0.711], [700, 306.6, 0.701], [874.5, 315.2, 0.704]] },
};

const cam = (c: number[]): Camera => ({ x: c[0]!, y: c[1]!, s: c[2]!, tilt: c[3]!, turn: c[4] ?? 0 });
const ROAD = roadPoints(10);
const inside = (r: Rect, x: number, y: number, pad = 0) => x > r.left - pad && x < r.left + r.width + pad && y > r.top - pad && y < r.top + r.height + pad;

describe('camp projection', () => {
  it('puts every road point where the mockup page measured it', () => {
    for (const [name, ref] of Object.entries(REF)) {
      ref.pts.forEach(([x, y, k], i) => {
        const p = project(cam(ref.cam), ROAD[i]![0], ROAD[i]![1]);
        expect(Math.abs(p.x - x!), `${name} ${i} x`).toBeLessThan(0.2);
        expect(Math.abs(p.y - y!), `${name} ${i} y`).toBeLessThan(0.2);
        expect(Math.abs(p.k - k!), `${name} ${i} k`).toBeLessThan(0.002);
      });
    }
  });

  it('gives each section the mockup camera on a 1920 x 1080 stage', () => {
    const MOCKUP: StopState[] = [...Array<StopState>(7).fill('cleared'), 'open', 'locked', 'locked'];
    const at = (s: Section) => sectionLayout(s, 1920, 1080, 1920 - 548, MOCKUP).camera;
    const near = (c: Camera, ref: number[]) => {
      expect(c.x).toBeCloseTo(ref[0]!, 0);
      expect(c.y).toBeCloseTo(ref[1]!, 0);
      expect(c.s).toBeCloseTo(ref[2]!, 2);
      expect(c.tilt).toBe(ref[3]);
      expect(c.turn).toBe(ref[4] ?? 0);
    };
    near(at('map'), REF.adventure!.cam);
    near(at('runes'), REF.runes!.cam);
    near(at('progress'), REF.progress!.cam);
    // Prestige sits 34 lower than the mockup, so a tall open pillar on stop 8 clears the panel.
    near(at('prestige'), [930, 782, 0.64, 56]);
    near(at('records'), REF.records!.cam);
  });

  it('fills the window by height down to 16:10, by width below it', () => {
    expect(stageSize(1920, 1080)).toEqual({ scale: 1, w: 1920, h: 1080 });
    expect(stageSize(1024, 640).w).toBeCloseTo(1728, 3);
    expect(stageSize(1024, 640).h).toBeCloseTo(1080, 3);
    expect(stageSize(3440, 1440).w).toBeCloseTo(2580, 3);
    expect(stageSize(1280, 1024).w).toBeCloseTo(1728, 3);
    expect(stageSize(1280, 1024).h).toBeGreaterThan(1080);
  });
});

// A played account (the mockup's: 7 cleared, 8 open), a fresh one and a full one, at 16:9, 16:10, 21:9 and 5:4.
const ACCOUNTS: StopState[][] = [
  [...Array<StopState>(7).fill('cleared'), 'open', 'locked', 'locked'],
  ['open', ...Array<StopState>(9).fill('locked')],
  Array<StopState>(10).fill('cleared'),
];
const STAGES = [stageSize(1920, 1080), stageSize(1440, 900), stageSize(3440, 1440), stageSize(1280, 1024)];

describe('camp layout', () => {

  it('keeps every pillar on the stage, clear of its section panel and above the rail', () => {
    for (const { w, h } of STAGES) {
      for (const section of ['map', 'runes', 'progress', 'prestige', 'records'] as Section[]) {
        for (const states of ACCOUNTS) {
          const lay = sectionLayout(section, w, h, w - 548, states);
          for (const p of pillars(lay.camera, ROAD, states, lay.mini)) {
            const where = `${section} ${Math.round(w)}x${Math.round(h)} stop ${p.tier}`;
            expect(p.x - p.r, where).toBeGreaterThan(0);
            expect(p.x + p.r, where).toBeLessThan(w);
            expect(p.top - p.r, where).toBeGreaterThan(0);
            expect(p.y, where).toBeLessThan(h - PANEL.rail.height - PANEL.rail.bottom);
            if (lay.panel) {
              expect(inside(lay.panel, p.x, p.y), `${where} foot`).toBe(false);
              expect(inside(lay.panel, p.x, p.top, p.r), `${where} head`).toBe(false);
            }
          }
        }
        const lay = sectionLayout(section, w, h);
        expect(lay.railX - (lay.railCompact ? PANEL.rail.compact : PANEL.rail.full) / 2).toBeGreaterThanOrEqual(MARGIN);
        expect(lay.railX + (lay.railCompact ? PANEL.rail.compact : PANEL.rail.full) / 2).toBeLessThanOrEqual(w - MARGIN);
      }
    }
  });

  it('stands the dossier inside the stage without covering any stop', () => {
    for (const { w, h } of STAGES) {
      const lay = sectionLayout('map', w, h);
      for (const states of ACCOUNTS) {
        const stops = pillars(lay.camera, ROAD, states);
        const box = dossierRect(lay.camera, ROAD, w, h, stops);
        expect(box.left).toBeGreaterThanOrEqual(MARGIN);
        expect(box.left + box.width).toBeLessThanOrEqual(w - MARGIN);
        expect(box.top).toBeGreaterThanOrEqual(124);
        expect(box.top + box.height).toBeLessThanOrEqual(h - PANEL.rail.height - PANEL.rail.bottom);
        if (w >= 1920) expect(box.width).toBe(DOSSIER.width);
        for (const p of stops) {
          expect(inside(box, p.x, p.top, p.r), `${Math.round(w)} stop ${p.tier} head`).toBe(false);
          expect(inside(box, p.x, p.y), `${Math.round(w)} stop ${p.tier} foot`).toBe(false);
        }
      }
    }
  });
});

describe('record tags', () => {
  const overlap = (a: Rect, b: Rect) => a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height;
  const lifted = (rs: Rect[]) => spreadTags(rs).map((l, i) => ({ ...rs[i]!, top: rs[i]!.top - l }));

  it('leaves tags that do not touch where they are', () => {
    expect(spreadTags([{ left: 0, top: 200, width: 100, height: 50 }, { left: 200, top: 200, width: 100, height: 50 }])).toEqual([0, 0]);
  });

  it('lifts a tag off its neighbour, or drops it below when the top margin is in the way', () => {
    const mid = lifted([{ left: 320, top: 195, width: 155, height: 56 }, { left: 465, top: 163, width: 152, height: 56 }]);
    expect(overlap(mid[0]!, mid[1]!)).toBe(false);
    expect(mid[1]!.top).toBeLessThan(163);
    const high = lifted([{ left: 0, top: 40, width: 100, height: 50 }, { left: 50, top: 30, width: 100, height: 50 }]);
    expect(overlap(high[0]!, high[1]!)).toBe(false);
    expect(high[1]!.top).toBeGreaterThanOrEqual(MARGIN);
  });
});

describe('first-clear tip', () => {
  it('stands beside its row when that hides no pillar head, and clear of every head when it would', () => {
    const lay = sectionLayout('progress', 1920, 1080);
    const states: StopState[] = ['open', ...Array<StopState>(9).fill('locked')];
    const stops = pillars(lay.camera, ROAD, states, lay.mini);
    const panel = lay.panel!;
    const box = { left: panel.left + panel.width + 24, width: 440, height: 220 };
    const covers = (top: number) => stops.some((p) => inside({ ...box, top }, p.x, p.top, p.r));
    const lo = MARGIN;
    const hi = 1080 - 134 - box.height;
    // Adventure 1's row is near the top of the panel, level with the far road.
    expect(covers(300)).toBe(true);
    const top = clearTipTop(300, box, stops, 1, lo, hi);
    expect(covers(top)).toBe(false);
    expect(top).toBeGreaterThanOrEqual(lo);
    expect(top).toBeLessThanOrEqual(hi);
    const free = clearTipTop(hi, box, stops, 1, lo, hi);
    if (!covers(hi)) expect(free).toBe(hi);
  });
});

describe('locked stop tip', () => {
  it('keeps every other head in sight on each stage, for the first locked stop of each account', () => {
    for (const { w, h } of STAGES) {
      const lay = sectionLayout('map', w, h);
      for (const states of ACCOUNTS) {
        const stops = pillars(lay.camera, ROAD, states);
        const p = stops.find((q) => q.state === 'locked');
        if (!p) continue;
        const dos = dossierRect(lay.camera, ROAD, w, h, stops);
        const box = stopTipBox(p, stops, { width: 300, height: 100 }, w, h, [dos]);
        const r = { left: box.left, top: box.top, width: 300, height: 100 };
        const gapTo = (x: number, y: number) => Math.hypot(x - Math.max(r.left, Math.min(x, r.left + r.width)), y - Math.max(r.top, Math.min(y, r.top + r.height)));
        for (const q of stops) if (q.tier !== p.tier) expect(gapTo(q.x, q.top), `${Math.round(w)} tip of ${p.tier} on ${q.tier}`).toBeGreaterThanOrEqual(q.r);
        expect(inside(r, p.x, p.top)).toBe(false);
      }
    }
  });
});

describe('Begin flag beside Settings', () => {
  it('hides no other head, on every stage and account', () => {
    for (const { w, h } of STAGES) {
      const lay = sectionLayout('map', w, h);
      for (const states of ACCOUNTS) {
        const stops = pillars(lay.camera, ROAD, states);
        const chosen = stops.filter((q) => q.state !== 'locked').at(-1)!;
        const r = settingsFlag(chosen, { width: 344, height: 64 }, w - MARGIN - 600, stops);
        const gapTo = (x: number, y: number) => Math.hypot(x - Math.max(r.left, Math.min(x, r.left + r.width)), y - Math.max(r.top, Math.min(y, r.top + r.height)));
        for (const q of stops) if (q.tier !== chosen.tier) expect(gapTo(q.x, q.top), `${Math.round(w)} flag of ${chosen.tier} on ${q.tier}`).toBeGreaterThanOrEqual(q.r);
        expect(r.left + r.width).toBeLessThanOrEqual(w - MARGIN - 600);
        expect(r.top + r.height).toBeLessThanOrEqual(h - PANEL.rail.height - PANEL.rail.bottom);
      }
    }
  });
});
