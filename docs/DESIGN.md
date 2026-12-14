# Design: Riftward

Anime hero tower defense for **OpenGame Game Jam #1**, Strategy track.
This file is the source of truth for decisions. Change it in the same commit as
the code that changes a decision.

Status legend: **LOCKED** = decided by the owner. **DEFAULT** = chosen by the
agent, change freely. **OPEN** = needs an owner decision.

## 1. Jam constraints

Source: <https://opengame.io/jam>, <https://opengame.io/rules>,
<https://docs.opengame.io/llms.txt> (read 2026-12-11). The performance rows
were checked again on 2026-12-13 against
<https://docs.opengame.io/reference/limits>,
<https://docs.opengame.io/guides/packaging> and
<https://docs.opengame.io/guides/assets>.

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
| Performance targets | Warnings, not failures: 45+ fps median at 1080p; under 50 MiB downloaded before the first playable frame; under 10 s to playable; under 1.2 GiB peak memory. Separately, `size-warn` warns when the whole unpacked build is over 50 MiB, however lazily it loads. The rules page writes 50 MB and 1.2 GB, the limits page 50 MiB and 1.2 GiB: plan to the smaller |
| Hard fail | No first frame within 30 s. Review sandbox has no internet, so the first frame must not need the network |
| Time to playable | Measured from page load to `og.ready()`, including the time spent getting past the menus. Without `og.ready()` it is guessed from when the frame stops changing |
| Quotas | 5 deploys per rolling 24 h, 5 reviews per UTC day, 10 playtest runs per 24 h |
| Evidence | OpenGame may request development history. Commit small and often |

Consequences:

- All assets ship inside the build. No runtime calls to third-party hosts.
- The game reports its first playable frame with `og.ready()` from
  `@opengamehq/sdk` (`src/app/opengame.ts`): the first frame of a run drawn
  with the title and the camp gone. The title's key art animates without
  end, so the frame-stability guess would never settle. The SDK is bundled,
  because OpenGame adds it to the page only for builds that use threads
  (runtime contract `2027-04`). Nothing waits on it: `og.init()` is never
  awaited, and outside OpenGame the SDK uses its local mock and fetches
  nothing.
- Download budget, measured 2026-12-13 on a production build (cold cache,
  gzip): 11.2 MB to the title and 14.4 MB to the first playable frame of
  Adventure 1. The JavaScript, every enemy model, the sound effects and the
  title, prep and combat music load before play. Hero models load only when
  that hero first appears, and the boss music only when it plays. Content
  that would push the unpacked build past 50 MiB earns `size-warn` even if it
  streams in later.
- Hero models ship meshopt-compressed (EXT_meshopt_compression, 2026-12-13):
  `node --run build` runs `tools/models/compress.mjs` on `dist/`, with
  gltf-transform's `meshopt()` defaults at level "high". The eight heroes went
  from 25.26 MB to 11.03 MB (0.88 to 2.20 MB each) and the unpacked build
  from 43.2 MB to 29.0 MB (27.6 MiB). The owner compared originals and
  compressed models side by side and approved them; every bone and prop of
  every clip stays within 0.04% of the hero's height. The sources in
  `public/models/` stay raw, because the rig tools parse GLB bytes and cannot
  read meshopt. Quantization moves each mesh's decode offset onto its own
  node, so code must anchor on empty nodes (`Blade`, `BladeGrip`,
  `RevolverMuzzle`), never on a mesh node's origin. Enemy models stay raw
  for now: their unrigged path bakes node transforms into the geometry and
  has not been checked under quantization.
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
  characters (about seven heads tall, not chibi) with detailed outfits, in
  the style of MMD or VRM models, drawn with PBR materials (the owner dropped
  the first look, cel shading with an ink outline, on 2026-12-13, A58: "I
  didnt like that cel shading thing so PBR it is"; section 5, "Look"). Every hero has visible
  "look" effects: auras, ground glows, weapon trails.
- **Model source:** Meshy for everything, heroes included (owner, 2026-12-11).
  VRoid Studio was offered for a cleaner hero look and the owner chose Meshy.
  Known risk: Meshy heroes may look rougher than hand-built models
  when the camera is close. Mitigations are effects and rig-friendly designs
  (toon shading and outlines were one until A58). Last-resort fallback: keep the 3D world and show heroes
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
- **HUD round 5 (owner, 2026-12-12, fourth playtest, asks A35 and A39):**
  "Fix the font, my first impression seeing this UI is that it gives me a
  headache, because it feels \"all over the place\"" and "I believe we're
  gonna need mockups". The mockup rounds are open again (round 5,
  `docs/mockups/hud5`, built from the owner's reference images). LOCKED
  type system, from its sheet `01-type`: Barlow for text and numbers,
  Barlow Condensed for titles and headings (both SIL OFL, bundled in
  `src/ui/hud/fonts`), five sizes and no others (title 35, heading 24,
  value 18, body 15, caption 13 layer pixels, so 44, 30, 23, 19 and 16 at
  1080p; tokens `--fs-title` to `--fs-cap` in `hud.css`), sentence case, no
  letter spacing, tabular digits, colour for the category of a word
  (attribute, attack, armour, rarity, value). Mulish and the Marcellus serif
  are gone from the HUD, the camp and the title. `src/ui/hud/type.test.ts`
  fails on a size off the scale, a third face, tracking or forced capitals.
- **The console** (owner, 2026-12-12, fourth playtest, asks A42, A43 and
  A51; layout from round 5 mockup `02b-prep-dock`): "quick glance yk of
  everywhere like items heroes builder, some buttons like quick merge etc.
  ... center, bottom", "Remove the builder UI window" and "Tavern should be
  at the bottom center". With nothing selected, one plate sits on the
  bottom centre (`Console.tsx`, 900 layer pixels wide, `--console-h` tall)
  with three cells. The Builder: its icon (a click selects it), its state
  (Idle, Walking, Working), the hero it is finishing with her progress, the
  heroes waiting for it, Focus fire (F) and Clear. The middle: every hero
  as a portrait chip (field, then bench, then away; a click selects her),
  heroes on the field over Command, and Command's price (C); under them the
  Tavern's three offers (art, first name, main attribute, attack type,
  price; a lock in the corner; her full tooltip on hover), Reroll (R) and
  Lock all. The items: the stash as a 4 by 2 grid, rarest first (drag an
  item onto a hero chip to equip it; right-click twice to sell); past
  eight items the last place is a "+N" badge counting the rest, and a click
  on it pages through them (round 5 mockup 11). Then Merge with
  the number of merges ready, and the Armoury (I). Merge opens the quick
  merge: the weakest three items of the lowest rarity that can merge, an
  arrow, a die for the rolled result, the result odds as one bar, and Merge
  (Enter; Escape closes it). The Tavern has no window: T, the Tavern on the
  map and the Command badge light the console's Tavern row. The Builder has
  no window either, and the building bar and the roster column are gone.
  Selecting a hero swaps the console for her card in the same place
  (`HeroCard.tsx`, round 5 mockup `03-hero`): her figure raised above the
  plate with level, experience, mana and the four talent slots under it;
  her first name, main attribute (icon and word in its colour) and class,
  then Train (L), Move (M), Bench (B) and Sell (X); her numbers in two
  columns (attributes, main first, with what items and talents add in
  green; then Mana; Damage, Speed, Range and Critical with its
  multiplier), her attack type with her damage against every armour type
  (above 100% green, below red), and her six item slots. The stash rides
  above her items while she is selected; a click gives her an item.
  The Armoury's window (round 5 mockup `04-items`, ask A51) stands on the
  left above the console: the item level and Reroll (R) in its header, and
  the four offers as cards in a 2 by 2 grid (picture in its rarity's
  frame, name in its rarity's colour, price, what it does in blue, its
  rolled stats in green; a lock on hover). The damage meter stays up while
  it is open; only the Portal's window and the enemy card take its place.
- **HUD mockups, round 5 (2026-12-12, asks A34 to A53; the owner gave
  full control, so B is being built into the game, see "The console"):** the owner reopened the mockups (A39: "the UI is ugly and
  feels all over the place"). Twelve frames in `docs/mockups/hud5`, each
  1920 by 1080 over a capture of the game (`capture.mjs`: seed 11, the prep
  phase of wave 5, Kaede selected, wave 5 at 20 s, the camp); renders in
  `docs/mockups/hud5/renders`, `all.jpg` shows them together.
  - Type (A35): Barlow for text and numbers (500 body, 600 labels and
    buttons, 700 values) and Barlow Condensed 600 for titles, both OFL
    (`fonts/LICENSE-barlow.txt`); they replace Mulish and Marcellus SC. Five
    sizes at 1080p: 44 (wave title, camp page), 30 (window titles, names), 23
    (values), 19 (body; the floor for any number), 16 (key caps and captions,
    never a number). At the live zoom (height / 860, 1.256 at 1080p) that is
    35, 24, 18.3, 15.1 and 12.7 CSS px. Sentence case, no letter spacing, no
    small capitals, no dot separators (A40), lining tabular digits. Colour
    names the category: attribute, resource, good and bad, rarity, attack
    type, armour type.
  - Layout, recommended: B, a compact dock in the bottom centre (1120 by
    232) that holds the Builder and its orders, the heroes on the field and
    the bench, Command, the Tavern's three offers with reroll and lock, the
    stash and Merge (A42, A43; the Builder window and the building bar go).
    Over A, a Warcraft-style console across the whole bottom edge with the
    Tavern in a raised crown: B's dock fits 1024 by 640 (892 CSS px wide; A
    needs 1529), leaves the Armoury and the Portal's nameplate in view,
    covers 22.5% of the screen with the top band against 32.9%, and keeps
    the eye in the bottom centre. Worth taking from A: the field as eight
    places, the Command cap, with the next one for sale.
  - Small windows: the dock and the hero card (1019 CSS px) fit 1024 by
    640; the rest does not as drawn. The top band's three parts need about
    1273 CSS px, so below about 1300 its wings drop to icons and counts and
    the place to its crest (about 950 in all). The Portal window (513 CSS px
    tall) has about 340 between the band and the dock at 640: there it
    covers the dock or scrolls. The camp tabs drop card columns (the camp
    has since been replaced, ask A56: section 3.0).
  - Frames and the notes they answer: 01 type sheet and kit (A35, A40). 02a
    and 02b prep with nothing selected (A42, A43, A45: Start wave under "Wave
    5 of 25", the current wave left with icons and words, the next wave right
    with icons). 03 Kaede selected: main attribute, then class, item bonuses
    in green, one line per armour type, six item places, talents under the
    portrait, Train, Move, Bench and Sell (A52). 04 the Armoury with item
    level and no instruction text, the merge tray with the result's odds as
    one bar, an item dragged onto a hero (A51). 05 the Portal: the track of
    what it opens as contracts are done (replaces "Attunement", A49),
    contracts with skulls only (A50), the destinations drawn for the run and
    the popup of heroes best first with their success chance, beside the
    window and pointing at the chosen destination (A48). 06
    tooltips for an enemy, a hero, a contract and an item, in sections with
    coloured keywords (A50, A52). 07 the talent pick on straight cards with
    before and after numbers (A53). 08 combat: what is left of the wave,
    pause and speeds, the damage meter with an elite and boss column for the
    wave or the run (A46), the FPS readout with a grip (A36). 09 the Runes
    tab as an equipped hand and a collection of cards with the bonus in
    green and the drawback in red, each sentence on its own line (A34); the
    collection is four school groups with owned / total, owned first, each
    scrolling on its own, and holds the longest card (Lost Maps). 10 the Adventure tab with no enemy
    list and three of five affix sockets lit for Adventure 4 (A37, A38). 11
    frame 02b in round 4's gunmetal: only material and accent change. The
    dock's stash shows eight; a +1 badge on the last slot counts the rest.
    A39 is the round itself. A41 (a sound and a transition on Play and
    Begin), A44 (the Builder walks to the clicked point) and A47 (the
    owner's 144 fps) are not HUD layout and have no frame.
  - Data: numbers come from `src/data` and the capture. Not yet in the game:
    the destination affinities (each destination favours one attribute or
    attack type at +15% and shuns another at -15%) and the 75 runes are the
    uncommitted work on `t3/runes-expedition-affinity`. Drawn by hand: the
    Armoury's four offers (the capture rolled four Commons), the split of
    damage to the Rift Knight, the camp's account (level 14, Adventure 7
    cleared) and its records.
  - Tools: `textures.py` bakes the materials and the shaped consoles,
    `build.py` inlines each frame (`parts/` for what frames share) and
    renders it with headless Chrome. Each page checks itself and the build
    fails on clipped or wrapped labels, a number under 19 px, a size or
    family outside the system, dots, tracked capitals, flat fills,
    overlapping or off-screen panels, a panel over what the frame keeps
    clear (rift, Tavern, Ward, Kaede), and a control or a line of text that
    spills out of its panel. All twelve pass. Only the two "was" lines on 01
    skip the checks, on purpose: they show the old type. Built pages go to
    `out/`, ignored by the folder's `.gitignore`.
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
    Tavern nameplate and holds the three hero offers and Reroll (since
    replaced by the console, round 5).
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
  never beyond what the furthest zoom shows. No minimap yet. The big
  moments knock the camera (ask A47, `shake` in `camera.ts`): an ultimate
  landing (trauma 0.42), an elite falling (0.4), a boss falling (0.75), a
  leak (0.35). Trauma fades at 1.5 a second and the offset is its square
  times 1.1% of the camera's distance, so a boss's fall moves the view about
  10 pixels at 1080p and an ultimate about 3; reduced motion turns it off.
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
  top bar, the wave dock and the console in general mode; the hero card and stash in hero mode; one window per building; the
  damage meter; the talent pick. Third playtest layout (owner, 2026-12-12,
  ask A19: "move this UI, start wave etc at the top, you can hover to see
  detailed info" and "the portal, tavern, items, blabla to display at the
  bottom"): the wave band sits under the wave title (`WaveDock` in
  `General.tsx`; ask A45: "put start wave in center below wave 1 of 25 ...
  current wave left side and wave about to come on right side, icons"). A
  three-column grid keeps Start wave (Space) and the speed button centred
  under the title; on its left the wave about to start ("Coming") or
  running ("Now"), each enemy as its icon, count and, for one or two
  kinds, its name; on its right the next two waves as icons and counts.
  While a wave runs (round 5 mockup 08) the centre holds a pause button
  (Space) and one button per speed (1x, 2x, 3x, the current one lit), and
  each kind on the left counts down how many are left on the road or still
  to come out of the rift, turns to a check once none are, and an elite or
  boss on the road shows its health as a bar under its icon. Bosses and
  elites come first in the list, so "+N" never hides one, and their kind
  is the band's tag (the title has no line of its own under it). Enemy icons are rendered from each
  kind's own field model (`tools/art/enemy-icons.html`, encoded by
  `tools/art/enemy-icons.py` into `src/ui/hud/art/enemies/`, 128 px with a
  dark outline; `EnemyIcon` in `kit.tsx`); enemies a signed contract adds
  have a pink ring and count. A hover lists each enemy and its armour, then
  the heroes strong against each armour; the console (below, "The
  console") holds the Builder, the heroes, the Tavern and the stash on the
  bottom edge, and replaced the building bar and the roster column.
  The after-wave Summary window is gone (ask A03: "it's annoying to
  constantly hide it every wave"): the damage meter (`Meter.tsx`, ask A04)
  stands at top right in general mode, folds from its header, shows this
  wave (damage and damage per second) or the whole run (damage and share),
  and after a wave adds the reward, leaks and contracts; the fold and the
  tab are kept in `riftward.meter`. Each row also shows her damage to
  bosses and elites as a pink band and number, and the header a skull with
  the total, for this wave or the whole run (ask A46). An FPS readout (`src/app/fps.ts`, ask
  A01) sits bottom right, with the worst frame of each half second; F2 hides
  it, kept in `riftward.fps`. It can be dragged anywhere (ask A36); the place
  is kept in `riftward.fps.pos` as shares of the window, and a double-click
  puts it back. The layer is scaled with CSS `zoom` by the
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
  Fourth playtest (ask A53, "Hero talents need rework to, UI and stuff",
  round 5 mockup `07-talent`): the slanted ink plates are gone. Her figure
  stands on the left of one graphite plate over a dim scrim. The header
  names her, her main attribute in its colour with its icon, her class, and
  a gilt "Level 4 talent" (or "Ultimate") badge. Three straight cards
  follow, each with its key (1 to 3), a field in her colour patterned by
  kind under the kind's mark, its name, the kind's pill and when it acts,
  then the stats it changes as before and after on her (green after, an
  arrow between: "Strength 24 → 32"), worked out by the sim's `statsWith`
  from her real stats, so derived numbers move too (Damage follows
  Strength); a buff's numbers are what it gives while it lasts, with its
  seconds as a chip. A plain stat bonus shows only as rows; other effects
  keep their sentence. Chips at the foot give mana, cooldown and chance.
  Her talent path runs along the bottom: a node per slot with its level,
  the one being picked gilt with "?", picked ones with their kind's mark,
  later ones locked, "Ultimate" by the last, and Later (Esc) at the end.
- **Tooltips (owner, 2026-12-12, ask A15: "Improve tooltips so it looks
  cleaner ... like newlines, colors"):** one look for every tooltip
  (`Tooltip` in `src/ui/hud/kit.tsx`): the title with a value at its right
  when it describes a number, the sub line in small capitals, a rule, then
  one row per line. A sentence colours its numbers gold, the attribute names
  in their colours (Strength red, Agility green, Intelligence blue, mana
  blue) and its lead-in ("On hit:") in bold; a row is a label with its value
  at the right; a line that says what to press ("Click to ...") goes to an
  italic footer under a second rule. The hero card's stat tips are rows, one
  fact each, with her current totals. Since round 5 mockup `06-tooltips`
  (asks A50, A52) a tooltip can carry a picture left of its title (a hero's
  head with her level, an item in its rarity's frame, an enemy, or an
  icon), its sub line colours an attribute name, a row can start with an
  icon, a section heading stands under a rule, and a grid lays rows in two
  columns. A contract's rows are its enemies, reward, slot level and rest,
  each with its icon; a destination's are its waves away, level, then "On
  success" (gold, experience, each rarity's odds) and "On failure".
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
  - **Every talent changes what she does** (DEFAULT, ask A53, "Hero talents
    need rework to, UI and stuff", 2026-12-13). A talent is a cast, a proc
    (on hit, on a critical hit, on a kill, on a cast, every Nth hit), an
    aura that reaches the heroes beside her, or growth that builds through
    the run. A plain stat bonus may ride with one of those but is never the
    whole talent, ultimates included. Eight talents were stat lines only and
    became mechanics, with the same ids (effect kits, impact cues and
    stored picks are keyed by id): Iron Oath (every 3rd kill adds Strength
    for the run), Steady Aim (every 5th shot hits again), Deadeye (a critical
    shot pierces a line), Keen Edge (critical hits cut armour), Arcane
    Focus (kills restore mana), Astral Attunement (an Intelligence aura),
    Swift Quiver (every 2nd kill adds Agility for the run) and Eagle Eye
    (critical hits mark). Offers are unchanged: 3 cards a slot, drawn from
    the 6 regular talents for slots 1 to 3 and from the 4 ultimates for
    slot 4. Iron Oath keeps +10% damage, Keen Edge +35% critical damage and
    Arcane Focus +20% ability power, so the rework leaves the tier curve
    where it was: with `--pool real`, 300 seeds, no runes, the sensible bot
    wins 94, 73, 59, 42, 29 and 14% of Adventures 1, 2, 3, 5, 7 and 10
    (95, 72, 64, 40, 27 and 15% before; on 600 seeds Adventure 3 is 63%
    against 65%, so every row is inside the noise).
    Brann (2 to 4% of the team's damage) and Orrin (3 to 5%) stay the
    weakest damage dealers in the bot's hands; per-hero balance is still
    untuned.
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

### 3.0 Title, camp and result (DEFAULT, 2026-12-12)

The game is called **Riftward** (owner, 2026-12-12); the name and the line
under it live in `src/ui/brand.ts`. Every session opens on the title screen
(`src/ui/hud/Screens.tsx`, ask A26), its own skin rather than graphite: the key
art full bleed (Kaede before the torn rift in a magenta and violet spirit
aura, ink-brush anime, ask A30), a dark violet scrim on the left, the name as
a painted brush wordmark (an image in `src/ui/hud/tex/wordmark.webp` whose alt
text is the name), and two buttons under it: Play and Settings (owner, ask
A31: "you only need Play, Settings and thats it"). Nothing else sits on the
title: no account level, no tagline, no Adventure picker. Behind the title the
map takes no input (`inert`) and the building nameplates are hidden.

The key art moves (owner, ask A32; built with another tool, reviewed and
integrated here): `src/ui/hud/AnimatedKeyArt.tsx` draws the painted image
itself in a WebGL2 shader, displaced by a rig texture (`tex/key-rig.png`:
wind weight, aura weight, depth and a flow zone per channel), so the hair,
the hair tie's tassel and the sash ribbons sway, the figure breathes, the
layers part slightly with the pointer, the aura pulses and Kaede blinks
every 3 to 6 seconds (`tex/key-blink.png` holds the closed lids). Rift
lightning, a glow at the tear and 64 embers are drawn on a 2D canvas over it.
`tools/art/keyrig.py` rebuilds both textures from the key art. The still
image lies underneath and is all that shows under reduced motion, without
WebGL2, after a lost context, or until the first frame is drawn; the canvases
then fade in over it with no shift (the still is zoomed exactly as the
shader is). Under the camp and Settings the last frame holds and nothing is
drawn; a run unmounts it.

Play and Begin each have a flourish (ask A41, `flourish` in
`src/app/game.ts`, CSS `.rw-wipe` in `src/ui/styles.css`): Play sweeps a
magenta blade across the window into the camp with a sword-draw sound
(`ui.play`), and Begin opens the battlefield through a widening ring with a
rift-opening sound (`ui.begin`); both duck the music, and reduced motion
keeps the sound without the wipe.

**The camp and Settings: Rift light (DECIDED, ask A56, 2026-12-13).** The owner asked for a complete
overhaul of Settings and the camp, with no Kaede key art behind them (asks A54 and A55). Of round 6's ten
concepts (`docs/mockups/hud6`) the owner chose 03, the Campaign map (Adventures as stops on a road, sections
over the map, each Adventure's record and best clear time pinned to its stop), with 04's Runes page; of
round 7's ten materials for that camp (`docs/mockups/hud7`) the owner picked v10, "Rift light at night"
("10, rift light for sure, implement it"). Built from `docs/mockups/hud7/notes/v10.md` and its frames:

- **Material:** a dark iron table; on it the Crossroads projected as light; everything that is read stands
  flat in front on smoked obsidian glass with etched, faintly glowing edges, and every word and number sits
  in a calm near-black well. Sixteen textures from `tools/art/camp.py` (`src/ui/hud/tex/camp-*.webp`,
  0.9 MB together); the stylesheet is `src/ui/hud/camp.css`. Nothing over the battlefield blurs: no
  backdrop-filter and no filters, so the glass is 93% opaque and every glow is a box shadow or stacked
  strokes.
- **Stage:** the camp is laid out in the mockup's units, 1080 tall and at least 1728 wide, zoomed to the
  window (`stageSize` in `src/ui/hud/camp.ts`); the five type steps take the mockup's sizes there (44, 30,
  23, 19 and 16). A wider window gets more room beside the map, a taller one more room under it.
- **Map:** a contour wireframe of the island on a plane tilted in CSS 3D (perspective 2300), the road one
  arc of light from the Ward round the west to the rift: teal to the last clear, violet to the open stop, a
  dim dash beyond. Each Adventure is a pillar of light standing on the road (`src/ui/hud/CampMap.tsx`):
  cleared a short teal pillar with a check, open a tall violet-white one, locked a low dim one with a lock.
  The pillars are drawn flat and upright where the plane projects their foot (`project` and `pillars` in
  `camp.ts`, tested against the mockup's own points). Clicking a stop chooses it; a locked stop's tooltip
  says which clear opens it. No tooltip, tag or Begin flag may hide another stop's head: each takes the
  mockup's place when that is clear and otherwise the nearest place that is (`stopTipBox`, `clearTipTop`,
  `settingsFlag`, `spreadTags` in `camp.ts`, tested on four window shapes and three accounts).
- **Camera:** each section moves the map out of its panel's way (a 620 ms tween in requestAnimationFrame
  that writes transforms, never a React render; a jump under reduced motion): Progress swings it right,
  Records left, Prestige sinks it under the panel, Runes turns it a quarter into an arch along the top with
  the pillars low. What is pinned to the stops hides while the camera moves.
- **Chrome:** Back (Esc) with the world's name and numbers top left; the account (level, title, XP) and the
  gear (F10) top right; the keys bottom left; the legend (cleared, open, locked) bottom right; the sigil
  rail bottom centre, four etched medallions with their keys and one number each (Runes 2, Progress 3,
  Prestige 4, Records 5), centred under what is left of the map. Each section hides the chrome its panel
  needs (frames 03 to 08).
- **Adventure:** the chosen Adventure's dossier stands beside the map, tied to its pillar by a thread of
  light: enemy HP, extra enemies and waves; the affixes as five pips with as many lit as the run draws
  (ask A38); runs, wins and the fastest win; the 25 waves lit to the best wave reached, with the elites,
  bosses and the final boss marked; Runes (2) with the hand's capacity, and Begin (Enter). It never lists
  which enemies come (ask A37) nor what a clear unlocks (Progress has that).
- **Runes:** see section 3.7, "Runes".
- **Progress:** level, title and XP; the next capacity, title and hero; every level's rewards (the levels
  more than five under the account's folded into one line) and each Adventure's first clear. The pointer
  on a first clear shows its rewards (each rune with its bonus) and a dashed thread to its pillar.
- **Prestige:** the stars and what prestige needs; each star's capacity and runes (the next is what this
  prestige gives); what it resets and keeps; the button asks for a second press within 3 s, and while it is
  armed the map shows the road after the reset (stop 1 open, every stop that loses its clear badged).
- **Records:** each Adventure's record floats beside its pillar on a thread (wins of runs and the fastest
  win, or the best wave, or No runs); the panel has the lifetime numbers, a record per hero and the recent
  runs; the pointer on a run rings its pillar.
- **Settings** (`src/ui/hud/Settings.tsx`): an etched glass panel with Master, Music, Effects and Voices as
  sliders with diamond thumbs (the value shows over the thumb while it is dragged), an in-game UI scale slider
  (`0.5×`–`1.5×`, step `0.05`, default `1.0×` shrunk by `/ 1.3` from the legacy HUD zoom so `1.3×` restores the
  exact prior size; persisted in `riftward.uiScale`, scaling only the in-game HUD while keeping Title/Camp/Settings
  fixed), Mute (M) and the frame-rate readout (F2) as switches, and the ten controls with their keys. In the camp it stands under the
  gear with a notch toward it and a small plate beside the chosen pillar keeps Begin; from the title it
  stands over the camp's bare projection; from the in-run menu it stands centred over the battlefield on a
  light scrim and returns to that menu.

Keys in the camp: Escape closes Settings, then the open section, then the dossier, then goes back to the
title; 1 shows the map, 2 to 5 open and close the sections; the arrows pick the Adventure; Enter begins
wherever Begin shows (on Prestige it presses the prestige button); Q and E step the Runes filter; F10 opens
and closes Settings. Every control is a real button, so the HUD's hover and click sounds and the refusal
sound (`aria-disabled`) reach it.

Begin starts the chosen Adventure on a run that is already built. The in-run
menu and the result screen stay graphite windows over the dimmed game; the
menu's Return to camp asks for a second press, and the result screen offers
Retry and Camp.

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
- XP comes from damage dealt and kills. Level cap 15 per run. **Harder
  levelling** (owner, 2026-12-12, third playtest, ask A06: "Make lvling
  harder"): level 2 takes 34 XP and each level 40% more than the one before
  (`xpBase`, `xpGrowth`; it was 30 XP and 30%, and 25% before that). The
  balance bot's Kaede on Adventure 1 (median of the runs that reached the
  wave; "A27" and "A17 to A23" are after those retunes of section 3.7,
  200 seeds each, `--hits`;
  "A06 alone" is the steeper curve before the retune, 60 seeds; "before"
  is the old curve):

  | Before wave | 5 | 10 | 15 | 25 |
  | --- | --- | --- | --- | --- |
  | XP only, A27 | 3 | 5 | 9 | 12 |
  | XP only, A17 to A23 | 3 | 5 | 8 | 12 |
  | XP only, A06 alone | 3 | 5 | 8 | 11 |
  | XP only, before | 3 | 5 | 9 | 12 |
  | Trained, A27 | 3 | 7 | 11 | 15 |
  | Trained, A17 to A23 | 3 | 5 | 10 | 14 |
  | Trained, A06 alone | 3 | 5 | 9 | 13 |
  | Trained, before | 3 | 6 | 12 | 15 |

  The cap is now a goal, not a certainty: before, a trained hero reached
  level 15 by the last wave in most runs. After the retune the bot signs
  more contracts (any number now, section 3.5), so XP contracts and
  contract kills give back about one level by wave 25. After ask A27 a
  trained hero reaches the cap again: the bot trains 15.9 levels a run on
  Adventure 1 (12.6 before), and expeditions add XP.
- **Train** (DEFAULT, 2026-12-12; owner: "lvl up Manually"): between waves
  the player buys one level for an owned hero with gold, on the field or on
  the bench. The price rises with her level: 15 gold for level 2, then 14
  more per level (197 for level 15, 1,484 from 1 to 15; it was 10 and 8,
  114 and 868 until ask A06, so gold cannot buy past the steeper XP curve).
  The bot trains 12.6 levels a run on Adventure 1 (10 with the steeper
  curve before the retune, 13 before ask A06). A trained level is a
  level like any other: same stats, talent slots open at the same levels.
  XP keeps its own pace: the next level from XP needs the XP it would have
  needed without the trained levels, so a bought level stays a level ahead.
  The first version made later levels dearer in XP instead; XP then caught
  up, a bought level was worth little by the end of the run, and the bot did
  worse when it trained. Between waves only: the talent pick a level may open
  is made in the calm of prep. (Until 2026-12-12 every purchase was between
  waves; the shop now trades during waves too, section 3.4.)
- **Attack and armour types** (DEFAULT, 2026-12-12; owner, third playtest,
  ask A17: "Heroes should have attack types and whatnot like Light or Heavy
  or Celestial etc - and mobs should be like Heavy armor who take more from
  Light etc or Flying and so on ... So Kaede no more +40% vs bosses type
  shit"). They replace the banes of the second playtest, which are gone from
  data, sim, bot and HUD. Every hero has one attack type (`attack.type`),
  every enemy one armour type (`armorType`), and a damage table
  (`BALANCE.damageTable`) multiplies a hero's damage after flat armor by the
  entry of the pair, from every source she owns (attacks, procs, abilities,
  burns). Flat armor stays a separate number (the Plated affix, shred).

  | Attack \ Armour | Unarmoured | Light | Heavy | Spirit | Flying | Fortified |
  | --- | --- | --- | --- | --- | --- | --- |
  | Light | 1.1 | 0.9 | **1.5** | 0.6 | 0.75 | 1.0 |
  | Heavy | 1.05 | 1.3 | 0.75 | 0.8 | 0.6 | **1.3** |
  | Piercing | 1.2 | **1.5** | 0.6 | 1.0 | **1.5** | 0.8 |
  | Arcane | 1.0 | 0.75 | 1.2 | **1.4** | 1.25 | 0.9 |
  | Celestial | 0.8 | 1.0 | 1.0 | **1.5** | 1.0 | 1.15 |

  | Hero | Attack type | Why |
  | --- | --- | --- |
  | Brann | Heavy | shield blows |
  | Hilde | Heavy | the Rift Breaker's ground shock |
  | Kaede | Light | quick cuts that find the gaps in plate |
  | Juno | Piercing | bullets |
  | Orrin | Arcane | storm lightning |
  | Lysa | Arcane | void hexes |
  | Ilyra | Celestial | star lances |
  | Aurel | Celestial | the sunforge |

  | Enemy | Armour type |
  | --- | --- |
  | Rift Slime | Unarmoured |
  | Swarmling | Light |
  | Void Wisp | Spirit |
  | Shard Construct | Heavy |
  | Rift Knight, Rift Tyrant, World Eater | Fortified |

  A wave trait may change one pack's armour type: Winged packs are Flying,
  Ironclad Heavy, Spectral Spirit (section 3.6).

  Rules, checked by `src/data/content.test.ts`: every multiplier is
  between 0.5 and 1.6; no attack type is at least as good as another against
  every armour type; every enemy kind is weak to one attack type and resists
  another; every armour type has a strong answer among the starter five
  (Brann, Orrin, Juno, Kaede, Lysa); Light beats Heavy (the owner's example);
  and the Fortified elites and bosses take at most 30% more from any type, so
  no hero is a boss killer by type. Over the enemy HP of a run, traits and
  contract enemies included (bot, Adventures 1 and 5, 40 seeds, `--types`,
  after the A17 to A23 retune of section 3.7: about 30% Unarmoured, 21% Light, 22%
  Heavy, 20% Spirit, 2% Flying, 5% Fortified), each attack type averages
  0.99 (Heavy) to 1.08 (Piercing); before the portal and the retune it was
  0.99 (Heavy) to 1.08 (Arcane). Heavy and Arcane were 0.96 and 1.10 before
  Heavy gained on Unarmoured and Spirit and Arcane lost on Heavy and
  Spirit.
  The first draft resisted Light (0.8), Piercing (0.6) and Arcane (0.8) on
  Fortified: four of the starter five then dealt less to the Rift Knight,
  who leaked on wave 5 in 57% of the bot's runs, and Adventure 1 fell from
  90% to 65% (100 seeds). With every Fortified entry at 1 it was 87%, with
  the whole table at 1 79%: the rest of the table is worth about 8 points.
  The final table keeps Fortified's resistances mild (0.8, 0.9) and leaves
  the rest to the retune (section 3.7). The HUD names a hero's attack type
  on her card and Tavern offer in one colour per type (Light pale cyan,
  Heavy orange, Piercing green, Arcane violet, Celestial gold). Her
  tooltip is in sections (ask A52, `heroTip` in `src/ui/hud/matchup.ts`):
  her head and level by her name, under it her main attribute in its
  colour and her class (and rarity on a Tavern offer), what she does
  (innate effects under "Innate" on her card, the blurb on an offer), then
  her attack type ("Heavy attack") over her damage against all six armour
  types in two columns, each with its icon, above 100% green and below
  red, never one long sentence. The enemy card has chips for its armour type (its
  column of the table on hover, best attack first, with the heroes of each
  attack type) and its pack's wave trait, and a line naming the heroes
  strong and weak against it. The wave plates name each enemy's armour
  type on hover (`economy.matchups`, `economy.upcoming`).
- Ability bar: 4 slots, unlocked at hero level 1, 4, 7 and 10 (8 and 12
  for the last two until ask A06: with the steeper XP curve a level-12
  ultimate came around wave 20 for a trained hero and never from XP alone;
  at level 10 it comes around wave 17 trained and 22 from XP). Each slot
  offers 3 cards from that hero's pool. Slot 4 offers ultimates only.
- Inventory: 6 slots (2 by 3), like Warcraft III.
- Focus fire belongs to the Builder (DEFAULT, 2026-12-12; owner: "Builder should
  have the focus fire ability. All towers focus the unit the builder focus fire
  on"). The Builder is a plain chalk stickman with an ink outline
  (`src/render/builder.ts`); cosmetics wait for later. It starts on its own
  cell off the road (`MapDef.builder`) and walks (next bullet). It starts
  outside the opening view, so its icon heads the console: a click
  selects the Builder and turns the camera to it, and the focus-fire tip
  points at it. The console's Builder cell has Focus
  fire (F), which arms the order and the next click on an enemy gives it; Clear drops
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
  drops its job. It ends on the exact point clicked, not the cell's centre
  (ask A44): the route runs cell to cell and its last leg aims at the point.
  A right-click registers unless the pointer moved more than 28 pixels; an
  enemy takes it only within 22 pixels of the cursor, and a click past the
  map's edge walks to the nearest point on it. Progress is kept when the Builder leaves; benching resets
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
  its armour type and the heroes strong and weak against it, portal contract, item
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
  high arc, Ilyra a star lance, Aurel a spinning gold sun-hammer. The sim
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
  look like the caster is casting it"; `combat.ts`, `fx/kits/`). When an
  ability fires the hero plays her third GLB clip (the cast), timed so its
  release pose lands when the charge ends (`release` per model in
  `heroes.ts`, guessed, not yet measured frame by frame). She charges for
  0.34 s (0.52 s for an ultimate), with the ability's name, and releases.
  Since ask A20 (owner: "All hero VFX re-uses same effect, like that
  summoning circle - none of the heroes really stand out from each other")
  the shared rune sigil is gone: each hero has her own effect kit
  (`src/render/fx/kits/<hero>.ts`) for her charge, her basic attack and
  hit, and each talent, keyed by talent id, then hero, then the area shape,
  so a new talent still draws. Brann's shield and stone, Orrin's storm,
  Juno's reticle, tracers and brass, Hilde's rubble and craters, Kaede's
  petals and wind cuts, Lysa's void orbs and vortices, Ilyra's stars and
  lances and Aurel's suns and scorch; the table is
  in `docs/notes/hero-fx.md`. Debris falls and bounces, enemies hop and
  slide back, cracks and scorch stay on the ground for a while. Every pool
  has a cap; the busiest measured wave (nine maxed heroes, 27 enemies)
  peaked at 842 live particles and 14 extra draw calls. One-frame effects
  are drawn once per frame, not once per physics sub-step. Hits wait for
  the visual to reach them. Sound belongs to the audio stream.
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
- Merge (owner, 2026-12-12, third playtest, ask A21: "Items should also be
  much harder to gain, like if you want to fuse 3 common to 1 uncommon you
  have like 30% chance for uncommon, 65% for common and 5% for rare. Then so
  on. Like Legendary items should be rare and hard to get."): 3 items of the
  same rarity become 1 random item whose rarity is rolled
  (`BALANCE.mergeOdds`, the run's seeded RNG). The player picks the three in
  the Armoury forge (owner, 2026-12-12). The `itemsMerged` event names the
  rarity merged (`from`) and the rarity rolled (`rarity`), so the HUD can
  show the roll. Once the player picks an item, the forge lists the odds
  of each result in its rarity's colour ("Result: 65% Common, 30%
  Uncommon, 5% Rare"), and its button reads "Forge 3/3 Common".

  | Merging three | Common | Uncommon | Rare | Epic | Legendary |
  | --- | --- | --- | --- | --- | --- |
  | Common | 65% | 30% | 5% | | |
  | Uncommon | | 68% | 28% | 4% | |
  | Rare | | | 72% | 25% | 3% |
  | Epic | | | | 85% | 15% |
  | Legendary | cannot be merged | | | | |

  A merge never rolls down, and each step up is a little harder than the one
  before. Legendaries also come from the shop (at most 2% of item offers, on
  the last wave), regular drops (at most 1%), the Rift Tyrant (3%) and the
  hardest portal contract (section 3.5). Until 2026-12-12 a merge always gave
  the next rarity; the shop offered a Legendary in 7% of late item slots and
  drops in 3%. With the tighter odds the bot (sensible, real pool, 100 seeds,
  before the retune) fell from 71 to 42% on Adventure 1, from 52 to 42% on 3
  and from 19 to 8% on 5: items carried more of the old curve than any
  other system, and the retune (section 3.7) gives it back through enemy HP.
- Sources: shop, elite and boss drops, portal contracts, and chance drops
  from regular enemies (section 3.4), expeditions (section 3.5) and the
  Quartermaster rune.
- **Rolled stats** (DEFAULT, 2026-12-12; owner, ask A27: "RPG elements on
  heroes, gear stats"). Every item rolls **affixes** when it is made:
  Common 0, Uncommon 1, Rare 2, Epic 2, Legendary 3, each a different stat.
  An affix is a plain stat modifier on top of the item's own stats; it lives
  on the item instance (`ItemInstance.affixes`) and reaches the hero only
  through `collectModifiers` (rule 5). Its value is (base + per level x item
  level) x the rarity's scale (Uncommon 1, Rare 1.2, Epic 1.4, Legendary
  1.7) x a roll of 0.8 to 1.2, rounded to the stat's step
  (`BALANCE.gear`):

  | Stat | Base | Per item level | Item level 5 | Item level 25 | Weight |
  | --- | --- | --- | --- | --- | --- |
  | Strength, Agility, Intelligence (each) | 1 | 0.16 | +2 | +5 | 8 |
  | Damage | 1 | 0.2 | +2 | +6 | 10 |
  | Attack speed | 1% | 0.12% | +2% | +4% | 8 |
  | Crit chance | 0.5% | 0.06% | +1% | +2% | 6 |
  | Crit damage | 3% | 0.3% | +5% | +11% | 4 |
  | Range | 0.05 | 0.004 | +0.05 | +0.15 | 4 |
  | Ability power | 1 | 0.25 | +2 | +7 | 6 |
  | Mana | 3 | 0.6 | +6 | +18 | 3 |
  | Mana regen | 0.1 | 0.016 | +0.2 | +0.5 | 4 |
  | Stun power | 2% | 0.12% | +3% | +5% | 3 |

  (Values at an Uncommon's scale and a middle roll; a value never rolls
  below one step.) The first draft had twice these values: with them the
  sensible bot won Adventure 5 81% of the time instead of 35%. Even these
  are worth about 24 points on Adventure 5 (200 seeds), so the curve was
  retuned for them (section 3.7).
- **Item level**: the wave the item was made on (the wave being prepared or
  fought). A contract's item reward adds the contract's slot level, an
  expedition's loot the destination's bonus (2, 4, 6, 8). A merge's result
  takes the highest level of the three, or the wave if higher, and rolls new
  affixes. The Quartermaster rune's starting item is level 1. A shop offer rolls its
  item's level and affixes with the offer and shows them before it is
  bought; a locked offer keeps them.
- Affixes come from a second seeded stream (`state.gearRng`, the run seed
  with an offset), never the run's main one, so shop, drop, contract and
  combat rolls are the same as they were before affixes. Selling an item
  pays its rarity's price, affixes or not.
- HUD: every item view and shop offer carries `level` and `affixes`,
  short lines such as "+12 Damage" or "+5% Attack speed" (`affixText`).
  Every item tooltip (`itemTip` in `src/ui/hud/kit.tsx`) shows the item's
  picture in its rarity's frame by its name, reads "Rarity, item level N",
  then the item's own stats, then "Rolled" over each affix as a row with
  its amount in green.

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
- Rarity odds improve with wave number. Item offers go from 70/25/5% common,
  uncommon, rare on wave 1 to 20/35/30/13/2% common to legendary on wave 25
  (was 15/30/30/18/7% before ask A21, section 3.3).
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
  wave 1 to 35/35/22/7/1% on wave 25 (20/35/30/12/3% until the merge odds of
  ask A21, section 3.3). Elites and bosses keep their own tables (the Rift
  Knight 55/40/5% uncommon, rare, epic; the Rift Tyrant 55/42/3% rare, epic,
  legendary, was 50/45/5%). The sim reports every kill drop with the enemy's position
  (`itemDropped`), for the renderer.
- **Economy in the HUD** (DEFAULT, 2026-12-12). A flag badge on the top bar
  shows Command as heroes on the field over the cap and lights the Tavern
  row of the console, whose hero row has Command (key C) with its price. The hero
  card's orders are Move (M, with its gold price; greyed with the reason when
  gold is short), Bench, Train (key L, with its price) and Sell. An
  unfinished hero's portrait is pale with a progress well and her card says
  whether the Builder is finishing her, on the way, or not coming ("Waiting
  for the Builder"); her console chip has a thin progress bar. The
  console's Builder cell shows its job with progress and lists the heroes
  waiting for it. A
  hero's attack type ("Light attack" in its type's colour, its multipliers
  on hover) is the line under her class on her card and under her name on a
  Tavern offer. The enemy card has armour and wave-trait chips (section
  3.2). Beside Start wave, a plate lists the next wave (count and name of
  each enemy, contract enemies' counts in the Portal's pink) and two
  smaller plates the two after it (the wave number with its largest group,
  or Elite or Boss), between waves and during one (ask A23); a hover lists
  each enemy with its armour type and the heroes strong against it.
  A dropped item rises from the kill as its name in its rarity's colour.
  Tooltips also show on disabled buttons, so a greyed Command or Train says
  why.

### 3.5 Portal contracts

LOCKED by the owner (ask A18, 2026-12-12); numbers DEFAULT.

- The Portal has **5 slots** ordered by difficulty, 1 on the left (easiest)
  to 5 on the right (hardest). Each slot holds one contract of its
  difficulty, for example "a third of the wave again in Rift Hounds: +40
  gold" or "1 extra Rift Knight: Rare item".
- Between waves the player may sign **any number** of them; there is no
  maximum. A signed contract's enemies join the next wave and can be
  unsigned until it starts. Contracts cannot be signed during a wave.
- A signed slot goes on **cooldown counted from the start of the wave it
  joined**: cooldowns are 2, 2, 3, 3 and 4 waves, left to right
  (`balance.portal.cooldowns`). It refills with a new contract of the same
  difficulty, drawn with the run's RNG, in the prep phase that many waves
  later: a difficulty-1 contract signed for wave 5 is offered again before
  wave 7.
- An offer that is not signed stays in its slot from wave to wave (offers do
  not reroll); its enemy count and reward follow the wave it would join.
- Size: a regular contract is a share of the wave's threat budget (0.2,
  0.35, 0.55, 0.8 and 1.2 by difficulty) in one regular kind drawn when the
  offer appears; Rift Knights (difficulty 4 from wave 8, difficulty 5 from
  wave 14) come as a count (1 to 3). Elites and bosses never appear in
  slots 1 to 3, and every slot has a regular contract from wave 1.
- Reward: gold or XP is a multiple of the wave's budget, or an item of a
  stated rarity (Uncommon on 2, Rare on 3 and 4, Epic and Legendary on 5).
  Harder slots pay more per enemy: about 1.6 gold per point of threat on
  difficulty 1, rising to 2.4 on difficulty 5. Contract enemies also pay
  their bounty. The reward is paid at wave end only if none of the
  contract's enemies reached the Ward.
- Higher Adventures offer harsher contracts with better loot: per tier, 5%
  more contract enemies and 5% more gold and XP. Item rewards keep their
  rarity on every tier (2026-12-12). The old upgrade, one rarity better
  from Adventure 3, was worth more than two tiers of difficulty and made
  Adventure 3 easier than Adventure 2 in the balance bot.
- HUD: the Portal window shows the five slots as cards, left to right.
  Each card's top edge and skulls (one to five lit) wear its difficulty's
  colour, green, lime, amber, orange and red; the skulls are the only mark
  of difficulty, with no word under or beside them (asks A28 and A50). A card names the contract, its enemies and its reward (gold, XP for
  each hero, or an item in its rarity's colour) and signs or unsigns on a
  click; a signed card glows in the Portal's pink. A resting slot is a
  dimmed, hatched card with "Back for wave N"; every hover says how long
  the slot rests once signed. Tooltips are labelled rows with coloured
  values (what it adds to the next wave in red, the reward in green, the
  slot level, the rest), with no explanatory sentences (ask A50).
- Sim: `portalSlots(sim)` gives each slot's difficulty, its contract (or
  null) and `readyIn`, the prep phases until it refills (0 while it holds a
  contract). `state.portal` keeps each slot's difficulty and refill wave.
- Income (balance bot, Adventure 1, real pool, 200 seeds, after the A27
  retune of section 3.7): a sensible player earns about 6,150 gold a run
  from kills (contract enemies included), 1,230 from wave clears and 1,880
  from contract rewards, and has 29.2 contracts paid and 0.1 failed a run
  (4,820, 1,230, 1,240, 27.8 and 0.3 after the A17 to A23 retune; slot
  levels add contract enemies and reward, Rift Tithe adds bounty). The
  bot signs any number, hardest slot first, up to a share of the next
  wave's threat that grows with the clean waves behind it (0.35 of a wave
  after one, up to 1.5 after five) and by at most 0.35 of a wave over what
  it last held without a leak; it halves that when the last wave got past a
  third of the road and signs nothing past 55% or below 60% of the Ward's
  HP, before a boss wave or with a lone hero on the field.

#### Slot levels and attunement (DEFAULT, 2026-12-12)

Owner, ask A27: "portal sending stuff unlocks stuff, each portal used +1 level
on that meaning harder but better stuff, certain thresholds unlock some stuff".
Numbers in `BALANCE.portal`.

- Every slot starts a run at **level 1**. A signed contract **uses** its slot
  when its wave starts (signing alone is not a use; an unsigned contract costs
  nothing), and the slot gains a level, up to 10.
- A slot's level scales its contracts: each level above 1 adds 12% enemies and
  10% gold or XP, so a used slot is harder for a bigger reward, a little less
  per enemy. From level 8 an item reward is one rarity better (late and sparse
  on purpose: one rarity up once outweighed two Adventure tiers, see above).
  A first draft paid 18% per level, made items better from levels 6 and 10,
  and unlocked its perks at 3, 8 and 14 (with Rift Tithe at +50%): with the
  rest of ask A27 it took Adventure 1 to 99%, mostly through contract gold
  and the items Pact Spoils fed into merges (see section 3.7). A contract shows the level it was offered at
  (`ContractState.level`); an offer that waits keeps its slot's level, which
  only rises when that slot is used.
- The Portal's **attunement** is the run's uses. Its thresholds unlock run-wide
  perks and the expedition destinations, from then to the run's end:

  | Attunement | Unlocks |
  | --- | --- |
  | 1 | Expedition: the run's tier I destination |
  | 5 | Expedition: the run's tier II destination |
  | 8 | Quickened Portal: slots rest 1 wave less (never under 1) |
  | 10 | Expedition: the run's tier III destination |
  | 15 | Pact Spoils: a paid contract also drops an item (the wave's drop odds) |
  | 16 | Expedition: the run's tier IV destination |
  | 20 | Rift Tithe: contract enemies pay 25% more bounty |

  The sensible bot ends a run with attunement about 29 on Adventure 1, 16 on
  3, 11 on 5 and 6 on 10 (section 3.7), so a hard Adventure opens only the
  first unlocks.

  The sim reports each threshold as it is crossed (`portalUnlocked`, at the
  wave start). `portalUnlocks(sim)` lists them all with `reached`;
  `portalSlots(sim)` gives each slot's level and its cooldown with the perks.
- An item a contract pays (and a Pact Spoils item) has item level wave plus the
  contract's level (section 3.3, "Rolled stats").

#### Expeditions (DEFAULT, 2026-12-12)

Owner, ask A27: "heroes can be sent on adventure to collect but unavailable to
defend for whatever long adventure is". Data in `src/data/expeditions.ts`,
rules in `src/sim/expeditions.ts`, numbers in `BALANCE.expedition`.

- Between waves the player sends a hero, from the field or the bench, through
  the Portal to an open destination (`sendExpedition`). "Finished" (section
  3.2) only matters on the field: a benched hero is at 0% anyway, so any hero
  at home may go. She leaves at once: her cell is free, she does not count
  against Command, the Tavern does not offer her again, she earns no XP and
  takes no orders, and her items stay on her. A hero sent in this prep phase
  can be called back to the bench until the wave starts (`recallExpedition`).
- Refused: during a wave; before the attunement opens the destination; while
  another hero is there (one per destination); for the last hero at home
  ("keep one hero home"); and when she would come back after the last wave.
- She misses the destination's number of waves and is on the bench in the prep
  phase after the last of them (`returnWave`), placed like any benched hero (at
  0%, the Builder finishes her). She brings gold, XP for her alone and, on a
  success, an item rolled from the destination's table, with item level wave
  plus the destination's bonus. A failure brings 40% of the gold and XP and no
  item.
- Chance: 75% at the recommended level, 10 points per level above or below,
  15 more where the destination favours her and 15 less where it shuns her
  (ask A48, below), held between 40 and 95%. The roll is made when she
  returns, with the run's RNG; a run that sends nobody draws nothing more.

  | Tier | Opens at attunement | Waves away | Level | Gold | XP | Item | Item level |
  | --- | --- | --- | --- | --- | --- | --- | --- |
  | I | 1 | 1 | 3 | 40 | 80 | 65% Common, 32% Uncommon, 3% Rare | wave + 2 |
  | II | 5 | 2 | 6 | 100 | 220 | 55% Uncommon, 40% Rare, 5% Epic | wave + 4 |
  | III | 10 | 2 | 9 | 170 | 600 | 25% Uncommon, 55% Rare, 19% Epic, 1% Legendary | wave + 6 |
  | IV | 16 | 3 | 12 | 300 | 1,600 | 35% Rare, 60% Epic, 5% Legendary | wave + 8 |

  The XP is about 1.2 levels at the recommended level. Legendaries stay rare
  (ask A21): the first draft's 30% on Heart of the Rift and 5% on Ember Wastes
  went to 5% and 1%.
- **Destinations drawn per run, with hero affinity** (DEFAULT, 2026-12-12;
  owner, ask A48: "when you click the expedition it opens a small popup
  showing heros there, each hero has better chance at certain expediton,
  expeditions are randomized each run that u start and so their best hero
  may vary to send on said expedition"). The pool holds three destinations
  per tier; each run draws one of each tier (`drawExpeditions`, kept on the
  sim as `sim.expeditions`, nearest first). The draw uses a stream of the
  run seed of its own (seed XOR 0x6a09e667, as the affixes and the gear
  rolls have theirs), never the run's RNG, so the same seed and commands
  give the same waves, shop and contracts with or without it (a test
  proves it on a seed whose draw differs). A tier's three share the
  numbers in the table above; they differ in what they favour and shun: a
  main attribute or an attack type. No hero is both favoured and shunned
  at one destination, every hero is favoured somewhere, and every tier I
  destination favours one of a new account's five heroes. The attunement
  thresholds of ask A27 stay (1, 5, 10 and 16).

  | Tier | Destination | Favours | Shuns |
  | --- | --- | --- | --- |
  | I | Shattered Outskirts | Strength | Intelligence |
  | I | Thornwood | Agility | Heavy attack |
  | I | Mirror Lake | Intelligence | Strength |
  | II | Drowned Archive | Arcane attack | Heavy attack |
  | II | Iron Quarry | Heavy attack | Arcane attack |
  | II | Skyreach Cliffs | Piercing attack | Heavy attack |
  | III | Ember Wastes | Strength | Agility |
  | III | Shard Dunes | Agility | Strength |
  | III | Fallen Star | Celestial attack | Arcane attack |
  | IV | Heart of the Rift | Intelligence | Light attack |
  | IV | Hollow Throne | Light attack | Celestial attack |
  | IV | Maw of Echoes | Celestial attack | Piercing attack |

  The snapshot gives each destination `favours` and `shuns` (kind, id, a
  short label such as "Arcane attack" and an icon from the HUD sheet),
  `favouredBonus` and `shunnedPenalty` (0.15), and for every hero at home
  and the hero away her `affinity` ('favoured', 'shunned' or 'neutral').
  The lead builds the popup from them.
- Events: `expeditionSent` (with her chance and `returnWave`),
  `expeditionRecalled`, `expeditionReturned` (success, gold, XP and the item,
  after the wave's `waveEnd`; the item's `itemGained` has source
  'expedition'). Sound: leaving and recall use the bench sound, a return the
  contract win or fail sound. On the field her name and the item she brought
  (in its rarity's colour, or "came back empty-handed") and the gold rise
  over the Portal; a crossed attunement threshold names itself there too
  ("Unlocked: Quickened Portal", `src/render/battlefield.ts`).
- HUD (`src/ui/hud/Buildings.tsx`, round 5 mockup `05-portal`, asks A48 to
  A50): the Portal is one window with no tabs, centred over the field above
  the console (in a window under 760 CSS px tall it covers the console
  instead). At the top, "Contracts done N" (the word attunement stays in
  code only) over a track of every threshold: a round node per unlock with
  its own icon (an hourglass for Quicker rest, a chest for Pact spoils,
  coins for Rift tithe, each destination's sigil), its count and a short
  name; reached nodes lit, the next one gilt, the line filled to the
  count. Then the five contract slots as cards, easy on the left: skulls
  for difficulty in the slot's colour, the contract's name, its enemy's
  icon with the count, the reward, and Sign (gilt "Signed" once signed). A
  resting slot is hatched with the wave it returns. Then the four
  destinations as cards (sigil, name, the trait it favours as "+15%" in
  green and the one it shuns as "-15%" in red, each with that attribute's
  or attack type's icon in its colour, and waves away, recommended level,
  gold, XP and a chest in the likeliest rarity's colour; the tooltip has
  the short line, both traits by name, and the full odds). A locked card is faded with a
  lock and the count it needs; a card with a hero there shows her
  portrait, "Back W5", her chance and Recall while she can still be called
  back, at the same height as the others. A click on a free card opens
  the send panel (ask A48) beside the window on that card's side (inside
  it, over the other half of the destinations, below 1400 CSS px): every
  hero at home, best chance first, each a row with her portrait (dimmed on
  the bench), her first name (with a green "+" and the trait's icon when
  the destination favours her, a red "-" when it shuns her), a bar and her
  chance, green from 75%, gilt from 60%, red below; a click sends her,
  Escape or the cross closes it.
  An away hero stays at the foot of the hero column, faded under the
  Portal's sigil, with the waves left where the level usually is.
- Balance bot: the sensible policy sends every hero Command keeps on the bench,
  to the deepest open destination where her chance is at least 60% (else the
  nearest open one), and with five heroes on the field and two clean waves the
  weakest fielded hero too, on a trip that misses no elite or boss wave
  (`--policy no-expeditions` turns it off). It looks only at the run's
  destinations, and her chance includes the affinity, so a shunned hero
  tends to go to a nearer destination; it does not match heroes to
  destinations beyond that. With the policy off, the draw and the
  affinity change nothing: the bot's no-expeditions output (seeds 1 to
  100, Adventures 3, 5 and 10) was byte for byte the same before and after
  ask A48.

### 3.6 Enemies and waves

- Regular enemies are Meshy models without a rig (15 credits each), drawn
  instanced and moved by code. Their designs need no skeleton: floaters,
  rollers, crawling masses, constructs. Heroes, elites and bosses are rigged.
  Plain coded shapes are not acceptable as final art.
- Enemy traits: fast, armored, swarm, healer, shielded, flying (ignores slows).
- Armour types (section 3.2): Unarmoured (Rift Slime), Light (Swarmling),
  Spirit (Void Wisp), Heavy (Shard Construct), Fortified (Rift Knight, Rift
  Tyrant, World Eater).
- Waves are generated from a threat budget curve. Elite and boss waves are
  hand-tuned. A headless bot plays the sim to balance the curve.
- **Random waves** (DEFAULT, 2026-12-12; owner, third playtest, ask A23:
  "Mobs each round should be randomized, not always same mobs ... Give
  ability to see what mobs will spawn next and the 2 after it"). Every wave
  is drawn at run start from a stream derived from the run seed (rule 3:
  same seed, same run), never from the run's own RNG, so buying or
  rerolling cannot change what comes. A wave is made of packs of regular
  kinds eligible on it, at the threat the budget curve gives: wave 1 is one
  pack (Rift Slimes), waves 2 and 3 one or two, later waves two or three;
  the budget is split between the packs with weights from 0.5 to 1.5. The
  Swarmling now comes from wave 2 (was 3), so even wave 2 differs between
  runs; the Void Wisp from 4, the Shard Construct from 6. Elite and boss
  waves keep their scheduled elite or boss. In 40 seeds every wave from 4
  on had at least 10 different make-ups, wave 3 at least 4 (a test).
- **Pack traits** (same ask). From wave 4 each pack has a 40% chance of a
  trait, drawn with the wave; only four regular models exist, so variety
  comes from the mix, the armour types and these traits. A trait's
  `threat` charges it to the budget: a Hulking pack is half as many with
  twice the HP. The renderer may draw Hulking packs larger and Winged ones
  higher (lead).

  | Trait | Effect | Kinds |
  | --- | --- | --- |
  | Swift | 30% faster, 20% less HP | all four |
  | Hulking | twice the HP, half as many | all four |
  | Teeming | half the HP, twice as many | all four |
  | Winged | Flying armour | Swarmling, Void Wisp |
  | Ironclad | Heavy armour and 2 more armor (threat 1.1) | Rift Slime, Swarmling |
  | Spectral | Spirit armour | Rift Slime, Swarmling, Shard Construct |

- **Wave preview** (same ask): `upcomingWaves(sim, 3)` in
  `src/sim/economy.ts` gives the next wave and the two after it (during a
  wave, the three after the running one): for each pack its kind, armour
  type, trait and count, and on the next wave the enemies signed portal
  contracts add. The snapshot carries it as `economy.upcoming`; the lead
  builds its HUD (top bar, details on hover). The bot hires and fields from
  the same preview.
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
  level 2 on wave 1. Swarmlings (from wave 2, 45 HP there) still die to one
  hit from Aurel at level 1; the rule covers wave-1 mobs.
  The owner's path (Kaede alone, no items, no Train, no contracts; 30
  seeds) now holds waves 1 and 2, leaks from wave 3 or 4 and loses on wave
  5 or 6 (4.7 waves cleared on average).
- Hits to kill (balance bot, `--hits`, 200 sensible runs on Adventure 1
  with a new account's heroes, after the A27 retune of section 3.7): Kaede
  against each regular, one basic hit being her damage minus armor times
  her Light attack against the kind's armour type (Rift Slime 1.1, Swarmling
  0.9, Void Wisp 0.6, Shard Construct 1.5), with no crit and no talent proc.
  "XP only" and "trained" are the median levels of the bot's Kaede (without
  and with Train) with no items; "equipped" is her median damage as the bot
  fields her (levels, items, talents). Damage or level in brackets. Pack
  traits are left out (a Hulking pack has twice the HP).

  | Wave | Enemy | HP | Level 1 | XP only | Trained | Equipped |
  | --- | --- | --- | --- | --- | --- | --- |
  | 1 | Rift Slime | 112 | 3 (35) | 3 (L1) | 3 (L1) | 3 (35) |
  | 5 | Rift Slime | 226 | 6 | 6 (L3) | 6 (L3) | 6 (41) |
  | 5 | Swarmling | 79 | 3 | 3 | 3 | 3 |
  | 5 | Void Wisp | 147 | 7 | 6 | 6 | 6 |
  | 10 | Rift Slime | 457 | 12 | 9 (L5) | 8 (L7) | 6 (80) |
  | 10 | Swarmling | 160 | 5 | 4 | 4 | 3 |
  | 10 | Void Wisp | 297 | 15 | 11 | 10 | 7 |
  | 10 | Shard Construct (4 armor) | 1,257 | 27 | 20 | 17 | 12 |
  | 15 | Rift Slime | 1,320 | 34 | 21 (L9) | 19 (L11) | 11 (112) |
  | 15 | Swarmling | 462 | 15 | 9 | 8 | 5 |
  | 15 | Void Wisp | 858 | 41 | 25 | 22 | 13 |
  | 15 | Shard Construct | 3,630 | 78 | 44 | 40 | 23 |
  | 25 | Rift Slime | 5,623 | 145 | 75 (L12) | 67 (L15) | 29 (179) |
  | 25 | Swarmling | 1,968 | 62 | 33 | 29 | 13 |
  | 25 | Void Wisp | 3,655 | 175 | 90 | 80 | 35 |
  | 25 | Shard Construct | 15,464 | 330 | 162 | 141 | 59 |

  Hits rise over the run in every column: enemy HP grows about 50 times from
  wave 1 to 25 (43 times before the A27 retune, 60 before the A17 to A23
  one), a hero's damage about 2 times from levels alone and 5 times with
  items, their rolled stats and talents (4 times before ask A27). The Light attack
  makes Kaede's Void Wisp column the longest and her Shard Construct column
  the shortest; a Spirit-breaking hero (Arcane or Celestial) turns it
  around. Before the tough early mobs a wave-1 Rift Slime had 41 HP and
  every hero killed it in one or two hits.
- Leak cost: regular 1 HP, elite 5 HP, boss ends the run. Base HP 20.
- The elite (Rift Knight, 1,000 HP before the wave's HP multiplier; 1,400
  until the retune of section 3.7, when the banes went and its Fortified
  armour began to resist Piercing and Arcane) is tough enough to leak now
  and then on Adventure 1, mostly on wave 5. That is
  where a sensible player loses a few lives without losing the run. Regular
  enemies leak a few at a time too. On Adventure 1 (200 seeds, after the
  A17 to A23 retune) the bot leaks on wave 2 in 7% of runs (a lone hero that cannot
  yet afford a second), on wave 5 (the Rift Knight) in 13%, and on waves 21
  to 24, where contract enemies pile onto the biggest waves, in 3 to 10%.

### 3.7 Adventures and account

- Adventure N multiplies enemy HP by a value from a table (DEFAULT,
  2026-12-12; `hp` in `src/data/adventure.ts`) and the wave threat budget
  (the enemy count) by 1 + 0.02 (N - 1). The bonus eases in over the first
  six waves. From Adventure 2 each tier adds one affix, drawn with the run
  seed; there are five, so Adventure 6 and up have all of them.

  | Adventure | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
  | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
  | Enemy HP | 1.00 | 1.20 | 1.47 | 1.50 | 1.47 | 1.47 | 1.57 | 1.62 | 1.65 | 1.68 |
  | Affixes | 0 | 1 | 2 | 3 | 4 | 5 | 5 | 5 | 5 | 5 |

  The steps at Adventures 2 to 4 make up for the heroes a player unlocks
  there (Hilde and Ilyra on 2, Aurel on 3; Elowen joined on 4 until ask A58
  removed her), and since the
  attack and armour types (section 3.2) for the types they cover.
  Adventures 5 and 6 each add an affix and trim HP a little, because with the tough early mobs (section 3.6) the
  last affixes are the steepest steps: at one shared HP value the bot fell
  from 42% on Adventure 5 to 20% on 6. A tier never trims more than 0.05 (a
  test checks it). From Adventure 7, with no affix left, HP rises.
  Retuned once on 2026-12-12 after asks A17 (types replace banes), A18
  (portal), A21 (merge odds), A06 (levelling) and A23 (random waves): the
  late waves lost about a fifth of their HP (`hpGrowth.cubic` 0.0102 to
  0.007), the Rift Knight 1,400 to 1,000 HP, and the table rose from
  Adventure 2 on (it was 1.05, 1.21, 1.30, 1.30, 1.28, 1.25, 1.32, 1.36,
  1.42 and 1.45). Adventure 1's own HP moves its win rate little: the
  sensible bot takes on more contracts when the waves are easier.
  Retuned again for ask A27 (sections 3.3 and 3.5): `hpGrowth.cubic`
  0.007 to 0.0085 (11% more HP on wave 10, 17% on wave 25, wave 1
  unchanged) and the
  table was 1.38, 1.57, 1.55, 1.52, 1.48, 1.53, 1.57, 1.62 and 1.70 for
  Adventures 2 to 10.
  Retuned for ask A58 (2026-12-13), when Elowen left the pool of Adventure 4
  and up: Adventures 4, 5 and 6 went from 1.55, 1.52 and 1.49 to 1.50, 1.47
  and 1.47 (300 seeds, real pool: without Elowen and with the old HP they
  were 41, 35 and 26%; now 46, 39 and 31%).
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
  about 1 point on Adventure 1 and 1 to 5 points in the middle of the
  curve (Adventure 3: 63% at 1.56, 54% at 1.58).
- **DEFAULT difficulty targets** (lead, 2026-12-12, for the heroes a player
  really has; the owner wants Adventures 2 and 3 clearly harder than 1:
  "winning takes planning"). Measured with the balance bot's sensible
  policy. The real row is 600 seeds per cell (bot seeds 1 to 600, the
  seeds it was tuned on), the others 300 (seeds 1 to 300). "Real" is the pool of an
  account that won each lower Adventure once (`--pool real`): five heroes on
  Adventure 1, seven on 2 (Hilde at account level 2, Ilyra for clearing
  Adventure 1), all eight from 3 (Aurel for clearing Adventure 2). Rows
  before ask A58 had a ninth hero from Adventure 4 (Elowen, for clearing
  Adventure 3), removed on 2026-12-13. "Starter" is a new account's
  five, "all" is every hero (eight in the rows below, measured before
  Elowen joined). Starter on Adventure 1 and all from Adventure 3 were the
  same pools as real, so those cells repeat the real row. Read a real cell as plus or minus 4, the others
  as plus or minus 5.

  | Adventure | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
  | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
  | Target, real | 90% | 75% | 60% | | 40% | | 25% | | | 10 to 15% |
  | Bot, real, A58 retune without Elowen (300 seeds) | | | | 46% | 39% | 31% | 25% | 20% | 20% | 13% |
  | Bot, real (A27 retune) | 94% | 74% | 64% | 49% | 41% | 32% | 27% | 22% | 17% | 13% |
  | Bot, real, after A34 and A48 (300 seeds) | 95% | 72% | 63% | | 40% | | 27% | | | 15% |
  | Bot, real, untuned seeds (A27) | 94% | | 63% | | 41% | | | | | 18% |
  | Bot, real (A17 to A23 retune) | 91% | 77% | 61% | 47% | 40% | 33% | 26% | 18% | 19% | 12% |
  | Bot, real, untuned seeds | 92% | 76% | 62% | | 36% | | 27% | | | 13% |
  | Bot, real (before A17) | 90% | 75% | 64% | 52% | 38% | 27% | 22% | 14% | 16% | 13% |
  | Bot, starter (before A17) | 90% | 58% | 22% | 19% | 12% | 8% | 6% | 5% | 5% | 5% |
  | Bot, all (before A17) | 98% | 88% | 64% | 52% | 38% | 27% | 22% | 14% | 16% | 13% |
  | Bot, real with Elowen (before A17) | | | | 49% | 40% | 35% | 23% | 23% | 12% | 13% |

  - Ask A58 (2026-12-13) removed Elowen, so the real pool is all eight
    heroes from Adventure 3 on. Bot seeds 1 to 300, no runes: before the
    retune Adventures 4 to 10 gave 41, 35, 26, 25, 20, 20 and 13%
    (Adventure 5 five points under its target); after trimming the HP of
    Adventures 4 to 6 (table above), 46, 39 and 31% on 4 to 6. Adventures 1
    to 3 have the same pools as before and were not re-run.
  - Checked after asks A34 (more runes; no runes play as before) and A48
    (destinations drawn per run, with hero affinity), 2026-12-12: bot
    seeds 1 to 300, no runes. The same seeds before A48 gave 95, 75, 66,
    40, 25 and 13% on Adventures 1, 2, 3, 5, 7 and 10; after, 95, 72, 63,
    40, 27 and 15%. No tier moved by more than 3 points, inside the noise,
    so nothing was retuned. Expeditions per run (back and failed) went
    from 9.0 and 1.6 to 9.1 and 1.9 on Adventure 1, and from 10.3 and 2.1
    to 10.5 and 2.2 on Adventure 5: the bot does not match heroes to
    destinations, so the affinity only moves a shunned hero nearer.
  - The A27 retune (2026-12-12, after slot levels, expeditions and rolled
    gear stats; no runes): the real row is 600 seeds per cell on
    Adventures 1, 2, 3, 5, 7 and 10 (bot seeds 1 to 600) and 300 on 4, 6,
    8 and 9; the untuned row is bot seeds 100001 to 100600. Every target
    holds within the noise except untuned Adventure 10: 105 wins of 600
    against 75 on the tuned seeds, more than the noise apart, so read
    Adventure 10 as about 15% (the two pooled), the top of its range. The curve falls on every step. On seeds 1 to 200, ask A27 at
    first took Adventures 1, 3, 5 and 10 from 91, 56, 35 and 9% to 100, 85,
    81 and 55%. Smaller affixes, a later and rarer rarity step, later perks
    and rarer Legendaries (the numbers now in sections 3.3 and 3.5) gave 99,
    72, 66 and 32%; the HP change above did the rest. Switching one system
    off on Adventure 5 (200 seeds, before the HP change, 66% with all on):
    no affixes 42%, no expeditions 61%, no perks 66%, none of ask A27 35%.
    Affixes are the big lever; perks come late, when most runs are won or
    lost. Per run of the sensible bot (200 seeds) on Adventures 1, 3, 5 and
    10: attunement 29, 16, 11 and 6; highest slot level 8.9, 5.8, 4.7 and
    3.5; expeditions 9.0, 10.8, 10.3 and 7.1, of which 1.6 to 2.0 failed;
    Epic items gained 23, 11, 6.4 and 3.0; Legendaries 2.9, 1.0, 0.65 and
    0.28 (15 and 1.9 on Adventure 1 before A27). The bot picks items by
    rarity and slot, not by their affixes, so a player gains more from gear
    than the bot measures. With every new system off by data and the
    `no-expeditions` policy, the bot reproduced the old results seed for
    seed (the gear rolls use their own RNG stream).
    Passive still loses every run (300 seeds): 8.1 waves cleared on
    Adventure 1, 6.8 on 3, 6.2 on 5.
  - The A17 to A23 retune (2026-12-12): the real row is 600 seeds per cell
    on Adventures 1, 2, 3, 5, 7 and 10 (bot seeds 1 to 600, the seeds it
    was tuned on) and 300 on 4, 6, 8 and 9. "Untuned seeds" repeats the
    targeted cells on bot seeds 100001 to 100600, which the tuning never
    saw: every target holds within the noise (Adventure 5 is 4 points
    under). Adventures 8 and 9 are within the noise of each other. The
    starter and all rows were not measured again; the older rows stay for
    history. Each ask moved Adventures 1, 3 and 5 before the retune (100
    seeds, bot seeds 1 to 100; the bot already used the types for hiring):
    90, 64 and 38% before; 71, 52 and 19% with types instead of banes
    (A17); 42, 42 and 8% with the merge odds (A21); 13, 17 and 4% with the
    harder levelling (A06); 21, 24 and 3% with random waves (A23); 27, 30
    and 12% with the five-slot portal and the bot's new contract policy
    (A18).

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
  - Adventure 1 lives: the bot's winning runs keep 18.2 of 20 lives on
    average after the A27 retune (17.6 after the A17 to A23 retune, 14.8
    before it, 15.7 before Command began at 1). The waves that cost lives are wave 2 (a lone hero),
    the elite wave 5 and the waves after the second boss, where its
    contracts are biggest.
  - Runs on Adventure 10 clear 17.7 waves on average after the A17 to A23
    retune (16.7 before it) and 16.3 after the A27 retune.
  - Run length: about 51 game seconds per wave, 21 minutes a run on
    Adventure 1 (200 seeds, after the retune).
  - Policies on Adventure 1 (30 seeds, a new account's heroes): doing
    nothing loses on wave 3. **Passive** (DEFAULT, 2026-12-12, from the
    owner's playtest: buys one or two heroes and the Command the second
    needs, picks talents, never trains, never buys items or rerolls, never
    signs a contract) loses every run: its first leak is on wave 5 (wave 2
    in one run), it loses lives on most waves after that and dies on waves
    7 to 11 (8.3 cleared on average). Heroes only (heroes and Command; no
    items, talents, contracts, rerolls or Train) loses every run by wave 12
    (9.8 cleared). Re-measured with Command at 1: the same. After the A17
    to A23 retune passive still loses every run (300 seeds, real pool):
    8.6 waves cleared on Adventure 1, 7.0 on 3, 6.5 on 5.
- **Economy systems in the bot** (2026-12-12, after the A17 to A23 retune,
  300 seeds per cell, bot seeds 1 to 300, real pool). Use per run of the
  sensible policy on Adventure 1 (200 seeds): Command bought 4.0 on top of
  the one a run starts with; levels trained 12.6; regular-enemy drops 14.9,
  of which a hero wore 5.6 at some point; contracts paid 27.8 and failed
  0.3; items merged 52 (100 seeds; 12 on Adventure 3, 9.5 on 5, where
  more heroes hold more items; the results follow the merge odds of
  section 3.3: Commons gave 65% Common, 30% Uncommon, 5% Rare); 56% of the
  damage dealt with a strong matchup (attack type over 1 against the
  armour) and 26% with a weak one (under 1). Win rate with one system
  switched off:

  | Adventure | 1 | 3 | 5 |
  | --- | --- | --- | --- |
  | Sensible | 91% | 58% | 41% |
  | No Command bought (1 hero) | 0% | 0% | 0% |
  | No Train | 93% | 45% | 27% |
  | Dropped items left unused | 88% | 49% | 30% |
  | Attack and armour table all 1 (content) | 87% | 52% | 36% |
  | No matchup preference (policy) | 89% | 58% | 33% |
  | At most one contract a wave | 88% | 54% | 38% |
  | No contracts | 67% | 17% | 8% |
  | Passive | 0% | 0% | 0% |

  A cell is plus or minus 5. Command, Train, drops and contracts each
  matter from Adventure 3; the type table, the bot's matchup preference and
  at most one contract a wave are inside the noise there and show on
  Adventure 5. On Adventure 1, Train is inside the noise: a new account's
  five heroes hold it without trained levels. The type table helps the
  sensible player by 4 to 6 points against a flat table: types make the
  right hire matter. The bot's preference for matching heroes (hiring,
  Train, items) is worth 0 to 8 points. Contracts are the biggest lever
  (24 to 41 points): any number may be signed now, and a sensible player
  signs about one a wave. Before asks A17 to A23 (300 seeds, Command at 4
  for all but the Command row): sensible 92 / 64 / 39%, no Train 91 / 50 /
  22%, unused drops 84 / 52 / 31%, bane bonuses zero 82 / 42 / 22%, no
  matchup preference 89 / 63 / 35%, at most one contract 82 / 60 / 31%, no
  contracts 42 / 13 / 6%.
- Account save, version-tagged: account level and XP, highest Adventure cleared,
  heroes unlocked for the shop pool, the equipped runes, prestige, lifetime
  stats, records per hero and per Adventure, and the recent runs. Version 2
  (2026-12-12) added a talent loadout and prestige; version 3 the records and
  then (ask A31, before a build shipped it) the runes in place of the
  loadout: an old loadout is dropped and the runes start empty. `migrate`
  gives a new account for a save newer than the build, so a build that
  writes version 3 must never be rolled back to one that reads only 2.
- New accounts start with a small hero pool. Clears and account levels add heroes.
- **Runes** (DEFAULT, 2026-12-12; owner, ask A31: "instead of talent tree
  im thinking of runes and u can equip runes/modules instead so it gives more
  freedom and creativeness on how u wanna play"). They replace the A16 talent
  tree. Each rune costs capacity; the account equips any owned runes that fit,
  in the camp's Runes section, and changes them freely between runs. A run uses
  the set equipped when it begins. Data: `src/data/runes.ts`; rules:
  `src/meta/runes.ts`.
  - Capacity: 3, plus 1 at account levels 3, 6, 9, 12, 15, 18, 21 and 24,
    plus 2 per prestige star (11 at level 24, 21 with five stars).
  - 75 runes in four schools (35 until ask A34). Coffers (gold, prices,
    rerolls, items, drops), Command (hero XP, Command, the Builder, Train,
    damage, speed, crits, mana), Ward (lives, free leaks, range, contracts,
    stuns, enemy speed and armour, expeditions) and Pacts. A rune is owned
    from the start, at an account level (2 to 28), on a first clear of an
    Adventure, or with a prestige star. The Progress track shows which.
  - **Cards with a price** (owner, ask A34: "runes are great. They're like
    cards, like in back 4 blood, good stuff. Need more, more more. Remember
    to include negative stuff so you get a good effect but theres tradeoff
    and stuff."). 44 of the 75 runes pair a bonus (`text`, the HUD's good
    colour) with a drawback (`drawback`, its bad colour): every Pact and 36
    of the 40 runes added for A34. A drawback is never cosmetic (no "-1
    starting Command", which the start's clamp to 1 would erase) and no
    rune is a pure loss. Both lines are short and number-first ("+12%
    attack speed.", "-0.3 range."); the 35 older runes were reworded to
    match, with the same numbers. No rune string uses a middle dot or a
    bullet as a separator.
  - **Pacts** trade a price for power: Rift Bargain (free, +60 gold, enemies
    8% more HP), Greed Pact, Glass Edge, Oath of Haste, Martyr's Oath, War
    Council (free), Quicksilver Pact, Blood Money, Frenzy Pact, and pacts
    that give capacity instead of costing it: Debt Pact (+1, -30 starting
    gold, owned from the start), Gambler's Pact (+1), Iron Tide (+1), Lost
    Maps (+1), Blood Pact (+1), Hunger Pact (+2), Exposed Flank (+2),
    Doomsayer (+2) and Void Pact (+3), each with a heavy drawback. A pact
    whose capacity holds other runes cannot come off until they do.
  - Perk kinds added for A34, each enforced in the sim and tested in
    `src/sim/perks-sim.test.ts`: the gold of a cleared wave (`waveGold`),
    Command, reroll and move prices (`commandDiscount`, `rerollDiscount`,
    `moveDiscount`), a regular enemy's drop chance (`dropChance`), enemy
    speed and armour (`enemySpeed`, `enemyArmor`, added to the run's affix
    modifiers, so the enemy card shows them), elite and boss HP (`bossHp`),
    points on every expedition chance (`expeditionChance`), levels a Tavern
    hero arrives with (`recruitLevels`) and the enemies in every contract
    (`contractEnemies`). Each is a share or a count that adds up across
    runes and changes nothing at 0.
  - Runes stack: two runes on one number add. Drawbacks are negative
    values on the same numbers; the sim clamps the run's start to at least
    one life and Command 1, and its gold to at least what the cheapest
    Tavern hero costs after the runes' markups (unless the balance's own
    starting gold is less), so no stack of gold drawbacks (Debt Pact,
    Smuggler's Cache, Insurance) and Tavern markups (Glass Edge, Quicksilver
    Pact, Veteran Recruits, Muster Roll) can leave a run unable to hire its
    first hero. Without runes the floor changes nothing.
  - A click equips or takes off; a locked rune's tooltip says how to unlock
    it. A stored set is repaired on load (unknown, locked or unaffordable
    runes drop, pacts first so their capacity counts).
  - The camp's Runes section (ask A56, round 6 mockup 04 in round 7's v10
    material; it replaces round 5 mockup 09's tab): the map turns into an
    arch along the top with a small plate that keeps the chosen Adventure
    and Begin, and under it two glass panels. Left, the collection as glass
    tiles, three rows in view and the rest scrolling, filtered by school
    (All and each school with its icon and owned of total; Q and E step
    through them), runes in the hand first, then owned, then locked. A tile
    shows its cost in a gem (a pact's gift as "+N" in green), its name, each
    sentence of the bonus in green and of the drawback in red, its glyph
    etched large, "In hand" when equipped, and for a locked rune a lock and
    how to earn it. Right, the hand: the count, Clear, the capacity used of
    the total in one cell per point, and the equipped runes as rows by
    school, each with a remove cross (disabled where a pact holds other
    runes). The pointer on a rune that can go on lifts its tile with
    "+ Add", shows it in the hand as a dashed row and stripes the cells it
    would take (or, for a pact, the cells it frees); on one that cannot, the
    tile says why. A click puts it on.
  - Perks reach the sim as plain numbers on `SimOptions` (`RunPerks` in
    `src/sim/perks.ts`, with the arithmetic beside them); hero perks enter
    as `StatModifier` values in `deriveHeroStats`. No runes give the same run
    as before the runes; the same seed and runes give the same run.
  - The tier targets in section 3.7 assume no runes. Runes make a tier
    easier on purpose; the balance bot measures by how much
    (`--runes war-chest,haggler` or a school name), and the targets are not
    retuned for it. Measured after asks A34 and A48 (sensible bot, real
    pool, bot seeds 1 to 100, so read each cell as plus or minus 8; the
    column "before A48" is the same run on the code of ask A34 alone, where
    the six-capacity set gave the 89, 61 and 27% of the A27 retune). "Net
    capacity" counts a pact that gives capacity as negative:

    | Runes | Net capacity | Adventure 3 | Adventure 5 | Adventure 10 | Before A48 |
    | --- | --- | --- | --- | --- | --- |
    | None | 0 | 59% | 32% | 16% | 64, 35, 15% |
    | War Chest, Haggler, Stone Ward (a new account's) | 3 | 72% | 42% | 13% | 76, 41, 13% |
    | War Chest, Interest, Vanguard, Stone Ward | 6 | 81% | 60% | 25% | 89, 61, 27% |
    | Glass cannon: Quicksilver Pact, Frenzy Pact, Glass Edge, Martyr's Oath, Bloodlust, Killer Instinct | 6 | 67% | 30% | 12% | 72, 38, 16% |
    | Greed: Tax Collector, Prospector, Scavenger, Windfall | 6 | 83% | 57% | 27% | 86, 64, 33% |
    | Ward cards: Mire, Sunder, Last Stand, Insurance | 6 | 76% | 57% | 29% | 69, 57, 28% |
    | Capacity pacts: Debt Pact, Gambler's Pact, Lost Maps, Exposed Flank (5 capacity), with Vanguard, Keen Edge, Interest, Tax Collector, Bloodlust, Veteran Recruits, War Council, Stone Ward, Last Stand | 6 | 79% | 54% | 20% | 81, 44, 14% |
    | Strongest new cards: Quicksilver Pact, Tax Collector, Long Watch, Royal Charter | 6 | 85% | 70% | 38% | 78, 72, 38% |
    | Quicksilver Pact, Tax Collector, Long Watch, War Chest, Interest | 6 | 88% | 58% | 32% | 75, 71, 31% |

    The rule for ask A34: no set beats the six-capacity set by more than
    about 8 points (checked on the sets in the table, two hand-picked
    stacks of six cost-1 cards and four neighbours of the stronger one
    below, and every new card alone; not on every legal set), and no runes play exactly as before (the bot's
    no-runes output, seeds 1 to 300 on Adventures 1, 2, 3, 5, 7 and 10,
    was byte for byte the same before and after A34). At 100 seeds the
    strongest new cards sit 9 to 11 points over the A27 numbers (70 against
    61% on Adventure 5, 38 against 27% on Adventure 10), within the noise
    of a 100-seed cell, so the strong sets were run again on bot seeds 1 to
    300, the same seeds for each: the six-capacity set 80, 69 and 34%, the
    strongest new cards 83, 68 and 37%, the second mix 84, 61 and 33% (no
    runes on those seeds: 63, 40 and 15%). On ask A34's code alone they
    were 83, 66 and 31% for the six-capacity set and 84, 68 and 38% for the
    strongest new cards. Six cost-1 cards together are the cheapest way to
    stack bonuses, so two stacks ran on the same 300 seeds: Frenzy Pact,
    Long Watch, Tax Collector, Executioner, Blood Money and Pathfinder gave
    90, 71 and 59%, 25 points over the six-capacity set on Adventure 10.
    Every card added to it (dropping one cost 6 to 21 points on Adventure
    10, most for Frenzy Pact and Blood Money), so those two were trimmed:
    Frenzy Pact from +10% to +5% attack speed, Blood Money from +40% kill
    gold and -6 lives to +30% and -4 lives (at +25% and -6 lives it lost 15
    points alone on Adventure 5; lives are the bot's most sensitive
    number). After the trim that stack gave 76, 55 and 36%; Blood Money
    alone 71 and 33% on Adventures 3 and 5 (no runes 63 and 40%), Frenzy
    Pact alone 57, 42 and 15%. Its neighbours on Adventure 10 (its core of
    Frenzy Pact, Long Watch, Tax Collector, Executioner and Pathfinder with
    a sixth card instead of Blood Money): Last Stand 34%, Quicksilver Pact
    38%, Giant Slayer 39%, Killer Instinct 44%. The crit pair was the edge,
    so Executioner went from +0.4 to +0.3 critical multiplier: the Killer
    Instinct neighbour then gave 37% and the stack 39% on Adventure 10;
    Executioner alone 66 and 51% on Adventures 3 and 5 (70 and 46% at
    +0.4). The other stack (Frenzy Pact, Long Watch, Tax Collector,
    Insurance, Veteran Recruits, Fence) gives 56, 25 and 6%, under no
    runes: its drawbacks stack. The glass cannon row is after the trims.
    Cards that trade were tuned alone
    first (100 seeds on Adventures 3 and 5; a pact that gives capacity
    should cost about 4 points per capacity alone): Tax Collector began at
    +50% wave gold and was worth 25 points for 1 capacity, Quicksilver
    Pact at +25% attack speed for +25% Tavern prices, and starting gold
    and lives proved the bot's most sensitive numbers (Debt Pact at -40
    gold cost 14 points). A drawback-heavy set is weaker than the plain
    six-capacity set: drawbacks stack (two Tavern drawbacks in the glass
    cannon set add 60% to hero prices). The bot does not value starting
    Command (Field Marshal alone: 50 and 36% on Adventures 3 and 5): with
    room on the field it hires the dearest heroes it can at once.
    Whole schools ignore capacity and only show the ceiling: Coffers 96,
    90 and 86% (89, 83 and 59% with the 35 runes before A34), Command 99,
    97 and 92% (90, 89 and 74%), Ward 94, 95 and 44% (91, 83 and 63%; the
    new Ward cards' drawbacks stack), Pacts 2, 0 and 0% after the trims (9, 1 and 0%).
    A full starting set is worth about a tier on the easy end and nothing
    measurable on Adventure 10; six capacity (account level 9 without
    prestige) is worth about two tiers.
- **Prestige** (DEFAULT, 2026-12-12, ask A16). Once the account has cleared
  Adventure 5, it may prestige: the cleared Adventures go back to none (so
  only Adventure 1 is open again) and the account gains a prestige star,
  worth two rune capacity (and a rune at stars 1 to 5), up to five stars.
  Level, XP, heroes, runes and lifetime stats stay. The climb starts again with more points, so a run on
  Adventure 1 after a prestige plays differently from the first one. Each
  star needs a fresh clear of Adventure 5. The button asks for a second
  press.
- **Account level curve** (2026-12-12): XP for the next level is
  100 x 1.2^(level - 1) (was 1.35), so a level comes every run or two for
  the first ten levels and every three or four by level 20. At 1.35 level 15 needed 6,700 XP, about eight winning runs.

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
- **Look (heroes):** PBR since ask A58 (2026-12-13; section 2). Each hero
  keeps her glTF material (`MeshStandardMaterial`: base colour, and normal,
  metal-roughness and occlusion maps where the file has them) with a
  hero-only reflection and the hero shader in `src/render/heroes.ts`
  (details under "Hero look: PBR" below). Kaede's file carries every map;
  the other seven Meshy v2 models have a base colour texture only and read
  well under the same shader at play zoom. Enemies keep their two-tone ramp
  (no outline). Before A58 heroes were two-tone toon shading plus an ink
  outline.
- **Viewer:** with the dev server running, `/tools/meshy/view.html?id=<id>`
  shows a raw result (`cam=front|face|game`, `clip=<name>`, `shots=4`).
  `ids=a,b,...` lines several models up side by side, and `clipAt=<0 idle,
  1 attack, 2 cast>&tf=<fraction>` freezes them all on one frame of a clip;
  a frozen view stops drawing after three frames, so screenshots work on
  the preview machine's software renderer.
- **World art (overhauled 2026-12-13):** procedural map-driven terrain geometry
  (`src/render/world.ts`) upgraded asynchronously from startup procedural
  fallbacks (`src/render/procedural.ts`) to bundled 1024 px CC0 Poly Haven
  photogrammetry PBR WebP textures (`public/textures/env/{grass,road,kerb,cliff}_*.webp`,
  2.28 MB, `docs/ENV_CREDITS.md`), with world-space dual-scale anti-tiling,
  animated drifting cloud shadows on direct sunlight, damp cobblestone sheen,
  Rift scorch & Ward flagstones, bevelled zero-overlap fortress stone kerbs,
  grounded building stone plazas, 5-tier stratified basalt floating-island
  cliffs with arcane underside veins, and 14 drifting satellite islets. Living
  instanced 3D wind-swaying grass tufts & wildflowers (`src/render/foliage.ts`,
  dynamically flattened beneath occupied hero tiles), 8 CC0 photogrammetry 3D
  environment props (`public/models/env/{pine,oak,boulder,fern,ruin,lantern,fence,barrels}.glb`,
  1.89 MB, built by `tools/env/build_cc0_props.py`, placed camera-safely in
  `src/render/scenery.ts` so North/West/East woodland groves frame the map
  while the South coast stays low-profile), and a 360° twilight-Rift sky dome
  with parallax volumetric cloud decks & living particles (`src/render/atmosphere.ts`,
  respecting `prefers-reduced-motion`). A full shaderpack-style dynamic realism
  pass (`src/render/weather.ts`, `precipitation.ts`, `postfx.ts`) drives a
  continuous 5-phase living weather & sun-arc cycle (Golden Sunbreak → Highland
  Rain → Thunderstorm w/ multi-pulse sheet lightning → Highland Mist → Amber
  Sunset; press `V` or use `?weather=storm|rain|fog|sunset|sun`), pairing MSAA
  half-float HDR `UnrealBloomPass` + split-tone filmic color grading + screen-space
  crepuscular sun scatter with 3,400 wind-slanted 3D rain streaks, ground splash
  rings, volumetric diagonal 3D sun godrays, curling low woodland ground mist,
  dynamic lantern `PointLight`s & volumetric cones, `FogExp2` aerial haze, and
  mirror-wet cobblestone puddles with concentric expanding raindrop ripples and
  analytical sky/sun/lantern/lightning Fresnel reflections. Total unpacked `dist/`
  stays ~33 MB (well under the 50 MiB jam cap) at $0 spend. The spawn rift, the
  Ward and every projectile and spell remain procedural (`rift.ts`, `ward.ts`, `buildings.ts`).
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
  art (`src/ui/hud/art/key.webp`, 2560 by 1440, and `key-small.webp`) is v4
  since ask A26: Kaede in ink-brush anime before the torn magenta rift, in a
  ready stance (hand on the hilt, about to draw), a dark calm left for the
  menu. The first v4 pick was redrawn after the owner found its body and arms
  out of proportion; v5 prompts put anatomy first, with a chest-height camera
  and a simple pose. None of the owner's references were fed
  to the generator. Every item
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
  - Fourth playtest (asks A41 and A47, "go ham on SFX"): Play and Begin
    (`ui.play`, `ui.begin`); a window sound per building (`ui.openTavern`
    mugs, `ui.openArmoury` anvil, `ui.openPortal` hum); a finished hero's
    chime (`battle.ready`, no longer the placement sound); a talent ready
    to pick (`eco.talentReady`, the offer was silent); a Portal unlock
    after the wave horn (`eco.unlock`); a rare or better drop's sparkle
    over the loot sound (`eco.dropRare`); a contract's seal when signed
    (`portal.sign`, from the command); a hero stepping into the Portal on
    an expedition (`portal.depart`, no longer the bench sound). Three
    takes each, the best by `screen.py`; about 300 credits in all.
    Then each enemy's own death (`death.<enemy id>`, `deathCue` prefers it
    and falls back to the size sounds): a slime's squelch, a swarmling's
    crunch, a wisp's fading shimmer, a construct's crumbling stone, a rift
    knight's armour crash; a boss keeps `death.boss`. A hero back from an
    expedition steps out of the Portal (`portal.return`) over the reward
    sound. About 200 credits.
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
  why it varies is unknown). The v1 briefs and state stay as history
  (except Kaede's, deleted by ask A58); their
  files in `public/models` are deleted. The 2D art is redrawn from each picked
  sheet with GPT Image 2.6 (3:4, 2K, high, transparent, the sheet as the
  reference image), framed to mid-thigh, so `tools/portraits.py` places each
  head crop by hand (`HEAD_BOXES`: hats, a crown, a hammer and raised hands
  pull the automatic crop off the face).
- **Elowen, removed (2026-12-13, A58; owner: "remove elowen as a hero, her
  model sucks and all files associated with her"):** the ninth hero, an elf
  ranger model by atori (CC0, uploaded by the owner on 2026-12-12, rigged by
  Meshy, re-weighted by `tools/meshy/reweight.py`), is gone with her data,
  model, 2D art, voice, sounds, effect kit, Meshy brief, state and
  re-weight config, `tools/meshy/cover-skin.py` (made for her only) and her
  local sources in `assets-src`. The ElevenLabs ledger keeps her purchases
  as spend history. Clearing Adventure 3 no longer unlocks a hero; an old
  save that lists her loads, and the run's hero pool drops ids that have
  no hero. Git history before ask A58 keeps every file.
- **Kaede v3 (2026-12-12, owner upload; approved the same
  evening: "Kaede v3 is good, I like her", A02; replaced on 2026-12-13 by
  the PBR Kaede below, A58, when the owner asked to remove the other
  Kaedes: `kaede-v3.glb`, `kaede-v2.glb`, `tools/meshy/kaede_v3.py`, v1's
  and v2's Meshy briefs, state and turnaround sheets, and their local
  sources are deleted; git history keeps them. Kaede's 2D portrait is
  still the one cut from v2's art, `assets-src/kaede/portrait.png` and
  `tools/meshy/concepts/kaede-v2/portrait.webp`. The PBR Kaede was built
  from v3's `assets-src/kaede-v3`, which stays):** the owner made a new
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
- **Hero look: PBR, and the PBR Kaede (2026-12-13; on trial behind
  `?kaede=pbr` as ask A57, then the default for every hero by ask A58:
  "Nice I like this kaede more" and "PBR it is"; this replaces the
  cel-shading lock of section 2):** `src/render/heroes.ts` keeps each
  model's glTF PBR material (`map`, `normalMap`, `roughnessMap`,
  `metalnessMap`, `aoMap`, where the file has them), attaches a runtime
  hero-only `RoomEnvironment` PMREM `envMap` (`envMapIntensity: 0.35`,
  leaving world grass and roads untouched so metals gleam without blowing
  out the ground), balances hero PBR exposure in linear space before ACES
  (`directDiffuse * 0.62`, `indirectDiffuse * 0.48`, `directSpecular *
  0.68`, `indirectSpecular * 0.85`) with a tight cool Fresnel rim (`power
  4.5`, `strength 0.14`), enforces a `0.35` roughness floor to stop gold
  shimmer at RTS zoom, softens `normalScale` (`0.45`) and `aoMapIntensity`
  (`0.55`) on head materials, and keeps the chalk sketch of an unfinished
  hero. The PBR Kaede (`public/models/kaede-pbr.glb`, 4.46 MB) is 34,672
  triangles with normal maps baked from a 5M-triangle sculpt, WebP
  textures, a separate PBR katana and scabbard (`Blade`, `BladeSteel`,
  `BladeHilt`, `Scabbard`) and 8 clips (`Idle`, `Wave`, `Ready`, `Draw`,
  `Sheathe`, `Attack1`, `Attack2`, `Spell`); her basic attacks alternate
  `Attack1` and `Attack2`, and she draws, cuts and sheathes as v3 did. She
  was built by another session's scripts from `assets-src/kaede-v3`
  (`scripts/`, not committed). Seen in the game on 2026-12-13 (headless
  Chrome, software renderer): all eight heroes at play zoom in prep and in
  combat; frame rate on a real GPU not measured. Without Elowen and the old
  Kaedes the jam build fell from 46.8 MB to 42.4 MB.
- **Unique hero animations pass ($0, 2026-12-13):** the seven v2 Meshy heroes
  previously shared the same 4.0 s Meshy `Idle`, had only one attack clip each
  (including Juno's 7.3 s cowboy walk, Lysa's starfish cast, and Ilyra's 0.95 m
  sideways drift), and clipped/drifted off tiles. `scripts/reanimate_v2_heroes.py`
  retargets unique, grounded, strictly in-place 30 fps `Idle`, `Attack1`,
  `Attack2`, and `Cast` clips from Quaternius's CC0 Universal Animation Library
  (UAL1/UAL2), cleaned in-place optical mocap, and world-space posture layers
  directly onto each hero's existing 28-bone `mixamorig` rig while preserving
  100% of their 40k meshes and WebP textures (and shrinking all seven GLBs by
  dropping dead old buffers and constant scale tracks): Brann (`Idle_Shield_Loop`
  + sword/shield bash + `Charged_Slash`), Orrin (`Idle_Talking_Loop` + smooth
  alternating R/L storm bolts via `Spell_Simple_Enter`/`Shoot` +
  `Charged_Spell_Cast`), Juno (relaxed standing `Idle_Loop`, separate combat
  `Ready` two-handed Weaver revolver stance via 2-bone left-arm IK that smoothly
  relaxes to `Idle` after 3 s without attacking via `entry.ready` in
  `src/render/heroes.ts`, plus a baked 5.5k PBR CC0 Victorian Revolver `Revolver`
  + `RevolverMuzzle` barrel-tip anchor under `mixamorig:RightHand` with curled
  gloves so muzzle flashes, casings, tracers, and Rift Rail spawn from the real
  barrel tip and holster as her arm lowers to `Idle`), Hilde (`Sword_Idle` brawler guard +
  `Heavy_Hammer_Swing`/`Melee_Hook` + in-place `Axe_Spin_Attack`), Lysa
  (`Idle_Torch_Loop` + smooth alternating L/R dark bolts + two-stage Rift
  Collapse), Ilyra (`Idle_Lantern_Loop` + twin mirrored celestial lance sweeps +
  in-place `Charged_Spell_Cast_1`), and Aurel (dignified upright royal Sunforged
  Templar poise, upright right-hand Solar Hammer hurl & left-hand Solar Flare,
  and sky-calling Dawnbreak invocation). Verified visually via multi-frame
  Cycles renders and `three@0.187.0` GLTFLoader.

## 6. Schedule

Rewritten on 2026-12-12 after a seeded run and a balance bot pass, when the
owner closed the HUD mockups. The sim loop, account save and tiers exist;
what a player sees does not.

State on 2026-12-12: the economy systems (Command, Train, drops from
regular enemies, attack and armour types) are in the sim, the bot and the HUD (section 3.2:
"Economy in the HUD").
Early mobs take several hits (section 3.6, after the owner's "I pretty
much oneshot all mobs"), and a passive player loses Adventure 1. The tier
curve is tuned for the heroes a player has on each tier (section 3.7): the
bot wins Adventure 1 in 91% of runs, Adventure 2 in 77%, 3 in 61%, 5 in
40%, 7 in 26% and 10 in 12% with no runes (retuned after asks A17
to A23). The Builder walks and finishes heroes, who may stand on any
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
  and choosing heroes by matchup per wave never comes up. A maximum below the
  roster would make the bench a choice, but a benched hero earns no XP.
- Whether to enter the sponsor tracks. Meshy's track needs a post on X about the
  game. Each sponsor track needs the email of the owner's account there.
