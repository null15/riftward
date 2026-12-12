// Dev-only viewer for generated assets. Served by the Vite dev server, never built:
//   /tools/meshy/view.html?id=kaede&file=clips&clip=Idle&cam=front&yaw=0&t=0.5
// cam: front (whole body), face (head close-up), game (the in-game camera tilt and size).
// yaw turns the model in degrees. t freezes the clip at that second (omit to play).
// shots=4 draws four yaws side by side, `step` degrees apart (default: a full turn divided by shots).
// Line-up: ids=kaede-v2,brann-v2,... draws several models in a row (cam=front only). clipAt=<index> picks
// each model's clip by position instead of name (0 idle, 1 attack, 2 cast); tf=0.5 freezes every clip at
// that fraction of its own length.
import {
  ACESFilmicToneMapping,
  AnimationMixer,
  Box3,
  Color,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const q = new URLSearchParams(location.search);
const id = q.get('id') ?? 'kaede';
const file = q.get('file') ?? 'clips';
const clipName = q.get('clip');
const cam = q.get('cam') ?? 'front';
const yaw = Number(q.get('yaw') ?? 0);
const freeze = q.get('t');
const ids = q.get('ids')?.split(',') ?? [id];
const clipAt = q.get('clipAt');
const tf = q.get('tf');
const shots = ids.length > 1 ? 1 : Number(q.get('shots') ?? 1);
const step = Number(q.get('step') ?? 360 / shots);
const info = document.getElementById('info')!;

const renderer = new WebGLRenderer({ antialias: true });
renderer.toneMapping = ACESFilmicToneMapping;
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

const scene = new Scene();
scene.background = new Color('#23212b');
scene.add(new HemisphereLight(0xcfd8ff, 0x3a3040, 1.3));
const sun = new DirectionalLight(0xfff0dc, 2.4);
sun.position.set(-3, 6, 5);
scene.add(sun);
const floor = new Mesh(new PlaneGeometry(40, 40), new MeshStandardMaterial({ color: '#3f4a45', roughness: 0.95 }));
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

const camera = new PerspectiveCamera(38, 1, 0.05, 200);

const loader = new GLTFLoader();
const loaded = await Promise.all(ids.map((one) => loader.loadAsync(`/assets-src/${one}/${file}.glb`)));
const mixers: AnimationMixer[] = [];
let size = new Vector3();
const spacing = 1.15;
loaded.forEach((g, i) => {
  const m = g.scene;
  scene.add(m);
  // Normalise: feet on the floor, 1.7 units tall, as in the game.
  const b = new Box3().setFromObject(m);
  size = b.getSize(new Vector3());
  const k = 1.7 / size.y;
  m.scale.setScalar(k);
  m.position.set((i - (loaded.length - 1) / 2) * spacing, -b.min.y * k, 0);
  m.rotation.y = (yaw * Math.PI) / 180;
  const mx = new AnimationMixer(m);
  const c = clipAt !== null ? g.animations[Number(clipAt)] : (g.animations.find((a) => a.name === clipName) ?? g.animations[0]);
  if (c) mx.clipAction(c).play();
  if (tf !== null && c) mx.setTime(Number(tf) * c.duration);
  else if (freeze !== null) mx.setTime(Number(freeze));
  mixers.push(mx);
});
const gltf = loaded[0];
const model = gltf.scene;
const clip = clipAt !== null ? gltf.animations[Number(clipAt)] : (gltf.animations.find((a) => a.name === clipName) ?? gltf.animations[0]);
const frozen = freeze !== null || tf !== null;

let tris = 0;
model.traverse((o) => {
  const m = o as Mesh;
  if (m.isMesh) tris += (m.geometry.index?.count ?? m.geometry.getAttribute('position').count) / 3;
});
info.textContent =
  `${ids.join(', ')} (${file}.glb)  ${tris} tris in the first  raw size ${size.x.toFixed(2)} x ${size.y.toFixed(2)} x ${size.z.toFixed(2)}\n` +
  `clips: ${gltf.animations.map((a) => `${a.name} ${a.duration.toFixed(2)}s`).join(', ') || 'none'}\n` +
  `showing: ${clip?.name ?? 'bind pose'}  cam=${cam}`;

function aim(aspect: number): void {
  camera.aspect = aspect;
  if (cam === 'face') {
    camera.position.set(0, 1.56, 0.95);
    camera.lookAt(0, 1.52, 0);
  } else if (cam === 'game') {
    // Same tilt and framing as src/render/camera.ts at default zoom: a hero is 1/8 of the screen height.
    const e = (56 * Math.PI) / 180;
    const d = (1.7 * Math.cos(e)) / (2 * Math.tan((38 * Math.PI) / 360) * (1 / 8)) + 1.7 * Math.sin(e);
    camera.position.set(0, Math.sin(e) * d, Math.cos(e) * d);
    camera.lookAt(0, 0, 0);
  } else if (ids.length > 1) {
    const half = Math.tan((38 * Math.PI) / 360);
    const d = Math.max(4.3, ((ids.length * spacing) / 2 + 0.3) / (half * aspect));
    camera.position.set(0, 1.0, d);
    camera.lookAt(0, 0.88, 0);
  } else {
    camera.position.set(0, 1.0, 4.3);
    camera.lookAt(0, 0.88, 0);
  }
  camera.updateProjectionMatrix();
}

let last = performance.now();
// A frozen pose needs only a few frames; stopping keeps a software-rendered page responsive to screenshots.
let drawn = 0;
function frame(now: number): void {
  const dt = (now - last) / 1000;
  last = now;
  if (!frozen) for (const mx of mixers) mx.update(dt);
  const w = innerWidth;
  const h = innerHeight;
  renderer.setSize(w, h, false);
  renderer.setScissorTest(shots > 1);
  for (let i = 0; i < shots; i++) {
    const x = Math.floor((w * i) / shots);
    const vw = Math.floor(w / shots);
    renderer.setViewport(x, 0, vw, h);
    renderer.setScissor(x, 0, vw, h);
    if (shots > 1) model.rotation.y = ((yaw + step * i) * Math.PI) / 180;
    aim(vw / h);
    renderer.render(scene, camera);
  }
  drawn++;
  if (!frozen || drawn < 3) requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
(window as unknown as { viewerReady: boolean }).viewerReady = true;
