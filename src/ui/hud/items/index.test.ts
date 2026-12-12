import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ITEMS } from '@/data/items';
import { ITEM_ICONS } from './index';

const DIR = import.meta.dirname;
const files = readdirSync(DIR).filter((f) => f.endsWith('.webp'));

/** Width and height of a WebP file (lossy VP8 or lossless VP8L). */
function webpSize(file: string): [number, number] {
  const b = readFileSync(join(DIR, file));
  const chunk = b.toString('ascii', 12, 16);
  if (chunk === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (chunk === 'VP8L') {
    const bits = b.readUInt32LE(21);
    return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
  }
  if (chunk === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  throw new Error(`${file}: not a WebP file`);
}

describe('item icons', () => {
  it('has an icon for every item, and none for anything else', () => {
    const ids = ITEMS.map((item) => item.id).sort();
    expect(Object.keys(ITEM_ICONS).sort()).toEqual(ids);
    expect(files.map((f) => f.slice(0, -'.webp'.length)).sort()).toEqual(ids);
    for (const id of ids) expect(ITEM_ICONS[id], id).toBeTruthy();
  });

  it('keeps every icon square, 128 px and under 15 KB', () => {
    for (const file of files) {
      expect(webpSize(file), file).toEqual([128, 128]);
      expect(statSync(join(DIR, file)).size, file).toBeLessThan(15 * 1024);
    }
  });
});
