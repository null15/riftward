import { useEffect, useState, type CSSProperties } from 'react';
import { useActions, useSection } from '@/ui/context';
import { Icon, Rich, clearTip, figureUrl, figureUrls } from './kit';
import { ATTRIBUTE_NAME } from './matchup';

/** How long the MVP cut-in stays, entrance and exit included, in wall-clock milliseconds. */
const CUT_IN_MS = 2100;

/** The kind's mark, as on the talent nodes of her card. */
const KIND_ICON = { passive: 'star', active: 'bolt', ultimate: 'crit' } as const;
const KIND_NAME = { passive: 'Passive', active: 'Active', ultimate: 'Ultimate' } as const;
/** A chance, cost or cooldown without trailing zeros: 0.25 to "25%", 5 to "5". */
const short = (x: number): string => String(Math.round(x * 10) / 10);

/**
 * The talent pick (ask A53, round 5 mockup `07-talent`): her figure on the left and one plate. Its header names
 * her, her main attribute in its colour and her class, and which talent this is. Three straight cards follow, each
 * with its key, its kind's mark on a field patterned by kind, its name, its kind and when it acts, the stats it
 * changes as before and after on her, what else it does, and chips for its mana, cooldown and chance. Her talent
 * path runs along the bottom with Later (Esc). 1, 2 and 3 pick (game.ts). Motion is transform and opacity only.
 */
export function TalentPick() {
  const pick = useSection('talentPick');
  const { send, closeTalent } = useActions();
  if (!pick) return null;
  const art = figureUrl(pick.heroId);
  const label = `${pick.ultimate ? 'Ultimate' : 'Talent'} for ${pick.heroName}`;
  return (
    <section
      className={`pick ${pick.ultimate ? 'ult' : ''} ${art ? 'with-art' : ''}`}
      key={`${pick.heroUid}:${pick.slot}`}
      style={{ '--hc': pick.color } as CSSProperties}
      aria-label={label}
    >
      <div className="scrim" />
      <div className="stage">
        {art && <img className="fig" src={art} alt="" draggable={false} />}
        <div className="plate pk-plate pe">
          <div className="pk-head">
            <span className="who">{pick.heroName.split(' ')[0]}</span>
            <span className={`pk-attr tone-${pick.primary}`}>
              <Icon name={`a-${pick.primary}`} />
              {ATTRIBUTE_NAME[pick.primary]}
            </span>
            <span className="pk-cls ell">{pick.title}</span>
            <span className="grow" />
            {pick.more > 0 && <span className="more">{pick.more} more waiting</span>}
            <span className="pk-badge">
              <Icon name={pick.ultimate ? 'crit' : 'star'} />
              {pick.ultimate ? 'Ultimate' : `Level ${pick.path[pick.slot]?.level ?? pick.heroLevel} talent`}
            </span>
          </div>
          <div className="cards">
            {pick.cards.map((card, i) => (
              <button
                key={card.id}
                type="button"
                className={`tcard k-${card.kind}`}
                style={{ '--i': i } as CSSProperties}
                aria-label={`${i + 1}: ${card.name}`}
                onClick={() => {
                  clearTip();
                  send({ type: 'pickTalent', heroUid: pick.heroUid, slot: pick.slot, talentId: card.id });
                }}
              >
                <span className="field">
                  <span className="pattern" />
                  <Icon name={KIND_ICON[card.kind]} className="mark" />
                  <span className="key">{i + 1}</span>
                </span>
                <span className="nm">{card.name}</span>
                <span className="pk-when">
                  <span className="kind">{KIND_NAME[card.kind]}</span>
                  <span className="ell">{card.when}</span>
                </span>
                {card.stats.length > 0 && (
                  <span className="pk-stats">
                    {card.stats.map((st) => (
                      <span key={`${st.label}${st.seconds ?? ''}`} className="pk-st">
                        <Icon name={st.icon} />
                        <span className="ell">{st.label}</span>
                        <span className="num pk-ba">
                          {st.before}
                          <Icon name="arrow" className="to" />
                          <b>{st.after}</b>
                        </span>
                      </span>
                    ))}
                  </span>
                )}
                {card.text.length > 0 && (
                  <span className="lines">
                    {card.text.map((line) => (
                      <span key={line} className="line">
                        <Rich text={line} />
                      </span>
                    ))}
                  </span>
                )}
                <span className="chips">
                  {card.mana !== null && (
                    <span className="chip c-mana">
                      <Icon name="mana" />
                      {short(card.mana)}
                    </span>
                  )}
                  {card.cooldown !== null && (
                    <span className="chip c-cd">
                      <Icon name="hourglass" />
                      {short(card.cooldown)} s
                    </span>
                  )}
                  {card.chance !== null && <span className="chip c-chance">{short(card.chance * 100)}%</span>}
                  {card.stats.some((st) => st.seconds !== null) && (
                    <span className="chip c-dur">
                      <Icon name="up" />
                      {short(card.stats.find((st) => st.seconds !== null)!.seconds!)} s
                    </span>
                  )}
                </span>
              </button>
            ))}
          </div>
          <div className="pk-path">
            {pick.path.map((node, i) => (
              <span key={node.level} className={`pk-node ${node.state} ${node.ultimate ? 'ult' : ''}`}>
                {i > 0 && <span className={`pk-line ${node.state === 'picked' || node.state === 'now' ? 'on' : ''}`} />}
                <span className="pk-dot" title={node.name ?? undefined}>
                  <span className="lv num">{node.level}</span>
                  {node.state === 'picked' ? <Icon name={KIND_ICON[node.kind ?? 'passive']} /> : node.state === 'now' ? '?' : node.state === 'waiting' ? <Icon name="star" /> : <Icon name="lock" />}
                </span>
                {node.ultimate && <span className="pk-ult">Ultimate</span>}
              </span>
            ))}
            <button type="button" className="btn pk-later" onClick={closeTalent}>
              <span className="k">Esc</span>
              Later
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * The MVP cut-in: when a wave is cleared, a graphite band slides across the upper middle of the screen and the best
 * hero's transparent portrait rises out of it beside her name and numbers, then both leave. It plays once per wave,
 * never takes a click and runs on CSS animations, so React renders it twice: on and off. Reduced motion shows it
 * still. A hero without a portrait yet gets the band and the text only.
 */
export function MvpCutIn() {
  const summary = useSection('summary');
  const wave = summary?.mvp ? summary.wave : null;
  const [shown, setShown] = useState<number | null>(null);
  useEffect(() => {
    // Decode every portrait up front, so the first cut-in never shows an empty frame while its picture loads.
    for (const url of figureUrls()) {
      const img = new Image();
      img.src = url;
      void img.decode().catch(() => undefined);
    }
  }, []);
  useEffect(() => {
    if (wave === null) return;
    setShown(wave);
    const timer = window.setTimeout(() => setShown(null), CUT_IN_MS);
    return () => window.clearTimeout(timer);
  }, [wave]);
  const mvp = summary?.mvp;
  if (!mvp || shown === null || shown !== summary.wave) return null;
  const art = figureUrl(mvp.heroId);
  return (
    <div className={`cutin ${art ? 'with-art' : ''}`} key={shown} style={{ '--hc': mvp.color } as CSSProperties} aria-live="polite">
      <div className="band" />
      {art && <img className="fig" src={art} alt="" draggable={false} />}
      <div className="text">
        <div className="tag">
          MVP of wave {summary.wave}
        </div>
        <div className="who">{mvp.name}</div>
        <div className="what">
          <span className="cls">{mvp.title}</span>
          <span className="stat">
            <span className="num">{mvp.damage.toLocaleString('en-US')}</span> damage
          </span>
          <span className="stat">
            <span className="num">{mvp.kills}</span> {mvp.kills === 1 ? 'kill' : 'kills'}
          </span>
        </div>
      </div>
    </div>
  );
}
