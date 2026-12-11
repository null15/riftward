import { useActions, useSection } from '@/ui/context';
import { Button } from '@/ui/kit/button';
import { Bar, Dot, Gold, Panel, formatCompact } from '@/ui/parts';

/** What the last wave did: gold, MVP, damage per hero and contract results. */
export function SummaryCard() {
  const summary = useSection('summary');
  const { closeSummary } = useActions();
  if (!summary) return null;
  const top = summary.heroes[0]?.damage ?? 0;
  return (
    <Panel
      className="w-80"
      title={`Wave ${summary.wave} cleared`}
      aside={
        <Button size="xs" variant="ghost" onClick={closeSummary}>
          Close
        </Button>
      }
    >
      <p className="text-xs">
        Wave reward <Gold amount={summary.gold} />
        {summary.leaks > 0 && <span className="ml-2 text-red-300">{summary.leaks} got through</span>}
      </p>
      {summary.mvp && (
        <div className="mt-1.5 rounded border border-amber-300/50 bg-amber-300/10 px-2 py-1">
          <p className="text-[0.62rem] tracking-wider text-amber-200 uppercase">MVP</p>
          <p className="flex items-center gap-1.5 text-sm font-semibold">
            <Dot color={summary.mvp.color} />
            {summary.mvp.name}
          </p>
          <p className="text-[0.7rem] text-muted-foreground">
            {formatCompact(summary.mvp.damage)} damage · {summary.mvp.kills} kills · top hit {formatCompact(summary.mvp.topHit)}
          </p>
        </div>
      )}
      {summary.heroes.length > 1 && (
        <div className="mt-1.5 space-y-0.5">
          {summary.heroes.map((hero) => (
            <div key={hero.name} className="flex items-center gap-1.5 text-[0.68rem]">
              <span className="w-16 truncate">{hero.name.split(' ')[0]}</span>
              <Bar value={hero.damage} max={top} fill="bg-amber-400/70" className="h-2.5 flex-1" />
              <span className="w-12 text-right tabular-nums">{formatCompact(hero.damage)}</span>
            </div>
          ))}
        </div>
      )}
      {summary.contracts.map((c, i) => (
        <p key={i} className={`mt-1 text-[0.7rem] ${c.success ? 'text-emerald-300' : 'text-red-300'}`}>
          {c.name}: {c.success ? `paid ${c.reward}` : 'failed, no reward'}
        </p>
      ))}
    </Panel>
  );
}
