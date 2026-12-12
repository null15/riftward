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

/** Cells of the projectile atlas: four across, two down. Each shape points along +x (right). */
export const SHAPE = {
  orb: 0,
  crescent: 1,
  tracer: 2,
  star: 3,
  swirl: 4,
  spark: 5,
  sun: 6,
  cleave: 7,
} as const;
export type ShapeId = (typeof SHAPE)[keyof typeof SHAPE];
export const ATLAS_COLS = 4;
export const ATLAS_ROWS = 2;

/** UV offset of an atlas cell, for a texture with flipY (canvas row 0 is the top of the texture). */
export function atlasOffset(cell: number, out: { x: number; y: number }): void {
  const col = cell % ATLAS_COLS;
  const row = Math.floor(cell / ATLAS_COLS);
  out.x = col / ATLAS_COLS;
  out.y = (ATLAS_ROWS - 1 - row) / ATLAS_ROWS;
}

/**
 * Projectile heads, one per atlas cell: a hot orb, a crescent wind blade, a tracer, a four-point star, a
 * swirl, a crackling spark ball, a sun with rays and a heavy cleave. White on black-free transparency,
 * with a soft halo baked in so one quad reads as core plus glow.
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

  return finish(canvas);
}

/**
 * A rune circle for the ground under a caster: an outer double ring, a ring of tick marks and small
 * glyph strokes, and a star polygon inside. White lines with a soft glow, for additive drawing on a
 * quad whose half width is 1 (the outer ring sits at 0.92).
 */
export function sigilTexture(size = 256): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;
  const u = size / 256;
  ctx.translate(c, c);
  ctx.strokeStyle = 'white';
  ctx.fillStyle = 'white';
  ctx.shadowColor = 'white';
  ctx.shadowBlur = 6 * u;
  const ring = (r: number, width: number, alpha: number): void => {
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width * u;
    ctx.beginPath();
    ctx.arc(0, 0, r * u, 0, Math.PI * 2);
    ctx.stroke();
  };
  ring(118, 4, 1);
  ring(108, 2, 0.8);
  // Ticks and glyphs between the two outer rings.
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 2 * u;
    ctx.beginPath();
    if (i % 4 === 0) {
      // A small glyph: a vertical stroke with a hook.
      ctx.moveTo(0, -104 * u);
      ctx.lineTo(0, -90 * u);
      ctx.lineTo(5 * u, -94 * u);
    } else {
      ctx.moveTo(0, -104 * u);
      ctx.lineTo(0, -98 * u);
    }
    ctx.stroke();
    ctx.restore();
  }
  ring(84, 2.5, 0.9);
  // A seven-point star polygon inside.
  ctx.globalAlpha = 0.75;
  ctx.lineWidth = 2.5 * u;
  ctx.beginPath();
  for (let i = 0; i <= 7; i++) {
    const a = ((i * 3) / 7) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * 82 * u;
    const y = Math.sin(a) * 82 * u;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ring(36, 3, 0.9);
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
  // A faint wash so the circle reads as light on the ground, not only lines.
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 118 * u);
  g.addColorStop(0, 'rgba(255,255,255,0.18)');
  g.addColorStop(0.8, 'rgba(255,255,255,0.08)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(-c, -c, size, size);
  return finish(canvas);
}
