import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { CONTENT } from '@/data';
import { useActions } from '@/ui/context';
import type { AccountView, ClearStepView, RewardView, RuneView, TierStepView } from '@/ui/store';
import { spreadTags, tagRect, type Pillar, type Rect } from './camp';
import { Icon, portraitUrl } from './kit';

/**
 * The camp's panels (ask A56, round 7 mockup v10 "Rift light", `docs/mockups/hud7/frames/v10-*.html`): the
 * chosen Adventure's dossier, and the four sections the sigil rail opens over the map: Runes (round 6's 04 deck
 * builder), Progress, Prestige and Records. Smoked glass plates with etched edges; every number sits in a well.
 * Everything comes from the account view (`accountView` in src/app/snapshot.ts).
 */

const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
/** Minutes and seconds of a run, `16:05`. */
export const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
/** Time played, `7 h 33 m` or `41 m`. */
const played = (s: number): string => (s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} m` : `${Math.floor(s / 60)} m`);
/** A real minus sign before a number. */
const minus = (t: string): string => t.replace(/(^|[\s(])-(\d)/g, '$1−$2');
/** A rune's text as lines, one sentence each, without the closing full stops. */
export const sentences = (text: string | null): string[] =>
  (text ?? '')
    .split(/(?<=\.)\s+/)
    .map((t) => minus(t.replace(/\.$/, '').trim()))
    .filter((t) => t.length > 0);

const W = CONTENT.waves;
const WAVES = W.totalWaves;
/** The waves with a named foe on the timeline, their icon and colour. */
const MARKS = new Map<number, { icon: string; color: string; name: string }>([
  ...W.eliteWaves.map((w) => [w, { icon: 'elite', color: '#ffb24a', name: 'Elite' }] as const),
  ...W.bossWaves.map((w) => [w, { icon: 'skull', color: '#ff6f63', name: 'Boss' }] as const),
  [W.finalWave, { icon: 'crest', color: '#ff8ad8', name: 'Final boss' }],
]);

export const Key = ({ children, className }: { children: ReactNode; className?: string }) => <span className={`ckey ${className ?? ''}`}>{children}</span>;

/** A close button with its key: Esc and a cross. */
export function CloseKey({ onClose, label = 'Close' }: { onClose: () => void; label?: string }) {
  return (
    <button type="button" className="cbtn sm esc" aria-label={label} onClick={onClose}>
      <Key>Esc</Key>
      <Icon name="clear" />
    </button>
  );
}

const Num = ({ v, className }: { v: ReactNode; className?: string }) => <span className={`num ${className ?? ''}`}>{v}</span>;

/** A hero's head from her portrait, in a small etched frame. */
export function Head({ heroId, size }: { heroId: string; size?: number }) {
  const url = portraitUrl(heroId);
  return <span className="cport" style={size ? { width: `${size}px`, height: `${size}px` } : undefined}>{url && <img src={url} alt="" draggable={false} />}</span>;
}

// ---------------------------------------------------------------------------------------------------------------
// The dossier

/**
 * The chosen Adventure, projected beside its pillar: how hard it hits, the affixes a run draws, the account's record
 * on it, the 25 waves with the elites and bosses lit to the best wave reached, the hand in short and Begin. Never
 * which enemies come (ask A37) nor what a clear unlocks (Progress has that).
 */
export function Dossier({ t, rect, mapName, account, onBegin, onClose, onRunes }: {
  t: TierStepView;
  rect: Rect;
  mapName: string;
  account: AccountView;
  onBegin: () => void;
  onClose: () => void;
  onRunes: () => void;
}) {
  const pool = CONTENT.adventure.affixes.length;
  const won = t.wins > 0;
  const best = won ? WAVES : t.bestWave;
  return (
    <section className={`glass cp-dos cp-over ${rect.width < 940 ? 'narrow' : ''}`} style={box(rect)} aria-label={`Adventure ${t.tier}`}>
      <div className="hd">
        <span className="t-xl">
          Adventure <Num v={t.tier} />
        </span>
        {t.state === 'cleared' ? (
          <span className="cchip c-clr">
            <Icon name="check" />
            Cleared
          </span>
        ) : (
          <span className="cchip c-acc">
            <Icon name="portal" />
            Open
          </span>
        )}
        <span className="dim">{mapName}</span>
        <CloseKey onClose={onClose} />
      </div>
      <div className="lc">
        <div className="stats">
          <div className="cwell st">
            <span className="dim">Enemy HP</span>
            <span className="t-l num">×{t.hp.toFixed(2)}</span>
          </div>
          <div className="cwell st">
            <span className="dim">Enemies</span>
            <span className="t-l num">+{Math.round(t.enemies * 100)}%</span>
          </div>
          <div className="cwell st">
            <span className="dim">Waves</span>
            <span className="t-l num">{WAVES}</span>
          </div>
        </div>
        <div className="cwell aff">
          <span className="dim">Affixes</span>
          {/* Ask A38: as many lit as this Adventure draws; which ones is random per run. */}
          <span className="pips" aria-hidden="true">
            {Array.from({ length: pool }, (_, i) => (
              <span key={i} className={`pip ${i < t.affixes ? 'on cfill' : ''}`} />
            ))}
          </span>
          <span className="end">
            {t.affixes === 0 ? (
              <span className="dim">None</span>
            ) : (
              <>
                <Num v={t.affixes} className="t-m" /> <span className="dim">of</span> <Num v={pool} className="t-m" />
              </>
            )}
          </span>
        </div>
        <div className="cwell rec">
          <span className="lb">Runs</span>
          <Num v={t.runs} className="t-m" />
          <span className="lb">Wins</span>
          <Num v={t.wins} className="t-m" />
          <span className="lb">Fastest win</span>
          {t.fastestWin > 0 ? <Num v={clock(t.fastestWin)} className="t-m" /> : <span className="dim">None yet</span>}
        </div>
      </div>
      <div className="rc2">
        <div className="capl">
          <span>Waves</span>
          <span className="v dim">
            {t.runs === 0 ? (
              'Not played'
            ) : (
              <>
                Best <Num v={best} className="bb c-ink" /> / <Num v={WAVES} />
              </>
            )}
          </span>
        </div>
        <div className="cwell tl" aria-label={`Best wave ${best} of ${WAVES}`}>
          {[...MARKS].map(([wave, m]) => (
            <span key={wave} className="ico-at" style={{ left: `calc(16px + (100% - 32px) * ${(wave - 0.5) / WAVES})`, color: m.color }}>
              <Icon name={m.icon} />
            </span>
          ))}
          <div className="wsegs">
            {Array.from({ length: WAVES }, (_, i) => {
              const wave = i + 1;
              const m = MARKS.get(wave);
              const on = wave <= best;
              return (
                <span
                  key={wave}
                  className={`sg ${m ? 'mk' : ''} ${on ? 'on cfill' : 'off'}`}
                  style={{ '--c': m ? m.color : 'var(--clr)', ...(m && !on ? { boxShadow: `inset 0 0 0 2px ${m.color}` } : {}) } as CSSProperties}
                />
              );
            })}
          </div>
          <div className="nums">
            {Array.from({ length: WAVES }, (_, i) => i + 1)
              .filter((w) => w === 1 || w % 5 === 0)
              .map((w) => (
                <span key={w} className={`num ${w === best ? 'hi' : ''}`} style={{ left: `${((w - 0.5) / WAVES) * 100}%` }}>
                  {w}
                </span>
              ))}
          </div>
        </div>
        <div className="foot">
          <button type="button" className="cbtn hand" onClick={onRunes}>
            <Key>2</Key>
            <Icon name="rune" />
            Runes
            <span>
              <Num v={account.runes.used} className="bb" />
              <span className="dim">
                {' '}
                / <Num v={account.runes.capacity} />
              </span>
            </span>
          </button>
          <button type="button" className="cbtn primary go" onClick={onBegin}>
            <span className="ck">Enter</span>
            Begin
          </button>
        </div>
      </div>
    </section>
  );
}

const box = (r: Rect): CSSProperties => ({ left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });

/** A small glass plate with the chosen Adventure and Begin, hung near its pillar while a panel covers the dossier. */
export function BeginFlag({ tier, rect, onBegin }: { tier: number; rect: Rect; onBegin: () => void }) {
  return (
    <div className="glass slim cp-flag cp-over" style={box(rect)}>
      <span className="t-m">
        Adventure <Num v={tier} />
      </span>
      <button type="button" className="cbtn primary" onClick={onBegin}>
        <span className="ck">Enter</span>
        Begin
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Runes

const schoolOf = (account: AccountView) => {
  const map = new Map<string, { school: string; rank: number }>();
  account.runes.schools.forEach((s, rank) => s.runes.forEach((r) => map.set(r.id, { school: s.id, rank })));
  return map;
};

function Cost({ cost }: { cost: number }) {
  return <span className={`cost num ${cost < 0 ? 'give' : ''}`}>{cost < 0 ? `+${-cost}` : cost}</span>;
}

/**
 * Runes (round 6's 04 page under the arched road): the collection as glass tiles by school, owned first, and the hand
 * with its capacity. The pointer on a rune lifts its tile with "+ Add", shows it in the hand as a dashed row and
 * stripes the capacity cells it would take; a click puts it on, a hand row's cross takes it off. Changes are saved at
 * once and apply from the next run.
 */
export function RunesPage({ account, panel, filter, onFilter, ghost, onGhost, onClose }: {
  account: AccountView;
  panel: Rect;
  onClose: () => void;
  filter: string;
  onFilter: (id: string) => void;
  ghost: string | null;
  onGhost: (id: string | null) => void;
}) {
  const { toggleRune, clearRunes } = useActions();
  const v = account.runes;
  const all = v.schools.flatMap((s) => s.runes);
  const shown = filter === 'all' ? all : (v.schools.find((s) => s.id === filter)?.runes ?? []);
  const order = [...shown.filter((r) => r.equipped), ...shown.filter((r) => r.owned && !r.equipped), ...shown.filter((r) => !r.owned)];
  const where = schoolOf(account);
  const byId = new Map(all.map((r) => [r.id, r]));
  const hand = v.equipped.map((id) => byId.get(id)).filter((r): r is RuneView => r !== undefined);
  const adding = ghost ? byId.get(ghost) : undefined;
  const preview = adding && !adding.equipped && adding.owned && adding.block === null ? adding : undefined;
  const rows = [...hand.map((r) => ({ r, ghost: false })), ...(preview ? [{ r: preview, ghost: true }] : [])].sort(
    (a, b) => (where.get(a.r.id)?.rank ?? 0) - (where.get(b.r.id)?.rank ?? 0),
  );
  const used = Math.max(0, v.used);
  const handW = 590;
  const gap = 20;
  const coll = { left: panel.left, top: panel.top, width: panel.width - handW - gap, height: panel.height };
  const handBox = { left: panel.left + panel.width - handW, top: panel.top, width: handW, height: panel.height };
  // The cells a hovered rune would take (a pact gives some back: those it frees stripe in the good colour).
  const cost = preview?.cost ?? 0;
  const cell = (i: number) => (i < used ? (cost < 0 && i >= used + cost ? 'on free' : 'on') : cost > 0 && i < used + cost ? 'pre' : '');
  // A name too long for its tile steps down one type size (Smuggler's Cache on a narrow tile).
  const grid = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    for (const el of grid.current?.querySelectorAll<HTMLElement>('.nm') ?? []) {
      el.classList.remove('fit');
      if (el.scrollWidth > el.clientWidth) el.classList.add('fit');
    }
  }, [coll.width, filter]);
  return (
    <>
      <section className="glass cp-coll cp-panel" style={box(coll)} aria-label="Collection">
        <div className="ph">
          <span className="t-l">Collection</span>
          <div className="seg" role="tablist" aria-label="Schools">
            <button type="button" role="tab" aria-selected={filter === 'all'} className={`cbtn ${filter === 'all' ? 'on' : ''}`} onClick={() => onFilter('all')}>
              <span>All</span>
              <Num v={`${v.owned} / ${v.total}`} />
            </button>
            {v.schools.map((s) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={filter === s.id}
                className={`cbtn ${filter === s.id ? 'on' : ''}`}
                onClick={() => onFilter(s.id)}
              >
                <span className="si" style={{ color: s.color }}>
                  <Icon name={s.icon} />
                </span>
                <span>{s.name}</span>
                <Num v={`${s.runes.filter((r) => r.owned).length} / ${s.runes.length}`} />
              </button>
            ))}
          </div>
          {coll.width >= 1180 && (
            <span className="cchip end">
              <span className="dim">Owned first</span>
            </span>
          )}
        </div>
        <div className="grid" ref={grid} onPointerLeave={() => onGhost(null)}>
          {order.map((r) => (
            <RuneTile key={r.id} r={r} hover={ghost === r.id} onHover={onGhost} onPress={() => toggleRune(r.id)} />
          ))}
        </div>
      </section>
      <section className="glass cp-hand cp-panel" style={box(handBox)} aria-label="Hand">
        <div className="ph">
          <span className="t-l">Hand</span>
          <span className="cchip">
            <Num v={hand.length} />
            <span className="dim">{hand.length === 1 ? 'rune' : 'runes'}</span>
          </span>
          <span className="end">
            <button type="button" className="cbtn sm" aria-disabled={hand.length === 0} onClick={() => hand.length > 0 && clearRunes()}>
              <Icon name="clear" />
              <span>Clear</span>
            </button>
            <CloseKey onClose={onClose} />
          </span>
        </div>
        <div className="cwell capb">
          <div className="big">
            <span className="t-xl num">{used}</span>
            <span className="t-l dim">
              / <Num v={v.capacity} />
            </span>
          </div>
          <div className="side">
            <div className="lbl">
              <span className="dim">capacity</span>
              <span className="free">
                <Num v={v.free} className="c-acc" />
                <span className="dim">free</span>
              </span>
            </div>
            <div className="cells" aria-hidden="true">
              {Array.from({ length: Math.max(v.capacity, used) }, (_, i) => (
                <span key={i} className={`c ${cell(i)}`} />
              ))}
            </div>
          </div>
        </div>
        <div className="hl">
          {rows.length === 0 && <div className="cwell hr empty dim">Click a rune to add it</div>}
          {rows.map(({ r, ghost: g }) => (
            <HandRow key={`${r.id}${g ? '-ghost' : ''}`} r={r} ghost={g} onRemove={() => toggleRune(r.id)} />
          ))}
        </div>
      </section>
    </>
  );
}

function RuneTile({ r, hover, onHover, onPress }: { r: RuneView; hover: boolean; onHover: (id: string | null) => void; onPress: () => void }) {
  const lock = !r.owned;
  const can = !r.equipped && r.owned && r.block === null;
  const cls = r.equipped ? 'hand' : lock ? 'unowned' : hover ? 'hover' : '';
  return (
    <button
      type="button"
      className={`rt ${cls} ${hover && !can && !r.equipped ? 'nope' : ''}`}
      style={{ '--sc': r.color } as CSSProperties}
      aria-pressed={r.equipped}
      aria-disabled={r.block !== null}
      aria-label={`${r.name}, costs ${r.cost}`}
      onPointerEnter={() => onHover(r.id)}
      onFocus={() => onHover(r.id)}
      onClick={() => {
        if (r.block === null) onPress();
      }}
    >
      <span className="glyph">
        <Icon name={lock ? 'lock' : r.icon} />
      </span>
      <span className="top">
        <span className="gem">
          <Cost cost={r.cost} />
        </span>
        <span className="nm">{r.name}</span>
      </span>
      {sentences(r.text).map((t) => (
        <span key={t} className="para c-good">
          {t}
        </span>
      ))}
      {sentences(r.drawback).map((t) => (
        <span key={t} className="para c-bad">
          {t}
        </span>
      ))}
      {lock && (
        <span className="unl">
          <Icon name="lock" />
          <span>{r.unlock.replace(/\.$/, '')}</span>
        </span>
      )}
      {r.equipped && (
        <span className="ih">
          <Icon name="check" />
          <span>In hand</span>
        </span>
      )}
      {hover && can && <span className="add">+ Add</span>}
      {hover && !can && !r.equipped && !lock && r.block && <span className="why c-bad">{r.block.replace(/\.$/, '')}</span>}
    </button>
  );
}

function HandRow({ r, ghost, onRemove }: { r: RuneView; ghost: boolean; onRemove: () => void }) {
  return (
    <div className={`hr ${ghost ? 'ghost' : 'cwell'}`} style={{ '--sc': r.color } as CSSProperties}>
      <span className="ct">
        <Cost cost={r.cost} />
      </span>
      <div className="hb">
        <div className="hn">
          <Icon name={r.icon} />
          <span className="t-m">{r.name}</span>
        </div>
        <div className="fx">
          {sentences(r.text).map((t) => (
            <span key={t} className="para c-good">
              {t}
            </span>
          ))}
          {sentences(r.drawback).map((t) => (
            <span key={t} className="para c-bad">
              {t}
            </span>
          ))}
        </div>
      </div>
      {!ghost && (
        <button type="button" className="xx" aria-label={`Take ${r.name} off`} aria-disabled={r.block !== null} onClick={() => r.block === null && onRemove()}>
          <Icon name="clear" />
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Progress

function RewardChip({ r }: { r: RewardView }) {
  if (r.kind === 'capacity')
    return (
      <span className="cchip rwc">
        <Icon name="crest" className="c-gold" />
        +1 capacity
      </span>
    );
  if (r.kind === 'title')
    return (
      <span className="cchip rwc">
        <Icon name="flag" className="c-pale" />
        {r.text}
      </span>
    );
  if (r.kind === 'hero')
    return (
      <span className="cchip rwc">
        {r.heroId && <Head heroId={r.heroId} size={24} />}
        {r.text}
      </span>
    );
  return (
    <span className="cchip rwc">
      <span style={{ color: r.color }}>
        <Icon name={r.icon ?? 'rune'} />
      </span>
      {r.text}
    </span>
  );
}

/** XP from now to the start of `level`. */
const xpTo = (account: AccountView, level: number) =>
  account.track.filter((s) => s.level > account.level && s.level <= level).reduce((sum, s) => sum + s.xp, 0) - account.xp;

/** Levels at or under this are folded into one line, so the track opens near the account's level. */
const foldBelow = (level: number) => level - 6;

/**
 * Progress: the level, title and XP; the next capacity, title and hero; every level's rewards (the early ones folded)
 * and each Adventure's first clear. The pointer on a first clear names its rewards and a thread runs to its stop.
 */
export function ProgressPanel({ account, panel, lead, onLead, onClose }: { account: AccountView; panel: Rect; lead: number | null; onLead: (tier: number | null) => void; onClose: () => void }) {
  const list = useRef<HTMLDivElement>(null);
  const fold = foldBelow(account.level);
  const early = account.track.filter((s) => s.level <= fold);
  const rows = account.track.filter((s) => s.level > fold);
  const count = (k: RewardView['kind']) => early.flatMap((s) => s.rewards).filter((r) => r.kind === k).length;
  // Open on the account's level.
  useLayoutEffect(() => {
    const el = list.current;
    const now = el?.querySelector<HTMLElement>('.lr.now');
    if (el && now && now.offsetTop + now.offsetHeight > el.clientHeight) el.scrollTop = now.offsetTop - el.clientHeight / 2;
  }, []);
  const capNext = account.runes.nextCapacity;
  const heroStep = account.track.find((s) => s.level > account.level && s.rewards.some((r) => r.kind === 'hero'));
  const heroReward = heroStep?.rewards.find((r) => r.kind === 'hero');
  const clearStep = account.clears.find((c) => !c.done && c.rewards.some((r) => r.kind === 'hero'));
  const clearReward = clearStep?.rewards.find((r) => r.kind === 'hero');
  const heroes = account.heroes.filter((h) => h.unlocked).length;
  const share = Math.min(1, account.xp / Math.max(1, account.xpNeeded));
  const doneClears = account.clears.filter((c) => c.done).length;
  return (
    <section className="glass cp-prog cp-panel" style={box(panel)} aria-label="Progress">
      <div className="ph">
        <div className="cwell lv">
          <span className="t-xl num c-xp">{account.level}</span>
        </div>
        <div className="grow col">
          <div className="line">
            <span className="t-xl">{account.title}</span>
            <span className="dim">
              Level <Num v={account.level} className="c-ink b" />
            </span>
            <CloseKey onClose={onClose} />
          </div>
          <div className="cbar">
            <div className="cfill" style={{ '--c': 'var(--xp)', width: `${share * 100}%` } as CSSProperties} />
          </div>
          <div className="line dim">
            <span>
              <Num v={whole.format(account.xp)} className="c-ink bb" /> / <Num v={whole.format(account.xpNeeded)} /> XP to level{' '}
              <Num v={account.level + 1} className="c-ink b" />
            </span>
            <span className="end">
              <Num v={whole.format(Math.max(0, account.xpNeeded - account.xp))} className="c-ink b" /> to go, total <Num v={whole.format(account.totalXp)} className="c-ink b" /> XP
            </span>
          </div>
        </div>
      </div>
      <div className="nx">
        <div className="cwell">
          <Icon name="crest" className="lg c-gold" />
          <div className="col">
            <span className="dim">Next capacity</span>
            {capNext ? (
              <>
                <span className="t-m">
                  Level <Num v={capNext} />
                </span>
                <span className="dim">
                  <Num v={whole.format(Math.max(0, xpTo(account, capNext)))} /> XP, <Num v={account.runes.capacity} /> to <Num v={account.runes.capacity + 1} />
                </span>
              </>
            ) : (
              <>
                <span className="t-m">Prestige</span>
                <span className="dim">
                  <Num v={2} /> a star
                </span>
              </>
            )}
          </div>
        </div>
        <div className="cwell">
          <Icon name="flag" className="lg c-pale" />
          <div className="col">
            <span className="dim">{account.nextTitle ? 'Next title' : 'Title'}</span>
            <span className="t-m ell">{account.nextTitle?.name ?? account.title}</span>
            <span className="dim">
              {account.nextTitle ? (
                <>
                  Level <Num v={account.nextTitle.level} />, <Num v={whole.format(Math.max(0, xpTo(account, account.nextTitle.level)))} /> XP
                </>
              ) : (
                'The last one'
              )}
            </span>
          </div>
        </div>
        <div className="cwell">
          {heroReward?.heroId ? (
            <Head heroId={heroReward.heroId} size={34} />
          ) : clearReward?.heroId ? (
            <Head heroId={clearReward.heroId} size={34} />
          ) : (
            <Icon name="check" className="lg c-good" />
          )}
          <div className="col">
            <span className="dim">{heroReward || clearReward ? 'Next hero' : 'Heroes'}</span>
            <span className="t-m ell">{heroReward?.text ?? clearReward?.text ?? 'All unlocked'}</span>
            <span className="dim">
              {heroReward && heroStep ? (
                <>
                  Level <Num v={heroStep.level} />
                </>
              ) : clearReward && clearStep ? (
                <>
                  Clear Adventure <Num v={clearStep.tier} />
                </>
              ) : (
                <>
                  <Num v={heroes} /> of <Num v={account.heroes.length} />
                </>
              )}
            </span>
          </div>
        </div>
      </div>
      <div className="cols">
        <div className="colm">
          <div className="ch">
            <span className="t-l">Levels</span>
          </div>
          <div className="lvls" ref={list}>
            {early.length > 0 && (
              <div className="cwell fold">
                <Icon name="check" className="c-clr" />
                <span>
                  Levels <Num v={1} className="c-ink b" /> to <Num v={fold} className="c-ink b" />
                </span>
                <span className="end">
                  {foldText([
                    [count('capacity'), 'capacity', 'capacity'],
                    [count('rune'), 'rune', 'runes'],
                    [count('hero'), 'hero', 'heroes'],
                    [count('title'), 'title', 'titles'],
                  ])}
                </span>
              </div>
            )}
            {rows.map((s) => {
              const st = s.state === 'done' ? 'done' : s.state === 'now' ? 'now' : 'later';
              return (
                <div key={s.level} className={`cwell lr ${st}`}>
                  <span className={`d num ${st === 'now' ? 'cfill' : 'cwell'}`} style={st === 'now' ? ({ '--c': 'var(--xp)' } as CSSProperties) : undefined}>
                    {s.level}
                  </span>
                  <span className="lx">{st === 'done' ? <Icon name="check" className="c-clr" /> : st === 'now' ? null : <Num v={whole.format(s.xp)} />}</span>
                  <span className="rw">{s.rewards.length > 0 ? s.rewards.map((r, i) => <RewardChip key={i} r={r} />) : <span className="dim3">XP only</span>}</span>
                </div>
              );
            })}
          </div>
        </div>
        <div className="colm">
          <div className="ch">
            <span className="t-l">First clears</span>
            <span className="dim end">
              <Num v={doneClears} className="c-ink b" /> / <Num v={account.clears.length} />
            </span>
          </div>
          <div className="fcs" onPointerLeave={() => onLead(null)}>
            {account.clears.map((c) => (
              <ClearRow key={c.tier} c={c} open={account.tiers.includes(c.tier)} on={lead === c.tier} onHover={onLead} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

const foldText = (parts: [number, string, string][]): ReactNode => {
  const shown = parts.filter(([n]) => n > 0);
  return shown.map(([n, one, many], i) => (
    <span key={one}>
      <Num v={n} className="c-ink b" /> {n === 1 ? one : many}
      {i < shown.length - 1 ? ', ' : ''}
    </span>
  ));
};

function ClearRow({ c, open, on, onHover }: { c: ClearStepView; open: boolean; on: boolean; onHover: (tier: number | null) => void }) {
  const st = c.done ? 'done' : open ? 'open' : 'locked';
  const hero = c.rewards.find((r) => r.kind === 'hero');
  const runes = c.rewards.filter((r) => r.kind === 'rune');
  const pres = c.rewards.find((r) => r.kind === 'prestige');
  const icons = runes.map((r, i) => (
    <span key={i} style={{ color: r.color }}>
      <Icon name={r.icon ?? 'rune'} />
    </span>
  ));
  return (
    <div className={`cwell fc ${st} ${on ? 'hov' : ''}`} onPointerEnter={() => onHover(c.tier)} data-tier={c.tier}>
      <span className="nd cwell num">{c.tier}</span>
      <span className="gv">
        {hero?.heroId ? (
          <>
            <Head heroId={hero.heroId} size={30} />
            <span className="b">{hero.text}</span>
            {icons}
          </>
        ) : (
          <>
            {icons}
            {runes.length > 0 && (
              <span className="dim">
                <Num v={runes.length} className="c-ink b" /> {runes.length === 1 ? 'rune' : 'runes'}
              </span>
            )}
            {pres && (
              <>
                <Icon name="star" className="c-gold" />
                <span className="b c-gold">Prestige</span>
              </>
            )}
          </>
        )}
      </span>
      <span className="end">{st === 'done' ? <Icon name="check" /> : st === 'open' ? <span className="b c-acc">Next</span> : <Icon name="lock" className="dim3" />}</span>
    </div>
  );
}

/** The pointer on a first clear: what it gives, each rune with its bonus. */
export function ClearTip({ c, account, at }: { c: ClearStepView; account: AccountView; at: { left: number; top: number; pointer: number } }) {
  const runes = new Map(account.runes.schools.flatMap((s) => s.runes).map((r) => [r.id, r]));
  return (
    <div className="ctip cp-ctip" style={{ left: `${at.left}px`, top: `${at.top}px` }}>
      <div className="th">
        <span className="t-m">
          First clear of Adventure <Num v={c.tier} />
        </span>
      </div>
      <div className="sec">
        {c.rewards.map((r, i) => (
          <div key={i} className="ln">
            {r.kind === 'hero' && r.heroId ? (
              <Head heroId={r.heroId} size={24} />
            ) : r.kind === 'prestige' ? (
              <Icon name="star" className="c-gold" />
            ) : (
              <span style={{ color: r.color }}>
                <Icon name={r.icon ?? 'rune'} />
              </span>
            )}
            <span className="b">{r.text}</span>
            <span className="v c-good">
              {r.kind === 'hero' ? 'Joins the Tavern' : r.kind === 'prestige' ? 'Prestige opens' : sentences(runes.get(r.runeId ?? '')?.text ?? '')[0]}
            </span>
          </div>
        ))}
      </div>
      {at.pointer >= 0 && <span className="pointer" style={{ top: `${at.pointer}px` }} />}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Prestige

const ARM_MS = 3000;

/**
 * Prestige: the stars and what prestige needs; each star's capacity and runes (the next one is what this prestige
 * gives); what it resets and keeps; the button, which asks for a second press. While it is armed the map shows the
 * road after the reset.
 */
export function PrestigePanel({ account, panel, armed, onArm, onClose }: { account: AccountView; panel: Rect; armed: boolean; onArm: (armed: boolean) => void; onClose: () => void }) {
  const { prestige } = useActions();
  const p = account.prestige;
  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => onArm(false), ARM_MS);
    return () => window.clearTimeout(timer);
  }, [armed, onArm]);
  const runes = new Map(account.runes.schools.flatMap((s) => s.runes).map((r) => [r.id, r]));
  const full = p.stars >= p.maxStars;
  const met = account.highestCleared >= p.needCleared;
  const open = account.tiers[account.tiers.length - 1] ?? 1;
  const heroes = account.heroes.filter((h) => h.unlocked).length;
  return (
    <section className={`glass cp-pres cp-panel ${panel.width < 1800 ? 'narrow' : ''}`} style={box(panel)} aria-label="Prestige">
      <div className="pl">
        <span className="t-xl">Prestige</span>
        <div className="sockets" aria-label={`${p.stars} of ${p.maxStars} stars`}>
          {Array.from({ length: p.maxStars }, (_, i) => (
            <span key={i} className={`cwell sock ${i < p.stars ? 'on' : i === p.stars ? 'nx' : ''}`}>
              <Icon name="star" />
            </span>
          ))}
        </div>
        <div className="count">
          <span className="t-xl num">{p.stars}</span>
          <span className="t-l dim">
            / <Num v={p.maxStars} />
          </span>
          <span className="dim">stars</span>
        </div>
        <div className="cwell need">
          <span className="dim">Needs</span>
          <span className="t-m">
            Clear Adventure <Num v={p.needCleared} />
          </span>
          {met ? (
            <span className="ok c-good b">
              <Icon name="check" />
              Adventure <Num v={account.highestCleared} /> cleared
            </span>
          ) : (
            <span className="ok c-bad b">
              <Icon name="lock" />
              {account.highestCleared > 0 ? (
                <>
                  Adventure <Num v={account.highestCleared} /> cleared
                </>
              ) : (
                'None cleared'
              )}
            </span>
          )}
        </div>
      </div>
      <div className="trk">
        <div className="trk-h">
          <span className="t-l">Each star</span>
          <span className="dim end">
            Rune capacity <Num v="+2" className="c-ink b" /> a star
          </span>
        </div>
        {p.track.map((s) => {
          const st = s.star <= p.stars ? 'done' : s.star === p.stars + 1 ? 'next' : 'later';
          return (
            <div key={s.star} className={`cwell sc ${st}`}>
              <div className="top">
                <span className={`cwell sock ${st === 'done' ? 'on' : st === 'next' ? 'nx' : ''}`}>
                  <Icon name="star" />
                </span>
                <span className="t-l">
                  Star <Num v={s.star} />
                </span>
              </div>
              <span className="dim">
                Capacity <Num v={s.capacity} className="c-ink b" />
              </span>
              {s.runes.map((id) => {
                const r = runes.get(id);
                if (!r) return null;
                return (
                  <div key={id} className="rn">
                    <span className="rni">
                      <span style={{ color: r.color }}>
                        <Icon name={r.icon} />
                      </span>
                      <span className="b">{r.name}</span>
                    </span>
                    <span className="para c-good">{sentences(r.text)[0]}</span>
                  </div>
                );
              })}
              <span className="st">
                {st === 'done' ? (
                  <>
                    <Icon name="check" />
                    <span className="b">Earned</span>
                  </>
                ) : st === 'next' ? (
                  <span className="b c-gold">This prestige</span>
                ) : (
                  <>
                    <Icon name="lock" className="dim3" />
                    <span className="dim">Prestige again</span>
                  </>
                )}
              </span>
            </div>
          );
        })}
      </div>
      <div className="pr">
        <div className="hd2">
          <span className="t-l">This prestige</span>
          <button type="button" className="cbtn sm esc end" onClick={() => (armed ? onArm(false) : onClose())}>
            <Key>Esc</Key>
            <span className="dim">{armed ? 'Cancel' : 'Close'}</span>
          </button>
        </div>
        <div className="cwell rsk">
          <span className="t-m c-warn">Reset</span>
          <div className="ln">
            <Icon name="reroll" className="c-warn" />
            Cleared Adventures
            <span className="v">
              <Num v={account.highestCleared} /> <span className="dim">to</span> <Num v={0} />
            </span>
          </div>
          <div className="ln">
            <Icon name="portal" className="c-warn" />
            Open Adventure
            <span className="v">
              <Num v={open} /> <span className="dim">to</span> <Num v={1} />
            </span>
          </div>
        </div>
        <div className="cwell rsk">
          <span className="t-m c-good">Keep</span>
          <div className="g2">
            <div className="ln">
              Level and XP
              <Num v={account.level} className="v" />
            </div>
            <div className="ln">
              Heroes
              <Num v={heroes} className="v" />
            </div>
            <div className="ln">
              Runes
              <Num v={account.runes.owned} className="v" />
            </div>
            <div className="ln">
              Records and history
              <Num v={account.stats.runs} className="v" />
            </div>
          </div>
        </div>
        <button
          type="button"
          className={`cbtn go-p ${armed ? 'armed' : ''}`}
          aria-disabled={p.blocker !== null}
          title={p.blocker ?? undefined}
          onClick={() => {
            if (p.blocker) return;
            if (!armed) return onArm(true);
            onArm(false);
            prestige();
          }}
        >
          <span className="ck">Enter</span>
          {full ? 'Every star taken' : armed ? 'Press again to prestige' : p.blocker ? `Clear Adventure ${p.needCleared} first` : 'Prestige'}
        </button>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Records

/**
 * Records: the lifetime numbers, a record per hero and the recent runs. Each Adventure's record floats on the map
 * beside its pillar (`RecordTags`); the pointer on a run rings its stop.
 */
export function RecordsPanel({ account, panel, lead, onLead, onSettings, onClose }: {
  account: AccountView;
  panel: Rect;
  lead: number | null;
  onLead: (tier: number | null) => void;
  onSettings: () => void;
  onClose: () => void;
}) {
  const s = account.stats;
  const [row, setRow] = useState<number | null>(null);
  const rate = s.runs > 0 ? Math.round((100 * s.wins) / s.runs) : 0;
  const tiles: [string, string, string, ReactNode][] = [
    ['flag', 'Runs', whole.format(s.runs), <>{sub(`${whole.format(s.wins)} won, ${rate}%`)}</>],
    ['portal', 'Waves', whole.format(s.waves), <>{sub(`Best ${s.bestWave}`)}</>],
    ['skull', 'Kills', whole.format(s.kills), <>{sub(`Best run ${whole.format(s.bestKills)}`)}</>],
    ['sword', 'Damage', compact.format(s.damage), null],
    ['coins', 'Gold earned', compact.format(s.goldEarned), null],
    ['heart', 'Leaks', whole.format(s.leaks), null],
    ['xp', 'Levels trained', whole.format(s.levelsTrained), null],
    ['chest', 'Items', whole.format(s.itemsDropped), <>{sub(`${whole.format(s.itemsMerged)} merged`)}</>],
    ['scroll', 'Contracts', whole.format(s.contractsWon), <>{sub(`${whole.format(s.contractsFailed)} failed`)}</>],
    ['bolt', 'Time played', played(s.seconds), null],
  ];
  const heroes = [...account.heroes].sort((a, b) => Number(b.unlocked) - Number(a.unlocked) || b.runs - a.runs);
  const recent = account.history.slice(0, 5);
  return (
    <section className="glass cp-recd cp-panel" style={box(panel)} aria-label="Records">
      <div className="rh">
        <span className="t-xl">Records</span>
        <span className="cchip">
          <Icon name="check" className="c-clr" />
          Highest cleared
          <Num v={account.highestCleared} className="bb" />
        </span>
        {account.prestige.stars > 0 && (
          <span className="cchip">
            <Icon name="star" className="c-gold" />
            <Num v={account.prestige.stars} className="bb" />
            <span className="dim">prestige</span>
          </span>
        )}
        <button type="button" className="cbtn gear end" aria-label="Settings" onClick={onSettings}>
          <Icon name="gear" />
          <Key>F10</Key>
        </button>
        <CloseKey onClose={onClose} />
      </div>
      <div className="life">
        {tiles.map(([icon, label, value, subline]) => (
          <div key={label} className="cwell lf">
            <span className="lb">
              <Icon name={icon} />
              {label}
            </span>
            <span className="t-l num">{value}</span>
            <span className="dim">{subline ?? ' '}</span>
          </div>
        ))}
      </div>
      <div className="sect heroes">
        <div className="sh2">
          <span className="t-l">Heroes</span>
          <span className="dim end">By runs</span>
        </div>
        <div className="tbl">
          <div className="tr hd">
            <span />
            <span>Hero</span>
            <span>Attack</span>
            <span className="r">Runs</span>
            <span className="r">Wins</span>
            <span className="r">Kills</span>
            <span className="r">Damage</span>
            <span className="r">MVP</span>
          </div>
          {heroes.map((h) => (
            <div key={h.heroId} className={`cwell tr ${h.unlocked ? '' : 'locked'}`}>
              <Head heroId={h.heroId} />
              <span className="b ell">{h.name}</span>
              <span className={`at atk-${h.attackType}`}>{h.attackName}</span>
              {h.unlocked ? (
                <>
                  <Num v={h.runs} className="r" />
                  <Num v={h.wins} className="r" />
                  <Num v={whole.format(h.kills)} className="r" />
                  <Num v={compact.format(h.damage)} className="r" />
                  <Num v={h.mvps} className="r bb" />
                </>
              ) : (
                <span className="rule dim3">
                  <Icon name="lock" />
                  {h.rule}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="sect runs">
        <div className="sh2">
          <span className="t-l">Recent runs</span>
          <span className="dim end">
            <Num v={recent.length} className="c-ink b" /> of <Num v={account.stats.runs} className="c-ink b" />
          </span>
        </div>
        <div className="tbl" onPointerLeave={() => onLead(null)}>
          <div className="tr hd">
            <span />
            <span>Result</span>
            <span className="r">Kills</span>
            <span className="r">Gold</span>
            <span className="r">Time</span>
            <span className="r">Top heroes</span>
          </div>
          {recent.length === 0 && <div className="cwell tr none dim">No runs yet</div>}
          {recent.map((r, i) => (
            <div
              key={`${r.at}-${i}`}
              className={`cwell tr ${lead === r.tier && row === i ? 'hov' : ''}`}
              onPointerEnter={() => {
                setRow(i);
                onLead(r.tier);
              }}
            >
              <span className="nd cwell num">{r.tier}</span>
              <span className={`${r.won ? 'c-good' : 'c-bad'} b ell`}>{r.reason.replace(/\.$/, '') || (r.won ? 'Victory' : 'Defeat')}</span>
              <Num v={whole.format(r.kills)} className="r" />
              <Num v={whole.format(r.gold)} className="r" />
              <Num v={clock(r.seconds)} className="r" />
              <span className="heads">
                {[...r.heroes]
                  .sort((a, b) => b.damage - a.damage)
                  .slice(0, 3)
                  .map((h, j) => (
                    <Head key={`${h.heroId}-${j}`} heroId={h.heroId} />
                  ))}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/** "15 won, 47%": the numbers in the bright ink. */
const sub = (t: string): ReactNode =>
  t.split(/(\d[\d,]*%?)/).map((part, i) =>
    /^\d/.test(part) ? (
      <span key={i} className="num c-ink">
        {part}
      </span>
    ) : (
      part
    ),
  );

/**
 * Each Adventure's record as a floating tag on the Records map, tied to its pillar by a thread: wins of runs and the
 * fastest win, or the best wave while it has no win, or No runs. Measured once laid out, then placed by `tagRect`.
 */
export function RecordTags({ ladder, stops, full, w, h }: { ladder: TierStepView[]; stops: Pillar[]; full: boolean; w: number; h: number }) {
  const tags = useRef<(HTMLDivElement | null)[]>([]);
  const [threads, setThreads] = useState<{ d: string; color: string; end: { x: number; y: number } }[]>([]);
  const key = stops.map((p) => `${p.x.toFixed(0)},${p.top.toFixed(0)}`).join(' ') + (full ? 'f' : '');
  useLayoutEffect(() => {
    const out: { d: string; color: string; end: { x: number; y: number } }[] = [];
    const size = (i: number) => ({ width: tags.current[i]?.offsetWidth ?? 0, height: tags.current[i]?.offsetHeight ?? 0 });
    const lifts = spreadTags(stops.map((p, i) => tagRect(p, size(i)).rect));
    stops.forEach((p, i) => {
      const el = tags.current[i];
      if (!el) return;
      const t = tagRect(p, size(i), lifts[i]);
      el.style.left = `${Math.round(t.rect.left)}px`;
      el.style.top = `${Math.round(t.rect.top)}px`;
      const runs = ladder[i]?.runs ?? 0;
      const color = p.state === 'open' ? '#cbbcff' : runs === 0 ? '#6a7090' : '#6fe8d4';
      out.push({ d: `M${t.from.x.toFixed(1)} ${t.from.y.toFixed(1)} L${t.end.x.toFixed(1)} ${t.end.y.toFixed(1)}`, color, end: t.end });
    });
    setThreads(out);
    // eslint-disable-next-line
  }, [key]);
  return (
    <>
      <svg className="cp-thread cp-over" viewBox={`0 0 ${w} ${h}`} style={{ width: `${w}px`, height: `${h}px` }} aria-hidden="true">
        {threads.map((t, i) => (
          <g key={i}>
            <path d={t.d} stroke={t.color} strokeWidth="1.2" fill="none" opacity="0.85" />
            <circle cx={t.end.x} cy={t.end.y} r="2.5" fill={t.color} />
          </g>
        ))}
      </svg>
      {ladder.map((t, i) => {
        const st = stops[i]?.state;
        const cls = t.runs === 0 ? 'none' : st === 'open' ? 'open' : '';
        return (
          <div
            key={t.tier}
            ref={(el) => {
              tags.current[i] = el;
            }}
            className={`cwell cp-tag cp-over ${cls}`}
          >
            {t.runs === 0 ? (
              <span className="dim3 b">No runs</span>
            ) : (
              <>
                <span className="l1">
                  <Icon name="flag" className={t.wins ? 'c-good' : 'dim'} />
                  <Num v={t.wins} className="t-m" />
                  <span className="dim">
                    / <Num v={t.runs} /> won
                  </span>
                </span>
                {full &&
                  (t.wins > 0 ? (
                    <span className="l1">
                      <Icon name="hourglass" className="c-clr" />
                      <Num v={clock(t.fastestWin)} className="bb" />
                      <span className="dim">fastest</span>
                    </span>
                  ) : (
                    <span className="l1 dim">
                      Best <Num v={t.bestWave} className="c-ink bb" /> / <Num v={WAVES} />
                    </span>
                  ))}
              </>
            )}
          </div>
        );
      })}
    </>
  );
}
