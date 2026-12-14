# In-game HUD, round Y: ten branches of hudx 01's hero list (2026-12-14)

Owner, on round X (`docs/mockups/hudx`): "Nice job, another 10, I like the heroes on left (01), try branch off
this one."

So this round keeps **the hero list of `hudx/01-rift-light.html`** and explores everything else. Read
`docs/mockups/hudx/README.md` first: its rules, data, kit and states all still apply (the kit is shared: use
`../hudx/kit/...` paths). Then open `docs/mockups/hudx/01-rift-light.html` and its renders
(`hudx/renders/01-general.png`, `01-hero.png`) and study the list closely.

## What the owner liked (keep its anatomy in every variant)

The list, top left, over the forest and clear of the rift: a vertical hairline of light threads through six key
caps (F1 to F6); from each cap a small lit tick leads to a strip of smoked glass (darkened, blurred world behind
it) that fades out to the right; in the strip her head portrait in a small etched well with a thin rim in her
level tier's colour, her level as a lit numeral in that tier colour, her name, and her mana as a glowing hairline.
A waiting talent is a soft gold light breathing round her portrait with "Talent ready" under the name. When she is
selected her strip lights up and her tick runs hot. Start from 01's markup and CSS for the list (`.roster`, `.hp`;
copy them into your file) and keep that construction: rail, caps, ticks, fading strips, tier numerals, mana
hairlines. A variant may refine it (size, spacing, an XP hairline, a tint, small extra marks) but a viewer must
recognise it as the same list at a glance.

What varies: the material family around it, everything else on the screen (top info, the console and Start
wave, where the buildings' keys live), and above all the hero card. In hudx the owner saw ten card ideas; here
each variant tries a different card and a different arrangement of the rest, built to match the list.

## Same as hudx

One standalone file per variant, `NN-name.html`, 1920 x 1080 stage scaled to fit, states General (no hash, backdrop
`../hudx/kit/bg/prep.webp`) and Hero (`#hero`, backdrop `hero.webp`, Kaede selected). H toggles. Render with
`node docs/mockups/hudy/render.mjs NN` (writes `renders/NN-general.png`, `NN-hero.png`, and `NN-combat.png` if the
file mentions `#combat`). Barlow only at 44/30/23/19/16 px, sentence case, no rarity symbols, no gems, rivets or
studs, thin edges, text on dark enough wells (7:1 for numbers), the general HUD small (about 11%), the hero card
about a third of the screen at most, the world readable (rift, Tavern, Ward, Armoury, Portal: see the hudx README
for their boxes). Original, no third-party game art, no network.

Combat data (variant 10 only, `#combat`, backdrop `../hudx/kit/bg/combat.webp`): wave 5 at 0:19, all spawned;
alive: Rift Knight 2,606 / 2,824 HP (elite) and 3 wisps (133, 147, 147 of 147); this wave's damage: Kaede 861 (6
kills), Juno 402, Lysa 318, Orrin 270, Hilde 96, Brann 0; Kaede reached level 7 during the wave. Speed 1x, pause
(Space), 2x, 3x.

## The ten branches

| # | File | The rest of the HUD | The hero card |
| --- | --- | --- | --- |
| 01 | `01-refined.html` | 01 itself, refined: the lintel slimmer and quieter, the sill smaller; fix whatever reads as web UI | Grows out of her own strip: the strip extends right into a tall smoked-glass card under the list, tied by the rail |
| 02 | `02-one-edge.html` | Everything on the left edge: under the list, wave, gold, Ward, Command and Start wave continue down the same rail as more lit caps; the rest of the screen is world only | Slides out to the right from her strip as a wide glass leaf, level with her row |
| 03 | `03-l-rail.html` | The rail turns the corner: a horizontal hairline of light runs along the top edge threading gold, Ward, wave and contracts as lit nodes, ending top right in Start wave | Hangs from the top rail on two threads of light, a tall pane near the right |
| 04 | `04-two-corners.html` | Top-left list, bottom-right everything else as one compact block of the same smoke strips (fading left instead of right); top centre empty | Rises from the bottom-right block, the block becomes her card's footer (orders) |
| 05 | `05-ember.html` | The same list in warm light: amber hairlines, warm smoke, brass-dark wells; the world's lanterns as the palette; compact top-right readout, small bottom console | A warm card at the lower left beneath the list, her full figure in lantern light, stats in amber |
| 06 | `06-frost.html` | Pale frosted glass instead of smoke (milky blur, light edge, dark ink text where on frost, light text in small dark wells); cool, airy | A tall frosted pane on the right, her art crisp, the frost blurring the world behind |
| 07 | `07-rich-rows.html` | The rows carry more at a glance: six tiny item pips, four talent dots and the attack-type icon per hero (still compact); the rest a single top-right readout and a small Start wave | Accordion: her row expands in place into the full card (the rows below slide down), nothing else opens |
| 08 | `08-portraits.html` | Bigger rows with her head and shoulders breaking out of the strip's top edge; resources as a minimal top-centre line | Full-figure card: Kaede large at left-centre breaking out of a glass frame, stats in a narrow column beside her |
| 09 | `09-holo.html` | Projected light: the HUD's other parts are drawn as light on the ground plane in perspective near the bottom (Start wave as a glyph projected on the grass), only the list is on the screen edge | A holographic panel standing in the world beside her pad, in perspective, with scanlines |
| 10 | `10-combat.html` | Shows three states (`#combat` too): in combat the list becomes the damage meter (a damage bar and number fill each strip behind the name, ranked marks), wave packs count down top centre, pause and speed | In the 01 manner but compact; combat is the point of this one |
