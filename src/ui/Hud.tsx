import { useEffect, useMemo, useState } from 'react';
import { HudContext, useSection } from '@/ui/context';
import { BuildingWindow } from '@/ui/hud/Buildings';
import { Go, Roster } from '@/ui/hud/General';
import { HeroCard, Stash } from '@/ui/hud/HeroCard';
import { IconSheet, Tooltip } from '@/ui/hud/kit';
import { MvpCutIn, Summary, TalentPick } from '@/ui/hud/Moments';
import { MenuScreen, ResultScreen, Title } from '@/ui/hud/Screens';
import { TopBar } from '@/ui/hud/TopBar';
import '@/ui/hud/hud.css';
import type { HudActions, HudStore } from '@/ui/store';

export interface HudProps {
  store: HudStore;
  /** The HUD has no other way to change the game or the view. */
  actions: HudActions;
}

/**
 * The HUD grows with the window: drawn for 720 px tall, never smaller, and up
 * to 1.5 times on a tall screen. Set on resize, never per frame.
 */
function useHudScale(): number {
  const measure = () => Math.min(1.5, Math.max(1, window.innerHeight / 860));
  const [scale, setScale] = useState(measure);
  useEffect(() => {
    const onResize = () => setScale(measure());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return scale;
}

/**
 * Two modes (DESIGN.md, "HUD brief, round 3"). With nothing selected, a small
 * general HUD: the top bar, the hero column and Start wave. A selected hero
 * swaps the column and Start wave for her card and the stash. A building opens
 * its own window beside the general HUD. The top bar stays in both modes.
 */
function Modes() {
  const hero = useSection('hero');
  const building = useSection('building');
  const menu = useSection('menu');
  // The title screen stands alone: no general HUD behind it.
  if (menu.title) return <Title />;
  return (
    <>
      <TopBar />
      {hero ? (
        <>
          <HeroCard />
          <Stash />
        </>
      ) : (
        <>
          <Roster />
          <Go />
          {building && <BuildingWindow />}
        </>
      )}
      <Summary />
      <TalentPick />
      <MvpCutIn />
      <ResultScreen />
      <MenuScreen />
    </>
  );
}

export function Hud({ store, actions }: HudProps) {
  const value = useMemo(() => ({ store, actions }), [store, actions]);
  const scale = useHudScale();
  return (
    <HudContext.Provider value={value}>
      {/* Zoom scales lengths, so the layer is made smaller by the same factor to still fill the window. */}
      <div className="hud" style={{ zoom: scale, right: 'auto', bottom: 'auto', width: `${100 / scale}%`, height: `${100 / scale}%` }}>
        <IconSheet />
        <Modes />
      </div>
      {/* Tooltips are placed in window pixels, outside the zoomed layer. */}
      <div className="hud">
        <Tooltip />
      </div>
    </HudContext.Provider>
  );
}
