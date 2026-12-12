#!/usr/bin/env python3
"""Cuts the item icons from generated grid sheets into src/ui/hud/items/<itemId>.webp.

  python3 -I tools/art/icons.py --src DIR           cut every icon named in tools/art/icons.json
  python3 -I tools/art/icons.py --list SHEET.png    print the tiles found on one sheet

The sheets (GPT Image 2.6, 16:9 2K, prompts in docs/notes/portraits-v3.md) live outside the repo
in DIR. Each holds rows of icon tiles separated by black gutters. The model does not keep every
row to the same number of tiles or the tiles square, so the tiles are found, not assumed: rows
are the bands between gutter lines (lines that are nearly all black), and tiles are the spans
between gutter columns inside each band. icons.json names, per sheet, the item each tile is
(in reading order; null for a tile not used).

Each used tile is inset by 3% so no gutter bleeds in, padded to a square with the colour of its
own dark border (the vignette's edge), resized to 128 px and saved as WebP under 15 KB (quality
steps down until it fits). Nothing is cut off the object, and the HUD draws the rarity frame, so
nothing is drawn round the icon.

Dev time only. Needs Pillow.
"""
import argparse
import io
import json
from pathlib import Path
from statistics import median

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent.parent
OUT = ROOT / 'src' / 'ui' / 'hud' / 'items'
CONFIG = Path(__file__).resolve().parent / 'icons.json'
SIZE = 128
MAX_BYTES = 15 * 1024
BLACK = 14        # a gutter pixel is darker than this
GUTTER = 0.9      # a gutter line is at least this share of gutter pixels
INSET = 0.03


def spans(fractions: list[float]) -> list[tuple[int, int]]:
    """The runs of non-gutter lines: (first, last) of each."""
    out, start = [], None
    for i, f in enumerate(fractions):
        if f <= GUTTER and start is None:
            start = i
        elif f > GUTTER and start is not None:
            out.append((start, i - 1))
            start = None
    if start is not None:
        out.append((start, len(fractions) - 1))
    return [s for s in out if s[1] - s[0] > 20]


def tiles(sheet: Image.Image) -> list[tuple[int, int, int, int]]:
    grey = sheet.convert('L')
    w, h = grey.size
    px = grey.load()
    rows = spans([sum(px[x, y] < BLACK for x in range(0, w, 2)) / (w / 2) for y in range(h)])
    found = []
    for y0, y1 in rows:
        cols = spans([sum(px[x, y] < BLACK for y in range(y0, y1 + 1, 2)) / ((y1 - y0 + 1) / 2) for x in range(w)])
        found += [(x0, y0, x1 + 1, y1 + 1) for x0, x1 in cols]
    return found


def square(tile: Image.Image) -> Image.Image:
    """Pads a tile to a square with the median colour of its outer 4 px ring."""
    w, h = tile.size
    if w == h:
        return tile
    ring = [tile.getpixel((x, y)) for x in range(w) for y in (*range(4), *range(h - 4, h))]
    ring += [tile.getpixel((x, y)) for y in range(h) for x in (*range(4), *range(w - 4, w))]
    fill = tuple(round(median(p[i] for p in ring)) for i in range(3))
    side = max(w, h)
    out = Image.new('RGB', (side, side), fill)
    out.paste(tile, ((side - w) // 2, (side - h) // 2))
    return out


def save_small(icon: Image.Image, path: Path) -> int:
    for quality in (90, 86, 82, 78, 74, 70, 65, 60):
        buf = io.BytesIO()
        icon.save(buf, 'WEBP', quality=quality, method=6)
        if buf.tell() <= MAX_BYTES:
            path.write_bytes(buf.getvalue())
            return buf.tell()
    raise SystemExit(f'{path.name}: over {MAX_BYTES} bytes even at quality 60')


def cut(sheet_path: Path, names: list[str | None], out: Path) -> None:
    sheet = Image.open(sheet_path).convert('RGB')
    found = tiles(sheet)
    if len(names) != len(found):
        raise SystemExit(f'{sheet_path.name}: {len(names)} names for {len(found)} tiles: {found}')
    for item, (x0, y0, x1, y1) in zip(names, found):
        if not item:
            continue
        dx, dy = round((x1 - x0) * INSET), round((y1 - y0) * INSET)
        icon = square(sheet.crop((x0 + dx, y0 + dy, x1 - dx, y1 - dy))).resize((SIZE, SIZE), Image.LANCZOS)
        size = save_small(icon, out / f'{item}.webp')
        print(f'{item}: {sheet_path.name} tile {(x0, y0, x1, y1)}, {size} bytes')


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument('--src', help='directory holding the sheets named in icons.json')
    parser.add_argument('--list', help='print the tiles found on this sheet')
    parser.add_argument('--out', default=str(OUT))
    args = parser.parse_args()

    if args.list:
        for i, t in enumerate(tiles(Image.open(args.list).convert('RGB'))):
            print(i, t)
        return
    if not args.src:
        raise SystemExit(__doc__)
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    for sheet in json.loads(CONFIG.read_text())['sheets']:
        cut(Path(args.src) / sheet['file'], sheet['tiles'], out)


if __name__ == '__main__':
    main()
