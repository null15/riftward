import type { LoadoutDef } from '@/data/loadout';
import type { ProgressionDef } from '@/data/progression';
import { migrate, newAccount, type Account } from './account';

/** The part of `localStorage` the save needs. Tests pass a plain object. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const SAVE_KEY = 'riftward.account';

/** Reads the account. A missing, unreadable or damaged save gives a new account and never throws. */
export function loadAccount(store: KeyValueStore, progression: ProgressionDef, loadout: LoadoutDef): Account {
  try {
    const text = store.getItem(SAVE_KEY);
    if (text === null) return newAccount(progression);
    return migrate(JSON.parse(text), progression, loadout);
  } catch {
    return newAccount(progression);
  }
}

/** Writes the account. Returns false when the browser refused (private mode, full quota). */
export function saveAccount(store: KeyValueStore, account: Account): boolean {
  try {
    store.setItem(SAVE_KEY, JSON.stringify(account));
    return true;
  } catch {
    return false;
  }
}

/** A store that lives only as long as the page. */
export function memoryStore(): KeyValueStore {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
  };
}

/** `localStorage` when the browser allows it, otherwise a store that lasts until the page closes. */
export function browserStore(): KeyValueStore {
  try {
    const store = globalThis.localStorage;
    const probe = 'riftward.probe';
    store.setItem(probe, '1');
    store.removeItem(probe);
    return store;
  } catch {
    return memoryStore();
  }
}
