#!/usr/bin/env python3
"""The weapons of the storm set: 4 categories x 3 sizes, as a standard version and as each of the ten factions builds them: 132 sounds.

Order of the Maintainer (2026-12-28, on the sound board): "every new effect is excellent ... let's have a standard version for each category in small, medium,
and large size, then a faction version of each. what you made here is great. produce more just like it."

  python3 tools/music/storm_arms.py --out DIR [--only gun,beam-cng,rail-std-L] [--jobs 4]      DIR/<category>-<faction>-<S|M|L>.mp3 (48 kHz stereo, 192 kbps)
  python3 tools/music/storm_arms.py --list

The recipes are those of westerlund_storm.py, opened up. A size is not a volume: a larger gun has longer blasts, a slower rate, a lower scream and a longer echo.
A faction is not a filter: it changes which layers are there, how the shots are spaced and what happens before and after (FACTIONS, and sign()).
Loudness grows with the size (GOAL), as in the game.
"""
import argparse
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from scipy.signal import fftconvolve
import westerlund_storm as S
from storm_kit import C, SR, N, T, Panel, blast, bounce, bp, bump, contact, curve, db, disperse, flutter, groan, haystack, hi, lo, noise, nwave, place, rocket, skew, slow, spit, st, steepen, thunder, tint
from westerlund_storm import BANDS, Mix, burst, edge, fire, ignite, scream, shell, slab, struck, tame, when, whine, write

GOAL = {'S': -17.0, 'M': -15.0, 'L': -13.5}  # loudest 400 ms, LUFS
BIG = {'S': .5, 'M': 1.0, 'L': 2.1}
CATS = {'gun': 'Autocannon', 'rail': 'Railgun', 'missiles': 'Missiles', 'beam': 'Beam'}
# What each builder does. even: faults of the rhythm. top: Hz where the sound goes dark. room: (seconds, level) of the echo. glide: the scream falls (<1) or climbs (>1) while it sounds.
# voice: how the barrel colours what comes out, (Hz, dB). bass: dB on the weight below it.
# steel: what the ship is made of: (panel scale, ring in seconds, tilt). use: levels of the layers in dB that this builder has besides the shots; a layer that is not named is not there.
FACTIONS = {
    'std': dict(name='Standard', even=.035, top=19000, room=(3.6, -7), glide=.85, steel=(1, 1.0, 0), bass=0, voice=(), use=dict(scream=0, tear=0), words='The plain weapon, as any yard would sell it.'),
    'exu': dict(name='Extrasolar Union', even=.02, top=16000, room=(5.2, -4), glide=.75, steel=(1.4, 1.5, -.1), bass=2, voice=((90, 2), (220, 5), (420, 2), (1200, -5), (3000, -2), (9000, -7)), use=dict(scream=-2, tear=0, thunder=3), words='Four barrels fire as a bundle, and the echo is as large as a state.'),
    'jsn': dict(name='Jovian Systems Navy', even=.012, top=3400, room=(.9, -15), glide=.8, steel=(.8, .35, -.3), bass=0, voice=((60, 4), (130, 3), (300, 1), (520, -7), (900, 2), (1600, -3), (2600, -6)), use=dict(howl=-5, tear=-7, door=0), words='A door opens, a dark dry blow, the door shuts.'),
    'spc': dict(name='Spacers Guild', even=.17, top=17000, room=(2.8, -8), glide=.9, steel=(1.1, 1.4, .1), bass=-4, voice=((110, -6), (260, -1), (560, 6), (800, -3), (1250, 7), (1900, -4), (2900, 4), (6000, -4), (12000, -6)), use=dict(scream=0, tear=2, arcs=-3, groan=-6), words='Made from what there was: uneven, torn, and the frame groans.'),
    'nmb': dict(name='No More Beyond', even=.015, top=19000, room=(3.4, -8), glide=1.75, steel=(.9, .9, .1), bass=-3, voice=((110, -8), (350, -5), (900, 0), (2200, 5), (4200, 6), (9000, 2)), use=dict(scream=1, tear=1, breath=-4, answer=-7), words='Air is sucked in, the scream climbs, and something answers.'),
    'uic': dict(name='UIC', even=.003, top=19000, room=(2.4, -11), glide=1.0, steel=(.7, .8, .25), bass=-6, voice=((120, -7), (400, -8), (1100, -5), (3200, 0), (7000, 5), (13000, 5)), use=dict(tear=-4, ice=3, jet=0), words='Exact as an instrument. Cracks run away like through clear ice.'),
    'gfd': dict(name='Golden Federation', even=.02, top=15000, room=(4.6, -6), glide=.8, steel=(1.0, 2.6, .05), bass=-2, voice=((100, -2), (240, 2), (330, 7), (480, 0), (690, 6), (1000, -2), (1500, 4), (4000, -3), (10000, -4)), use=dict(scream=-3, tear=0, bronze=-3, thunder=0), words='Everything twice, like an order and its echo. Bronze rings on.'),
    'mma': dict(name="Perdition's Reach", even=.06, top=9000, room=(3.2, -7), glide=.6, steel=(1.2, .5, -.2), bass=-3, voice=((100, 1), (300, 5), (700, 6), (1100, 3), (1700, -4), (3500, -5), (9000, -5)), use=dict(howl=3, tear=-2, throat=0, bone=-4), words='A throat opens. It roars, wet and close, and bones crack.'),
    'cng': dict(name='The Congress', even=.004, top=19000, room=(.5, -22), glide=1.0, steel=(.6, .3, .2), bass=-5, voice=((110, -9), (350, -6), (800, 1), (1600, 6), (3200, 5), (6400, 1), (12000, -3)), use=dict(scream=-2, tear=2, tips=-2), words='Five tips, one thought. It stops as if cut with a knife.'),
    'asi': dict(name='ASI', even=.0, top=19000, room=(1.2, -16), glide=1.25, steel=(.6, .4, .3), bass=2, voice=((50, 3), (130, 0), (260, -9), (700, -14), (2000, -9), (5000, 2), (10000, 5)), use=dict(razor=0, tear=-1, fall=-1), words='No warning. A razor that changes its own rhythm, then the floor drops.'),
    'xft': dict(name='Xenoforms', even=.22, top=14000, room=(4.8, -5), glide=.5, steel=(1.6, 1.8, -.1), bass=-3, voice=((80, -2), (170, 4), (260, -8), (410, 5), (640, -9), (1000, 5), (1550, -9), (2450, 4), (3900, -8), (6200, 3), (12000, -6)), use=dict(howl=-1, before=1, chirps=-1, throat=-6), words='You hear it before it happens. The rhythm is wrong, and the air bends.'),
}


class Arm(Mix):
    """A Mix that knows its builder and its size. on(layer, level): the level of a layer that this builder has, or None."""
    def __init__(self, cat, who, size, dur, take=0, **cut):  # cut: long, count, beam, room, pace or warp, when a game needs it shorter than the board (storm_game.py)
        super().__init__(f'arms.{cat}.{who}.{size}', dur, take); self.cut = cut; self.cat, self.who, self.f, self.size, self.k = cat, who, FACTIONS[who] | {k: v for k, v in cut.items() if k == 'room'}, size, BIG[size]

    def on(self, layer, level=0.0): return None if layer not in self.f['use'] else self.f['use'][layer] + level

    def lay(self, layer, x, level=0.0, at=0.0, pan=0.0, hit=False):
        if self.on(layer) is not None: (self.hit if hit else self.bed)(layer, x() if callable(x) else x, self.on(layer, level), at, pan)
        return self

    def steel(self, big=1.0):
        s, t60, tilt = self.f['steel']; return Panel(self.r, 6.5 * s * big, 3.1 * s * big, .032, t60 * big ** .5, 280, 4600, -.25 + tilt, 34)


# ================================================================ what only one of them has. times: the seconds of the shots
def sign(m, times, end):
    r, k = m.r, m.k; first, last = times[0], times[-1]
    if m.on('door') is not None:  # the Navy: a shutter as thick as a wall
        for a, g in ((max(0, first - .30), -5), (end + .10, -3)): m.hit('door', lo(blast(16 * k ** .4, .3, 1.1, .004), 260, 1), m.on('door', g), a); m.hit('door', lo(struck(r, slab(r, .6 * k ** .3, .4), 4), 1500, 1), m.on('door', g - 3), a)
    if m.on('groan') is not None: m.bed('groan', groan(r, .8 + .5 * k, ((0, 62), (.3, 41 / k ** .3), (.8 + .5 * k, 24)), .09), m.on('groan'), first + .5 * (end - first))
    if m.on('arcs') is not None: m.bed('arcs', spit(r, end - first + .5, lambda s: 34, (.6, 5), (1200, 14000), 1.0, .9, 7), m.on('arcs'), first)
    if m.on('breath') is not None and first > .2:  # the air goes first
        n = N(first - .05); u = T(n) / (first - .05); m.bed('breath', tint(noise(r, n, .8), lambda q, s: haystack(q, 110 * 14 ** (s / first), 1.2, 1)) * u ** 2.6, m.on('breath'), 0)
    if m.on('answer') is not None:  # from far below, after the shot: a voice that climbs
        d = .8 + .5 * k; n = N(d); t = T(n); f = 46 / k ** .25 * 2 ** (t / d * 1.6) * (1 + .02 * slow(r, n, 7)); ph = np.cumsum(f) / SR; x = steepen(tint(st(2 * (ph % 1) - 1) + .5 * noise(r, n, .7), lambda q, s: bump(q, 260 + 500 * s / d, .5) + .6 * bump(q, 900 + 1100 * s / d, .35)), 10); m.bed('answer', x * np.sin(np.pi * t / d) ** 1.5, m.on('answer'), end + .22)
    if m.on('ice') is not None:
        for i, a in enumerate(times[::max(1, len(times) // 14)]):
            for j in range(3): m.hit('ice', hi(disperse(np.pad(edge(r, 1.1, 400, 15000, 4)[0], (0, 200)), np.exp(r.uniform(np.log(5), np.log(20 + 14 * k))), 1500 / k ** .3), 300, 1), m.on('ice', -3 - 3 * j), a + .012 * j, r.uniform(-.9, .9))
    if m.on('bronze') is not None:
        p = Panel(r, 1.9 * k ** .5, 1.7 * k ** .5, .055, 3.4, 46, 3800, .1, 70)
        for a in (first, last) if last > first + .3 else (first,): m.hit('bronze', struck(r, p, 1.1), m.on('bronze'), a)
    if m.on('thunder') is not None and m.cat != 'gun': m.bed('thunder', thunder(r, 2.4 + 1.3 * k, 120 * k, 700 * k + 500, 2600, .7, (2.5 * k ** .3, 26 * k ** .3)), m.on('thunder', -1), last + .04)
    if m.on('bone') is not None:
        for a in times[::max(1, len(times) // 9)]: m.hit('bone', hi(struck(r, Panel(r, .5, .22, .012, .05, 90, 9000, .1, 300), .5), 260, 1), m.on('bone', r.normal(-2, 3)), a + r.uniform(0, .03), r.uniform(-.6, .6))
    if m.on('throat') is not None:  # vowels of something large
        d = end - first + .45; n = N(d); t = T(n); f = (74 / k ** .3) * np.interp(t, (0, .12, d), (.7, 1.15, .55)) * np.exp(.09 * slow(r, n, 34) + .05 * slow(r, n, 8)); ph = np.cumsum(f) / SR; src = st(2 * (ph % 1) - 1) + .7 * st(2 * ((ph * 1.017 + .3) % 1) - 1) + .8 * noise(r, n, .6)
        v = np.interp; x = tint(src, lambda q, s: bump(q, v(s, (0, .2, d), (330, 700, 380)) / k ** .2, .24) + .8 * bump(q, v(s, (0, .2, d), (880, 1250, 760)) / k ** .2, .16) + .35 * bump(q, 2500, .2)); m.bed('throat', steepen(x * np.exp(.35 * slow(r, n, 13)), 14) * np.minimum(1, t / .03) * np.minimum(1, (d - t) / .4), m.on('throat'), first)
    if m.on('fall') is not None: n = N(.5 + .55 * k); t = T(n); f = 30 + 150 / k ** .3 * np.exp(-t / (.07 * k ** .5)); ph = 2 * np.pi * np.cumsum(f) / SR; m.hit('fall', st(np.sin(ph) + .5 * np.sin(2 * ph) + .3 * np.sin(3 * ph)) * np.exp(-t / (.16 * k + .06)) * np.minimum(1, t / .004), m.on('fall'), end + .02)
    if m.on('chirps') is not None:
        for a in times[::max(1, len(times) // 8)]: x = disperse(np.pad(edge(r, 2.2, 200, 12000, 6)[0], (0, 300)), r.uniform(24, 70) * k ** .3, 900); m.hit('chirps', hi(x if r.random() < .6 else x[::-1], 180, 1), m.on('chirps', r.normal(-2, 2)), max(0, a - .05), r.uniform(-1, 1))


def close(m, end):
    """The place answers, the maker's darkness, the cut, and for the Xenoforms the time that runs the wrong way."""
    f, k = m.f, m.k; t60, level = f['room']; m.far(level - (3 if m.cat == 'beam' else 0), t60 * k ** .35, wait=.05 + .05 * k, top=min(2300 / k ** .2, f['top']), end=230 / k ** .4, up=.04 + .02 * k, swell=.7, lumps=5); m.under('echo', end)
    if m.on('before') is not None:  # the echo comes first
        e = m.stems['echo'] + .5 * m.sum(('echo',)); n = N(min(.9, m.first + .25 * k ** .5 + .2)); a = N(end); y = e[:, a:a + n * 2:2][:, ::-1] if e.shape[1] > a + 2 * n else e[:, -n:][:, ::-1]; m.bed('before', y * (np.linspace(0, 1, y.shape[1]) ** 1.8), m.on('before', -2), max(0, m.first - y.shape[1] / SR))
    if m.who == 'cng': n = m.n; cut = end + (.55 + .35 * k if m.cat == 'missiles' else 0); g = np.interp(T(n), (0, cut + .05, cut + .062, cut + .3), (1, 1, .012, .008)); m.stems = {s: x * g for s, x in m.stems.items()}
    if f['top'] < 18000: m.stems = {s: x if s == 'weight' else lo(x, f['top'], 2 if f['top'] < 5000 else 1) for s, x in m.stems.items()}
    if f['voice']:
        q0, g0 = np.array(f['voice']).T; q0 = q0 / k ** .25
        for s, x in m.stems.items():
            if s in ('ice', 'bronze', 'chirps', 'fall', 'door', 'weight'): continue  # these are the voice
            q = np.fft.rfftfreq(x.shape[1], 1 / SR); e = (x ** 2).sum(); y = np.fft.irfft(np.fft.rfft(x) * db(np.interp(np.log(np.maximum(q, 20)), np.log(q0), g0)), x.shape[1]); m.stems[s] = y * np.sqrt(e / max(1e-12, (y ** 2).sum()))
    if 'weight' in m.stems: m.stems['weight'] = m.stems['weight'] * db(f['bass'])
    m.deep('weight', 'floor', 'thunder', 'howl'); return m


# ================================================================ the four categories
def gun(m):
    r, k, f = m.r, m.k, m.f; rate, long = {'S': (98, .80), 'M': (66, 1.45), 'L': (27, 2.1)}[m.size]; long = m.cut.get('long', long); rate *= m.cut.get('pace', 1); a0 = m.first = {'jsn': .32, 'nmb': .42, 'xft': .5}.get(m.who, 0.0)
    if m.who == 'exu': t = np.sort(np.concatenate([when(long, rate / 4, .05, rate / 5, .02, r=r) + i * .0062 * k ** .6 for i in range(4)]))  # four barrels, one after the other, then a breath
    elif m.who == 'gfd': b = when(long, rate / 2, .06, rate / 3, f['even'], r=r); t = np.sort(np.concatenate([b, b + .30 / rate]))
    elif m.who == 'asi':  # it tries a rate, reads the result, takes another
        t, s = [], 0.0
        for q in (1.0, 1.7, .55, 2.1, 1.3, 2.6): e = s + long / 6; t += list(np.arange(s, e - .012, 1 / (rate * q))); s = e
        t = np.array(t)
    elif m.who == 'xft': t = np.sort(r.uniform(0, long, int(rate * long * .7)) ** 1.0); t = t[(np.sin(t * 2 * np.pi * 5.3 / k ** .3 + 2 * np.sin(t * 3)) > -.55)]
    else: t = when(long, rate, .08, rate * .4, f['even'], r=r)
    if 'warp' in m.cut: t = t[-1] * (t / t[-1]) ** m.cut['warp']  # under 1 it gets faster and faster
    tips = 5 if m.who == 'cng' else 1; end = m.end = a0 + t[-1] + .03; n = N(long + .5); top = min(9000, f['top']) * (1.25 if k < 1 else 1)
    bank = [shell(r, 2.0 * k ** .75, 6.5 * k ** .8, 3.2 * k ** .6, tuple(x * k ** .4 for x in (.0011, .0027, .0052)), .85, .9 if f['top'] > 5000 else .35, top) for _ in range(14)]
    if m.who == 'spc': bank = [x * np.exp(.45 * r.standard_normal()) if r.random() > .12 else lo(x, 700, 1) * 1.7 for x in bank]
    m.hit('rounds', burst(r, long + .4, t, bank, .17 if m.who != 'spc' else .3), 2, a0); m.hit('weight', lo(burst(r, long + .5, t if k > 1 else t[::2], [blast(13 * k ** .7 * r.uniform(.9, 1.1), .05 * k + .02, 1.6, .002) for _ in range(8)], .3), 170 / k ** .3, 1), {'S': -9, 'M': -7, 'L': -3}[m.size], a0)
    if tips > 1:
        for i in range(tips): x = burst(r, long + .4, t + i * .0011, [hi(b, 500, 1) for b in bank[:5]], .05); m.hit('tips', x, m.on('tips'), a0, -.95 + 1.9 * i / 4)
    path = ((0, .7), (.2 * long, 1.05), (.7 * long, 1.05 + .5 * (f['glide'] - .8)), (long, f['glide']), (long + .4, f['glide'] * .75)); s = 1 / k ** .38
    if m.on('scream') is not None:
        m.bed('scream', scream(r, n, t, tuple((a, b * s) for a, b in path), 22, .0055 * k ** .7, .2) * curve(n, (0, .5), (.25 * long, 1), (.7 * long, 1.2), (long, 1), (long + .5, 1)), m.on('scream', 1), a0)
        y = whine(r, N(long + 1.0), t, tuple((q * s, g) for q, g in ((412, .5), (618, .8), (927, 1), (1390, .6), (2310, .25))), .4)  # drawn for all, so that the other layers stay as they are
        # not for the Union: the drive follows the gap between two shots, and between its four barrels the tones jumped as far as 9 kHz (the Maintainer, 2026-12-28: "what is that weird squeaking? get rid of it")
        if m.who != 'exu': m.bed('whine', y, -18, a0)
    if m.on('howl') is not None:
        x = burst(r, long + .4, t, bank, .2); g = np.array(path); sc = 1 / k ** .3; y = tint(x + .12 * noise(r, x.shape[1], .5) * S.chop(x.shape[1], t, .012 * k, .5), lambda q, z: sum(a * bump(q, h * sc * np.interp(z, g[:, 0], g[:, 1]), w) for h, a, w in ((190, 1, .28), (430, 1.5, .17), (980, 1.9, .15), (2150, 1.6, .15)))); m.bed('howl', steepen(y, 16), m.on('howl', 2), a0)
    if m.on('jet') is not None: m.bed('jet', flutter(r, noise(r, n, .8), BANDS[2:7], (90, 400), .2) * S.chop(n, t, .004 * k, .05), m.on('jet'), a0)
    if m.on('razor') is not None: x = steepen(bp(noise(r, n, .9), 2600 * s, 15000, 2), 26) * S.chop(n, t, .0022 * k, .0); m.bed('razor', x, m.on('razor', 1), a0)
    fl = lo(noise(r, n, .6), 60 / k ** .2, 3) * curve(n, (0, .3), (.25 * long, 1), (long, 1), (long + .5, 0)); m.bed('floor', fl, {'S': -11, 'M': -6, 'L': -2}[m.size], a0)
    if m.size == 'L':  # each round of the large gun throws its own case of weight into the frame
        p = m.steel(.8); x = np.zeros(N(long + .2)); x[(t * SR).astype(int).clip(0, len(x) - 1)] = 1; m.bed('frame', np.stack([fftconvolve(np.convolve(x, contact(2.2)), p.struck()) for _ in range(2)]), -6, a0)
    sign(m, a0 + t, end); return close(m, end)


def rail(m):
    r, k, f = m.r, m.k, m.f; t0 = m.first = {'jsn': .34, 'spc': .55, 'nmb': .55 + .3 * k, 'xft': .6, 'uic': .18, 'asi': .02, 'gfd': .15}.get(m.who, .11) if m.who in ('jsn', 'spc', 'nmb', 'xft', 'uic', 'asi', 'gfd') else .11
    shots = {'gfd': (0, .085 * k ** .5 + .03), 'cng': (0, .0), 'exu': (0, .021 * k ** .5, .042 * k ** .5, .063 * k ** .5), 'asi': (0, .13 * k ** .5, .19 * k ** .5)}.get(m.who, (0,)); end = m.end = t0 + shots[-1] + .05 * k + .03
    if m.who in ('std', 'exu', 'gfd', 'uic', 'spc'):  # leaders creep down the bars before it goes
        lead = np.zeros((2, N(min(t0, .16))))
        for i in np.sort((r.random(int(30 + 14 * k)) ** .45 * (lead.shape[1] - 80)).astype(int)): place(lead, nwave(r.uniform(.05, .25) * k ** .3, .00002), i, (i / lead.shape[1]) ** 2 * np.exp(.6 * r.standard_normal()), r.uniform(-.7, .7))
        m.hit('snap', lead, -11, t0 - lead.shape[1] / SR)
    if m.who == 'spc': n = N(t0); u = T(n) / t0; ph = 2 * np.pi * np.cumsum(33 + 60 * u ** 2 + 4 * slow(r, n, 9)) / SR; m.bed('load', st(sum(np.sin(q * ph + q) / q ** .6 for q in range(1, 12))) * u ** 2 * (1 + .4 * slow(r, n, 22)), -8)
    if m.who == 'cng':  # five tips point at one place
        for i in range(5): m.hit('tips', bounce(r, blast(.4 * k ** .5, .02), (.0008, .0019), 12000), m.on('tips'), t0 + .0007 * i, -.95 + 1.9 * i / 4)
        d = .34 + .22 * k; n = N(d); u = T(n); end = m.end = t0 + d
        for i in range(5): q = 392 / k ** .5 * 2 ** (i / 1.0 - 1) * (1 + .0015 * r.standard_normal()); x = np.sin(2 * np.pi * q * u + .5 * slow(r, n, 40)) + .5 * np.sin(2 * np.pi * q * 2.756 * u) * np.exp(-u / .12); m.bed('silver', steepen(x * (1 + .5 * slow(r, n, 90)) + .5 * hi(r.standard_normal(n), 2500, 1), 6) * np.exp(-u / (.5 * d)), -4 - 1.5 * i, t0 + .0007 * i, -.95 + 1.9 * i / 4)
    for i, d in enumerate(shots):
        g = -2.2 * (i > 0) if m.who == 'exu' else 0; q = k ** .75; m.hit('snap', bounce(r, blast(.35 * k ** .4, .012), tuple(x * k ** .5 for x in (.0013, .003, .0062, .011)), min(9000, f['top']), -3), g + (0 if f['top'] > 5000 else -8), t0 + d); m.hit('blast', blast(9 * q, .1 * q + .02, 1.3), g, t0 + d); m.hit('weight', lo(blast(27 * q, .32 * q + .1, 1.0, .003), 125 / k ** .35, 1), g + {'S': -4, 'M': 0, 'L': 4}[m.size], t0 + d)
        m.lay('tear', lambda: edge(r, 24 * k ** .6, 500 / k ** .3, 14000, 14), 2 + g, t0 + d); d2 = N(.12 + .22 * k)
        if m.on('scream') is not None: path = np.exp(np.linspace(0, np.log(f['glide'] ** 2), 40)); m.bed('scream', steepen(tint(noise(r, d2, .6), lambda z, s: bump(z, 2300 / k ** .4 * np.interp(s, np.linspace(0, d2 / SR, 40), path), .42)), 18) * np.exp(-T(d2) / (.05 + .05 * k)), m.on('scream', 1 + g), t0 + d)
        if m.on('jet') is not None: m.bed('jet', flutter(r, noise(r, d2, .8), BANDS[2:7], (90, 400), .2) * np.exp(-T(d2) / (.04 + .04 * k)), m.on('jet', 1), t0 + d)
        if m.on('razor') is not None: m.bed('razor', steepen(bp(noise(r, d2, .9), 3000 / k ** .3, 16000, 2), 26) * np.exp(-T(d2) / (.018 + .02 * k)), m.on('razor', 3), t0 + d)
    if m.on('howl') is not None: d = .35 + .4 * k; n = N(d); g = f['glide']; m.bed('howl', steepen(tint(skew(noise(r, n, .6), .4), lambda q, s: sum(a * bump(q, h / k ** .3 * g ** (s / d), w) for h, a, w in ((210, 1, .25), (470, 1.4, .16), (1050, 1.6, .14), (2300, 1.1, .15)))), 22) * np.exp(-T(n) / (d * .4)), m.on('howl', 2), t0)
    m.hit('ship', struck(r, m.steel(k ** .4), .9 * k ** .3), {'jsn': -4, 'cng': -10, 'asi': -11}.get(m.who, -6), t0 + .002)
    if k >= 1 and m.who not in ('cng', 'asi'): m.hit('recoil', lo(blast(22 * k ** .6, .4, 1.1, .006), 150, 1), -6, t0 + .15 * k ** .4 + shots[-1])
    if m.who not in ('cng', 'asi', 'jsn', 'uic'): m.bed('fire', fire(r, .6 + .6 * k, .10 + .12 * k, 2300 / k ** .3, 160 / k ** .3), {'S': -6, 'M': -3, 'L': 0}[m.size], t0)
    if m.who == 'std': m.bed('roll', thunder(r, 1.6 + 1.8 * k, 70 * k, 600 * k + 300, 2600, .8, (2.2 * k ** .3, 22 * k ** .4)), {'S': -4, 'M': 2, 'L': 5}[m.size], t0 + .03)
    if m.size == 'L' and m.who not in ('cng', 'uic'): m.hit('weight', lo(blast(58, .8, .8, .005), 88, 1), 1, t0 + .13); w = N(2.4); m.bed('floor', steepen(tint(noise(r, w, .8), lambda q, s: haystack(q, 66, 1.4, 1.0)) * np.exp(.5 * slow(r, w, 3)), 10) * np.minimum(1, T(w) / .05) * np.exp(-T(w) / .7), 1, t0 + .06)
    sign(m, t0 + np.array(shots), end); return close(m, end)


def missiles(m):
    r, k, f = m.r, m.k, m.f; count, gap = {'S': (18, .072), 'M': (10, .165), 'L': (3, .56)}[m.size]; count = int(count * {'gfd': 1.6 if m.size == 'S' else 1.4, 'exu': 1.34, 'nmb': .6, 'jsn': .8, 'xft': 1.2}.get(m.who, 1) + .5); count = m.cut.get('count', count); gap *= {'gfd': .72, 'cng': .8, 'nmb': 1.3}.get(m.who, 1); a0 = m.first = {'jsn': .32, 'nmb': .5, 'xft': .5}.get(m.who, .01)
    steps = np.maximum(.2, 1 + (f['even'] * 3 + .06 * (m.who not in ('uic', 'cng', 'asi'))) * r.standard_normal(count - 1)) * gap if count > 1 else np.array([])
    if m.who == 'asi': steps = np.array([(1.6, .45, .45, 1.1, .3, .3, .3)[i % 7] for i in range(count - 1)]) * gap
    if m.who == 'exu': steps = np.array([.021 * k ** .5 if i % 4 != 3 else gap * 4 for i in range(count - 1)])  # four at once
    if m.who == 'gfd': steps = np.array([.05 * k ** .5 if i % 2 == 0 else gap * 2 for i in range(count - 1)])  # each one has its twin
    if m.who == 'cng': steps = np.array([.012 if i % 5 != 4 else gap * 4.6 for i in range(count - 1)])  # one from each tip in the same moment
    if m.who == 'cng' and m.size == 'L': count, steps = 5, np.full(4, .012)
    out = a0 + np.cumsum(np.concatenate([[0], steps])); cold = {'jsn': .30, 'uic': .34, 'nmb': .42, 'asi': .22}.get(m.who, 0) * k ** .35; lit = out + cold; end = m.end = lit[-1] + .25 * k ** .5; motor = np.zeros((2, m.n)); cry = np.zeros((2, m.n)); dur = min(2.6, 1.2 + .7 * k)
    for i, (a, t) in enumerate(zip(out, lit)):
        side = (-1) ** i * r.uniform(.3, .95) if m.who != 'cng' else -.95 + 1.9 * (i % 5) / 4; v = r.uniform(.85, 1.2) if m.who != 'spc' else r.uniform(.5, 1.7)
        if cold: g = N(.2 * k ** .4); m.hit('thump', lo(blast(12 * k ** .6 * v, .2, 1.1, .002), 900, 1), -2, a, side * .5); m.bed('gas', tint(noise(r, g, .6), lambda q, s: haystack(q, 420 / k ** .3 + 900 * np.exp(-s / .05), 1, .7)) * np.exp(-T(g) / (.05 * k ** .4)) * np.minimum(1, T(g) / .004), -7, a, side * .5)
        m.hit('light', ignite(r, .75 * k ** .7 * v), 2 if i % 3 == 0 or m.size == 'L' else 0, t, side * .5); m.bed('light', edge(r, 11 * k ** .5, 700 / k ** .3, 12000, 14), 0 if f['top'] > 5000 else -8, t, side * .5); m.hit('weight', lo(blast(21 * k ** .7 * v, .3 * k ** .5, 1.0, .003), 130 / k ** .3, 1), {'S': -5, 'M': 0, 'L': 5}[m.size], t)
        if m.size == 'L': m.hit('weight', lo(blast(46, .7, .9, .004), 90, 1), 2, t + .02); m.hit('ship', struck(r, m.steel(.9), 2), -8, t)
        x = rocket(r, dur, {'S': 44, 'M': 32, 'L': 15}[m.size] * r.uniform(.85, 1.2) * {'nmb': 1.5, 'asi': 2, 'cng': 1.6}.get(m.who, 1), r.uniform(3, 5.5) * k ** .5, side, r.uniform(130, 200) / k ** .55 * {'asi': 2.2, 'uic': 1.5, 'mma': .7}.get(m.who, 1), {'uic': 14, 'spc': 44}.get(m.who, 28)); x = x / np.sqrt((x[:, :N(.2)] ** 2).mean())
        if i: j = N(t); motor[:, j:] *= np.interp(T(m.n - j), (0, .03, 9), (1, .72 if m.size == 'S' else .62, .62)); cry[:, j:] *= .8
        place(motor, x, N(t) + 500, v ** .5)
        if m.who in ('mma', 'xft', 'nmb', 'spc'):  # motors with a voice. nmb climbs against its own flight
            n = x.shape[1]; te = T(n + N(.4)); acc = {'S': 40, 'M': 28, 'L': 14}[m.size]; way = np.sqrt(25 + (.5 * acc * 9.81 * te ** 2) ** 2) - 5; f0 = {'mma': 330, 'xft': 240, 'nmb': 520, 'spc': 610}[m.who] / k ** .35 * r.uniform(.8, 1.25); hz = f0 * (1 + .22 * np.minimum(1, te / .25)) * (1 + .045 * slow(r, len(te), 55) + .04 * slow(r, len(te), 9)) * (f['glide'] ** (te * (1.4 if m.who == 'nmb' else .5))); ph = np.cumsum(hz) / SR
            y = (2 * (ph % 1) - 1) + .6 * (2 * ((ph * 1.51) % 1) - 1); y = steepen(bp(y * (1 + .5 * slow(r, len(te), 120)) + .8 * r.standard_normal(len(te)), f0 * .7, 5200, 1), 9); at = te + way / C; y = np.interp(T(n), at, y) * (5 / (np.interp(T(n), at, way) + 5)) ** .7 * np.minimum(1, T(n) / .04) * np.minimum(1, (n / SR - T(n)) / .6); place(cry, lo(y, 4600, 1), N(t) + 700, v, side * .7)
    m.bed('motor', motor, 4 if f['top'] > 5000 else 1)
    if np.abs(cry).max() > 0: m.bed('cry', cry, {'mma': 4, 'xft': 2, 'nmb': 0, 'spc': -4}[m.who])
    if m.on('razor') is not None: m.bed('razor', bp(motor, 3500, 16000, 2), m.on('razor'))
    if m.on('jet') is not None: m.bed('jet', bp(motor, 2500, 12000, 1), m.on('jet', 1))
    if m.on('howl') is not None and m.who == 'jsn': m.bed('howl', tint(motor, lambda q, s: bump(q, 150 / k ** .3, .5) + bump(q, 420 / k ** .3, .3)), m.on('howl', 5))
    sign(m, lit, end); return close(m, end)


def beam(m):
    r, k, f = m.r, m.k, m.f; d, cut = {'S': (.75, .34), 'M': (2.3, 1.1), 'L': (3.9, 1.9)}[m.size]; d, cut = m.cut.get('beam', (d, cut)); t0 = m.first = {'jsn': .32, 'nmb': .45, 'xft': .5}.get(m.who, .03); n = N(d); t = T(n); end = m.end = t0 + d; after = t > cut; shut = np.minimum(1, (d - t) / .012); sc = 1 / k ** .30
    push = curve(n, (0, .75), (cut * .8, 1.0), (cut, 1.35), (cut + .02, .42), (cut + .3, .58), (d, .65)) * np.exp((.12 if m.who in ('uic', 'cng', 'asi') else .34 if m.who == 'spc' else .2) * slow(r, n, 4.5 / k ** .3))
    if m.who == 'asi': push = push * (.12 + .88 * (np.sin(2 * np.pi * np.cumsum(np.repeat(np.array([14, 31, 9, 47, 22, 63, 12, 38]), n // 8 + 1)[:n]) / SR) > -.2)); push = np.convolve(push, np.ones(90) / 90, 'same')
    if m.who == 'gfd': push = push * (1 + .30 * np.sign(np.sin(2 * np.pi * 11 / k ** .3 * t)))  # shutter blades: a lamp grown into a weapon
    bands = [(a * sc if a * sc > 700 else a, min(20000, b * sc), g) for a, b, g in BANDS]; hiss = {'uic': 2, 'cng': 2, 'asi': 1, 'jsn': -1, 'mma': -7, 'xft': -4}.get(m.who, 0); x = flutter(r, noise(r, n, .6), bands, {'uic': (120, 700), 'spc': (9, 80), 'xft': (3, 24)}.get(m.who, (22, 170)), {'uic': .2, 'spc': .5, 'xft': .7, 'cng': .15}.get(m.who, .3))
    if m.who in ('std', 'spc', 'exu', 'gfd'): x = x * (1 + .28 * np.sign(np.sin(2 * np.pi * 300 * sc * t + .6 * slow(r, n, 9))) * np.convolve(r.random(n) + .5, np.ones(96) / 96, 'same'))
    x = np.where(after, x + 1.1 * hi(x, 7000 * sc, 2), x); g = f['glide']
    if g > 1.1 or g < .7: q0 = g; x = tint(x, lambda q, s: .35 + 1.3 * bump(q, 3000 * sc * q0 ** (2 * s / d - .6), .55), 1024)
    if m.who == 'xft': x = tint(x, lambda q, s: .15 + np.abs(np.sin(np.pi * np.log2(q / 200) * 1.3 + 3.1 * np.sin(s * 2.3))), 1024)  # the air itself is combed
    again = {'exu': (.045, .09, .135), 'gfd': (.13,)}.get(m.who, ())  # the Union strikes with four, the Federation twice
    for j, a in enumerate(again): m.hit('strike', bounce(r, blast(.3 * k ** .5, .012), (.0008, .002), 9000, -3), -2 - j, t0 + a * k ** .4); m.hit('give', bounce(r, blast(5 * k ** .7, .07 * k ** .5, 1.3), (.002, .005), 5000), -2 - j, t0 + cut + a * k ** .5)
    m.bed('hiss', x * push * shut, hiss, t0); m.hit('strike', bounce(r, blast(.3 * k ** .5, .012), tuple(z * k ** .4 for z in (.0008, .002, .0045)), min(12000, f['top']), -3), -1 if f['top'] > 5000 else -8, t0); m.bed('strike', edge(r, 12 * k ** .5, 1200 * sc, 15000, 12), 1 if f['top'] > 5000 else -6, t0); m.hit('weight', lo(blast(15 * k ** .7, .25 * k ** .5, 1.2, .002), 170 * sc, 1), {'S': -6, 'M': -2, 'L': 3}[m.size], t0)
    rate = {'spc': 150, 'uic': 8, 'cng': 4, 'asi': 10, 'jsn': 12, 'mma': 40, 'xft': 6}.get(m.who, 80); m.bed('spit', spit(r, d, lambda s: rate if s < cut else rate * .3, (.5 * k ** .3, 6 * k ** .3), (1500 * sc, 14000), 1.0), 1 if rate > 20 else -8, t0)
    m.bed('floor', lo(noise(r, n, .6), 85 * sc, 3) * push * shut, {'S': -9, 'M': -4, 'L': 0}[m.size], t0); back = steepen(tint(noise(r, n, .6), lambda q, s: haystack(q, np.where(s < cut, 650, 300) * sc, 1.3, 1.1)) * np.exp(.5 * slow(r, n, 22)), 14); m.bed('back', back * np.where(after, .5, 1) * shut, -8, t0)
    if k > 1: m.bed('furnace', steepen(skew(tint(noise(r, n, .6), lambda q, s: haystack(q, 78, 1.5, .9)) * np.exp(.35 * slow(r, n, 5) + .3 * slow(r, n, 17)), .4), 26) * np.minimum(1, .3 + t / .5) * np.maximum(push, .7) * shut, 0 if m.who not in ('cng', 'uic') else -8, t0)
    if m.who in ('uic', 'cng') or (m.who == 'std' and k > 1):  # the plate sings under it, then gives
        p = [Panel(r, 1.6 * k ** .3, 1.1 * k ** .3, .004, 1.0, 60, 5200, .1, 400 * sc) for _ in range(2)]; w = lo(noise(r, n, .6), 6000, 1) * (1 + .7 * slow(r, n, 28)); m.bed('plate', np.stack([fftconvolve(w[i], p[i].struck())[:n] for i in range(2)]) * np.where(after, np.exp(-(t - cut) / .1), .2 + .8 * (t / cut) ** 1.5), -8 if m.who != 'uic' else -4, t0)
    if m.on('howl') is not None: y = steepen(tint(skew(noise(r, n, .6), .4), lambda q, s: sum(a * bump(q, h * sc * np.interp(s, (0, cut, d), (.8, 1.2, g)), w) for h, a, w in ((200, 1, .25), (450, 1.4, .15), (1010, 1.5, .13), (2200, 1, .15)))) * np.exp(.3 * slow(r, n, 11)), 20); m.bed('howl', y * push * shut, m.on('howl', 1), t0)
    if m.on('razor') is not None: m.bed('razor', steepen(bp(noise(r, n, .9), 5000 * sc, 18000, 2), 24) * push * shut, m.on('razor', 1), t0)
    if m.on('jet') is not None: m.bed('jet', steepen(tint(noise(r, n, .8), lambda q, s: haystack(q, 4200 * sc, .8, .5)), 12) * push * shut, m.on('jet', 4), t0)
    if m.on('tips') is not None:
        for i in range(5): y = flutter(r, noise(r, n), BANDS[3:7], (120, 300), .1) * push * shut; a = -.95 + 1.9 * i / 4; w = np.linspace(1, 0, n) ** .7; m.bed('tips', np.stack([y[0] * np.sqrt(1 - a * w), y[0] * np.sqrt(1 + a * w)]), m.on('tips', -3), t0 + .0009 * i)  # five lines run together into one
    b = t0 + cut; m.hit('give', bounce(r, blast(5 * k ** .7, .07 * k ** .5, 1.3), (.002, .005, .011), min(6000, f['top'])), {'S': -4, 'M': 0, 'L': 3}[m.size], b); m.hit('weight', lo(blast(24 * k ** .7, .35 * k ** .5, 1.0, .003), 125 * sc, 1), {'S': -3, 'M': 2, 'L': 6}[m.size], b); m.hit('give', struck(r, m.steel(.35 * k ** .5), .8 * k ** .3), -7, b)
    if k > 1: m.bed('steel', groan(r, 1.6, ((0, 84), (.4, 44), (1.6, 23)), .08), -7, b + .1); m.bed('steel', groan(r, cut, ((0, 26), (cut, 88)), .06, None, 1.5) * (T(N(cut)) / cut) ** 1.5, -6, t0)
    if m.who not in ('cng', 'asi'): m.bed('tail', bp(noise(r, N(.6), .7), 2200 * sc, 9000, 1) * np.exp(-T(N(.6)) / (.08 + .05 * k)), -9, end)
    sign(m, np.array([t0, b]) if m.size == 'S' else np.concatenate([[t0], np.linspace(t0 + .2, b, 5), [b + .3]]), end); return close(m, end)


LONG = {'gun': (2.6, 5.0, 7.0), 'rail': (3.0, 5.0, 7.4), 'missiles': (4.6, 6.4, 7.6), 'beam': (3.2, 5.8, 8.6)}
MAKE = {'gun': gun, 'rail': rail, 'missiles': missiles, 'beam': beam}
IDS = [f'{c}-{w}-{s}' for c in CATS for w in FACTIONS for s in 'SML']


def make(name):
    c, w, s = name.split('-'); m = Arm(c, w, s, LONG[c]['SML'.index(s)] + (.8 if w in ('exu', 'xft', 'gfd') else 0)); MAKE[c](m); y = level_sides(m.out()); e = np.sqrt(np.maximum(0, np.convolve((y ** 2).mean(axis=0), np.ones(2400) / 2400, 'same'))); y = y[:, :np.flatnonzero(e > e.max() * db(-50))[-1] + 1]; q = min(N(.35), y.shape[1] // 3)
    y[:, -q:] *= np.cos(np.linspace(0, np.pi / 2, q)) ** 2; return tame(y / np.abs(y).max(), GOAL[s])


def level_sides(x, most=6.0):
    """An echo may lean to one side, but not fall into one ear: the sides stay within `most` dB of each other over a third of a second."""
    w = np.ones(N(.3)) / N(.3); e = np.sqrt(np.maximum(0, np.stack([fftconvolve(c ** 2, w, 'same') for c in x])) + 1e-10); d = 20 * np.log10(e[0] / e[1]); over = np.clip(d, -most, most) - d; return x * np.stack([db(over / 2), db(-over / 2)])


def job(a):
    name, out = a; x, down = make(name); write(x, Path(out) / f'{name}.mp3', 192); return name, x.shape[1] / SR, down


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0]); ap.add_argument('--out'); ap.add_argument('--only', default=''); ap.add_argument('--jobs', type=int, default=4); ap.add_argument('--list', action='store_true'); a = ap.parse_args()
    if a.list: return print('\n'.join(f"{k} {f['name']}: {f['words']}" for k, f in FACTIONS.items()))
    if not a.out: ap.error('--out is required')
    Path(a.out).mkdir(parents=True, exist_ok=True); only = [o for o in a.only.split(',') if o]; names = [i for i in IDS if not only or any(i.startswith(o) or o == i.split('-')[1] for o in only)]
    if not names: ap.error(f'nothing matches {a.only}')
    with ProcessPoolExecutor(a.jobs) as ex:
        for name, sec, down in ex.map(job, [(i, a.out) for i in names]): print(f'{name:<16}{sec:5.1f} s, highest peak {down:4.1f} dB down')


if __name__ == '__main__':
    main()
