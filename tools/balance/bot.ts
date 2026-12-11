import { CONTENT } from '../../src/data';
import { PROGRESSION } from '../../src/data/progression';
import { DT, createSim, runHeadless, type Content } from '../../src/sim';
import { doNothing, sensible, type Policy } from './policy';

/**
 * Balance bot: plays many headless runs per Adventure tier and prints win rate,
 * wave reached and time per wave. Run with `node --run balance -- [options]`.
 *
 *   --seeds N        runs per row (default 40)
 *   --tiers 1,2,3    Adventure tiers (default 1,2,3)
 *   --pool starter   hero pool: "starter" (a new account) or "all" (default: both)
 *   --policy NAME    sensible, heroes-only, no-contracts, nothing (default: sensible and nothing)
 *   --waves          also print the average time and leaks of every wave
 *   --set PATH=VALUE try a balance number without editing data, for example
 *                    --set waves.hpGrowth.quadratic=0.08 (repeatable; enemies by id: enemies.world-eater.hp=900)
 */

export interface RunResult {
  won: boolean;
  /** Waves cleared (25 on a win). */
  cleared: number;
  /** Game seconds spent in combat. */
  seconds: number;
  baseHp: number;
  heroes: number;
  avgLevel: number;
  peakEnemies: number;
  goldEarned: number;
  contractsWon: number;
  contractsFailed: number;
  waveSeconds: number[];
  waveLeaks: number[];
}

const POLICIES: Record<string, () => Policy> = {
  sensible: () => sensible(),
  'heroes-only': () => sensible({ items: false, talents: false, contracts: false, rerolls: false }, 'heroes-only'),
  'no-contracts': () => sensible({ contracts: false }, 'no-contracts'),
  'no-talents': () => sensible({ talents: false }, 'no-talents'),
  'no-items': () => sensible({ items: false }, 'no-items'),
  nothing: () => doNothing,
};

export function playRun(content: Content, seed: number, tier: number, heroPool: readonly string[] | undefined, policy: Policy): RunResult {
  const sim = createSim(content, seed, { tier, heroPool });
  let peakEnemies = 0;
  let leaksAtStart = 0;
  const waveSeconds: number[] = [];
  const waveLeaks: number[] = [];
  const result = runHeadless(sim, {
    maxSteps: 2_000_000,
    onPrep: (s) => {
      policy.onPrep(s);
      leaksAtStart = s.state.stats.leaks;
    },
    onEvents: (s, events) => {
      if (s.state.enemies.length > peakEnemies) peakEnemies = s.state.enemies.length;
      for (const e of events) {
        if (e.type !== 'waveEnd' && e.type !== 'runLost') continue;
        waveSeconds.push(s.state.waveTime);
        waveLeaks.push(s.state.stats.leaks - leaksAtStart);
      }
      policy.onEvents(s, events);
    },
  });
  const s = sim.state;
  return {
    won: result.outcome === 'won',
    cleared: s.stats.wavesCleared,
    seconds: result.steps * DT,
    baseHp: s.baseHp,
    heroes: s.heroes.length,
    avgLevel: s.heroes.length === 0 ? 0 : s.heroes.reduce((sum, h) => sum + h.level, 0) / s.heroes.length,
    peakEnemies,
    goldEarned: s.stats.goldEarned,
    contractsWon: s.stats.contractsWon,
    contractsFailed: s.stats.contractsFailed,
    waveSeconds,
    waveLeaks,
  };
}

const mean = (xs: number[]): number => (xs.length === 0 ? 0 : xs.reduce((a, b) => a + b, 0) / xs.length);
const median = (xs: number[]): number => {
  if (xs.length === 0) return 0;
  const sorted = [...xs].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)]!;
};
const pad = (value: string | number, width: number): string => String(value).padStart(width);

export function summarize(label: string, runs: RunResult[]): string {
  const wins = runs.filter((r) => r.won).length;
  const waves = runs.reduce((sum, r) => sum + Math.max(1, r.cleared + (r.won ? 0 : 1)), 0);
  const seconds = runs.reduce((sum, r) => sum + r.seconds, 0);
  return [
    label.padEnd(30),
    pad(`${Math.round((100 * wins) / runs.length)}%`, 5),
    pad(mean(runs.map((r) => r.cleared)).toFixed(1), 8),
    pad(median(runs.map((r) => r.cleared)), 7),
    pad(Math.min(...runs.map((r) => r.cleared)), 5),
    pad((seconds / waves).toFixed(1), 8),
    pad((mean(runs.map((r) => r.seconds)) / 60).toFixed(1), 8),
    pad(mean(runs.map((r) => r.heroes)).toFixed(1), 7),
    pad(mean(runs.map((r) => r.avgLevel)).toFixed(1), 6),
    pad(Math.max(...runs.map((r) => r.peakEnemies)), 6),
    pad(`${mean(runs.map((r) => r.contractsWon)).toFixed(1)}/${mean(runs.map((r) => r.contractsFailed)).toFixed(1)}`, 10),
    pad(mean(runs.filter((r) => r.won).map((r) => r.baseHp)).toFixed(1), 7),
  ].join(' ');
}

export const HEADER = [
  'run'.padEnd(30),
  pad('win', 5),
  pad('cleared', 8),
  pad('median', 7),
  pad('min', 5),
  pad('s/wave', 8),
  pad('minutes', 8),
  pad('heroes', 7),
  pad('level', 6),
  pad('peak', 6),
  pad('contracts', 10),
  pad('hp left', 7),
].join(' ');

/** Applies `--set a.b.c=value` overrides to a copy of the content. Arrays of definitions are addressed by id. */
function withOverrides(content: Content, args: string[]): Content {
  const copy = structuredClone(content);
  for (let i = 0; i < args.length; i++) {
    if (args[i] !== '--set') continue;
    const [path, raw] = (args[i + 1] ?? '').split('=');
    if (!path || raw === undefined) throw new Error('--set needs PATH=VALUE');
    const keys = path.split('.');
    let node: unknown = copy;
    for (const key of keys.slice(0, -1)) {
      node = Array.isArray(node) ? node.find((entry: { id?: string }) => entry.id === key) : (node as Record<string, unknown>)[key];
      if (node === undefined || node === null) throw new Error(`--set: nothing at "${key}" in ${path}`);
    }
    const last = keys.at(-1)!;
    const target = node as Record<string, unknown>;
    if (!(last in target)) throw new Error(`--set: no field "${last}" in ${path}`);
    target[last] = Number(raw);
    console.log(`override ${path} = ${Number(raw)}`);
  }
  return copy;
}

function option(args: string[], name: string): string | undefined {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : undefined;
}

export async function main(args: string[]): Promise<void> {
  const seeds = Number(option(args, 'seeds') ?? 40);
  const tiers = (option(args, 'tiers') ?? '1,2,3').split(',').map(Number);
  const poolArg = option(args, 'pool');
  const pools: Array<[string, readonly string[] | undefined]> = [];
  if (!poolArg || poolArg === 'starter') pools.push(['starter', PROGRESSION.starterHeroes]);
  if (!poolArg || poolArg === 'all') pools.push(['all', undefined]);
  const policyArg = option(args, 'policy');
  const policyNames = policyArg ? policyArg.split(',') : ['sensible', 'nothing'];

  const content = withOverrides(CONTENT, args);
  console.log(`${seeds} seeds per row. s/wave = game seconds per wave played. contracts = paid/failed per run. hp left = citadel HP of won runs.`);
  console.log(HEADER);
  const started = Date.now();
  for (const policyName of policyNames) {
    const make = POLICIES[policyName];
    if (!make) throw new Error(`unknown policy "${policyName}". Known: ${Object.keys(POLICIES).join(', ')}`);
    for (const [poolName, pool] of pools) {
      if (policyName === 'nothing' && poolName !== pools[0]![0]) continue; // the pool does not matter when nothing is bought
      for (const tier of tiers) {
        const runs: RunResult[] = [];
        for (let seed = 1; seed <= seeds; seed++) runs.push(playRun(content, seed * 7919, tier, pool, make()));
        console.log(summarize(`A${tier} ${policyName} (${poolName} pool)`, runs));
      }
    }
  }
  console.log(`done in ${((Date.now() - started) / 1000).toFixed(1)} s`);

  if (args.includes('--waves')) {
    for (const [poolName, pool] of pools) {
      for (const tier of tiers) {
        const runs: RunResult[] = [];
        for (let seed = 1; seed <= seeds; seed++) runs.push(playRun(content, seed * 7919, tier, pool, sensible()));
        console.log(`\nA${tier} sensible (${poolName} pool), per wave: runs that reached it, average seconds, average leaks`);
        for (let w = 0; w < content.waves.totalWaves; w++) {
          const reached = runs.filter((r) => r.waveSeconds.length > w);
          if (reached.length === 0) break;
          console.log(
            `  wave ${pad(w + 1, 2)} ${pad(reached.length, 4)} ${pad(mean(reached.map((r) => r.waveSeconds[w]!)).toFixed(1), 7)} s ${pad(mean(reached.map((r) => r.waveLeaks[w]!)).toFixed(2), 6)}`,
          );
        }
      }
    }
  }
}
