import type { GameSpeed, Phase } from '@/sim';

/** What the HUD shows. Built from sim state by the app layer; the UI never reads the sim directly. */
export interface HudSnapshot {
  phase: Phase;
  /** Wave shown to the player: the running wave, or the next one during prep. */
  wave: number;
  totalWaves: number;
  gold: number;
  baseHp: number;
  maxBaseHp: number;
  speed: GameSpeed;
  enemiesAlive: number;
  /** MVP of the last finished wave. */
  mvp: { wave: number; heroName: string; damage: number; kills: number; topHit: number } | null;
}

export interface HudStore {
  get(): HudSnapshot;
  /** Replaces the snapshot. Subscribers are only notified when a field changed. */
  set(next: HudSnapshot): void;
  subscribe(listener: () => void): () => void;
}

/**
 * Tiny external store for React (useSyncExternalStore). The game loop pushes
 * snapshots a few times per second and on events, so React never renders per frame.
 */
export function createHudStore(initial: HudSnapshot): HudStore {
  let current = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => current,
    set(next) {
      if (sameSnapshot(current, next)) return;
      current = next;
      for (const listener of listeners) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

function sameSnapshot(a: HudSnapshot, b: HudSnapshot): boolean {
  return (
    a.phase === b.phase &&
    a.wave === b.wave &&
    a.totalWaves === b.totalWaves &&
    a.gold === b.gold &&
    a.baseHp === b.baseHp &&
    a.maxBaseHp === b.maxBaseHp &&
    a.speed === b.speed &&
    a.enemiesAlive === b.enemiesAlive &&
    a.mvp?.wave === b.mvp?.wave &&
    a.mvp?.damage === b.mvp?.damage
  );
}
