# Portraits v3, title key art and item icons (A24, A25, A13)

Written 2026-12-12 by the 2D art stream. The lead turns this into DESIGN.md
section 5.

## 1. Why three portraits work and five do not

The owner kept Juno, Kaede and Lysa and crossed out Brann, Orrin, Ilyra,
Aurel and Hilde ("The 2D texture aside of 3 still looks slop", A24). All
eight were drawn the same day, by the same model, at the same settings, and
the Style paragraph of every v2 prompt is word for word the same ("crisp
TV-anime key-frame character art, clean dark brown line art with varied line
weight, flat colour fills, hard-edged two-tone cel shadows ..."). So the line
and the shading recipe are not what split them. Looked at side by side
(figures, faces at full size, head crops at 64 and 96 px), the split comes
from pose, expression, values and gimmicks:

| | Kept: Juno, Kaede, Lysa | Crossed out: Brann, Orrin, Ilyra, Aurel, Hilde |
| --- | --- | --- |
| Pose | Torso turned and twisted, weight on one hip. One hand comes up to the head and frames the face (Juno tips her hat, Lysa holds a vial at her cheek, Kaede's hand at her collar), so the eye lands on the face. | Torsos square to the viewer and close to symmetric (Ilyra, Aurel and Brann nearly front-on). The hands do stock gestures far from the face: a fist on the chest (Brann), a palm on the chest (Aurel), a limp open palm (Ilyra), a V sign (Orrin). |
| Expression | Asymmetric and specific: Juno's smirk with a lowered lid, Lysa's head tilt and mischievous smile, Kaede's level cool look. Each says who she is. | Either blank (Ilyra "calm, faint smile", Aurel "serene smile": a mannequin face) or the same stock open-mouth toothy grin (Brann, Hilde). The prompt words "calm", "serene", "bold grin" and "fierce grin" produced exactly those. |
| Value | Each has a dark mass by the face: Kaede's black hair, Lysa's navy hair and hat, Juno's hat brim shadow and dark skin. The face is the brightest, sharpest spot. | Ilyra is white hair on white armour on cyan, Aurel gold hair on gold armour on gold crown, Orrin silver hair on pale skin. No dark anchor, so at 64 px the face melts into the costume. Brann's grey steel and beige quilting are mid-grey noise. |
| Silhouette | A big readable shape breaks the outline near the head: the hat brims, Kaede's flying ponytail. | The silhouette is the costume's blocky outline. Aurel's sun-ray fan and Hilde's hammer head are the biggest shapes and both pull the eye off the face. |
| Clutter | Detail sits in a few places (Juno's belts, Lysa's lacing) and the rest is flat colour. | Surface noise everywhere: Brann's quilted mesh and rivets, Hilde's straps, studs and fur, Aurel's engraving on every plate, Orrin's book, chain, quill case and bolts. |
| Gimmicks | None. Props are the character's own and are held. | Floating clip-art effects pasted beside the figure: Ilyra's star, Orrin's lightning bolt and lightning-shaped doodle. They read as stickers. |
| Faces | Adult faces with defined jaws and sharp, detailed eyes. | Brann's face reads as a teenage boy; Hilde's grin is manic; Ilyra's and Aurel's are the generic default face. |
| Line | Same recipe, but it reads, because dark shapes sit beside light ones. | Same recipe; on pale or gold costumes the thin brown line nearly vanishes, so the figure looks soft and airbrushed even though it is not. |

So the redraw fixes causes, not symptoms:

1. **Pose with attitude:** a clear twist (shoulders one way, hips the other),
   an eye-level camera with the head turned three-quarters and tilted, and
   one hand doing the hero's own action near her face or upper body, so the
   hand frames the face. (The plan first said a slightly low camera; Aurel's
   first take showed that it gives a straight-on, symmetric face, so the
   other four were drawn at eye level. Section 5.)
2. **A specific, asymmetric expression** for each hero, written as what she
   is thinking, never "calm", "serene" or "grin" alone.
3. **A dark value anchor by the face** and darker, cooler shadow shapes, most
   of all for the pale (Ilyra) and gold (Aurel) heroes.
4. **No floating effects.** Magic is attached to a hand or a prop.
5. **Fewer, bigger shapes:** detail only where it says something; large flat
   areas elsewhere.
6. **Bolder ink:** a thick dark outer contour and thinner inner lines, so the
   figure holds at 64 px. This is the only style change, and a small one, so
   the five still sit with Juno, Kaede and Lysa as one set.

## 2. Budget

The account had 11,461 ElevenLabs credits left of 40,000 this month (reset
after the jam). The lead asked for about 20% of the month (8,000) to stay in
reserve, so this whole job may spend about 3,460. Estimates on the v3 flow
("Riftward art v3"), GPT Image 2.6 Sunburst, per image:

| Settings | Credits |
| --- | --- |
| 3:4, 2K, high, transparent (the v2 portraits) | 497 |
| 3:4, 2K, high, opaque | 423 |
| 3:4, 2K, medium, transparent | 352 |
| 3:4, 1K, high, transparent | 237 |
| 3:4, 1K, medium, transparent | 199 |
| 16:9, 2K, high, opaque | 275 |

At 2K transparent the budget buys seven pictures, so the portraits are drawn
at 1K, high, transparent, and the key art at 16:9 2K opaque. With the
turnaround sheet wired in as the reference, a 1K portrait costs 312, not
237; the key art with two references costs 424, and each icon sheet 275.
The estimates matched the charges every time. That leaves one take per
hero and one or two retakes, not the two takes per hero first planned, so
each prompt was revised after the first take (Aurel) before the other four
were drawn. What was spent, take by take, is in section 5.

## 3. Title key art (A25)

`src/ui/hud/art/key.webp` (2560 x 1440, 450 KB) and `key-small.webp`
(1280 x 720, 165 KB). Kaede mid draw-cut, from the head to the waist: the
katana sweeps up across her body from her hip, a teal slash trail behind it,
amber eyes locked on the viewer with a small dangerous smile. Bold ink,
flat colour fields, halftone dot screens in the teal background. The left of
the picture is a flat graphite field (`#162029`) with a few faint teal speed
lines, for the title and menu.

- **Direction only from the owner's reference.** Nothing of that card game
  was fed to the generator; the references were our own Kaede sheet and
  portrait. Its palette (red, black, cream), its star motif and its layout
  are not used: the prompt forbids stars and large red, black or cream
  fields, and asks for graphite and teal with amber-gold as the one warm
  accent (eyes, embroidery, guard, the glint). Her crimson sash, scabbard,
  hair cord and tassel stay, because they are part of her model; measured,
  saturated crimson covers 4.0% of the frame. That is a second warm accent
  against the brief's "one warm accent": the sash is the only large patch
  (lower middle). It was left as drawn rather than recoloured off her model.
- **Prompt:** in the "Title key art" node of the flow "Riftward art v3",
  quoted in full below. GPT Image 2.6 Sunburst, 16:9, 2K, high, opaque, the
  Kaede v2 sheet and her v2 portrait wired as references. One take
  (generation `kBazQIoIxsffeb37dn1c`, 424 credits), kept.
- **Calm area.** As drawn, the left 32% was empty but her fist and the hilt
  reached 46% of the width. `tools/art/keyart.py --shift 180` moves the
  picture 180 source pixels right and widens the graphite field, fading
  the old left edge in over 160 px. The cost is at the right edge: the
  blade's tip and its white-gold glint, the end of her left sleeve and some
  hair are cut off, so the blade now runs out of the frame. Now the hilt's
  pommel ends at 40%; with
  `object-fit: cover` anchored right, the clear band is the left 40% at
  16:9 and wider screens, and the left 34% at 1024x640, where the hilt and
  the sleeve edge sit at 34% to 40% of the width, in the lower middle
  (`tools/art/sheets/key-crop-1024x640.webp`). `--shift 0` keeps the blade
  tip and the glint, with the pommel at 32% and her fist reaching 46%. Her
  face, hands and blade sit
  in the middle three quarters of the height, so the 3440x1440 crop keeps
  all of them (`key-crop-3440x1440.webp`).
- **Encoding:** Lanczos 2048 to 2560 plus a light unsharp mask, WebP
  quality 88. The halftone dots hold up at 100% with no moire.
- **For the lead:** `kit.tsx` globs `./art/*.webp`, so `figureUrls()` now
  also returns `key.webp` and `key-small.webp`, and the MVP screen
  (`Moments.tsx`) would decode them with the hero figures. Seen in the dev
  build: both files (630 KB together) are fetched shortly after Play is
  pressed. The same glob is on `main`. Filter `key` out there, or move the
  files when wiring them.

Prompt:

> Title-screen key art for an original anime hero tower-defense game, a wide 16:9 poster. The two reference images show our own original character, Kaede Ashwind, a blade dancer: a turnaround sheet and her official portrait. Draw her exactly to that design.
>
> Look: a bold graphic poster in a modern anime style. Confident thick ink linework with tapered strokes, flat graphic colour fields, hard-edged cel shadows, and shading and background gradients made of printed halftone dot screens. Strong, simple shapes and big contrast. Not painterly, not airbrushed, no blur, no bloom.
>
> Composition: the right 60% of the picture is a dramatic close-up of Kaede, framed from the top of her head to her waist, seen from a slightly low angle, leaning into the cut. She is in the middle of a draw-cut: her right hand has just whipped the katana out of the scabbard at her left hip in one fast diagonal slash, the blade sweeping up from her hip toward the upper right corner, its edge catching a hard white glint; her left hand still holds the scabbard mouth at her hip, thumb by the guard. Her high ponytail and the wide sleeves of her jacket whip with the motion. Her face, turned to the viewer: amber eyes narrowed and locked on the viewer, a cool, focused look, one corner of her mouth slightly lifted, dangerous and calm. A crisp curved slash trail of flat teal light follows the blade. Her face, her hands and the blade all sit inside the middle three-quarters of the picture's height, nothing important near the top or bottom edges or the right edge.
>
> The left 40% is calm and empty, kept for the game's title and menu: a flat deep graphite field with a soft teal halftone dot gradient fading in from the right, a few faint diagonal speed lines at most. No figure parts, no text.
>
> Palette: deep graphite and blue-black greys, dark teal and bright teal, off-white highlights, and one warm accent only: amber-gold, used for her eyes, the gold embroidery, the katana's guard and the glint. Her black hair is drawn in deep blue-graphite with teal highlights. The dark red scabbard and her crimson sash stay small. No large red, black or cream fields.
>
> Her design, exactly as in the references: glossy black hair in a high ponytail tied with a red cord and a small silver wind-chime hairpin, side bangs that frame the face; a jade-green cropped jacket with a layered white collar, wide sleeves ending at the elbow and gold wind-swirl embroidery on the hems; a jade and gold lamellar guard on her left shoulder; black fingerless arm guards; a katana with a white cord-wrapped hilt and a dark red lacquered scabbard. She is an adult woman and fully dressed.
>
> Constraints: no text, no letters, no logo, no frame, no border, no signature, no watermark, no second character, no stars, no star shapes.

## 4. Item icons (A13)

`src/ui/hud/items/<itemId>.webp`: one square painted icon per item in
`src/data/items.ts` (26), 128 px, 3.7 to 7.2 KB each (145 KB in all).
`src/ui/hud/items/index.ts` exports `ITEM_ICONS`, a `Record<string, string>`
from item id to the file's URL (Vite `import.meta.glob` with `?url`), and
`index.test.ts` checks that every item has exactly one icon and nothing
else does, that each is 128 x 128 and under 15 KB.

- **The idea from Azeroth Survivors 3** (`addon/AS3/Bag.lua`, read only):
  a square painted icon inside a frame drawn in the rarity's colour. No code
  or art was copied. Here the icon has no frame of its own; the HUD draws
  it in CSS. AS3's rarity colours, for reference: Common white, Uncommon
  `#1fff00`, Rare `#0070dd`, Epic `#a335ee`, Legendary `#ff8000`.
- **Style:** a hand-painted fantasy RPG inventory icon. One object centred
  at about 80% of the tile, a slight three-quarter angle, a bold dark
  outline, a warm key light from the top left and a teal rim light on the
  right, on its own dark vignette that glows in the object's own colour.
  Every icon reads at 40 px (`tools/art/sheets/icons.webp` shows each at
  128 px and at 40 px in its rarity frame).
- **How:** two grid sheets from GPT Image 2.6 Sunburst (16:9, 2K, high,
  opaque, 275 credits each), the same style paragraph in both, so they
  match. Sheet A asked for 28 tiles (26 items and two spare designs); the
  model drew 27, dropping the mana vial, and made the tiles uneven. Sheet B
  (8 tiles) drew the mana vial and new designs for six icons that were weak
  or alike at 40 px: the whetstone (a grey block, low contrast), the
  serrated blade (thin), the farsight lens and the hunter's sigil (two
  round gold discs), the Titan's girdle (read as a bracelet) and
  Worldsplitter (too plain for a legendary). B's versions won all seven.
  `tools/art/icons.json` records which tile is which item;
  `python3 -I tools/art/icons.py --src /root/.local/share/riftward/art-src/icons`
  finds the tiles by their black gutters, pads each to a square with its own
  border colour (so nothing is cut off) and writes the WebP files.
- **Sheets** (outside the repo): `sheetA-VDHL0hdqyTqzPIgmY82O.png`,
  `sheetB-QbWY41qqvT45LOdxJxV5.png` in `/root/.local/share/riftward/art-src/icons`.
- **For the lead:** on `main` (8b277cd), items still show a glyph chosen
  by their first stat (`itemIcon()` in `src/app/describe.ts`, the `icon`
  field of the snapshot). Nothing reads `ITEM_ICONS` yet. Wiring it means
  passing the item id (or the URL from `ITEM_ICONS[def.id]`) to the slot
  that draws the rarity frame. That is outside this stream's paths. This
  branch merges into `main` without conflicts (checked with
  `git merge-tree`).

Sheet A prompt:

> A sprite sheet of 28 inventory item icons for an original fantasy hero tower-defense game, arranged in an exact grid of 7 columns and 4 rows of equal square tiles that fill the whole image, separated by thin straight pure black gutters. Every tile holds exactly one item and nothing else.
>
> Icon style, the same for all 28 so they read as one set: a hand-painted fantasy RPG inventory icon. One object, centred, filling about 80% of its tile, seen at a slight three-quarter angle, with a bold, clean dark outline and big simple readable shapes so it reads at 40 pixels. Lit from the top left by a warm key light with a crisp highlight, a cool teal rim light on the right edge, rich saturated colour, crisp painted edges, no blur. Each tile has its own dark vignette background: near-black graphite at the edges and corners, rising to a soft glow in the item's own main colour right behind the object. No frame, no border, no bevel, no text, no letters, no numbers, no watermark.
>
> Tiles, left to right, top to bottom:
> Row 1: 1. a heavy dark iron ring band with rivets; 2. a silver anklet chain with three small white feather charms; 3. a small carved jade amulet on a leather cord, a blue rune glowing in its centre; 4. a grey whetstone block with a few bright orange sparks flying off one end; 5. a pair of brown leather archer's gloves with a red wrist strap; 6. a brass spyglass, extended, with a leather grip; 7. a small round glass vial of glowing blue mana liquid with a cork.
> Row 2: 8. a huge iron gauntlet with knuckle spikes and green-grey leather; 9. a pair of light green leather boots with small white wings at the ankles; 10. a thick dark blue book with a gold eight-pointed star on the cover and gold corners; 11. a short dagger with a long jagged serrated steel edge and a black grip; 12. a round monocle lens in an ornate gold rim, the glass glowing pale gold; 13. a tall violet faceted crystal in a small silver claw stand; 14. a copper coil spring crackling with violet-blue lightning.
> Row 3: 15. a straight sword blade sheathed in jagged pale blue ice and frost; 16. a glowing orange-red ember stone shaped like a heart, small flames licking its top; 17. a heavy war maul with a square grey stone head bound in iron bands; 18. a round bronze medallion engraved with an arrowhead over a target ring; 19. a curved sword with a dark violet blade split by a glowing magenta crack; 20. the top of a golden staff crowned by a ring of nine small blazing suns; 21. a massive wide leather belt with a huge golden buckle.
> Row 4: 22. a hooded dark teal cloak whose edges fade into ghostly mist; 23. a small round war drum of hide and wood, painted with a red band, two drumsticks crossed on it; 24. a massive greatsword cracked down its blade with molten orange light; 25. a dark crystal heart with a swirling magenta rift glowing inside; 26. a golden crown with four tall points and a teal compass gem at its front; 27. a small round jade charm carved with a spiral, on a blue cord; 28. a bronze disc sigil engraved with a hawk's eye and crossed arrows.

Sheet B prompt: the same first two paragraphs for "8 inventory item icons ...
4 columns and 2 rows of equal tiles", then:

> Row 1: 1. a small round-bellied glass flask of glowing bright blue mana liquid, a cork stopper and a leather tie at the neck; 2. a slim corked glass vial of glowing bright blue liquid with a silver cap, standing upright; 3. a dark slate whetstone with a short steel blade being drawn along it, bright orange sparks flying; 4. a colossal ornate greatsword, its broad blade split down the middle by a glowing molten-orange fissure, a heavy gold crossguard.
> Row 2: 5. a curved short sword with a saw-toothed edge and a red-wrapped grip; 6. an ornate brass eyepiece lens with a glowing golden eye shape in the glass; 7. a bronze emblem shaped like a hawk's head with two crossed arrows behind it; 8. a massive armoured war belt of overlapping iron plates with a large golden lion-head buckle.

## 5. Portraits v3 (A24)

Brann, Orrin, Ilyra, Aurel and Hilde are redrawn. Juno, Kaede and Lysa are
kept as they were, and Elowen (not judged) is untouched. The HUD files keep
their names and sizes (`src/ui/hud/art/<id>.webp`, the figure at 900 px
tall, and `<id>-head.webp`, 320 x 400), so nothing that uses them changes.

- **Sheets:** `tools/art/sheets/portraits-v3-compare.webp` shows each of the
  five, old beside new, with the head crop at 160, 96 and 64 px.
  `tools/art/sheets/portraits-v3-set.webp` shows all nine in a row.
- **Model and settings:** GPT Image 2.6 Sunburst, 3:4, 1K (768 x 1024), high,
  transparent, with the hero's v2 turnaround sheet wired in as the reference
  image, one take per run (312 credits). The v2 portraits were drawn at 2K.
  At 1K the 900 px figure is cut from a 1024 px source. The head crop is
  scaled up to 320 x 400: by 1.15 for Brann, Orrin and Hilde (278 x 348 px
  of source), 1.19 for Ilyra (270 x 338) and 1.26 for Aurel (254 x 317).
  At the sizes the HUD shows a medal (about 56 px in the Tavern, up to 96
  px) this does not show. Faces and hands were also checked at 100% in the
  900 px figures beside Kaede's (cut from 2K): the line is as crisp and no
  hand is malformed. Alpha tops out at 253 to 254, as in the v2 set. All
  five were checked over dark, mid-grey and cream backgrounds: no fringe,
  no holes.
- **Seen in the running HUD** (dev build, preview at 1280 x 800): the title
  line-up (Brann and Orrin beside Juno, Kaede and Lysa) and the Tavern
  window (Brann's medal beside Lysa's and Juno's). They sit as one set. The
  other three were checked only on the contact sheets, not in the HUD.
- **Against the turnaround sheets** (front view beside the take): outfit,
  hair, colours and props match, including the sides. Brann's scar is on
  her left cheek and her scabbard at her left hip. Hilde's shaved side is
  her left. Aurel's red gems are on the circlet, the breastplate and the
  crossguard. Orrin's quill case is at her left hip. Three deviations:
  - Orrin holds the tome open in her hand, and it no longer clearly hangs
    on its chain.
  - Ilyra's javelin of light is not on her sheet. It is her attack, drawn
    as a held prop.
  - Brann's sleeves are plain cloth, not the sheet's quilting, as the
    prompt asked (less clutter).
- **Prompts:** every prompt, word for word, is in
  `tools/meshy/concepts/<id>-v2/prompt.md` under "Portrait v3". That
  includes the two first takes that were not used (Ilyra, Aurel). The
  picked source is beside it as `portrait-v3.webp`. The originals (PNG)
  are in `/root/.local/share/riftward/art-src/portraits/`, outside the
  repo.
- **Re-cutting:** `tools/portraits.py` reads `assets-src/<id>/portrait.png`,
  which is not in git. In any other checkout that file is still the v2
  portrait. Running the script there would overwrite the new art with a v2
  cut through the new head boxes. To re-cut, copy the v3 source in first.
  For example, convert `tools/meshy/concepts/<id>-v2/portrait-v3.webp` to
  PNG as `assets-src/<id>/portrait.png`. Name the heroes explicitly; never
  run the script with no ids.
- **What the prompts share:** the v2 design paragraph (the sheet's outfit,
  hair, colours and props), then six changes from section 1:
  - "An eye-level camera. Her head is turned three-quarters and tilted a
    little, never a straight-on frontal face."
  - "The top of her hair is the highest point of the picture; nothing reaches
    higher, and nothing sticks out far to the sides". This keeps the head
    crop on the face.
  - a twist through the shoulders and hips;
  - one hand doing something of her own near the face;
  - the expression written as what she is thinking;
  - a "Colour and value" paragraph that puts a dark mass under the face and
    asks for cooler shadows on pale and gold surfaces.

  In the style paragraph, "clean dark brown line art with varied line
  weight" became "a thick outer contour around the whole figure and
  thinner, tapered inner lines". It also adds "Big, simple shapes; detail
  only where it says something". The constraints add "nothing floating".
- **What changed, honestly:** pose, gesture, expression and the loss of the
  floating effects changed a lot. The line is only a little heavier than in
  v2: the model draws much the same line whatever the prompt says. The set
  still reads as one with Juno, Kaede and Lysa. The dark value anchor only
  half landed. In greyscale 64 px medals, the 10th percentile of the
  figure's values is:

  | Hero | v2 | v3 |
  | --- | --- | --- |
  | Ilyra | 104 | 85 |
  | Aurel | 91 | 68 |
  | Kaede (kept) | | 26 |
  | Lysa (kept) | | 35 |
  | Juno (kept) | | 50 |

  The value spread (90th minus 10th percentile) of Ilyra and Aurel now
  beats Juno's (142 and 138 against 125). Still, they are the palest
  medals: the model keeps to the costume's own colours (white, gold) and
  will not put a truly dark mass by the face. Their faces now read through
  the expression and the hand by the face, not through value. Fixing the
  value fully would need a design change (a dark cape or hair), which is
  out of scope for a redraw.

| Hero | Generation | Pose and expression | Head box |
| --- | --- | --- | --- |
| Brann | `oe5HypzmHZIQXXHRomTb` | Shield lowered at her side; flicks her nose with her thumb, a brawler's gesture; one eyebrow up, a closed-lip grin; the scar shows. Reads as an adult woman now, not a boy. | (0.46, 0.0, 0.34) |
| Orrin | `gkK025OGIIK1EAZBQrnQ` | Pushes her spectacles up with one finger (a glint on one lens); the tome open in her other hand with violet lightning rising out of its pages, attached to the book; a sly half-smile over the rims. | (0.50, 0.0, 0.34) |
| Ilyra | `scoFSdMkSnbmenpxTpXg` | A two-finger salute at the star on her circlet; the light javelin held low at her side; one eye narrowed, a cool smirk. | (0.52, 0.04, 0.33): starts below the top of the bun, so the face is not pushed to the bottom of the medal |
| Aurel | `NgJHINcuyibyVLD3J4rX` | Sword resting on her shoulder, a hand on her hip; head three-quarters, chin up, one eyebrow higher, a crooked closed smile. | (0.47, 0.04, 0.31): trims the top of the sun rays, so the face fills more of the medal |
| Hilde | `YXb6UQdO8PecQc3ZLiMK` | Hammer resting on her shoulder; beckons with her free hand ("come on"); half-lidded eyes, a lopsided grin; freckles and the shaved side clear. | (0.52, 0.0, 0.34) |

Head boxes are `HEAD_BOXES` in `tools/portraits.py`: (centre x, top,
height) as fractions of the source picture. Each medal was looked at, at 96
and 64 px, beside Juno's, Kaede's and Lysa's.

How it went:

1. **Ilyra first, on the plan's prompt (slightly low camera, javelin raised
   above her shoulder).** Generation `4wVimbXVDCvYLKbdj14l` never finished.
   It sat in "generating" for over half an hour, though 312 credits were
   charged. It was not run again as it was.
2. **Aurel as a second pilot.** Generation `R8e0KB3V4yqozJ2vnm0r` was bolder
   than v2, but the low camera gave a straight-on, symmetric face with a
   smug closed mouth. It was not kept. From this take came the eye-level,
   three-quarter line and the "highest point" line.
3. **Brann, Orrin and Hilde on the revised prompts.** One take each, all
   three kept.
4. **Ilyra on a revised prompt.** The javelin moved low, a salute was added,
   and the camera went to eye level. One take, kept.
5. **Aurel retaken on the revised prompt.** Kept. It is clearly better than
   her first take, though her head is still a little small in the figure.

Credits for the whole job (A24, A25 and A13), at the estimates, which
matched what was charged:

| Item | Credits |
| --- | --- |
| Ilyra, first take (never finished) | 312 |
| Item icons, sheet A | 275 |
| Title key art | 424 |
| Item icons, sheet B | 275 |
| Aurel, first take (not kept) | 312 |
| Brann, Orrin, Hilde | 936 |
| Ilyra, revised | 312 |
| Aurel, retake | 312 |
| **Total** | **3,158** |

Usage went from 28,539 to 31,697 of 40,000. That leaves 8,303 credits
(20.8% of the month), above the 8,000 reserve.

## 4. Title key art v4 (A26)

The owner asked for a new, more striking title in the energy of two
references (an ink-brush title and a set of numbered relic cards). Neither
reference was uploaded or described to the generator by its content; the
prompt describes Riftward's own scene.

- **Flow:** "Riftward art v3" (`X0wq1LZGyRLIlZjn6lSS`). Node
  `C9bup8mZ1ZwpxfLScCQC`, GPT Image 2.6 with Kaede's turnaround sheet and v2
  portrait as references, 16:9 2K: Kaede low angle, katana drawn, the torn
  rift behind her, the spire of the Ward far right, ink-brush texture, an
  empty dark left. Two takes, generations `rJYII6hYbYTLQ3Qi3FyO` (A) and
  `Otp42onJNAYJfZLElnkI` (B), 424 credits each. B was picked.
- **Arm fix:** the owner: "looks cool but arm looks off, anatomically not
  correct" (her right upper arm came out of the sleeve at her waist). B was
  uploaded (asset `mym6bMiFQTmIVEifpLlN`) and edited in node
  `FndPRu47QlZGCDJLeQZv` (GPT Image 2.6, 16:9 2K, high) with a prompt that
  fixes only that arm: from the shoulder through the wide sleeve, the elbow
  below its hem, the forearm to the same hilt. Two takes, 350 credits each:
  `lbtlcPuqCq1Qciu9OGdL` (C, shipped: the arm runs from the shoulder through
  the sleeve without a break) and `vQDg2QZtUlwaPkg4kcJU`.
- **Rejected:** the owner on C: "her body is not proportionally correct,
  impossible to look like that, arm placement and more". The low angle, the
  look back over the shoulder and the wind-braced twist were the cause.
- **v5:** two new nodes with an anatomy paragraph first (adult proportions
  about 7.5 heads, a full torso, both arms from the shoulders with equal
  upper arm and forearm and visible elbows, sleeves hanging from the
  shoulders), a chest-height camera and a normal lens, and a simple pose
  turned toward the menu. `8TyMkiAbXxidpTa66jG4` (ready stance: right hand
  on the hilt, left hand on the scabbard below the guard) gave
  `CN9x4bmx8JyDz6hVO5qv` (shipped) and `Ux15ujmv5H1nIxcrcWJP`;
  `9OWnA6ATMxtetv4AOTT4` (blade on her shoulder) gave `11lVUpjMTii38cj31RqX`
  and `VfmcBXNl0NUNuwubVkte`. 424 credits each.
- **Encode:** `python3 -I tools/art/keyart.py a1.png` (no shift): 534 KB and
  166 KB. A26 art spent 3,244 credits in all.
- **Type:** Marcellus SC (OFL), the Latin woff2 file from Fontsource, its
  licence beside it in `src/ui/hud/fonts`. Permanent Marker was dropped in
  A30 for the painted wordmark.

### A30: aura and wordmark (2026-12-12)

- **Owner:** "background does not look sick enough that aura feel and the UI
  to the left looks too cartoonish".
- **Aura:** an edit of the shipped v5 take (node `dvTeHlwLadqgpBC2SzKb`,
  GPT Image 2.6 edit, 350 credits a take) that keeps the woman, her pose and
  clothes exactly and adds a magenta and violet spirit aura with lightning,
  a white-hot rift crack and deeper ink blacks, the left 45% kept calm for
  the menu. Takes `1D4x90p1rvk214Obu3Yg` (shipped) and
  `ZZEVR6TPjNeWABz6hYrB`. Both keep her anatomy; the shipped one has the
  hotter rift. Encoded with `python3 -I tools/art/keyart.py e1.png`: 622 KB
  and 195 KB.
- **Wordmark:** node `z6v6sbCzOEFYnCZP9TLu` (sumi-ink brush calligraphy
  "RIFTWARD", bone white, magenta edge glow, transparent, 3:1; 190 credits a
  take). Takes `zP47Hp4SUF8KjCkiaQgd` and `7SUCbIhQX9Zaa8E55H5G` (shipped,
  the more legible). Trimmed to its alpha box and encoded 1200 x 364 at
  136 KB as `src/ui/hud/tex/wordmark.webp`.
- **UI:** no seal and no flat pink swipe; the focus stroke is dark ink lit
  magenta at its head with a glowing slash. A30 spent 1,080 credits.
