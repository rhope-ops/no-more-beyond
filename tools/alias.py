#!/usr/bin/env python3
"""Collapse install-time aliases `NAME=OTHER;` (or chains `A=B=OTHER;`) into one declaration.

  python3 tools/alias.py OTHER NAME [NAME2 ...]

Renames the top-level `function OTHER` to the first NAME, rewrites every reference to
OTHER and to the extra NAMEs to use the first NAME, deletes the alias statement(s) and
any dead declarations of the NAMEs (including in the core script). Run smoke + equiv after.
"""
import re
import sys
from pathlib import Path
from htmlscripts import game_core_match

sys.path.insert(0, str(Path(__file__).resolve().parent))
from extract import decl_span  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent


def main():
    other, names = sys.argv[1], sys.argv[2:]
    keep = names[0]
    files = [p for p in ROOT.glob('*.js') if p.name not in ('card-art.js', 'bench.js')] + [ROOT / 'index.html']
    alias = re.compile(r'(?<![\w.$])(?:(?:' + '|'.join(map(re.escape, names)) + r')\s*=\s*)+' + re.escape(other) + r'\s*;')
    found_decl = False
    for path in files:
        t = path.read_text()
        orig = t
        t, n = alias.subn('', t)
        if n:
            print(f'{path.name}: removed {n} alias statement(s)')
        if path.name == 'index.html':
            m = game_core_match(t)
            core = m.group(1)
            c2 = core
            for nm in names:
                sp = decl_span(c2, nm)
                if sp:
                    c2 = c2[:sp[0]] + c2[sp[1]:]
                    print(f'core: removed dead declaration {nm}')
            t = t.replace(core, c2, 1)
        else:
            for nm in names:
                sp = decl_span(t, nm)
                if sp:
                    t = t[:sp[0]] + t[sp[1]:]
                    print(f'{path.name}: removed dead declaration {nm}')
            if decl_span(t, other):
                found_decl = True
        for nm in [other] + names[1:]:
            t = re.sub(r'(?<![\w.$\'"`-])' + re.escape(nm) + r'(?![\w$\'"`-])', keep, t)
        if t != orig:
            path.write_text(t)
    if not found_decl:
        print('WARNING: no declaration of', other, 'found')


if __name__ == '__main__':
    main()
