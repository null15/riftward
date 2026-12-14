#!/usr/bin/env python3
"""Repack ./out/kaede.glb into a jam-budget-friendly game GLB (./public/models/kaede-pbr.glb)
using glTF 2.0 EXT_texture_webp while preserving 100% bit-identical geometry, welded normals,
MikkTSpace tangents, 25-joint skinning & Idle/Wave clips.

- Color:    1024x1024 WebP (q=92)
- NormalGL: 1024x1024 WebP (q=94, high-precision tangent space)
- ORM:      512x512 lossless WebP (zero R/G/B AO/Roughness/Metallic channel bleed!)
"""

import io
import json
import struct
from pathlib import Path

from PIL import Image


def repack_glb_webp(src: Path, dst: Path):
    raw = src.read_bytes()
    jlen = struct.unpack_from("<I", raw, 12)[0]
    doc = json.loads(raw[20 : 20 + jlen].decode("utf-8"))
    bin_start = 20 + jlen + 8
    bin_len = struct.unpack_from("<I", raw, 20 + jlen)[0]
    bin_data = raw[bin_start : bin_start + bin_len]

    image_bvs = {im["bufferView"]: im for im in doc.get("images", []) if "bufferView" in im}

    new_bin = bytearray()
    for bv_idx, bv in enumerate(doc.get("bufferViews", [])):
        off = bv.get("byteOffset", 0)
        ln = bv["byteLength"]
        chunk = bin_data[off : off + ln]

        if bv_idx in image_bvs:
            im = image_bvs[bv_idx]
            name = (im.get("name") or "").lower()
            is_prop = name.startswith(("blade", "scabbard"))
            pil = Image.open(io.BytesIO(chunk)).convert("RGB")
            buf = io.BytesIO()
            if "normal" in name:
                sz = 512 if is_prop else 1024
                pil = pil.resize((sz, sz), Image.Resampling.LANCZOS)
                pil.save(buf, "WEBP", quality=91 if is_prop else 93, method=6)
            elif "orm" in name:
                sz = 256 if is_prop else 512
                pil = pil.resize((sz, sz), Image.Resampling.LANCZOS)
                pil.save(buf, "WEBP", lossless=True, quality=100, method=6)
            else:
                sz = 512 if is_prop else 1024
                pil = pil.resize((sz, sz), Image.Resampling.LANCZOS)
                pil.save(buf, "WEBP", quality=90 if is_prop else 92, method=6)
            im["mimeType"] = "image/webp"
            chunk = buf.getvalue()
            print(f"  repacked {im.get('name', bv_idx):24s} (image/webp {pil.size[0]}px) {ln/1024:6.1f} KB -> {len(chunk)/1024:6.1f} KB")

        while len(new_bin) % 4 != 0:
            new_bin.append(0)
        bv["byteOffset"] = len(new_bin)
        bv["byteLength"] = len(chunk)
        new_bin.extend(chunk)

    while len(new_bin) % 4 != 0:
        new_bin.append(0)
    doc["buffers"][0]["byteLength"] = len(new_bin)

    # Wire standard glTF 2.0 EXT_texture_webp extension onto every texture entry
    for tex in doc.get("textures", []):
        if "source" in tex:
            src_idx = tex.pop("source")
            tex.setdefault("extensions", {})["EXT_texture_webp"] = {"source": src_idx}

    for key in ("extensionsUsed", "extensionsRequired"):
        arr = doc.setdefault(key, [])
        if "EXT_texture_webp" not in arr:
            arr.append("EXT_texture_webp")

    jbytes = json.dumps(doc, separators=(",", ":")).encode("utf-8")
    while len(jbytes) % 4 != 0:
        jbytes += b" "

    total_len = 12 + 8 + len(jbytes) + 8 + len(new_bin)
    out = bytearray()
    out.extend(struct.pack("<III", 0x46546C67, 2, total_len))
    out.extend(struct.pack("<II", len(jbytes), 0x4E4F534A))
    out.extend(jbytes)
    out.extend(struct.pack("<II", len(new_bin), 0x004E4942))
    out.extend(new_bin)

    dst.parent.mkdir(parents=True, exist_ok=True)
    dst.write_bytes(out)
    print(f"Wrote {dst} ({len(out)/(1024*1024):.2f} MB vs {len(raw)/(1024*1024):.2f} MB master)")


if __name__ == "__main__":
    root = Path("/root/.t3/projects/openjam")
    repack_glb_webp(root / "out" / "kaede.glb", root / "public" / "models" / "kaede-pbr.glb")
