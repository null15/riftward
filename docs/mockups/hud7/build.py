#!/usr/bin/env python3
"""
Builds the round 7 camp mockups (ask A55: ten variants of one camp, round 6's 03 Campaign map with 04's Runes page, in ten materials): one standalone page per frame in out/ (not committed), a PNG of each in renders/,
and renders/all.jpg, a contact sheet of every frame.

A frame (frames/NN-name.html) is a style block and one .stage (`<!--#include name-->` pulls in parts/name.html), 1920 x 1080, with a backdrop captured from the game
(art/*.jpg, made by capture.mjs) and the HUD drawn over it. Every page gets the fonts (fonts/, OFL), kit.css (the
type system, the materials and the components), the live HUD's icon sheet (src/ui/hud/icons.svg) and this round's
(icons.svg). url(tex/...) and src="art/..." resolve here; src="hud:..." and url(hud:...) resolve in src/ui/hud, for
the hero portraits and the item icons. Everything is inlined once per page.

Each page runs a layout check and logs it; build.py reads the log and fails (exit 1) when a check fails:
  - text clipped by its box, or a label that wraps to a second line (only .para text may wrap);
  - a well, button, slot, portrait or chip that spills out of the data-box region it belongs to, or text that
    spills out of the well, plate, button, chip or tooltip it sits in (a card too small for its text);
  - a number (.num) under 19 px (14 px in the live HUD's units at 1080p);
  - data-box regions overlapping (unless one is data-under) or leaving the screen;
  - a data-box over what the frame must leave in view (the stage's data-clear rectangles);
  - a dot separator (U+00B7 or U+2022) anywhere in the text;
  - a font size outside the five of the type system, or a family other than Barlow and Barlow Condensed;
  - capitals or small capitals with letter spacing (the old wide-tracked small capitals);
  - a flat fill: a box with a colour or a gradient but no texture (url) in its background.
It also logs the footprint (the share of the screen the data-box regions cover) and the words on screen.

Run: python3 docs/mockups/hud7/build.py [frame-name-part ...]   e.g. v03- for one variant
"""
import base64, glob, json, mimetypes, os, re, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
HUD = os.path.join(ROOT, 'src', 'ui', 'hud')
OUT = os.path.join(HERE, 'out')
RENDERS = os.path.join(HERE, 'renders')
os.makedirs(OUT, exist_ok=True)
os.makedirs(RENDERS, exist_ok=True)

SIZES = [16, 19, 23, 30, 44]
FAMILIES = ['Barlow', 'Barlow Condensed']

CHECK = r"""<script>
document.fonts.ready.then(() => requestAnimationFrame(() => {
  const SIZES = __SIZES__, FAMILIES = __FAMILIES__;
  const stage = document.querySelector('.stage'), s = stage.getBoundingClientRect(), out = [];
  const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[data-skip-check]');
  const R = (el) => { const r = el.getBoundingClientRect(); return { left: r.left - s.left, top: r.top - s.top, right: r.right - s.left, bottom: r.bottom - s.top }; };
  const hit = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
  const label = (el) => (el.dataset.box || el.className || el.tagName).toString().slice(0, 40);
  const sizes = new Set(), fams = new Set();
  for (const el of stage.querySelectorAll('*')) {
    if (!shown(el)) continue;
    const cs = getComputedStyle(el);
    const own = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => n.textContent.trim()).join(' ');
    if (own) {
      const f = parseFloat(cs.fontSize); sizes.add(f);
      const fam = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim(); fams.add(fam);
      if (!SIZES.includes(Math.round(f))) out.push(`size ${f}px outside the scale: "${own.slice(0, 24)}"`);
      if (!FAMILIES.includes(fam)) out.push(`family ${fam}: "${own.slice(0, 24)}"`);
      if (/[·•]/.test(own)) out.push(`dot separator: "${own.slice(0, 30)}"`);
      const caps = cs.textTransform === 'uppercase' || cs.fontVariantCaps !== 'normal';
      if (caps && own.length > 1) out.push(`capitals or small capitals: "${own.slice(0, 24)}"`);
      if (parseFloat(cs.letterSpacing) > 0.6) out.push(`letter spacing ${cs.letterSpacing}: "${own.slice(0, 24)}"`);
    }
    if (!el.children.length && el.textContent.trim() && !el.closest('.para')) {
      const rg = document.createRange(); rg.selectNodeContents(el);
      const tops = new Set([...rg.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.bottom)));
      if (tops.size > 1) out.push(`wrapped: "${el.textContent.trim().slice(0, 30)}"`);
    }
    if (!el.children.length && el.textContent.trim() && cs.display !== 'inline' && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1))
      out.push(`clipped: "${el.textContent.trim().slice(0, 30)}" ${el.scrollWidth}x${el.scrollHeight} in ${el.clientWidth}x${el.clientHeight}`);
    const bgc = cs.backgroundColor, bgi = cs.backgroundImage;
    const coloured = !/rgba\(\d+, \d+, \d+, 0\)|transparent/.test(bgc) && bgc !== 'rgba(0, 0, 0, 0)';
    if ((coloured || bgi.includes('gradient')) && !bgi.includes('url(') && !el.matches('.bg, img, svg, use, path')) out.push(`flat fill: ${label(el)}`);
  }
  for (const el of stage.querySelectorAll('.num')) { if (!shown(el)) continue; const f = parseFloat(getComputedStyle(el).fontSize); if (f < 19) out.push(`small number ${f}px: ${el.textContent.trim()}`); }
  const boxes = [...stage.querySelectorAll('[data-box]')].filter(shown);
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    if (boxes[i].hasAttribute('data-under') || boxes[j].hasAttribute('data-under')) continue;
    if (hit(R(boxes[i]), R(boxes[j]))) out.push(`overlap: ${boxes[i].dataset.box} and ${boxes[j].dataset.box}`); }
  for (const el of stage.querySelectorAll('*')) {
    if (el.children.length || !el.textContent.trim() || !shown(el) || el.closest('.badge')) continue;
    const box = el.parentElement && el.parentElement.closest('.well, .plate, .btn, .chip, .tip, .slot, .port');
    if (!box) continue;
    const r = R(el), o = R(box);
    if (r.left < o.left - 1 || r.top < o.top - 1 || r.right > o.right + 1 || r.bottom > o.bottom + 1) out.push(`text spills out of its ${label(box)}: "${el.textContent.trim().slice(0, 30)}"`);
  }
  for (const el of stage.querySelectorAll('.well, .btn, .slot, .port, .chip')) {
    const box = el.parentElement && el.parentElement.closest('[data-box]');
    if (!box || !shown(el) || box.hasAttribute('data-skip-check')) continue;
    const r = R(el), o = R(box);
    if (r.left < o.left - 1 || r.top < o.top - 1 || r.right > o.right + 1 || r.bottom > o.bottom + 1) out.push(`spills out of ${box.dataset.box}: ${label(el)}`);
  }
  for (const el of boxes) { const r = R(el); if (r.left < -0.5 || r.top < -0.5 || r.right > s.width + 0.5 || r.bottom > s.height + 0.5) out.push(`off screen: ${el.dataset.box}`); }
  const clear = JSON.parse(stage.dataset.clear || '[]');
  for (const [what, l, t, rr, b] of clear) for (const el of boxes) if (!el.hasAttribute('data-under') && hit(R(el), { left: l, top: t, right: rr, bottom: b })) out.push(`covers the ${what}: ${el.dataset.box}`);
  const W = s.width / 4, H = s.height / 4, cov = new Uint8Array(W * H);
  for (const el of boxes) { const r = R(el); for (let y = Math.max(0, Math.floor(r.top / 4)); y < Math.min(H, Math.ceil(r.bottom / 4)); y++) for (let x = Math.max(0, Math.floor(r.left / 4)); x < Math.min(W, Math.ceil(r.right / 4)); x++) cov[y * W + x] = 1; }
  const foot = (100 * cov.reduce((a, b) => a + b, 0) / cov.length).toFixed(1);
  let words = 0; const walk = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) { const n = walk.currentNode; if (!n.parentElement || !shown(n.parentElement)) continue; words += (n.textContent.match(/[A-Za-z]{2,}/g) || []).length; }
  console.warn('CHECK ' + btoa(unescape(encodeURIComponent(JSON.stringify({ ok: out.length === 0, problems: [...new Set(out)], footprint: +foot, words, sizes: [...sizes].sort((a, b) => a - b), families: [...fams] })))));
}));
</script>"""
CHECK = CHECK.replace('__SIZES__', json.dumps(SIZES)).replace('__FAMILIES__', json.dumps(FAMILIES))


def resolve(rel):
    if rel.startswith('hud:'):
        return os.path.join(HUD, rel[4:])
    return os.path.join(HERE, rel)


def data_uri(path):
    kind = mimetypes.guess_type(path)[0] or ('font/woff2' if path.endswith('.woff2') else 'image/webp')
    with open(path, 'rb') as f:
        return 'data:%s;base64,%s' % (kind, base64.b64encode(f.read()).decode())


def inline(page):
    page = re.sub(r'url\(FONT:([^)]+)\)', lambda m: 'url(%s)' % data_uri(
        resolve(m.group(1)) if m.group(1).startswith('hud:') else os.path.join(HERE, 'fonts', m.group(1))), page)
    used = sorted(set(re.findall(r'url\(((?:tex|art|hud:)[^)]+)\)', page)))
    names = {u: '--img-' + re.sub(r'\W', '-', u) for u in used}
    page = re.sub(r'url\(((?:tex|art|hud:)[^)]+)\)', lambda m: 'var(%s)' % names[m.group(1)], page)
    props = ''.join('%s:url(%s);' % (names[u], data_uri(resolve(u))) for u in used)
    page = page.replace('<style>', '<style>:root{%s}' % props, 1)
    cache = {}

    def src(m):
        if m.group(1) not in cache:
            cache[m.group(1)] = data_uri(resolve(m.group(1)))
        return 'src="%s"' % cache[m.group(1)]
    return re.sub(r'src="((?:art/|tex/|hud:)[^"]+)"', src, page)


def chrome():
    found = sorted(glob.glob(os.path.expanduser('~/.t3/tools/chrome-headless-shell/linux64/*/chrome-headless-shell')),
                   key=lambda p: [int(x) for x in re.findall(r'\d+', p.split('/')[-2])])
    if not found:
        sys.exit('no chrome-headless-shell under ~/.t3/tools')
    return found[-1]


def render(html_path, png_path, size=(1920, 1080)):
    """Screenshots a page and returns its CHECK record (or None)."""
    with tempfile.TemporaryDirectory() as prof:
        p = subprocess.run([chrome(), '--no-sandbox', '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=%d,%d' % size,
                            '--virtual-time-budget=4000', '--enable-logging=stderr', '--v=0', '--user-data-dir=' + prof,
                            '--screenshot=' + png_path, 'file://' + html_path], capture_output=True, text=True, timeout=120)
    for line in p.stderr.splitlines():
        m = re.search(r'"CHECK ([A-Za-z0-9+/=]+)"', line)
        if m:
            return json.loads(base64.b64decode(m.group(1)).decode('utf-8'))
    return None


def build(path, icons, kit):
    name = os.path.basename(path)[:-5]
    frame = open(path).read()
    for _ in range(3):  # parts may include parts
        frame = re.sub(r'<!--#include (\S+)-->', lambda m: open(os.path.join(HERE, 'parts', m.group(1) + '.html')).read(), frame)
    head = ('<!doctype html><html><head><meta charset="utf-8"><title>%s</title>'
            '<style>html,body{margin:0;padding:0;background:#000;overflow:hidden}</style></head><body>') % name
    page = head + icons + '<style>' + kit + '</style>' + frame + CHECK + '</body></html>'
    out = os.path.join(OUT, name + '.html')
    open(out, 'w').write(inline(page))
    png = os.path.join(RENDERS, name + '.png')
    rec = render(out, png)
    status = 'NO CHECK LOGGED' if rec is None else ('checks ok' if rec['ok'] else 'CHECKS FAILED\n    ' + '\n    '.join(rec['problems']))
    extra = '' if rec is None else ', footprint %.1f%%, %d words, sizes %s' % (rec['footprint'], rec['words'], rec['sizes'])
    print('%s: %s%s' % (name, status, extra))
    return name, rec


def sheet(names):
    """renders/all.jpg: every frame at a third of its size, three across, labelled."""
    cells = ''.join('<figure><img src="%s"><figcaption>%s</figcaption></figure>' % ('file://' + os.path.join(RENDERS, n + '.png'), n) for n in names)
    rows = (len(names) + 2) // 3
    h = rows * (360 + 44) + 16
    html = ('<!doctype html><html><head><meta charset="utf-8"><style>@font-face{font-family:B;font-weight:600;src:url(file://%s)}'
            'body{margin:0;background:#101317;width:1952px;display:flex;flex-wrap:wrap;gap:16px;padding:16px 0 0 16px}'
            'figure{margin:0;width:624px}img{width:624px;height:351px;display:block}'
            'figcaption{font:600 19px/1 B;color:#cfd6dd;padding:10px 0 12px}</style></head><body>%s</body></html>') % (
        os.path.join(HERE, 'fonts', 'barlow-latin-600-normal.woff2'), cells)
    with tempfile.NamedTemporaryFile('w', suffix='.html', delete=False, dir=OUT) as f:
        f.write(html)
    png = os.path.join(OUT, 'all.png')
    render(f.name, png, (1952, h))
    from PIL import Image
    Image.open(png).convert('RGB').save(os.path.join(RENDERS, 'all.jpg'), quality=88)
    os.remove(f.name)
    print('sheet: renders/all.jpg')


if __name__ == '__main__':
    icons = open(os.path.join(HUD, 'icons.svg')).read() + open(os.path.join(HERE, 'icons.svg')).read()
    kit = open(os.path.join(HERE, 'kit.css')).read()
    wanted = sys.argv[1:]
    frames = sorted(glob.glob(os.path.join(HERE, 'frames', '*.html')))
    results = [build(p, icons, kit) for p in frames if not wanted or any(w in os.path.basename(p) for w in wanted)]
    if not wanted:
        sheet([n for n, _ in results])
    sizes = sorted({x for _, r in results if r for x in r['sizes']})
    fams = sorted({x for _, r in results if r for x in r['families']})
    print('sizes in use: %s; families: %s' % (sizes, fams))
    if any(r is None or not r['ok'] for _, r in results):
        sys.exit(1)
