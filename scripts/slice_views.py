#!/usr/bin/env python3
"""Slice 4-view normal-map turnaround sheets into clean, identically-scaled square padded PNGs."""

from pathlib import Path
import numpy as np
from PIL import Image


def find_four_columns(img: Image.Image, thresh: int = 12):
    arr = np.asarray(img.convert("RGB"))
    mask = arr.max(axis=2) > thresh
    col_has_fg = mask.any(axis=0)
    w = len(col_has_fg)

    # Find contiguous x-runs of foreground
    runs = []
    in_run = False
    start = 0
    for x, val in enumerate(col_has_fg):
        if val and not in_run:
            start = x
            in_run = True
        elif not val and in_run:
            if x - start > 10:
                runs.append((start, x))
            in_run = False
    if in_run and w - start > 10:
        runs.append((start, w))

    # Merge tiny gaps (< 25 px) inside a single character column (e.g., hairpin or separated strands)
    merged = []
    for s, e in runs:
        if merged and s - merged[-1][1] < 25:
            merged[-1] = (merged[-1][0], e)
        else:
            merged.append((s, e))

    if len(merged) != 4:
        print(f"  Warning: detected {len(merged)} runs {merged}, falling back to valley splitting")
        # Find 3 deepest valleys around 25%, 50%, 75%
        col_sum = mask.sum(axis=0)
        splits = [0]
        for frac in (0.25, 0.50, 0.75):
            lo = int(w * (frac - 0.08))
            hi = int(w * (frac + 0.08))
            split_x = lo + int(np.argmin(col_sum[lo:hi]))
            splits.append(split_x)
        splits.append(w)
        merged = [(splits[i], splits[i + 1]) for i in range(4)]

    boxes = []
    for x0, x1 in merged:
        sub = mask[:, x0:x1]
        ys = np.where(sub.any(axis=1))[0]
        xs = np.where(sub.any(axis=0))[0]
        y0, y1 = int(ys[0]), int(ys[-1]) + 1
        rx0, rx1 = x0 + int(xs[0]), x0 + int(xs[-1]) + 1
        boxes.append((rx0, y0, rx1, y1))
    return boxes


def slice_sheet(sheet_path: Path, out_dir: Path, out_size: int = 1024, pad_frac: float = 0.08):
    out_dir.mkdir(parents=True, exist_ok=True)
    img = Image.open(sheet_path).convert("RGB")
    boxes = find_four_columns(img)
    names = ["front", "right", "back", "left"]

    # Preserve identical scale and vertical baseline across all 4 views:
    # compute global vertical span and max horizontal width across the 4 views.
    global_y0 = min(b[1] for b in boxes)
    global_y1 = max(b[3] for b in boxes)
    global_h = global_y1 - global_y0
    max_w = max(b[2] - b[0] for b in boxes)
    side = int(max(global_h, max_w) * (1.0 + 2.0 * pad_frac))
    print(f"{sheet_path.name}: boxes={boxes}, global_y=({global_y0},{global_y1}), square_crop_side={side}")

    for name, (x0, y0, x1, y1) in zip(names, boxes):
        cx = (x0 + x1) // 2
        cy = (global_y0 + global_y1) // 2
        # Extract the figure column (cleanly masked to its own x-bounds so neighbors never bleed in)
        crop = img.crop((x0, global_y0, x1, global_y1))
        # Zero out near-black JPEG compression noise (< 8) so background is pure black
        arr = np.asarray(crop).copy()
        arr[arr.max(axis=2) < 8] = 0
        crop = Image.fromarray(arr)

        canvas = Image.new("RGB", (side, side), (0, 0, 0))
        paste_x = (side - crop.width) // 2
        paste_y = (side - crop.height) // 2
        canvas.paste(crop, (paste_x, paste_y))

        resized = canvas.resize((out_size, out_size), Image.Resampling.LANCZOS)
        out_path = out_dir / f"{name}.png"
        resized.save(out_path, "PNG")
        print(f"  wrote {out_path} ({resized.size})")


def main():
    root = Path("/root/.t3/projects/openjam")
    work = root / "work"
    brain = Path(
        "/root/.t3/userdata/providers/antigravity/"
        "ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/"
        "antigravity-acp/brain/10ae30c9-517e-4bbe-aab6-c6f616965bba"
    )

    conversions = [
        (brain / "kaede_head_normal_turnaround_1797108664911.jpg", work / "head_normal_4view.png"),
        (brain / "kaede_body_normal_turnaround_1797108655250.jpg", work / "body_normal_4view.png"),
        (brain / "kaede_3d_vrm_front_v2_1797108667578.jpg", work / "kaede_3d_color.png"),
    ]
    for src, dst in conversions:
        if src.exists():
            im = Image.open(src).convert("RGB")
            im.save(dst, "PNG")
            print(f"Saved {dst} ({im.size})")

    slice_sheet(work / "head_normal_4view.png", work / "head_views", out_size=1024)
    slice_sheet(work / "body_normal_4view.png", work / "body_views", out_size=1024)


if __name__ == "__main__":
    main()
