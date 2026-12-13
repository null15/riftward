import type { GameSpeed } from '@/sim';
import type { EconomyView, NextWaveView, TipLine, WaveEnemyView } from '@/ui/store';
import { useActions, useSection } from '@/ui/context';
import { armorLabel } from './matchup';
import { EnemyIcon, Icon, Portrait, tipProps, type TipContent } from './kit';

/** While a hero waits for a tile, one short line says what to do (no card: owner, 2026-12-12). */
export function PlacingPrompt() {
  const roster = useSection('roster');
  const hero = roster.heroes.find((h) => h.uid === roster.placingUid);
  if (!hero) return null;
  return (
    <div className="plate placing-tip" role="status">
      <Portrait heroId={hero.heroId} className="chip" />
      <div>
        <div className="cap">{hero.onField ? 'Move' : 'Place'} {hero.name}</div>
        <div className="sub">{hero.onField ? 'Click a lit cell to move her there.' : 'Click any lit grass cell. Esc keeps her on the bench.'}</div>
      </div>
    </div>
  );
}

/** Heroes picked with a drag box: their portraits; a click narrows the selection to one. */
export function GroupPanel() {
  const roster = useSection('roster');
  const { select } = useActions();
  const group = roster.heroes.filter((h) => roster.groupUids.includes(h.uid));
  if (group.length < 2) return null;
  return (
    <div className="plate pe group-panel" role="group" aria-label={`${group.length} heroes selected`}>
      <div className="sub">
        <span className="num">{group.length}</span> heroes selected
      </div>
      <div className="row-chips">
        {group.map((hero) => (
          <button
            key={hero.uid}
            type="button"
            className="chip-btn"
            aria-label={hero.name}
            onClick={() => select(hero.uid)}
            {...tipProps({ title: hero.name, sub: `Level ${hero.level}`, lines: ['Click to select only her.'] })}
          >
            <Portrait heroId={hero.heroId} className="chip">
              <span className="lv num">{hero.level}</span>
            </Portrait>
          </button>
        ))}
      </div>
    </div>
  );
}

const NEXT_SPEED: Record<GameSpeed, GameSpeed> = { 1: 2, 2: 3, 3: 1 };
const WAVE_TAG = { normal: null, elite: 'Elite', boss: 'Boss', final: 'Final boss' } as const;

/** A wave's hover (ask A50): each enemy as a labelled row (count and name, its armour), then who answers each armour. */
function waveTip(economy: EconomyView, w: NextWaveView): TipContent {
  const tag = WAVE_TAG[w.kind];
  const lines: TipLine[] = w.enemies.map((e) => ({
    label: `${e.left === null ? e.count : `${e.left} of ${e.count}`} ${e.name}${e.trait ? ` (${e.trait.name})` : ''}`,
    value: armorLabel(e.armorType, e.armorName),
    tone: e.fromContracts > 0 ? ('accent' as const) : undefined,
  }));
  const armours = [...new Map(w.enemies.map((e) => [e.armorType, e])).values()];
  const answers = armours.flatMap((e): TipLine[] => {
    const names = economy.matchups.filter((m) => m.strong.some((s) => s.armorType === e.armorType)).map((m) => m.heroName);
    return names.length > 0 ? [{ label: armorLabel(e.armorType, e.armorName), value: names.join(', '), tone: 'good' }] : [];
  });
  if (answers.length > 0) lines.push({ section: 'Strong against it' }, ...answers);
  const pact = w.enemies.reduce((n, e) => n + e.fromContracts, 0);
  if (pact > 0) lines.push({ hint: `${pact} from signed contracts.` });
  return { title: `Wave ${w.wave}`, sub: tag || undefined, lines };
}

/**
 * One enemy kind in a wave: its icon and count, with its name when there is room. While the wave runs (round 5
 * mockup 08) the count is how many are left, a check once none are, and an elite or boss on the road shows a
 * health bar under its icon.
 */
function WaveFoe({ e, named }: { e: WaveEnemyView; named: boolean }) {
  const done = e.left === 0;
  return (
    <span className={`wf ${e.fromContracts > 0 ? 'deal' : ''} ${done ? 'done' : ''}`}>
      <span className="wf-ico">
        <EnemyIcon enemyId={e.enemyId} name={e.name} pact={e.fromContracts > 0} />
        {e.hp !== null && (
          <span className="wf-hp">
            <i style={{ width: `${Math.max(0, Math.min(1, e.hp)) * 100}%` }} />
          </span>
        )}
      </span>
      {done ? <Icon name="check" className="wf-check" /> : <span className="num">{e.left ?? e.count}</span>}
      {named && <span className="wf-nm ell">{e.name}</span>}
    </span>
  );
}

const SPEEDS: readonly GameSpeed[] = [1, 2, 3];

/**
 * The wave band under the title (asks A19, A23 and A45: "put start wave in center below wave 1 of 25 ... current
 * wave left side and wave about to come on right side, icons"): on the left the wave about to start, or the one
 * running, with each enemy's icon, count and name; Start wave and the speed in the centre, or while the wave runs
 * (round 5 mockup 08) Pause and one button per speed; on the right the next two waves as icons. A hover on either
 * side lists each enemy and the heroes who answer it.
 */
export function WaveDock() {
  const top = useSection('top');
  const economy = useSection('economy');
  const { send, togglePause } = useActions();
  if (top.phase !== 'prep' && top.phase !== 'combat') return null;
  const prep = top.phase === 'prep';
  const warn = prep && top.fielded === 0 ? 'Place a hero first' : null;
  const now = economy.nextWave;
  const later = economy.upcoming.filter((w) => w.wave !== now?.wave).slice(0, 2);
  const tag = now ? WAVE_TAG[now.kind] : null;
  return (
    <div className="dock pe">
      <div className="wb-side now">
        {now && (
          <div className="wb" {...tipProps(waveTip(economy, now))}>
            <span className="wb-lbl">{prep ? 'Coming' : 'Now'}</span>
            {tag && <span className="tag">{tag}</span>}
            {now.enemies.slice(0, 3).map((e) => (
              <WaveFoe key={e.enemyId} e={e} named={now.enemies.length <= 2} />
            ))}
            {now.enemies.length > 3 && <span className="nw-more">+{now.enemies.length - 3}</span>}
          </div>
        )}
      </div>
      <div className="go">
        {prep ? (
          <>
            <button type="button" className="btn start" disabled={warn !== null} onClick={() => send({ type: 'startWave' })} {...tipProps(warn ? { title: warn } : null)}>
              <span className="k wide">Space</span>
              <span>Start wave</span>
            </button>
            <button
              type="button"
              className="sq speed"
              onClick={() => send({ type: 'setSpeed', speed: NEXT_SPEED[top.speed] })}
              {...tipProps({ title: 'Game speed', lines: ['Keys 1, 2 and 3.'] })}
            >
              <span className="n num">{top.speed}×</span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className={`sq pause ${top.paused ? 'on' : ''}`}
              aria-label={top.paused ? 'Resume' : 'Pause'}
              onClick={togglePause}
              {...tipProps({ title: top.paused ? 'Resume' : 'Pause', lines: ['Space.'] })}
            >
              <Icon name={top.paused ? 'play' : 'pause'} />
            </button>
            {SPEEDS.map((n) => (
              <button
                key={n}
                type="button"
                className={`sq speed ${top.speed === n ? 'on' : ''}`}
                aria-pressed={top.speed === n}
                onClick={() => send({ type: 'setSpeed', speed: n })}
                {...tipProps({ title: `Speed ${n}×`, lines: [`Key ${n}.`] })}
              >
                <span className="n num">{n}×</span>
              </button>
            ))}
          </>
        )}
      </div>
      <div className="wb-side next">
        {later.map((w) => {
          const laterTag = WAVE_TAG[w.kind];
          return (
            <div key={w.wave} className="wb later" {...tipProps(waveTip(economy, w))}>
              <span className="wb-lbl num">W{w.wave}</span>
              {laterTag && <span className="tag">{laterTag}</span>}
              {w.enemies.slice(0, 3).map((e) => (
                <WaveFoe key={e.enemyId} e={e} named={false} />
              ))}
              {w.enemies.length > 3 && <span className="nw-more">+{w.enemies.length - 3}</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
