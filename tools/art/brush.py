#!/usr/bin/env python3
"""Paints the title's ink brush strokes (ask A26) as alpha masks for CSS `mask-image`.

  python3 -I tools/art/brush.py [--preview DIR]

Writes src/ui/hud/tex/brush-swipe.webp: one horizontal stroke, white on transparent, 1200 x 200. The stroke
starts with a full loaded press on the left, holds, and runs dry to the right, where the bristles break into
streaks. The CSS colours it (the menu's focus mark under the wordmark and the focused row). Seeded, so the
same run gives the same file. Dev time only; needs Pillow and NumPy.
"""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent.parent
OUT = ROOT / 'src' / 'ui' / 'hud' / 'tex' / 'brush-swipe.webp'
W, H = 1200, 200


def smooth_noise(rng: np.random.Generator, n: int, scale: float, octaves: int = 3) -> np.ndarray:
    """1D value noise in [-1, 1] over n samples, `scale` samples per feature at the first octave."""
    out = np.zeros(n)
    amp, total = 1.0, 0.0
    for o in range(octaves):
        step = max(2.0, scale / (2 ** o))
        knots = rng.uniform(-1, 1, int(n / step) + 3)
        xs = np.arange(n) / step
        i = xs.astype(int)
        f = xs - i
        f = f * f * (3 - 2 * f)
        out += amp * (knots[i] * (1 - f) + knots[i + 1] * f)
        total += amp
        amp *= 0.5
    return out / total


def stroke(seed: int) -> Image.Image:
    rng = np.random.default_rng(seed)
    x = np.arange(W) / (W - 1)  # 0 at the press, 1 at the dry tail
    # Thickness: a quick swell at the press, a long hold, a taper over the last third.
    press = np.clip(x / 0.035, 0, 1) ** 0.5
    taper = np.clip((1.0 - x) / 0.34, 0, 1) ** 0.65
    half = 0.36 * H * press * (0.82 + 0.18 * taper) * np.maximum(taper, 0.0)
    half *= 1 + 0.05 * smooth_noise(rng, W, 140)
    # The centre line bows a little, like a wrist sweep.
    centre = H * 0.5 + H * 0.05 * np.sin(np.pi * x) - H * 0.03 * x + 2.0 * smooth_noise(rng, W, 90)
    # Ragged top and bottom edges.
    edge_top = 0.06 * smooth_noise(rng, W, 18) + 0.04 * smooth_noise(rng, W, 5, 1)
    edge_bot = 0.06 * smooth_noise(rng, W, 18) + 0.04 * smooth_noise(rng, W, 5, 1)
    # Bristles across the stroke: each has an ink load; dryness grows toward the tail and starves the weak ones.
    n_bristles = 140
    load = 0.55 * smooth_noise(rng, n_bristles, 6, 2) + 0.45 * rng.uniform(-1, 1, n_bristles)
    dryness = np.clip((x - 0.3) / 0.7, 0, 1) ** 1.3 * 2.3 - 1.3
    dryness += 0.12 * smooth_noise(rng, W, 40)

    ys = np.arange(H)[:, None]
    v = (ys - centre[None, :]) / np.maximum(half[None, :], 1e-3)  # -1 top edge, 1 bottom edge
    limit = np.where(v < 0, 1 + edge_top[None, :], 1 + edge_bot[None, :])
    inside = np.clip((limit - np.abs(v)) * half[None, :] / 1.2, 0, 1)
    b = np.clip(((v + 1) / 2 * (n_bristles - 1)).round().astype(int), 0, n_bristles - 1)
    ink = load[b]
    # A bristle keeps its ink while its load beats the dryness here; a soft edge keeps the streak ends clean.
    wet = np.clip((ink - dryness[None, :]) * 6 + 0.5, 0, 1)
    # Grain: the paper shows through a little everywhere, more where the brush runs dry.
    grain = rng.uniform(0, 1, (H, W))
    grain_cut = 0.015 + 0.5 * np.clip(dryness + 0.3, 0, 1)[None, :]
    alpha = inside * wet * (grain > grain_cut * (1 - wet * 0.7))
    img = Image.fromarray((alpha * 255).astype(np.uint8), 'L').filter(ImageFilter.GaussianBlur(0.7))
    return img


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    parser.add_argument('--preview', type=Path)
    args = parser.parse_args()
    alpha = stroke(seed=26)
    rgba = Image.new('RGBA', (W, H), (255, 255, 255, 0))
    rgba.putalpha(alpha)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    rgba.save(OUT, 'WEBP', lossless=True, quality=100, method=6)
    print(f'{OUT.relative_to(ROOT)}: {OUT.stat().st_size / 1024:.0f} KB')
    if args.preview:
        args.preview.mkdir(parents=True, exist_ok=True)
        bg = Image.new('RGB', (W, H), (16, 12, 28))
        ink = Image.new('RGB', (W, H), (230, 60, 200))
        bg.paste(ink, (0, 0), alpha)
        bg.save(args.preview / 'brush-swipe.png')


if __name__ == '__main__':
    main()
