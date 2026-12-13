import { clampTier, enemyModsOf, pickAffixes, traitModsOf } from './adventure';
import { builderFinish, builderMove, isFinished, newBuilder, updateBuilder } from './builder';
import { heroAct, updateEnemies } from './combat';
import { openContracts, refreshPortal, setContract, settleContracts } from './contracts';
import { DT, OK, TICK_RATE, fail, type Sim } from './core';
import { buyCommand, trainHero } from './economy';
import { drawExpeditions, recallExpedition, returnExpeditions, sendExpedition } from './expeditions';
import { benchHero, pickTalent, placeHero, recomputeStats, sellHero } from './heroes';
import { equipItem, giveRandomItem, mergeItems, sellItem, unequipItem } from './items';
import { NO_PERKS, boosted, discounted, interestGold, mendedLives, shareMult, startGold, startLives, withEnemyPerks } from './perks';
import { gearSeed } from './gear';
import { buildMap } from './map';
import { RARITIES } from './rarity';
import { rngSeed } from './rng';
import { buyHero, buyItem, emptyShop, lockOffer, openShop, rerollShop } from './shop';
import type { Command, CommandResult, Content, ItemDef, Rarity, SimEvent, SimOptions, TalentDef, WaveDef, WaveMvp } from './types';
import { buildWaves, spawnHp } from './waves';

export { DT, TICK_RATE, type Sim };

/**
 * Starts a run in the prep phase of wave 1 with the starting gold, the first
 * shop and the first portal contracts. Throws when the content is inconsistent.
 */
export function createSim(content: Content, seed: number, options: SimOptions = {}): Sim {
  const tier = clampTier(content, options.tier);
  const affixes = pickAffixes(content, tier, seed);
  const waves = buildWaves(content, seed, tier);
  const enemyDefs = new Map(content.enemies.map((e) => [e.id, e]));
  for (const wave of waves) {
    for (const s of wave.spawns) {
      if (!enemyDefs.has(s.enemyId)) throw new Error(`wave ${wave.number} uses unknown enemy "${s.enemyId}"`);
    }
  }
  const heroDefs = new Map(content.heroes.map((h) => [h.id, h]));
  const talentDefs = new Map<string, TalentDef>();
  for (const hero of content.heroes) {
    for (const talent of hero.talents) {
      if (talentDefs.has(talent.id)) throw new Error(`duplicate talent id "${talent.id}"`);
      talentDefs.set(talent.id, talent);
    }
  }
  const itemDefs = new Map(content.items.map((i) => [i.id, i]));
  const itemsByRarity = {} as Record<Rarity, ItemDef[]>;
  for (const r of RARITIES) itemsByRarity[r] = content.items.filter((i) => i.rarity === r);
  const heroPool = (options.heroPool ?? content.heroes.map((h) => h.id)).filter((id) => heroDefs.has(id));
  const perks = options.perks ?? NO_PERKS;
  const heroPrices = heroPool.map((id) => discounted(content.balance.shop.heroPrice[heroDefs.get(id)!.rarity], perks.heroDiscount));
  const cheapestHero = heroPrices.length > 0 ? Math.min(...heroPrices) : 0;

  const traitDefs = new Map(content.waves.traits.map((t) => [t.id, t]));
  // The runes' enemy speed and armor ride on the affixes' modifiers, so every reader (combat, the enemy card) sees them.
  const traitMods = new Map(content.waves.traits.map((t) => [t.id, withEnemyPerks(traitModsOf(affixes, t), perks)]));

  const map = buildMap(content.map);
  const sim: Sim = {
    content,
    map,
    tier,
    affixes,
    enemyMods: withEnemyPerks(enemyModsOf(affixes), perks),
    traitDefs,
    traitMods,
    waves,
    heroDefs,
    talentDefs,
    itemDefs,
    itemsByRarity,
    enemyDefs,
    expeditions: drawExpeditions(content, seed),
    perks,
    state: {
      tick: 0,
      freeLeaksUsed: 0,
      rng: rngSeed(seed),
      gearRng: gearSeed(seed),
      phase: 'prep',
      tier,
      affixes: affixes.map((a) => a.id),
      wave: 0,
      waveTime: 0,
      spawns: [],
      spawnCursor: 0,
      gold: startGold(content.balance.startGold, perks, cheapestHero),
      goldCarry: 0,
      command: Math.max(1, content.balance.command.start + perks.startCommand),
      baseHp: startLives(content.balance.baseHp, perks),
      speed: 1,
      focusId: null,
      nextId: 1,
      heroPool,
      builder: newBuilder(map),
      heroes: [],
      bench: [],
      enemies: [],
      stash: [],
      shop: { heroes: [], items: [], rerolls: 0, rerollCost: 0 },
      contracts: [],
      portal: content.balance.portal.cooldowns.map((_, i) => ({ difficulty: i + 1, readyWave: 0, level: 1 })),
      attunement: 0,
      expeditions: [],
      stats: {
        kills: 0,
        leaks: 0,
        damage: 0,
        goldEarned: 0,
        itemsMerged: 0,
        contractsWon: 0,
        contractsFailed: 0,
        wavesCleared: 0,
        commandBought: 0,
        levelsTrained: 0,
        itemsDropped: 0,
        strongDamage: 0,
        weakDamage: 0,
        expeditions: 0,
        expeditionsFailed: 0,
      },
    },
    events: [],
  };
  sim.state.shop = emptyShop(sim);
  openShop(sim);
  refreshPortal(sim);
  for (let i = 0; i < perks.startItems; i++) giveRandomItem(sim, 'common', 'loadout', 1);
  sim.events = []; // the opening rolls are not news
  return sim;
}

/** Returns the events produced since the last call and clears the queue. */
export function drainEvents(sim: Sim): SimEvent[] {
  const out = sim.events;
  sim.events = [];
  return out;
}

// ---------- commands ----------

/** The only way the outside world changes the simulation. */
export function dispatch(sim: Sim, cmd: Command): CommandResult {
  const s = sim.state;
  if (s.phase === 'won' || s.phase === 'lost') return fail('the run is over');

  switch (cmd.type) {
    case 'buyHero':
      return buyHero(sim, cmd.slot);
    case 'buyItem':
      return buyItem(sim, cmd.slot);
    case 'rerollShop':
      return rerollShop(sim, cmd.kind);
    case 'lockOffer':
      return lockOffer(sim, cmd.kind, cmd.slot, cmd.locked);
    case 'placeHero':
      return placeHero(sim, cmd.heroUid, cmd.col, cmd.row);
    case 'benchHero':
      return benchHero(sim, cmd.heroUid);
    case 'sellHero':
      return sellHero(sim, cmd.heroUid);
    case 'equipItem':
      return equipItem(sim, cmd.itemUid, cmd.heroUid, cmd.slot);
    case 'unequipItem':
      return unequipItem(sim, cmd.heroUid, cmd.slot);
    case 'mergeItems':
      return mergeItems(sim, cmd.itemUids);
    case 'sellItem':
      return sellItem(sim, cmd.itemUid);
    case 'pickTalent':
      return pickTalent(sim, cmd.heroUid, cmd.slot, cmd.talentId);
    case 'setContract':
      return setContract(sim, cmd.contractId, cmd.accepted);
    case 'buyCommand':
      return buyCommand(sim);
    case 'trainHero':
      return trainHero(sim, cmd.heroUid);
    case 'sendExpedition':
      return sendExpedition(sim, cmd.heroUid, cmd.expeditionId);
    case 'recallExpedition':
      return recallExpedition(sim, cmd.heroUid);
    case 'startWave':
      return startWave(sim);
    case 'builderFinish':
      return builderFinish(sim, cmd.heroUid);
    case 'builderMove':
      return builderMove(sim, cmd.col, cmd.row, cmd.x, cmd.y);

    case 'setFocus': {
      if (cmd.enemyId !== null && !s.enemies.some((e) => e.id === cmd.enemyId && e.hp > 0)) return fail('no such enemy');
      if (cmd.heroUids === undefined || cmd.heroUids.length === 0) {
        // An order for everyone replaces every personal order.
        s.focusId = cmd.enemyId;
        for (const h of s.heroes) h.focusId = null;
        return OK;
      }
      const heroes = cmd.heroUids.map((uid) => s.heroes.find((h) => h.uid === uid));
      if (heroes.some((h) => !h)) return fail('no such hero on the field');
      for (const h of heroes) h!.focusId = cmd.enemyId;
      return OK;
    }

    case 'setSpeed': {
      if (cmd.speed !== 1 && cmd.speed !== 2 && cmd.speed !== 3) return fail('speed must be 1, 2 or 3');
      s.speed = cmd.speed;
      return OK;
    }
  }
}

function startWave(sim: Sim): CommandResult {
  const s = sim.state;
  if (s.phase !== 'prep') return fail('a wave is already running');
  const wave = sim.waves[s.wave];
  if (!wave) return fail('no waves left');
  s.wave += 1;
  s.phase = 'combat';
  s.waveTime = 0;
  s.spawnCursor = 0;
  s.spawns = openContracts(sim, wave.spawns);
  for (const h of s.heroes) {
    h.cooldown = 0;
    h.mana = h.stats.maxMana;
    h.slotCooldowns.fill(0);
    h.waveDamage = 0;
    h.waveKills = 0;
    h.waveTopHit = 0;
  }
  sim.events.push({ type: 'waveStart', wave: wave.number, kind: wave.kind, contracts: s.contracts.filter((c) => c.accepted).length });
  return OK;
}

// ---------- step ----------

/**
 * Advances the simulation by one fixed step of DT seconds. In the prep phase
 * only the Builder moves (walking and finishing heroes): the prep phase stays
 * untimed, with no countdown, and `tick` and `waveTime` stand still. After the
 * run nothing moves. Game speed is the caller's job (call step more often);
 * `state.speed` only records the player's choice.
 */
export function step(sim: Sim): void {
  const s = sim.state;
  if (s.phase === 'prep') {
    updateBuilder(sim);
    return;
  }
  if (s.phase !== 'combat') return;
  const wave = sim.waves[s.wave - 1]!;

  s.tick += 1;
  s.waveTime += DT;

  spawnDue(sim, wave);
  updateEnemies(sim);
  if (s.phase !== 'combat') return; // a leak ended the run
  updateBuilder(sim);

  // An unfinished hero waits for the Builder: no attacks, no casts.
  for (const hero of s.heroes) if (isFinished(hero)) heroAct(sim, hero);

  if (s.enemies.some((e) => e.hp <= 0)) s.enemies = s.enemies.filter((e) => e.hp > 0);
  if (s.spawnCursor >= s.spawns.length && s.enemies.length === 0) endWave(sim, wave);
}

function spawnDue(sim: Sim, wave: WaveDef): void {
  const s = sim.state;
  while (s.spawnCursor < s.spawns.length && s.spawns[s.spawnCursor]!.t <= s.waveTime) {
    const spawn = s.spawns[s.spawnCursor]!;
    const def = sim.enemyDefs.get(spawn.enemyId)!;
    const trait = spawn.trait === undefined ? undefined : sim.traitDefs.get(spawn.trait);
    const hp = spawnHp(def, wave, trait) * (1 + sim.perks.enemyHp) * (def.kind === 'regular' ? 1 : shareMult(sim.perks.bossHp));
    const start = sim.map.points[0]!;
    s.enemies.push({
      id: s.nextId++,
      defId: def.id,
      hp,
      maxHp: hp,
      dist: 0,
      prevDist: 0,
      x: start.x,
      y: start.y,
      stun: 0,
      stunned: 0,
      stunGrace: 0,
      pushGate: 0,
      statuses: [],
      contractId: spawn.contractId ?? null,
      armorType: trait?.armorType ?? def.armorType,
      trait: trait ? trait.id : null,
      damageBy: {},
    });
    s.spawnCursor += 1;
  }
}

function endWave(sim: Sim, wave: WaveDef): void {
  const s = sim.state;
  const reward = sim.content.balance.waveClearGold;
  // Interest is paid on the gold the player kept through the wave, before the clear reward.
  const gold = boosted(Math.round(reward.base + reward.perWave * wave.number), sim.perks.waveGold) + interestGold(s.gold, sim.perks);
  s.gold += gold;
  s.stats.goldEarned += gold;
  s.stats.wavesCleared += 1;
  s.baseHp = mendedLives(s.baseHp, startLives(sim.content.balance.baseHp, sim.perks), s.stats.wavesCleared, sim.perks);
  s.focusId = null;
  s.spawns = [];
  s.spawnCursor = 0;

  let mvp: WaveMvp | null = null;
  for (const h of s.heroes) {
    h.focusId = null;
    if (h.buffs.length > 0) {
      h.buffs = [];
      recomputeStats(sim, h);
    }
    if (h.waveDamage > 0 && (!mvp || h.waveDamage > mvp.damage)) {
      mvp = { heroUid: h.uid, heroId: h.defId, damage: h.waveDamage, kills: h.waveKills, topHit: h.waveTopHit };
    }
  }
  sim.events.push({ type: 'waveEnd', wave: wave.number, gold, mvp });
  settleContracts(sim);

  if (wave.number >= sim.waves.length) {
    s.phase = 'won';
    sim.events.push({ type: 'runWon' });
    return;
  }
  s.phase = 'prep';
  // Heroes back from an expedition come first, so the new shop does not offer them.
  returnExpeditions(sim);
  openShop(sim);
  refreshPortal(sim);
}
