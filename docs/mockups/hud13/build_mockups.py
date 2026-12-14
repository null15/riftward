#!/usr/bin/env python3
"""
Builds 10 cohesive Warcraft III-architecture in-game HUD mockups (docs/mockups/hud13/):
  - TOP-LEFT: Vertical WC3 Hero Stack (F1-F4 portraits + HP/Mana bars + level + talent star)
  - TOP-RIGHT / TOP-CENTER: Clean Wave + Speed + Economy telemetry
  - BOTTOM-CENTER RECTANGLE (0px flush): Iconic 4-zone WC3 Command Console
      [1. Portrait & HP/MP] | [2. Tavern Offers / Hero Stats & Attributes] | [3. 2x3 Inventory/Stash] | [4. 3x3 Command Card]

10 genuinely distinct art directions across the exact WC3 center-rectangle structure:
  01 · Warcraft Alliance Timber  (Real MIT warcraftcn-ui painted steel & riveted wood)
  02 · Sylvan Living Vine        (Real MIT warcraftcn-ui mossy elven vines & moonwell teal)
  03 · Riftlight Camp v10        (Exact Riftward approved Camp v10 etched glass & cyan/violet light)
  04 · Hextech Gold & Teal       (League / TFT abyssal teal-obsidian & double antique-gold filigree)
  05 · Obsidian Rift-Shard       (Dark chamfered volcanic stone & glowing amethyst/cyan fractures)
  06 · Urushi Lacquer & Gold     (Kaede-inspired glossy black lacquer, vermilion & kintsugi gold leaf)
  07 · Forged Bronze Gothic      (Real CC0 Kenney bronze filigree, hammered iron & bloodstone)
  08 · Illuminated Emerald Guild (Real CC0 Kenney gold filigree, forest velvet & vellum)
  09 · Neo-Anime Ceramic Slate   (Arknights/HSR stark alabaster-white & matte titanium + coral accent)
  10 · Pro-RTS Carbon Precision  (Dota 2 / ElvUI razor-crisp 1px carbon slate & tabular clarity)
"""
import json
import os

ROOT = "/root/.t3/projects/openjam/docs/mockups/hud13"
A11 = "/root/.t3/projects/openjam/docs/mockups/hud11/assets"
A10 = "/root/.t3/projects/openjam/docs/mockups/hud10/assets"
A08 = "/root/.t3/projects/openjam/docs/mockups/hud8/assets"
os.makedirs(ROOT, exist_ok=True)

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
}
ALL_ICONS = {**GAME_ICONS, **EXTRA_ICONS}

ICON_SPRITE_SVG = '<svg xmlns="http://www.w3.org/2000/svg" style="display:none" aria-hidden="true">' + "".join(
    f'<symbol id="gi-{k}" viewBox="0 0 512 512">' + "".join(f'<path fill="currentColor" d="{d}"/>' for d in paths) + "</symbol>"
    for k, paths in ALL_ICONS.items()
) + "</svg>"

CONCEPTS = [
    {
        "id": "01", "slug": "wc3-alliance-timber", "name": "WC3 Alliance Timber", "ref": "Warcraft III · warcraftcn-ui",
        "swatch": ["#231a12", "#d8b058", "#18305a"],
        "craft": "Hand-painted royal steel hero crests top-left, riveted dark timber bottom-center 4-zone console, forged navy accents",
    },
    {
        "id": "02", "slug": "wc3-sylvan-vine", "name": "Sylvan Moonstone", "ref": "Night Elf · warcraftcn-ui",
        "swatch": ["#14241c", "#4ee1a0", "#59432a"],
        "craft": "Painted mossy elven vine hero frames top-left, twilight-emerald & gnarled timber bottom-center WC3 console",
    },
    {
        "id": "03", "slug": "riftlight-v10-console", "name": "Riftlight v10 Console", "ref": "Matches Camp v10",
        "swatch": ["#131024", "#cbbcff", "#56e8ff"],
        "craft": "Exact Camp v10 smoked etched glass & glowing lavender/cyan top rim spill brought into the WC3 center console",
    },
    {
        "id": "04", "slug": "hextech-teal-gold", "name": "Hextech Teal & Gold", "ref": "League · TFT",
        "swatch": ["#09151d", "#c8aa6e", "#22d3ee"],
        "craft": "Deep abyssal teal-obsidian center console with double antique-gold filigree hairlines & diamond corner finials",
    },
    {
        "id": "05", "slug": "obsidian-rift-shard", "name": "Obsidian Rift-Shard", "ref": "Dark Crystal Fantasy",
        "swatch": ["#120d1d", "#b45cff", "#38e8ff"],
        "craft": "Chamfered volcanic basalt console veined with luminous amethyst & glacial cyan crystal seams",
    },
    {
        "id": "06", "slug": "urushi-lacquer-gold", "name": "Urushi Lacquer & Gold", "ref": "Kaede Shrine Craft",
        "swatch": ["#1a0b0c", "#d6362b", "#e8c068"],
        "craft": "Glossy black urushi lacquer, cinnabar vermilion trim, kintsugi gold-leaf seams & warm washi accent plates",
    },
    {
        "id": "07", "slug": "forged-bronze-gothic", "name": "Forged Bronze Gothic", "ref": "BG3 · Diablo + Kenney",
        "swatch": ["#1a1410", "#c49654", "#991b1b"],
        "craft": "Hammered wrought iron & oiled bronze center console framed with real CC0 Kenney filigree corners & crimson accents",
    },
    {
        "id": "08", "slug": "illuminated-emerald", "name": "Illuminated Guild", "ref": "Unicorn Overlord + Kenney",
        "swatch": ["#13261e", "#dab662", "#f3ead6"],
        "craft": "Forest-emerald velvet & warm parchment stat wells bounded by CC0 Kenney gold filigree & antique wax red",
    },
    {
        "id": "09", "slug": "neo-anime-ceramic", "name": "Neo-Anime Ceramic", "ref": "Arknights · Persona",
        "swatch": ["#141720", "#f42547", "#f7f5f0"],
        "craft": "Matte dark titanium center console contrasted by an alabaster-white portrait block & vivid coral/amber slashes",
    },
    {
        "id": "10", "slug": "pro-rts-carbon", "name": "Pro-RTS Carbon", "ref": "Dota 2 · ElvUI",
        "swatch": ["#14181f", "#4ade80", "#d4a94d"],
        "craft": "Zero-fluff tournament-grade brushed stone/carbon slate, crisp 1px borders, full-bleed emerald/sapphire bars",
    },
]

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
    ("wcElf", f"{A11}/sm-wc-avatar-elf.webp"),
    ("wcDrop", f"{A11}/sm-wc-dropdown-menu-bg.webp"),
    ("wcBtn", f"{A11}/sm-wc-button-bg-with-frame.webp"),
    ("kbGold", f"{A11}/kb-gold.png"),
    ("kbBronze", f"{A11}/kb-bronze.png"),
    ("tGlass", f"{A08}/tex-glass.webp"),
    ("tIron", f"{A08}/tex-iron.webp"),
    ("tStone", f"{A08}/tex-stone.webp"),
]

IMG_BANK_HTML = '<div id="img-bank" style="display:none" aria-hidden="true">' + "".join(
    f'<img id="img-{k}" src="{p}" alt="">' for k, p in IMG_BANK_ITEMS
) + "</div>"

MOCKUPS_CSS = r"""
.scene {
  position: relative; width: 1920px; height: 1080px; overflow: hidden; user-select: none;
  background: #0a0c10; color: #f2efe9; font-family: 'Barlow', 'DejaVu Sans', system-ui, sans-serif;
  -webkit-font-smoothing: antialiased;
}
.scene * { box-sizing: border-box; }
.scene .bg-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.scene .vig { position: absolute; inset: 0; pointer-events: none; }
.num { font-variant-numeric: tabular-nums; }
.gi { display: inline-block; width: 1em; height: 1em; vertical-align: -0.14em; flex: none; }
.r-rare { border-color: #38bdf8 !important; }
.r-epic { border-color: #c084fc !important; }
.r-leg  { border-color: #f59e0b !important; }
.r-unc  { border-color: #4ade80 !important; }

/* Shared WC3 4-zone center console grid: [Portrait] [Main Tavern/Hero] [2x3 Inventory] [3x3 Command Card] */
.wc-console {
  position: absolute; bottom: 0; left: 50%; transform: translateX(-50%);
  width: 1152px; height: 218px;
  display: grid; grid-template-columns: 168px 1fr 160px 242px;
  align-items: stretch;
}
.wc-console.compact-pro { width: 1124px; height: 202px; }
.wc-zone { padding: 10px 13px 12px; display: flex; flex-direction: column; justify-content: space-between; min-width: 0; position: relative; z-index: 2; }
.wc-zone.z-inv { padding: 8px 10px 10px; }
.wc-zone.z-cmd { padding: 8px 11px 10px; }
.inv-grid { display: grid; grid-template-columns: repeat(2, 54px); grid-template-rows: repeat(3, 46px); gap: 5px; justify-content: center; }
.inv-slot { position: relative; overflow: hidden; display: grid; place-items: center; }
.inv-slot img { width: 100%; height: 100%; object-fit: cover; }
.cmd-grid { display: grid; grid-template-columns: repeat(3, 1fr); grid-template-rows: repeat(3, 1fr); gap: 5px; flex: 1; }
.cmd-cell {
  position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
  padding: 2px; text-align: center;
}
.cmd-cell .hk { position: absolute; top: 2px; right: 4px; font-size: 10px; font-weight: 900; line-height: 1; }
.cmd-cell .lb { font-size: 10px; font-weight: 700; line-height: 1; }

/* Top-left WC3 Hero Stack */
.tl-stack { position: absolute; top: 18px; left: 18px; display: flex; flex-direction: column; gap: 9px; }
.t-pip {
  position: absolute; width: 20px; height: 20px; border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #fff7b8, #eab308 62%, #8a5108);
  color: #1c1002; display: grid; place-items: center; z-index: 6;
  box-shadow: 0 0 10px rgba(250,204,21,0.9), 0 0 0 2px #140f08;
}
.wc-paint-av { position: relative; width: 88px; height: 88px; flex: none; z-index: 3; }
.wc-paint-av img.p { position: absolute; left: 16px; top: 18px; width: 56px; height: 56px; object-fit: cover; border-radius: 4px; }
.wc-paint-av img.f { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; pointer-events: none; filter: drop-shadow(0 4px 8px rgba(0,0,0,0.82)); }
"""

RENDERER_JS = r"""
const CONCEPTS = __CONCEPTS_JSON__;

function getImgs() {
  const keys = ['bgDiorama','bgCombat','kaede','juno','orrin','lysa','figKaede','figHilde','figIlyra','figAurel',
    'iRift','iEmber','iCrown','iBoots','iCodex','eKnight',
    'wcHuman','wcElf','wcDrop','wcBtn','kbGold','kbBronze','tGlass','tIron','tStone'];
  const m = {};
  for (const k of keys) { const el = document.getElementById('img-' + k); m[k] = el ? el.src : ''; }
  return m;
}

const gi = (name, size = 18, color = '') =>
  `<svg class="gi" style="width:${size}px;height:${size}px;${color ? 'color:' + color : ''}"><use href="#gi-${name}"/></svg>`;

const SQUAD = [
  { id: 'kaede', fig: 'figKaede', name: 'Kaede', title: 'Blade Dancer · Piercing', key: 'F1', lv: 6, xp: 72, hp: 92, hpTxt: '920 / 1000', mp: 77, mpTxt: '77 / 100', star: true,  dmg: '118', spd: '1.75/s', rng: '3.5', crit: '31%', str: 20, agi: 44, int: 14, pri: 'agi', tal: 'Gale Step' },
  { id: 'juno',  fig: 'juno',     name: 'Juno',  title: 'Rift Gunslinger · Ranged', key: 'F2', lv: 4, xp: 48, hp: 100, hpTxt: '760 / 760', mp: 64, mpTxt: '64 / 100', star: false, dmg: '94',  spd: '1.45/s', rng: '6.5', crit: '26%', str: 16, agi: 36, int: 18, pri: 'agi', tal: 'Ricochet' },
  { id: 'orrin', fig: 'orrin',    name: 'Orrin', title: 'Astral Weaver · Arcane',   key: 'F3', lv: 3, xp: 61, hp: 88, hpTxt: '590 / 670', mp: 94, mpTxt: '132 / 140', star: false, dmg: '78',  spd: '1.15/s', rng: '6.0', crit: '14%', str: 12, agi: 15, int: 38, pri: 'int', tal: 'Starfall' },
  { id: 'lysa',  fig: 'lysa',     name: 'Lysa',  title: 'Hex Scholar · Frost',      key: 'F4', lv: 3, xp: 35, hp: 100, hpTxt: '610 / 610', mp: 48, mpTxt: '68 / 140', star: false, dmg: '66',  spd: '1.10/s', rng: '6.2', crit: '12%', str: 11, agi: 14, int: 34, pri: 'int', tal: 'Rime Bind' },
];

const ARMOURY_OFFERS = [
  { img: 'iRift',  cls: 'r-rare', col: '#38bdf8', name: 'Riftblade',     stat: '+26 DMG · +10% Crit',  cost: 75,  locked: false },
  { img: 'iEmber', cls: 'r-epic', col: '#c084fc', name: 'Ember Heart',   stat: '+180 HP · Burn Aura',  cost: 120, locked: true },
  { img: 'iCrown', cls: 'r-leg',  col: '#f59e0b', name: 'Crossroads Crown', stat: '+12 All · +25% Mana', cost: 185, locked: false },
  { img: 'iBoots', cls: 'r-unc',  col: '#4ade80', name: 'Windrunner Boots', stat: '+22% Attack Speed',  cost: 55,  locked: false },
];

const PORTAL_CONTRACTS = [
  { diff: 1, col: '#7fd17f', lv: 2, name: 'Rift Vanguard', foe: '6 Rift Knights',  rew: '+95 Gold',   rewCol: '#f5d061', signed: true },
  { diff: 2, col: '#e8b54a', lv: 3, name: 'Void Raiders',  foe: '10 Swarmlings',   rew: 'Rare Relic', rewCol: '#38bdf8', signed: false },
  { diff: 4, col: '#ef8a4a', lv: 2, name: 'Iron Bastion',  foe: '3 Siege Knights', rew: '+260 XP',    rewCol: '#c084fc', signed: false },
];

const OFFERS = [
  { fig: 'figHilde', name: 'Hilde', role: 'STR · Heavy', cost: 70,  col: '#f87171' },
  { fig: 'figIlyra', name: 'Ilyra', role: 'INT · Cel.',  cost: 130, col: '#60a5fa' },
  { fig: 'figAurel', name: 'Aurel', role: 'STR · Cel.',  cost: 180, col: '#fbbf24' },
];

const STASH = [
  { img: 'iRift', cls: 'r-rare' },
  { img: 'iEmber', cls: 'r-epic' },
  { img: 'iCrown', cls: 'r-leg' },
  { img: 'iBoots', cls: 'r-unc' },
  { img: 'iCodex', cls: 'r-rare' },
  null,
];

function themeSpec(id, A) {
  return {
    '01': {
      font: "'P052',Georgia,serif",
      consoleBg: `linear-gradient(180deg,rgba(30,22,15,0.95),rgba(14,10,7,0.98))`,
      consoleStyle: `border:14px solid transparent;border-bottom:none;border-image-source:url('${A.wcDrop}');border-image-slice:24 fill;border-image-repeat:stretch;filter:drop-shadow(0 -8px 24px rgba(0,0,0,0.88))`,
      topStyle: `border:11px solid transparent;border-top:none;border-image-source:url('${A.wcDrop}');border-image-slice:24 fill;border-image-repeat:stretch;filter:drop-shadow(0 6px 16px rgba(0,0,0,0.82))`,
      waveStyle: `padding:8px 34px 12px;border:10px solid transparent;border-top:none;border-image-source:url('${A.wcBtn}');border-image-slice:20 44 20 44 fill;border-image-repeat:stretch;filter:drop-shadow(0 6px 14px rgba(0,0,0,0.75))`,
      accent: '#e2be6b', accent2: '#60a5fa', ink: '#f6eedc', sub: '#b8a88e',
      well: 'rgba(10,8,6,0.80)', wellBorder: '#755c35', div: 'rgba(226,190,107,0.36)',
      hp: 'linear-gradient(180deg,#4ade80,#15803d)', mp: 'linear-gradient(180deg,#60a5fa,#1d4ed8)',
      heroFrame: A.wcHuman, cmdBg: 'linear-gradient(180deg,#281f16,#120e0a)', cmdHi: 'linear-gradient(180deg,#1e4178,#102242)',
    },
    '02': {
      font: "'P052',Georgia,serif",
      consoleBg: `radial-gradient(ellipse at 50% 0%,rgba(45,112,86,0.34),transparent 65%),linear-gradient(180deg,#132c22 0%,#0b1a14 55%,#07120e 100%)`,
      consoleStyle: `border:3px solid #4fa884;border-bottom:none;border-radius:20px 20px 0 0;box-shadow:inset 0 0 0 3px #07140f,inset 0 0 0 5px rgba(94,234,212,0.45),0 -10px 30px rgba(3,20,14,0.88)`,
      topStyle: `background:linear-gradient(180deg,#153327,#0a1a14);border:2px solid #4fa884;border-top:none;border-radius:0 0 12px 12px;box-shadow:inset 0 -2px 0 rgba(94,234,212,0.35),0 8px 20px rgba(0,0,0,0.78)`,
      waveStyle: `background:linear-gradient(180deg,#183d2e,#0b1e17);border:2px solid #5eead4;border-top:none;border-radius:0 0 18px 18px;box-shadow:0 6px 20px rgba(10,48,36,0.7)`,
      accent: '#5eead4', accent2: '#a7f3d0', ink: '#effcf6', sub: '#97c7b2',
      well: 'rgba(6,16,12,0.82)', wellBorder: '#2f6e55', div: 'rgba(94,234,212,0.30)',
      hp: 'linear-gradient(180deg,#34d399,#059669)', mp: 'linear-gradient(180deg,#38bdf8,#0284c7)',
      heroFrame: A.wcElf, cmdBg: 'linear-gradient(180deg,#173327,#0b1a14)', cmdHi: 'linear-gradient(180deg,#0f766e,#084540)',
      topOrnament: `<div style="position:absolute;left:22px;right:22px;top:-2px;height:3px;background:linear-gradient(90deg,transparent,#5eead4,#a7f3d0,#5eead4,transparent);border-radius:99px"></div>`,
    },
    '03': {
      font: "'Barlow',sans-serif",
      consoleBg: `linear-gradient(165deg,rgba(22,17,44,0.84),rgba(10,8,22,0.92)),url('${A.tGlass}')`,
      consoleStyle: `border:1.5px solid rgba(203,188,255,0.52);border-bottom:none;border-radius:10px 10px 0 0;box-shadow:inset 0 1px 0 rgba(255,255,255,0.22),0 -12px 38px rgba(8,4,24,0.82);backdrop-filter:blur(12px)`,
      topStyle: `background:linear-gradient(165deg,rgba(22,17,44,0.82),rgba(10,8,22,0.90));border:1px solid rgba(203,188,255,0.44);border-top:none;border-radius:0 0 8px 8px;backdrop-filter:blur(10px)`,
      waveStyle: `background:linear-gradient(165deg,rgba(26,19,52,0.88),rgba(11,9,26,0.94));border:1px solid rgba(203,188,255,0.55);border-top:none;border-radius:0 0 10px 10px;box-shadow:inset 0 -2px 0 #56e8ff,0 6px 20px rgba(86,232,255,0.18)`,
      accent: '#cbbcff', accent2: '#56e8ff', ink: '#f6f3ff', sub: '#ada2da',
      well: 'rgba(8,6,20,0.72)', wellBorder: 'rgba(203,188,255,0.32)', div: 'rgba(203,188,255,0.24)',
      hp: 'linear-gradient(90deg,#34d399,#56e8ff)', mp: 'linear-gradient(90deg,#8b5cf6,#cbbcff)',
      heroFrame: null, cmdBg: 'rgba(203,188,255,0.06)', cmdHi: 'linear-gradient(180deg,#7c5cff,#4c34b8)',
      topOrnament: `<div style="position:absolute;left:8%;right:8%;top:-2px;height:3px;background:linear-gradient(90deg,transparent,#a78bfa,#56e8ff,#a78bfa,transparent);box-shadow:0 0 16px rgba(86,232,255,0.85)"></div>`,
    },
    '04': {
      font: "'P052',Georgia,serif",
      consoleBg: `radial-gradient(ellipse at 50% 0%,rgba(22,94,116,0.42),transparent 70%),linear-gradient(180deg,#0c2834 0%,#071922 65%,#041017 100%)`,
      consoleStyle: `border:2.5px solid #d6b368;border-bottom:none;box-shadow:inset 0 0 0 5px #051118,inset 0 0 0 6px rgba(214,179,104,0.55),0 -10px 32px rgba(0,0,0,0.88)`,
      topStyle: `background:linear-gradient(180deg,#0e2d3b,#06151d);border:2px solid #d6b368;border-top:none;box-shadow:inset 0 0 0 2px #051017`,
      waveStyle: `background:linear-gradient(180deg,#103342,#071923);border:2px solid #d6b368;border-top:none;clip-path:polygon(0 0,100% 0,94% 100%,6% 100%);padding:8px 38px`,
      accent: '#e2c178', accent2: '#22d3ee', ink: '#f7f1e3', sub: '#92b6c7',
      well: 'rgba(4,14,20,0.82)', wellBorder: '#8c723f', div: 'rgba(214,179,104,0.40)',
      hp: 'linear-gradient(180deg,#34d399,#0d9488)', mp: 'linear-gradient(180deg,#38bdf8,#0284c7)',
      heroFrame: null, cmdBg: 'linear-gradient(180deg,#123344,#071821)', cmdHi: 'linear-gradient(180deg,#0e7490,#083344)',
      topOrnament: `<div style="position:absolute;left:-7px;top:-7px;width:14px;height:14px;background:#e2c178;transform:rotate(45deg);border:2px solid #06151d"></div><div style="position:absolute;right:-7px;top:-7px;width:14px;height:14px;background:#e2c178;transform:rotate(45deg);border:2px solid #06151d"></div><div style="position:absolute;left:50%;top:-10px;transform:translateX(-50%);width:96px;height:10px;background:#0c2834;border:2px solid #d6b368;border-bottom:none;clip-path:polygon(12% 0,88% 0,100% 100%,0 100%)"></div>`,
    },
    '05': {
      font: "'Nimbus Sans Narrow','Barlow',sans-serif",
      consoleBg: `radial-gradient(ellipse at 18% 0%,rgba(192,132,252,0.22),transparent 45%),radial-gradient(ellipse at 82% 0%,rgba(56,232,255,0.18),transparent 45%),linear-gradient(155deg,#1d1433 0%,#0d0a1a 60%,#171029 100%)`,
      consoleStyle: `clip-path:polygon(26px 0,calc(100% - 26px) 0,100% 26px,100% 100%,0 100%,0 26px);box-shadow:0 -10px 30px rgba(0,0,0,0.92)`,
      topStyle: `background:linear-gradient(135deg,#1f1538,#0d0a1a);border-bottom:2.5px solid #c084fc;clip-path:polygon(0 0,100% 0,100% 100%,16px 100%)`,
      waveStyle: `background:linear-gradient(180deg,#241742,#0e0a1d);border-bottom:3px solid #38e8ff;clip-path:polygon(0 0,100% 0,92% 100%,8% 100%);padding:8px 36px`,
      accent: '#38e8ff', accent2: '#c084fc', ink: '#f6f3ff', sub: '#a99bd4',
      well: 'rgba(8,6,18,0.84)', wellBorder: 'rgba(192,132,252,0.52)', div: 'rgba(192,132,252,0.34)',
      hp: 'linear-gradient(90deg,#a855f7,#38e8ff)', mp: 'linear-gradient(90deg,#6366f1,#c084fc)',
      heroFrame: null, cmdBg: 'rgba(192,132,252,0.11)', cmdHi: 'linear-gradient(135deg,#9333ea,#0284c7)',
      topOrnament: `<svg viewBox="0 0 1152 218" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:5"><polyline points="1,218 1,26 26,1 1126,1 1151,26 1151,218" fill="none" stroke="url(#shardGrad)" stroke-width="4"/><defs><linearGradient id="shardGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#c084fc"/><stop offset="50%" stop-color="#38e8ff"/><stop offset="100%" stop-color="#c084fc"/></linearGradient></defs></svg>`,
    },
    '06': {
      font: "'P052',Georgia,serif",
      consoleBg: `radial-gradient(ellipse at 50% 0%,rgba(201,51,38,0.22),transparent 60%),linear-gradient(180deg,#210a0c 0%,#100406 60%,#190709 100%)`,
      consoleStyle: `border-top:5px solid #dc2626;border-left:2.5px solid #e8c068;border-right:2.5px solid #e8c068;box-shadow:inset 0 2px 0 #f0cb75,0 -10px 30px rgba(0,0,0,0.90)`,
      topStyle: `background:linear-gradient(180deg,#250b0e,#110506);border-bottom:2.5px solid #e8c068;border-left:3px solid #dc2626`,
      waveStyle: `background:linear-gradient(180deg,#2a0d10,#130608);border-bottom:4px solid #dc2626;border-left:2px solid #f0cb75;border-right:2px solid #f0cb75`,
      accent: '#f0cb75', accent2: '#f87171', ink: '#fbf2e0', sub: '#cfb597',
      well: 'rgba(10,3,5,0.84)', wellBorder: '#9c7236', div: 'rgba(240,203,117,0.38)',
      hp: 'linear-gradient(90deg,#b91c1c,#ef4444)', mp: 'linear-gradient(90deg,#1d4ed8,#60a5fa)',
      heroFrame: null, cmdBg: 'rgba(245,234,210,0.06)', cmdHi: 'linear-gradient(180deg,#dc2626,#881313)',
      topOrnament: `<div style="position:absolute;left:0;top:0;width:28px;height:4px;background:#f0cb75"></div><div style="position:absolute;right:0;top:0;width:28px;height:4px;background:#f0cb75"></div>`,
    },
    '07': {
      font: "'C059','P052',Georgia,serif",
      consoleBg: `linear-gradient(180deg,rgba(32,24,18,0.95),rgba(14,10,8,0.98)),url('${A.tIron}')`,
      consoleStyle: `border:14px solid transparent;border-bottom:none;border-image-source:url('${A.kbBronze}');border-image-slice:16;border-image-repeat:stretch;box-shadow:0 -12px 34px rgba(0,0,0,0.92)`,
      topStyle: `background:rgba(24,18,14,0.95);border:2px solid #a87e48;border-top:none`,
      waveStyle: `background:rgba(28,20,15,0.96);border:2px solid #d6a868;border-top:none;border-radius:0 0 14px 14px`,
      accent: '#dfa964', accent2: '#ef4444', ink: '#f4ead8', sub: '#b29e86',
      well: 'rgba(10,7,5,0.86)', wellBorder: '#755633', div: 'rgba(214,168,104,0.36)',
      hp: 'linear-gradient(180deg,#dc2626,#7f1d1d)', mp: 'linear-gradient(180deg,#3b82f6,#1e3a8a)',
      heroFrame: null, cmdBg: '#19130f', cmdHi: 'linear-gradient(180deg,#a61d1d,#4c0b0b)',
    },
    '08': {
      font: "'P052',Georgia,serif",
      consoleBg: `linear-gradient(180deg,#163226,#0c1e16)`,
      consoleStyle: `border:14px solid transparent;border-bottom:none;border-image-source:url('${A.kbGold}');border-image-slice:16;border-image-repeat:stretch;box-shadow:0 -10px 30px rgba(0,0,0,0.84)`,
      topStyle: `background:linear-gradient(180deg,#f5ecd7,#e6d7b6);color:#21170e;border:2px solid #c99f44;border-top:none;border-radius:0 0 6px 6px`,
      waveStyle: `background:linear-gradient(180deg,#f6eedc,#e5d5b2);color:#1f1710;border:2px solid #c99f44;border-top:none;border-radius:0 0 12px 12px`,
      accent: '#e2be68', accent2: '#4ade80', ink: '#f8f0de', sub: '#a8c7b5',
      well: 'rgba(7,19,14,0.78)', wellBorder: '#8c743a', div: 'rgba(226,190,104,0.40)',
      hp: 'linear-gradient(180deg,#4ade80,#15803d)', mp: 'linear-gradient(180deg,#60a5fa,#1d4ed8)',
      heroFrame: null, cmdBg: 'rgba(246,238,220,0.08)', cmdHi: 'linear-gradient(180deg,#d9a441,#8c6018)',
      lightWave: true, lightTopRight: true, parchmentRibbon: true,
    },
    '09': {
      font: "'Nimbus Sans Narrow','Barlow',sans-serif",
      consoleBg: `linear-gradient(180deg,#181c26,#0e1118)`,
      consoleStyle: `border-top:4px solid #f42547;border-left:2px solid #353e54;border-right:2px solid #353e54;box-shadow:0 -12px 32px rgba(0,0,0,0.86)`,
      topStyle: `background:#f5f3ee;color:#12151e;border-bottom:3px solid #f42547`,
      waveStyle: `background:#141822;border-bottom:3px solid #f5b027`,
      accent: '#f42547', accent2: '#f5b027', ink: '#f8fafc', sub: '#94a3b8',
      well: 'rgba(8,10,16,0.84)', wellBorder: '#374157', div: 'rgba(255,255,255,0.16)',
      hp: 'linear-gradient(90deg,#f42547,#fb7185)', mp: 'linear-gradient(90deg,#38bdf8,#818cf8)',
      heroFrame: null, cmdBg: 'rgba(255,255,255,0.06)', cmdHi: '#f42547',
      ceramicLeft: true, lightTopRight: true,
    },
    '10': {
      font: "'Barlow',sans-serif",
      compactPro: true,
      consoleBg: `linear-gradient(180deg,rgba(24,28,36,0.95),rgba(13,16,22,0.98)),url('${A.tStone}')`,
      consoleStyle: `border:1px solid #000;border-top:2px solid #59667d;border-bottom:none;box-shadow:inset 0 1px 0 rgba(255,255,255,0.16),0 -10px 30px rgba(0,0,0,0.88)`,
      topStyle: `background:rgba(16,19,25,0.94);border:1px solid #000;border-bottom:1.5px solid #59667d`,
      waveStyle: `background:rgba(20,24,32,0.95);border:1px solid #000;border-bottom:2px solid #d4a94d`,
      accent: '#d4a94d', accent2: '#4ade80', ink: '#f1f5f9', sub: '#94a3b8',
      well: '#0c0f15', wellBorder: '#323b4a', div: '#2d3544',
      hp: 'linear-gradient(180deg,#4ade80,#16a34a)', mp: 'linear-gradient(180deg,#60a5fa,#2563eb)',
      heroFrame: null, cmdBg: '#141922', cmdHi: '#1f5439',
    },
  }[id];
}

function renderScene(id, mode, bgKey, A, heroIdx = 0, idleKind = 'hidden') {
  const hero = mode === 'hero';
  const tavern = mode === 'tavern';
  const armoury = mode === 'armoury';
  const portal = mode === 'portal';
  const idle = !hero && !tavern && !armoury && !portal;
  const collapseCenter = idle && idleKind === 'hidden';
  const H = SQUAD[heroIdx] || SQUAD[0];
  const bg = bgKey === 'combat' ? A.bgCombat : A.bgDiorama;
  const T = themeSpec(id, A);

  const cmdItems = hero
    ? [
        ['star','Talent','U',H.star,'hero'], ['swords','Train 85','L',false,'hero'], ['move','Move','M',false,'hero'],
        ['crown','Tavern','T',false,'tavern'], ['anvil','Armoury','I',false,'armoury'], ['portal','Portal','P',false,'portal'],
        ['hammer','Focus','F',false,'idle'], ['fast','2× Spd','1-3',false,''], ['pause','Pause','Spc',false,''],
      ]
    : [
        ['crown','Tavern','T',tavern,'tavern'], ['anvil','Armoury','I',armoury,'armoury'], ['portal','Portal','P',portal,'portal'],
        ['hammer','Focus','F',false,'idle'], ['reroll','Reroll 5','R',false,''], ['swords','Merge','G',false,''],
        ['fast','2× Spd','1-3',false,''], ['pause','Wave','Spc',idle,''], ['gear','Menu','Esc',false,'idle'],
      ];

  const zone1Html = hero ? `
    <div style="position:relative;flex:1;background:radial-gradient(circle at 50% 35%,rgba(255,255,255,0.12),rgba(0,0,0,0.84));border:1.5px solid ${T.accent};overflow:hidden">
      <img src="${A[H.fig]}" style="position:absolute;left:50%;top:0;transform:translateX(-50%);height:${H.fig==='figKaede'?'152px':'100%'};width:${H.fig==='figKaede'?'auto':'100%'};object-fit:cover">
      <span class="num" style="position:absolute;bottom:4px;right:4px;padding:1px 6px;background:rgba(0,0,0,0.84);border:1px solid ${T.accent};font-family:Barlow,sans-serif;font-size:12px;font-weight:900;color:${T.accent}">Lv ${H.lv}</span>
    </div>
    <div style="margin-top:6px;display:flex;flex-direction:column;gap:4px;font-family:Barlow,sans-serif">
      <div style="position:relative;height:15px;background:#0a0e0c;border:1px solid rgba(255,255,255,0.16)"><i style="display:block;width:${H.hp}%;height:100%;background:${T.hp}"></i><span class="num" style="position:absolute;inset:0;display:grid;place-items:center;font-size:10px;font-weight:900;color:#fff;text-shadow:0 1px 2px #000">${H.hpTxt}</span></div>
      <div style="position:relative;height:13px;background:#090d14;border:1px solid rgba(255,255,255,0.14)"><i style="display:block;width:${H.mp}%;height:100%;background:${T.mp}"></i><span class="num" style="position:absolute;inset:0;display:grid;place-items:center;font-size:10px;font-weight:800;color:#fff;text-shadow:0 1px 2px #000">${H.mpTxt}</span></div>
    </div>
  ` : (tavern || armoury || portal) ? `
    <div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;background:${T.ceramicLeft?'#eae6dc':T.well};border:1.5px solid ${T.ceramicLeft?'#1e2433':T.accent}">
      <div style="color:${T.ceramicLeft?'#f42547':T.accent}">${gi(tavern?'crown':armoury?'anvil':'portal',42)}</div>
      <div style="font-family:Barlow,sans-serif;font-size:15px;font-weight:900;color:${T.ceramicLeft?'#12151e':T.ink}">${tavern?'Tavern':armoury?'Armoury':'Rift Portal'}</div>
      <div style="font-family:Barlow,sans-serif;font-size:11px;font-weight:600;color:${T.ceramicLeft?'#475569':T.sub}">${tavern?'Recruit Heroes':armoury?'Relic Forge · Lv 5':'Pact Contracts'}</div>
    </div>
    <div style="margin-top:6px;display:grid;grid-template-columns:1fr;gap:5px;font-family:Barlow,sans-serif;font-size:11px;font-weight:800">
      <div data-act="idle" style="cursor:pointer;padding:5px 4px;text-align:center;background:${T.ceramicLeft?'#181c26':T.well};color:${T.ceramicLeft?'#f8fafc':T.ink};border:1px solid ${T.ceramicLeft?'#181c26':T.wellBorder}">Close [Esc]</div>
    </div>
  ` : `
    <div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;background:${T.ceramicLeft?'#eae6dc':T.well};border:1.5px solid ${T.ceramicLeft?'#1e2433':T.wellBorder}">
      <div style="color:${T.ceramicLeft?'#f42547':T.accent}">${gi('hammer',42)}</div>
      <div style="font-family:Barlow,sans-serif;font-size:15px;font-weight:900;color:${T.ceramicLeft?'#12151e':T.ink}">Builder</div>
      <div style="font-family:Barlow,sans-serif;font-size:11px;font-weight:600;color:${T.ceramicLeft?'#475569':T.sub}">Idle · Ready</div>
    </div>
    <div style="margin-top:6px;display:grid;grid-template-columns:1fr 1fr;gap:5px;font-family:Barlow,sans-serif;font-size:11px;font-weight:800">
      <div style="padding:5px 4px;text-align:center;background:${T.cmdHi};color:#fff;border:1px solid ${T.accent}">Focus [F]</div>
      <div data-act="idle" style="cursor:pointer;padding:5px 4px;text-align:center;background:${T.ceramicLeft?'#181c26':T.well};color:${T.ceramicLeft?'#f8fafc':T.ink};border:1px solid ${T.ceramicLeft?'#181c26':T.wellBorder}">Clear</div>
    </div>
  `;

  const ribbonStyle = T.parchmentRibbon
    ? 'background:linear-gradient(180deg,#f5ecd7,#e4d4b0);color:#20160d;padding:2px 9px;border:1px solid #c99f44;border-radius:3px'
    : '';
  const ribTitleCol = T.parchmentRibbon ? '#20160d' : T.accent;
  const ribSubCol = T.parchmentRibbon ? '#6b4e2e' : T.sub;

  let zone2Html = '';
  if (idle && idleKind === 'crest') {
    zone2Html = `
      <div style="position:relative;flex:1;display:grid;place-items:center;background:radial-gradient(ellipse at 50% 42%,rgba(255,255,255,0.035),transparent 65%),${T.well};border:1px solid ${T.wellBorder};box-shadow:inset 0 3px 18px rgba(0,0,0,0.72);overflow:hidden">
        <svg viewBox="0 0 540 176" style="width:100%;height:100%;display:block" aria-hidden="true">
          <g stroke="${T.accent}" fill="none" opacity="0.34">
            <rect x="10" y="10" width="520" height="156" stroke-width="1.2"/>
            <path d="M10 30 L30 10 M510 10 L530 30 M10 146 L30 166 M510 166 L530 146" stroke-width="1.8"/>
            <line x1="56" y1="88" x2="212" y2="88" stroke-width="1.2"/>
            <line x1="328" y1="88" x2="484" y2="88" stroke-width="1.2"/>
            <polygon points="270,30 314,88 270,146 226,88" stroke-width="2"/>
            <polygon points="270,45 300,88 270,131 240,88" stroke-width="1.2"/>
            <path d="M250,62 L290,114 M290,62 L250,114" stroke-width="2.2" stroke-linecap="round"/>
            <circle cx="270" cy="88" r="7" fill="${T.accent}" fill-opacity="0.4" stroke-width="1.5"/>
          </g>
          <g fill="${T.accent}" opacity="0.45">
            <circle cx="20" cy="20" r="2.2"/><circle cx="520" cy="20" r="2.2"/>
            <circle cx="20" cy="156" r="2.2"/><circle cx="520" cy="156" r="2.2"/>
          </g>
        </svg>
      </div>`;
  } else if (idle && idleKind === 'intel') {
    const dpsRows = [
      { id: 'kaede', name: 'Kaede', val: '4.8k', pct: 100, col: T.accent },
      { id: 'juno',  name: 'Juno',  val: '3.1k', pct: 65,  col: '#f59e0b' },
      { id: 'orrin', name: 'Orrin', val: '1.9k', pct: 40,  col: '#a855f7' },
      { id: 'lysa',  name: 'Lysa',  val: '1.4k', pct: 29,  col: '#38bdf8' },
    ];
    zone2Html = `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;flex:1;font-family:Barlow,sans-serif">
        <div style="display:flex;flex-direction:column;justify-content:space-between;padding:7px 9px;background:${T.well};border:1px solid ${T.wellBorder}">
          <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:800"><span style="color:${T.accent}">Wave Forecast</span><span style="color:${T.sub}">Crossroads</span></div>
          ${[['W5 Now','12 Rift Knights','Heavy',true],['W6 Next','18 Swarmlings','Swarm',false],['W7 Boss','Rift Warden','Boss',false]].map(([w,nm,tg,now])=>`
            <div style="display:flex;align-items:center;gap:7px;padding:4px 6px;background:${now?'rgba(255,255,255,0.06)':'rgba(0,0,0,0.28)'};border-left:2px solid ${now?T.accent:T.wellBorder}">
              <img src="${A.eKnight}" style="width:24px;height:24px;border-radius:3px;flex:none">
              <div style="flex:1;min-width:0">
                <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:800"><span style="color:${now?T.ink:T.sub}">${nm}</span><span style="color:${now?T.accent:T.sub}">${w}</span></div>
                <div style="font-size:10px;color:${T.sub}">${tg}</div>
              </div>
            </div>`).join('')}
        </div>
        <div style="display:flex;flex-direction:column;justify-content:space-between;padding:7px 9px;background:${T.well};border:1px solid ${T.wellBorder}">
          <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:800"><span style="color:${T.accent}">Squad Damage</span><span class="num" style="color:${T.sub}">11.2k total</span></div>
          ${dpsRows.map((r,idx)=>`
            <div data-hero="${idx}" style="cursor:pointer;display:flex;align-items:center;gap:6px">
              <img src="${A[r.id]}" style="width:22px;height:22px;border-radius:3px;border:1px solid ${T.wellBorder};flex:none">
              <div style="flex:1;min-width:0">
                <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:700;line-height:1.1"><span>${r.name}</span><span class="num" style="color:${T.sub}">${r.val}</span></div>
                <div style="height:5px;background:rgba(0,0,0,0.6);margin-top:2px"><i style="display:block;width:${r.pct}%;height:100%;background:${r.col}"></i></div>
              </div>
            </div>`).join('')}
        </div>
      </div>`;
  } else if (idle && idleKind === 'doors') {
    zone2Html = `
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;flex:1;font-family:Barlow,sans-serif">
        ${[
          ['tavern','crown','Tavern','T','3 Hero Offers','Recruit · Reroll'],
          ['armoury','anvil','Armoury','I','Item Lv 5','4 Relics · Forge'],
          ['portal','portal','Rift Portal','P','2 / 7 Signed','Wave Contracts'],
        ].map(([act,ic,nm,hk,sub1,sub2])=>`
          <div data-act="${act}" style="cursor:pointer;position:relative;display:flex;flex-direction:column;justify-content:space-between;padding:10px 11px;background:linear-gradient(180deg,rgba(255,255,255,0.035),rgba(0,0,0,0.45)),${T.well};border:1px solid ${T.wellBorder};box-shadow:inset 0 1px 0 rgba(255,255,255,0.06)">
            <span style="position:absolute;top:7px;right:8px;padding:1px 6px;font-size:10px;font-weight:900;background:rgba(0,0,0,0.55);border:1px solid ${T.wellBorder};color:${T.accent}">${hk}</span>
            <div style="color:${T.accent};margin-top:4px">${gi(ic,28)}</div>
            <div>
              <div style="font-size:15px;font-weight:800;color:${T.ink}">${nm}</div>
              <div style="font-size:11px;font-weight:700;color:${T.accent2};margin-top:2px">${sub1}</div>
              <div style="font-size:10px;color:${T.sub};margin-top:1px">${sub2}</div>
            </div>
          </div>`).join('')}
      </div>`;
  } else if (hero) {
    zone2Html = `
      <div style="display:flex;align-items:baseline;justify-content:space-between;${ribbonStyle}">
        <div><b style="font-size:19px;color:${T.parchmentRibbon?'#20160d':T.ink}">${H.name}</b> <span style="font-family:Barlow,sans-serif;font-size:12px;color:${ribSubCol};margin-left:8px">${H.title}</span></div>
        <span class="num" style="font-family:Barlow,sans-serif;font-size:12px;font-weight:800;color:${T.parchmentRibbon?'#7a5418':T.accent}">Level ${H.lv} · ${H.xp}% XP</span>
      </div>
      <div style="height:6px;background:${T.well};border:1px solid ${T.wellBorder};margin:3px 0"><i style="display:block;width:${H.xp}%;height:100%;background:linear-gradient(90deg,#9333ea,${T.accent})"></i></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-family:Barlow,sans-serif">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px">
          ${[['Damage',H.dmg],['Speed',H.spd],['Range',H.rng],['Crit',H.crit]].map(([k,v])=>`
            <div style="padding:3px 7px;background:${T.well};border:1px solid ${T.wellBorder}"><div style="font-size:10px;color:${T.sub}">${k}</div><b class="num" style="font-size:13px">${v}</b></div>`).join('')}
        </div>
        <div style="display:flex;flex-direction:column;justify-content:space-between;padding:5px 9px;background:${T.well};border:1px solid ${T.wellBorder};font-size:12px">
          <div style="display:flex;justify-content:space-between"><span style="color:${H.pri==='str'?T.accent:T.sub};${H.pri==='str'?'font-weight:800':''}">${H.pri==='str'?'★ ':''}Strength</span><b class="num" style="${H.pri==='str'?'color:'+T.accent:''}">${H.str}</b></div>
          <div style="display:flex;justify-content:space-between"><span style="color:${H.pri==='agi'?T.accent:T.sub};${H.pri==='agi'?'font-weight:800':''}">${H.pri==='agi'?'★ ':''}Agility</span><b class="num" style="${H.pri==='agi'?'color:'+T.accent:''}">${H.agi}</b></div>
          <div style="display:flex;justify-content:space-between"><span style="color:${H.pri==='int'?T.accent:T.sub};${H.pri==='int'?'font-weight:800':''}">${H.pri==='int'?'★ ':''}Intellect</span><b class="num" style="${H.pri==='int'?'color:'+T.accent:''}">${H.int}</b></div>
        </div>
      </div>
      <div style="display:flex;gap:5px;font-family:Barlow,sans-serif;font-size:11px;font-weight:700;margin-top:3px">
        <span style="padding:2px 8px;background:${T.well};border:1px solid ${T.wellBorder}">Lv1 ${H.tal}</span>
        ${H.star ? `<span style="padding:2px 8px;background:rgba(245,158,11,0.22);border:1px solid #f59e0b;color:#fde68a">${gi('star',11)} Lv4 Ready</span>` : `<span style="padding:2px 8px;background:${T.well};border:1px solid ${T.wellBorder};color:${T.sub}">Lv4</span>`}
        <span style="padding:2px 8px;background:${T.well};color:${T.sub}">Lv7</span>
        <span style="padding:2px 8px;background:${T.well};color:${T.sub}">Lv10</span>
      </div>`;
  } else if (tavern) {
    zone2Html = `
      <div style="display:flex;align-items:center;justify-content:space-between;font-family:Barlow,sans-serif;margin-bottom:6px;${ribbonStyle}">
        <span style="font-size:13px;font-weight:800;color:${ribTitleCol}">Tavern Offers <span style="color:${ribSubCol};font-weight:600">[T]</span></span>
        <div style="display:flex;gap:7px;font-size:11px;font-weight:700">
          <span style="padding:2px 8px;background:${T.parchmentRibbon?'#23190f':T.well};border:1px solid ${T.wellBorder};color:#fde08d">${gi('reroll',11)} 5g</span>
          <span style="padding:2px 8px;background:${T.parchmentRibbon?'#23190f':T.well};border:1px solid ${T.wellBorder};color:${T.parchmentRibbon?'#e8dcc4':T.sub}">${gi('lock',11)} Lock</span>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;flex:1">
        ${OFFERS.map(o=>`
          <div style="position:relative;overflow:hidden;background:${T.well};border:1.5px solid ${T.wellBorder};display:flex;flex-direction:column;justify-content:space-between;padding:8px 9px">
            <img src="${A[o.fig]}" style="position:absolute;right:-8px;bottom:-6px;height:134px;width:auto;filter:drop-shadow(0 3px 8px rgba(0,0,0,0.75))">
            <div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(8,8,12,0.92),rgba(8,8,12,0.48) 60%,transparent)"></div>
            <div style="position:relative;z-index:2">
              <div style="font-size:16px;font-weight:800;color:${T.ink}">${o.name}</div>
              <div style="font-family:Barlow,sans-serif;font-size:11px;font-weight:700;color:${o.col}">${o.role}</div>
            </div>
            <div class="num" style="position:relative;z-index:2;font-family:Barlow,sans-serif;font-size:14px;font-weight:900;color:#f5d061">${gi('coins',13)} ${o.cost}</div>
          </div>`).join('')}
      </div>`;
  } else if (armoury) {
    zone2Html = `
      <div style="display:flex;align-items:center;justify-content:space-between;font-family:Barlow,sans-serif;margin-bottom:6px;${ribbonStyle}">
        <span style="font-size:13px;font-weight:800;color:${ribTitleCol}">Armoury <span style="color:${ribSubCol};font-weight:600">[I] · Item Lv 5</span></span>
        <span style="padding:2px 8px;background:${T.parchmentRibbon?'#23190f':T.well};border:1px solid ${T.wellBorder};color:#fde08d;font-size:11px;font-weight:700">${gi('reroll',11)} 5g</span>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:6px;flex:1;font-family:Barlow,sans-serif">
        ${ARMOURY_OFFERS.map(it=>`
          <div style="display:flex;align-items:center;gap:8px;padding:5px 8px;background:${T.well};border:1.5px solid ${it.locked?T.accent:T.wellBorder};min-width:0">
            <div class="${it.cls}" style="width:44px;height:44px;border:1.5px solid ${it.col};flex:none;overflow:hidden;background:#07080c"><img src="${A[it.img]}" style="width:100%;height:100%;object-fit:cover"></div>
            <div style="flex:1;min-width:0">
              <div style="display:flex;justify-content:space-between;align-items:baseline;gap:4px">
                <span style="font-size:12px;font-weight:800;color:${it.col};overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${it.name}</span>
                <span class="num" style="font-size:12px;font-weight:900;color:#f5d061;flex:none">${gi('coins',11)} ${it.cost}</span>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-top:2px">
                <span style="font-size:10px;color:${T.sub};overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${it.stat}</span>
                <span style="color:${it.locked?T.accent:T.sub};opacity:${it.locked?1:0.45}">${gi('lock',11)}</span>
              </div>
            </div>
          </div>`).join('')}
      </div>`;
  } else if (portal) {
    zone2Html = `
      <div style="display:flex;align-items:center;justify-content:space-between;font-family:Barlow,sans-serif;margin-bottom:6px;${ribbonStyle}">
        <span style="font-size:13px;font-weight:800;color:${ribTitleCol}">Portal Contracts <span style="color:${ribSubCol};font-weight:600">[P]</span></span>
        <span class="num" style="font-size:11px;font-weight:700;color:${ribSubCol}">Completed 2 / 7</span>
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:7px;flex:1;font-family:Barlow,sans-serif">
        ${PORTAL_CONTRACTS.map(p=>`
          <div style="display:flex;flex-direction:column;justify-content:space-between;padding:7px 8px;background:${T.well};border:1.5px solid ${p.signed?T.accent:T.wellBorder}">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <span style="display:flex;gap:3px">${[0,1,2,3,4].map(i=>`<i style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${i<p.diff?p.col:'rgba(255,255,255,0.12)'}"></i>`).join('')}</span>
              <span class="num" style="font-size:10px;font-weight:800;color:${T.sub}">Lv ${p.lv}</span>
            </div>
            <div>
              <div style="font-size:13px;font-weight:800;color:${T.ink};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${p.name}</div>
              <div style="display:flex;align-items:center;gap:4px;font-size:10px;color:${T.sub};margin-top:2px"><img src="${A.eKnight}" style="width:14px;height:14px;border-radius:2px">${p.foe}</div>
              <div style="font-size:11px;font-weight:800;color:${p.rewCol};margin-top:3px">${p.rew}</div>
            </div>
            <div style="padding:3px 6px;text-align:center;font-size:11px;font-weight:800;background:${p.signed?T.cmdHi:T.cmdBg};border:1px solid ${p.signed?T.accent:T.wellBorder};color:${p.signed?'#fff':T.ink}">${p.signed?'Signed':'Sign'}</div>
          </div>`).join('')}
      </div>`;
  }

  return `
    <div class="scene" style="font-family:${T.font};color:${T.ink}">
      <img class="bg-img" src="${bg}">
      <div class="vig" style="background:radial-gradient(ellipse at 50% 48%,transparent 58%,rgba(8,10,14,0.44) 100%)"></div>

      <!-- ===== TOP-LEFT: WARCRAFT III VERTICAL HERO STACK (F1-F4) ===== -->
      <div class="tl-stack">
        ${SQUAD.map((u,idx)=>{
          const sel = hero && idx === heroIdx;
          if (T.heroFrame) {
            return `
              <div data-hero="${idx}" style="display:flex;align-items:center;cursor:pointer">
                <div class="wc-paint-av">
                  ${u.star ? `<span class="t-pip" style="top:2px;right:2px">${gi('plus',12)}</span>` : ''}
                  <img class="p" src="${A[u.id]}">
                  <img class="f" src="${T.heroFrame}">
                </div>
                <div style="margin-left:-10px;padding:6px 12px 6px 16px;width:136px;background:rgba(14,12,10,0.88);border:1.5px solid ${sel?T.accent:T.wellBorder};border-left:none;border-radius:0 5px 5px 0;font-family:Barlow,sans-serif;${sel?'box-shadow:0 0 12px '+T.accent+'55':''}">
                  <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:800"><span>${u.name}</span><span style="color:${T.accent}">${u.key} · ${u.lv}</span></div>
                  <div style="height:7px;background:#090807;margin-top:4px"><i style="display:block;width:${u.hp}%;height:100%;background:${T.hp}"></i></div>
                  <div style="height:5px;background:#090807;margin-top:3px"><i style="display:block;width:${u.mp}%;height:100%;background:${T.mp}"></i></div>
                </div>
              </div>`;
          }
          return `
            <div data-hero="${idx}" style="position:relative;display:flex;align-items:center;gap:10px;padding:6px 12px 6px 6px;width:214px;cursor:pointer;background:${T.well};border:1.5px solid ${sel?T.accent:T.wellBorder};box-shadow:0 6px 16px rgba(0,0,0,0.72);font-family:Barlow,sans-serif;${id==='09'&&sel?'background:#f7f5f0;color:#12151e;border-color:#f42547':''}">
              ${u.star ? `<span class="t-pip" style="top:-7px;right:-7px">${gi('star',11)}</span>` : ''}
              <div style="position:relative;width:48px;height:48px;border:1.5px solid ${sel?T.accent:T.wellBorder};overflow:hidden;flex:none">
                <img src="${A[u.id]}" style="width:100%;height:100%;object-fit:cover">
                <span style="position:absolute;top:1px;left:2px;font-size:10px;font-weight:900;background:rgba(0,0,0,0.82);padding:0 3px;color:${T.accent}">${u.key}</span>
              </div>
              <div style="flex:1;min-width:0">
                <div style="display:flex;justify-content:space-between;font-size:14px;font-weight:800"><span>${u.name}</span><span style="color:${T.accent}">Lv ${u.lv}</span></div>
                <div style="height:6px;background:rgba(0,0,0,0.55);margin-top:5px"><i style="display:block;width:${u.hp}%;height:100%;background:${T.hp}"></i></div>
                <div style="height:4px;background:rgba(0,0,0,0.55);margin-top:3px"><i style="display:block;width:${u.mp}%;height:100%;background:${T.mp}"></i></div>
              </div>
            </div>`;
        }).join('')}
      </div>

      <!-- ===== TOP-CENTER: CLEAN WAVE & SPEED BAR ===== -->
      <div style="position:absolute;top:0;left:50%;transform:translateX(-50%);padding:8px 28px;display:flex;align-items:center;gap:18px;${T.waveStyle}">
        <div>
          <div class="num" style="font-size:21px;font-weight:900;line-height:1.05;color:${T.lightWave?'#1e160f':T.ink}">Wave 5 <span style="font-size:14px;opacity:0.65">/ 25</span></div>
          <div style="font-family:Barlow,sans-serif;font-size:12px;color:${T.lightWave?'#6b4e2e':T.sub}">The Crossroads · Rift Knight</div>
        </div>
        <span style="padding:5px 13px;background:${T.cmdHi};border:1px solid ${T.accent};color:#fff;font-family:Barlow,sans-serif;font-size:13px;font-weight:800;border-radius:3px">${gi('fast',13)} 2× Live</span>
        <img src="${A.eKnight}" style="width:32px;height:32px;border-radius:4px;border:1.5px solid ${T.accent}">
      </div>

      <!-- ===== TOP-RIGHT: CLEAN ECONOMY STRIP ===== -->
      <div class="num" style="position:absolute;top:0;right:18px;padding:10px 22px;display:flex;align-items:center;gap:22px;font-family:Barlow,sans-serif;font-size:18px;font-weight:800;${T.topStyle}">
        <span style="color:${T.lightTopRight?'#b45309':'#f5d061'}">${gi('coins',18)} 145</span>
        <span style="color:${T.lightTopRight?'#dc2626':'#fb7185'}">${gi('heart',18)} 18/20</span>
        <span style="color:${T.lightTopRight?'#7c3aed':'#c4b5fd'}">${gi('crystal',18)} 24</span>
        <span style="color:${T.lightTopRight?'#047857':T.accent2}">${gi('banner',17)} 4/5</span>
        <span style="opacity:0.75">${gi('gear',18)}</span>
      </div>

      <!-- ===== BOTTOM-CENTER: ICONIC 4-ZONE WARCRAFT III RECTANGLE CONSOLE ===== -->
      <div class="wc-console ${T.compactPro?'compact-pro':''}" style="background:${T.consoleBg};background-size:256px;${T.consoleStyle};${collapseCenter?'width:592px;grid-template-columns:164px 152px 1fr;':''}">
        ${T.topOrnament || ''}

        <!-- ZONE 1: LEFT CONTEXT PORTRAIT (Builder / Selected Hero / Building Crest) -->
        <div class="wc-zone" style="border-right:1px solid ${T.div};${T.ceramicLeft?'background:#f5f3ee;color:#12151e':''}">
          ${zone1Html}
        </div>

        ${collapseCenter ? '' : `
        <!-- ZONE 2: CONTEXTUAL CENTER BAY (Hidden / Relief / Intel / Doors -> Hero / Tavern / Armoury / Portal) -->
        <div class="wc-zone" style="border-right:1px solid ${T.div}">
          ${zone2Html}
        </div>`}

        <!-- ZONE 3: CLASSIC WC3 2x3 INVENTORY / STASH -->
        <div class="wc-zone z-inv" style="border-right:1px solid ${T.div}">
          <div style="display:flex;justify-content:space-between;font-family:Barlow,sans-serif;font-size:11px;font-weight:800;color:${T.sub};margin-bottom:4px;padding:0 4px">
            <span>${hero ? 'Items' : 'Stash'}</span><span style="color:${T.accent2}">${hero ? '3/6' : 'Merge'}</span>
          </div>
          <div class="inv-grid">
            ${(hero ? [STASH[0],STASH[1],STASH[3],null,null,null] : STASH).map(s=>`
              <div class="inv-slot ${s?s.cls:''}" style="background:${T.well};border:1.5px solid ${T.wellBorder}">
                ${s ? `<img src="${A[s.img]}">` : ''}
              </div>`).join('')}
          </div>
        </div>

        <!-- ZONE 4: CLASSIC WC3 3x3 COMMAND CARD -->
        <div class="wc-zone z-cmd">
          <div class="cmd-grid" style="font-family:Barlow,sans-serif">
            ${cmdItems.map(([ic,lb,k,hi,act])=>`
              <div ${act?`data-act="${act}"`:''} class="cmd-cell" style="${act?'cursor:pointer;':''}background:${hi?T.cmdHi:T.cmdBg};border:1.5px solid ${hi?T.accent:T.wellBorder}">
                <span class="hk" style="color:${hi?'#fff':T.accent}">${k}</span>
                <span style="color:${hi?'#fff':T.accent}">${gi(ic,19)}</span>
                <span class="lb" style="color:${hi?'#fff':T.ink}">${lb}</span>
              </div>`).join('')}
          </div>
        </div>
      </div>
    </div>`;
}
"""

RENDERER_JS_FILLED = RENDERER_JS.replace("__CONCEPTS_JSON__", json.dumps(CONCEPTS))

GALLERY_HTML = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Riftward — 10 Warcraft III Center-Console HUD Styles</title>
<style>
  *, *::before, *::after {{ box-sizing: border-box; }}
  html, body {{
    margin: 0; padding: 0;
    font-family: var(--font-sans, system-ui, -apple-system, sans-serif);
    color: var(--foreground, #eef1f7);
  }}
  .wrap {{ width: 100%; display: flex; flex-direction: column; gap: 10px; }}
  .tabs {{ display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 5px; width: 100%; }}
  .tab {{
    display: flex; align-items: center; gap: 6px; padding: 6px 8px;
    border-radius: var(--radius, 8px);
    border: 1px solid var(--border, rgba(255,255,255,0.12));
    background: var(--card, rgba(255,255,255,0.04));
    color: var(--foreground, #e8ecf4);
    font: inherit; font-size: 11px; font-weight: 600; cursor: pointer; text-align: left; min-width: 0;
  }}
  .tab:hover {{ border-color: var(--ring, #94a3b8); }}
  .tab.active {{ border-color: var(--primary, #a78bfa); background: var(--accent-surface, rgba(167, 139, 250, 0.16)); }}
  .tab .sw {{ flex: none; width: 10px; height: 10px; border-radius: 3px; border: 1px solid rgba(255,255,255,0.3); }}
  .tab .nm {{ overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }}
  .mode-row {{ display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }}
  .mode-left {{ display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }}
  .mode-group {{
    display: inline-flex; padding: 3px; border-radius: var(--radius, 8px);
    background: var(--card, rgba(255,255,255,0.05));
    border: 1px solid var(--border, rgba(255,255,255,0.12)); gap: 3px;
  }}
  .mbtn {{
    padding: 4px 10px; border: 0; border-radius: calc(var(--radius, 8px) - 2px);
    background: transparent; color: var(--muted-foreground, #9aa4b8);
    font: inherit; font-size: 11px; font-weight: 600; cursor: pointer;
  }}
  .mbtn.on {{ background: var(--primary, #7c3aed); color: var(--primary-foreground, #fff); }}
  .nav-btns {{ display: inline-flex; gap: 5px; }}
  .nbtn {{
    padding: 4px 10px; border-radius: var(--radius, 8px);
    border: 1px solid var(--border, rgba(255,255,255,0.14));
    background: var(--card, rgba(255,255,255,0.05));
    color: var(--foreground, #eef1f7); font: inherit; font-size: 11px; font-weight: 600; cursor: pointer;
  }}
  .stage-box {{
    position: relative; width: 100%; aspect-ratio: 16 / 9; overflow: hidden;
    border-radius: var(--radius, 10px);
    border: 1px solid var(--border, rgba(255,255,255,0.14)); background: #0a0d12;
  }}
  .stage-inner {{ position: absolute; top: 0; left: 0; width: 1920px; height: 1080px; transform-origin: 0 0; }}
  .info-strip {{
    padding: 10px 14px; border-radius: var(--radius, 8px);
    background: var(--card, rgba(255,255,255,0.04));
    border: 1px solid var(--border, rgba(255,255,255,0.12));
    display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 6px 14px;
  }}
  .info-title {{ font-size: 14px; font-weight: 700; }}
  .info-badge {{
    font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 99px;
    background: var(--secondary, rgba(255,255,255,0.08)); color: var(--foreground, #e2e8f0);
  }}
  .info-desc {{ width: 100%; font-size: 12px; color: var(--muted-foreground, #9aa4b8); line-height: 1.4; }}
  .grid-hdr {{
    display: flex; align-items: center; justify-content: space-between;
    font-size: 12px; font-weight: 600;
    color: var(--muted-foreground, #9aa4b8); margin-top: 2px;
  }}
  .thumb-grid {{ display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }}
  .tcard {{
    padding: 0; border: 1px solid var(--border, rgba(255,255,255,0.12));
    border-radius: var(--radius, 8px); background: var(--card, rgba(255,255,255,0.04));
    overflow: hidden; cursor: pointer; text-align: left; color: inherit; font: inherit;
  }}
  .tcard:hover {{ border-color: var(--ring, #94a3b8); }}
  .tcard.active {{ border-color: var(--primary, #a78bfa); box-shadow: 0 0 0 1px var(--primary, #a78bfa); }}
  .tcard .stage-box {{ border: 0; border-radius: 0; }}
  .tfoot {{ display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 6px 9px; font-size: 11px; }}
  .tfoot b {{ font-weight: 700; }}
  .tfoot span {{ color: var(--muted-foreground, #9aa4b8); font-size: 10px; }}
  @media (max-width: 520px) {{
    .tabs {{ grid-template-columns: repeat(2, minmax(0, 1fr)); }}
    .thumb-grid {{ grid-template-columns: 1fr; }}
  }}
  {MOCKUPS_CSS}
</style>
</head>
<body>
{ICON_SPRITE_SVG}
{IMG_BANK_HTML}
<div class="wrap">
  <div class="tabs" id="tabs"></div>
  <div class="mode-row">
    <div class="mode-left">
      <div class="mode-group">
        <button type="button" class="mbtn on" data-mode="idle">Idle</button>
        <button type="button" class="mbtn" data-mode="hero">Hero</button>
        <button type="button" class="mbtn" data-mode="tavern">Tavern [T]</button>
        <button type="button" class="mbtn" data-mode="armoury">Armoury [I]</button>
        <button type="button" class="mbtn" data-mode="portal">Portal [P]</button>
      </div>
      <div class="mode-group">
        <button type="button" class="mbtn on" id="bg-diorama">World</button>
        <button type="button" class="mbtn" id="bg-combat">Combat</button>
      </div>
    </div>
    <div class="nav-btns">
      <button type="button" class="nbtn" id="btn-prev">← Prev</button>
      <button type="button" class="nbtn" id="btn-next">Next →</button>
    </div>
  </div>
  <div class="stage-box" id="main-stage"><div class="stage-inner" id="main-inner"></div></div>
  <div class="info-strip" id="info"></div>
  <div class="grid-hdr">
    <span>All 10 WC3 Center-Console Styles — click any card to inspect full size above</span>
    <span id="grid-mode-lbl">General / Tavern</span>
  </div>
  <div class="thumb-grid" id="thumb-grid"></div>
</div>
<script>
{RENDERER_JS_FILLED}

let currentIdx = 9;
let currentMode = 'idle';
let currentHero = 0;
let currentBg = 'diorama';
const A = getImgs();
const MODE_LABEL = {{ idle: 'Idle (Placeholder)', hero: 'Hero Inspector', tavern: 'Tavern [T]', armoury: 'Armoury [I]', portal: 'Portal [P]' }};

function fitStages() {{
  document.querySelectorAll('.stage-box').forEach((box) => {{
    const inner = box.firstElementChild;
    if (inner && box.clientWidth > 0) inner.style.transform = `scale(${{box.clientWidth / 1920}})`;
  }});
}}

function bindMainInteractions() {{
  const root = document.getElementById('main-inner');
  root.querySelectorAll('[data-hero]').forEach((el) => {{
    el.addEventListener('click', () => {{
      const idx = Number(el.dataset.hero);
      if (currentMode === 'hero' && currentHero === idx) {{ currentMode = 'idle'; }}
      else {{ currentMode = 'hero'; currentHero = idx; }}
      renderMain(); renderAllThumbs();
    }});
  }});
  root.querySelectorAll('[data-act]').forEach((el) => {{
    el.addEventListener('click', () => {{
      const act = el.dataset.act;
      if (!act) return;
      currentMode = (act === currentMode && act !== 'hero') ? 'idle' : act;
      renderMain(); renderAllThumbs();
    }});
  }});
}}

function renderMain() {{
  const c = CONCEPTS[currentIdx];
  document.getElementById('main-inner').innerHTML = renderScene(c.id, currentMode, currentBg, A, currentHero);
  bindMainInteractions();
  document.getElementById('info').innerHTML = `
    <div class="info-title">${{c.id}} · ${{c.name}} <span class="info-badge">${{c.ref}}</span></div>
    <span class="info-badge">Click F1–F4 or Tavern/Armoury/Portal live in HUD</span>
    <div class="info-desc">${{c.craft}}</div>`;
  document.querySelectorAll('.tab').forEach((el, i) => el.classList.toggle('active', i === currentIdx));
  document.querySelectorAll('.tcard').forEach((el, i) => el.classList.toggle('active', i === currentIdx));
  document.querySelectorAll('[data-mode]').forEach((el) => el.classList.toggle('on', el.dataset.mode === currentMode));
  document.getElementById('bg-diorama').classList.toggle('on', currentBg === 'diorama');
  document.getElementById('bg-combat').classList.toggle('on', currentBg === 'combat');
  document.getElementById('grid-mode-lbl').textContent = (MODE_LABEL[currentMode] || currentMode) + ' · ' + (currentBg === 'combat' ? 'Combat' : 'World');
  fitStages();
}}

function renderAllThumbs() {{
  const grid = document.getElementById('thumb-grid');
  grid.innerHTML = CONCEPTS.map((c, idx) => `
    <button type="button" class="tcard ${{idx === currentIdx ? 'active' : ''}}" data-idx="${{idx}}">
      <div class="stage-box"><div class="stage-inner">${{renderScene(c.id, currentMode, currentBg, A, currentHero)}}</div></div>
      <div class="tfoot"><b>${{c.id}} · ${{c.name}}</b><span>${{c.ref}}</span></div>
    </button>`).join('');
  grid.querySelectorAll('.tcard').forEach((btn) => btn.addEventListener('click', () => {{
    currentIdx = Number(btn.dataset.idx); renderMain(); window.scrollTo({{ top: 0, behavior: 'smooth' }});
  }}));
  fitStages();
}}

const tabs = document.getElementById('tabs');
tabs.innerHTML = CONCEPTS.map((c, idx) => `
  <button type="button" class="tab ${{idx === currentIdx ? 'active' : ''}}" data-idx="${{idx}}">
    <span class="sw" style="background:linear-gradient(135deg,${{c.swatch[0]}} 45%,${{c.swatch[1]}} 45%)"></span>
    <span class="nm">${{c.id}} ${{c.name}}</span>
  </button>`).join('');
tabs.querySelectorAll('.tab').forEach((btn) => btn.addEventListener('click', () => {{ currentIdx = Number(btn.dataset.idx); renderMain(); }}));
document.querySelectorAll('[data-mode]').forEach((btn) => btn.addEventListener('click', () => {{
  const m = btn.dataset.mode;
  if (currentMode !== m) {{ currentMode = m; renderMain(); renderAllThumbs(); }}
}}));
document.getElementById('bg-diorama').onclick = () => {{ if (currentBg !== 'diorama') {{ currentBg = 'diorama'; renderMain(); renderAllThumbs(); }} }};
document.getElementById('bg-combat').onclick = () => {{ if (currentBg !== 'combat') {{ currentBg = 'combat'; renderMain(); renderAllThumbs(); }} }};
document.getElementById('btn-prev').onclick = () => {{ currentIdx = (currentIdx + CONCEPTS.length - 1) % CONCEPTS.length; renderMain(); }};
document.getElementById('btn-next').onclick = () => {{ currentIdx = (currentIdx + 1) % CONCEPTS.length; renderMain(); }};
renderMain();
renderAllThumbs();
if (typeof ResizeObserver !== 'undefined') new ResizeObserver(fitStages).observe(document.body);
window.addEventListener('resize', fitStages);
</script>
</body>
</html>
"""

with open(f"{ROOT}/gallery.html", "w", encoding="utf-8") as f:
    f.write(GALLERY_HTML)

IDLE_COMPARE_HTML = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Riftward — 4 Idle Center-Bay Options</title>
<style>
  *, *::before, *::after {{ box-sizing: border-box; }}
  html, body {{
    margin: 0; padding: 0;
    font-family: var(--font-sans, system-ui, -apple-system, sans-serif);
    color: var(--foreground, #eef1f7);
  }}
  .wrap {{ width: 100%; display: flex; flex-direction: column; gap: 10px; }}
  .ctrl {{ display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }}
  .grp {{
    display: inline-flex; padding: 3px; border-radius: var(--radius, 8px);
    background: var(--card, rgba(255,255,255,0.05));
    border: 1px solid var(--border, rgba(255,255,255,0.12)); gap: 3px; flex-wrap: wrap;
  }}
  .b {{
    padding: 4px 9px; border: 0; border-radius: calc(var(--radius, 8px) - 2px);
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
  .grid4 {{ display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }}
  .card {{
    padding: 0; border: 1px solid var(--border, rgba(255,255,255,0.12));
    border-radius: var(--radius, 8px); background: var(--card, rgba(255,255,255,0.04));
    overflow: hidden; cursor: pointer; text-align: left; color: inherit; font: inherit;
  }}
  .card.active {{ border-color: var(--primary, #a78bfa); box-shadow: 0 0 0 1px var(--primary, #a78bfa); }}
  .card .stage-box {{ border: 0; border-radius: 0; }}
  .foot {{ padding: 8px 10px; display: flex; flex-direction: column; gap: 2px; }}
  .foot b {{ font-size: 12px; }}
  .foot span {{ font-size: 11px; color: var(--muted-foreground, #9aa4b8); line-height: 1.35; }}
  .info {{
    padding: 9px 12px; border-radius: var(--radius, 8px);
    background: var(--card, rgba(255,255,255,0.04));
    border: 1px solid var(--border, rgba(255,255,255,0.12));
    display: flex; align-items: baseline; justify-content: space-between; gap: 8px; flex-wrap: wrap;
    font-size: 12px;
  }}
  .info span {{ color: var(--muted-foreground, #9aa4b8); }}
  @media (max-width: 520px) {{ .grid4 {{ grid-template-columns: 1fr; }} }}
  {MOCKUPS_CSS}
</style>
</head>
<body>
{ICON_SPRITE_SVG}
{IMG_BANK_HTML}
<div class="wrap">
  <div class="ctrl">
    <div class="grp" id="idle-grp"></div>
    <div class="grp" id="state-grp">
      <button type="button" class="b on" data-m="idle">Idle</button>
      <button type="button" class="b" data-m="hero">Hero</button>
      <button type="button" class="b" data-m="tavern">Tavern [T]</button>
      <button type="button" class="b" data-m="armoury">Armoury [I]</button>
      <button type="button" class="b" data-m="portal">Portal [P]</button>
    </div>
  </div>
  <div class="ctrl">
    <div class="grp" id="theme-grp"></div>
  </div>
  <div class="stage-box"><div class="stage-inner" id="main"></div></div>
  <div class="info" id="info"></div>
  <div class="grid4" id="grid4"></div>
</div>
<script>
{RENDERER_JS_FILLED}
const IDLE_OPTS = [
  {{ id: 'hidden', name: 'A · Truly Hidden (Collapses)', desc: 'Center bay disappears when idle — compact Builder + Stash + 3×3 dock expands smoothly on Hero / Tavern / Armoury / Portal.' }},
  {{ id: 'crest',  name: 'B · Blank Relief Plate (WC3)', desc: 'Zero text. Console width stays fixed; quiet engraved steel/stone ward seal closes the bay like Warcraft III.' }},
  {{ id: 'intel',  name: 'C · Wave + Squad DPS Desk',    desc: 'Zero dead space: shows upcoming Wave Forecast & live Party DPS bars (replaces floating top-right meter) until you select something.' }},
  {{ id: 'doors',  name: 'D · 3 Building Shutters',      desc: 'Console stays fixed with 3 quiet Tavern [T] / Armoury [I] / Portal [P] doors that open in place when clicked.' }},
];
const A = getImgs();
let curIdle = 'hidden', curMode = 'idle', curHero = 0, curTheme = '10';

function fit() {{
  document.querySelectorAll('.stage-box').forEach((box) => {{
    const el = box.firstElementChild;
    if (el && box.clientWidth > 0) el.style.transform = `scale(${{box.clientWidth / 1920}})`;
  }});
}}
function bindMain() {{
  const root = document.getElementById('main');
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
  document.getElementById('main').innerHTML = renderScene(curTheme, curMode, 'diorama', A, curHero, curIdle);
  bindMain();
  const o = IDLE_OPTS.find((x) => x.id === curIdle);
  document.getElementById('info').innerHTML = `<b>${{o.name}}</b><span>${{o.desc}}</span>`;
  document.querySelectorAll('[data-ik]').forEach((b) => b.classList.toggle('on', b.dataset.ik === curIdle));
  document.querySelectorAll('[data-m]').forEach((b) => b.classList.toggle('on', b.dataset.m === curMode));
  document.querySelectorAll('[data-th]').forEach((b) => b.classList.toggle('on', b.dataset.th === curTheme));
  const g = document.getElementById('grid4');
  g.innerHTML = IDLE_OPTS.map((opt) => `
    <button type="button" class="card ${{opt.id === curIdle ? 'active' : ''}}" data-pick="${{opt.id}}">
      <div class="stage-box"><div class="stage-inner">${{renderScene(curTheme, 'idle', 'diorama', A, 0, opt.id)}}</div></div>
      <div class="foot"><b>${{opt.name}}</b><span>${{opt.desc}}</span></div>
    </button>`).join('');
  g.querySelectorAll('[data-pick]').forEach((btn) => btn.addEventListener('click', () => {{
    curIdle = btn.dataset.pick; curMode = 'idle'; draw(); window.scrollTo({{ top: 0, behavior: 'smooth' }});
  }}));
  fit();
}}
document.getElementById('idle-grp').innerHTML = IDLE_OPTS.map((o) => `<button type="button" class="b" data-ik="${{o.id}}">${{o.name.split(' (')[0]}}</button>`).join('');
document.getElementById('idle-grp').querySelectorAll('[data-ik]').forEach((b) => b.addEventListener('click', () => {{ curIdle = b.dataset.ik; curMode = 'idle'; draw(); }}));
document.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => {{ curMode = b.dataset.m; draw(); }}));
document.getElementById('theme-grp').innerHTML = CONCEPTS.map((c) => `<button type="button" class="b" data-th="${{c.id}}">${{c.id}} ${{c.name.split(' ')[0]}}</button>`).join('');
document.getElementById('theme-grp').querySelectorAll('[data-th]').forEach((b) => b.addEventListener('click', () => {{ curTheme = b.dataset.th; draw(); }}));
draw();
if (typeof ResizeObserver !== 'undefined') new ResizeObserver(fit).observe(document.body);
window.addEventListener('resize', fit);
</script>
</body>
</html>
"""

with open(f"{ROOT}/idle_compare.html", "w", encoding="utf-8") as f:
    f.write(IDLE_COMPARE_HTML)

for c in CONCEPTS:
    standalone = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Riftward HUD {c['id']} · {c['name']} ({c['ref']})</title>
<style>
  html, body {{ margin: 0; background: #07090e; min-height: 100vh; display: grid; place-items: center; font-family: system-ui, sans-serif; color: #eef2f8; overflow: hidden; }}
  .bar {{ position: fixed; top: 10px; left: 50%; transform: translateX(-50%); z-index: 99; display: flex; gap: 8px; padding: 6px 12px; border-radius: 99px; background: rgba(10,12,18,0.88); border: 1px solid rgba(255,255,255,0.18); font-size: 12px; align-items: center; }}
  .bar button {{ background: rgba(255,255,255,0.1); border: 0; color: #fff; padding: 4px 10px; border-radius: 99px; cursor: pointer; font-weight: 600; }}
  .bar button.on {{ background: #7c3aed; }}
  #fit {{ transform-origin: center center; }}
  {MOCKUPS_CSS}
</style>
</head>
<body>
{ICON_SPRITE_SVG}
{IMG_BANK_HTML}
<div class="bar">
  <strong>{c['id']} · {c['name']}</strong>
  <button data-m="idle" class="on">Idle</button>
  <button data-m="hero">Hero</button>
  <button data-m="tavern">Tavern [T]</button>
  <button data-m="armoury">Armoury [I]</button>
  <button data-m="portal">Portal [P]</button>
  <button id="bg-sw">Map</button>
</div>
<div id="fit"></div>
<script>
{RENDERER_JS_FILLED}
const A = getImgs();
const root = document.getElementById('fit');
let m = 'idle', h = 0, bg = 'diorama';
function fit() {{ root.style.transform = `scale(${{Math.min(window.innerWidth / 1920, window.innerHeight / 1080)}})`; }}
function show() {{
  root.innerHTML = renderScene('{c["id"]}', m, bg, A, h);
  root.querySelectorAll('[data-hero]').forEach((el) => el.addEventListener('click', () => {{ const i = Number(el.dataset.hero); m = (m === 'hero' && h === i) ? 'idle' : 'hero'; h = i; show(); }}));
  root.querySelectorAll('[data-act]').forEach((el) => el.addEventListener('click', () => {{ const a = el.dataset.act; if (a) {{ m = (m === a && a !== 'hero') ? 'idle' : a; show(); }} }}));
  document.querySelectorAll('[data-m]').forEach((b) => b.classList.toggle('on', b.dataset.m === m));
  fit();
}}
document.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => {{ m = b.dataset.m; show(); }}));
document.getElementById('bg-sw').onclick = () => {{ bg = bg === 'diorama' ? 'combat' : 'diorama'; show(); }};
window.addEventListener('resize', fit);
show();
</script>
</body>
</html>
"""
    with open(f"{ROOT}/{c['id']}-{c['slug']}.html", "w", encoding="utf-8") as f:
        f.write(standalone)

print("Built hud13 gallery.html (", len(GALLERY_HTML), "bytes ) + 10 standalone 1920x1080 mockups")
