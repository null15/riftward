import { AdditiveBlending, Color, Mesh, PlaneGeometry, ShaderMaterial, type Object3D } from 'three';
import { CELL } from './layout';

/**
 * A ring on the ground under each unfinished hero that fills clockwise from twelve o'clock as the Builder
 * finishes her (src/sim/builder.ts). A faint track shows the whole ring; the filled arc is her colour, lit
 * brighter with a running glint while the Builder works on her and breathing slowly while she waits. Soft
 * light drawn additively, like the selection ring: a line that falls off on both sides, never a flat band.
 */
export interface ProgressRings {
  /** Once per frame, every unfinished hero: her feet in world units, her progress 0 to 1, her colour. */
  update(clock: number, rings: readonly ProgressRing[]): void;
  dispose(): void;
}

export interface ProgressRing {
  x: number;
  y: number;
  z: number;
  progress: number;
  color: Color;
  /** The Builder is working on her right now. */
  active: boolean;
}

/** Ring radius as a share of the quad's half width, and its line half width. */
const RADIUS = 0.8;
const WIDTH = 0.07;

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uProgress;
  uniform vec3 uColor;
  uniform float uActive;
  uniform float uTime;
  varying vec2 vUv;
  const float PI = 3.14159265;
  void main() {
    float r = length(vUv);
    float line = 1.0 - smoothstep(0.0, ${WIDTH.toFixed(3)}, abs(r - ${RADIUS.toFixed(3)}));
    if (line <= 0.0) discard;
    // Angle from twelve o'clock (map north, away from the camera: +v after the plane is laid flat),
    // running clockwise seen from above.
    float a = atan(vUv.x, vUv.y);
    float turn = fract(a / (2.0 * PI) + 1.0);
    float filled = step(turn, uProgress);
    float breathe = 0.75 + 0.25 * sin(uTime * 2.4);
    float glint = uActive * pow(max(0.0, cos((turn - fract(uTime * 0.9)) * 2.0 * PI)), 24.0);
    vec3 track = vec3(0.55, 0.6, 0.68) * 0.4;
    vec3 fill = uColor * mix(breathe * 0.7, 1.25, uActive) + glint * vec3(1.0);
    gl_FragColor = vec4(mix(track, fill, filled) * line, 1.0);
  }
`;

export function createProgressRings(scene: Object3D): ProgressRings {
  const geometry = new PlaneGeometry(CELL * 0.88, CELL * 0.88);
  geometry.rotateX(-Math.PI / 2);
  const pool: { mesh: Mesh; material: ShaderMaterial }[] = [];

  function ring(i: number): { mesh: Mesh; material: ShaderMaterial } {
    let entry = pool[i];
    if (!entry) {
      const material = new ShaderMaterial({
        uniforms: { uProgress: { value: 0 }, uColor: { value: new Color() }, uActive: { value: 0 }, uTime: { value: 0 } },
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        toneMapped: false,
      });
      const mesh = new Mesh(geometry, material);
      mesh.renderOrder = 2;
      scene.add(mesh);
      entry = { mesh, material };
      pool.push(entry);
    }
    return entry;
  }

  return {
    update(clock, rings) {
      rings.forEach((r, i) => {
        const { mesh, material } = ring(i);
        mesh.visible = true;
        mesh.position.set(r.x, r.y, r.z);
        material.uniforms.uProgress!.value = r.progress;
        (material.uniforms.uColor!.value as Color).copy(r.color);
        material.uniforms.uActive!.value = r.active ? 1 : 0;
        material.uniforms.uTime!.value = clock;
      });
      for (let i = rings.length; i < pool.length; i++) pool[i]!.mesh.visible = false;
    },
    dispose() {
      for (const { mesh, material } of pool) {
        scene.remove(mesh);
        material.dispose();
      }
      geometry.dispose();
    },
  };
}
