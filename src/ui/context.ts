import { createContext, useContext, useSyncExternalStore } from 'react';
import type { HudActions, HudSnapshot, HudStore } from '@/ui/store';

export interface HudContextValue {
  store: HudStore;
  actions: HudActions;
}

export const HudContext = createContext<HudContextValue | null>(null);

function useHud(): HudContextValue {
  const value = useContext(HudContext);
  if (!value) throw new Error('HUD components must render inside <Hud>');
  return value;
}

/** One section of the snapshot. The component renders again only when that section changed. */
export function useSection<K extends keyof HudSnapshot>(key: K): HudSnapshot[K] {
  const { store } = useHud();
  return useSyncExternalStore(store.subscribe, () => store.get()[key]);
}

export function useActions(): HudActions {
  return useHud().actions;
}
