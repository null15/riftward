#!/usr/bin/env python3
"""
Assembles the round 3 HUD mockups into standalone pages in out/. There is one
layout (layout.html) and several skins (skins/*.html). Each skin is built in
four states of that one layout:

  general  nothing selected: the small general HUD;
  hero     a hero selected: her card replaces the general HUD (the top bar stays);
  talent   as hero, with the talent offer open;
  tavern   the Tavern building clicked: the general HUD and the Tavern window.

Fonts (url(FONT:file)) come from ../hud2/fonts. Textures (url(tex/...)) and
pictures (url(art/...), src="art/...") are looked up here first, then in
../hud2. Each is inlined once.

A script at the end of each page checks the layout and logs the result to the
console (read it with html_preview). Hidden elements are skipped.

- regions marked data-g="name" sit on the 4 px grid;
- no text is wider or taller than its box;
- text marked .num (a number the player reads) is at least 14 px;
- regions marked data-box never overlap each other or leave the stage;
- footprint: the share of the screen the visible data-box regions cover;
- the number of words on screen.

Run: python3 docs/mockups/hud3/build.py [skin ...]
"""
import base64, glob, mimetypes, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
HUD2 = os.path.join(HERE, '..', 'hud2')
OUT = os.path.join(HERE, 'out')
STATES = ['general', 'hero', 'talent', 'tavern']
os.makedirs(OUT, exist_ok=True)

CHECK = r"""<script>
document.fonts.ready.then(() => setTimeout(() => {
  const stage = document.querySelector('.stage'), s = stage.getBoundingClientRect(), out = [];
  const shown = (el) => el.getClientRects().length > 0;
  const R = (el) => { const r = el.getBoundingClientRect(); return { left: r.left - s.left, top: r.top - s.top, right: r.right - s.left, bottom: r.bottom - s.top, width: r.width, height: r.height }; };
  for (const el of stage.querySelectorAll('[data-g]')) { if (!shown(el)) continue; const r = R(el); for (const k of ['left', 'top', 'width', 'height']) if (Math.abs(r[k] - Math.round(r[k] / 4) * 4) > 0.6) out.push(`grid ${el.dataset.g}: ${k} ${r[k].toFixed(1)}`); }
  for (const el of stage.querySelectorAll('*')) { if (!shown(el) || el.children.length || !el.textContent.trim()) continue; const cs = getComputedStyle(el); if (cs.display === 'inline') continue; if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) out.push(`clipped: "${el.textContent.trim().slice(0, 30)}" ${el.scrollWidth}x${el.scrollHeight} in ${el.clientWidth}x${el.clientHeight}`); }
  for (const el of stage.querySelectorAll('.num')) { if (!shown(el)) continue; const f = parseFloat(getComputedStyle(el).fontSize); if (f < 14) out.push(`small number ${f}px: ${el.textContent.trim()}`); }
  const boxes = [...stage.querySelectorAll('[data-box]')].filter(shown);
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = R(boxes[i]), b = R(boxes[j]); if (a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5) out.push(`overlap: ${boxes[i].dataset.box} and ${boxes[j].dataset.box}`); }
  for (const el of boxes) { const r = R(el); if (r.left < -0.5 || r.top < -0.5 || r.right > s.width + 0.5 || r.bottom > s.height + 0.5) out.push(`off stage: ${el.dataset.box}`); }
  // Footprint on a 4 px raster, so overlapping regions are counted once.
  const W = s.width / 4, H = s.height / 4, cov = new Uint8Array(W * H);
  for (const el of boxes) { const r = R(el); for (let y = Math.max(0, Math.floor(r.top / 4)); y < Math.min(H, Math.ceil(r.bottom / 4)); y++) for (let x = Math.max(0, Math.floor(r.left / 4)); x < Math.min(W, Math.ceil(r.right / 4)); x++) cov[y * W + x] = 1; }
  const foot = (100 * cov.reduce((a, b) => a + b, 0) / cov.length).toFixed(1);
  let words = 0; const walk = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) { const n = walk.currentNode; if (!n.parentElement || !shown(n.parentElement)) continue; words += (n.textContent.match(/[A-Za-z]{2,}/g) || []).length; }
  console.warn((out.length ? 'CHECKS FAILED\n' + out.join('\n') : 'checks ok') + `\nfootprint: ${foot}% of the screen, words on screen: ${words}`);
}, 50));
</script>"""


def find(rel):
    for base in (HERE, HUD2):
        p = os.path.join(base, rel)
        if os.path.exists(p):
            return p
    raise FileNotFoundError(rel)


def data_uri(path):
    kind = mimetypes.guess_type(path)[0] or ('font/woff2' if path.endswith('.woff2') else 'image/webp')
    with open(path, 'rb') as f:
        return 'data:%s;base64,%s' % (kind, base64.b64encode(f.read()).decode())


def build(skin_path):
    name = os.path.basename(skin_path)[:-5]
    skin = open(skin_path).read()
    layout = open(os.path.join(HERE, 'layout.html')).read()
    icons = open(os.path.join(HUD2, 'icons.svg')).read() + open(os.path.join(HERE, 'icons.svg')).read()
    for state in STATES:
        body = icons + layout.replace('data-state="STATE"', 'data-state="%s"' % state) + skin
        page = '<!doctype html><html><head><meta charset="utf-8"><title>%s %s</title><style>html,body{margin:0;padding:0!important;background:#000}</style></head><body>%s%s</body></html>' % (
            name, state, body, CHECK)
        page = re.sub(r'url\(FONT:([^)]+)\)', lambda m: 'url(%s)' % data_uri(os.path.join(HUD2, 'fonts', m.group(1))), page)
        used = sorted(set(re.findall(r'url\(((?:tex|art)/[^)]+)\)', page)))
        names = {u: '--img-' + re.sub(r'\W', '-', u) for u in used}
        page = re.sub(r'url\(((?:tex|art)/[^)]+)\)', lambda m: 'var(%s)' % names[m.group(1)], page)
        props = ''.join('%s:url(%s);' % (names[u], data_uri(find(u))) for u in used)
        page = page.replace('<style>', '<style>:root{%s}' % props, 1)
        page = re.sub(r'src="([^":]+\.(?:jpg|png|webp))"', lambda m: 'src="%s"' % data_uri(find(m.group(1))), page)
        out = os.path.join(OUT, '%s-%s.page.html' % (name, state))
        open(out, 'w').write(page)
        print(os.path.basename(out), os.path.getsize(out))


wanted = sys.argv[1:]
for skin in sorted(glob.glob(os.path.join(HERE, 'skins', '*.html'))):
    if not wanted or any(w in os.path.basename(skin) for w in wanted):
        build(skin)
