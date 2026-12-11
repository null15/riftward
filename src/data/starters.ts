/**
 * Temporary: where the four starter heroes stand until the shop and manual
 * placement exist. Used by the app bootstrap and by the headless tests.
 * Picked with the headless bot: this set spreads kills (and so XP) across
 * all four heroes instead of feeding the first hero on the path.
 */
export const STARTER_PLACEMENTS: ReadonlyArray<{ heroId: string; col: number; row: number }> = [
  { heroId: 'brann', col: 10, row: 4 },
  { heroId: 'kaede', col: 4, row: 4 },
  { heroId: 'juno', col: 7, row: 4 },
  { heroId: 'lysa', col: 6, row: 7 },
];
