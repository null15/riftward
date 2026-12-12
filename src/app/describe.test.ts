import { describe, expect, it } from 'vitest';
import { CONTENT } from '@/data';
import type { Action } from '@/sim';
import { actionText, actionsText, affixText, effectText, itemLines, modText, num, rewardText, talentLines } from './describe';

describe('effect text', () => {
  it('formats numbers and stat modifiers', () => {
    expect(num(0.30000000000000004)).toBe('0.3');
    expect(modText({ stat: 'damage', add: 8 })).toBe('+8 attack damage');
    expect(modText({ stat: 'damage', mul: 0.2 })).toBe('+20% attack damage');
    expect(modText({ stat: 'critChance', add: 0.05 })).toBe('+5% crit chance');
    expect(modText({ stat: 'attackSpeed', mul: -0.1 })).toBe('-10% attacks per second');
  });

  it('writes rolled affixes as short lines', () => {
    expect(affixText({ stat: 'damage', add: 12 })).toBe('+12 Damage');
    expect(affixText({ stat: 'attackSpeed', mul: 0.05 })).toBe('+5% Attack speed');
    expect(affixText({ stat: 'critChance', add: 0.035 })).toBe('+3.5% Crit chance');
    expect(affixText({ stat: 'range', add: 0.25 })).toBe('+0.25 Range');
    expect(affixText({ stat: 'manaRegen', add: 0.8 })).toBe('+0.8 Mana regen');
  });

  it('describes actions with their area', () => {
    expect(actionText({ do: 'damage', area: { shape: 'circle', radius: 1.5 }, amount: { flat: 20, ap: 0.8 } })).toBe(
      'Hits enemies within 1.5 cells of the target for 20 damage + 80% of ability power.',
    );
    expect(actionText({ do: 'stun', area: { shape: 'target' }, seconds: 1 })).toBe('Stuns the target for 1 s.');
    expect(actionText({ do: 'status', area: { shape: 'nova', radius: 1 }, status: 'slow', value: 0.3, seconds: 2 })).toBe(
      'Slows enemies within 1 cell of the hero by 30% for 2 s.',
    );
    expect(actionText({ do: 'damage', area: { shape: 'chain', jumps: 3, radius: 2, falloff: 0.8 }, amount: { ad: 0.5 } })).toBe(
      'Hits the target and up to 3 nearby enemies (each jump deals 80% of the last) for 50% of attack damage.',
    );
    expect(actionText({ do: 'buff', who: 'self', mods: [{ stat: 'attackSpeed', mul: 0.1 }], seconds: 4, maxStacks: 5 })).toBe(
      'The hero gains +10% attacks per second for 4 s, up to 5 stacks.',
    );
    expect(actionText({ do: 'grow', stat: 'damage', add: 1, cap: 40 })).toBe('Permanently gains +1 attack damage, up to +40 attack damage.');
  });

  it('describes triggers, auras and actives', () => {
    expect(effectText({ kind: 'trigger', on: 'hit', every: 3, actions: [{ do: 'mana', amount: 5 }] })).toBe('Every 3rd hit: Restores 5 mana.');
    expect(effectText({ kind: 'trigger', on: 'crit', chance: 0.25, actions: [{ do: 'gold', amount: 1 }] })).toBe(
      'On critical hit (25% chance): Gives 1 gold.',
    );
    expect(effectText({ kind: 'aura', radius: 3, self: false, mods: [{ stat: 'damage', mul: 0.1 }] })).toBe(
      'Other heroes within 3 cells gain +10% attack damage.',
    );
    expect(
      effectText({ kind: 'active', cooldown: 8, mana: 40, target: 'strongest', actions: [{ do: 'stun', area: { shape: 'target' }, seconds: 2 }] }),
    ).toBe('Cast every 8 s for 40 mana: Stuns the target for 2 s. Aims at the strongest enemy.');
  });

  it('says a repeated action once, with its count', () => {
    const hit: Action = { do: 'damage', area: { shape: 'target' }, amount: { ad: 1 } };
    expect(actionsText([hit, hit, hit])).toBe(`${actionText(hit).replace(/\.$/, '')}, 3 times.`);
    expect(actionsText([hit])).toBe(actionText(hit));
  });

  it('has readable text for every talent and item in the game', () => {
    const bad = /undefined|NaN|\[object|enemys/;
    for (const hero of CONTENT.heroes) {
      for (const talent of hero.talents) {
        const lines = talentLines(talent);
        expect(lines.length, talent.id).toBeGreaterThan(0);
        for (const line of lines) expect(line, talent.id).not.toMatch(bad);
      }
      for (const effect of hero.innate) expect(effectText(effect), hero.id).not.toMatch(bad);
    }
    for (const item of CONTENT.items) {
      const lines = itemLines(item);
      expect(lines.length, item.id).toBeGreaterThan(0);
      for (const line of lines) expect(line, item.id).not.toMatch(bad);
    }
  });

  it('describes contract rewards', () => {
    expect(rewardText({ kind: 'gold', amount: 24 })).toBe('24 gold');
    expect(rewardText({ kind: 'item', rarity: 'epic' })).toBe('an epic item');
    expect(rewardText({ kind: 'xp', amount: 30 })).toBe('30 XP for every hero on the field');
  });
});
