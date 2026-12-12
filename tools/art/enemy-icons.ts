// Dev-time only: see enemy-icons.html. Renders each enemy model the way the field draws it (toon ramp, its own
// texture as a faint emissive) from a three-quarter view, on a transparent background.
import {
  AmbientLight,
  AnimationMixer,
  Box3,
  DataTexture,
  DirectionalLight,
  Mesh,
  MeshStandardMaterial,
  MeshToonMaterial,
  NearestFilter,
  PerspectiveCamera,
  RedFormat,
  Scene,
  Sphere,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const KINDS: { kind: string; file: string; rigged?: boolean }[] = [
  { kind: 'rift-slime', file: 'models/rift-slime.glb' },
  { kind: 'swarmling', file: 'models/swarmling.glb' },
  { kind: 'wisp', file: 'models/wisp.glb' },
  { kind: 'construct', file: 'models/construct.glb' },
  { kind: 'world-eater', file: 'models/world-eater.glb' },
  { kind: 'rift-knight', file: 'models/rift-knight.glb', rigged: true },
  { kind: 'rift-tyrant', file: 'models/rift-tyrant.glb', rigged: true },
];

const SIZE = 256;
const params = new URLSearchParams(location.search);
const post = params.get('post');
const yaw = Number(params.get('yaw') ?? 28) * (Math.PI / 180);
const pitch = Number(params.get('pitch') ?? 14) * (Math.PI / 180);

const renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(SIZE, SIZE);
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = SRGBColorSpace;

const ramp = new DataTexture(new Uint8Array([132, 132, 232, 255]), 4, 1, RedFormat);
ramp.minFilter = ramp.magFilter = NearestFilter;
ramp.needsUpdate = true;

const loader = new GLTFLoader();
const out = document.getElementById('out')!;

async function icon(entry: (typeof KINDS)[number]): Promise<void> {
  const gltf = await loader.loadAsync(`/${entry.file}`);
  const scene = new Scene();
  scene.add(new AmbientLight(0xffffff, 1.3));
  const key = new DirectionalLight(0xffffff, 2.4);
  key.position.set(-2, 4, 5);
  scene.add(key);
  const rim = new DirectionalLight(0xc9a8ff, 1.2);
  rim.position.set(3, 2, -4);
  scene.add(rim);

  const model = gltf.scene;
  model.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;
    const source = mesh.material as MeshStandardMaterial;
    mesh.material = new MeshToonMaterial({ map: source.map, gradientMap: ramp, emissive: '#ffffff', emissiveMap: source.map, emissiveIntensity: 0.22 });
  });
  scene.add(model);
  if (entry.rigged && gltf.animations[0]) {
    const mixer = new AnimationMixer(model);
    const action = mixer.clipAction(gltf.animations[0]);
    action.play();
    mixer.setTime(gltf.animations[0].duration * 0.25);
  }
  model.updateMatrixWorld(true);
  const box = new Box3().setFromObject(model, true);
  const sphere = box.getBoundingSphere(new Sphere());
  const centre = box.getCenter(new Vector3());

  const camera = new PerspectiveCamera(24, 1, 0.01, 1000);
  const distance = (sphere.radius / Math.sin((24 * Math.PI) / 360)) * 0.92;
  camera.position.set(
    centre.x + Math.sin(yaw) * Math.cos(pitch) * distance,
    centre.y + Math.sin(pitch) * distance,
    centre.z + Math.cos(yaw) * Math.cos(pitch) * distance,
  );
  camera.lookAt(centre);
  renderer.render(scene, camera);

  const figure = document.createElement('figure');
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  canvas.getContext('2d')!.drawImage(renderer.domElement, 0, 0);
  figure.append(canvas, Object.assign(document.createElement('figcaption'), { textContent: entry.kind }));
  out.append(figure);
  if (post) {
    const blob = await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b!), 'image/png'));
    await fetch(`${post}/${entry.kind}.png`, { method: 'POST', body: blob });
  }
}

for (const entry of KINDS) await icon(entry);
document.title = 'Enemy icons: done';
