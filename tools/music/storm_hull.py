#!/usr/bin/env python3
"""A gun as long as a truck, bolted to thousands of tons. through() turns a shot that cracks like a rifle into one that you hear through the ship: the crack goes, a deep blow runs through the frame, the breech
falls back, and the metal of the maker rings on. judge() says how much a sound is like a rifle: 0 a ship, 1 a rifle.

  python3 tools/music/storm_hull.py DIR [--limit .52,.67,.75]      every sound in DIR (storm_game.py) by its worst take, worst first; ends with an error when one is nearer to a rifle than to the great railgun
  that the Maintainer picked (.09, .39 from a laptop, .55 from a phone; the limits are half way)

The Maintainer (2026-12-28): "some of it sounds like rifles firing in a trench ... it doesn't sound like a starship firing it sounds like an infantryman shooting an ar15."
The rifle here is computed (a muzzle blast of half a millisecond, the crack of the bullet, the slap of a trench), not a recording.
"""
import argparse
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from storm_kit import N, SR, T, Panel, blast, bp, bump, db, disperse, groan, haystack, hi, lo, noise, nwave, place, slow, st, steepen, tint
from storm_arms import FACTIONS
from westerlund_storm import kweight, load, struck

# the hull of each maker: plate in metres, how thick, how long it rings (s at 300 Hz), lowest and highest tone, tilt, number of tones
STEEL = {
    'std': (4.2, 2.4, .060, 1.0, 45, 900, -.25, 60), 'exu': (6.0, 3.6, .075, 1.7, 38, 800, -.35, 90), 'jsn': (3.0, 2.2, .120, .8, 40, 460, -.5, 40), 'spc': (4.6, 1.5, .034, 1.9, 60, 1300, -.05, 34),
    'nmb': (2.6, 1.9, .050, 1.2, 70, 1100, -.05, 40), 'uic': (1.8, 1.2, .045, 2.2, 110, 1300, .05, 12), 'gfd': (1.9, 1.7, .055, 3.0, 60, 1200, -.1, 60), 'mma': (3.4, 2.6, .050, .45, 42, 700, -.3, 80),
    'cng': (1.6, 1.1, .050, .7, 90, 1200, .0, 24), 'asi': (3.8, 3.0, .110, .9, 30, 420, -.4, 26), 'xft': (5.0, 1.1, .040, 1.6, 50, 1000, -.1, 18),
}

GOES_ON = ('cut', 'breath', 'creep', 'load', 'flare', 'strain')  # no blow at all: these climb or last, and the page cuts them off
BREECH = ('lock',)  # no shot, but the breech that slams at each lock of a chain. The Maintainer heard it and kept it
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
    on = onsets(x) or [0]; power = np.array([(kweight(x[:, a:a + N(.05)]) ** 2).sum() for a in on]); on = [a for a, q in zip(on, power) if q > .12 * power.max() and a + N(.15) < x.shape[1]] or on[:1]; out = []; g = lambda v, a, b: float(np.clip((v - a) / (b - a), 0, 1))
    for a, b in zip(on, [*on[1:], on[-1] + SR]):
        body, crack, share, metal, centre = v = signs(x, a); k = kweight(x[:, a:a + N(.35)]) ** 2; n = int(np.clip(b - a, N(.07), N(.30))); first = k[:, :N(.045)].sum() / (k[:, :n].sum() + 1e-14); out.append((g(first, .25, .60) * np.mean([g(-body, -14, 6), g(crack, 10, 26), g(share, 10, 60), g(-metal, 8, 26), g(np.log2(centre), 7.9, 10.3)]), v))
    return float(np.percentile([s for s, _ in out], 75)), len(on), max(out, key=lambda q: q[0])[1]


def phone(x): return hi(x, 420, 3)  # what the speaker of a phone leaves


def both(x): a = judge(x); return a[0], judge(hi(x, 180, 4))[0], a[1], a[2]  # full, and from a laptop, which has nothing under 180 Hz


# ================================================================ the cure
def mass(r, who, k):
    """The deep blow of one shot in the frame. k: size of the gun, .5 to 2.1. The middle (130 to 500 Hz) carries it, so that a small speaker has it too."""
    n = N(.30 + .25 * k); y = np.zeros(n); v = LONG[who]; q = k ** .5
    for ms, g, cut in ((3.4 * q * v, 0, 900), (7.5 * q * v, 1, 420), (17 * q * v, -5, 150)): b = lo(blast(ms * r.uniform(.88, 1.14), min(.30, ms * .012), 1.1, .0012 * q), min(1300, cut / q ** .4 / v ** .8), 1); m = min(n, len(b)); y[:m] += db(g) * b[:m] / np.abs(b).max()
    return y


# the knock of the breech, in Hz and seconds: where a small speaker finds the blow. It is a dull knock, no crack: nothing over 1.5 kHz, and it takes 2 ms to rise
KNOCK = {'std': (520, .030), 'exu': (430, .045), 'jsn': (340, .022), 'spc': (620, .035), 'nmb': (760, .024), 'uic': (980, .015), 'gfd': (560, .060), 'mma': (400, .060), 'cng': (900, .013), 'asi': (460, .028), 'xft': (680, .040)}


def knock(r, who, k):
    f, d = KNOCK[who]; f = f / k ** .2 * r.uniform(.93, 1.07); d = d * k ** .35 * r.uniform(.9, 1.1); n = N(8 * d + .02); x = steepen(tint(noise(r, n, .35), lambda q, s: haystack(q, f, 1.6, 1.3) + .8 * bump(q, f * 1.62, .22) * np.exp(-s / (.5 * d))), 8) * np.minimum(1, T(n) / .002) * np.exp(-T(n) / d); return lo(x / np.abs(x).max(), 1500, 2)


def own(r, who, k):
    """What only the guns of this maker do when they load, strike and come to rest. It has its place between 200 Hz and 2 kHz, so that every speaker has it, and it never cracks."""
    q = k ** .35; n = N(1.0 * q); t = T(n); y = np.zeros((2, n)); v = lambda dur, at=.003: np.minimum(1, t / at) * np.exp(-t / dur)
    def thud(at, big, top, g, ms=3.0): x = lo(struck(r, Panel(r, 1.1 * big * q, .6 * big * q, .05, .10 * big, 90, 2 * top, -.2, 120), ms), 1.7 * top, 2)[:, :N(.5)]; place(y, x / np.abs(x).max(), N(at * q), db(g + r.normal(0, 1)), r.uniform(-.3, .3))
    if who == 'std': thud(.10, 1.0, 900, -2)
    elif who == 'exu':  # four breeches, one after the other, and a hall
        for i in range(4): thud(.055 + .034 * i * r.uniform(.9, 1.1), 1.5, 800, -3 * (i % 2))
        y += db(-9) * tint(noise(r, n, .9), lambda f, s: haystack(f, 330, 1.2, .8)) * v(.40, .08)
    elif who == 'jsn':  # a shutter as thick as a wall, then nothing
        thud(.012, 2.3, 520, 0, 6); thud(.20, 2.6, 480, 1, 7); y *= np.interp(t, (0, .31 * q, .36 * q), (1, 1, .02))
    elif who == 'spc':  # the frame sticks and slips under the load
        g = groan(r, .62 * q, ((0, 74), (.12, 38), (.62 * q, 21)), .16); m = min(n, g.shape[1]); y[:, :m] += g[:, :m] / np.abs(g).max(); y = tint(y, lambda f, s: .25 + 1.6 * bump(f, 560 / q, .18) + 1.3 * bump(f, 1250 / q, .16)) * np.exp(.5 * slow(r, n, 9))
    elif who == 'nmb':  # the hole fills again: air goes back in, faster and faster, and a lid shuts
        u = np.minimum(1, t / (.40 * q)); y += tint(noise(r, n, .8), lambda f, s: haystack(f, 240 * 3.6 ** np.minimum(1, s / (.40 * q)), 1.6, 2.2)) * u ** 1.3 * np.clip((.45 * q - t) / (.09 * q), 0, 1); y /= np.abs(y).max(); thud(.40, 2.2, 520, -6, 7); g = lo(struck(r, Panel(r, 2.0 * q, 1.4 * q, .06, .9, 90, 620, -.2, 60), 6), 620, 1); place(y, g / np.abs(g).max(), N(.38 * q), db(-3))
    elif who == 'uic':  # the strain runs away through glass, three times, exactly timed
        for i in range(3):
            w = lo(disperse(np.pad(bp(r.standard_normal(N(.006)) * np.hanning(N(.006)), 220, 2000), (0, 300)), 20 + 12 * i, 620 / q), 1300, 2); w = w * np.minimum(1, T(w.shape[-1]) / .016); place(y, w / np.abs(w).max(), N((.05 + .085 * i) * q), db(-2.5 * i), (-.8, .8, 0)[i])
        x = tint(noise(r, n, .8), lambda f, s: bump(f, 740 / q, .16) + 1.2 * bump(f, 300 / q, .25)) * v(.26 * q, .03); y += .9 * x / np.abs(x).max()  # the pane goes on under it
    elif who == 'gfd':  # bronze: a second blow like an order that is repeated, and a gong that swells
        g = lo(struck(r, Panel(r, 1.8 * q, 1.5 * q, .055, 3.2, 70, 1500, -.1, 60), 5), 1500, 1)[:, :n]; g = g / np.abs(g).max(); y[:, :g.shape[1]] += g * np.minimum(1, (g.shape[1] / SR - t[:g.shape[1]]) / .06) * (.35 + .65 * np.minimum(1, t[:g.shape[1]] / .12)); thud(.17, 1.7, 700, 2, 4)
    elif who == 'mma':  # living muscle: it swallows, and what is wet lets go
        f = 66 / q * np.interp(t, (0, .1, .55 * q), (1.3, 1.0, .5)) * np.exp(.10 * slow(r, n, 30)); ph = np.cumsum(f) / SR; x = st(2 * (ph % 1) - 1) + .8 * noise(r, n, .7); y += tint(x, lambda q0, s: bump(q0, np.interp(s, (0, .12, .5 * q), (720, 460, 260)), .26) + .7 * bump(q0, np.interp(s, (0, .12, .5 * q), (1250, 900, 620)), .18)) * v(.17 * q, .02) * (1 + .5 * slow(r, n, 14)); y /= np.abs(y).max()
        for a in np.sort(r.uniform(.08, .42, 7)) * q: m = N(r.uniform(.012, .03)); u = T(m) / (m / SR); z = np.sin(2 * np.pi * np.cumsum(r.uniform(260, 420) * (1 + 1.4 * u ** 2)) / SR) * np.sin(np.pi * u) ** 2; place(y, z, N(a), db(r.uniform(-10, -4)), r.uniform(-.8, .8))
    elif who == 'cng':  # five magnets let go, one after the other, as if they were one machine. Then it is over, at once
        for i in range(5):
            m = N((.034 + .10 * (i == 4)) * q); u = T(m); z = np.abs(np.sin(2 * np.pi * (250 - 34 * i) * u)); z = lo(steepen(st(z - z.mean()), 10), 1500, 2) + .7 * np.sin(2 * np.pi * (170 - 14 * i) * u); z = z * np.minimum(1, u / .004) * np.minimum(1, (m / SR - u) / .004) * np.exp(-u / (.05 if i == 4 else 1)); place(y, z / np.abs(z).max(), N((.030 + .040 * i) * q), db(-i), -.95 + 1.9 * i / 4)
    elif who == 'asi':  # it reads the result and corrects itself: hard steps, each one lower
        at = .03
        for i, (a, f) in enumerate(((.050, 620), (.022, 390), (.022, 390), (.070, 250), (.016, 520), (.110, 130))): m = N(a * q); u = T(m); z = np.sign(np.sin(2 * np.pi * f / q * u)) * (1 + .5 * np.sign(np.sin(2 * np.pi * 61 * u))); z = lo(z, 1500, 2) * np.minimum(1, np.minimum(u, m / SR - u) / .001); place(y, z / np.abs(z).max(), N(at * q), db(-4 if f > 200 else 0), (-.5, .5)[i % 2]); at += a + .012
    elif who == 'xft':  # the ring comes backwards, and its pitch bends the wrong way
        g = lo(struck(r, Panel(r, 1.3 * q, .8 * q, .03, .9, 150, 1900, .0, 40), 3), 2200, 1)[:, :N(.62 * q)][:, ::-1]; m = g.shape[1]; u = np.linspace(0, 1, m); at = (m - 1) * (u + .10 * np.sin(2 * np.pi * 1.5 * u)); at = np.clip(at, 0, m - 1); y[:, :m] = np.stack([np.interp(at, np.arange(m), c) for c in g]); y[:, :m] *= np.minimum(1, (1 - u) / .02); y /= np.abs(y).max(); thud(.62, .8, 700, -6)
    if who in ('exu', 'jsn', 'gfd', 'xft', 'asi'): y = steepen(hi(y, {'jsn': 420, 'gfd': 360}.get(who, 260), 2 if who in ('jsn', 'gfd') else 1), 10)  # their weight is in mass(): here is what a small speaker hears of it
    y = lo(y, 2600, 1) * np.minimum(1, (n / SR - t) / .03); return y / np.abs(y).max()


def voice(x, who, k, much=2.3, of=None):
    """The maker's own colour (storm_arms.py), stronger: it is the hull that speaks now, and two hulls are never the same."""
    of = FACTIONS[who]['voice'] if of is None else of
    if not of: return x
    hz, g = np.array(of).T; g = np.where(hz < 200, np.minimum(g, 0), g)  # a colour, not a bass that small speakers lose
    hz = hz / k ** .25; m = x.shape[1]; q = np.fft.rfftfreq(m, 1 / SR); return np.fft.irfft(np.fft.rfft(x) * db(much * np.interp(np.log(np.maximum(q, 20)), np.log(hz), g)), m)


# the sound of the whole gun, (Hz, dB): where each maker is loud and where it is hollow. No two are alike
SPEAKS = {
    'std': (), 'exu': ((110, 2), (190, 7), (300, 4), (460, -5), (640, 5), (900, 6), (1300, -6), (3000, -5)), 'jsn': ((110, 3), (330, 8), (520, 4), (800, -9), (2500, -14)), 'spc': ((200, -4), (380, -8), (570, 8), (820, -7), (1250, 8), (1900, -8), (3500, 0)),
    'nmb': ((140, 0), (300, -8), (560, -4), (900, 7), (1500, 6), (2300, -4), (4500, -10)), 'uic': ((90, 4), (200, -9), (480, -10), (740, 10), (1050, -7), (1900, 7), (3000, -4), (7000, 0)), 'gfd': ((120, -6), (200, -4), (330, 9), (470, -9), (690, 10), (980, -9), (1450, 8), (2600, -6)),
    'mma': ((120, -4), (240, -3), (450, 9), (800, 7), (1300, -4), (2200, -12)), 'cng': ((120, -2), (300, -7), (600, 0), (1000, 7), (1600, 5), (2600, -4), (5200, 3)), 'asi': ((70, 3), (150, 5), (300, -8), (600, -14), (1200, -8), (2600, 2), (6000, 5)),
    'xft': ((120, 0), (190, 7), (290, -10), (430, 7), (650, -11), (1000, 7), (1500, -11), (2300, 5), (3600, -10)),
}


def rest(n, first, last, who, k, r):
    """How the gun comes to rest: the loudness of everything after the last blow, as a gain for each sample."""
    t = T(n) - last / SR; q = k ** .35; u = np.maximum(0, t); one = np.ones(n)
    return {'jsn': lambda: np.interp(t, (.06, .16 * q, .34 * q, .40 * q), (1, .5, .4, .01)), 'cng': lambda: np.interp(t, (.30 * q, .312 * q), (1, .008)), 'uic': lambda: np.exp(-u / (.16 * q)) * .85 + .15, 'exu': lambda: 1 + 2.4 * np.minimum(1, u / .12), 'gfd': lambda: 1 + .3 * np.minimum(1, u / .10),
            'spc': lambda: np.clip(np.exp(np.minimum(1, u / .04) * .8 * slow(r, n, 13)), .2, 1.5), 'mma': lambda: 1 - np.minimum(1, u / .03) * .45 * (1 + np.sin(2 * np.pi * (9 / q) * u)), 'nmb': lambda: np.interp(t, (.05, .15, .40 * q, .46 * q), (1, .40, 1.7, .7)),
            'asi': lambda: np.where((u > .03) & (((u / (.045 * q)) % 2.7) < 1.1), .06, 1.0), 'xft': lambda: np.interp(t, (.02, .07, .50 * q, .52 * q), (1, .18, 1.9, .25))}.get(who, lambda: one)()


def through(x, r, who='exu', k=1.0, crack=-16, blow=-1.0, ring=-2.5, back=-9.0, least=.30, top=1000, knocks=-2.0, twist=None, colour=1.0, air=None, once=False):
    """x: a sound. crack: dB on what lies over `top` in the first 25 ms of each blow. blow, ring, back: levels of the frame, of the metal and of the breech that falls back, in dB against the sound. knocks: of the dull knock that a phone has too. twist: of what only this maker does (own), which then stands in the place of the breech. colour: how strongly SPEAKS stamps the whole gun. air: of the scream of a burst. once: one shot, so that everything after its first blow stays under it."""
    n = x.shape[1]; on = onsets(x, least); a = lo(x, top, 2); b = x - a; g = np.zeros(n)
    for i in on: g[max(0, i - N(.002)):i + N(.022)] = 1
    g = uniform_filter1d(maximum_filter1d(g, N(.002)), N(.006)); y = a + b * db(crack * g)
    if air is not None and len(on) > 6:  # a burst keeps its scream: the same high part, but even, with no crack in it
        h = hi(x, 1700, 2); w = np.sqrt((h ** 2).mean(axis=0)); y = y + db(air) * h / (uniform_filter1d(w, N(.004)) + 1e-9 + .05 * w.max()) * uniform_filter1d(w, N(.09))
    e = np.sqrt((kweight(x) ** 2).mean(axis=0)); size = [e[i:i + N(.03)].mean() for i in on]; most = max(size); frame = np.zeros((2, n + N(5))); metal = np.zeros((2, n + N(5))); dull = np.zeros((2, n + N(5))); mine = np.zeros((2, n + N(5))); heard = -9; lx, ly, h, t60, low, high, tilt, modes = STEEL[who]; dense = len(on) > 6
    plates = [Panel(r, lx * k ** .35 * r.uniform(.9, 1.1), ly * k ** .35 * r.uniform(.9, 1.1), h * k ** .2, t60 * k ** .3, modes, high / k ** .25, tilt, low / k ** .3) for _ in range(2)]; hits = [[struck(r, p, 2.2 * k ** .4) for p in plates] for _ in range(4 if dense else 2)]
    for c, (i, s) in enumerate(zip(on, size)):
        v = (s / most) ** .7 * db(r.normal(0, 1.6)) * (.62 if dense else 1); m = mass(r, who, k); pan = r.uniform(-.15, .15); frame[:, i:i + len(m)] += v * m * np.array([[1 - pan], [1 + pan]]); p = hits[r.integers(len(hits))][c % 2]; j = min(p.shape[1], frame.shape[1] - i); metal[:, i:i + j] += v * p[:, :j] * db(r.normal(0, 2))
        z = knock(r, who, k); j = min(z.shape[1], dull.shape[1] - i); dull[:, i:i + j] += v * z[:, :j]
        if twist is not None and (not dense or c in (0, len(on) - 1) or i - heard > N(.30)): z = own(r, who, k); mine[:, i:i + z.shape[1]] += v * z * (.6 if dense and c < len(on) - 1 else 1); heard = i
        if twist is None and (not dense or c == len(on) - 1):  # the breech falls back
            w = i + N((.13 + .05 * k) * r.uniform(.9, 1.15)); q = struck(r, Panel(r, 1.5 * k ** .4, .9 * k ** .4, .06, .16, 60, 900, -.35, 80), 4)[:, :N(.4)]; q = lo(q, 900, 1); j = min(q.shape[1], metal.shape[1] - w); z = np.zeros_like(metal); z[:, w:w + j] = q[:, :j]; peak = np.abs(q).max(); y = np.pad(y, ((0, 0), (0, max(0, w + j - y.shape[1])))); y[:, w:w + j] += z[:, w:w + j] / peak * v * db(back) * np.abs(x).max()
    frame, metal = voice(frame, who, k), voice(metal, who, k); y = y[:, :n]; lev = lambda z: np.sqrt(np.maximum(0, uniform_filter1d((kweight(z) ** 2).mean(axis=0), N(.05), mode='constant')).max()) + 1e-12; ref = lev(x); y = y + frame[:, :n] * db(blow) * ref / lev(frame) + metal[:, :n] * db(ring) * ref / lev(metal) + dull[:, :n] * db(knocks) * ref / lev(dull)
    if twist is not None:
        y = voice(y, who, k, colour, SPEAKS[who]); g = rest(n, on[0], on[-1], who, k, r); y = y * uniform_filter1d(g, N(.004)) * ref / lev(y); y = y + mine[:, :n] * db(twist) * ref / lev(mine); loudest = np.sqrt(np.maximum(0, uniform_filter1d((kweight(y) ** 2).mean(axis=0), N(.03), mode='constant'))); w = (on[0] if once else on[-1]) + N(.07); shot = loudest[max(0, on[0] - N(.02)):w].max(); late = loudest[w + N(.03):].max(initial=0)
        if late > shot * db(-2.5): y = y * np.interp(np.arange(n), (w, w + N(.05)), (1, shot * db(-2.5) / late))  # what comes after the shot never drowns the shot
    return hi(y, 18, 1)  # no pressure that stays


def charge(r, secs, k, who='exu'):
    """The rails fill: a hum that climbs and a relay that closes. It ends when the gun speaks."""
    n = N(secs); u = T(n) / secs; f = (48 + 90 * u ** 1.6) / k ** .25; ph = 2 * np.pi * np.cumsum(f * (1 + .01 * slow(r, n, 20))) / SR; hum = sum(np.sin(q * ph + q * q) / q ** .9 for q in range(1, 12)) * u ** 1.8 * (1 + .25 * slow(r, n, 45)); air = tint(noise(r, n, .8), lambda q, s: haystack(q, 220 + 700 * (s / secs) ** 2, 1, .8)) * u ** 2.6; y = st(hum) / np.abs(hum).max() + .5 * air / np.abs(air).max(); return y * np.minimum(1, (secs - T(n)) / .004)


def discharge(r, k):
    """What is left in the rails goes to ground: a torn growl, no hiss."""
    n = N(.10 + .10 * k); x = steepen(tint(noise(r, n, .6), lambda q, s: haystack(q, 260 / k ** .3 + 620 / k ** .3 * np.exp(-s / .03), 1.0, .7)) * (1 + .5 * np.sign(np.sin(2 * np.pi * 120 * T(n)))), 16) * np.minimum(1, T(n) / .003) * np.exp(-T(n) / (.030 + .030 * k)); return x / np.abs(x).max()


def job(p):
    x = load(p); y = phone(x); top = lambda z: 10 * np.log10(uniform_filter1d((kweight(z) ** 2).sum(axis=0), N(.05), mode='constant').max() + 1e-12); return p.stem, *both(x), judge(y)[0], top(y) - top(x)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0]); ap.add_argument('dir'); ap.add_argument('--limit', default='.52,.67,.75'); ap.add_argument('--show', type=int, default=20); a = ap.parse_args(); full, small, pocket = map(float, a.limit.split(',')); by = {}
    for n, x in (('one rifle', rifle()), ('five shots', rifle(2, .09, 5))): print(n, '%.2f, laptop %.2f, phone %.2f' % (*both(x)[:2], judge(phone(x))[0]))
    with ProcessPoolExecutor(4) as ex:
        for q in ex.map(job, [p for p in sorted(Path(a.dir).glob('*.mp3')) if not p.stem.startswith('music') and p.stem.rsplit('-', 1)[0] not in GOES_ON + BREECH]): by.setdefault(q[0].rsplit('-', 1)[0], []).append(q)
    rows = sorted(((max(max(q[1] / full, q[2] / small, q[5] / pocket) for q in v), k, v) for k, v in by.items()), reverse=True); print('name, full, laptop, phone, dB that the hardest 50 ms lose on a phone | body dB, crack dB, over 1 kHz %, metal dB, centre Hz')
    for s, k, v in rows[:a.show]: print(f"{'OVER' if s > 1 else 'ok  '} {k:<18}{max(q[1] for q in v):.2f} {max(q[2] for q in v):.2f} {max(q[5] for q in v):.2f} {np.mean([q[6] for q in v]):5.1f} | " + ' '.join('%5.0f' % z for z in v[0][4]))
    over = [k for s, k, _ in rows if s > 1]; print(len(by), 'sounds,', len(over), 'over the limit', *over); sys.exit(bool(over))


if __name__ == '__main__':
    main()
