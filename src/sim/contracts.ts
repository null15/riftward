import { isFinished } from './builder';
import { OK, fail, type Sim } from './core';
import { grantXp } from './heroes';
import { giveRandomItem } from './items';
import { boosted } from './perks';
import { nextRarity } from './rarity';
import { pick, pickWeighted } from './rng';
import type { CommandResult, ContractDef, ContractReward, ContractState, WaveSpawn } from './types';
import { waveBudget } from './waves';

/**
 * Portal contracts (DESIGN.md section 3.5, ask A18). The Portal has five slots
 * ordered by difficulty, 1 (left, easiest) to 5 (right, hardest). Each slot
 * holds one contract of its difficulty: extra enemies in the next wave for a
 * stated reward. Between waves the player signs any number of them. A signed
 * contract's enemies join the next wave; its slot goes on cooldown from that
 * wave's start and refills, with a new contract of the same difficulty drawn
 * with the run's RNG, in the prep phase `cooldown` waves later. An offer that
 * is not signed stays in its slot from wave to wave; its enemy count and
 * reward follow the wave it would be signed for. The reward is paid at wave
 * end only if none of the contract's enemies reached the citadel.
 */

/** The wave the player is preparing for. */
const comingWave = (sim: Sim): number => sim.state.wave + 1;

/** One slot of the Portal as the HUD shows it. */
export interface PortalSlotView {
  /** 0-based, left to right. */
  slot: number;
  /** 1 (easiest) to 5 (hardest). */
  difficulty: number;
  /** The contract on offer or signed, or null while the slot cools down. */
  contract: ContractState | null;
  /** Prep phases until the slot refills: 0 while it holds a contract, 1 when it refills before the wave after next ... */
  readyIn: number;
}

/** The five slots, left (easiest) to right (hardest). */
export function portalSlots(sim: Sim): PortalSlotView[] {
  const s = sim.state;
  return s.portal.map((p, slot) => {
    const contract = s.contracts.find((c) => c.slot === slot) ?? null;
    // Between waves the current prep phase is wave s.wave + 1's; during a wave so is the next one.
    return { slot, difficulty: p.difficulty, contract, readyIn: contract ? 0 : Math.max(0, p.readyWave - comingWave(sim)) };
  });
}

/**
 * Called when a run starts and at the start of every prep phase: rescales every
 * offer that waits unsigned to the coming wave, and refills every empty slot
 * whose cooldown is over.
 */
export function refreshPortal(sim: Sim): void {
  const s = sim.state;
  const wave = comingWave(sim);
  s.portal.forEach((p, slot) => {
    const held = s.contracts.find((c) => c.slot === slot);
    if (held) {
      if (!held.accepted) scaleContract(sim, held, sim.content.contracts.find((d) => d.id === held.defId)!, wave);
      return;
    }
    if (p.readyWave > wave) return;
    const pool = sim.content.contracts.filter((c) => c.difficulty === p.difficulty && c.minWave <= wave);
    const index = pickWeighted(s, pool.map((c) => c.weight));
    if (index < 0) return;
    s.contracts.push(newContract(sim, pool[index]!, slot, wave));
  });
  s.contracts.sort((a, b) => a.slot - b.slot);
}

function newContract(sim: Sim, def: ContractDef, slot: number, wave: number): ContractState {
  const s = sim.state;
  let enemyId = def.enemyId;
  if (def.enemyId === 'regular') {
    // The kind is drawn once, with the run's RNG, and stays while the offer waits.
    const regulars = sim.content.enemies.filter((e) => e.kind === 'regular' && e.minWave <= wave);
    enemyId = pick(s, regulars.length > 0 ? regulars : sim.content.enemies.filter((e) => e.kind === 'regular')).id;
  }
  const contract: ContractState = {
    id: s.nextId++,
    defId: def.id,
    slot,
    difficulty: def.difficulty,
    enemyId,
    count: 0,
    reward: { kind: 'gold', amount: 0 },
    accepted: false,
    leaked: false,
  };
  scaleContract(sim, contract, def, wave);
  return contract;
}

/** Sets a contract's enemy count and reward for the wave it would join. */
function scaleContract(sim: Sim, contract: ContractState, def: ContractDef, wave: number): void {
  const adventure = sim.content.adventure;
  const sizeMult = 1 + adventure.contractSizePerTier * (sim.tier - 1);
  const rewardMult = 1 + adventure.contractRewardPerTier * (sim.tier - 1);
  const budget = waveBudget(sim.content.waves, wave);
  if (def.enemyId === 'regular') {
    const enemy = sim.enemyDefs.get(contract.enemyId)!;
    contract.count = Math.max(1, Math.round((def.size * budget * sizeMult) / enemy.threat));
  } else {
    contract.count = Math.max(1, Math.round(def.size * sizeMult));
  }
  let reward: ContractReward;
  if (def.reward.kind === 'item') {
    const better = sim.tier >= adventure.contractRarityUpTier ? nextRarity(def.reward.rarity) : null;
    reward = { kind: 'item', rarity: better ?? def.reward.rarity };
  } else {
    reward = { kind: def.reward.kind, amount: boosted(Math.max(1, Math.round(def.reward.perBudget * budget * rewardMult)), sim.perks.contractReward) };
  }
  contract.reward = reward;
}

/** Signs or unsigns a contract on offer. Between waves only; any number may be signed. */
export function setContract(sim: Sim, contractId: number, accepted: boolean): CommandResult {
  const s = sim.state;
  if (s.phase !== 'prep') return fail('contracts are signed between waves');
  const contract = s.contracts.find((c) => c.id === contractId);
  if (!contract) return fail('no such contract');
  contract.accepted = accepted;
  return OK;
}

/**
 * Called when a wave starts (after `state.wave` became its number): puts every
 * signed slot on cooldown and returns the wave's spawn list with the signed
 * contracts' enemies spread through its middle. Unsigned offers stay.
 */
export function openContracts(sim: Sim, waveSpawns: readonly WaveSpawn[]): WaveSpawn[] {
  const s = sim.state;
  const spawns = waveSpawns.slice();
  const duration = Math.max(6, waveSpawns.length > 0 ? waveSpawns[waveSpawns.length - 1]!.t : 0);
  const cooldowns = sim.content.balance.portal.cooldowns;
  for (const contract of s.contracts) {
    if (!contract.accepted) continue;
    s.portal[contract.slot]!.readyWave = s.wave + cooldowns[contract.slot]!;
    for (let i = 0; i < contract.count; i++) {
      spawns.push({ t: duration * (0.15 + (0.7 * (i + 0.5)) / contract.count), enemyId: contract.enemyId, contractId: contract.id });
    }
  }
  spawns.sort((a, b) => a.t - b.t);
  return spawns;
}

/** Called at wave end: pays every signed contract whose enemies were all stopped, and empties its slot. */
export function settleContracts(sim: Sim): void {
  const s = sim.state;
  for (const contract of s.contracts) {
    if (!contract.accepted) continue;
    const success = !contract.leaked;
    if (success) {
      s.stats.contractsWon += 1;
      const reward = contract.reward;
      if (reward.kind === 'gold') {
        s.gold += reward.amount;
        s.stats.goldEarned += reward.amount;
      } else if (reward.kind === 'xp') {
        for (const hero of s.heroes) if (isFinished(hero)) grantXp(sim, hero, reward.amount);
      } else {
        giveRandomItem(sim, reward.rarity, 'contract');
      }
    } else {
      s.stats.contractsFailed += 1;
    }
    sim.events.push({ type: 'contractResult', contractId: contract.id, success, reward: contract.reward });
  }
  s.contracts = s.contracts.filter((c) => !c.accepted);
}
