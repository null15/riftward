import { isFinished } from './builder';
import { OK, fail, type Sim } from './core';
import { grantXp } from './heroes';
import { giveRandomItem } from './items';
import { nextRarity } from './rarity';
import { pick, pickWeighted } from './rng';
import type { CommandResult, ContractDef, ContractReward, ContractState, WaveSpawn } from './types';

/**
 * Portal contracts (DESIGN.md section 3.5). Each prep phase offers a few
 * contracts: extra enemies in the next wave for a stated reward. The reward is
 * paid at wave end only if none of the contract's enemies reached the citadel.
 */

/** Rolls this prep phase's offers for the wave the player is preparing for. */
export function rollContracts(sim: Sim): void {
  const s = sim.state;
  const wave = s.wave + 1;
  const pool = sim.content.contracts.filter((c) => c.minWave <= wave);
  s.contracts = [];
  for (let i = 0; i < sim.content.balance.contractOffers && pool.length > 0; i++) {
    const index = pickWeighted(s, pool.map((c) => c.weight));
    if (index < 0) break;
    s.contracts.push(buildContract(sim, pool.splice(index, 1)[0]!, wave));
  }
}

function buildContract(sim: Sim, def: ContractDef, wave: number): ContractState {
  const s = sim.state;
  const adventure = sim.content.adventure;
  const sizeMult = 1 + adventure.contractSizePerTier * (sim.tier - 1);
  const rewardMult = 1 + adventure.contractRewardPerTier * (sim.tier - 1);
  const size = (def.size.base + def.size.perWave * wave) * sizeMult;

  let enemyId = def.enemyId;
  let count = Math.max(1, Math.round(size));
  if (def.enemyId === 'regular') {
    const regulars = sim.content.enemies.filter((e) => e.kind === 'regular' && e.minWave <= wave);
    const enemy = pick(s, regulars.length > 0 ? regulars : sim.content.enemies.filter((e) => e.kind === 'regular'));
    enemyId = enemy.id;
    count = Math.max(1, Math.round(size / enemy.threat));
  }

  let reward: ContractReward;
  if (def.reward.kind === 'item') {
    const better = sim.tier >= adventure.contractRarityUpTier ? nextRarity(def.reward.rarity) : null;
    reward = { kind: 'item', rarity: better ?? def.reward.rarity };
  } else {
    reward = { kind: def.reward.kind, amount: Math.round((def.reward.base + def.reward.perWave * wave) * rewardMult) };
  }
  return { id: s.nextId++, defId: def.id, enemyId, count, reward, accepted: false, leaked: false };
}

export function setContract(sim: Sim, contractId: number, accepted: boolean): CommandResult {
  const s = sim.state;
  if (s.phase !== 'prep') return fail('contracts are signed between waves');
  const contract = s.contracts.find((c) => c.id === contractId);
  if (!contract) return fail('no such contract');
  if (accepted && !contract.accepted && s.contracts.filter((c) => c.accepted).length >= sim.content.balance.maxContracts) {
    return fail(`only ${sim.content.balance.maxContracts} contracts per wave`);
  }
  contract.accepted = accepted;
  return OK;
}

/**
 * Called when a wave starts: drops the declined offers and returns the wave's
 * spawn list with the accepted contracts' enemies spread through its middle.
 */
export function openContracts(sim: Sim, waveSpawns: readonly WaveSpawn[]): WaveSpawn[] {
  const s = sim.state;
  s.contracts = s.contracts.filter((c) => c.accepted);
  const spawns = waveSpawns.slice();
  const duration = Math.max(6, waveSpawns.length > 0 ? waveSpawns[waveSpawns.length - 1]!.t : 0);
  for (const contract of s.contracts) {
    for (let i = 0; i < contract.count; i++) {
      spawns.push({ t: duration * (0.15 + (0.7 * (i + 0.5)) / contract.count), enemyId: contract.enemyId, contractId: contract.id });
    }
  }
  spawns.sort((a, b) => a.t - b.t);
  return spawns;
}

/** Called at wave end: pays every contract whose enemies were all stopped. */
export function settleContracts(sim: Sim): void {
  const s = sim.state;
  for (const contract of s.contracts) {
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
  s.contracts = [];
}
