#!/usr/bin/env python3
"""Slice 4-view gray-background 3D color turnaround sheets into clean square 1024x1024 PNGs."""

from pathlib import Path
import numpy as np
from PIL import Image


def slice_gray_sheet(src: Path, dst_sheet: Path, out_dir: Path, out_size: int = 1024, pad_frac: float = 0.08):
    img = Image.open(src).convert("RGB")
    dst_sheet.parent.mkdir(parents=True, exist_ok=True)
    img.save(dst_sheet, "PNG")

    arr = np.asarray(img).astype(np.int16)
    h, w, _ = arr.shape
    # Background color from image corners
    corners = np.array([arr[3, 3], arr[3, w - 4], arr[h - 4, 3], arr[h - 4, w - 4]])
    bg = np.median(corners, axis=0)
    bg_rgb = tuple(int(c) for c in bg)
    mask = np.abs(arr - bg).max(axis=2) > 16

    # Find 4 contiguous foreground columns
    col_fg = mask.any(axis=0)
    runs = []
    in_run = False
    start = 0
    for x, val in enumerate(col_fg):
        if val and not in_run:
            start = x
            in_run = True
        elif not val and in_run:
            if x - start > 10:
                runs.append((start, x))
            in_run = False
    if in_run and w - start > 10:
        runs.append((start, w))

    # Merge tiny internal gaps (< 20 px)
    merged = []
    for s, e in runs:
        if merged and s - merged[-1][1] < 20:
            merged[-1] = (merged[-1][0], e)
        else:
            merged.append((s, e))

    if len(merged) != 4:
        print(f"  Warning: detected {len(merged)} runs {merged}, using valley splitting")
        col_sum = mask.sum(axis=0)
        splits = [0]
        for frac in (0.25, 0.50, 0.75):
            lo = int(w * (frac - 0.08))
            hi = int(w * (frac + 0.08))
            splits.append(lo + int(np.argmin(col_sum[lo:hi])))
        splits.append(w)
        merged = [(splits[i], splits[i + 1]) for i in range(4)]

    boxes = []
    for x0, x1 in merged:
        sub = mask[:, x0:x1]
        ys = np.where(sub.any(axis=1))[0]
        xs = np.where(sub.any(axis=0))[0]
        boxes.append((x0 + int(xs[0]), int(ys[0]), x0 + int(xs[-1]) + 1, int(ys[-1]) + 1))

    global_y0 = min(b[1] for b in boxes)
    global_y1 = max(b[3] for b in boxes)
    global_h = global_y1 - global_y0
    max_w = max(b[2] - b[0] for b in boxes)
    side = int(max(global_h, max_w) * (1.0 + 2.0 * pad_frac))
    print(f"{dst_sheet.name}: bg={bg_rgb} boxes={boxes} side={side}")

    out_dir.mkdir(parents=True, exist_ok=True)
    for name, (x0, y0, x1, y1) in zip(["front", "right", "back", "left"], boxes):
        crop = img.crop((x0, global_y0, x1, global_y1))
        canvas = Image.new("RGB", (side, side), bg_rgb)
        canvas.paste(crop, ((side - crop.width) // 2, (side - crop.height) // 2))
        out_path = out_dir / f"{name}.png"
        canvas.resize((out_size, out_size), Image.Resampling.LANCZOS).save(out_path, "PNG")
        print(f"  wrote {out_path}")


def main():
    work = Path("/root/.t3/projects/openjam/work")
    brain = Path(
        "/root/.t3/userdata/providers/antigravity/"
        "ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/"
        "antigravity-acp/brain/10ae30c9-517e-4bbe-aab6-c6f616965bba"
    )
    slice_gray_sheet(
        brain / "kaede_head_color_4view_1797111327738.jpg",
        work / "head_color_4view.png",
        work / "head_color_views",
    )
    slice_gray_sheet(
        brain / "kaede_headless_4view_color_1797111331699.jpg",
        work / "body_color_4view.png",
        work / "body_color_views",
    )


if __name__ == "__main__":
    main()
