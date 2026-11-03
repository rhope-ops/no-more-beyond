#!/usr/bin/env python3
"""Find (and optionally delete) layers that a later install overwrites without keeping.

  python3 tools/layers.py report            # list dead layers and live wrap chains
  python3 tools/layers.py apply NAME [...]  # delete the dead layers of these globals

How it works: the core script calls install*() functions in a fixed order, and each
installer may call sub-installers. Walking that order, every top-level statement of the
form `NAME=...` is an install-time assignment. It *captures* the previous value when its
right-hand side reads NAME or a `const x=NAME` taken earlier in the same installer;
otherwise it *replaces* it. Everything assigned before the last replacement (and the
load-time `function NAME` declaration, if any) can never run, so it is dead.

Names that are also assigned outside installers (UI init, start, per-frame code) are
reported as "unsafe" and never touched.
"""
import re
import sys
from pathlib import Path
from htmlscripts import game_core_match

sys.path.insert(0, str(Path(__file__).resolve().parent))
from deadcode import match, statement_end, skip_string  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
ASSIGN = re.compile(r'(?<![\w.$])([A-Za-z_$][\w$]*)\s*=(?![=>])')


def load():
    html = (ROOT / 'index.html').read_text()
    order = re.findall(r'<script[^>]*src="([^"?]+)', html)
    core = game_core_match(html).group(1)
    src = {f: (ROOT / f).read_text() for f in order if f.endswith('.js') and f != 'bench.js'}
    return order, core, src


def function_body(t, name):
    m = re.search(r'(?<![\w$.])function\s+' + re.escape(name) + r'\s*\(', t)
    if not m:
        return None
    o = t.index('{', match(t, t.index('(', m.start())))
    return m.start(), o + 1, match(t, o)


def top_statements(t, a, b):
    """Yield (start, end) of depth-0 statements in t[a:b]."""
    k = a
    while k < b:
        while k < b and t[k] in ' \t\n;':
            k += 1
        if k >= b:
            break
        e = statement_end(t, k)
        if e <= k:
            e = k + 1
        yield k, min(e, b)
        k = e


def installers(src):
    owner = {}
    for f, t in src.items():
        for m in re.finditer(r'function\s+(install\w*)\s*\(', t):
            owner.setdefault(m.group(1), f)
    return owner


def walk(core, src):
    """Events in execution order: (file, name, start, end, kind, statement)."""
    owner = installers(src)
    events = []

    def visit(name, depth=0):
        f = owner.get(name)
        if not f or depth > 6:
            return
        t = src[f]
        _, a, b = function_body(t, name)
        captures = {}
        for s, e in top_statements(t, a, b):
            stmt = t[s:e]
            walk.stmts.append((f, s, e, stmt))
            cm = re.match(r'const\s+([A-Za-z_$][\w$]*)\s*=\s*([A-Za-z_$][\w$]*)\s*;?$', stmt.strip())
            if cm:
                captures[cm.group(1)] = cm.group(2)
            # sub-installers, in place
            for sub in re.findall(r'(?<![\w.$])(install\w+)\s*\(\s*\)', stmt):
                if sub != name and not stmt.lstrip().startswith('function'):
                    visit(sub, depth + 1)
            # assignment chain at the start of the statement: a=b=rhs
            names, k = [], 0
            body = stmt
            while True:
                m = re.match(r'\s*([A-Za-z_$][\w$]*)\s*=(?![=>])', body[k:])
                if not m:
                    break
                names.append(m.group(1))
                k += m.end()
            if not names:
                continue
            rhs = body[k:]
            for n in names:
                reads = re.search(r'(?<![\w.$])' + re.escape(n) + r'(?![\w$])', rhs)
                via = any(v == n and re.search(r'(?<![\w.$])' + re.escape(c) + r'(?![\w$])', rhs) for c, v in captures.items())
                via = via or any(re.search(r'(?<![\w.$])' + re.escape(c) + r'(?![\w$])', rhs) for c in getattr(walk, 'global_caps', {}).get(n, ()))
                events.append((f, n, s, e, 'capture' if reads or via else 'replace', stmt))

    # Load-time captures anywhere (`const oldX=NAME`) also keep earlier values alive.
    global_caps = {}
    for f, t in list(src.items()) + [('core', core)]:
        for m in re.finditer(r'(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*([A-Za-z_$][\w$]*)\s*[;,]', t):
            global_caps.setdefault(m.group(2), set()).add(m.group(1))
    walk.global_caps = global_caps
    walk.stmts = []
    for call in re.findall(r'(?<![\w.$])(install\w+)\s*\(\s*\)', core):
        visit(call)
    return events


def analyse():
    order, core, src = load()
    events = walk(core, src)
    install_spans = set((e[0], e[2], e[3]) for e in events)
    # names assigned anywhere else are unsafe
    other = {}
    for f, t in list(src.items()) + [('core', core)]:
        for m in ASSIGN.finditer(t):
            n = m.group(1)
            if (f, m.start()) not in {(e[0], e[2]) for e in events}:
                if not re.search(r'(?:let|const|var)\s*$', t[max(0, m.start() - 6):m.start()]) and not re.search(r'[,{(]\s*$', t[max(0, m.start() - 2):m.start()]):
                    other.setdefault(n, set()).add(f)
    declared = {}
    for f, t in src.items():
        for m in re.finditer(r'(?:^|(?<=[;}\n]))\s*function\s+([A-Za-z_$][\w$]*)\s*\(', t):
            declared.setdefault(m.group(1), []).append(f)
    by_name = {}
    for ev in events:
        by_name.setdefault(ev[1], []).append(ev)
    order_ix = {(f, s): i for i, (f, s, e, stmt) in enumerate(walk.stmts)}
    result = {}
    for n, evs in by_name.items():
        last = max((i for i, e in enumerate(evs) if e[4] == 'replace'), default=None)
        if last is None:
            continue
        cut = order_ix[(evs[last][0], evs[last][2])]
        own = {(e[0], e[2]) for e in evs}
        word = re.compile(r'(?<![\w.$])' + re.escape(n) + r'(?![\w$])')
        early_reads = []
        for f, s, e, stmt in walk.stmts[:cut]:
            if (f, s) in own or re.fullmatch(r'\s*const\s+[A-Za-z_$][\w$]*\s*=\s*' + re.escape(n) + r'\s*;?\s*', stmt):
                continue
            if word.search(stmt):
                early_reads.append(f)
        if early_reads:
            other.setdefault(n, set()).update('read@' + f for f in early_reads)
        dead = evs[:last]
        result[n] = dict(dead=dead, live=evs[last:], decls=declared.get(n, []), unsafe=sorted(other.get(n, [])))
    return result, src


def report():
    result, _ = analyse()
    safe = {n: r for n, r in result.items() if not r['unsafe'] and (r['dead'] or r['decls'])}
    unsafe = {n: r for n, r in result.items() if r['unsafe'] and (r['dead'] or r['decls'])}
    print(f'{len(safe)} globals with removable dead layers:')
    for n, r in sorted(safe.items()):
        print(f"  {n:28} dead install layers {len(r['dead'])}, dead declarations {len(r['decls'])} ({', '.join(r['decls'])}); live chain {len(r['live'])}")
    print(f'\n{len(unsafe)} skipped (also assigned outside installers):', ', '.join(sorted(unsafe)))


def enclosing_function(t, i):
    """Span of the innermost function body containing index i (whole text if none)."""
    best = (0, len(t))
    for m in re.finditer(r'function\s*[A-Za-z_$]*\s*\(', t[:i]):
        try:
            o = t.index('{', match(t, t.index('(', m.start())))
            e = match(t, o)
        except ValueError:
            continue
        if o < i < e and e - o < best[1] - best[0]:
            best = (o, e)
    return best


def apply(names):
    result, src = analyse()
    chosen = {n for n in names if n in result and not result[n]['unsafe']}
    for n in set(names) - chosen:
        print('skip', n, '(unsafe or unknown)')
    dead_at = {}  # (file, start, end) -> set of dead names in that statement
    for n in chosen:
        for f, _, s, e, _, stmt in result[n]['dead']:
            dead_at.setdefault((f, s, e), set()).add(n)
    edits = {}
    for (f, s, e), dead in dead_at.items():
        t = src[f]
        stmt = t[s:e]
        chain, k = [], 0
        while True:
            m = re.match(r'\s*([A-Za-z_$][\w$]*)\s*=(?![=>])', stmt[k:])
            if not m:
                break
            chain.append((m.group(1), s + k + m.start(1), s + k + m.end()))
            k += m.end()
        if all(c[0] in dead for c in chain):
            edits.setdefault(f, []).append((s, e, 'statement ' + stmt[:90]))
        else:
            for name, a, b in chain:
                if name in dead:
                    edits.setdefault(f, []).append((a, b, 'prefix ' + name + '='))
    for n in chosen:
        for f in result[n]['decls']:
            t = src[f]
            m = re.search(r'(?:^|(?<=[;}\n]))\s*function\s+' + re.escape(n) + r'\s*\(', t)
            if not m:
                continue
            s = t.index('function', m.start())
            e = match(t, t.index('{', match(t, t.index('(', s)))) + 1
            edits.setdefault(f, []).append((s, e, f'declaration {n}'))
    for f, spans in edits.items():
        t = src[f]
        for s, e, label in sorted(set(spans), reverse=True):
            t = t[:s] + t[e:]
            print(f'{f}: removed', label.replace('\n', ' '))
        (ROOT / f).write_text(t)
    # Captures of removed globals (`const old=NAME;`) still read NAME at install time; drop unused ones.
    for path in [ROOT / f for f in src]:
        t = path.read_text()
        changed = True
        while changed:
            changed = False
            for n in chosen:
                for m in re.finditer(r'const\s+([A-Za-z_$][\w$]*)\s*=\s*' + re.escape(n) + r'\s*;', t):
                    var = m.group(1)
                    lo, hi = enclosing_function(t, m.start())
                    if len(re.findall(r'(?<![\w.$])' + re.escape(var) + r'(?![\w$])', t[lo:hi])) == 1:
                        t = t[:m.start()] + t[m.end():]
                        print(f'{path.name}: removed capture', m.group(0))
                        changed = True
                        break
        path.write_text(t)


if __name__ == '__main__':
    if sys.argv[1] == 'report':
        report()
    elif sys.argv[1] == 'apply':
        apply(sys.argv[2:])
