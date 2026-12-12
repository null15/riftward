import { dispatch, drainEvents, step, type Sim } from './sim';
import type { SimEvent } from './types';

export interface HeadlessResult {
  /** 'stopped' = ended early by stopAfterWave, 'timeout' = maxSteps ran out. */
  outcome: 'won' | 'lost' | 'stopped' | 'timeout';
  /** Last wave that was started. */
  wave: number;
  /** Combat steps. */
  steps: number;
  /** Prep-phase steps spent waiting for the Builder to finish heroes. */
  prepSteps: number;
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

/** Most prep steps finishHeroes spends: two minutes of game time. */
const MAX_FINISH_STEPS = 120 * 30;

/**
 * Prep phase: steps the Builder until every hero on the field is finished, sending it to the next
 * unfinished hero (in field order) whenever it has no job, the way a player right-clicks them one by
 * one. Returns the steps taken. Throws when the Builder never gets there (a soft-lock).
 */
export function finishHeroes(sim: Sim, onEvents?: (events: readonly SimEvent[]) => void): number {
  let steps = 0;
  for (;;) {
    const waiting = sim.state.heroes.find((h) => h.progress < 1);
    if (!waiting) return steps;
    if (steps >= MAX_FINISH_STEPS) throw new Error(`finishHeroes: hero ${waiting.uid} is still unfinished after ${steps} steps`);
    if (sim.state.builder.job === null) dispatch(sim, { type: 'builderFinish', heroUid: waiting.uid });
    step(sim);
    steps += 1;
    const drained = drainEvents(sim);
    if (drained.length > 0) onEvents?.(drained);
  }
}

/**
 * Plays a sim to its end without rendering. Used by tests and by the balance
 * bot (tools/balance). The callbacks may only use `dispatch`. Before each wave,
 * after `onPrep`, the Builder finishes every hero on the field (finishHeroes),
 * as a patient player would let it.
 */
export function runHeadless(sim: Sim, opts: HeadlessOptions): HeadlessResult {
  const events: SimEvent[] = [];
  let steps = 0;
  let prepSteps = 0;
  const handle = (drained: readonly SimEvent[]): void => {
    if (opts.keepEvents) for (const e of drained) events.push(e);
    opts.onEvents?.(sim, drained);
  };
  while (steps < opts.maxSteps) {
    const phase = sim.state.phase;
    if (phase === 'won' || phase === 'lost') break;
    if (phase === 'prep') {
      if (opts.stopAfterWave !== undefined && sim.state.wave >= opts.stopAfterWave) break;
      opts.onPrep?.(sim);
      prepSteps += finishHeroes(sim, handle);
      dispatch(sim, { type: 'startWave' });
    }
    step(sim);
    steps += 1;
    const drained = drainEvents(sim);
    if (drained.length > 0) handle(drained);
  }
  const phase = sim.state.phase;
  return {
    outcome: phase === 'won' ? 'won' : phase === 'lost' ? 'lost' : steps < opts.maxSteps ? 'stopped' : 'timeout',
    wave: sim.state.wave,
    steps,
    prepSteps,
    baseHp: sim.state.baseHp,
    events,
  };
}
