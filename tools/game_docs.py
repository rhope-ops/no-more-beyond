#!/usr/bin/env python3
"""Map every GAME leaf to the source comment that explains it (catalog.js), for the Omniversal Tuner.

  python3 tools/game_docs.py                 # coverage summary
  python3 tools/game_docs.py --json OUT      # {path: {"line": n, "note": comment}} for every leaf
  python3 tools/game_docs.py --missing       # leaves with no comment and no entry in previews/tuner/game-docs/*.json

A leaf's note is the trailing // comment on its line, else the // or /* */ comment block right above the line.
Notes describe the line, so one note can cover several values on that line. Hand-written descriptions live in
previews/tuner/game-docs/*.json ({path or path prefix: text}) and win over source notes.
"""
import argparse, json, re, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from sync_tuner import Lit, roots

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / 'previews/tuner/game-docs'  # *.json files, merged


def leaf_spans(src):
    """{path: start offset} for literal leaves of GAME, later assignments win."""
    out = {}
    def walk(node, path):
        for k, (a, b, n) in (node.items() if isinstance(node, dict) else enumerate(node)):
            p = path + (str(k),)
            if n is None:
                out['.'.join(p)] = a
            else:
                walk(n, p)
    for r, at in sorted(roots(src, 'GAME'), key=lambda x: x[1]):
        a, b, node = Lit(src).value(at)
        if node is None:
            out['.'.join(['GAME'] + r)] = a
        else:
            walk(node, tuple(['GAME'] + r))
    return out


def line_notes(src):
    lines = src.split('\n')
    def trailing(l):
        m = re.search(r"//(.*)$", re.sub(r"'(?:[^'\\]|\\.)*'|\"(?:[^\"\\]|\\.)*\"", lambda m: ' ' * len(m.group(0)), l))
        return l[m.start(1):].strip() if m else ''
    notes = []
    for i, l in enumerate(lines):
        t = trailing(l)
        if not t:  # comment block above
            j, block = i - 1, []
            while j >= 0 and re.match(r'\s*(//|/\*|\*)', lines[j]):
                block.insert(0, re.sub(r'^\s*(//|/\*+|\*+/?)\s?', '', lines[j]).replace('*/', '').strip())
                j -= 1
            t = ' '.join(x for x in block if x)
        notes.append(t)
    return notes


def hand_docs():
    out = {}
    for f in sorted(DOCS.glob('*.json')):
        out.update(json.loads(f.read_text(encoding='utf-8')))
    return out


def describe():
    """{path: text} for every leaf: hand-written (own path, else nearest prefix), else the source note."""
    notes, docs = build(), hand_docs()
    out = {}
    for p, v in notes.items():
        q = p
        while q and q not in docs:
            q = q.rpartition('.')[0]
        out[p] = docs.get(q) or v['note']
    return out


def build():
    src = (ROOT / 'catalog.js').read_text(encoding='utf-8')
    spans, notes = leaf_spans(src), line_notes(src)
    starts = [0] + [m.end() for m in re.finditer('\n', src)]
    import bisect
    out = {}
    for p, a in spans.items():
        ln = bisect.bisect_right(starts, a) - 1
        out[p] = {'line': ln + 1, 'note': notes[ln]}
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--json', help='write the note map here')
    ap.add_argument('--missing', action='store_true')
    o = ap.parse_args()
    m = build()
    docs = hand_docs()
    has_doc = lambda p: any(p == k or p.startswith(k + '.') for k in docs)
    if o.json:
        Path(o.json).write_text(json.dumps(m, indent=0))
    miss = [p for p, v in m.items() if not v['note'] and not has_doc(p)]
    if o.missing:
        print('\n'.join(miss))
    print(f'{len(m)} leaves; {sum(1 for v in m.values() if v["note"])} with a source note; {sum(1 for p in m if has_doc(p))} with a hand-written description; {len(miss)} with neither', file=sys.stderr)


if __name__ == '__main__':
    main()
