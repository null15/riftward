# Riftward

Anime hero tower defense for OpenGame Game Jam #1 (Strategy track). Towers are
heroes with attributes, levels, items and talents. One Adventure is 25 waves on a
small map that fits the screen, viewed with a Warcraft III style camera.

**Read `docs/DESIGN.md` first.** It is the source of truth for every decision
(locked, default or open) and for the jam rules. If code changes a decision,
change that file in the same commit.

## Commands

This machine has Node 22 but no global `npm`. npm runs through corepack, and
package scripts run with `node --run`.

| Task | Command |
| --- | --- |
| Install dependencies | `corepack npm install` |
| Dev server | `node --run dev` |
| Typecheck (app, then sim without DOM types) | `node --run typecheck` |
| Tests | `node --run test` |
| Production build to `dist/` | `node --run build` |
| OpenGame packaging check | `corepack npx @opengamehq/cli check . --build` |
| Private preview to riftward.nightveil.dev (password form; owner approved) | `tools/nightveil/deploy.sh` |

Run typecheck, tests and build before every commit. Do not leave a dev server
running.

The OpenGame CLI installs its own `opengame-*` agent skills into
`~/.claude/skills` the first time any command runs. `opengame setup --no-skills`
turns that off. Never run `opengame deploy` or `opengame publish` without the
owner's explicit yes: deploys are limited to 5 per 24 hours and the owner must
sign in.

## Architecture

```
src/sim/     Game rules. Pure TypeScript, no DOM, no Three.js, no React.
src/data/    Content and every balance number (heroes, enemies, maps, waves).
src/render/  Three.js battlefield and RTS camera. Reads sim state and events.
src/ui/      React + Tailwind + shadcn/ui HUD. Reads snapshots, sends commands.
src/app/     Bootstrap, fixed-step game loop, sim-to-HUD snapshot.
src/meta/    Account save (version 3): level, tier unlocks, hero unlocks, lifetime
             stats and records, equipped runes and prestige stars.
src/audio/   Web Audio. Named cues (`assets.ts`), sim events to cues
             (`mapping.ts`), buses and limiter (`chain.ts`), the engine.
tools/       Dev-time scripts. `tools/meshy/pipeline.mjs` is the asset pipeline
             (tested end to end; usage in its header). Hero models come from
             turnaround sheets in `tools/meshy/concepts/` (a `views` brief).
             `tools/meshy/reweight.py` re-weights an imported rig's skin
             (cloth off the arms, rigid props, skin held; config per hero).
             `tools/balance` is the
             balance bot: `node --run balance -- --seeds 30 --policy sensible`.
             `tools/audio` masters and meters the sounds (usage in headers).
docs/        DESIGN.md.
```

Rules. The first one is enforced by `tsconfig.sim.json` and
`src/sim/architecture.test.ts`.

1. `src/sim` imports only from `src/sim`. `src/data` imports only from
   `src/data` and `src/sim`. Both must run headless in Node.
2. Nothing outside the sim mutates sim state. Input goes in through
   `dispatch(sim, command)`. Output comes back through `sim.state` (read only)
   and `drainEvents(sim)`.
3. All gameplay randomness uses the seeded RNG in `src/sim/rng.ts`. The same
   seed and the same commands must give the same state.
4. `step(sim)` advances exactly `DT` (1/30 s). Game speed means calling it more
   often. The prep phase is untimed (no countdown): there `step` moves only the
   Builder (walking, finishing heroes) and leaves `tick` and `waveTime` alone.
   `finishHeroes` (`src/sim/headless.ts`) steps the prep phase until every
   hero on the field is finished; `runHeadless` calls it before each wave.
5. Hero stats are computed only by `deriveHeroStats` in `src/sim/stats.ts`.
   Items and talents must enter as `StatModifier` values, never by editing
   `hero.stats` elsewhere.
6. React never renders per frame. The loop pushes a `HudSnapshot` into the store
   on sim events and four times per second.
7. View state (camera, selected hero) lives in `src/render`, not in the sim.
8. No network at runtime. Fonts and every asset are bundled. The one exception
   is the OpenGame SDK (`src/app/opengame.ts`), which may talk to OpenGame when
   the game is hosted there; nothing waits on it.
9. Sim distances are in map cells. The renderer alone converts to world units
   (`src/render/layout.ts`: `CELL = 2`, a hero is 2.4 units tall).

## Where to add things

- **Hero:** an entry in `src/data/heroes.ts`. A new attack behaviour also needs a
  field on `HeroDef.attack` (`src/sim/types.ts`) and handling in `heroAct`
  (`src/sim/sim.ts`).
- **Enemy:** an entry in `src/data/enemies.ts`. Regular enemies join generated
  waves from their `minWave`. Elites and bosses are scheduled in
  `src/data/balance.ts` (`WAVES`).
- **Map:** a `MapDef` in `src/data/maps.ts`, then point `CONTENT.map` at it in
  `src/data/index.ts`. Path cells must be orthogonal neighbours. `pathWidth`
  widens the road to the south-east of each path cell. A hero may stand on
  any cell that is not road and not under one of `buildings`; `builder` is
  the Builder's start cell. Keep the road about 42 cells long, or retune the
  waves.
- **Balance number:** `src/data/balance.ts`. Formulas live in `src/sim/stats.ts`
  and `src/sim/sim.ts`.
- **Item, talent, contract, tier:** `src/data/items.ts`, the talent lists in
  `src/data/heroes.ts`, `src/data/contracts.ts`, `src/data/adventure.ts`. They
  share one effect vocabulary (`Effect`, `Action`, `Area` in
  `src/sim/types.ts`), run by `src/sim/combat.ts`. New commands and events go
  in `src/sim/types.ts`, tests beside the code.
- **Sound:** a cue in `src/audio/assets.ts` (`CUES`) naming files under
  `public/audio/`, and a rule in `src/audio/mapping.ts` if a sim event plays
  it. A new `SimEvent` fails typecheck in `cuesForEvents` until it has a case
  there (list it with the silent ones if it makes no sound). A new file needs a row in `tools/audio/sources.json` and a run of
  `tools/audio/master.py`, which rewrites `docs/AUDIO_CREDITS.md`; the asset
  test fails on a file that is missing, unnamed or uncredited. Sources are
  CC0, or generated with ElevenLabs (the owner approved it and pays for the
  Starter plan): buy through `tools/audio/elevenlabs.mjs`, which keeps every
  prompt, request id and cost in `tools/audio/elevenlabs-log.json` and never
  buys the same request twice; `tools/audio/screen.py` ranks the takes by
  measurement. Anything else needs the owner's approval.
- **Headless runs:** `runHeadless` in `src/sim/headless.ts` plays a sim to the
  end. Use it for tests and for the balance bot.

## Current state

The gameplay loop is built and tested headless: shop, bench and placement,
items with merging (the result's rarity is rolled), talents, a five-slot
Portal of contracts, focus fire, ten Adventure tiers, seeded random waves,
attack and armour types, account save with runes, and a balance
bot. The Builder is a sim unit (DESIGN.md 3.2,
`src/sim/builder.ts`): a hero may stand on any cell off the road and the
buildings, starts unfinished at 0% (no attacks, no XP) and fights once the
Builder has walked to her and finished her. Placing sends it; the last hero
placed wins; a right-click on an unfinished hero sends it there, and with the
Builder selected a right-click on ground walks it. Moving a placed hero costs
gold (10, then 15 more per earlier move of hers). Economy systems (DESIGN.md
3.2, 3.4): Command (heroes allowed on the field: 1 at the start, then 5, 5,
10, 20, 50, 80 and 110 gold at the Tavern), Train (a level
for gold), item drops from regular enemies, and attack and armour types
(each hero's attack type against each enemy's armour type picks a damage
multiplier, `damageTable` in `src/data/balance.ts`). The HUD shows them: a
Command badge on the top bar and Command in the console (C), Train
on the hero card (L), each hero's attack type in its colour on her card and
Tavern offer, armour and wave-trait chips on the enemy card (the armour
chip's hover is the damage table's column), the next three waves beside
Start wave, the five Portal slots left (easy) to right (hard) with skulls
for difficulty, each slot's level and a resting slot's return wave, the
forge's result odds, and a floater naming each dropped item. Ask A27 added
RPG systems (DESIGN.md 3.3 and 3.5): each Portal slot levels up when its
contract's wave starts (bigger contracts, better rewards), the run's uses
(attunement) unlock Portal perks and four expedition destinations, a hero
sent on an expedition is away for a few waves and comes back with gold, XP
and an item (ask A48: each run draws its four destinations, one per tier,
from a pool of twelve, with a stream of the seed apart from the run's RNG,
and each destination favours one hero trait and shuns another, a main
attribute or an attack type, for 15 points of chance either way), and every item rolls affixes scaled by its item level. The
Portal window shows the attunement track and has Contracts and
Expeditions tabs; item tooltips show item level and affixes. Early regular
mobs have 2.8 times their HP on wave 1, fading out by wave 10, so no
level-1 hero one-shots a wave-1 mob (DESIGN.md 3.6); the bot's `passive` policy (a
hero or two, nothing else) loses Adventure 1. The tier curve is
tuned with the bot for the heroes a player has on each tier (`--pool real`,
DESIGN.md section 3.7), retuned after asks A17 to A23 (types, Portal,
merge odds, levelling, random waves) and again after ask A27 (Portal slot
levels and attunement, expeditions, rolled item stats): 94% on Adventure 1,
74% on 2, 64% on 3, 41% on 5, 27% on 7, 13% on 10, with no runes; checked
again after asks A34 and A48 (300 seeds: 95, 72, 63, 40, 27 and 15%, inside
the noise, not retuned) and after the talent rework of ask A53 (94, 73, 59,
42, 29 and 14%). `--runes`
measures a rune set (DESIGN.md 3.7, "Runes").
`--hits` prints hits to kill per wave. Per-hero balance was never tuned. Keep the crowd-control limits in
`src/data/balance.ts` (`stunCap`, `stunGrace`, `knockbackGap`): they prevent a
soft-lock.

The world is map-driven (`src/render/world.ts`, `weather.ts`, `postfx.ts`, `precipitation.ts`, `foliage.ts`, `scenery.ts`, `atmosphere.ts`): a sculpted floating highland island with bundled CC0 photogrammetry PBR textures (`public/textures/env/*.webp`, instant procedural fallback on frame 0), shaderpack-grade dynamic weather (Golden Sunbreak, Highland Rain, Thunderstorm with sheet lightning, Highland Mist, Amber Sunset; `V` cycles modes, `?weather=` overrides), MSAA HDR `UnrealBloomPass` + filmic split-tone post-processing (`postfx.ts`, bypassed on software renderers), 3,400 wind-slanted 3D rain streaks, ground splashes, volumetric diagonal sun godrays, curling woodland ground mist, `FogExp2` aerial haze, mirror-wet cobblestone puddles with animated concentric raindrop ripples and live sky/sun/lantern/lightning Fresnel reflections, bevelled zero-overlap fortress kerbs, grounded stone plazas under buildings, 5-tier basalt cliffs with arcane Rift veins, 14 drifting satellite islets, wind-coupled 3D grass tufts (automatically cleared under occupied hero tiles) and wildflowers, camera-safe CC0 photogrammetry woodland props (`public/models/env/*.glb`; `docs/ENV_CREDITS.md`) with dynamic warm lantern `PointLight`s and volumetric fog cones, and a weather-reactive Rayleigh-Mie sky dome with parallax volumetric cloud decks and ambient particles. Each hero stands on a pad that stays in
its own cell: a tinted wash, a crisp rim line, and a spill of light only on
open sides (DESIGN.md section 2, "Hero pads"). The camera opens on four fifths of the map
(`src/render/camera.ts`). All eight heroes are drawn with PBR materials (ask A58: the owner dropped cel shading; DESIGN.md section 5, "Hero look: PBR"): seven Meshy v2 models from GPT Image turnaround sheets (base colour only), and Kaede, a high-detail PBR model (baked normal, ORM and AO maps) built from the owner's v3, who draws, cuts and sheathes a separate katana and alternates two attack clips
(`src/render/heroes.ts`); Elowen and the older Kaedes were removed (A58). Each hero has 2D portraits (`src/ui/hud/art`, cut by
`tools/portraits.py`); every enemy has a Meshy model too (`src/render/enemies.ts`;
spheres only while a file loads), and an enemy a portal contract brought wears
its kind's pact variant: ivory and gold with a hot-magenta pact seal
(`bodyKind`, DESIGN.md section 5). The Builder is a procedural stickman
(`src/render/builder.ts`) that walks with a stride and sketches with one hand
while it works; an unfinished hero is drawn pale like chalk, with a progress
ring (`src/render/progress.ts`), and her finish bursts with "Ready". Three buildings (Tavern T, Armoury I, Portal P) stand on the
reserved map edges as procedural models (`src/render/buildings.ts`); the
Armoury and the Portal open their own HUD windows, the Tavern lights its
row in the console; each nameplate stays above it and hides off screen. Combat is drawn by `src/render/combat.ts`: each
ranged hero launches a pooled projectile (`projectiles.ts`) and the hit's
feedback waits for it to land; a cast plays the hero's third clip, charges on
her and releases in her own look: each hero has an effect kit
(`src/render/fx/kits/`, ask A20, `docs/notes/hero-fx.md`) for her charge,
basic hit and every talent, with physics (sparks, rubble, casings and leaves
fall and bounce; enemies hop and slide back; cracks and scorch stay on the
ground). Low-level effects (sparks, chunks, rings, ribbons, decals) and
floating numbers are in `effects.ts` and `floaters.ts`. Enemies come out of a torn rift
(`rift.ts`) and march on the Ward (`ward.ts`), which shows lives and reacts
to leaks. The big moments knock the camera (`shake` in `camera.ts`, ask
A47: an ultimate, an elite or boss falling, a leak; off under reduced
motion). Perimeter forest groves, road lanterns, boulders, ferns, ruins and camp clutter frame every map procedurally.

Audio (`src/audio`, DESIGN.md section 5) mixes free CC0 sounds (the first
pass, measured, then heard and liked by the owner on 2026-12-12) with an
ElevenLabs pass: an original score for title, prep, combat and boss (each a
seamless loop), a cast sound per hero and an impact per active talent, and
eight hero voices. The ElevenLabs pass is measured but has not been heard by
a person yet. The loop feeds it the sim's
events (`flush` in `src/app/game.ts`), each command's result (a refusal
beeps, the Builder's focus order has its own sound) and the scene (title,
prep, combat, boss wave, result); one delegated listener on the HUD root
plays hover and click, and the error sound for an `aria-disabled` control.
Hits, spell impacts and deaths play when they land on screen: the combat
view reports each landing (`onLand`) and `cuesForLanding` maps it. Voice
lines go through the director in `src/audio/voice.ts` (one line at a time,
cooldowns per hero and kind of line) on their own bus under the effects.
Music crossfades between four tracks; there are no stems. M mutes,
except while a hero is selected in prep, where M still moves her. Volume and
mute are stored under `riftward.audio`; the HUD has no volume slider yet.
Nothing is fetched before the first frame. In dev builds
`window.__riftwardAudio` exposes stats, `play(cue)`, `setVolume` and
`recent` (the last 200 lines: each cue and what became of it, played,
limited or dropped, and each `abilityCast` event and cast landing, all
stamped in seconds, so impact timing can be checked).

The HUD is a port of round 4 mockup 01 (`src/ui/hud`, CSS in `hud.css`,
scaled by window height). The menu and result screens use the graphite
plate (`src/ui/hud/Screens.tsx`). Every session opens on the title, its own
ink skin (`.ink-front`, ask A26, DESIGN.md 3.0): full-bleed key art
(`src/ui/hud/art/key.webp`, encoded by `tools/art/keyart.py`) that moves in
a WebGL2 shader while the title is open (`AnimatedKeyArt.tsx`, ask A32; its
rig and blink textures come from `tools/art/keyrig.py`), a painted
wordmark image (`src/ui/hud/tex/wordmark.webp`, ask A30), and Play and
Settings, nothing else (ask A31). The camp and Settings are round 7's v10,
"Rift light" (ask A56, DESIGN.md 3.0; `camp.css`, textures from
`tools/art/camp.py`): Play opens the camp (`Hub.tsx`), the Crossroads
projected as light on an iron table with each Adventure a pillar of light on
the road (`CampMap.tsx`; the projection, the cameras and the layout are in
`camp.ts`, tested against the mockup), the chosen Adventure's dossier with
Begin, and a sigil rail that opens Runes, Progress, Prestige and Records as
glass panels while the camera moves the map aside (`CampPanels.tsx`).
Settings (`Settings.tsx`: sound levels, in-game UI scale `0.5x–1.5x` with default `1.0x` shrunk `/ 1.3` from the legacy base so `1.3x` restores legacy size, mute, the FPS readout, the controls)
stands under the camp's gear (F10), over the bare projection from the
title, and over the battlefield from the in-run menu. Runes
(`src/data/runes.ts`, rules in `src/meta/runes.ts`; DESIGN.md 3.7) are
equipped under a capacity; 44 of the 75 are cards that pair a bonus with a
drawback (ask A34); their perks (`RunPerks`, `src/sim/perks.ts`) reach
the sim through `SimOptions.perks`; no runes give the same run as before.
Round 5 (fourth playtest, asks A34 to A53, `docs/mockups/hud5`; the owner
reopened the mockup rounds and then gave full control, so the frames were
built without a pick): one type system (Barlow and Barlow Condensed, five
sizes, no tracking or forced capitals; `src/ui/hud/type.test.ts` enforces
it). With nothing selected, the console (`Console.tsx`) sits bottom centre:
the Builder and its orders, every hero as a chip, Command, the Tavern's
three offers with Reroll and Lock, the stash (past eight items a "+N" badge
pages through the rest), quick Merge and the Armoury; the Builder window,
the Tavern window and the building bar are gone. Selecting a hero swaps it
for her card (`HeroCard.tsx`: figure, talent slots, Train, Move, Bench,
Sell, stats with what items and talents add, damage against each armour
type, six item slots). The Armoury's window shows four offer cards; the
Portal window's destination cards show the trait each favours and shuns.
Under the wave title a dock holds Start wave and speed in prep, and pause,
three speeds and the wave's packs (bosses and elites first, each counted
down with a check at zero, an HP bar on a boss or elite) in combat.
Tooltips carry a picture, rows with icons and coloured keywords. The talent
pick is one graphite plate with her figure, three straight cards with the
stats a talent changes as before and after on her (`statsWith`), and her
talent path with Later (DESIGN.md, "Talent pick"). Every talent is a
mechanic, not a stat line alone (ask A53; a test in
`src/data/content.test.ts` holds every pool to it). The camp's Runes section
shows the collection as glass tiles beside the hand and its capacity, bonus
in green and price in red. Since the third playtest the field also shows mana bars,
talent beacons, pads coloured by level and a marker for each move order;
a damage meter replaces the after-wave summary and F2 toggles an FPS
readout (DESIGN.md section 2; `docs/ASKS.md` rows 29 to 81).
History: the owner rejected flat UI, then the first three mockups
(`docs/mockups/hud`), then gave notes on ten more (`docs/mockups/hud2`). The
owner's rules: a small general HUD with nothing selected; selecting a hero
swaps it for her card; no rarity symbols (DESIGN.md, "HUD brief, round 3").
Of round 3's three skins (`docs/mockups/hud3`) the owner picked B, slate.
Round 4 (`docs/mockups/hud4`) gave graphite (01), the skin in use. Round 5
replaced the layout, the type and the windows of the Tavern and the
Builder (asks A42, A43: "Remove the builder UI window", "Tavern should be at
the bottom center").

Selection and placing state live in `src/app/game.ts` and are pushed to the
view with `select` and `setPlacing`; that bends rule 7 and is accepted for now.

## Jam constraints, in five lines

1. Deploy must begin before 2026-12-18 23:59 PT. Solo entrant, Strategy track.
2. Static build, `index.html` at the root, desktop browser, mouse and keyboard.
3. No login wall, payments, ads, crypto, API keys in the build, or pre-jam game code.
4. Fill every window from 1024x640 to 3440x1440. First frame within 30 s
   without network (the only hard fail). Warnings: 45 fps at 1080p, 50 MiB
   and 10 s to the first playable frame (`og.ready()`), 50 MiB unpacked build.
5. It must be a complete, polished game. Review playtests judge depth and effort.

## Working agreements

- Commit to `main` in small steps with clear messages. Do not push unless asked.
- Budget cap is USD 20 to 30 in total. Ask the owner before any spend.
- Secrets (Meshy, ElevenLabs keys) live in environment variables, never in the
  repo or the build.
- Visual checks: look at every rendering or UI change in the T3 browser preview
  before reporting it. The owner rejected work that was shipped unseen. The
  preview needs `T3CODE_SERVER_BROWSER_SANDBOX=0` (set on 2026-12-11 in
  `~/.config/systemd/user/t3code.service.d/browser-sandbox.conf`, active after
  a T3 restart). If the preview still fails, say plainly that the change is
  unverified. The preview machine has no GPU (SwiftShader, a few frames per
  second), so `battlefield.ts` drops to a low quality tier there; frame rate
  must be measured on real hardware. In dev builds `window.__battlefield`
  exposes `lookAt(col, row)` to aim the camera for a screenshot, and
  `window.__riftward` exposes the sim, `send(command)`, `actions` (the HUD's) and `advance(seconds)`.
  `?seed=N` fixes the run.
- The Meshy key is in `/root/.config/riftward/meshy.env` (outside the repo,
  expires 2027-01-10). Run the pipeline with
  `node --env-file=/root/.config/riftward/meshy.env tools/meshy/pipeline.mjs ...`.
  Generation spends the owner's credits: check the balance and keep to the
  credit plan in DESIGN.md section 5.
