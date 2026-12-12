import { describe, expect, it } from 'vitest';
import { CONTENT } from '@/data';
import { PROGRESSION } from '@/data/progression';
import { newAccount } from '@/meta/account';
import { memoryStore } from '@/meta/storage';
import { createSim, dispatch, finishHeroes, step, type Sim } from '@/sim';
import { advanceTutorial, currentTip, dismissTip, loadTutorial, saveTutorial, tipLinger } from './tutorial';

const account = newAccount(PROGRESSION);
const newSim = (): Sim => createSim(CONTENT, 5, { heroPool: account.unlockedHeroes });

function buyCheapest(sim: Sim): number {
  const offers = sim.state.shop.heroes;
  let best = -1;
  offers.forEach((o, slot) => {
    if (o && (best < 0 || o.price < offers[best]!.price)) best = slot;
  });
  expect(dispatch(sim, { type: 'buyHero', slot: best }).ok).toBe(true);
  return sim.state.bench[sim.state.bench.length - 1]!.uid;
}

describe('first-run tips', () => {
  it('walks hire, place, finish and start in order, each ending when the player does it', () => {
    const sim = newSim();
    const state = { next: 0, off: false, early: [] };
    advanceTutorial(state, sim);
    expect(currentTip(state, sim)?.id).toBe('hire');

    const uid = buyCheapest(sim);
    expect(advanceTutorial(state, sim)).toBe(true);
    expect(currentTip(state, sim)?.id).toBe('place');

    expect(dispatch(sim, { type: 'placeHero', heroUid: uid, col: 3, row: 3 }).ok).toBe(true);
    advanceTutorial(state, sim);
    expect(currentTip(state, sim)).toMatchObject({ id: 'finish', anchor: 'builder', step: 3 });

    finishHeroes(sim);
    advanceTutorial(state, sim);
    expect(currentTip(state, sim)).toMatchObject({ id: 'start', anchor: 'start', step: 4 });

    expect(dispatch(sim, { type: 'startWave' }).ok).toBe(true);
    advanceTutorial(state, sim);
    expect(currentTip(state, sim)?.id).toBe('focus');

    // Right after wave 1: Command, then the Armoury.
    while (sim.state.phase === 'combat') step(sim);
    advanceTutorial(state, sim);
    expect(currentTip(state, sim)).toMatchObject({ id: 'command', anchor: 'command' });
    dismissTip(state, sim);
    expect(currentTip(state, sim)?.id).toBe('items');
  });

  it('shows Command early, when a second hero waits on the bench before wave 1', () => {
    const sim = newSim();
    sim.state.gold = 500;
    const first = buyCheapest(sim);
    const second = buyCheapest(sim);
    const state = { next: 0, off: false, early: [] as string[] };
    advanceTutorial(state, sim);
    expect(currentTip(state, sim)?.id).toBe('place');

    expect(dispatch(sim, { type: 'placeHero', heroUid: first, col: 3, row: 3 }).ok).toBe(true);
    advanceTutorial(state, sim);
    // The field is full (Command 1) and a hero waits: Command goes before the Builder tip.
    expect(sim.state.command).toBe(1);
    expect(currentTip(state, sim)).toMatchObject({ id: 'command', anchor: 'command' });

    expect(dispatch(sim, { type: 'buyCommand' }).ok).toBe(true);
    expect(advanceTutorial(state, sim)).toBe(true);
    expect(state.early).toEqual(['command']);
    expect(currentTip(state, sim)?.id).toBe('finish');

    // Its place in the list is skipped later on.
    expect(dispatch(sim, { type: 'placeHero', heroUid: second, col: 3, row: 4 }).ok).toBe(true);
    finishHeroes(sim);
    expect(dispatch(sim, { type: 'startWave' }).ok).toBe(true);
    while (sim.state.phase === 'combat') step(sim);
    advanceTutorial(state, sim);
    expect(currentTip(state, sim)?.id).toBe('items');
  });

  it('"Got it" on an early tip lets the tip whose turn it is show again', () => {
    const sim = newSim();
    sim.state.gold = 500;
    const first = buyCheapest(sim);
    buyCheapest(sim);
    expect(dispatch(sim, { type: 'placeHero', heroUid: first, col: 3, row: 3 }).ok).toBe(true);
    const state = { next: 0, off: false, early: [] as string[] };
    advanceTutorial(state, sim);
    expect(currentTip(state, sim)?.id).toBe('command');
    dismissTip(state, sim);
    expect(state.early).toEqual(['command']);
    expect(currentTip(state, sim)?.id).toBe('finish');
  });

  it('teaches Train once gold buys a level, then the Portal', () => {
    const sim = newSim();
    const uid = buyCheapest(sim);
    expect(dispatch(sim, { type: 'placeHero', heroUid: uid, col: 3, row: 3 }).ok).toBe(true);
    finishHeroes(sim);
    // Test set-up only: the run stands between waves 2 and 3 with gold to spend.
    sim.state.wave = 2;
    sim.state.gold = 500;
    const state = { next: 9, off: false, early: [] };
    advanceTutorial(state, sim);
    expect(currentTip(state, sim)).toMatchObject({ id: 'train', anchor: 'roster' });
    expect(dispatch(sim, { type: 'trainHero', heroUid: uid }).ok).toBe(true);
    advanceTutorial(state, sim);
    expect(currentTip(state, sim)).toMatchObject({ id: 'portal', step: 11, total: 11 });
    dismissTip(state, sim);
    expect(currentTip(state, sim)).toBeNull();
    expect(state.next).toBe(11);
  });

  it('"Got it" ends one tip, "Skip tips" ends them all, and the place survives a reload', () => {
    const sim = newSim();
    const store = memoryStore();
    const state = loadTutorial(store);
    dismissTip(state, sim);
    // The next tip (place) waits for its moment: no hero is bought yet.
    expect(currentTip(state, sim)).toBeNull();
    saveTutorial(store, state);
    expect(loadTutorial(store)).toEqual({ next: 1, off: false, early: [] });

    state.off = true;
    buyCheapest(sim);
    expect(advanceTutorial(state, sim)).toBe(false);
    expect(currentTip(state, sim)).toBeNull();
  });

  it('starts over from a damaged save', () => {
    const store = memoryStore();
    store.setItem('riftward.tutorial', '{not json');
    expect(loadTutorial(store)).toEqual({ next: 0, off: false, early: [] });
  });

  it('moves a save from the first list (before the Builder tips) to this one', () => {
    const store = memoryStore();
    // Hire, place, start and focus were done; Items was next.
    store.setItem('riftward.tutorial', JSON.stringify({ next: 4, off: false }));
    expect(loadTutorial(store)).toEqual({ next: 2, off: false, early: ['start', 'focus'] });
    // Every tip was done: only the new Builder tip is left.
    store.setItem('riftward.tutorial', JSON.stringify({ next: 10, off: true }));
    const done = loadTutorial(store);
    expect(done).toMatchObject({ next: 2, off: true });

    const sim = newSim();
    done.off = false;
    const uid = buyCheapest(sim);
    expect(dispatch(sim, { type: 'placeHero', heroUid: uid, col: 3, row: 3 }).ok).toBe(true);
    advanceTutorial(done, sim);
    expect(currentTip(done, sim)?.id).toBe('finish');
    finishHeroes(sim);
    advanceTutorial(done, sim);
    expect(currentTip(done, sim)).toBeNull();
    expect(done.next).toBe(11);
  });

  it('holds only the Builder tip, which ends without the player acting', () => {
    expect(tipLinger('finish')).toBeGreaterThanOrEqual(8);
    expect(tipLinger('place')).toBe(0);
  });
});
