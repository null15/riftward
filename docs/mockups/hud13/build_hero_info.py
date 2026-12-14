#!/usr/bin/env python3
"""
Builds docs/mockups/hud13/hero_info_gallery.html:
6 genuinely distinct AAA ways to display Hero Info inside a FIXED-WIDTH (non-collapsing)
Warcraft III bottom-center console — inspired by Dota 2, Warcraft III Reforged, League/Hextech,
RPG Radar/Constellation, BG3/Unicorn Overlord, and Pro Esports Micro-Gauges.

Includes live switching across:
  - All 6 Hero Info layouts (01-06)
  - All 4 Squad Heroes (F1 Kaede, F2 Juno, F3 Orrin, F4 Lysa)
  - All 5 Fixed-Width WC3 Console States (Hero, Idle Blank Relief, Tavern [T], Armoury [I], Portal [P])
  - Visual Theme skins (Pro-RTS Carbon, WC3 Alliance Timber, Riftlight v10, Hextech Teal & Gold, Urushi Lacquer, Forged Bronze)
"""
import json
import os

ROOT = "/root/.t3/projects/openjam/docs/mockups/hud13"
A11 = "/root/.t3/projects/openjam/docs/mockups/hud11/assets"
A10 = "/root/.t3/projects/openjam/docs/mockups/hud10/assets"
A08 = "/root/.t3/projects/openjam/docs/mockups/hud8/assets"

with open(f"{A08}/game_icons.json", "r", encoding="utf-8") as f:
    GAME_ICONS = json.load(f)

EXTRA_ICONS = {
    "play": ["M160 112l240 144-240 144z"],
    "pause": ["M144 112h80v288h-80zM288 112h80v288h-80z"],
    "star": ["M256 36l62 146 158 14-120 104 36 156-136-82-136 82 36-156L36 196l158-14z"],
    "plus": ["M224 96h64v128h128v64H288v128h-64V288H96v-64h128z"],
    "fast": ["M64 128l176 128L64 384zM256 128l176 128-176 128z"],
    "portal": ["M256 48C141 48 48 141 48 256s93 208 208 208 208-93 208-208S371 48 256 48zm0 64c79 0 144 65 144 144s-65 144-144 144-144-65-144-144 65-144 144-144zm0 48c-53 0-96 43-96 96s43 96 96 96 96-43 96-96-43-96-96-96z"],
    "move": ["M256 32l72 80h-48v112h112v-48l80 72-80 72v-48H280v112h48l-72 80-72-80h48V272H120v48l-80-72 80-72v48h112V112h-48z"],
    "bolt": ["M294 32L96 288h134l-32 192 218-272H276z"],
    "target": ["M256 48a208 208 0 1 0 0 416 208 208 0 0 0 0-416zm0 56a152 152 0 1 1 0 304 152 152 0 0 1 0-304zm0 64a88 88 0 1 0 0 176 88 88 0 0 0 0-176zm0 56a32 32 0 1 1 0 64 32 32 0 0 1 0-64z"],
    "shield": ["M256 32L72 104v136c0 116 78 214 184 240 106-26 184-124 184-240V104L256 32z"],
    "spark": ["M256 24l42 162 162 42-162 42-42 162-42-162-162-42 162-42z"],
    "fist": ["M128 192h44v-52a26 26 0 0 1 52 0v52h20v-64a26 26 0 0 1 52 0v64h20v-44a26 26 0 0 1 52 0v148c0 88-64 152-148 152h-16c-72 0-124-52-124-124V220a28 28 0 0 1 48-28z"],
    "feather": ["M432 48C312 64 204 148 144 256l-64 176 32 16 48-112c88 8 188-44 240-128 32-52 44-112 32-160z"],
    "book": ["M80 72h152c24 0 44 16 48 38 4-22 24-38 48-38h104v328H328c-24 0-48 12-56 32-8-20-32-32-56-32H80V72z"],
    "wind": ["M64 176h256a48 48 0 1 0-48-48h-36a84 84 0 1 1 84 84H64v-36zm0 96h336a56 56 0 1 1-56 56h-36a20 20 0 1 0 20-20H64v-36z"],
    "flame": ["M272 32c16 84-32 132-64 168-36 40-56 76-56 124 0 68 48 124 116 140-20-28-24-64 0-96 20-28 48-44 52-84 36 32 56 72 56 116 0 24-6 48-16 68 56-32 92-92 92-164 0-112-88-196-180-272z"],
}
ALL_ICONS = {**GAME_ICONS, **EXTRA_ICONS}

ICON_SPRITE_SVG = '<svg xmlns="http://www.w3.org/2000/svg" style="display:none" aria-hidden="true">' + "".join(
    f'<symbol id="gi-{k}" viewBox="0 0 512 512">' + "".join(f'<path fill="currentColor" d="{d}"/>' for d in paths) + "</symbol>"
    for k, paths in ALL_ICONS.items()
) + "</svg>"

IMG_BANK_ITEMS = [
    ("bgDiorama", f"{A10}/bg-diorama.webp"),
    ("bgCombat", f"{A08}/bg-combat.webp"),
    ("kaede", f"{A08}/kaede-head.webp"),
    ("juno", f"{A08}/juno-head.webp"),
    ("orrin", f"{A08}/orrin-head.webp"),
    ("lysa", f"{A08}/lysa-head.webp"),
    ("figKaede", f"{A08}/fig-kaede.webp"),
    ("figHilde", f"{A08}/fig-hilde.webp"),
    ("figIlyra", f"{A08}/fig-ilyra.webp"),
    ("figAurel", f"{A08}/fig-aurel.webp"),
    ("iRift", f"{A08}/item-riftblade.webp"),
    ("iEmber", f"{A08}/item-ember-heart.webp"),
    ("iCrown", f"{A08}/item-crown-of-the-crossroads.webp"),
    ("iBoots", f"{A08}/item-windrunner-boots.webp"),
    ("iCodex", f"{A08}/item-star-codex.webp"),
    ("eKnight", f"{A08}/enemy-rift-knight.webp"),
    ("wcHuman", f"{A11}/sm-wc-avatar-human.webp"),
    ("wcDrop", f"{A11}/sm-wc-dropdown-menu-bg.webp"),
    ("wcBtn", f"{A11}/sm-wc-button-bg-with-frame.webp"),
    ("kbBronze", f"{A11}/kb-bronze.png"),
    ("tGlass", f"{A08}/tex-glass.webp"),
    ("tIron", f"{A08}/tex-iron.webp"),
    ("tStone", f"{A08}/tex-stone.webp"),
]
IMG_BANK_HTML = '<div id="img-bank" style="display:none" aria-hidden="true">' + "".join(
    f'<img id="img-{k}" src="{p}" alt="">' for k, p in IMG_BANK_ITEMS
) + "</div>"

LAYOUTS = [
    {
        "id": "01",
        "name": "Dota 2 MOBA Core",
        "ref": "Dota 2 7.36",
        "desc": "Zero word-labels: circular gold XP-arc level ring on portrait, icon+number micro-rail + 3 glowing STR/AGI/INT orbs, 4 big framed Talent/Skill tiles over gleaming full-width Mana & XP bars.",
    },
    {
        "id": "02",
        "name": "Warcraft III Reforged Crest",
        "ref": "Warcraft III",
        "desc": "Classic purple segmented 'Level 6 Blade Dancer' XP bar, big sculpted Attack & Crit emblem medallions, stacked STR/AGI/INT attribute gems, and a connected constellation talent track.",
    },
    {
        "id": "03",
        "name": "Hextech Orb & Skill Deck",
        "ref": "League · Arcane",
        "desc": "Circular portrait haloed by a glowing XP ring with floating Lv 6 crest, horizontal skill deck with golden '+' upgrade chevron, full-width resource bars & gemstone attribute footer.",
    },
    {
        "id": "04",
        "name": "RPG Radar & Ascension",
        "ref": "Persona · Fire Emblem",
        "desc": "Live 5-axis SVG Combat Radar polygon (read DMG/SPD/CRIT/RNG/AGI shape instantly — zero tables!), diamond Talent Ascension nodes, and inline armor-matchup pips.",
    },
    {
        "id": "05",
        "name": "Tactical Matchup & Tiles",
        "ref": "BG3 · Unicorn Overlord",
        "desc": "Clean open editorial stat band (zero nested boxes), live Piercing vs Armor matchup multipliers (+25% / -25%), riveted attribute triad gems on portrait, and 4 illuminated talent tiles.",
    },
    {
        "id": "06",
        "name": "Esports Focal Gauges",
        "ref": "Pro HUD · Valorant",
        "desc": "Giant focal 118 DMG readout, proportional STR/AGI/INT attribute micro-bars so primary scaling pops visually, and sleek floating glass talent tiles over razor-sharp XP/Mana rails.",
    },
]

HTML = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Riftward — 6 Cool Hero Info Layouts (Fixed-Width WC3 Console)</title>
<style>
  *, *::before, *::after {{ box-sizing: border-box; }}
  html, body {{
    margin: 0; padding: 0;
    font-family: var(--font-sans, system-ui, -apple-system, sans-serif);
    color: var(--foreground, #eef1f7);
  }}
  .wrap {{ width: 100%; display: flex; flex-direction: column; gap: 10px; }}
  .tabs6 {{ display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }}
  .tab {{
    display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 7px 10px;
    border-radius: var(--radius, 8px);
    border: 1px solid var(--border, rgba(255,255,255,0.12));
    background: var(--card, rgba(255,255,255,0.04));
    color: var(--foreground, #e8ecf4);
    font: inherit; font-size: 11px; font-weight: 700; cursor: pointer; text-align: left;
  }}
  .tab span {{ font-size: 10px; font-weight: 600; color: var(--muted-foreground, #9aa4b8); }}
  .tab.active {{ border-color: var(--primary, #a78bfa); background: var(--accent-surface, rgba(167,139,250,0.18)); }}
  .ctrl {{ display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: wrap; }}
  .grp {{
    display: inline-flex; padding: 3px; border-radius: var(--radius, 8px);
    background: var(--card, rgba(255,255,255,0.05));
    border: 1px solid var(--border, rgba(255,255,255,0.12)); gap: 3px; flex-wrap: wrap;
  }}
  .b {{
    padding: 4px 8px; border: 0; border-radius: calc(var(--radius, 8px) - 2px);
    background: transparent; color: var(--muted-foreground, #9aa4b8);
    font: inherit; font-size: 11px; font-weight: 600; cursor: pointer;
  }}
  .b.on {{ background: var(--primary, #7c3aed); color: var(--primary-foreground, #fff); }}
  .stage-box {{
    position: relative; width: 100%; aspect-ratio: 16 / 9; overflow: hidden;
    border-radius: var(--radius, 10px);
    border: 1px solid var(--border, rgba(255,255,255,0.14)); background: #0a0d12;
  }}
  .stage-inner {{ position: absolute; top: 0; left: 0; width: 1920px; height: 1080px; transform-origin: 0 0; }}
  .zoom-box {{
    position: relative; width: 100%; aspect-ratio: 1200 / 260; overflow: hidden;
    border-radius: var(--radius, 10px);
    border: 1px solid var(--border, rgba(255,255,255,0.14)); background: #090c11;
  }}
  .zoom-inner {{ position: absolute; top: 0; left: 0; width: 1200px; height: 260px; transform-origin: 0 0; }}
  .info {{
    padding: 9px 12px; border-radius: var(--radius, 8px);
    background: var(--card, rgba(255,255,255,0.04));
    border: 1px solid var(--border, rgba(255,255,255,0.12));
    display: flex; flex-direction: column; gap: 3px;
  }}
  .info .top {{ display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }}
  .info b {{ font-size: 13px; }}
  .info .badge {{ font-size: 10px; font-weight: 600; padding: 2px 7px; border-radius: 99px; background: var(--secondary, rgba(255,255,255,0.08)); }}
  .info p {{ margin: 0; font-size: 11.5px; color: var(--muted-foreground, #9aa4b8); line-height: 1.4; }}
  .grid6 {{ display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }}
  .card {{
    padding: 0; border: 1px solid var(--border, rgba(255,255,255,0.12));
    border-radius: var(--radius, 8px); background: var(--card, rgba(255,255,255,0.04));
    overflow: hidden; cursor: pointer; text-align: left; color: inherit; font: inherit;
  }}
  .card.active {{ border-color: var(--primary, #a78bfa); box-shadow: 0 0 0 1px var(--primary, #a78bfa); }}
  .card .zoom-box {{ border: 0; border-radius: 0; }}
  .foot {{ padding: 6px 9px; display: flex; align-items: baseline; justify-content: space-between; gap: 6px; }}
  .foot b {{ font-size: 11.5px; }}
  .foot span {{ font-size: 10px; color: var(--muted-foreground, #9aa4b8); }}
  @media (max-width: 520px) {{
    .tabs6 {{ grid-template-columns: repeat(2, minmax(0, 1fr)); }}
    .grid6 {{ grid-template-columns: 1fr; }}
  }}

  /* Scene & Fixed-Width WC3 Console CSS */
  .scene {{
    position: relative; width: 1920px; height: 1080px; overflow: hidden; user-select: none;
    background: #0a0c10; color: #f2efe9; font-family: 'Barlow', 'DejaVu Sans', system-ui, sans-serif;
    -webkit-font-smoothing: antialiased;
  }}
  .scene *, .zoom-wrap * {{ box-sizing: border-box; }}
  .zoom-wrap {{
    position: relative; width: 1200px; height: 260px; overflow: hidden; user-select: none;
    background: radial-gradient(ellipse at 50% 100%, #1c2430 0%, #0b0e14 85%);
    color: #f2efe9; font-family: 'Barlow', 'DejaVu Sans', system-ui, sans-serif;
  }}
  .scene .bg-img {{ position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }}
  .scene .vig {{ position: absolute; inset: 0; pointer-events: none; }}
  .num {{ font-variant-numeric: tabular-nums; }}
  .gi {{ display: inline-block; width: 1em; height: 1em; vertical-align: -0.14em; flex: none; }}
  .r-rare {{ border-color: #38bdf8 !important; }}
  .r-epic {{ border-color: #c084fc !important; }}
  .r-leg  {{ border-color: #f59e0b !important; }}
  .r-unc  {{ border-color: #4ade80 !important; }}

  /* FIXED WIDTH — NEVER COLLAPSES! */
  .wc-console {{
    position: absolute; bottom: 0; left: 50%; transform: translateX(-50%);
    width: 1148px; height: 214px;
    display: grid; grid-template-columns: 1fr 158px 238px;
    align-items: stretch;
  }}
  .hero-span {{ display: flex; align-items: stretch; min-width: 0; position: relative; z-index: 2; }}
  .wc-zone {{ padding: 9px 11px 11px; display: flex; flex-direction: column; justify-content: space-between; min-width: 0; position: relative; z-index: 2; }}
  .inv-grid {{ display: grid; grid-template-columns: repeat(2, 54px); grid-template-rows: repeat(3, 46px); gap: 5px; justify-content: center; }}
  .inv-slot {{ position: relative; overflow: hidden; display: grid; place-items: center; }}
  .inv-slot img {{ width: 100%; height: 100%; object-fit: cover; }}
  .cmd-grid {{ display: grid; grid-template-columns: repeat(3, 1fr); grid-template-rows: repeat(3, 1fr); gap: 5px; flex: 1; }}
  .cmd-cell {{ position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; padding: 2px; text-align: center; }}
  .cmd-cell .hk {{ position: absolute; top: 2px; right: 4px; font-size: 10px; font-weight: 900; line-height: 1; }}
  .cmd-cell .lb {{ font-size: 10px; font-weight: 700; line-height: 1; }}
  .tl-stack {{ position: absolute; top: 18px; left: 18px; display: flex; flex-direction: column; gap: 9px; }}
  .t-pip {{
    position: absolute; width: 20px; height: 20px; border-radius: 50%;
    background: radial-gradient(circle at 35% 30%, #fff7b8, #eab308 62%, #8a5108);
    color: #1c1002; display: grid; place-items: center; z-index: 6;
    box-shadow: 0 0 10px rgba(250,204,21,0.9), 0 0 0 2px #140f08;
  }}
  .wc-paint-av {{ position: relative; width: 88px; height: 88px; flex: none; z-index: 3; }}
  .wc-paint-av img.p {{ position: absolute; left: 16px; top: 18px; width: 56px; height: 56px; object-fit: cover; border-radius: 4px; }}
  .wc-paint-av img.f {{ position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; pointer-events: none; filter: drop-shadow(0 4px 8px rgba(0,0,0,0.82)); }}
</style>
</head>
<body>
{ICON_SPRITE_SVG}
{IMG_BANK_HTML}
<div class="wrap">
  <div class="tabs6" id="tabs6"></div>
  <div class="ctrl">
    <div class="grp" id="mode-grp">
      <button type="button" class="b on" data-m="hero">Hero Info</button>
      <button type="button" class="b" data-m="idle">Idle (Fixed)</button>
      <button type="button" class="b" data-m="tavern">Tavern [T]</button>
      <button type="button" class="b" data-m="armoury">Armoury [I]</button>
      <button type="button" class="b" data-m="portal">Portal [P]</button>
    </div>
    <div class="grp" id="hero-grp">
      <button type="button" class="b on" data-h="0">F1 Kaede</button>
      <button type="button" class="b" data-h="1">F2 Juno</button>
      <button type="button" class="b" data-h="2">F3 Orrin</button>
      <button type="button" class="b" data-h="3">F4 Lysa</button>
    </div>
    <div class="grp" id="skin-grp"></div>
  </div>
  <div class="stage-box"><div class="stage-inner" id="main-scene"></div></div>
  <div class="info" id="info"></div>
  <div class="grid6" id="grid6"></div>
</div>
<script>
const LAYOUTS = {json.dumps(LAYOUTS)};

function getImgs() {{
  const keys = ['bgDiorama','bgCombat','kaede','juno','orrin','lysa','figKaede','figHilde','figIlyra','figAurel',
    'iRift','iEmber','iCrown','iBoots','iCodex','eKnight','wcHuman','wcDrop','wcBtn','kbBronze','tGlass','tIron','tStone'];
  const m = {{}};
  for (const k of keys) {{ const el = document.getElementById('img-' + k); m[k] = el ? el.src : ''; }}
  return m;
}}
const A = getImgs();
const gi = (name, size = 18, color = '') =>
  `<svg class="gi" style="width:${{size}}px;height:${{size}}px;${{color ? 'color:' + color : ''}}"><use href="#gi-${{name}}"/></svg>`;

const SQUAD = [
  {{ id:'kaede', fig:'figKaede', name:'Kaede', cls:'Blade Dancer', atk:'Piercing', atkCol:'#38bdf8', key:'F1', lv:6, xp:72, xpTxt:'720 / 1000', hp:92, hpTxt:'920 / 1000', mp:77, mpTxt:'77 / 100', mpReg:'+4.2/s', star:true,
     dmg:118, dmgBonus:'+28', spd:'1.75', rng:'3.5', crit:'31%', str:20, agi:44, int:14, pri:'agi',
     radar:[0.88, 0.92, 0.82, 0.45, 0.94],
     matchup:[['Unarmored','125%','#4ade80'],['Light','115%','#4ade80'],['Heavy','75%','#f87171']],
     skills:[
       {{ ic:'wind',  nm:'Gale Step',  lv:'Lv1', st:'picked', col:'#38bdf8', cd:'' }},
       {{ ic:'star',  nm:'Pick Talent',lv:'Lv4', st:'ready',  col:'#fbbf24', cd:'+' }},
       {{ ic:'bolt',  nm:'Tempest',    lv:'Lv7', st:'locked', col:'#64748b', cd:'' }},
       {{ ic:'flame', nm:'Crimson Ult',lv:'Lv10',st:'ult',    col:'#c084fc', cd:'' }},
     ] }},
  {{ id:'juno', fig:'juno', name:'Juno', cls:'Rift Gunslinger', atk:'Piercing', atkCol:'#f59e0b', key:'F2', lv:4, xp:48, xpTxt:'340 / 700', hp:100, hpTxt:'760 / 760', mp:64, mpTxt:'64 / 100', mpReg:'+3.1/s', star:false,
     dmg:94, dmgBonus:'+18', spd:'1.45', rng:'6.5', crit:'26%', str:16, agi:36, int:18, pri:'agi',
     radar:[0.74, 0.78, 0.72, 0.94, 0.78],
     matchup:[['Unarmored','125%','#4ade80'],['Light','115%','#4ade80'],['Heavy','75%','#f87171']],
     skills:[
       {{ ic:'target',nm:'Ricochet',   lv:'Lv1', st:'picked', col:'#f59e0b', cd:'' }},
       {{ ic:'bolt',  nm:'Quickdraw',  lv:'Lv4', st:'picked', col:'#38bdf8', cd:'4s' }},
       {{ ic:'spark', nm:'Silver Shot',lv:'Lv7', st:'locked', col:'#64748b', cd:'' }},
       {{ ic:'flame', nm:'High Noon',  lv:'Lv10',st:'ult',    col:'#c084fc', cd:'' }},
     ] }},
  {{ id:'orrin', fig:'orrin', name:'Orrin', cls:'Astral Weaver', atk:'Arcane', atkCol:'#c084fc', key:'F3', lv:3, xp:61, xpTxt:'305 / 500', hp:88, hpTxt:'590 / 670', mp:94, mpTxt:'132 / 140', mpReg:'+6.4/s', star:false,
     dmg:78, dmgBonus:'+14', spd:'1.15', rng:'6.0', crit:'14%', str:12, agi:15, int:38, pri:'int',
     radar:[0.62, 0.56, 0.38, 0.88, 0.84],
     matchup:[['Heavy','130%','#4ade80'],['Arcane','100%','#cbd5e1'],['Light','80%','#f87171']],
     skills:[
       {{ ic:'spark', nm:'Starfall',   lv:'Lv1', st:'picked', col:'#c084fc', cd:'' }},
       {{ ic:'book',  nm:'Rift Echo',  lv:'Lv4', st:'locked', col:'#64748b', cd:'' }},
       {{ ic:'bolt',  nm:'Singularity',lv:'Lv7', st:'locked', col:'#64748b', cd:'' }},
       {{ ic:'portal',nm:'Supernova',  lv:'Lv10',st:'ult',    col:'#c084fc', cd:'' }},
     ] }},
  {{ id:'lysa', fig:'lysa', name:'Lysa', cls:'Hex Scholar', atk:'Arcane', atkCol:'#60a5fa', key:'F4', lv:3, xp:35, xpTxt:'175 / 500', hp:100, hpTxt:'610 / 610', mp:48, mpTxt:'68 / 140', mpReg:'+5.8/s', star:false,
     dmg:66, dmgBonus:'+10', spd:'1.10', rng:'6.2', crit:'12%', str:11, agi:14, int:34, pri:'int',
     radar:[0.54, 0.52, 0.34, 0.90, 0.76],
     matchup:[['Heavy','130%','#4ade80'],['Arcane','100%','#cbd5e1'],['Light','80%','#f87171']],
     skills:[
       {{ ic:'crystal',nm:'Rime Bind', lv:'Lv1', st:'picked', col:'#38bdf8', cd:'' }},
       {{ ic:'wind',   nm:'Frost Veil',lv:'Lv4', st:'locked', col:'#64748b', cd:'' }},
       {{ ic:'spark',  nm:'Glacier',   lv:'Lv7', st:'locked', col:'#64748b', cd:'' }},
       {{ ic:'book',   nm:'Absolute 0',lv:'Lv10',st:'ult',    col:'#c084fc', cd:'' }},
     ] }},
];

const STASH = [
  {{ img:'iRift', cls:'r-rare' }}, {{ img:'iEmber', cls:'r-epic' }}, {{ img:'iCrown', cls:'r-leg' }},
  {{ img:'iBoots', cls:'r-unc' }}, {{ img:'iCodex', cls:'r-rare' }}, null,
];
const OFFERS = [
  {{ fig:'figHilde', name:'Hilde', role:'STR · Heavy', cost:70,  col:'#f87171' }},
  {{ fig:'figIlyra', name:'Ilyra', role:'INT · Cel.',  cost:130, col:'#60a5fa' }},
  {{ fig:'figAurel', name:'Aurel', role:'STR · Cel.',  cost:180, col:'#fbbf24' }},
];
const ARMOURY = [
  {{ img:'iRift',  cls:'r-rare', col:'#38bdf8', name:'Riftblade',        stat:'+26 DMG · +10% Crit', cost:75,  locked:false }},
  {{ img:'iEmber', cls:'r-epic', col:'#c084fc', name:'Ember Heart',      stat:'+180 HP · Burn Aura', cost:120, locked:true }},
  {{ img:'iCrown', cls:'r-leg',  col:'#f59e0b', name:'Crossroads Crown', stat:'+12 All · +25% Mana', cost:185, locked:false }},
  {{ img:'iBoots', cls:'r-unc',  col:'#4ade80', name:'Windrunner Boots', stat:'+22% Attack Speed',   cost:55,  locked:false }},
];
const PORTALS = [
  {{ diff:1, col:'#7fd17f', lv:2, name:'Rift Vanguard', foe:'6 Rift Knights',  rew:'+95 Gold',   rewCol:'#f5d061', signed:true }},
  {{ diff:2, col:'#e8b54a', lv:3, name:'Void Raiders',  foe:'10 Swarmlings',   rew:'Rare Relic', rewCol:'#38bdf8', signed:false }},
  {{ diff:4, col:'#ef8a4a', lv:2, name:'Iron Bastion',  foe:'3 Siege Knights', rew:'+260 XP',    rewCol:'#c084fc', signed:false }},
];

const SKINS = {{
  carbon: {{
    label:'Carbon', font:"'Barlow',sans-serif",
    consoleBg:`linear-gradient(180deg,rgba(24,28,36,0.96),rgba(12,15,21,0.99)),url('${{A.tStone}}')`,
    consoleStyle:`border:1px solid #000;border-top:2px solid #59667d;border-bottom:none;box-shadow:inset 0 1px 0 rgba(255,255,255,0.16),0 -10px 30px rgba(0,0,0,0.88)`,
    topStyle:`background:rgba(16,19,25,0.94);border:1px solid #000;border-bottom:1.5px solid #59667d`,
    waveStyle:`background:rgba(20,24,32,0.95);border:1px solid #000;border-bottom:2px solid #d4a94d`,
    accent:'#d4a94d', accent2:'#38bdf8', ink:'#f1f5f9', sub:'#94a3b8',
    well:'#0b0e14', wellBorder:'#2f3847', div:'#2a3240',
    hp:'linear-gradient(180deg,#4ade80,#15803d)', mp:'linear-gradient(180deg,#38bdf8,#1d4ed8)',
    xp:'linear-gradient(90deg,#7c3aed,#d4a94d)',
    cmdBg:'#131822', cmdHi:'#1e4f37', heroFrame:null,
  }},
  wc3: {{
    label:'WC3 Timber', font:"'P052',Georgia,serif",
    consoleBg:`linear-gradient(180deg,rgba(30,22,15,0.96),rgba(14,10,7,0.99))`,
    consoleStyle:`border:12px solid transparent;border-bottom:none;border-image-source:url('${{A.wcDrop}}');border-image-slice:24 fill;border-image-repeat:stretch;filter:drop-shadow(0 -8px 24px rgba(0,0,0,0.88))`,
    topStyle:`border:10px solid transparent;border-top:none;border-image-source:url('${{A.wcDrop}}');border-image-slice:24 fill;border-image-repeat:stretch`,
    waveStyle:`padding:8px 34px 12px;border:10px solid transparent;border-top:none;border-image-source:url('${{A.wcBtn}}');border-image-slice:20 44 20 44 fill;border-image-repeat:stretch`,
    accent:'#e2be6b', accent2:'#60a5fa', ink:'#f6eedc', sub:'#b8a88e',
    well:'rgba(10,8,6,0.84)', wellBorder:'#755c35', div:'rgba(226,190,107,0.36)',
    hp:'linear-gradient(180deg,#4ade80,#15803d)', mp:'linear-gradient(180deg,#60a5fa,#1d4ed8)',
    xp:'linear-gradient(90deg,#6d28d9,#a855f7)',
    cmdBg:'linear-gradient(180deg,#281f16,#120e0a)', cmdHi:'linear-gradient(180deg,#1e4178,#102242)', heroFrame:A.wcHuman,
  }},
  hextech: {{
    label:'Hextech', font:"'P052',Georgia,serif",
    consoleBg:`radial-gradient(ellipse at 50% 0%,rgba(22,94,116,0.40),transparent 70%),linear-gradient(180deg,#0c2834 0%,#071922 65%,#041017 100%)`,
    consoleStyle:`border:2px solid #d6b368;border-bottom:none;box-shadow:inset 0 0 0 4px #051118,inset 0 0 0 5px rgba(214,179,104,0.5),0 -10px 32px rgba(0,0,0,0.88)`,
    topStyle:`background:linear-gradient(180deg,#0e2d3b,#06151d);border:2px solid #d6b368;border-top:none`,
    waveStyle:`background:linear-gradient(180deg,#103342,#071923);border:2px solid #d6b368;border-top:none;clip-path:polygon(0 0,100% 0,94% 100%,6% 100%);padding:8px 36px`,
    accent:'#e2c178', accent2:'#22d3ee', ink:'#f7f1e3', sub:'#92b6c7',
    well:'rgba(4,14,20,0.84)', wellBorder:'#8c723f', div:'rgba(214,179,104,0.40)',
    hp:'linear-gradient(180deg,#34d399,#0d9488)', mp:'linear-gradient(180deg,#38bdf8,#0284c7)',
    xp:'linear-gradient(90deg,#0891b2,#e2c178)',
    cmdBg:'linear-gradient(180deg,#123344,#071821)', cmdHi:'linear-gradient(180deg,#0e7490,#083344)', heroFrame:null,
  }},
  rift: {{
    label:'Riftlight v10', font:"'Barlow',sans-serif",
    consoleBg:`linear-gradient(165deg,rgba(22,17,44,0.88),rgba(10,8,22,0.96)),url('${{A.tGlass}}')`,
    consoleStyle:`border:1.5px solid rgba(203,188,255,0.52);border-bottom:none;border-radius:10px 10px 0 0;box-shadow:inset 0 2px 0 rgba(86,232,255,0.55),0 -12px 38px rgba(8,4,24,0.86)`,
    topStyle:`background:linear-gradient(165deg,rgba(22,17,44,0.86),rgba(10,8,22,0.94));border:1px solid rgba(203,188,255,0.44);border-top:none;border-radius:0 0 8px 8px`,
    waveStyle:`background:linear-gradient(165deg,rgba(26,19,52,0.92),rgba(11,9,26,0.96));border:1px solid rgba(203,188,255,0.55);border-top:none;border-radius:0 0 10px 10px;box-shadow:inset 0 -2px 0 #56e8ff`,
    accent:'#cbbcff', accent2:'#56e8ff', ink:'#f6f3ff', sub:'#ada2da',
    well:'rgba(8,6,20,0.78)', wellBorder:'rgba(203,188,255,0.34)', div:'rgba(203,188,255,0.24)',
    hp:'linear-gradient(90deg,#34d399,#56e8ff)', mp:'linear-gradient(90deg,#8b5cf6,#cbbcff)',
    xp:'linear-gradient(90deg,#7c3aed,#56e8ff)',
    cmdBg:'rgba(203,188,255,0.06)', cmdHi:'linear-gradient(180deg,#7c5cff,#4c34b8)', heroFrame:null,
  }},
  urushi: {{
    label:'Urushi', font:"'P052',Georgia,serif",
    consoleBg:`radial-gradient(ellipse at 50% 0%,rgba(201,51,38,0.22),transparent 60%),linear-gradient(180deg,#210a0c 0%,#100406 60%,#190709 100%)`,
    consoleStyle:`border-top:4px solid #dc2626;border-left:2px solid #e8c068;border-right:2px solid #e8c068;box-shadow:inset 0 2px 0 #f0cb75,0 -10px 30px rgba(0,0,0,0.90)`,
    topStyle:`background:linear-gradient(180deg,#250b0e,#110506);border-bottom:2.5px solid #e8c068;border-left:3px solid #dc2626`,
    waveStyle:`background:linear-gradient(180deg,#2a0d10,#130608);border-bottom:4px solid #dc2626;border-left:2px solid #f0cb75;border-right:2px solid #f0cb75`,
    accent:'#f0cb75', accent2:'#f87171', ink:'#fbf2e0', sub:'#cfb597',
    well:'rgba(10,3,5,0.86)', wellBorder:'#9c7236', div:'rgba(240,203,117,0.38)',
    hp:'linear-gradient(90deg,#b91c1c,#ef4444)', mp:'linear-gradient(90deg,#1d4ed8,#60a5fa)',
    xp:'linear-gradient(90deg,#b91c1c,#f0cb75)',
    cmdBg:'rgba(245,234,210,0.06)', cmdHi:'linear-gradient(180deg,#dc2626,#881313)', heroFrame:null,
  }},
  bronze: {{
    label:'Forged Bronze', font:"'C059','P052',Georgia,serif",
    consoleBg:`linear-gradient(180deg,rgba(32,24,18,0.96),rgba(14,10,8,0.99)),url('${{A.tIron}}')`,
    consoleStyle:`border:12px solid transparent;border-bottom:none;border-image-source:url('${{A.kbBronze}}');border-image-slice:16;border-image-repeat:stretch;box-shadow:0 -12px 34px rgba(0,0,0,0.92)`,
    topStyle:`background:rgba(24,18,14,0.95);border:2px solid #a87e48;border-top:none`,
    waveStyle:`background:rgba(28,20,15,0.96);border:2px solid #d6a868;border-top:none;border-radius:0 0 14px 14px`,
    accent:'#dfa964', accent2:'#ef4444', ink:'#f4ead8', sub:'#b29e86',
    well:'rgba(10,7,5,0.86)', wellBorder:'#755633', div:'rgba(214,168,104,0.36)',
    hp:'linear-gradient(180deg,#dc2626,#7f1d1d)', mp:'linear-gradient(180deg,#3b82f6,#1e3a8a)',
    xp:'linear-gradient(90deg,#92400e,#dfa964)',
    cmdBg:'#19130f', cmdHi:'linear-gradient(180deg,#a61d1d,#4c0b0b)', heroFrame:null,
  }},
}};

function xpRingSvg(pct, lv, size, strokeCol) {{
  const r = size / 2 - 4;
  const c = 2 * Math.PI * r;
  const off = c * (1 - pct / 100);
  return `
    <div style="position:relative;width:${{size}}px;height:${{size}}px;border-radius:50%;background:#0a0d13;box-shadow:0 2px 10px rgba(0,0,0,0.9);display:grid;place-items:center">
      <svg width="${{size}}" height="${{size}}" style="position:absolute;inset:0;transform:rotate(-90deg)">
        <circle cx="${{size/2}}" cy="${{size/2}}" r="${{r}}" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="3.5"/>
        <circle cx="${{size/2}}" cy="${{size/2}}" r="${{r}}" fill="none" stroke="${{strokeCol}}" stroke-width="3.5" stroke-dasharray="${{c.toFixed(1)}}" stroke-dashoffset="${{off.toFixed(1)}}" stroke-linecap="round"/>
      </svg>
      <span class="num" style="position:relative;font-family:Barlow,sans-serif;font-size:${{Math.round(size*0.42)}}px;font-weight:900;color:#fff">${{lv}}</span>
    </div>`;
}}

function attrOrb(col, val, primary) {{
  return `
    <div style="display:flex;align-items:center;gap:5px;font-family:Barlow,sans-serif">
      <span style="width:12px;height:12px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,${{col}} 55%,#000);box-shadow:${{primary?'0 0 0 2px #f5d061,0 0 9px '+col:'0 0 4px rgba(0,0,0,0.8)'}};flex:none"></span>
      <b class="num" style="font-size:13px;color:${{primary?'#fff':'#cbd5e1'}}">${{val}}</b>
    </div>`;
}}

function skillTile(sk, T, sz = 62) {{
  const ready = sk.st === 'ready';
  const picked = sk.st === 'picked';
  const ult = sk.st === 'ult';
  const bg = ready
    ? 'radial-gradient(circle at 50% 35%,rgba(251,191,36,0.34),rgba(120,53,15,0.85))'
    : picked
    ? `radial-gradient(circle at 50% 25%,${{sk.col}}33,rgba(8,11,17,0.95))`
    : 'linear-gradient(180deg,rgba(255,255,255,0.03),rgba(6,8,12,0.92))';
  const bdr = ready ? '#fbbf24' : picked ? sk.col : ult ? 'rgba(192,132,252,0.45)' : T.wellBorder;
  return `
    <div style="position:relative;width:${{sz}}px;height:${{sz}}px;background:${{bg}};border:2px solid ${{bdr}};border-radius:${{ult?'8px':'4px'}};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;box-shadow:${{ready?'0 0 16px rgba(251,191,36,0.5),inset 0 0 12px rgba(251,191,36,0.28)':'inset 0 1px 0 rgba(255,255,255,0.12),0 4px 10px rgba(0,0,0,0.65)'}}">
      ${{ready ? `<span style="position:absolute;top:-11px;left:50%;transform:translateX(-50%);padding:0 7px;background:linear-gradient(180deg,#fde047,#d97706);color:#1a0e02;font-family:Barlow,sans-serif;font-size:10px;font-weight:900;border-radius:3px;box-shadow:0 2px 6px rgba(0,0,0,0.8);white-space:nowrap">PICK +</span>` : ''}}
      <span style="position:absolute;top:2px;left:4px;font-family:Barlow,sans-serif;font-size:9px;font-weight:800;color:${{ready?'#fef08a':picked?sk.col:T.sub}}">${{sk.lv}}</span>
      ${{sk.cd && !ready ? `<span class="num" style="position:absolute;top:2px;right:4px;font-family:Barlow,sans-serif;font-size:9px;font-weight:800;color:#93c5fd">${{sk.cd}}</span>` : ''}}
      <div style="color:${{ready?'#fef08a':picked?sk.col:T.sub}};opacity:${{picked||ready?1:0.42}};margin-top:4px">${{gi(sk.ic, Math.round(sz*0.42))}}</div>
      <div style="font-family:Barlow,sans-serif;font-size:9.5px;font-weight:800;color:${{ready?'#fff':picked?T.ink:T.sub}};opacity:${{picked||ready?1:0.6}};max-width:${{sz-6}}px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${{sk.nm}}</div>
    </div>`;
}}

function renderHeroLayout(layoutId, H, T) {{
  const isKaede = H.fig === 'figKaede';
  const portraitImg = `<img src="${{A[H.fig]}}" style="position:absolute;left:50%;top:${{isKaede?'-10px':'0'}};transform:translateX(-50%);height:${{isKaede?'176px':'100%'}};width:${{isKaede?'auto':'100%'}};object-fit:cover;filter:drop-shadow(0 4px 10px rgba(0,0,0,0.85))">`;

  /* 01 · DOTA 2 MOBA CORE */
  if (layoutId === '01') {{
    return `
      <div class="hero-span" style="border-right:1px solid ${{T.div}};padding:10px 14px 11px;gap:14px;align-items:stretch">
        <!-- Portrait + Circular XP Level Ring + Micro Stat Rail (Zero text labels!) -->
        <div style="display:flex;gap:10px;align-items:stretch;flex:none">
          <div style="position:relative;width:136px;background:radial-gradient(circle at 50% 30%,rgba(255,255,255,0.12),#06080d 82%);border:1.5px solid ${{T.accent}};overflow:visible">
            <div style="position:absolute;inset:0;overflow:hidden">${{portraitImg}}</div>
            <div style="position:absolute;left:0;right:0;bottom:0;padding:3px 6px 3px 40px;background:linear-gradient(180deg,transparent,rgba(5,7,11,0.92));font-size:13px;font-weight:900;letter-spacing:0.03em;color:${{T.ink}}">${{H.name.toUpperCase()}}</div>
            <div style="position:absolute;left:-8px;bottom:-1px;z-index:5">${{xpRingSvg(H.xp, H.lv, 40, T.accent)}}</div>
          </div>
          <!-- Dota micro-stat & attribute orb column (ZERO words!) -->
          <div style="display:flex;flex-direction:column;justify-content:space-between;padding:4px 8px;width:96px;background:${{T.well}};border:1px solid ${{T.wellBorder}};font-family:Barlow,sans-serif">
            <div style="display:flex;align-items:center;justify-content:space-between;font-size:12px"><span style="color:${{T.accent}}">${{gi('swords',13)}}</span><span class="num"><b>${{H.dmg}}</b><em style="color:#4ade80;font-style:normal;font-size:10px;margin-left:2px">${{H.dmgBonus}}</em></span></div>
            <div style="display:flex;align-items:center;justify-content:space-between;font-size:12px"><span style="color:#38bdf8">${{gi('bolt',13)}}</span><b class="num">${{H.spd}}/s</b></div>
            <div style="display:flex;align-items:center;justify-content:space-between;font-size:12px"><span style="color:#fbbf24">${{gi('spark',13)}}</span><b class="num">${{H.crit}}</b></div>
            <div style="height:1px;background:${{T.div}};margin:1px 0"></div>
            <div style="display:flex;flex-direction:column;gap:4px">
              ${{attrOrb('#ef4444', H.str, H.pri==='str')}}
              ${{attrOrb('#22c55e', H.agi, H.pri==='agi')}}
              ${{attrOrb('#38bdf8', H.int, H.pri==='int')}}
            </div>
          </div>
        </div>
        <!-- Center: Big Talent/Skill Medallions + Gleaming Full-Width HP/MP/XP Bars -->
        <div style="flex:1;display:flex;flex-direction:column;justify-content:space-between;min-width:0">
          <div style="display:flex;align-items:center;justify-content:space-between;font-family:Barlow,sans-serif">
            <div style="display:flex;align-items:center;gap:8px">
              <span style="font-size:12px;font-weight:800;color:${{T.sub}}">${{H.cls}}</span>
              <span style="padding:1px 7px;background:${{H.atkCol}}22;border:1px solid ${{H.atkCol}}77;color:${{H.atkCol}};font-size:10px;font-weight:800;border-radius:3px">${{H.atk}}</span>
            </div>
            <div style="display:flex;gap:6px;font-size:10.5px;font-weight:800" class="num">
              ${{H.matchup.map(([k,v,c])=>`<span style="color:${{c}}">${{k.slice(0,5)}} ${{v}}</span>`).join('<span style="opacity:0.3">·</span>')}}
            </div>
          </div>
          <!-- 4 Big Skill/Talent Medallions -->
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:6px 4px 2px">
            <div style="width:52px;height:52px;border-radius:50%;background:radial-gradient(circle,#1e293b,#090d14);border:2px solid ${{T.accent}};display:flex;flex-direction:column;align-items:center;justify-content:center;flex:none;box-shadow:inset 0 0 12px rgba(0,0,0,0.8)">
              <span style="color:${{T.accent}}">${{gi('target',22)}}</span>
              <span class="num" style="font-family:Barlow,sans-serif;font-size:9px;font-weight:800;color:${{T.sub}}">${{H.rng}}r</span>
            </div>
            <div style="display:flex;gap:10px;flex:1;justify-content:space-between">
              ${{H.skills.map(sk => skillTile(sk, T, 68)).join('')}}
            </div>
          </div>
          <!-- Full-Width Gleaming Bars -->
          <div style="display:flex;flex-direction:column;gap:5px;font-family:Barlow,sans-serif">
            <div style="position:relative;height:20px;background:#09100c;border:1px solid rgba(74,222,128,0.35);border-radius:2px;overflow:hidden">
              <i style="display:block;width:${{H.hp}}%;height:100%;background:${{T.hp}}"></i>
              <span class="num" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:900;color:#fff;text-shadow:0 1px 3px #000">${{H.hpTxt}}</span>
              <span class="num" style="position:absolute;right:8px;top:50%;transform:translateY(-50%);font-size:10px;font-weight:800;color:#bbf7d0">XP ${{H.xp}}%</span>
            </div>
            <div style="position:relative;height:18px;background:#080e18;border:1px solid rgba(56,189,248,0.35);border-radius:2px;overflow:hidden">
              <i style="display:block;width:${{H.mp}}%;height:100%;background:${{T.mp}}"></i>
              <span class="num" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:900;color:#fff;text-shadow:0 1px 3px #000">${{H.mpTxt}}</span>
              <span class="num" style="position:absolute;right:8px;top:50%;transform:translateY(-50%);font-size:10px;font-weight:800;color:#bae6fd">${{H.mpReg}}</span>
            </div>
          </div>
        </div>
      </div>`;
  }}

  /* 02 · WARCRAFT III REFORGED CLASSIC CREST */
  if (layoutId === '02') {{
    return `
      <div class="hero-span" style="border-right:1px solid ${{T.div}};padding:10px 14px 11px;gap:14px;align-items:stretch">
        <!-- Classic WC3 Portrait + HP/MP stacked underneath -->
        <div style="width:146px;display:flex;flex-direction:column;gap:5px;flex:none">
          <div style="position:relative;flex:1;background:radial-gradient(circle at 50% 30%,rgba(255,255,255,0.12),#06080c 85%);border:2px solid ${{T.accent}};overflow:hidden">
            ${{portraitImg}}
            <span class="num" style="position:absolute;bottom:3px;right:4px;padding:1px 6px;background:rgba(0,0,0,0.85);border:1px solid ${{T.accent}};font-family:Barlow,sans-serif;font-size:11px;font-weight:900;color:${{T.accent}}">Lv ${{H.lv}}</span>
          </div>
          <div style="position:relative;height:14px;background:#080c0a;border:1px solid rgba(255,255,255,0.16)"><i style="display:block;width:${{H.hp}}%;height:100%;background:${{T.hp}}"></i><span class="num" style="position:absolute;inset:0;display:grid;place-items:center;font-family:Barlow,sans-serif;font-size:10px;font-weight:900;color:#fff;text-shadow:0 1px 2px #000">${{H.hpTxt}}</span></div>
          <div style="position:relative;height:13px;background:#080c14;border:1px solid rgba(255,255,255,0.14)"><i style="display:block;width:${{H.mp}}%;height:100%;background:${{T.mp}}"></i><span class="num" style="position:absolute;inset:0;display:grid;place-items:center;font-family:Barlow,sans-serif;font-size:10px;font-weight:800;color:#fff;text-shadow:0 1px 2px #000">${{H.mpTxt}}</span></div>
        </div>
        <!-- Iconic WC3 Segmented Purple Level Bar + Big Attack/Attribute Medallions + Talent Constellation -->
        <div style="flex:1;display:flex;flex-direction:column;justify-content:space-between;min-width:0">
          <div style="text-align:center">
            <div style="font-size:20px;font-weight:900;letter-spacing:0.04em;color:${{T.ink}};line-height:1">${{H.name}}</div>
            <!-- Famous Warcraft III purple XP bar with class text INSIDE -->
            <div style="position:relative;height:20px;margin-top:5px;background:#120d1e;border:1.5px solid ${{T.accent}};overflow:hidden">
              <i style="display:block;width:${{H.xp}}%;height:100%;background:linear-gradient(180deg,#9333ea,#581c87)"></i>
              <div style="position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0 19.6%,rgba(0,0,0,0.45) 19.6% 20%)"></div>
              <span style="position:absolute;inset:0;display:grid;place-items:center;font-family:Barlow,sans-serif;font-size:11.5px;font-weight:800;color:#fff;text-shadow:0 1px 3px #000">Level ${{H.lv}} ${{H.cls}}</span>
            </div>
          </div>
          <!-- Middle: 2 Sculpted Combat Emblems + 3 Attribute Gems -->
          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;font-family:Barlow,sans-serif">
            <!-- Attack Medallion -->
            <div style="display:flex;align-items:center;gap:9px;padding:6px 8px;background:${{T.well}};border:1px solid ${{T.wellBorder}}">
              <div style="width:42px;height:42px;background:radial-gradient(circle at 35% 30%,#433219,#140e08);border:1.5px solid ${{T.accent}};display:grid;place-items:center;color:${{T.accent}};flex:none">${{gi('swords',24)}}</div>
              <div>
                <div class="num" style="font-size:18px;font-weight:900;line-height:1;color:${{T.ink}}">${{H.dmg}}</div>
                <div style="font-size:10px;font-weight:700;color:${{H.atkCol}};margin-top:2px">${{H.atk}}</div>
                <div class="num" style="font-size:10px;color:${{T.sub}}">${{H.spd}}/s · ${{H.rng}}r</div>
              </div>
            </div>
            <!-- Crit & Matchup Medallion -->
            <div style="display:flex;align-items:center;gap:9px;padding:6px 8px;background:${{T.well}};border:1px solid ${{T.wellBorder}}">
              <div style="width:42px;height:42px;background:radial-gradient(circle at 35% 30%,#3b1d45,#120917);border:1.5px solid #c084fc;display:grid;place-items:center;color:#e9d5ff;flex:none">${{gi('spark',24)}}</div>
              <div>
                <div class="num" style="font-size:18px;font-weight:900;line-height:1;color:${{T.ink}}">${{H.crit}}</div>
                <div style="font-size:10px;font-weight:700;color:#4ade80;margin-top:2px">↑ ${{H.matchup[0][0].slice(0,5)}} ${{H.matchup[0][1]}}</div>
                <div style="font-size:10px;font-weight:700;color:#f87171">↓ ${{H.matchup[2][0].slice(0,5)}} ${{H.matchup[2][1]}}</div>
              </div>
            </div>
            <!-- WC3 Attribute Trio -->
            <div style="display:flex;flex-direction:column;justify-content:center;gap:3px;padding:5px 10px;background:${{T.well}};border:1px solid ${{T.wellBorder}}">
              ${{[['fist','#ef4444','STR',H.str,H.pri==='str'],['feather','#22c55e','AGI',H.agi,H.pri==='agi'],['book','#38bdf8','INT',H.int,H.pri==='int']].map(([ic,c,lb,v,p])=>`
                <div style="display:flex;align-items:center;justify-content:space-between;font-size:12px">
                  <span style="display:flex;align-items:center;gap:5px;color:${{p?c:T.sub}};font-weight:${{p?900:700}}"><span style="color:${{c}}">${{gi(ic,12)}}</span>${{lb}}</span>
                  <b class="num" style="color:${{p?'#fff':T.sub}};${{p?'text-shadow:0 0 8px '+c:''}}">${{v}}</b>
                </div>`).join('')}}
            </div>
          </div>
          <!-- Connected Talent Constellation Rail -->
          <div style="position:relative;display:flex;align-items:center;justify-content:space-between;padding:0 10px">
            <div style="position:absolute;left:24px;right:24px;top:50%;height:2px;background:linear-gradient(90deg,${{T.accent}},rgba(255,255,255,0.14));z-index:0"></div>
            ${{H.skills.map(sk=>`
              <div style="position:relative;z-index:1;display:flex;align-items:center;gap:6px;padding:4px 9px 4px 5px;border-radius:99px;background:${{sk.st==='ready'?'linear-gradient(90deg,#92400e,#b45309)':T.well}};border:1.5px solid ${{sk.st==='ready'?'#fbbf24':sk.st==='picked'?sk.col:T.wellBorder}};box-shadow:${{sk.st==='ready'?'0 0 12px rgba(251,191,36,0.55)':'0 2px 6px rgba(0,0,0,0.6)'}}">
                <span style="width:22px;height:22px;border-radius:50%;background:rgba(0,0,0,0.55);display:grid;place-items:center;color:${{sk.st==='ready'?'#fef08a':sk.st==='picked'?sk.col:T.sub}}">${{gi(sk.ic,12)}}</span>
                <span style="font-family:Barlow,sans-serif;font-size:10.5px;font-weight:800;color:${{sk.st==='ready'?'#fff':sk.st==='picked'?T.ink:T.sub}}">${{sk.st==='ready'?'★ Lv4 Pick':sk.nm}}</span>
              </div>`).join('')}}
          </div>
        </div>
      </div>`;
  }}

  /* 03 · HEXTECH ORB & SKILL DECK (League / Arcane) */
  if (layoutId === '03') {{
    const r = 64, c = 2 * Math.PI * r, off = c * (1 - H.xp / 100);
    return `
      <div class="hero-span" style="border-right:1px solid ${{T.div}};padding:10px 14px 11px;gap:14px;align-items:center">
        <!-- Circular Portrait Haloed by Glowing XP Arc + Side Micro-Stats -->
        <div style="display:flex;align-items:center;gap:10px;flex:none">
          <div style="position:relative;width:140px;height:140px;flex:none">
            <svg width="140" height="140" style="position:absolute;inset:0;transform:rotate(-90deg)">
              <circle cx="70" cy="70" r="${{r}}" fill="#070a10" stroke="rgba(255,255,255,0.12)" stroke-width="5"/>
              <circle cx="70" cy="70" r="${{r}}" fill="none" stroke="${{T.accent}}" stroke-width="5" stroke-dasharray="${{c.toFixed(1)}}" stroke-dashoffset="${{off.toFixed(1)}}" stroke-linecap="round"/>
            </svg>
            <div style="position:absolute;inset:9px;border-radius:50%;overflow:hidden;border:2px solid ${{T.wellBorder}};background:radial-gradient(circle at 50% 30%,rgba(255,255,255,0.12),#05070c)">
              <img src="${{A[H.id]}}" style="width:100%;height:100%;object-fit:cover">
            </div>
            <span class="num" style="position:absolute;bottom:2px;right:4px;width:32px;height:32px;border-radius:50%;background:linear-gradient(180deg,#252d3d,#0c1018);border:2px solid ${{T.accent}};display:grid;place-items:center;font-family:Barlow,sans-serif;font-size:14px;font-weight:900;color:${{T.accent}};box-shadow:0 3px 10px #000">${{H.lv}}</span>
          </div>
          <!-- Vertical Hextech Stat Pips -->
          <div style="display:flex;flex-direction:column;gap:7px;font-family:Barlow,sans-serif;width:74px">
            ${{[['swords',H.dmg,T.accent],['bolt',H.spd,'#38bdf8'],['target',H.rng,'#a78bfa'],['spark',H.crit,'#fbbf24']].map(([ic,v,col])=>`
              <div style="display:flex;align-items:center;gap:6px;font-size:13px">
                <span style="color:${{col}}">${{gi(ic,14)}}</span><b class="num" style="color:${{T.ink}}">${{v}}</b>
              </div>`).join('')}}
          </div>
        </div>
        <!-- Center Skill Deck + Bars + Gemstone Attribute Footer -->
        <div style="flex:1;height:100%;display:flex;flex-direction:column;justify-content:space-between;min-width:0">
          <div style="display:flex;align-items:baseline;justify-content:space-between">
            <div><b style="font-size:18px;color:${{T.ink}}">${{H.name}}</b> <span style="font-family:Barlow,sans-serif;font-size:12px;color:${{T.sub}};margin-left:6px">${{H.cls}} · <b style="color:${{H.atkCol}}">${{H.atk}}</b></span></div>
            <div style="display:flex;gap:10px;align-items:center">
              ${{attrOrb('#ef4444', H.str, H.pri==='str')}}
              ${{attrOrb('#22c55e', H.agi, H.pri==='agi')}}
              ${{attrOrb('#38bdf8', H.int, H.pri==='int')}}
            </div>
          </div>
          <!-- Big Skill Cards -->
          <div style="display:flex;justify-content:space-between;gap:10px;padding:6px 0 2px">
            ${{H.skills.map(sk => skillTile(sk, T, 74)).join('')}}
          </div>
          <!-- Stacked Health + Mana + Hairline XP -->
          <div style="display:flex;flex-direction:column;gap:4px;font-family:Barlow,sans-serif">
            <div style="display:grid;grid-template-columns:1.3fr 1fr;gap:6px">
              <div style="position:relative;height:18px;background:#09100c;border:1px solid rgba(74,222,128,0.35)"><i style="display:block;width:${{H.hp}}%;height:100%;background:${{T.hp}}"></i><span class="num" style="position:absolute;inset:0;display:grid;place-items:center;font-size:11px;font-weight:900;color:#fff;text-shadow:0 1px 2px #000">${{H.hpTxt}}</span></div>
              <div style="position:relative;height:18px;background:#080e18;border:1px solid rgba(56,189,248,0.35)"><i style="display:block;width:${{H.mp}}%;height:100%;background:${{T.mp}}"></i><span class="num" style="position:absolute;inset:0;display:grid;place-items:center;font-size:11px;font-weight:900;color:#fff;text-shadow:0 1px 2px #000">${{H.mpTxt}}</span></div>
            </div>
            <div style="height:4px;background:rgba(255,255,255,0.1);overflow:hidden"><i style="display:block;width:${{H.xp}}%;height:100%;background:${{T.xp}}"></i></div>
          </div>
        </div>
      </div>`;
  }}

  /* 04 · RPG RADAR PENTAGON & ASCENSION (Persona / Fire Emblem) */
  if (layoutId === '04') {{
    const cx = 105, cy = 83, rad = 46;
    const labels = [
      ['DMG', String(H.dmg), 0],
      ['SPD', H.spd, 1],
      ['CRIT', H.crit, 2],
      ['RNG', H.rng, 3],
      [H.pri.toUpperCase(), String(H[H.pri]), 4],
    ];
    const pt = (i, r) => {{
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
      return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    }};
    const ringPoly = (f) => [0,1,2,3,4].map(i => pt(i, rad * f).map(n => n.toFixed(1)).join(',')).join(' ');
    const dataPoly = H.radar.map((v, i) => pt(i, rad * v).map(n => n.toFixed(1)).join(',')).join(' ');
    return `
      <div class="hero-span" style="border-right:1px solid ${{T.div}};padding:10px 14px 11px;gap:12px;align-items:stretch">
        <!-- Portrait with diagonal HP/MP -->
        <div style="width:138px;display:flex;flex-direction:column;gap:5px;flex:none">
          <div style="position:relative;flex:1;background:radial-gradient(circle at 50% 30%,rgba(255,255,255,0.14),#05070c 85%);border:1.5px solid ${{T.accent}};overflow:hidden">
            ${{portraitImg}}
            <div style="position:absolute;top:4px;left:4px;padding:1px 7px;background:${{T.accent}};color:#090b10;font-family:Barlow,sans-serif;font-size:11px;font-weight:900">LV ${{H.lv}}</div>
            <div style="position:absolute;left:0;right:0;bottom:0;padding:4px 7px;background:linear-gradient(180deg,transparent,rgba(5,7,12,0.94));font-size:15px;font-weight:900">${{H.name}}</div>
          </div>
          <div style="height:10px;background:#080c0a"><i style="display:block;width:${{H.hp}}%;height:100%;background:${{T.hp}}"></i></div>
          <div style="height:8px;background:#080c14"><i style="display:block;width:${{H.mp}}%;height:100%;background:${{T.mp}}"></i></div>
        </div>
        <!-- Live 5-Axis SVG Combat Radar -->
        <div style="width:214px;background:radial-gradient(circle at 50% 50%,${{T.accent}}18,transparent 72%),${{T.well}};border:1px solid ${{T.wellBorder}};display:flex;align-items:center;justify-content:center;flex:none">
          <svg viewBox="0 0 210 166" style="width:210px;height:166px;display:block">
            <polygon points="${{ringPoly(1)}}" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="1"/>
            <polygon points="${{ringPoly(0.66)}}" fill="none" stroke="rgba(255,255,255,0.09)" stroke-width="1"/>
            <polygon points="${{ringPoly(0.33)}}" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="1"/>
            ${{[0,1,2,3,4].map(i => {{ const [x,y] = pt(i, rad); return `<line x1="${{cx}}" y1="${{cy}}" x2="${{x.toFixed(1)}}" y2="${{y.toFixed(1)}}" stroke="rgba(255,255,255,0.10)" stroke-width="1"/>`; }}).join('')}}
            <polygon points="${{dataPoly}}" fill="${{T.accent2}}" fill-opacity="0.28" stroke="${{T.accent2}}" stroke-width="2"/>
            ${{H.radar.map((v,i) => {{ const [x,y] = pt(i, rad*v); return `<circle cx="${{x.toFixed(1)}}" cy="${{y.toFixed(1)}}" r="3.2" fill="${{T.accent}}"/>`; }}).join('')}}
            ${{labels.map(([lb,val,i]) => {{
              const [x,y] = pt(i, rad + 18);
              const dy = i === 0 ? -4 : (i === 2 || i === 3) ? 8 : 3;
              const anchor = i === 1 ? 'start' : i === 4 ? 'end' : 'middle';
              const dx = i === 1 ? -14 : i === 4 ? 14 : 0;
              return `<text x="${{(x+dx).toFixed(1)}}" y="${{(y+dy).toFixed(1)}}" text-anchor="${{anchor}}" font-family="Barlow,sans-serif" font-size="9.5" font-weight="800" fill="${{T.sub}}">${{lb}} <tspan fill="#fff">${{val}}</tspan></text>`;
            }}).join('')}}
          </svg>
        </div>
        <!-- Right: Talent Ascension Tiles + Matchup + Attributes -->
        <div style="flex:1;display:flex;flex-direction:column;justify-content:space-between;min-width:0;font-family:Barlow,sans-serif">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <span style="font-size:13px;font-weight:800;color:${{T.ink}}">${{H.cls}} <span style="color:${{H.atkCol}}">· ${{H.atk}}</span></span>
            <div style="display:flex;gap:10px">
              ${{attrOrb('#ef4444', H.str, H.pri==='str')}}
              ${{attrOrb('#22c55e', H.agi, H.pri==='agi')}}
              ${{attrOrb('#38bdf8', H.int, H.pri==='int')}}
            </div>
          </div>
          <!-- 4 Ascension Skill Tiles -->
          <div style="display:flex;justify-content:space-between;gap:8px;padding:6px 0 2px">
            ${{H.skills.map(sk => skillTile(sk, T, 62)).join('')}}
          </div>
          <!-- XP & Armor Matchup Strip -->
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
            <div style="flex:1;min-width:0">
              <div style="display:flex;justify-content:space-between;font-size:10px;font-weight:700;color:${{T.sub}};margin-bottom:2px;white-space:nowrap"><span>XP</span><span class="num" style="color:${{T.accent}}">${{H.xp}}%</span></div>
              <div style="height:6px;background:${{T.well}};border:1px solid ${{T.wellBorder}}"><i style="display:block;width:${{H.xp}}%;height:100%;background:${{T.xp}}"></i></div>
            </div>
            <div style="display:flex;gap:4px;font-size:10px;font-weight:800;flex:none" class="num">
              ${{H.matchup.map(([k,v,c])=>`<span style="padding:3px 5px;background:${{T.well}};border:1px solid ${{c}}55;color:${{c}}">${{k.slice(0,3)}} ${{v}}</span>`).join('')}}
            </div>
          </div>
        </div>
      </div>`;
  }}

  /* 05 · TACTICAL MATCHUP & EDITORIAL BAND (BG3 / Unicorn Overlord) */
  if (layoutId === '05') {{
    return `
      <div class="hero-span" style="border-right:1px solid ${{T.div}};padding:10px 14px 11px;gap:12px;align-items:stretch">
        <!-- Tall Portrait with Riveted Attribute Gem Triad across Bottom -->
        <div style="position:relative;width:144px;background:radial-gradient(circle at 50% 30%,rgba(255,255,255,0.12),#06080c 85%);border:1.5px solid ${{T.accent}};overflow:hidden;flex:none">
          ${{portraitImg}}
          <span class="num" style="position:absolute;top:5px;left:5px;padding:1px 7px;background:rgba(0,0,0,0.84);border:1px solid ${{T.accent}};font-family:Barlow,sans-serif;font-size:11px;font-weight:900;color:${{T.accent}}">Lv ${{H.lv}}</span>
          <div style="position:absolute;left:0;right:0;bottom:0;display:grid;grid-template-columns:repeat(3,1fr);background:rgba(6,8,12,0.92);border-top:1px solid ${{T.accent}}88;padding:4px 2px;font-family:Barlow,sans-serif">
            ${{[['#ef4444','STR',H.str,H.pri==='str'],['#22c55e','AGI',H.agi,H.pri==='agi'],['#38bdf8','INT',H.int,H.pri==='int']].map(([c,lb,v,p])=>`
              <div style="text-align:center;border-right:1px solid rgba(255,255,255,0.08)">
                <div style="font-size:8.5px;font-weight:800;color:${{c}}">${{p?'★':''}}${{lb}}</div>
                <div class="num" style="font-size:13px;font-weight:900;color:${{p?'#fff':'#cbd5e1'}}">${{v}}</div>
              </div>`).join('')}}
          </div>
        </div>
        <!-- Center: Editorial Stat Band (ZERO nested boxes!) + Matchup + 4 Illuminated Tiles -->
        <div style="flex:1;display:flex;flex-direction:column;justify-content:space-between;min-width:0">
          <!-- Header + Inline Matchup Strip -->
          <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid ${{T.div}};padding-bottom:5px">
            <div><b style="font-size:20px;color:${{T.ink}}">${{H.name}}</b> <span style="font-family:Barlow,sans-serif;font-size:12px;color:${{T.sub}};margin-left:6px">${{H.cls}}</span></div>
            <div style="display:flex;align-items:center;gap:6px;font-family:Barlow,sans-serif;font-size:11px;font-weight:800" class="num">
              <span style="padding:2px 7px;background:${{H.atkCol}}22;border:1px solid ${{H.atkCol}}88;color:${{H.atkCol}}">${{H.atk}}</span>
              ${{H.matchup.map(([k,v,c])=>`<span style="color:${{c}}">${{k.slice(0,5)}} ${{v}}</span>`).join('<span style="opacity:0.3">·</span>')}}
            </div>
          </div>
          <!-- Open Editorial Stat Band + 4 Talent Tiles Side-by-Side -->
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding-top:4px">
            <div style="display:grid;grid-template-columns:repeat(2,auto);gap:10px 14px;font-family:Barlow,sans-serif">
              ${{[['swords',H.dmg,H.dmgBonus,T.accent],['bolt',H.spd+'/s','','#38bdf8'],['spark',H.crit,'','#fbbf24'],['target',H.rng,'','#a78bfa']].map(([ic,v,ex,c])=>`
                <div style="display:flex;align-items:center;gap:6px;white-space:nowrap">
                  <span style="color:${{c}}">${{gi(ic,16)}}</span>
                  <span class="num" style="font-size:17px;font-weight:900;color:${{T.ink}};line-height:1">${{v}}<em style="font-style:normal;font-size:10.5px;color:#4ade80;margin-left:2px">${{ex}}</em></span>
                </div>`).join('')}}
            </div>
            <div style="width:1px;height:60px;background:${{T.div}};flex:none"></div>
            <div style="display:flex;gap:7px;flex:none">
              ${{H.skills.map(sk => skillTile(sk, T, 58)).join('')}}
            </div>
          </div>
          <!-- Unified Bottom HP / MP / XP Triple Strip -->
          <div style="display:grid;grid-template-columns:1.2fr 1fr 0.9fr;gap:8px;font-family:Barlow,sans-serif">
            <div style="position:relative;height:16px;background:#08100b;border:1px solid rgba(74,222,128,0.3)"><i style="display:block;width:${{H.hp}}%;height:100%;background:${{T.hp}}"></i><span class="num" style="position:absolute;inset:0;display:grid;place-items:center;font-size:10px;font-weight:900;color:#fff;text-shadow:0 1px 2px #000">HP ${{H.hpTxt}}</span></div>
            <div style="position:relative;height:16px;background:#080e18;border:1px solid rgba(56,189,248,0.3)"><i style="display:block;width:${{H.mp}}%;height:100%;background:${{T.mp}}"></i><span class="num" style="position:absolute;inset:0;display:grid;place-items:center;font-size:10px;font-weight:900;color:#fff;text-shadow:0 1px 2px #000">MP ${{H.mpTxt}}</span></div>
            <div style="position:relative;height:16px;background:#100a1c;border:1px solid rgba(192,132,252,0.35)"><i style="display:block;width:${{H.xp}}%;height:100%;background:${{T.xp}}"></i><span class="num" style="position:absolute;inset:0;display:grid;place-items:center;font-size:10px;font-weight:800;color:#fff;text-shadow:0 1px 2px #000">XP ${{H.xp}}%</span></div>
          </div>
        </div>
      </div>`;
  }}

  /* 06 · ESPORTS FOCAL GAUGES (Pro HUD / Valorant) */
  const priCol = H.pri === 'str' ? '#ef4444' : H.pri === 'agi' ? '#22c55e' : '#38bdf8';
  return `
    <div class="hero-span" style="border-right:1px solid ${{T.div}};padding:10px 14px 11px;gap:14px;align-items:stretch">
      <!-- Square Portrait with Primary-Attribute Neon Edge Glow -->
      <div style="width:144px;display:flex;flex-direction:column;gap:5px;flex:none">
        <div style="position:relative;flex:1;background:radial-gradient(circle at 50% 35%,${{priCol}}28,#05070c 82%);border-left:4px solid ${{priCol}};border-top:1px solid rgba(255,255,255,0.16);border-right:1px solid rgba(255,255,255,0.12);overflow:hidden">
          ${{portraitImg}}
          <span class="num" style="position:absolute;top:4px;right:6px;font-family:Barlow,sans-serif;font-size:24px;font-weight:900;line-height:1;color:#fff;opacity:0.9;text-shadow:0 2px 8px #000">0${{H.lv}}</span>
          <div style="position:absolute;left:0;right:0;bottom:0;padding:3px 7px;background:linear-gradient(180deg,transparent,rgba(4,6,10,0.92));font-family:Barlow,sans-serif;font-size:13px;font-weight:900;letter-spacing:0.04em">${{H.name.toUpperCase()}}</div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px">
          <div style="height:6px;background:#0a120d"><i style="display:block;width:${{H.hp}}%;height:100%;background:${{T.hp}}"></i></div>
          <div style="height:6px;background:#09101c"><i style="display:block;width:${{H.mp}}%;height:100%;background:${{T.mp}}"></i></div>
        </div>
      </div>
      <!-- Giant Focal DMG Numeral + Proportional Attribute Micro-Bars + Glass Talent Dock -->
      <div style="flex:1;display:flex;flex-direction:column;justify-content:space-between;min-width:0;font-family:Barlow,sans-serif">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:14px">
          <!-- Giant Focal Power Stat -->
          <div style="display:flex;align-items:baseline;gap:10px">
            <div style="display:flex;align-items:baseline;gap:4px">
              <span style="color:${{T.accent}}">${{gi('swords',20)}}</span>
              <span class="num" style="font-size:36px;font-weight:900;line-height:0.95;letter-spacing:-0.02em;color:#fff">${{H.dmg}}</span>
              <span class="num" style="font-size:12px;font-weight:800;color:#4ade80">${{H.dmgBonus}}</span>
            </div>
            <div style="display:flex;flex-direction:column;gap:2px;font-size:11.5px;font-weight:700;color:${{T.sub}};border-left:1px solid ${{T.div}};padding-left:10px" class="num">
              <span>${{gi('bolt',11,'#38bdf8')}} <b style="color:#fff">${{H.spd}}/s</b> · ${{gi('spark',11,'#fbbf24')}} <b style="color:#fff">${{H.crit}}</b></span>
              <span>${{gi('target',11,'#a78bfa')}} <b style="color:#fff">${{H.rng}}</b> · <span style="color:${{H.atkCol}}">${{H.atk}}</span></span>
            </div>
          </div>
          <!-- Proportional STR / AGI / INT Micro-Bars -->
          <div style="width:176px;display:flex;flex-direction:column;gap:4px">
            ${{[['STR',H.str,'#ef4444',H.pri==='str'],['AGI',H.agi,'#22c55e',H.pri==='agi'],['INT',H.int,'#38bdf8',H.pri==='int']].map(([lb,v,c,p])=>`
              <div style="display:flex;align-items:center;gap:6px;font-size:10.5px;font-weight:800">
                <span style="width:26px;color:${{p?c:T.sub}}">${{lb}}</span>
                <div style="flex:1;height:6px;background:rgba(255,255,255,0.08);border-radius:1px;overflow:hidden"><i style="display:block;width:${{Math.min(100,v*2)}}%;height:100%;background:${{c}};opacity:${{p?1:0.65}}"></i></div>
                <span class="num" style="width:20px;text-align:right;color:${{p?'#fff':T.sub}}">${{v}}</span>
              </div>`).join('')}}
          </div>
        </div>
        <!-- 4 Glass Talent Tiles -->
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:4px">
          ${{H.skills.map(sk => skillTile(sk, T, 60)).join('')}}
          <div style="display:flex;flex-direction:column;gap:4px;font-size:10.5px;font-weight:800;min-width:96px" class="num">
            ${{H.matchup.map(([k,v,c])=>`<div style="display:flex;justify-content:space-between;color:${{c}}"><span>${{k.slice(0,5)}}</span><b>${{v}}</b></div>`).join('')}}
          </div>
        </div>
        <!-- Dual Razor-Clean XP + Mana Rails -->
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <div style="display:flex;align-items:center;gap:6px;font-size:10px;font-weight:800"><span style="color:#c4b5fd">XP</span><div style="flex:1;height:5px;background:rgba(255,255,255,0.1)"><i style="display:block;width:${{H.xp}}%;height:100%;background:${{T.xp}}"></i></div><span class="num" style="color:${{T.sub}}">${{H.xp}}%</span></div>
          <div style="display:flex;align-items:center;gap:6px;font-size:10px;font-weight:800"><span style="color:#38bdf8">MP</span><div style="flex:1;height:5px;background:rgba(255,255,255,0.1)"><i style="display:block;width:${{H.mp}}%;height:100%;background:${{T.mp}}"></i></div><span class="num" style="color:${{T.sub}}">${{H.mpTxt}}</span></div>
        </div>
      </div>
    </div>`;
}}

function renderNonHeroSpan(mode, T) {{
  const tavern = mode === 'tavern', armoury = mode === 'armoury', portal = mode === 'portal', idle = !tavern && !armoury && !portal;
  const left = (tavern || armoury || portal) ? `
    <div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;background:${{T.well}};border:1.5px solid ${{T.accent}}">
      <div style="color:${{T.accent}}">${{gi(tavern?'crown':armoury?'anvil':'portal',40)}}</div>
      <div style="font-family:Barlow,sans-serif;font-size:15px;font-weight:900">${{tavern?'Tavern':armoury?'Armoury':'Rift Portal'}}</div>
      <div style="font-family:Barlow,sans-serif;font-size:11px;color:${{T.sub}}">${{tavern?'Recruit Heroes':armoury?'Relic Forge · Lv 5':'Pact Contracts'}}</div>
    </div>
    <div data-act="idle" style="cursor:pointer;margin-top:6px;padding:5px;text-align:center;font-family:Barlow,sans-serif;font-size:11px;font-weight:800;background:${{T.well}};border:1px solid ${{T.wellBorder}}">Close [Esc]</div>
  ` : `
    <div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;background:${{T.well}};border:1.5px solid ${{T.wellBorder}}">
      <div style="color:${{T.accent}}">${{gi('hammer',40)}}</div>
      <div style="font-family:Barlow,sans-serif;font-size:15px;font-weight:900">Builder</div>
      <div style="font-family:Barlow,sans-serif;font-size:11px;color:${{T.sub}}">Idle · Ready</div>
    </div>
    <div style="margin-top:6px;display:grid;grid-template-columns:1fr 1fr;gap:5px;font-family:Barlow,sans-serif;font-size:11px;font-weight:800">
      <div style="padding:5px 4px;text-align:center;background:${{T.cmdHi}};color:#fff;border:1px solid ${{T.accent}}">Focus [F]</div>
      <div style="padding:5px 4px;text-align:center;background:${{T.well}};border:1px solid ${{T.wellBorder}}">Clear</div>
    </div>`;

  let mid = '';
  if (idle) {{
    /* Fixed-width Wave Forecast + Squad DPS Desk (zero empty placeholder box, never collapses!) */
    const dps = [
      {{ id:'kaede', name:'Kaede', val:'4.8k', pct:100, col:T.accent }},
      {{ id:'juno',  name:'Juno',  val:'3.1k', pct:65,  col:'#f59e0b' }},
      {{ id:'orrin', name:'Orrin', val:'1.9k', pct:40,  col:'#c084fc' }},
      {{ id:'lysa',  name:'Lysa',  val:'1.4k', pct:29,  col:'#38bdf8' }},
    ];
    mid = `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;flex:1;font-family:Barlow,sans-serif">
        <div style="display:flex;flex-direction:column;justify-content:space-between;padding:7px 9px;background:${{T.well}};border:1px solid ${{T.wellBorder}}">
          <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:800"><span style="color:${{T.accent}}">Wave Forecast</span><span style="color:${{T.sub}}">Crossroads</span></div>
          ${{[['W5 Now','12 Rift Knights','Heavy',true],['W6 Next','18 Swarmlings','Swarm',false],['W7 Boss','Rift Warden','Boss',false]].map(([w,nm,tg,now])=>`
            <div style="display:flex;align-items:center;gap:7px;padding:4px 6px;background:${{now?'rgba(255,255,255,0.06)':'rgba(0,0,0,0.28)'}};border-left:2px solid ${{now?T.accent:T.wellBorder}}">
              <img src="${{A.eKnight}}" style="width:24px;height:24px;border-radius:3px;flex:none">
              <div style="flex:1;min-width:0">
                <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:800"><span style="color:${{now?T.ink:T.sub}}">${{nm}}</span><span style="color:${{now?T.accent:T.sub}}">${{w}}</span></div>
                <div style="font-size:10px;color:${{T.sub}}">${{tg}}</div>
              </div>
            </div>`).join('')}}
        </div>
        <div style="display:flex;flex-direction:column;justify-content:space-between;padding:7px 9px;background:${{T.well}};border:1px solid ${{T.wellBorder}}">
          <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:800"><span style="color:${{T.accent}}">Squad Damage</span><span class="num" style="color:${{T.sub}}">11.2k</span></div>
          ${{dps.map((r,idx)=>`
            <div data-hero="${{idx}}" style="cursor:pointer;display:flex;align-items:center;gap:6px">
              <img src="${{A[r.id]}}" style="width:22px;height:22px;border-radius:3px;border:1px solid ${{T.wellBorder}};flex:none">
              <div style="flex:1;min-width:0">
                <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:700;line-height:1.1"><span>${{r.name}}</span><span class="num" style="color:${{T.sub}}">${{r.val}}</span></div>
                <div style="height:5px;background:rgba(0,0,0,0.6);margin-top:2px"><i style="display:block;width:${{r.pct}}%;height:100%;background:${{r.col}}"></i></div>
              </div>
            </div>`).join('')}}
        </div>
      </div>`;
  }} else if (tavern) {{
    mid = `
      <div style="display:flex;align-items:center;justify-content:space-between;font-family:Barlow,sans-serif;margin-bottom:6px">
        <span style="font-size:13px;font-weight:800;color:${{T.accent}}">Tavern Offers <span style="color:${{T.sub}}">[T]</span></span>
        <div style="display:flex;gap:7px;font-size:11px;font-weight:700"><span style="padding:2px 8px;background:${{T.well}};border:1px solid ${{T.wellBorder}};color:#fde08d">${{gi('reroll',11)}} 5g</span><span style="padding:2px 8px;background:${{T.well}};border:1px solid ${{T.wellBorder}};color:${{T.sub}}">${{gi('lock',11)}} Lock</span></div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;flex:1">
        ${{OFFERS.map(o=>`
          <div style="position:relative;overflow:hidden;background:${{T.well}};border:1.5px solid ${{T.wellBorder}};display:flex;flex-direction:column;justify-content:space-between;padding:8px 9px">
            <img src="${{A[o.fig]}}" style="position:absolute;right:-8px;bottom:-6px;height:132px;width:auto;filter:drop-shadow(0 3px 8px rgba(0,0,0,0.75))">
            <div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(8,8,12,0.92),rgba(8,8,12,0.48) 60%,transparent)"></div>
            <div style="position:relative;z-index:2"><div style="font-size:16px;font-weight:800">${{o.name}}</div><div style="font-family:Barlow,sans-serif;font-size:11px;font-weight:700;color:${{o.col}}">${{o.role}}</div></div>
            <div class="num" style="position:relative;z-index:2;font-family:Barlow,sans-serif;font-size:14px;font-weight:900;color:#f5d061">${{gi('coins',13)}} ${{o.cost}}</div>
          </div>`).join('')}}
      </div>`;
  }} else if (armoury) {{
    mid = `
      <div style="display:flex;align-items:center;justify-content:space-between;font-family:Barlow,sans-serif;margin-bottom:6px">
        <span style="font-size:13px;font-weight:800;color:${{T.accent}}">Armoury <span style="color:${{T.sub}}">[I] · Item Lv 5</span></span>
        <span style="padding:2px 8px;background:${{T.well}};border:1px solid ${{T.wellBorder}};color:#fde08d;font-size:11px;font-weight:700">${{gi('reroll',11)}} 5g</span>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:6px;flex:1;font-family:Barlow,sans-serif">
        ${{ARMOURY.map(it=>`
          <div style="display:flex;align-items:center;gap:8px;padding:5px 8px;background:${{T.well}};border:1.5px solid ${{it.locked?T.accent:T.wellBorder}};min-width:0">
            <div class="${{it.cls}}" style="width:44px;height:44px;border:1.5px solid ${{it.col}};flex:none;overflow:hidden"><img src="${{A[it.img]}}" style="width:100%;height:100%;object-fit:cover"></div>
            <div style="flex:1;min-width:0">
              <div style="display:flex;justify-content:space-between;gap:4px"><span style="font-size:12px;font-weight:800;color:${{it.col}};overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${{it.name}}</span><span class="num" style="font-size:12px;font-weight:900;color:#f5d061">${{gi('coins',11)}} ${{it.cost}}</span></div>
              <div style="font-size:10px;color:${{T.sub}};margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${{it.stat}}</div>
            </div>
          </div>`).join('')}}
      </div>`;
  }} else {{
    mid = `
      <div style="display:flex;align-items:center;justify-content:space-between;font-family:Barlow,sans-serif;margin-bottom:6px">
        <span style="font-size:13px;font-weight:800;color:${{T.accent}}">Portal Contracts <span style="color:${{T.sub}}">[P]</span></span>
        <span class="num" style="font-size:11px;font-weight:700;color:${{T.sub}}">Completed 2 / 7</span>
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:7px;flex:1;font-family:Barlow,sans-serif">
        ${{PORTALS.map(p=>`
          <div style="display:flex;flex-direction:column;justify-content:space-between;padding:7px 8px;background:${{T.well}};border:1.5px solid ${{p.signed?T.accent:T.wellBorder}}">
            <div style="display:flex;justify-content:space-between;align-items:center"><span style="display:flex;gap:3px">${{[0,1,2,3,4].map(i=>`<i style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${{i<p.diff?p.col:'rgba(255,255,255,0.12)'}}"></i>`).join('')}}</span><span class="num" style="font-size:10px;color:${{T.sub}}">Lv ${{p.lv}}</span></div>
            <div><div style="font-size:13px;font-weight:800">${{p.name}}</div><div style="font-size:10px;color:${{T.sub}};margin-top:2px">${{p.foe}}</div><div style="font-size:11px;font-weight:800;color:${{p.rewCol}};margin-top:2px">${{p.rew}}</div></div>
            <div style="padding:3px;text-align:center;font-size:11px;font-weight:800;background:${{p.signed?T.cmdHi:T.cmdBg}};border:1px solid ${{p.signed?T.accent:T.wellBorder}};color:${{p.signed?'#fff':T.ink}}">${{p.signed?'Signed':'Sign'}}</div>
          </div>`).join('')}}
      </div>`;
  }}

  return `
    <div class="hero-span" style="border-right:1px solid ${{T.div}}">
      <div class="wc-zone" style="width:166px;flex:none;border-right:1px solid ${{T.div}}">${{left}}</div>
      <div class="wc-zone" style="flex:1">${{mid}}</div>
    </div>`;
}}

function renderConsoleOnly(layoutId, mode, heroIdx, skinKey) {{
  const T = SKINS[skinKey];
  const H = SQUAD[heroIdx];
  const hero = mode === 'hero';
  const cmdItems = hero
    ? [['star','Talent','U',H.star,'hero'],['swords','Train 85','L',false,''],['move','Move','M',false,''],
       ['crown','Tavern','T',false,'tavern'],['anvil','Armoury','I',false,'armoury'],['portal','Portal','P',false,'portal'],
       ['hammer','Bench','B',false,''],['fast','2× Spd','1-3',false,''],['pause','Close','Esc',false,'idle']]
    : [['crown','Tavern','T',mode==='tavern','tavern'],['anvil','Armoury','I',mode==='armoury','armoury'],['portal','Portal','P',mode==='portal','portal'],
       ['hammer','Focus','F',false,''],['reroll','Reroll 5','R',false,''],['swords','Merge','G',false,''],
       ['fast','2× Spd','1-3',false,''],['pause','Wave','Spc',mode==='idle',''],['gear','Menu','Esc',false,'idle']];

  return `
    <div class="wc-console" style="font-family:${{T.font}};color:${{T.ink}};background:${{T.consoleBg}};background-size:256px;${{T.consoleStyle}}">
      ${{hero ? renderHeroLayout(layoutId, H, T) : renderNonHeroSpan(mode, T)}}
      <div class="wc-zone" style="border-right:1px solid ${{T.div}};padding:8px 9px 10px">
        <div style="display:flex;justify-content:space-between;font-family:Barlow,sans-serif;font-size:11px;font-weight:800;color:${{T.sub}};margin-bottom:4px;padding:0 4px">
          <span>${{hero?'Items':'Stash'}}</span><span style="color:${{T.accent2}}">${{hero?'3/6':'Merge'}}</span>
        </div>
        <div class="inv-grid">
          ${{(hero?[STASH[0],STASH[1],STASH[3],null,null,null]:STASH).map(s=>`<div class="inv-slot ${{s?s.cls:''}}" style="background:${{T.well}};border:1.5px solid ${{T.wellBorder}}">${{s?`<img src="${{A[s.img]}}">`:''}}</div>`).join('')}}
        </div>
      </div>
      <div class="wc-zone" style="padding:8px 10px 10px">
        <div class="cmd-grid" style="font-family:Barlow,sans-serif">
          ${{cmdItems.map(([ic,lb,k,hi,act])=>`
            <div ${{act?`data-act="${{act}}"`:''}} class="cmd-cell" style="${{act?'cursor:pointer;':''}}background:${{hi?T.cmdHi:T.cmdBg}};border:1.5px solid ${{hi?T.accent:T.wellBorder}}">
              <span class="hk" style="color:${{hi?'#fff':T.accent}}">${{k}}</span>
              <span style="color:${{hi?'#fff':T.accent}}">${{gi(ic,19)}}</span>
              <span class="lb" style="color:${{hi?'#fff':T.ink}}">${{lb}}</span>
            </div>`).join('')}}
        </div>
      </div>
    </div>`;
}}

function renderFullScene(layoutId, mode, heroIdx, skinKey) {{
  const T = SKINS[skinKey];
  const hero = mode === 'hero';
  return `
    <div class="scene" style="font-family:${{T.font}};color:${{T.ink}}">
      <img class="bg-img" src="${{A.bgDiorama}}">
      <div class="vig" style="background:radial-gradient(ellipse at 50% 48%,transparent 58%,rgba(8,10,14,0.44) 100%)"></div>
      <div class="tl-stack">
        ${{SQUAD.map((u,idx)=>{{
          const sel = hero && idx === heroIdx;
          if (T.heroFrame) {{
            return `<div data-hero="${{idx}}" style="display:flex;align-items:center;cursor:pointer">
              <div class="wc-paint-av">${{u.star?`<span class="t-pip" style="top:2px;right:2px">${{gi('plus',12)}}</span>`:''}}<img class="p" src="${{A[u.id]}}"><img class="f" src="${{T.heroFrame}}"></div>
              <div style="margin-left:-10px;padding:6px 12px 6px 16px;width:136px;background:rgba(14,12,10,0.88);border:1.5px solid ${{sel?T.accent:T.wellBorder}};border-left:none;border-radius:0 5px 5px 0;font-family:Barlow,sans-serif">
                <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:800"><span>${{u.name}}</span><span style="color:${{T.accent}}">${{u.key}} · ${{u.lv}}</span></div>
                <div style="height:7px;background:#090807;margin-top:4px"><i style="display:block;width:${{u.hp}}%;height:100%;background:${{T.hp}}"></i></div>
                <div style="height:5px;background:#090807;margin-top:3px"><i style="display:block;width:${{u.mp}}%;height:100%;background:${{T.mp}}"></i></div>
              </div></div>`;
          }}
          return `<div data-hero="${{idx}}" style="position:relative;display:flex;align-items:center;gap:10px;padding:6px 12px 6px 6px;width:214px;cursor:pointer;background:${{T.well}};border:1.5px solid ${{sel?T.accent:T.wellBorder}};box-shadow:0 6px 16px rgba(0,0,0,0.72);font-family:Barlow,sans-serif">
            ${{u.star?`<span class="t-pip" style="top:-7px;right:-7px">${{gi('star',11)}}</span>`:''}}
            <div style="position:relative;width:48px;height:48px;border:1.5px solid ${{sel?T.accent:T.wellBorder}};overflow:hidden;flex:none"><img src="${{A[u.id]}}" style="width:100%;height:100%;object-fit:cover"><span style="position:absolute;top:1px;left:2px;font-size:10px;font-weight:900;background:rgba(0,0,0,0.82);padding:0 3px;color:${{T.accent}}">${{u.key}}</span></div>
            <div style="flex:1;min-width:0"><div style="display:flex;justify-content:space-between;font-size:14px;font-weight:800"><span>${{u.name}}</span><span style="color:${{T.accent}}">Lv ${{u.lv}}</span></div><div style="height:6px;background:rgba(0,0,0,0.55);margin-top:5px"><i style="display:block;width:${{u.hp}}%;height:100%;background:${{T.hp}}"></i></div><div style="height:4px;background:rgba(0,0,0,0.55);margin-top:3px"><i style="display:block;width:${{u.mp}}%;height:100%;background:${{T.mp}}"></i></div></div>
          </div>`;
        }}).join('')}}
      </div>
      <div style="position:absolute;top:0;left:50%;transform:translateX(-50%);padding:8px 28px;display:flex;align-items:center;gap:18px;${{T.waveStyle}}">
        <div><div class="num" style="font-size:21px;font-weight:900;line-height:1.05">Wave 5 <span style="font-size:14px;opacity:0.65">/ 25</span></div><div style="font-family:Barlow,sans-serif;font-size:12px;color:${{T.sub}}">The Crossroads · Rift Knight</div></div>
        <span style="padding:5px 13px;background:${{T.cmdHi}};border:1px solid ${{T.accent}};color:#fff;font-family:Barlow,sans-serif;font-size:13px;font-weight:800;border-radius:3px">${{gi('fast',13)}} 2× Live</span>
        <img src="${{A.eKnight}}" style="width:32px;height:32px;border-radius:4px;border:1.5px solid ${{T.accent}}">
      </div>
      <div class="num" style="position:absolute;top:0;right:18px;padding:10px 22px;display:flex;align-items:center;gap:22px;font-family:Barlow,sans-serif;font-size:18px;font-weight:800;${{T.topStyle}}">
        <span style="color:#f5d061">${{gi('coins',18)}} 145</span><span style="color:#fb7185">${{gi('heart',18)}} 18/20</span><span style="color:#c4b5fd">${{gi('crystal',18)}} 24</span><span style="color:${{T.accent2}}">${{gi('banner',17)}} 4/5</span><span style="opacity:0.75">${{gi('gear',18)}}</span>
      </div>
      ${{renderConsoleOnly(layoutId, mode, heroIdx, skinKey)}}
    </div>`;
}}

let curLayout = '01', curMode = 'hero', curHero = 0, curSkin = 'carbon';

function fit() {{
  document.querySelectorAll('.stage-box').forEach((b) => {{
    const el = b.firstElementChild;
    if (el && b.clientWidth > 0) el.style.transform = `scale(${{b.clientWidth / 1920}})`;
  }});
  document.querySelectorAll('.zoom-box').forEach((b) => {{
    const el = b.firstElementChild;
    if (el && b.clientWidth > 0) el.style.transform = `scale(${{b.clientWidth / 1200}})`;
  }});
}}

function bindMain() {{
  const root = document.getElementById('main-scene');
  root.querySelectorAll('[data-hero]').forEach((el) => el.addEventListener('click', () => {{
    const i = Number(el.dataset.hero);
    if (curMode === 'hero' && curHero === i) curMode = 'idle';
    else {{ curMode = 'hero'; curHero = i; }}
    draw();
  }}));
  root.querySelectorAll('[data-act]').forEach((el) => el.addEventListener('click', () => {{
    const a = el.dataset.act;
    if (!a) return;
    curMode = (a === curMode && a !== 'hero') ? 'idle' : a;
    draw();
  }}));
}}

function draw() {{
  document.getElementById('main-scene').innerHTML = renderFullScene(curLayout, curMode, curHero, curSkin);
  bindMain();
  const L = LAYOUTS.find((x) => x.id === curLayout);
  document.getElementById('info').innerHTML = `
    <div class="top"><b>${{L.id}} · ${{L.name}}</b><span class="badge">${{L.ref}} · Fixed Width</span></div>
    <p>${{L.desc}}</p>`;
  document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.lid === curLayout));
  document.querySelectorAll('[data-m]').forEach((b) => b.classList.toggle('on', b.dataset.m === curMode));
  document.querySelectorAll('[data-h]').forEach((b) => b.classList.toggle('on', Number(b.dataset.h) === curHero));
  document.querySelectorAll('[data-sk]').forEach((b) => b.classList.toggle('on', b.dataset.sk === curSkin));
  const g = document.getElementById('grid6');
  g.innerHTML = LAYOUTS.map((lay) => `
    <button type="button" class="card ${{lay.id === curLayout ? 'active' : ''}}" data-pick="${{lay.id}}">
      <div class="zoom-box"><div class="zoom-inner"><div class="zoom-wrap">${{renderConsoleOnly(lay.id, 'hero', curHero, curSkin)}}</div></div></div>
      <div class="foot"><b>${{lay.id}} · ${{lay.name}}</b><span>${{lay.ref}}</span></div>
    </button>`).join('');
  g.querySelectorAll('[data-pick]').forEach((btn) => btn.addEventListener('click', () => {{
    curLayout = btn.dataset.pick; curMode = 'hero'; draw(); window.scrollTo({{ top: 0, behavior: 'smooth' }});
  }}));
  fit();
}}

document.getElementById('tabs6').innerHTML = LAYOUTS.map((l) => `<button type="button" class="tab" data-lid="${{l.id}}">${{l.id}} ${{l.name}}<span>${{l.ref}}</span></button>`).join('');
document.getElementById('tabs6').querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => {{ curLayout = b.dataset.lid; curMode = 'hero'; draw(); }}));
document.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => {{ curMode = b.dataset.m; draw(); }}));
document.querySelectorAll('[data-h]').forEach((b) => b.addEventListener('click', () => {{ curHero = Number(b.dataset.h); curMode = 'hero'; draw(); }}));
document.getElementById('skin-grp').innerHTML = Object.entries(SKINS).map(([k,v]) => `<button type="button" class="b" data-sk="${{k}}">${{v.label}}</button>`).join('');
document.getElementById('skin-grp').querySelectorAll('[data-sk]').forEach((b) => b.addEventListener('click', () => {{ curSkin = b.dataset.sk; draw(); }}));
draw();
if (typeof ResizeObserver !== 'undefined') new ResizeObserver(fit).observe(document.body);
window.addEventListener('resize', fit);
</script>
</body>
</html>
"""

out_path = f"{ROOT}/hero_info_gallery.html"
with open(out_path, "w", encoding="utf-8") as f:
    f.write(HTML)
print("Built", out_path, len(HTML), "bytes")
