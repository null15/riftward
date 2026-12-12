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
  MeshStandardMaterial,
  type Object3D,
  OctahedronGeometry,
  PCFShadowMap,
  Plane,
  PlaneGeometry,
  Quaternion,
  Raycaster,
  Scene,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { pointAt, type AttackFx, type HeroState as Hero, type Rarity, type Sim, type SimEvent } from '@/sim';
import { createBuilder } from './builder';
import { createBuildings, type BuildingId, type BuildingSpec } from './buildings';
import { createRtsCamera } from './camera';
import { createEffects } from './effects';
import { createEnemyBodies } from './enemies';
import { createFloaters } from './floaters';
import { createHeroVisuals, type HeroVisual } from './heroes';
import { CELL, HERO_HEIGHT, TILE_HEIGHT } from './layout';
import { ringGlowTexture } from './procedural';
import { createWorld } from './world';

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
  /** Left drag on the field, as in Warcraft III: the heroes on the field inside the box, maybe none. */
  onBoxSelect?(heroUids: number[]): void;
  /** Left click on an enemy: show its stats. */
  onEnemySelect?(enemyId: number): void;
  /** Left click on the Builder. */
  onBuilderClick?(): void;
  /** Left click on a building or its nameplate. */
  onBuildingClick?(id: string): void;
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
/** A right click picks the nearest enemy within this many pixels. */
const ENEMY_PICK_PIXELS = 36;
/** Height above the tile, in world units, of the point a drag box must enclose to take a hero (a hero is 2.4 tall). */
const HERO_CHEST = 1.2;

const COLORS = {
  rift: '#b24cff',
  core: '#6fe9ff',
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
  common: '#e3e8ec',
  uncommon: '#6fdc9a',
  rare: '#6fb6ff',
  epic: '#d58cff',
  legendary: '#f3c560',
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
  const frame: { x: number; y: number; z: number }[] = [{ x: wx(entry.x), y: 3, z: wz(entry.y) }];
  const frameCell = (c: number, r: number, pad: number): void => {
    for (const dc of [0, 1]) {
      for (const dr of [0, 1]) frame.push({ x: wx(c + dc) + (dc * 2 - 1) * pad, y: 0, z: wz(r + dr) + (dr * 2 - 1) * pad });
    }
  };
  for (const key of sim.map.pathTiles) frameCell(key % cols, Math.floor(key / cols), 0.4);
  for (const key of sim.map.buildTiles) {
    const c = key % cols;
    const r = Math.floor(key / cols);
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

  // ---------- static world ----------
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(resource: T): T => {
    disposables.push(resource);
    return resource;
  };
  const matrix = new Matrix4();

  const exit = sim.map.points[sim.map.points.length - 1]!;
  const rift = new Mesh(
    track(new TorusGeometry(0.9, 0.14, 10, 32)),
    track(new MeshStandardMaterial({ color: COLORS.rift, emissive: COLORS.rift, emissiveIntensity: 1.6 })),
  );
  rift.position.set(wx(entry.x), 1.2, wz(entry.y));
  rift.rotation.y = Math.PI / 2;
  scene.add(rift);
  const coreMaterial = track(new MeshStandardMaterial({ color: COLORS.core, emissive: COLORS.core, emissiveIntensity: 1.1 }));
  const core = new Mesh(track(new OctahedronGeometry(0.8)), coreMaterial);
  const coreColor = new Color(COLORS.core);
  const leakColor = new Color(COLORS.leak);
  /** 1 right after a leak, falling to 0: the core swells and burns red. */
  let coreKick = 0;
  core.position.set(wx(exit.x), 1.5, wz(exit.y));
  scene.add(core);

  // ---------- buildings ----------
  // Each building opens a window of the HUD. Its nameplate is a DOM element over the canvas, so it shares the HUD's
  // type and stays crisp. It follows the building as the camera moves, and when the building is off screen it waits
  // at the nearest edge with an arrow, so every building can be found and clicked from any view.
  const specs: BuildingSpec[] = (sim.map.def.buildings ?? []).filter((b): b is BuildingSpec => labels.some((l) => l.id === b.id));
  const buildings = createBuildings(specs, (c, r) => new Vector3(wx(c), 0, wz(r)), lowQuality ? 'low' : 'high');
  scene.add(buildings.group);
  // The Builder stands on its own cell off the road (src/render/builder.ts); maps without a spot have none.
  const builderSpot = sim.map.def.builder;
  const builder = builderSpot ? createBuilder(scene, wx(builderSpot[0] + 0.5), TILE_HEIGHT, wz(builderSpot[1] + 0.5)) : null;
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
    const arrow = document.createElement('span');
    arrow.className = 'arrow';
    tag.append(arrow);
    tagLayer.append(tag);
    tags.set(spec.id, tag);
    tagAnchors.set(spec.id, buildings.anchor(spec.id).clone());
  }
  const tagPoint = new Vector3();
  /** Screen margins the nameplates keep when they wait at an edge: clear of the top bar, the hero column and Start wave. */
  const TAG_EDGE = { top: 72, bottom: 80, left: 80, right: 16 };
  function placeTags(): void {
    const width = container.clientWidth;
    const height = container.clientHeight;
    for (const [id, tag] of tags) {
      tagPoint.copy(tagAnchors.get(id)!).project(camera);
      // Above the anchor, centred on it, in CSS pixels.
      let x = ((tagPoint.x + 1) / 2) * width;
      let y = ((1 - tagPoint.y) / 2) * height;
      const w = tag.offsetWidth;
      const h = tag.offsetHeight;
      const minX = TAG_EDGE.left + w / 2;
      const maxX = width - TAG_EDGE.right - w / 2;
      const minY = TAG_EDGE.top + h;
      const maxY = height - TAG_EDGE.bottom;
      let side = '';
      if (x < minX) side = 'w';
      else if (x > maxX) side = 'e';
      if (y < minY) side = 'n' + side;
      else if (y > maxY) side = 's' + side;
      x = Math.min(maxX, Math.max(minX, x));
      y = Math.min(maxY, Math.max(minY, y));
      tag.style.transform = `translate(${Math.round(x - w / 2)}px, ${Math.round(y - h)}px)`;
      if (tag.dataset.side !== side) tag.dataset.side = side;
    }
  }
  let openBuilding: BuildingId | null = null;
  let hoverBuilding: BuildingId | null = null;

  // ---------- heroes ----------
  const heroVisuals = createHeroVisuals();
  const heroViews = new Map<number, HeroVisual>();
  const seen = new Set<number>();

  function syncHeroes(dt: number): void {
    seen.clear();
    for (const hero of sim.state.heroes) {
      seen.add(hero.uid);
      let view = heroViews.get(hero.uid);
      if (!view) {
        view = heroVisuals.create(hero.defId, sim.heroDefs.get(hero.defId)?.visual.color ?? '#ffffff', hero.uid);
        heroViews.set(hero.uid, view);
        scene.add(view.root);
      }
      view.root.position.set(wx(hero.col + 0.5), TILE_HEIGHT, wz(hero.row + 0.5));
      view.update(dt);
    }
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

  /** The Builder turns to the focus-fire target, points when the order is new, and marks the target. */
  function syncBuilder(alpha: number, dt: number): void {
    if (!builder) return;
    const focusId = sim.state.focusId;
    const enemy = focusId === null ? undefined : sim.state.enemies.find((e) => e.id === focusId && e.hp > 0);
    let top = 0;
    if (enemy) {
      const k = scaleOfEnemy(enemy.id);
      pointAt(sim.map, enemy.prevDist + (enemy.dist - enemy.prevDist) * alpha, inspectPoint);
      focusAt.set(wx(inspectPoint.x), ENEMY_RADIUS * k, wz(inspectPoint.y));
      top = ENEMY_RADIUS * 2 * k + 0.5;
    }
    builder.update(dt, clock, enemy ? focusAt : null, top, enemy !== undefined && focusId !== lastFocusId);
    lastFocusId = enemy ? focusId : null;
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
    if (!builder) return false;
    aim(clientX, clientY);
    return builder.pick(raycaster);
  }
  function enemyUnder(clientX: number, clientY: number): number | null {
    const rect = canvas.getBoundingClientRect();
    let best: number | null = null;
    let bestDistance = ENEMY_PICK_PIXELS;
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
    // The drag box keeps following the pointer over the HUD and past the window edge.
    if (e.button === 0) {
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
      input.onBoxSelect?.(heroesInBox(from.x, from.y, e.clientX, e.clientY));
      return;
    }
    if (moved > CLICK_SLOP) return;
    if (e.button === 2) {
      const enemy = enemyUnder(e.clientX, e.clientY);
      if (enemy !== null) input.onEnemyClick?.(enemy);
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
  const white = new Color('#ffffff');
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
    bodies.begin();
    for (let i = 0; i < count; i++) {
      const e = enemies[i]!;
      const k = enemyScales.get(e.defId) ?? 1;
      const dist = e.prevDist + (e.dist - e.prevDist) * alpha;
      pointAt(sim.map, dist, point);
      // Facing: towards a point a little further along the road.
      pointAt(sim.map, dist + 0.2, ahead);
      const hop = Math.abs(Math.sin(clock * 7 + e.id)) * 0.14 * k;
      const x = wx(point.x);
      const z = wz(point.y);
      const yaw = Math.atan2(wx(ahead.x) - x, wz(ahead.y) - z);
      // A hit turns the body white for a moment and puffs it up a little.
      const hit = flashes.get(e.id) ?? 0;
      bodies.add(e.defId, e.id, x, z, yaw, k, hit, enemyColors.get(e.defId) ?? white, hop);

      if (e.hp < e.maxHp) {
        const ratio = Math.max(0, e.hp / e.maxHp);
        const width = 1.0 * Math.max(1, k * 0.8);
        const barY = ENEMY_RADIUS * 2 * k + 0.5;
        hpBackMesh.setMatrixAt(bars, matrix.compose(position.set(x, barY, z), camera.quaternion, scale.set(width, 0.13, 1)));
        // The fill shrinks towards its left edge.
        position.set(x, barY, z).addScaledVector(right, (-width * (1 - ratio)) / 2);
        hpFillMesh.setMatrixAt(bars, matrix.compose(position, camera.quaternion, scale.set(width * ratio, 0.13, 1)));
        bars++;
      }
    }
    bodies.end(dt);
    hpBackMesh.count = bars;
    hpFillMesh.count = bars;
    hpBackMesh.instanceMatrix.needsUpdate = true;
    hpFillMesh.instanceMatrix.needsUpdate = true;
  }

  // ---------- combat effects ----------
  const effects = createEffects(scene, lowQuality ? 'low' : 'high');
  const emberColor = new Color(COLORS.ember);
  const levelColor = new Color(COLORS.levelUp);
  const heroColors = new Map<string, Color>();
  const heroColor = (defId: string): Color => {
    let color = heroColors.get(defId);
    if (!color) heroColors.set(defId, (color = new Color(sim.heroDefs.get(defId)?.visual.color ?? '#ffffff')));
    return color;
  };
  const heroFx = (defId: string): AttackFx => sim.heroDefs.get(defId)?.visual.fx ?? 'slash';
  const heroByUid = (uid: number): Hero | undefined => sim.state.heroes.find((h) => h.uid === uid);
  /** Where a hero's attack leaves from: her hands, about chest high. */
  const hands = (hero: Hero, out: Vector3): Vector3 => out.set(wx(hero.col + 0.5), TILE_HEIGHT + HERO_HEIGHT * 0.62, wz(hero.row + 0.5));
  const feet = (hero: Hero, out: Vector3): Vector3 => out.set(wx(hero.col + 0.5), TILE_HEIGHT + 0.05, wz(hero.row + 0.5));
  const head = (hero: Hero, out: Vector3): Vector3 => out.set(wx(hero.col + 0.5), TILE_HEIGHT + HERO_HEIGHT * 1.15, wz(hero.row + 0.5));
  const scaleOfEnemy = (enemyId: number): number => {
    const enemy = sim.state.enemies.find((e) => e.id === enemyId);
    return enemy ? (enemyScales.get(enemy.defId) ?? 1) : 1;
  };
  /** The live body position of an enemy, for a bolt in flight. False once it is gone. */
  const locate = (enemyId: number, out: Vector3): boolean => {
    const enemy = sim.state.enemies.find((e) => e.id === enemyId);
    if (!enemy) return false;
    pointAt(sim.map, enemy.dist, point);
    out.set(wx(point.x), ENEMY_RADIUS * (enemyScales.get(enemy.defId) ?? 1), wz(point.y));
    return true;
  };
  /** One basic attack and the hits its procs made in the same step (chain jumps, splash, pierce). */
  interface Strike {
    hero: Hero;
    enemyId: number;
    at: Vector3;
    crit: boolean;
    amount: number;
    procs: { enemyId: number; at: Vector3 }[];
    /** Kills this strike made, shown when it lands: a bolt's target must not burst before the bolt arrives. */
    kills: Extract<SimEvent, { type: 'kill' }>[];
  }
  const strikes: Strike[] = [];
  const lastStrike = new Map<number, Strike>();
  const above = (at: Vector3, lift: number): Vector3 => at.clone().setY(at.y + lift);

  function strike(s: Strike): void {
    const kind = heroFx(s.hero.defId);
    const color = heroColor(s.hero.defId);
    heroViews.get(s.hero.uid)?.attack(s.at.x, s.at.z);
    effects.attack(kind, hands(s.hero, new Vector3()), s.at, color, s.crit, s.enemyId, () => {
      flash(s.enemyId, 1);
      if (s.crit) floaters.pop(above(s.at, 0.9), `${Math.round(s.amount)}`, 'crit');
      let from = s.at;
      let fromId = s.enemyId;
      for (const proc of s.procs) {
        flash(proc.enemyId, 0.7);
        if (kind === 'lightning') {
          if (proc.enemyId !== fromId) effects.arc(from, proc.at, color);
          from = proc.at;
          fromId = proc.enemyId;
        } else {
          effects.spark(proc.at, color, 0.55);
        }
      }
      // A blow or bolt whose splash hit something shows the splash as a ring on the ground.
      if (s.procs.length > 0 && (kind === 'smash' || kind === 'orb')) effects.ring(s.at, color, 1.25 * CELL, 0.32);
      for (const kill of s.kills) killed(kill);
    });
  }

  function killed(e: Extract<SimEvent, { type: 'kill' }>): void {
    const k = enemyScales.get(e.enemyDefId) ?? 1;
    const body = new Vector3(wx(e.x), ENEMY_RADIUS * k, wz(e.y));
    effects.burst(body, enemyColors.get(e.enemyDefId) ?? white, k);
    if (e.gold > 0) floaters.pop(above(body, ENEMY_RADIUS * k + 0.3), `+${e.gold}`, 'gold');
    flashes.delete(e.enemyId);
  }

  // ---------- per-frame view of the world ----------
  /** Cells that hold a hero, with the colour of the pad under it. */
  const occupied = new Map<number, Color>();
  const padColors = new Map<string, Color>();
  const padColor = (defId: string): Color => {
    let color = padColors.get(defId);
    if (!color) padColors.set(defId, (color = new Color(sim.heroDefs.get(defId)?.visual.color ?? '#ffffff')));
    return color;
  };
  let aspect = 1;

  // ---------- sizing ----------
  /** The canvas always fills its container: any window size, no letterbox. */
  function resize(): void {
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPixelRatio));
    renderer.setSize(width, height, false);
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
      rift.rotation.x += dt * 1.5;
      core.rotation.y += dt * 0.8;
      syncHeroes(dt);
      syncSelection();
      syncInspect(alpha);
      syncBuilder(alpha, dt);
      occupied.clear();
      for (const hero of sim.state.heroes) occupied.set(hero.row * cols + hero.col, padColor(hero.defId));
      let hover: { col: number; row: number } | null = null;
      if (placing && pointer) {
        aim(pointer.x, pointer.y);
        hover = cellUnder();
      }
      world.update(clock, { x: rts.view.x, z: rts.view.z, distance: rts.view.distance, aspect }, placing, occupied, hover);
      for (const [id, value] of flashes) {
        const next = value - dt * FLASH_FADE;
        if (next <= 0) flashes.delete(id);
        else flashes.set(id, next);
      }
      syncEnemies(alpha, dt);
      effects.update(dt, camera, locate);
      if (coreKick > 0) {
        coreKick = Math.max(0, coreKick - dt * 1.6);
        core.scale.setScalar(1 + 0.45 * coreKick);
        coreMaterial.emissive.copy(coreColor).lerp(leakColor, coreKick);
        coreMaterial.color.copy(coreMaterial.emissive);
      }
      buildings.update(dt);
      renderer.render(scene, camera);
      placeTags();
      floaters.update(dt, camera, container.clientWidth, container.clientHeight);
    },

    onEvents(events) {
      strikes.length = 0;
      lastStrike.clear();
      const at = (enemyId: number, x: number, y: number): Vector3 => new Vector3(wx(x), ENEMY_RADIUS * scaleOfEnemy(enemyId), wz(y));
      for (const e of events) {
        switch (e.type) {
          case 'damage': {
            if (e.source === 'attack') {
              const hero = heroByUid(e.heroUid);
              if (!hero) {
                flash(e.enemyId, 1);
                break;
              }
              const s: Strike = { hero, enemyId: e.enemyId, at: at(e.enemyId, e.x, e.y), crit: e.crit, amount: e.amount, procs: [], kills: [] };
              strikes.push(s);
              lastStrike.set(hero.uid, s);
            } else if (e.source === 'proc') {
              const s = lastStrike.get(e.heroUid);
              const hit = at(e.enemyId, e.x, e.y);
              if (s) s.procs.push({ enemyId: e.enemyId, at: hit });
              else {
                const hero = heroByUid(e.heroUid);
                flash(e.enemyId, 0.7);
                effects.spark(hit, hero ? heroColor(hero.defId) : white, 0.55);
              }
            } else if (e.source === 'ability') {
              const hero = heroByUid(e.heroUid);
              const hit = at(e.enemyId, e.x, e.y);
              flash(e.enemyId, 1);
              effects.spark(hit, hero ? heroColor(hero.defId) : white, 1.2);
              floaters.pop(above(hit, 0.9), `${Math.round(e.amount)}`, e.crit ? 'crit' : 'ability');
            } else {
              // Burns tick quietly: a faint warm flicker, no number.
              flash(e.enemyId, 0.3);
              if (Math.random() < 0.5) effects.spark(at(e.enemyId, e.x, e.y), emberColor, 0.4);
            }
            break;
          }
          case 'kill': {
            // A kill by a bolt still in flight waits for the bolt; every other kill bursts now.
            const s = lastStrike.get(e.heroUid);
            const byBolt =
              s !== undefined && heroFx(s.hero.defId) === 'orb' && (s.enemyId === e.enemyId || s.procs.some((p) => p.enemyId === e.enemyId));
            if (byBolt) s.kills.push(e);
            else killed(e);
            break;
          }
          case 'itemDropped': {
            const name = sim.itemDefs.get(e.itemId)?.name;
            if (name) floaters.pop(new Vector3(wx(e.x), ENEMY_RADIUS * 2 + 0.6, wz(e.y)), name, 'drop', DROP_COLOR[e.rarity]);
            effects.rise(new Vector3(wx(e.x), 0, wz(e.y)), new Color(DROP_COLOR[e.rarity]));
            break;
          }
          case 'leak': {
            coreKick = 1;
            floaters.alarm();
            floaters.pop(above(core.position, 1.4), `−${e.hpLost}`, 'leak');
            effects.ring(core.position, leakColor, 2.4 * CELL, 0.6);
            break;
          }
          case 'levelUp': {
            const hero = heroByUid(e.heroUid);
            if (!hero) break;
            effects.rise(feet(hero, new Vector3()), levelColor);
            floaters.pop(head(hero, new Vector3()), `Level ${e.level}`, 'level');
            break;
          }
          case 'abilityCast': {
            const hero = heroByUid(e.heroUid);
            if (!hero) break;
            const color = heroColor(hero.defId);
            const name = sim.heroDefs.get(hero.defId)?.talents.find((t) => t.id === e.talentId)?.name;
            if (name) floaters.pop(head(hero, new Vector3()), name, 'cast', sim.heroDefs.get(hero.defId)?.visual.color);
            effects.rise(feet(hero, new Vector3()), color);
            if (e.targetId !== null) effects.ring(new Vector3(wx(e.x), 0, wz(e.y)), color, 1.6 * CELL, 0.45);
            break;
          }
          default:
            break;
        }
      }
      for (const s of strikes) strike(s);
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
      builder?.setSelected(on);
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

    dispose() {
      observer.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      rts.dispose();
      world.dispose();
      buildings.dispose();
      builder?.dispose();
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
  // Dev builds expose the view so a capture script can aim the camera. Not present in production.
  if (import.meta.env.DEV) (window as unknown as { __battlefield?: Battlefield }).__battlefield = api;
  return api;
}
