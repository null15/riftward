/**
 * Item icons: one square painted picture per item, 128 px WebP, cut from generated sheets by
 * `tools/art/icons.py` (prompts and picks in `docs/notes/portraits-v3.md`). The picture has its own
 * dark vignette and no frame: the HUD draws the frame in the item's rarity colour.
 */
const FILES = import.meta.glob<string>('./*.webp', { eager: true, query: '?url', import: 'default' });

/** Icon URL by item id (`src/data/items.ts`). */
export const ITEM_ICONS: Record<string, string> = Object.fromEntries(
  Object.entries(FILES).map(([path, url]) => [path.slice(2, -'.webp'.length), url]),
);
