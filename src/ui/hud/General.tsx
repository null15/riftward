import type { GameSpeed } from '@/sim';
import type { EconomyView, NextWaveView } from '@/ui/store';
import { useActions, useSection } from '@/ui/context';
import { armorLabel, armorSentence } from './matchup';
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
      {roster.away.map((hero) => (
        <div
          key={hero.uid}
          className="chip-btn"
          aria-label={`${hero.name}, on an expedition`}
          {...tipProps({
            title: hero.name,
            sub: `Level ${hero.level} · on an expedition`,
            lines: [
              `At ${hero.destination}, ${Math.round(hero.chance * 100)}% chance of success.`,
              `Back on the bench for wave ${hero.returnWave}.`,
              ...(hero.canRecall ? ['The Portal can still call her back before the wave starts.'] : []),
            ],
          })}
        >
          <Portrait heroId={hero.heroId} className="chip away">
            <Icon name="portal" className="away-ic" />
            <span className="lv num">{hero.wavesLeft > 0 ? hero.wavesLeft : '·'}</span>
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

/** A wave's hover: each enemy with its count, wave trait and armour, and the heroes strong against that armour. */
function waveTip(economy: EconomyView, w: NextWaveView) {
  const tag = WAVE_TAG[w.kind];
  return {
    title: `Wave ${w.wave}${tag ? ` · ${tag}` : ''}`,
    lines: w.enemies.map(
      (e) =>
        `${e.count} ${e.name}${e.trait ? ` (${e.trait.name})` : ''}, ${armorLabel(e.armorType, e.armorName)}${e.fromContracts > 0 ? `, ${e.fromContracts} from contracts` : ''}. ${armorSentence(economy, e.armorType)}`,
    ),
  };
}

/**
 * The wave dock under the title at the top of the screen (owner, 2026-12-12, ask A19: "I want to move this UI,
 * start wave etc at the top, you can hover to see detailed info"): the coming wave in one line and the two after it (ask A23; a hover lists each
 * enemy, its group and the heroes who answer it), Start wave or Pause, and the speed.
 */
export function WaveDock() {
  const top = useSection('top');
  const economy = useSection('economy');
  const { send, togglePause } = useActions();
  if (top.phase !== 'prep' && top.phase !== 'combat') return null;
  const prep = top.phase === 'prep';
  const warn = prep && top.fielded === 0 ? 'Place a hero first' : null;
  // Ask A23: the next wave and the two after it. Between waves the first is the coming one; during a wave,
  // the one after it.
  const [next, ...later] = economy.upcoming;
  const tag = next ? WAVE_TAG[next.kind] : null;
  return (
    <div className="dock pe">
      {next && (
        <div className="nw" {...tipProps(waveTip(economy, next))}>
          <span className="nw-lbl">Next</span>
          {tag && <span className="tag">{tag}</span>}
          {next.enemies.slice(0, 3).map((e) => (
            <span key={e.enemyId} className={`nw-e ${e.fromContracts > 0 ? 'deal' : ''}`}>
              <span className="num">{e.count}</span>
              <span className="ell">{e.name}</span>
            </span>
          ))}
          {next.enemies.length > 3 && <span className="nw-more">+{next.enemies.length - 3}</span>}
        </div>
      )}
      {later.map((w) => {
        const laterTag = WAVE_TAG[w.kind];
        const lead = w.enemies.reduce<(typeof w.enemies)[number] | undefined>((best, e) => (best && best.count >= e.count ? best : e), undefined);
        const rest = w.enemies.length - (laterTag ? 0 : 1);
        return (
          <div key={w.wave} className="nw later" {...tipProps(waveTip(economy, w))}>
            <span className="nw-lbl num">W{w.wave}</span>
            {laterTag ? (
              <span className="tag">{laterTag}</span>
            ) : (
              lead && (
                <span className="nw-e">
                  <span className="num">{lead.count}</span>
                  <span className="ell">{lead.name}</span>
                </span>
              )
            )}
            {rest > 0 && <span className="nw-more">+{rest}</span>}
          </div>
        );
      })}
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
    </div>
  );
}
