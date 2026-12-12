import type { BalanceDef, WaveCurveDef } from '../sim/types';

/** Global tuning numbers. Formulas that use them live in sim/stats.ts and sim/sim.ts. */
export const BALANCE: BalanceDef = {
  baseHp: 20,
  startGold: 100,
  levelCap: 15,
  xpBase: 30,
  xpGrowth: 1.25,
  xpShared: 0.5,
  baseCrit: 0.05,
  critCap: 0.6,
  critMultiplier: 2,
  minDamage: 1,
  attr: {
    damagePerPrimary: 1,
    attackSpeedPerAgi: 0.01,
    critPerAgi: 0.004,
    stunPowerPerStr: 0.01,
    abilityPowerPerInt: 1,
    manaPerInt: 2,
    manaRegenPerInt: 0.1,
  },
  mana: { base: 50, regenBase: 1.5 },
  talentSlotLevels: [1, 4, 8, 12],
  talentOfferSize: 3,
  inventorySlots: 6,
  mergeCount: 3,
  burnInterval: 0.5,
  crowdControl: { slowCap: 0.7, bossSlow: 0.5, eliteFactor: 0.5, stunCap: 3, stunGrace: 1, knockbackGap: 1.5 },
  waveClearGold: { base: 30, perWave: 1.5 },
  shop: {
    heroSlots: 3,
    itemSlots: 4,
    heroPrice: { common: 50, uncommon: 70, rare: 95, epic: 130, legendary: 180 },
    itemPrice: { common: 15, uncommon: 30, rare: 60, epic: 120, legendary: 240 },
    sellRefund: 0.5,
    reroll: { base: 5, step: 5 },
    heroOdds: {
      first: { common: 50, uncommon: 32, rare: 16, epic: 2, legendary: 0 },
      last: { common: 10, uncommon: 20, rare: 30, epic: 25, legendary: 15 },
    },
    itemOdds: {
      first: { common: 70, uncommon: 25, rare: 5, epic: 0, legendary: 0 },
      last: { common: 15, uncommon: 30, rare: 30, epic: 18, legendary: 7 },
    },
  },
  maxContracts: 2,
  contractOffers: 3,
};

/** Wave schedule and difficulty curve for one Adventure (DESIGN.md section 2). */
export const WAVES: WaveCurveDef = {
  totalWaves: 25,
  budget: { base: 9, linear: 3.4, quadratic: 0.12 },
  hpGrowth: { linear: 0.2, quadratic: 0.03, cubic: 0.0102 },
  xpGrowth: 0.06,
  bountyGrowth: 0,
  eliteWaves: [5, 15],
  bossWaves: [10, 20],
  finalWave: 25,
  eliteId: 'rift-knight',
  bossId: 'rift-tyrant',
  finalBossId: 'world-eater',
  bossWaveBudgetFactor: 0.45,
  spawnInterval: { min: 0.45, max: 0.8 },
  groupGap: 2.5,
  earlySpacing: { waves: 4, factor: 2.2 },
};
