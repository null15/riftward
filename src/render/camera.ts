import { PerspectiveCamera, Vector3 } from 'three';

/**
 * Warcraft III style camera: fixed tilt, pans over the ground, zooms with the
 * wheel, never leaves the map. All camera state lives here in the render layer;
 * the simulation knows nothing about it.
 *
 * Controls: WASD or arrow keys, pointer at a screen edge, middle-mouse drag,
 * mouse wheel.
 */
export interface RtsCamera {
  readonly camera: PerspectiveCamera;
  /** The ground point the camera looks at and its distance to it, after smoothing. */
  readonly view: { readonly x: number; readonly z: number; readonly distance: number };
  /** Jumps to look at a ground point, for example after a minimap click. */
  lookAt(x: number, z: number): void;
  /** Applies input and smoothing. Call once per frame with real seconds. */
  update(dt: number): void;
  setViewport(width: number, height: number): void;
  dispose(): void;
}

export interface RtsCameraOptions {
  /** Element that receives wheel and drag input and defines the screen edges. */
  element: HTMLElement;
  /** Half extents of the ground area the camera target may move over, in world units. */
  bounds: { halfWidth: number; halfDepth: number };
  /** Where the camera looks at first, in world X/Z. */
  start: { x: number; z: number };
  /** Height of a hero in world units. Zoom is expressed as how tall a hero looks on screen. */
  heroHeight: number;
}

/** Angle between the view direction and the ground. */
const ELEVATION = (56 * Math.PI) / 180;
const FOV = 38;
/** A standing hero fills this share of the screen height: default, closest and furthest zoom. */
const HERO_SHARE = { start: 1 / 7, closest: 1 / 3, furthest: 1 / 18 };
/** Pan speed in screen heights per second, so it feels the same at every zoom. */
const PAN_SPEED = 1.4;
const EDGE_PIXELS = 14;
const WHEEL_ZOOM = 0.0014;
/** Higher is snappier. Applies to pan and zoom smoothing. */
const SMOOTHING = 14;

const PAN_KEYS: Record<string, readonly [number, number]> = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

export function createRtsCamera(options: RtsCameraOptions): RtsCamera {
  const { element, bounds, heroHeight } = options;
  const camera = new PerspectiveCamera(FOV, 1, 0.5, 600);
  const tanHalfFov = Math.tan((FOV * Math.PI) / 360);
  const sinE = Math.sin(ELEVATION);
  const cosE = Math.cos(ELEVATION);

  // Zoom state is the distance from the camera to the ground point it looks at.
  // From this tilt a hero standing at that point covers
  //   heroHeight * cos(elevation) / (2 * tan(fov / 2) * (distance - heroHeight * sin(elevation)))
  // of the screen height; solved for distance below.
  const distanceFor = (heroShare: number): number =>
    (heroHeight * cosE) / (2 * tanHalfFov * heroShare) + heroHeight * sinE;
  const minDistance = distanceFor(HERO_SHARE.closest);
  const maxDistance = distanceFor(HERO_SHARE.furthest);
  /** World units of ground-level view height (across the view direction) at a distance. */
  const viewHeightAt = (distance: number): number => 2 * tanHalfFov * distance;
  const goal = { x: options.start.x, z: options.start.z, distance: distanceFor(HERO_SHARE.start) };
  /** Smoothed values actually applied to the camera. */
  const now = { ...goal };

  const held = new Set<string>();
  const pointer = { x: 0, y: 0, overCanvas: false };
  /** Middle-mouse drag: the ground point that was grabbed stays under the pointer. */
  let drag: { id: number; x: number; z: number } | null = null;
  const rayNear = new Vector3();
  const rayFar = new Vector3();
  const ground = { x: 0, z: 0 };

  /** Ground point (y = 0) under a screen position, for the camera as currently placed. */
  function groundAt(clientX: number, clientY: number): { x: number; z: number } {
    const rect = element.getBoundingClientRect();
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = 1 - ((clientY - rect.top) / rect.height) * 2;
    rayNear.set(nx, ny, -1).unproject(camera);
    rayFar.set(nx, ny, 1).unproject(camera).sub(rayNear);
    const t = -rayNear.y / rayFar.y; // the camera always looks down, so every screen ray meets the ground
    ground.x = rayNear.x + rayFar.x * t;
    ground.z = rayNear.z + rayFar.z * t;
    return ground;
  }

  const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
  function clampGoal(): void {
    goal.x = clamp(goal.x, -bounds.halfWidth, bounds.halfWidth);
    goal.z = clamp(goal.z, -bounds.halfDepth, bounds.halfDepth);
    goal.distance = clamp(goal.distance, minDistance, maxDistance);
  }

  // ---------- input ----------
  function isTyping(target: EventTarget | null): boolean {
    return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
  }
  function onKeyDown(e: KeyboardEvent): void {
    if (!(e.code in PAN_KEYS) || isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    held.add(e.code);
    if (e.code.startsWith('Arrow')) e.preventDefault(); // keep the page from scrolling
  }
  function onKeyUp(e: KeyboardEvent): void {
    held.delete(e.code);
  }
  function releaseAll(): void {
    held.clear();
    pointer.overCanvas = false;
    drag = null;
  }
  function onPointerMove(e: PointerEvent): void {
    const rect = element.getBoundingClientRect();
    pointer.x = e.clientX - rect.left;
    pointer.y = e.clientY - rect.top;
    // Edge scrolling only while the pointer is over the battlefield itself, not over a HUD panel.
    pointer.overCanvas = e.target === element || element.contains(e.target as Node);
    if (drag && e.pointerId === drag.id) {
      const under = groundAt(e.clientX, e.clientY);
      goal.x += drag.x - under.x;
      goal.z += drag.z - under.z;
      clampGoal();
      now.x = goal.x; // dragging is 1:1, no smoothing lag
      now.z = goal.z;
      place();
    }
  }
  function onPointerDown(e: PointerEvent): void {
    if (e.button !== 1) return;
    e.preventDefault(); // no browser auto-scroll cursor
    const grabbed = groundAt(e.clientX, e.clientY);
    drag = { id: e.pointerId, x: grabbed.x, z: grabbed.z };
    element.setPointerCapture(e.pointerId);
  }
  function onPointerUp(e: PointerEvent): void {
    if (drag && e.pointerId === drag.id) drag = null;
  }
  function onPointerLeaveDocument(): void {
    pointer.overCanvas = false;
  }
  function onWheel(e: WheelEvent): void {
    e.preventDefault();
    const pixels = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
    goal.distance *= Math.exp(pixels * WHEEL_ZOOM);
    clampGoal();
  }
  function onAuxClick(e: MouseEvent): void {
    if (e.button === 1) e.preventDefault();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', releaseAll);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  document.documentElement.addEventListener('pointerleave', onPointerLeaveDocument);
  element.addEventListener('pointerdown', onPointerDown);
  element.addEventListener('wheel', onWheel, { passive: false });
  element.addEventListener('auxclick', onAuxClick);

  function place(): void {
    camera.position.set(now.x, sinE * now.distance, now.z + cosE * now.distance);
    camera.lookAt(now.x, 0, now.z);
    camera.updateMatrixWorld();
  }
  clampGoal();
  now.x = goal.x;
  now.z = goal.z;
  now.distance = goal.distance;
  place();

  return {
    camera,
    view: now,

    lookAt(x, z) {
      goal.x = x;
      goal.z = z;
      clampGoal();
      now.x = goal.x;
      now.z = goal.z;
      place();
    },

    update(dt) {
      let px = 0;
      let pz = 0;
      for (const code of held) {
        const dir = PAN_KEYS[code];
        if (dir) {
          px += dir[0];
          pz += dir[1];
        }
      }
      if (pointer.overCanvas && !drag) {
        const rect = element.getBoundingClientRect();
        if (pointer.x <= EDGE_PIXELS) px -= 1;
        else if (pointer.x >= rect.width - EDGE_PIXELS) px += 1;
        if (pointer.y <= EDGE_PIXELS) pz -= 1;
        else if (pointer.y >= rect.height - EDGE_PIXELS) pz += 1;
      }
      if (px !== 0 || pz !== 0) {
        const speed = (viewHeightAt(goal.distance) * PAN_SPEED * dt) / Math.max(1, Math.hypot(px, pz));
        goal.x += px * speed;
        goal.z += (pz * speed) / sinE;
        clampGoal();
      }
      const t = 1 - Math.exp(-SMOOTHING * dt);
      now.x += (goal.x - now.x) * t;
      now.z += (goal.z - now.z) * t;
      now.distance += (goal.distance - now.distance) * t;
      place();
    },

    setViewport(width, height) {
      camera.aspect = Math.max(1, width) / Math.max(1, height);
      camera.updateProjectionMatrix();
    },

    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', releaseAll);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      document.documentElement.removeEventListener('pointerleave', onPointerLeaveDocument);
      element.removeEventListener('pointerdown', onPointerDown);
      element.removeEventListener('wheel', onWheel);
      element.removeEventListener('auxclick', onAuxClick);
    },
  };
}
