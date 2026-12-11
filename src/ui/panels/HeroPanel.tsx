import { useActions, useSection } from '@/ui/context';
import { Button } from '@/ui/kit/button';
import { cn } from '@/ui/lib/utils';
import { ATTRIBUTE_TEXT, Bar, Dot, Lines, Panel, RARITY_BORDER, RARITY_TEXT } from '@/ui/parts';
import type { HeroView, ItemView, TalentSlotView } from '@/ui/store';

const SLOT_HINT: Record<TalentSlotView['state'], (slot: TalentSlotView) => string> = {
  locked: (slot) => `unlocks at level ${slot.unlockLevel}`,
  waiting: () => 'pick the earlier talent first',
  offer: () => 'a talent is waiting',
  picked: () => '',
};

function TalentSlot({ heroUid, slot }: { heroUid: number; slot: TalentSlotView }) {
  const { openTalent } = useActions();
  const label = slot.ultimate ? 'Ultimate' : `Talent ${slot.slot + 1}`;
  if (slot.state === 'picked') {
    return (
      <div className={cn('rounded border px-2 py-1', slot.ultimate ? 'border-amber-300/50 bg-amber-300/5' : 'border-white/15 bg-white/5')}>
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-xs font-semibold">{slot.name}</span>
          <span className="shrink-0 text-[0.62rem] text-muted-foreground">
            <span className="capitalize">{slot.kind}</span>
            {slot.kind !== 'passive' && (slot.cooldown > 0 ? ` · ready in ${slot.cooldown} s` : ' · ready')}
          </span>
        </div>
        <Lines lines={slot.lines} clamp />
      </div>
    );
  }
  return (
    <div className="flex min-h-7 items-center justify-between gap-2 rounded border border-dashed border-white/15 px-2 py-0.5">
      <p className="min-w-0 truncate text-xs text-muted-foreground">
        {label} <span className="text-[0.66rem] text-muted-foreground/80">· {SLOT_HINT[slot.state](slot)}</span>
      </p>
      {slot.state === 'offer' && (
        <Button size="xs" onClick={() => openTalent(heroUid, slot.slot)}>
          Choose
        </Button>
      )}
    </div>
  );
}

function InventorySlot({ heroUid, index, item }: { heroUid: number; index: number; item: ItemView | null }) {
  const { send } = useActions();
  if (!item) return <div className="flex h-9 items-center justify-center rounded border border-dashed border-white/15 text-[0.62rem] text-muted-foreground">Empty</div>;
  return (
    <button
      type="button"
      title={`${item.lines.join('\n')}\n\nClick to move it back to the stash.`}
      onClick={() => send({ type: 'unequipItem', heroUid, slot: index })}
      className={cn('flex h-9 items-center justify-center rounded border bg-white/5 px-1 text-center text-[0.64rem] leading-tight font-medium hover:bg-white/10', RARITY_BORDER[item.rarity], RARITY_TEXT[item.rarity])}
    >
      <span className="line-clamp-2">{item.name}</span>
    </button>
  );
}

function HeroActions({ hero }: { hero: HeroView }) {
  const { send, place } = useActions();
  return (
    <div className="mt-2 flex flex-wrap gap-1">
      {hero.onField ? (
        <>
          <Button size="xs" variant="outline" disabled={!hero.prep} title={hero.prep ? undefined : 'Heroes hold their ground during a wave'} onClick={() => place(hero.uid)}>
            Move
          </Button>
          <Button size="xs" variant="outline" disabled={!hero.prep} onClick={() => send({ type: 'benchHero', heroUid: hero.uid })}>
            To bench
          </Button>
        </>
      ) : (
        <Button size="xs" onClick={() => place(hero.uid)}>
          Place
        </Button>
      )}
      {hero.focus && (
        <Button size="xs" variant="outline" onClick={() => send({ type: 'setFocus', enemyId: null, heroUids: [hero.uid] })}>
          Clear focus
        </Button>
      )}
      <Button size="xs" variant="destructive" className="ml-auto" disabled={!hero.prep} onClick={() => send({ type: 'sellHero', heroUid: hero.uid })}>
        Sell · {hero.sellValue}g
      </Button>
    </div>
  );
}

/** The selected hero: attributes, derived stats, XP, mana, four talent slots and six inventory slots. */
export function HeroPanel() {
  const hero = useSection('hero');
  if (!hero) {
    return (
      <Panel title="Hero">
        <p className="text-[0.7rem] leading-snug text-muted-foreground">
          Click a hero to see it. Right-click an enemy to focus fire: with a hero selected the order is for that hero, otherwise for everyone.
        </p>
      </Panel>
    );
  }
  return (
    <Panel>
      <div className="flex items-center gap-2">
        <Dot color={hero.color} className="size-4" />
        <div className="min-w-0 flex-1">
          <p className={cn('truncate text-sm leading-tight font-semibold', RARITY_TEXT[hero.rarity])}>{hero.name}</p>
          <p className="truncate text-[0.68rem] text-muted-foreground">
            {hero.title} · <span className="capitalize">{hero.rarity}</span> · {hero.onField ? 'On the field' : 'On the bench'}
          </p>
        </div>
        <span className="text-sm font-semibold tabular-nums">Lv {hero.level}</span>
      </div>

      <div className="mt-1.5 space-y-1">
        <Bar value={hero.xp} max={hero.xpNeeded} fill="bg-violet-500/80">
          {hero.level >= hero.levelCap ? 'Max level' : `XP ${hero.xp} / ${hero.xpNeeded}`}
        </Bar>
        <Bar value={hero.mana} max={hero.maxMana} fill="bg-sky-500/80">
          Mana {hero.mana} / {hero.maxMana}
        </Bar>
      </div>

      <div className="mt-1.5 grid grid-cols-3 gap-1 text-center">
        {hero.attributes.map((a) => (
          <div key={a.key} className={cn('rounded bg-white/5 py-0.5', a.key === hero.primary && 'ring-1 ring-amber-300/60')} title={a.key === hero.primary ? 'Primary attribute: adds attack damage' : undefined}>
            <p className={cn('text-[0.6rem] font-semibold uppercase', ATTRIBUTE_TEXT[a.key])}>{a.label}</p>
            <p className="text-sm font-semibold tabular-nums">{a.value}</p>
          </div>
        ))}
      </div>

      <dl className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-0.5 text-[0.7rem]">
        {hero.stats.map((s) => (
          <div key={s.label} className="flex justify-between">
            <dt className="text-muted-foreground">{s.label}</dt>
            <dd className="font-medium tabular-nums">{s.value}</dd>
          </div>
        ))}
      </dl>

      {hero.innate.length > 0 && <Lines lines={hero.innate} className="mt-1.5 rounded bg-white/5 px-2 py-1" />}

      <div className="mt-1.5 space-y-1">
        {hero.talents.map((slot) => (
          <TalentSlot key={slot.slot} heroUid={hero.uid} slot={slot} />
        ))}
      </div>

      <div className="mt-1.5 grid grid-cols-3 gap-1">
        {hero.items.map((item, index) => (
          <InventorySlot key={index} heroUid={hero.uid} index={index} item={item} />
        ))}
      </div>

      <HeroActions hero={hero} />
    </Panel>
  );
}
