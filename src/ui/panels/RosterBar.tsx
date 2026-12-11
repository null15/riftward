import { useActions, useSection } from '@/ui/context';
import { Button } from '@/ui/kit/button';
import { cn } from '@/ui/lib/utils';
import { Bar, Dot, RARITY_TEXT, formatCompact } from '@/ui/parts';
import type { RosterHeroView } from '@/ui/store';

function HeroChip({ hero, selected, topDamage }: { hero: RosterHeroView; selected: boolean; topDamage: number }) {
  const { select } = useActions();
  return (
    <button
      type="button"
      onClick={() => select(hero.uid)}
      className={cn(
        'relative w-24 rounded border bg-background/90 px-1.5 py-1 text-left shadow-md transition-colors hover:bg-white/10',
        selected ? 'border-amber-300' : hero.onField ? 'border-white/20' : 'border-dashed border-white/30',
      )}
    >
      <div className="flex items-center gap-1">
        <Dot color={hero.color} />
        <span className={cn('truncate text-[0.7rem] font-semibold', RARITY_TEXT[hero.rarity])}>{hero.name.split(' ')[0]}</span>
      </div>
      <div className="flex items-center justify-between text-[0.62rem] text-muted-foreground">
        <span>Lv {hero.level}</span>
        <span>{hero.onField ? `${formatCompact(hero.waveDamage)} dmg` : 'Bench'}</span>
      </div>
      <Bar value={hero.waveDamage} max={topDamage} fill="bg-amber-400/80" className="mt-0.5 h-1" />
      {hero.talentReady && (
        <span className="absolute -top-1.5 -right-1.5 rounded-full bg-amber-300 px-1 text-[0.6rem] font-bold text-black" title="A talent is waiting">
          Talent
        </span>
      )}
    </button>
  );
}

/** Every owned hero, on the field or on the bench. Click selects; a benched hero is then placed with a tile click. */
export function RosterBar() {
  const roster = useSection('roster');
  const { place } = useActions();
  if (roster.heroes.length === 0) return null;
  const placing = roster.heroes.find((h) => h.uid === roster.placingUid);
  return (
    <div className="pointer-events-auto flex flex-col items-center gap-1">
      {placing && (
        <div className="flex items-center gap-2 rounded-md border border-amber-300/50 bg-background/95 px-3 py-1 text-xs text-amber-100 shadow-lg">
          <span>
            Click a free tile next to the path to {placing.onField ? 'move' : 'place'} <b>{placing.name}</b>.
          </span>
          <Button size="xs" variant="outline" onClick={() => place(null)}>
            Cancel
          </Button>
        </div>
      )}
      <div className="flex max-w-full flex-wrap justify-center gap-1">
        {roster.heroes.map((hero) => (
          <HeroChip key={hero.uid} hero={hero} selected={hero.uid === roster.selectedUid} topDamage={roster.topDamage} />
        ))}
      </div>
    </div>
  );
}
