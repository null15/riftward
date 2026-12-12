import { useActions, useSection } from '@/ui/context';
import { Window, tipProps } from './kit';

/**
 * The enemy the player clicked: health, the numbers that decide how hard it is to kill, what makes it
 * special and what is on it right now. It sits where a building window goes and closes with its enemy.
 */
export function EnemyCard() {
  const enemy = useSection('enemy');
  const { send, inspect } = useActions();
  if (!enemy) return null;
  const share = enemy.maxHp > 0 ? Math.min(1, enemy.hp / enemy.maxHp) : 0;
  return (
    <Window className="win enemy-card" title={enemy.name} onClose={() => inspect(null)}>
      <div className="e-hd">
        <span className="e-dot" style={{ background: enemy.color }} />
        <span className="sub">{enemy.kind}</span>
        <span className="grow" />
        <span className="nm num">
          {enemy.hp} / {enemy.maxHp}
        </span>
      </div>
      <div className="xp hp" {...tipProps({ title: 'Health', lines: ['Hits lose damage to armour first.'] })}>
        <i style={{ width: `${Math.max(2, share * 100)}%` }} />
      </div>
      <div className="well e-stats">
        {enemy.stats.map((stat) => (
          <div key={stat.label} {...tipProps({ title: `${stat.label} ${stat.value}`, lines: stat.tip })}>
            <span className="sub">{stat.label}</span>
            <span className="nm num">{stat.value}</span>
          </div>
        ))}
      </div>
      {enemy.statuses.length > 0 && (
        <div className="e-status">
          {enemy.statuses.map((status) => (
            <span key={status} className="e-chip">
              {status}
            </span>
          ))}
        </div>
      )}
      {enemy.traits.length > 0 && (
        <ul className="e-traits">
          {enemy.traits.map((trait) => (
            <li key={trait}>{trait}</li>
          ))}
        </ul>
      )}
      <div className="ft">
        <button
          type="button"
          className={`btn ${enemy.focus ? 'on' : ''}`}
          onClick={() => send({ type: 'setFocus', enemyId: enemy.focus ? null : enemy.id })}
          {...tipProps({
            title: enemy.focus ? 'Clear focus fire' : 'Focus fire',
            lines: ['Every hero without an order of her own attacks it first while it is in range.', 'Right-click an enemy does the same.'],
          })}
        >
          <span>{enemy.focus ? 'Focused' : 'Focus fire'}</span>
        </button>
      </div>
    </Window>
  );
}
