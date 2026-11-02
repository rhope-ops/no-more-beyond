#!/usr/bin/env python3
"""Mix check: decode a manifest's Opus sections, apply its layer curves at given game states, report loudness,
peak and five-band spectral balance per state (and optionally against a reference recording).

  python3 tools/music/mixcheck.py data/music/perihelion.claude-r1.json [--ref REF.mp3] [--wav OUT_DIR]

States mirror the game: quiet start, mid run, peak (aggression 1, all unlocks), low health, cards (quiet bed),
chrono aiming. Uses the same targetsFor() rules as the game via a small Python port (checked against config.mjs).
"""
import argparse, json, subprocess, sys
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
BANDS = {'sub': (20, 60), 'bass': (60, 250), 'lowmid': (250, 1000), 'mid': (1000, 4000), 'high': (4000, 11000)}
STATES = {
    'start (0:20, calm)': dict(mode='running', aggression=.05, seconds=20, mods={}),
    'mid (4:00, aggr .5)': dict(mode='running', aggression=.5, seconds=240, mods={}),
    'peak (10:00, aggr 1, kills)': dict(mode='running', aggression=1, seconds=600, mods={'kills': 1}),
    'low health (aggr .6)': dict(mode='running', aggression=.6, seconds=300, mods={'health': .15}),
    'elites + chrono': dict(mode='chrono', aggression=.6, seconds=300, mods={'elites': .75, 'chrono': 1}),
    'cards (bed)': dict(mode='cards', aggression=.6, seconds=300, mods={}),
}


BOSS_STATES = {
    'approach (needle rising)': dict(mode='emergence', aggression=.6, seconds=900, mods={'boss-approach': .6}, sections=[0]),
    'fight start': dict(mode='running', aggression=.6, seconds=905, mods={'boss-time': .05}, sections='fight'),
    'third warning, half damage': dict(mode='running', aggression=.6, seconds=990, mods={'boss-time': .55, 'boss-health': .5}, sections='fight'),
    'SUPERCRITICAL, shield down': dict(mode='running', aggression=.6, seconds=1040, mods={'boss-time': .9, 'boss-health': .8, 'boss-vulnerable': 1}, sections='fight'),
    'victory': dict(mode='running', aggression=.6, seconds=1050, mods={'boss-time': .9, 'boss-health': 1, 'boss-defeat': 1}, sections='fight'),
}


def curve(c, x):
    if x <= c[0][0]:
        return c[0][1]
    for (a0, a1), (b0, b1) in zip(c, c[1:]):
        if x <= b0:
            return a1 + (b1 - a1) * (x - a0) / (b0 - a0)
    return c[-1][1]


def target(layer, st):
    r = layer['rules']
    g = 10 ** (layer['gainDb'] / 20) * r['modes'][st['mode']] * curve(r['aggression'], st['aggression']) * curve(r['progress'], st['seconds'])
    for name, m in (r.get('modifiers') or {}).items():
        g *= curve(m['curve'], st['mods'].get(name, m['defaultInput']))
    return g if layer['enabled'] else 0


def decode(path, channels):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-f', 'f32le', '-ac', '2', '-ar', '44100', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).T


def take_for(entry, seconds):
    if 'variants' not in entry:
        return entry
    ok = [v for v in entry['variants'] if v.get('minSeconds', 0) <= seconds]
    return max(ok, key=lambda v: v.get('minSeconds', 0))  # newest unlocked take


def bands(x):
    m = x.mean(axis=0)
    spec = np.abs(np.fft.rfft(m * np.hanning(len(m)))) ** 2
    f = np.fft.rfftfreq(len(m), 1 / 44100)
    return {k: 10 * np.log10(spec[(f >= a) & (f < b)].mean() + 1e-20) for k, (a, b) in BANDS.items()}


def lufs_ish(x):
    return 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-12)


def main():
    a = argparse.ArgumentParser()
    a.add_argument('manifest')
    a.add_argument('--ref')
    a.add_argument('--wav')
    a.add_argument('--boss', action='store_true')
    a = a.parse_args()
    t = json.load(open(a.manifest))
    base = (Path(a.manifest).parent / t['assetBase']).resolve()
    cache = {}
    rows = []
    states = BOSS_STATES if a.boss else STATES
    for name, st in states.items():
        mix = None
        secs = st.get('sections')
        for i, s in enumerate(t['sections']):
            if secs == 'fight' and i < t.get('loopFrom', 0) or isinstance(secs, list) and i not in secs:
                continue
            sec = None
            for l in t['layers']:
                g = target(l, st)
                if g <= 1e-4:
                    continue
                f = take_for(s['assets'][l['id']], st['seconds'])['file']
                if f not in cache:
                    cache[f] = decode(base / f, l['channels'])
                x = cache[f][:, : s['endFrame'] - s['startFrame']] * g
                sec = x if sec is None else sec[:, : x.shape[1]] + x
            mix = sec if mix is None else np.concatenate([mix, sec], axis=1)
        mix *= 0.75  # engine master level
        rows.append((name, lufs_ish(mix), float(np.abs(mix).max()), bands(mix)))
        if a.wav:
            import soundfile as sf
            Path(a.wav).mkdir(parents=True, exist_ok=True)
            sf.write(Path(a.wav) / (name.split(' (')[0].replace(' ', '-') + '.wav'), mix.T, 44100)
    if a.ref:
        import librosa
        y, _ = librosa.load(a.ref, sr=44100, mono=False)
        y = y[:, 40 * 44100: 66 * 44100]
        rows.append(('REFERENCE 0:40-1:06', lufs_ish(y), float(np.abs(y).max()), bands(y)))
    print(f"{'state':30s} {'RMS dB':>7s} {'peak':>6s}  " + ' '.join(f'{k:>7s}' for k in BANDS) + '   (bands relative to mid)')
    for name, l, p, b in rows:
        print(f'{name:30s} {l:7.1f} {p:6.2f}  ' + ' '.join(f'{b[k] - b["mid"]:7.1f}' for k in BANDS))


if __name__ == '__main__':
    main()
