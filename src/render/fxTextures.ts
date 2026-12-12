import { CanvasTexture, SRGBColorSpace } from 'three';

/**
 * Canvas-baked white shapes for the combat effects, tinted per instance and drawn additively. They are
 * baked once at startup and ship no image files.
 */

const finish = (canvas: HTMLCanvasElement): CanvasTexture => {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
};

/** A white streak with a hard core and soft edges across its width, for ribbons. */
export function streakTexture(): CanvasTexture {
  const w = 8;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    const v = ((y + 0.5) / h) * 2 - 1;
    const soft = Math.exp(-((v / 0.5) ** 2));
    const core = Math.exp(-((v / 0.14) ** 2));
    const a = Math.min(1, soft * 0.7 + core);
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      image.data[i] = image.data[i + 1] = image.data[i + 2] = 255;
      image.data[i + 3] = Math.round(a * 255);
    }
  }
  ctx.putImageData(image, 0, 0);
  return finish(canvas);
}

/**
 * Cells of the projectile and sprite atlas: four across, four down. Each shape that has a direction points
 * along +x (right); the flame points up.
 */
export const SHAPE = {
  orb: 0,
  crescent: 1,
  tracer: 2,
  star: 3,
  swirl: 4,
  spark: 5,
  sun: 6,
  cleave: 7,
  arrow: 8,
  shield: 9,
  reticle: 10,
  moon: 11,
  glyph: 12,
  petal: 13,
  flame: 14,
  flare: 15,
} as const;
export type ShapeId = (typeof SHAPE)[keyof typeof SHAPE];
export const ATLAS_COLS = 4;
export const ATLAS_ROWS = 4;

/** UV offset of an atlas cell, for a texture with flipY (canvas row 0 is the top of the texture). */
export function atlasOffset(cell: number, out: { x: number; y: number }): void {
  const col = cell % ATLAS_COLS;
  const row = Math.floor(cell / ATLAS_COLS);
  out.x = col / ATLAS_COLS;
  out.y = (ATLAS_ROWS - 1 - row) / ATLAS_ROWS;
}

/**
 * Projectile heads and effect sprites, one per atlas cell: a hot orb, a crescent wind blade, a tracer, a
 * four-point star, a swirl, a crackling spark ball, a sun with rays, a heavy cleave, an arrow, a shield, a
 * target reticle, a crescent moon, a storm glyph, a petal, a flame and a lens glint. White on black-free
 * transparency, with a soft halo baked in so one quad reads as core plus glow.
 */
export function projectileAtlas(cell = 128): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = cell * ATLAS_COLS;
  canvas.height = cell * ATLAS_ROWS;
  const ctx = canvas.getContext('2d')!;
  ctx.globalCompositeOperation = 'lighter';
  const c = cell / 2;
  // Each shape is drawn about the origin of its cell's centre; nothing reaches the cell's outer 4 px.
  const inCell = (index: number, draw: () => void): void => {
    ctx.save();
    ctx.translate((index % ATLAS_COLS) * cell + c, Math.floor(index / ATLAS_COLS) * cell + c);
    ctx.beginPath();
    ctx.rect(-c + 4, -c + 4, cell - 8, cell - 8);
    ctx.clip();
    draw();
    ctx.restore();
  };
  const halo = (radius: number, strength: number): void => {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    g.addColorStop(0, `rgba(255,255,255,${strength})`);
    g.addColorStop(0.35, `rgba(255,255,255,${strength * 0.4})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-c, -c, cell, cell);
  };
  const s = cell / 128;
  /** A crescent bulging towards +x: the outer arc of one circle minus a circle set back behind it. */
  const crescent = (outer: number, thick: number, spread: number, glow: number): void => {
    ctx.shadowColor = 'white';
    ctx.shadowBlur = glow * s;
    ctx.fillStyle = 'white';
    ctx.beginPath();
    const back = outer * 0.55;
    ctx.arc(-back, 0, outer, -spread, spread, false);
    // The inner edge: a larger, further-back arc, so the tips taper to points.
    const inner = outer * 1.08;
    const shift = back + thick + (inner - outer);
    ctx.arc(-shift, 0, inner, spread * 0.97, -spread * 0.97, true);
    ctx.closePath();
    ctx.fill();
    ctx.fill();
    ctx.shadowBlur = 0;
  };

  inCell(SHAPE.orb, () => {
    halo(56 * s, 0.9);
    halo(18 * s, 1);
  });

  inCell(SHAPE.crescent, () => {
    halo(40 * s, 0.25);
    crescent(48 * s, 9 * s, 1.15, 10);
  });

  inCell(SHAPE.tracer, () => {
    // Tail on the left fading in, a hot round tip on the right.
    const g = ctx.createLinearGradient(-60 * s, 0, 50 * s, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.75, 'rgba(255,255,255,0.75)');
    g.addColorStop(1, 'rgba(255,255,255,1)');
    ctx.fillStyle = g;
    ctx.shadowColor = 'white';
    ctx.shadowBlur = 8 * s;
    ctx.beginPath();
    ctx.moveTo(-60 * s, 0);
    ctx.quadraticCurveTo(10 * s, -7 * s, 50 * s, -4 * s);
    ctx.arc(50 * s, 0, 4 * s, -Math.PI / 2, Math.PI / 2);
    ctx.quadraticCurveTo(10 * s, 7 * s, -60 * s, 0);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.translate(46 * s, 0);
    halo(16 * s, 1);
  });

  inCell(SHAPE.star, () => {
    halo(40 * s, 0.7);
    ctx.fillStyle = 'white';
    ctx.shadowColor = 'white';
    ctx.shadowBlur = 6 * s;
    for (const [length, width, angle] of [
      [58, 5, 0],
      [44, 4, Math.PI / 2],
      [24, 3, Math.PI / 4],
      [24, 3, -Math.PI / 4],
    ] as const) {
      ctx.save();
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(-length * s, 0);
      ctx.lineTo(0, -width * s);
      ctx.lineTo(length * s, 0);
      ctx.lineTo(0, width * s);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.shadowBlur = 0;
    halo(12 * s, 1);
  });

  inCell(SHAPE.swirl, () => {
    halo(50 * s, 0.45);
    ctx.strokeStyle = 'white';
    ctx.shadowColor = 'white';
    ctx.shadowBlur = 8 * s;
    ctx.lineCap = 'round';
    for (let arm = 0; arm < 3; arm++) {
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        const angle = (arm / 3) * Math.PI * 2 + t * 2.6;
        const radius = (14 + t * 36) * s;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.lineWidth = 5 * s;
      ctx.globalAlpha = 0.85;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 22 * s, 0, Math.PI * 2);
    ctx.lineWidth = 3 * s;
    ctx.stroke();
    ctx.shadowBlur = 0;
    halo(16 * s, 1);
  });

  inCell(SHAPE.spark, () => {
    halo(44 * s, 0.7);
    ctx.strokeStyle = 'white';
    ctx.shadowColor = 'white';
    ctx.shadowBlur = 6 * s;
    ctx.lineJoin = 'miter';
    // Fixed jags, so the atlas is the same on every load.
    const jag = [0.3, -0.5, 0.6, -0.2, 0.45, -0.6, 0.15, 0.5];
    for (let ray = 0; ray < 7; ray++) {
      const angle = (ray / 7) * Math.PI * 2 + 0.3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (let k = 1; k <= 4; k++) {
        const r = (k / 4) * (42 + (ray % 3) * 6) * s;
        const off = jag[(ray + k) % jag.length]! * 0.45;
        ctx.lineTo(Math.cos(angle + off) * r, Math.sin(angle + off) * r);
      }
      ctx.lineWidth = 2.6 * s;
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    halo(14 * s, 1);
  });

  inCell(SHAPE.sun, () => {
    halo(58 * s, 0.6);
    ctx.fillStyle = 'white';
    ctx.shadowColor = 'white';
    ctx.shadowBlur = 8 * s;
    for (let ray = 0; ray < 12; ray++) {
      const angle = (ray / 12) * Math.PI * 2;
      const long = ray % 2 === 0 ? 54 : 38;
      ctx.save();
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(16 * s, -5 * s);
      ctx.lineTo(long * s, 0);
      ctx.lineTo(16 * s, 5 * s);
      ctx.closePath();
      ctx.globalAlpha = 0.8;
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 17 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  });

  inCell(SHAPE.cleave, () => {
    halo(46 * s, 0.3);
    crescent(52 * s, 16 * s, 1.3, 14);
  });

  inCell(SHAPE.arrow, () => {
    // Shaft, a broad head at +x and two fletches at the tail.
    ctx.fillStyle = 'white';
    ctx.shadowColor = 'white';
    ctx.shadowBlur = 4 * s;
    ctx.fillRect(-54 * s, -2.2 * s, 82 * s, 4.4 * s);
    ctx.beginPath();
    ctx.moveTo(58 * s, 0);
    ctx.lineTo(26 * s, -11 * s);
    ctx.lineTo(32 * s, 0);
    ctx.lineTo(26 * s, 11 * s);
    ctx.closePath();
    ctx.fill();
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-36 * s, 0);
      ctx.lineTo(-58 * s, side * 13 * s);
      ctx.lineTo(-48 * s, side * 13 * s);
      ctx.lineTo(-28 * s, side * 2 * s);
      ctx.closePath();
      ctx.globalAlpha = 0.8;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  });

  inCell(SHAPE.shield, () => {
    // A heater shield: a rim, a dimmer face, a bright boss.
    const outline = (k: number): void => {
      ctx.beginPath();
      ctx.moveTo(-40 * k * s, -44 * k * s);
      ctx.lineTo(40 * k * s, -44 * k * s);
      ctx.quadraticCurveTo(44 * k * s, 14 * k * s, 0, 54 * k * s);
      ctx.quadraticCurveTo(-44 * k * s, 14 * k * s, -40 * k * s, -44 * k * s);
      ctx.closePath();
    };
    halo(56 * s, 0.35);
    ctx.fillStyle = 'white';
    ctx.shadowColor = 'white';
    ctx.shadowBlur = 8 * s;
    outline(1);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.globalAlpha = 0.45;
    outline(0.8);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillRect(-3 * s, -36 * s, 6 * s, 80 * s);
    ctx.fillRect(-32 * s, -10 * s, 64 * s, 6 * s);
    halo(14 * s, 1);
  });

  inCell(SHAPE.reticle, () => {
    // A ring with four inward ticks and an open centre: a target lock.
    ctx.strokeStyle = 'white';
    ctx.shadowColor = 'white';
    ctx.shadowBlur = 5 * s;
    ctx.lineWidth = 5 * s;
    ctx.beginPath();
    ctx.arc(0, 0, 40 * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.arc(0, 0, 52 * s, -0.5, 0.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 52 * s, Math.PI - 0.5, Math.PI + 0.5);
    ctx.stroke();
    ctx.lineWidth = 5 * s;
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 2 + Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(26 * s, 0);
      ctx.lineTo(56 * s, 0);
      ctx.stroke();
      ctx.restore();
    }
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'white';
    ctx.beginPath();
    ctx.arc(0, 0, 4 * s, 0, Math.PI * 2);
    ctx.fill();
  });

  inCell(SHAPE.moon, () => {
    halo(54 * s, 0.4);
    ctx.fillStyle = 'white';
    ctx.shadowColor = 'white';
    ctx.shadowBlur = 10 * s;
    ctx.beginPath();
    ctx.arc(0, 0, 38 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(16 * s, -10 * s, 34 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
  });

  inCell(SHAPE.glyph, () => {
    // A storm rune: a bar, a hooked zigzag through it, two dots.
    halo(46 * s, 0.35);
    ctx.strokeStyle = 'white';
    ctx.fillStyle = 'white';
    ctx.shadowColor = 'white';
    ctx.shadowBlur = 6 * s;
    ctx.lineWidth = 6 * s;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'miter';
    ctx.beginPath();
    ctx.moveTo(-30 * s, -36 * s);
    ctx.lineTo(30 * s, -36 * s);
    ctx.moveTo(8 * s, -48 * s);
    ctx.lineTo(-14 * s, -4 * s);
    ctx.lineTo(14 * s, 2 * s);
    ctx.lineTo(-8 * s, 46 * s);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-28 * s, 22 * s, 6 * s, 0, Math.PI * 2);
    ctx.arc(28 * s, 18 * s, 6 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  });

  inCell(SHAPE.petal, () => {
    // An almond petal along x with a soft edge and a brighter vein.
    ctx.fillStyle = 'white';
    ctx.shadowColor = 'white';
    ctx.shadowBlur = 6 * s;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(-46 * s, 0);
    ctx.quadraticCurveTo(-4 * s, -30 * s, 46 * s, 0);
    ctx.quadraticCurveTo(-4 * s, 30 * s, -46 * s, 0);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
    ctx.fillRect(-40 * s, -1.5 * s, 80 * s, 3 * s);
  });

  inCell(SHAPE.flame, () => {
    // A tongue of flame, tip up, hot at the base.
    ctx.shadowColor = 'white';
    ctx.shadowBlur = 10 * s;
    const g = ctx.createLinearGradient(0, 50 * s, 0, -56 * s);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.75)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -58 * s);
    ctx.bezierCurveTo(18 * s, -20 * s, 34 * s, 8 * s, 26 * s, 30 * s);
    ctx.quadraticCurveTo(14 * s, 52 * s, 0, 52 * s);
    ctx.quadraticCurveTo(-14 * s, 52 * s, -26 * s, 30 * s);
    ctx.bezierCurveTo(-34 * s, 8 * s, -18 * s, -20 * s, 0, -58 * s);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.translate(0, 26 * s);
    halo(20 * s, 0.9);
  });

  inCell(SHAPE.flare, () => {
    // A lens glint: a long thin horizontal spike, a short vertical one, a hot centre.
    halo(30 * s, 0.8);
    ctx.fillStyle = 'white';
    ctx.shadowColor = 'white';
    ctx.shadowBlur = 5 * s;
    for (const [length, width, angle] of [
      [62, 3.5, 0],
      [30, 3, Math.PI / 2],
    ] as const) {
      ctx.save();
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(-length * s, 0);
      ctx.lineTo(0, -width * s);
      ctx.lineTo(length * s, 0);
      ctx.lineTo(0, width * s);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.shadowBlur = 0;
    halo(10 * s, 1);
  });

  return finish(canvas);
}

/** Cells of the ground decal atlas: four across, two down. */
export const DECAL = {
  crack: 0,
  fissure: 1,
  scorch: 2,
  crater: 3,
  vortex: 4,
  thorns: 5,
  sunburst: 6,
  stardust: 7,
} as const;
export type DecalId = (typeof DECAL)[keyof typeof DECAL];
export const DECAL_COLS = 4;
export const DECAL_ROWS = 2;

/**
 * Ground marks, white on transparency, for a quad whose half width is 1 (each mark reaches about 0.95):
 * radial cracks, a long fissure along +x, a scorch blotch, a crater rim, a vortex, a ring of thorns, a
 * sunburst and a scatter of star dust. Drawn dark with normal blending they are scars; drawn additively
 * they are the glow that cools out of them. A fixed seed keeps the marks the same on every load.
 */
export function decalAtlas(cell = 256): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = cell * DECAL_COLS;
  canvas.height = cell * DECAL_ROWS;
  const ctx = canvas.getContext('2d')!;
  const c = cell / 2;
  const u = cell / 256;
  let seed = 1234567;
  const rand = (): number => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  const inCell = (index: number, draw: () => void): void => {
    ctx.save();
    ctx.translate((index % DECAL_COLS) * cell + c, Math.floor(index / DECAL_COLS) * cell + c);
    ctx.beginPath();
    ctx.rect(-c + 2, -c + 2, cell - 4, cell - 4);
    ctx.clip();
    ctx.strokeStyle = 'white';
    ctx.fillStyle = 'white';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    draw();
    ctx.restore();
  };
  /** A jagged crack from (x, y) heading `angle` for `length`, `width` at its root, with forks. */
  const crack = (x: number, y: number, angle: number, length: number, width: number, depth: number): void => {
    const steps = 6;
    let px = x;
    let py = y;
    let a = angle;
    for (let i = 0; i < steps; i++) {
      a += (rand() - 0.5) * 0.7;
      const nx = px + Math.cos(a) * (length / steps);
      const ny = py + Math.sin(a) * (length / steps);
      ctx.lineWidth = Math.max(0.8 * u, width * (1 - i / steps));
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(nx, ny);
      ctx.stroke();
      if (depth > 0 && i > 0 && i < steps - 1 && rand() < 0.35) {
        crack(nx, ny, a + (rand() < 0.5 ? -1 : 1) * (0.5 + rand() * 0.5), length * 0.45, width * 0.55, depth - 1);
      }
      px = nx;
      py = ny;
    }
  };

  inCell(DECAL.crack, () => {
    ctx.shadowColor = 'white';
    ctx.shadowBlur = 3 * u;
    const arms = 9;
    for (let i = 0; i < arms; i++) {
      const a = (i / arms) * Math.PI * 2 + rand() * 0.4;
      crack(Math.cos(a) * 10 * u, Math.sin(a) * 10 * u, a, (70 + rand() * 45) * u, 7 * u, 2);
    }
    ctx.shadowBlur = 0;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 34 * u);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-c, -c, cell, cell);
  });

  inCell(DECAL.fissure, () => {
    ctx.shadowColor = 'white';
    ctx.shadowBlur = 3 * u;
    // The main split runs the full width, widest in the middle, with short forks off it.
    const steps = 14;
    let px = -120 * u;
    let py = 0;
    for (let i = 1; i <= steps; i++) {
      const nx = -120 * u + (240 * u * i) / steps;
      const ny = i === steps ? 0 : (rand() - 0.5) * 22 * u;
      ctx.lineWidth = (3 + 9 * Math.sin((Math.PI * i) / steps)) * u;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(nx, ny);
      ctx.stroke();
      if (i > 1 && i < steps - 1 && rand() < 0.6) crack(nx, ny, (rand() < 0.5 ? -1 : 1) * (0.9 + rand() * 0.8), (30 + rand() * 30) * u, 4 * u, 1);
      px = nx;
      py = ny;
    }
    ctx.shadowBlur = 0;
  });

  inCell(DECAL.scorch, () => {
    // Overlapping soft blots, darker at the heart, with a ragged edge.
    for (let i = 0; i < 18; i++) {
      const a = rand() * Math.PI * 2;
      const d = rand() * 60 * u;
      const r = (34 + rand() * 40) * u;
      const g = ctx.createRadialGradient(Math.cos(a) * d, Math.sin(a) * d, 0, Math.cos(a) * d, Math.sin(a) * d, r);
      g.addColorStop(0, 'rgba(255,255,255,0.32)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(-c, -c, cell, cell);
    }
    for (let i = 0; i < 40; i++) {
      const a = rand() * Math.PI * 2;
      const d = (60 + rand() * 50) * u;
      ctx.globalAlpha = 0.25 + rand() * 0.35;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * d, Math.sin(a) * d, (2 + rand() * 5) * u, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  });

  inCell(DECAL.crater, () => {
    // A thrown-up rim, a darker bowl, rubble round the lip.
    const bowl = ctx.createRadialGradient(0, 0, 0, 0, 0, 92 * u);
    bowl.addColorStop(0, 'rgba(255,255,255,0.55)');
    bowl.addColorStop(0.75, 'rgba(255,255,255,0.3)');
    bowl.addColorStop(0.86, 'rgba(255,255,255,0.95)');
    bowl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = bowl;
    ctx.fillRect(-c, -c, cell, cell);
    ctx.fillStyle = 'white';
    for (let i = 0; i < 46; i++) {
      const a = rand() * Math.PI * 2;
      const d = (84 + rand() * 34) * u;
      ctx.globalAlpha = 0.5 + rand() * 0.5;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * d, Math.sin(a) * d, (2 + rand() * 5) * u, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.shadowColor = 'white';
    ctx.shadowBlur = 2 * u;
    for (let i = 0; i < 6; i++) {
      const a = rand() * Math.PI * 2;
      crack(Math.cos(a) * 30 * u, Math.sin(a) * 30 * u, a, 70 * u, 4 * u, 1);
    }
    ctx.shadowBlur = 0;
  });

  inCell(DECAL.vortex, () => {
    // Four arms winding in to a bright eye.
    ctx.shadowColor = 'white';
    ctx.shadowBlur = 6 * u;
    for (let arm = 0; arm < 4; arm++) {
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const t = i / 40;
        const a = (arm / 4) * Math.PI * 2 + t * 4.2;
        const r = (12 + t * 106) * u;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.lineWidth = 7 * u;
      ctx.globalAlpha = 0.85;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 120 * u);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.15, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0.05)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 120 * u, 0, Math.PI * 2);
    ctx.fill();
  });

  inCell(DECAL.thorns, () => {
    // A twisted vine ring with thorns pointing in and out.
    ctx.shadowColor = 'white';
    ctx.shadowBlur = 4 * u;
    for (let strand = 0; strand < 2; strand++) {
      ctx.beginPath();
      for (let i = 0; i <= 96; i++) {
        const a = (i / 96) * Math.PI * 2;
        const r = (96 + Math.sin(a * 7 + strand * Math.PI) * 7) * u;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.lineWidth = 5 * u;
      ctx.stroke();
    }
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + rand() * 0.15;
      const dir = i % 2 === 0 ? 1 : -1;
      const r0 = 96 * u;
      const r1 = (96 + dir * (18 + rand() * 10)) * u;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - 0.06) * r0, Math.sin(a - 0.06) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.lineTo(Math.cos(a + 0.06) * r0, Math.sin(a + 0.06) * r0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  });

  inCell(DECAL.sunburst, () => {
    // Scorched rays round a burnt heart, long and short in turn.
    const heart = ctx.createRadialGradient(0, 0, 0, 0, 0, 52 * u);
    heart.addColorStop(0, 'rgba(255,255,255,0.9)');
    heart.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = heart;
    ctx.fillRect(-c, -c, cell, cell);
    ctx.fillStyle = 'white';
    ctx.shadowColor = 'white';
    ctx.shadowBlur = 5 * u;
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2 + (rand() - 0.5) * 0.1;
      const long = (i % 2 === 0 ? 116 : 78) * u * (0.85 + rand() * 0.15);
      ctx.save();
      ctx.rotate(a);
      ctx.globalAlpha = 0.6 + rand() * 0.3;
      ctx.beginPath();
      ctx.moveTo(26 * u, -7 * u);
      ctx.lineTo(long, 0);
      ctx.lineTo(26 * u, 7 * u);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  });

  inCell(DECAL.stardust, () => {
    ctx.shadowColor = 'white';
    ctx.shadowBlur = 4 * u;
    for (let i = 0; i < 34; i++) {
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * 110 * u;
      const x = Math.cos(a) * d;
      const y = Math.sin(a) * d;
      const r = (2 + rand() * (i < 8 ? 9 : 4)) * u;
      ctx.globalAlpha = 0.5 + rand() * 0.5;
      ctx.beginPath();
      ctx.moveTo(x - r * 2.2, y);
      ctx.lineTo(x, y - r * 0.5);
      ctx.lineTo(x + r * 2.2, y);
      ctx.lineTo(x, y + r * 0.5);
      ctx.closePath();
      ctx.moveTo(x, y - r * 2.2);
      ctx.lineTo(x + r * 0.5, y);
      ctx.lineTo(x, y + r * 2.2);
      ctx.lineTo(x - r * 0.5, y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  });

  return finish(canvas);
}
