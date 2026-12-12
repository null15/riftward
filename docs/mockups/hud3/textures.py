#!/usr/bin/env python3
"""
Bakes the textures the round 3 skins add into tex/. Skins A (gold leaf) and C
(navy) reuse round 2 textures from ../hud2/tex, which build.py finds by
itself. Run: python3 docs/mockups/hud3/textures.py
"""
import os, sys
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
TEX = os.path.join(HERE, 'tex')
os.makedirs(TEX, exist_ok=True)
sys.dont_write_bytecode = True  # keep ../hud2 free of __pycache__
sys.path.insert(0, os.path.join(HERE, '..', 'hud2'))
from textures import noise  # noqa: E402  (tileable value noise, shared with round 2)


def save(name, rgb):
    Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), 'RGB').save(os.path.join(TEX, name), quality=92, method=6)


def slate():
    """Skin B: cool graphite slate with a fine grain and faint cloud, and a brushed title strip."""
    n = 256
    cloud = noise(n, n, 301, 6, 4) - 0.5
    grain = np.random.default_rng(302).normal(0, 1, (n, n))
    v = 1 + cloud * 0.22 + grain * 0.035
    base = np.array([31, 36, 42], float)
    save('sl-body.webp', base[None, None, :] * v[..., None])
    # Title strip: horizontal brushing, a little lighter at the top.
    h, w = 48, 512
    brush = noise(h, w, 303, 1, 3)
    brush = (brush - brush.mean()) * 0.18 + np.random.default_rng(304).normal(0, 0.03, (h, w))
    ramp = np.linspace(1.18, 0.92, h)[:, None]
    top = np.array([40, 46, 54], float)
    save('sl-title.webp', top[None, None, :] * (ramp + brush)[..., None])


if __name__ == '__main__':
    slate()
    print('baked', sorted(os.listdir(TEX)))
