#!/usr/bin/env python3
"""Move the live definition of global functions into one owning file.

  python3 tools/extract.py report NAME [...]        # where each live definition is, and whether it can move
  python3 tools/extract.py move TARGET.js NAME [...] # move the movable ones into TARGET.js

A function can move when its live definition is either
  - a top-level `function NAME(){...}` declaration with no install-time reassignment, or
  - the last install-time `NAME=function(){...}` / `NAME=(..)=>..` assignment, with no later
    wrapper, no earlier install-time reads of NAME, no chained `a=b=` assignment, and no
    references to variables local to its installer.
Moved code becomes a top-level `function NAME(...)` declaration in TARGET.js, in the order given.
TARGET.js must already be in index.html. Run smoke.py and equiv.py afterwards.
"""
import re
import sys
from pathlib import Path
from htmlscripts import game_core_match

sys.path.insert(0, str(Path(__file__).resolve().parent))
import layers  # noqa: E402
from deadcode import match  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent


def decl_span(t, name):
    m = re.search(r'(?:^|(?<=[;}\n]))[ \t]*function\s+' + re.escape(name) + r'\s*\(', t)
    if not m:
        return None
    s = t.index('function', m.start())
    o = t.index('{', match(t, t.index('(', s)))
    return s, match(t, o) + 1


def installer_locals(src, f, pos):
    t = src[f]
    for name, ff in layers.installers(src).items():
        if ff != f:
            continue
        r = layers.function_body(t, name)
        if r and r[1] <= pos <= r[2]:
            seg = t[r[1]:r[2]]
            loc = set(re.findall(r'(?:const|let|var)\s+([A-Za-z_$][\w$]*)', seg))
            for m in re.finditer(r'(?:const|let|var)\s*\{([^}]*)\}', seg):
                loc |= set(re.findall(r'[A-Za-z_$][\w$]*', m.group(1)))
            loc |= set(re.findall(r'(?<![\w$.])function\s+([A-Za-z_$][\w$]*)', seg))
            params = re.match(r'[^(]*\(([^)]*)\)', t[layers.function_body(t, name)[0]:])
            return name, loc
    return None, set()


def to_declaration(name, stmt):
    """Turn `NAME=function(..){..}` or an arrow into `function NAME(..){..}`; None if unsupported."""
    s = stmt.strip().rstrip(';').strip()
    m = re.match(re.escape(name) + r'\s*=\s*function\s*[\w$]*\s*\(', s)
    if m:
        p0 = m.end() - 1
        p1 = match(s, p0)
        o = s.index('{', p1)
        e = match(s, o)
        if s[e + 1:].strip():
            return None
        return f'function {name}{s[p0:p1 + 1]}{s[o:e + 1]}'
    m = re.match(re.escape(name) + r'\s*=\s*(\([^()]*\)|[A-Za-z_$][\w$]*)\s*=>\s*', s)
    if m:
        params = m.group(1) if m.group(1).startswith('(') else '(' + m.group(1) + ')'
        body = s[m.end():]
        if re.search(r'(?<![\w$])(this|arguments)(?![\w$])', body):
            return None
        if body.startswith('{'):
            if match(body, 0) != len(body) - 1:
                return None
            return f'function {name}{params}{body}'
        return f'function {name}{params}{{return {body};}}'
    return None


def plan(names):
    order, core, src = layers.load()
    events = layers.walk(core, src)
    result, _ = layers.analyse()
    out = []
    for n in names:
        evs = [e for e in events if e[1] == n]
        if not evs:
            span = None
            for f, t in src.items():
                span = decl_span(t, n)
                if span:
                    alls = '\n'.join(src.values()) + core
                    other = re.search(r'(?<![\w.$])' + re.escape(n) + r'\s*=(?![=>])', alls)
                    out.append((n, 'decl', f, span, t[span[0]:span[1]], 'reassigned somewhere' if other else None, None))
                    break
            if not span:
                out.append((n, 'missing', None, None, None, 'no top-level declaration in a module (core or not found)', None))
            continue
        last = evs[-1]
        f, _, s, e, kind, stmt = last
        why = None
        if kind != 'replace':
            why = 'live wrapper chain (flatten or consolidate by hand first)'
        elif re.match(r'\s*[A-Za-z_$][\w$]*\s*=\s*[A-Za-z_$][\w$]*\s*=', stmt):
            why = 'chained assignment'
        elif n in result and result[n]['unsafe']:
            why = 'also assigned or read elsewhere: ' + ', '.join(result[n]['unsafe'])
        elif len(evs) > 1:
            why = 'earlier install layers still present (run layers.py first)'
        decl = to_declaration(n, stmt)
        alias = re.fullmatch(r'\s*' + re.escape(n) + r'\s*=\s*([A-Za-z_$][\w$]*)\s*;?\s*', stmt)
        alias_src = None
        if alias and not why:
            other = alias.group(1)
            alls = '\n'.join(src.values()) + core
            refs = len(re.findall(r'(?<![\w.$])' + re.escape(other) + r'(?![\w$])', alls))
            for g, tt in src.items():
                sp = decl_span(tt, other)
                if sp:
                    alias_src = (g, sp)
                    break
            if alias_src and refs == 2:
                tt = src[alias_src[0]]
                decl = re.sub(r'function\s+' + re.escape(other), 'function ' + n, tt[alias_src[1][0]:alias_src[1][1]], count=1)
            else:
                why = f'alias of {other} (referenced {refs}x)'
        if not why and decl is None:
            why = 'unsupported shape'
        if not why:
            for g, tt in list(src.items()) + [('core', core)]:
                lm = re.search(r'(?:^|(?<=[;}\n]))\s*(?:let|var|const)\s+([^;]*)', tt)
                for lm in re.finditer(r'(?:^|(?<=[;}\n]))[ \t]*(?:let|var|const)\s+[^;]*?(?<![\w$.])' + re.escape(n) + r'(?![\w$])\s*(?:=|,|;)', tt):
                    why = f'top-level let/var/const {n} in {g} (remove it first)'
        if not why:
            inst, loc = installer_locals(src, f, s)
            inner = set(re.findall(r'(?:const|let|var)\s+([A-Za-z_$][\w$]*)', stmt)) | set(re.findall(r'(?:(?:const|let|var)\s+|,)\s*([A-Za-z_$][\w$]*)\s*=(?![=>])', stmt))
            params = set(re.findall(r'[A-Za-z_$][\w$]*', re.match(r'[^(]*\(([^)]*)\)', decl).group(1)))
            refs = sorted(v for v in loc - inner - params - {n}
                          if re.search(r'(?<![\w$.\'"])' + re.escape(v) + r'(?![\w$\'"])', stmt))
            if refs:
                why = 'uses installer locals: ' + ', '.join(refs)
        out.append((n, 'install', f, (s, e), decl, why, alias_src))
    return out, src


def main():
    cmd = sys.argv[1]
    if cmd == 'report':
        for n, kind, f, span, text, why, _ in plan(sys.argv[2:])[0]:
            print(f"{'MOVE' if not why else 'KEEP'} {n:28} {kind:8} {f or '-':22} {why or ''}")
        return
    target = sys.argv[2]
    rows, src = plan(sys.argv[3:])
    edits, moved = {}, []
    alias_targets = {r[6][0] + str(r[6][1]) for r in rows if r[6] and not r[5]}
    rows = [r for r in rows if not (r[1] == 'decl' and (r[2] + str(r[3])) in alias_targets)]  # moved via its alias
    for n, kind, f, span, text, why, alias_src in rows:
        if why:
            print('skip', n, '-', why)
            continue
        edits.setdefault(f, []).append(span)
        if alias_src:
            edits.setdefault(alias_src[0], []).append(alias_src[1])
        moved.append(text)
        print('move', n, 'from', f)
    # A dead core declaration of a moved install-time function would override it (core runs last).
    html = (ROOT / 'index.html').read_text()
    core = game_core_match(html).group(1)
    new_core = core
    for n, kind, f, span, text, why, alias_src in rows:
        if not why and kind == 'install':
            sp = decl_span(new_core, n)
            if sp:
                new_core = new_core[:sp[0]] + new_core[sp[1]:]
                print('  removed dead core declaration of', n)
    if new_core != core:
        (ROOT / 'index.html').write_text(html.replace(core, new_core, 1))
    for f, spans in edits.items():
        t = (ROOT / f).read_text()
        for s, e in sorted(spans, reverse=True):
            if t[e:e + 1] == ';':
                e += 1
            t = t[:s] + t[e:]
        (ROOT / f).write_text(t)
    if moved:
        tp = ROOT / target
        tp.write_text(tp.read_text().rstrip('\n') + '\n' + '\n'.join(moved) + '\n')


if __name__ == '__main__':
    main()
