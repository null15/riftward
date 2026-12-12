/**
 * Every sound the game can make, by name. The only place that names audio files.
 *
 * To replace a sound, put the new file in `public/audio` and change `files`
 * here; no other code names a file. A cue with several files plays them from a
 * shuffled bag, so no take repeats twice in a row. A spell may get its own cue
 * by talent id (`spell.cast.kaede.wind-slash`); without one it uses the hero's
 * (`spell.cast.kaede`).
 *
 * Levels: files are mastered by `tools/audio/master.py` to a target per family
 * (docs/AUDIO_LEVELS.md); `gain` here trims a cue in the mix without
 * re-encoding. Nobody has listened to the mix yet, so every gain is a guess
 * made from meter readings.
 */

export type BusName = 'music' | 'sfx' | 'ui';

export interface CueDef {
  /** Paths under `public/audio`. More than one: a shuffled bag of takes. */
  files: readonly string[];
  bus: BusName;
  /** Linear gain on top of the file's mastered level. Default 1. */
  gain?: number;
  /** Random detune per play, in semitones either way. Default 0. */
  pitch?: number;
  /** Random gain change per play, in dB either way. Default 0. */
  jitterDb?: number;
  /** Most voices of this cue sounding at once. Default 3. */
  maxVoices?: number;
  /** Least time between two starts of this cue, in seconds. Default 0.06. */
  minInterval?: number;
  /** Higher priority steals voices from lower when the pool is full. Default 1. */
  priority?: number;
  /** Never stolen by another cue. */
  protect?: boolean;
  /**
   * For the sounds of one player action. A click (rank 0) gives way to an open
   * or close (rank 1), and both give way to a sound that answers the action
   * (rank 2) started within the same moment, so buying a hero is heard as a
   * purchase, not a click, a purchase and a window closing. Unranked cues
   * (combat) neither hold back nor give way.
   */
  rank?: 0 | 1 | 2;
  /** Lowers the music by `db` for `seconds` (after a short lead, so this cue is heard first). */
  duckMusic?: { db: number; seconds: number };
}

export interface MusicDef {
  file: string;
  /** The musical loop length of the source, in seconds. Loops at exactly this length. */
  loopSeconds: number;
  /** Linear gain on top of the mastered level (-16.5 LUFS). Default 1. */
  gain?: number;
}

const ui = (files: string[], rank: 0 | 1 | 2, extra: Partial<CueDef> = {}): CueDef => ({
  files,
  bus: 'ui',
  rank,
  protect: true,
  priority: 3,
  maxVoices: 2,
  minInterval: 0.04,
  ...extra,
});

const spell = <H extends string>(hero: H, castGain = 1, impactGain = 1) => {
  const cast: CueDef = { files: [`spell/${hero}-cast.mp3`], bus: 'sfx', gain: castGain, pitch: 0.4, maxVoices: 2, minInterval: 0.1, priority: 2 };
  const impact: CueDef = { files: [`spell/${hero}-impact.mp3`], bus: 'sfx', gain: impactGain, pitch: 0.4, maxVoices: 2, minInterval: 0.15, priority: 2 };
  return { [`spell.cast.${hero}`]: cast, [`spell.impact.${hero}`]: impact } as Record<`spell.cast.${H}` | `spell.impact.${H}`, CueDef>;
};

export const CUES = {
  // Interface.
  'ui.hover': ui(['ui/hover-1.mp3', 'ui/hover-2.mp3'], 0, { pitch: 0.5, minInterval: 0.05, maxVoices: 1 }),
  'ui.click': ui(['ui/click.mp3'], 0, { pitch: 0.3, jitterDb: 1 }),
  'ui.select': ui(['ui/select.mp3'], 1, { pitch: 0.3 }),
  'ui.open': ui(['ui/open.mp3'], 1, { pitch: 0.3 }),
  'ui.close': ui(['ui/close.mp3'], 1, { pitch: 0.3 }),
  'ui.error': ui(['ui/error.mp3'], 2, { minInterval: 0.15 }),

  // Economy.
  'eco.buyHero': { files: ['eco/buy-hero.mp3'], bus: 'sfx', rank: 2, protect: true, priority: 3, minInterval: 0.1 },
  'eco.buyItem': { files: ['eco/buy-item.mp3'], bus: 'sfx', rank: 2, protect: true, priority: 3, pitch: 0.3, minInterval: 0.08 },
  'eco.gold': { files: ['eco/gold-1.mp3', 'eco/gold-2.mp3'], bus: 'sfx', gain: 0.8, pitch: 1, jitterDb: 2, maxVoices: 2, minInterval: 0.14, priority: 0 },
  'eco.goldPile': { files: ['eco/gold-pile.mp3'], bus: 'sfx', priority: 2, minInterval: 0.5 },
  'eco.sell': { files: ['eco/sell.mp3'], bus: 'sfx', rank: 2, protect: true, priority: 3, pitch: 0.3, minInterval: 0.08 },
  'eco.reroll': { files: ['eco/reroll.mp3'], bus: 'sfx', rank: 2, protect: true, priority: 3, pitch: 0.4, minInterval: 0.12 },
  'eco.merge': { files: ['eco/merge.mp3'], bus: 'sfx', rank: 2, protect: true, priority: 3, minInterval: 0.2 },
  'eco.levelUp': { files: ['eco/level-up.mp3'], bus: 'sfx', priority: 2, pitch: 0.5, maxVoices: 2, minInterval: 0.25 },
  'eco.talent': { files: ['eco/talent.mp3'], bus: 'sfx', rank: 2, protect: true, priority: 3, minInterval: 0.2 },
  'eco.loot': { files: ['eco/loot.mp3'], bus: 'sfx', priority: 2, pitch: 0.5, minInterval: 0.2 },
  'eco.contractWin': { files: ['eco/contract-win.mp3'], bus: 'sfx', priority: 2, minInterval: 0.4 },
  'eco.contractFail': { files: ['eco/contract-fail.mp3'], bus: 'sfx', priority: 2, minInterval: 0.4 },

  // Battle.
  'battle.place': { files: ['battle/place.mp3'], bus: 'sfx', rank: 2, protect: true, priority: 3, pitch: 0.4, minInterval: 0.08 },
  'battle.bench': { files: ['battle/bench.mp3'], bus: 'sfx', rank: 2, protect: true, priority: 3, pitch: 0.4, minInterval: 0.08 },
  'battle.waveStart': { files: ['battle/wave-start.mp3'], bus: 'sfx', rank: 2, protect: true, priority: 3, minInterval: 1, duckMusic: { db: 4, seconds: 0.8 } },
  'battle.bossWave': { files: ['battle/boss-horn.mp3'], bus: 'sfx', rank: 2, protect: true, priority: 3, minInterval: 2, duckMusic: { db: 7, seconds: 3 } },
  'battle.waveCleared': { files: ['battle/wave-cleared.mp3'], bus: 'sfx', rank: 2, protect: true, priority: 3, minInterval: 1, duckMusic: { db: 5, seconds: 0.8 } },
  // The Builder's focus order. Shares the select tick until a sound of its own is chosen.
  'battle.focus': { files: ['ui/select.mp3'], bus: 'sfx', rank: 2, protect: true, priority: 3, pitch: 0.2, maxVoices: 1, minInterval: 0.15 },
  'battle.leak': { files: ['battle/leak.mp3'], bus: 'sfx', protect: true, priority: 3, maxVoices: 1, minInterval: 1.2 },
  'battle.bossArrive': { files: ['battle/boss-arrive.mp3'], bus: 'sfx', protect: true, priority: 3, minInterval: 2, duckMusic: { db: 6, seconds: 1.2 } },
  'battle.eliteArrive': { files: ['battle/elite-arrive.mp3'], bus: 'sfx', protect: true, priority: 3, minInterval: 2 },

  // Basic attack hits, by the hero's attack look (HeroDef.visual.fx).
  'hit.slash': { files: ['hit/slash-1.mp3', 'hit/slash-2.mp3'], bus: 'sfx', gain: 0.8, pitch: 0.8, jitterDb: 1.5, maxVoices: 3, minInterval: 0.07, priority: 1 },
  'hit.smash': { files: ['hit/smash-1.mp3', 'hit/smash-2.mp3'], bus: 'sfx', gain: 0.85, pitch: 0.6, jitterDb: 1.5, maxVoices: 3, minInterval: 0.08, priority: 1 },
  'hit.shot': { files: ['hit/shot-1.mp3', 'hit/shot-2.mp3'], bus: 'sfx', gain: 0.75, pitch: 0.6, jitterDb: 1.5, maxVoices: 3, minInterval: 0.07, priority: 1 },
  'hit.orb': { files: ['hit/orb.mp3'], bus: 'sfx', gain: 0.8, pitch: 1, jitterDb: 1.5, maxVoices: 3, minInterval: 0.08, priority: 1 },
  'hit.beam': { files: ['hit/beam.mp3'], bus: 'sfx', gain: 0.75, pitch: 0.8, jitterDb: 1.5, maxVoices: 2, minInterval: 0.09, priority: 1 },
  'hit.lightning': { files: ['hit/lightning.mp3'], bus: 'sfx', gain: 0.8, pitch: 1, jitterDb: 1.5, maxVoices: 3, minInterval: 0.08, priority: 1 },
  'hit.crit': { files: ['hit/crit.mp3'], bus: 'sfx', gain: 0.8, pitch: 1, jitterDb: 1, maxVoices: 2, minInterval: 0.12, priority: 1 },

  // Enemy deaths, by size.
  'death.small': { files: ['death/small-1.mp3', 'death/small-2.mp3'], bus: 'sfx', gain: 0.8, pitch: 1.5, jitterDb: 2, maxVoices: 3, minInterval: 0.07, priority: 1 },
  'death.large': { files: ['death/large-1.mp3', 'death/large-2.mp3'], bus: 'sfx', pitch: 0.8, jitterDb: 1, maxVoices: 2, minInterval: 0.15, priority: 2 },
  'death.boss': { files: ['death/boss.mp3'], bus: 'sfx', protect: true, priority: 3, minInterval: 1, duckMusic: { db: 6, seconds: 1.5 } },

  // Spells: a cast and an impact per hero. Ultimates add a swell under the impact.
  ...spell('brann'),
  ...spell('orrin'),
  ...spell('juno'),
  ...spell('hilde'),
  ...spell('kaede'),
  ...spell('lysa'),
  ...spell('ilyra'),
  ...spell('aurel'),
  'spell.ultimate': { files: ['spell/ultimate.mp3'], bus: 'sfx', protect: true, priority: 3, minInterval: 0.5, duckMusic: { db: 4, seconds: 1.2 } },

  // The end of a run.
  'run.victory': { files: ['run/victory.mp3'], bus: 'sfx', rank: 2, protect: true, priority: 3, minInterval: 2, duckMusic: { db: 12, seconds: 2.5 } },
  'run.defeat': { files: ['run/defeat.mp3'], bus: 'sfx', rank: 2, protect: true, priority: 3, minInterval: 2, duckMusic: { db: 12, seconds: 6 } },
} satisfies Record<string, CueDef>;

export type CueId = keyof typeof CUES;

export const isCueId = (id: string): id is CueId => Object.hasOwn(CUES, id);

/** Loop lengths are the sources' exact lengths, as ffprobe reads them. */
export const MUSIC = {
  title: { file: 'music/title.mp3', loopSeconds: 46.451633 },
  prep: { file: 'music/prep.mp3', loopSeconds: 71.489365 },
  combat: { file: 'music/combat.mp3', loopSeconds: 124.235306 },
  boss: { file: 'music/boss.mp3', loopSeconds: 123.428594, gain: 0.95 },
} satisfies Record<string, MusicDef>;

export type MusicId = keyof typeof MUSIC;

/** Every file the game may load, for preloading and the asset check. */
export function allFiles(): string[] {
  const cues: readonly CueDef[] = Object.values(CUES);
  return [...cues.flatMap((c) => c.files), ...Object.values(MUSIC).map((m) => m.file)];
}
