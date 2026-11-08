#!/usr/bin/env python3
"""Build the Music Desk previewer and a compact publish folder for it.

  python3 tools/music/build_desk.py [--out .venv/desk]

The page inlines the game's own music modules (digest, config, engine, session) and the SFX A/B module, so the desk
plays music with the game's engine and rules. An artifact version holds at most 511 files and 256 MiB, so the desk does not
publish the game's 8-bar section files: for each track it joins sections into two audition sections per layer take
(boss: approach + fight; other tracks: one joined section per take), re-encodes them as Ogg Opus at 56 kbps (the game keeps 96 kbps) with short names under OUT/a/<n>/, and writes desk manifests to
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
    {'id': 'perihelion', 'parts': ['Home', 'Home', 'Lift', 'Lift', 'Tension', 'Climax'], 'title': 'Perihelion', 'group': 'Run tracks', 'role': 'run', 'author': 'Claude', 'sectionNames': ['Full loop'],
     'versions': [v('claude-r1b', 'in game', 'data/music/perihelion.published.json', 'Approved Nov 2. 150 BPM, A minor with a raised fourth; elite alarm cut per your note.', 'r1b')]},
    {'id': 'core-collapse', 'parts': ['Home', 'Home', 'Fall', 'Fall', 'Tension', 'Home'], 'title': 'Core Collapse', 'group': 'Run tracks', 'role': 'run', 'author': 'Claude', 'sectionNames': ['Full loop'],
     'versions': [v('claude-r2', 'draft', 'data/music/core-collapse.claude-r2.json', 'Own palette now: industrial. Folded FM lead, grinding low fifth drone instead of a chord pad, metallic clank backbeat and hats, metallic arp. Same melody. 160 BPM, E minor.', 'r2')]},
    {'id': 'kaleidoscope', 'parts': ['Drift', 'Voices', 'Voices', 'Apart', 'Burn', 'Star'], 'title': 'Kaleidoscope', 'group': 'Run tracks', 'role': 'run', 'author': 'Claude', 'sectionNames': ['Full loop'],
     'versions': [v('claude-r3', 'draft', 'data/music/kaleidoscope.claude-r3.json', 'Combat take on the Bradbury concept (your note: r2 was end-credit music). 150 BPM, full-time drums, driven 16th cellos, a stabbing theme; the radio voices, Apart, Burn and Star remain. E-flat minor.', 'r3')]},
    {'id': 'tidal-lock', 'parts': ['Still', 'Tide', 'Tide', 'Surge', 'Wave', 'Tide'], 'title': 'Tidal Lock', 'group': 'Run tracks', 'role': 'run', 'author': 'Claude', 'sectionNames': ['Full loop'],
     'versions': [v('claude-r2', 'draft', 'data/music/tidal-lock.claude-r2.json', 'Remade with Mountains techniques (not its notes). 126 BPM, C-sharp minor. A clock that never stops, pipe organ, C# held under the whole song (the locked face), and a wave that swells and breaks every 4 bars.', 'r2')]},
    # Heliopause: cut by Tyler on the Desk (Nov 3); its draft stays in data/music but is off the Desk (256 MiB artifact limit).
    {'id': 'null-grid', 'parts': ['Grid', 'Grid', 'Surge', 'Surge', 'Void', 'Grid'], 'title': 'Null Grid', 'group': 'Run tracks', 'role': 'run', 'author': 'Claude', 'sectionNames': ['Full loop'],
     'versions': [v('claude-r2', 'draft', 'data/music/null-grid.claude-r2.json', 'Slowed from 180 to 140 BPM (-22%); darker square lead with a sub octave, square pad and plucks, heavier kick. C minor.', 'r2')]},
    {'id': 'accretion', 'parts': ['Groove', 'Call', 'Drop', 'Drop', 'Break', 'Rise', 'Lift', 'Climax'], 'title': 'Accretion', 'group': 'Nov 8 batch (drum and bass x synthwave)', 'role': 'run', 'author': 'Claude', 'sectionNames': ['Full loop'],
     'versions': [v('claude-r1', 'draft', 'data/music/accretion.claude-r1.json', 'Pendulum technique. 175 BPM, B minor. Hammered repeated-note riff on a rave hoover, off-beat rave stabs, talking growl bass in the drops, synthwave octave bass in half time. Lift goes up a whole step.', 'r1')]},
    {'id': 'magnetar', 'parts': ['Dread', 'Build', 'Fire', 'Fire', 'Dread', 'Rebirth', 'Rebirth', 'Fire'], 'title': 'Magnetar', 'group': 'Nov 8 batch (drum and bass x synthwave)', 'role': 'run', 'author': 'Claude', 'sectionNames': ['Full loop'],
     'versions': [v('claude-r1', 'draft', 'data/music/magnetar.claude-r1.json', 'Choir track ("Away" technique). 168 BPM, D minor with a Phrygian E-flat. The full choir sings the theme over rolling drums and organ; it chants in the dread sections; the same theme turns major in Rebirth (terror to triumph).', 'r1')]},
    {'id': 'roche-limit', 'parts': ['Groove', 'Call', 'Drop', 'Drop', 'Break', 'Build', 'Ring', 'Climax'], 'title': 'Roche Limit', 'group': 'Nov 8 batch (drum and bass x synthwave)', 'role': 'run', 'author': 'Claude', 'sectionNames': ['Full loop'],
     'versions': [v('claude-r1', 'draft', 'data/music/roche-limit.claude-r1.json', 'Dimension / Matrix & Futurebound technique. 175 BPM, E minor. Syncopated vocal-chop theme, a tearing reese, side-chained pluck stabs; the Ring section turns to the relative major for the lift.', 'r1')]},
    {'id': 'parallax', 'parts': ['Groove', 'Call', 'Drop', 'Drop', 'Break', 'Build', 'Drop', 'Lift'], 'title': 'Parallax', 'group': 'Nov 8 batch (drum and bass x synthwave)', 'role': 'run', 'author': 'Claude', 'sectionNames': ['Full loop'],
     'versions': [v('claude-r1', 'draft', 'data/music/parallax.claude-r1.json', 'Ilan Bluestone technique. 160 BPM breakbeat trance, B-flat minor. A long emotional line on a trance pluck lead, a 3-against-4 pluck sequence, gated chords, rolling liquid bass.', 'r1')]},
    {'id': 'penumbra', 'parts': ['Groove', 'Call', 'Drop', 'Drop', 'Lift', 'Build', 'Drop', 'Lift'], 'title': 'Penumbra', 'group': 'Nov 8 batch (drum and bass x synthwave)', 'role': 'run', 'author': 'Claude', 'sectionNames': ['Full loop'],
     'versions': [v('claude-r1', 'draft', 'data/music/penumbra.claude-r1.json', 'Royksopp technique. 168 BPM, F-sharp minor (Dorian). A robot voice (vocoder) sings the theme over half-time synthwave drums with a big snare room; a squelching analog sequence; drum-and-bass break in the drops.', 'r1')]},
    {'id': 'barycenter', 'parts': ['Groove', 'Call', 'Drop', 'Drop', 'Break', 'Build', 'Lift', 'Climax'], 'title': 'Barycenter', 'group': 'Nov 8 batch (drum and bass x synthwave)', 'role': 'run', 'author': 'Claude', 'sectionNames': ['Full loop'],
     'versions': [v('claude-r1', 'draft', 'data/music/barycenter.claude-r1.json', 'Koven / Maduk technique. 175 BPM liquid drum and bass, F minor. Rolled piano, rolling liquid bass, a gliding liquid lead, bright side-chained stabs in the drops. The chords descend without stopping (Fm Eb Db C).', 'r1')]},
    {'id': 'quasar', 'parts': ['Groove', 'Call', 'Drop', 'Drop', 'Build', 'Surge', 'Drop', 'Climax'], 'title': 'Quasar', 'group': 'Nov 8 batch (drum and bass x synthwave)', 'role': 'run', 'author': 'Claude', 'sectionNames': ['Full loop'],
     'versions': [v('claude-r1', 'draft', 'data/music/quasar.claude-r1.json', 'Darksynth x jungle. 160 BPM, G minor with a Phrygian A-flat. Galloping sequenced bass, chopped jungle breaks, a distorted saw riff, brass hits on the accents.', 'r1')]},
    {'id': 'syzygy', 'parts': ['Groove', 'Call', 'Drop', 'Drop', 'Rise', 'Build', 'Drop', 'Climax'], 'title': 'Syzygy', 'group': 'Nov 8 batch (drum and bass x synthwave)', 'role': 'run', 'author': 'Claude', 'sectionNames': ['Full loop'],
     'versions': [v('claude-r1', 'draft', 'data/music/syzygy.claude-r1.json', 'Hans Zimmer technique x drum and bass. 168 BPM, C minor. A 16th string ostinato drives the song; a four-note theme held long on synth brass; braams and an endless rising tone mark each drop; the bass walks down C B-flat A-flat G.', 'r1')]},
    {'id': 'ergosphere', 'parts': ['Groove', 'Build', 'Drop', 'Drop', 'Groove', 'Build', 'Lift', 'Climax'], 'title': 'Ergosphere', 'group': 'Nov 8 batch (drum and bass x synthwave)', 'role': 'run', 'author': 'Claude', 'sectionNames': ['Full loop'],
     'versions': [v('claude-r1', 'draft', 'data/music/ergosphere.claude-r1.json', 'Choir track ("Away" technique, haunting). 175 BPM, C-sharp minor. A high choir sings the theme in long notes; a held "oo" choir and a low male drone run under the whole song; sparse piano, tom rolls into each drop, tearing reese.', 'r1')]},
    {'id': 'lightcone', 'parts': ['Chant', 'Build', 'Drop', 'Drop', 'Chant', 'Build', 'Drop', 'Climax'], 'title': 'Lightcone', 'group': 'Nov 8 batch (drum and bass x synthwave)', 'role': 'run', 'author': 'Claude', 'sectionNames': ['Full loop'],
     'versions': [v('claude-r1', 'draft', 'data/music/lightcone.claude-r1.json', 'Choir track (Pendulum x "Away"). 175 BPM, G-sharp minor. The choir sings the theme in hammered syllables over distorted power chords and drum and bass; it chants over organ in the half-time and build sections.', 'r1')]},
    {'id': 'indivisible', 'parts': ['Approach (held)', 'Call', 'March', 'Charge', 'Siege', 'Climax'], 'title': 'Indivisible', 'group': 'Boss', 'role': 'boss', 'author': 'Claude', 'sectionNames': ['Approach (held)', 'Fight'],
     'versions': [v('claude-r3', 'draft', 'data/music/indivisible.claude-r3.json', 'Rebuilt from scratch as a war-like call to power. One theme only (a brass call on D-A-D), no counter-motifs; war drums, martial snare, galloping strings, male chant holding long notes. 140 BPM, D minor. Approach kept.', 'r3')]},
    {'id': 'no-more-beyond', 'parts': ['Reach', 'Turn', 'Return'], 'title': 'No More Beyond', 'group': 'Start screen', 'role': 'menu', 'author': 'Claude', 'sectionNames': ['Full loop'],
     'versions': [v('claude-r2', 'draft', 'data/music/no-more-beyond.claude-r2.json', 'Darker: E minor with a flat-five shadow and an unresolved ending chord, a low swell every 8 bars, softer and lower stars. 84 BPM, 68.6 s loop.', 'r2')]},
]}


def module(path):
    src = (ROOT / path).read_text(encoding='utf-8')
    src = re.sub(r'^import .*?;\s*$', '', src, flags=re.M)
    return re.sub(r'^export\s+', '', src, flags=re.M)


def decode(path, ch):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-f', 'f32le', '-ac', str(ch), '-ar', '44100', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, ch)


def encode(pcm, ch, dest, bitrate='56k'):
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix('.f32')
    tmp.write_bytes(pcm.astype(np.float32).tobytes())
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', '44100', '-ac', str(ch), '-i', str(tmp), '-c:a', 'libopus', '-b:a', bitrate,
                    '-vbr', 'on', '-application', 'audio', '-map_metadata', '-1', '-f', 'ogg', str(dest)], check=True)
    tmp.unlink()
    data = dest.read_bytes()
    return len(data), hashlib.sha256(data).hexdigest()


def desk_manifest(t, mpath, out, code):
    base = (mpath.parent / t['assetBase']).resolve()
    n = len(t['sections'])
    lf = t.get('loopFrom', 0)
    # Boss: approach + fight. Run and menu tracks: one audition section per take (the 511-file artifact limit; Nov 8).
    groups = [list(range(0, lf)), list(range(lf, n))] if lf else [list(range(n))]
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
    shim = ("var audioCtx=null,sound=true,state='menu',meta={settings:{effectsVolume:.8}};"
            "var NMBLoad={track:(id,label,p)=>p,after:f=>Promise.resolve().then(f)};"  # the game's load bar (index.html); the Desk has none
            "var GAME={" + sfxblock.replace("base:'audio/sfx/'", "base:'s/'").replace("ui:true", "ui:false") + "};\n")
    page = page.replace('/*SFX_GAME*/', shim + (ROOT / 'system-sfx.js').read_text(encoding='utf-8'))
    page = page.replace('/*ENGINE*/', engine).replace('/*CATALOG*/', json.dumps(cat))
    (DESK / 'index.html').write_text(page, encoding='utf-8')
    files = sorted(str(p.relative_to(out)) for p in out.rglob('*') if p.is_file() and p.suffix in ('.ogg', '.json'))
    (ROOT / '.venv/desk-list.json').write_text(json.dumps(files))
    size = sum((out / f).stat().st_size for f in files)
    print(f'page {len(page) / 1024:.0f} KB; {len(files)} files, {size / 1048576:.1f} MiB in {out}')


if __name__ == '__main__':
    main()
