import { useActions, useSection } from '@/ui/context';
import { Window, tipProps } from './kit';

/**
 * The Builder's window: what it is finishing, the standing focus-fire order and the button that arms a new
 * one. It sits where a building window goes. Owner, 2026-12-12: "Builder should have the focus fire ability.
 * All towers focus the unit the builder focus fire on"; "Builder should be able to move".
 */
export function BuilderCard() {
  const builder = useSection('builder');
  const { send, select, aimFocus } = useActions();
  if (!builder.selected) return null;
  return (
    <Window className="win builder-card" title="Builder" onClose={() => select(null)}>
      <p className="blurb">Your unit on the field. It finishes new heroes and gives the heroes their orders.</p>
      <div
        className="well b-order"
        {...tipProps({
          title: 'Finish',
          lines: [
            'A new hero fights once the Builder has finished her. Placing a hero sends it at once.',
            'Right-click an unfinished hero to send it there. Right-click the ground to walk it there.',
          ],
        })}
      >
        <span className="sub">Finish</span>
        <span className={`nm ${builder.job ? '' : 'none'}`}>
          {builder.job ? `${builder.job.name} ${Math.floor(builder.job.progress * 100)}%` : 'Idle'}
        </span>
      </div>
      {builder.waiting.length > 0 && (
        <div className="b-wait sub ell" {...tipProps({ title: 'Waiting for the Builder', lines: ['Right-click one of them to send the Builder.'] })}>
          Waiting: {builder.waiting.join(', ')}
        </div>
      )}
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
