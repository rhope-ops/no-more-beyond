#!/usr/bin/env python3
"""Write approved Omniversal Tuner values back into the game's source files.

  python3 tools/sync_tuner.py --items DIR              # DIR = ArtifactData out_dir of collection `items` (DIR/items/*.json)
  python3 tools/sync_tuner.py --items DIR --dry-run    # show the plan, write nothing
  python3 tools/sync_tuner.py --items DIR --all        # also items whose approved version was already ported
  python3 tools/sync_tuner.py --items DIR --writeback wb.json   # ArtifactData batch that records `ported` on each item

Only `approvedParams` of the sparse kinds are written (game, theme, screen, sfx); visual items (palette, enemies,
effects, terrain, states) are listed for the manual port in .claude/skills/sync-visuals/SKILL.md.
Keys and targets:
  GAME.a.b.c            -> catalog.js: the literal that defines that path last (`const GAME={...}` or `GAME.a=...`)
  SFX_DEF.id.prop       -> system-sfx.js `const SFX_DEF={...}`
  css|file|selector|prop -> that stylesheet (index.html = its <style> blocks): the last rule with that selector that
                           declares prop (else the last rule with that selector, where the declaration is added)
  text|selector|n       -> index.html: the old text must occur exactly once (raw or HTML-escaped)
After writing, node re-evaluates catalog.js and system-sfx.js: every target must read back as the new value and every
other leaf must be unchanged, else the file is restored and the item reported FAILED. A text or CSS key that is not
found (built by code at run time) is reported NOT FOUND with the JS files that contain the text, for a manual edit.
"""
import argparse, html, json, re, subprocess, sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SPARSE = {'game', 'theme', 'screen', 'sfx'}
NODE = r"""
const fs=require('fs'),vm=require('vm');const [cat,sfx]=process.argv.slice(1);
const ctx={window:{},console};vm.createContext(ctx);vm.runInContext(fs.readFileSync(cat,'utf8')+';this.__G=GAME',ctx);
const m=fs.readFileSync(sfx,'utf8').match(/const SFX_DEF=(\{[\s\S]*?\n\});/);
process.stdout.write(JSON.stringify({GAME:ctx.__G,SFX_DEF:m?vm.runInNewContext('('+m[1]+')'):null}));
"""


# ---------- a small parser for JS object/array literals: value spans by path ----------
class Lit:
    IDENT = re.compile(r'[A-Za-z_$][\w$]*')

    def __init__(self, src):
        self.s = src

    def ws(self, i):
        s = self.s
        while i < len(s):
            if s[i].isspace():
                i += 1
            elif s.startswith('//', i):
                j = s.find('\n', i)
                i = len(s) if j < 0 else j + 1
            elif s.startswith('/*', i):
                i = s.index('*/', i) + 2
            else:
                break
        return i

    def string(self, i):
        q, s, i = self.s[i], self.s, i + 1
        while s[i] != q:
            i += 2 if s[i] == '\\' else 1
        return i + 1

    def expr(self, i):
        """Skip an expression; stop at a depth-0 , } ] ) or ;"""
        s, d = self.s, 0
        while i < len(s):
            i2 = self.ws(i)
            if i2 != i:
                i = i2
                continue
            c = s[i]
            if c in '\'"`':
                i = self.string(i)
                continue
            if c in '([{':
                d += 1
            elif c in ')]}':
                if d == 0:
                    return i
                d -= 1
            elif c in ',;' and d == 0:
                return i
            i += 1
        return i

    def value(self, i):
        """-> (start, end, node); node: dict key->(start,end,node) | list | None (scalar)."""
        i = self.ws(i)
        c = self.s[i]
        if c == '{':
            node, j = {}, i + 1
            while True:
                j = self.ws(j)
                if self.s[j] == '}':
                    return i, j + 1, node
                if self.s[j] in '\'"':
                    k = self.string(j)
                    key = self.s[j + 1:k - 1]
                else:
                    m = self.IDENT.match(self.s, j) or re.compile(r'\d+').match(self.s, j)
                    if not m:  # spread or computed key: skip the entry
                        j = self.expr(j)
                        if self.s[j] == ',':
                            j += 1
                        continue
                    key, k = m.group(0), m.end()
                k = self.ws(k)
                if self.s[k] != ':':  # shorthand or method: skip
                    j = self.expr(k)
                else:
                    a, b, n = self.value(k + 1)
                    node[key] = (a, b, n)
                    j = b
                j = self.ws(j)
                if self.s[j] == ',':
                    j += 1
        if c == '[':
            node, j = [], i + 1
            while True:
                j = self.ws(j)
                if self.s[j] == ']':
                    return i, j + 1, node
                a, b, n = self.value(j)
                node.append((a, b, n))
                j = self.ws(b)
                if self.s[j] == ',':
                    j += 1
        if c in '\'"`':
            return i, self.string(i), None
        e = self.expr(i)
        while e > i and self.s[e - 1].isspace():
            e -= 1
        return i, e, None


def js_literal(v):
    if isinstance(v, bool):
        return 'true' if v else 'false'
    if v is None:
        return 'null'
    if isinstance(v, (int, float)):
        if isinstance(v, float) and v.is_integer() and abs(v) < 1e15:
            return str(int(v))
        t = repr(v)
        return t.replace('0.', '.', 1) if re.match(r'-?0\.', t) else t
    return "'" + str(v).replace('\\', '\\\\').replace("'", "\\'") + "'"


def roots(src, name):
    """Assignments that define `name` paths: (path list, value start offset)."""
    out = []
    for m in re.finditer(r'\b(?:const|let|var)\s+' + name + r'\s*=\s*', src):
        out.append(([], m.end()))
    for m in re.finditer(r'(?m)^[ \t]*' + name + r'((?:\.[A-Za-z_$][\w$]*)+)\s*=(?!=)\s*', src):
        out.append((m.group(1)[1:].split('.'), m.end()))
    return out


def locate(src, name, path):
    """Span (start, end, old text) of the literal value at name.path, or a reason string."""
    cands = [(r, at) for r, at in roots(src, name) if r == path[:len(r)]]
    if not cands:
        return f'no assignment of {name} found'
    r, at = max(cands, key=lambda c: c[1])
    a, b, node = Lit(src).value(at)
    for k in path[len(r):]:
        if isinstance(node, dict) and k in node:
            a, b, node = node[k]
        elif isinstance(node, list) and k.isdigit() and int(k) < len(node):
            a, b, node = node[int(k)]
        else:
            return f'{".".join(path)}: not written as a literal in the source (built by code?)'
    if node is not None:
        return f'{".".join(path)}: is an object or array, not a single value'
    return a, b, src[a:b]


def leaves(o, p=()):
    if isinstance(o, dict):
        for k, v in o.items():
            yield from leaves(v, p + (k,))
    elif isinstance(o, list):
        for i, v in enumerate(o):
            yield from leaves(v, p + (str(i),))
    else:
        yield p, o


def node_eval():
    r = subprocess.run(['node', '-e', NODE, str(ROOT / 'catalog.js'), str(ROOT / 'system-sfx.js')], capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError(r.stderr.strip().splitlines()[-1] if r.stderr.strip() else 'node failed')
    return json.loads(r.stdout)


# ---------- CSS ----------
def norm_sel(s):
    s = re.sub(r'\s+', ' ', s.strip())
    s = re.sub(r'\s*([>+~,])\s*', r'\1', s)
    s = re.sub(r'\[([^\]=]+)=["\']([^"\']*)["\']\]', r'[\1=\2]', s)
    return s.replace('::', ':')


def css_rules(text, base=0):
    """(normalized selector, body start, body end) for each style rule, in source order (inside @media too)."""
    out, i, n = [], 0, len(text)
    while i < n:
        if text.startswith('/*', i):
            i = text.index('*/', i) + 2
            continue
        j = text.find('{', i)
        if j < 0:
            break
        pre = re.sub(r'/\*.*?\*/', '', text[i:j], flags=re.S).strip()
        d, k = 1, j + 1
        while d and k < n:
            if text.startswith('/*', k):
                k = text.index('*/', k) + 2
                continue
            if text[k] in '"\'':
                q = text[k]
                k += 1
                while text[k] != q:
                    k += 2 if text[k] == '\\' else 1
            elif text[k] == '{':
                d += 1
            elif text[k] == '}':
                d -= 1
            k += 1
        if pre.startswith(('@media', '@supports', '@layer', '@container')):
            out += css_rules(text[j + 1:k - 1], base + j + 1)
        elif not pre.startswith('@'):
            out.append((norm_sel(pre.split('}')[-1].split(';')[-1]), base + j + 1, base + k - 1))
        i = k
    return out


def css_decl(body, prop):
    """(value start, value end) of `prop:` at depth 0 in a rule body, last occurrence, or None."""
    hit, d = None, 0
    for m in re.finditer(r'[;{(]|\)|(?:^|(?<=[;\s{]))' + re.escape(prop) + r'\s*:', body):
        t = m.group(0)
        if t == '(':
            d += 1
        elif t == ')':
            d -= 1
        elif t.endswith(':') and d == 0:
            a = m.end()
            e = a
            dd = 0
            while e < len(body) and not (body[e] in ';}' and dd == 0):
                dd += body[e] == '('
                dd -= body[e] == ')'
                e += 1
            hit = (a, e)
    return hit


def css_patch(src, file, sel, prop, val):
    """-> (new src, old value) or reason."""
    if file == 'index.html':
        regions = [(m.start(1), m.group(1)) for m in re.finditer(r'<style>(.*?)</style>', src, re.S)]
    else:
        regions = [(0, src)]
    want, found = norm_sel(sel), []
    for off, text in regions:
        for s, a, b in css_rules(text, off):
            if s == want:
                found.append((a, b))
    if not found:
        return f'selector {sel} not found in {file}'
    withp = [(a, b) for a, b in found if css_decl(src[a:b], prop)]
    a, b = (withp or found)[-1]
    body = src[a:b]
    dv = css_decl(body, prop)
    if dv:
        old = body[dv[0]:dv[1]]
        imp = ' !important' if '!important' in old else ''
        lead = re.match(r'\s*', old).group(0)
        body = body[:dv[0]] + lead + val + imp + body[dv[1]:]
        return src[:a] + body + src[b:], old.strip()
    sep = '' if body.rstrip().endswith(';') or not body.strip() else ';'
    return src[:a] + body.rstrip() + sep + f'{prop}:{val}' + body[len(body.rstrip()):] + src[b:], '(not set)'


# ---------- main ----------
def load_items(d):
    docs = []
    for f in sorted(Path(d).rglob('*.json')):
        x = json.loads(f.read_text())
        data = x.get('data', x) if isinstance(x, dict) else x
        docs.append({'id': x.get('id') or data.get('key') or f.stem, 'version': x.get('version'), 'data': data})
    return docs


def main():
    a = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    a.add_argument('--items', required=True, help='directory of `items` documents (ArtifactData out_dir)')
    a.add_argument('--dry-run', action='store_true')
    a.add_argument('--all', action='store_true', help='include items whose approved version is already ported')
    a.add_argument('--writeback', help='write an ArtifactData batch recording ported versions here')
    o = a.parse_args()
    docs = load_items(o.items)
    files = {}
    def text(f):
        if f not in files:
            files[f] = (ROOT / f).read_text(encoding='utf-8')
        return files[f]
    before = node_eval()
    rows, visual, ported, expect = [], [], [], {}
    for doc in docs:
        x, key = doc['data'], doc['id']
        kind, ap = x.get('kind'), x.get('approved') or 0
        if kind not in SPARSE:
            if kind and kind != 'combat':
                visual.append((key, ap, x.get('ported') or 0))
            continue
        params = x.get('approvedParams')
        if not params:
            rows.append((key, '', '', '', 'NOT APPROVED'))
            continue
        if not o.all and (x.get('ported') or 0) >= ap:
            rows.append((key, '', '', '', f'v{ap} already ported'))
            continue
        ok = True
        for k, v in sorted(params.items()):
            if k.startswith(('GAME.', 'SFX_DEF.')):
                name, path = k.split('.')[0], k.split('.')[1:]
                f = 'catalog.js' if name == 'GAME' else 'system-sfx.js'
                src = text(f)
                hit = locate(src, name, path)
                if isinstance(hit, str):
                    rows.append((key, k, '', js_literal(v), 'FAILED: ' + hit)); ok = False
                    continue
                s, e, old = hit
                files[f] = src[:s] + js_literal(v) + src[e:]
                expect[(name, tuple(path))] = v
                rows.append((key, k, old, js_literal(v), 'ported' if re.fullmatch(r"-?[\d.e+-]+|true|false|null|'[^']*'|\"[^\"]*\"", old) else 'ported (replaced an expression)'))
            elif k.startswith('css|'):
                parts = k.split('|')
                f, sel, prop = parts[1], '|'.join(parts[2:-1]), parts[-1]
                if not (ROOT / f).exists():
                    rows.append((key, k, '', v, f'FAILED: {f} missing')); ok = False
                    continue
                r = css_patch(text(f), f, sel, prop, v)
                if isinstance(r, str):
                    rows.append((key, k, '', v, 'NOT FOUND: ' + r)); ok = False
                    continue
                files[f], old = r
                rows.append((key, f'{f} › {sel} › {prop}', old, v, 'ported'))
            elif k.startswith('text|'):
                src, frm, to = text('index.html'), v['from'], v['to']
                hits = [c for c in (frm, html.escape(frm, quote=False)) if src.count(c) == 1]
                if not hits:
                    n = max(src.count(frm), src.count(html.escape(frm, quote=False)))
                    where = [p.name for p in ROOT.glob('*.js') if frm.strip() and frm.strip() in p.read_text(encoding='utf-8', errors='ignore')]
                    rows.append((key, k, frm, to, f'NOT FOUND: {n} matches in index.html' + (f'; text is in {", ".join(where)}' if where else ''))); ok = False
                    continue
                c = hits[0]
                files['index.html'] = src.replace(c, html.escape(to, quote=False) if c != frm else to, 1)
                rows.append((key, 'text ' + k.split('|')[1], frm.strip(), to.strip(), 'ported'))
        if ok:
            ported.append(doc)
    # verify JS targets with node before keeping anything
    originals = {f: (ROOT / f).read_text(encoding='utf-8') for f in files}
    bad = []
    if not o.dry_run:
        for f, s in files.items():
            (ROOT / f).write_text(s, encoding='utf-8')
        try:
            after = node_eval()
            b = {('GAME',) + p: v for p, v in leaves(before['GAME'])} | {('SFX_DEF',) + p: v for p, v in leaves(before['SFX_DEF'] or {})}
            n = {('GAME',) + p: v for p, v in leaves(after['GAME'])} | {('SFX_DEF',) + p: v for p, v in leaves(after['SFX_DEF'] or {})}
            want = {(nm,) + p: v for (nm, p), v in expect.items()}
            for k in set(b) | set(n):
                exp = want.get(k, b.get(k))
                if n.get(k) != exp and not (isinstance(exp, (int, float)) and isinstance(n.get(k), (int, float)) and abs(n[k] - exp) < 1e-12):
                    bad.append('.'.join(k) + f': {b.get(k)!r} -> {n.get(k)!r}, expected {exp!r}')
        except Exception as e:
            bad.append(f'node evaluation failed: {e}')
        if bad:
            for f, s in originals.items():
                (ROOT / f).write_text(s, encoding='utf-8')
    print('| Item | Value | Old | New | Result |\n|---|---|---|---|---|')
    for r in rows:
        print('| ' + ' | '.join(str(c).replace('|', '¦').replace('\n', ' ')[:80] for c in r) + ' |')
    if visual:
        print('\nVisual items (manual port, sync-visuals skill): ' + ', '.join(f'{k} v{ap or "—"}' + (' (ported)' if ap and p >= ap else '') for k, ap, p in visual))
    if bad:
        print('\nVERIFY FAILED, every file restored:\n  ' + '\n  '.join(bad[:20]))
        sys.exit(1)
    print(f"\n{'Planned' if o.dry_run else 'Written'}: {sorted(files)}; {len(ported)} item(s) fully ported" + ('' if o.dry_run else '; node read-back matches'))
    if o.writeback and not o.dry_run:
        now = datetime.now(timezone.utc).isoformat()
        wb = [dict({'op': 'update', 'collection': 'items', 'doc_id': d['id'], 'data': {'ported': d['data'].get('approved'), 'portedAt': now}}, **({'if_version': d['version']} if d['version'] else {})) for d in ported]
        Path(o.writeback).write_text(json.dumps(wb, indent=1))
        print(f'writeback batch: {o.writeback} ({len(wb)} entries)')


if __name__ == '__main__':
    main()
