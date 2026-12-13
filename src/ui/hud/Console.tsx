import { useEffect, useState } from 'react';
import type { Rarity } from '@/sim';
import { useActions, useSection } from '@/ui/context';
import type { ItemView, RosterHeroView, ShopHeroView } from '@/ui/store';
import { ATTRIBUTE_NAME, heroTip, matchupOf } from './matchup';
import { Coin, Icon, ItemPic, Portrait, clearTip, itemTip, portraitArt, rarityClass, rarityFrame, rarityName, tipProps } from './kit';

/**
 * The console at the bottom centre (asks A42, A43 and A51; round 5 mockup `02b-prep-dock`): everything the
 * player reaches for between waves in one place under the eyes. Left the Builder and its orders (its window is
 * gone), in the middle the heroes (field, bench, away) over the Tavern's three offers (the Tavern has no window
 * any more), right the stash with a quick merge and the Armoury. A selected hero swaps it for her card.
 */
export function Console() {
  const building = useSection('building');
  return (
    <section className={`console pe ${building === 'tavern' ? 'tavern-on' : ''}`} aria-label="Console">
      <BuilderCell />
      <div className="cs-mid">
        <HeroRow />
        <TavernRow />
      </div>
      <ItemsCell />
    </section>
  );
}

/** The stickman, what it is doing, and its focus-fire order (F) with Clear. */
function BuilderCell() {
  const builder = useSection('builder');
  const { send, select, selectBuilder, aimFocus } = useActions();
  const job = builder.job;
  // First names: the cell is narrow, and the tooltip and her card carry the full one.
  const first = (name: string) => name.split(' ')[0]!;
  const status = job ? `${job.working ? 'Finishing' : 'Walking to'} ${first(job.name)}` : '';
  return (
    <div className="cs-builder">
      <button
        type="button"
        className={`cs-bman ${builder.selected ? 'on' : ''}`}
        aria-label="Builder"
        onClick={() => (builder.selected ? select(null) : selectBuilder(true))}
        {...tipProps({
          title: 'Builder',
          lines: [
            'It finishes each hero you place; she fights once it is done.',
            { hint: 'Click to select it, then right-click the ground to walk it there.' },
          ],
        })}
      >
        <Icon name="builder" />
        {job && (
          <span className="cs-job">
            <i style={{ width: `${Math.max(4, job.progress * 100)}%` }} />
          </span>
        )}
      </button>
      <div className="cs-bst">
        <div className="nm">Builder</div>
        <div className={`cs-state ${job ? 'busy' : 'idle'}`}>{job ? (job.working ? 'Working' : 'Walking') : 'Idle'}</div>
      </div>
      <div className="cs-bjob">
        {job && (
          <div className="ell">
            {status} <span className="num">{Math.floor(job.progress * 100)}%</span>
          </div>
        )}
        {builder.waiting.length > 0 && (
          <div className="sub ell" {...tipProps({ title: 'Waiting for the Builder', lines: [builder.waiting.join(', '), { hint: 'Right-click one on the field to send it.' }] })}>
            Next: {builder.waiting.map(first).join(', ')}
          </div>
        )}
      </div>
      <div className="cs-borders">
        <button
          type="button"
          className={`btn ${builder.targeting ? 'on' : ''}`}
          onClick={() => aimFocus(!builder.targeting)}
          {...tipProps({
            title: 'Focus fire',
            sub: builder.focus ?? 'No order',
            lines: ['Every hero attacks that enemy first while it is in range.', { hint: 'Then click an enemy. A right-click on an enemy works any time.' }],
          })}
        >
          <span className="k">F</span>
          <span className="ell">Focus</span>
        </button>
        <button
          type="button"
          className="btn"
          disabled={builder.focus === null}
          onClick={() => send({ type: 'setFocus', enemyId: null })}
          {...tipProps({ title: 'Clear', lines: ['Heroes go back to the enemy furthest along the road.'] })}
        >
          <Icon name="clear" />
          <span>Clear</span>
        </button>
      </div>
    </div>
  );
}

/** Data an item drag carries onto a hero portrait. */
const ITEM_DRAG = 'application/x-riftward-item';

/** Every hero: on the field, on the bench, away; then the field count and Command (C). */
function HeroRow() {
  const roster = useSection('roster');
  const { command } = useSection('economy');
  const { send, select } = useActions();
  const [over, setOver] = useState<number | null>(null);
  const field = roster.heroes.filter((h) => h.onField);
  const bench = roster.heroes.filter((h) => !h.onField);
  const chip = (hero: RosterHeroView) => (
    <button
      key={hero.uid}
      type="button"
      className={`chip-btn ${over === hero.uid ? 'drop' : ''}`}
      onClick={() => select(hero.uid)}
      aria-label={hero.name}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes(ITEM_DRAG)) return;
        e.preventDefault();
        setOver(hero.uid);
      }}
      onDragLeave={() => setOver(null)}
      onDrop={(e) => {
        setOver(null);
        const uid = Number(e.dataTransfer.getData(ITEM_DRAG));
        if (Number.isFinite(uid)) send({ type: 'equipItem', itemUid: uid, heroUid: hero.uid });
      }}
      {...tipProps({
        title: hero.name,
        sub: `Level ${hero.level}`,
        lines: [
          { label: 'Main attribute', value: ATTRIBUTE_NAME[hero.primary], tone: hero.primary },
          ...(hero.progress !== null ? [{ label: 'Unfinished', value: `${Math.floor(hero.progress * 100)}%`, tone: 'bad' as const }] : []),
          ...(hero.onField ? [] : [{ label: 'On the bench', value: 'not fighting' }]),
          ...(hero.talentReady ? [{ label: 'Talent', value: 'ready to pick', tone: 'gold' as const }] : []),
          { hint: hero.onField ? 'Click to open her card. Drop an item on her to give it.' : 'Click, then click a grass cell to place her.' },
        ],
      })}
    >
      <Portrait
        heroId={hero.heroId}
        className={`chip ${hero.onField ? '' : 'bench'} ${hero.progress !== null ? 'unfinished' : ''} ${roster.placingUid === hero.uid || roster.groupUids.includes(hero.uid) ? 'placing' : ''}`}
      >
        <span className="lv num">{hero.level}</span>
        {hero.talentReady && <Icon name="star" className="tstar" />}
        {hero.progress !== null && (
          <span className="fin-chip">
            <i style={{ width: `${Math.max(4, hero.progress * 100)}%` }} />
          </span>
        )}
      </Portrait>
    </button>
  );
  return (
    <div className="cs-heroes">
      <div className="cs-chips">
        {field.map(chip)}
        {bench.length > 0 && <span className="cs-sep" aria-hidden="true" />}
        {bench.map(chip)}
        {roster.away.map((hero) => (
          <div
            key={hero.uid}
            className="chip-btn"
            aria-label={`${hero.name}, on an expedition`}
            {...tipProps({
              title: hero.name,
              sub: 'On an expedition',
              lines: [
                { label: 'At', value: hero.destination },
                { label: 'Success', value: `${Math.round(hero.chance * 100)}%`, tone: 'good' },
                { label: 'Back on wave', value: `${hero.returnWave}` },
              ],
            })}
          >
            <Portrait heroId={hero.heroId} className="chip away">
              <Icon name="portal" className="away-ic" />
              <span className="lv num">{Math.max(0, hero.wavesLeft)}</span>
            </Portrait>
          </div>
        ))}
        {roster.heroes.length + roster.away.length === 0 && <span className="sub small cs-empty">Hire a hero below</span>}
      </div>
      <div
        className={`cs-cmd ${command.used >= command.cap ? 'full' : ''}`}
        {...tipProps({
          title: 'Field',
          lines: [
            { label: 'Heroes fighting', value: `${command.used} of ${command.cap}` },
            command.nextPrice === null
              ? { label: 'Command', value: `at its most, ${command.max}` }
              : { label: 'One more', value: `${command.nextPrice} gold`, tone: 'gold' },
          ],
        })}
      >
        <Icon name="flag" />
        <span className="num">
          {command.used}/{command.cap}
        </span>
      </div>
      <button
        type="button"
        className="btn cs-buycmd"
        disabled={!command.canBuy}
        onClick={() => send({ type: 'buyCommand' })}
        aria-label="Buy Command"
        {...tipProps({
          title: 'Command',
          lines: [
            'One more hero may fight on the field.',
            command.nextPrice === null ? { label: 'Maximum', value: `${command.max}` } : { label: 'Price', value: `${command.nextPrice} gold`, tone: 'gold' },
            { hint: 'Key C' },
          ],
        })}
      >
        <Icon name="up" />
        {command.nextPrice === null ? <span className="sub small">Max</span> : <span className="gold num">{command.nextPrice}</span>}
      </button>
    </div>
  );
}

/** The Tavern's offers as cards: her picture, main attribute, attack type and price. A click hires her. */
function TavernRow() {
  const shop = useSection('shop');
  const economy = useSection('economy');
  const { send } = useActions();
  const offers = shop.heroes;
  const anyUnlocked = offers.some((o) => o && !o.locked);
  const anyOffer = offers.some((o) => o !== null);
  const card = (offer: ShopHeroView | null, slot: number) => {
    if (!offer) {
      return (
        <div key={`hired-${slot}`} className="cs-offer hired">
          <span className="sub small">Hired</span>
        </div>
      );
    }
    const bane = matchupOf(economy, offer.heroId);
    const disabled = !shop.open || !offer.affordable;
    const art = portraitArt(offer.heroId);
    return (
      <div
        key={`${slot}-${offer.heroId}`}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled}
        aria-label={`Hire ${offer.name}, ${offer.price} gold`}
        className={`cs-offer ${disabled ? 'dear' : ''} ${offer.locked ? 'locked' : ''}`}
        onClick={() => {
          if (disabled) return;
          clearTip();
          send({ type: 'buyHero', slot });
        }}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !disabled) {
            e.preventDefault();
            send({ type: 'buyHero', slot });
          }
        }}
        {...tipProps(
          heroTip({
            heroId: offer.heroId,
            name: offer.name,
            primary: offer.primary,
            cls: `${offer.title} · ${rarityName(offer.rarity)}`,
            titleClass: rarityClass(offer.rarity),
            bane,
            about: [offer.blurb],
            aboutHeading: null,
            more: [{ hint: 'Click to hire her. She goes to the bench.' }],
          }),
        )}
      >
        <div className={`cs-art ${rarityFrame(offer.rarity)}`}>{art && <img src={art} alt="" draggable={false} />}</div>
        <div className="cs-of">
          <div className={`nm ell ${rarityClass(offer.rarity)}`}>{offer.name.split(' ')[0]}</div>
          {/* The word alone, in its colour: "Intelligence" with an icon does not fit the card. */}
          <div className={`cs-tag tone-${offer.primary}`}>
            <span className="ell">{ATTRIBUTE_NAME[offer.primary]}</span>
          </div>
          {bane && (
            <div className={`cs-tag atk-${bane.attackType}`}>
              <Icon name={`at-${bane.attackType}`} />
              <span className="ell">{bane.attackName}</span>
            </div>
          )}
          <div className="cs-price">
            <Coin />
            <span className={`gold num ${offer.affordable ? '' : 'bad'}`}>{offer.price}</span>
          </div>
        </div>
        <button
          type="button"
          className={`cs-lock ${offer.locked ? 'on' : ''}`}
          aria-label={offer.locked ? 'Unlock offer' : 'Lock offer'}
          aria-pressed={offer.locked}
          onClick={(e) => {
            e.stopPropagation();
            send({ type: 'lockOffer', kind: 'hero', slot, locked: !offer.locked });
          }}
          {...tipProps({ title: offer.locked ? 'Locked' : 'Lock', lines: ['A locked offer stays through rerolls and into the next wave.'] })}
        >
          <Icon name="lock" />
        </button>
      </div>
    );
  };
  return (
    <div className="cs-tavern">
      {offers.map(card)}
      <div className="cs-tside">
        <button
          type="button"
          className="btn cs-reroll"
          disabled={!shop.canReroll}
          onClick={() => send({ type: 'rerollShop', kind: 'hero' })}
          aria-label="Reroll the Tavern"
          {...tipProps({ title: 'Reroll', lines: ['Three new heroes. Locked offers stay.', { label: 'Price', value: `${shop.rerollCost} gold`, tone: 'gold' }] })}
        >
          <Icon name="reroll" />
          <span className="gold num">{shop.rerollCost}</span>
        </button>
        <button
          type="button"
          className={`btn cs-lockall ${anyOffer && !anyUnlocked ? 'on' : ''}`}
          disabled={!anyOffer}
          aria-label={anyUnlocked ? 'Lock every offer' : 'Unlock every offer'}
          onClick={() => offers.forEach((o, slot) => o && o.locked !== anyUnlocked && send({ type: 'lockOffer', kind: 'hero', slot, locked: anyUnlocked }))}
          {...tipProps({ title: anyUnlocked ? 'Lock all' : 'Unlock all', lines: ['Locked offers stay through rerolls and into the next wave.'] })}
        >
          <Icon name="lock" />
        </button>
      </div>
    </div>
  );
}

const RARITY_ORDER: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
const STASH_PLACES = 8;

/** The stash (drag an item onto a hero), Merge and the Armoury. */
function ItemsCell() {
  const stash = useSection('stash');
  const { send, openBuilding } = useActions();
  const [merging, setMerging] = useState(false);
  const [selling, setSelling] = useState<number | null>(null);
  const [page, setPage] = useState(0);
  const merges = stash.merges;
  const mergeCount = merges.reduce((sum, m) => sum + Math.floor(stash.items.filter((i) => i.rarity === m.rarity).length / stash.mergeCount), 0);
  useEffect(() => {
    if (merges.length === 0) setMerging(false);
  }, [merges.length]);
  // A sell is armed by one right-click and done by a second; anything else disarms it.
  useEffect(() => setSelling(null), [stash.items.length]);
  const item = (it: ItemView) => (
    <button
      key={it.uid}
      type="button"
      draggable
      className={`medal slot full ${rarityFrame(it.rarity)} ${selling === it.uid ? 'selling' : ''}`}
      aria-label={it.name}
      onDragStart={(e) => {
        clearTip();
        e.dataTransfer.setData(ITEM_DRAG, String(it.uid));
        e.dataTransfer.effectAllowed = 'move';
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        if (selling === it.uid) {
          clearTip();
          send({ type: 'sellItem', itemUid: it.uid });
          setSelling(null);
        } else setSelling(it.uid);
      }}
      onMouseLeave={() => selling === it.uid && setSelling(null)}
      {...tipProps(itemTip(it, 'Drag it onto a hero to give it.', selling === it.uid ? `Right-click again to sell for ${it.sell} gold.` : `Right-click twice to sell for ${it.sell} gold.`))}
    >
      <ItemPic id={it.defId} icon={it.icon} />
      {selling === it.uid && (
        <span className="sellx">
          <Coin />
          <span className="num">{it.sell}</span>
        </span>
      )}
    </button>
  );
  const sorted = [...stash.items].sort((a, b) => RARITY_ORDER.indexOf(b.rarity) - RARITY_ORDER.indexOf(a.rarity));
  // Eight places (round 5 mockup 11): past eight, the last place is a "+N" badge that pages through the rest.
  const overflow = sorted.length > STASH_PLACES;
  const perPage = overflow ? STASH_PLACES - 1 : STASH_PLACES;
  const pages = Math.max(1, Math.ceil(sorted.length / perPage));
  const at = Math.min(page, pages - 1);
  const shown = sorted.slice(at * perPage, at * perPage + perPage);
  return (
    <div className="cs-items">
      <div className="cs-stash" aria-label={`Stash, ${stash.items.length} items`}>
        {shown.map(item)}
        {Array.from({ length: Math.max(0, perPage - shown.length) }, (_, i) => (
          <span key={`e${i}`} className="medal slot empty" />
        ))}
        {overflow && (
          <button
            type="button"
            className="medal slot cs-more"
            aria-label={`${sorted.length - shown.length} more items`}
            onClick={() => setPage((at + 1) % pages)}
            {...tipProps({
              title: `${sorted.length} items`,
              lines: [`Page ${at + 1} of ${pages}.`, 'Click for the next page.', { hint: 'Select a hero to see them all at once.' }],
            })}
          >
            <span className="num">+{sorted.length - shown.length}</span>
          </button>
        )}
      </div>
      <div className="cs-iact">
        <button
          type="button"
          className={`btn cs-merge ${merging ? 'on' : ''}`}
          disabled={merges.length === 0}
          onClick={() => setMerging(!merging)}
          {...tipProps({
            title: 'Merge',
            lines: [
              `${stash.mergeCount} items of one rarity become one new item.`,
              merges.length === 0 ? { label: 'Ready', value: 'none yet' } : { label: 'Ready', value: `${mergeCount}`, tone: 'good' },
            ],
          })}
        >
          <Icon name="merge" />
          <span>Merge</span>
          {mergeCount > 0 && <span className="num cs-badge">{mergeCount}</span>}
        </button>
        <button
          type="button"
          className="btn cs-armoury"
          onClick={() => openBuilding('armoury')}
          aria-label="Armoury"
          {...tipProps({ title: 'Armoury', lines: ['Buy items.', { hint: 'Key I' }] })}
        >
          <span className="k">I</span>
          <Icon name="sword" />
        </button>
      </div>
      {merging && merges.length > 0 && <MergePopup onClose={() => setMerging(false)} />}
    </div>
  );
}

/**
 * The quick merge (round 5 mockup `04-items`): the weakest items of the lowest rarity that can merge, an arrow,
 * a question mark for the rolled result, the result odds as one bar, and Merge (Enter).
 */
function MergePopup({ onClose }: { onClose: () => void }) {
  const stash = useSection('stash');
  const { send } = useActions();
  const [at, setAt] = useState(0);
  const merges = stash.merges;
  const merge = merges[Math.min(at, merges.length - 1)]!;
  const items = merge.uids.map((uid) => stash.items.find((i) => i.uid === uid)).filter((i): i is ItemView => i !== undefined);
  const go = () => {
    clearTip();
    send({ type: 'mergeItems', itemUids: merge.uids });
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        go();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  });
  return (
    <div className="plate pe cs-mpop" role="dialog" aria-label="Merge">
      <div className="hd">
        <Icon name="merge" />
        <span className="cap">Merge</span>
        {merges.length > 1 && (
          <span className="cs-mtabs">
            {merges.map((m, i) => (
              <button key={m.rarity} type="button" className={`btn ${i === at ? 'on' : ''} ${rarityClass(m.rarity)}`} onClick={() => setAt(i)}>
                {rarityName(m.rarity)}
              </button>
            ))}
          </span>
        )}
        <button type="button" className="x" aria-label="Close" onClick={onClose} />
      </div>
      <div className="body">
        <div className="cs-mrow">
          {items.map((it) => (
            <span key={it.uid} className={`medal slot full ${rarityFrame(it.rarity)}`} {...tipProps(itemTip(it))}>
              <ItemPic id={it.defId} icon={it.icon} />
            </span>
          ))}
          <Icon name="arrow" className="cs-marrow" />
          <span className="medal slot cs-mq">
            <Icon name="dice" />
          </span>
        </div>
        <div className="cs-odds" aria-label="Result odds">
          {merge.odds.map((o) => (
            <i key={o.rarity} className={`bg-${o.rarity}`} style={{ flexGrow: o.chance }} />
          ))}
        </div>
        <div className="cs-oddl">
          {merge.odds.map((o) => (
            <span key={o.rarity} className={rarityClass(o.rarity)}>
              <span className="num">{o.chance}%</span> {rarityName(o.rarity)}
            </span>
          ))}
        </div>
        <button type="button" className="btn start cs-mgo" onClick={go}>
          <span className="k">Enter</span>
          <span>Merge</span>
        </button>
      </div>
    </div>
  );
}
