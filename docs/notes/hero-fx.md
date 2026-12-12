# Hero effects plan (A20)

Owner, 2026-12-12: "All hero VFX re-uses same effect, like that summoning circle - none of the heroes
really stand out from each other. There is no physics, no eye candy spells, like its hard to tell what a
hero's strengths is and whatnot."

Goal: each hero's attack, hit, procs and spells say what she is good at, with motion that obeys gravity.
The shared rune circle under every caster is gone; each hero charges in her own way.

## Rules

- The sim decides; the view only shows. Hits still land through the combat view's deliveries, so the HP
  bar, the kill burst and the landing sound (`onLand`, `cuesForLanding`) all wait for the picture.
  A delayed impact (a falling star, an arrow rain, an implosion) sounds when it touches the ground.
- Looks are keyed by talent id, then by hero, then by the area shape, so a talent the sim stream adds or
  renames still draws and sounds.
- Hit looks are keyed by hero id, not by `visual.fx` (Brann and Kaede, Juno and Elowen, Lysa and Aurel
  share one). Procs carry no talent id: their look comes from the hero and the hit's geometry (a chain
  jumps, a splash rings the target, a pierce runs on behind it).
- Readable at the RTS camera, never hiding enemies: ground marks lie under the bodies, flashes are short,
  markers float above heads and stay small.
- Pools with fixed caps, instanced meshes, no lights, no per-frame allocation. The low tier (no GPU) keeps
  every element and cuts counts.

## New primitives (`src/render/effects.ts`, `src/render/fx/`)

| Primitive | What it is | Physics |
| --- | --- | --- |
| Sparks | Hot streaks stretched along their velocity (drawn in the ribbon mesh) | gravity, drag, bounce on the ground |
| Chunks | Lit solid bits: rock, brass casing, leaf, iron | gravity, spin, bounce; leaves flutter with drag and sway |
| Decals | Ground marks from an atlas: crack, fissure, scorch, crater, vortex, thorns, sunburst, star dust. A dark layer that lingers and a glow layer that cools | fade; a vortex turns |
| Sprites | Camera-facing atlas shapes: arrow, shield, reticle, moon, glyph, petal, flame, star, sun, crescent | velocity, gravity, spin, grow; or drawn for one frame |
| Bolts | Jagged lightning with forks, laid hop after hop | each hop a little later than the last |
| Enemy motion | A knock-up hop and a knock-back slide on the enemy body | gravity and one bounce; the slide waits for the blow that caused it |
| Status markers | Stun stars over the head, a slow ring under the feet, a mark reticle, burn flames, each in the colour of the hero who caused it | spin, flicker |

## Per hero

| Hero | Fantasy (strength) | Charge | Basic attack | Procs | Talents | Physics |
| --- | --- | --- | --- | --- | --- | --- |
| Brann | Bulwark knight: heavy single blows that stun | A shield flare in his hands, dust drawn in along the ground; ultimates crack the ground under him | Sword wave; the hit is a heavy cut with iron sparks and a dust puff, the target jolts | Concussive splash: a ground shock ring and rubble | Shield Slam: a spinning shield flies, lands with a clang of sparks and a hop. Ground Pound: radial cracks, rubble thrown out, every enemy in reach hops. Earthsplitter: a fissure tears along the line, rock spikes erupt as it runs, enemies thrown up. Avalanche: boulders roll out from him, enemies slide back | iron sparks bounce; rubble and boulders fall and roll; hops, slides |
| Orrin | Storm scribe: lightning that jumps between packs | Small arcs crackle round him, storm glyphs orbit; ultimates draw a bolt down onto him | Ball lightning; the hit crackles | Chain hits jump enemy to enemy one after another, forking | Thunderclap: a flash, arcs reach out to every enemy, scorch under him. Ball Lightning: a crackling ball rolls along the line throwing arcs. Tempest: forked bolts fall from the sky on every enemy, scorching the road. Stormcaller's Mark: a giant bolt on the target, glyphs ring it | sparks bounce off the road |
| Juno | Gunslinger: longest reach, precise single shots | A reticle locks onto the target and tightens; a glint at her muzzle | Tracer with a muzzle flash and a brass casing ejected; the hit puffs dust | Every fourth shot pierces on through the line; ricochets fly as tracers | Piercing Round: a rail line through the line with a smoke trail. Suppressing Fire: a burst of tracers into the area, dust kicked up. Bullet Storm: casings fountain, a gold ring spins at her feet for the buff. Rift Rail: a long lock-on, then a thick rail beam with rings along it, the target thrown up | casings fly and bounce; dust puffs |
| Hilde | Rift breaker: wide blows that shove packs back | Pebbles float up round her and fade, a pink crack glows under her feet | Ground shock running to the target; a crack and rubble where it lands | Splash: the splashed enemies hop | Breaker Swing: a hammer head falls on the cluster, crater, enemies slide back. War Cry: shock rings and crescents roll out, threads of light to allies. Rift Quake: cracks radiate from her, rock spikes erupt with the wave. Gravity Hammer: motes collapse into the target, then a blast that throws enemies back | pebbles levitate; rubble; hops and slides |
| Kaede | Blade dancer: fast cuts, crits, single target | Petals spiral into her, a blade glint grows at her hands | Wind crescent; the hit is a clean cut, a crit is a cross cut | Afterimage: a second cut a beat later; crit chains fly as small crescents | Wind Slash: a big crescent runs the line shedding petals. Gale Step: a whirlwind of ribbons and petals for the buff. Thousand Cuts: five fast cuts at angles on the target, then a cross. Storm of Blades: crescents spiral out from her | petals flutter down |
| Lysa | Rift witch: slow bolts that burst on impact, area | Three motes orbit her, a dark vortex turns under her | Void orb, lobbed; the hit implodes then pops in a ring at the splash reach | Splash: motes pulled in to the burst | Void Bolt: a dark core implodes and bursts, rift shards. Gravity Well: a turning vortex on the ground for the slow, motes spiral in, enemies sag. Rift Collapse: a rift tear above the cluster collapses into a blast. Entropy: dark motes fall on every enemy. Event Horizon: a black sphere swallows light, then throws the enemies back | shards fall; sag and hops |
| Ilyra | Star lancer: beams through every enemy in a line | A constellation of stars forms round her, linked by lines, and folds into her hands | Star lance; it runs on through the target and stars twinkle on every enemy it pierces | Pierce hits show as the lance passes each enemy | Starfall: comets fall into the area one after another. Prism: a crystal at the target splits the light enemy to enemy. Blinding Flash: a huge star flare, a twinkle on every enemy. Supernova: a star swells above her and bursts, star shards fall. Lance of Dawn: a thick beam held along the line, stars streaming down it | star shards fall with gravity; comets accelerate down |
| Aurel | Sunforged templar: burns and stun bursts | A sun rises over her head, embers lift from her feet | Spinning sun-hammer; the hit is a sun flare with embers and a scorch mark | Every fourth blow: a sunburst ring on the ground | Sunstrike: the hammer falls from the sky in a pillar of light, scorch. Consecrate: a burning sunburst on the ground for the burn, flames round its edge. Dawnbreak: a sun climbs over her, then beams fall on every enemy. Solar Avatar: a sun halo over her for the buff | embers rise and fall; scorch fades |
| Elowen | Wildwood ranger: long arrows that split, marks | A bowstring glint at her hands, leaves drawn in; ultimates raise a moon | An arrow in a lob; it sticks in the ground for a moment and leaves scatter | Split arrows fly on from the target to the next enemies | Rain of Arrows: arrows rise, then rain into the area and stick. Binding Shot: an arrow trailing vines; thorns ring the target for the stun. Verdant Volley: arrows fan out all round her. Moonlit Hunt: a moon over her for the buff. Heartseeker: a big arrow with a spiral trail, a piercing flash, the target thrown up | leaves flutter down; stuck arrows; hops |

Passive talents that change the basic attack show through the proc looks above (Orrin's forks, Juno's
ricochets, Elowen's splits, Ilyra's twin lances, Hilde's and Brann's splashes, Kaede's chains, Aurel's
pyre). Auras (Rallying Banner, Runic Ward, Constellation, Oathkeeper and others) get nothing new in this
pass: a standing ring under every aura hero would crowd the lawn.

## As built (2026-12-12)

Every hero, basic attack and castable talent above was captured mid-flight in the preview (stills and
contact sheets outside the repo) and changed where it did not read. The table above is what is built,
with these changes:

- **Hits on the near side of the body.** A blow, a landing and a homing shot meet an enemy 0.85 of its
  radius out from its centre, towards the camera (`SKIN` in `combat.ts`). At the centre the body hid the
  flash, which is why the first hits looked faint.
- **Short physics steps.** A long frame (a slow machine, or the dev clock below) runs in steps of at most
  1/30 s. The combat view advances the effects inside each of its steps (`Effects.advance`), so a sweep
  lays every segment, a chain jumps in order, and sparks and chunks bounce right. A charge or a lasting
  look drawn for one frame (`spriteNow`, `markNow`) is kept from the last step only (`Effects.clearNow`
  at the start of each step). Before that fix a long frame drew one copy per step, stacked additively.
- **Hops you can see.** Kits give kicks as launch speeds; `KICK_GAIN` (1.4, `fx/motion.ts`) lifts them,
  so a jolt clears the road and a big blow throws most of a body up. Rigged elites and bosses do not hop
  (`enemies.ts` ignores the lift for them).
- **Broken ground is ink.** Cracks, fissures and craters are near black (`CRACK`), never her colour. The
  fissure has thicker strokes and Earthsplitter lays it wider.
- **No glare over enemies.** Most of the glare first seen over enemies (reticles, vortices, Consecrate's
  sunburst, Aurel's suns) was those stacked copies: the stills were taken with long dev-clock steps, so
  each showed 6 to 14 copies. With one copy, reticles, vortices, Consecrate's sunburst and Aurel's
  charge sun and avatar sun keep `soft` brightness and read clearly without whitening the enemy under
  them; all of them were captured again after the fix. The vortex decal lost most of its filled disc.
  Aurel's avatar sun sits just above her head (higher, the RTS camera puts it over the enemies), with
  a turning sunburst under her feet.
- **Bolder basics.** Sparks and chunks are larger; Brann's hit is a smash with an iron flare; Juno's,
  Orrin's, Hilde's, Ilyra's and Elowen's flashes are larger.
- **Real arrows.** Verdant Volley fans out projectile arrows with trails; each rain arrow glints where it
  sticks.
- Hilde's pebbles float up and fade; they do not drop at the release.

Dev clock (dev builds only): `window.__fx.scale` slows or freezes every effect, projectile and cast;
`__fx.step(s)` moves a frozen clock on; `__fx.stats` counts live records per pool and the peak since
`__fx.reset()`.

Measured in the preview (SwiftShader, so the low quality tier; frame rate there says nothing about real
hardware): a worst case of all nine heroes at full level with two actives and an ultimate each, firing
and casting with full mana into 22 to 27 held enemies, then all of them dying at once.

- About 8 s of game time on the low tier. Live counts do not include the one-frame draws, so the stacking
  fix does not change them; the busy-wave still itself was taken before the fix.
- Draw calls: at most 90 a frame for the whole scene. Effects add at most 14 (9 instanced meshes in
  `effects.ts`, 5 in `projectiles.ts`), each hidden when empty.
- Peak live effect records: 842 (sparks 265, chunks 136, ribbons 128, sprites 117, decals 101, glows 77,
  rings 9, shots 6, shards 3). On the low tier the spark and chunk pools are halved (350 and 180), so
  the peak stays under every cap. The high tier draws twice the sparks and chunks.

Not seen in the preview: the frame rate on real hardware, the high quality tier, hops on rigged elites
and bosses, and the effects at 2x and 3x game speed. Every still is against scale-1 slimes, so the skin
offset and ground marks on elites and bosses were not seen either. Crits, procs (pierce, split, the
fourth-blow burst, afterimages) and status markers were not captured on purpose.

Checked in the dev audio log (`__riftwardAudio.recent`): all 39 castable talents log their cast and
their landing (`land cast`), lines, novas, chains and casts on every enemy included.
