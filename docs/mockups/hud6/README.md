# Round 6 mockups: the camp and Settings, ten concepts (ask A54)

Owner, 2026-12-13, on the camp screens of the UI review (02 Settings, 03 Adventure, 04 Runes, 06 Progress,
07 Prestige, 08 Records): "need complete overhaul ... Dont use kaede bf here, something else. Give me TEN
mockups, send zip and I check. All mockups must have varying UX not a simple texture or color swap."

So: ten concepts. Each one shows all six screens, and each one differs from the others in how the camp works
(navigation, how a run is started, how runes are put on, where Settings lives, what is merged or split), not in
colour or material. The backdrop is never the key art (`key.webp`, `key-small.webp`) and Kaede is never the
featured picture.

## The ten concepts

Each line says how the camp works. None names a colour, a texture or a backdrop.

| # | Name | How it works |
| --- | --- | --- |
| c01 | One page | No tabs: one vertical page of sections (Adventure, Runes, Progress, Prestige, Records) with a sticky section index at the left and a sticky launch bar (chosen Adventure, Begin) at the bottom; each frame is the page scrolled to a section. A click drops a rune into a sticky hand at the top of the Runes section. Settings is a sheet that slides over the page from the right. |
| c02 | Home of tiles | Play opens a home screen of large tiles (Adventure the largest, with Begin inside it; the others show a live headline: the hand, the XP bar, the stars, the best numbers). A tile opens its own full-screen page with Back. Runes go into sockets: pick an empty socket, then a rune from a list filtered to what fits. Settings is a tile and a page. |
| c03 | Campaign map | The ten Adventures are nodes on a drawn route; a node opens a popover dossier with Begin. Runes, Progress, Prestige and Records are drawers that slide over the map from different edges. Runes are dragged from a tray into the hand. Settings is a small panel from a corner gear. |
| c04 | Launch wizard and profile | Play opens a three-step launch: 1 Adventure, 2 Runes, 3 Review and Begin, with a stepper on top and Back and Next at the foot. Runes are built like a deck: the collection on the left, the hand as a list on the right with a capacity bar. Progress, Prestige and Records live in a Profile overlay opened from the account chip, with a list on its left. Settings is a modal with categories on its left. |
| c05 | Launcher and pane | A fixed column on the left is always the launcher: the Adventure picker, the dossier's essentials, the equipped hand in short and Begin at its foot. The rest of the screen is one pane, switched by a segmented control: Runes, Progress, Prestige, Records. Runes switch on and off in a dense list with filters. Settings replaces the pane with a two-column form. |
| c06 | Ward dial | A dial in the centre: the Ward with the account level at its heart, the ten Adventures as notches on its ring (turn to choose), the prestige stars set into the ring. Sections sit around the dial as sectors. The hand of runes fans along a bottom arc, the collection above it. Progress is an arc track around the dial. Settings is a sector. |
| c07 | Roster lobby | The nine heroes stand in a line-up across the screen (owned ones in full, locked ones as silhouettes with how they join). A stack of large buttons on the right is the menu. The Adventure is chosen from a strip of tier plates under the line-up. Records start from a hero (pick her to see her numbers) with lifetime totals beside. Progress shows at which level each hero joined or joins. Runes open as a kit panel with slots from the right. Settings replaces the stack with a list in place. |
| c08 | Spreads | Every section is a two-page spread: a list on the left page (tiers, runes, levels, runs), the chosen item in depth on the right page. Section tabs run down the right edge; arrows page through long lists. Runes: a compact list on the left, the chosen rune large on the right with Equip and the current hand. Records: the run history on the left, the chosen run in detail on the right. Settings is a spread: sound on the left, controls on the right. |
| c09 | Places | Each section is a place on the island and the view moves to it: Adventure at the Portal, Runes at the Armoury, Progress at the Ward, Prestige at the rift, Records at the Tavern. A strip of place thumbnails along the bottom moves between them; compact panels sit beside each place with a leader line. Runes sit on the Armoury's racks as cards. Settings opens from the end of the strip. |
| c10 | Dashboard | One screen shows every section at once as a widget (the Adventure picker with Begin, the hand, a slice of the level track, the stars, the best numbers). Clicking a widget expands it over most of the screen while the others fold into a rail at the side. Settings is a popover from the account chip. |

## What every concept must hold

What each screen shows today is in `src/ui/hud/Hub.tsx`, `Account.tsx` and `Settings.tsx`, and in DESIGN.md
section 3.0. The owner's standing rules for these screens:

- The title stays as it is (Play, Settings); the camp is what Play opens, before a run, and Begin starts it.
- Adventure: the world (one so far, The Crossroads), the ten Adventures, the chosen one's threat (enemy HP,
  extra enemies, affixes drawn, waves), a 25-wave timeline with elites (5, 15), bosses (10, 20) and the final
  boss (25), the affixes as five pips with as many lit as the run draws (Adventure N draws N - 1, ask A38), and
  the account's record on it. Never which enemies come (A37). Never what a clear unlocks (A33: that is
  Progress).
- Runes: capacity used and free, the equipped hand, the collection by school (Coffers, Command, Ward, Pacts)
  as cards with the cost, the bonus in the good colour, the drawback in the bad colour, a locked rune's unlock.
- Progress: level, title, XP, every level's rewards (rune capacity, runes, heroes, titles), what each first
  clear of an Adventure gives, the next capacity, title and hero.
- Prestige: the stars (5 at most), what it needs (clear Adventure 5), gives, resets and keeps.
- Records: lifetime numbers, a record per Adventure, a record per hero, the recent runs.
- Settings: Master, Music, Effects and Voices, Mute (M), the frame-rate readout (F2), and the controls. It
  also opens from the in-run menu, so it must work over the battlefield too.
- Keys: Escape goes back; Enter begins from wherever Begin is shown; arrows pick the Adventure.
- Short, number-first text (A28). No blurbs. Nothing explained twice.

## Rules for the frames

- Data: `data.json` (made by `dump.mjs` through the game's own rules: a level 21 account, one prestige star,
  Adventure 7 cleared, 32 runs, 8 runes equipped). Quote its names and numbers; do not invent runes, heroes,
  titles or affixes.
- Backdrop: the game's own island (`art/world.jpg`, `art/world-combat.jpg`, close views `art/place-*.jpg`),
  dimmed or blurred as the concept needs, or none. Never `key.webp`. Hero figures (`hud:art/<id>.webp`) and heads
  (`hud:art/<id>-head.webp`) only where the concept's UX is about heroes (c07) or as small portraits in
  records, unlocks and runs.
- Type system, enforced by `build.py`: Barlow and Barlow Condensed only, sizes 16, 19, 23, 30 and 44 px, no
  tracked or forced capitals, no dot separators, numbers (`.num`) 19 px or more, no label that wraps (only
  `.para` may wrap), nothing clipped or spilling out of its box, no flat fills (every coloured box has a
  texture through `url()`).
- Materials: the kit's graphite (default) or gunmetal (`data-skin=gunmetal`), or a material the concept bakes
  (`textures.py` shows how; name new files `tex/cNN-*.webp`). The concept is the layout and the interaction;
  the material is secondary.
- 1920 x 1080 frames. The game scales the HUD by window height, so at 1024 x 640 (16:10) the frame is 1728 wide:
  anchor to the edges or keep the content in the centre 1728 px.
- Owner's taste so far: no flat UI, nothing "all over the place", nothing cartoonish, no marker fonts, no rarity
  symbols. Content rules: original work only; no red moon, crows, mask or pagodas; avoid a red, black and cream
  palette, a star motif as decoration (prestige stars are content) and the old reference's card frame.

## Files

- `frames/cNN-SS-name.html`: SS is the owner's screen number: 02 settings, 03 adventure, 04 runes,
  06 progress, 07 prestige, 08 records (and, if the concept needs it, `cNN-01-home.html`).
- `parts/cNN-*.html` for what a concept's frames share (`<!--#include cNN-name-->`).
- `notes/cNN.md`: the concept in one line, then how it works screen by screen, its keys, and what it does at
  1024 x 640.
- Build one concept: `python3 docs/mockups/hud6/build.py c03-`. All, with the contact sheet:
  `python3 docs/mockups/hud6/build.py`. Renders go to `renders/`, pages to `out/` (not committed).
