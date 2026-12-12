import { CONTENT } from '../../src/data';
import { PROGRESSION } from '../../src/data/progression';
import { ARMOR_TYPES, ATTACK_TYPES, DT, buildWaves, createSim, deriveHeroStats, runHeadless, spawnHp, type ArmorType, type Content } from '../../src/sim';
import { LOADOUT } from '../../src/data/loadout';
import { runPerks } from '../../src/meta/loadout';
import { NO_PERKS, type RunPerks } from '../../src/sim/perks';
import { doNothing, passive, sensible, type Policy } from './policy';

/**
 * Balance bot: plays many headless runs per Adventure tier and prints win rate,
 * wave reached and time per wave. Run with `node --run balance -- [options]`.
 *
 *   --seeds N        runs per row (default 40)
 *   --first-seed N   first bot seed (default 1), to split one table over several processes
 *   --tiers 1,2,3    Adventure tiers (default 1,2,3)
 *   --pool NAME      hero pool: "starter" (a new account), "all", or "real": what an account
 *                    that won each lower Adventure once has (5 heroes on A1, 7 on A2, 8 on A3,
 *                    9 from A4).
 *                    Default: starter and all
 *   --policy NAME    sensible, heroes-only, passive (one or two heroes, nothing else), nothing,
 *                    or sensible with one part switched off:
 *                    no-contracts, no-talents, no-items, no-command, no-train, no-drops,
 *                    no-matchups, no-expeditions; few-contracts signs at most one contract a wave
 *                    (sensible signs any number, up to a share of the wave it can take)
 *                    (default: sensible and nothing)
 *   --usage          also print gold by source and how often each economy system is used
 *   --share          also print each hero's share of the team's damage
 *   --waves          also print the average time and leaks of every wave, and the first wave that leaked
 *   --hits           also print how many basic hits (no crit, no talent procs) Kaede needs on each
 *                    regular of waves 1, 5, 10, 15 and 25 on Adventure 1: at level 1, at the level
 *                    XP alone gives her, with Train, and as the sensible bot equips her
 *   --loadout NAME   the account loadout the runs start with (DESIGN.md 3.7): none (default), coffers,
 *                    command or ward (that branch full, the first of its choice pair), all (the whole tree), or
 *                    talents by id with an optional rank, without their prerequisites: bulwark or war-chest:2,haggler
 *   --set PATH=VALUE try a balance number without editing data, for example
 *                    --set waves.hpGrowth.quadratic=0.08 (repeatable; enemies by id: enemies.world-eater.hp=900;
 *                    a list of numbers by index from 0: adventure.hp.2=1.3 sets tier 3)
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
  /** Gold from kill bounties, wave clear rewards and contract rewards. */
  goldKills: number;
  goldWaves: number;
  goldContracts: number;
  commandBought: number;
  levelsTrained: number;
  /** Items merged (three into one). */
  merges: number;
  /** Items regular enemies dropped, and how many of them a hero wore at some point. */
  regularDrops: number;
  dropsWorn: number;
  /** Share of all damage dealt where the attack type beats the armour type, and where the armour resists it. */
  strongShare: number;
  weakShare: number;
  /** Damage each hero dealt (the sim's `totalDamage`, overkill excluded), by hero id. */
  damageByHero: Record<string, number>;
  /** Spawned enemy HP of each armour type (contract enemies included). */
  hpByArmor: Record<ArmorType, number>;
  /** The Portal's attunement at the end (contracts used), and its highest slot level. */
  attunement: number;
  topSlotLevel: number;
  /** Expeditions that came back, and how many failed. */
  expeditions: number;
  expeditionsFailed: number;
  /** Epic and Legendary items gained in the run, from any source (merges included). */
  epics: number;
  legendaries: number;
}

const POLICIES: Record<string, () => Policy> = {
  sensible: () => sensible(),
  'heroes-only': () => sensible({ items: false, talents: false, contracts: false, rerolls: false, train: false }, 'heroes-only'),
  passive,
  'no-contracts': () => sensible({ contracts: false }, 'no-contracts'),
  'few-contracts': () => sensible({ contractLimit: 1 }, 'few-contracts'),
  'no-talents': () => sensible({ talents: false }, 'no-talents'),
  'no-items': () => sensible({ items: false }, 'no-items'),
  'no-command': () => sensible({ command: false }, 'no-command'),
  'no-train': () => sensible({ train: false }, 'no-train'),
  'no-drops': () => sensible({ drops: false }, 'no-drops'),
  'no-matchups': () => sensible({ matchups: false }, 'no-matchups'),
  'no-expeditions': () => sensible({ expeditions: false }, 'no-expeditions'),
  nothing: () => doNothing,
};

/** A loadout by name: none, one branch full (the first of its choice pair), or all of it. */
export function loadoutPerks(name: string): RunPerks {
  if (name === 'none') return NO_PERKS;
  // "node:rank,node": the named talents alone, at the given rank or their max (no prerequisites).
  if (name.includes(':') || LOADOUT.nodes.some((n) => n.id === name.split(',')[0])) {
    const ranks: Record<string, number> = {};
    for (const part of name.split(',')) {
      const [id, rank] = part.split(':');
      const node = LOADOUT.nodes.find((n) => n.id === id);
      if (!node) throw new Error(`unknown talent "${id}"`);
      ranks[node.id] = rank === undefined ? node.maxRank : Number(rank);
    }
    return runPerks(LOADOUT, ranks);
  }
  const branches = name === 'all' ? LOADOUT.branches.map((b) => b.id) : [name];
  if (!branches.every((id) => LOADOUT.branches.some((b) => b.id === id))) throw new Error(`unknown loadout "${name}"`);
  const ranks: Record<string, number> = {};
  const chosen = new Set<string>();
  for (const node of LOADOUT.nodes) {
    if (!branches.includes(node.branch)) continue;
    if (node.choice) {
      if (chosen.has(node.choice)) continue;
      chosen.add(node.choice);
    }
    ranks[node.id] = node.maxRank;
  }
  return runPerks(LOADOUT, ranks);
}

export function playRun(
  content: Content,
  seed: number,
  tier: number,
  heroPool: readonly string[] | undefined,
  policy: Policy,
  perks: RunPerks = NO_PERKS,
): RunResult {
  const sim = createSim(content, seed, { tier, heroPool, perks });
  let peakEnemies = 0;
  let leaksAtStart = 0;
  const waveSeconds: number[] = [];
  const waveLeaks: number[] = [];
  const gold = { kills: 0, waves: 0, contracts: 0 };
  let merges = 0;
  const gained = { epic: 0, legendary: 0 };
  const regularDrops = new Set<number>();
  const worn = new Set<number>();
  /** Each fielded hero's latest `totalDamage`, by uid, so a hero sold mid-run still counts. */
  const fielded = new Map<number, { defId: string; total: number }>();
  const hpByArmor = Object.fromEntries(ARMOR_TYPES.map((a) => [a, 0])) as Record<ArmorType, number>;
  const result = runHeadless(sim, {
    maxSteps: 2_000_000,
    onPrep: (s) => {
      policy.onPrep(s);
      leaksAtStart = s.state.stats.leaks;
      for (const h of [...s.state.heroes, ...s.state.bench]) for (const i of h.items) if (i && regularDrops.has(i.uid)) worn.add(i.uid);
    },
    onEvents: (s, events) => {
      if (s.state.enemies.length > peakEnemies) peakEnemies = s.state.enemies.length;
      for (const h of s.state.heroes) fielded.set(h.uid, { defId: h.defId, total: h.totalDamage });
      for (const e of events) {
        if (e.type === 'waveStart') {
          const wave = s.waves[e.wave - 1]!;
          for (const spawn of s.state.spawns) {
            const def = s.enemyDefs.get(spawn.enemyId)!;
            const trait = spawn.trait === undefined ? undefined : s.traitDefs.get(spawn.trait);
            hpByArmor[trait?.armorType ?? def.armorType] += spawnHp(def, wave, trait);
          }
        }
        if (e.type === 'itemsMerged') merges += 1;
        if (e.type === 'itemGained') {
          const rarity = s.itemDefs.get(e.itemId)!.rarity;
          if (rarity === 'epic' || rarity === 'legendary') gained[rarity] += 1;
        }
        if (e.type === 'kill') gold.kills += e.gold;
        else if (e.type === 'contractResult' && e.success && e.reward.kind === 'gold') gold.contracts += e.reward.amount;
        else if (e.type === 'itemDropped' && s.enemyDefs.get(e.enemyDefId)!.kind === 'regular') regularDrops.add(e.itemUid);
        if (e.type !== 'waveEnd' && e.type !== 'runLost') continue;
        if (e.type === 'waveEnd') gold.waves += e.gold;
        waveSeconds.push(s.state.waveTime);
        waveLeaks.push(s.state.stats.leaks - leaksAtStart);
      }
      policy.onEvents(s, events);
      // Items equipped during a wave (drops are equipped as they fall).
      for (const e of events) {
        if (e.type !== 'itemGained') continue;
        for (const h of [...s.state.heroes, ...s.state.bench]) for (const i of h.items) if (i && regularDrops.has(i.uid)) worn.add(i.uid);
      }
    },
  });
  const s = sim.state;
  for (const h of s.heroes) fielded.set(h.uid, { defId: h.defId, total: h.totalDamage });
  const damageByHero: Record<string, number> = {};
  for (const { defId, total } of fielded.values()) damageByHero[defId] = (damageByHero[defId] ?? 0) + total;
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
    goldKills: gold.kills,
    goldWaves: gold.waves,
    goldContracts: gold.contracts,
    commandBought: s.stats.commandBought,
    levelsTrained: s.stats.levelsTrained,
    merges,
    regularDrops: regularDrops.size,
    dropsWorn: worn.size,
    strongShare: s.stats.damage > 0 ? s.stats.strongDamage / s.stats.damage : 0,
    weakShare: s.stats.damage > 0 ? s.stats.weakDamage / s.stats.damage : 0,
    damageByHero,
    hpByArmor,
    attunement: s.attunement,
    topSlotLevel: Math.max(...s.portal.map((p) => p.level)),
    expeditions: s.stats.expeditions,
    expeditionsFailed: s.stats.expeditionsFailed,
    epics: gained.epic,
    legendaries: gained.legendary,
  };
}

/** Hero pool of an account that won each Adventure below `tier` once and played nothing else. */
export function realPool(tier: number): string[] {
  const p = PROGRESSION;
  let level = 1;
  let xp = 0;
  for (let t = 1; t < tier; t++) {
    xp += Math.round((p.runXp.perWave * CONTENT.waves.totalWaves + p.runXp.winBonus) * (1 + p.runXp.tierBonus * (t - 1)));
    while (xp >= Math.round(p.levelXp.base * Math.pow(p.levelXp.growth, level - 1))) {
      xp -= Math.round(p.levelXp.base * Math.pow(p.levelXp.growth, level - 1));
      level += 1;
    }
  }
  const pool = [...p.starterHeroes];
  for (const u of p.heroUnlocks) {
    if (u.rule.kind === 'level' ? level >= u.rule.level : tier > u.rule.tier) pool.push(u.heroId);
  }
  return pool;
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

/** Per run: gold by source, then how often each economy system was used. */
export function summarizeUsage(label: string, runs: RunResult[]): string {
  const avg = (f: (r: RunResult) => number, digits = 1): string => mean(runs.map(f)).toFixed(digits);
  return [
    label.padEnd(30),
    pad(avg((r) => r.goldKills, 0), 7),
    pad(avg((r) => r.goldWaves, 0), 7),
    pad(avg((r) => r.goldContracts, 0), 7),
    pad(avg((r) => r.commandBought), 8),
    pad(avg((r) => r.levelsTrained), 8),
    pad(avg((r) => r.merges), 7),
    pad(`${avg((r) => r.dropsWorn)}/${avg((r) => r.regularDrops)}`, 10),
    pad(`${(100 * mean(runs.map((r) => r.strongShare))).toFixed(1)}%`, 7),
    pad(`${(100 * mean(runs.map((r) => r.weakShare))).toFixed(1)}%`, 7),
    pad(`${avg((r) => r.attunement)}/${avg((r) => r.topSlotLevel)}`, 10),
    pad(`${avg((r) => r.expeditions)}/${avg((r) => r.expeditionsFailed)}`, 9),
    pad(`${avg((r) => r.epics)}/${avg((r) => r.legendaries, 2)}`, 10),
  ].join(' ');
}

export const USAGE_HEADER = [
  'run'.padEnd(30),
  pad('g kill', 7),
  pad('g wave', 7),
  pad('g contr', 7),
  pad('command', 8),
  pad('trained', 8),
  pad('merges', 7),
  pad('drops', 10),
  pad('strong', 7),
  pad('weak', 7),
  pad('attune/lv', 10),
  pad('exped/f', 9),
  pad('epic/leg', 10),
].join(' ');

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

/**
 * Hits-to-kill report. The sensible bot plays Adventure 1 with the starter pool
 * and every Kaede it fields is sampled before waves 1, 5, 10, 15 and 25. A hit
 * is one basic attack without a crit or a talent proc: damage minus armor.
 */
function hitsReport(content: Content, firstSeed: number, seeds: number): void {
  const heroId = 'kaede';
  const marks = [1, 5, 10, 15, 25];
  const def = content.heroes.find((h) => h.id === heroId)!;
  const samples = new Map<number, Array<{ level: number; trained: number; damage: number }>>(marks.map((w) => [w, []]));
  for (let seed = firstSeed; seed < firstSeed + seeds; seed++) {
    const inner = sensible();
    const probe: Policy = {
      name: 'probe',
      onPrep(sim) {
        inner.onPrep(sim);
        const list = samples.get(sim.state.wave + 1);
        if (!list) return;
        for (const h of sim.state.heroes) if (h.defId === heroId) list.push({ level: h.level, trained: h.trained, damage: h.stats.damage });
      },
      onEvents: (sim, events) => inner.onEvents(sim, events),
    };
    playRun(content, seed * 7919, 1, PROGRESSION.starterHeroes, probe);
  }
  const waves = buildWaves(content, 1, 1);
  const minDamage = content.balance.minDamage;
  // Her attack type against the enemy kind's armour type multiplies what is left after armor.
  let multiplier = 1;
  const hits = (hp: number, armor: number, damage: number): string =>
    String(Math.ceil(hp / Math.max(minDamage, Math.round((damage - armor) * multiplier))));
  const level1 = deriveHeroStats(def, 1, content.balance).damage;
  console.log(`\nHits to kill, A1, ${def.name}: basic attack, no crit, no talent proc, her attack type against the kind's armour type. ${seeds} sensible runs, starter pool; level and damage are medians.`);
  console.log(`${'wave'.padEnd(6)}${'enemy'.padEnd(18)}${pad('hp', 6)}${pad('armor', 6)} ${pad('level 1', 10)} ${pad('XP only', 12)} ${pad('trained', 12)} ${pad('equipped', 12)}`);
  for (const w of marks) {
    const list = samples.get(w)!;
    const wave = waves[w - 1]!;
    const xpLevel = list.length ? median(list.map((x) => x.level - x.trained)) : 1;
    const level = list.length ? median(list.map((x) => x.level)) : 1;
    const equipped = list.length ? median(list.map((x) => x.damage)) : NaN;
    const xpDamage = deriveHeroStats(def, xpLevel, content.balance).damage;
    const trainedDamage = deriveHeroStats(def, level, content.balance).damage;
    for (const enemy of content.enemies) {
      if (enemy.kind !== 'regular' || enemy.minWave > w) continue;
      const hp = spawnHp(enemy, wave);
      multiplier = content.balance.damageTable[def.attack.type][enemy.armorType];
      console.log(
        `${String(w).padEnd(6)}${enemy.name.padEnd(18)}${pad(hp, 6)}${pad(enemy.armor, 6)} ` +
          `${pad(`${hits(hp, enemy.armor, level1)} (${Math.round(level1)})`, 10)} ` +
          `${pad(`${hits(hp, enemy.armor, xpDamage)} (L${xpLevel})`, 12)} ` +
          `${pad(`${hits(hp, enemy.armor, trainedDamage)} (L${level})`, 12)} ` +
          `${pad(list.length ? `${hits(hp, enemy.armor, equipped)} (${Math.round(equipped)})` : '-', 12)}`,
      );
    }
    console.log(`      ${list.length} samples of a fielded ${def.name} before wave ${w}`);
  }
}

/** Applies `--set a.b.c=value` overrides to a copy of the content. Arrays of definitions are addressed by id. */
export function withOverrides(content: Content, args: string[]): Content {
  const copy = structuredClone(content);
  for (let i = 0; i < args.length; i++) {
    if (args[i] !== '--set') continue;
    const [path, raw] = (args[i + 1] ?? '').split('=');
    if (!path || raw === undefined) throw new Error('--set needs PATH=VALUE');
    const keys = path.split('.');
    let node: unknown = copy;
    for (const key of keys.slice(0, -1)) {
      node = Array.isArray(node) && !/^\d+$/.test(key) ? node.find((entry: { id?: string }) => entry.id === key) : (node as Record<string, unknown>)[key];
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
  /** A pool name and the hero ids for a tier (undefined = every hero). */
  const pools: Array<[string, (tier: number) => readonly string[] | undefined]> = [];
  if (!poolArg || poolArg === 'starter') pools.push(['starter', () => PROGRESSION.starterHeroes]);
  if (!poolArg || poolArg === 'all') pools.push(['all', () => undefined]);
  if (poolArg === 'real') pools.push(['real', realPool]);
  const usage = args.includes('--usage');
  const firstSeed = Number(option(args, 'first-seed') ?? 1);
  const policyArg = option(args, 'policy');
  const policyNames = policyArg ? policyArg.split(',') : ['sensible', 'nothing'];
  const loadoutName = option(args, 'loadout') ?? 'none';
  const perks = loadoutPerks(loadoutName);
  if (loadoutName !== 'none') console.log(`loadout: ${loadoutName}`);

  const content = withOverrides(CONTENT, args);
  console.log(`${seeds} seeds per row. s/wave = game seconds per wave played. contracts = paid/failed per run. hp left = citadel HP of won runs.`);
  console.log(HEADER);
  const started = Date.now();
  const usageLines: string[] = [];
  const perWave: Array<[string, RunResult[]]> = [];
  for (const policyName of policyNames) {
    const make = POLICIES[policyName];
    if (!make) throw new Error(`unknown policy "${policyName}". Known: ${Object.keys(POLICIES).join(', ')}`);
    for (const [poolName, pool] of pools) {
      if (policyName === 'nothing' && poolName !== pools[0]![0]) continue; // the pool does not matter when nothing is bought
      for (const tier of tiers) {
        const runs: RunResult[] = [];
        for (let seed = firstSeed; seed < firstSeed + seeds; seed++) runs.push(playRun(content, seed * 7919, tier, pool(tier), make(), perks));
        const label = `A${tier} ${policyName} (${poolName} pool)`;
        console.log(summarize(label, runs));
        perWave.push([label, runs]);
        usageLines.push(summarizeUsage(label, runs));
      }
    }
  }
  if (usage) {
    console.log('\nPer run: gold from kills, wave clears and contract rewards; Command bought; levels trained; items merged; regular drops worn/dropped; damage share dealt strong (type beats armour) and weak (armour resists); Portal attunement and highest slot level at the end; expeditions back/failed; Epic and Legendary items gained.');
    console.log(USAGE_HEADER);
    for (const line of usageLines) console.log(line);
  }
  console.log(`done in ${((Date.now() - started) / 1000).toFixed(1)} s`);

  if (args.includes('--waves')) {
    for (const [label, runs] of perWave) {
      console.log(`\n${label}, per wave: runs that reached it, average seconds, average leaks, share of runs that leaked`);
      for (let w = 0; w < content.waves.totalWaves; w++) {
        const reached = runs.filter((r) => r.waveSeconds.length > w);
        if (reached.length === 0) break;
        const leaked = reached.filter((r) => r.waveLeaks[w]! > 0).length;
        console.log(
          `  wave ${pad(w + 1, 2)} ${pad(reached.length, 4)} ${pad(mean(reached.map((r) => r.waveSeconds[w]!)).toFixed(1), 7)} s ${pad(mean(reached.map((r) => r.waveLeaks[w]!)).toFixed(2), 6)} ${pad(`${Math.round((100 * leaked) / reached.length)}%`, 5)}`,
        );
      }
      const first = runs.map((r) => r.waveLeaks.findIndex((l) => l > 0) + 1).filter((w) => w > 0);
      console.log(
        `  first leak: ${first.length}/${runs.length} runs leaked, on wave ${first.length === 0 ? '-' : `${Math.min(...first)} to ${Math.max(...first)}, median ${median(first)}`}`,
      );
    }
  }
  if (args.includes('--hits')) hitsReport(content, firstSeed, seeds);
  if (args.includes('--types')) {
    console.log('\nEnemy HP by armour type (all runs of a row summed), and the damage multiplier each attack type averages over it.');
    for (const [label, runs] of perWave) {
      const hp = Object.fromEntries(ARMOR_TYPES.map((a) => [a, runs.reduce((sum, r) => sum + r.hpByArmor[a], 0)])) as Record<ArmorType, number>;
      const total = Object.values(hp).reduce((a, b) => a + b, 0);
      const shares = ARMOR_TYPES.map((a) => `${a} ${((100 * hp[a]) / total).toFixed(1)}%`).join(', ');
      const means = ATTACK_TYPES.map((t) => `${t} ${(ARMOR_TYPES.reduce((sum, a) => sum + hp[a] * content.balance.damageTable[t][a], 0) / total).toFixed(3)}`).join(', ');
      console.log(`${label}: ${shares}\n  ${means}`);
    }
  }
  // One line per row for tools that split a table over several processes: label, wins, runs, waves cleared summed.
  if (args.includes('--raw')) {
    for (const [label, runs] of perWave) {
      const cleared = runs.reduce((sum, r) => sum + r.cleared, 0);
      const hpLeft = runs.filter((r) => r.won).reduce((sum, r) => sum + r.baseHp, 0);
      console.log(`RAW\t${label}\t${runs.filter((r) => r.won).length}\t${runs.length}\t${cleared}\t${hpLeft}`);
    }
  }
  if (args.includes('--share')) {
    console.log('\nShare of the team\'s damage by hero (overkill excluded), all runs of a row summed, and the share of runs that fielded her.');
    for (const [label, runs] of perWave) {
      const total: Record<string, number> = {};
      const runsWith: Record<string, number> = {};
      for (const r of runs) {
        for (const [id, d] of Object.entries(r.damageByHero)) {
          total[id] = (total[id] ?? 0) + d;
          runsWith[id] = (runsWith[id] ?? 0) + 1;
        }
      }
      const sum = Object.values(total).reduce((a, b) => a + b, 0);
      const parts = Object.entries(total)
        .sort((a, b) => b[1] - a[1])
        .map(([id, d]) => `${id} ${((100 * d) / sum).toFixed(1)}% (in ${Math.round((100 * runsWith[id]!) / runs.length)}% of runs)`);
      console.log(`${label}: ${parts.join(', ')}`);
    }
  }

}
