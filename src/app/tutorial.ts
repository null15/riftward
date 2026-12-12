import { isFinished, trainPrice, type Sim } from '@/sim';
import type { KeyValueStore } from '@/meta/storage';

/**
 * First-run tips (owner, 2026-12-12: "There should be a tutorial for first
 * time playthrough to tell them about Tavern, Items etc. It does not need to
 * be extensive, just simple.").
 *
 * A short list of tips, one at a time, each pointing at the thing it names.
 * A tip shows when the game reaches its moment and ends by itself when the
 * player does what it says, or with "Got it". "Skip tips" ends them all. The
 * place in the list is saved per browser, so the tips appear once.
 *
 * A tip marked `early` may show ahead of its place in the list when its
 * moment comes first, for example Command when a second hero waits on the
 * bench before wave 1. It then goes before the tip whose turn it is.
 */

/** What a tip points at. The HUD finds the element; null means no arrow. */
export type TipAnchor = 'tavern' | 'armoury' | 'portal' | 'start' | 'roster' | 'stash' | 'builder' | 'talent' | 'command';

export interface TipView {
  id: string;
  title: string;
  text: string;
  anchor: TipAnchor | null;
  /** 1-based place in the list, and the list's length. */
  step: number;
  total: number;
}

export interface TutorialState {
  /** Index of the first tip not yet finished. */
  next: number;
  /** The player chose "Skip tips". */
  off: boolean;
  /** Ids of `early` tips finished ahead of their place in the list. */
  early: string[];
}

interface Tip {
  id: string;
  title: string;
  text: string;
  anchor: TipAnchor | null;
  /** The moment the tip belongs to. */
  show(sim: Sim): boolean;
  /** The player has done what the tip says. */
  done(sim: Sim): boolean;
  /** May show ahead of its place in the list (see the note at the top). */
  early?: boolean;
  /**
   * Seconds the tip stays up at least, once shown, when it ends by itself without the player acting (the
   * Builder finishing her). The app holds it (`tipLinger`); "Got it" and the wave starting end it at once.
   */
  linger?: number;
}

const owned = (sim: Sim): number => sim.state.heroes.length + sim.state.bench.length;
const prep = (sim: Sim): boolean => sim.state.phase === 'prep';
const itemsHeld = (sim: Sim): number => sim.state.heroes.concat(sim.state.bench).reduce((n, h) => n + h.items.filter(Boolean).length, 0);

const TIPS: readonly Tip[] = [
  {
    id: 'hire',
    title: 'Hire a hero',
    text: 'Heroes are your towers. Open the Tavern (T) and hire one with gold.',
    anchor: 'tavern',
    show: (sim) => prep(sim) && owned(sim) === 0,
    done: (sim) => owned(sim) > 0,
  },
  {
    id: 'place',
    title: 'Place her by the road',
    text: 'Click any lit grass cell. She attacks every enemy that comes within her range, so near the road is best.',
    anchor: null,
    show: (sim) => prep(sim) && sim.state.heroes.length === 0 && sim.state.bench.length > 0,
    done: (sim) => sim.state.heroes.length > 0,
  },
  {
    id: 'finish',
    title: 'The Builder finishes her',
    text: 'A new hero cannot fight until the Builder (here) has finished her. It goes to the last hero placed. Right-click any unfinished hero to send it to her.',
    anchor: 'builder',
    show: (sim) => prep(sim) && sim.state.heroes.some((h) => !isFinished(h)),
    done: (sim) => sim.state.wave > 0 || sim.state.heroes.some(isFinished),
    // The Builder may finish her in four seconds: too soon to read three sentences.
    linger: 9,
  },
  {
    id: 'start',
    title: 'Start the wave',
    text: 'Press Space or Start wave. Enemies walk the road to your citadel, and each one that gets through costs lives.',
    anchor: 'start',
    show: (sim) => prep(sim) && sim.state.wave === 0 && sim.state.heroes.length > 0,
    done: (sim) => sim.state.wave > 0,
  },
  {
    id: 'focus',
    title: 'Focus fire',
    text: 'Click an enemy to see its armour and traits. Right-click it: your Builder (here) marks it and every hero attacks it first.',
    anchor: 'builder',
    show: (sim) => sim.state.phase === 'combat' && sim.state.wave === 1,
    done: (sim) => sim.state.wave > 1 || (sim.state.wave === 1 && prep(sim)),
  },
  {
    id: 'command',
    title: 'More heroes on the field',
    text: 'Command (the flag at the top) is how many heroes may stand on the field. You start with 1. Buy more at the Tavern: open it with T, then press C.',
    anchor: 'command',
    // Early: the moment a hero waits on the bench and the field is full, even before wave 1.
    show: (sim) => prep(sim) && ((sim.state.bench.length > 0 && sim.state.heroes.length >= sim.state.command) || sim.state.wave >= 1),
    done: (sim) => sim.state.stats.commandBought > 0,
    early: true,
  },
  {
    id: 'items',
    title: 'Buy items',
    text: 'Gold also buys items at the Armoury (I). The forge there turns three items of one rarity into one better item.',
    anchor: 'armoury',
    show: (sim) => prep(sim) && sim.state.wave >= 1,
    done: (sim) => sim.state.stash.length + itemsHeld(sim) > 0,
  },
  {
    id: 'equip',
    title: 'Give her the item',
    text: 'Bought items wait in the stash. Select a hero, then click an item in the stash beside her card.',
    anchor: 'roster',
    show: (sim) => prep(sim) && sim.state.stash.length > 0,
    done: (sim) => itemsHeld(sim) > 0,
  },
  {
    id: 'talent',
    title: 'Pick a talent',
    text: 'A star on a portrait means a talent is ready. Select the hero and click the star on her card.',
    anchor: 'talent',
    show: (sim) => prep(sim) && sim.state.wave >= 1 && sim.state.heroes.concat(sim.state.bench).some((h) => h.offers.some((o) => o !== null)),
    done: (sim) => sim.state.heroes.concat(sim.state.bench).some((h) => h.talents.some((t) => t !== null)),
  },
  {
    id: 'train',
    title: 'Train a hero',
    text: 'Gold also buys levels. Select a hero and press Train (L) on her card. Trained levels never slow the experience she earns in fights.',
    anchor: 'roster',
    show: (sim) =>
      prep(sim) &&
      sim.state.wave >= 2 &&
      sim.state.heroes.concat(sim.state.bench).some((h) => {
        const price = trainPrice(sim, h);
        return price !== null && sim.state.gold >= price;
      }),
    done: (sim) => sim.state.stats.levelsTrained > 0,
  },
  {
    id: 'portal',
    title: 'Portal contracts',
    text: 'The Portal (P) adds extra enemies to the next wave for a reward. The reward is paid only if none of them gets through.',
    anchor: 'portal',
    show: (sim) => prep(sim) && sim.state.wave >= 2,
    done: (sim) => sim.state.contracts.some((c) => c.accepted),
  },
];

export const TUTORIAL_KEY = 'riftward.tutorial';

/**
 * The list before the Builder tips (2026-12-12). A save without `early` counts its place in this list:
 * the tips before it are done, wherever they stand now.
 */
const FIRST_LIST = ['hire', 'place', 'start', 'focus', 'items', 'equip', 'talent', 'train', 'portal', 'command'];

/** A save from the first list, moved to this one: the first tip not done is next, and done tips past it are skipped. */
function fromFirstList(next: number, off: boolean): TutorialState {
  const done = FIRST_LIST.slice(0, next);
  let at = 0;
  while (at < TIPS.length && done.includes(TIPS[at]!.id)) at++;
  return { next: at, off, early: done.filter((id) => TIPS.findIndex((t) => t.id === id) > at) };
}

export function loadTutorial(store: KeyValueStore): TutorialState {
  try {
    const raw = JSON.parse(store.getItem(TUTORIAL_KEY) ?? 'null') as Partial<TutorialState> | null;
    if (raw && typeof raw.next === 'number') {
      const next = Math.max(0, Math.floor(raw.next));
      if (!Array.isArray(raw.early)) return fromFirstList(next, raw.off === true);
      return { next, off: raw.off === true, early: raw.early.filter((id): id is string => typeof id === 'string') };
    }
  } catch {
    // A damaged entry starts the tips again.
  }
  return { next: 0, off: false, early: [] };
}

export function saveTutorial(store: KeyValueStore, state: TutorialState): void {
  try {
    store.setItem(TUTORIAL_KEY, JSON.stringify(state));
  } catch {
    // Private mode or a full quota: the tips simply show again next time.
  }
}

/** Index of an `early` tip further down the list whose moment has come, or -1. */
function earlyIndex(state: TutorialState, sim: Sim): number {
  for (let i = state.next + 1; i < TIPS.length; i++) {
    const tip = TIPS[i]!;
    if (tip.early && !state.early.includes(tip.id) && !tip.done(sim) && tip.show(sim)) return i;
  }
  return -1;
}

/**
 * Moves past every tip the player has already done, in order. Returns true
 * when the place changed, so the caller saves it.
 */
export function advanceTutorial(state: TutorialState, sim: Sim): boolean {
  if (state.off) return false;
  const start = state.next;
  const earlyDone = state.early.length;
  for (let i = state.next + 1; i < TIPS.length; i++) {
    const tip = TIPS[i]!;
    if (tip.early && !state.early.includes(tip.id) && tip.done(sim)) state.early.push(tip.id);
  }
  while (state.next < TIPS.length && (state.early.includes(TIPS[state.next]!.id) || TIPS[state.next]!.done(sim))) state.next++;
  return state.next !== start || state.early.length !== earlyDone;
}

/** "Got it": ends the shown tip even if the player has not done it. */
export function dismissTip(state: TutorialState, sim: Sim): void {
  const early = earlyIndex(state, sim);
  if (early >= 0) state.early.push(TIPS[early]!.id);
  else if (state.next < TIPS.length) state.next++;
}

/** The tip to show now, or null. */
export function currentTip(state: TutorialState, sim: Sim): TipView | null {
  if (state.off || state.next >= TIPS.length) return null;
  const early = earlyIndex(state, sim);
  const index = early >= 0 ? early : state.next;
  const tip = TIPS[index]!;
  if (early < 0 && !tip.show(sim)) return null;
  return { id: tip.id, title: tip.title, text: tip.text, anchor: tip.anchor, step: index + 1, total: TIPS.length };
}

/** Seconds a tip stays up at least, once shown, when it ends by itself (see `Tip.linger`); 0 for most. */
export function tipLinger(id: string): number {
  return TIPS.find((t) => t.id === id)?.linger ?? 0;
}

export const TIP_COUNT = TIPS.length;
