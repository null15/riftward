import {
  AdditiveBlending,
  CylinderGeometry,
  DoubleSide,
  DynamicDrawUsage,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
  type Camera,
  type Scene,
} from 'three';
import { HERO_HEIGHT } from './layout';

/**
 * Marks over the heroes on the field, drawn instanced (one draw call per kind of mark):
 * - a mana bar over her head (owner, 2026-12-12, ask A22: "Units need a mana bar as well");
 * - a talent beacon while she has a talent waiting (ask A07: "some cool VFX for heroes that has talent ready to
 *   pick so its easy to tell who needs it"): a gold light column rising from her pad and a turning gold gem
 *   over her head, so a hero who needs a pick shows from across the map.
 */

/** The pad's colour by hero level (ask A05): grey at level 1, stepping up, the final colour at the cap, 15. */
export const LEVEL_TIERS: ReadonlyArray<{ from: number; color: string; name: string }> = [
  { from: 1, color: '#b9c2cc', name: 'Grey' },
  { from: 3, color: '#4fd16a', name: 'Green' },
  { from: 6, color: '#3c94ff', name: 'Blue' },
  { from: 9, color: '#a565ff', name: 'Purple' },
  { from: 12, color: '#ff8c2e', name: 'Orange' },
  { from: 15, color: '#ffd84a', name: 'Radiant' },
];

export function levelTier(level: number): { index: number; color: string; name: string } {
  let index = 0;
  for (let i = 0; i < LEVEL_TIERS.length; i++) if (level >= LEVEL_TIERS[i]!.from) index = i;
  const tier = LEVEL_TIERS[index]!;
  return { index, color: tier.color, name: tier.name };
}

export interface HeroMark {
  x: number;
  /** Height of her feet. */
  y: number;
  z: number;
  /** Mana over max mana, 0..1, or null for a hero without mana (or not yet finished). */
  mana: number | null;
  /** A talent pick waits for her. */
  talentReady: boolean;
}

export interface HeroMarks {
  update(marks: readonly HeroMark[], camera: Camera, clock: number): void;
  dispose(): void;
}

const MAX = 16;
const BAR_WIDTH = 1.25;
const BAR_HEIGHT = 0.12;
const BAR_Y = HERO_HEIGHT + 0.42;
const GEM_Y = HERO_HEIGHT + 0.95;

export function createHeroMarks(scene: Scene): HeroMarks {
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T): T => (disposables.push(x), x);

  const bar = keep(new PlaneGeometry(1, 1));
  // Both transparent, so they share three's transparent list and renderOrder puts the fill over the backing.
  const back = new InstancedMesh(bar, keep(new MeshBasicMaterial({ color: '#0b0f14', toneMapped: false, transparent: true, opacity: 0.85, depthWrite: false })), MAX);
  const fill = new InstancedMesh(bar, keep(new MeshBasicMaterial({ color: '#4aa3ff', toneMapped: false, transparent: true, depthWrite: false })), MAX);
  fill.renderOrder = 2;
  back.renderOrder = 1;

  // The talent column: an open cylinder whose light fades upwards, with bands drifting up it.
  const column = keep(new CylinderGeometry(0.62, 0.78, 3.4, 24, 1, true));
  column.translate(0, 1.7, 0);
  const columnMaterial = keep(
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
      toneMapped: false,
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float fade = pow(1.0 - vUv.y, 1.6);
          float bands = 0.55 + 0.45 * smoothstep(0.55, 1.0, sin((vUv.y * 9.0 - uTime * 2.4) * 3.14159));
          float pulse = 0.8 + 0.2 * sin(uTime * 4.0);
          vec3 gold = vec3(1.0, 0.78, 0.28);
          gl_FragColor = vec4(gold * fade * bands * pulse * 0.9, 1.0);
        }`,
    }),
  );
  const columns = new InstancedMesh(column, columnMaterial, MAX);
  const gemGeometry = keep(new OctahedronGeometry(0.22, 0));
  gemGeometry.scale(1, 1.6, 1);
  const gems = new InstancedMesh(gemGeometry, keep(new MeshBasicMaterial({ color: '#ffd76a', toneMapped: false })), MAX);
  const halo = keep(new PlaneGeometry(1, 1));
  const haloMaterial = keep(
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv - 0.5;
          float r = length(p);
          float glow = smoothstep(0.5, 0.0, r);
          float a = atan(p.y, p.x);
          float rays = 0.6 + 0.4 * sin(a * 6.0 + uTime * 2.0);
          gl_FragColor = vec4(vec3(1.0, 0.8, 0.35) * glow * glow * rays, 1.0);
        }`,
    }),
  );
  const halos = new InstancedMesh(halo, haloMaterial, MAX);

  for (const mesh of [back, fill, columns, gems, halos]) {
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
  }

  const matrix = new Matrix4();
  const position = new Vector3();
  const scale = new Vector3();
  const right = new Vector3();
  const spin = new Quaternion();
  const upright = new Quaternion();
  const axisY = new Vector3(0, 1, 0);

  return {
    update(marks, camera, clock) {
      right.set(1, 0, 0).applyQuaternion(camera.quaternion);
      columnMaterial.uniforms.uTime!.value = clock;
      haloMaterial.uniforms.uTime!.value = clock;
      let bars = 0;
      let beacons = 0;
      for (const m of marks) {
        if (m.mana !== null && bars < MAX) {
          const y = m.y + BAR_Y;
          back.setMatrixAt(bars, matrix.compose(position.set(m.x, y, m.z), camera.quaternion, scale.set(BAR_WIDTH + 0.08, BAR_HEIGHT + 0.08, 1)));
          const ratio = Math.min(1, Math.max(0, m.mana));
          position.set(m.x, y, m.z).addScaledVector(right, (-BAR_WIDTH * (1 - ratio)) / 2);
          fill.setMatrixAt(bars, matrix.compose(position, camera.quaternion, scale.set(Math.max(0.001, BAR_WIDTH * ratio), BAR_HEIGHT, 1)));
          bars++;
        }
        if (m.talentReady && beacons < MAX) {
          columns.setMatrixAt(beacons, matrix.compose(position.set(m.x, m.y + 0.02, m.z), upright, scale.set(1, 1, 1)));
          const bob = Math.sin(clock * 3 + m.x) * 0.12;
          spin.setFromAxisAngle(axisY, clock * 2.2 + m.z);
          gems.setMatrixAt(beacons, matrix.compose(position.set(m.x, m.y + GEM_Y + bob, m.z), spin, scale.set(1, 1, 1)));
          halos.setMatrixAt(beacons, matrix.compose(position.set(m.x, m.y + GEM_Y + bob, m.z), camera.quaternion, scale.set(1.3, 1.3, 1)));
          beacons++;
        }
      }
      back.count = bars;
      fill.count = bars;
      columns.count = beacons;
      gems.count = beacons;
      halos.count = beacons;
      for (const mesh of [back, fill, columns, gems, halos]) mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      for (const mesh of [back, fill, columns, gems, halos]) {
        scene.remove(mesh);
        mesh.dispose();
      }
      for (const d of disposables) d.dispose();
    },
  };
}
