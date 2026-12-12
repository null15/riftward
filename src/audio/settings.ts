import type { KeyValueStore } from '@/meta/storage';

/** The one localStorage key for sound settings. Read once at boot, written on change. */
export const AUDIO_KEY = 'riftward.audio';

export interface AudioSettings {
  /** Master volume, 0 to 1. */
  volume: number;
  muted: boolean;
  /** The player's level of each part of the mix, 0 to 1, on top of the mix's own bus levels (Settings, ask A31). */
  music: number;
  /** Combat and interface sounds. */
  effects: number;
  voice: number;
}

export const DEFAULT_SETTINGS: AudioSettings = { volume: 0.8, muted: false, music: 1, effects: 1, voice: 1 };

const level = (value: unknown, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : fallback;

/** Reads the settings. Missing or damaged data gives the defaults and never throws. */
export function loadSettings(store: KeyValueStore): AudioSettings {
  try {
    const text = store.getItem(AUDIO_KEY);
    if (text === null) return { ...DEFAULT_SETTINGS };
    const data = JSON.parse(text) as Partial<Record<keyof AudioSettings, unknown>>;
    return {
      volume: level(data.volume, DEFAULT_SETTINGS.volume),
      muted: data.muted === true,
      music: level(data.music, DEFAULT_SETTINGS.music),
      effects: level(data.effects, DEFAULT_SETTINGS.effects),
      voice: level(data.voice, DEFAULT_SETTINGS.voice),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

/** Writes the settings. Returns false when the browser refused. */
export function saveSettings(store: KeyValueStore, settings: AudioSettings): boolean {
  try {
    const { volume, muted, music, effects, voice } = settings;
    store.setItem(AUDIO_KEY, JSON.stringify({ volume, muted, music, effects, voice }));
    return true;
  } catch {
    return false;
  }
}
