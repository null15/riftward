#!/usr/bin/env python3
"""
Builds 10 completely fresh in-game HUD mockups (docs/mockups/hud10/),
ALL featuring a Warcraft III-style TOP-LEFT vertical Hero Stack (F1-F4 portraits + HP/Mana bars + talent pip),
each grounded in a different classic/modern strategy or RPG reference we did NOT use in hud9:

  01 · Warcraft III Reforged   (WC3 Hero Stack + 4x3 Command Grid + Compact Wave Plaque)
  02 · Northgard Steel         (0px Flush Top Resource Strip + Right Collapsible Action Column)
  03 · Civilization VI Royal   (Flush Indigo/Brass Top + Iconic Bottom-Right Circular Wave Wheel)
  04 · Into the Breach Grid    (Segmented Ward Power Grid + Top-Left Start & Squad Stack)
  05 · Slay the Spire 2 Deck   (Carved Rock Top Ribbon + Fanned Collectible Tavern Hand)
  06 · Torchlight II Ember     (Burnished Copper Portraits + Warm ARPG Gem Hotbar)
  07 · StarCraft II Tactical   (Bare Top-Right Resources + Split Flush Bottom Command Deck)
  08 · Endless Space 2 Ivory   (White-Line Wave Timeline + Frosted Glass & Orbital Dial)
  09 · Frostpunk Brass Dial    (Top-Center Circular Brass/Ice Wave & Ward Gauge + Coal Strip)
  10 · Bad North / Thronefall  (Heraldic Shield Hero Stack + 94% Open Tactile Minimalism)
"""
import json
import os

ROOT = "/root/.t3/projects/openjam/docs/mockups/hud10"
ASSETS_OLD = "/root/.t3/projects/openjam/docs/mockups/hud8/assets"
ASSETS_NEW = f"{ROOT}/assets"
os.makedirs(ROOT, exist_ok=True)

with open(f"{ASSETS_OLD}/game_icons.json", "r", encoding="utf-8") as f:
    GAME_ICONS = json.load(f)

EXTRA_ICONS = {
    "play": ["M160 112l240 144-240 144z"],
    "pause": ["M144 112h80v288h-80zM288 112h80v288h-80z"],
    "star": ["M256 36l62 146 158 14-120 104 36 156-136-82-136 82 36-156L36 196l158-14z"],
    "menu": ["M80 144h352v40H80zM80 236h352v40H80zM80 328h352v40H80z"],
    "plus": ["M224 96h64v128h128v64H288v128h-64V288H96v-64h128z"],
    "fast": ["M64 128l176 128L64 384zM256 128l176 128-176 128z"],
    "portal": ["M256 48C141 48 48 141 48 256s93 208 208 208 208-93 208-208S371 48 256 48zm0 64c79 0 144 65 144 144s-65 144-144 144-144-65-144-144 65-144 144-144zm0 48c-53 0-96 43-96 96s43 96 96 96 96-43 96-96-43-96-96-96z"],
}
ALL_ICONS = {**GAME_ICONS, **EXTRA_ICONS}

ICON_SPRITE_SVG = '<svg xmlns="http://www.w3.org/2000/svg" style="display:none" aria-hidden="true">' + "".join(
    f'<symbol id="gi-{k}" viewBox="0 0 512 512">' + "".join(f'<path fill="currentColor" d="{d}"/>' for d in paths) + "</symbol>"
    for k, paths in ALL_ICONS.items()
) + "</svg>"

CONCEPTS = [
    {
        "id": "01", "slug": "warcraft3-reforged", "name": "Warcraft III Classic", "ref": "Warcraft III",
        "swatch": ["#2b2117", "#cfa452", "#22c55e"],
        "layout": "WC3 top-left F1–F4 hero stack · Flush top-right resources · Bottom-right 4×2 command grid & 3×2 stash",
        "craft": "Carved dark stone & burnished bronze bevels, iconic green HP / blue Mana bars directly below hero portraits",
        "openness": "88% open",
    },
    {
        "id": "02", "slug": "northgard-steel", "name": "Northgard Steel", "ref": "Northgard",
        "swatch": ["#1c2530", "#8da6bf", "#eab308"],
        "layout": "0px flush 36px full-width top steel bar · Top-left vertical hero rows · Compact right action column",
        "craft": "Nordic hammered blue-slate steel, crisp frost bevels, 100% open bottom-center & middle battlefield",
        "openness": "89% open",
    },
    {
        "id": "03", "slug": "civ6-cartography", "name": "Royal Cartography", "ref": "Civilization VI",
        "swatch": ["#10203a", "#d6ae5e", "#38bdf8"],
        "layout": "Flush indigo/gold top strip · Top-left brass hero medallions · Iconic round bottom-right Wave Wheel",
        "craft": "Deep royal cobalt enamel, burnished antique brass compass bezel, curved gold-rimmed icon fan",
        "openness": "91% open",
    },
    {
        "id": "04", "slug": "into-the-breach", "name": "Tactical Grid", "ref": "Into the Breach",
        "swatch": ["#111926", "#f97316", "#38bdf8"],
        "layout": "Top-left Start Wave button over vertical pip-bar hero stack · Top segmented Ward Grid · Compact bottom-left unit box",
        "craft": "Ultra-legible chamfered tactical navy slate, glowing segmented Ward integrity blocks, razor visual hierarchy",
        "openness": "90% open",
    },
    {
        "id": "05", "slug": "slay-the-spire-2", "name": "Painted Deck", "ref": "Slay the Spire 2",
        "swatch": ["#1d252b", "#f59e0b", "#22d3ee"],
        "layout": "Hand-sculpted jagged stone top ribbon · Top-left framed hero stack · Lightly fanned Tavern cards peeking at bottom",
        "craft": "Carved slate edge silhouette, hex energy/command gem, tactile collectible cards angled like a hand",
        "openness": "86% open",
    },
    {
        "id": "06", "slug": "torchlight-ember", "name": "Ember Hotbar", "ref": "Torchlight II",
        "swatch": ["#241812", "#e88a34", "#dc2626"],
        "layout": "Warm copper top-left hero stack + Builder/Portal · Top-center ornate Elite Wave bar · Compact gem-flanked bottom hotbar",
        "craft": "Stylized hand-painted warm bronze & copper rivets, saturated jewel-tone HP/Mana bars, clean numbered slots",
        "openness": "88% open",
    },
    {
        "id": "07", "slug": "starcraft2-command", "name": "Tactical Split Deck", "ref": "StarCraft II",
        "swatch": ["#111820", "#38e8ff", "#4ade80"],
        "layout": "Top-left chamfered F1–F4 hero list · Bare frameless top-right resources · Flush split bottom-left wave + bottom-right 3×3 grid",
        "craft": "Machined gunmetal-steel chamfers, surgical cyan/emerald telemetry lines, zero top-right box clutter",
        "openness": "88% open",
    },
    {
        "id": "08", "slug": "endless-space-ivory", "name": "Architectural Ivory", "ref": "Endless Space 2",
        "swatch": ["#11151d", "#f4f6fa", "#38bdf8"],
        "layout": "Frosted glass top-left hero stack · Whisper-thin top-center white wave timeline · Bottom-right orbital Wave Dial",
        "craft": "Ultra-modern geometric luxury: hairline pure-white rules, frosted translucent slate, luminous cyan ticks",
        "openness": "92% open",
    },
    {
        "id": "09", "slug": "frostpunk-gauge", "name": "Brass & Ice Gauge", "ref": "Frostpunk",
        "swatch": ["#111417", "#c9a059", "#7dd3fc"],
        "layout": "Stark top-left vertical hero plates · Iconic top-center circular Brass/Ice Wave & Ward Gauge · Slim coal-iron bottom strip",
        "craft": "Matte coal-iron, oxidized Victorian brass rings, stark bone-white typography, glacier-blue & ember accents",
        "openness": "90% open",
    },
    {
        "id": "10", "slug": "bad-north-minimal", "name": "Heraldic Minimal", "ref": "Bad North · Thronefall",
        "swatch": ["#f3ebd8", "#b91c1c", "#1e293b"],
        "layout": "Top-left heraldic shield hero stack · Bare top-right tactile coin/heart counters · 4 crisp floating bottom action pills",
        "craft": "Warm parchment-ivory shields & flags, bold crisp icons, zero chrome walls — 94% untouched sunlit battlefield",
        "openness": "94% open",
    },
]

IMG_BANK_ITEMS = [
    ("bgDiorama", f"{ASSETS_NEW}/bg-diorama.webp"),
    ("bgCombat", f"{ASSETS_OLD}/bg-combat.webp"),
    ("kaede", f"{ASSETS_OLD}/kaede-head.webp"),
    ("juno", f"{ASSETS_OLD}/juno-head.webp"),
    ("orrin", f"{ASSETS_OLD}/orrin-head.webp"),
    ("lysa", f"{ASSETS_OLD}/lysa-head.webp"),
    ("figKaede", f"{ASSETS_OLD}/fig-kaede.webp"),
    ("figHilde", f"{ASSETS_OLD}/fig-hilde.webp"),
    ("figIlyra", f"{ASSETS_OLD}/fig-ilyra.webp"),
    ("figAurel", f"{ASSETS_OLD}/fig-aurel.webp"),
    ("iRift", f"{ASSETS_OLD}/item-riftblade.webp"),
    ("iEmber", f"{ASSETS_OLD}/item-ember-heart.webp"),
    ("iCrown", f"{ASSETS_OLD}/item-crown-of-the-crossroads.webp"),
    ("iBoots", f"{ASSETS_OLD}/item-windrunner-boots.webp"),
    ("iCodex", f"{ASSETS_OLD}/item-star-codex.webp"),
    ("iFrost", f"{ASSETS_OLD}/item-frostbrand.webp"),
    ("eKnight", f"{ASSETS_OLD}/enemy-rift-knight.webp"),
    ("eSlime", f"{ASSETS_OLD}/enemy-rift-slime.webp"),
    ("eWisp", f"{ASSETS_OLD}/enemy-wisp.webp"),
    ("tStone", f"{ASSETS_OLD}/tex-stone.webp"),
    ("tIron", f"{ASSETS_OLD}/tex-iron.webp"),
    ("tBrass", f"{ASSETS_OLD}/tex-brass.webp"),
    ("tWalnut", f"{ASSETS_OLD}/tex-walnut.webp"),
]

IMG_BANK_HTML = '<div id="img-bank" style="display:none" aria-hidden="true">' + "".join(
    f'<img id="img-{k}" src="{p}" alt="">' for k, p in IMG_BANK_ITEMS
) + "</div>"

MOCKUPS_CSS = r"""
.scene {
  position: relative; width: 1920px; height: 1080px; overflow: hidden; user-select: none;
  background: #0b0e12; color: #f2f0ea; font-family: 'Barlow', 'DejaVu Sans', system-ui, sans-serif;
  -webkit-font-smoothing: antialiased;
}
.scene * { box-sizing: border-box; }
.scene .bg-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.scene .vig { position: absolute; inset: 0; pointer-events: none; }
.num { font-variant-numeric: tabular-nums; }
.gi { display: inline-block; width: 1em; height: 1em; vertical-align: -0.14em; flex: none; }
.ts { text-shadow: 0 2px 6px rgba(0,0,0,0.92), 0 1px 2px rgba(0,0,0,0.96); }
.r-rare { border-color: #38bdf8 !important; }
.r-epic { border-color: #c084fc !important; }
.r-leg  { border-color: #f59e0b !important; }
.r-unc  { border-color: #4ade80 !important; }
.talent-dot {
  position: absolute; width: 22px; height: 22px; border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #fff7b8, #eab308 62%, #8a5108);
  color: #1c1002; display: grid; place-items: center; z-index: 6;
  box-shadow: 0 0 12px rgba(250,204,21,0.95), 0 0 0 2px #140f08;
}
.kcap {
  display: inline-grid; place-items: center; min-width: 22px; height: 22px; padding: 0 5px;
  border-radius: 3px; font-size: 11px; font-weight: 800;
  background: rgba(10,12,16,0.9); border: 1px solid rgba(255,255,255,0.28); color: #e2e8f0;
}

/* ===== 01 · WARCRAFT III CLASSIC ===== */
.c01 { font-family: 'P052', 'Palatino Linotype', Georgia, serif; }
.c01 .vig { background: radial-gradient(ellipse at 50% 50%, transparent 62%, rgba(12, 9, 6, 0.45) 100%); }
.c01 .wc-hero {
  position: relative; width: 82px; background: #14100c;
  border: 2.5px solid #b58c42; box-shadow: inset 0 0 0 2px #090705, 0 6px 16px rgba(0,0,0,0.85);
}
.c01 .wc-hero.sel { border-color: #4ade80; box-shadow: 0 0 18px rgba(74,222,128,0.55), 0 6px 16px rgba(0,0,0,0.85); }
.c01 .wc-bar { height: 9px; background: #0c0907; border-top: 1px solid #3a2d1c; }
.c01 .wc-stone {
  background-color: #1a1612; border: 2px solid #9e7d43;
  box-shadow: inset 0 1px 0 rgba(255,232,175,0.32), inset 0 0 20px rgba(0,0,0,0.78), 0 10px 28px rgba(0,0,0,0.85);
}
.c01 .cmd-btn {
  position: relative; width: 62px; height: 62px; background: linear-gradient(180deg, #27211a, #120f0b);
  border: 2px solid #8c6e3a; box-shadow: inset 0 1px 0 rgba(255,230,175,0.22), inset 0 -2px 6px rgba(0,0,0,0.8);
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px;
}

/* ===== 02 · NORTHGARD STEEL ===== */
.c02 { font-family: 'Barlow', 'DejaVu Sans', sans-serif; }
.c02 .vig { background: linear-gradient(180deg, rgba(10,16,24,0.32) 0%, transparent 10%); }
.c02 .ng-top {
  position: absolute; top: 0; left: 0; right: 0; height: 42px; padding: 0 22px;
  background: linear-gradient(180deg, #24303e, #161e28);
  border-bottom: 2px solid #596d82; box-shadow: 0 4px 18px rgba(0,0,0,0.75);
  display: flex; align-items: center; justify-content: space-between;
}
.c02 .ng-panel {
  background: linear-gradient(180deg, rgba(28, 38, 50, 0.93), rgba(18, 25, 34, 0.96));
  border: 1.5px solid #637991; box-shadow: inset 0 1px 0 rgba(210,230,250,0.18), 0 8px 24px rgba(0,0,0,0.75);
}

/* ===== 03 · CIVILIZATION VI ROYAL CARTOGRAPHY ===== */
.c03 { font-family: 'C059', 'P052', Georgia, serif; }
.c03 .vig { background: radial-gradient(ellipse at 50% 50%, transparent 60%, rgba(7, 15, 28, 0.45) 100%); }
.c03 .civ-top {
  position: absolute; top: 0; left: 0; right: 0; height: 44px; padding: 0 24px;
  background: linear-gradient(180deg, #122440, #0a1529);
  border-bottom: 2px solid #c9a152; box-shadow: 0 5px 18px rgba(0,0,0,0.78);
  display: flex; align-items: center; justify-content: space-between;
}
.c03 .civ-wheel {
  position: absolute; bottom: 20px; right: 24px; width: 152px; height: 152px; border-radius: 50%;
  background: radial-gradient(circle at 38% 32%, #2563eb, #143678 58%, #0c1f47 92%);
  border: 6px solid #c9a152;
  box-shadow: inset 0 0 0 4px #0a162b, inset 0 0 24px rgba(56,189,248,0.55), 0 12px 32px rgba(0,0,0,0.88);
  display: flex; flex-direction: column; align-items: center; justify-content: center; z-index: 4;
}

/* ===== 04 · INTO THE BREACH TACTICAL GRID ===== */
.c04 { font-family: 'Nimbus Sans Narrow', 'Barlow', sans-serif; }
.c04 .vig { background: radial-gradient(ellipse at 50% 50%, transparent 62%, rgba(8, 12, 20, 0.48) 100%); }
.c04 .itb-box {
  background: rgba(15, 22, 34, 0.92); border: 2px solid #5a7091;
  box-shadow: inset 0 0 0 2px #090e17, 0 8px 22px rgba(0,0,0,0.78);
}

/* ===== 05 · SLAY THE SPIRE 2 PAINTED DECK ===== */
.c05 { font-family: 'URW Bookman', 'P052', Georgia, serif; }
.c05 .vig { background: radial-gradient(ellipse at 50% 48%, transparent 56%, rgba(12, 16, 18, 0.5) 100%); }
.c05 .sts-top {
  position: absolute; top: 0; left: 0; right: 0; height: 64px; padding: 0 26px 8px;
  background: linear-gradient(180deg, #27323b, #171e24);
  clip-path: polygon(0 0, 100% 0, 100% 82%, 94% 94%, 83% 80%, 71% 92%, 58% 82%, 44% 94%, 31% 81%, 17% 93%, 6% 82%, 0 92%);
  display: flex; align-items: center; justify-content: space-between;
  filter: drop-shadow(0 6px 14px rgba(0,0,0,0.85));
}
.c05 .fan-card {
  position: relative; width: 174px; height: 222px; border-radius: 12px; overflow: hidden;
  background: linear-gradient(180deg, #2b231e, #15100d);
  border: 3px solid #38bdf8;
  box-shadow: 0 14px 30px rgba(0,0,0,0.86), 0 0 16px rgba(56,189,248,0.35);
}

/* ===== 06 · TORCHLIGHT II EMBER ===== */
.c06 { font-family: 'C059', 'P052', Georgia, serif; }
.c06 .vig { background: radial-gradient(ellipse at 50% 48%, transparent 55%, rgba(20, 11, 7, 0.52) 100%); }
.c06 .tl-bronze {
  background: linear-gradient(180deg, #322116, #1a110b);
  border: 2.5px solid #c78638;
  box-shadow: inset 0 1px 0 rgba(255,220,160,0.4), inset 0 0 14px rgba(0,0,0,0.75), 0 8px 24px rgba(0,0,0,0.84);
}

/* ===== 07 · STARCRAFT II SPLIT DECK ===== */
.c07 { font-family: 'Barlow', 'DejaVu Sans', sans-serif; }
.c07 .vig { background: radial-gradient(ellipse at 50% 50%, transparent 62%, rgba(8, 12, 18, 0.45) 100%); }
.c07 .sc-panel {
  background: linear-gradient(180deg, rgba(24, 33, 44, 0.94), rgba(13, 18, 25, 0.98));
  border-top: 2px solid #59728f; border-left: 2px solid #3f5369; border-right: 2px solid #3f5369;
  box-shadow: inset 0 1px 0 rgba(125,211,252,0.28), 0 -10px 28px rgba(0,0,0,0.82);
}

/* ===== 08 · ENDLESS SPACE 2 ARCHITECTURAL IVORY ===== */
.c08 { font-family: 'URW Gothic', 'Barlow', sans-serif; }
.c08 .vig { background: radial-gradient(ellipse at 50% 50%, transparent 64%, rgba(8, 11, 18, 0.42) 100%); }
.c08 .es-glass {
  background: rgba(14, 18, 27, 0.78);
  border: 1px solid rgba(255, 255, 255, 0.28);
  backdrop-filter: blur(10px);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.55);
}

/* ===== 09 · FROSTPUNK BRASS & ICE GAUGE ===== */
.c09 { font-family: 'Barlow', 'DejaVu Sans', sans-serif; }
.c09 .vig { background: radial-gradient(ellipse at 50% 48%, transparent 56%, rgba(9, 12, 16, 0.56) 100%); }
.c09 .fp-coal {
  background: linear-gradient(180deg, rgba(20, 24, 29, 0.93), rgba(11, 14, 18, 0.96));
  border: 1.5px solid #b58f4e;
  box-shadow: inset 0 0 0 2px #0b0e12, 0 10px 28px rgba(0,0,0,0.84);
}

/* ===== 10 · BAD NORTH / THRONEFALL HERALDIC MINIMAL ===== */
.c10 { font-family: 'Barlow', 'DejaVu Sans', sans-serif; }
.c10 .vig { background: radial-gradient(ellipse at 50% 50%, transparent 70%, rgba(12, 16, 12, 0.34) 100%); }
.c10 .bn-ivory {
  background: linear-gradient(180deg, #faf5e8, #ebe0c7);
  color: #1e242b; border: 2px solid #2a313b;
  box-shadow: 0 5px 0 rgba(20, 24, 30, 0.55), 0 10px 22px rgba(0, 0, 0, 0.45);
}
.c10 .shield-av {
  position: relative; width: 64px; height: 74px; padding: 3px;
  background: #222831;
  clip-path: polygon(0 0, 100% 0, 100% 66%, 50% 100%, 0 66%);
}
.c10 .shield-av img {
  width: 100%; height: 100%; object-fit: cover;
  clip-path: polygon(0 0, 100% 0, 100% 66%, 50% 100%, 0 66%);
}
"""

RENDERER_JS = r"""
const CONCEPTS = __CONCEPTS_JSON__;

function getImgs() {
  const keys = ['bgDiorama','bgCombat','kaede','juno','orrin','lysa','figKaede','figHilde','figIlyra','figAurel',
    'iRift','iEmber','iCrown','iBoots','iCodex','iFrost','eKnight','eSlime','eWisp','tStone','tIron','tBrass','tWalnut'];
  const m = {};
  for (const k of keys) { const el = document.getElementById('img-' + k); m[k] = el ? el.src : ''; }
  return m;
}

const gi = (name, size = 18, color = '') =>
  `<svg class="gi" style="width:${size}px;height:${size}px;${color ? 'color:' + color : ''}"><use href="#gi-${name}"/></svg>`;

const SQUAD = [
  { id: 'kaede', name: 'Kaede', key: 'F1', lv: 6, hp: 92, mp: 77, star: true,  dps: '4.8k', col: '#4ade80' },
  { id: 'juno',  name: 'Juno',  key: 'F2', lv: 4, hp: 100, mp: 64, star: false, dps: '3.1k', col: '#38bdf8' },
  { id: 'orrin', name: 'Orrin', key: 'F3', lv: 3, hp: 88, mp: 94, star: false, dps: '1.9k', col: '#c084fc' },
  { id: 'lysa',  name: 'Lysa',  key: 'F4', lv: 3, hp: 100, mp: 48, star: false, dps: '1.4k', col: '#fbbf24' },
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

function kaedeCompactInspector(A, opts) {
  const { accent, border, bg, ink = '#f2f0ea', sub = '#a8b0be', well = 'rgba(0,0,0,0.42)' } = opts;
  return `
    <div style="display:flex;align-items:center;gap:18px;width:100%;height:100%;background:${bg}">
      <div style="position:relative;flex:none;width:110px;height:132px;border:2px solid ${accent};background:radial-gradient(circle at 50% 35%,rgba(255,255,255,0.12),rgba(0,0,0,0.85));overflow:hidden">
        <img src="${A.figKaede}" style="position:absolute;left:50%;top:0;transform:translateX(-50%);height:146px;width:auto">
        <div style="position:absolute;bottom:0;left:0;right:0;padding:3px 6px;background:rgba(0,0,0,0.82);display:flex;justify-content:space-between;font-family:Barlow,sans-serif;font-size:12px;font-weight:800;color:${accent}"><span>LV 6</span><span>AGI</span></div>
      </div>
      <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:8px;font-family:Barlow,sans-serif">
        <div style="display:flex;align-items:center;justify-content:space-between">
          <div><b style="font-size:21px;color:${ink}">KAEDE</b> <span style="font-size:13px;color:${sub};margin-left:8px">Blade Dancer · Piercing</span></div>
          <div style="display:flex;gap:7px;font-size:12px;font-weight:800">
            <span style="padding:5px 11px;background:${accent};color:#100c08;border-radius:3px">${gi('star',12)} Talent Ready</span>
            <span style="padding:5px 11px;background:${well};border:1px solid ${border};color:${ink};border-radius:3px">Train 85g</span>
            <span style="padding:5px 11px;background:${well};border:1px solid ${border};color:${ink};border-radius:3px">[M] Move</span>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px">
          ${[['DMG','118',ink],['SPD','1.75/s',ink],['CRIT','31%','#fbbf24'],['AGI','44','#4ade80'],['MANA','77/100','#60a5fa']].map(([k,v,c])=>`
            <div style="padding:5px 8px;background:${well};border-left:2px solid ${accent}"><div style="font-size:10px;color:${sub}">${k}</div><b class="num" style="font-size:15px;color:${c}">${v}</b></div>`).join('')}
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between">
          <div style="display:flex;gap:6px;font-size:12px;font-weight:700">
            <span style="padding:4px 9px;background:${well};border:1px solid ${border};color:${ink}">Lv1 Gale Step</span>
            <span style="padding:4px 9px;background:rgba(245,158,11,0.22);border:1px solid #f59e0b;color:#fde68a">${gi('star',11)} Lv4 Ready</span>
            <span style="padding:4px 9px;background:${well};color:${sub}">Lv7</span>
            <span style="padding:4px 9px;background:${well};color:${sub}">Lv10</span>
          </div>
          <div style="display:flex;gap:5px">
            ${['iRift','iEmber','iBoots'].map((k,i)=>`<img src="${A[k]}" style="width:34px;height:34px;border:1.5px solid ${i===0?'#38bdf8':i===1?'#c084fc':'#4ade80'};border-radius:3px">`).join('')}
            ${[0,1,2].map(()=>`<span style="width:34px;height:34px;background:${well};border:1px solid rgba(255,255,255,0.16);border-radius:3px"></span>`).join('')}
          </div>
        </div>
      </div>
    </div>`;
}

function renderScene(id, mode, bgKey, A) {
  const hero = mode === 'hero';
  const bg = bgKey === 'combat' ? A.bgCombat : A.bgDiorama;

  // ===== 01 · WARCRAFT III CLASSIC =====
  if (id === '01') return `
    <div class="scene c01">
      <img class="bg-img" src="${bg}">
      <div class="vig"></div>

      <!-- Classic WC3 Top-Left Vertical Hero Stack (F1-F4) -->
      <div style="position:absolute;top:18px;left:18px;display:flex;flex-direction:column;gap:12px">
        ${SQUAD.map((u,idx)=>`
          <div style="display:flex;align-items:flex-start;gap:8px">
            <div class="wc-hero ${idx===0?'sel':''}">
              ${u.star ? `<span class="talent-dot" style="top:-8px;right:-8px">${gi('plus',13)}</span>` : ''}
              <div style="position:relative;height:76px;overflow:hidden">
                <img src="${A[u.id]}" style="width:100%;height:100%;object-fit:cover">
                <span style="position:absolute;top:2px;left:3px;font-family:Barlow,sans-serif;font-size:11px;font-weight:900;background:rgba(0,0,0,0.78);padding:1px 4px;color:#e5c578">${u.key}</span>
                <span class="num" style="position:absolute;bottom:2px;right:3px;font-family:Barlow,sans-serif;font-size:12px;font-weight:900;background:rgba(0,0,0,0.82);padding:0 5px;color:#fff;border:1px solid #9e7d43">${u.lv}</span>
              </div>
              <div class="wc-bar"><i style="display:block;width:${u.hp}%;height:100%;background:linear-gradient(180deg,#4ade80,#15803d)"></i></div>
              <div class="wc-bar"><i style="display:block;width:${u.mp}%;height:100%;background:linear-gradient(180deg,#60a5fa,#1d4ed8)"></i></div>
            </div>
          </div>`).join('')}
        <!-- Builder micro icon under hero stack -->
        <div class="wc-stone" style="width:82px;padding:7px 4px;text-align:center;font-family:Barlow,sans-serif">
          <div style="color:#e5c578">${gi('hammer',22)}</div>
          <div style="font-size:11px;font-weight:800;margin-top:2px">Builder [F]</div>
        </div>
      </div>

      <!-- Classic WC3 Flush Top-Right Resource Strip -->
      <div class="wc-stone num" style="position:absolute;top:0;right:0;border-top:none;border-right:none;padding:10px 26px;display:flex;align-items:center;gap:24px;font-family:Barlow,sans-serif;font-size:19px;font-weight:800;background-image:linear-gradient(180deg,rgba(32,26,20,0.92),rgba(18,14,10,0.96)),url('${A.tStone}')">
        <span style="color:#fcd34d;display:flex;align-items:center;gap:7px">${gi('coins',19)} 145</span>
        <span style="color:#fb7185;display:flex;align-items:center;gap:7px">${gi('heart',19)} 18/20</span>
        <span style="color:#c4b5fd;display:flex;align-items:center;gap:7px">${gi('crystal',19)} 24</span>
        <span style="color:#86efac;display:flex;align-items:center;gap:7px">${gi('banner',18)} 4/5</span>
        <span style="padding:3px 10px;background:#2b2117;border:1px solid #9e7d43;color:#f3d896;font-size:14px">F10 Menu</span>
      </div>

      <!-- Compact Top-Center Sculpted Wave Banner -->
      <div class="wc-stone" style="position:absolute;top:0;left:50%;transform:translateX(-50%);border-top:none;padding:9px 28px;display:flex;align-items:center;gap:18px;background-image:linear-gradient(180deg,rgba(32,26,20,0.92),rgba(18,14,10,0.96)),url('${A.tStone}')">
        <div>
          <div style="font-size:11px;letter-spacing:0.18em;color:#cfa452;text-transform:uppercase">The Crossroads · Adv I</div>
          <div class="num" style="font-size:21px;font-weight:900;color:#fff4dc">Wave 5 <span style="font-size:14px;color:#a89678">/ 25</span></div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;padding:6px 14px;background:linear-gradient(180deg,#166534,#0d3b1e);border:1.5px solid #c9a152;font-family:Barlow,sans-serif;font-size:14px;font-weight:800;color:#f0fdf4">
          ${gi('fast',15)} 2× LIVE
        </div>
        <img src="${A.eKnight}" style="width:32px;height:32px;border:1.5px solid #b58c42">
      </div>

      ${hero ? `
        <!-- Bottom-Center WC3 Selected Hero Panel -->
        <div class="wc-stone" style="position:absolute;bottom:0;left:50%;transform:translateX(-50%);border-bottom:none;width:820px;height:166px;padding:16px 22px;background-image:linear-gradient(180deg,rgba(28,23,18,0.94),rgba(14,11,8,0.98)),url('${A.tStone}')">
          ${kaedeCompactInspector(A, { bg:'transparent', border:'#8c6e3a', accent:'#cfa452' })}
        </div>
      ` : ''}

      <!-- Classic WC3 Bottom-Right Stash + 4x2 Command Grid (NO giant shop wall!) -->
      <div class="wc-stone" style="position:absolute;bottom:0;right:0;border-bottom:none;border-right:none;padding:14px 18px;display:flex;align-items:flex-end;gap:18px;background-image:linear-gradient(180deg,rgba(30,24,18,0.94),rgba(16,13,10,0.98)),url('${A.tStone}')">
        <div>
          <div style="font-family:Barlow,sans-serif;font-size:11px;font-weight:800;letter-spacing:0.12em;color:#cfa452;margin-bottom:6px;display:flex;justify-content:space-between"><span>STASH</span><span>6 SLOTS</span></div>
          <div style="display:grid;grid-template-columns:repeat(2,56px);gap:6px">
            ${STASH.map(s=>`<div class="${s?s.cls:''}" style="width:56px;height:56px;background:#0d0a08;border:2px solid #755b2f;overflow:hidden">${s?`<img src="${A[s.img]}" style="width:100%;height:100%;object-fit:cover">`:''}</div>`).join('')}
          </div>
        </div>
        <div>
          <div style="font-family:Barlow,sans-serif;font-size:11px;font-weight:800;letter-spacing:0.12em;color:#cfa452;margin-bottom:6px">COMMANDS</div>
          <div style="display:grid;grid-template-columns:repeat(4,62px);gap:6px;font-family:Barlow,sans-serif">
            ${[
              ['crown','Tavern','T','#fcd34d'], ['anvil','Armoury','I','#60a5fa'], ['portal','Portal','P','#c084fc'], ['hammer','Builder','F','#86efac'],
              ['reroll','Reroll','R','#fbbf24'], ['swords','Merge','M','#38bdf8'], ['pause','Pause','Spc','#f8fafc'], ['fast','Speed','1-3','#4ade80']
            ].map(([ic,lb,k,col])=>`
              <div class="cmd-btn">
                <span style="position:absolute;top:2px;right:4px;font-size:10px;font-weight:900;color:#cfa452">${k}</span>
                <span style="color:${col}">${gi(ic,24)}</span>
                <span style="font-size:10px;font-weight:700;color:#dfd4be">${lb}</span>
              </div>`).join('')}
          </div>
        </div>
      </div>
    </div>`;

  // ===== 02 · NORTHGARD STEEL (0px Flush Top Bar + Top-Left Heroes + Right Column) =====
  if (id === '02') return `
    <div class="scene c02">
      <img class="bg-img" src="${bg}">
      <div class="vig"></div>

      <!-- 0px Flush Full-Width Nordic Steel Top Bar -->
      <div class="ng-top num">
        <div style="display:flex;align-items:center;gap:18px;font-size:15px;font-weight:800">
          <span style="color:#dbeafe;letter-spacing:0.06em">THE CROSSROADS · ADV I</span>
          <span style="width:1px;height:18px;background:#475569"></span>
          <span style="color:#fde047">${gi('coins',17)} 145</span>
          <span style="color:#fb7185">${gi('heart',17)} 18 / 20</span>
          <span style="color:#c4b5fd">${gi('crystal',17)} 24</span>
          <span style="color:#86efac">${gi('banner',16)} 4 / 5</span>
          <span style="color:#93c5fd">${gi('scroll',16)} 2 / 5 Pacts</span>
        </div>
        <div style="display:flex;align-items:center;gap:14px;font-size:15px;font-weight:800">
          <img src="${A.eKnight}" style="width:24px;height:24px;border-radius:3px;border:1px solid #f59e0b">
          <span>Wave <b style="color:#facc15">5</b> / 25 · Rift Knight</span>
          <span style="padding:3px 10px;background:#0f172a;border:1px solid #60a5fa;border-radius:3px;color:#93c5fd;font-size:13px">1× &nbsp;<b>2×</b>&nbsp; 3×</span>
          <span style="color:#94a3b8">${gi('gear',18)}</span>
        </div>
      </div>

      <!-- Top-Left WC3-style Nordic Hero Stack (directly under top bar) -->
      <div style="position:absolute;top:58px;left:18px;display:flex;flex-direction:column;gap:8px">
        ${SQUAD.map((u,idx)=>`
          <div class="ng-panel" style="position:relative;width:214px;padding:7px 10px;border-radius:4px;display:flex;align-items:center;gap:10px;${idx===0?'border-color:#facc15;box-shadow:0 0 14px rgba(250,204,21,0.3)':''}">
            ${u.star ? `<span class="talent-dot" style="top:-7px;right:-7px;width:20px;height:20px">${gi('star',11)}</span>` : ''}
            <div style="position:relative;width:48px;height:48px;border:1.5px solid #7d96b0;border-radius:3px;overflow:hidden;flex:none">
              <img src="${A[u.id]}" style="width:100%;height:100%;object-fit:cover">
              <span style="position:absolute;top:1px;left:2px;font-size:10px;font-weight:900;background:rgba(12,18,26,0.85);padding:0 3px;color:#93c5fd">${u.key}</span>
            </div>
            <div style="flex:1;min-width:0">
              <div style="display:flex;justify-content:space-between;font-size:14px;font-weight:800"><span>${u.name}</span><span style="color:#facc15">Lv${u.lv}</span></div>
              <div style="height:6px;background:#0d131a;margin-top:5px;border-radius:1px"><i style="display:block;width:${u.hp}%;height:100%;background:#22c55e"></i></div>
              <div style="height:5px;background:#0d131a;margin-top:3px;border-radius:1px"><i style="display:block;width:${u.mp}%;height:100%;background:#38bdf8"></i></div>
            </div>
          </div>`).join('')}
      </div>

      ${hero ? `
        <div class="ng-panel" style="position:absolute;bottom:20px;left:50%;transform:translateX(-50%);width:780px;height:162px;padding:14px 20px;border-radius:5px">
          ${kaedeCompactInspector(A, { bg:'transparent', border:'#5a718a', accent:'#60a5fa' })}
        </div>
      ` : ''}

      <!-- Northgard Signature Compact Right-Edge Action Column (Bottom-Center 100% Open!) -->
      <div class="ng-panel" style="position:absolute;bottom:18px;right:18px;width:276px;padding:12px;border-radius:4px;display:flex;flex-direction:column;gap:10px">
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:800;letter-spacing:0.1em;color:#93c5fd;border-bottom:1px solid #3c4d61;padding-bottom:6px">
          <span>TAVERN OFFERS [T]</span><span style="color:#fde047">${gi('reroll',13)} 5g</span>
        </div>
        ${OFFERS.map(o=>`
          <div style="display:flex;align-items:center;gap:10px;padding:5px 8px;background:rgba(10,15,22,0.72);border:1px solid #415266;border-radius:3px">
            <img src="${A[o.fig]}" style="width:40px;height:44px;object-fit:cover;object-position:top;border-radius:3px">
            <div style="flex:1"><div style="font-size:14px;font-weight:800">${o.name}</div><div style="font-size:11px;color:${o.col};font-weight:700">${o.role}</div></div>
            <span class="num" style="font-size:14px;font-weight:900;color:#fde047">${o.cost}g</span>
          </div>`).join('')}
        <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:800;color:#93c5fd;margin-top:2px"><span>STASH [I]</span><span style="color:#4ade80">MERGE READY</span></div>
        <div style="display:grid;grid-template-columns:repeat(6,1fr);gap:5px">
          ${STASH.map(s=>`<div class="${s?s.cls:''}" style="aspect-ratio:1;background:#0c1118;border:1.5px solid #475b70;border-radius:3px;overflow:hidden">${s?`<img src="${A[s.img]}" style="width:100%;height:100%;object-fit:cover">`:''}</div>`).join('')}
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:2px">
          <div style="padding:10px;text-align:center;background:#1e293b;border:1px solid #64748b;border-radius:3px;font-size:13px;font-weight:800">${gi('hammer',14)} Builder [F]</div>
          <div style="padding:10px;text-align:center;background:linear-gradient(180deg,#2563eb,#1d4ed8);border:1px solid #93c5fd;border-radius:3px;font-size:13px;font-weight:900">NEXT WAVE</div>
        </div>
      </div>
    </div>`;

  // ===== 03 · CIVILIZATION VI ROYAL CARTOGRAPHY =====
  if (id === '03') return `
    <div class="scene c03">
      <img class="bg-img" src="${bg}">
      <div class="vig"></div>

      <!-- Flush Cobalt & Brass Top Strip -->
      <div class="civ-top num">
        <div style="display:flex;align-items:center;gap:22px;font-family:Barlow,sans-serif;font-size:16px;font-weight:800">
          <span style="color:#fde08d">${gi('coins',17)} 145</span>
          <span style="color:#fda4af">${gi('heart',17)} 18/20</span>
          <span style="color:#d8b4fe">${gi('crystal',17)} 24</span>
          <span style="color:#86efac">${gi('banner',16)} 4/5</span>
          <span style="color:#93c5fd">${gi('scroll',16)} 2/5</span>
        </div>
        <div style="font-size:17px;letter-spacing:0.14em;color:#f7ebd2">THE CROSSROADS &nbsp;·&nbsp; WAVE V / XXV</div>
        <div style="display:flex;align-items:center;gap:14px;font-family:Barlow,sans-serif;font-size:14px;font-weight:800;color:#e5c578">
          <span>2× SPEED</span><span>${gi('gear',18)}</span>
        </div>
      </div>

      <!-- Top-Left Circular Brass WC3 Hero Medallions -->
      <div style="position:absolute;top:64px;left:22px;display:flex;flex-direction:column;gap:14px">
        ${SQUAD.map((u,idx)=>`
          <div style="display:flex;align-items:center">
            <div style="position:relative;z-index:3;width:66px;height:66px;border-radius:50%;padding:3px;background:linear-gradient(135deg,#f5d88c,#7d5d22);box-shadow:0 5px 16px rgba(0,0,0,0.8)">
              ${u.star ? `<span class="talent-dot" style="top:-5px;right:-4px;width:20px;height:20px">${gi('star',11)}</span>` : ''}
              <img src="${A[u.id]}" style="width:100%;height:100%;border-radius:50%;object-fit:cover;border:2px solid #0e1e38">
              <span style="position:absolute;bottom:-4px;left:50%;transform:translateX(-50%);padding:0 6px;border-radius:99px;background:#0e1e38;border:1px solid #d6ae5e;font-family:Barlow,sans-serif;font-size:10px;font-weight:800;color:#f5d88c">${u.key}</span>
            </div>
            <div style="margin-left:-16px;padding:7px 14px 7px 24px;width:146px;background:linear-gradient(90deg,rgba(14,30,56,0.92),rgba(10,20,38,0.78));border:1.5px solid ${idx===0?'#f5d88c':'#8c703c'};border-left:none;border-radius:0 28px 28px 0">
              <div style="display:flex;justify-content:space-between;font-family:Barlow,sans-serif;font-size:13px;font-weight:800"><span>${u.name}</span><span style="color:#f5d88c">Lv${u.lv}</span></div>
              <div style="height:5px;background:#071020;margin-top:4px;border-radius:99px;overflow:hidden"><i style="display:block;width:${u.hp}%;height:100%;background:#4ade80"></i></div>
              <div style="height:4px;background:#071020;margin-top:3px;border-radius:99px;overflow:hidden"><i style="display:block;width:${u.mp}%;height:100%;background:#38bdf8"></i></div>
            </div>
          </div>`).join('')}
      </div>

      ${hero ? `
        <div style="position:absolute;bottom:22px;left:24px;width:820px;height:166px;padding:16px 22px;background:linear-gradient(165deg,rgba(14,30,56,0.94),rgba(9,19,38,0.97));border:2px solid #c9a152;border-radius:10px;box-shadow:0 12px 32px rgba(0,0,0,0.8)">
          ${kaedeCompactInspector(A, { bg:'transparent', border:'#8c703c', accent:'#e6c274' })}
        </div>
      ` : ''}

      <!-- Signature Civ VI Iconic Bottom-Right Round Wave Wheel + Flanking Curved Controls -->
      <div style="position:absolute;bottom:24px;right:152px;padding:12px 44px 12px 18px;background:linear-gradient(180deg,rgba(15,32,60,0.94),rgba(9,20,40,0.97));border:2px solid #c9a152;border-right:none;border-radius:40px 0 0 40px;display:flex;align-items:center;gap:14px;box-shadow:0 10px 28px rgba(0,0,0,0.82)">
        ${[
          ['crown','Tavern','T','#fde08d'],
          ['anvil','Armoury','I','#93c5fd'],
          ['portal','Portal','P','#d8b4fe'],
          ['hammer','Builder','F','#86efac'],
        ].map(([ic,lb,k,col])=>`
          <div style="text-align:center;font-family:Barlow,sans-serif">
            <div style="width:48px;height:48px;border-radius:50%;background:#0a162b;border:2px solid #c9a152;display:grid;place-items:center;color:${col}">${gi(ic,22)}</div>
            <div style="font-size:11px;font-weight:800;margin-top:4px;color:#f3e8d2">${lb} <span style="color:#c9a152">[${k}]</span></div>
          </div>`).join('')}
        <div style="width:1px;height:56px;background:rgba(201,161,82,0.35)"></div>
        <div style="display:grid;grid-template-columns:repeat(3,36px);gap:5px">
          ${STASH.map(s=>`<div class="${s?s.cls:''}" style="width:36px;height:36px;border-radius:50%;background:#091428;border:1.5px solid #a88642;overflow:hidden">${s?`<img src="${A[s.img]}" style="width:100%;height:100%;object-fit:cover">`:''}</div>`).join('')}
        </div>
      </div>
      <div class="civ-wheel">
        <div style="font-family:Barlow,sans-serif;font-size:11px;font-weight:800;letter-spacing:0.18em;color:#bae6fd">WAVE 5 · 2×</div>
        <div style="color:#fff;margin:4px 0">${gi('fast',38)}</div>
        <div style="font-family:Barlow,sans-serif;font-size:12px;font-weight:900;color:#fde68a;letter-spacing:0.1em">NEXT [SPC]</div>
      </div>
    </div>`;

  // ===== 04 · INTO THE BREACH TACTICAL GRID =====
  if (id === '04') return `
    <div class="scene c04">
      <img class="bg-img" src="${bg}">
      <div class="vig"></div>

      <!-- Top-Left Segmented Ward Power Grid + Start Wave + Vertical WC3 Hero Stack -->
      <div style="position:absolute;top:16px;left:18px;display:flex;align-items:center;gap:12px">
        <div class="itb-box" style="padding:10px 18px;display:flex;align-items:center;gap:14px">
          <span style="font-size:13px;font-weight:800;letter-spacing:0.1em;color:#94a3b8">WARD<br>GRID</span>
          <div style="display:flex;gap:5px">
            ${Array.from({length:10},(_,i)=>`<span style="width:16px;height:30px;background:${i<9?'linear-gradient(180deg,#fb923c,#ea580c)':'#1e293b'};border:1px solid ${i<9?'#fed7aa':'#334155'};box-shadow:${i<9?'0 0 8px rgba(249,115,22,0.55)':'none'}"></span>`).join('')}
          </div>
          <span class="num" style="font-size:22px;font-weight:900;color:#fed7aa">18/20</span>
        </div>
        <div class="itb-box num" style="padding:10px 18px;display:flex;gap:18px;font-size:19px;font-weight:800">
          <span style="color:#facc15">${gi('coins',18)} 145</span>
          <span style="color:#c084fc">${gi('crystal',18)} 24</span>
          <span style="color:#38bdf8">${gi('banner',17)} 4/5</span>
        </div>
      </div>

      <!-- Top-Left Iconic ITB Start Button + Vertical Pip-Bar Hero Stack -->
      <div style="position:absolute;top:82px;left:18px;width:236px;display:flex;flex-direction:column;gap:10px">
        <div class="itb-box" style="padding:11px 14px;display:flex;align-items:center;justify-content:space-between;border-color:#38bdf8;background:linear-gradient(180deg,#1a2f4d,#0f1c30)">
          <span style="font-size:21px;font-weight:900;letter-spacing:0.06em;color:#fff">WAVE 5 · 2×</span>
          <span class="kcap" style="border-color:#38bdf8;color:#7dd3fc">SPC</span>
        </div>
        <div class="itb-box" style="padding:8px;display:flex;flex-direction:column;gap:8px">
          ${SQUAD.map((u,idx)=>`
            <div style="position:relative;display:flex;align-items:center;gap:10px;padding:6px;background:${idx===0?'rgba(56,189,248,0.16)':'rgba(8,12,20,0.72)'};border:1.5px solid ${idx===0?'#38bdf8':'#334155'}">
              ${u.star ? `<span class="talent-dot" style="top:-6px;right:-6px;width:19px;height:19px">${gi('star',10)}</span>` : ''}
              <img src="${A[u.id]}" style="width:50px;height:50px;object-fit:cover;border:1px solid #64748b">
              <div style="flex:1;min-width:0">
                <div style="display:flex;justify-content:space-between;font-size:15px;font-weight:800"><span>${u.key} ${u.name}</span><span style="color:#facc15">L${u.lv}</span></div>
                <!-- Segmented HP Pips -->
                <div style="display:flex;gap:3px;margin-top:5px">
                  ${Array.from({length:6},(_,k)=>`<span style="flex:1;height:6px;background:${k<(u.hp>90?6:5)?'#4ade80':'#1e293b'}"></span>`).join('')}
                </div>
                <div style="display:flex;gap:3px;margin-top:3px">
                  ${Array.from({length:6},(_,k)=>`<span style="flex:1;height:4px;background:${k<Math.round(u.mp/17)?'#38bdf8':'#1e293b'}"></span>`).join('')}
                </div>
              </div>
            </div>`).join('')}
        </div>
      </div>

      <!-- Top-Right ITB Wave Intel & Objectives -->
      <div style="position:absolute;top:16px;right:18px;width:274px;display:flex;flex-direction:column;gap:8px">
        <div class="itb-box" style="padding:10px 16px;display:flex;align-items:center;justify-content:space-between">
          <span style="font-size:15px;font-weight:700;color:#94a3b8">WAVES LEFT</span>
          <span class="num" style="font-size:32px;font-weight:900;color:#fff;line-height:1">20</span>
        </div>
        <div class="itb-box" style="padding:10px 14px">
          <div style="font-size:12px;font-weight:800;letter-spacing:0.12em;color:#38bdf8;margin-bottom:6px">THREAT & DPS</div>
          <div style="display:flex;align-items:center;gap:8px;padding-bottom:8px;border-bottom:1px solid #2b3a4f">
            <img src="${A.eKnight}" style="width:28px;height:28px;border:1px solid #f97316">
            <span style="font-size:14px;font-weight:800">Rift Knight <span style="color:#94a3b8">· Next: 13 Slime</span></span>
          </div>
          ${SQUAD.slice(0,3).map(u=>`<div style="display:flex;justify-content:space-between;font-size:14px;margin-top:5px"><span style="color:#cbd5e1">${u.name}</span><b class="num" style="color:#fb923c">${u.dps}</b></div>`).join('')}
        </div>
      </div>

      <!-- Bottom-Left Compact Selected Unit / Quick Actions (Bottom Center & Right 100% Open!) -->
      ${hero ? `
        <div class="itb-box" style="position:absolute;bottom:18px;left:18px;width:780px;height:164px;padding:14px 18px">
          ${kaedeCompactInspector(A, { bg:'transparent', border:'#5a7091', accent:'#38bdf8' })}
        </div>
      ` : `
        <div class="itb-box" style="position:absolute;bottom:18px;left:18px;padding:12px 16px;display:flex;align-items:center;gap:16px">
          <div style="text-align:center;padding-right:14px;border-right:1px solid #334155">
            <div style="color:#38bdf8">${gi('hammer',28)}</div>
            <div style="font-size:13px;font-weight:800;margin-top:3px">BUILDER [F]</div>
          </div>
          ${[['crown','TAVERN','T','#facc15'],['anvil','ARMOURY','I','#38bdf8'],['portal','PORTAL','P','#c084fc'],['reroll','REROLL 5G','R','#fb923c']].map(([ic,lb,k,col])=>`
            <div style="padding:8px 12px;background:#0b111c;border:1.5px solid #475d7d;display:flex;align-items:center;gap:8px;font-size:14px;font-weight:800">
              <span style="color:${col}">${gi(ic,18)}</span><span>${lb}</span><span class="kcap">${k}</span>
            </div>`).join('')}
          <div style="display:flex;gap:5px;padding-left:10px;border-left:1px solid #334155">
            ${STASH.slice(0,4).map(s=>`<img src="${A[s.img]}" class="${s.cls}" style="width:40px;height:40px;border:2px solid">`).join('')}
          </div>
        </div>
      `}
    </div>`;

  // ===== 05 · SLAY THE SPIRE 2 PAINTED DECK =====
  if (id === '05') return `
    <div class="scene c05">
      <img class="bg-img" src="${bg}">
      <div class="vig"></div>

      <!-- Hand-Sculpted Jagged Rock Top Ribbon -->
      <div class="sts-top num">
        <div style="display:flex;align-items:center;gap:26px;font-family:Barlow,sans-serif;font-size:20px;font-weight:900">
          <span style="color:#f8fafc;letter-spacing:0.04em">The Crossroads</span>
          <span style="color:#fb7185;display:flex;align-items:center;gap:7px">${gi('heart',22)} 18/20</span>
          <span style="color:#fde047;display:flex;align-items:center;gap:7px">${gi('coins',22)} 145</span>
          <span style="color:#c4b5fd;display:flex;align-items:center;gap:7px">${gi('crystal',22)} 24</span>
          <div style="display:flex;gap:6px;padding:4px 10px;background:rgba(0,0,0,0.45);border-radius:6px">
            ${STASH.slice(0,4).map(s=>`<img src="${A[s.img]}" style="width:28px;height:28px;border-radius:4px">`).join('')}
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:20px;font-family:Barlow,sans-serif;font-size:18px;font-weight:900">
          <span style="color:#93c5fd">${gi('crown',20)} Wave 5 / 25</span>
          <span style="color:#e2e8f0">${gi('scroll',20)} 2/5</span>
          <span style="color:#cbd5e1">${gi('gear',22)}</span>
        </div>
      </div>

      <!-- Top-Left Hand-Painted WC3 Hero Stack (below stone ribbon) -->
      <div style="position:absolute;top:78px;left:22px;display:flex;flex-direction:column;gap:11px">
        ${SQUAD.map((u,idx)=>`
          <div style="position:relative;display:flex;align-items:center;gap:10px;padding:6px 12px 6px 6px;border-radius:8px;background:linear-gradient(135deg,rgba(26,33,40,0.92),rgba(14,18,22,0.94));border:2px solid ${idx===0?'#22d3ee':'#64748b'};box-shadow:0 6px 16px rgba(0,0,0,0.75)">
            ${u.star ? `<span class="talent-dot" style="top:-7px;right:-7px">${gi('star',11)}</span>` : ''}
            <img src="${A[u.id]}" style="width:52px;height:52px;border-radius:6px;object-fit:cover;border:1.5px solid #cbd5e1">
            <div style="width:118px;font-family:Barlow,sans-serif">
              <div style="display:flex;justify-content:space-between;font-size:14px;font-weight:800"><span>${u.name}</span><span style="color:#fde047">${u.key} · L${u.lv}</span></div>
              <div style="height:7px;background:#0d1116;border-radius:4px;margin-top:5px;overflow:hidden"><i style="display:block;width:${u.hp}%;height:100%;background:#ef4444"></i></div>
              <div style="height:5px;background:#0d1116;border-radius:4px;margin-top:3px;overflow:hidden"><i style="display:block;width:${u.mp}%;height:100%;background:#38bdf8"></i></div>
            </div>
          </div>`).join('')}
      </div>

      <!-- Bottom-Left Glowing Hexagonal Command Orb (like StS Energy Orb!) -->
      <div style="position:absolute;bottom:28px;left:36px;width:96px;height:96px;display:grid;place-items:center;filter:drop-shadow(0 8px 20px rgba(0,0,0,0.8))">
        <svg viewBox="0 0 100 100" style="position:absolute;inset:0;width:100%;height:100%">
          <polygon points="50,3 93,27 93,73 50,97 7,73 7,27" fill="url(#stsOrb)" stroke="#fde08d" stroke-width="4"/>
          <defs><radialGradient id="stsOrb" cx="35%" cy="30%"><stop offset="0%" stop-color="#fb923c"/><stop offset="70%" stop-color="#dc2626"/><stop offset="100%" stop-color="#7f1d1d"/></radialGradient></defs>
        </svg>
        <div style="position:relative;text-align:center;font-family:Barlow,sans-serif">
          <div class="num" style="font-size:28px;font-weight:900;color:#fff;line-height:1">4/5</div>
          <div style="font-size:10px;font-weight:800;color:#fef3c7;letter-spacing:0.08em">CMD</div>
        </div>
      </div>

      <!-- Bottom-Center Fanned Collectible Tavern Hand (OR Kaede Card) -->
      ${hero ? `
        <div style="position:absolute;bottom:20px;left:50%;transform:translateX(-50%);width:820px;height:166px;padding:16px 22px;border-radius:12px;background:linear-gradient(180deg,rgba(28,36,44,0.95),rgba(14,18,22,0.98));border:2.5px solid #22d3ee;box-shadow:0 12px 32px rgba(0,0,0,0.85)">
          ${kaedeCompactInspector(A, { bg:'transparent', border:'#475569', accent:'#22d3ee' })}
        </div>
      ` : `
        <div style="position:absolute;bottom:-22px;left:50%;transform:translateX(-50%);display:flex;align-items:flex-end;gap:14px">
          ${OFFERS.map((o,i)=>`
            <div class="fan-card" style="transform:rotate(${(i-1)*4}deg) translateY(${i===1?-14:0}px);border-color:${i===1?'#22d3ee':'#c89c4c'}">
              <img src="${A[o.fig]}" style="position:absolute;left:50%;top:22px;transform:translateX(-50%);height:178px;width:auto">
              <div style="position:absolute;inset:0;background:linear-gradient(0deg,rgba(14,11,9,0.96) 0%,transparent 48%)"></div>
              <div style="position:absolute;top:8px;left:8px;width:36px;height:36px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fde047,#b45309);border:2px solid #fff7cc;display:grid;place-items:center;font-family:Barlow,sans-serif;font-size:14px;font-weight:900;color:#1c1002" class="num">${o.cost}</div>
              <div style="position:absolute;bottom:28px;left:0;right:0;text-align:center">
                <div style="font-size:19px;font-weight:900;color:#fff7e6">${o.name}</div>
                <div style="font-family:Barlow,sans-serif;font-size:12px;font-weight:700;color:${o.col}">${o.role}</div>
              </div>
            </div>`).join('')}
        </div>
      `}

      <!-- Bottom-Right Sculpted Bevel "Start / 2x" Stone Plaque -->
      <div style="position:absolute;bottom:34px;right:34px;padding:14px 28px;background:linear-gradient(180deg,#2d485c,#172733);border:3px solid #d4af64;border-radius:8px;box-shadow:0 10px 26px rgba(0,0,0,0.82);text-align:center;font-family:Barlow,sans-serif">
        <div style="font-size:18px;font-weight:900;color:#fff7e2;letter-spacing:0.06em">WAVE 5 · 2×</div>
        <div style="font-size:12px;color:#93c5fd;font-weight:700;margin-top:2px">[Space] Pause · [R] 5g</div>
      </div>
    </div>`;

  // ===== 06 · TORCHLIGHT II EMBER HOTBAR =====
  if (id === '06') return `
    <div class="scene c06">
      <img class="bg-img" src="${bg}">
      <div class="vig"></div>

      <!-- Top-Left Warm Copper WC3 Hero Stack + Builder/Portal Quick Buttons -->
      <div style="position:absolute;top:18px;left:20px;display:flex;flex-direction:column;gap:10px">
        ${SQUAD.map((u,idx)=>`
          <div class="tl-bronze" style="position:relative;display:flex;align-items:center;gap:10px;padding:6px 12px 6px 6px;border-radius:6px;${idx===0?'border-color:#fde047':''}">
            ${u.star ? `<span class="talent-dot" style="top:-7px;right:-7px">${gi('star',11)}</span>` : ''}
            <img src="${A[u.id]}" style="width:52px;height:52px;border-radius:4px;border:2px solid #965e24;object-fit:cover">
            <div style="width:128px;font-family:Barlow,sans-serif">
              <div style="display:flex;justify-content:space-between;font-size:14px;font-weight:800;color:#fff4dc"><span>${u.name}</span><span style="color:#fbbf24">${u.key} · ${u.lv}</span></div>
              <div style="height:8px;background:#120806;border:1px solid #6b3b18;margin-top:4px"><i style="display:block;width:${u.hp}%;height:100%;background:linear-gradient(180deg,#f87171,#b91c1c)"></i></div>
              <div style="height:6px;background:#08101c;border:1px solid #284b7a;margin-top:3px"><i style="display:block;width:${u.mp}%;height:100%;background:linear-gradient(180deg,#60a5fa,#1d4ed8)"></i></div>
            </div>
          </div>`).join('')}
        <div style="display:flex;gap:8px">
          <div class="tl-bronze" style="padding:7px 12px;border-radius:6px;font-family:Barlow,sans-serif;font-size:13px;font-weight:800;color:#fde68a">${gi('hammer',15)} [F]</div>
          <div class="tl-bronze" style="padding:7px 12px;border-radius:6px;font-family:Barlow,sans-serif;font-size:13px;font-weight:800;color:#d8b4fe">${gi('portal',15)} 2/5</div>
          <div class="tl-bronze" style="padding:7px 12px;border-radius:6px;font-family:Barlow,sans-serif;font-size:13px;font-weight:800;color:#86efac">${gi('banner',14)} 4/5</div>
        </div>
      </div>

      <!-- Top-Center Ornate Torchlight Boss/Wave Banner -->
      <div class="tl-bronze" style="position:absolute;top:16px;left:50%;transform:translateX(-50%);padding:8px 26px;border-radius:8px;display:flex;align-items:center;gap:16px">
        <div style="width:38px;height:38px;border-radius:50%;background:#7f1d1d;border:2px solid #f59e0b;display:grid;place-items:center;font-family:Barlow,sans-serif;font-size:19px;font-weight:900;color:#fff" class="num">5</div>
        <div>
          <div style="font-size:18px;font-weight:900;color:#fff3d6;letter-spacing:0.06em">RIFT KNIGHT · WAVE 5 OF 25</div>
          <div style="height:8px;width:270px;background:#140906;border:1px solid #8c5320;margin-top:4px"><i style="display:block;width:66%;height:100%;background:linear-gradient(90deg,#dc2626,#f97316)"></i></div>
        </div>
        <img src="${A.eKnight}" style="width:36px;height:36px;border-radius:5px;border:2px solid #f59e0b">
      </div>

      <!-- Top-Right Clean Warm Quest/DPS Text -->
      <div class="ts" style="position:absolute;top:24px;right:28px;text-align:right;font-family:Barlow,sans-serif">
        <div style="font-size:16px;font-weight:900;color:#fbbf24">The Crossroads · Adv 1</div>
        <div class="num" style="font-size:17px;font-weight:800;color:#fde047;margin-top:4px">${gi('coins',16)} 145g &nbsp;·&nbsp; <span style="color:#d8b4fe">${gi('crystal',16)} 24</span></div>
        <div style="font-size:13px;color:#e5d9c5;margin-top:10px">
          ${SQUAD.slice(0,3).map(u=>`<div>${u.name} <b class="num" style="color:#fb923c;margin-left:6px">${u.dps}</b></div>`).join('')}
        </div>
      </div>

      ${hero ? `
        <div class="tl-bronze" style="position:absolute;bottom:14px;left:50%;transform:translateX(-50%);width:820px;height:166px;padding:16px 22px;border-radius:10px">
          ${kaedeCompactInspector(A, { bg:'transparent', border:'#965e24', accent:'#f59e0b' })}
        </div>
      ` : `
        <!-- Bottom-Center Compact Warm Bronze ARPG Hotbar Flanked by Ward & Gold Jewels -->
        <div style="position:absolute;bottom:14px;left:50%;transform:translateX(-50%);display:flex;align-items:flex-end;gap:12px">
          <div style="width:94px;height:94px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ff5c72,#b91c1c 62%,#450a0a);border:4px solid #c78638;box-shadow:0 8px 24px rgba(0,0,0,0.85);display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:Barlow,sans-serif">
            <span class="num" style="font-size:28px;font-weight:900;line-height:1">18</span>
            <span style="font-size:10px;font-weight:800;color:#fecaca">WARD</span>
          </div>
          <div class="tl-bronze" style="padding:10px 16px;border-radius:8px;display:flex;align-items:center;gap:10px;font-family:Barlow,sans-serif">
            ${STASH.map((s,i)=>`
              <div class="${s?s.cls:''}" style="position:relative;width:54px;height:54px;background:#120b07;border:2px solid #8c5a28;border-radius:4px;overflow:hidden">
                ${s?`<img src="${A[s.img]}" style="width:100%;height:100%;object-fit:cover">`:''}
                <span style="position:absolute;top:1px;left:3px;font-size:10px;font-weight:900;color:#fde68a;text-shadow:0 1px 2px #000">${i+1}</span>
              </div>`).join('')}
            <div style="width:2px;height:48px;background:#784a1e"></div>
            <div style="padding:10px 14px;background:#3b2212;border:1.5px solid #e8a446;border-radius:5px;font-size:14px;font-weight:800;color:#fef0d6">${gi('crown',16)} Tavern [T]</div>
            <div style="padding:10px 14px;background:#3b2212;border:1.5px solid #e8a446;border-radius:5px;font-size:14px;font-weight:800;color:#fef0d6">${gi('anvil',16)} Merge [I]</div>
            <div style="padding:10px 14px;background:linear-gradient(180deg,#d97706,#92400e);border:1.5px solid #fde68a;border-radius:5px;font-size:14px;font-weight:900;color:#fff">2× [SPC]</div>
          </div>
          <div style="width:94px;height:94px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fde047,#ca8a04 62%,#422006);border:4px solid #c78638;box-shadow:0 8px 24px rgba(0,0,0,0.85);display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:Barlow,sans-serif">
            <span class="num" style="font-size:26px;font-weight:900;line-height:1">145</span>
            <span style="font-size:10px;font-weight:800;color:#fef9c3">GOLD</span>
          </div>
        </div>
      `}
    </div>`;

  // ===== 07 · STARCRAFT II SPLIT COMMAND DECK =====
  if (id === '07') return `
    <div class="scene c07">
      <img class="bg-img" src="${bg}">
      <div class="vig"></div>

      <!-- Top-Left Chamfered Military-Slate WC3 Hero Stack -->
      <div style="position:absolute;top:16px;left:18px;display:flex;flex-direction:column;gap:8px">
        ${SQUAD.map((u,idx)=>`
          <div style="position:relative;display:flex;align-items:center;gap:10px;padding:6px 12px 6px 6px;background:rgba(13,20,28,0.88);border-left:3px solid ${idx===0?'#38e8ff':'#475569'};border-top:1px solid #334155;border-bottom:1px solid #1e293b;clip-path:polygon(0 0,calc(100% - 10px) 0,100% 10px,100% 100%,0 100%)">
            ${u.star ? `<span class="talent-dot" style="top:4px;right:6px;width:18px;height:18px">${gi('star',10)}</span>` : ''}
            <img src="${A[u.id]}" style="width:48px;height:48px;object-fit:cover;border:1px solid #64748b">
            <div style="width:136px">
              <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:800"><span><span style="color:#38e8ff">${u.key}</span> ${u.name}</span><span class="num" style="color:#94a3b8">${u.dps}</span></div>
              <div style="height:5px;background:#0a0f14;margin-top:5px"><i style="display:block;width:${u.hp}%;height:100%;background:#4ade80"></i></div>
              <div style="height:4px;background:#0a0f14;margin-top:3px"><i style="display:block;width:${u.mp}%;height:100%;background:#38bdf8"></i></div>
            </div>
          </div>`).join('')}
      </div>

      <!-- Signature StarCraft II Bare Top-Right Resources (ZERO Container Box!) -->
      <div class="ts num" style="position:absolute;top:18px;right:26px;display:flex;align-items:center;gap:24px;font-size:20px;font-weight:900">
        <span style="color:#fde047">${gi('coins',19)} 145</span>
        <span style="color:#c4b5fd">${gi('crystal',19)} 24</span>
        <span style="color:#4ade80">${gi('banner',18)} 4/5</span>
        <span style="color:#fb7185">${gi('heart',19)} 18/20</span>
      </div>

      <!-- Flush Bottom-Left Wave & Builder Console -->
      <div class="sc-panel" style="position:absolute;bottom:0;left:0;border-left:none;padding:14px 22px;display:flex;align-items:center;gap:18px;clip-path:polygon(0 0,calc(100% - 20px) 0,100% 24px,100% 100%,0 100%)">
        <div style="text-align:center;padding-right:16px;border-right:1px solid #334155">
          <div style="font-size:11px;font-weight:800;letter-spacing:0.12em;color:#38e8ff">WAVE 5 / 25</div>
          <div style="display:flex;align-items:center;gap:8px;margin-top:6px">
            <img src="${A.eKnight}" style="width:36px;height:36px;border:1.5px solid #f59e0b">
            <div style="text-align:left"><div style="font-size:15px;font-weight:800">Rift Knight</div><div style="font-size:12px;color:#94a3b8">Next: 13 Slime</div></div>
          </div>
        </div>
        <div style="display:flex;gap:8px">
          <div style="padding:10px 14px;background:#0e1722;border:1px solid #38e8ff;font-size:14px;font-weight:800;color:#7dd3fc">${gi('fast',14)} 2×</div>
          <div style="padding:10px 14px;background:#0e1722;border:1px solid #475569;font-size:14px;font-weight:800">${gi('hammer',14)} Builder [F]</div>
        </div>
      </div>

      ${hero ? `
        <div class="sc-panel" style="position:absolute;bottom:0;left:50%;transform:translateX(-50%);width:740px;height:160px;padding:14px 20px">
          ${kaedeCompactInspector(A, { bg:'transparent', border:'#475569', accent:'#38e8ff' })}
        </div>
      ` : ''}

      <!-- Flush Bottom-Right StarCraft II 3x2 Command Card + Stash -->
      <div class="sc-panel" style="position:absolute;bottom:0;right:0;border-right:none;padding:12px 18px;display:flex;align-items:flex-end;gap:16px;clip-path:polygon(20px 0,100% 0,100% 100%,0 100%,0 24px)">
        <div style="display:grid;grid-template-columns:repeat(3,48px);gap:6px">
          ${STASH.map(s=>`<div class="${s?s.cls:''}" style="width:48px;height:48px;background:#090d14;border:1.5px solid #3c5068;overflow:hidden">${s?`<img src="${A[s.img]}" style="width:100%;height:100%;object-fit:cover">`:''}</div>`).join('')}
        </div>
        <div style="display:grid;grid-template-columns:repeat(3,64px);gap:6px">
          ${[['crown','Tavern','T','#fde047'],['anvil','Armoury','I','#38bdf8'],['portal','Portal','P','#c084fc'],
             ['reroll','Reroll','R','#fb923c'],['swords','Merge','M','#4ade80'],['gear','Menu','Esc','#94a3b8']].map(([ic,lb,k,col])=>`
            <div style="position:relative;height:52px;background:#0d141e;border:1.5px solid #47607c;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px">
              <span style="position:absolute;top:2px;right:4px;font-size:10px;font-weight:800;color:#38e8ff">${k}</span>
              <span style="color:${col}">${gi(ic,20)}</span>
              <span style="font-size:10px;font-weight:700;color:#cbd5e1">${lb}</span>
            </div>`).join('')}
        </div>
      </div>
    </div>`;

  // ===== 08 · ENDLESS SPACE 2 ARCHITECTURAL IVORY =====
  if (id === '08') return `
    <div class="scene c08">
      <img class="bg-img" src="${bg}">
      <div class="vig"></div>

      <!-- Top-Left Ultra-Clean Frosted Glass WC3 Hero Stack -->
      <div style="position:absolute;top:22px;left:24px;display:flex;flex-direction:column;gap:8px">
        ${SQUAD.map((u,idx)=>`
          <div class="es-glass" style="position:relative;width:220px;padding:7px 12px;display:flex;align-items:center;gap:12px;border-left:3px solid ${idx===0?'#fff':'rgba(255,255,255,0.28)'}">
            ${u.star ? `<span class="talent-dot" style="top:-6px;right:-6px;width:18px;height:18px">${gi('star',10)}</span>` : ''}
            <img src="${A[u.id]}" style="width:44px;height:44px;border-radius:50%;object-fit:cover;border:1.5px solid rgba(255,255,255,0.75)">
            <div style="flex:1">
              <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:700;letter-spacing:0.06em"><span>${u.name.toUpperCase()}</span><span style="color:#7dd3fc">${u.key}</span></div>
              <div style="height:2px;background:rgba(255,255,255,0.16);margin-top:6px"><i style="display:block;width:${u.hp}%;height:100%;background:#ffffff"></i></div>
              <div style="height:2px;background:rgba(255,255,255,0.14);margin-top:3px"><i style="display:block;width:${u.mp}%;height:100%;background:#38bdf8"></i></div>
            </div>
          </div>`).join('')}
      </div>

      <!-- Top-Center Whisper-Thin White Wave Timeline -->
      <div class="es-glass" style="position:absolute;top:20px;left:50%;transform:translateX(-50%);padding:10px 28px;border-radius:999px;display:flex;align-items:center;gap:18px">
        <span style="font-size:11px;letter-spacing:0.2em;color:#94a3b8">CROSSROADS</span>
        <div style="display:flex;align-items:center;gap:12px;font-size:12px;font-weight:700" class="num">
          <span style="color:#64748b">W3</span><span style="width:16px;height:1px;background:#475569"></span>
          <span style="color:#94a3b8">W4</span><span style="width:16px;height:1px;background:#fff"></span>
          <span style="padding:3px 12px;background:#fff;color:#0f172a;border-radius:999px;font-weight:900">W5 · ELITE</span>
          <span style="width:16px;height:1px;background:#475569"></span><span style="color:#cbd5e1">W6</span>
          <span style="width:16px;height:1px;background:#334155"></span><span style="color:#64748b">W7</span>
        </div>
      </div>

      <!-- Top-Right Pure Ivory Telemetry Bar -->
      <div class="es-glass num" style="position:absolute;top:20px;right:24px;padding:10px 22px;display:flex;align-items:center;gap:22px;font-size:17px;font-weight:700">
        <span style="color:#fde68a">${gi('coins',16)} 145</span>
        <span style="color:#fda4af">${gi('heart',16)} 18</span>
        <span style="color:#ddd6fe">${gi('crystal',16)} 24</span>
        <span style="color:#7dd3fc">${gi('banner',15)} 4/5</span>
        <span style="color:#fff">${gi('gear',17)}</span>
      </div>

      ${hero ? `
        <div class="es-glass" style="position:absolute;bottom:24px;left:24px;width:780px;height:164px;padding:16px 22px;border-left:3px solid #fff">
          ${kaedeCompactInspector(A, { bg:'transparent', border:'rgba(255,255,255,0.28)', accent:'#ffffff' })}
        </div>
      ` : ''}

      <!-- Bottom-Right Amplitude-style Orbital Wave Dial + Micro Action Ribbon -->
      <div class="es-glass" style="position:absolute;bottom:34px;right:158px;padding:10px 26px 10px 18px;border-right:none;display:flex;align-items:center;gap:16px">
        ${[['crown','TAVERN','T'],['anvil','ARMOURY','I'],['portal','PORTAL','P'],['hammer','BUILDER','F']].map(([ic,lb,k])=>`
          <div style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:700;letter-spacing:0.1em">
            <span style="color:#7dd3fc">${gi(ic,16)}</span><span>${lb}</span><span style="color:#94a3b8">[${k}]</span>
          </div>`).join('')}
        <div style="display:flex;gap:5px;padding-left:12px;border-left:1px solid rgba(255,255,255,0.22)">
          ${STASH.slice(0,4).map(s=>`<img src="${A[s.img]}" class="${s.cls}" style="width:32px;height:32px;border:1.5px solid">`).join('')}
        </div>
      </div>
      <div class="es-glass" style="position:absolute;bottom:22px;right:24px;width:136px;height:136px;border-radius:50%;border:2px solid #fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center">
        <div style="font-size:11px;letter-spacing:0.18em;color:#7dd3fc">SPEED 2×</div>
        <div class="num" style="font-size:28px;font-weight:900;color:#fff;line-height:1.1">W5</div>
        <div style="font-size:10px;letter-spacing:0.14em;color:#cbd5e1">SPACE · PAUSE</div>
      </div>
    </div>`;

  // ===== 09 · FROSTPUNK BRASS & ICE GAUGE =====
  if (id === '09') return `
    <div class="scene c09">
      <img class="bg-img" src="${bg}">
      <div class="vig"></div>

      <!-- Top-Left Stark Coal-Iron & Brass WC3 Hero Stack -->
      <div style="position:absolute;top:20px;left:22px;display:flex;flex-direction:column;gap:9px">
        ${SQUAD.map((u,idx)=>`
          <div class="fp-coal" style="position:relative;width:214px;padding:7px 10px;display:flex;align-items:center;gap:10px;${idx===0?'border-color:#7dd3fc':''}">
            ${u.star ? `<span class="talent-dot" style="top:-7px;right:-7px;width:19px;height:19px">${gi('star',10)}</span>` : ''}
            <img src="${A[u.id]}" style="width:48px;height:48px;object-fit:cover;border:1.5px solid #b58f4e">
            <div style="flex:1">
              <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:800;letter-spacing:0.06em"><span>${u.name.toUpperCase()}</span><span style="color:#c9a059">${u.key} · ${u.lv}</span></div>
              <div style="height:5px;background:#06080a;margin-top:5px"><i style="display:block;width:${u.hp}%;height:100%;background:#e2e8f0"></i></div>
              <div style="height:4px;background:#06080a;margin-top:3px"><i style="display:block;width:${u.mp}%;height:100%;background:#7dd3fc"></i></div>
            </div>
          </div>`).join('')}
      </div>

      <!-- Signature Frostpunk Top-Center Circular Brass/Ice Gauge Dial -->
      <div style="position:absolute;top:-14px;left:50%;transform:translateX(-50%);width:228px;height:142px;border-radius:0 0 114px 114px;background:radial-gradient(circle at 50% 25%,#1b222a,#0c0f13 78%);border:3px solid #c9a059;border-top:none;box-shadow:0 12px 32px rgba(0,0,0,0.88);display:flex;flex-direction:column;align-items:center;justify-content:flex-end;padding-bottom:26px">
        <svg viewBox="0 0 228 142" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none">
          <path d="M18,22 A96,96 0 0,0 210,22" fill="none" stroke="#334155" stroke-width="6"/>
          <path d="M18,22 A96,96 0 0,0 186,88" fill="none" stroke="#7dd3fc" stroke-width="6"/>
        </svg>
        <div style="font-size:11px;letter-spacing:0.18em;color:#7dd3fc;font-weight:800">WARD 18 / 20</div>
        <div class="num" style="font-size:30px;font-weight:900;color:#f8fafc;line-height:1">W5 <span style="font-size:15px;color:#c9a059">/ 25</span></div>
        <div style="font-size:11px;letter-spacing:0.14em;color:#c9a059;font-weight:800;margin-top:2px">2× · RIFT KNIGHT</div>
      </div>

      <!-- Top-Right Stark Telemetry -->
      <div class="fp-coal num" style="position:absolute;top:20px;right:22px;padding:10px 20px;display:flex;gap:18px;font-size:17px;font-weight:800">
        <span style="color:#fde68a">${gi('coins',17)} 145</span>
        <span style="color:#d8b4fe">${gi('crystal',17)} 24</span>
        <span style="color:#7dd3fc">${gi('banner',16)} 4/5</span>
        <span style="color:#c9a059">${gi('gear',18)}</span>
      </div>

      <!-- Bottom-Center Slim Brass & Coal Action Strip (OR Kaede Inspector) -->
      ${hero ? `
        <div class="fp-coal" style="position:absolute;bottom:18px;left:50%;transform:translateX(-50%);width:820px;height:164px;padding:16px 22px">
          ${kaedeCompactInspector(A, { bg:'transparent', border:'#8c6f3d', accent:'#c9a059' })}
        </div>
      ` : `
        <div class="fp-coal" style="position:absolute;bottom:18px;left:50%;transform:translateX(-50%);padding:10px 22px;display:flex;align-items:center;gap:18px">
          ${[['hammer','BUILDER','F','#7dd3fc'],['crown','TAVERN','T','#fde68a'],['anvil','ARMOURY','I','#cbd5e1'],['portal','PORTAL','P','#d8b4fe'],['reroll','5G','R','#fb923c']].map(([ic,lb,k,col])=>`
            <div style="display:flex;align-items:center;gap:8px;padding:7px 12px;background:rgba(255,255,255,0.04);border:1px solid rgba(201,160,89,0.4);font-size:13px;font-weight:800;letter-spacing:0.06em">
              <span style="color:${col}">${gi(ic,16)}</span><span>${lb}</span><span style="color:#c9a059">[${k}]</span>
            </div>`).join('')}
          <div style="display:flex;gap:5px;padding-left:10px;border-left:1px solid rgba(201,160,89,0.35)">
            ${STASH.slice(0,4).map(s=>`<img src="${A[s.img]}" class="${s.cls}" style="width:36px;height:36px;border:1.5px solid">`).join('')}
          </div>
        </div>
      `}
    </div>`;

  // ===== 10 · BAD NORTH / THRONEFALL HERALDIC MINIMAL (94% Open!) =====
  return `
    <div class="scene c10">
      <img class="bg-img" src="${bg}">
      <div class="vig"></div>

      <!-- Top-Left Tactile Heraldic Shield WC3 Hero Stack -->
      <div style="position:absolute;top:22px;left:24px;display:flex;flex-direction:column;gap:14px">
        ${SQUAD.map((u,idx)=>`
          <div style="display:flex;align-items:center;gap:10px">
            <div style="position:relative;filter:drop-shadow(0 6px 12px rgba(0,0,0,0.65))">
              ${u.star ? `<span class="talent-dot" style="top:-6px;right:-6px;width:22px;height:22px">${gi('star',12)}</span>` : ''}
              <div class="shield-av" style="${idx===0?'background:#eab308':''}"><img src="${A[u.id]}"></div>
            </div>
            <div class="bn-ivory" style="padding:6px 14px;border-radius:10px;min-width:128px">
              <div style="display:flex;justify-content:space-between;font-size:14px;font-weight:900"><span>${u.name}</span><span style="color:#9a3412">${u.key} · ${u.lv}</span></div>
              <div style="height:6px;background:rgba(30,36,43,0.18);border-radius:99px;margin-top:4px;overflow:hidden"><i style="display:block;width:${u.hp}%;height:100%;background:#16a34a"></i></div>
              <div style="height:4px;background:rgba(30,36,43,0.15);border-radius:99px;margin-top:3px;overflow:hidden"><i style="display:block;width:${u.mp}%;height:100%;background:#2563eb"></i></div>
            </div>
          </div>`).join('')}
      </div>

      <!-- Top-Right Clean Tactile Floating Badges -->
      <div style="position:absolute;top:22px;right:24px;display:flex;align-items:center;gap:10px" class="num">
        <div class="bn-ivory" style="padding:9px 18px;border-radius:12px;font-size:18px;font-weight:900;display:flex;gap:18px">
          <span style="color:#b45309">${gi('coins',19)} 145</span>
          <span style="color:#b91c1c">${gi('heart',19)} 18</span>
          <span style="color:#6d28d9">${gi('crystal',19)} 24</span>
          <span style="color:#15803d">${gi('banner',18)} 4/5</span>
        </div>
        <div class="bn-ivory" style="padding:9px 18px;border-radius:12px;font-size:17px;font-weight:900;background:linear-gradient(180deg,#b91c1c,#991b1b);color:#fff8eb;border-color:#2a1212">
          Wave 5 / 25
        </div>
      </div>

      <!-- Bottom-Center Pure 4-Pill Tactile Action Bar (OR Warm Ivory Kaede Card) -->
      ${hero ? `
        <div class="bn-ivory" style="position:absolute;bottom:24px;left:50%;transform:translateX(-50%);width:800px;height:166px;padding:16px 22px;border-radius:14px">
          ${kaedeCompactInspector(A, { bg:'transparent', border:'#8c7b60', accent:'#b91c1c', ink:'#1e242b', sub:'#5c5346', well:'rgba(30,36,43,0.10)' })}
        </div>
      ` : `
        <div style="position:absolute;bottom:24px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:14px">
          <div class="bn-ivory" style="padding:12px 20px;border-radius:999px;font-size:16px;font-weight:900;display:flex;align-items:center;gap:9px">${gi('hammer',19,'#1e293b')} Builder <span style="opacity:0.6">[F]</span></div>
          <div class="bn-ivory" style="padding:12px 22px;border-radius:999px;font-size:16px;font-weight:900;display:flex;align-items:center;gap:9px">${gi('crown',19,'#b45309')} Tavern · 3 <span style="opacity:0.6">[T]</span></div>
          <div class="bn-ivory" style="padding:12px 22px;border-radius:999px;font-size:16px;font-weight:900;display:flex;align-items:center;gap:9px">${gi('anvil',19,'#1d4ed8')} Stash · 5 <span style="opacity:0.6">[I]</span></div>
          <div class="bn-ivory" style="padding:12px 24px;border-radius:999px;font-size:16px;font-weight:900;background:linear-gradient(180deg,#15803d,#166534);color:#fff;border-color:#0b2b18;display:flex;align-items:center;gap:9px">${gi('fast',18)} 2× Wave</div>
        </div>
      `}
    </div>`;
}
"""

RENDERER_JS_FILLED = RENDERER_JS.replace("__CONCEPTS_JSON__", json.dumps(CONCEPTS))

GALLERY_HTML = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Riftward — 10 WC3 Top-Left Hero HUD Concepts</title>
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
    font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase;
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
        <button type="button" class="mbtn on" id="m-general">General HUD</button>
        <button type="button" class="mbtn" id="m-hero">Hero Selected (Kaede)</button>
      </div>
      <div class="mode-group">
        <button type="button" class="mbtn on" id="bg-diorama">Realistic World</button>
        <button type="button" class="mbtn" id="bg-combat">Combat Map</button>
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
    <span>All 10 WC3 Top-Left Hero Concepts (click any to inspect large above)</span>
    <span id="grid-mode-lbl">General HUD</span>
  </div>
  <div class="thumb-grid" id="thumb-grid"></div>
</div>
<script>
{RENDERER_JS_FILLED}

let currentIdx = 0;
let currentMode = 'general';
let currentBg = 'diorama';
const A = getImgs();

function fitStages() {{
  document.querySelectorAll('.stage-box').forEach((box) => {{
    const inner = box.firstElementChild;
    if (inner && box.clientWidth > 0) inner.style.transform = `scale(${{box.clientWidth / 1920}})`;
  }});
}}

function renderMain() {{
  const c = CONCEPTS[currentIdx];
  document.getElementById('main-inner').innerHTML = renderScene(c.id, currentMode, currentBg, A);
  document.getElementById('info').innerHTML = `
    <div class="info-title">${{c.id}} · ${{c.name}} <span class="info-badge">Ref: ${{c.ref}}</span></div>
    <span class="info-badge">${{c.openness}}</span>
    <div class="info-desc"><b>Layout:</b> ${{c.layout}} &nbsp;·&nbsp; <b>Craft:</b> ${{c.craft}}</div>`;
  document.querySelectorAll('.tab').forEach((el, i) => el.classList.toggle('active', i === currentIdx));
  document.querySelectorAll('.tcard').forEach((el, i) => el.classList.toggle('active', i === currentIdx));
  document.getElementById('m-general').classList.toggle('on', currentMode === 'general');
  document.getElementById('m-hero').classList.toggle('on', currentMode === 'hero');
  document.getElementById('bg-diorama').classList.toggle('on', currentBg === 'diorama');
  document.getElementById('bg-combat').classList.toggle('on', currentBg === 'combat');
  document.getElementById('grid-mode-lbl').textContent = (currentMode === 'hero' ? 'Hero Selected' : 'General HUD') + ' · ' + (currentBg === 'combat' ? 'Combat Map' : 'Realistic World');
  fitStages();
}}

function renderAllThumbs() {{
  const grid = document.getElementById('thumb-grid');
  grid.innerHTML = CONCEPTS.map((c, idx) => `
    <button type="button" class="tcard ${{idx === currentIdx ? 'active' : ''}}" data-idx="${{idx}}">
      <div class="stage-box"><div class="stage-inner">${{renderScene(c.id, currentMode, currentBg, A)}}</div></div>
      <div class="tfoot"><b>${{c.id}} · ${{c.name}}</b><span>${{c.ref}} · ${{c.openness}}</span></div>
    </button>`).join('');
  grid.querySelectorAll('.tcard').forEach((btn) => btn.addEventListener('click', () => {{
    currentIdx = Number(btn.dataset.idx); renderMain(); window.scrollTo({{ top: 0, behavior: 'smooth' }});
  }}));
  fitStages();
}}

const tabs = document.getElementById('tabs');
tabs.innerHTML = CONCEPTS.map((c, idx) => `
  <button type="button" class="tab ${{idx === 0 ? 'active' : ''}}" data-idx="${{idx}}">
    <span class="sw" style="background:linear-gradient(135deg,${{c.swatch[0]}} 45%,${{c.swatch[1]}} 45%)"></span>
    <span class="nm">${{c.id}} ${{c.name}}</span>
  </button>`).join('');
tabs.querySelectorAll('.tab').forEach((btn) => btn.addEventListener('click', () => {{ currentIdx = Number(btn.dataset.idx); renderMain(); }}));
document.getElementById('m-general').onclick = () => {{ if (currentMode !== 'general') {{ currentMode = 'general'; renderMain(); renderAllThumbs(); }} }};
document.getElementById('m-hero').onclick = () => {{ if (currentMode !== 'hero') {{ currentMode = 'hero'; renderMain(); renderAllThumbs(); }} }};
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
  <button id="bg-gen" class="on">General</button>
  <button id="bg-hero">Kaede Selected</button>
  <button id="bg-sw">Toggle Map</button>
</div>
<div id="fit"></div>
<script>
{RENDERER_JS_FILLED}
const A = getImgs();
const root = document.getElementById('fit');
let m = 'general', bg = 'diorama';
function fit() {{ root.style.transform = `scale(${{Math.min(window.innerWidth / 1920, window.innerHeight / 1080)}})`; }}
function show() {{
  root.innerHTML = renderScene('{c["id"]}', m, bg, A);
  document.getElementById('bg-gen').classList.toggle('on', m === 'general');
  document.getElementById('bg-hero').classList.toggle('on', m === 'hero');
  fit();
}}
document.getElementById('bg-gen').onclick = () => {{ m = 'general'; show(); }};
document.getElementById('bg-hero').onclick = () => {{ m = 'hero'; show(); }};
document.getElementById('bg-sw').onclick = () => {{ bg = bg === 'diorama' ? 'combat' : 'diorama'; show(); }};
window.addEventListener('resize', fit);
show();
</script>
</body>
</html>
"""
    with open(f"{ROOT}/{c['id']}-{c['slug']}.html", "w", encoding="utf-8") as f:
        f.write(standalone)

print("Built hud10 gallery.html (", len(GALLERY_HTML), "bytes ) + 10 standalone 1920x1080 mockups")
