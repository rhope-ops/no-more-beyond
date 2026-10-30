#!/usr/bin/env python3
"""Inspect live wrapper chains (layers that call the previous version).

  python3 tools/chains.py NAME [NAME ...]

For each live wrapper of NAME, in install order, prints the file and its shape:
  POST     calls the previous version first with the same arguments, then adds code
  PRE      adds code, then ends by calling (or returning) the previous version
  COMPLEX  anything else (conditional call, argument changes, return value used)
POST and PRE layers can be flattened mechanically; COMPLEX ones need reading.
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import layers  # noqa: E402
from deadcode import match  # noqa: E402


def captured_var(f, src, stmt_start, name):
    """The const that holds the previous value for the wrapper starting at stmt_start."""
    t = src[f]
    best = None
    for m in re.finditer(r'const\s+([A-Za-z_$][\w$]*)\s*=\s*' + re.escape(name) + r'\s*;', t[:stmt_start]):
        best = m.group(1)
    return best


def shape(stmt, name, var):
    m = re.match(r'\s*(?:[A-Za-z_$][\w$]*\s*=\s*)*' + re.escape(name) + r'\s*=\s*function\s*\(([^)]*)\)\s*\{', stmt)
    if not m:
        m = re.match(r'\s*(?:[A-Za-z_$][\w$]*\s*=\s*)*' + re.escape(name) + r'\s*=\s*\(([^)]*)\)\s*=>\s*\{', stmt)
    if not m:
        return 'COMPLEX', None, None
    params = m.group(1).strip()
    o = stmt.index('{', m.end() - 1)
    body = stmt[o + 1:match(stmt, o)].strip()
    if not var:
        return 'COMPLEX', params, body
    uses = len(re.findall(r'(?<![\w.$])' + re.escape(var) + r'(?![\w$])', body))
    call = re.escape(var) + r'\s*(?:\.(?:call|apply)\s*\(\s*this\s*,\s*)?\(([^()]*)\)'
    if uses == 1:
        pm = re.match(r'(?:return\s+)?' + call + r'\s*;?', body)
        if pm and pm.group(1).replace('...', '').replace('args', params).strip() in (params, '', 'arguments'):
            if not re.search(r'(?<![\w$])return(?![\w$])', body[pm.end():]):
                return 'POST', params, body[pm.end():].strip()
        em = re.search(r'(?:return\s+)?' + call + r'\s*;?\s*$', body)
        if em:
            pre = body[:em.start()]
            if not re.search(r'(?<![\w$])return(?![\w$])', pre):
                return 'PRE', params, pre.strip()
    return 'COMPLEX', params, body


def main():
    order, core, src = layers.load()
    events = layers.walk(core, src)
    for name in sys.argv[1:]:
        evs = [e for e in events if e[1] == name]
        last = max((i for i, e in enumerate(evs) if e[4] == 'replace'), default=-1)
        live = evs[last + 1:] if last >= 0 else evs
        print(f'== {name}: {len(live)} live wrapper(s)' + (f' on top of a replacement in {evs[last][0]}' if last >= 0 else ''))
        for f, n, s, e, kind, stmt in live:
            var = captured_var(f, src, s, name)
            k, params, rest = shape(stmt, name, var)
            print(f'  {k:8} {f:24} {len(stmt):6} chars  {(rest or "")[:110]!r}')


if __name__ == '__main__':
    main()
