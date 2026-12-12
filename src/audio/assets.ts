/**
 * Every sound the game can make, by name. The only place that names audio files.
 *
 * To replace a sound, put the new file in `public/audio` and change `files`
 * here; no other code names a file. A cue with several files plays them from a
 * shuffled bag, so no take repeats twice in a row. A spell has its own impact
 * cue by talent id (`spell.impact.kaede.wind-slash`) and its hero's cast cue
 * (`spell.cast.kaede`); `spellCue` in mapping.ts falls back from the first to
 * the second form. A hero's own hit (`hit.kaede`) wins over her attack look's
 * (`hit.slash`). Voice lines are `voice.<hero>.<line>` on the voice bus, picked
 * by the director in voice.ts.
 *
 * Levels: files are mastered by `tools/audio/master.py` to a target per family
 * (docs/AUDIO_LEVELS.md); `gain` here trims a cue in the mix without
 * re-encoding. Nobody has listened to the mix yet, so every gain is a guess
 * made from meter readings.
 */

export type BusName = 'music' | 'sfx' | 'ui' | 'voice';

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
  /**
   * Seconds of the file before the loop starts. A generated track is mastered with a little of the
   * loop's end before it and of its start after it (`pad` seconds), so the seam sits inside the file,
   * away from the edges an MP3 decoder rebuilds poorly. Default 0, no pad.
   */
  loopStart?: number;
  pad?: number;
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

/** A hero's spells: the charge on her (`spell.cast.<hero>`) and one impact per active talent. */
const spell = <H extends string, T extends string>(hero: H, talents: readonly T[], castGain = 1) => {
  const cues: Record<string, CueDef> = {
    [`spell.cast.${hero}`]: { files: [`spell/${hero}-cast.mp3`], bus: 'sfx', gain: castGain, pitch: 0.3, maxVoices: 2, minInterval: 0.1, priority: 2 },
  };
  for (const talent of talents) {
    cues[`spell.impact.${hero}.${talent}`] = { files: [`spell/${hero}-${talent}.mp3`], bus: 'sfx', pitch: 0.3, maxVoices: 2, minInterval: 0.15, priority: 2 };
  }
  return cues as Record<`spell.cast.${H}` | `spell.impact.${H}.${T}`, CueDef>;
};

/** A hero's basic hit: a bag of takes, so a fast attacker never repeats one. */
const hit = <H extends string>(hero: H, takes: number, gain = 0.8) => {
  const cue: CueDef = {
    files: Array.from({ length: takes }, (_, i) => `hit/${hero}-${i + 1}.mp3`),
    bus: 'sfx',
    gain,
    pitch: 0.6,
    jitterDb: 1.5,
    maxVoices: 3,
    minInterval: 0.07,
    priority: 1,
  };
  return { [`hit.${hero}`]: cue } as Record<`hit.${H}`, CueDef>;
};

/** A hero's voice lines; `takes` per line, in a bag. Under the effects, and a little over the music. */
const voice = <H extends string>(hero: H, takes: { hired: number; placed: number; level: number; cast: number }) => {
  const line = (name: string, n: number): CueDef => ({
    files: Array.from({ length: n }, (_, i) => `voice/${hero}/${name}-${i + 1}.mp3`),
    bus: 'voice',
    maxVoices: 1,
    minInterval: 0.3,
    priority: 2,
    duckMusic: { db: 3, seconds: 1.4 },
  });
  return {
    [`voice.${hero}.hired`]: line('hired', takes.hired),
    [`voice.${hero}.placed`]: line('placed', takes.placed),
    [`voice.${hero}.levelUp`]: line('level', takes.level),
    [`voice.${hero}.cast`]: line('cast', takes.cast),
  } as Record<`voice.${H}.${'hired' | 'placed' | 'levelUp' | 'cast'}`, CueDef>;
};
const LINES = { hired: 2, placed: 2, level: 2, cast: 3 };

export const CUES = {
  // Interface.
  'ui.hover': ui(['ui/hover-1.mp3', 'ui/hover-2.mp3'], 0, { pitch: 0.5, minInterval: 0.05, maxVoices: 1 }),
  'ui.click': ui(['ui/click.mp3'], 0, { pitch: 0.3, jitterDb: 1 }),
  'ui.select': ui(['ui/select.mp3'], 1, { pitch: 0.3 }),
  'ui.open': ui(['ui/open.mp3'], 1, { pitch: 0.3 }),
  'ui.close': ui(['ui/close.mp3'], 1, { pitch: 0.3 }),
  'ui.error': ui(['ui/error.mp3'], 2, { minInterval: 0.15 }),
  // The front screens' two big presses (ask A41): Play on the title, Begin in the camp. They play over the click.
  'ui.play': ui(['ui/play.mp3'], 2, { minInterval: 0.5, maxVoices: 1, duckMusic: { db: 6, seconds: 1.2 } }),
  'ui.begin': ui(['ui/begin.mp3'], 2, { minInterval: 1, maxVoices: 1, duckMusic: { db: 9, seconds: 2 } }),
  // Each building's window opens with a sound of its own (ask A47): mugs, an anvil, a portal's hum.
  'ui.openTavern': ui(['ui/open-tavern.mp3'], 1, { pitch: 0.2, minInterval: 0.15 }),
  'ui.openArmoury': ui(['ui/open-armoury.mp3'], 1, { pitch: 0.2, minInterval: 0.15 }),
  'ui.openPortal': ui(['ui/open-portal.mp3'], 1, { pitch: 0.2, minInterval: 0.15 }),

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
  // A talent is ready to pick: a soft glint, as the marker appears over her.
  'eco.talentReady': { files: ['eco/talent-ready.mp3'], bus: 'sfx', priority: 2, pitch: 0.3, maxVoices: 1, minInterval: 0.5 },
  // A Portal perk or destination opened for the run.
  'eco.unlock': { files: ['eco/unlock.mp3'], bus: 'sfx', rank: 2, protect: true, priority: 3, minInterval: 1 },
  // A rare, epic or legendary item dropped: a sparkle over the loot sound.
  'eco.dropRare': { files: ['eco/drop-rare.mp3'], bus: 'sfx', priority: 2, pitch: 0.3, maxVoices: 1, minInterval: 0.3 },
  // Portal: a contract signed (its seal), a hero stepping through on an expedition.
  'portal.sign': { files: ['portal/sign.mp3'], bus: 'sfx', rank: 2, protect: true, priority: 3, pitch: 0.4, minInterval: 0.08 },
  'portal.depart': { files: ['portal/depart.mp3'], bus: 'sfx', rank: 2, protect: true, priority: 3, minInterval: 0.3 },
  'portal.return': { files: ['portal/return.mp3'], bus: 'sfx', rank: 2, protect: true, priority: 3, minInterval: 0.3 },
  'eco.contractFail': { files: ['eco/contract-fail.mp3'], bus: 'sfx', priority: 2, minInterval: 0.4 },

  // Battle.
  'battle.place': { files: ['battle/place.mp3'], bus: 'sfx', rank: 2, protect: true, priority: 3, pitch: 0.4, minInterval: 0.08 },
  // The Builder finished a hero: she is ready to fight.
  'battle.ready': { files: ['battle/ready.mp3'], bus: 'sfx', rank: 2, protect: true, priority: 3, pitch: 0.3, maxVoices: 2, minInterval: 0.15 },
  'battle.bench': { files: ['battle/bench.mp3'], bus: 'sfx', rank: 2, protect: true, priority: 3, pitch: 0.4, minInterval: 0.08 },
  'battle.waveStart': { files: ['battle/wave-start.mp3'], bus: 'sfx', rank: 2, protect: true, priority: 3, minInterval: 1, duckMusic: { db: 4, seconds: 0.8 } },
  'battle.bossWave': { files: ['battle/boss-horn.mp3'], bus: 'sfx', rank: 2, protect: true, priority: 3, minInterval: 2, duckMusic: { db: 7, seconds: 3 } },
  'battle.waveCleared': { files: ['battle/wave-cleared.mp3'], bus: 'sfx', rank: 2, protect: true, priority: 3, minInterval: 1, duckMusic: { db: 5, seconds: 0.8 } },
  // The Builder's focus order: a short target lock.
  'battle.focus': { files: ['battle/focus.mp3'], bus: 'sfx', rank: 2, protect: true, priority: 3, pitch: 0.2, maxVoices: 1, minInterval: 0.15 },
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
  // A hero's own hits, where a generated take passed the onset check (most peaked 150-200 ms late).
  ...hit('elowen', 2),
  ...hit('juno', 3),
  ...hit('kaede', 3),

  // Enemy deaths, by size.
  'death.small': { files: ['death/small-1.mp3', 'death/small-2.mp3'], bus: 'sfx', gain: 0.8, pitch: 1.5, jitterDb: 2, maxVoices: 3, minInterval: 0.07, priority: 1 },
  'death.large': { files: ['death/large-1.mp3', 'death/large-2.mp3'], bus: 'sfx', pitch: 0.8, jitterDb: 1, maxVoices: 2, minInterval: 0.15, priority: 2 },
  'death.boss': { files: ['death/boss.mp3'], bus: 'sfx', protect: true, priority: 3, minInterval: 1, duckMusic: { db: 6, seconds: 1.5 } },
  // An enemy's own death (ask A47), where it has one: `deathCue` prefers `death.<enemy id>`.
  'death.rift-slime': { files: ['death/rift-slime-1.mp3', 'death/rift-slime-2.mp3'], bus: 'sfx', gain: 0.8, pitch: 1.5, jitterDb: 2, maxVoices: 3, minInterval: 0.07, priority: 1 },
  'death.swarmling': { files: ['death/swarmling.mp3'], bus: 'sfx', gain: 0.75, pitch: 2, jitterDb: 2, maxVoices: 3, minInterval: 0.06, priority: 1 },
  'death.wisp': { files: ['death/wisp-1.mp3', 'death/wisp-2.mp3'], bus: 'sfx', gain: 0.8, pitch: 1.2, jitterDb: 2, maxVoices: 3, minInterval: 0.08, priority: 1 },
  'death.construct': { files: ['death/construct-1.mp3', 'death/construct-2.mp3'], bus: 'sfx', pitch: 0.8, jitterDb: 1, maxVoices: 2, minInterval: 0.15, priority: 2 },
  'death.rift-knight': { files: ['death/rift-knight.mp3'], bus: 'sfx', pitch: 0.6, jitterDb: 1, maxVoices: 2, minInterval: 0.2, priority: 2 },

  // Spells: a cast per hero and an impact per active talent. Ultimates add a swell under the impact.
  ...spell('brann', ['shield-slam', 'ground-pound', 'earthsplitter', 'avalanche']),
  ...spell('orrin', ['thunderclap', 'ball-lightning', 'tempest', 'stormcallers-mark']),
  ...spell('juno', ['piercing-round', 'suppressing-fire', 'bullet-storm', 'rift-rail']),
  ...spell('hilde', ['breaker-swing', 'war-cry', 'rift-quake', 'gravity-hammer']),
  ...spell('kaede', ['wind-slash', 'gale-step', 'thousand-cuts', 'storm-of-blades']),
  ...spell('lysa', ['void-bolt', 'gravity-well', 'rift-collapse', 'entropy', 'event-horizon']),
  ...spell('ilyra', ['starfall', 'prism', 'blinding-flash', 'supernova', 'lance-of-dawn']),
  ...spell('aurel', ['sunstrike', 'consecrate', 'dawnbreak', 'solar-avatar']),
  ...spell('elowen', ['rain-of-arrows', 'binding-shot', 'verdant-volley', 'moonlit-hunt', 'heartseeker']),
  'spell.ultimate': { files: ['spell/ultimate.mp3'], bus: 'sfx', protect: true, priority: 3, minInterval: 0.5, duckMusic: { db: 4, seconds: 1.2 } },

  // The heroes' voices.
  ...voice('brann', LINES),
  ...voice('orrin', LINES),
  ...voice('juno', LINES),
  ...voice('hilde', LINES),
  ...voice('kaede', LINES),
  ...voice('lysa', LINES),
  ...voice('ilyra', LINES),
  ...voice('aurel', LINES),
  ...voice('elowen', LINES),

  // The end of a run.
  'run.victory': { files: ['run/victory.mp3'], bus: 'sfx', rank: 2, protect: true, priority: 3, minInterval: 2, duckMusic: { db: 12, seconds: 2.5 } },
  'run.defeat': { files: ['run/defeat.mp3'], bus: 'sfx', rank: 2, protect: true, priority: 3, minInterval: 2, duckMusic: { db: 12, seconds: 6 } },
} satisfies Record<string, CueDef>;

export type CueId = keyof typeof CUES;

export const isCueId = (id: string): id is CueId => Object.hasOwn(CUES, id);

/**
 * Original score generated with ElevenLabs (tools/audio/elevenlabs-briefs.json), folded into loops by
 * tools/audio/master.py: loop lengths and starts are the numbers it prints.
 */
export const MUSIC = {
  title: { file: 'music/title.mp3', loopStart: 0.1, loopSeconds: 59.551383, pad: 0.1 },
  prep: { file: 'music/prep.mp3', loopStart: 0.1, loopSeconds: 68.572449, pad: 0.1 },
  combat: { file: 'music/combat.mp3', loopStart: 0.1, loopSeconds: 111.449796, pad: 0.1 },
  boss: { file: 'music/boss.mp3', loopStart: 0.1, loopSeconds: 75.602222, pad: 0.1 },
} satisfies Record<string, MusicDef>;

export type MusicId = keyof typeof MUSIC;

/** Every file the game may load, for preloading and the asset check. */
export function allFiles(): string[] {
  const cues: readonly CueDef[] = Object.values(CUES);
  return [...cues.flatMap((c) => c.files), ...Object.values(MUSIC).map((m) => m.file)];
}
