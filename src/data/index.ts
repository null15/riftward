import type { Content } from '../sim/types';
import { ADVENTURE } from './adventure';
import { BALANCE, WAVES } from './balance';
import { CONTRACTS } from './contracts';
import { ENEMIES } from './enemies';
import { HEROES } from './heroes';
import { ITEMS } from './items';
import { CROSSROADS } from './maps';

/** Everything the simulation needs to run the jam build. */
export const CONTENT: Content = {
  heroes: HEROES,
  items: ITEMS,
  enemies: ENEMIES,
  contracts: CONTRACTS,
  map: CROSSROADS,
  balance: BALANCE,
  waves: WAVES,
  adventure: ADVENTURE,
};

export { ADVENTURE, BALANCE, WAVES, CONTRACTS, ENEMIES, HEROES, ITEMS, CROSSROADS };
