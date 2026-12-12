import { useActions, useSection } from '@/ui/context';
import { Icon, tipProps } from './kit';

const KIND_LINE: Record<string, string> = { elite: 'An elite joins this wave', boss: 'Boss wave', final: 'The final boss' };

/**
 * One row across the top, in every mode: the place and Adventure tier, talents
 * waiting, the wave, then gold, lives, enemies left and contracts signed, and
 * the menu.
 */
export function TopBar() {
  const top = useSection('top');
  const { command } = useSection('economy');
  const { setMenu, openBuilding } = useActions();
  const kindLine = KIND_LINE[top.waveKind];
  const lowLives = top.baseHp <= top.maxBaseHp / 4;
  return (
    <>
      <div className="topfade" />
      <div className="tb">
        <div className="tb-left">
          <div className="tb-place">
            <div className="medal emblem">
              <Icon name="crest" />
            </div>
            <div className="ell">
              <div className="cap ell">{top.mapName}</div>
              <div className="sub">
                Adventure <span className="num">{top.tier}</span>
              </div>
            </div>
          </div>
          <div className="tb-badges pe">
            <div
              className="pennant"
              {...tipProps({
                title: `Adventure ${top.tier}`,
                lines: top.affixes.length ? top.affixes.map((a) => `${a.name}: ${a.description}`) : ['No affixes on this tier.'],
              })}
            >
              <svg viewBox="0 0 36 46" aria-hidden="true">
                <path className="p-body" d="M2 2h32v30L18 44 2 32z" />
                <path className="p-line" d="M5 5h26v25L18 40 5 30z" />
              </svg>
              <span className="cap num">{top.tier}</span>
            </div>
            {top.talentsWaiting > 0 && (
              <div className="hexb" {...tipProps({ title: 'Talents waiting', lines: ['Select a hero with a star to pick her talent.'] })}>
                <svg viewBox="0 0 46 46" aria-hidden="true">
                  <path className="h-body" d="M23 3l17 10v20L23 43 6 33V13z" />
                  <path className="h-line" d="M23 8l13 7.5v15L23 38 10 30.5v-15z" />
                </svg>
                <span className="cap num">{top.talentsWaiting}</span>
                <Icon name="star" className="star" />
              </div>
            )}
          </div>
        </div>

        <div className={`tb-title ${top.waveKind === 'boss' || top.waveKind === 'final' ? 'boss' : ''}`}>
          <span className="cap title">
            Wave <span className="num">{top.wave}</span> of <span className="num">{top.totalWaves}</span>
          </span>
          {kindLine && <span className="sub">{kindLine}</span>}
        </div>

        <div className="tb-right">
          <div className="tb-res pe">
            <div className="res r-gold" {...tipProps({ title: 'Gold', lines: ['Hire heroes at the Tavern and buy items at the Armoury.'] })}>
              <Icon name="coins" />
              <span className="n num">{top.gold}</span>
            </div>
            <div className={`res r-life ${lowLives ? 'low' : ''}`} {...tipProps({ title: 'Lives', lines: [`${top.baseHp} of ${top.maxBaseHp}. Every enemy that reaches the core costs lives.`] })}>
              <Icon name="heart" />
              <span className="n num">{top.baseHp}</span>
            </div>
            <div className="res r-foe" {...tipProps({ title: top.phase === 'prep' ? 'Enemies in the next wave' : 'Enemies left in this wave' })}>
              <Icon name="slime" />
              <span className="n num">{top.enemiesLeft}</span>
            </div>
            <button
              type="button"
              className="res r-cmd"
              onClick={() => openBuilding('tavern')}
              {...tipProps({
                title: 'Command',
                lines: [
                  `${command.used} of ${command.cap} heroes on the field. Heroes past that wait on the bench.`,
                  command.nextPrice === null ? 'At its maximum.' : `Buy more at the Tavern: the next costs ${command.nextPrice} gold.`,
                ],
              })}
            >
              <Icon name="flag" />
              <span className="n num">
                {command.used}/{command.cap}
              </span>
            </button>
            <button
              type="button"
              className="res r-deal"
              onClick={() => openBuilding('portal')}
              {...tipProps({ title: 'Portal contracts', lines: [`${top.contractsSigned} of ${top.contractsMax} signed for the next wave.`] })}
            >
              <Icon name="portal" />
              <span className="n num">
                {top.contractsSigned}/{top.contractsMax}
              </span>
            </button>
          </div>
          <button type="button" className="sq menu pe" aria-label="Menu" onClick={() => setMenu(true)}>
            <Icon name="menu" />
          </button>
        </div>
      </div>
      {top.notice && <div className="notice">{top.notice}</div>}
    </>
  );
}
