import type { ProgressionDef, UnlockRule } from '@/data/progression';
import type { RunesDef } from '@/data/runes';
import { capacity, sanitizeRunes, type RuneOwner } from './runes';

/**
 * The account: what survives between runs (DESIGN.md section 3.7). Pure logic,
 * no storage and no DOM, so it runs in tests and in Node. `storage.ts` reads
 * and writes it.
 */

/**
 * Bump when the shape of `Account` changes, and add a step to `migrate`. Version 2 (2026-12-12) added the
 * loadout and prestige; version 3 (2026-12-12, ask A29) the lifetime numbers, the records per hero and per
 * Adventure and the run history, and (ask A31, before any build shipped it) the equipped runes in place of the
 * loadout. A build must never be rolled back past a version it has written: `migrate`
 * gives a new account for a save newer than the build.
 */
export const SAVE_VERSION = 3;

/** Runs kept in the history, newest first. */
export const HISTORY_MAX = 20;
/** Heroes kept per run in the history, by damage. */
export const HISTORY_HEROES = 5;

export interface AccountStats {
  runs: number;
  wins: number;
  kills: number;
  /** Most waves cleared in one run. */
  bestWave: number;
  /** The rest count from version 3 on: runs before it were not recorded. */
  waves: number;
  damage: number;
  goldEarned: number;
  leaks: number;
  itemsMerged: number;
  itemsDropped: number;
  contractsWon: number;
  contractsFailed: number;
  levelsTrained: number;
  /** Seconds of game time in runs. */
  seconds: number;
  /** Most kills in one run. */
  bestKills: number;
}

/** One hero's numbers over every recorded run she ended on the field. */
export interface HeroRecord {
  runs: number;
  wins: number;
  kills: number;
  damage: number;
  bestLevel: number;
  /** Runs in which she dealt the most damage. */
  mvps: number;
}

/** One Adventure's numbers. */
export interface TierRecord {
  runs: number;
  wins: number;
  bestWave: number;
  /** Shortest win in seconds of game time, 0 while it has none. */
  fastestWin: number;
}

/** A finished run, as the history keeps it. */
export interface RunRecord {
  /** When it ended, in milliseconds since 1970 (the app's clock; the sim has none). */
  at: number;
  tier: number;
  won: boolean;
  waves: number;
  totalWaves: number;
  kills: number;
  damage: number;
  gold: number;
  leaks: number;
  seconds: number;
  xp: number;
  /** Prestige stars when it ran. */
  stars: number;
  /** The heroes on the field at the end, most damage first, at most HISTORY_HEROES. */
  heroes: RunHero[];
  /** What ended it, as the result screen said. */
  reason: string;
}

export interface RunHero {
  id: string;
  level: number;
  damage: number;
  kills: number;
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
  /** Equipped rune ids (`src/data/runes.ts`) in the order they were put on; always legal for the account. */
  runes: readonly string[];
  /** Prestige stars: each one reset the cleared Adventures for rune capacity and a rune. */
  prestige: number;
  /** By hero id. */
  heroStats: Record<string, HeroRecord>;
  /** By Adventure tier. */
  tierStats: Record<number, TierRecord>;
  /** Newest first, at most HISTORY_MAX. */
  history: RunRecord[];
}

/** What the app reports when a run ends. `detail` feeds the lifetime numbers, the records and the history. */
export interface RunSummary {
  tier: number;
  won: boolean;
  wavesCleared: number;
  kills: number;
  detail?: RunDetail;
}

export interface RunDetail {
  /** When it ended, in milliseconds since 1970. */
  at: number;
  totalWaves: number;
  damage: number;
  goldEarned: number;
  leaks: number;
  itemsMerged: number;
  itemsDropped: number;
  contractsWon: number;
  contractsFailed: number;
  levelsTrained: number;
  seconds: number;
  reason: string;
  /** Every hero on the field at the end (copies of one hero may repeat). */
  heroes: RunHero[];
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
    stats: emptyStats(),
    runes: [],
    prestige: 0,
    heroStats: {},
    tierStats: {},
    history: [],
  };
}

function emptyStats(): AccountStats {
  return {
    runs: 0,
    wins: 0,
    kills: 0,
    bestWave: 0,
    waves: 0,
    damage: 0,
    goldEarned: 0,
    leaks: 0,
    itemsMerged: 0,
    itemsDropped: 0,
    contractsWon: 0,
    contractsFailed: 0,
    levelsTrained: 0,
    seconds: 0,
    bestKills: 0,
  };
}

/** A copy that shares nothing with the input, so a change never reaches the account it came from. */
function clone(account: Account): Account {
  const heroStats: Record<string, HeroRecord> = {};
  for (const [id, r] of Object.entries(account.heroStats)) heroStats[id] = { ...r };
  const tierStats: Record<number, TierRecord> = {};
  for (const [tier, r] of Object.entries(account.tierStats)) tierStats[Number(tier)] = { ...r };
  return {
    ...account,
    unlockedHeroes: [...account.unlockedHeroes],
    stats: { ...account.stats },
    runes: [...account.runes],
    heroStats,
    tierStats,
    history: account.history.map((r) => ({ ...r, heroes: r.heroes.map((h) => ({ ...h })) })),
  };
}

/** Highest Adventure the account ever won: prestige resets `highestCleared`, not the records. */
export function everCleared(account: Account): number {
  let best = account.highestCleared;
  for (const [tier, r] of Object.entries(account.tierStats)) if (r.wins > 0) best = Math.max(best, Number(tier));
  return best;
}

/** What the runes' rules need to know about the account. */
export function runeOwner(account: Account): RuneOwner {
  return { level: account.level, prestige: account.prestige, everCleared: everCleared(account) };
}

/** The account's rune capacity. */
export function runeCapacity(account: Account, runes: RunesDef): number {
  return capacity(runes, runeOwner(account));
}

/** Why the account may not prestige now, or null when it may. */
export function prestigeBlocker(account: Account, runes: RunesDef): string | null {
  if (account.prestige >= runes.prestige.maxStars) return `Every star is taken (${runes.prestige.maxStars}).`;
  if (account.highestCleared < runes.prestige.needCleared) return `Clear Adventure ${runes.prestige.needCleared} first.`;
  return null;
}

/**
 * Prestige: the cleared Adventures go back to none and the account gains a star (more rune capacity, and a rune
 * at some stars). Level, XP, heroes, runes and stats stay. Returns a new account, or the same one when it may not
 * prestige.
 */
export function prestige(account: Account, runes: RunesDef): Account {
  if (prestigeBlocker(account, runes) !== null) return account;
  return { ...clone(account), highestCleared: 0, prestige: account.prestige + 1 };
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

/** XP from level 1 to reaching `level`. */
export function xpToReach(progression: ProgressionDef, level: number): number {
  let sum = 0;
  for (let l = 1; l < level; l++) sum += levelXp(progression, l);
  return sum;
}

/** The account's title: the highest one its level has reached. */
export function accountTitle(progression: ProgressionDef, level: number): string {
  let name = progression.titles[0]?.name ?? '';
  for (const t of progression.titles) if (level >= t.level) name = t.name;
  return name;
}

export type LevelReward =
  | { kind: 'capacity'; count: number }
  | { kind: 'rune'; runeId: string }
  | { kind: 'hero'; heroId: string }
  | { kind: 'title'; name: string };

/** What reaching `level` gives: rune capacity, runes and heroes unlocked by level, a title. Level 1 gives the first title. */
export function levelRewards(progression: ProgressionDef, runes: RunesDef, level: number): LevelReward[] {
  const out: LevelReward[] = [];
  const more = runes.capacity.levels.filter((l) => l === level).length;
  if (more > 0) out.push({ kind: 'capacity', count: more });
  for (const r of runes.runes) if (r.unlock.kind === 'level' && r.unlock.level === level) out.push({ kind: 'rune', runeId: r.id });
  for (const u of progression.heroUnlocks) if (u.rule.kind === 'level' && u.rule.level === level) out.push({ kind: 'hero', heroId: u.heroId });
  for (const t of progression.titles) if (t.level === level) out.push({ kind: 'title', name: t.name });
  return out;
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
  const account = clone(before);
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
  if (run.detail) record(account, run, run.detail, xp);
  const newHeroes = grantUnlocks(account, progression);
  return { account, reward: { xp, levelBefore: before.level, levelAfter: account.level, newHeroes, newTier } };
}

/** Adds a run's detail to the lifetime numbers, the hero and Adventure records and the history. */
function record(account: Account, run: RunSummary, d: RunDetail, xp: number): void {
  const s = account.stats;
  s.waves += run.wavesCleared;
  s.damage += Math.round(d.damage);
  s.goldEarned += d.goldEarned;
  s.leaks += d.leaks;
  s.itemsMerged += d.itemsMerged;
  s.itemsDropped += d.itemsDropped;
  s.contractsWon += d.contractsWon;
  s.contractsFailed += d.contractsFailed;
  s.levelsTrained += d.levelsTrained;
  s.seconds += Math.round(d.seconds);
  s.bestKills = Math.max(s.bestKills, run.kills);
  // Copies of one hero count as one entry for the run: their damage and kills add up, the best level counts.
  const byId = new Map<string, RunHero>();
  for (const h of d.heroes) {
    const had = byId.get(h.id);
    if (had) byId.set(h.id, { id: h.id, level: Math.max(had.level, h.level), damage: had.damage + h.damage, kills: had.kills + h.kills });
    else byId.set(h.id, { ...h, damage: Math.round(h.damage) });
  }
  const heroes = [...byId.values()].sort((a, b) => b.damage - a.damage);
  heroes.forEach((h, i) => {
    const r = (account.heroStats[h.id] ??= { runs: 0, wins: 0, kills: 0, damage: 0, bestLevel: 0, mvps: 0 });
    r.runs += 1;
    if (run.won) r.wins += 1;
    r.kills += h.kills;
    r.damage += Math.round(h.damage);
    r.bestLevel = Math.max(r.bestLevel, h.level);
    if (i === 0 && h.damage > 0) r.mvps += 1;
  });
  const t = (account.tierStats[run.tier] ??= { runs: 0, wins: 0, bestWave: 0, fastestWin: 0 });
  t.runs += 1;
  t.bestWave = Math.max(t.bestWave, run.wavesCleared);
  if (run.won) {
    t.wins += 1;
    const secs = Math.round(d.seconds);
    t.fastestWin = t.fastestWin === 0 ? secs : Math.min(t.fastestWin, secs);
  }
  account.history.unshift({
    at: d.at,
    tier: run.tier,
    won: run.won,
    waves: run.wavesCleared,
    totalWaves: d.totalWaves,
    kills: run.kills,
    damage: Math.round(d.damage),
    gold: d.goldEarned,
    leaks: d.leaks,
    seconds: Math.round(d.seconds),
    xp,
    stars: account.prestige,
    heroes: heroes.slice(0, HISTORY_HEROES).map((h) => ({ ...h, damage: Math.round(h.damage) })),
    reason: d.reason,
  });
  account.history.length = Math.min(account.history.length, HISTORY_MAX);
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const count = (v: unknown, min: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.floor(v)) : min);

/** A stored history entry, or null when it is too broken to show. */
function runRecord(r: unknown): RunRecord | null {
  if (!isObject(r) || typeof r.won !== 'boolean' || typeof r.at !== 'number' || !Number.isFinite(r.at)) return null;
  const heroes: RunHero[] = [];
  if (Array.isArray(r.heroes)) {
    for (const h of r.heroes) {
      if (!isObject(h) || typeof h.id !== 'string' || heroes.length >= HISTORY_HEROES) continue;
      heroes.push({ id: h.id, level: count(h.level, 1), damage: count(h.damage, 0), kills: count(h.kills, 0) });
    }
  }
  return {
    at: r.at,
    tier: count(r.tier, 1),
    won: r.won,
    waves: count(r.waves, 0),
    totalWaves: count(r.totalWaves, 0),
    kills: count(r.kills, 0),
    damage: count(r.damage, 0),
    gold: count(r.gold, 0),
    leaks: count(r.leaks, 0),
    seconds: count(r.seconds, 0),
    xp: count(r.xp, 0),
    stars: count(r.stars, 0),
    heroes,
    reason: typeof r.reason === 'string' ? r.reason.slice(0, 120) : '',
  };
}

/**
 * Turns whatever was stored into a valid account of the current version.
 * Unknown or broken data gives a new account; a damaged field falls back to its
 * default, so one bad value never costs the whole save. Unlock rules are applied
 * again, so heroes added to the game later reach old accounts.
 *
 * When SAVE_VERSION goes up, convert the older shape here, one version at a
 * time, before the fields are read.
 */
export function migrate(raw: unknown, progression: ProgressionDef, runes: RunesDef): Account {
  const account = newAccount(progression);
  if (!isObject(raw) || typeof raw.version !== 'number' || raw.version < 1 || raw.version > SAVE_VERSION) return account;
  // Version 1 had no prestige. A loadout from before the runes is dropped: the runes start empty.
  const data: Record<string, unknown> = raw.version === 1 ? { ...raw, prestige: 0 } : raw;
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
  // Versions 1 and 2 kept four numbers; the rest start at 0, the records and the history empty.
  if (isObject(data.stats)) {
    const st = data.stats;
    const stats = emptyStats();
    for (const key of Object.keys(stats) as (keyof AccountStats)[]) stats[key] = count(st[key], 0);
    account.stats = stats;
  }
  if (isObject(data.heroStats)) {
    for (const [id, r] of Object.entries(data.heroStats)) {
      if (!isObject(r)) continue;
      account.heroStats[id] = {
        runs: count(r.runs, 0),
        wins: count(r.wins, 0),
        kills: count(r.kills, 0),
        damage: count(r.damage, 0),
        bestLevel: count(r.bestLevel, 0),
        mvps: count(r.mvps, 0),
      };
    }
  }
  if (isObject(data.tierStats)) {
    for (const [key, r] of Object.entries(data.tierStats)) {
      const tier = Number(key);
      if (!Number.isInteger(tier) || tier < 1 || !isObject(r)) continue;
      account.tierStats[tier] = { runs: count(r.runs, 0), wins: count(r.wins, 0), bestWave: count(r.bestWave, 0), fastestWin: count(r.fastestWin, 0) };
    }
  }
  if (Array.isArray(data.history)) {
    for (const r of data.history) {
      const run = runRecord(r);
      if (run && account.history.length < HISTORY_MAX) account.history.push(run);
    }
  }
  account.prestige = Math.min(runes.prestige.maxStars, count(data.prestige, 0));
  account.runes = sanitizeRunes(runes, data.runes, runeOwner(account));
  grantUnlocks(account, progression);
  return account;
}
