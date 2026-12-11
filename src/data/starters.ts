/**
 * Temporary: where the four starter heroes stand until the shop and manual
 * placement exist. Used by the app bootstrap and by the headless tests.
 * Picked with the headless bot: this set spreads kills (and so XP) across
 * all four heroes instead of feeding the first hero on the path.
 */
export const STARTER_PLACEMENTS: ReadonlyArray<{ heroId: string; col: number; row: number }> = [
  { heroId: 'brann', col: 11, row: 5 },
  { heroId: 'juno', col: 13, row: 10 },
  { heroId: 'lysa', col: 11, row: 11 },
  { heroId: 'kaede', col: 6, row: 21 },
];
