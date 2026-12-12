import { describe, expect, it } from 'vitest';
import { CONTENT } from '@/data';
import { LOADOUT } from '@/data/loadout';
import { PROGRESSION, type ProgressionDef } from '@/data/progression';
import { SAVE_VERSION, accountPoints, applyRunResult, highestTier, levelXp, migrate as migrateWith, newAccount, prestige, prestigeBlocker, ruleText, runXp, type RunSummary } from './account';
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
};
const MAX_TIER = 10;
const migrate = (raw: unknown, p: ProgressionDef) => migrateWith(raw, p, LOADOUT);
const loadAccount = (store: KeyValueStore, p: ProgressionDef) => loadWith(store, p, LOADOUT);
const FRESH = { loadout: {}, prestige: 0 };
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
      stats: { runs: 0, wins: 0, kills: 0, bestWave: 0 },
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
      stats: { runs: 0, wins: 0, kills: 0, bestWave: 0 },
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
      stats: { runs: 3, wins: 0, kills: 0, bestWave: 0 },
      ...FRESH,
    });
    // XP can never hold a whole level.
    expect(migrate({ version: SAVE_VERSION, level: 1, xp: 5000 }, P).xp).toBe(99);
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

  it('keeps everything and grants loadout points from the level at once', () => {
    const account = migrateWith(v1, PROGRESSION, LOADOUT);
    expect(account).toMatchObject({ version: SAVE_VERSION, level: 6, xp: 120, highestCleared: 3, stats: v1.stats, loadout: {}, prestige: 0 });
    expect(account.unlockedHeroes).toEqual(v1.unlockedHeroes);
    expect(accountPoints(account, LOADOUT)).toBe(5);
  });

  it('turns XP the flatter curve now counts as levels into levels', () => {
    // Level 6 needs 249 XP on the version 2 curve; 400 is one level and 151 over.
    const account = migrateWith({ ...v1, xp: 400 }, PROGRESSION, LOADOUT);
    expect(account.level).toBe(7);
    expect(account.xp).toBe(400 - levelXp(PROGRESSION, 6));
  });

  it('drops unknown nodes and ranks the points cannot pay for', () => {
    const raw = { ...v1, version: 2, prestige: 0, loadout: { 'war-chest': 3, haggler: 1, interest: 2, quartermaster: 1, 'no-such': 4, 'stone-ward': 'x' } };
    const account = migrateWith(raw, PROGRESSION, LOADOUT);
    // Five points: War Chest 3, Haggler 1, then one rank of Interest (its row needs 2 above, met).
    expect(account.loadout).toEqual({ 'war-chest': 3, haggler: 1, interest: 1 });
  });

  it('drops a node whose edge or row gate is not met', () => {
    const raw = { ...v1, version: 2, prestige: 0, loadout: { quartermaster: 1, 'stone-ward': 1 } };
    expect(migrateWith(raw, PROGRESSION, LOADOUT).loadout).toEqual({ 'stone-ward': 1 });
  });
});

describe('prestige', () => {
  const ready = { ...newAccount(PROGRESSION), level: 8, highestCleared: 5, loadout: { 'war-chest': 2 } };

  it('needs Adventure 5 cleared', () => {
    expect(prestigeBlocker({ ...ready, highestCleared: 4 }, LOADOUT)).toBe('Clear Adventure 5 first.');
    expect(prestige({ ...ready, highestCleared: 4 }, LOADOUT).prestige).toBe(0);
  });

  it('resets the cleared Adventures for a star worth two points and keeps the rest', () => {
    const after = prestige(ready, LOADOUT);
    expect(after).toMatchObject({ level: 8, highestCleared: 0, prestige: 1, loadout: { 'war-chest': 2 } });
    expect(accountPoints(after, LOADOUT)).toBe(accountPoints(ready, LOADOUT) + 2);
    expect(highestTier(after, MAX_TIER)).toBe(1);
  });

  it('stops at the last star', () => {
    const full = { ...ready, prestige: LOADOUT.prestige.maxStars };
    expect(prestigeBlocker(full, LOADOUT)).not.toBeNull();
    expect(prestige(full, LOADOUT)).toBe(full);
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
