#!/usr/bin/env python3
"""Build the Music Studio previewer (artifact "NMB Music Studio", formerly the Music Desk) and a compact publish folder for it.

  python3 tools/music/build_desk.py [--out .venv/desk]

The page inlines the game's own music modules (digest, config, engine, session), so the studio plays music with the
game's engine and rules. Sound effects are not on the studio: they live in audio/sfx/ (samples.json + Opus files) for the
Omniversal Tuner. An artifact version holds at most 511 files and 256 MiB, so the desk does not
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
     'versions': [v('claude-r1b', 'in game', 'data/music/perihelion.published.json', 'Approved Nov 2. 150 BPM, A minor with a raised fourth; elite alarm cut per your note.', 'r1b'),
                  v('claude-pro1', 'draft', 'data/music/perihelion.claude-pro1.json', 'Sound test: the same notes with real instruments (Surge XT synthesizer, recorded CC0 drums, hall reverb, bus compression). Pin a take to pick a sound: Hook classic2/anthem/jupiter/uni/sawoct, Answer vhs/simplepw/pulsii/trancy, Arp nice2/the1980s/vhs/trancy, Pad mks70/sawteeth/pad5/legacy, Kick snappy/deep/synth/x0x. Press ← and → to switch between R1B and PRO1 at the same position.', 'pro1')]},
    {'id': 'core-collapse', 'parts': ['Home', 'Home', 'Fall', 'Fall', 'Tension', 'Home'], 'title': 'Core Collapse', 'group': 'Run tracks', 'role': 'run', 'author': 'Claude', 'sectionNames': ['Full loop'],
     'versions': [v('claude-r3', 'draft', 'data/music/core-collapse.claude-r3.json', "Only the Answer layer changed (you muted it in r2): a falling chord-tone figure below the hook on a round low pluck, only in the hook's gaps. Everything else as r2. 160 BPM, E minor.", 'r3')]},
    {'id': 'kaleidoscope', 'parts': ['White', 'Spectrum', 'Spectrum', 'Scatter', 'Burn', 'Spectrum'], 'title': 'Kaleidoscope', 'group': 'Run tracks', 'role': 'run', 'author': 'Claude', 'sectionNames': ['Full loop'],
     'versions': [v('claude-r4', 'draft', 'data/music/kaleidoscope.claude-r4.json', 'Fractal light through a prism. Kept: the cellos, theme, strings, drums and Burn with its roar. Removed: radio voices, debris, sonar, clicks. New: Prism (one glass tone splits into each chord), Facets (an arpeggio that repeats one shape inside itself), tight hats. Ends in E-flat minor. 150 BPM.', 'r4')]},
    {'id': 'tidal-lock', 'parts': ['Still', 'Tide', 'Tide', 'Surge', 'Wave', 'Tide'], 'title': 'Tidal Lock', 'group': 'Run tracks', 'role': 'run', 'author': 'Claude', 'sectionNames': ['Full loop'],
     'versions': [v('claude-r3', 'draft', 'data/music/tidal-lock.claude-r3.json', 'Only the wave changed: less noise wash, a tonal sweep inside it and a darker, quieter crash. 126 BPM, C-sharp minor.', 'r3')]},
    # Heliopause: cut by Tyler on the Desk (Nov 3); its draft stays in data/music but is off the Desk (256 MiB artifact limit).
    {'id': 'null-grid', 'parts': ['Grid', 'Grid', 'Surge', 'Surge', 'Void', 'Grid'], 'title': 'Null Grid', 'group': 'Run tracks', 'role': 'run', 'author': 'Claude', 'sectionNames': ['Full loop'],
     'versions': [v('claude-r3', 'draft', 'data/music/null-grid.claude-r3.json', 'Hook angrier, heavier, darker: a saw an octave under the square lead, a pitch scoop on each note, lower filter, hard drive; the Heavy layer uses the same sound. Same notes. 140 BPM, C minor.', 'r3')]},
    {'id': 'magnetar', 'parts': ['Dread', 'Build', 'Fire', 'Fire', 'Dread', 'Rebirth', 'Rebirth', 'Fire'], 'title': 'Magnetar', 'group': 'Nov 8 batch (drum and bass x synthwave)', 'role': 'run', 'author': 'Claude', 'sectionNames': ['Full loop'],
     'versions': [v('claude-r2', 'draft', 'data/music/magnetar.claude-r2.json', 'Rebirth fixed: the middle choir part now takes its note from the chord (r1 sang C-sharp over C major). The organ doubling of the theme is gone; a low cello counter-line moves while the choir holds and holds while it moves. 168 BPM, D minor.', 'r2')]},
    {'id': 'roche-limit', 'parts': ['Break', 'Build', 'Drop', 'Drop', 'Break', 'Build', 'Drop', 'Climax'], 'title': 'Roche Limit', 'group': 'Nov 8 batch (drum and bass x synthwave)', 'role': 'run', 'author': 'Claude', 'sectionNames': ['Full loop'],
     'versions': [v('claude-r3', 'draft', 'data/music/roche-limit.claude-r3.json', 'The whole song is Break -> Build -> drop, twice. Break and Build as in r2; the drops stay in E minor (no lift) with the choir theme, the dark-saw answer, and a braam, impact and crash on each drop. 175 BPM.', 'r3')]},
    {'id': 'parallax', 'parts': ['Groove', 'Call', 'Drop', 'Drop', 'Break', 'Build', 'Lift', 'Climax'], 'title': 'Parallax', 'group': 'Nov 8 batch (drum and bass x synthwave)', 'role': 'run', 'author': 'Claude', 'sectionNames': ['Full loop'],
     'versions': [v('claude-r2', 'draft', 'data/music/parallax.claude-r2.json', 'Darker: Bbm Gb Ebm F, dark supersaw lead, dark brass, lower sequence, reese and growl. From 5:00 a second lead (distorted saw, an octave under) moves against the theme in the last two sections (set Run time to 5:00+ to hear it). 160 BPM.', 'r2')]},
    {'id': 'penumbra', 'parts': ['Groove', 'Call', 'Drop', 'Drop', 'Low', 'Build', 'Drop', 'Climax'], 'title': 'Penumbra', 'group': 'Nov 8 batch (drum and bass x synthwave)', 'role': 'run', 'author': 'Claude', 'sectionNames': ['Full loop'],
     'versions': [v('claude-r3', 'draft', 'data/music/penumbra.claude-r3.json', 'Only the bass changed (you muted it in r2): one round low note per kick, low-passed. 168 BPM, F-sharp minor.', 'r3')]},
    {'id': 'barycenter', 'parts': ['Groove', 'Call', 'Drop', 'Drop', 'Break', 'Build', 'Lift', 'Climax'], 'title': 'Barycenter', 'group': 'Nov 8 batch (drum and bass x synthwave)', 'role': 'run', 'author': 'Claude', 'sectionNames': ['Full loop'],
     'versions': [v('claude-r2', 'draft', 'data/music/barycenter.claude-r2.json', 'Sections 1-5 as r1. Build and lift darker: plain minor triads Bbm Fm Db C, dark brass instead of piano there, lower and darker stabs, lift theme lowered to the home register. 175 BPM, F minor.', 'r2')]},
    {'id': 'quasar', 'parts': ['Groove', 'Call', 'Drop', 'Drop', 'Build', 'Surge', 'Drop', 'Climax'], 'title': 'Quasar', 'group': 'Nov 8 batch (drum and bass x synthwave)', 'role': 'run', 'author': 'Claude', 'sectionNames': ['Full loop'],
     'versions': [v('claude-r3', 'draft', 'data/music/quasar.claude-r3.json', 'r2 with a new bass only (you muted it): one held low note per chord with a slow filter swell.', 'r3')]},
    {'id': 'syzygy', 'parts': ['Groove', 'Call', 'Drop', 'Drop', 'Rise', 'Build', 'Drop', 'Climax'], 'title': 'Syzygy', 'group': 'Nov 8 batch (drum and bass x synthwave)', 'role': 'run', 'author': 'Claude', 'sectionNames': ['Full loop'],
     'versions': [v('claude-r1', 'draft', 'data/music/syzygy.claude-r1.json', 'Your favourite; likely boss music.', 'r1')]},
    {'id': 'ergosphere', 'parts': ['Groove', 'Build', 'Drop', 'Drop', 'Groove', 'Build', 'Lift', 'Climax'], 'title': 'Ergosphere', 'group': 'Nov 8 batch (drum and bass x synthwave)', 'role': 'run', 'author': 'Claude', 'sectionNames': ['Full loop'],
     'versions': [v('claude-r1', 'draft', 'data/music/ergosphere.claude-r1.json', 'First draft (kept; r2 deleted).', 'r1')]},
    {'id': 'corona', 'parts': ['Break', 'Build', 'Drop', 'Drop', 'Break', 'Build', 'Drop', 'Climax'], 'title': 'Corona', 'group': 'Nov 9 pro sound (drafts)', 'role': 'run', 'author': 'Claude', 'sectionNames': ['Full loop'],
     'versions': [v('claude-pro1', 'draft', 'data/music/corona.claude-pro1.json', 'Choir track on the Roche Limit Break model: held high choir and strings with no drums, a snare-roll Build, then the drop; twice (the second Break has half-time drums). 168 BPM, B minor (Bm G Em F#). Compare: Hook choir / strings / brass (same notes, equal loudness); Pad strings / brass. The answer is a recorded grand piano below the hook, only in its gaps.', 'pro1')]},
    {'id': 'ecliptic', 'parts': ['Groove', 'Call', 'Drop', 'Drop', 'Break', 'Build', 'Lift', 'Climax'], 'title': 'Ecliptic', 'group': 'Nov 9 pro sound (drafts)', 'role': 'run', 'author': 'Claude', 'sectionNames': ['Full loop'],
     'versions': [v('claude-pro1', 'draft', 'data/music/ecliptic.claude-pro1.json', 'Synthwave drive: the bass falls G#m F# E D# under a hook that falls, then leaps up a sixth; the lift goes a minor third up and falls straight back home. 175 BPM, G-sharp minor. Compare: Hook supersaw / brass / strings; Pad brass / strings / gate (trance-gated). The answer is a soft FM pluck below the hook.', 'pro1')]},
    {'id': 'zenith', 'parts': ['Groove', 'Call', 'Drop', 'Drop', 'Low', 'Build', 'Drop', 'Climax'], 'title': 'Zenith', 'group': 'Nov 9 pro sound (drafts)', 'role': 'run', 'author': 'Claude', 'sectionNames': ['Full loop'],
     'versions': [v('claude-pro1', 'draft', 'data/music/zenith.claude-pro1.json', 'Each hook cell climbs in a dotted figure to a held peak (Ebm Cb Gb Bb). The Low sections walk the bass down with no hook; the answer leads there. 160 BPM, E-flat minor. Compare: Hook brass / supersaw / strings; Pad strings / brass. The answer is a low dark saw.', 'pro1')]},
    {'id': 'indivisible', 'parts': ['Approach (held)', 'Call', 'March', 'Charge', 'Siege', 'Climax'], 'title': 'Indivisible', 'group': 'Boss', 'role': 'boss', 'author': 'Claude', 'sectionNames': ['Approach (held)', 'Fight'],
     'versions': [v('claude-r3', 'draft', 'data/music/indivisible.claude-r3.json', 'Rebuilt from scratch as a war-like call to power. One theme only (a brass call on D-A-D), no counter-motifs; war drums, martial snare, galloping strings, male chant holding long notes. 140 BPM, D minor. Approach kept.', 'r3')]},
    {'id': 'the-long-fall', 'parts': ['Fall', 'Fall', 'Fall'], 'title': 'The Long Fall', 'group': 'Start screen', 'role': 'menu', 'author': 'Claude', 'sectionNames': ['Full loop'],
     'versions': [v('claude-r1', 'in game', 'data/music/the-long-fall.published.json', 'Start-screen theme from Nov 8 (Tyler). Also plays on the run-end screen: falling, dreaming, staring into the abyss. 70 BPM, D minor, 82 s loop, not dynamic. The bass only falls (D C Bb A G F Eb, then A back to D); felt piano drifts down each chord; choir "oo" and dark pad; a very quiet endless falling tone.', 'r1'),
                  v('claude-pro1', 'draft', 'data/music/the-long-fall.claude-pro1.json', 'Sound test with recorded instruments, no synthesizer. Piano takes: orig (current), grand (Steinway B grand piano), felt (the same piano, darker). Bed takes: orig (current), strings (viola and cello sections under the choir and drone; they replace the synth pad), strings-high (adds violins on the top note). Pin a take to compare; R1 in game is unchanged.', 'pro1')]},
    {'id': 'no-more-beyond', 'parts': ['Reach', 'Turn', 'Return'], 'title': 'No More Beyond', 'group': 'Start screen', 'role': 'menu', 'author': 'Claude', 'sectionNames': ['Full loop'],
     'versions': [v('claude-r2', 'former', 'data/music/no-more-beyond.claude-r2.json', 'Start-screen theme Nov 3 to Nov 8; replaced by The Long Fall. Darker: E minor with a flat-five shadow and an unresolved ending chord, a low swell every 8 bars, softer and lower stars. 84 BPM, 68.6 s loop.', 'r2')]},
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
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-fflags', '+bitexact', '-f', 'f32le', '-ar', '44100', '-ac', str(ch), '-i', str(tmp), '-c:a', 'libopus', '-b:a', bitrate,
                    '-vbr', 'on', '-application', 'audio', '-map_metadata', '-1', '-flags:a', '+bitexact', '-f', 'ogg', str(dest)], check=True)
    tmp.unlink()
    data = dest.read_bytes()
    return len(data), hashlib.sha256(data).hexdigest()


def desk_manifest(t, mpath, out, code, cache):
    """cache: per-track {source files: desk file entry}, so versions of one track share identical takes."""
    base = (mpath.parent / t['assetBase']).resolve()
    n = len(t['sections'])
    lf = t.get('loopFrom', 0)
    # Boss: approach + fight. Run and menu tracks: one audition section per take (the 511-file artifact limit; Nov 8).
    groups = [list(range(0, lf)), list(range(lf, n))] if lf else [list(range(n))]
    d = json.loads(json.dumps(t))
    d['assetBase'] = f'../a/{code}/'
    if lf:
        d['loopFrom'] = 1
    secs, start = [], 0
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
                pcm, srcs = [], []
                meta = None
                for i in g:
                    e = t['sections'][i]['assets'][l['id']]
                    opts = e.get('variants', [e])
                    a = next((x for x in opts if x.get('id') == tid), opts[0])
                    meta = meta or next((x for x in opts if x.get('id') == tid), None)
                    pcm.append(decode(base / a['file'], l['channels'])[: t['sections'][i]['endFrame'] - t['sections'][i]['startFrame']])
                    srcs.append(a['file'])
                src = (l['channels'],) + tuple(srcs)
                if src not in cache:
                    name = f'{len(cache) + 1}.ogg'
                    size, h = encode(np.concatenate(pcm), l['channels'], out / 'a' / code / name)
                    cache[src] = {'file': name, 'bytes': size, 'sha256': h}
                x = {**cache[src], 'frames': frames}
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
        code, cache = str(n), {}
        rebuild = not a.only or tr['id'] in a.only.split(',')
        if rebuild:
            shutil.rmtree(out / 'a' / code, ignore_errors=True)
        for ver in tr['versions']:
            mpath = ROOT / ver['manifest']
            dest = out / 'm' / f"{tr['id']}.{ver['revision']}.json"
            if rebuild:
                dm = desk_manifest(json.loads(mpath.read_text()), mpath, out, code, cache)
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_text(json.dumps(dm, separators=(',', ':')))
                print(tr['id'], len(list((out / 'a' / code).glob('*.ogg'))), 'files', flush=True)
            ver['manifest'] = f"m/{tr['id']}.{ver['revision']}.json"
    shutil.rmtree(out / 's', ignore_errors=True)  # SFX samples left over from the Music Desk
    engine = '\n'.join(module(p) for p in ['music/digest.mjs', 'music/config.mjs', 'music/engine.mjs', 'music/session.mjs'])
    page = (DESK / 'desk.template.html').read_text(encoding='utf-8')
    page = page.replace('/*ENGINE*/', engine).replace('/*CATALOG*/', json.dumps(cat))
    (DESK / 'index.html').write_text(page, encoding='utf-8')
    files = sorted(str(p.relative_to(out)) for p in out.rglob('*') if p.is_file() and p.suffix in ('.ogg', '.json'))
    (ROOT / '.venv/desk-list.json').write_text(json.dumps(files))
    size = sum((out / f).stat().st_size for f in files)
    print(f'page {len(page) / 1024:.0f} KB; {len(files)} files, {size / 1048576:.1f} MiB in {out}')


if __name__ == '__main__':
    main()
