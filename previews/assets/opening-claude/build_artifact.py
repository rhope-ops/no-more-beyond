#!/usr/bin/env python3
"""Builds the self-contained artifact copy of previews/opening-claude.html.

Usage (repo root):  python3 previews/assets/opening-claude/build_artifact.py OUT.html
Every image, font and sound is embedded as a data: URI (the published page cannot load repo files).
The ground texture is downsized to 1024 px and the probe sheet is cut to its first frame so a
phone holds 60 FPS; the page rescales both so on-screen size does not change.
The page wrappers (doctype, html, head, body) are removed because the artifact host adds them.
"""
import sys, re, os, io, base64
from PIL import Image
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
SRC = os.path.join(ROOT, 'previews', 'opening-claude.html')
out_path = sys.argv[1]

def uri(data, mime): return 'data:%s;base64,%s' % (mime, base64.b64encode(data).decode())
def raw(rel, mime): return uri(open(os.path.join(ROOT, rel), 'rb').read(), mime)
def webp(img, q=82):
    b = io.BytesIO(); img.save(b, 'WEBP', quality=q, method=6); return uri(b.getvalue(), 'image/webp')

ground = Image.open(os.path.join(ROOT, 'art', 'ground-v28.webp')).convert('RGB').resize((1024, 1024), Image.LANCZOS)
probes = Image.open(os.path.join(ROOT, 'art', 'probes-v29.webp')).convert('RGBA').crop((0, 0, 512, 512))
A = {
    'ground': webp(ground, 78), 'probes': webp(probes, 84),
    'pilot': raw('art/pilot.webp', 'image/webp'), 'spire': raw('art/spire.webp', 'image/webp'),
    'ship': raw('previews/assets/opening-claude/ship.webp', 'image/webp'),
    'capsule': raw('previews/assets/opening-claude/capsule.webp', 'image/webp'),
    'core': raw('previews/assets/opening-claude/core.webp', 'image/webp'),
    'crater': raw('previews/assets/opening-claude/crater.webp', 'image/webp'),
    'perimeter': raw('previews/assets/opening-claude/perimeter.webp', 'image/webp'),
    'fontMed': raw('fonts/BarlowSemiCondensed-Medium.ttf', 'font/ttf'),
    'fontSemi': raw('fonts/BarlowSemiCondensed-SemiBold.ttf', 'font/ttf'),
    'music': raw('audio/01_descent.ogg', 'audio/ogg'),
}
html = open(SRC).read()
block = 'const ASSET={\n' + ',\n'.join("  %s:'%s'" % (k, v) for k, v in A.items()) + '\n};'
html, n = re.subn(r'/\*ASSET-BEGIN\*/.*?/\*ASSET-END\*/', lambda m: '/*ASSET-BEGIN*/\n' + block + '\n/*ASSET-END*/', html, flags=re.S)
assert n == 1
for pat in [r'<!doctype html>\s*', r'<html[^>]*>\s*', r'<head>\s*', r'</head>\s*', r'<body>\s*', r'</body>\s*', r'</html>\s*',
            r'<meta charset="utf-8">\s*', r'<meta name="viewport"[^>]*>\s*']:
    html = re.sub(pat, '', html, count=1, flags=re.I)
open(out_path, 'w').write(html)
print('wrote', out_path, round(len(html) / 1e6, 2), 'MB')
