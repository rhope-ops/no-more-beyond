#!/usr/bin/env python3
"""Turn an install-time wrapper chain into plain named functions in one file.

  python3 tools/staticchain.py TARGET.js NAME [NAME ...]

For NAME with base B (a declaration, the last install-time replacement, or an alias NAME=OTHER)
and live wrappers W1..Wn (install order, each capturing the previous version as a local):
  - Wn becomes `function NAME(...)`, W(n-1) becomes `function NAME__<module>(...)`, and so on;
    inside each, the captured local is renamed to the next-inner function's name
  - a function-literal base becomes `function NAME__base(...)`; an alias base keeps OTHER's name
  - all layers, their captures, dead earlier replacements and dead declarations are deleted
Behavior is unchanged by construction: the same bodies run in the same nesting.
Refuses when a wrapper body uses installer locals other than its capture.
"""
import re
import sys
from pathlib import Path
from htmlscripts import game_core_match

sys.path.insert(0, str(Path(__file__).resolve().parent))
import layers  # noqa: E402
import chains  # noqa: E402
from extract import decl_span, to_declaration, installer_locals  # noqa: E402
from merge_helpers import take_decls  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent


def module_name(f):
    return ''.join(w.capitalize() for w in re.split(r'[-_.]', f.replace('.js', '')))


def wrapper_parts(stmt, name):
    s = stmt.strip().rstrip(';').strip()
    m = re.match(re.escape(name) + r'\s*=\s*function\s*[\w$]*\s*\(', s)
    from deadcode import match
    if m:
        p0 = m.end() - 1
        p1 = match(s, p0)
        o = s.index('{', p1)
        return s[p0 + 1:p1], s[o + 1:match(s, o)]
    m = re.match(re.escape(name) + r'\s*=\s*(\([^()]*\)|[A-Za-z_$][\w$]*)\s*=>\s*', s)
    if m:
        params = m.group(1).strip('()')
        body = s[m.end():]
        if body.startswith('{'):
            return params, body[1:match(body, 0)]
        return params, 'return ' + body + ';'
    return None


def convert(target, name):
    order, core, src = layers.load()
    evs = [x for x in layers.walk(core, src) if x[1] == name]
    if not evs:
        return f'{name}: no install-time layers'
    last_rep = max((i for i, e in enumerate(evs) if e[4] == 'replace'), default=None)
    wraps = evs[last_rep + 1:] if last_rep is not None else evs
    dead = evs[:last_rep] if last_rep is not None else []
    base_ev = evs[last_rep] if last_rep is not None else None
    # Base
    base_name, base_text, alias_of = None, None, None
    if base_ev:
        stmt = base_ev[5]
        am = re.fullmatch(r'\s*(?:[A-Za-z_$][\w$]*\s*=\s*)*' + re.escape(name) + r'\s*=\s*([A-Za-z_$][\w$]*)\s*;?\s*', stmt)
        if re.match(r'\s*[A-Za-z_$][\w$]*\s*=\s*[A-Za-z_$][\w$]*\s*=', stmt):
            return f'{name}: chained assignment in base ({base_ev[0]})'
        if am:
            alias_of = am.group(1)
            base_name = alias_of
        else:
            d = to_declaration(name, stmt)
            if not d:
                return f'{name}: unsupported base shape in {base_ev[0]}'
            base_name = name + '__base'
            base_text = re.sub(r'^function\s+' + re.escape(name), 'function ' + base_name, d)
            inst, loc = installer_locals(src, base_ev[0], base_ev[2])
            inner_b = set(re.findall(r'(?:(?:const|let|var)\s+|,)\s*([A-Za-z_$][\w$]*)\s*=(?![=>])', stmt))
            refs = [v for v in loc - inner_b if re.search(r'(?<![\w$.\'"])' + re.escape(v) + r'(?![\w$\'"])', stmt)]
            if refs:
                return f'{name}: base uses installer locals {refs}'
    else:
        decls = [(f, t) for f, t in src.items() if decl_span(t, name)]
        if not decls and decl_span(core, name):
            base_name = name + '__base'
            base_text = None  # core declaration renamed in place below
        elif len(decls) == 1:
            base_name = name + '__base'
            f, t = decls[0]
            sp = decl_span(t, name)
            base_text = re.sub(r'^function\s+' + re.escape(name), 'function ' + base_name, t[sp[0]:sp[1]])
        else:
            return f'{name}: cannot find a unique base declaration'
    if not wraps and base_text:  # a single live replacement: it simply becomes NAME
        base_text = re.sub(r'^function\s+' + re.escape(base_name), 'function ' + name, base_text)
        base_name = name
    # Wrappers
    out, inner = [], base_name
    used_names = set()
    for i, (f, n, s, e, k, stmt) in enumerate(wraps):
        var = chains.captured_var(f, src, s, name)
        parts = wrapper_parts(stmt, name)
        if not var or not parts:
            return f'{name}: unsupported wrapper in {f}'
        params, body = parts
        inst, loc = installer_locals(src, f, s)
        inner_decl = set(re.findall(r'(?:(?:const|let|var)\s+|,)\s*([A-Za-z_$][\w$]*)\s*=(?![=>])', stmt)) | set(re.findall(r'(?:let|var)\s+([A-Za-z_$][\w$]*)\s*[;,]', stmt))
        own = set(re.findall(r'[A-Za-z_$][\w$]*', params))
        for pm in re.finditer(r'\(([^()]*)\)\s*=>|([A-Za-z_$][\w$]*)\s*=>|function\s*[\w$]*\s*\(([^()]*)\)|catch\s*\(([^()]*)\)|for\s*\(\s*(?:const|let|var)\s+([A-Za-z_$][\w$]*)', body):
            own |= set(re.findall(r'[A-Za-z_$][\w$]*', ' '.join(g for g in pm.groups() if g)))
        refs = [v for v in loc - {var} - inner_decl - own if re.search(r'(?<![\w$.\'"])' + re.escape(v) + r'(?![\w$\'"])', body)]
        if refs:
            return f'{name}: wrapper in {f} uses installer locals {refs}'
        body = re.sub(r'(?<![\w.$\'"`-])' + re.escape(var) + r'(?![\w$\'"`-])', inner, body)
        fname = name if i == len(wraps) - 1 else f'{name}__{module_name(f)}'
        while fname in used_names:
            fname += '2'
        used_names.add(fname)
        out.append(f'function {fname}({params}){{{body}}}')
        inner = fname
    # Apply: delete all layers (dead + base + wrappers) and their captures
    for f, n, s, e, k, stmt in sorted(evs, key=lambda x: (x[0], -x[2])):
        t = (ROOT / f).read_text()
        assert t[s:e] == stmt
        t = t[:s] + t[e:]
        if k == 'capture':
            var = chains.captured_var(f, src, s, name)
            caps = list(re.finditer(r'const\s+' + re.escape(var) + r'\s*=\s*' + re.escape(name) + r'\s*;', t[:s]))
            if caps:
                t = t[:caps[-1].start()] + t[caps[-1].end():]
        (ROOT / f).write_text(t)
    if base_ev or base_text is not None:
        take_decls(name)  # dead (or moved) declarations
    else:
        h = (ROOT / 'index.html').read_text()
        c = game_core_match(h).group(1)
        c2 = re.sub(r'(?<![\w.$])function\s+' + re.escape(name) + r'\s*\(', f'function {base_name}(', c, count=1)
        (ROOT / 'index.html').write_text(h.replace(c, c2, 1))
    code = ([base_text] if base_text else []) + out
    tp = ROOT / target
    tp.write_text(tp.read_text().rstrip('\n') + '\n' + '\n'.join(code) + '\n')
    return f'{name}: {len(wraps)} wrapper(s) -> static functions (base {base_name}); removed {len(dead)} dead layer(s)'


def main():
    target = sys.argv[1]
    for name in sys.argv[2:]:
        print(convert(target, name))


if __name__ == '__main__':
    main()
