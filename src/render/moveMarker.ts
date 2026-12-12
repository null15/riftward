import { AdditiveBlending, Mesh, PlaneGeometry, ShaderMaterial, type Scene } from 'three';

/**
 * The RTS move order's answer on the ground (owner, 2026-12-12, ask A09: "theres no confirmation signal like in
 * RTS when you right click to move"): where the right-click landed, four green chevrons close in on the point
 * and a ring snaps out, over about 0.6 seconds.
 */
export interface MoveMarker {
  show(x: number, y: number, z: number): void;
  update(dt: number): void;
  dispose(): void;
}

const SECONDS = 0.6;
const SIZE = 3.6;

export function createMoveMarker(scene: Scene): MoveMarker {
  const geometry = new PlaneGeometry(SIZE, SIZE);
  geometry.rotateX(-Math.PI / 2);
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
    uniforms: { uT: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uT;
      varying vec2 vUv;
      // A chevron pointing at the centre along +x, its tip at distance d from the centre.
      float chevron(vec2 p, float d) {
        p.x -= d;
        p.y = abs(p.y);
        float arm = abs(p.x - p.y * 0.9);
        return (1.0 - smoothstep(0.03, 0.055, arm)) * step(p.y, 0.15) * step(0.0, p.x + 0.16);
      }
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float t = clamp(uT, 0.0, 1.0);
        float d = mix(0.78, 0.16, pow(t, 0.7));
        float c = 0.0;
        c = max(c, chevron(vec2(p.x, p.y), d));
        c = max(c, chevron(vec2(-p.x, p.y), d));
        c = max(c, chevron(vec2(p.y, p.x), d));
        c = max(c, chevron(vec2(-p.y, p.x), d));
        float r = length(p);
        float ringR = mix(0.12, 0.62, t);
        float ring = (1.0 - smoothstep(0.02, 0.045, abs(r - ringR))) * (1.0 - t);
        float flash = (1.0 - smoothstep(0.0, 0.3, r)) * (1.0 - smoothstep(0.0, 0.3, t)) * 0.6;
        float fade = 1.0 - smoothstep(0.65, 1.0, t);
        vec3 green = vec3(0.35, 1.0, 0.45);
        gl_FragColor = vec4(green * (c * fade * 1.5 + ring + flash), 1.0);
      }`,
  });
  const mesh = new Mesh(geometry, material);
  mesh.visible = false;
  mesh.renderOrder = 3;
  scene.add(mesh);
  let t = 1;

  return {
    show(x, y, z) {
      mesh.position.set(x, y + 0.04, z);
      t = 0;
      mesh.visible = true;
    },
    update(dt) {
      if (!mesh.visible) return;
      t += dt / SECONDS;
      material.uniforms.uT!.value = t;
      if (t >= 1) mesh.visible = false;
    },
    dispose() {
      scene.remove(mesh);
      geometry.dispose();
      material.dispose();
    },
  };
}
