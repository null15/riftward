import { useActions, useSection } from '@/ui/context';
import { EnemyIcon, Icon, Window, tipProps } from './kit';
import { armorLabel } from './matchup';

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
        <EnemyIcon enemyId={enemy.defId} name={enemy.name} pact={enemy.pact} />
        <span className="sub">{enemy.kind}</span>
        <span className="grow" />
        <span className="nm num">
          {enemy.hp} / {enemy.maxHp}
        </span>
      </div>
      <div className="xp hp" {...tipProps({ title: 'Health', lines: ['Hits lose damage to armour first.'] })}>
        <i style={{ width: `${Math.max(2, share * 100)}%` }} />
      </div>
      <div className="e-types">
        <span
          className={`tchip arm arm-${enemy.armor.type}`}
          {...tipProps({ title: armorLabel(enemy.armor.type, enemy.armor.name), sub: 'Damage it takes, by attack type', lines: enemy.armor.tip })}
        >
          <Icon name="shield" />
          {armorLabel(enemy.armor.type, enemy.armor.name)}
        </span>
        {enemy.trait && (
          <span className="tchip trait" {...tipProps({ title: enemy.trait.name, sub: 'Wave trait of its pack', lines: [enemy.trait.description] })}>
            {enemy.trait.name}
          </span>
        )}
      </div>
      <div className="well e-stats">
        {enemy.stats.map((stat) => (
          <div key={stat.label} {...tipProps({ title: stat.label, value: stat.value, lines: stat.tip })}>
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
            lines: ['Your Builder marks it: every hero attacks it first while it is in range.', 'Right-click an enemy does the same.'],
          })}
        >
          <span>{enemy.focus ? 'Focused' : 'Focus fire'}</span>
        </button>
      </div>
    </Window>
  );
}
