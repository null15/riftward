import type { Sim, WaveMvp } from '@/sim';
import type { HudSnapshot } from '@/ui/store';

/** Builds the HUD view model from sim state. `lastMvp` comes from the latest waveEnd event. */
export function buildSnapshot(sim: Sim, lastMvp: { wave: number; mvp: WaveMvp } | null): HudSnapshot {
  const s = sim.state;
  const total = sim.waves.length;
  return {
    phase: s.phase,
    wave: s.phase === 'prep' ? Math.min(s.wave + 1, total) : s.wave,
    totalWaves: total,
    gold: s.gold,
    baseHp: s.baseHp,
    maxBaseHp: sim.content.balance.baseHp,
    speed: s.speed,
    enemiesAlive: s.enemies.length,
    mvp: lastMvp && {
      wave: lastMvp.wave,
      heroName: sim.heroDefs.get(lastMvp.mvp.heroId)?.name ?? lastMvp.mvp.heroId,
      damage: lastMvp.mvp.damage,
      kills: lastMvp.mvp.kills,
      topHit: lastMvp.mvp.topHit,
    },
  };
}
