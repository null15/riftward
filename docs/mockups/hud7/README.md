# Round 7 mockups: one camp, ten materials (ask A55)

Owner, 2026-12-13, after reviewing round 6 (`docs/mockups/hud6`): "I like 03 but not rune page, I like rune page
on 04, redo 10 mockups with this in mind and try make texture UI and else vary while at it. I like the record
thing also showing best clear time and such."

So the camp's way of working is now chosen: round 6's **03 Campaign map**, with round 6's **04 Runes page** (the
deck builder) in place of 03's rune tray, and 03's **Records** (each Adventure's record, its best clear time
included, pinned to its stop on the map). This round shows that one camp ten times. Each variant has its own
material (the textures of panels, buttons, wells, the map) and varies the rest as well: how the map is drawn, the
shape of the route, the markers, where the dossier sits, how the drawers and their handles look and move, how the
Runes page sits over the map. The owner's note on round 6 ("not a simple texture or color swap") was about how the
camp works; here how it works is fixed and everything about how it looks may change.

## What is fixed (every variant)

The sources: `docs/mockups/hud6/notes/c03.md` and the frames `hud6/frames/c03-*.html` with `hud6/parts/c03-map.html`
(the camp), `hud6/notes/c04.md` ("04 Runes (step 2)") and `hud6/frames/c04-04-runes.html` with
`hud6/parts/c04-base.html` (the Runes page). Renders of both are in `hud6/renders/c03-*.png` and
`hud6/renders/c04-04-runes.png`.

- **The camp is a map** of the world (The Crossroads) with the ten Adventures as stops on one road, from the Ward
  to the rift. Cleared stops (1 to 7) are marked done, the open one (8) stands out, locked ones (9, 10) are greyed
  with a lock. A click on a stop opens its **dossier** with Begin. The camp's chrome: Back (Esc), the world and its
  four numbers (field 17 x 12, road 43, hero ground 104, buildings 3), the account (level 21, Ward Marshal,
  1,260 / 3,834 XP), the Settings button (F10), a key hint (arrows pick the Adventure, Enter begins) and a legend
  (cleared 7, open 1, locked 2).
- **Dossier** (Adventure 8): enemy HP x1.62, enemies +14%, waves 25, the affixes as five pips (Adventure N draws
  N - 1, capped at 5: all five lit), the 25-wave timeline with elites (5, 15), bosses (10, 20) and the final boss
  (25), the best wave reached (20 / 25), the record (runs 2, wins 0, fastest win none yet), the hand in short
  (Runes 8 / 12) and Begin (Enter). Never which enemies come (A37). Never what a clear unlocks (A33).
- **Four sections** open over the map without leaving it: **Runes**, **Progress**, **Prestige**, **Records**,
  each with a handle and a key (2, 3, 4, 5). The map gives way so the road stays in view, and each section points
  at the road where it can (Progress rings the stop a first clear belongs to, Records pins each record to its stop,
  Prestige shows the road after a reset).
- **Runes is round 6's 04 page:** the collection on the left (a filter by school with owned counts: All 57 / 75,
  Coffers 18 / 20, Command 17 / 19, Ward 14 / 18, Pacts 8 / 18; "Owned first"; cards in a grid with cost, icon,
  name, bonus in the good colour, drawback in the bad colour; runes in the hand marked "In hand"; a locked rune dark
  with its unlock), the hand on the right ("8 runes", Clear, the capacity bar 8 / 12 with 4 free in twelve cells,
  the hand as rows sorted by school with cost, school icon, name, bonus, drawback and a remove cross; Debt Pact's
  cost reads +1 in the good colour). The frame shows the pointer on Bulwark: the card lifts with "+ Add", the hand
  previews it as a dashed row, the capacity bar stripes the two cells it would take. The Runes page has no wizard
  stepper (that was 04's); instead the chosen Adventure and Begin stay reachable on it (Enter), as 03's flag did.
- **Records** (the owner's pick): every stop on the map carries its record: wins of runs, and the best clear time
  (fastest win, `ladder[].fastestWin` in seconds: 965 is 16:05) or the best wave when not yet won ("0 / 2 won, best
  20 / 25"), "No runs" on 9 and 10. Beside the map: the lifetime numbers (runs 32 with 15 won, 47%; waves 626, best
  25; kills 28,433, best run 1,336; damage 14.5M; gold earned 58.2K; leaks 373; levels trained 120; items 288 with
  129 merged; contracts 154 with 30 failed; time played 7 h 33 m), the heroes table (runs, wins, kills, damage,
  MVPs) and the recent runs (Adventure, result, kills, gold, time, top heroes). "And such": the best clear time is
  shown wherever a record is, and every variant may add more of what the data holds (best wave, kills, leaks and
  time of a run, per-hero best level).
- **Progress, Prestige, Settings** hold what round 6's README lists ("What every concept must hold"): level 21,
  title, XP, every level's rewards, each first clear's rewards and the next capacity (level 24), title (level 25)
  and hero; the five stars, what prestige needs (clear Adventure 5), gives, resets and keeps; Master, Music, Effects,
  Voices, Mute (M), Frame rate (F2) and the ten controls (Settings also opens over the battlefield in a run).
- **Keys:** Esc goes back, Enter begins from wherever Begin is shown, arrows pick the Adventure, 2 to 5 open the
  sections, F10 Settings.

## The ten variants

Each line names the material and the other things that vary. Each variant's notes (`notes/vNN.md`) say the rest.

| # | Material | Map and markers | Dossier | Sections and their handles | Runes page | Record pins |
| --- | --- | --- | --- | --- | --- | --- |
| v01 | Graphite, the game's current skin (the control: round 6's 03 with 04's Runes, nothing else changed) | 03's relief map, discs | popover hanging from the stop | drawers from four edges, edge tabs | a sheet rising from the bottom, the map's strip with the chosen stop and Begin above it | 03's labels |
| v02 | War table: oiled walnut, tooled leather, brass rivets, stitched seams | a painted cloth map pinned to the table, tilted in perspective; carved wooden tokens with pennants | a leather card docked at the right | leather ledgers; brass-studded leather tabs | the deck laid out on the table, the hand as a ledger page | paper tags tied on with string |
| v03 | Cartographer's blueprint: cyanotype paper, drafting vellum, pencil grain, masking tape | white linework on Prussian blue (contours, hatching); drafted circles with tick marks | a vellum sheet clipped above the stop | vellum overlays; taped index tabs | a drafting sheet with a title block holding the capacity | engineering callouts on leader lines |
| v04 | Slate and chalk in a wooden frame | the map drawn in coloured chalk on slate, smudged; chalk circles | a slate tablet hanging from a cord | slate tablets sliding in; wooden pegs as handles | slate tiles; the hand written on the board's right with the capacity as boxes | chalk tallies and times |
| v05 | Navigator's table: brushed brass, engraved steel, glass, dark felt | the map under glass with a compass rose; brass pins | a round brass loupe over the stop | brass-framed glass panels; engraved knobs | brass card cases; the capacity as a gauge | engraved plates |
| v06 | Frosted acrylic over a dusk map: milky panels, soft light, rounded, airy | a clean topographic vector map; glowing beads | a bottom sheet | floating cards with margins, not tied to edges; a pill dock | a large floating window, the map blurred behind | glass chips |
| v07 | Carved stone: granite slabs, chiselled bevels, inlaid green stone | a stone relief lit from the side; the road inlaid; gems for stops | a stele rising under the stop | slabs sliding out; carved handles | carved tiles, engraved labels | plaques beside the stops |
| v08 | Woven cloth: indigo linen, embroidery, running stitch, ochre and teal thread | an embroidered tapestry, a stitched road, knotted stops | a banner unrolled from a rod | cloth panels; ribbon bookmarks hanging from the top | woven patches; the hand on a sewn list | sewn labels |
| v09 | Watercolour atlas, a light UI: cool white cold-press paper, ink lines, washes | a painted map, a new road shape; ink rings with washes | a paper card at the left | deckled paper sheets; paper tabs | paper cards with washes, dark ink text | handwritten-style notes set in Barlow beside the stops |
| v10 | Rift light at night: etched iron, smoked obsidian glass, glowing lines | the map projected as light on an iron table, tilted, contour wireframe; light pillars | a projected panel beside the pillar | projected panels; etched sigil handles | glass tiles with etched edges | floating tags |

Never in any variant: the key art (`key.webp`) or Kaede as a featured picture; a red moon, crows, masks or pagodas;
a red, black and cream palette (round 6's c04 look is fine). Heroes appear only as the game's own portraits
(`hud:art/<id>-head.webp`) in tables and runs.

## Rules for the frames

- Six frames per variant, 1920 x 1080: `frames/vNN-02-settings.html`, `vNN-03-adventure.html`, `vNN-04-runes.html`,
  `vNN-06-progress.html`, `vNN-07-prestige.html`, `vNN-08-records.html`. The same states as round 6's 03: Settings
  drags Master to 80; Adventure has 8 chosen and the pointer on locked 9; Runes hovers Bulwark; Progress, Prestige
  and Records each have their section out.
- A variant owns `frames/vNN-*`, `parts/vNN-*`, `notes/vNN.md`, `tex/vNN-*` and its texture script `tex/vNN.py`
  (numpy and PIL, drawn from noise and geometry, no reference pixels, writes only `tex/vNN-*.webp`). It does not
  change `build.py`, `kit.css`, `icons.svg`, `parts/data.html` or another variant's files; its own skin is a part
  that overrides kit.css's variables and classes inside its frames.
- Data: `parts/data.html` (`window.D`, from `data.json`, made by `dump.mjs` through the game's own rules: a level 21
  account, one prestige star, Adventure 7 cleared, 32 runs, 8 runes equipped). Quote its names and numbers; invent
  no rune, hero, title, affix or number.
- Type, enforced by `build.py` (the owner's ask A35): Barlow and Barlow Condensed only, sizes 16, 19, 23, 30 and
  44 px, no tracking or forced capitals, no dot separators, numbers (`.num`) at 19 px or more, no wrapped or clipped
  labels. Every fill is a texture (a box with a colour or gradient and no `url()` fails). The material changes;
  the type system does not.
- Short, number-first text (A28). No blurbs.

Build: `python3 docs/mockups/hud7/build.py v03-` builds one variant's frames into `out/` and `renders/`, runs the
checks and fails on any problem. With no argument it builds all and writes `renders/all.jpg`.

## Files

`build.py`, `kit.css`, `icons.svg`, `textures.py`, `fonts/`, `data.json` and `dump.mjs` are round 6's, copied;
`tex/` holds round 5's graphite and gunmetal textures and each variant's own, baked by its `tex/vNN.py`
(v01 uses the graphite set and has none). `renders/all.jpg` shows every frame.
