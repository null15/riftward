import {
  AdditiveBlending,
  BackSide,
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  RingGeometry,
  SphereGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
  type Object3D,
  type Raycaster,
} from 'three';

/**
 * The Builder: the player's own unit on the map (owner, 2026-12-12: "Builder should have the focus fire
 * ability. All towers focus the unit the builder focus fire on. First initial builder can be a simple boring
 * stickman"; second playtest: "Builder should be able to move"). A plain chalk stickman with an ink outline.
 * It walks where the sim puts it (src/sim/builder.ts) with a simple gait, facing where it goes. Beside an
 * unfinished hero it works: it leans in and sketches her in the air with its chalk hand. When a focus-fire
 * order is given it turns, points at the enemy and a line runs from its hand to the target; a mark then hangs
 * over the focused enemy for as long as the order stands.
 */
export interface Builder {
  /** True when the ray hits the Builder: a generous invisible column around the figure. */
  pick(raycaster: Raycaster): boolean;
  setSelected(on: boolean): void;
  /**
   * Once per frame. `pose` is where the Builder stands (world units, on the ground) and what it does.
   * `target` is the focused enemy's body centre in world units and `top` the height above which the mark
   * hangs, or null without an order. `newOrder` is true on the frame an order is given.
   */
  update(dt: number, clock: number, pose: BuilderPose, target: Vector3 | null, top: number, newOrder: boolean): void;
  /** Where the chalk hand is now, in world units (for the work sparks). */
  hand(out: Vector3): Vector3;
  dispose(): void;
}

export interface BuilderPose {
  x: number;
  z: number;
  /** Walking speed in world units per second this frame, 0 when standing. */
  speed: number;
  /** The hero it works on, at her feet in world units, or null when it does not work. */
  work: Vector3 | null;
}

const BODY = '#ece6da';
const INK = '#150f1c';
const ORDER = '#6fe9ff';
const SELECTED = '#ffd66b';
/** Outline thickness in world units, pushed out along the normals as the heroes' outlines are. */
const OUTLINE = 0.022;
/** Seconds of the pointing gesture after an order. */
const GESTURE = 1.1;
/** Seconds the order line stays visible. */
const LINE = 0.55;
const SHOULDER_Y = 1.36;
const ARM_LENGTH = 0.58;
/** World units walked per full stride cycle (two steps). */
const STRIDE = 1.5;
/** Largest swing of a leg in radians at full walking speed. */
const LEG_SWING = 0.55;

export function createBuilder(scene: Object3D, groundY: number): Builder {
  const owned: (BufferGeometry | Material)[] = [];
  const track = <T extends BufferGeometry | Material>(thing: T): T => {
    owned.push(thing);
    return thing;
  };

  const body = track(new MeshToonMaterial({ color: BODY }));
  const ink = track(new MeshBasicMaterial({ color: INK, side: BackSide }));
  ink.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>\n\ttransformed += normalize( normal ) * ${OUTLINE.toFixed(4)};`,
    );
  };

  const root = new Group();
  root.position.set(0, groundY, 0);
  scene.add(root);

  /** A body part with its outline, hung from `parent` at `y`. */
  const part = (parent: Object3D, geometry: BufferGeometry, px: number, py: number, pz = 0): Mesh => {
    const fill = new Mesh(track(geometry), body);
    fill.position.set(px, py, pz);
    fill.castShadow = true;
    fill.add(new Mesh(geometry, ink));
    parent.add(fill);
    return fill;
  };
  /** A pivot (shoulder or hip) with a limb hanging straight down from it. */
  const limb = (px: number, py: number, radius: number, length: number): Group => {
    const pivot = new Group();
    pivot.position.set(px, py, 0);
    root.add(pivot);
    part(pivot, new CapsuleGeometry(radius, length - radius * 2, 4, 10), 0, -length / 2);
    return pivot;
  };

  const legL = limb(-0.1, 0.8, 0.07, 0.8);
  const legR = limb(0.1, 0.8, 0.07, 0.8);
  legL.rotation.z = -0.12;
  legR.rotation.z = 0.12;
  const torso = new Group();
  root.add(torso);
  part(torso, new CapsuleGeometry(0.085, 0.5, 4, 10), 0, 1.1);
  part(torso, new SphereGeometry(0.2, 18, 14), 0, 1.66);
  const armL = limb(-0.12, SHOULDER_Y, 0.06, ARM_LENGTH);
  const armR = limb(0.12, SHOULDER_Y, 0.06, ARM_LENGTH);
  const restL = -0.28;
  const restR = 0.28;

  // Selection: a gold ring on the ground, like a hero's.
  const ring = new Mesh(
    track(new RingGeometry(0.55, 0.7, 48)),
    track(new MeshBasicMaterial({ color: SELECTED, transparent: true, opacity: 0.9, depthWrite: false, side: DoubleSide })),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  ring.visible = false;
  root.add(ring);

  // Picking: an invisible column a little wider than the figure, so a thin stickman is easy to click.
  const hit = new Mesh(track(new CylinderGeometry(0.45, 0.45, 1.95, 10)), track(new MeshBasicMaterial({ visible: false })));
  hit.position.y = 0.97;
  root.add(hit);

  // The order line from the Builder's hand to the target, and the mark over the focused enemy.
  const lineMaterial = track(new MeshBasicMaterial({ color: ORDER, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }));
  const line = new Mesh(track(new CylinderGeometry(0.04, 0.04, 1, 6, 1, true)), lineMaterial);
  line.visible = false;
  scene.add(line);
  const markGeometry = track(new ConeGeometry(0.32, 0.66, 4));
  markGeometry.rotateX(Math.PI);
  const mark = new Mesh(markGeometry, track(new MeshBasicMaterial({ color: ORDER })));
  mark.add(new Mesh(markGeometry, ink));
  mark.visible = false;
  scene.add(mark);

  let yaw = 0;
  let placed = false;
  /** Walk cycle phase in radians, and how much of the gait shows (eases in and out). */
  let stride = 0;
  let walk = 0;
  /** How far into the working pose it is, 0 to 1. */
  let work = 0;
  let gesture = 0;
  let lineTime = 0;
  let pop = 0;
  const handAt = new Vector3();
  const towards = new Vector3();
  const up = new Vector3(0, 1, 0);

  return {
    pick(raycaster) {
      return raycaster.intersectObject(hit, false).length > 0;
    },

    setSelected(on) {
      ring.visible = on;
    },

    update(dt, clock, pose, target, top, newOrder) {
      if (newOrder && target) {
        gesture = GESTURE;
        lineTime = LINE;
        pop = 1;
      }
      gesture = Math.max(0, gesture - dt);
      lineTime = Math.max(0, lineTime - dt);
      pop = Math.max(0, pop - dt * 3);

      // Facing: where it walks, else the hero it works on, else the focus target; standing idle it keeps its facing.
      const moved = Math.hypot(pose.x - root.position.x, pose.z - root.position.z);
      let face: number | null = null;
      if (!placed) {
        yaw = Math.atan2(-pose.x, -pose.z); // the middle of the map
        placed = true;
      } else if (pose.speed > 0.05 && moved > 1e-4) face = Math.atan2(pose.x - root.position.x, pose.z - root.position.z);
      else if (pose.work) face = Math.atan2(pose.work.x - pose.x, pose.work.z - pose.z);
      else if (target) face = Math.atan2(target.x - pose.x, target.z - pose.z);
      root.position.set(pose.x, groundY, pose.z);
      if (face !== null) {
        let turn = face - yaw;
        turn = Math.atan2(Math.sin(turn), Math.cos(turn));
        yaw += turn * Math.min(1, dt * 10);
      }
      root.rotation.y = yaw;
      const dx = (target ? target.x : 0) - pose.x;
      const dz = (target ? target.z : 0) - pose.z;

      // Gait: the legs swing with the distance walked, the arms against them, and the body bobs twice a stride.
      walk += ((pose.speed > 0.05 ? 1 : 0) - walk) * Math.min(1, dt * 10);
      stride += (moved / STRIDE) * Math.PI * 2;
      const swing = Math.sin(stride) * LEG_SWING * walk;
      legL.rotation.x = swing;
      legR.rotation.x = -swing;
      work += ((pose.work ? 1 : 0) - work) * Math.min(1, dt * 6);

      // Idle: a slow breath and a little sway of the arms. Walking: a bob. Working: a lean towards her.
      const bob = Math.sin(clock * 2.2) * 0.015 * (1 - walk) + Math.abs(Math.cos(stride)) * 0.05 * walk;
      const lean = 0.2 * work + 0.05 * walk;
      torso.position.y = bob;
      torso.rotation.x = lean;
      // The shoulders ride on the leaning, bobbing body.
      for (const [arm, side] of [
        [armL, -0.12],
        [armR, 0.12],
      ] as const) {
        arm.position.set(side, bob + SHOULDER_Y * Math.cos(lean), SHOULDER_Y * Math.sin(lean));
      }
      armL.rotation.z = restL - Math.sin(clock * 1.5) * 0.04;
      armL.rotation.x = -swing * 0.8 + 0.35 * work;

      // The right arm: pointing after an order (up fast, held, down slowly, along the line to the target);
      // sketching small circles at her while it works; swinging while it walks.
      const raise = gesture > 0 ? Math.min(1, (GESTURE - gesture) / 0.15, gesture / 0.35) : 0;
      let elevation = 0;
      if (target) elevation = Math.atan2(target.y - (groundY + SHOULDER_Y), Math.hypot(dx, dz));
      const sketchX = -1.25 + Math.sin(clock * 9) * 0.22;
      const sketchZ = 0.12 + Math.cos(clock * 9) * 0.18;
      const pointX = -(Math.PI / 2 + elevation);
      armR.rotation.x = raise > 0 ? pointX * raise + sketchX * work * (1 - raise) : swing * 0.8 * (1 - work) + sketchX * work;
      armR.rotation.z = (restR + Math.sin(clock * 1.5) * 0.04) * (1 - raise) * (1 - work) + sketchZ * work * (1 - raise);

      mark.visible = target !== null;
      if (target) {
        mark.position.set(target.x, top + 0.6 + Math.sin(clock * 5) * 0.1, target.z);
        mark.rotation.y = clock * 2;
        mark.scale.setScalar(1 + pop * 0.8);
      }

      line.visible = lineTime > 0 && target !== null;
      if (line.visible && target) {
        root.updateMatrixWorld(true);
        armR.localToWorld(handAt.set(0, -ARM_LENGTH, 0));
        towards.subVectors(target, handAt);
        const length = towards.length();
        line.position.copy(handAt).addScaledVector(towards, 0.5);
        line.quaternion.setFromUnitVectors(up, towards.normalize());
        line.scale.set(1, length, 1);
        lineMaterial.opacity = Math.min(1, lineTime / 0.25) * 0.9;
      }
    },

    hand(out) {
      root.updateMatrixWorld(true);
      return armR.localToWorld(out.set(0, -ARM_LENGTH, 0));
    },

    dispose() {
      scene.remove(root, line, mark);
      for (const thing of owned) thing.dispose();
    },
  };
}
