import { describe, expect, it } from 'vitest';
import { CONTENT } from '@/data';
import { PROGRESSION } from '@/data/progression';
import { newAccount } from '@/meta/account';
import { createSim, dispatch, runHeadless, step, type Sim } from '@/sim';
import { RUNES } from '@/data/runes';
import { accountView, buildSnapshot, newViewState } from './snapshot';

/** The HUD view model, built from real content without a browser. */

const account = newAccount(PROGRESSION);
const newSim = (seed = 5): Sim => createSim(CONTENT, seed, { heroPool: account.unlockedHeroes });

function cheapestHeroSlot(sim: Sim): number {
  const offers = sim.state.shop.heroes;
  let best = -1;
  offers.forEach((o, slot) => {
    if (o && (best < 0 || o.price < offers[best]!.price)) best = slot;
  });
  return best;
}

describe('HUD snapshot', () => {
  it('opens a run in the shop with three hero offers, four item offers and five contracts', () => {
    const sim = newSim();
    const snap = buildSnapshot(sim, newViewState(), account);
    expect(snap.top).toMatchObject({ phase: 'prep', wave: 1, totalWaves: 25, tier: 1, gold: CONTENT.balance.startGold, fielded: 0, benched: 0 });
    expect(snap.shop.open).toBe(true);
    expect(snap.shop.heroes).toHaveLength(3);
    expect(snap.shop.items).toHaveLength(4);
    expect(snap.shop.heroes.some((h) => h?.affordable)).toBe(true);
    for (const item of snap.shop.items) expect(item!.lines.length).toBeGreaterThan(0);
    expect(snap.contracts).toMatchObject({ open: true, accepted: 0, max: 5 });
    expect(snap.contracts.list).toHaveLength(5);
    expect(snap.contracts.slots.map((p) => [p.difficulty, p.readyIn, p.contract?.slot])).toEqual([1, 2, 3, 4, 5].map((d) => [d, 0, d - 1]));
    expect(snap.hero).toBeNull();
    expect(snap.talentPick).toBeNull();
    expect(snap.result).toBeNull();
    expect(snap.account.tiers).toEqual([1]);
    expect(snap.account.heroes.filter((h) => !h.unlocked).every((h) => h.rule !== null)).toBe(true);
    // The snapshot is plain data: the store compares sections as JSON.
    expect(JSON.parse(JSON.stringify(snap))).toEqual(snap);
  });

  it('marks the first talent on a bought hero, opens it only on request, and shows the hero panel', () => {
    const sim = newSim();
    expect(dispatch(sim, { type: 'buyHero', slot: cheapestHeroSlot(sim) }).ok).toBe(true);
    const hero = sim.state.bench[0]!;
    // The cards never open by themselves (owner, 2026-12-12): the roster and the card show a star.
    expect(buildSnapshot(sim, { ...newViewState(), placingUid: hero.uid }, account).talentPick).toBeNull();
    const view = { ...newViewState(), selectedUid: hero.uid, placingUid: hero.uid, talentFor: { heroUid: hero.uid, slot: 0 } };
    const snap = buildSnapshot(sim, view, account);

    expect(snap.roster.heroes).toHaveLength(1);
    expect(snap.roster.heroes[0]).toMatchObject({ uid: hero.uid, onField: false, talentReady: true, level: 1 });
    expect(snap.roster.placingUid).toBe(hero.uid);
    expect(snap.talentPick).toMatchObject({ heroUid: hero.uid, slot: 0, ultimate: false, more: 0 });
    expect(snap.talentPick!.cards).toHaveLength(3);
    for (const card of snap.talentPick!.cards) expect(card.lines.length).toBeGreaterThan(0);

    const panel = snap.hero!;
    expect(panel.onField).toBe(false);
    expect(panel.attributes.map((a) => a.key)).toEqual(['str', 'agi', 'int']);
    expect(panel.stats.map((s) => s.label)).toContain('Damage');
    expect(panel.talents.map((t) => t.state)).toEqual(['offer', 'locked', 'locked', 'locked']);
    expect(panel.talents.map((t) => t.unlockLevel)).toEqual(CONTENT.balance.talentSlotLevels);
    expect(panel.items).toHaveLength(CONTENT.balance.inventorySlots);
    expect(panel.maxMana).toBeGreaterThan(0);

    // Closing the cards hides them; asking for them by hand brings them back.
    expect(buildSnapshot(sim, { ...view, talentFor: null }, account).talentPick).toBeNull();
    expect(buildSnapshot(sim, { ...view, talentSnoozed: true }, account).talentPick).not.toBeNull();

    const card = snap.talentPick!.cards[0]!;
    expect(dispatch(sim, { type: 'pickTalent', heroUid: hero.uid, slot: 0, talentId: card.id }).ok).toBe(true);
    const after = buildSnapshot(sim, view, account);
    expect(after.talentPick).toBeNull();
    expect(after.hero!.talents[0]).toMatchObject({ state: 'picked', name: card.name });
  });

  it('gives the new HUD its map name, open building, waiting talents and an eight-entry hero card', () => {
    const sim = newSim();
    const closed = buildSnapshot(sim, newViewState(), account);
    expect(closed.building).toBeNull();
    expect(closed.top).toMatchObject({ mapName: CONTENT.map.name, talentsWaiting: 0, contractsSigned: 0, contractsMax: 5 });
    expect(buildSnapshot(sim, { ...newViewState(), building: 'tavern' }, account).building).toBe('tavern');
    for (const offer of closed.shop.heroes) if (offer) expect(offer.heroId).toBeTruthy();
    for (const item of closed.shop.items) if (item) expect(item.icon).toBeTruthy();

    dispatch(sim, { type: 'buyHero', slot: cheapestHeroSlot(sim) });
    const hero = sim.state.bench[0]!;
    const snap = buildSnapshot(sim, { ...newViewState(), selectedUid: hero.uid }, account);
    expect(snap.top.talentsWaiting).toBe(1);
    expect(snap.roster.heroes[0]!.heroId).toBe(hero.defId);
    const card = snap.hero!.card;
    expect(card.map((c) => c.label)).toEqual(['Damage', 'Strength', 'Speed', 'Agility', 'Range', 'Intellect', 'Critical', 'Mana']);
    // Exactly one attribute, the hero's primary, is marked.
    expect(card.filter((c) => c.hi)).toHaveLength(1);
  });

  it('lists stash items, merges and the equip target', () => {
    const sim = newSim();
    sim.state.gold = 10_000;
    dispatch(sim, { type: 'buyHero', slot: cheapestHeroSlot(sim) });
    const hero = sim.state.bench[0]!;
    // Buy items until three of one rarity are in the stash.
    for (let i = 0; i < 40 && buildSnapshot(sim, newViewState(), account).stash.merges.length === 0; i++) {
      for (let slot = 0; slot < sim.state.shop.items.length; slot++) dispatch(sim, { type: 'buyItem', slot });
      dispatch(sim, { type: 'rerollShop' });
    }
    const snap = buildSnapshot(sim, { ...newViewState(), selectedUid: hero.uid }, account);
    expect(snap.stash.items.length).toBeGreaterThanOrEqual(3);
    expect(snap.stash.equipTo).toMatchObject({ uid: hero.uid, free: true });
    const merge = snap.stash.merges[0]!;
    expect(merge.uids).toHaveLength(CONTENT.balance.mergeCount);
    // The pick is the weakest of that rarity: no item left behind has a lower item level.
    const levelOf = (uid: number) => sim.state.stash.find((i) => i.uid === uid)!.level;
    const rarityOf = (uid: number) => sim.itemDefs.get(sim.state.stash.find((i) => i.uid === uid)!.defId)!.rarity;
    const rest = sim.state.stash.filter((i) => !merge.uids.includes(i.uid) && rarityOf(i.uid) === merge.rarity);
    for (const other of rest) expect(other.level).toBeGreaterThanOrEqual(Math.max(...merge.uids.map(levelOf)));
    const count = sim.state.stash.length;
    expect(dispatch(sim, { type: 'mergeItems', itemUids: merge.uids }).ok).toBe(true);
    expect(sim.state.stash.length).toBe(count - 2);

    const item = sim.state.stash[0]!;
    expect(dispatch(sim, { type: 'equipItem', itemUid: item.uid, heroUid: hero.uid }).ok).toBe(true);
    expect(buildSnapshot(sim, { ...newViewState(), selectedUid: hero.uid }, account).hero!.items[0]).toMatchObject({ uid: item.uid });
  });

  it('keeps the shop open during a wave and counts the enemies still to come', () => {
    const sim = newSim();
    dispatch(sim, { type: 'buyHero', slot: cheapestHeroSlot(sim) });
    const before = buildSnapshot(sim, newViewState(), account);
    expect(before.top.enemiesLeft).toBe(sim.waves[0]!.spawns.length);
    dispatch(sim, { type: 'startWave' });
    const snap = buildSnapshot(sim, newViewState(), account);
    expect(snap.top).toMatchObject({ phase: 'combat', wave: 1 });
    expect(snap.top.enemiesLeft).toBe(sim.waves[0]!.spawns.length);
    expect(snap.shop.open).toBe(true);
    expect(snap.contracts.open).toBe(false);
    expect(snap.menu).toMatchObject({ open: false, title: false, panel: 'title', running: true });
  });

  it('shows a clicked enemy with its real armour, statuses and focus, and drops it when it is gone', () => {
    const sim = newSim();
    dispatch(sim, { type: 'startWave' });
    for (let i = 0; i < 600 && sim.state.enemies.length === 0; i++) step(sim);
    const enemy = sim.state.enemies[0]!;
    const def = sim.enemyDefs.get(enemy.defId)!;
    const view = { ...newViewState(), enemyId: enemy.id };
    let card = buildSnapshot(sim, view, account).enemy!;
    expect(card).toMatchObject({ id: enemy.id, name: def.name, hp: Math.ceil(enemy.hp), maxHp: enemy.maxHp, focus: false, statuses: [] });
    const armor = def.armor + sim.enemyMods.armor;
    expect(card.stats.find((s) => s.label === 'Armour')!.value).toBe(String(armor));
    for (const stat of card.stats) expect(stat.tip.length).toBeGreaterThan(0);
    // The heroes whose attack type beats its armour type are named, and the bounty is the one the kill pays on this wave.
    const strong = sim.content.heroes.filter((h) => sim.content.balance.damageTable[h.attack.type][enemy.armorType] > 1);
    expect(strong.length).toBeGreaterThan(0);
    expect(card.traits.find((t) => t.includes('more damage'))).toContain(strong[0]!.name.split(' ')[0]);
    const bounty = def.bounty * sim.waves[sim.state.wave - 1]!.bountyMult;
    expect(card.stats.find((s) => s.label === 'Bounty')!.value).toBe(String(Math.round(bounty * 10) / 10));

    // Test set-up only: a shred on it lowers the armour shown and lists itself.
    enemy.statuses.push({ kind: 'shred', value: 2, time: 1.5, by: 0, tick: 0 });
    dispatch(sim, { type: 'setFocus', enemyId: enemy.id });
    card = buildSnapshot(sim, view, account).enemy!;
    expect(card.stats.find((s) => s.label === 'Armour')!.value).toBe(String(armor - 2));
    expect(card.statuses).toEqual(['Armour -2 for 2 s']);
    expect(card.focus).toBe(true);

    expect(buildSnapshot(sim, { ...view, enemyId: -1 }, account).enemy).toBeNull();
    expect(buildSnapshot(sim, newViewState(), account).enemy).toBeNull();
  });

  it('shows the Builder, its armed order and the name of the focused enemy', () => {
    const sim = newSim();
    expect(buildSnapshot(sim, newViewState(), account).builder).toEqual({ selected: false, targeting: false, focus: null, job: null, waiting: [] });
    dispatch(sim, { type: 'startWave' });
    for (let i = 0; i < 600 && sim.state.enemies.length === 0; i++) step(sim);
    const enemy = sim.state.enemies[0]!;
    dispatch(sim, { type: 'setFocus', enemyId: enemy.id });
    const view = { ...newViewState(), builder: true, targeting: true };
    expect(buildSnapshot(sim, view, account).builder).toMatchObject({ selected: true, targeting: true, focus: sim.enemyDefs.get(enemy.defId)!.name });
  });

  it('still builds after a lost run', () => {
    const sim = newSim();
    const result = runHeadless(sim, { maxSteps: 200_000 });
    expect(result.outcome).toBe('lost');
    const snap = buildSnapshot(sim, newViewState(), account);
    expect(snap.top.phase).toBe('lost');
    expect(snap.menu.running).toBe(false);
    expect(snap.talentPick).toBeNull();
  });

  it('reports Command, Train prices, every hero\'s matchups and the coming wave', () => {
    const sim = newSim();
    const start = buildSnapshot(sim, newViewState(), account).economy;
    const def = CONTENT.balance.command;
    expect(start.command).toEqual({ cap: def.start, used: 0, max: def.max, nextPrice: def.prices[0], canBuy: false });
    expect(start.train).toEqual([]);
    expect(start.matchups.map((m) => m.heroId)).toEqual(CONTENT.heroes.map((h) => h.id));
    for (const m of start.matchups) {
      expect(m.attackName.length).toBeGreaterThan(0);
      expect(m.strong.length).toBeGreaterThan(0);
      expect(m.weak.length).toBeGreaterThan(0);
    }
    expect(start.nextWave).toMatchObject({ wave: 1, kind: 'normal' });
    expect(start.nextWave!.enemies.reduce((n, e) => n + e.count, 0)).toBe(sim.waves[0]!.spawns.length);

    dispatch(sim, { type: 'buyHero', slot: cheapestHeroSlot(sim) });
    const hero = sim.state.bench[0]!;
    sim.state.gold = 1000;
    const hired = buildSnapshot(sim, newViewState(), account).economy;
    expect(hired.command.canBuy).toBe(true);
    expect(hired.train).toEqual([{ heroUid: hero.uid, price: CONTENT.balance.train.base, canTrain: true }]);

    const contract = sim.state.contracts[0]!;
    dispatch(sim, { type: 'setContract', contractId: contract.id, accepted: true });
    const signed = buildSnapshot(sim, newViewState(), account).economy.nextWave!;
    expect(signed.enemies.find((e) => e.enemyId === contract.enemyId)!.fromContracts).toBe(contract.count);

    dispatch(sim, { type: 'startWave' });
    const combat = buildSnapshot(sim, newViewState(), account).economy;
    // Command trades during waves (A14); Train does not.
    expect(combat.command.canBuy).toBe(true);
    expect(combat.train[0]!.canTrain).toBe(false);
    expect(JSON.parse(JSON.stringify(combat))).toEqual(combat);
  });

  it('shows slot levels, attunement, thresholds, expeditions, away heroes and item affixes (ask A27)', () => {
    const sim = newSim(3);
    sim.state.gold = 1000;
    dispatch(sim, { type: 'buyHero', slot: cheapestHeroSlot(sim) });
    dispatch(sim, { type: 'buyHero', slot: cheapestHeroSlot(sim) });
    const [a, b] = sim.state.bench;
    dispatch(sim, { type: 'buyCommand' });
    const start = buildSnapshot(sim, newViewState(), account).contracts;
    expect(start.attunement).toBe(0);
    expect(start.slots.map((p) => [p.level, p.maxLevel])).toEqual([1, 2, 3, 4, 5].map(() => [1, 10]));
    expect(start.list.every((c) => c.level === 1)).toBe(true);
    expect(start.unlocks.map((u) => u.attunement)).toEqual([...start.unlocks.map((u) => u.attunement)].sort((x, y) => x - y));
    expect(start.unlocks.every((u) => !u.reached)).toBe(true);
    // The run's four destinations (ask A48), nearest first, each with what it favours and shuns.
    expect(start.expeditions.map((e) => e.id)).toEqual(sim.expeditions.map((e) => e.id));
    expect(start.expeditions.map((e) => e.tier)).toEqual([1, 2, 3, 4]);
    const near = start.expeditions[0]!;
    expect(near.favours).toEqual({ kind: expect.stringMatching(/^(attribute|attack)$/), id: expect.any(String), label: expect.any(String), icon: expect.any(String) });
    expect(near.shuns).not.toBeNull();
    expect(near.favouredBonus).toBe(CONTENT.balance.expedition.affinity!.favoured);
    for (const c of near.chances) expect(['favoured', 'shunned', 'neutral']).toContain(c.affinity);
    expect(near).toMatchObject({ unlocked: false, blocker: `opens at attunement ${near.attunement}`, away: null, returnWave: 1 + near.waves });
    expect(near.items.reduce((sum, i) => sum + i.chance, 0)).toBeCloseTo(1);
    expect(near.chances.map((c) => c.uid)).toEqual([a!.uid, b!.uid]);

    sim.state.attunement = near.attunement;
    expect(dispatch(sim, { type: 'sendExpedition', heroUid: a!.uid, expeditionId: near.id })).toEqual({ ok: true });
    const sent = buildSnapshot(sim, newViewState(), account);
    expect(sent.contracts.expeditions[0]!.away).toMatchObject({ uid: a!.uid, returnWave: 1 + near.waves });
    expect(sent.contracts.expeditions[0]!.blocker).toBe('a hero is already there');
    expect(sent.roster.away).toEqual([
      expect.objectContaining({ uid: a!.uid, expeditionId: near.id, returnWave: 1 + near.waves, wavesLeft: near.waves, canRecall: true }),
    ]);
    expect(sent.roster.heroes.map((h) => h.uid)).toEqual([b!.uid]);

    // Items of Uncommon and up roll affixes: a shop offer shows them, and the item bought keeps them.
    let slot = -1;
    for (let i = 0; i < 30 && slot < 0; i++) {
      slot = sim.state.shop.items.findIndex((o) => o !== null && o.affixes.length > 0);
      if (slot < 0) dispatch(sim, { type: 'rerollShop', kind: 'item' });
    }
    const offer = buildSnapshot(sim, newViewState(), account).shop.items[slot]!;
    expect(offer.affixes.length).toBe(CONTENT.balance.gear.count[offer.rarity]);
    for (const line of offer.affixes) expect(line).toMatch(/^\+[\d.]+%? [A-Z][a-z]+( [a-z]+)?$/);
    expect(offer.level).toBe(1);
    dispatch(sim, { type: 'buyItem', slot });
    const bought = buildSnapshot(sim, newViewState(), account).stash.items.at(-1)!;
    expect(bought).toMatchObject({ defId: offer.defId, level: 1, affixes: offer.affixes });
    expect(JSON.parse(JSON.stringify(sent))).toEqual(sent);
  });

  it('gives the camp each star\'s capacity and runes, each school\'s icon and each first clear\'s rune ids (ask A56)', () => {
    const sim = newSim();
    const fresh = accountView(account, sim);
    const p = fresh.prestige;
    expect(p.track.map((t) => t.star)).toEqual(Array.from({ length: RUNES.prestige.maxStars }, (_, i) => i + 1));
    // Each star adds its capacity on top of what the account's level gives now.
    p.track.forEach((t) => expect(t.capacity).toBe(fresh.runes.capacity + t.star * RUNES.capacity.perPrestige));
    for (const t of p.track) for (const id of t.runes) expect(RUNES.runes.find((r) => r.id === id)!.unlock).toEqual({ kind: 'prestige', stars: t.star });
    expect(p.track.flatMap((t) => t.runes).length).toBe(RUNES.runes.filter((r) => r.unlock.kind === 'prestige').length);
    for (const school of fresh.runes.schools) expect(school.icon).toBe(RUNES.schools.find((s) => s.id === school.id)!.icon);
    const runeRewards = fresh.clears.flatMap((c) => c.rewards).filter((r) => r.kind === 'rune');
    expect(runeRewards.length).toBeGreaterThan(0);
    for (const r of runeRewards) expect(RUNES.runes.find((x) => x.id === r.runeId)!.name).toBe(r.text);
  });

  it('opens Settings over the in-run menu only while the menu is open', () => {
    const sim = newSim();
    expect(buildSnapshot(sim, { ...newViewState(), menuOpen: true }, account).menu.settingsOpen).toBe(false);
    expect(buildSnapshot(sim, { ...newViewState(), menuOpen: true, menuSettings: true }, account).menu.settingsOpen).toBe(true);
    expect(buildSnapshot(sim, { ...newViewState(), menuSettings: true }, account).menu.settingsOpen).toBe(false);
  });
});
