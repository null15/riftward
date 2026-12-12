import {
  AdditiveBlending,
  type CanvasTexture,
  Color,
  DynamicDrawUsage,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  Quaternion,
  type Camera,
  type Scene,
  Vector3,
} from 'three';
import type { AttackFx } from '@/sim';
import { sigilTexture, streakTexture } from './fxTextures';
import { glowTexture, ringGlowTexture } from './procedural';

/**
 * Combat effects in world space: strikes, impacts, shock rings, rune circles, light columns and death
 * bursts. Everything is drawn with a few instanced meshes (glow sprites, ribbons, ground rings, rune
 * circles, shards) that never cast shadows, so the cost stays flat however busy a wave gets. The effects
 * only show what the sim already decided. Projectiles in flight live in projectiles.ts and call in here
 * when they land.
 */
export interface Effects {
  /**
   * The look of a basic attack landing on its target at `to`, arriving from `from` (the hero's hands):
   * a curved cut for slash, a cut and a shock ring for smash, a puff for shot, a flare for beam, a
   * crackle for lightning, a burst for orb. Nothing here travels: the projectile has already flown.
   */
  strike(kind: AttackFx, from: Vector3, to: Vector3, color: Color, crit: boolean): void;
  /** A lightning arc between two points, for chain hits. */
  arc(from: Vector3, to: Vector3, color: Color): void;
  /** A small flash where something hit. */
  spark(at: Vector3, color: Color, size: number): void;
  /** A ring that runs out along the ground from `at` to `radius` world units. */
  ring(at: Vector3, color: Color, radius: number, life?: number): void;
  /** An enemy dies: a flash, a ring and shards in its colour. `size` is the enemy's scale. */
  burst(at: Vector3, color: Color, size: number): void;
  /** Light rising around a hero, for a level up or a cast. */
  rise(at: Vector3, color: Color): void;
  /** One glow sprite. `grow` is added to the size per second; `vel` moves it. The colour is used as given. */
  glow(at: Vector3, color: Color, size: number, life: number, grow?: number, vel?: Vector3): void;
  /** One ribbon of light from a to b that faces the camera. `delay` holds it back. The colour is used as given. */
  streak(a: Vector3, b: Vector3, color: Color, width: number, life: number, delay?: number): void;
  /** A rune circle on the ground that turns and grows from 60% to `radius` world units, then fades. */
  sigil(at: Vector3, color: Color, radius: number, life: number, spin?: number): void;
  /** Shards thrown up from `at`: rubble for a ground shock, splinters of light for an impact. */
  debris(at: Vector3, color: Color, count: number, speed: number, size: number): void;
  /** A column of light standing on `at`, `height` tall, that thins as it fades. */
  column(at: Vector3, color: Color, height: number, width: number, life: number): void;
  /** Advances and draws every effect. */
  update(dt: number, camera: Camera): void;
  dispose(): void;
}

/**
 * Sets `out` to the matrix of a unit quad stretched from a to b and turned about that axis to face
 * `view` (the camera position), `width` wide. Shared with the projectile trails.
 */
export function ribbonMatrix(a: Vector3, b: Vector3, width: number, view: Vector3, out: Matrix4): boolean {
  axisX.subVectors(b, a);
  const length = axisX.length();
  if (length < 1e-4) return false;
  axisX.divideScalar(length);
  mid.addVectors(a, b).multiplyScalar(0.5);
  // Y = toCamera x X and Z = X x Y: a right-handed basis whose face points at the camera.
  axisY.crossVectors(toView.subVectors(view, mid), axisX);
  if (axisY.lengthSq() < 1e-8) axisY.set(0, 1, 0);
  axisY.normalize();
  axisZ.crossVectors(axisX, axisY);
  out.makeBasis(axisX.multiplyScalar(length), axisY.multiplyScalar(width), axisZ).setPosition(mid);
  return true;
}
const axisX = new Vector3();
const axisY = new Vector3();
const axisZ = new Vector3();
const mid = new Vector3();
const toView = new Vector3();

const MAX_GLOWS = 768;
const MAX_RIBBONS = 640;
const MAX_RINGS = 128;
const MAX_SIGILS = 32;
const MAX_SHARDS = 600;
const GRAVITY = 22;
/** Ground rings sit this high above the road so the kerb never hides them. */
const RING_Y = 0.1;

interface Glow {
  pos: Vector3;
  vel: Vector3;
  color: Color;
  size: number;
  grow: number;
  age: number;
  life: number;
}
interface Ribbon {
  a: Vector3;
  b: Vector3;
  color: Color;
  width: number;
  age: number;
  life: number;
  /** Seconds before it shows, so a slash sweeps instead of appearing whole. */
  delay: number;
}
interface Ring {
  pos: Vector3;
  color: Color;
  radius: number;
  age: number;
  life: number;
}
interface Shard {
  pos: Vector3;
  vel: Vector3;
  spin: Vector3;
  rot: Quaternion;
  color: Color;
  size: number;
  age: number;
  life: number;
}
interface Sigil {
  pos: Vector3;
  color: Color;
  radius: number;
  spin: number;
  angle: number;
  age: number;
  life: number;
}

/** A fixed pool: records are made once and recycled, so a long wave allocates nothing. */
export class Pool<T> {
  readonly items: T[] = [];
  count = 0;
  /** Where a full pool overwrites next. It turns, so a burst of effects replaces many old ones rather than one slot. */
  private cursor = 0;
  constructor(
    private readonly max: number,
    private readonly make: () => T,
  ) {}
  /** The next free record, or, when the pool is full, a live one taken in turn. */
  take(): T {
    if (this.count < this.max) {
      if (this.items.length === this.count) this.items.push(this.make());
      return this.items[this.count++]!;
    }
    this.cursor = (this.cursor + 1) % this.max;
    return this.items[this.cursor]!;
  }
  /** Frees record i by swapping the last live record into its place. */
  free(i: number): void {
    const last = this.count - 1;
    const item = this.items[i]!;
    this.items[i] = this.items[last]!;
    this.items[last] = item;
    this.count--;
  }
}

export const additive = (map: CanvasTexture): MeshBasicMaterial =>
  new MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false });

export function createEffects(scene: Scene, quality: 'high' | 'low'): Effects {
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(resource: T): T => {
    disposables.push(resource);
    return resource;
  };
  const instanced = (geometry: PlaneGeometry | OctahedronGeometry, material: MeshBasicMaterial, max: number, order: number): InstancedMesh => {
    const mesh = new InstancedMesh(track(geometry), track(material), max);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.setColorAt(0, new Color());
    mesh.instanceColor!.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.renderOrder = order;
    scene.add(mesh);
    return mesh;
  };

  const groundQuad = (): PlaneGeometry => new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const glowMesh = instanced(new PlaneGeometry(1, 1), additive(track(glowTexture(64))), MAX_GLOWS, 4);
  const ribbonMesh = instanced(new PlaneGeometry(1, 1), additive(track(streakTexture())), MAX_RIBBONS, 3);
  // The ring texture's line sits at 0.8 of the half size, so a plane of size 2.5 r draws the line at radius r.
  const ringMesh = instanced(groundQuad(), additive(track(ringGlowTexture(128, 0.8, 0.07, 0.18))), MAX_RINGS, 2);
  // The sigil's outer ring sits at 0.92 of the half size, so a plane of size 2.17 r draws it at radius r.
  const sigilMesh = instanced(groundQuad(), additive(track(sigilTexture(quality === 'high' ? 256 : 128))), MAX_SIGILS, 2);
  const shardMesh = instanced(new OctahedronGeometry(1, 0), new MeshBasicMaterial({ toneMapped: false }), MAX_SHARDS, 1);
  const meshes = [glowMesh, ribbonMesh, ringMesh, sigilMesh, shardMesh];

  const v3 = (): Vector3 => new Vector3();
  const glows = new Pool<Glow>(MAX_GLOWS, () => ({ pos: v3(), vel: v3(), color: new Color(), size: 1, grow: 0, age: 0, life: 1 }));
  const ribbons = new Pool<Ribbon>(MAX_RIBBONS, () => ({ a: v3(), b: v3(), color: new Color(), width: 1, age: 0, life: 1, delay: 0 }));
  const rings = new Pool<Ring>(MAX_RINGS, () => ({ pos: v3(), color: new Color(), radius: 1, age: 0, life: 1 }));
  const sigils = new Pool<Sigil>(MAX_SIGILS, () => ({ pos: v3(), color: new Color(), radius: 1, spin: 0, angle: 0, age: 0, life: 1 }));
  const shards = new Pool<Shard>(MAX_SHARDS, () => ({ pos: v3(), vel: v3(), spin: v3(), rot: new Quaternion(), color: new Color(), size: 1, age: 0, life: 1 }));

  const shardCount = quality === 'high' ? 12 : 6;
  const white = new Color('#ffffff');

  function glow(at: Vector3, color: Color, size: number, life: number, grow = 0, vel?: Vector3): void {
    const g = glows.take();
    g.pos.copy(at);
    if (vel) g.vel.copy(vel);
    else g.vel.set(0, 0, 0);
    g.color.copy(color);
    g.size = size;
    g.grow = grow;
    g.age = 0;
    g.life = life;
  }
  function ribbon(a: Vector3, b: Vector3, color: Color, width: number, life: number, delay = 0): void {
    const r = ribbons.take();
    r.a.copy(a);
    r.b.copy(b);
    r.color.copy(color);
    r.width = width;
    r.age = 0;
    r.life = life;
    r.delay = delay;
  }

  // Scratch values, so the per-frame code allocates nothing.
  const p = new Vector3();
  const q = new Vector3();
  const dir = new Vector3();
  const side = new Vector3();
  const up = new Vector3(0, 1, 0);
  const tilt = new Vector3();
  const across = new Vector3();
  const tint = new Color();
  const hot = new Color();
  const m = new Matrix4();
  const scale = new Vector3();
  const spin = new Quaternion();
  const none = new Quaternion();
  const view = new Vector3();

  /** A curved cut across the target: an arc of short ribbons that sweeps in about 50 ms and tapers at both ends. */
  function slash(from: Vector3, to: Vector3, color: Color, crit: boolean, size = 1): void {
    dir.subVectors(to, from).setY(0);
    if (dir.lengthSq() < 1e-6) dir.set(1, 0, 0);
    dir.normalize();
    side.set(-dir.z, 0, dir.x);
    // The cut runs across the line of attack at a random slant, so fast cuts do not stack on one stroke.
    const slant = (Math.random() - 0.5) * 1.6;
    tilt.copy(up).multiplyScalar(Math.cos(slant)).addScaledVector(side, Math.sin(slant));
    across.copy(side).multiplyScalar(Math.cos(slant)).addScaledVector(up, -Math.sin(slant));
    const radius = (crit ? 1.25 : 0.95) * size;
    const segments = 7;
    const start = 2.6;
    const end = 0.2;
    hot.copy(color).lerp(white, 0.45).multiplyScalar(crit ? 2.2 : 1.6);
    for (let i = 0; i < segments; i++) {
      const t0 = i / segments;
      const t1 = (i + 1) / segments;
      const a0 = start + (end - start) * t0;
      const a1 = start + (end - start) * t1;
      p.copy(to).addScaledVector(dir, -0.25).addScaledVector(across, Math.cos(a0) * radius).addScaledVector(tilt, Math.sin(a0) * radius * 0.8);
      q.copy(to).addScaledVector(dir, -0.25).addScaledVector(across, Math.cos(a1) * radius).addScaledVector(tilt, Math.sin(a1) * radius * 0.8);
      const taper = Math.sin(Math.PI * (t0 + t1) * 0.5);
      ribbon(p, q, hot, (crit ? 0.42 : 0.3) * size * (0.35 + 0.65 * taper), 0.16, t0 * 0.05);
    }
    glow(to, hot, (crit ? 1.6 : 1.0) * size, 0.12);
  }

  /** A jagged arc: a few kinked segments with a soft wide pass under a bright thin one. */
  function arc(from: Vector3, to: Vector3, color: Color): void {
    const kinks = 5;
    dir.subVectors(to, from);
    const length = dir.length();
    side.crossVectors(dir, up);
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
    side.normalize();
    const jitter = Math.min(0.45, length * 0.12);
    hot.copy(color).lerp(white, 0.5).multiplyScalar(1.8);
    p.copy(from);
    for (let i = 1; i <= kinks; i++) {
      q.lerpVectors(from, to, i / kinks);
      if (i < kinks) {
        q.addScaledVector(side, (Math.random() * 2 - 1) * jitter);
        q.y += (Math.random() * 2 - 1) * jitter * 0.6;
      }
      ribbon(p, q, color, 0.4, 0.14);
      ribbon(p, q, hot, 0.12, 0.14);
      p.copy(q);
    }
    glow(to, hot, 0.9, 0.1);
  }

  function debris(at: Vector3, color: Color, count: number, speed: number, size: number): void {
    for (let i = 0; i < count; i++) {
      const s = shards.take();
      const angle = Math.random() * Math.PI * 2;
      const out = speed * (0.4 + Math.random() * 0.6);
      s.pos.copy(at);
      s.vel.set(Math.cos(angle) * out, speed * (0.8 + Math.random() * 0.9), Math.sin(angle) * out);
      s.spin.set(Math.random() * 14 - 7, Math.random() * 14 - 7, Math.random() * 14 - 7);
      s.rot.identity();
      s.color.copy(color).multiplyScalar(0.8 + Math.random() * 0.5);
      s.size = size * (0.6 + Math.random() * 0.8);
      s.age = 0;
      s.life = 0.35 + Math.random() * 0.3;
    }
  }

  const effects: Effects = {
    strike(kind, from, to, color, crit) {
      const boost = crit ? 1.5 : 1;
      switch (kind) {
        case 'slash':
          slash(from, to, color, crit);
          return;
        case 'smash': {
          slash(from, to, color, crit, 1.15);
          hot.copy(color).lerp(white, 0.3).multiplyScalar(1.4 * boost);
          p.copy(to).setY(RING_Y);
          effects.ring(p, hot, crit ? 1.6 : 1.1, 0.28);
          debris(p, tint.copy(color).multiplyScalar(0.55).lerp(white, 0.1), quality === 'high' ? 5 : 3, 3.5, 0.09);
          return;
        }
        case 'shot':
          hot.copy(color).lerp(white, 0.55).multiplyScalar(1.8 * boost);
          glow(to, hot, crit ? 1.3 : 0.8, 0.12, 2);
          debris(to, hot, quality === 'high' ? 4 : 2, 3, 0.05);
          return;
        case 'beam':
          hot.copy(color).lerp(white, 0.6).multiplyScalar(1.8 * boost);
          glow(to, hot, crit ? 1.6 : 1.1, 0.16, 3);
          dir.subVectors(to, from).normalize();
          side.crossVectors(dir, up).normalize();
          // A short cross flare at the point of entry.
          ribbon(p.copy(to).addScaledVector(side, -0.6), q.copy(to).addScaledVector(side, 0.6), hot, 0.16, 0.12);
          return;
        case 'lightning':
          hot.copy(color).lerp(white, 0.5).multiplyScalar(1.8 * boost);
          glow(to, hot, crit ? 1.4 : 0.95, 0.12, 2);
          for (let i = 0; i < 3; i++) {
            const angle = Math.random() * Math.PI * 2;
            q.set(to.x + Math.cos(angle) * 0.7, to.y + (Math.random() - 0.3) * 0.7, to.z + Math.sin(angle) * 0.7);
            ribbon(to, q, hot, 0.08, 0.09);
          }
          return;
        case 'orb':
          hot.copy(color).lerp(white, 0.35).multiplyScalar(1.6 * boost);
          glow(to, hot, crit ? 2.0 : 1.4, 0.2, 3);
          effects.ring(p.copy(to).setY(RING_Y), hot, crit ? 1.3 : 0.9, 0.3);
          return;
      }
    },

    arc,

    spark(at, color, size) {
      hot.copy(color).lerp(white, 0.4).multiplyScalar(1.6);
      glow(at, hot, size, 0.14, size * 2);
    },

    ring(at, color, radius, life = 0.35) {
      const r = rings.take();
      r.pos.copy(at).setY(RING_Y);
      r.color.copy(color);
      r.radius = radius;
      r.age = 0;
      r.life = life;
    },

    burst(at, color, size) {
      hot.copy(color).lerp(white, 0.5).multiplyScalar(1.8);
      glow(at, hot, 1.8 * size, 0.18, 3 * size);
      effects.ring(at, hot, 1.4 * size, 0.4);
      const n = Math.round(shardCount * Math.min(2, Math.max(0.7, size)));
      for (let i = 0; i < n; i++) {
        const s = shards.take();
        const angle = Math.random() * Math.PI * 2;
        const out = (2.5 + Math.random() * 3.5) * Math.sqrt(size);
        s.pos.copy(at);
        s.vel.set(Math.cos(angle) * out, 4 + Math.random() * 5, Math.sin(angle) * out);
        s.spin.set(Math.random() * 14 - 7, Math.random() * 14 - 7, Math.random() * 14 - 7);
        s.rot.identity();
        s.color.copy(color).multiplyScalar(0.8 + Math.random() * 0.5);
        s.size = (0.1 + Math.random() * 0.12) * Math.sqrt(size);
        s.age = 0;
        s.life = 0.45 + Math.random() * 0.3;
      }
    },

    rise(at, color) {
      hot.copy(color).lerp(white, 0.4).multiplyScalar(1.5);
      effects.ring(p.copy(at), hot, 1.0, 0.5);
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        q.set(at.x + Math.cos(angle) * 0.7, at.y + 0.2, at.z + Math.sin(angle) * 0.7);
        glow(q, hot, 0.5, 0.7, -0.3, dir.set(0, 3 + Math.random(), 0));
      }
    },

    glow,
    streak: ribbon,

    sigil(at, color, radius, life, turn = 1.2) {
      const s = sigils.take();
      s.pos.copy(at);
      s.color.copy(color);
      s.radius = radius;
      s.spin = turn;
      s.angle = Math.random() * Math.PI * 2;
      s.age = 0;
      s.life = life;
    },

    debris,

    column(at, color, height, width, life) {
      q.copy(at);
      q.y += height;
      ribbon(at, q, color, width, life);
      tint.copy(color).lerp(white, 0.6);
      ribbon(at, q, tint, width * 0.3, life * 0.8);
    },

    update(dt, camera) {
      view.setFromMatrixPosition(camera.matrixWorld);

      let n = 0;
      for (let i = glows.count - 1; i >= 0; i--) {
        const g = glows.items[i]!;
        g.age += dt;
        if (g.age >= g.life) {
          glows.free(i);
          continue;
        }
        g.pos.addScaledVector(g.vel, dt);
        const k = g.age / g.life;
        const size = Math.max(0.01, g.size + g.grow * g.age);
        glowMesh.setMatrixAt(n, m.compose(g.pos, camera.quaternion, scale.set(size, size, size)));
        glowMesh.setColorAt(n, tint.copy(g.color).multiplyScalar(1 - k * k));
        n++;
      }
      glowMesh.count = n;

      n = 0;
      for (let i = ribbons.count - 1; i >= 0; i--) {
        const r = ribbons.items[i]!;
        r.age += dt;
        if (r.age >= r.life + r.delay) {
          ribbons.free(i);
          continue;
        }
        if (r.age < r.delay) continue;
        const k = (r.age - r.delay) / r.life;
        if (!ribbonMatrix(r.a, r.b, r.width * (1 - 0.5 * k), view, m)) continue;
        ribbonMesh.setMatrixAt(n, m);
        ribbonMesh.setColorAt(n, tint.copy(r.color).multiplyScalar(1 - k));
        n++;
      }
      ribbonMesh.count = n;

      n = 0;
      for (let i = rings.count - 1; i >= 0; i--) {
        const r = rings.items[i]!;
        r.age += dt;
        if (r.age >= r.life) {
          rings.free(i);
          continue;
        }
        const k = r.age / r.life;
        // Out fast, then fade: the ring reaches 80% of its radius in the first third of its life.
        const reach = 1 - (1 - k) ** 3;
        const size = Math.max(0.05, r.radius * reach * 2.5);
        ringMesh.setMatrixAt(n, m.compose(r.pos, none, scale.set(size, 1, size)));
        ringMesh.setColorAt(n, tint.copy(r.color).multiplyScalar(1 - k));
        n++;
      }
      ringMesh.count = n;

      n = 0;
      for (let i = sigils.count - 1; i >= 0; i--) {
        const s = sigils.items[i]!;
        s.age += dt;
        if (s.age >= s.life) {
          sigils.free(i);
          continue;
        }
        const k = s.age / s.life;
        s.angle += s.spin * dt;
        // Opens fast to full size, holds, and fades over the last third.
        const open = 0.6 + 0.4 * (1 - (1 - Math.min(1, k * 4)) ** 3);
        const fade = k < 0.66 ? Math.min(1, k * 8) : 1 - (k - 0.66) / 0.34;
        const size = s.radius * open * 2.17;
        spin.setFromAxisAngle(up, s.angle);
        sigilMesh.setMatrixAt(n, m.compose(s.pos, spin, scale.set(size, 1, size)));
        sigilMesh.setColorAt(n, tint.copy(s.color).multiplyScalar(fade));
        n++;
      }
      sigilMesh.count = n;

      n = 0;
      for (let i = shards.count - 1; i >= 0; i--) {
        const s = shards.items[i]!;
        s.age += dt;
        if (s.age >= s.life) {
          shards.free(i);
          continue;
        }
        s.vel.y -= GRAVITY * dt;
        s.pos.addScaledVector(s.vel, dt);
        if (s.pos.y < 0.05) {
          s.pos.y = 0.05;
          s.vel.y *= -0.3;
          s.vel.x *= 0.6;
          s.vel.z *= 0.6;
        }
        spin.setFromAxisAngle(q.copy(s.spin).normalize(), s.spin.length() * dt);
        s.rot.multiply(spin);
        const k = s.age / s.life;
        const size = s.size * (1 - k * k);
        shardMesh.setMatrixAt(n, m.compose(s.pos, s.rot, scale.set(size, size * 1.6, size)));
        shardMesh.setColorAt(n, s.color);
        n++;
      }
      shardMesh.count = n;

      for (const mesh of meshes) {
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor!.needsUpdate = true;
      }
    },

    dispose() {
      for (const mesh of meshes) {
        scene.remove(mesh);
        mesh.dispose();
      }
      for (const d of disposables) d.dispose();
    },
  };
  return effects;
}
