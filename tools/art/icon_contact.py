#!/usr/bin/env python3
"""Contact sheet of the item icons: each at 128 px and at 40 px inside a frame in its rarity's
colour (as the HUD will draw it), grouped by rarity in the order of src/data/items.ts.

  python3 -I tools/art/icon_contact.py OUT

Dev time only. Needs Pillow.
"""
import re
import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent.parent
ITEMS = ROOT / 'src' / 'data' / 'items.ts'
ICONS = ROOT / 'src' / 'ui' / 'hud' / 'items'
RARITY = {'common': (232, 232, 232), 'uncommon': (30, 255, 0), 'rare': (0, 112, 221),
          'epic': (163, 53, 238), 'legendary': (255, 128, 0)}


def items() -> list[tuple[str, str, str]]:
    text = ITEMS.read_text()
    pattern = r"id: '([^']+)',\s*name: (?:'([^']+)'|\"([^\"]+)\"),\s*rarity: '([^']+)'"
    return [(m[0], m[1] or m[2], m[3]) for m in re.findall(pattern, text)]


def main() -> None:
    rows = items()
    cell_w, cell_h, cols = 200, 190, 7
    out = Image.new('RGB', (cols * cell_w + 20, ((len(rows) + cols - 1) // cols) * cell_h + 20), (26, 30, 34))
    draw = ImageDraw.Draw(out)
    for i, (item, name, rarity) in enumerate(rows):
        x, y = 10 + (i % cols) * cell_w, 10 + (i // cols) * cell_h
        icon = Image.open(ICONS / f'{item}.webp').convert('RGB')
        colour = RARITY[rarity]
        draw.rectangle((x - 2, y - 2, x + 129, y + 129), outline=colour, width=2)
        out.paste(icon, (x, y))
        small = icon.resize((40, 40), Image.LANCZOS)
        sx, sy = x + 140, y + 4
        draw.rectangle((sx - 2, sy - 2, sx + 41, sy + 41), outline=colour, width=2)
        out.paste(small, (sx, sy))
        draw.text((x, y + 136), name, fill=(225, 225, 225))
        draw.text((x, y + 152), rarity, fill=colour)
    out.save(sys.argv[1])


if __name__ == '__main__':
    main()
