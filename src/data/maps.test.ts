import { describe, expect, it } from 'vitest';
import { buildMap, tileKey } from '@/sim';
import { CONTENT } from './index';

describe('map', () => {
  it('stands the Builder on a free cell: off the road, the lawn and the buildings', () => {
    const def = CONTENT.map;
    const map = buildMap(def);
    const [col, row] = def.builder!;
    expect(col >= 0 && row >= 0 && col < def.cols && row < def.rows).toBe(true);
    expect(map.pathTiles.has(tileKey(def, col, row))).toBe(false);
    expect(map.buildTiles.has(tileKey(def, col, row))).toBe(false);
    for (const b of def.buildings ?? []) {
      expect(col >= b.col && col < b.col + b.cols && row >= b.row && row < b.row + b.rows).toBe(false);
    }
  });
});
