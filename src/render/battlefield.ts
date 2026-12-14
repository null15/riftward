import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  type CanvasTexture,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  PCFShadowMap,
  Plane,
  PlaneGeometry,
  Quaternion,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { pointAt, type HeroState as Hero, type Rarity, type Sim, type SimEvent } from '@/sim';
import { createBuilder } from './builder';
import { createBuildings, type BuildingId, type BuildingSpec } from './buildings';
import { createRtsCamera } from './camera';
import { createHeroMarks, levelTier, type HeroMark } from './heroMarks';
import { createMoveMarker } from './moveMarker';
import { createCombatView, type Landing } from './combat';

export type { Landing } from './combat';
import { createEffects } from './effects';
import { bodyKind, createEnemyBodies } from './enemies';
import { createFloaters } from './floaters';
import { createHeroVisuals, type HeroVisual } from './heroes';
import { CELL, HERO_HEIGHT, TILE_HEIGHT } from './layout';
import { createPostFx } from './postfx';
import { ringGlowTexture } from './procedural';
import { createRift } from './rift';
import { createWard } from './ward';
import { createProgressRings, type ProgressRing } from './progress';
import { createWorld, type PadMark } from './world';

/**
 * 3D view of the battlefield. It only reads sim state and reacts to sim events;
 * it never changes the simulation (DESIGN.md section 4, rule 2). The static
 * scenery, light and shadows come from world.ts and the hero models from
 * heroes.ts. Enemies are instanced spheres until real models exist. Hero
 * selection is view state and lives here, not in the sim.
 */
export interface Battlefield {
  /**
   * Draws one frame.
   * @param alpha progress between the previous and the current sim step, 0..1
   * @param dt real seconds since the previous frame
   */
  render(alpha: number, dt: number): void;
  onEvents(events: readonly SimEvent[]): void;
  /** Sets the selected hero from outside the view, for example a roster click in the HUD. */
  select(heroUid: number | null): void;
  /** Marks a group of heroes picked with a drag box (two or more), or none with an empty list. */
  selectGroup(heroUids: readonly number[]): void;
  /** Marks the enemy whose stats the HUD shows, or none. */
  inspect(enemyId: number | null): void;
  /** Marks the Builder as selected. */
  selectBuilder(on: boolean): void;
  /** While true, free build tiles are highlighted because the player is placing a hero. */
  setPlacing(active: boolean): void;
  /** Moves the camera to look at a map cell, for example after a minimap click. */
  lookAt(col: number, row: number): void;
  /** Marks the building whose window is open, or none. */
  setOpenBuilding(id: string | null): void;
  /** Screen-edge camera panning; off while the title, a menu or the result covers the map. */
  setEdgePan(on: boolean): void;
  /** Syncs the in-game HUD scale (0.5..1.5, default 1.0) so building nameplates clear the scaled top bar. */
  setUiScale(scale: number): void;
  dispose(): void;
}

/**
 * Pointer input the app reacts to. The view reports what was clicked; the app
 * decides which sim command, if any, to send.
 */
export interface BattlefieldInput {
  /** The selection changed by a left click: a hero, or null for empty ground. */
  onSelect?(heroUid: number | null): void;
  /** Left click on a map cell that holds no hero, while a hero is being placed. The cell may be road or bare ground. */
  onTileClick?(col: number, row: number): void;
  /** Right click on an enemy (focus fire). */
  onEnemyClick?(enemyId: number): void;
  /** Right click on an unfinished hero on the field: send the Builder to finish her. */
  onHeroRightClick?(heroUid: number): void;
  /**
   * Right click on open ground, no enemy or unfinished hero under the pointer: walk the Builder there. Returns
   * true when the order was taken, so the view shows the move marker.
   */
  onGroundRightClick?(col: number, row: number, x: number, y: number): boolean;
  /**
   * Left drag on the field, as in Warcraft III: the heroes on the field inside the box, maybe none, and whether
   * the Builder is inside it too.
   */
  onBoxSelect?(heroUids: number[], builder: boolean): void;
  /** Left click on an enemy: show its stats. */
  onEnemySelect?(enemyId: number): void;
  /** Left click on the Builder. */
  onBuilderClick?(): void;
  /** Left click on a building or its nameplate. */
  onBuildingClick?(id: string): void;
  /** A blow, spell or kill landed on screen: the moment its sound should play. */
  onLand?(landing: Landing): void;
}

/** What a building's nameplate says. Where it stands comes from the map. */
export interface BuildingLabel {
  id: string;
  name: string;
  key: string;
}

/** Radius of a scale-1 enemy. */
const ENEMY_RADIUS = 0.62;
const MAX_ENEMIES = 600;
/** How fast an enemy's hit flash fades, per second. */
const FLASH_FADE = 7;
const MAX_PIXEL_RATIO = 2;
/** A press that moves less than this many pixels counts as a click. */
const CLICK_SLOP = 5;
/**
 * A right-click has no drag of its own, so a hand that moves a little while it clicks still gives an order (ask A44:
 * "It also dont register my right click move sometimes").
 */
const RIGHT_CLICK_SLOP = 28;
/** A right click picks the nearest enemy within this many pixels. */
const ENEMY_PICK_PIXELS = 36;
/** A right-click takes an enemy only close to its body, so an order to the ground beside the road is not lost to focus fire. */
const ENEMY_RIGHT_PICK_PIXELS = 22;
/** Height above the tile, in world units, of the point a drag box must enclose to take a hero (a hero is 2.4 tall). */
const HERO_CHEST = 1.2;

const COLORS = {
  selection: '#ffd66b',
  inspect: '#ff5a5a',
  hpBack: '#0b0a12',
  hpFill: '#7be07b',
  ember: '#ff8a3d',
  leak: '#ff3b55',
  levelUp: '#ffd66b',
};

/** Item drop floaters take the HUD's rarity colours (hud.css, --r-*). */
const DROP_COLOR: Record<Rarity, string> = {
  common: '#e6e9ec',
  uncommon: '#4fe063',
  rare: '#4a98ff',
  epic: '#b866ff',
  legendary: '#ff8a1f',
};

export function createBattlefield(
  container: HTMLElement,
  sim: Sim,
  labels: readonly BuildingLabel[],
  input: BattlefieldInput = {},
): Battlefield {
  const { cols, rows } = sim.map.def;
  /** Sim cell coordinates to world X/Z. The map is centred on the origin. */
  const wx = (x: number): number => (x - cols / 2) * CELL;
  const wz = (y: number): number => (y - rows / 2) * CELL;

  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  const canvas = renderer.domElement;
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;outline:none';
  container.appendChild(canvas);

  // A software renderer (no GPU) gets the cheap settings so the game stays usable there.
  const gl = renderer.getContext();
  const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
  const gpuName = debugInfo ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)) : '';
  const lowQuality = /swiftshader|llvmpipe|software/i.test(gpuName);
  const maxPixelRatio = lowQuality ? 1 : MAX_PIXEL_RATIO;

  // The image is rendered in linear light and tone mapped exactly once, here. There is no post-processing pass.
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  const worldStart = performance.now();
  const world = createWorld(scene, sim.map, lowQuality ? 'low' : 'high');
  // The textures are baked before the first frame; keep an eye on what that costs.
  if (import.meta.env.DEV) console.debug(`world built in ${Math.round(performance.now() - worldStart)} ms (${lowQuality ? 'low' : 'high'} quality)`);

  // The opening view is centred on the road with its kerbs, the lawn, the heads
  // of heroes standing on it, and the rift.
  const entry = sim.map.points[0]!;
  // The rift's tear is about 4.4 units tall (rift.ts).
  const frame: { x: number; y: number; z: number }[] = [{ x: wx(entry.x), y: 4.4, z: wz(entry.y) }];
  const frameCell = (c: number, r: number, pad: number): void => {
    for (const dc of [0, 1]) {
      for (const dr of [0, 1]) frame.push({ x: wx(c + dc) + (dc * 2 - 1) * pad, y: 0, z: wz(r + dr) + (dr * 2 - 1) * pad });
    }
  };
  for (const key of sim.map.pathTiles) frameCell(key % cols, Math.floor(key / cols), 0.4);
  // Heroes may stand anywhere off the road; the view frames the cells beside it, where they fight from.
  const besideRoad = (c: number, r: number): boolean => {
    for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) if (sim.map.pathTiles.has((r + dr) * cols + c + dc) && c + dc >= 0 && c + dc < cols) return true;
    return false;
  };
  for (const key of sim.map.buildTiles) {
    const c = key % cols;
    const r = Math.floor(key / cols);
    if (!besideRoad(c, r)) continue;
    frameCell(c, r, 0);
    frame.push({ x: wx(c + 0.5), y: TILE_HEIGHT + HERO_HEIGHT * 1.05, z: wz(r + 0.5) });
  }
  const rts = createRtsCamera({
    element: canvas,
    bounds: { halfWidth: (cols * CELL) / 2, halfDepth: (rows * CELL) / 2 },
    frame,
    heroHeight: HERO_HEIGHT,
  });
  const camera = rts.camera;
  const postfx = createPostFx(renderer, scene, camera, lowQuality ? 'low' : 'high');

  // Optional zero-clutter keyboard weather switcher (`V` cycles Auto -> Golden -> Mist -> Rain -> Storm -> Sunset)
  const weatherToast = document.createElement('div');
  weatherToast.style.cssText =
    'position:absolute;left:50%;top:68px;transform:translateX(-50%);pointer-events:none;z-index:4;' +
    'padding:6px 14px;border-radius:999px;font:600 12px/1.2 system-ui,sans-serif;letter-spacing:.04em;' +
    'color:#eef2ff;background:rgba(12,15,28,0.78);border:1px solid rgba(190,210,255,0.22);' +
    'backdrop-filter:blur(6px);opacity:0;transition:opacity 240ms ease;';
  container.appendChild(weatherToast);
  let weatherToastTimer: ReturnType<typeof setTimeout> | null = null;
  const onWeatherKey = (e: KeyboardEvent): void => {
    if (e.code !== 'KeyV' || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    world.cycleWeather();
    weatherToast.textContent = `Weather: ${world.weather.label}  (V to cycle)`;
    weatherToast.style.opacity = '1';
    if (weatherToastTimer) clearTimeout(weatherToastTimer);
    weatherToastTimer = setTimeout(() => {
      weatherToast.style.opacity = '0';
    }, 2400);
  };
  window.addEventListener('keydown', onWeatherKey);

  // ---------- static world ----------
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(resource: T): T => {
    disposables.push(resource);
    return resource;
  };
  const matrix = new Matrix4();

  // The rift where enemies come through, at the road's start, and the Ward they march on, at its end.
  const exit = sim.map.points[sim.map.points.length - 1]!;
  const beforeExit = sim.map.points[sim.map.points.length - 2] ?? entry;
  const afterEntry = sim.map.points[1] ?? exit;
  const rift = createRift(
    scene,
    new Vector3(wx(entry.x), 0.01, wz(entry.y)).addScaledVector(new Vector3(afterEntry.x - entry.x, 0, afterEntry.y - entry.y).normalize(), -0.12),
    Math.atan2(afterEntry.x - entry.x, afterEntry.y - entry.y),
    lowQuality ? 'low' : 'high',
  );
  const ward = createWard(
    scene,
    new Vector3(wx(exit.x), 0, wz(exit.y)),
    new Vector3(exit.x - beforeExit.x, 0, exit.y - beforeExit.y).normalize(),
    lowQuality ? 'low' : 'high',
  );
  const leakColor = new Color(COLORS.leak);
  const emerging = { scale: 1, glow: 0 };
  /** 0..1: how near the leading enemy is to the end of the road, so the Ward stirs before a leak. */
  let danger = 0;

  // ---------- buildings ----------
  // Each building opens a window of the HUD. Its nameplate is a DOM element over the canvas, so it shares the HUD's
  // type and stays crisp. It stays above its building as the camera moves and leaves the screen with it (owner,
  // 2026-12-12, ask A11: "fixed above building not be on the edge of the screen"); the HUD's bottom bar opens
  // every building from any view.
  const specs: BuildingSpec[] = (sim.map.def.buildings ?? []).filter((b): b is BuildingSpec => labels.some((l) => l.id === b.id));
  const buildings = createBuildings(specs, (c, r) => new Vector3(wx(c), 0, wz(r)), lowQuality ? 'low' : 'high');
  scene.add(buildings.group);
  // The Builder walks where the sim puts it (src/render/builder.ts).
  const builder = createBuilder(scene, TILE_HEIGHT);
  const builderPose = { x: 0, z: 0, speed: 0, work: null as Vector3 | null };
  const builderWork = new Vector3();
  const builderHand = new Vector3();
  let lastBuilderX: number | null = null;
  let lastBuilderZ = 0;
  /** Seconds until the next puff of chalk from the working hand. */
  let chalkPuff = 0;
  let lastFocusId: number | null = null;
  const focusAt = new Vector3();
  const tagLayer = document.createElement('div');
  tagLayer.className = 'bld-tags';
  tagLayer.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden';
  container.appendChild(tagLayer);
  // Combat text sits under the nameplates, which stay clickable above it.
  const floaters = createFloaters(container);
  container.appendChild(tagLayer);
  const tags = new Map<BuildingId, HTMLElement>();
  const tagAnchors = new Map<BuildingId, Vector3>();
  for (const spec of specs) {
    const label = labels.find((l) => l.id === spec.id)!;
    const tag = document.createElement('button');
    tag.type = 'button';
    tag.className = 'bld-tag';
    tag.dataset.building = spec.id;
    tag.title = label.name;
    const key = document.createElement('span');
    key.className = 'k';
    key.textContent = label.key;
    const text = document.createElement('span');
    text.className = 't';
    text.textContent = label.name;
    tag.append(key, text);
    tag.addEventListener('click', () => input.onBuildingClick?.(spec.id));
    tag.addEventListener('pointerenter', () => buildings.setHover(spec.id));
    tag.addEventListener('pointerleave', () => buildings.setHover(null));
    tagLayer.append(tag);
    tags.set(spec.id, tag);
    tagAnchors.set(spec.id, buildings.anchor(spec.id).clone());
  }
  const tagPoint = new Vector3();
  let uiScale = 1;
  function placeTags(): void {
    const width = container.clientWidth;
    const height = container.clientHeight;
    // The HUD's top bar (about 60 CSS pixels, scaled like the in-game HUD layer: (height / 860, 1..1.5) / 1.3 * uiScale):
    // a nameplate that would sit under it hides rather than show through the gold and lives.
    const topBar = 60 * (Math.min(1.5, Math.max(1, height / 860)) / 1.3) * uiScale;
    for (const [id, tag] of tags) {
      tagPoint.copy(tagAnchors.get(id)!).project(camera);
      // Above the anchor, centred on it, in CSS pixels.
      const x = ((tagPoint.x + 1) / 2) * width;
      const y = ((1 - tagPoint.y) / 2) * height;
      const w = tag.offsetWidth;
      const h = tag.offsetHeight;
      const away = tagPoint.z > 1 || x < -w || x > width + w || y - h < topBar || y > height + h;
      tag.style.visibility = away ? 'hidden' : '';
      if (!away) tag.style.transform = `translate(${Math.round(x - w / 2)}px, ${Math.round(y - h)}px)`;
    }
  }
  let openBuilding: BuildingId | null = null;
  let hoverBuilding: BuildingId | null = null;

  // ---------- heroes ----------
  const heroVisuals = createHeroVisuals(renderer);
  const heroViews = new Map<number, HeroVisual>();
  const seen = new Set<number>();

  const progressRings = createProgressRings(scene);
  const rings: ProgressRing[] = [];
  const heroMarks = createHeroMarks(scene);
  const moveMarker = createMoveMarker(scene);
  const marks: HeroMark[] = [];
  function syncHeroes(dt: number): void {
    seen.clear();
    rings.length = 0;
    marks.length = 0;
    for (const hero of sim.state.heroes) {
      seen.add(hero.uid);
      let view = heroViews.get(hero.uid);
      if (!view) {
        view = heroVisuals.create(hero.defId, sim.heroDefs.get(hero.defId)?.visual.color ?? '#ffffff', hero.uid);
        heroViews.set(hero.uid, view);
        scene.add(view.root);
      }
      view.root.position.set(wx(hero.col + 0.5), TILE_HEIGHT, wz(hero.row + 0.5));
      view.setProgress(hero.progress);
      view.update(dt);
      marks.push({
        x: wx(hero.col + 0.5),
        y: TILE_HEIGHT,
        z: wz(hero.row + 0.5),
        mana: hero.progress >= 1 && hero.stats.maxMana > 0 ? hero.mana / hero.stats.maxMana : null,
        talentReady: hero.offers.some((o) => o !== null),
      });
      if (hero.progress < 1) {
        rings.push({
          x: wx(hero.col + 0.5),
          y: TILE_HEIGHT + 0.045,
          z: wz(hero.row + 0.5),
          progress: hero.progress,
          color: padColor(hero.defId),
          active: sim.state.builder.working && sim.state.builder.job === hero.uid,
        });
      }
    }
    progressRings.update(clock, rings);
    heroMarks.update(marks, camera, clock);
    moveMarker.update(dt);
    // A hero that left the field (sold, or a new run) takes its model with it.
    for (const [uid, view] of heroViews) {
      if (seen.has(uid)) continue;
      view.dispose();
      heroViews.delete(uid);
    }
  }

  // ---------- selection (view state only) ----------
  let selectedUid: number | null = null;
  const flat = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
  // Both rings are soft light drawn additively: a line that falls off on both sides, never a flat band.
  const glowRing = (texture: CanvasTexture, strength: number): MeshBasicMaterial =>
    track(
      new MeshBasicMaterial({
        map: track(texture),
        color: new Color(COLORS.selection).multiplyScalar(strength),
        blending: AdditiveBlending,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        toneMapped: false,
      }),
    );
  // The quad's half width is 1.4 units; the ring's line sits at 1 unit, just inside a cell's edge.
  const selectionRing = new Mesh(track(new PlaneGeometry(2.8, 2.8)), glowRing(ringGlowTexture(256, 1 / 1.4, 0.035, 0.35), 1));
  selectionRing.quaternion.copy(flat);
  selectionRing.visible = false;
  scene.add(selectionRing);
  // Unit ring scaled to the hero's attack range: a thin soft line over a faint wash that grows towards it.
  const rangeRing = new Mesh(track(new PlaneGeometry(2.1, 2.1)), glowRing(ringGlowTexture(1024, 1 / 1.05, 0.006, 0.16), 0.75));
  rangeRing.quaternion.copy(flat);
  rangeRing.visible = false;
  scene.add(rangeRing);

  // Drag-box groups: one plain ring per hero, no range ring (that belongs to a single selection).
  let groupUids: readonly number[] = [];
  const groupRings: Mesh[] = [];
  function syncGroup(): void {
    let used = 0;
    if (groupUids.length > 1) {
      const pulse = 1 + Math.sin(clock * 5) * 0.04;
      for (const hero of sim.state.heroes) {
        if (!groupUids.includes(hero.uid)) continue;
        let ring = groupRings[used];
        if (!ring) {
          ring = new Mesh(selectionRing.geometry, selectionRing.material);
          ring.quaternion.copy(flat);
          scene.add(ring);
          groupRings.push(ring);
        }
        ring.visible = true;
        ring.position.set(wx(hero.col + 0.5), TILE_HEIGHT + 0.03, wz(hero.row + 0.5));
        ring.scale.setScalar(pulse);
        used++;
      }
    }
    for (let i = used; i < groupRings.length; i++) groupRings[i]!.visible = false;
  }

  // The inspected enemy wears a red ring, the same soft line as the hero ring.
  let inspectedId: number | null = null;
  const enemyRing = new Mesh(selectionRing.geometry, glowRing(ringGlowTexture(256, 1 / 1.4, 0.035, 0.35), 1));
  (enemyRing.material as MeshBasicMaterial).color.set(COLORS.inspect);
  enemyRing.quaternion.copy(flat);
  enemyRing.visible = false;
  scene.add(enemyRing);
  const inspectPoint = { x: 0, y: 0 };
  function syncInspect(alpha: number): void {
    const enemy = inspectedId === null ? undefined : sim.state.enemies.find((e) => e.id === inspectedId);
    enemyRing.visible = enemy !== undefined;
    if (!enemy) return;
    pointAt(sim.map, enemy.prevDist + (enemy.dist - enemy.prevDist) * alpha, inspectPoint);
    enemyRing.position.set(wx(inspectPoint.x), TILE_HEIGHT + 0.04, wz(inspectPoint.y));
    enemyRing.scale.setScalar(0.85 * (1 + Math.sin(clock * 6) * 0.05));
  }

  /**
   * The Builder walks where the sim puts it, works beside the hero it finishes, turns to the focus-fire target,
   * points when the order is new, and marks the target.
   */
  function syncBuilder(alpha: number, dt: number): void {
    const b = sim.state.builder;
    builderPose.x = wx(b.prevX + (b.x - b.prevX) * alpha);
    builderPose.z = wz(b.prevY + (b.y - b.prevY) * alpha);
    builderPose.speed = lastBuilderX === null || dt <= 0 ? 0 : Math.hypot(builderPose.x - lastBuilderX, builderPose.z - lastBuilderZ) / dt;
    lastBuilderX = builderPose.x;
    lastBuilderZ = builderPose.z;
    const job = b.working ? heroByUid(b.job ?? -1) : undefined;
    builderPose.work = job ? feet(job, builderWork) : null;
    const focusId = sim.state.focusId;
    const enemy = focusId === null ? undefined : sim.state.enemies.find((e) => e.id === focusId && e.hp > 0);
    let top = 0;
    if (enemy) {
      const k = scaleOfEnemy(enemy.id);
      pointAt(sim.map, enemy.prevDist + (enemy.dist - enemy.prevDist) * alpha, inspectPoint);
      focusAt.set(wx(inspectPoint.x), ENEMY_RADIUS * k, wz(inspectPoint.y));
      top = ENEMY_RADIUS * 2 * k + 0.5;
    }
    builder.update(dt, clock, builderPose, enemy ? focusAt : null, top, enemy !== undefined && focusId !== lastFocusId);
    lastFocusId = enemy ? focusId : null;
    // Chalk dust from the sketching hand, in her colour.
    chalkPuff -= dt;
    if (job && chalkPuff <= 0) {
      chalkPuff = lowQuality ? 0.3 : 0.16;
      effects.spark(builder.hand(builderHand), padColor(job.defId), 0.35);
    }
  }

  function syncSelection(): void {
    syncGroup();
    const hero = selectedUid === null ? undefined : sim.state.heroes.find((h) => h.uid === selectedUid);
    selectionRing.visible = rangeRing.visible = hero !== undefined;
    if (!hero) return;
    const x = wx(hero.col + 0.5);
    const z = wz(hero.row + 0.5);
    const pulse = 1 + Math.sin(clock * 5) * 0.04;
    selectionRing.position.set(x, TILE_HEIGHT + 0.03, z);
    selectionRing.scale.setScalar(pulse);
    rangeRing.position.set(x, TILE_HEIGHT + 0.05, z);
    rangeRing.scale.setScalar(hero.stats.range * CELL);
  }

  const raycaster = new Raycaster();
  const ndc = new Vector2();
  let press: { x: number; y: number; button: number } | null = null;
  let placing = false;

  /** Points the picking ray through a screen position. */
  function aim(clientX: number, clientY: number): void {
    const rect = canvas.getBoundingClientRect();
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
  }
  function heroUnder(clientX: number, clientY: number): number | null {
    aim(clientX, clientY);
    const roots: Object3D[] = [];
    for (const view of heroViews.values()) roots.push(view.root);
    const hit = raycaster.intersectObjects(roots, true)[0];
    for (let node: Object3D | null = hit?.object ?? null; node; node = node.parent) {
      if (typeof node.userData.heroUid === 'number') return node.userData.heroUid;
    }
    return null;
  }
  const tilePlane = new Plane(new Vector3(0, 1, 0), -TILE_HEIGHT);
  const planeHit = new Vector3();
  /** The building under the pointer: its drawn meshes, or the ground it stands on. */
  function buildingUnder(clientX: number, clientY: number): BuildingId | null {
    aim(clientX, clientY);
    const hit = buildings.pick(raycaster);
    if (hit) return hit;
    const cell = cellUnder();
    if (!cell) return null;
    const spec = specs.find((b) => cell.col >= b.col && cell.col < b.col + b.cols && cell.row >= b.row && cell.row < b.row + b.rows);
    return spec?.id ?? null;
  }
  /** The map cell under the pointer, or null. Call after aim. */
  function cellUnder(): { col: number; row: number } | null {
    if (!raycaster.ray.intersectPlane(tilePlane, planeHit)) return null;
    const col = Math.floor(planeHit.x / CELL + cols / 2);
    const row = Math.floor(planeHit.z / CELL + rows / 2);
    return col < 0 || row < 0 || col >= cols || row >= rows ? null : { col, row };
  }
  /** Where the pointer last was over the battlefield, for the placing mark. */
  let pointer: { x: number; y: number } | null = null;
  // The drag box is a plain DOM rectangle over the canvas: drawn only while a left drag is under way.
  const dragBox = document.createElement('div');
  dragBox.className = 'drag-box';
  Object.assign(dragBox.style, {
    position: 'fixed',
    display: 'none',
    pointerEvents: 'none',
    zIndex: '2',
    border: '1px solid rgba(120, 230, 200, 0.9)',
    background: 'rgba(120, 230, 200, 0.12)',
    boxShadow: '0 0 0 1px rgba(0, 0, 0, 0.35)',
  });
  container.appendChild(dragBox);
  let dragging = false;
  function drawDragBox(x: number, y: number): void {
    if (!press) return;
    dragBox.style.display = 'block';
    dragBox.style.left = `${Math.min(press.x, x)}px`;
    dragBox.style.top = `${Math.min(press.y, y)}px`;
    dragBox.style.width = `${Math.abs(x - press.x)}px`;
    dragBox.style.height = `${Math.abs(y - press.y)}px`;
  }
  /** Heroes on the field whose body, at chest height, is inside a screen rectangle. */
  function heroesInBox(x0: number, y0: number, x1: number, y1: number): number[] {
    const rect = canvas.getBoundingClientRect();
    const left = Math.min(x0, x1);
    const right = Math.max(x0, x1);
    const top = Math.min(y0, y1);
    const bottom = Math.max(y0, y1);
    const inside: number[] = [];
    for (const hero of sim.state.heroes) {
      projected.set(wx(hero.col + 0.5), TILE_HEIGHT + HERO_CHEST, wz(hero.row + 0.5)).project(camera);
      const sx = rect.left + ((projected.x + 1) / 2) * rect.width;
      const sy = rect.top + ((1 - projected.y) / 2) * rect.height;
      if (sx >= left && sx <= right && sy >= top && sy <= bottom) inside.push(hero.uid);
    }
    return inside;
  }
  /** Whether the Builder's body, at chest height, is inside a screen rectangle (ask A08: drag-select the Builder). */
  function builderInBox(x0: number, y0: number, x1: number, y1: number): boolean {
    const rect = canvas.getBoundingClientRect();
    projected.set(builderPose.x, TILE_HEIGHT + 0.9, builderPose.z).project(camera);
    const sx = rect.left + ((projected.x + 1) / 2) * rect.width;
    const sy = rect.top + ((1 - projected.y) / 2) * rect.height;
    return sx >= Math.min(x0, x1) && sx <= Math.max(x0, x1) && sy >= Math.min(y0, y1) && sy <= Math.max(y0, y1);
  }
  const onPointerMove = (e: PointerEvent): void => {
    pointer = { x: e.clientX, y: e.clientY };
    if (press && press.button === 0 && !placing && (dragging || Math.hypot(e.clientX - press.x, e.clientY - press.y) > CLICK_SLOP)) {
      dragging = true;
      drawDragBox(e.clientX, e.clientY);
    }
    const building = press || placing ? null : buildingUnder(e.clientX, e.clientY);
    if (building !== hoverBuilding) {
      hoverBuilding = building;
      buildings.setHover(building);
      for (const [id, tag] of tags) tag.classList.toggle('hover', id === building);
    }
    // The Builder and enemies can be clicked too, so they take the pointer cursor.
    const overUnit = building === null && !press && !placing && (builderUnder(e.clientX, e.clientY) || enemyUnder(e.clientX, e.clientY) !== null);
    canvas.style.cursor = building || overUnit ? 'pointer' : '';
  };
  const onPointerLeave = (): void => {
    pointer = null;
  };
  const projected = new Vector3();
  const pickPoint = { x: 0, y: 0 };
  /** The enemy whose body is nearest to the pointer on screen, within a small radius. */
  function builderUnder(clientX: number, clientY: number): boolean {
    aim(clientX, clientY);
    return builder.pick(raycaster);
  }
  function enemyUnder(clientX: number, clientY: number, reach = ENEMY_PICK_PIXELS): number | null {
    const rect = canvas.getBoundingClientRect();
    let best: number | null = null;
    let bestDistance = reach;
    for (const e of sim.state.enemies) {
      pointAt(sim.map, e.dist, pickPoint);
      projected.set(wx(pickPoint.x), ENEMY_RADIUS, wz(pickPoint.y)).project(camera);
      const sx = rect.left + ((projected.x + 1) / 2) * rect.width;
      const sy = rect.top + ((1 - projected.y) / 2) * rect.height;
      const distance = Math.hypot(sx - clientX, sy - clientY);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = e.id;
      }
    }
    return best;
  }
  function onPointerDown(e: PointerEvent): void {
    if (e.button === 0 || e.button === 2) press = { x: e.clientX, y: e.clientY, button: e.button };
    // The drag box keeps following the pointer over the HUD and past the window edge, and a right-click released
    // over the HUD still gives its order.
    if (e.button === 0 || e.button === 2) {
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // A pointer the browser no longer tracks (or a scripted event) cannot be captured; the box still works over the canvas.
      }
    }
  }
  function onPointerUp(e: PointerEvent): void {
    if (!press || e.button !== press.button) return;
    const moved = Math.hypot(e.clientX - press.x, e.clientY - press.y);
    const from = press;
    press = null;
    if (dragging) {
      dragging = false;
      dragBox.style.display = 'none';
      input.onBoxSelect?.(heroesInBox(from.x, from.y, e.clientX, e.clientY), builderInBox(from.x, from.y, e.clientX, e.clientY));
      return;
    }
    if (moved > (e.button === 2 ? RIGHT_CLICK_SLOP : CLICK_SLOP)) return;
    if (e.button === 2) {
      // An unfinished hero is an exact pick, so she goes first (the Builder goes to her); then the enemy
      // circle; then the ground. A finished hero lets the click through, so focus fire still reaches an
      // enemy behind her.
      const hero = heroUnder(e.clientX, e.clientY);
      if (hero !== null && (sim.state.heroes.find((h) => h.uid === hero)?.progress ?? 1) < 1) {
        input.onHeroRightClick?.(hero);
        return;
      }
      const enemy = enemyUnder(e.clientX, e.clientY, ENEMY_RIGHT_PICK_PIXELS);
      if (enemy !== null) {
        input.onEnemyClick?.(enemy);
        return;
      }
      // The exact point on the ground, in cells (ask A44: the Builder walks to the spot clicked). Just past the
      // map's edge it is the nearest point on the map, so a click on the island's rim still gives an order.
      aim(e.clientX, e.clientY);
      if (!raycaster.ray.intersectPlane(tilePlane, planeHit)) return;
      const x = Math.min(cols - 0.001, Math.max(0, planeHit.x / CELL + cols / 2));
      const y = Math.min(rows - 0.001, Math.max(0, planeHit.z / CELL + rows / 2));
      if (input.onGroundRightClick?.(Math.floor(x), Math.floor(y), x, y)) {
        moveMarker.show((x - cols / 2) * CELL, planeHit.y, (y - rows / 2) * CELL);
      }
      return;
    }
    // Left click while placing means the ground cell under the pointer, whatever stands in front of
    // it: a hero is taller than a cell and covers the lawn behind it. Every map cell is reported and
    // the game says why a hero cannot stand there. Placement ends with Cancel or Escape, never by a
    // misclick.
    if (placing) {
      aim(e.clientX, e.clientY);
      const cell = cellUnder();
      if (cell) input.onTileClick?.(cell.col, cell.row);
      return;
    }
    // Otherwise a hero is selected, the Builder is selected, a building opens its window, an enemy shows
    // its stats, and empty ground clears the selection. Exact picks go first; the enemy pick is a
    // generous circle on screen and would otherwise take clicks meant for what stands beside the road.
    const hero = heroUnder(e.clientX, e.clientY);
    if (hero === null) {
      if (builderUnder(e.clientX, e.clientY)) {
        input.onBuilderClick?.();
        return;
      }
      const building = buildingUnder(e.clientX, e.clientY);
      if (building !== null) {
        input.onBuildingClick?.(building);
        return;
      }
      const enemy = enemyUnder(e.clientX, e.clientY);
      if (enemy !== null) {
        input.onEnemySelect?.(enemy);
        return;
      }
    }
    selectedUid = hero;
    input.onSelect?.(hero);
  }
  const onContextMenu = (e: Event): void => e.preventDefault();
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('contextmenu', onContextMenu);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerleave', onPointerLeave);

  // ---------- enemies ----------
  const bodies = createEnemyBodies(scene, ENEMY_RADIUS);
  const barGeometry = track(new PlaneGeometry(1, 1));
  const hpBackMesh = new InstancedMesh(barGeometry, track(new MeshBasicMaterial({ color: COLORS.hpBack, toneMapped: false })), MAX_ENEMIES);
  const hpFillMesh = new InstancedMesh(barGeometry, track(new MeshBasicMaterial({ color: COLORS.hpFill, toneMapped: false })), MAX_ENEMIES);
  for (const mesh of [hpBackMesh, hpFillMesh]) {
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false; // instances move every frame; the bounding sphere would be stale
    mesh.count = 0;
    scene.add(mesh);
  }
  hpFillMesh.renderOrder = 1;

  const enemyColors = new Map<string, Color>();
  const enemyScales = new Map<string, number>();
  for (const def of sim.content.enemies) {
    enemyColors.set(def.id, new Color(def.visual.color));
    enemyScales.set(def.id, def.visual.scale);
  }
  const scaleOfEnemy = (enemyId: number): number => {
    const enemy = sim.state.enemies.find((e) => e.id === enemyId);
    return enemy ? (enemyScales.get(enemy.defId) ?? 1) : 1;
  };
  const white = new Color('#ffffff');
  /**
   * Ids of the portal contract enemies drawn last frame. The sim's kill event does not say whether an enemy came
   * through the Portal, so a body still falling under a blow in flight looks its kind up here.
   */
  let portalIds = new Set<number>();
  let nextPortalIds = new Set<number>();
  /** Enemy id to hit flash strength, 1 on the hit frame and fading to 0. */
  const flashes = new Map<number, number>();
  const flash = (enemyId: number, strength: number): void => {
    flashes.set(enemyId, Math.max(flashes.get(enemyId) ?? 0, strength));
  };
  const point = { x: 0, y: 0 };
  const ahead = { x: 0, y: 0 };
  const position = new Vector3();
  const scale = new Vector3();
  const right = new Vector3();
  let clock = 0;

  function syncEnemies(alpha: number, dt: number): void {
    const enemies = sim.state.enemies;
    const count = Math.min(enemies.length, MAX_ENEMIES);
    let bars = 0;
    right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    let lead = 0;
    nextPortalIds.clear();
    bodies.begin();
    for (let i = 0; i < count; i++) {
      const e = enemies[i]!;
      const dist = combat.bodyDist(e.id, e.prevDist + (e.dist - e.prevDist) * alpha);
      // Over its first cell an enemy grows out of the rift, still glowing with it.
      rift.emerge(dist, emerging);
      const k = (enemyScales.get(e.defId) ?? 1) * emerging.scale;
      if (dist > lead) lead = dist;
      pointAt(sim.map, dist, point);
      // Facing: towards a point a little further along the road.
      pointAt(sim.map, dist + 0.2, ahead);
      const hop = Math.abs(Math.sin(clock * 7 + e.id)) * 0.14 * k + combat.lift(e.id);
      const x = wx(point.x);
      const z = wz(point.y);
      const yaw = Math.atan2(wx(ahead.x) - x, wz(ahead.y) - z);
      // A hit turns the body white for a moment and puffs it up a little.
      const hit = Math.max(flashes.get(e.id) ?? 0, emerging.glow);
      if (e.contractId !== null) nextPortalIds.add(e.id);
      bodies.add(bodyKind(e.defId, e.contractId !== null), e.id, x, z, yaw, k, hit, enemyColors.get(e.defId) ?? white, hop);

      if (e.hp < e.maxHp) {
        // The bar drops when the blow lands on screen, not when the sim dealt it.
        const ratio = Math.max(0, Math.min(e.maxHp, e.hp + combat.pending(e.id)) / e.maxHp);
        const width = 1.0 * Math.max(1, k * 0.8);
        const barY = ENEMY_RADIUS * 2 * k + 0.5;
        hpBackMesh.setMatrixAt(bars, matrix.compose(position.set(x, barY, z), camera.quaternion, scale.set(width, 0.13, 1)));
        // The fill shrinks towards its left edge.
        position.set(x, barY, z).addScaledVector(right, (-width * (1 - ratio)) / 2);
        hpFillMesh.setMatrixAt(bars, matrix.compose(position, camera.quaternion, scale.set(width * ratio, 0.13, 1)));
        bars++;
      }
    }
    const drawn = nextPortalIds;
    nextPortalIds = portalIds;
    portalIds = drawn;
    combat.drawGhosts(bodies);
    bodies.end(dt);
    danger = Math.min(1, Math.max(0, (lead - (sim.map.length - 4)) / 4));
    hpBackMesh.count = bars;
    hpFillMesh.count = bars;
    hpBackMesh.instanceMatrix.needsUpdate = true;
    hpFillMesh.instanceMatrix.needsUpdate = true;
  }

  // ---------- combat effects ----------
  const effects = createEffects(scene, lowQuality ? 'low' : 'high');
  const levelColor = new Color(COLORS.levelUp);
  const heroByUid = (uid: number): Hero | undefined => sim.state.heroes.find((h) => h.uid === uid);
  const feet = (hero: Hero, out: Vector3): Vector3 => out.set(wx(hero.col + 0.5), TILE_HEIGHT + 0.05, wz(hero.row + 0.5));
  const head = (hero: Hero, out: Vector3): Vector3 => out.set(wx(hero.col + 0.5), TILE_HEIGHT + HERO_HEIGHT * 1.15, wz(hero.row + 0.5));
  const above = (at: Vector3, lift: number): Vector3 => at.clone().setY(at.y + lift);
  // Attacks, spells and kills: projectiles and casts that carry each hit's feedback to the moment it lands.
  const combat = createCombatView({
    sim,
    scene,
    effects,
    floaters,
    quality: lowQuality ? 'low' : 'high',
    heroViews,
    wx,
    wz,
    enemyRadius: ENEMY_RADIUS,
    enemyColor: (defId) => enemyColors.get(defId) ?? white,
    enemyScale: (defId) => enemyScales.get(defId) ?? 1,
    enemyBody: (enemyId, defId) => bodyKind(defId, portalIds.has(enemyId)),
    flash,
    onLand: (landing) => {
      // Ask A47: the big moments knock the camera. An ultimate landing, an elite or a boss falling.
      if (landing.kind === 'cast' && landing.big) rts.shake(0.42);
      else if (landing.kind === 'kill') {
        const kind = sim.enemyDefs.get(landing.enemyDefId)?.kind;
        if (kind === 'boss') rts.shake(0.75);
        else if (kind === 'elite') rts.shake(0.4);
      }
      input.onLand?.(landing);
    },
  });

  // ---------- per-frame view of the world ----------
  /** Cells that hold a hero, with the colour of the pad under it: her level's tier (ask A05), grey at level 1. */
  const occupied = new Map<number, PadMark>();
  const tierColors = new Map<string, Color>();
  const tierColor = (level: number): Color => {
    const hex = levelTier(level).color;
    let color = tierColors.get(hex);
    if (!color) tierColors.set(hex, (color = new Color(hex)));
    return color;
  };
  const padColors = new Map<string, Color>();
  const padColor = (defId: string): Color => {
    let color = padColors.get(defId);
    if (!color) padColors.set(defId, (color = new Color(sim.heroDefs.get(defId)?.visual.color ?? '#ffffff')));
    return color;
  };
  const padMarks = new Map<number, PadMark>();
  const padMark = (uid: number, color: Color, bright: number): PadMark => {
    let mark = padMarks.get(uid);
    if (!mark) padMarks.set(uid, (mark = { color, bright }));
    mark.color = color;
    mark.bright = bright;
    return mark;
  };
  let aspect = 1;

  // ---------- sizing ----------
  /** The canvas always fills its container: any window size, no letterbox. */
  function resize(): void {
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, maxPixelRatio);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    postfx.resize(width, height, dpr);
    rts.setViewport(width, height);
    aspect = width / height;
  }
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();

  const api: Battlefield = {
    render(alpha, dt) {
      clock += dt;
      rts.update(dt);
      syncHeroes(dt);
      syncSelection();
      syncInspect(alpha);
      syncBuilder(alpha, dt);
      occupied.clear();
      for (const hero of sim.state.heroes) {
        // An unfinished hero's pad is dim and brightens as the Builder finishes her.
        const color = tierColor(hero.level);
        occupied.set(hero.row * cols + hero.col, padMark(hero.uid, color, hero.progress >= 1 ? 1 : 0.35 + 0.45 * hero.progress));
      }
      let hover: { col: number; row: number } | null = null;
      if (placing && pointer) {
        aim(pointer.x, pointer.y);
        hover = cellUnder();
      }
      world.update(clock, { x: rts.view.x, z: rts.view.z, distance: rts.view.distance, aspect }, placing, occupied, hover, dt);
      for (const [id, value] of flashes) {
        const next = value - dt * FLASH_FADE;
        if (next <= 0) flashes.delete(id);
        else flashes.set(id, next);
      }
      syncEnemies(alpha, dt);
      combat.update(dt, alpha, camera);
      effects.update(dt, camera);
      rift.update(dt, camera);
      ward.update(dt, camera, sim.state.baseHp, danger);
      buildings.update(dt);
      postfx.render(world.weather, clock);
      placeTags();
      floaters.update(dt, camera, container.clientWidth, container.clientHeight);
    },

    onEvents(events) {
      for (const e of events) {
        switch (e.type) {
          case 'damage':
          case 'kill':
          case 'abilityCast':
            combat.handle(e);
            break;
          case 'itemDropped': {
            const name = sim.itemDefs.get(e.itemId)?.name;
            if (name) floaters.pop(new Vector3(wx(e.x), ENEMY_RADIUS * 2 + 0.6, wz(e.y)), name, 'drop', DROP_COLOR[e.rarity]);
            effects.rise(new Vector3(wx(e.x), 0, wz(e.y)), new Color(DROP_COLOR[e.rarity]));
            break;
          }
          case 'expeditionReturned': {
            // Ask A27: she comes back through the Portal. Her name and what she brought rise over it.
            const at = tagAnchors.get('portal');
            const name = sim.heroDefs.get(e.heroId)?.name ?? '';
            if (!at || !name) break;
            const item = e.itemId ? sim.itemDefs.get(e.itemId) : undefined;
            floaters.pop(at.clone(), item ? `${name}: ${item.name}` : `${name} came back empty-handed`, 'drop', item ? DROP_COLOR[item.rarity] : '#b8c1ca');
            floaters.pop(at.clone().setY(at.y - 0.9), `+${e.gold}`, 'gold');
            if (item) effects.rise(at.clone().setY(0), new Color(DROP_COLOR[item.rarity]));
            break;
          }
          case 'portalUnlocked': {
            const at = tagAnchors.get('portal');
            // Say what kind of thing opened (ask A49: the owner could not tell what an unlock meant).
            const what = e.kind === 'perk' ? 'New Portal perk' : 'New expedition';
            if (at) floaters.pop(at.clone().setY(at.y + 0.9), `${what}: ${e.name}`, 'level');
            break;
          }
          case 'leak': {
            ward.leak();
            rts.shake(0.35);
            floaters.alarm();
            floaters.pop(above(ward.crystal, 1.1), `−${e.hpLost}`, 'leak');
            effects.ring(ward.seal, leakColor, 2.4 * CELL, 0.6);
            effects.burst(ward.seal, leakColor, 1.2);
            effects.debris(ward.crystal, leakColor, 10, 4, 0.08);
            break;
          }
          case 'heroFinished': {
            // Finished: a burst of her colour from the pad, a ring, and a word over her head.
            const hero = heroByUid(e.heroUid);
            if (!hero) break;
            const color = padColor(hero.defId);
            const at = feet(hero, new Vector3());
            effects.rise(at, color);
            effects.ring(at, color, 1.7, 0.55);
            effects.burst(above(at, HERO_HEIGHT * 0.5), color, 0.9);
            effects.debris(above(at, 0.3), color, lowQuality ? 6 : 12, 3.2, 0.07);
            floaters.pop(head(hero, new Vector3()), 'Ready', 'level');
            break;
          }
          case 'levelUp': {
            const hero = heroByUid(e.heroUid);
            if (!hero) break;
            effects.rise(feet(hero, new Vector3()), levelColor);
            floaters.pop(head(hero, new Vector3()), `Level ${e.level}`, 'level');
            break;
          }
          default:
            break;
        }
      }
      combat.endBatch();
    },

    select(heroUid) {
      selectedUid = heroUid;
    },

    selectGroup(heroUids) {
      groupUids = [...heroUids];
    },

    inspect(enemyId) {
      inspectedId = enemyId;
    },

    selectBuilder(on) {
      builder.setSelected(on);
    },

    setPlacing(active) {
      placing = active;
    },

    setOpenBuilding(id) {
      const open = specs.find((b) => b.id === id)?.id ?? null;
      if (open === openBuilding) return;
      openBuilding = open;
      buildings.setOpen(open);
      for (const [key, tag] of tags) tag.classList.toggle('open', key === open);
    },

    lookAt(col, row) {
      rts.lookAt(wx(col + 0.5), wz(row + 0.5));
    },

    setEdgePan(on) {
      rts.setEdgePan(on);
    },

    setUiScale(scale) {
      uiScale = Number.isFinite(scale) ? Math.min(1.5, Math.max(0.5, scale)) : 1;
    },

    dispose() {
      observer.disconnect();
      window.removeEventListener('keydown', onWeatherKey);
      if (weatherToastTimer) clearTimeout(weatherToastTimer);
      weatherToast.remove();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      rts.dispose();
      postfx.dispose();
      world.dispose();
      buildings.dispose();
      combat.dispose();
      rift.dispose();
      ward.dispose();
      builder.dispose();
      progressRings.dispose();
      heroMarks.dispose();
      moveMarker.dispose();
      effects.dispose();
      floaters.dispose();
      tagLayer.remove();
      dragBox.remove();
      for (const view of heroViews.values()) view.dispose();
      heroVisuals.dispose();
      bodies.dispose();
      for (const d of disposables) d.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
  // Dev builds expose the view so a capture script can aim the camera, and click a cell where the player would
  // (`screenOf`: page pixels of a cell's centre on the ground). Not present in production.
  if (import.meta.env.DEV) {
    const screenOf = (col: number, row: number): { x: number; y: number } => {
      const p = new Vector3(wx(col + 0.5), 0, wz(row + 0.5)).project(camera);
      const rect = canvas.getBoundingClientRect();
      return { x: Math.round(rect.left + ((p.x + 1) / 2) * rect.width), y: Math.round(rect.top + ((1 - p.y) / 2) * rect.height) };
    };
    (window as unknown as { __battlefield?: Battlefield & { screenOf: typeof screenOf; info: typeof renderer.info; shake: (t: number) => void; cameraAt: () => number[] } }).__battlefield = {
      ...api,
      screenOf,
      info: renderer.info,
      shake: (t: number) => rts.shake(t),
      cameraAt: () => camera.position.toArray(),
    };
  }
  return api;
}
