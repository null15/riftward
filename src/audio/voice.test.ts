import { describe, expect, it } from 'vitest';
import { CONTENT } from '@/data';
import type { SimEvent } from '@/sim/types';
import type { AudioLookup } from './mapping';
import { BARKS, BARK_GAP, CAST_GAP, VoiceDirector, barkCue, barksFor, type Bark, type BarkRequest } from './voice';

const heroes = CONTENT.heroes;
/** Hero uid n is the nth hero of the roster. */
const lookup: AudioLookup = {
  heroDefId: (uid) => heroes[uid - 1]?.id,
  heroFx: (id) => heroes.find((h) => h.id === id)?.visual.fx,
  talentKind: (id) => heroes.flatMap((h) => h.talents).find((t) => t.id === id)?.kind,
  enemy: () => undefined,
};
const uidOf = (heroId: string) => heroes.findIndex((h) => h.id === heroId) + 1;
const ask = (heroId: string, bark: Bark, ultimate = false): BarkRequest => ({ heroId, bark, ultimate });
/** A director whose every roll succeeds. */
const always = () => new VoiceDirector(() => 0);

describe('hero voice lines', () => {
  it('has every line for every hero', () => {
    for (const hero of heroes) {
      for (const bark of ['hired', 'placed', 'levelUp', 'cast'] as const) expect(barkCue(hero.id, bark), `${hero.id} ${bark}`).not.toBeNull();
    }
  });

  it('turns events into requests: a placement from the bench, not a move between tiles', () => {
    const kaede = uidOf('kaede');
    const events: SimEvent[] = [
      { type: 'heroBought', heroUid: kaede, heroId: 'kaede', price: 3 },
      { type: 'heroPlaced', heroUid: kaede, col: 1, row: 1, fromBench: true, price: 0 },
      { type: 'heroPlaced', heroUid: kaede, col: 2, row: 1, fromBench: false, price: 0 },
      { type: 'levelUp', heroUid: kaede, level: 2 },
      { type: 'abilityCast', heroUid: kaede, talentId: 'kaede.thousand-cuts', slot: 3, targetId: 1, x: 0, y: 0 },
      { type: 'abilityCast', heroUid: kaede, talentId: 'kaede.wind-slash', slot: 0, targetId: 1, x: 0, y: 0 },
    ];
    expect(barksFor(events, lookup)).toEqual([ask('kaede', 'hired'), ask('kaede', 'placed'), ask('kaede', 'levelUp'), ask('kaede', 'cast', true), ask('kaede', 'cast')]);
  });

  it('speaks one line at a time, and the player’s own action first', () => {
    const director = always();
    expect(director.pick([ask('brann', 'levelUp'), ask('juno', 'levelUp'), ask('kaede', 'hired')], 0)).toBe('voice.kaede.hired');
    director.spoke(0, 1.5);
    // Placed seconds later while she still speaks: dropped, not queued.
    expect(director.pick([ask('kaede', 'placed')], 1)).toBeNull();
    expect(director.pick([ask('kaede', 'placed')], 1.5 + BARK_GAP + 0.01)).toBe('voice.kaede.placed');
  });

  it('gives a wave-end burst of level-ups one line', () => {
    const director = always();
    const burst = heroes.map((h) => ask(h.id, 'levelUp'));
    expect(director.pick(burst, 0)).not.toBeNull();
    expect(director.pick(burst, 0.1)).toBeNull();
  });

  it('keeps each hero to her cooldown, and cast lines apart', () => {
    const director = always();
    expect(director.pick([ask('orrin', 'cast')], 0)).toBe('voice.orrin.cast');
    director.spoke(0, 1);
    // Another hero inside the gap between cast lines: quiet.
    expect(director.pick([ask('lysa', 'cast')], CAST_GAP - 1)).toBeNull();
    expect(director.pick([ask('lysa', 'cast')], CAST_GAP + 0.1)).toBe('voice.lysa.cast');
    director.spoke(CAST_GAP + 0.1, 1);
    // Orrin again before her own cooldown ends: quiet; after it: she speaks.
    expect(director.pick([ask('orrin', 'cast')], 2 * CAST_GAP + 1)).toBeNull();
    expect(director.pick([ask('orrin', 'cast')], BARKS.cast.cooldown + 0.1)).toBe('voice.orrin.cast');
  });

  it('lets an ultimate speak through the gap between cast lines', () => {
    const director = always();
    expect(director.pick([ask('orrin', 'cast')], 0)).toBe('voice.orrin.cast');
    director.spoke(0, 1);
    expect(director.pick([ask('aurel', 'cast', true)], 2)).toBe('voice.aurel.cast');
  });

  it('speaks a frequent line only by chance', () => {
    const never = new VoiceDirector(() => 0.99);
    expect(never.pick([ask('hilde', 'cast'), ask('hilde', 'levelUp')], 0)).toBeNull();
    // Hiring always answers.
    expect(never.pick([ask('hilde', 'hired')], 0)).toBe('voice.hilde.hired');
  });

  it('forgets everything on a new run', () => {
    const director = always();
    director.pick([ask('kaede', 'placed')], 0);
    director.spoke(0, 1);
    director.reset();
    expect(director.pick([ask('kaede', 'placed')], 0.5)).toBe('voice.kaede.placed');
  });
});
