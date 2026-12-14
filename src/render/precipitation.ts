import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  type Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
} from 'three';
import type { WeatherSnapshot } from './weather';

export interface Precipitation {
  update(clock: number, dt: number, focusX: number, focusZ: number, weather: WeatherSnapshot): void;
  dispose(): void;
}

export interface PrecipitationOptions {
  halfWidth: number;
  halfDepth: number;
  quality: 'high' | 'low';
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;
}

/**
 * Subtle, photorealistic atmospheric precipitation & lighting accents:
 *  1. Fine translucent falling raindrops capped cleanly below camera height
 *     with near-lens fade and smooth monotonic wind drift (zero transition spasm!)
 *  2. Delicate tiny ground splash pinpricks on wet surfaces
 *  3. Soft painterly diagonal 3D sun godray shafts aligned to live `weather.sunDir`
 *  4. Whisper-thin curling woodland mist hugging outer hills & cliff edges
 */
export function createPrecipitation(scene: Scene, options: PrecipitationOptions): Precipitation {
  const { halfWidth, halfDepth, quality } = options;
  const reducedMotion = prefersReducedMotion();

  const disposables: { dispose(): void }[] = [];
  const added: Mesh[] = [];
  const track = <T extends { dispose(): void }>(res: T): T => {
    disposables.push(res);
    return res;
  };

  let seed = 88421;
  const rand = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // ===========================================================================
  // 1. Subtle Realistic Falling Raindrops (low ceiling + near-lens fade!)
  // ===========================================================================
  const rainCount = quality === 'high' ? 1800 : 500;
  const rainBoxX = 48;
  const rainBoxY = 14; // strictly below RTS camera height (~25) so ZERO huge blobs cross the lens!
  const rainBoxZ = 48;

  const baseQuad = new PlaneGeometry(1, 1);
  const rainGeo = track(new InstancedBufferGeometry());
  rainGeo.index = baseQuad.index;
  rainGeo.attributes.position = baseQuad.attributes.position!;
  rainGeo.attributes.uv = baseQuad.attributes.uv!;
  baseQuad.dispose();

  const rainSeeds = new Float32Array(rainCount * 4);
  for (let i = 0; i < rainCount; i++) {
    rainSeeds[i * 4] = rand();
    rainSeeds[i * 4 + 1] = rand();
    rainSeeds[i * 4 + 2] = rand();
    rainSeeds[i * 4 + 3] = 0.72 + rand() * 0.56;
  }
  rainGeo.setAttribute('aSeed', new InstancedBufferAttribute(rainSeeds, 4));
  rainGeo.instanceCount = rainCount;

  const rainMat = track(
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      fog: false,
      uniforms: {
        uFallDist: { value: 0 },
        uDrift: { value: new Vector2(0, 0) },
        uFocus: { value: new Vector3(0, 0, 0) },
        uRain: { value: 0 },
        uWind: { value: 1 },
        uLightning: { value: 0 },
        uColor: { value: new Color('#b4c8e2') },
      },
      vertexShader: /* glsl */ `
        attribute vec4 aSeed;
        uniform float uFallDist;
        uniform vec2 uDrift;
        uniform vec3 uFocus;
        uniform float uRain;
        uniform float uWind;
        varying vec2 vUv;
        varying float vAlpha;

        void main() {
          vUv = uv;
          vec3 box = vec3(${rainBoxX.toFixed(1)}, ${rainBoxY.toFixed(1)}, ${rainBoxZ.toFixed(1)});
          float speedScale = aSeed.w;
          float tiltX = 1.65 * uWind;
          float tiltZ = 0.75 * uWind;

          // Monotonic integrated fall & wind drift: NEVER spasms when wind/rain changes!
          vec3 worldCenter;
          worldCenter.x = mod(aSeed.x * box.x + uDrift.x * speedScale - uFocus.x, box.x) - box.x * 0.5 + uFocus.x;
          worldCenter.z = mod(aSeed.z * box.z + uDrift.y * speedScale - uFocus.z, box.z) - box.z * 0.5 + uFocus.z;
          worldCenter.y = mod(aSeed.y * box.y - uFallDist * speedScale, box.y) - 0.1;

          vec3 fallAxis = normalize(vec3(tiltX, -22.0, tiltZ));
          vec3 toCam = cameraPosition - worldCenter;
          float camDist = length(toCam);
          vec3 sideAxis = normalize(cross(toCam / max(camDist, 0.001), fallAxis));

          // Fine gossamer raindrop proportions (never thick chalk stripes!)
          float width = 0.013 * (0.85 + 0.30 * aSeed.w);
          float streakLen = (0.42 + 0.24 * uRain) * aSeed.w;
          vec3 pos = worldCenter + sideAxis * (position.x * width) + fallAxis * (position.y * streakLen);

          // Fade smoothly near camera lens, near top spawn, and near ground impact
          float nearFade = smoothstep(7.5, 16.5, camDist);
          float yFade = smoothstep(-0.05, 1.4, worldCenter.y) * (1.0 - smoothstep(box.y - 3.5, box.y - 0.3, worldCenter.y));
          float dropThreshold = (aSeed.w - 0.72) / 0.56;
          float densityFade = smoothstep(dropThreshold - 0.12, dropThreshold + 0.12, uRain);
          vAlpha = nearFade * yFade * densityFade * smoothstep(0.02, 0.28, uRain) * (0.13 + 0.12 * uRain);

          gl_Position = projectionMatrix * viewMatrix * vec4(pos, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uLightning;
        varying vec2 vUv;
        varying float vAlpha;

        void main() {
          if (vAlpha < 0.003) discard;
          float across = max(sin(vUv.x * 3.14159265), 0.0);
          // Delicate droplet head at bottom tapering gently upward
          float along = pow(max(sin(vUv.y * 3.14159265), 0.0001), 1.6) * (0.35 + 0.65 * (1.0 - vUv.y));
          float a = across * along * vAlpha;
          if (a < 0.003) discard;
          // Keep well under HDR bloom threshold so rain stays crisp and never turns into glowing lasers
          vec3 col = uColor * (0.72 + uLightning * 0.45);
          gl_FragColor = vec4(col, a);
        }`,
    }),
  );
  const rainMesh = new Mesh(rainGeo, rainMat);
  rainMesh.frustumCulled = false;
  rainMesh.renderOrder = 8;
  scene.add(rainMesh);
  added.push(rainMesh);

  // ===========================================================================
  // 2. Delicate Micro Raindrop Ground Splashes (tiny crisp pinpricks, NOT big O-rings!)
  // ===========================================================================
  const splashCount = quality === 'high' ? 260 : 80;
  const spQuad = new PlaneGeometry(1, 1);
  spQuad.rotateX(-Math.PI / 2);
  const splashGeo = track(new InstancedBufferGeometry());
  splashGeo.index = spQuad.index;
  splashGeo.attributes.position = spQuad.attributes.position!;
  splashGeo.attributes.uv = spQuad.attributes.uv!;
  spQuad.dispose();

  const splashSeeds = new Float32Array(splashCount * 4);
  for (let i = 0; i < splashCount; i++) {
    splashSeeds[i * 4] = (rand() - 0.5) * (halfWidth * 2.1);
    splashSeeds[i * 4 + 1] = (rand() - 0.5) * (halfDepth * 2.1);
    splashSeeds[i * 4 + 2] = rand();
    splashSeeds[i * 4 + 3] = 0.72 + rand() * 0.56;
  }
  splashGeo.setAttribute('aSplash', new InstancedBufferAttribute(splashSeeds, 4));
  splashGeo.instanceCount = splashCount;

  const splashMat = track(
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uRain: { value: 0 },
        uLightning: { value: 0 },
      },
      vertexShader: /* glsl */ `
        attribute vec4 aSplash;
        uniform float uTime;
        uniform float uRain;
        varying vec2 vUv;
        varying float vAge;
        varying float vVis;

        void main() {
          vUv = uv;
          float rate = 3.8 * aSplash.w;
          float cycle = uTime * rate + aSplash.z * 29.0;
          float age = fract(cycle);
          float id = floor(cycle);
          vec2 jitter = vec2(
            fract(sin(id * 127.1 + aSplash.z * 311.7) * 43758.5453) - 0.5,
            fract(sin(id * 269.5 + aSplash.z * 183.3) * 43758.5453) - 0.5
          ) * 4.2;

          // Subtle realistic 6-18 cm water impact micro-ring (never giant chalk circles!)
          float r = (0.055 + 0.145 * age) * aSplash.w;
          vec3 p = position * r;
          p.x += aSplash.x + jitter.x;
          p.z += aSplash.y + jitter.y;
          p.y += 0.065;

          vAge = age;
          vVis = smoothstep(0.06, 0.35, uRain) * smoothstep(aSplash.z - 0.1, aSplash.z + 0.1, uRain);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uLightning;
        varying vec2 vUv;
        varying float vAge;
        varying float vVis;

        void main() {
          if (vVis < 0.01) discard;
          float d = length(vUv - 0.5) * 2.0;
          float dr = (d - (0.18 + vAge * 0.72)) * 12.0;
          float ring = exp(-(dr * dr));
          // Tiny center spray pip at impact frame
          float pip = exp(-(d * d) * 22.0) * (1.0 - smoothstep(0.0, 0.32, vAge));
          float fade = (1.0 - vAge) * smoothstep(0.0, 0.10, vAge);
          float a = (ring * 0.65 + pip * 0.85) * fade * vVis * 0.22;
          if (a < 0.004) discard;
          vec3 col = vec3(0.68, 0.78, 0.90) * (0.85 + uLightning * 0.45);
          gl_FragColor = vec4(col, a);
        }`,
    }),
  );
  const splashMesh = new Mesh(splashGeo, splashMat);
  splashMesh.frustumCulled = false;
  splashMesh.renderOrder = 5;
  scene.add(splashMesh);
  added.push(splashMesh);

  // ===========================================================================
  // 3. Soft Painterly Volumetric Sun Godray Shafts (Subtle, never washed out!)
  // ===========================================================================
  const shaftCount = quality === 'high' ? 10 : 4;
  const sPos: number[] = [];
  const sUv: number[] = [];
  const sMeta: number[] = [];
  const sIdx: number[] = [];

  for (let i = 0; i < shaftCount; i++) {
    const t = (i + 0.5) / shaftCount;
    const ax = (t - 0.5) * halfWidth * 2.25 + (rand() - 0.5) * 3.0;
    const az = -halfDepth * 0.82 + (rand() - 0.28) * halfDepth * 1.25;
    const width = 4.6 + rand() * 3.0;
    const height = 22.0 + rand() * 6.0;
    const phase = rand() * Math.PI * 2;

    for (let k = 0; k < 2; k++) {
      const base = sPos.length / 3;
      const rot = k * Math.PI * 0.5 + rand() * 0.3;
      for (const [ux, uy] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ] as const) {
        sPos.push(ax, az, rot);
        sUv.push(ux, uy);
        sMeta.push(phase, width, height);
      }
      sIdx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const shaftGeo = track(new BufferGeometry());
  shaftGeo.setAttribute('position', new Float32BufferAttribute(sPos, 3));
  shaftGeo.setAttribute('uv', new Float32BufferAttribute(sUv, 2));
  shaftGeo.setAttribute('aMeta', new Float32BufferAttribute(sMeta, 3));
  shaftGeo.setIndex(sIdx);

  const shaftMat = track(
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: new Vector3(-0.5, 1, 0.55).normalize() },
        uSunColor: { value: new Color('#ffdfa8') },
        uGodrays: { value: 0.7 },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aMeta;
        uniform vec3 uSunDir;
        varying vec2 vUv;
        varying float vPhase;
        varying float vViewSoft;

        void main() {
          vUv = uv;
          vPhase = aMeta.x;
          float width = aMeta.y;
          float height = aMeta.z;

          vec3 anchor = vec3(position.x, -0.5, position.y);
          vec3 beamAxis = normalize(uSunDir);
          vec3 refA = abs(beamAxis.x) < 0.8 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0);
          vec3 uAx = normalize(cross(beamAxis, refA));
          vec3 vAx = normalize(cross(beamAxis, uAx));
          float r = position.z;
          vec3 across = uAx * cos(r) + vAx * sin(r);
          vec3 planeNormal = normalize(cross(beamAxis, across));

          float spread = mix(0.75, 1.28, uv.y);
          vec3 worldPos = anchor + across * ((uv.x - 0.5) * width * spread) + beamAxis * (uv.y * height);

          vec3 viewDir = normalize(cameraPosition - worldPos);
          vViewSoft = pow(max(abs(dot(planeNormal, viewDir)), 0.0001), 1.5);

          gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uSunColor;
        uniform float uGodrays;
        varying vec2 vUv;
        varying float vPhase;
        varying float vViewSoft;

        void main() {
          if (uGodrays < 0.02) discard;
          float horiz = pow(max(sin(vUv.x * 3.14159265), 0.0001), 2.4);
          float vert = smoothstep(0.0, 0.30, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
          float pulse = 0.70 + 0.30 * sin(uTime * 0.38 + vPhase + vUv.x * 2.2);
          float a = horiz * vert * vViewSoft * pulse * uGodrays * 0.052;
          if (a < 0.002) discard;
          gl_FragColor = vec4(uSunColor, a);
        }`,
    }),
  );
  const shaftMesh = new Mesh(shaftGeo, shaftMat);
  shaftMesh.frustumCulled = false;
  shaftMesh.renderOrder = 6;
  scene.add(shaftMesh);
  added.push(shaftMesh);

  // ===========================================================================
  // 4. Whisper-Subtle Woodland & Cliff-Edge Ground Mist
  // ===========================================================================
  const mistMats: ShaderMaterial[] = [];
  const mistLayers =
    quality === 'high'
      ? [
          { y: 0.55, size: 120, scale: 0.052, speedX: 0.020, speedZ: 0.009, baseAlpha: 0.16, centerClear: 0.08 },
          { y: 1.95, size: 135, scale: 0.036, speedX: -0.014, speedZ: 0.012, baseAlpha: 0.13, centerClear: 0.05 },
        ]
      : [{ y: 1.0, size: 120, scale: 0.042, speedX: 0.016, speedZ: 0.008, baseAlpha: 0.13, centerClear: 0.06 }];

  for (const ml of mistLayers) {
    const mat = track(
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        uniforms: {
          uTime: { value: 0 },
          uMist: { value: 0.35 },
          uFogColor: { value: new Color('#9ca8c4') },
          uSunColor: { value: new Color('#ffdfa8') },
          uLightning: { value: 0 },
          uHalfBounds: { value: new Vector3(halfWidth, halfDepth, ml.centerClear) },
        },
        vertexShader: /* glsl */ `
          varying vec3 vWPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }`,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uMist;
          uniform vec3 uFogColor;
          uniform vec3 uSunColor;
          uniform float uLightning;
          uniform vec3 uHalfBounds;
          varying vec3 vWPos;

          float h21(vec2 p) {
            p = fract(p * vec2(127.1, 311.7));
            p += dot(p, p + 34.5);
            return fract(p.x * p.y);
          }
          float vnoise(vec2 p) {
            vec2 i = floor(p), f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x),
              mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x),
              f.y
            );
          }
          float fbm(vec2 p) {
            float s = 0.0, a = 0.5;
            for (int i = 0; i < 4; i++) {
              s += a * vnoise(p);
              p = p * 2.03 + vec2(13.1, 7.7);
              a *= 0.5;
            }
            return s;
          }

          void main() {
            if (uMist < 0.02) discard;
            vec2 p = vWPos.xz * ${ml.scale.toFixed(4)} + vec2(${ml.speedX.toFixed(4)}, ${ml.speedZ.toFixed(4)}) * uTime;
            vec2 w = vec2(fbm(p * 0.9 + uTime * 0.008), fbm(p * 0.9 + 5.2 - uTime * 0.007));
            float billow = fbm(p + w * 0.95);
            float wisp = smoothstep(0.40, 0.80, billow);

            vec2 normDist = abs(vWPos.xz) / max(uHalfBounds.xy, vec2(1.0));
            float edgeRing = smoothstep(0.68, 1.32, max(normDist.x, normDist.y));
            float outerFade = 1.0 - smoothstep(1.38, 2.55, max(normDist.x, normDist.y));
            float centerVeil = mix(uHalfBounds.z, 0.30, smoothstep(0.62, 1.0, uMist));
            float mask = mix(centerVeil, 1.0, edgeRing) * outerFade;

            float a = wisp * mask * uMist * ${ml.baseAlpha.toFixed(3)};
            if (a < 0.003) discard;

            float sunSide = smoothstep(24.0, -24.0, vWPos.x - vWPos.z * 0.5);
            vec3 col = mix(uFogColor * 0.96, mix(uFogColor, uSunColor, 0.32), sunSide * 0.55);
            col += vec3(0.35, 0.48, 0.72) * uLightning * 0.35;

            gl_FragColor = vec4(col, a);
          }`,
      }),
    );
    mistMats.push(mat);
    const mesh = new Mesh(track(new PlaneGeometry(ml.size, ml.size)), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = ml.y;
    mesh.renderOrder = 5;
    scene.add(mesh);
    added.push(mesh);
  }

  // Monotonic accumulators for rain fall & horizontal wind drift (100% spasm-free!)
  let fallDist = 0;
  let driftX = 0;
  let driftZ = 0;

  return {
    update(clock, dt, focusX, focusZ, weather) {
      const safeDt = reducedMotion ? 0 : Math.min(Math.max(dt, 0), 0.1);
      const t = reducedMotion ? 0 : clock;

      fallDist += safeDt * 22.0;
      driftX += safeDt * 1.65 * weather.wind;
      driftZ += safeDt * 0.75 * weather.wind;

      rainMat.uniforms.uFallDist!.value = fallDist;
      (rainMat.uniforms.uDrift!.value as Vector2).set(driftX, driftZ);
      (rainMat.uniforms.uFocus!.value as Vector3).set(focusX, 0, focusZ);
      rainMat.uniforms.uRain!.value = weather.rain;
      rainMat.uniforms.uWind!.value = weather.wind;
      rainMat.uniforms.uLightning!.value = weather.lightning;
      rainMesh.visible = weather.rain > 0.02;

      splashMat.uniforms.uTime!.value = t;
      splashMat.uniforms.uRain!.value = weather.rain;
      splashMat.uniforms.uLightning!.value = weather.lightning;
      splashMesh.visible = weather.rain > 0.04;

      shaftMat.uniforms.uTime!.value = t;
      (shaftMat.uniforms.uSunDir!.value as Vector3).copy(weather.sunDir);
      (shaftMat.uniforms.uSunColor!.value as Color).copy(weather.sunColor);
      shaftMat.uniforms.uGodrays!.value = weather.godrays;
      shaftMesh.visible = weather.godrays > 0.02;

      for (const m of mistMats) {
        m.uniforms.uTime!.value = t;
        m.uniforms.uMist!.value = weather.mist;
        (m.uniforms.uFogColor!.value as Color).copy(weather.fogColor);
        (m.uniforms.uSunColor!.value as Color).copy(weather.sunColor);
        m.uniforms.uLightning!.value = weather.lightning;
      }
    },

    dispose() {
      for (const m of added) scene.remove(m);
      for (const d of disposables) d.dispose();
    },
  };
}
