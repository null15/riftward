import { BoxGeometry, ConeGeometry, Group, Mesh, MeshStandardMaterial, type Raycaster, Vector3 } from 'three';

/**
 * The clickable buildings on the map (DESIGN.md, "Buildings"). Placeholder
 * blocks until the modelled buildings land: a stone base and a roof per
 * building, on its own footprint. The interface is the one the models keep.
 */
export type BuildingId = 'tavern' | 'armoury' | 'portal';

export interface BuildingSpec {
  id: BuildingId;
  col: number;
  row: number;
  cols: number;
  rows: number;
}

export interface BuildingViews {
  group: Group;
  /** World point just above the roof, for the nameplate. */
  anchor(id: BuildingId): Vector3;
  /** Hit test against the drawn meshes. */
  pick(raycaster: Raycaster): BuildingId | null;
  setHover(id: BuildingId | null): void;
  setOpen(id: BuildingId | null): void;
  update(dt: number): void;
  dispose(): void;
}

const ROOF: Record<BuildingId, string> = { tavern: '#8a4b2f', armoury: '#4d5866', portal: '#6a3f8f' };

export function createBuildings(specs: BuildingSpec[], toWorld: (col: number, row: number) => Vector3, _quality: 'low' | 'high'): BuildingViews {
  const group = new Group();
  const anchors = new Map<BuildingId, Vector3>();
  const materials: MeshStandardMaterial[] = [];
  const geometries = [new BoxGeometry(1, 1, 1), new ConeGeometry(0.75, 1, 4)];
  const bodies = new Map<BuildingId, MeshStandardMaterial>();
  for (const spec of specs) {
    const a = toWorld(spec.col, spec.row);
    const b = toWorld(spec.col + spec.cols, spec.row + spec.rows);
    const w = (b.x - a.x) * 0.8;
    const d = (b.z - a.z) * 0.8;
    const body = new MeshStandardMaterial({ color: '#b9ad97', roughness: 0.9 });
    const roofMaterial = new MeshStandardMaterial({ color: ROOF[spec.id], roughness: 0.8 });
    materials.push(body, roofMaterial);
    bodies.set(spec.id, body);
    const base = new Mesh(geometries[0], body);
    base.scale.set(w, 1.8, d);
    base.position.set((a.x + b.x) / 2, 0.9, (a.z + b.z) / 2);
    const roof = new Mesh(geometries[1], roofMaterial);
    roof.scale.set(w, 1.4, d);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(base.position.x, 1.8 + 0.7, base.position.z);
    for (const mesh of [base, roof]) {
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.userData.buildingId = spec.id;
      group.add(mesh);
    }
    anchors.set(spec.id, new Vector3(base.position.x, 3.6, base.position.z));
  }
  let hover: BuildingId | null = null;
  let open: BuildingId | null = null;
  const paint = (): void => {
    for (const [id, material] of bodies) material.emissive.setRGB(id === open ? 0.12 : id === hover ? 0.06 : 0, id === open ? 0.16 : id === hover ? 0.06 : 0, id === open ? 0.15 : id === hover ? 0.06 : 0);
  };
  return {
    group,
    anchor: (id) => anchors.get(id) ?? new Vector3(),
    pick(raycaster) {
      const hit = raycaster.intersectObject(group, true)[0];
      return (hit?.object.userData.buildingId as BuildingId | undefined) ?? null;
    },
    setHover(id) {
      hover = id;
      paint();
    },
    setOpen(id) {
      open = id;
      paint();
    },
    update() {},
    dispose() {
      for (const m of materials) m.dispose();
      for (const g of geometries) g.dispose();
    },
  };
}
