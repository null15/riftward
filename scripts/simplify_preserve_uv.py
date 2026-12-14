#!/usr/bin/env python3
"""Simplify 5M-triangle Tripo H3.5 GLBs via zeux/meshoptimizer (meshopt_simplifyWithUpdate)
with multi-stage hand/limb/face protection while keeping Tripo's exact original 4K->2K PBR maps
(Color + ORM + NormalGL) and exact UV layout intact.
"""

import argparse
import io
import json
import struct
import subprocess
import sys
import time
from pathlib import Path

import bpy
import numpy as np
from PIL import Image


def extract_and_simplify(glb_path: Path, out_bin: Path, tex_dir: Path, prefix: str, mode: str, target_tris: int, tex_size: int):
    t0 = time.time()
    data = glb_path.read_bytes()
    jlen = struct.unpack("<I", data[12:16])[0]
    j = json.loads(data[20 : 20 + jlen])
    bin_off = 20 + jlen + 8

    tex_dir.mkdir(parents=True, exist_ok=True)
    tex_paths = {}
    for idx, im in enumerate(j.get("images", [])):
        bv = j["bufferViews"][im["bufferView"]]
        off = bin_off + bv.get("byteOffset", 0)
        raw = data[off : off + bv["byteLength"]]
        name = (im.get("name") or f"img_{idx}").lower()
        pil = Image.open(io.BytesIO(raw)).convert("RGB")
        if tex_size > 0 and (pil.size[0] != tex_size or pil.size[1] != tex_size):
            pil = pil.resize((tex_size, tex_size), Image.Resampling.LANCZOS)
        if "normal" in name:
            dst = tex_dir / f"{prefix}_normal.png"
            pil.save(dst, "PNG")
            tex_paths["normal"] = dst
        elif "orm" in name or "rough" in name or "metal" in name:
            dst = tex_dir / f"{prefix}_orm.png"
            pil.save(dst, "PNG")
            tex_paths["orm"] = dst
        else:
            dst = tex_dir / f"{prefix}_color.png"
            pil.save(dst, "PNG")
            tex_paths["color"] = dst
        print(f"  extracted {dst.name} ({pil.size})", flush=True)

    prim = j["meshes"][0]["primitives"][0]

    def read_acc(acc_idx, dtype, cols):
        acc = j["accessors"][acc_idx]
        bv = j["bufferViews"][acc["bufferView"]]
        off = bin_off + bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
        return np.frombuffer(data, dtype=dtype, count=acc["count"] * cols, offset=off).reshape(-1, cols)

    verts = np.ascontiguousarray(read_acc(prim["attributes"]["POSITION"], np.float32, 3))
    if "NORMAL" in prim["attributes"]:
        normals = np.ascontiguousarray(read_acc(prim["attributes"]["NORMAL"], np.float32, 3))
    else:
        normals = np.zeros_like(verts)
        normals[:, 1] = 1.0
    uvs = np.ascontiguousarray(read_acc(prim["attributes"]["TEXCOORD_0"], np.float32, 2))
    i_acc = j["accessors"][prim["indices"]]
    idtype = np.uint32 if i_acc["componentType"] == 5125 else np.uint16
    indices = np.ascontiguousarray(read_acc(prim["indices"], idtype, 1).ravel().astype(np.uint32))

    in_bin = out_bin.with_suffix(".in.bin")
    with open(in_bin, "wb") as f:
        f.write(struct.pack("<II", len(verts), len(indices)))
        f.write(verts.tobytes())
        f.write(normals.tobytes())
        f.write(uvs.tobytes())
        f.write(indices.tobytes())

    t1 = time.time()
    subprocess.run(
        ["/root/.t3/projects/openjam/scripts/meshopt_simplify", str(in_bin), str(out_bin), mode, str(target_tris)],
        check=True,
    )
    in_bin.unlink(missing_ok=True)
    print(f"  meshoptimizer ({mode}) finished in {time.time()-t1:.1f}s (total {time.time()-t0:.1f}s)", flush=True)
    return tex_paths


def build_blender_glb(opt_bin: Path, tex_paths: dict, out_glb: Path, name: str):
    raw = opt_bin.read_bytes()
    oV, oI = struct.unpack("<II", raw[:8])
    off = 8
    ov = np.frombuffer(raw, dtype=np.float32, count=oV * 3, offset=off).reshape(-1, 3); off += oV * 12
    on = np.frombuffer(raw, dtype=np.float32, count=oV * 3, offset=off).reshape(-1, 3); off += oV * 12
    ouv = np.frombuffer(raw, dtype=np.float32, count=oV * 2, offset=off).reshape(-1, 2); off += oV * 8
    oi = np.frombuffer(raw, dtype=np.uint32, count=oI, offset=off).reshape(-1, 3)

    # Filter any degenerate triangles
    valid = (oi[:, 0] != oi[:, 1]) & (oi[:, 1] != oi[:, 2]) & (oi[:, 2] != oi[:, 0])
    oi = oi[valid]

    bpy.ops.wm.read_factory_settings(use_empty=True)
    # Convert glTF Y-up (X, Y, Z) -> Blender Z-up (X, -Z, Y)
    b_verts = [(float(v[0]), float(-v[2]), float(v[1])) for v in ov]
    b_faces = [(int(f[0]), int(f[1]), int(f[2])) for f in oi]

    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    mesh.from_pydata(b_verts, [], b_faces)
    mesh.update()

    uv_layer = mesh.uv_layers.new(name="UVMap")
    uv_data = uv_layer.data
    for poly in mesh.polygons:
        for li, vi in zip(poly.loop_indices, poly.vertices):
            uv_data[li].uv = (float(ouv[vi, 0]), float(1.0 - ouv[vi, 1]))

    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.validate(verbose=False)
    mesh.update()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)

    mat = bpy.data.materials.new(f"{name}_PBR")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out_n = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bsdf.outputs["BSDF"], out_n.inputs["Surface"])

    if "color" in tex_paths:
        img_c = bpy.data.images.load(str(tex_paths["color"]))
        img_c.colorspace_settings.name = "sRGB"
        n_c = nt.nodes.new("ShaderNodeTexImage")
        n_c.image = img_c
        nt.links.new(n_c.outputs["Color"], bsdf.inputs["Base Color"])

    if "orm" in tex_paths:
        img_o = bpy.data.images.load(str(tex_paths["orm"]))
        img_o.colorspace_settings.name = "Non-Color"
        n_o = nt.nodes.new("ShaderNodeTexImage")
        n_o.image = img_o
        sep = nt.nodes.new("ShaderNodeSeparateColor")
        nt.links.new(n_o.outputs["Color"], sep.inputs["Color"])
        nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
        nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])

    if "normal" in tex_paths:
        img_n = bpy.data.images.load(str(tex_paths["normal"]))
        img_n.colorspace_settings.name = "Non-Color"
        n_n = nt.nodes.new("ShaderNodeTexImage")
        n_n.image = img_n
        nmap = nt.nodes.new("ShaderNodeNormalMap")
        nmap.space = "TANGENT"
        nmap.inputs["Strength"].default_value = 1.0
        nt.links.new(n_n.outputs["Color"], nmap.inputs["Color"])
        nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

    obj.data.materials.append(mat)

    out_glb.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.export_scene.gltf(
        filepath=str(out_glb),
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="JPEG",
        export_image_quality=94,
    )
    print(f"  exported {out_glb} ({out_glb.stat().st_size / (1024*1024):.2f} MB, {len(oi):,} tris)", flush=True)


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--part", choices=["all", "head", "body"], default="all")
    args = parser.parse_args(argv)

    work = Path("/root/.t3/projects/openjam/work")
    jobs = [
        ("head", work / "head_fal_tripo.glb", work / "head_baked.glb", "Kaede_Head", "head", 11800),
        ("body", work / "body_fal_tripo.glb", work / "body_baked.glb", "Kaede_Body", "body", 23200),
    ]
    for key, glb_in, glb_out, prefix, mode, target_tris in jobs:
        if args.part != "all" and args.part != key:
            continue
        print(f"\n=== meshoptimizer Multi-Stage Simplify: {glb_in.name} -> {glb_out.name} ({target_tris:,} tris) ===", flush=True)
        opt_bin = work / f"{prefix.lower()}_meshopt.out.bin"
        # Extract full native 4K textures for high-res beautification, then build 2K working GLB
        tex_4k = extract_and_simplify(glb_in, opt_bin, work / f"{prefix}_4k_tex", prefix, mode, target_tris, tex_size=0)
        tex_2k_dir = work / f"{prefix}_orig_tex"
        tex_2k_dir.mkdir(parents=True, exist_ok=True)
        tex_2k = {}
        for k, src in tex_4k.items():
            dst = tex_2k_dir / src.name
            Image.open(src).resize((2048, 2048), Image.Resampling.LANCZOS).save(dst, "PNG")
            tex_2k[k] = dst
        build_blender_glb(opt_bin, tex_2k, glb_out, prefix)
        opt_bin.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
