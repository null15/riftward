import { useState } from 'react';
import { BUILDINGS, type BuildingId } from '@/data/buildings';
import { useActions, useSection } from '@/ui/context';
import { matchupOf, matchupSentence, matchupShort } from './matchup';
import { Coin, Icon, ItemPic, Portrait, Price, Window, clearTip, rarityClass, rarityFrame, rarityName, tipProps } from './kit';

const ATTRIBUTE_NAME = { str: 'Strength', agi: 'Agility', int: 'Intelligence' } as const;

function useBuilding(id: BuildingId) {
  const { openBuilding } = useActions();
  const def = BUILDINGS.find((b) => b.id === id)!;
  return { def, close: () => openBuilding(null) };
}

/** An offer row that acts as a button but may hold another control (the lock), so it is not a <button>. */
function Offer({
  className,
  disabled,
  onActivate,
  children,
  tip,
}: {
  className: string;
  disabled: boolean;
  onActivate: () => void;
  children: React.ReactNode;
  tip: Parameters<typeof tipProps>[0];
}) {
  const act = () => {
    if (disabled) return;
    clearTip();
    onActivate();
  };
  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled}
      className={`row buy ${className}`}
      onClick={act}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          act();
        }
      }}
      {...tipProps(tip)}
    >
      {children}
    </div>
  );
}

function Lock({ locked, onToggle }: { locked: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      className={`lock ${locked ? 'on' : ''}`}
      aria-label={locked ? 'Unlock offer' : 'Lock offer'}
      aria-pressed={locked}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      {...tipProps({ title: locked ? 'Locked' : 'Lock', lines: ['A locked offer stays through rerolls and into the next wave.'] })}
    >
      <Icon name="lock" />
    </button>
  );
}

function Reroll({ kind }: { kind: 'hero' | 'item' }) {
  const shop = useSection('shop');
  const { send } = useActions();
  return (
    <button type="button" className="btn" disabled={!shop.canReroll} onClick={() => send({ type: 'rerollShop', kind })}>
      <span className="k">R</span>
      <span>Reroll</span>
      <span className="grow" />
      <Coin />
      <span className="gold num">{shop.rerollCost}</span>
    </button>
  );
}

/** Command: how many heroes may stand on the field. More is bought at the Tavern, beside the heroes it is for. */
function BuyCommand() {
  const { command } = useSection('economy');
  const { send } = useActions();
  return (
    <button
      type="button"
      className="btn"
      disabled={!command.canBuy}
      onClick={() => send({ type: 'buyCommand' })}
      {...tipProps({
        title: `Command ${command.used}/${command.cap}`,
        sub: 'Between waves',
        lines: [
          `You may field ${command.cap} heroes at once. Heroes past that wait on the bench.`,
          command.nextPrice === null ? `Command is at its maximum of ${command.max}.` : `One more costs ${command.nextPrice} gold, up to ${command.max}.`,
        ],
      })}
    >
      <span className="k">C</span>
      <span>Command</span>
      <span className="sub num">
        {command.used}/{command.cap}
      </span>
      <span className="grow" />
      {command.nextPrice === null ? (
        <span className="sub">Max</span>
      ) : (
        <>
          <Coin />
          <span className="gold num">{command.nextPrice}</span>
        </>
      )}
    </button>
  );
}

/** The Tavern sells heroes, and nothing else (the owner: one system per window). */
export function Tavern() {
  const shop = useSection('shop');
  const economy = useSection('economy');
  const { send } = useActions();
  const { def, close } = useBuilding('tavern');
  return (
    <Window className="win tavern" title={def.name} hotkey={def.key} onClose={close}>
      <div className="rows">
        {shop.heroes.map((offer, slot) => {
          const bane = matchupOf(economy, offer?.heroId ?? '');
          return offer ? (
            <Offer
              key={`${slot}-${offer.name}`}
              className={offer.affordable ? '' : 'dear'}
              disabled={!shop.open || !offer.affordable}
              onActivate={() => send({ type: 'buyHero', slot })}
              tip={{
                title: offer.name,
                sub: `${offer.title} · ${ATTRIBUTE_NAME[offer.primary]}`,
                titleClass: rarityClass(offer.rarity),
                lines: [offer.blurb, ...(bane ? [matchupSentence(bane)] : [])],
              }}
            >
              <Portrait heroId={offer.heroId} className="port" />
              <div className="grow">
                <div className={`nm ell ${rarityClass(offer.rarity)}`}>{offer.name}</div>
                <div className="sub ell">{offer.title}</div>
                {bane && <div className="sub ell bane">{matchupShort(bane)}</div>}
              </div>
              <Price amount={offer.price} dear={!offer.affordable} />
              <Lock locked={offer.locked} onToggle={() => send({ type: 'lockOffer', kind: 'hero', slot, locked: !offer.locked })} />
            </Offer>
          ) : (
            <div key={`empty-${slot}`} className="row empty">
              Hired
            </div>
          );
        })}
      </div>
      {shop.open ? (
        <div className="ft">
          <Reroll kind="hero" />
          <BuyCommand />
        </div>
      ) : (
        <p className="closed">The Tavern opens again after the wave.</p>
      )}
    </Window>
  );
}

/**
 * The forge under the Armoury's offers: the player picks which stash items to
 * forge (owner, 2026-12-12: with ten of a rarity, the player chooses the
 * three). Picking an item of another rarity starts a new pick.
 */
function Forge() {
  const stash = useSection('stash');
  const { send } = useActions();
  const [picked, setPicked] = useState<number[]>([]);
  // Items that left the stash (equipped, sold, forged) drop out of the pick.
  const items = stash.items;
  const pick = picked.filter((uid) => items.some((i) => i.uid === uid));
  const rarity = items.find((i) => i.uid === pick[0])?.rarity ?? null;
  const merge = rarity ? stash.merges.find((m) => m.rarity === rarity) : undefined;
  const ready = merge !== undefined && pick.length === stash.mergeCount;
  const toggle = (uid: number) => {
    const item = items.find((i) => i.uid === uid)!;
    if (pick.includes(uid)) setPicked(pick.filter((u) => u !== uid));
    else if (rarity !== null && item.rarity !== rarity) setPicked([uid]);
    else if (pick.length < stash.mergeCount) setPicked([...pick, uid]);
  };
  return (
    <div className="forge">
      <div className="sub small">
        {items.length === 0
          ? 'Stash empty. Bought items wait here until you give them to a hero.'
          : `Forge: pick ${stash.mergeCount} stash items of one rarity to make one of the next.`}
      </div>
      {items.length > 0 && (
        <div className="forge-items">
          {items.map((item) => (
            <button
              key={item.uid}
              type="button"
              className={`medal slot full ${rarityFrame(item.rarity)} ${pick.includes(item.uid) ? 'on' : ''}`}
              aria-label={item.name}
              aria-pressed={pick.includes(item.uid)}
              onClick={() => toggle(item.uid)}
              {...tipProps({ title: item.name, sub: rarityName(item.rarity), titleClass: rarityClass(item.rarity), lines: [...item.lines, pick.includes(item.uid) ? 'Click to take it out of the forge.' : 'Click to put it in the forge.'] })}
            >
              <ItemPic id={item.defId} icon={item.icon} />
            </button>
          ))}
        </div>
      )}
      {items.length > 0 && (
        <button
          type="button"
          className="btn"
          disabled={!ready}
          onClick={() => {
            clearTip();
            send({ type: 'mergeItems', itemUids: pick });
            setPicked([]);
          }}
        >
          <Icon name="star" className="forge-ic" />
          <span>
            {merge ? (
              <>
                Forge <span className="num">{pick.length}</span>/<span className="num">{stash.mergeCount}</span> <span className={rarityClass(merge.rarity)}>{merge.rarity}</span> into{' '}
                <span className={rarityClass(merge.into)}>{merge.into}</span>
              </>
            ) : rarity ? (
              `Not enough ${rarity} items to forge`
            ) : (
              `Pick ${stash.mergeCount} items`
            )}
          </span>
        </button>
      )}
    </div>
  );
}

/** The Armoury sells items and forges three of one rarity into one of the next. */
export function Armoury() {
  const shop = useSection('shop');
  const { send } = useActions();
  const { def, close } = useBuilding('armoury');
  return (
    <Window className="win armoury" title={def.name} hotkey={def.key} onClose={close}>
      <div className="rows">
        {shop.items.map((offer, slot) =>
          offer ? (
            <Offer
              key={`${slot}-${offer.name}`}
              className={`short ${offer.affordable ? '' : 'dear'}`}
              disabled={!shop.open || !offer.affordable}
              onActivate={() => send({ type: 'buyItem', slot })}
              tip={{ title: offer.name, sub: rarityName(offer.rarity), titleClass: rarityClass(offer.rarity), lines: [...offer.lines, 'It goes to the stash.'] }}
            >
              <div className={`medal slot full ${rarityFrame(offer.rarity)}`}>
                <ItemPic id={offer.defId} icon={offer.icon} />
              </div>
              <div className="grow">
                <div className={`nm ell ${rarityClass(offer.rarity)}`}>{offer.name}</div>
                <div className="sub small ell">{offer.lines.join(' ')}</div>
              </div>
              <Price amount={offer.price} dear={!offer.affordable} />
              <Lock locked={offer.locked} onToggle={() => send({ type: 'lockOffer', kind: 'item', slot, locked: !offer.locked })} />
            </Offer>
          ) : (
            <div key={`empty-${slot}`} className="row short empty">
              Sold
            </div>
          ),
        )}
      </div>
      {shop.open ? (
        <div className="ft">
          <Reroll kind="item" />
        </div>
      ) : (
        <p className="closed">The Armoury opens again after the wave.</p>
      )}
      <Forge />
    </Window>
  );
}

/** The Portal: contracts that add enemies to the next wave for a reward. */
export function Portal() {
  const contracts = useSection('contracts');
  const { send } = useActions();
  const { def, close } = useBuilding('portal');
  const full = contracts.accepted >= contracts.max;
  return (
    <Window className="win portal" title={def.name} hotkey={def.key} onClose={close}>
      <p className="sub blurb">
        Extra enemies join the next wave. The reward is paid only if none of them reaches the core. Signed{' '}
        <span className="num">
          {contracts.accepted} of {contracts.max}
        </span>
        .
      </p>
      <div className="rows">
        {contracts.list.length === 0 && <div className="row short empty">No contracts until the next wave.</div>}
        {contracts.list.map((c) => {
          const canSign = contracts.open && (c.accepted || !full);
          return (
            <button
              key={c.id}
              type="button"
              className={`row short ${c.accepted ? 'on' : ''}`}
              disabled={!canSign}
              onClick={() => send({ type: 'setContract', contractId: c.id, accepted: !c.accepted })}
            >
              <div className="grow">
                <div className="nm ell">{c.name}</div>
                <div className="sub small">
                  <span className="num">{c.count}</span> × {c.enemyName}
                  {c.enemyKind !== 'regular' && ` (${c.enemyKind})`}
                </div>
                <div className="sub small hot">{c.reward}</div>
              </div>
              <span className={`seal ${c.leaked ? 'lost' : c.accepted ? 'on' : ''}`}>{c.leaked ? 'Broken' : c.accepted ? 'Signed' : 'Sign'}</span>
            </button>
          );
        })}
      </div>
      {!contracts.open && <p className="closed">Contracts are signed between waves.</p>}
    </Window>
  );
}

export function BuildingWindow() {
  const building = useSection('building');
  if (building === 'tavern') return <Tavern />;
  if (building === 'armoury') return <Armoury />;
  if (building === 'portal') return <Portal />;
  return null;
}
