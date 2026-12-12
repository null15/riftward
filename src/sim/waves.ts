import { tierCountMult, tierHpMult } from './adventure';
import { nextFloat, nextInt, nextRange, rngSeed, type RngHolder } from './rng';
import type { Content, EnemyDef, WaveDef, WaveKind, WaveSpawn } from './types';

/**
 * Generates every wave of a run from the threat budget curve. Deterministic for
 * a given content + seed + tier. Elite, boss and final waves follow the fixed
 * schedule in the curve definition; everything else is filled from the regular
 * enemies. The Adventure tier multiplies enemy HP and the threat budget.
 */
export function buildWaves(content: Content, seed: number, tier = 1): WaveDef[] {
  const curve = content.waves;
  const regulars = content.enemies.filter((e) => e.kind === 'regular');
  if (regulars.length === 0) throw new Error('content has no regular enemies');

  const waves: WaveDef[] = [];
  for (let n = 1; n <= curve.totalWaves; n++) {
    const kind: WaveKind =
      n === curve.finalWave ? 'final' : curve.bossWaves.includes(n) ? 'boss' : curve.eliteWaves.includes(n) ? 'elite' : 'normal';
    const k = n - 1;
    const growth = 1 + curve.hpGrowth.linear * k + curve.hpGrowth.quadratic * k * k + curve.hpGrowth.cubic * k * k * k;
    const tierMult = tierHpMult(content, tier, n);
    const hpMult = growth * tierMult;
    // Early regulars are tougher; the early boost and the tier multiplier do not stack, the larger applies.
    const boost = 1 + (curve.regularHp.start - 1) * Math.max(0, 1 - (n - 1) / Math.max(1, curve.regularHp.until - 1));
    const regularHpMult = growth * Math.max(tierMult, boost);
    let budget = (curve.budget.base + curve.budget.linear * n + curve.budget.quadratic * n * n) * tierCountMult(content, tier, n);
    if (kind === 'boss' || kind === 'final') budget *= curve.bossWaveBudgetFactor;

    // One generator per wave, so a wave has the same enemy types on every tier and only its size changes.
    const rng: RngHolder = { rng: rngSeed((seed ^ 0x51ed270b) + Math.imul(n, 0x9e3779b1)) };
    const pool = regulars.filter((e) => e.minWave <= n);
    // The first waves are spaced wider so a single new hero can keep up.
    const ease = Math.max(0, 1 - (n - 1) / Math.max(1, curve.earlySpacing.waves));
    const spacingMult = 1 + (curve.earlySpacing.factor - 1) * ease;
    const interval = { min: curve.spawnInterval.min * spacingMult, max: curve.spawnInterval.max * spacingMult };
    const spawns = fillGroups(rng, pool.length > 0 ? pool : regulars, budget, n, interval, curve.groupGap);
    const duration = spawns.length > 0 ? spawns[spawns.length - 1]!.t : 0;

    // Scheduled specials arrive in the middle of the wave.
    if (kind === 'elite') spawns.push({ t: duration * 0.5, enemyId: curve.eliteId });
    if (kind === 'boss') spawns.push({ t: duration * 0.5, enemyId: curve.bossId });
    if (kind === 'final') spawns.push({ t: duration * 0.5, enemyId: curve.finalBossId });

    spawns.sort((a, b) => a.t - b.t);
    waves.push({ number: n, kind, hpMult, regularHpMult, xpMult: 1 + curve.xpGrowth * (n - 1), bountyMult: 1 + curve.bountyGrowth * (n - 1), spawns });
  }
  return waves;
}

/** HP of one enemy of `def` spawned in `wave`. */
export function spawnHp(def: EnemyDef, wave: WaveDef): number {
  return Math.round(def.hp * (def.kind === 'regular' ? wave.regularHpMult : wave.hpMult));
}

function fillGroups(
  rng: RngHolder,
  pool: readonly EnemyDef[],
  budget: number,
  waveNumber: number,
  interval: { min: number; max: number },
  groupGap: number,
): WaveSpawn[] {
  // Early waves are one enemy type so new players can read them.
  const groupCount = Math.min(pool.length, waveNumber < 3 ? 1 : 2 + nextInt(rng, 2));
  const weights: number[] = [];
  let weightSum = 0;
  for (let g = 0; g < groupCount; g++) {
    const w = nextRange(rng, 0.6, 1.4);
    weights.push(w);
    weightSum += w;
  }

  // Draw every group's make-up before any spawn, so the wave's composition does not depend on its size.
  const unused = pool.slice();
  const groups: { enemy: EnemyDef; spacing: number }[] = [];
  for (let g = 0; g < groupCount; g++) {
    const enemy = unused.splice(nextInt(rng, unused.length), 1)[0]!;
    // Cheap enemies arrive in tight packs, expensive ones are spaced out.
    groups.push({ enemy, spacing: nextRange(rng, interval.min, interval.max) * Math.sqrt(Math.max(0.25, enemy.threat)) });
  }

  const spawns: WaveSpawn[] = [];
  let t = 0;
  for (let g = 0; g < groupCount; g++) {
    const { enemy, spacing } = groups[g]!;
    const share = (budget * weights[g]!) / weightSum;
    const count = Math.max(1, Math.round(share / enemy.threat));
    for (let i = 0; i < count; i++) {
      spawns.push({ t: t + nextFloat(rng) * 0.05, enemyId: enemy.id });
      t += spacing;
    }
    t += groupGap;
  }
  return spawns;
}
