import type { GameSpeed } from '@/sim';
import type { EconomyView, NextWaveView, TipLine, WaveEnemyView } from '@/ui/store';
import { useActions, useSection } from '@/ui/context';
import { armorLabel } from './matchup';
import { EnemyIcon, Icon, Portrait, tipProps, type TipContent } from './kit';

/**
 * The column of portraits on the left edge: the Builder first (it stands off screen in the opening view, so
 * this is how a new player finds it), then every owned hero. A click selects; a benched hero is then placed.
 */
export function Roster() {
  const roster = useSection('roster');
  const builder = useSection('builder');
  const { select, selectBuilder } = useActions();
  return (
    <div className="roster pe">
      <button
        type="button"
        className="chip-btn builder-chip"
        onClick={() => selectBuilder(true)}
        aria-label="Builder"
        {...tipProps({ title: 'Builder', sub: 'Focus fire', lines: ['Your unit on the field. Click to select it and look at it.'] })}
      >
        <div className={`medal chip ${builder.selected ? 'placing' : ''}`}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="5" r="3" />
            <path d="M12 8v7M12 10l-5 3.5M12 10l5 3.5M12 15l-4 6.5M12 15l4 6.5" />
          </svg>
        </div>
      </button>
      {roster.heroes.map((hero) => (
        <button
          key={hero.uid}
          type="button"
          className="chip-btn"
          onClick={() => select(hero.uid)}
          aria-label={hero.name}
          {...tipProps({
            title: hero.name,
            sub: `Level ${hero.level}${hero.onField ? (hero.progress !== null ? `, unfinished ${Math.floor(hero.progress * 100)}%` : '') : ', on the bench'}`,
            lines: [
              hero.talentReady ? 'A talent is waiting.' : '',
              hero.onField ? '' : 'Click, then click any grass cell to place her.',
              hero.progress !== null ? 'Right-click her on the field to send the Builder.' : '',
            ].filter(Boolean),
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
      ))}
      {roster.away.map((hero) => (
        <div
          key={hero.uid}
          className="chip-btn"
          aria-label={`${hero.name}, on an expedition`}
          {...tipProps({
            title: hero.name,
            sub: `Level ${hero.level}, on an expedition`,
            lines: [
              `At ${hero.destination}, ${Math.round(hero.chance * 100)}% chance of success.`,
              `Back on the bench for wave ${hero.returnWave}.`,
              ...(hero.canRecall ? ['The Portal can still call her back before the wave starts.'] : []),
            ],
          })}
        >
          <Portrait heroId={hero.heroId} className="chip away">
            <Icon name="portal" className="away-ic" />
            <span className="lv num">{hero.wavesLeft > 0 ? hero.wavesLeft : 0}</span>
          </Portrait>
        </div>
      ))}
    </div>
  );
}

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
    label: `${e.count} ${e.name}${e.trait ? ` (${e.trait.name})` : ''}`,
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

/** One enemy kind in a wave: its icon and count, with its name when there is room. */
function WaveFoe({ e, named }: { e: WaveEnemyView; named: boolean }) {
  return (
    <span className={`wf ${e.fromContracts > 0 ? 'deal' : ''}`}>
      <EnemyIcon enemyId={e.enemyId} name={e.name} pact={e.fromContracts > 0} />
      <span className="num">{e.count}</span>
      {named && <span className="wf-nm ell">{e.name}</span>}
    </span>
  );
}

/**
 * The wave band under the title (asks A19, A23 and A45: "put start wave in center below wave 1 of 25 ... current
 * wave left side and wave about to come on right side, icons"): on the left the wave about to start, or the one
 * running, with each enemy's icon, count and name; Start wave or Pause and the speed in the centre; on the right
 * the next two waves as icons. A hover on either side lists each enemy and the heroes who answer it.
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
            {!prep && (
              <span className="wb-left" {...tipProps({ title: 'Enemies left', lines: ['On the road and still to come out of the rift.'] })}>
                <span className="num">{top.enemiesLeft}</span> left
              </span>
            )}
          </div>
        )}
      </div>
      <div className="go">
        {prep ? (
          <button type="button" className="btn start" disabled={warn !== null} onClick={() => send({ type: 'startWave' })} {...tipProps(warn ? { title: warn } : null)}>
            <span className="k wide">Space</span>
            <span>Start wave</span>
          </button>
        ) : (
          <button type="button" className={`btn start ${top.paused ? 'on' : ''}`} onClick={togglePause}>
            <span className="k wide">Space</span>
            <span>{top.paused ? 'Resume' : 'Pause'}</span>
          </button>
        )}
        <button
          type="button"
          className="sq speed"
          onClick={() => send({ type: 'setSpeed', speed: NEXT_SPEED[top.speed] })}
          {...tipProps({ title: 'Game speed', lines: ['Keys 1, 2 and 3.'] })}
        >
          <span className="n num">{top.speed}×</span>
        </button>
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
