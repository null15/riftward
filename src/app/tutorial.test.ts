import { describe, expect, it } from 'vitest';
import { CONTENT } from '@/data';
import { PROGRESSION } from '@/data/progression';
import { newAccount } from '@/meta/account';
import { memoryStore } from '@/meta/storage';
import { createSim, dispatch, type Sim } from '@/sim';
import { advanceTutorial, currentTip, dismissTip, loadTutorial, saveTutorial } from './tutorial';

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
  it('walks hire, place and start in order, each ending when the player does it', () => {
    const sim = newSim();
    const state = { next: 0, off: false };
    advanceTutorial(state, sim);
    expect(currentTip(state, sim)?.id).toBe('hire');

    const uid = buyCheapest(sim);
    expect(advanceTutorial(state, sim)).toBe(true);
    expect(currentTip(state, sim)?.id).toBe('place');

    const lawn = sim.map.def.buildAreas![0]!;
    expect(dispatch(sim, { type: 'placeHero', heroUid: uid, col: lawn[0], row: lawn[1] }).ok).toBe(true);
    advanceTutorial(state, sim);
    expect(currentTip(state, sim)).toMatchObject({ id: 'start', anchor: 'start', step: 3 });

    expect(dispatch(sim, { type: 'startWave' }).ok).toBe(true);
    advanceTutorial(state, sim);
    expect(currentTip(state, sim)?.id).toBe('focus');
  });

  it('"Got it" ends one tip, "Skip tips" ends them all, and the place survives a reload', () => {
    const sim = newSim();
    const store = memoryStore();
    const state = loadTutorial(store);
    dismissTip(state);
    // The next tip (place) waits for its moment: no hero is bought yet.
    expect(currentTip(state, sim)).toBeNull();
    saveTutorial(store, state);
    expect(loadTutorial(store)).toEqual({ next: 1, off: false });

    state.off = true;
    buyCheapest(sim);
    expect(advanceTutorial(state, sim)).toBe(false);
    expect(currentTip(state, sim)).toBeNull();
  });

  it('starts over from a damaged save', () => {
    const store = memoryStore();
    store.setItem('riftward.tutorial', '{not json');
    expect(loadTutorial(store)).toEqual({ next: 0, off: false });
  });
});
