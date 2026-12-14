import { Color, Vector3 } from 'three';

export type WeatherMode = 'auto' | 'golden' | 'fog' | 'rain' | 'storm' | 'sunset';
export type WeatherPhase = Exclude<WeatherMode, 'auto'>;

export interface WeatherSnapshot {
  readonly mode: WeatherMode;
  readonly activePhase: WeatherPhase;
  readonly label: string;
  /** Normalized direction from ground toward the sun (live moving arc). */
  readonly sunDir: Vector3;
  readonly sunColor: Color;
  readonly sunIntensity: number;
  readonly skyColor: Color;
  readonly groundBounce: Color;
  readonly hemiIntensity: number;
  readonly rimColor: Color;
  readonly rimIntensity: number;
  readonly fogColor: Color;
  /** FogExp2 density calibrated for Riftward camera distance (~26..55 units). */
  readonly fogDensity: number;
  readonly zenithColor: Color;
  readonly horizonColor: Color;
  readonly cloudCover: number;
  /** 0..1 surface wetness (darkens porous stone/wood & lowers roughness). */
  readonly wetness: number;
  /** 0..1 reflective puddle fill on cobblestones & plazas. */
  readonly puddles: number;
  /** 0..1 rain precipitation intensity (streaks + splashes + puddle ripples). */
  readonly rain: number;
  /** 0..1 thunderstorm lightning activity. */
  readonly storminess: number;
  /** 0..1 live multi-pulse lightning flash intensity (0 outside flashes). */
  readonly lightning: number;
  /** Normalized sky direction of the current lightning flash. */
  readonly lightningDir: Vector3;
  /** 0..1 low-lying volumetric woodland/meadow ground mist density. */
  readonly mist: number;
  /** 0..1 volumetric diagonal sun godray beam intensity. */
  readonly godrays: number;
  /** 0.6..2.8 wind multiplier driving grass tufts, wildflowers, ferns, and tree canopies. */
  readonly wind: number;
  /** 0.6..2.4 warm lantern glow & dynamic PointLight intensity boost. */
  readonly lanternBoost: number;
  /** Post-processing bloom strength multiplier. */
  readonly bloomStrength: number;
  /** Post-processing warm/cool shaderpack grade tint (-1 cool storm .. +1 blazing sunset). */
  readonly gradeWarmth: number;
  /** Renderer toneMappingExposure subtle weather adaptation. */
  readonly exposure: number;
}

interface Preset {
  label: string;
  sunAzimuth: number; // radians around Y (front-left of camera so faces stay lit)
  sunElevation: number; // radians above horizon
  sunColor: string;
  sunIntensity: number;
  skyColor: string;
  groundBounce: string;
  hemiIntensity: number;
  rimColor: string;
  rimIntensity: number;
  fogColor: string;
  fogDensity: number;
  zenithColor: string;
  horizonColor: string;
  cloudCover: number;
  wetness: number;
  puddles: number;
  rain: number;
  storminess: number;
  mist: number;
  godrays: number;
  wind: number;
  lanternBoost: number;
  bloomStrength: number;
  gradeWarmth: number;
  exposure: number;
}

const PRESETS: Record<WeatherPhase, Preset> = {
  golden: {
    label: 'Golden Sunbreak',
    sunAzimuth: -0.76,
    sunElevation: 0.64,
    sunColor: '#ffe4b8',
    sunIntensity: 3.15,
    skyColor: '#9fc2ff',
    groundBounce: '#524b3c',
    hemiIntensity: 1.15,
    rimColor: '#7eaaff',
    rimIntensity: 0.34,
    fogColor: '#8d98b6',
    fogDensity: 0.0028,
    zenithColor: '#162c5e',
    horizonColor: '#d4a278',
    cloudCover: 0.28,
    wetness: 0.24,
    puddles: 0.28,
    rain: 0.0,
    storminess: 0.0,
    mist: 0.26,
    godrays: 0.72,
    wind: 0.85,
    lanternBoost: 0.90,
    bloomStrength: 0.19,
    gradeWarmth: 0.34,
    exposure: 1.05,
  },
  fog: {
    label: 'Highland Mist',
    sunAzimuth: -0.62,
    sunElevation: 0.54,
    sunColor: '#e8e2d2',
    sunIntensity: 2.55,
    skyColor: '#b4c6dc',
    groundBounce: '#4c524b',
    hemiIntensity: 1.26,
    rimColor: '#98b4d2',
    rimIntensity: 0.42,
    fogColor: '#8998ac',
    fogDensity: 0.0082,
    zenithColor: '#2d3f58',
    horizonColor: '#aab6c6',
    cloudCover: 0.56,
    wetness: 0.42,
    puddles: 0.38,
    rain: 0.0,
    storminess: 0.0,
    mist: 0.88,
    godrays: 0.52,
    wind: 0.68,
    lanternBoost: 1.35,
    bloomStrength: 0.22,
    gradeWarmth: -0.08,
    exposure: 1.03,
  },
  rain: {
    label: 'Highland Rain',
    sunAzimuth: -0.50,
    sunElevation: 0.72,
    sunColor: '#c2d4ec',
    sunIntensity: 2.05,
    skyColor: '#7e98bc',
    groundBounce: '#37404a',
    hemiIntensity: 1.22,
    rimColor: '#82a6d8',
    rimIntensity: 0.46,
    fogColor: '#4c5d78',
    fogDensity: 0.0062,
    zenithColor: '#172236',
    horizonColor: '#5c6d86',
    cloudCover: 0.80,
    wetness: 0.82,
    puddles: 0.80,
    rain: 0.58,
    storminess: 0.08,
    mist: 0.48,
    godrays: 0.08,
    wind: 1.35,
    lanternBoost: 1.48,
    bloomStrength: 0.22,
    gradeWarmth: -0.40,
    exposure: 1.03,
  },
  storm: {
    label: 'Thunderstorm',
    sunAzimuth: -0.44,
    sunElevation: 0.78,
    sunColor: '#9db4d8',
    sunIntensity: 1.60,
    skyColor: '#5e76a2',
    groundBounce: '#2c3142',
    hemiIntensity: 1.14,
    rimColor: '#8098f0',
    rimIntensity: 0.52,
    fogColor: '#313c58',
    fogDensity: 0.0076,
    zenithColor: '#0e1428',
    horizonColor: '#3c4666',
    cloudCover: 0.94,
    wetness: 0.95,
    puddles: 0.92,
    rain: 0.85,
    storminess: 0.92,
    mist: 0.62,
    godrays: 0.0,
    wind: 1.78,
    lanternBoost: 1.65,
    bloomStrength: 0.24,
    gradeWarmth: -0.62,
    exposure: 1.04,
  },
  sunset: {
    label: 'Amber Sunset',
    sunAzimuth: -1.04,
    sunElevation: 0.38,
    sunColor: '#ffa25c',
    sunIntensity: 3.05,
    skyColor: '#9088d4',
    groundBounce: '#503932',
    hemiIntensity: 1.10,
    rimColor: '#9a7cf0',
    rimIntensity: 0.42,
    fogColor: '#7c586a',
    fogDensity: 0.0046,
    zenithColor: '#1a163d',
    horizonColor: '#dc7c4e',
    cloudCover: 0.40,
    wetness: 0.46,
    puddles: 0.50,
    rain: 0.0,
    storminess: 0.0,
    mist: 0.40,
    godrays: 0.80,
    wind: 0.95,
    lanternBoost: 1.55,
    bloomStrength: 0.25,
    gradeWarmth: 0.74,
    exposure: 1.04,
  },
};

const CYCLE_ORDER: readonly WeatherPhase[] = ['golden', 'rain', 'storm', 'fog', 'sunset'];
const MODE_ORDER: readonly WeatherMode[] = ['auto', 'golden', 'rain', 'storm', 'fog', 'sunset'];
/** Seconds spent per weather phase during automatic living weather cycle. */
const PHASE_DURATION = 26;
/** Crossfade seconds between consecutive phases. */
const BLEND_DURATION = 7;

export interface WeatherDirector {
  readonly state: WeatherSnapshot;
  update(clock: number, dt: number): WeatherSnapshot;
  setMode(mode: WeatherMode): void;
  cycleMode(): WeatherMode;
}

function parseUrlWeather(): WeatherMode {
  if (typeof window === 'undefined') return 'auto';
  const raw = new URLSearchParams(window.location.search).get('weather')?.toLowerCase();
  if (!raw) return 'auto';
  if (raw === 'sun' || raw === 'clear' || raw === 'golden') return 'golden';
  if (raw === 'fog' || raw === 'mist') return 'fog';
  if (raw === 'rain') return 'rain';
  if (raw === 'storm' || raw === 'thunder') return 'storm';
  if (raw === 'sunset' || raw === 'dusk') return 'sunset';
  return 'auto';
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smooth(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/**
 * Dynamic Minecraft-shaderpack-inspired weather, sun-arc, and lightning director.
 * Smoothly blends sun direction, color temperature, fog density, puddle wetness,
 * wind gusts, volumetric godrays, lantern glow, and multi-pulse lightning strikes.
 */
export function createWeatherDirector(): WeatherDirector {
  let mode: WeatherMode = parseUrlWeather();
  let activePhase: WeatherPhase = mode === 'auto' ? 'golden' : mode;

  // Pre-parsed colors per preset (zero GC per frame)
  const parsed = new Map<
    WeatherPhase,
    {
      p: Preset;
      sun: Color;
      sky: Color;
      ground: Color;
      rim: Color;
      fog: Color;
      zenith: Color;
      horizon: Color;
    }
  >();
  for (const k of CYCLE_ORDER) {
    const p = PRESETS[k];
    parsed.set(k, {
      p,
      sun: new Color(p.sunColor),
      sky: new Color(p.skyColor),
      ground: new Color(p.groundBounce),
      rim: new Color(p.rimColor),
      fog: new Color(p.fogColor),
      zenith: new Color(p.zenithColor),
      horizon: new Color(p.horizonColor),
    });
  }

  // Mutable live interpolated state
  const init = parsed.get(activePhase)!;
  let curAz = init.p.sunAzimuth;
  let curEl = init.p.sunElevation;
  const targetSunDir = new Vector3();

  // Multi-pulse thunderstorm lightning state
  let nextBoltIn = 4.5;
  let boltAge = 99;
  let boltSeed = 7717;
  const rand = (): number => {
    boltSeed = (boltSeed * 1664525 + 1013904223) >>> 0;
    return boltSeed / 4294967296;
  };

  const state = {
    mode,
    activePhase,
    label: mode === 'auto' ? `Auto · ${init.p.label}` : init.p.label,
    sunDir: new Vector3(-0.5, 1, 0.55).normalize(),
    sunColor: init.sun.clone(),
    sunIntensity: init.p.sunIntensity,
    skyColor: init.sky.clone(),
    groundBounce: init.ground.clone(),
    hemiIntensity: init.p.hemiIntensity,
    rimColor: init.rim.clone(),
    rimIntensity: init.p.rimIntensity,
    fogColor: init.fog.clone(),
    fogDensity: init.p.fogDensity,
    zenithColor: init.zenith.clone(),
    horizonColor: init.horizon.clone(),
    cloudCover: init.p.cloudCover,
    wetness: init.p.wetness,
    puddles: init.p.puddles,
    rain: init.p.rain,
    storminess: init.p.storminess,
    lightning: 0,
    lightningDir: new Vector3(0.45, 0.72, -0.52).normalize(),
    mist: init.p.mist,
    godrays: init.p.godrays,
    wind: init.p.wind,
    lanternBoost: init.p.lanternBoost,
    bloomStrength: init.p.bloomStrength,
    gradeWarmth: init.p.gradeWarmth,
    exposure: init.p.exposure,
  };

  // Reusable scratch colors for auto-blending
  const tSun = new Color();
  const tSky = new Color();
  const tGround = new Color();
  const tRim = new Color();
  const tFog = new Color();
  const tZenith = new Color();
  const tHorizon = new Color();

  return {
    state,

    setMode(next) {
      mode = next;
      state.mode = next;
      if (next !== 'auto') {
        activePhase = next;
        state.activePhase = next;
        state.label = PRESETS[next].label;
        if (next === 'storm') nextBoltIn = 1.2; // show lightning almost immediately when player switches to Storm!
      }
    },

    cycleMode() {
      const idx = MODE_ORDER.indexOf(mode);
      const next = MODE_ORDER[(idx + 1) % MODE_ORDER.length]!;
      this.setMode(next);
      return next;
    },

    update(clock, dt) {
      const safeDt = Math.min(Math.max(dt, 0), 0.25);

      let aKey: WeatherPhase;
      let bKey: WeatherPhase;
      let mixT = 0;

      if (mode === 'auto') {
        const totalCycle = PHASE_DURATION * CYCLE_ORDER.length;
        const tCycle = ((clock % totalCycle) + totalCycle) % totalCycle;
        const pIdx = Math.floor(tCycle / PHASE_DURATION) % CYCLE_ORDER.length;
        const inPhase = tCycle - pIdx * PHASE_DURATION;
        aKey = CYCLE_ORDER[pIdx]!;
        bKey = CYCLE_ORDER[(pIdx + 1) % CYCLE_ORDER.length]!;
        if (inPhase > PHASE_DURATION - BLEND_DURATION) {
          mixT = smooth((inPhase - (PHASE_DURATION - BLEND_DURATION)) / BLEND_DURATION);
        }
        activePhase = mixT > 0.5 ? bKey : aKey;
        state.activePhase = activePhase;
        state.label = `Auto · ${PRESETS[activePhase].label}`;
      } else {
        aKey = mode;
        bKey = mode;
        mixT = 0;
        activePhase = mode;
        state.activePhase = activePhase;
        state.label = PRESETS[mode].label;
      }

      const A = parsed.get(aKey)!;
      const B = parsed.get(bKey)!;

      // Target values for current clock / mode
      const tgtAz = lerpNum(A.p.sunAzimuth, B.p.sunAzimuth, mixT) + Math.sin(clock * 0.04) * 0.06;
      const tgtEl = lerpNum(A.p.sunElevation, B.p.sunElevation, mixT);
      tSun.copy(A.sun).lerp(B.sun, mixT);
      tSky.copy(A.sky).lerp(B.sky, mixT);
      tGround.copy(A.ground).lerp(B.ground, mixT);
      tRim.copy(A.rim).lerp(B.rim, mixT);
      tFog.copy(A.fog).lerp(B.fog, mixT);
      tZenith.copy(A.zenith).lerp(B.zenith, mixT);
      tHorizon.copy(A.horizon).lerp(B.horizon, mixT);

      // Exponential smoothing so manual switches with `V` crossfade cinematically over ~1.4s!
      const alpha = safeDt <= 0 ? 1 : 1 - Math.exp(-safeDt * 2.2);
      // Wetness rises briskly when raining and dries slowly after rain stops (true realism!)
      const tgtWet = lerpNum(A.p.wetness, B.p.wetness, mixT);
      const wetAlpha = safeDt <= 0 ? 1 : 1 - Math.exp(-safeDt * (tgtWet > state.wetness ? 1.8 : 0.7));

      curAz = lerpNum(curAz, tgtAz, alpha);
      curEl = lerpNum(curEl, tgtEl, alpha);
      const cosEl = Math.cos(curEl);
      targetSunDir.set(Math.sin(curAz) * cosEl, Math.sin(curEl), Math.cos(curAz) * cosEl).normalize();
      state.sunDir.copy(targetSunDir);

      state.sunColor.lerp(tSun, alpha);
      state.skyColor.lerp(tSky, alpha);
      state.groundBounce.lerp(tGround, alpha);
      state.rimColor.lerp(tRim, alpha);
      state.fogColor.lerp(tFog, alpha);
      state.zenithColor.lerp(tZenith, alpha);
      state.horizonColor.lerp(tHorizon, alpha);

      state.sunIntensity = lerpNum(state.sunIntensity, lerpNum(A.p.sunIntensity, B.p.sunIntensity, mixT), alpha);
      state.hemiIntensity = lerpNum(state.hemiIntensity, lerpNum(A.p.hemiIntensity, B.p.hemiIntensity, mixT), alpha);
      state.rimIntensity = lerpNum(state.rimIntensity, lerpNum(A.p.rimIntensity, B.p.rimIntensity, mixT), alpha);
      state.fogDensity = lerpNum(state.fogDensity, lerpNum(A.p.fogDensity, B.p.fogDensity, mixT), alpha);
      state.cloudCover = lerpNum(state.cloudCover, lerpNum(A.p.cloudCover, B.p.cloudCover, mixT), alpha);
      state.wetness = lerpNum(state.wetness, tgtWet, wetAlpha);
      state.puddles = lerpNum(state.puddles, lerpNum(A.p.puddles, B.p.puddles, mixT), wetAlpha);
      state.rain = lerpNum(state.rain, lerpNum(A.p.rain, B.p.rain, mixT), alpha);
      state.storminess = lerpNum(state.storminess, lerpNum(A.p.storminess, B.p.storminess, mixT), alpha);
      state.mist = lerpNum(state.mist, lerpNum(A.p.mist, B.p.mist, mixT), alpha);
      state.godrays = lerpNum(state.godrays, lerpNum(A.p.godrays, B.p.godrays, mixT), alpha);
      state.wind = lerpNum(state.wind, lerpNum(A.p.wind, B.p.wind, mixT), alpha);
      state.lanternBoost = lerpNum(state.lanternBoost, lerpNum(A.p.lanternBoost, B.p.lanternBoost, mixT), alpha);
      state.bloomStrength = lerpNum(state.bloomStrength, lerpNum(A.p.bloomStrength, B.p.bloomStrength, mixT), alpha);
      state.gradeWarmth = lerpNum(state.gradeWarmth, lerpNum(A.p.gradeWarmth, B.p.gradeWarmth, mixT), alpha);
      state.exposure = lerpNum(state.exposure, lerpNum(A.p.exposure, B.p.exposure, mixT), alpha);

      // Multi-pulse realistic sheet lightning during thunderstorms
      if (state.storminess > 0.35) {
        nextBoltIn -= safeDt;
        boltAge += safeDt;
        if (nextBoltIn <= 0) {
          boltAge = 0;
          nextBoltIn = 4.2 + rand() * 7.5;
          const bAng = -Math.PI * 0.75 + rand() * Math.PI * 1.5;
          state.lightningDir.set(Math.sin(bAng) * 0.7, 0.72, -Math.cos(bAng) * 0.7).normalize();
        }
        // Double-flash realistic thunderstorm envelope (sharp primary strike + quick secondary re-strike)
        const p1 = boltAge < 0.16 ? Math.exp(-boltAge * 16) : 0;
        const p2 = boltAge > 0.14 && boltAge < 0.45 ? Math.exp(-(boltAge - 0.14) * 11) * 0.85 : 0;
        state.lightning = Math.min(1, (p1 + p2) * state.storminess);
      } else {
        boltAge = 99;
        state.lightning = lerpNum(state.lightning, 0, Math.min(1, safeDt * 12));
      }

      return state;
    },
  };
}
