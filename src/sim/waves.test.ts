import { describe, expect, it } from 'vitest';
import { CONTENT } from '../data';
import { buildMap, pointAt, tileKey } from './map';
import { buildWaves } from './waves';

describe('wave generation', () => {
  const waves = buildWaves(CONTENT, 2026);
  const curve = CONTENT.waves;
  const count = (n: number, id: string) => waves[n - 1]!.spawns.filter((s) => s.enemyId === id).length;

  it('builds 25 waves on the locked schedule', () => {
    expect(waves).toHaveLength(25);
    expect(waves.filter((w) => w.kind === 'elite').map((w) => w.number)).toEqual([5, 15]);
    expect(waves.filter((w) => w.kind === 'boss').map((w) => w.number)).toEqual([10, 20]);
    expect(waves.filter((w) => w.kind === 'final').map((w) => w.number)).toEqual([25]);
    for (const n of [5, 15]) expect(count(n, curve.eliteId)).toBe(1);
    for (const n of [10, 20]) expect(count(n, curve.bossId)).toBe(1);
    expect(count(25, curve.finalBossId)).toBe(1);
    expect(count(7, curve.eliteId) + count(7, curve.bossId)).toBe(0);
  });

  it('puts the elite in the middle of its wave and keeps spawns sorted', () => {
    const spawns = waves[4]!.spawns;
    const eliteIndex = spawns.findIndex((s) => s.enemyId === curve.eliteId);
    expect(eliteIndex).toBeGreaterThan(0);
    expect(eliteIndex).toBeLessThan(spawns.length - 1);
    for (const w of waves) {
      for (let i = 1; i < w.spawns.length; i++) expect(w.spawns[i]!.t).toBeGreaterThanOrEqual(w.spawns[i - 1]!.t);
    }
  });

  it('gets harder and respects minWave', () => {
    expect(waves[24]!.hpMult).toBeGreaterThan(waves[0]!.hpMult);
    expect(waves[11]!.spawns.length).toBeGreaterThan(waves[0]!.spawns.length);
    const firstUse = new Map<string, number>();
    for (const w of waves) for (const s of w.spawns) if (!firstUse.has(s.enemyId)) firstUse.set(s.enemyId, w.number);
    for (const e of CONTENT.enemies.filter((x) => x.kind === 'regular')) {
      const first = firstUse.get(e.id);
      if (first !== undefined) expect(first).toBeGreaterThanOrEqual(e.minWave);
    }
  });

  it('is deterministic per seed', () => {
    expect(buildWaves(CONTENT, 2026)).toEqual(waves);
    expect(buildWaves(CONTENT, 2027)).not.toEqual(waves);
  });
});

describe('map', () => {
  const map = buildMap(CONTENT.map);

  it('is the 40 x 28 jam map with one continuous path', () => {
    expect(map.def).toMatchObject({ cols: 40, rows: 28 });
    expect(map.length).toBe(104); // 105 path cells
    expect(pointAt(map, 0, { x: 0, y: 0 })).toEqual({ x: 0.5, y: 4.5 }); // rift on the west edge
    expect(pointAt(map, map.length, { x: 0, y: 0 })).toEqual({ x: 36.5, y: 10.5 }); // citadel core
    expect(pointAt(map, 12.5, { x: 0, y: 0 })).toEqual({ x: 12.5, y: 5 }); // half a cell into the first turn
    expect(pointAt(map, -5, { x: 0, y: 0 })).toEqual({ x: 0.5, y: 4.5 });
    expect(pointAt(map, 999, { x: 0, y: 0 })).toEqual({ x: 36.5, y: 10.5 });
    expect(map.pathTiles.size).toBe(105); // the path never crosses itself
  });

  it('only allows building next to the path', () => {
    expect(map.buildTiles.has(tileKey(map.def, 11, 5))).toBe(true); // inside the first corner
    expect(map.buildTiles.has(tileKey(map.def, 5, 4))).toBe(false); // path
    expect(map.buildTiles.has(tileKey(map.def, 15, 12))).toBe(false); // two cells from any path
    expect(map.buildTiles.has(tileKey(map.def, 39, 27))).toBe(false); // far corner
    for (const key of map.buildTiles) expect(map.pathTiles.has(key)).toBe(false);
  });

  it('rejects a path with a gap', () => {
    expect(() => buildMap({ id: 'broken', cols: 5, rows: 5, path: [[0, 0], [2, 0]] })).toThrow(/not neighbours/);
  });
});
