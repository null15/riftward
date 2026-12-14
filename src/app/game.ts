import { createFpsMeter } from './fps';
import { createAudio, type AudioLookup, type AudioScene } from '@/audio';
import { CONTENT } from '@/data';
import { BUILDINGS, isBuildingId } from '@/data/buildings';
import { PROGRESSION } from '@/data/progression';
import { RUNES } from '@/data/runes';
import { applyRunResult, highestTier, prestige, runeOwner, type Account } from '@/meta/account';
import { equip, runePerks, unequip } from '@/meta/runes';
import { browserStore, loadAccount, saveAccount } from '@/meta/storage';
import { advanceTutorial, currentTip, dismissTip, loadTutorial, saveTutorial, tipLinger, type TipView } from './tutorial';
import { createBattlefield, type Battlefield } from '@/render/battlefield';
import { DT, createSim, dispatch, drainEvents, findHero, movePrice, step, type Command, type GameSpeed, type Sim, type SimEvent } from '@/sim';
import { GAME_NAME } from '@/ui/brand';
import { mountHud } from '@/ui/mount';
import { createHudStore, type HudActions, type SettingsView, type SummaryView } from '@/ui/store';
import { clampUiScale, UI_SCALE_DEFAULT } from '@/ui/hud/scale';
import { rewardText } from './describe';
import { reportPlayable, startPlatform } from './opengame';
import { buildSnapshot, newViewState, type ViewState } from './snapshot';

/** Longest frame time fed into the simulation, so a stall never causes a burst of steps. */
const MAX_FRAME_SECONDS = 0.1;
/** Upper bound on sim steps per rendered frame (3x speed at 30 fps needs 3). */
const MAX_STEPS_PER_FRAME = 12;
/** How often the HUD snapshot refreshes when no event forced an update. */
const HUD_REFRESH_SECONDS = 0.25;
/** How long a notice stays on screen. */
const NOTICE_SECONDS = 3.5;
/** Events too frequent to refresh the HUD one by one. The timed refresh covers them. */
const QUIET_EVENTS = new Set<SimEvent['type']>(['damage', 'kill', 'abilityCast']);

interface Run {
  sim: Sim;
  battlefield: Battlefield;
  view: ViewState;
  /** Names of the contracts signed for the running wave, by contract id. */
  signed: Map<number, string>;
  /** The account reward was applied. */
  finished: boolean;
  /** The runes the run was made with; their perks are fixed when the sim is created. */
  runes: readonly string[];
  /** Ids of the elites and bosses seen this wave, for the damage meter's elite and boss column (ask A46). */
  named: Set<number>;
}

const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** The seed is the only randomness that comes from outside the simulation. `?seed=N` in the URL repeats a run. */
function pickSeed(): number {
  const fixed = Number(new URLSearchParams(window.location.search).get('seed'));
  if (Number.isFinite(fixed) && fixed > 0) return fixed >>> 0;
  return (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
}

/**
 * Owns one browser session: the account, the current run (sim + battlefield),
 * the view state, the fixed-step loop and the mapping from input to commands.
 */
export function startGame(root: HTMLElement): void {
  root.style.position = 'relative';
  const canvasHost = document.createElement('div');
  const hudHost = document.createElement('div');
  canvasHost.style.cssText = 'position:absolute;inset:0';
  hudHost.style.cssText = 'position:absolute;inset:0;pointer-events:none';
  root.append(canvasHost, hudHost);
  const fps = createFpsMeter(root);

  /**
   * The front screens' two big presses (ask A41): Play on the title and Begin in the camp each get a sound and a
   * wipe over the whole window. Plain DOM, removed when its animation ends (rule 6); none with reduced motion.
   */
  function flourish(kind: 'play' | 'begin'): void {
    audio.play(kind === 'play' ? 'ui.play' : 'ui.begin');
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = document.createElement('div');
    el.className = `rw-wipe ${kind}`;
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<i></i><i></i>';
    root.appendChild(el);
    const done = () => el.remove();
    el.addEventListener('animationend', (e) => {
      if (e.target === el) done();
    });
    window.setTimeout(done, 1600);
  }

  const saves = browserStore();
  // The damage meter's fold and tab outlive a run and a reload.
  const meterPrefs: { open: boolean; tab: 'wave' | 'run' } = { open: true, tab: 'wave' };
  try {
    const kept = JSON.parse(localStorage.getItem('riftward.meter') ?? 'null') as Partial<typeof meterPrefs> | null;
    if (kept && typeof kept.open === 'boolean') meterPrefs.open = kept.open;
    if (kept && (kept.tab === 'wave' || kept.tab === 'run')) meterPrefs.tab = kept.tab;
  } catch {
    // no storage or a bad value: the defaults
  }
  const saveMeterPrefs = (): void => {
    try {
      localStorage.setItem('riftward.meter', JSON.stringify(meterPrefs));
    } catch {
      // storage blocked: the choice lasts for this visit
    }
  };
  let uiScale = UI_SCALE_DEFAULT;
  try {
    const raw = localStorage.getItem('riftward.uiScale');
    if (raw !== null) uiScale = clampUiScale(Number(raw));
  } catch {
    // no storage or a bad value: keep the default
  }
  const saveUiScale = (): void => {
    try {
      localStorage.setItem('riftward.uiScale', String(uiScale));
    } catch {
      // storage blocked: the choice lasts for this visit
    }
  };
  let account: Account = loadAccount(saves, PROGRESSION, RUNES);
  let noticeUntil = 0;
  // Sound loads after the first frame and starts on the first key or pointer press.
  const audio = createAudio(saves);
  /** How the audio reads the running sim, without changing it. */
  const lookup: AudioLookup = {
    heroDefId: (heroUid) => findHero(run.sim, heroUid)?.defId,
    heroFx: (defId) => run.sim.heroDefs.get(defId)?.visual.fx,
    talentKind: (talentId) => run.sim.talentDefs.get(talentId)?.kind,
    enemy: (defId) => {
      const def = run.sim.enemyDefs.get(defId);
      return def && { kind: def.kind, scale: def.visual.scale };
    },
  };

  /** The Settings screen's values, read from their own stores. */
  function prefs(): SettingsView {
    const { volume, muted, music, effects, voice } = audio.settings;
    return { volume, muted, music, effects, voice, fps: fps.shown, uiScale };
  }

  function notify(text: string): void {
    run.view.notice = text;
    noticeUntil = performance.now() + NOTICE_SECONDS * 1000;
  }

  /**
   * Swaps the run for a fresh one. The one render also warms the shaders when the title hides the world, because
   * the loop does not draw under the title and Play would otherwise pay for them on its first frame.
   */
  function replaceRun(tier: number, titleOpen: boolean, panel: ViewState['panel'] = 'title') {
    run.battlefield.dispose();
    run = createRun(tier, titleOpen);
    run.view.panel = panel;
    audio.newRun();
    accumulator = 0;
    refresh();
    run.battlefield.render(1, 0);
  }

  function createRun(tier: number, titleOpen: boolean): Run {
    const sim = createSim(CONTENT, pickSeed(), { tier, heroPool: account.unlockedHeroes, perks: runePerks(RUNES, account.runes) });
    const battlefield = createBattlefield(canvasHost, sim, BUILDINGS, {
      onSelect: (heroUid) => {
        // A click on empty ground while focus fire is armed only disarms it.
        if (heroUid === null && run.view.targeting) return actions.aimFocus(false);
        actions.select(heroUid);
      },
      onBuilderClick: () => actions.selectBuilder(),
      // A drag box over the Builder selects it (ask A08); it is the only unit that takes orders, so it wins.
      onBoxSelect: (heroUids, builder) => (builder ? actions.selectBuilder() : selectGroup(heroUids)),
      onEnemySelect: (enemyId) => {
        // With focus fire armed the click gives the order; otherwise it shows the enemy's card.
        if (!run.view.targeting) return actions.inspect(enemyId);
        run.view.targeting = false;
        actions.send({ type: 'setFocus', enemyId });
      },
      onTileClick: (col, row) => {
        const uid = run.view.placingUid;
        if (uid === null) return;
        actions.send({ type: 'placeHero', heroUid: uid, col, row });
      },
      onBuildingClick: (id) => {
        if (!isBuildingId(id)) return;
        actions.openBuilding(run.view.building === id ? null : id);
      },
      onEnemyClick: (enemyId) => {
        // Focus fire belongs to the Builder and is for every hero (owner, 2026-12-12): a right-click on an
        // enemy gives it from anywhere, whatever is selected.
        run.view.targeting = false;
        actions.send({ type: 'setFocus', enemyId });
      },
      // Hits, spell impacts and deaths sound when the battlefield shows them land, not at their sim event.
      onLand: (landing) => audio.onLand(landing, lookup),
      // Right-click is the Builder's channel (owner, 2026-12-12): on an unfinished hero it sends the Builder
      // to finish her, whatever is selected; on open ground it walks the Builder there, whatever is selected,
      // since it is the only unit that walks (ask A09: the order was "clunky" when it needed the Builder
      // selected first). A move the sim takes shows the green marker where the click landed.
      onHeroRightClick: (heroUid) => {
        const hero = run.sim.state.heroes.find((h) => h.uid === heroUid);
        if (hero && hero.progress < 1) actions.send({ type: 'builderFinish', heroUid });
      },
      onGroundRightClick: (col, row, x, y) => {
        if (run.view.placingUid !== null || run.view.result) return false;
        return actions.send({ type: 'builderMove', col, row, x, y });
      },
    });
    battlefield.setUiScale(uiScale);
    return { sim, battlefield, view: { ...newViewState(), titleOpen, meter: { ...meterPrefs } }, signed: new Map(), finished: false, runes: account.runes, named: new Set() };
  }

  /** Tells the renderer what the view state says. */
  function syncView(): void {
    const { view } = run;
    run.battlefield.select(view.selectedUid);
    run.battlefield.selectGroup(view.groupUids);
    run.battlefield.inspect(view.enemyId);
    run.battlefield.selectBuilder(view.builder);
    run.battlefield.setPlacing(view.placingUid !== null);
    run.battlefield.setOpenBuilding(view.building);
    // A full-screen screen (title, menu, result) owns the input: the map behind it takes no clicks or focus,
    // and on the title the building nameplates step back too.
    canvasHost.inert = view.titleOpen || view.menuOpen || view.result !== null;
    run.battlefield.setEdgePan(!canvasHost.inert);
    root.classList.toggle('rw-title', view.titleOpen);
  }

  /** Where the player is, for the music. */
  function audioScene(): AudioScene {
    const { sim, view } = run;
    const combat = sim.state.phase === 'combat';
    return {
      screen: view.titleOpen ? 'title' : view.result ? 'result' : 'run',
      phase: combat ? 'combat' : sim.state.phase === 'prep' ? 'prep' : 'ended',
      // The running wave in combat, the next one in prep (state.wave counts waves started).
      waveKind: sim.waves[combat ? sim.state.wave - 1 : sim.state.wave]?.kind ?? null,
      hushed: view.menuOpen || view.paused,
    };
  }

  // First-run tips: one place in the list per browser, shared by every run.
  const tutorial = loadTutorial(saves);
  // A tip that ends by itself, without the player acting (the Builder finishing her), stays up for its linger
  // time so it can be read. "Got it", Skip tips and the wave starting end it at once.
  let shownTip: { tip: TipView; at: number } | null = null;
  function syncTip(): void {
    if (advanceTutorial(tutorial, run.sim)) saveTutorial(saves, tutorial);
    const tip = currentTip(tutorial, run.sim);
    const now = performance.now();
    if (
      shownTip !== null &&
      tip?.id !== shownTip.tip.id &&
      !tutorial.off &&
      run.sim.state.phase === 'prep' &&
      now - shownTip.at < tipLinger(shownTip.tip.id) * 1000
    ) {
      run.view.tip = shownTip.tip;
      return;
    }
    if (tip?.id !== shownTip?.tip.id) shownTip = tip ? { tip, at: now } : null;
    run.view.tip = tip;
  }

  function refresh(): void {
    syncView();
    syncTip();
    store.set(buildSnapshot(run.sim, run.view, account, prefs()));
    const { view } = run;
    audio.setView({
      building: view.building,
      selection: view.builder
        ? 'builder'
        : view.enemyId !== null
          ? `enemy ${view.enemyId}`
          : view.groupUids.length > 0
            ? `group ${view.groupUids.join(' ')}`
            : view.selectedUid !== null
              ? `hero ${view.selectedUid}`
              : null,
      targeting: view.targeting,
      menu: view.menuOpen,
      talent: view.talentFor !== null,
      summary: view.summary !== null,
      result: view.result !== null,
    });
    audio.setScene(audioScene());
  }

  function summarize(end: Extract<SimEvent, { type: 'waveEnd' }>, results: Extract<SimEvent, { type: 'contractResult' }>[], leaks: number): SummaryView {
    const { sim } = run;
    const hero = (defId: string) => sim.heroDefs.get(defId)!;
    return {
      wave: end.wave,
      gold: end.gold,
      mvp: end.mvp && {
        heroId: end.mvp.heroId,
        name: hero(end.mvp.heroId).name,
        title: hero(end.mvp.heroId).title,
        color: hero(end.mvp.heroId).visual.color,
        damage: Math.round(end.mvp.damage),
        kills: end.mvp.kills,
        topHit: Math.round(end.mvp.topHit),
      },
      heroes: sim.state.heroes
        .map((h) => ({ name: hero(h.defId).name, color: hero(h.defId).visual.color, damage: Math.round(h.waveDamage), kills: h.waveKills }))
        .sort((a, b) => b.damage - a.damage),
      contracts: results.map((r) => ({ name: run.signed.get(r.contractId) ?? 'Contract', success: r.success, reward: rewardText(r.reward) })),
      leaks,
    };
  }

  /** Applies the account reward of a finished run, exactly once. */
  function finishRun(won: boolean, reason: string): void {
    if (run.finished) return;
    run.finished = true;
    const { sim, view } = run;
    const stats = sim.state.stats;
    const outcome = applyRunResult(
      account,
      {
        tier: sim.tier,
        won,
        wavesCleared: stats.wavesCleared,
        kills: stats.kills,
        // The Profile's numbers, records and history (ask A29). Heroes still on the bench are not counted.
        detail: {
          at: Date.now(),
          totalWaves: sim.waves.length,
          damage: stats.damage,
          goldEarned: stats.goldEarned,
          leaks: stats.leaks,
          itemsMerged: stats.itemsMerged,
          itemsDropped: stats.itemsDropped,
          contractsWon: stats.contractsWon,
          contractsFailed: stats.contractsFailed,
          levelsTrained: stats.levelsTrained,
          seconds: sim.state.tick * DT,
          reason,
          heroes: sim.state.heroes
            .filter((h) => h.col >= 0)
            .map((h) => ({ id: h.defId, level: h.level, damage: h.totalDamage, kills: h.totalKills })),
        },
      },
      PROGRESSION,
      CONTENT.adventure.maxTier,
    );
    account = outcome.account;
    const saved = saveAccount(saves, account);
    view.summary = null;
    view.placingUid = null;
    view.talentFor = null;
    view.result = {
      won,
      tier: sim.tier,
      wavesCleared: stats.wavesCleared,
      totalWaves: sim.waves.length,
      reason,
      stats: { ...stats },
      xp: outcome.reward.xp,
      levelBefore: outcome.reward.levelBefore,
      levelAfter: outcome.reward.levelAfter,
      newHeroes: outcome.reward.newHeroes.map((id) => sim.heroDefs.get(id)?.name ?? id),
      newTier: outcome.reward.newTier,
      saved,
    };
  }

  let leaksAtWaveStart = 0;

  /** Forwards sim events to the renderer and updates the view state. Returns true when the HUD must refresh now. */
  function flush(): boolean {
    const { sim, view } = run;
    const events = drainEvents(sim);
    // Every frame, events or not: an elite or boss walking onto the road has no event of its own.
    audio.onSim(events, sim.state.enemies, lookup);
    if (events.length === 0) return false;
    run.battlefield.onEvents(events);
    let urgent = false;
    // Elites and bosses on the road, remembered by id so a killing blow still counts after the body is gone.
    for (const e of sim.state.enemies) if (!run.named.has(e.id) && sim.enemyDefs.get(e.defId)?.kind !== 'regular') run.named.add(e.id);
    let ended: Extract<SimEvent, { type: 'waveEnd' }> | null = null;
    const results: Extract<SimEvent, { type: 'contractResult' }>[] = [];
    for (const e of events) {
      if (!QUIET_EVENTS.has(e.type)) urgent = true;
      switch (e.type) {
        case 'heroBought':
          // A new hero is ready to be placed right away. The Tavern closes and only a short
          // placing prompt shows: her card waits until the player clicks her (owner, 2026-12-12:
          // card, talents and stash all at once was "bombarded with UI").
          view.selectedUid = null;
          view.placingUid = e.heroUid;
          view.building = null;
          view.builder = view.targeting = false;
          break;
        case 'heroPlaced':
          if (view.placingUid === e.heroUid) view.placingUid = null;
          break;
        case 'heroBenched':
          if (view.selectedUid === e.heroUid) view.placingUid = e.heroUid;
          break;
        case 'heroSold':
        // A hero who left on an expedition is off the field and the bench: her card closes.
        case 'expeditionSent':
          if (view.selectedUid === e.heroUid) view.selectedUid = null;
          if (view.placingUid === e.heroUid) view.placingUid = null;
          break;
        case 'talentPicked':
          view.talentFor = null;
          break;
        case 'kill':
        case 'leak':
          // The enemy card closes with its enemy.
          if (view.enemyId === e.enemyId) {
            view.enemyId = null;
            urgent = true;
          }
          break;
        case 'damage':
          if (run.named.has(e.enemyId)) view.bossDamage.wave[e.heroUid] = (view.bossDamage.wave[e.heroUid] ?? 0) + e.amount;
          break;
        case 'waveStart':
          view.bossDamage.wave = {};
          run.named.clear();
          view.summary = null;
          view.talentSnoozed = false;
          leaksAtWaveStart = sim.state.stats.leaks;
          run.signed = new Map(
            sim.state.contracts.map((c) => [c.id, sim.content.contracts.find((d) => d.id === c.defId)?.name ?? c.defId]),
          );
          break;
        case 'contractResult':
          results.push(e);
          break;
        case 'waveEnd':
          ended = e;
          // The damage meter's run column: bank each hero's wave before the next wave clears it.
          for (const h of [...sim.state.heroes, ...sim.state.bench]) {
            view.runDamage[h.uid] = (view.runDamage[h.uid] ?? 0) + h.waveDamage;
          }
          for (const [uid, amount] of Object.entries(view.bossDamage.wave)) {
            view.bossDamage.run[Number(uid)] = (view.bossDamage.run[Number(uid)] ?? 0) + amount;
          }
          break;
        case 'runWon':
          finishRun(true, 'The rift is sealed.');
          break;
        case 'runLost':
          finishRun(false, e.reason === 'bossLeaked' ? `A boss reached the citadel on wave ${e.wave}.` : `The citadel fell on wave ${e.wave}.`);
          break;
        default:
          break;
      }
    }
    if (ended && !run.finished) view.summary = summarize(ended, results, sim.state.stats.leaks - leaksAtWaveStart);
    return urgent;
  }

  /** A drag box on the field: one hero selects her, two or more form a group, none clears the selection. */
  function selectGroup(heroUids: number[]): void {
    const { view } = run;
    if (heroUids.length < 2) {
      actions.select(heroUids[0] ?? null);
      return;
    }
    view.groupUids = heroUids;
    view.selectedUid = null;
    view.placingUid = null;
    view.building = null;
    view.enemyId = null;
    view.builder = view.targeting = false;
    refresh();
  }

  const actions: HudActions = {
    send(command: Command) {
      const { sim, view } = run;
      if (view.result) return false;
      const result = dispatch(sim, command);
      audio.onCommand(command, result.ok);
      if (!result.ok) notify(capitalize(result.reason) + '.');
      else if (command.type === 'startWave') view.paused = false;
      flush();
      refresh();
      return result.ok;
    },
    select(heroUid) {
      const { sim, view } = run;
      view.selectedUid = heroUid;
      view.groupUids = [];
      view.enemyId = null;
      view.builder = view.targeting = false;
      // A hero's card and a building's window never show together.
      if (heroUid !== null) view.building = null;
      // A benched hero is selected to be placed. Anything else ends placement.
      view.placingUid = heroUid !== null && sim.state.bench.some((h) => h.uid === heroUid) ? heroUid : null;
      refresh();
    },
    openBuilding(id) {
      const { view } = run;
      view.building = id;
      if (id !== null) {
        view.selectedUid = null;
        view.placingUid = null;
        view.enemyId = null;
        view.builder = view.targeting = false;
      }
      refresh();
    },
    inspect(enemyId) {
      const { view } = run;
      view.enemyId = enemyId;
      if (enemyId !== null) {
        // The enemy card takes the place of the hero card and any building window.
        view.selectedUid = null;
        view.placingUid = null;
        view.groupUids = [];
        view.building = null;
        view.builder = view.targeting = false;
      }
      refresh();
    },
    selectBuilder(pan) {
      const { view, sim } = run;
      if (pan) run.battlefield.lookAt(Math.floor(sim.state.builder.x), Math.floor(sim.state.builder.y));
      view.selectedUid = null;
      view.placingUid = null;
      view.groupUids = [];
      view.building = null;
      view.enemyId = null;
      view.builder = true;
      view.targeting = false;
      refresh();
    },
    aimFocus(on) {
      const { view } = run;
      if (on && !view.builder) actions.selectBuilder();
      view.targeting = on;
      refresh();
    },
    place(heroUid) {
      const { sim, view } = run;
      const hero = heroUid === null ? undefined : findHero(sim, heroUid);
      if (heroUid !== null && !hero) return;
      // A move costs gold: say so at once, the way the sim would refuse it, instead of arming a move that fails.
      if (hero && sim.state.heroes.includes(hero) && sim.state.phase === 'prep' && sim.state.gold < movePrice(sim, hero)) {
        audio.onCommand({ type: 'placeHero', heroUid: hero.uid, col: hero.col, row: hero.row }, false);
        notify(`Not enough gold: moving her costs ${movePrice(sim, hero)}.`);
        refresh();
        return;
      }
      view.placingUid = heroUid;
      if (heroUid !== null) view.selectedUid = heroUid;
      refresh();
    },
    openTalent(heroUid, slot) {
      run.view.talentFor = { heroUid, slot };
      run.view.talentSnoozed = false;
      refresh();
    },
    closeTalent() {
      run.view.talentFor = null;
      run.view.talentSnoozed = true;
      refresh();
    },
    dismissTip() {
      // A held tip has already ended in the list: "Got it" only lets the next one show.
      if (shownTip === null || currentTip(tutorial, run.sim)?.id === shownTip.tip.id) dismissTip(tutorial, run.sim);
      shownTip = null;
      saveTutorial(saves, tutorial);
      refresh();
    },
    skipTips() {
      tutorial.off = true;
      saveTutorial(saves, tutorial);
      refresh();
    },
    toggleMeter() {
      meterPrefs.open = !meterPrefs.open;
      run.view.meter = { ...meterPrefs };
      saveMeterPrefs();
      refresh();
    },
    setMeterTab(tab) {
      meterPrefs.tab = tab;
      run.view.meter = { ...meterPrefs };
      saveMeterPrefs();
      refresh();
    },
    closeSummary() {
      run.view.summary = null;
      refresh();
    },
    togglePause() {
      if (run.sim.state.phase !== 'combat') return;
      run.view.paused = !run.view.paused;
      refresh();
    },
    setMenu(open) {
      run.view.menuOpen = open;
      run.view.menuSettings = false;
      refresh();
    },
    newRun(tier) {
      const allowed = highestTier(account, CONTENT.adventure.maxTier);
      replaceRun(Math.max(1, Math.min(allowed, Math.floor(tier))), false);
    },
    toggleRune(runeId) {
      const before = account.runes;
      const owner = runeOwner(account);
      const ids = before.includes(runeId) ? unequip(RUNES, owner, before, runeId) : equip(RUNES, owner, before, runeId);
      if (ids === before) return; // the rune is aria-disabled, so the HUD already played the error sound
      account = { ...account, runes: ids };
      saveAccount(saves, account);
      refresh();
    },
    clearRunes() {
      // Taking every rune off at once is always legal: nothing is left to need a pact's capacity.
      if (account.runes.length === 0) return;
      account = { ...account, runes: [] };
      saveAccount(saves, account);
      refresh();
    },
    prestige() {
      const next = prestige(account, RUNES);
      if (next === account) return;
      account = next;
      saveAccount(saves, account);
      // The open Adventures changed: the world behind the title becomes Adventure 1.
      if (run.view.titleOpen) replaceRun(1, true, run.view.panel);
      else refresh();
    },
    play(tier) {
      // The world behind the camp is already the chosen Adventure's first prep phase: Begin only lifts the front
      // screens, unless the runes changed since that run was made (their perks are fixed when the sim is created).
      flourish('begin');
      if (run.view.titleOpen && run.sim.tier === tier && run.sim.state.wave === 0 && run.runes === account.runes) {
        run.view.titleOpen = false;
        refresh();
      } else actions.newRun(tier);
    },
    setPanel(panel) {
      if (!run.view.titleOpen) {
        // In a run, Settings opens in place of the in-run menu, over the battlefield (ask A56); the menu stays open
        // under it, so the run keeps waiting, and any other panel goes back to the menu.
        run.view.menuSettings = panel === 'settings' && run.view.menuOpen;
        refresh();
        return;
      }
      if (run.view.panel === 'title' && panel === 'camp') flourish('play');
      run.view.panel = panel;
      refresh();
    },
    toCamp() {
      // Behind the camp waits a fresh first prep phase of the highest open Adventure, so Begin starts at once.
      replaceRun(highestTier(account, CONTENT.adventure.maxTier), true, 'camp');
    },
    setAudio(levels) {
      audio.setLevels(levels);
      refresh();
    },
    toggleFps() {
      fps.toggle();
      refresh();
    },
    setUiScale(scale) {
      uiScale = clampUiScale(scale);
      saveUiScale();
      run.battlefield.setUiScale(uiScale);
      refresh();
    },
  };

  // Every session opens on the title screen, over the highest Adventure the account may start.
  document.title = GAME_NAME;
  startPlatform();
  let run = createRun(highestTier(account, CONTENT.adventure.maxTier), true);
  const store = createHudStore(buildSnapshot(run.sim, run.view, account, prefs()));
  syncView();
  mountHud(hudHost, { store, actions });
  // After the HUD mounts, so React's click handlers (and the game sounds they cause) run first.
  audio.attachUi(hudHost);
  // The loop does not draw under the title: once the title has painted, one render warms the world's shaders so
  // that Play does not pay for them on its first frame.
  requestAnimationFrame(() => window.setTimeout(() => run.battlefield.render(1, 0), 0));

  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'F2') {
      e.preventDefault();
      actions.toggleFps();
      return;
    }
    const { sim, view } = run;
    /** The talent cards on screen, if any: the offer the player opened, while it still waits. */
    const openOffer = () => {
      const at = view.talentFor;
      const cards = at ? findHero(sim, at.heroUid)?.offers[at.slot] : null;
      return at && cards ? { heroUid: at.heroUid, slot: at.slot, cards } : null;
    };
    // M mutes everywhere, except where it already moves the selected hero (prep phase, the hero card's Move).
    const movesHero =
      !view.titleOpen && !view.menuOpen && !view.result && sim.state.phase === 'prep' && view.selectedUid !== null && findHero(sim, view.selectedUid) !== undefined;
    if (e.code === 'KeyM' && !movesHero) {
      notify(audio.toggleMute() ? 'Sound off. Press M to turn it back on.' : 'Sound on.');
      refresh();
      return;
    }
    // The title screen takes only its own buttons: Enter and Space press the focused one, nothing else acts.
    if (view.titleOpen) return;
    if (e.code === 'Escape') {
      if (view.placingUid !== null) actions.place(null);
      else if (view.menuOpen) actions.setMenu(false);
      else if (view.targeting) actions.aimFocus(false);
      else if (view.building !== null) actions.openBuilding(null);
      else if (view.enemyId !== null) actions.inspect(null);
      else if (openOffer()) actions.closeTalent();
      else if (view.selectedUid !== null || view.groupUids.length > 0 || view.builder) actions.select(null);
      return;
    }
    if (view.menuOpen || view.result) return;
    const building = BUILDINGS.find((b) => b.code === e.code);
    if (building) {
      actions.openBuilding(view.building === building.id ? null : building.id);
      return;
    }
    // The console (ask A42) shows the Tavern's offers whenever no hero is selected: R rerolls them and C buys
    // Command from there. With the Armoury open, R rerolls its items instead.
    const consoleUp = view.selectedUid === null;
    if (e.code === 'KeyR' && (view.building === 'armoury' || consoleUp)) {
      actions.send({ type: 'rerollShop', kind: view.building === 'armoury' ? 'item' : 'hero' });
      return;
    }
    if (e.code === 'KeyC' && consoleUp) {
      actions.send({ type: 'buyCommand' });
      return;
    }
    const hero = view.selectedUid === null ? undefined : findHero(sim, view.selectedUid);
    if (hero && sim.state.phase === 'prep') {
      if (e.code === 'KeyM') return actions.place(hero.uid);
      if (e.code === 'KeyB' && sim.state.heroes.includes(hero)) return actions.send({ type: 'benchHero', heroUid: hero.uid });
      if (e.code === 'KeyX') return actions.send({ type: 'sellHero', heroUid: hero.uid });
      if (e.code === 'KeyL') return actions.send({ type: 'trainHero', heroUid: hero.uid });
    }
    if (e.code === 'KeyF' && (view.builder || view.selectedUid === null)) return actions.aimFocus(!view.targeting);
    if (e.code === 'Space') {
      e.preventDefault();
      if (sim.state.phase === 'prep') actions.send({ type: 'startWave' });
      else actions.togglePause();
    } else if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3') {
      const digit = Number(e.code.slice(5));
      // While talent cards are open, 1, 2 and 3 pick a card (each card shows its key); otherwise they set the speed.
      // A held key's repeats do nothing, so the key that picked a card cannot then change the speed.
      const offer = openOffer();
      const talentId = offer?.cards[digit - 1];
      if (e.repeat) return;
      if (offer) {
        if (talentId) actions.send({ type: 'pickTalent', heroUid: offer.heroUid, slot: offer.slot, talentId });
      } else actions.send({ type: 'setSpeed', speed: digit as GameSpeed });
    }
  });

  let last = performance.now();
  let accumulator = 0;
  let sinceHudRefresh = 0;

  function frame(now: number): void {
    fps.tick(now);
    const dt = Math.min(MAX_FRAME_SECONDS, Math.max(0, (now - last) / 1000));
    last = now;
    const { sim, view } = run;

    const running = !view.paused && !view.menuOpen && !view.titleOpen;
    if (running) accumulator += dt * sim.state.speed;
    let steps = 0;
    while (running && accumulator >= DT && steps < MAX_STEPS_PER_FRAME) {
      step(sim);
      accumulator -= DT;
      steps++;
    }
    if (steps === MAX_STEPS_PER_FRAME) accumulator = 0; // too slow to keep up: drop the backlog
    let urgent = flush();

    if (view.notice !== null && now >= noticeUntil) {
      view.notice = null;
      urgent = true;
    }
    sinceHudRefresh += dt;
    if (urgent || sinceHudRefresh >= HUD_REFRESH_SECONDS) {
      sinceHudRefresh = 0;
      refresh();
    }

    // Interpolate between the last two steps (a paused frame keeps its place); the Builder walks in prep too.
    // The title's key art covers the whole window, so the world is not drawn under it.
    // Dev only: `__holdRender = true` stops drawing the world, so a software-rendered preview can snapshot the HUD.
    const held = import.meta.env.DEV && (window as unknown as { __holdRender?: boolean }).__holdRender === true;
    if (!view.titleOpen && !held) {
      run.battlefield.render(sim.state.phase === 'combat' || sim.state.phase === 'prep' ? accumulator / DT : 1, dt);
      // The first run frame drawn with the title and the camp gone is the first one the player can act in.
      if (!view.menuOpen) reportPlayable();
    }
    requestAnimationFrame(frame);
  }

  // Browsers stop requestAnimationFrame in hidden tabs. Restart the clock on return
  // so the time away is not simulated.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) last = performance.now();
  });

  if (import.meta.env.DEV) {
    // Dev server only, never in a build: lets a browser check read the sim and fast-forward a wave.
    (window as unknown as Record<string, unknown>).__riftward = {
      get sim() {
        return run.sim;
      },
      /** Sends a command the way the HUD does. */
      send: actions.send,
      /** Every HUD action (select, inspect, open a building ...), for checks in the preview. */
      actions,
      /** Plays up to `seconds` of the running wave, or of the Builder's work between waves, at once. */
      advance(seconds: number) {
        const phase = run.sim.state.phase;
        for (let i = 0; i < Math.round(seconds / DT) && run.sim.state.phase === phase && (phase === 'combat' || phase === 'prep'); i++) {
          step(run.sim);
          flush();
        }
        refresh();
      },
    };
  }

  run.battlefield.render(1, 0); // first frame before anything else loads
  requestAnimationFrame(frame);
}
