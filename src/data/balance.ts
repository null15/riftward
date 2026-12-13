import type { BalanceDef, WaveCurveDef } from '../sim/types';

/** Global tuning numbers. Formulas that use them live in sim/stats.ts and sim/sim.ts. */
export const BALANCE: BalanceDef = {
  baseHp: 20,
  startGold: 100,
  levelCap: 15,
  // Harder levelling (owner, 2026-12-12, ask A06: "Make lvling harder"): 34 XP for level 2, then
  // 40% more per level (was 30 and 30%). XP alone ends a run near level 10 (was 12).
  xpBase: 34,
  xpGrowth: 1.4,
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
  // Slots open at levels 1, 4, 7 and 10 (were 8 and 12 for the last two): with the harder levelling
  // of ask A06 a level-12 ultimate came on wave 20 for a trained hero and never from XP alone.
  talentSlotLevels: [1, 4, 7, 10],
  talentOfferSize: 3,
  inventorySlots: 6,
  mergeCount: 3,
  // Merging three items rolls the result's rarity (owner, 2026-12-12, ask A21: "if you want to fuse
  // 3 common to 1 uncommon you have like 30% chance for uncommon, 65% for common and 5% for rare").
  // Each step up is a little harder; Legendary cannot be merged further.
  mergeOdds: {
    common: { common: 65, uncommon: 30, rare: 5 },
    uncommon: { uncommon: 68, rare: 28, epic: 4 },
    rare: { rare: 72, epic: 25, legendary: 3 },
    epic: { epic: 85, legendary: 15 },
  },
  burnInterval: 0.5,
  crowdControl: { slowCap: 0.7, bossSlow: 0.5, eliteFactor: 0.5, stunCap: 3, stunGrace: 1, knockbackGap: 1.5 },
  waveClearGold: { base: 30, perWave: 1.5 },
  // Command (DESIGN.md 3.4): one hero on the field for free (owner, 2026-12-12:
  // "start should be 1/1"); the nth purchase costs prices[n - 1]. Cheap up to
  // the 5th hero, so a team grows on waves 2 to 5 about as it did when Command
  // began at 4 for free. Tuned with the bot (3.7).
  command: { start: 1, max: 8, prices: [5, 5, 10, 20, 50, 80, 110] },
  // Train: 15 gold for level 2, then 14 more per level (197 for level 15; was 10 and 8, 114 for 15).
  train: { base: 15, perLevel: 14 },
  // The Builder walks 3.5 cells a second and finishes a new hero in 2.5 seconds of work (DESIGN.md 3.2).
  builder: { speed: 3.5, finishSeconds: 2.5 },
  // Moving a hero on the field: 10 gold, then 15 more for each earlier move of hers.
  move: { base: 10, step: 15 },
  // Regular enemies drop an item with chance perThreat * threat: 0.4% for a
  // Rift Slime, 1.4% for a Shard Construct, 2.5 times that for contract enemies.
  drops: {
    perThreat: 0.004,
    contractMult: 2.5,
    odds: {
      first: { common: 70, uncommon: 25, rare: 5, epic: 0, legendary: 0 },
      // Tightened with the merge odds (A21): Legendary drops are rare.
      last: { common: 35, uncommon: 35, rare: 22, epic: 7, legendary: 1 },
    },
  },
  // Attack type (rows) against armour type (columns), after flat armor (DESIGN.md 3.2). Light
  // blades find the gaps in Heavy plate (owner, 2026-12-12); Piercing brings down Flying packs.
  // Every armour type has an attack type it is weak to and one it resists, no row beats another
  // everywhere, and the Fortified elites and bosses take at most 30% more from anything.
  damageTable: {
    light: { unarmored: 1.1, light: 0.9, heavy: 1.5, spirit: 0.6, flying: 0.75, fortified: 1 },
    heavy: { unarmored: 1.05, light: 1.3, heavy: 0.75, spirit: 0.8, flying: 0.6, fortified: 1.3 },
    piercing: { unarmored: 1.2, light: 1.5, heavy: 0.6, spirit: 1, flying: 1.5, fortified: 0.8 },
    arcane: { unarmored: 1, light: 0.75, heavy: 1.2, spirit: 1.4, flying: 1.25, fortified: 0.9 },
    celestial: { unarmored: 0.8, light: 1, heavy: 1, spirit: 1.5, flying: 1, fortified: 1.15 },
  },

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
      // Tightened with the merge odds (A21): a Legendary is one offer in 50 on the last wave (was 7).
      last: { common: 20, uncommon: 35, rare: 30, epic: 13, legendary: 2 },
    },
  },
  // The Portal (DESIGN.md 3.5, ask A18): five slots, difficulty 1 to 5 left to right. A signed slot
  // refills this many waves after its wave starts (2: empty for one prep phase).
  // Slot levels and attunement (ask A27: "each portal used +1 level on that meaning harder but better
  // stuff, certain thresholds unlock some stuff"): a used slot gains a level, up to 10; each level above 1
  // adds 12% enemies and 18% gold and XP, and from level 6 an item reward is one rarity better (two from
  // 10). Attunement (uses this run) unlocks the perks below and the expeditions (expeditions.ts).
  portal: {
    cooldowns: [2, 2, 3, 3, 4],
    maxLevel: 10,
    countPerLevel: 0.12,
    rewardPerLevel: 0.1,
    rarityUpLevels: [8],
    perks: [
      { id: 'quickened', name: 'Quickened Portal', text: 'Slots rest 1 wave less.', attunement: 8, cooldown: 1 },
      { id: 'spoils', name: 'Pact Spoils', text: 'Paid contracts also drop an item.', attunement: 15, spoils: true },
      { id: 'tithe', name: 'Rift Tithe', text: 'Contract enemies pay +25% gold.', attunement: 20, tithe: 0.25 },
    ],
  },
  // Expeditions (ask A27): 75% at the recommended level, 10 points per level above or below, 40 to 95%.
  // A failure still brings 40% of the gold and XP, no item. Ask A48: a destination favours one trait
  // (+15 points for a hero with it) and shuns another (-15 points), inside the same limits.
  expedition: { chance: { base: 0.75, perLevel: 0.1, min: 0.4, max: 0.95 }, failShare: 0.4, affinity: { favoured: 0.15, shunned: 0.15 } },
  // Rolled item stats (DESIGN.md 3.3, ask A27: "gear stats"): affixes per rarity, each a different stat,
  // worth (base + perLevel * item level) * scale[rarity] * a roll of 0.8 to 1.2. Item level is the wave
  // (plus the slot level for contract rewards, the destination's bonus for expedition loot).
  gear: {
    count: { common: 0, uncommon: 1, rare: 2, epic: 2, legendary: 3 },
    scale: { common: 1, uncommon: 1, rare: 1.2, epic: 1.4, legendary: 1.7 },
    roll: { min: 0.8, max: 1.2 },
    affixes: [
      { stat: 'str', mode: 'add', base: 1, perLevel: 0.16, weight: 8, step: 1 },
      { stat: 'agi', mode: 'add', base: 1, perLevel: 0.16, weight: 8, step: 1 },
      { stat: 'int', mode: 'add', base: 1, perLevel: 0.16, weight: 8, step: 1 },
      { stat: 'damage', mode: 'add', base: 1, perLevel: 0.2, weight: 10, step: 1 },
      { stat: 'attackSpeed', mode: 'mul', base: 0.01, perLevel: 0.0012, weight: 8, step: 0.01 },
      { stat: 'critChance', mode: 'add', base: 0.005, perLevel: 0.0006, weight: 6, step: 0.005 },
      { stat: 'critMultiplier', mode: 'add', base: 0.03, perLevel: 0.003, weight: 4, step: 0.01 },
      { stat: 'range', mode: 'add', base: 0.05, perLevel: 0.004, weight: 4, step: 0.05 },
      { stat: 'abilityPower', mode: 'add', base: 1, perLevel: 0.25, weight: 6, step: 1 },
      { stat: 'maxMana', mode: 'add', base: 3, perLevel: 0.6, weight: 3, step: 1 },
      { stat: 'manaRegen', mode: 'add', base: 0.1, perLevel: 0.016, weight: 4, step: 0.05 },
      { stat: 'stunPower', mode: 'mul', base: 0.02, perLevel: 0.0012, weight: 3, step: 0.01 },
    ],
  },
};

/** Wave schedule and difficulty curve for one Adventure (DESIGN.md section 2). */
export const WAVES: WaveCurveDef = {
  totalWaves: 25,
  // Base 2 (was 9): early waves have fewer mobs now that each takes several
  // hits, so one new hero still holds wave 1.
  budget: { base: 2, linear: 3.4, quadratic: 0.12 },
  // Cubic 0.007 (was 0.0102) after asks A17 to A23: no banes, harder levelling and
  // rarer merges made late heroes weaker, so late waves have about 20% less HP.
  // Cubic 0.0085 after ask A27: rolled gear stats, Portal levels and expeditions make heroes about
  // 10% stronger, more so late in a run (affixes grow with the item level). Wave 1 is unchanged.
  hpGrowth: { linear: 0.2, quadratic: 0.03, cubic: 0.0085 },
  // Regular mobs have 2.8x HP on wave 1, fading to 1x on wave 10: a level-1
  // hero needs three hits or more on a wave-1 mob (112 HP against Aurel's 54),
  // and a player who only buys a hero or two leaks from wave 5 and loses
  // Adventure 1 (DESIGN.md 3.7).
  regularHp: { start: 2.8, until: 10 },
  xpGrowth: 0.06,
  // Kill gold grows 4% a wave (x1.96 on wave 25), so kills pay beside contracts.
  bountyGrowth: 0.04,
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
  // Pack traits (DESIGN.md 3.6, ask A23): from wave 4 each pack of regulars has a 40% chance of one.
  // `threat` charges the trait to the budget: a Hulking pack has half as many enemies, each twice the HP.
  traitFromWave: 4,
  traitChance: 0.4,
  traits: [
    {
      id: 'swift',
      name: 'Swift',
      description: 'Moves 30% faster, with 20% less health.',
      kinds: ['rift-slime', 'swarmling', 'wisp', 'construct'],
      speed: 0.3,
      hp: 0.8,
      threat: 1,
    },
    {
      id: 'hulking',
      name: 'Hulking',
      description: 'Twice the health, half as many.',
      kinds: ['rift-slime', 'swarmling', 'wisp', 'construct'],
      hp: 2,
      threat: 2,
    },
    {
      id: 'teeming',
      name: 'Teeming',
      description: 'Half the health, twice as many.',
      kinds: ['rift-slime', 'swarmling', 'wisp', 'construct'],
      hp: 0.5,
      threat: 0.5,
    },
    {
      id: 'winged',
      name: 'Winged',
      description: 'Takes to the air: Flying armour.',
      kinds: ['swarmling', 'wisp'],
      armorType: 'flying',
      threat: 1,
    },
    {
      id: 'ironclad',
      name: 'Ironclad',
      description: 'Grown a shell: Heavy armour and 2 more armor.',
      kinds: ['rift-slime', 'swarmling'],
      armorType: 'heavy',
      armor: 2,
      threat: 1.1,
    },
    {
      id: 'spectral',
      name: 'Spectral',
      description: 'Half in the void: Spirit armour.',
      kinds: ['rift-slime', 'swarmling', 'construct'],
      armorType: 'spirit',
      threat: 1,
    },
  ],
};
