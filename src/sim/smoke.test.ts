import { expect, it } from 'vitest';
import { CONTENT } from '../data';
import { STARTER_PLACEMENTS } from '../data/starters';
import { runHeadless } from './headless';
import { createSim, dispatch } from './sim';

it('a bot plays a whole Adventure to a win or a loss', () => {
  const sim = createSim(CONTENT, 20261211);
  for (const p of STARTER_PLACEMENTS) dispatch(sim, { type: 'placeHero', ...p });

  const result = runHeadless(sim, { maxSteps: 400_000 });

  console.info(
    `[smoke] outcome=${result.outcome} wave=${result.wave}/${CONTENT.waves.totalWaves} steps=${result.steps} ` +
      `baseHp=${result.baseHp} levels=${sim.state.heroes.map((h) => `${h.defId}:${h.level}`).join(',')}`,
  );
  expect(result.outcome).not.toBe('timeout');
  expect(result.wave).toBeGreaterThanOrEqual(1);
  expect(result.wave).toBeLessThanOrEqual(CONTENT.waves.totalWaves);
});
