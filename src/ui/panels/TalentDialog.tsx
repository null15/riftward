import { useActions, useSection } from '@/ui/context';
import { Button } from '@/ui/kit/button';
import { cn } from '@/ui/lib/utils';
import { Lines, Overlay } from '@/ui/parts';

/** Three talent cards from the hero's own pool. The pick is final. */
export function TalentDialog() {
  const pick = useSection('talentPick');
  const { send, closeTalent } = useActions();
  if (!pick) return null;
  return (
    <Overlay>
      <div className="w-full max-w-3xl rounded-lg border border-white/20 bg-background/95 p-4 shadow-2xl">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-base font-semibold">
            {pick.ultimate ? 'Choose an ultimate' : 'Choose a talent'} for {pick.heroName}
          </h2>
          <span className="text-xs text-muted-foreground">
            Level {pick.heroLevel} · slot {pick.slot + 1}
            {pick.more > 0 && ` · ${pick.more} more waiting`}
          </span>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-3">
          {pick.cards.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => send({ type: 'pickTalent', heroUid: pick.heroUid, slot: pick.slot, talentId: card.id })}
              className={cn(
                'flex min-h-40 flex-col rounded-md border bg-white/5 p-3 text-left transition-colors hover:bg-white/10',
                card.kind === 'ultimate' ? 'border-amber-300/60 hover:border-amber-300' : 'border-white/20 hover:border-white/60',
              )}
            >
              <span className="text-sm font-semibold">{card.name}</span>
              <span className={cn('mb-1.5 text-[0.65rem] tracking-wider uppercase', card.kind === 'passive' ? 'text-muted-foreground' : 'text-sky-300')}>
                {card.kind}
              </span>
              <Lines lines={card.lines} className="text-xs text-foreground/85" />
            </button>
          ))}
        </div>
        <div className="mt-3 flex justify-end">
          <Button size="sm" variant="ghost" onClick={closeTalent}>
            Decide later
          </Button>
        </div>
      </div>
    </Overlay>
  );
}
