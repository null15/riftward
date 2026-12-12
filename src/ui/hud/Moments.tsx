import { useEffect, useState, type CSSProperties } from 'react';
import { useActions, useSection } from '@/ui/context';
import { Icon, Portrait, Window, clearTip, figureUrl, figureUrls } from './kit';

/** How long the MVP cut-in stays, entrance and exit included, in wall-clock milliseconds. */
const CUT_IN_MS = 2100;

/** The kind's mark, as on the talent nodes of her card. */
const KIND_ICON = { passive: 'star', active: 'bolt', ultimate: 'crit' } as const;
const KIND_NAME = { passive: 'Passive', active: 'Active', ultimate: 'Ultimate' } as const;
/** The cost an active talent's text opens with (describe.ts): "Cast every 5 s for 20 mana: ". */
const CAST = /^Cast every ([\d.]+) s for ([\d.]+) mana: /;

/** The number a card stamps across its art: "×6" for an action repeated, else the first percentage it names. */
function headline(text: string): string | null {
  const times = /, (\d+) times\./.exec(text);
  if (times) return `×${times[1]}`;
  return /\+?\d+(?:\.\d+)?%/.exec(text)?.[0] ?? null;
}

/**
 * Three talent cards from the hero's own pool, along the bottom so the hero and her range stay in view. Each card is
 * a slanted plate in ink and the hero's colour: an art field patterned by kind (halftone for a passive, speed lines
 * for an active, rays for an ultimate) with the talent's number stamped across it, then its name, kind, cost and
 * text. Her figure stands beside them. The cards deal in once (under 280 ms; still with reduced motion); 1, 2 and 3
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
            const [first = '', ...rest] = card.lines;
            const cast = CAST.exec(first);
            const lines = cast ? [first.slice(cast[0].length), ...rest] : card.lines;
            const big = headline(card.lines.join(' '));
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
                    {big && <span className="big num">{big}</span>}
                    <span className="key">{i + 1}</span>
                  </span>
                  <span className="txt">
                    <span className="kind">
                      <Icon name={KIND_ICON[card.kind]} />
                      {KIND_NAME[card.kind]}
                      {cast && (
                        <>
                          <span className="dot" />
                          <span className="num">{cast[1]} s</span>
                          <span className="dot" />
                          <span className="num">{cast[2]} mana</span>
                        </>
                      )}
                    </span>
                    <span className="nm">{card.name}</span>
                    <span className="lines">
                      {lines.map((line) => (
                        <span key={line} className="line">
                          {line}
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

/** What the last wave did: the MVP, the reward, damage per hero and contract results. */
export function Summary() {
  const summary = useSection('summary');
  const hero = useSection('hero');
  const building = useSection('building');
  const { closeSummary } = useActions();
  // It gives way to anything the player opened.
  if (!summary || hero || building) return null;
  return (
    <Window className="summary" title={`Wave ${summary.wave} cleared`} onClose={closeSummary}>
      {summary.mvp && (
        <div className="mvp">
          <Portrait heroId={summary.mvp.heroId} className="port" />
          <div className="grow">
            <div className="tag">MVP</div>
            <div className="nm ell">{summary.mvp.name}</div>
            <div className="sub small">
              <span className="num">{summary.mvp.damage}</span> damage · <span className="num">{summary.mvp.kills}</span> kills
            </div>
          </div>
        </div>
      )}
      <div className="list">
        <div>
          <span className="sub">Wave reward</span>
          <span className="gold num">{summary.gold}</span>
        </div>
        {summary.leaks > 0 && (
          <div>
            <span className="sub">Got through</span>
            <span className="nm num bad">{summary.leaks}</span>
          </div>
        )}
        {summary.contracts.map((c) => (
          <div key={c.name}>
            <span className="sub">{c.name}</span>
            <span className={`small ${c.success ? 'hot' : 'bad'}`}>{c.success ? c.reward : 'Broken'}</span>
          </div>
        ))}
      </div>
    </Window>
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
