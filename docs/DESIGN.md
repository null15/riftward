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
- **Map and placement (owner, 2026-12-11):** fixed enemy road. There are no
  hero spots: a hero can be built on any free cell of buildable ground, the
  way Warcraft III maps allow building on one terrain texture only. Buildable
  ground is the lawn (bright grass, `MapDef.buildAreas`); the road is stone;
  the rest of the island is worn, dark ground. A hero stands on a square pad
  in its own colour, as in the owner's reference. Free cells are marked with
  light only, and only while a hero is being placed: every free lawn cell,
  and the cell under the pointer (green if a hero fits, red if not). Rejected
  earlier the same day: a carpet of stone build tiles along the road, and
  fixed hero spots.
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
  - Grass is bright and even, without a grid. Lawn is brighter than the
    ground no hero can stand on.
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
  WASD, arrow keys or middle-mouse drag, never beyond what the furthest zoom
  shows. No screen-edge scrolling and no minimap yet.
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
  refuses a building on the road, the lawn, another building or off the
  grid. One window is open at a time; opening one deselects the hero,
  selecting a hero closes it, and hiring a hero closes the Tavern so her
  card can open. Each window has its own Reroll, which rerolls only that
  building's offers; both share one price that rises within a prep phase.
  Every building carries a DOM nameplate with its key, placed each frame by
  the battlefield; a building off screen keeps its nameplate on the nearest
  screen edge with an arrow, so all three can be found from the opening
  view. The models are procedural (`src/render/buildings.ts`, no image or
  model files): a timber-framed Tavern with lit windows and a sign, an
  Armoury forge yard with a glowing forge mouth and a weapon rack, and a
  Portal ring on an octagonal dais with a turning disc. Each faces the
  camera, casts shadows, and brightens with a soft ring under its footprint
  when hovered or open. Their frame cost on a real GPU is not measured yet.
- **HUD (state, 2026-12-12):** the real HUD is a port of mockup 01 of round
  4 (`src/ui/hud`, plain CSS scoped under `.hud` in `hud.css`). It has the
  top bar, the roster column and Start wave with speed in general mode; the
  hero card and stash in hero mode; one window per building; the talent pick
  strip and the wave summary. The layer is scaled with CSS `zoom` by the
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
  group has no focus order of its own: focus fire is the Builder's. Item icons come from the first stat an item
  changes (`itemIcon` in `src/app/describe.ts`). Hero portraits are
  placeholders until the Meshy batch. The old stub panels are deleted; the
  menu and result screens still use the stub style.
  When the real HUD exists the opening view must be fitted to the part of the
  screen it leaves free (`aimAt` and `fit` in `src/render/camera.ts` take the
  screen edges as their limits).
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
  later if cheap. Ask the owner before any further spend.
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
at the Tavern), place her, start the wave (points at Start wave), focus fire,
buy items (points at the Armoury), give her the item, pick a talent, portal
contracts. One tip shows at a time, when the game reaches its moment, as a
small graphite plate with an arrow and a soft ring around its target
(`src/ui/hud/Tutorial.tsx`). A tip ends by itself when the player does what it
says, or with "Got it"; "Skip tips" ends them all. The place in the list is
saved per browser under `riftward.tutorial`, so the tips show once.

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
- XP comes from damage dealt and kills. Level cap 15 per run.
- Ability bar: 4 slots, unlocked at hero level 1, 4, 8 and 12. Each slot offers 3
  cards from that hero's pool. Slot 4 offers ultimates only.
- Inventory: 6 slots (2 by 3), like Warcraft III.
- Focus fire belongs to the Builder (DEFAULT, 2026-12-12; owner: "Builder should
  have the focus fire ability. All towers focus the unit the builder focus fire
  on"). The Builder is a plain chalk stickman with an ink outline on its own
  cell off the road (`MapDef.builder`, `src/render/builder.ts`); it does not
  move or build, and cosmetics wait for later. It stands outside the opening
  view (every cell in that view is road or lawn), so a stickman chip heads the
  roster: a click selects the Builder and turns the camera to it, and the
  focus-fire tip points at the chip. Click it for its window: Focus
  fire (F) arms the order and the next click on an enemy gives it; Clear drops
  it. A right-click on an enemy gives the same order from anywhere, whatever is
  selected. The order is for every hero: the Builder turns, points, a line runs
  from its hand to the enemy, and a mark hangs over the enemy while the order
  stands. The hero card has no Focus button, and a drag-selected group has no
  order of its own. The sim still accepts per-hero orders (`setFocus` with
  `heroUids`); nothing in the HUD sends one.
- Enemy card (DEFAULT, 2026-12-12; `src/ui/hud/EnemyCard.tsx`, `enemyView` in
  `src/app/snapshot.ts`). A left click on an enemy shows its card in the
  building window's place, with a red ring under the enemy: name, kind, health,
  then armour, speed, bounty, experience and leak as the sim uses them right
  now (affixes, shred, slow, stun and enrage included), each explained on hover.
  Below them its effects with seconds left (stun, slow, shred, mark, burn) and
  plain-sentence traits (boss, portal contract, item drop, the Adventure's
  regeneration, tenacity and enrage). A Focus fire button gives the Builder's
  order. The card closes with Esc, its cross, a hero or building click, or when
  the enemy dies or leaks.
- Combat feedback (DEFAULT, 2026-12-12; `src/render/effects.ts` and
  `floaters.ts`). Each hero's basic attack has a look, set by `visual.fx` in
  `src/data/heroes.ts`: slash (Kaede, Brann), smash with a shock ring
  (Hilde), shot (Juno), orb, a bolt that flies to the target (Lysa, Aurel),
  beam (Ilyra) and lightning that also arcs between chain hits (Orrin). A
  bolt carries the hit's feedback to the moment it lands. Every hit flashes
  the enemy white; a splash that hits something shows a ring at its radius;
  a kill bursts into shards of the enemy's colour. Numbers float up only for
  critical hits, ability damage, gold from kills, level ups and cast names;
  an ordinary hit has no number, so the ones that matter stay readable. A
  leak flashes the screen edges red once and makes the core swell and burn
  red.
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
- Sources: shop, elite and boss drops, portal contracts.

### 3.4 Shop and economy

- Each prep phase the shop shows 3 hero offers and 4 item offers.
- Reroll costs gold and gets more expensive within one prep phase. Offers can be
  locked to carry over. The Tavern rerolls only heroes and the Armoury only
  items; the two share one price.
- Rarity odds improve with wave number.
- Gold comes from kills, wave clear bonus, and portal contracts.
- Build tiles are limited, so the number of heroes on the field is limited.

### 3.5 Portal contracts

- Each prep phase offers 3 contracts, for example "5 extra Rift Hounds: +40 gold"
  or "1 extra elite: Rare item".
- The player may accept up to 2. Accepted enemies join the next wave.
- Higher Adventures offer harsher contracts with better loot: per tier, 5%
  more contract enemies and 5% more gold and XP. Item rewards keep their
  rarity on every tier (2026-12-12). The old upgrade, one rarity better
  from Adventure 3, was worth more than two tiers of difficulty and made
  Adventure 3 easier than Adventure 2 in the balance bot.
- Contracts are most of a sensible player's income: the bot signs about 35
  per run, and on Adventure 1 it wins 9 runs in 10 with them and about 1 in
  5 without them.

### 3.6 Enemies and waves

- Regular enemies are Meshy models without a rig (15 credits each), drawn
  instanced and moved by code. Their designs need no skeleton: floaters,
  rollers, crawling masses, constructs. Heroes, elites and bosses are rigged.
  Plain coded shapes are not acceptable as final art.
- Enemy traits: fast, armored, swarm, healer, shielded, flying (ignores slows).
- Waves are generated from a threat budget curve. Elite and boss waves are
  hand-tuned. A headless bot plays the sim to balance the curve.
- Leak cost: regular 1 HP, elite 5 HP, boss ends the run. Base HP 20.
- The elite (Rift Knight, 1,400 HP before the wave's HP multiplier) is tough
  enough to leak now and then on Adventure 1, mostly on wave 15. That is
  where a sensible player loses a few lives without losing the run. Regular
  enemies do not leak a few at a time: a team either holds a wave or the
  run collapses within about two waves.

### 3.7 Adventures and account

- Adventure N multiplies enemy HP by 1 + 0.065 (N - 1) and the wave threat
  budget (the enemy count) by 1 + 0.02 (N - 1). The bonus eases in over the
  first six waves. From Adventure 2 each tier adds one affix, drawn with the
  run seed; there are five, so Adventure 6 and up have all of them. At
  these values the affixes are mostly flavour: alone, each moves the bot's
  win rate by 0 to 8 points (on a 53% base, within its noise), so HP does
  most of the work from tier to tier. The first values cost 13 to 30
  points each (Regenerating more than 40% more HP), except Plated, whose 4
  armor did nothing.

  | Affix | Effect |
  | --- | --- |
  | Swift | Enemies move 8% faster |
  | Plated | Enemies have 5 more armor |
  | Frenzied | Enemies below half HP move 12% faster |
  | Regenerating | Enemies regain 0.15% of their HP every second |
  | Unyielding | Stuns, slows and knockbacks are 12% weaker |

- The steps are small because the outcome is steep. On Adventure 1, 30% more
  enemy HP takes the bot from about 95% wins to about 45%, and twice the HP
  to almost none.
- **DEFAULT difficulty targets** (agent, 2026-12-12; the owner has set no
  numbers). Measured with the balance bot's sensible policy, 300 seeds per
  cell (bot seeds 1 to 300). "Starter" is a new account's five heroes, "all"
  is all eight. Two runs of 150 seeds differed by up to 16 points in one
  cell, so read a single cell as plus or minus 5.

  | Adventure | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
  | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
  | Target, starter | 90 to 100% | 80% | 65% | | 45% | | 30% | | | |
  | Target, all | | | | | | | | | | 10 to 20% |
  | Bot, starter | 94% | 85% | 70% | 52% | 32% | 16% | 11% | 8% | 3% | 4% |
  | Bot, all | 100% | 98% | 97% | 85% | 71% | 47% | 39% | 31% | 20% | 14% |

  - Met: starter Adventures 1 to 3 (Adventure 2 is 5 points easy), all
    heroes on Adventure 10, whose losing runs reach wave 21 (median; target
    12 or more), and a fall from tier to tier in both rows.
  - Missed: starter Adventure 5 (32% against 45%) and 7 (11% against 30%).
    The targets conflict with one linear HP step per tier. Without affixes,
    the bot reaches 45% near 1.3 times Adventure 1's enemy HP and 30% near
    1.4 with starter heroes, and 15% near 1.8 with all heroes. Reaching 1.8
    at Adventure 10 puts Adventure 5 near 1.36 and 7 near 1.53, so even with
    no affixes the starter row would be near 37% and 18%. The three heroes
    outside the starter pool add 40 to 50 points in the middle of the curve.
    Which row governs is OPEN (section 7).
  - The curve a player meets is flatter at the start. A player has seven
    heroes on Adventure 2 (Hilde at account level 2, Ilyra for clearing
    Adventure 1) and all eight from Adventure 3 (Aurel for clearing
    Adventure 2). With seven heroes the bot wins Adventure 2 in 94% and
    Adventure 3 in 91% of runs, as often as Adventure 1 with the starter
    five. The unlock timing in `src/data/progression.ts` is the lever.
  - Adventure 1 lives: the bot's winning runs keep 17.6 of 20 lives on
    average (target 12 to 17). Seven in ten never leak; the rest lose 5 or
    10 lives to the elite, which leaks in about one run in five on wave 15
    and one in fifty on wave 5.
  - Run length: about 55 game seconds per wave, 23 minutes for a won run on
    Adventure 1, rising to 26 to 28 minutes on Adventure 7 and up, where
    enemies take longer to kill.
  - Policies: doing nothing loses on wave 2 on every tier. Without contracts
    and with heroes only (no items, talents or rerolls) the bot does far
    worse than the sensible policy on every tier.
- Account save, version-tagged: account level and XP, highest Adventure cleared,
  heroes unlocked for the shop pool, cosmetics (hero palettes, tile themes,
  titles), lifetime stats.
- New accounts start with a small hero pool. Clears and account levels add heroes.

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
  app/      Bootstrap, game loop, screen routing.
tools/      Dev-time scripts: asset pipeline (Meshy), balance bot.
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
- **World art:** the terrain is procedural (`src/render/world.ts`, textures
  baked at startup by `src/render/procedural.ts`). It ships no image files.
- **2D art (2026-12-12):** each hero has a waist-up portrait made from her
  concept sheet with Meshy Image to Image (`pipeline.mjs portrait <id>`,
  `nano-banana-2`, 6 credits, transparent background). `tools/portraits.py`
  cuts two transparent WebP files from it into `src/ui/hud/art/`: the whole
  figure (the MVP cut-in, the title screen) and a head-and-shoulders crop
  (medals: roster, hero card, shop). The prompt must insist on a waist-up
  framing: two of eight first came back full-body and were redrawn.
- **Audio:** ElevenLabs for hero barks, announcer and sound effects.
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
- **Retexture test (2026-12-11, 10 credits):** `pipeline.mjs retex kaede`
  repaints the model with `meshy-7`, using the concept sheet as the style and
  keeping the UVs; `pack kaede --texture retex` puts it in the game. The owner
  saw it in game and said it looks worse and low quality, so Kaede is back on
  her first texture. Do not repaint other heroes this way.
- **Quality split (owner, 2026-12-11):** heroes get the largest share of the
  credits and the highest quality settings; mobs and props get the cheap
  treatment. The current Kaede is a placeholder. Raising hero quality is a
  later tuning job, not to be started without the owner.

## 6. Schedule

Rewritten on 2026-12-12 after a seeded run and a balance bot pass, when the
owner closed the HUD mockups. The sim loop, account save and tiers exist;
what a player sees does not.

State on 2026-12-12: the tier curve is tuned (section 3.7). With a new
account's heroes the bot wins Adventure 1 in 94% of runs with 17.6 of 20
lives left, Adventure 3 in 70% and Adventure 5 in 32%; with all eight heroes
it wins Adventure 10 in 14% and its losing runs reach wave 21. Per-hero
balance is not tuned. Only Kaede has a model; seven heroes are capsules and
enemies are spheres.

Done on 2026-12-12: the tier curve; the three buildings with models, windows
and nameplates; the real HUD (mockup 01); combat effects and floating
numbers; the MVP cut-in. Still missing: audio, first-run hints, settings, and fitting the opening view to the screen the HUD leaves
free (the camera still frames as if the HUD were absent).

| Date | Goal |
| --- | --- |
| Dec 12 | Buildings (Tavern, Armoury, Portal) on the reserved ground, each opening its own window; the shop split by building. Real HUD ported from mockup 01. Balance pass on the tier curve (headless, in parallel) |
| Dec 13 | Combat you can read: an attack effect per attack type, hit flash, death burst, damage numbers, gold pops, leak flash. MVP cut-in after each wave |
| Dec 14 | Meshy batch for the seven other heroes and the enemies (owner's go needed), building models, title screen |
| Dec 15 | Audio (ElevenLabs), first-run hints, settings. First private preview deploy (owner's go and sign-in needed) |
| Dec 16 | Performance at all five window sizes, polish, final balance |
| Dec 17 | Submit. Game page media (banner, gallery, video). Fix review notes |
| Dec 18 | Buffer. Deadline 23:59 PT |

## 7. Open questions

- Item merge rule (section 3.3).
- Which row of the difficulty targets governs (section 3.7): the starter
  targets for Adventures 5 and 7 and the all-heroes target for Adventure 10
  cannot all be met with one HP step per tier. And whether unlocks should
  come later, so that Adventures 2 and 3 are harder than Adventure 1 for a
  real player.
- Whether to enter the sponsor tracks. Meshy's track needs a post on X about the
  game. Each sponsor track needs the email of the owner's account there.
