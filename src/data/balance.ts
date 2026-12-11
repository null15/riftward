import type { BalanceDef, WaveCurveDef } from '../sim/types';

/** Global tuning numbers. Formulas that use them live in sim/stats.ts and sim/sim.ts. */
export const BALANCE: BalanceDef = {
  baseHp: 20,
  startGold: 100,
  levelCap: 15,
  xpBase: 30,
  xpGrowth: 1.25,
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
  },
  waveClearGold: { base: 20, perWave: 4 },
};

/** Wave schedule and difficulty curve for one Adventure (DESIGN.md section 2). */
export const WAVES: WaveCurveDef = {
  totalWaves: 25,
  budget: { base: 9, linear: 3.4, quadratic: 0.12 },
  hpGrowth: { linear: 0.1, quadratic: 0.012 },
  eliteWaves: [5, 15],
  bossWaves: [10, 20],
  finalWave: 25,
  eliteId: 'rift-knight',
  bossId: 'rift-tyrant',
  finalBossId: 'world-eater',
  bossWaveBudgetFactor: 0.45,
  spawnInterval: { min: 0.45, max: 0.8 },
  groupGap: 2.5,
};
