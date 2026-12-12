import { PerspectiveCamera, Vector3 } from 'three';

/**
 * Warcraft III style camera: fixed tilt, looking down at the map. The map is
 * small: the default view shows about four fifths of it, centred on the road,
 * so a battle can be played with little camera work. The player can zoom in on
 * a hero, zoom out to the whole map, and pan to the rest; the view never
 * drifts off the map. All camera state lives here in the render layer; the
 * simulation knows nothing about it.
 *
 * Controls: mouse wheel to zoom, WASD or arrow keys, middle-mouse drag and the
 * screen edge to pan. Edge pan (owner, 2026-12-12, ask A12: "not possible to
 * move camera with cursor on edges like in RTS") works in a window as well as
 * full screen: the pointer within EDGE_PX of the page's edge pans that way, and
 * it stops when the pointer leaves the page, so reaching for the browser's
 * tabs or the taskbar does not drag the view along.
 */
export interface RtsCamera {
  readonly camera: PerspectiveCamera;
  /** The ground point the camera looks at and its distance to it, after smoothing. */
  readonly view: { readonly x: number; readonly z: number; readonly distance: number };
  /** Jumps to look at a ground point, for example after a minimap click. */
  lookAt(x: number, z: number): void;
  /** Applies input and smoothing. Call once per frame with real seconds. */
  update(dt: number): void;
  /** Screen-edge panning, on by default; off while a title, menu or result covers the map. */
  setEdgePan(on: boolean): void;
  setViewport(width: number, height: number): void;
  /**
   * Shakes the view (ask A47): adds `trauma` (0 to 1, summed and capped at 1), which fades in about two thirds of a
   * second. The offset grows with the square of the trauma, so small knocks stay subtle. Off under reduced motion.
   */
  shake(trauma: number): void;
  dispose(): void;
}

export interface RtsCameraOptions {
  /** Element that receives wheel and drag input. */
  element: HTMLElement;
  /** Half extents of the map on the ground, in world units, centred on the origin. */
  bounds: { halfWidth: number; halfDepth: number };
  /**
   * World points the default view is centred on: the road, the lawn and the
   * heads of heroes standing on it. Must lie inside `bounds`.
   */
  frame: ReadonlyArray<{ x: number; y: number; z: number }>;
  /** Height of a hero in world units. The closest zoom is expressed as how tall a hero looks on screen. */
  heroHeight: number;
}

/** Angle between the view direction and the ground. */
const ELEVATION = (56 * Math.PI) / 180;
const FOV = 38;
/** The default view shows at least this share of the map's width and of its depth. */
const OPENING_SHARE = 0.8;
/** It never stands back further than this times the tightest view that shows the whole frame. */
const FRAME_AIR = 1.03;
/** At the closest zoom a standing hero fills this share of the screen height. */
const CLOSEST_HERO_SHARE = 1 / 3;
/** Pan speed in screen heights per second, so it feels the same at every zoom. */
const PAN_SPEED = 1.1;
const WHEEL_ZOOM = 0.0014;
/** The band along the page's edge, in CSS pixels, where the pointer pans the view. */
const EDGE_PX = 12;
/** Higher is snappier. Applies to pan and zoom smoothing. */
const SMOOTHING = 14;
/** Trauma lost per second, and the largest shake offset as a share of the camera's distance (about 0.4 units at the opening view). */
const SHAKE_FADE = 1.5;
const SHAKE_REACH = 0.011;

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
  const halfFov = (FOV * Math.PI) / 360;
  const tanHalfFov = Math.tan(halfFov);
  const sinE = Math.sin(ELEVATION);
  const cosE = Math.cos(ELEVATION);
  // How far the visible ground reaches from the look target, per unit of camera distance:
  // towards the top of the screen (far) and towards the bottom (near). The tilt makes them unequal.
  const farReach = sinE / Math.tan(ELEVATION - halfFov) - cosE;
  const nearReach = cosE - sinE / Math.tan(ELEVATION + halfFov);
  let aspect = 1;

  // Zoom state is the distance from the camera to the ground point it looks at.
  // From this tilt a hero standing at that point covers
  //   heroHeight * cos(elevation) / (2 * tan(fov / 2) * (distance - heroHeight * sin(elevation)))
  // of the screen height; solved for distance below.
  const distanceForHero = (share: number): number => (heroHeight * cosE) / (2 * tanHalfFov * share) + heroHeight * sinE;
  type Point = { x: number; y: number; z: number };
  /**
   * Where to look from `distance` so that the points are on screen: centred
   * left to right, and with equal air above and below. `fits` is false when
   * the distance is too short for that.
   */
  function aimAt(points: ReadonlyArray<Point>, distance: number): { x: number; z: number; fits: boolean } {
    let minX = Infinity;
    let maxX = -Infinity;
    let zLow = -Infinity; // the target must be at least this far south for the nearest points
    let zHigh = Infinity; // and at most this far south for the farthest (or tallest) points
    for (const p of points) {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      zLow = Math.max(zLow, p.z - (tanHalfFov * distance + p.y * (cosE - tanHalfFov * sinE)) / (sinE + tanHalfFov * cosE));
      zHigh = Math.min(zHigh, p.z + (tanHalfFov * distance - p.y * (cosE + tanHalfFov * sinE)) / (sinE - tanHalfFov * cosE));
    }
    const x = (minX + maxX) / 2;
    const z = (zLow + zHigh) / 2;
    let fits = zLow <= zHigh;
    // Points nearer the camera have less room to the sides.
    for (const p of points) {
      const depth = distance - p.y * sinE - (p.z - z) * cosE;
      if (Math.abs(p.x - x) > tanHalfFov * aspect * depth) fits = false;
    }
    return { x, z, fits };
  }
  /** The view that shows all the points from as close as possible, times `air`. */
  function fit(points: ReadonlyArray<Point>, air: number): { x: number; z: number; distance: number } {
    let lo = 0;
    let hi = 2000;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (aimAt(points, mid).fits) hi = mid;
      else lo = mid;
    }
    const distance = hi * air;
    const { x, z } = aimAt(points, distance);
    return { x, z, distance };
  }
  const corners: Point[] = [-1, 1].flatMap((sx) => [-1, 1].map((sz) => ({ x: sx * bounds.halfWidth, y: 0, z: sz * bounds.halfDepth })));
  /** World units of ground-level view height (across the view direction) at a distance. */
  const viewHeightAt = (distance: number): number => 2 * tanHalfFov * distance;

  let minDistance = 0;
  let maxDistance = 0;
  /** The furthest view: the whole map on screen. Panning never shows ground that this view does not show. */
  let whole = { x: 0, z: 0, distance: 0 };
  const goal = { x: 0, z: 0, distance: 0 };
  /** Smoothed values actually applied to the camera. */
  const now = { ...goal };
  /** Until the player moves or zooms the camera, it returns to the default framing when the window changes shape. */
  let touched = false;

  const held = new Set<string>();
  /** The pointer's last place on the page, for edge panning; null once it has left the page. */
  let pointer: { x: number; y: number } | null = null;
  let edgePan = true;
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
  /** Keeps the zoom inside its limits and the view inside what the furthest view shows. */
  function clampGoal(): void {
    goal.distance = clamp(goal.distance, minDistance, maxDistance);
    const spare = maxDistance - goal.distance;
    const limitX = tanHalfFov * aspect * spare;
    goal.x = clamp(goal.x, whole.x - limitX, whole.x + limitX);
    goal.z = clamp(goal.z, whole.z - farReach * spare, whole.z + nearReach * spare);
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
    drag = null;
    pointer = null;
  }
  function onPointerMove(e: PointerEvent): void {
    if (e.pointerType === 'mouse') pointer = { x: e.clientX, y: e.clientY };
    if (!drag || e.pointerId !== drag.id) return;
    const under = groundAt(e.clientX, e.clientY);
    goal.x += drag.x - under.x;
    goal.z += drag.z - under.z;
    touched = true;
    clampGoal();
    now.x = goal.x; // dragging is 1:1, no smoothing lag
    now.z = goal.z;
    place();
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
  function onWheel(e: WheelEvent): void {
    e.preventDefault();
    const pixels = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
    goal.distance *= Math.exp(pixels * WHEEL_ZOOM);
    touched = true;
    clampGoal();
  }
  function onAuxClick(e: MouseEvent): void {
    if (e.button === 1) e.preventDefault();
  }
  /** The pointer left the page (towards the tabs, another window or the taskbar): edge panning stops. */
  function onPageLeave(e: MouseEvent): void {
    if (e.relatedTarget === null) pointer = null;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', releaseAll);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  element.addEventListener('pointerdown', onPointerDown);
  element.addEventListener('wheel', onWheel, { passive: false });
  element.addEventListener('auxclick', onAuxClick);
  document.addEventListener('mouseout', onPageLeave);

  // Shake: trauma fades linearly; the offset is a sum of incommensurate sines, a cheap smooth noise.
  const still = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let trauma = 0;
  let shakeClock = 0;
  const jolt = { x: 0, y: 0 };
  function place(): void {
    camera.position.set(now.x + jolt.x, sinE * now.distance + jolt.y, now.z + cosE * now.distance);
    camera.lookAt(now.x + jolt.x, jolt.y, now.z);
    camera.updateMatrixWorld();
  }
  /** Sets the zoom limits for the current window shape and, until the player takes over, the default view. */
  function frameView(): void {
    const tight = fit(options.frame, FRAME_AIR);
    const share = Math.max(
      (OPENING_SHARE * bounds.halfWidth) / (tanHalfFov * aspect),
      (OPENING_SHARE * 2 * bounds.halfDepth) / (farReach + nearReach),
    );
    const aim = aimAt(options.frame, share);
    const opening = share < tight.distance ? { x: aim.x, z: aim.z, distance: share } : tight;
    whole = fit([...corners, ...options.frame], 1);
    if (whole.distance < opening.distance) whole = opening;
    // Closest: a hero fills a third of the screen. Furthest: the whole map is on screen.
    minDistance = Math.min(distanceForHero(CLOSEST_HERO_SHARE), opening.distance);
    maxDistance = whole.distance;
    if (!touched) Object.assign(goal, opening);
    else clampGoal();
    Object.assign(now, goal);
    place();
  }
  frameView();

  return {
    camera,
    view: now,

    lookAt(x, z) {
      goal.x = x;
      goal.z = z;
      touched = true;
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
      if (edgePan && pointer && !drag) {
        const w = window.innerWidth;
        const h = window.innerHeight;
        if (pointer.x <= EDGE_PX) px -= 1;
        else if (pointer.x >= w - 1 - EDGE_PX) px += 1;
        if (pointer.y <= EDGE_PX) pz -= 1;
        else if (pointer.y >= h - 1 - EDGE_PX) pz += 1;
        px = Math.max(-1, Math.min(1, px));
        pz = Math.max(-1, Math.min(1, pz));
      }
      if (px !== 0 || pz !== 0) {
        const speed = (viewHeightAt(goal.distance) * PAN_SPEED * dt) / Math.max(1, Math.hypot(px, pz));
        goal.x += px * speed;
        goal.z += (pz * speed) / sinE;
        touched = true;
        clampGoal();
      }
      const t = 1 - Math.exp(-SMOOTHING * dt);
      now.x += (goal.x - now.x) * t;
      now.z += (goal.z - now.z) * t;
      now.distance += (goal.distance - now.distance) * t;
      if (trauma > 0) {
        trauma = Math.max(0, trauma - dt * SHAKE_FADE);
        shakeClock += dt;
        const amp = trauma * trauma * SHAKE_REACH * now.distance;
        jolt.x = amp * (Math.sin(shakeClock * 47) * 0.6 + Math.sin(shakeClock * 83 + 1.3) * 0.4);
        jolt.y = amp * (Math.sin(shakeClock * 59 + 0.7) * 0.6 + Math.sin(shakeClock * 97 + 2.1) * 0.4);
      } else {
        jolt.x = jolt.y = 0;
      }
      place();
    },

    shake(amount) {
      if (still) return;
      trauma = Math.min(1, trauma + amount);
    },

    setEdgePan(on) {
      edgePan = on;
    },

    setViewport(width, height) {
      aspect = Math.max(1, width) / Math.max(1, height);
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      frameView(); // the default view and the zoom limits depend on the shape of the window
    },

    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', releaseAll);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      element.removeEventListener('pointerdown', onPointerDown);
      element.removeEventListener('wheel', onWheel);
      element.removeEventListener('auxclick', onAuxClick);
      document.removeEventListener('mouseout', onPageLeave);
    },
  };
}
