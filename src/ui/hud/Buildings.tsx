import { useEffect, useState, type CSSProperties } from 'react';
import { BUILDINGS, type BuildingId } from '@/data/buildings';
import { useActions, useSection } from '@/ui/context';
import type { ExpeditionAffinityView, ExpeditionView, HeroTraitView, PortalSlotView, TipLine } from '@/ui/store';
import { Coin, EnemyIcon, Icon, ItemPic, Portrait, clearTip, itemTip, rarityClass, rarityFrame, rarityName, tipProps } from './kit';


function useBuilding(id: BuildingId) {
  const { openBuilding } = useActions();
  const def = BUILDINGS.find((b) => b.id === id)!;
  return { def, close: () => openBuilding(null) };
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

/**
 * The Armoury (round 5 mockup `04-items`, ask A51): four offers as cards in a 2 by 2 grid, each with its
 * picture, name in its rarity's colour, price, what it does and its rolled stats; the item level and Reroll
 * (R) in the header. Merging lives in the console.
 */
export function Armoury() {
  const shop = useSection('shop');
  const { send } = useActions();
  const { def, close } = useBuilding('armoury');
  const level = Math.max(0, ...shop.items.map((o) => o?.level ?? 0));
  return (
    <section className="plate pe win armoury" aria-label={def.name}>
      <div className="hd">
        <span className="k wide">{def.key}</span>
        <span className="cap">{def.name}</span>
        <span className="grow" />
        {level > 0 && (
          <span className="ar-lv" {...tipProps({ title: 'Item level', value: String(level), lines: ['Rises with the wave: higher levels roll bigger stats.'] })}>
            Item level <span className="num">{level}</span>
          </span>
        )}
        <button
          type="button"
          className="btn ar-reroll"
          disabled={!shop.canReroll}
          aria-label="Reroll the Armoury"
          onClick={() => send({ type: 'rerollShop', kind: 'item' })}
          {...tipProps({ title: 'Reroll', lines: ['New offers; locked ones stay.', { hint: 'Key R' }] })}
        >
          <Icon name="reroll" />
          <span className="gold num">{shop.rerollCost}</span>
        </button>
        <button type="button" className="x" aria-label="Close" onClick={close} />
      </div>
      <div className="body">
        <div className="ar-grid">
          {shop.items.map((offer, slot) =>
            offer ? (
              <div
                key={`${slot}-${offer.name}`}
                role="button"
                tabIndex={!shop.open || !offer.affordable ? -1 : 0}
                aria-disabled={!shop.open || !offer.affordable}
                aria-label={`Buy ${offer.name}, ${offer.price} gold`}
                className={`ar-card ${offer.affordable ? '' : 'dear'} ${offer.locked ? 'locked' : ''}`}
                onClick={() => {
                  if (!shop.open || !offer.affordable) return;
                  clearTip();
                  send({ type: 'buyItem', slot });
                }}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && shop.open && offer.affordable) {
                    e.preventDefault();
                    send({ type: 'buyItem', slot });
                  }
                }}
                {...tipProps(itemTip(offer, 'Click to buy it. It goes to the stash.'))}
              >
                <div className={`medal slot full ${rarityFrame(offer.rarity)}`}>
                  <ItemPic id={offer.defId} icon={offer.icon} />
                </div>
                <div className="ar-txt">
                  <div className="ar-top">
                    <span className={`nm ell ${rarityClass(offer.rarity)}`}>{offer.name}</span>
                    <span className="ar-price">
                      <Coin />
                      <span className={`gold num ${offer.affordable ? '' : 'bad'}`}>{offer.price}</span>
                    </span>
                  </div>
                  <div className="ar-fx">{offer.lines.join(' ')}</div>
                  {offer.affixes.length > 0 && <div className="ar-afx ell">{offer.affixes.join('  ')}</div>}
                </div>
                <Lock locked={offer.locked} onToggle={() => send({ type: 'lockOffer', kind: 'item', slot, locked: !offer.locked })} />
              </div>
            ) : (
              <div key={`empty-${slot}`} className="ar-card sold">
                <span className="sub small">Sold</span>
              </div>
            ),
          )}
        </div>
        {!shop.open && <p className="closed">The Armoury opens again after the wave.</p>}
      </div>
    </section>
  );
}

/**
 * The Portal's difficulty, slot 1 (left) to 5 (right): skulls in a colour from green to red (ask A18). The
 * skulls are the whole label: no difficulty names anywhere (asks A28 and A50).
 */
const DIFFICULTY = ['#7fd17f', '#c6d66a', '#e8b54a', '#ef8a4a', '#ec4f5a'] as const;

const REWARD_ICON = { gold: 'coins', xp: 'xp', item: 'chest' } as const;
/** Each unlock's icon and short name on the track (round 5 mockup `05-portal`). */
const UNLOCK_ICON: Record<string, string> = { quickened: 'hourglass', spoils: 'spoils', tithe: 'coins', outskirts: 'd-outskirts', archive: 'd-archive', wastes: 'd-wastes', heart: 'd-heart' };
const UNLOCK_SHORT: Record<string, string> = { quickened: 'Quicker rest', spoils: 'Pact spoils', tithe: 'Rift tithe', outskirts: 'Outskirts', archive: 'Archive', wastes: 'Wastes', heart: 'Heart' };
const pct = (share: number): string => `${Math.round(share * 100)}%`;
const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
/** A chance of success in the colour of how safe it is: green at the recommended level or above, red near the floor. */
const chanceTone = (chance: number): string => (chance >= 0.75 ? 'good' : chance >= 0.6 ? 'fair' : 'poor');

function Skulls({ difficulty, dim }: { difficulty: number; dim?: boolean }) {
  return (
    <span className={`po-skulls ${dim ? 'dim' : ''}`} aria-label={`Difficulty ${difficulty} of 5`}>
      {DIFFICULTY.map((_, i) => (
        <Icon key={i} name="skull" className={i < difficulty ? 'lit' : ''} />
      ))}
    </span>
  );
}

/** One Portal slot: its contract (skulls, level, name, the enemies it adds, the reward, Sign) or its rest. */
function PortalSlot({ slot, open }: { slot: PortalSlotView; open: boolean }) {
  const { send } = useActions();
  const style = { '--dc': DIFFICULTY[Math.min(DIFFICULTY.length, Math.max(1, slot.difficulty)) - 1]! } as CSSProperties;
  // A contract shows the level it was offered at; a resting slot its own (one higher once its wave started).
  const shown = slot.contract?.level ?? slot.level;
  // Ask A27: "each portal used +1 level on that meaning harder but better stuff".
  const level: TipLine = { icon: 'up', label: 'Slot level', value: shown >= slot.maxLevel ? `${shown} (max)` : `${shown} of ${slot.maxLevel}` };
  const rest: TipLine = { icon: 'hourglass', label: 'Rests after use', value: `${slot.cooldown} waves` };
  const c = slot.contract;
  if (!c) {
    return (
      <div className="po-slot rest" style={style} {...tipProps({ title: 'Resting', pic: { icon: 'hourglass' }, lines: [{ icon: 'portal', label: 'New contract', value: `Wave ${slot.readyWave}` }, level] })}>
        <Skulls difficulty={slot.difficulty} dim />
        <Icon name="hourglass" className="po-hg" />
        <span className="po-back num">Wave {slot.readyWave}</span>
      </div>
    );
  }
  const kind = c.enemyKind !== 'regular' ? ` (${c.enemyKind})` : '';
  return (
    <div
      className={`po-slot ${c.accepted ? 'on' : ''} ${c.leaked ? 'lost' : ''}`}
      style={style}
      {...tipProps({
        title: c.name,
        pic: { enemy: c.enemyId, name: c.enemyName, pact: true },
        lines: [
          { icon: 'skull', label: 'Adds to next wave', value: `${c.count} ${c.enemyName}${kind}`, tone: 'bad' },
          { icon: REWARD_ICON[c.rewardKind], label: 'Reward if none leak', value: c.reward, tone: 'good' },
          level,
          rest,
        ],
      })}
    >
      <div className="po-top">
        <Skulls difficulty={slot.difficulty} />
        {shown > 1 && (
          <span className="po-lv num">
            <Icon name="up" />
            {shown}
          </span>
        )}
      </div>
      <span className="po-name ell">{c.name}</span>
      <span className="po-foe">
        <EnemyIcon enemyId={c.enemyId} name={c.enemyName} pact />
        <span className="num">{c.count}</span>
        <span className="ell">{c.enemyName}</span>
      </span>
      <span className={`po-rew ${c.rewardRarity ? rarityClass(c.rewardRarity) : c.rewardKind === 'gold' ? 'gold-t' : 'xp-t'}`}>
        <Icon name={REWARD_ICON[c.rewardKind]} />
        <span className="ell">{c.rewardShort}</span>
      </span>
      <button
        type="button"
        className={`btn po-sign ${c.accepted ? 'on' : ''} ${c.leaked ? 'lost' : ''}`}
        disabled={!open || c.leaked}
        onClick={() => send({ type: 'setContract', contractId: c.id, accepted: !c.accepted })}
      >
        {c.leaked ? 'Broken' : c.accepted ? 'Signed' : 'Sign'}
      </button>
    </div>
  );
}

/**
 * The Portal's unlock track (ask A27: "certain thresholds unlock some stuff"). The sim calls it attunement; the
 * owner could not tell what that meant (ask A49), so the HUD says what it counts: contracts done this run, with
 * what each mark unlocks. Nodes stand evenly spaced; the line fills to the last one reached and part way on.
 */
function Track() {
  const contracts = useSection('contracts');
  const { attunement, unlocks } = contracts;
  const reached = unlocks.filter((u) => u.reached).length;
  const next = unlocks[reached];
  const prev = reached > 0 ? unlocks[reached - 1]!.attunement : 0;
  const part = next ? Math.max(0, Math.min(1, (attunement - prev) / Math.max(1, next.attunement - prev))) : 0;
  // From the first node's centre to the last one's: each node owns an equal column.
  const n = Math.max(1, unlocks.length);
  const fill = reached === 0 ? part * 0.5 : Math.min(n - 1, reached - 1 + part);
  const style = { '--n': n, '--fill': fill } as CSSProperties;
  return (
    <div className="po-track-wrap">
      <div className="po-done" {...tipProps({ title: 'Contracts done', lines: ['Each contract whose wave starts counts. Each mark on the track unlocks something until the run ends.'] })}>
        Contracts done <span className="num">{attunement}</span>
      </div>
      <div className="po-track well" style={style}>
        <i className="po-line" />
        <i className="po-fill" />
        {unlocks.map((u, i) => (
          <span
            key={u.id}
            className={`po-node ${u.kind} ${u.reached ? 'on' : i === reached ? 'next' : ''}`}
            {...tipProps({
              title: u.name,
              sub: u.kind === 'perk' ? 'Portal perk' : 'Expedition',
              lines: [u.text, u.reached ? { label: 'Unlocked', value: 'this run', tone: 'good' as const } : { label: 'Unlocks at', value: `${u.attunement} contracts` }],
            })}
          >
            <span className="po-dot">
              <Icon name={UNLOCK_ICON[u.id] ?? (u.kind === 'perk' ? 'star' : 'portal')} />
              <span className="po-at num">{u.attunement}</span>
            </span>
            <span className="po-nm ell">{UNLOCK_SHORT[u.id] ?? u.name}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** The tone class a trait's name and icon take: an attribute's colour or an attack type's. */
function traitCls(t: HeroTraitView): string {
  return t.kind === 'attribute' ? `tone-${t.id}` : `atk-${t.id}`;
}

/** A destination's favoured and shunned trait as tooltip rows (ask A48). */
function affinityLines(e: ExpeditionView): TipLine[] {
  const lines: TipLine[] = [];
  if (e.favours) lines.push({ icon: e.favours.icon, label: `Favours ${e.favours.label}`, value: `+${pct(e.favouredBonus)}`, tone: 'good', labelCls: traitCls(e.favours) });
  if (e.shuns) lines.push({ icon: e.shuns.icon, label: `Shuns ${e.shuns.label}`, value: `-${pct(e.shunnedPenalty)}`, tone: 'bad', labelCls: traitCls(e.shuns) });
  return lines;
}

/** On the card (round 5 mockup `05-portal`): "+15%" and the favoured trait's icon, "-15%" and the shunned one's. */
function Affinity({ e }: { e: ExpeditionView }) {
  if (!e.favours && !e.shuns) return <div className="po-xtext ell">{e.text}</div>;
  return (
    <div className="po-xaff num">
      {e.favours && (
        <span className="good">
          +{pct(e.favouredBonus)}
          <Icon name={e.favours.icon} className={traitCls(e.favours)} />
        </span>
      )}
      {e.shuns && (
        <span className="bad">
          -{pct(e.shunnedPenalty)}
          <Icon name={e.shuns.icon} className={traitCls(e.shuns)} />
        </span>
      )}
    </div>
  );
}

const AFFINITY_WORD: Record<ExpeditionAffinityView, string | null> = { favoured: 'Favoured here', shunned: 'Shunned here', neutral: null };

function expeditionTip(e: ExpeditionView) {
  const lines: TipLine[] = [
    e.text,
    ...affinityLines(e),
    { icon: 'hourglass', label: 'Away', value: `${e.waves} ${e.waves === 1 ? 'wave' : 'waves'}` },
    { icon: 'up', label: 'Recommended level', value: `${e.level}` },
    { section: 'On success' },
    { icon: 'coins', label: 'Gold', value: `${e.gold}`, tone: 'gold' },
    { icon: 'xp', label: 'Experience', value: `${e.xp}`, tone: 'accent' },
    ...e.items.map((i): TipLine => ({ icon: 'chest', label: rarityName(i.rarity), value: pct(i.chance), cls: rarityClass(i.rarity), labelCls: rarityClass(i.rarity) })),
    { section: 'On failure' },
    { icon: 'skull', label: 'Gold and experience', value: pct(e.failShare), tone: 'bad' },
  ];
  if (!e.unlocked) lines.push({ icon: 'lock', label: 'Unlocks at', value: `${e.attunement} contracts` });
  return { title: e.name, pic: { icon: UNLOCK_ICON[e.id] ?? 'portal', cls: 'tone-accent' }, lines };
}

/** One destination: what it pays and how long, and either its lock, the hero there, or a click to send one. */
function ExpeditionCard({ e, open, onPick }: { e: ExpeditionView; open: boolean; onPick: () => void }) {
  const roster = useSection('roster');
  const { send } = useActions();
  const away = e.away ? roster.away.find((a) => a.uid === e.away!.uid) : undefined;
  const best = e.items.reduce((top, i) => (i.chance > top.chance ? i : top), e.items[0]!);
  const head = (
    <div className="po-xhd">
      <Icon name={UNLOCK_ICON[e.id] ?? 'portal'} />
      <span className="po-xn ell">{e.name}</span>
      {!e.unlocked && (
        <span className="po-xlock num">
          <Icon name="lock" />
          {e.attunement}
        </span>
      )}
    </div>
  );
  const facts = (
    <div className="po-xfacts num">
      <span>
        <Icon name="hourglass" />
        {e.waves}
      </span>
      <span>
        <Icon name="up" />
        {e.level}
      </span>
      <span className="gold-t">
        <Icon name="coins" />
        {e.gold}
      </span>
      <span className="xp-t">
        <Icon name="xp" />
        {e.xp}
      </span>
      <span className={rarityClass(best.rarity)}>
        <Icon name="chest" />
      </span>
    </div>
  );
  if (!e.unlocked) {
    return (
      <div className="po-x locked" {...tipProps(expeditionTip(e))}>
        {head}
        <Affinity e={e} />
        {facts}
      </div>
    );
  }
  if (e.away) {
    const there = e.away;
    return (
      <div className="po-x away" {...tipProps(expeditionTip(e))}>
        {head}
        <div className="po-xwho">
          <Portrait heroId={there.heroId} className="chip" />
          <span className="sub small">
            Back <span className="num">W{there.returnWave}</span>
          </span>
          <span className={`xc num ${chanceTone(there.chance)}`}>{pct(there.chance)}</span>
          {away?.canRecall && (
            <button
              type="button"
              className="btn small po-recall"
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
        {facts}
      </div>
    );
  }
  return (
    <button type="button" className={`po-x ${open ? 'on' : ''}`} aria-expanded={open} onClick={onPick} {...tipProps(open ? null : { ...expeditionTip(e), lines: [...expeditionTip(e).lines, { hint: 'Click to pick a hero.' }] })}>
      {head}
      <Affinity e={e} />
      {facts}
    </button>
  );
}

/**
 * The heroes who could go to one destination (ask A48: "Success: 75% [hero icon small], 50% [hero 2 icon
 * small]"): a small panel beside the window, best chance first, each hero with a bar and her chance. A click
 * sends her.
 */
function SendPanel({ e, half, onClose }: { e: ExpeditionView; half: 'first' | 'last'; onClose: () => void }) {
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
  return (
    <div className={`plate po-send ${half}`} role="dialog" aria-label={`Send a hero to ${e.name}`}>
      <div className="po-shd">
        <Icon name={UNLOCK_ICON[e.id] ?? 'portal'} />
        <span className="cap">Send</span>
        <span className="grow" />
        <span className="sub small">Success</span>
        <button type="button" className="x" aria-label="Close" onClick={onClose} />
      </div>
      <div className="po-ssub sub small ell">
        {e.name}, back wave <span className="num">{e.returnWave}</span>
      </div>
      {note ? (
        <p className="closed">{note}</p>
      ) : (
        <div className="po-slist">
          {heroes.map((h) => {
            const hero = roster.heroes.find((r) => r.uid === h.uid);
            return (
              <button
                key={h.uid}
                type="button"
                className={`po-srow ${chanceTone(h.chance)}`}
                aria-label={`Send ${h.name}, ${pct(h.chance)} success`}
                onClick={() => {
                  clearTip();
                  onClose();
                  send({ type: 'sendExpedition', heroUid: h.uid, expeditionId: e.id });
                }}
                {...tipProps({
                  title: h.name,
                  sub: `Level ${h.level}${hero?.onField ? '' : ', on the bench'}`,
                  lines: [
                    { label: 'Success', value: pct(h.chance), tone: h.chance >= 0.75 ? 'good' : h.chance < 0.6 ? 'bad' : 'gold' },
                    ...(h.affinity === 'favoured' && e.favours
                      ? [{ icon: e.favours.icon, label: AFFINITY_WORD.favoured!, value: `+${pct(e.favouredBonus)}`, tone: 'good' as const, labelCls: traitCls(e.favours) }]
                      : h.affinity === 'shunned' && e.shuns
                        ? [{ icon: e.shuns.icon, label: AFFINITY_WORD.shunned!, value: `-${pct(e.shunnedPenalty)}`, tone: 'bad' as const, labelCls: traitCls(e.shuns) }]
                        : []),
                    { hint: 'Click to send her.' },
                  ],
                })}
              >
                <Portrait heroId={hero?.heroId ?? ''} className={`chip ${hero?.onField ? '' : 'bench'}`}>
                  <span className="lv num">{h.level}</span>
                </Portrait>
                <span className="po-sbar">
                  <span className="po-sname ell">
                    {h.name.split(' ')[0]}
                    {h.affinity !== 'neutral' && (
                      <span className={`po-saff ${h.affinity === 'favoured' ? 'good' : 'bad'}`}>
                        {h.affinity === 'favoured' ? '+' : '-'}
                        <Icon name={(h.affinity === 'favoured' ? e.favours : e.shuns)?.icon ?? 'portal'} />
                      </span>
                    )}
                  </span>
                  <span className="po-bar">
                    <i style={{ width: pct(h.chance) }} />
                  </span>
                </span>
                <span className="xc num">{pct(h.chance)}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * The Portal (round 5 mockup `05-portal`): one window over the field with the track of what contracts unlock,
 * the five contract slots, and the four expedition destinations (ask A27); a click on a free destination opens
 * the send panel beside it (ask A48). No tabs: everything the Portal does is on one page.
 */
export function Portal() {
  const contracts = useSection('contracts');
  const { def, close } = useBuilding('portal');
  const [picked, setPicked] = useState<string | null>(null);
  const list = contracts.expeditions;
  const open = list.find((e) => e.id === picked && e.unlocked && !e.away) ?? null;
  return (
    <section className="plate pe win portal" aria-label={def.name}>
      <div className="hd">
        <span className="k wide">{def.key}</span>
        <span className="cap">{def.name}</span>
        <span className="grow" />
        <span className="sub small">
          Signed <span className="num">{contracts.accepted}</span>
        </span>
        <button type="button" className="x" aria-label="Close" onClick={close} />
      </div>
      <div className="body">
        <Track />
        <div className="po-slots">
          {contracts.slots.map((p) => (
            <PortalSlot key={p.slot} slot={p} open={contracts.open} />
          ))}
        </div>
        {!contracts.open && <p className="closed">Contracts are signed between waves.</p>}
        <div className="po-xs">
          {list.map((e) => (
            <ExpeditionCard key={e.id} e={e} open={open?.id === e.id} onPick={() => setPicked(open?.id === e.id ? null : e.id)} />
          ))}
        </div>
      </div>
      {open && <SendPanel e={open} half={list.indexOf(open) < list.length / 2 ? 'first' : 'last'} onClose={() => setPicked(null)} />}
    </section>
  );
}

export function BuildingWindow() {
  const building = useSection('building');
  if (building === 'armoury') return <Armoury />;
  if (building === 'portal') return <Portal />;
  return null;
}
