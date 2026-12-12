import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { GAME_NAME, TAGLINE } from '@/ui/brand';
import { useActions, useSection } from '@/ui/context';
import type { AccountView } from '@/ui/store';
import { ProfileSheet, ProgressionSheet, SHEET_TABS, Stars, type SheetName } from './Account';
import { KEY_ART, Portrait, WORDMARK, tipProps } from './kit';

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

type FrontPanel = 'play' | SheetName;

/** The title's menu rows, top to bottom: arrow keys walk them, hover focuses them. */
const ROWS = ['play', 'progression', 'profile'] as const;

/**
 * The title (asks A26, A30): the ink key art full bleed, a painted wordmark, and a column of text rows (Play,
 * Progression, Profile) whose focused row sits on an ink stroke. Up and Down walk the rows, Left and Right pick the
 * Adventure, Enter presses. Progression and Profile open as framed sheets with tabs (`Account.tsx`, ask A29): Left
 * and Right switch tabs there, Escape brings Play back.
 */
export function Title() {
  const menu = useSection('menu');
  const account = useSection('account');
  const top = useSection('top');
  const { play } = useActions();
  const [tier, setTier] = useState(() => account.tiers[account.tiers.length - 1] ?? 1);
  const [panel, setPanel] = useState<FrontPanel>('play');
  const [tab, setTab] = useState(0);
  const open = (sheet: SheetName) => {
    setTab(0);
    setPanel(sheet);
  };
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
        // The camera pans on arrows: a sheet keeps them. Left and Right switch its tabs.
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          e.stopPropagation();
          const count = SHEET_TABS[panel].length;
          setTab((t) => Math.max(0, Math.min(count - 1, t + (e.key === 'ArrowRight' ? 1 : -1))));
        } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.stopPropagation();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          setPanel('play');
        }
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
        <h1 className="mark">
          <img className="word" src={WORDMARK} alt={GAME_NAME} draggable={false} />
        </h1>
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
          <button type="button" className="trow" onClick={() => open('progression')} {...rowProps(1)}>
            <span className="lbl">Progression</span>
            {free > 0 && (
              <span className="free num" aria-label={`${free} free`}>
                {free}
              </span>
            )}
          </button>
          <button type="button" className="trow" onClick={() => open('profile')} {...rowProps(2)}>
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
      {panel === 'progression' && <ProgressionSheet account={account} tab={tab} onTab={setTab} onClose={() => setPanel('play')} />}
      {panel === 'profile' && <ProfileSheet account={account} tab={tab} onTab={setTab} onClose={() => setPanel('play')} />}
    </div>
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
