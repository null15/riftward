#!/usr/bin/env python3
"""
Builds 10 radically distinct in-game HUD mockups for Riftward:
- docs/mockups/hud8/gallery.html  (interactive 10-concept showcase + live 2x5 visual grid for html_preview / html_render)
- docs/mockups/hud8/01-*.html .. 10-*.html  (standalone 1280x720 full-screen mockups with General / Hero Selected toggle)

All mockups use real Riftward Crossroads combat imagery, real hero portraits, real item icons, and real enemy icons.
"""
import os

ROOT = "/root/.t3/projects/openjam/docs/mockups/hud8"
ASSETS = f"{ROOT}/assets"

CONCEPTS = [
    {
        "id": "01",
        "slug": "riftlight-glass",
        "name": "Riftlight Glass",
        "tag": "Matches Camp v10",
        "swatch": ["#141122", "#cbbcff", "#4be2ff"],
        "layout": "Edge-only floating smoked glass · 100% open bottom-center",
        "material": "Smoked amethyst glass, luminous violet hairline rims, subtle scan-grain, glowing rift-cyan pips",
        "openness": "86% open",
    },
    {
        "id": "02",
        "slug": "shrine-lacquer",
        "name": "Shrine Lacquer",
        "tag": "Ukiyo-e / Washi",
        "swatch": ["#1c0b0d", "#d43b2c", "#efe4cd"],
        "layout": "Left hanging washi talismans · Top torii beam · Bottom-right lacquer box",
        "material": "Urushi black lacquer, kintsugi gold seams, fibrous rice-paper ofuda cards, crimson hankō seals",
        "openness": "84% open",
    },
    {
        "id": "03",
        "slug": "brass-astrolabe",
        "name": "Brass Astrolabe",
        "tag": "Arcane Clockwork",
        "swatch": ["#1b150e", "#d5b05f", "#14294a"],
        "layout": "Bottom-left circular radial hero wheel · Top celestial horizon arc · Right tray",
        "material": "Brushed antique brass, engraved degree rings, inlaid lapis-blue enamel wells, lens bezels",
        "openness": "85% open",
    },
    {
        "id": "04",
        "slug": "split-wing-minimal",
        "name": "Split-Wing Minimal",
        "tag": "93% Open Esports",
        "swatch": ["#0c1016", "#f4f6fa", "#34d399"],
        "layout": "Zero center bars · Bare circular ring portraits bottom-left · 4-corner micro chips",
        "material": "Shadow-backed frameless micro-HUD, crisp conic-gradient HP/Mana halos, razor-thin telemetry",
        "openness": "93% open",
    },
    {
        "id": "05",
        "slug": "vellum-chronicle",
        "name": "Vellum Chronicle",
        "tag": "Tactical Grimoire",
        "swatch": ["#e7d8b5", "#8f2022", "#3a2515"],
        "layout": "Unrolled top scroll ribbon · Bottom-left copper bookmarks · Bottom-right open folio",
        "material": "Fibrous deckle-edge parchment, hand-inked sepia rules, 3D crimson wax wave seal, tarnished copper clasps",
        "openness": "81% open",
    },
    {
        "id": "06",
        "slug": "obsidian-shards",
        "name": "Obsidian Shards",
        "tag": "Crystalline Dark",
        "swatch": ["#100e18", "#b45cff", "#38bdf8"],
        "layout": "3 split chamfered crystal islands bottom · Diagonal prow top-left · Slanted DPS bars",
        "material": "Volcanic faceted obsidian plates, 45° beveled crystal cuts, amethyst & glacial rift fracture light",
        "openness": "84% open",
    },
    {
        "id": "07",
        "slug": "left-rts-rail",
        "name": "Left RTS Sidebar",
        "tag": "Zero Bottom Occlusion",
        "swatch": ["#191e26", "#f59e0b", "#64748b"],
        "layout": "Full-height slim left command column · Top, bottom & right 100% open",
        "material": "Hammered dark gunmetal, machined bevel slots, warm forge-amber LED pips, tactile recessed keys",
        "openness": "82% open",
    },
    {
        "id": "08",
        "slug": "gothic-cathedral",
        "name": "Cathedral Iron",
        "tag": "Gothic Filigree",
        "swatch": ["#131018", "#cfa352", "#be1e3c"],
        "layout": "Top pointed-arch wave crest with ruby/gold vials · Slender arched hero altar bottom",
        "material": "Forged wrought iron, antique gold tracery, glowing liquid-glass vials, stained-glass rarity halos",
        "openness": "83% open",
    },
    {
        "id": "09",
        "slug": "oak-and-leather",
        "name": "Oak & Leather",
        "tag": "Tactile Satchel",
        "swatch": ["#3b2314", "#6b3e22", "#e8c488"],
        "layout": "Hanging wooden tavern sign top-left · Stitched leather adventurer belt & pouches bottom",
        "material": "Oiled walnut wood grain, dashed saddle-stitched leather straps, oxidized brass buckles & eyelets",
        "openness": "82% open",
    },
    {
        "id": "10",
        "slug": "neo-anime-slate",
        "name": "Neo-Anime Slate",
        "tag": "Arknights / HSR",
        "swatch": ["#141720", "#ff4b5c", "#f4f5f8"],
        "layout": "Skewed ceramic-titanium floating cards · Portrait busts breaking frame · Bold top-right wave",
        "material": "Matte titanium & frosted alabaster ceramic, dynamic -7° slant, vivid coral & electric-amber slashes",
        "openness": "85% open",
    },
]

# Hidden image bank using absolute file paths so html_preview / html_render inlines each asset exactly once!
IMG_BANK_ITEMS = [
    ("bg", f"{ASSETS}/bg-combat.webp"),
    ("kaede", f"{ASSETS}/kaede-head.webp"),
    ("kaedeBust", f"{ASSETS}/kaede-bust.webp"),
    ("juno", f"{ASSETS}/juno-head.webp"),
    ("orrin", f"{ASSETS}/orrin-head.webp"),
    ("lysa", f"{ASSETS}/lysa-head.webp"),
    ("brann", f"{ASSETS}/brann-head.webp"),
    ("hilde", f"{ASSETS}/hilde-head.webp"),
    ("aurel", f"{ASSETS}/aurel-head.webp"),
    ("iRift", f"{ASSETS}/item-riftblade.webp"),
    ("iEmber", f"{ASSETS}/item-ember-heart.webp"),
    ("iCrown", f"{ASSETS}/item-crown-of-the-crossroads.webp"),
    ("iBoots", f"{ASSETS}/item-windrunner-boots.webp"),
    ("iCodex", f"{ASSETS}/item-star-codex.webp"),
    ("iFrost", f"{ASSETS}/item-frostbrand.webp"),
    ("eKnight", f"{ASSETS}/enemy-rift-knight.webp"),
    ("eSlime", f"{ASSETS}/enemy-rift-slime.webp"),
    ("eWisp", f"{ASSETS}/enemy-wisp.webp"),
    ("eSwarm", f"{ASSETS}/enemy-swarmling.webp"),
]

IMG_BANK_HTML = '<div id="img-bank" style="display:none" aria-hidden="true">' + "".join(
    f'<img id="img-{k}" src="{p}" alt="">' for k, p in IMG_BANK_ITEMS
) + "</div>"

# Shared tactical CSS for the 1280x720 mockups (every single one of the 10 themes has bespoke geometry, materials & type!)
MOCKUPS_CSS = r"""
/* ===== SHARED 1280x720 SCENE CANVAS ===== */
.scene {
  position: relative;
  width: 1280px;
  height: 720px;
  overflow: hidden;
  user-select: none;
  font-family: 'Barlow', 'DejaVu Sans', system-ui, sans-serif;
  color: #f2f4f8;
  background: #0d1117;
  -webkit-font-smoothing: antialiased;
}
.scene .bg-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  filter: saturate(1.06) contrast(1.04);
}
.scene .bg-vignette {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.scene * { box-sizing: border-box; }
.num { font-variant-numeric: tabular-nums; }
.hero-tag-star {
  position: absolute;
  top: -5px;
  right: -5px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #fff4b8, #eab308 65%, #9a5b08);
  color: #1f1202;
  font-size: 11px;
  font-weight: 900;
  display: grid;
  place-items: center;
  box-shadow: 0 0 8px rgba(250, 204, 21, 0.9), 0 0 0 1.5px #18120a;
}
/* SVG procedural noise overlay helper */
.tex-noise::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0.14;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='120' height='120' filter='url(%23n)' opacity='0.9'/%3E%3C/svg%3E");
  mix-blend-mode: overlay;
  border-radius: inherit;
}
.tex-paper::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0.28;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='p'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.04 0.18' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='180' height='180' filter='url(%23p)' opacity='0.85'/%3E%3C/svg%3E");
  mix-blend-mode: multiply;
  border-radius: inherit;
}
.tex-wood::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0.32;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='80'%3E%3Cfilter id='w'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.015 0.22' numOctaves='3'/%3E%3C/filter%3E%3Crect width='220' height='80' filter='url(%23w)'/%3E%3C/svg%3E");
  mix-blend-mode: multiply;
  border-radius: inherit;
}

/* Rarity border colors */
.r-rare { border-color: #38bdf8 !important; }
.r-epic { border-color: #c084fc !important; }
.r-leg  { border-color: #f59e0b !important; }
.r-unc  { border-color: #4ade80 !important; }

/* =====================================================================
   01 · RIFTLIGHT FLOATING GLASS (Matches Camp v10 — 100% open center)
   ===================================================================== */
.s01 .bg-vignette {
  background: radial-gradient(ellipse at 50% 48%, transparent 56%, rgba(11, 8, 22, 0.56) 100%);
}
.s01 .g-plate {
  position: relative;
  background: linear-gradient(165deg, rgba(22, 18, 38, 0.84), rgba(11, 10, 22, 0.90));
  border: 1px solid rgba(203, 188, 255, 0.34);
  box-shadow: inset 0 1px 0 rgba(236, 228, 255, 0.22), inset 0 0 18px rgba(154, 122, 255, 0.12), 0 10px 28px rgba(4, 3, 12, 0.65);
  backdrop-filter: blur(8px);
}
.s01 .top-arc {
  position: absolute; top: 12px; left: 50%; transform: translateX(-50%);
  display: flex; align-items: center; gap: 14px; padding: 7px 18px;
  border-radius: 999px;
}
.s01 .top-arc::after {
  content: ""; position: absolute; left: 18%; right: 18%; top: -1px; height: 2px;
  background: linear-gradient(90deg, transparent, #d4c4ff, #5ce1ff, #d4c4ff, transparent);
}
.s01 .wave-num { font-size: 16px; font-weight: 700; letter-spacing: 0.04em; color: #f6f2ff; }
.s01 .wave-num b { color: #cbbcff; font-size: 19px; }
.s01 .pill-btn {
  padding: 5px 12px; border-radius: 999px; font-size: 12px; font-weight: 700;
  background: linear-gradient(180deg, rgba(164, 134, 255, 0.34), rgba(95, 72, 182, 0.44));
  border: 1px solid rgba(215, 200, 255, 0.55); color: #fff;
  box-shadow: 0 0 14px rgba(152, 118, 255, 0.45);
}
.s01 .spd { display: flex; gap: 4px; }
.s01 .spd span { font-size: 11px; font-weight: 700; padding: 3px 7px; border-radius: 999px; background: rgba(255,255,255,0.06); color: #a79ec7; }
.s01 .spd .on { background: rgba(92, 225, 255, 0.22); color: #9ff3ff; border: 1px solid rgba(92,225,255,0.5); }
.s01 .next-e { display: flex; align-items: center; gap: 6px; font-size: 11px; color: #bdb3df; border-left: 1px solid rgba(203,188,255,0.2); padding-left: 12px; }
.s01 .next-e img { width: 20px; height: 20px; border-radius: 50%; border: 1px solid rgba(203,188,255,0.4); }
.s01 .top-left {
  position: absolute; top: 14px; left: 16px; padding: 7px 14px; border-radius: 10px;
  display: flex; align-items: center; gap: 10px;
}
.s01 .top-right {
  position: absolute; top: 14px; right: 16px; padding: 7px 14px; border-radius: 10px;
  display: flex; align-items: center; gap: 14px; font-size: 13px; font-weight: 700;
}
.s01 .res-i { display: flex; align-items: center; gap: 5px; }
.s01 .dps-strip {
  position: absolute; top: 64px; right: 16px; width: 196px; padding: 9px 11px; border-radius: 10px;
}
.s01 .dps-row { display: flex; align-items: center; gap: 6px; margin-top: 5px; font-size: 11px; }
.s01 .dps-row img { width: 18px; height: 18px; border-radius: 4px; }
.s01 .dps-bar { flex: 1; height: 5px; background: rgba(255,255,255,0.08); border-radius: 3px; overflow: hidden; }
.s01 .dps-bar i { display: block; height: 100%; background: linear-gradient(90deg, #8b5cf6, #5ce1ff); }
.s01 .bot-left {
  position: absolute; bottom: 16px; left: 16px; padding: 10px 12px; border-radius: 14px;
  display: flex; align-items: center; gap: 10px;
}
.s01 .h-chip {
  position: relative; width: 58px; display: flex; flex-direction: column; align-items: center; gap: 4px;
  padding: 5px; border-radius: 10px; background: rgba(255,255,255,0.04); border: 1px solid rgba(203,188,255,0.24);
}
.s01 .h-chip.sel { border-color: #5ce1ff; box-shadow: 0 0 14px rgba(92,225,255,0.45); background: rgba(92,225,255,0.10); }
.s01 .h-chip img { width: 46px; height: 46px; border-radius: 8px; object-fit: cover; }
.s01 .mini-bar { width: 100%; height: 3px; border-radius: 2px; background: rgba(0,0,0,0.6); overflow: hidden; }
.s01 .mini-bar i { display: block; height: 100%; background: #4ade80; }
.s01 .mini-bar.mp i { background: #60a5fa; }
.s01 .bot-right {
  position: absolute; bottom: 16px; right: 16px; padding: 10px 12px; border-radius: 14px;
  display: flex; align-items: center; gap: 12px;
}
.s01 .tav-offer {
  display: flex; align-items: center; gap: 7px; padding: 5px 8px; border-radius: 9px;
  background: rgba(255,255,255,0.05); border: 1px solid rgba(203,188,255,0.2);
}
.s01 .tav-offer img { width: 34px; height: 34px; border-radius: 7px; object-fit: cover; }
.s01 .stash-grid { display: grid; grid-template-columns: repeat(3, 30px); gap: 4px; padding-left: 10px; border-left: 1px solid rgba(203,188,255,0.2); }
.s01 .st-slot { width: 30px; height: 30px; border-radius: 6px; background: rgba(0,0,0,0.42); border: 1px solid rgba(203,188,255,0.25); overflow: hidden; }
.s01 .st-slot img { width: 100%; height: 100%; object-fit: cover; }
.s01 .hero-glass {
  position: absolute; bottom: 16px; left: 50%; transform: translateX(-50%); width: 690px;
  padding: 12px 16px; border-radius: 16px; display: flex; gap: 14px; align-items: center;
}

/* =====================================================================
   02 · CRIMSON LACQUER & WASHI SHRINE (Ukiyo-e / Left Vertical Talismans)
   ===================================================================== */
.s02 { font-family: 'P052', 'Palatino Linotype', Georgia, serif; }
.s02 .bg-vignette {
  background: linear-gradient(90deg, rgba(16, 6, 7, 0.52) 0%, transparent 22%, transparent 82%, rgba(16, 6, 7, 0.36) 100%);
}
.s02 .urushi {
  position: relative;
  background: linear-gradient(168deg, #271012 0%, #130709 55%, #1d0a0c 100%);
  border: 1.5px solid #b88c46;
  box-shadow: inset 0 0 0 2px #4c1114, 0 8px 22px rgba(0, 0, 0, 0.72);
}
.s02 .washi {
  position: relative;
  background: linear-gradient(180deg, #f3ead4, #e3d3b1);
  color: #1f1410;
  border: 1.5px solid #8a231c;
  box-shadow: 0 5px 14px rgba(0,0,0,0.55);
}
.s02 .torii-top {
  position: absolute; top: 10px; left: 50%; transform: translateX(-50%);
  padding: 8px 28px 9px; border-radius: 2px 2px 10px 10px;
  display: flex; align-items: center; gap: 16px;
  border-top: 4px solid #c93326;
}
.s02 .torii-top::before, .s02 .torii-top::after {
  content: ""; position: absolute; top: -6px; width: 22px; height: 6px; background: #c93326;
  border-bottom: 1.5px solid #e5bd67;
}
.s02 .torii-top::before { left: -16px; transform: skewY(-10deg); }
.s02 .torii-top::after  { right: -16px; transform: skewY(10deg); }
.s02 .hanko {
  padding: 4px 10px; background: #b9241c; color: #fdf4e3; font-weight: 800; font-size: 12px;
  border: 1.5px solid #f0c97a; border-radius: 3px; letter-spacing: 0.06em;
  box-shadow: inset 0 0 0 1px rgba(255,255,255,0.22);
}
.s02 .left-ofuda {
  position: absolute; top: 68px; left: 16px; display: flex; flex-direction: column; gap: 10px;
}
.s02 .ofuda-card {
  width: 152px; padding: 6px 8px; border-radius: 3px; display: flex; align-items: center; gap: 8px;
  border-left: 5px solid #c42e23;
}
.s02 .ofuda-card img { width: 42px; height: 42px; border-radius: 2px; border: 1.5px solid #2b1812; object-fit: cover; }
.s02 .res-lacquer {
  position: absolute; top: 14px; right: 16px; padding: 7px 14px; border-radius: 3px;
  display: flex; align-items: center; gap: 14px; font-size: 13px; font-weight: 700; color: #f6e7c8;
}
.s02 .dps-scroll {
  position: absolute; top: 66px; right: 16px; width: 174px; padding: 8px 10px; border-radius: 2px;
  border-top: 4px solid #221010; border-bottom: 4px solid #221010;
}
.s02 .teabox {
  position: absolute; bottom: 16px; right: 16px; padding: 10px 14px; border-radius: 4px;
  display: flex; align-items: center; gap: 12px;
}
.s02 .lacq-offer {
  display: flex; align-items: center; gap: 7px; padding: 5px 8px;
  background: linear-gradient(180deg, #f3e8d0, #dfd0b0); color: #20120c;
  border: 1px solid #a97c38; border-radius: 2px;
}
.s02 .lacq-offer img { width: 34px; height: 34px; border: 1px solid #401a16; object-fit: cover; }
.s02 .hero-shrine {
  position: absolute; bottom: 16px; left: 186px; right: 16px; height: 152px; padding: 12px 16px;
  border-radius: 4px; display: flex; align-items: center; gap: 16px;
  border-top: 3px solid #c93326;
}

/* =====================================================================
   03 · SUNFORGED BRASS ASTROLABE (Circular Bottom-Left Radial Hub)
   ===================================================================== */
.s03 { font-family: 'C059', 'Palatino Linotype', Georgia, serif; }
.s03 .bg-vignette {
  background: radial-gradient(circle at 12% 88%, rgba(16, 12, 7, 0.58) 0%, transparent 45%);
}
.s03 .brass {
  position: relative;
  background: linear-gradient(145deg, #2b2114 0%, #17120c 55%, #231a10 100%);
  border: 2px solid #c8a052;
  box-shadow: inset 0 1px 0 rgba(255, 232, 168, 0.45), inset 0 0 16px rgba(200, 160, 82, 0.16), 0 10px 26px rgba(0,0,0,0.72);
}
.s03 .lapis {
  background: radial-gradient(circle at 30% 25%, #1d3966, #0d1b33 78%);
  border: 1.5px solid #d4ae5e;
}
.s03 .astro-top {
  position: absolute; top: 0; left: 50%; transform: translateX(-50%);
  width: 590px; height: 58px; padding: 0 32px 4px;
  border-radius: 0 0 295px 295px / 0 0 58px 58px; border-top: none;
  display: flex; align-items: center; justify-content: center; gap: 16px;
}
.s03 .astro-res {
  position: absolute; top: 12px; right: 16px; padding: 6px 14px; border-radius: 22px;
  display: flex; gap: 13px; align-items: center; font-size: 13px; font-weight: 700; color: #f6e4ba;
}
.s03 .astro-wheel {
  position: absolute; bottom: 16px; left: 18px; width: 224px; height: 224px; border-radius: 50%;
  background: radial-gradient(circle at center, #132544 0%, #18130c 60%, #2a2013 100%);
  border: 3px solid #d5ae5e;
  box-shadow: inset 0 0 0 5px #19130c, inset 0 0 0 6.5px rgba(213, 174, 94, 0.55), 0 12px 30px rgba(0,0,0,0.78);
}
.s03 .astro-core {
  position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%);
  width: 78px; height: 78px; border-radius: 50%; display: flex; flex-direction: column;
  align-items: center; justify-content: center; text-align: center;
  background: radial-gradient(circle at 35% 30%, #2b548f, #11223d);
  border: 2px solid #e6c373; box-shadow: 0 0 16px rgba(213, 174, 94, 0.45);
}
.s03 .orbit-h {
  position: absolute; width: 54px; height: 54px; border-radius: 50%; padding: 2px;
  background: linear-gradient(135deg, #f3d78e, #8a6423);
  box-shadow: 0 4px 12px rgba(0,0,0,0.7);
}
.s03 .orbit-h img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; border: 2px solid #132544; }
.s03 .orbit-lv {
  position: absolute; bottom: -5px; left: 50%; transform: translateX(-50%);
  padding: 0 5px; font-size: 10px; font-weight: 800; background: #132544; color: #f6db96;
  border: 1px solid #d5ae5e; border-radius: 8px;
}
.s03 .brass-tray {
  position: absolute; bottom: 16px; right: 16px; padding: 10px 14px; border-radius: 12px;
  display: flex; align-items: center; gap: 12px;
}
.s03 .brass-dps {
  position: absolute; top: 62px; right: 16px; width: 188px; padding: 9px 11px; border-radius: 10px;
}
.s03 .hero-astro {
  position: absolute; bottom: 16px; left: 256px; right: 16px; height: 156px; padding: 12px 16px;
  border-radius: 14px; display: flex; align-items: center; gap: 16px;
}

/* =====================================================================
   04 · SPLIT-WING ULTRA-MINIMALIST (93% Open Battlefield — Frameless!)
   ===================================================================== */
.s04 { font-family: 'URW Gothic', 'DejaVu Sans', sans-serif; }
.s04 .bg-vignette {
  background: radial-gradient(ellipse at 50% 50%, transparent 68%, rgba(6, 9, 14, 0.42) 100%);
}
.s04 .chip {
  background: rgba(9, 12, 18, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.14);
  backdrop-filter: blur(6px);
  border-radius: 8px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.45);
}
.s04 .tl-micro {
  position: absolute; top: 14px; left: 16px; padding: 6px 12px;
  display: flex; align-items: center; gap: 12px; font-size: 12px;
}
.s04 .tr-micro {
  position: absolute; top: 14px; right: 16px; display: flex; flex-direction: column; align-items: flex-end; gap: 6px;
}
.s04 .tr-bar { padding: 6px 12px; display: flex; align-items: center; gap: 12px; font-size: 12px; font-weight: 700; }
.s04 .dps-micro { padding: 5px 10px; display: flex; align-items: center; gap: 10px; font-size: 11px; color: #cbd5e1; }
.s04 .bl-rings {
  position: absolute; bottom: 18px; left: 20px; display: flex; align-items: flex-end; gap: 12px;
}
.s04 .ring-unit {
  position: relative; width: 58px; height: 58px; border-radius: 50%; padding: 3.5px;
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.72);
}
.s04 .ring-unit img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; border: 2px solid #0b0e14; }
.s04 .ring-tag {
  position: absolute; bottom: -6px; left: 50%; transform: translateX(-50%);
  padding: 1px 6px; border-radius: 99px; background: #0c1018; border: 1px solid rgba(255,255,255,0.22);
  font-size: 10px; font-weight: 700; white-space: nowrap;
}
.s04 .br-slim {
  position: absolute; bottom: 18px; right: 18px; padding: 6px 10px;
  display: flex; align-items: center; gap: 8px;
}
.s04 .mini-tav { display: flex; align-items: center; gap: 5px; padding: 3px 6px; border-radius: 6px; background: rgba(255,255,255,0.06); font-size: 11px; }
.s04 .mini-tav img { width: 26px; height: 26px; border-radius: 50%; object-fit: cover; }
.s04 .hero-min {
  position: absolute; bottom: 18px; left: 50%; transform: translateX(-50%);
  padding: 10px 14px; display: flex; align-items: center; gap: 14px; width: 610px;
}

/* =====================================================================
   05 · ILLUMINATED VELLUM CHRONICLE (Parchment Grimoire + Wax Seal)
   ===================================================================== */
.s05 { font-family: 'URW Bookman', 'P052', Georgia, serif; }
.s05 .bg-vignette {
  background: radial-gradient(ellipse at 50% 45%, transparent 58%, rgba(28, 18, 9, 0.45) 100%);
}
.s05 .vellum {
  position: relative;
  background: linear-gradient(160deg, #f3e7c9 0%, #e5d2a7 52%, #d4bc8c 100%);
  color: #2c1a0e;
  border: 2px solid #6b4827;
  box-shadow: inset 0 0 0 3px rgba(107, 72, 39, 0.24), inset 0 0 24px rgba(118, 76, 32, 0.28), 0 9px 24px rgba(14, 8, 3, 0.68);
}
.s05 .ink-well {
  background: linear-gradient(180deg, #2a1c12, #1b110a);
  color: #f6e7c8;
  border: 1px solid #967042;
  border-radius: 4px;
}
.s05 .scroll-top {
  position: absolute; top: 10px; left: 50%; transform: translateX(-50%);
  padding: 7px 26px; border-radius: 4px; display: flex; align-items: center; gap: 16px;
}
.s05 .scroll-top::before, .s05 .scroll-top::after {
  content: ""; position: absolute; top: -4px; bottom: -4px; width: 10px; border-radius: 5px;
  background: linear-gradient(90deg, #5a381d, #b5854b, #472a14);
  border: 1px solid #2b180b;
}
.s05 .scroll-top::before { left: -7px; }
.s05 .scroll-top::after  { right: -7px; }
.s05 .wax-seal {
  width: 46px; height: 46px; border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #d43c3c, #8c1619 72%, #590b0d);
  color: #fde9c6; font-size: 10px; font-weight: 900; text-align: center; line-height: 1.1;
  display: grid; place-items: center; border: 2px dashed rgba(255, 220, 175, 0.45);
  box-shadow: 0 3px 10px rgba(0,0,0,0.55), inset 0 2px 4px rgba(255,190,190,0.35);
}
.s05 .res-vellum {
  position: absolute; top: 12px; right: 16px; padding: 6px 12px; border-radius: 4px;
  display: flex; gap: 11px; align-items: center; font-size: 12px; font-weight: 800;
}
.s05 .dps-vellum {
  position: absolute; top: 64px; right: 16px; width: 192px; padding: 8px 10px; border-radius: 4px;
}
.s05 .bl-bookmarks {
  position: absolute; bottom: 14px; left: 16px; display: flex; gap: 8px; align-items: flex-end;
}
.s05 .bm-card {
  position: relative; width: 68px; padding: 6px 5px 8px; border-radius: 4px 4px 2px 2px;
  display: flex; flex-direction: column; align-items: center; gap: 4px;
  border-top: 4px solid #8f2022;
}
.s05 .bm-card img { width: 52px; height: 52px; border-radius: 3px; border: 1.5px solid #59391f; object-fit: cover; }
.s05 .br-folio {
  position: absolute; bottom: 14px; right: 16px; width: 490px; padding: 10px 14px; border-radius: 5px;
  display: grid; grid-template-columns: 1fr 1px 168px; gap: 12px; align-items: center;
}
.s05 .hero-folio {
  position: absolute; bottom: 14px; left: 50%; transform: translateX(-50%); width: 720px;
  padding: 12px 16px; border-radius: 6px; display: flex; gap: 14px; align-items: center;
}

/* =====================================================================
   06 · OBSIDIAN & RIFT-CRYSTAL SHARDS (Chamfered Polygon Facets)
   ===================================================================== */
.s06 { font-family: 'Nimbus Sans Narrow', 'DejaVu Sans Condensed', sans-serif; }
.s06 .bg-vignette {
  background: radial-gradient(ellipse at 50% 50%, transparent 55%, rgba(10, 6, 22, 0.56) 100%);
}
.s06 .shard {
  position: relative;
  background: linear-gradient(148deg, #1b162a 0%, #0d0b16 58%, #161126 100%);
  clip-path: polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px);
  box-shadow: inset 0 0 0 1.5px rgba(180, 92, 255, 0.65);
}
.s06 .shard-wrap {
  filter: drop-shadow(0 0 1.2px #a855f7) drop-shadow(0 8px 18px rgba(0, 0, 0, 0.78));
}
.s06 .prow-tl {
  position: absolute; top: 14px; left: 16px;
}
.s06 .prow-inner {
  padding: 9px 22px 9px 16px; display: flex; align-items: center; gap: 14px;
  clip-path: polygon(0 0, 100% 0, calc(100% - 18px) 100%, 0 100%);
  background: linear-gradient(120deg, #211338, #0f0d1b 75%);
  border-left: 4px solid #38bdf8;
}
.s06 .res-tr {
  position: absolute; top: 14px; right: 16px;
}
.s06 .res-tr-in {
  padding: 8px 16px 8px 22px; display: flex; align-items: center; gap: 13px; font-size: 13px; font-weight: 700;
  clip-path: polygon(16px 0, 100% 0, 100% 100%, 0 100%);
  background: linear-gradient(240deg, #1d1533, #0d0b17 80%);
  border-right: 4px solid #b45cff;
}
.s06 .dps-shards {
  position: absolute; top: 66px; right: 16px; width: 186px; display: flex; flex-direction: column; gap: 5px;
}
.s06 .dps-bar-sh {
  padding: 5px 10px 5px 14px; display: flex; align-items: center; gap: 7px; font-size: 12px;
  clip-path: polygon(10px 0, 100% 0, 100% 100%, 0 100%);
  background: rgba(15, 12, 26, 0.88); border-right: 3px solid #38bdf8;
}
.s06 .bot-islands {
  position: absolute; bottom: 14px; left: 50%; transform: translateX(-50%);
  display: flex; align-items: flex-end; gap: 14px;
}
.s06 .isl { padding: 10px 14px; }
.s06 .hex-p {
  width: 50px; height: 54px; overflow: hidden;
  clip-path: polygon(50% 0%, 100% 22%, 100% 78%, 50% 100%, 0% 78%, 0% 22%);
  background: #a855f7; padding: 2px;
}
.s06 .hex-p img {
  width: 100%; height: 100%; object-fit: cover;
  clip-path: polygon(50% 0%, 100% 22%, 100% 78%, 50% 100%, 0% 78%, 0% 22%);
}
.s06 .hero-shard {
  position: absolute; bottom: 14px; left: 50%; transform: translateX(-50%); width: 700px;
}

/* =====================================================================
   07 · LEFT-COMMAND RTS VERTICAL SIDEBAR (Zero Bottom Occlusion!)
   ===================================================================== */
.s07 { font-family: 'Barlow', 'DejaVu Sans', sans-serif; }
.s07 .bg-vignette {
  background: linear-gradient(90deg, rgba(10, 13, 18, 0.65) 0%, transparent 26%);
}
.s07 .sidebar {
  position: absolute; top: 0; left: 0; bottom: 0; width: 234px; padding: 12px;
  background: linear-gradient(180deg, #1d222b 0%, #13171e 50%, #191e26 100%);
  border-right: 2px solid #454f61;
  box-shadow: inset -1px 0 0 rgba(255,255,255,0.08), 8px 0 28px rgba(0, 0, 0, 0.72);
  display: flex; flex-direction: column; gap: 9px;
}
.s07 .rail-box {
  background: rgba(8, 10, 14, 0.68); border: 1px solid #343d4c; border-radius: 6px; padding: 8px 9px;
  box-shadow: inset 0 2px 6px rgba(0,0,0,0.65);
}
.s07 .sec-h {
  font-size: 10px; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase;
  color: #f59e0b; display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;
}
.s07 .res-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; font-size: 12px; font-weight: 700; }
.s07 .res-cell { background: rgba(255,255,255,0.04); padding: 4px 7px; border-radius: 4px; display: flex; justify-content: space-between; border-left: 2px solid #f59e0b; }
.s07 .sq-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.s07 .sq-u {
  position: relative; display: flex; align-items: center; gap: 6px; padding: 4px 5px;
  background: rgba(255,255,255,0.04); border: 1px solid #3b4454; border-radius: 5px;
}
.s07 .sq-u img { width: 28px; height: 28px; border-radius: 4px; object-fit: cover; flex: none; }
.s07 .tav-row { display: flex; align-items: center; gap: 7px; padding: 4px 6px; background: rgba(255,255,255,0.035); border: 1px solid #303846; border-radius: 5px; margin-top: 4px; }
.s07 .tav-row img { width: 28px; height: 28px; border-radius: 4px; object-fit: cover; }
.s07 .tr-dps {
  position: absolute; top: 14px; right: 16px; width: 192px; padding: 8px 10px;
  background: rgba(18, 22, 30, 0.86); border: 1px solid #454f61; border-top: 2px solid #f59e0b; border-radius: 6px;
}
.s07 .hero-side {
  position: absolute; top: 14px; left: 248px; width: 274px; padding: 12px;
  background: linear-gradient(180deg, rgba(25, 30, 39, 0.94), rgba(15, 18, 24, 0.96));
  border: 1px solid #f59e0b; border-radius: 8px; box-shadow: 0 12px 30px rgba(0,0,0,0.75);
}

/* =====================================================================
   08 · GILDED CATHEDRAL STAINED-IRON (Gothic Pointed Arches & Vials)
   ===================================================================== */
.s08 { font-family: 'P052', 'C059', Georgia, serif; }
.s08 .bg-vignette {
  background: radial-gradient(ellipse at 50% 48%, transparent 50%, rgba(10, 6, 14, 0.65) 100%);
}
.s08 .iron {
  position: relative;
  background: linear-gradient(180deg, #1e1924 0%, #100d14 60%, #17121c 100%);
  border: 1.5px solid #c99d4a;
  box-shadow: inset 0 0 0 2px #09070c, inset 0 0 14px rgba(201, 157, 74, 0.14), 0 10px 28px rgba(0,0,0,0.82);
}
.s08 .cathedral-top {
  position: absolute; top: 8px; left: 50%; transform: translateX(-50%);
  display: flex; align-items: center; gap: 14px;
}
.s08 .vial {
  width: 52px; height: 52px; border-radius: 50%; position: relative; overflow: hidden;
  border: 2.5px solid #d5ab57; background: #140c12;
  box-shadow: inset 0 4px 10px rgba(0,0,0,0.85), 0 4px 14px rgba(0,0,0,0.75);
  display: grid; place-items: center;
}
.s08 .vial-fill { position: absolute; left: 0; right: 0; bottom: 0; }
.s08 .vial span { position: relative; z-index: 2; font-size: 13px; font-weight: 800; text-shadow: 0 1px 4px #000; }
.s08 .arch-crest {
  padding: 8px 26px 9px; border-radius: 26px 26px 6px 6px; text-align: center;
  display: flex; align-items: center; gap: 14px;
}
.s08 .goth-dps {
  position: absolute; top: 14px; right: 16px; width: 186px; padding: 9px 11px;
  border-radius: 16px 16px 4px 4px;
}
.s08 .altar-bot {
  position: absolute; bottom: 12px; left: 50%; transform: translateX(-50%);
  padding: 10px 18px 10px; border-radius: 18px 18px 4px 4px;
  display: flex; align-items: flex-end; gap: 16px;
}
.s08 .niche {
  position: relative; width: 62px; padding: 4px 4px 6px; text-align: center;
  border-radius: 31px 31px 4px 4px; border: 1.5px solid #b88e42;
  background: linear-gradient(180deg, rgba(190, 30, 60, 0.32), rgba(16, 12, 20, 0.92));
}
.s08 .niche.blue { background: linear-gradient(180deg, rgba(56, 130, 246, 0.34), rgba(16, 12, 20, 0.92)); }
.s08 .niche.purp { background: linear-gradient(180deg, rgba(168, 85, 247, 0.34), rgba(16, 12, 20, 0.92)); }
.s08 .niche.emr  { background: linear-gradient(180deg, rgba(16, 185, 129, 0.34), rgba(16, 12, 20, 0.92)); }
.s08 .niche img { width: 50px; height: 54px; border-radius: 25px 25px 3px 3px; object-fit: cover; border: 1px solid rgba(255,220,145,0.45); }
.s08 .hero-altar {
  position: absolute; bottom: 12px; left: 50%; transform: translateX(-50%); width: 700px;
  padding: 12px 18px; border-radius: 24px 24px 6px 6px; display: flex; gap: 16px; align-items: center;
}

/* =====================================================================
   09 · ALCHEMIST'S OAK & STITCHED LEATHER (Warm Cozy RPG Satchel)
   ===================================================================== */
.s09 { font-family: 'URW Bookman', 'DejaVu Serif', Georgia, serif; }
.s09 .bg-vignette {
  background: radial-gradient(ellipse at 50% 45%, transparent 56%, rgba(22, 13, 6, 0.48) 100%);
}
.s09 .oak {
  position: relative;
  background: linear-gradient(180deg, #52331f 0%, #3a2213 55%, #2b180d 100%);
  border: 2px solid #8c6239;
  box-shadow: inset 0 1px 0 rgba(255, 224, 178, 0.25), 0 8px 22px rgba(0,0,0,0.72);
}
.s09 .leather {
  position: relative;
  background: linear-gradient(165deg, #633920 0%, #452513 60%, #341a0d 100%);
  border: 2px solid #2b1509;
  outline: 1.5px dashed rgba(236, 204, 158, 0.48);
  outline-offset: -5px;
  box-shadow: inset 0 2px 6px rgba(255, 210, 155, 0.16), 0 8px 20px rgba(0,0,0,0.72);
}
.s09 .tav-sign {
  position: absolute; top: 14px; left: 18px; padding: 9px 18px; border-radius: 6px;
  display: flex; align-items: center; gap: 14px;
}
.s09 .tav-sign::before, .s09 .tav-sign::after {
  content: ""; position: absolute; top: -14px; width: 4px; height: 15px; background: #261b14; border: 1px solid #8a735b;
}
.s09 .tav-sign::before { left: 26px; }
.s09 .tav-sign::after  { right: 26px; }
.s09 .oak-res {
  position: absolute; top: 14px; right: 16px; padding: 7px 14px; border-radius: 8px;
  display: flex; align-items: center; gap: 12px; font-size: 13px; font-weight: 700; color: #f8e5c0;
}
.s09 .oak-dps {
  position: absolute; top: 68px; right: 16px; width: 194px; padding: 9px 11px; border-radius: 8px;
}
.s09 .belt {
  position: absolute; bottom: 12px; left: 22px; right: 22px; height: 112px;
  display: flex; align-items: flex-end; justify-content: space-between; gap: 14px;
}
.s09 .belt::before {
  content: ""; position: absolute; left: 36px; right: 36px; bottom: 26px; height: 22px; z-index: 0;
  background: linear-gradient(180deg, #4b2915, #2f180b); border-top: 2px solid #80522c; border-bottom: 2px solid #1d0e06;
  box-shadow: 0 5px 14px rgba(0,0,0,0.65);
}
.s09 .pouch { position: relative; z-index: 2; padding: 11px 15px; border-radius: 10px 10px 18px 18px; }
.s09 .hero-oak {
  position: absolute; bottom: 14px; left: 50%; transform: translateX(-50%); width: 710px;
  padding: 14px 18px; border-radius: 12px; display: flex; gap: 16px; align-items: center; z-index: 4;
}

/* =====================================================================
   10 · NEO-ANIME TACTICAL SLATE (Arknights / HSR Skewed Ceramic-Titanium)
   ===================================================================== */
.s10 { font-family: 'Nimbus Sans Narrow', 'URW Gothic', 'DejaVu Sans', sans-serif; }
.s10 .bg-vignette {
  background: linear-gradient(180deg, rgba(10, 12, 18, 0.35) 0%, transparent 18%, transparent 78%, rgba(10, 12, 18, 0.45) 100%);
}
.s10 .skew-box { transform: skewX(-8deg); }
.s10 .unskew   { transform: skewX(8deg); }
.s10 .ti-dark {
  background: linear-gradient(135deg, rgba(20, 24, 34, 0.92), rgba(12, 15, 22, 0.96));
  border-left: 4px solid #ff4b5c;
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.65);
}
.s10 .ceramic {
  background: linear-gradient(135deg, #f8f9fc, #e4e8f0);
  color: #121621;
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.52);
}
.s10 .neo-tr {
  position: absolute; top: 14px; right: 20px; display: flex; align-items: stretch; gap: 8px;
}
.s10 .neo-wave {
  padding: 6px 18px; display: flex; align-items: center; gap: 12px; border-left: 4px solid #f5b027;
}
.s10 .neo-big { font-size: 32px; font-weight: 900; line-height: 1; color: #f5b027; letter-spacing: -0.02em; }
.s10 .neo-tl {
  position: absolute; top: 14px; left: 22px; padding: 6px 16px; display: flex; align-items: center; gap: 12px;
}
.s10 .neo-dps {
  position: absolute; top: 82px; right: 22px; width: 184px; padding: 7px 11px;
  background: rgba(15, 18, 27, 0.84); border-right: 3px solid #ff4b5c;
}
.s10 .neo-squad {
  position: absolute; bottom: 16px; left: 24px; display: flex; align-items: flex-end; gap: 10px;
}
.s10 .pop-card {
  position: relative; width: 92px; height: 86px; padding: 6px 8px;
  display: flex; flex-direction: column; justify-content: flex-end;
  border-bottom: 3px solid #f5b027;
}
.s10 .pop-card.active { border-bottom-color: #ff4b5c; background: linear-gradient(145deg, #fff, #eceef5); color: #121621; }
.s10 .pop-img {
  position: absolute; top: -24px; left: 50%; transform: translateX(-50%) skewX(8deg);
  width: 64px; height: 64px; border-radius: 6px; object-fit: cover;
  box-shadow: 0 6px 14px rgba(0,0,0,0.65); border: 2px solid #f8f9fc;
}
.s10 .neo-br {
  position: absolute; bottom: 16px; right: 24px; padding: 9px 16px; display: flex; align-items: center; gap: 12px;
  border-left: 4px solid #38bdf8;
}
.s10 .hero-neo {
  position: absolute; bottom: 16px; left: 28px; width: 690px; padding: 14px 20px 14px 148px;
  border-left: 5px solid #ff4b5c;
}
.s10 .hero-neo-bust {
  position: absolute; left: 10px; bottom: 0; width: 126px; height: 174px; object-fit: cover; object-position: top;
  transform: skewX(8deg); filter: drop-shadow(0 6px 18px rgba(0,0,0,0.75));
  border-radius: 8px 8px 0 0;
}
"""

# JavaScript builder that renders ANY of the 10 mockups (in General or Hero Selected mode) using the shared image bank!
RENDERER_JS = r"""
const CONCEPTS = __CONCEPTS_JSON__;

function getImgs() {
  const keys = ['bg','kaede','kaedeBust','juno','orrin','lysa','brann','hilde','aurel',
    'iRift','iEmber','iCrown','iBoots','iCodex','iFrost','eKnight','eSlime','eWisp','eSwarm'];
  const map = {};
  for (const k of keys) {
    const el = document.getElementById('img-' + k);
    map[k] = el ? el.src : '';
  }
  return map;
}

const SQUAD = [
  { id: 'kaede', name: 'Kaede', lv: 5, hp: 92, mp: 84, star: true, dps: '4.8k', pct: 100, col: '#f59e0b', niche: '' },
  { id: 'juno',  name: 'Juno',  lv: 4, hp: 100, mp: 62, star: false, dps: '3.1k', pct: 65, col: '#38bdf8', niche: 'blue' },
  { id: 'orrin', name: 'Orrin', lv: 3, hp: 88, mp: 95, star: false, dps: '1.9k', pct: 40, col: '#c084fc', niche: 'purp' },
  { id: 'lysa',  name: 'Lysa',  lv: 3, hp: 100, mp: 48, star: false, dps: '1.4k', pct: 29, col: '#34d399', niche: 'emr' },
];

const OFFERS = [
  { id: 'brann', name: 'Brann', role: 'STR · Heavy', cost: 50, col: '#f87171' },
  { id: 'hilde', name: 'Hilde', role: 'STR · Light', cost: 65, col: '#fbbf24' },
  { id: 'aurel', name: 'Aurel', role: 'INT · Cel.',  cost: 95, col: '#60a5fa' },
];

const STASH = [
  { img: 'iRift', cls: 'r-rare' },
  { img: 'iEmber', cls: 'r-epic' },
  { img: 'iCrown', cls: 'r-leg' },
  { img: 'iBoots', cls: 'r-unc' },
  null, null,
];

function kaedeDetailsHtml(A, theme) {
  const light = theme === 'vellum';
  const ink = light ? '#2c1a0e' : '#f4f6fb';
  const sub = light ? '#6b4a2b' : '#a8b0c6';
  const pillBg = light ? 'rgba(60,34,14,0.12)' : 'rgba(255,255,255,0.08)';
  const accent = theme === 'shrine' ? '#e5534b' : theme === 'brass' ? '#e6c373' : theme === 'cathedral' ? '#d5ab57' : theme === 'neo' ? '#ff4b5c' : theme === 'obsidian' ? '#38bdf8' : '#cbbcff';
  return `
    <div style="position:relative;flex:none;width:88px;height:112px;border-radius:8px;overflow:hidden;border:2px solid ${accent};box-shadow:0 4px 14px rgba(0,0,0,0.55)">
      <img src="${A.kaedeBust}" style="width:100%;height:100%;object-fit:cover;object-position:top">
      <div style="position:absolute;bottom:0;left:0;right:0;padding:2px 6px;background:rgba(0,0,0,0.72);font-size:10px;font-weight:800;color:${accent};text-align:center">LV 5 · AGI</div>
    </div>
    <div style="flex:1;min-width:0">
      <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px">
        <div style="font-size:18px;font-weight:800;color:${ink}">Kaede <span style="font-size:11px;font-weight:600;color:${sub}">Blade of the Wind</span></div>
        <div style="display:flex;gap:6px;font-size:11px;font-weight:700">
          <span style="padding:3px 9px;border-radius:5px;background:${accent};color:#100c14">★ Pick Talent</span>
          <span style="padding:3px 9px;border-radius:5px;background:${pillBg};color:${ink}">Train 45g</span>
          <span style="padding:3px 9px;border-radius:5px;background:${pillBg};color:${ink}">Move [M]</span>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin-top:8px;font-size:11px">
        <div style="padding:4px 7px;border-radius:5px;background:${pillBg}"><div style="font-size:9px;color:${sub}">DMG</div><b class="num" style="font-size:13px;color:${ink}">118</b></div>
        <div style="padding:4px 7px;border-radius:5px;background:${pillBg}"><div style="font-size:9px;color:${sub}">SPD</div><b class="num" style="font-size:13px;color:${ink}">1.65/s</b></div>
        <div style="padding:4px 7px;border-radius:5px;background:${pillBg}"><div style="font-size:9px;color:${sub}">CRIT</div><b class="num" style="font-size:13px;color:${ink}">28%</b></div>
        <div style="padding:4px 7px;border-radius:5px;background:${pillBg}"><div style="font-size:9px;color:${sub}">RANGE</div><b class="num" style="font-size:13px;color:${ink}">4.2</b></div>
        <div style="padding:4px 7px;border-radius:5px;background:${pillBg}"><div style="font-size:9px;color:${sub}">MANA</div><b class="num" style="font-size:13px;color:#60a5fa">84/100</b></div>
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:8px">
        <div style="display:flex;gap:5px">
          <span style="font-size:10px;padding:3px 7px;border-radius:4px;background:${pillBg};color:${ink};border:1px solid rgba(255,255,255,0.16)">T1 Gale Step</span>
          <span style="font-size:10px;padding:3px 7px;border-radius:4px;background:rgba(245,158,11,0.22);color:#fbbf24;border:1px solid #f59e0b;font-weight:700">★ T2 Ready</span>
          <span style="font-size:10px;padding:3px 7px;border-radius:4px;background:${pillBg};color:${sub}">T3 Lv8</span>
          <span style="font-size:10px;padding:3px 7px;border-radius:4px;background:${pillBg};color:${sub}">T4 Lv12</span>
        </div>
        <div style="display:flex;gap:4px">
          ${['iRift','iEmber','iBoots'].map((k,i)=>`<img src="${A[k]}" style="width:28px;height:28px;border-radius:5px;border:1.5px solid ${i===0?'#38bdf8':i===1?'#c084fc':'#4ade80'}">`).join('')}
          ${[0,1,2].map(()=>`<span style="width:28px;height:28px;border-radius:5px;background:rgba(0,0,0,0.35);border:1px dashed rgba(255,255,255,0.2)"></span>`).join('')}
        </div>
      </div>
    </div>`;
}

function renderScene(id, mode, A) {
  const heroMode = mode === 'hero';

  // ===== 01 · RIFTLIGHT FLOATING GLASS =====
  if (id === '01') return `
    <div class="scene s01">
      <img class="bg-img" src="${A.bg}" alt="">
      <div class="bg-vignette"></div>
      <div class="g-plate tex-noise top-left">
        <span style="width:8px;height:8px;border-radius:50%;background:#5ce1ff;box-shadow:0 0 10px #5ce1ff"></span>
        <div>
          <div style="font-size:13px;font-weight:700;line-height:1.1">The Crossroads</div>
          <div style="font-size:10px;color:#b2a6d8">Adventure I · Rift Elite</div>
        </div>
      </div>
      <div class="g-plate tex-noise top-arc">
        <span class="wave-num num">Wave <b>5</b>/25</span>
        <span class="pill-btn">⏸ Live</span>
        <div class="spd"><span>1×</span><span class="on">2×</span><span>3×</span></div>
        <div class="next-e">
          <img src="${A.eKnight}"><span>Now: Elite</span>
          <img src="${A.eSlime}" style="margin-left:4px"><span class="num">W6 · 18</span>
        </div>
      </div>
      <div class="g-plate tex-noise top-right num">
        <span class="res-i" style="color:#fcd34d">● 142</span>
        <span class="res-i" style="color:#fb7185">♥ 18/20</span>
        <span class="res-i" style="color:#c4b5fd">◆ 24</span>
        <span class="res-i" style="color:#6ee7b7">⚑ 4/5</span>
        <span class="res-i" style="color:#93c5fd">✦ 2/5</span>
        <span style="padding:2px 6px;border-radius:5px;background:rgba(255,255,255,0.08);font-size:11px">☰</span>
      </div>
      <div class="g-plate tex-noise dps-strip">
        <div style="display:flex;justify-content:space-between;font-size:10px;color:#c4b5fd;font-weight:700;letter-spacing:0.06em"><span>DAMAGE · W5</span><span class="num">11.2k</span></div>
        ${SQUAD.map(u=>`<div class="dps-row"><img src="${A[u.id]}"><span style="width:40px;font-weight:600">${u.name}</span><div class="dps-bar"><i style="width:${u.pct}%"></i></div><span class="num" style="width:28px;text-align:right;color:#d6ceef">${u.dps}</span></div>`).join('')}
      </div>
      ${heroMode ? `
        <div class="g-plate tex-noise hero-glass">${kaedeDetailsHtml(A, 'glass')}</div>
      ` : `
        <div class="g-plate tex-noise bot-left">
          <div style="padding:6px 9px;border-radius:10px;background:rgba(255,255,255,0.04);border:1px solid rgba(203,188,255,0.2);text-align:center">
            <div style="font-size:18px;line-height:1">⚒</div>
            <div style="font-size:9px;color:#a79ec7;margin-top:3px">Builder</div>
            <div style="font-size:9px;color:#5ce1ff;font-weight:700">[F] Idle</div>
          </div>
          ${SQUAD.map((u,idx)=>`
            <div class="h-chip ${idx===0?'sel':''}">
              ${u.star?'<span class="hero-tag-star">★</span>':''}
              <img src="${A[u.id]}">
              <div style="font-size:10px;font-weight:700;line-height:1">${u.name} <span style="color:#b7a9e6">${u.lv}</span></div>
              <div class="mini-bar"><i style="width:${u.hp}%"></i></div>
              <div class="mini-bar mp"><i style="width:${u.mp}%"></i></div>
            </div>`).join('')}
        </div>
        <div class="g-plate tex-noise bot-right">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-size:10px;color:#c4b5fd;font-weight:700">
              <span>TAVERN [T]</span>
              <span style="display:flex;gap:5px"><span style="padding:1px 6px;border-radius:4px;background:rgba(255,255,255,0.08)">↻ 5g</span><span style="padding:1px 6px;border-radius:4px;background:rgba(255,255,255,0.08)">Lock</span></span>
            </div>
            <div style="display:flex;gap:6px">
              ${OFFERS.map(o=>`
                <div class="tav-offer">
                  <img src="${A[o.id]}">
                  <div>
                    <div style="font-size:11px;font-weight:700;line-height:1.1">${o.name}</div>
                    <div style="font-size:9px;color:${o.col}">${o.role}</div>
                    <div class="num" style="font-size:10px;color:#fcd34d;font-weight:700">${o.cost}g</div>
                  </div>
                </div>`).join('')}
            </div>
          </div>
          <div>
            <div style="display:flex;justify-content:space-between;font-size:10px;color:#c4b5fd;font-weight:700;margin-bottom:5px;padding-left:10px"><span>STASH</span><span style="color:#5ce1ff">Merge ✓</span></div>
            <div class="stash-grid">
              ${STASH.map(s=>`<div class="st-slot ${s?s.cls:''}">${s?`<img src="${A[s.img]}">`:''}</div>`).join('')}
            </div>
          </div>
        </div>
      `}
    </div>`;

  // ===== 02 · CRIMSON LACQUER & WASHI SHRINE =====
  if (id === '02') return `
    <div class="scene s02">
      <img class="bg-img" src="${A.bg}" alt="">
      <div class="bg-vignette"></div>
      <div class="urushi tex-noise torii-top">
        <div style="text-align:left">
          <div style="font-size:10px;color:#e5bd67;letter-spacing:0.12em">CROSSROADS · ADV I</div>
          <div class="num" style="font-size:18px;font-weight:800;color:#fcf2df">Wave 5 <span style="font-size:12px;color:#c8a47c">/ 25</span></div>
        </div>
        <span class="hanko">⚔ 2× SPEED</span>
        <div style="display:flex;align-items:center;gap:6px;font-size:11px;color:#e8d3b0;border-left:1px solid rgba(229,189,103,0.3);padding-left:12px">
          <img src="${A.eKnight}" style="width:22px;height:22px;border-radius:3px;border:1px solid #d49d4b">
          <div><div style="font-weight:700">Rift Knight</div><div style="font-size:10px;color:#bda27e">Next: 18 Slime</div></div>
        </div>
      </div>
      <div class="urushi tex-noise res-lacquer num">
        <span style="color:#f5c85b">● 142g</span>
        <span style="color:#f0655b">♥ 18/20</span>
        <span style="color:#d6b2ff">◆ 24</span>
        <span style="color:#8cd99e">⚑ 4/5</span>
        <span style="color:#e5bd67">✦ 2/5</span>
      </div>
      <div class="left-ofuda">
        <div class="urushi tex-noise" style="width:154px;padding:6px 10px;border-radius:3px;display:flex;justify-content:space-between;align-items:center;font-size:11px;color:#f5deb0">
          <span>⚒ Builder · Idle</span><span style="color:#e5bd67;font-weight:700">[F]</span>
        </div>
        ${SQUAD.map((u,idx)=>`
          <div class="washi tex-paper ofuda-card" style="${idx===0?'border-left-color:#d49d35;transform:translateX(6px)':''}">
            ${u.star?'<span class="hero-tag-star">★</span>':''}
            <img src="${A[u.id]}">
            <div style="flex:1;min-width:0">
              <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:800"><span>${u.name}</span><span style="color:#8a231c">Lv${u.lv}</span></div>
              <div style="height:4px;background:rgba(40,20,10,0.18);margin-top:4px;border-radius:1px"><i style="display:block;height:100%;width:${u.hp}%;background:#9e2a22"></i></div>
              <div style="height:3px;background:rgba(40,20,10,0.16);margin-top:2px;border-radius:1px"><i style="display:block;height:100%;width:${u.mp}%;background:#265b8c"></i></div>
            </div>
          </div>`).join('')}
      </div>
      <div class="washi tex-paper dps-scroll">
        <div style="display:flex;justify-content:space-between;font-size:10px;font-weight:900;color:#8a231c;border-bottom:1.5px solid rgba(138,35,28,0.38);padding-bottom:3px;letter-spacing:0.06em"><span>✦ DAMAGE · W5</span><span class="num">11.2k</span></div>
        ${SQUAD.map(u=>`<div style="display:flex;align-items:center;gap:6px;margin-top:5px;font-size:11px;font-weight:700"><span style="width:40px">${u.name}</span><div style="flex:1;height:5px;background:rgba(30,15,10,0.16)"><i style="display:block;height:100%;width:${u.pct}%;background:#a8241c"></i></div><span class="num" style="width:28px;text-align:right">${u.dps}</span></div>`).join('')}
      </div>
      ${heroMode ? `
        <div class="urushi tex-noise hero-shrine">${kaedeDetailsHtml(A, 'shrine')}</div>
      ` : `
        <div class="urushi tex-noise teabox">
          <div>
            <div style="display:flex;justify-content:space-between;font-size:10px;color:#e5bd67;font-weight:700;margin-bottom:6px;letter-spacing:0.1em"><span>◈ SHRINE TAVERN</span><span>↻ 5g · Lock</span></div>
            <div style="display:flex;gap:7px">
              ${OFFERS.map(o=>`
                <div class="lacq-offer tex-paper">
                  <img src="${A[o.id]}">
                  <div>
                    <div style="font-size:11px;font-weight:800">${o.name}</div>
                    <div style="font-size:9px;color:#6e3a2c">${o.role}</div>
                    <div class="num" style="font-size:11px;font-weight:900;color:#9c221b">${o.cost}g</div>
                  </div>
                </div>`).join('')}
            </div>
          </div>
          <div style="padding-left:12px;border-left:1px solid rgba(229,189,103,0.35)">
            <div style="display:flex;justify-content:space-between;font-size:10px;color:#e5bd67;font-weight:700;margin-bottom:5px;letter-spacing:0.06em"><span>STASH</span><span style="color:#f59e0b">MERGE ✓</span></div>
            <div style="display:grid;grid-template-columns:repeat(3,30px);gap:4px">
              ${STASH.map(s=>`<div style="width:30px;height:30px;background:#0e0506;border:1.5px solid #9e7738;overflow:hidden" class="${s?s.cls:''}">${s?`<img src="${A[s.img]}" style="width:100%;height:100%;object-fit:cover">`:''}</div>`).join('')}
            </div>
          </div>
        </div>
      `}
    </div>`;

  // ===== 03 · SUNFORGED BRASS ASTROLABE =====
  if (id === '03') {
    const orbitPos = [
      { left: 85, top: 8 },
      { left: 158, top: 82 },
      { left: 85, top: 156 },
      { left: 10, top: 82 },
    ];
    return `
    <div class="scene s03">
      <img class="bg-img" src="${A.bg}" alt="">
      <div class="bg-vignette"></div>
      <div class="brass tex-noise astro-top">
        <span style="font-size:11px;color:#e6c373;letter-spacing:0.1em">THE CROSSROADS</span>
        <span style="width:5px;height:5px;transform:rotate(45deg);background:#e6c373"></span>
        <span class="num" style="font-size:17px;font-weight:800;color:#fff4d6">WAVE V <span style="font-size:12px;color:#bfa168">/ XXV</span></span>
        <span class="lapis" style="padding:3px 11px;border-radius:99px;font-size:11px;font-weight:700;color:#fae5a5">⏸ 2× · Elite</span>
        <img src="${A.eKnight}" style="width:22px;height:22px;border-radius:50%;border:1.5px solid #d5ae5e">
      </div>
      <div class="brass tex-noise astro-res num">
        <span style="color:#fde08d">☀ 142g</span>
        <span style="color:#f87171">♥ 18</span>
        <span style="color:#93c5fd">◈ 24</span>
        <span style="color:#a7f3d0">⚑ 4/5</span>
        <span style="color:#e6c373">✦ 2/5</span>
      </div>
      <div class="brass tex-noise brass-dps">
        <div style="display:flex;justify-content:space-between;font-size:10px;color:#e6c373;font-weight:700;letter-spacing:0.08em"><span>CHRONOMETER DPS</span><span class="num">11.2k</span></div>
        ${SQUAD.map(u=>`<div style="display:flex;align-items:center;gap:6px;margin-top:5px;font-size:11px"><span style="width:40px;color:#f6e8c8">${u.name}</span><div style="flex:1;height:5px;background:#0d1a30;border:1px solid rgba(213,174,94,0.4);border-radius:3px"><i style="display:block;height:100%;width:${u.pct}%;background:linear-gradient(90deg,#b88936,#fde08d)"></i></div><span class="num" style="width:28px;text-align:right;color:#e6c373">${u.dps}</span></div>`).join('')}
      </div>
      <div class="astro-wheel">
        <svg viewBox="0 0 224 224" style="position:absolute;inset:0;width:100%;height:100%;opacity:0.45;pointer-events:none">
          <circle cx="112" cy="112" r="88" fill="none" stroke="#e6c373" stroke-width="1" stroke-dasharray="3 6"/>
          <circle cx="112" cy="112" r="56" fill="none" stroke="#e6c373" stroke-width="1"/>
          <line x1="112" y1="10" x2="112" y2="214" stroke="#e6c373" stroke-width="0.6"/>
          <line x1="10" y1="112" x2="214" y2="112" stroke="#e6c373" stroke-width="0.6"/>
        </svg>
        <div class="astro-core">
          <div style="font-size:17px;line-height:1;color:#fde08d">⚒</div>
          <div style="font-size:10px;font-weight:800;color:#fff4d6;margin-top:2px">BUILDER</div>
          <div style="font-size:9px;color:#93c5fd">Idle [F]</div>
        </div>
        ${SQUAD.map((u,idx)=>`
          <div class="orbit-h" style="left:${orbitPos[idx].left}px;top:${orbitPos[idx].top}px">
            ${u.star?'<span class="hero-tag-star">★</span>':''}
            <img src="${A[u.id]}">
            <span class="orbit-lv">Lv${u.lv}</span>
          </div>`).join('')}
      </div>
      ${heroMode ? `
        <div class="brass tex-noise hero-astro">${kaedeDetailsHtml(A, 'brass')}</div>
      ` : `
        <div class="brass tex-noise brass-tray">
          <div>
            <div style="display:flex;justify-content:space-between;font-size:10px;color:#e6c373;font-weight:700;letter-spacing:0.08em;margin-bottom:6px"><span>TAVERN SPECIMENS</span><span>↻ 5g · Lock</span></div>
            <div style="display:flex;gap:7px">
              ${OFFERS.map(o=>`
                <div class="lapis" style="display:flex;align-items:center;gap:7px;padding:5px 8px;border-radius:8px">
                  <img src="${A[o.id]}" style="width:34px;height:34px;border-radius:50%;border:1.5px solid #e6c373;object-fit:cover">
                  <div>
                    <div style="font-size:11px;font-weight:700;color:#fff5db">${o.name}</div>
                    <div style="font-size:9px;color:#93c5fd">${o.role}</div>
                    <div class="num" style="font-size:10px;font-weight:800;color:#fde08d">${o.cost}g</div>
                  </div>
                </div>`).join('')}
            </div>
          </div>
          <div style="padding-left:12px;border-left:1px solid rgba(213,174,94,0.35)">
            <div style="display:flex;justify-content:space-between;font-size:10px;color:#e6c373;font-weight:700;margin-bottom:5px"><span>RELICS</span><span style="color:#93c5fd">Fuse</span></div>
            <div style="display:grid;grid-template-columns:repeat(3,30px);gap:4px">
              ${STASH.map(s=>`<div style="width:30px;height:30px;border-radius:50%;background:#0e1c36;border:1.5px solid #c8a052;overflow:hidden" class="${s?s.cls:''}">${s?`<img src="${A[s.img]}" style="width:100%;height:100%;object-fit:cover">`:''}</div>`).join('')}
            </div>
          </div>
        </div>
      `}
    </div>`;
  }

  // ===== 04 · SPLIT-WING ULTRA-MINIMALIST (93% Open Battlefield!) =====
  if (id === '04') return `
    <div class="scene s04">
      <img class="bg-img" src="${A.bg}" alt="">
      <div class="bg-vignette"></div>
      <div class="chip tl-micro">
        <span class="num" style="font-weight:800;font-size:14px;color:#fff">W5<span style="color:#64748b;font-weight:500">/25</span></span>
        <span style="width:1px;height:14px;background:rgba(255,255,255,0.16)"></span>
        <img src="${A.eKnight}" style="width:18px;height:18px;border-radius:50%">
        <span style="color:#cbd5e1">Elite</span>
        <span style="padding:2px 8px;border-radius:5px;background:#10b981;color:#052e16;font-weight:800;font-size:11px">2× ▶</span>
        <span style="color:#94a3b8;font-size:11px">Next W6 · 18</span>
      </div>
      <div class="tr-micro">
        <div class="chip tr-bar num">
          <span style="color:#facc15">142g</span>
          <span style="color:#fb7185">♥18</span>
          <span style="color:#c084fc">◆24</span>
          <span style="color:#34d399">4/5</span>
          <span style="color:#94a3b8">☰</span>
        </div>
        <div class="chip dps-micro num">
          <span style="color:#94a3b8">DPS</span>
          <span style="color:#fbbf24">Kae 4.8k</span>
          <span style="color:#38bdf8">Jun 3.1k</span>
          <span style="color:#c084fc">Orr 1.9k</span>
        </div>
      </div>
      <div class="bl-rings">
        <div class="chip" style="width:42px;height:42px;border-radius:50%;display:grid;place-items:center;font-size:16px;margin-bottom:4px" title="Builder">⚒</div>
        ${SQUAD.map((u,idx)=>`
          <div class="ring-unit" style="background:conic-gradient(${u.col} ${u.hp*3.6}deg, rgba(255,255,255,0.14) 0deg);${idx===0?'transform:scale(1.12);margin-bottom:4px':''}">
            ${u.star?'<span class="hero-tag-star">★</span>':''}
            <img src="${A[u.id]}">
            <span class="ring-tag">${u.name} <span style="color:${u.col}">${u.lv}</span></span>
          </div>`).join('')}
      </div>
      ${heroMode ? `
        <div class="chip hero-min">${kaedeDetailsHtml(A, 'min')}</div>
      ` : `
        <div class="chip br-slim">
          <span style="font-size:10px;color:#94a3b8;font-weight:700;padding-right:4px">DRAFT</span>
          ${OFFERS.map(o=>`<div class="mini-tav"><img src="${A[o.id]}"><span><b>${o.name}</b> <span class="num" style="color:#facc15">${o.cost}</span></span></div>`).join('')}
          <span style="padding:3px 6px;border-radius:5px;background:rgba(255,255,255,0.08);font-size:11px">↻5</span>
          <span style="width:1px;height:20px;background:rgba(255,255,255,0.16);margin:0 2px"></span>
          ${STASH.slice(0,4).map(s=>`<img src="${A[s.img]}" class="${s.cls}" style="width:24px;height:24px;border-radius:5px;border:1.5px solid">`).join('')}
        </div>
      `}
    </div>`;

  // ===== 05 · ILLUMINATED VELLUM CHRONICLE =====
  if (id === '05') return `
    <div class="scene s05">
      <img class="bg-img" src="${A.bg}" alt="">
      <div class="bg-vignette"></div>
      <div class="vellum tex-paper scroll-top">
        <div>
          <div style="font-size:9px;letter-spacing:0.12em;color:#734b24;font-weight:700">CHRONICLE OF THE CROSSROADS</div>
          <div class="num" style="font-size:17px;font-weight:900">Chapter V <span style="font-size:12px;font-weight:600;color:#6c4c2e">of XXV · Rift Elite</span></div>
        </div>
        <div class="wax-seal">2×<br>PLAY</div>
        <div style="display:flex;align-items:center;gap:6px;font-size:11px;border-left:1.5px solid rgba(107,72,39,0.35);padding-left:12px">
          <img src="${A.eSlime}" style="width:22px;height:22px;border-radius:3px;border:1px solid #6b4827">
          <div><b>Next Wave</b><div style="font-size:10px;color:#6b4827">12 Slime · 6 Wisp</div></div>
        </div>
      </div>
      <div class="vellum tex-paper res-vellum num">
        <span class="ink-well" style="padding:3px 8px;color:#fcd34d">142 Gold</span>
        <span class="ink-well" style="padding:3px 8px;color:#fda4af">♥ 18</span>
        <span class="ink-well" style="padding:3px 8px;color:#d8b4fe">◆ 24</span>
        <span class="ink-well" style="padding:3px 8px;color:#86efac">⚑ 4/5</span>
      </div>
      <div class="vellum tex-paper dps-vellum">
        <div style="display:flex;justify-content:space-between;font-size:10px;font-weight:900;color:#7c241d;border-bottom:1.5px double #8a643c;padding-bottom:3px"><span>BATTLE LEDGER</span><span class="num">11.2k</span></div>
        ${SQUAD.map(u=>`<div style="display:flex;align-items:center;gap:6px;margin-top:5px;font-size:11px;font-weight:700"><span style="width:42px">${u.name}</span><div style="flex:1;height:5px;background:rgba(58,37,21,0.18);border-radius:2px"><i style="display:block;height:100%;width:${u.pct}%;background:#8f2022"></i></div><span class="num" style="width:28px;text-align:right">${u.dps}</span></div>`).join('')}
      </div>
      <div class="bl-bookmarks">
        <div class="ink-well" style="padding:8px 10px;text-align:center;font-size:10px">
          <div style="font-size:16px">⚒</div>
          <div style="font-weight:700;margin-top:2px">Builder</div>
          <div style="color:#d6b27c">Idle [F]</div>
        </div>
        ${SQUAD.map((u,idx)=>`
          <div class="vellum tex-paper bm-card" style="${idx===0?'border-top-color:#c28725;transform:translateY(-6px)':''}">
            ${u.star?'<span class="hero-tag-star">★</span>':''}
            <img src="${A[u.id]}">
            <div style="font-size:11px;font-weight:900;line-height:1">${u.name}</div>
            <div style="font-size:9px;color:#7c241d;font-weight:700">Lv ${u.lv}</div>
          </div>`).join('')}
      </div>
      ${heroMode ? `
        <div class="vellum tex-paper hero-folio">${kaedeDetailsHtml(A, 'vellum')}</div>
      ` : `
        <div class="vellum tex-paper br-folio">
          <div>
            <div style="display:flex;justify-content:space-between;font-size:10px;font-weight:900;color:#7c241d;margin-bottom:6px"><span>TAVERN ROSTER</span><span>↻ 5g · Lock</span></div>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px">
              ${OFFERS.map(o=>`
                <div class="ink-well" style="padding:5px;text-align:center">
                  <img src="${A[o.id]}" style="width:36px;height:36px;border-radius:3px;border:1px solid #b58d55;object-fit:cover">
                  <div style="font-size:10px;font-weight:700;margin-top:2px">${o.name}</div>
                  <div class="num" style="font-size:10px;color:#fcd34d;font-weight:700">${o.cost}g</div>
                </div>`).join('')}
            </div>
          </div>
          <div style="height:80%;background:rgba(107,72,39,0.45)"></div>
          <div>
            <div style="display:flex;justify-content:space-between;font-size:10px;font-weight:900;color:#7c241d;margin-bottom:5px"><span>SATCHEL</span><span>Merge ✓</span></div>
            <div style="display:grid;grid-template-columns:repeat(3,34px);gap:5px;justify-content:center">
              ${STASH.map(s=>`<div class="ink-well ${s?s.cls:''}" style="width:34px;height:34px;overflow:hidden">${s?`<img src="${A[s.img]}" style="width:100%;height:100%;object-fit:cover">`:''}</div>`).join('')}
            </div>
          </div>
        </div>
      `}
    </div>`;

  // ===== 06 · OBSIDIAN & RIFT-CRYSTAL SHARDS =====
  if (id === '06') return `
    <div class="scene s06">
      <img class="bg-img" src="${A.bg}" alt="">
      <div class="bg-vignette"></div>
      <div class="prow-tl shard-wrap">
        <div class="prow-inner tex-noise">
          <div>
            <div style="font-size:10px;color:#38bdf8;letter-spacing:0.14em;font-weight:700">RIFT BREACH · CROSSROADS</div>
            <div class="num" style="font-size:20px;font-weight:900;letter-spacing:0.04em">WAVE 05 <span style="color:#7c6ba6;font-size:13px">/ 25</span></div>
          </div>
          <span style="padding:4px 12px;background:linear-gradient(90deg,#9333ea,#38bdf8);color:#fff;font-size:12px;font-weight:800;clip-path:polygon(6px 0,100% 0,calc(100% - 6px) 100%,0 100%)">2× LIVE</span>
          <div style="display:flex;align-items:center;gap:5px;font-size:11px;color:#cbd5e1">
            <img src="${A.eKnight}" style="width:22px;height:22px;clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%)">
            <span>ELITE</span>
          </div>
        </div>
      </div>
      <div class="res-tr shard-wrap">
        <div class="res-tr-in tex-noise num">
          <span style="color:#fbbf24">◈ 142</span>
          <span style="color:#fb7185">♦ 18/20</span>
          <span style="color:#c084fc">✦ 24</span>
          <span style="color:#38bdf8">⚑ 4/5</span>
          <span style="color:#a78bfa">☰</span>
        </div>
      </div>
      <div class="dps-shards">
        ${SQUAD.map(u=>`
          <div class="dps-bar-sh" style="border-right-color:${u.col}">
            <img src="${A[u.id]}" style="width:18px;height:18px;border-radius:2px">
            <span style="font-weight:700;width:36px">${u.name}</span>
            <div style="flex:1;height:5px;background:rgba(255,255,255,0.08)"><i style="display:block;height:100%;width:${u.pct}%;background:${u.col}"></i></div>
            <span class="num" style="font-weight:700;color:#e2e8f0">${u.dps}</span>
          </div>`).join('')}
      </div>
      ${heroMode ? `
        <div class="hero-shard shard-wrap">
          <div class="shard tex-noise" style="padding:14px 18px;display:flex;gap:14px;align-items:center">${kaedeDetailsHtml(A, 'obsidian')}</div>
        </div>
      ` : `
        <div class="bot-islands">
          <div class="shard-wrap">
            <div class="shard isl tex-noise" style="text-align:center;width:104px">
              <div style="font-size:20px;color:#38bdf8">⚒</div>
              <div style="font-size:11px;font-weight:800;letter-spacing:0.06em">BUILDER</div>
              <div style="font-size:10px;color:#a78bfa">IDLE · [F]</div>
            </div>
          </div>
          <div class="shard-wrap">
            <div class="shard isl tex-noise" style="display:flex;align-items:center;gap:14px">
              <div style="display:flex;gap:8px">
                ${SQUAD.map(u=>`
                  <div style="position:relative;text-align:center">
                    ${u.star?'<span class="hero-tag-star">★</span>':''}
                    <div class="hex-p" style="background:${u.col}"><img src="${A[u.id]}"></div>
                    <div style="font-size:10px;font-weight:800;margin-top:2px">${u.name} <span style="color:${u.col}">${u.lv}</span></div>
                  </div>`).join('')}
              </div>
              <div style="width:1px;height:60px;background:linear-gradient(180deg,transparent,#a855f7,transparent)"></div>
              <div>
                <div style="display:flex;justify-content:space-between;font-size:10px;color:#38bdf8;font-weight:800;margin-bottom:5px;letter-spacing:0.08em"><span>TAVERN SHARDS</span><span>↻ 5g</span></div>
                <div style="display:flex;gap:6px">
                  ${OFFERS.map(o=>`
                    <div style="display:flex;align-items:center;gap:6px;padding:4px 7px;background:rgba(168,85,247,0.12);border:1px solid rgba(168,85,247,0.4)">
                      <img src="${A[o.id]}" style="width:30px;height:30px;object-fit:cover">
                      <div><div style="font-size:11px;font-weight:800">${o.name}</div><div class="num" style="font-size:10px;color:#fbbf24">${o.cost}g</div></div>
                    </div>`).join('')}
                </div>
              </div>
            </div>
          </div>
          <div class="shard-wrap">
            <div class="shard isl tex-noise">
              <div style="font-size:10px;color:#c084fc;font-weight:800;margin-bottom:5px;display:flex;justify-content:space-between"><span>PRISMS</span><span style="color:#38bdf8">MERGE</span></div>
              <div style="display:grid;grid-template-columns:repeat(3,28px);gap:4px">
                ${STASH.map(s=>`<div style="width:28px;height:28px;background:#0a0812;border:1.5px solid #6b21a8;overflow:hidden" class="${s?s.cls:''}">${s?`<img src="${A[s.img]}" style="width:100%;height:100%;object-fit:cover">`:''}</div>`).join('')}
              </div>
            </div>
          </div>
        </div>
      `}
    </div>`;

  // ===== 07 · LEFT-COMMAND RTS VERTICAL SIDEBAR =====
  if (id === '07') return `
    <div class="scene s07">
      <img class="bg-img" src="${A.bg}" alt="">
      <div class="bg-vignette"></div>
      <div class="sidebar tex-noise">
        <div class="rail-box" style="border-left:3px solid #f59e0b">
          <div style="display:flex;justify-content:space-between;align-items:baseline">
            <span style="font-size:13px;font-weight:800">The Crossroads</span>
            <span style="font-size:10px;color:#94a3b8">ADV I</span>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px">
            <span class="num" style="font-size:18px;font-weight:900;color:#fff">W5 <span style="font-size:12px;color:#94a3b8">/ 25</span></span>
            <span style="padding:3px 9px;border-radius:4px;background:#f59e0b;color:#1c1204;font-size:11px;font-weight:900">⏸ 2×</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px;margin-top:6px;font-size:10px;color:#cbd5e1;padding-top:5px;border-top:1px solid #2b3240">
            <img src="${A.eKnight}" style="width:18px;height:18px;border-radius:3px"><span>Rift Knight</span>
            <span style="margin-left:auto;color:#94a3b8">W6: 18</span>
          </div>
        </div>
        <div class="rail-box">
          <div class="sec-h"><span>RESOURCES</span><span>☰</span></div>
          <div class="res-grid num">
            <div class="res-cell" style="border-left-color:#fbbf24"><span style="color:#94a3b8">Gold</span><span style="color:#fde047">142</span></div>
            <div class="res-cell" style="border-left-color:#fb7185"><span style="color:#94a3b8">Ward</span><span style="color:#fda4af">18/20</span></div>
            <div class="res-cell" style="border-left-color:#c084fc"><span style="color:#94a3b8">Rift</span><span style="color:#d8b4fe">24</span></div>
            <div class="res-cell" style="border-left-color:#34d399"><span style="color:#94a3b8">Cmd</span><span style="color:#6ee7b7">4/5</span></div>
          </div>
        </div>
        <div class="rail-box">
          <div class="sec-h"><span>FIELD SQUAD</span><span style="color:#94a3b8">⚒ Idle</span></div>
          <div class="sq-grid">
            ${SQUAD.map((u,idx)=>`
              <div class="sq-u" style="${idx===0?'border-color:#f59e0b;background:rgba(245,158,11,0.12)':''}">
                ${u.star?'<span class="hero-tag-star" style="width:14px;height:14px;font-size:9px">★</span>':''}
                <img src="${A[u.id]}">
                <div style="min-width:0;flex:1">
                  <div style="font-size:11px;font-weight:700;line-height:1.1">${u.name}</div>
                  <div style="font-size:9px;color:#f59e0b;font-weight:700">Lv ${u.lv}</div>
                  <div style="height:3px;background:#090b10;margin-top:2px"><i style="display:block;height:100%;width:${u.hp}%;background:#22c55e"></i></div>
                </div>
              </div>`).join('')}
          </div>
        </div>
        <div class="rail-box">
          <div class="sec-h"><span>TAVERN [T]</span><span>↻ 5g · Lock</span></div>
          ${OFFERS.map(o=>`
            <div class="tav-row">
              <img src="${A[o.id]}">
              <div style="flex:1"><div style="font-size:11px;font-weight:700">${o.name}</div><div style="font-size:9px;color:#94a3b8">${o.role}</div></div>
              <span class="num" style="font-size:11px;font-weight:800;color:#fbbf24">${o.cost}g</span>
            </div>`).join('')}
        </div>
        <div class="rail-box" style="margin-top:auto">
          <div class="sec-h"><span>ARMOURY STASH</span><span style="color:#38bdf8">Merge ✓</span></div>
          <div style="display:grid;grid-template-columns:repeat(6,1fr);gap:4px">
            ${STASH.map(s=>`<div style="aspect-ratio:1;background:#0a0d12;border:1px solid #3c4657;border-radius:4px;overflow:hidden" class="${s?s.cls:''}">${s?`<img src="${A[s.img]}" style="width:100%;height:100%;object-fit:cover">`:''}</div>`).join('')}
          </div>
        </div>
      </div>
      <div class="tr-dps tex-noise">
        <div style="display:flex;justify-content:space-between;font-size:10px;font-weight:800;color:#f59e0b"><span>DAMAGE · W5</span><span class="num">11.2k</span></div>
        ${SQUAD.map(u=>`<div style="display:flex;align-items:center;gap:6px;margin-top:4px;font-size:11px"><span style="width:38px">${u.name}</span><div style="flex:1;height:4px;background:#0c0f15"><i style="display:block;height:100%;width:${u.pct}%;background:#f59e0b"></i></div><span class="num" style="width:28px;text-align:right;color:#cbd5e1">${u.dps}</span></div>`).join('')}
      </div>
      ${heroMode ? `
        <div class="hero-side tex-noise">
          <div style="display:flex;gap:10px;align-items:center">
            <img src="${A.kaedeBust}" style="width:66px;height:86px;border-radius:6px;object-fit:cover;object-position:top;border:1.5px solid #f59e0b">
            <div>
              <div style="font-size:16px;font-weight:800">Kaede <span style="color:#f59e0b;font-size:12px">Lv5</span></div>
              <div style="font-size:10px;color:#94a3b8">Blade of the Wind · AGI</div>
              <div style="display:flex;gap:5px;margin-top:7px;font-size:10px;font-weight:700">
                <span style="padding:3px 7px;border-radius:4px;background:#f59e0b;color:#140d02">★ Talent</span>
                <span style="padding:3px 7px;border-radius:4px;background:#262e3d">Train 45g</span>
              </div>
            </div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin-top:10px;font-size:11px">
            <div style="background:#0c0f15;padding:5px;border-radius:4px"><div style="font-size:9px;color:#94a3b8">DMG</div><b class="num">118</b></div>
            <div style="background:#0c0f15;padding:5px;border-radius:4px"><div style="font-size:9px;color:#94a3b8">SPD</div><b class="num">1.65</b></div>
            <div style="background:#0c0f15;padding:5px;border-radius:4px"><div style="font-size:9px;color:#94a3b8">CRIT</div><b class="num">28%</b></div>
          </div>
          <div style="display:flex;gap:4px;margin-top:9px">
            ${['iRift','iEmber','iBoots'].map((k,i)=>`<img src="${A[k]}" style="width:30px;height:30px;border-radius:4px;border:1.5px solid ${i===0?'#38bdf8':i===1?'#c084fc':'#4ade80'}">`).join('')}
            ${[0,1,2].map(()=>`<span style="width:30px;height:30px;border-radius:4px;background:#0a0d12;border:1px dashed #3b4454"></span>`).join('')}
          </div>
        </div>
      ` : ''}
    </div>`;

  // ===== 08 · GILDED CATHEDRAL STAINED-IRON =====
  if (id === '08') return `
    <div class="scene s08">
      <img class="bg-img" src="${A.bg}" alt="">
      <div class="bg-vignette"></div>
      <div class="cathedral-top">
        <div class="vial" title="Ward Lives">
          <div class="vial-fill" style="height:86%;background:linear-gradient(180deg,#e11d48,#881337)"></div>
          <span class="num">18</span>
        </div>
        <div class="iron tex-noise arch-crest">
          <div>
            <div style="font-size:9px;color:#d5ab57;letter-spacing:0.14em">THE CROSSROADS · I</div>
            <div class="num" style="font-size:18px;font-weight:800;color:#fff6e2">Wave V <span style="font-size:12px;color:#a896b8">of XXV</span></div>
          </div>
          <span style="padding:4px 12px;border-radius:14px 14px 3px 3px;background:linear-gradient(180deg,#9f1239,#580a20);border:1px solid #e2b862;font-size:11px;font-weight:800;color:#fff2d6">⚔ 2×</span>
          <div style="display:flex;align-items:center;gap:6px;font-size:11px;color:#d6c7b2">
            <img src="${A.eKnight}" style="width:22px;height:22px;border-radius:11px 11px 2px 2px;border:1px solid #d5ab57">
            <span>Rift Knight</span>
          </div>
        </div>
        <div class="vial" title="Gold">
          <div class="vial-fill" style="height:74%;background:linear-gradient(180deg,#f59e0b,#92400e)"></div>
          <span class="num">142</span>
        </div>
      </div>
      <div class="iron tex-noise goth-dps">
        <div style="display:flex;justify-content:space-between;font-size:10px;color:#d5ab57;letter-spacing:0.08em;font-weight:700"><span>RECKONING</span><span class="num">◆24 · ⚑4/5</span></div>
        ${SQUAD.map(u=>`<div style="display:flex;align-items:center;gap:6px;margin-top:5px;font-size:11px"><span style="width:40px;color:#efe5d0">${u.name}</span><div style="flex:1;height:5px;background:#0a070d;border:1px solid rgba(201,157,74,0.38)"><i style="display:block;height:100%;width:${u.pct}%;background:linear-gradient(90deg,#9f1239,#e2b862)"></i></div><span class="num" style="width:28px;text-align:right;color:#d5ab57">${u.dps}</span></div>`).join('')}
      </div>
      ${heroMode ? `
        <div class="iron tex-noise hero-altar">${kaedeDetailsHtml(A, 'cathedral')}</div>
      ` : `
        <div class="iron tex-noise altar-bot">
          <div style="text-align:center;padding:4px 8px">
            <div style="font-size:19px;color:#d5ab57">⚒</div>
            <div style="font-size:10px;color:#d6c7b2;margin-top:2px">Builder</div>
            <div style="font-size:9px;color:#93c5fd">Idle</div>
          </div>
          <div style="display:flex;gap:8px">
            ${SQUAD.map(u=>`
              <div class="niche ${u.niche}">
                ${u.star?'<span class="hero-tag-star">★</span>':''}
                <img src="${A[u.id]}">
                <div style="font-size:10px;font-weight:700;color:#f7ecd5;margin-top:2px">${u.name} <span style="color:#d5ab57">${u.lv}</span></div>
              </div>`).join('')}
          </div>
          <div style="width:1px;height:68px;background:linear-gradient(180deg,transparent,#c99d4a,transparent)"></div>
          <div>
            <div style="display:flex;justify-content:space-between;font-size:10px;color:#d5ab57;letter-spacing:0.08em;margin-bottom:6px"><span>CONCLAVE OFFERS</span><span>↻ 5g</span></div>
            <div style="display:flex;gap:6px">
              ${OFFERS.map(o=>`
                <div style="display:flex;align-items:center;gap:6px;padding:4px 7px;border-radius:10px 10px 3px 3px;background:rgba(255,255,255,0.04);border:1px solid rgba(201,157,74,0.4)">
                  <img src="${A[o.id]}" style="width:32px;height:32px;border-radius:16px 16px 2px 2px;object-fit:cover;border:1px solid #c99d4a">
                  <div><div style="font-size:11px;font-weight:700;color:#f8edd8">${o.name}</div><div class="num" style="font-size:10px;color:#f5c85b">${o.cost}g</div></div>
                </div>`).join('')}
            </div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,28px);gap:4px;padding-left:10px;border-left:1px solid rgba(201,157,74,0.35)">
            ${STASH.map(s=>`<div style="width:28px;height:28px;border-radius:14px 14px 3px 3px;background:#0c0810;border:1px solid #a8823c;overflow:hidden" class="${s?s.cls:''}">${s?`<img src="${A[s.img]}" style="width:100%;height:100%;object-fit:cover">`:''}</div>`).join('')}
          </div>
        </div>
      `}
    </div>`;

  // ===== 09 · ALCHEMIST'S OAK & STITCHED LEATHER =====
  if (id === '09') return `
    <div class="scene s09">
      <img class="bg-img" src="${A.bg}" alt="">
      <div class="bg-vignette"></div>
      <div class="oak tex-wood tav-sign">
        <div>
          <div style="font-size:10px;color:#e0b878;letter-spacing:0.08em">THE CROSSROADS · ADV I</div>
          <div class="num" style="font-size:18px;font-weight:900;color:#fff2d9">Wave 5 <span style="font-size:12px;color:#c9a67a">of 25</span></div>
        </div>
        <span style="padding:5px 11px;border-radius:5px;background:linear-gradient(180deg,#d97706,#92400e);border:1.5px solid #fde68a;font-size:11px;font-weight:800;color:#fff7e6">▶ 2×</span>
        <div style="display:flex;align-items:center;gap:6px;font-size:11px;color:#eed7b5">
          <img src="${A.eKnight}" style="width:22px;height:22px;border-radius:4px;border:1px solid #c79a5b">
          <span>Rift Knight</span>
        </div>
      </div>
      <div class="leather tex-noise oak-res num">
        <span style="color:#fde047">● 142g</span>
        <span style="color:#fda4af">♥ 18/20</span>
        <span style="color:#d8b4fe">◆ 24</span>
        <span style="color:#86efac">⚑ 4/5</span>
      </div>
      <div class="oak tex-wood oak-dps">
        <div style="display:flex;justify-content:space-between;font-size:10px;color:#e8c488;font-weight:700"><span>TAVERN TALLY</span><span class="num">11.2k</span></div>
        ${SQUAD.map(u=>`<div style="display:flex;align-items:center;gap:6px;margin-top:5px;font-size:11px"><span style="width:40px;color:#f7e5c5">${u.name}</span><div style="flex:1;height:5px;background:#1c1008;border-radius:3px"><i style="display:block;height:100%;width:${u.pct}%;background:linear-gradient(90deg,#d97706,#fcd34d)"></i></div><span class="num" style="width:28px;text-align:right;color:#e8c488">${u.dps}</span></div>`).join('')}
      </div>
      ${heroMode ? `
        <div class="leather tex-noise hero-oak">${kaedeDetailsHtml(A, 'oak')}</div>
      ` : `
        <div class="belt">
          <div class="leather tex-noise pouch" style="display:flex;align-items:center;gap:10px">
            <div style="width:42px;height:42px;border-radius:8px;background:#261309;border:1.5px solid #b5834b;display:grid;place-items:center;font-size:20px">⚒</div>
            <div>
              <div style="font-size:12px;font-weight:800;color:#fae6c5">Builder</div>
              <div style="font-size:10px;color:#d6b180">Idle · Focus [F]</div>
            </div>
          </div>
          <div class="oak tex-wood pouch" style="display:flex;gap:8px;padding:9px 13px">
            ${SQUAD.map((u,idx)=>`
              <div style="position:relative;text-align:center;padding:4px;border-radius:6px;background:rgba(20,10,4,0.48);border:1.5px solid ${idx===0?'#f59e0b':'#7c5330'}">
                ${u.star?'<span class="hero-tag-star">★</span>':''}
                <img src="${A[u.id]}" style="width:46px;height:46px;border-radius:5px;object-fit:cover">
                <div style="font-size:10px;font-weight:700;color:#fae8c8;margin-top:2px">${u.name} <span style="color:#f5b951">${u.lv}</span></div>
              </div>`).join('')}
          </div>
          <div class="leather tex-noise pouch" style="display:flex;align-items:center;gap:12px">
            <div>
              <div style="display:flex;justify-content:space-between;font-size:10px;color:#f0ce96;font-weight:700;margin-bottom:5px"><span>HIRELINGS [T]</span><span>↻ 5g</span></div>
              <div style="display:flex;gap:6px">
                ${OFFERS.map(o=>`
                  <div style="display:flex;align-items:center;gap:5px;padding:4px 7px;border-radius:6px;background:#2a160b;border:1px solid #96663a">
                    <img src="${A[o.id]}" style="width:30px;height:30px;border-radius:4px;object-fit:cover">
                    <div><div style="font-size:10px;font-weight:700;color:#fae8c8">${o.name}</div><div class="num" style="font-size:10px;color:#fde047">${o.cost}g</div></div>
                  </div>`).join('')}
              </div>
            </div>
            <div style="display:grid;grid-template-columns:repeat(3,28px);gap:4px;padding-left:10px;border-left:1.5px dashed rgba(236,204,158,0.35)">
              ${STASH.map(s=>`<div style="width:28px;height:28px;border-radius:5px;background:#201007;border:1.5px solid #8a5e36;overflow:hidden" class="${s?s.cls:''}">${s?`<img src="${A[s.img]}" style="width:100%;height:100%;object-fit:cover">`:''}</div>`).join('')}
            </div>
          </div>
        </div>
      `}
    </div>`;

  // ===== 10 · NEO-ANIME TACTICAL SLATE (Arknights / HSR) =====
  return `
    <div class="scene s10">
      <img class="bg-img" src="${A.bg}" alt="">
      <div class="bg-vignette"></div>
      <div class="skew-box ti-dark neo-tl">
        <div class="unskew" style="display:flex;align-items:center;gap:12px">
          <div>
            <div style="font-size:9px;letter-spacing:0.16em;color:#ff4b5c;font-weight:800">SECTOR 01 // CROSSROADS</div>
            <div style="font-size:13px;font-weight:800">ADVENTURE I <span style="color:#94a3b8">· ELITE INBOUND</span></div>
          </div>
          <span style="padding:3px 10px;background:#ff4b5c;color:#fff;font-size:11px;font-weight:900;letter-spacing:0.06em">2× SPD</span>
          <img src="${A.eKnight}" style="width:22px;height:22px;border-radius:3px;border:1px solid #ff4b5c">
        </div>
      </div>
      <div class="neo-tr">
        <div class="skew-box ceramic" style="padding:6px 16px;display:flex;align-items:center">
          <div class="unskew num" style="display:flex;gap:12px;font-size:13px;font-weight:900">
            <span style="color:#b45309">● 142G</span>
            <span style="color:#e11d48">♥ 18</span>
            <span style="color:#7c3aed">◆ 24</span>
            <span style="color:#047857">⚑ 4/5</span>
          </div>
        </div>
        <div class="skew-box ti-dark neo-wave">
          <div class="unskew" style="display:flex;align-items:baseline;gap:5px">
            <span style="font-size:10px;color:#94a3b8;font-weight:800">WAVE</span>
            <span class="neo-big num">05</span>
            <span class="num" style="font-size:12px;color:#64748b;font-weight:700">/25</span>
          </div>
        </div>
      </div>
      <div class="neo-dps">
        <div style="display:flex;justify-content:space-between;font-size:9px;font-weight:900;letter-spacing:0.12em;color:#ff4b5c"><span>OUTPUT // DPS</span><span class="num" style="color:#f8fafc">11.2K</span></div>
        ${SQUAD.map(u=>`<div style="display:flex;align-items:center;gap:6px;margin-top:4px;font-size:11px;font-weight:700"><span style="width:36px">${u.name}</span><div style="flex:1;height:4px;background:rgba(255,255,255,0.12)"><i style="display:block;height:100%;width:${u.pct}%;background:${u.col}"></i></div><span class="num" style="width:28px;text-align:right;color:#e2e8f0">${u.dps}</span></div>`).join('')}
      </div>
      ${heroMode ? `
        <div class="skew-box ti-dark hero-neo">
          <img class="hero-neo-bust" src="${A.kaedeBust}">
          <div class="unskew">
            <div style="display:flex;align-items:baseline;justify-content:space-between">
              <div><span style="font-size:10px;color:#ff4b5c;font-weight:900;letter-spacing:0.12em">OPERATOR // LV.05</span><div style="font-size:21px;font-weight:900;line-height:1">KAEDE <span style="font-size:12px;color:#94a3b8;font-weight:600">BLADE OF THE WIND</span></div></div>
              <div style="display:flex;gap:6px;font-size:11px;font-weight:800">
                <span style="padding:4px 10px;background:#f5b027;color:#111">★ TALENT</span>
                <span style="padding:4px 10px;background:#f4f5f8;color:#111">TRAIN 45G</span>
                <span style="padding:4px 10px;background:rgba(255,255,255,0.12)">MOVE [M]</span>
              </div>
            </div>
            <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin-top:9px">
              ${[['ATK','118'],['SPD','1.65'],['CRIT','28%'],['RNG','4.2'],['MP','84/100']].map(([k,v])=>`<div style="padding:4px 8px;background:rgba(255,255,255,0.06);border-left:2px solid #38bdf8"><div style="font-size:9px;color:#94a3b8">${k}</div><b class="num" style="font-size:14px">${v}</b></div>`).join('')}
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px">
              <div style="display:flex;gap:5px;font-size:10px;font-weight:800">
                <span style="padding:2px 7px;background:rgba(255,255,255,0.1)">T1 GALE STEP</span>
                <span style="padding:2px 7px;background:#ff4b5c;color:#fff">★ T2 UNLOCK</span>
                <span style="padding:2px 7px;background:rgba(255,255,255,0.06);color:#64748b">T3 LV8</span>
              </div>
              <div style="display:flex;gap:4px">
                ${['iRift','iEmber','iBoots'].map((k,i)=>`<img src="${A[k]}" style="width:28px;height:28px;border:2px solid ${i===0?'#38bdf8':i===1?'#c084fc':'#4ade80'}">`).join('')}
              </div>
            </div>
          </div>
        </div>
      ` : `
        <div class="neo-squad">
          <div class="skew-box ceramic" style="padding:8px 11px;border-bottom:3px solid #38bdf8;margin-right:8px">
            <div class="unskew" style="text-align:center">
              <div style="font-size:17px;line-height:1">⚒</div>
              <div style="font-size:9px;font-weight:900;margin-top:2px">BLDR</div>
              <div style="font-size:9px;color:#0284c7;font-weight:800">[F]</div>
            </div>
          </div>
          ${SQUAD.map((u,idx)=>`
            <div class="skew-box ti-dark pop-card ${idx===0?'active':''}">
              ${u.star?'<span class="hero-tag-star" style="top:-28px;right:6px;transform:skewX(8deg)">★</span>':''}
              <img class="pop-img" src="${A[u.id]}">
              <div class="unskew">
                <div style="display:flex;justify-content:space-between;align-items:baseline;font-size:11px;font-weight:900"><span>${u.name.toUpperCase()}</span><span style="color:${idx===0?'#ff4b5c':'#f5b027'}">${u.lv}</span></div>
                <div style="height:3px;background:rgba(128,128,128,0.28);margin-top:3px"><i style="display:block;height:100%;width:${u.hp}%;background:${idx===0?'#ff4b5c':'#38bdf8'}"></i></div>
              </div>
            </div>`).join('')}
        </div>
        <div class="skew-box ti-dark neo-br">
          <div class="unskew" style="display:flex;align-items:center;gap:12px">
            <div>
              <div style="display:flex;justify-content:space-between;font-size:9px;font-weight:900;letter-spacing:0.1em;color:#38bdf8;margin-bottom:5px"><span>RECRUIT // TAVERN</span><span style="color:#f5b027">↻ 5G · Lock</span></div>
              <div style="display:flex;gap:6px">
                ${OFFERS.map(o=>`
                  <div style="display:flex;align-items:center;gap:6px;padding:4px 7px;background:rgba(255,255,255,0.06);border-bottom:2px solid ${o.col}">
                    <img src="${A[o.id]}" style="width:30px;height:30px;object-fit:cover">
                    <div><div style="font-size:11px;font-weight:800">${o.name.toUpperCase()}</div><div class="num" style="font-size:10px;color:#f5b027;font-weight:800">${o.cost}G</div></div>
                  </div>`).join('')}
              </div>
            </div>
            <div style="display:grid;grid-template-columns:repeat(3,28px);gap:4px;padding-left:10px;border-left:1px solid rgba(255,255,255,0.16)">
              ${STASH.map(s=>`<div style="width:28px;height:28px;background:rgba(0,0,0,0.45);border:1.5px solid rgba(255,255,255,0.2);overflow:hidden" class="${s?s.cls:''}">${s?`<img src="${A[s.img]}" style="width:100%;height:100%;object-fit:cover">`:''}</div>`).join('')}
            </div>
          </div>
        </div>
      `}
    </div>`;
}
"""

import json
RENDERER_JS_FILLED = RENDERER_JS.replace("__CONCEPTS_JSON__", json.dumps(CONCEPTS))

GALLERY_HTML = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Riftward — 10 In-Game UI Mockups</title>
<style>
  *, *::before, *::after {{ box-sizing: border-box; }}
  html, body {{
    margin: 0;
    padding: 0;
    font-family: var(--font-sans, system-ui, -apple-system, sans-serif);
    color: var(--foreground, #eef1f7);
  }}
  .wrap {{
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }}
  .ctrl-bar {{
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }}
  .tabs {{
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 5px;
    width: 100%;
  }}
  .tab {{
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 6px 8px;
    border-radius: var(--radius, 8px);
    border: 1px solid var(--border, rgba(255,255,255,0.12));
    background: var(--card, rgba(255,255,255,0.04));
    color: var(--foreground, #e8ecf4);
    font: inherit;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
    text-align: left;
    transition: border-color 120ms, background 120ms;
    min-width: 0;
  }}
  .tab:hover {{ border-color: var(--ring, #94a3b8); }}
  .tab.active {{
    border-color: var(--primary, #a78bfa);
    background: var(--accent-surface, rgba(167, 139, 250, 0.16));
  }}
  .tab .sw {{
    flex: none;
    width: 10px;
    height: 10px;
    border-radius: 3px;
    border: 1px solid rgba(255,255,255,0.3);
  }}
  .tab .nm {{ overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }}
  .mode-row {{
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
  }}
  .mode-group {{
    display: inline-flex;
    padding: 3px;
    border-radius: var(--radius, 8px);
    background: var(--card, rgba(255,255,255,0.05));
    border: 1px solid var(--border, rgba(255,255,255,0.12));
    gap: 3px;
  }}
  .mbtn {{
    padding: 4px 10px;
    border: 0;
    border-radius: calc(var(--radius, 8px) - 2px);
    background: transparent;
    color: var(--muted-foreground, #9aa4b8);
    font: inherit;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
  }}
  .mbtn.on {{
    background: var(--primary, #7c3aed);
    color: var(--primary-foreground, #fff);
  }}
  .nav-btns {{ display: inline-flex; gap: 5px; }}
  .nbtn {{
    padding: 4px 10px;
    border-radius: var(--radius, 8px);
    border: 1px solid var(--border, rgba(255,255,255,0.14));
    background: var(--card, rgba(255,255,255,0.05));
    color: var(--foreground, #eef1f7);
    font: inherit;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
  }}
  .stage-box {{
    position: relative;
    width: 100%;
    aspect-ratio: 16 / 9;
    overflow: hidden;
    border-radius: var(--radius, 10px);
    border: 1px solid var(--border, rgba(255,255,255,0.14));
    background: #0b0e14;
  }}
  .stage-inner {{
    position: absolute;
    top: 0;
    left: 0;
    width: 1280px;
    height: 720px;
    transform-origin: 0 0;
  }}
  .info-strip {{
    padding: 10px 14px;
    border-radius: var(--radius, 8px);
    background: var(--card, rgba(255,255,255,0.04));
    border: 1px solid var(--border, rgba(255,255,255,0.12));
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 6px 14px;
  }}
  .info-title {{ font-size: 14px; font-weight: 700; }}
  .info-badge {{
    font-size: 11px;
    font-weight: 600;
    padding: 2px 8px;
    border-radius: 99px;
    background: var(--secondary, rgba(255,255,255,0.08));
    color: var(--foreground, #e2e8f0);
  }}
  .info-desc {{
    width: 100%;
    font-size: 12px;
    color: var(--muted-foreground, #9aa4b8);
    line-height: 1.4;
  }}
  .grid-hdr {{
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--muted-foreground, #9aa4b8);
    margin-top: 2px;
  }}
  .thumb-grid {{
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }}
  .tcard {{
    padding: 0;
    border: 1px solid var(--border, rgba(255,255,255,0.12));
    border-radius: var(--radius, 8px);
    background: var(--card, rgba(255,255,255,0.04));
    overflow: hidden;
    cursor: pointer;
    text-align: left;
    color: inherit;
    font: inherit;
    transition: border-color 120ms, transform 120ms;
  }}
  .tcard:hover {{ border-color: var(--ring, #94a3b8); }}
  .tcard.active {{
    border-color: var(--primary, #a78bfa);
    box-shadow: 0 0 0 1px var(--primary, #a78bfa);
  }}
  .tcard .stage-box {{ border: 0; border-radius: 0; }}
  .tfoot {{
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    padding: 6px 9px;
    font-size: 11px;
  }}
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
{IMG_BANK_HTML}
<div class="wrap">
  <div class="tabs" id="tabs"></div>
  <div class="mode-row">
    <div class="mode-group">
      <button type="button" class="mbtn on" id="m-general">General HUD</button>
      <button type="button" class="mbtn" id="m-hero">Hero Selected (Kaede)</button>
    </div>
    <div class="nav-btns">
      <button type="button" class="nbtn" id="btn-prev">← Prev</button>
      <button type="button" class="nbtn" id="btn-next">Next →</button>
    </div>
  </div>
  <div class="stage-box" id="main-stage"><div class="stage-inner" id="main-inner"></div></div>
  <div class="info-strip" id="info"></div>
  <div class="grid-hdr">
    <span>All 10 Concepts (click any to inspect large above)</span>
    <span id="grid-mode-lbl">General HUD</span>
  </div>
  <div class="thumb-grid" id="thumb-grid"></div>
</div>
<script>
{RENDERER_JS_FILLED}

let currentIdx = 0;
let currentMode = 'general';
const A = getImgs();

function fitStages() {{
  document.querySelectorAll('.stage-box').forEach((box) => {{
    const inner = box.firstElementChild;
    if (inner && box.clientWidth > 0) {{
      inner.style.transform = `scale(${{box.clientWidth / 1280}})`;
    }}
  }});
}}

function renderMain() {{
  const c = CONCEPTS[currentIdx];
  document.getElementById('main-inner').innerHTML = renderScene(c.id, currentMode, A);
  document.getElementById('info').innerHTML = `
    <div class="info-title">${{c.id}} · ${{c.name}} <span class="info-badge">${{c.tag}}</span></div>
    <span class="info-badge">${{c.openness}}</span>
    <div class="info-desc"><b>Layout:</b> ${{c.layout}} &nbsp;·&nbsp; <b>Material:</b> ${{c.material}}</div>`;
  document.querySelectorAll('.tab').forEach((el, i) => el.classList.toggle('active', i === currentIdx));
  document.querySelectorAll('.tcard').forEach((el, i) => el.classList.toggle('active', i === currentIdx));
  document.getElementById('m-general').classList.toggle('on', currentMode === 'general');
  document.getElementById('m-hero').classList.toggle('on', currentMode === 'hero');
  document.getElementById('grid-mode-lbl').textContent = currentMode === 'hero' ? 'Hero Selected (Kaede)' : 'General HUD';
  fitStages();
}}

function renderAllThumbs() {{
  const grid = document.getElementById('thumb-grid');
  grid.innerHTML = CONCEPTS.map((c, idx) => `
    <button type="button" class="tcard ${{idx === currentIdx ? 'active' : ''}}" data-idx="${{idx}}">
      <div class="stage-box"><div class="stage-inner">${{renderScene(c.id, currentMode, A)}}</div></div>
      <div class="tfoot"><b>${{c.id}} · ${{c.name}}</b><span>${{c.tag}} · ${{c.openness}}</span></div>
    </button>`).join('');
  grid.querySelectorAll('.tcard').forEach((btn) => {{
    btn.addEventListener('click', () => {{
      currentIdx = Number(btn.dataset.idx);
      renderMain();
      window.scrollTo({{ top: 0, behavior: 'smooth' }});
    }});
  }});
  fitStages();
}}

function init() {{
  const tabs = document.getElementById('tabs');
  tabs.innerHTML = CONCEPTS.map((c, idx) => `
    <button type="button" class="tab ${{idx === 0 ? 'active' : ''}}" data-idx="${{idx}}">
      <span class="sw" style="background:linear-gradient(135deg,${{c.swatch[0]}} 45%,${{c.swatch[1]}} 45%)"></span>
      <span class="nm">${{c.id}} ${{c.name}}</span>
    </button>`).join('');
  tabs.querySelectorAll('.tab').forEach((btn) => {{
    btn.addEventListener('click', () => {{
      currentIdx = Number(btn.dataset.idx);
      renderMain();
    }});
  }});
  document.getElementById('m-general').addEventListener('click', () => {{
    if (currentMode === 'general') return;
    currentMode = 'general';
    renderMain();
    renderAllThumbs();
  }});
  document.getElementById('m-hero').addEventListener('click', () => {{
    if (currentMode === 'hero') return;
    currentMode = 'hero';
    renderMain();
    renderAllThumbs();
  }});
  document.getElementById('btn-prev').addEventListener('click', () => {{
    currentIdx = (currentIdx + CONCEPTS.length - 1) % CONCEPTS.length;
    renderMain();
  }});
  document.getElementById('btn-next').addEventListener('click', () => {{
    currentIdx = (currentIdx + 1) % CONCEPTS.length;
    renderMain();
  }});
  renderMain();
  renderAllThumbs();
  if (typeof ResizeObserver !== 'undefined') {{
    const ro = new ResizeObserver(fitStages);
    ro.observe(document.body);
  }}
  window.addEventListener('resize', fitStages);
}}

init();
</script>
</body>
</html>
"""

with open(f"{ROOT}/gallery.html", "w", encoding="utf-8") as f:
    f.write(GALLERY_HTML)

# Also write 10 standalone full-screen mockups under docs/mockups/hud8/01..10-*.html
for c in CONCEPTS:
    standalone = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Riftward HUD {c['id']} · {c['name']}</title>
<style>
  html, body {{ margin: 0; background: #07090e; min-height: 100vh; display: grid; place-items: center; font-family: system-ui, sans-serif; color: #eef2f8; }}
  .bar {{ position: fixed; top: 10px; left: 50%; transform: translateX(-50%); z-index: 99; display: flex; gap: 8px; padding: 6px 12px; border-radius: 99px; background: rgba(10,12,18,0.85); border: 1px solid rgba(255,255,255,0.16); font-size: 12px; }}
  .bar button {{ background: rgba(255,255,255,0.1); border: 0; color: #fff; padding: 4px 10px; border-radius: 99px; cursor: pointer; font-weight: 600; }}
  .bar button.on {{ background: #7c3aed; }}
  {MOCKUPS_CSS}
</style>
</head>
<body>
{IMG_BANK_HTML}
<div class="bar">
  <strong>{c['id']} · {c['name']}</strong>
  <button id="bg-gen" class="on">General HUD</button>
  <button id="bg-hero">Hero Selected (Kaede)</button>
</div>
<div id="root"></div>
<script>
{RENDERER_JS_FILLED}
const A = getImgs();
const root = document.getElementById('root');
function show(m) {{
  root.innerHTML = renderScene('{c["id"]}', m, A);
  document.getElementById('bg-gen').classList.toggle('on', m === 'general');
  document.getElementById('bg-hero').classList.toggle('on', m === 'hero');
}}
document.getElementById('bg-gen').onclick = () => show('general');
document.getElementById('bg-hero').onclick = () => show('hero');
show('general');
</script>
</body>
</html>
"""
    with open(f"{ROOT}/{c['id']}-{c['slug']}.html", "w", encoding="utf-8") as f:
        f.write(standalone)

print("Generated gallery.html (", len(GALLERY_HTML), "bytes ) + 10 standalone mockups in", ROOT)
