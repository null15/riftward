import { useEffect, useState, type CSSProperties } from 'react';
import { useActions, useSection } from '@/ui/context';
import { Portrait, Window, clearTip, portraitUrl } from './kit';

/** How long the MVP cut-in stays, entrance and exit included, in wall-clock milliseconds. */
const CUT_IN_MS = 1900;

/** Three talent cards from the hero's own pool, in a strip along the bottom so the hero and her range stay in view. */
export function TalentPick() {
  const pick = useSection('talentPick');
  const { send, closeTalent } = useActions();
  if (!pick) return null;
  const title = `${pick.ultimate ? 'Ultimate' : 'Talent'} for ${pick.heroName}${pick.more > 0 ? ` · ${pick.more} more waiting` : ''}`;
  return (
    <Window className="pick" title={title} onClose={closeTalent}>
      {pick.cards.map((card) => (
        <button
          key={card.id}
          type="button"
          className="tcard"
          onClick={() => {
            clearTip();
            send({ type: 'pickTalent', heroUid: pick.heroUid, slot: pick.slot, talentId: card.id });
          }}
        >
          <span className="nm">{card.name}</span>
          <span className={`kind ${card.kind}`}>{card.kind}</span>
          <span className="lines">
            {card.lines.map((line) => (
              <span key={line} style={{ display: 'block' }}>
                {line}
              </span>
            ))}
          </span>
        </button>
      ))}
    </Window>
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
 * The MVP cut-in: when a wave is cleared, a slanted band crosses the middle of the screen with the best hero's
 * portrait, name and numbers, then leaves. It plays once per wave, never takes a click (the band lets the pointer
 * through) and runs on CSS animations, so React renders it twice: on and off. Reduced motion shows it still.
 */
export function MvpCutIn() {
  const summary = useSection('summary');
  const wave = summary?.mvp ? summary.wave : null;
  const [shown, setShown] = useState<number | null>(null);
  useEffect(() => {
    if (wave === null) return;
    setShown(wave);
    const timer = window.setTimeout(() => setShown(null), CUT_IN_MS);
    return () => window.clearTimeout(timer);
  }, [wave]);
  const mvp = summary?.mvp;
  if (!mvp || shown === null || shown !== summary.wave) return null;
  const art = portraitUrl(mvp.heroId);
  return (
    <div className="cutin" key={shown} style={{ '--hc': mvp.color } as CSSProperties} aria-live="polite">
      <div className="band">
        <div className="speed" />
      </div>
      {art && (
        <div className="art">
          <img src={art} alt="" draggable={false} />
        </div>
      )}
      <div className="text">
        <div className="tag">MVP · Wave {summary.wave}</div>
        <div className="who">{mvp.name}</div>
        <div className="what">
          {mvp.title} · <span className="num">{mvp.damage.toLocaleString('en-US')}</span> damage · <span className="num">{mvp.kills}</span>{' '}
          {mvp.kills === 1 ? 'kill' : 'kills'}
        </div>
      </div>
    </div>
  );
}
