import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { RUNES } from '@/data/runes';
import { useActions } from '@/ui/context';
import type {
  AccountHeroView,
  AccountView,
  LevelStepView,
  RewardView,
  RuneView,
  RunView,
  TipLine,
} from '@/ui/store';
import { Icon, Portrait, figureUrl, tipProps, type TipContent } from './kit';

/**
 * The account's panes (asks A29, A31), shown in the camp's tabs (`Hub.tsx`): levels, talents, prestige, lifetime
 * numbers, heroes and recent runs, and the Adventure cards. Depth comes from numbers and tracks, not paragraphs
 * (ask A28).
 */

const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const when = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
export const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
/** How long a pressed Prestige waits for the second press, in milliseconds. */
const ARM_MS = 3000;

/** Minutes and seconds of a run, `14:05`. */
export const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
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

/** One reward as a chip: rune capacity, a rune (its icon in its school's colour), a hero (her portrait), a title, the next Adventure or prestige. */
export function Reward({ r }: { r: RewardView }) {
  return (
    <span className={`rw ${r.kind}`} style={r.color ? ({ '--sc': r.color } as CSSProperties) : undefined}>
      {r.kind === 'hero' && r.heroId ? <Portrait heroId={r.heroId} className="rp" /> : <Icon name={r.icon ?? REWARD_ICON[r.kind]} />}
      <span className="ell">{r.text}</span>
    </span>
  );
}
const REWARD_ICON: Record<RewardView['kind'], string> = { capacity: 'crest', rune: 'crest', hero: 'crest', title: 'flag', tier: 'portal', prestige: 'star' };

/** A label over a number, the sheets' small fact. */
export function Fact({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: string }) {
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

/** The account's level and title, a track of every level and what it gives, and what comes next. */
export function LevelsPane({ account }: { account: AccountView }) {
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
  const clearStep = account.clears.find((c) => !c.done && c.rewards.some((r) => r.kind === 'hero'));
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
        <Fact label="Rune capacity" value={account.runes.capacity} sub={`${account.runes.owned} of ${account.runes.total} runes`} />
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
          {account.runes.nextCapacity ? (
            <Fact label="Next capacity" value={`Level ${account.runes.nextCapacity}`} sub={`${whole.format(ahead(account.runes.nextCapacity))} XP`} />
          ) : (
            <Fact label="Capacity" value={account.runes.capacity} sub="Prestige for more" />
          )}
        </div>
        <div className="next">
          <Icon name="flag" />
          {nextTitle ? (
            <Fact label="Next title" value={nextTitle.name} sub={`Level ${nextTitle.level}, ${whole.format(ahead(nextTitle.level))} XP to go`} />
          ) : (
            <Fact label="Title" value={account.title} sub="The last one" />
          )}
        </div>
        <div className="next">
          {heroReward?.heroId ? (
            <>
              <Portrait heroId={heroReward.heroId} className="np" />
              <Fact label="Next hero" value={heroReward.text} sub={`Level ${heroStep!.level}, ${whole.format(ahead(heroStep!.level))} XP to go`} />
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
function runeTip(r: RuneView): TipContent {
  const lines: TipLine[] = [r.text];
  if (r.drawback) lines.push({ label: 'Price', value: r.drawback, tone: 'bad' });
  if (!r.owned) lines.push({ label: 'Locked', value: r.unlock, tone: 'bad' });
  else if (r.block) lines.push({ hint: r.block });
  else lines.push({ hint: r.equipped ? 'Click to take it off.' : 'Click to equip.' });
  return { title: r.name, sub: r.cost < 0 ? `Pact, gives ${-r.cost} capacity` : `${r.drawback ? 'Pact' : 'Rune'}, costs ${r.cost}`, lines };
}

/** A rune's text as lines, one sentence each, without the closing full stops (round 5 mockup `09-runes`). */
function sentences(text: string): string[] {
  return text
    .split(/(?<=\.)\s+/)
    .map((t) => t.replace(/\.$/, '').trim())
    .filter((t) => t.length > 0);
}

/** A rune as a card (ask A34: "They're like cards"): cost, icon, name, the bonus in green and the price in red. */
function RuneCard({ r, hand = false }: { r: RuneView; hand?: boolean }) {
  const { toggleRune } = useActions();
  return (
    <button
      type="button"
      aria-pressed={r.equipped}
      aria-disabled={r.block !== null}
      className={`rcard ${r.equipped ? 'on' : ''} ${r.owned ? '' : 'locked'} ${hand ? 'hand' : ''}`}
      style={{ '--sc': r.color } as CSSProperties}
      onClick={() => toggleRune(r.id)}
      {...tipProps(runeTip(r))}
    >
      <span className={`rc-cost num ${r.cost < 0 ? 'give' : ''}`}>{r.cost < 0 ? `+${-r.cost}` : r.cost}</span>
      <span className="rc-ico">{r.owned ? <Icon name={r.icon} /> : <Icon name="lock" />}</span>
      <span className="rc-nm">{r.name}</span>
      <span className="rc-lines">
        {sentences(r.text).map((t) => (
          <span key={t} className="good">
            {t}
          </span>
        ))}
        {r.drawback &&
          sentences(r.drawback).map((t) => (
            <span key={t} className="bad">
              {t}
            </span>
          ))}
      </span>
      {!r.owned && <span className="rc-unlock">{r.unlock}</span>}
    </button>
  );
}

type RuneFilter = 'all' | string;

/** Free capacity up to this shows one empty card per point; more shows one card with the count, so a big capacity never pushes the hand off its row. */
const EMPTY_CARDS = 3;
/** Past this many cards the hand shows small cards (cost, icon, name; the rest in the tooltip) in two rows, so it fits 1024 wide. */
const HAND_FULL = 5;

/**
 * The runes (asks A31 and A34, round 5 mockup `09-runes`): the equipped set as a hand of cards with the capacity
 * beside it, then the collection as cards, filtered by school, the owned ones first. A click puts a rune on or
 * takes it off; changes are saved at once and apply from the next run.
 */
export function RunesPane({ account }: { account: AccountView }) {
  const { clearRunes } = useActions();
  const [filter, setFilter] = useState<RuneFilter>('all');
  const v = account.runes;
  const all = v.schools.flatMap((s) => s.runes);
  const equipped = v.equipped.map((id) => all.find((r) => r.id === id)).filter((r): r is RuneView => r !== undefined);
  const shown = (filter === 'all' ? all : (v.schools.find((s) => s.id === filter)?.runes ?? [])).filter((r) => !r.equipped);
  const collection = [...shown.filter((r) => r.owned), ...shown.filter((r) => !r.owned)];
  const used = Math.max(0, v.used);
  const free = Math.max(0, v.capacity - used);
  return (
    <div className="pane runes">
      <section className="rhand" aria-label="Equipped">
        <div className="rh-info">
          <span className="rh-ttl">Equipped</span>
          <span className="rcv num">
            <b>{used}</b> / {v.capacity} <span className="sub small">capacity</span>
          </span>
          <Segs value={used} max={Math.max(1, v.capacity)} n={Math.max(1, v.capacity)} color="var(--rift)" />
          {v.nextCapacity && (
            <span className="rh-next sub small">
              <Icon name="up" />
              Level <span className="num">{v.nextCapacity}</span> +1
            </span>
          )}
          <button type="button" className="btn small" aria-disabled={equipped.length === 0} onClick={clearRunes}>
            Clear
          </button>
        </div>
        <div className={`rh-cards ${equipped.length + Math.min(free, EMPTY_CARDS) > HAND_FULL ? 'compact' : ''}`}>
          {equipped.map((r) => (
            <RuneCard key={r.id} r={r} hand />
          ))}
          {free <= EMPTY_CARDS ? (
            Array.from({ length: Math.max(equipped.length === 0 ? 1 : 0, free) }, (_, i) => (
              <span key={`e${i}`} className="rcard empty" aria-hidden="true">
                {equipped.length === 0 && i === 0 && <span className="sub small">Click a rune below to equip it</span>}
              </span>
            ))
          ) : (
            <span className="rcard empty many">
              <span className="rc-free num">{free}</span>
              <span className="sub small">capacity free</span>
              {equipped.length === 0 && <span className="sub small">Click a rune below to equip it</span>}
            </span>
          )}
        </div>
      </section>
      <section className="rcoll" aria-label="Collection">
        <div className="rc-hd">
          <span className="rh-ttl">Collection</span>
          <div className="rc-filters" role="tablist" aria-label="Schools">
            <button type="button" role="tab" aria-selected={filter === 'all'} className={`rc-f ${filter === 'all' ? 'on' : ''}`} onClick={() => setFilter('all')}>
              All
            </button>
            {v.schools.map((sc) => (
              <button
                key={sc.id}
                type="button"
                role="tab"
                aria-selected={filter === sc.id}
                className={`rc-f ${filter === sc.id ? 'on' : ''}`}
                style={{ '--sc': sc.color } as CSSProperties}
                onClick={() => setFilter(sc.id)}
              >
                <i />
                {sc.name}
                <span className="num">
                  {sc.runes.filter((r) => r.owned).length}/{sc.runes.length}
                </span>
              </button>
            ))}
          </div>
          <span className="rc-owned sub small">
            Owned{' '}
            <b className="num">
              {v.owned} / {v.total}
            </b>
          </span>
        </div>
        <div className="rgrid">
          {collection.map((r) => (
            <RuneCard key={r.id} r={r} />
          ))}
        </div>
      </section>
    </div>
  );
}

/** Stars, what prestige needs, what it gives, resets and keeps, and the button that asks for a second press. */
export function PrestigePane({ account }: { account: AccountView }) {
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
  const starRune = RUNES.runes.find((r) => r.unlock.kind === 'prestige' && r.unlock.stars === p.stars + 1)?.name;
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
        <PrestigeCol title="Gain" tone="gain" items={['+1 star', `+${RUNES.capacity.perPrestige} rune capacity`, ...(starRune ? [`Rune: ${starRune}`] : [])]} />
        <PrestigeCol title="Reset" tone="reset" items={['Adventures restart at 1']} />
        <PrestigeCol title="Keep" tone="keep" items={['Level and XP', 'Heroes', 'Runes', 'Records and history']} />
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

/** Lifetime numbers as tiles and a record per Adventure played. */
export function OverviewPane({ account }: { account: AccountView }) {
  const s = account.stats;
  const rate = s.runs > 0 ? Math.round((s.wins / s.runs) * 100) : 0;
  const tiles: { label: string; value: string; sub?: string; icon: string }[] = [
    { label: 'Adventures', value: whole.format(s.runs), sub: `${whole.format(s.wins)} won, ${rate}%`, icon: 'flag' },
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
export function HeroesPane({ account }: { account: AccountView }) {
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
export function HistoryPane({ account }: { account: AccountView }) {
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
