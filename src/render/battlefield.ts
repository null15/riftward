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
import { pointAt, type HeroState as Hero, type Sim, type SimEvent } from '@/sim';
import { createBuildings, type BuildingId, type BuildingSpec } from './buildings';
import { createRtsCamera } from './camera';
import { createCombatView } from './combat';
import { createEffects } from './effects';
import { createEnemyBodies } from './enemies';
import { createFloaters } from './floaters';
import { createHeroVisuals, type HeroVisual } from './heroes';
import { CELL, HERO_HEIGHT, TILE_HEIGHT } from './layout';
import { ringGlowTexture } from './procedural';
import { createRift } from './rift';
import { createWard } from './ward';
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

const COLORS = {
  selection: '#ffd66b',
  hpBack: '#0b0a12',
  hpFill: '#7be07b',
  ember: '#ff8a3d',
  leak: '#ff3b55',
  levelUp: '#ffd66b',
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
  // type and stays crisp. It follows the building as the camera moves, and when the building is off screen it waits
  // at the nearest edge with an arrow, so every building can be found and clicked from any view.
  const specs: BuildingSpec[] = (sim.map.def.buildings ?? []).filter((b): b is BuildingSpec => labels.some((l) => l.id === b.id));
  const buildings = createBuildings(specs, (c, r) => new Vector3(wx(c), 0, wz(r)), lowQuality ? 'low' : 'high');
  scene.add(buildings.group);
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

  function syncSelection(): void {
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
  const onPointerMove = (e: PointerEvent): void => {
    pointer = { x: e.clientX, y: e.clientY };
    const building = press || placing ? null : buildingUnder(e.clientX, e.clientY);
    if (building !== hoverBuilding) {
      hoverBuilding = building;
      buildings.setHover(building);
      for (const [id, tag] of tags) tag.classList.toggle('hover', id === building);
      canvas.style.cursor = building ? 'pointer' : '';
    }
  };
  const onPointerLeave = (): void => {
    pointer = null;
  };
  const projected = new Vector3();
  const pickPoint = { x: 0, y: 0 };
  /** The enemy whose body is nearest to the pointer on screen, within a small radius. */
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
  }
  function onPointerUp(e: PointerEvent): void {
    if (!press || e.button !== press.button) return;
    const moved = Math.hypot(e.clientX - press.x, e.clientY - press.y);
    press = null;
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
    // Otherwise a hero is selected, a building opens its window, and empty ground clears the selection.
    const hero = heroUnder(e.clientX, e.clientY);
    const building = hero === null ? buildingUnder(e.clientX, e.clientY) : null;
    if (building !== null) {
      input.onBuildingClick?.(building);
      return;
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
    let lead = 0;
    bodies.begin();
    for (let i = 0; i < count; i++) {
      const e = enemies[i]!;
      const dist = e.prevDist + (e.dist - e.prevDist) * alpha;
      // Over its first cell an enemy grows out of the rift, still glowing with it.
      rift.emerge(dist, emerging);
      const k = (enemyScales.get(e.defId) ?? 1) * emerging.scale;
      if (dist > lead) lead = dist;
      pointAt(sim.map, dist, point);
      // Facing: towards a point a little further along the road.
      pointAt(sim.map, dist + 0.2, ahead);
      const hop = Math.abs(Math.sin(clock * 7 + e.id)) * 0.14 * k;
      const x = wx(point.x);
      const z = wz(point.y);
      const yaw = Math.atan2(wx(ahead.x) - x, wz(ahead.y) - z);
      // A hit turns the body white for a moment and puffs it up a little.
      const hit = Math.max(flashes.get(e.id) ?? 0, emerging.glow);
      bodies.add(e.defId, e.id, x, z, yaw, k, hit, enemyColors.get(e.defId) ?? white, hop);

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
    flash,
  });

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
      syncHeroes(dt);
      syncSelection();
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
      combat.update(dt, alpha, camera);
      effects.update(dt, camera);
      rift.update(dt, camera);
      ward.update(dt, camera, sim.state.baseHp, danger);
      buildings.update(dt);
      renderer.render(scene, camera);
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
          case 'leak': {
            ward.leak();
            floaters.alarm();
            floaters.pop(above(ward.crystal, 1.1), `−${e.hpLost}`, 'leak');
            effects.ring(ward.seal, leakColor, 2.4 * CELL, 0.6);
            effects.burst(ward.seal, leakColor, 1.2);
            effects.debris(ward.crystal, leakColor, 10, 4, 0.08);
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
      combat.dispose();
      rift.dispose();
      ward.dispose();
      effects.dispose();
      floaters.dispose();
      tagLayer.remove();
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
