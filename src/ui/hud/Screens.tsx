import { useEffect, useState, type CSSProperties } from 'react';
import { GAME_NAME, TAGLINE } from '@/ui/brand';
import { useActions, useSection } from '@/ui/context';
import type { AccountView } from '@/ui/store';
import { Portrait, figureUrl, tipProps } from './kit';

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
      <div className="xp grow">
        <i style={{ width: `${Math.min(100, (account.xp / Math.max(1, account.xpNeeded)) * 100)}%` }} />
      </div>
      <span className="sub small num">
        {account.xp} / {account.xpNeeded}
      </span>
    </div>
  );
}

/**
 * The title: the map of the Adventure behind, the name and line on the left over a scrim, the heroes the account
 * has unlocked standing on the right, and one panel with the Adventure choice and Play, which has focus on load.
 */
/**
 * Title line-up order, left to right; the middle stands in front. Hilde holds her hammer up on her right, so she
 * stands at the right end, behind her neighbour, where the hammer cannot cover another face.
 */
const LINEUP_ORDER = ['brann', 'orrin', 'juno', 'elowen', 'kaede', 'lysa', 'ilyra', 'aurel', 'hilde'];
const lineupRank = (id: string) => {
  const i = LINEUP_ORDER.indexOf(id);
  return i < 0 ? LINEUP_ORDER.length : i;
};

export function Title() {
  const menu = useSection('menu');
  const account = useSection('account');
  const top = useSection('top');
  const { play } = useActions();
  const [tier, setTier] = useState(() => account.tiers[account.tiers.length - 1] ?? 1);
  if (!menu.title) return null;
  const lineup = account.heroes
    .filter((h) => h.unlocked && figureUrl(h.heroId))
    .sort((a, b) => lineupRank(a.heroId) - lineupRank(b.heroId));
  const middle = (lineup.length - 1) / 2;
  return (
    <div className="front pe">
      <div className="scrim" />
      <div className="lineup" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${lineup.length}, minmax(0, 1fr))` }}>
        {lineup.map((h, i) => {
          const away = Math.abs(i - middle);
          return (
            <img
              key={h.heroId}
              src={figureUrl(h.heroId)}
              alt=""
              draggable={false}
              style={{ '--away': away, zIndex: Math.round(10 - away * 2), animationDelay: `${120 + away * 60}ms` } as CSSProperties}
            />
          );
        })}
      </div>
      <div className="col">
        <h1 className="word">{GAME_NAME}</h1>
        <div className="rule" />
        <p className="tagline">{TAGLINE}</p>
        <div className="panel">
          <div className="where">
            <span className="sub">Adventure {tier}</span>
            <span className="nm">{top.mapName}</span>
          </div>
          <TierPicker tiers={account.tiers} value={tier} onChange={setTier} />
          <button type="button" className="btn start play" autoFocus onClick={() => play(tier)}>
            <span className="k wide">Enter</span>
            <span>Play</span>
          </button>
          <AccountLine account={account} />
        </div>
        <p className="keys">{CONTROLS}</p>
      </div>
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
