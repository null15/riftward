import type { Effects } from '../effects';
import type { ShotStyle } from '../projectiles';
import { genericKit, type HeroKit, type KitTools, type SpellLook } from './kit';
import { aurelKit } from './kits/aurel';
import { brannKit } from './kits/brann';
import { elowenKit } from './kits/elowen';
import { hildeKit } from './kits/hilde';
import { ilyraKit } from './kits/ilyra';
import { junoKit } from './kits/juno';
import { kaedeKit } from './kits/kaede';
import { lysaKit } from './kits/lysa';
import { orrinKit } from './kits/orrin';

/**
 * Every hero's kit, by hero id. A hero without one (added later, or renamed) gets the generic kit, and a
 * talent without its own look gets her defaults, so nothing new ever goes undrawn or unheard.
 */
export interface Kits {
  of(defId: string): HeroKit;
  /** A talent's whole look: her defaults with the talent's own parts on top. Made once per talent. */
  look(kit: HeroKit, talentId: string): SpellLook;
}

/** The kits that exist, for tests: hero id to the talent ids they draw on their own. */
export const KIT_IDS = ['brann', 'orrin', 'juno', 'hilde', 'kaede', 'lysa', 'ilyra', 'aurel', 'elowen'] as const;

const GENERIC_SHOT: ShotStyle = { kind: 'orb', speed: 26, size: 1, arc: 0.5, trail: 1.4 };

export function createKits(fx: Effects, tools: KitTools): Kits {
  const kits = new Map<string, HeroKit>([
    ['brann', brannKit(fx, tools)],
    ['orrin', orrinKit(fx, tools)],
    ['juno', junoKit(fx, tools)],
    ['hilde', hildeKit(fx, tools)],
    ['kaede', kaedeKit(fx, tools)],
    ['lysa', lysaKit(fx, tools)],
    ['ilyra', ilyraKit(fx, tools)],
    ['aurel', aurelKit(fx, tools)],
    ['elowen', elowenKit(fx, tools)],
  ]);
  const generic = genericKit('orb', GENERIC_SHOT);
  const looks = new Map<string, SpellLook>();
  return {
    of: (defId) => kits.get(defId) ?? generic,
    look(kit, talentId) {
      const own = kit.spells[talentId];
      if (!own) return kit.spell;
      const key = `${talentId}`;
      let look = looks.get(key);
      if (!look) looks.set(key, (look = { ...kit.spell, ...own }));
      return look;
    },
  };
}
