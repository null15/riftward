import { Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { createRtsCamera, type RtsCamera } from './camera';

/**
 * The camera only needs event targets and a bounding box, so these tests run
 * in Node with minimal stand-ins for window, document and the canvas.
 */
const HERO_HEIGHT = 3.8;
const VIEWPORT = { width: 1920, height: 1080 };
const BOUNDS = { halfWidth: 18, halfDepth: 11 };
/** A road area off-centre on the map, with a hero standing at its far edge. */
const FRAME = [
  { x: -16, y: 0, z: -11 },
  { x: 12, y: 0, z: -11 },
  { x: -16, y: 0, z: 5 },
  { x: 12, y: 0, z: 5 },
  { x: 0, y: HERO_HEIGHT, z: -8 },
];
const CORNERS = [-1, 1].flatMap((sx) => [-1, 1].map((sz) => ({ x: sx * BOUNDS.halfWidth, y: 0, z: sz * BOUNDS.halfDepth })));

const win = new EventTarget();
const element = Object.assign(new EventTarget(), {
  getBoundingClientRect: () => ({ left: 0, top: 0, ...VIEWPORT }),
  setPointerCapture: () => {},
  contains: () => false,
});

beforeAll(() => {
  Object.assign(globalThis, {
    window: win,
    document: { documentElement: new EventTarget() },
    HTMLElement: class {},
  });
});

/** Dispatches a bare Event carrying the given fields (Node has no PointerEvent or WheelEvent). */
function fire(on: EventTarget, type: string, props: Record<string, unknown> = {}): void {
  const event = new Event(type, { cancelable: true });
  for (const [key, value] of Object.entries(props)) Object.defineProperty(event, key, { value });
  on.dispatchEvent(event);
}

function make(viewport = VIEWPORT): RtsCamera {
  const rts = createRtsCamera({ element: element as unknown as HTMLElement, bounds: BOUNDS, frame: FRAME, heroHeight: HERO_HEIGHT });
  rts.setViewport(viewport.width, viewport.height);
  rts.update(0);
  return rts;
}

/** Runs enough frames for input and smoothing to settle. */
function settle(rts: RtsCamera, seconds = 2): void {
  for (let t = 0; t < seconds; t += 1 / 60) rts.update(1 / 60);
}

/** Ground point at the centre of the screen. */
function target(rts: RtsCamera): { x: number; z: number } {
  const dir = rts.camera.getWorldDirection(new Vector3());
  const p = rts.camera.position;
  const t = -p.y / dir.y;
  return { x: p.x + dir.x * t, z: p.z + dir.z * t };
}

/** Share of the screen height covered by a hero standing at the centre of the screen. */
function heroShare(rts: RtsCamera): number {
  const { x, z } = target(rts);
  const feet = new Vector3(x, 0, z).project(rts.camera);
  const head = new Vector3(x, HERO_HEIGHT, z).project(rts.camera);
  return (head.y - feet.y) / 2;
}

/** Width of the visible ground along the row through the centre of the screen. */
function groundWidth(rts: RtsCamera): number {
  const at = (nx: number): number => {
    const near = new Vector3(nx, 0, -1).unproject(rts.camera);
    const dir = new Vector3(nx, 0, 1).unproject(rts.camera).sub(near);
    return near.x + dir.x * (-near.y / dir.y);
  };
  return at(1) - at(-1);
}

/**
 * How far the outermost of the points lies from the centre of the screen, per
 * axis: 1 is the edge of the screen, more is off screen.
 */
function reach(rts: RtsCamera, points: ReadonlyArray<{ x: number; y: number; z: number }>): { x: number; y: number } {
  const out = { x: 0, y: 0 };
  for (const p of points) {
    const s = new Vector3(p.x, p.y, p.z).project(rts.camera);
    out.x = Math.max(out.x, Math.abs(s.x));
    out.y = Math.max(out.y, Math.abs(s.y));
  }
  return out;
}

describe('RTS camera', () => {
  it('opens on the whole road, as close as the window allows', () => {
    for (const viewport of [VIEWPORT, { width: 1024, height: 640 }, { width: 3440, height: 1440 }]) {
      const rts = make(viewport);
      const { x, y } = reach(rts, FRAME);
      // Everything is on screen, and one direction is filled almost to the edge.
      expect(Math.max(x, y)).toBeLessThanOrEqual(1);
      expect(Math.max(x, y)).toBeGreaterThan(0.9);
      expect(rts.camera.position.y).toBeGreaterThan(0);
      rts.dispose();
    }
  });

  it('keeps the opening view when the window changes shape, until the player moves the camera', () => {
    const rts = make();
    rts.setViewport(1024, 640);
    rts.update(0);
    expect(Math.max(...Object.values(reach(rts, FRAME)))).toBeLessThanOrEqual(1);

    for (let i = 0; i < 4; i++) fire(element, 'wheel', { deltaY: -120, deltaMode: 0 });
    settle(rts);
    const zoomed = rts.view.distance;
    rts.setViewport(VIEWPORT.width, VIEWPORT.height);
    settle(rts);
    expect(rts.view.distance).toBeCloseTo(zoomed, 6);
    rts.dispose();
  });

  it('zooms with the wheel between a close hero and the whole map', () => {
    const rts = make();
    for (let i = 0; i < 60; i++) fire(element, 'wheel', { deltaY: -120, deltaMode: 0 });
    settle(rts);
    expect(heroShare(rts)).toBeCloseTo(1 / 3, 3);

    for (let i = 0; i < 120; i++) fire(element, 'wheel', { deltaY: 120, deltaMode: 0 });
    settle(rts);
    const { x, y } = reach(rts, CORNERS);
    expect(Math.max(x, y)).toBeLessThanOrEqual(1.0001);
    expect(Math.max(x, y)).toBeGreaterThan(0.99);
    rts.dispose();
  });

  it('pans with the keyboard but keeps the view on the map', () => {
    // The furthest view sets the limits.
    const far = make();
    for (let i = 0; i < 120; i++) fire(element, 'wheel', { deltaY: 120, deltaMode: 0 });
    settle(far);
    const edge = { left: target(far).x - groundWidth(far) / 2, right: target(far).x + groundWidth(far) / 2 };
    far.dispose();

    const rts = make();
    const before = target(rts).x;
    fire(win, 'keydown', { code: 'KeyD' });
    settle(rts, 0.5);
    expect(target(rts).x).toBeGreaterThan(before + 1);

    settle(rts, 60);
    // The right edge of the view stops where the furthest view ends.
    expect(target(rts).x + groundWidth(rts) / 2).toBeCloseTo(edge.right, 3);

    fire(win, 'keyup', { code: 'KeyD' });
    fire(win, 'keydown', { code: 'KeyA' });
    settle(rts, 60);
    expect(target(rts).x - groundWidth(rts) / 2).toBeCloseTo(edge.left, 3);
    fire(win, 'blur');
    rts.dispose();
  });

  it('does not scroll when the pointer rests at the screen edge', () => {
    const rts = make();
    const before = target(rts).x;
    fire(win, 'pointermove', { clientX: 2, clientY: 500, target: element, pointerId: 1 });
    settle(rts, 1);
    expect(target(rts).x).toBeCloseTo(before, 6);
    rts.dispose();
  });

  it('middle-mouse drag moves the ground with the pointer', () => {
    const rts = make();
    // Grab the ground point at the centre of the screen and drag it 200 px left and 100 px up.
    const start = target(rts);
    fire(element, 'pointerdown', { button: 1, pointerId: 7, clientX: 960, clientY: 540 });
    fire(win, 'pointermove', { pointerId: 7, clientX: 760, clientY: 440, target: element });
    fire(win, 'pointerup', { pointerId: 7 });
    rts.update(0);

    // The grabbed point is now 200 px left of the screen centre and 100 px above it.
    const grabbed = new Vector3(start.x, 0, start.z).project(rts.camera);
    expect(((grabbed.x + 1) / 2) * VIEWPORT.width).toBeCloseTo(760, 3);
    expect(((1 - grabbed.y) / 2) * VIEWPORT.height).toBeCloseTo(440, 3);
    expect(target(rts).x).toBeGreaterThan(start.x);
    expect(target(rts).z).toBeGreaterThan(start.z);

    // A left-button drag does not pan.
    const before = target(rts);
    fire(element, 'pointerdown', { button: 0, pointerId: 8, clientX: 960, clientY: 540 });
    fire(win, 'pointermove', { pointerId: 8, clientX: 500, clientY: 300, target: element });
    rts.update(0);
    expect(target(rts)).toEqual(before);
    rts.dispose();
  });
});
