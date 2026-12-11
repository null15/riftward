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

export interface HeadlessOptions {
  maxSteps: number;
  /** Called before every wave: shop, place, equip, pick talents, sign contracts. */
  onPrep?: (sim: Sim) => void;
  /** Called after every step that produced events, so a bot can react (pick a talent, equip a drop). */
  onEvents?: (sim: Sim, events: readonly SimEvent[]) => void;
  keepEvents?: boolean;
  stopAfterWave?: number;
}

/**
 * Plays a sim to its end without rendering. Used by tests and by the balance
 * bot (tools/balance). The callbacks may only use `dispatch`.
 */
export function runHeadless(sim: Sim, opts: HeadlessOptions): HeadlessResult {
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
    if (drained.length > 0) {
      if (opts.keepEvents) for (const e of drained) events.push(e);
      opts.onEvents?.(sim, drained);
    }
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
