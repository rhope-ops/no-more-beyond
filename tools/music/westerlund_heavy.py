#!/usr/bin/env python3
"""Westerlund sounds, round 11: the heavy set. Guns, blasts and hits with weight, made in separate layers.

Order of the Administrator (2026-12-22): guns scream and roar with thudding presence; every effect has weight and power. Example: the game Bodycam.
Each sound is a sum of layers that start on the same sample:
  attack   1 to 5 ms, broadband, over the limit of the microphone     body     80 to 400 Hz, driven hard
  drop     a deep tone that falls from 80 to 25 Hz                    roar     noise and a rough throat through moving formants, 0.4 to 4 kHz
  machine  one heavy recoil and breech, no small loose parts          tail     early echoes of hull and hall, then a long dark end
mic() is the small microphone near the gun: the hit overloads it, its gain falls, and comes back while the tail still runs.

  python3 tools/music/westerlund_heavy.py --list
  python3 tools/music/westerlund_heavy.py --out previews/westerlund/audio/sfx [--only heavy-rail,heavy-laser.B.2] [--jobs 4]
  python3 tools/music/westerlund_heavy.py --measure FILE.mp3 ...

Versions: B.1 to B.4 near (film), A.1 and A.2 through the own hull. <sound>-far: one far version, mono, dull and long. <sound>-hold: the steady middle of a
beam or a battery, for a loop. The page picks the version (previews/westerlund/sound-bus.js). The guns of a faction (heavy-exurail: WHO and
KIND) have only the four near versions; far away they use the common one. Rows go into sfx-new.json. Plan, targets and results:
docs/reviews/2026-12-22-westerlund-heavy-sound-plan.md. Own synthesis: numpy, scipy and ffmpeg; no recordings, nothing from the first game.

--measure: seconds; peak (dBFS); loud (loudest 400 ms, LUFS); hit (dB, loudest 2 ms over the level 50 to 100 ms later); attack (ms from 10% to the loudest 2 ms);
share of the energy at 25-120 Hz, 120-600, 600-4000 and above 4000 Hz; small (dB: loudness of what is above 150 Hz, for small speakers); buzz and grains as in westerlund_sfx.py.
"""
import argparse
import json
import subprocess
import tempfile
import zlib
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.ndimage import uniform_filter1d

from westerlund_sfx import SR, G_bp, N, T, buzz, calm, conv, curve, db, grains, hi, limit, lo, loud, plate, pulse, shaped, smooth_noise, space, st, wide

ROUND, PEAK, SOUNDS = 11, db(-1.8), {}


# ================================================================ layers. r: random generator
def rms(x, w=.05):
    return np.sqrt(uniform_filter1d((np.atleast_2d(x) ** 2).mean(axis=0), N(w), mode='constant').max() + 1e-12)


def drive(x, d, bias=.12):
    """Overload: the peaks are pressed flat, a little more on one side, so even a deep tone gets a rough voice that a small speaker can play."""
    p = np.abs(x).max() + 1e-9
    y = np.tanh(x / p * d + bias) - np.tanh(bias)
    return y / (np.abs(y).max() + 1e-9)


def attack(r, ms=3, top=10000):
    """The shock: full level on the first sample, torn noise, and the first half wave of pressure behind it."""
    n = N(.09); t = T(n)
    a = lo(wide(n, r, .35), top, 1) * np.exp(-t / (ms / 1000)) + .35 * lo(wide(n, r, .5), 2200, 1) * np.exp(-t / .012)
    w = np.where(t < .009, np.cos(np.pi * t / .009), 0) * 1.6 - np.exp(-((t - .013) / .005) ** 2)
    return drive(a / a.std() * .25 + w, 3.2)


def body(r, f=130, tau=.16, dur=.9, d=5):
    """The chest: a tone that falls one octave in the first 30 ms with torn noise round it, both driven until they are one mass."""
    n = N(dur); t = T(n); k = f * (1 + 1.1 * np.exp(-t / .022)); ph = 2 * np.pi * np.cumsum(k) / SR
    tone = np.cos(ph) + .6 * np.cos(ph * 1.503 + .4) + .35 * np.cos(ph * 2.27 + 1)
    z = shaped(wide(n, r, .5), lambda q, s: G_bp(q, f * 1.7, .8), 1024); z = z / z.std()
    e = np.exp(-t / tau) * .75 + .25 * np.exp(-t / (tau * 2.6))
    return drive((tone + .8 * z * (.35 + .65 * np.minimum(1, t / .006))) * e, d) * np.exp(-t / (tau * 2.2))


def drop(r, f0=82, f1=30, tau=.4, fall=.07, dur=1.6):
    """The ground moves: a deep tone falls, starts at full pressure, and is driven a little so that it is felt as one push."""
    n = N(dur); t = T(n); k = (f1 + (f0 - f1) * np.exp(-t / fall)) * r.uniform(.97, 1.03)
    return drive(np.cos(2 * np.pi * np.cumsum(k) / SR) * np.exp(-t / tau), 2.2, .05) * np.exp(-t / (tau * 1.6))


def roar(r, dur, path, up=.004, tau=.3, hold=0., rough=1., d=3.2, pitch=130):
    """A scream of gas and field. path: ((second, factor), ...) moves three formants. The throat has no even beat: its pitch and level wander fast."""
    n = N(dur); t = T(n); m = curve(n, *path)
    k = pitch * m * np.exp(.10 * smooth_noise(n, 90, r) * rough + .05 * smooth_noise(n, 9, r)); ph = np.cumsum(k) / SR
    throat = (2 * (ph % 1) - 1) + .7 * (2 * ((ph * 1.334) % 1) - 1) + .5 * (2 * ((ph * 2.51) % 1) - 1)
    z = wide(n, r, .8); x = z * (1 + .22 * rough * smooth_noise(n, 300, r)) * .8 + throat * .75; g = T(n)[::240]; mm = m[::240]
    x = shaped(x, lambda q, s: .10 / (1 + q / 500) + sum(a * G_bp(q, f * np.interp(s, g, mm), w) for f, a, w in ((420, 1.1, .5), (1050, .8, .34), (2300, .40, .3))), 1024)
    e = np.minimum(1, t / up) * np.where(t < hold, 1, np.exp(-np.maximum(t - hold, 0) / tau))
    y = drive(x / x.std() * (.4 + .6 * e) / 3.2, d) * e
    return lo(y, 5200, 2)


def machine(r, f=74, ms=7, dur=1.3, t60=.7):
    """The recoil lands: a very heavy part stops against the frame, one time. The plate is thick, so it does not ring."""
    n = N(dur); ir = plate(r, f, dur, t60, 1.5, 1500, .7, 330, 70); x = np.zeros(n); p = pulse(ms); x[:len(p)] = p
    y = conv(x, ir, dur); return drive(y, 2.6) * np.exp(-T(n) / .35)


def weight(r, f=48, tau=.16, dur=.8):
    """A soft push without an edge."""
    n = N(dur); t = T(n); return drive(np.sin(2 * np.pi * np.cumsum(f * (1 + .7 * np.exp(-t / .05))) / SR) * np.minimum(1, t / .012) * np.exp(-t / tau), 1.8)


class Heavy:
    """The sum. add(layer, level in dB, second). Levels are peak levels, because the layers have to hit together."""
    def __init__(self, world, r):
        self.w, self.r, self.l, self.grit = world, r, [], .30

    def add(self, x, level, at=0., pan=0.):
        if isinstance(level, tuple):
            level = level['AB'.index(self.w)]
        if level is not None:
            x = st(x, pan); x = x / (np.abs(x).max() + 1e-9) * db(level); k = min(N(.05), x.shape[1] // 3); x[:, -k:] *= np.linspace(1, 0, k) ** 2; self.l.append((x, N(at) if at else 0))
        return self

    # ---- short words for the second set (westerlund_heavy_rest.py). pts: ((second, Hz or factor), ...), its last second is the length. env: ((second, 0 to 1), ...)
    def _pan(self, x, pan):
        """(from, to): it crosses the room."""
        a = (np.linspace(*pan, x.shape[-1]) if isinstance(pan, tuple) else pan); x = x if x.ndim == 2 else np.stack([x, x]); return x * np.stack([np.sqrt(1 - .9 * np.asarray(a) * np.ones(x.shape[1])), np.sqrt(1 + .9 * np.asarray(a) * np.ones(x.shape[1]))])

    def _env(self, n, env):
        return uniform_filter1d(curve(n, *env), N(.006)) if env else np.minimum(1, (n - np.arange(n)) / N(.05))

    def hit(self, at=0., f=90, big=1., lev=0., edge=2., high=7500, mach=None):
        """One blow: the shock, the chest, the falling floor, and, if wanted, a heavy part that lands."""
        r = self.r; v = r.uniform(.96, 1.04); self.add(attack(r, 3 * big ** .5, high), lev + edge, at).add(body(r, f * v, .16 * big, .9 * big, 6), lev, at).add(drop(r, 78 / big ** .3 * v, 28 / big ** .3, .33 * big, .07 * big, 1.5 * big), lev, at)
        return self if mach is None else self.add(machine(r, 56 / big ** .4, 7), lev + mach, at + .004)

    def step(self, at=0., f=70, lev=0., tau=.12):
        """A heavy thing is set down with care: weight, no edge."""
        r = self.r; return self.add(weight(r, f * .62, tau * 1.2), lev, at).add(body(r, f * 1.25, tau * .7, .6, 3), lev - 3, at).add(machine(r, f * .8, 9, .9, .5), lev - 5, at)

    def mass(self, pts, at=0., lev=0., env=None, parts=((1, 1), (2.01, .7), (3.02, .45)), d=3., wob=.004, pan=0.):
        """Low tones driven until they are one body. The pitch goes from point to point."""
        n = N(pts[-1][0]); k = np.exp(curve(n, *((t, np.log(f)) for t, f in pts))) * (1 + wob * smooth_noise(n, 4, self.r)); ph = 2 * np.pi * np.cumsum(k) / SR
        x = drive(sum(a * np.sin(q * ph + i * 1.3) for i, (q, a) in enumerate(parts)), d) * self._env(n, env); return self.add(self._pan(lo(x, 1100, 2), pan), lev, at)  # no hard edge on each wave: that would be a buzz

    def wind(self, pts, at=0., lev=-4., env=None, w=.7, pan=0., d=2.6):
        """A mass of air or dust on its way."""
        n = N(pts[-1][0]); g = [p[0] for p in pts]; k = [np.log(p[1]) for p in pts]; x = shaped(wide(n, self.r, .6), lambda q, s: G_bp(q, np.exp(np.interp(s, g, k)), w), 1024); x = drive(x / x.std() * .5, d) * self._env(n, env)
        return self.add(self._pan(x, pan), lev, at)

    def cry(self, pts, at=0., lev=-4., env=None, pitch=90, rough=1., d=3.4, pan=0.):
        """The roar with its own shape in time."""
        x = roar(self.r, pts[-1][0], pts, .004, .1, pts[-1][0], rough, d, pitch); return self.add(self._pan(x * self._env(x.shape[1], env), pan), lev, at)

    def groan(self, pts, at=0., lev=-3., env=None, form=300, d=2.4, rough=.03, pan=0.):
        """Steel, bone or stone under load: a slow rough bow stroke through a body as large as a deck."""
        n = N(pts[-1][0]); k = np.exp(curve(n, *((t, np.log(f)) for t, f in pts)) + rough * smooth_noise(n, 5, self.r)); ph = np.cumsum(k) / SR; x = sum(g * drive(sum(np.sin(2 * np.pi * ph * q * i + q) / i ** .8 for i in range(1, 14)), d) for q, g in ((1, 1), (1.414, .7), (1.83, .4))); m = pts[-1][0]  # three voices that never meet: no even pulse
        return self.add(shaped(self._pan(x, pan), lambda q, s: .5 / (1 + q / 160) + .9 * G_bp(q, form * (1 + .5 * np.sin(3 * s / m)), .4) + .4 * G_bp(q, form * 3.2, .4), 2048) * self._env(n, env), lev, at)

    def draw(self, end, dur=.6, lev=-6., low=110, high=700):
        """All air is drawn in; it ends at the second `end`."""
        n = N(dur); u = T(n) / dur; return self.add(shaped(wide(n, self.r, .7), lambda q, s: G_bp(q, low * (high / low) ** (s / dur), .6), 1024) * u ** 2.5, lev, end - dur).add(lo(chord_(self.r, (55, 110, 165), dur, 9), 170, 3) * u ** 2, lev - 1, end - dur)

    def sum(self, dur):
        y = np.zeros((2, N(dur)))
        for x, i in self.l:
            m = min(x.shape[1], y.shape[1] - i)
            if m > 0:
                y[:, i:i + m] += x[:, :m]
        return y

    def mic(self, y, over=2.2, dip=.5, back=.11):
        """The microphone: the first 6 ms are pressed flat, then its gain is down and returns while the sound still runs."""
        fast = np.sqrt(np.maximum(0, uniform_filter1d((y ** 2).mean(axis=0), N(.004)))); fast = fast / (fast.max() + 1e-9); g = np.empty(len(fast)); s = 0.; c = np.exp(-32 / (back * SR)); up = 1 - np.exp(-32 / (.006 * SR))
        for i in range(0, len(fast), 32):
            q = fast[i]; s = s + (q - s) * up if q > s else s * c; g[i:i + 32] = s
        g = uniform_filter1d(1 - dip * np.concatenate([np.zeros(N(.004)), g])[:len(g)] ** .8, N(.003)); y = y * g; p = np.abs(y).max(); y = y / p
        dirt = lo(hi(np.tanh(9 * hi(y, 110, 2)), 700, 2), 5500, 1); env = np.sqrt(np.maximum(0, uniform_filter1d((y ** 2).mean(axis=0), N(.012)))); y = y + self.grit * dirt / (np.abs(dirt).max() + 1e-9) * np.minimum(1, env / (env.max() + 1e-9) * 1.3)  # what a pressed membrane adds: a torn edge over every deep part
        return np.tanh(y * over) / np.tanh(over)

    def out(self, dur, room=(2.2, 2600, -13), over=2.2, dip=.5, back=.11, early=-9, size=1.):
        """room: seconds, brightness, level of the tail. early: level of the first echoes. size: how far the walls are."""
        r = self.r; y = self.mic(self.sum(dur), over, dip, back); p = np.abs(y).max()
        if self.w == 'A':  # in the own hull: the frame carries it. Deep, close, no hall
            y = lo(y, 1500, 1); w = conv(y, plate(r, 43, .9, .7, 1.4, 900, .5, 260, 80))[:, :y.shape[1]]; y = y / np.abs(y).max() + db(-9) * w / (np.abs(w).max() + 1e-9); return .75 * y + .25 * y[::-1]
        ir = np.zeros((2, N(.16 * size + .02)))
        for i, s in enumerate((.013, .021, .034, .049, .071, .102)):  # each echo is darker and wider than the one before; soft edges, so none stands alone as a click
            k = np.hanning(N(.0012 * (1 + i))); a = N(s * size * r.uniform(.94, 1.06)); ir[i % 2, a:a + len(k)] += k / k.sum() * .8 ** i; ir[1 - i % 2, a + 90:a + 90 + len(k)] += k / k.sum() * .45 * .8 ** i
        e = lo(conv(y, ir)[:, :y.shape[1]], 2400, 1); y = y + e / (np.abs(e).max() + 1e-9) * p * db(early); t60, bright, wet = room
        w = conv(y, space(r, t60, bright, .03 * size))[:, :y.shape[1]]; w = lo(w, 3600, 1); return y + w / (rms(w) + 1e-9) * rms(y) * db(wet + 5)


def heavy(name, title, group, level=(-15, -12.5), hold=False):
    """level: loudest 400 ms for A and B. hold: also make the loop (the function gets hold=True)."""
    def reg(f):
        SOUNDS[name] = (title, group, level, f, 'near', [('A', 1), ('A', 2), ('B', 1), ('B', 2), ('B', 3), ('B', 4)]); SOUNDS[name + '-far'] = (title + ', far away', group, (None, -17), f, 'far', [('B', 1)])
        if hold:
            SOUNDS[name + '-hold'] = (title + ', steady (bed)', group, (level[0] - 2, level[1] - 2), f, 'hold', [('A', 1), ('B', 1)])
        return f
    return reg


# ================================================================ the first thirteen
def gun(h, r, f=128, deep=(84, 30), tau=.16, big=1., scream=1., rough=1., path=((0, 1.5), (.1, 1.05), (.6, .7)), breech=.13, dur=2.6, room=(2.2, 2600, -13), size=1., ms=3, mech=(-9, -14), high=10000):
    """One heavy gun. All factions use it with other numbers."""
    v = r.uniform(.95, 1.05)
    h.add(attack(r, ms, high), (-3, 2.5)); h.add(body(r, f * v, tau * big, .9 * big), (-1, -1.5)); h.add(drop(r, deep[0] * v, deep[1], .32 * big, .06 * big, 1.5 * big), (0, -2))
    h.add(roar(r, 1.9 * big, path, .003, .27 * big, .05, rough, pitch=f * 1.1), (-10, -1.5 + 20 * np.log10(scream))); h.add(machine(r, 70 / big ** .3), mech, breech * big * r.uniform(.92, 1.08)); h.add(weight(r, 44, .14 * big), (-9, -14), breech * big * 1.02)
    return h.out(dur, room, size=size)


@heavy('heavy-rail', 'Railgun, heavy', 'weapons')
def rail(h, r, hold=False):
    """The slug leaves: the field cracks, the barrel screams down one octave, and the recoil lands in the frame."""
    return gun(h, r)


@heavy('heavy-spine', 'Spine gun, heavy', 'weapons', (-13.5, -11.5))
def spine(h, r, hold=False):
    """The gun that is as long as the ship: the hit, then the whole keel roars, and a second blow comes back from the far end."""
    h.add(body(r, 61, .4, 1.6), (-5, -9), .30); h.add(drop(r, 58, 24, .7, .2, 2.2), (-5, -9), .31)
    return gun(h, r, 88, (70, 25), .22, 2.1, 1.1, 1.1, ((0, 1.6), (.12, .95), (1.6, .5)), .16, 4.6, (3.8, 2000, -11), 2.2, 5)


@heavy('heavy-siege', 'Siege beam, heavy', 'weapons', (-14, -12), True)
def siege(h, r, hold=False):
    """The beam strikes and stays: a furnace of sound that leans on you for two seconds, and then the air falls back into the hole."""
    d = 4.2 if hold else 2.1; n = N(d + .7); t = T(n); e = np.exp(-np.maximum(t - d, 0) / .12)
    low = sum(a * np.cos(2 * np.pi * np.cumsum(f * (1 + .004 * smooth_noise(n, 3, r))) / SR + r.uniform(0, 6)) for f, a in ((41, 1), (82.5, .8), (124, .5))); h.add(drive(low, 3) * e, (-2, -5))
    h.add(roar(r, d + .7, ((0, 1.25), (.25, .92), (d, .95), (d + .5, .6)), .003, .12, d, 1.2, 3.6, 118), (-9, -4)); h.add(roar(r, d + .7, ((0, .6), (d, .55)), .01, .15, d, .8, 3, 82), (-6, -6))
    if hold:
        return h.out(d + .5, (1.5, 2200, -16), 1.6, .1)
    h.add(attack(r, 5), (-2, 3)); h.add(body(r, 96, .22, 1.2), (0, 2)); h.add(drop(r, 80, 27, .5), (2, 0)); h.add(machine(r, 52), (-4, -8), d); h.add(drop(r, 60, 24, .35), (-2, -5), d); return h.out(4.6, (3.2, 2000, -11), size=1.6)


@heavy('heavy-laser', 'Laser, heavy', 'weapons', (-15, -13), True)
def laser(h, r, hold=False):
    """It burns the air open: a flat crack, then a torn roar with a deep floor. No whistle."""
    d = 4.2 if hold else .75; n = N(d + .5); t = T(n); e = np.exp(-np.maximum(t - d, 0) / .07)
    h.add(roar(r, d + .5, ((0, 1.7), (.12, 1.2), (d, 1.1), (d + .3, .7)), .002, .08, d, 1.3, 3.8, 150), (-9, -4)); h.add(drive(shaped(wide(n, r, .4), lambda q, s: G_bp(q, 150, .7), 1024), 3) * e, (-3, -6)); h.add(drive(np.cos(2 * np.pi * np.cumsum(58 * (1 + .01 * smooth_noise(n, 5, r))) / SR), 2.5) * e, (-3, -8))
    if hold:
        return h.out(d + .3, (1.0, 2400, -18), 1.6, .1)
    h.add(attack(r, 2, 8000), (-4, 3)); h.add(body(r, 150, .1, .7), (0, 1.5)); h.add(drop(r, 90, 36, .22, .04, 1), (0, 0)); h.add(machine(r, 88, 5), (-9, -13), d + .05); return h.out(2.3, (1.8, 2600, -14))


@heavy('heavy-launch', 'Missile launch, heavy', 'weapons')
def launch(h, r, hold=False):
    """The cell throws it out with one kick, then the engine lights and tears away into the dark."""
    t0 = .12; h.add(body(r, 92, .13), (0, 0)); h.add(drop(r, 72, 29, .3), (1, -1)); h.add(attack(r, 4, 7000), (-6, 4)); h.add(machine(r, 60), (-5, -9), .05)
    x = roar(r, 2.4, ((0, .8), (.2, 1.15), (2.4, .55)), .02, .62, .25, 1.3, 3.6, 98); n = x.shape[1]; h.add(x, (-10, -3), t0, curve(n, (0, -.1), (2.4, .5)))
    h.add(drive(shaped(wide(n, r, .6), lambda q, s: G_bp(q, np.interp(s, (0, 2.4), (120, 70)), .8), 1024) * np.minimum(1, T(n) / .02) * np.exp(-T(n) / .55), 3), (-5, -8), t0); return h.out(3.4, (2.8, 2200, -12), dip=.35)


def round_(r, f):
    """One flak round: short, hard, deep."""
    h = Heavy('B', r); h.add(attack(r, 2.5, 7000), 2.5); h.add(body(r, f, .085, .5, 5), 0); h.add(drop(r, 78, 34, .14, .04, .6), 0); h.add(roar(r, .5, ((0, 1.3), (.2, .8)), .002, .07, .01, 1), -8); return h.sum(.6)


@heavy('heavy-flak', 'Flak, heavy', 'defenses', (-15, -12.5), True)
def flak(h, r, hold=False):
    """A battery of heavy guns, not a rattle: three blows with room between them, and each one lands."""
    if hold:
        for b in range(4):
            for t, g, p in ((0, 0, -.3), (.42, -2, .3), (.90, -1, 0)):
                h.add(round_(r, 112 * r.uniform(.93, 1.07)) * st(np.ones(N(.6)), p) * 1.4, g, b * 1.3333 + t)
        return h.out(5.6, (1.6, 2200, -13), dip=.3)
    for t, g, p in ((0, 0, -.2), (.31, -2.5, .25), (.66, -1, 0)):
        h.add(round_(r, 112 * r.uniform(.93, 1.07)) * st(np.ones(N(.6)), p) * 1.4, g, t * r.uniform(.94, 1.06) if t else 0)
    return h.out(2.4, (2.0, 2200, -13), dip=.3)


@heavy('heavy-pd', 'Point defence, heavy', 'defenses', (-16, -13.5), True)
def pd(h, r, hold=False):
    """Small guns, but they are bolted to your ceiling: a dry crack with a fist behind it."""
    for b in range(4 if hold else 1):
        for t, g in (((0, 0), (.55, -2)) if hold else ((0, 0), (.24, -3))):
            k = b * 1.3333 + t * (1.2 if hold else 1); h.add(attack(r, 1.8, 7500), (g - 5, g), k); h.add(body(r, 168 * r.uniform(.95, 1.05), .06, .4), (g, g - 1), k); h.add(drop(r, 96, 42, .11, .03, .5), (g + 1, g - 1), k); h.add(roar(r, .4, ((0, 1.7), (.2, 1)), .002, .055, .02, 1.1, pitch=170), (g - 12, g - 6), k)
    return h.out(5.6 if hold else 1.4, (1.1, 2600, -15), dip=.3, size=.7)


@heavy('heavy-shield', 'Shield hit, heavy', 'defenses')
def shield(h, r, hold=False):
    """The field takes it: a huge soft wall is struck, bends, and pushes back with a groan in the chest."""
    h.add(attack(r, 3, 7000), (-7, 3)); h.add(body(r, 104, .2, 1.1), (0, 0)); h.add(drop(r, 88, 33, .45, .14), (1, -1)); h.add(roar(r, 1.6, ((0, .75), (.12, 1.2), (1.4, .55)), .004, .3, .04, .7, 3, 104), (-9, -5))
    n = N(1.5); t = T(n); k = 1 + .22 * np.exp(-t / .18); h.add(drive(sum(a * np.cos(2 * np.pi * np.cumsum(f * k) / SR) for f, a in ((147, 1), (220, .7), (330, .4))) * np.exp(-t / .34), 2.4), (-9, -9)); return h.out(2.9, (2.8, 2400, -12), size=1.4)


@heavy('heavy-hull', 'Hull hit, heavy', 'defenses', (-14, -12))
def hull(h, r, hold=False):
    """It is in the armor: tons of plate are struck, bend, and the blow goes through your feet."""
    h.add(attack(r, 4, 8000), (-3, 3)); h.add(body(r, 98, .19, 1.0, 6), (0, 0)); h.add(drop(r, 74, 28, .4), (1, 0)); h.add(machine(r, 58, 5, 1.6, 1.0), (-2, -3), .004); h.add(roar(r, 1.0, ((0, 1.2), (.3, .7), (1, .5)), .003, .16, .02, 1.2, 3.6, 92), (-10, -6)); h.add(body(r, 66, .16, .8), (-6, -9), .19); return h.out(2.8, (2.2, 2000, -12), size=1.2)


@heavy('heavy-impact', 'Missile impact, heavy', 'weapons', (-13.5, -11.5))
def impact(h, r, hold=False):
    """The warhead: a hard white hit, then fire that rolls over the hull and falls into the deep."""
    h.add(attack(r, 5), (-2, 4)); h.add(body(r, 84, .26, 1.4, 6), (0, 0)); h.add(drop(r, 76, 25, .6, .1, 2), (1, 0)); h.add(roar(r, 2.4, ((0, 1.35), (.15, .85), (2, .4)), .003, .36, .05, 1.4, 4, 84), (-8, -4)); h.add(body(r, 58, .3, 1.3), (-8, -12), r.uniform(.21, .27)); return h.out(3.8, (3.2, 2000, -11), size=1.6)


@heavy('heavy-death', 'Ship explosion, heavy', 'ships', (-13, -11))
def death(h, r, hold=False):
    """A ship of steel ends: the first hit, a breath, then the great one opens and rolls for a long time."""
    for t, f, g in ((0, 90, -5), (.42, 66, 0), (1.25, 54, -5)):
        big = 1 + (t == .42); h.add(attack(r, 6, 6000), (g - 3, g + 2), t); h.add(body(r, f * r.uniform(.95, 1.05), .22 * big, 1.3 * big, 6), (g, g), t); h.add(drop(r, 72, 23, .5 * big, .12 * big, 1.6 * big), (g + 1, g), t)
        h.add(roar(r, 2 * big, ((0, 1.2), (.2, .75), (2 * big, .36)), .004, .36 * big, .06, 1.5, 4, 76), (g - 8, g - 4), t)
    h.add(machine(r, 38, 12, 2.2, 1.5), (-6, -9), 1.9); return h.out(6.5, (5, 1700, -9), size=2.4)


@heavy('heavy-reactor', 'Reactor blast, heavy', 'ships', (-13, -11))
def reactor(h, r, hold=False):
    """The star in the ship gets out: the air is drawn in for a moment, then one blow without an end."""
    n = N(.5); u = T(n) / .5; h.add(shaped(wide(n, r, .6), lambda q, s: G_bp(q, 160 * 4 ** (s / .5), .7), 1024) * u ** 3, (-9, -9)); t = .52
    h.add(attack(r, 8, 8000), (0, 4), t); h.add(body(r, 58, .5, 2.6, 7), (1, 1), t); h.add(drop(r, 90, 20, 1.3, .25, 4), (2, 2), t); h.add(roar(r, 4.5, ((0, 1.8), (.25, .8), (4, .32)), .003, .85, .15, 1.6, 4.4, 70), (-7, -2), t); h.add(body(r, 47, .5, 2), (-4, -6), t + .5)
    return h.out(7.5, (6.5, 1600, -8), size=3, back=.2)


@heavy('heavy-charge', 'Weapon charge, heavy', 'weapons', (-18, -16))
def charge(h, r, hold=False):
    """Too much power goes into one place: the deck begins to lean, the coils growl upward, and it stops one moment before the shot."""
    d = 1.7; n = N(d); u = T(n) / d; k = np.exp(curve(n, (0, np.log(41)), (d, np.log(98)))); ph = 2 * np.pi * np.cumsum(k) / SR
    h.add(drive(np.sin(ph) + .7 * np.sin(2.01 * ph) + .5 * np.sin(3.02 * ph), 4) * (.15 + .85 * u ** 1.6), (0, -2)); h.add(roar(r, d, ((0, .4), (d, 1.5)), .3, .1, d, .8, 3.4, 96) * (.05 + .95 * u ** 2.2), (-10, -4)); h.add(machine(r, 66, 8), (-5, -7)); h.add(weight(r, 46), (-3, -4)); return h.out(2.2, (1.4, 2200, -16), 1.8, .15)


# ================================================================ the guns of each faction: the same weight, another source, pitch and end
def chord_(r, fs, dur, tau, d=2.6):
    """Low notes driven into one mass."""
    n = N(dur); t = T(n); return drive(sum(np.cos(2 * np.pi * f * r.uniform(.997, 1.003) * t + i) * .8 ** i for i, f in enumerate(fs)) * np.minimum(1, t / .003) * np.exp(-t / tau), d)


# who: body pitch, scream, roughness, brightness of the edge, path of the roar, room (seconds, brightness, level), grit of the microphone, words
WHO = {
    'exu': (112, 1.0, .9, 9000, ((0, 1.35), (.12, 1.0), (.8, .62)), (2.8, 2600, -11), .28, 'The Union: a great gun of a state. A low brass mass stands behind the blow, and the hall is large.'),
    'jsn': (98, .55, .6, 5500, ((0, 1.0), (.1, .75), (.5, .5)), (.9, 1500, -18), .2, 'The Navy: a gun behind a door. Dark, close and dry; a piston takes the recoil, and then nothing.'),
    'spc': (134, 1.35, 1.7, 9500, ((0, 1.25), (.2, 1.0), (1.1, .8)), (1.9, 2600, -14), .5, 'Spacers Guild: too much charge in an old barrel. Rough, torn and very loud, and the frame groans under it.'),
    'nmb': (92, 1.3, 1.1, 10000, ((0, .8), (.12, 1.0), (.55, 1.9)), (2.6, 3200, -12), .32, 'No More Beyond: a small ship with terrible power. The scream goes up, not down, as if something answers.'),
    'uic': (110, .75, .35, 10000, ((0, 1.6), (.05, 1.1), (.5, 1.0)), (1.5, 3000, -15), .12, 'UIC: exact and clean. One hard straight blow, an open fifth under it, and a controlled end.'),
    'gfd': (122, 1.05, 1.0, 9000, ((0, 1.5), (.1, 1.0), (.7, .7)), (3.4, 2800, -10), .3, 'The Federation: two barrels as one command. The second blow is a tenth of a second behind, and the empire hears it.'),
    'mma': (84, 1.6, 2.0, 7000, ((0, 1.1), (.25, .8), (1.3, .38)), (2.4, 1800, -12), .42, "Perdition's Reach: it is not only a gun. A throat the size of a room opens and roars down into the deep."),
    'cng': (110, .9, .5, 9500, ((0, 1.9), (.03, 1.2), (.4, 1.2)), (1.1, 2400, -17), .16, 'The Congress: many bodies, one thought. Four octaves strike in the same instant and are gone in the same instant.'),
}


def sign(h, r, who, f, big, at=0.):
    """What nobody else has."""
    if who == 'exu':
        h.add(chord_(r, (73, 110, 147, 220), 1.3 * big, .36 * big), -6, at)
    elif who == 'jsn':
        h.add(machine(r, 46, 9, .9, .4), -3, at + .055 * big); h.add(weight(r, 40, .1), -5, at + .06 * big)
    elif who == 'spc':
        h.add(roar(r, 1.3 * big, ((0, 1.6), (1.2, .9)), .006, .32 * big, .1, 2, 5, f * .75), -5, at); h.add(machine(r, 64, 8, 1.6, 1.1), -8, at + .2 * big)
    elif who == 'nmb':
        n = N(.75 * big); x = roar(r, .75 * big, ((0, .55), (.7 * big, 2.0)), .02, .2, .4 * big, .7, 3, 104); h.add(x * np.linspace(.35, 1, x.shape[1]), -7, at + .03)
    elif who == 'uic':
        h.add(chord_(r, (110, 165, 330), .8 * big, .17 * big, 1.8), -5, at)
    elif who == 'gfd':
        h.add(attack(r, 3), 0, at + .1 * big ** .5); h.add(body(r, f * .93, .14 * big, .8 * big), -2.5, at + .1 * big ** .5)
    elif who == 'mma':
        h.add(roar(r, 1.8 * big, ((0, .85), (.2, 1.05), (1.6, .36)), .012, .5 * big, .12, 1.8, 4.5, 88), -4, at); h.add(chord_(r, (55, 82), 1.2 * big, .3 * big), -6, at)
    elif who == 'cng':
        n = N(.34 * big); e = np.minimum(1, (n - np.arange(n)) / N(.012)); h.add(chord_(r, (55, 110, 220, 440, 880), .34 * big, .5, 3) * e, -3, at)


def arm(who, kind):
    f, scream, rough, high, path, room, grit, words = WHO[who]

    def make(h, r, hold=False):
        h.grit = grit; v = r.uniform(.96, 1.04)
        if kind in ('rail', 'spine'):
            big = 1. if kind == 'rail' else 1.9; sign(h, r, who, f * v, big)
            return gun(h, r, f * v / big ** .45, (84 / big ** .3, 30 / big ** .3), .16, big, scream, rough, tuple((t * big, q) for t, q in path), .13, 2.8 if big < 1.5 else 4.6, (room[0] * big ** .5, room[1], room[2]), 1 if big < 1.5 else 2, 3 + big, high=high)
        if kind in ('laser', 'beam'):  # the field burns: blow, torn roar, floor, end
            big = 1. if kind == 'laser' else 1.7; d = .62 if kind == 'laser' else 1.7; n = N(d + .4); t = T(n); e = np.exp(-np.maximum(t - d, 0) / .07); sign(h, r, who, f * v, big)
            h.add(attack(r, 2 + big, high), 3.5); h.add(body(r, 150 * f / 112 / big, .1 * big, .7 * big), 1); h.add(drop(r, 88 / big ** .3, 34 / big ** .3, .22 * big, .05, 1.1 * big), 0)
            h.add(roar(r, d + .4, tuple((q * d / path[-1][0], 1.25 * g) for q, g in path), .002, .08, d, rough, 3.8, 150 * f / 112), -4 + 20 * np.log10(scream)); h.add(drive(shaped(wide(n, r, .4), lambda q, s: G_bp(q, 1.25 * f / big, .7), 1024), 3) * e, -6); h.add(machine(r, 70 / big, 6), -13, d + .05)
            return h.out(2.4 if kind == 'laser' else 4.2, (room[0] * big ** .5, room[1], room[2]), size=big)
        h.add(body(r, 92 * f / 112, .13), 1); h.add(drop(r, 72, 29, .3), 0); h.add(attack(r, 4, high), 4); h.add(machine(r, 58), -10, .06); sign(h, r, who, f * v, 1.)  # the cells of a whole salvo open as one
        x = roar(r, 2.2, tuple((q * 2.2 / path[-1][0], g) for q, g in path), .02, .55, .2, rough, 3.6, 98 * f / 112); h.add(x, -5 + 20 * np.log10(scream), .11, curve(x.shape[1], (0, -.1), (2.2, .45))); return h.out(3.2, room, dip=.35)
    make.__doc__ = words
    return make


KIND = {'rail': ('railgun', 'rail'), 'spine': ('spine gun', 'spine'), 'laser': ('laser', 'laser'), 'beam': ('beam', 'siege'), 'cells': ('missile cells', 'launch')}
for _who in WHO:
    for _kind, (_word, _) in KIND.items():
        SOUNDS[f'heavy-{_who}{_kind}'] = (f'{_who.upper()}: {_word}, heavy', 'weapons', (None, -11.7 if _kind in ('spine', 'beam') else -12.8), arm(_who, _kind), 'near', [('B', v) for v in (1, 2, 3, 4)])


# ================================================================ everything else that has mass
@heavy('heavy-clamp', 'Clamp closes, heavy', 'world', (-15, -13))
def clamp(h, r, hold=False):
    """Two jaws of ten tonnes shut on the hull, and the whole ship is held."""
    h.add(attack(r, 3, 4500), (-8, 0)); h.add(machine(r, 47, 6, 1.6, 1.0), (0, 0)); h.add(body(r, 88, .12, .8), (-2, 0)); h.add(drop(r, 66, 27, .3), (0, -2)); h.add(machine(r, 60, 9), (-6, -7), .24); h.add(roar(r, .8, ((0, .7), (.7, .4)), .05, .3, .1, .6, 3, 90), (-16, -13), .28); return h.out(2.4, (2.0, 1900, -13), size=1.3)


@heavy('heavy-unclamp', 'Clamp opens, heavy', 'world', (-15, -13))
def unclamp(h, r, hold=False):
    """The jaws let go: one deep release, a storm of gas, and the weight is gone from under you."""
    h.add(attack(r, 2.5, 5000), (-9, -1)); h.add(body(r, 74, .15, .9), (-1, 0)); h.add(drop(r, 58, 24, .45), (0, 0)); h.add(roar(r, 1.6, ((0, 1.2), (.3, .9), (1.5, .5)), .01, .3, .08, .8, 3.2, 90), (-9, -4), .02); return h.out(2.4, (2.2, 2000, -13))


@heavy('heavy-tear', 'A module breaks off, heavy', 'ships', (-14, -12))
def tear(h, r, hold=False):
    """The frame gives way: it breaks with one blow, then steel as thick as a wall is torn open to the end."""
    h.add(attack(r, 5, 7500), (-4, 3)); h.add(body(r, 92, .2, 1.1, 6), (0, 0)); h.add(drop(r, 78, 26, .5), (1, -1)); x = roar(r, 1.9, ((0, .7), (.35, 1.35), (1.1, .8), (1.8, .5)), .02, .35, .55, 1.5, 4.4, 78); h.add(x, (-7, -3), .05); h.add(body(r, 64, .24, 1.1), (-3, -5), r.uniform(.62, .74)); h.add(machine(r, 41, 9, 1.8, 1.2), (-4, -7), .7); return h.out(3.6, (2.8, 2100, -11), size=1.6)


@heavy('heavy-vent', 'The air goes, heavy', 'ships', (-14, -12.5))
def vent(h, r, hold=False):
    """The hull is open: the pressure of a whole deck goes out through one hole, and pulls at everything."""
    h.add(attack(r, 5, 7000), (-5, 3)); h.add(body(r, 80, .16, 1), (0, 1)); h.add(drop(r, 70, 26, .5), (1, -1)); h.add(roar(r, 3.2, ((0, 1.3), (.3, .95), (3, .5)), .004, .8, .4, 1.1, 3.4, 82), (-6, -3)); n = N(3.2); h.add(drive(shaped(wide(n, r, .6), lambda q, s: G_bp(q, 95, .7), 1024), 3) * np.exp(-T(n) / .9), (-3, -5)); return h.out(3.9, (2.4, 2200, -13), size=1.3)


@heavy('heavy-poweroff', 'The power goes, heavy', 'world', (-15, -13))
def poweroff(h, r, hold=False):
    """One breaker as large as a man falls open, and all that turned in the ship comes down with a long low growl."""
    h.add(attack(r, 3, 6000), (-6, 2)); h.add(machine(r, 52, 5, 1.2, .8), (-1, -1)); h.add(body(r, 96, .13, .8), (-1, 0)); n = N(2.4); t = T(n); k = 2 * np.pi * np.cumsum(98 * np.exp(-t / 1.5) + 14) / SR; h.add(drive(np.sin(k) + .7 * np.sin(2.01 * k) + .5 * np.sin(3.02 * k), 4) * np.exp(-t / .8), (-1, -4)); h.add(roar(r, 2.2, ((0, .9), (2, .3)), .02, .6, .1, .5, 3, 88), (-12, -9)); return h.out(3.0, (2.4, 1900, -13), size=1.4)


@heavy('heavy-ram', 'Boarding ram, heavy', 'boarding', (-13, -11))
def ram(h, r, hold=False):
    """Forty tonnes come through the wall: the blow throws the deck up, and the armour bends round the head of the ram."""
    h.add(attack(r, 6, 7000), (0, 4)); h.add(body(r, 72, .28, 1.5, 7), (1, 1)); h.add(drop(r, 72, 23, .7, .1, 2), (2, 1)); h.add(machine(r, 44, 8, 2, 1.4), (0, -3), .01); h.add(roar(r, 1.8, ((0, 1.1), (.4, .75), (1.7, .5)), .01, .4, .3, 1.5, 4.4, 74), (-6, -4), .06); h.add(machine(r, 36, 12, 1.6, 1), (-3, -7), .62); return h.out(3.6, (2.6, 1900, -11), size=1.5)


@heavy('heavy-hatch', 'Hatch blown, heavy', 'boarding', (-14, -12))
def hatch(h, r, hold=False):
    """A charge in a small room: the air is a fist, and then the door comes down flat."""
    h.add(attack(r, 4), (-2, 4)); h.add(body(r, 112, .14, .8, 7), (0, 1)); h.add(drop(r, 84, 30, .3), (0, -1)); h.add(roar(r, .9, ((0, 1.4), (.2, .8)), .003, .14, .03, 1.2, 4, 105), (-9, -4)); h.add(machine(r, 49, 10, 1.4, .8), (-2, -5), r.uniform(.42, .5)); return h.out(2.6, (1.5, 2400, -11), size=.7)


@heavy('heavy-fall', 'The shield falls, heavy', 'defenses', (-13.5, -11.5))
def shieldfall(h, r, hold=False):
    """The wall that carried everything breaks: a huge blow, and the field goes down past you like a building."""
    h.add(attack(r, 5, 8000), (-2, 4)); h.add(body(r, 90, .26, 1.4, 6), (0, 0)); h.add(drop(r, 92, 24, .9, .3, 2.4), (2, 0)); h.add(roar(r, 2.6, ((0, 1.5), (.3, 1.0), (2.4, .35)), .004, .55, .12, 1, 3.8, 98), (-7, -3)); n = N(2.2); t = T(n); k = np.exp(-t / 1.1); h.add(drive(sum(a * np.cos(2 * np.pi * np.cumsum(f * k) / SR) for f, a in ((220, 1), (165, .8), (330, .5))) * np.exp(-t / .6), 2.6), (-7, -8)); return h.out(3.9, (3.2, 2200, -11), size=1.8)


@heavy('heavy-glance', 'A round glances off, heavy', 'defenses')
def glance(h, r, hold=False):
    """It hits at a flat angle: the plate takes one hard blow, and the round goes away with a torn low howl."""
    h.add(attack(r, 3, 9000), (-4, 3)); h.add(body(r, 126, .12, .8, 6), (0, 0)); h.add(drop(r, 80, 32, .24), (0, -2)); h.add(machine(r, 72, 4), (-3, -7)); h.add(roar(r, 1.1, ((0, 1.5), (.9, .6)), .01, .22, .08, .7, 3.4, 150), (-11, -4), .02, np.linspace(-.1, .6, N(1.1))); return h.out(2.4, (2.2, 2400, -13))


@heavy('heavy-rock', 'Rock breaks, heavy', 'world', (-13.5, -11.5))
def rock(h, r, hold=False):
    """A mountain in space splits: the crack goes through it, and the halves grind apart."""
    h.add(attack(r, 6, 5500), (-3, 3)); h.add(body(r, 62, .3, 1.5, 7), (0, 0)); h.add(drop(r, 64, 22, .8, .14, 2.2), (2, 1)); h.add(roar(r, 2.4, ((0, .95), (.3, .6), (2.2, .38)), .01, .5, .2, 1.4, 4, 72), (-7, -4)); h.add(body(r, 50, .28, 1.3), (-3, -7), r.uniform(.33, .42)); return h.out(3.7, (3.0, 1500, -11), size=2)


@heavy('heavy-keel', 'The keel bends, heavy', 'ships', (-15, -13.5))
def keel(h, r, hold=False):
    """The whole ship is a bow under load: it groans from end to end, deep and slow, and then it holds."""
    n = N(3.0); t = T(n); k = np.exp(curve(n, (0, np.log(50)), (1.1, np.log(68)), (3, np.log(44)))) * np.exp(.03 * smooth_noise(n, 5, r)); ph = np.cumsum(k) / SR; saw = sum(np.sin(2 * np.pi * ph * i) / i ** .8 for i in range(1, 14)); e = np.sin(np.pi * np.clip(t / 3, 0, 1)) ** .7
    h.add(shaped(st(drive(saw, 2.4)), lambda q, s: .5 / (1 + q / 160) + .9 * G_bp(q, 250 + 160 * np.sin(s * 1.1), .4) + .4 * G_bp(q, 900, .4), 2048) * e, (0, 0)); h.add(machine(r, 38, 12, 1.8, 1.4), (-1, -2)); h.add(drop(r, 52, 25, .6), (-2, -4)); h.add(machine(r, 45, 10, 1.6, 1.2), (-6, -8), r.uniform(1.3, 1.6)); return h.out(3.8, (3.2, 1600, -11), size=2)


@heavy('heavy-jump', 'Folder jump, heavy', 'world', (-13.5, -11.5))
def jump(h, r, hold=False):
    """Space shuts like a vault: the air is drawn in, one blow without any edge of metal, and a wave comes back through the hull."""
    n = N(.68); u = T(n) / .68; h.add(shaped(wide(n, r, .7), lambda q, s: G_bp(q, 120 * 6 ** (s / .68), .6), 1024) * u ** 2.5, (-8, -7)); h.add(chord_(r, (55, 110, 165), .68, 9) * u ** 2, (-6, -9)); t = .7
    h.add(attack(r, 6, 7000), (-3, 3), t); h.add(body(r, 66, .3, 1.6, 6), (0, 0), t); h.add(drop(r, 98, 21, 1, .2, 2.8), (2, 1), t); h.add(roar(r, 2.2, ((0, 1.6), (.2, .8), (2, .45)), .004, .45, .06, .8, 3.6, 92), (-9, -5), t); h.add(chord_(r, (82, 123, 247), 2, .5), (-7, -9), t + .05); return h.out(4.6, (4, 2000, -10), size=2.2)


@heavy('heavy-plasma', 'Plasma, heavy', 'weapons')
def plasma(h, r, hold=False):
    """The coils let go with a clap, and a ball of burning gas as large as a truck rolls away."""
    h.add(attack(r, 4, 8000), (-3, 3)); h.add(body(r, 100, .18, 1.0, 6), (0, 0)); h.add(drop(r, 80, 28, .4), (0, -1)); x = roar(r, 2.1, ((0, 1.1), (.2, .9), (2, .42)), .006, .5, .15, 1.7, 4.6, 86); h.add(x, (-6, -2), .02, np.linspace(-.15, .45, x.shape[1])); return h.out(3.2, (2.4, 2200, -12))


@heavy('heavy-gravity', 'Gravity gun, heavy', 'weapons', (-13, -11))
def gravity(h, r, hold=False):
    """The floor falls three octaves. It has no flame and no steel: only weight, and the room is bent round it."""
    h.add(attack(r, 8, 3500), (-5, 2)); h.add(drop(r, 150, 19, 1.3, .28, 3.6), (3, 3)); h.add(body(r, 52, .5, 2.4, 7), (0, 1)); n = N(2.8); t = T(n); k = np.exp(-t / .9); h.add(drive(sum(np.cos(2 * np.pi * np.cumsum(f * (.25 + .75 * k)) / SR) * a for f, a in ((294, 1), (441, .6), (147, .9))) * np.exp(-t / .8), 3.4), (-8, -4)); h.add(roar(r, 2.6, ((0, 1.7), (1.8, .3)), .01, .6, .1, .5, 3.6, 90), (-12, -7)); return h.out(4.6, (4.5, 1700, -9), size=2.5)


@heavy('heavy-plate', 'A heavy part is set down', 'world', (-15.5, -13.5))
def plate_(h, r, hold=False):
    """Twenty tonnes meet the frame, exactly flat."""
    h.add(attack(r, 3, 4000), (-9, -1)); h.add(machine(r, 54, 8, 1.4, .8), (0, 0)); h.add(body(r, 82, .1, .7), (-2, -1)); h.add(drop(r, 60, 29, .26), (0, -2)); return h.out(2.0, (1.9, 1800, -13), size=1.3)


@heavy('heavy-line', 'A line parts, heavy', 'boarding', (-15, -13))
def line_(h, r, hold=False):
    """A cable as thick as a leg parts under full load: a crack like a gun, and the ship swings free."""
    h.add(attack(r, 2.5, 9000), (-3, 3)); h.add(body(r, 118, .11, .8, 6), (0, 0)); h.add(drop(r, 76, 30, .3), (0, -2)); h.add(roar(r, 1.2, ((0, 1.6), (.2, 1.0), (1.1, .5)), .005, .24, .05, 1, 3.6, 120), (-10, -4)); h.add(weight(r, 38, .3, 1.2), (-3, -7), .28); return h.out(2.5, (2.2, 2400, -12))


def key(name, title, f, level, words, notes=((0, 0),), snap=1.):
    """The interface: a switch of an armoured console. Short and dry, with a small weight behind each touch. No beep."""
    def make(h, r, hold=False):
        h.grit = .12; v = r.uniform(.98, 1.02)
        for at, up in notes:
            k = f * v * 2 ** (up / 12); h.add(attack(r, 1.2, 5000), -5 + 20 * np.log10(snap), at); h.add(body(r, k, .045, .3, 2.6), 0, at); h.add(chord_(r, (k * 2, k * 3), .3, .07, 1.6), -6, at); h.add(weight(r, 62, .05, .3), -3, at)
        return h.out(notes[-1][0] + .55, (.5, 2400, -18), 1.5, .2, size=.5)
    make.__doc__ = words; SOUNDS[name] = (title, 'interface', (level - 2, level), make, 'near', [(w, v) for w, n in (('A', 2), ('B', 4)) for v in range(1, n + 1)])


key('heavy-uiselect', 'Interface: select, heavy', 128, -21, 'A thick key goes down.'); key('heavy-uiconfirm', 'Interface: confirm, heavy', 110, -19.5, 'Two keys, the second a fifth higher: it is locked in.', ((0, 0), (.11, 7)))
key('heavy-uicannot', 'Interface: not possible, heavy', 87, -19.5, 'A bolt that does not move, two times.', ((0, 0), (.13, -1)), .7); key('heavy-uiwarning', 'Interface: warning, heavy', 98, -17, 'Three hard blows on the hull of the console. You look up.', ((0, 6), (.22, 0), (.44, 6)), 1.4)


def engine(who):
    """The drive of a faction: it lights with a kick, and its hold is an even roar for a loop."""
    f, scream, rough, high, path, room, grit, words = WHO[who]

    def make(h, r, hold=False):
        d = 5.0 if hold else 1.9; n = N(d + .6); t = T(n); e = np.exp(-np.maximum(t - d, 0) / .25); h.grit = grit * .6; big = f / 112; p = .78 if who in ('jsn', 'mma') else 1.12 if who in ('nmb', 'uic') else .95
        low = sum(a * np.cos(2 * np.pi * np.cumsum(q * big * (1 + .003 * smooth_noise(n, 3, r))) / SR + i) for i, (q, a) in enumerate(((44, 1), (66, .7), (110, .45)))); up = 1 if hold else np.minimum(1, .3 + t / .35)
        h.add(drive(low, 2.6) * e * up, -2); h.add(roar(r, d + .6, ((0, p), (d, p)), .02, .25, d, rough * .7, 3.2, 84 * big) * up, -7 + 14 * np.log10(scream)); h.add(drive(shaped(wide(n, r, .5), lambda q, s: G_bp(q, 170 * big, .8), 1024), 2.5) * e * up, -5)
        if hold:
            return h.out(d + .3, (1, 1800, -18), 1.5, .1)
        h.add(attack(r, 4, high * .7), 1); h.add(body(r, 78 * big, .16, .9), 1); h.add(drop(r, 66, 27, .4), 1); return h.out(3.2, room, dip=.3, size=1.4)
    make.__doc__ = 'The drive. ' + words; return make


for _who in WHO:
    _e = engine(_who); SOUNDS[f'heavy-{_who}drive'] = (f'{_who.upper()}: drive, heavy', 'world', (None, -14.5), _e, 'near', [('B', v) for v in (1, 2, 3, 4)]); SOUNDS[f'heavy-{_who}drive-hold'] = (f'{_who.upper()}: drive, steady (bed)', 'world', (None, -18), _e, 'hold', [('B', 1)])
SOUNDS['heavy-drive-far'] = ('A drive, far away', 'world', (None, -19), engine('exu'), 'far', [('B', 1)])


# ================================================================ files
def balance(y, low=(.36, .56), mid=.13, top=.012):
    """Deep, but not only deep: the drop below 120 Hz keeps to its share, and the scream (600 to 4000 Hz) and the edge (over 4000 Hz) get at least theirs."""
    q = np.fft.rfftfreq(y.shape[1], 1 / SR); share = lambda x: (lambda e: [e[(q >= a) & (q < b)].sum() / e.sum() for a, b in ((25, 120), (600, 4000), (4000, 24000))])((np.abs(np.fft.rfft(x)) ** 2).sum(axis=0))
    for _ in range(6):
        d, m, t = share(y)
        if d > low[1] or d < low[0]:
            y = y + (np.clip(((low[1] if d > low[1] else low[0]) / d) ** .5 * ((1 - d) / (1 - min(max(d, low[0]), low[1]))) ** .5, .5, 1.6) - 1) * lo(y, 105, 2)
        if m < mid:
            y = y + (min((mid / m) ** .5, 1.7) - 1) * lo(hi(y, 700, 1), 3800, 1)
        if t < top:
            y = y + (min((top / t) ** .5, 1.7) - 1) * hi(y, 4500, 1)
    return y


def finish(y, level, near=True):
    """Set the loudness, keep the first milliseconds: only peaks over the ceiling are pressed."""
    y = hi(y, 24, 2); y = y - y.mean(axis=1, keepdims=True)
    for _ in range(4):
        y = y * db(level - loud(limit(y, PEAK)))
        y = np.where(np.abs(y) > PEAK * .7, np.sign(y) * PEAK * (.7 + .3 * np.tanh((np.abs(y) / PEAK - .7) / .3)), y)
    return y


def render(name, world, version):
    title, group, level, f, kind, _ = SOUNDS[name]; r = np.random.default_rng(zlib.crc32(f'heavy.{name}.{world}.{version}'.encode())); h = Heavy(world, r)
    y = f(h, r, hold=kind == 'hold')
    if world == 'B' and name != 'heavy-charge' and group != 'interface':
        y = balance(y, **getattr(f, 'shares', {}))
    if getattr(f, 'soft', 0):  # only tones: what is above came from the overload, as loose ticks
        y = lo(y, f.soft, 3)
    if kind == 'far':  # kilometres away: the top is gone, the hit is round, the end is long
        m = y.mean(axis=0); m = hi(lo(np.pad(m, (0, N(1.2))), 800, 1), 150, 1); m = lo(m, f.far_low, 2) if hasattr(f, 'far_low') else m; k = np.hanning(N(.009)); m = np.convolve(m, k / k.sum(), 'same'); w = conv(m, space(r, 4.2, 900, .06)).mean(axis=0)[:len(m)]; y = st(m / np.abs(m).max() + db(-4) * w / np.abs(w).max())
        y = y[:, N(.004):]
    if kind != 'hold':
        w = N(.05); e = np.sqrt(np.convolve((y ** 2).mean(axis=0), np.ones(w) / w, 'same')); y = y[:, :np.flatnonzero(e > e.max() * db(-46))[-1] + 1]; k = min(N(.35), y.shape[1] // 2); y[:, -k:] *= np.cos(np.linspace(0, np.pi / 2, k)) ** 2
    y = finish(y, level['AB'.index(world)]); return finish(calm(y), level['AB'.index(world)]) if buzz(y)[0] > .08 or grains(y) > 8 else y


def decode(p):
    return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout, '<f4').reshape(-1, 2).T.astype(float)


def job(a):
    name, world, version, out = a; title, group, _, f, kind, _ = SOUNDS[name]; path = Path(out) / f'{name}.{world}.{version}.mp3'; y = render(name, world, version); g = 1.
    for _ in range(5):  # the encoder can overshoot: lower the level until the decoded peak is -1 dBFS or less
        with tempfile.TemporaryDirectory() as d:
            wavfile.write(Path(d) / 'x.wav', SR, (y * g).T.astype(np.float32) if kind != 'far' else (y[0] * g).astype(np.float32))
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', Path(d) / 'x.wav', '-c:a', 'libmp3lame', '-b:a', {'far': '56k', 'near': '128k', 'hold': '112k'}[kind] if world == 'B' else '72k', '-map_metadata', '-1', '-fflags', '+bitexact', path], check=True)
        over = np.abs(decode(path)).max() / db(-1)
        if over <= 1:
            break
        g *= .99 / over
    return dict(sound=name, title=title, world=world, version=version, file=path.name, seconds=round(y.shape[1] / SR, 2), idea=' '.join(f.__doc__.split()), group=group, round=ROUND, **({} if kind == 'near' else {'part': kind}))


def measure(p):
    x = decode(p); e = np.sqrt(np.convolve((x ** 2).mean(axis=0), np.ones(96) / 96, 'same')); k = int(e.argmax()); low = np.flatnonzero(e[:k + 1] < .1 * e[k]); late = x[:, k + N(.05):k + N(.1)]
    s = (np.abs(np.fft.rfft(x)) ** 2).sum(axis=0); q = np.fft.rfftfreq(x.shape[1], 1 / SR); part = [100 * s[(q >= a) & (q < b)].sum() / s.sum() for a, b in ((25, 120), (120, 600), (600, 4000), (4000, 24000))]
    return [Path(p).name, *(round(float(v), 1) for v in (x.shape[1] / SR, 20 * np.log10(np.abs(x).max()), loud(x), 20 * np.log10(e[k] / (np.sqrt((late ** 2).mean()) + 1e-9)) if late.size else 0, (k - (low[-1] if len(low) else 0)) / SR * 1000)), '/'.join(f'{v:.0f}' for v in part), round(float(loud(hi(x, 150, 4))), 1), round(float(buzz(x)[0]), 2), int(grains(x))]


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0]); ap.add_argument('--out', help='folder for the MP3 files'); ap.add_argument('--only', default='', help='comma list: heavy-rail or heavy-rail.B or heavy-rail.B.2'); ap.add_argument('--jobs', type=int, default=1); ap.add_argument('--list', action='store_true'); ap.add_argument('--measure', nargs='+', metavar='MP3'); a = ap.parse_args()
    if a.list:
        for name, (title, group, _, f, kind, v) in SOUNDS.items():
            print(f'{group}: {name} ({len(v)}): {title}. {f.__doc__ if kind == "near" else ""}')
        return
    if a.measure:
        print('| file | s | peak | loud | hit dB | attack ms | 25-120/-600/-4k/over % | small | buzz | grains |\n|' + '---|' * 10)
        with ProcessPoolExecutor(a.jobs) as ex:
            for m in ex.map(measure, a.measure):
                print('| ' + ' | '.join(map(str, m)) + ' |')
        return
    if not a.out:
        ap.error('--out is required')
    out = Path(a.out); out.mkdir(parents=True, exist_ok=True); only = [o.strip() for o in a.only.split(',') if o.strip()]
    todo = [(s, w, v, str(out)) for s, d in SOUNDS.items() for w, v in d[5] if not only or any(f'{s}.{w}.{v}.'.startswith(o + '.') for o in only)]
    if not todo:
        ap.error(f'nothing matches --only {a.only}')
    with ProcessPoolExecutor(a.jobs) as ex:
        rows = list(ex.map(job, todo))
    book = out.parent / 'sfx-new.json'; old = json.loads(book.read_text()) if book.exists() else []; key = lambda x: (x['sound'], x['world'], x['version']); new = {key(x): x for x in rows}
    rows = [new.pop(key(x), x) for x in old] + list(new.values()); book.write_text(json.dumps(rows, indent=1) + '\n'); print(f'{len(todo)} files -> {out}; {len(rows)} rows in {book}')


if __name__ == '__main__':
    main()
