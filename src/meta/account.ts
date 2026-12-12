import type { LoadoutDef } from '@/data/loadout';
import type { ProgressionDef, UnlockRule } from '@/data/progression';
import { loadoutPoints, sanitizeRanks, type Ranks } from './loadout';

/**
 * The account: what survives between runs (DESIGN.md section 3.7). Pure logic,
 * no storage and no DOM, so it runs in tests and in Node. `storage.ts` reads
 * and writes it.
 */

/**
 * Bump when the shape of `Account` changes, and add a step to `migrate`. Version 2 (2026-12-12) added the
 * loadout and prestige. A build must never be rolled back past a version it has written: `migrate` gives a
 * new account for a save newer than the build.
 */
export const SAVE_VERSION = 2;

export interface AccountStats {
  runs: number;
  wins: number;
  kills: number;
  /** Most waves cleared in one run. */
  bestWave: number;
}

export interface Account {
  version: typeof SAVE_VERSION;
  level: number;
  /** XP towards the next account level. */
  xp: number;
  /** Highest Adventure tier cleared. 0 = none. Tier `highestCleared + 1` is the hardest one open. */
  highestCleared: number;
  /** Hero ids the shop may offer. */
  unlockedHeroes: string[];
  stats: AccountStats;
  /** Loadout ranks by node id (`src/data/loadout.ts`); always legal for the account's points. */
  loadout: Ranks;
  /** Prestige stars: each one reset the cleared Adventures for loadout points. */
  prestige: number;
}

/** What the app reports when a run ends. */
export interface RunSummary {
  tier: number;
  won: boolean;
  wavesCleared: number;
  kills: number;
}

/** What a run gave the account, for the end screen. */
export interface RunReward {
  xp: number;
  levelBefore: number;
  levelAfter: number;
  /** Hero ids unlocked by this run. */
  newHeroes: string[];
  /** Set when the run opened a new Adventure tier. */
  newTier: number | null;
}

export function newAccount(progression: ProgressionDef): Account {
  return {
    version: SAVE_VERSION,
    level: 1,
    xp: 0,
    highestCleared: 0,
    unlockedHeroes: [...progression.starterHeroes],
    stats: { runs: 0, wins: 0, kills: 0, bestWave: 0 },
    loadout: {},
    prestige: 0,
  };
}

/** Loadout points the account has, spent or not. */
export function accountPoints(account: Account, loadout: LoadoutDef): number {
  return loadoutPoints(loadout, account.level, account.prestige);
}

/** Why the account may not prestige now, or null when it may. */
export function prestigeBlocker(account: Account, loadout: LoadoutDef): string | null {
  if (account.prestige >= loadout.prestige.maxStars) return `Every star is taken (${loadout.prestige.maxStars}).`;
  if (account.highestCleared < loadout.prestige.needCleared) return `Clear Adventure ${loadout.prestige.needCleared} first.`;
  return null;
}

/**
 * Prestige: the cleared Adventures go back to none and the account gains a star (two loadout points). Level,
 * XP, heroes, loadout and stats stay. Returns a new account, or the same one when it may not prestige.
 */
export function prestige(account: Account, loadout: LoadoutDef): Account {
  if (prestigeBlocker(account, loadout) !== null) return account;
  return { ...account, unlockedHeroes: [...account.unlockedHeroes], stats: { ...account.stats }, highestCleared: 0, prestige: account.prestige + 1 };
}

/** XP needed to go from `level` to `level + 1`. */
export function levelXp(progression: ProgressionDef, level: number): number {
  return Math.round(progression.levelXp.base * Math.pow(progression.levelXp.growth, level - 1));
}

export function runXp(progression: ProgressionDef, run: RunSummary): number {
  const r = progression.runXp;
  const base = r.perWave * run.wavesCleared + (run.won ? r.winBonus : 0);
  return Math.round(base * (1 + r.tierBonus * (run.tier - 1)));
}

/** Hardest Adventure tier this account may start. */
export function highestTier(account: Account, maxTier: number): number {
  return Math.max(1, Math.min(maxTier, account.highestCleared + 1));
}

function met(rule: UnlockRule, account: Account): boolean {
  return rule.kind === 'level' ? account.level >= rule.level : account.highestCleared >= rule.tier;
}

/** Player-facing text of an unlock rule, for locked heroes on the title screen. */
export function ruleText(rule: UnlockRule): string {
  return rule.kind === 'level' ? `Reach account level ${rule.level}` : `Clear Adventure ${rule.tier}`;
}

/** Adds every hero whose rule is met. Returns the ids that were added. */
function grantUnlocks(account: Account, progression: ProgressionDef): string[] {
  const added: string[] = [];
  for (const id of progression.starterHeroes) {
    if (!account.unlockedHeroes.includes(id)) account.unlockedHeroes.push(id);
  }
  for (const unlock of progression.heroUnlocks) {
    if (account.unlockedHeroes.includes(unlock.heroId) || !met(unlock.rule, account)) continue;
    account.unlockedHeroes.push(unlock.heroId);
    added.push(unlock.heroId);
  }
  return added;
}

/** Applies one finished run. Returns a new account; the input is not changed. */
export function applyRunResult(
  before: Account,
  run: RunSummary,
  progression: ProgressionDef,
  maxTier: number,
): { account: Account; reward: RunReward } {
  const account: Account = { ...before, unlockedHeroes: [...before.unlockedHeroes], stats: { ...before.stats }, loadout: { ...before.loadout } };
  const xp = runXp(progression, run);
  account.xp += xp;
  while (account.xp >= levelXp(progression, account.level)) {
    account.xp -= levelXp(progression, account.level);
    account.level += 1;
  }
  account.stats.runs += 1;
  account.stats.kills += run.kills;
  account.stats.bestWave = Math.max(account.stats.bestWave, run.wavesCleared);
  let newTier: number | null = null;
  if (run.won) {
    account.stats.wins += 1;
    if (run.tier > account.highestCleared) {
      account.highestCleared = run.tier;
      if (run.tier < maxTier) newTier = run.tier + 1;
    }
  }
  const newHeroes = grantUnlocks(account, progression);
  return { account, reward: { xp, levelBefore: before.level, levelAfter: account.level, newHeroes, newTier } };
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const count = (v: unknown, min: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.floor(v)) : min);

/**
 * Turns whatever was stored into a valid account of the current version.
 * Unknown or broken data gives a new account; a damaged field falls back to its
 * default, so one bad value never costs the whole save. Unlock rules are applied
 * again, so heroes added to the game later reach old accounts.
 *
 * When SAVE_VERSION goes up, convert the older shape here, one version at a
 * time, before the fields are read.
 */
export function migrate(raw: unknown, progression: ProgressionDef, loadout: LoadoutDef): Account {
  const account = newAccount(progression);
  if (!isObject(raw) || typeof raw.version !== 'number' || raw.version < 1 || raw.version > SAVE_VERSION) return account;
  // Version 1 had no loadout and no prestige: both start empty, and the points come from the level below.
  const data: Record<string, unknown> = raw.version === 1 ? { ...raw, loadout: {}, prestige: 0 } : raw;
  account.level = count(data.level, 1);
  if (raw.version === 1) {
    // Version 2 also flattened the level curve, so a version 1 save's XP may now be worth more levels: keep
    // them (a level never goes down) rather than clip the XP.
    account.xp = count(data.xp, 0);
    while (account.xp >= levelXp(progression, account.level)) {
      account.xp -= levelXp(progression, account.level);
      account.level += 1;
    }
  } else {
    account.xp = Math.min(count(data.xp, 0), levelXp(progression, account.level) - 1);
  }
  account.highestCleared = count(data.highestCleared, 0);
  if (Array.isArray(data.unlockedHeroes)) {
    for (const id of data.unlockedHeroes) {
      if (typeof id === 'string' && !account.unlockedHeroes.includes(id)) account.unlockedHeroes.push(id);
    }
  }
  if (isObject(data.stats)) {
    account.stats = {
      runs: count(data.stats.runs, 0),
      wins: count(data.stats.wins, 0),
      kills: count(data.stats.kills, 0),
      bestWave: count(data.stats.bestWave, 0),
    };
  }
  account.prestige = Math.min(loadout.prestige.maxStars, count(data.prestige, 0));
  account.loadout = sanitizeRanks(loadout, data.loadout, accountPoints(account, loadout));
  grantUnlocks(account, progression);
  return account;
}
