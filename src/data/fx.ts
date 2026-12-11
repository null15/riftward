import type {
  Action,
  Amount,
  Area,
  Effect,
  PassiveEffect,
  StatKey,
  StatModifier,
  TalentDef,
  TargetRule,
  TriggerEvent,
} from '../sim/types';

/**
 * Short builders for the effect vocabulary (sim/types.ts), so hero, talent and
 * item entries read as one line each. They only build plain data.
 */

// ---------- stat modifiers ----------

/** Flat bonus: add('damage', 8) is +8 damage. */
export const add = (stat: StatKey, value: number): StatModifier => ({ stat, add: value });
/** Percentage bonus: pct('damage', 0.2) is +20% damage. */
export const pct = (stat: StatKey, value: number): StatModifier => ({ stat, mul: value });

// ---------- areas ----------

export const TARGET: Area = { shape: 'target' };
export const ALL: Area = { shape: 'all' };
export const circle = (radius: number, skipTarget = false): Area => ({ shape: 'circle', radius, skipTarget });
export const nova = (radius: number): Area => ({ shape: 'nova', radius });
export const line = (length: number, width: number, skipTarget = false): Area => ({ shape: 'line', length, width, skipTarget });
export const chain = (jumps: number, radius: number, falloff = 1, skipTarget = false): Area => ({
  shape: 'chain',
  jumps,
  radius,
  falloff,
  skipTarget,
});

// ---------- actions ----------

export const damage = (area: Area, amount: Amount): Action => ({ do: 'damage', area, amount });
export const stun = (area: Area, seconds: number): Action => ({ do: 'stun', area, seconds });
export const knockback = (area: Area, cells: number): Action => ({ do: 'knockback', area, cells });
export const slow = (area: Area, value: number, seconds: number): Action => ({ do: 'status', area, status: 'slow', value, seconds });
export const shred = (area: Area, value: number, seconds: number): Action => ({ do: 'status', area, status: 'shred', value, seconds });
export const mark = (area: Area, value: number, seconds: number): Action => ({ do: 'status', area, status: 'mark', value, seconds });
/** `amount` is damage per second. */
export const burn = (area: Area, amount: Amount, seconds: number): Action => ({ do: 'burn', area, amount, seconds });
export const buffSelf = (seconds: number, mods: StatModifier[], maxStacks?: number): Action => ({
  do: 'buff',
  who: 'self',
  mods,
  seconds,
  maxStacks,
});
export const buffAllies = (radius: number, seconds: number, mods: StatModifier[]): Action => ({
  do: 'buff',
  who: 'allies',
  radius,
  mods,
  seconds,
});
export const mana = (amount: number): Action => ({ do: 'mana', amount });
export const gold = (amount: number): Action => ({ do: 'gold', amount });
export const grow = (stat: StatKey, addPerEvent: number, cap: number): Action => ({ do: 'grow', stat, add: addPerEvent, cap });

// ---------- effects ----------

export const stats = (...mods: StatModifier[]): PassiveEffect => ({ kind: 'stat', mods });
export const aura = (radius: number, ...mods: StatModifier[]): PassiveEffect => ({ kind: 'aura', radius, mods });
export const on = (event: TriggerEvent, actions: Action[], opts: { chance?: number; every?: number } = {}): PassiveEffect => ({
  kind: 'trigger',
  on: event,
  ...opts,
  actions,
});
/** An auto-cast active: cooldown in seconds, mana cost, how it picks a target, what it does. */
export const cast = (cooldown: number, manaCost: number, target: TargetRule, actions: Action[], range?: number): Effect => ({
  kind: 'active',
  cooldown,
  mana: manaCost,
  target,
  range,
  actions,
});

// ---------- talents ----------

export const passive = (id: string, name: string, ...effects: Effect[]): TalentDef => ({ id, name, kind: 'passive', effects });
export const active = (id: string, name: string, ...effects: Effect[]): TalentDef => ({ id, name, kind: 'active', effects });
export const ultimate = (id: string, name: string, ...effects: Effect[]): TalentDef => ({ id, name, kind: 'ultimate', effects });
