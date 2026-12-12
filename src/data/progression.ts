/**
 * Account progression (DESIGN.md section 3.7): what a new account starts with,
 * what unlocks the rest, and how runs turn into account XP. The logic that
 * applies these numbers lives in src/meta.
 */

export type UnlockRule =
  /** Unlocked when the account reaches this level. */
  | { kind: 'level'; level: number }
  /** Unlocked by clearing this Adventure tier. */
  | { kind: 'clear'; tier: number };

export interface ProgressionDef {
  /** Heroes in the shop pool of a new account. */
  starterHeroes: string[];
  heroUnlocks: { heroId: string; rule: UnlockRule }[];
  /** XP needed to go from account level n to n + 1 = round(base * growth^(n-1)). */
  levelXp: { base: number; growth: number };
  /** Account XP of a run = (perWave * waves cleared + winBonus if won) * (1 + tierBonus * (tier - 1)). */
  runXp: { perWave: number; winBonus: number; tierBonus: number };
  /** Account titles by the level that gives them, lowest first. Cosmetic: the Profile and the level track show them. */
  titles: { level: number; name: string }[];
}

export const PROGRESSION: ProgressionDef = {
  starterHeroes: ['brann', 'orrin', 'juno', 'kaede', 'lysa'],
  heroUnlocks: [
    { heroId: 'hilde', rule: { kind: 'level', level: 2 } },
    { heroId: 'ilyra', rule: { kind: 'clear', tier: 1 } },
    { heroId: 'aurel', rule: { kind: 'clear', tier: 2 } },
    { heroId: 'elowen', rule: { kind: 'clear', tier: 3 } },
  ],
  levelXp: { base: 100, growth: 1.2 },
  runXp: { perWave: 10, winBonus: 150, tierBonus: 0.5 },
  titles: [
    { level: 1, name: 'Recruit' },
    { level: 3, name: 'Sentry' },
    { level: 5, name: 'Warden' },
    { level: 8, name: 'Vanguard' },
    { level: 12, name: 'Rift Warden' },
    { level: 16, name: 'Riftbreaker' },
    { level: 20, name: 'Ward Marshal' },
    { level: 25, name: 'Legend of the Ward' },
  ],
};
