import { useActions, useSection } from '@/ui/context';
import { Button } from '@/ui/kit/button';
import { cn } from '@/ui/lib/utils';
import { ATTRIBUTE_SHORT, ATTRIBUTE_TEXT, Dot, Lines, Panel, RARITY_BORDER, RARITY_TEXT } from '@/ui/parts';
import type { ShopHeroView, ShopItemView } from '@/ui/store';

function LockButton({ locked, onToggle }: { locked: boolean; onToggle: () => void }) {
  return (
    <Button
      size="xs"
      variant={locked ? 'secondary' : 'ghost'}
      aria-pressed={locked}
      title={locked ? 'Locked: stays through rerolls and into the next shop' : 'Lock this offer'}
      onClick={onToggle}
    >
      {locked ? 'Locked' : 'Lock'}
    </Button>
  );
}

function SoldSlot() {
  return <div className="rounded border border-dashed border-white/10 px-2 py-1.5 text-center text-[0.68rem] text-muted-foreground">Sold</div>;
}

function HeroOffer({ offer }: { offer: ShopHeroView }) {
  const { send } = useActions();
  return (
    <div className={cn('rounded border bg-white/5 px-2 py-1.5', RARITY_BORDER[offer.rarity])}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <Dot color={offer.color} />
          <span className={cn('truncate text-sm font-semibold', RARITY_TEXT[offer.rarity])}>{offer.name}</span>
        </div>
        <span className={cn('text-[0.65rem] font-semibold', ATTRIBUTE_TEXT[offer.primary])}>{ATTRIBUTE_SHORT[offer.primary]}</span>
      </div>
      <p className="text-[0.68rem] text-muted-foreground">
        {offer.title} · <span className="capitalize">{offer.rarity}</span>
      </p>
      <p className="mt-0.5 line-clamp-2 text-[0.68rem] leading-snug" title={offer.blurb}>
        {offer.blurb}
      </p>
      <div className="mt-1 flex items-center justify-between">
        <LockButton locked={offer.locked} onToggle={() => send({ type: 'lockOffer', kind: 'hero', slot: offer.slot, locked: !offer.locked })} />
        <Button size="xs" disabled={!offer.affordable} onClick={() => send({ type: 'buyHero', slot: offer.slot })}>
          Recruit · {offer.price}g
        </Button>
      </div>
    </div>
  );
}

function ItemOffer({ offer }: { offer: ShopItemView }) {
  const { send } = useActions();
  return (
    <div className={cn('rounded border bg-white/5 px-2 py-1', RARITY_BORDER[offer.rarity])}>
      <div className="flex items-center justify-between gap-2">
        <span className={cn('truncate text-xs font-semibold', RARITY_TEXT[offer.rarity])} title={`${offer.rarity} item`}>
          {offer.name}
        </span>
        <div className="flex shrink-0 items-center gap-1">
          <LockButton locked={offer.locked} onToggle={() => send({ type: 'lockOffer', kind: 'item', slot: offer.slot, locked: !offer.locked })} />
          <Button size="xs" disabled={!offer.affordable} onClick={() => send({ type: 'buyItem', slot: offer.slot })}>
            {offer.price}g
          </Button>
        </div>
      </div>
      <Lines lines={offer.lines} clamp />
    </div>
  );
}

/** Three hero offers, four item offers, reroll and locks. Trades only between waves. */
export function ShopPanel() {
  const shop = useSection('shop');
  const { send } = useActions();
  if (!shop.open) return null;
  return (
    <Panel
      title="Shop"
      aside={
        <Button size="xs" variant="outline" disabled={!shop.canReroll} onClick={() => send({ type: 'rerollShop' })}>
          Reroll · {shop.rerollCost}g
        </Button>
      }
    >
      <div className="space-y-1">
        {shop.heroes.map((offer, slot) => (offer ? <HeroOffer key={slot} offer={offer} /> : <SoldSlot key={slot} />))}
      </div>
      <div className="mt-1.5 space-y-1">
        {shop.items.map((offer, slot) => (offer ? <ItemOffer key={slot} offer={offer} /> : <SoldSlot key={slot} />))}
      </div>
    </Panel>
  );
}
