import {
  AdditiveBlending,
  type Camera,
  CanvasTexture,
  Color,
  DodecahedronGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  type Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
} from 'three';
import { glowTexture } from './procedural';

/**
 * The enemy spawn: a rift torn open across the road where it starts. A jagged vertical wound in the world,
 * dark inside with a hot ember rim, standing on a scorched patch of cracked road, with broken stone
 * hanging round it and embers blowing out. Enemies come through it: the tear is solid, so a body
 * half-way out is cut by it, and each one grows out of it over its first cell.
 *
 * It must never be mistaken for the player's Portal building (a stone ring with a violet and pink
 * swirl), so it has no ring, no stone frame and no violet: crimson, black and ember gold only.
 *
 * Cost: one opaque quad and one blended quad with small shaders, two ground quads, one instanced mesh of
 * rocks and one of embers. Everything moves on the render clock.
 */
export interface Rift {
  /** Height of the tear's top above the road, for framing the opening view. */
  readonly top: number;
  /**
   * How an enemy `dist` cells along the road looks as it comes out: `scale` grows from 0.45 to 1 and
   * `glow` (a white hit-flash share) fades from 0.6 to 0 over the first cell. Also flares the rift.
   */
  emerge(dist: number, out: { scale: number; glow: number }): void;
  update(dt: number, camera: Camera): void;
  dispose(): void;
}

/** Tear size in world units. The road is 4 units (two cells) wide. */
const WIDTH = 3.4;
const HEIGHT = 4.4;
/** Over this many cells an enemy grows out of the tear. */
const EMERGE = 1.1;

const PALETTE = {
  void: new Color('#070204'),
  deep: new Color('#4a0610'),
  rim: new Color(2.4, 0.75, 0.22),
  core: new Color(2.6, 1.6, 0.8),
  ember: new Color(1.6, 0.32, 0.08),
  halo: new Color(0.95, 0.12, 0.06),
  rock: '#2b2224',
};

/** The tear's outline and noise, shared by the solid tear and its glow. `tear(uv)` is > 0 inside. */
const TEAR_GLSL = /* glsl */ `
  uniform float uTime;
  uniform float uFlare;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  /** A random value per node, joined by straight lines: sharp kinks, not smooth waves. */
  float zig(float y, float n, float seed) {
    float t = y * n;
    float i = floor(t);
    return mix(hash(vec2(i, seed)), hash(vec2(i + 1.0, seed)), fract(t));
  }
  /** Half width of the tear at height y (0 at the road, 1 at the top), in units of the tear's width. */
  float halfWidth(float y) {
    // Fuller low down where the bodies come through, pinched to splinters at both ends.
    float body = pow(max(sin(3.14159 * clamp(y, 0.0, 1.0)), 0.0), 0.6) * (1.0 - 0.3 * y);
    // Torn edges: coarse straight-cut jags that hold still, and fine ones that crawl.
    float jag = zig(y, 9.0, 3.1) * 0.7 + zig(y, 23.0, 5.3) * 0.35 + noise(vec2(y * 31.0, uTime * 1.2)) * 0.12;
    return body * (0.13 + 0.22 * jag + 0.03 * uFlare);
  }
  /** The tear's centre line zigzags like a crack. */
  float centre(float y) { return (zig(y, 6.0, 7.7) - 0.5) * 0.16 + (zig(y, 15.0, 2.2) - 0.5) * 0.06; }
`;

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/** The solid tear: a dark void that flows inwards, a glow deep in the middle, and a hot torn rim. */
const TEAR_FRAGMENT = /* glsl */ `
  ${TEAR_GLSL}
  uniform vec3 uVoid;
  uniform vec3 uDeep;
  uniform vec3 uRim;
  uniform vec3 uCore;
  varying vec2 vUv;
  void main() {
    float y = vUv.y;
    float x = vUv.x - 0.5 - centre(y);
    float hw = halfWidth(y);
    float inside = hw - abs(x);
    if (inside < 0.0) discard;
    float across = abs(x) / max(hw, 1e-3);
    // Streaks pulled in towards the middle and down into the dark.
    float flow = noise(vec2(across * 4.0 - uTime * 0.8, y * 5.0 + uTime * 0.35));
    float streak = noise(vec2(x * 30.0, y * 3.0 - uTime * 1.6));
    vec3 color = mix(uVoid, uDeep, smoothstep(0.35, 0.95, flow) * (0.4 + 0.6 * across));
    color += uDeep * 0.7 * smoothstep(0.6, 1.0, streak) * (1.0 - across);
    // A slit of hot light deep inside, breathing.
    float slit = exp(-across * across * 40.0) * (0.35 + 0.25 * sin(uTime * 2.3 + y * 9.0) + 0.6 * uFlare);
    color += uCore * slit * smoothstep(0.0, 0.25, y) * smoothstep(1.0, 0.7, y);
    // The torn rim: hot and thin, with a darker scorched band just inside it.
    float rimWidth = 0.022 + 0.01 * uFlare;
    float rim = 1.0 - smoothstep(0.0, rimWidth, inside);
    float scorch = smoothstep(rimWidth, rimWidth * 3.0, inside);
    color *= mix(0.45, 1.0, scorch);
    color = mix(color, uRim * (1.0 + 0.6 * uFlare), rim);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

/**
 * Round the tear, on a larger quad with normal blending: a thin crimson burn hugging the rim and a dark
 * stain spreading from it, as if the world round the wound were charred. Normal blending, so the grass
 * behind it does not turn the red to yellow.
 */
const GLOW_FRAGMENT = /* glsl */ `
  ${TEAR_GLSL}
  uniform vec3 uHalo;
  uniform vec2 uSpan;
  varying vec2 vUv;
  void main() {
    // The glow quad is uSpan times the tear's size, centred on it.
    float y = (vUv.y - 0.5) * uSpan.y + 0.5;
    float x = (vUv.x - 0.5) * uSpan.x - centre(y);
    float hw = halfWidth(y);
    float outside = abs(x) - hw;
    float ends = smoothstep(-0.12, 0.1, y) * smoothstep(1.12, 0.9, y);
    float flicker = 0.8 + 0.2 * noise(vec2(y * 6.0, uTime * 6.0));
    // Only outside the tear (the solid tear draws its own inside), and nothing at the quad's edges.
    float beyond = step(0.0, outside);
    float burn = exp(-outside * 26.0) * beyond;
    float stain = exp(-outside * 6.0) * beyond * (0.75 + 0.25 * noise(vec2(x * 14.0, y * 10.0 - uTime * 0.4)));
    vec2 q = abs(vUv - 0.5) * 2.0;
    float frame = (1.0 - smoothstep(0.6, 1.0, q.x)) * (1.0 - smoothstep(0.7, 1.0, q.y));
    float heat = clamp(burn * flicker * (1.0 + 0.8 * uFlare), 0.0, 1.0);
    vec3 color = mix(vec3(0.05, 0.006, 0.01), uHalo, heat);
    float alpha = clamp(heat * 0.95 + stain * 0.6, 0.0, 1.0) * ends * frame;
    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
  }
`;

/** Scorched, cracked road under the rift: dark burn fading out, for normal blending. */
function scorchTexture(size: number): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;
  // Darkest at the tear's foot (a fifth of the way down the texture), fading down the road.
  const g = ctx.createRadialGradient(c, size * 0.2, 0, c, size * 0.35, c);
  g.addColorStop(0, 'rgba(8,2,3,0.85)');
  g.addColorStop(0.45, 'rgba(14,4,5,0.55)');
  g.addColorStop(1, 'rgba(14,4,5,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** Cracks running out from the foot of the tear, white on transparent, for additive drawing. */
function crackTexture(size: number): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const u = size / 256;
  ctx.strokeStyle = 'white';
  ctx.shadowColor = 'white';
  ctx.lineCap = 'round';
  // A fixed seed, so the cracks are the same on every load.
  let seed = 7;
  const rand = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const crack = (x: number, y: number, angle: number, length: number, width: number, depth: number): void => {
    ctx.beginPath();
    ctx.moveTo(x, y);
    let px = x;
    let py = y;
    let a = angle;
    const steps = 6;
    for (let i = 1; i <= steps; i++) {
      a += (rand() - 0.5) * 0.9;
      px += Math.cos(a) * (length / steps);
      py += Math.sin(a) * (length / steps);
      ctx.lineTo(px, py);
      if (depth > 0 && rand() < 0.3) {
        ctx.lineWidth = width;
        ctx.globalAlpha = 0.9;
        ctx.stroke();
        crack(px, py, a + (rand() < 0.5 ? -1 : 1) * (0.5 + rand() * 0.5), length * 0.45, width * 0.6, depth - 1);
        ctx.beginPath();
        ctx.moveTo(px, py);
      }
    }
    ctx.lineWidth = width;
    ctx.globalAlpha = 0.9;
    ctx.shadowBlur = 4 * u;
    ctx.stroke();
  };
  // The tear's foot is a fifth of the way down; cracks run out across the road and down it.
  const fx = 128 * u;
  const fy = 52 * u;
  for (let i = 0; i < 9; i++) {
    const angle = -Math.PI * 0.05 + (i / 8) * Math.PI * 1.1 + (rand() - 0.5) * 0.25;
    crack(fx + (rand() - 0.5) * 30 * u, fy, angle, (60 + rand() * 60) * u, (3.2 - (i % 3) * 0.6) * u, 2);
  }
  const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, 48 * u);
  g.addColorStop(0, 'rgba(255,255,255,0.5)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/**
 * @param base the road point at the tear's foot, in world units
 * @param heading the road's direction out of the rift, as a rotation about Y (0 is +Z)
 */
export function createRift(scene: Scene, base: Vector3, heading: number, quality: 'high' | 'low'): Rift {
  const owned: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(resource: T): T => {
    owned.push(resource);
    return resource;
  };
  const root = new Group();
  root.name = 'rift';
  root.position.copy(base);
  root.rotation.y = heading;
  scene.add(root);

  const uniforms = {
    uTime: { value: 0 },
    uFlare: { value: 0 },
    uVoid: { value: PALETTE.void },
    uDeep: { value: PALETTE.deep },
    uRim: { value: PALETTE.rim },
    uCore: { value: PALETTE.core },
    uHalo: { value: PALETTE.halo },
    uSpan: { value: new Vector2(1.7, 1.25) },
  };

  // The tear faces down the road (+Z in the root's frame), so it faces the camera on this map.
  const tear = new Mesh(
    own(new PlaneGeometry(WIDTH, HEIGHT).translate(0, HEIGHT / 2, 0)),
    own(new ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: TEAR_FRAGMENT, side: DoubleSide })),
  );
  root.add(tear);
  const glow = new Mesh(
    own(new PlaneGeometry(WIDTH * 1.7, HEIGHT * 1.25).translate(0, HEIGHT / 2, 0.02)),
    own(
      new ShaderMaterial({
        uniforms,
        vertexShader: VERTEX,
        fragmentShader: GLOW_FRAGMENT,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
      }),
    ),
  );
  glow.renderOrder = 2;
  root.add(glow);

  // Scorched, cracked road round its foot. Dim on purpose: nothing on the road outshines what walks on it.
  const size = quality === 'high' ? 256 : 128;
  const groundSize = 6.4;
  // Laid so the texture's foot point (a fifth of the way down it) sits under the tear.
  const ground = new PlaneGeometry(groundSize, groundSize).rotateX(-Math.PI / 2).translate(0, 0, groundSize * 0.3);
  own(ground);
  const scorch = new Mesh(ground, own(new MeshBasicMaterial({ map: own(scorchTexture(size)), transparent: true, depthWrite: false })));
  scorch.position.y = 0.02;
  scorch.renderOrder = 1;
  root.add(scorch);
  const crackMaterial = own(
    new MeshBasicMaterial({ map: own(crackTexture(size)), transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false }),
  );
  const cracks = new Mesh(ground, crackMaterial);
  cracks.position.y = 0.03;
  cracks.renderOrder = 2;
  root.add(cracks);

  // Broken stone hanging round the tear, drifting and turning, drawn in towards it.
  const rockCount = quality === 'high' ? 9 : 6;
  const rocks = new InstancedMesh(
    own(new DodecahedronGeometry(0.3, 0)),
    own(new MeshStandardMaterial({ color: PALETTE.rock, roughness: 0.95, flatShading: true, emissive: '#3a0508', emissiveIntensity: 0.6 })),
    rockCount,
  );
  rocks.instanceMatrix.setUsage(DynamicDrawUsage);
  rocks.castShadow = quality === 'high';
  root.add(rocks);
  const rockSeeds = Array.from({ length: rockCount }, (_, i) => ({
    angle: (i / rockCount) * Math.PI * 2 + (i % 2) * 0.4,
    radius: 1.9 + (i % 3) * 0.35,
    size: 0.55 + ((i * 37) % 10) / 14,
    phase: i * 1.7,
    stretch: 1.2 + (i % 4) * 0.35,
  }));

  // Embers blowing out of the tear and down the road.
  const emberCount = quality === 'high' ? 40 : 16;
  const embers = new InstancedMesh(
    own(new PlaneGeometry(1, 1)),
    own(new MeshBasicMaterial({ map: own(glowTexture(32)), transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false })),
    emberCount,
  );
  embers.instanceMatrix.setUsage(DynamicDrawUsage);
  embers.setColorAt(0, new Color());
  embers.instanceColor!.setUsage(DynamicDrawUsage);
  embers.frustumCulled = false;
  embers.renderOrder = 3;
  root.add(embers);
  const emberSeeds = Array.from({ length: emberCount }, (_, i) => ({
    phase: (i * 0.618) % 1,
    height: 0.15 + ((i * 0.37) % 1) * 0.75,
    side: ((i * 0.73) % 1) - 0.5,
    rate: 0.35 + ((i * 0.29) % 1) * 0.35,
  }));

  const m = new Matrix4();
  const q = new Quaternion();
  const p = new Vector3();
  const s = new Vector3();
  const tint = new Color();
  const worldQuat = new Quaternion();
  const camQuat = new Quaternion();
  let time = 0;
  let flare = 0;

  return {
    top: HEIGHT,

    emerge(dist, out) {
      const t = Math.min(1, Math.max(0, dist / EMERGE));
      const ease = t * t * (3 - 2 * t);
      out.scale = 0.45 + 0.55 * ease;
      out.glow = 0.6 * (1 - ease);
      if (dist < 0.25) flare = Math.max(flare, 1 - dist / 0.25);
    },

    update(dt, camera) {
      time += dt;
      flare = Math.max(0, flare - dt * 1.8);
      uniforms.uTime.value = time;
      uniforms.uFlare.value = flare;
      // Dim on the road (nothing there may outshine the enemies), brighter as one comes through.
      crackMaterial.color.setScalar(0.28 + 0.08 * Math.sin(time * 1.7) + 0.35 * flare).multiply(PALETTE.ember);

      for (let i = 0; i < rockCount; i++) {
        const r = rockSeeds[i]!;
        const a = r.angle + time * 0.12;
        const pull = 1 - 0.08 * (0.5 + 0.5 * Math.sin(time * 0.9 + r.phase));
        p.set(Math.cos(a) * r.radius * 0.9 * pull, HEIGHT * 0.5 + Math.sin(a) * r.radius * 1.05 * pull, Math.sin(a * 2 + r.phase) * 0.35);
        if (p.y < 0.35) p.y = 0.35 + (0.35 - p.y) * 0.3;
        q.setFromAxisAngle(s.set(Math.sin(r.phase), 1, Math.cos(r.phase)).normalize(), time * 0.6 + r.phase);
        rocks.setMatrixAt(i, m.compose(p, q, s.set(r.size, r.size * r.stretch, r.size)));
      }
      rocks.instanceMatrix.needsUpdate = true;

      // Embers face the camera: undo the root's turn, then take the camera's.
      root.getWorldQuaternion(worldQuat).invert();
      camQuat.copy(worldQuat).multiply(camera.quaternion);
      for (let i = 0; i < emberCount; i++) {
        const e = emberSeeds[i]!;
        const k = (time * e.rate + e.phase) % 1;
        p.set(e.side * WIDTH * 0.5 + Math.sin(time * 2 + i) * 0.25 * k, e.height * HEIGHT + k * 1.6, 0.2 + k * 3.2);
        const size = 0.16 * (1 - k) + 0.05;
        embers.setMatrixAt(i, m.compose(p, camQuat, s.set(size, size, size)));
        embers.setColorAt(i, tint.copy(PALETTE.ember).multiplyScalar((1 - k) * (0.7 + 0.6 * flare)));
      }
      embers.instanceMatrix.needsUpdate = true;
      embers.instanceColor!.needsUpdate = true;
    },

    dispose() {
      scene.remove(root);
      for (const resource of owned) resource.dispose();
    },
  };
}
