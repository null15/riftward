"""Encodes the enemy icons for the HUD (ask A45, the wave band). Dev-time only.

    python3 -I tools/art/enemy-icons.py SHOTS_DIR

SHOTS_DIR holds one 256 px PNG per enemy kind from tools/art/enemy-icons.html
(`<kind>.png`, transparent background). For each: trim to the figure, keep the
head and chest of a tall figure (a knight is twice as tall as wide and would be
a sliver in a square), pad to a square, scale to 128 px, add a 3 px dark outline
so it reads on any plate, and write src/ui/hud/art/enemies/<kind>.webp.
"""

import os
import sys

from PIL import Image, ImageFilter

SIZE = 128
OUTLINE = 3
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "src", "ui", "hud", "art", "enemies")
KINDS = ["rift-slime", "swarmling", "wisp", "construct", "world-eater", "rift-knight", "rift-tyrant"]


def icon(path):
    im = Image.open(path).convert("RGBA")
    box = im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
    im = im.crop(box)
    w, h = im.size
    if h > w * 1.35:
        # A tall figure: its top, as tall as it is wide plus a little.
        im = im.crop((0, 0, w, int(w * 1.15)))
        w, h = im.size
    side = max(w, h)
    pad = int(side * 0.08) + OUTLINE * 2
    square = Image.new("RGBA", (side + pad * 2, side + pad * 2), (0, 0, 0, 0))
    square.paste(im, (pad + (side - w) // 2, pad + (side - h)), im)
    small = square.resize((SIZE, SIZE), Image.LANCZOS)
    alpha = small.getchannel("A")
    ring = alpha.filter(ImageFilter.MaxFilter(OUTLINE * 2 + 1))
    shadow = Image.new("RGBA", small.size, (12, 10, 20, 0))
    shadow.putalpha(ring.point(lambda a: min(255, int(a * 0.9))))
    return Image.alpha_composite(shadow, small)


def main(shots):
    os.makedirs(OUT, exist_ok=True)
    for kind in KINDS:
        out = os.path.join(OUT, f"{kind}.webp")
        icon(os.path.join(shots, f"{kind}.png")).save(out, "WEBP", quality=88, method=6)
        print(out, os.path.getsize(out))


if __name__ == "__main__":
    main(sys.argv[1])
