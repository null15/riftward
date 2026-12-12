import type { GameSpeed } from '@/sim';
import { useActions, useSection } from '@/ui/context';
import { armorSentence } from './matchup';
import { Icon, Portrait, tipProps } from './kit';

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
            sub: `Level ${hero.level}${hero.onField ? (hero.progress !== null ? ` · unfinished, ${Math.floor(hero.progress * 100)}%` : '') : ' · on the bench'}`,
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

/**
 * Between waves, what the next wave brings, just above Start wave: each enemy
 * with its count, and on hover its armour type and the heroes who beat it.
 */
export function NextWave() {
  const top = useSection('top');
  const economy = useSection('economy');
  const roster = useSection('roster');
  const next = economy.nextWave;
  // The placing prompt takes the same spot while a hero waits for a cell.
  if (top.phase !== 'prep' || !next || roster.placingUid !== null) return null;
  const tag = WAVE_TAG[next.kind];
  return (
    <div className="plate pe nextwave">
      <span className="cap">
        Wave <span className="num">{next.wave}</span>
      </span>
      {tag && <span className="tag">{tag}</span>}
      {next.enemies.map((e) => (
        <span
          key={`${e.enemyId}:${e.trait?.id ?? ''}`}
          className={`nw-e ${e.fromContracts > 0 ? 'deal' : ''}`}
          {...tipProps({
            title: e.name,
            sub: `${e.armorName} armour`,
            lines: [
              ...(e.trait ? [`${e.trait.name}: ${e.trait.description}`] : []),
              armorSentence(economy, e.armorType),
              ...(e.fromContracts > 0 ? [`${e.fromContracts} of the ${e.count} come from signed portal contracts.`] : []),
            ],
          })}
        >
          <span className="num">{e.count}</span>
          <span className="ell">{e.name}</span>
        </span>
      ))}
    </div>
  );
}

/** Start wave and speed between waves; pause and speed during a wave. */
export function Go() {
  const top = useSection('top');
  const { send, togglePause } = useActions();
  if (top.phase !== 'prep' && top.phase !== 'combat') return null;
  const prep = top.phase === 'prep';
  const warn = prep && top.fielded === 0 ? 'Place a hero first' : null;
  return (
    <div className="go pe">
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
  );
}
