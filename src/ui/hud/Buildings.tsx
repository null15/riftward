import { useEffect, useState, type CSSProperties } from 'react';
import { BUILDINGS, type BuildingId } from '@/data/buildings';
import { useActions, useSection } from '@/ui/context';
import type { ExpeditionView, PortalSlotView, TipLine } from '@/ui/store';
import { matchupOf, matchupSentence, matchupShort } from './matchup';
import { Coin, Icon, ItemPic, Portrait, Price, Window, clearTip, itemTip, rarityClass, rarityFrame, rarityName, tipProps } from './kit';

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
                sub: `${ATTRIBUTE_NAME[offer.primary]} hero, ${offer.title}`,
                titleClass: rarityClass(offer.rarity),
                lines: [offer.blurb, ...(bane ? [matchupSentence(bane)] : [])],
              }}
            >
              <Portrait heroId={offer.heroId} className="port" />
              <div className="grow">
                <div className={`nm ell ${rarityClass(offer.rarity)}`}>{offer.name}</div>
                <div className="sub ell">{offer.title}</div>
                {bane && <div className={`sub ell bane atk-${bane.attackType}`}>{matchupShort(bane)}</div>}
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
        Stash <span className="num">{items.length}</span>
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
              {...tipProps(itemTip(item, pick.includes(item.uid) ? 'Click to take it out of the forge.' : 'Click to put it in the forge.'))}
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
                Forge <span className="num">{pick.length}</span>/<span className="num">{stash.mergeCount}</span>{' '}
                <span className={rarityClass(merge.rarity)}>{rarityName(merge.rarity)}</span>
              </>
            ) : rarity ? (
              `Not enough ${rarity} items to forge`
            ) : (
              `Pick ${stash.mergeCount} items`
            )}
          </span>
        </button>
      )}
      {merge && (
        <div className="forge-odds sub small" aria-label="Forge result odds">
          <span>Result:</span>
          {merge.odds.map((o) => (
            <span key={o.rarity} className={rarityClass(o.rarity)}>
              <span className="num">{o.chance}%</span> {rarityName(o.rarity)}
            </span>
          ))}
        </div>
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
              tip={itemTip(offer, 'It goes to the stash.')}
            >
              <div className={`medal slot full ${rarityFrame(offer.rarity)}`}>
                <ItemPic id={offer.defId} icon={offer.icon} />
              </div>
              <div className="grow">
                <div className={`nm ell ${rarityClass(offer.rarity)}`}>{offer.name}</div>
                <div className="sub small ell">
                  {offer.lines.join(' ')}
                  {offer.affixes.length > 0 && <span className="afx-t"> {offer.affixes.join(', ')}</span>}
                </div>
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

/**
 * The Portal's difficulty, slot 1 (left) to 5 (right): skulls in a colour from green to red (ask A18). The
 * skulls are the whole label: no difficulty names anywhere (asks A28 and A50).
 */
const DIFFICULTY = ['#7fd17f', '#c6d66a', '#e8b54a', '#ef8a4a', '#ec4f5a'] as const;

const REWARD_ICON = { gold: 'coins', xp: 'xp', item: 'chest' } as const;

function PortalSlot({ slot, open }: { slot: PortalSlotView; open: boolean }) {
  const { send } = useActions();
  const style = { '--dc': DIFFICULTY[Math.min(DIFFICULTY.length, Math.max(1, slot.difficulty)) - 1]! } as CSSProperties;
  // A contract shows the level it was offered at; a resting slot its own (one higher once its wave started).
  const shown = slot.contract?.level ?? slot.level;
  const skulls = (
    <div className="pdiff" aria-label={`Difficulty ${slot.difficulty} of 5`}>
      {DIFFICULTY.map((_, i) => (
        <Icon key={i} name="skull" className={i < slot.difficulty ? 'lit' : ''} />
      ))}
      <span className={`plv num ${shown > 1 ? 'up' : ''}`}>Lv {shown}</span>
    </div>
  );
  // Ask A27: "each portal used +1 level on that meaning harder but better stuff".
  const level: TipLine = { label: 'Slot level', value: shown >= slot.maxLevel ? `${shown} (max)` : `${shown} of ${slot.maxLevel}` };
  const rest: TipLine = { label: 'Rests after use', value: `${slot.cooldown} waves` };
  const c = slot.contract;
  if (!c) {
    return (
      <div
        className="pslot rest"
        style={style}
        {...tipProps({ title: 'Resting', lines: [{ label: 'New contract', value: `Wave ${slot.readyWave}` }, level] })}
      >
        {skulls}
        <div className="prest">
          <span className="sub small">Back for</span>
          <span className="n num">Wave {slot.readyWave}</span>
        </div>
      </div>
    );
  }
  const kind = c.enemyKind !== 'regular' ? ` (${c.enemyKind})` : '';
  return (
    <button
      type="button"
      className={`pslot ${c.accepted ? 'on' : ''} ${c.leaked ? 'lost' : ''}`}
      style={style}
      disabled={!open}
      onClick={() => send({ type: 'setContract', contractId: c.id, accepted: !c.accepted })}
      {...tipProps({
        title: c.name,
        lines: [
          { label: 'Adds to next wave', value: `${c.count} ${c.enemyName}${kind}`, tone: 'bad' },
          { label: 'Reward if none leak', value: c.reward, tone: 'good' },
          level,
          rest,
        ],
      })}
    >
      {skulls}
      <span className="pname">{c.name}</span>
      <span className="pfoe sub small">
        <span className="num">{c.count}</span> × {c.enemyName}
      </span>
      <span className={`prew ${c.rewardRarity ? rarityClass(c.rewardRarity) : c.rewardKind === 'gold' ? 'gold-t' : 'xp-t'}`}>
        <Icon name={REWARD_ICON[c.rewardKind]} />
        <span className="ell">{c.rewardShort}</span>
      </span>
      <span className={`seal ${c.leaked ? 'lost' : c.accepted ? 'on' : ''}`}>{c.leaked ? 'Broken' : c.accepted ? 'Signed' : 'Sign'}</span>
    </button>
  );
}

const UNLOCK_ICON = { perk: 'star', expedition: 'portal' } as const;
const ROMAN = ['I', 'II', 'III', 'IV'] as const;
const pct = (share: number): string => `${Math.round(share * 100)}%`;
const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
/** A chance of success in the colour of how safe it is: green at the recommended level or above, red near the floor. */
const chanceTone = (chance: number): string => (chance >= 0.75 ? 'good' : chance >= 0.6 ? 'fair' : 'poor');

/**
 * The Portal's unlock track (ask A27: "certain thresholds unlock some stuff"). The sim calls it attunement; the
 * owner could not tell what that meant (ask A49), so the HUD says what it counts: contracts played this run, with
 * what each mark unlocks.
 */
function Attunement() {
  const contracts = useSection('contracts');
  const { attunement, unlocks } = contracts;
  const end = Math.max(1, ...unlocks.map((u) => u.attunement));
  const next = unlocks.find((u) => !u.reached);
  const at = (n: number) => ({ '--at': Math.min(1, n / end) }) as CSSProperties;
  return (
    <div className="attune">
      <div
        className="at-hd"
        {...tipProps({
          title: 'Contracts played',
          lines: ['Each contract you play this run counts. Each mark on the track unlocks something until the run ends.'],
        })}
      >
        <Icon name="portal" />
        <span className="cap">Contracts played</span>
        <span className="at-n num">{attunement}</span>
        <span className="grow" />
        <span className="sub small ell">
          {next ? (
            <>
              Next at <span className="num">{next.attunement}</span>: {next.name}
            </>
          ) : (
            'All unlocked'
          )}
        </span>
      </div>
      <div className="at-track">
        <i className="at-fill" style={at(attunement)} />
        {unlocks.map((u) => (
          <span
            key={u.id}
            className={`at-node ${u.kind} ${u.reached ? 'on' : ''}`}
            style={at(u.attunement)}
            {...tipProps({
              title: u.name,
              sub: u.kind === 'perk' ? 'Portal perk' : 'Expedition',
              lines: [
                ...(u.kind === 'perk' ? [u.text] : []),
                u.reached ? { label: 'Unlocked', value: 'this run', tone: 'good' as const } : { label: 'Unlocks at', value: `${u.attunement} contracts` },
              ],
            })}
          >
            <Icon name={UNLOCK_ICON[u.kind]} />
            <span className="num">{u.attunement}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

function expeditionTip(e: ExpeditionView) {
  const lines: TipLine[] = [
    { label: 'Away', value: `${e.waves} ${e.waves === 1 ? 'wave' : 'waves'}` },
    { label: 'Level', value: `${e.level}` },
    { label: 'Success', value: `${e.gold} gold, ${e.xp} XP, an item`, tone: 'good' },
    { label: 'Item', value: e.items.map((i) => `${pct(i.chance)} ${rarityName(i.rarity)}`).join(', ') },
    { label: 'Failure', value: `${pct(e.failShare)} of the gold and XP`, tone: 'bad' },
  ];
  if (!e.unlocked) lines.push({ label: 'Unlocks at', value: `${e.attunement} contracts` });
  return { title: e.name, sub: `Tier ${ROMAN[e.tier - 1] ?? e.tier}`, lines };
}

/** One destination: what it pays and how long, and either its lock, the hero there, or Send. */
function ExpeditionCard({ e, open, onPick }: { e: ExpeditionView; open: boolean; onPick: () => void }) {
  const roster = useSection('roster');
  const { send } = useActions();
  const away = e.away ? roster.away.find((a) => a.uid === e.away!.uid) : undefined;
  const best = e.items.reduce((top, i) => (i.chance > top.chance ? i : top), e.items[0]!);
  const body = (
    <>
      <div className="xt">
        <span className="xtier">{ROMAN[e.tier - 1] ?? e.tier}</span>
        <span className="xn">{e.name}</span>
      </div>
      <div className="xfacts sub small">
        <span>
          <span className="num">{e.waves}</span> {e.waves === 1 ? 'wave' : 'waves'}
        </span>
        <span>
          Lv <span className="num">{e.level}</span>
        </span>
      </div>
      <div className="xrew">
        <span className="gold-t">
          <Icon name="coins" />
          <span className="num">{e.gold}</span>
        </span>
        <span className="xp-t">
          <Icon name="xp" />
          <span className="num">{e.xp}</span>
        </span>
        <span className={rarityClass(best.rarity)}>
          <Icon name="chest" />
        </span>
      </div>
    </>
  );
  if (!e.unlocked) {
    return (
      <div className="xcard locked" {...tipProps(expeditionTip(e))}>
        {body}
        <span className="xfoot xlock">
          <Icon name="lock" />
          <span className="num">{e.attunement}</span> contracts
        </span>
      </div>
    );
  }
  if (e.away) {
    const there = e.away;
    return (
      <div className="xcard away" {...tipProps(expeditionTip(e))}>
        {body}
        <div className="xfoot xaway">
          <div className="xwho">
            <Portrait heroId={there.heroId} className="chip" />
            <div className="grow">
              <div className="nm ell">{there.name}</div>
              <div className="sub small xwhen">
                <span>
                  Back wave <span className="num">{there.returnWave}</span>
                </span>
                <span className={`xc num ${chanceTone(there.chance)}`}>{pct(there.chance)}</span>
              </div>
            </div>
          </div>
          {away?.canRecall && (
            <button
              type="button"
              className="btn small xrecall"
              onClick={() => {
                clearTip();
                send({ type: 'recallExpedition', heroUid: there.uid });
              }}
              {...tipProps({ title: 'Recall', lines: [`${there.name} comes back to the bench.`, { hint: 'Only before the wave starts.' }] })}
            >
              Recall
            </button>
          )}
        </div>
      </div>
    );
  }
  return (
    <button type="button" className={`xcard ${open ? 'on' : ''}`} aria-expanded={open} onClick={onPick} {...tipProps(open ? null : expeditionTip(e))}>
      {body}
      <span className={`xfoot seal ${open ? 'on' : ''}`}>Send a hero</span>
    </button>
  );
}

/**
 * The heroes who could go to one destination (ask A48): a small popup over the destinations, best chance first,
 * each hero with "Success 75%". A click sends her.
 */
function ExpeditionPopup({ e, index, count, onClose }: { e: ExpeditionView; index: number; count: number; onClose: () => void }) {
  const roster = useSection('roster');
  const { send } = useActions();
  useEffect(() => {
    const key = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return;
      ev.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [onClose]);
  const heroes = [...e.chances].sort((a, b) => b.chance - a.chance);
  const note = e.blocker ? `${capital(e.blocker)}.` : heroes.length <= 1 ? 'Keep one hero home: hire another first.' : null;
  // Anchored under its card, kept inside the window.
  const style = { '--xi': index, '--xn': count, '--notch': index >= count - 1 ? '75%' : '25%' } as CSSProperties;
  return (
    <div className="xpop" style={style} role="dialog" aria-label={`Send a hero to ${e.name}`}>
      <div className="xpop-hd">
        <span className="ink ell">{e.name}</span>
        <span className="grow" />
        <span className="sub small">
          Back wave <span className="num">{e.returnWave}</span>
        </span>
        <button type="button" className="x" aria-label="Close" onClick={onClose} />
      </div>
      {note ? (
        <p className="closed">{note}</p>
      ) : (
        <div className="xpop-list">
          {heroes.map((h) => {
            const hero = roster.heroes.find((r) => r.uid === h.uid);
            return (
              <button
                key={h.uid}
                type="button"
                className="xrow"
                onClick={() => {
                  clearTip();
                  onClose();
                  send({ type: 'sendExpedition', heroUid: h.uid, expeditionId: e.id });
                }}
              >
                <Portrait heroId={hero?.heroId ?? ''} className={`chip ${hero?.onField ? '' : 'bench'}`}>
                  <span className="lv num">{h.level}</span>
                </Portrait>
                <span className="nm ell">{h.name}</span>
                <span className="grow" />
                <span className="sub small">Success</span>
                <span className={`xc num ${chanceTone(h.chance)}`}>{pct(h.chance)}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * Expeditions (ask A27: "heroes can be sent on adventure to collect but unavailable to defend for whatever long
 * adventure is"): the destinations; a click on a free one opens its heroes (ask A48).
 */
function Expeditions() {
  const contracts = useSection('contracts');
  const [picked, setPicked] = useState<string | null>(null);
  const list = contracts.expeditions;
  const index = list.findIndex((e) => e.id === picked && e.unlocked && !e.away);
  const open = index >= 0 ? list[index]! : null;
  const note = list.some((e) => e.unlocked) ? null : `The first destination opens after ${Math.min(...list.map((e) => e.attunement))} contract.`;
  return (
    <div className="xwrap">
      <div className="xlist">
        {list.map((e) => (
          <ExpeditionCard key={e.id} e={e} open={open?.id === e.id} onPick={() => setPicked(open?.id === e.id ? null : e.id)} />
        ))}
      </div>
      {open && <ExpeditionPopup e={open} index={index} count={list.length} onClose={() => setPicked(null)} />}
      {note && <p className="closed">{note}</p>}
    </div>
  );
}

/** The window's last tab, kept while it is closed. */
let portalTab: 'contracts' | 'expeditions' = 'contracts';

/** The Portal: contracts that add enemies to the next wave for a reward, and expeditions (ask A27). */
export function Portal() {
  const contracts = useSection('contracts');
  const { def, close } = useBuilding('portal');
  const [tab, setTabState] = useState(portalTab);
  const setTab = (next: typeof tab) => {
    portalTab = next;
    setTabState(next);
  };
  const away = contracts.expeditions.filter((e) => e.away).length;
  const waiting = contracts.open && contracts.expeditions.some((e) => e.unlocked && !e.away && !e.blocker);
  return (
    <Window className="win portal" title={def.name} hotkey={def.key} onClose={close}>
      <Attunement />
      <div className="ptabs" role="tablist" aria-label="Portal">
        <button type="button" role="tab" aria-selected={tab === 'contracts'} className={`ptab ${tab === 'contracts' ? 'on' : ''}`} onClick={() => setTab('contracts')}>
          Contracts
          <span className="sub num">
            {contracts.accepted}/{contracts.max}
          </span>
        </button>
        <button type="button" role="tab" aria-selected={tab === 'expeditions'} className={`ptab ${tab === 'expeditions' ? 'on' : ''}`} onClick={() => setTab('expeditions')}>
          Expeditions
          {away > 0 && (
            <span className="sub num">
              {away} away
            </span>
          )}
          {waiting && <span className="badge">free</span>}
        </button>
      </div>
      {tab === 'contracts' ? (
        <>
          <div className="pslots">
            {contracts.slots.map((p) => (
              <PortalSlot key={p.slot} slot={p} open={contracts.open} />
            ))}
          </div>
          {!contracts.open && <p className="closed">Contracts are signed between waves.</p>}
        </>
      ) : (
        <Expeditions />
      )}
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
