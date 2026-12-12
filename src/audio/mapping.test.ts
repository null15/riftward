import { describe, expect, it } from 'vitest';
import { CONTENT } from '@/data';
import type { SimEvent } from '@/sim/types';
import { CUES, isCueId } from './assets';
import {
  ArrivalWatch,
  cueForCommand,
  cuesForEvents,
  cuesForLanding,
  deathCue,
  musicAhead,
  musicFor,
  spellCue,
  viewCues,
  type AudioLanding,
  type AudioLookup,
  type AudioScene,
  type AudioView,
} from './mapping';

/** Hero uid n is the nth hero of the roster. */
const heroes = CONTENT.heroes;
const lookup: AudioLookup = {
  heroDefId: (uid) => heroes[uid - 1]?.id,
  heroFx: (id) => heroes.find((h) => h.id === id)?.visual.fx,
  talentKind: (id) => heroes.flatMap((h) => h.talents).find((t) => t.id === id)?.kind,
  enemy: (id) => {
    const def = CONTENT.enemies.find((e) => e.id === id);
    return def && { kind: def.kind, scale: def.visual.scale };
  },
};
const uidOf = (heroId: string) => heroes.findIndex((h) => h.id === heroId) + 1;
const cues = (...events: SimEvent[]) => cuesForEvents(events, lookup).map((r) => r.cue);
const landed = (landing: AudioLanding) => cuesForLanding(landing, lookup).map((r) => r.cue);
const strike = (heroId: string, crit = false): AudioLanding => ({
  kind: 'strike',
  heroDefId: heroId,
  fx: heroes.find((h) => h.id === heroId)!.visual.fx,
  crit,
});
const hit = (heroUid: number, extra: Partial<Extract<SimEvent, { type: 'damage' }>> = {}): SimEvent => ({
  type: 'damage',
  heroUid,
  enemyId: 1,
  amount: 10,
  crit: false,
  splash: false,
  source: 'attack',
  x: 0,
  y: 0,
  ...extra,
});

describe('content coverage', () => {
  it('gives every hero a hit sound for her attack look, played when the blow lands', () => {
    for (const hero of heroes) {
      expect(cues(hit(uidOf(hero.id))), hero.id).toEqual([]);
      const played = landed(strike(hero.id));
      expect(played, hero.id).toHaveLength(1);
      expect(played[0]!.startsWith('hit.'), hero.id).toBe(true);
    }
  });

  it('gives every active talent a cast and an impact sound', () => {
    let actives = 0;
    for (const hero of heroes) {
      for (const talent of hero.talents) {
        if (!talent.effects.some((e) => e.kind === 'active')) continue;
        actives++;
        expect(spellCue('cast', talent.id, hero.id), talent.id).not.toBeNull();
        expect(spellCue('impact', talent.id, hero.id), talent.id).not.toBeNull();
        // The cast sounds with the event; the impact waits for the spell to land.
        const played = cues({ type: 'abilityCast', heroUid: uidOf(hero.id), talentId: talent.id, slot: 0, targetId: null, x: 0, y: 0 });
        expect(played, talent.id).toEqual([spellCue('cast', talent.id, hero.id)]);
        const impact = landed({ kind: 'cast', heroDefId: hero.id, talentId: talent.id, big: talent.kind === 'ultimate' });
        expect(impact[0], talent.id).toBe(spellCue('impact', talent.id, hero.id));
        expect(impact.includes('spell.ultimate'), talent.id).toBe(talent.kind === 'ultimate');
      }
    }
    expect(actives).toBeGreaterThan(16);
  });

  it('gives every enemy a death sound: a boss the boss death, others their own', () => {
    for (const enemy of CONTENT.enemies) {
      const cue = deathCue(enemy.id, lookup.enemy(enemy.id));
      if (enemy.kind === 'boss') expect(cue, enemy.id).toBe('death.boss');
      else expect(cue, enemy.id).toBe(`death.${enemy.id}`);
    }
    // An enemy without a sound of its own falls back to one by size.
    expect(deathCue('newcomer', { kind: 'regular', scale: 0.7 })).toBe('death.small');
    expect(deathCue('newcomer', { kind: 'regular', scale: 1.4 })).toBe('death.large');
    expect(deathCue('newcomer', { kind: 'elite', scale: 1 })).toBe('death.large');
  });

  it('prefers a talent-specific cue when the asset map has one', () => {
    expect(spellCue('cast', 'kaede.wind-slash', 'kaede')).toBe('spell.cast.kaede');
    expect(spellCue('cast', 'nobody.nothing', undefined)).toBeNull();
  });
});

describe('event to sound', () => {
  const kaede = uidOf('kaede');

  it('leaves hits and kills to their landing, with a crit layer on a critical blow', () => {
    expect(cues(hit(kaede), hit(kaede, { crit: true }), hit(kaede, { source: 'proc' }))).toEqual([]);
    expect(cues({ type: 'kill', heroUid: kaede, enemyId: 1, enemyDefId: 'wisp', gold: 1, x: 0, y: 0 })).toEqual([]);
    // Kaede has hits of her own; Orrin falls back to her attack look's.
    expect(landed(strike('kaede'))).toEqual(['hit.kaede']);
    expect(landed(strike('kaede', true))).toEqual(['hit.kaede', 'hit.crit']);
    expect(landed(strike('orrin'))).toEqual(['hit.lightning']);
  });

  it('maps the economy', () => {
    expect(cues({ type: 'heroBought', heroUid: 1, heroId: 'kaede', price: 3 })).toEqual(['eco.buyHero']);
    expect(cues({ type: 'itemGained', itemUid: 1, itemId: 'x', source: 'shop' })).toEqual(['eco.buyItem']);
    expect(cues({ type: 'itemGained', itemUid: 1, itemId: 'x', source: 'drop' })).toEqual(['eco.loot']);
    expect(cues({ type: 'itemGained', itemUid: 1, itemId: 'x', source: 'merge' })).toEqual([]);
    expect(cues({ type: 'itemsMerged', consumed: [1, 2, 3], itemUid: 4, itemId: 'x', from: 'common', rarity: 'common' })).toEqual(['eco.merge']);
    expect(cues({ type: 'heroSold', heroUid: 1, heroId: 'kaede', gold: 2 })).toEqual(['eco.sell']);
    expect(cues({ type: 'itemSold', itemUid: 1, itemId: 'x', gold: 2 })).toEqual(['eco.sell']);
    expect(cues({ type: 'shopRolled', reroll: false })).toEqual([]);
    expect(cues({ type: 'shopRolled', reroll: true, kind: 'hero' })).toEqual(['eco.reroll']);
    expect(cues({ type: 'levelUp', heroUid: 1, level: 2 })).toEqual(['eco.levelUp']);
    expect(cues({ type: 'talentPicked', heroUid: 1, slot: 0, talentId: 'kaede.wind-slash' })).toEqual(['eco.talent']);
    expect(cues({ type: 'talentOffered', heroUid: 1, slot: 0 })).toEqual(['eco.talentReady']);
    expect(cues({ type: 'commandBought', command: 5, price: 40 })).toEqual(['eco.buyHero']);
    expect(cues({ type: 'levelUp', heroUid: 1, level: 3 }, { type: 'heroTrained', heroUid: 1, level: 3, price: 30 })).toEqual(['eco.levelUp', 'eco.buyItem']);
    // A kill drop sounds once, through its itemGained event.
    expect(
      cues(
        { type: 'itemGained', itemUid: 7, itemId: 'x', source: 'drop' },
        { type: 'itemDropped', itemUid: 7, itemId: 'x', rarity: 'common', enemyId: 3, enemyDefId: 'wisp', contract: false, x: 0, y: 0 },
      ),
    ).toEqual(['eco.loot']);
    // A rare drop or better adds a sparkle.
    expect(
      cues(
        { type: 'itemGained', itemUid: 7, itemId: 'x', source: 'drop' },
        { type: 'itemDropped', itemUid: 7, itemId: 'x', rarity: 'epic', enemyId: 3, enemyDefId: 'wisp', contract: false, x: 0, y: 0 },
      ),
    ).toEqual(['eco.loot', 'eco.dropRare']);
  });

  it('answers a refused command, and the Builder’s focus order', () => {
    expect(cueForCommand({ type: 'buyHero', slot: 0 }, false)).toBe('ui.error');
    expect(cueForCommand({ type: 'buyHero', slot: 0 }, true)).toBeNull();
    expect(cueForCommand({ type: 'setFocus', enemyId: 4 }, true)).toBe('battle.focus');
    expect(cueForCommand({ type: 'setFocus', enemyId: null }, true)).toBeNull();
    expect(cueForCommand({ type: 'setFocus', enemyId: 4 }, false)).toBe('ui.error');
    expect(cueForCommand({ type: 'builderFinish', heroUid: 3 }, true)).toBe('battle.focus');
    expect(cueForCommand({ type: 'builderMove', col: 2, row: 2 }, true)).toBe('battle.focus');
    expect(cueForCommand({ type: 'setContract', contractId: 1, accepted: true }, true)).toBe('portal.sign');
    expect(cueForCommand({ type: 'setContract', contractId: 1, accepted: false }, true)).toBeNull();
  });

  it('maps the battle', () => {
    expect(cues({ type: 'heroPlaced', heroUid: 1, col: 1, row: 1, fromBench: true, price: 0 })).toEqual(['battle.place']);
    expect(cues({ type: 'heroFinished', heroUid: 1, col: 1, row: 1 })).toEqual(['battle.ready']);
    expect(cues({ type: 'heroBenched', heroUid: 1 })).toEqual(['battle.bench']);
    expect(cues({ type: 'expeditionSent', heroUid: 1, heroId: 'kaede', expeditionId: 'outskirts', returnWave: 3, chance: 0.6 })).toEqual(['portal.depart']);
    expect(cues({ type: 'portalUnlocked', attunement: 5, kind: 'perk', id: 'p', name: 'P' })).toEqual(['eco.unlock']);
    expect(cues({ type: 'waveStart', wave: 1, kind: 'normal', contracts: 0 })).toEqual(['battle.waveStart']);
    expect(cues({ type: 'waveStart', wave: 1, kind: 'elite', contracts: 0 })).toEqual(['battle.waveStart']);
    expect(cues({ type: 'waveStart', wave: 10, kind: 'boss', contracts: 0 })).toEqual(['battle.bossWave']);
    expect(cues({ type: 'waveStart', wave: 25, kind: 'final', contracts: 0 })).toEqual(['battle.bossWave']);
    expect(cues({ type: 'leak', enemyId: 1, enemyDefId: 'wisp', hpLost: 1, baseHp: 19 })).toEqual(['battle.leak']);
    expect(landed({ kind: 'kill', enemyDefId: 'wisp', gold: 1 })).toEqual(['death.wisp', 'eco.gold']);
    expect(cuesForLanding({ kind: 'kill', enemyDefId: 'wisp', gold: 1 }, lookup)[1]!.delay).toBeGreaterThan(0);
    expect(landed({ kind: 'kill', enemyDefId: 'wisp', gold: 0 })).toEqual(['death.wisp']);
    expect(cues({ type: 'waveEnd', wave: 1, gold: 5, mvp: null })).toEqual(['battle.waveCleared', 'eco.goldPile']);
    expect(cues({ type: 'contractResult', contractId: 1, success: true, reward: { kind: 'gold', amount: 3 } })).toEqual(['eco.contractWin']);
    expect(cues({ type: 'contractResult', contractId: 1, success: false, reward: { kind: 'gold', amount: 3 } })).toEqual(['eco.contractFail']);
    const back = { type: 'expeditionReturned', heroUid: 1, heroId: 'juno', expeditionId: 'x', gold: 10, xp: 5, itemUid: null, itemId: null, rarity: null } as const;
    expect(cues({ ...back, success: true })).toEqual(['eco.contractWin', 'portal.return']);
    expect(cues({ ...back, success: false })).toEqual(['eco.contractFail', 'portal.return']);
  });

  it('lets the run’s end speak alone', () => {
    const end = cues(
      { type: 'waveEnd', wave: 25, gold: 5, mvp: null },
      { type: 'contractResult', contractId: 1, success: true, reward: { kind: 'gold', amount: 3 } },
      { type: 'runWon' },
    );
    expect(end).toEqual(['run.victory']);
    expect(cues({ type: 'runLost', wave: 7, reason: 'baseDestroyed' })).toEqual(['run.defeat']);
  });

  it('plays a spell’s cast at its event and its impact only when it lands', () => {
    const requests = cuesForEvents([{ type: 'abilityCast', heroUid: kaede, talentId: 'kaede.wind-slash', slot: 0, targetId: 3, x: 0, y: 0 }], lookup);
    expect(requests).toEqual([{ cue: spellCue('cast', 'kaede.wind-slash', 'kaede'), delay: 0 }]);
    const impact = cuesForLanding({ kind: 'cast', heroDefId: 'kaede', talentId: 'kaede.wind-slash', big: false }, lookup);
    expect(impact).toEqual([{ cue: spellCue('impact', 'kaede.wind-slash', 'kaede'), delay: 0 }]);
  });

  it('only ever names cues that exist', () => {
    for (const cue of Object.keys(CUES)) expect(isCueId(cue)).toBe(true);
    expect(isCueId('hit.nothing')).toBe(false);
  });
});

describe('arrivals', () => {
  it('announces an elite or boss once, as it walks on', () => {
    const watch = new ArrivalWatch();
    const road = [
      { id: 1, defId: 'rift-slime' },
      { id: 2, defId: 'rift-knight' },
    ];
    expect(watch.update(road, lookup)).toEqual(['battle.eliteArrive']);
    expect(watch.update(road, lookup)).toEqual([]);
    expect(watch.update([...road, { id: 9, defId: 'rift-tyrant' }], lookup)).toEqual(['battle.bossArrive']);
    expect(watch.update([{ id: 9, defId: 'rift-tyrant' }], lookup)).toEqual([]);
    watch.reset();
    expect(watch.update([{ id: 3, defId: 'world-eater' }], lookup)).toEqual(['battle.bossArrive']);
  });
});

describe('music and windows', () => {
  const scene = (over: Partial<AudioScene>): AudioScene => ({ screen: 'run', phase: 'prep', waveKind: 'normal', hushed: false, ...over });

  it('picks a track per scene and decodes the next one ahead', () => {
    expect(musicFor(scene({ screen: 'title' }))).toBe('title');
    expect(musicFor(scene({ screen: 'result', phase: 'ended' }))).toBe('title');
    expect(musicFor(scene({}))).toBe('prep');
    expect(musicFor(scene({ phase: 'combat' }))).toBe('combat');
    expect(musicFor(scene({ phase: 'combat', waveKind: 'elite' }))).toBe('combat');
    expect(musicFor(scene({ phase: 'combat', waveKind: 'boss' }))).toBe('boss');
    expect(musicFor(scene({ phase: 'combat', waveKind: 'final' }))).toBe('boss');
    expect(musicAhead(scene({ waveKind: 'boss' }))).toEqual(['boss']);
    expect(musicAhead(scene({}))).toEqual(['combat']);
    expect(musicAhead(scene({ screen: 'title' }))).toEqual(['prep']);
  });

  it('plays one open or close per change of view', () => {
    const none: AudioView = { building: null, selection: null, targeting: false, menu: false, talent: false, summary: false, result: false };
    // Each building opens with its own sound (ask A47).
    expect(viewCues(none, { ...none, building: 'tavern' })).toEqual(['ui.openTavern']);
    expect(viewCues(none, { ...none, building: 'portal' })).toEqual(['ui.openPortal']);
    expect(viewCues({ ...none, building: 'tavern' }, none)).toEqual(['ui.close']);
    expect(viewCues({ ...none, building: 'tavern' }, { ...none, building: 'armoury' })).toEqual(['ui.openArmoury']);
    // Buying a hero closes the Tavern and selects her: one select, no close.
    expect(viewCues({ ...none, building: 'tavern' }, { ...none, selection: 'hero 4' })).toEqual(['ui.select']);
    expect(viewCues({ ...none, selection: 'hero 4' }, none)).toEqual(['ui.close']);
    expect(viewCues({ ...none, selection: 'hero 4' }, { ...none, selection: 'enemy 9' })).toEqual(['ui.select']);
    expect(viewCues({ ...none, selection: 'builder' }, { ...none, selection: 'builder', targeting: true })).toEqual(['ui.select']);
    expect(viewCues({ ...none, selection: 'builder', targeting: true }, { ...none, selection: 'builder' })).toEqual([]);
    expect(viewCues(none, { ...none, menu: true })).toEqual(['ui.open']);
    expect(viewCues(none, none)).toEqual([]);
  });
});
