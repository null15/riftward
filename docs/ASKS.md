# Owner asks register

Each owner note from playtests, close to the owner's words, with who owns it
and its state. States: open, in progress, done (seen in the preview), done
(unseen), waiting on owner. A note is done only when it has been seen working
in the game. Newest round first.

## Round 2026-12-12, first playtest of the OpenGame preview

| # | Owner's note | Owner | State |
| --- | --- | --- | --- |
| 1 | "No music, no vfx no sounds is awful." | audio stream | in progress: a free CC0 pass is in the game (music per scene, UI, economy, hits, deaths, waves, run end), measured but unheard; the owner's ears decide. ElevenLabs waits on the owner |
| 2 | First playthrough needs a simple tutorial: Tavern, items and so on. "It does not need to be extensive, just simple." | lead | done: ten first-run tips (hire, place, start, focus, items, equip, talent, train, portal, Command). The first eight were seen in the preview at their targets (the focus tip beside the Builder chip, under the top bar); train and Command are covered by a test and were not walked in the preview |
| 3 | Clicking Kaede in the Tavern "bombarded with UI, not subtle": hero card, talent picker and stash all opened at once. | lead (HUD) | done (seen in the preview): buying shows only a placing prompt; talent cards open only when asked; an empty stash is hidden |
| 4 | Hover on the hero card shows a "More" dump. Instead each stat line explains itself on hover (what Agility does; "your main attribute" when it is). | lead (HUD) | done (seen in the preview) |
| 5 | The top bar does not span the whole screen. | lead (HUD) | done (seen in the preview at 1920 by 1080 and 1440 by 900): the HUD was sized in percentages under CSS zoom and covered only the top-left 80% of a 1080p window |
| 6 | Start wave is a "random button out of nowhere". | lead (HUD) | done (seen in the preview): same cause as row 5; Start wave now sits at the bottom edge |
| 7 | "Neither do I see where I buy items." (The Armoury sells them; nobody tells the player.) | lead (HUD, tutorial) | done (seen in the preview): a tip after wave 1 points at the Armoury nameplate, then one explains the stash |
| 8 | Merging takes any three items of a rarity: the player must choose which three. | lead (HUD) | done (seen in the preview): the Armoury forge shows the stash; the player picks the items |
| 9 | No Builder. A Builder unit owns focus fire: every hero attacks the enemy the Builder marks. A plain stickman for now; cosmetics later, not now. | lead | done (seen in the preview): a chalk stickman by the Tavern; click it, press F, click an enemy (or right-click an enemy any time); it points, a line runs to the enemy and a mark hangs over it; the hero card's Focus button is gone |
| 10 | Drag-select like Warcraft III. | lead | done (seen in the preview): left-drag draws a box; one hero selects her, two or more form a group with a ring each and a portrait strip. Since row 9 a group has no focus order of its own: focus fire is the Builder's, for every hero |
| 11 | Enemies cannot be clicked to see their stats, armour, traits. | lead | done (seen in the preview): a left click on an enemy opens its card (health, live armour and speed, bounty, experience, leak, effects with seconds left, traits, Focus fire) and rings it red; since the economy merge it also names its group and the heroes who deal it extra damage, its drop chance, and this wave's bounty |
| 12 | "Its piss easy": one Kaede one-shots every mob with no intervention. | economy delegate (steered: a level-1 hero needs 3+ hits on a wave-1 mob, a passive player loses Adventure 1) | done (merged; bot-measured): wave-1 mobs take 4 hits from a level-1 Kaede; the passive policy loses Adventure 1 in 30 of 30 runs; the sensible policy wins 91%. Command, Train, drops and banes have HUD controls (seen in the preview) |
| 13 | Portal (contract) enemies must not look like the regular mobs. | asset delegate (owner chose new Meshy models, 2026-12-12) | done (seen in the preview by the asset delegate; not yet in a lead check): a portal enemy wears a pact variant of its kind, with the same shape and size in ivory and polished gold and a large hot-magenta pact seal (5 models, 110 credits). Seen in game (seed 7, waves 10 to 12): a pact construct beside two regular constructs, the pact knight, and pact swarmlings and pact wisps beside regular wisps. The pact slime was seen only in the model viewer, and the regular and pact knights were never on the field together. Frame rate on real hardware not measured |
| 14 | Attacks are instant: heroes such as Kaede need projectiles. | battlefield stream | done (seen in the preview by the battlefield stream; not yet in a lead check): each ranged hero fires a pooled projectile and the hit lands when it arrives. Frame rate on real hardware not measured |
| 15 | Active spells are boring, silent, and "popped out of nowhere": the caster should visibly cast them. | battlefield stream (cast clip and cast effects), audio stream (sound) | in progress: the cast clip, a charge on the caster and a release shaped by the ability's area are in (seen in the preview by the battlefield stream; release timings are estimates). Each spell has a cast and an impact sound, unheard; the impact sound does not yet wait for the effect to land |
| 16 | The spawn is a pink oval ring, "not proper". | battlefield stream | done (seen in the preview): enemies come out of a torn rift |
| 17 | The end of the road (the mobs' destination) is a flat pale square with no texture. | battlefield stream | done (seen in the preview by the battlefield stream): the road ends at the Ward, which shows lives and reacts to leaks |
| 18 | The generated anime characters look generic. The owner will pick a better tool; Claude does not generate them. | waiting on owner | waiting on owner |
| 19 | Deploy to the owner's Nightveil domain as development goes. | lead | waiting on owner (DNS record, public or password) |
