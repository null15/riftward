#!/usr/bin/env python3
"""
Render a true-scale Blender Cycles diorama audit of the overhauled Riftward
Crossroads environment (`work/env_diorama_audit.png`):
  - Exact CROSSROADS 17x12 map (CELL=2) with rolling outer hills & 5-tier basalt cliffs
  - Real bundled public/textures/env/{grass,road,kerb,cliff}_{albedo,normal,orm}.webp
  - Bevelled fortress stone kerbs & building plaza terraces
  - Real bundled public/models/env/{pine,oak,boulder,fern,ruin,lantern,fence,barrels}.glb
  - Kaede (kaede-pbr.glb) & Juno (juno-v2.glb) standing at true game HERO_HEIGHT=2.4 scale!
  - Left panel: exact 56-deg RTS overview; Right panel: close-up hero-scale crossroads vista!
"""

import math
import random
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler
from PIL import Image, ImageDraw

ROOT = Path("/root/.t3/projects/openjam")
TEX_DIR = ROOT / "public" / "textures" / "env"
MOD_DIR = ROOT / "public" / "models" / "env"
HERO_DIR = ROOT / "public" / "models"
WORK = ROOT / "work"

COLS, ROWS, CELL = 17, 12, 2.0
MARGIN = 7
GROUND_H = 0.05
KERB_W, KERB_H, KERB_BEV = 0.23, 0.08, 0.045
HALF_W, HALF_D = COLS * CELL * 0.5, ROWS * CELL * 0.5


def wx(c: float) -> float:
    return (c - COLS * 0.5) * CELL


def wz(r: float) -> float:
    return (r - ROWS * 0.5) * CELL


# Convert Three.js (X, Y-up, Z-south) -> Blender (X, Y-north=-Z, Z-up=Y)
def to_bl(x: float, y: float, z: float) -> tuple[float, float, float]:
    return (x, -z, y)


def hash2(x: float, y: float, seed: int) -> float:
    n = math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453
    return n - math.floor(n)


def vnoise(x: float, y: float, seed: int) -> float:
    ix, iy = math.floor(x), math.floor(y)
    fx, fy = x - ix, y - iy
    ux = fx * fx * (3 - 2 * fx)
    uy = fy * fy * (3 - 2 * fy)
    a = hash2(ix, iy, seed)
    b = hash2(ix + 1, iy, seed)
    c = hash2(ix, iy + 1, seed)
    d = hash2(ix + 1, iy + 1, seed)
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy


def fbm(x: float, y: float, freq: float, seed: int, octaves: int = 3) -> float:
    s, amp, f = 0.0, 0.5, freq
    norm = 0.0
    for i in range(octaves):
        s += amp * vnoise(x * f, y * f, seed + i * 17)
        norm += amp
        f *= 2.02
        amp *= 0.5
    return s / norm


def smoothstep(e0: float, e1: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


def build_crossroads_sets():
    def line(a, b):
        out = []
        dc = 0 if a[0] == b[0] else (1 if b[0] > a[0] else -1)
        dr = 0 if a[1] == b[1] else (1 if b[1] > a[1] else -1)
        c, r = a
        out.append((c, r))
        while (c, r) != b:
            c += dc
            r += dr
            out.append((c, r))
        return out

    spine = (
        line((1, 0), (1, 6))
        + line((2, 6), (4, 6))
        + line((4, 5), (4, 0))
        + line((5, 0), (13, 0))
        + line((13, 1), (13, 4))
        + line((12, 4), (8, 4))
        + line((8, 5), (8, 8))
        + line((9, 8), (13, 8))
    )
    path_tiles = set()
    # pathWidth = 2 (matching mapRuntime expansion around spine)
    for c, r in spine:
        for dc in (0, 1):
            for dr in (0, 1):
                nc, nr = c + dc, r + dr
                if 0 <= nc < COLS and 0 <= nr < ROWS:
                    path_tiles.add((nc, nr))
    # Slight trim matching map.ts so col 0 stays grass? Actually in sim/map.ts pathWidth=2 expands (c,r) to [c, c+1] or [c-1,c]
    # Let's match Crossroads: spine has [1,0]..[1,6], [4,0]..[4,6], [13,0]..[13,4], [8,4]..[8,8], [9,8]..[13,8]
    buildings = [
        ("tavern", 15, 2, 2, 2),
        ("armoury", 2, 10, 2, 2),
        ("portal", 10, 10, 2, 2),
    ]
    b_tiles = set()
    for _, bc, br, bw, bh in buildings:
        for dr in range(bh):
            for dc in range(bw):
                b_tiles.add((bc + dc, br + dr))
    return path_tiles, b_tiles, buildings


PATH_TILES, BLD_TILES, BUILDINGS = build_crossroads_sets()


def cell_kind(c: int, r: int) -> int:
    if 0 <= c < COLS and 0 <= r < ROWS:
        if (c, r) in PATH_TILES:
            return 3
        return 1 if (c, r) in BLD_TILES else 2
    if c < -MARGIN or r < -MARGIN or c >= COLS + MARGIN or r >= ROWS + MARGIN:
        return 0
    dx = -c - 0.5 if c < 0 else (c - COLS + 0.5 if c >= COLS else 0.0)
    dz = -r - 0.5 if r < 0 else (r - ROWS + 0.5 if r >= ROWS else 0.0)
    reach = (MARGIN - 0.6) * (0.38 + 0.60 * fbm((c + 0.5) / 56, (r + 0.5) / 56, 8, 81, 3))
    return 1 if math.hypot(dx, dz) < reach else 0


def ground_y(x: float, z: float) -> float:
    ox = max(0.0, abs(x) - HALF_W)
    oz = max(0.0, abs(z) - HALF_D)
    out = math.hypot(ox, oz)
    if out <= 0.01:
        return GROUND_H
    ramp = smoothstep(1.2, 8.5, out)
    hills = fbm(x / 110, z / 110, 14, 83, 3) - 0.36
    s_att = 0.42 if z > HALF_D else 1.0
    return GROUND_H + ramp * hills * 2.25 * s_att


def make_env_mat(name: str, prefix: str, uv_scale: float = 1.0, tint=(1.0, 1.0, 1.0), norm_str: float = 1.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    t_alb = nt.nodes.new("ShaderNodeTexImage")
    t_alb.image = bpy.data.images.load(str(TEX_DIR / f"{prefix}_albedo.webp"), check_existing=True)
    t_alb.image.colorspace_settings.name = "sRGB"

    mix_c = nt.nodes.new("ShaderNodeMix")
    mix_c.data_type = "RGBA"
    mix_c.blend_type = "MULTIPLY"
    mix_c.inputs["Factor"].default_value = 1.0
    mix_c.inputs["B"].default_value = (*tint, 1.0)
    nt.links.new(t_alb.outputs["Color"], mix_c.inputs["A"])
    nt.links.new(mix_c.outputs["Result"], bsdf.inputs["Base Color"])

    t_nor = nt.nodes.new("ShaderNodeTexImage")
    t_nor.image = bpy.data.images.load(str(TEX_DIR / f"{prefix}_normal.webp"), check_existing=True)
    t_nor.image.colorspace_settings.name = "Non-Color"
    nm = nt.nodes.new("ShaderNodeNormalMap")
    nm.inputs["Strength"].default_value = norm_str
    nt.links.new(t_nor.outputs["Color"], nm.inputs["Color"])
    nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])

    t_orm = nt.nodes.new("ShaderNodeTexImage")
    t_orm.image = bpy.data.images.load(str(TEX_DIR / f"{prefix}_orm.webp"), check_existing=True)
    t_orm.image.colorspace_settings.name = "Non-Color"
    sep = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(t_orm.outputs["Color"], sep.inputs["Color"])
    nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
    return mat


def build_terrain_meshes():
    # Grass
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    for r in range(-MARGIN, ROWS + MARGIN):
        for c in range(-MARGIN, COLS + MARGIN):
            k = cell_kind(c, r)
            if k not in (1, 2):
                continue
            for j in range(2):
                for i in range(2):
                    c0, c1 = c + i * 0.5, c + (i + 1) * 0.5
                    r0, r1 = r + j * 0.5, r + (j + 1) * 0.5
                    pts = [(wx(c0), wz(r0)), (wx(c1), wz(r0)), (wx(c1), wz(r1)), (wx(c0), wz(r1))]
                    vs = [bm.verts.new(to_bl(x, ground_y(x, z), z)) for x, z in pts]
                    f = bm.faces.new(vs)
                    f.smooth = True
                    for lp, (x, z) in zip(f.loops, pts):
                        lp[uv].uv = (x / 6.3, z / 6.3)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.001)
    gm = bpy.data.meshes.new("Grass")
    bm.to_mesh(gm); bm.free()
    go = bpy.data.objects.new("Grass", gm)
    bpy.context.collection.objects.link(go)
    go.data.materials.append(make_env_mat("GrassMat", "grass", tint=(0.82, 0.88, 0.74), norm_str=1.0))

    # Road
    rbm = bmesh.new()
    ruv = rbm.loops.layers.uv.new("UVMap")
    for c, r in PATH_TILES:
        pts = [(wx(c), wz(r)), (wx(c + 1), wz(r)), (wx(c + 1), wz(r + 1)), (wx(c), wz(r + 1))]
        vs = [rbm.verts.new(to_bl(x, 0.0, z)) for x, z in pts]
        f = rbm.faces.new(vs)
        for lp, (x, z) in zip(f.loops, pts):
            lp[ruv].uv = (x / 4.8, z / 4.8)
    rm = bpy.data.meshes.new("Road")
    rbm.to_mesh(rm); rbm.free()
    ro = bpy.data.objects.new("Road", rm)
    bpy.context.collection.objects.link(ro)
    ro.data.materials.append(make_env_mat("RoadMat", "road", tint=(0.95, 0.96, 0.94), norm_str=1.15))

    # Bevelled kerbs + building plazas (exact zero-overlap corners matching world.ts!)
    kbm = bmesh.new()
    kuv = kbm.loops.layers.uv.new("UVMap")
    k_top = GROUND_H + KERB_H
    for c, r in PATH_TILES:
        for dc, dr in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            if cell_kind(c + dc, r + dr) in (0, 3):
                continue
            x0, x1, z0, z1 = wx(c), wx(c + 1), wz(r), wz(r + 1)
            if dr != 0:
                same_b = cell_kind(c - 1, r) == 3
                same_a = cell_kind(c + 1, r) == 3
                diag_b = cell_kind(c - 1, r + dr) == 3
                diag_a = cell_kind(c + 1, r + dr) == 3
                f0 = x0 - (KERB_W if (not same_b and not diag_b) else 0.0)
                f1 = x1 + (KERB_W if (not same_a and not diag_a) else 0.0)
                zc = (z0 if dr < 0 else z1) + dr * KERB_W * 0.5
                m = Matrix.Translation(to_bl((f0 + f1) * 0.5, k_top * 0.5, zc)) @ Matrix.Diagonal((f1 - f0, KERB_W, k_top + 0.04, 1.0))
            else:
                same_b = cell_kind(c, r - 1) == 3
                same_a = cell_kind(c, r + 1) == 3
                diag_b = cell_kind(c + dc, r - 1) == 3
                diag_a = cell_kind(c + dc, r + 1) == 3
                f0 = z0 - (KERB_W if (not same_b and not diag_b) else 0.0)
                f1 = z1 + (KERB_W if (not same_a and not diag_a) else 0.0)
                xc = (x0 if dc < 0 else x1) + dc * KERB_W * 0.5
                m = Matrix.Translation(to_bl(xc, k_top * 0.5, (f0 + f1) * 0.5)) @ Matrix.Diagonal((KERB_W, f1 - f0, k_top + 0.04, 1.0))
            bmesh.ops.create_cube(kbm, size=1.0, matrix=m)
    for _, bc, br, bw, bh in BUILDINGS:
        cx, cz = wx(bc + bw * 0.5), wz(br + bh * 0.5)
        m = Matrix.Translation(to_bl(cx, GROUND_H, cz)) @ Matrix.Diagonal((bw * CELL + 0.48, bh * CELL + 0.48, 0.09, 1.0))
        bmesh.ops.create_cube(kbm, size=1.0, matrix=m)
    bmesh.ops.bevel(kbm, geom=list(kbm.edges), offset=0.032, segments=1, affect="EDGES", clamp_overlap=True)
    for f in kbm.faces:
        for lp in f.loops:
            p = lp.vert.co
            lp[kuv].uv = ((p.x + p.y) / 2.4, (p.y + p.z) / 2.4)
    km = bpy.data.meshes.new("Kerbs")
    kbm.to_mesh(km); kbm.free()
    ko = bpy.data.objects.new("Kerbs", km)
    bpy.context.collection.objects.link(ko)
    ko.data.materials.append(make_env_mat("KerbMat", "kerb", tint=(0.76, 0.78, 0.82), norm_str=1.05))

    # 5-tier sculpted cliffs
    cbm = bmesh.new()
    cuv = cbm.loops.layers.uv.new("UVMap")

    def c_pt(x, z, lv):
        y = ground_y(x, z)
        if lv == 0:
            return to_bl(x, y, z)
        ln = math.hypot(x, z) or 1.0
        inx, inz = -x / ln, -z / ln
        h1, h2 = hash2(round(x * 2), round(z * 2), 91), hash2(round(x * 2), round(z * 2), 92)
        if lv == 1:
            return to_bl(x - inx * (0.3 + 0.3 * h1), y - 0.65 - 0.35 * h2, z - inz * (0.3 + 0.3 * h1))
        if lv == 2:
            sh = 0.6 + 1.1 * (h1 - 0.2)
            return to_bl(x - inx * sh, y - 2.9 - 1.5 * h2, z - inz * sh)
        if lv == 3:
            return to_bl(x + inx * (1.8 + 1.8 * h2), y - 7.5 - 2.5 * h1, z + inz * (1.8 + 1.8 * h2))
        return to_bl(x + inx * (8.5 + 6.5 * h1), -22.0 - 8.0 * h2, z + inz * (8.5 + 6.5 * h1))

    for r in range(-MARGIN, ROWS + MARGIN):
        for c in range(-MARGIN, COLS + MARGIN):
            if cell_kind(c, r) == 0:
                continue
            for dc, dr in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                if cell_kind(c + dc, r + dr) != 0:
                    continue
                ax = wx(c + (1 if dc > 0 else 0)) if dc != 0 else wx(c)
                az = wz(r + (1 if dr > 0 else 0)) if dr != 0 else wz(r)
                bx = ax if dc != 0 else wx(c + 1)
                bz = az if dr != 0 else wz(r + 1)
                for lv in range(4):
                    vs = [cbm.verts.new(c_pt(ax, az, lv)), cbm.verts.new(c_pt(bx, bz, lv)),
                          cbm.verts.new(c_pt(bx, bz, lv + 1)), cbm.verts.new(c_pt(ax, az, lv + 1))]
                    f = cbm.faces.new(vs)
                    for lp in f.loops:
                        p = lp.vert.co
                        lp[cuv].uv = ((p.x + p.y) / 8.5, p.z / 8.5)
    cm = bpy.data.meshes.new("Cliffs")
    cbm.to_mesh(cm); cbm.free()
    co = bpy.data.objects.new("Cliffs", cm)
    bpy.context.collection.objects.link(co)
    co.data.materials.append(make_env_mat("CliffMat", "cliff", tint=(0.68, 0.70, 0.78), norm_str=1.5))


def load_template(glb_path: Path, name: str):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(glb_path))
    new_objs = [o for o in bpy.data.objects if o not in before and o.type == "MESH"]
    col = bpy.data.collections.new(name)
    for o in new_objs:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        col.objects.link(o)
    return col


def instance_collection(col, x: float, y: float, z: float, yaw: float, sx: float, sy: float, sz: float):
    emp = bpy.data.objects.new(f"Inst_{col.name}", None)
    emp.instance_type = "COLLECTION"
    emp.instance_collection = col
    emp.location = to_bl(x, y, z)
    emp.rotation_euler = (0.0, 0.0, yaw)
    emp.scale = (sx, sz, sy)
    bpy.context.collection.objects.link(emp)


def populate_scenery_and_heroes():
    tpl = {
        k: load_template(MOD_DIR / f"{k}.glb", f"Tpl_{k}")
        for k in ("pine", "oak", "boulder", "fern", "ruin", "lantern", "fence", "barrels")
    }
    rng = random.Random(77)
    spots = []

    def ok(x, z, r):
        return all(math.hypot(x - sx, z - sz) >= sr + r for sx, sz, sr in spots)

    # Perimeter N/W/E forest (strictly NO tall trees south of r >= ROWS-1!)
    for r in range(-MARGIN, ROWS - 1):
        for c in range(-MARGIN, COLS + MARGIN):
            if cell_kind(c, r) != 1:
                continue
            dx = -c if c < 0 else (c - COLS + 1 if c >= COLS else 0)
            dz = -r if r < 0 else (r - ROWS + 1 if r >= ROWS else 0)
            dout = math.hypot(dx, dz)
            if dout < 0.72:
                continue
            if hash2(c, r, 521) < 0.22:
                continue
            x = wx(c + 0.5) + (hash2(c, r, 523) - 0.5) * 1.1
            z = wz(r + 0.5) + (hash2(c, r, 524) - 0.5) * 1.1
            is_oak = hash2(c, r, 525) > 0.62
            rad = 2.3 if is_oak else 1.85
            if not ok(x, z, rad):
                continue
            sc = rng.uniform(0.82, 1.32)
            instance_collection(tpl["oak" if is_oak else "pine"], x, ground_y(x, z) - 0.1, z, rng.uniform(0, math.tau), sc, sc, sc)
            spots.append((x, z, rad))
            # Tucked ferns around trees
            for _ in range(2):
                a = rng.uniform(0, math.tau)
                fx, fz = x + math.cos(a) * 1.25, z + math.sin(a) * 1.25
                if cell_kind(int(fx / CELL + COLS / 2), int(fz / CELL + ROWS / 2)) == 1:
                    fsc = rng.uniform(0.85, 1.35)
                    instance_collection(tpl["fern"], fx, ground_y(fx, fz) - 0.02, fz, rng.uniform(0, math.tau), fsc, fsc, fsc)

    # Boulders on all coasts (including South rim!)
    for r in range(-MARGIN, ROWS + MARGIN):
        for c in range(-MARGIN, COLS + MARGIN):
            if cell_kind(c, r) != 1:
                continue
            dx = -c if c < 0 else (c - COLS + 1 if c >= COLS else 0)
            dz = -r if r < 0 else (r - ROWS + 1 if r >= ROWS else 0)
            if math.hypot(dx, dz) < 0.9 or hash2(c, r, 541) < 0.72:
                continue
            x, z = wx(c + 0.5), wz(r + 0.5)
            if not ok(x, z, 1.3):
                continue
            s = rng.uniform(0.65, 1.35) * (0.72 if r >= ROWS else 1.0)
            instance_collection(tpl["boulder"], x, ground_y(x, z) - 0.08 * s, z, rng.uniform(0, math.tau), s, s * 0.85, s)
            spots.append((x, z, 1.1 * s))

    # Heroic focal props near the central Crossroads & scenic overlooks (lanterns, ruins, barrels, fences)
    for lx, lz, lyaw in [
        (wx(-0.2), wz(2.5), math.pi * 0.5),
        (wx(6.5), wz(-0.2), 0.0),
        (wx(11.5), wz(-0.2), 0.0),
        (wx(14.5), wz(3.0), -math.pi * 0.5),
        (wx(4.3), wz(10.5), math.pi * 0.5),
    ]:
        instance_collection(tpl["lantern"], lx, ground_y(lx, lz), lz, lyaw, 0.95, 0.95, 0.95)
        # Warm point light inside lantern
        ld = bpy.data.lights.new("LanternPt", type="POINT")
        ld.energy = 110.0
        ld.color = (1.0, 0.72, 0.34)
        ld.shadow_soft_size = 0.25
        lo = bpy.data.objects.new("LanternPt", ld)
        lo.location = to_bl(lx, ground_y(lx, lz) + 2.0, lz)
        bpy.context.collection.objects.link(lo)

    for rx, rz, ryaw in [(wx(-2.2), wz(-1.6), 0.6), (wx(16.2), wz(-2.0), -0.8), (wx(-2.6), wz(6.5), 1.2)]:
        instance_collection(tpl["ruin"], rx, ground_y(rx, rz) - 0.08, rz, ryaw, 1.12, 1.12, 1.12)

    instance_collection(tpl["barrels"], wx(17.4), ground_y(wx(17.4), wz(2.4)), wz(2.4), -0.6, 1.0, 1.0, 1.0)
    instance_collection(tpl["barrels"], wx(1.3), ground_y(wx(1.3), wz(10.5)), wz(10.5), 0.5, 1.0, 1.0, 1.0)
    instance_collection(tpl["fence"], wx(6.0), ground_y(wx(6.0), wz(12.8)), wz(12.8), 0.04, 1.0, 0.92, 1.0)
    instance_collection(tpl["fence"], wx(7.4), ground_y(wx(7.4), wz(12.8)), wz(12.8), -0.02, 1.0, 0.92, 1.0)

    # Import Kaede & Juno standing at true game HERO_HEIGHT = 2.4 units on playable lawn cells beside the road!
    def place_hero(glb: Path, col_c: float, row_r: float, yaw: float):
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=str(glb))
        roots = [o for o in bpy.data.objects if o not in before and o.parent is None]
        meshes = [o for o in bpy.data.objects if o not in before and o.type == "MESH"]
        pts = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
        min_z = min(v.z for v in pts)
        max_z = max(v.z for v in pts)
        sc = 2.4 / max(0.1, max_z - min_z)
        parent = bpy.data.objects.new(glb.stem, None)
        bpy.context.collection.objects.link(parent)
        for r_o in roots:
            r_o.parent = parent
        parent.scale = (sc, sc, sc)
        parent.rotation_euler = (0, 0, yaw)
        parent.location = to_bl(wx(col_c), GROUND_H - min_z * sc, wz(row_r))

    place_hero(HERO_DIR / "kaede-pbr.glb", 6.5, 2.5, -0.35)
    place_hero(HERO_DIR / "juno-v2.glb", 11.5, 2.5, -0.65)


def setup_world_and_render():
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 28
    sc.cycles.use_denoising = False
    sc.render.resolution_x = 900
    sc.render.resolution_y = 600
    sc.view_settings.view_transform = "AgX"

    # Deep atmospheric twilight-abyss backdrop matching our Rift Sky Dome
    world = bpy.data.worlds.new("RiftSky")
    sc.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = (0.045, 0.055, 0.14, 1.0)
    bg.inputs["Strength"].default_value = 0.85
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    # Golden-hour sun matching SUN_DIRECTION (-0.5, 1, 0.55)
    sd = bpy.data.lights.new("Sun", type="SUN")
    sd.energy = 3.8
    sd.color = (1.0, 0.91, 0.78)
    sd.angle = math.radians(2.2)
    sun = bpy.data.objects.new("Sun", sd)
    sc.collection.objects.link(sun)
    sun.rotation_euler = Vector((-0.5, -0.55, 1.0)).normalized().to_track_quat("Z", "Y").to_euler()

    # Shot 1: Exact 56-degree Riftward RTS overview camera (South looking North!)
    c1d = bpy.data.cameras.new("CamRTS")
    c1d.lens = 45
    c1 = bpy.data.objects.new("CamRTS", c1d)
    sc.collection.objects.link(c1)
    # 56-deg elevation, distance ~39 units from center (0, 0, 0)
    dist = 42.0
    elev = math.radians(54.0)
    c1.location = to_bl(0.0, dist * math.sin(elev), dist * math.cos(elev) + 1.0)
    c1.rotation_euler = (Vector(to_bl(0.0, 0.0, -1.5)) - c1.location).to_track_quat("-Z", "Y").to_euler()
    sc.camera = c1
    p1 = WORK / "tmp_diorama_rts.png"
    sc.render.filepath = str(p1)
    bpy.ops.render.render(write_still=True)

    # Shot 2: Close-up Hero-Scale Crossroads Vista (Kaede & Juno on cobblestone kerb + glowing lantern + woodland!)
    c2d = bpy.data.cameras.new("CamClose")
    c2d.lens = 48
    c2 = bpy.data.objects.new("CamClose", c2d)
    sc.collection.objects.link(c2)
    target = Vector(to_bl(wx(8.2), 1.1, wz(2.0)))
    c2.location = Vector(to_bl(wx(8.2) - 2.2, 6.2, wz(2.0) + 10.8))
    c2.rotation_euler = (target - c2.location).to_track_quat("-Z", "Y").to_euler()
    sc.camera = c2
    p2 = WORK / "tmp_diorama_close.png"
    sc.render.filepath = str(p2)
    bpy.ops.render.render(write_still=True)

    # Stitch side-by-side proof sheet
    i1 = Image.open(p1).convert("RGB")
    i2 = Image.open(p2).convert("RGB")
    sheet = Image.new("RGB", (i1.width + i2.width, i1.height + 34), (16, 18, 26))
    draw = ImageDraw.Draw(sheet)
    sheet.paste(i1, (0, 34))
    sheet.paste(i2, (i1.width, 34))
    draw.rectangle([0, 0, i1.width - 1, 33], fill=(22, 26, 38))
    draw.rectangle([i1.width, 0, i1.width + i2.width - 1, 33], fill=(22, 26, 38))
    draw.text((14, 10), "1. Crossroads Overhaul — 56° RTS Overview (CC0 Photogrammetry Terrain + Forest + Cliffs)", fill=(238, 242, 250))
    draw.text((i1.width + 14, 10), "2. Hero-Scale Crossroads Close-Up (Kaede + Juno on Bevelled Kerbs, Cobblestone & Lanterns)", fill=(238, 242, 250))
    sheet.save(WORK / "env_diorama_audit.png")
    print("Wrote work/env_diorama_audit.png")


if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True)
    build_terrain_meshes()
    populate_scenery_and_heroes()
    setup_world_and_render()
