#!/usr/bin/env python3
"""Encodes the title key art and checks how it crops on the screens the jam names.

  python3 -I tools/art/keyart.py SOURCE.png [--shift PX] [--preview DIR]

Writes src/ui/hud/art/key.webp (2560 x 1440, under 700 KB) and key-small.webp (1280 x 720) from
the generated picture (2048 x 1152 from GPT Image 2.6 at 16:9 2K). --shift moves the picture right
by PX source pixels (its right edge is cut) and widens the flat graphite field on the left to
match: the old left edge fades into the flat colour over 160 px, so its speed lines end softly.
The upscale is Lanczos with a light unsharp mask; quality steps down until the file fits.
With --preview it also writes what a
CSS `object-fit: cover` shows at 1024x640, 1920x1080 and 3440x1440 (anchored right, where Kaede
is), each with a box over the left 40% where the title and menu sit.

Dev time only. Needs Pillow (and NumPy for --shift).
"""
import argparse
import io
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent.parent
ART = ROOT / 'src' / 'ui' / 'hud' / 'art'
FULL = (2560, 1440)
SMALL = (1280, 720)
MAX_FULL = 700 * 1024


def encode(image: Image.Image, limit: int | None) -> bytes:
    for quality in (88, 85, 82, 80, 78, 75, 72, 70, 66, 62):
        buf = io.BytesIO()
        image.save(buf, 'WEBP', quality=quality, method=6)
        if limit is None or buf.tell() <= limit:
            print(f'  quality {quality}: {buf.tell() / 1024:.0f} KB')
            return buf.getvalue()
    raise SystemExit('does not fit')


def shift(image: Image.Image, dx: int, fade: int = 160) -> Image.Image:
    src = np.asarray(image).astype(np.float32)
    flat = np.median(src[:, :120].reshape(-1, 3), axis=0)
    out = np.empty_like(src)
    out[:] = flat
    part = src[:, :src.shape[1] - dx].copy()
    a = (np.arange(fade) / fade)[None, :, None]
    part[:, :fade] = flat * (1 - a) + part[:, :fade] * a
    out[:, dx:] = part
    return Image.fromarray(out.round().astype(np.uint8))


def cover(image: Image.Image, size: tuple[int, int], anchor_x: float = 1.0) -> Image.Image:
    w, h = size
    scale = max(w / image.width, h / image.height)
    scaled = image.resize((round(image.width * scale), round(image.height * scale)), Image.LANCZOS)
    x = round((scaled.width - w) * anchor_x)
    y = (scaled.height - h) // 2
    return scaled.crop((x, y, x + w, y + h))


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument('source')
    parser.add_argument('--shift', type=int, default=0)
    parser.add_argument('--preview')
    args = parser.parse_args()

    src = Image.open(args.source).convert('RGB')
    if args.shift:
        src = shift(src, args.shift)
    full = src.resize(FULL, Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=1.2, percent=60, threshold=2))
    print('key.webp')
    (ART / 'key.webp').write_bytes(encode(full, MAX_FULL))
    print('key-small.webp')
    (ART / 'key-small.webp').write_bytes(encode(src.resize(SMALL, Image.LANCZOS), 200 * 1024))

    if args.preview:
        out = Path(args.preview)
        out.mkdir(parents=True, exist_ok=True)
        for w, h in ((1024, 640), (1920, 1080), (3440, 1440)):
            view = cover(full, (w, h))
            draw = ImageDraw.Draw(view)
            draw.rectangle((0, 0, round(w * 0.4), h - 1), outline=(255, 200, 80), width=3)
            view.save(out / f'key-{w}x{h}.png')
        src.resize((960, 540), Image.LANCZOS).save(out / 'key-preview.png')


if __name__ == '__main__':
    main()
