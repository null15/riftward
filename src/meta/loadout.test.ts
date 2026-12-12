import { describe, expect, it } from 'vitest';
import { LOADOUT } from '@/data/loadout';
import { NO_PERKS } from '@/sim/perks';
import { addBlocker, addRank, loadoutPoints, nodeText, removeBlocker, removeRank, runPerks, spentPoints, type Ranks } from './loadout';

const D = LOADOUT;
const node = (id: string) => D.nodes.find((n) => n.id === id)!;
/** Buys ranks in order, failing the test on any refused one. */
const buy = (ids: string[], points = 99): Ranks =>
  ids.reduce<Ranks>((ranks, id) => {
    const next = addRank(D, ranks, id, points);
    expect(next, `buy ${id}`).not.toBe(ranks);
    return next;
  }, {});

describe('loadout data', () => {
  it('has four rows per branch, edges to the row above in the same branch, and pairs for choices', () => {
    for (const branch of D.branches) {
      const nodes = D.nodes.filter((n) => n.branch === branch.id);
      expect(new Set(nodes.map((n) => n.row))).toEqual(new Set([1, 2, 3, 4]));
      for (const n of nodes) {
        expect(n.maxRank).toBeGreaterThan(0);
        if (n.row === 1) expect(n.requires).toEqual([]);
        for (const r of n.requires) {
          expect(node(r).branch).toBe(n.branch);
          expect(node(r).row).toBe(n.row - 1);
        }
      }
    }
    const groups = new Map<string, number>();
    for (const n of D.nodes) if (n.choice) groups.set(n.choice, (groups.get(n.choice) ?? 0) + 1);
    for (const size of groups.values()) expect(size).toBe(2);
    expect(new Set(D.nodes.map((n) => n.id)).size).toBe(D.nodes.length);
  });

  it('costs 25 points in all (a choice counts once)', () => {
    const seen = new Set<string>();
    let total = 0;
    for (const n of D.nodes) {
      if (n.choice && seen.has(n.choice)) continue;
      if (n.choice) seen.add(n.choice);
      total += n.maxRank;
    }
    expect(total).toBe(25);
  });

  it('every branch can be bought to the bottom', () => {
    expect(spentPoints(buy(['war-chest', 'war-chest', 'war-chest', 'haggler', 'interest', 'interest', 'quartermaster', 'recruiter']))).toBe(8);
    expect(spentPoints(buy(['drillmaster', 'drillmaster', 'drillmaster', 'field-marshal', 'swift-builder', 'swift-builder', 'drill-yard', 'drill-yard', 'arcanum']))).toBe(9);
    expect(spentPoints(buy(['stone-ward', 'stone-ward', 'pact-broker', 'pact-broker', 'watchtower', 'bulwark', 'mending']))).toBe(7);
  });
});

describe('loadout rules', () => {
  it('gives one point per level above 1 and two per prestige star', () => {
    expect(loadoutPoints(D, 1, 0)).toBe(0);
    expect(loadoutPoints(D, 6, 0)).toBe(5);
    expect(loadoutPoints(D, 6, 2)).toBe(9);
  });

  it('opens a row only with points above it and a point on its edge', () => {
    expect(addBlocker(D, {}, 'interest', 9)).toBe('Needs 2 points in the rows above (0 spent).');
    expect(addBlocker(D, { 'stone-ward': 2 }, 'interest', 9)).toBe('Needs 2 points in the rows above (0 spent).');
    expect(addBlocker(D, { 'war-chest': 2 }, 'interest', 9)).toBeNull();
    expect(addBlocker(D, { 'war-chest': 3, haggler: 1 }, 'quartermaster', 9)).toBe('Needs a point in Interest.');
  });

  it('refuses a rank past the maximum or past the points', () => {
    expect(addBlocker(D, { haggler: 1 }, 'haggler', 9)).toBe('At its highest rank.');
    expect(addBlocker(D, { 'war-chest': 2 }, 'haggler', 2)).toBe('No points left.');
  });

  it('takes one option of a choice node', () => {
    const ranks = buy(['war-chest', 'war-chest', 'war-chest', 'haggler', 'interest', 'interest', 'quartermaster', 'recruiter']);
    expect(addBlocker(D, ranks, 'arms-dealer', 99)).toBe('Only one of this pair.');
    const swapped = addRank(D, removeRank(D, ranks, 'recruiter'), 'arms-dealer', 99);
    expect(swapped['arms-dealer']).toBe(1);
    expect(swapped.recruiter).toBeUndefined();
  });

  it('gives a rank back only when nothing below depends on it', () => {
    const ranks = buy(['war-chest', 'haggler', 'interest']);
    expect(removeBlocker(D, ranks, 'interest')).toBeNull();
    // Interest needs 2 points above it: taking War Chest back would leave 1.
    expect(removeBlocker(D, ranks, 'war-chest')).toBe('A talent below depends on it.');
    expect(removeRank(D, ranks, 'war-chest')).toBe(ranks);
    expect(removeBlocker(D, {}, 'war-chest')).toBe('No points in it.');
    expect(removeRank(D, removeRank(D, ranks, 'interest'), 'war-chest')).toEqual({ haggler: 1 });
  });

  it('adds the perks of every rank, hero stat modifiers scaled by rank', () => {
    expect(runPerks(D, {})).toEqual({ ...NO_PERKS, heroMods: [] });
    const perks = runPerks(D, { 'war-chest': 3, interest: 2, 'stone-ward': 1, watchtower: 1, vanguard: 1 });
    expect(perks).toMatchObject({ startGold: 24, interestCap: 16, startLives: 1 });
    expect(perks.interest).toBeCloseTo(0.06);
    expect(perks.heroMods).toEqual([
      { stat: 'damage', mul: 0.03 },
      { stat: 'range', add: 0.2 },
    ]);
  });

  it('writes a node at a rank', () => {
    expect(nodeText(node('war-chest'), 0)).toBe('+8 starting gold.');
    expect(nodeText(node('war-chest'), 2)).toBe('+16 starting gold.');
    expect(nodeText(node('interest'), 2)).toBe('At the end of each wave, gain 6% of your unspent gold (at most 16).');
    expect(nodeText(node('watchtower'), 1)).toBe('Heroes have +0.2 range.');
  });
});
