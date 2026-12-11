import { expect, it } from 'vitest';
import { CONTENT } from '../data';
import { runHeadless } from './headless';
import { createSim, dispatch } from './sim';
import { heroTiles } from './testkit';

/** The plainest possible player: buys every hero it can afford and puts each on the best free tile. */
function buyAndPlace(sim: ReturnType<typeof createSim>): void {
  for (let slot = 0; slot < sim.state.shop.heroes.length; slot++) dispatch(sim, { type: 'buyHero', slot });
  for (const hero of [...sim.state.bench]) {
    for (const tile of heroTiles(sim)) {
      if (dispatch(sim, { type: 'placeHero', heroUid: hero.uid, ...tile }).ok) break;
    }
  }
}

it('a bot plays a whole Adventure to a win or a loss', () => {
  const sim = createSim(CONTENT, 20261211);
  const result = runHeadless(sim, { maxSteps: 900_000, onPrep: buyAndPlace });

  console.info(
    `[smoke] outcome=${result.outcome} wave=${result.wave}/${CONTENT.waves.totalWaves} steps=${result.steps} ` +
      `baseHp=${result.baseHp} levels=${sim.state.heroes.map((h) => `${h.defId}:${h.level}`).join(',')}`,
  );
  expect(result.outcome).not.toBe('timeout');
  expect(sim.state.heroes.length).toBeGreaterThan(0);
  expect(result.wave).toBeGreaterThanOrEqual(1);
  expect(result.wave).toBeLessThanOrEqual(CONTENT.waves.totalWaves);
});
