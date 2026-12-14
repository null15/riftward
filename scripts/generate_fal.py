#!/usr/bin/env python3
"""Generate high-detail multi-view 3D meshes via fal.ai Queue API (Tripo H3.5 / Hunyuan3D v3.1 Pro)."""

import argparse
import base64
import json
import time
import urllib.error
import urllib.request
from pathlib import Path


def load_key(token_file: Path) -> str:
    key = token_file.read_text(encoding="utf-8").strip()
    if not key:
        raise SystemExit("Empty FAL_KEY file")
    return key


def img_to_data_uri(path: Path) -> str:
    b64 = base64.b64encode(path.read_bytes()).decode("ascii")
    mime = "image/png" if path.suffix.lower() == ".png" else "image/jpeg"
    return f"data:{mime};base64,{b64}"


def fal_request(url: str, key: str, payload: dict | None = None, method: str = "GET", timeout: int = 120) -> dict:
    headers = {"Authorization": f"Key {key}"}
    data = None
    if payload is not None:
        headers["Content-Type"] = "application/json"
        data = json.dumps(payload).encode("utf-8")
        method = "POST"
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="replace")[:500]
        raise RuntimeError(f"HTTP {e.code} on {url}: {body}") from None


def fal_run_queue(endpoint: str, key: str, payload: dict, label: str, timeout: int = 600) -> dict:
    t0 = time.time()
    submit_url = f"https://queue.fal.run/{endpoint}"
    sub = fal_request(submit_url, key, payload=payload, method="POST", timeout=120)
    req_id = sub.get("request_id")
    status_url = sub.get("status_url") or f"https://queue.fal.run/{endpoint}/requests/{req_id}/status"
    response_url = sub.get("response_url") or f"https://queue.fal.run/{endpoint}/requests/{req_id}"
    print(f"  [{label}] queued on {endpoint} (request_id={req_id})", flush=True)

    last_st = None
    while time.time() - t0 < timeout:
        st = fal_request(status_url, key, timeout=60)
        status = st.get("status")
        pos = st.get("queue_position")
        msg = f"{status}" + (f" pos={pos}" if pos is not None else "")
        if msg != last_st:
            print(f"  [{label}] status: {msg} ({time.time() - t0:.0f}s)", flush=True)
            last_st = msg
        if status == "COMPLETED":
            res = fal_request(response_url, key, timeout=120)
            print(f"  [{label}] completed in {time.time() - t0:.1f}s", flush=True)
            return res
        if status in ("FAILED", "CANCELLED"):
            raise RuntimeError(f"[{label}] fal job {status}: {st}")
        time.sleep(3)
    raise RuntimeError(f"[{label}] timed out after {timeout}s")


def download_url(url: str, dst: Path):
    dst.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url, headers={"User-Agent": "openjam-kaede-pipeline/1.0"})
    with urllib.request.urlopen(req, timeout=180) as resp, open(dst, "wb") as f:
        while True:
            chunk = resp.read(1024 * 1024)
            if not chunk:
                break
            f.write(chunk)
    print(f"  downloaded {dst} ({dst.stat().st_size / (1024 * 1024):.2f} MB)", flush=True)


def extract_glb_url(res: dict) -> str:
    # Check common fal 3D output fields
    for k in ("model_mesh", "model_glb", "pbr_model", "base_model"):
        v = res.get(k)
        if isinstance(v, dict) and v.get("url"):
            return v["url"]
        if isinstance(v, str) and v.startswith("http"):
            return v
    murls = res.get("model_urls")
    if isinstance(murls, dict):
        for k in ("glb", "pbr", "model"):
            v = murls.get(k)
            if isinstance(v, dict) and v.get("url"):
                return v["url"]
            if isinstance(v, str) and v.startswith("http"):
                return v
    raise RuntimeError(f"Could not find GLB url in response keys={list(res.keys())}: {str(res)[:400]}")


def run_tripo_h35_multiview(views_dir: Path, out_glb: Path, key: str, label: str):
    # Tripo H3.5 strict order: [front, left, back, right]
    # Left = character's left side facing left; Right = character's right side facing right
    order = ["front", "left", "back", "right"]
    uris = [img_to_data_uri(views_dir / f"{v}.png") for v in order]
    payload = {
        "image_urls": uris,
        "geometry_quality": "detailed",
        "texture": True,
        "pbr": True,
        "texture_quality": "detailed",
        "texture_alignment": "original_image",
        "orientation": "align_image",
        "model_seed": 42,
        "texture_seed": 42,
    }
    res = fal_run_queue("tripo3d/h3.5/multiview-to-3d", key, payload, label=label)
    url = extract_glb_url(res)
    download_url(url, out_glb)
    # Also save rendered preview if returned
    ren = res.get("rendered_image")
    if isinstance(ren, dict) and ren.get("url"):
        download_url(ren["url"], out_glb.with_suffix(".preview.png"))


def run_hunyuan_v31_multiview(views_dir: Path, out_glb: Path, key: str, label: str):
    payload = {
        "input_image_url": img_to_data_uri(views_dir / "front.png"),
        "back_image_url": img_to_data_uri(views_dir / "back.png"),
        "left_image_url": img_to_data_uri(views_dir / "left.png"),
        "right_image_url": img_to_data_uri(views_dir / "right.png"),
        "generate_type": "Normal",
        "enable_pbr": True,
        "face_count": 300000,
    }
    res = fal_run_queue("fal-ai/hunyuan-3d/v3.1/pro/image-to-3d", key, payload, label=label)
    url = extract_glb_url(res)
    download_url(url, out_glb)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--token-file", type=Path, required=True)
    parser.add_argument("--engine", choices=["tripo", "hunyuan"], default="tripo")
    parser.add_argument("--part", choices=["both", "head", "body"], default="both")
    args = parser.parse_args()

    key = load_key(args.token_file)
    work = Path("/root/.t3/projects/openjam/work")

    if args.engine == "tripo":
        if args.part in ("both", "head"):
            run_tripo_h35_multiview(work / "head_color_views", work / "head_fal_tripo.glb", key, "tripo_head")
        if args.part in ("both", "body"):
            run_tripo_h35_multiview(work / "body_color_views", work / "body_fal_tripo.glb", key, "tripo_body")
    else:
        if args.part in ("both", "head"):
            run_hunyuan_v31_multiview(work / "head_color_views", work / "head_fal_hy31.glb", key, "hy31_head")
        if args.part in ("both", "body"):
            run_hunyuan_v31_multiview(work / "body_color_views", work / "body_fal_hy31.glb", key, "hy31_body")


if __name__ == "__main__":
    main()
