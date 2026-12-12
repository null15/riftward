import { describe, expect, it, vi } from 'vitest';
import { createHudStore, type HudSnapshot } from './store';

/** Only the shape matters here, so the sections are small stand-ins. */
function snapshot(over: Record<string, unknown> = {}): HudSnapshot {
  return {
    top: { gold: 100, wave: 1 },
    shop: { open: true, heroes: [{ slot: 0, price: 50 }] },
    roster: { heroes: [] },
    hero: null,
    stash: { items: [] },
    talentPick: null,
    contracts: { list: [] },
    summary: null,
    result: null,
    account: { level: 1 },
    menu: { open: false, title: false },
    ...over,
  } as unknown as HudSnapshot;
}

describe('HUD store', () => {
  it('does not notify when the new snapshot holds the same values', () => {
    const store = createHudStore(snapshot());
    const listener = vi.fn();
    store.subscribe(listener);
    const before = store.get();
    store.set(snapshot());
    expect(listener).not.toHaveBeenCalled();
    expect(store.get()).toBe(before);
  });

  it('replaces only the sections that changed', () => {
    const store = createHudStore(snapshot());
    const listener = vi.fn();
    store.subscribe(listener);
    const before = store.get();
    store.set(snapshot({ top: { gold: 50, wave: 1 }, hero: { uid: 3 } }));
    expect(listener).toHaveBeenCalledTimes(1);
    const after = store.get();
    expect(after).not.toBe(before);
    expect(after.top).toEqual({ gold: 50, wave: 1 });
    expect(after.hero).toEqual({ uid: 3 });
    // Untouched sections keep their identity, so their panels do not render again.
    expect(after.shop).toBe(before.shop);
    expect(after.roster).toBe(before.roster);
    expect(after.account).toBe(before.account);
  });

  it('sees a section going back to null and stops notifying after unsubscribe', () => {
    const store = createHudStore(snapshot({ summary: { wave: 2 } }));
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    store.set(snapshot());
    expect(store.get().summary).toBeNull();
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    store.set(snapshot({ top: { gold: 1, wave: 9 } }));
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
