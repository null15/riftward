import '@/ui/styles.css';
import { CONTENT } from '@/data';
import { STARTER_PLACEMENTS } from '@/data/starters';
import { createBattlefield } from '@/render/battlefield';
import { DT, createSim, dispatch, drainEvents, step, type Command, type SimEvent, type WaveMvp } from '@/sim';
import { mountHud } from '@/ui/mount';
import { createHudStore } from '@/ui/store';
import { buildSnapshot } from './snapshot';

/** Longest frame time fed into the simulation, so a stall never causes a burst of steps. */
const MAX_FRAME_SECONDS = 0.1;
/** Upper bound on sim steps per rendered frame (3x speed at 30 fps needs 3). */
const MAX_STEPS_PER_FRAME = 12;
/** How often the HUD snapshot refreshes when no event forced an update. */
const HUD_REFRESH_SECONDS = 0.25;

function boot(): void {
  const root = document.getElementById('app');
  if (!root) throw new Error('missing #app element');
  root.style.position = 'relative';
  const canvasHost = document.createElement('div');
  const hudHost = document.createElement('div');
  canvasHost.style.cssText = 'position:absolute;inset:0';
  hudHost.style.cssText = 'position:absolute;inset:0;pointer-events:none';
  root.append(canvasHost, hudHost);

  // The seed is the only randomness that comes from outside the simulation.
  const seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
  const sim = createSim(CONTENT, seed);
  // Temporary until the shop and manual placement exist.
  for (const placement of STARTER_PLACEMENTS) dispatch(sim, { type: 'placeHero', ...placement });

  const battlefield = createBattlefield(canvasHost, sim);
  let lastMvp: { wave: number; mvp: WaveMvp } | null = null;
  const store = createHudStore(buildSnapshot(sim, lastMvp));

  /** Forwards sim events to the renderer and refreshes the HUD. */
  function flush(): void {
    const events: SimEvent[] = drainEvents(sim);
    if (events.length === 0) return;
    battlefield.onEvents(events);
    let refresh = false;
    for (const e of events) {
      if (e.type === 'damage') continue; // too frequent to drive the HUD
      refresh = true;
      if (e.type === 'waveEnd' && e.mvp) lastMvp = { wave: e.wave, mvp: e.mvp };
    }
    if (refresh) store.set(buildSnapshot(sim, lastMvp));
  }

  const send = (command: Command): void => {
    dispatch(sim, command);
    flush();
    store.set(buildSnapshot(sim, lastMvp));
  };
  mountHud(hudHost, { store, send, restart: () => window.location.reload() });

  let last = performance.now();
  let accumulator = 0;
  let sinceHudRefresh = 0;

  function frame(now: number): void {
    const dt = Math.min(MAX_FRAME_SECONDS, Math.max(0, (now - last) / 1000));
    last = now;

    accumulator += dt * sim.state.speed;
    let steps = 0;
    while (accumulator >= DT && steps < MAX_STEPS_PER_FRAME) {
      step(sim);
      accumulator -= DT;
      steps++;
    }
    if (steps === MAX_STEPS_PER_FRAME) accumulator = 0; // too slow to keep up: drop the backlog
    flush();

    sinceHudRefresh += dt;
    if (sinceHudRefresh >= HUD_REFRESH_SECONDS) {
      sinceHudRefresh = 0;
      store.set(buildSnapshot(sim, lastMvp));
    }

    // Interpolate only while the sim is advancing; otherwise show the latest state.
    battlefield.render(sim.state.phase === 'combat' ? accumulator / DT : 1, dt);
    requestAnimationFrame(frame);
  }

  // Browsers stop requestAnimationFrame in hidden tabs. Restart the clock on return
  // so the time away is not simulated.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) last = performance.now();
  });

  battlefield.render(1, 0); // first frame before anything else loads
  requestAnimationFrame(frame);
}

boot();
