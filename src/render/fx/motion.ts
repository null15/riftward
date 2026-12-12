/**
 * How an enemy body moves when it is hit hard, on top of its walk: a knock-up hop under gravity with one
 * small bounce, and a knock-back slide. The sim moves a knocked-back enemy back along the road in one
 * step, at the cast, before the blow is even drawn; here the body stays where it was while the blow is in
 * flight, then slides back with a hop when it lands. Only the picture moves; the sim is never touched.
 */
export interface EnemyMotion {
  /** Throws an enemy up at `speed` units per second (a bigger kick than the one it has replaces it). */
  kick(enemyId: number, speed: number): void;
  /**
   * The distance along the road to draw an enemy at, given where the sim puts it (`raw`, interpolated).
   * A sudden drop is a knockback: the body holds its old place and slides there later.
   */
  body(enemyId: number, raw: number): number;
  /** The slide still to play for an enemy, in cells along the road. */
  slide(enemyId: number): number;
  /** The extra height of an enemy's hop, in world units. */
  lift(enemyId: number): number;
  /**
   * Advances every hop and slide by `dt` (it may run several times a frame). A slide waits while
   * `held(id)` (its blow is still in flight), at most a second.
   */
  update(dt: number, held: (enemyId: number) => boolean): void;
  /** Call once a frame, after the updates: drops the records not asked for this frame. */
  endFrame(): void;
}

interface Motion {
  lift: number;
  vy: number;
  slide: number;
  /** Seconds a slide has waited for its blow. */
  wait: number;
  /** Kick to give when the slide starts. */
  push: number;
  lastRaw: number;
  seen: number;
}

const GRAVITY = 30;
/** A drop of more than this many cells in one frame is a knockback, not interpolation noise. */
const KNOCK = 0.3;
const MAX_WAIT = 1;
const SLIDE_RATE = 11;
/**
 * Kicks are given in the kits as launch speeds; this lifts them so a jolt clears the road by a quarter of
 * a body and a big blow by most of one, while the airtime stays short.
 */
const KICK_GAIN = 1.4;

export function createMotion(): EnemyMotion {
  const records = new Map<number, Motion>();
  const free: Motion[] = [];
  let frame = 0;
  let dtNow = 0;
  let heldNow: (enemyId: number) => boolean = () => false;

  const get = (id: number): Motion => {
    let r = records.get(id);
    if (!r) {
      r = free.pop() ?? { lift: 0, vy: 0, slide: 0, wait: 0, push: 0, lastRaw: NaN, seen: 0 };
      r.lift = 0;
      r.vy = 0;
      r.slide = 0;
      r.wait = 0;
      r.push = 0;
      r.lastRaw = NaN;
      records.set(id, r);
    }
    r.seen = frame;
    return r;
  };

  function step(r: Motion, id: number): void {
    if (r.slide > 0) {
      if (r.push > 0 && heldNow(id) && r.wait < MAX_WAIT) r.wait += dtNow;
      else {
        if (r.push > 0) {
          r.vy = Math.max(r.vy, r.push);
          r.push = 0;
        }
        r.slide *= Math.exp(-SLIDE_RATE * dtNow);
        if (r.slide < 0.02) r.slide = 0;
      }
    }
    if (r.lift > 0 || r.vy > 0) {
      r.vy -= GRAVITY * dtNow;
      r.lift += r.vy * dtNow;
      if (r.lift <= 0) {
        r.lift = 0;
        // One small bounce, then it settles.
        r.vy = r.vy < -3 ? -r.vy * 0.28 : 0;
      }
    }
  }
  const drop = (r: Motion, id: number): void => {
    if (r.seen === frame) return;
    records.delete(id);
    free.push(r);
  };

  return {
    kick(id, raw) {
      const speed = raw * KICK_GAIN;
      const r = get(id);
      if (r.lift <= 0.05 || r.vy < speed * 0.5) r.vy = Math.max(r.vy, speed);
    },
    body(id, raw) {
      const r = get(id);
      if (!Number.isNaN(r.lastRaw) && r.lastRaw - raw > KNOCK) {
        const drop = r.lastRaw - raw;
        r.slide += drop;
        r.wait = 0;
        r.push = Math.min(7, 3 + drop * 1.2);
      }
      r.lastRaw = raw;
      return raw + r.slide;
    },
    slide(id) {
      return records.get(id)?.slide ?? 0;
    },
    lift(id) {
      const r = records.get(id);
      if (!r) return 0;
      r.seen = frame;
      return r.lift;
    },
    update(dt, held) {
      dtNow = dt;
      heldNow = held;
      records.forEach(step);
    },
    endFrame() {
      records.forEach(drop);
      frame++;
    },
  };
}
