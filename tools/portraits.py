#!/usr/bin/env python3
"""Cuts the HUD's hero pictures from the 2D portraits made by `pipeline.mjs portrait <id>`.

Reads assets-src/<id>/portrait.png (transparent, from the Meshy pipeline) and writes two
transparent WebP files into src/ui/hud/art/:

  <id>.webp       the whole figure, trimmed, at most 900 px tall: the MVP cut-in
  <id>-head.webp  head and shoulders, 320 x 400: portrait medals (roster, hero card, shop)

Run with `python3 -I tools/portraits.py [id ...]` (every hero with a portrait when no id is given).
Needs Pillow. Dev time only; the outputs are committed, the inputs are not.
"""
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets-src'
OUT = ROOT / 'src' / 'ui' / 'hud' / 'art'

FIGURE_HEIGHT = 900
HEAD_SIZE = (320, 400)
# The head crop, as fractions of the trimmed figure's height: how far above the top of the hair
# it starts, and how tall it is (head and shoulders of a waist-up portrait).
HEAD_MARGIN = 0.03
HEAD_HEIGHT = 0.46
# Portraits drawn to mid-thigh (the GPT Image 2.6 pass, tools/meshy/concepts/<id>-v2) are taller, so the
# head and shoulders are a smaller share of the figure.
HEAD_HEIGHTS = {'kaede': 0.34}
# Where a mid-thigh portrait's face is, when a hat, crown, hammer or raised hand would pull the
# automatic crop off it: (centre x, top, height) as fractions of the source image's width and height.
HEAD_BOXES = {
    'brann': (0.46, 0.0, 0.34),
    'orrin': (0.50, 0.0, 0.34),
    'juno': (0.57, 0.0, 0.38),
    'hilde': (0.52, 0.0, 0.34),
    'lysa': (0.50, 0.0, 0.40),
    'ilyra': (0.52, 0.04, 0.33),
    'aurel': (0.47, 0.04, 0.31),
    'elowen': (0.45, 0.0, 0.36),
}


def solid_rows(alpha: Image.Image) -> list[int]:
    """Count of solid pixels (alpha over 128) in each row."""
    w, h = alpha.size
    data = alpha.point(lambda a: 255 if a > 128 else 0).tobytes()
    return [data[y * w:(y + 1) * w].count(255) for y in range(h)]


def centre_x(alpha: Image.Image, top: int, bottom: int) -> float:
    """Mean x of the solid pixels between two rows: where the head is."""
    w = alpha.size[0]
    band = alpha.crop((0, top, w, bottom)).point(lambda a: 255 if a > 128 else 0)
    data = band.tobytes()
    total = count = 0
    for y in range(bottom - top):
        row = data[y * w:(y + 1) * w]
        for x, value in enumerate(row):
            if value:
                total += x
                count += 1
    return total / count if count else w / 2


def cut(hero: str) -> None:
    source = SRC / hero / 'portrait.png'
    image = Image.open(source).convert('RGBA')
    alpha = image.getchannel('A')
    box = alpha.point(lambda a: 255 if a > 8 else 0).getbbox()
    if not box:
        raise SystemExit(f'{source}: fully transparent')
    figure = image.crop(box)
    alpha = figure.getchannel('A')
    w, h = figure.size

    scale = min(1.0, FIGURE_HEIGHT / h)
    out = figure.resize((round(w * scale), round(h * scale)), Image.LANCZOS) if scale < 1 else figure
    out.save(OUT / f'{hero}.webp', 'WEBP', quality=86, method=6, exact=False)

    if hero in HEAD_BOXES:
        src_w, src_h = image.size
        fx, fy, fh = HEAD_BOXES[hero]
        crop_h = round(src_h * fh)
        crop_w = round(crop_h * HEAD_SIZE[0] / HEAD_SIZE[1])
        x0 = round(src_w * fx - crop_w / 2) - box[0]
        y0 = round(src_h * fy) - box[1]
    else:
        rows = solid_rows(alpha)
        top = next((y for y, n in enumerate(rows) if n > 0), 0)
        crop_h = round(h * HEAD_HEIGHTS.get(hero, HEAD_HEIGHT))
        crop_w = round(crop_h * HEAD_SIZE[0] / HEAD_SIZE[1])
        cx = centre_x(alpha, top, min(h, top + round(h * 0.2)))
        y0 = max(0, top - round(h * HEAD_MARGIN))
        x0 = round(cx - crop_w / 2)
    head = Image.new('RGBA', (crop_w, crop_h), (0, 0, 0, 0))
    head.paste(figure.crop((x0, y0, x0 + crop_w, y0 + crop_h)), (0, 0))
    head = head.resize(HEAD_SIZE, Image.LANCZOS)
    head.save(OUT / f'{hero}-head.webp', 'WEBP', quality=86, method=6)
    print(f'{hero}: figure {out.size[0]}x{out.size[1]}, head from x {x0} y {y0} size {crop_w}x{crop_h}')


def main() -> None:
    heroes = sys.argv[1:] or sorted(p.parent.name for p in SRC.glob('*/portrait.png'))
    for hero in heroes:
        cut(hero)


if __name__ == '__main__':
    main()
