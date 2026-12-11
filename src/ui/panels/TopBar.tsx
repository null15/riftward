import type { GameSpeed, WaveKind } from '@/sim';
import { useActions, useSection } from '@/ui/context';
import { Button } from '@/ui/kit/button';
import { Bar, Gold, formatNumber } from '@/ui/parts';

const SPEEDS: GameSpeed[] = [1, 2, 3];
const KIND_LABEL: Record<WaveKind, string | null> = { normal: null, elite: 'Elite', boss: 'Boss', final: 'Final boss' };

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col leading-tight">
      <span className="text-[0.6rem] tracking-wider text-muted-foreground uppercase">{label}</span>
      <span className="text-sm font-semibold tabular-nums">{children}</span>
    </div>
  );
}

/** Wave, gold, citadel HP, speed, pause and the start button. */
export function TopBar() {
  const top = useSection('top');
  const { send, togglePause, setMenu } = useActions();
  const prep = top.phase === 'prep';
  const combat = top.phase === 'combat';
  const kind = KIND_LABEL[top.waveKind];
  const noHeroes = prep && top.fielded === 0;
  // A hint only while nothing more specific is on screen: the roster explains placement once a hero is owned.
  const hint = top.notice ?? (noHeroes && top.benched === 0 ? 'Recruit a hero in the shop, then click a hero spot beside the road.' : combat && top.paused ? 'Paused. Press Space to resume.' : null);

  return (
    <header className="pointer-events-auto relative flex items-center justify-between gap-3 rounded-md border border-white/15 bg-background/90 px-3 py-1.5 shadow-lg backdrop-blur-sm">
      <div className="flex items-center gap-4">
        <Button size="sm" variant="outline" onClick={() => setMenu(true)}>
          Menu
        </Button>
        <Stat label="Adventure">{top.tier}</Stat>
        <Stat label={prep ? 'Next wave' : 'Wave'}>
          {top.wave} / {top.totalWaves}
          {kind && <span className="ml-1.5 rounded bg-red-500/25 px-1 py-px text-[0.65rem] font-semibold text-red-300 uppercase">{kind}</span>}
        </Stat>
        <Stat label="Enemies">{formatNumber(top.enemiesLeft)}</Stat>
        {top.affixes.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {top.affixes.map((affix) => (
              <span key={affix.name} title={affix.description} className="rounded border border-fuchsia-400/40 bg-fuchsia-500/15 px-1.5 py-px text-[0.65rem] text-fuchsia-200">
                {affix.name}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center gap-3">
        <Stat label="Gold">
          <Gold amount={top.gold} />
        </Stat>
        <div className="w-28">
          <span className="text-[0.6rem] tracking-wider text-muted-foreground uppercase">Citadel</span>
          <Bar value={top.baseHp} max={top.maxBaseHp} fill="bg-emerald-500/80">
            {top.baseHp} / {top.maxBaseHp}
          </Bar>
        </div>
        {top.focus && (
          <Button size="sm" variant="outline" title="Heroes go back to their own targets" onClick={() => send({ type: 'setFocus', enemyId: null })}>
            Clear focus
          </Button>
        )}
        <div className="flex gap-1" role="group" aria-label="Game speed">
          {SPEEDS.map((speed) => (
            <Button
              key={speed}
              size="sm"
              variant={top.speed === speed ? 'default' : 'outline'}
              aria-pressed={top.speed === speed}
              onClick={() => send({ type: 'setSpeed', speed })}
            >
              {speed}×
            </Button>
          ))}
        </div>
        {combat ? (
          <Button className="w-28" variant={top.paused ? 'default' : 'outline'} onClick={togglePause}>
            {top.paused ? 'Resume' : 'Pause'}
          </Button>
        ) : (
          <Button className="w-28" disabled={!prep} title={noHeroes ? 'No hero is on the field' : 'Space'} onClick={() => send({ type: 'startWave' })}>
            Start wave
          </Button>
        )}
      </div>

      {hint && (
        <div className="pointer-events-none absolute top-full left-1/2 z-10 mt-2 -translate-x-1/2 rounded-md border border-amber-300/40 bg-background/95 px-3 py-1 text-xs whitespace-nowrap text-amber-200 shadow-lg">
          {hint}
        </div>
      )}
    </header>
  );
}
