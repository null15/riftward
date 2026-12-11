#!/usr/bin/env python3
"""
Assembles the round 2 HUD mockups into standalone pages in out/. Each part in
parts/ is one mockup, built alone after one of the owner's reference images:
it carries its own <style>, and shares only the backdrop, the portraits, the
icons and the fonts. Fonts (url(FONT:file)), textures (url(tex/...)) and
pictures (url(art/...), src="art/...") are inlined, each once.

A script at the end of each page checks the layout and logs the result to the
console (read it with html_preview):

- regions marked data-g="name" sit on the 4 px grid;
- elements marked data-a="top:name bottom:name ..." share that edge;
- no text is wider or taller than its box;
- text marked .num (a number the player reads) is at least 14 px;
- regions marked data-box never overlap each other, except the tooltip
  (data-tip) and the pointer (.cursor);
- the number of words on screen, the tooltip excluded.

Run: python3 docs/mockups/hud2/build.py [name ...]
"""
import base64, glob, mimetypes, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True)

CHECK = r"""<script>
document.fonts.ready.then(() => {
  const stage = document.querySelector('.stage'), s = stage.getBoundingClientRect(), out = [];
  const R = (el) => { const r = el.getBoundingClientRect(); return { left: r.left - s.left, top: r.top - s.top, right: r.right - s.left, bottom: r.bottom - s.top, width: r.width, height: r.height, mid: (r.top + r.bottom) / 2 - s.top, centre: (r.left + r.right) / 2 - s.left }; };
  for (const el of stage.querySelectorAll('[data-g]')) { const r = R(el); for (const k of ['left', 'top', 'width', 'height']) if (Math.abs(r[k] - Math.round(r[k] / 4) * 4) > 0.6) out.push(`grid ${el.dataset.g}: ${k} ${r[k].toFixed(1)}`); }
  const groups = {};
  for (const el of stage.querySelectorAll('[data-a]')) for (const tok of el.dataset.a.trim().split(/\s+/)) { const [edge] = tok.split(':'); (groups[tok] ||= []).push(R(el)[edge]); }
  for (const [tok, v] of Object.entries(groups)) { if (v.length < 2) out.push(`align ${tok}: only one element`); else if (Math.max(...v) - Math.min(...v) > 0.6) out.push(`align ${tok}: ${v.map((x) => x.toFixed(1)).join(' ')}`); }
  for (const el of stage.querySelectorAll('*')) { if (el.children.length || !el.textContent.trim()) continue; const cs = getComputedStyle(el); if (cs.display === 'inline') continue; if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 2) out.push(`clipped: "${el.textContent.trim().slice(0, 32)}" ${el.scrollWidth}x${el.scrollHeight} in ${el.clientWidth}x${el.clientHeight}`); }
  for (const el of stage.querySelectorAll('.num')) { const f = parseFloat(getComputedStyle(el).fontSize); if (f < 14) out.push(`small number ${f}px: ${el.textContent.trim()}`); }
  const boxes = [...stage.querySelectorAll('[data-box]')].filter((el) => !el.hasAttribute('data-tip'));
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = R(boxes[i]), b = R(boxes[j]); if (a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5) out.push(`overlap: ${boxes[i].dataset.box} and ${boxes[j].dataset.box}`); }
  for (const el of stage.querySelectorAll('[data-box]')) { const r = R(el); if ((r.left < -0.5 || r.top < -0.5 || r.right > s.width + 0.5 || r.bottom > s.height + 0.5) && !el.dataset.bleed) out.push(`off stage: ${el.dataset.box}`); }
  const tip = stage.querySelector('[data-tip]'); let words = 0;
  const walk = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) { const n = walk.currentNode; if (tip && tip.contains(n)) continue; words += (n.textContent.match(/[A-Za-z]{2,}/g) || []).length; }
  console.warn((out.length ? 'CHECKS FAILED\n' + out.join('\n') : 'checks ok') + `\nwords on screen: ${words}` + (tip ? `, tooltip: ${(tip.textContent.match(/[A-Za-z]{2,}/g) || []).length}` : ''));
});
</script>"""


def data_uri(path):
    kind = mimetypes.guess_type(path)[0] or ('font/woff2' if path.endswith('.woff2') else 'image/webp')
    with open(path, 'rb') as f:
        return 'data:%s;base64,%s' % (kind, base64.b64encode(f.read()).decode())


def build(part):
    body = open(part).read()
    icons = open(os.path.join(HERE, 'icons.svg')).read()
    page = '<!doctype html><html><head><meta charset="utf-8"><title>%s</title><style>html,body{margin:0;padding:0!important;background:#000}</style></head><body>%s%s%s</body></html>' % (
        os.path.basename(part), icons, body, CHECK)
    page = re.sub(r'url\(FONT:([^)]+)\)', lambda m: 'url(%s)' % data_uri(os.path.join(HERE, 'fonts', m.group(1))), page)
    # Each image is inlined once, as a custom property, however many rules use it.
    used = sorted(set(re.findall(r'url\(((?:tex|art)/[^)]+)\)', page)))
    names = {u: '--img-' + re.sub(r'\W', '-', u) for u in used}
    page = re.sub(r'url\(((?:tex|art)/[^)]+)\)', lambda m: 'var(%s)' % names[m.group(1)], page)
    props = ''.join('%s:url(%s);' % (names[u], data_uri(os.path.join(HERE, u))) for u in used)
    page = page.replace('<style>', '<style>:root{%s}' % props, 1)
    page = re.sub(r'src="([^":]+\.(?:jpg|png|webp))"', lambda m: 'src="%s"' % data_uri(os.path.join(HERE, m.group(1))), page)
    out = os.path.join(OUT, os.path.basename(part).replace('.html', '.page.html'))
    open(out, 'w').write(page)
    print(os.path.basename(out), os.path.getsize(out))


wanted = sys.argv[1:]
for part in sorted(glob.glob(os.path.join(HERE, 'parts', '*.html'))):
    if not wanted or any(w in os.path.basename(part) for w in wanted):
        build(part)
