#!/usr/bin/env python3
"""Remove dead layered code from the minified legacy files.

  python3 tools/deadcode.py assignments FILE NAME [NAME ...]
      Delete every statement in FILE that assigns to one of NAME (e.g. `takeOffer=function(u){...};`
      or `eligibleUpgrades=ringEligible;`), plus a preceding `const x=NAME;` capture whose
      variable is no longer used. Only use for names that a later install overwrites.

  python3 tools/deadcode.py unreferenced FILE [FILE ...]
      Repeatedly delete top-level `function name(){...}` declarations in FILEs whose name
      is not referenced anywhere in the game's JS (all files), until nothing changes.

Both print what they removed. Always run tools/smoke.py afterwards.
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OPEN, CLOSE = '([{', ')]}'


def skip_string(t, k):
    q = t[k]
    k += 1
    while k < len(t):
        c = t[k]
        if c == '\\':
            k += 2
            continue
        if q == '`' and c == '$' and t[k + 1:k + 2] == '{':
            k = match(t, k + 1) + 1
            continue
        if c == q:
            return k + 1
        k += 1
    raise ValueError('unterminated string')


def match(t, j):
    """Index of the bracket closing the one at t[j]."""
    depth, k = 0, j
    while k < len(t):
        c = t[k]
        if c in '\'"`':
            k = skip_string(t, k)
            continue
        if c in OPEN:
            depth += 1
        elif c in CLOSE:
            depth -= 1
            if depth == 0:
                return k
        k += 1
    raise ValueError('unbalanced')


def statement_end(t, i):
    """End index (exclusive, including ';') of the statement starting at i."""
    k = i
    while k < len(t):
        c = t[k]
        if c in '\'"`':
            k = skip_string(t, k)
            continue
        if c in OPEN:
            k = match(t, k) + 1
            continue
        if c in ';\n' or c in CLOSE:
            return k + 1 if c == ';' else k
        k += 1
    return k


def js_files():
    files = [p for p in ROOT.glob('*.js')] + list(ROOT.glob('*.mjs'))
    return files  # Include benchmark/art consumers so their callbacks are not false positives.


def all_source(exclude=None):
    parts = [p.read_text() for p in js_files()]
    html = (ROOT / 'index.html').read_text()
    m = re.search(r'<script>(.*?)</script>', html, re.S)
    if m:
        parts.append(m.group(1))
    return '\n'.join(parts)


def remove_assignments(path, names):
    t = path.read_text()
    pat = re.compile(r'(?<![\w.$])(' + '|'.join(map(re.escape, names)) + r')\s*=(?![=>])')
    removed = []
    while True:
        m = pat.search(t)
        if not m:
            break
        start = m.start()
        # Chained assignments like a=b=c=fn; start at the first name of the chain.
        while True:
            pm = re.search(r'([A-Za-z_$][\w$]*)\s*=\s*$', t[max(0, start - 60):start])
            if not pm:
                break
            start = max(0, start - 60) + pm.start()
        end = statement_end(t, m.end())
        removed.append(t[start:end])
        t = t[:start] + t[end:]
    # Drop `const x=NAME;` captures that are now unused.
    for name in names:
        for cm in list(re.finditer(r'const\s+([A-Za-z_$][\w$]*)\s*=\s*' + re.escape(name) + r'\s*;', t)):
            var = cm.group(1)
            if len(re.findall(r'(?<![\w.$])' + re.escape(var) + r'(?![\w$])', t)) == 1:
                removed.append(cm.group(0))
                t = t.replace(cm.group(0), '', 1)
    path.write_text(t)
    return removed


def remove_unreferenced(paths):
    removed = []
    changed = True
    while changed:
        changed = False
        source = all_source()
        for path in paths:
            t = path.read_text()
            for m in list(re.finditer(r'(?:^|(?<=[;}\n]))\s*function\s+([A-Za-z_$][\w$]*)\s*\(', t)):
                name = m.group(1)
                refs = sum(1 for r in re.finditer(r'(?<![\w$])' + re.escape(name) + r'(?![\w$])', source)
                           if source[r.start() - 1:r.start()] != '.' or source[r.start() - 3:r.start()] == '...')
                if refs > 1:
                    continue
                i = t.find('function ' + name + '(')
                if i < 0:
                    continue
                j = match(t, t.index('{', t.index(')', i))) + 1
                removed.append(f'{path.name}: {name} ({j - i} chars)')
                t = t[:i] + t[j:]
                path.write_text(t)
                source = all_source()
                changed = True
    return removed


def main():
    cmd, args = sys.argv[1], sys.argv[2:]
    if cmd == 'assignments':
        for r in remove_assignments(ROOT / args[0], args[1:]):
            print('removed:', r[:140].replace('\n', ' '))
    elif cmd == 'unreferenced':
        for r in remove_unreferenced([ROOT / a for a in args]):
            print('removed function', r)


if __name__ == '__main__':
    main()
