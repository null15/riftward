import {
  AdditiveBlending,
  BackSide,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Mesh,
  PlaneGeometry,
  Points,
  type Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three';
import type { WeatherSnapshot } from './weather';

export interface Atmosphere {
  update(clock: number, weather: WeatherSnapshot): void;
  dispose(): void;
}

export interface AtmosphereOptions {
  /** World-space bounds of the playable island (half extents). */
  halfWidth: number;
  halfDepth: number;
  /** Initial sun direction. */
  sunDirection: Vector3;
  quality: 'high' | 'low';
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;
}

/**
 * Weather-reactive 360-degree Rayleigh/Mie atmospheric sky dome (moving sun
 * disc, volumetric storm/cumulus clouds, internal lightning flashes, cosmic
 * Rift abyss nebula + stars), parallax abyssal cloud decks, and living ambient
 * particles (pollen, fireflies, abyssal wisps).
 */
export function createAtmosphere(scene: Scene, options: AtmosphereOptions): Atmosphere {
  const { halfWidth, halfDepth, sunDirection, quality } = options;
  const reducedMotion = prefersReducedMotion();
  const disposables: { dispose(): void }[] = [];
  const added: (Mesh | Points)[] = [];
  const track = <T extends { dispose(): void }>(res: T): T => {
    disposables.push(res);
    return res;
  };

  // ---------- 1. Weather-Reactive Rayleigh-Mie Sky & Rift Abyss Dome ----------
  const skyMat = track(
    new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: sunDirection.clone().normalize() },
        uSunColor: { value: new Color('#ffdfa8') },
        uZenith: { value: new Color('#162c5e') },
        uHorizon: { value: new Color('#d9a476') },
        uCloudCover: { value: 0.35 },
        uLightning: { value: 0.0 },
        uLightningDir: { value: new Vector3(0.45, 0.72, -0.52).normalize() },
        uStorm: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform float uCloudCover;
        uniform float uLightning;
        uniform vec3 uLightningDir;
        uniform float uStorm;
        varying vec3 vDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(234.34, 435.345));
          p += dot(p, p + 34.23);
          return fract(p.x * p.y);
        }
        float vnoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        float fbm(vec2 p) {
          float s = 0.0, a = 0.5;
          for (int i = 0; i < 4; i++) {
            s += a * vnoise(p);
            p = p * 2.04 + vec2(13.7, 7.3);
            a *= 0.5;
          }
          return s;
        }

        void main() {
          vec3 d = normalize(vDir);
          float y = d.y;

          // Physical atmospheric gradient: horizon -> mid sky -> deep zenith
          vec3 midSky = mix(uHorizon, uZenith, 0.56);
          vec3 upper = mix(uHorizon, midSky, smoothstep(0.0, 0.24, max(y, 0.0)));
          upper = mix(upper, uZenith, smoothstep(0.18, 0.78, max(y, 0.0)));

          // Mie solar scatter & crisp sun disc (attenuated realistically by thick storm clouds)
          float clearSky = 1.0 - uCloudCover * 0.82;
          float sunDot = clamp(dot(d, uSunDir), 0.0001, 1.0);
          upper += uSunColor * pow(sunDot, 4.0) * 0.42 * clearSky * smoothstep(-0.18, 0.22, y);
          upper += uSunColor * pow(sunDot, 32.0) * 0.85 * clearSky;
          upper += uSunColor * smoothstep(0.9975, 0.9994, sunDot) * 4.5 * clearSky;

          // Volumetric overhead cumulus / storm clouds projected onto upper sky dome
          if (y > -0.05) {
            vec2 skyUv = d.xz / (max(y, 0.05) + 0.26) * 0.95 + vec2(uTime * 0.014, uTime * 0.007);
            float c1 = fbm(skyUv * 1.45);
            float c2 = fbm(skyUv * 2.9 - vec2(uTime * 0.011, -uTime * 0.008));
            float cloudVal = c1 * 0.72 + c2 * 0.28;
            float thresh = mix(0.62, 0.26, uCloudCover);
            float cloudMask = smoothstep(thresh, thresh + 0.28, cloudVal) * smoothstep(-0.04, 0.16, y);

            // Sunlit silver-gold cloud rims vs brooding thunderhead bases
            vec3 cloudBase = mix(uZenith * 0.9 + vec3(0.12), vec3(0.08, 0.10, 0.17), uStorm);
            vec3 cloudLit = mix(uHorizon * 1.18, uSunColor * 1.22, (sunDot * sunDot) * 0.6 + 0.25);
            float silverLining = pow(sunDot, 5.0) * (1.0 - cloudMask * 0.45) * clearSky;
            vec3 cloudCol = mix(cloudBase, cloudLit, smoothstep(0.32, 0.78, c2) * (1.0 - uStorm * 0.55));
            cloudCol += uSunColor * silverLining * 0.65;

            // Internal thunderstorm sheet-lightning illumination inside the storm clouds!
            float boltProx = pow(clamp(dot(d, uLightningDir), 0.0001, 1.0), 3.0);
            cloudCol += vec3(0.75, 0.88, 1.35) * uLightning * (0.45 + 1.45 * boltProx);

            upper = mix(upper, cloudCol, cloudMask * (0.65 + 0.30 * uCloudCover));
          }

          // Lower Rift Abyss: swirling cosmic indigo-violet & teal nebula + stars
          vec2 p = d.xz / (abs(min(y, -0.06)) + 0.32) * 1.15;
          vec2 warp = vec2(fbm(p * 0.9 + uTime * 0.011), fbm(p * 0.9 + 5.7 - uTime * 0.008));
          float n = fbm(p + warp * 1.65);
          float m = fbm(p * 1.9 - warp + 2.8);

          vec3 abyss = vec3(0.014, 0.012, 0.036);
          abyss = mix(abyss, vec3(0.14, 0.055, 0.28), smoothstep(0.32, 0.78, n));
          abyss = mix(abyss, vec3(0.035, 0.23, 0.32), smoothstep(0.50, 0.86, m) * 0.68);
          float nebHot = max(smoothstep(0.54, 0.94, n * m * 2.35), 0.0001);
          abyss += vec3(0.55, 0.26, 0.82) * pow(nebHot, 2.2) * 0.65;
          abyss += vec3(0.32, 0.44, 0.78) * uLightning * 0.35;

          // Luminous atmospheric horizon haze band blending sky and abyss cleanly
          vec3 col = mix(abyss, upper, smoothstep(-0.22, 0.06, y));
          col = mix(col, uHorizon * 0.52, exp(-abs(y + 0.04) * 9.5) * 0.52);

          // Twinkling stars in abyss + clear high twilight zenith
          vec2 starUv = d.xz / (abs(y) + 0.45) * 34.0;
          vec2 cell = floor(starUv);
          vec2 f = fract(starUv) - 0.5;
          float rnd = hash21(cell);
          float star = step(0.994, rnd) * (0.55 + 0.45 * sin(uTime * 1.8 + rnd * 90.0));
          float starMask = smoothstep(-0.08, -0.35, y) + smoothstep(0.35, 0.78, y) * 0.35 * clearSky;
          col += vec3(0.84, 0.90, 1.0) * star * smoothstep(0.30, 0.0, length(f)) * starMask;

          gl_FragColor = vec4(col, 1.0);
        }`,
    }),
  );
  const skyDome = new Mesh(track(new SphereGeometry(285, 32, 24)), skyMat);
  skyDome.renderOrder = -10;
  skyDome.frustumCulled = false;
  scene.add(skyDome);
  added.push(skyDome);

  // ---------- 2. Weather-Reactive Parallax Volumetric Cloud Decks beneath the island ----------
  const cloudMats: ShaderMaterial[] = [];
  const deckSpecs =
    quality === 'high'
      ? [
          { y: -8.5, size: 320, scale: 0.017, speedX: 0.014, speedZ: 0.006, opacity: 0.38, warm: 0.88, riftTint: 0.12, seed: 1.7 },
          { y: -19.0, size: 420, scale: 0.012, speedX: 0.009, speedZ: -0.005, opacity: 0.48, warm: 0.48, riftTint: 0.48, seed: 8.3 },
          { y: -33.0, size: 540, scale: 0.0085, speedX: -0.006, speedZ: 0.004, opacity: 0.56, warm: 0.18, riftTint: 0.82, seed: 19.1 },
        ]
      : [{ y: -16.0, size: 380, scale: 0.013, speedX: 0.009, speedZ: 0.004, opacity: 0.42, warm: 0.55, riftTint: 0.45, seed: 4.1 }];

  for (const spec of deckSpecs) {
    const mat = track(
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        uniforms: {
          uTime: { value: 0 },
          uScale: { value: spec.scale },
          uSpeed: { value: new Vector3(spec.speedX, spec.speedZ, spec.seed) },
          uOpacity: { value: spec.opacity },
          uWarm: { value: spec.warm },
          uRiftTint: { value: spec.riftTint },
          uClearRadius: { value: Math.max(halfWidth, halfDepth) * 0.88 },
          uSunColor: { value: new Color('#ffdfa8') },
          uFogColor: { value: new Color('#8d96b8') },
          uCloudCover: { value: 0.35 },
          uLightning: { value: 0.0 },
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
          uniform float uScale;
          uniform vec3 uSpeed;
          uniform float uOpacity;
          uniform float uWarm;
          uniform float uRiftTint;
          uniform float uClearRadius;
          uniform vec3 uSunColor;
          uniform vec3 uFogColor;
          uniform float uCloudCover;
          uniform float uLightning;
          varying vec3 vWPos;

          float hash21(vec2 p) {
            p = fract(p * vec2(127.1, 311.7));
            p += dot(p, p + 34.5);
            return fract(p.x * p.y);
          }
          float noise(vec2 p) {
            vec2 i = floor(p), f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
              mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
              f.y
            );
          }
          float fbm(vec2 p) {
            float s = 0.0, a = 0.5;
            for (int i = 0; i < 4; i++) {
              s += a * noise(p);
              p = p * 2.02 + vec2(17.1, 9.4);
              a *= 0.5;
            }
            return s;
          }

          void main() {
            vec2 p = vWPos.xz * uScale + uSpeed.xy * uTime + uSpeed.z;
            vec2 w = vec2(fbm(p * 1.15 + uTime * 0.006), fbm(p * 1.15 + 4.2 - uTime * 0.005));
            float density = fbm(p + w * 0.85);
            float litSample = fbm(p + w * 0.85 + vec2(-0.18, 0.18));
            float crest = smoothstep(-0.14, 0.16, density - litSample);

            float lo = mix(0.45, 0.28, uCloudCover);
            float cloud = smoothstep(lo, lo + 0.36, density);
            float dist = length(vWPos.xz);
            float outerFade = 1.0 - smoothstep(105.0, 225.0, dist);
            float centerHole = mix(0.45, 1.0, smoothstep(uClearRadius * 0.55, uClearRadius * 1.45, dist));
            float alpha = cloud * (uOpacity * (0.85 + 0.35 * uCloudCover)) * outerFade * centerHole;
            if (alpha < 0.004) discard;

            vec3 shadowCol = mix(uFogColor * 0.42, vec3(0.16, 0.08, 0.28), uRiftTint);
            vec3 tealGlow = vec3(0.08, 0.29, 0.38) * smoothstep(0.48, 0.85, w.x) * uRiftTint * 0.65;
            vec3 sunRim = mix(uFogColor * 1.1, uSunColor * 1.05, uWarm * (1.0 - uCloudCover * 0.45));
            vec3 col = mix(shadowCol, sunRim, crest * 0.72 + cloud * 0.28) + tealGlow;
            col += vec3(0.65, 0.78, 1.2) * uLightning * (0.45 + 0.55 * crest);

            gl_FragColor = vec4(col, alpha);
          }`,
      }),
    );
    cloudMats.push(mat);
    const mesh = new Mesh(track(new PlaneGeometry(spec.size, spec.size)), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = spec.y;
    mesh.renderOrder = -5;
    scene.add(mesh);
    added.push(mesh);
  }

  // ---------- 3. Living Ambient Particles (Pollen, Fireflies, Rising Rift Motes) ----------
  const pollenCount = quality === 'high' ? 160 : 50;
  const fireflyCount = quality === 'high' ? 110 : 35;
  const riftCount = quality === 'high' ? 130 : 40;
  const totalParticles = pollenCount + fireflyCount + riftCount;

  const positions = new Float32Array(totalParticles * 3);
  const colors = new Float32Array(totalParticles * 3);
  const meta = new Float32Array(totalParticles * 4);

  let seed = 13379;
  const rand = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  let idx = 0;
  for (let i = 0; i < pollenCount; i++, idx++) {
    positions[idx * 3] = (rand() - 0.5) * (halfWidth * 2.5);
    positions[idx * 3 + 1] = 0.6 + rand() * 6.5;
    positions[idx * 3 + 2] = (rand() - 0.5) * (halfDepth * 2.5);
    const warm = rand();
    colors[idx * 3] = 1.0;
    colors[idx * 3 + 1] = 0.90 + warm * 0.08;
    colors[idx * 3 + 2] = 0.68 + warm * 0.20;
    meta[idx * 4] = 3.8 + rand() * 4.0;
    meta[idx * 4 + 1] = rand() * Math.PI * 2;
    meta[idx * 4 + 2] = 0.45 + rand() * 0.55;
    meta[idx * 4 + 3] = 0;
  }
  for (let i = 0; i < fireflyCount; i++, idx++) {
    const ang = rand() * Math.PI * 2;
    const radScale = 0.78 + rand() * 0.68;
    positions[idx * 3] = Math.cos(ang) * (halfWidth + 4) * radScale;
    positions[idx * 3 + 1] = 0.7 + rand() * 3.4;
    positions[idx * 3 + 2] = Math.sin(ang) * (halfDepth + 4) * radScale;
    colors[idx * 3] = 1.25;
    colors[idx * 3 + 1] = 0.88 + rand() * 0.16;
    colors[idx * 3 + 2] = 0.30 + rand() * 0.14;
    meta[idx * 4] = 5.8 + rand() * 5.6;
    meta[idx * 4 + 1] = rand() * Math.PI * 2;
    meta[idx * 4 + 2] = 0.9 + rand() * 0.9;
    meta[idx * 4 + 3] = 1;
  }
  for (let i = 0; i < riftCount; i++, idx++) {
    const ang = rand() * Math.PI * 2;
    const rOut = 1.05 + rand() * 0.48;
    positions[idx * 3] = Math.cos(ang) * (halfWidth + 10) * rOut;
    positions[idx * 3 + 1] = -14.0 + rand() * 20.0;
    positions[idx * 3 + 2] = Math.sin(ang) * (halfDepth + 10) * rOut;
    const cyan = rand() > 0.55;
    colors[idx * 3] = cyan ? 0.38 : 0.82;
    colors[idx * 3 + 1] = cyan ? 0.96 : 0.46;
    colors[idx * 3 + 2] = 1.25;
    meta[idx * 4] = 6.0 + rand() * 6.5;
    meta[idx * 4 + 1] = rand() * Math.PI * 2;
    meta[idx * 4 + 2] = 0.5 + rand() * 0.7;
    meta[idx * 4 + 3] = 2;
  }

  const particleGeo = track(new BufferGeometry());
  particleGeo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  particleGeo.setAttribute('aColor', new Float32BufferAttribute(colors, 3));
  particleGeo.setAttribute('aMeta', new Float32BufferAttribute(meta, 4));

  const particleMat = track(
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uSpan: { value: new Vector3(halfWidth * 2.5, 22.0, halfDepth * 2.5) },
        uRain: { value: 0 },
        uFireflyBoost: { value: 1 },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute vec4 aMeta;
        uniform float uTime;
        uniform vec3 uSpan;
        uniform float uRain;
        uniform float uFireflyBoost;
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          vec3 p = position;
          float size = aMeta.x;
          float phase = aMeta.y;
          float speed = aMeta.z;
          float kind = aMeta.w;

          if (kind < 0.5) {
            p.x = mod(p.x + uTime * speed * 0.95 + uSpan.x * 0.5, uSpan.x) - uSpan.x * 0.5;
            p.z = mod(p.z + uTime * speed * 0.42 + uSpan.z * 0.5, uSpan.z) - uSpan.z * 0.5;
            p.y += sin(uTime * 0.85 + phase) * 0.45;
            // Sunlit pollen hides when raining heavily
            vAlpha = (0.36 + 0.24 * sin(uTime * 1.4 + phase)) * (1.0 - smoothstep(0.05, 0.45, uRain));
          } else if (kind < 1.5) {
            p.x += sin(uTime * 0.55 * speed + phase) * 1.1;
            p.z += cos(uTime * 0.48 * speed + phase * 1.3) * 1.1;
            p.y += sin(uTime * 1.15 * speed + phase) * 0.55;
            float blink = 0.5 + 0.5 * sin(uTime * 2.2 * speed + phase);
            vAlpha = (0.18 + 0.72 * (blink * blink)) * uFireflyBoost * (1.0 - uRain * 0.65);
          } else {
            float h = mod(p.y + 14.0 + uTime * speed * 1.25, uSpan.y) - 14.0;
            p.y = h;
            p.x += sin(uTime * 0.4 + phase + h * 0.15) * 0.85;
            p.z += cos(uTime * 0.35 + phase) * 0.85;
            float fade = smoothstep(-14.0, -7.0, h) * (1.0 - smoothstep(2.5, 7.5, h));
            vAlpha = fade * 0.62;
          }

          vColor = aColor;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = clamp(size * (38.0 / max(-mv.z, 1.0)), 1.5, 20.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float r = length(gl_PointCoord - 0.5) * 2.0;
          if (r > 1.0) discard;
          float glow = pow(max(1.0 - r, 0.0001), 2.2);
          gl_FragColor = vec4(vColor * (0.9 + 0.7 * glow), glow * vAlpha);
        }`,
    }),
  );
  const particles = new Points(particleGeo, particleMat);
  particles.frustumCulled = false;
  particles.renderOrder = 4;
  scene.add(particles);
  added.push(particles);

  return {
    update(clock, weather) {
      const t = reducedMotion ? 0 : clock;
      skyMat.uniforms.uTime!.value = t;
      (skyMat.uniforms.uSunDir!.value as Vector3).copy(weather.sunDir);
      (skyMat.uniforms.uSunColor!.value as Color).copy(weather.sunColor);
      (skyMat.uniforms.uZenith!.value as Color).copy(weather.zenithColor);
      (skyMat.uniforms.uHorizon!.value as Color).copy(weather.horizonColor);
      skyMat.uniforms.uCloudCover!.value = weather.cloudCover;
      skyMat.uniforms.uLightning!.value = weather.lightning;
      (skyMat.uniforms.uLightningDir!.value as Vector3).copy(weather.lightningDir);
      skyMat.uniforms.uStorm!.value = weather.storminess;

      for (const m of cloudMats) {
        m.uniforms.uTime!.value = t;
        (m.uniforms.uSunColor!.value as Color).copy(weather.sunColor);
        (m.uniforms.uFogColor!.value as Color).copy(weather.fogColor);
        m.uniforms.uCloudCover!.value = weather.cloudCover;
        m.uniforms.uLightning!.value = weather.lightning;
      }

      particleMat.uniforms.uTime!.value = t;
      particleMat.uniforms.uRain!.value = weather.rain;
      particleMat.uniforms.uFireflyBoost!.value = 0.65 + weather.lanternBoost * 0.45;
    },
    dispose() {
      for (const obj of added) scene.remove(obj);
      for (const d of disposables) d.dispose();
    },
  };
}
