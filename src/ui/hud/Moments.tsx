import { useActions, useSection } from '@/ui/context';
import { Portrait, Window, clearTip } from './kit';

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
