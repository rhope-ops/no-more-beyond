#!/usr/bin/env python3
"""Build previews/proposal-book/index.html from its parts, then check the contract rules that data can show.

Usage:
  python3 previews/proposal-book/build.py            # build + checks; exit 1 if a check fails
  python3 previews/proposal-book/build.py --no-fail  # build even when checks fail (prints them)

Inputs (all in this folder): shell.html, style.css, harness.js, parts/*.js (stages), parts/*.json (data), app.js.
The JSON is embedded as PB.DATA entries, so index.html is one self-contained file (only Google Fonts is external).

Checks (data only; visual rules such as the red rule are for the reviewer):
  counts (8 weapons x 3-5 proposals, 2 final, 4 biomes x >=5 stages, 24 boss moves = 8/8/8, >=12 Indivisible),
  unique proposal ranks per weapon, overlap pairs (shape + verb) unique across row owners,
  move matrix (pattern + trigger) unique, windows 0.3-0.8 s for core/unique (ultimate may differ, needs a reason),
  window inside or after the pattern (window start >= first emit time), every kit id resolves to a move,
  every stage id referenced by data is registered by some part .js (or auto-registered move/kit stages).
"""
import argparse, glob, json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
WEAPONS = ['BMR', 'SLC', 'SWP', 'NAM', 'DRN', 'CLR', 'OVR', 'DAB']


def load_parts():
    parts = []
    for f in sorted(glob.glob(os.path.join(HERE, 'parts', '*.json'))):
        with open(f) as fh:
            try:
                parts.append(json.load(fh))
            except json.JSONDecodeError as e:
                sys.exit(f'BAD JSON {f}: {e}')
    return parts


def checks(parts, js):
    errs, info = [], []
    by = lambda s: [p for p in parts if p.get('section') == s]
    groups = {g['key']: g for p in by('weapons') for g in p.get('groups', [])}
    for w in WEAPONS:
        g = groups.get(w)
        if not g:
            errs.append(f'weapon {w}: missing'); continue
        ranks = [p['rank'] for p in g['proposals']]
        if not 1 <= len(ranks) <= 8: errs.append(f'weapon {w}: {len(ranks)} proposals (need 1-8 after round 2)')
        if sorted(ranks) != list(range(1, len(ranks) + 1)): errs.append(f'weapon {w}: ranks {ranks} not 1..n')
        for p in g['proposals']:
            miss = [k for k in ('charge_fire', 'travel', 'impact', 'kill', 'ranks', 'legendary', 'mythic') if k not in p.get('specs', {})]
            if miss: errs.append(f'{w} #{p["rank"]}: specs missing {miss}')
    fin = [q for p in by('final') for q in p.get('proposals', [])]
    if len(fin) != 2: errs.append(f'final weapon: {len(fin)} proposals (need 2)')
    for q in fin:
        if len(q.get('paths', {})) != 3: errs.append(f'final #{q.get("rank")}: needs 3 skill paths')
    biomes = [b for p in by('terrain') for b in p.get('biomes', [])]
    if len(biomes) < 2: errs.append(f'terrain: {len(biomes)} terrains (need >=2 after round 2)')
    for b in biomes:
        if len(b.get('stages', [])) < 5: errs.append(f'terrain {b.get("key")}: {len(b.get("stages", []))} stages (need >=5)')
    moves = {m['id']: m for p in parts for m in p.get('moves', [])}
    dup = [i for p in parts for i in [m['id'] for m in p.get('moves', [])]]
    if len(dup) != len(set(dup)): errs.append('duplicate move ids')
    boss = [m for m in moves.values() if m.get('title') != 'INDIVISIBLE']
    ind = [m for m in moves.values() if m.get('title') == 'INDIVISIBLE']
    c = {s: sum(1 for m in boss if m.get('slot') == s) for s in ('core', 'unique', 'ultimate')}
    info.append(f'boss moves {len(boss)} (core {c["core"]}, unique {c["unique"]}, ultimate {c["ultimate"]}); indivisible {len(ind)}')
    if c != {'core': 8, 'unique': 8, 'ultimate': 8}: errs.append(f'boss move counts {c} (need 8/8/8)')
    if len(ind) < 12: errs.append(f'indivisible moves {len(ind)} (need >=12)')
    keys = {}
    for m in moves.values():
        mx = m.get('matrix', {})
        k = (mx.get('pattern'), mx.get('trigger'))
        if None in k: errs.append(f'move {m["id"]}: matrix pattern/trigger missing')
        keys.setdefault(k, []).append(m['id'])
        sim = m.get('sim', {})
        w = sim.get('window')
        if not w: errs.append(f'move {m["id"]}: no sim.window'); continue
        L = w[1] - w[0]
        if m.get('slot') != 'ultimate' and not (0.3 - 1e-6 <= L <= 0.8 + 1e-6): errs.append(f'move {m["id"]}: window {L:.2f}s outside 0.3-0.8')
        if m.get('slot') == 'ultimate' and not m.get('spec', {}).get('window_reason') and not (0.3 <= L <= 0.8): errs.append(f'move {m["id"]}: ultimate window {L:.2f}s needs spec.window_reason')
        em = [e['t'] for e in sim.get('emit', [])]
        if em and w[0] < min(em): errs.append(f'move {m["id"]}: window opens before the pattern starts')
        if m.get('slot') == 'ultimate' and not all(k in m.get('spec', {}) for k in ('trigger', 'duration', 'cooldown')): errs.append(f'move {m["id"]}: ultimate needs spec.trigger/duration/cooldown')
    for k, ids in keys.items():
        if len(ids) > 1: errs.append(f'move matrix clash {k}: {ids}')
    # core moves shared only within one title
    kits = [k for p in parts for k in p.get('kits', [])]
    for k in kits:
        for s in ('core', 'unique', 'ultimate'):
            for i in k['slots'].get(s, []):
                if i not in moves: errs.append(f'kit {k["title"]}-{k["version"]}: unknown move {i}')
                elif moves[i].get('title') != k['title']: errs.append(f'kit {k["title"]}-{k["version"]}: move {i} belongs to {moves[i].get("title")}')
        if 'difficultyAddons' not in k: errs.append(f'kit {k["title"]}-{k["version"]}: difficultyAddons missing')
    uniq = {}
    for k in kits:
        for i in k['slots'].get('unique', []) + k['slots'].get('ultimate', []): uniq.setdefault(i, []).append(k['title'] + '-' + k['version'])
    for i, ks in uniq.items():
        if len(ks) > 1: errs.append(f'unique/ultimate move {i} used by {ks}')
    info.append(f'kits {len(kits)}')
    # overlap pairs
    rows = []
    lead = next((p for p in parts if p.get('id') == 'lead'), {})
    rows += [(r.get('owner'), r) for r in lead.get('matrix', [])]
    for w, g in groups.items():
        rows += [(w, p['matrix']) for p in g['proposals'] if p.get('matrix')]
        rows += [(w, {}) for p in g['proposals'] if not p.get('matrix')]
    rows += [('FINAL-%s' % q.get('rank'), q['matrix']) for q in fin if q.get('matrix')]
    for s in ('bosses', 'indivisible'):
        for p in by(s):
            for T in p.get('titles', []) + p.get('versions', []):
                if T.get('consume', {}).get('matrix'): rows.append(('CONSUMPTION', T['consume']['matrix']))
    pairs = {}
    for owner, r in rows:
        if not r: errs.append(f'{owner}: proposal without matrix row'); continue
        pr = (str(r.get('shape', '')).lower().strip(), str(r.get('verb', '')).lower().strip())
        pairs.setdefault(pr, set()).add(owner)
    for pr, owners in pairs.items():
        if len(owners) > 1: errs.append(f'overlap clash {pr}: {sorted(owners)}')
    # stage registration
    reg = set(re.findall(r"PB\.(?:stage|moveStage|kitStage|consumeStage)\(\s*['\"]([^'\"]+)['\"]", js))
    refs = set()
    for p in parts:
        for g in p.get('groups', []):
            refs |= {x['stage'] for x in g['proposals']}
        refs |= {q['stage'] for q in p.get('proposals', []) if 'stage' in q}
        refs |= {b['stage'] for b in p.get('biomes', [])}
        refs |= {a['stage'] for a in p.get('archive', []) if a.get('stage')}
        for T in p.get('titles', []) + p.get('versions', []):
            if T.get('consume'): refs.add(T['consume']['stage'])
    miss = sorted(refs - reg)
    if miss: errs.append(f'unregistered stages: {miss}')
    return errs, info


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--no-fail', action='store_true', help='write index.html even when checks fail')
    a = ap.parse_args()
    parts = load_parts()
    rd = lambda f: open(os.path.join(HERE, f)).read()
    js_parts = ''.join(f'\n/* ---- {os.path.basename(f)} ---- */\n' + open(f).read() for f in sorted(glob.glob(os.path.join(HERE, 'parts', '*.js'))))
    errs, info = checks(parts, js_parts)
    for i in info: print('INFO', i)
    for e in errs: print('FAIL', e)
    data = '\n'.join(f'PB.DATA.push({json.dumps(p, ensure_ascii=False)});' for p in parts).replace('</', '<\\/')
    scripts = f'<script>\n{rd("harness.js")}\n</script>\n<script>\n{data}\n</script>\n<script>\n{js_parts}\n</script>\n<script>\n{rd("app.js")}\n</script>'
    html = rd('shell.html').replace('/*CSS*/', rd('style.css')).replace('<!--SCRIPTS-->', scripts)
    html = html.replace('/*BUILD*/', f'BUILT FROM {len(parts)} PARTS · {len(errs)} CHECK FAILURES')
    if errs and not a.no_fail:
        print(f'{len(errs)} check failures; index.html not written (use --no-fail)'); sys.exit(1)
    out = os.path.join(HERE, 'index.html')
    open(out, 'w').write(html)
    print(f'WROTE {out} {os.path.getsize(out)/1024:.0f} KB, {len(errs)} failures')


if __name__ == '__main__':
    main()
