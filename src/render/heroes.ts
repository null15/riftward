import {
  type AnimationAction,
  type AnimationClip,
  AnimationMixer,
  BackSide,
  Box3,
  CapsuleGeometry,
  DataTexture,
  DoubleSide,
  Group,
  LoopOnce,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  MeshToonMaterial,
  NearestFilter,
  type Object3D,
  RedFormat,
  SkinnedMesh,
  SphereGeometry,
  Vector3,
} from 'three';
import { type GLTF, GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { HERO_HEIGHT } from './layout';

/**
 * Hero models. Each hero def id maps to a bundled GLB (made by
 * tools/meshy/pipeline.mjs) with named animation clips. The model is drawn
 * cel-shaded with an ink outline. A hero without an entry here, or whose file
 * is still loading, is drawn as a capsule, so the game never waits on a model.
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
  cast: string;
  release: number;
}
const MODELS: Record<string, ModelEntry> = {
  kaede: { file: 'models/kaede-v2.glb', idle: 'Idle', attack: 'Right_Hand_Sword_Slash', cast: 'Charged_Slash', release: 1.1 },
  brann: { file: 'models/brann-v2.glb', idle: 'Idle', attack: 'Left_Slash', cast: 'Charged_Slash', release: 1.1 },
  orrin: { file: 'models/orrin-v2.glb', idle: 'Idle', attack: 'mage_soell_cast', cast: 'Charged_Spell_Cast', release: 1.4 },
  juno: { file: 'models/juno-v2.glb', idle: 'Idle', attack: 'Cowboy_Quick_Draw_Shooting', cast: 'Draw_and_Shoot_Left', release: 1.6 },
  hilde: { file: 'models/hilde-v2.glb', idle: 'Idle', attack: 'Heavy_Hammer_Swing', cast: 'Axe_Spin_Attack', release: 1.2 },
  lysa: { file: 'models/lysa-v2.glb', idle: 'Idle', attack: 'mage_soell_cast_1', cast: 'Charged_Spell_Cast', release: 1.4 },
  ilyra: { file: 'models/ilyra-v2.glb', idle: 'Idle', attack: 'Thrust_Slash', cast: 'Charged_Spell_Cast_1', release: 2.2 },
  aurel: { file: 'models/aurel-v2.glb', idle: 'Idle', attack: 'mage_soell_cast_2', cast: 'Charged_Upward_Slash', release: 1.6 },
  // Archery_Shot holds the draw at her cheek from 2.8 s and lets go at 3.95 s.
  elowen: { file: 'models/elowen.glb', idle: 'Idle', attack: 'Archery_Shot_3', cast: 'Archery_Shot', release: 3.95 },
};

/** Outline thickness in model units (the models are about 1.7 units tall before scaling). */
const OUTLINE = 0.011;
/** The attack clip starts this far in (skipping the wind-up) and plays this fast, so the swing lands near the hit. */
const ATTACK_START = 0.28;
const ATTACK_SPEED = 1.7;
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
  dispose(): void;
}

export interface HeroVisuals {
  create(defId: string, color: string, uid: number): HeroVisual;
  dispose(): void;
}

interface LoadedModel {
  gltf: GLTF;
  /** Scale that makes the model HERO_HEIGHT tall, and the lift that puts its feet on y = 0. */
  scale: number;
  lift: number;
  materials: Map<Material, { toon: MeshToonMaterial; outline: MeshBasicMaterial }>;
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

export function createHeroVisuals(): HeroVisuals {
  const loader = new GLTFLoader();
  const loading = new Map<string, Promise<LoadedModel | null>>();
  const owned: { dispose(): void }[] = [];
  let disposed = false;

  // Two-tone light ramp for the cel shading: a shadow tone and a lit tone, with a brighter top step.
  const ramp = new DataTexture(new Uint8Array([132, 132, 232, 255]), 4, 1, RedFormat);
  ramp.minFilter = ramp.magFilter = NearestFilter;
  ramp.needsUpdate = true;
  owned.push(ramp);

  // Shared placeholder parts.
  const capsule = { height: 1.7, radius: 0.25, length: 0.85, head: 0.18 };
  const bodyGeometry = new CapsuleGeometry(capsule.radius, capsule.length, 4, 14);
  const headGeometry = new SphereGeometry(capsule.head, 14, 10);
  const skinMaterial = new MeshStandardMaterial({ color: '#ffe3cf', roughness: 0.7 });
  owned.push(bodyGeometry, headGeometry, skinMaterial);

  function load(file: string): Promise<LoadedModel | null> {
    let pending = loading.get(file);
    if (!pending) {
      pending = loader
        .loadAsync(new URL(file, document.baseURI).href)
        .then((gltf): LoadedModel => {
          const box = new Box3().setFromObject(gltf.scene);
          const size = box.getSize(new Vector3());
          const scale = HERO_HEIGHT / size.y;
          const materials = new Map<Material, { toon: MeshToonMaterial; outline: MeshBasicMaterial }>();
          gltf.scene.traverse((node) => {
            const mesh = node as Mesh;
            if (!mesh.isMesh) return;
            const source = mesh.material as MeshStandardMaterial;
            if (materials.has(source)) return;
            // The base colour doubles as a soft glow, which lifts the dark tones the way anime shading does.
            const toon = new MeshToonMaterial({
              map: source.map,
              gradientMap: ramp,
              emissive: '#ffffff',
              emissiveMap: source.map,
              emissiveIntensity: 0.3,
              side: DoubleSide,
            });
            const outline = new MeshBasicMaterial({ color: '#150f1c', side: BackSide });
            outline.onBeforeCompile = (shader) => {
              shader.vertexShader = shader.vertexShader.replace(
                '#include <begin_vertex>',
                `#include <begin_vertex>\n\ttransformed += normalize( normal ) * ${OUTLINE.toFixed(4)};`,
              );
            };
            materials.set(source, { toon, outline });
            owned.push(toon, outline, mesh.geometry, source);
            if (source.map) owned.push(source.map);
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
    let spell: AnimationAction | null = null;
    /** The action in front: idle, swing or spell. */
    let current: AnimationAction | null = null;
    /** Clip time at which the spell clip hands back to idle. */
    let spellUntil = 0;
    let model: Object3D | null = null;
    let gone = false;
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
        const outlines: SkinnedMesh[] = [];
        const copies = new Map<Material, Material>();
        instance.traverse((node) => {
          const mesh = node as SkinnedMesh;
          if (!mesh.isMesh) return;
          const pair = loaded.materials.get(mesh.material as Material);
          if (!pair) return;
          let own = copies.get(pair.toon);
          if (!own) {
            own = sketchable(pair.toon.clone(), sketch);
            copies.set(pair.toon, own);
            ownMaterials.push(own);
          }
          mesh.material = own;
          mesh.castShadow = true;
          mesh.frustumCulled = false; // the bounding box is the bind pose; an animated limb can leave it
          if (mesh.isSkinnedMesh) {
            // Ink outline: the same mesh again, pushed out along its normals and drawn inside out.
            const hull = new SkinnedMesh(mesh.geometry, pair.outline);
            hull.bind(mesh.skeleton, mesh.bindMatrix);
            hull.frustumCulled = false;
            outlines.push(hull);
            mesh.parent!.add(hull);
            hull.position.copy(mesh.position);
            hull.quaternion.copy(mesh.quaternion);
            hull.scale.copy(mesh.scale);
          }
        });
        root.remove(placeholder);
        root.add(instance);
        model = instance;
        mixer = new AnimationMixer(instance);
        const clip = (name: string): AnimationClip | undefined => loaded.gltf.animations.find((a) => a.name === name);
        const idleClip = clip(entry.idle);
        const attackClip = clip(entry.attack);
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
          ['spell', castClip],
        ] as const) {
          if (!source) continue;
          const action = mixer.clipAction(source);
          action.setLoop(LoopOnce, 1);
          action.clampWhenFinished = true; // hold the last pose while it blends back to idle
          if (name === 'swing') swing = action;
          else spell = action;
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
    function toIdle(fade: number): void {
      if (!idle) return;
      fadeTo(idle, fade, idle.time, 1);
    }

    return {
      root,

      setProgress(progress) {
        sketch.value = progress >= 1 ? 0 : 0.85 - 0.35 * Math.min(1, Math.max(0, progress));
      },

      update(dt) {
        mixer?.update(dt);
        if (spell && current === spell && spell.time >= spellUntil) toIdle(0.25);
        let turn = goalYaw - yaw;
        turn = Math.atan2(Math.sin(turn), Math.cos(turn));
        yaw += turn * Math.min(1, TURN_SPEED * dt);
        (model ?? placeholder).rotation.y = yaw;
      },

      attack(targetX, targetZ) {
        // A cast holds her pose and facing until it hands back to idle; her shots still leave her hands.
        if (spell && current === spell) return;
        goalYaw = Math.atan2(targetX - root.position.x, targetZ - root.position.z);
        if (!swing || !idle) return;
        // A swing that is still in its first half is left alone, so fast attackers do not stutter.
        if (current === swing && swing.isRunning() && swing.time < swing.getClip().duration * 0.6) return;
        fadeTo(swing, 0.08, swing.getClip().duration * ATTACK_START, ATTACK_SPEED);
      },

      cast(targetX, targetZ, lead) {
        const dx = targetX - root.position.x;
        const dz = targetZ - root.position.z;
        if (dx * dx + dz * dz > 0.01) goalYaw = Math.atan2(dx, dz);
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
