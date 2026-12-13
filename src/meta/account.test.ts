import { describe, expect, it } from 'vitest';
import { CONTENT } from '@/data';
import { RUNES } from '@/data/runes';
import { PROGRESSION, type ProgressionDef } from '@/data/progression';
import { HISTORY_MAX, SAVE_VERSION, accountTitle, levelRewards, xpToReach, applyRunResult, highestTier, levelXp, migrate as migrateWith, newAccount, prestige, prestigeBlocker, runeCapacity, ruleText, runXp, type RunDetail, type RunSummary } from './account';
import { SAVE_KEY, loadAccount as loadWith, memoryStore, saveAccount, type KeyValueStore } from './storage';

const P: ProgressionDef = {
  starterHeroes: ['a', 'b'],
  heroUnlocks: [
    { heroId: 'c', rule: { kind: 'level', level: 2 } },
    { heroId: 'd', rule: { kind: 'clear', tier: 1 } },
    { heroId: 'e', rule: { kind: 'clear', tier: 2 } },
  ],
  levelXp: { base: 100, growth: 2 },
  runXp: { perWave: 10, winBonus: 150, tierBonus: 0.5 },
  titles: [
    { level: 1, name: 'One' },
    { level: 3, name: 'Three' },
  ],
};
const MAX_TIER = 10;
const migrate = (raw: unknown, p: ProgressionDef) => migrateWith(raw, p, RUNES);
const loadAccount = (store: KeyValueStore, p: ProgressionDef) => loadWith(store, p, RUNES);
const FRESH = { runes: [], prestige: 0, heroStats: {}, tierStats: {}, history: [] };
const ZERO = {
  runs: 0, wins: 0, kills: 0, bestWave: 0, waves: 0, damage: 0, goldEarned: 0, leaks: 0, itemsMerged: 0, itemsDropped: 0,
  contractsWon: 0, contractsFailed: 0, levelsTrained: 0, seconds: 0, bestKills: 0,
};
const detail = (over: Partial<RunDetail> = {}): RunDetail => ({
  at: 1_800_000_000_000, totalWaves: 25, damage: 1000, goldEarned: 300, leaks: 2, itemsMerged: 1, itemsDropped: 3, contractsWon: 1,
  contractsFailed: 0, levelsTrained: 2, seconds: 600, reason: 'The rift is sealed.', heroes: [], ...over,
});
const run = (over: Partial<RunSummary> = {}): RunSummary => ({ tier: 1, won: false, wavesCleared: 0, kills: 0, ...over });

describe('account', () => {
  it('starts at level 1 with the starter heroes and tier 1 open', () => {
    const account = newAccount(P);
    expect(account).toEqual({
      version: SAVE_VERSION,
      level: 1,
      xp: 0,
      highestCleared: 0,
      unlockedHeroes: ['a', 'b'],
      stats: ZERO,
      ...FRESH,
    });
    expect(highestTier(account, MAX_TIER)).toBe(1);
  });

  it('level XP and run XP follow the data', () => {
    expect([1, 2, 3].map((level) => levelXp(P, level))).toEqual([100, 200, 400]);
    expect(runXp(P, run({ wavesCleared: 7 }))).toBe(70);
    expect(runXp(P, run({ wavesCleared: 25, won: true }))).toBe(400);
    expect(runXp(P, run({ wavesCleared: 25, won: true, tier: 3 }))).toBe(800);
  });

  it('a lost run pays XP and counts in the lifetime stats, and opens nothing', () => {
    const before = newAccount(P);
    const { account, reward } = applyRunResult(before, run({ wavesCleared: 6, kills: 80 }), P, MAX_TIER);
    expect(reward).toEqual({ xp: 60, levelBefore: 1, levelAfter: 1, newHeroes: [], newTier: null });
    expect(account).toMatchObject({ level: 1, xp: 60, highestCleared: 0, stats: { runs: 1, wins: 0, kills: 80, bestWave: 6 } });
    // The input is not changed.
    expect(before).toEqual(newAccount(P));
  });

  it('levels up, possibly several times, and unlocks heroes by level', () => {
    const { account, reward } = applyRunResult(newAccount(P), run({ wavesCleared: 12 }), P, MAX_TIER);
    expect(account).toMatchObject({ level: 2, xp: 20 });
    expect(reward).toMatchObject({ levelBefore: 1, levelAfter: 2, newHeroes: ['c'] });

    const big = applyRunResult(newAccount(P), run({ wavesCleared: 25, won: true, tier: 1 }), P, MAX_TIER);
    // 400 XP: 100 for level 2, 200 for level 3, 100 left.
    expect(big.account).toMatchObject({ level: 3, xp: 100 });
  });

  it('clearing a tier opens the next one and unlocks its heroes, once', () => {
    const first = applyRunResult(newAccount(P), run({ wavesCleared: 25, won: true }), P, MAX_TIER);
    expect(first.reward.newTier).toBe(2);
    expect(first.reward.newHeroes).toEqual(['c', 'd']);
    expect(first.account.highestCleared).toBe(1);
    expect(highestTier(first.account, MAX_TIER)).toBe(2);

    const again = applyRunResult(first.account, run({ wavesCleared: 25, won: true }), P, MAX_TIER);
    expect(again.reward.newTier).toBeNull();
    expect(again.reward.newHeroes).toEqual([]);
    expect(again.account.stats).toMatchObject({ runs: 2, wins: 2 });

    const second = applyRunResult(again.account, run({ wavesCleared: 25, won: true, tier: 2 }), P, MAX_TIER);
    expect(second.reward).toMatchObject({ newTier: 3, newHeroes: ['e'] });
    expect(second.account.unlockedHeroes).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('the last tier opens nothing further', () => {
    const top = { ...newAccount(P), highestCleared: MAX_TIER - 1 };
    const { account, reward } = applyRunResult(top, run({ wavesCleared: 25, won: true, tier: MAX_TIER }), P, MAX_TIER);
    expect(reward.newTier).toBeNull();
    expect(account.highestCleared).toBe(MAX_TIER);
    expect(highestTier(account, MAX_TIER)).toBe(MAX_TIER);
  });

  it('describes unlock rules', () => {
    expect(ruleText({ kind: 'level', level: 2 })).toBe('Reach account level 2');
    expect(ruleText({ kind: 'clear', tier: 3 })).toBe('Clear Adventure 3');
  });
});

describe('migrate', () => {
  it('keeps a current save as it is', () => {
    const { account } = applyRunResult(newAccount(P), run({ wavesCleared: 25, won: true, kills: 900 }), P, MAX_TIER);
    expect(migrate(JSON.parse(JSON.stringify(account)), P)).toEqual(account);
  });

  it('applies the unlock rules again, so new heroes reach an old save', () => {
    const old = { version: SAVE_VERSION, level: 3, xp: 40, highestCleared: 2, unlockedHeroes: ['a', 'b', 'd'] };
    expect(migrate(old, P)).toEqual({
      version: SAVE_VERSION,
      level: 3,
      xp: 40,
      highestCleared: 2,
      // Level 3 gives c, tier 2 gives e.
      unlockedHeroes: ['a', 'b', 'd', 'c', 'e'],
      stats: ZERO,
      ...FRESH,
    });
  });

  it('gives a new account for anything it cannot read', () => {
    for (const raw of [null, undefined, 'x', 7, [], {}, { version: 'two' }, { version: 0 }, { version: SAVE_VERSION + 1, level: 9 }]) {
      expect(migrate(raw, P)).toEqual(newAccount(P));
    }
  });

  it('repairs damaged fields without dropping the rest', () => {
    const raw = { version: SAVE_VERSION, level: -4, xp: 'lots', highestCleared: 1.9, unlockedHeroes: ['a', 7, 'zz'], stats: { runs: 3, wins: Number.NaN } };
    expect(migrate(raw, P)).toEqual({
      version: SAVE_VERSION,
      level: 1,
      xp: 0,
      highestCleared: 1,
      unlockedHeroes: ['a', 'b', 'zz', 'd'],
      stats: { ...ZERO, runs: 3 },
      ...FRESH,
    });
    // XP can never hold a whole level.
    expect(migrate({ version: SAVE_VERSION, level: 1, xp: 5000 }, P).xp).toBe(99);
  });
});

describe('run records (save version 3)', () => {
  it('adds a run to the lifetime numbers, the hero and Adventure records and the history', () => {
    const heroes = [
      { id: 'a', level: 4, damage: 600, kills: 30 },
      { id: 'b', level: 6, damage: 300, kills: 12 },
      // A second copy of a: one entry for the run, damage and kills added, the best level kept.
      { id: 'a', level: 5, damage: 100, kills: 4 },
    ];
    const { account } = applyRunResult(newAccount(P), run({ tier: 2, won: true, wavesCleared: 25, kills: 46, detail: detail({ heroes }) }), P, MAX_TIER);
    expect(account.stats).toMatchObject({ runs: 1, wins: 1, waves: 25, damage: 1000, goldEarned: 300, leaks: 2, seconds: 600, bestKills: 46, levelsTrained: 2 });
    expect(account.heroStats).toEqual({
      a: { runs: 1, wins: 1, kills: 34, damage: 700, bestLevel: 5, mvps: 1 },
      b: { runs: 1, wins: 1, kills: 12, damage: 300, bestLevel: 6, mvps: 0 },
    });
    expect(account.tierStats).toEqual({ 2: { runs: 1, wins: 1, bestWave: 25, fastestWin: 600 } });
    expect(account.history).toHaveLength(1);
    expect(account.history[0]).toMatchObject({ tier: 2, won: true, waves: 25, totalWaves: 25, kills: 46, xp: 600, stars: 0, reason: 'The rift is sealed.' });
    expect(account.history[0]!.heroes.map((h) => h.id)).toEqual(['a', 'b']);
  });

  it('keeps the newest runs only, and the fastest win of each Adventure', () => {
    let account = newAccount(P);
    for (let i = 0; i < HISTORY_MAX + 3; i++) {
      account = applyRunResult(account, run({ won: i % 2 === 0, wavesCleared: 25, detail: detail({ at: i, seconds: 900 - i }) }), P, MAX_TIER).account;
    }
    expect(account.history).toHaveLength(HISTORY_MAX);
    expect(account.history[0]!.at).toBe(HISTORY_MAX + 2);
    expect(account.tierStats[1]).toMatchObject({ runs: HISTORY_MAX + 3, wins: 12, fastestWin: 900 - 22 });
  });

  it('records nothing beyond the four old numbers without a detail', () => {
    const { account } = applyRunResult(newAccount(P), run({ wavesCleared: 3, kills: 9 }), P, MAX_TIER);
    expect(account.stats).toEqual({ ...ZERO, runs: 1, kills: 9, bestWave: 3 });
    expect(account.history).toEqual([]);
  });

  it('survives a save and a load, and drops a broken history entry', () => {
    const played = applyRunResult(newAccount(P), run({ wavesCleared: 8, kills: 20, detail: detail({ heroes: [{ id: 'b', level: 3, damage: 50, kills: 2 }] }) }), P, MAX_TIER).account;
    const raw = JSON.parse(JSON.stringify(played)) as Record<string, unknown>;
    expect(migrate(raw, P)).toEqual(played);
    const broken = { ...raw, history: [{ at: 'yesterday' }, ...(raw.history as unknown[])], tierStats: { x: {}, 0: {} }, heroStats: { a: 'no' } };
    const repaired = migrate(broken, P);
    expect(repaired.history).toEqual(played.history);
    expect(repaired.tierStats).toEqual({});
    expect(repaired.heroStats).toEqual({});
  });

  it('a version 2 save keeps its four numbers and starts the rest empty', () => {
    const v2 = { version: 2, level: 2, xp: 10, highestCleared: 1, unlockedHeroes: ['a', 'b'], stats: { runs: 4, wins: 1, kills: 300, bestWave: 25 }, loadout: {}, prestige: 0 };
    const account = migrate(v2, P);
    expect(account.stats).toEqual({ ...ZERO, runs: 4, wins: 1, kills: 300, bestWave: 25 });
    expect(account).toMatchObject({ version: SAVE_VERSION, heroStats: {}, tierStats: {}, history: [] });
  });
});

describe('level track', () => {
  it('names what each level gives', () => {
    expect(levelRewards(P, RUNES, 1)).toEqual([{ kind: 'title', name: 'One' }]);
    expect(levelRewards(P, RUNES, 2)).toEqual([{ kind: 'rune', runeId: 'swift-builder' }, { kind: 'hero', heroId: 'c' }]);
    expect(levelRewards(P, RUNES, 3)).toEqual([
      { kind: 'capacity', count: 1 },
      { kind: 'rune', runeId: 'forced-march' },
      { kind: 'rune', runeId: 'war-council' },
      { kind: 'title', name: 'Three' },
    ]);
  });

  it('gives the highest title reached and the XP to reach a level', () => {
    expect([1, 2, 3, 9].map((l) => accountTitle(P, l))).toEqual(['One', 'One', 'Three', 'Three']);
    expect([1, 2, 3].map((l) => xpToReach(P, l))).toEqual([0, 100, 300]);
  });

  it('every shipped title comes at a level of its own, lowest first', () => {
    const levels = PROGRESSION.titles.map((t) => t.level);
    expect(levels[0]).toBe(1);
    expect([...levels].sort((a, b) => a - b)).toEqual(levels);
    expect(new Set(levels).size).toBe(levels.length);
  });
});

describe('version 1 saves', () => {
  // The owner's account on 2026-12-12: level 6, Adventure 3 cleared, written by a version 1 build.
  const v1 = {
    version: 1,
    level: 6,
    xp: 120,
    highestCleared: 3,
    unlockedHeroes: ['brann', 'orrin', 'juno', 'kaede', 'lysa', 'hilde', 'ilyra', 'aurel', 'elowen'],
    stats: { runs: 14, wins: 6, kills: 5200, bestWave: 25 },
  };

  it('keeps everything and gives rune capacity from the level at once', () => {
    const account = migrateWith(v1, PROGRESSION, RUNES);
    expect(account).toMatchObject({ version: SAVE_VERSION, level: 6, xp: 120, highestCleared: 3, stats: v1.stats, runes: [], prestige: 0 });
    expect(account.unlockedHeroes).toEqual(v1.unlockedHeroes);
    expect(runeCapacity(account, RUNES)).toBe(RUNES.capacity.base + 2);
  });

  it('turns XP the flatter curve now counts as levels into levels', () => {
    // Level 6 needs 249 XP on the version 2 curve; 400 is one level and 151 over.
    const account = migrateWith({ ...v1, xp: 400 }, PROGRESSION, RUNES);
    expect(account.level).toBe(7);
    expect(account.xp).toBe(400 - levelXp(PROGRESSION, 6));
  });

  it('drops an old talent loadout: the runes start empty', () => {
    const raw = { ...v1, version: 2, prestige: 0, loadout: { 'war-chest': 3, haggler: 1 } };
    const account = migrateWith(raw, PROGRESSION, RUNES);
    expect(account.runes).toEqual([]);
    expect('loadout' in account).toBe(false);
  });

  it('repairs a stored rune set: unknown, locked and unaffordable runes go', () => {
    const raw = { ...v1, version: 3, prestige: 0, heroStats: {}, tierStats: {}, history: [], runes: ['war-chest', 'no-such', 'bastion', 'haggler', 'interest', 'stone-ward', 'drillmaster', 'swift-builder'] };
    // Level 6 (with the version 1 XP): capacity 5. Bastion needs a prestige star.
    expect(migrateWith(raw, PROGRESSION, RUNES).runes).toEqual(['war-chest', 'haggler', 'interest', 'stone-ward']);
  });
});

describe('prestige', () => {
  const ready = { ...newAccount(PROGRESSION), level: 8, highestCleared: 5, runes: ['war-chest'] };

  it('needs Adventure 5 cleared', () => {
    expect(prestigeBlocker({ ...ready, highestCleared: 4 }, RUNES)).toBe('Clear Adventure 5 first.');
    expect(prestige({ ...ready, highestCleared: 4 }, RUNES).prestige).toBe(0);
  });

  it('resets the cleared Adventures for a star worth more capacity and keeps the rest', () => {
    const after = prestige(ready, RUNES);
    expect(after).toMatchObject({ level: 8, highestCleared: 0, prestige: 1, runes: ['war-chest'] });
    expect(runeCapacity(after, RUNES)).toBe(runeCapacity(ready, RUNES) + RUNES.capacity.perPrestige);
    expect(highestTier(after, MAX_TIER)).toBe(1);
  });

  it('stops at the last star', () => {
    const full = { ...ready, prestige: RUNES.prestige.maxStars };
    expect(prestigeBlocker(full, RUNES)).not.toBeNull();
    expect(prestige(full, RUNES)).toBe(full);
  });
});

describe('storage', () => {
  it('saves and loads through any key-value store', () => {
    const store = memoryStore();
    expect(loadAccount(store, P)).toEqual(newAccount(P));
    const { account } = applyRunResult(newAccount(P), run({ wavesCleared: 14, kills: 300 }), P, MAX_TIER);
    expect(saveAccount(store, account)).toBe(true);
    expect(JSON.parse(store.getItem(SAVE_KEY)!).version).toBe(SAVE_VERSION);
    expect(loadAccount(store, P)).toEqual(account);
  });

  it('survives a corrupt save and a store that throws', () => {
    const store = memoryStore();
    store.setItem(SAVE_KEY, '{not json');
    expect(loadAccount(store, P)).toEqual(newAccount(P));

    const broken: KeyValueStore = {
      getItem() {
        throw new Error('denied');
      },
      setItem() {
        throw new Error('quota');
      },
    };
    expect(loadAccount(broken, P)).toEqual(newAccount(P));
    expect(saveAccount(broken, newAccount(P))).toBe(false);
  });
});

describe('progression data', () => {
  const heroIds = CONTENT.heroes.map((h) => h.id);

  it('names only real heroes, each exactly once', () => {
    const all = [...PROGRESSION.starterHeroes, ...PROGRESSION.heroUnlocks.map((u) => u.heroId)];
    expect(new Set(all).size).toBe(all.length);
    expect([...all].sort()).toEqual([...heroIds].sort());
  });

  it('the starter pool is smaller than the roster and still has every attribute', () => {
    expect(PROGRESSION.starterHeroes.length).toBeLessThan(heroIds.length);
    const primaries = new Set(PROGRESSION.starterHeroes.map((id) => CONTENT.heroes.find((h) => h.id === id)!.primary));
    expect(primaries).toEqual(new Set(['str', 'agi', 'int']));
  });

  it('every unlock can be reached', () => {
    for (const unlock of PROGRESSION.heroUnlocks) {
      if (unlock.rule.kind === 'clear') expect(unlock.rule.tier).toBeLessThanOrEqual(CONTENT.adventure.maxTier);
      else expect(unlock.rule.level).toBeGreaterThan(1);
    }
  });

  it('one lost first run already moves the account forward', () => {
    const { account } = applyRunResult(newAccount(PROGRESSION), run({ wavesCleared: 8 }), PROGRESSION, CONTENT.adventure.maxTier);
    expect(account.level * 1000 + account.xp).toBeGreaterThan(1000);
  });
});
