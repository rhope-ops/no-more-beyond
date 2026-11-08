#!/usr/bin/env python3
"""Build the in-game Node Field page (node-field.html) from the Node Previewer.

  python3 tools/node_field.py           # write node-field.html
  python3 tools/node_field.py --check   # exit 1 if node-field.html is stale

The previewer (previews/node-previewer.html) is the source; it is published on its own with the
game files under game/ and the SFX under sfx/. The game artifact serves the same page next to
index.html, so this rewrites game/ paths to the root, loads SFX through audio/sfx/samples.json,
and adds a back button to the game. It is a preview screen: purchases are not saved (T30 builds
the real Skills screen). Run it whenever the previewer changes, before deploying the game.
"""
import argparse
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / 'previews/node-previewer.html', ROOT / 'node-field.html'
EDITS = [
    ('<script src="game/', '<script src="', 2),
    ("fetch('game/hud-ring.js')", "fetch('hud-ring.js')", 1),
    ("fetch('sfx/'+f+'.opus')",
     "(window.__sfxm??=fetch('audio/sfx/samples.json').then(r=>r.json())).then(m=>fetch('audio/sfx/'+m[f].file))", 1),
    ('<title>NMB Node Previewer</title>', '<title>NMB Node Field</title>', 1),
    ('</style>', '#to-game{position:fixed;left:16px;bottom:16px;z-index:20;font:600 12px NMB,sans-serif;letter-spacing:.2em;'
     'color:#41e6ff;background:rgba(4,7,11,.86);border:1px solid rgba(65,230,255,.5);padding:8px 12px;text-decoration:none}\n.legend{bottom:64px}\n</style>', 1),
    ('<section class="screen" id="screen"', '<a id="to-game" href="index.html">← GAME</a>\n<section class="screen" id="screen"', 1),
]


def build():
    s = SRC.read_text()
    for a, b, n in EDITS:
        if s.count(a) != n:
            sys.exit(f'node_field: expected {n}x {a[:50]!r} in {SRC.name}; update EDITS')
        s = s.replace(a, b)
    if not s.lstrip().lower().startswith('<!doctype'):
        s = '<!doctype html>\n<meta name="viewport" content="width=device-width,initial-scale=1">\n' + s  # served as its own page: no publish skeleton, so no quirks mode
    return s


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument('--check', action='store_true', help='fail if node-field.html is out of date')
    a = ap.parse_args()
    s = build()
    if a.check:
        ok = OUT.exists() and OUT.read_text() == s
        print('node-field.html', 'up to date' if ok else 'STALE: run tools/node_field.py')
        sys.exit(0 if ok else 1)
    OUT.write_text(s)
    print('wrote', OUT.relative_to(ROOT))


if __name__ == '__main__':
    main()
