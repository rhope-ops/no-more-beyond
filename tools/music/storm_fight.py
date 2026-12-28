#!/usr/bin/env python3
"""The eighth moment of the storm set: one fight of 40 seconds, with music that makes room.

  python3 tools/music/storm_fight.py --out DIR --music FILE.mp3 [--today DIR_OF_HEAVY_FILES]

Writes DIR/fight.A.mp3 (film: you see it from outside), fight.B.mp3 (the same fight through your own hull), fight.C.mp3 (A without music) and, with --today,
fight.today.mp3 and <moment>.today.mp3: the same events with the sounds that the sandbox plays now, one sound for a salvo, as it does.
DIR_OF_HEAVY_FILES comes from westerlund_heavy.py --out.

The fight, in seconds: 1 your missiles, 5.6 your cannon, 8.6 rounds rain on you, 12.4 your railgun, 15.2 their shield breaks, 15.8 your beam, 19.4 armour hail and
your cannon, 24.6 short bursts, 27 a heavy hit, 28.6 nothing, 30.4 the great shot, 31.6 the enemy pops, breaks at 33.5, and thunder rolls to the end.
Mix: no compressor on the sum. A large blow pushes the others and the music down 100 ms before it, by a known amount, and lets them back slowly.
"""
import argparse
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
import westerlund_storm as S
from storm_kit import N, T, Panel, blast, bounce, bp, db, far, groan, haystack, hi, lo, noise, place, roll, slow, st, tint
from westerlund_storm import edge, fire, loud, make, slab, struck, tame, write

DUR, REF = 40.0, -14.0
# name: (moment, version, take), levels are dB against REF (loudest 400 ms)
FILM = [(1.0, 'missiles', 'A', 0, -3, 0, 0), (4.4, 'pops', '', 0, -11, .5, 1.2), (5.6, 'gun', 'A', 0, -1, -.1, 0), (8.1, 'gun', 'B', 0, -9, .5, .5), (8.6, 'hull', 'A', 0, -4, 0, 0), (12.3, 'rail', 'A', 0, 2, 0, 0), (12.0, 'shield', 'B', 0, -8, .45, .35),
        (15.8, 'beam', 'A', 0, -4, -.1, 0), (19.2, 'hull', 'B', 0, -3, 0, 0), (21.0, 'gun', 'A', 1, -1, .1, 0), (23.2, 'missiles', 'B', 1, -10, .6, .6), (24.6, 'short', '', 0, -2, -.3, 0), (27.0, 'slam', '', 0, 2, 0, 0), (29.05, 'rail', 'C', 0, 3, 0, 0), (31.6, 'death', 'A', 0, 5, .1, 0)]
HULL = [(1.0, 'missiles', 'B', 0, -5, 0, 1), (4.4, 'pops', '', 0, -19, .3, 2), (5.6, 'gun', 'C', 0, -2, 0, 1), (8.6, 'hull', 'A', 1, 0, 0, 0), (11.45, 'rail', 'B', 0, 2, 0, 1), (12.0, 'shield', 'C', 0, -13, .3, 2), (15.8, 'beam', 'C', 0, -4, 0, 1),
        (19.2, 'hull', 'C', 0, 0, 0, 0), (21.0, 'gun', 'C', 1, -3, 0, 1), (24.6, 'short', '', 0, -5, -.2, 1), (27.0, 'slam', '', 0, 3, 0, 0), (29.05, 'rail', 'C', 0, 3, 0, 1), (31.7, 'death', 'C', 0, 5, 0, 0)]
BLOWS = [(12.42, 7, .5, 'rail'), (15.21, 4, .3, 'shield'), (17.35, 5, .3, 'beam'), (27.0, 8, .5, 'slam'), (30.4, 10, .8, 'rail'), (33.5, 12, 2.6, 'death')]  # second, how far the rest goes down (dB), how long, whose blow it is: that sound stays up


def extra(name):
    r = np.random.default_rng(S.zlib.crc32(f'storm.fight.{name}'.encode()))
    if name == 'pops':  # your missiles arrive, far away
        y = np.zeros((2, N(3.5)))
        for i in range(9): t = .1 + .11 * i + r.uniform(0, .08); place(y, bounce(r, lo(blast(14, .3, 1.0), 900, 1), (.01, .03, .06), 900), N(t), r.uniform(.5, 1), r.uniform(-.4, .4)); place(y, fire(r, 1.2, .2, 500, 90) * .12, N(t), 1, 0)
        q = roll(r, y, 3, .1, 700, 140, swell=.7); y = np.pad(y, ((0, 0), (0, q.shape[1] - y.shape[1]))); return y + .8 * q * np.abs(y).max() / np.abs(q).max()
    if name == 'short':  # point defence: three short bursts, faster and lighter than the cannon
        m = S.Mix('fight.short', 3.6)
        for a, d in ((0, .34), (.62, .22), (1.05, .55)):
            t = S.when(d, 84, .05, 40, .02, m.r); bank = [S.shell(m.r, 1.2, 4.2, 2.2, chest=.7) for _ in range(12)]; m.hit('rounds', S.burst(m.r, d + .3, t, bank), 0, a); m.bed('scream', S.scream(m.r, N(d + .1), t, ((0, 1.2), (d, 1.5)), 20), 0, a); m.hit('weight', lo(S.burst(m.r, d + .3, t, [blast(9, .05, 1.6, .001)], .3), 190, 1), -5, a)
        m.far(-6, 2.6, wait=.07, top=2400, end=260, lumps=5); m.deep('weight'); return m.out()
    m = S.Mix('fight.slam', 3.6); q = m.r  # one heavy slug in your own armour
    m.hit('blow', bounce(q, blast(10, .14, 1.2), (.003, .008, .019), 5200), 1); m.hit('blow', bounce(q, blast(.8, .02), (.001, .003), 9000), -1); m.bed('blow', edge(q, 40, 500, 12000, 18), 1); m.hit('weight', lo(blast(48, .7, .8, .003), 100, 1), 3); m.hit('steel', struck(q, slab(q, 1, 1.6), 1.2), -1, .002)
    m.hit('steel', hi(struck(q, Panel(q, 3, 1.6, .014, .8, 300, 7000, 0, 160), .5), 170, 1), -5, .001); m.bed('steel', groan(q, 2.2, ((0, 70), (.4, 38), (2.2, 22)), .06) * np.exp(-T(N(2.2)) / .8), -5, .1); m.bed('fire', fire(q, 1.6, .3, 1300, 110), 0); m.far(-10, 3, wait=.06, top=1300, end=150); m.deep('weight', 'steel'); return m.out()


def sound(a):
    name, v, take = a; x = make(name, v, take=take) if v else extra(name); return x * db(REF - loud(x))


def through(r, x):
    """Your own ship brings it to your ear: the frame takes the top, a big plate answers, the room is small."""
    from scipy.signal import fftconvolve
    p = slab(r, .8, .35); y = lo(st(x), 1500, 1); w = np.stack([fftconvolve(v, p.struck())[:x.shape[1]] for v in y]); y = y + .5 * w * np.abs(y).max() / (np.abs(w).max() + 1e-9); return S.cabin(r, y, .3, -12)[:, :x.shape[1]]


def mix(events, lib, inside=False):
    r = np.random.default_rng(40 + inside); out = np.zeros((2, N(DUR) + N(8)))
    for t, name, v, take, g, pan, km in events:
        x = lib[name, v, take]
        if inside: x = through(r, x) if km == 1 else lo(st(x), 500, 2) if km == 2 else x
        elif km: x = far(x, km)
        x = x * db(REF + g - loud(x)) if km else x * db(g); room = gain(out.shape[1], 1.0 if km else .6, [b for b in BLOWS if b[3] != name]); k = N(t); x = x[:, :out.shape[1] - k]; place(out, x * room[k:k + x.shape[1]], k, 1, pan)
    n = out.shape[1]; own = lo(noise(r, n, .5), 70, 3); own = own / own.std() * .016 + .009 * (lambda z: z / z.std())(tint(noise(r, n, .8), lambda q, s: haystack(q, 160, 1.4, 1.1)) * np.exp(.25 * slow(r, n, .7)))
    still = np.interp(T(n), (0, .8, 28.0, 28.8, 30.3, 30.6, 33, 40), (0, 1, 1, .25, .15, 1, .6, .3)); return out + own * still * gain(n) * (1.6 if inside else 1)


def gain(n, most=1.0, blows=BLOWS):
    g = np.zeros(n); t = T(n)
    for s, d, hold, _ in blows: g = np.minimum(g, np.interp(t, (s - .10, s - .01, s + hold, s + hold + .8), (0, -d * most, -d * most, 0)))
    return db(g)


def with_music(y, m):
    """The music lies 5 dB under the fight and steps back by what the fight has at 200 to 5,000 Hz, and for each large blow."""
    n = y.shape[1]; m = np.pad(m, ((0, 0), (0, max(0, n - m.shape[1]))))[:, :n]; m = m * db(-19.5 - loud(m)); e = np.sqrt(np.maximum(0, S.uniform_filter1d((bp(y, 200, 5000) ** 2).mean(axis=0), N(.25)))); step = 1 / (1 + (e / (np.percentile(e, 80) + 1e-9)) ** 2 * .55)
    return y + m * step * gain(n, .8)


# the sandbox today (duel-sound.js, sound-fight.js): one file for a salvo, never two of a kind at once
NOW = [(1.0, 'exucells', 1, 0), (2.4, 'exucells', 2, 0), (4.4, 'impact', 1, -11), (4.9, 'impact', 2, -11), (5.6, 'exurail', 1, 0), (6.1, 'exurail', 2, 0), (6.6, 'exurail', 1, 0), (7.1, 'exurail', 2, 0), (8.6, 'shield', 1, -4), (9.1, 'shield', 2, -4), (9.6, 'shield', 1, -4), (10.1, 'hull', 1, -4), (10.7, 'hull', 2, -4), (11.3, 'shield', 2, -4), (11.9, 'hull', 1, -4), (12.4, 'spine', 1, 2),
       (14.9, 'fall', 1, -8), (15.8, 'exubeam', 1, -2), (18.2, 'exubeam', 1, -2), (19.4, 'hull', 2, -3), (20.0, 'hull', 1, -3), (20.6, 'hull', 2, -3), (21.0, 'exurail', 1, 0), (21.5, 'exurail', 2, 0), (22.0, 'exurail', 1, 0), (22.6, 'hull', 1, -3), (23.4, 'hull', 2, -3), (24.0, 'cngbeam', 1, -10), (24.6, 'pd-hold', 1, -4), (27.0, 'impact', 1, 2), (30.4, 'spine', 1, 2), (31.8, 'impact', 2, -4), (32.5, 'tear', 1, -2), (33.5, 'death', 1, 2)]


NOW_ONE = {'gun': [(0, 'pd-hold', 1, 'B')], 'rail': [(0, 'spine', 1, 'B')], 'missiles': [(0, 'exucells', 1, 'B'), (1.4, 'exucells', 2, 'B')], 'beam': [(0, 'exubeam', 1, 'B')], 'death': [(0, 'death', 1, 'B')],
           'shield': [(.45 * i, 'shield', 1 + i % 2, 'B') for i in range(7)] + [(3.2, 'fall', 1, 'B')], 'hull': [(.6 * i, 'hull', 1 + i % 2, 'A') for i in range(9)]}


def today_one(folder, name):
    out = np.zeros((2, N(9)))
    for t, f, v, w in NOW_ONE[name]:
        x = S.load(Path(folder) / f'heavy-{f}.{w}.{v}.mp3'); x = x[:, :N(2.6)] if f == 'pd-hold' else x; place(out, x, N(t))
    e = np.flatnonzero(np.abs(out).max(axis=0) > 1e-3)[-1] + 1; return tame(out[:, :e], S.GOAL[name])[0]


def today(folder):
    out = np.zeros((2, N(DUR) + N(8)))
    for t, f, v, g in NOW:
        x = S.load(Path(folder) / f'heavy-{f}.B.{v}.mp3'); x = x[:, :N(2.6)] if f == 'pd-hold' else x; place(out, x * db(REF + g - loud(x)), N(t))
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0]); ap.add_argument('--out', required=True); ap.add_argument('--music', required=True); ap.add_argument('--today'); a = ap.parse_args()
    keys = sorted({(n, v, k) for e in (FILM, HULL) for _, n, v, k, *_ in e})
    with ProcessPoolExecutor(4) as ex: lib = dict(zip(keys, ex.map(sound, keys)))
    music = S.load(a.music); film, hull = mix(FILM, lib), mix(HULL, lib, True); done = {'A': with_music(film, music), 'B': with_music(hull, music), 'C': film}
    if a.today:
        done['today'] = today(a.today)
        for k in NOW_ONE: write(today_one(a.today, k), Path(a.out) / f'{k}.today.mp3')
    end = N(DUR + 1.5); fade = np.minimum(1, (end - np.arange(end)) / N(3.0)) ** 1.5
    for k, x in done.items(): x, down = tame(x[:, :end] * fade, -11.5); write(x, Path(a.out) / f'fight.{k}.mp3', 224); print(f'fight.{k}: highest peak {down:.1f} dB down')


if __name__ == '__main__':
    main()
