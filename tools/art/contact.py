#!/usr/bin/env python3
"""Contact sheets for the 2D art: hero figures and head crops side by side, at the sizes the HUD uses.

  python3 -I tools/art/contact.py figures OUT.png id [id ...]
      each hero's figure (src/ui/hud/art/<id>.webp) on graphite, then its head crop at 160, 96 and 64 px.
  python3 -I tools/art/contact.py compare OUT.png OLD_DIR id [id ...]
      for each hero, the old figure and head (from OLD_DIR, same file names) beside the new ones.
  python3 -I tools/art/contact.py alpha OUT.png FILE
      one transparent picture over dark, mid and bright backgrounds, to show holes and fringes.

Dev time only. Needs Pillow.
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent.parent
ART = ROOT / 'src' / 'ui' / 'hud' / 'art'
BG = (34, 38, 42)
FIG_H = 540


def figure_column(fig: Image.Image, head: Image.Image, label: str) -> Image.Image:
    fig = fig.copy()
    fig.thumbnail((FIG_H * 2, FIG_H))
    width = max(fig.width, 160 + 8 + 96)
    col = Image.new('RGB', (width + 16, FIG_H + 230), BG)
    col.paste(fig, ((col.width - fig.width) // 2, 8), fig)
    y = FIG_H + 20
    for size in (160, 96, 64):
        h = head.resize((size, round(size * 1.25)), Image.LANCZOS)
        x = 8 if size == 160 else (8 + 168 if size == 96 else 8 + 168)
        yy = y if size != 64 else y + 130
        col.paste(h, (x, yy), h)
    ImageDraw.Draw(col).text((8, col.height - 14), label, fill=(220, 220, 220))
    return col


def row(columns: list[Image.Image]) -> Image.Image:
    w = sum(c.width for c in columns)
    h = max(c.height for c in columns)
    out = Image.new('RGB', (w, h), BG)
    x = 0
    for c in columns:
        out.paste(c, (x, 0))
        x += c.width
    return out


def load(directory: Path, hero: str) -> tuple[Image.Image, Image.Image]:
    return (Image.open(directory / f'{hero}.webp').convert('RGBA'),
            Image.open(directory / f'{hero}-head.webp').convert('RGBA'))


def main() -> None:
    mode, out = sys.argv[1], Path(sys.argv[2])
    if mode == 'figures':
        cols = [figure_column(*load(ART, h), h) for h in sys.argv[3:]]
        row(cols).save(out)
    elif mode == 'compare':
        old = Path(sys.argv[3])
        rows = []
        for h in sys.argv[4:]:
            rows.append(row([figure_column(*load(old, h), f'{h} old'), figure_column(*load(ART, h), f'{h} new')]))
        w = max(r.width for r in rows)
        sheet = Image.new('RGB', (w * 2 if len(rows) > 1 else w, ((len(rows) + 1) // 2) * rows[0].height), BG)
        for i, r in enumerate(rows):
            sheet.paste(r, ((i % 2) * w, (i // 2) * rows[0].height))
        sheet.save(out)
    elif mode == 'alpha':
        pic = Image.open(sys.argv[3]).convert('RGBA')
        pic.thumbnail((700, 900))
        out_img = Image.new('RGB', (pic.width * 3, pic.height), BG)
        for i, colour in enumerate([(16, 18, 20), (120, 128, 136), (240, 236, 220)]):
            tile = Image.new('RGB', pic.size, colour)
            tile.paste(pic, (0, 0), pic)
            out_img.paste(tile, (i * pic.width, 0))
        out_img.save(out)
    else:
        raise SystemExit(__doc__)


if __name__ == '__main__':
    main()
