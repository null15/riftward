import type { Action, Amount, Area, ContractReward, Effect, ItemDef, StatKey, StatModifier, TalentDef } from '@/sim';

/**
 * Player-facing text for the effect vocabulary. Talents and items carry no
 * hand-written descriptions: the text is built from the same data the sim
 * runs, so it cannot go out of date.
 */

/** `ratio` stats are shares (0.05 = 5%) and are always shown as a percentage. */
const STAT: Record<StatKey, { label: string; ratio?: boolean }> = {
  str: { label: 'Strength' },
  agi: { label: 'Agility' },
  int: { label: 'Intelligence' },
  damage: { label: 'attack damage' },
  attackSpeed: { label: 'attacks per second' },
  range: { label: 'range' },
  critChance: { label: 'crit chance', ratio: true },
  critMultiplier: { label: 'crit damage', ratio: true },
  abilityPower: { label: 'ability power' },
  stunPower: { label: 'stun power', ratio: true },
  maxMana: { label: 'mana' },
  manaRegen: { label: 'mana per second' },
};

/** Up to two decimals, without trailing zeros. */
export function num(value: number): string {
  return String(Math.round(value * 100) / 100);
}

export const percent = (share: number): string => `${num(share * 100)}%`;
const signed = (text: string, value: number): string => (value < 0 ? `-${text}` : `+${text}`);
const plural = (count: number, word: string): string => `${num(count)} ${word}${count === 1 ? '' : 's'}`;

export function statLabel(stat: StatKey): string {
  return STAT[stat].label;
}

/** "+8 attack damage", "+10% attacks per second", "+5% crit chance". */
export function modText(mod: StatModifier): string {
  const { label, ratio } = STAT[mod.stat];
  const parts: string[] = [];
  if (mod.add) parts.push(`${signed(ratio ? percent(Math.abs(mod.add)) : num(Math.abs(mod.add)), mod.add)} ${label}`);
  if (mod.mul) parts.push(`${signed(percent(Math.abs(mod.mul)), mod.mul)} ${label}`);
  return parts.join(' and ');
}

export const modsText = (mods: readonly StatModifier[]): string => mods.map(modText).join(', ');

/** "20 damage + 80% of ability power", "160% of attack damage". */
function amountText(amount: Amount): string {
  const parts: string[] = [];
  if (amount.flat) parts.push(`${num(amount.flat)} damage`);
  if (amount.ad) parts.push(`${percent(amount.ad)} of attack damage`);
  if (amount.ap) parts.push(`${percent(amount.ap)} of ability power`);
  return parts.length === 0 ? 'no damage' : parts.join(' + ');
}

function areaText(area: Area): string {
  switch (area.shape) {
    case 'target':
      return 'the target';
    case 'circle':
      return `${area.skipTarget ? 'other enemies' : 'enemies'} within ${plural(area.radius, 'cell')} of the target`;
    case 'nova':
      return `enemies within ${plural(area.radius, 'cell')} of the hero`;
    case 'line':
      return `${area.skipTarget ? 'other enemies' : 'enemies'} in a line ${plural(area.length, 'cell')} long`;
    case 'chain': {
      const falloff = area.falloff !== undefined && area.falloff !== 1 ? ` (each jump deals ${percent(area.falloff)} of the last)` : '';
      const first = area.skipTarget ? 'up to' : 'the target and up to';
      return `${first} ${plural(area.jumps, 'nearby enemy').replace('enemys', 'enemies')}${falloff}`;
    }
    case 'all':
      return 'every enemy';
  }
}

export function actionText(action: Action): string {
  switch (action.do) {
    case 'damage':
      return `Hits ${areaText(action.area)} for ${amountText(action.amount)}.`;
    case 'stun':
      return `Stuns ${areaText(action.area)} for ${num(action.seconds)} s.`;
    case 'knockback':
      return `Knocks ${areaText(action.area)} back ${plural(action.cells, 'cell')}.`;
    case 'status':
      if (action.status === 'slow') return `Slows ${areaText(action.area)} by ${percent(action.value)} for ${num(action.seconds)} s.`;
      if (action.status === 'shred') return `Removes ${num(action.value)} armor from ${areaText(action.area)} for ${num(action.seconds)} s.`;
      return `Marks ${areaText(action.area)} for ${num(action.seconds)} s: ${percent(action.value)} more damage taken.`;
    case 'burn':
      return `Burns ${areaText(action.area)} for ${amountText(action.amount)} per second over ${num(action.seconds)} s.`;
    case 'buff': {
      const who = action.who === 'self' ? 'The hero gains' : `Heroes within ${plural(action.radius ?? 0, 'cell')} gain`;
      const stacks = action.maxStacks && action.maxStacks > 1 ? `, up to ${action.maxStacks} stacks` : '';
      return `${who} ${modsText(action.mods)} for ${num(action.seconds)} s${stacks}.`;
    }
    case 'mana':
      return `Restores ${num(action.amount)} mana.`;
    case 'gold':
      return `Gives ${num(action.amount)} gold.`;
    case 'grow':
      return `Permanently gains ${modText({ stat: action.stat, add: action.add })}, up to ${modText({ stat: action.stat, add: action.cap })}.`;
  }
}

const TRIGGER = { hit: 'hit', crit: 'critical hit', kill: 'kill', cast: 'cast' } as const;
const TARGET_RULE = { first: '', strongest: ' Aims at the strongest enemy.', cluster: ' Aims at the biggest group.', self: '' } as const;

function ordinal(n: number): string {
  const rest = n % 100;
  if (rest >= 11 && rest <= 13) return `${n}th`;
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
}

/** Actions in order; the same action repeated in a row is said once with its count ("…, 6 times."). */
export function actionsText(actions: readonly Action[]): string {
  const out: string[] = [];
  let last = '';
  let count = 0;
  const flush = () => {
    if (count > 0) out.push(count === 1 ? last : `${last.replace(/\.$/, '')}, ${count} times.`);
  };
  for (const text of actions.map(actionText)) {
    if (text === last) count++;
    else {
      flush();
      last = text;
      count = 1;
    }
  }
  flush();
  return out.join(' ');
}

export function effectText(effect: Effect): string {
  switch (effect.kind) {
    case 'stat':
      return `${modsText(effect.mods)}.`;
    case 'aura':
      return `${effect.self === false ? 'Other heroes' : 'Heroes'} within ${plural(effect.radius, 'cell')} gain ${modsText(effect.mods)}.`;
    case 'trigger': {
      const event = TRIGGER[effect.on];
      let when = `On ${event}`;
      if (effect.every && effect.every > 1) when = `Every ${ordinal(effect.every)} ${event}`;
      if (effect.chance !== undefined && effect.chance < 1) when += ` (${percent(effect.chance)} chance)`;
      return `${when}: ${actionsText(effect.actions)}`;
    }
    case 'active':
      return `Cast every ${num(effect.cooldown)} s for ${num(effect.mana)} mana: ${actionsText(effect.actions)}${TARGET_RULE[effect.target]}`;
  }
}

export const talentLines = (talent: TalentDef): string[] => talent.effects.map(effectText);

export function itemLines(item: ItemDef): string[] {
  const lines = item.mods.length > 0 ? [`${modsText(item.mods)}.`] : [];
  if (item.passive) lines.push(effectText(item.passive));
  return lines;
}

export function rewardText(reward: ContractReward): string {
  if (reward.kind === 'gold') return `${num(reward.amount)} gold`;
  if (reward.kind === 'xp') return `${num(reward.amount)} XP for every hero on the field`;
  return `${reward.rarity === 'uncommon' || reward.rarity === 'epic' ? 'an' : 'a'} ${reward.rarity} item`;
}

/** HUD icon (a symbol of src/ui/hud/icons.svg) for an item, from the stat it raises most plainly: its first modifier. */
const ITEM_ICON: Record<StatKey, string> = {
  str: 'shield',
  agi: 'anklet',
  int: 'scroll',
  damage: 'blade',
  attackSpeed: 'gloves',
  range: 'spyglass',
  critChance: 'crit',
  critMultiplier: 'crit',
  abilityPower: 'bolt',
  stunPower: 'shield',
  maxMana: 'mana',
  manaRegen: 'mana',
};

export function itemIcon(def: ItemDef): string {
  const first = def.mods[0];
  return first ? ITEM_ICON[first.stat] : 'chest';
}

