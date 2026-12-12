import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { GAME_NAME, TAGLINE } from '@/ui/brand';
import { useActions, useSection } from '@/ui/context';
import type { AccountView, LoadoutBranchView, LoadoutNodeView, TipLine } from '@/ui/store';
import { Icon, KEY_ART, Portrait, tipProps } from './kit';

/** Full-screen screens in the graphite skin: the title at boot, the menu from the top bar, the result of a run. */

const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const CONTROLS = 'WASD or the screen edge moves the camera, the wheel zooms. Click a hero to select her or an enemy to see it, right-click an enemy to focus fire or an unfinished hero to send the Builder to her. Space starts a wave or pauses, 1 2 3 set the speed, Esc steps back.';
/** How long a pressed "Start" that would abandon a run waits for the second press, in milliseconds. */
const ARM_MS = 3000;

/** Adventure numbers as square buttons, one of them chosen. Hidden while only one Adventure is open. */
function TierPicker({ tiers, value, onChange }: { tiers: number[]; value: number; onChange: (tier: number) => void }) {
  if (tiers.length < 2) return null;
  return (
    <div className="tiers" role="radiogroup" aria-label="Adventure">
      {tiers.map((tier) => (
        <button
          key={tier}
          type="button"
          role="radio"
          aria-checked={tier === value}
          className={`sq tier num ${tier === value ? 'on' : ''}`}
          onClick={() => onChange(tier)}
        >
          {tier}
        </button>
      ))}
    </div>
  );
}

function AccountLine({ account }: { account: AccountView }) {
  return (
    <div className="acct">
      <span className="sub">
        Account level <span className="nm num">{account.level}</span>
      </span>
      {account.prestige.stars > 0 && <Stars count={account.prestige.stars} />}
      <div className="xp grow">
        <i style={{ width: `${Math.min(100, (account.xp / Math.max(1, account.xpNeeded)) * 100)}%` }} />
      </div>
      <span className="sub small num">
        {account.xp} / {account.xpNeeded}
      </span>
    </div>
  );
}

/** Prestige stars, filled for each one the account holds. */
function Stars({ count, max }: { count: number; max?: number }) {
  return (
    <span className="pstars" aria-label={`${count} prestige ${count === 1 ? 'star' : 'stars'}`}>
      {Array.from({ length: max ?? count }, (_, i) => (
        <Icon key={i} name="star" className={i < count ? 'on' : ''} />
      ))}
    </span>
  );
}

type FrontPanel = 'play' | 'loadout' | 'profile';

/** The title's menu rows, top to bottom: arrow keys walk them, hover focuses them. */
const ROWS = ['play', 'loadout', 'profile'] as const;

/**
 * The title (ask A26): the ink key art full bleed, a brush wordmark, and a column of text rows (Play, Loadout,
 * Profile) whose focused row sits on a brush stroke. Up and Down walk the rows, Left and Right pick the Adventure,
 * Enter presses. Loadout and Profile open as framed sheets over the art; Escape or Done brings Play back.
 */
export function Title() {
  const menu = useSection('menu');
  const account = useSection('account');
  const top = useSection('top');
  const { play } = useActions();
  const [tier, setTier] = useState(() => account.tiers[account.tiers.length - 1] ?? 1);
  const [panel, setPanel] = useState<FrontPanel>('play');
  const rows = useRef<(HTMLButtonElement | null)[]>([]);
  const lastPanel = useRef<FrontPanel>('play');
  // Closing a sheet hands focus back to the row that opened it.
  useEffect(() => {
    const was = lastPanel.current;
    if (panel === 'play' && was !== 'play') rows.current[ROWS.indexOf(was)]?.focus();
    lastPanel.current = panel;
  }, [panel]);
  // A prestige closes Adventures: keep the chosen one open.
  useEffect(() => {
    if (!account.tiers.includes(tier)) setTier(account.tiers[account.tiers.length - 1] ?? 1);
  }, [account.tiers, tier]);
  const stepTier = (delta: 1 | -1) => {
    const i = account.tiers.indexOf(tier);
    const next = account.tiers[i + delta];
    if (next !== undefined) setTier(next);
  };
  const stepTierRef = useRef(stepTier);
  stepTierRef.current = stepTier;
  useEffect(() => {
    if (!menu.title) return;
    const onKey = (e: KeyboardEvent) => {
      if (panel !== 'play') {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        e.stopPropagation();
        setPanel('play');
        return;
      }
      const list = rows.current.filter((b): b is HTMLButtonElement => b !== null);
      const at = list.indexOf(document.activeElement as HTMLButtonElement);
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        // The camera pans on arrows too: the title keeps them.
        e.preventDefault();
        e.stopPropagation();
        const step = e.key === 'ArrowDown' ? 1 : -1;
        const next = at < 0 ? 0 : (at + step + list.length) % list.length;
        list[next]?.focus();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        stepTierRef.current(e.key === 'ArrowRight' ? 1 : -1);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        list[0]?.focus();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [panel, menu.title]);
  if (!menu.title) return null;
  const free = account.loadout.free;
  const many = account.tiers.length > 1;
  const first = account.tiers[0] ?? 1;
  const last = account.tiers[account.tiers.length - 1] ?? 1;
  const rowProps = (i: number) => ({
    ref: (el: HTMLButtonElement | null) => {
      rows.current[i] = el;
    },
    onPointerEnter: (e: ReactPointerEvent<HTMLButtonElement>) => e.currentTarget.focus({ preventScroll: true }),
  });
  return (
    <div className={`front key-front ink-front pe ${panel === 'play' ? '' : 'sheet-open'}`}>
      <img className="key" src={KEY_ART.large} srcSet={`${KEY_ART.small} 1280w, ${KEY_ART.large} 2560w`} sizes="100vw" alt="" draggable={false} />
      <div className="scrim" />
      <div className="col">
        <div className="mark">
          <span className="swipe" aria-hidden="true" />
          <h1 className="word">{GAME_NAME}</h1>
          <span className="seal" aria-hidden="true">
            <Icon name="crest" />
          </span>
        </div>
        <p className="tagline">
          <i className="dia" />
          <span>{TAGLINE}</span>
          <i className="dia" />
        </p>
        <nav className="tmenu" aria-label="Title">
          <button type="button" className="trow play" autoFocus={panel === 'play'} onClick={() => play(tier)} {...rowProps(0)}>
            <span className="lbl">Play</span>
            <span className="meta">
              Adventure <b className="num">{tier}</b> · {top.mapName}
            </span>
          </button>
          {many && (
            <div className="tpick" role="group" aria-label="Adventure">
              <button type="button" tabIndex={-1} className="chev" aria-label="Previous Adventure" aria-disabled={tier === first} onClick={() => stepTier(-1)}>
                ‹
              </button>
              <span className="pips" aria-hidden="true">
                {account.tiers.map((t) => (
                  <i key={t} className={t === tier ? 'on' : t < tier ? 'past' : ''} onClick={() => setTier(t)} />
                ))}
              </span>
              <button type="button" tabIndex={-1} className="chev" aria-label="Next Adventure" aria-disabled={tier === last} onClick={() => stepTier(1)}>
                ›
              </button>
            </div>
          )}
          <button type="button" className="trow" onClick={() => setPanel('loadout')} {...rowProps(1)}>
            <span className="lbl">Loadout</span>
            {free > 0 && (
              <span className="free num" aria-label={`${free} free`}>
                {free}
              </span>
            )}
          </button>
          <button type="button" className="trow" onClick={() => setPanel('profile')} {...rowProps(2)}>
            <span className="lbl">Profile</span>
          </button>
        </nav>
        <AccountLine account={account} />
      </div>
      <div className="hints" aria-hidden="true">
        <span>
          <b className="kc">↑</b>
          <b className="kc">↓</b> Choose
        </span>
        {many && (
          <span>
            <b className="kc">←</b>
            <b className="kc">→</b> Adventure
          </span>
        )}
        <span>
          <b className="kc wide">Enter</b> Confirm
        </span>
      </div>
      {panel === 'loadout' && <LoadoutSheet account={account} onClose={() => setPanel('play')} />}
      {panel === 'profile' && <ProfileSheet account={account} onClose={() => setPanel('play')} />}
    </div>
  );
}

/** A bar of equal segments, `value` of `max` lit, in the colour of `--sc` (the relic cards' stat bars). */
function Segs({ value, max, color }: { value: number; max: number; color?: string }) {
  const n = Math.max(1, Math.min(max, 24));
  const lit = Math.round((Math.min(value, max) / Math.max(1, max)) * n);
  return (
    <span className="segs" style={color ? ({ '--sc': color } as CSSProperties) : undefined} aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <i key={i} className={i < lit ? 'on' : ''} />
      ))}
    </span>
  );
}

/** Node size and gaps of the loadout tree, in HUD pixels; the edges are drawn from the same numbers. */
const NODE = 52;
const COL_GAP = 30;
const ROW_GAP = 34;
const nodeX = (col: number) => col * (NODE + COL_GAP);
const nodeY = (row: number) => (row - 1) * (NODE + ROW_GAP);

/**
 * The account talent tree (ask A16): three branches side by side, four rows each, the last a choice of two.
 * Click adds a rank, right-click takes one back. Changes are saved at once and apply from the next run.
 */
function LoadoutSheet({ account, onClose }: { account: AccountView; onClose: () => void }) {
  const { loadout, resetLoadout } = useActions();
  const view = account.loadout;
  return (
    <section className="plate sheet loadout" aria-label="Loadout">
      <div className="hd">
        <span className="cap">Loadout</span>
        <span className="sub pts">
          <b className={`num ${view.free > 0 ? 'hot' : ''}`}>{view.free}</b> of {view.total} points free
        </span>
        <button type="button" className="x" aria-label="Close" onClick={onClose} />
      </div>
      <div className="body">
        <div className="trees">
          {view.branches.map((branch, i) => (
            <Branch key={branch.id} index={i + 1} branch={branch} onRank={loadout} />
          ))}
        </div>
        <div className="foot">
          <span
            className="sub small"
            {...tipProps({ title: 'Loadout points', lines: ['One per account level above 1, two per prestige star.', { hint: 'Click a talent: +1 rank. Right-click: −1.' }] })}
          >
            Next point at level <b className="num">{view.nextPoint.level}</b> · {whole.format(view.nextPoint.xp)} XP
          </span>
          <button type="button" className="btn" aria-disabled={view.spent === 0} onClick={resetLoadout}>
            Reset
          </button>
          <button type="button" className="btn start" autoFocus onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </section>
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

/** The account: level, prestige, lifetime numbers and heroes. Prestige asks for a second press. */
function ProfileSheet({ account, onClose }: { account: AccountView; onClose: () => void }) {
  const { prestige } = useActions();
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => setArmed(false), ARM_MS);
    return () => window.clearTimeout(timer);
  }, [armed]);
  const p = account.prestige;
  const stats: [string, string][] = [
    ['Adventures won', `${whole.format(account.stats.wins)} of ${whole.format(account.stats.runs)}`],
    ['Highest cleared', account.highestCleared > 0 ? `Adventure ${account.highestCleared}` : 'None yet'],
    ['Best wave', whole.format(account.stats.bestWave)],
    ['Kills', whole.format(account.stats.kills)],
    ['Loadout points', `${account.loadout.total} (${account.loadout.free} free)`],
  ];
  return (
    <section className="plate sheet profile" aria-label="Profile">
      <div className="hd">
        <span className="cap">Profile</span>
        <button type="button" className="x" aria-label="Close" onClick={onClose} />
      </div>
      <div className="body">
        <div className="lvl">
          <span className="big num">{account.level}</span>
          <div className="grow">
            <span className="sub">Account level</span>
            <Segs value={account.xp} max={Math.max(1, account.xpNeeded)} />
            <span className="sub small num">
              {whole.format(account.xp)} / {whole.format(account.xpNeeded)} XP
            </span>
          </div>
        </div>
        <div className="well stats">
          {stats.map(([label, value]) => (
            <span key={label} style={{ display: 'contents' }}>
              <span className="sub">{label}</span>
              <span className="nm num">{value}</span>
            </span>
          ))}
        </div>
        <div className="sec prestige">
          <div className="row-line">
            <span className="nm">Prestige</span>
            <Stars count={p.stars} max={p.maxStars} />
          </div>
          <p className="sub small">Clear Adventure {p.needCleared}: Adventures restart at 1, +1 star (2 loadout points). The rest stays.</p>
          <button
            type="button"
            className={`btn ${armed ? 'warn' : ''}`}
            aria-disabled={p.blocker !== null}
            {...tipProps(p.blocker ? { title: 'Prestige', lines: [{ label: 'Locked', value: p.blocker, tone: 'bad' }] } : null)}
            onClick={() => {
              if (p.blocker) return;
              if (!armed) return setArmed(true);
              setArmed(false);
              prestige();
            }}
          >
            {armed ? 'Reset the cleared Adventures? Press again' : p.blocker ? 'Prestige (locked)' : 'Prestige'}
          </button>
        </div>
        <div className="sec">
          <span className="sub">Heroes</span>
          <HeroMedals account={account} />
        </div>
        <button type="button" className="btn start" autoFocus onClick={onClose}>
          Done
        </button>
      </div>
    </section>
  );
}

/** The heroes of the account as medals: unlocked in colour, locked dimmed with what unlocks them. */
function HeroMedals({ account }: { account: AccountView }) {
  return (
    <div className="medals">
      {account.heroes.map((h) => (
        <div key={h.heroId} className={`hm ${h.unlocked ? '' : 'locked'}`} {...tipProps({ title: h.name, sub: h.title, lines: h.rule ? [h.rule] : [] })}>
          <Portrait heroId={h.heroId} className="port" />
        </div>
      ))}
    </div>
  );
}

/** A start button that abandons a run in progress only on a second press within a few seconds. */
function StartButton({ tier, abandons, onStart }: { tier: number; abandons: boolean; onStart: (tier: number) => void }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => setArmed(false), ARM_MS);
    return () => window.clearTimeout(timer);
  }, [armed]);
  return (
    <button
      type="button"
      className={`btn ${armed ? 'warn' : ''}`}
      onClick={() => {
        if (abandons && !armed) setArmed(true);
        else onStart(tier);
      }}
    >
      {armed ? 'Abandon this run? Press again' : `Start Adventure ${tier}`}
    </button>
  );
}

/** The menu from the top bar: back to the run, or a new Adventure, and the account. Escape closes it. */
export function MenuScreen() {
  const menu = useSection('menu');
  const account = useSection('account');
  const { setMenu, newRun } = useActions();
  const [tier, setTier] = useState(() => account.tiers[account.tiers.length - 1] ?? 1);
  if (!menu.open || menu.title) return null;
  return (
    <div className="modal pe">
      <section className="plate sheet" aria-label="Menu">
        <div className="hd">
          <span className="cap">{GAME_NAME}</span>
          <button type="button" className="x" aria-label="Close" onClick={() => setMenu(false)} />
        </div>
        <div className="body">
          {menu.running && (
            <button type="button" className="btn start wide-btn" autoFocus onClick={() => setMenu(false)}>
              <span className="k wide">Esc</span>
              <span>Back to the run</span>
            </button>
          )}
          <div className="sec">
            <span className="sub">New Adventure</span>
            <div className="newrun">
              <TierPicker tiers={account.tiers} value={tier} onChange={setTier} />
              <StartButton tier={tier} abandons={menu.running} onStart={newRun} />
            </div>
          </div>
          <div className="sec">
            <AccountLine account={account} />
            <div className="well stats">
              <span className="sub">Adventures won</span>
              <span className="nm num">
                {whole.format(account.stats.wins)} of {whole.format(account.stats.runs)}
              </span>
              <span className="sub">Best wave</span>
              <span className="nm num">{whole.format(account.stats.bestWave)}</span>
              <span className="sub">Kills</span>
              <span className="nm num">{whole.format(account.stats.kills)}</span>
            </div>
          </div>
          <div className="sec">
            <span className="sub">Heroes</span>
            <HeroMedals account={account} />
          </div>
          <p className="keys">{CONTROLS}</p>
        </div>
      </section>
    </div>
  );
}

/** Victory or defeat, the run in numbers, what the account gained, and the next Adventure. */
export function ResultScreen() {
  const result = useSection('result');
  const account = useSection('account');
  const { newRun } = useActions();
  const next = result ? (result.newTier ?? result.tier) : 1;
  const [tier, setTier] = useState(next);
  useEffect(() => setTier(next), [next]);
  if (!result) return null;
  const stats: [string, string][] = [
    ['Waves cleared', `${result.wavesCleared} of ${result.totalWaves}`],
    ['Kills', whole.format(result.stats.kills)],
    ['Damage dealt', whole.format(Math.round(result.stats.damage))],
    ['Gold earned', whole.format(result.stats.goldEarned)],
    ['Got through', whole.format(result.stats.leaks)],
    ['Contracts paid', `${result.stats.contractsWon} of ${result.stats.contractsWon + result.stats.contractsFailed}`],
  ];
  return (
    <div className="modal pe">
      <section className="plate sheet result" aria-label={result.won ? 'Victory' : 'Defeat'}>
        <div className="hd">
          <span className="cap">Adventure {result.tier}</span>
        </div>
        <div className="body">
          <div className={`verdict ${result.won ? 'won' : 'lost'}`}>{result.won ? 'Victory' : 'Defeat'}</div>
          <p className="sub reason">{result.reason}</p>
          <div className="well stats">
            {stats.map(([label, value]) => (
              <span key={label} style={{ display: 'contents' }}>
                <span className="sub">{label}</span>
                <span className="nm num">{value}</span>
              </span>
            ))}
          </div>
          <div className="sec gain">
            <div className="row-line">
              <span className="gold num">+{whole.format(result.xp)}</span>
              <span className="sub">account XP</span>
              {result.levelAfter > result.levelBefore && <span className="hot">Level {result.levelAfter}</span>}
            </div>
            {result.newHeroes.map((name) => (
              <div key={name} className="hot small">
                New hero in the Tavern: {name}
              </div>
            ))}
            {result.newTier !== null && <div className="hot small">Adventure {result.newTier} is open: tougher enemies and one more affix.</div>}
            {!result.saved && <div className="bad small">The browser refused to store the account. Progress lasts until this tab closes.</div>}
            <AccountLine account={account} />
          </div>
          <div className="newrun">
            <TierPicker tiers={account.tiers} value={tier} onChange={setTier} />
            <button type="button" className="btn start" autoFocus onClick={() => newRun(tier)}>
              <span className="k wide">Enter</span>
              <span>Play Adventure {tier}</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
