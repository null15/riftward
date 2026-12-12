import { useEffect, useRef } from 'react';

export interface AnimatedKeyArtProps {
  /** The key art, 2560 by 1440 (`src/ui/hud/art/key.webp`). */
  artSrc: string;
  /** The rig texture from `tools/art/keyrig.py` (`tex/key-rig.png`): wind, aura, depth and flow zone per channel. */
  rigSrc: string;
  /** The packed eye-blink texture from `tools/art/keyrig.py` (`tex/key-blink.png`). */
  blinkSrc: string;
  className?: string;
  /** Freezes the motion and stops drawing (the camp or Settings covers the title). */
  paused?: boolean;
}

/** The backing store never needs more pixels across than the art has, with a little room for the zoom. */
const MAX_BACKING_WIDTH = 2816;

const EYE_RECT = new Float32Array([1655 / 2560, 272 / 1440, (1875 - 1655) / 2560, (352 - 272) / 1440]);
const ART_ASPECT = 16 / 9;
const ANCHOR_X = 0.72;
const ANCHOR_Y = 0.28;
/** The shader's zoom (in `coverUV`), which leaves a margin for the parallax and the wind at the edges. */
const ZOOM = 1.022;

const VS = `#version 300 es
const vec2 POS[3] = vec2[](vec2(-1.0,-1.0), vec2(3.0,-1.0), vec2(-1.0,3.0));
out vec2 v_uv;
void main() {
  vec2 p = POS[gl_VertexID];
  v_uv = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const FS = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 outColor;

uniform sampler2D u_art;
uniform sampler2D u_rig;
uniform sampler2D u_blinkTex;
uniform float u_time;
uniform vec2 u_mouse;
uniform vec2 u_res;
uniform float u_blink;
uniform float u_surge;
uniform vec4 u_eyeRect;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

vec2 coverUV(vec2 screenUV) {
  float viewAspect = u_res.x / max(1.0, u_res.y);
  float artAspect = 16.0 / 9.0;
  vec2 uv = screenUV;
  if (viewAspect > artAspect) {
    float scale = artAspect / viewAspect;
    uv.y = (uv.y - 0.28) * scale + 0.28;
  } else {
    float scale = viewAspect / artAspect;
    uv.x = (uv.x - 0.72) * scale + 0.72;
  }
  return (uv - vec2(0.5)) / ${ZOOM.toFixed(3)} + vec2(0.5);
}

void main() {
  vec2 baseUV = coverUV(v_uv);
  float depth = texture(u_rig, baseUV).b;

  vec2 drift = vec2(sin(u_time * 0.42) * 0.16, cos(u_time * 0.31) * 0.12);
  vec2 parallax = (depth - 0.35) * vec2(0.0115, 0.0072) * (u_mouse + drift);
  vec2 uvP = baseUV - parallax;

  float breath = sin(u_time * 1.45) * 0.5 + 0.5;
  float breathMask = smoothstep(0.66, 0.34, uvP.y) * smoothstep(0.42, 0.78, depth);
  vec2 uvChar = uvP + vec2((uvP.x - 0.69) * breath * 0.0032 * breathMask, breath * 0.0032 * breathMask);

  vec4 rig = texture(u_rig, uvChar);
  float windW = rig.r;
  float auraW = rig.g;
  float flowId = rig.a;

  vec2 disp = vec2(0.0);
  if (windW > 0.004) {
    float t = u_time;
    if (flowId < 0.38) {
      float w1 = sin(uvChar.x * 16.5 - t * 3.2 + uvChar.y * 5.0);
      float w2 = sin(uvChar.x * 31.0 - t * 5.4 - uvChar.y * 11.0);
      float w3 = cos(uvChar.y * 20.0 - t * 2.5);
      disp = vec2(w1 * 0.0036 + w2 * 0.0015, w1 * 0.0068 + w2 * 0.0026 + w3 * 0.0016) * windW;
    } else if (flowId < 0.62) {
      float sw = sin(t * 2.15) * 0.0052 + sin(t * 4.3 + 0.8) * 0.0015;
      disp = vec2(sw, abs(sw) * 0.25) * windW;
    } else {
      float w1 = sin(uvChar.x * 15.5 + t * 3.6 - uvChar.y * 6.0);
      float w2 = sin(uvChar.x * 29.0 + t * 5.9 + uvChar.y * 9.0);
      disp = vec2(w1 * 0.0034 + w2 * 0.0014, w1 * 0.0078 + w2 * 0.0030) * windW;
    }
  }

  vec2 auraDisp = vec2(0.0);
  float auraPulse = 0.0;
  if (auraW > 0.004) {
    vec2 flowUV = uvP * vec2(7.5, 5.5) + vec2(-u_time * 0.65, u_time * 1.15);
    float n1 = noise(flowUV) - 0.5;
    float n2 = noise(flowUV * 2.1 + vec2(3.7, -u_time * 1.6)) - 0.5;
    auraDisp = vec2(n1 * 0.0060 + n2 * 0.0030, n2 * 0.0072 - 0.0022 * sin(u_time * 2.4)) * auraW;
    auraPulse = (0.5 + 0.5 * sin(u_time * 2.8 + uvP.y * 8.0 - uvP.x * 5.0)) * auraW;
  }

  vec2 sampleUV = clamp(uvChar + disp + auraDisp, vec2(0.001), vec2(0.999));
  vec3 col = texture(u_art, sampleUV).rgb;

  if (auraW > 0.01) {
    float magentaBias = clamp((col.r * 0.8 + col.b * 0.6) - col.g * 1.15, 0.0, 1.0);
    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    float glowMask = auraW * (magentaBias * 0.85 + smoothstep(0.55, 0.95, lum) * 0.65);
    col += vec3(0.95, 0.24, 0.84) * glowMask * (auraPulse * 0.14 + u_surge * 0.34 * auraW);
  }

  if (u_surge > 0.01 && depth > 0.5) {
    float edgePink = clamp((col.r + col.b) * 0.5 - col.g * 0.95, 0.0, 1.0);
    col += vec3(1.0, 0.38, 0.92) * edgePink * u_surge * 0.24;
  }

  vec2 eyeLocal = (uvChar - u_eyeRect.xy) / u_eyeRect.zw;
  if (eyeLocal.x > 0.0 && eyeLocal.x < 1.0 && eyeLocal.y > 0.0 && eyeLocal.y < 1.0) {
    vec4 leftPack = texture(u_blinkTex, vec2(eyeLocal.x * 0.5, eyeLocal.y));
    vec4 rightPack = texture(u_blinkTex, vec2(0.5 + eyeLocal.x * 0.5, eyeLocal.y));
    float eyeMask = leftPack.a;
    float eyeTy = rightPack.a;
    if (eyeMask > 0.01) {
      if (u_blink < 0.45) {
        float goldScore = clamp((col.r - col.b) * 1.35 * smoothstep(0.25, 0.85, col.g), 0.0, 1.0);
        float glint = (0.04 + 0.06 * (0.5 + 0.5 * sin(u_time * 1.9)) + u_surge * 0.14) * (1.0 - u_blink * 2.0);
        col += vec3(1.0, 0.72, 0.18) * goldScore * glint * eyeMask;
      }
      if (u_blink > 0.001) {
        float lid = clamp((u_blink * 1.18 - eyeTy) * 10.5, 0.0, 1.0);
        float settle = clamp((u_blink - 0.72) / 0.28, 0.0, 1.0);
        vec3 lidSkin = mix(leftPack.rgb, rightPack.rgb, settle);
        vec3 blended = mix(col, lidSkin, lid);
        float dLash = (eyeTy - u_blink * 0.84) / 0.095;
        float lashBand = exp(-dLash * dLash) * (1.0 - settle) * min(1.0, u_blink * 4.0);
        blended = mix(blended, vec3(0.086, 0.043, 0.071), lashBand * 0.96);
        col = mix(col, blended, eyeMask);
      }
    }
  }

  outColor = vec4(col, 1.0);
}`;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function makeTex(gl: WebGL2RenderingContext, unit: number, img: HTMLImageElement): WebGLTexture | null {
  const tex = gl.createTexture();
  if (!tex) return null;
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  return tex;
}

/**
 * The title's key art in motion (owner, ask A32; built with another tool and reviewed here): the painted image
 * itself, moved in a WebGL2 shader by its rig texture (wind in the hair, tassel and ribbons, breathing, parallax
 * on the pointer, a blink, a pulsing aura), with rift lightning and embers drawn on a 2D canvas over it. The still
 * image sits underneath and is all that shows under reduced motion, without WebGL2, or before the first frame.
 * Mounted only while the title is open, so a run frees the context and the frame loop.
 */
export function AnimatedKeyArt({ artSrc, srcSet, rigSrc, blinkSrc, className = 'key', paused = false }: AnimatedKeyArtProps & { srcSet?: string }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const glRef = useRef<HTMLCanvasElement>(null);
  const fxRef = useRef<HTMLCanvasElement>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const host = hostRef.current;
    const glCanvas = glRef.current;
    const fxCanvas = fxRef.current;
    const img = host?.querySelector('img');
    if (!host || !glCanvas || !fxCanvas) return;

    const gl = glCanvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    const fx = fxCanvas.getContext('2d');
    if (!gl || !fx) return;
    // The canvases stay hidden over the still image until the first frame is drawn, and again if the GPU drops
    // the context: the still is the fallback.
    const show = (on: boolean) => host.classList.toggle('live', on);
    const onLost = (e: Event) => {
      e.preventDefault();
      show(false);
    };
    glCanvas.addEventListener('webglcontextlost', onLost);

    let disposed = false;
    let raf = 0;
    let prog: WebGLProgram | null = null;
    let vao: WebGLVertexArrayObject | null = null;
    const textures: WebGLTexture[] = [];

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, VS);
    const fs = compile(gl.FRAGMENT_SHADER, FS);
    if (!vs || !fs) return;
    prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog);
      return;
    }

    let cw = 1;
    let ch = 1;
    let dpr = 1;
    // A resize clears both canvases: the next frame is drawn even while paused, or the cleared (opaque black)
    // canvas would cover the still under the camp.
    let stale = true;
    const resize = () => {
      stale = true;
      // Layout size, not the bounding box: the title's settle animation scales the host.
      const r = { width: host.clientWidth, height: host.clientHeight };
      dpr = Math.min(window.devicePixelRatio || 1, 2, MAX_BACKING_WIDTH / Math.max(1, r.width));
      cw = Math.max(1, Math.round(r.width * dpr));
      ch = Math.max(1, Math.round(r.height * dpr));
      glCanvas.width = cw;
      glCanvas.height = ch;
      fxCanvas.width = cw;
      fxCanvas.height = ch;
      gl.viewport(0, 0, cw, ch);
      // The shader zooms the art by ZOOM about its centre. Zoom the still the same way, about the point where the
      // art's centre lands on screen, so the canvas fades in over it with no shift.
      const va = r.width / Math.max(1, r.height);
      const ox = va > ART_ASPECT ? 0.5 : (0.5 - ANCHOR_X) * (ART_ASPECT / va) + ANCHOR_X;
      const oy = va > ART_ASPECT ? (0.5 - ANCHOR_Y) * (va / ART_ASPECT) + ANCHOR_Y : 0.5;
      if (img) {
        img.style.transformOrigin = `${(ox * 100).toFixed(3)}% ${(oy * 100).toFixed(3)}%`;
        img.style.transform = `scale(${ZOOM})`;
      }
    };
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    resize();

    let mxTarget = 0;
    let myTarget = 0;
    let mx = 0;
    let my = 0;
    const onMove = (e: PointerEvent) => {
      mxTarget = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      myTarget = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    };
    const onLeave = () => {
      mxTarget = 0;
      myTarget = 0;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerleave', onLeave, { passive: true });

    let simTime = 0;
    let surge = 0;
    const blink = { active: false, t: 0, dur: 0.23, nextAt: 1.5, dbl: false, val: 0 };

    const updateBlink = (dt: number) => {
      if (!blink.active) {
        blink.nextAt -= dt;
        if (blink.nextAt <= 0) {
          blink.active = true;
          blink.t = 0;
          blink.dur = 0.21 + Math.random() * 0.05;
          blink.dbl = Math.random() < 0.22;
        }
        blink.val = 0;
        return 0;
      }
      blink.t += dt;
      const p = blink.t / blink.dur;
      if (p >= 1) {
        blink.active = false;
        blink.val = 0;
        blink.nextAt = blink.dbl ? 0.14 + Math.random() * 0.08 : 3.2 + Math.random() * 3.0;
        blink.dbl = false;
        return 0;
      }
      if (p < 0.34) {
        const u = p / 0.34;
        blink.val = u * u * (3 - 2 * u);
      } else if (p < 0.5) {
        blink.val = 1;
      } else {
        const u = (p - 0.5) / 0.5;
        blink.val = 1 - u * u * (3 - 2 * u);
      }
      return blink.val;
    };

    const artToCanvas = (ax: number, ay: number, depth: number): [number, number] => {
      const lx = mx + Math.sin(simTime * 0.42) * 0.16;
      const ly = my + Math.cos(simTime * 0.31) * 0.12;
      let ux = (ax + (depth - 0.35) * 0.0115 * lx - 0.5) * ZOOM + 0.5;
      let uy = (ay + (depth - 0.35) * 0.0072 * ly - 0.5) * ZOOM + 0.5;
      const viewAspect = cw / Math.max(1, ch);
      if (viewAspect > ART_ASPECT) {
        const s = ART_ASPECT / viewAspect;
        uy = (uy - ANCHOR_Y) / s + ANCHOR_Y;
      } else {
        const s = viewAspect / ART_ASPECT;
        ux = (ux - ANCHOR_X) / s + ANCHOR_X;
      }
      return [ux * cw, uy * ch];
    };

    type Pt = [number, number];
    type Bolt = { main: Pt[]; branches: Pt[][]; depth: number; age: number; life: number; width: number; hue: string };
    const bolts: Bolt[] = [];
    const paths = [
      { a: [0.555, 0.01] as Pt, b: [0.435, 0.49] as Pt, depth: 0.08, forks: 2, jitter: 0.032 },
      { a: [0.515, 0.12] as Pt, b: [0.385, 0.58] as Pt, depth: 0.1, forks: 2, jitter: 0.03 },
      { a: [0.79, 0.07] as Pt, b: [0.985, 0.25] as Pt, depth: 0.18, forks: 1, jitter: 0.026 },
      { a: [0.815, 0.23] as Pt, b: [0.985, 0.38] as Pt, depth: 0.16, forks: 1, jitter: 0.024 },
      { a: [0.855, 0.56] as Pt, b: [0.985, 0.78] as Pt, depth: 0.22, forks: 1, jitter: 0.026 },
      { a: [0.44, 0.55] as Pt, b: [0.545, 0.72] as Pt, depth: 0.18, forks: 1, jitter: 0.022 },
    ];
    const subdiv = (a: Pt, b: Pt, jitter: number, steps: number): Pt[] => {
      let pts: Pt[] = [a, b];
      let spread = jitter;
      for (let s = 0; s < steps; s++) {
        const next: Pt[] = [pts[0]];
        for (let i = 0; i < pts.length - 1; i++) {
          const p0 = pts[i];
          const p1 = pts[i + 1];
          const dx = p1[0] - p0[0];
          const dy = p1[1] - p0[1];
          const len = Math.hypot(dx, dy) || 1;
          const off = (Math.random() - 0.5) * 2 * spread;
          next.push([(p0[0] + p1[0]) * 0.5 + (-dy / len) * off, (p0[1] + p1[1]) * 0.5 + (dx / len) * off], p1);
        }
        pts = next;
        spread *= 0.55;
      }
      return pts;
    };
    const spawnBolt = () => {
      const spec = paths[Math.floor(Math.random() * paths.length)];
      const a: Pt = [spec.a[0] + (Math.random() - 0.5) * 0.03, spec.a[1] + (Math.random() - 0.5) * 0.03];
      const b: Pt = [spec.b[0] + (Math.random() - 0.5) * 0.04, spec.b[1] + (Math.random() - 0.5) * 0.04];
      const main = subdiv(a, b, spec.jitter, 5);
      const branches: Pt[][] = [];
      for (let f = 0; f < spec.forks; f++) {
        const root = main[5 + Math.floor(Math.random() * (main.length - 10))];
        const ang = Math.atan2(b[1] - a[1], b[0] - a[0]) + (Math.random() < 0.5 ? 0.65 : -0.65);
        const dist = 0.05 + Math.random() * 0.07;
        branches.push(subdiv(root, [root[0] + Math.cos(ang) * dist, root[1] + Math.sin(ang) * dist], 0.015, 3));
      }
      bolts.push({
        main,
        branches,
        depth: spec.depth,
        age: 0,
        life: 0.14 + Math.random() * 0.11,
        width: 1.3 + Math.random() * 0.8,
        hue: Math.random() < 0.72 ? '#e845d2' : '#9c78ff',
      });
      surge = Math.min(1, surge + 0.24);
    };
    let nextBolt = 0.5;

    const makeEmber = (rnd: boolean) => {
      const layer = Math.random();
      const depth = layer < 0.35 ? 0.12 : layer < 0.78 ? 0.62 : 1.18;
      const left = Math.random() < 0.22;
      return {
        x: left ? 0.04 + Math.random() * 0.34 : 0.32 + Math.random() * 0.68,
        y: rnd ? Math.random() : 0.72 + Math.random() * 0.35,
        depth,
        vx: 0.018 + Math.random() * 0.042 + (depth > 0.9 ? 0.02 : 0),
        vy: -(0.025 + Math.random() * 0.065),
        size: depth > 0.9 ? 2.6 + Math.random() * 3.0 : 1.1 + Math.random() * 2.0,
        phase: Math.random() * Math.PI * 2,
        life: rnd ? Math.random() : 0,
        maxLife: 2.8 + Math.random() * 4.2,
        kind: Math.random() < 0.18 ? 0 : Math.random() < 0.65 ? 1 : 2,
      };
    };
    const embers = Array.from({ length: 64 }, () => makeEmber(true));

    Promise.all([loadImage(artSrc), loadImage(rigSrc), loadImage(blinkSrc)]).then(([artIm, rigIm, blinkIm]) => {
      if (disposed || !prog) return;
      gl.useProgram(prog);
      vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const t0 = makeTex(gl, 0, artIm);
      const t1 = makeTex(gl, 1, rigIm);
      const t2 = makeTex(gl, 2, blinkIm);
      if (t0) textures.push(t0);
      if (t1) textures.push(t1);
      if (t2) textures.push(t2);

      const uArt = gl.getUniformLocation(prog, 'u_art');
      const uRig = gl.getUniformLocation(prog, 'u_rig');
      const uBlinkTex = gl.getUniformLocation(prog, 'u_blinkTex');
      const uTime = gl.getUniformLocation(prog, 'u_time');
      const uMouse = gl.getUniformLocation(prog, 'u_mouse');
      const uRes = gl.getUniformLocation(prog, 'u_res');
      const uBlink = gl.getUniformLocation(prog, 'u_blink');
      const uSurge = gl.getUniformLocation(prog, 'u_surge');
      const uEyeRect = gl.getUniformLocation(prog, 'u_eyeRect');

      gl.uniform1i(uArt, 0);
      gl.uniform1i(uRig, 1);
      gl.uniform1i(uBlinkTex, 2);
      gl.uniform4fv(uEyeRect, EYE_RECT);

      let last = performance.now();
      let drawn = false;
      const tick = (now: number) => {
        if (disposed || !prog) return;
        const rawDt = Math.min(0.05, (now - last) / 1000);
        last = now;
        // Covered by the camp or Settings: keep the last frame and spend nothing on the GPU.
        if (pausedRef.current && drawn && !stale) {
          raf = requestAnimationFrame(tick);
          return;
        }
        const dt = pausedRef.current ? 0 : rawDt;
        simTime += dt;

        const smooth = 1 - Math.exp(-rawDt * 6.5);
        mx += (mxTarget - mx) * smooth;
        my += (myTarget - my) * smooth;
        surge *= Math.exp(-dt * 6.5);

        const blinkVal = updateBlink(dt);

        gl.useProgram(prog);
        gl.bindVertexArray(vao);
        gl.uniform1f(uTime, simTime);
        gl.uniform2f(uMouse, mx, my);
        gl.uniform2f(uRes, cw, ch);
        gl.uniform1f(uBlink, blinkVal);
        gl.uniform1f(uSurge, surge);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        // Additive Rift lightning & drifting embers
        fx.clearRect(0, 0, cw, ch);
        fx.save();
        fx.globalCompositeOperation = 'lighter';
        const [rx, ry] = artToCanvas(0.515, 0.2, 0.06);
        const pulse = 0.11 + 0.06 * Math.sin(simTime * 2.4) + surge * 0.16;
        const rg = fx.createRadialGradient(rx, ry, 0, rx, ry, cw * (0.2 + surge * 0.04));
        rg.addColorStop(0, `rgba(255,225,255,${pulse * 0.9})`);
        rg.addColorStop(0.32, `rgba(226,63,198,${pulse * 0.65})`);
        rg.addColorStop(1, 'rgba(130,20,180,0)');
        fx.fillStyle = rg;
        fx.fillRect(0, 0, cw, ch);

        if (dt > 0) {
          nextBolt -= dt;
          if (nextBolt <= 0) {
            spawnBolt();
            nextBolt = 0.45 + Math.random() * 1.45;
          }
        }
        for (let i = bolts.length - 1; i >= 0; i--) {
          const b = bolts[i];
          b.age += dt;
          if (b.age >= b.life) {
            bolts.splice(i, 1);
            continue;
          }
          const p = b.age / b.life;
          const flick = (1 - p) * (0.65 + 0.35 * Math.sin(p * Math.PI * 5));
          const stroke = (pts: Pt[], mul: number) => {
            fx.beginPath();
            for (let j = 0; j < pts.length; j++) {
              const [px, py] = artToCanvas(pts[j][0], pts[j][1], b.depth);
              if (j === 0) fx.moveTo(px, py);
              else fx.lineTo(px, py);
            }
            fx.lineCap = 'round';
            fx.lineJoin = 'round';
            fx.strokeStyle = b.hue;
            fx.globalAlpha = flick * 0.42;
            fx.lineWidth = b.width * 5.2 * mul * dpr;
            fx.stroke();
            fx.strokeStyle = '#ffd2fa';
            fx.globalAlpha = flick * 0.78;
            fx.lineWidth = b.width * 1.9 * mul * dpr;
            fx.stroke();
            fx.strokeStyle = '#fff';
            fx.globalAlpha = flick * 0.95;
            fx.lineWidth = b.width * 0.75 * mul * dpr;
            fx.stroke();
          };
          stroke(b.main, 1);
          for (const br of b.branches) stroke(br, 0.55);
        }

        for (let i = 0; i < embers.length; i++) {
          const e = embers[i];
          e.life += dt;
          e.x += (e.vx + Math.sin(simTime * 2.1 + e.phase) * 0.012) * dt;
          e.y += (e.vy - surge * 0.04) * dt;
          if (e.life >= e.maxLife || e.x > 1.08 || e.y < -0.08) {
            embers[i] = makeEmber(false);
            continue;
          }
          const u = e.life / e.maxLife;
          const fade = Math.sin(Math.min(1, u * 5) * Math.PI * 0.5) * Math.sin(Math.min(1, (1 - u) * 3.5) * Math.PI * 0.5);
          const a = fade * (0.65 + 0.35 * Math.sin(simTime * 5.5 + e.phase * 3)) * (e.depth > 0.9 ? 0.72 : 0.88);
          const [px, py] = artToCanvas(e.x, e.y, e.depth);
          const r = e.size * dpr * (cw / 1000);
          const g = fx.createRadialGradient(px, py, 0, px, py, r * 4.2);
          if (e.kind === 1) {
            g.addColorStop(0, `rgba(255,220,250,${a})`);
            g.addColorStop(0.35, `rgba(232,68,206,${a * 0.72})`);
            g.addColorStop(1, 'rgba(180,20,170,0)');
          } else if (e.kind === 0) {
            g.addColorStop(0, `rgba(255,244,210,${a})`);
            g.addColorStop(0.4, `rgba(235,182,92,${a * 0.65})`);
            g.addColorStop(1, 'rgba(217,140,40,0)');
          } else {
            g.addColorStop(0, `rgba(255,240,255,${a})`);
            g.addColorStop(0.4, `rgba(175,140,255,${a * 0.55})`);
            g.addColorStop(1, 'rgba(120,80,230,0)');
          }
          fx.globalAlpha = 1;
          fx.fillStyle = g;
          fx.beginPath();
          fx.arc(px, py, r * 4.2, 0, Math.PI * 2);
          fx.fill();
        }
        fx.restore();
        stale = false;
        if (!drawn) {
          drawn = true;
          show(true);
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }).catch(() => {});

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      show(false);
      glCanvas.removeEventListener('webglcontextlost', onLost);
      ro.disconnect();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerleave', onLeave);
      for (const t of textures) gl.deleteTexture(t);
      if (vao) gl.deleteVertexArray(vao);
      if (prog) gl.deleteProgram(prog);
      img?.style.removeProperty('transform');
      img?.style.removeProperty('transform-origin');
      // Unmounted for good (a run began; React removed the canvas before this cleanup): free the context now
      // rather than at garbage collection, so it never counts against the battlefield's. Under StrictMode's
      // trial remount the canvas is still attached and keeps its context.
      if (!glCanvas.isConnected) gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, [artSrc, rigSrc, blinkSrc]);

  return (
    <div ref={hostRef} className={`${className} anim-key`} aria-hidden="true">
      <img src={artSrc} srcSet={srcSet} sizes="100vw" alt="" draggable={false} />
      <canvas ref={glRef} />
      <canvas ref={fxRef} />
    </div>
  );
}
