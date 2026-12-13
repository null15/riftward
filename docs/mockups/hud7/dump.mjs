#!/usr/bin/env node
/**
 * Writes data.json for the round 6 camp mockups: what the camp shows for a played account, built through the
 * game's own rules (applyRunResult, prestige, equip, accountView), so every name and number is real.
 *
 * The account: about 40 runs over Adventures 1 to 8, one prestige taken after the first clear of Adventure 5,
 * Adventure 7 cleared since, five runes equipped. Runs are made up with a fixed seed; their shape follows the
 * balance bot's win rates (DESIGN.md 3.7). Also dumps the heroes, the Adventure tiers and affixes, the wave
 * marks, the rune schools and the settings and controls, for the frames to quote.
 *
 * Run: node docs/mockups/hud6/dump.mjs   (needs no dev server; loads the sources through Vite)
 */
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'vite';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const ROOT = path.resolve(HERE, '../../..');
const vite = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
try {
  const load = (p) => vite.ssrLoadModule(p);
  const { CONTENT, HEROES, ADVENTURE, BALANCE } = await load('/src/data/index.ts');
  const { RUNES } = await load('/src/data/runes.ts');
  const { PROGRESSION } = await load('/src/data/progression.ts');
  const acc = await load('/src/meta/account.ts');
  const runes = await load('/src/meta/runes.ts');
  const { createSim } = await load('/src/sim/index.ts');
  const { accountView } = await load('/src/app/snapshot.ts');

  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const pickN = (arr, n) => [...arr].sort(() => rnd() - 0.5).slice(0, n);
  const winRate = [0.94, 0.73, 0.59, 0.5, 0.42, 0.35, 0.29, 0.22, 0.18, 0.14];
  let account = acc.newAccount(PROGRESSION);
  let at = Date.UTC(2026, 11, 9, 18, 0);
  const play = (tier, forceWin) => {
    const won = forceWin ?? rnd() < winRate[tier - 1];
    const waves = won ? 25 : 4 + Math.floor(rnd() * 19);
    const kills = Math.round(waves * (34 + tier * 3) * (0.9 + rnd() * 0.2));
    const pool = account.unlockedHeroes;
    const heroes = pickN(pool, Math.min(pool.length, 5 + Math.floor(rnd() * 3))).map((id, i) => ({
      id, level: Math.min(12, 3 + Math.floor(waves / 3) - i % 3), damage: Math.round(waves * (2600 + tier * 400) * (1.4 - i * 0.18) * (0.8 + rnd() * 0.4)), kills: Math.round(kills / (i + 2)),
    })).sort((a, b) => b.damage - a.damage);
    const damage = heroes.reduce((s, h) => s + h.damage, 0);
    at += Math.round((40 + rnd() * 300) * 60000);
    const seconds = Math.round(waves * (38 + rnd() * 10));
    const detail = { at, totalWaves: 25, damage, goldEarned: Math.round(waves * (70 + tier * 6)), leaks: won ? Math.floor(rnd() * 6) : 20,
      itemsMerged: Math.floor(waves / 4 * rnd() * 2), itemsDropped: Math.floor(waves / 2 * (0.5 + rnd())), contractsWon: Math.floor(waves / 3 * (0.6 + rnd() * 0.4)),
      contractsFailed: Math.floor(rnd() * 3), levelsTrained: Math.floor(waves / 2 * rnd()), seconds,
      reason: won ? 'All 25 waves held.' : (waves >= 20 && rnd() < 0.5 ? `A boss reached the citadel on wave ${waves + 1}.` : `The citadel fell on wave ${waves + 1}.`), heroes };
    account = acc.applyRunResult(account, { tier, won, wavesCleared: waves, kills, detail }, PROGRESSION, ADVENTURE.maxTier).account;
    return won;
  };
  // First climb: clear 1 to 5, with losses on the way.
  for (let tier = 1; tier <= 5; tier++) { let tries = 0; while (!play(tier, tries++ > 4 ? true : undefined)); if (tier < 5) play(tier); }
  account = acc.prestige(account, RUNES);
  // After the star: climb again to 7, try 8 twice and lose.
  for (let tier = 1; tier <= 7; tier++) { let tries = 0; while (!play(tier, tries++ > 3 ? true : undefined)); }
  play(8, false); play(8, false); play(7);
  // Equip a legal hand: the best of each school the account owns.
  const owner = acc.runeOwner(account);
  let ids = [];
  for (const id of ['war-chest', 'drillmaster', 'stone-ward', 'debt-pact', 'scavenger', 'haggler', 'interest', 'bounty-board']) {
    const r = RUNES.runes.find((x) => x.id === id);
    if (r && !runes.equipBlocker(RUNES, owner, ids, id)) ids = runes.equip(RUNES, owner, ids, id);
  }
  account = { ...account, runes: ids };

  const sim = createSim(CONTENT, 11, { tier: 1 });
  const view = accountView(account, sim);
  const data = {
    note: 'Made by dump.mjs from the game sources. The account is invented; every name, rule and formula is the game\'s.',
    account: view,
    raw: { level: account.level, xp: account.xp, highestCleared: account.highestCleared, prestige: account.prestige, unlockedHeroes: account.unlockedHeroes, runes: account.runes },
    heroes: HEROES.map((h) => ({ id: h.id, name: h.name, title: h.title, color: h.visual.color, attribute: h.primary, attackType: h.attack.type, rarity: h.rarity,
      figure: `hud:art/${h.id}.webp`, head: `hud:art/${h.id}-head.webp` })),
    adventure: { maxTier: ADVENTURE.maxTier, hp: ADVENTURE.hp, countPerTier: ADVENTURE.countPerTier, affixes: ADVENTURE.affixes.map((a) => ({ id: a.id, name: a.name, description: a.description })),
      waves: 25, eliteWaves: BALANCE.waves?.eliteWaves ?? [5, 15], bossWaves: BALANCE.waves?.bossWaves ?? [10, 20], finalBossWave: 25, world: { name: 'The Crossroads', field: '17 x 12', road: 43, heroGround: 104, buildings: 3 } },
    runeSchools: RUNES.schools.map((s) => ({ id: s.id, name: s.name, color: s.color })),
    prestige: RUNES.prestige,
    settings: {
      sound: [{ name: 'Master', value: 80 }, { name: 'Music', value: 100 }, { name: 'Effects', value: 100 }, { name: 'Voices', value: 100 }],
      toggles: [{ name: 'Mute', key: 'M', on: false }, { name: 'Frame rate', key: 'F2', on: false }],
      controls: [['WASD, screen edge', 'Move the camera'], ['Wheel', 'Zoom'], ['Click', 'Select a hero or an enemy'], ['Right-click', 'Focus fire, send the Builder'],
        ['Space', 'Start the wave, pause'], ['1 2 3', 'Game speed'], ['T I P', 'Tavern, Armoury, Portal'], ['M', 'Mute'], ['F2', 'Frame rate'], ['Esc', 'Back, menu']],
    },
  };
  fs.writeFileSync(path.join(HERE, 'data.json'), JSON.stringify(data, null, 1));
  const v = data.account;
  console.log('level', v.level, v.title, 'xp', v.xp, '/', v.xpNeeded, 'cleared', v.highestCleared, 'stars', v.prestige.stars, 'runs', v.stats.runs, 'wins', v.stats.wins,
    'runes', v.runes.equipped.join(','), `${v.runes.used}/${v.runes.capacity}`, 'owned', v.runes.owned, 'heroes', data.raw.unlockedHeroes.length, 'history', v.history.length);
} finally {
  await vite.close();
}
