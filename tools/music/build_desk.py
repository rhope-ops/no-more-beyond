#!/usr/bin/env python3
"""Build the Music Desk previewer (previews/claude-audio/index.html) and its publish file list.

  python3 tools/music/build_desk.py [--files-out PATH]

Inlines the game's own music modules (digest, config, engine, session) and the SFX A/B module into one page, so
the desk plays music exactly as the game does. Writes a JSON map {published path: repo path} of every manifest
and audio file the page fetches, for the Artifact publish (split into batches of <= 240 files).
"""
import argparse, json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DESK = ROOT / 'previews/claude-audio'

CATALOG = {'tracks': [
    {'id': 'perihelion', 'title': 'Perihelion', 'group': 'Run tracks', 'role': 'run', 'author': 'Claude',
     'sectionNames': ['Groove', 'Hook', 'Lift', 'Lift II', 'Tension', 'Climax'],
     'versions': [{'label': 'r1b', 'revision': 'claude-r1b', 'status': 'in game', 'manifest': 'data/music/perihelion.published.json',
                   'note': 'Approved Nov 2. 150 BPM, A minor with a raised fourth; 15 layers (elite alarm cut per your note); takes unlock at 2:00 to 8:00.'}]},
    {'id': 'indivisible', 'title': 'Indivisible', 'group': 'Boss', 'role': 'boss', 'author': 'Claude',
     'sectionNames': ['Approach (held)', 'Colossus', 'Defiance', 'Onslaught', 'Breach', 'Last Stand'],
     'versions': [{'label': 'r1', 'revision': 'claude-r1', 'status': 'draft', 'manifest': 'data/music/indivisible.claude-r1.json',
                   'note': '175 BPM, D minor. Approach holds until full emergence; each deadline warning (sixth of T) adds layers; Indivisible\'s motif drops out when it falls.'}]},
]}


def module(path):
    src = (ROOT / path).read_text(encoding='utf-8')
    src = re.sub(r'^import .*?;\s*$', '', src, flags=re.M)
    return re.sub(r'^export\s+', '', src, flags=re.M)


def main():
    a = argparse.ArgumentParser()
    a.add_argument('--files-out', default=str(ROOT / '.venv/desk-files.json'))
    a = a.parse_args()
    engine = '\n'.join(module(p) for p in ['music/digest.mjs', 'music/config.mjs', 'music/engine.mjs', 'music/session.mjs'])
    page = (DESK / 'desk.template.html').read_text(encoding='utf-8')
    page = page.replace('/*SFX_AB*/', (DESK / 'sfx-ab.js').read_text(encoding='utf-8'))
    page = page.replace('/*ENGINE*/', engine).replace('/*CATALOG*/', json.dumps(CATALOG))
    (DESK / 'index.html').write_text(page, encoding='utf-8')
    files = {}
    for t in CATALOG['tracks']:
        for v in t['versions']:
            mpath = ROOT / v['manifest']
            files[v['manifest']] = v['manifest']
            m = json.loads(mpath.read_text())
            base = (mpath.parent / m['assetBase']).resolve().relative_to(ROOT)
            for s in m['sections']:
                for e in s['assets'].values():
                    for x in e.get('variants', [e]):
                        rel = f"{base}/{x['file']}"
                        files[rel] = rel
    sfx = json.loads((ROOT / 'audio/sfx/samples.json').read_text())
    files['audio/sfx/samples.json'] = 'audio/sfx/samples.json'
    for x in sfx.values():
        files[f"audio/sfx/{x['file']}"] = f"audio/sfx/{x['file']}"
    Path(a.files_out).write_text(json.dumps(files, indent=1))
    size = sum((ROOT / p).stat().st_size for p in files.values())
    print(f'page {len(page) / 1024:.0f} KB; {len(files)} files, {size / 1048576:.1f} MiB -> {a.files_out}')


if __name__ == '__main__':
    main()
