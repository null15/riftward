import { useEffect, useMemo, useState } from 'react';
import { HudContext, useSection } from '@/ui/context';
import { TargetPrompt } from '@/ui/hud/TargetPrompt';
import { BuildingWindow } from '@/ui/hud/Buildings';
import { Console } from '@/ui/hud/Console';
import { EnemyCard } from '@/ui/hud/EnemyCard';
import { GroupPanel, PlacingPrompt, WaveDock } from '@/ui/hud/General';
import { HeroCard } from '@/ui/hud/HeroCard';
import { IconSheet, Tooltip } from '@/ui/hud/kit';
import { DamageMeter } from '@/ui/hud/Meter';
import { MvpCutIn, TalentPick } from '@/ui/hud/Moments';
import { MenuScreen, ResultScreen, Title } from '@/ui/hud/Screens';
import { TopBar } from '@/ui/hud/TopBar';
import { TipCallout } from '@/ui/hud/Tutorial';
import { hudZoom } from '@/ui/hud/scale';
import '@/ui/hud/hud.css';
import type { HudActions, HudStore } from '@/ui/store';

export interface HudProps {
  store: HudStore;
  /** The HUD has no other way to change the game or the view. */
  actions: HudActions;
}

interface HudScale {
  zoom: number;
  /** The layer's size before zoom, in CSS pixels: zoomed, it fills the window. */
  width: number;
  height: number;
}

/**
 * The HUD grows with the window: drawn for 720 px tall, never smaller, and up
 * to 1.5 times on a tall screen. Set on resize, never per frame.
 *
 * The layer is sized in pixels, not percentages: with the standard CSS zoom a
 * percentage resolves against the unzoomed window, so a 1/zoom percentage
 * left the HUD in the top-left 80% of a 1080p window (owner's playtest,
 * 2026-12-12). Pixel lengths are multiplied by zoom in every engine.
 */
function useHudScale(): HudScale {
  const measure = (): HudScale => {
    const zoom = hudZoom(window.innerHeight);
    return { zoom, width: window.innerWidth / zoom, height: window.innerHeight / zoom };
  };
  const [scale, setScale] = useState(measure);
  useEffect(() => {
    const onResize = () => setScale(measure());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return scale;
}

/**
 * Two modes (DESIGN.md, "HUD brief, round 3" and "HUD round 5"). With nothing
 * selected: the top bar with the wave dock under it (Start wave, speed, the next
 * waves), the damage meter, and the console at the bottom centre (Builder, heroes,
 * Tavern offers, stash, merge; asks A42 and A43). A selected hero swaps the
 * console for her card in the same place, with the stash above her items. The Armoury and the Portal
 * open their own windows; the Tavern lights its row of the console.
 */
function Modes() {
  const hero = useSection('hero');
  const building = useSection('building');
  const menu = useSection('menu');
  const pick = useSection('talentPick');
  const enemy = useSection('enemy');
  // The meter keeps the right side only while no window wants it: the Portal's window or an enemy card. The
  // Tavern has no window any more (ask A42) and the Armoury's stands on the left.
  const meterRoom = building !== 'portal' && !enemy;
  // The title screen stands alone: no general HUD behind it.
  if (menu.title) return <Title />;
  return (
    <>
      <TopBar />
      <WaveDock />
      {hero ? (
        // Her talent cards take the stage while they are open; her card comes back after the pick.
        !pick && (
          <>
            <HeroCard />
            {!enemy && <DamageMeter />}
            <EnemyCard />
          </>
        )
      ) : (
        <>
          {!pick && <Console />}
          <PlacingPrompt />
          <GroupPanel />
          {building && <BuildingWindow />}
          {meterRoom && <DamageMeter />}
          <EnemyCard />
          <TargetPrompt />
        </>
      )}
      <TipCallout />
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
      <div className="hud" style={{ zoom: scale.zoom, right: 'auto', bottom: 'auto', width: `${scale.width}px`, height: `${scale.height}px` }}>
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
