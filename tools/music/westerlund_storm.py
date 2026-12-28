#!/usr/bin/env python3
"""Westerlund sounds, the storm set: seven moments of a fight, each in three really different versions (the fight itself: storm_fight.py).

Order of the Maintainer (2026-12-28): guns with the scream of an A-10, missiles in rapid sequence, beams that hiss like a plasma cutter or a waterjet,
explosions that pop louder and louder and rumble like a storm, bass that intimidates, rounds like rain on a metal roof.
Plan, reasons and targets: docs/reviews/2026-12-28-westerlund-storm-sound-plan.md. Building blocks: storm_kit.py.

  python3 tools/music/westerlund_storm.py --list
  python3 tools/music/westerlund_storm.py --out DIR [--only gun,death.A] [--jobs 4] [--stems]
  python3 tools/music/westerlund_storm.py --out DIR --only gun.A --layer gun.A.weight=cannon.wav     a recording takes the place of a stem
  python3 tools/music/westerlund_storm.py --measure FILE ...

Writes DIR/<moment>.<A|B|C>.mp3 (48 kHz stereo, 256 kbps). Each version is a sum of named stems; --stems writes them as WAV. All versions of a moment get
the same loudness (GOAL: loudest 400 ms, K-weighted); single peaks over -1 dB are lowered by a moving gain, and the script says how far. Needs numpy, scipy, ffmpeg.

--measure: seconds; peak dBFS; loud (loudest 400 ms, LUFS); crest (peak over loud, dB); octave shares in dB; peak octave; small (dB lost in loudness when
all under 250 Hz is cut). The numbers show mistakes. They do not show that a sound is good.
"""
import argparse, subprocess, sys, tempfile, zlib
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.ndimage import minimum_filter1d, uniform_filter1d
from scipy.signal import fftconvolve, lfilter, resample_poly
sys.path.insert(0, str(Path(__file__).resolve().parent))
from storm_kit import (C, SR, N, T, Panel, blast, bounce, bp, bump, contact, curve, db, deep, disperse, far, flutter, groan, haystack, hi, hits, lo, noise, nwave, place,
                       rocket, roll, skew, slow, spit, st, steepen, thunder, tint)

MOMENTS, LAYER = {}, {}


# ================================================================ the sum
class Mix:
    """hit(): level of the peak. bed(): level of the loudest 50 ms, where 0 dB is as full as a blow of 0 dB. Stems with the same name are one stem."""
    def __init__(self, name, dur, take=0):
        self.name, self.r, self.n, self.stems, self.low = name, np.random.default_rng(zlib.crc32(f'storm.{name}{"." + str(take) if take else ""}'.encode())), N(dur), {}, set()

    def _add(self, stem, x, g, at, pan):
        if not np.isfinite(x).all(): raise ValueError(f'{self.name}: {stem} is not a number')
        place(self.stems.setdefault(stem, np.zeros((2, self.n))), x * g, N(at) if at > 0 else 0, 1, pan); return self

    def hit(self, stem, x, level=0.0, at=0.0, pan=0.0): return self._add(stem, x, db(level) / (np.abs(x).max() + 1e-9), at, pan)

    def bed(self, stem, x, level=0.0, at=0.0, pan=0.0):
        e = uniform_filter1d((st(x) ** 2).mean(axis=0), N(.05), mode='constant').max(); return self._add(stem, x, db(level) / 4 / (np.sqrt(e) + 1e-9), at, pan)

    def deep(self, *stems): self.low |= set(stems); return self  # these get overtones for small speakers

    def duck(self, stems, at, depth=6.0, hold=.12, back=.25, lead=.02):
        """Make room: the named stems fall by `depth` dB before the blow, stay down and come back."""
        t = T(self.n); g = np.interp(t, (at - lead, at, at + hold, at + hold + back), (0, -depth, -depth, 0))
        for s in stems: self.stems[s] = self.stems[s] * db(g)
        return self

    def under(self, stem, until, level=.3):
        """An echo stays low while the thing itself still speaks; it opens after the second `until`."""
        self.stems[stem] = self.stems[stem] * curve(self.n, (0, level), (until, level), (until + .10, 1)); return self

    def sum(self, but=()): return sum(v for k, v in self.stems.items() if k not in but)

    def far(self, level=-10, t60=2.6, name='echo', **k):
        """The place answers to all that is there so far."""
        x = self.sum(); y = roll(self.r, x, t60, **k); e = lambda v: np.sqrt(uniform_filter1d((v ** 2).mean(axis=0), N(.2), mode='constant').max()); return self._add(name, y, db(level) * e(x) / (e(y) + 1e-9), 0, 0)

    def out(self):
        for key, path in LAYER.items():
            if key.startswith(self.name + '.'):
                stem = key[len(self.name) + 1:]
                if stem not in self.stems: raise SystemExit(f'{self.name} has no stem {stem}: {", ".join(self.stems)}')
                x = load(path)[:, :self.n]; self.stems[stem] = np.pad(x, ((0, 0), (0, self.n - x.shape[1]))) / (np.abs(x).max() + 1e-9) * np.abs(self.stems[stem]).max()
        y = sum(deep(v) if k in self.low else v for k, v in self.stems.items()); y = hi(y, 24, 2); k = N(.25); y[:, -k:] *= np.cos(np.linspace(0, np.pi / 2, k)) ** 2; return y


def moment(name, title, versions):
    """versions: A, B, C -> (title, one line for the page)"""
    def reg(f): MOMENTS[name] = (title, versions, f); return f
    return reg


def stop(x, s=.01):
    k = min(N(s), x.shape[-1]); x = x.copy(); x[..., -k:] *= np.linspace(1, 0, k); return x


def edge(r, ms=40, low=600, high=11000, tear=10):
    """The torn air right behind a shock."""
    n = N(ms / 1000 * 6); x = steepen(tint(noise(r, n, .5), lambda q, s: haystack(q, 1800, .8, .35), 512), tear); return bp(x, low, high, 1) * np.exp(-T(n) / (ms / 1000))


def fire(r, dur, tau=.7, f0=1500, f1=130, tear=16, up=.01):
    """A rolling mass of burning gas: the hill of its noise falls, and it boils."""
    n = N(dur); x = tint(noise(r, n, .7), lambda q, s: haystack(q, f1 + (f0 - f1) * np.exp(-s / (tau * .45)), 1.2, .75), 2048); x = x * np.exp(.38 * slow(r, n, 6) + .3 * slow(r, n, 19))
    return steepen(skew(x, .35), tear) * np.minimum(1, T(n) / up) * np.exp(-T(n) / tau)


# ================================================================ 1. the autocannon
def when(dur, rate=66.0, up=.10, first=26.0, jitter=.035, r=None):
    """The seconds of the rounds: the barrels turn up, then an even hard rate with small faults."""
    out, t = [], 0.0
    while t < dur:
        out.append(t); t += (1 + jitter * r.standard_normal()) / (rate - (rate - first) * np.exp(-t / up))
    return np.array(out)


def shell(r, ms=2.0, body=6.5, gas=3.2, ref=(.0011, .0027, .0052), chest=.85, crack=.9, top=9000):
    """One round at the muzzle: the shock, the chest of the blast, a puff of torn gas, three reflections. It is nearly gone when the next one comes."""
    v = r.uniform(.93, 1.07); n = N(.045); y = np.zeros(n); b = blast(ms * v, .03, 1.5); y[:len(b)] += b; c = blast(body * v, .045, 2.2, .0006); y[:len(c)] += chest * c[:n]
    g = steepen(bp(r.standard_normal(n), 500, top, 1), 8); g = g / g.std() * np.exp(-T(n) / (gas / 1000 * v)); y += .34 * crack * g; s = nwave(.35 * v); y[:len(s)] += crack * s; x = st(y) * 1.0
    for i, a in enumerate(ref): k = N(a * r.uniform(.9, 1.1)); x[i % 2, k:] += .55 * .75 ** i * lo(y, 5200 * .8 ** i, 1)[:n - k]; x[1 - i % 2, k:] += .3 * .75 ** i * lo(y, 4200 * .8 ** i, 1)[:n - k]
    return stop(x, .012)


def burst(r, dur, times, bank, level=.17):
    out = np.zeros((2, N(dur)))
    for t in times: place(out, bank[r.integers(len(bank))], N(t), np.exp(level * r.standard_normal()), r.uniform(-.12, .12))
    return out


def chop(n, times, tau=.008, floor=.3):
    """The envelope of a layer that the rounds cut into pieces."""
    x = np.zeros(n); x[np.minimum(n - 1, (times * SR).astype(int))] = 1; e = lfilter([1], [1, -np.exp(-1 / (tau * SR))], x); return floor * np.minimum(1, uniform_filter1d(e, N(.03)) * 3) + (1 - floor) * np.minimum(1.2, e)


def whine(r, n, times, tones, off=.5):
    """The barrels and their drive: a few tones that follow the rate and are never quite even."""
    rate = np.interp(T(n), (times[1:] + times[:-1]) / 2, uniform_filter1d(1 / np.diff(times), 5)); end = times[-1]; rate = np.where(T(n) > end, rate * np.exp(-(T(n) - end) / off), rate); y = 0
    for f, a in tones: k = f * rate / 66 * (1 + .004 * slow(r, n, 23)); p = 2 * np.pi * np.cumsum(k) / SR; y = y + a * np.sin(p + .8 * np.sin(p / 7)) * (1 + .3 * slow(r, n, 40))
    return y * np.interp(T(n), (0, .15, end, end + off * 1.6), (0, 1, 1, 0))


def scream(r, n, times, path, tear=22, tau=.007, floor=.35, width=.42):
    """Gas and air torn open at 1 to 4 kHz, cut by the rounds."""
    g = np.array(path); x = tint(noise(r, n, .7), lambda q, s: sum(a * bump(q, f * np.interp(s, g[:, 0], g[:, 1]), width) for f, a in ((1150, 1), (2350, .85), (4100, .4))), 1024)
    return steepen(skew(x, .3), tear) * chop(n, times, tau, floor)


@moment('gun', 'Autocannon', {'A': ('Beside the barrels', 'Each round hits your chest. The barrels scream.'), 'B': ('Down range', 'The sky rips first. The growl comes after.'), 'C': ('The hull howls', 'The burst shakes the frame until it roars.')})
def gun(v, m):
    r = m.r; long = 1.75; t = when(long, r=r); n = m.n
    if v == 'A':
        bank = [shell(r) for _ in range(16)]; m.hit('rounds', burst(r, 2.2, t, bank), 2); low = [blast(13 * r.uniform(.9, 1.1), .05, 1.6, .002) for _ in range(8)]; m.hit('weight', lo(burst(r, 2.2, t, low, .38), 160, 1), -8)
        m.bed('scream', scream(r, N(2.0), t, ((0, .66), (.30, 1.08), (1.1, 1.24), (1.6, 1.05), (2, .7)), 22, .0055, .2) * curve(N(2.0), (0, .45), (.4, 1), (1.0, 1.25), (1.75, 1.05), (2, 1)), 1.5); m.bed('whine', whine(r, N(3.0), t, ((412, .5), (618, .8), (927, 1), (1390, .6), (2310, .25)), .55), -17)
        f = lo(noise(r, N(2.3), .6), 58, 3) * curve(N(2.3), (0, .4), (.3, 1), (1.75, 1), (2.3, 0)); m.bed('floor', f * np.exp(.25 * slow(r, N(2.3), 5)), -5); m.far(-5, 4.4, wait=.09, top=2300, end=230, up=.05, swell=.75, lumps=7); m.under('echo', t[-1])
        m.bed('gas', bp(noise(r, N(1.4), .8), 900, 7000) * np.exp(-T(N(1.4)) / .4) * np.minimum(1, T(N(1.4)) / .03), -20, t[-1] + .02); return m.deep('weight', 'floor')
    if v == 'B':
        late = .42; cracks = []
        for _ in range(16):
            y = np.zeros(N(.05)); w = nwave(r.uniform(.8, 1.15), .00005); y[:len(w)] = w; tail = bp(r.standard_normal(len(y)), 1200, 13000, 1) * np.exp(-T(len(y)) / .006); cracks.append(stop(bounce(r, y + .22 * tail, (.0016, .0041, .0083, .015), 8500, -4)[:, :N(.05)], .02))
        m.hit('cracks', burst(r, 2.3, t, cracks, .3), 0); m.bed('rip', scream(r, N(2.1), t, ((0, 1.7), (1.75, 1.35), (2.1, 1.1)), 30, .005, .3, .6), 0)
        bank = [shell(r, 3.2, 10, 5, (.004, .009, .017), 1.0, .5, 5200) for _ in range(16)]; g = burst(r, 2.6, t, bank, .3); air = np.exp(.3 * slow(r, g.shape[1], 5) + .18 * slow(r, g.shape[1], 14)); g = tint(g, lambda q, s: (1 + .7 * bump(q, 210, .7) + 1.0 * bump(q, 620, .6)) / np.sqrt(1 + (q / 2600) ** 3))
        m.hit('growl', g * air, 1, late); w = lo(noise(r, N(2.6), .6), 62, 3) * curve(N(2.6), (0, 0), (.2, 1), (1.8, 1), (2.6, 0)); m.bed('weight', w, -2, late); m.far(-4, 5.0, wait=.14, top=1700, end=180, up=.08, swell=.75, lumps=7); m.under('echo', t[-1] + late); return m.deep('weight', 'growl')
    bank = [shell(r, 1.6, 7.5, 2.6, (.0006, .0015, .003), 1.0, .7, 7000) for _ in range(16)]; x = burst(r, 2.3, t, bank, .22); g = np.array(((0, .66), (.22, 1.0), (.9, 1.16), (1.6, 1.05), (1.85, .7), (2.3, .5)))
    howl = tint(x + .10 * noise(r, x.shape[1], .5) * chop(x.shape[1], t, .012, .5), lambda q, s: sum(a * bump(q, f * np.interp(s, g[:, 0], g[:, 1]), w) for f, a, w in ((190, 1.0, .28), (430, 1.5, .17), (980, 1.9, .15), (2150, 1.7, .15), (3500, .8, .2))), 1024); howl = steepen(howl, 16)
    m.bed('howl', howl * np.exp(.22 * slow(r, howl.shape[1], 6)), 4); m.hit('rounds', x, -4); frame = Panel(r, 6, 3.4, .024, .55, 300, 3800, -.2, 30); y = np.zeros(N(2.3)); y[(t * SR).astype(int)] = np.exp(.2 * r.standard_normal(len(t)))
    m.bed('frame', np.stack([fftconvolve(np.convolve(y, contact(1.4)), frame.struck()) for _ in range(2)]), -5); w = lo(burst(r, 2.3, t[::2], [blast(17, .07, 1.4, .002)], .2), 130, 2); m.hit('weight', w, -2)
    m.bed('groan', groan(r, 1.7, ((0, 46), (.5, 34), (1.7, 25))) * np.exp(-T(N(1.7)) / .45), -10, t[-1] - .1); m.far(-6, 3.8, wait=.06, top=1700, end=180, swell=.7, lumps=6); m.under('echo', t[-1]); return m.deep('weight', 'frame')


# ================================================================ 2. the great railgun
def slab(r, big=1.0, t60=1.3): return Panel(r, 8.5 * big, 3.8 * big, .045, t60, 300, 3600, -.3, 33)


def struck(r, plate, ms=1.6, blows=1):
    return np.stack([fftconvolve(plate.struck(), contact(ms, 1.4)) for _ in range(2)])


@moment('rail', 'Great railgun', {'A': ('Lightning', 'A snap, a sheet of sound, thunder down the barrel.'), 'B': ('The keel', 'It loads, it slams, and the whole ship rings.'), 'C': ('Held breath', 'All sound is sucked out. Then one shock.')})
def rail(v, m):
    r = m.r
    if v == 'A':
        t0 = .12; lead = np.zeros((2, N(t0)))
        for i in np.sort((r.random(46) ** .45 * (N(t0) - 80)).astype(int)): place(lead, nwave(r.uniform(.06, .3), .00002), i, (i / N(t0)) ** 2 * np.exp(.6 * r.standard_normal()), r.uniform(-.7, .7))
        m.hit('snap', lead, -11); m.hit('snap', bounce(r, blast(.35, .01), (.0013, .003, .0062, .011), 9000, -3), 0, t0); m.hit('blast', blast(11, .12, 1.3), 0, t0); m.hit('weight', lo(blast(30, .4, 1.0, .003), 120, 1), 0, t0)
        for d, g in ((0, 0), (.041, -4), (.094, -5.5), (.17, -9)): m.bed('sheet', edge(r, 34, 500, 14000, 14), g + 1, t0 + d); m.hit('blast', bounce(r, blast(5, .05), (.002, .006)), g - 5, t0 + d)
        m.bed('thunder', thunder(r, 5.2, 90, 1500, 3000, .8, (2.5, 24)), 5, t0 + .03); m.bed('fire', fire(r, 1.8, .32, 2200, 160), -2, t0); m.far(-13, 4, wait=.12, top=1500, end=160, swell=.7); return m.deep('weight', 'thunder')
    if v == 'B':
        t0 = .95; n = N(t0); u = T(n) / t0; ph = 2 * np.pi * np.cumsum(38 + 44 * u ** 2) / SR; load = sum(np.sin(k * ph + k) / k ** .7 for k in range(1, 9)) * (1 + .12 * slow(r, n, 30)); m.bed('load', st(load) * (.08 + .92 * u ** 2.6), -9)
        m.bed('load', groan(r, t0, ((0, 24), (t0, 74)), .04) * (.1 + .9 * u ** 2), -10); m.bed('load', tint(noise(r, n, .8), lambda q, s: bump(q, 300 * 6 ** (s / t0), .5)) * u ** 3, -13)
        m.hit('blast', blast(8, .1, 1.5), 0, t0); m.hit('blast', bounce(r, blast(1.2, .02), (.0009, .0023, .005), 7000), -2, t0); m.hit('weight', lo(blast(38, .5, .9, .004), 100, 1), 1, t0); k = slab(r, 1, 1.7)
        m.hit('ship', struck(r, k, .8), 0, t0 + .002); m.hit('ship', struck(r, slab(r, 1.5, 2.3), 5), -3, t0 + .004); m.hit('ship', hi(struck(r, Panel(r, 3.4, 1.7, .016, .9, 320, 8000, 0, 180), .4), 180, 1), -5, t0 + .001); d = N(.5); m.bed('barrel', steepen(tint(noise(r, d, .5), lambda q, s: bump(q, 700 + 3600 * np.exp(-s / .06), .5)), 18) * np.exp(-T(d) / .11), 4, t0)
        m.hit('recoil', lo(blast(26, .4, 1.1, .006), 140, 1), -5, t0 + .21); m.hit('recoil', struck(r, k, 7), -7, t0 + .21); m.bed('settle', groan(r, 2.6, ((0, 58), (.6, 37), (2.6, 21)), .04) * np.exp(-T(N(2.6)) / 1.0), -11, t0 + .4); m.duck(['load'], t0, 40, 9, .1, .005); m.far(-13, 3, wait=.05, top=1300, end=150); return m.deep('weight', 'recoil', 'ship')
    t0 = 1.35; q0 = .32; n = N(t0 - q0); u = T(n) / (t0 - q0); m.bed('breath', tint(noise(r, n, .8), lambda q, s: haystack(q, 90 * 16 ** (s / t0) ** 1.4, 1.2, 1.0)) * u ** 3.2, -6); x = groan(r, t0 - q0, ((0, 30), (t0, 90)), .02) * u ** 3; m.bed('breath', x, -14); m.stems['breath'][:, N(t0 - q0):] = 0; m.stems['breath'][:, N(t0 - q0) - 200:N(t0 - q0)] *= np.linspace(1, 0, 200)
    m.hit('shock', blast(.5, .02), -1, t0); m.hit('shock', blast(7, .1, 1.2), 0, t0); m.hit('weight', lo(blast(55, .7, .8, .003), 95, 1), 2, t0); m.hit('weight', lo(blast(42, .6, .9, .01), 90, 1), -5, t0 + .16); m.bed('sheet', edge(r, 26, 700, 15000, 20), 0, t0)
    w = N(4.2); x = steepen(tint(noise(r, w, .8), lambda q, s: haystack(q, 75, 1.4, 1.0)) * np.exp(.5 * slow(r, w, 3) + .3 * slow(r, w, 9)), 10); m.bed('wave', x * np.minimum(1, T(w) / .05) * np.exp(-T(w) / 1.25), 4, t0 + .05)
    a = N(2.6); m.bed('air', tint(noise(r, a, .9), lambda q, s: haystack(q, 260 + 900 * np.minimum(1, s / 1.2), 1.4, .9)) * np.sin(np.pi * T(a) / 2.6) ** 2, -13, t0 + .5); return m.deep('weight', 'wave')


# ================================================================ 3. the missile ripple
def ignite(r, big=1.0): return bounce(r, blast(6 * big, .09, 1.3) + np.pad(.7 * blast(.6, .02), (0, N(.09) - N(.02))), (.002, .005, .012), 6000, -4)


@moment('missiles', 'Missile ripple', {'A': ('Hot launch', 'Each one lights beside you and tears away at 30 g.'), 'B': ('Cold launch', 'Gas throws them out. They hang. Then the engines light.'), 'C': ('Howlers', 'Motors that scream like a siren made of wind.')})
def missiles(v, m):
    r = m.r; k = 12; side = [(-1) ** i * r.uniform(.35, .95) for i in range(k)]
    if v == 'B':
        out = np.cumsum([0] + [.15 * r.uniform(.9, 1.1) for _ in range(k - 1)]); lit = .72 + np.cumsum([0] + [.17 * .985 ** i * r.uniform(.85, 1.15) for i in range(k - 1)])
        for i in range(k):
            m.hit('thump', lo(blast(15 * r.uniform(.9, 1.1), .2, 1.1, .002), 900, 1), -3, out[i], side[i] * .5); g = N(.32); m.bed('gas', tint(noise(r, g, .6), lambda q, s: haystack(q, 420 + 900 * np.exp(-s / .05), 1, .7)) * np.exp(-T(g) / .07) * np.minimum(1, T(g) / .004), -7, out[i], side[i] * .5)
    else: lit = np.cumsum([0] + [.17 * .99 ** i * r.uniform(.82, 1.18) for i in range(k - 1)])
    for i in range(k):
        t = lit[i]; m.hit('light', ignite(r, r.uniform(.9, 1.25)), 4 if i % 3 == 0 else 2, t, side[i] * .5); m.bed('light', edge(r, 13, 700, 12000, 14), 1, t, side[i] * .5); m.hit('weight', lo(blast(24, .3, 1.0, .003), 120, 1), 1, t)
        x = rocket(r, 2.4, r.uniform(28, 42), r.uniform(3, 6), side[i], r.uniform(120, 210), 30 if v != 'C' else 20)
        if v == 'C':
            n = x.shape[1]; te = T(n + N(.4)); way = np.sqrt(25 + (.5 * 28 * 9.81 * te ** 2) ** 2) - 5; f0 = (560, 610, 690, 500)[i % 4] * r.uniform(.96, 1.04); f = f0 * (1 + .22 * np.minimum(1, te / .25)) * (1 + .035 * slow(r, len(te), 60) + .03 * slow(r, len(te), 9)); ph = np.cumsum(f) / SR
            cry = (2 * (ph % 1) - 1) + .6 * (2 * ((ph * 1.51) % 1) - 1); cry = bp(cry * (1 + .4 * slow(r, len(te), 130)) + .7 * r.standard_normal(len(te)), 380, 5200, 1); cry = steepen(cry, 9); at = te + way / C; y = np.interp(T(n), at, cry) * (5 / (np.interp(T(n), at, way) + 5)) ** .7; y = lo(y, 4800, 1) * np.minimum(1, T(n) / .05) * np.minimum(1, (n / SR - T(n)) / .9)
            a = side[i] * .8; m.bed('cry', np.stack([y * np.sqrt(1 - a), y * np.sqrt(1 + a)]), 4, t + .02)
        for s in ('motor',) + (('cry',) if v == 'C' else ()):
            if s in m.stems and i: m.duck([s], t, 4.5, 9, 1, .03)
        m.bed('motor', x, 4 if v != 'C' else -2, t + .012)
    m.far(-9, 3.8, wait=.1, top=2100, end=200, swell=.7, lumps=6); m.under('echo', lit[-1] + .3, .35); return m.deep('weight')


# ================================================================ 4. the beam
BANDS = ((1500, 2300, -9), (2300, 3400, -6), (3400, 4800, -3), (4800, 6500, 0), (6500, 8600, 0), (8600, 11000, -2), (11000, 14500, -5), (14500, 19000, -10))


@moment('beam', 'Beam through a hull', {'A': ('Plasma cutter', 'It strikes, spits, and burns through.'), 'B': ('Waterjet', 'A white wall of pressure. The plate sings, then gives.'), 'C': ('Lance', 'A furnace below, a hiss on top. Steel groans and parts.')})
def beam(v, m):
    r = m.r; t0, thru, end = .06, 1.55, 3.7; d = end - t0; n = N(d); t = T(n); cut = thru - t0; after = t > cut; push = curve(n, (0, .8), (cut - .3, 1.0), (cut, 1.35), (cut + .02, .30), (cut + .35, .46), (d, .52)) * np.exp(np.where(after, .10, .20) * slow(r, n, 4.5)); shut = np.minimum(1, (d - t) / .012)
    if v == 'A':
        m.hit('strike', bounce(r, blast(.3, .01), (.0008, .002, .0045), 12000, -3), 0, t0); m.bed('strike', edge(r, 14, 1500, 16000, 12), 2, t0); m.hit('weight', lo(blast(16, .25, 1.2, .002), 160, 1), -2, t0)
        x = flutter(r, noise(r, n, .55), BANDS, (22, 170), .30); ripple = 1 + .28 * np.sign(np.sin(2 * np.pi * 300 * t + .6 * slow(r, n, 9))) * uniform_filter1d(r.random(n) + .5, N(.002)); x = x * ripple * push; x = np.where(after, x + 1.2 * hi(x, 7000, 2), x); m.bed('hiss', x * shut, 0, t0)
        m.bed('spit', spit(r, d, lambda s: 95 if s < cut else 26, (.5, 6), (1800, 14000), 1.0), 2, t0); y = steepen(tint(noise(r, n, .6), lambda q, s: haystack(q, np.where(s < cut, 700, 330), 1.3, 1.1)) * np.exp(.55 * slow(r, n, 24)), 14); m.bed('back', y * np.where(after, .55, 1) * shut, -7, t0)
        arc = sum(np.sin(2 * np.pi * 150 * k * t + k) / k for k in (1, 2, 3, 4, 6)) * (1 + .4 * slow(r, n, 70)); m.bed('floor', st(lo(arc, 420, 1)) * shut * push, -19, t0); m.bed('floor', lo(noise(r, n, .6), 85, 3) * push * shut, -4, t0); p = Panel(r, 2.2, 1.4, .006, .5, 220, 6000, 0, 90)
        m.hit('pop', bounce(r, blast(4, .06), (.002, .005)), -1, thru); m.hit('weight', lo(blast(22, .3, 1.1, .003), 130, 1), 0, thru); m.hit('pop', struck(r, p, .7), -9, thru); m.bed('tail', bp(noise(r, N(.7), .7), 2500, 9000, 1) * np.exp(-T(N(.7)) / .16), -9, end)
        m.hit('pop', blast(2.5, .04), -8, end); m.far(-15, 1.6, wait=.03, top=3000, end=400); return m.deep('floor', 'weight')
    if v == 'B':
        x = steepen(tint(noise(r, n, .75), lambda q, s: haystack(q, np.where(s < cut, 3600, 5200), .75, .45)), 12); x = flutter(r, x, ((300, 900, -12), (900, 1800, -7), (1800, 3200, -2), (3200, 5200, 0), (5200, 8000, 0), (8000, 12000, -2), (12000, 18000, -6)), (60, 420), .26); m.bed('jet', x * np.minimum(1, .2 + t / .06) * push * shut, 1, t0)
        p = [Panel(r, 1.6, 1.1, .004, 1.1, 60, 5200, .1, 500) for _ in range(2)]; w = lo(noise(r, n, .6), 6000, 1) * (1 + .7 * slow(r, n, 28)); sing = np.stack([fftconvolve(w[i], p[i].struck())[:n] for i in range(2)]); g = np.where(after, np.exp(-(t - cut) / .12), .25 + .75 * (t / cut) ** 1.5); m.bed('plate', sing * g, -5, t0)
        gur = tint(noise(r, n, .7), lambda q, s: haystack(q, 230, 1.6, 1.2)) * np.exp(.8 * slow(r, n, 13)); m.bed('water', gur * np.where(after, 1, .2) * shut, 1, t0); m.bed('spray', spit(r, d, lambda s: 60 if s < cut else 130, (1, 9), (900, 8000), .7, .9, 9), -5, t0)
        m.bed('floor', lo(noise(r, n, .5), 80, 3) * push * shut, -3, t0); m.hit('weight', lo(blast(20, .3, 1.1, .004), 150, 1), -3, t0); m.hit('weight', lo(blast(26, .4, 1.0, .003), 120, 1), 1, thru); m.hit('give', bounce(r, blast(6, .08), (.003, .007)), -2, thru); m.hit('give', struck(r, Panel(r, 2, 1.3, .008, .8, 220, 4500, -.1, 60), 1), -6, thru)
        m.bed('tail', tint(noise(r, N(1.0), .8), lambda q, s: haystack(q, 2600 * np.exp(-s / .2) + 300, 1, .8)) * np.exp(-T(N(1.0)) / .2), -6, end); m.far(-16, 1.8, wait=.04, top=2600, end=300); return m.deep('floor', 'weight')
    push = np.maximum(push, .75); grow = np.minimum(1, .35 + t / .5); x = steepen(skew(tint(noise(r, n, .6), lambda q, s: haystack(q, 85, 1.5, .85)) * np.exp(.35 * slow(r, n, 5) + .3 * slow(r, n, 17)), .4), 26); m.bed('furnace', x * grow * push * shut, 2, t0); m.bed('hiss', flutter(r, noise(r, n, .8), BANDS[2:7], (15, 90), .35) * push * shut, 1, t0)
    m.bed('weight', lo(noise(r, n, .5), 60, 3) * grow * shut, 0, t0); m.hit('strike', bounce(r, blast(9, .1, 1.3), (.003, .008, .02)), 0, t0); m.hit('blow', lo(blast(34, .5, .9, .003), 110, 1), 1, t0); m.bed('strike', edge(r, 30, 800, 14000, 14), -1, t0)
    g = groan(r, 2.0, ((0, 27), (.8, 52), (1.45, 96), (2.0, 60)), .06, None, 1.5) * curve(N(2.0), (0, .1), (1.4, 1), (2.0, .3)); m.bed('steel', g, -1, .15); m.bed('spit', spit(r, d, lambda s: 30, (1, 8), (1200, 9000), .9), -7, t0)
    m.hit('part', bounce(r, blast(12, .15, 1.2), (.004, .011, .026)), 1, thru + .15); m.hit('blow', lo(blast(44, .6, .9, .003), 100, 1), 2, thru + .15); m.hit('part', struck(r, slab(r, .8, 1.2), 1.8), -3, thru + .155); m.bed('steel', groan(r, 1.7, ((0, 88), (.4, 44), (1.7, 24)), .08), -4, thru + .3)
    m.bed('tail', fire(r, 1.8, .4, 900, 110), -4, end); m.far(-13, 3, wait=.08, top=1700, end=180, swell=.6); return m.deep('weight', 'blow', 'furnace')


# ================================================================ 5. the shield, until it fails
@moment('shield', 'Shield, until it fails', {'A': ('Lake of ice', 'Hits run through it as cracks. Then it breaks.'), 'B': ('Overloaded field', 'The hum climbs under each hit. Arcs, a bang, nothing.'), 'C': ('Storm wall', 'Each hit is louder. It tears, and the wind comes in.')})
def shield(v, m):
    r = m.r; gaps = [.52, .44, .40, .31, .27, .22, .19, .15, .13, .11, .10]; times = np.cumsum([.03] + gaps); brk = times[-1] + .34; k = len(times)
    for i, t in enumerate(times):
        u = i / (k - 1); g = -9 + 7 * u; pan = r.uniform(-.7, .7); m.hit('hits', bounce(r, lo(blast(5 + 5 * u, .1, 1.2), 2600 + 2500 * u, 1), (.003, .009, .021)), g, t, pan * .6); m.hit('weight', lo(blast(20 + 14 * u, .35, 1.0, .003), 110, 1), g + 1, t)
        if v == 'A':
            for j in range(2 + int(5 * u)):
                c = disperse(np.pad(edge(r, 1.2, 300, 14000, 4)[0] + 0, (0, 200)), np.exp(r.uniform(np.log(5), np.log(26))), 1500); m.hit('ice', hi(c, 260, 1), g - 1 - 1.4 * j, t + j * r.uniform(.004, .05), np.clip(pan + r.uniform(-.5, .5), -1, 1))
            m.bed('creak', groan(r, .5, ((0, 30 + 30 * u), (.5, 60 + 60 * u)), .2, Panel(r, 9, 6, .06, .7, 240, 5000, 0, 40), 2), g - 8, t + .03)
        elif v == 'B':
            a = .10 + .22 * u; n = N(a); p = np.zeros((2, n)); s = 0.0
            while s < a - .004: place(p, edge(r, .8, 700, 15000, 5), N(s), np.exp(.5 * r.standard_normal()) * (1 - s / a) ** .5, r.uniform(-.6, .6)); s += r.uniform(.0035, .010)
            m.bed('arcs', p, g + 2, t + .004, pan)
        else: n = N(.7); m.bed('wall', tint(noise(r, n, .8), lambda q, s: haystack(q, 160 + 500 * u + 700 * np.exp(-s / .05), 1.2, .9)) * np.exp(-T(n) / (.10 + .16 * u)) * np.exp(.4 * slow(r, n, 12)), g + 1, t)
    if v == 'A':
        m.bed('ice', spit(r, .34, lambda s: 60 + 2200 * s, (.3, 2.5), (900, 12000), .8, .9, 20), -4, brk - .34); m.hit('break', bounce(r, blast(.6, .02), (.001, .0024, .005, .009), 10000), 5, brk); m.hit('break', blast(11, .12, 1.3), 5, brk); m.bed('break', edge(r, 40, 500, 15000, 18), 6, brk); m.hit('weight', lo(blast(44, .6, .9, .003), 100, 1), 7, brk)
        for j in range(26): m.hit('shards', hi(disperse(edge(r, 1.4, 300, 15000, 4), np.exp(r.uniform(np.log(3), np.log(40))), 1500), 240, 1), -3 - .35 * j + r.normal(0, 2), brk + .9 * (j / 26) ** 1.6, r.uniform(-1, 1))
        m.bed('fall', thunder(r, 4.5, 160, 1300, 3000, .5, (2, 18)), 5, brk + .04); m.bed('fall', fire(r, 1.6, .35, 3000, 200), 2, brk)
    elif v == 'B':
        n = N(brk); t = T(n); load = np.interp(t, times, np.linspace(0, 1, k)); jump = sum(np.where(t >= s, np.exp(-(t - s) / .09), 0) for s in times); f = 55 * (1 + .75 * load ** 1.5 + .06 * jump) * (1 + .003 * slow(r, n, 13)); ph = 2 * np.pi * np.cumsum(f) / SR; hum = sum(np.sin(q * ph + q * q) / q ** (1.25 - .75 * load) for q in range(1, 25)) * (1 + (.1 + .3 * load) * slow(r, n, 50)); m.bed('hum', st(hum) * (.16 + .84 * load ** 1.3), -2)
        m.bed('fry', flutter(r, noise(r, n, .8), BANDS[1:6], (30, 200), .5) * load ** 3, -5); m.hit('break', bounce(r, blast(.4, .015), (.0007, .0017, .004), 13000), 4, brk); m.hit('break', blast(13, .14, 1.2), 6, brk); m.hit('weight', lo(blast(50, .6, .9, .003), 95, 1), 7, brk); m.bed('break', edge(r, 60, 500, 15000, 22), 7, brk)
        d = N(2.3); fall = 96 * np.exp(-T(d) / .75) + 9; ph = 2 * np.pi * np.cumsum(fall) / SR; m.bed('hum', st(sum(np.sin(q * ph) / q for q in range(1, 14))) * np.exp(-T(d) / .7), -9, brk + .1); m.bed('arcs', spit(r, 1.2, lambda s: 70 * np.exp(-s / .25), (.4, 3), (1500, 14000), .8, .9), -8, brk + .15)
    else:
        w = N(brk); m.bed('strain', groan(r, brk, ((0, 21), (brk, 48)), .08, Panel(r, 9, 7, .03, .9, 240, 2600, -.2, 25)) * (T(w) / brk) ** 2, -7); q0 = N(.42); m.bed('tear', steepen(tint(noise(r, q0, .8), lambda q, s: haystack(q, 500 + 5200 * s, 1, .6)), 30) * (T(q0) / .42) ** 1.5 * (1 + .5 * np.sign(np.sin(2 * np.pi * np.cumsum(curve(q0, (0, 40), (.42, 170))) / SR))), 0, brk - .42)
        m.hit('break', bounce(r, blast(14, .2, 1.1), (.004, .011, .027)), 6, brk); m.hit('weight', lo(blast(52, .7, .8, .003), 95, 1), 7, brk); m.bed('break', edge(r, 50, 400, 12000, 20), 5, brk); d = N(3.6); t = T(d); m.bed('wind', steepen(tint(noise(r, d, .95), lambda q, s: haystack(q, 220 + 900 * np.exp(-((s - .5) / .5) ** 2), 1.1, .6)) * np.exp(.5 * slow(r, d, 2.6) + .3 * slow(r, d, 8)), 14) * np.minimum(1, t / .05) * np.exp(-np.maximum(0, t - .7) / .9), 4, brk + .02)
    m.duck([s for s in ('hits', 'ice', 'hum', 'wall') if s in m.stems and v != 'B'], brk - .02, 6); m.far(-12, 3, wait=.08, top=1900, end=190, swell=.6); return m.deep('weight')


# ================================================================ 6. rounds on your own hull, heard from inside
def cabin(r, x, t60=.34, level=-9):
    """A steel room of a few metres round your head."""
    x = bounce(r, x, (.0031, .0052, .0078, .0117, .0163), 3800, -6, .7); y = roll(r, x, t60, .004, 2600, 700, 60, 2, .1, .004); e = lambda v: np.sqrt((v ** 2).mean()); m = min(x.shape[1], y.shape[1]); x = x.copy(); x[:, :m] += y[:, :m] * db(level) * e(x) / (e(y) + 1e-9); return x


def shower(m, dur, rate, at=0.0, light=0.0, big=1.0, stem='roof', punch=2.2, base=0.0):
    """Rain on a metal roof, but each drop is a round. Patter on thin steel, fists between it, a wash behind."""
    r = m.r; x, log = hits(r, dur, rate, 11, 5, (-.35, .68), (.22, 1.7)); m.bed(stem, cabin(r, x), base + 6, at); s = np.zeros((2, N(dur) + N(.3))); w = np.zeros((2, N(dur) + N(.5)))
    for i, g, pan in log:
        if g > punch * r.uniform(.8, 1.3): q = min(1.6, (g / punch) ** .6) * big; place(s, lo(blast(3.2 * q, .05, 1.3), 5200, 1), i, .75 * q, pan * .8); place(w, lo(blast(13 * q ** .5, .16, 1.1, .001), 260, 1), i, q, pan * .3)
    if np.abs(s).max() > 0: m.hit(stem + ' fists', cabin(r, s, .3, -10), base + 1, at); m.hit(stem + ' weight', w, base - 1, at); m.deep(stem + ' weight')
    n = N(dur); lam = np.array([rate(t) for t in T(n)[::480]]).repeat(480)[:n]; wash = flutter(r, noise(r, n, .9), ((220, 480, 0), (480, 1000, -2), (1000, 2200, -4), (2200, 4500, -7), (4500, 9000, -12)), (30, 140), .3) * (lam / (lam.max() + 1e-9)) ** .8; m.bed(stem + ' wash', wash, base - 1 + light, at); return log


@moment('hull', 'Rounds on your hull', {'A': ('Tin roof', 'Drops, a shower, a downpour on thin steel.'), 'B': ('Armour', 'Heavy hail on a tank. You sit in it.'), 'C': ('Pierced', 'Rounds punch through. Air screams out of each hole.')})
def hull(v, m):
    r = m.r; d = 5.4; rain = lambda t: float(np.interp(t, (0, .9, 1.5, 2.6, 3.9, 4.6, 5.4), (5, 12, 70, 240, 480, 170, 3)))
    if v == 'A': shower(m, d, rain); n = N(d); m.bed('low', lo(noise(r, n, .5), 75, 3) * curve(n, (0, .1), (1.5, .3), (3.9, 1), (5.4, 0)), -4); m.far(-17, 1.0, wait=.01, top=1500, end=260, lumps=2); return m.deep('low')
    if v == 'B':
        slow_ = lambda t: .11 * rain(t) + 1.2; make = lambda: Panel(r, r.uniform(1.8, 3.4), r.uniform(1.2, 2.2), r.uniform(.012, .022), r.uniform(.22, .42), 260, 7500, -.1, 45); x, log = hits(r, d, slow_, 9, 5, (.2, .55), (.35, 1.9), make); m.bed('plates', cabin(r, x, .5, -8), 6)
        for i, g, pan in log:
            q = min(1.7, g ** .6); m.hit('blows', lo(blast(4.2 * q, .06, 1.3), 4200, 1), -7 + 5 * np.log2(q + .3), i / SR, pan * .7); m.hit('weight', lo(blast(21 * q ** .5, .28, 1.0, .0015), 170, 1), -5 + 5 * np.log2(q + .3), i / SR, pan * .3)
        n = N(d); m.bed('shake', lo(noise(r, n, .4), 55, 3) * curve(n, (0, .1), (1.5, .35), (3.9, 1), (5.4, 0)), 0); m.bed('strain', groan(r, 3.0, ((0, 22), (2.0, 41), (3.0, 26))), -13, 2.0); m.far(-12, 1.7, wait=.015, top=1100, end=170, lumps=3); return m.deep('weight', 'shake')
    log = shower(m, d, lambda t: .27 * rain(t), 0, 0, 1.0, 'roof', 9, -7); n = N(d + 1.1); t = T(n); holes = sorted(np.concatenate([[.12, .95, 1.45, 1.85], r.uniform(2.1, 4.3, 13)]))
    for i, s in enumerate(holes):
        pan = r.uniform(-.95, .95); p = Panel(r, 1.2, .9, .003, .2, 260, 9000, .05, 90); m.hit('punch', cabin(r, struck(r, p, .3), .3), -4, s, pan); m.hit('punch', bounce(r, blast(1.8, .03, 1.4), (.002, .005, .009), 7000), 0, s, pan * .8); m.hit('weight', lo(blast(12, .2, 1.1, .001), 260, 1), -1, s, pan * .3)
        k = N(d + .9 - s); f = np.exp(r.uniform(np.log(1900), np.log(5600))); u = T(k); air = tint(r.standard_normal(k), lambda q, z: bump(q, f * (1 - .10 * np.minimum(1, z / 3)), .10) * 1.4 + .55 * haystack(q, f * 1.6, 1.3, .8), 1024) * np.exp(.22 * slow(r, k, 9)) * (.35 + 1.4 * np.exp(-u / .10)) * np.minimum(1, u / .003) * np.minimum(1, (u[-1] - u) / .5 + .001)
        m.bed('air', st(air), -13 - 4 * r.random(), s + .004, pan)
    m.bed('wind', tint(noise(r, n, .8), lambda q, s: haystack(q, 210, 1.5, .8)) * np.clip((t - 1) / 3.3, 0, 1) ** 1.5 * np.minimum(1, (t[-1] - t) / .8), -10); m.far(-16, .9, wait=.01, top=1500, end=300, lumps=2); return m.deep('weight')


# ================================================================ 7. a ship dies
@moment('death', 'A ship dies', {'A': ('Storm', 'Pops, each louder and sooner. The break. Thunder rolls.'), 'B': ('Along the keel', 'Blasts walk through it from left to right. Then the reactor.'), 'C': ('Silence first', 'One blow out of nothing. Its pieces rain on your hull.')})
def death(v, m):
    r = m.r
    if v == 'A':
        t = 0.02
        for i, gap in enumerate((.52, .40, .30, .21, .15, .29)):
            g = -14 + 2.4 * i; q = 1 + .32 * i; pan = r.uniform(-.6, .6); m.hit('pops', bounce(r, blast(3.2 * q, .1, 1.3), (.002, .006, .014, .03), 6500), g, t, pan); m.hit('pops', blast(.5, .02), g - 3, t, pan); m.hit('weight', lo(blast(15 * q, .4, 1.0, .002), 150, 1), g + 1, t); m.bed('fire', fire(r, .5 + .1 * i, .06 * q, 2600, 220, 14), g - 1, t, pan); t += gap
        m.far(-13, 1.8, name='pops echo', wait=.05, top=1900, end=220)
        for s in m.stems: m.stems[s][:, N(t):] *= 0
        m.duck(list(m.stems), t - .10, 22, .3, .01, .10); b = t
        m.hit('break', blast(.8, .03), 1, b); m.hit('break', bounce(r, blast(13, .2, 1.1), (.004, .011, .024, .05), 5000, -3), 2, b); m.hit('weight', lo(blast(62, .9, .8, .003), 100, 1), 4, b); m.hit('weight', lo(blast(48, .8, .9, .008), 90, 1), -1, b + .23); m.bed('fire', edge(r, 60, 500, 14000, 22), 5, b); m.bed('fire', fire(r, 3.2, .62, 1700, 95, 24), 7, b)
        m.bed('thunder', thunder(r, 8.2, 420, 3600, 4000, .55, (4, 42), .6, 1.4), 8, b + .22); m.bed('thunder', thunder(r, 7.0, 900, 3800, 4000, .4, (8, 60), .6, 1.8), 5, b + 1.3); m.far(-12, 4.5, wait=.2, top=900, end=120, swell=.8); return m.deep('weight', 'thunder')
    if v == 'B':
        t, k = .02, 9
        for i in range(k):
            u = i / (k - 1); g = -11 + 8 * u; pan = -.95 + 1.9 * u; m.hit('blasts', bounce(r, blast(6 + 5 * u, .12, 1.2), (.003, .008, .019), 5600), g, t, pan); m.hit('blasts', blast(.7, .02), g - 4, t, pan); m.hit('weight', lo(blast(24 + 18 * u, .5, 1.0, .003), 120, 1), g + 1, t, pan * .4); m.bed('fire', fire(r, .9, .13 + .1 * u, 1900, 160, 18), g, t, pan)
            m.hit('steel', struck(r, slab(r, r.uniform(.5, .9), .8), 2), g - 5, t + .004, pan); m.bed('steel', groan(r, .45, ((0, r.uniform(60, 110)), (.45, 35)), .12, None, 1.7), g - 7, t + .05, pan); t += (.36, .30, .33, .25, .27, .20, .22, .17, .15)[i]
        h = .62; n = N(h); u = T(n) / h; b = t + h + .10; m.bed('draw', tint(noise(r, n, .8), lambda q, s: haystack(q, 120 * 14 ** (s / h), 1.2, 1)) * u ** 2.6, -9, b - h - .07); m.duck(['blasts', 'fire', 'steel', 'weight'], b - .05, 16, .4, .3, .5)
        m.hit('reactor', bounce(r, blast(1, .03), (.0012, .003, .007), 11000), 1, b); m.hit('reactor', blast(18, .25, 1.0), 2, b); m.hit('weight', lo(blast(75, 1.1, .8, .004), 85, 1), 4, b); m.bed('fire', edge(r, 90, 400, 15000, 26), 5, b); m.bed('fire', fire(r, 3.6, .8, 2400, 80, 28), 7, b); m.bed('steel', groan(r, 3.4, ((0, 44), (1.2, 27), (3.4, 18)), .05, slab(r, 1.4, 1.8)) * np.exp(-T(N(3.4)) / 1.5), -7, b + .8)
        m.bed('roll', thunder(r, 6.5, 260, 2600, 3500, .3, (6, 48), .5, 1.6), 6, b + .15); m.far(-10, 4.5, wait=.15, top=1100, end=130, swell=.7); return m.deep('weight', 'roll', 'steel')
    n = N(1.0); ph = 2 * np.pi * np.cumsum(118 * np.exp(-T(n) / .42) + 12) / SR; m.bed('power', st(sum(np.sin(q * ph + q) / q for q in range(1, 12))) * np.exp(-T(n) / .5) * np.minimum(1, T(n) / .02), -13, .02); b = 1.75
    m.hit('blow', blast(24, .35, 1.0), 2, b); m.hit('blow', bounce(r, blast(2, .04), (.004, .010, .022, .041), 7000, -3), 0, b); m.hit('weight', lo(blast(90, 1.3, .8, .004), 80, 1), 4, b); m.bed('fire', edge(r, 50, 400, 12000, 24), 1, b); m.bed('wave', steepen(tint(noise(r, N(3.4), .8), lambda q, s: haystack(q, 70, 1.5, 1)) * np.exp(.55 * slow(r, N(3.4), 3)), 14) * np.minimum(1, T(N(3.4)) / .04) * np.exp(-T(N(3.4)) / .8), 6, b + .04)
    rain = lambda t: float(np.interp(t, (0, .3, 1.2, 2.4, 4.0, 5.2), (1, 10, 75, 120, 26, 1))); shower(m, 5.2, rain, b + 1.25, 0, 1.5, 'pieces', 1.6, -4)
    for s, q in ((1.9, 1.2), (2.75, 1.0), (3.3, 1.5), (4.35, 1.1)): m.hit('wreck', struck(r, slab(r, .7, 1.1), 3), -7 + 2 * q, b + s, r.uniform(-.7, .7)); m.hit('weight', lo(blast(30 * q, .5, 1, .003), 110, 1), -5 + 2 * q, b + s)
    m.bed('thunder', thunder(r, 6.5, 1300, 3500, 3000, .5, (8, 55), .6, 1.7), 2, b + .8); m.far(-15, 4, wait=.2, top=900, end=130, swell=.7); return m.deep('weight', 'wave')


GOAL = {'gun': -13, 'rail': -16.5, 'missiles': -16, 'beam': -15.5, 'shield': -16.5, 'hull': -16, 'death': -15.5}  # loudest 400 ms in LUFS, the same for all versions of a moment
LONG = {'gun': 6.8, 'rail': 6.0, 'missiles': 6.4, 'beam': 5.8, 'shield': 7.4, 'hull': 7.0, 'death': 11.0}


# ================================================================ level, files, measures
def load(p):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(p), '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout; return np.frombuffer(b, '<f4').reshape(-1, 2).T.astype(float)


def kweight(x):
    """The ear's curve of BS.1770 at 48 kHz."""
    y = lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585], x, axis=-1); return lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], y, axis=-1)


def loud(x):
    """Loudest 400 ms in LUFS."""
    p = (kweight(np.pad(x, ((0, 0), (0, N(.4))))) ** 2).sum(axis=0); c = np.concatenate([[0], np.cumsum(p)]); w = N(.4); return -.691 + 10 * np.log10((c[w:] - c[:-w]).max() / w + 1e-12)


def peak(x): return 20 * np.log10(np.abs(resample_poly(x, 4, 1, axis=-1)).max() + 1e-12)


def tame(x, goal, ceiling=-1.3):
    """Bring the loudest 400 ms to `goal` LUFS. Peaks over the ceiling are lowered by a gain that moves before them, so no wave is bent. Returns the sound and how far the highest peak went down."""
    x = x * db(goal - loud(x)); most = 0.0
    for _ in range(4):
        a = np.abs(resample_poly(x, 2, 1, axis=-1)).max(axis=0).reshape(-1, 2).max(axis=1); g = np.minimum(1, db(ceiling) / np.maximum(a, 1e-9)); most += -20 * np.log10(g.min()); g = uniform_filter1d(minimum_filter1d(g, N(.005)), N(.005)); x = x * g; x = x * db(min(0.0, goal - loud(x)) if loud(x) > goal else min(1.0, goal - loud(x)))
    return x * min(1, db(ceiling) / np.abs(x).max()), most


def write(x, path, kbps=256):
    g = 1.0
    for _ in range(5):
        with tempfile.TemporaryDirectory() as d:
            wavfile.write(Path(d) / 'x.wav', SR, (x * g).T.astype(np.float32)); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', Path(d) / 'x.wav', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', '-map_metadata', '-1', '-fflags', '+bitexact', str(path)], check=True)
        p = peak(load(path))
        if p <= -1: break
        g *= db(-1.05 - p)
    return g


def make(name, v, stems=None, take=0):
    """take: another run of the same recipe, for a fight that needs two."""
    m = Mix(f'{name}.{v}', LONG[name], take); MOMENTS[name][2](v, m); y = m.out()
    if stems:
        g = .9 / max(np.abs(s).max() for s in m.stems.values())
        for k, s in m.stems.items(): wavfile.write(Path(stems) / f'{name}.{v}.{k.replace(" ", "-")}.wav', SR, (s * g).T.astype(np.float32))
    e = np.sqrt(np.maximum(0, uniform_filter1d((y ** 2).mean(axis=0), N(.05)))); y = y[:, :min(y.shape[1], np.flatnonzero(e > e.max() * db(-52))[-1] + 1)]; k = min(N(.4), y.shape[1] // 3); y[:, -k:] *= np.cos(np.linspace(0, np.pi / 2, k)) ** 2; return y / np.abs(y).max()


def job(a):
    name, v, stems, layer = a; LAYER.update(layer); return make(name, v, stems)


def measure(p):
    x = load(p); s = (np.abs(np.fft.rfft(x)) ** 2).sum(axis=0); q = np.fft.rfftfreq(x.shape[1], 1 / SR); f = 31.5 * 2.0 ** np.arange(10); o = [10 * np.log10(s[(q >= a / 2 ** .5) & (q < a * 2 ** .5)].sum() / s.sum() + 1e-9) for a in f]; l, k = loud(x), peak(x)
    return dict(name=Path(p).stem, s=x.shape[1] / SR, peak=k, loud=l, crest=k - l, bands=o, top=int(f[int(np.argmax(o))]), small=l - loud(hi(x, 250, 4)))


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0]); ap.add_argument('--out'); ap.add_argument('--only', default='', help='comma list: gun or gun.A'); ap.add_argument('--jobs', type=int, default=4); ap.add_argument('--stems', action='store_true'); ap.add_argument('--layer', action='append', default=[], metavar='MOMENT.VERSION.STEM=FILE'); ap.add_argument('--list', action='store_true'); ap.add_argument('--measure', nargs='+'); a = ap.parse_args()
    if a.list:
        for k, (t, v, _) in MOMENTS.items(): print(f'{k}: {t}. ' + ' '.join(f'{i}) {n}: {w}' for i, (n, w) in v.items()))
        return
    if a.measure:
        with ProcessPoolExecutor(a.jobs) as ex:
            for d in ex.map(measure, a.measure): print(f"{d['name']:<22}{d['s']:5.1f}s peak {d['peak']:5.1f} loud {d['loud']:6.1f} crest {d['crest']:5.1f} small {d['small']:5.1f} top {d['top']:>5} | " + ' '.join(f'{b:4.0f}' for b in d['bands']))
        return
    if not a.out: ap.error('--out is required')
    out = Path(a.out); out.mkdir(parents=True, exist_ok=True); only = [o for o in a.only.split(',') if o]; layer = dict(x.split('=', 1) for x in a.layer); names = [k for k in MOMENTS if not only or any(o.split('.')[0] == k for o in only)]
    if not names: ap.error(f'nothing matches {a.only}')
    todo = [(k, v, str(out) if a.stems else None, layer) for k in names for v in MOMENTS[k][1] if not only or k in only or f'{k}.{v}' in only]
    with ProcessPoolExecutor(a.jobs) as ex: done = dict(zip([(k, v) for k, v, *_ in todo], ex.map(job, todo)))
    for k in names:
        for i in MOMENTS[k][1]:
            if (k, i) in done: x, down = tame(done[k, i], GOAL[k]); write(x, out / f'{k}.{i}.mp3'); print(f'{k}.{i}: highest peak {down:.1f} dB down')
    print(f'{len(names)} moments -> {out}')


if __name__ == '__main__':
    main()
