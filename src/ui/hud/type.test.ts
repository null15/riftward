import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * The HUD's one type system (ask A35, DESIGN.md "Type"): two faces, five sizes, sentence case, no tracking. The owner
 * found the old mix of faces, sizes and tracked capitals "all over the place"; this keeps new rules on the scale.
 */
const read = (name: string) => readFileSync(fileURLToPath(new URL(name, import.meta.url)), 'utf8');
/** The HUD, and the camp and Settings (camp.css, ask A56), which take the same five steps at the mockup's sizes. */
const css = read('./hud.css') + read('./camp.css');
const SIZE = /^var\(--fs-(title|head|value|body|cap)\)$/;

describe('HUD type', () => {
  it('has no tracking and no forced capitals', () => {
    expect(css.match(/letter-spacing:[^;]*/g) ?? []).toEqual([]);
    expect(css.match(/text-transform:[^;]*/g) ?? []).toEqual([]);
  });

  it('sizes every font from the five steps', () => {
    const sizes = [...css.matchAll(/font-size:\s*([^;]+);/g)].map((m) => m[1]!.trim());
    expect(sizes.length).toBeGreaterThan(10);
    for (const size of sizes) expect(size).toMatch(SIZE);
  });

  it('sets every font shorthand to a step, in one of the two faces', () => {
    const fonts = [...css.matchAll(/font:\s*([^;]+);/g)].map((m) => m[1]!.trim()).filter((f) => f !== 'inherit');
    expect(fonts.length).toBeGreaterThan(100);
    for (const font of fonts) {
      const m = font.match(/^(500|600|700) (var\(--fs-[a-z]+\))(?:\/\S+)? var\(--(f|fc)\)$/);
      expect(m, font).not.toBeNull();
      expect(m![2]).toMatch(SIZE);
    }
  });

  it('loads Barlow and Barlow Condensed only', () => {
    const faces = [...css.matchAll(/font-family: '([^']+)'; font-weight/g)].map((m) => m[1]);
    expect(new Set(faces)).toEqual(new Set(['Barlow HUD', 'Barlow Condensed HUD']));
  });
});
