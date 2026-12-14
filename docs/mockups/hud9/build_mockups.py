#!/usr/bin/env python3
"""
Builds 10 AAA-inspired in-game HUD mockups for Riftward (docs/mockups/hud9/),
grounded directly in real game UI reference studies from Interface In Game & Game UI Database:
  01 · Hextech Filigree        (Teamfight Tactics / League of Legends)
  02 · Elden Whisper           (Elden Ring)
  03 · Diablo Sculpted Altar   (Diablo III / IV)
  04 · Dota 2 Carved Slate     (Dota 2)
  05 · Hades Mythic Ink        (Hades / Hades II)
  06 · Witcher Medallion       (The Witcher 3)
  07 · Total War Tarot Cards   (Total War: Warhammer II)
  08 · Genshin Celestia        (Genshin Impact / Honkai Star Rail)
  09 · Riftlight v10 In-Game   (Matches Riftward's approved Camp v10)
  10 · Grand War-Table         (Age of Empires IV / Baldur's Gate 3)

Uses:
- 1920x1080 true PC game proportions
- Real CC-BY vector SVG icons from GitHub game-icons/icons (ZERO Unicode emojis!)
- Real transparent full-body painted anime hero portraits
- Real baked procedural material textures from the repo
- Real bespoke architectural SVG frame ornaments
"""
import json
import os

ROOT = "/root/.t3/projects/openjam/docs/mockups/hud9"
ASSETS = "/root/.t3/projects/openjam/docs/mockups/hud8/assets"
os.makedirs(ROOT, exist_ok=True)

with open(f"{ASSETS}/game_icons.json", "r", encoding="utf-8") as f:
    GAME_ICONS = json.load(f)

# Build inline SVG sprite sheet from GitHub game-icons/icons (plus clean custom play/pause/star/celestia glyphs)
EXTRA_ICONS = {
    "play": ["M160 112l240 144-240 144z"],
    "pause": ["M144 112h80v288h-80zM288 112h80v288h-80z"],
    "star": ["M256 36l62 146 158 14-120 104 36 156-136-82-136 82 36-156L36 196l158-14z"],
    "diamond": ["M256 48L448 256 256 464 64 256z"],
    "celestia": ["M256 24c16 140 92 216 232 232-140 16-216 92-232 232-16-140-92-216-232-232 140-16 216-92 232-232z"],
    "menu": ["M80 144h352v40H80zM80 236h352v40H80zM80 328h352v40H80z"],
}
ALL_ICONS = {**GAME_ICONS, **EXTRA_ICONS}

ICON_SPRITE_SVG = '<svg xmlns="http://www.w3.org/2000/svg" style="display:none" aria-hidden="true">' + "".join(
    f'<symbol id="gi-{k}" viewBox="0 0 512 512">' + "".join(f'<path fill="currentColor" d="{d}"/>' for d in paths) + "</symbol>"
    for k, paths in ALL_ICONS.items()
) + "</svg>"

CONCEPTS = [
    {
        "id": "01",
        "slug": "hextech-filigree",
        "name": "Hextech Filigree",
        "ref": "TFT · League of Legends",
        "swatch": ["#09151c", "#c8aa6e", "#22d3ee"],
        "layout": "Flush top crest · Floating right-edge portrait column · Left hex badges · Flush bottom full-body card tray",
        "craft": "Deep abyssal teal-obsidian, double antique-gold hairline bevels, diamond finials, zero boxes around side icons",
        "openness": "86% open",
    },
    {
        "id": "02",
        "slug": "elden-whisper",
        "name": "Elden Whisper",
        "ref": "Elden Ring",
        "swatch": ["#12100d", "#a69262", "#9f2a2a"],
        "layout": "Tapered gold compass hairline top · Bottom-left equip-cross hero badges · Ultra-light collapsible summon bar",
        "craft": "Zero heavy boxes, fading antique-gold architectural rules, dark smoky translucency, wide-tracked serif titles",
        "openness": "92% open",
    },
    {
        "id": "03",
        "slug": "diablo-altar",
        "name": "Sculpted Altar",
        "ref": "Diablo III · IV",
        "swatch": ["#141013", "#c41e3a", "#d4a44a"],
        "layout": "Flush carved wrought-iron bottom altar flanked by glowing Crimson Life & Molten Gold glass globes · Open top",
        "craft": "3D liquid-filled crystal spheres with glass specular highlights, forged iron wing cradles, minimal gothic top-right",
        "openness": "87% open",
    },
    {
        "id": "04",
        "slug": "dota-carved-slate",
        "name": "Carved Slate Deck",
        "ref": "Dota 2",
        "swatch": ["#171b20", "#4ade80", "#d4a94d"],
        "layout": "0px flush top match bar (portraits | wave clock | enemies) · 0px flush bottom command deck with tall bust & 3x2 items",
        "craft": "Real baked carved stone & forged iron textures, full-bleed bold emerald/sapphire bars, zero wasted chrome",
        "openness": "85% open",
    },
    {
        "id": "05",
        "slug": "hades-mythic-ink",
        "name": "Mythic Ink & Laurel",
        "ref": "Hades · Hades II",
        "swatch": ["#161012", "#e2b857", "#f2ead8"],
        "layout": "Bold angled gold-bevel wave seal top-left · Overlapping hero badges bottom-left · Boon-style tall Tavern cards right",
        "craft": "Hand-inked double gold & jet-black frames, SVG Greek meander & laurel corner brackets, warm ivory contrast plaques",
        "openness": "84% open",
    },
    {
        "id": "06",
        "slug": "witcher-medallion",
        "name": "Ward Medallion",
        "ref": "The Witcher 3",
        "swatch": ["#141518", "#c8ced8", "#b91c1c"],
        "layout": "Sculpted silver Ward Medallion + sharp tapered bars top-left · Slender top wave line · Frameless corner keycap strips",
        "craft": "Zero heavy panels — built to let realistic Poly Haven weather, wet stone, and foliage own the entire viewport",
        "openness": "93% open",
    },
    {
        "id": "07",
        "slug": "total-war-tarot",
        "name": "Tarot Banner Bar",
        "ref": "Total War: Warhammer II",
        "swatch": ["#1b1714", "#b89558", "#475569"],
        "layout": "Spiked-iron Builder medallion top-left · Tall illustrated vertical Tarot Hero Cards flush at bottom-center",
        "craft": "Forged steel spear-tip endcaps, baked weathered iron & dark parchment, full-body portrait unit banners",
        "openness": "84% open",
    },
    {
        "id": "08",
        "slug": "genshin-celestia",
        "name": "Celestia Filigree",
        "ref": "Genshin Impact · HSR",
        "swatch": ["#1e293b", "#ece4d4", "#d9bc7a"],
        "layout": "Floating right-edge anime party list (zero container!) · Airy top-left gold emblem · Compact ivory bottom pill bar",
        "craft": "Frosted celadon-slate glass, razor-thin champagne-gold 4-point star lines, signature warm cream-ivory active pills",
        "openness": "90% open",
    },
    {
        "id": "09",
        "slug": "riftlight-v10",
        "name": "Riftlight v10 HUD",
        "ref": "Riftward Approved Camp",
        "swatch": ["#120f1e", "#cbbcff", "#38e8ff"],
        "layout": "Etched glass wave ribbon top · Vertical Rift-lit hero pillars bottom-left · Translucent full-body card tray right",
        "craft": "Exact Camp v10 textures (camp-glass + camp-iron), etched silver-violet corner ticks, luminous rift-cyan edge spill",
        "openness": "86% open",
    },
    {
        "id": "10",
        "slug": "grand-wartable",
        "name": "Grand War-Table",
        "ref": "Age of Empires IV · BG3",
        "swatch": ["#1a1410", "#cfa658", "#dfd1b4"],
        "layout": "Heraldic charcoal-and-gold crest top-left · Brass economy ledger top-right · Sculpted bottom-left squad & right drawer",
        "craft": "Baked walnut, stitched leather & brushed brass textures tempered by AoE IV gold-hairline restraint and carved typography",
        "openness": "85% open",
    },
]

# Image bank: only assets actually rendered, each inlined ONCE by html_preview/html_render
IMG_BANK_ITEMS = [
    ("bg", f"{ASSETS}/bg-combat.webp"),
    ("kaede", f"{ASSETS}/kaede-head.webp"),
    ("juno", f"{ASSETS}/juno-head.webp"),
    ("orrin", f"{ASSETS}/orrin-head.webp"),
    ("lysa", f"{ASSETS}/lysa-head.webp"),
    ("figKaede", f"{ASSETS}/fig-kaede.webp"),
    ("figHilde", f"{ASSETS}/fig-hilde.webp"),
    ("figIlyra", f"{ASSETS}/fig-ilyra.webp"),
    ("figAurel", f"{ASSETS}/fig-aurel.webp"),
    ("figBrann", f"{ASSETS}/fig-brann.webp"),
    ("figJuno", f"{ASSETS}/fig-juno.webp"),
    ("figOrrin", f"{ASSETS}/fig-orrin.webp"),
    ("figLysa", f"{ASSETS}/fig-lysa.webp"),
    ("iRift", f"{ASSETS}/item-riftblade.webp"),
    ("iEmber", f"{ASSETS}/item-ember-heart.webp"),
    ("iCrown", f"{ASSETS}/item-crown-of-the-crossroads.webp"),
    ("iBoots", f"{ASSETS}/item-windrunner-boots.webp"),
    ("iCodex", f"{ASSETS}/item-star-codex.webp"),
    ("iFrost", f"{ASSETS}/item-frostbrand.webp"),
    ("eKnight", f"{ASSETS}/enemy-rift-knight.webp"),
    ("eSlime", f"{ASSETS}/enemy-rift-slime.webp"),
    ("eWisp", f"{ASSETS}/enemy-wisp.webp"),
    ("tBrass", f"{ASSETS}/tex-brass.webp"),
    ("tStone", f"{ASSETS}/tex-stone.webp"),
    ("tLeather", f"{ASSETS}/tex-leather.webp"),
    ("tWalnut", f"{ASSETS}/tex-walnut.webp"),
    ("tIron", f"{ASSETS}/tex-iron.webp"),
    ("tGlass", f"{ASSETS}/tex-glass.webp"),
]

IMG_BANK_HTML = '<div id="img-bank" style="display:none" aria-hidden="true">' + "".join(
    f'<img id="img-{k}" src="{p}" alt="">' for k, p in IMG_BANK_ITEMS
) + "</div>"

MOCKUPS_CSS = r"""
/* ===== 1920x1080 TRUE GAME PROPORTION CANVAS ===== */
.scene {
  position: relative;
  width: 1920px;
  height: 1080px;
  overflow: hidden;
  user-select: none;
  background: #0a0d12;
  color: #f0ece2;
  font-family: 'Barlow', 'DejaVu Sans', system-ui, sans-serif;
  -webkit-font-smoothing: antialiased;
}
.scene * { box-sizing: border-box; }
.scene .bg-img {
  position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover;
  filter: saturate(1.06) contrast(1.06) brightness(0.95);
}
.scene .vig { position: absolute; inset: 0; pointer-events: none; }
.num { font-variant-numeric: tabular-nums; }
.gi { display: inline-block; width: 1em; height: 1em; vertical-align: -0.14em; flex: none; }
.star-pip {
  position: absolute; width: 22px; height: 22px; border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #fff7c2, #eab308 62%, #8a5108);
  color: #1c1002; display: grid; place-items: center; font-size: 13px;
  box-shadow: 0 0 12px rgba(250,204,21,0.95), 0 0 0 2px #140f08;
  z-index: 6;
}
.rr-rare { border-color: #38bdf8 !important; }
.rr-epic { border-color: #c084fc !important; }
.rr-leg  { border-color: #f59e0b !important; }
.rr-unc  { border-color: #4ade80 !important; }
.keycap {
  display: inline-grid; place-items: center; min-width: 22px; height: 22px; padding: 0 5px;
  font-size: 11px; font-weight: 800; letter-spacing: 0.03em; border-radius: 3px;
  background: rgba(12, 14, 18, 0.88); border: 1px solid rgba(255, 255, 255, 0.28); color: #e2e8f0;
  box-shadow: 0 2px 0 rgba(0, 0, 0, 0.65);
}
.ts-crisp { text-shadow: 0 2px 6px rgba(0, 0, 0, 0.92), 0 1px 2px rgba(0, 0, 0, 0.95); }

/* =====================================================================
   01 · HEXTECH FILIGREE (TFT / League of Legends)
   ===================================================================== */
.h01 { font-family: 'P052', 'Palatino Linotype', Georgia, serif; }
.h01 .vig { background: radial-gradient(ellipse at 50% 48%, transparent 56%, rgba(4, 12, 18, 0.56) 100%); }
.h01 .hex-progress {
  position: absolute; top: 0; left: 50%; transform: translateX(-50%);
  width: 620px; height: 6px; background: rgba(6, 16, 22, 0.85);
  border-bottom: 1px solid rgba(200, 170, 110, 0.45);
}
.h01 .hex-progress i {
  display: block; width: 42%; height: 100%;
  background: linear-gradient(90deg, #0ea5e9, #5eead4);
  box-shadow: 0 0 14px rgba(94, 234, 212, 0.8);
}
.h01 .hex-crest {
  position: absolute; top: 6px; left: 50%; transform: translateX(-50%);
  width: 510px; height: 74px;
}
.h01 .hex-crest-in {
  position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; gap: 22px;
  padding: 0 42px;
}
.h01 .gold-orb-btn {
  width: 48px; height: 48px; border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #16303d, #08131a 78%);
  border: 2px solid #c8aa6e; color: #f0e6d2;
  box-shadow: inset 0 0 0 2px #050c10, inset 0 0 12px rgba(200, 170, 110, 0.28), 0 4px 14px rgba(0, 0, 0, 0.72);
  display: grid; place-items: center; font-size: 18px;
}
.h01 .gold-orb-btn.lit {
  border-color: #5eead4; color: #99f6e4;
  box-shadow: inset 0 0 0 2px #050c10, 0 0 16px rgba(94, 234, 212, 0.45), 0 4px 14px rgba(0, 0, 0, 0.72);
}
.h01 .tft-left {
  position: absolute; top: 120px; left: 26px; display: flex; flex-direction: column; gap: 14px;
}
.h01 .hex-badge-row { display: flex; align-items: center; gap: 12px; }
.h01 .hex-ico {
  width: 48px; height: 54px; display: grid; place-items: center; position: relative;
  background: linear-gradient(180deg, #1b313d, #09141a);
  clip-path: polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%);
  color: #e6c98a; font-size: 20px;
}
.h01 .hex-ico-wrap { filter: drop-shadow(0 0 1.4px #c8aa6e) drop-shadow(0 5px 10px rgba(0,0,0,0.75)); }
.h01 .tft-right {
  position: absolute; top: 112px; right: 24px; display: flex; flex-direction: column; gap: 14px; align-items: flex-end;
}
.h01 .tft-unit { display: flex; align-items: center; gap: 12px; }
.h01 .tft-ring {
  position: relative; width: 62px; height: 62px; border-radius: 50%; padding: 3px;
  background: linear-gradient(145deg, #f0d797, #7a5c28 60%, #c8aa6e);
  box-shadow: 0 5px 16px rgba(0,0,0,0.8);
}
.h01 .tft-ring.sel { background: linear-gradient(145deg, #67e8f9, #0e7490 60%, #22d3ee); box-shadow: 0 0 18px rgba(34,211,238,0.65); }
.h01 .tft-ring img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; border: 2px solid #071117; }
.h01 .tft-res {
  position: absolute; top: 18px; right: 26px; display: flex; align-items: center; gap: 22px;
  padding: 10px 22px; background: linear-gradient(180deg, rgba(11, 24, 32, 0.90), rgba(7, 15, 21, 0.94));
  border: 1.5px solid #c8aa6e; border-radius: 30px;
  box-shadow: inset 0 0 0 2px #050c10, 0 6px 20px rgba(0,0,0,0.72);
  font-family: 'Barlow', sans-serif; font-size: 19px; font-weight: 700;
}
.h01 .hex-dock {
  position: absolute; bottom: 0; left: 50%; transform: translateX(-50%);
  width: 1060px; height: 188px;
  background: linear-gradient(180deg, rgba(10, 22, 30, 0.94), rgba(6, 13, 19, 0.98));
  border-top: 2px solid #c8aa6e; border-left: 2px solid rgba(200,170,110,0.65); border-right: 2px solid rgba(200,170,110,0.65);
  box-shadow: inset 0 2px 0 rgba(255,232,175,0.28), 0 -10px 36px rgba(0,0,0,0.78);
  padding: 16px 24px 12px; display: flex; align-items: stretch; gap: 18px;
}
.h01 .hex-dock::before {
  content: ""; position: absolute; left: 24px; right: 24px; top: 5px; height: 1px;
  background: linear-gradient(90deg, transparent, rgba(200, 170, 110, 0.55), transparent);
}
.h01 .tcard {
  position: relative; flex: 1; height: 158px; overflow: hidden;
  background: radial-gradient(circle at 50% 35%, #1c3544, #09131a 82%);
  border: 1.5px solid #9e824c;
  box-shadow: inset 0 0 20px rgba(0,0,0,0.75);
}
.h01 .tcard img.fig {
  position: absolute; right: -8px; top: -6px; height: 174px; width: auto;
  filter: drop-shadow(0 4px 10px rgba(0,0,0,0.7));
}
.h01 .tcard-grad {
  position: absolute; inset: 0;
  background: linear-gradient(90deg, rgba(7, 15, 21, 0.94) 0%, rgba(7, 15, 21, 0.65) 48%, transparent 82%),
              linear-gradient(0deg, rgba(6, 12, 17, 0.96) 0%, transparent 48%);
}
.h01 .tcard-meta { position: absolute; left: 14px; top: 14px; bottom: 12px; display: flex; flex-direction: column; justify-content: space-between; z-index: 2; }

/* =====================================================================
   02 · ELDEN WHISPER (Elden Ring — Ultra-Atmospheric Hairline Minimalism)
   ===================================================================== */
.h02 { font-family: 'P052', 'Palatino Linotype', Georgia, serif; }
.h02 .vig {
  background: linear-gradient(180deg, rgba(8, 7, 5, 0.58) 0%, transparent 16%, transparent 80%, rgba(8, 7, 5, 0.70) 100%);
}
.h02 .gold-rule {
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(188, 166, 116, 0.85) 20%, rgba(226, 206, 156, 0.95) 50%, rgba(188, 166, 116, 0.85) 80%, transparent);
}
.h02 .elden-top {
  position: absolute; top: 22px; left: 50%; transform: translateX(-50%);
  width: 640px; text-align: center;
}
.h02 .elden-res {
  position: absolute; top: 26px; right: 34px; display: flex; align-items: center; gap: 26px;
  font-size: 20px; letter-spacing: 0.04em; color: #e8dec8;
}
.h02 .elden-bl {
  position: absolute; bottom: 28px; left: 34px; display: flex; align-items: flex-end; gap: 22px;
}
.h02 .elden-slot {
  position: relative; width: 74px; height: 92px;
  background: linear-gradient(180deg, rgba(18, 16, 12, 0.86), rgba(10, 9, 7, 0.94));
  border: 1px solid rgba(176, 154, 106, 0.65);
  box-shadow: inset 0 0 18px rgba(0, 0, 0, 0.85), 0 8px 22px rgba(0, 0, 0, 0.72);
  overflow: hidden;
}
.h02 .elden-slot.sel { border-color: #ebd59e; box-shadow: inset 0 0 18px rgba(212, 182, 114, 0.25), 0 0 18px rgba(212, 182, 114, 0.28); }
.h02 .elden-slot img { width: 100%; height: 100%; object-fit: cover; object-position: top; }
.h02 .elden-br {
  position: absolute; bottom: 28px; right: 34px; display: flex; flex-direction: column; align-items: flex-end; gap: 10px;
}
.h02 .elden-bar {
  display: flex; align-items: center; gap: 14px; padding: 10px 18px;
  background: linear-gradient(90deg, rgba(12, 11, 8, 0.0), rgba(12, 11, 8, 0.84) 12%, rgba(12, 11, 8, 0.88) 88%, rgba(12, 11, 8, 0.0));
  border-top: 1px solid rgba(176, 154, 106, 0.45);
  border-bottom: 1px solid rgba(176, 154, 106, 0.45);
}

/* =====================================================================
   03 · DIABLO SCULPTED ALTAR (Diablo III / IV — Glowing Liquid Glass Orbs)
   ===================================================================== */
.h03 { font-family: 'C059', 'P052', Georgia, serif; }
.h03 .vig { background: radial-gradient(ellipse at 50% 45%, transparent 48%, rgba(10, 5, 7, 0.68) 100%); }
.h03 .diablo-tr {
  position: absolute; top: 24px; right: 32px; text-align: right;
  padding: 12px 20px; background: linear-gradient(270deg, rgba(12, 8, 10, 0.82), transparent);
}
.h03 .altar-wrap {
  position: absolute; bottom: 0; left: 50%; transform: translateX(-50%);
  width: 1260px; height: 188px; display: flex; align-items: flex-end; justify-content: center;
}
.h03 .orb {
  position: relative; width: 162px; height: 162px; border-radius: 50%; z-index: 4; flex: none;
  margin-bottom: 10px; overflow: hidden;
  border: 4px solid #6b5438;
  box-shadow: inset 0 0 0 3px #140c0a, inset 0 12px 28px rgba(0, 0, 0, 0.92), 0 0 32px rgba(0, 0, 0, 0.9);
  background: #14080a;
}
.h03 .orb-liquid { position: absolute; left: 0; right: 0; bottom: 0; }
.h03 .orb-gloss {
  position: absolute; inset: 0; border-radius: 50%; pointer-events: none;
  background: radial-gradient(ellipse at 32% 22%, rgba(255, 255, 255, 0.42) 0%, rgba(255, 255, 255, 0.08) 28%, transparent 52%),
              radial-gradient(circle at 50% 50%, transparent 56%, rgba(0, 0, 0, 0.78) 100%);
}
.h03 .orb-txt {
  position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; z-index: 3;
  text-shadow: 0 2px 10px #000, 0 0 4px #000;
}
.h03 .iron-deck {
  position: relative; flex: 1; height: 146px; margin: 0 -28px; padding: 14px 44px 12px; z-index: 2;
  background-color: #161114;
  border-top: 3px solid #7d623f;
  box-shadow: inset 0 2px 0 rgba(240, 208, 152, 0.35), inset 0 14px 28px rgba(0, 0, 0, 0.75), 0 -10px 30px rgba(0, 0, 0, 0.85);
  display: flex; flex-direction: column; justify-content: space-between;
}
.h03 .sock {
  position: relative; width: 62px; height: 62px; background: #0c080a;
  border: 2px solid #59452d; box-shadow: inset 0 4px 10px rgba(0,0,0,0.9); overflow: hidden;
}
.h03 .sock.sel { border-color: #e5b863; box-shadow: 0 0 14px rgba(229, 184, 99, 0.55); }
.h03 .sock img { width: 100%; height: 100%; object-fit: cover; }

/* =====================================================================
   04 · DOTA 2 CARVED SLATE DECK (Dota 2 — 0px Flush Top & Bottom)
   ===================================================================== */
.h04 { font-family: 'Barlow', 'DejaVu Sans', sans-serif; }
.h04 .vig { background: linear-gradient(180deg, rgba(6, 9, 13, 0.35) 0%, transparent 10%, transparent 82%, rgba(6, 9, 13, 0.45) 100%); }
.h04 .dota-top {
  position: absolute; top: 0; left: 50%; transform: translateX(-50%);
  display: flex; align-items: stretch; height: 56px;
  box-shadow: 0 8px 26px rgba(0, 0, 0, 0.82);
}
.h04 .dota-wing {
  display: flex; align-items: center; gap: 4px; padding: 5px 12px;
  background: linear-gradient(180deg, #1d232b, #11151b);
  border-bottom: 2px solid #3c4654;
}
.h04 .dota-clock {
  padding: 4px 24px; background: linear-gradient(180deg, #272e38, #141920);
  border-bottom: 2px solid #d4a94d; border-left: 1px solid #485364; border-right: 1px solid #485364;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
}
.h04 .dota-bot {
  position: absolute; bottom: 0; left: 50%; transform: translateX(-50%);
  width: 1120px; height: 174px;
  background-color: #161a20;
  border-top: 2px solid #4d5869; border-left: 2px solid #343d4a; border-right: 2px solid #343d4a;
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.14), 0 -12px 34px rgba(0,0,0,0.84);
  display: grid; grid-template-columns: 168px 1fr 228px;
}
.h04 .dota-gold {
  position: absolute; bottom: 0; right: 24px; height: 64px; padding: 0 24px;
  background: linear-gradient(180deg, #2b2416, #17130b);
  border-top: 2px solid #d9a745; border-left: 2px solid #7d5e22; border-right: 2px solid #7d5e22;
  display: flex; align-items: center; gap: 12px; font-size: 24px; font-weight: 800; color: #fcd34d;
  box-shadow: 0 -6px 22px rgba(0,0,0,0.75);
}

/* =====================================================================
   05 · HADES MYTHIC INK & LAUREL (Hades / Hades II)
   ===================================================================== */
.h05 { font-family: 'P052', 'C059', Georgia, serif; }
.h05 .vig { background: radial-gradient(ellipse at 50% 48%, transparent 50%, rgba(14, 7, 9, 0.58) 100%); }
.h05 .hades-frame {
  position: relative;
  background: linear-gradient(175deg, #1a1417, #0d0a0c);
  border: 2.5px solid #d8ac54;
  box-shadow: inset 0 0 0 3px #090608, inset 0 0 0 4.5px rgba(216, 172, 84, 0.45), 0 12px 28px rgba(0, 0, 0, 0.82);
}
.h05 .hades-ivory {
  background: linear-gradient(180deg, #f3ebda, #dfd2b6);
  color: #1c130d;
  border: 2px solid #c99b44;
  box-shadow: inset 0 0 0 2px #1c130d, 0 10px 26px rgba(0, 0, 0, 0.78);
}
.h05 .hades-tl {
  position: absolute; top: 20px; left: 26px; padding: 14px 24px;
  transform: skewX(-4deg);
}
.h05 .hades-bl {
  position: absolute; bottom: 22px; left: 26px; display: flex; align-items: flex-end; gap: 14px;
}
.h05 .hades-hero {
  position: relative; width: 96px; height: 118px; padding: 4px;
  background: linear-gradient(180deg, #24191d, #100b0d);
  border: 2.5px solid #d8ac54; box-shadow: 0 8px 22px rgba(0,0,0,0.82);
}
.h05 .hades-hero img.fig {
  position: absolute; bottom: 22px; left: 50%; transform: translateX(-50%);
  height: 122px; width: auto; filter: drop-shadow(0 4px 8px rgba(0,0,0,0.85));
}
.h05 .hades-boon {
  position: absolute; bottom: 22px; right: 26px; display: flex; align-items: flex-end; gap: 14px;
}
.h05 .boon-card {
  position: relative; width: 176px; height: 162px; overflow: hidden;
}

/* =====================================================================
   06 · WITCHER WARD MEDALLION (The Witcher 3 — 93% Open Realism)
   ===================================================================== */
.h06 { font-family: 'P052', 'Palatino Linotype', Georgia, serif; }
.h06 .vig {
  background: radial-gradient(ellipse at 50% 50%, transparent 64%, rgba(6, 8, 10, 0.45) 100%);
}
.h06 .w-tl {
  position: absolute; top: 22px; left: 28px; display: flex; align-items: center; gap: 0;
}
.h06 .medallion {
  position: relative; z-index: 4; width: 88px; height: 88px; border-radius: 50%;
  background: radial-gradient(circle at 38% 32%, #47505c, #181c22 68%, #0c0e12);
  border: 3px solid #aeb8c4;
  box-shadow: inset 0 2px 6px rgba(255,255,255,0.35), 0 8px 24px rgba(0,0,0,0.85);
  display: grid; place-items: center; color: #e2e8f0;
}
.h06 .w-bars { margin-left: -18px; padding-left: 26px; display: flex; flex-direction: column; gap: 7px; }
.h06 .taper-bar {
  height: 20px; width: 290px; background: rgba(10, 12, 15, 0.86);
  clip-path: polygon(0 0, 100% 0, calc(100% - 14px) 100%, 0 100%);
  border: 1px solid rgba(186, 196, 208, 0.45); padding: 2px;
}
.h06 .taper-bar i {
  display: block; height: 100%;
  clip-path: polygon(0 0, 100% 0, calc(100% - 11px) 100%, 0 100%);
}
.h06 .w-top-c {
  position: absolute; top: 26px; left: 50%; transform: translateX(-50%);
  width: 440px; text-align: center;
}
.h06 .w-bl {
  position: absolute; bottom: 28px; left: 32px; display: flex; flex-direction: column; gap: 10px;
}
.h06 .w-row { display: flex; align-items: center; gap: 10px; font-size: 16px; }
.h06 .w-br {
  position: absolute; bottom: 28px; right: 32px; display: flex; flex-direction: column; align-items: flex-end; gap: 9px;
}

/* =====================================================================
   07 · TOTAL WAR TAROT BANNER BAR (Total War: Warhammer II)
   ===================================================================== */
.h07 { font-family: 'C059', 'P052', Georgia, serif; }
.h07 .vig { background: linear-gradient(180deg, rgba(10, 12, 14, 0.42) 0%, transparent 14%, transparent 76%, rgba(8, 9, 10, 0.68) 100%); }
.h07 .tw-tl {
  position: absolute; top: 18px; left: 24px; display: flex; align-items: center;
}
.h07 .tw-med {
  position: relative; z-index: 3; width: 96px; height: 96px; border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #3a3f46, #181a1e 72%);
  border: 4px solid #8a7a5c;
  box-shadow: inset 0 0 0 3px #121417, 0 8px 24px rgba(0,0,0,0.85);
  display: grid; place-items: center; color: #e2cfa4;
}
.h07 .tw-scroll {
  margin-left: -24px; padding: 12px 26px 12px 38px;
  background: linear-gradient(180deg, rgba(22, 20, 18, 0.94), rgba(13, 12, 11, 0.96));
  border: 1.5px solid #8c7853; border-left: none;
  box-shadow: 0 8px 22px rgba(0,0,0,0.78);
}
.h07 .tw-bot {
  position: absolute; bottom: 0; left: 50%; transform: translateX(-50%);
  display: flex; align-items: flex-end; gap: 10px; padding: 0 28px 12px;
}
.h07 .tarot {
  position: relative; width: 106px; height: 162px; overflow: hidden;
  background: linear-gradient(180deg, #27221d, #110f0d);
  border: 2px solid #96815b;
  box-shadow: inset 0 0 18px rgba(0,0,0,0.8), 0 8px 22px rgba(0,0,0,0.85);
}
.h07 .tarot.sel { border-color: #f3cf7a; transform: translateY(-10px); box-shadow: 0 0 22px rgba(243,207,122,0.45), 0 12px 26px rgba(0,0,0,0.85); }
.h07 .tarot img.fig { position: absolute; left: 50%; bottom: 16px; transform: translateX(-50%); height: 146px; width: auto; }
.h07 .tw-bar {
  position: absolute; bottom: 0; left: 50%; transform: translateX(-50%);
  width: 1180px; height: 54px; z-index: 1;
  background: linear-gradient(180deg, #2e3238, #171a1f);
  border-top: 2px solid #96815b; border-left: 2px solid #6b5c42; border-right: 2px solid #6b5c42;
}

/* =====================================================================
   08 · GENSHIN CELESTIA FILIGREE (Genshin Impact / HSR)
   ===================================================================== */
.h08 { font-family: 'Barlow', 'DejaVu Sans', sans-serif; }
.h08 .vig { background: radial-gradient(ellipse at 50% 50%, transparent 62%, rgba(12, 18, 28, 0.42) 100%); }
.h08 .cel-glass {
  background: linear-gradient(165deg, rgba(28, 38, 52, 0.80), rgba(18, 25, 36, 0.86));
  border: 1px solid rgba(226, 206, 162, 0.42);
  backdrop-filter: blur(10px);
  box-shadow: inset 0 1px 0 rgba(255, 250, 236, 0.16), 0 10px 28px rgba(6, 10, 18, 0.56);
}
.h08 .ivory-pill {
  background: linear-gradient(180deg, #f3ede0, #e3d9c3);
  color: #1f2430; border: 1px solid #fffaf0; border-radius: 999px;
  font-weight: 800; box-shadow: 0 4px 14px rgba(0, 0, 0, 0.42);
}
.h08 .gen-tl {
  position: absolute; top: 22px; left: 26px; display: flex; align-items: center; gap: 14px;
}
.h08 .gen-party {
  position: absolute; top: 196px; right: 28px; display: flex; flex-direction: column; gap: 16px; align-items: flex-end;
}
.h08 .gp-row { display: flex; align-items: center; gap: 14px; }
.h08 .gp-av {
  position: relative; width: 64px; height: 64px; border-radius: 50%;
  background: radial-gradient(circle at 50% 45%, rgba(236, 228, 212, 0.22), rgba(16, 22, 34, 0.72));
  border: 2px solid rgba(236, 228, 212, 0.75); overflow: hidden;
  box-shadow: 0 6px 18px rgba(0,0,0,0.65);
}
.h08 .gp-av.sel { border-color: #f6d382; box-shadow: 0 0 18px rgba(246, 211, 130, 0.65); transform: scale(1.08); }
.h08 .gp-av img { width: 100%; height: 100%; object-fit: cover; }
.h08 .gen-bot {
  position: absolute; bottom: 24px; left: 50%; transform: translateX(-50%);
  padding: 12px 22px; border-radius: 18px; display: flex; align-items: center; gap: 20px;
}

/* =====================================================================
   09 · RIFTLIGHT v10 IN-GAME (Matches Riftward Approved Camp v10!)
   ===================================================================== */
.h09 { font-family: 'Barlow', 'DejaVu Sans', sans-serif; }
.h09 .vig { background: radial-gradient(ellipse at 50% 46%, transparent 54%, rgba(8, 6, 18, 0.62) 100%); }
.h09 .rv-glass {
  position: relative;
  background-color: rgba(15, 13, 26, 0.86);
  border: 1px solid rgba(203, 188, 255, 0.40);
  box-shadow: inset 0 1px 0 rgba(238, 232, 255, 0.28), inset 0 0 26px rgba(140, 112, 255, 0.14), 0 14px 36px rgba(3, 2, 10, 0.78);
  backdrop-filter: blur(8px);
}
.h09 .rv-glass::after {
  content: ""; position: absolute; left: 12%; right: 12%; top: -1px; height: 2px;
  background: linear-gradient(90deg, transparent, #cbbcff, #56e8ff, #cbbcff, transparent);
}
.h09 .rv-top {
  position: absolute; top: 18px; left: 50%; transform: translateX(-50%);
  padding: 10px 26px; border-radius: 4px; display: flex; align-items: center; gap: 22px;
}
.h09 .rv-pillar {
  position: relative; width: 82px; padding: 10px 6px 8px; text-align: center;
  border-radius: 4px; border: 1px solid rgba(203, 188, 255, 0.35);
  background: linear-gradient(180deg, rgba(86, 232, 255, 0.14), rgba(14, 12, 24, 0.90) 48%);
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.75);
}
.h09 .rv-pillar.sel {
  border-color: #67e8f9;
  background: linear-gradient(180deg, rgba(168, 128, 255, 0.32), rgba(16, 13, 30, 0.94) 55%);
  box-shadow: 0 0 22px rgba(168, 128, 255, 0.45), 0 10px 26px rgba(0,0,0,0.8);
}

/* =====================================================================
   10 · GRAND WAR-TABLE (Age of Empires IV / Baldur's Gate 3)
   ===================================================================== */
.h10 { font-family: 'P052', 'Palatino Linotype', Georgia, serif; }
.h10 .vig { background: radial-gradient(ellipse at 50% 48%, transparent 52%, rgba(16, 11, 7, 0.62) 100%); }
.h10 .aoe-plate {
  position: relative;
  background-color: #191410;
  border: 1.5px solid #c69f55;
  box-shadow: inset 0 0 0 4px rgba(18, 14, 10, 0.9), inset 0 0 0 5px rgba(198, 159, 85, 0.35), 0 12px 32px rgba(0, 0, 0, 0.8);
}
.h10 .aoe-tl {
  position: absolute; top: 20px; left: 26px; padding: 12px 26px; display: flex; align-items: center; gap: 20px;
}
.h10 .aoe-tr {
  position: absolute; top: 20px; right: 26px; padding: 12px 24px; display: flex; align-items: center; gap: 22px;
  font-family: 'Barlow', sans-serif; font-size: 19px; font-weight: 700;
}
.h10 .aoe-bl {
  position: absolute; bottom: 20px; left: 26px; padding: 14px 18px; display: flex; align-items: center; gap: 14px;
}
.h10 .aoe-br {
  position: absolute; bottom: 20px; right: 26px; padding: 14px 20px; display: flex; align-items: center; gap: 18px;
}
"""

RENDERER_JS = r"""
const CONCEPTS = __CONCEPTS_JSON__;

function getImgs() {
  const keys = ['bg','kaede','juno','orrin','lysa','figKaede','figHilde','figIlyra','figAurel','figBrann',
    'figJuno','figOrrin','figLysa','iRift','iEmber','iCrown','iBoots','iCodex','iFrost',
    'eKnight','eSlime','eWisp','tBrass','tStone','tLeather','tWalnut','tIron','tGlass'];
  const m = {};
  for (const k of keys) { const el = document.getElementById('img-' + k); m[k] = el ? el.src : ''; }
  return m;
}

const gi = (name, size = 18, color = '') =>
  `<svg class="gi" style="width:${size}px;height:${size}px;${color ? 'color:' + color : ''}"><use href="#gi-${name}"/></svg>`;

const SQUAD = [
  { id: 'kaede', fig: 'figKaede', name: 'Kaede', title: 'Blade Dancer', lv: 6, hp: 92, mp: 77, star: true, dps: '4.8k', pct: 100, col: '#f59e0b' },
  { id: 'juno',  fig: 'figJuno',  name: 'Juno',  title: 'Sharpshooter', lv: 4, hp: 100, mp: 64, star: false, dps: '3.1k', pct: 65, col: '#38bdf8' },
  { id: 'orrin', fig: 'figOrrin', name: 'Orrin', title: 'Rift Seer',    lv: 3, hp: 88, mp: 94, star: false, dps: '1.9k', pct: 40, col: '#c084fc' },
  { id: 'lysa',  fig: 'figLysa',  name: 'Lysa',  title: 'Frost Weaver', lv: 3, hp: 100, mp: 48, star: false, dps: '1.4k', pct: 29, col: '#34d399' },
];

const OFFERS = [
  { fig: 'figHilde', name: 'Hilde', role: 'STR · Heavy', cost: 70,  col: '#f87171', border: '#a3483b' },
  { fig: 'figIlyra', name: 'Ilyra', role: 'INT · Celestial', cost: 130, col: '#60a5fa', border: '#3e73a8' },
  { fig: 'figAurel', name: 'Aurel', role: 'STR · Celestial', cost: 180, col: '#fbbf24', border: '#b88b35' },
];

const STASH = [
  { img: 'iRift', cls: 'rr-rare' },
  { img: 'iEmber', cls: 'rr-epic' },
  { img: 'iCrown', cls: 'rr-leg' },
  { img: 'iBoots', cls: 'rr-unc' },
  { img: 'iCodex', cls: 'rr-rare' },
  null,
];

function kaedeDrawer(A, opts) {
  const { bg, border, accent, ink = '#f2ece0', sub = '#a89f92', well = 'rgba(0,0,0,0.42)' } = opts;
  return `
    <div style="display:flex;align-items:center;gap:24px;width:100%;height:100%">
      <div style="position:relative;flex:none;width:134px;height:152px;border:2px solid ${accent};background:radial-gradient(circle at 50% 35%,rgba(255,255,255,0.12),rgba(0,0,0,0.85));overflow:hidden">
        <img src="${A.figKaede}" style="position:absolute;left:50%;top:0;transform:translateX(-50%);height:166px;width:auto">
        <div style="position:absolute;bottom:0;left:0;right:0;padding:4px 8px;background:rgba(0,0,0,0.8);display:flex;justify-content:space-between;font-size:13px;font-weight:800;color:${accent}">
          <span>LV 6</span><span>AGI</span>
        </div>
      </div>
      <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:10px">
        <div style="display:flex;align-items:center;justify-content:space-between">
          <div>
            <span style="font-size:26px;font-weight:800;color:${ink};letter-spacing:0.03em">KAEDE</span>
            <span style="margin-left:12px;font-size:14px;color:${sub};letter-spacing:0.08em;text-transform:uppercase">Blade Dancer · Piercing</span>
          </div>
          <div style="display:flex;gap:10px;font-size:14px;font-weight:700">
            <span style="padding:7px 14px;background:${accent};color:#100c08;border-radius:3px">${gi('star',14)} Pick Talent</span>
            <span style="padding:7px 14px;background:${well};border:1px solid ${border};color:${ink};border-radius:3px">${gi('swords',14)} Train 85g</span>
            <span style="padding:7px 14px;background:${well};border:1px solid ${border};color:${ink};border-radius:3px">[M] Move</span>
            <span style="padding:7px 14px;background:${well};border:1px solid ${border};color:${sub};border-radius:3px">Sell 47g</span>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(6,1fr);gap:10px">
          ${[['DAMAGE','118',ink],['SPEED','1.75/s',ink],['RANGE','3.5',ink],['CRIT','31%','#fbbf24'],['AGILITY','44','#4ade80'],['MANA','77 / 100','#60a5fa']].map(([k,v,c])=>`
            <div style="padding:7px 10px;background:${well};border-left:2px solid ${accent}">
              <div style="font-size:11px;letter-spacing:0.08em;color:${sub}">${k}</div>
              <div class="num" style="font-size:18px;font-weight:800;color:${c};margin-top:2px">${v}</div>
            </div>`).join('')}
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between">
          <div style="display:flex;gap:8px;font-size:13px;font-weight:700">
            <span style="padding:5px 12px;background:${well};border:1px solid ${border};color:${ink}">Lv1 · Gale Step</span>
            <span style="padding:5px 12px;background:rgba(245,158,11,0.22);border:1.5px solid #f59e0b;color:#fde68a">${gi('star',13)} Lv4 · Talent Ready</span>
            <span style="padding:5px 12px;background:${well};border:1px solid rgba(255,255,255,0.12);color:${sub}">${gi('lock',12)} Lv7</span>
            <span style="padding:5px 12px;background:${well};border:1px solid rgba(255,255,255,0.12);color:${sub}">${gi('lock',12)} Lv10</span>
          </div>
          <div style="display:flex;gap:7px">
            ${['iRift','iEmber','iBoots'].map((k,i)=>`<img src="${A[k]}" style="width:42px;height:42px;border:2px solid ${i===0?'#38bdf8':i===1?'#c084fc':'#4ade80'};border-radius:3px">`).join('')}
            ${[0,1,2].map(()=>`<span style="width:42px;height:42px;background:${well};border:1px solid rgba(255,255,255,0.18);border-radius:3px"></span>`).join('')}
          </div>
        </div>
      </div>
    </div>`;
}

function renderScene(id, mode, A) {
  const hero = mode === 'hero';

  // ===== 01 · HEXTECH FILIGREE (TFT / League of Legends) =====
  if (id === '01') return `
    <div class="scene h01">
      <img class="bg-img" src="${A.bg}">
      <div class="vig"></div>
      <div class="hex-progress"><i></i></div>

      <!-- Sculpted Hextech Top Wave Crest -->
      <div class="hex-crest">
        <svg viewBox="0 0 510 74" style="position:absolute;inset:0;width:100%;height:100%;filter:drop-shadow(0 8px 22px rgba(0,0,0,0.82))">
          <polygon points="10,0 500,0 456,66 54,66" fill="#09151d" stroke="#c8aa6e" stroke-width="2.2"/>
          <polygon points="22,6 488,6 449,60 61,60" fill="none" stroke="#c8aa6e" stroke-opacity="0.38" stroke-width="1"/>
          <polygon points="255,61 264,70 255,74 246,70" fill="#c8aa6e"/>
        </svg>
        <div class="hex-crest-in">
          <div class="gold-orb-btn lit" style="width:42px;height:42px;font-size:15px">${gi('pause',16)}</div>
          <div style="text-align:center">
            <div style="font-size:11px;letter-spacing:0.22em;color:#c8aa6e;text-transform:uppercase">The Crossroads · Adv I</div>
            <div class="num" style="font-size:24px;font-weight:800;color:#f7eedc;letter-spacing:0.06em">WAVE 5 <span style="font-size:15px;color:#8fa6b5">/ 25</span></div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;border-left:1px solid rgba(200,170,110,0.35);padding-left:16px">
            <img src="${A.eKnight}" style="width:32px;height:32px;border-radius:50%;border:1.5px solid #c8aa6e">
            <div style="font-family:Barlow,sans-serif;font-size:13px;font-weight:700;color:#5eead4">2× LIVE</div>
          </div>
        </div>
      </div>

      <!-- Top-Right Economy Pill -->
      <div class="tft-res num">
        <span style="color:#f5d061;display:flex;align-items:center;gap:7px">${gi('coins',20)} 145</span>
        <span style="color:#fb7185;display:flex;align-items:center;gap:7px">${gi('heart',20)} 18</span>
        <span style="color:#c4b5fd;display:flex;align-items:center;gap:7px">${gi('crystal',20)} 24</span>
        <span style="color:#5eead4;display:flex;align-items:center;gap:7px">${gi('banner',19)} 4/5</span>
        <span style="color:#c8aa6e;padding-left:8px;border-left:1px solid rgba(200,170,110,0.3)">${gi('gear',20)}</span>
      </div>

      <!-- Left TFT-style Floating Hex Badges (ZERO box behind them!) -->
      <div class="tft-left">
        ${[
          ['hammer', 'Builder', 'Idle · [F]', '#5eead4'],
          ['scroll', 'Contracts', '2 / 5 Active', '#c8aa6e'],
          ['anvil', 'Armoury', 'Merge Ready', '#f59e0b'],
          ['swords', 'DPS Lead', 'Kaede · 4.8k', '#fb7185'],
        ].map(([ic, t, s, col]) => `
          <div class="hex-badge-row">
            <div class="hex-ico-wrap"><div class="hex-ico" style="color:${col}">${gi(ic,22)}</div></div>
            <div class="ts-crisp" style="background:linear-gradient(90deg,rgba(6,14,20,0.72),rgba(6,14,20,0.3) 75%,transparent);padding:5px 18px 5px 10px;margin-left:-8px;border-radius:0 8px 8px 0">
              <div style="font-family:Barlow,sans-serif;font-size:15px;font-weight:800;color:#f5efe2">${t}</div>
              <div style="font-family:Barlow,sans-serif;font-size:13px;color:${col};font-weight:600">${s}</div>
            </div>
          </div>`).join('')}
      </div>

      <!-- Right TFT-style Floating Frameless Party Roster -->
      <div class="tft-right">
        ${SQUAD.map((u, idx) => `
          <div class="tft-unit">
            <div class="ts-crisp" style="text-align:right">
              <div style="font-family:Barlow,sans-serif;font-size:16px;font-weight:800;color:${idx===0?'#67e8f9':'#f4eee1'}">${u.name}</div>
              <div class="num" style="font-family:Barlow,sans-serif;font-size:13px;color:#c8aa6e;font-weight:700">Lv ${u.lv} · ${u.dps}</div>
            </div>
            <div class="tft-ring ${idx===0?'sel':''}">
              ${u.star ? `<span class="star-pip" style="top:-4px;right:-4px">${gi('star',12)}</span>` : ''}
              <img src="${A[u.id]}">
            </div>
          </div>`).join('')}
      </div>

      <!-- Bottom Flush Hextech Dock -->
      <div class="hex-dock">
        ${hero ? kaedeDrawer(A, { bg:'#09151d', border:'#8c7344', accent:'#c8aa6e' }) : `
          <div style="display:flex;flex-direction:column;justify-content:space-between;width:146px;padding-right:14px;border-right:1px solid rgba(200,170,110,0.3)">
            <div style="font-size:12px;letter-spacing:0.18em;color:#c8aa6e;text-transform:uppercase">Tavern [T]</div>
            <div style="padding:10px 8px;background:linear-gradient(180deg,#163240,#0c1c25);border:1.5px solid #c8aa6e;text-align:center;font-family:Barlow,sans-serif;font-size:14px;font-weight:800;color:#f5e6c4;white-space:nowrap">${gi('reroll',15)} Reroll 5g</div>
            <div style="padding:8px 8px;background:rgba(255,255,255,0.04);border:1px solid rgba(200,170,110,0.35);text-align:center;font-family:Barlow,sans-serif;font-size:13px;font-weight:700;color:#b8c7d1;white-space:nowrap">${gi('lock',13)} Lock Shop</div>
          </div>
          ${OFFERS.map(o => `
            <div class="tcard" style="border-color:${o.border}">
              <img class="fig" src="${A[o.fig]}">
              <div class="tcard-grad"></div>
              <div class="tcard-meta">
                <div>
                  <div style="font-size:21px;font-weight:800;color:#fbf4e4;letter-spacing:0.03em">${o.name}</div>
                  <div style="font-family:Barlow,sans-serif;font-size:13px;color:${o.col};font-weight:700;margin-top:2px">${o.role}</div>
                </div>
                <div class="num" style="display:inline-flex;align-items:center;gap:6px;padding:4px 11px;background:rgba(9,20,26,0.88);border:1px solid #c8aa6e;color:#f5d061;font-family:Barlow,sans-serif;font-size:16px;font-weight:800;width:fit-content">${gi('coins',15)} ${o.cost}</div>
              </div>
            </div>`).join('')}
          <div style="width:176px;padding-left:14px;border-left:1px solid rgba(200,170,110,0.3);display:flex;flex-direction:column;justify-content:space-between">
            <div style="display:flex;justify-content:space-between;font-size:12px;letter-spacing:0.12em;color:#c8aa6e"><span>STASH</span><span style="color:#5eead4">MERGE</span></div>
            <div style="display:grid;grid-template-columns:repeat(3,48px);gap:7px">
              ${STASH.map(s=>`<div class="${s?s.cls:''}" style="width:48px;height:48px;background:#071017;border:1.5px solid rgba(200,170,110,0.4);overflow:hidden">${s?`<img src="${A[s.img]}" style="width:100%;height:100%;object-fit:cover">`:''}</div>`).join('')}
            </div>
          </div>
        `}
      </div>
    </div>`;

  // ===== 02 · ELDEN WHISPER (Elden Ring — Ultra-Minimalist Hairline) =====
  if (id === '02') return `
    <div class="scene h02">
      <img class="bg-img" src="${A.bg}">
      <div class="vig"></div>

      <!-- Top Tapered Gold Compass Line -->
      <div class="elden-top ts-crisp">
        <div style="display:flex;align-items:baseline;justify-content:center;gap:18px;margin-bottom:7px">
          <span style="font-size:13px;letter-spacing:0.26em;color:#cbb88a;text-transform:uppercase">The Crossroads</span>
          <span style="font-size:24px;letter-spacing:0.18em;color:#f4ecda">WAVE V <span style="font-size:15px;color:#9d8e6f">/ XXV</span></span>
          <span style="font-family:Barlow,sans-serif;font-size:13px;letter-spacing:0.12em;color:#d9b56c">2× · RIFT KNIGHT</span>
        </div>
        <div class="gold-rule"></div>
        <div style="display:flex;justify-content:center;gap:28px;margin-top:6px;font-family:Barlow,sans-serif;font-size:12px;color:#b8ad96;letter-spacing:0.1em">
          <span>NEXT: 13 SLIME · 6 WISP</span>
          <span>SPACE · PAUSE</span>
        </div>
      </div>

      <!-- Top-Right Clean Serif Counters (NO boxes!) -->
      <div class="elden-res ts-crisp num">
        <span style="display:flex;align-items:center;gap:7px;color:#ebd088">${gi('coins',18)} 145</span>
        <span style="display:flex;align-items:center;gap:7px;color:#df8888">${gi('heart',18)} 18</span>
        <span style="display:flex;align-items:center;gap:7px;color:#c9b4ea">${gi('crystal',18)} 24</span>
        <span style="display:flex;align-items:center;gap:7px;color:#c4b89e">${gi('banner',17)} 4/5</span>
      </div>

      <!-- Top-Left Whisper DPS Tally (just text + fading gold line) -->
      <div style="position:absolute;top:28px;left:34px;width:230px" class="ts-crisp">
        <div style="font-size:11px;letter-spacing:0.22em;color:#b8a578;margin-bottom:6px">DAMAGE · WAVE V</div>
        <div class="gold-rule" style="margin-bottom:8px;opacity:0.6"></div>
        ${SQUAD.map(u=>`
          <div style="display:flex;align-items:center;justify-content:space-between;font-family:Barlow,sans-serif;font-size:14px;margin-top:4px;color:#e6dfd0">
            <span>${u.name}</span><span class="num" style="color:#c4b389">${u.dps}</span>
          </div>`).join('')}
      </div>

      <!-- Bottom-Left Elden-style Equipment Cross / Hero Emblems -->
      <div class="elden-bl">
        <div style="display:flex;gap:10px;align-items:flex-end">
          ${SQUAD.map((u,idx)=>`
            <div style="display:flex;flex-direction:column;align-items:center;gap:6px">
              <div class="elden-slot ${idx===0?'sel':''}">
                ${u.star ? `<span class="star-pip" style="top:4px;right:4px;width:18px;height:18px;font-size:10px">${gi('star',10)}</span>` : ''}
                <img src="${A[u.fig]}">
                <div style="position:absolute;inset:0;background:linear-gradient(0deg,rgba(8,7,5,0.92),transparent 48%)"></div>
                <div style="position:absolute;bottom:4px;left:6px;right:6px;display:flex;justify-content:space-between;font-family:Barlow,sans-serif;font-size:12px;font-weight:700">
                  <span>${u.name}</span><span style="color:#d6be86">${u.lv}</span>
                </div>
              </div>
              <div style="width:74px;height:3px;background:rgba(20,16,12,0.85);border:0.5px solid rgba(176,154,106,0.4)"><i style="display:block;height:100%;width:${u.hp}%;background:#9e2a2a"></i></div>
            </div>`).join('')}
        </div>
        <div class="ts-crisp" style="padding-bottom:14px;font-family:Barlow,sans-serif;font-size:14px;color:#d6c8a8">
          <div style="display:flex;align-items:center;gap:8px"><span class="keycap">F</span> ${gi('hammer',15,'#d6be86')} Builder Idle</div>
          <div style="display:flex;align-items:center;gap:8px;margin-top:6px"><span class="keycap">P</span> ${gi('scroll',15,'#c9b4ea')} Portal · 2/5 Pacts</div>
        </div>
      </div>

      <!-- Bottom-Right Minimal Tavern & Stash Strip (OR Kaede Selected) -->
      ${hero ? `
        <div style="position:absolute;bottom:28px;right:34px;width:960px;height:186px;padding:16px 24px;background:linear-gradient(180deg,rgba(14,12,9,0.90),rgba(9,8,6,0.95));border-top:1px solid #b8a06b;border-bottom:1px solid #b8a06b">
          ${kaedeDrawer(A, { bg:'#0e0c09', border:'rgba(184,160,107,0.45)', accent:'#d6be86' })}
        </div>
      ` : `
        <div class="elden-br">
          <div class="ts-crisp" style="display:flex;gap:18px;font-size:12px;letter-spacing:0.2em;color:#cbb88a">
            <span>[T] SUMMON TAVERN</span>
            <span>[R] REROLL 5G</span>
            <span>[I] ARMOURY · MERGE</span>
          </div>
          <div class="elden-bar">
            ${OFFERS.map(o=>`
              <div style="display:flex;align-items:center;gap:12px;padding-right:16px;border-right:1px solid rgba(176,154,106,0.28)">
                <div style="width:52px;height:66px;border:1px solid rgba(176,154,106,0.55);background:#0c0a08;overflow:hidden">
                  <img src="${A[o.fig]}" style="width:100%;height:100%;object-fit:cover;object-position:top">
                </div>
                <div>
                  <div style="font-size:17px;color:#f3ebd8;letter-spacing:0.06em">${o.name}</div>
                  <div class="num" style="font-family:Barlow,sans-serif;font-size:15px;font-weight:700;color:#e6c473;margin-top:4px">${gi('coins',14)} ${o.cost}</div>
                </div>
              </div>`).join('')}
            <div style="display:flex;gap:6px;padding-left:4px">
              ${STASH.slice(0,4).map(s=>`<img src="${A[s.img]}" class="${s.cls}" style="width:44px;height:44px;border:1px solid;background:#0a0806">`).join('')}
            </div>
          </div>
        </div>
      `}
    </div>`;

  // ===== 03 · DIABLO SCULPTED ALTAR (Diablo III / IV — Glowing Liquid Globes!) =====
  if (id === '03') return `
    <div class="scene h03">
      <img class="bg-img" src="${A.bg}">
      <div class="vig"></div>

      <!-- Top-Right Minimal Gothic Area & Wave Readout (Top-Left & Center 100% Open!) -->
      <div class="diablo-tr ts-crisp">
        <div style="font-size:21px;letter-spacing:0.18em;color:#e8d4ad;text-transform:uppercase">The Crossroads</div>
        <div style="font-family:Barlow,sans-serif;font-size:15px;color:#d49e52;font-weight:700;margin-top:4px">
          WAVE 5 / 25 &nbsp;·&nbsp; RIFT KNIGHT &nbsp;·&nbsp; 2×
        </div>
        <div style="font-family:Barlow,sans-serif;font-size:13px;color:#b8aa99;margin-top:6px;display:flex;justify-content:flex-end;gap:14px">
          <span>${gi('crystal',14,'#c084fc')} 24</span>
          <span>${gi('banner',14,'#86efac')} 4/5</span>
          <span>${gi('scroll',14,'#d4a44a')} 2/5 Pacts</span>
        </div>
        <div style="margin-top:14px;padding-top:10px;border-top:1px solid rgba(180,140,86,0.35);font-family:Barlow,sans-serif;font-size:13px;color:#d6c9b8">
          ${SQUAD.slice(0,3).map(u=>`<div style="display:flex;justify-content:flex-end;gap:12px;margin-top:3px"><span style="color:#a89b8c">${u.name}</span><b class="num" style="color:#f0c470">${u.dps}</b></div>`).join('')}
        </div>
      </div>

      <!-- Flush Sculpted Bottom Wrought-Iron Altar Flanked by Liquid Glass Globes + Iron Cradles -->
      <div class="altar-wrap">
        <svg viewBox="0 0 90 160" style="width:76px;height:152px;margin-right:-26px;margin-bottom:4px;z-index:5;filter:drop-shadow(0 6px 14px #000)">
          <path d="M88,158 L12,158 C24,132 10,98 30,68 C18,52 24,26 48,14 C36,36 42,56 62,64 C48,86 58,120 88,136 Z" fill="#1e1a1c" stroke="#7d623f" stroke-width="2.5"/>
          <path d="M78,146 C44,126 36,92 52,68" fill="none" stroke="#c89e54" stroke-width="1.4" opacity="0.65"/>
        </svg>
        <!-- Left Crimson Ward Life Globe -->
        <div class="orb">
          <div class="orb-liquid" style="height:86%;background:radial-gradient(circle at 40% 30%,#ff4d6d,#b91c1c 48%,#5c0814 90%)"></div>
          <div class="orb-gloss"></div>
          <div class="orb-txt">
            <div style="font-size:11px;letter-spacing:0.2em;color:#ffd5dc">WARD</div>
            <div class="num" style="font-size:38px;font-weight:900;color:#fff;line-height:1">18</div>
            <div class="num" style="font-size:13px;color:#fca5a5">/ 20</div>
          </div>
        </div>

        <!-- Center Carved Wrought-Iron Action & Hero Altar -->
        <div class="iron-deck" style="background-image:linear-gradient(180deg,rgba(24,18,20,0.88),rgba(12,9,11,0.96)),url('${A.tIron}');background-size:256px">
          ${hero ? kaedeDrawer(A, { bg:'#140f12', border:'#7d623f', accent:'#d4a44a' }) : `
            <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid rgba(168,132,78,0.3);padding-bottom:8px">
              <div style="display:flex;align-items:center;gap:14px;font-family:Barlow,sans-serif;font-size:13px;font-weight:700;color:#d6bfa0">
                <span style="padding:4px 12px;background:rgba(185,28,28,0.35);border:1px solid #d4a44a;color:#fef0d6">${gi('pause',12)} 2× SPEED</span>
                <span>${gi('hammer',14,'#d4a44a')} Builder [F]</span>
                <span>${gi('reroll',14,'#d4a44a')} Reroll 5g</span>
              </div>
              <div style="display:flex;align-items:center;gap:8px;font-family:Barlow,sans-serif;font-size:13px;color:#c9b49a">
                <img src="${A.eKnight}" style="width:24px;height:24px;border-radius:3px;border:1px solid #8a6c42">
                <span>Next W6: 13 Slime · 6 Wisp</span>
              </div>
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:14px">
              <div style="display:flex;gap:8px">
                ${SQUAD.map((u,idx)=>`
                  <div class="sock ${idx===0?'sel':''}">
                    ${u.star ? `<span class="star-pip" style="top:2px;right:2px;width:16px;height:16px;font-size:9px">${gi('star',9)}</span>` : ''}
                    <img src="${A[u.id]}">
                    <span class="num" style="position:absolute;bottom:2px;right:3px;font-family:Barlow,sans-serif;font-size:11px;font-weight:800;background:rgba(0,0,0,0.8);padding:0 4px;color:#f3cf80">${u.lv}</span>
                  </div>`).join('')}
              </div>
              <div style="width:2px;height:56px;background:linear-gradient(180deg,transparent,#7d623f,transparent)"></div>
              <div style="display:flex;gap:8px">
                ${OFFERS.map(o=>`
                  <div style="display:flex;align-items:center;gap:8px;padding:4px 10px 4px 4px;background:#0e0a0c;border:1.5px solid #6b5438">
                    <img src="${A[o.fig]}" style="width:46px;height:54px;object-fit:cover;object-position:top">
                    <div style="font-family:Barlow,sans-serif">
                      <div style="font-size:14px;font-weight:800;color:#f3e5cc">${o.name}</div>
                      <div class="num" style="font-size:13px;font-weight:800;color:#f5c85b;margin-top:2px">${gi('coins',12)} ${o.cost}</div>
                    </div>
                  </div>`).join('')}
              </div>
              <div style="display:grid;grid-template-columns:repeat(3,30px);gap:4px">
                ${STASH.map(s=>`<div class="${s?s.cls:''}" style="width:30px;height:30px;background:#090608;border:1.5px solid #59452d;overflow:hidden">${s?`<img src="${A[s.img]}" style="width:100%;height:100%;object-fit:cover">`:''}</div>`).join('')}
              </div>
            </div>
          `}
        </div>

        <!-- Right Molten Gold Treasury Globe -->
        <div class="orb">
          <div class="orb-liquid" style="height:78%;background:radial-gradient(circle at 40% 30%,#fef08a,#d97706 48%,#6b2f05 92%)"></div>
          <div class="orb-gloss"></div>
          <div class="orb-txt">
            <div style="font-size:11px;letter-spacing:0.2em;color:#fef3c7">GOLD</div>
            <div class="num" style="font-size:38px;font-weight:900;color:#fff;line-height:1">145</div>
            <div style="font-size:12px;color:#fde68a">[T] TAVERN</div>
          </div>
        </div>
        <svg viewBox="0 0 90 160" style="width:76px;height:152px;margin-left:-26px;margin-bottom:4px;z-index:5;transform:scaleX(-1);filter:drop-shadow(0 6px 14px #000)">
          <path d="M88,158 L12,158 C24,132 10,98 30,68 C18,52 24,26 48,14 C36,36 42,56 62,64 C48,86 58,120 88,136 Z" fill="#1e1a1c" stroke="#7d623f" stroke-width="2.5"/>
          <path d="M78,146 C44,126 36,92 52,68" fill="none" stroke="#c89e54" stroke-width="1.4" opacity="0.65"/>
        </svg>
      </div>
    </div>`;

  // ===== 04 · DOTA 2 CARVED SLATE DECK (Dota 2 — 0px Flush Top & Bottom) =====
  if (id === '04') return `
    <div class="scene h04">
      <img class="bg-img" src="${A.bg}">
      <div class="vig"></div>

      <!-- Flush 0px Top Dota Match Bar -->
      <div class="dota-top">
        <div class="dota-wing">
          ${SQUAD.map((u,idx)=>`
            <div style="position:relative;width:54px;height:40px;overflow:hidden;border-bottom:3px solid ${idx===0?'#4ade80':u.col}">
              <img src="${A[u.id]}" style="width:100%;height:100%;object-fit:cover">
              <span class="num" style="position:absolute;bottom:1px;right:3px;font-size:11px;font-weight:800;text-shadow:0 1px 3px #000">${u.lv}</span>
            </div>`).join('')}
        </div>
        <div class="dota-clock">
          <div class="num" style="font-size:20px;font-weight:900;color:#f8fafc;line-height:1">W5 <span style="font-size:13px;color:#94a3b8">/ 25</span></div>
          <div style="font-size:11px;font-weight:700;color:#d4a94d;letter-spacing:0.08em">2× · ELITE</div>
        </div>
        <div class="dota-wing" style="gap:10px;padding:5px 16px">
          <img src="${A.eKnight}" style="width:32px;height:32px;border-radius:3px;border:1px solid #f59e0b">
          <img src="${A.eSlime}" style="width:28px;height:28px;border-radius:3px;opacity:0.8">
          <img src="${A.eWisp}" style="width:28px;height:28px;border-radius:3px;opacity:0.8">
          <div style="border-left:1px solid #3c4654;padding-left:12px;display:flex;gap:12px;font-size:15px;font-weight:800" class="num">
            <span style="color:#fb7185">${gi('heart',15)} 18</span>
            <span style="color:#c084fc">${gi('crystal',15)} 24</span>
            <span style="color:#4ade80">${gi('banner',14)} 4/5</span>
          </div>
        </div>
      </div>

      <!-- Top-Left Minimal Dota K/D/A-style Damage Readout -->
      <div class="ts-crisp" style="position:absolute;top:14px;left:20px;font-size:14px;font-weight:700;color:#cbd5e1">
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:8px;color:#94a3b8">
          ${gi('gear',18)} ${gi('menu',18)} <span>THE CROSSROADS · ADV 1</span>
        </div>
        ${SQUAD.map(u=>`<div style="display:flex;gap:10px;font-size:13px;margin-top:2px"><span style="width:52px;color:#94a3b8">${u.name}</span><span class="num" style="color:#f8fafc">${u.dps}</span></div>`).join('')}
      </div>

      <!-- Flush 0px Bottom Dota Command Deck (real baked stone texture!) -->
      <div class="dota-bot" style="background-image:linear-gradient(180deg,rgba(24,29,36,0.88),rgba(13,16,21,0.96)),url('${A.tStone}');background-size:256px">
        <!-- Left Tall Hero Portrait Bust -->
        <div style="position:relative;border-right:2px solid #2e3642;background:radial-gradient(circle at 50% 35%,#293342,#0d1015 85%);overflow:hidden">
          <img src="${A.figKaede}" style="position:absolute;left:50%;top:0;transform:translateX(-50%);height:192px;width:auto">
          <div style="position:absolute;bottom:8px;left:8px;width:30px;height:30px;border-radius:50%;background:#11151b;border:2px solid #d4a94d;display:grid;place-items:center;font-weight:900;font-size:14px;color:#fcd34d">6</div>
          <div style="position:absolute;top:6px;left:0;right:0;text-align:center;font-size:12px;font-weight:800;letter-spacing:0.12em;text-shadow:0 1px 4px #000">KAEDE</div>
        </div>

        <!-- Center Tavern Offers (General) OR Abilities+Stats (Hero) + Full-Bleed HP/Mana Bars -->
        <div style="padding:12px 18px;display:flex;flex-direction:column;justify-content:space-between">
          ${hero ? `
            <div style="display:flex;justify-content:space-between;align-items:center">
              <div style="display:flex;gap:10px">
                ${[['T1','Gale Step','#4ade80'],['★ T2','Pick Now','#f59e0b'],['T3','Lv 7','#64748b'],['T4','Lv 10','#64748b']].map(([k,n,c])=>`
                  <div style="width:128px;height:76px;padding:8px;background:#0e1217;border:1.5px solid ${c};display:flex;flex-direction:column;justify-content:space-between">
                    <span style="font-size:11px;font-weight:800;color:${c}">${k}</span>
                    <span style="font-size:14px;font-weight:700">${n}</span>
                  </div>`).join('')}
              </div>
              <div style="display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:800">
                <span style="padding:6px 14px;background:#1e293b;border:1px solid #d4a94d;color:#fde68a">Train 85g</span>
                <span style="padding:6px 14px;background:#1e293b;border:1px solid #475569">Move [M]</span>
              </div>
            </div>
          ` : `
            <div style="display:flex;gap:12px;align-items:stretch;height:96px">
              ${OFFERS.map(o=>`
                <div style="flex:1;position:relative;overflow:hidden;background:#0e1217;border:1.5px solid #3c4654;display:flex;align-items:center;gap:10px;padding:6px 10px">
                  <img src="${A[o.fig]}" style="width:60px;height:84px;object-fit:cover;object-position:top">
                  <div>
                    <div style="font-size:16px;font-weight:800;color:#f8fafc">${o.name}</div>
                    <div style="font-size:12px;color:${o.col};font-weight:600">${o.role}</div>
                    <div class="num" style="font-size:15px;font-weight:900;color:#fcd34d;margin-top:4px">${gi('coins',13)} ${o.cost}</div>
                  </div>
                </div>`).join('')}
              <div style="width:82px;display:flex;flex-direction:column;gap:6px">
                <div style="flex:1;display:grid;place-items:center;background:#1d2530;border:1px solid #d4a94d;font-size:13px;font-weight:800;color:#fcd34d">${gi('reroll',14)} 5g</div>
                <div style="flex:1;display:grid;place-items:center;background:#151a22;border:1px solid #3b4454;font-size:12px;font-weight:700;color:#94a3b8">${gi('hammer',14)} [F]</div>
              </div>
            </div>
          `}
          <!-- Iconic Dota 2 Full-Bleed Green & Blue Bars -->
          <div style="display:flex;flex-direction:column;gap:5px">
            <div style="position:relative;height:24px;background:#0b1a10;border:1px solid #166534;overflow:hidden">
              <i style="display:block;width:92%;height:100%;background:linear-gradient(180deg,#4ade80,#15803d)"></i>
              <span class="num" style="position:absolute;inset:0;display:grid;place-items:center;font-size:14px;font-weight:900;text-shadow:0 1px 3px #000">118 DMG · 1.75/s · 31% CRIT</span>
            </div>
            <div style="position:relative;height:20px;background:#0a1526;border:1px solid #1e40af;overflow:hidden">
              <i style="display:block;width:77%;height:100%;background:linear-gradient(180deg,#60a5fa,#1d4ed8)"></i>
              <span class="num" style="position:absolute;inset:0;display:grid;place-items:center;font-size:13px;font-weight:800;text-shadow:0 1px 3px #000">77 / 100 MANA &nbsp;·&nbsp; +4.4/s</span>
            </div>
          </div>
        </div>

        <!-- Right Flush 3x2 Recessed Relic Grid -->
        <div style="padding:14px;border-left:2px solid #2e3642;display:flex;flex-direction:column;justify-content:space-between">
          <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:800;color:#94a3b8;letter-spacing:0.08em"><span>ITEMS</span><span style="color:#4ade80">MERGE [I]</span></div>
          <div style="display:grid;grid-template-columns:repeat(3,60px);gap:6px">
            ${STASH.map(s=>`<div class="${s?s.cls:''}" style="width:60px;height:56px;background:#0b0e12;border:2px solid #2d3542;overflow:hidden">${s?`<img src="${A[s.img]}" style="width:100%;height:100%;object-fit:cover">`:''}</div>`).join('')}
          </div>
        </div>
      </div>

      <!-- Flush Bottom-Right Dota Gold Counter -->
      <div class="dota-gold num">${gi('coins',24)} 145</div>
    </div>`;

  // ===== 05 · HADES MYTHIC INK & LAUREL (Hades / Hades II) =====
  if (id === '05') return `
    <div class="scene h05">
      <img class="bg-img" src="${A.bg}">
      <div class="vig"></div>

      <!-- Top-Left Angled Gold & Crimson Wave Crest + Hades Laurel Flourish -->
      <div class="hades-frame hades-tl">
        <svg viewBox="0 0 80 50" style="position:absolute;left:-20px;top:-16px;width:64px;height:40px;pointer-events:none;filter:drop-shadow(0 3px 6px #000)">
          <path d="M12,44 C14,22 30,10 56,8 C40,18 32,28 24,44 Z" fill="#c92a2a" stroke="#e2b857" stroke-width="1.6"/>
          <path d="M6,32 C16,14 38,4 72,4 C50,12 36,20 18,36 Z" fill="#e2b857"/>
        </svg>
        <div style="transform:skewX(4deg);display:flex;align-items:center;gap:22px">
          <div>
            <div style="font-size:11px;letter-spacing:0.22em;color:#e2b857;font-weight:800">THE CROSSROADS · I</div>
            <div class="num" style="font-size:28px;font-weight:900;color:#fbf4e4;line-height:1.05">WAVE V <span style="font-size:16px;color:#b8986b">/ XXV</span></div>
          </div>
          <div style="padding:7px 16px;background:linear-gradient(180deg,#b91c1c,#7f1d1d);border:2px solid #e2b857;font-family:Barlow,sans-serif;font-size:15px;font-weight:900;color:#fef2e2;letter-spacing:0.08em">2× LIVE</div>
          <img src="${A.eKnight}" style="width:38px;height:38px;border:2px solid #e2b857">
        </div>
      </div>

      <!-- Top-Right Ivory Contrast Resource Plaque (Signature Hades Ivory!) -->
      <div class="hades-ivory num" style="position:absolute;top:22px;right:26px;padding:10px 24px;display:flex;align-items:center;gap:22px;font-family:Barlow,sans-serif;font-size:19px;font-weight:900">
        <span style="color:#9a5b08;display:flex;align-items:center;gap:6px">${gi('coins',19)} 145</span>
        <span style="color:#a81c24;display:flex;align-items:center;gap:6px">${gi('heart',19)} 18/20</span>
        <span style="color:#6d28d9;display:flex;align-items:center;gap:6px">${gi('crystal',19)} 24</span>
        <span style="color:#1e4d3b;display:flex;align-items:center;gap:6px">${gi('banner',18)} 4/5</span>
      </div>

      <!-- Bottom-Left Dramatic Breaking-Out-of-Frame Hero Busts -->
      <div class="hades-bl">
        ${SQUAD.map((u,idx)=>`
          <div class="hades-hero" style="${idx===0?'border-color:#fde047;transform:translateY(-8px)':''}">
            ${u.star ? `<span class="star-pip" style="top:-10px;right:-8px">${gi('star',12)}</span>` : ''}
            <img class="fig" src="${A[u.fig]}">
            <div style="position:absolute;bottom:0;left:0;right:0;padding:4px 8px;background:linear-gradient(180deg,#8c161e,#540b10);border-top:1.5px solid #e2b857;display:flex;justify-content:space-between;font-family:Barlow,sans-serif;font-size:13px;font-weight:900;color:#fff7e6">
              <span>${u.name}</span><span>${u.lv}</span>
            </div>
          </div>`).join('')}
        <div class="hades-frame" style="padding:10px 16px;font-family:Barlow,sans-serif;font-size:14px;font-weight:800;color:#f2d794">
          ${gi('hammer',16)} Builder [F]
        </div>
      </div>

      <!-- Bottom-Right Boon-Style Tall Tavern Cards (OR Kaede Mythic Plaque) -->
      ${hero ? `
        <div class="hades-frame" style="position:absolute;bottom:22px;right:26px;width:960px;height:192px;padding:18px 24px">
          ${kaedeDrawer(A, { bg:'#120d10', border:'#d8ac54', accent:'#e2b857' })}
        </div>
      ` : `
        <div class="hades-boon">
          ${OFFERS.map(o=>`
            <div class="hades-frame boon-card">
              <img src="${A[o.fig]}" style="position:absolute;left:50%;top:6px;transform:translateX(-50%);height:158px;width:auto;filter:drop-shadow(0 4px 10px #000)">
              <div style="position:absolute;inset:0;background:linear-gradient(0deg,rgba(12,8,10,0.96) 0%,transparent 52%)"></div>
              <div style="position:absolute;top:0;left:0;right:0;padding:4px 10px;background:#f2ead8;color:#1c120b;font-size:13px;font-weight:900;letter-spacing:0.08em;display:flex;justify-content:space-between;border-bottom:2px solid #c99b44">
                <span>${o.name.toUpperCase()}</span><span class="num" style="color:#9a5b08">${o.cost}g</span>
              </div>
              <div style="position:absolute;bottom:8px;left:10px;right:10px;font-family:Barlow,sans-serif;font-size:12px;font-weight:700;color:${o.col};text-align:center">${o.role}</div>
            </div>`).join('')}
          <div class="hades-frame" style="padding:12px;display:flex;flex-direction:column;gap:8px;height:162px;justify-content:space-between">
            <div style="font-family:Barlow,sans-serif;font-size:12px;font-weight:800;color:#e2b857;display:flex;justify-content:space-between"><span>RELICS</span><span>↻ 5g</span></div>
            <div style="display:grid;grid-template-columns:repeat(3,42px);gap:6px">
              ${STASH.map(s=>`<div class="${s?s.cls:''}" style="width:42px;height:42px;background:#0a0709;border:1.5px solid #967438;overflow:hidden">${s?`<img src="${A[s.img]}" style="width:100%;height:100%;object-fit:cover">`:''}</div>`).join('')}
            </div>
            <div style="padding:5px;text-align:center;background:#8c161e;border:1px solid #e2b857;font-family:Barlow,sans-serif;font-size:12px;font-weight:800">MERGE READY</div>
          </div>
        </div>
      `}
    </div>`;

  // ===== 06 · WITCHER WARD MEDALLION (The Witcher 3 — 93% Open Realism!) =====
  if (id === '06') return `
    <div class="scene h06">
      <img class="bg-img" src="${A.bg}">
      <div class="vig"></div>

      <!-- Top-Left Iconic Silver Medallion + Sharp Tapered Crimson/Gold Bars -->
      <div class="w-tl">
        <div class="medallion">${gi('shield',44,'#e2e8f0')}</div>
        <div class="w-bars">
          <div class="taper-bar"><i style="width:90%;background:linear-gradient(90deg,#991b1b,#ef4444)"></i></div>
          <div class="taper-bar" style="width:224px;height:14px"><i style="width:74%;background:linear-gradient(90deg,#a16207,#facc15)"></i></div>
          <div class="ts-crisp num" style="display:flex;gap:18px;font-family:Barlow,sans-serif;font-size:15px;font-weight:800;color:#f1f5f9;margin-top:2px">
            <span style="color:#fca5a5">WARD 18/20</span>
            <span style="color:#fde047">145 GOLD</span>
            <span style="color:#d8b4fe">24 RIFT</span>
          </div>
        </div>
      </div>

      <!-- Top-Center Slender Tapered Boss/Wave Bar (NO Box!) -->
      <div class="w-top-c ts-crisp">
        <div style="font-size:19px;letter-spacing:0.14em;color:#f5f0e4">Wave V &nbsp;·&nbsp; Rift Knight</div>
        <div style="height:10px;margin-top:6px;background:rgba(8,10,12,0.85);clip-path:polygon(12px 0,calc(100% - 12px) 0,100% 50%,calc(100% - 12px) 100%,12px 100%,0 50%);border:1px solid rgba(200,206,214,0.5);padding:2px">
          <i style="display:block;width:68%;height:100%;background:linear-gradient(90deg,#991b1b,#dc2626,#f87171)"></i>
        </div>
        <div style="font-family:Barlow,sans-serif;font-size:12px;color:#cbd5e1;letter-spacing:0.12em;margin-top:5px">2× SPEED &nbsp;·&nbsp; NEXT: 13 SLIME, 6 WISP</div>
      </div>

      <!-- Top-Right Quest-Style Objective & DPS Text Floating Bare -->
      <div class="ts-crisp" style="position:absolute;top:28px;right:34px;text-align:right">
        <div style="font-size:18px;letter-spacing:0.1em;color:#f5c556;text-transform:uppercase">The Crossroads</div>
        <div style="font-family:Barlow,sans-serif;font-size:14px;color:#f8fafc;margin-top:2px">Defend the Ward · 4/5 Command</div>
        <div style="font-family:Barlow,sans-serif;font-size:13px;color:#cbd5e1;margin-top:14px">
          ${SQUAD.map(u=>`<div style="margin-top:3px"><span style="color:#94a3b8">${u.name}</span> <b class="num" style="margin-left:8px;color:#fff">${u.dps}</b></div>`).join('')}
        </div>
      </div>

      <!-- Bottom-Left Frameless Witcher Consumable-Style Hero Keycap List -->
      <div class="w-bl ts-crisp">
        ${SQUAD.map((u,idx)=>`
          <div class="w-row">
            <span class="keycap">${idx+1}</span>
            <img src="${A[u.id]}" style="width:40px;height:40px;border-radius:50%;border:2px solid ${idx===0?'#facc15':'rgba(200,208,218,0.65)'};object-fit:cover;box-shadow:0 3px 10px #000">
            <div style="font-family:Barlow,sans-serif">
              <span style="font-weight:800;color:${idx===0?'#fef08a':'#f8fafc'}">${u.name}</span>
              <span style="font-size:13px;color:#cbd5e1;margin-left:8px">Lv ${u.lv}</span>
              ${u.star ? `<span style="margin-left:8px;color:#facc15;font-size:13px;font-weight:800">${gi('star',13)} Talent</span>` : ''}
            </div>
          </div>`).join('')}
      </div>

      <!-- Bottom-Right Frameless Action Keycap Signposts (OR Clean Kaede Inspector) -->
      ${hero ? `
        <div style="position:absolute;bottom:28px;right:34px;width:920px;height:186px;padding:18px 24px;background:linear-gradient(135deg,rgba(14,16,20,0.90),rgba(8,10,12,0.94));border-left:3px solid #cbd5e1">
          ${kaedeDrawer(A, { bg:'#0e1014', border:'rgba(203,213,225,0.35)', accent:'#e2e8f0' })}
        </div>
      ` : `
        <div class="w-br ts-crisp" style="font-family:Barlow,sans-serif">
          <div style="font-size:13px;letter-spacing:0.14em;color:#f5c556;text-transform:uppercase;margin-bottom:4px">Tavern Offers</div>
          ${OFFERS.map(o=>`
            <div style="display:flex;align-items:center;gap:10px;font-size:15px">
              <span style="color:#e2e8f0;font-weight:700">${o.name}</span>
              <span class="num" style="color:#fde047;font-weight:800">${o.cost}g</span>
              <img src="${A[o.fig]}" style="width:36px;height:40px;object-fit:cover;object-position:top;border:1px solid rgba(255,255,255,0.45);background:#0c0e12">
            </div>`).join('')}
          <div style="display:flex;gap:14px;margin-top:8px;font-size:14px;color:#cbd5e1">
            <span>Tavern <span class="keycap">T</span></span>
            <span>Armoury <span class="keycap">I</span></span>
            <span>Builder <span class="keycap">F</span></span>
            <span>Start <span class="keycap">Space</span></span>
          </div>
        </div>
      `}
    </div>`;

  // ===== 07 · TOTAL WAR TAROT BANNER BAR (Total War: Warhammer II) =====
  if (id === '07') return `
    <div class="scene h07">
      <img class="bg-img" src="${A.bg}">
      <div class="vig"></div>

      <!-- Top-Left Spiked-Iron Commander Medallion & Order Strip -->
      <div class="tw-tl">
        <div class="tw-med">${gi('hammer',42,'#e2cfa4')}</div>
        <div class="tw-scroll">
          <div style="font-size:12px;letter-spacing:0.18em;color:#b89558">THE CROSSROADS · ADV I</div>
          <div class="num" style="font-size:22px;font-weight:900;color:#f5ecd8">WAVE V <span style="font-size:14px;color:#9e9078">/ XXV</span> &nbsp;<span style="font-family:Barlow,sans-serif;font-size:14px;color:#f5c556">2×</span></div>
        </div>
      </div>

      <!-- Top-Right Forged Iron Resource & DPS Ledger -->
      <div style="position:absolute;top:20px;right:24px;padding:12px 22px;background:rgba(16,15,14,0.92);border:1.5px solid #8c7853;box-shadow:0 8px 24px rgba(0,0,0,0.8)">
        <div class="num" style="display:flex;gap:18px;font-family:Barlow,sans-serif;font-size:18px;font-weight:800">
          <span style="color:#f5d061">${gi('coins',17)} 145</span>
          <span style="color:#fb7185">${gi('heart',17)} 18/20</span>
          <span style="color:#c4b5fd">${gi('crystal',17)} 24</span>
          <span style="color:#86efac">${gi('banner',16)} 4/5</span>
        </div>
      </div>

      <!-- Bottom Flush Forged-Steel Bar + Spearhead Endcaps + Tall Vertical Illustrated Tarot Hero Cards -->
      <div class="tw-bar" style="background-image:linear-gradient(180deg,rgba(42,46,52,0.9),rgba(18,20,24,0.98)),url('${A.tIron}');background-size:256px">
        <svg viewBox="0 0 84 54" style="position:absolute;left:-76px;bottom:0;width:80px;height:52px;filter:drop-shadow(0 4px 10px #000)">
          <polygon points="84,4 28,8 2,27 28,46 84,50" fill="#23272e" stroke="#96815b" stroke-width="2.2"/>
          <line x1="16" y1="27" x2="78" y2="27" stroke="#d9b86c" stroke-width="1.5" opacity="0.7"/>
        </svg>
        <svg viewBox="0 0 84 54" style="position:absolute;right:-76px;bottom:0;width:80px;height:52px;transform:scaleX(-1);filter:drop-shadow(0 4px 10px #000)">
          <polygon points="84,4 28,8 2,27 28,46 84,50" fill="#23272e" stroke="#96815b" stroke-width="2.2"/>
          <line x1="16" y1="27" x2="78" y2="27" stroke="#d9b86c" stroke-width="1.5" opacity="0.7"/>
        </svg>
      </div>
      <div class="tw-bot" style="z-index:4">
        ${hero ? `
          <div style="width:1060px;height:186px;padding:16px 24px;background:linear-gradient(180deg,#201d1a,#110f0d);border:2px solid #b89558;box-shadow:0 -10px 30px rgba(0,0,0,0.85)">
            ${kaedeDrawer(A, { bg:'#171411', border:'#8c7853', accent:'#d9b262' })}
          </div>
        ` : `
          <!-- Squad Tarot Cards -->
          ${SQUAD.map((u,idx)=>`
            <div class="tarot ${idx===0?'sel':''}">
              ${u.star ? `<span class="star-pip" style="top:14px;right:6px">${gi('star',11)}</span>` : ''}
              <div style="height:8px;background:#0e0c0a;border-bottom:1px solid #8c7853"><i style="display:block;width:${u.hp}%;height:100%;background:${idx===0?'#22c55e':'#38bdf8'}"></i></div>
              <img class="fig" src="${A[u.fig]}">
              <div style="position:absolute;inset:0;background:linear-gradient(0deg,rgba(12,10,8,0.96) 0%,transparent 42%)"></div>
              <div style="position:absolute;bottom:5px;left:0;right:0;text-align:center">
                <div style="font-size:15px;font-weight:800;color:#f5ebd6">${u.name}</div>
                <div style="font-family:Barlow,sans-serif;font-size:11px;color:#d6b267;font-weight:700">LV ${u.lv} · ${u.dps}</div>
              </div>
            </div>`).join('')}

          <div style="width:18px"></div>

          <!-- Tavern Tarot Cards -->
          ${OFFERS.map(o=>`
            <div class="tarot" style="border-color:${o.border};height:148px">
              <div style="padding:3px 6px;background:#120f0d;border-bottom:1px solid #6b5a3e;font-family:Barlow,sans-serif;font-size:11px;font-weight:800;color:#f5d061;display:flex;justify-content:space-between"><span>TAVERN</span><span class="num">${o.cost}g</span></div>
              <img class="fig" src="${A[o.fig]}" style="height:124px;bottom:14px">
              <div style="position:absolute;inset:0;background:linear-gradient(0deg,rgba(12,10,8,0.95) 0%,transparent 42%)"></div>
              <div style="position:absolute;bottom:5px;left:0;right:0;text-align:center;font-size:14px;font-weight:800;color:#f5ebd6">${o.name}</div>
            </div>`).join('')}

          <!-- Stash & Controls Wing -->
          <div style="height:148px;padding:10px 14px;background:rgba(16,14,12,0.94);border:2px solid #8c7853;display:flex;flex-direction:column;justify-content:space-between">
            <div style="font-family:Barlow,sans-serif;font-size:11px;font-weight:800;color:#d6b267;display:flex;justify-content:space-between"><span>STASH</span><span>↻ 5g</span></div>
            <div style="display:grid;grid-template-columns:repeat(3,38px);gap:5px">
              ${STASH.map(s=>`<div class="${s?s.cls:''}" style="width:38px;height:38px;background:#0a0908;border:1.5px solid #6b5a3e;overflow:hidden">${s?`<img src="${A[s.img]}" style="width:100%;height:100%;object-fit:cover">`:''}</div>`).join('')}
            </div>
            <div style="font-family:Barlow,sans-serif;font-size:11px;font-weight:800;text-align:center;padding:4px;background:#3a2c16;border:1px solid #c9a152;color:#fde68a">MERGE READY</div>
          </div>
        `}
      </div>
    </div>`;

  // ===== 08 · GENSHIN CELESTIA FILIGREE (Genshin Impact / HSR) =====
  if (id === '08') return `
    <div class="scene h08">
      <img class="bg-img" src="${A.bg}">
      <div class="vig"></div>

      <!-- Top-Left Airy Celestia Emblem + Wave Pill -->
      <div class="gen-tl">
        <div class="cel-glass" style="width:58px;height:58px;border-radius:50%;display:grid;place-items:center;color:#f6e2b3">${gi('celestia',28)}</div>
        <div class="cel-glass" style="padding:10px 24px;border-radius:999px;display:flex;align-items:center;gap:20px">
          <div>
            <div style="font-size:11px;letter-spacing:0.14em;color:#e6cf9b;font-weight:700">THE CROSSROADS · ADV I</div>
            <div class="num" style="font-size:21px;font-weight:800;color:#fcfaf5">Wave 5 <span style="font-size:14px;color:#a5b4cc">/ 25</span></div>
          </div>
          <span class="ivory-pill" style="padding:6px 16px;font-size:13px">${gi('pause',12)} 2× Speed</span>
          <img src="${A.eKnight}" style="width:30px;height:30px;border-radius:50%;border:1.5px solid #e6cf9b">
        </div>
      </div>

      <!-- Top-Right Delicate Ivory & Glass Resource Chips -->
      <div style="position:absolute;top:26px;right:28px;display:flex;align-items:center;gap:10px" class="num">
        <div class="cel-glass" style="padding:9px 20px;border-radius:999px;display:flex;gap:20px;font-size:18px;font-weight:800">
          <span style="color:#fde08d">${gi('coins',18)} 145</span>
          <span style="color:#fda4af">${gi('heart',18)} 18</span>
          <span style="color:#d8b4fe">${gi('crystal',18)} 24</span>
          <span style="color:#86efac">${gi('banner',17)} 4/5</span>
        </div>
        <div class="cel-glass" style="width:44px;height:44px;border-radius:50%;display:grid;place-items:center;color:#ece4d4">${gi('gear',20)}</div>
      </div>

      <!-- Right-Edge Iconic Genshin Frameless Party Roster! -->
      <div class="gen-party">
        ${SQUAD.map((u,idx)=>`
          <div class="gp-row">
            <div class="ts-crisp" style="text-align:right">
              <div style="font-size:18px;font-weight:800;color:${idx===0?'#f9e2a6':'#f8fafc'}">${u.name}</div>
              <div style="width:112px;height:5px;border-radius:99px;background:rgba(15,23,42,0.75);margin-top:5px;overflow:hidden;border:0.5px solid rgba(255,255,255,0.25)">
                <i style="display:block;width:${u.hp}%;height:100%;background:${idx===0?'#86efac':'#e2e8f0'}"></i>
              </div>
            </div>
            <div class="gp-av ${idx===0?'sel':''}">
              ${u.star ? `<span class="star-pip" style="top:0;right:0;width:18px;height:18px;font-size:10px">${gi('star',10)}</span>` : ''}
              <img src="${A[u.id]}">
            </div>
            <span class="ivory-pill" style="width:26px;height:26px;display:grid;place-items:center;font-size:12px">${idx+1}</span>
          </div>`).join('')}
      </div>

      <!-- Bottom Floating Airy Glass & Ivory Pill Strip (OR Kaede Card) -->
      ${hero ? `
        <div class="cel-glass" style="position:absolute;bottom:24px;left:50%;transform:translateX(-50%);width:1020px;height:192px;padding:18px 26px;border-radius:18px">
          ${kaedeDrawer(A, { bg:'#1b2434', border:'rgba(230,207,155,0.45)', accent:'#ece4d4' })}
        </div>
      ` : `
        <div class="cel-glass gen-bot">
          <div class="ivory-pill" style="padding:10px 18px;font-size:14px;display:flex;align-items:center;gap:8px">${gi('hammer',16)} Builder [F]</div>
          <div style="display:flex;gap:12px">
            ${OFFERS.map(o=>`
              <div style="display:flex;align-items:center;gap:12px;padding:6px 14px 6px 6px;border-radius:14px;background:rgba(255,255,255,0.06);border:1px solid rgba(230,207,155,0.3)">
                <img src="${A[o.fig]}" style="width:52px;height:62px;border-radius:10px;object-fit:cover;object-position:top;background:rgba(15,23,42,0.7)">
                <div>
                  <div style="font-size:16px;font-weight:800;color:#fcfaf5">${o.name}</div>
                  <div style="font-size:12px;color:${o.col};font-weight:600">${o.role}</div>
                  <div class="num" style="font-size:15px;font-weight:800;color:#fde08d;margin-top:2px">${gi('coins',13)} ${o.cost}</div>
                </div>
              </div>`).join('')}
          </div>
          <div style="padding:10px 14px;border-radius:12px;background:rgba(255,255,255,0.06);border:1px solid rgba(230,207,155,0.3);font-size:14px;font-weight:800;color:#f6e2b3">${gi('reroll',15)} 5g</div>
          <div style="display:flex;gap:7px;padding-left:12px;border-left:1px solid rgba(230,207,155,0.3)">
            ${STASH.slice(0,4).map(s=>`<img src="${A[s.img]}" class="${s.cls}" style="width:46px;height:46px;border-radius:10px;border:2px solid">`).join('')}
          </div>
        </div>
      `}
    </div>`;

  // ===== 09 · RIFTLIGHT v10 IN-GAME (Matches Approved Camp v10!) =====
  if (id === '09') return `
    <div class="scene h09">
      <img class="bg-img" src="${A.bg}">
      <div class="vig"></div>

      <!-- Top-Left Camp v10 World Plate -->
      <div class="rv-glass" style="position:absolute;top:18px;left:24px;padding:10px 20px;border-radius:4px;background-image:linear-gradient(160deg,rgba(18,15,32,0.88),rgba(10,8,20,0.92)),url('${A.tGlass}')">
        <div style="font-size:19px;font-weight:800;color:#f5f2ff">The Crossroads</div>
        <div style="font-size:12px;color:#b2a6dc">Adventure I &nbsp;·&nbsp; Field 4/5 &nbsp;·&nbsp; Pacts 2/5</div>
      </div>

      <!-- Top-Center Etched Glass Wave Ribbon -->
      <div class="rv-glass rv-top" style="background-image:linear-gradient(160deg,rgba(22,18,40,0.88),rgba(11,9,22,0.94)),url('${A.tGlass}')">
        <div class="num" style="font-size:24px;font-weight:800;color:#fff">Wave <span style="color:#cbbcff">5</span> / 25</div>
        <span style="padding:7px 18px;border-radius:3px;background:linear-gradient(180deg,#a78bfa,#6d4aff);color:#fff;font-size:14px;font-weight:800;box-shadow:0 0 18px rgba(139,92,246,0.65)">${gi('pause',13)} 2× Live</span>
        <div style="display:flex;align-items:center;gap:10px;border-left:1px solid rgba(203,188,255,0.28);padding-left:18px;font-size:14px;color:#d6ceef">
          <img src="${A.eKnight}" style="width:28px;height:28px;border-radius:3px;border:1px solid #cbbcff">
          <span>Rift Knight &nbsp;·&nbsp; Next W6</span>
        </div>
      </div>

      <!-- Top-Right Economy Plate -->
      <div class="rv-glass num" style="position:absolute;top:18px;right:24px;padding:12px 22px;border-radius:4px;display:flex;align-items:center;gap:20px;font-size:19px;font-weight:800">
        <span style="color:#fcd34d">${gi('coins',18)} 145</span>
        <span style="color:#fb7185">${gi('heart',18)} 18</span>
        <span style="color:#c4b5fd">${gi('crystal',18)} 24</span>
        <span style="color:#56e8ff">${gi('banner',17)} 4/5</span>
        <span style="color:#cbbcff">${gi('gear',19)}</span>
      </div>

      <!-- Right-Side Slim Etched Glass DPS Plate -->
      <div class="rv-glass" style="position:absolute;top:90px;right:24px;width:248px;padding:12px 16px;border-radius:4px">
        <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:800;letter-spacing:0.1em;color:#cbbcff"><span>DAMAGE · WAVE 5</span><span class="num">11.2k</span></div>
        ${SQUAD.map(u=>`
          <div style="display:flex;align-items:center;gap:8px;margin-top:8px;font-size:14px">
            <img src="${A[u.id]}" style="width:24px;height:24px;border-radius:3px">
            <span style="width:48px;font-weight:700">${u.name}</span>
            <div style="flex:1;height:6px;background:rgba(255,255,255,0.08);border-radius:2px"><i style="display:block;width:${u.pct}%;height:100%;background:linear-gradient(90deg,#8b5cf6,#56e8ff)"></i></div>
            <span class="num" style="width:36px;text-align:right;color:#e0d8ff">${u.dps}</span>
          </div>`).join('')}
      </div>

      <!-- Bottom-Left Rift-Lit Hero Pillars (Echoing Camp v10's Light Pillars!) -->
      <div style="position:absolute;bottom:20px;left:24px;display:flex;align-items:flex-end;gap:10px">
        <div class="rv-glass" style="padding:14px 16px;border-radius:4px;text-align:center">
          <div style="color:#56e8ff">${gi('hammer',24)}</div>
          <div style="font-size:13px;font-weight:800;margin-top:6px">Builder</div>
          <div style="font-size:11px;color:#b2a6dc">[F] Idle</div>
        </div>
        ${SQUAD.map((u,idx)=>`
          <div class="rv-pillar ${idx===0?'sel':''}">
            ${u.star ? `<span class="star-pip" style="top:-8px;right:-6px">${gi('star',11)}</span>` : ''}
            <img src="${A[u.fig]}" style="width:68px;height:86px;object-fit:cover;object-position:top;border-radius:3px">
            <div style="font-size:13px;font-weight:800;margin-top:4px">${u.name} <span style="color:#56e8ff">${u.lv}</span></div>
            <div style="height:3px;background:rgba(0,0,0,0.6);margin-top:4px"><i style="display:block;width:${u.hp}%;height:100%;background:#56e8ff"></i></div>
          </div>`).join('')}
      </div>

      <!-- Bottom-Right Etched Glass Full-Body Tavern Card Deck (OR Kaede Selected) -->
      ${hero ? `
        <div class="rv-glass" style="position:absolute;bottom:20px;right:24px;width:960px;height:192px;padding:18px 24px;border-radius:4px">
          ${kaedeDrawer(A, { bg:'#100d1c', border:'rgba(203,188,255,0.35)', accent:'#cbbcff' })}
        </div>
      ` : `
        <div class="rv-glass" style="position:absolute;bottom:20px;right:24px;padding:14px 18px;border-radius:4px;display:flex;align-items:stretch;gap:14px">
          ${OFFERS.map(o=>`
            <div style="position:relative;width:162px;height:136px;overflow:hidden;background:rgba(8,6,18,0.85);border:1px solid rgba(203,188,255,0.35);border-radius:3px">
              <img src="${A[o.fig]}" style="position:absolute;right:-6px;top:0;height:146px;width:auto">
              <div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(10,8,20,0.94),rgba(10,8,20,0.55) 55%,transparent)"></div>
              <div style="position:absolute;inset:10px;display:flex;flex-direction:column;justify-content:space-between">
                <div>
                  <div style="font-size:17px;font-weight:800">${o.name}</div>
                  <div style="font-size:11px;color:${o.col};font-weight:700">${o.role}</div>
                </div>
                <div class="num" style="font-size:16px;font-weight:900;color:#fcd34d">${gi('coins',14)} ${o.cost}</div>
              </div>
            </div>`).join('')}
          <div style="display:flex;flex-direction:column;justify-content:space-between;padding-left:12px;border-left:1px solid rgba(203,188,255,0.25)">
            <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:800;color:#cbbcff"><span>STASH</span><span style="color:#56e8ff">↻ 5g</span></div>
            <div style="display:grid;grid-template-columns:repeat(3,42px);gap:6px">
              ${STASH.map(s=>`<div class="${s?s.cls:''}" style="width:42px;height:42px;background:rgba(5,4,12,0.85);border:1.5px solid rgba(203,188,255,0.35);border-radius:3px;overflow:hidden">${s?`<img src="${A[s.img]}" style="width:100%;height:100%;object-fit:cover">`:''}</div>`).join('')}
            </div>
            <div style="text-align:center;font-size:12px;font-weight:800;padding:4px;background:rgba(86,232,255,0.16);border:1px solid #56e8ff;color:#a5f3fc">MERGE READY</div>
          </div>
        </div>
      `}
    </div>`;

  // ===== 10 · GRAND WAR-TABLE (Age of Empires IV / Baldur's Gate 3) =====
  return `
    <div class="scene h10">
      <img class="bg-img" src="${A.bg}">
      <div class="vig"></div>

      <!-- Top-Left Heraldic Gold-on-Charcoal Banner -->
      <div class="aoe-plate aoe-tl" style="background-image:linear-gradient(160deg,rgba(26,20,15,0.92),rgba(14,11,8,0.96)),url('${A.tWalnut}');background-size:256px">
        <div style="width:48px;height:48px;border:1.5px solid #c69f55;display:grid;place-items:center;font-size:26px;font-weight:900;color:#f3d58c;background:rgba(198,159,85,0.12)">V</div>
        <div>
          <div style="font-size:12px;letter-spacing:0.22em;color:#c69f55;text-transform:uppercase">The Crossroads · Adv I</div>
          <div class="num" style="font-size:22px;font-weight:800;color:#f5ebd6">Wave 5 of 25 &nbsp;<span style="font-family:Barlow,sans-serif;font-size:14px;color:#e8c474">2× · Elite</span></div>
        </div>
        <img src="${A.eKnight}" style="width:36px;height:36px;border:1.5px solid #c69f55">
      </div>

      <!-- Top-Right Brushed Brass & Charcoal Economy Ledger -->
      <div class="aoe-plate aoe-tr num" style="background-image:linear-gradient(160deg,rgba(26,20,15,0.92),rgba(14,11,8,0.96)),url('${A.tLeather}');background-size:256px">
        <span style="color:#f5d061">${gi('coins',19)} 145</span>
        <span style="color:#f87171">${gi('heart',19)} 18/20</span>
        <span style="color:#c4b5fd">${gi('crystal',19)} 24</span>
        <span style="color:#86efac">${gi('banner',18)} 4/5</span>
        <span style="color:#c69f55">${gi('gear',20)}</span>
      </div>

      <!-- Bottom-Left Sculpted Hero Medallion Plate -->
      <div class="aoe-plate aoe-bl" style="background-image:linear-gradient(180deg,rgba(26,20,15,0.92),rgba(13,10,8,0.97)),url('${A.tWalnut}');background-size:256px">
        <div style="text-align:center;padding-right:14px;border-right:1px solid rgba(198,159,85,0.35)">
          <div style="color:#e2c074">${gi('hammer',24)}</div>
          <div style="font-family:Barlow,sans-serif;font-size:12px;font-weight:800;color:#dfd1b4;margin-top:4px">Builder [F]</div>
        </div>
        ${SQUAD.map((u,idx)=>`
          <div style="position:relative;text-align:center">
            ${u.star ? `<span class="star-pip" style="top:-6px;right:-4px">${gi('star',11)}</span>` : ''}
            <div style="width:68px;height:68px;border-radius:50%;padding:3px;background:linear-gradient(135deg,#f0d084,#785821);box-shadow:0 4px 12px rgba(0,0,0,0.8)">
              <img src="${A[u.id]}" style="width:100%;height:100%;border-radius:50%;object-fit:cover;border:2px solid #16110d">
            </div>
            <div style="font-family:Barlow,sans-serif;font-size:13px;font-weight:800;color:${idx===0?'#f5d061':'#ece2cc'};margin-top:5px">${u.name} <span style="color:#c69f55">${u.lv}</span></div>
          </div>`).join('')}
      </div>

      <!-- Bottom-Right Sculpted Tavern & Relic Drawer (OR Kaede Selected) -->
      ${hero ? `
        <div class="aoe-plate" style="position:absolute;bottom:20px;right:26px;width:960px;height:192px;padding:18px 24px;background-image:linear-gradient(180deg,rgba(26,20,15,0.94),rgba(14,10,8,0.98)),url('${A.tLeather}')">
          ${kaedeDrawer(A, { bg:'#17120e', border:'rgba(198,159,85,0.45)', accent:'#d9b262' })}
        </div>
      ` : `
        <div class="aoe-plate aoe-br" style="background-image:linear-gradient(180deg,rgba(26,20,15,0.92),rgba(14,10,8,0.97)),url('${A.tLeather}');background-size:256px">
          ${OFFERS.map(o=>`
            <div style="position:relative;width:154px;height:126px;overflow:hidden;border:1.5px solid #967740;background:#100c09">
              <img src="${A[o.fig]}" style="position:absolute;right:-6px;top:0;height:136px;width:auto">
              <div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(14,11,8,0.95),rgba(14,11,8,0.5) 58%,transparent)"></div>
              <div style="position:absolute;inset:10px;display:flex;flex-direction:column;justify-content:space-between">
                <div>
                  <div style="font-size:17px;font-weight:800;color:#f5ebd6">${o.name}</div>
                  <div style="font-family:Barlow,sans-serif;font-size:11px;color:${o.col};font-weight:700">${o.role}</div>
                </div>
                <div class="num" style="font-family:Barlow,sans-serif;font-size:15px;font-weight:900;color:#f5d061">${gi('coins',14)} ${o.cost}</div>
              </div>
            </div>`).join('')}
          <div style="display:flex;flex-direction:column;justify-content:space-between;height:126px;padding-left:14px;border-left:1px solid rgba(198,159,85,0.35)">
            <div style="font-family:Barlow,sans-serif;font-size:12px;font-weight:800;color:#d6b267;display:flex;justify-content:space-between"><span>STASH</span><span>↻ 5g</span></div>
            <div style="display:grid;grid-template-columns:repeat(3,38px);gap:6px">
              ${STASH.map(s=>`<div class="${s?s.cls:''}" style="width:38px;height:38px;background:#0c0907;border:1.5px solid #7d6234;overflow:hidden">${s?`<img src="${A[s.img]}" style="width:100%;height:100%;object-fit:cover">`:''}</div>`).join('')}
            </div>
            <div style="font-family:Barlow,sans-serif;font-size:11px;font-weight:800;text-align:center;padding:4px;background:rgba(198,159,85,0.22);border:1px solid #c69f55;color:#fde68a">MERGE READY</div>
          </div>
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
<title>Riftward — 10 AAA-Inspired In-Game UI Concepts</title>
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
  .tab.active {{
    border-color: var(--primary, #a78bfa);
    background: var(--accent-surface, rgba(167, 139, 250, 0.16));
  }}
  .tab .sw {{ flex: none; width: 10px; height: 10px; border-radius: 3px; border: 1px solid rgba(255,255,255,0.3); }}
  .tab .nm {{ overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }}
  .mode-row {{ display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }}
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
  .stage-inner {{
    position: absolute; top: 0; left: 0; width: 1920px; height: 1080px; transform-origin: 0 0;
  }}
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
    <span>All 10 AAA-Reference Concepts (click any card to inspect large above)</span>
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
      inner.style.transform = `scale(${{box.clientWidth / 1920}})`;
    }}
  }});
}}

function renderMain() {{
  const c = CONCEPTS[currentIdx];
  document.getElementById('main-inner').innerHTML = renderScene(c.id, currentMode, A);
  document.getElementById('info').innerHTML = `
    <div class="info-title">${{c.id}} · ${{c.name}} <span class="info-badge">Ref: ${{c.ref}}</span></div>
    <span class="info-badge">${{c.openness}}</span>
    <div class="info-desc"><b>Layout:</b> ${{c.layout}} &nbsp;·&nbsp; <b>Craft:</b> ${{c.craft}}</div>`;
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
      <div class="tfoot"><b>${{c.id}} · ${{c.name}}</b><span>${{c.ref}} · ${{c.openness}}</span></div>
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

const tabs = document.getElementById('tabs');
tabs.innerHTML = CONCEPTS.map((c, idx) => `
  <button type="button" class="tab ${{idx === 0 ? 'active' : ''}}" data-idx="${{idx}}">
    <span class="sw" style="background:linear-gradient(135deg,${{c.swatch[0]}} 45%,${{c.swatch[1]}} 45%)"></span>
    <span class="nm">${{c.id}} ${{c.name}}</span>
  </button>`).join('');
tabs.querySelectorAll('.tab').forEach((btn) => btn.addEventListener('click', () => {{ currentIdx = Number(btn.dataset.idx); renderMain(); }}));
document.getElementById('m-general').addEventListener('click', () => {{ if (currentMode === 'general') return; currentMode = 'general'; renderMain(); renderAllThumbs(); }});
document.getElementById('m-hero').addEventListener('click', () => {{ if (currentMode === 'hero') return; currentMode = 'hero'; renderMain(); renderAllThumbs(); }});
document.getElementById('btn-prev').addEventListener('click', () => {{ currentIdx = (currentIdx + CONCEPTS.length - 1) % CONCEPTS.length; renderMain(); }});
document.getElementById('btn-next').addEventListener('click', () => {{ currentIdx = (currentIdx + 1) % CONCEPTS.length; renderMain(); }});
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
  .bar {{ position: fixed; top: 10px; right: 14px; z-index: 99; display: flex; gap: 8px; padding: 6px 12px; border-radius: 99px; background: rgba(10,12,18,0.88); border: 1px solid rgba(255,255,255,0.18); font-size: 12px; align-items: center; }}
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
</div>
<div id="fit"></div>
<script>
{RENDERER_JS_FILLED}
const A = getImgs();
const root = document.getElementById('fit');
function fit() {{
  const s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
  root.style.transform = `scale(${{s}})`;
}}
function show(m) {{
  root.innerHTML = renderScene('{c["id"]}', m, A);
  document.getElementById('bg-gen').classList.toggle('on', m === 'general');
  document.getElementById('bg-hero').classList.toggle('on', m === 'hero');
  fit();
}}
document.getElementById('bg-gen').onclick = () => show('general');
document.getElementById('bg-hero').onclick = () => show('hero');
window.addEventListener('resize', fit);
show('general');
</script>
</body>
</html>
"""
    with open(f"{ROOT}/{c['id']}-{c['slug']}.html", "w", encoding="utf-8") as f:
        f.write(standalone)

print("Built hud9 gallery.html (", len(GALLERY_HTML), "bytes ) + 10 standalone 1920x1080 mockups")
