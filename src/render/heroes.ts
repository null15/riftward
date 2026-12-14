import {
  type AnimationAction,
  type AnimationClip,
  AnimationMixer,
  Box3,
  CapsuleGeometry,
  DoubleSide,
  Group,
  LoopOnce,
  type Material,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  PMREMGenerator,
  SphereGeometry,
  type Texture,
  Vector3,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { type GLTF, GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { HERO_HEIGHT } from './layout';

/**
 * Hero models. Each hero def id maps to a bundled GLB (made by
 * tools/meshy/pipeline.mjs, or Kaede's own build) with named animation clips. The model is drawn with its glTF
 * PBR material (DESIGN.md section 5, "Look"). A hero without an entry here, or whose file is still loading, is drawn
 * as a capsule, so the game never waits on a model.
 *
 * `cast` is the clip played when she casts an active talent, and `release` the
 * second of that clip where the spell leaves her (the slash lands, the hands
 * thrust out). The clip is started and sped up so that moment meets the end of
 * the charge in combat.ts.
 */
interface ModelEntry {
  file: string;
  idle: string;
  attack: string;
  /** A second attack clip: basic attacks alternate between `attack` and this one. */
  attack2?: string;
  cast: string;
  release: number;
  /**
   * Optional combat-ready stance held between attacks (e.g. Juno aiming). After `rest` seconds
   * with no attack or cast, the hero smoothly relaxes back to her calm `idle` clip. If `prop`
   * names a weapon node in the file (e.g. `Revolver`), it is shown while drawn in combat and
   * holstered back out of sight as her arm lowers to `idle`.
   */
  ready?: { clip: string; rest: number; prop?: string; muzzle?: string };
  /**
   * A sword worn in a scabbard (Kaede). The file holds a `Blade` node (its steel
   * in `BladeSteel`) under a `BladeSheath` anchor on the hips, and a `BladeGrip` anchor in the right hand. Her first
   * attack draws it with the `draw` clip, a draw-cut whose cut lands `cut` seconds in; at `drawSwap` seconds the blade
   * moves to her hand. While it is drawn she waits in `ready`. After `rest` seconds with no attack or cast she puts
   * it away with `sheathe`, and the blade goes back at `sheatheSwap`. A cast while it is sheathed is the draw-cut.
   */
  sword?: { draw: string; drawSwap: number; cut: number; ready: string; sheathe: string; sheatheSwap: number; rest: number };
}
const MODELS: Record<string, ModelEntry> = {
  // The high-detail Kaede (DESIGN.md section 5): 35k triangles with baked normal, ORM and AO maps, a PBR katana and
  // scabbard, and her own combat clips. The owner picked her over v3 on 2026-12-13 (A58).
  kaede: {
    file: 'models/kaede-pbr.glb',
    idle: 'Idle',
    attack: 'Attack1',
    attack2: 'Attack2',
    cast: 'Spell',
    release: 3.05,
    sword: { draw: 'Draw', drawSwap: 0.25, cut: 0.38, ready: 'Ready', sheathe: 'Sheathe', sheatheSwap: 0.55, rest: 2.5 },
  },
  brann: { file: 'models/brann-v2.glb', idle: 'Idle', attack: 'Attack1', attack2: 'Attack2', cast: 'Cast', release: 1.05 },
  orrin: { file: 'models/orrin-v2.glb', idle: 'Idle', attack: 'Attack1', attack2: 'Attack2', cast: 'Cast', release: 1.25 },
  juno: {
    file: 'models/juno-v2.glb',
    idle: 'Idle',
    attack: 'Attack1',
    attack2: 'Attack2',
    cast: 'Cast',
    release: 0.85,
    ready: { clip: 'Ready', rest: 3, prop: 'Revolver', muzzle: 'RevolverMuzzle' },
  },
  hilde: { file: 'models/hilde-v2.glb', idle: 'Idle', attack: 'Attack1', attack2: 'Attack2', cast: 'Cast', release: 1.15 },
  lysa: { file: 'models/lysa-v2.glb', idle: 'Idle', attack: 'Attack1', attack2: 'Attack2', cast: 'Cast', release: 1.45 },
  ilyra: { file: 'models/ilyra-v2.glb', idle: 'Idle', attack: 'Attack1', attack2: 'Attack2', cast: 'Cast', release: 1.45 },
  aurel: { file: 'models/aurel-v2.glb', idle: 'Idle', attack: 'Attack1', attack2: 'Attack2', cast: 'Cast', release: 1.2 },
};

/** The attack clip starts this far in (skipping the wind-up) and plays this fast, so the swing lands near the hit. */
const ATTACK_START = 0.28;
const ATTACK_SPEED = 1.7;
/** A draw-cut for an attack starts this far into the draw clip and plays this fast: the cut lands about 0.18 s on. */
const DRAW_START = 0.1;
const DRAW_SPEED = 1.55;
/** Turn speed towards a target, in radians per second. */
const TURN_SPEED = 10;
/** A cast clip's wind-up plays at most this much faster than drawn, to meet the charge. */
const CAST_HURRY = 1.6;
/** Seconds of the cast clip shown after the release before she blends back to idle. */
const CAST_TAIL = 0.7;

export interface HeroVisual {
  /** Root object with its origin at the hero's feet. `userData.heroUid` is set for picking. */
  readonly root: Group;
  update(dt: number): void;
  /**
   * How far the Builder has finished her, 0 to 1. Below 1 she is drawn as a pale chalk sketch of herself,
   * so an unfinished hero reads at a glance; at 1 she is in full colour.
   */
  setProgress(progress: number): void;
  /** Plays the attack swing towards a world position. A cast in progress is not interrupted. */
  attack(targetX: number, targetZ: number): void;
  /**
   * Plays her cast clip towards a world position, timed so the clip's release comes `lead` seconds
   * from now. Without a cast clip she swings instead.
   */
  cast(targetX: number, targetZ: number, lead: number): void;
  /**
   * World position of this hero's weapon muzzle aimed towards `(aimX, aimZ)`, if the model defines one
   * (e.g. Juno's `RevolverMuzzle`). Returns `false` when none exists or while the model is still loading.
   */
  muzzle?(aimX: number, aimZ: number, out: Vector3): boolean;
  dispose(): void;
}

export interface HeroVisuals {
  create(defId: string, color: string, uid: number): HeroVisual;
  /**
   * World position of this hero's weapon muzzle aimed towards `(aimX, aimZ)`, if the model defines one
   * (e.g. Juno's `RevolverMuzzle`). Returns `false` when none exists or while the model is still loading.
   */
  muzzle?(aimX: number, aimZ: number, out: Vector3): boolean;
  dispose(): void;
}

interface LoadedModel {
  gltf: GLTF;
  /** Scale that makes the model HERO_HEIGHT tall, and the lift that puts its feet on y = 0. */
  scale: number;
  lift: number;
  /** Each material of the file and the hero material prepared from it. */
  materials: Map<Material, MeshStandardMaterial>;
}

/** Whether a node is, or hangs under, a prop (a node with `extras.prop` in the file). */
function isProp(node: Object3D): boolean {
  for (let at: Object3D | null = node; at; at = at.parent) if (at.userData.prop) return true;
  return false;
}

/**
 * Teaches a material to fade into a pale chalk sketch: grey, lifted towards a cool white, by `sketch.value`
 * (0 leaves it as it is). Used for heroes the Builder has not finished yet, after the chalk stickman's look.
 */
function sketchable<T extends Material>(material: T, sketch: { value: number }): T {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSketch = sketch;
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform float uSketch;\nvoid main() {')
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
        float sketchLum = dot( gl_FragColor.rgb, vec3( 0.299, 0.587, 0.114 ) );
        vec3 chalk = vec3( 0.84, 0.88, 0.95 ) * ( 0.62 + 0.38 * sketchLum );
        gl_FragColor.rgb = mix( gl_FragColor.rgb, chalk, uSketch );`,
      );
  };
  return material;
}

/**
 * Enhances a PBR hero material for Riftward's RTS camera and bright world lighting (3.1 sun + 1.15 sky):
 * enforces a 0.35 roughness floor (stopping gold shimmer at small screen sizes), scales diffuse/ambient
 * exposure in linear space before ACES tonemapping so faces and colours stay rich instead of washed out
 * while keeping metallic gold specular gleaming, adds a tight linear Fresnel silhouette rim, and preserves
 * the unfinished chalk-sketch fade (`uSketch`).
 */
function heroPbrShader(material: MeshStandardMaterial, sketch: { value: number }): MeshStandardMaterial {
  material.customProgramCacheKey = () => 'riftward-hero-pbr-v2';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSketch = sketch;
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform float uSketch;\nvoid main() {')
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = max( roughnessFactor, 0.35 );`,
      )
      .replace(
        '#include <opaque_fragment>',
        `vec3 heroRimN = normalize( normal );
        vec3 heroRimV = normalize( vViewPosition );
        float heroRim = pow( 1.0 - clamp( abs( dot( heroRimN, heroRimV ) ), 0.0, 1.0 ), 4.5 );
        outgoingLight = reflectedLight.directDiffuse * 0.62
          + reflectedLight.indirectDiffuse * 0.48
          + reflectedLight.directSpecular * 0.68
          + reflectedLight.indirectSpecular * 0.85
          + totalEmissiveRadiance
          + vec3( 0.72, 0.84, 1.0 ) * ( heroRim * 0.14 * ( 1.0 - uSketch ) );
        #include <opaque_fragment>`,
      )
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
        float sketchLum = dot( gl_FragColor.rgb, vec3( 0.299, 0.587, 0.114 ) );
        vec3 chalk = vec3( 0.84, 0.88, 0.95 ) * ( 0.62 + 0.38 * sketchLum );
        gl_FragColor.rgb = mix( gl_FragColor.rgb, chalk, uSketch );`,
      );
  };
  return material;
}

export function createHeroVisuals(renderer: WebGLRenderer): HeroVisuals {
  // The build meshopt-compresses hero models (tools/models/compress.mjs); dev serves them raw. The decoder reads both.
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const loading = new Map<string, Promise<LoadedModel | null>>();
  const owned = new Set<{ dispose(): void }>();
  let disposed = false;
  let heroEnvTarget: WebGLRenderTarget | null = null;

  /** A soft studio reflection for heroes only (built once, on the first model): metal and gold catch it, the ground does not. */
  function getHeroEnvMap(): Texture {
    if (!heroEnvTarget) {
      const pmrem = new PMREMGenerator(renderer);
      const room = new RoomEnvironment();
      heroEnvTarget = pmrem.fromScene(room, 0.04);
      room.dispose();
      pmrem.dispose();
      owned.add(heroEnvTarget);
    }
    return heroEnvTarget.texture;
  }

  // Shared placeholder parts.
  const capsule = { height: 1.7, radius: 0.25, length: 0.85, head: 0.18 };
  const bodyGeometry = new CapsuleGeometry(capsule.radius, capsule.length, 4, 14);
  const headGeometry = new SphereGeometry(capsule.head, 14, 10);
  const skinMaterial = new MeshStandardMaterial({ color: '#ffe3cf', roughness: 0.7 });
  owned.add(bodyGeometry);
  owned.add(headGeometry);
  owned.add(skinMaterial);

  function load(file: string): Promise<LoadedModel | null> {
    let pending = loading.get(file);
    if (!pending) {
      pending = loader
        .loadAsync(new URL(file, document.baseURI).href)
        .then((gltf): LoadedModel => {
          // Her height is her body's: a sword or scabbard (nodes marked `extras.prop`) may reach past her feet.
          gltf.scene.updateMatrixWorld(true);
          const box = new Box3();
          gltf.scene.traverse((node) => {
            if ((node as Mesh).isMesh && !isProp(node)) box.expandByObject(node);
          });
          const size = box.getSize(new Vector3());
          const scale = HERO_HEIGHT / size.y;
          const materials = new Map<Material, MeshStandardMaterial>();
          const heroEnv = getHeroEnvMap();
          gltf.scene.traverse((node) => {
            const mesh = node as Mesh;
            if (!mesh.isMesh) return;
            const source = mesh.material as MeshStandardMaterial;
            if (materials.has(source)) return;
            owned.add(mesh.geometry);
            owned.add(source);
            const surface = source.clone();
            surface.side = DoubleSide;
            surface.envMap = heroEnv;
            surface.envMapIntensity = 0.35;
            // Keep anime face shading soft & porcelain while body armor/gold/laces keep full 5M relief.
            if (/head/i.test(surface.name)) {
              surface.normalScale.set(0.45, 0.45);
              surface.aoMapIntensity = 0.55;
            } else {
              surface.aoMapIntensity = 0.85;
            }
            materials.set(source, surface);
            owned.add(surface);
            for (const tex of [source.map, source.normalMap, source.roughnessMap, source.metalnessMap, source.aoMap]) {
              if (tex) owned.add(tex);
            }
          });
          return { gltf, scale, lift: -box.min.y * scale, materials };
        })
        .catch((error: unknown) => {
          console.warn(`hero model ${file} failed to load; the capsule stays`, error);
          return null;
        });
      loading.set(file, pending);
    }
    return pending;
  }

  function create(defId: string, color: string, uid: number): HeroVisual {
    const root = new Group();
    root.userData.heroUid = uid;
    /** 0 in full colour, 1 a pale chalk sketch: how unfinished she looks. Shared by her own materials. */
    const sketch = { value: 0 };
    /** Her own copies of the shared materials, so only she turns pale. */
    const ownMaterials: Material[] = [];

    // Placeholder first; the model replaces it when it is ready.
    const placeholderMaterial = sketchable(new MeshStandardMaterial({ color, roughness: 0.6 }), sketch);
    const body = new Mesh(bodyGeometry, placeholderMaterial);
    body.position.y = capsule.length / 2 + capsule.radius;
    const head = new Mesh(headGeometry, skinMaterial);
    head.position.y = capsule.height - capsule.head;
    body.castShadow = head.castShadow = true;
    const placeholder = new Group();
    placeholder.add(body, head);
    placeholder.scale.setScalar(HERO_HEIGHT / capsule.height);
    root.add(placeholder);

    let mixer: AnimationMixer | null = null;
    let idle: AnimationAction | null = null;
    let swing: AnimationAction | null = null;
    let swing2: AnimationAction | null = null;
    let nextSwingAlt = false;
    let spell: AnimationAction | null = null;
    /** The action in front: idle, swing or spell. */
    let current: AnimationAction | null = null;
    /** Clip time at which the spell clip hands back to idle. */
    let spellUntil = 0;
    let model: Object3D | null = null;
    let gone = false;
    // The sword, for a model that wears one (entry.sword).
    let blade: Object3D | null = null;
    let steel: Object3D | null = null;
    let sheathAnchor: Object3D | null = null;
    let gripAnchor: Object3D | null = null;
    let draw: AnimationAction | null = null;
    let ready: AnimationAction | null = null;
    let sheathe: AnimationAction | null = null;
    let drawn = false;
    /** Optional combat-only weapon prop shown while `alert` (e.g. Juno's revolver). */
    let readyProp: Object3D | null = null;
    /** Cached Ready-stance muzzle offset `(side, height, forward)` in world scale relative to `root.position`. */
    let muzzleOffset: Vector3 | null = null;
    /** True while an entry with `entry.ready` is in her combat stance; relaxes to `idle` after `entry.ready.rest` s. */
    let alert = false;
    /** Seconds since her last attack or cast: a drawn sword or ready stance relaxes after `rest` of them. */
    let quiet = 0;
    /** Facing as a rotation around Y. Zero faces the camera (+Z). */
    let yaw = 0.35;
    let goalYaw = yaw;

    const entry = MODELS[defId];
    if (entry) {
      void load(entry.file).then((loaded) => {
        if (!loaded || gone || disposed) return;
        const instance = cloneSkinned(loaded.gltf.scene);
        instance.scale.setScalar(loaded.scale);
        instance.position.y = loaded.lift;
        const copies = new Map<Material, Material>();
        instance.traverse((node) => {
          const mesh = node as Mesh;
          if (!mesh.isMesh) return;
          const surface = loaded.materials.get(mesh.material as Material);
          if (!surface) return;
          let own = copies.get(surface);
          if (!own) {
            own = heroPbrShader(surface.clone(), sketch);
            copies.set(surface, own);
            ownMaterials.push(own);
          }
          mesh.material = own;
          mesh.castShadow = true;
          mesh.frustumCulled = false; // the bounding box is the bind pose; an animated limb can leave it
        });
        root.remove(placeholder);
        root.add(instance);
        model = instance;
        mixer = new AnimationMixer(instance);
        const clip = (name: string): AnimationClip | undefined => loaded.gltf.animations.find((a) => a.name === name);
        const idleClip = clip(entry.idle);
        const attackClip = clip(entry.attack);
        const attack2Clip = entry.attack2 ? clip(entry.attack2) : undefined;
        const castClip = clip(entry.cast);
        if (idleClip) {
          idle = mixer.clipAction(idleClip);
          idle.play();
          // Heroes of the same kind do not breathe in step.
          idle.time = (uid * 0.37) % idleClip.duration;
          current = idle;
        }
        for (const [name, source] of [
          ['swing', attackClip],
          ['swing2', attack2Clip],
          ['spell', castClip],
        ] as const) {
          if (!source) continue;
          const action = mixer.clipAction(source);
          action.setLoop(LoopOnce, 1);
          action.clampWhenFinished = true; // hold the last pose while it blends back to idle
          if (name === 'swing') swing = action;
          else if (name === 'swing2') swing2 = action;
          else spell = action;
        }
        if (entry.ready && !entry.sword) {
          const readyClip = clip(entry.ready.clip);
          if (readyClip) ready = mixer.clipAction(readyClip);
          if (entry.ready.prop) {
            readyProp = instance.getObjectByName(entry.ready.prop) ?? null;
            if (readyProp) readyProp.visible = false;
          }
          if (entry.ready.muzzle && ready) {
            const muzzleNode = instance.getObjectByName(entry.ready.muzzle);
            if (muzzleNode) {
              // Sample the exact barrel-tip offset in her Ready aim pose (model-space yaw = 0, facing +Z).
              const prevTime = idle?.time ?? 0;
              idle?.stop();
              ready.reset().play();
              mixer.update(0);
              root.updateMatrixWorld(true);
              const tip = new Vector3();
              muzzleNode.getWorldPosition(tip);
              muzzleOffset = root.worldToLocal(tip);
              ready.stop();
              if (idle) {
                idle.reset().play();
                idle.time = prevTime;
                current = idle;
                mixer.update(0);
              }
            }
          }
        }
        if (entry.sword) {
          blade = instance.getObjectByName('Blade') ?? null;
          steel = instance.getObjectByName('BladeSteel') ?? null;
          sheathAnchor = instance.getObjectByName('BladeSheath') ?? null;
          gripAnchor = instance.getObjectByName('BladeGrip') ?? null;
          holdBlade(false);
          const readyClip = clip(entry.sword.ready);
          if (readyClip) ready = mixer.clipAction(readyClip);
          for (const [name, source] of [
            ['draw', clip(entry.sword.draw)],
            ['sheathe', clip(entry.sword.sheathe)],
          ] as const) {
            if (!source) continue;
            const action = mixer.clipAction(source);
            action.setLoop(LoopOnce, 1);
            action.clampWhenFinished = true;
            if (name === 'draw') draw = action;
            else sheathe = action;
          }
        }
        mixer.addEventListener('finished', (e) => {
          if (e.action === current) toIdle(0.18);
        });
      });
    }

    /** Brings `next` to the front from `start` seconds at `speed`, cross-fading from what was playing. */
    function fadeTo(next: AnimationAction, fade: number, start: number, speed: number): void {
      const previous = current;
      next.reset();
      next.time = start;
      next.timeScale = speed;
      next.setEffectiveWeight(1).play();
      if (previous && previous !== next) next.crossFadeFrom(previous, fade, false);
      current = next;
    }
    /** Her rest pose: the idle, or with the sword drawn / combat alert the ready stance. */
    function toIdle(fade: number): void {
      const rest = (drawn || alert) && ready ? ready : idle;
      if (!rest) return;
      fadeTo(rest, fade, rest.time, 1);
    }
    /** Puts the blade in her hand or back in its scabbard (where its steel is hidden: it is wider than the scabbard). */
    function holdBlade(inHand: boolean): void {
      drawn = inHand;
      const anchor = inHand ? gripAnchor : sheathAnchor;
      if (!blade || !anchor) return;
      anchor.add(blade);
      if (steel) steel.visible = inHand;
    }

    return {
      root,

      setProgress(progress) {
        sketch.value = progress >= 1 ? 0 : 0.85 - 0.35 * Math.min(1, Math.max(0, progress));
      },

      update(dt) {
        mixer?.update(dt);
        if (spell && current === spell && spell.time >= spellUntil) toIdle(0.25);
        const sword = entry?.sword;
        if (sword && blade) {
          quiet += dt;
          if (!drawn && draw && current === draw && draw.time >= sword.drawSwap) holdBlade(true);
          if (drawn && sheathe && current === sheathe && sheathe.time >= sword.sheatheSwap) holdBlade(false);
          if (drawn && sheathe && current === ready && quiet >= sword.rest) fadeTo(sheathe, 0.2, 0, 1);
        } else if (entry?.ready && ready && idle) {
          if (alert) {
            quiet += dt;
            if (current === ready && quiet >= entry.ready.rest) {
              alert = false;
              fadeTo(idle, 0.4, idle.time, 1);
            }
          } else if (readyProp?.visible) {
            // Hide the drawn weapon right as her right hand lowers past her hip holster (~0.22s into the 0.4s blend).
            quiet += dt;
            if (quiet >= entry.ready.rest + 0.22) readyProp.visible = false;
          }
        }
        let turn = goalYaw - yaw;
        turn = Math.atan2(Math.sin(turn), Math.cos(turn));
        yaw += turn * Math.min(1, TURN_SPEED * dt);
        (model ?? placeholder).rotation.y = yaw;
      },

      attack(targetX, targetZ) {
        // A cast holds her pose and facing until it hands back to idle; her shots still leave her hands.
        if (spell && current === spell) return;
        goalYaw = Math.atan2(targetX - root.position.x, targetZ - root.position.z);
        quiet = 0;
        if (entry?.ready && ready) {
          alert = true;
          if (readyProp) readyProp.visible = true;
        }
        if (!swing || !idle) return;
        if (draw) {
          // The draw-cut runs to its end; a sheathed sword is drawn with one.
          if (current === draw && draw.isRunning()) return;
          if (!drawn) {
            fadeTo(draw, 0.08, DRAW_START, DRAW_SPEED);
            return;
          }
        }
        // A swing that is still in its first half is left alone, so fast attackers do not stutter.
        const activeSwing = current === swing || (swing2 !== null && current === swing2) ? current : null;
        if (activeSwing && activeSwing.isRunning() && activeSwing.time < activeSwing.getClip().duration * 0.6) return;
        const nextSwing = swing2 && nextSwingAlt ? swing2 : swing;
        if (swing2) nextSwingAlt = !nextSwingAlt;
        fadeTo(nextSwing, 0.08, nextSwing.getClip().duration * ATTACK_START, ATTACK_SPEED);
      },

      cast(targetX, targetZ, lead) {
        const dx = targetX - root.position.x;
        const dz = targetZ - root.position.z;
        if (dx * dx + dz * dz > 0.01) goalYaw = Math.atan2(dx, dz);
        quiet = 0;
        if (entry?.ready && ready) {
          alert = true;
          if (readyProp) readyProp.visible = true;
        }
        if (draw && entry?.sword && !drawn) {
          // Sheathed, the cast is the draw-cut, timed like a cast clip so its cut meets the charge.
          const cut = entry.sword.cut;
          const start = Math.max(0, cut - lead * CAST_HURRY);
          fadeTo(draw, 0.1, start, Math.max(0.6, (cut - start) / Math.max(0.05, lead)));
          return;
        }
        if (!spell || !entry) {
          if (swing && idle) fadeTo(swing, 0.08, swing.getClip().duration * ATTACK_START, ATTACK_SPEED);
          return;
        }
        // Start late enough in the wind-up that it plays at most CAST_HURRY times fast and still releases on time.
        const release = Math.min(entry.release, spell.getClip().duration);
        const start = Math.max(0, release - lead * CAST_HURRY);
        const speed = Math.max(0.6, (release - start) / Math.max(0.05, lead));
        spellUntil = Math.min(spell.getClip().duration, release + CAST_TAIL);
        fadeTo(spell, 0.1, start, speed);
      },

      muzzle(aimX, aimZ, out) {
        if (!muzzleOffset) return false;
        let dx = aimX - root.position.x;
        let dz = aimZ - root.position.z;
        const len = Math.hypot(dx, dz);
        if (len > 1e-3) {
          dx /= len;
          dz /= len;
        } else {
          dx = Math.sin(yaw);
          dz = Math.cos(yaw);
        }
        // Rotate Ready-stance (side, height, forward) around Y to face (dx, dz): +Z -> (dx, dz), +X -> (dz, -dx).
        out.set(
          root.position.x + dx * muzzleOffset.z + dz * muzzleOffset.x,
          root.position.y + muzzleOffset.y,
          root.position.z + dz * muzzleOffset.z - dx * muzzleOffset.x,
        );
        return true;
      },

      dispose() {
        gone = true;
        mixer?.stopAllAction();
        placeholderMaterial.dispose();
        for (const material of ownMaterials) material.dispose();
        root.removeFromParent();
      },
    };
  }

  return {
    create,
    dispose() {
      disposed = true;
      for (const resource of owned) resource.dispose();
    },
  };
}
