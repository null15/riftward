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
   a slightly low camera, and one hand doing the hero's own action near her
   face or upper body, so the hand frames the face.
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
at 1K, high, transparent, and the key art at 16:9 2K opaque. Split: about
2,400 for the portraits (two takes per hero), about 1,000 for the key art
and the icons.

## 3. Title key art (A25)

`src/ui/hud/art/key.webp` (2560 x 1440, 450 KB) and `key-small.webp`
(1280 x 720, 165 KB). Kaede mid draw-cut, from the head to the waist: the
katana sweeps up across her body from her hip, a teal slash trail behind it,
amber eyes locked on the viewer with a small dangerous smile. Bold ink,
flat colour fields, halftone dot screens in the teal background. The left of
the picture is a flat graphite field (`#16202a`) with a few faint teal speed
lines, for the title and menu.

- **Direction only from the owner's reference.** Nothing of that card game
  was fed to the generator; the references were our own Kaede sheet and
  portrait. Its palette (red, black, cream), its star motif and its layout
  are not used: the prompt forbids stars and large red, black or cream
  fields, and asks for graphite and teal with amber-gold as the one warm
  accent (eyes, embroidery, guard, the glint). Her crimson sash stays,
  because it is part of her model; it covers about 6% of the frame.
- **Prompt:** in the "Title key art" node of the flow "Riftward art v3",
  quoted in full below. GPT Image 2.6 Sunburst, 16:9, 2K, high, opaque, the
  Kaede v2 sheet and her v2 portrait wired as references. One take
  (generation `kBazQIoIxsffeb37dn1c`, 424 credits), kept.
- **Calm area.** As drawn, the left 32% was empty but her fist and the hilt
  reached 46% of the width. `tools/art/keyart.py --shift 180` moves the
  picture 180 source pixels right (cutting the end of her right sleeve and
  a little hair at the right edge) and widens the graphite field, fading
  the old left edge in over 160 px. Now the hilt's pommel ends at 40%; with
  `object-fit: cover` anchored right, the clear band is the left 40% at
  16:9 and wider screens, and the left 34% at 1024x640, where the hilt and
  the sleeve edge sit at 34% to 40% of the width, in the lower middle
  (`tools/art/sheets/key-crop-1024x640.webp`). Her face, hands and blade sit
  in the middle three quarters of the height, so the 3440x1440 crop keeps
  all of them (`key-crop-3440x1440.webp`).
- **Encoding:** Lanczos 2048 to 2560 plus a light unsharp mask, WebP
  quality 88. The halftone dots hold up at 100% with no moire.
- **For the lead:** `kit.tsx` globs `./art/*.webp`, so `figureUrls()` now
  also returns `key.webp` and `key-small.webp`, and the MVP screen
  (`Moments.tsx`) would decode them with the hero figures. Filter `key`
  out there, or move the files when wiring them.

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
