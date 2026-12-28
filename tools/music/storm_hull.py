#!/usr/bin/env python3
"""A gun as long as a truck, bolted to thousands of tons. through() turns a shot that cracks like a rifle into one that you hear through the ship: the crack goes, a deep blow runs through the frame, the breech
falls back, and the metal of the maker rings on. judge() says how much a sound is like a rifle: 0 a ship, 1 a rifle.

  python3 tools/music/storm_hull.py DIR [--limit .52,.67]      every sound in DIR (storm_game.py), worst first; ends with an error when one is nearer to a rifle than to the great railgun
  that the Maintainer picked (.09, and .39 from a laptop; the limits are half way)

The Maintainer (2026-12-28): "some of it sounds like rifles firing in a trench ... it doesn't sound like a starship firing it sounds like an infantryman shooting an ar15."
The rifle here is computed (a muzzle blast of half a millisecond, the crack of the bullet, the slap of a trench), not a recording.
"""
import argparse
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from storm_kit import N, SR, T, Panel, blast, db, haystack, hi, lo, noise, nwave, slow, st, steepen, tint
from storm_arms import FACTIONS
from westerlund_storm import kweight, load, struck

# the hull of each maker: plate in metres, how thick, how long it rings (s at 300 Hz), lowest and highest tone, tilt, number of tones
STEEL = {
    'std': (4.2, 2.4, .060, 1.0, 45, 900, -.25, 60), 'exu': (6.0, 3.6, .075, 1.7, 38, 800, -.35, 90), 'jsn': (3.0, 2.2, .120, .8, 40, 460, -.5, 40), 'spc': (4.6, 1.5, .034, 1.9, 60, 1300, -.05, 34),
    'nmb': (2.6, 1.9, .050, 1.2, 70, 1100, -.05, 40), 'uic': (1.8, 1.2, .045, 2.2, 110, 1300, .05, 12), 'gfd': (1.9, 1.7, .055, 3.0, 60, 1200, -.1, 60), 'mma': (3.4, 2.6, .050, .45, 42, 700, -.3, 80),
    'cng': (1.6, 1.1, .050, .7, 90, 1200, .0, 24), 'asi': (3.8, 3.0, .110, .9, 30, 420, -.4, 26), 'xft': (5.0, 1.1, .040, 1.6, 50, 1000, -.1, 18),
}

GOES_ON = ('cut', 'breath', 'creep', 'load', 'flare', 'strain')  # no blow at all: these climb or last, and the page cuts them off
# how long the pressure of one blow lasts, against the plain gun: a short one knocks high, a long one low
LONG = {'std': 1, 'exu': 1.3, 'jsn': 1.7, 'spc': .85, 'nmb': .55, 'uic': .40, 'gfd': .75, 'mma': .90, 'cng': .48, 'asi': 1.15, 'xft': .65}


# ================================================================ how much is it like a rifle?
def rifle(seed=1, gap=.09, count=1):
    r = np.random.default_rng(seed); n = N(.8 + count * gap); y = np.zeros(n)
    for s in range(count):
        one = np.zeros(N(.4)); b = blast(.5 * r.uniform(.9, 1.1), .02); one[:len(b)] += b; w = nwave(.25); one[:len(w)] += .7 * w; a = N(.02 + s * gap); k = len(one)
        for d, g in ((.0035, -5), (.009, -7), (.017, -9), (.031, -12), (.052, -15), (.085, -19)): j = N(d * r.uniform(.9, 1.1)); one[j:] += db(g) * lo(one, 6500)[:k - j] * r.choice((-1, 1))
        one += .035 * hi(lo(r.standard_normal(k), 3500, 1), 300, 1) * np.exp(-T(k) / .08); y[a:a + k] += one[:n - a]
    return np.stack([y, y]) / np.abs(y).max()


def onsets(x, least=.30):
    """Where a blow begins, in samples. No two closer than 25 ms."""
    e = np.sqrt(np.maximum(0, uniform_filter1d((hi(x, 300, 1) ** 2).mean(axis=0), N(.003)))); h = N(.002); e = e[::h]; d = e[3:] - e[:-3]; out = []
    for i in np.flatnonzero(d > least * d.max()):
        if not out or (i - out[-1]) * h > N(.025): out.append(i)
        elif d[i] > d[out[-1]]: out[-1] = i
    return [max(0, (i - 2) * h) for i in out]


def signs(x, a):
    """body: under 120 Hz against 1 to 5 kHz (dB). crack: how far the first 16 ms over 1 kHz stand out against 30 to 90 ms later (dB). share: of the loudness of the first 60 ms that lies over 1 kHz (%). metal: what sounds
    120 to 320 ms later under 1.2 kHz (dB under the blow). centre: Hz of the first 60 ms, as the ear weighs it."""
    m = N(.4); s = x[:, a:a + m].mean(axis=0); s = np.pad(s, (0, m - len(s))); f = np.fft.rfftfreq(m, 1 / SR); P = np.abs(np.fft.rfft(s)) ** 2; k = kweight(np.stack([s, s]))[0]; q = np.abs(np.fft.rfft(k[:N(.06)], m)) ** 2; top = hi(s, 1000, 2) ** 2; low = lo(k, 1200, 2) ** 2; dif = lambda u, v: 10 * np.log10((u + 1e-14) / (v + 1e-14))
    return np.array([dif(P[f < 120].sum(), P[(f > 1000) & (f < 5000)].sum()), dif(uniform_filter1d(top, N(.0015))[:N(.016)].max(), top[N(.03):N(.09)].mean()), 100 * q[f > 1000].sum() / (q.sum() + 1e-14), dif(low[N(.12):N(.32)].mean(), (k ** 2)[:N(.03)].mean()), np.exp((np.log(np.maximum(f, 20)) * q).sum() / (q.sum() + 1e-14))])


def judge(x):
    """(0 … 1, blows, signs of the worst one). Something that goes on, like a beam or a motor, is no rifle, however bright it is: the loudness must lie in the first 45 ms."""
    on = onsets(x); power = np.array([(kweight(x[:, a:a + N(.05)]) ** 2).sum() for a in on]); on = [a for a, q in zip(on, power) if q > .12 * power.max() and a + N(.15) < x.shape[1]] or on[:1]; out = []; g = lambda v, a, b: float(np.clip((v - a) / (b - a), 0, 1))
    for a, b in zip(on, [*on[1:], on[-1] + SR]):
        body, crack, share, metal, centre = v = signs(x, a); k = kweight(x[:, a:a + N(.35)]) ** 2; n = int(np.clip(b - a, N(.07), N(.30))); first = k[:, :N(.045)].sum() / (k[:, :n].sum() + 1e-14); out.append((g(first, .25, .60) * np.mean([g(-body, -14, 6), g(crack, 10, 26), g(share, 10, 60), g(-metal, 8, 26), g(np.log2(centre), 7.9, 10.3)]), v))
    return float(np.percentile([s for s, _ in out], 75)), len(on), max(out, key=lambda q: q[0])[1]


def both(x): a = judge(x); return a[0], judge(hi(x, 180, 4))[0], a[1], a[2]  # full, and from a laptop, which has nothing under 180 Hz


# ================================================================ the cure
def mass(r, who, k):
    """The deep blow of one shot in the frame. k: size of the gun, .5 to 2.1. The middle (130 to 500 Hz) carries it, so that a small speaker has it too."""
    n = N(.30 + .25 * k); y = np.zeros(n); v = LONG[who]; q = k ** .5
    for ms, g, cut in ((3.4 * q * v, 0, 900), (7.5 * q * v, 1, 420), (17 * q * v, -5, 150)): b = lo(blast(ms * r.uniform(.88, 1.14), min(.30, ms * .012), 1.1, .0012 * q), min(1300, cut / q ** .4 / v ** .8), 1); m = min(n, len(b)); y[:m] += db(g) * b[:m] / np.abs(b).max()
    return y


def voice(x, who, k, much=2.3):
    """The maker's own colour (storm_arms.py), stronger: it is the hull that speaks now, and two hulls are never the same."""
    f = FACTIONS[who]
    if not f['voice']: return x
    hz, g = np.array(f['voice']).T; g = np.where(hz < 200, np.minimum(g, 0), g)  # a colour, not a bass that small speakers lose
    hz = hz / k ** .25; m = x.shape[1]; q = np.fft.rfftfreq(m, 1 / SR); return np.fft.irfft(np.fft.rfft(x) * db(much * np.interp(np.log(np.maximum(q, 20)), np.log(hz), g)), m)


def through(x, r, who='exu', k=1.0, crack=-16, blow=-1.0, ring=-2.5, back=-9.0, least=.30, top=1000):
    """x: a sound. crack: dB on what lies over `top` in the first 25 ms of each blow. blow, ring, back: levels of the frame, of the metal and of the breech that falls back, in dB against the sound."""
    n = x.shape[1]; on = onsets(x, least); a = lo(x, top, 2); b = x - a; g = np.zeros(n)
    for i in on: g[max(0, i - N(.002)):i + N(.022)] = 1
    g = uniform_filter1d(maximum_filter1d(g, N(.002)), N(.006)); y = a + b * db(crack * g); e = np.sqrt((kweight(x) ** 2).mean(axis=0)); size = [e[i:i + N(.03)].mean() for i in on]; most = max(size); frame = np.zeros((2, n + N(5))); metal = np.zeros((2, n + N(5))); lx, ly, h, t60, low, high, tilt, modes = STEEL[who]; dense = len(on) > 6
    plates = [Panel(r, lx * k ** .35 * r.uniform(.9, 1.1), ly * k ** .35 * r.uniform(.9, 1.1), h * k ** .2, t60 * k ** .3, modes, high / k ** .25, tilt, low / k ** .3) for _ in range(2)]; hits = [[struck(r, p, 2.2 * k ** .4) for p in plates] for _ in range(4 if dense else 2)]
    for c, (i, s) in enumerate(zip(on, size)):
        v = (s / most) ** .7 * db(r.normal(0, 1.6)) * (.62 if dense else 1); m = mass(r, who, k); pan = r.uniform(-.15, .15); frame[:, i:i + len(m)] += v * m * np.array([[1 - pan], [1 + pan]]); p = hits[r.integers(len(hits))][c % 2]; j = min(p.shape[1], frame.shape[1] - i); metal[:, i:i + j] += v * p[:, :j] * db(r.normal(0, 2))
        if not dense or c == len(on) - 1:  # the breech falls back
            w = i + N((.13 + .05 * k) * r.uniform(.9, 1.15)); q = struck(r, Panel(r, 1.5 * k ** .4, .9 * k ** .4, .06, .16, 60, 900, -.35, 80), 4)[:, :N(.4)]; q = lo(q, 900, 1); j = min(q.shape[1], metal.shape[1] - w); z = np.zeros_like(metal); z[:, w:w + j] = q[:, :j]; peak = np.abs(q).max(); y = np.pad(y, ((0, 0), (0, max(0, w + j - y.shape[1])))); y[:, w:w + j] += z[:, w:w + j] / peak * v * db(back) * np.abs(x).max()
    frame, metal = voice(frame, who, k), voice(metal, who, k); y = y[:, :n]; lev = lambda z: np.sqrt(np.maximum(0, uniform_filter1d((kweight(z) ** 2).mean(axis=0), N(.05), mode='constant')).max()) + 1e-12; ref = lev(x); y = y + frame[:, :n] * db(blow) * ref / lev(frame) + metal[:, :n] * db(ring) * ref / lev(metal)
    return y


def charge(r, secs, k, who='exu'):
    """The rails fill: a hum that climbs and a relay that closes. It ends when the gun speaks."""
    n = N(secs); u = T(n) / secs; f = (48 + 90 * u ** 1.6) / k ** .25; ph = 2 * np.pi * np.cumsum(f * (1 + .01 * slow(r, n, 20))) / SR; hum = sum(np.sin(q * ph + q * q) / q ** .9 for q in range(1, 12)) * u ** 1.8 * (1 + .25 * slow(r, n, 45)); air = tint(noise(r, n, .8), lambda q, s: haystack(q, 220 + 700 * (s / secs) ** 2, 1, .8)) * u ** 2.6; y = st(hum) / np.abs(hum).max() + .5 * air / np.abs(air).max(); return y * np.minimum(1, (secs - T(n)) / .004)


def discharge(r, k):
    """What is left in the rails goes to ground: a torn growl, no hiss."""
    n = N(.10 + .10 * k); x = steepen(tint(noise(r, n, .6), lambda q, s: haystack(q, 260 / k ** .3 + 620 / k ** .3 * np.exp(-s / .03), 1.0, .7)) * (1 + .5 * np.sign(np.sin(2 * np.pi * 120 * T(n)))), 16) * np.minimum(1, T(n) / .003) * np.exp(-T(n) / (.030 + .030 * k)); return x / np.abs(x).max()


def job(p): x = load(p); return p.stem, *both(x)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0]); ap.add_argument('dir'); ap.add_argument('--limit', default='.52,.67'); ap.add_argument('--show', type=int, default=20); a = ap.parse_args(); full, small = map(float, a.limit.split(',')); by = {}
    for n, x in (('one rifle', rifle()), ('five shots', rifle(2, .09, 5))): print(n, '%.2f, laptop %.2f' % both(x)[:2])
    with ProcessPoolExecutor(4) as ex:
        for q in ex.map(job, [p for p in sorted(Path(a.dir).glob('*.mp3')) if not p.stem.startswith('music') and p.stem.rsplit('-', 1)[0] not in GOES_ON]): by.setdefault(q[0].rsplit('-', 1)[0], []).append(q)
    rows = sorted(((max(np.mean([q[1] for q in v]) / full, np.mean([q[2] for q in v]) / small), k, v) for k, v in by.items()), reverse=True); print('name, full, laptop | body dB, crack dB, over 1 kHz %, metal dB, centre Hz')
    for s, k, v in rows[:a.show]: print(f"{'OVER' if s > 1 else 'ok  '} {k:<18}{np.mean([q[1] for q in v]):.2f} {np.mean([q[2] for q in v]):.2f} | " + ' '.join('%5.0f' % z for z in v[0][4]))
    over = [k for s, k, _ in rows if s > 1]; print(len(by), 'sounds,', len(over), 'over the limit', *over); sys.exit(bool(over))


if __name__ == '__main__':
    main()
