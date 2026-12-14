import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DirectionalLight,
  DynamicDrawUsage,
  Float32BufferAttribute,
  FogExp2,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  RepeatWrapping,
  type Scene,
  ShaderMaterial,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  Vector2,
  Vector3,
} from 'three';
import type { MapRuntime } from '@/sim';
import { createAtmosphere } from './atmosphere';
import { createFoliage } from './foliage';
import { CELL, GROUND_HEIGHT } from './layout';
import {
  cellFrameTexture,
  fbm,
  grassSurface,
  hash,
  masonrySurface,
  mix,
  PAD_SPILL,
  padLineTexture,
  padTintTexture,
  settSurface,
  smoothstep,
  type SurfaceMaps,
} from './procedural';
import { createPrecipitation } from './precipitation';
import { createScenery } from './scenery';
import { createWeatherDirector, type WeatherMode, type WeatherSnapshot } from './weather';

/**
 * The living battlefield: a sculpted floating highland island suspended over
 * the Rift abyss. Playable build cells remain flat at GROUND_HEIGHT and the
 * ancient mossy cobblestone road stays flat at y = 0, framed by bevelled
 * fortress stone kerbs so hero pads and combat silhouettes stay razor-clear.
 * Surrounding hills roll outward into pine and oak groves, mossy boulders,
 * forest ferns, glowing road lanterns, rune ruins, 5-tier stratified basalt
 * cliffs, floating satellite islets, drifting cloud decks, and living particles.
 *
 * All geometry and scenery derive procedurally from `map: MapRuntime`, so any
 * new MapDef gets the full environment automatically.
 */
export interface World {
  /** Live weather, sun-arc, fog, rain, and lightning snapshot for the post-processing pipeline. */
  readonly weather: WeatherSnapshot;
  /** Switch weather mode (`auto | golden | fog | rain | storm | sunset`). */
  setWeather(mode: WeatherMode): void;
  /** Cycle to the next weather mode and return it. */
  cycleWeather(): WeatherMode;
  /**
   * Per-frame update.
   * @param clock seconds since start, for slow animation
   * @param view where the camera looks; the shadow frustum follows it
   * @param placing true while the player is placing a hero: every free cell a hero may stand on shows
   * @param occupied tile keys (row * cols + col) that hold a hero, with that hero's pad: its colour
   *   (one shared object per colour, so its tint is cached) and how bright it is, 1 for a finished hero
   * @param hover the cell under the pointer, marked while placing: bright if a hero fits there, red if not
   * @param dt real frame delta in seconds for weather/lightning interpolation
   */
  update(clock: number, view: WorldView, placing: boolean, occupied: ReadonlyMap<number, PadMark>, hover: { col: number; row: number } | null, dt?: number): void;
  dispose(): void;
}
/** One hero's pad: its colour and its brightness (below 1 while the Builder has not finished her). */
export interface PadMark {
  color: Color;
  bright: number;
}
export interface WorldView {
  readonly x: number;
  readonly z: number;
  /** Distance from the camera to the ground point it looks at. */
  readonly distance: number;
  readonly aspect: number;
}

/** Grass and woodland hills continue this many cells beyond the map before the cliffs plunge into the abyss. */
const MARGIN = 7;
/** Bevelled fortress kerb stones edging the cobblestone road. */
const KERB = { width: 0.23, height: 0.08, bevel: 0.045 };
/**
 * World units covered by one repeat of each texture. None is an integer multiple
 * of CELL, preventing patterns from locking onto the gameplay grid.
 */
const REPEAT = { road: 4.8, grass: 6.3, wall: 2.3, cliff: 8.7 };
/** Shadow map resolution and texture filtering per quality tier. `low` is for software renderers. */
const QUALITY = { high: { shadowMap: 2048, anisotropy: 8 }, low: { shadowMap: 1024, anisotropy: 1 } };
/** From the ground towards the golden-hour sun: front-left of the camera, casting long crisp shadows away from viewer. */
const SUN_DIRECTION = new Vector3(-0.5, 1, 0.55).normalize();

const VOID = 0;
const GROUND = 1;
const BUILD = 2;
const PATH = 3;

type V3 = readonly [number, number, number];

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;
}

function resolveAsset(relPath: string): string {
  if (typeof document !== 'undefined' && document.baseURI) {
    return new URL(relPath, document.baseURI).href;
  }
  return relPath;
}

/** Collects quads/triangles into one indexed geometry with normals, UVs (uv + uv1 for AO) and vertex colours. */
class Builder {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly uv: number[] = [];
  private readonly color: number[] = [];
  private readonly index: number[] = [];

  vertex(p: V3, n: V3, u: number, v: number, shade: V3): number {
    this.position.push(p[0], p[1], p[2]);
    this.normal.push(n[0], n[1], n[2]);
    this.uv.push(u, v);
    this.color.push(shade[0], shade[1], shade[2]);
    return this.position.length / 3 - 1;
  }

  triangle(a: number, b: number, c: number): void {
    this.index.push(a, b, c);
  }

  /**
   * Adds a quad from four corners given in order around its edge, in either
   * winding. It is turned to face `facing`. With `flat` the shading normal is
   * the true face normal instead of `facing`.
   */
  quad(corners: readonly [V3, V3, V3, V3], facing: V3, uvOf: (p: V3) => readonly [number, number], shades: readonly V3[], flat = false): void {
    const [a, b, c] = corners;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const turned = nx * facing[0] + ny * facing[1] + nz * facing[2] < 0;
    const order = turned ? [0, 3, 2, 1] : [0, 1, 2, 3];
    if (turned) { nx = -nx; ny = -ny; nz = -nz; }
    const length = Math.hypot(nx, ny, nz) || 1;
    const fl = Math.hypot(facing[0], facing[1], facing[2]) || 1;
    const n: V3 = flat ? [nx / length, ny / length, nz / length] : [facing[0] / fl, facing[1] / fl, facing[2] / fl];
    const ids = order.map((i) => {
      const p = corners[i]!;
      const [u, v] = uvOf(p);
      return this.vertex(p, n, u, v, shades[i] ?? shades[0]!);
    });
    this.index.push(ids[0]!, ids[1]!, ids[2]!, ids[0]!, ids[2]!, ids[3]!);
  }

  build(smooth = false): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normal, 3));
    const uvAttr = new Float32BufferAttribute(this.uv, 2);
    geometry.setAttribute('uv', uvAttr);
    // Duplicate uv -> uv1 so Three.js aoMap samples cleanly from the primary UV set
    geometry.setAttribute('uv1', uvAttr);
    geometry.setAttribute('color', new Float32BufferAttribute(this.color, 3));
    geometry.setIndex(this.index);
    if (smooth) geometry.computeVertexNormals();
    return geometry;
  }
}

const grey = (k: number): V3 => [k, k, k];
const UP: V3 = [0, 1, 0];
const SIDES = [
  { dc: -1, dr: 0 },
  { dc: 1, dr: 0 },
  { dc: 0, dr: -1 },
  { dc: 0, dr: 1 },
] as const;

function surfaceMaterial(
  maps: SurfaceMaps,
  options: { normalScale?: number; color?: string; aoMapIntensity?: number; roughness?: number } = {},
): MeshStandardMaterial {
  return new MeshStandardMaterial({
    map: maps.map,
    normalMap: maps.normalMap,
    roughnessMap: maps.roughnessMap,
    normalScale: new Vector2(options.normalScale ?? 1, options.normalScale ?? 1),
    color: options.color ?? '#ffffff',
    roughness: options.roughness ?? 1,
    metalness: 0,
    aoMapIntensity: options.aoMapIntensity ?? 0.72,
    vertexColors: true,
  });
}

/** Shared GLSL noise, drifting cloud shadows, animated raindrop puddle ripples & analytical sky reflection. */
const TERRAIN_GLSL_HELPERS = /* glsl */ `
float envHash(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.5);
  return fract(p.x * p.y);
}
vec2 envHash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}
float envNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(envHash(i), envHash(i + vec2(1.0, 0.0)), f.x),
    mix(envHash(i + vec2(0.0, 1.0)), envHash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
float envFbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 3; i++) {
    s += a * envNoise(p);
    p = p * 2.04 + vec2(11.3, 6.7);
    a *= 0.5;
  }
  return s;
}
float envCloudSunFactor(vec2 worldXZ, float t, float cloudCover) {
  vec2 p = worldXZ * 0.024 + vec2(t * 0.018, t * 0.009);
  float c = envFbm(p + vec2(envNoise(p * 0.65 - t * 0.006) * 0.45));
  float lo = mix(0.76, 0.56, cloudCover);
  return mix(lo, 1.05, smoothstep(0.32, 0.72, c));
}
// Multi-layer expanding concentric raindrop ripples across wet water puddles
vec2 envRainRipples(vec2 worldXZ, float t, float rain) {
  if (rain < 0.04) return vec2(0.0);
  vec2 slope = vec2(0.0);
  for (int layer = 0; layer < 2; layer++) {
    float scale = layer == 0 ? 1.85 : 3.15;
    float speed = layer == 0 ? 1.55 : 2.15;
    vec2 p = worldXZ * scale + float(layer) * 19.7;
    vec2 cell = floor(p);
    vec2 f = fract(p);
    vec2 rnd = envHash22(cell + floor(t * speed * 0.5) * 0.13);
    float age = fract(t * speed + rnd.x * 7.3);
    vec2 d = f - (0.2 + 0.6 * rnd);
    float dist = length(d) + 0.0001;
    float radius = age * 0.48;
    float diffR = (dist - radius) * 18.0;
    float ringEnv = exp(-(diffR * diffR)) * (1.0 - age) * smoothstep(0.0, 0.08, age);
    float wave = sin((dist - radius) * 44.0) * ringEnv;
    slope += (d / dist) * wave * (layer == 0 ? 0.34 : 0.22);
  }
  return slope * rain;
}
// Analytical physical sky + sun + cloud + lightning reflection for mirror-wet puddles
vec3 envSkyReflect(vec3 R, vec3 sunDir, vec3 sunCol, vec3 zenith, vec3 horizon, float cloudCover, float lightning, float t) {
  float y = max(R.y, 0.02);
  vec3 sky = mix(horizon, zenith, smoothstep(0.0, 0.58, y));
  float clearSky = 1.0 - cloudCover * 0.78;
  float sDot = clamp(dot(R, sunDir), 0.0001, 1.0);
  // Bright solar reflection glints in wet puddles!
  sky += sunCol * pow(sDot, 8.0) * 0.55 * clearSky;
  sky += sunCol * pow(sDot, 96.0) * 3.8 * clearSky;
  // Subtle moving reflected cloud texture
  vec2 cUv = R.xz / (y + 0.35) * 1.1 + vec2(t * 0.014, t * 0.007);
  float cl = smoothstep(mix(0.58, 0.25, cloudCover), 0.85, envFbm(cUv * 1.5));
  vec3 clCol = mix(horizon * 1.05, sunCol * 1.1, (sDot * sDot) * 0.5 * clearSky);
  sky = mix(sky, clCol, cl * (0.45 + 0.35 * cloudCover));
  sky += vec3(0.75, 0.90, 1.35) * lightning * 1.65;
  return sky;
}
`;

const MAX_REFLECT_LANTERNS = 8;

interface TerrainShaderUniforms {
  uEnvTime: { value: number };
  uRiftPos: { value: Vector3 };
  uWardPos: { value: Vector3 };
  uSunDir: { value: Vector3 };
  uSunColor: { value: Color };
  uZenith: { value: Color };
  uHorizon: { value: Color };
  uCloudCover: { value: number };
  uWetness: { value: number };
  uPuddles: { value: number };
  uRain: { value: number };
  uLightning: { value: number };
  uLanternBoost: { value: number };
  uLanterns: { value: Vector3[] };
  uLanternCount: { value: number };
}

/**
 * Enhances a MeshStandardMaterial with Minecraft-shaderpack-grade terrain effects:
 *  - World-space dual-scale anti-tiling stochastic blending
 *  - Animated drifting cloud shadows on direct sunlight
 *  - Physical wetness darkening + glossy wet sheen across stone, grass & cliffs
 *  - Mirror-reflective cobblestone & plaza puddles with animated concentric raindrop
 *    ripples, flattened water normals, and live analytical sky + sun + lantern +
 *    lightning Fresnel reflections!
 *  - NW Rift glowing scorch & SE Ward ceremonial stone luminance
 */
function enhanceTerrainMaterial(
  mat: MeshStandardMaterial,
  mode: 'grass' | 'road' | 'kerb' | 'cliff',
  uniforms: TerrainShaderUniforms,
): void {
  mat.customProgramCacheKey = () => `riftward-env-terrain-${mode}-v2`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uEnvTime = uniforms.uEnvTime;
    shader.uniforms.uRiftPos = uniforms.uRiftPos;
    shader.uniforms.uWardPos = uniforms.uWardPos;
    shader.uniforms.uSunDir = uniforms.uSunDir;
    shader.uniforms.uSunColor = uniforms.uSunColor;
    shader.uniforms.uZenith = uniforms.uZenith;
    shader.uniforms.uHorizon = uniforms.uHorizon;
    shader.uniforms.uCloudCover = uniforms.uCloudCover;
    shader.uniforms.uWetness = uniforms.uWetness;
    shader.uniforms.uPuddles = uniforms.uPuddles;
    shader.uniforms.uRain = uniforms.uRain;
    shader.uniforms.uLightning = uniforms.uLightning;
    shader.uniforms.uLanternBoost = uniforms.uLanternBoost;
    shader.uniforms.uLanterns = uniforms.uLanterns;
    shader.uniforms.uLanternCount = uniforms.uLanternCount;

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vEnvWorldPos;\nvarying vec3 vEnvWorldNormal;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 envWp = vec4(transformed, 1.0);
        vec3 envWn = objectNormal;
        #ifdef USE_INSTANCING
          envWp = instanceMatrix * envWp;
          envWn = mat3(instanceMatrix) * envWn;
        #endif
        envWp = modelMatrix * envWp;
        vEnvWorldPos = envWp.xyz;
        vEnvWorldNormal = normalize(mat3(modelMatrix) * envWn);`,
      );

    let mapPatch = '#include <map_fragment>';
    let roughPatch = '#include <roughnessmap_fragment>';
    let normalPatch = '#include <normal_fragment_maps>';
    let emissivePatch = '#include <emissivemap_fragment>';
    let lightsEndPatch = `
        #include <lights_fragment_end>
        float cloudSun = envCloudSunFactor(vEnvWorldPos.xz, uEnvTime, uCloudCover);
        reflectedLight.directDiffuse *= cloudSun;
        reflectedLight.directSpecular *= cloudSun;`;

    if (mode === 'grass') {
      mapPatch = `
        #ifdef USE_MAP
          vec2 uvMacro = mat2(0.80, -0.60, 0.60, 0.80) * (vMapUv * 0.37) + vec2(0.31, 0.17);
          vec4 texA = texture2D(map, vMapUv);
          vec4 texB = texture2D(map, uvMacro);
          float blendW = smoothstep(0.26, 0.74, envFbm(vEnvWorldPos.xz * 0.11));
          vec4 sampledDiffuseColor = mix(texA, texB, blendW * 0.56);
          float meadowPatch = envFbm(vEnvWorldPos.xz * 0.065 + 4.2);
          sampledDiffuseColor.rgb *= mix(vec3(0.86, 0.92, 0.86), vec3(1.06, 1.04, 0.88), meadowPatch);
          // Rain-soaked grass deepens richly
          sampledDiffuseColor.rgb *= mix(1.0, 0.74, uWetness);
          diffuseColor *= sampledDiffuseColor;
        #endif`;
      roughPatch = `
        #include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor * mix(1.0, 0.42, uWetness), 0.24, 0.98);`;
      lightsEndPatch += `
        if (uWetness > 0.05) {
          vec3 envV = normalize(cameraPosition - vEnvWorldPos);
          vec3 nUp = vec3(0.0, 1.0, 0.0);
          float omNdv = clamp(1.0 - max(dot(nUp, envV), 0.0), 0.0001, 1.0);
          float fres = omNdv * omNdv * omNdv * omNdv;
          vec3 skyR = envSkyReflect(reflect(-envV, nUp), uSunDir, uSunColor, uZenith, uHorizon, uCloudCover, uLightning, uEnvTime);
          reflectedLight.indirectSpecular += skyR * (0.04 + 0.22 * fres) * uWetness * 0.55;
        }`;
    } else if (mode === 'road' || mode === 'kerb') {
      const isRoadMode = mode === 'road';
      if (isRoadMode) {
        mapPatch = `
          #ifdef USE_MAP
            vec2 uvAlt = vMapUv * 0.48 + vec2(0.41, 0.27);
            vec4 texA = texture2D(map, vMapUv);
            vec4 texB = texture2D(map, uvAlt);
            float varW = smoothstep(0.28, 0.72, envFbm(vEnvWorldPos.xz * 0.14));
            vec4 sampledDiffuseColor = mix(texA, texB, varW * 0.26);
            // Physical porous wet stone darkening + deeper water-pooled pockets
            float pNoise = envFbm(vEnvWorldPos.xz * 0.25 + 2.3);
            float pMask = smoothstep(0.62 - uPuddles * 0.28, 0.74 - uPuddles * 0.24, pNoise) * uPuddles;
            sampledDiffuseColor.rgb *= mix(1.0, 0.58, uWetness) * mix(1.0, 0.72, pMask);
            // NW Rift scorch near spawn
            float riftD = length(vEnvWorldPos.xz - uRiftPos.xz);
            float scorch = 1.0 - smoothstep(1.2, 5.2, riftD);
            sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, sampledDiffuseColor.rgb * vec3(0.45, 0.34, 0.56), scorch * 0.78);
            // SE Ward ceremonial sunlit limestone lift
            float wardD = length(vEnvWorldPos.xz - uWardPos.xz);
            float wardClean = 1.0 - smoothstep(1.0, 5.0, wardD);
            sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, sampledDiffuseColor.rgb * vec3(1.14, 1.13, 1.08), wardClean * 0.55);
            diffuseColor *= sampledDiffuseColor;
          #endif`;
        emissivePatch = `
          #include <emissivemap_fragment>
          float riftDist = length(vEnvWorldPos.xz - uRiftPos.xz);
          float riftGlow = (1.0 - smoothstep(0.6, 4.4, riftDist));
          float crack = smoothstep(0.62, 0.82, envNoise(vEnvWorldPos.xz * 2.4));
          totalEmissiveRadiance += vec3(0.58, 0.18, 0.96) * riftGlow * (0.16 + 0.62 * crack) * (0.85 + 0.15 * sin(uEnvTime * 2.6));`;
      } else {
        mapPatch = `
          #include <map_fragment>
          diffuseColor.rgb *= mix(1.0, 0.62, uWetness);`;
      }
      roughPatch = `
        #include <roughnessmap_fragment>
        float envPuddleN = envFbm(vEnvWorldPos.xz * 0.25 + 2.3);
        float envUpMask = smoothstep(0.65, 0.90, vEnvWorldNormal.y);
        float envPuddle = smoothstep(0.62 - uPuddles * 0.28, 0.74 - uPuddles * 0.24, envPuddleN) * uPuddles * envUpMask;
        ${isRoadMode ? '' : 'envPuddle *= 0.65;'}
        float wetRough = clamp(roughnessFactor * mix(1.0, 0.28, uWetness), 0.16, 0.95);
        roughnessFactor = mix(wetRough, 0.035, envPuddle);`;
      normalPatch = `
        #include <normal_fragment_maps>
        // Flatten cobblestone bumps smoothly inside level water puddles!
        normal = normalize(mix(normal, nonPerturbedNormal, envPuddle * 0.88));`;
      lightsEndPatch += `
        // Mirror-wet sky, sun, lightning & warm lantern reflections inside water puddles + wet stone sheen!
        if (uWetness > 0.04 || envPuddle > 0.02) {
          vec3 envV = normalize(cameraPosition - vEnvWorldPos);
          vec2 rip = envRainRipples(vEnvWorldPos.xz, uEnvTime, uRain) * envPuddle;
          vec3 nWat = normalize(vec3(rip.x, 1.0, rip.y));
          vec3 R = reflect(-envV, nWat);
          float ndv = clamp(dot(nWat, envV), 0.0, 0.9999);
          // Elevated Fresnel curve tuned for 56-deg RTS elevation so puddles clearly mirror sky, sun & ripples!
          float fresnel = 0.28 + 0.72 * pow(clamp(1.0 - ndv, 0.0001, 1.0), 2.4);
          vec3 reflCol = envSkyReflect(R, uSunDir, uSunColor, uZenith, uHorizon, uCloudCover, uLightning, uEnvTime);

          // Crisp subtle specular catchlight on animated concentric raindrop ripple crests
          vec3 halfSun = normalize(uSunDir + envV);
          float rippleGlint = pow(clamp(dot(nWat, halfSun), 0.0001, 1.0), 64.0) * (1.0 - uCloudCover * 0.55) * envPuddle;
          reflCol += uSunColor * rippleGlint * 1.15;
          float ripSlope = length(rip);
          reflCol += (uHorizon * 0.72 + vec3(0.55, 0.72, 1.05) * uLightning * 0.9) * ripSlope * 0.85;

          // Subtle mirrored warm amber lantern sheen on wet cobblestones (never blown-out hotspots!)
          for (int li = 0; li < ${MAX_REFLECT_LANTERNS}; li++) {
            if (li >= uLanternCount) break;
            vec3 toL = uLanterns[li] - vEnvWorldPos;
            float distL = length(toL);
            if (distL < 8.5) {
              vec3 lDir = toL / max(distL, 0.01);
              vec3 halfL = normalize(lDir + envV);
              float specL = pow(clamp(dot(nWat, halfL), 0.0001, 1.0), mix(22.0, 72.0, envPuddle));
              float atten = 1.0 / (1.0 + distL * distL * 0.24);
              reflCol += vec3(1.15, 0.68, 0.24) * specL * atten * 1.65 * uLanternBoost;
            }
          }
          // Tasteful localized purple Rift shimmer right under the NW portal tear
          float riftRefD = length(vEnvWorldPos.xz - uRiftPos.xz);
          if (riftRefD < 5.5) {
            float rAtt = 1.0 - smoothstep(0.6, 5.5, riftRefD);
            reflCol += vec3(0.58, 0.22, 0.92) * rAtt * rAtt * 0.28;
          }

          float reflWeight = max(uWetness * 0.14 * fresnel, envPuddle * (0.36 + 0.34 * fresnel));
          reflectedLight.directDiffuse *= mix(1.0, 0.62, envPuddle * 0.72);
          reflectedLight.indirectSpecular += reflCol * reflWeight;
        }`;
    } else if (mode === 'cliff') {
      mapPatch = `
        #include <map_fragment>
        diffuseColor.rgb *= mix(1.0, 0.66, uWetness);`;
      roughPatch = `
        #include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor * mix(1.0, 0.34, uWetness), 0.20, 0.96);`;
      emissivePatch = `
        #include <emissivemap_fragment>
        float depthMask = smoothstep(-4.0, -16.0, vEnvWorldPos.y);
        float strata = sin(vEnvWorldPos.y * 1.45 + envFbm(vEnvWorldPos.xz * 0.18) * 5.2);
        float vein = smoothstep(0.86, 0.98, abs(strata)) * depthMask;
        float pulse = 0.72 + 0.28 * sin(uEnvTime * 1.4 + vEnvWorldPos.x * 0.15 + vEnvWorldPos.z * 0.15);
        vec3 veinCol = mix(vec3(0.45, 0.18, 0.86), vec3(0.14, 0.68, 0.84), envNoise(vEnvWorldPos.xz * 0.14));
        totalEmissiveRadiance += veinCol * (vein * 1.05 + depthMask * 0.08) * pulse;`;
    }

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uEnvTime;
        uniform vec3 uRiftPos;
        uniform vec3 uWardPos;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform float uCloudCover;
        uniform float uWetness;
        uniform float uPuddles;
        uniform float uRain;
        uniform float uLightning;
        uniform float uLanternBoost;
        uniform vec3 uLanterns[${MAX_REFLECT_LANTERNS}];
        uniform int uLanternCount;
        varying vec3 vEnvWorldPos;
        varying vec3 vEnvWorldNormal;
        ${TERRAIN_GLSL_HELPERS}`,
      )
      .replace('#include <map_fragment>', mapPatch)
      .replace('#include <roughnessmap_fragment>', roughPatch)
      .replace('#include <normal_fragment_maps>', normalPatch)
      .replace('#include <emissivemap_fragment>', emissivePatch)
      .replace('#include <lights_fragment_end>', lightsEndPatch);
  };
}

/**
 * Loads one bundled CC0 WebP PBR texture set (`textures/env/<prefix>_{albedo,normal,orm}.webp`)
 * asynchronously and seamlessly swaps it onto the material while preserving instant
 * procedural frame-0 maps.
 */
function upgradeMaterialWithBundledPBR(
  loader: TextureLoader,
  mat: MeshStandardMaterial,
  prefix: 'grass' | 'road' | 'kerb' | 'cliff',
  anisotropy: number,
  isDisposed: () => boolean,
  track: <T extends { dispose(): void }>(res: T) => T,
): void {
  const configure = (tex: Texture, srgb: boolean): Texture => {
    tex.wrapS = RepeatWrapping;
    tex.wrapT = RepeatWrapping;
    tex.anisotropy = anisotropy;
    if (srgb) tex.colorSpace = SRGBColorSpace;
    tex.needsUpdate = true;
    return track(tex);
  };

  loader.load(
    resolveAsset(`textures/env/${prefix}_albedo.webp`),
    (tex) => {
      if (isDisposed()) {
        tex.dispose();
        return;
      }
      mat.map = configure(tex, true);
      mat.needsUpdate = true;
    },
    undefined,
    () => undefined,
  );
  loader.load(
    resolveAsset(`textures/env/${prefix}_normal.webp`),
    (tex) => {
      if (isDisposed()) {
        tex.dispose();
        return;
      }
      mat.normalMap = configure(tex, false);
      mat.needsUpdate = true;
    },
    undefined,
    () => undefined,
  );
  loader.load(
    resolveAsset(`textures/env/${prefix}_orm.webp`),
    (tex) => {
      if (isDisposed()) {
        tex.dispose();
        return;
      }
      const orm = configure(tex, false);
      mat.roughnessMap = orm;
      mat.aoMap = orm;
      mat.needsUpdate = true;
    },
    undefined,
    () => undefined,
  );
}

/**
 * Builds sculpted craggy floating satellite rock islets orbiting slowly in the
 * Rift abyss outside the main island's cliff rim, each topped with a mossy cap.
 */
function createFloatingIslets(
  scene: Scene,
  halfWidth: number,
  halfDepth: number,
  cliffMat: MeshStandardMaterial,
  grassMat: MeshStandardMaterial,
  quality: 'high' | 'low',
  track: <T extends { dispose(): void }>(res: T) => T,
): { group: Group; update(t: number): void } {
  const group = new Group();
  const count = quality === 'high' ? 14 : 6;
  const entries: { mesh: Group; baseY: number; amp: number; speed: number; phase: number }[] = [];

  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + hash(i, 7, 701) * 0.42;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    // Orbit cleanly outside the main island cliffs
    const distScale = mix(1.38, 2.05, hash(i, 11, 702));
    const ix = ca * (halfWidth + MARGIN * CELL * 0.85) * distScale;
    const iz = sa * (halfDepth + MARGIN * CELL * 0.85) * distScale;
    // Keep South islets lower down in the abyss so they frame dramatically below the horizon
    const southBias = sa > 0.25 ? -5.5 : 0;
    const baseY = mix(-13.5, -2.5, hash(i, 13, 703)) + southBias;
    const radius = mix(1.5, 4.2, hash(i, 17, 704));

    const rockGeo = track(new IcosahedronGeometry(radius, 1));
    const pAttr = rockGeo.attributes.position!;
    const uvAttr = rockGeo.attributes.uv!;
    const vCol = new Float32Array(pAttr.count * 3);
    for (let vi = 0; vi < pAttr.count; vi++) {
      let x = pAttr.getX(vi);
      let y = pAttr.getY(vi);
      let z = pAttr.getZ(vi);
      // Flatten top gently into a mini tabletop, taper underside into a dramatic floating spire!
      const n = fbm((x + i * 7) * 0.18, (z - i * 5) * 0.18, 6, 705 + i, 2);
      const radial = 0.78 + n * 0.48;
      if (y > 0) {
        y = y * 0.34;
        x *= radial;
        z *= radial;
      } else {
        const taper = 1.0 - Math.min(0.75, Math.abs(y) / radius * 0.65);
        y = y * 1.65 * (0.82 + n * 0.36);
        x *= radial * taper;
        z *= radial * taper;
      }
      pAttr.setXYZ(vi, x, y, z);
      uvAttr.setXY(vi, (x + z) / 6.0, y / 6.0);
      const shade = y > 0 ? 0.92 : mix(0.14, 0.72, Math.max(0, 1 + y / (radius * 1.9)));
      vCol[vi * 3] = shade;
      vCol[vi * 3 + 1] = shade * 0.96;
      vCol[vi * 3 + 2] = shade * 1.04;
    }
    rockGeo.setAttribute('color', new Float32BufferAttribute(vCol, 3));
    rockGeo.setAttribute('uv1', uvAttr);
    rockGeo.computeVertexNormals();

    const islet = new Group();
    islet.position.set(ix, baseY, iz);
    islet.rotation.y = hash(i, 19, 706) * Math.PI * 2;

    const rockMesh = new Mesh(rockGeo, cliffMat);
    islet.add(rockMesh);

    // Lush mossy turf cap resting atop the larger islets
    if (radius > 2.1) {
      const capGeo = track(new IcosahedronGeometry(radius * 0.78, 1));
      const cp = capGeo.attributes.position!;
      const cuv = capGeo.attributes.uv!;
      const cc = new Float32Array(cp.count * 3);
      for (let vi = 0; vi < cp.count; vi++) {
        const x = cp.getX(vi);
        const y = cp.getY(vi);
        const z = cp.getZ(vi);
        cp.setXYZ(vi, x * 1.04, y > 0 ? y * 0.24 : y * 0.08, z * 1.04);
        cuv.setXY(vi, x / REPEAT.grass, z / REPEAT.grass);
        cc[vi * 3] = 0.64;
        cc[vi * 3 + 1] = 0.76;
        cc[vi * 3 + 2] = 0.56;
      }
      capGeo.setAttribute('color', new Float32BufferAttribute(cc, 3));
      capGeo.setAttribute('uv1', cuv);
      capGeo.computeVertexNormals();
      const capMesh = new Mesh(capGeo, grassMat);
      capMesh.position.y = radius * 0.24;
      islet.add(capMesh);
    }

    group.add(islet);
    entries.push({
      mesh: islet,
      baseY,
      amp: mix(0.35, 0.95, hash(i, 23, 707)),
      speed: mix(0.28, 0.58, hash(i, 29, 708)),
      phase: hash(i, 31, 709) * Math.PI * 2,
    });
  }

  scene.add(group);
  return {
    group,
    update(t) {
      for (const e of entries) {
        e.mesh.position.y = e.baseY + Math.sin(t * e.speed + e.phase) * e.amp;
      }
    },
  };
}

export function createWorld(scene: Scene, map: MapRuntime, quality: keyof typeof QUALITY = 'high'): World {
  const { shadowMap: SHADOW_MAP, anisotropy } = QUALITY[quality];
  const { cols, rows } = map.def;
  const reducedMotion = prefersReducedMotion();
  /** Cell coordinates (fractions allowed) to world X/Z. The map is centred on the origin. */
  const wx = (c: number): number => (c - cols / 2) * CELL;
  const wz = (r: number): number => (r - rows / 2) * CELL;
  const halfWidth = (cols * CELL) / 2;
  const halfDepth = (rows * CELL) / 2;

  let disposed = false;
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(resource: T): T => {
    disposables.push(resource);
    return resource;
  };
  const trackMaps = (maps: SurfaceMaps): SurfaceMaps => {
    for (const texture of [maps.map, maps.normalMap, maps.roughnessMap, maps.emissiveMap]) {
      if (!texture) continue;
      texture.anisotropy = anisotropy;
      track(texture);
    }
    return maps;
  };

  const weatherDirector = createWeatherDirector();
  const entryPt = map.points[0]!;
  const exitPt = map.points[map.points.length - 1]!;
  const lanternArray = Array.from({ length: MAX_REFLECT_LANTERNS }, () => new Vector3());
  const shaderUniforms: TerrainShaderUniforms = {
    uEnvTime: { value: 0 },
    uRiftPos: { value: new Vector3(wx(entryPt.x), 0, wz(entryPt.y)) },
    uWardPos: { value: new Vector3(wx(exitPt.x), 0, wz(exitPt.y)) },
    uSunDir: { value: weatherDirector.state.sunDir.clone() },
    uSunColor: { value: weatherDirector.state.sunColor.clone() },
    uZenith: { value: weatherDirector.state.zenithColor.clone() },
    uHorizon: { value: weatherDirector.state.horizonColor.clone() },
    uCloudCover: { value: weatherDirector.state.cloudCover },
    uWetness: { value: weatherDirector.state.wetness },
    uPuddles: { value: weatherDirector.state.puddles },
    uRain: { value: weatherDirector.state.rain },
    uLightning: { value: 0 },
    uLanternBoost: { value: weatherDirector.state.lanternBoost },
    uLanterns: { value: lanternArray },
    uLanternCount: { value: 0 },
  };

  // ---------- what each cell is ----------
  const kind = (c: number, r: number): number => {
    if (c >= 0 && r >= 0 && c < cols && r < rows) {
      const key = r * cols + c;
      return map.pathTiles.has(key) ? PATH : map.buildTiles.has(key) ? BUILD : GROUND;
    }
    if (c < -MARGIN || r < -MARGIN || c >= cols + MARGIN || r >= rows + MARGIN) return VOID;
    // Organic irregular floating-island coast with picturesque headlands & coves
    const dx = c < 0 ? -c - 0.5 : c >= cols ? c - cols + 0.5 : 0;
    const dz = r < 0 ? -r - 0.5 : r >= rows ? r - rows + 0.5 : 0;
    const coastNoise = fbm((c + 0.5) / 56, (r + 0.5) / 56, 8, 81, 3);
    const reach = (MARGIN - 0.6) * (0.38 + 0.60 * coastNoise);
    return Math.hypot(dx, dz) < reach ? GROUND : VOID;
  };

  /**
   * Sculpted highland elevation: 100% flat inside the playable map (GROUND_HEIGHT),
   * rising organically into mossy wooded hills on N/W/E while keeping the South coast
   * gently low so the camera view never clips terrain.
   */
  const groundY = (x: number, z: number): number => {
    const outX = Math.max(0, Math.abs(x) - halfWidth);
    const outZ = Math.max(0, Math.abs(z) - halfDepth);
    const outside = Math.hypot(outX, outZ);
    if (outside <= 0.01) return GROUND_HEIGHT;
    const ramp = smoothstep(1.2, 8.5, outside);
    const hills = fbm(x / 110, z / 110, 14, 83, 3) - 0.36;
    // North/West/East get richer sculpted knolls; South stays gentler for open vista
    const southAtten = z > halfDepth ? 0.42 : 1.0;
    return GROUND_HEIGHT + ramp * hills * 2.25 * southAtten;
  };

  // ---------- 1. Sculpted Highland Meadow Terrain ----------
  const grass = new Builder();
  const gridCols = (cols + 2 * MARGIN) * 2 + 1;
  const gridRows = (rows + 2 * MARGIN) * 2 + 1;
  const gridIds = new Int32Array(gridCols * gridRows).fill(-1);
  const isStone = (c: number, r: number): boolean => kind(c, r) === PATH;

  const grassVertex = (gi: number, gj: number): number => {
    const slot = gj * gridCols + gi;
    if (gridIds[slot]! >= 0) return gridIds[slot]!;
    const cellC = -MARGIN + gi / 2;
    const cellR = -MARGIN + gj / 2;
    const x = wx(cellC);
    const z = wz(cellR);
    const y = groundY(x, z);

    const macro = fbm(x / 180, z / 180, 20, 85, 3);
    const warm = fbm(x / 180, z / 180, 9, 86, 2);
    let r = mix(0.76, 1.08, macro) * mix(0.93, 1.09, warm);
    let g = mix(0.84, 1.06, macro);
    let b = mix(0.78, 0.94, macro) * mix(1.04, 0.88, warm);

    const c0 = Math.floor(cellC), r0 = Math.floor(cellR);
    const onC = gi % 2 === 0, onR = gj % 2 === 0;
    const around: (readonly [number, number])[] = [[c0, r0]];
    if (onC) around.push([c0 - 1, r0]);
    if (onR) around.push([c0, r0 - 1]);
    if (onC && onR) around.push([c0 - 1, r0 - 1]);

    let lawn = 0;
    let turf = 0;
    let touchesVoid = false;
    for (const [c, rr] of around) {
      const k = kind(c, rr);
      if (k === BUILD) lawn++;
      if (k === BUILD || k === GROUND) turf++;
      if (k === VOID) touchesVoid = true;
    }
    const fresh = turf > 0 ? lawn / turf : 0;
    // Playable meadow reads as a crisp sunlit clearing; outer woodland hills deepen into rich forest moss!
    r *= mix(0.58, 0.94, fresh);
    g *= mix(0.64, 0.99, fresh);
    b *= mix(0.52, 0.86, fresh);

    // Subtle elevation crest sunlit highlight + dark mossy contact occlusion hugging road kerbs & cliff rims
    const crest = smoothstep(0.18, 1.2, y - GROUND_HEIGHT);
    r *= 1 + crest * 0.08;
    g *= 1 + crest * 0.06;
    if (around.some(([c, rr]) => isStone(c, rr))) {
      r *= 0.80;
      g *= 0.80;
      b *= 0.78;
    }
    if (touchesVoid) {
      r *= 0.72;
      g *= 0.70;
      b *= 0.72;
    }

    const id = grass.vertex([x, y, z], UP, x / REPEAT.grass, z / REPEAT.grass, [r, g, b]);
    gridIds[slot] = id;
    return id;
  };

  for (let r = -MARGIN; r < rows + MARGIN; r++) {
    for (let c = -MARGIN; c < cols + MARGIN; c++) {
      const here = kind(c, r);
      if (here !== GROUND && here !== BUILD) continue;
      const gi = (c + MARGIN) * 2;
      const gj = (r + MARGIN) * 2;
      for (let j = 0; j < 2; j++) {
        for (let i = 0; i < 2; i++) {
          const a = grassVertex(gi + i, gj + j);
          const b = grassVertex(gi + i, gj + j + 1);
          const d = grassVertex(gi + i + 1, gj + j + 1);
          const e = grassVertex(gi + i + 1, gj + j);
          grass.triangle(a, b, d);
          grass.triangle(a, d, e);
        }
      }
    }
  }
  const grassMat = track(surfaceMaterial(trackMaps(grassSurface(512)), { normalScale: 0.95, aoMapIntensity: 0.65, roughness: 0.96 }));
  enhanceTerrainMaterial(grassMat, 'grass', shaderUniforms);
  const grassMesh = new Mesh(track(grass.build(true)), grassMat);
  grassMesh.receiveShadow = true;
  scene.add(grassMesh);

  // ---------- 2. Ancient Mossy Cobblestone Road ----------
  const road = new Builder();
  const roadUv = (p: V3): readonly [number, number] => [p[0] / REPEAT.road, p[2] / REPEAT.road];
  /** Mossy contact shadow hugging the kerb (0.74 at kerb edge -> 1.02 worn center crown). */
  const roadShade = (c: number, r: number, fx: number, fz: number): V3 => {
    let nearest = 1;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if ((dc === 0 && dr === 0) || kind(c + dc, r + dr) === PATH) continue;
        const ex = dc < 0 ? fx : dc > 0 ? 1 - fx : 0;
        const ez = dr < 0 ? fz : dr > 0 ? 1 - fz : 0;
        nearest = Math.min(nearest, Math.hypot(ex, ez));
      }
    }
    const x = wx(c + fx), z = wz(r + fz);
    const edgeAo = mix(0.74, 1.03, smoothstep(0, 0.34, nearest));
    const wear = mix(0.92, 1.08, fbm(x / 180, z / 180, 28, 87, 2));
    // Slight mossy green tint along road border
    const k = edgeAo * wear;
    const mossEdge = 1 - smoothstep(0, 0.25, nearest);
    return [k * (1 - mossEdge * 0.06), k * (1 + mossEdge * 0.03), k * (1 - mossEdge * 0.08)];
  };
  const ROAD_SPLIT = 4;
  const roadCells = [...map.pathTiles].map((key) => [key % cols, Math.floor(key / cols)] as const);
  for (const [c, r] of roadCells) {
    for (let j = 0; j < ROAD_SPLIT; j++) {
      for (let i = 0; i < ROAD_SPLIT; i++) {
        const f0 = i / ROAD_SPLIT, f1 = (i + 1) / ROAD_SPLIT, g0 = j / ROAD_SPLIT, g1 = (j + 1) / ROAD_SPLIT;
        road.quad(
          [
            [wx(c + f0), 0, wz(r + g0)],
            [wx(c + f0), 0, wz(r + g1)],
            [wx(c + f1), 0, wz(r + g1)],
            [wx(c + f1), 0, wz(r + g0)],
          ],
          UP,
          roadUv,
          [roadShade(c, r, f0, g0), roadShade(c, r, f0, g1), roadShade(c, r, f1, g1), roadShade(c, r, f1, g0)],
        );
      }
    }
  }
  const roadMat = track(surfaceMaterial(trackMaps(settSurface(512)), { normalScale: 1.15, aoMapIntensity: 0.78, roughness: 0.90 }));
  enhanceTerrainMaterial(roadMat, 'road', shaderUniforms);
  const roadMesh = new Mesh(track(road.build()), roadMat);
  roadMesh.receiveShadow = true;
  scene.add(roadMesh);

  // ---------- 3. Bevelled Architectural Stone Kerbs + Grounded Building Stone Plazas ----------
  const walls = new Builder();
  const wallUv = (p: V3): readonly [number, number] => [(p[0] + p[2]) / REPEAT.wall, p[1] / REPEAT.wall];
  const kerbTopUv = (p: V3): readonly [number, number] => [p[0] / REPEAT.wall, p[2] / REPEAT.wall];
  const isRoad = (c: number, r: number): boolean => kind(c, r) === PATH;
  const kerbTop = GROUND_HEIGHT + KERB.height;
  const kerbMid = kerbTop - KERB.bevel * 0.72;

  for (const [c, r] of roadCells) {
    for (const side of SIDES) {
      if (isRoad(c + side.dc, r + side.dr) || kind(c + side.dc, r + side.dr) === VOID) continue;
      const x0 = wx(c), x1 = wx(c + 1), z0 = wz(r), z1 = wz(r + 1);
      const alongX = side.dr !== 0;
      const edge = alongX ? (side.dr < 0 ? z0 : z1) : side.dc < 0 ? x0 : x1;
      const out = alongX ? side.dr : side.dc;
      // Only extend alongX kerbs into outer convex corner squares (alongZ stops flush at the corner so zero Z-fighting anywhere!)
      const sameBefore = alongX ? isRoad(c - 1, r) : isRoad(c, r - 1);
      const sameAfter = alongX ? isRoad(c + 1, r) : isRoad(c, r + 1);
      const diagBefore = alongX ? isRoad(c - 1, r + side.dr) : isRoad(c + side.dc, r - 1);
      const diagAfter = alongX ? isRoad(c + 1, r + side.dr) : isRoad(c + side.dc, r + 1);
      const extBefore = alongX && !sameBefore && !diagBefore;
      const extAfter = alongX && !sameAfter && !diagAfter;
      const from = (alongX ? x0 : z0) - (extBefore ? KERB.width : 0);
      const to = (alongX ? x1 : z1) + (extAfter ? KERB.width : 0);

      const inner = edge;
      const innerBev = edge + out * KERB.bevel;
      const outerBev = edge + out * (KERB.width - KERB.bevel);
      const outer = edge + out * KERB.width;

      const at = (along: number, across: number, y: number): V3 => (alongX ? [along, y, across] : [across, y, along]);
      const facing = (across: number, up: number): V3 => (alongX ? [0, up, across] : [across, up, 0]);
      const tone = 0.88 + 0.22 * hash(c * 4 + side.dc, r * 4 + side.dr, 111);
      const crown = grey(tone * 1.06);
      const lit = grey(tone * 0.94);
      const foot = grey(tone * 0.48);

      // Road vertical face -> chamfered inner bevel -> flat weathered crown -> chamfered outer bevel -> grass face
      walls.quad([at(from, inner, kerbMid), at(to, inner, kerbMid), at(to, inner, -0.02), at(from, inner, -0.02)], facing(-out, 0), wallUv, [lit, lit, foot, foot]);
      walls.quad([at(from, inner, kerbMid), at(to, inner, kerbMid), at(to, innerBev, kerbTop), at(from, innerBev, kerbTop)], facing(-out * 0.65, 0.76), kerbTopUv, [lit, lit, crown, crown], true);
      walls.quad([at(from, innerBev, kerbTop), at(to, innerBev, kerbTop), at(to, outerBev, kerbTop), at(from, outerBev, kerbTop)], UP, kerbTopUv, [crown]);
      walls.quad([at(from, outerBev, kerbTop), at(to, outerBev, kerbTop), at(to, outer, kerbMid), at(from, outer, kerbMid)], facing(out * 0.65, 0.76), kerbTopUv, [crown, crown, lit, lit], true);
      walls.quad([at(from, outer, kerbMid), at(to, outer, kerbMid), at(to, outer, GROUND_HEIGHT - 0.05), at(from, outer, GROUND_HEIGHT - 0.05)], facing(out, 0), wallUv, [lit, lit, foot, foot]);

      // Only cap actual exposed ends (never internal straight joints between adjacent kerb segments)
      if (!sameBefore) {
        const endFacing: V3 = alongX ? [-1, 0, 0] : [0, 0, -1];
        walls.quad([at(from, inner, kerbMid), at(from, outer, kerbMid), at(from, outer, GROUND_HEIGHT - 0.05), at(from, inner, GROUND_HEIGHT - 0.05)], endFacing, wallUv, [lit, lit, foot, foot]);
        walls.quad([at(from, inner, kerbMid), at(from, innerBev, kerbTop), at(from, outerBev, kerbTop), at(from, outer, kerbMid)], endFacing, kerbTopUv, [lit, crown, crown, lit]);
      }
      if (!sameAfter) {
        const endFacing: V3 = alongX ? [1, 0, 0] : [0, 0, 1];
        walls.quad([at(to, inner, kerbMid), at(to, outer, kerbMid), at(to, outer, GROUND_HEIGHT - 0.05), at(to, inner, GROUND_HEIGHT - 0.05)], endFacing, wallUv, [lit, lit, foot, foot]);
        walls.quad([at(to, inner, kerbMid), at(to, innerBev, kerbTop), at(to, outerBev, kerbTop), at(to, outer, kerbMid)], endFacing, kerbTopUv, [lit, crown, crown, lit]);
      }
    }
  }

  // Dressed stone foundation plazas beneath every building (Tavern, Armoury, Portal) so they sit grounded on masonry!
  for (const b of map.def.buildings ?? []) {
    const pad = 0.24;
    const x0 = wx(b.col) - pad;
    const x1 = wx(b.col + b.cols) + pad;
    const z0 = wz(b.row) - pad;
    const z1 = wz(b.row + b.rows) + pad;
    const yTop = GROUND_HEIGHT + 0.024;
    const yBot = GROUND_HEIGHT - 0.06;
    const bev = 0.10;
    const topTone: V3 = [0.84, 0.83, 0.80];
    const sideTone: V3 = [0.56, 0.55, 0.54];
    const plazaUv = (p: V3): readonly [number, number] => [p[0] / (REPEAT.wall * 1.4), p[2] / (REPEAT.wall * 1.4)];
    walls.quad([[x0 + bev, yTop, z0 + bev], [x0 + bev, yTop, z1 - bev], [x1 - bev, yTop, z1 - bev], [x1 - bev, yTop, z0 + bev]], UP, plazaUv, [topTone]);
    // 4 bevelled apron edges sloping down cleanly into the surrounding turf
    walls.quad([[x0, yBot, z0], [x1, yBot, z0], [x1 - bev, yTop, z0 + bev], [x0 + bev, yTop, z0 + bev]], [0, 0.5, -1], wallUv, [sideTone, sideTone, topTone, topTone], true);
    walls.quad([[x1, yBot, z1], [x0, yBot, z1], [x0 + bev, yTop, z1 - bev], [x1 - bev, yTop, z1 - bev]], [0, 0.5, 1], wallUv, [sideTone, sideTone, topTone, topTone], true);
    walls.quad([[x0, yBot, z1], [x0, yBot, z0], [x0 + bev, yTop, z0 + bev], [x0 + bev, yTop, z1 - bev]], [-1, 0.5, 0], wallUv, [sideTone, sideTone, topTone, topTone], true);
    walls.quad([[x1, yBot, z0], [x1, yBot, z1], [x1 - bev, yTop, z1 - bev], [x1 - bev, yTop, z0 + bev]], [1, 0.5, 0], wallUv, [sideTone, sideTone, topTone, topTone], true);
  }

  const masonryMaps = trackMaps(masonrySurface(256));
  const kerbMat = track(surfaceMaterial(masonryMaps, { normalScale: 1.05, color: '#9ea2ac', aoMapIntensity: 0.78, roughness: 0.90 }));
  enhanceTerrainMaterial(kerbMat, 'kerb', shaderUniforms);
  const wallMesh = new Mesh(track(walls.build()), kerbMat);
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = true;
  scene.add(wallMesh);

  // ---------- 4. Hero Placement Marks & Glowing Pads (100% locked gameplay visuals) ----------
  const tileKeys = [...map.buildTiles];
  const markGeometry = track(new PlaneGeometry(CELL, CELL));
  markGeometry.rotateX(-Math.PI / 2);
  const markMaterial = track(
    new MeshBasicMaterial({ map: track(cellFrameTexture()), blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }),
  );
  const marks = new InstancedMesh(markGeometry, markMaterial, tileKeys.length);
  const matrix = new Matrix4();
  tileKeys.forEach((key, i) => {
    marks.setMatrixAt(i, matrix.makeTranslation(wx((key % cols) + 0.5), GROUND_HEIGHT + 0.03, wz(Math.floor(key / cols) + 0.5)));
    marks.setColorAt(i, new Color(0, 0, 0));
  });
  marks.instanceColor!.setUsage(DynamicDrawUsage);
  scene.add(marks);
  const markFree = new Color(0.2, 0.5, 0.26);
  const markColor = new Color();

  const padMaterial = track(new MeshBasicMaterial({ map: track(padTintTexture()), transparent: true, depthWrite: false, toneMapped: false }));
  const pads = new InstancedMesh(markGeometry, padMaterial, tileKeys.length);
  const lineMaterial = track(new MeshBasicMaterial({ map: track(padLineTexture()), transparent: true, depthWrite: false, toneMapped: false }));
  const padLines = new InstancedMesh(markGeometry, lineMaterial, tileKeys.length);
  const spillGeometry = track(new PlaneGeometry(CELL * (1 + 2 * PAD_SPILL), CELL * (1 + 2 * PAD_SPILL)));
  spillGeometry.rotateX(-Math.PI / 2);
  const spillSides = new InstancedBufferAttribute(new Float32Array(tileKeys.length * 4), 4);
  const spillCorners = new InstancedBufferAttribute(new Float32Array(tileKeys.length * 4), 4);
  const spillColors = new InstancedBufferAttribute(new Float32Array(tileKeys.length * 3), 3);
  for (const attribute of [spillSides, spillCorners, spillColors]) attribute.setUsage(DynamicDrawUsage);
  spillGeometry.setAttribute('aSides', spillSides);
  spillGeometry.setAttribute('aCorners', spillCorners);
  spillGeometry.setAttribute('aColor', spillColors);
  const spillMaterial = track(
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      vertexShader: /* glsl */ `
        attribute vec4 aSides;
        attribute vec4 aCorners;
        attribute vec3 aColor;
        varying vec2 vLocal;
        varying vec4 vSides;
        varying vec4 vCorners;
        varying vec3 vColor;
        void main() {
          vLocal = position.xz / ${CELL.toFixed(1)};
          vSides = aSides;
          vCorners = aCorners;
          vColor = aColor;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vLocal;
        varying vec4 vSides;
        varying vec4 vCorners;
        varying vec3 vColor;
        void main() {
          vec2 q = abs(vLocal) - 0.5;
          if (max(q.x, q.y) <= 0.0) discard;
          float sx = vLocal.x > 0.0 ? vSides.x : vSides.y;
          float sz = vLocal.y > 0.0 ? vSides.z : vSides.w;
          float open;
          float d;
          if (q.x > 0.0 && q.y > 0.0) {
            float corner = vLocal.x > 0.0 ? (vLocal.y > 0.0 ? vCorners.x : vCorners.y) : (vLocal.y > 0.0 ? vCorners.z : vCorners.w);
            open = sx * sz * corner;
            d = length(q);
          } else if (q.x > 0.0) {
            open = sx;
            d = q.x;
          } else {
            open = sz;
            d = q.y;
          }
          float a = open * 0.55 * exp(-d / 0.045) * (1.0 - smoothstep(${(PAD_SPILL - 0.04).toFixed(3)}, ${PAD_SPILL.toFixed(3)}, d));
          if (a < 0.004) discard;
          gl_FragColor = vec4(vColor, a);
          #include <colorspace_fragment>
        }`,
    }),
  );
  const padSpill = new InstancedMesh(spillGeometry, spillMaterial, tileKeys.length);
  for (const mesh of [pads, padLines, padSpill]) {
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.count = 0;
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
  for (const mesh of [pads, padLines]) {
    mesh.setColorAt(0, markColor);
    mesh.instanceColor!.setUsage(DynamicDrawUsage);
  }
  padSpill.renderOrder = 1;
  pads.renderOrder = 2;
  padLines.renderOrder = 3;

  const padTints = new Map<Color, [Color, Color]>();
  const padTint = (color: Color): [Color, Color] => {
    let tint = padTints.get(color);
    if (!tint) {
      const hsl = { h: 0, s: 0, l: 0 };
      color.getHSL(hsl);
      const isGrey = hsl.s < 0.25;
      const s = isGrey ? hsl.s * 0.5 : Math.min(1, hsl.s * 1.1 + 0.15);
      padTints.set(color, (tint = [new Color().setHSL(hsl.h, s, 0.6), new Color().setHSL(hsl.h, isGrey ? hsl.s * 0.5 : 1, 0.63)]));
    }
    return tint;
  };
  const lineColor = new Color();
  const padWash = new Color();
  const padLight = new Color();
  const padPosition = new Vector3();
  const padScale = new Vector3();
  const noTurn = new Quaternion();
  const kerbInset = KERB.width / CELL;
  const isPad = (occupied: ReadonlyMap<number, PadMark>, c: number, r: number): boolean =>
    c >= 0 && r >= 0 && c < cols && r < rows && occupied.has(r * cols + c);
  const isRoadCell = (c: number, r: number): boolean => c >= 0 && r >= 0 && c < cols && r < rows && map.pathTiles.has(r * cols + c);

  const hoverMaterial = track(markMaterial.clone());
  const hoverMark = new Mesh(markGeometry, hoverMaterial);
  hoverMark.visible = false;
  scene.add(hoverMark);
  const hoverGood = new Color(0.55, 1.0, 0.5);
  const hoverBad = new Color(1.0, 0.22, 0.16);

  // ---------- 5. 5-Tier Sculpted Stratified Floating-Island Cliffs ----------
  const cliffs = new Builder();
  const cliffUv = (p: V3): readonly [number, number] => [(p[0] + p[2]) / REPEAT.cliff, p[1] / REPEAT.cliff];
  /**
   * 5-tier sculpted floating-island basalt strata:
   *   0 -> grass rim
   *   1 -> overhanging turf/rock lip
   *   2 -> bold craggy basalt shoulder
   *   3 -> stepped undercut geological ledge
   *   4 -> deep ribbed basalt flank
   *   5 -> jagged underside spire keel plunging into the Rift abyss
   */
  const cliffPoint = (x: number, z: number, level: number): V3 => {
    const y = groundY(x, z);
    if (level === 0) return [x, y, z];
    const len = Math.hypot(x, z) || 1;
    const inX = -x / len, inZ = -z / len;
    const h1 = hash(Math.round(x * 2), Math.round(z * 2), 91);
    const h2 = hash(Math.round(x * 2), Math.round(z * 2), 92);
    const h3 = hash(Math.round(x * 2), Math.round(z * 2), 93);
    const ridge = (fbm(x / 52, z / 52, 8, 94, 2) - 0.45) * 2.2;
    if (level === 1) {
      const lipOut = 0.22 + 0.35 * h1;
      return [x - inX * lipOut, y - 0.55 - 0.35 * h2, z - inZ * lipOut];
    }
    if (level === 2) {
      const shoulder = 0.45 + 1.15 * (h1 - 0.25) + ridge * 0.45;
      return [x - inX * shoulder, y - 2.6 - 1.6 * h2, z - inZ * shoulder];
    }
    if (level === 3) {
      const undercut = 1.6 + 1.8 * h3 - ridge * 0.4;
      return [x + inX * undercut, y - 6.8 - 2.8 * h1, z + inZ * undercut];
    }
    if (level === 4) {
      const taper = 4.6 + 3.4 * h2;
      return [x + inX * taper, y - 14.5 - 4.8 * h3, z + inZ * taper];
    }
    const keelInset = 9.5 + 7.5 * h1;
    return [x + inX * keelInset, -24.0 - 9.5 * h2, z + inZ * keelInset];
  };
  const cliffShades: readonly V3[] = [
    [0.72, 0.78, 0.64], // mossy turf transition at top lip
    [0.98, 0.94, 0.92], // sunlit upper basalt brow
    [0.76, 0.72, 0.76], // stratified crag face
    [0.44, 0.40, 0.48], // deep shadowed overhang
    [0.20, 0.17, 0.28], // abyssal indigo-lit lower rib
    [0.06, 0.05, 0.12], // vanishing keel tip
  ];

  for (let r = -MARGIN; r < rows + MARGIN; r++) {
    for (let c = -MARGIN; c < cols + MARGIN; c++) {
      if (kind(c, r) === VOID) continue;
      for (const side of SIDES) {
        if (kind(c + side.dc, r + side.dr) !== VOID) continue;
        for (let half = 0; half < 2; half++) {
          const t0 = half / 2, t1 = (half + 1) / 2;
          const ax = side.dc !== 0 ? wx(c + (side.dc > 0 ? 1 : 0)) : wx(c + t0);
          const az = side.dr !== 0 ? wz(r + (side.dr > 0 ? 1 : 0)) : wz(r + t0);
          const bx = side.dc !== 0 ? ax : wx(c + t1);
          const bz = side.dr !== 0 ? az : wz(r + t1);
          for (let level = 0; level < 5; level++) {
            cliffs.quad(
              [cliffPoint(ax, az, level), cliffPoint(bx, bz, level), cliffPoint(bx, bz, level + 1), cliffPoint(ax, az, level + 1)],
              [side.dc, 0.18, side.dr],
              cliffUv,
              [cliffShades[level]!, cliffShades[level]!, cliffShades[level + 1]!, cliffShades[level + 1]!],
              true,
            );
          }
        }
      }
    }
  }
  const cliffMat = track(surfaceMaterial(masonryMaps, { normalScale: 1.55, color: '#9ea2b0', aoMapIntensity: 0.85, roughness: 0.94 }));
  enhanceTerrainMaterial(cliffMat, 'cliff', shaderUniforms);
  const cliffMesh = new Mesh(track(cliffs.build()), cliffMat);
  cliffMesh.receiveShadow = true;
  scene.add(cliffMesh);

  // Seamless async upgrade of all 4 terrain materials to our 1024px CC0 Poly Haven photogrammetry WebP sets!
  const texLoader = new TextureLoader();
  const isDisposed = (): boolean => disposed;
  upgradeMaterialWithBundledPBR(texLoader, grassMat, 'grass', anisotropy, isDisposed, track);
  upgradeMaterialWithBundledPBR(texLoader, roadMat, 'road', anisotropy, isDisposed, track);
  upgradeMaterialWithBundledPBR(texLoader, kerbMat, 'kerb', anisotropy, isDisposed, track);
  upgradeMaterialWithBundledPBR(texLoader, cliffMat, 'cliff', anisotropy, isDisposed, track);

  // ---------- 6. Drifting Floating Satellite Islets in the Rift Abyss ----------
  const islets = createFloatingIslets(scene, halfWidth, halfDepth, cliffMat, grassMat, quality, track);

  // ---------- 7. Atmosphere (Sky Dome, 3 Parallax Cloud Decks, Living Particles) + Precipitation/Godrays/Mist ----------
  const atmosphere = createAtmosphere(scene, { halfWidth, halfDepth, sunDirection: SUN_DIRECTION, quality });
  const precipitation = createPrecipitation(scene, { halfWidth, halfDepth, quality });
  scene.background = new Color('#0c1122');
  const expFog = new FogExp2('#8d96b8', weatherDirector.state.fogDensity);
  scene.fog = expFog;

  // ---------- 8. Living 3D Wind-Swaying Foliage (Grass Tufts + Wildflowers) ----------
  const foliage = createFoliage(scene, {
    map,
    margin: MARGIN,
    quality,
    kind,
    groundY,
    wx,
    wz,
    GROUND,
    BUILD,
    PATH,
  });

  // ---------- 9. AAA CC0 3D Scenery (Pines, Oaks, Boulders, Ferns, Ruins, Lanterns, Fences, Camp Props) ----------
  const scenery = createScenery(scene, {
    map,
    margin: MARGIN,
    quality,
    anisotropy,
    kind,
    groundY,
    wx,
    wz,
    VOID,
    GROUND,
    BUILD,
    PATH,
  });
  // Feed real road/building lantern coordinates directly into the cobblestone wet-puddle reflection shader!
  const lCount = Math.min(MAX_REFLECT_LANTERNS, scenery.lanternPositions.length);
  for (let i = 0; i < lCount; i++) lanternArray[i]!.copy(scenery.lanternPositions[i]!);
  shaderUniforms.uLanternCount.value = lCount;

  // ---------- 10. Weather-Reactive Golden-Hour / Storm / Lightning Lighting ----------
  const sky = new HemisphereLight('#98beff', '#524b3a', 1.16);
  scene.add(sky);

  const sun = new DirectionalLight('#ffdfa8', 3.25);
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW_MAP, SHADOW_MAP);
  sun.shadow.bias = -0.00045;
  sun.shadow.normalBias = 0.032;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 230;
  scene.add(sun, sun.target);

  // Subtle non-shadow-casting cool horizon rim fill from the opposite abyssal sky for crisp cliff/foliage depth
  const rimFill = new DirectionalLight('#78a8ff', 0.38);
  rimFill.position.set(55, 28, -60);
  scene.add(rimFill);

  // Thunderstorm sheet-lightning flash light (intensity 0 outside lightning strikes!)
  const lightningLight = new DirectionalLight('#bcd8ff', 0);
  lightningLight.position.set(45, 72, -52);
  scene.add(lightningLight);

  // Dynamic shadow-map basis vectors recomputed from live sunDir so moving sun shadows stay texel-snapped!
  const worldUp = new Vector3(0, 1, 0);
  const lightRight = new Vector3();
  const lightUp = new Vector3();
  const focus = new Vector3();
  let shadowHalf = 0;

  function followShadows(view: WorldView, sunDir: Vector3): void {
    lightRight.crossVectors(worldUp, sunDir).normalize();
    lightUp.crossVectors(sunDir, lightRight).normalize();

    const tanHalfFov = 0.3443;
    const needed = Math.max(tanHalfFov * view.distance * view.aspect * 1.25 + 6, tanHalfFov * view.distance * 1.9 + 7);
    const half = Math.ceil(needed / 4) * 4;
    if (half !== shadowHalf) {
      shadowHalf = half;
      const cam = sun.shadow.camera;
      cam.left = -half;
      cam.right = half;
      cam.top = half;
      cam.bottom = -half;
      cam.updateProjectionMatrix();
    }
    const texel = (2 * shadowHalf) / SHADOW_MAP;
    focus.set(view.x, 0, view.z);
    const a = Math.round(focus.dot(lightRight) / texel) * texel;
    const b = Math.round(focus.dot(lightUp) / texel) * texel;
    const c = focus.dot(sunDir);
    focus.set(0, 0, 0).addScaledVector(lightRight, a).addScaledVector(lightUp, b).addScaledVector(sunDir, c);
    sun.target.position.copy(focus);
    sun.position.copy(focus).addScaledVector(sunDir, 110);
    sun.target.updateMatrixWorld();
  }

  let prevClock = 0;

  return {
    get weather() {
      return weatherDirector.state;
    },
    setWeather(mode) {
      weatherDirector.setMode(mode);
    },
    cycleWeather() {
      return weatherDirector.cycleMode();
    },

    update(clock, view, placing, occupied, hover, dtArg) {
      const dt = dtArg ?? Math.max(0, clock - prevClock);
      prevClock = clock;
      const animClock = reducedMotion ? 0 : clock;
      const w = weatherDirector.update(clock, dt);

      // Push live weather & reflection uniforms into every terrain shader
      shaderUniforms.uEnvTime.value = animClock;
      shaderUniforms.uSunDir.value.copy(w.sunDir);
      shaderUniforms.uSunColor.value.copy(w.sunColor);
      shaderUniforms.uZenith.value.copy(w.zenithColor);
      shaderUniforms.uHorizon.value.copy(w.horizonColor);
      shaderUniforms.uCloudCover.value = w.cloudCover;
      shaderUniforms.uWetness.value = w.wetness;
      shaderUniforms.uPuddles.value = w.puddles;
      shaderUniforms.uRain.value = w.rain;
      shaderUniforms.uLightning.value = w.lightning;
      shaderUniforms.uLanternBoost.value = w.lanternBoost;

      // Sync real atmospheric exponential fog & live lighting rig
      expFog.color.copy(w.fogColor);
      expFog.density = w.fogDensity;
      sky.color.copy(w.skyColor);
      sky.groundColor.copy(w.groundBounce);
      sky.intensity = w.hemiIntensity + w.lightning * 0.9;
      sun.color.copy(w.sunColor);
      sun.intensity = w.sunIntensity;
      rimFill.color.copy(w.rimColor);
      rimFill.intensity = w.rimIntensity + w.lightning * 1.4;
      lightningLight.intensity = w.lightning * 7.2;
      if (w.lightning > 0.01) {
        lightningLight.position.copy(w.lightningDir).multiplyScalar(95);
      }

      atmosphere.update(clock, w);
      precipitation.update(clock, dt, view.x, view.z, w);
      islets.update(animClock);
      foliage.update(clock, occupied, w.wind, dt);
      scenery.update(clock, w.wind, w.lanternBoost, w.mist, dt);
      followShadows(view, w.sunDir);

      for (let i = 0; i < tileKeys.length; i++) {
        const key = tileKeys[i]!;
        if (placing && !occupied.has(key)) markColor.copy(markFree).multiplyScalar(0.8 + 0.2 * Math.sin(clock * 3));
        else markColor.setScalar(0);
        marks.setColorAt(i, markColor);
      }
      marks.instanceColor!.needsUpdate = true;

      let padCount = 0;
      for (const [key, pad] of occupied) {
        const [baseTint, baseLight] = padTint(pad.color);
        const tint = padWash.copy(baseTint).multiplyScalar(pad.bright);
        const light = padLight.copy(baseLight).multiplyScalar(pad.bright);
        const c = key % cols;
        const r = Math.floor(key / cols);
        const roadE = isRoadCell(c + 1, r), roadW = isRoadCell(c - 1, r), roadS = isRoadCell(c, r + 1), roadN = isRoadCell(c, r - 1);
        const e = roadE ? kerbInset : 0, w = roadW ? kerbInset : 0, s = roadS ? kerbInset : 0, n = roadN ? kerbInset : 0;
        padPosition.set(wx(c + 0.5 + (w - e) / 2), GROUND_HEIGHT + 0.02, wz(r + 0.5 + (n - s) / 2));
        padScale.set(1 - e - w, 1, 1 - s - n);
        pads.setMatrixAt(padCount, matrix.compose(padPosition, noTurn, padScale));
        pads.setColorAt(padCount, tint);
        padPosition.y = GROUND_HEIGHT + 0.025;
        padLines.setMatrixAt(padCount, matrix.compose(padPosition, noTurn, padScale));
        padLines.setColorAt(padCount, lineColor.copy(light).multiplyScalar(0.97 + 0.03 * Math.sin(clock * 2.1 + key)));
        padSpill.setMatrixAt(padCount, matrix.makeTranslation(wx(c + 0.5), GROUND_HEIGHT + 0.02, wz(r + 0.5)));
        const openE = !roadE && !isPad(occupied, c + 1, r) ? 1 : 0;
        const openW = !roadW && !isPad(occupied, c - 1, r) ? 1 : 0;
        const openS = !roadS && !isPad(occupied, c, r + 1) ? 1 : 0;
        const openN = !roadN && !isPad(occupied, c, r - 1) ? 1 : 0;
        spillSides.setXYZW(padCount, openE, openW, openS, openN);
        spillCorners.setXYZW(
          padCount,
          isPad(occupied, c + 1, r + 1) ? 0 : 1,
          isPad(occupied, c + 1, r - 1) ? 0 : 1,
          isPad(occupied, c - 1, r + 1) ? 0 : 1,
          isPad(occupied, c - 1, r - 1) ? 0 : 1,
        );
        spillColors.setXYZ(padCount, light.r, light.g, light.b);
        padCount++;
      }
      for (const mesh of [pads, padLines, padSpill]) {
        mesh.count = padCount;
        mesh.instanceMatrix.needsUpdate = true;
      }
      for (const mesh of [pads, padLines]) mesh.instanceColor!.needsUpdate = true;
      for (const attribute of [spillSides, spillCorners, spillColors]) attribute.needsUpdate = true;

      hoverMark.visible = placing && hover !== null;
      if (hover && hoverMark.visible) {
        const key = hover.row * cols + hover.col;
        const y = map.pathTiles.has(key) ? 0.04 : GROUND_HEIGHT + 0.05;
        hoverMark.position.set(wx(hover.col + 0.5), y, wz(hover.row + 0.5));
        hoverMaterial.color.copy(map.buildTiles.has(key) && !occupied.has(key) ? hoverGood : hoverBad);
      }
    },

    dispose() {
      disposed = true;
      atmosphere.dispose();
      precipitation.dispose();
      foliage.dispose();
      scenery.dispose();
      scene.remove(grassMesh, roadMesh, wallMesh, marks, pads, padLines, padSpill, hoverMark, cliffMesh, islets.group, sky, sun, sun.target, rimFill, lightningLight);
      sun.shadow.map?.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}
