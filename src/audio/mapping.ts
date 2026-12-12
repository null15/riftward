import type { AttackFx, Command, EnemyKind, SimEvent, TalentKind, WaveKind } from '@/sim/types';
import { isCueId, type CueId, type MusicId } from './assets';

/**
 * What sound each game event makes. Pure: no Web Audio here, so the mapping is
 * tested in Node. The engine decides whether a cue may actually play (voice caps,
 * retrigger limits, the context being unlocked).
 */

/** What the mapping needs to know about the run, read from the sim without changing it. */
export interface AudioLookup {
  /** The hero definition id of a hero uid, if the hero still exists. */
  heroDefId(heroUid: number): string | undefined;
  heroFx(heroDefId: string): AttackFx | undefined;
  talentKind(talentId: string): TalentKind | undefined;
  enemy(enemyDefId: string): { kind: EnemyKind; scale: number } | undefined;
}

export interface CueRequest {
  cue: CueId;
  /** Seconds after now. */
  delay: number;
}

/**
 * A blow, spell or kill landing on screen, as the battlefield reports it (render's `Landing`). Hits,
 * spell impacts and deaths sound then, not at their sim event: the sim applies a hit at once, but the
 * player sees it land when the projectile or spell arrives.
 */
export type AudioLanding =
  | { kind: 'strike'; heroDefId: string; fx: AttackFx; crit: boolean }
  | { kind: 'cast'; heroDefId: string; talentId: string; big: boolean }
  | { kind: 'kill'; enemyDefId: string; gold: number };

/** Seconds from a kill's burst to its coins. */
const GOLD_DELAY = 0.05;
/** Seconds from a wave's end to the coins of its reward. */
const REWARD_DELAY = 0.35;
/** Regular enemies drawn at least this large (EnemyDef.visual.scale) die with the large sound. */
export const LARGE_SCALE = 1.2;

const HIT: Record<AttackFx, CueId> = {
  slash: 'hit.slash',
  smash: 'hit.smash',
  shot: 'hit.shot',
  orb: 'hit.orb',
  beam: 'hit.beam',
  lightning: 'hit.lightning',
};

/** A hero's own hit sound when the asset map has one (`hit.kaede`), else her attack look's. */
export function hitCue(heroDefId: string, fx: AttackFx): CueId {
  const own = `hit.${heroDefId}`;
  return isCueId(own) ? own : HIT[fx];
}

/** A boss's death; else the enemy's own (`death.rift-slime`) when the asset map has one; else one by size. */
export function deathCue(enemyDefId: string, enemy: { kind: EnemyKind; scale: number } | undefined): CueId {
  if (!enemy) return 'death.small';
  if (enemy.kind === 'boss') return 'death.boss';
  const own = `death.${enemyDefId}`;
  if (isCueId(own)) return own;
  if (enemy.kind === 'elite' || enemy.scale >= LARGE_SCALE) return 'death.large';
  return 'death.small';
}

/** A spell's own cue when the asset map has one (`spell.cast.kaede.wind-slash`), else its hero's. */
export function spellCue(part: 'cast' | 'impact', talentId: string, heroId: string | undefined): CueId | null {
  const own = `spell.${part}.${talentId}`;
  if (isCueId(own)) return own;
  const hero = `spell.${part}.${heroId ?? talentId.split('.')[0]}`;
  return isCueId(hero) ? hero : null;
}

/**
 * The cues for one batch of sim events, each cue at most once per batch: a batch
 * is one frame (or one fast-forward), shorter than any cue's retrigger interval.
 */
export function cuesForEvents(events: readonly SimEvent[], lookup: AudioLookup): CueRequest[] {
  const out: CueRequest[] = [];
  const seen = new Set<CueId>();
  const add = (cue: CueId | null, delay = 0) => {
    if (cue === null || seen.has(cue)) return;
    seen.add(cue);
    out.push({ cue, delay });
  };
  // The run's end speaks for itself: no wave-cleared jingle or reward coins under the stinger.
  const ended = events.some((e) => e.type === 'runWon' || e.type === 'runLost');

  for (const e of events) {
    switch (e.type) {
      case 'waveStart':
        add(e.kind === 'boss' || e.kind === 'final' ? 'battle.bossWave' : 'battle.waveStart');
        break;
      // A hit and a kill sound when they land on screen (cuesForLanding), not here.
      case 'damage':
      case 'kill':
        break;
      case 'leak':
        add('battle.leak');
        break;
      case 'levelUp':
        add('eco.levelUp');
        break;
      case 'waveEnd':
        if (ended) break;
        add('battle.waveCleared');
        if (e.gold > 0) add('eco.goldPile', REWARD_DELAY);
        break;
      case 'runWon':
        add('run.victory');
        break;
      case 'runLost':
        add('run.defeat');
        break;
      case 'heroBought':
      // Command buys room for one more hero on the field: the same purchase as a hero.
      case 'commandBought':
        add('eco.buyHero');
        break;
      // Train: the coins of a purchase. Its levelUp event, which comes first, brings the chime.
      case 'heroTrained':
        add('eco.buyItem');
        break;
      case 'heroPlaced':
        add('battle.place');
        break;
      // The Builder finished a hero: she joins the fight.
      case 'heroFinished':
        add('battle.ready');
        break;
      // A hero stepping through the Portal on an expedition.
      case 'expeditionSent':
        add('portal.depart');
        break;
      case 'heroBenched':
      // A hero called back from an expedition returns to her cell's bench like a benched one.
      case 'expeditionRecalled':
        add('battle.bench');
        break;
      case 'heroSold':
      case 'itemSold':
        add('eco.sell');
        break;
      case 'shopRolled':
        // The free roll at the start of every prep phase is silent; a paid reroll is not.
        if (e.reroll) add('eco.reroll');
        break;
      case 'itemGained':
        // A merge's result arrives as itemGained too; itemsMerged has its own sound.
        if (e.source === 'shop') add('eco.buyItem');
        else if (e.source !== 'merge') add('eco.loot');
        break;
      case 'itemsMerged':
        add('eco.merge');
        break;
      case 'talentPicked':
        add('eco.talent');
        break;
      case 'abilityCast':
        // The charge starts now; the impact sounds when the spell lands (cuesForLanding).
        add(spellCue('cast', e.talentId, lookup.heroDefId(e.heroUid)));
        break;
      case 'contractResult':
      // A hero back from an expedition: her loot is a reward like a contract's.
      case 'expeditionReturned':
        if (!ended) add(e.success ? 'eco.contractWin' : 'eco.contractFail', REWARD_DELAY);
        if (e.type === 'expeditionReturned') add('portal.return');
        break;
      // A drop already sounds as itemGained (source 'drop'); a rare one or better adds a sparkle.
      case 'itemDropped':
        if (e.rarity === 'rare' || e.rarity === 'epic' || e.rarity === 'legendary') add('eco.dropRare');
        break;
      // A talent ready to pick: a soft glint as its marker appears.
      case 'talentOffered':
        add('eco.talentReady');
        break;
      // A Portal unlock comes with the wave start: it rings after the horn.
      case 'portalUnlocked':
        add('eco.unlock', REWARD_DELAY);
        break;
      default: {
        // A new sim event fails typecheck here until someone decides what it sounds like.
        const unheard: never = e;
        void unheard;
        break;
      }
    }
  }
  return out;
}

/**
 * The cues for a blow, spell or kill that has just landed on screen. Only a basic attack's own blow
 * reports a strike (chains, cleaves, procs and burns land with it, quietly), so a pack of enemies
 * does not turn every swing into a wall of hits. The engine's per-cue limits thin out a crowd of landings.
 */
export function cuesForLanding(landing: AudioLanding, lookup: AudioLookup): CueRequest[] {
  switch (landing.kind) {
    case 'strike': {
      const out: CueRequest[] = [{ cue: hitCue(landing.heroDefId, landing.fx), delay: 0 }];
      if (landing.crit) out.push({ cue: 'hit.crit', delay: 0 });
      return out;
    }
    case 'cast': {
      const out: CueRequest[] = [];
      const impact = spellCue('impact', landing.talentId, landing.heroDefId);
      if (impact) out.push({ cue: impact, delay: 0 });
      if (lookup.talentKind(landing.talentId) === 'ultimate') out.push({ cue: 'spell.ultimate', delay: 0 });
      return out;
    }
    case 'kill': {
      const out: CueRequest[] = [{ cue: deathCue(landing.enemyDefId, lookup.enemy(landing.enemyDefId)), delay: 0 }];
      if (landing.gold > 0) out.push({ cue: 'eco.gold', delay: GOLD_DELAY });
      return out;
    }
  }
}

/**
 * The sound of a player's command, beyond the events it causes: a refusal, or the
 * Builder's focus order (which changes state but reports no event).
 */
export function cueForCommand(command: Command, ok: boolean): CueId | null {
  if (!ok) return 'ui.error';
  if (command.type === 'setFocus' && command.enemyId !== null) return 'battle.focus';
  // Sending the Builder to finish a hero or to walk somewhere is an order too.
  if (command.type === 'builderFinish' || command.type === 'builderMove') return 'battle.focus';
  // Signing a contract seals it; unsigning is the click alone.
  if (command.type === 'setContract' && command.accepted) return 'portal.sign';
  return null;
}

/**
 * Notices elites and bosses as they walk onto the road. The sim has no spawn event,
 * so this reads the enemy list: new enemies are appended with rising ids.
 */
export class ArrivalWatch {
  private lastId = -1;

  reset(): void {
    this.lastId = -1;
  }

  update(enemies: readonly { id: number; defId: string }[], lookup: AudioLookup): CueId[] {
    const cues: CueId[] = [];
    let newest = this.lastId;
    for (let i = enemies.length - 1; i >= 0; i--) {
      const enemy = enemies[i]!;
      if (enemy.id <= this.lastId) break;
      newest = Math.max(newest, enemy.id);
      const kind = lookup.enemy(enemy.defId)?.kind;
      if (kind === 'boss' && !cues.includes('battle.bossArrive')) cues.push('battle.bossArrive');
      if (kind === 'elite' && !cues.includes('battle.eliteArrive')) cues.push('battle.eliteArrive');
    }
    this.lastId = newest;
    return cues;
  }
}

/** Where the player is, as far as the music cares. */
export interface AudioScene {
  screen: 'title' | 'run' | 'result';
  phase: 'prep' | 'combat' | 'ended';
  /** The running wave's kind in combat; the next wave's kind in prep. */
  waveKind: WaveKind | null;
  /** The in-run menu is open or the game is paused: the music steps back. */
  hushed: boolean;
}

export function musicFor(scene: AudioScene): MusicId {
  if (scene.screen !== 'run') return 'title';
  if (scene.phase === 'combat') return scene.waveKind === 'boss' || scene.waveKind === 'final' ? 'boss' : 'combat';
  return 'prep';
}

/** The tracks worth decoding ahead of time from this scene. */
export function musicAhead(scene: AudioScene): MusicId[] {
  if (scene.screen === 'title') return ['prep'];
  if (scene.screen === 'result') return [];
  if (scene.phase === 'prep') return scene.waveKind === 'boss' || scene.waveKind === 'final' ? ['boss'] : ['combat'];
  return ['prep'];
}

/** The windows and screens the player can see, for open and close sounds. */
export interface AudioView {
  building: string | null;
  /** What is selected, as a key (a hero, a group, the Builder, an enemy), or null for nothing. */
  selection: string | null;
  /** Focus fire armed: the next click on an enemy gives the order. */
  targeting: boolean;
  menu: boolean;
  talent: boolean;
  summary: boolean;
  result: boolean;
}

/** Each building's own window sound (ask A47); any other window opens with `ui.open`. */
const BUILDING_OPEN: Record<string, CueId> = { tavern: 'ui.openTavern', armoury: 'ui.openArmoury', portal: 'ui.openPortal' };

export function viewCues(prev: AudioView, next: AudioView): CueId[] {
  const cues = new Set<CueId>();
  if (next.building !== prev.building) cues.add(next.building === null ? 'ui.close' : (BUILDING_OPEN[next.building] ?? 'ui.open'));
  if (next.selection !== prev.selection) cues.add(next.selection === null ? 'ui.close' : 'ui.select');
  // Disarming is silent: either the order's own sound follows, or the player stepped back.
  if (next.targeting && !prev.targeting) cues.add('ui.select');
  for (const key of ['menu', 'talent', 'summary', 'result'] as const) {
    if (next[key] !== prev[key]) cues.add(next[key] ? 'ui.open' : 'ui.close');
  }
  // One sound per change of view: opening wins over the close of what it replaced.
  const opens = ['ui.open', ...Object.values(BUILDING_OPEN)] as CueId[];
  if (opens.some((cue) => cues.has(cue)) || cues.has('ui.select')) cues.delete('ui.close');
  if (cues.has('ui.select')) for (const cue of opens) cues.delete(cue);
  return [...cues];
}
