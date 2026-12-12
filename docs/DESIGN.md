# Design: Riftward

Anime hero tower defense for **OpenGame Game Jam #1**, Strategy track.
This file is the source of truth for decisions. Change it in the same commit as
the code that changes a decision.

Status legend: **LOCKED** = decided by the owner. **DEFAULT** = chosen by the
agent, change freely. **OPEN** = needs an owner decision.

## 1. Jam constraints

Source: <https://opengame.io/jam>, <https://opengame.io/rules>,
<https://docs.opengame.io/llms.txt> (read 2026-12-11).

| Constraint | Value |
| --- | --- |
| Deadline | Deploy must begin before 2026-12-18 23:59 PT (2026-12-19 07:59 UTC) |
| Target submit date | 2026-12-17, one day of buffer |
| Entrant | Solo, 18+, owner's own OpenGame handle, max 2 entries |
| Track | Strategy (lists tower defense by name) |
| Judging, equal weight | Creativity, depth, fun, performance, visual fidelity |
| Build | Static files, `index.html` at root, deployed with the `opengame` CLI |
| Platform | Desktop browser, mouse + keyboard. No mobile, no touch-only |
| Forbidden | Login or email wall, payments, ads, crypto, API keys in the build, pre-jam game code |
| Completeness | Must be a complete game. Review runs a bot playtest and an agent playtest of "depth and effort" |
| Window sizes tested | 1920x1080 (primary), 1366x768, 2560x1440, 3440x1440, 1024x640. Fill, never letterbox |
| Performance targets | 45+ fps median at 1080p, under 50 MB before first frame, under 10 s to playable, under 1.2 GB memory |
| Hard fail | No first frame within 30 s. Review sandbox has no internet, so the first frame must not need the network |
| Quotas | 5 deploys per rolling 24 h, 5 reviews per UTC day, 10 playtest runs per 24 h |
| Evidence | OpenGame may request development history. Commit small and often |

Consequences:

- All assets ship inside the build. No runtime calls to third-party hosts.
- Account progression is a local save (`localStorage`). The published game origin
  is stable across releases, so saves survive updates.
- Generated art, models and audio are produced at dev time by scripts in
  `tools/`. Keys live in environment variables and never enter the build.
- Judges and the review playtest see the first 5 to 10 minutes. The first shop,
  talent pick, portal offer and MVP card must all happen by wave 3.

## 2. Locked decisions (owner answers, 2026-12-11)

- **Genre:** tower defense where towers are heroes. Reference feel: Warcraft III
  custom tower defense maps (hero towers on grass beside a wide paved mob road).
- **Presentation:** real 3D in Three.js. Heroes are full-proportion anime
  characters (about seven heads tall, not chibi) with clean cel shading and
  detailed outfits, in the style of MMD or VRM models. Every hero has visible
  "look" effects: auras, ground glows, weapon trails.
- **Model source:** Meshy for everything, heroes included (owner, 2026-12-11).
  VRoid Studio was offered for a cleaner hero look and the owner chose Meshy.
  Known risk: Meshy heroes may look rougher than hand-built models
  when the camera is close. Mitigations are toon shading, outlines, effects and
  rig-friendly designs. Last-resort fallback: keep the 3D world and show heroes
  as 2D billboard sprites.
- **Original characters only.** No existing characters, no ripped or downloaded
  fan models, and never feed third-party character art to a generator.
  The jam bans sexual content: heroes are clearly adult and fully dressed.
- **UI taste:** Warcraft III style bottom console with ornate, textured frames:
  material, grain, bevels, glow, and hero art worked into the frame. Flat
  coloured panels were rejected as bland. Owner references: custom Warcraft III
  UI skins and the Boltgun main menu (texture and ornament, not their layout).
- **Mockups need real materials.** Three flat HTML mockups were rejected on
  2026-12-11 because they could not show 3D or materials, so world proposals
  are shown in-engine with real models. Later the same day the owner asked
  for HUD mockups ("Go for game looking assets, textures etc ... Perhaps make
  some mockups?"). A HUD mockup is a full-size page over a real screenshot of
  the game, built from baked material skins. Never flat fills or gradients.
- **HUD brief (owner, 2026-12-11, on the stub HUD):** "This feels like a dev
  panel rather than a game panel", and "there is a lot of texts on it, it
  overwhelms the user with information, not easy to follow and read".
  Parchment must look like paper, "artifact looking textures, plank, ripples".
  Rules taken from this: every surface is a material (wood, slate, parchment,
  leather, metal); numbers and icons replace labels; a long description
  appears only in a tooltip on hover; one obvious forward button. The stub
  shows about 190 words at once. The mockups show about 16, plus a 12 word
  tooltip.
- **HUD brief, round 2 (owner, 2026-12-11, on mockups A to C):** "the
  borders are not very subtle"; B's thin bronze board was "the most subtle
  one", and textures beat solid colour. "Make it dynamic, take it to the next
  level": the stat numbers on parchment are "hard to see and ugly"; text needs
  a darkened area of the panel, "pure black is not an option as its solid, it
  needs texture". The owner's reference is a Warcraft III stat panel marked
  "texture 1" (frame), "texture 2, divider" and "texture 3, accomodate human
  readable text" (the dark well). "Our VFX is solid boring colors, and this is
  a recurring pattern" (hero pads against a reference pad). "Multiple places
  where the UI dont match each other and alignment and placement are all over
  the place." Asked for ten mockups that "stand out from each other" to "nail
  the looks I want". Pass or fail statements for every HUD mockup and the
  real HUD:
  - Edges are thin: B's thin bronze is the upper limit. No gems, rivets,
    corner plates or studs, on hero cards too.
  - The frame is the dullest thing on screen; text and icons are the
    brightest.
  - Three layers: frame material, a divider, and a dark textured well. Every
    word and number sits in a well. A well is never flat black.
  - Numbers are light on a dark well, at least 7:1 against the lightest part
    of the well behind them, and at least 14 px for a stat value.
  - One family per HUD: every pressable thing shares one rim, one set of
    sizes and one hotkey corner.
  - One grid: an 8 px unit. Panels that sit side by side share their top and
    bottom edges.
  - No solid fills or 1 px solid outlines for state. A glow is a soft
    falloff, never a flat ring.
- **HUD brief, round 3 (owner, 2026-12-12, on the ten round 2 mockups):**
  "the UI should be minimalistic, clicking the hero pops up a UI related to
  her and hides rest like lvl up, items etc. Deselect means bringing up the
  general UI back again. It should not cover screen too much the general UI,
  rest can cover a bit more since they can be hidden by deselection." "Like
  on mockup 10 I like the things at the top, albeit slightly polishing
  needed." "Mockup #7 is not too bad for hero card rest is bad." "I don't
  like the name Tavern or smashing multiple systems into the UI. We have a
  tavern building which brings up the tavern UI for example." "Mockup 3 quite
  decent but not really it either. The rarity symbol just outright sucks."
  "Mockup #1 is also good but perhaps "too" identical in colors and stuff to
  reference, which could be a problem. But don't exaggerate I don't mean
  identical is bad but perhaps not too identical." Pass or fail statements
  added to the round 2 list:
  - Two modes. With nothing selected the general HUD is small: the top bar,
    a column of hero portraits, Start wave and speed, and nameplates on the
    buildings, about 11% of the screen. Selecting a hero hides the general
    HUD and shows her card (level and experience, stats, items, talents,
    orders); Escape or a click on the ground brings the general HUD back.
    The hero mode may cover more (about a third, half with the talent pick
    open). The top bar stays in both modes, because gold, lives and the wave
    matter in both (our choice; the owner may want it hidden too).
  - One system per window. A building on the map opens its own window: the
    Tavern sells heroes only. Items and contracts get their own buildings,
    the Armoury and the Portal (built 2026-12-12; keys T, I and P).
  - No emblem that is not a control or a number. No rarity symbol, gem or
    winged badge.
  - A skin takes a reference's construction but not its exact colours.
- **HUD pick, round 3 (owner, 2026-12-12):** "B Slate best. Now 10 mockups
  of it with varying colors, textures, placements, creativeness and more. Be
  free in expressing your creativeness." Skin B (slate) is the family: a
  window with a title strip, rows as darker slabs with grooved gaps, square
  slots, flat buttons with the key in a corner. Its colours, textures and
  placements are open again in round 4.
- **Hero pads (2026-12-11, second pass):** the first glow pass was
  rejected: "nothing like the reference image, like they're overlapping each
  other". Each pad drew on a quad 1.6 cells wide and painted into its
  neighbours. Rule now: nothing a pad draws lands in another pad's cell.
  Numbers measured on the owner's reference (a 90 px cell): a crisp rim line
  2 to 3 px wide (`PAD_LINE` 0.028 of a cell) in a saturated, lighter form
  of the hero colour; edge sharpness 1 to 2 px; a wash covering about a
  third of the ground in the middle, rising to about three quarters over
  the outer fifth against the line; pads that touch meet at a hard seam,
  each with its own line. Light spills past the block only on sides with no
  pad and no kerb, diagonals included, fading over about a tenth of a cell
  (`PAD_SPILL` 0.16 is the drawn limit). A pad beside the road stops at the
  kerb's inner face. The line shimmers by 3%. Before and after:
  `docs/mockups/hud2/renders/pads-before-after.jpg`. The selection ring and
  the attack range are soft lines over a faint wash.
- **Pad colour by level (owner, 2026-12-12, ask A05):** "the box square all
  start white/gray for everyone and increase the more you star them up / lvl
  them up ... 15 and final color". The pad no longer takes the hero's
  colour: it takes her level's tier (`LEVEL_TIERS` in
  `src/render/heroMarks.ts`): grey from level 1, green from 3, blue from 6,
  purple from 9, orange from 12, and radiant gold at the cap, 15. A grey keeps
  its low saturation in the wash and the line. The Builder's burst on a
  finished hero keeps her own colour.
- **Marks over the heroes (owner, 2026-12-12, asks A22 and A07):** every
  finished hero with mana has a thin blue mana bar over her head ("Units need
  a mana bar as well"). A hero with a talent waiting has a gold column of
  light rising from her pad and a turning gold gem over her head ("some cool
  VFX for heroes that has talent ready to pick so its easy to tell who needs
  it"). Both are instanced, one draw call per kind (`src/render/heroMarks.ts`).
- **Move order answer (owner, 2026-12-12, ask A09):** "theres no
  confirmation signal like in RTS when you right click to move". A right-click
  on the ground walks the Builder whatever is selected, and the ground answers
  where it landed: four green chevrons close in, a ring snaps out and the point
  flashes, over 0.6 s (`src/render/moveMarker.ts`). A box drawn round the
  Builder selects it (ask A08: "Drag select builder dont work").
- **HUD pick, round 4 (owner, 2026-12-12):** "Graphite and Gunmetal for
  sure. Storm not too bad either but for sure graphite and gunmetal. I think
  we spent enough time on UI now, resume actual work and systems now." The
  mockup rounds are closed. LOCKED: what 01 and 07 share, which is round 3's
  top bar, the column of hero portraits on the left, Start wave with speed,
  nameplates on the buildings, and the same hero card contents (portrait,
  class and attribute, level bar, eight stats, six item slots, talent slots
  at 1, 4, 8 and 12, orders Move, Bench, Focus and Sell). DEFAULT, chosen by
  build cost: 01's placement and graphite material, because it fits 1024 by
  640 as drawn and needs nothing that follows the hero's position on screen.
  07's gunmetal skin and its brackets round the selected pad are the first
  extras if time allows. The real HUD is ported from the 01 mockup CSS in
  one timeboxed pass, with no new options shown to the owner.
- **HUD mockups, round 4 (2026-12-12, owner picked 01 and 07):** ten
  variations of skin B in `docs/mockups/hud4`, each in three states (nothing
  selected, Kaede selected, Tavern clicked); renders in
  `docs/mockups/hud4/renders` (`all-general.jpg`, `all-hero.jpg` and
  `all-tavern.jpg` show the ten side by side). Every pair differs in at least
  two of placement, material, accent and type.

  | # | Name | Material and accent | Type | Placement and idea |
  | --- | --- | --- | --- | --- |
  | 01 | Graphite | cleaved graphite, teal | Mulish | Round 3 refined: shorter card, portrait beside the name, 2 by 3 inventory beside talents and orders |
  | 02 | Frost | the only light skin: pale rime slate, dark ink, ice blue | Noto Sans | Mirrored: resources left, place and hero row right, card left, Start wave bottom right |
  | 03 | Basalt | pitted black basalt, crimson | Barlow Condensed capitals | Console along the bottom with the portrait in a raised hump; with nothing selected it sinks to a ledge; the Tavern is a wide shelf |
  | 04 | Verdigris | copper frame gone to patina, mint | Alegreya Sans | No bar: place plate, a wave tab naming the coming wave, a resources plate; wide card bottom right |
  | 05 | Obsidian | black glass with a violet rift seam | Marcellus names, Mulish numbers | Glass band on top; diamond hero chips; card opens with her portrait full bleed |
  | 06 | Limestone | slate wells in pale limestone frames, titles cut in a stone lintel, cobalt | Alegreya Sans SC | One plate hanging from the top centre; the card split into two wings in the bottom corners |
  | 07 | Gunmetal | brushed metal, cut-corner frame (nine-slice), lime | Barlow Condensed italic over Noto Sans | Windows float beside what opened them, tied by a leader line; lock brackets round the hero's pad; Start wave under the wave title |
  | 08 | Storm | blue slate with rain streaks, electric blue | Noto Sans | Top of the screen left free: the bar runs along the bottom; the hero panel sits above it, built round her portrait |
  | 09 | Moss | lichen slate, round corners, pill buttons, sage | Nunito | Everything general in one rail down the left edge; cards and the Tavern slide out of it as drawers |
  | 10 | Ink | blue-black rag paper, hairlines, no title strips, rose | M PLUS Rounded | No bar: a large wave readout top left, large resource numbers top right, round chips; the card is a full-height strip on the right |

  - Footprint (panels only): nothing selected 6.2 to 10.9% with 11 words
    (13 in 04, which names the coming wave); Kaede selected 22.3 to 30.4%
    with 25 to 28 words; Tavern open 20.1 to 28.5% with 25 to 27 words. Not
    comparable with round 3: the top bar now counts as three
    boxes round its content instead of one full-width box, and 06's hanging
    plate frame and corner menu are not counted. No panel covers Kaede when
    she is selected, or the rift ring and the core tile otherwise
    (`build.py` checks the rectangles). On this camera every variant but 05
    and 10 cuts into her range ring (01 only with the stash corner). With
    her selected, the card hides the rift ring in 02 (09 leaves a sliver)
    and the core tile in 01, 04, 05 and 10 (06 and 08 clip it); the owner
    allowed that mode to cover more, so this is a trait, not a fault.
  - At 1024 by 640, worked out from the CSS sizes (panels keep their pixel
    size and their edge): 01, 02, 04 and 06 fit as drawn. 03's console
    columns need 1248 px, so it needs a narrower set. 05's card ends at
    644. 07's card must clamp to the screen. 08's panel and stash (976 px
    together) fit only if centred as a pair. 09's stash ends at 668 and must
    move beside the card, and its rail runs to 704, so four heroes and Start
    wave need about 64 px less. 10's strip needs about 35 px less. The
    clear checks ran at 1280 by 720 only, and panels that keep their pixel
    size take about 1.4 times the share of a 1024 by 640 screen.
  - Materials at 1x: `docs/mockups/hud4/renders/materials.jpg` shows an
    empty window of each variant.
  - Tools: `layout.html` holds the content with no positions, `base.css` is
    skin B in round 3's positions, each `variants/*.html` restyles and moves
    it (and may add elements of its own), `textures.py` bakes every variant's
    texture losslessly (lossy WebP flattened the dark grain), `build.py`
    writes each state and a three-state sheet to `out/` and logs the checks.
- **HUD mockups, round 3 (2026-12-12, owner picked skin B):** one layout
  in three skins, each shown in four states, in `docs/mockups/hud3`; renders
  in `docs/mockups/hud3/renders` (`all-twelve.jpg` shows them together).
  - Layout: mockup 10's top bar (the place and Adventure tier, a pennant for
    the tier, a badge for talents waiting, the wave, gold, lives, enemies,
    contracts signed, the menu), a column of hero portraits on the left edge,
    Start wave and speed in the middle of the bottom edge, nameplates on
    the reserved building ground, and mockup 07's hero card on the right with
    a small stash beside it. The talent pick is a strip along the bottom, so
    the hero and her range stay in view. The Tavern window opens beside the
    Tavern nameplate and holds the three hero offers and Reroll.
  - Skins: A, gold leaf (07's black plate, cusped gold hairline, dotted
    medallions); B, slate (01's window construction in cool graphite with a
    steel edge and a teal accent, Mulish, without the reference's watermark,
    help button, tabs and checkboxes); C, navy (03's navy window with a thin
    gold frame, without the gem, wing plates and hexagonal price plates;
    numbers in Noto Sans because Cinzel and Marcellus draw 1 like I).
  - States: nothing selected (footprint 10.7 to 10.9%, 11 words), hero
    selected (32.3%, 25 words), talent pick (47.5%, 53 words), Tavern clicked
    (24.4 to 24.6%, 25 words). The footprint counts panels only; the fade
    behind the top bar darkens a further strip about 96 px tall. The backdrop was captured again from the game
    with the current pads, one camera for both frames (Kaede selected with
    her range, and nothing selected).
  - Tools: `layout.html` is the one DOM; `skins/*.html` style it;
    `build.py` writes every skin in every state to `out/` and logs the
    layout check plus the footprint; `textures.py` bakes skin B's graphite.
    Buildings are not modelled; the nameplates mark where they go. Hero art
    is placeholder except Kaede.
- **HUD mockups, round 2 (2026-12-11, superseded by round 3):** the owner
  rejected round 1 and its kit: "ditch it ALL. I don't like the symbol being
  reference to rarity, ugly UI. Everything is bland. Use my reference images
  FAITHFULLY please almost copy paste." Ten mockups in `docs/mockups/hud2`,
  each built alone after one of the owner's references, renders in
  `docs/mockups/hud2/renders` (`all-ten.jpg` shows them together).
  - 01 slate MMO windows (R6, R7), 02 gothic slate bands (R10, R15), 03 navy
    windows with gold frames (R12, R14), 04 arcade orange on see-through
    black (R11), 05 watercolour paper (R8, R4), 06 paper tickets (R9),
    07 black plate with a gold hairline (R5), 08 dark wood console along the
    bottom (R1), 09 illustrated cards (R13, R3), 10 sepia ink pages with a
    gold wave road (R2).
  - Method: each mockup takes its reference's construction, composition and
    measured values (colours, line widths, spacing) and nothing else. Every
    icon, ornament, frame and texture is drawn by us; fonts are open
    (OFL-1.1, licences in `fonts/`); no reference pixels are used, and the
    reference images are not in the repo. No rarity symbols anywhere.
  - All ten show the same state: wave 1 of 25 in the prep phase, 13 Rift
    Slimes, 85 gold, 20 lives; the shop offers Brann (50), Hilde (70),
    Ilyra (130, too dear), Spyglass, Hunting Gloves, Swift Anklet (15 each)
    and Serrated Blade (30), reroll 5; one contract of three signed; Kaede
    selected at level 1 with Hunting Gloves and a talent ready. Hotkeys M
    (move), B (bench), F (focus), X (sell) and Q/E (cycle heroes, in 05) are
    proposals. 08 has the Heroes tab open, so its items and contract details sit
    behind tabs; 09 shows items as cards whose names appear on hover.
  - Tools: `textures.py` bakes each mockup's textures (numpy and PIL) into
    `tex/`; `build.py` inlines fonts, textures and art into standalone pages
    in `out/` (not committed) and adds a layout check that logs to the
    console: 4 px grid, shared edges, clipped text, numbers of 14 px or more,
    no overlapping regions. All ten pass.
  - Hero art is still placeholder except Kaede, which limits 03 and 09 most.
- **HUD mockups, round 1 (2026-12-11, rejected):** sources in
  `docs/mockups/hud`, renders in `docs/mockups/hud/renders`. All three show
  the same state: wave 1, the shop open, Kaede selected.
  - A, Citadel console: the map above, one carved wood and bronze console
    below with slate wells; the shop is a drawer above the console.
  - B, Field ledger: no console. Leather and parchment pieces lie over the
    whole map; the selected hero is an open ledger; the shop is a notice
    board of posters.
  - C, Card table: slate and gold. The shop is a hand of large hero cards;
    the selected hero is a card with a plate of numbers.
  Method: `make_textures.py` bakes procedural nine-slice skins (WebP, lit
  height fields, each tiles without a seam) that CSS draws with
  `border-image`; static images, no runtime filters. `build.py` assembles a
  standalone page per mockup into `out/` (not committed). Fonts: Cinzel for
  titles and numbers, Alegreya Sans for small text, both OFL-1.1 and bundled
  through `@fontsource`. Hero art in the mockups is placeholder: only Kaede
  has a portrait. No HUD code is written until the owner picks a direction.
- **Setting:** dimensional rift fantasy. A citadel at the crossroads of worlds.
  Heroes are pulled in from different dimensions, enemies pour out of rifts.
- **Map and placement (owner, 2026-12-11; widened 2026-12-12):** fixed enemy
  road. There are no hero spots. Since the second playtest (owner,
  2026-12-12: "you can place the hero on ANY tile, dont make pre-determined
  slots to build") a hero can stand on any cell of the map that is not road
  and not under a building (`MapDef.buildAreas` is gone). All of that ground
  is the same bright grass; the road is stone; the island outside the map is
  worn, dark ground. A hero stands on a square pad in its own colour, as in
  the owner's reference. Free cells are marked with light only, and only
  while a hero is being placed: every free cell a hero may stand on, and the
  cell under the pointer (green if a hero fits, red if not). Rejected on
  2026-12-11: a carpet of stone build tiles along the road, fixed hero
  spots; and on 2026-12-12, lawn areas that limited where heroes go.
- **Scale references (owner, 2026-12-11):** two Warcraft III anime tower
  defense maps. The version with a road one cell wide and the whole map on
  screen was called "too miniature". Measured on the references and on the
  build of that evening (1280 x 720):

  | | Reference A | Reference B | Riftward that evening |
  | --- | --- | --- | --- |
  | Cells across the screen | about 12 | about 17 | about 14 |
  | Road width in hero cells | about 2 | 3 to 4 | 2 |
  | Hero height, share of screen height | 12 to 15% | about 13% | about 20% |

- **Look of the ground: "Try go for this" (owner, 2026-12-11, on Reference
  A).** Reference A is the target for proportions and for the ground. It was
  measured again with care (the first table had its road too wide), and the
  build was matched to it. Each line can be checked on a capture:

  | | Reference A | Riftward |
  | --- | --- | --- |
  | Road width | 1.9 hero cells | 2 cells |
  | Hero height over cell width, on screen | 0.75 to 0.95 | 0.8 standing, 0.9 to 1 in a wide pose |
  | Cells across the screen | about 12 | 13.6 at the opening view |
  | Road colour (sRGB mean) | 107, 107, 105 | 113, 110, 116 |
  | Grass colour (sRGB mean) | 70, 99, 34 | 70, 108, 34 |
  | Kerb | dark line, 0.12 cell wide | dark stone, 0.11 cell wide |

  - The ground is flat. The road is not sunken and has no walls.
  - The road is one even grey: square setts on the diagonal, four to a cell,
    thin dark joints. Nothing on the road is brighter or more colourful than
    what walks on it.
  - A low dark kerb outlines the road. Rounded road corners, as in the
    reference, are not built yet.
  - Grass is bright and even, without a grid. The map's grass is brighter
    than the island's ground outside the map, where no hero can stand.
  - Each hero stands inside its own cell on a pad in its colour. The front
    row of a lawn block does not hide the cells of the row behind it.
  - Not matched on purpose: the view shows 13.6 cells across where the
    reference shows 12, because the owner asked to see about 80% of the map.
    `OPENING_SHARE` in `src/render/camera.ts` is the one number for that, and
    `HERO_HEIGHT` in `src/render/layout.ts` the one number for hero size.
- **Map size and camera (owner, 2026-12-11):** the map is small: 17 x 12
  cells, road two cells wide (`MapDef.pathWidth`) and 42 cells long, in the
  shape of the owner's sketch: down the west side, a tight U, across the top,
  back through the middle, south to the core. The pockets between two
  stretches of road are two cells deep, so two heroes fit above each other.
  The camera opens on at least 80% of the map's width and depth, centred on
  the road (the owner: "it can see about 80% of the map already"); it comes
  closer only when a whole road fits. Warcraft III style camera: tilted
  perspective, wheel zoom from a close hero to the whole map, panning with
  WASD, arrow keys, middle-mouse drag or the mouse resting within 12 pixels
  of a window edge (owner, 2026-12-12, ask A12: "not possible to move camera
  with cursor on edges like in RTS"; `EDGE_PX` in `src/render/camera.ts`,
  off while a menu covers the field and when the mouse leaves the page),
  never beyond what the furthest zoom shows. No minimap yet.
- **Scale (owner, 2026-12-11):** one cell is 2 world units and a hero is 2.4
  tall (1.2 cells; it was 3.8 before the match to Reference A). Enemies walk
  in one line through the middle of the
  road, so a hero in the first row of lawn is 1.5 cells from them. Hero
  ranges are set for that: the first numbers times 1.35, plus 0.5 (melee 2.7
  cells, ranged up to 5.4). Apply the same rule to every new hero. Heroes are
  selected with a click and show a selection circle and their range.
- **Buildings (owner, 2026-12-12):** systems live in buildings on the map,
  not in the HUD: "We have a tavern building which brings up the tavern UI".
  Clicking a building opens its own window. Columns 15 and 16 and rows 10
  and 11 of the map are kept free for them; in the references these are
  buildings beside the lawn with a hotkey label.
  DEFAULT (built 2026-12-12): three buildings, each 2 by 2 cells, listed in
  `MapDef.buildings` (`src/data/maps.ts`) and named in
  `src/data/buildings.ts`. The Tavern (T) sells heroes, the Armoury (I)
  sells items and forges three into one, the Portal (P) holds the contracts.
  The Armoury opens with I, for items, because A pans the camera. `buildMap`
  refuses a building on the road, on another building or off the grid; the
  cells under a building are the only grass a hero cannot stand on. One window is open at a time; opening one deselects the hero,
  selecting a hero closes it, and hiring a hero closes the Tavern so her
  card can open. Each window has its own Reroll, which rerolls only that
  building's offers; both share one price that rises within a prep phase.
  Every building carries a DOM nameplate with its key, placed each frame by
  the battlefield above the building (owner, 2026-12-12, ask A11: "should be
  fixed above building not be on the edge of the screen"). It hides while
  the building is off screen or would sit under the top bar; the building
  bar at the bottom of the HUD reaches every building from anywhere. The models are procedural (`src/render/buildings.ts`, no image or
  model files): a timber-framed Tavern with lit windows and a sign, an
  Armoury forge yard with a glowing forge mouth and a weapon rack, and a
  Portal ring on an octagonal dais with a turning disc. Each faces the
  camera, casts shadows, and brightens with a soft ring under its footprint
  when hovered or open. Their frame cost on a real GPU is not measured yet.
- **HUD (state, 2026-12-12):** the real HUD is a port of mockup 01 of round
  4 (`src/ui/hud`, plain CSS scoped under `.hud` in `hud.css`). It has the
  top bar, the roster column, the wave dock and the building bar in general
  mode; the hero card and stash in hero mode; one window per building; the
  damage meter; the talent pick. Third playtest layout (owner, 2026-12-12,
  ask A19: "move this UI, start wave etc at the top, you can hover to see
  detailed info" and "the portal, tavern, items, blabla to display at the
  bottom"): the wave dock sits under the wave title (`WaveDock` in
  `General.tsx`: a Next chip whose hover lists every enemy of the next wave
  with its group, Start wave or Pause on Space, the speed button); the
  building bar (`BuildingBar.tsx`) is centred on the bottom edge with one
  button per building (icon, name, a status line, its key). In windows 660
  pixels tall or less and 1200 wide or less it moves left of the hero card.
  The after-wave Summary window is gone (ask A03: "it's annoying to
  constantly hide it every wave"): the damage meter (`Meter.tsx`, ask A04)
  stands at top right in general mode, folds from its header, shows this
  wave (damage and damage per second) or the whole run (damage and share),
  and after a wave adds the reward, leaks and contracts; the fold and the
  tab are kept in `riftward.meter`. An FPS readout (`src/app/fps.ts`, ask
  A01) sits bottom right, with the worst frame of each half second; F2 hides
  it, kept in `riftward.fps`. The layer is scaled with CSS `zoom` by the
  window height divided by 860, between 1 and 1.5, so it reads the same from
  1024 by 640 to 3440 by 1440. Its size is set in pixels (window size over
  zoom): a percentage size left the HUD in the top-left 80% of a 1080p window
  in the owner's playtest. Owner's playtest fixes (2026-12-12): buying a hero
  shows only a one-line placing prompt (no card, no talent cards); talent
  cards never open by themselves, a star on the roster and the card marks
  them; an empty stash is hidden; each number on the hero card explains
  itself on hover (what the attribute does, and "her main attribute" when it
  is); the Armoury forge lets the player pick which items to forge.
  Left-drag on the field draws a selection box as in Warcraft III: one hero
  inside selects her, two or more form a group (a ring on each, a strip of
  portraits above Start wave; a portrait narrows the selection to her). A
  group has no focus order of its own: focus fire is the Builder's. Each item has a painted icon
  (`src/ui/hud/items`, ask A13), framed in its rarity colour; the glyph from
  its first stat (`itemIcon` in `src/app/describe.ts`) is the fallback. Hero portraits are
  placeholders until the Meshy batch. The old stub panels are deleted; the
  menu and result screens still use the stub style.
  When the real HUD exists the opening view must be fitted to the part of the
  screen it leaves free (`aimAt` and `fit` in `src/render/camera.ts` take the
  screen edges as their limits).
- **Talent pick (2026-12-12, owner note):** the owner called the old strip of
  three plain cards "very bland" and pointed at a bold card game's screens
  (ink, halftone, slanted plates, character art) for the kind of
  uniqueness they want. Only the direction is taken: none of that game's
  palette, motifs or card frame, and no rarity symbols. The pick now darkens
  the lower half of the screen with an ink scrim; the hero's full figure
  stands in its own column on the left, her name in a skewed stripe of her
  colour above three slanted ink plates. Each plate carries a pattern for
  its kind (halftone for a passive, speed lines for an active, gold rays
  and a gold rim for the ultimate), the talent's headline number stamped
  large in ink with an offset in her colour (the first percentage, or "×5"
  for an action repeated five times), its kind, an active's cooldown and
  mana, its name and its rules. Keys 1 to 3 pick a plate while the pick is
  open (they set the game speed otherwise) and Escape closes it. Her hero
  card and stash hide while the pick is open, so nothing covers the plates
  at 1024 by 640. The plates rise in 200 ms, 40 ms apart, all in by 280 ms;
  reduced motion shows them still. Rules text says a repeated action once,
  with its count ("..., 5 times."), in place of five copies of it.
  Third playtest (owner, 2026-12-12, ask A10: "display information a bit
  easier, like more color. Active, Passive, how much mana cost, cd, etc. ...
  The numbers dont make a lot of sense in the talent cards"): the stamped
  number is gone. The ink stamp now says when the talent acts ("On hit",
  "Every 3rd hit", "On critical hit", "Cast", "Always on", "Aura"); chips
  above it give an active's mana (blue) and cooldown and a trigger's chance
  (gold); the kind is a coloured pill (Passive green, Active blue, Ultimate
  gold); the rules text colours its numbers. The parts come from
  `effectParts` in `src/app/describe.ts`, not from parsing the text.
- **Tooltips (owner, 2026-12-12, ask A15: "Improve tooltips so it looks
  cleaner ... like newlines, colors"):** one look for every tooltip
  (`Tooltip` in `src/ui/hud/kit.tsx`): the title with a value at its right
  when it describes a number, the sub line in small capitals, a rule, then
  one row per line. A sentence colours its numbers gold, the attribute names
  in their colours (Strength red, Agility green, Intelligence blue, mana
  blue) and its lead-in ("On hit:") in bold; a row is a label with its value
  at the right; a line that says what to press ("Click to ...") goes to an
  italic footer under a second rule. The hero card's stat tips are rows, one
  fact each, with her current totals.
- **Item rarity (owner, 2026-12-12, ask A13: "look in azeroth survivors for
  rarity borders"):** items take WoW's rarity colours: Common white, Uncommon
  green, Rare blue, Epic purple, Legendary orange, on the name, the drop
  floater and a 2 px frame round the icon with a glow inside (Legendary also
  glows outside). This narrows the earlier "no rarity symbols" rule: items
  carry rarity colour on purpose; heroes still carry no rarity symbol. The
  owner's earlier addon is a look reference only; no code or art comes from
  it.
- **Hero cards (reference, 2026-12-11):** the owner sent a collection screen
  from an anime game: tall 2D character cards with a rarity frame (UR, SSR,
  SR, R), level and name. Taken as the model for hero cards in the shop and
  the roster; not confirmed in words.
- **Run length:** 25 waves per Adventure. Elite spawns mid-wave on waves 5 and 15.
  Boss with a small wave on waves 10 and 20. Big final boss on wave 25.
  Wave duration is not fixed and is not a design target.
- **No mid-run save.** Save scumming must not be possible. Only account
  progression persists.
- **Hero source:** gold shop with rerolls.
- **Hero growth:** each hero is unique (owned at most once per run). Heroes earn XP
  from combat and level up. Levels raise stats and unlock talent slots.
- **Combat control:** fully automatic attacks and abilities. The player can order
  focus fire on a chosen enemy.
- **Attributes:** Strength, Agility, Intelligence. Strength suits warriors, Agility
  suits deft or fast attackers, Intelligence suits mages.
- **Items:** hero inventory, item stats that fit some heroes better than others,
  rarities, and 3-to-1 merging into the next rarity. Full depth for the jam.
- **Talents:** each hero has an ability bar. Clicking an open slot offers 3
  hero-specific cards (passive or active). Later slots are locked behind hero
  level or other requirements. Full depth for the jam.
- **Portal:** before a wave the player can open an interdimensional portal that
  adds extra enemies for extra rewards. Full depth for the jam.
- **Base HP:** leaked enemies cost HP. At zero the run is lost.
- **Adventures:** clearing Adventure N unlocks Adventure N+1. Same content,
  harder, better rewards and cosmetics. Comparable to Mythic+ levels.
- **MVP screen:** after each wave the top hero gets an MVP screen. Simple form for
  the jam: hero splash art, slanted name banner, stat chips, click to continue.
  Reference: an anime finisher cut-in with a diagonal letterbox frame.
- **Budget:** owner's cap is USD 20 to 30 in total. Approved now: Meshy Pro promo
  (USD 1, 1,000 credits) and the free ElevenLabs Creator month. fal is acceptable
  later if cheap. Owner's yes on 2026-12-12: ElevenLabs spend in principle (no
  plan picked yet; see section 5) and new Meshy models for portal enemies. Ask the owner before any further spend.
- **Private preview on Nightveil (owner's yes, 2026-12-12):** each build may go
  to https://riftward.nightveil.dev as development goes, behind a password
  form (`tools/nightveil/deploy.sh`, usage in its header). The password is
  stored only as a hash in `/etc/riftward-preview.env`; the site runs as the
  `riftward-preview` service on 127.0.0.1:8241 behind the machine's Cloudflare
  Tunnel. This is not the jam build: the OpenGame entry has no login wall.
- **Git:** commit to `main` in small steps. Do not push unless asked.

## 3. Game design defaults

Everything in this section is **DEFAULT** unless marked otherwise.

### 3.0 Title, menu and result (DEFAULT, 2026-12-12)

The game is called **Riftward** (owner, 2026-12-12); the name and the line
under it live in `src/ui/brand.ts`. Every session opens on the title screen
(`src/ui/hud/Screens.tsx`): the live map of the Adventure behind a dark scrim
on the left and bottom, the name as live type, the account's unlocked heroes
standing on the right as their 2D portraits, and one graphite panel with the
Adventure choice (shown once a second Adventure is open), Play (focused on
load, so Enter plays) and the account level. Behind the title the map takes no
input (`inert`), the building nameplates are hidden and Escape does nothing.
Play lifts the title over a run that is already built, so there is no second
wait. The in-run menu and the result screen are windows of the same plate over
the dimmed game. Starting a new Adventure from the menu while a run is going
asks for a second press within 3 s, since it abandons the run.

### 3.0.1 First-run tips (DEFAULT, 2026-12-12)

Owner: "There should be a tutorial for first time playthrough to tell them
about Tavern, Items etc. It does not need to be extensive, just simple."
`src/app/tutorial.ts` holds a short ordered list of tips: hire a hero (points
at the Tavern), place her (any lit grass cell), the Builder finishes her
(points at the Builder; it also says that a right-click on an unfinished
hero sends the Builder there), start the wave (points at Start wave), focus
fire, Command (points at the flag on the top bar), buy items (points at the
Armoury), give her the item, pick a talent, train a hero (once gold buys a
level, from wave 2) and portal contracts. One tip shows at a time, when the
game reaches its moment, as a small graphite plate with an arrow and a soft
ring around its target (`src/ui/hud/Tutorial.tsx`). A tip ends by itself
when the player does what it says, or with "Got it"; "Skip tips" ends them
all. The place in the list is saved per browser under `riftward.tutorial`,
so the tips show once. Command is an early tip (2026-12-12, after Command
began at 1): it shows right after wave 1, or sooner, ahead of its place in
the list, the moment a hero waits on the bench while the field is full.
The Builder tip ends by itself when the Builder finishes her, which can
take four seconds, so the game keeps it up at least 9 seconds unless the
player presses "Got it" or starts the wave. A save from the first list
(before the Builder tip) keeps the tips it had done; each such player sees
the Builder tip once.

### 3.1 Run loop

1. **Prep phase**, untimed. Shop, place or move heroes, equip and merge items,
   pick talents, accept portal contracts. The player presses Start Wave.
2. **Combat phase.** Heroes act on their own. Player tools: focus fire, pause,
   speed 1x / 2x / 3x.
3. **Wave end.** MVP screen, then rewards: gold, portal loot.
4. After wave 25: victory screen, account rewards, next Adventure unlocked.

### 3.2 Heroes

- Roster target for the jam: 8 heroes, at least 2 per primary attribute.
- Fields: primary attribute, class, rarity (shop odds and price), base stats,
  per-level growth, attack type (melee reach, ranged, splash), talent pool.
- Attribute effects:
  - **Strength:** attack damage for Strength heroes, plus stun and knockback power.
  - **Agility:** attack damage for Agility heroes, plus attack speed and crit chance.
  - **Intelligence:** attack damage for Intelligence heroes, plus ability power and
    mana regeneration. Mana pays for auto-cast abilities.
- Heroes cannot be attacked. Enemies only walk the path.
- XP comes from damage dealt and kills. Level cap 15 per run. The XP for a
  level grows 30% per level (it was 25%), so XP alone takes a hero to about
  level 14 by the end of a run and Train has room.
- **Train** (DEFAULT, 2026-12-12; owner: "lvl up Manually"): between waves
  the player buys one level for an owned hero with gold, on the field or on
  the bench. The price rises with her level: 10 gold for level 2, then 8
  more per level (114 for level 15, 868 from 1 to 15). A trained level is a
  level like any other: same stats, talent slots open at the same levels.
  XP keeps its own pace: the next level from XP needs the XP it would have
  needed without the trained levels, so a bought level stays a level ahead.
  The first version made later levels dearer in XP instead; XP then caught
  up, a bought level was worth little by the end of the run, and the bot did
  worse when it trained. Between waves only: the talent pick a level may open
  is made in the calm of prep. (Until 2026-12-12 every purchase was between
  waves; the shop now trades during waves too, section 3.4.)
- **Banes** (DEFAULT, 2026-12-12; owner: "Some heroes stronger on certain
  mobs"): every enemy belongs to one group (Horde, Spirits, Constructs,
  Elites, Bosses) and every hero deals extra damage to one group, her bane.
  The bonus multiplies the damage left after armor, from every source the
  hero owns (attacks, procs, abilities, burns). Rare groups get a larger
  bonus because they are a smaller share of a run: Horde 20%, Spirits and
  Constructs 30%, Elites and Bosses 40%.

  | Hero | Bane | Why |
  | --- | --- | --- |
  | Brann | Constructs | heavy blows for armored enemies |
  | Orrin | Horde | lightning jumps through packs |
  | Juno | Spirits | the longest reach catches the fastest enemies |
  | Hilde | Elites | the Rift Breaker breaks knights |
  | Kaede | Bosses | single-target cuts |
  | Lysa | Spirits | her hex binds void spirits |
  | Ilyra | Horde | the beam runs through a line of enemies |
  | Aurel | Constructs | the sunforge melts them |
  | Elowen | Elites | her marks and pinning shots single out the strongest |

  The big groups (Horde, Constructs) go to heroes that deal less damage,
  the small ones (Elites, Bosses) to the two that deal the most, so no hero
  becomes best through her bane. Balance bot, Adventure 3 with all eight
  heroes, share of the team's damage without and with banes: Hilde 20.5% and
  18.5%, Kaede 17.0% and 14.9%, Lysa 15.2% and 15.9%, Juno 12.2% and 13.2%,
  Aurel 11.7% and 12.4%, Ilyra 8.8% and 9.5%, Orrin 8.5% and 9.4%, Brann
  6.6% and 6.3%. A first draft gave the Horde to Hilde and Lysa, which
  helped the strongest heroes most. The starter five cover every group but
  Elites; Hilde, the first unlock, brings them. Elowen (2026-12-12, the
  ninth hero, unlocked by clearing Adventure 3) shares Elites with Hilde;
  with the real pool on Adventures 4 and 7 (100 seeds, `--share`) she deals
  12.7% and 12.2% of the team's damage, fourth and fifth of nine, behind
  Hilde (17.9, 19.0), Kaede (15.5, 15.3) and Lysa or Juno. Command caps
  the field at eight, so with nine heroes one is left out: the bot, which
  never sells, fills its eight seats before the legendary Aurel appears in
  the shop, and fields her in 12 to 26% of runs from Adventure 3 on with
  Elowen in the pool, against 82% without her. A player can sell a hero to
  make room. The player plans from the
  coming wave's make-up (`waveMakeup` in `src/sim/economy.ts`).
- Ability bar: 4 slots, unlocked at hero level 1, 4, 8 and 12. Each slot offers 3
  cards from that hero's pool. Slot 4 offers ultimates only.
- Inventory: 6 slots (2 by 3), like Warcraft III.
- Focus fire belongs to the Builder (DEFAULT, 2026-12-12; owner: "Builder should
  have the focus fire ability. All towers focus the unit the builder focus fire
  on"). The Builder is a plain chalk stickman with an ink outline
  (`src/render/builder.ts`); cosmetics wait for later. It starts on its own
  cell off the road (`MapDef.builder`) and walks (next bullet). It starts
  outside the opening view, so a stickman chip heads the roster: a click
  selects the Builder and turns the camera to it, and the focus-fire tip
  points at the chip. Click it for its window: Focus
  fire (F) arms the order and the next click on an enemy gives it; Clear drops
  it. A right-click on an enemy gives the same order from anywhere, whatever is
  selected. The order is for every hero: the Builder turns, points, a line runs
  from its hand to the enemy, and a mark hangs over the enemy while the order
  stands. The hero card has no Focus button, and a drag-selected group has no
  order of its own. The sim still accepts per-hero orders (`setFocus` with
  `heroUids`); nothing in the HUD sends one.
- **The Builder walks and finishes heroes** (LOCKED by the owner, 2026-12-12,
  second playtest: "Builder should be able to move ... When you decide on a
  spot, it will be 0% progress, you can right click builder to "train/finish"
  the hero (not really building since its not a tower). Placing will also
  automatically make the builder move there to "train" her. If you place two
  in a row, it prioritize the last one, and the other one you must right
  click"). The Builder is sim state (`state.builder`, `src/sim/builder.ts`):
  a position in cells, a route and at most one job. It walks 3.5 cells a
  second (`BALANCE.builder`) in eight directions around buildings, and may
  cross the road and hero cells. A hero placed from the bench (after buying
  her, or back from the bench) starts unfinished at 0%. Unfinished, she does
  not attack, cast, give auras or earn experience, and takes no share of kill
  or contract experience; she counts against Command, and she may still be
  given items and talents, benched or sold. Placing a hero sends the Builder
  to her at once, replacing its job: the last placed wins. It walks to the
  nearest free cell beside her (grass before road), stands there and fills
  her progress over 2.5 seconds at 1x; then she fights, with a small burst.
  An earlier unfinished hero waits until the player right-clicks her (with
  or without the Builder selected; `builderFinish`). With the Builder
  selected, a right-click on open ground walks it there (`builderMove`) and
  drops its job. Progress is kept when the Builder leaves; benching resets
  it. The finish action is called Finish, never Train (that buys a level) or
  Build. The Builder works in the prep phase, which stays untimed: there
  `step` moves only the Builder. It keeps working during combat. The balance
  bot and `runHeadless` let the Builder finish every hero before each wave
  (`finishHeroes`), sending it to each waiting hero in turn. Focus fire is an
  order, not a walk: a busy Builder can still give it. On the field an
  unfinished hero is drawn pale, like a chalk sketch, on a dimmed pad, with a
  ring under her that fills clockwise (it glints while the Builder works);
  the Builder walks with a stride, faces where it goes, leans in and sketches
  with one hand while it works, and her finish rises in a burst with "Ready".
- Enemy card (DEFAULT, 2026-12-12; `src/ui/hud/EnemyCard.tsx`, `enemyView` in
  `src/app/snapshot.ts`). A left click on an enemy shows its card in the
  building window's place, with a red ring under the enemy: name, kind, health,
  then armour, speed, bounty, experience and leak as the sim uses them right
  now (affixes, shred, slow, stun, enrage and this wave's bounty and experience
  growth included), each explained on hover. Below them its effects with
  seconds left (stun, slow, shred, mark, burn) and plain-sentence traits (boss,
  its bane group and the heroes who deal it extra damage, portal contract, item
  drop or drop chance, the Adventure's regeneration, tenacity and enrage). A Focus fire button gives the Builder's
  order. The card closes with Esc, its cross, a hero or building click, or when
  the enemy dies or leaks.
- Combat feedback (DEFAULT, 2026-12-12, redone the same day after the owner's
  playtest: "there is no projectiles from the hero like Kaede its just
  instantenous"; `src/render/combat.ts`, `projectiles.ts`, `effects.ts`,
  `floaters.ts`). Every hero who hits from cells away launches a projectile
  from hand or weapon height that flies 0.1 to 0.3 s, in her `visual.color`:
  Kaede a wind crescent, Brann a short sword wave (he stands 1.5 cells or more
  from the road), Hilde a ground shock that runs low across the ground to
  her target, Juno a tracer, Orrin ball lightning, Lysa a void orb on a
  high arc, Ilyra a star lance, Aurel a spinning gold sun-hammer, Elowen a
  green arrow on a low lob. The sim
  has already dealt the damage; the hit's flash, sparks, numbers, procs and
  kill wait until the projectile lands, the HP bar holds until then, and a
  body killed by a shot in flight stays drawn until it lands. If the
  target is gone the shot flies to where it was and bursts. Every hit flashes the enemy white; a splash
  that hits something shows a ring at its radius; a kill bursts into shards
  of the enemy's colour. Numbers float up only for critical hits, ability
  damage, gold from kills, level ups and cast names; an ordinary hit has no
  number, so the ones that matter stay readable. Projectile and spell
  flights run on a clock paced by the square root of game speed, so they
  stay readable at 3x.
- Casting (DEFAULT, 2026-12-12; owner: "it popped out of nowhere, it should
  look like the caster is casting it"; `combat.ts`, `spells.ts`). When an
  ability fires the hero plays her third GLB clip (the cast), timed so its
  release pose lands when the charge ends (`release` per model in
  `heroes.ts`, guessed, not yet measured frame by frame). A rune sigil opens
  under her and light gathers to her hand for 0.34 s (0.52 s for an
  ultimate), with the ability's name. Then the shape of the ability's area
  decides the release: a single target, circle or chain sends a large bolt
  that lands with a blast, a sigil and a column of light (chains arc on);
  a line sweeps a blade of light along it; a nova rings out from her; an
  all-enemies ultimate calls a storm and strikes each enemy from the sky; a
  buff flares on her and threads to the allies it reaches. Hits wait for the
  visual to reach them. Sound belongs to the audio stream.
- Spawn rift and Ward (DEFAULT, 2026-12-12; owner: "spawn is not proper, too
  much like an oval", "the end of line lacks texture"). Enemies come out of
  a rift torn upright across the road's first cell (`src/render/rift.ts`):
  a jagged crimson-rimmed tear cut from straight segments, black inside with
  a hot slit, on scorched and cracked road, with broken stone hanging round
  it and embers blowing out; crimson, black and ember only, so it is never
  confused with the violet Portal. Each enemy grows out of it over its first
  cell, lit by the tear, and the tear flares as it comes through. The road
  ends at the Ward (`src/render/ward.ts`): a carved seal set in the last
  stretch of road with faintly glowing grooves, two rune pylons at the
  kerbs with a thin veil of rising light between them, and a rune-cut
  obelisk off the road holding a floating cyan crystal. The crystal and
  runes dim and redden as lives fall and stir as enemies draw near. A leak
  flashes the screen edges red once and hits the Ward: the seal and runes
  flare red, the veil ripples, the crystal jolts and throws shards, and a
  red shock runs out from the seal.
- MVP cut-in (DEFAULT, 2026-12-12, redone the same day; `MvpCutIn` in
  `src/ui/hud/Moments.tsx`). The owner rejected the first version ("ugly",
  "not graphite", "not 2D texture"; "it should be a transparent 2D avatar of
  the character so it's more sleek and clean"). Now: when a wave is cleared, a
  straight band of the window material (graphite body, steel edges, a thin
  line of the hero's colour along the bottom) opens across the upper middle
  for 2.1 s. The MVP's transparent waist-up portrait stands in it with her
  head and shoulders above the band, beside her name, class, damage and kills
  in a dark well. No skew, no speed lines, no gradient fill. It takes no
  clicks and plays once per wave; reduced motion shows it without movement.

### 3.3 Items

- Rarities: Common, Uncommon, Rare, Epic, Legendary.
- An item gives flat or percent stats (attributes, damage, attack speed, range,
  crit, ability power, mana) and from Rare upward one passive effect.
- Merge: 3 items of the same rarity become 1 random item of the next rarity.
  The player picks the three in the Armoury forge (owner, 2026-12-12).
  **OPEN:** owner may prefer "3 identical items become the same item one rarity
  higher".
- Sources: shop, elite and boss drops, portal contracts, and chance drops
  from regular enemies (section 3.4).

### 3.4 Shop and economy

- Each prep phase the shop shows 3 hero offers and 4 item offers.
- **The shop trades during waves** (owner, 2026-12-12, third playtest: "Able
  to buy hero and buy items and lock heroes and stuff during a run"; ask
  A14). Buying heroes and items, rerolls, locks and Command work in combat
  as well as between waves. Train, moves, benching, selling and contracts
  stay between waves. The offers still roll at the start of each prep phase.
- Reroll costs gold and gets more expensive within one prep phase. Offers can be
  locked to carry over. The Tavern rerolls only heroes and the Armoury only
  items; the two share one price.
- Rarity odds improve with wave number.
- Gold comes from kills, wave clear bonus, and portal contracts. Kill
  bounties grow 4% a wave (1.96 times on wave 25; they did not grow before
  2026-12-12), and contract gold rewards are 60% of their first values, so
  kills and contracts both pay (owner: "Income on sending extra and mobs
  themselves").
- **Command** (DEFAULT, 2026-12-12; the owner's "buying extra food (it's not
  called food) to be able to deploy another hero"): the most heroes that may
  stand on the field at once. Benched heroes do not count. A run starts with
  1 (owner, 2026-12-12, second playtest: "start should be 1/1"; it was 4,
  and 3 in the first version); each purchase at the Tavern adds one, between
  waves, up to 8 (the roster). Prices (`BALANCE.command.prices`): 5, 5, 10
  and 20 gold for the 2nd to the 5th hero, then 50, 80 and 110 for the 6th
  to the 8th. The cheap first steps keep the bot's team growing on waves 2
  to 5 about as it did with 4 for free; a steady 5-gold step or a +10 start
  gold left Adventure 1 at 85 to 89% (section 3.7). Placing a hero from the
  bench over the cap is refused (in combat too); moving a hero on the field
  is not. Named Command: short, and it says what it limits.
- **Moving a hero costs gold** (LOCKED by the owner, 2026-12-12: "Move should
  also cost gold and the more you move a specific hero, the more it will
  start to cost"). Moving a hero already on the field, between waves only,
  costs 10 gold, then 15 more for each earlier move of hers (10, 25, 40 ...;
  `BALANCE.move`). A move is instant and keeps her finish progress. Benching
  her and placing her again is free, but she starts over at 0% and waits for
  the Builder, so between waves (untimed) a player who waits can always
  avoid the fee; the fee buys the Builder's time, not the cell.
- **Drops from regular enemies** (DEFAULT, 2026-12-12; owner: "Mobs and
  extra mobs can also have chance to drop stuff"): a kill drops an item into
  the stash with chance 0.4% times the enemy's threat (0.4% for a Rift
  Slime, 1.4% for a Shard Construct), 2.5 times that for an enemy a portal
  contract brought. Rarity odds rise from 70/25/5% common, uncommon, rare on
  wave 1 to 20/35/30/12/3% on wave 25. Elites and bosses keep their own
  tables. The sim reports every kill drop with the enemy's position
  (`itemDropped`), for the renderer.
- **Economy in the HUD** (DEFAULT, 2026-12-12). A flag badge on the top bar
  shows Command as heroes on the field over the cap and opens the Tavern; the
  Tavern's footer has Command (key C) beside Reroll, with its price. The hero
  card's orders are Move (M, with its gold price; greyed with the reason when
  gold is short), Bench, Train (key L, with its price) and Sell. An
  unfinished hero's portrait is pale with a progress well and her card says
  whether the Builder is finishing her, on the way, or not coming ("Waiting
  for the Builder"); her roster chip has a thin progress bar. The Builder's
  card shows its job with progress and lists the heroes waiting for it. A
  hero's bane ("+30% vs Constructs") is the line under her class on her card
  and under her name on a Tavern offer. The enemy card names its group and the
  heroes who deal it extra damage. Between waves a small plate above Start
  wave lists the next wave (count and name of each enemy, contract enemies'
  counts in the Portal's pink; a hover names the group and its bane heroes).
  A dropped item rises from the kill as its name in its rarity's colour.
  Tooltips also show on disabled buttons, so a greyed Command or Train says
  why.

### 3.5 Portal contracts

- Each prep phase offers 3 contracts, for example "5 extra Rift Hounds: +40 gold"
  or "1 extra elite: Rare item".
- The player may accept up to 2. Accepted enemies join the next wave.
- Higher Adventures offer harsher contracts with better loot: per tier, 5%
  more contract enemies and 5% more gold and XP. Item rewards keep their
  rarity on every tier (2026-12-12). The old upgrade, one rarity better
  from Adventure 3, was worth more than two tiers of difficulty and made
  Adventure 3 easier than Adventure 2 in the balance bot.
- Income (DEFAULT, 2026-12-12, balance bot on Adventure 1 with a new
  account's heroes, 300 seeds, final tuning): a sensible player earns about
  4,440 gold a run from kills (contract enemies included), 1,220 from wave
  clears and 520 from contract rewards, and signs about 32 contracts. Before
  the shift it was 2,920, 1,230 and 960, and the bot won about 1 run in 5
  without contracts. Now: 92% signing up to two a wave, 82% signing at most
  one, 42% signing none. Contracts stay clearly worth signing; a player who
  signs fewer is not doomed. The bot signs no contract while it has a
  single hero on the field: early mobs take several hits, and a lone hero
  with a contract lost 1.6 to 6.4 lives on wave 2 on average, depending on
  the contract.

### 3.6 Enemies and waves

- Regular enemies are Meshy models without a rig (15 credits each), drawn
  instanced and moved by code. Their designs need no skeleton: floaters,
  rollers, crawling masses, constructs. Heroes, elites and bosses are rigged.
  Plain coded shapes are not acceptable as final art.
- Enemy traits: fast, armored, swarm, healer, shielded, flying (ignores slows).
- Enemy groups (for banes, section 3.2): Horde (Rift Slime, Swarmling),
  Spirits (Void Wisp), Constructs (Shard Construct), Elites (Rift Knight),
  Bosses (Rift Tyrant, World Eater).
- Waves are generated from a threat budget curve. Elite and boss waves are
  hand-tuned. A headless bot plays the sim to balance the curve.
- **Tough early mobs** (DEFAULT, 2026-12-12; owner playtest of the deployed
  build: "I bought Kaede and I havent done much but I pretty much oneshot all
  mobs without intervention, its too easy"). Regular enemies get 2.8 times
  their HP on wave 1, fading in a straight line to 1 times on wave 10
  (`regularHp` in `WAVES`); elites and bosses keep the plain curve. A
  level-1 hero with no items needs three hits or more on a wave-1 mob: the
  Rift Slime has 112 HP and the hardest hitter, Aurel, deals 54 (a hit is a
  basic attack with no crit and no talent proc; a test checks every hero on
  every tier). To keep wave 1 holdable by one new hero, the threat budget's
  base fell from 9 to 2: wave 1 has 6 Rift Slimes instead of 13. On a higher
  Adventure the boost and the tier's HP multiplier do not stack, the larger
  applies, so every tier opens with the same wave-1 mobs and the affixes make
  the early difference. Stacked, Adventures 8 to 10 died on waves 2 to 7.
  Fewer early mobs also give less early XP: a lone Juno no longer reaches
  level 2 on wave 1. Swarmlings (from wave 3, 54 HP there) still die to one
  hit from Aurel and two from Brann at level 1; the rule covers wave-1 mobs.
  The owner's path (Kaede alone, no items, no Train, no contracts; 30
  seeds) now holds waves 1 and 2, leaks from wave 3 or 4 and loses on wave
  5 or 6 (4.7 waves cleared on average).
- Hits to kill (balance bot, `--hits`, 200 sensible runs on Adventure 1
  with a new account's heroes): Kaede against each regular, one basic hit
  being her damage minus armor with no crit and no talent proc. "XP only"
  and "trained" are the median levels of the bot's Kaede (without and with
  Train) with no items; "equipped" is her median damage as the bot fields
  her (levels, items, talents). Damage or level in brackets.

  | Wave | Enemy | HP | Level 1 | XP only | Trained | Equipped |
  | --- | --- | --- | --- | --- | --- | --- |
  | 1 | Rift Slime | 112 | 4 (35) | 4 (L1) | 4 (L1) | 4 (35) |
  | 5 | Rift Slime | 235 | 7 | 6 (L4) | 6 (L4) | 6 (44) |
  | 5 | Swarmling | 82 | 3 | 2 | 2 | 2 |
  | 5 | Void Wisp | 153 | 5 | 4 | 4 | 4 |
  | 10 | Rift Slime | 532 | 16 | 12 (L5) | 11 (L6) | 7 (80) |
  | 10 | Swarmling | 186 | 6 | 4 | 4 | 3 |
  | 10 | Void Wisp | 346 | 10 | 8 | 7 | 5 |
  | 10 | Shard Construct (4 armor) | 1,463 | 48 | 35 | 32 | 20 |
  | 15 | Rift Slime | 1,582 | 46 | 26 (L10) | 24 (L12) | 15 (106) |
  | 15 | Swarmling | 554 | 16 | 9 | 9 | 6 |
  | 15 | Void Wisp | 1,028 | 30 | 17 | 16 | 10 |
  | 15 | Shard Construct | 4,351 | 141 | 76 | 68 | 43 |
  | 25 | Rift Slime | 6,892 | 197 | 102 (L12) | 90 (L15) | 40 (176) |
  | 25 | Swarmling | 2,412 | 69 | 36 | 32 | 14 |
  | 25 | Void Wisp | 4,480 | 128 | 66 | 59 | 26 |
  | 25 | Shard Construct | 18,952 | 612 | 297 | 260 | 110 |

  Hits rise over the run in every column: enemy HP grows about 60 times from
  wave 1 to 25, a hero's damage about 2 times from levels alone and 5 times
  with items and talents. Before this change a wave-1 Rift Slime had 41 HP
  and every hero killed it in one or two hits.
- Leak cost: regular 1 HP, elite 5 HP, boss ends the run. Base HP 20.
- The elite (Rift Knight, 1,400 HP before the wave's HP multiplier) is tough
  enough to leak now and then on Adventure 1, mostly on wave 15. That is
  where a sensible player loses a few lives without losing the run. Regular
  enemies leak a few at a time too: on Adventure 1 the bot loses a life or
  two on wave 2 in about one run in fifteen (a lone hero that cannot yet
  afford a second), and a few on each of waves 16 to 25 in 1 to 6% of runs
  (300 seeds).

### 3.7 Adventures and account

- Adventure N multiplies enemy HP by a value from a table (DEFAULT,
  2026-12-12; `hp` in `src/data/adventure.ts`) and the wave threat budget
  (the enemy count) by 1 + 0.02 (N - 1). The bonus eases in over the first
  six waves. From Adventure 2 each tier adds one affix, drawn with the run
  seed; there are five, so Adventure 6 and up have all of them.

  | Adventure | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
  | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
  | Enemy HP | 1.05 | 1.21 | 1.30 | 1.30 | 1.28 | 1.25 | 1.32 | 1.36 | 1.42 | 1.45 |
  | Affixes | 0 | 1 | 2 | 3 | 4 | 5 | 5 | 5 | 5 | 5 |

  The big steps at Adventures 2 and 3 make up for the heroes a player
  unlocks there. Adventures 3 to 6 each add an affix and no HP; 5 and 6
  even trim it a little, because with the tough early mobs (section 3.6)
  the last affixes are the steepest steps: at one shared HP value the bot
  fell from 42% on Adventure 5 to 20% on 6. A tier never trims more than
  0.05 (a test checks it). From Adventure 7, with no affix left, HP rises.
  The first version was one linear step (1 + 0.065 (N - 1)); it could not
  fit the curve once the player's real hero pool was used. On early waves
  the tier HP multiplier and the early-mob boost do not stack (section
  3.6).

  | Affix | Effect |
  | --- | --- |
  | Swift | Enemies move 8% faster |
  | Plated | Enemies have 5 more armor |
  | Frenzied | Enemies below half HP move 12% faster |
  | Regenerating | Enemies regain 0.15% of their HP every second |
  | Unyielding | Stuns, slows and knockbacks are 12% weaker |

- Affixes are no longer flavour. On Adventure 5 (four of the five in each
  run, so each is present in four runs of five), switching one off raised
  the bot's win rate from 26% to: Swift 53%, Frenzied 43%, Plated 41%,
  Regenerating 41%, Unyielding 33% (150 seeds, HP 1.41, measured before
  the tough early mobs). Before Command, Train and banes each moved it by 0
  to 8 points.
- The outcome is steep: 0.01 more enemy HP moves the bot's win rate by
  about 1 point on Adventure 1 and 1 to 3 points in the middle of the
  curve.
- **DEFAULT difficulty targets** (lead, 2026-12-12, for the heroes a player
  really has; the owner wants Adventures 2 and 3 clearly harder than 1:
  "winning takes planning"). Measured with the balance bot's sensible
  policy. The real row is 600 seeds per cell (bot seeds 1 to 600, the
  seeds it was tuned on), the others 300 (seeds 1 to 300). "Real" is the pool of an
  account that won each lower Adventure once (`--pool real`): five heroes on
  Adventure 1, seven on 2 (Hilde at account level 2, Ilyra for clearing
  Adventure 1), eight on 3 (Aurel for clearing Adventure 2), all nine
  from 4 (Elowen for clearing Adventure 3). "Starter" is a new account's
  five, "all" is every hero (eight in the rows below, measured before
  Elowen joined). Starter on Adventure 1 and all from Adventure 3 were the
  same pools as real, so those cells repeat the real row. Read a real cell as plus or minus 4, the others
  as plus or minus 5.

  | Adventure | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
  | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
  | Target, real | 90% | 75% | 60% | | 40% | | 25% | | | 10 to 15% |
  | Bot, real | 90% | 75% | 64% | 52% | 38% | 27% | 22% | 14% | 16% | 13% |
  | Bot, starter | 90% | 58% | 22% | 19% | 12% | 8% | 6% | 5% | 5% | 5% |
  | Bot, all | 98% | 88% | 64% | 52% | 38% | 27% | 22% | 14% | 16% | 13% |
  | Bot, real with Elowen | | | | 49% | 40% | 35% | 23% | 23% | 12% | 13% |

  - Elowen joined on 2026-12-12 (real pool from Adventure 4; 300 seeds per
    cell, seeds 1 to 300). The targets on 5, 7 and 10 still hold (40, 23
    and 13%). Adventures 6 and 8 rose by 8 and 9 points, past the noise;
    neither has a target, and the curve still falls from 4 to 10.

  - Retuned on 2026-12-12 when Command began at 1 (section 3.4), by
    Command's prices only. The real row's 600-seed cells are Adventures 1,
    2, 3, 5, 7 and 10; 4, 6, 8 and 9 are 300 seeds. Before (Command 4,
    the same seeds for every cell): real 91, 76, 63, 48, 39, 28, 22, 15,
    12 and 11%; starter 91, 55, 26, 22, 16, 12, 8, 4, 2 and 5%; all 98%
    and 90% on 1 and 2.
  - Met, within the noise: every real target. Adventure 3 is 4 points easy.
    Adventures 8 and 9 (14 and 16%, 300 seeds) are within the noise of each
    other; the starter row's last four cells are too.
  - The previous pass (before the tough early mobs of section 3.6) had 93,
    76, 56, 49, 42, 29, 25, 19, 17 and 14%, with HP 1.10, 1.26, 1.39 (3 to
    6), 1.44, 1.51, 1.54 and 1.58.
  - Adventure 1 lives: the bot's winning runs keep 14.8 of 20 lives on
    average (15.7 before Command began at 1). The waves that cost lives are wave 2 (a lone hero), the
    elite waves 5 and 15 (lives lost in about one run in four on each) and
    the late waves.
  - Runs on Adventure 10 clear 16.7 waves on average (17.1 before).
  - Run length: about 54 game seconds per wave, 22 minutes a run on
    Adventure 1 and 3.
  - Policies on Adventure 1 (30 seeds, a new account's heroes): doing
    nothing loses on wave 3. **Passive** (DEFAULT, 2026-12-12, from the
    owner's playtest: buys one or two heroes and the Command the second
    needs, picks talents, never trains, never buys items or rerolls, never
    signs a contract) loses every run: its first leak is on wave 5 (wave 2
    in one run), it loses lives on most waves after that and dies on waves
    7 to 11 (8.3 cleared on average). Heroes only (heroes and Command; no
    items, talents, contracts, rerolls or Train) loses every run by wave 12
    (9.8 cleared). Re-measured with Command at 1: the same.
- **Economy systems in the bot** (2026-12-12, final tuning, 300 seeds per
  cell, bot seeds 1 to 300, real pool). Use per run of the sensible policy,
  Adventure 1 / 3 / 5: Command bought 4.0 / 6.8 / 6.6 on top of the one a
  run starts with (1.0 / 3.8 / 3.5 on top of four before, so the same
  team sizes); levels trained 12.9 / 16.3 / 14.1; regular-enemy drops
  12.4 / 9.9 / 7.8, of which a hero wore 4.8 / 7.6 / 6.4 at some point (the
  bot does not track whether the rest were merged, sold or left in the
  stash); damage dealt with a bane bonus 20% / 22% / 21%. Win rate with one
  system switched off:

  | Adventure | 1 | 3 | 5 |
  | --- | --- | --- | --- |
  | Sensible | 92% | 64% | 39% |
  | No Command bought (4 heroes) | 81% | 28% | 16% |
  | No Command bought (1 hero; Command starting at 1) | 0% | 0% | 0% |
  | No Train | 91% | 50% | 22% |
  | Dropped items left unused | 84% | 52% | 31% |
  | Bane bonuses zero (content) | 82% | 42% | 22% |
  | No matchup preference (policy) | 89% | 63% | 35% |
  | At most one contract a wave | 82% | 60% | 31% |
  | No contracts | 42% | 13% | 6% |

  Every row but the last Command row was measured with Command starting at
  4; with Command at 1 the sensible row is 90%, 64% and 38%, and the other
  rows were not measured again. A cell is plus or minus 5. Every system but the bot's matchup preference
  matters from Adventure 3. On Adventure 1, Train (1 point) is inside the
  noise: a new account's five heroes hold it without trained levels. The
  bane bonuses cost 10 to 22 points when zeroed, more than before the tough
  early mobs (4 to 13). The bot's own preference for matching heroes (1 to
  4 points) is inside the noise, because it fields every hero it owns by
  mid-run, so its only choice is which Tavern offer to hire.
- Account save, version-tagged: account level and XP, highest Adventure cleared,
  heroes unlocked for the shop pool, the loadout, prestige, lifetime stats.
  Version 2 (2026-12-12) added the loadout and prestige; a version 1 save
  keeps everything and gets its loadout points from its level at once.
  `migrate` gives a new account for a save newer than the build, so a build
  that writes version 2 must never be rolled back to one that reads only 1.
- New accounts start with a small hero pool. Clears and account levels add heroes.
- **Loadout** (DEFAULT, 2026-12-12; owner, third playtest, ask A16: "Need
  more account progression ... new system and UI for like loadout ... every
  run must not get boring of repeating same thing over and over" and "The
  account progression could be like that talent system in WoW (see AS3), so
  its kind of a loadout"). An account talent tree in three branches, chosen
  on the title screen before a run and changed freely between runs (a
  respec costs nothing: it is a loadout, not a commitment). The nodes
  favour the start of a run and the economy over flat stat percentages,
  because the complaint was the same start every run. Data:
  `src/data/loadout.ts`; rules: `src/meta/loadout.ts`.
  - Points: one per account level above 1, plus two per prestige. Account
    level 6 has 5. The whole tree costs 25, so a player always chooses.
  - Each branch has four rows. A node needs a point in the node above it
    (its edge), and row n needs 2 (n - 1) points spent in that branch. The
    last row of each branch is a choice node: one of two, as in WoW.
  - Left click adds a rank, right click takes one back (refused while a
    lower node depends on it or a row gate would break). Reset refunds all.
  - **Coffers:** War Chest (3 ranks, +10 starting gold each), Haggler (the
    first reroll of each prep phase is free), Interest (2 ranks, 4% of
    unspent gold at each wave's end, at most 10 gold per rank), Quartermaster
    (start with a random Common item), then Recruiter (Tavern heroes 10%
    cheaper) or Arms Dealer (Armoury items 10% cheaper).
  - **Command:** Drillmaster (3 ranks, heroes earn 5% more XP each), Field
    Marshal (start with Command 2), Swift Builder (2 ranks, the Builder walks
    and builds 15% faster each), Drill Yard (2 ranks, Train 10% cheaper
    each), then Vanguard (heroes deal 6% more attack damage) or Arcanum
    (heroes regain mana 20% faster).
  - **Ward:** Stone Ward (3 ranks, 2 more lives each), Pact Broker (2 ranks,
    contract rewards 10% higher each), Watchtower (heroes +0.3 range),
    Bulwark (the first enemy through each wave costs no life), then Bounty
    Board (elites and bosses give 50% more gold) or Mending (regain a life
    after every fifth wave, never above the run's starting lives). A boss
    that leaks always costs its lives, Bulwark or not.
  - Perks reach the sim as plain numbers on `SimOptions` (`RunPerks` in
    `src/sim/perks.ts`, with the arithmetic beside them); hero perks enter
    as `StatModifier` values in `deriveHeroStats`. The same seed and loadout
    give the same run.
  - The tier targets in section 3.7 assume an empty loadout. A full
    loadout makes a tier easier on purpose; the balance bot measures by how
    much, and the targets are not retuned for it.
- **Prestige** (DEFAULT, 2026-12-12, ask A16). Once the account has cleared
  Adventure 5, it may prestige: the cleared Adventures go back to none (so
  only Adventure 1 is open again) and the account gains a prestige star,
  worth two loadout points, up to five stars. Level, XP, heroes, loadout and
  lifetime stats stay. The climb starts again with more points, so a run on
  Adventure 1 after a prestige plays differently from the first one. Each
  star needs a fresh clear of Adventure 5. The button asks for a second
  press.
- **Account level curve** (2026-12-12, with the loadout): XP for the next
  level is 100 x 1.2^(level - 1) (was 1.35), so a level, and a loadout point,
  comes every run or two for the first ten levels and every three or four
  by level 20. At 1.35 level 15 needed 6,700 XP, about eight winning runs.

## 4. Architecture

Stack: Vite, TypeScript (strict), Three.js for the battlefield, React + Tailwind
+ shadcn/ui for every menu and HUD element, Vitest for tests.

```
src/
  sim/      Pure TypeScript game rules. No DOM, no Three.js, no React.
            Fixed timestep, seeded RNG, commands in, events out.
  data/     Typed content: heroes, talents, items, enemies, waves, adventures.
            Every balance number lives here.
  render/   Three.js scene. Reads sim state, interpolates, plays VFX from events.
  ui/       React HUD and screens. Reads throttled snapshots, sends commands.
  meta/     Account save and progression (localStorage, versioned).
  audio/    Web Audio: one asset map of named cues, event-to-cue mapping,
            buses, limiter, voice pool, music per scene. Reads sim events.
  app/      Bootstrap, game loop, screen routing.
tools/      Dev-time scripts: asset pipeline (Meshy), balance bot, audio
            mastering and meter (`tools/audio`).
public/     Shipped assets: models, textures, audio, fonts.
docs/       This file and notes.
```

Rules:

1. `sim/` imports nothing from `render/`, `ui/`, `app/` or any browser API.
   The same sim must run headless in Node for tests and the balance bot.
2. The UI and renderer never mutate sim state. They send commands
   (`buyHero`, `placeHero`, `equipItem`, `pickTalent`, `setFocus`, `startWave`).
3. The sim reports what happened as events (`damage`, `kill`, `levelUp`,
   `leak`, `waveEnd`). VFX, sound and the MVP screen are driven by events.
4. All randomness goes through the seeded RNG in `sim/`.
5. React never renders per frame. The HUD reads a snapshot store updated a few
   times per second, or on events.
6. No content in code: a new hero, item, enemy or talent is a data entry plus
   assets, not a new code path, unless it needs a new effect type.
7. No network at runtime. Fonts and all assets are bundled.

## 5. Asset pipeline

Script: `tools/meshy/pipeline.mjs`. Briefs (shared style prompt plus one prompt
per unit): `tools/meshy/briefs.json`. Needs `MESHY_API_KEY` in the environment.
Finished steps are recorded in `tools/meshy/state/` so credits are never spent
twice. Raw downloads go to `assets-src/` (git-ignored).

- **Concept:** Meshy text-to-image (`nano-banana-2`, `pose_mode: a-pose`).
  Rig-friendly designs: A-pose, hair above the shoulder blades, no capes or
  floor-length skirts, empty hands.
- **Model:** Meshy image-to-3D with `ai_model: meshy-t2.5` and
  `texture_model: meshy-n1`. This is the pair Meshy recommends for a game
  character that will be rigged: a clean triangle mesh at a set face count and
  clean stylized colour.
- **Rig and clips:** Meshy auto-rig (biped, returns walking and running clips),
  then library animation clips joined into one GLB.
- **Compression:** `pipeline.mjs pack <id>` writes `public/models/<id>.glb`
  with a 1024 px WebP texture (about 1.1 MB per hero). Meshopt geometry
  compression is a later option. Models load after the first frame, never
  before it.
- **Loader:** `src/render/heroes.ts` maps hero ids to models. A hero without a
  model, or whose file is still loading, is a capsule.
- **Look:** two-tone toon shading plus an ink outline, applied in
  `src/render/heroes.ts`, so all models read as one style.
- **Viewer:** with the dev server running, `/tools/meshy/view.html?id=<id>`
  shows a raw result (`cam=front|face|game`, `clip=<name>`, `shots=4`).
  `ids=a,b,...` lines several models up side by side, and `clipAt=<0 idle,
  1 attack, 2 cast>&tf=<fraction>` freezes them all on one frame of a clip;
  a frozen view stops drawing after three frames, so screenshots work on
  the preview machine's software renderer.
- **World art:** the terrain is procedural (`src/render/world.ts`, textures
  baked at startup by `src/render/procedural.ts`). It ships no image files.
  The spawn rift, the Ward and every projectile and spell are procedural too
  (shaders, canvas textures baked at startup, the buildings' kit); they
  cost no Meshy credits.
- **2D art (2026-12-12, first pass; replaced the same day by the v2 art
  below):** each hero had a waist-up portrait made from her
  concept sheet with Meshy Image to Image (`pipeline.mjs portrait <id>`,
  `nano-banana-2`, 6 credits, transparent background). `tools/portraits.py`
  cuts two transparent WebP files from it into `src/ui/hud/art/`: the whole
  figure (the MVP cut-in, the title screen) and a head-and-shoulders crop
  (medals: roster, hero card, shop). The prompt must insist on a waist-up
  framing: two of eight first came back full-body and were redrawn.
- **2D art v3 (2026-12-12, third playtest; asks A24, A25, A13):** the owner
  kept Juno, Kaede and Lysa and crossed out the other five portraits. The
  split was pose, expression and value, not line style: the kept three turn
  and twist, bring a hand up by the face, wear a specific asymmetric look and
  have a dark mass beside the face. Brann, Orrin, Ilyra, Aurel and Hilde were
  redrawn to those rules at an eye-level camera, with no floating effects.
  Ilyra and Aurel stay the palest (white and gold costumes). The title key
  art (`src/ui/hud/art/key.webp`, 2560 by 1440, and `key-small.webp`) is
  Kaede mid draw-cut in graphite and teal with amber accents and a calm left
  40% for the menu; nothing of the owner's card-game reference was fed to the
  generator, and its palette, star motif and frame are not used. Every item
  has a 128 px painted icon without a frame (`src/ui/hud/items`); the HUD
  draws the rarity frame. Prompts, picks and costs: `docs/notes/portraits-v3.md`.
  To re-cut a portrait elsewhere, copy `tools/meshy/concepts/<id>-v2/portrait-v3.webp`
  in first, or `tools/portraits.py` will cut the v2 picture.
- **Audio (2026-12-12, CC0 first, then ElevenLabs):** every shipped file is
  either CC0 (Kenney, rubberduck, Juhani Junkala and others on OpenGameArt) or
  generated with ElevenLabs on the owner's paid Starter plan, whose terms allow
  commercial use; `docs/AUDIO_CREDITS.md` lists each file's source, pack,
  licence and date. `tools/audio/sources.json` names the source files and how
  each shipped file is mixed from them; `python3 -I tools/audio/master.py --src
  <download dir>` trims, levels and encodes them into `public/audio/` and
  rewrites the credits and `docs/AUDIO_LEVELS.md`. One-shots are levelled on
  their loudest 100 ms, music to about -16.5 LUFS, everything at or under -1.5
  dBTP. Format: MP3 (mono 80 kbps for effects, 64 kbps for voices, stereo 96
  kbps for music), because Safari's `decodeAudioData` is unreliable with Ogg
  and Opus; the engine trims MP3 lead-in and sets loop points itself. 170
  files, 6.2 MB. The game names sounds only through the cue map in
  `src/audio/assets.ts`, so a file can be swapped without code changes.
  ElevenLabs (hero barks, announcer, per-spell sounds, a score with stems):
  the owner bought Starter (USD 1, 30k credits) on 2026-12-12. The ElevenLabs
  plugin is installed for Claude Code (user scope) and signed in to the hosted
  MCP server with the owner's account (OAuth, no key on disk). Its creative
  tools cover speech, music, images and video; sound effects need the API,
  whose key the owner gave on 2026-12-12 (stored outside the repo, never in
  the build). On 2026-12-12 the owner heard the free CC0 pass on the
  Nightveil preview and liked it ("finally moving to right direction"), and
  asked for less caution with ElevenLabs credits.
  As read on elevenlabs.io on 2026-12-12: no free trial of a paid plan; the
  free tier (10k credits) is non-commercial with attribution, so it cannot
  ship; Starter is USD 1 the first month (offer ends 2026-12-15), then 6, with
  30k credits; Creator is USD 11 the first month, then 22, with 121k credits.
  A sound effect costs 200 credits, music about 900 a minute. It needs the
  owner's account; the key comes in through the secret card, never chat.
  The account shows 40,000 credits a month on Starter.
  **ElevenLabs pass (2026-12-12, 10,216 credits of a 30,000 job cap; 24,376
  left on the account, which also paid 5,408 for images outside this job):** `tools/audio/elevenlabs.mjs` buys from the briefs
  in `tools/audio/elevenlabs-briefs.json` and records every prompt, setting,
  request id and cost in `tools/audio/elevenlabs-log.json`; a request already
  there is never bought again. The key lives in
  `/root/.config/riftward/elevenlabs.env`, outside the repo and the build. Raw
  takes are in `/root/.local/share/riftward/audio-src/elevenlabs` (outside the
  repo). What shipped:
  - Spells: a cast sound per hero and an impact per active talent (34), plus
    a swell under every ultimate's impact. The impact plays when the effect
    lands on screen: `CombatView` reports each landing (`onLand`: a strike, a
    cast or a kill) and `cuesForLanding` in `src/audio/mapping.ts` turns it
    into cues, so hits, impacts and deaths follow the picture and the sim is
    unchanged. The cast sound still plays on the sim's `abilityCast` event.
  - Remade the cues measured too bright: the eight casts, gold pile, loot and
    sell. The Builder's focus order has its own target-lock sound.
  - Hits: Juno and Kaede have hits of their own. The other heroes' generated
    hits peaked 150 to 200 ms after their start, too late for a blow, so they
    keep the CC0 hits by attack look. The per-kill gold tick also stays CC0:
    the generated ones were almost all above 8 kHz.
  - Music: an original instrumental score for title, prep, combat and boss
    (music_v2_5, no vocals). `master.py` folds each track into a seamless
    loop: it searches a range of cut points by harmony (chroma) and rhythm
    (onsets), crossfades the seam with equal power, limits three copies so
    the limiter sees the wrap, and keeps a 0.1 s pad on each side so the
    seam sits clear of the MP3 edge. Loops: title 59.6 s, prep 68.6 s,
    combat 111.4 s, boss 75.6 s. `MUSIC` in `assets.ts` carries `loopStart`,
    `loopSeconds` and `pad`.
  - Voices: eight designed voices (adult women, written from each hero's
    character; no clone, no real person or known character), nine lines each:
    hired (2), placed (2), level up (2), casting (3). The voice director
    (`src/audio/voice.ts`) speaks one line at a time, the player's own action
    first, with a cooldown per hero and kind of line; a level-up line plays
    half the time and a cast line 30% of the time, an ultimate's line 90%;
    lines are dropped, never queued. Voices have their own bus at 0.7 against
    the effects' 0.9 and duck the music by 3 dB. Every line was transcribed
    back (Scribe) and matched its script; Juno's name came back as "Do no
    veil", which may be the transcriber.
  - The v3 sound model puts most of its energy under 150 Hz, even when asked
    for a crisp sound, so on laptop speakers a generated impact levelled
    like a CC0 one played about 4 dB quieter. Generated effects are
    high-passed at 90 Hz with a 14 dB low shelf at 220 Hz: their loudest
    100 ms now loses about 3 dB above 200 Hz (CC0 effects: 1.5 to 2 dB),
    which leaves some weight for headphones. Nine impacts rose to their peak
    over 100 to 240 ms; their run-up is trimmed (40 to 100 ms, `atrim` in
    the row), and each now comes within about 5 dB of its peak in its first
    60 ms. Event Horizon keeps its 100 ms swell. `tools/audio/screen.py`
    ranks takes by measurement (late peak, clipping, harshness, cut tail)
    and `tools/audio/voices.py` measures voices (pitch, range, brightness).
  - Credits (the account's usage by product): sound effects 3,236 (230
    takes), music 5,064 (4 tracks, about 12.5 a second), voice design 1,269
    (9 calls), lines 581, transcription 66.
    Voice slots: 8 of 10 used.
  Nobody has listened to the ElevenLabs pass yet: every pick and level was
  set by measurement, and the owner's ears decide. If the owner prefers the
  CC0 score, `python3 -I tools/audio/restore-cc0-music.py` puts it
  back (tracks, loop lengths, source rows, credits) and leaves every other
  sound as it is; it was run in a scratch worktree on 2026-12-12 and the
  gates passed.
- **Credit plan (1,000 Meshy credits):** concept 6, model 15, rig 5, clips 3
  each, so about 38 per hero with four clips. 8 heroes ~305, 3 bosses + 2
  elites ~190, portraits and UI art ~150, retries ~355.
- **First hero test (2026-12-11, 35 credits, about 4 minutes):** Kaede went
  through all four steps. Body, outfit, rig and clips are good. The face is
  weak in close-up (eyes are dark blobs) and the dark palette reads poorly at
  game size. Owner's answers (2026-12-11): the model is good enough in game;
  the other heroes get brighter and bolder concept designs; close-ups
  (portraits, shop cards, MVP splash) use the 2D concept art unless a
  retexture makes the 3D face good enough. Not yet seen: the attack clip in
  combat (the sword stays sheathed while the empty hand swings; a blade on the
  hand bone or another clip would fix it).
- **Hero batch (2026-12-12, owner's go, 299 credits, about 15 minutes):**
  the seven other heroes went through concept, model, rig and three clips
  each (idle, an attack, a cast or special), plus eight portraits. All eight
  heroes are adult women, bright and bold, each in her `visual.color`. Ilyra's
  first concept carried a long lance across her body, which would skin badly,
  so she was redrawn without a weapon (light wings folded on her back).
  Balance after the batch: 756 credits. Not yet seen up close: whether each
  attack clip suits its hero (the clip is chosen per hero in
  `src/render/heroes.ts`).
- **Enemy batch (2026-12-12, 169 credits):** the four regular enemies and
  the World Eater are Meshy models without a rig, drawn as one instanced mesh
  per kind (`src/render/enemies.ts`) and moved by code; their meshes are
  simplified to about 3,000 to 9,000 triangles when packed (`"simplify"` in
  the brief), because many are on screen at once. The Rift Knight and the
  Rift Tyrant are rigged and walk with the rig's own walk clip, one animated
  copy each. Every enemy faces along the road. Balance after the batch: 587
  credits.
- **Portal enemies (2026-12-12, owner's choice of new models over a free
  tint, 110 credits, about 10 minutes):** an enemy a portal contract brings
  is drawn with a pact variant of its kind (`<id>-pact` in the briefs and in
  `public/models`): Rift Slime, Swarmling, Void Wisp, Shard Construct and Rift
  Knight. Theme: "came through the Portal". Each brief keeps its base's
  shape sentences word for word, so the variant keeps its size class and,
  except for the wisp, its silhouette. Only the colours change: ivory and
  polished gold, which no regular mob uses. Each also carries one large
  hot-magenta pact seal, a thick ring round a four-pointed star, where the
  high camera sees it: on the top of the swarmling's shell, on the front of
  the slime, and on the chests of the construct and the knight. The wisp's
  first seal came out as a ring standing above its orb, like a halo; on the
  owner's yes it was redrawn (21 credits, balance 456) with the seal painted
  on the front of the orb, so it now keeps the base wisp's silhouette and
  `size` (1.1).
  The magenta is the Portal's swirl and the HUD's contract pink (`#e889c8`).
  It is only an accent, because the base Swarmling is pink and the Slime and
  Knight are violet. The four regulars are unrigged and simplified like their
  bases. The knight is rigged and walks with the rig's walk clip. Every
  concept was usable on the first try, so there were no retries.
  `bodyKind` in `src/render/enemies.ts` picks the variant from the enemy's
  `contractId`; each variant is its own instanced mesh or rig. The sim is
  unchanged. Balance after: 477 credits.
- **Retexture test (2026-12-11, 10 credits):** `pipeline.mjs retex kaede`
  repaints the model with `meshy-7`, using the concept sheet as the style and
  keeping the UVs; `pack kaede --texture retex` puts it in the game. The owner
  saw it in game and said it looks worse and low quality, so Kaede is back on
  her first texture. Do not repaint other heroes this way.
- **Quality split (owner, 2026-12-11):** heroes get the largest share of the
  credits and the highest quality settings; mobs and props get the cheap
  treatment. The current Kaede is a placeholder. Raising hero quality is a
  later tuning job, not to be started without the owner.
- **Hero models v2 (2026-12-12, owner: "I would like higher quality heroes,
  since they're the main attraction of the game", with full control handed to
  the lead):** every hero is remodelled from a turnaround sheet instead of a
  single Meshy concept. The sheet (front, left side and back on plain grey,
  relaxed A-pose, empty hands) is drawn with GPT Image 2.6 through the
  ElevenLabs creative tools, four variations per hero, and the lead picks the
  one whose views agree best. The prompts, the picked sheet and the three cut
  views are kept in `tools/meshy/concepts/<id>-v2/`. A `views` brief sends the
  views to Meshy Multi-Image to 3D (`meshy-7.5`, `geometry_resolution: 4k`,
  `texture_model: meshy-n1`, `image_enhancement: false`, remeshed to 40,000
  triangles), then rigs and adds the hero's three clips as before; `pack`
  writes a 2048 px texture (2.4 to 4.3 MB a hero, 22.5 MB for all eight).
  49 Meshy credits a hero. Kaede was the pilot and was clearly better than v1
  in the viewer and in game, so the other seven followed. Every model is
  checked in the viewer's line-up (bind pose, idle, attack and cast frames)
  before it ships. Aurel's first model came back with her left hand modelled
  raised in front of her chest (a reconstruction error, not the rig); she was
  remodelled from another variation of her sheet (`prompt.md` in her folder
  says which). Spent on the rollout: Meshy 392 credits for the seven
  (7 x 49, plus Aurel's second model and rig), leaving 15, so any further
  model needs a top-up the owner pays for; ElevenLabs about 3,850 credits for
  the sheets and about 10,400 for the portraits (248 or 497 credits an image;
  why it varies is unknown). The v1 briefs and state stay as history; their
  files in `public/models` are deleted. The 2D art is redrawn from each picked
  sheet with GPT Image 2.6 (3:4, 2K, high, transparent, the sheet as the
  reference image), framed to mid-thigh, so `tools/portraits.py` places each
  head crop by hand (`HEAD_BOXES`: hats, a crown, a hammer and raised hands
  pull the automatic crop off the face).
- **Elowen, the ninth hero (2026-12-12, owner upload):** an elf ranger
  model by atori, published under CC0 on Meshy's community page and
  uploaded to us by the owner, then rigged by Meshy's auto-rigger with three
  of its clips (Idle, Archery_Shot_3, Archery_Shot; 14 Meshy credits).
  CC0 needs no credit; we name the creator anyway. Two fixes before she
  shipped: bare skin the texture left uncovered was repainted
  (`--texture covered`), and the rig's skin weights were redone by
  `tools/meshy/reweight.py` (config `tools/meshy/reweight/elowen.json`).
  The auto-rig had weighted her cape and skirt panels to the arms, so they
  sailed out with every draw; the tool moves cloth weight off the arm
  chains (by distance from the arm bones, blended into the spine by
  height), keeps the rig's own weights on the bow and string so the bow
  stays curved, holds bare skin (found by its texture colour, then opened
  to drop cream-lining flecks) and smooths the seam over welded vertices.
  Checked in the real renderer at game size in the idle, attack and cast
  frames; small bow shards remain in the draw and were accepted. Her cast
  plays Archery_Shot from the held draw (release at 3.95 s, measured from
  the hands' path). Her 2D portrait was drawn with GPT Image 2.6 from our
  own render of the model, by the owner's exception
  (`tools/meshy/concepts/README.md`; prompt in
  `tools/meshy/concepts/elowen/prompt.md`, about 2,000 ElevenLabs credits for
  four variations); the portrait closes her neckline, the model does not.
  Her voice, nine lines, a cast sound, five impacts and two arrow hits are
  ElevenLabs takes (about 360 credits, plus about 50 for transcripts that
  checked the words), screened by measurement and not yet heard by a person. The model is 40,226 triangles and 4.4 MB.
- **Kaede v3, the default (2026-12-12, owner upload; approved the same
  evening: "Kaede v3 is good, I like her", A02):** the owner made a new
  Kaede on the Meshy website (hakama, sash, shoulder guard) as three models:
  her body, rigged by Meshy with one clip (Weapon_Combo_2), the drawn katana
  and its scabbard, kept apart so she can draw, cut and sheathe. The game
  played her behind `?kaede=v3` on trial; since the owner approved her she
  is the default, and `?kaede=v2` brings back the old model for comparison. `tools/meshy/kaede_v3.py` builds
  her and `pipeline.mjs pack kaede-v3` ships her (1.5 MB, 10,000 body
  triangles, about 4,300 for the props; v2 is 40,000 and 2.4 MB):
  - the rig is baked from centimetres under a 0.01 scale into metres;
  - v2's Idle, Right_Hand_Sword_Slash and Charged_Slash are retargeted onto
    it (both rigs are Meshy's, rest poses within about 14 degrees; each
    bone's change from rest is copied in world space, then the hips are
    moved each frame so the lower ankle stays on the ground);
  - Weapon_Combo_2 is held in place (it walked a metre) and is her cast:
    its last two-handed cut lands at 3.05 s;
  - Ready (the idle with the blade low, tip forward and down), Draw (an iai
    draw-cut from the left hip) and Sheathe (blade brought to the mouth and
    slid home) are authored with two-bone IK; the left hand holds the
    scabbard mouth while she draws and sheathes;
  - the scabbard goes through her sash on the left hip, hilt forward and up.
    The generated blade is wider than the generated scabbard, so the blade
    is split into steel and hilt and the steel is hidden while sheathed.
  In play: her first attack of a wave is the draw-cut; the blade changes
  hands at 0.25 s into Draw. She waits in Ready, and 2.5 s after her last
  attack or cast she sheathes. A cast while sheathed is the draw-cut,
  timed like any cast. Checked as posed frames and in the game at close
  zoom (draw, slashes, sheathe after the wave); the combo cast was seen
  only as posed frames. Her fingers have no bones, so her open hand holds
  the hilt. Her 2D portrait, voice and sounds are still v2's.

## 6. Schedule

Rewritten on 2026-12-12 after a seeded run and a balance bot pass, when the
owner closed the HUD mockups. The sim loop, account save and tiers exist;
what a player sees does not.

State on 2026-12-12: the economy systems (Command, Train, drops from
regular enemies, banes) are in the sim, the bot and the HUD (section 3.2:
"Economy in the HUD").
Early mobs take several hits (section 3.6, after the owner's "I pretty
much oneshot all mobs"), and a passive player loses Adventure 1. The tier
curve is tuned for the heroes a player has on each tier (section 3.7): the
bot wins Adventure 1 in 90% of runs with 14.8 of 20 lives left, Adventure 2
in 75%, 3 in 64%, 5 in 38%, 7 in 22% and 10 in 13% (retuned when Command
began at 1). The Builder walks and finishes heroes, who may stand on any
grass cell, and moving a placed hero costs gold (section 3.2). Per-hero
balance is not tuned. Only Kaede has a model; seven heroes are capsules and
enemies are spheres.

Done on 2026-12-12: the tier curve; the three buildings with models, windows
and nameplates; the real HUD (mockup 01); combat effects and floating
numbers; the MVP cut-in; a first audio pass from free sounds (measured,
then heard and liked by the owner). Still missing: first-run hints, settings (a volume
slider), and fitting the opening view to the screen the HUD leaves
free (the camera still frames as if the HUD were absent).

| Date | Goal |
| --- | --- |
| Dec 12 | Buildings (Tavern, Armoury, Portal) on the reserved ground, each opening its own window; the shop split by building. Real HUD ported from mockup 01. Balance pass on the tier curve (headless, in parallel) |
| Dec 13 | Combat you can read: an attack effect per attack type, hit flash, death burst, damage numbers, gold pops, leak flash. MVP cut-in after each wave |
| Dec 14 | Meshy batch for the seven other heroes and the enemies (owner's go needed), building models, title screen |
| Dec 15 | Audio (free pass done Dec 12; ElevenLabs only with the owner's yes), first-run hints, settings. First private preview deploy (owner's go and sign-in needed) |
| Dec 16 | Performance at all five window sizes, polish, final balance |
| Dec 17 | Submit. Game page media (banner, gallery, video). Fix review notes |
| Dec 18 | Buffer. Deadline 23:59 PT |

## 7. Open questions

- Item merge rule (section 3.3).
- The difficulty curve now follows the heroes a player really has (section
  3.7, set by the lead). Whether the owner wants other numbers is open.
- Tough early mobs (section 3.6): whether waves 1 to 4 now feel right in
  play. The bot cannot judge feel; the knobs are `regularHp` (2.8, fading
  by wave 10) and the threat budget's base (2) in `WAVES`.
- Moving a hero costs gold, but between waves (untimed) benching her and
  placing her again is free and only costs the Builder's time (about 2.5 s
  plus its walk). So the fee only buys time between waves. A fee on placing
  from the bench, or a short prep timer, would close that; the owner has not
  asked for either.
- Command's maximum equals the roster (8), so by mid-run the bench is empty
  and choosing heroes by bane per wave never comes up. A maximum below the
  roster would make the bench a choice, but a benched hero earns no XP.
- Whether to enter the sponsor tracks. Meshy's track needs a post on X about the
  game. Each sponsor track needs the email of the owner's account there.
