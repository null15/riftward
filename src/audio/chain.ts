/**
 * The master chain, the buses and the voice pool, ported from the opengame-audio
 * skill's audio-chain helper. Typed against the few Web Audio members it uses,
 * so tests build it on a recording stand-in context in Node.
 *
 *   bus volume -> bus duck -> master -> glue compressor -> make-up -> limiter -> soft clip -> output
 *
 * The player's volume and mute live on `master`; the player's per-bus levels on
 * each bus volume; the game's ducking on each bus duck, so the two never fight.
 * Make-up gain sits before the limiter, so the limiter's threshold is the real
 * ceiling, and the soft clip rounds what the limiter's attack lets through.
 */

export interface ParamLike {
  value: number;
  setValueAtTime(value: number, time: number): unknown;
  linearRampToValueAtTime(value: number, time: number): unknown;
  setTargetAtTime(value: number, time: number, constant: number): unknown;
  cancelScheduledValues(time: number): unknown;
}
export interface NodeLike {
  connect(node: NodeLike): unknown;
  disconnect(): void;
}
export interface GainLike extends NodeLike {
  gain: ParamLike;
}
export interface CompressorLike extends NodeLike {
  threshold: ParamLike;
  knee: ParamLike;
  ratio: ParamLike;
  attack: ParamLike;
  release: ParamLike;
}
export interface ShaperLike extends NodeLike {
  curve: Float32Array | null;
  oversample: OverSampleType;
}
export interface SourceLike extends NodeLike {
  buffer: { duration: number } | null;
  playbackRate: ParamLike;
  loop: boolean;
  start(when?: number, offset?: number): void;
  stop(when?: number): void;
}
export interface ContextLike {
  readonly currentTime: number;
  readonly destination: NodeLike;
  createGain(): GainLike;
  createDynamicsCompressor(): CompressorLike;
  createWaveShaper(): ShaperLike;
  createBufferSource(): SourceLike;
}

export type Bus = 'music' | 'sfx' | 'ui' | 'voice';
export const BUSES: readonly Bus[] = ['music', 'sfx', 'ui', 'voice'];

export const CHAIN = {
  glue: { threshold: -15, knee: 14, ratio: 4, attack: 0.006, release: 0.18 },
  makeupDb: 1.94,
  limiter: { threshold: -1.2, knee: 0, ratio: 20, attack: 0.001, release: 0.06 },
  clip: { knee: 0.6, ceiling: 0.97 },
  duck: { lead: 0.12, attack: 0.06, release: 0.35 },
} as const;

export const dbToGain = (db: number): number => Math.pow(10, db / 20);

/** Unity below the knee, then a tanh shoulder up to the ceiling: quiet sound passes unchanged. */
export function softClipCurve(knee: number = CHAIN.clip.knee, ceiling: number = CHAIN.clip.ceiling, samples = 4097): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(samples);
  const span = ceiling - knee;
  for (let i = 0; i < samples; i++) {
    const x = (i / (samples - 1)) * 2 - 1;
    const a = Math.abs(x);
    curve[i] = Math.sign(x) * (a <= knee ? a : knee + span * Math.tanh((a - knee) / span));
  }
  return curve;
}

function setAll(node: CompressorLike, values: Readonly<Record<'threshold' | 'knee' | 'ratio' | 'attack' | 'release', number>>): void {
  node.threshold.value = values.threshold;
  node.knee.value = values.knee;
  node.ratio.value = values.ratio;
  node.attack.value = values.attack;
  node.release.value = values.release;
}

export interface Chain {
  ctx: ContextLike;
  master: GainLike;
  glue: CompressorLike;
  makeup: GainLike;
  limiter: CompressorLike;
  clip: ShaperLike;
  volumes: Record<Bus, GainLike>;
  ducks: Record<Bus, GainLike>;
  /** Sets the player's level of a bus, smoothly. */
  setVolume(bus: Bus, value: number): void;
  /** Sets the master level (volume times mute), smoothly. */
  setMaster(value: number): void;
  /**
   * Lowers a bus by `db` for `seconds`, after a short lead so the sound that
   * caused it is heard at full level first. A deeper duck already running wins.
   */
  duck(bus: Bus, db: number, seconds: number, lead?: number): void;
  /** Holds a bus at `db` below its volume until called again with 0. */
  hold(bus: Bus, db: number): void;
}

export function createChain(ctx: ContextLike): Chain {
  const master = ctx.createGain();
  const glue = ctx.createDynamicsCompressor();
  setAll(glue, CHAIN.glue);
  const makeup = ctx.createGain();
  makeup.gain.value = dbToGain(CHAIN.makeupDb);
  const limiter = ctx.createDynamicsCompressor();
  setAll(limiter, CHAIN.limiter);
  const clip = ctx.createWaveShaper();
  clip.curve = softClipCurve();
  clip.oversample = '4x';
  master.connect(glue);
  glue.connect(makeup);
  makeup.connect(limiter);
  limiter.connect(clip);
  clip.connect(ctx.destination);

  const volumes = {} as Record<Bus, GainLike>;
  const ducks = {} as Record<Bus, GainLike>;
  const holds = {} as Record<Bus, GainLike>;
  const duckUntil = { music: 0, sfx: 0, ui: 0, voice: 0 } as Record<Bus, number>;
  for (const bus of BUSES) {
    const volume = ctx.createGain();
    const hold = ctx.createGain();
    const duck = ctx.createGain();
    volume.connect(hold);
    hold.connect(duck);
    duck.connect(master);
    volumes[bus] = volume;
    holds[bus] = hold;
    ducks[bus] = duck;
  }

  return {
    ctx,
    master,
    glue,
    makeup,
    limiter,
    clip,
    volumes,
    ducks,
    setVolume(bus, value) {
      volumes[bus].gain.setTargetAtTime(Math.max(0, value), ctx.currentTime, 0.015);
    },
    setMaster(value) {
      master.gain.setTargetAtTime(Math.max(0, value), ctx.currentTime, 0.02);
    },
    duck(bus, db, seconds, lead: number = CHAIN.duck.lead) {
      const gain = ducks[bus].gain;
      const now = ctx.currentTime;
      const start = now + lead;
      const low = dbToGain(-Math.abs(db));
      const until = start + CHAIN.duck.attack + seconds;
      if (duckUntil[bus] > now && gain.value < low && until <= duckUntil[bus]) return;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(gain.value, now);
      gain.setValueAtTime(gain.value, start);
      gain.linearRampToValueAtTime(low, start + CHAIN.duck.attack);
      gain.setValueAtTime(low, until);
      gain.linearRampToValueAtTime(1, until + CHAIN.duck.release);
      duckUntil[bus] = until + CHAIN.duck.release;
    },
    hold(bus, db) {
      holds[bus].gain.setTargetAtTime(dbToGain(-Math.abs(db)), ctx.currentTime, 0.25);
    },
  };
}

export interface PlayOptions {
  bus: Bus;
  gain: number;
  rate: number;
  /** Audio-clock time to start at; now if earlier. */
  when: number;
  /** Seconds into the buffer to start from (skips a decoder's lead-in). */
  offset: number;
  priority: number;
  protect: boolean;
}

export interface PoolStats {
  played: number;
  stolen: number;
  refused: number;
}

interface Voice {
  source: SourceLike;
  amp: GainLike;
  bus: Bus;
  priority: number;
  protect: boolean;
  released: boolean;
  until: number;
}

export const STEAL_FADE = 0.006;

/**
 * A bounded pool of one-shot voices. When full, the quietest unprotected voice of
 * equal or lower priority fades out over 6 ms and the new one starts after it.
 * Voices are reclaimed by their scheduled end, not by `onended`, which a busy
 * main thread delivers late.
 */
export function createVoicePool(chain: Chain, max = 40) {
  const { ctx } = chain;
  const voices = new Set<Voice>();
  const stats: PoolStats = { played: 0, stolen: 0, refused: 0 };

  function release(voice: Voice, at: number): void {
    const g = voice.amp.gain;
    g.cancelScheduledValues(at);
    g.setValueAtTime(g.value, at);
    g.linearRampToValueAtTime(0, at + STEAL_FADE);
    try {
      voice.source.stop(at + STEAL_FADE);
    } catch {
      // already stopped
    }
    voice.until = at + STEAL_FADE;
    voice.released = true;
  }

  function reap(now: number): void {
    for (const voice of voices) {
      if (voice.until <= now) {
        voices.delete(voice);
        voice.amp.disconnect();
      }
    }
  }

  const heard = (voice: Voice) => voice.amp.gain.value * chain.volumes[voice.bus].gain.value;

  return {
    stats,
    get active() {
      return voices.size;
    },
    play(buffer: { duration: number }, options: PlayOptions): boolean {
      const now = ctx.currentTime;
      reap(now);
      let start = Math.max(now, options.when);
      const live = [...voices].filter((v) => !v.released);
      if (live.length >= max) {
        const candidates = live.filter((v) => !v.protect && (v.priority <= options.priority || options.protect));
        if (candidates.length === 0) {
          stats.refused++;
          return false;
        }
        const quietest = candidates.reduce((a, b) => (heard(b) < heard(a) ? b : a));
        release(quietest, now);
        stats.stolen++;
        start = Math.max(start, now + STEAL_FADE);
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = options.rate;
      const amp = ctx.createGain();
      amp.gain.value = options.gain;
      source.connect(amp);
      amp.connect(chain.volumes[options.bus]);
      const length = Math.max(0, buffer.duration - options.offset) / Math.max(options.rate, 1e-3);
      source.start(start, options.offset);
      voices.add({ source, amp, bus: options.bus, priority: options.priority, protect: options.protect, released: false, until: start + length });
      stats.played++;
      return true;
    },
    stopAll(): void {
      const now = ctx.currentTime;
      for (const voice of voices) if (!voice.released) release(voice, now);
    },
  };
}

export type VoicePool = ReturnType<typeof createVoicePool>;
