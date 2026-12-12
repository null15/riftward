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
 * stickman"). A plain chalk stickman with an ink outline that stands on its own cell off the road. It does not
 * move or build. When a focus-fire order is given it turns, points at the enemy and a line runs from its hand
 * to the target; a mark then hangs over the focused enemy for as long as the order stands.
 */
export interface Builder {
  /** True when the ray hits the Builder: a generous invisible column around the figure. */
  pick(raycaster: Raycaster): boolean;
  setSelected(on: boolean): void;
  /**
   * Once per frame. `target` is the focused enemy's body centre in world units and `top` the height above
   * which the mark hangs, or null without an order. `newOrder` is true on the frame an order is given.
   */
  update(dt: number, clock: number, target: Vector3 | null, top: number, newOrder: boolean): void;
  dispose(): void;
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

export function createBuilder(scene: Object3D, x: number, groundY: number, z: number): Builder {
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
  root.position.set(x, groundY, z);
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

  let yaw = Math.atan2(-x, -z); // face the middle of the map until there is an order
  let gesture = 0;
  let lineTime = 0;
  let pop = 0;
  const hand = new Vector3();
  const towards = new Vector3();
  const up = new Vector3(0, 1, 0);

  return {
    pick(raycaster) {
      return raycaster.intersectObject(hit, false).length > 0;
    },

    setSelected(on) {
      ring.visible = on;
    },

    update(dt, clock, target, top, newOrder) {
      if (newOrder && target) {
        gesture = GESTURE;
        lineTime = LINE;
        pop = 1;
      }
      gesture = Math.max(0, gesture - dt);
      lineTime = Math.max(0, lineTime - dt);
      pop = Math.max(0, pop - dt * 3);

      // Turn towards the target, or back towards the middle of the map.
      const dx = (target ? target.x : 0) - x;
      const dz = (target ? target.z : 0) - z;
      const want = Math.atan2(dx, dz);
      let turn = want - yaw;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      yaw += turn * Math.min(1, dt * 8);
      root.rotation.y = yaw;

      // Idle: a slow breath and a little sway of the arms.
      torso.position.y = Math.sin(clock * 2.2) * 0.015;
      armL.rotation.z = restL - Math.sin(clock * 1.5) * 0.04;
      armL.rotation.x = 0;

      // The pointing arm: up fast, held, down slowly. It aims along the line to the target.
      const raise = gesture > 0 ? Math.min(1, (GESTURE - gesture) / 0.15, gesture / 0.35) : 0;
      let elevation = 0;
      if (target) elevation = Math.atan2(target.y - (groundY + SHOULDER_Y), Math.hypot(dx, dz));
      armR.rotation.x = -(Math.PI / 2 + elevation) * raise;
      armR.rotation.z = (restR + Math.sin(clock * 1.5) * 0.04) * (1 - raise);

      mark.visible = target !== null;
      if (target) {
        mark.position.set(target.x, top + 0.6 + Math.sin(clock * 5) * 0.1, target.z);
        mark.rotation.y = clock * 2;
        mark.scale.setScalar(1 + pop * 0.8);
      }

      line.visible = lineTime > 0 && target !== null;
      if (line.visible && target) {
        root.updateMatrixWorld(true);
        armR.localToWorld(hand.set(0, -ARM_LENGTH, 0));
        towards.subVectors(target, hand);
        const length = towards.length();
        line.position.copy(hand).addScaledVector(towards, 0.5);
        line.quaternion.setFromUnitVectors(up, towards.normalize());
        line.scale.set(1, length, 1);
        lineMaterial.opacity = Math.min(1, lineTime / 0.25) * 0.9;
      }
    },

    dispose() {
      scene.remove(root, line, mark);
      for (const thing of owned) thing.dispose();
    },
  };
}
