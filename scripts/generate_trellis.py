#!/usr/bin/env python3
"""Generate Phase 3 3D GLB meshes via free Hugging Face ZeroGPU Spaces.

Primary 4-view geometry: tencent/Hunyuan3D-2mv (since opsiclear-admin/Trellis.2.multiview
is in CONFIG_ERROR, cpuai/Trellis.2.multiview throws ModuleNotFoundError, and
microsoft/TRELLIS.2 requests 360s which exceeds free ZeroGPU per-task cap).
Single-view color reference: RookieML/TRELLIS.2ModelCreator (TRELLIS.2, 120s GPU cap)
with fallback to tencent/Hunyuan3D-2mv /generation_all (90s GPU cap).
"""

import argparse
import collections
import json
import mimetypes
import subprocess
import time
import urllib.request
import uuid
from pathlib import Path

import numpy as np
from PIL import Image


HY2MV_BASE = "https://tencent-hunyuan3d-2mv.hf.space"
ROOKIE_T2_BASE = "https://rookieml-trellis-2modelcreator.hf.space"


def make_rgba_from_black(src: Path, dst: Path, thresh: int = 12) -> Path:
    """Flood-fill near-black border background to alpha=0."""
    img = Image.open(src).convert("RGB")
    arr = np.asarray(img)
    h, w, _ = arr.shape
    is_dark = arr.max(axis=2) <= thresh

    visited = np.zeros((h, w), dtype=bool)
    q = collections.deque()

    for x in range(w):
        for y in (0, h - 1):
            if is_dark[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if is_dark[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))

    while q:
        y, x = q.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_dark[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    alpha = np.where(visited, 0, 255).astype(np.uint8)
    rgba = np.dstack([arr, alpha])
    dst.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(rgba, mode="RGBA").save(dst, "PNG")
    fg_pct = 100.0 * (alpha > 0).mean()
    print(f"  RGBA prepared: {dst.name} (foreground={fg_pct:.1f}%)", flush=True)
    return dst


def make_rgba_from_gray(src: Path, dst: Path, tol: int = 18) -> Path:
    """Flood-fill uniform neutral gray background to alpha=0."""
    img = Image.open(src).convert("RGB")
    arr = np.asarray(img).astype(np.int16)
    h, w, _ = arr.shape
    corners = np.array([arr[2, 2], arr[2, w - 3], arr[h - 3, 2], arr[h - 3, w - 3]])
    bg = np.median(corners, axis=0)
    dist = np.abs(arr - bg).max(axis=2)
    is_bg = dist <= tol

    visited = np.zeros((h, w), dtype=bool)
    q = collections.deque()
    for x in range(w):
        for y in (0, h - 1):
            if is_bg[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if is_bg[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))

    while q:
        y, x = q.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_bg[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    alpha = np.where(visited, 0, 255).astype(np.uint8)
    rgba = np.dstack([arr.astype(np.uint8), alpha])
    dst.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(rgba, mode="RGBA").save(dst, "PNG")
    fg_pct = 100.0 * (alpha > 0).mean()
    print(f"  RGBA prepared (gray flood): {dst.name} (bg={bg.tolist()}, fg={fg_pct:.1f}%)", flush=True)
    return dst


class GradioSpaceClient:
    def __init__(self, base_url: str, hf_token: str, api_prefix: str = "/gradio_api"):
        self.base_url = base_url.rstrip("/")
        self.hf_token = hf_token
        self.api_prefix = api_prefix.rstrip("/")
        self.session_hash = uuid.uuid4().hex[:12]
        self.fn_map = self._load_fn_map()

    def _headers(self, extra=None):
        h = {"X-HF-Authorization": f"Bearer {self.hf_token}"}
        if extra:
            h.update(extra)
        return h

    def _load_fn_map(self):
        req = urllib.request.Request(f"{self.base_url}/config", headers=self._headers())
        with urllib.request.urlopen(req, timeout=30) as resp:
            cfg = json.loads(resp.read().decode("utf-8"))
        fn_map = {}
        for dep in cfg.get("dependencies", []):
            an = dep.get("api_name")
            if an:
                fn_map[an] = dep["id"]
        return fn_map

    def upload(self, file_path: Path) -> dict:
        cmd = [
            "curl",
            "-sS",
            "--fail-with-body",
            "-X",
            "POST",
            f"{self.base_url}{self.api_prefix}/upload",
            "-H",
            f"X-HF-Authorization: Bearer {self.hf_token}",
            "-F",
            f"files=@{file_path}",
        ]
        res = subprocess.run(cmd, capture_output=True, text=True)
        if res.returncode != 0:
            raise RuntimeError(f"Upload failed (exit={res.returncode}): {res.stderr.strip()}")
        paths = json.loads(res.stdout)
        remote_path = paths[0]
        mime = mimetypes.guess_type(str(file_path))[0] or "image/png"
        return {
            "path": remote_path,
            "orig_name": file_path.name,
            "mime_type": mime,
            "size": file_path.stat().st_size,
            "meta": {"_type": "gradio.FileData"},
        }

    def call(self, api_name: str, data: list, timeout: int = 600):
        fn_index = self.fn_map[api_name]
        payload = json.dumps({
            "data": data,
            "fn_index": fn_index,
            "session_hash": self.session_hash,
        }).encode("utf-8")
        join_req = urllib.request.Request(
            f"{self.base_url}{self.api_prefix}/queue/join",
            data=payload,
            headers=self._headers({"Content-Type": "application/json"}),
            method="POST",
        )
        with urllib.request.urlopen(join_req, timeout=60) as resp:
            join_res = json.loads(resp.read().decode("utf-8"))
        event_id = join_res.get("event_id")
        print(f"  [{api_name}] joined queue (fn={fn_index}, event={event_id})", flush=True)

        stream_url = f"{self.base_url}{self.api_prefix}/queue/data?session_hash={self.session_hash}"
        stream_req = urllib.request.Request(stream_url, headers=self._headers({"Accept": "text/event-stream"}))
        last_status = None
        t0 = time.time()
        with urllib.request.urlopen(stream_req, timeout=timeout) as resp:
            for raw_line in resp:
                line = raw_line.decode("utf-8", errors="replace").strip()
                if not line.startswith("data:"):
                    continue
                msg_str = line[5:].strip()
                if not msg_str:
                    continue
                msg = json.loads(msg_str)
                mtype = msg.get("msg")
                if event_id and msg.get("event_id") and msg.get("event_id") != event_id:
                    continue
                if mtype == "estimation":
                    rank = msg.get("rank")
                    qsize = msg.get("queue_size")
                    st = f"rank={rank}/{qsize}"
                    if st != last_status:
                        print(f"  [{api_name}] waiting in queue: {st} ({time.time()-t0:.0f}s)", flush=True)
                        last_status = st
                elif mtype == "process_starts":
                    print(f"  [{api_name}] processing started ({time.time()-t0:.0f}s)", flush=True)
                elif mtype == "progress":
                    pdata = msg.get("progress_data") or []
                    if pdata:
                        p = pdata[-1]
                        desc = p.get("desc") or ""
                        idx = p.get("index")
                        length = p.get("length")
                        st = f"{desc} {idx}/{length}"
                        if st != last_status and not desc.startswith("ZeroGPU init"):
                            print(f"  [{api_name}] progress: {st} ({time.time()-t0:.0f}s)", flush=True)
                            last_status = st
                elif mtype == "process_completed":
                    out = msg.get("output", {})
                    if not msg.get("success", False):
                        err = out.get("error") or msg.get("title") or str(msg)
                        raise RuntimeError(f"[{api_name}] failed: {err}")
                    print(f"  [{api_name}] completed in {time.time()-t0:.1f}s", flush=True)
                    return out.get("data", [])
                elif mtype == "close_stream":
                    break
        raise RuntimeError(f"[{api_name}] SSE stream closed without process_completed")

    def download_file(self, file_obj, dst: Path):
        orig = file_obj
        while isinstance(file_obj, dict) and "value" in file_obj:
            file_obj = file_obj["value"]
        if isinstance(file_obj, dict):
            url = file_obj.get("url")
            path = file_obj.get("path")
            if not url and path:
                url = f"{self.base_url}{self.api_prefix}/file={path}"
        elif isinstance(file_obj, str) and file_obj:
            url = file_obj if file_obj.startswith("http") else f"{self.base_url}{self.api_prefix}/file={file_obj}"
        else:
            raise RuntimeError(f"Unexpected file output: {orig!r}")
        if not url:
            raise RuntimeError(f"Could not resolve download URL from: {orig!r}")
        dst.parent.mkdir(parents=True, exist_ok=True)
        req = urllib.request.Request(url, headers=self._headers())
        with urllib.request.urlopen(req, timeout=180) as resp, open(dst, "wb") as f:
            while True:
                chunk = resp.read(1024 * 1024)
                if not chunk:
                    break
                f.write(chunk)
        print(f"  downloaded {dst} ({dst.stat().st_size / (1024*1024):.2f} MB)", flush=True)


def run_hy2mv_shape(views: dict[str, Path], out_glb: Path, hf_token: str, seed: int = 42,
                    steps: int = 10, guidance: float = 5.0, octree_res: int = 384):
    print(f"\n=== Generating {out_glb.name} via tencent/Hunyuan3D-2mv (4-view shape, octree={octree_res}) ===", flush=True)
    client = GradioSpaceClient(HY2MV_BASE, hf_token, api_prefix="")
    uploaded = {}
    for k in ("front", "back", "left", "right"):
        if k in views and views[k] is not None:
            uploaded[k] = client.upload(views[k])
            print(f"  uploaded {k}: {views[k].name}", flush=True)
        else:
            uploaded[k] = None

    # 13 inputs: caption, image, front, back, left, right, steps, guidance, seed, octree, rembg, chunks, randomize
    res = client.call(
        "shape_generation",
        [
            None,
            None,
            uploaded["front"],
            uploaded["back"],
            uploaded["left"],
            uploaded["right"],
            steps,
            guidance,
            seed,
            octree_res,
            False,   # RGBA already transparent!
            20000,
            False,
        ],
        timeout=300,
    )
    print(f"  mesh stats: {res[2]}", flush=True)
    client.download_file(res[0], out_glb)


def run_hy2mv_textured(front_img: Path, out_glb: Path, hf_token: str, seed: int = 42,
                       steps: int = 10, guidance: float = 5.0, octree_res: int = 256):
    print(f"\n=== Generating {out_glb.name} via tencent/Hunyuan3D-2mv /generation_all (textured) ===", flush=True)
    client = GradioSpaceClient(HY2MV_BASE, hf_token, api_prefix="")
    up_front = client.upload(front_img)
    print(f"  uploaded front: {front_img.name}", flush=True)

    res = client.call(
        "generation_all",
        [
            None,
            None,
            up_front,
            None,
            None,
            None,
            steps,
            guidance,
            seed,
            octree_res,
            False,
            20000,
            False,
        ],
        timeout=420,
    )
    # returns [white_file, textured_file, html, stats, seed]
    print(f"  mesh stats: {res[3]}", flush=True)
    file_obj = res[1] or res[0]
    client.download_file(file_obj, out_glb)


def run_rookie_trellis2(img_path: Path, out_glb: Path, hf_token: str, seed: int = 42,
                        decimation: int = 250000, tex_size: int = 2048):
    print(f"\n=== Generating {out_glb.name} via RookieML/TRELLIS.2ModelCreator ({img_path.name}) ===", flush=True)
    client = GradioSpaceClient(ROOKIE_T2_BASE, hf_token, api_prefix="/gradio_api")
    client.call("start_session", [])
    fobj = client.upload(img_path)
    print(f"  uploaded {img_path.name}", flush=True)

    client.call(
        "image_to_3d",
        [
            fobj,
            seed,
            "1024",
            7.5, 0.7, 12, 5.0,
            7.5, 0.5, 12, 3.0,
            1.0, 0.0, 12, 3.0,
        ],
        timeout=360,
    )
    res = client.call("extract_glb", [None, decimation, tex_size], timeout=360)
    file_obj = res[1] or res[0]
    client.download_file(file_obj, out_glb)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--token-file", required=True)
    parser.add_argument("--only", choices=["all", "head", "head_mv", "body", "color", "remaining"], default="all")
    args = parser.parse_args()

    hf_token = Path(args.token_file).read_text(encoding="utf-8").strip()
    if not hf_token:
        raise SystemExit("Empty HF token file")

    work = Path("/root/.t3/projects/openjam/work")
    views = ("front", "right", "back", "left")

    if args.only in ("all", "head"):
        head_rgba = {
            v: make_rgba_from_black(work / "head_views" / f"{v}.png", work / "head_views_rgba" / f"{v}.png")
            for v in views
        }
        run_hy2mv_shape(head_rgba, work / "head_raw.glb", hf_token, seed=42, steps=10, octree_res=384)

    if args.only in ("head_mv", "remaining"):
        head_rgba = {
            v: make_rgba_from_black(work / "head_views" / f"{v}.png", work / "head_views_rgba" / f"{v}.png")
            for v in views
        }
        run_hy2mv_shape(head_rgba, work / "head_raw_mv.glb", hf_token, seed=42, steps=10, octree_res=384)

    if args.only in ("all", "body", "remaining"):
        body_rgba = {
            v: make_rgba_from_black(work / "body_views" / f"{v}.png", work / "body_views_rgba" / f"{v}.png")
            for v in views
        }
        run_hy2mv_shape(body_rgba, work / "body_raw.glb", hf_token, seed=42, steps=10, octree_res=384)

    if args.only in ("all", "color", "remaining"):
        color_rgba = make_rgba_from_gray(work / "kaede_3d_color.png", work / "kaede_3d_color_rgba.png")
        run_hy2mv_textured(color_rgba, work / "kaede_color_ref.glb", hf_token, seed=42, steps=10, octree_res=256)


if __name__ == "__main__":
    main()
