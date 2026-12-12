import { useEffect, useRef, useState } from 'react';
import { CONTENT } from '@/data';
import { useActions, useSection } from '@/ui/context';
import type { AccountView, TierStepView } from '@/ui/store';
import { AdventureCard, HeroesPane, HistoryPane, LevelsPane, OverviewPane, PrestigePane, ROMAN, Segs, Stars, TalentsPane } from './Account';
import { Icon } from './kit';

/**
 * The camp (ask A31): what Play opens before a run. The account in tabs (Adventure, Runes, Progress, Prestige,
 * Records) over the dimmed key art, the chosen Adventure in the footer and Begin, which starts it. Q and E or 1 to 5
 * switch tabs, the arrows pick the Adventure, Enter begins on the Adventure tab, Escape goes back to the title.
 */

const TABS = ['Adventure', 'Runes', 'Progress', 'Prestige', 'Records'] as const;
const ADVENTURE = 0;
const RECORDS = ['Overview', 'Heroes', 'History'] as const;
const WAVES = CONTENT.waves.totalWaves;

export function Hub() {
  const account = useSection('account');
  const top = useSection('top');
  const { play, setPanel } = useActions();
  const [tab, setTab] = useState(ADVENTURE);
  const [tier, setTier] = useState(() => account.tiers[account.tiers.length - 1] ?? 1);
  // A prestige closes Adventures: keep the chosen one open.
  useEffect(() => {
    if (!account.tiers.includes(tier)) setTier(account.tiers[account.tiers.length - 1] ?? 1);
  }, [account.tiers, tier]);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const begin = useRef<HTMLButtonElement>(null);
  // The chosen tab takes focus; on the Adventure tab Begin does, so Enter starts the run.
  useEffect(() => {
    if (tab === ADVENTURE) begin.current?.focus({ preventScroll: true });
    else tabs.current[tab]?.focus({ preventScroll: true });
  }, [tab]);
  const keys = useRef({ tab, tier, tiers: account.tiers });
  keys.current = { tab, tier, tiers: account.tiers };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const now = keys.current;
      const take = () => {
        e.preventDefault();
        e.stopPropagation();
      };
      if (e.key === 'Escape') {
        take();
        setPanel('title');
      } else if (e.code === 'KeyQ' || e.code === 'KeyE') {
        take();
        setTab((t) => (t + (e.code === 'KeyE' ? 1 : TABS.length - 1)) % TABS.length);
      } else if (/^Digit[1-5]$/.test(e.code)) {
        take();
        setTab(Number(e.code.slice(5)) - 1);
      } else if (e.key.startsWith('Arrow')) {
        // The camera pans on arrows: the camp keeps them. On the Adventure tab they pick the Adventure.
        take();
        if (now.tab !== ADVENTURE) return;
        const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1;
        const next = now.tiers[now.tiers.indexOf(now.tier) + step];
        if (next !== undefined) setTier(next);
      } else if (e.key === 'Enter' && now.tab === ADVENTURE) {
        take();
        play(now.tier);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [play, setPanel]);
  const chosen = account.ladder.find((t) => t.tier === tier);
  return (
    <div className="hub acc">
      <header className="hub-hd">
        <button type="button" className="back" onClick={() => setPanel('title')}>
          <b className="kc wide">Esc</b>
          <span>Back</span>
        </button>
        <nav className="hub-tabs" role="tablist" aria-label="Camp">
          {TABS.map((name, i) => (
            <button
              key={name}
              ref={(el) => {
                tabs.current[i] = el;
              }}
              type="button"
              role="tab"
              aria-selected={i === tab}
              tabIndex={i === tab ? 0 : -1}
              className={`htab ${i === tab ? 'on' : ''}`}
              onClick={() => setTab(i)}
            >
              <span className="no num">{i + 1}</span>
              {name}
              {name === 'Runes' && account.loadout.free > 0 && <i className="dot" aria-label={`${account.loadout.free} free`} />}
            </button>
          ))}
        </nav>
        <AccountChip account={account} />
      </header>
      <main className="hub-body" role="tabpanel" aria-label={TABS[tab]}>
        {tab === 0 && <AdventurePane account={account} tier={tier} onTier={setTier} mapName={top.mapName} />}
        {tab === 1 && <TalentsPane account={account} />}
        {tab === 2 && <LevelsPane account={account} />}
        {tab === 3 && <PrestigePane account={account} />}
        {tab === 4 && <RecordsPane account={account} />}
      </main>
      <footer className="hub-ft">
        <div className="hsel">
          <span className="pno num">{ROMAN[tier - 1] ?? tier}</span>
          <span className="pt">
            <b>Adventure {tier}</b>
            <span>
              {top.mapName} · {WAVES} waves{chosen && chosen.affixes > 0 ? ` · ${chosen.affixes} ${chosen.affixes === 1 ? 'affix' : 'affixes'}` : ''}
            </span>
          </span>
        </div>
        <span className="keys" aria-hidden="true">
          <span>
            <b className="kc">Q</b>
            <b className="kc">E</b> Tabs
          </span>
          {account.tiers.length > 1 && (
            <span>
              <b className="kc">↑</b>
              <b className="kc">↓</b> Adventure
            </span>
          )}
        </span>
        <button ref={begin} type="button" className="tb play begin" onClick={() => play(tier)}>
          <span>Begin</span>
          <b className="kc wide">Enter</b>
        </button>
      </footer>
    </div>
  );
}

/** Level in a diamond, the title, the XP bar and the prestige stars. */
function AccountChip({ account }: { account: AccountView }) {
  const share = Math.min(1, account.xp / Math.max(1, account.xpNeeded));
  return (
    <div className="achip">
      <span className="alv num" aria-label={`Level ${account.level}`}>
        <span>{account.level}</span>
      </span>
      <span className="ainfo">
        <span className="at">
          {account.title}
          {account.prestige.stars > 0 && <Stars count={account.prestige.stars} />}
        </span>
        <span className="abar" aria-hidden="true">
          <i style={{ width: `${share * 100}%` }} />
        </span>
        <span className="ax num">
          {account.xp} / {account.xpNeeded} XP
        </span>
      </span>
    </div>
  );
}

/** The map from above: grass, the road, the buildings. Drawn from the map's data, one square per cell. */
function MapThumb() {
  const map = CONTENT.map;
  const width = map.pathWidth ?? 1;
  return (
    <svg className="mthumb" viewBox={`0 0 ${map.cols} ${map.rows}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <rect width={map.cols} height={map.rows} className="g" />
      {map.path.map(([c, r], i) => (
        <rect key={i} x={c} y={r} width={width} height={width} className="r" />
      ))}
      {(map.buildings ?? []).map((b) => (
        <rect key={b.id} x={b.col + 0.15} y={b.row + 0.15} width={b.cols - 0.3} height={b.rows - 0.3} className="b" />
      ))}
      <circle cx={map.path[0]![0] + width / 2} cy={map.path[0]![1] + width / 2} r={width * 0.7} className="rift" />
      <circle cx={map.path[map.path.length - 1]![0] + width / 2} cy={map.path[map.path.length - 1]![1] + width / 2} r={width * 0.7} className="ward" />
    </svg>
  );
}

/** The world (one so far) and the ten Adventures: pick one, see what it holds, Begin starts it. */
function AdventurePane({ account, tier, onTier, mapName }: { account: AccountView; tier: number; onTier: (tier: number) => void; mapName: string }) {
  const chosen = account.ladder.find((t) => t.tier === tier);
  return (
    <div className="pane advp">
      <section className="worlds" aria-label="World">
        <span className="fl">World</span>
        <button type="button" className="world on" aria-pressed="true" tabIndex={-1}>
          <MapThumb />
          <span className="wn">{mapName}</span>
          <span className="wf num">
            {WAVES} waves · {(CONTENT.map.buildings ?? []).length} buildings
          </span>
        </button>
      </section>
      <section className="tlist" role="radiogroup" aria-label="Adventure">
        <span className="fl">Adventure</span>
        {account.ladder.map((t) => (
          <TierRow key={t.tier} t={t} on={t.tier === tier} of={account.ladder.length} onPick={onTier} />
        ))}
      </section>
      <section className="tdetail">{chosen && <AdventureCard t={chosen} of={account.ladder.length} />}</section>
    </div>
  );
}

function TierRow({ t, on, of, onPick }: { t: TierStepView; on: boolean; of: number; onPick: (tier: number) => void }) {
  const locked = t.state === 'locked';
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      aria-disabled={locked}
      tabIndex={-1}
      className={`trw ${t.state} ${on ? 'on' : ''}`}
      onClick={() => {
        if (!locked) onPick(t.tier);
      }}
    >
      <span className="ano num">{ROMAN[t.tier - 1] ?? t.tier}</span>
      <Segs value={t.tier} max={of} n={of} color="var(--rift)" />
      <span className="ts">{t.state === 'cleared' ? <Icon name="check" /> : locked ? <Icon name="lock" /> : null}</span>
    </button>
  );
}

/** Lifetime numbers, the heroes and the recent runs, behind a small switch. */
function RecordsPane({ account }: { account: AccountView }) {
  const [view, setView] = useState(0);
  return (
    <div className="pane recp">
      <div className="seg" role="tablist" aria-label="Records">
        {RECORDS.map((name, i) => (
          <button key={name} type="button" role="tab" aria-selected={i === view} className={i === view ? 'on' : ''} onClick={() => setView(i)}>
            {name}
          </button>
        ))}
      </div>
      {view === 0 && <OverviewPane account={account} />}
      {view === 1 && <HeroesPane account={account} />}
      {view === 2 && <HistoryPane account={account} />}
    </div>
  );
}
