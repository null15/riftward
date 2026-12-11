import { dispatch, drainEvents, step, type Sim } from './sim';
import type { SimEvent } from './types';

export interface HeadlessResult {
  /** 'stopped' = ended early by stopAfterWave, 'timeout' = maxSteps ran out. */
  outcome: 'won' | 'lost' | 'stopped' | 'timeout';
  /** Last wave that was started. */
  wave: number;
  steps: number;
  baseHp: number;
  events: SimEvent[];
}

/**
 * Plays a sim to its end without rendering. `onPrep` is called before every
 * wave so a bot can place heroes (and later shop, equip and pick talents).
 * Used by tests now and by the balance bot later.
 */
export function runHeadless(
  sim: Sim,
  opts: { maxSteps: number; onPrep?: (sim: Sim) => void; keepEvents?: boolean; stopAfterWave?: number },
): HeadlessResult {
  const events: SimEvent[] = [];
  let steps = 0;
  while (steps < opts.maxSteps) {
    const phase = sim.state.phase;
    if (phase === 'won' || phase === 'lost') break;
    if (phase === 'prep') {
      if (opts.stopAfterWave !== undefined && sim.state.wave >= opts.stopAfterWave) break;
      opts.onPrep?.(sim);
      dispatch(sim, { type: 'startWave' });
    }
    step(sim);
    steps += 1;
    const drained = drainEvents(sim);
    if (opts.keepEvents) for (const e of drained) events.push(e);
  }
  const phase = sim.state.phase;
  return {
    outcome: phase === 'won' ? 'won' : phase === 'lost' ? 'lost' : steps < opts.maxSteps ? 'stopped' : 'timeout',
    wave: sim.state.wave,
    steps,
    baseHp: sim.state.baseHp,
    events,
  };
}
