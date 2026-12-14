import {
  type Camera,
  Color,
  HalfFloatType,
  type Scene,
  Vector2,
  Vector3,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { WeatherSnapshot } from './weather';

export interface PostFx {
  resize(width: number, height: number, pixelRatio: number): void;
  render(weather: WeatherSnapshot, clock: number): void;
  dispose(): void;
}

/**
 * Minecraft-shaderpack-style cinematic post-processing pipeline:
 *  1. MSAA Half-Float HDR RenderPass (crisp anti-aliased linear HDR)
 *  2. Calibrated HDR UnrealBloomPass (soft glowing lanterns, puddle glints, Rift, lightning)
 *  3. Atmospheric Shaderpack Pass: screen-space golden sun-glare / crepuscular wash,
 *     cool-vs-warm split-tone filmic contrast, subtle storm lens mist & soft cinema vignette
 *  4. OutputPass (exact ACESFilmicToneMapping + sRGB encoding applied once)
 *
 * On `low` (software renderers), falls back cleanly to direct `renderer.render()`.
 */
export function createPostFx(
  renderer: WebGLRenderer,
  scene: Scene,
  camera: Camera,
  quality: 'high' | 'low',
): PostFx {
  if (quality === 'low') {
    return {
      resize() {},
      render(weather) {
        renderer.toneMappingExposure = weather.exposure;
        renderer.render(scene, camera);
      },
      dispose() {},
    };
  }

  const initSize = renderer.getSize(new Vector2());
  const w = Math.max(2, initSize.x);
  const h = Math.max(2, initSize.y);

  // Check HalfFloat render-target support (avoid samples:4 with HalfFloatType + UnrealBloomPass,
  // which causes black FBOs in Firefox WebGL2 when UnrealBloomPass re-binds readBuffer!).
  const gl = renderer.getContext();
  const hasFloatRT =
    renderer.capabilities.isWebGL2 &&
    Boolean(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  if (!hasFloatRT) {
    return {
      resize() {},
      render(weather) {
        renderer.toneMappingExposure = weather.exposure;
        renderer.render(scene, camera);
      },
      dispose() {},
    };
  }

  const target = new WebGLRenderTarget(w, h, { type: HalfFloatType });
  const composer = new EffectComposer(renderer, target);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(w, h);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  // Subtle cinematic HDR Bloom: threshold 1.08 keeps heroes, rain, grass & UI razor-sharp
  // while warm lantern flames, specular sun glints, Rift plasma & spells get soft realistic halos!
  const bloomPass = new UnrealBloomPass(new Vector2(w, h), 0.20, 0.42, 1.08);
  composer.addPass(bloomPass);

  // Custom shaderpack atmospheric scatter, split-tone filmic grade & subtle lens rain/vignette
  const atmospherePass = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      uTime: { value: 0 },
      uSunScreen: { value: new Vector2(0.15, 0.85) },
      uSunColor: { value: new Color('#ffdfa8') },
      uGodrays: { value: 0.85 },
      uWarmth: { value: 0.4 },
      uRain: { value: 0.0 },
      uMist: { value: 0.3 },
      uLightning: { value: 0.0 },
      uAspect: { value: w / h },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform float uTime;
      uniform vec2 uSunScreen;
      uniform vec3 uSunColor;
      uniform float uGodrays;
      uniform float uWarmth;
      uniform float uRain;
      uniform float uMist;
      uniform float uLightning;
      uniform float uAspect;
      varying vec2 vUv;

      void main() {
        vec4 tex = texture2D(tDiffuse, vUv);
        vec3 col = tex.rgb;
        if (!(col.r >= 0.0)) col.r = 0.0;
        if (!(col.g >= 0.0)) col.g = 0.0;
        if (!(col.b >= 0.0)) col.b = 0.0;

        // 1. Directional Sun Atmospheric Mie Scatter / Crepuscular Wash (top-left golden sun bleed)
        vec2 aspectUv = vec2((vUv.x - uSunScreen.x) * uAspect, vUv.y - uSunScreen.y);
        float sunDist = length(aspectUv);
        float ang = atan(aspectUv.y, aspectUv.x + 1e-5);
        // Soft animated crepuscular light shafts fanning gently from the sun corner
        float rayPattern = 0.55 + 0.45 * sin(ang * 9.0 + uTime * 0.22) * cos(ang * 5.0 - uTime * 0.14);
        float sunWash = exp(-sunDist * 1.65) * (0.042 + 0.030 * rayPattern) * uGodrays;
        col += uSunColor * sunWash;

        // 2. Subtle screen-edge storm mist & electric lightning atmosphere flash
        float edge = smoothstep(0.36, 0.98, length((vUv - 0.5) * vec2(1.15, 1.0)));
        col = mix(col, col + vec3(0.05, 0.07, 0.10) * (0.18 + 0.20 * uRain), edge * (uMist * 0.24 + uRain * 0.18));
        col += vec3(0.35, 0.48, 0.78) * uLightning * 0.11;

        // 3. Shaderpack Filmic Split-Tone Grading (warm golden highlights, rich cool atmospheric shadows!)
        float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
        vec3 shadowTint = mix(vec3(0.92, 0.96, 1.06), vec3(0.98, 0.95, 1.04), uWarmth * 0.5 + 0.5);
        vec3 highTint = mix(vec3(0.95, 0.99, 1.06), vec3(1.07, 1.00, 0.91), uWarmth * 0.5 + 0.5);
        col *= mix(shadowTint, highTint, smoothstep(0.08, 0.72, lum));

        // Gentle vibrancy lift in warm sun, moody desaturated slate in storms
        float sat = mix(0.92, 1.10, uWarmth * 0.5 + 0.5) - uRain * 0.06;
        vec3 gray = vec3(dot(col, vec3(0.2126, 0.7152, 0.0722)));
        col = mix(gray, col, sat);

        // 4. Ultra-subtle cinematic edge vignette (frames the floating island without darkening HUD edges)
        float vig = 1.0 - edge * (0.14 + 0.08 * uRain);
        col *= vig;

        gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(16.0)), tex.a);
      }`,
  });
  composer.addPass(atmospherePass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  const sunProj = new Vector3();

  return {
    resize(width, height, pixelRatio) {
      const rw = Math.max(2, width);
      const rh = Math.max(2, height);
      composer.setPixelRatio(pixelRatio);
      composer.setSize(rw, rh);
      bloomPass.resolution.set(rw, rh);
      atmospherePass.uniforms.uAspect!.value = rw / rh;
    },

    render(weather, clock) {
      renderer.toneMappingExposure = weather.exposure + weather.lightning * 0.08;
      bloomPass.strength = weather.bloomStrength + weather.lightning * 0.12;

      // Project live 3D sun direction to screen UV so crepuscular sun wash tracks the sun!
      sunProj.copy(weather.sunDir).multiplyScalar(120).project(camera);
      const px = Number.isFinite(sunProj.x) ? sunProj.x : -0.6;
      const py = Number.isFinite(sunProj.y) ? sunProj.y : 0.7;
      const sx = Math.max(-0.35, Math.min(1.35, px * 0.5 + 0.5));
      const sy = Math.max(0.35, Math.min(1.35, py * 0.5 + 0.5));
      (atmospherePass.uniforms.uSunScreen!.value as Vector2).set(sx, sy);
      (atmospherePass.uniforms.uSunColor!.value as Color).copy(weather.sunColor);
      atmospherePass.uniforms.uTime!.value = clock;
      atmospherePass.uniforms.uGodrays!.value = weather.godrays;
      atmospherePass.uniforms.uWarmth!.value = weather.gradeWarmth;
      atmospherePass.uniforms.uRain!.value = weather.rain;
      atmospherePass.uniforms.uMist!.value = weather.mist;
      atmospherePass.uniforms.uLightning!.value = weather.lightning;

      composer.render();
    },

    dispose() {
      bloomPass.dispose();
      atmospherePass.dispose();
      outputPass.dispose();
      target.dispose();
      composer.dispose();
    },
  };
}
