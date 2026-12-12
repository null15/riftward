import type { KeyValueStore } from '@/meta/storage';

/** The one localStorage key for sound settings. Read once at boot, written on change. */
export const AUDIO_KEY = 'riftward.audio';

export interface AudioSettings {
  /** Master volume, 0 to 1. */
  volume: number;
  muted: boolean;
}

export const DEFAULT_SETTINGS: AudioSettings = { volume: 0.8, muted: false };

/** Reads the settings. Missing or damaged data gives the defaults and never throws. */
export function loadSettings(store: KeyValueStore): AudioSettings {
  try {
    const text = store.getItem(AUDIO_KEY);
    if (text === null) return { ...DEFAULT_SETTINGS };
    const data = JSON.parse(text) as Partial<AudioSettings>;
    const volume = typeof data.volume === 'number' && Number.isFinite(data.volume) ? data.volume : DEFAULT_SETTINGS.volume;
    return { volume: Math.min(1, Math.max(0, volume)), muted: data.muted === true };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

/** Writes the settings. Returns false when the browser refused. */
export function saveSettings(store: KeyValueStore, settings: AudioSettings): boolean {
  try {
    store.setItem(AUDIO_KEY, JSON.stringify({ volume: settings.volume, muted: settings.muted }));
    return true;
  } catch {
    return false;
  }
}
