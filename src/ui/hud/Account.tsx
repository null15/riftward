import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { LOADOUT } from '@/data/loadout';
import { useActions } from '@/ui/context';
import type {
  AccountHeroView,
  AccountView,
  LevelStepView,
  LoadoutBranchView,
  LoadoutNodeView,
  RewardView,
  RunView,
  TierStepView,
  TipLine,
} from '@/ui/store';
import { Icon, Portrait, figureUrl, tipProps } from './kit';

/**
 * The account sheets on the ink title (ask A29): Progression (levels, Adventures, talents, prestige) and Profile
 * (lifetime numbers, heroes, recent runs). Each is one wide framed sheet with tabs; Left and Right switch tabs
 * (the title's key handler), Escape closes. Depth comes from numbers and tracks, not paragraphs (ask A28).
 */

const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const when = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
/** How long a pressed Prestige waits for the second press, in milliseconds. */
const ARM_MS = 3000;

/** The tabs of each sheet, in order. The title steps through them with Left and Right. */
export const SHEET_TABS = {
  progression: ['Levels', 'Adventures', 'Talents', 'Prestige'],
  profile: ['Overview', 'Heroes', 'History'],
} as const;
export type SheetName = keyof typeof SHEET_TABS;

/** Minutes and seconds of a run, `14:05`. */
const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
/** Time played, `3 h 12 m` or `41 m`. */
const played = (s: number): string => (s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} m` : `${Math.floor(s / 60)} m`);

/** A bar of equal segments, `value` of `max` lit, in the colour of `--sc` (the relic cards' stat bars). */
export function Segs({ value, max, color, n: count }: { value: number; max: number; color?: string; n?: number }) {
  const n = count ?? Math.max(1, Math.min(max, 24));
  const lit = Math.round((Math.min(value, max) / Math.max(1, max)) * n);
  return (
    <span className="segs" style={color ? ({ '--sc': color } as CSSProperties) : undefined} aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <i key={i} className={i < lit ? 'on' : ''} />
      ))}
    </span>
  );
}

/** Prestige stars, filled for each one the account holds. */
export function Stars({ count, max }: { count: number; max?: number }) {
  return (
    <span className="pstars" aria-label={`${count} prestige ${count === 1 ? 'star' : 'stars'}`}>
      {Array.from({ length: max ?? count }, (_, i) => (
        <Icon key={i} name="star" className={i < count ? 'on' : ''} />
      ))}
    </span>
  );
}

/** The framed sheet with its tab strip. The chosen tab takes focus, so Enter never presses something behind it. */
function Sheet({ name, tab, onTab, onClose, extra, children }: {
  name: SheetName;
  tab: number;
  onTab: (tab: number) => void;
  onClose: () => void;
  extra?: ReactNode;
  children: ReactNode;
}) {
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => {
    tabs.current[tab]?.focus({ preventScroll: true });
  }, [tab]);
  const label = name === 'progression' ? 'Progression' : 'Profile';
  return (
    <section className={`plate sheet acc ${name}`} aria-label={label}>
      <div className="hd">
        <span className="cap">{label}</span>
        <div className="tabs" role="tablist" aria-label={label}>
          {SHEET_TABS[name].map((t, i) => (
            <button
              key={t}
              ref={(el) => {
                tabs.current[i] = el;
              }}
              type="button"
              role="tab"
              aria-selected={i === tab}
              tabIndex={i === tab ? 0 : -1}
              className={`tab ${i === tab ? 'on' : ''}`}
              onClick={() => onTab(i)}
            >
              <span className="no">{ROMAN[i]}</span>
              {t}
            </button>
          ))}
        </div>
        {extra}
        <span className="keys" aria-hidden="true">
          <b className="kc">←</b>
          <b className="kc">→</b>
          <b className="kc wide">Esc</b>
        </span>
        <button type="button" className="x" aria-label="Close" onClick={onClose} />
      </div>
      <div className="body" role="tabpanel" aria-label={SHEET_TABS[name][tab]}>
        {children}
      </div>
    </section>
  );
}

/** One reward as a chip: a talent point, a hero (her portrait), a title, the next Adventure or prestige. */
function Reward({ r }: { r: RewardView }) {
  return (
    <span className={`rw ${r.kind}`}>
      {r.kind === 'hero' && r.heroId ? <Portrait heroId={r.heroId} className="rp" /> : <Icon name={REWARD_ICON[r.kind]} />}
      <span className="ell">{r.text}</span>
    </span>
  );
}
const REWARD_ICON: Record<RewardView['kind'], string> = { points: 'crest', hero: 'crest', title: 'flag', tier: 'portal', prestige: 'star' };

/** A label over a number, the sheets' small fact. */
function Fact({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: string }) {
  return (
    <div className={`fact ${tone ?? ''}`}>
      <span className="fl">{label}</span>
      <span className="fv num">{value}</span>
      {sub !== undefined && <span className="fs">{sub}</span>}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Progression

export function ProgressionSheet({ account, tab, onTab, onClose }: { account: AccountView; tab: number; onTab: (tab: number) => void; onClose: () => void }) {
  const free = account.loadout.free;
  return (
    <Sheet
      name="progression"
      tab={tab}
      onTab={onTab}
      onClose={onClose}
      extra={
        free > 0 ? (
          <span className="hfree num" {...tipProps({ title: 'Talent points', lines: [`${free} to spend in Talents.`] })}>
            {free} free
          </span>
        ) : null
      }
    >
      {tab === 0 && <LevelsPane account={account} />}
      {tab === 1 && <LadderPane account={account} />}
      {tab === 2 && <TalentsPane account={account} />}
      {tab === 3 && <PrestigePane account={account} />}
    </Sheet>
  );
}

/** The account's level and title, a track of every level and what it gives, and what comes next. */
function LevelsPane({ account }: { account: AccountView }) {
  const track = useRef<HTMLDivElement>(null);
  // Open on the account's level, not on level 1.
  useLayoutEffect(() => {
    const el = track.current;
    const now = el?.querySelector<HTMLElement>('.lc.now');
    if (el && now) el.scrollLeft = now.offsetLeft - el.clientWidth / 2 + now.offsetWidth / 2;
  }, []);
  const ahead = (level: number) =>
    account.track.filter((s) => s.level > account.level && s.level <= level).reduce((sum, s) => sum + s.xp, 0) - account.xp;
  const nextTitle = account.nextTitle;
  const heroStep = account.track.find((s) => s.level > account.level && s.rewards.some((r) => r.kind === 'hero'));
  const heroReward = heroStep?.rewards.find((r) => r.kind === 'hero');
  const clearStep = account.ladder.find((t) => t.state !== 'cleared' && t.rewards.some((r) => r.kind === 'hero'));
  const clearReward = clearStep?.rewards.find((r) => r.kind === 'hero');
  return (
    <div className="pane levels">
      <div className="band">
        <div className="emblem">
          <span className="num">{account.level}</span>
        </div>
        <div className="grow">
          <span className="ttl">{account.title}</span>
          <Segs value={account.xp} max={Math.max(1, account.xpNeeded)} n={30} />
          <span className="sub num">
            <b>{whole.format(account.xp)}</b> / {whole.format(account.xpNeeded)} XP to level {account.level + 1}
          </span>
        </div>
        <Fact label="Total XP" value={whole.format(account.totalXp)} />
        <Fact label="Talent points" value={account.loadout.total} sub={`${account.loadout.free} free`} />
        <Fact label="Prestige" value={<Stars count={account.prestige.stars} max={account.prestige.maxStars} />} />
      </div>
      <div className="track-well">
        <div
          className="track"
          ref={track}
          onWheel={(e) => {
            if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) e.currentTarget.scrollLeft += e.deltaY;
          }}
        >
          {account.track.map((s) => (
            <LevelCard key={s.level} step={s} />
          ))}
        </div>
      </div>
      <div className="nexts">
        <div className="next">
          <Icon name="crest" />
          <Fact label="Next talent point" value={`Level ${account.loadout.nextPoint.level}`} sub={`${whole.format(account.loadout.nextPoint.xp)} XP`} />
        </div>
        <div className="next">
          <Icon name="flag" />
          {nextTitle ? (
            <Fact label="Next title" value={nextTitle.name} sub={`Level ${nextTitle.level} · ${whole.format(ahead(nextTitle.level))} XP`} />
          ) : (
            <Fact label="Title" value={account.title} sub="The last one" />
          )}
        </div>
        <div className="next">
          {heroReward?.heroId ? (
            <>
              <Portrait heroId={heroReward.heroId} className="np" />
              <Fact label="Next hero" value={heroReward.text} sub={`Level ${heroStep!.level} · ${whole.format(ahead(heroStep!.level))} XP`} />
            </>
          ) : clearReward?.heroId ? (
            <>
              <Portrait heroId={clearReward.heroId} className="np" />
              <Fact label="Next hero" value={clearReward.text} sub={`Clear Adventure ${clearStep!.tier}`} />
            </>
          ) : (
            <>
              <Icon name="check" />
              <Fact label="Heroes" value="All unlocked" />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function LevelCard({ step }: { step: LevelStepView }) {
  const reached = step.state === 'done' || step.state === 'now';
  return (
    <div className={`lc ${step.state}`}>
      <span className="lno num">{step.level}</span>
      <span className="lxp sub small num">{reached ? <Icon name="check" /> : `${whole.format(step.xp)} XP`}</span>
      <div className="lrw">
        {step.rewards.map((r, i) => (
          <Reward key={i} r={r} />
        ))}
      </div>
      {step.state === 'now' && <span className="you">You</span>}
    </div>
  );
}

/** Every Adventure: open or not, how hard, what clearing it gives and the account's record on it. */
function LadderPane({ account }: { account: AccountView }) {
  return (
    <div className="pane ladder">
      {account.ladder.map((t) => (
        <AdventureCard key={t.tier} t={t} of={account.ladder.length} />
      ))}
    </div>
  );
}

/** Threat is the tier itself: enemy HP alone is not monotonic, since affixes carry the middle tiers. */
function AdventureCard({ t, of }: { t: TierStepView; of: number }) {
  return (
    <div className={`adv ${t.state}`}>
      <div className="ah">
        <span className="ano num">{ROMAN[t.tier - 1] ?? t.tier}</span>
        <span className="ast">
          {t.state === 'cleared' ? (
            <>
              <Icon name="check" /> Cleared
            </>
          ) : t.state === 'open' ? (
            'Open'
          ) : (
            <>
              <Icon name="lock" /> Locked
            </>
          )}
        </span>
      </div>
      <div className="afacts">
        <span>Threat</span>
        <Segs value={t.tier} max={of} n={of} color="var(--rift)" />
        <span>Affixes</span>
        <b className="num">{t.affixes}</b>
      </div>
      <div className="arw">
        {t.rewards.map((r, i) => (
          <Reward key={i} r={r} />
        ))}
      </div>
      <div className="arec">
        {t.runs > 0 ? (
          <>
            <span>Wins</span>
            <b className="num">
              {t.wins}/{t.runs}
            </b>
            <span>Best wave</span>
            <b className="num">{t.bestWave}</b>
            <span>Fastest</span>
            <b className="num">{t.fastestWin > 0 ? clock(t.fastestWin) : '–'}</b>
          </>
        ) : (
          <span className="none">No runs</span>
        )}
      </div>
    </div>
  );
}

/** Node size and gaps of the loadout tree, in HUD pixels; the edges are drawn from the same numbers. */
const NODE = 52;
const COL_GAP = 30;
const ROW_GAP = 30;
const nodeX = (col: number) => col * (NODE + COL_GAP);
const nodeY = (row: number) => (row - 1) * (NODE + ROW_GAP);

/**
 * The account talent tree (ask A16): three branches side by side, four rows each, the last a choice of two.
 * Click adds a rank, right-click takes one back. Changes are saved at once and apply from the next run.
 */
function TalentsPane({ account }: { account: AccountView }) {
  const { loadout, resetLoadout } = useActions();
  const view = account.loadout;
  return (
    <div className="pane talents">
      <div className="trees">
        {view.branches.map((branch, i) => (
          <Branch key={branch.id} index={i + 1} branch={branch} onRank={loadout} />
        ))}
      </div>
      <div className="foot">
        <span className="pts">
          <b className={`num ${view.free > 0 ? 'hot' : ''}`}>{view.free}</b> of {view.total} points free
        </span>
        <span
          className="sub small"
          {...tipProps({ title: 'Talent points', lines: ['One per account level above 1, two per prestige star.', { hint: 'Click a talent: +1 rank. Right-click: −1.' }] })}
        >
          Next at level <b className="num">{view.nextPoint.level}</b> · {whole.format(view.nextPoint.xp)} XP
        </span>
        <button type="button" className="btn" aria-disabled={view.spent === 0} onClick={resetLoadout}>
          Reset
        </button>
      </div>
    </div>
  );
}

function Branch({ index, branch, onRank }: { index: number; branch: LoadoutBranchView; onRank: (id: string, delta: 1 | -1) => void }) {
  const byId = new Map(branch.nodes.map((n) => [n.id, n]));
  // A choice row shows its two options side by side, left and right of the middle.
  const place = (n: LoadoutNodeView): { x: number; y: number } => {
    const pair = n.choice ? branch.nodes.filter((o) => o.choice === n.choice) : [];
    const offset = pair.length === 2 ? (pair[0] === n ? -0.5 : 0.5) * (NODE + COL_GAP * 0.6) : 0;
    return { x: nodeX(n.col) + offset, y: nodeY(n.row) };
  };
  const width = nodeX(2) + NODE;
  const height = nodeY(4) + NODE;
  const spentAbove = (row: number) => branch.nodes.filter((n) => n.row < row).reduce((sum, n) => sum + n.rank, 0);
  // A choice pair takes points in one of its two nodes, so the branch holds the larger of each pair.
  const pairs = new Map<string, number>();
  let most = 0;
  for (const n of branch.nodes) {
    if (n.choice) pairs.set(n.choice, Math.max(pairs.get(n.choice) ?? 0, n.maxRank));
    else most += n.maxRank;
  }
  for (const m of pairs.values()) most += m;
  return (
    <div className="branch" style={{ '--bc': branch.color } as CSSProperties}>
      <div className="art" aria-hidden="true">
        <span className="no num">{String(index).padStart(2, '0')}</span>
        <Icon name={branch.nodes[0]?.icon ?? 'crest'} />
      </div>
      <div className="bh">
        <span className="nm">{branch.name}</span>
        <span className="sub small num">
          {branch.spent}/{most}
        </span>
      </div>
      <Segs value={branch.spent} max={most} />
      <p className="sub small bt">{branch.text}</p>
      <div className="tree" style={{ width, height }}>
        <svg className="edges" width={width} height={height} aria-hidden="true">
          {branch.nodes.flatMap((n) =>
            n.requires.map((r) => {
              const parent = byId.get(r);
              if (!parent) return null;
              const a = place(parent);
              const b = place(n);
              const lit = parent.rank > 0 && (n.rank > 0 || n.addBlock === null);
              return <line key={`${r}-${n.id}`} className={lit ? 'lit' : ''} x1={a.x + NODE / 2} y1={a.y + NODE} x2={b.x + NODE / 2} y2={b.y} />;
            }),
          )}
        </svg>
        {[2, 3, 4].map((row) => {
          const need = branch.gates[row - 1] ?? 0;
          const met = spentAbove(row) >= need;
          return (
            <span key={row} className={`gate num ${met ? 'met' : ''}`} style={{ top: nodeY(row) - ROW_GAP / 2 - 8 }} {...tipProps({ title: `Row ${row}`, lines: [`Needs ${need} points above.`] })}>
              {need}
            </span>
          );
        })}
        {branch.nodes.map((n) => {
          const { x, y } = place(n);
          const state = n.rank > 0 ? 'taken' : n.addBlock === null ? 'open' : 'locked';
          const lines: TipLine[] = [n.text];
          if (n.next) lines.push({ label: 'Next rank', value: n.next });
          if (n.choice) lines.push('Pick one of the pair.');
          if (n.addBlock && n.rank < n.maxRank) lines.push({ label: 'Locked', value: n.addBlock, tone: 'bad' });
          const canAdd = n.addBlock === null;
          const canTake = n.rank > 0 && n.removeBlock === null;
          const hint = canAdd && canTake ? 'Click +1 · Right-click −1' : canAdd ? 'Click +1' : canTake ? 'Right-click −1' : null;
          if (hint) lines.push({ hint });
          return (
            <button
              key={n.id}
              type="button"
              className={`lnode ${state} ${n.rank >= n.maxRank ? 'max' : ''} ${n.choice ? 'choice' : ''}`}
              style={{ left: x, top: y, width: NODE, height: NODE }}
              aria-label={`${n.name}, rank ${n.rank} of ${n.maxRank}`}
              aria-disabled={n.addBlock !== null}
              onClick={() => onRank(n.id, 1)}
              onContextMenu={(e) => {
                e.preventDefault();
                onRank(n.id, -1);
              }}
              {...tipProps({ title: n.name, sub: `Rank ${n.rank} of ${n.maxRank}`, lines })}
            >
              <Icon name={n.icon} />
              <span className="rk num">
                {n.rank}/{n.maxRank}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Stars, what prestige needs, what it gives, resets and keeps, and the button that asks for a second press. */
function PrestigePane({ account }: { account: AccountView }) {
  const { prestige } = useActions();
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => setArmed(false), ARM_MS);
    return () => window.clearTimeout(timer);
  }, [armed]);
  const p = account.prestige;
  const cleared = Math.min(account.highestCleared, p.needCleared);
  const full = p.stars >= p.maxStars;
  return (
    <div className="pane prestige">
      <div className="pstar-row" aria-label={`${p.stars} of ${p.maxStars} stars`}>
        {Array.from({ length: p.maxStars }, (_, i) => (
          <span key={i} className={`pstar ${i < p.stars ? 'on' : ''}`}>
            <Icon name="star" />
          </span>
        ))}
      </div>
      <span className="pcount num">
        {p.stars} / {p.maxStars} stars
      </span>
      <div className="preq">
        <span className="fl">Requires</span>
        <span className="pv">Clear Adventure {p.needCleared}</span>
        <Segs value={cleared} max={p.needCleared} n={p.needCleared} color={cleared >= p.needCleared ? '#9be29a' : undefined} />
        <span className="sub small num">
          Adventure {account.highestCleared} of {p.needCleared} cleared
        </span>
      </div>
      <div className="pcols">
        <PrestigeCol title="Gain" tone="gain" items={['+1 star', `+${LOADOUT.pointsPerPrestige} talent points`]} />
        <PrestigeCol title="Reset" tone="reset" items={['Adventures restart at 1']} />
        <PrestigeCol title="Keep" tone="keep" items={['Level and XP', 'Heroes', 'Talents', 'Records and history']} />
      </div>
      <button
        type="button"
        className={`btn pbtn ${armed ? 'warn' : p.blocker ? '' : 'start'}`}
        aria-disabled={p.blocker !== null}
        {...tipProps(p.blocker ? { title: 'Prestige', lines: [{ label: 'Locked', value: p.blocker, tone: 'bad' }] } : null)}
        onClick={() => {
          if (p.blocker) return;
          if (!armed) return setArmed(true);
          setArmed(false);
          prestige();
        }}
      >
        {armed ? 'Press again to prestige' : full ? 'Every star taken' : 'Prestige'}
      </button>
    </div>
  );
}

function PrestigeCol({ title, tone, items }: { title: string; tone: string; items: string[] }) {
  return (
    <div className={`pcol ${tone}`}>
      <span className="pct">{title}</span>
      {items.map((t) => (
        <span key={t} className="pci">
          <i className="dia" />
          {t}
        </span>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Profile

export function ProfileSheet({ account, tab, onTab, onClose }: { account: AccountView; tab: number; onTab: (tab: number) => void; onClose: () => void }) {
  return (
    <Sheet name="profile" tab={tab} onTab={onTab} onClose={onClose}>
      {tab === 0 && <OverviewPane account={account} />}
      {tab === 1 && <HeroesPane account={account} />}
      {tab === 2 && <HistoryPane account={account} />}
    </Sheet>
  );
}

/** Lifetime numbers as tiles and a record per Adventure played. */
function OverviewPane({ account }: { account: AccountView }) {
  const s = account.stats;
  const rate = s.runs > 0 ? Math.round((s.wins / s.runs) * 100) : 0;
  const tiles: { label: string; value: string; sub?: string; icon: string }[] = [
    { label: 'Adventures', value: whole.format(s.runs), sub: `${whole.format(s.wins)} won · ${rate}%`, icon: 'flag' },
    { label: 'Waves cleared', value: whole.format(s.waves), sub: `Best wave ${s.bestWave}`, icon: 'portal' },
    { label: 'Kills', value: whole.format(s.kills), sub: `Most in a run ${whole.format(s.bestKills)}`, icon: 'skull' },
    { label: 'Damage', value: compact.format(s.damage), icon: 'sword' },
    { label: 'Gold earned', value: compact.format(s.goldEarned), icon: 'coins' },
    { label: 'Leaks', value: whole.format(s.leaks), icon: 'heart' },
    { label: 'Levels trained', value: whole.format(s.levelsTrained), icon: 'xp' },
    { label: 'Items', value: whole.format(s.itemsDropped), sub: `${whole.format(s.itemsMerged)} merged`, icon: 'chest' },
    { label: 'Contracts', value: whole.format(s.contractsWon), sub: `${whole.format(s.contractsFailed)} failed`, icon: 'scroll' },
    { label: 'Time played', value: played(s.seconds), icon: 'bolt' },
  ];
  const records = account.ladder.filter((t) => t.runs > 0);
  return (
    <div className="pane overview">
      <div className="band">
        <div className="emblem">
          <span className="num">{account.level}</span>
        </div>
        <div className="grow">
          <span className="ttl">{account.title}</span>
          <span className="sub">
            Highest cleared: {account.highestCleared > 0 ? `Adventure ${account.highestCleared}` : 'none'}
          </span>
        </div>
        <Fact label="Prestige" value={<Stars count={account.prestige.stars} max={account.prestige.maxStars} />} />
      </div>
      <div className="tiles">
        {tiles.map((t) => (
          <div key={t.label} className="tile">
            <Icon name={t.icon} />
            <Fact label={t.label} value={t.value} sub={t.sub} />
          </div>
        ))}
      </div>
      <div className="well recs">
        <div className="rrow head">
          <span>Adventure</span>
          <span>Runs</span>
          <span>Wins</span>
          <span>Best wave</span>
          <span>Fastest win</span>
        </div>
        {records.length === 0 ? (
          <div className="none">No runs yet.</div>
        ) : (
          records.map((t) => (
            <div key={t.tier} className={`rrow ${t.state}`}>
              <span className="num">{t.tier}</span>
              <span className="num">{t.runs}</span>
              <span className="num">{t.wins}</span>
              <span className="num">{t.bestWave}</span>
              <span className="num">{t.fastestWin > 0 ? clock(t.fastestWin) : '–'}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/** A relic card per hero: her figure, attack type and record. Locked heroes are dimmed with what unlocks them. */
function HeroesPane({ account }: { account: AccountView }) {
  return (
    <div className="pane heroes">
      {account.heroes.map((h) => (
        <HeroCard key={h.heroId} h={h} />
      ))}
    </div>
  );
}

function HeroCard({ h }: { h: AccountHeroView }) {
  const fig = figureUrl(h.heroId);
  return (
    <div className={`hcard ${h.unlocked ? '' : 'locked'}`} style={{ '--hc': h.color } as CSSProperties}>
      <div className="hart">
        {fig ? <img src={fig} alt="" draggable={false} /> : <Portrait heroId={h.heroId} className="hp" />}
        {!h.unlocked && <Icon name="lock" />}
        {h.mvps > 0 && (
          <span className="mvp num" {...tipProps({ title: 'MVP', lines: ['Runs where she did the most damage.'] })}>
            <Icon name="star" />
            {h.mvps}
          </span>
        )}
      </div>
      <div className="hnm">
        <span className="nm">{h.name}</span>
        <span className={`atk atk-${h.attackType}`}>{h.attackName}</span>
      </div>
      {h.unlocked ? (
        <div className="hst">
          <span>Runs</span>
          <b className="num">{h.runs}</b>
          <span>Wins</span>
          <b className="num">{h.wins}</b>
          <span>Kills</span>
          <b className="num">{compact.format(h.kills)}</b>
          <span>Damage</span>
          <b className="num">{compact.format(h.damage)}</b>
          <span>Best level</span>
          <b className="num">{h.bestLevel || '–'}</b>
        </div>
      ) : (
        <p className="hrule">{h.rule}</p>
      )}
    </div>
  );
}

/** The last runs, newest first. */
function HistoryPane({ account }: { account: AccountView }) {
  if (account.history.length === 0) {
    return (
      <div className="pane history">
        <div className="well hist empty">No runs yet.</div>
      </div>
    );
  }
  return (
    <div className="pane history">
      <div className="hrow head">
        <span />
        <span>Adventure</span>
        <span>Waves</span>
        <span>Kills</span>
        <span>Damage</span>
        <span>Gold</span>
        <span>Leaks</span>
        <span>Time</span>
        <span>XP</span>
        <span>Heroes</span>
      </div>
      <div className="well hist">
        {account.history.map((r, i) => (
          <HistoryRow key={`${r.at}-${i}`} r={r} />
        ))}
      </div>
    </div>
  );
}

function HistoryRow({ r }: { r: RunView }) {
  const heroes = [...r.heroes].sort((a, b) => b.damage - a.damage);
  return (
    <div className={`hrow ${r.won ? 'won' : 'lost'}`}>
      <span className="rv" {...tipProps(r.reason ? { title: r.won ? 'Victory' : 'Defeat', lines: [r.reason] } : null)}>
        {r.won ? 'Victory' : 'Defeat'}
      </span>
      <span className="adv-c">
        <b className="num">{r.tier}</b>
        <span className="sub small">{r.at > 0 ? when.format(r.at) : ''}</span>
      </span>
      <span className="num">
        {r.waves}/{r.totalWaves}
      </span>
      <span className="num">{whole.format(r.kills)}</span>
      <span className="num">{compact.format(r.damage)}</span>
      <span className="num">{compact.format(r.gold)}</span>
      <span className="num">{r.leaks}</span>
      <span className="num">{clock(r.seconds)}</span>
      <span className="num gx">+{whole.format(r.xp)}</span>
      <span className="hh">
        {heroes.map((h, i) => (
          <span key={`${h.heroId}-${i}`} className={`hm ${i === 0 ? 'top' : ''}`} {...tipProps({ title: h.name, sub: `Level ${h.level}`, lines: [{ label: 'Damage', value: whole.format(h.damage) }] })}>
            <Portrait heroId={h.heroId} className="port" />
            <span className="lv num">{h.level}</span>
          </span>
        ))}
      </span>
    </div>
  );
}
