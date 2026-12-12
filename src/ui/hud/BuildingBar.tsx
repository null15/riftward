import { BUILDINGS, type BuildingId } from '@/data/buildings';
import { useActions, useSection } from '@/ui/context';
import { Icon, tipProps } from './kit';

const ICON: Record<BuildingId, string> = { tavern: 'flag', armoury: 'sword', portal: 'portal' };

/**
 * The building bar along the bottom edge (owner, 2026-12-12, ask A19: "I want the portal, tavern, items, blabla to
 * display at the bottom instead"): one button per building with its key and a line of what waits there. It opens
 * the same window as the building or its nameplate, from any view, so a building off screen is never out of reach.
 */
export function BuildingBar() {
  const building = useSection('building');
  const shop = useSection('shop');
  const top = useSection('top');
  const { command } = useSection('economy');
  const { openBuilding } = useActions();
  const status: Record<BuildingId, string> = {
    tavern: `${shop.heroes.filter(Boolean).length} for hire · field ${command.used}/${command.cap}`,
    armoury: `${shop.items.filter(Boolean).length} for sale`,
    portal: `${top.contractsSigned} signed`,
  };
  return (
    <nav className="bbar pe" aria-label="Buildings">
      {BUILDINGS.map((b) => (
        <button
          key={b.id}
          type="button"
          className={`bb ${building === b.id ? 'on' : ''}`}
          data-building={b.id}
          onClick={() => openBuilding(building === b.id ? null : b.id)}
          {...tipProps({ title: b.name, sub: `Key ${b.key}`, lines: [b.blurb] })}
        >
          <span className="bb-ic">
            <Icon name={ICON[b.id]} />
          </span>
          <span className="bb-tx">
            <span className="bb-nm">{b.name}</span>
            <span className="bb-st ell">{status[b.id]}</span>
          </span>
          <span className="k">{b.key}</span>
        </button>
      ))}
    </nav>
  );
}
