#!/usr/bin/env python3
"""Originality check: compare our hook/answer lines against a reference melody line, in any key.

  python3 tools/music/originality.py REF_MELODY.json SONG [--lines hook,answer]
  python3 tools/music/originality.py perihelion SONG     (reference = each of Perihelion's five lines; worst result shown)

REF_MELODY.json = {"events": [[sixteenth_index, midi], ...]} extracted from a reference recording (kept out of the
repo; the reference audio is never committed). Checks, per 2-bar window (32 sixteenths):
  - pitch: longest run of identical consecutive intervals (transposition-invariant) shared with the reference
  - rhythm: Jaccard similarity of onset positions against every reference 2-bar window
  - both: windows where an interval run >= 4 AND rhythm >= 0.7 coincide
A calibration baseline compares the reference against 300 random diatonic lines with our note density, so a
score can be read against chance. FAIL if any window shares >= 6 consecutive intervals, or both >= 4 intervals
and >= 0.8 rhythm similarity.
"""
import argparse, json, sys
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parent))


def windows(events, size=32):
    w = {}
    for st, m in events:
        w.setdefault(st // size, []).append((st % size, m))
    return [sorted(v) for v in w.values() if len(v) >= 3]


def intervals(win):
    ms = [m for _, m in win]
    return [b - a for a, b in zip(ms, ms[1:])]


def longest_common_run(a, b):
    best = 0
    if not a or not b:
        return 0
    prev = [0] * (len(b) + 1)
    for i in range(1, len(a) + 1):
        cur = [0] * (len(b) + 1)
        for j in range(1, len(b) + 1):
            if a[i - 1] == b[j - 1]:
                cur[j] = prev[j - 1] + 1
                best = max(best, cur[j])
        prev = cur
    return best


def jaccard(a, b):
    a, b = set(a), set(b)
    return len(a & b) / max(1, len(a | b))


def compare(ours, ref):
    rw = windows(ref)
    ref_iv = [intervals(w) for w in rw]
    ref_on = [[s for s, _ in w] for w in rw]
    flat_ref = [x for iv in ref_iv for x in iv]
    rows = []
    for w in windows(ours):
        iv, on = intervals(w), [s for s, _ in w]
        run = longest_common_run(iv, flat_ref)
        sims = [jaccard(on, r) for r in ref_on]
        k = int(np.argmax(sims))
        both = max((longest_common_run(iv, ref_iv[j]) if sims[j] >= .7 else 0) for j in range(len(rw)))
        rows.append(dict(notes=len(w), run=run, rhythm=round(max(sims), 2), both=both, iv=iv))
    return rows


def baseline(ref, density, n=300, seed=1):
    rng = np.random.default_rng(seed)
    scale = [0, 2, 3, 5, 7, 8, 10]
    runs, rhy = [], []
    for _ in range(n):
        ev, m = [], 69
        steps = sorted(rng.choice(32, size=max(3, density), replace=False))
        for s in steps:
            m = 57 + 12 * int(rng.integers(1, 3)) + scale[int(rng.integers(0, 7))]
            ev.append((int(s), m))
        r = compare(ev, ref)[0]
        runs.append(r['run'])
        rhy.append(r['rhythm'])
    return np.percentile(runs, [50, 95]), np.percentile(rhy, [50, 95])


def main():
    a = argparse.ArgumentParser()
    a.add_argument('ref')
    a.add_argument('song')
    a.add_argument('--lines', default='')
    a = a.parse_args()
    import claude_tracks as T
    if a.ref == 'perihelion':
        refs = [[(int(round(b * 4)), int(m)) for b, m, *_ in v] for v in T.ORIGINALITY_LINES['perihelion']().values()]
    else:
        refs = [[tuple(e) for e in json.load(open(a.ref))['events']]]
    lines = T.originality_lines()[a.song]()
    fail = False
    for name in (a.lines.split(',') if a.lines else lines):
        ev = [(int(round(b * 4)), int(m)) for b, m, *_ in lines[name]]
        ref, rows = max(((r, compare(ev, r)) for r in refs), key=lambda p: max(x['run'] for x in p[1]))
        dens = int(np.median([r['notes'] for r in rows]))
        (r50, r95), (h50, h95) = baseline(ref, dens)
        mr, mh, mb = max(r['run'] for r in rows), max(r['rhythm'] for r in rows), max(r['both'] for r in rows)
        bad = [r for r in rows if r['run'] >= 6 or (r['both'] >= 4 and r['rhythm'] >= .8)]
        fail |= bool(bad)
        top = max(rows, key=lambda r: r['run'])
        print(f"  longest-run window intervals {top['iv']}")
        print(f"{a.song}/{name}: {len(rows)} two-bar windows | longest shared interval run {mr} (random lines: median {r50:.0f}, 95th {r95:.0f}) | "
              f"best rhythm match {mh:.2f} (random: median {h50:.2f}, 95th {h95:.2f}) | pitch+rhythm coincidence {mb} | {'FAIL' if bad else 'PASS'}")
    sys.exit(1 if fail else 0)


if __name__ == '__main__':
    main()
