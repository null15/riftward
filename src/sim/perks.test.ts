import { describe, expect, it } from 'vitest';
import { boosted, discounted, interestGold, leakIsFree, mendedLives, NO_PERKS, rerollIsFree, type RunPerks } from './perks';

const perks = (over: Partial<RunPerks>): RunPerks => ({ ...NO_PERKS, ...over });

describe('perk arithmetic', () => {
  it('changes nothing without perks', () => {
    expect(discounted(55, NO_PERKS.heroDiscount)).toBe(55);
    expect(boosted(40, NO_PERKS.contractReward)).toBe(40);
    expect(interestGold(300, NO_PERKS)).toBe(0);
    expect(rerollIsFree(0, NO_PERKS)).toBe(false);
    expect(leakIsFree(0, NO_PERKS, false)).toBe(false);
    expect(mendedLives(12, 20, 5, NO_PERKS)).toBe(12);
  });

  it('takes a share off a price in whole gold, never to zero', () => {
    expect(discounted(55, 0.1)).toBe(50);
    expect(discounted(10, 0.2)).toBe(8);
    expect(discounted(1, 0.5)).toBe(1);
    expect(discounted(0, 0.1)).toBe(0);
  });

  it('raises a reward in whole gold', () => {
    expect(boosted(40, 0.2)).toBe(48);
    expect(boosted(25, 0.5)).toBe(38);
  });

  it('pays interest on unspent gold up to its cap', () => {
    const p = perks({ interest: 0.08, interestCap: 20 });
    expect(interestGold(100, p)).toBe(8);
    expect(interestGold(1000, p)).toBe(20);
    expect(interestGold(0, p)).toBe(0);
  });

  it('frees the first rerolls of a prep phase', () => {
    const p = perks({ freeRerolls: 1 });
    expect(rerollIsFree(0, p)).toBe(true);
    expect(rerollIsFree(1, p)).toBe(false);
  });

  it('frees the first leaks of a wave, never a boss', () => {
    const p = perks({ freeLeaks: 1 });
    expect(leakIsFree(0, p, false)).toBe(true);
    expect(leakIsFree(1, p, false)).toBe(false);
    expect(leakIsFree(0, p, true)).toBe(false);
  });

  it('mends a life after every fifth wave, up to the starting lives', () => {
    const p = perks({ mendEvery: 5 });
    expect(mendedLives(12, 20, 5, p)).toBe(13);
    expect(mendedLives(12, 20, 6, p)).toBe(12);
    expect(mendedLives(20, 20, 10, p)).toBe(20);
    expect(mendedLives(0, 20, 0, p)).toBe(0);
  });
});
