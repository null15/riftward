import { useActions, useSection } from '@/ui/context';
import { Button } from '@/ui/kit/button';
import { cn } from '@/ui/lib/utils';
import { Lines, Panel, RARITY_BORDER, RARITY_TEXT } from '@/ui/parts';

/** Items that no hero carries. Click equips to the selected hero; three of one rarity merge into one of the next. */
export function StashPanel() {
  const stash = useSection('stash');
  const { send } = useActions();
  if (stash.items.length === 0) return null;
  const target = stash.equipTo;
  return (
    <Panel
      title="Stash"
      aside={<span className="text-[0.68rem] text-muted-foreground">{target ? `Click to give to ${target.name.split(' ')[0]}` : 'Select a hero to equip'}</span>}
    >
      {stash.merges.length > 0 && (
        <div className="mb-1 flex flex-wrap gap-1">
          {stash.merges.map((merge) => (
            <Button key={merge.rarity} size="xs" variant="outline" onClick={() => send({ type: 'mergeItems', itemUids: merge.uids })}>
              Merge {stash.mergeCount} {merge.rarity} → 1 <span className={RARITY_TEXT[merge.into]}>{merge.into}</span>
            </Button>
          ))}
        </div>
      )}
      <div className="max-h-40 space-y-1 overflow-y-auto pr-0.5">
        {stash.items.map((item) => (
          <div key={item.uid} className={cn('flex items-center gap-1 rounded border bg-white/5 px-2 py-1', RARITY_BORDER[item.rarity])}>
            <button
              type="button"
              className="min-w-0 flex-1 text-left enabled:hover:brightness-125 disabled:opacity-70"
              disabled={!target || !target.free}
              title={target && !target.free ? `${target.name} has no free slot` : undefined}
              onClick={() => target && send({ type: 'equipItem', itemUid: item.uid, heroUid: target.uid })}
            >
              <span className={cn('block truncate text-xs font-semibold', RARITY_TEXT[item.rarity])}>{item.name}</span>
              <Lines lines={item.lines} clamp />
            </button>
            <Button size="xs" variant="ghost" title="Sell" onClick={() => send({ type: 'sellItem', itemUid: item.uid })}>
              {item.sell}g
            </Button>
          </div>
        ))}
      </div>
    </Panel>
  );
}
