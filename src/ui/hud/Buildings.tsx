import { useState, type CSSProperties } from 'react';
import { BALANCE } from '@/data/balance';
import { BUILDINGS, type BuildingId } from '@/data/buildings';
import { useActions, useSection } from '@/ui/context';
import type { ExpeditionView, PortalSlotView } from '@/ui/store';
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
                sub: `${offer.title} · ${ATTRIBUTE_NAME[offer.primary]}`,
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
        {items.length === 0
          ? 'Stash empty. Bought items wait here until you give them to a hero.'
          : `Forge: pick ${stash.mergeCount} stash items of one rarity. The new item is often the same rarity, sometimes better.`}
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

/** The Portal's difficulty marks, slot 1 (left) to 5 (right): a name and a colour from green to red (ask A18). */
const DIFFICULTY = [
  { name: 'Easy', color: '#7fd17f' },
  { name: 'Fair', color: '#c6d66a' },
  { name: 'Hard', color: '#e8b54a' },
  { name: 'Brutal', color: '#ef8a4a' },
  { name: 'Deadly', color: '#ec4f5a' },
] as const;

const REWARD_ICON = { gold: 'coins', xp: 'xp', item: 'chest' } as const;

function PortalSlot({ slot, open }: { slot: PortalSlotView; open: boolean }) {
  const { send } = useActions();
  const mark = DIFFICULTY[Math.min(DIFFICULTY.length, Math.max(1, slot.difficulty)) - 1]!;
  const style = { '--dc': mark.color } as CSSProperties;
  // A contract shows the level it was offered at; a resting slot its own (one higher once its wave started).
  const shown = slot.contract?.level ?? slot.level;
  const skulls = (
    <div className="pdiff" aria-label={`Difficulty ${slot.difficulty} of 5`}>
      {DIFFICULTY.map((_, i) => (
        <Icon key={i} name="skull" className={i < slot.difficulty ? 'lit' : ''} />
      ))}
      <span className={`plv num ${shown > 1 ? 'up' : ''}`}>Lv {shown}</span>
      <span className="pdiff-nm">{mark.name}</span>
    </div>
  );
  const rest = `Once signed, this slot rests ${slot.cooldown} waves from the start of that wave, then refills.`;
  // Ask A27: "each portal used +1 level on that meaning harder but better stuff".
  const level =
    shown >= slot.maxLevel
      ? `Slot level ${shown}, its highest: the most enemies and the biggest rewards.`
      : `Slot level ${shown} of ${slot.maxLevel}. Each wave a contract from this slot starts, it gains a level: more enemies, bigger rewards.`;
  const c = slot.contract;
  if (!c) {
    return (
      <div
        className="pslot rest"
        style={style}
        {...tipProps({ title: `${mark.name} slot`, lines: [`Resting. A new ${mark.name.toLowerCase()} contract comes before wave ${slot.readyWave}.`, level, rest] })}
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
        sub: `${mark.name} · difficulty ${slot.difficulty} of 5`,
        lines: [`${c.count} ${c.enemyName}${kind} join the next wave.`, `Reward: ${c.reward}, paid if none of them gets through.`, level, rest],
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
const CHANCE = BALANCE.expedition.chance;
const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
/** A chance of success in the colour of how safe it is: green at the recommended level or above, red near the floor. */
const chanceTone = (chance: number): string => (chance >= 0.75 ? 'good' : chance >= 0.6 ? 'fair' : 'poor');

/**
 * The Portal's attunement (ask A27: "certain thresholds unlock some stuff"): the contracts used this run on a
 * track to the last threshold, each threshold a node with what it opens.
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
          title: `Attunement ${attunement}`,
          sub: 'Portal',
          lines: ['Each contract whose wave starts adds one. Thresholds open expeditions and Portal perks for the rest of the run.'],
        })}
      >
        <Icon name="portal" />
        <span className="cap">Attunement</span>
        <span className="at-n num">{attunement}</span>
        <span className="grow" />
        <span className="sub small ell">
          {next ? (
            <>
              Next at <span className="num">{next.attunement}</span>: {next.name}
            </>
          ) : (
            'Everything is open'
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
              sub: `Attunement ${u.attunement} · ${u.kind === 'perk' ? 'Portal perk' : 'Expedition'}`,
              lines: [u.text, u.reached ? 'Open for the rest of the run.' : `${u.attunement - attunement} more to go.`],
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
  return {
    title: e.name,
    sub: `Expedition ${ROMAN[e.tier - 1] ?? e.tier} · ${e.waves} ${e.waves === 1 ? 'wave' : 'waves'} away · level ${e.level}`,
    lines: [
      e.text,
      `Success: ${e.gold} gold, ${e.xp} XP for her and an item (${e.items.map((i) => `${pct(i.chance)} ${rarityName(i.rarity)}`).join(', ')}).`,
      `Failure: ${pct(e.failShare)} of the gold and XP, no item.`,
      `Her chance is ${pct(CHANCE.base)} at the level shown, ${Math.round(CHANCE.perLevel * 100)} points more or less per level, between ${pct(CHANCE.min)} and ${pct(CHANCE.max)}.`,
      ...(e.unlocked ? [] : [`Opens at attunement ${e.attunement}.`]),
    ],
  };
}

/** One destination: what it pays and how long, and either its lock, the hero there, or a pick. */
function ExpeditionCard({ e, chosen, onPick }: { e: ExpeditionView; chosen: boolean; onPick: () => void }) {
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
          Attunement <span className="num">{e.attunement}</span>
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
              <div className="sub small">
                Wave <span className="num">{there.returnWave}</span> · <span className={`xc ${chanceTone(there.chance)}`}>{pct(there.chance)}</span>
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
              {...tipProps({ title: 'Recall', lines: [`${there.name} comes back to the bench. Only before the wave starts.`] })}
            >
              Recall
            </button>
          )}
        </div>
      </div>
    );
  }
  return (
    <button type="button" className={`xcard ${chosen ? 'on' : ''}`} aria-pressed={chosen} onClick={onPick} {...tipProps(expeditionTip(e))}>
      {body}
      <span className={`xfoot seal ${chosen ? 'on' : ''}`}>{chosen ? 'Chosen' : 'Choose'}</span>
    </button>
  );
}

/**
 * Expeditions (ask A27: "heroes can be sent on adventure to collect but unavailable to defend for whatever long
 * adventure is"): the four destinations, then every hero at home with her chance at the chosen one. A click sends her.
 */
function Expeditions() {
  const contracts = useSection('contracts');
  const roster = useSection('roster');
  const { send } = useActions();
  const [picked, setPicked] = useState<string | null>(null);
  const free = contracts.expeditions.filter((e) => e.unlocked && !e.away);
  const chosen = free.find((e) => e.id === picked) ?? free[0] ?? null;
  let note: string | null = null;
  if (!chosen) note = contracts.expeditions.some((e) => e.unlocked) ? 'Every open destination has a hero there.' : 'The first destination opens at attunement 1: sign a contract and start its wave.';
  else if (chosen.blocker) note = `${capital(chosen.blocker)}.`;
  else if (chosen.chances.length <= 1) note = 'Keep one hero home: hire another to send one away.';
  return (
    <>
      <div className="xlist">
        {contracts.expeditions.map((e) => (
          <ExpeditionCard key={e.id} e={e} chosen={chosen?.id === e.id} onPick={() => setPicked(e.id)} />
        ))}
      </div>
      {chosen && !note ? (
        <div className="xsend">
          <div className="sub small">
            Send a hero to <b className="ink">{chosen.name}</b>. She leaves now and is back on the bench for wave{' '}
            <span className="num">{chosen.returnWave}</span>.
          </div>
          <div className="xheroes">
            {chosen.chances.map((h) => {
              const hero = roster.heroes.find((r) => r.uid === h.uid);
              return (
                <button
                  key={h.uid}
                  type="button"
                  className="chip-btn xh"
                  aria-label={`Send ${h.name}, ${pct(h.chance)}`}
                  onClick={() => {
                    clearTip();
                    send({ type: 'sendExpedition', heroUid: h.uid, expeditionId: chosen.id });
                  }}
                  {...tipProps({
                    title: `Send ${h.name}`,
                    sub: `Level ${h.level} · ${chosen.name} wants ${chosen.level}`,
                    lines: [
                      `${pct(h.chance)} chance of success.`,
                      hero?.onField ? 'She leaves her cell on the field.' : 'She leaves the bench.',
                      `Back for wave ${chosen.returnWave}. Click to send her.`,
                    ],
                  })}
                >
                  <Portrait heroId={hero?.heroId ?? ''} className={`chip ${hero?.onField ? '' : 'bench'}`}>
                    <span className="lv num">{h.level}</span>
                  </Portrait>
                  <span className={`xc num ${chanceTone(h.chance)}`}>{pct(h.chance)}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <p className="closed">{note}</p>
      )}
    </>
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
          {waiting && <i className="dot" aria-label="A destination is free" />}
        </button>
      </div>
      {tab === 'contracts' ? (
        <>
          <p className="sub blurb">
            Signed contracts add their enemies to the next wave and pay only if none gets through. A slot gains a level each time its
            contract's wave starts.
          </p>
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
