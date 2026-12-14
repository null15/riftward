#!/usr/bin/env python3
"""
Builds 10 brand-new, radically distinct in-game HUD mockups (docs/mockups/hud11/),
ALL anchored with a Warcraft III top-left vertical hero stack (F1-F4 portraits + HP/Mana bars),
combining real open-source GitHub UI art packs + anti-slop design discipline:
  - TheOrcDev/warcraftcn-ui (MIT): real painted Warcraft portrait frames & riveted timber/iron 9-slice panels
  - shorepine/kenney Fantasy UI Borders (CC0): real 9-slice ornate vector borders & fade dividers
  - game-icons/icons (CC-BY): real crisp vector game iconography
  - Nutlope/hallmark + heydamir/unslop: zero tracked ALL-CAPS eyebrows, quiet disciplined palettes, one focal craft moment

Concepts:
  01 · Alliance Painted Crest  (warcraftcn-ui MIT royal steel & timber)
  02 · Sylvan Living Vine      (warcraftcn-ui MIT elven vine & emerald)
  03 · Rift Scourge Fel-Iron   (warcraftcn-ui MIT chained skull & fel crystal)
  04 · ElvUI Pro Raid          (GitHub tukui-org/ElvUI & DelvUI crisp 1px pixel precision)
  05 · Metaphor Kinetic Ink    (Metaphor: ReFantazio / Persona 5 bold editorial ink collage)
  06 · Unicorn Overlord Guild  (Vanillaware illuminated emerald & parchment + Kenney CC0 filigree)
  07 · Hollow Bone & Soul      (Hollow Knight carved bone-ivory & glowing Ward masks)
  08 · Baldur's Bronze Arch    (Baldur's Gate 3 chained left portraits + arched bronze hotbar)
  09 · Woodcut Torchlight      (Darkest Dungeon II blazing top-center torch + jagged ink woodcut)
  10 · Celestial Pearl JRPG    (Granblue / FFXIV luminous pearl-ivory & champagne gold + Kenney CC0)
"""
import json
import os
from PIL import Image

ROOT = "/root/.t3/projects/openjam/docs/mockups/hud11"
A11 = f"{ROOT}/assets"
A10 = "/root/.t3/projects/openjam/docs/mockups/hud10/assets"
A08 = "/root/.t3/projects/openjam/docs/mockups/hud8/assets"
os.makedirs(A11, exist_ok=True)

# Tint Kenney CC0 white 9-slice borders into crisp antique gold, bronze, and champagne gold PNGs
def tint_png(src_name, dst_name, rgb):
    im = Image.open(os.path.join(A11, src_name)).convert("RGBA")
    px = im.load()
    r0, g0, b0 = rgb
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a > 0:
                px[x, y] = (int(r * r0 / 255), int(g * g0 / 255), int(b * b0 / 255), a)
    im.save(os.path.join(A11, dst_name), "PNG")

tint_png("kb-025.png", "kb-gold.png", (218, 182, 98))
tint_png("kb-015.png", "kb-bronze.png", (184, 140, 84))
tint_png("kb-029.png", "kb-champagne.png", (198, 158, 82))
tint_png("kd-001.png", "kd-gold.png", (218, 182, 98))
tint_png("kd-004.png", "kd-champagne.png", (198, 158, 82))

with open(f"{A08}/game_icons.json", "r", encoding="utf-8") as f:
    GAME_ICONS = json.load(f)

EXTRA_ICONS = {
    "play": ["M160 112l240 144-240 144z"],
    "pause": ["M144 112h80v288h-80zM288 112h80v288h-80z"],
    "star": ["M256 36l62 146 158 14-120 104 36 156-136-82-136 82 36-156L36 196l158-14z"],
    "plus": ["M224 96h64v128h128v64H288v128h-64V288H96v-64h128z"],
    "fast": ["M64 128l176 128L64 384zM256 128l176 128-176 128z"],
    "flame": ["M274 34c-6 66-54 96-84 148-28 48-20 110 24 144-18-38 2-74 28-96-6 36 14 62 40 78 24 14 34 42 22 68 58-24 96-82 96-148 0-84-54-148-126-194zM256 320c-30 22-46 54-36 90 10 32 42 54 76 48 34-6 58-38 52-74-6-32-34-54-60-64-10 18-24 22-32 0z"],
    "portal": ["M256 48C141 48 48 141 48 256s93 208 208 208 208-93 208-208S371 48 256 48zm0 64c79 0 144 65 144 144s-65 144-144 144-144-65-144-144 65-144 144-144zm0 48c-53 0-96 43-96 96s43 96 96 96 96-43 96-96-43-96-96-96z"],
}
ALL_ICONS = {**GAME_ICONS, **EXTRA_ICONS}

ICON_SPRITE_SVG = '<svg xmlns="http://www.w3.org/2000/svg" style="display:none" aria-hidden="true">' + "".join(
    f'<symbol id="gi-{k}" viewBox="0 0 512 512">' + "".join(f'<path fill="currentColor" d="{d}"/>' for d in paths) + "</symbol>"
    for k, paths in ALL_ICONS.items()
) + "</svg>"

CONCEPTS = [
    {
        "id": "01", "slug": "warcraft-alliance", "name": "Alliance Painted Crest", "ref": "warcraftcn-ui (MIT)",
        "swatch": ["#142442", "#d8b058", "#2d2219"],
        "layout": "Painted winged-steel hero crests top-left · Riveted navy wave bar · Timber & iron command deck bottom-right",
        "craft": "Real MIT hand-painted Warcraft avatar frames, riveted timber panels, and forged navy button plates",
        "openness": "87% open",
    },
    {
        "id": "02", "slug": "warcraft-sylvan", "name": "Sylvan Living Vine", "ref": "warcraftcn-ui (MIT)",
        "swatch": ["#1c2d1f", "#45c486", "#6b4f32"],
        "layout": "Living-vine emerald hero frames top-left · Gnarled wood Builder clasp · Moonlit timber dock bottom-center",
        "craft": "Real MIT painted Night Elf tangled vine & sapphire portrait frames paired with mossy dark timber",
        "openness": "88% open",
    },
    {
        "id": "03", "slug": "warcraft-scourge", "name": "Rift Scourge Iron", "ref": "warcraftcn-ui (MIT)",
        "swatch": ["#171916", "#6ee732", "#474038"],
        "layout": "Chained iron & fel-crystal hero crests top-left · Forged dark-wood top wave plaque · Bottom-right war grid",
        "craft": "Real MIT painted Scourge/Orc spiked iron frames with fel-emerald crystals & riveted dark timber",
        "openness": "88% open",
    },
    {
        "id": "04", "slug": "elvui-pro-raid", "name": "ElvUI Pro Raid", "ref": "ElvUI · DelvUI (GitHub)",
        "swatch": ["#111216", "#38bdf8", "#000000"],
        "layout": "Pixel-crisp 1px bordered top-left party frames · Centered WeakAura wave strip · Minimalist bottom action row",
        "craft": "Zero glow, zero gradient mud — pure 1px black borders, matte charcoal wells, class-colored status bars",
        "openness": "92% open",
    },
    {
        "id": "05", "slug": "metaphor-kinetic", "name": "Kinetic Ink Collage", "ref": "Metaphor · Persona 5",
        "swatch": ["#141316", "#e11d48", "#faf8f5"],
        "layout": "Angled cut-paper & ink hero strips top-left · Bold editorial top-right wave stamp · Dynamic slanted action fan",
        "craft": "Hand-cut stark white paper edges, deep sumi charcoal slashes, single crimson focal accent",
        "openness": "89% open",
    },
    {
        "id": "06", "slug": "unicorn-overlord", "name": "Illuminated Guild", "ref": "Unicorn Overlord + Kenney",
        "swatch": ["#13261e", "#dab662", "#f3ead6"],
        "layout": "Gilded filigree top-left hero banners · Illuminated parchment wave header · Compact storybook bottom-right drawer",
        "craft": "Deep forest emerald velvet, warm vellum cards, real CC0 Kenney 9-slice filigree borders & fade dividers",
        "openness": "88% open",
    },
    {
        "id": "07", "slug": "hollow-bone-soul", "name": "Bone & Soul Vessel", "ref": "Hollow Knight",
        "swatch": ["#0c0d14", "#ebe6da", "#93c5fd"],
        "layout": "Carved bone-ringed hero medallions top-left · Luminous Ward Mask vessel top-center · Bare floating bottom charms",
        "craft": "Zero rectangular boxes — hand-carved pale ivory filigree arcs and glowing translucent Ward masks",
        "openness": "94% open",
    },
    {
        "id": "08", "slug": "baldurs-bronze", "name": "Chained Bronze Arch", "ref": "BG3 + Kenney",
        "swatch": ["#1a1411", "#b88c54", "#991b1b"],
        "layout": "Linked top-left bronze portrait column · Ornate brass top-right compass · Centered arched-diamond action bar",
        "craft": "Oiled dark bronze plates with real CC0 Kenney 9-slice filigree corners, crimson focal turn/wave seal",
        "openness": "87% open",
    },
    {
        "id": "09", "slug": "darkest-torchlight", "name": "Woodcut Torchlight", "ref": "Darkest Dungeon II",
        "swatch": ["#121011", "#f59e0b", "#b91c1c"],
        "layout": "Jagged woodcut top-left hero frames · Blazing top-center Torch Wave gauge · Riveted iron bottom tray",
        "craft": "Stark soot-and-bone ink cuts, burning amber torch flame centerpiece, quiet weathered iron chrome",
        "openness": "89% open",
    },
    {
        "id": "10", "slug": "celestial-pearl", "name": "Celestial Pearl", "ref": "Granblue · FFXIV + Kenney",
        "swatch": ["#f6f1e6", "#c69e52", "#2563eb"],
        "layout": "Pearl-and-gold top-left hero cards · Airy gilded top-right crest · Floating warm ivory bottom-right command strip",
        "craft": "Luminous warm alabaster pearl, real CC0 Kenney champagne-gold filigree borders, sapphire jewel accents",
        "openness": "91% open",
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
    # MIT warcraftcn-ui real painted frames
    ("wcHuman", f"{A11}/sm-wc-avatar-human.webp"),
    ("wcElf", f"{A11}/sm-wc-avatar-elf.webp"),
    ("wcUndead", f"{A11}/sm-wc-avatar-undead.webp"),
    ("wcOrc", f"{A11}/sm-wc-avatar-orc.webp"),
    ("wcWood", f"{A11}/sm-wc-avatar-default.webp"),
    ("wcCard", f"{A11}/sm-wc-card-bg.webp"),
    ("wcDrop", f"{A11}/sm-wc-dropdown-menu-bg.webp"),
    ("wcBtn", f"{A11}/sm-wc-button-bg-with-frame.webp"),
    # CC0 Kenney Fantasy UI Borders (tinted)
    ("kbGold", f"{A11}/kb-gold.png"),
    ("kbBronze", f"{A11}/kb-bronze.png"),
    ("kbChamp", f"{A11}/kb-champagne.png"),
    ("kdGold", f"{A11}/kd-gold.png"),
    ("kdChamp", f"{A11}/kd-champagne.png"),
]

IMG_BANK_HTML = '<div id="img-bank" style="display:none" aria-hidden="true">' + "".join(
    f'<img id="img-{k}" src="{p}" alt="">' for k, p in IMG_BANK_ITEMS
) + "</div>"

MOCKUPS_CSS = r"""
.scene {
  position: relative; width: 1920px; height: 1080px; overflow: hidden; user-select: none;
  background: #0b0e12; color: #f2efe9; font-family: 'Barlow', 'DejaVu Sans', system-ui, sans-serif;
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
.t-star {
  position: absolute; width: 22px; height: 22px; border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #fff7b8, #eab308 62%, #8a5108);
  color: #1c1002; display: grid; place-items: center; z-index: 8;
  box-shadow: 0 0 10px rgba(250,204,21,0.9), 0 0 0 2px #140f08;
}

/* Painted Warcraft portrait wrapper (real MIT warcraftcn-ui frame overlay!) */
.wc-frame-unit { position: relative; width: 102px; height: 102px; flex: none; z-index: 3; }
.wc-frame-unit img.port {
  position: absolute; left: 19px; top: 21px; width: 64px; height: 64px;
  object-fit: cover; border-radius: 6px;
}
.wc-frame-unit img.over {
  position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; pointer-events: none;
  filter: drop-shadow(0 5px 10px rgba(0,0,0,0.82));
}
.wc-panel-9 {
  border: 18px solid transparent;
  border-image-slice: 24 fill;
  border-image-repeat: stretch;
  filter: drop-shadow(0 10px 22px rgba(0,0,0,0.82));
}
.wc-btn-9 {
  border: 12px solid transparent;
  border-image-slice: 22 48 22 48 fill;
  border-image-repeat: stretch;
  filter: drop-shadow(0 6px 14px rgba(0,0,0,0.75));
}

/* Kenney CC0 9-slice filigree borders (exact 48x48 png -> slice 16) */
.k-border {
  border: 16px solid transparent;
  border-image-slice: 16;
  border-image-repeat: stretch;
}

/* ===== 04 · ELVUI PRO RAID ===== */
.e04 { font-family: 'Barlow', 'DejaVu Sans', sans-serif; }
.e04 .elv { background: rgba(15, 16, 20, 0.90); border: 1px solid #000; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.06); }

/* ===== 05 · METAPHOR / PERSONA KINETIC INK ===== */
.e05 { font-family: 'Nimbus Sans Narrow', 'Barlow', sans-serif; }
.e05 .cut-blk {
  background: #141317; border: 3px solid #faf8f5;
  box-shadow: 6px 6px 0 #0a090c;
}
.e05 .cut-wht {
  background: #faf8f5; color: #141317; border: 3px solid #141317;
  box-shadow: 6px 6px 0 #e11d48;
}

/* ===== 07 · HOLLOW BONE & SOUL ===== */
.e07 { font-family: 'P052', 'Palatino Linotype', Georgia, serif; }
.e07 .bone-ring {
  width: 68px; height: 68px; border-radius: 50%; padding: 3px;
  border: 2px solid #ebe6da; background: rgba(10, 11, 16, 0.72);
  box-shadow: 0 0 18px rgba(235, 230, 218, 0.18), 0 8px 20px rgba(0,0,0,0.75);
}

/* ===== 09 · WOODCUT TORCHLIGHT ===== */
.e09 { font-family: 'C059', 'P052', Georgia, serif; }
.e09 .dd-cut {
  background: #121012; border: 2px solid #6b6058;
  box-shadow: inset 0 0 0 2px #070607, 0 8px 22px rgba(0,0,0,0.88);
  clip-path: polygon(4px 0, calc(100% - 6px) 2px, 100% calc(100% - 4px), 2px 100%);
}
"""

RENDERER_JS = r"""
const CONCEPTS = __CONCEPTS_JSON__;

function getImgs() {
  const keys = ['bgDiorama','bgCombat','kaede','juno','orrin','lysa','figKaede','figHilde','figIlyra','figAurel',
    'iRift','iEmber','iCrown','iBoots','iCodex','eKnight',
    'wcHuman','wcElf','wcUndead','wcOrc','wcWood','wcCard','wcDrop','wcBtn',
    'kbGold','kbBronze','kbChamp','kdGold','kdChamp'];
  const m = {};
  for (const k of keys) { const el = document.getElementById('img-' + k); m[k] = el ? el.src : ''; }
  return m;
}

const gi = (name, size = 18, color = '') =>
  `<svg class="gi" style="width:${size}px;height:${size}px;${color ? 'color:' + color : ''}"><use href="#gi-${name}"/></svg>`;

const SQUAD = [
  { id: 'kaede', name: 'Kaede', key: 'F1', lv: 6, hp: 92, mp: 77, star: true,  dps: '4.8k', col: '#34d399' },
  { id: 'juno',  name: 'Juno',  key: 'F2', lv: 4, hp: 100, mp: 64, star: false, dps: '3.1k', col: '#f59e0b' },
  { id: 'orrin', name: 'Orrin', key: 'F3', lv: 3, hp: 88, mp: 94, star: false, dps: '1.9k', col: '#a78bfa' },
  { id: 'lysa',  name: 'Lysa',  key: 'F4', lv: 3, hp: 100, mp: 48, star: false, dps: '1.4k', col: '#38bdf8' },
];

const STASH = [
  { img: 'iRift', cls: 'r-rare' },
  { img: 'iEmber', cls: 'r-epic' },
  { img: 'iCrown', cls: 'r-leg' },
  { img: 'iBoots', cls: 'r-unc' },
  { img: 'iCodex', cls: 'r-rare' },
  null,
];

function kaedeSheet(A, { accent, border, ink = '#f2efe9', sub = '#a3aab8', well = 'rgba(0,0,0,0.42)' }) {
  return `
    <div style="display:flex;align-items:center;gap:18px;width:100%;height:100%;font-family:Barlow,sans-serif">
      <div style="position:relative;flex:none;width:108px;height:128px;border:2px solid ${accent};background:rgba(0,0,0,0.55);overflow:hidden">
        <img src="${A.figKaede}" style="position:absolute;left:50%;top:0;transform:translateX(-50%);height:142px;width:auto">
        <div style="position:absolute;bottom:0;left:0;right:0;padding:3px 6px;background:rgba(0,0,0,0.82);display:flex;justify-content:space-between;font-size:12px;font-weight:800;color:${accent}"><span>Lv 6</span><span>Agility</span></div>
      </div>
      <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:8px">
        <div style="display:flex;align-items:center;justify-content:space-between">
          <div><b style="font-size:21px;color:${ink}">Kaede</b> <span style="font-size:13px;color:${sub};margin-left:8px">Blade Dancer · Piercing</span></div>
          <div style="display:flex;gap:8px;font-size:13px;font-weight:700">
            <span style="padding:5px 12px;background:${accent};color:#100c08;border-radius:3px">${gi('star',13)} Pick talent</span>
            <span style="padding:5px 12px;background:${well};border:1px solid ${border};color:${ink};border-radius:3px">Train 85g</span>
            <span style="padding:5px 12px;background:${well};border:1px solid ${border};color:${ink};border-radius:3px">Move [M]</span>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px">
          ${[['Damage','118',ink],['Speed','1.75/s',ink],['Crit','31%',accent],['Agility','44',ink],['Mana','77 / 100','#60a5fa']].map(([k,v,c])=>`
            <div style="padding:5px 8px;background:${well};border-left:2px solid ${accent}"><div style="font-size:11px;color:${sub}">${k}</div><b class="num" style="font-size:15px;color:${c}">${v}</b></div>`).join('')}
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between">
          <div style="display:flex;gap:6px;font-size:12px;font-weight:700">
            <span style="padding:4px 9px;background:${well};border:1px solid ${border};color:${ink}">Gale Step</span>
            <span style="padding:4px 9px;background:rgba(245,158,11,0.2);border:1px solid #f59e0b;color:#fde68a">${gi('star',11)} Talent ready</span>
            <span style="padding:4px 9px;background:${well};color:${sub}">Lv 7</span>
            <span style="padding:4px 9px;background:${well};color:${sub}">Lv 10</span>
          </div>
          <div style="display:flex;gap:5px">
            ${['iRift','iEmber','iBoots'].map((k,i)=>`<img src="${A[k]}" style="width:34px;height:34px;border:1.5px solid ${i===0?'#38bdf8':i===1?'#c084fc':'#4ade80'};border-radius:3px">`).join('')}
            ${[0,1,2].map(()=>`<span style="width:34px;height:34px;background:${well};border:1px solid rgba(255,255,255,0.16);border-radius:3px"></span>`).join('')}
          </div>
        </div>
      </div>
    </div>`;
}

function warcraftPaintedScene(A, bg, hero, variant) {
  const cfg = {
    human:  { frame: A.wcHuman,  accent: '#e2be6b', barBg: '#10203a', hp: '#22c55e', mp: '#3b82f6', tag: 'Alliance', panel: A.wcDrop },
    elf:    { frame: A.wcElf,    accent: '#6ee7b7', barBg: '#12261e', hp: '#34d399', mp: '#38bdf8', tag: 'Sylvan',   panel: A.wcDrop },
    undead: { frame: A.wcUndead, accent: '#a3e635', barBg: '#191d16', hp: '#84cc16', mp: '#a855f7', tag: 'Scourge',  panel: A.wcDrop },
  }[variant];
  return `
    <div class="scene" style="font-family:'P052',Georgia,serif">
      <img class="bg-img" src="${bg}">
      <div class="vig" style="background:radial-gradient(ellipse at 50% 50%,transparent 58%,rgba(10,8,6,0.48) 100%)"></div>

      <!-- Top-Left Real Painted MIT Warcraft Portrait Frames (F1-F4) -->
      <div style="position:absolute;top:14px;left:16px;display:flex;flex-direction:column;gap:8px">
        ${SQUAD.map((u,idx)=>`
          <div style="display:flex;align-items:center;gap:6px">
            <div class="wc-frame-unit">
              ${u.star ? `<span class="t-star" style="top:4px;right:4px">${gi('plus',13)}</span>` : ''}
              <img class="port" src="${A[u.id]}">
              <img class="over" src="${variant === 'undead' && idx % 2 === 1 ? A.wcOrc : cfg.frame}">
            </div>
            <div style="margin-left:-10px;padding:7px 14px 7px 16px;width:142px;background:rgba(16,13,11,0.88);border:1.5px solid ${idx===0?cfg.accent:'#5c4c38'};border-left:none;border-radius:0 6px 6px 0;font-family:Barlow,sans-serif">
              <div style="display:flex;justify-content:space-between;font-size:14px;font-weight:800;color:#f5eee0"><span>${u.name}</span><span style="color:${cfg.accent}">${u.key} · ${u.lv}</span></div>
              <div style="height:7px;background:#0a0807;margin-top:5px;border-radius:2px"><i style="display:block;width:${u.hp}%;height:100%;background:${cfg.hp}"></i></div>
              <div style="height:5px;background:#0a0807;margin-top:3px;border-radius:2px"><i style="display:block;width:${u.mp}%;height:100%;background:${cfg.mp}"></i></div>
            </div>
          </div>`).join('')}
        ${variant === 'elf' ? `
          <div style="display:flex;align-items:center;gap:6px;margin-top:2px">
            <div class="wc-frame-unit" style="width:76px;height:76px;margin-left:12px">
              <div style="position:absolute;left:14px;top:15px;width:48px;height:48px;background:#141812;display:grid;place-items:center;color:${cfg.accent}">${gi('hammer',24)}</div>
              <img class="over" src="${A.wcWood}">
            </div>
            <span class="ts" style="font-family:Barlow,sans-serif;font-size:14px;font-weight:800;color:#e8e3d5">Builder [F]</span>
          </div>` : ''}
      </div>

      <!-- Top-Center Painted Forged-Iron Wave Plaque -->
      <div class="wc-btn-9" style="position:absolute;top:12px;left:50%;transform:translateX(-50%);border-image-source:url('${A.wcBtn}');padding:4px 28px;display:flex;align-items:center;gap:18px">
        <div style="text-align:left">
          <div style="font-size:19px;font-weight:800;color:#f7eed9">Wave 5 of 25</div>
          <div style="font-family:Barlow,sans-serif;font-size:12px;color:#cbd5e1">The Crossroads · Rift Knight</div>
        </div>
        <span style="padding:5px 14px;background:rgba(0,0,0,0.45);border:1px solid ${cfg.accent};border-radius:4px;font-family:Barlow,sans-serif;font-size:14px;font-weight:800;color:${cfg.accent}">${gi('fast',14)} 2×</span>
        <img src="${A.eKnight}" style="width:32px;height:32px;border-radius:4px;border:1.5px solid ${cfg.accent}">
      </div>

      <!-- Top-Right Painted Timber Economy Bar -->
      <div class="wc-panel-9 num" style="position:absolute;top:12px;right:18px;border-image-source:url('${cfg.panel}');padding:2px 14px;display:flex;align-items:center;gap:22px;font-family:Barlow,sans-serif;font-size:18px;font-weight:800">
        <span style="color:#f5d57a">${gi('coins',18)} 145</span>
        <span style="color:#f08c8c">${gi('heart',18)} 18/20</span>
        <span style="color:#d4c0f7">${gi('crystal',18)} 24</span>
        <span style="color:${cfg.accent}">${gi('banner',17)} 4/5</span>
        <span style="color:#cbd5e1">${gi('gear',18)}</span>
      </div>

      ${hero ? `
        <div class="wc-panel-9" style="position:absolute;bottom:14px;left:50%;transform:translateX(-50%);width:820px;height:186px;border-image-source:url('${cfg.panel}');padding:4px 10px">
          ${kaedeSheet(A, { accent: cfg.accent, border: '#6b5940' })}
        </div>
      ` : variant === 'elf' ? `
        <!-- Sylvan Centered Compact Timber Dock -->
        <div class="wc-panel-9" style="position:absolute;bottom:14px;left:50%;transform:translateX(-50%);border-image-source:url('${A.wcDrop}');padding:4px 14px;display:flex;align-items:center;gap:20px;font-family:Barlow,sans-serif">
          <div style="display:flex;gap:10px">
            ${[['crown','Tavern','T'],['anvil','Armoury','I'],['portal','Portal','P'],['reroll','Reroll 5g','R']].map(([ic,lb,k])=>`
              <div style="padding:8px 14px;background:rgba(10,16,12,0.72);border:1px solid ${cfg.accent};border-radius:4px;font-size:14px;font-weight:800;display:flex;align-items:center;gap:7px">
                <span style="color:${cfg.accent}">${gi(ic,16)}</span><span>${lb}</span><span style="opacity:0.65">[${k}]</span>
              </div>`).join('')}
          </div>
          <div style="display:flex;gap:6px;padding-left:14px;border-left:1px solid rgba(255,255,255,0.18)">
            ${STASH.slice(0,5).map(s=>`<div class="${s?s.cls:''}" style="width:44px;height:44px;background:#0b0e0c;border:1.5px solid #596b5e;border-radius:4px;overflow:hidden">${s?`<img src="${A[s.img]}" style="width:100%;height:100%;object-fit:cover">`:''}</div>`).join('')}
          </div>
        </div>
      ` : `
        <!-- Alliance / Scourge Bottom-Right Painted Timber Command Deck -->
        <div class="wc-panel-9" style="position:absolute;bottom:14px;right:18px;border-image-source:url('${cfg.panel}');padding:4px 10px;display:flex;align-items:center;gap:16px;font-family:Barlow,sans-serif">
          <div style="display:grid;grid-template-columns:repeat(3,48px);gap:6px">
            ${STASH.map(s=>`<div class="${s?s.cls:''}" style="width:48px;height:48px;background:rgba(8,7,6,0.85);border:1.5px solid #6b5940;border-radius:3px;overflow:hidden">${s?`<img src="${A[s.img]}" style="width:100%;height:100%;object-fit:cover">`:''}</div>`).join('')}
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,68px);gap:6px">
            ${[['crown','Tavern','T'],['anvil','Armoury','I'],['portal','Portal','P'],
               ['hammer','Builder','F'],['reroll','Reroll','R'],['swords','Merge','M']].map(([ic,lb,k])=>`
              <div style="position:relative;height:52px;background:rgba(10,9,8,0.82);border:1.5px solid #6b5940;border-radius:3px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px">
                <span style="position:absolute;top:2px;right:4px;font-size:10px;font-weight:800;color:${cfg.accent}">${k}</span>
                <span style="color:${cfg.accent}">${gi(ic,19)}</span>
                <span style="font-size:11px;font-weight:700;color:#e8dfd0">${lb}</span>
              </div>`).join('')}
          </div>
        </div>
      `}
    </div>`;
}

function renderScene(id, mode, bgKey, A) {
  const hero = mode === 'hero';
  const bg = bgKey === 'combat' ? A.bgCombat : A.bgDiorama;

  if (id === '01') return warcraftPaintedScene(A, bg, hero, 'human');
  if (id === '02') return warcraftPaintedScene(A, bg, hero, 'elf');
  if (id === '03') return warcraftPaintedScene(A, bg, hero, 'undead');

  // ===== 04 · ELVUI PRO RAID (1px pure black borders, zero glow mud!) =====
  if (id === '04') return `
    <div class="scene e04">
      <img class="bg-img" src="${bg}">
      <div class="vig"></div>

      <!-- Top-Left ElvUI Party Frames (1px black border, flat class-colored bars!) -->
      <div style="position:absolute;top:16px;left:16px;display:flex;flex-direction:column;gap:6px">
        ${SQUAD.map((u,idx)=>`
          <div class="elv" style="position:relative;width:236px;display:grid;grid-template-columns:52px 1fr;border-color:${idx===0?'#ffffff':'#000000'}">
            <div style="position:relative;height:52px;border-right:1px solid #000;overflow:hidden">
              <img src="${A[u.id]}" style="width:100%;height:100%;object-fit:cover">
              <span style="position:absolute;bottom:1px;left:2px;font-size:10px;font-weight:800;background:#000;padding:0 3px;color:#e2e8f0">${u.key}</span>
            </div>
            <div style="display:flex;flex-direction:column">
              <div style="position:relative;flex:1;background:#1a1c22;border-bottom:1px solid #000">
                <i style="display:block;width:${u.hp}%;height:100%;background:${u.col};opacity:0.86"></i>
                <div style="position:absolute;inset:0;padding:0 8px;display:flex;align-items:center;justify-content:space-between;font-size:13px;font-weight:800;text-shadow:0 1px 2px #000">
                  <span>${u.name} ${u.star ? '★' : ''}</span><span class="num">Lv ${u.lv}</span>
                </div>
              </div>
              <div style="height:13px;background:#0e1014;position:relative">
                <i style="display:block;width:${u.mp}%;height:100%;background:#2563eb"></i>
                <span class="num" style="position:absolute;right:6px;top:0;font-size:10px;font-weight:700;line-height:13px">${u.dps}</span>
              </div>
            </div>
          </div>`).join('')}
      </div>

      <!-- Top-Right ElvUI Datatext Strip (flush, razor-crisp!) -->
      <div class="elv num" style="position:absolute;top:16px;right:16px;height:34px;padding:0 16px;display:flex;align-items:center;gap:20px;font-size:14px;font-weight:700">
        <span>The Crossroads</span>
        <span style="color:#facc15">${gi('coins',14)} 145</span>
        <span style="color:#f87171">${gi('heart',14)} 18/20</span>
        <span style="color:#c084fc">${gi('crystal',14)} 24</span>
        <span style="color:#4ade80">${gi('banner',14)} 4/5</span>
        <span>${gi('gear',15)}</span>
      </div>

      <!-- Bottom-Center WeakAuras Wave Bar + Clean Action Bar -->
      <div style="position:absolute;bottom:18px;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:6px">
        ${hero ? `
          <div class="elv" style="width:780px;height:156px;padding:12px 16px">
            ${kaedeSheet(A, { accent:'#38bdf8', border:'#2d313d', well:'#111216' })}
          </div>
        ` : `
          <div class="elv" style="padding:5px 16px;display:flex;align-items:center;gap:14px;font-size:14px;font-weight:700">
            <img src="${A.eKnight}" style="width:22px;height:22px;border:1px solid #000">
            <span class="num">Wave 5 / 25 · Rift Knight</span>
            <span style="padding:2px 8px;background:#2563eb;color:#fff;font-size:12px">2×</span>
          </div>
          <div style="display:flex;gap:4px">
            ${[['hammer','F','Builder'],['crown','T','Tavern'],['anvil','I','Armoury'],['portal','P','Portal'],['reroll','R','5g']].map(([ic,k,lb])=>`
              <div class="elv" style="position:relative;width:54px;height:54px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px">
                <span style="position:absolute;top:2px;left:4px;font-size:10px;font-weight:800;color:#94a3b8">${k}</span>
                <span>${gi(ic,20)}</span>
                <span style="font-size:10px;color:#cbd5e1">${lb}</span>
              </div>`).join('')}
            <div style="width:10px"></div>
            ${STASH.map((s,i)=>`
              <div class="elv ${s?s.cls:''}" style="position:relative;width:54px;height:54px;overflow:hidden">
                ${s?`<img src="${A[s.img]}" style="width:100%;height:100%;object-fit:cover">`:''}
                <span style="position:absolute;top:2px;left:4px;font-size:10px;font-weight:800;text-shadow:0 1px 2px #000">${i+1}</span>
              </div>`).join('')}
          </div>
        `}
      </div>
    </div>`;

  // ===== 05 · METAPHOR / PERSONA KINETIC INK COLLAGE =====
  if (id === '05') return `
    <div class="scene e05">
      <img class="bg-img" src="${bg}">
      <div class="vig" style="background:radial-gradient(ellipse at 50% 50%,transparent 58%,rgba(12,10,14,0.46) 100%)"></div>

      <!-- Top-Left Angled Cut-Paper & Sumi-Ink Hero Stack -->
      <div style="position:absolute;top:22px;left:24px;display:flex;flex-direction:column;gap:14px">
        ${SQUAD.map((u,idx)=>`
          <div style="position:relative;display:flex;align-items:center;transform:rotate(${idx%2===0?-2:1.5}deg)">
            ${u.star ? `<span class="t-star" style="top:-9px;left:-8px">${gi('star',12)}</span>` : ''}
            <div class="${idx===0?'cut-wht':'cut-blk'}" style="display:flex;align-items:center;gap:10px;padding:6px 16px 6px 6px">
              <img src="${A[u.id]}" style="width:52px;height:52px;object-fit:cover;border:2px solid ${idx===0?'#141317':'#faf8f5'}">
              <div style="width:128px">
                <div style="display:flex;justify-content:space-between;font-size:17px;font-weight:900;line-height:1">
                  <span>${u.name}</span><span style="color:${idx===0?'#e11d48':'#faf8f5'}">${u.key}</span>
                </div>
                <div style="height:7px;background:${idx===0?'rgba(20,19,23,0.18)':'rgba(255,255,255,0.18)'};margin-top:5px;transform:skewX(-14deg)"><i style="display:block;width:${u.hp}%;height:100%;background:#e11d48"></i></div>
                <div style="height:5px;background:${idx===0?'rgba(20,19,23,0.15)':'rgba(255,255,255,0.15)'};margin-top:3px;transform:skewX(-14deg)"><i style="display:block;width:${u.mp}%;height:100%;background:#38bdf8"></i></div>
              </div>
            </div>
          </div>`).join('')}
      </div>

      <!-- Top-Right Bold Editorial Wave & Resource Stamp -->
      <div style="position:absolute;top:22px;right:32px;display:flex;align-items:flex-start;gap:14px">
        <div class="cut-blk num" style="padding:10px 20px;transform:rotate(1.5deg);display:flex;gap:20px;font-size:20px;font-weight:900">
          <span>${gi('coins',19,'#facc15')} 145</span>
          <span>${gi('heart',19,'#e11d48')} 18</span>
          <span>${gi('crystal',19,'#c084fc')} 24</span>
          <span>${gi('banner',18,'#faf8f5')} 4/5</span>
        </div>
        <div class="cut-wht" style="padding:8px 22px;transform:rotate(-2.5deg);text-align:center">
          <div style="font-size:12px;font-weight:900;color:#e11d48">Wave</div>
          <div class="num" style="font-size:38px;font-weight:900;line-height:0.95">05<span style="font-size:18px;opacity:0.5">/25</span></div>
        </div>
      </div>

      <!-- Bottom-Right Slanted Graphic Action Fan (OR Editorial Kaede Sheet) -->
      ${hero ? `
        <div class="cut-blk" style="position:absolute;bottom:24px;right:30px;width:820px;height:168px;padding:16px 22px;transform:rotate(-0.6deg)">
          ${kaedeSheet(A, { accent:'#e11d48', border:'#faf8f5' })}
        </div>
      ` : `
        <div style="position:absolute;bottom:26px;right:32px;display:flex;align-items:flex-end;gap:12px">
          ${[['hammer','Builder','F',false],['crown','Tavern','T',false],['anvil','Armoury','I',false],['portal','Portal','P',false],['fast','2× Wave','Spc',true]].map(([ic,lb,k,hi],i)=>`
            <div class="${hi?'cut-wht':'cut-blk'}" style="padding:10px 18px;transform:rotate(${(i-2)*1.6}deg);display:flex;align-items:center;gap:8px;font-size:17px;font-weight:900">
              <span style="color:${hi?'#e11d48':'#faf8f5'}">${gi(ic,19)}</span><span>${lb}</span><span style="font-size:12px;opacity:0.65">[${k}]</span>
            </div>`).join('')}
        </div>
      `}
    </div>`;

  // ===== 06 · UNICORN OVERLORD ILLUMINATED GUILD (+ Kenney CC0 Filigree!) =====
  if (id === '06') return `
    <div class="scene e06" style="font-family:'P052',Georgia,serif">
      <img class="bg-img" src="${bg}">
      <div class="vig" style="background:radial-gradient(ellipse at 50% 50%,transparent 58%,rgba(10,22,16,0.48) 100%)"></div>

      <!-- Top-Left Forest-Emerald & Gold Kenney-Filigree Hero Stack -->
      <div style="position:absolute;top:18px;left:20px;display:flex;flex-direction:column;gap:8px">
        ${SQUAD.map((u,idx)=>`
          <div class="k-border" style="position:relative;border-image-source:url('${A.kbGold}');background:linear-gradient(135deg,rgba(20,42,32,0.92),rgba(11,24,18,0.96));padding:0 8px 0 0;width:224px;display:flex;align-items:center;gap:10px;box-shadow:0 8px 20px rgba(0,0,0,0.75)">
            ${u.star ? `<span class="t-star" style="top:-12px;right:-12px">${gi('star',11)}</span>` : ''}
            <img src="${A[u.id]}" style="width:48px;height:48px;object-fit:cover;border:1.5px solid #dab662">
            <div style="flex:1;font-family:Barlow,sans-serif">
              <div style="display:flex;justify-content:space-between;font-size:14px;font-weight:800;color:#f6ecd4"><span>${u.name}</span><span style="color:#dab662">${u.key} · ${u.lv}</span></div>
              <div style="height:6px;background:#0a140f;margin-top:5px"><i style="display:block;width:${u.hp}%;height:100%;background:#4ade80"></i></div>
              <div style="height:4px;background:#0a140f;margin-top:3px"><i style="display:block;width:${u.mp}%;height:100%;background:#60a5fa"></i></div>
            </div>
          </div>`).join('')}
      </div>

      <!-- Top-Center Illuminated Parchment & Emerald Crest with Kenney Gold Divider -->
      <div class="k-border" style="position:absolute;top:14px;left:50%;transform:translateX(-50%);border-image-source:url('${A.kbGold}');background:linear-gradient(180deg,#f5ecd7,#e4d5b3);color:#1f1912;padding:2px 26px;text-align:center;box-shadow:0 10px 26px rgba(0,0,0,0.75)">
        <div style="display:flex;align-items:center;gap:16px">
          <span style="font-size:21px;font-weight:800">The Crossroads · Wave 5 of 25</span>
          <span style="padding:4px 12px;background:#163024;color:#f3e6c8;border:1px solid #b58d3d;font-family:Barlow,sans-serif;font-size:13px;font-weight:800">${gi('fast',13)} 2×</span>
        </div>
        <img src="${A.kdGold}" style="height:10px;width:200px;object-fit:contain;display:block;margin:2px auto 0">
      </div>

      <!-- Top-Right Emerald Velvet Economy Plaque -->
      <div class="k-border num" style="position:absolute;top:14px;right:20px;border-image-source:url('${A.kbGold}');background:rgba(17,36,28,0.92);padding:2px 12px;display:flex;align-items:center;gap:18px;font-family:Barlow,sans-serif;font-size:17px;font-weight:800">
        <span style="color:#f5d57a">${gi('coins',17)} 145</span>
        <span style="color:#f08c8c">${gi('heart',17)} 18</span>
        <span style="color:#d4c0f7">${gi('crystal',17)} 24</span>
        <span style="color:#86efac">${gi('banner',16)} 4/5</span>
      </div>

      <!-- Bottom-Right Storybook Guild Drawer (OR Kaede Sheet) -->
      ${hero ? `
        <div class="k-border" style="position:absolute;bottom:16px;right:20px;width:820px;height:186px;border-image-source:url('${A.kbGold}');background:rgba(17,36,28,0.95);padding:4px 10px">
          ${kaedeSheet(A, { accent:'#dab662', border:'#856e3a' })}
        </div>
      ` : `
        <div class="k-border" style="position:absolute;bottom:16px;right:20px;border-image-source:url('${A.kbGold}');background:rgba(17,36,28,0.94);padding:4px 12px;display:flex;align-items:center;gap:16px;font-family:Barlow,sans-serif">
          <div style="display:flex;gap:8px">
            ${[['crown','Tavern','T'],['anvil','Armoury','I'],['portal','Portal','P'],['hammer','Builder','F']].map(([ic,lb,k])=>`
              <div style="padding:8px 12px;background:#f3ead6;color:#1d1610;border:1.5px solid #967330;font-size:13px;font-weight:800;display:flex;align-items:center;gap:6px">
                <span style="color:#163024">${gi(ic,16)}</span><span>${lb}</span><span style="opacity:0.6">[${k}]</span>
              </div>`).join('')}
          </div>
          <div style="display:flex;gap:6px;padding-left:12px;border-left:1px solid rgba(218,182,98,0.4)">
            ${STASH.slice(0,4).map(s=>`<img src="${A[s.img]}" class="${s.cls}" style="width:42px;height:42px;border:1.5px solid">`).join('')}
          </div>
        </div>
      `}
    </div>`;

  // ===== 07 · HOLLOW BONE & SOUL VESSEL (Hollow Knight — Zero Boxes, 94% Open!) =====
  if (id === '07') return `
    <div class="scene e07">
      <img class="bg-img" src="${bg}">
      <div class="vig" style="background:radial-gradient(ellipse at 50% 50%,transparent 58%,rgba(6,8,14,0.58) 100%)"></div>

      <!-- Top-Left Carved Bone-Ringed Hero Medallions (Zero Box!) -->
      <div style="position:absolute;top:24px;left:26px;display:flex;flex-direction:column;gap:14px">
        ${SQUAD.map((u,idx)=>`
          <div style="display:flex;align-items:center;gap:12px">
            <div style="position:relative">
              ${u.star ? `<span class="t-star" style="top:-4px;right:-4px;width:19px;height:19px">${gi('star',10)}</span>` : ''}
              <div class="bone-ring" style="${idx===0?'border-color:#ffffff;box-shadow:0 0 20px rgba(255,255,255,0.45)':''}">
                <img src="${A[u.id]}" style="width:100%;height:100%;border-radius:50%;object-fit:cover">
              </div>
            </div>
            <div class="ts">
              <div style="font-size:17px;color:#f5f2ea">${u.name} <span style="font-family:Barlow,sans-serif;font-size:13px;color:#cbd5e1">${u.key} · Lv ${u.lv}</span></div>
              <div style="width:116px;height:3px;background:rgba(255,255,255,0.22);margin-top:5px"><i style="display:block;width:${u.hp}%;height:100%;background:#f5f2ea;box-shadow:0 0 8px #fff"></i></div>
              <div style="width:94px;height:2px;background:rgba(147,197,253,0.22);margin-top:4px"><i style="display:block;width:${u.mp}%;height:100%;background:#93c5fd"></i></div>
            </div>
          </div>`).join('')}
      </div>

      <!-- Top-Center Soul Vessel & Glowing Ward Masks -->
      <div class="ts" style="position:absolute;top:22px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:18px">
        <div style="width:66px;height:66px;border-radius:50%;border:2.5px solid #ebe6da;background:radial-gradient(circle at 50% 62%,rgba(235,230,218,0.88),rgba(147,197,253,0.35) 55%,rgba(10,12,18,0.75) 75%);display:grid;place-items:center;box-shadow:0 0 24px rgba(235,230,218,0.35)">
          <span class="num" style="font-family:Barlow,sans-serif;font-size:22px;font-weight:900;color:#0e1018">V</span>
        </div>
        <div>
          <div style="display:flex;align-items:center;gap:8px">
            ${Array.from({length:7},(_,i)=>`<span style="width:16px;height:22px;border-radius:50% 50% 42% 42%;background:${i<6?'#f5f2ea':'rgba(255,255,255,0.16)'};box-shadow:${i<6?'0 0 10px rgba(255,255,255,0.65)':'none'};display:inline-block"></span>`).join('')}
            <span class="num" style="font-family:Barlow,sans-serif;font-size:15px;color:#e2e8f0;margin-left:6px">18/20</span>
          </div>
          <div style="font-size:15px;color:#ebe6da;margin-top:5px">Wave 5 of 25 · Rift Knight · 2×</div>
        </div>
      </div>

      <!-- Top-Right Bare Soul Telemetry -->
      <div class="ts num" style="position:absolute;top:28px;right:32px;display:flex;gap:24px;font-family:Barlow,sans-serif;font-size:20px;font-weight:700;color:#f5f2ea">
        <span>${gi('coins',19,'#ebe6da')} 145</span>
        <span>${gi('crystal',19,'#bfdbfe')} 24</span>
        <span>${gi('banner',18,'#ebe6da')} 4/5</span>
      </div>

      <!-- Bottom-Center Bare Floating Carved Charms (OR Bone Kaede Card) -->
      ${hero ? `
        <div style="position:absolute;bottom:24px;left:50%;transform:translateX(-50%);width:820px;height:166px;padding:16px 24px;background:rgba(9,10,16,0.86);border-top:1.5px solid #ebe6da;border-bottom:1.5px solid #ebe6da">
          ${kaedeSheet(A, { accent:'#ebe6da', border:'rgba(235,230,218,0.35)' })}
        </div>
      ` : `
        <div class="ts" style="position:absolute;bottom:26px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:28px">
          ${[['hammer','Builder [F]'],['crown','Tavern [T]'],['anvil','Armoury [I]'],['portal','Portal [P]'],['fast','2× [Space]']].map(([ic,lb])=>`
            <div style="display:flex;flex-direction:column;align-items:center;gap:6px">
              <div style="width:54px;height:54px;border-radius:50%;border:1.5px solid rgba(235,230,218,0.75);background:rgba(10,12,18,0.68);display:grid;place-items:center;color:#f5f2ea;box-shadow:0 6px 18px rgba(0,0,0,0.65)">${gi(ic,22)}</div>
              <span style="font-family:Barlow,sans-serif;font-size:13px;font-weight:700;color:#ebe6da">${lb}</span>
            </div>`).join('')}
        </div>
      `}
    </div>`;

  // ===== 08 · BALDUR'S GATE 3 CHAINED BRONZE ARCH (+ Kenney CC0 Bronze Filigree!) =====
  if (id === '08') return `
    <div class="scene e08" style="font-family:'P052',Georgia,serif">
      <img class="bg-img" src="${bg}">
      <div class="vig" style="background:radial-gradient(ellipse at 50% 50%,transparent 54%,rgba(16,11,8,0.55) 100%)"></div>

      <!-- Top-Left BG3 Linked Vertical Bronze Portrait Column -->
      <div style="position:absolute;top:18px;left:22px;display:flex;flex-direction:column;align-items:center;gap:0">
        ${SQUAD.map((u,idx)=>`
          ${idx>0?'<div style="width:4px;height:10px;background:linear-gradient(180deg,#b88c54,#5e4425)"></div>':''}
          <div class="k-border" style="position:relative;border-image-source:url('${A.kbBronze}');background:rgba(24,18,14,0.92);width:104px;padding:0;box-shadow:0 8px 20px rgba(0,0,0,0.8)">
            ${u.star ? `<span class="t-star" style="top:-10px;right:-10px">${gi('star',11)}</span>` : ''}
            <img src="${A[u.id]}" style="width:72px;height:78px;object-fit:cover;display:block">
            <div style="height:6px;background:#120b09"><i style="display:block;width:${u.hp}%;height:100%;background:#b91c1c"></i></div>
            <div style="height:4px;background:#0c121e"><i style="display:block;width:${u.mp}%;height:100%;background:#3b82f6"></i></div>
            <div style="font-family:Barlow,sans-serif;font-size:11px;font-weight:800;display:flex;justify-content:space-between;padding:2px 3px 0;color:#e6cfa5"><span>${u.key}</span><span>Lv ${u.lv}</span></div>
          </div>`).join('')}
      </div>

      <!-- Top-Right Ornate Bronze Wave & Resource Seal -->
      <div class="k-border num" style="position:absolute;top:16px;right:22px;border-image-source:url('${A.kbBronze}');background:rgba(24,18,14,0.92);padding:2px 14px;display:flex;align-items:center;gap:20px;font-family:Barlow,sans-serif;font-size:17px;font-weight:800">
        <span style="font-family:'P052',serif;font-size:18px;color:#f5e6cc">Wave 5 / 25</span>
        <span style="color:#f5d061">${gi('coins',17)} 145</span>
        <span style="color:#f87171">${gi('heart',17)} 18</span>
        <span style="color:#c4b5fd">${gi('crystal',17)} 24</span>
        <span style="color:#d6b078">${gi('banner',16)} 4/5</span>
      </div>

      <!-- Bottom-Center BG3 Sculpted Bronze Arch Hotbar + Crimson Center Seal -->
      ${hero ? `
        <div class="k-border" style="position:absolute;bottom:14px;left:50%;transform:translateX(-50%);width:840px;height:186px;border-image-source:url('${A.kbBronze}');background:rgba(22,16,13,0.96);padding:4px 12px">
          ${kaedeSheet(A, { accent:'#d6a868', border:'#785a35' })}
        </div>
      ` : `
        <div style="position:absolute;bottom:14px;left:50%;transform:translateX(-50%);display:flex;align-items:flex-end;gap:0">
          <div class="k-border" style="border-image-source:url('${A.kbBronze}');background:rgba(22,16,13,0.94);padding:2px 14px;display:flex;gap:8px;font-family:Barlow,sans-serif">
            ${[['hammer','Builder','F'],['crown','Tavern','T'],['anvil','Armoury','I'],['portal','Portal','P']].map(([ic,lb,k])=>`
              <div style="width:68px;height:62px;background:#120d0a;border:1px solid #785a35;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px">
                <span style="color:#e6c086">${gi(ic,20)}</span>
                <span style="font-size:11px;font-weight:700;color:#e8dbc4">${lb} [${k}]</span>
              </div>`).join('')}
          </div>
          <!-- BG3 Signature Central Crimson Medallion -->
          <div style="position:relative;z-index:4;margin:0 -14px 4px;width:104px;height:104px;border-radius:50%;background:radial-gradient(circle at 38% 30%,#dc2626,#7f1d1d 68%,#3b0a0a);border:4px solid #c69a5c;box-shadow:0 8px 24px rgba(0,0,0,0.9);display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:Barlow,sans-serif">
            <span style="font-size:12px;font-weight:800;color:#fecaca">Speed</span>
            <span style="font-size:24px;font-weight:900;color:#fff;line-height:1">2×</span>
            <span style="font-size:11px;color:#fde68a">[Space]</span>
          </div>
          <div class="k-border" style="border-image-source:url('${A.kbBronze}');background:rgba(22,16,13,0.94);padding:2px 14px;display:flex;gap:6px;align-items:center">
            ${STASH.slice(0,5).map(s=>`<div class="${s?s.cls:''}" style="width:52px;height:52px;background:#100b09;border:1.5px solid #785a35;overflow:hidden">${s?`<img src="${A[s.img]}" style="width:100%;height:100%;object-fit:cover">`:''}</div>`).join('')}
          </div>
        </div>
      `}
    </div>`;

  // ===== 09 · WOODCUT TORCHLIGHT (Darkest Dungeon II) =====
  if (id === '09') return `
    <div class="scene e09">
      <img class="bg-img" src="${bg}">
      <div class="vig" style="background:radial-gradient(ellipse at 50% 48%,transparent 48%,rgba(8,6,7,0.68) 100%)"></div>

      <!-- Top-Left Jagged Woodcut Hero Stack -->
      <div style="position:absolute;top:18px;left:20px;display:flex;flex-direction:column;gap:10px">
        ${SQUAD.map((u,idx)=>`
          <div class="dd-cut" style="position:relative;width:220px;padding:7px 10px;display:flex;align-items:center;gap:10px;border-color:${idx===0?'#f59e0b':'#5e534a'}">
            ${u.star ? `<span class="t-star" style="top:4px;right:6px;width:18px;height:18px">${gi('star',10)}</span>` : ''}
            <img src="${A[u.id]}" style="width:50px;height:50px;object-fit:cover;border:2px solid #2b2420">
            <div style="flex:1;font-family:Barlow,sans-serif">
              <div style="display:flex;justify-content:space-between;font-size:14px;font-weight:800;color:#f3ece1"><span>${u.name}</span><span style="color:#f59e0b">${u.key} · ${u.lv}</span></div>
              <div style="height:7px;background:#070506;margin-top:5px"><i style="display:block;width:${u.hp}%;height:100%;background:#b91c1c"></i></div>
              <div style="height:5px;background:#070506;margin-top:3px"><i style="display:block;width:${u.mp}%;height:100%;background:#d97706"></i></div>
            </div>
          </div>`).join('')}
      </div>

      <!-- Signature Darkest Dungeon Blazing Top-Center Torch Gauge! -->
      <div style="position:absolute;top:10px;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center">
        <div style="display:flex;align-items:center;gap:14px">
          <div style="width:180px;height:12px;background:#0c0a0a;border:1.5px solid #78695a"><i style="display:block;width:90%;height:100%;background:linear-gradient(90deg,#991b1b,#f59e0b)"></i></div>
          <div style="width:68px;height:68px;border-radius:50%;background:radial-gradient(circle at 50% 45%,#fef08a,#f59e0b 45%,#991b1b 78%,#120d0c);border:3px solid #8a7864;display:grid;place-items:center;box-shadow:0 0 28px rgba(245,158,11,0.75);color:#fff8dc">${gi('flame',36)}</div>
          <div style="width:180px;height:12px;background:#0c0a0a;border:1.5px solid #78695a"><i style="display:block;width:62%;height:100%;background:linear-gradient(90deg,#f59e0b,#991b1b)"></i></div>
        </div>
        <div class="ts" style="margin-top:4px;font-size:18px;font-weight:800;color:#f5ebd6">Wave 5 of 25 · Ward Flame 18/20 · 2×</div>
      </div>

      <!-- Top-Right Stark Resource Plate -->
      <div class="dd-cut num" style="position:absolute;top:18px;right:20px;padding:10px 18px;display:flex;gap:18px;font-family:Barlow,sans-serif;font-size:17px;font-weight:800">
        <span style="color:#f5c556">${gi('coins',17)} 145</span>
        <span style="color:#c4b5fd">${gi('crystal',17)} 24</span>
        <span style="color:#e5d9c5">${gi('banner',16)} 4/5</span>
      </div>

      <!-- Bottom-Center Riveted Woodcut Action Tray (OR Kaede Sheet) -->
      ${hero ? `
        <div class="dd-cut" style="position:absolute;bottom:16px;left:50%;transform:translateX(-50%);width:820px;height:166px;padding:16px 22px">
          ${kaedeSheet(A, { accent:'#f59e0b', border:'#6b6058' })}
        </div>
      ` : `
        <div class="dd-cut" style="position:absolute;bottom:16px;left:50%;transform:translateX(-50%);padding:10px 18px;display:flex;align-items:center;gap:16px;font-family:Barlow,sans-serif">
          ${[['hammer','Builder [F]'],['crown','Tavern [T]'],['anvil','Armoury [I]'],['portal','Portal [P]']].map(([ic,lb])=>`
            <div style="padding:8px 14px;background:#1b1716;border:1.5px solid #6b6058;font-size:14px;font-weight:800;color:#efe5d4;display:flex;align-items:center;gap:7px">
              <span style="color:#f59e0b">${gi(ic,16)}</span><span>${lb}</span>
            </div>`).join('')}
          <div style="display:flex;gap:5px;padding-left:10px;border-left:1px solid #4a423c">
            ${STASH.slice(0,4).map(s=>`<img src="${A[s.img]}" class="${s.cls}" style="width:40px;height:40px;border:1.5px solid">`).join('')}
          </div>
        </div>
      `}
    </div>`;

  // ===== 10 · CELESTIAL PEARL JRPG (Granblue / FFXIV + Kenney CC0 Champagne Gold!) =====
  return `
    <div class="scene e10" style="font-family:'P052',Georgia,serif">
      <img class="bg-img" src="${bg}">
      <div class="vig" style="background:radial-gradient(ellipse at 50% 50%,transparent 65%,rgba(16,20,30,0.34) 100%)"></div>

      <!-- Top-Left Luminous Pearl-Ivory & Champagne Gold Hero Cards -->
      <div style="position:absolute;top:18px;left:22px;display:flex;flex-direction:column;gap:8px">
        ${SQUAD.map((u,idx)=>`
          <div class="k-border" style="position:relative;border-image-source:url('${A.kbChamp}');background:linear-gradient(135deg,rgba(250,246,238,0.95),rgba(235,227,209,0.95));color:#1e2430;width:224px;padding:0 8px 0 0;display:flex;align-items:center;gap:10px;box-shadow:0 8px 20px rgba(0,0,0,0.42)">
            ${u.star ? `<span class="t-star" style="top:-10px;right:-10px">${gi('star',11)}</span>` : ''}
            <img src="${A[u.id]}" style="width:46px;height:46px;border-radius:50%;object-fit:cover;border:2px solid ${idx===0?'#2563eb':'#c69e52'}">
            <div style="flex:1;font-family:Barlow,sans-serif">
              <div style="display:flex;justify-content:space-between;font-size:14px;font-weight:800"><span>${u.name}</span><span style="color:#9a7228">${u.key} · ${u.lv}</span></div>
              <div style="height:6px;background:rgba(30,36,48,0.14);border-radius:99px;margin-top:4px;overflow:hidden"><i style="display:block;width:${u.hp}%;height:100%;background:#16a34a"></i></div>
              <div style="height:4px;background:rgba(30,36,48,0.12);border-radius:99px;margin-top:3px;overflow:hidden"><i style="display:block;width:${u.mp}%;height:100%;background:#2563eb"></i></div>
            </div>
          </div>`).join('')}
      </div>

      <!-- Top-Right Pearl & Champagne Filigree Wave + Economy Crest -->
      <div class="k-border" style="position:absolute;top:16px;right:22px;border-image-source:url('${A.kbChamp}');background:rgba(250,246,238,0.95);color:#1e2430;padding:2px 16px;box-shadow:0 8px 22px rgba(0,0,0,0.42)">
        <div style="display:flex;align-items:center;gap:20px;font-family:Barlow,sans-serif;font-size:17px;font-weight:800" class="num">
          <span style="font-family:'P052',serif;font-size:19px">Wave 5 / 25</span>
          <span style="color:#b45309">${gi('coins',17)} 145</span>
          <span style="color:#be123c">${gi('heart',17)} 18/20</span>
          <span style="color:#6d28d9">${gi('crystal',17)} 24</span>
          <span style="color:#1d4ed8">${gi('banner',16)} 4/5</span>
          <span style="padding:3px 12px;border-radius:99px;background:#2563eb;color:#fff;font-size:13px">${gi('fast',12)} 2×</span>
        </div>
        <img src="${A.kdChamp}" style="height:9px;width:240px;object-fit:contain;display:block;margin:2px auto 0">
      </div>

      <!-- Bottom-Right Floating Pearl Command Bar (OR Warm Pearl Kaede Inspector) -->
      ${hero ? `
        <div class="k-border" style="position:absolute;bottom:16px;right:22px;width:820px;height:186px;border-image-source:url('${A.kbChamp}');background:rgba(250,246,238,0.96);padding:4px 12px">
          ${kaedeSheet(A, { accent:'#2563eb', border:'#c69e52', ink:'#1e2430', sub:'#5c6370', well:'rgba(30,36,48,0.08)' })}
        </div>
      ` : `
        <div class="k-border" style="position:absolute;bottom:16px;right:22px;border-image-source:url('${A.kbChamp}');background:rgba(250,246,238,0.95);color:#1e2430;padding:4px 14px;display:flex;align-items:center;gap:14px;font-family:Barlow,sans-serif;box-shadow:0 10px 26px rgba(0,0,0,0.45)">
          ${[['hammer','Builder','F'],['crown','Tavern','T'],['anvil','Armoury','I'],['portal','Portal','P']].map(([ic,lb,k])=>`
            <div style="padding:8px 13px;border-radius:6px;background:rgba(37,99,235,0.09);border:1px solid #c69e52;font-size:14px;font-weight:800;display:flex;align-items:center;gap:6px">
              <span style="color:#1d4ed8">${gi(ic,16)}</span><span>${lb}</span><span style="color:#8c6e35">[${k}]</span>
            </div>`).join('')}
          <div style="display:flex;gap:5px;padding-left:10px;border-left:1px solid rgba(198,158,82,0.5)">
            ${STASH.slice(0,4).map(s=>`<img src="${A[s.img]}" class="${s.cls}" style="width:40px;height:40px;border-radius:6px;border:1.5px solid">`).join('')}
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
<title>Riftward — 10 New GitHub-Crafted WC3 Top-Left HUD Concepts</title>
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
    <span>All 10 Concepts — click any card to inspect full size above</span>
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
    <div class="info-title">${{c.id}} · ${{c.name}} <span class="info-badge">${{c.ref}}</span></div>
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

print("Built hud11 gallery.html (", len(GALLERY_HTML), "bytes ) + 10 standalone 1920x1080 mockups")
