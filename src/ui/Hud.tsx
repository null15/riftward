import { useEffect, useSyncExternalStore } from 'react';
import type { Command, GameSpeed } from '@/sim';
import { Button } from '@/ui/kit/button';
import type { HudStore } from '@/ui/store';

const SPEEDS: GameSpeed[] = [1, 2, 3];
const number = new Intl.NumberFormat('en-US');

export interface HudProps {
  store: HudStore;
  /** Sends a command to the simulation. The HUD has no other way to change the game. */
  send: (command: Command) => void;
  restart: () => void;
}

/** Minimal neutral HUD. Replaced once a mockup direction is chosen (docs/mockups). */
export function Hud({ store, send, restart }: HudProps) {
  const s = useSyncExternalStore(store.subscribe, store.get);
  const over = s.phase === 'won' || s.phase === 'lost';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Space') {
        e.preventDefault();
        send({ type: 'startWave' });
      } else if (e.key === '1' || e.key === '2' || e.key === '3') {
        send({ type: 'setSpeed', speed: Number(e.key) as GameSpeed });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [send]);

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-4 text-foreground select-none">
      <header className="flex items-start justify-between gap-4">
        <div className="pointer-events-auto flex items-center gap-4 rounded-lg border bg-background/85 px-4 py-2 backdrop-blur">
          <Stat label="Wave" value={`${s.wave} / ${s.totalWaves}`} />
          <Stat label="Enemies" value={s.phase === 'combat' ? number.format(s.enemiesAlive) : '–'} />
        </div>
        <div className="pointer-events-auto flex items-center gap-4 rounded-lg border bg-background/85 px-4 py-2 backdrop-blur">
          <Stat label="Gold" value={number.format(s.gold)} />
          <Stat label="Base HP" value={`${s.baseHp} / ${s.maxBaseHp}`} />
          <div className="flex gap-1" role="group" aria-label="Game speed">
            {SPEEDS.map((speed) => (
              <Button
                key={speed}
                size="sm"
                variant={s.speed === speed ? 'default' : 'outline'}
                aria-pressed={s.speed === speed}
                onClick={() => send({ type: 'setSpeed', speed })}
              >
                {speed}×
              </Button>
            ))}
          </div>
          <Button disabled={s.phase !== 'prep'} onClick={() => send({ type: 'startWave' })}>
            Start wave
          </Button>
        </div>
      </header>

      <footer className="flex flex-col items-center gap-2">
        {over && (
          <div className="pointer-events-auto flex items-center gap-4 rounded-lg border bg-background/90 px-5 py-3 backdrop-blur">
            <span className="text-lg font-semibold">
              {s.phase === 'won' ? 'Adventure cleared' : `The citadel fell on wave ${s.wave}`}
            </span>
            <Button onClick={restart}>Play again</Button>
          </div>
        )}
        {s.mvp && (
          <div className="rounded-lg border bg-background/85 px-4 py-2 text-sm backdrop-blur">
            <span className="text-muted-foreground">Wave {s.mvp.wave} MVP</span>{' '}
            <span className="font-semibold">{s.mvp.heroName}</span>{' '}
            <span className="text-muted-foreground">
              · {number.format(s.mvp.damage)} damage · {s.mvp.kills} kills · top hit {number.format(s.mvp.topHit)}
            </span>
          </div>
        )}
        {s.phase === 'prep' && (
          <div className="text-xs text-muted-foreground">Space starts the wave · 1 / 2 / 3 set the speed</div>
        )}
      </footer>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col leading-tight">
      <span className="text-[0.65rem] tracking-wider text-muted-foreground uppercase">{label}</span>
      <span className="text-base font-semibold tabular-nums">{value}</span>
    </div>
  );
}
