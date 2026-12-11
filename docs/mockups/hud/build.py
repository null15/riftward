#!/usr/bin/env python3
"""
Assembles the HUD mockups into standalone pages in out/: one file each, with
the kit, the icons, the fonts and every image inlined, so a page can be opened
or rendered anywhere. Sources are the *.part.html files beside this script.

Run: python3 docs/mockups/hud/build.py
"""
import base64, glob, mimetypes, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.path.normpath(os.path.join(HERE, '..', '..', '..', 'node_modules', '@fontsource'))
OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True)


def data_uri(path):
    kind = mimetypes.guess_type(path)[0] or ('font/woff2' if path.endswith('.woff2') else 'image/webp')
    with open(path, 'rb') as f:
        return 'data:%s;base64,%s' % (kind, base64.b64encode(f.read()).decode())


def inline(text):
    text = re.sub(r'url\(FONT:([^)]+)\)', lambda m: 'url(%s)' % data_uri(os.path.join(FONTS, m.group(1))), text)
    # Each texture is inlined once, as a custom property, however many rules use it.
    used = sorted(set(re.findall(r'url\(tex/([^).]+)\.webp\)', text)))
    text = re.sub(r'url\(tex/([^).]+)\.webp\)', lambda m: 'var(--tex-%s)' % m.group(1), text)
    props = ''.join('--tex-%s:url(%s);' % (n, data_uri(os.path.join(HERE, 'tex', n + '.webp'))) for n in used)
    text = text.replace('<style>', '<style>:root{%s}' % props, 1)
    return re.sub(r'src="([^":]+\.(?:jpg|png|webp))"', lambda m: 'src="%s"' % data_uri(os.path.join(HERE, m.group(1))), text)


kit = open(os.path.join(HERE, 'kit.css')).read()
icons = open(os.path.join(HERE, 'icons.svg')).read()
for part in sorted(glob.glob(os.path.join(HERE, '*.part.html'))):
    name = os.path.basename(part).replace('.part.html', '')
    body = open(part).read()
    page = '<!doctype html><html><head><meta charset="utf-8"><title>%s</title><style>html,body{margin:0;padding:0!important}%s</style></head><body>%s%s</body></html>' % (name, kit, icons, body)
    out = os.path.join(OUT, name + '.html')
    open(out, 'w').write(inline(page))
    print(name, os.path.getsize(out))
