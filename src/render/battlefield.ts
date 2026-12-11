import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CapsuleGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  HemisphereLight,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  OctahedronGeometry,
  Plane,
  PlaneGeometry,
  Quaternion,
  Raycaster,
  RingGeometry,
  Scene,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { pointAt, type Sim, type SimEvent } from '@/sim';
import { createRtsCamera } from './camera';

/**
 * Placeholder 3D view of the battlefield. It only reads sim state and reacts
 * to sim events; it never changes the simulation (DESIGN.md section 4, rule 2).
 * Heroes are human-sized capsules and enemies are instanced spheres until real
 * models exist. Hero selection is view state and lives here, not in the sim.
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
  dispose(): void;
}

/**
 * Pointer input the app reacts to. The view reports what was clicked; the app
 * decides which sim command, if any, to send.
 */
export interface BattlefieldInput {
  /** The selection changed by a left click: a hero, or null for empty ground. */
  onSelect?(heroUid: number | null): void;
  /** Left click on a build tile that holds no hero. */
  onTileClick?(col: number, row: number): void;
  /** Right click on an enemy (focus fire). */
  onEnemyClick?(enemyId: number): void;
}

/** World units per map cell. The sim works in cells; only the renderer knows this scale. */
const CELL = 2;
/** Build tiles are raised this far above the sunken enemy path. */
const TILE_HEIGHT = 0.5;
/** Placeholder hero: capsule body plus head, 1.7 world units tall. */
const HERO = { height: 1.7, bodyRadius: 0.25, bodyLength: 0.85, headRadius: 0.18 };
/** Radius of a scale-1 enemy. */
const ENEMY_RADIUS = 0.45;
const MAX_ENEMIES = 600;
const MAX_TRACERS = 256;
const TRACER_LIFE = 0.12;
const MAX_PIXEL_RATIO = 2;
/** A press that moves less than this many pixels counts as a click. */
const CLICK_SLOP = 5;
/** A right click picks the nearest enemy within this many pixels. */
const ENEMY_PICK_PIXELS = 36;

const COLORS = {
  sky: '#0c0a15',
  slab: '#33434d',
  path: '#1f2731',
  tile: '#5b7568',
  rift: '#b24cff',
  core: '#6fe9ff',
  skin: '#ffe3cf',
  selection: '#ffd66b',
  hpBack: '#0b0a12',
  hpFill: '#7be07b',
  tracer: '#fff3c4',
  tracerCrit: '#ff8a4d',
};

export function createBattlefield(container: HTMLElement, sim: Sim, input: BattlefieldInput = {}): Battlefield {
  const { cols, rows } = sim.map.def;
  /** Sim cell coordinates to world X/Z. The map is centred on the origin. */
  const wx = (x: number): number => (x - cols / 2) * CELL;
  const wz = (y: number): number => (y - rows / 2) * CELL;

  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  const canvas = renderer.domElement;
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;outline:none';
  container.appendChild(canvas);

  const scene = new Scene();
  scene.background = new Color(COLORS.sky);
  scene.add(new HemisphereLight(0xbfd4ff, 0x20182e, 1.2));
  const sun = new DirectionalLight(0xfff1d6, 1.7);
  sun.position.set(12, 24, 10);
  scene.add(sun);

  // Open on the first hero if there is one, otherwise on the rift where enemies enter.
  const firstHero = sim.state.heroes[0];
  const entry = sim.map.points[0]!;
  const focus = firstHero
    ? { x: wx(firstHero.col + 0.5), z: wz(firstHero.row + 0.5) }
    : { x: wx(entry.x), z: wz(entry.y) };
  const rts = createRtsCamera({
    element: canvas,
    bounds: { halfWidth: (cols * CELL) / 2, halfDepth: (rows * CELL) / 2 },
    start: focus,
    heroHeight: HERO.height,
  });
  const camera = rts.camera;

  // ---------- static world ----------
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(resource: T): T => {
    disposables.push(resource);
    return resource;
  };
  const matrix = new Matrix4();

  const slab = new Mesh(
    track(new BoxGeometry(cols * CELL + 3, 1.2, rows * CELL + 3)),
    track(new MeshStandardMaterial({ color: COLORS.slab, roughness: 0.95 })),
  );
  slab.position.y = -0.6;
  scene.add(slab);

  const pathMesh = new InstancedMesh(
    track(new BoxGeometry(CELL, 0.04, CELL)),
    track(new MeshStandardMaterial({ color: COLORS.path, roughness: 1 })),
    sim.map.def.path.length,
  );
  sim.map.def.path.forEach(([col, row], i) => {
    pathMesh.setMatrixAt(i, matrix.makeTranslation(wx(col + 0.5), 0.021, wz(row + 0.5)));
  });
  scene.add(pathMesh);

  const tileMesh = new InstancedMesh(
    track(new BoxGeometry(CELL * 0.92, TILE_HEIGHT, CELL * 0.92)),
    track(new MeshStandardMaterial({ color: COLORS.tile, roughness: 0.85 })),
    sim.map.buildTiles.size,
  );
  let tileIndex = 0;
  for (const key of sim.map.buildTiles) {
    const col = key % cols;
    const row = Math.floor(key / cols);
    tileMesh.setMatrixAt(tileIndex++, matrix.makeTranslation(wx(col + 0.5), TILE_HEIGHT / 2, wz(row + 0.5)));
  }
  scene.add(tileMesh);
  const tileMaterial = tileMesh.material as MeshStandardMaterial;

  const exit = sim.map.points[sim.map.points.length - 1]!;
  const rift = new Mesh(
    track(new TorusGeometry(0.9, 0.14, 10, 32)),
    track(new MeshStandardMaterial({ color: COLORS.rift, emissive: COLORS.rift, emissiveIntensity: 1.6 })),
  );
  rift.position.set(wx(entry.x), 1.2, wz(entry.y));
  rift.rotation.y = Math.PI / 2;
  scene.add(rift);
  const core = new Mesh(
    track(new OctahedronGeometry(0.8)),
    track(new MeshStandardMaterial({ color: COLORS.core, emissive: COLORS.core, emissiveIntensity: 1.1 })),
  );
  core.position.set(wx(exit.x), 1.5, wz(exit.y));
  scene.add(core);

  // ---------- heroes ----------
  const bodyGeometry = track(new CapsuleGeometry(HERO.bodyRadius, HERO.bodyLength, 4, 14));
  const headGeometry = track(new SphereGeometry(HERO.headRadius, 14, 10));
  const skinMaterial = track(new MeshStandardMaterial({ color: COLORS.skin, roughness: 0.7 }));
  const bodyHeight = HERO.bodyLength + HERO.bodyRadius * 2;
  const heroGroups = new Map<number, Group>();
  const heroMaterials: MeshStandardMaterial[] = [];

  function syncHeroes(): void {
    for (const hero of sim.state.heroes) {
      let group = heroGroups.get(hero.uid);
      if (!group) {
        const material = new MeshStandardMaterial({
          color: sim.heroDefs.get(hero.defId)?.visual.color ?? '#ffffff',
          roughness: 0.6,
        });
        heroMaterials.push(material);
        const body = new Mesh(bodyGeometry, material);
        body.position.y = bodyHeight / 2;
        const head = new Mesh(headGeometry, skinMaterial);
        head.position.y = HERO.height - HERO.headRadius;
        group = new Group();
        group.add(body, head);
        group.userData.heroUid = hero.uid;
        heroGroups.set(hero.uid, group);
        scene.add(group);
      }
      group.position.set(wx(hero.col + 0.5), TILE_HEIGHT, wz(hero.row + 0.5));
    }
  }

  // ---------- selection (view state only) ----------
  let selectedUid: number | null = null;
  const flat = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
  const selectionMaterial = track(new MeshBasicMaterial({ color: COLORS.selection, side: DoubleSide }));
  const selectionRing = new Mesh(track(new RingGeometry(0.56, 0.7, 48)), selectionMaterial);
  selectionRing.quaternion.copy(flat);
  selectionRing.visible = false;
  scene.add(selectionRing);
  // Unit ring scaled to the hero's attack range. Drawn above the tiles so it stays readable.
  const rangeRing = new Mesh(
    track(new RingGeometry(0.992, 1, 128)),
    track(new MeshBasicMaterial({ color: COLORS.selection, side: DoubleSide, transparent: true, opacity: 0.55 })),
  );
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

  function heroUnder(clientX: number, clientY: number): number | null {
    const rect = canvas.getBoundingClientRect();
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects([...heroGroups.values()], true)[0];
    for (let node: Object3D | null = hit?.object ?? null; node; node = node.parent) {
      if (typeof node.userData.heroUid === 'number') return node.userData.heroUid;
    }
    return null;
  }
  const tilePlane = new Plane(new Vector3(0, 1, 0), -TILE_HEIGHT);
  const planeHit = new Vector3();
  /** The build tile under the pointer, or null. Call after heroUnder, which aims the raycaster. */
  function tileUnder(): { col: number; row: number } | null {
    if (!raycaster.ray.intersectPlane(tilePlane, planeHit)) return null;
    const col = Math.floor(planeHit.x / CELL + cols / 2);
    const row = Math.floor(planeHit.z / CELL + rows / 2);
    if (col < 0 || row < 0 || col >= cols || row >= rows) return null;
    return sim.map.buildTiles.has(row * cols + col) ? { col, row } : null;
  }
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
    // Left click: a hero is selected, a free build tile is reported, empty ground clears.
    const hero = heroUnder(e.clientX, e.clientY);
    const tile = hero === null ? tileUnder() : null;
    if (tile) {
      input.onTileClick?.(tile.col, tile.row);
      return;
    }
    selectedUid = hero;
    input.onSelect?.(hero);
  }
  const onContextMenu = (e: Event): void => e.preventDefault();
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('contextmenu', onContextMenu);

  // ---------- enemies ----------
  const enemyMesh = new InstancedMesh(
    track(new SphereGeometry(ENEMY_RADIUS, 16, 12)),
    track(new MeshStandardMaterial({ roughness: 0.5 })),
    MAX_ENEMIES,
  );
  const barGeometry = track(new PlaneGeometry(1, 1));
  const hpBackMesh = new InstancedMesh(barGeometry, track(new MeshBasicMaterial({ color: COLORS.hpBack })), MAX_ENEMIES);
  const hpFillMesh = new InstancedMesh(barGeometry, track(new MeshBasicMaterial({ color: COLORS.hpFill })), MAX_ENEMIES);
  for (const mesh of [enemyMesh, hpBackMesh, hpFillMesh]) {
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
  const point = { x: 0, y: 0 };
  const position = new Vector3();
  const scale = new Vector3();
  const noRotation = new Quaternion();
  const right = new Vector3();
  let clock = 0;

  function syncEnemies(alpha: number): void {
    const enemies = sim.state.enemies;
    const count = Math.min(enemies.length, MAX_ENEMIES);
    let bars = 0;
    right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    for (let i = 0; i < count; i++) {
      const e = enemies[i]!;
      const k = enemyScales.get(e.defId) ?? 1;
      pointAt(sim.map, e.prevDist + (e.dist - e.prevDist) * alpha, point);
      const hop = Math.abs(Math.sin(clock * 7 + e.id)) * 0.14 * k;
      const x = wx(point.x);
      const y = ENEMY_RADIUS * k + hop;
      const z = wz(point.y);
      enemyMesh.setMatrixAt(i, matrix.compose(position.set(x, y, z), noRotation, scale.setScalar(k)));
      enemyMesh.setColorAt(i, enemyColors.get(e.defId) ?? white);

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
    enemyMesh.count = count;
    enemyMesh.instanceMatrix.needsUpdate = true;
    if (enemyMesh.instanceColor) enemyMesh.instanceColor.needsUpdate = true;
    hpBackMesh.count = bars;
    hpFillMesh.count = bars;
    hpBackMesh.instanceMatrix.needsUpdate = true;
    hpFillMesh.instanceMatrix.needsUpdate = true;
  }

  // ---------- attack tracers ----------
  const tracerPositions = new Float32Array(MAX_TRACERS * 6);
  const tracerColors = new Float32Array(MAX_TRACERS * 6);
  const tracerGeometry = track(new BufferGeometry());
  tracerGeometry.setAttribute('position', new BufferAttribute(tracerPositions, 3).setUsage(DynamicDrawUsage));
  tracerGeometry.setAttribute('color', new BufferAttribute(tracerColors, 3).setUsage(DynamicDrawUsage));
  const tracerMesh = new LineSegments(tracerGeometry, track(new LineBasicMaterial({ vertexColors: true })));
  tracerMesh.frustumCulled = false;
  scene.add(tracerMesh);
  const tracers: { from: Vector3; to: Vector3; life: number; color: Color }[] = [];
  const tracerColor = new Color(COLORS.tracer);
  const tracerCritColor = new Color(COLORS.tracerCrit);

  function syncTracers(dt: number): void {
    let n = 0;
    for (let i = tracers.length - 1; i >= 0; i--) {
      const t = tracers[i]!;
      t.life -= dt;
      if (t.life <= 0) {
        tracers.splice(i, 1);
        continue;
      }
      const fade = t.life / TRACER_LIFE;
      t.from.toArray(tracerPositions, n * 6);
      t.to.toArray(tracerPositions, n * 6 + 3);
      for (let v = 0; v < 2; v++) {
        tracerColors[n * 6 + v * 3] = t.color.r * fade;
        tracerColors[n * 6 + v * 3 + 1] = t.color.g * fade;
        tracerColors[n * 6 + v * 3 + 2] = t.color.b * fade;
      }
      n++;
    }
    tracerGeometry.setDrawRange(0, n * 2);
    tracerGeometry.getAttribute('position').needsUpdate = true;
    tracerGeometry.getAttribute('color').needsUpdate = true;
  }

  // ---------- sizing ----------
  /** The canvas always fills its container: any window size, no letterbox. */
  function resize(): void {
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
    renderer.setSize(width, height, false);
    rts.setViewport(width, height);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();

  return {
    render(alpha, dt) {
      clock += dt;
      rts.update(dt);
      rift.rotation.x += dt * 1.5;
      core.rotation.y += dt * 0.8;
      syncHeroes();
      syncSelection();
      tileMaterial.emissive.set(placing ? COLORS.selection : '#000000');
      tileMaterial.emissiveIntensity = placing ? 0.12 + Math.sin(clock * 4) * 0.05 : 0;
      syncEnemies(alpha);
      syncTracers(dt);
      renderer.render(scene, camera);
    },

    onEvents(events) {
      for (const e of events) {
        if (e.type !== 'damage' || e.splash || tracers.length >= MAX_TRACERS) continue;
        const hero = sim.state.heroes.find((h) => h.uid === e.heroUid);
        if (!hero) continue;
        tracers.push({
          from: new Vector3(wx(hero.col + 0.5), TILE_HEIGHT + HERO.height * 0.7, wz(hero.row + 0.5)),
          to: new Vector3(wx(e.x), ENEMY_RADIUS, wz(e.y)),
          life: TRACER_LIFE,
          color: e.crit ? tracerCritColor : tracerColor,
        });
      }
    },

    select(heroUid) {
      selectedUid = heroUid;
    },

    setPlacing(active) {
      placing = active;
    },

    dispose() {
      observer.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('contextmenu', onContextMenu);
      rts.dispose();
      for (const material of heroMaterials) material.dispose();
      for (const d of disposables) d.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
