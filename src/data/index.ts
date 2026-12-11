import type { Content } from '../sim/types';
import { BALANCE, WAVES } from './balance';
import { ENEMIES } from './enemies';
import { HEROES } from './heroes';
import { CROSSROADS } from './maps';

/** Everything the simulation needs to run the jam build. */
export const CONTENT: Content = {
  heroes: HEROES,
  enemies: ENEMIES,
  map: CROSSROADS,
  balance: BALANCE,
  waves: WAVES,
};

export { BALANCE, WAVES, ENEMIES, HEROES, CROSSROADS };
