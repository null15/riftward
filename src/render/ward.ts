import {
  AdditiveBlending,
  type Camera,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  Quaternion,
  type Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { grainSurface, Kit, solidMaterial } from './buildings';
import { GROUND_HEIGHT } from './layout';
import { glowTexture } from './procedural';

/**
 * The Ward: what the enemies march on, standing where the road ends. A carved seal is set into the last
 * stretch of road, two short pylons flank the road's end, a thin veil of light arcs between them across
 * the road, and behind them a rune-cut obelisk holds the ward crystal floating above it. The crystal's
 * light is the player's lives: it dims and reddens as lives are lost. A leak hits the ward visibly: the
 * veil ripples red, the runes flare red, the crystal jolts and flashes, and a red shock runs out.
 *
 * It stands off the road except for the seal (flat, dim, an inlay) and the veil (faint), so the road
 * stays readable. Built with the buildings' kit (flat-shaded stone with one grain texture), so it reads
 * as part of the same world.
 */
export interface Ward {
  /** The crystal, for floating text and effects. */
  readonly crystal: Vector3;
  /** The middle of the seal on the road. */
  readonly seal: Vector3;
  /** An enemy reached the ward. */
  leak(): void;
  /**
   * @param lives lives left; the share of the most seen sets the crystal's light
   * @param danger 0..1, how close the nearest enemy is to the end of the road
   */
  update(dt: number, camera: Camera, lives: number, danger: number): void;
  dispose(): void;
}

const WARD = new Color('#6fe9ff');
const HURT = new Color('#ff3b55');
const STONE = { light: '#8f8c93', mid: '#77747d', dark: '#5b5862', trim: '#a39fa6' };

/**
 * The seal's carving: two ring bands of glyphs, a ward star, and a small eye. `stone` paints the slab
 * with the carving cut into it as dark grooves (the colour map); otherwise white lines on black (the
 * emissive map, so the grooves glow).
 */
function sealTexture(size: number, stone: boolean): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const u = size / 256;
  ctx.fillStyle = stone ? '#55525c' : 'black';
  ctx.fillRect(0, 0, size, size);
  if (stone) {
    // Weathering: soft darker and lighter blotches, from a fixed seed.
    let seed = 11;
    const rand = (): number => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < 70; i++) {
      ctx.globalAlpha = 0.06 + rand() * 0.08;
      ctx.fillStyle = rand() < 0.5 ? '#2e2c33' : '#7a7782';
      ctx.beginPath();
      ctx.arc(rand() * size, rand() * size, (6 + rand() * 26) * u, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.translate(size / 2, size / 2);
  const ink = stone ? '#25232a' : 'white';
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.shadowColor = ink;
  ctx.shadowBlur = (stone ? 1.5 : 5) * u;
  ctx.lineCap = 'round';
  const ring = (r: number, w: number, a: number): void => {
    ctx.globalAlpha = a;
    ctx.lineWidth = w * u;
    ctx.beginPath();
    ctx.arc(0, 0, r * u, 0, Math.PI * 2);
    ctx.stroke();
  };
  ring(122, 3, 0.9);
  ring(100, 2, 0.75);
  // Glyphs between the outer rings: short angular strokes in a fixed pattern.
  const shapes = [
    [[0, -6], [0, 6]],
    [[-4, -6], [4, 6]],
    [[-4, 6], [0, -6], [4, 6]],
    [[-4, -6], [4, -6], [0, 6]],
    [[0, -6], [0, 6], [4, 2]],
  ];
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.translate(0, -111 * u);
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 2.2 * u;
    ctx.beginPath();
    const shape = shapes[(i * 7) % shapes.length]!;
    shape.forEach(([x, y], k) => (k === 0 ? ctx.moveTo(x! * u, y! * u) : ctx.lineTo(x! * u, y! * u)));
    ctx.stroke();
    ctx.restore();
  }
  // A ward star of four long and four short points.
  ctx.globalAlpha = 0.8;
  ctx.lineWidth = 2.5 * u;
  ctx.beginPath();
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
    const r = (i % 2 === 0 ? (i % 4 === 0 ? 92 : 58) : 26) * u;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.stroke();
  ring(40, 2, 0.8);
  ring(14, 3, 1);
  ctx.globalAlpha = 1;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

const VEIL_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
/** The veil: faint upward-running light in a lattice, brightest at its foot, rippling out from a hit. */
const VEIL_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uHit;
  uniform vec3 uColor;
  uniform float uStrength;
  varying vec2 vUv;
  void main() {
    float foot = pow(1.0 - vUv.y, 1.6);
    // Thin upright strands, each with light running up it at its own pace.
    float column = floor(vUv.x * 28.0);
    float strand = pow(abs(cos(vUv.x * 28.0 * 3.14159)), 18.0);
    float pace = 1.5 + fract(sin(column * 12.9898) * 43758.5453) * 1.5;
    float lattice = strand * smoothstep(0.55, 1.0, sin(vUv.y * 9.0 - uTime * pace + column * 1.7));
    float run = 0.5 + 0.5 * sin(vUv.y * 14.0 - uTime * 2.5 + vUv.x * 4.0);
    // A hit ripples out from the middle of the veil.
    float ripple = uHit * (0.5 + 0.5 * sin((abs(vUv.x - 0.5) * 30.0) - (1.0 - uHit) * 30.0));
    float edges = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
    float light = (foot * (0.3 + 0.2 * run) + lattice * 0.6 * (0.3 + foot)) * edges * uStrength;
    light += ripple * foot * edges * 1.2;
    gl_FragColor = vec4(uColor * light, 1.0);
    #include <colorspace_fragment>
  }
`;

/**
 * @param end the road's last point, in world units (on the road)
 * @param heading the road's direction into the ward, as a unit vector on the ground
 */
export function createWard(scene: Scene, end: Vector3, heading: Vector3, quality: 'high' | 'low'): Ward {
  const owned: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(resource: T): T => {
    owned.push(resource);
    return resource;
  };
  const root = new Group();
  root.name = 'ward';
  root.position.set(end.x, GROUND_HEIGHT, end.z);
  // Local +X runs along the road into the ward, local +Z is the road's right side.
  root.rotation.y = -Math.atan2(heading.z, heading.x);
  scene.add(root);

  // ---------- stone, built with the buildings' kit ----------
  const kit = new Kit(quality === 'high' ? 10 : 7, 977);
  const lit = new Color(1, 1, 1);
  // The seal: a low round slab set into the road. Its carved face is a disc laid just above the slab's top
  // (y 0.04), so the slab shows only as a pale rim round it. No jitter: a raised vertex would poke through.
  kit.cylinder(1.86, 1.92, 0.07, 0, -0.03, 0, STONE.trim, { segments: 28 });
  // Two pylons at the road's end, one at each kerb, with a glowing rune band and a crystal on top.
  const pylonX = 2.35;
  for (const side of [-1, 1]) {
    kit.frame(pylonX, 0, side * 1.75, Math.PI / 4, () => {
      kit.cylinder(0.5, 0.6, 0.22, 0, 0, 0, STONE.dark, { segments: 4 });
      kit.cylinder(0.32, 0.4, 1.5, 0, 0.22, 0, STONE.mid, { segments: 4 });
      kit.cylinder(0.44, 0.36, 0.16, 0, 1.72, 0, STONE.trim, { segments: 4 });
      kit.add(new OctahedronGeometry(0.17).scale(0.8, 1.7, 0.8), 0, 2.15, 0, lit, { layer: 'glow' });
    });
    // The rune band, on the two faces the camera and the road see.
    for (const [dx, dz, ry] of [
      [-0.3, 0, Math.PI / 2],
      [0, 0.3, 0],
      [0, -0.3, 0],
    ] as const) {
      for (let k = 0; k < 3; k++) kit.box(0.08, 0.16, 0.02, pylonX + dx, 0.55 + k * 0.32, side * 1.75 + dz, lit, { layer: 'glow', rot: [0, ry, (k % 2) * 0.6 - 0.3] });
    }
  }
  // The obelisk behind the pylons: a two-step plinth, a tapering shaft cut with runes, a pointed cap.
  const ob = 4.0;
  kit.frame(ob, 0, 0, Math.PI / 8, () => {
    kit.cylinder(1.25, 1.35, 0.32, 0, 0, 0, STONE.dark, { segments: 8, jitter: 0.04 });
    kit.cylinder(0.95, 1.05, 0.3, 0, 0.32, 0, STONE.mid, { segments: 8, jitter: 0.05 });
  });
  kit.frame(ob, 0.62, 0, Math.PI / 4, () => {
    kit.cylinder(0.36, 0.56, 2.5, 0, 0, 0, STONE.light, { segments: 4, jitter: 0.03 });
    // A flat capital, and a cradle of four prongs rising from its corners round the floating crystal.
    kit.cylinder(0.52, 0.4, 0.2, 0, 2.5, 0, STONE.trim, { segments: 4 });
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2;
      const cx = Math.sin(a);
      const cz = Math.cos(a);
      kit.cylinder(0.02, 0.08, 0.75, cx * 0.44, 2.66, cz * 0.44, STONE.trim, { segments: 4, rot: [cz * 0.22, 0, -cx * 0.22] });
    }
  });
  // Rune channels down the obelisk's faces towards the road and the camera.
  for (let k = 0; k < 6; k++) {
    const y = 0.95 + k * 0.33;
    const taper = 0.5 - (k / 6) * 0.13;
    kit.box(0.03, 0.2, 0.12, ob - taper * 0.72, y, 0, lit, { layer: 'glow', rot: [(k % 2) * 0.5 - 0.25, 0, 0] });
    kit.box(0.12, 0.2, 0.03, ob, y, taper * 0.72, lit, { layer: 'glow', rot: [0, 0, (k % 2) * 0.5 - 0.25] });
  }

  const grain = grainSurface(quality === 'high' ? 256 : 128);
  for (const texture of [grain.map, grain.normalMap, grain.roughnessMap]) own(texture);
  const solid = new Mesh(own(kit.build('solid')!), own(solidMaterial(grain, quality === 'high', { value: 0 })));
  solid.castShadow = solid.receiveShadow = true;
  root.add(solid);
  const runeMaterial = own(new MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  const runes = new Mesh(own(kit.build('glow')!), runeMaterial);
  root.add(runes);

  // ---------- light ----------
  // The seal's face: lit stone with the carving cut into it, the grooves glowing faintly. It turns slowly.
  const sealSize = quality === 'high' ? 512 : 256;
  const sealMaterial = own(
    new MeshStandardMaterial({
      map: own(sealTexture(sealSize, true)),
      emissiveMap: own(sealTexture(sealSize, false)),
      emissive: WARD,
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const sealDisc = new Mesh(own(new CircleGeometry(1.74, 48).rotateX(-Math.PI / 2)), sealMaterial);
  sealDisc.position.y = 0.045;
  sealDisc.receiveShadow = true;
  root.add(sealDisc);

  // The veil: an arc of light from pylon to pylon, bulging back up the road.
  const veilUniforms = {
    uTime: { value: 0 },
    uHit: { value: 0 },
    uColor: { value: new Color().copy(WARD) },
    uStrength: { value: 0.6 },
  };
  const veilRadius = 1.75;
  const veilHeight = 1.5;
  const veil = new Mesh(
    own(new CylinderGeometry(veilRadius, veilRadius, veilHeight, 24, 1, true, Math.PI, Math.PI).translate(0, veilHeight / 2, 0)),
    own(
      new ShaderMaterial({
        uniforms: veilUniforms,
        vertexShader: VEIL_VERTEX,
        fragmentShader: VEIL_FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
      }),
    ),
  );
  veil.position.set(pylonX, 0.02, 0);
  veil.renderOrder = 3;
  root.add(veil);

  // The ward crystal, floating and turning above the obelisk, with a halo and three small shards in orbit.
  const crystalAt = new Vector3(ob, 4.1, 0);
  const crystalMaterial = own(
    new MeshStandardMaterial({ color: '#0d3540', emissive: WARD, emissiveIntensity: 0.7, roughness: 0.2, metalness: 0.2, flatShading: true }),
  );
  const crystal = new Mesh(own(new OctahedronGeometry(0.34, 0).scale(1, 1.8, 1)), crystalMaterial);
  crystal.castShadow = true;
  crystal.position.copy(crystalAt);
  root.add(crystal);
  const shards = new InstancedMesh(own(new OctahedronGeometry(0.11, 0).scale(1, 2, 1)), crystalMaterial, 3);
  shards.instanceMatrix.setUsage(DynamicDrawUsage);
  root.add(shards);
  const haloMaterial = own(
    new MeshBasicMaterial({ map: own(glowTexture(64)), transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false }),
  );
  const halo = new Mesh(own(new PlaneGeometry(3, 3)), haloMaterial);
  halo.renderOrder = 4;
  halo.position.copy(crystalAt);
  root.add(halo);

  // ---------- state ----------
  const crystalWorld = new Vector3();
  const sealWorld = new Vector3();
  root.updateMatrixWorld(true);
  crystalWorld.copy(crystalAt).applyMatrix4(root.matrixWorld);
  sealWorld.set(0, 0.1, 0).applyMatrix4(root.matrixWorld);

  let time = 0;
  /** 1 right after a leak, falling to 0. */
  let kick = 0;
  let most = 0;
  let calm = 1;
  let threat = 0;
  const color = new Color();
  const m = new Matrix4();
  const q = new Quaternion();
  const p = new Vector3();
  const s = new Vector3();
  const up = new Vector3(0, 1, 0);
  const worldQuat = new Quaternion();

  return {
    crystal: crystalWorld,
    seal: sealWorld,

    leak() {
      kick = 1;
    },

    update(dt, camera, lives, danger) {
      time += dt;
      kick = Math.max(0, kick - dt * 1.2);
      most = Math.max(most, lives);
      // The ward's health: full light at full lives, dimmer and redder as they fall.
      const share = most > 0 ? Math.max(0, Math.min(1, lives / most)) : 1;
      calm += (share - calm) * Math.min(1, dt * 3);
      threat += (danger - threat) * Math.min(1, dt * 4);
      const hurt = Math.max(kick, (1 - calm) * 0.55);
      // A heartbeat that quickens as lives fall.
      const beat = 0.5 + 0.5 * Math.sin(time * (2 + 5 * (1 - calm)));

      color.copy(WARD).lerp(HURT, hurt);
      crystalMaterial.emissive.copy(color);
      crystalMaterial.emissiveIntensity = 0.35 + 0.45 * calm + 0.25 * beat * (1 - calm) + 1.6 * kick;
      runeMaterial.color.copy(color).multiplyScalar(0.7 + 0.5 * calm + 0.4 * threat + 1.4 * kick);
      sealMaterial.emissive.copy(color);
      sealMaterial.emissiveIntensity = 0.28 + 0.14 * calm + 0.5 * threat + 1.6 * kick;
      sealDisc.rotation.y = time * 0.08;
      haloMaterial.color.copy(color).multiplyScalar(0.35 + 0.35 * calm + 0.15 * beat + 1.2 * kick);
      veilUniforms.uTime.value = time;
      veilUniforms.uHit.value = kick;
      veilUniforms.uColor.value.copy(color);
      veilUniforms.uStrength.value = 0.35 + 0.25 * calm + 0.45 * threat;

      // The crystal floats and turns; a leak jolts it.
      const jolt = kick * kick;
      crystal.position.set(
        crystalAt.x + Math.sin(time * 41) * 0.08 * jolt,
        crystalAt.y + Math.sin(time * 1.3) * 0.1,
        crystalAt.z + Math.cos(time * 37) * 0.08 * jolt,
      );
      crystal.rotation.y = time * 0.7 + jolt * 2;
      crystal.scale.setScalar(1 + 0.25 * jolt);
      halo.position.copy(crystal.position);
      root.getWorldQuaternion(worldQuat).invert();
      halo.quaternion.copy(worldQuat).multiply(camera.quaternion);
      halo.scale.setScalar(1 + 0.6 * kick + 0.1 * beat);
      for (let i = 0; i < 3; i++) {
        const a = time * 1.1 + (i / 3) * Math.PI * 2;
        p.set(crystal.position.x + Math.cos(a) * 0.75, crystal.position.y - 0.2 + Math.sin(a * 2 + i) * 0.15, crystal.position.z + Math.sin(a) * 0.75);
        q.setFromAxisAngle(up, -a);
        shards.setMatrixAt(i, m.compose(p, q, s.setScalar(1 + 0.4 * jolt)));
      }
      shards.instanceMatrix.needsUpdate = true;
    },

    dispose() {
      scene.remove(root);
      for (const resource of owned) resource.dispose();
    },
  };
}
