#!/usr/bin/env python3
"""Can a listener tell the makers' guns apart in the noise of a fight? A template from the first take of each maker, tested with the second take, on full speakers and on a phone.

  python3 tools/music/storm_tell.py DIR FIGHT.mp3 [--noise -10] [--fall]      --fall: not the guns but what is hit (storm_fall.py). DIR: storm_game.py; FIGHT: a recording of a whole fight; --noise: its loudness, where every gun has -16 LUFS

between: mean distance of two makers (dB, as they stand out of the fight). closest: the two that are most alike. right: how often the maker is named right, of ten (chance: 10 %).
It is a measure, no ear: use it to compare two versions, not to call one good.
"""
import argparse
import json
from concurrent.futures import ProcessPoolExecutor
from functools import partial
from itertools import combinations
from pathlib import Path
import numpy as np
from storm_arms import CATS, FACTIONS
from storm_hull import phone
from storm_kit import N, SR, db
from westerlund_storm import kweight, load, loud

NAMED = {'rail-exu-M': 'slug-exu', 'rail-exu-L': 'siege-exu', 'missiles-exu-M': 'missile-exu', 'beam-exu-M': 'beam-exu', 'beam-exu-L': 'great-exu', 'beam-cng-S': 'beam-cng', 'beam-cng-M': 'heavy-cng'}
TEN = [w for w in FACTIONS if w != 'std']
BANDS = 100 * 2 ** np.arange(0, 7.34, .5)
PARTS = (0, .03, .07, .13, .22, .35, .52, .75, 1.05, 1.45, 2.0)  # s
LONG = 2.4


def power(x):
    """What the ear gets, for each 10 ms and each half octave."""
    k = kweight(x).mean(axis=0); w = N(.04); k = np.pad(k, (0, max(0, N(LONG) - len(k))))[:N(LONG)]; f = np.fft.rfftfreq(w, 1 / SR); at = np.arange(0, len(k) - w, N(.01)); P = np.abs(np.fft.rfft(k[at[:, None] + np.arange(w)] * np.hanning(w))) ** 2
    return np.stack([P[:, (f >= a) & (f < a * 2 ** .5)].sum(axis=1) for a in BANDS], axis=1)


def picture(P, floor):
    """How far each band stands out in each part, and the rhythm of the whole."""
    t = np.arange(len(P)) * .01; v = 10 * np.log10(1 + np.stack([P[(t >= a) & (t < b)].mean(axis=0) for a, b in zip(PARTS, PARTS[1:])]) / floor); e = np.log(P[:100].sum(axis=1) + floor.sum()); m = np.abs(np.fft.rfft((e - e.mean()) * np.hanning(100)))[2:42]; return v, np.log(m.reshape(-1, 4).mean(axis=1) + .3)


def far(a, b): return np.sqrt(np.mean((a[0] - b[0]) ** 2)) + 2 * np.sqrt(np.mean((a[1] - b[1]) ** 2))


def heard(folder, key):
    name = NAMED.get(key[0], key[0]); x = load(Path(folder) / f'{name}-{key[1]}.mp3'); lead = json.loads((Path(folder) / 'sounds.json').read_text())['lead'].get(name, 0); x = (x * db(-16 - loud(x)))[:, max(0, N(lead) - N(.12)):]; return key, (power(x), power(phone(x)))


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0]); ap.add_argument('dir'); ap.add_argument('fight', type=Path); ap.add_argument('--noise', type=float, default=-10); ap.add_argument('--fall', action='store_true'); a = ap.parse_args(); r = np.random.default_rng(3); y = load(a.fight); y = y * db(a.noise - loud(y)); starts = r.uniform(2, y.shape[1] / SR - LONG - 1, 24)
    bits = [y[:, N(s):N(s) + N(LONG)] for s in starts]; sets = [k + '-{}' for k in ('shield', 'broken', 'hull', 'death')] if a.fall else [f'{c}-{{}}-{z}' for c in CATS for z in 'SML']; keys = [(q.format(w), k) for q in sets for w in TEN for k in (1, 2)]
    with ProcessPoolExecutor(4) as ex: P = dict(ex.map(partial(heard, a.dir), keys))
    for i, where in enumerate(('full speakers', 'phone')):
        noise = [power(phone(b) if i else b) for b in bits]; floor = np.mean([n.mean(axis=0) for n in noise], axis=0); rows = []
        for c in sets:
            A, B = ({w: P[c.format(w), k][i] for w in TEN} for k in (1, 2)); pa, pb = ({w: picture(q, floor) for w, q in o.items()} for o in (A, B)); D = {(u, v): (far(pa[u], pb[v]) + far(pb[u], pa[v])) / 2 for u, v in combinations(TEN, 2)}; near = min(D, key=D.get); right = np.mean([min(TEN, key=lambda u: far((10 * np.log10(1 + 10 ** (pa[u][0] / 10)), pa[u][1]), q)) == w for n in noise for w in TEN for q in [picture(B[w] + n, floor)]])
            rows.append((np.mean(list(D.values())), D[near], right)); print(f'  {c}: between {rows[-1][0]:.1f}, closest {D[near]:.1f} {near[0]} {near[1]}, right {100 * right:.0f} %')
        m = np.mean(rows, axis=0); print(f'{where}: between {m[0]:.2f}, closest {m[1]:.2f}, right {100 * m[2]:.0f} %')


if __name__ == '__main__':
    main()
