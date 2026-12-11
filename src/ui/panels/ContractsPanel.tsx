import { useActions, useSection } from '@/ui/context';
import { Button } from '@/ui/kit/button';
import { cn } from '@/ui/lib/utils';
import { Panel } from '@/ui/parts';

/** Portal contracts: three offers between waves, the signed ones during a wave. */
export function ContractsPanel() {
  const contracts = useSection('contracts');
  const { send } = useActions();
  if (contracts.list.length === 0) return null;
  const full = contracts.accepted >= contracts.max;
  return (
    <Panel
      title="Portal contracts"
      aside={
        <span className="text-[0.68rem] text-muted-foreground tabular-nums">
          {contracts.accepted} / {contracts.max} signed
        </span>
      }
    >
      {contracts.open && (
        <p className="mb-1 text-[0.68rem] leading-snug text-muted-foreground [@media(max-height:820px)]:hidden">
          Extra enemies join the next wave. The reward is paid only if none of them reaches the citadel.
        </p>
      )}
      <div className="space-y-0.5">
        {contracts.list.map((c) => (
          <div
            key={c.id}
            className={cn(
              'flex items-center justify-between gap-2 rounded border px-2 py-1',
              c.leaked ? 'border-red-500/50 bg-red-500/10' : c.accepted ? 'border-amber-300/60 bg-amber-300/10' : 'border-white/10 bg-white/5',
            )}
          >
            <div className="min-w-0" title="Extra enemies join the next wave. The reward is paid only if none of them reaches the citadel.">
              <p className="truncate text-xs">
                <span className="font-semibold">{c.name}</span>
                <span className="text-muted-foreground">
                  {' '}
                  · {c.count} × {c.enemyName}
                </span>
                {c.enemyKind !== 'regular' && <span className="ml-1 text-[0.65rem] text-red-300 uppercase">{c.enemyKind}</span>}
              </p>
              <p className={cn('truncate text-[0.68rem]', c.leaked ? 'text-red-300' : 'text-amber-200')} title={c.reward}>
                {c.leaked ? 'Failed: one got through' : `Reward: ${c.reward}`}
              </p>
            </div>
            {contracts.open && (
              <Button
                size="xs"
                variant={c.accepted ? 'secondary' : 'outline'}
                aria-pressed={c.accepted}
                disabled={!c.accepted && full}
                onClick={() => send({ type: 'setContract', contractId: c.id, accepted: !c.accepted })}
              >
                {c.accepted ? 'Signed' : 'Sign'}
              </Button>
            )}
          </div>
        ))}
      </div>
    </Panel>
  );
}
