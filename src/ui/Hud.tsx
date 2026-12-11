import { useMemo } from 'react';
import { HudContext } from '@/ui/context';
import { ContractsPanel } from '@/ui/panels/ContractsPanel';
import { MenuScreen, ResultScreen } from '@/ui/panels/EndScreens';
import { HeroPanel } from '@/ui/panels/HeroPanel';
import { RosterBar } from '@/ui/panels/RosterBar';
import { ShopPanel } from '@/ui/panels/ShopPanel';
import { StashPanel } from '@/ui/panels/StashPanel';
import { SummaryCard } from '@/ui/panels/SummaryCard';
import { TalentDialog } from '@/ui/panels/TalentDialog';
import { TopBar } from '@/ui/panels/TopBar';
import type { HudActions, HudStore } from '@/ui/store';

export interface HudProps {
  store: HudStore;
  /** The HUD has no other way to change the game or the view. */
  actions: HudActions;
}

/**
 * The whole HUD: a plain layout of small panels, each reading one section of
 * the snapshot. Top bar, shop and contracts on the left, the selected hero and
 * the stash on the right, the roster at the bottom, dialogs on top. Empty
 * space lets the pointer through to the battlefield.
 */
export function Hud({ store, actions }: HudProps) {
  const value = useMemo(() => ({ store, actions }), [store, actions]);
  return (
    <HudContext.Provider value={value}>
      <div className="pointer-events-none absolute inset-0 flex flex-col gap-2 p-2 text-foreground select-none [@media(max-height:700px)]:gap-1 [@media(max-height:700px)]:p-1">
        <TopBar />
        <div className="flex min-h-0 flex-1 gap-2 [@media(max-height:700px)]:gap-1">
          <aside className="flex w-64 shrink-0 flex-col gap-2 overflow-y-auto xl:w-72 [@media(max-height:700px)]:gap-1">
            <ShopPanel />
            <ContractsPanel />
          </aside>
          <main className="flex min-w-0 flex-1 flex-col items-center justify-between gap-2 pt-8">
            <SummaryCard />
            <span />
            <RosterBar />
          </main>
          <aside className="flex w-64 shrink-0 flex-col gap-2 overflow-y-auto xl:w-72 [@media(max-height:700px)]:gap-1">
            <HeroPanel />
            <StashPanel />
          </aside>
        </div>
        <TalentDialog />
        <ResultScreen />
        <MenuScreen />
      </div>
    </HudContext.Provider>
  );
}
