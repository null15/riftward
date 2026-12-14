#!/usr/bin/env python3
"""
Builds 10 radically creative, silhouette-distinct in-game HUD mockups (docs/mockups/hud12/),
ALL keeping the Warcraft III-inspired Top-Left Hero Roster, breaking completely free of rectangular box templates:

  01 · Clair Obscur Brush       (Oil-paint ink sweeps, gold-leaf connecting curve, gilded pocket-watch fan)
  02 · Manga Panel Slash        (Halftone screentones, jagged comic panel tears, starburst WAVE 05)
  03 · Hanging Ema & Sensu Fan  (Wooden shrine plaques on braided red rope, sumi brush sky, opened folding fan)
  04 · Art Nouveau Stained Glass(Leaded petal hero teardrops, top-right quarter cathedral rose window)
  05 · Acid-Cassette Brutalism  (Zenless/JSR acid-lime #d4ff00, hazard stripes, equalizer bars, cassette deck)
  06 · Rift-Crack Reality Tear  (Original Riftward concept: jagged glowing portal tears peeling open the screen)
  07 · Pinned Field Map         (Torn painted cards pinned with brass thumbtacks & tape, pocket watch, notebook corner)
  08 · Constellation Meridian   (Zero panels: curved meridian arc of 360° ring-gauge nodes & radial orbital wheel)
  09 · Origami & Kintsugi       (3D folded paper chevrons, molten-gold kintsugi cracks, triangular corner wedge)
  10 · Cyber-Calligraphy Holo   (Chromatic cyan/magenta offset blades, ghost wireframe 05, glowing glass rail)
"""
import json
import os

ROOT = "/root/.t3/projects/openjam/docs/mockups/hud12"
A10 = "/root/.t3/projects/openjam/docs/mockups/hud10/assets"
A08 = "/root/.t3/projects/openjam/docs/mockups/hud8/assets"
os.makedirs(ROOT, exist_ok=True)

with open(f"{A08}/game_icons.json", "r", encoding="utf-8") as f:
    GAME_ICONS = json.load(f)

EXTRA_ICONS = {
    "play": ["M160 112l240 144-240 144z"],
    "pause": ["M144 112h80v288h-80zM288 112h80v288h-80z"],
    "star": ["M256 36l62 146 158 14-120 104 36 156-136-82-136 82 36-156L36 196l158-14z"],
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
        "id": "01", "slug": "clair-obscur-brush", "name": "Clair Obscur Oil & Gold", "ref": "Expedition 33 · Belle Époque",
        "swatch": ["#141115", "#e2be6c", "#c93636"],
        "layout": "Slanted oil-wash hero brushstrokes linked by a gold-leaf curve top-left · Carved gold 05 top-right · Opening pocket-watch fan bottom-right",
        "craft": "Zero boxes — sweeping hand-brushed oil strokes, gilded calligraphy filigree, luminous chiaroscuro arcs",
        "openness": "90% open",
    },
    {
        "id": "02", "slug": "manga-panel-slash", "name": "Manga Comic Slash", "ref": "Persona 5 · Guilty Gear",
        "swatch": ["#111114", "#f42547", "#ffffff"],
        "layout": "Jagged comic-panel hero tears with Ben-Day halftone top-left · Starburst WAVE 05 impact stamp top-right · Diagonal gutter ribbons bottom",
        "craft": "Thick 4px comic ink borders, SVG halftone screentones, crisp white gutters, kinetic starbursts",
        "openness": "89% open",
    },
    {
        "id": "03", "slug": "shrine-ema-fan", "name": "Hanging Ema & Folding Fan", "ref": "Okami · Ghost of Tsushima",
        "swatch": ["#b82820", "#e6c999", "#171413"],
        "layout": "Pentagonal wooden shrine plaques swaying on braided crimson cord top-left · Dry-brush sumi sky stroke top · Opened folding Sensu fan bottom-right",
        "craft": "Physical hanging wood plaques, hand-brushed sumi ink splatters, 5-blade folding Japanese paper fan menu",
        "openness": "89% open",
    },
    {
        "id": "04", "slug": "nouveau-stained-glass", "name": "Stained-Glass Rose", "ref": "Alphonse Mucha · Cathedral",
        "swatch": ["#161a26", "#e0b85c", "#be1e3c"],
        "layout": "Cascading Art Nouveau stained-glass petal teardrops top-left · Quarter cathedral rose window in top-right corner · Curved iron vine arch bottom",
        "craft": "Zero straight edges — glowing jewel stained-glass wedges bound in dark pewter lead cames & flowing gold tendrils",
        "openness": "89% open",
    },
    {
        "id": "05", "slug": "acid-cassette-brutalist", "name": "Acid Cassette Brutal", "ref": "Zenless Zone Zero · JSR",
        "swatch": ["#0c0d10", "#d4ff00", "#ff3366"],
        "layout": "Slanted cassette-strip hero blades with equalizer bars top-left · Oversized W05 hazard ticker top-right · Mechanical tilted deck bottom-right",
        "craft": "Acid-lime #d4ff00 on jet matte black, diagonal hazard stripes, chunky 3D mechanical key blocks",
        "openness": "90% open",
    },
    {
        "id": "06", "slug": "rift-reality-tear", "name": "Rift Reality Tear", "ref": "Original Riftward Diegetic",
        "swatch": ["#0d071c", "#a855f7", "#38e8ff"],
        "layout": "Jagged glowing dimensional fractures peeling open the top-left, top-center & bottom-right screen edges to reveal starry void space",
        "craft": "Diegetic world-breaking portal fissures with crackling violet/cyan energy veins — no UI chrome, only torn reality",
        "openness": "88% open",
    },
    {
        "id": "07", "slug": "pinned-field-map", "name": "Pinned Field Map", "ref": "Disco Elysium · Inscryption",
        "swatch": ["#efe4c8", "#8f2c22", "#3b281c"],
        "layout": "Torn Polaroid hero portraits pinned with 3D brass thumbtacks & tape top-left · Brass pocket-watch Wave dial top-right · Angled leather notebook corner bottom-right",
        "craft": "Tactile physical objects pinned straight onto the battlefield — masking tape, wax stamps, watercolor HP strokes",
        "openness": "88% open",
    },
    {
        "id": "08", "slug": "constellation-meridian", "name": "Constellation Meridian", "ref": "NieR · Arcane Observatory",
        "swatch": ["#0d1320", "#f3e3b8", "#67e8f9"],
        "layout": "Curved golden meridian arc of 360° ring-gauge hero nodes top-left · Star-node celestial arc top-right · Radial orbital command rings bottom-right",
        "craft": "Zero solid boxes — pure hairline SVG astronomical rings, SVG arc gauges, luminous star constellations",
        "openness": "94% open",
    },
    {
        "id": "09", "slug": "origami-kintsugi", "name": "Origami & Kintsugi", "ref": "Monument Valley · Ceramic Art",
        "swatch": ["#1c1b20", "#eab652", "#f6f2e8"],
        "layout": "3D folded paper chevron tabs anchored flush to the left edge · Creased origami wave pennant top-center · Triangular gold-mended ceramic wedge bottom-right",
        "craft": "Faceted lit/shadow paper folds, organic molten-gold SVG kintsugi repair veins across dark matte porcelain",
        "openness": "89% open",
    },
    {
        "id": "10", "slug": "cyber-calligraphy-holo", "name": "Holo-Glass Blades", "ref": "Ghostwire · Arknights Endfield",
        "swatch": ["#0b101a", "#00f0ff", "#ff2a85"],
        "layout": "Chromatic-offset frosted glass hero blades with watermark numbers top-left · Giant wireframe 05 ghost numeral top-right · Light-beam prism rail bottom",
        "craft": "Cyan/magenta chromatic split outlines, translucent scan-grid glass, oversized architectural ghost typography",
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
    ("figJuno", f"{A08}/fig-juno.webp"),
    ("figOrrin", f"{A08}/fig-orrin.webp"),
    ("figLysa", f"{A08}/fig-lysa.webp"),
    ("iRift", f"{A08}/item-riftblade.webp"),
    ("iEmber", f"{A08}/item-ember-heart.webp"),
    ("iCrown", f"{A08}/item-crown-of-the-crossroads.webp"),
    ("iBoots", f"{A08}/item-windrunner-boots.webp"),
    ("iCodex", f"{A08}/item-star-codex.webp"),
    ("eKnight", f"{A08}/enemy-rift-knight.webp"),
]

IMG_BANK_HTML = '<div id="img-bank" style="display:none" aria-hidden="true">' + "".join(
    f'<img id="img-{k}" src="{p}" alt="">' for k, p in IMG_BANK_ITEMS
) + "</div>"

MOCKUPS_CSS = r"""
.scene {
  position: relative; width: 1920px; height: 1080px; overflow: hidden; user-select: none;
  background: #0a0c10; color: #f3f0e8; font-family: 'Barlow', 'DejaVu Sans', system-ui, sans-serif;
  -webkit-font-smoothing: antialiased;
}
.scene * { box-sizing: border-box; }
.scene .bg-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.scene .vig { position: absolute; inset: 0; pointer-events: none; }
.num { font-variant-numeric: tabular-nums; }
.gi { display: inline-block; width: 1em; height: 1em; vertical-align: -0.14em; flex: none; }
.ts { text-shadow: 0 2px 8px rgba(0,0,0,0.95), 0 1px 2px rgba(0,0,0,0.98); }
.r-rare { border-color: #38bdf8 !important; }
.r-epic { border-color: #c084fc !important; }
.r-leg  { border-color: #f59e0b !important; }
.r-unc  { border-color: #4ade80 !important; }

/* Halftone pattern helper */
.halftone {
  background-image: radial-gradient(rgba(0,0,0,0.38) 1.5px, transparent 1.6px);
  background-size: 6px 6px;
}
.hazard {
  background-image: repeating-linear-gradient(-45deg, #d4ff00 0 8px, #0c0d10 8px 16px);
}
.scanlines {
  background-image: repeating-linear-gradient(0deg, rgba(0,240,255,0.08) 0 1px, transparent 1px 4px);
}
"""

RENDERER_JS = r"""
const CONCEPTS = __CONCEPTS_JSON__;

function getImgs() {
  const keys = ['bgDiorama','bgCombat','kaede','juno','orrin','lysa','figKaede','figJuno','figOrrin','figLysa',
    'iRift','iEmber','iCrown','iBoots','iCodex','eKnight'];
  const m = {};
  for (const k of keys) { const el = document.getElementById('img-' + k); m[k] = el ? el.src : ''; }
  return m;
}

const gi = (name, size = 18, color = '') =>
  `<svg class="gi" style="width:${size}px;height:${size}px;${color ? 'color:' + color : ''}"><use href="#gi-${name}"/></svg>`;

const SQUAD = [
  { id: 'kaede', fig: 'figKaede', name: 'Kaede', key: 'F1', lv: 6, hp: 92, mp: 77, star: true,  dps: '4.8k', col: '#e2be6c', accent: '#f42547' },
  { id: 'juno',  fig: 'figJuno',  name: 'Juno',  key: 'F2', lv: 4, hp: 100, mp: 64, star: false, dps: '3.1k', col: '#38bdf8', accent: '#f59e0b' },
  { id: 'orrin', fig: 'figOrrin', name: 'Orrin', key: 'F3', lv: 3, hp: 88, mp: 94, star: false, dps: '1.9k', col: '#c084fc', accent: '#a855f7' },
  { id: 'lysa',  fig: 'figLysa',  name: 'Lysa',  key: 'F4', lv: 3, hp: 100, mp: 48, star: false, dps: '1.4k', col: '#4ade80', accent: '#06b6d4' },
];

const STASH = [
  { img: 'iRift', cls: 'r-rare' },
  { img: 'iEmber', cls: 'r-epic' },
  { img: 'iCrown', cls: 'r-leg' },
  { img: 'iBoots', cls: 'r-unc' },
  { img: 'iCodex', cls: 'r-rare' },
];

function kaedePopup(A, { bg, border, accent, ink = '#f5f0e6', sub = '#a8b0be', well = 'rgba(0,0,0,0.42)', extraStyle = '' }) {
  return `
    <div style="position:absolute;bottom:24px;left:50%;transform:translateX(-50%);width:790px;height:166px;padding:15px 22px;background:${bg};border:${border};box-shadow:0 16px 40px rgba(0,0,0,0.82);display:flex;align-items:center;gap:18px;font-family:Barlow,sans-serif;z-index:20;${extraStyle}">
      <div style="position:relative;flex:none;width:108px;height:132px;border:2px solid ${accent};background:rgba(0,0,0,0.5);overflow:hidden">
        <img src="${A.figKaede}" style="position:absolute;left:50%;top:0;transform:translateX(-50%);height:146px;width:auto">
        <div style="position:absolute;bottom:0;left:0;right:0;padding:3px 6px;background:rgba(0,0,0,0.82);display:flex;justify-content:space-between;font-size:12px;font-weight:800;color:${accent}"><span>Lv 6</span><span>Agility</span></div>
      </div>
      <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:8px">
        <div style="display:flex;align-items:center;justify-content:space-between">
          <div><b style="font-size:21px;color:${ink}">Kaede</b> <span style="font-size:13px;color:${sub};margin-left:8px">Blade Dancer</span></div>
          <div style="display:flex;gap:8px;font-size:12px;font-weight:800">
            <span style="padding:5px 11px;background:${accent};color:#0c0a08;border-radius:3px">${gi('star',12)} Pick talent</span>
            <span style="padding:5px 11px;background:${well};color:${ink};border-radius:3px">Train 85g</span>
            <span style="padding:5px 11px;background:${well};color:${ink};border-radius:3px">Move [M]</span>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px">
          ${[['Damage','118',ink],['Speed','1.75/s',ink],['Crit','31%',accent],['Agility','44',ink],['Mana','77/100','#60a5fa']].map(([k,v,c])=>`
            <div style="padding:5px 8px;background:${well};border-left:2px solid ${accent}"><div style="font-size:10px;color:${sub}">${k}</div><b class="num" style="font-size:15px;color:${c}">${v}</b></div>`).join('')}
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between">
          <div style="display:flex;gap:6px;font-size:12px;font-weight:700">
            <span style="padding:3px 9px;background:${well};color:${ink}">Gale Step</span>
            <span style="padding:3px 9px;background:rgba(245,158,11,0.22);border:1px solid #f59e0b;color:#fde68a">${gi('star',11)} Talent ready</span>
          </div>
          <div style="display:flex;gap:5px">
            ${['iRift','iEmber','iBoots'].map((k,i)=>`<img src="${A[k]}" style="width:32px;height:32px;border:1.5px solid ${i===0?'#38bdf8':i===1?'#c084fc':'#4ade80'};border-radius:3px">`).join('')}
          </div>
        </div>
      </div>
    </div>`;
}

function renderScene(id, mode, bgKey, A) {
  const hero = mode === 'hero';
  const bg = bgKey === 'combat' ? A.bgCombat : A.bgDiorama;

  // =========================================================================
  // 01 · CLAIR OBSCUR OIL & GOLD (Expedition 33 — Oil Brushstrokes & Gilded Fan)
  // =========================================================================
  if (id === '01') return `
    <div class="scene" style="font-family:'P052','Palatino Linotype',Georgia,serif">
      <img class="bg-img" src="${bg}">
      <div class="vig" style="background:radial-gradient(ellipse at 50% 48%,transparent 52%,rgba(12,9,10,0.62) 100%)"></div>

      <!-- Sweeping Gold-Leaf Spine + Oil-Wash Hero Brushstrokes Top-Left (ZERO boxes!) -->
      <svg viewBox="0 0 380 540" style="position:absolute;top:0;left:0;width:380px;height:540px;pointer-events:none">
        <defs>
          <linearGradient id="coGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f7e2a8"/><stop offset="50%" stop-color="#c99b49"/><stop offset="100%" stop-color="#7a5620" stop-opacity="0.1"/></linearGradient>
          <linearGradient id="coWash" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#0e0b0c" stop-opacity="0.92"/><stop offset="72%" stop-color="#171214" stop-opacity="0.72"/><stop offset="100%" stop-color="#171214" stop-opacity="0"/></linearGradient>
        </defs>
        <!-- Organic flowing gold calligraphy curve linking the 4 heroes -->
        <path d="M58,18 C18,120 92,235 44,360 C24,420 52,485 88,522" fill="none" stroke="url(#coGold)" stroke-width="2.5"/>
        <path d="M66,24 C28,125 100,240 52,362" fill="none" stroke="#f7e2a8" stroke-width="0.9" opacity="0.45"/>
        ${[52, 166, 280, 394].map((y,i)=>`
          <path d="M14,${y+12} C95,${y-8} 215,${y+4} 338,${y+22} C285,${y+68} 150,${y+88} 10,${y+78} Z" fill="url(#coWash)"/>
          <path d="M18,${y+80} Q165,${y+90} 296,${y+66}" fill="none" stroke="#e2be6c" stroke-width="${i===0?2:1}" opacity="${i===0?0.9:0.45}"/>
        `).join('')}
      </svg>

      <div style="position:absolute;top:44px;left:28px;display:flex;flex-direction:column;gap:26px">
        ${SQUAD.map((u,idx)=>`
          <div style="position:relative;display:flex;align-items:center;gap:16px;padding-left:${idx%2===0?0:14}px">
            <div style="position:relative;width:82px;height:88px">
              <div style="position:absolute;inset:0;border-radius:46% 54% 48% 52% / 56% 44% 56% 44%;border:2px solid ${idx===0?'#f7e2a8':'rgba(226,190,108,0.65)'};overflow:hidden;background:#0e0b0c;box-shadow:0 8px 22px rgba(0,0,0,0.85)">
                <img src="${A[u.fig]}" style="width:100%;height:118%;object-fit:cover;object-position:top">
              </div>
              ${u.star ? `<span style="position:absolute;top:-6px;right:-4px;color:#f7e2a8;filter:drop-shadow(0 0 8px #e2be6c)">${gi('star',22)}</span>` : ''}
            </div>
            <div class="ts" style="width:168px">
              <div style="display:flex;align-items:baseline;justify-content:space-between">
                <span style="font-size:21px;font-style:italic;color:${idx===0?'#fbf0d2':'#e8dfd0'}">${u.name}</span>
                <span style="font-family:Barlow,sans-serif;font-size:12px;color:#e2be6c;font-weight:700">${u.key} · ${u.lv}</span>
              </div>
              <svg viewBox="0 0 168 18" style="width:168px;height:18px;margin-top:4px;overflow:visible">
                <path d="M0,5 Q84,1 168,6" fill="none" stroke="rgba(255,255,255,0.2)" stroke-width="4" stroke-linecap="round"/>
                <path d="M0,5 Q84,1 ${Math.round(1.68*u.hp)},6" fill="none" stroke="#c93636" stroke-width="4" stroke-linecap="round"/>
                <path d="M0,14 Q70,11 142,14" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="2.5" stroke-linecap="round"/>
                <path d="M0,14 Q70,11 ${Math.round(1.42*u.mp)},14" fill="none" stroke="#e2be6c" stroke-width="2.5" stroke-linecap="round"/>
              </svg>
            </div>
          </div>`).join('')}
      </div>

      <!-- Top-Right Sculpted Belle Époque Oversized Gold '05' & Asymmetric Ink Sweep -->
      <svg viewBox="0 0 460 180" style="position:absolute;top:0;right:0;width:460px;height:180px;pointer-events:none">
        <path d="M90,0 L460,0 L460,152 C345,146 218,108 90,0 Z" fill="rgba(12,9,11,0.78)"/>
        <path d="M112,8 C220,98 338,136 452,144" fill="none" stroke="#e2be6c" stroke-width="1.8" opacity="0.8"/>
        <circle cx="338" cy="72" r="56" fill="none" stroke="#e2be6c" stroke-width="1" stroke-dasharray="3 6" opacity="0.5"/>
      </svg>
      <div class="ts" style="position:absolute;top:16px;right:34px;text-align:right">
        <div style="display:flex;align-items:baseline;justify-content:flex-end;gap:14px">
          <div style="font-family:Barlow,sans-serif;font-size:15px;color:#e8dcc4;display:flex;gap:16px" class="num">
            <span style="color:#f5d57a">${gi('coins',16)} 145</span>
            <span style="color:#f07070">${gi('heart',16)} 18</span>
            <span style="color:#d8c4f8">${gi('crystal',16)} 24</span>
            <span>${gi('banner',15,'#e2be6c')} 4/5</span>
          </div>
          <div style="font-size:66px;line-height:0.88;font-style:italic;color:#f5dda0;letter-spacing:-0.04em" class="num">05<span style="font-size:24px;color:#b89a64;font-style:normal">/25</span></div>
        </div>
        <div style="font-size:15px;font-style:italic;color:#d8c8a8;margin-top:4px">The Crossroads · Rift Knight · 2×</div>
      </div>

      <!-- Bottom-Right Gilded Belle Époque Quarter-Circle Pocket-Watch Fan -->
      <svg viewBox="0 0 360 360" style="position:absolute;bottom:0;right:0;width:360px;height:360px;pointer-events:none">
        <path d="M360,360 L360,44 A316,316 0 0,0 44,360 Z" fill="rgba(14,11,12,0.82)"/>
        <path d="M360,44 A316,316 0 0,0 44,360" fill="none" stroke="#e2be6c" stroke-width="2.2"/>
        <path d="M360,96 A264,264 0 0,0 96,360" fill="none" stroke="#e2be6c" stroke-width="1" opacity="0.45"/>
        <path d="M360,192 A168,168 0 0,0 192,360" fill="none" stroke="#e2be6c" stroke-width="1.5" opacity="0.7"/>
        ${[15, 37, 60, 80].map(deg=>{
          const rad = (180 + deg) * Math.PI / 180;
          return `<line x1="${360+168*Math.cos(rad)}" y1="${360+168*Math.sin(rad)}" x2="${360+316*Math.cos(rad)}" y2="${360+316*Math.sin(rad)}" stroke="#e2be6c" stroke-width="0.8" opacity="0.38"/>`;
        }).join('')}
      </svg>
      ${[
        { ic: 'hammer', lb: 'Builder', k: 'F', x: 118, y: 292 },
        { ic: 'crown',  lb: 'Tavern',  k: 'T', x: 148, y: 206 },
        { ic: 'anvil',  lb: 'Armoury', k: 'I', x: 214, y: 144 },
        { ic: 'portal', lb: 'Portal',  k: 'P', x: 292, y: 112 },
      ].map(b=>`
        <div class="ts" style="position:absolute;right:${360-b.x-28}px;bottom:${360-b.y-24}px;text-align:center;font-family:Barlow,sans-serif">
          <div style="color:#f5dda0">${gi(b.ic,26)}</div>
          <div style="font-size:12px;font-weight:700;color:#efe5d0">${b.lb} <span style="color:#e2be6c">${b.k}</span></div>
        </div>`).join('')}
      <div style="position:absolute;right:28px;bottom:28px;width:112px;height:112px;border-radius:50%;background:radial-gradient(circle at 38% 32%,#8f2024,#3b0a0e);border:2.5px solid #f5dda0;display:flex;flex-direction:column;align-items:center;justify-content:center;box-shadow:0 0 24px rgba(226,190,108,0.35)">
        <span style="font-size:28px;font-style:italic;color:#fbf0d2;line-height:1">2×</span>
        <span style="font-family:Barlow,sans-serif;font-size:11px;color:#f5dda0;margin-top:3px">Space</span>
      </div>
      ${hero ? kaedePopup(A, { bg:'rgba(14,11,12,0.92)', border:'1.5px solid #e2be6c', accent:'#f5dda0' }) : ''}
    </div>`;

  // =========================================================================
  // 02 · MANGA COMIC SLASH (Persona 5 / Guilty Gear — Halftones & Jagged Tears)
  // =========================================================================
  if (id === '02') return `
    <div class="scene" style="font-family:'Nimbus Sans Narrow','Barlow',sans-serif">
      <img class="bg-img" src="${bg}">
      <div class="vig" style="background:radial-gradient(ellipse at 50% 50%,transparent 58%,rgba(10,8,12,0.46) 100%)"></div>

      <!-- Top-Left Jagged Diagonal Comic-Panel Hero Tears -->
      <div style="position:absolute;top:16px;left:14px;display:flex;flex-direction:column;gap:10px">
        ${SQUAD.map((u,idx)=>{
          const active = idx === 0;
          const poly = idx % 2 === 0
            ? 'polygon(0 4px, 100% 0, 92% 100%, 4px 94%)'
            : 'polygon(6px 0, 96% 5px, 100% 96%, 0 100%)';
          return `
            <div style="position:relative;width:${active?310:268}px;height:${active?88:72}px;filter:drop-shadow(6px 6px 0 ${active?'#f42547':'#0a090c'})">
              <div style="position:absolute;inset:0;background:#ffffff;clip-path:${poly}"></div>
              <div class="halftone" style="position:absolute;inset:4px;background-color:${active?'#f42547':'#141318'};clip-path:${poly};display:flex;align-items:center;padding:0 16px 0 8px;gap:12px">
                <div style="width:${active?72:56}px;height:${active?74:58}px;overflow:hidden;border:3px solid #fff;background:#0e0d12;transform:skewX(-8deg);flex:none">
                  <img src="${A[u.fig]}" style="width:120%;height:120%;object-fit:cover;object-position:top;transform:skewX(8deg)">
                </div>
                <div style="flex:1;min-width:0">
                  <div style="display:flex;align-items:baseline;justify-content:space-between">
                    <span style="font-size:${active?25:20}px;font-weight:900;color:#fff;font-style:italic;letter-spacing:0.02em;text-shadow:2px 2px 0 #000">${u.name}</span>
                    <span style="padding:1px 6px;background:#fff;color:#0e0d12;font-size:13px;font-weight:900;transform:skewX(-10deg)">${u.key} · ${u.lv}</span>
                  </div>
                  <div style="height:10px;background:#0a090c;border:2px solid #fff;margin-top:5px;transform:skewX(-16deg)"><i style="display:block;width:${u.hp}%;height:100%;background:${active?'#ffde00':'#f42547'}"></i></div>
                  <div style="height:6px;background:#0a090c;margin-top:3px;transform:skewX(-16deg)"><i style="display:block;width:${u.mp}%;height:100%;background:#00e5ff"></i></div>
                </div>
              </div>
              ${u.star ? `
                <svg viewBox="0 0 60 60" style="position:absolute;top:-16px;right:-14px;width:46px;height:46px;filter:drop-shadow(2px 2px 0 #000)">
                  <polygon points="30,2 37,19 56,14 43,29 58,42 39,40 34,58 24,42 6,46 18,31 4,18 22,20" fill="#ffde00" stroke="#000" stroke-width="3"/>
                  <text x="30" y="36" text-anchor="middle" font-size="18" font-weight="900" fill="#000">!</text>
                </svg>` : ''}
            </div>`;
        }).join('')}
      </div>

      <!-- Top-Right Manga Starburst WAVE 05 Impact Stamp -->
      <div style="position:absolute;top:12px;right:20px;display:flex;align-items:center;gap:12px">
        <div style="padding:10px 22px;background:#fff;color:#0e0d12;border:4px solid #0e0d12;box-shadow:6px 6px 0 #0e0d12;transform:skewX(-10deg);display:flex;gap:18px;font-size:21px;font-weight:900" class="num">
          <span style="transform:skewX(10deg);color:#b45309">${gi('coins',19)} 145</span>
          <span style="transform:skewX(10deg);color:#f42547">${gi('heart',19)} 18</span>
          <span style="transform:skewX(10deg);color:#7c3aed">${gi('crystal',19)} 24</span>
          <span style="transform:skewX(10deg)">${gi('banner',18)} 4/5</span>
        </div>
        <div style="position:relative;width:146px;height:132px;display:grid;place-items:center">
          <svg viewBox="0 0 150 136" style="position:absolute;inset:0;width:100%;height:100%;filter:drop-shadow(5px 5px 0 #000)">
            <polygon points="75,4 94,26 132,12 122,48 148,72 118,88 134,122 96,112 75,134 54,112 16,124 32,88 2,72 28,48 18,12 56,26" fill="#f42547" stroke="#ffffff" stroke-width="4"/>
          </svg>
          <div style="position:relative;text-align:center;transform:rotate(-6deg)">
            <div style="font-size:13px;font-weight:900;color:#ffde00;text-shadow:2px 2px 0 #000">WAVE</div>
            <div class="num" style="font-size:44px;font-weight:900;color:#fff;line-height:0.88;text-shadow:3px 3px 0 #000">05</div>
            <div style="font-size:12px;font-weight:900;color:#fff">/ 25 · 2×</div>
          </div>
        </div>
      </div>

      <!-- Bottom-Right Diagonal Comic-Strip Action Ribbons -->
      <div style="position:absolute;bottom:22px;right:24px;display:flex;align-items:flex-end;gap:10px">
        ${[['hammer','Builder','F','#141318','#fff'],['crown','Tavern','T','#141318','#ffde00'],['anvil','Armoury','I','#141318','#00e5ff'],['portal','Portal','P','#141318','#c084fc'],['fast','2× Go!','Spc','#f42547','#fff']].map(([ic,lb,k,bgc,fg],i)=>`
          <div style="padding:12px 20px;background:${bgc};color:${fg};border:3.5px solid #fff;box-shadow:5px 5px 0 #000;transform:skewX(-12deg) rotate(${(i-2)*1.5}deg);font-size:18px;font-weight:900;display:flex;align-items:center;gap:8px">
            <span style="transform:skewX(12deg);display:flex;align-items:center;gap:7px">${gi(ic,20)} ${lb} <span style="font-size:12px;opacity:0.7">[${k}]</span></span>
          </div>`).join('')}
      </div>
      ${hero ? kaedePopup(A, { bg:'#141318', border:'4px solid #fff', accent:'#f42547', extraStyle:'box-shadow:8px 8px 0 #f42547' }) : ''}
    </div>`;

  // =========================================================================
  // 03 · HANGING SHRINE EMA & OPENED FOLDING SENSU FAN (Okami / Tsushima)
  // =========================================================================
  if (id === '03') return `
    <div class="scene" style="font-family:'P052',Georgia,serif">
      <img class="bg-img" src="${bg}">
      <div class="vig" style="background:radial-gradient(ellipse at 50% 48%,transparent 54%,rgba(16,10,8,0.5) 100%)"></div>

      <!-- Braided Crimson Silk Rope Hanging Down the Left Edge -->
      <svg viewBox="0 0 180 560" style="position:absolute;top:0;left:0;width:180px;height:560px;pointer-events:none">
        <path d="M84,0 Q90,140 82,280 T86,520" fill="none" stroke="#8c1814" stroke-width="6"/>
        <path d="M84,0 Q90,140 82,280 T86,520" fill="none" stroke="#e5bd67" stroke-width="2" stroke-dasharray="6 8"/>
      </svg>

      <!-- Top-Left Pentagonal Wooden Shrine Ema Plaques Hanging on the Rope -->
      <div style="position:absolute;top:18px;left:22px;display:flex;flex-direction:column;gap:12px">
        ${SQUAD.map((u,idx)=>{
          const rot = [-2.2, 1.8, -1.4, 2.0][idx];
          return `
            <div style="position:relative;width:196px;height:106px;transform:rotate(${rot}deg);filter:drop-shadow(0 8px 14px rgba(0,0,0,0.72))">
              <!-- Pentagonal ema wooden roof silhouette -->
              <svg viewBox="0 0 196 106" style="position:absolute;inset:0;width:100%;height:100%">
                <polygon points="98,3 192,24 188,103 8,103 4,24" fill="#efe3c6" stroke="${idx===0?'#c42b22':'#5e3b20'}" stroke-width="3.5"/>
                <polygon points="98,3 192,24 192,31 98,10 4,31 4,24" fill="#b8241c"/>
                <circle cx="98" cy="14" r="4" fill="#1c110b"/>
              </svg>
              <div style="position:relative;z-index:2;padding:24px 12px 10px 14px;display:flex;align-items:center;gap:10px;color:#1e130c">
                <img src="${A[u.id]}" style="width:52px;height:52px;border-radius:4px;border:2px solid #2b1810;object-fit:cover">
                <div style="flex:1;min-width:0">
                  <div style="display:flex;justify-content:space-between;align-items:center">
                    <b style="font-size:16px">${u.name}</b>
                    <span style="padding:1px 5px;background:#b8241c;color:#fdf3df;font-family:Barlow,sans-serif;font-size:11px;font-weight:900;border-radius:2px">${u.key}</span>
                  </div>
                  <div style="height:6px;background:rgba(30,19,12,0.18);margin-top:5px"><i style="display:block;width:${u.hp}%;height:100%;background:#b8241c"></i></div>
                  <div style="height:4px;background:rgba(30,19,12,0.16);margin-top:3px"><i style="display:block;width:${u.mp}%;height:100%;background:#1e4e79"></i></div>
                </div>
              </div>
              ${u.star ? `<span style="position:absolute;top:16px;right:8px;padding:2px 6px;background:#b8241c;color:#fde68a;border:1.5px solid #fde68a;font-size:12px;font-weight:900;z-index:4">★</span>` : ''}
            </div>`;
        }).join('')}
      </div>

      <!-- Top-Center Hand-Brushed Sumi-e Dry-Brush Stroke Across the Sky! -->
      <div style="position:absolute;top:12px;left:50%;transform:translateX(-50%);width:640px;height:94px;display:flex;align-items:center;justify-content:center;gap:24px">
        <svg viewBox="0 0 640 94" style="position:absolute;inset:0;width:100%;height:100%;filter:drop-shadow(0 6px 16px rgba(0,0,0,0.65))">
          <path d="M18,46 C86,12 220,8 340,14 C465,18 572,10 626,38 C594,68 486,82 320,80 C168,78 62,84 12,56 Z" fill="#161110"/>
          <path d="M4,42 Q32,36 52,44 M618,24 Q634,26 638,34 M596,70 Q618,68 628,74" stroke="#161110" stroke-width="5" stroke-linecap="round"/>
          <path d="M88,74 Q320,84 552,68" fill="none" stroke="#c93326" stroke-width="2.5" opacity="0.85"/>
        </svg>
        <div style="position:relative;z-index:2;display:flex;align-items:center;gap:22px">
          <div>
            <div style="font-size:24px;font-weight:800;color:#f8eedb">Wave 5 <span style="font-size:15px;color:#c9b08e">of 25</span></div>
            <div style="font-family:Barlow,sans-serif;font-size:12px;color:#d6c0a2">The Crossroads · Rift Knight</div>
          </div>
          <div style="width:46px;height:46px;background:#b8241c;border:2px solid #f2cf82;border-radius:4px;display:grid;place-items:center;font-family:Barlow,sans-serif;font-size:17px;font-weight:900;color:#fff6e2;transform:rotate(-5deg)">2×</div>
          <div style="display:flex;gap:16px;font-family:Barlow,sans-serif;font-size:17px;font-weight:800" class="num">
            <span style="color:#f5d061">${gi('coins',17)} 145</span>
            <span style="color:#f0746a">${gi('heart',17)} 18</span>
            <span style="color:#d8c4f8">${gi('crystal',17)} 24</span>
            <span style="color:#a7f3d0">${gi('banner',16)} 4/5</span>
          </div>
        </div>
      </div>

      <!-- Bottom-Right Opened 5-Blade Japanese Folding Sensu Paper Fan! -->
      <svg viewBox="0 0 440 440" style="position:absolute;bottom:0;right:0;width:440px;height:440px;pointer-events:none;filter:drop-shadow(0 12px 28px rgba(0,0,0,0.78))">
        ${[
          { a0: 184, a1: 200, fill: '#f2e6cb' },
          { a0: 200, a1: 216, fill: '#e6d5b2' },
          { a0: 216, a1: 232, fill: '#f2e6cb' },
          { a0: 232, a1: 248, fill: '#e6d5b2' },
          { a0: 248, a1: 266, fill: '#b8241c' },
        ].map(b=>{
          const r0 = b.a0*Math.PI/180, r1 = b.a1*Math.PI/180;
          const R = 370, r = 108, cx = 414, cy = 414;
          const x1 = cx + R*Math.cos(r0), y1 = cy + R*Math.sin(r0);
          const x2 = cx + R*Math.cos(r1), y2 = cy + R*Math.sin(r1);
          const x3 = cx + r*Math.cos(r1), y3 = cy + r*Math.sin(r1);
          const x4 = cx + r*Math.cos(r0), y4 = cy + r*Math.sin(r0);
          return `<path d="M${x4},${y4} L${x1},${y1} A${R},${R} 0 0,1 ${x2},${y2} L${x3},${y3} A${r},${r} 0 0,0 ${x4},${y4} Z" fill="${b.fill}" stroke="#3a2114" stroke-width="2.2"/>`;
        }).join('')}
        <!-- Bamboo ribs & golden pivot rivet -->
        <circle cx="414" cy="414" r="110" fill="#23120e" stroke="#e5bd67" stroke-width="3"/>
        <circle cx="414" cy="414" r="16" fill="#e5bd67"/>
      </svg>
      ${[
        { ic:'hammer', lb:'Builder', a:192, dark:true },
        { ic:'crown',  lb:'Tavern',  a:208, dark:true },
        { ic:'anvil',  lb:'Armoury', a:224, dark:true },
        { ic:'portal', lb:'Portal',  a:240, dark:true },
        { ic:'fast',   lb:'2× Wave', a:257, dark:false },
      ].map(b=>{
        const rad = b.a*Math.PI/180;
        const dist = 256;
        const left = 1920 - 26 + dist*Math.cos(rad);
        const top = 1080 - 26 + dist*Math.sin(rad);
        return `<div style="position:absolute;left:${Math.round(left-34)}px;top:${Math.round(top-24)}px;width:68px;text-align:center;color:${b.dark?'#26140c':'#fff5df'};font-family:Barlow,sans-serif;font-weight:900">
          <div>${gi(b.ic,24)}</div>
          <div style="font-size:12px;margin-top:2px">${b.lb}</div>
        </div>`;
      }).join('')}
      ${hero ? kaedePopup(A, { bg:'#f2e6cb', border:'3px solid #8c1814', accent:'#b8241c', ink:'#1e130c', sub:'#6e4e35', well:'rgba(30,19,12,0.1)' }) : ''}
    </div>`;

  // =========================================================================
  // 04 · ART NOUVEAU STAINED-GLASS ROSE (Mucha / Cathedral Lead Cames)
  // =========================================================================
  if (id === '04') return `
    <div class="scene" style="font-family:'P052',Georgia,serif">
      <img class="bg-img" src="${bg}">
      <div class="vig" style="background:radial-gradient(ellipse at 50% 50%,transparent 52%,rgba(12,12,22,0.58) 100%)"></div>

      <!-- Top-Left Cascading Stained-Glass Art Nouveau Petal Teardrops -->
      <div style="position:absolute;top:18px;left:20px;display:flex;flex-direction:column;gap:12px">
        ${SQUAD.map((u,idx)=>{
          const glass = ['#be1e3c','#1d4ed8','#7e22ce','#047857'][idx];
          return `
            <div style="position:relative;display:flex;align-items:center;gap:10px">
              <div style="position:relative;width:78px;height:94px;border-radius:50% 50% 50% 50% / 38% 38% 62% 62%;padding:4px;background:linear-gradient(180deg,#f0d080,#8f6824);box-shadow:0 8px 22px rgba(0,0,0,0.82)">
                <div style="width:100%;height:100%;border-radius:inherit;overflow:hidden;border:2px solid #121018;background:${glass}">
                  <img src="${A[u.id]}" style="width:100%;height:100%;object-fit:cover">
                </div>
                ${u.star ? `<span style="position:absolute;top:-6px;right:-4px;color:#fde047;filter:drop-shadow(0 0 8px #f59e0b)">${gi('star',20)}</span>` : ''}
              </div>
              <div style="padding:8px 18px 9px 14px;border-radius:4px 36px 36px 4px;background:linear-gradient(135deg,${glass}cc,rgba(14,14,22,0.92));border:2px solid #d4af5e;box-shadow:inset 0 0 0 2px #110f16,0 8px 20px rgba(0,0,0,0.75);width:154px">
                <div style="display:flex;justify-content:space-between;font-size:15px;font-weight:800;color:#fbf3df"><span>${u.name}</span><span style="font-family:Barlow,sans-serif;font-size:12px;color:#f5d78c">${u.key} · ${u.lv}</span></div>
                <div style="height:6px;background:rgba(0,0,0,0.55);border-radius:99px;margin-top:5px;border:0.5px solid #d4af5e;overflow:hidden"><i style="display:block;width:${u.hp}%;height:100%;background:linear-gradient(90deg,#f43f5e,#fbbf24)"></i></div>
                <div style="height:4px;background:rgba(0,0,0,0.55);border-radius:99px;margin-top:3px;overflow:hidden"><i style="display:block;width:${u.mp}%;height:100%;background:#60a5fa"></i></div>
              </div>
            </div>`;
        }).join('')}
      </div>

      <!-- Top-Right Quarter Cathedral Rose-Window Medallion Anchored in the Corner! -->
      <svg viewBox="0 0 360 360" style="position:absolute;top:0;right:0;width:360px;height:360px;pointer-events:none;filter:drop-shadow(0 10px 26px rgba(0,0,0,0.85))">
        <path d="M360,0 L360,320 A320,320 0 0,1 40,0 Z" fill="rgba(16,15,24,0.88)" stroke="#d4af5e" stroke-width="4"/>
        <!-- Glowing stained-glass cathedral petals -->
        <path d="M360,0 L360,312 A312,312 0 0,1 264,296 Z" fill="rgba(190,30,60,0.45)" stroke="#121018" stroke-width="4"/>
        <path d="M360,0 L264,296 A312,312 0 0,1 140,220 Z" fill="rgba(29,78,216,0.45)" stroke="#121018" stroke-width="4"/>
        <path d="M360,0 L140,220 A312,312 0 0,1 64,106 Z" fill="rgba(126,34,206,0.45)" stroke="#121018" stroke-width="4"/>
        <path d="M360,0 L64,106 A312,312 0 0,1 48,0 Z" fill="rgba(180,128,36,0.48)" stroke="#121018" stroke-width="4"/>
        <path d="M360,0 L360,168 A168,168 0 0,1 192,0 Z" fill="#15121d" stroke="#e2be6c" stroke-width="3"/>
        <path d="M360,248 A248,248 0 0,1 112,0" fill="none" stroke="#e2be6c" stroke-width="1.5" opacity="0.65"/>
      </svg>
      <div class="ts" style="position:absolute;top:24px;right:24px;text-align:right">
        <div class="num" style="font-size:38px;font-weight:900;color:#fbf0d0;line-height:0.95">V <span style="font-size:18px;color:#d4af5e">/ XXV</span></div>
        <div style="font-family:Barlow,sans-serif;font-size:13px;color:#f5d78c;font-weight:700;margin-top:4px">2× · Rift Knight</div>
      </div>
      <div class="ts num" style="position:absolute;top:28px;right:232px;font-family:Barlow,sans-serif;font-size:17px;font-weight:800;color:#fde08d">${gi('coins',17)} 145</div>
      <div class="ts num" style="position:absolute;top:116px;right:198px;font-family:Barlow,sans-serif;font-size:17px;font-weight:800;color:#e9d5ff">${gi('crystal',17)} 24</div>
      <div class="ts num" style="position:absolute;top:198px;right:132px;font-family:Barlow,sans-serif;font-size:17px;font-weight:800;color:#93c5fd">${gi('banner',16)} 4/5</div>
      <div class="ts num" style="position:absolute;top:246px;right:34px;font-family:Barlow,sans-serif;font-size:17px;font-weight:800;color:#fda4af">${gi('heart',17)} 18</div>

      <!-- Bottom-Center Curved Art Nouveau Wrought-Iron Arch Holding Jewel Medallions -->
      ${hero ? kaedePopup(A, { bg:'rgba(16,15,24,0.94)', border:'2px solid #d4af5e', accent:'#f0d080', extraStyle:'border-radius:30px 30px 6px 6px' }) : `
        <div style="position:absolute;bottom:14px;left:50%;transform:translateX(-50%);padding:12px 34px;border-radius:120px 120px 16px 16px;background:linear-gradient(180deg,rgba(24,20,34,0.92),rgba(13,11,20,0.96));border:2.5px solid #d4af5e;box-shadow:0 10px 30px rgba(0,0,0,0.85);display:flex;align-items:center;gap:18px;font-family:Barlow,sans-serif">
          ${[['hammer','Builder','F','#047857'],['crown','Tavern','T','#b45309'],['anvil','Armoury','I','#1d4ed8'],['portal','Portal','P','#7e22ce']].map(([ic,lb,k,col])=>`
            <div style="display:flex;align-items:center;gap:8px;padding:7px 14px;border-radius:99px;background:${col}55;border:1.5px solid #e2be6c;font-size:14px;font-weight:800;color:#fbf3df">
              ${gi(ic,18,'#f5d78c')} <span>${lb} [${k}]</span>
            </div>`).join('')}
          <div style="display:flex;gap:6px;padding-left:12px;border-left:1px solid rgba(212,175,94,0.4)">
            ${STASH.slice(0,4).map(s=>`<img src="${A[s.img]}" class="${s.cls}" style="width:40px;height:40px;border-radius:50%;border:2px solid">`).join('')}
          </div>
        </div>
      `}
    </div>`;

  // =========================================================================
  // 05 · ACID-CASSETTE BRUTALISM (Zenless Zone Zero / Jet Set Radio)
  // =========================================================================
  if (id === '05') return `
    <div class="scene" style="font-family:'Nimbus Sans Narrow','URW Gothic',sans-serif">
      <img class="bg-img" src="${bg}">
      <div class="vig" style="background:radial-gradient(ellipse at 50% 50%,transparent 62%,rgba(8,10,12,0.45) 100%)"></div>

      <!-- Top-Left Acid-Lime & Matte Black Cassette Hero Blades -->
      <div style="position:absolute;top:18px;left:20px;display:flex;flex-direction:column;gap:10px">
        ${SQUAD.map((u,idx)=>{
          const sel = idx === 0;
          return `
            <div style="position:relative;display:flex;align-items:stretch;transform:skewX(-10deg);box-shadow:6px 6px 0 rgba(0,0,0,0.85)">
              <div style="width:36px;background:${sel?'#d4ff00':'#1c1f26'};color:${sel?'#0c0d10':'#94a3b8'};display:grid;place-items:center;font-size:15px;font-weight:900;border:2px solid #0c0d10">
                <span style="transform:skewX(10deg)">${u.key}</span>
              </div>
              <div style="background:#0c0d10;border:2px solid ${sel?'#d4ff00':'#343a46'};border-left:none;padding:6px 14px 6px 8px;display:flex;align-items:center;gap:10px">
                <img src="${A[u.id]}" style="width:50px;height:50px;object-fit:cover;transform:skewX(10deg);border:2px solid ${sel?'#d4ff00':'#64748b'}">
                <div style="width:142px;transform:skewX(10deg)">
                  <div style="display:flex;justify-content:space-between;align-items:baseline">
                    <b style="font-size:17px;color:${sel?'#d4ff00':'#f8fafc'}">${u.name}</b>
                    <span class="num" style="font-size:13px;font-weight:800;color:#94a3b8">LV.${u.lv}</span>
                  </div>
                  <!-- Chunky Equalizer Bar HP -->
                  <div style="display:flex;gap:2px;margin-top:5px">
                    ${Array.from({length:12},(_,k)=>`<span style="flex:1;height:8px;background:${k<Math.round(u.hp/8.5)?(sel?'#d4ff00':'#f8fafc'):'#262b35'}"></span>`).join('')}
                  </div>
                  <div style="display:flex;gap:2px;margin-top:3px">
                    ${Array.from({length:12},(_,k)=>`<span style="flex:1;height:4px;background:${k<Math.round(u.mp/8.5)?'#ff3366':'#262b35'}"></span>`).join('')}
                  </div>
                </div>
              </div>
              ${u.star ? `<span style="position:absolute;top:-8px;right:-8px;padding:2px 7px;background:#ff3366;color:#fff;font-size:11px;font-weight:900;border:2px solid #0c0d10">UP!</span>` : ''}
            </div>`;
        }).join('')}
      </div>

      <!-- Top-Right Oversized Hazard-Trim W05 Telemetry Ticker -->
      <div style="position:absolute;top:18px;right:24px;display:flex;align-items:stretch;transform:skewX(-10deg);box-shadow:8px 8px 0 #000">
        <div class="hazard" style="width:14px;border:2px solid #0c0d10"></div>
        <div style="background:#0c0d10;border:2px solid #d4ff00;border-left:none;padding:8px 20px;display:flex;align-items:center;gap:20px">
          <div style="transform:skewX(10deg);display:flex;gap:18px;font-size:20px;font-weight:900" class="num">
            <span style="color:#d4ff00">${gi('coins',18)} 145</span>
            <span style="color:#ff3366">${gi('heart',18)} 18</span>
            <span style="color:#a78bfa">${gi('crystal',18)} 24</span>
            <span style="color:#fff">${gi('banner',17)} 4/5</span>
          </div>
          <div style="transform:skewX(10deg);padding:4px 14px;background:#d4ff00;color:#0c0d10;font-size:32px;font-weight:900;line-height:0.95" class="num">W05<span style="font-size:15px">/25</span></div>
        </div>
      </div>

      <!-- Bottom-Right Mechanical Cassette Deck Buttons -->
      <div style="position:absolute;bottom:22px;right:28px;display:flex;align-items:flex-end;gap:10px;transform:skewX(-10deg)">
        ${[['hammer','Builder','F',false],['crown','Tavern','T',false],['anvil','Armoury','I',false],['portal','Portal','P',false],['fast','2× LIVE','SPC',true]].map(([ic,lb,k,lit])=>`
          <div style="padding:11px 18px;background:${lit?'#d4ff00':'#0c0d10'};color:${lit?'#0c0d10':'#f8fafc'};border:2px solid ${lit?'#0c0d10':'#d4ff00'};box-shadow:0 6px 0 ${lit?'#8ca800':'#000'};font-size:16px;font-weight:900">
            <span style="transform:skewX(10deg);display:flex;align-items:center;gap:7px">${gi(ic,18)} ${lb} <span style="font-size:11px;opacity:0.65">${k}</span></span>
          </div>`).join('')}
      </div>
      ${hero ? kaedePopup(A, { bg:'#0c0d10', border:'3px solid #d4ff00', accent:'#d4ff00', extraStyle:'box-shadow:8px 8px 0 #ff3366' }) : ''}
    </div>`;

  // =========================================================================
  // 06 · RIFT-CRACK REALITY TEAR (Original Riftward Diegetic Portal HUD!)
  // =========================================================================
  if (id === '06') return `
    <div class="scene" style="font-family:'Barlow','DejaVu Sans',sans-serif">
      <img class="bg-img" src="${bg}">
      <div class="vig" style="background:radial-gradient(ellipse at 50% 50%,transparent 52%,rgba(14,5,28,0.62) 100%)"></div>

      <!-- Jagged Dimensional Void Tears Peeling Open Top-Left, Top-Center & Bottom-Right! -->
      <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none">
        <defs>
          <radialGradient id="voidGrad" cx="30%" cy="30%"><stop offset="0%" stop-color="#221042"/><stop offset="55%" stop-color="#0d061c"/><stop offset="100%" stop-color="#05020c"/></radialGradient>
          <filter id="riftGlow"><feDropShadow dx="0" dy="0" stdDeviation="6" flood-color="#a855f7" flood-opacity="0.95"/></filter>
        </defs>
        <!-- Left Reality Tear -->
        <polygon points="0,0 326,0 292,76 318,162 276,258 308,368 258,472 282,554 168,588 0,564" fill="url(#voidGrad)" stroke="#c084fc" stroke-width="3" filter="url(#riftGlow)"/>
        <polyline points="326,0 292,76 318,162 276,258 308,368 258,472 282,554 168,588 0,564" fill="none" stroke="#38e8ff" stroke-width="1.5"/>
        <!-- Top-Center Horizontal Rift Fissure -->
        <polygon points="620,0 1300,0 1246,72 1110,88 960,76 802,92 664,68" fill="url(#voidGrad)" stroke="#c084fc" stroke-width="3" filter="url(#riftGlow)"/>
        <polyline points="620,0 664,68 802,92 960,76 1110,88 1246,72 1300,0" fill="none" stroke="#38e8ff" stroke-width="1.5"/>
        <!-- Bottom-Right Corner Reality Tear -->
        <polygon points="1920,768 1920,1080 1208,1080 1296,982 1424,954 1564,884 1742,854 1832,786" fill="url(#voidGrad)" stroke="#c084fc" stroke-width="3" filter="url(#riftGlow)"/>
        <polyline points="1208,1080 1296,982 1424,954 1564,884 1742,854 1832,786 1920,768" fill="none" stroke="#38e8ff" stroke-width="1.5"/>
        <!-- Starry void speckles inside the tears -->
        ${[[40,40],[240,120],[210,330],[120,510],[740,35],[1180,45],[1520,1020],[1790,890],[1860,990]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="2.2" fill="#e9d5ff" opacity="0.8"/>`).join('')}
      </svg>

      <!-- Heroes Floating Inside the Top-Left Reality Tear -->
      <div style="position:absolute;top:24px;left:22px;display:flex;flex-direction:column;gap:14px">
        ${SQUAD.map((u,idx)=>`
          <div style="display:flex;align-items:center;gap:12px">
            <div style="position:relative;width:68px;height:74px;clip-path:polygon(14% 0,100% 8%,88% 100%,0 90%);background:${idx===0?'#38e8ff':'#a855f7'};padding:2.5px">
              <img src="${A[u.id]}" style="width:100%;height:100%;object-fit:cover;clip-path:polygon(14% 0,100% 8%,88% 100%,0 90%)">
            </div>
            <div style="width:166px">
              <div style="display:flex;justify-content:space-between;font-size:15px;font-weight:800;color:#f5f0ff">
                <span>${u.name} ${u.star?'<span style="color:#fde047">★</span>':''}</span><span style="color:#38e8ff">${u.key} · ${u.lv}</span>
              </div>
              <div style="height:5px;background:rgba(255,255,255,0.12);margin-top:6px"><i style="display:block;width:${u.hp}%;height:100%;background:linear-gradient(90deg,#a855f7,#38e8ff);box-shadow:0 0 10px #38e8ff"></i></div>
              <div style="height:3px;background:rgba(255,255,255,0.10);margin-top:4px"><i style="display:block;width:${u.mp}%;height:100%;background:#c084fc"></i></div>
            </div>
          </div>`).join('')}
        <div style="margin-top:6px;font-size:13px;font-weight:700;color:#c4b5fd;display:flex;gap:14px">
          <span>${gi('hammer',15,'#38e8ff')} Builder [F]</span>
          <span>${gi('banner',14,'#a855f7')} 4/5 Cmd</span>
        </div>
      </div>

      <!-- Wave & Resources Floating Inside the Top Fissure -->
      <div style="position:absolute;top:18px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:26px" class="num">
        <span style="font-size:23px;font-weight:900;color:#fff;text-shadow:0 0 14px #a855f7">Wave 5 <span style="font-size:14px;color:#c4b5fd">/ 25</span></span>
        <span style="padding:4px 14px;border:1.5px solid #38e8ff;color:#67e8f9;font-size:14px;font-weight:800;box-shadow:0 0 12px rgba(56,232,255,0.45)">${gi('fast',13)} 2×</span>
        <span style="color:#fde047;font-size:18px;font-weight:800">${gi('coins',17)} 145</span>
        <span style="color:#fb7185;font-size:18px;font-weight:800">${gi('heart',17)} 18</span>
        <span style="color:#d8b4fe;font-size:18px;font-weight:800">${gi('crystal',17)} 24</span>
      </div>

      <!-- Action Prisms Floating Inside the Bottom-Right Void Tear -->
      <div style="position:absolute;bottom:26px;right:28px;display:flex;flex-direction:column;align-items:flex-end;gap:14px">
        <div style="display:flex;gap:8px">
          ${STASH.map(s=>`<img src="${A[s.img]}" class="${s.cls}" style="width:44px;height:44px;border:2px solid;clip-path:polygon(12% 0,100% 0,88% 100%,0 100%)">`).join('')}
        </div>
        <div style="display:flex;gap:12px">
          ${[['crown','Tavern','T','#fde047'],['anvil','Armoury','I','#38e8ff'],['portal','Portal','P','#c084fc'],['reroll','5g','R','#f472b6']].map(([ic,lb,k,col])=>`
            <div style="padding:10px 16px;background:rgba(168,85,247,0.16);border:1.5px solid ${col};color:#fff;font-size:14px;font-weight:800;clip-path:polygon(10px 0,100% 0,calc(100% - 10px) 100%,0 100%);display:flex;align-items:center;gap:7px">
              <span style="color:${col}">${gi(ic,16)}</span> ${lb} <span style="opacity:0.65">${k}</span>
            </div>`).join('')}
        </div>
      </div>
      ${hero ? kaedePopup(A, { bg:'rgba(13,6,28,0.95)', border:'2px solid #c084fc', accent:'#38e8ff' }) : ''}
    </div>`;

  // =========================================================================
  // 07 · PINNED FIELD MAP (Disco Elysium / Inscryption — Thumbtacks & Notebook)
  // =========================================================================
  if (id === '07') return `
    <div class="scene" style="font-family:'URW Bookman','P052',Georgia,serif">
      <img class="bg-img" src="${bg}">
      <div class="vig" style="background:radial-gradient(ellipse at 50% 50%,transparent 56%,rgba(24,16,8,0.52) 100%)"></div>

      <!-- Top-Left Physical Torn Polaroid Hero Cards Pinned with Brass Thumbtacks & Tape! -->
      <div style="position:absolute;top:24px;left:26px;display:flex;flex-direction:column;gap:14px">
        ${SQUAD.map((u,idx)=>{
          const rot = [-3, 2.2, -1.8, 2.8][idx];
          return `
            <div style="position:relative;width:214px;padding:10px 12px;background:linear-gradient(155deg,#f4ebd4,#dfd0ae);color:#2a1b10;transform:rotate(${rot}deg);box-shadow:0 8px 18px rgba(0,0,0,0.62);border:1px solid #b59d74">
              <!-- Translucent masking tape OR 3D brass thumbtack -->
              ${idx % 2 === 0
                ? `<span style="position:absolute;top:-10px;left:50%;transform:translateX(-50%) rotate(${idx===0?-4:5}deg);width:54px;height:18px;background:rgba(245,235,200,0.68);border:1px solid rgba(160,140,100,0.35)"></span>`
                : `<span style="position:absolute;top:-7px;left:22px;width:16px;height:16px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff0b8,#b5822a 65%,#5c3c0c);box-shadow:0 3px 5px rgba(0,0,0,0.65)"></span>`}
              <div style="display:flex;align-items:center;gap:10px">
                <img src="${A[u.id]}" style="width:52px;height:52px;object-fit:cover;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35)">
                <div style="flex:1">
                  <div style="display:flex;justify-content:space-between;align-items:baseline">
                    <b style="font-size:15px">${u.name}</b>
                    <span style="font-family:Barlow,sans-serif;font-size:11px;font-weight:900;color:#8f2c22">${u.key} · ${u.lv}</span>
                  </div>
                  <div style="height:6px;background:rgba(42,27,16,0.16);border-radius:3px;margin-top:5px"><i style="display:block;width:${u.hp}%;height:100%;background:#9e2a22;border-radius:3px"></i></div>
                  <div style="height:4px;background:rgba(42,27,16,0.14);border-radius:3px;margin-top:3px"><i style="display:block;width:${u.mp}%;height:100%;background:#265b8c;border-radius:3px"></i></div>
                </div>
              </div>
              ${u.star ? `<span style="position:absolute;top:-8px;right:-8px;width:26px;height:26px;border-radius:50%;background:#8f2c22;color:#fde68a;border:2px dashed #f5d89a;display:grid;place-items:center;font-size:13px">★</span>` : ''}
            </div>`;
        }).join('')}
      </div>

      <!-- Top-Right Brass Pocket-Watch Wave Dial + Stitched Coin Tag -->
      <div style="position:absolute;top:22px;right:26px;display:flex;align-items:center;gap:16px">
        <div style="padding:10px 18px;background:#f2e7cc;color:#2b1c10;border:1.5px solid #96784c;transform:rotate(-1.5deg);box-shadow:0 8px 18px rgba(0,0,0,0.58);font-family:Barlow,sans-serif;font-size:17px;font-weight:800;display:flex;gap:18px" class="num">
          <span style="color:#9a5b08">${gi('coins',17)} 145g</span>
          <span style="color:#9e2a22">${gi('heart',17)} 18/20</span>
          <span style="color:#5b21b6">${gi('crystal',17)} 24</span>
          <span style="color:#1e4d3b">${gi('banner',16)} 4/5</span>
        </div>
        <!-- Physical Brass Pocket Watch -->
        <div style="position:relative;width:112px;height:112px;border-radius:50%;background:radial-gradient(circle at 38% 32%,#faf3e0,#dfd0ac 78%);border:7px solid #b5893e;box-shadow:inset 0 0 0 2px #5c3e14,0 10px 24px rgba(0,0,0,0.75);display:flex;flex-direction:column;align-items:center;justify-content:center;color:#26180d">
          <div style="font-size:11px;font-weight:800;color:#8f2c22">Wave</div>
          <div class="num" style="font-size:32px;font-weight:900;line-height:0.95">5<span style="font-size:14px;color:#7a5b38">/25</span></div>
          <div style="font-family:Barlow,sans-serif;font-size:11px;font-weight:800;margin-top:2px">2× Speed</div>
        </div>
      </div>

      <!-- Bottom-Right Corner of a Leather-Bound Field Notebook Peeking In Diagonally! -->
      <div style="position:absolute;bottom:-26px;right:-24px;width:430px;height:218px;background:linear-gradient(145deg,#4d2e1b,#2e1a0e);border:3px solid #1e1008;outline:2px dashed rgba(235,205,160,0.45);outline-offset:-8px;border-radius:16px 0 0 0;transform:rotate(-3.5deg);box-shadow:0 16px 38px rgba(0,0,0,0.82);padding:20px 38px 34px 24px">
        <!-- Copper divider tabs poking out the top edge of the leather notebook -->
        <div style="position:absolute;top:-30px;left:22px;display:flex;gap:8px;font-family:Barlow,sans-serif">
          ${[['crown','Tavern','T','#f4e7c8'],['anvil','Armoury','I','#e5d2a7'],['portal','Portal','P','#d8c294'],['hammer','Builder','F','#c9ae7d']].map(([ic,lb,k,bgc])=>`
            <div style="padding:6px 12px;background:${bgc};color:#26160b;border:1.5px solid #6b4827;border-bottom:none;border-radius:6px 6px 0 0;font-size:13px;font-weight:900;display:flex;align-items:center;gap:5px">
              ${gi(ic,14)} ${lb} <span style="opacity:0.65">${k}</span>
            </div>`).join('')}
        </div>
        <div style="background:#f3e7c9;color:#2a1a0e;padding:12px 14px;border-radius:4px;height:100%;display:flex;flex-direction:column;justify-content:space-between;box-shadow:inset 0 0 18px rgba(110,72,32,0.28)">
          <div style="display:flex;justify-content:space-between;font-size:14px;font-weight:800;border-bottom:1px solid rgba(107,72,39,0.35);padding-bottom:6px">
            <span>Field Satchel</span><span style="color:#8f2c22">Merge ready · [R] 5g</span>
          </div>
          <div style="display:flex;gap:8px;align-items:center">
            ${STASH.map(s=>`<img src="${A[s.img]}" class="${s.cls}" style="width:48px;height:48px;border:2px solid;border-radius:4px;box-shadow:0 2px 6px rgba(0,0,0,0.35)">`).join('')}
          </div>
        </div>
      </div>
      ${hero ? kaedePopup(A, { bg:'#f3e7c9', border:'2px solid #6b4827', accent:'#8f2c22', ink:'#2a1a0e', sub:'#6b4a2b', well:'rgba(42,26,14,0.1)' }) : ''}
    </div>`;

  // =========================================================================
  // 08 · CONSTELLATION MERIDIAN (NieR / Arcane Observatory — Zero Solid Panels!)
  // =========================================================================
  if (id === '08') {
    const nodes = [
      { x: 64, y: 74, r: 44 },
      { x: 96, y: 196, r: 36 },
      { x: 98, y: 308, r: 36 },
      { x: 68, y: 420, r: 36 },
    ];
    return `
    <div class="scene" style="font-family:'URW Gothic','Barlow',sans-serif">
      <img class="bg-img" src="${bg}">
      <div class="vig" style="background:radial-gradient(ellipse at 50% 50%,transparent 58%,rgba(8,13,24,0.56) 100%)"></div>

      <!-- Pure Hairline SVG Meridian Curve, 360° Ring Gauges, Star Arc & Radial Orbital Wheel! -->
      <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none">
        <!-- Left Meridian Curve -->
        <path d="M24,0 Q138,240 24,520" fill="none" stroke="rgba(243,227,184,0.65)" stroke-width="1.4"/>
        <path d="M12,0 Q124,240 12,520" fill="none" stroke="rgba(103,232,249,0.28)" stroke-width="1" stroke-dasharray="4 8"/>
        ${SQUAD.map((u,i)=>{
          const n = nodes[i], C = 2*Math.PI*(n.r+6);
          return `
            <circle cx="${n.x}" cy="${n.y}" r="${n.r+6}" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="3.5"/>
            <circle cx="${n.x}" cy="${n.y}" r="${n.r+6}" fill="none" stroke="${i===0?'#f3e3b8':'#67e8f9'}" stroke-width="3.5" stroke-dasharray="${C*u.hp/100} ${C}" transform="rotate(-90 ${n.x} ${n.y})"/>
            <circle cx="${n.x}" cy="${n.y}" r="${n.r+12}" fill="none" stroke="rgba(243,227,184,0.28)" stroke-width="1"/>
          `;
        }).join('')}

        <!-- Top-Right Celestial Wave Star-Arc -->
        <path d="M1480,46 Q1700,112 1888,46" fill="none" stroke="rgba(243,227,184,0.75)" stroke-width="1.4"/>
        ${[0,1,2,3,4,5,6].map(k=>{
          const t = k/6, x = 1520 + t*340, y = 58 + Math.sin(t*Math.PI)*24;
          return `<circle cx="${x}" cy="${y}" r="${k===4?8:4.5}" fill="${k<=4?'#f3e3b8':'none'}" stroke="#f3e3b8" stroke-width="1.6"/>`;
        }).join('')}

        <!-- Bottom-Right Concentric Radial Orbital Command Wheel (Zero Solid Box!) -->
        <circle cx="1756" cy="916" r="118" fill="rgba(10,16,30,0.42)" stroke="rgba(243,227,184,0.65)" stroke-width="1.4"/>
        <circle cx="1756" cy="916" r="88" fill="none" stroke="rgba(103,232,249,0.4)" stroke-width="1" stroke-dasharray="4 6"/>
        <circle cx="1756" cy="916" r="46" fill="rgba(10,16,30,0.72)" stroke="#f3e3b8" stroke-width="2"/>
      </svg>

      <!-- Circular Hero Nodes Sitting Directly on the Left Meridian Arc -->
      ${SQUAD.map((u,i)=>{
        const n = nodes[i];
        return `
          <div style="position:absolute;left:${n.x - n.r}px;top:${n.y - n.r}px;width:${n.r*2}px;height:${n.r*2}px;border-radius:50%;overflow:hidden;border:2px solid #0d1320;box-shadow:0 6px 18px rgba(0,0,0,0.72)">
            <img src="${A[u.id]}" style="width:100%;height:100%;object-fit:cover">
          </div>
          <div class="ts" style="position:absolute;left:${n.x + n.r + 22}px;top:${n.y - 18}px">
            <div style="font-size:17px;font-weight:700;color:${i===0?'#f3e3b8':'#f1f5f9'}">${u.name} ${u.star?'<span style="color:#f3e3b8">★</span>':''}</div>
            <div class="num" style="font-size:12px;color:#67e8f9">${u.key} · Lv ${u.lv} · ${u.dps}</div>
          </div>`;
      }).join('')}

      <!-- Top-Right Starlight Telemetry -->
      <div class="ts num" style="position:absolute;top:18px;right:34px;text-align:right">
        <div style="font-size:21px;font-weight:700;color:#f3e3b8;letter-spacing:0.06em">Wave 5 / 25 · 2×</div>
        <div style="display:flex;gap:20px;justify-content:flex-end;font-size:16px;font-weight:700;margin-top:46px;color:#f1f5f9">
          <span style="color:#f3e3b8">${gi('coins',16)} 145</span>
          <span style="color:#fda4af">${gi('heart',16)} 18</span>
          <span style="color:#67e8f9">${gi('crystal',16)} 24</span>
          <span>${gi('banner',15,'#f3e3b8')} 4/5</span>
        </div>
      </div>

      <!-- Bottom-Right Satellite Nodes on the Orbital Ring -->
      ${[
        { ic:'crown',  lb:'T', deg:-135 },
        { ic:'anvil',  lb:'I', deg:-45 },
        { ic:'portal', lb:'P', deg:45 },
        { ic:'hammer', lb:'F', deg:135 },
      ].map(s=>{
        const rad = s.deg*Math.PI/180, x = 1756 + 118*Math.cos(rad), y = 916 + 118*Math.sin(rad);
        return `<div style="position:absolute;left:${Math.round(x-24)}px;top:${Math.round(y-24)}px;width:48px;height:48px;border-radius:50%;background:rgba(12,18,32,0.86);border:1.5px solid #f3e3b8;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#f3e3b8;box-shadow:0 6px 16px rgba(0,0,0,0.75)">
          ${gi(s.ic,19)}<span style="font-size:10px;font-weight:800;line-height:1;margin-top:1px">${s.lb}</span>
        </div>`;
      }).join('')}
      <div style="position:absolute;left:1710px;top:870px;width:92px;height:92px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center">
        <span style="font-size:22px;font-weight:800;color:#fff;line-height:1">2×</span>
        <span style="font-size:10px;color:#67e8f9;margin-top:2px">Space</span>
      </div>
      ${hero ? kaedePopup(A, { bg:'rgba(10,16,30,0.88)', border:'1px solid rgba(243,227,184,0.6)', accent:'#f3e3b8' }) : ''}
    </div>`;
  }

  // =========================================================================
  // 09 · ORIGAMI & KINTSUGI PORCELAIN (Monument Valley / Folded Ceramic)
  // =========================================================================
  if (id === '09') return `
    <div class="scene" style="font-family:'P052',Georgia,serif">
      <img class="bg-img" src="${bg}">
      <div class="vig" style="background:radial-gradient(ellipse at 50% 50%,transparent 58%,rgba(16,15,20,0.48) 100%)"></div>

      <!-- Top-Left Flush 3D Folded Paper Chevron Bookmarks Sticking Out of Left Edge -->
      <div style="position:absolute;top:24px;left:0;display:flex;flex-direction:column;gap:12px">
        ${SQUAD.map((u,idx)=>{
          const light = idx === 0;
          return `
            <div style="position:relative;width:${light?272:246}px;height:76px;filter:drop-shadow(0 8px 16px rgba(0,0,0,0.68))">
              <!-- Upper lit origami facet + lower shadow facet -->
              <svg viewBox="0 0 272 76" style="position:absolute;inset:0;width:100%;height:100%">
                <polygon points="0,0 242,0 272,38 0,38" fill="${light?'#faf6ec':'#26242c'}"/>
                <polygon points="0,38 272,38 242,76 0,76" fill="${light?'#e6decb':'#18171d'}"/>
                <!-- Molten gold kintsugi repair vein! -->
                <path d="M168,0 L184,22 L176,42 L198,76" fill="none" stroke="#eab652" stroke-width="2"/>
                <polyline points="0,0 242,0 272,38 242,76 0,76" fill="none" stroke="${light?'#eab652':'rgba(234,182,82,0.55)'}" stroke-width="1.5"/>
              </svg>
              <div style="position:relative;z-index:2;height:100%;padding:0 36px 0 14px;display:flex;align-items:center;gap:12px;color:${light?'#1c1b20':'#f5f1e8'}">
                <img src="${A[u.id]}" style="width:52px;height:52px;object-fit:cover;clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%)">
                <div style="flex:1;font-family:Barlow,sans-serif">
                  <div style="display:flex;justify-content:space-between;font-size:15px;font-weight:800"><span>${u.name} ${u.star?'★':''}</span><span style="color:#d4992e">${u.key} · ${u.lv}</span></div>
                  <div style="height:5px;background:rgba(128,128,128,0.26);margin-top:5px"><i style="display:block;width:${u.hp}%;height:100%;background:#c93326"></i></div>
                  <div style="height:3px;background:rgba(128,128,128,0.22);margin-top:3px"><i style="display:block;width:${u.mp}%;height:100%;background:#2563eb"></i></div>
                </div>
              </div>
            </div>`;
        }).join('')}
      </div>

      <!-- Top-Center Folded Origami Wave Pennant -->
      <div style="position:absolute;top:0;left:50%;transform:translateX(-50%);width:480px;height:78px;filter:drop-shadow(0 8px 18px rgba(0,0,0,0.68))">
        <svg viewBox="0 0 480 78" style="position:absolute;inset:0;width:100%;height:100%">
          <polygon points="0,0 240,0 240,78 44,58" fill="#26242c"/>
          <polygon points="240,0 480,0 436,58 240,78" fill="#19181f"/>
          <path d="M206,0 L224,34 L256,52 L240,78" fill="none" stroke="#eab652" stroke-width="2.2"/>
          <polyline points="0,0 44,58 240,78 436,58 480,0" fill="none" stroke="#eab652" stroke-width="1.8"/>
        </svg>
        <div style="position:relative;z-index:2;height:66px;display:flex;align-items:center;justify-content:center;gap:24px">
          <span style="font-size:22px;font-weight:800;color:#faf6ec">Wave 5 <span style="font-size:14px;color:#eab652">/ 25</span></span>
          <span style="padding:4px 12px;background:#c93326;color:#fff;font-family:Barlow,sans-serif;font-size:13px;font-weight:900">2×</span>
          <span class="num" style="font-family:Barlow,sans-serif;font-size:16px;font-weight:800;color:#f5d57a">${gi('coins',16)} 145 &nbsp; <span style="color:#f08080">${gi('heart',16)} 18</span></span>
        </div>
      </div>

      <!-- Bottom-Right Triangular Folded Ceramic Wedge with Kintsugi Gold Cracks! -->
      <svg viewBox="0 0 460 280" style="position:absolute;bottom:0;right:0;width:460px;height:280px;pointer-events:none;filter:drop-shadow(0 -6px 24px rgba(0,0,0,0.72))">
        <polygon points="460,0 460,280 0,280" fill="#1c1b22"/>
        <polygon points="460,0 460,280 230,280" fill="#25232d"/>
        <path d="M230,140 L294,186 L268,238 L322,280 M358,64 L344,124 L406,158 L460,152" fill="none" stroke="#eab652" stroke-width="2.2"/>
        <line x1="0" y1="280" x2="460" y2="0" stroke="#eab652" stroke-width="2.5"/>
      </svg>
      <div style="position:absolute;bottom:22px;right:24px;display:flex;flex-direction:column;align-items:flex-end;gap:12px;font-family:Barlow,sans-serif">
        <div style="display:flex;gap:8px">
          ${STASH.slice(0,4).map(s=>`<img src="${A[s.img]}" class="${s.cls}" style="width:42px;height:42px;border:2px solid;transform:rotate(45deg) scale(0.84)">`).join('')}
        </div>
        <div style="display:flex;gap:10px">
          ${[['hammer','Builder','F'],['crown','Tavern','T'],['anvil','Armoury','I'],['portal','Portal','P']].map(([ic,lb,k])=>`
            <div style="padding:8px 13px;background:#faf6ec;color:#1c1b20;font-size:13px;font-weight:900;border-bottom:3px solid #eab652;display:flex;align-items:center;gap:6px">
              ${gi(ic,15,'#9a6510')} ${lb} <span style="opacity:0.55">${k}</span>
            </div>`).join('')}
        </div>
      </div>
      ${hero ? kaedePopup(A, { bg:'#1c1b22', border:'2px solid #eab652', accent:'#eab652' }) : ''}
    </div>`;

  // =========================================================================
  // 10 · HOLO-GLASS BLADES (Ghostwire / Arknights Endfield — Chromatic Glass)
  // =========================================================================
  return `
    <div class="scene" style="font-family:'URW Gothic','Barlow',sans-serif">
      <img class="bg-img" src="${bg}">
      <div class="vig" style="background:radial-gradient(ellipse at 50% 50%,transparent 56%,rgba(5,10,20,0.58) 100%)"></div>

      <!-- Top-Left Chromatic Cyan/Magenta Frosted Glass Hero Blades + Watermark Numerals -->
      <div style="position:absolute;top:22px;left:22px;display:flex;flex-direction:column;gap:12px">
        ${SQUAD.map((u,idx)=>{
          const sel = idx === 0;
          return `
            <div class="scanlines" style="position:relative;width:258px;height:78px;padding:8px 14px;background:rgba(10,16,28,0.74);backdrop-filter:blur(10px);border:1px solid ${sel?'#00f0ff':'rgba(0,240,255,0.42)'};box-shadow:-3px 0 0 #ff2a85, 3px 0 0 #00f0ff, 0 10px 24px rgba(0,0,0,0.68);display:flex;align-items:center;gap:12px;overflow:hidden">
              <span class="num" style="position:absolute;right:8px;bottom:-10px;font-size:62px;font-weight:900;color:rgba(0,240,255,0.12);line-height:1;pointer-events:none">0${idx+1}</span>
              <img src="${A[u.id]}" style="width:54px;height:54px;object-fit:cover;border:1.5px solid #00f0ff">
              <div style="flex:1;position:relative;z-index:2">
                <div style="display:flex;justify-content:space-between;align-items:baseline">
                  <b style="font-size:17px;color:#fff">${u.name} ${u.star?'<span style="color:#ff2a85">★</span>':''}</b>
                  <span style="font-size:12px;color:#00f0ff;font-weight:700">${u.key} · L${u.lv}</span>
                </div>
                <div style="height:4px;background:rgba(255,255,255,0.14);margin-top:7px"><i style="display:block;width:${u.hp}%;height:100%;background:#00f0ff;box-shadow:0 0 10px #00f0ff"></i></div>
                <div style="height:3px;background:rgba(255,255,255,0.12);margin-top:4px"><i style="display:block;width:${u.mp}%;height:100%;background:#ff2a85"></i></div>
              </div>
            </div>`;
        }).join('')}
      </div>

      <!-- Top-Right Giant Wireframe Ghost '05' + Chromatic Telemetry -->
      <div style="position:absolute;top:12px;right:28px;text-align:right">
        <div class="num" style="font-size:108px;font-weight:900;line-height:0.82;color:transparent;-webkit-text-stroke:2px rgba(0,240,255,0.52);text-shadow:3px 0 0 rgba(255,42,133,0.42);pointer-events:none">05</div>
        <div class="scanlines num" style="margin-top:-24px;position:relative;z-index:2;padding:9px 20px;background:rgba(10,16,28,0.8);backdrop-filter:blur(8px);border:1px solid rgba(0,240,255,0.55);box-shadow:-2px 0 0 #ff2a85, 2px 0 0 #00f0ff;display:flex;gap:20px;font-size:18px;font-weight:800">
          <span style="color:#fde047">${gi('coins',17)} 145</span>
          <span style="color:#ff2a85">${gi('heart',17)} 18</span>
          <span style="color:#00f0ff">${gi('crystal',17)} 24</span>
          <span style="color:#fff">${gi('banner',16)} 4/5</span>
          <span style="color:#00f0ff">2×</span>
        </div>
      </div>

      <!-- Bottom-Center Light-Beam Holographic Prism Rail -->
      ${hero ? kaedePopup(A, { bg:'rgba(10,16,28,0.88)', border:'1.5px solid #00f0ff', accent:'#00f0ff', extraStyle:'box-shadow:-3px 0 0 #ff2a85, 3px 0 0 #00f0ff' }) : `
        <div class="scanlines" style="position:absolute;bottom:22px;left:50%;transform:translateX(-50%);padding:10px 26px;background:rgba(10,16,28,0.78);backdrop-filter:blur(10px);border-top:2px solid #00f0ff;border-bottom:2px solid #ff2a85;display:flex;align-items:center;gap:22px;box-shadow:0 12px 32px rgba(0,0,0,0.75)">
          ${[['hammer','Builder','F'],['crown','Tavern','T'],['anvil','Armoury','I'],['portal','Portal','P']].map(([ic,lb,k])=>`
            <div style="display:flex;align-items:center;gap:8px;font-size:15px;font-weight:700;color:#f1f5f9">
              <span style="color:#00f0ff">${gi(ic,18)}</span><span>${lb}</span><span style="font-size:12px;color:#ff2a85">[${k}]</span>
            </div>`).join('')}
          <div style="width:1px;height:32px;background:linear-gradient(180deg,#00f0ff,#ff2a85)"></div>
          <div style="display:flex;gap:7px">
            ${STASH.slice(0,4).map(s=>`<img src="${A[s.img]}" class="${s.cls}" style="width:38px;height:38px;border:1.5px solid">`).join('')}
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
<title>Riftward — 10 Radical Creative WC3 Top-Left HUD Concepts</title>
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
      <div class="tfoot"><b>${{c.id}} · ${{c.name}}</b><span>${{c.ref}}</span></div>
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

print("Built hud12 gallery.html (", len(GALLERY_HTML), "bytes ) + 10 standalone 1920x1080 mockups")
