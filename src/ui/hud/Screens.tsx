import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { GAME_NAME } from '@/ui/brand';
import { useActions, useSection } from '@/ui/context';
import type { AccountView } from '@/ui/store';
import { Hub } from './Hub';
import { RunSettings } from './Settings';
import { AnimatedKeyArt } from './AnimatedKeyArt';
import { Icon, KEY_ART, KEY_BLINK, KEY_RIG, WORDMARK } from './kit';

/** Full-screen screens in the graphite skin: the title at boot, the menu from the top bar, the result of a run. */

const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
/** How long a pressed "Start" that would abandon a run waits for the second press, in milliseconds. */
const ARM_MS = 3000;

/** Prestige stars in a row, lit for each one earned. */
function Stars({ count, max }: { count: number; max?: number }) {
  return (
    <span className="pstars" aria-label={`${count} prestige ${count === 1 ? 'star' : 'stars'}`}>
      {Array.from({ length: max ?? count }, (_, i) => (
        <Icon key={i} name="star" className={i < count ? 'on' : ''} />
      ))}
    </span>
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

/**
 * The front screens (asks A26, A30, A31). The title is the key art and a lockup in its lower left: the painted
 * wordmark over two buttons, Play and Settings, and nothing else. Play opens the camp (`Hub.tsx`), where the account
 * lives and Begin starts a run; Settings opens over the camp's bare projection (ask A56). The arrows move between the two buttons, Enter
 * presses, Escape comes back to Play.
 */
export function Title() {
  const menu = useSection('menu');
  const { setPanel } = useActions();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const panel = menu.panel;
  const lastPanel = useRef(panel);
  // Coming back from Settings puts focus on Settings, from anywhere else on Play.
  useEffect(() => {
    const was = lastPanel.current;
    lastPanel.current = panel;
    if (panel === 'title') buttons.current[was === 'settings' ? 1 : 0]?.focus({ preventScroll: true });
  }, [panel]);
  useEffect(() => {
    if (!menu.title || panel !== 'title') return;
    const onKey = (e: KeyboardEvent) => {
      const list = buttons.current.filter((b): b is HTMLButtonElement => b !== null);
      const at = list.indexOf(document.activeElement as HTMLButtonElement);
      if (e.key.startsWith('Arrow')) {
        // The camera pans on arrows too: the title keeps them.
        e.preventDefault();
        e.stopPropagation();
        const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1;
        list[at < 0 ? 0 : (at + step + list.length) % list.length]?.focus();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        list[0]?.focus();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [panel, menu.title]);
  if (!menu.title) return null;
  const hover = (e: ReactPointerEvent<HTMLButtonElement>) => e.currentTarget.focus({ preventScroll: true });
  return (
    <div className={`front key-front ink-front pe on-${panel}`}>
      <AnimatedKeyArt
        className="key"
        artSrc={KEY_ART.large}
        srcSet={`${KEY_ART.small} 1280w, ${KEY_ART.large} 2560w`}
        rigSrc={KEY_RIG}
        blinkSrc={KEY_BLINK}
        paused={panel !== 'title'}
      />
      <div className="scrim" />
      {panel === 'title' && (
        <div className="lockup">
          <h1 className="mark">
            <img className="word" src={WORDMARK} alt={GAME_NAME} draggable={false} />
          </h1>
          <nav className="tbtns" aria-label="Title">
            <button
              ref={(el) => {
                buttons.current[0] = el;
              }}
              type="button"
              className="tb play"
              autoFocus
              onPointerEnter={hover}
              onClick={() => setPanel('camp')}
            >
              <span>Play</span>
            </button>
            <button
              ref={(el) => {
                buttons.current[1] = el;
              }}
              type="button"
              className="tb"
              onPointerEnter={hover}
              onClick={() => setPanel('settings')}
            >
              <Icon name="gear" />
              <span>Settings</span>
            </button>
          </nav>
        </div>
      )}
      {panel === 'camp' && <Hub />}
      {panel === 'settings' && <Hub mode="title-settings" />}
    </div>
  );
}

/** A button that abandons a run in progress only on a second press within a few seconds. */
function ArmButton({ label, abandons, onPress, className }: { label: string; abandons: boolean; onPress: () => void; className?: string }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => setArmed(false), ARM_MS);
    return () => window.clearTimeout(timer);
  }, [armed]);
  return (
    <button
      type="button"
      className={`btn wide-btn ${className ?? ''} ${armed ? 'warn' : ''}`}
      onClick={() => {
        if (abandons && !armed) setArmed(true);
        else onPress();
      }}
    >
      {armed ? 'Abandon this run? Press again' : label}
    </button>
  );
}

/** The menu from the top bar: back to the run, Settings, or back to the camp. Escape closes it. */
export function MenuScreen() {
  const menu = useSection('menu');
  const { setMenu, setPanel, toCamp } = useActions();
  if (!menu.open || menu.title) return null;
  // Settings stands in the menu's place over the battlefield; leaving it comes back here.
  if (menu.settingsOpen) return <RunSettings />;
  return (
    <div className="modal pe">
      <section className="plate sheet menu" aria-label="Menu">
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
          <button type="button" className="btn wide-btn" autoFocus={!menu.running} onClick={() => setPanel('settings')}>
            Settings
          </button>
          <ArmButton label="Return to camp" abandons={menu.running} onPress={toCamp} />
        </div>
      </section>
    </div>
  );
}

/** Victory or defeat, the run in numbers, what the account gained; then the camp, or the same Adventure again. */
export function ResultScreen() {
  const result = useSection('result');
  const account = useSection('account');
  const { newRun, toCamp } = useActions();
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
            <button type="button" className="btn" onClick={() => newRun(result.tier)}>
              Retry Adventure {result.tier}
            </button>
            <button type="button" className="btn start" autoFocus onClick={toCamp}>
              <span className="k wide">Enter</span>
              <span>Camp</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
