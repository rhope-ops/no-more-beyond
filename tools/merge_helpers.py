"""Helpers for hand-merging a wrapper chain into one declaration (used during consolidation)."""
import re
import sys
from pathlib import Path
from htmlscripts import game_core_match

sys.path.insert(0, str(Path(__file__).resolve().parent))
import layers  # noqa: E402
import chains  # noqa: E402
from extract import decl_span  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent


def drop_layers(name):
    """Delete every install-time layer of NAME (and the captures they used). Returns their statements."""
    order, core, src = layers.load()
    evs = [x for x in layers.walk(core, src) if x[1] == name]
    for f, n, s, e, k, stmt in sorted(evs, key=lambda x: (x[0], -x[2])):
        t = (ROOT / f).read_text()
        assert t[s:e] == stmt, (f, name)
        t = t[:s] + t[e:]
        if k == 'capture':
            var = chains.captured_var(f, src, s, name)
            caps = list(re.finditer(r'const\s+' + re.escape(var) + r'\s*=\s*' + re.escape(name) + r'\s*;', t[:s])) if var else []
            if caps:
                t = t[:caps[-1].start()] + t[caps[-1].end():]
        (ROOT / f).write_text(t)
    return [(x[0], x[4], x[5]) for x in evs]


def take_decls(name):
    """Remove every top-level declaration of NAME (modules and core). Returns [(file, text)]."""
    out = []
    for path in sorted(ROOT.glob('*.js')):
        if path.name in ('card-art.js', 'bench.js'):
            continue
        t = path.read_text()
        sp = decl_span(t, name)
        if sp:
            out.append((path.name, t[sp[0]:sp[1]]))
            path.write_text(t[:sp[0]] + t[sp[1]:])
    h = (ROOT / 'index.html').read_text()
    core = game_core_match(h).group(1)
    sp = decl_span(core, name)
    if sp:
        out.append(('core', core[sp[0]:sp[1]]))
        (ROOT / 'index.html').write_text(h.replace(core, core[:sp[0]] + core[sp[1]:], 1))
    return out
