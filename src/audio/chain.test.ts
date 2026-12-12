import { describe, expect, it } from 'vitest';
import { memoryStore } from '@/meta/storage';
import { BUSES, CHAIN, STEAL_FADE, createChain, createVoicePool, softClipCurve, type ContextLike, type NodeLike, type ParamLike } from './chain';
import { AUDIO_KEY, DEFAULT_SETTINGS, loadSettings, saveSettings } from './settings';

/** A stand-in AudioContext that records the graph and the automation, after the skill's helper. */
class FakeParam implements ParamLike {
  events: { type: 'set' | 'ramp'; v: number; t: number }[] = [];
  constructor(public value: number) {}
  setValueAtTime(v: number, t: number) {
    this.events.push({ type: 'set', v, t });
    return this;
  }
  linearRampToValueAtTime(v: number, t: number) {
    this.events.push({ type: 'ramp', v, t });
    return this;
  }
  setTargetAtTime(v: number) {
    this.value = v;
    return this;
  }
  cancelScheduledValues(t: number) {
    this.events = this.events.filter((e) => e.t < t);
    return this;
  }
  at(t: number): number {
    let value = this.value;
    let time = -Infinity;
    for (const e of [...this.events].sort((a, b) => a.t - b.t)) {
      if (e.t > t) return e.type === 'ramp' ? value + (e.v - value) * ((t - time) / (e.t - time)) : value;
      value = e.v;
      time = e.t;
    }
    return value;
  }
}
class FakeNode implements NodeLike {
  outputs = new Set<FakeNode>();
  constructor(public kind: string) {}
  connect(node: NodeLike) {
    this.outputs.add(node as FakeNode);
    return node;
  }
  disconnect() {
    this.outputs.clear();
  }
}
const param = () => new FakeParam(0);
function fakeContext() {
  const ctx = {
    currentTime: 0,
    destination: new FakeNode('destination'),
    createGain: () => Object.assign(new FakeNode('gain'), { gain: new FakeParam(1) }),
    createDynamicsCompressor: () =>
      Object.assign(new FakeNode('compressor'), { threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }),
    createWaveShaper: () => Object.assign(new FakeNode('shaper'), { curve: null as Float32Array | null, oversample: 'none' as OverSampleType }),
    createBufferSource: () =>
      Object.assign(new FakeNode('source'), {
        buffer: null as { duration: number } | null,
        loop: false,
        playbackRate: new FakeParam(1),
        startedAt: null as number | null,
        stoppedAt: null as number | null,
        start(this: { startedAt: number | null }, t?: number) {
          this.startedAt = t ?? 0;
        },
        stop(this: { stoppedAt: number | null }, t?: number) {
          this.stoppedAt = t ?? 0;
        },
      }),
  };
  return ctx satisfies ContextLike;
}

function routes(node: FakeNode, to: FakeNode, path: FakeNode[] = []): FakeNode[][] {
  if (node === to) return [[...path, node]];
  if (path.includes(node)) return [];
  return [...node.outputs].flatMap((next) => routes(next, to, [...path, node]));
}

describe('master chain', () => {
  it('sends every bus through the limiter and then the soft clip, with make-up before the limiter', () => {
    const ctx = fakeContext();
    const chain = createChain(ctx);
    for (const bus of BUSES) {
      const all = routes(chain.volumes[bus] as unknown as FakeNode, ctx.destination);
      expect(all.length, bus).toBeGreaterThan(0);
      for (const route of all) {
        const limiter = route.indexOf(chain.limiter as unknown as FakeNode);
        const clip = route.indexOf(chain.clip as unknown as FakeNode);
        expect(limiter, bus).toBeGreaterThan(-1);
        expect(clip, bus).toBeGreaterThan(limiter);
        expect(route.indexOf(chain.makeup as unknown as FakeNode), bus).toBeLessThan(limiter);
      }
    }
    expect(chain.limiter.threshold.value).toBe(CHAIN.limiter.threshold);
  });

  it('soft clip passes quiet sound unchanged and never reaches full scale', () => {
    const curve = softClipCurve();
    let previous = -Infinity;
    for (const y of curve) {
      expect(y).toBeGreaterThanOrEqual(previous - 1e-7);
      previous = y;
    }
    expect(Math.max(...curve.map(Math.abs))).toBeLessThan(0.98);
    const quiet = Math.pow(10, -8 / 20);
    const index = Math.round(((quiet + 1) / 2) * (curve.length - 1));
    const x = (index / (curve.length - 1)) * 2 - 1;
    expect(Math.abs(20 * Math.log10(curve[index]! / x))).toBeLessThan(0.1);
  });

  it('ducks only after a lead, so the stinger that ducks is heard first', () => {
    const ctx = fakeContext();
    const chain = createChain(ctx);
    ctx.currentTime = 10;
    chain.duck('music', 9, 0.5);
    const gain = chain.ducks.music.gain as FakeParam;
    expect(gain.at(10 + CHAIN.duck.lead * 0.8)).toBeCloseTo(1, 6);
    expect(gain.at(10 + CHAIN.duck.lead + 0.2)).toBeLessThan(0.5);
    expect(gain.at(20)).toBeCloseTo(1, 6);
  });
});

describe('voice pool', () => {
  it('steals the quietest unprotected voice with a 6 ms fade', () => {
    const ctx = fakeContext();
    const chain = createChain(ctx);
    const pool = createVoicePool(chain, 6);
    const amps: FakeParam[] = [];
    const createGain = ctx.createGain;
    ctx.createGain = () => {
      const node = createGain();
      amps.push(node.gain);
      return node;
    };
    ctx.currentTime = 1;
    const base = { bus: 'sfx' as const, rate: 1, when: 0, offset: 0, priority: 1, protect: false };
    const gains = [0.9, 0.2, 0.7, 0.05, 0.8, 0.6];
    gains.forEach((gain, i) => pool.play({ duration: 2 }, { ...base, gain, protect: i === 3 }));
    for (const amp of amps) amp.value = gains[amps.indexOf(amp)]!;
    expect(pool.play({ duration: 2 }, { ...base, gain: 1 })).toBe(true);
    expect(pool.stats.stolen).toBe(1);
    expect(pool.active).toBe(7);
    // The 0.05 voice is protected, so the 0.2 one goes, to silence over 6 ms.
    expect(STEAL_FADE).toBeCloseTo(0.006, 6);
    const faded = amps.map((amp) => amp.at(1 + STEAL_FADE));
    expect(faded[1]).toBeCloseTo(0, 6);
    expect(amps[1]!.at(1 + STEAL_FADE / 2)).toBeCloseTo(0.1, 6);
    for (const i of [0, 2, 3, 4, 5]) expect(faded[i], `voice ${i}`).toBeCloseTo(gains[i]!, 6);
  });

  it('refuses a new sound when every voice is protected', () => {
    const ctx = fakeContext();
    const pool = createVoicePool(createChain(ctx), 2);
    const base = { bus: 'ui' as const, rate: 1, when: 0, offset: 0, priority: 3, gain: 1 };
    pool.play({ duration: 2 }, { ...base, protect: true });
    pool.play({ duration: 2 }, { ...base, protect: true });
    expect(pool.play({ duration: 2 }, { ...base, protect: false, priority: 0 })).toBe(false);
    expect(pool.stats.refused).toBe(1);
  });

  it('reclaims voices by their scheduled end', () => {
    const ctx = fakeContext();
    const pool = createVoicePool(createChain(ctx), 4);
    const base = { bus: 'sfx' as const, rate: 2, when: 0, offset: 0.5, priority: 1, protect: false, gain: 1 };
    pool.play({ duration: 1.5 }, base);
    ctx.currentTime = 0.49;
    pool.play({ duration: 1.5 }, base);
    expect(pool.active).toBe(2);
    ctx.currentTime = 0.51;
    pool.play({ duration: 1.5 }, base);
    expect(pool.active).toBe(2);
  });
});

describe('settings', () => {
  it('reads defaults, clamps, survives damage and round-trips under one key', () => {
    const store = memoryStore();
    expect(loadSettings(store)).toEqual(DEFAULT_SETTINGS);
    store.setItem(AUDIO_KEY, '{nope');
    expect(loadSettings(store)).toEqual(DEFAULT_SETTINGS);
    store.setItem(AUDIO_KEY, JSON.stringify({ volume: 7, muted: 'yes', music: -1, voice: 'loud' }));
    expect(loadSettings(store)).toEqual({ volume: 1, muted: false, music: 0, effects: 1, voice: 1 });
    // A save from before the part levels keeps its volume and gets full parts.
    store.setItem(AUDIO_KEY, JSON.stringify({ volume: 0.4, muted: true }));
    expect(loadSettings(store)).toEqual({ volume: 0.4, muted: true, music: 1, effects: 1, voice: 1 });
    const mine = { volume: 0.25, muted: true, music: 0.5, effects: 0.75, voice: 0 };
    expect(saveSettings(store, mine)).toBe(true);
    expect(JSON.parse(store.getItem(AUDIO_KEY)!)).toEqual(mine);
    expect(loadSettings(store)).toEqual(mine);
    expect(AUDIO_KEY).toBe('riftward.audio');
  });
});
