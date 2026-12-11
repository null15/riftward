import { Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { createRtsCamera, type RtsCamera } from './camera';

/**
 * The camera only needs event targets and a bounding box, so these tests run
 * in Node with minimal stand-ins for window, document and the canvas.
 */
const HERO_HEIGHT = 2.5;
const VIEWPORT = { width: 1920, height: 1080 };
const BOUNDS = { halfWidth: 40, halfDepth: 28 };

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

function make(start = { x: 0, z: 0 }): RtsCamera {
  const rts = createRtsCamera({ element: element as unknown as HTMLElement, bounds: BOUNDS, start, heroHeight: HERO_HEIGHT });
  rts.setViewport(VIEWPORT.width, VIEWPORT.height);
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

describe('RTS camera', () => {
  it('starts with a hero about one seventh of the screen height', () => {
    const rts = make();
    expect(heroShare(rts)).toBeCloseTo(1 / 7, 3);
    expect(rts.camera.position.y).toBeGreaterThan(0);
    rts.dispose();
  });

  it('zooms with the wheel between fixed limits', () => {
    const rts = make();
    for (let i = 0; i < 60; i++) fire(element, 'wheel', { deltaY: -120, deltaMode: 0 });
    settle(rts);
    const closest = heroShare(rts);
    expect(closest).toBeCloseTo(1 / 3, 3);

    for (let i = 0; i < 120; i++) fire(element, 'wheel', { deltaY: 120, deltaMode: 0 });
    settle(rts);
    const furthest = heroShare(rts);
    expect(furthest).toBeCloseTo(1 / 18, 3);
    rts.dispose();
  });

  it('pans with the keyboard and stops at the map bounds', () => {
    const rts = make();
    fire(win, 'keydown', { code: 'KeyD' });
    settle(rts, 0.5);
    const afterShortHold = target(rts).x;
    expect(afterShortHold).toBeGreaterThan(1);
    expect(target(rts).z).toBeCloseTo(0, 5);

    fire(win, 'keydown', { code: 'ArrowDown' });
    settle(rts, 60);
    expect(target(rts).x).toBeCloseTo(BOUNDS.halfWidth, 3);
    expect(target(rts).z).toBeCloseTo(BOUNDS.halfDepth, 3);

    fire(win, 'keyup', { code: 'KeyD' });
    fire(win, 'keyup', { code: 'ArrowDown' });
    fire(win, 'keydown', { code: 'KeyA' });
    fire(win, 'keydown', { code: 'KeyW' });
    settle(rts, 60);
    expect(target(rts).x).toBeCloseTo(-BOUNDS.halfWidth, 3);
    expect(target(rts).z).toBeCloseTo(-BOUNDS.halfDepth, 3);
    fire(win, 'blur');
    rts.dispose();
  });

  it('scrolls at the screen edge only while the pointer is over the battlefield', () => {
    const rts = make();
    fire(win, 'pointermove', { clientX: 2, clientY: 500, target: element, pointerId: 1 });
    settle(rts, 0.5);
    expect(target(rts).x).toBeLessThan(-1);

    // Same edge position, but now the pointer is over a HUD panel: scrolling stops.
    fire(win, 'pointermove', { clientX: 2, clientY: 500, target: new EventTarget(), pointerId: 1 });
    settle(rts, 1);
    const stopped = target(rts).x;
    settle(rts, 1);
    expect(target(rts).x).toBeCloseTo(stopped, 4);
    rts.dispose();
  });

  it('middle-mouse drag moves the ground with the pointer', () => {
    const rts = make();
    // Grab the ground point at the centre of the screen and drag it 200 px left and 100 px up.
    fire(element, 'pointerdown', { button: 1, pointerId: 7, clientX: 960, clientY: 540 });
    fire(win, 'pointermove', { pointerId: 7, clientX: 760, clientY: 440, target: element });
    fire(win, 'pointerup', { pointerId: 7 });
    rts.update(0);

    // The grabbed point (the old origin) is now 200 px left of the screen centre, on the same row.
    const grabbed = new Vector3(0, 0, 0).project(rts.camera);
    expect(((grabbed.x + 1) / 2) * VIEWPORT.width).toBeCloseTo(760, 3);
    expect(((1 - grabbed.y) / 2) * VIEWPORT.height).toBeCloseTo(440, 3);
    expect(target(rts).x).toBeGreaterThan(0);
    expect(target(rts).z).toBeGreaterThan(0);

    // A left-button drag does not pan.
    const before = target(rts);
    fire(element, 'pointerdown', { button: 0, pointerId: 8, clientX: 960, clientY: 540 });
    fire(win, 'pointermove', { pointerId: 8, clientX: 500, clientY: 300, target: element });
    rts.update(0);
    expect(target(rts)).toEqual(before);
    rts.dispose();
  });
});
