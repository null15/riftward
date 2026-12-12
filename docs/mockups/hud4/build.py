#!/usr/bin/env python3
"""
Assembles the round 4 HUD mockups into standalone pages in out/. Round 4 takes
skin B of round 3 (slate, the owner's pick) and varies it ten ways. There is
one layout (layout.html, content only), one base style (base.css: skin B in
round 3's positions) and ten variants (variants/*.html). A variant is a style
block, optionally a script, and optionally elements of its own between
<!--EXTRA--> and <!--/EXTRA-->, which go into the stage at layout.html's
EXTRA marker. Each variant is built in three states:

  general  nothing selected: the small general HUD;
  hero     Kaede selected: her card replaces the general HUD;
  tavern   the Tavern building clicked: the general HUD and the Tavern window.

For each variant it writes one page per state and a sheet page with the three
states stacked (1280 x 2160), which is what gets rendered.

Fonts (url(FONT:file)) come from ../hud2/fonts. Textures (url(tex/...)) and
pictures (url(art/...), src="art/...") are looked up here, then in ../hud3,
then in ../hud2. Each is inlined once per page.

A script at the end of each page checks every stage and logs the result to
the console (read it with html_preview). Hidden elements are skipped.

- regions marked data-g="name" sit on the 4 px grid;
- no text is wider or taller than its box;
- text marked .num (a number the player reads) is at least 14 px;
- regions marked data-box never overlap each other (data-under ones may sit
  under others) or leave the stage;
- no data-box covers what must stay in view: Kaede when she is selected, the
  rift ring and the core tile otherwise (rectangles measured on the captures);
- footprint: the share of the screen the visible data-box regions cover;
- the number of words on screen.

Run: python3 docs/mockups/hud4/build.py [variant ...]
"""
import base64, glob, mimetypes, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
HUD3 = os.path.join(HERE, '..', 'hud3')
HUD2 = os.path.join(HERE, '..', 'hud2')
OUT = os.path.join(HERE, 'out')
STATES = ['general', 'hero', 'tavern']
os.makedirs(OUT, exist_ok=True)

CHECK = r"""<script>
document.fonts.ready.then(() => {
  // Rectangles that must stay in view, measured on art/world-*.jpg (left, top, right, bottom).
  const CLEAR = { hero: [['Kaede', 532, 316, 604, 404]], general: [['rift ring', 240, 56, 278, 112], ['core tile', 1040, 472, 1112, 528]] };
  CLEAR.tavern = CLEAR.general;
  const log = [];
  for (const stage of document.querySelectorAll('.stage')) {
    const s = stage.getBoundingClientRect(), out = [], state = stage.dataset.state;
    const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
    const R = (el) => { const r = el.getBoundingClientRect(); return { left: r.left - s.left, top: r.top - s.top, right: r.right - s.left, bottom: r.bottom - s.top, width: r.width, height: r.height }; };
    const hit = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
    for (const el of stage.querySelectorAll('[data-g]')) { if (!shown(el)) continue; const r = R(el); for (const k of ['left', 'top', 'width', 'height']) if (Math.abs(r[k] - Math.round(r[k] / 4) * 4) > 0.6) out.push(`grid ${el.dataset.g}: ${k} ${r[k].toFixed(1)}`); }
    for (const el of stage.querySelectorAll('*')) { if (!shown(el) || el.children.length || !el.textContent.trim()) continue; const cs = getComputedStyle(el); if (cs.display === 'inline') continue; if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) out.push(`clipped: "${el.textContent.trim().slice(0, 30)}" ${el.scrollWidth}x${el.scrollHeight} in ${el.clientWidth}x${el.clientHeight}`); }
    for (const el of stage.querySelectorAll('.num')) { if (!shown(el)) continue; const f = parseFloat(getComputedStyle(el).fontSize); if (f < 14) out.push(`small number ${f}px: ${el.textContent.trim()}`); }
    const boxes = [...stage.querySelectorAll('[data-box]')].filter(shown);
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      if (boxes[i].hasAttribute('data-under') || boxes[j].hasAttribute('data-under')) continue;
      if (hit(R(boxes[i]), R(boxes[j]))) out.push(`overlap: ${boxes[i].dataset.box} and ${boxes[j].dataset.box}`); }
    for (const el of boxes) { const r = R(el); if (r.left < -0.5 || r.top < -0.5 || r.right > s.width + 0.5 || r.bottom > s.height + 0.5) out.push(`off stage: ${el.dataset.box}`); }
    for (const [what, l, t, rr, b] of CLEAR[state] || []) for (const el of boxes) if (hit(R(el), { left: l, top: t, right: rr, bottom: b })) out.push(`covers the ${what}: ${el.dataset.box}`);
    // Footprint on a 4 px raster, so overlapping regions are counted once.
    const W = s.width / 4, H = s.height / 4, cov = new Uint8Array(W * H);
    for (const el of boxes) { const r = R(el); for (let y = Math.max(0, Math.floor(r.top / 4)); y < Math.min(H, Math.ceil(r.bottom / 4)); y++) for (let x = Math.max(0, Math.floor(r.left / 4)); x < Math.min(W, Math.ceil(r.right / 4)); x++) cov[y * W + x] = 1; }
    const foot = (100 * cov.reduce((a, b) => a + b, 0) / cov.length).toFixed(1);
    let words = 0; const walk = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) { const n = walk.currentNode; if (!n.parentElement || !shown(n.parentElement)) continue; words += (n.textContent.match(/[A-Za-z]{2,}/g) || []).length; }
    log.push(`${state}: ` + (out.length ? 'CHECKS FAILED\n  ' + out.join('\n  ') : 'checks ok') + `, footprint ${foot}%, ${words} words`);
  }
  console.warn(log.join('\n'));
});
</script>"""


def find(rel):
    for base in (HERE, HUD3, HUD2):
        p = os.path.join(base, rel)
        if os.path.exists(p):
            return p
    raise FileNotFoundError(rel)


def data_uri(path):
    kind = mimetypes.guess_type(path)[0] or ('font/woff2' if path.endswith('.woff2') else 'image/webp')
    with open(path, 'rb') as f:
        return 'data:%s;base64,%s' % (kind, base64.b64encode(f.read()).decode())


def inline(page):
    page = re.sub(r'url\(FONT:([^)]+)\)', lambda m: 'url(%s)' % data_uri(os.path.join(HUD2, 'fonts', m.group(1))), page)
    used = sorted(set(re.findall(r'url\(((?:tex|art)/[^)]+)\)', page)))
    names = {u: '--img-' + re.sub(r'\W', '-', u) for u in used}
    page = re.sub(r'url\(((?:tex|art)/[^)]+)\)', lambda m: 'var(%s)' % names[m.group(1)], page)
    props = ''.join('%s:url(%s);' % (names[u], data_uri(find(u))) for u in used)
    page = page.replace('<style>', '<style>:root{%s}' % props, 1)
    cache = {}
    def src(m):
        if m.group(1) not in cache:
            cache[m.group(1)] = data_uri(find(m.group(1)))
        return 'src="%s"' % cache[m.group(1)]
    return re.sub(r'src="([^":]+\.(?:jpg|png|webp))"', src, page)


def build(path):
    name = os.path.basename(path)[:-5]
    variant = open(path).read()
    extra = ''
    m = re.search(r'<!--EXTRA-->(.*?)<!--/EXTRA-->', variant, re.S)
    if m:
        extra, variant = m.group(1), variant[:m.start()] + variant[m.end():]
    layout = open(os.path.join(HERE, 'layout.html')).read().replace('<!--EXTRA-->', extra)
    icons = open(os.path.join(HUD2, 'icons.svg')).read() + open(os.path.join(HUD3, 'icons.svg')).read()
    base = '<style>%s</style>' % open(os.path.join(HERE, 'base.css')).read()
    head = '<!doctype html><html><head><meta charset="utf-8"><title>%s %s</title><style>html,body{margin:0;padding:0!important;background:#000}</style></head><body>'
    stages = {s: layout.replace('data-state="STATE"', 'data-state="%s"' % s) for s in STATES}
    pages = {s: head % (name, s) + icons + base + stages[s] + variant + CHECK + '</body></html>' for s in STATES}
    pages['sheet'] = head % (name, 'sheet') + icons + base + ''.join(stages[s] for s in STATES) + variant + CHECK + '</body></html>'
    for s, page in pages.items():
        out = os.path.join(OUT, '%s-%s.page.html' % (name, s))
        open(out, 'w').write(inline(page))
    print(name, 'ok')


wanted = sys.argv[1:]
for v in sorted(glob.glob(os.path.join(HERE, 'variants', '*.html'))):
    if not wanted or any(w in os.path.basename(v) for w in wanted):
        build(v)
