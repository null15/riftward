import { describe, expect, it } from 'vitest';
import { CONTENT } from '../data';
import { tierHpMult } from './adventure';
import { buildMap, pointAt, tileKey } from './map';
import type { WaveDef } from './types';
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

describe('random waves (ask A23)', () => {
  const curve = CONTENT.waves;
  /** A wave's make-up as text: each pack's kind, trait and count, in order. */
  const makeup = (w: WaveDef): string => {
    const packs: string[] = [];
    let last = '';
    let n = 0;
    for (const s of w.spawns) {
      const key = `${s.enemyId}${s.trait ? `+${s.trait}` : ''}`;
      if (key !== last && n > 0) {
        packs.push(`${n} ${last}`);
        n = 0;
      }
      last = key;
      n += 1;
    }
    if (n > 0) packs.push(`${n} ${last}`);
    return packs.sort().join(', ');
  };

  it('two runs rarely see the same wave from wave 3 on: kinds, mix and traits vary with the seed', () => {
    const runs = Array.from({ length: 40 }, (_, i) => buildWaves(CONTENT, 1000 + i));
    for (let n = 3; n <= 25; n++) {
      const seen = new Set(runs.map((r) => makeup(r[n - 1]!)));
      expect(seen.size, `wave ${n}`).toBeGreaterThanOrEqual(n === 3 ? 4 : 10);
    }
    // Wave 1 is always one pack of the first regular, so a new player can read it.
    for (const r of runs) expect(new Set(r[0]!.spawns.map((s) => s.enemyId)).size).toBe(1);
  });

  it('gives packs traits only from traitFromWave, only on kinds they fit, about traitChance of the time', () => {
    let packs = 0;
    let traited = 0;
    // Collected, then checked once: an expect per spawn makes this test slow.
    const wrong: string[] = [];
    const regular = new Set(CONTENT.enemies.filter((e) => e.kind === 'regular').map((e) => e.id));
    for (let seed = 1; seed <= 60; seed++) {
      for (const w of buildWaves(CONTENT, seed)) {
        const kinds = new Map<string, string | undefined>();
        for (const s of w.spawns) {
          if (!regular.has(s.enemyId)) continue;
          // One trait per pack: all enemies of a kind in a wave share it.
          if (kinds.has(s.enemyId) && kinds.get(s.enemyId) !== s.trait) wrong.push(`two traits on ${s.enemyId}, wave ${w.number}`);
          kinds.set(s.enemyId, s.trait);
          if (!s.trait) continue;
          if (w.number < curve.traitFromWave) wrong.push(`${s.trait} on wave ${w.number}`);
          if (!curve.traits.find((t) => t.id === s.trait)!.kinds.includes(s.enemyId)) wrong.push(`${s.trait} on ${s.enemyId}`);
        }
        if (w.number < curve.traitFromWave) continue;
        for (const trait of kinds.values()) {
          packs += 1;
          if (trait) traited += 1;
        }
      }
    }
    expect(wrong).toEqual([]);
    expect(traited / packs).toBeGreaterThan(curve.traitChance - 0.1);
    expect(traited / packs).toBeLessThan(curve.traitChance + 0.1);
  });

  it('keeps a trait pack on the threat budget: twice the cost, about half the count', () => {
    const hulking = curve.traits.find((t) => t.id === 'hulking')!;
    for (let seed = 1; seed <= 200; seed++) {
      const w = buildWaves(CONTENT, seed)[19]!;
      const pack = w.spawns.filter((s) => s.trait === hulking.id);
      if (pack.length === 0) continue;
      const def = CONTENT.enemies.find((e) => e.id === pack[0]!.enemyId)!;
      expect(spawnHp(def, w, hulking)).toBe(Math.round(def.hp * w.regularHpMult * hulking.hp!));
      return;
    }
    throw new Error('no Hulking pack on wave 20 in 200 seeds');
  });

  it('wave composition does not depend on the Adventure tier, only its size does', () => {
    const kinds = (w: WaveDef) => [...new Set(w.spawns.map((s) => `${s.enemyId}${s.trait ?? ''}`))].sort();
    const a = buildWaves(CONTENT, 77, 1);
    const b = buildWaves(CONTENT, 77, 6);
    for (let i = 0; i < a.length; i++) expect(kinds(b[i]!)).toEqual(kinds(a[i]!));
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

  it('allows a hero on any cell that is not road and not under a building', () => {
    // 17 by 12 cells, 88 of road, three buildings of 2 by 2.
    expect(map.buildTiles.size).toBe(17 * 12 - 88 - 12);
    expect(map.buildTiles.has(tileKey(map.def, 3, 2))).toBe(true); // inside the western U
    expect(map.buildTiles.has(tileKey(map.def, 9, 3))).toBe(true); // between two stretches of road
    expect(map.buildTiles.has(tileKey(map.def, 2, 3))).toBe(false); // road
    expect(map.buildTiles.has(tileKey(map.def, 0, 3))).toBe(true); // ground beside the road
    expect(map.buildTiles.has(tileKey(map.def, 16, 11))).toBe(true); // far corner
    expect(map.buildTiles.has(tileKey(map.def, 15, 2))).toBe(false); // the Tavern
    for (const key of map.buildTiles) expect(map.pathTiles.has(key)).toBe(false);
  });

  it('keeps buildings off the road, each other and the edge of the map', () => {
    const town = { id: 'town', cols: 6, rows: 4, path: [[0, 1], [1, 1]] as [number, number][] };
    expect(() => buildMap({ ...town, buildings: [{ id: 'inn', col: 3, row: 2, cols: 2, rows: 2 }] })).not.toThrow();
    expect(() => buildMap({ ...town, buildings: [{ id: 'inn', col: 1, row: 1, cols: 2, rows: 2 }] })).toThrow(/building inn covers cell 1,1/);
    expect(() =>
      buildMap({
        ...town,
        buildings: [
          { id: 'inn', col: 3, row: 2, cols: 2, rows: 2 },
          { id: 'mill', col: 4, row: 1, cols: 2, rows: 2 },
        ],
      }),
    ).toThrow(/building mill covers cell 4,2/);
    expect(() => buildMap({ ...town, buildings: [{ id: 'inn', col: 5, row: 2, cols: 2, rows: 2 }] })).toThrow(/outside the grid/);
    const inn = buildMap({ ...town, buildings: [{ id: 'inn', col: 3, row: 2, cols: 2, rows: 2 }] });
    expect(inn.buildTiles.has(tileKey(inn.def, 3, 2))).toBe(false);
    expect(inn.buildingTiles.has(tileKey(inn.def, 4, 3))).toBe(true);
  });

  it('starts the Builder off the road and the buildings', () => {
    const town = { id: 'town', cols: 6, rows: 4, path: [[0, 1], [1, 1]] as [number, number][], buildings: [{ id: 'inn', col: 3, row: 2, cols: 2, rows: 2 }] };
    expect(buildMap(town).builderStart).toBe(tileKey(buildMap(town).def, 0, 0));
    expect(buildMap({ ...town, builder: [5, 3] }).builderStart).toBe(tileKey(buildMap(town).def, 5, 3));
    expect(() => buildMap({ ...town, builder: [1, 1] })).toThrow(/road or a building/);
    expect(() => buildMap({ ...town, builder: [4, 3] })).toThrow(/road or a building/);
    expect(() => buildMap({ ...town, builder: [6, 0] })).toThrow(/outside the grid/);
  });

  it('widens the road to the south-east of the path cells', () => {
    const wide = buildMap({ id: 'wide', cols: 6, rows: 4, pathWidth: 2, path: [[0, 1], [1, 1], [2, 1]] });
    expect(wide.points[0]).toEqual({ x: 1, y: 2 });
    expect(wide.pathTiles.size).toBe(8); // columns 0 to 3, rows 1 and 2
    expect(wide.buildTiles.has(tileKey(wide.def, 4, 0))).toBe(true);
    expect(wide.buildTiles.has(tileKey(wide.def, 3, 2))).toBe(false); // road
    expect(() => buildMap({ id: 'bad', cols: 6, rows: 4, pathWidth: 2, path: [[4, 1], [5, 1]] })).toThrow(/outside the grid/);
  });

  it('rejects a path with a gap', () => {
    expect(() => buildMap({ id: 'broken', cols: 5, rows: 5, path: [[0, 0], [2, 0]] })).toThrow(/not neighbours/);
  });
});
