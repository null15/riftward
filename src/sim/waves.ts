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
  const rng: RngHolder = { rng: rngSeed(seed ^ 0x51ed270b) };
  const regulars = content.enemies.filter((e) => e.kind === 'regular');
  if (regulars.length === 0) throw new Error('content has no regular enemies');

  const waves: WaveDef[] = [];
  for (let n = 1; n <= curve.totalWaves; n++) {
    const kind: WaveKind =
      n === curve.finalWave ? 'final' : curve.bossWaves.includes(n) ? 'boss' : curve.eliteWaves.includes(n) ? 'elite' : 'normal';
    const hpMult = (1 + curve.hpGrowth.linear * (n - 1) + curve.hpGrowth.quadratic * (n - 1) * (n - 1)) * tierHpMult(content, tier);
    let budget = (curve.budget.base + curve.budget.linear * n + curve.budget.quadratic * n * n) * tierCountMult(content, tier);
    if (kind === 'boss' || kind === 'final') budget *= curve.bossWaveBudgetFactor;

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
    waves.push({ number: n, kind, hpMult, spawns });
  }
  return waves;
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

  const unused = pool.slice();
  const spawns: WaveSpawn[] = [];
  let t = 0;
  for (let g = 0; g < groupCount; g++) {
    const enemy = unused.splice(nextInt(rng, unused.length), 1)[0]!;
    const share = (budget * weights[g]!) / weightSum;
    const count = Math.max(1, Math.round(share / enemy.threat));
    // Cheap enemies arrive in tight packs, expensive ones are spaced out.
    const spacing = nextRange(rng, interval.min, interval.max) * Math.sqrt(Math.max(0.25, enemy.threat));
    for (let i = 0; i < count; i++) {
      spawns.push({ t: t + nextFloat(rng) * 0.05, enemyId: enemy.id });
      t += spacing;
    }
    t += groupGap;
  }
  return spawns;
}
