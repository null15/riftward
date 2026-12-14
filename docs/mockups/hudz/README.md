# In-game HUD, round Z: hudx 01 cleaned up (2026-12-14)

Owner, on round Y (`docs/mockups/hudy`), with four crops (`ref/`): "no I mean I like this [hudx 01's top bar,
`ref/1-top-bar.png`] but slightly changed so its more clean how it display info, like next 20 gold feels vague etc
[hudx 01's hero list, `ref/2-hero-list.png`] like this too and this nice too [hudx 01's hero card,
`ref/3-hero-card.png`] but how u display info on unit i dont like so much like what if unit has 5 abilities in
the future etc. In that sense [a single column of stats, `ref/4-stats-list.png`] I like this way more how u
display stats but not perfect. No need to show shortcut key on buttons either just takes more place and more
info bombardment."

So round Y misread "branch off 01" (it kept only the list). The design is now **hudx 01 itself**
(`docs/mockups/hudx/01-rift-light.html`): its top bar, its hero list and its card's look (smoked glass, violet
light, her figure breaking the card's top edge, the thread of light to her pad). This round cleans it.

## What changes

1. **Top bar: cleaner info.** Every readout is one number with one plain word, nothing vague. "Next 20 gold"
   (what the next Command costs) and "2 lost" go; detail lives in a hover tooltip (show one open in a state).
   The 25-wave track says what it is (done, now, elite, boss) or is simplified.
2. **Hero list:** keep as is.
3. **Hero card: the same look, a structure that scales.** A hero may have more abilities later (five or more),
   so abilities are a list or grid of uniform entries (icon, name, kind, cost/cooldown), not a fixed 1/4/8/12
   track plus one "Active" line. The waiting talent is one entry in that list that asks to be picked (the pick
   itself opens the talent window, as now). Stats are a single column of label and value
   (`ref/4-stats-list.png`: label left, value right, item bonus in green), made better: grouping, alignment,
   spacing. Items stay six slots.
4. **No hotkeys on buttons** (Train, Move, Bench, Sell, Focus, the building keys, Start wave). Keys belong in
   tooltips. The F1 to F6 caps of the hero list stay: they are part of the list the owner likes.
5. Less text overall.

Files: `01-rift.html` (states: general, hero, hero-b, hero-c, tip). See the comment at its top.
