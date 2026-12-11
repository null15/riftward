import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

/**
 * DESIGN.md section 4, rule 1: the game rules and content must run headless.
 * src/sim and src/data may import only from each other.
 */
const ROOT = join(import.meta.dirname, '..');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.tsx?$/.test(entry.name) && !entry.name.endsWith('.test.ts') ? [full] : [];
  });
}

it('sim and data import nothing from the browser, renderer or UI', () => {
  const offenders: string[] = [];
  for (const layer of ['sim', 'data']) {
    for (const file of sourceFiles(join(ROOT, layer))) {
      const source = readFileSync(file, 'utf8');
      for (const match of source.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
        const spec = match[1]!;
        const allowed = layer === 'sim' ? /^\.\/[\w-]+$/ : /^(\.\/[\w-]+|\.\.\/sim\/[\w-]+)$/;
        if (!allowed.test(spec)) offenders.push(`${file}: ${spec}`);
      }
    }
  }
  expect(offenders).toEqual([]);
});
