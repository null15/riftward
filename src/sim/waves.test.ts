import { describe, expect, it } from 'vitest';
import { CONTENT } from '../data';
import { tierHpMult } from './adventure';
import { buildMap, pointAt, tileKey } from './map';
import { buildWaves, spawnHp } from './waves';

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

  it('gives early regulars more HP, fading out by wave `until`; elites and bosses keep the plain curve', () => {
    const { start, until } = curve.regularHp;
    expect(start).toBeGreaterThan(1);
    const slime = CONTENT.enemies.find((e) => e.id === 'rift-slime')!;
    const knight = CONTENT.enemies.find((e) => e.id === curve.eliteId)!;
    // Wave 1 on Adventure 1: the boost replaces the smaller tier multiplier.
    expect(waves[0]!.regularHpMult).toBeCloseTo(start);
    expect(spawnHp(slime, waves[0]!)).toBe(Math.round(slime.hp * start));
    expect(spawnHp(knight, waves[4]!)).toBe(Math.round(knight.hp * waves[4]!.hpMult));
    for (let n = 1; n < until; n++) expect(waves[n - 1]!.regularHpMult).toBeGreaterThan(waves[n - 1]!.hpMult);
    for (let n = until; n <= 25; n++) expect(waves[n - 1]!.regularHpMult).toBeCloseTo(waves[n - 1]!.hpMult);
    // Regular HP still rises every wave, through the fade.
    for (let n = 1; n < 25; n++) expect(waves[n]!.regularHpMult).toBeGreaterThan(waves[n - 1]!.regularHpMult);
  });

  it('does not stack the early boost with the Adventure tier: the larger applies', () => {
    const { start, until } = curve.regularHp;
    for (const tier of [1, 3, CONTENT.adventure.maxTier]) {
      for (const w of buildWaves(CONTENT, 2026, tier)) {
        const t = tierHpMult(CONTENT, tier, w.number);
        const boost = 1 + (start - 1) * Math.max(0, 1 - (w.number - 1) / (until - 1));
        expect(w.regularHpMult).toBeCloseTo((w.hpMult / t) * Math.max(t, boost));
      }
    }
    // Every tier opens with the same wave-1 mobs.
    expect(buildWaves(CONTENT, 2026, CONTENT.adventure.maxTier)[0]!.regularHpMult).toBeCloseTo(waves[0]!.regularHpMult);
  });

  it('is deterministic per seed', () => {
    expect(buildWaves(CONTENT, 2026)).toEqual(waves);
    expect(buildWaves(CONTENT, 2027)).not.toEqual(waves);
  });
});

describe('map', () => {
  const map = buildMap(CONTENT.map);

  it('is the 17 x 12 jam map with one continuous road, two cells wide', () => {
    expect(map.def).toMatchObject({ cols: 17, rows: 12, pathWidth: 2 });
    expect(map.length).toBe(42); // 43 road squares
    expect(pointAt(map, 0, { x: 0, y: 0 })).toEqual({ x: 2, y: 1 }); // rift in the north-west corner
    expect(pointAt(map, map.length, { x: 0, y: 0 })).toEqual({ x: 14, y: 9 }); // core
    expect(pointAt(map, 6.5, { x: 0, y: 0 })).toEqual({ x: 2.5, y: 7 }); // half a cell into the first turn
    expect(pointAt(map, -5, { x: 0, y: 0 })).toEqual({ x: 2, y: 1 });
    expect(pointAt(map, 999, { x: 0, y: 0 })).toEqual({ x: 14, y: 9 });
    expect(map.pathTiles.size).toBe(88); // no two stretches of road touch
  });

  it('allows building anywhere on the lawn and nowhere else', () => {
    expect(map.buildTiles.size).toBe(52);
    expect(map.buildTiles.has(tileKey(map.def, 3, 2))).toBe(true); // inside the western U
    expect(map.buildTiles.has(tileKey(map.def, 9, 3))).toBe(true); // between two stretches of road
    expect(map.buildTiles.has(tileKey(map.def, 2, 3))).toBe(false); // road
    expect(map.buildTiles.has(tileKey(map.def, 0, 3))).toBe(false); // rough ground beside the road
    expect(map.buildTiles.has(tileKey(map.def, 16, 11))).toBe(false); // far corner
    for (const key of map.buildTiles) expect(map.pathTiles.has(key)).toBe(false);
  });

  it('lets a map without build areas build on every cell that touches the road', () => {
    const open = buildMap({ id: 'open', cols: 5, rows: 3, path: [[0, 1], [1, 1], [2, 1]] });
    expect(open.buildTiles.has(tileKey(open.def, 3, 0))).toBe(true); // diagonal neighbour
    expect(open.buildTiles.has(tileKey(open.def, 4, 1))).toBe(false); // two cells away
  });

  it('leaves the road out of a build area', () => {
    const lawn = buildMap({ id: 'lawn', cols: 5, rows: 3, path: [[0, 1], [1, 1]], buildAreas: [[0, 0, 4, 2]] });
    expect(lawn.buildTiles.size).toBe(13);
    expect(lawn.buildTiles.has(tileKey(lawn.def, 1, 1))).toBe(false);
    expect(() => buildMap({ id: 'bad', cols: 5, rows: 3, path: [[0, 1], [1, 1]], buildAreas: [[3, 0, 5, 2]] })).toThrow(/outside the grid/);
  });

  it('keeps buildings off the road, the lawn and the edge of the map', () => {
    const town = { id: 'town', cols: 6, rows: 4, path: [[0, 1], [1, 1]] as [number, number][], buildAreas: [[0, 2, 1, 2]] as [number, number, number, number][] };
    expect(() => buildMap({ ...town, buildings: [{ id: 'inn', col: 3, row: 2, cols: 2, rows: 2 }] })).not.toThrow();
    expect(() => buildMap({ ...town, buildings: [{ id: 'inn', col: 1, row: 1, cols: 2, rows: 2 }] })).toThrow(/building inn covers cell 1,1/);
    expect(() => buildMap({ ...town, buildings: [{ id: 'inn', col: 5, row: 2, cols: 2, rows: 2 }] })).toThrow(/outside the grid/);
  });

  it('widens the road to the south-east of the path cells', () => {
    const wide = buildMap({ id: 'wide', cols: 6, rows: 4, pathWidth: 2, path: [[0, 1], [1, 1], [2, 1]] });
    expect(wide.points[0]).toEqual({ x: 1, y: 2 });
    expect(wide.pathTiles.size).toBe(8); // columns 0 to 3, rows 1 and 2
    expect(wide.buildTiles.has(tileKey(wide.def, 4, 0))).toBe(true); // touches the wide road
    expect(() => buildMap({ id: 'bad', cols: 6, rows: 4, pathWidth: 2, path: [[4, 1], [5, 1]] })).toThrow(/outside the grid/);
  });

  it('rejects a path with a gap', () => {
    expect(() => buildMap({ id: 'broken', cols: 5, rows: 5, path: [[0, 0], [2, 0]] })).toThrow(/not neighbours/);
  });
});
