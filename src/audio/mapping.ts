import type { AttackFx, EnemyKind, SimEvent, TalentKind, WaveKind } from '@/sim/types';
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

/** Seconds from a spell's cast sound to its impact sound. */
export const IMPACT_DELAY = 0.12;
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

export function deathCue(enemy: { kind: EnemyKind; scale: number } | undefined): CueId {
  if (!enemy) return 'death.small';
  if (enemy.kind === 'boss') return 'death.boss';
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
      case 'damage': {
        // Only a basic attack's own hit sounds. Chains, cleaves, procs and burns stay quiet,
        // or a pack of enemies would turn every swing into a wall of hits.
        if (e.source !== 'attack' || e.splash) break;
        const defId = lookup.heroDefId(e.heroUid);
        const fx = defId === undefined ? undefined : lookup.heroFx(defId);
        if (fx) add(HIT[fx]);
        if (e.crit) add('hit.crit');
        break;
      }
      case 'kill':
        add(deathCue(lookup.enemy(e.enemyDefId)));
        if (e.gold > 0) add('eco.gold', 0.05);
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
        add('eco.buyHero');
        break;
      case 'heroPlaced':
        add('battle.place');
        break;
      case 'heroBenched':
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
      case 'abilityCast': {
        const heroId = lookup.heroDefId(e.heroUid);
        add(spellCue('cast', e.talentId, heroId));
        add(spellCue('impact', e.talentId, heroId), IMPACT_DELAY);
        if (lookup.talentKind(e.talentId) === 'ultimate') add('spell.ultimate', IMPACT_DELAY);
        break;
      }
      case 'contractResult':
        if (!ended) add(e.success ? 'eco.contractWin' : 'eco.contractFail', REWARD_DELAY);
        break;
      default:
        break;
    }
  }
  return out;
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
  heroUid: number | null;
  menu: boolean;
  talent: boolean;
  summary: boolean;
  result: boolean;
}

export function viewCues(prev: AudioView, next: AudioView): CueId[] {
  const cues = new Set<CueId>();
  if (next.building !== prev.building) cues.add(next.building === null ? 'ui.close' : 'ui.open');
  if (next.heroUid !== prev.heroUid) cues.add(next.heroUid === null ? 'ui.close' : 'ui.select');
  for (const key of ['menu', 'talent', 'summary', 'result'] as const) {
    if (next[key] !== prev[key]) cues.add(next[key] ? 'ui.open' : 'ui.close');
  }
  // One sound per change of view: opening wins over the close of what it replaced.
  if (cues.has('ui.open') || cues.has('ui.select')) cues.delete('ui.close');
  if (cues.has('ui.select')) cues.delete('ui.open');
  return [...cues];
}
