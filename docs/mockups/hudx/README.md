# In-game HUD, round X: ten new directions (2026-12-14)

Owner, after rejecting forty mockups in `hud8` to `hud11`: "None are good." "I want character list top left
corner instead like in warcraft 3." "Only 05 has some creativeness in it, but no none works, give me another 10.
Lock in." Then: "dont be biased towards 05 it just had creativeness thats all ... all 10 mockups should be
different from each other, i need something that... really hits me and presents the info minimalistic but
beautifully."

Why hud8 to hud11 failed (do not repeat): one Python template stamped all ten of each round, so every frame had
the same skeleton (a column of white boxes top left, a resource strip top right, a row of buttons at the bottom)
with a different colour. They were themed after other games and used third-party game art. They looked like web
widgets laid over a screenshot, not like a game's own interface. Nobody looked at them at full size.

## What every mockup is

One file, `NN-name.html`, standalone, with its own CSS (no shared stylesheet). It draws a 1920 x 1080 stage,
scaled to fit the window (`transform: scale(min(innerWidth/1920, innerHeight/1080))`, centred, black around it).
Two states:

- **General** (default, no hash): prep phase before wave 5, nothing selected, backdrop `kit/bg/prep.webp`.
- **Hero** (`#hero`): Kaede selected, backdrop `kit/bg/hero.webp` (her range ring is drawn in it).

A small unobtrusive toggle (top centre or a corner, tiny, outside the design's own look, e.g. 11 px grey text "H
toggles state") is fine; the key H flips the hash. Renders: `node docs/mockups/hudx/render.mjs NN` writes
`renders/NN-general.png` and `renders/NN-hero.png` at 1920 x 1080.

Use only files under `kit/` (relative paths): backdrops, hero art (`heroes/<id>.webp` full body 617 x 900 with
alpha, `heroes/<id>-head.webp` 320 x 400 head and shoulders with alpha), item icons (`items/<id>.webp`), enemy
portraits (`enemies/<id>.webp`), the game's icon sprite (`icons.svg`, symbols `i-...`, paint with currentColor;
inline the `<symbol>`s you need into the page, since `<use href="file.svg#id">` does not work from file://),
Barlow fonts (`fonts/`), and the camp's textures (`tex/camp-*.webp`, the accepted "Rift light" camp: etched iron,
smoked glass, glowing lines). Textures may also be drawn in the page (SVG filters such as feTurbulence, CSS
gradients layered with noise, canvas). No network, no CDN, no third-party game art, no emoji.

## Rules the owner has set (all mockups)

- **Hero list in the top-left corner**, like Warcraft III: one entry per hero on the field, her portrait,
  level, mana, a mark when a talent waits, hotkey F1 to F6. How it looks is free.
- **Two modes.** With nothing selected the HUD is small (about 11% of the screen). Selecting a hero hides the
  general HUD (the hero list may stay) and shows her card; it may cover about a third of the screen.
- **Minimal is not flat.** Flat coloured panels and flat gradients were rejected many times. Put craft (material,
  light, texture, depth) into few elements rather than boxing everything. Edges thin, no gems, rivets, studs or
  corner plates. The frame is the dullest thing; text and icons the brightest. Text sits on something dark
  enough to read (never pure flat black): at least 7:1 for numbers.
- **Type:** Barlow (500, 600, 700) and Barlow Condensed 600 only, from `kit/fonts`. Sentence case, no letter
  spacing, no forced capitals, tabular digits. Sizes at 1920 x 1080: 44, 30, 23, 19, 16 px (no others).
- **No rarity symbols**, no emblem that is not a control or a number. Rarity may tint a name or a rim.
- **One window per system**: the Tavern sells heroes, the Armoury items, the Portal contracts. Each is a building
  on the map, so the general HUD needs only a way to reach them (key T, I, P), not their contents. Showing the
  three Tavern offers in the general HUD is allowed (round 5 did) but optional.
- **Keep the world readable.** In the backdrops: the rift is top left at x 360-560, y 0-300 (the hero list may
  cover the forest to its left, keep it off the rift where possible); the Tavern top right (x 1500-1720, y
  80-350); the Ward and its compass circle on the right (x 1420-1880, y 580-830); the Armoury bottom left (x
  180-500, y 760-1040); the Portal bottom centre (x 1110-1370, y 800-1040). Heroes stand at about Orrin (527,
  285), Lysa (1127, 220), the red-haired Hilde (1300, 290), Kaede (862, 400), Brann (1150, 480), Juno (765, 585);
  the Builder (white stick figure) at (1555, 580). Nothing large over the road's middle.
- **Original.** Not themed after another game, no copied layout of a named game.
- It must read at 1024 x 640 too (scaled down): the smallest text 16 px at 1080p.

## The data (use these numbers)

Run: The Crossroads, Adventure 3. Wave 5 of 25 is next: an elite wave (Rift Knight, 1) with 14 Rift slimes
and 8 swarmlings. Waves 6, 7: regular (slimes, wisps), wave 10 boss (Rift Tyrant). Prep phase (untimed).
Gold 145. Ward 18 / 20. Command 6 / 6 heroes on the field (next Command costs 20 gold). Contracts 2 / 5 signed.
1 talent waiting (Kaede). Speed 1x (1, 2, 3). Builder: idle.

| F | Hero | Title | Main | Attack | Level | Mana | Talent waiting |
| --- | --- | --- | --- | --- | --- | --- | --- |
| F1 | Kaede Ashwind | Blade Dancer | Agility | Light (steel) | 6 | 34 / 60 | yes (slot 2, level 4) |
| F2 | Juno Vale | Gunslinger | Agility | Piercing | 3 | 20 / 40 | no |
| F3 | Lysa Morrow | Rift Witch | Intelligence | Arcane | 3 | 55 / 90 | no |
| F4 | Brann Ironvow | Bulwark Knight | Strength | Heavy | 4 | 10 / 30 | no |
| F5 | Hilde Varr | Rift Breaker | Strength | Heavy | 3 | 18 / 35 | no |
| F6 | Orrin Vasht | Storm Scribe | Intelligence | Arcane | 3 | 70 / 80 | no |

Pad colour by level (the game's tiers): grey 1-2, green 3-5, blue 6-8, purple 9-11, orange 12-14, gold 15.

Tavern offers (key T): Aurel (Sunlance, 50 gold), Ilyra (Moon Archer, 50), Juno (Gunslinger, 30); reroll 5;
lock. Stash: 4 items (Mana Vial, Spyglass, Sage Charm, Iron Band); 1 merge ready. Armoury key I, Portal key P.
Builder key B. Start wave: Space. Menu Esc. Next three waves: 5 elite, 6, 7.

Kaede (hero state): Kaede Ashwind, Blade Dancer, rare (rarity may tint her name blue). Agility main, light
attack. Level 6 of 15, XP 380 / 600. Mana 34 / 60. Attributes: Strength 9, Agility 24, Intelligence 8. Stats:
Damage 41 (+16 from items), Attacks / s 1.32, Range 1.6, Crit 18% x1.8, Ability power 12, Stun power 4%,
Mana / s 1.4. Damage against armour: unarmoured 100%, light 125%, heavy 75%, spirit 100%, fortified 50%.
Items (6 slots): Whetstone, Whetstone, Hunting Gloves, empty x3. Talents: slots at levels 1, 4, 8, 12. Slot 1
Bleeding Edge (taken: her crits make the target bleed); slot 2 waiting (pick one of three: Flow State, Keen
Edge, Afterimage); slots 3 and 4 locked (level 8, 12). Active talent Wind Slash (5 s, 20 mana). Orders: Train
(L, 40 gold, +1 level), Move (M, 10 gold), Bench, Sell (refund 25), Focus. Wave damage so far: 1,240 (top).

## The ten directions

Each differs in how information is presented, not only in colour. Each file's notes sit in a comment at its top.

| # | File | Idea in one line |
| --- | --- | --- |
| 01 | `01-rift-light.html` | The accepted camp's language brought into the run: the HUD is light projected from the world (etched iron, smoked glass, emissive hairlines). Heroes as small light-sigils top left; the card a tilted projection. |
| 02 | `02-sumi.html` | No panels at all: ink. Brush strokes laid on the world carry the text; heroes are tall brush-cut slivers of their art; her card is her full figure bleeding in over a wash. |
| 03 | `03-medallions.html` | Jewellery: heroes as enamel and gold coins stacked top left; gold and Ward as physical objects; her card a lacquered tarot-sized card that deals out under her coin. |
| 04 | `04-letterbox.html` | Cinema: two thin film bars top and bottom hold everything as fine type; heroes a film strip in the top bar's left; selecting her grows a lower third with her art cropped wide. |
| 05 | `05-manga.html` | A manga page: heroes are angled panels with screentone and inked gutters top left; tooltips speech balloons; her card a three-panel page spread. Black, white, one hero accent. |
| 06 | `06-banners.html` | Silk: each hero a narrow pennant hanging from the top-left edge (length = XP, a thread = mana); her card is her banner unfurled into a long woven sheet. |
| 07 | `07-dial.html` | Geometry of a quarter circle: heroes on an arc hugging the top-left corner, resources on a matching arc top right, a crescent console; her card a radial wheel (items round the rim, talents as nodes). |
| 08 | `08-codex.html` | A book: a slim bound spine on the left edge with heroes as bookmark ribbons; selecting her opens a page from the spine, an illustrated leaf with her stats as a written entry. |
| 09 | `09-hairline.html` | Modern restraint: no ornament, hairlines, large numerals, frosted scrims with grain, tall angled portrait crops; beauty from typography and spacing alone. |
| 10 | `10-diegetic.html` | The world holds the info: gold on the Tavern's sign, lives on the Ward, the wave at the rift, mana on the pads; only the hero list is on the screen edge. Her card: her figure large with callouts on leader lines to her gear and stats. |
