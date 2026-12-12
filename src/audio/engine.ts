import type { KeyValueStore } from '@/meta/storage';
import type { Command, SimEvent } from '@/sim/types';
import { CUES, MUSIC, type CueDef, type CueId, type MusicDef, type MusicId } from './assets';
import { BUSES, CHAIN, createChain, createVoicePool, dbToGain, type Bus, type Chain, type VoicePool } from './chain';
import { CueGate, TakeBag } from './gate';
import {
  ArrivalWatch,
  cueForCommand,
  cuesForEvents,
  cuesForLanding,
  musicAhead,
  musicFor,
  viewCues,
  type AudioLanding,
  type AudioLookup,
  type AudioScene,
  type AudioView,
} from './mapping';
import { loadSettings, saveSettings, type AudioSettings } from './settings';
import { VoiceDirector, barksFor } from './voice';

/**
 * The game's sound: one AudioContext, unlocked by the first key or pointer
 * press, buses for music, effects and interface into one limited master,
 * one-shots from the asset map, and music that crossfades between scenes.
 *
 * Nothing here blocks the first frame: files are fetched after boot and decoded
 * on an OfflineAudioContext, so they are ready before the first press. A cue
 * asked for before then, or while the tab is hidden, is dropped and counted.
 * A cue asked for while a press's resume() is still landing (the click that
 * follows the first pointerdown) waits for it, if it lands within WAKE_GRACE.
 */

/** The player's level of each bus. Music sits low under everything; the heroes' voices sit under the effects. */
const BUS_LEVEL: Record<Bus, number> = { music: 0.35, sfx: 0.9, ui: 0.75, voice: 0.7 };
/** The player's Settings level that scales each bus. */
const PART: Record<Bus, (s: AudioSettings) => number> = { music: (s) => s.music, sfx: (s) => s.effects, ui: (s) => s.effects, voice: (s) => s.voice };
/** How far the music steps back while the menu is open or the game is paused, in dB. */
const HUSH_DB = 6;
/** Tries per file before a sound or a track is given up for the session (a bad decode retried on every scene change). */
const MAX_FAILURES = 3;
const MUSIC_FADE_IN = 1.6;
const MUSIC_FADE_OUT = 1.2;
/** After a run ends, the stinger plays alone this long before the calm theme returns. */
const RESULT_MUSIC_DELAY = 3.5;
/** How long a cue may wait for a pending resume() before it is too late to play, in ms. */
const WAKE_GRACE = 300;
/** At most this many cues wait for a resume. */
const WAKE_QUEUE = 8;
const SFX_RATE = 44100;
/** Music decodes at 32 kHz: the 96 kbps MP3s hold nothing above 16 kHz, and it saves a third of the memory. */
const MUSIC_RATE = 32000;
/** A decoder that keeps the MP3 encoder's delay (LAME: 1105 samples at 44.1 kHz) is skipped past. */
const MP3_DELAY = 1105 / 44100;
/** One-shots start at their first sample above -60 dBFS, at most this far in. */
const MAX_LEAD = 0.06;
const VOICES = 40;

export interface AudioStats {
  /** Files fetched and decoded, and files that failed. */
  loaded: number;
  failed: number;
  /** Cue requests, and what became of them. */
  requested: number;
  played: number;
  limited: number;
  /** Asked for before the context was running (no press yet, or the tab hidden). */
  dropped: number;
  /** Asked for before its file was decoded. */
  missing: number;
  /** resume() calls the browser refused. */
  refusals: number;
  /** performance.now() when the files began to load, after the first frame; null before. */
  loadStartedAt: number | null;
  stolen: number;
  context: string;
  music: MusicId | null;
}

interface Sample {
  buffer: AudioBuffer;
  /** Seconds of decoder lead-in to skip. */
  offset: number;
}

interface Playing {
  id: MusicId;
  source: AudioBufferSourceNode;
  gain: GainNode;
}

const url = (file: string) => new URL(`audio/${file}`, document.baseURI).href;

function leadIn(buffer: AudioBuffer): number {
  const data = buffer.getChannelData(0);
  const end = Math.min(data.length, Math.round(MAX_LEAD * buffer.sampleRate));
  for (let i = 0; i < end; i++) if (Math.abs(data[i]!) > 0.001) return Math.max(0, (i - Math.round(0.001 * buffer.sampleRate)) / buffer.sampleRate);
  return 0;
}

export interface Audio {
  readonly stats: AudioStats;
  readonly settings: Readonly<AudioSettings>;
  /** Sim events of one frame, the enemies on the road (for arrivals) and how to read the run. */
  onSim(events: readonly SimEvent[], enemies: readonly { id: number; defId: string }[], lookup: AudioLookup): void;
  /** A blow, spell or kill landed on screen: its hit, impact or death sound plays now. */
  onLand(landing: AudioLanding, lookup: AudioLookup): void;
  /** The windows on screen; plays their open and close sounds. */
  setView(view: AudioView): void;
  /** Where the player is; picks the music. */
  setScene(scene: AudioScene): void;
  play(cue: CueId, delay?: number): void;
  /** A new run: forget the old run's arrivals and limits. */
  newRun(): void;
  /** Mutes or unmutes everything. Returns true when muted. Saved. */
  toggleMute(): boolean;
  /** Master volume 0 to 1. Saved. */
  setVolume(volume: number): void;
  /** Any of the levels and mute at once (Settings). Saved. */
  setLevels(levels: Partial<AudioSettings>): void;
  /** Interface sounds from one delegated listener on the HUD root: hover, focus and click of buttons. */
  attachUi(root: HTMLElement): void;
  /** A command the player sent and whether the sim took it. */
  onCommand(command: Command, ok: boolean): void;
}

export function createAudio(store: KeyValueStore): Audio {
  const settings = loadSettings(store);
  const stats: AudioStats = {
    loaded: 0,
    failed: 0,
    requested: 0,
    played: 0,
    limited: 0,
    dropped: 0,
    missing: 0,
    refusals: 0,
    loadStartedAt: null,
    stolen: 0,
    context: 'none',
    music: null,
  };
  const cueDefs: Readonly<Record<string, CueDef>> = CUES;
  const gate = new CueGate(cueDefs);
  const arrivals = new ArrivalWatch();
  const voices = new VoiceDirector();
  const samples = new Map<string, (Sample | null)[]>();
  const bags = new Map<string, TakeBag>();
  for (const [id, def] of Object.entries(cueDefs)) {
    samples.set(id, def.files.map(() => null));
    bags.set(id, new TakeBag(def.files.length));
  }

  let ctx: AudioContext | null = null;
  let chain: Chain | null = null;
  let pool: VoicePool | null = null;

  // ---- Loading: after the first frame, never before it.

  type Decoder = { decodeAudioData(data: ArrayBuffer): Promise<AudioBuffer> };
  const offline = (channels: number, rate: number): Decoder | null =>
    typeof OfflineAudioContext === 'undefined' ? null : new OfflineAudioContext(channels, 1, rate);
  let sfxDecoder: Decoder | null = null;
  let musicDecoder: Decoder | null = null;
  const decoderFor = (music: boolean): Decoder | null => {
    if (music) return (musicDecoder ??= offline(2, MUSIC_RATE) ?? ctx);
    return (sfxDecoder ??= offline(1, SFX_RATE) ?? ctx);
  };
  const fetched = new Map<string, Promise<ArrayBuffer>>();
  /** Failed fetches or decodes per file. A file that keeps failing stays silent instead of being fetched forever. */
  const failures = new Map<string, number>();
  const fetchFile = (file: string): Promise<ArrayBuffer> => {
    if ((failures.get(file) ?? 0) >= MAX_FAILURES) return Promise.reject(new Error(`gave up after ${MAX_FAILURES} failures`));
    let p = fetched.get(file);
    if (!p) {
      p = fetch(url(file)).then((r) => {
        if (!r.ok) throw new Error(`${r.status} ${file}`);
        return r.arrayBuffer();
      });
      fetched.set(file, p);
    }
    return p;
  };
  const decode = async (file: string, music: boolean): Promise<AudioBuffer> => {
    const data = await fetchFile(file);
    const decoder = decoderFor(music);
    if (!decoder) throw new Error('no decoder');
    // decodeAudioData takes the buffer over; keep the fetched bytes for a later decode.
    return decoder.decodeAudioData(data.slice(0));
  };
  const fail = (file: string, error: unknown) => {
    const count = (failures.get(file) ?? 0) + 1;
    if (count > MAX_FAILURES) return;
    failures.set(file, count);
    stats.failed++;
    fetched.delete(file);
    console.warn(`[audio] ${file}: ${error instanceof Error ? error.message : String(error)}${count === MAX_FAILURES ? ' (giving up)' : ''}`);
  };

  async function loadEffects(): Promise<void> {
    const jobs: Promise<void>[] = [];
    for (const [id, def] of Object.entries(cueDefs)) {
      def.files.forEach((file, index) => {
        jobs.push(
          decode(file, false).then(
            (buffer) => {
              samples.get(id)![index] = { buffer, offset: leadIn(buffer) };
              stats.loaded++;
            },
            (error) => fail(file, error),
          ),
        );
      });
    }
    await Promise.all(jobs);
  }

  // ---- Music.

  const decodedMusic = new Map<MusicId, Promise<AudioBuffer | null>>();
  const musicBuffer = (id: MusicId): Promise<AudioBuffer | null> => {
    let p = decodedMusic.get(id);
    if (!p) {
      p = decode(MUSIC[id].file, true).then(
        (buffer) => {
          stats.loaded++;
          return buffer;
        },
        (error) => {
          fail(MUSIC[id].file, error);
          decodedMusic.delete(id);
          return null;
        },
      );
      decodedMusic.set(id, p);
    }
    return p;
  };
  /** Keeps decoded only the tracks playing or coming next, so long music never piles up in memory. */
  const keepMusic = (ids: MusicId[]) => {
    for (const id of [...decodedMusic.keys()]) if (!ids.includes(id)) decodedMusic.delete(id);
  };

  let playing: Playing | null = null;
  let wanted: MusicId | null = null;
  let wantedAt = 0;
  let scene: AudioScene | null = null;
  /** Set after the first frame: until then nothing is fetched (see afterFirstFrame). */
  let loadOpen = false;

  function fadeOut(track: Playing): void {
    if (!ctx) return;
    const now = ctx.currentTime;
    track.gain.gain.cancelScheduledValues(now);
    track.gain.gain.setValueAtTime(track.gain.gain.value, now);
    track.gain.gain.linearRampToValueAtTime(0, now + MUSIC_FADE_OUT);
    track.source.stop(now + MUSIC_FADE_OUT + 0.05);
    setTimeout(() => track.gain.disconnect(), (MUSIC_FADE_OUT + 0.3) * 1000);
  }

  async function startWanted(): Promise<void> {
    const id = wanted;
    if (!id || !ctx || !chain || ctx.state !== 'running' || playing?.id === id) return;
    const buffer = await musicBuffer(id);
    if (!buffer || wanted !== id || !ctx || !chain || playing?.id === id || ctx.state !== 'running') return;
    if (playing) fadeOut(playing);
    const def: MusicDef = MUSIC[id];
    const into = def.loopStart ?? 0;
    const length = into + def.loopSeconds + (def.pad ?? 0);
    const lead = buffer.duration - length > 0.02 ? MP3_DELAY : 0;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = lead + into;
    source.loopEnd = Math.min(buffer.duration, lead + into + def.loopSeconds);
    const gain = ctx.createGain();
    const at = Math.max(ctx.currentTime, wantedAt);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(def.gain ?? 1, at + MUSIC_FADE_IN);
    source.connect(gain);
    // The chain is typed for tests without Web Audio; here its buses are real nodes.
    gain.connect(chain.volumes.music as unknown as AudioNode);
    source.start(at, lead + into);
    playing = { id, source, gain };
    stats.music = id;
  }

  function want(id: MusicId, delay: number): void {
    if (wanted === id) return;
    wanted = id;
    wantedAt = (ctx?.currentTime ?? 0) + delay;
    if (playing && playing.id !== id) {
      fadeOut(playing);
      playing = null;
      stats.music = null;
    }
    void startWanted();
  }

  // ---- The context: made and resumed by the first press, paused with the tab.

  function applyLevels(): void {
    if (!chain) return;
    chain.setMaster(settings.muted ? 0 : settings.volume);
    for (const bus of BUSES) chain.setVolume(bus, BUS_LEVEL[bus] * PART[bus](settings));
  }

  /** True while a press's resume() is pending. */
  let waking = false;
  let waiting: { id: CueId; delay: number; since: number }[] = [];

  function unlock(): void {
    if (document.hidden) return;
    if (!ctx) {
      try {
        ctx = new AudioContext({ latencyHint: 'interactive' });
      } catch (error) {
        console.warn('[audio] no AudioContext', error);
        return;
      }
      chain = createChain(ctx);
      pool = createVoicePool(chain, VOICES);
      applyLevels();
      ctx.addEventListener('statechange', () => {
        stats.context = ctx!.state;
        if (ctx!.state === 'running') {
          playWaiting();
          void startWanted();
        }
      });
      stats.context = ctx.state;
    }
    if (ctx.state !== 'running') {
      waking = true;
      ctx.resume().then(
        () => {
          waking = false;
          playWaiting();
          void startWanted();
        },
        () => {
          waking = false;
          stats.dropped += waiting.length;
          waiting = [];
          stats.refusals++;
        },
      );
    }
  }

  /** Plays the cues that waited for the press's resume(), unless they waited too long. */
  function playWaiting(): void {
    const now = performance.now();
    const due = waiting;
    waiting = [];
    for (const cue of due) {
      if (now - cue.since > WAKE_GRACE) {
        stats.dropped++;
        note(cue.id, 'too late');
      } else start(cue.id, cue.delay);
    }
  }
  for (const type of ['pointerdown', 'keydown', 'touchend'] as const) window.addEventListener(type, unlock, { capture: true });
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend();
    else unlock();
  });

  // Fetch only after the game's first frame has been drawn, then when the page is idle.
  // createAudio runs early in boot; a second animation frame comes after the first
  // paint, so no fetch or decode competes with building the world and the HUD.
  const whenIdle = (window as { requestIdleCallback?: (fn: () => void, options: { timeout: number }) => number }).requestIdleCallback;
  const idle = (fn: () => void) => (whenIdle ? whenIdle(fn, { timeout: 1500 }) : window.setTimeout(fn, 300));
  const afterFirstFrame = (fn: () => void) => requestAnimationFrame(() => requestAnimationFrame(() => idle(fn)));
  afterFirstFrame(() => {
    loadOpen = true;
    stats.loadStartedAt = Math.round(performance.now());
    void loadEffects();
    const tracks: MusicId[] = scene ? [musicFor(scene), ...musicAhead(scene)] : ['title'];
    for (const id of tracks) void musicBuffer(id);
  });

  // ---- Playing cues.

  /**
   * Dev builds: the last cues asked for and what became of each, with the spell casts and landings
   * that asked for them, each line led by performance.now() in seconds, so a check can compare a
   * spell's landing with its impact sound.
   */
  const recent: string[] = [];
  const trace = (line: string) => {
    if (!import.meta.env.DEV) return;
    recent.push(`${(performance.now() / 1000).toFixed(3)} ${line}`);
    if (recent.length > 200) recent.shift();
  };
  const note = (id: CueId, outcome: string) => trace(`${id} ${outcome}`);

  /** Plays a cue. Returns how long the take lasts in seconds, or null if it did not start now. */
  function play(id: CueId, delay = 0): number | null {
    stats.requested++;
    if (ctx && ctx.state !== 'running' && waking && !document.hidden && waiting.length < WAKE_QUEUE) {
      waiting.push({ id, delay, since: performance.now() });
      note(id, 'waits');
      return null;
    }
    return start(id, delay);
  }

  function start(id: CueId, delay: number): number | null {
    if (!ctx || !chain || !pool || ctx.state !== 'running') {
      stats.dropped++;
      note(id, `dropped (${ctx?.state ?? 'no context'})`);
      return null;
    }
    const def: CueDef = CUES[id];
    const takes = samples.get(id)!;
    const take = takes[bags.get(id)!.next()];
    if (!take) {
      stats.missing++;
      note(id, 'missing');
      return null;
    }
    const rate = def.pitch ? Math.pow(2, ((Math.random() * 2 - 1) * def.pitch) / 12) : 1;
    const at = ctx.currentTime + delay;
    const admitted = gate.admit(id, at, (take.buffer.duration - take.offset) / rate);
    if (admitted !== 'play') {
      stats.limited++;
      note(id, `limited (${admitted})`);
      return null;
    }
    const gain = (def.gain ?? 1) * (def.jitterDb ? dbToGain((Math.random() * 2 - 1) * def.jitterDb) : 1);
    const ok = pool.play(take.buffer, {
      bus: def.bus,
      gain,
      rate,
      when: at,
      offset: take.offset,
      priority: def.priority ?? 1,
      protect: def.protect ?? false,
    });
    if (ok) stats.played++;
    note(id, ok ? 'played' : 'no voice');
    stats.stolen = pool.stats.stolen;
    if (def.duckMusic) chain.duck('music', def.duckMusic.db, def.duckMusic.seconds, CHAIN.duck.lead + delay);
    return ok ? (take.buffer.duration - take.offset) / rate : null;
  }

  let view: AudioView | null = null;

  const audio: Audio = {
    stats,
    settings,
    onSim(events, enemies, lookup) {
      for (const cue of arrivals.update(enemies, lookup)) play(cue);
      if (events.length === 0) return;
      if (import.meta.env.DEV) for (const e of events) if (e.type === 'abilityCast') trace(`event abilityCast ${e.talentId}`);
      for (const request of cuesForEvents(events, lookup)) play(request.cue, request.delay);
      // At most one hero speaks, under the effects, by the voice director's rules.
      const now = performance.now() / 1000;
      const line = voices.pick(barksFor(events, lookup), now);
      if (line) {
        const seconds = play(line);
        if (seconds !== null) voices.spoke(now, seconds);
      }
    },
    onLand(landing, lookup) {
      if (import.meta.env.DEV && landing.kind === 'cast') trace(`land cast ${landing.talentId}`);
      for (const request of cuesForLanding(landing, lookup)) play(request.cue, request.delay);
    },
    setView(next) {
      if (view) for (const cue of viewCues(view, next)) play(cue);
      view = { ...next };
    },
    setScene(next) {
      const entering = scene?.screen !== next.screen;
      const delay = entering && next.screen === 'result' ? RESULT_MUSIC_DELAY : 0;
      const id = musicFor(next);
      const ahead = musicAhead(next);
      keepMusic([id, ...ahead, ...(playing ? [playing.id] : [])]);
      want(id, delay);
      if (loadOpen) for (const other of ahead) void musicBuffer(other);
      if (chain && (scene?.hushed ?? false) !== next.hushed) chain.hold('music', next.hushed ? HUSH_DB : 0);
      scene = { ...next };
    },
    play(cue, delay) {
      play(cue, delay);
    },
    onCommand(command, ok) {
      const cue = cueForCommand(command, ok);
      if (cue) play(cue);
    },
    newRun() {
      arrivals.reset();
      gate.clear();
      voices.reset();
    },
    toggleMute() {
      settings.muted = !settings.muted;
      saveSettings(store, settings);
      applyLevels();
      return settings.muted;
    },
    setVolume(volume) {
      settings.volume = Math.min(1, Math.max(0, volume));
      saveSettings(store, settings);
      applyLevels();
    },
    setLevels(levels) {
      for (const key of ['volume', 'music', 'effects', 'voice'] as const) {
        const value = levels[key];
        if (typeof value === 'number' && Number.isFinite(value)) settings[key] = Math.min(1, Math.max(0, value));
      }
      if (typeof levels.muted === 'boolean') settings.muted = levels.muted;
      saveSettings(store, settings);
      applyLevels();
    },
    attachUi(root) {
      const INTERACTIVE = 'button, [role="button"], [role="radio"], [role="tab"], a[href]';
      // No root.contains() check: an event heard here came from inside the root, and
      // React may already have unmounted the button its own click handler acted on.
      const control = (e: Event): Element | null => (e.target instanceof Element ? e.target.closest(INTERACTIVE) : null);
      const refused = (el: Element) => (el as HTMLButtonElement).disabled || el.getAttribute('aria-disabled') === 'true';
      const target = (e: Event): Element | null => {
        const el = control(e);
        return el && !refused(el) ? el : null;
      };
      let hovered: Element | null = null;
      root.addEventListener('pointerover', (e) => {
        const el = target(e);
        if (el !== hovered && el) play('ui.hover');
        hovered = el;
      });
      root.addEventListener('focusin', (e) => {
        const el = target(e);
        // A control that takes focus on hover (the title's rows) is focused before pointerover reaches this
        // listener: the element under the pointer has its sound from the hover.
        if (el && el.matches(':focus-visible') && el !== hovered && !el.matches(':hover')) play('ui.hover');
      });
      // Registered after React's own listener on the same root, so a game sound answering
      // this click (a purchase, a window opening) has already played and outranks it.
      // A control the HUD marks aria-disabled (an offer the player cannot afford) still
      // gets the click, and answers it with the not-allowed sound.
      root.addEventListener('click', (e) => {
        const el = control(e);
        if (el) play(refused(el) ? 'ui.error' : 'ui.click');
      });
    },
  };

  if (import.meta.env.DEV) {
    // Dev server only: lets a browser check read the counters and drive the mixer.
    (window as unknown as Record<string, unknown>).__riftwardAudio = {
      stats,
      settings,
      play: (cue: CueId) => play(cue),
      recent,
      setVolume: audio.setVolume,
      get voices() {
        return pool?.active ?? 0;
      },
    };
  }
  return audio;
}
