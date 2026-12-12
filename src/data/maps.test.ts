import { describe, expect, it } from 'vitest';
import { buildMap, tileKey } from '@/sim';
import { CONTENT } from './index';

describe('map', () => {
  it('starts the Builder on a free cell: off the road and the buildings', () => {
    const def = CONTENT.map;
    const map = buildMap(def);
    const [col, row] = def.builder!;
    expect(col >= 0 && row >= 0 && col < def.cols && row < def.rows).toBe(true);
    expect(map.pathTiles.has(tileKey(def, col, row))).toBe(false);
    expect(map.builderStart).toBe(tileKey(def, col, row));
    for (const b of def.buildings ?? []) {
      expect(col >= b.col && col < b.col + b.cols && row >= b.row && row < b.row + b.rows).toBe(false);
    }
  });

  it('lets a hero stand on every cell that is not road and not under a building', () => {
    const def = CONTENT.map;
    const map = buildMap(def);
    for (let key = 0; key < def.cols * def.rows; key++) {
      const road = map.pathTiles.has(key);
      const building = map.buildingTiles.has(key);
      expect(map.buildTiles.has(key)).toBe(!road && !building);
    }
    expect(map.buildingTiles.size).toBe((def.buildings ?? []).reduce((n, b) => n + b.cols * b.rows, 0));
  });
});
