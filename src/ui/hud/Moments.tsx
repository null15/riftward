import { useEffect, useState, type CSSProperties } from 'react';
import { useActions, useSection } from '@/ui/context';
import { Icon, Rich, clearTip, figureUrl, figureUrls } from './kit';

/** How long the MVP cut-in stays, entrance and exit included, in wall-clock milliseconds. */
const CUT_IN_MS = 2100;

/** The kind's mark, as on the talent nodes of her card. */
const KIND_ICON = { passive: 'star', active: 'bolt', ultimate: 'crit' } as const;
const KIND_NAME = { passive: 'Passive', active: 'Active', ultimate: 'Ultimate' } as const;
/** A chance, cost or cooldown without trailing zeros: 0.25 to "25%", 5 to "5". */
const short = (x: number): string => String(Math.round(x * 10) / 10);

/**
 * Three talent cards from the hero's own pool, along the bottom so the hero and her range stay in view. Each card is
 * a slanted plate in ink and the hero's colour: an art field patterned by kind (halftone for a passive, speed lines
 * for an active, rays for an ultimate) stamped with when the talent acts ("Every 3rd hit", "Cast") and chips for its
 * mana, cooldown and chance (ask A10), then its kind in its colour, its name and its text with the numbers coloured. Her figure stands beside them. The cards deal in once (under 280 ms; still with reduced motion); 1, 2 and 3
 * pick while they are open (game.ts).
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
        <div className="head">
          <div className="grow">
            <div className="tag">
              {pick.ultimate ? 'Ultimate' : 'Talent'} <span className="dot" /> Level {pick.heroLevel}
            </div>
            <div className="who">{pick.heroName}</div>
          </div>
          {pick.more > 0 && <div className="more">{pick.more} more waiting</div>}
          <button type="button" className="x pe" aria-label="Close" onClick={closeTalent} />
        </div>
        <div className="cards">
          {pick.cards.map((card, i) => {
            return (
              <button
                key={card.id}
                type="button"
                className={`tcard pe k-${card.kind}`}
                style={{ '--i': i } as CSSProperties}
                onClick={() => {
                  clearTip();
                  send({ type: 'pickTalent', heroUid: pick.heroUid, slot: pick.slot, talentId: card.id });
                }}
              >
                <span className="in">
                  <span className="field">
                    <span className="pattern" />
                    <span className="key">{i + 1}</span>
                    <span className="chips">
                      {card.mana !== null && (
                        <span className="chip c-mana">
                          <Icon name="mana" />
                          {short(card.mana)} mana
                        </span>
                      )}
                      {card.cooldown !== null && (
                        <span className="chip c-cd">
                          <Icon name="reroll" />
                          {short(card.cooldown)} s cooldown
                        </span>
                      )}
                      {card.chance !== null && <span className="chip c-chance">{short(card.chance * 100)}% chance</span>}
                    </span>
                    <span className={`when ${card.when.length > 11 ? 'long' : ''}`}>{card.when}</span>
                  </span>
                  <span className="txt">
                    <span className="kind">
                      <Icon name={KIND_ICON[card.kind]} />
                      {KIND_NAME[card.kind]}
                    </span>
                    <span className="nm">{card.name}</span>
                    <span className="lines">
                      {card.text.map((line) => (
                        <span key={line} className="line">
                          <Rich text={line} />
                        </span>
                      ))}
                    </span>
                  </span>
                </span>
              </button>
            );
          })}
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
          MVP <span className="dot" /> Wave {summary.wave}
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
