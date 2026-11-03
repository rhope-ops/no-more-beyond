#!/usr/bin/env python3
"""Build the Music Desk previewer and a compact publish folder for it.

  python3 tools/music/build_desk.py [--out .venv/desk]

The page inlines the game's own music modules (digest, config, engine, session) and the SFX A/B module, so the desk
plays music with the game's engine and rules. An artifact version holds at most 511 files, so the desk does not
publish the game's 8-bar section files: for each track it joins sections into two audition sections per layer take
(boss: approach + fight), re-encodes them as Ogg Opus with short names under OUT/a/<n>/, and writes desk manifests to
OUT/m/. The game's files and manifests are untouched. Publish OUT with the Artifact tool's `root` and the printed list.
"""
import argparse, hashlib, json, re, shutil, subprocess
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
DESK = ROOT / 'previews/claude-audio'

def v(rev, status, manifest, note, label='r1'):
    return {'label': label, 'revision': rev, 'status': status, 'manifest': manifest, 'note': note}

CATALOG = {'tracks': [
    {'id': 'perihelion', 'title': 'Perihelion', 'group': 'Run tracks', 'role': 'run', 'author': 'Claude', 'sectionNames': ['First half', 'Second half'],
     'versions': [v('claude-r1b', 'in game', 'data/music/perihelion.published.json', 'Approved Nov 2. 150 BPM, A minor with a raised fourth; elite alarm cut per your note.', 'r1b')]},
    {'id': 'core-collapse', 'title': 'Core Collapse', 'group': 'Run tracks', 'role': 'run', 'author': 'Claude', 'sectionNames': ['First half', 'Second half'],
     'versions': [v('claude-r1', 'draft', 'data/music/core-collapse.claude-r1.json', 'Re-imagined. 160 BPM, E minor. Gravity: the hook falls in leaps and claws back; the fall sections drop the key a major third; the answer is a chromatic slide.')]},
    {'id': 'kaleidoscope', 'title': 'Kaleidoscope', 'group': 'Run tracks', 'role': 'run', 'author': 'Claude', 'sectionNames': ['First half', 'Second half'],
     'versions': [v('claude-r2', 'draft', 'data/music/kaleidoscope.claude-r2.json', 'Remade for Bradbury. 128 BPM half-time, E-flat minor. Solo cello is Hollis; wordless radio voices answer from four directions and drop out one by one in Apart; Burn is re-entry; Star turns to G-flat major as he falls.', 'r2')]},
    {'id': 'tidal-lock', 'title': 'Tidal Lock', 'group': 'Run tracks', 'role': 'run', 'author': 'Claude', 'sectionNames': ['First half', 'Second half'],
     'versions': [v('claude-r2', 'draft', 'data/music/tidal-lock.claude-r2.json', 'Remade with Mountains techniques (not its notes). 126 BPM, C-sharp minor. A clock that never stops, pipe organ, C# held under the whole song (the locked face), and a wave that swells and breaks every 4 bars.', 'r2')]},
    {'id': 'redshift', 'title': 'Redshift', 'group': 'Run tracks', 'role': 'run', 'author': 'Claude', 'sectionNames': ['First half', 'Second half'],
     'versions': [v('claude-r1', 'draft', 'data/music/redshift.claude-r1.json', 'Original. 168 BPM drum and bass, F# minor, reese bass; the lift shifts up a whole step.')]},
    {'id': 'heliopause', 'title': 'Heliopause', 'group': 'Run tracks', 'role': 'run', 'author': 'Claude', 'sectionNames': ['First half', 'Second half'],
     'versions': [v('claude-r1', 'draft', 'data/music/heliopause.claude-r1.json', 'Original. 147 BPM trance anthem, G minor turning to B-flat major; the lift replays the hook cells in a new order so the tune turns hopeful.')]},
    {'id': 'null-grid', 'title': 'Null Grid', 'group': 'Run tracks', 'role': 'run', 'author': 'Claude', 'sectionNames': ['First half', 'Second half'],
     'versions': [v('claude-r1', 'draft', 'data/music/null-grid.claude-r1.json', 'Inspired by Geometry Wars: Retro Evolved, pulled darker. 180 BPM, C minor pedal bass under moving chords, square-wave hook bursts, a drumless "void" breakdown.')]},
    {'id': 'indivisible', 'title': 'Indivisible', 'group': 'Boss', 'role': 'boss', 'author': 'Claude', 'sectionNames': ['Approach (held)', 'Fight'],
     'versions': [v('claude-r2', 'draft', 'data/music/indivisible.claude-r2.json', "Approach and intro kept. New: male chant in octaves (Halo-style, new melody) from the first bar of the fight; the hero theme moved to brass and the bass to driven cellos so it no longer shares Perihelion's synths. 175 BPM, D minor.", 'r2')]},
    {'id': 'no-more-beyond', 'title': 'No More Beyond', 'group': 'Start screen', 'role': 'menu', 'author': 'Claude', 'sectionNames': ['First half', 'Second half'],
     'versions': [v('claude-r1', 'draft', 'data/music/no-more-beyond.claude-r1.json', 'Start-screen theme, 84 BPM, 68.6 s loop. E with a raised fourth turning to a flat sixth: wonder, then dread. Not dynamic.')]},
]}


def module(path):
    src = (ROOT / path).read_text(encoding='utf-8')
    src = re.sub(r'^import .*?;\s*$', '', src, flags=re.M)
    return re.sub(r'^export\s+', '', src, flags=re.M)


def decode(path, ch):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-f', 'f32le', '-ac', str(ch), '-ar', '44100', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, ch)


def encode(pcm, ch, dest):
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix('.f32')
    tmp.write_bytes(pcm.astype(np.float32).tobytes())
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', '44100', '-ac', str(ch), '-i', str(tmp), '-c:a', 'libopus', '-b:a', '96k',
                    '-vbr', 'on', '-application', 'audio', '-map_metadata', '-1', '-f', 'ogg', str(dest)], check=True)
    tmp.unlink()
    data = dest.read_bytes()
    return len(data), hashlib.sha256(data).hexdigest()


def desk_manifest(t, mpath, out, code):
    base = (mpath.parent / t['assetBase']).resolve()
    n = len(t['sections'])
    lf = t.get('loopFrom', 0)
    groups = [list(range(0, lf)), list(range(lf, n))] if lf else [list(range(0, n // 2)), list(range(n // 2, n))]
    d = json.loads(json.dumps(t))
    d['assetBase'] = f'../a/{code}/'
    if lf:
        d['loopFrom'] = 1
    secs, k, start = [], 0, 0
    for gi, g in enumerate(groups):
        frames = sum(t['sections'][i]['endFrame'] - t['sections'][i]['startFrame'] for i in g)
        assets = {}
        for l in t['layers']:
            ids = []
            for i in g:
                e = t['sections'][i]['assets'][l['id']]
                for a in e.get('variants', [e]):
                    if a.get('id') not in ids:
                        ids.append(a.get('id'))
            takes = []
            for tid in ids:
                pcm = []
                meta = None
                for i in g:
                    e = t['sections'][i]['assets'][l['id']]
                    opts = e.get('variants', [e])
                    a = next((x for x in opts if x.get('id') == tid), opts[0])
                    meta = meta or next((x for x in opts if x.get('id') == tid), None)
                    pcm.append(decode(base / a['file'], l['channels'])[: t['sections'][i]['endFrame'] - t['sections'][i]['startFrame']])
                pcm = np.concatenate(pcm)
                k += 1
                name = f'{k}.ogg'
                size, h = encode(pcm, l['channels'], out / 'a' / code / name)
                x = {'file': name, 'frames': frames, 'bytes': size, 'sha256': h}
                if tid is not None:
                    x['id'] = tid
                if meta and meta.get('minSeconds'):
                    x['minSeconds'] = meta['minSeconds']
                takes.append(x)
            assets[l['id']] = takes[0] if len(takes) == 1 else {'variants': takes}
            if len(takes) == 1:
                for key in ('id', 'minSeconds'):
                    takes[0].pop(key, None)
        secs.append({'id': f'd{gi}', 'startFrame': start, 'endFrame': start + frames, 'assets': assets})
        start += frames
    d['sections'] = secs
    return d


def main():
    a = argparse.ArgumentParser()
    a.add_argument('--out', default=str(ROOT / '.venv/desk'))
    a.add_argument('--only', default='', help='comma-separated track ids to rebuild (others keep their desk files)')
    a = a.parse_args()
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    cat = json.loads(json.dumps(CATALOG))
    for n, tr in enumerate(cat['tracks']):
        for ver in tr['versions']:
            mpath = ROOT / ver['manifest']
            code = str(n)
            dest = out / 'm' / f"{tr['id']}.{ver['revision']}.json"
            if not a.only or tr['id'] in a.only.split(','):
                shutil.rmtree(out / 'a' / code, ignore_errors=True)
                dm = desk_manifest(json.loads(mpath.read_text()), mpath, out, code)
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_text(json.dumps(dm, separators=(',', ':')))
                print(tr['id'], len(list((out / 'a' / code).glob('*.ogg'))), 'files', flush=True)
            ver['manifest'] = f"m/{tr['id']}.{ver['revision']}.json"
    # SFX samples with short names
    sfx = json.loads((ROOT / 'audio/sfx/samples.json').read_text())
    (out / 's').mkdir(exist_ok=True)
    for k, x in sfx.items():
        shutil.copy(ROOT / 'audio/sfx' / x['file'], out / 's' / f'{k}.ogg')
        x['file'] = f'{k}.ogg'
    (out / 's/samples.json').write_text(json.dumps(sfx))
    engine = '\n'.join(module(p) for p in ['music/digest.mjs', 'music/config.mjs', 'music/engine.mjs', 'music/session.mjs'])
    page = (DESK / 'desk.template.html').read_text(encoding='utf-8')
    sfxblock = re.search(r"  sfx:\{base:'audio/sfx/',.*?namFullSize:\d+\},", (ROOT / 'catalog.js').read_text(encoding='utf-8'), re.S).group(0)
    shim = ("var audioCtx=null,sound=true,state='menu',meta={settings:{effectsVolume:.8}};var GAME={" + sfxblock.replace("base:'audio/sfx/'", "base:'s/'").replace("ui:true", "ui:false") + "};\n")
    page = page.replace('/*SFX_GAME*/', shim + (ROOT / 'system-sfx.js').read_text(encoding='utf-8'))
    page = page.replace('/*ENGINE*/', engine).replace('/*CATALOG*/', json.dumps(cat))
    (DESK / 'index.html').write_text(page, encoding='utf-8')
    files = sorted(str(p.relative_to(out)) for p in out.rglob('*') if p.is_file() and p.suffix in ('.ogg', '.json'))
    (ROOT / '.venv/desk-list.json').write_text(json.dumps(files))
    size = sum((out / f).stat().st_size for f in files)
    print(f'page {len(page) / 1024:.0f} KB; {len(files)} files, {size / 1048576:.1f} MiB in {out}')


if __name__ == '__main__':
    main()
