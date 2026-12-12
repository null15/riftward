import {
  BoxGeometry,
  type Camera,
  Color,
  CylinderGeometry,
  DynamicDrawUsage,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  type Scene,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Effects, Pool, ribbonMatrix, type SparkStyle } from './effects';
import { fxCount } from './fx/debug';
import { createLayer, disposeLayer, flushLayer, type Layer, pushInstance } from './fx/layers';
import { ATLAS_COLS, ATLAS_ROWS, SHAPE, type ShapeId, streakTexture } from './fxTextures';

/**
 * Projectiles: what a hero's attack or spell sends flying from her hands to the target. Every hero whose
 * blow lands cells away launches something you can follow: a crescent wind blade, a sword wave, a ground
 * shock, a tracer, ball lightning, a void orb, a star lance, a spinning sun-hammer, an arrow, a thrown
 * shield, a falling comet or a rail shot. The sim has already dealt the damage; a projectile only carries
 * the hit's feedback (its payload) to the moment it lands. A shot without a payload is only a picture (an
 * arrow of a rain, a comet of a starfall) and may carry its own `impact`.
 *
 * Everything is drawn from five instanced meshes with fixed pools, so a wave at full speed allocates
 * nothing per frame: trails and heads each twice, once in her colour with normal blending (so the shape
 * keeps its hue over a bright road) and once as an additive hot core on top, plus the gold hammers. The
 * heads come from the effects' sprite atlas.
 */

export type ShotKind = 'crescent' | 'cleave' | 'quake' | 'tracer' | 'spark' | 'orb' | 'lance' | 'hammer' | 'arrow' | 'shield' | 'comet' | 'rail';

export interface ShotStyle {
  kind: ShotKind;
  /** Flight speed in world units per second, before the flight time is clamped. */
  speed: number;
  /** Head size in world units. */
  size: number;
  /** Height of the lob at mid-flight, in world units. */
  arc: number;
  /** Trail length in world units. */
  trail: number;
  /** Speeds up along the way, as a thing dropped from the sky does. */
  fall?: boolean;
  /** Flight time in seconds, in place of the time from speed and the flight limits. */
  flight?: number;
  /** For a shot without a payload: what it does where it lands. */
  impact?: (at: Vector3, from: Vector3, color: Color) => void;
}

export interface Projectiles<P> {
  /**
   * Sends one projectile from `from` to `to`. While `target` is alive the projectile follows it; once it
   * is gone the projectile flies on to the last place it was. `scale` enlarges it (spells use about 1.8);
   * `flight` sets its flight time in seconds, in place of the style's.
   */
  launch(style: ShotStyle, from: Vector3, to: Vector3, target: number, color: Color, crit: boolean, payload: P, scale?: number, flight?: number): void;
  /** Advances every projectile. `locate` gives a living enemy's body position, or false once it is gone. */
  update(dt: number, camera: Camera, locate: (enemyId: number, out: Vector3) => boolean): void;
  dispose(): void;
}

/** Flight time limits in seconds: short enough to feel instant at the hero's speed, long enough to follow. */
export const MIN_FLIGHT = 0.1;
export const MAX_FLIGHT = 0.3;
const MAX_SHOTS = 320;
const MAX_HEADS = MAX_SHOTS * 2;
const MAX_TRAILS = MAX_SHOTS * 4;
const MAX_HAMMERS = 48;
/** A lance or rail runs on past its target for this long, as the pierce does. */
const OVERSHOOT = 0.09;
/** Sparks a comet sheds as it falls. */
const COMET_DUST: SparkStyle = { life: 0.35, width: 0.07, stretch: 0.04, gravity: 14, drag: 1.5, bounce: 0.3, up: 0.4, spread: 0 };

interface Shot<P> {
  style: ShotStyle;
  from: Vector3;
  to: Vector3;
  pos: Vector3;
  dir: Vector3;
  color: Color;
  /** The head: her colour, lifted. */
  hot: Color;
  /** Thin hot lines: near white with a tint of her colour. */
  core: Color;
  scale: number;
  crit: boolean;
  target: number;
  age: number;
  life: number;
  /** Seconds since the last trail particle. */
  emit: number;
  spin: number;
  landed: boolean;
  payload: P | null;
}

export function createProjectiles<P>(
  scene: Scene,
  effects: Effects,
  quality: 'high' | 'low',
  /** Called once per projectile when it reaches its target, with where it landed and where it came from. */
  land: (payload: P, at: Vector3, from: Vector3, style: ShotStyle, crit: boolean) => void,
): Projectiles<P> {
  const owned: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(resource: T): T => {
    owned.push(resource);
    return resource;
  };

  // Layers of camera-facing quads: her colour painted with normal blending (additive light alone washes out
  // to white on the pale road), then the hot cores added on top.
  const atlasGrid = { cols: ATLAS_COLS, rows: ATLAS_ROWS };
  const streak = own(streakTexture());
  const trailPaint = createLayer('trail', streak, 'normal', MAX_TRAILS, null, 3, new PlaneGeometry(1, 1));
  const headPaint = createLayer('head', effects.atlas, 'normal', MAX_HEADS, atlasGrid, 4, new PlaneGeometry(1, 1));
  const trailLight = createLayer('trail', streak, 'add', MAX_TRAILS, null, 5, new PlaneGeometry(1, 1));
  const headLight = createLayer('head', effects.atlas, 'add', MAX_HEADS, atlasGrid, 6, new PlaneGeometry(1, 1));
  const layers: Layer[] = [trailPaint, headPaint, trailLight, headLight];
  // Aurel's sun-hammer: a real little hammer, lit by the sun, glowing gold.
  const handle = new CylinderGeometry(0.05, 0.06, 0.72, 6);
  const head = new BoxGeometry(0.46, 0.24, 0.26).translate(0, 0.36, 0);
  const hammerGeometry = own(mergeGeometries([handle, head])!);
  handle.dispose();
  head.dispose();
  const hammers = new InstancedMesh(
    hammerGeometry,
    own(new MeshStandardMaterial({ color: '#ffe7a3', emissive: '#ffae38', emissiveIntensity: 1.1, metalness: 0.55, roughness: 0.35 })),
    MAX_HAMMERS,
  );
  for (const l of layers) scene.add(l.mesh);
  hammers.instanceMatrix.setUsage(DynamicDrawUsage);
  hammers.frustumCulled = false;
  hammers.count = 0;
  scene.add(hammers);

  const v3 = (): Vector3 => new Vector3();
  const shots = new Pool<Shot<P>>(MAX_SHOTS, () => ({
    style: { kind: 'orb', speed: 1, size: 1, arc: 0, trail: 0 },
    from: v3(),
    to: v3(),
    pos: v3(),
    dir: v3(),
    color: new Color(),
    hot: new Color(),
    core: new Color(),
    scale: 1,
    crit: false,
    target: 0,
    age: 0,
    life: 1,
    emit: 0,
    spin: 0,
    landed: false,
    payload: null,
  }));
  const white = new Color('#ffffff');
  const lite = quality === 'low';

  // Scratch values.
  const m = new Matrix4();
  const q = new Quaternion();
  const roll = new Quaternion();
  const zAxis = new Vector3(0, 0, 1);
  const up = new Vector3(0, 1, 0);
  const side = new Vector3();
  const view = new Vector3();
  const camRight = new Vector3();
  const camUp = new Vector3();
  const scale = new Vector3();
  const tail = new Vector3();
  const a = new Vector3();
  const b = new Vector3();
  const live = new Vector3();
  const tint = new Color();
  let nHammers = 0;

  function drawHead(into: Layer, at: Vector3, shape: ShapeId, width: number, height: number, angle: number, color: Color, camera: Camera, opacity = 1): void {
    if (into.count >= into.max) return;
    roll.setFromAxisAngle(zAxis, angle);
    q.copy(camera.quaternion).multiply(roll);
    pushInstance(into, m.compose(at, q, scale.set(width, height, 1)), color, opacity, shape);
  }
  function drawTrail(into: Layer, from: Vector3, to: Vector3, width: number, color: Color, opacity = 1): void {
    if (into.count >= into.max || !ribbonMatrix(from, to, width, view, m)) return;
    pushInstance(into, m, color, opacity);
  }
  /** The in-screen angle of a world direction, for turning a head along its flight. */
  const screenAngle = (dir: Vector3): number => Math.atan2(dir.dot(camUp), dir.dot(camRight));

  /** Where a shot is at flight progress t (0..1): along the line, lifted by its lob. A falling shot speeds up. */
  function place(s: Shot<P>, t: number, out: Vector3): Vector3 {
    out.lerpVectors(s.from, s.to, s.style.fall && t < 1 ? t * (0.35 + 0.65 * t) : t);
    out.y += Math.sin(Math.PI * Math.min(1, t)) * s.style.arc * s.scale;
    return out;
  }

  function finish(s: Shot<P>): void {
    if (s.landed) return;
    s.landed = true;
    const payload = s.payload;
    s.payload = null;
    if (payload !== null) land(payload, s.to, s.from, s.style, s.crit);
    else s.style.impact?.(s.to, s.from, s.color);
  }

  const api: Projectiles<P> = {
    launch(style, from, to, target, color, crit, payload, scaleBy = 1, flight) {
      // A full pool lands its oldest shot at once rather than dropping a hit's feedback.
      if (shots.count >= MAX_SHOTS) {
        let oldest = 0;
        for (let i = 1; i < shots.count; i++) if (shots.items[i]!.age > shots.items[oldest]!.age) oldest = i;
        finish(shots.items[oldest]!);
        shots.free(oldest);
      }
      const s = shots.take();
      s.style = style;
      s.from.copy(from);
      s.to.copy(to);
      if (style.kind === 'quake') {
        // A ground shock runs along the ground from the hero's feet to the enemy's.
        s.from.y = 0.12;
        s.to.y = 0.12;
      }
      s.pos.copy(s.from);
      s.dir.subVectors(s.to, s.from).normalize();
      s.color.copy(color);
      // Effects draw without tone mapping, so a channel above 1 clips to white: the body is painted in her
      // colour as it is, the light on top is lifted towards white.
      s.hot.copy(color).lerp(white, 0.3).multiplyScalar(crit ? 1.4 : 1.15);
      s.core.copy(color).lerp(white, 0.6).multiplyScalar(crit ? 1.3 : 1.05);
      s.scale = scaleBy * (crit ? 1.25 : 1);
      s.crit = crit;
      s.target = target;
      s.age = 0;
      s.life = flight ?? style.flight ?? Math.min(MAX_FLIGHT, Math.max(MIN_FLIGHT, s.from.distanceTo(s.to) / style.speed));
      s.emit = 0;
      s.spin = Math.random() * Math.PI * 2;
      s.landed = false;
      s.payload = payload;
      // The release: a flash at the hands, brighter for a gun's muzzle. A drop from the sky has none.
      if (!style.fall) {
        tint.copy(s.hot).multiplyScalar(0.8);
        effects.glow(s.from, tint, (style.kind === 'tracer' || style.kind === 'rail' ? 0.9 : 0.6) * s.scale, style.kind === 'tracer' ? 0.07 : 0.1);
      }
    },

    update(dt, camera, locate) {
      view.setFromMatrixPosition(camera.matrixWorld);
      camRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
      camUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
      for (const l of layers) l.count = 0;
      nHammers = 0;

      for (let i = shots.count - 1; i >= 0; i--) {
        const s = shots.items[i]!;
        s.age += dt;
        if (!s.landed && locate(s.target, live)) {
          s.to.copy(live);
          if (s.style.kind === 'quake') s.to.y = 0.12;
        }
        if (!s.landed && s.age >= s.life) finish(s);
        const over = s.style.kind === 'lance' || s.style.kind === 'rail' ? OVERSHOOT : 0;
        if (s.landed && s.age >= s.life + over) {
          shots.free(i);
          continue;
        }
        const t = s.age / s.life;
        if (t <= 1) place(s, t, s.pos);
        else s.pos.copy(s.to).addScaledVector(s.dir, (t - 1) * s.from.distanceTo(s.to));
        // Direction of flight right now, for turning the head and laying the trail.
        place(s, Math.max(0, t - 0.05), a);
        s.dir.subVectors(s.pos, a);
        if (s.dir.lengthSq() < 1e-8) s.dir.subVectors(s.to, s.from);
        s.dir.normalize();
        const k = s.scale;
        const size = s.style.size * k;
        const angle = screenAngle(s.dir);
        const fade = t > 1 ? Math.max(0, 1 - (t - 1) / (OVERSHOOT / s.life)) : 1;
        tail.copy(s.pos).addScaledVector(s.dir, -Math.min(s.style.trail * k, s.from.distanceTo(s.pos)));
        s.emit += dt;
        const emitNow = s.emit > (lite ? 0.05 : 0.025);
        if (emitNow) s.emit = 0;

        switch (s.style.kind) {
          case 'crescent': {
            // A blade of wind in her green: a painted crescent with a hot edge, a soft wake and a thin bright line.
            drawTrail(trailPaint, tail, s.pos, 0.5 * k, s.color, 0.45 * fade);
            drawTrail(trailLight, a.copy(tail).lerp(s.pos, 0.4), s.pos, 0.1 * k, s.core, 0.8);
            drawHead(headPaint, s.pos, SHAPE.crescent, size, size * 1.15, angle, s.color, camera);
            drawHead(headLight, s.pos, SHAPE.crescent, size * 0.8, size * 0.9, angle, s.core, camera, 0.9);
            if (emitNow) {
              b.set((Math.random() - 0.5) * 2, Math.random() * 1.5, (Math.random() - 0.5) * 2);
              effects.glow(s.pos, s.hot, 0.22 * k, 0.25, -0.4, b);
            }
            break;
          }
          case 'cleave': {
            // A heavy sword wave: wider and thicker than a wind blade, shedding embers.
            drawTrail(trailPaint, tail, s.pos, 0.8 * k, s.color, 0.4);
            drawHead(headPaint, s.pos, SHAPE.cleave, size, size * 1.2, angle, s.color, camera);
            drawHead(headLight, s.pos, SHAPE.cleave, size * 0.8, size, angle, s.core, camera, 0.8);
            if (emitNow) {
              b.set((Math.random() - 0.5) * 2.5, 1 + Math.random() * 2, (Math.random() - 0.5) * 2.5);
              effects.glow(s.pos, s.hot, 0.18 * k, 0.3, -0.3, b);
            }
            break;
          }
          case 'quake': {
            // A shock running through the ground: a glowing crack under a rolling burst, throwing up rubble.
            drawTrail(trailPaint, tail, s.pos, 0.42 * k, s.color, 0.55);
            drawTrail(trailLight, a.copy(tail).lerp(s.pos, 0.5), s.pos, 0.09 * k, s.core, 0.8);
            b.copy(s.pos);
            b.y += 0.3 * k;
            drawHead(headPaint, b, SHAPE.cleave, size * 0.9, size * 0.8, Math.PI / 2, s.color, camera);
            drawHead(headLight, b, SHAPE.orb, size * 0.6, size * 0.45, 0, s.hot, camera, 0.8);
            if (emitNow) effects.debris(s.pos, tint.copy(s.color).multiplyScalar(0.4).lerp(white, 0.2), lite ? 1 : 2, 3.6, 0.1 * k);
            break;
          }
          case 'tracer': {
            // A bullet: a long thin streak in her gold with a white-hot head, gone in a blink.
            drawTrail(trailPaint, tail, s.pos, 0.16 * k, s.color, 0.7);
            drawTrail(trailLight, a.copy(tail).lerp(s.pos, 0.3), s.pos, 0.06 * k, s.core);
            drawHead(headLight, s.pos, SHAPE.tracer, size * 1.8, size * 0.55, angle, s.hot, camera);
            break;
          }
          case 'spark': {
            // Ball lightning: a crackling violet head that drags a jagged arc, redrawn every frame.
            drawTrail(trailPaint, tail, s.pos, 0.36 * k, s.color, 0.35);
            side.crossVectors(s.dir, up);
            if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
            side.normalize();
            a.copy(tail);
            for (let j = 1; j <= 3; j++) {
              b.lerpVectors(tail, s.pos, j / 3);
              if (j < 3) {
                b.addScaledVector(side, (Math.random() * 2 - 1) * 0.3 * k);
                b.y += (Math.random() * 2 - 1) * 0.2 * k;
              }
              drawTrail(trailLight, a, b, 0.07 * k, s.core);
              a.copy(b);
            }
            const turn = Math.random() * Math.PI * 2;
            drawHead(headPaint, s.pos, SHAPE.spark, size, size, turn, s.color, camera);
            drawHead(headLight, s.pos, SHAPE.spark, size * 0.75, size * 0.75, turn, s.core, camera, 0.8);
            break;
          }
          case 'orb': {
            // A void orb: a turning blue swirl round a hot core, lobbed, with a soft wake and drifting motes.
            s.spin += dt * 9;
            drawTrail(trailPaint, tail, s.pos, 0.55 * k, s.color, 0.45);
            drawHead(headPaint, s.pos, SHAPE.swirl, size, size, s.spin, s.color, camera);
            drawHead(headLight, s.pos, SHAPE.orb, size * 0.55, size * 0.55, 0, s.core, camera);
            if (emitNow) {
              b.set((Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 1.2);
              effects.glow(s.pos, s.hot, 0.3 * k, 0.35, -0.5, b);
            }
            break;
          }
          case 'lance': {
            // A lance of starlight: a long line with a star at its point; it runs on through the target.
            drawTrail(trailPaint, tail, s.pos, 0.3 * k, s.color, 0.55 * fade);
            drawTrail(trailLight, tail, s.pos, 0.09 * k, s.core, fade);
            drawHead(headLight, s.pos, SHAPE.tracer, size * 1.6, size * 0.5, angle, s.hot, camera, fade);
            s.spin += dt * 4;
            drawHead(headPaint, s.pos, SHAPE.star, size, size, s.spin, s.color, camera, fade);
            drawHead(headLight, s.pos, SHAPE.star, size * 0.7, size * 0.7, s.spin, s.core, camera, fade);
            break;
          }
          case 'hammer': {
            // The sun-hammer turns end over end inside a ring of sun, shedding embers.
            s.spin += dt * 20;
            drawTrail(trailPaint, tail, s.pos, 0.45 * k, s.color, 0.45);
            drawHead(headPaint, s.pos, SHAPE.sun, size * 1.4, size * 1.4, s.spin * 0.15, s.color, camera, 0.75);
            drawHead(headLight, s.pos, SHAPE.orb, size * 0.8, size * 0.8, 0, s.hot, camera, 0.6);
            if (nHammers < MAX_HAMMERS) {
              side.crossVectors(s.dir, up);
              if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
              side.normalize();
              q.setFromAxisAngle(side, s.spin);
              hammers.setMatrixAt(nHammers++, m.compose(s.pos, q, scale.setScalar(k * 1.1 * (s.style.size / 0.9))));
            }
            if (emitNow) {
              b.set((Math.random() - 0.5) * 2, 0.5 + Math.random() * 1.5, (Math.random() - 0.5) * 2);
              effects.glow(s.pos, s.hot, 0.2 * k, 0.4, -0.3, b);
            }
            break;
          }
          case 'arrow': {
            // An arrow in her colour along its flight, a thin bright wake and a few motes shed behind.
            drawTrail(trailPaint, tail, s.pos, 0.16 * k, s.color, 0.5);
            drawTrail(trailLight, a.copy(tail).lerp(s.pos, 0.45), s.pos, 0.05 * k, s.core, 0.8);
            drawHead(headPaint, s.pos, SHAPE.arrow, size * 1.7, size * 0.6, angle, s.color, camera);
            drawHead(headLight, s.pos, SHAPE.arrow, size * 1.5, size * 0.42, angle, s.core, camera, 0.75);
            if (emitNow && k > 1.2) {
              b.set((Math.random() - 0.5) * 0.8, Math.random() * 0.6, (Math.random() - 0.5) * 0.8);
              effects.glow(s.pos, s.hot, 0.22 * k, 0.3, -0.3, b);
            }
            break;
          }
          case 'shield': {
            // A thrown shield turning flat over and over, a wide wake behind it.
            s.spin += dt * 16;
            drawTrail(trailPaint, tail, s.pos, 0.7 * k, s.color, 0.35);
            drawHead(headPaint, s.pos, SHAPE.shield, size, size * (0.55 + 0.45 * Math.abs(Math.cos(s.spin))), s.spin * 0.25, s.color, camera);
            drawHead(headLight, s.pos, SHAPE.shield, size * 0.85, size * 0.85 * (0.55 + 0.45 * Math.abs(Math.cos(s.spin))), s.spin * 0.25, s.core, camera, 0.7);
            break;
          }
          case 'comet': {
            // A falling star: a white-hot head with a long fat tail, shedding sparks that fall away.
            drawTrail(trailPaint, tail, s.pos, 0.6 * k, s.color, 0.5);
            drawTrail(trailLight, a.copy(tail).lerp(s.pos, 0.3), s.pos, 0.22 * k, s.core, 0.9);
            drawHead(headPaint, s.pos, SHAPE.orb, size * 1.2, size * 1.2, 0, s.color, camera, 0.8);
            s.spin += dt * 6;
            drawHead(headLight, s.pos, SHAPE.star, size * 1.1, size * 1.1, s.spin, s.core, camera);
            if (emitNow) effects.sparks(s.pos, s.hot, 1, 3, COMET_DUST);
            break;
          }
          case 'rail': {
            // A rail shot: a straight bar of light from the muzzle that thins as it goes, a glint at its head.
            drawTrail(trailPaint, s.from, s.pos, 0.34 * k * fade, s.color, 0.6 * fade);
            drawTrail(trailLight, s.from, s.pos, 0.12 * k, s.core, fade);
            drawHead(headLight, s.pos, SHAPE.flare, size * 2.2, size * 0.9, angle, s.hot, camera, fade);
            break;
          }
        }
      }

      for (const l of layers) flushLayer(l);
      hammers.count = nHammers;
      hammers.visible = nHammers > 0;
      if (nHammers > 0) hammers.instanceMatrix.needsUpdate = true;
      fxCount('shots', shots.count);
    },

    dispose() {
      for (const l of layers) disposeLayer(l);
      scene.remove(hammers);
      hammers.dispose();
      for (const resource of owned) resource.dispose();
    },
  };
  return api;
}
