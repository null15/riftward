import { useActions, useSection } from '@/ui/context';
import { Window, tipProps } from './kit';

/**
 * The Builder's window: the standing focus-fire order and the button that arms a new one. It sits where a
 * building window goes. Owner, 2026-12-12: "Builder should have the focus fire ability. All towers focus the
 * unit the builder focus fire on."
 */
export function BuilderCard() {
  const builder = useSection('builder');
  const { send, select, aimFocus } = useActions();
  if (!builder.selected) return null;
  return (
    <Window className="win builder-card" title="Builder" onClose={() => select(null)}>
      <p className="blurb">Your unit on the field. It gives the heroes their orders.</p>
      <div className="well b-order">
        <span className="sub">Focus fire</span>
        <span className={`nm ${builder.focus ? '' : 'none'}`}>{builder.focus ?? 'No order'}</span>
      </div>
      <div className="ft">
        <button
          type="button"
          className={`btn ${builder.targeting ? 'on' : ''}`}
          onClick={() => aimFocus(!builder.targeting)}
          {...tipProps({
            title: 'Focus fire',
            lines: ['Then click an enemy: every hero attacks it first while it is in range.', 'Right-click an enemy does the same at any time.'],
          })}
        >
          <span className="k">F</span>
          <span>Focus fire</span>
        </button>
        <button
          type="button"
          className="btn"
          disabled={builder.focus === null}
          onClick={() => send({ type: 'setFocus', enemyId: null })}
          {...tipProps({ title: 'Clear the order', lines: ['Heroes go back to the enemy furthest along the road.'] })}
        >
          <span>Clear</span>
        </button>
      </div>
    </Window>
  );
}

/** While focus fire is armed: what the next click does. */
export function TargetPrompt() {
  const builder = useSection('builder');
  if (!builder.targeting) return null;
  return (
    <div className="plate target-tip" role="status">
      <div className="cap">Focus fire</div>
      <div className="sub">Click an enemy. Esc cancels.</div>
    </div>
  );
}
