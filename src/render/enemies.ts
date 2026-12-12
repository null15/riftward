import {
  type AnimationClip,
  AnimationMixer,
  Box3,
  Color,
  DataTexture,
  DynamicDrawUsage,
  type BufferGeometry,
  type Group,
  InstancedMesh,
  type Material,
  Matrix4,
  type Mesh,
  MeshStandardMaterial,
  MeshToonMaterial,
  NearestFilter,
  type Object3D,
  Quaternion,
  RedFormat,
  type Scene,
  SphereGeometry,
  Vector3,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

/**
 * Enemy bodies. Regular enemies are Meshy models without a rig, drawn as one instanced mesh per kind and moved by
 * code (a hop, a hover). The elite and the boss that walk are rigged models, one animated copy per live enemy. A
 * kind whose model has not loaded yet, or has none, is a sphere in its colour, so the game never waits on a file.
 *
 * An enemy a portal contract brought wears its kind's pact variant (`bodyKind`): the same shape and size in ivory
 * and gold with a hot-magenta pact seal, so it never looks like a regular mob. A variant is a kind of its own here,
 * with its own instanced mesh or rig; the sim knows nothing of it.
 */

interface ModelEntry {
  file: string;
  /** A rigged model with a walk clip, cloned per enemy, instead of an instanced mesh. */
  rigged?: boolean;
  /** Height above the ground, in body diameters: floaters hover. */
  hover?: number;
  /** Width of the body in sphere diameters (unrigged) or height in sphere diameters (rigged). */
  size?: number;
}

const MODELS: Record<string, ModelEntry> = {
  'rift-slime': { file: 'models/rift-slime.glb', size: 1.2 },
  swarmling: { file: 'models/swarmling.glb', size: 1.25 },
  wisp: { file: 'models/wisp.glb', hover: 0.35, size: 1.1 },
  construct: { file: 'models/construct.glb', size: 1.15 },
  'world-eater': { file: 'models/world-eater.glb', hover: 0.12, size: 1.1 },
  'rift-knight': { file: 'models/rift-knight.glb', rigged: true, size: 1.35 },
  'rift-tyrant': { file: 'models/rift-tyrant.glb', rigged: true, size: 1.35 },
  // Portal contract variants. The pact wisp's seal stands above its orb, so it is narrower for its height.
  'rift-slime-pact': { file: 'models/rift-slime-pact.glb', size: 1.2 },
  'swarmling-pact': { file: 'models/swarmling-pact.glb', size: 1.25 },
  'wisp-pact': { file: 'models/wisp-pact.glb', hover: 0.35, size: 1.0 },
  'construct-pact': { file: 'models/construct-pact.glb', size: 1.15 },
  'rift-knight-pact': { file: 'models/rift-knight-pact.glb', rigged: true, size: 1.35 },
};

/** Enemy def id to the body of its portal contract variant, for the kinds that have one. */
const PACT = new Map(
  Object.keys(MODELS)
    .filter((kind) => MODELS[`${kind}-pact`])
    .map((kind) => [kind, `${kind}-pact`]),
);

/** The body an enemy is drawn with: its def id, or its pact variant when a portal contract brought it. */
export function bodyKind(defId: string, contract: boolean): string {
  return (contract && PACT.get(defId)) || defId;
}

/** Instances per regular kind; more of one kind than this are drawn as spheres. */
const MAX_PER_KIND = 400;
const MAX_SPHERES = 600;
/** Walk clip speed for one cell per second of enemy speed. */
const WALK_RATE = 0.9;

export interface EnemyBodies {
  /** Starts a frame. */
  begin(): void;
  /**
   * One live enemy this frame: its body (`bodyKind`), its id, its ground position, its heading (rotation around Y,
   * 0 faces +Z), its size scale, its hit flash (1 on the hit frame, fading to 0), its colour and its hop height, in
   * world units.
   */
  add(kind: string, id: number, x: number, z: number, yaw: number, k: number, hit: number, color: Color, hop: number): void;
  /** Ends the frame: uploads instances, plays the walks and drops the copies of enemies that are gone. */
  end(dt: number): void;
  dispose(): void;
}

interface FlatKind {
  mesh: InstancedMesh;
  /** Scale that makes the model one unit wide. */
  unit: number;
  count: number;
}

interface RigKind {
  scene: Group;
  /** Scale that makes the model one unit tall, and the lift that puts its feet on y = 0 at that scale. */
  unit: number;
  lift: number;
  walk: AnimationClip | undefined;
  material: Map<Material, MeshToonMaterial>;
}

interface Walker {
  root: Object3D;
  mixer: AnimationMixer;
  materials: MeshToonMaterial[];
  seen: boolean;
}

export function createEnemyBodies(scene: Scene, radius: number): EnemyBodies {
  const loader = new GLTFLoader();
  const owned: { dispose(): void }[] = [];
  let disposed = false;

  // The same two-tone ramp as the heroes, so everything on the field shares one cel look.
  const ramp = new DataTexture(new Uint8Array([132, 132, 232, 255]), 4, 1, RedFormat);
  ramp.minFilter = ramp.magFilter = NearestFilter;
  ramp.needsUpdate = true;
  owned.push(ramp);

  const sphereGeometry = new SphereGeometry(radius, 16, 12);
  const sphereMaterial = new MeshStandardMaterial({ roughness: 0.5 });
  const spheres = new InstancedMesh(sphereGeometry, sphereMaterial, MAX_SPHERES);
  owned.push(sphereGeometry, sphereMaterial, spheres);
  spheres.instanceMatrix.setUsage(DynamicDrawUsage);
  spheres.frustumCulled = false;
  spheres.castShadow = true;
  spheres.count = 0;
  scene.add(spheres);
  let sphereCount = 0;

  const flat = new Map<string, FlatKind>();
  const rigs = new Map<string, RigKind>();
  const walkers = new Map<number, Walker>();

  const toon = (map: MeshStandardMaterial['map']): MeshToonMaterial => {
    const material = new MeshToonMaterial({ map, gradientMap: ramp, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.22 });
    owned.push(material);
    return material;
  };

  for (const [kind, entry] of Object.entries(MODELS)) {
    loader
      .loadAsync(new URL(entry.file, document.baseURI).href)
      .then((gltf) => {
        if (disposed) return;
        gltf.scene.updateMatrixWorld(true);
        if (entry.rigged) {
          const box = new Box3().setFromObject(gltf.scene);
          const height = box.max.y - box.min.y;
          const material = new Map<Material, MeshToonMaterial>();
          gltf.scene.traverse((node) => {
            const mesh = node as Mesh;
            if (!mesh.isMesh) return;
            const source = mesh.material as MeshStandardMaterial;
            if (!material.has(source)) material.set(source, toon(source.map));
            owned.push(mesh.geometry, source);
            if (source.map) owned.push(source.map);
          });
          rigs.set(kind, { scene: gltf.scene, unit: 1 / height, lift: -box.min.y / height, walk: gltf.animations[0], material });
          return;
        }
        // One mesh per unrigged model: bake its node transform, stand it on y = 0 and centre it.
        let source: Mesh | undefined;
        gltf.scene.traverse((node) => {
          if (!source && (node as Mesh).isMesh) source = node as Mesh;
        });
        if (!source) throw new Error('no mesh');
        const geometry: BufferGeometry = source.geometry.clone();
        geometry.applyMatrix4(source.matrixWorld);
        geometry.computeBoundingBox();
        const box = geometry.boundingBox!;
        geometry.translate(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
        const width = Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
        const original = source.material as MeshStandardMaterial;
        const mesh = new InstancedMesh(geometry, toon(original.map), MAX_PER_KIND);
        owned.push(geometry, mesh, source.geometry, original);
        if (original.map) owned.push(original.map);
        mesh.instanceMatrix.setUsage(DynamicDrawUsage);
        mesh.setColorAt(0, new Color(1, 1, 1)); // creates the colour attribute used for the hit flash
        mesh.frustumCulled = false; // instances move every frame
        mesh.castShadow = true;
        mesh.count = 0;
        scene.add(mesh);
        flat.set(kind, { mesh, unit: 1 / width, count: 0 });
      })
      .catch((error: unknown) => {
        console.warn(`enemy model ${entry.file} failed to load; spheres stay`, error);
      });
  }

  const matrix = new Matrix4();
  const position = new Vector3();
  const rotation = new Quaternion();
  const scale = new Vector3();
  const up = new Vector3(0, 1, 0);
  const flashColor = new Color();
  const tint = new Color();
  const white = new Color(1, 1, 1);

  return {
    begin() {
      sphereCount = 0;
      for (const kind of flat.values()) kind.count = 0;
      for (const walker of walkers.values()) walker.seen = false;
    },

    add(kind, id, x, z, yaw, k, hit, color, hop) {
      const entry = MODELS[kind];
      const diameter = 2 * radius * k;
      const puff = 1 + 0.12 * hit;
      const instanced = flat.get(kind);
      if (entry && instanced && instanced.count < MAX_PER_KIND) {
        const s = instanced.unit * diameter * (entry.size ?? 1) * puff;
        const y = hop + (entry.hover ?? 0) * diameter;
        rotation.setFromAxisAngle(up, yaw);
        instanced.mesh.setMatrixAt(instanced.count, matrix.compose(position.set(x, y, z), rotation, scale.setScalar(s)));
        // A hit brightens the texture towards white for a moment (colours above 1 lighten a multiplied map).
        instanced.mesh.setColorAt(instanced.count, flashColor.copy(white).multiplyScalar(1 + 1.6 * hit));
        instanced.count++;
        return;
      }
      const rig = flat.has(kind) ? undefined : rigs.get(kind);
      if (entry && rig) {
        let walker = walkers.get(id);
        if (!walker) {
          const root = cloneSkinned(rig.scene);
          const materials: MeshToonMaterial[] = [];
          root.traverse((node) => {
            const mesh = node as Mesh;
            if (!mesh.isMesh) return;
            // Each walker owns its material copy, so its hit flash lights only itself.
            const own = rig.material.get(mesh.material as Material)!.clone();
            materials.push(own);
            mesh.material = own;
            mesh.castShadow = true;
            mesh.frustumCulled = false;
          });
          const mixer = new AnimationMixer(root);
          if (rig.walk) {
            const walk = mixer.clipAction(rig.walk);
            walk.time = (id * 0.29) % rig.walk.duration;
            walk.play();
          }
          scene.add(root);
          walker = { root, mixer, materials, seen: true };
          walkers.set(id, walker);
        }
        walker.seen = true;
        const height = diameter * (entry.size ?? 1) * puff;
        walker.root.scale.setScalar(rig.unit * height);
        walker.root.position.set(x, rig.lift * height, z);
        walker.root.rotation.set(0, yaw, 0);
        for (const material of walker.materials) material.emissiveIntensity = 0.22 + 1.4 * hit;
        walker.mixer.timeScale = WALK_RATE;
        return;
      }
      if (sphereCount >= MAX_SPHERES) return;
      spheres.setMatrixAt(sphereCount, matrix.compose(position.set(x, radius * k + hop, z), rotation.identity(), scale.setScalar(k * puff)));
      spheres.setColorAt(sphereCount, hit > 0 ? tint.copy(color).lerp(white, 0.85 * hit) : color);
      sphereCount++;
    },

    end(dt) {
      spheres.count = sphereCount;
      spheres.instanceMatrix.needsUpdate = true;
      if (spheres.instanceColor) spheres.instanceColor.needsUpdate = true;
      for (const kind of flat.values()) {
        kind.mesh.count = kind.count;
        kind.mesh.instanceMatrix.needsUpdate = true;
        if (kind.mesh.instanceColor) kind.mesh.instanceColor.needsUpdate = true;
      }
      for (const [id, walker] of walkers) {
        if (!walker.seen) {
          walker.mixer.stopAllAction();
          walker.root.removeFromParent();
          for (const material of walker.materials) material.dispose();
          walkers.delete(id);
        } else walker.mixer.update(dt);
      }
    },

    dispose() {
      disposed = true;
      for (const walker of walkers.values()) {
        walker.mixer.stopAllAction();
        walker.root.removeFromParent();
        for (const material of walker.materials) material.dispose();
      }
      walkers.clear();
      for (const kind of flat.values()) kind.mesh.removeFromParent();
      spheres.removeFromParent();
      for (const resource of owned) resource.dispose();
    },
  };
}
