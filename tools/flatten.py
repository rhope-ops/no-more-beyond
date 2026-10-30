#!/usr/bin/env python3
"""Flatten a wrapper chain into one orchestrating function plus named per-module steps.

  python3 tools/flatten.py NAME [--sub file:var=expr ...]

For each live wrapper `NAME=function(args){PRE; prev(args); POST}` (install order):
  - PRE becomes `function <name>Before<Module>(args){...}` in the wrapper's file; any
    `return;` in it becomes `return false;` (it used to stop the inner call), else returns true
  - POST becomes `function <name>After<Module>(args){...}` in the wrapper's file
  - the wrapper statement and its `const prev=NAME;` capture are deleted
The base declaration is renamed `<name>Base` and a new `function NAME(args)` is written
next to it that runs the Before steps (outermost first, stopping on false), the base, then
the After steps (innermost first) - the exact order the chain ran in.

Only wrappers whose call to the previous version is a plain top-level statement are
handled; anything else aborts with a message. --sub replaces an installer-local variable
used inside a moved body (e.g. --sub moon.js:dock="$('ability-dock')").
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import layers  # noqa: E402
import chains  # noqa: E402
from deadcode import match  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent


def module_name(f):
    return ''.join(w.capitalize() for w in re.split(r'[-_.]', f.replace('.js', '').replace('.mjs', '')))


def depth_at(body, pos):
    """Bracket depth at pos (strings skipped)."""
    from deadcode import skip_string
    d, k = 0, 0
    while k < pos:
        c = body[k]
        if c in '\'"`':
            k = skip_string(body, k)
            continue
        if c in '([{':
            d += 1
        elif c in ')]}':
            d -= 1
        k += 1
    return d


def split_body(body, var):
    found = []
    for m in re.finditer(r'(?<![\w.$])(?:return\s+)?' + re.escape(var) + r'\s*(?:\.(?:call|apply)\s*\(\s*this\s*,\s*[\w$.]*\s*\)|\(\s*(?:\.\.\.\s*args|[\w$,\s]*)\s*\))\s*;?', body):
        prev = body[:m.start()].rstrip()
        if depth_at(body, m.start()) == 0 and (not prev or prev[-1] in ';}'):
            found.append(m)
    if len(found) != 1:
        return None
    m = found[0]
    pre, post = body[:m.start()].strip(), body[m.end():].strip()
    if re.search(r'(?<![\w$])return\s+[^;}\s]', pre):
        return None  # an early return with a value cannot become a separate step
    if re.search(r'(?<![\w$])return\s+[^;}\s]', post):
        return None  # the wrapper's result would be lost
    if m.group(0).lstrip().startswith('return') and post:
        return None
    for v in re.findall(r'(?:const|let|var)\s+([A-Za-z_$][\w$]*)', pre):
        if re.search(r'(?<![\w.$])' + re.escape(v) + r'(?![\w$])', post):
            return None  # the two halves share a local variable
    if re.search(r'(?<![\w.$])' + re.escape(var) + r'(?![\w$])', pre + post):
        return None
    return pre, post


def main():
    name = sys.argv[1]
    subs = {}
    for a in sys.argv[2:]:
        if a.startswith('--sub'):
            continue
        f, rest = a.split(':', 1)
        var, expr = rest.split('=', 1)
        subs.setdefault(f, {})[var] = expr
    order, core, src = layers.load()
    events = layers.walk(core, src)
    evs = [e for e in events if e[1] == name]
    if any(e[4] == 'replace' for e in evs):
        sys.exit(f'{name}: a later install replaces it; run tools/layers.py first')
    html = (ROOT / 'index.html').read_text()
    # Base declaration: core first, then files.
    base_file, base_text = None, None
    if re.search(r'(?<![\w.$])function\s+' + re.escape(name) + r'\s*\(', core):
        base_file, base_text = 'core', core
    else:
        for f, t in src.items():
            if re.search(r'(?:^|(?<=[;}\n]))\s*function\s+' + re.escape(name) + r'\s*\(', t):
                base_file, base_text = f, t
                break
    if not base_file:
        sys.exit(f'{name}: base declaration not found')
    steps = []  # (file, params, pre, post, wrapper span)
    returns_base = False
    for f, n, s, e, kind, stmt in evs:
        var = chains.captured_var(f, src, s, name)
        m = re.match(r'\s*' + re.escape(name) + r'\s*=\s*function\s*[\w$]*\s*\(([^)]*)\)\s*\{', stmt)
        if not var or not m:
            sys.exit(f'{name}: unsupported wrapper in {f}: {stmt[:120]}')
        o = stmt.index('{', m.end() - 1)
        body = stmt[o + 1:match(stmt, o)]
        parts = split_body(body, var)
        if parts is None:
            sys.exit(f'{name}: wrapper in {f} does not call {var} as a plain statement: {body[:160]}')
        params = m.group(1).replace('...args', 'args').strip()
        for pnm in [re.sub(r'=.*', '', x).replace('...', '').strip() for x in params.split(',') if x.strip()]:
            if re.search(r'(?<![\w.$])' + re.escape(pnm) + r'\s*(?:[-+*/&|^%]|&&|\|\||\?\?)?=(?!=)|(?<![\w.$])' + re.escape(pnm) + r'\s*(?:\+\+|--)', parts[0]):
                sys.exit(f'{name}: wrapper in {f} changes argument {pnm} before calling the previous version')
        inst_uses = len(re.findall(r'(?<![\w.$\'"-])' + re.escape(var) + r'(?![\w$\'"-])', src[f].replace(stmt, '')))
        if inst_uses > 1:
            sys.exit(f'{name}: {var} (the captured previous version) is also used outside the wrapper in {f}')
        if re.search(r'return\s+' + re.escape(var) + r'\s*\(', body):
            returns_base = True
        steps.append((f, params, parts[0], parts[1], s, e, var))
    base_m = re.search(r'(?<![\w.$])function\s+' + re.escape(name) + r'\s*\(([^)]*)\)', base_text)
    params = base_m.group(1).strip()
    call_args = ','.join(re.sub(r'=.*', '', a).strip() for a in params.split(',') if a.strip())
    # Write steps into each module and remove wrappers (process files back to front by offset).
    by_file = {}
    for st in steps:
        by_file.setdefault(st[0], []).append(st)
    before_calls, after_calls = [], []
    for f, params_w, pre, post, s, e, var in steps:
        mod = module_name(f)
        sub = subs.get(f, {})

        def fix(code):
            for k, v in sub.items():
                code = re.sub(r'(?<![\w.$\'"`-])' + re.escape(k) + r'(?![\w$\'"`-])', v, code)
            # wrapper param names may differ from the base's; alias them
            return code
        wp = [re.sub(r'=.*', '', a).strip() for a in params_w.split(',') if a.strip()]
        sig = ','.join(wp) if wp else ''
        if pre:
            gate = bool(re.search(r'(?<![\w$])return\s*;', pre))
            body = fix(re.sub(r'(?<![\w$])return\s*;', 'return false;', pre))
            fn = f'{name}Before{mod}'
            while any(fn == x[0] for x in before_calls):
                fn += 'Next'
            by_file[f].append(('def', f'function {fn}({sig}){{{body}{"return true;" if gate else ""}}}'))
            before_calls.append((fn, gate))
        if post:
            fn = f'{name}After{mod}'
            while fn in after_calls:
                fn += 'Next'
            by_file[f].append(('def', f'function {fn}({sig}){{{fix(post)}}}'))
            after_calls.append(fn)
    for f, items in by_file.items():
        t = src[f]
        spans = [(it[4], it[5], it[6]) for it in items if it[0] != 'def']
        for s, e, var in sorted(spans, reverse=True):
            t = t[:s] + t[e:]
            cap = re.search(r'const\s+' + re.escape(var) + r'\s*=\s*' + re.escape(name) + r'\s*;', t[:s])
            # remove the nearest preceding capture
            caps = list(re.finditer(r'const\s+' + re.escape(var) + r'\s*=\s*' + re.escape(name) + r'\s*;', t[:s]))
            if caps:
                c = caps[-1]
                t = t[:c.start()] + t[c.end():]
        defs = '\n'.join(it[1] for it in items if it[0] == 'def')
        t = t.rstrip('\n') + f'\n\n/* {name}() steps from this module (formerly a wrapper layer); called in order by {name}(). */\n' + defs + '\n'
        (ROOT / f).write_text(t)
    args = call_args
    lines = []
    for fn, gate in reversed(before_calls):
        lines.append(f'if({fn}({args})===false)return;' if gate else f'{fn}({args});')
    lines.append((f'return {name}Base({args});' if returns_base and not after_calls else f'{name}Base({args});'))
    for fn in after_calls:
        lines.append(f'{fn}({args});')
    orchestrator = f'function {name}({params}){{\n // Steps run in the order the former wrapper layers ran.\n ' + '\n '.join(lines) + '\n}\n'
    if base_file == 'core':
        new_core = re.sub(r'(?<![\w.$])function\s+' + re.escape(name) + r'\s*\(', f'function {name}Base(', core, count=1)
        directive = re.match(r"\s*'use strict';\s*", new_core)
        cut = directive.end() if directive else 0
        new_core = new_core[:cut] + orchestrator + new_core[cut:]
        html = html.replace(core, new_core, 1)
        (ROOT / 'index.html').write_text(html)
    else:
        t = (ROOT / base_file).read_text()
        t = re.sub(r'(?<![\w.$])function\s+' + re.escape(name) + r'\s*\(', f'function {name}Base(', t, count=1)
        t = orchestrator + t if not t.startswith('/*') else t.replace('*/', '*/\n' + orchestrator, 1)
        (ROOT / base_file).write_text(t)
    print(f'{name}: {len(before_calls)} before steps, {len(after_calls)} after steps; base in {base_file}')
    print(orchestrator)


if __name__ == '__main__':
    main()
