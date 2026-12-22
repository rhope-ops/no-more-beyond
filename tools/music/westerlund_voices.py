#!/usr/bin/env python3
"""Westerlund sound engine: instruments, rooms, drums and mastering for westerlund_score.py. Not run by hand.

  python3 tools/music/westerlund_voices.py --selftest     each instrument plays one note; prints its pitch error, peak and time

Everything here is synthesized with numpy, scipy and numba; nothing is imported or copied from the older music scripts.

Two kinds of instrument:
  line(ctl, seed, ...)          one breath of music: `ctl` holds pitch, loudness and vibrato as curves over the whole phrase, so notes
                                join by a slide and a dip, as on a bow or in a throat
  hit(midi, seconds, vel, seed) struck, plucked or gated notes
Both return a (2, n) float32 array at 44.1 kHz. Seeds are explicit, so a render repeats exactly.
"""
import sys, time
import numpy as np
from numba import njit
from scipy import fft as sf
from scipy.ndimage import minimum_filter1d, uniform_filter1d
from scipy.signal import resample_poly

SR = 44100
F32 = np.float32
RNG = np.random.default_rng


def hz(m):
    return 440.0 * 2.0 ** ((np.asarray(m, float) - 69) / 12)


def amp(x):
    return 10 ** (x / 20)


# ============================================================ kernels (they release the lock, so notes render in threads)
@njit(nogil=True, cache=True, fastmath=True)
def _saws(f, det, ph, gl, gr, vr, vd, von, square):
    """Band-limited saws (or squares) in unison. det[v, k] is a slow drift in ratio, one point for each 2048 samples."""
    n = len(f)
    out = np.zeros((2, n), np.float32)
    for v in range(len(ph)):
        p, q, w = ph[v], ph[v] * 6.2831, 6.28318 * vr[v] / 44100
        for i in range(n):
            k = i >> 11
            u = (i & 2047) / 2048
            d = det[v, k] * (1 - u) + det[v, k + 1] * u
            q += w
            dp = f[i] * d * (1 + vd[v] * von[i] * np.sin(q)) / 44100
            p += dp
            if p >= 1:
                p -= 1
            s = 2 * p - 1
            if p < dp:
                t = p / dp
                s -= t + t - t * t - 1
            elif p > 1 - dp:
                t = (p - 1) / dp
                s -= t * t + t + t + 1
            if square > 0:
                r = p + .5 if p < .5 else p - .5
                z = 2 * r - 1
                if r < dp:
                    t = r / dp
                    z -= t + t - t * t - 1
                elif r > 1 - dp:
                    t = (r - 1) / dp
                    z -= t * t + t + t + 1
                s -= square * z
            out[0, i] += gl[v] * s
            out[1, i] += gr[v] * s
    return out


@njit(nogil=True, cache=True, fastmath=True)
def _ladder(x, fc, res, drive):
    """Four-pole low-pass with resonance and soft saturation; fc is a curve."""
    out = np.empty_like(x)
    for c in range(x.shape[0]):
        a = b = d = e = 0.0
        g = 0.0
        for i in range(x.shape[1]):
            if i % 16 == 0:
                g = np.tan(3.14159 * min(max(fc[i], 20.0), 19000.0) / 44100)
                g1 = g / (1 + g)
                h = 1 / (1 + g)
            k = 4 * res
            s = h * (g1 * (g1 * (g1 * a + b) + d) + e)
            u = np.tanh((drive * x[c, i] * (1 + .5 * k) - k * s) / (1 + k * g1 ** 4))
            y = u
            v = (y - a) * g1; y = v + a; a = y + v
            v = (y - b) * g1; y = v + b; b = y + v
            v = (y - d) * g1; y = v + d; d = y + v
            v = (y - e) * g1; y = v + e; e = y + v
            out[c, i] = y
    return out


@njit(nogil=True, cache=True, fastmath=True)
def _svf(x, fc, q, mode):
    """Two-pole filter with a curve for its corner. mode 0 low, 1 band, 2 high."""
    out = np.empty_like(x)
    for c in range(x.shape[0]):
        s1 = s2 = 0.0
        g = a1 = 0.0
        k = 1 / q
        for i in range(x.shape[1]):
            if i % 16 == 0:
                g = np.tan(3.14159 * min(max(fc[i], 16.0), 20000.0) / 44100)
                a1 = 1 / (1 + g * (g + k))
            v3 = x[c, i] - s2
            v1 = a1 * (s1 + g * v3)
            v2 = s2 + g * v1
            s1 = 2 * v1 - s1
            s2 = 2 * v2 - s2
            out[c, i] = v2 if mode == 0 else (v1 * k if mode == 1 else x[c, i] - k * v1 - v2)
    return out


@njit(nogil=True, cache=True, fastmath=True)
def _modes(n, f, a, t60, ph, gl, gr):
    """A struck body: decaying sines."""
    out = np.zeros((2, n), np.float32)
    for m in range(len(f)):
        w = 6.283185307 * f[m] / 44100
        r = np.exp(-6.9078 / (t60[m] * 44100))
        c, s = r * np.cos(w), r * np.sin(w)
        x, y = a[m] * np.cos(ph[m]), a[m] * np.sin(ph[m])
        end = min(n, int(t60[m] * 44100 * 1.4))
        for i in range(end):
            out[0, i] += gl[m] * y
            out[1, i] += gr[m] * y
            x, y = c * x - s * y, s * x + c * y
    return out


@njit(nogil=True, cache=True, fastmath=True)
def _bank(f, a, ph, gl, gr):
    """Sines whose pitch and level move: f[m, k] and a[m, k] have one point for each 512 samples."""
    n = (f.shape[1] - 1) * 512
    out = np.zeros((2, n), np.float32)
    for m in range(f.shape[0]):
        p = ph[m]
        for i in range(n):
            k = i >> 9
            u = (i & 511) / 512
            p += 6.283185307 * (f[m, k] * (1 - u) + f[m, k + 1] * u) / 44100
            if p > 6.283185307:
                p -= 6.283185307
            s = np.sin(p) * (a[m, k] * (1 - u) + a[m, k + 1] * u)
            out[0, i] += gl[m] * s
            out[1, i] += gr[m] * s
    return out


@njit(nogil=True, cache=True, fastmath=True)
def _smooth(x, up, down, y0):
    out = np.empty_like(x)
    y = y0
    for i in range(len(x)):
        y += (x[i] - y) * (up if x[i] > y else down)
        out[i] = y
    return out


@njit(nogil=True, cache=True, fastmath=True)
def _chorus(x, rate, depth, base, seed):
    """Three moving copies on a ring. The rates are whole turns of the ring, so it stays seamless."""
    n = x.shape[1]
    out = np.zeros_like(x)
    for v in range(3):
        w = 6.283185307 * max(1, round(rate * (1 + .17 * v) * n / 44100)) / n
        for i in range(n):
            d = base + depth * (1 + np.sin(w * i + 2.1 * v + seed))
            j = int(d)
            u = d - j
            a, b = (i - j) % n, (i - j - 1) % n
            out[0, i] += (x[0, a] * (1 - u) + x[0, b] * u) * (.45 if v == 1 else (.62 if v == 0 else .1))
            out[1, i] += (x[1, a] * (1 - u) + x[1, b] * u) * (.45 if v == 1 else (.62 if v == 2 else .1))
    return out


@njit(nogil=True, cache=True, fastmath=True)
def _biquads(x, sos):
    out = np.empty_like(x)
    s1, s2 = np.zeros(len(sos)), np.zeros(len(sos))
    for c in range(x.shape[0]):
        s1[:], s2[:] = 0, 0
        for i in range(x.shape[1]):
            y = float(x[c, i]) + 1e-18
            for k in range(len(sos)):
                u = y
                y = sos[k, 0] * u + s1[k]
                s1[k] = sos[k, 1] * u - sos[k, 4] * y + s2[k]
                s2[k] = sos[k, 2] * u - sos[k, 5] * y
            out[c, i] = y
    return out


# ============================================================ fixed filters
def _rbj(kind, fc, g=0.0, q=.707):
    a, w = 10 ** (g / 40), 2 * np.pi * min(fc, SR * .46) / SR
    c, al = np.cos(w), np.sin(w) / (2 * q)
    if kind == 'peak':
        b, d = (1 + al * a, -2 * c, 1 - al * a), (1 + al / a, -2 * c, 1 - al / a)
    elif kind == 'lp':
        b, d = ((1 - c) / 2, 1 - c, (1 - c) / 2), (1 + al, -2 * c, 1 - al)
    elif kind == 'hp':
        b, d = ((1 + c) / 2, -1 - c, (1 + c) / 2), (1 + al, -2 * c, 1 - al)
    elif kind == 'bp':
        b, d = (al, 0, -al), (1 + al, -2 * c, 1 - al)
    else:
        r = 2 * np.sqrt(a) * al
        s = 1 if kind == 'ls' else -1
        b = (a * (a + 1 - s * (a - 1) * c + r), s * 2 * a * (a - 1 - s * (a + 1) * c), a * (a + 1 - s * (a - 1) * c - r))
        d = (a + 1 + s * (a - 1) * c + r, -s * 2 * (a - 1 + s * (a + 1) * c), a + 1 + s * (a - 1) * c - r)
    return np.array([*b, *d]) / d[0]


def eq(x, *bands):
    """eq(x, ('hp', 90), ('peak', 400, -3, 1), ('hs', 6000, -4))"""
    return _biquads(np.ascontiguousarray(x, F32), np.array([_rbj(*b) for b in bands]))


def ring_eq(x, *bands):
    """The same on a ring: the filter starts with the end of the ring."""
    k = min(x.shape[1], SR * 2)
    return eq(np.concatenate([x[:, -k:], x], 1), *bands)[:, k:]


def drive(x, d, mix=1.0):
    y = resample_poly(x, 2, 1, axis=-1)
    y = np.tanh(y * d) / np.tanh(d)
    return (mix * resample_poly(y, 1, 2, axis=-1)[..., :x.shape[-1]] + (1 - mix) * x).astype(F32)


# ============================================================ control curves
class Ctl:
    """A phrase as curves: f (Hz), a (0..1), von (vibrato 0..1), n samples; notes = [(start s, seconds, midi, vel)]."""
    def __init__(self, notes, attack=.08, release=.3, glide=.05, dip=.45, swell=.15, vib_wait=.3, scoop=0.0, fall=0.0):
        end = notes[-1][0] + notes[-1][1]
        self.notes, self.gate = notes, int(end * SR)
        self.n = n = int((end + release * 1.6) * SR)
        pitch, level, von = np.empty(n), np.empty(n), np.empty(n)
        self.age = np.empty(n)
        for i, (t, d, m, v) in enumerate(notes):
            a, b = int(t * SR), n if i == len(notes) - 1 else int(notes[i + 1][0] * SR)
            u = np.arange(b - a) / SR
            pitch[a:b] = m
            arch = np.sin(np.pi * np.clip(u / max(d, .05), 0, 1)) ** 1.3
            level[a:b] = v * (1 - swell + swell * 1.3 * arch)
            von[a:b] = np.clip((u - vib_wait) / .7, 0, 1) if d > vib_wait + .15 else 0
            self.age[a:b] = u
        k = 1 - np.exp(-1 / (max(glide, .002) * .4 * SR))
        p = _smooth(pitch, k, k, pitch[0] - scoop)
        if fall:
            p[self.gate:] -= fall * np.linspace(0, 1, n - self.gate) ** 1.5
        level[self.gate:] = 0
        for (t, *_), (_, _, m0, _), (_, _, m1, _) in zip(notes[1:], notes, notes[1:]):
            c, w = int(t * SR), int((.05 if m0 != m1 else .09) * SR)
            a, b = max(0, c - w), min(n, c + w)
            level[a:b] *= 1 - (dip if m0 != m1 else min(.9, dip * 1.7)) * np.hanning(b - a)
        self.a = _smooth(level, 1 - np.exp(-1 / (attack * .45 * SR)), 1 - np.exp(-1 / (max(release, .02) * .3 * SR)), 0.0)
        self.a[-400:] *= np.linspace(1, 0, 400)
        self.f, self.von = hz(p), _smooth(von, .0004, .001, 0.0)


def fade(x, a=.002, r=.01):
    i, j = max(1, int(a * SR)), max(1, int(r * SR))
    x[:, :i] *= np.linspace(0, 1, i, dtype=F32)
    x[:, -j:] *= np.linspace(1, 0, j, dtype=F32)
    return x


def unison(f, von, seed, voices, cents, spread, vib=0.0, vr=5.4, wander=2.0, square=0.0):
    """Players or oscillators around one pitch: each has its own tuning, drift, place and vibrato."""
    r = RNG(seed)
    v = np.arange(voices)
    det = (v - (voices - 1) / 2) / max(1, (voices - 1) / 2) * cents if voices > 1 else np.zeros(1)
    k = len(f) // 2048 + 3
    walk = np.cumsum(r.standard_normal((voices, k)), 1) * .35
    walk = wander * (walk - uniform_filter1d(walk, 40, axis=1) + r.standard_normal((voices, k)) * .15)
    pan = (r.permutation(voices) - (voices - 1) / 2) / max(1, (voices - 1) / 2) * spread if voices > 1 else np.zeros(1)
    g = 1 / np.sqrt(voices)
    return _saws(f, 2 ** ((det[:, None] + walk) / 1200), r.random(voices), g * np.cos((pan + 1) * np.pi / 4) * 1.41, g * np.sin((pan + 1) * np.pi / 4) * 1.41,
                 vr * (1 + .09 * r.standard_normal(voices)), vib / 1731 * (1 + .25 * r.standard_normal(voices)), von, square)


def body(seed, count=14, lo=180, hi=5200, depth=6):
    """The uneven response of a wooden box. Vibrato moves the partials across it, and that is what makes a bow sound alive."""
    r = RNG(seed)
    fc = np.geomspace(lo, hi, count) * 2 ** r.uniform(-.12, .12, count)
    return [('peak', f, g, q) for f, g, q in zip(fc, r.uniform(-depth, depth, count), r.uniform(3, 8, count))]


def breath(n, seed, lo, hi):
    return eq(RNG(seed).standard_normal((2, n)).astype(F32), ('hp', lo), ('lp', hi))


# ============================================================ line instruments
def strings(c, seed, players=9, bright=1.0, vib=11, cents=7, mute=False):
    x = unison(c.f, c.von, seed, players, cents, .75, vib, 5.5)
    fc = np.clip(c.f * (3 + 6 * bright * c.a), 900, 11000)
    x = _svf(x, fc, .6, 0) + .012 * c.a.astype(F32) * breath(c.n, seed, 1500, 7000)
    x = eq(x, *body(77, 14), ('peak', 2700, 2.5 * bright, .9), ('hs', 5500, -7 if mute else -3))
    return x * c.a.astype(F32)


def solo(c, seed, bright=1.0, vib=17, wood=5, low=False):
    """One bowed string, close. wood picks the instrument."""
    x = unison(c.f, c.von, seed, 1, 0, 0, vib, 5.2, 3.0)
    x = _svf(x, np.clip(c.f * (3.5 + 8 * bright * c.a), 800, 12000), .6, 0)
    bow = breath(c.n, seed, 1200, 6500) * (.02 + .05 * np.exp(-c.age / .05)).astype(F32)
    x = eq(x + bow, *body(wood, 20, 110 if low else 190, 5600, 7.5), ('peak', 230 if low else 480, 3, 1.2), ('peak', 2300, 2, 1), ('hs', 5200, -5))
    return x * c.a.astype(F32)


def horns(c, seed, players=4, bright=1.0, formant=430, edge=1.0):
    """Brass: the tone opens with the loudness. formant 430 is a horn, 620 a trombone, 1150 a trumpet."""
    x = unison(c.f, c.von, seed, players, 5, .5, 5, 4.8, 3.0)
    e = np.clip(c.a, 0, 1.3)
    fc = np.clip(c.f * (1.3 + 7.5 * bright * e ** 1.7), 250, 9000)
    x = _ladder(x, fc, .08, .7 + .9 * edge * bright)
    x = eq(x, ('peak', formant, 5, 1.1), ('peak', formant * 2.6, 2 * bright, 1.4), ('hs', 5000, -6)) + .006 * breath(c.n, seed + 1, 500, 2500)
    return x * (c.a ** 1.15).astype(F32)


VOWEL = {'oo': ((300, 0, 6), (760, -14, 8), (2300, -30, 10)), 'oh': ((430, 0, 6), (820, -7, 8), (2500, -26, 10)), 'ah': ((720, 0, 6), (1150, -5, 8), (2650, -18, 10), (3400, -22, 10)),
         'eh': ((560, 0, 6), (1750, -12, 9), (2550, -16, 10)), 'mm': ((250, 0, 5), (1000, -26, 6))}


def choir(c, seed, vowel='ah', players=10, to=None, air=.03, size=1.0, vib=16, cents=11):
    x = unison(c.f, c.von, seed, players, cents, .8, vib, 5.1, 4.0)
    x = eq(x, ('lp', 2400, 0, .6)) + air * 6 * breath(c.n, seed, 300, 7000)
    def say(w):
        return sum(amp(g) * eq(x, ('bp', f * size, 0, q * .8)) for f, g, q in VOWEL[w]) * 2.2
    y = say(vowel)
    if to:
        u = np.linspace(0, 1, c.n, dtype=F32)
        y = y * (1 - u) + say(to) * u
    return y * c.a.astype(F32)


def creature(c, seed, size=.8, rough=.5, under=.6, vowel='oh', to='ah'):
    """A throat that was once a person's: one voice, a second one an octave under it, and a flutter that comes with force."""
    x = unison(c.f, c.von, seed, 2, 9, .3, 24, 4.1, 14.0)
    y = unison(c.f / 2, c.von, seed + 1, 2, 14, .5, 10, 3.3, 14.0)
    t = np.arange(c.n) / SR
    fl = 1 - rough * np.clip(c.a, 0, 1) * (.5 + .5 * np.sin(2 * np.pi * np.cumsum(23 + 6 * np.sin(2 * np.pi * .7 * t + seed)) / SR))
    x = drive((x + under * y) * fl.astype(F32) * .7, 1.6) + .02 * breath(c.n, seed, 400, 5000)
    u = np.clip(np.linspace(-.2, 1.2, c.n), 0, 1).astype(F32)
    y = sum((1 - u) * amp(g) * eq(x, ('bp', f * size, 0, q * .6)) for f, g, q in VOWEL[vowel]) + sum(u * amp(g) * eq(x, ('bp', f * size, 0, q * .6)) for f, g, q in VOWEL[to])
    return y * 2.2 * c.a.astype(F32)


def pad(c, seed, cut=1400, res=.08, voices=7, cents=14, spread=1.0, swing=.35, rate=.11):
    """Slow analog saws; the filter breathes."""
    x = unison(c.f, c.von, seed, voices, cents, spread, 0, 5, 3.0)
    t = np.arange(c.n) / SR
    return _ladder(x, cut * 2 ** (swing * np.sin(2 * np.pi * rate * t + seed)) * (.55 + .45 * np.clip(c.a, 0, 1)), res, .8) * c.a.astype(F32)


def lead(c, seed, cut=5.0, res=.22, square=.5, vib=13, bite=1.0):
    """The bright solo synth of the fights: two oscillators, a filter that snaps at each note, slides between notes."""
    x = unison(c.f, c.von, seed, 3, 8, .35, vib, 5.8, 2.0) + .5 * unison(c.f, c.von, seed + 9, 1, 0, 0, vib, 5.8, 2.0, square)
    fc = np.clip(c.f * (cut * (.55 + .45 * c.a) + 5 * bite * np.exp(-c.age / .09)), 300, 15000)
    return eq(drive(_ladder(x, fc, res, 1.1), 1.4, .6), ('hp', 150), ('peak', 1900, 2, .8)) * c.a.astype(F32)


def growl(c, seed, vowels=(500, 1350), rate=2.0, dirt=2.4):
    """The other ship: a hollow, driven voice; its two formants open and close."""
    x = unison(c.f, c.von, seed, 2, 10, .3, 8, 5, 2.0, 1.0) + .8 * unison(c.f / 2, c.von, seed + 5, 1, 0, 0, 0, 5, 1.0)
    x = drive(x * .8, dirt)
    m = .5 + .5 * np.sin(2 * np.pi * rate * c.age - 1.4)
    lo, hi = vowels[0] * 2 ** (.7 * m - .3), vowels[1] * 2 ** (.9 * m - .4)
    y = _svf(x, lo, 2.2, 1) * 1.3 + _svf(x, hi, 3.0, 1) * .9 + .25 * _svf(x, np.clip(c.f * 5, 200, 6000), .7, 0)
    return eq(drive(y, 1.5), ('hp', 130), ('hs', 6500, -5)) * c.a.astype(F32)


def reese(c, seed, cut=520, move=.8, rate=.5, dirt=1.8, cents=17):
    """Drum-and-bass bass above the sub: saws that beat against each other through a slow filter. The sub plays in its own track."""
    x = unison(c.f, c.von, seed, 3, cents, .55, 0, 5, 2.0) + .5 * unison(c.f * 2, c.von, seed + 3, 2, cents * .6, .7, 0, 5, 2.0)
    t = np.arange(c.n) / SR
    x = _ladder(drive(x, dirt), cut * 2 ** (move * np.sin(2 * np.pi * rate * t + seed)), .18, 1.2)
    return eq(x, ('hp', 95), ('hp', 95)) * c.a.astype(F32)


def sub(c, seed, warm=.25):
    p = 2 * np.pi * np.cumsum(c.f) / SR
    x = np.sin(p) + warm * .5 * np.sin(2 * p) + warm * .22 * np.sin(3 * p)
    return np.stack([x * c.a] * 2).astype(F32)


def drone(c, seed, dark=1.0, partials=14, beat=.12):
    """A hull that sounds: harmonics that swell one after another, each a hair apart from its twin."""
    r = RNG(seed)
    k = c.n // 512 + 2
    t = np.arange(k) * 512 / SR
    f0, a0 = np.interp(np.arange(k) * 512, np.arange(c.n), c.f), np.interp(np.arange(k) * 512, np.arange(c.n), c.a)
    h = np.repeat(np.arange(1, partials + 1), 2)
    f = h[:, None] * f0 * (1 + np.tile([-.5, .5], partials) * beat * r.uniform(.6, 1.6, 2 * partials) / (h * f0[0]))[:, None]
    a = (h ** -(1.1 * dark))[:, None] * (.55 + .45 * np.sin(2 * np.pi * r.uniform(.03, .11, 2 * partials)[:, None] * t + r.uniform(0, 6.28, 2 * partials)[:, None])) * a0
    p = np.where(h > 2, np.tile([-.7, .7], partials), 0) * r.uniform(.5, 1, 2 * partials)
    return .4 * _bank(f, a * (f < 16000), r.uniform(0, 6.28, 2 * partials), 1 - np.clip(p, 0, 1), 1 + np.clip(p, -1, 0))[:, :c.n]


for _f in (strings, solo, horns, choir, creature, pad, lead, growl, reese, sub, drone):
    _f.line = True


# ============================================================ struck and plucked instruments
def piano(m, d, v, seed, felt=.6, t=1.0):
    """A soft upright piano, close: stiff strings in pairs, a fast and a slow decay, a felt hammer."""
    f0, r = float(hz(m)), RNG(seed)
    n = int(min(d + 1.2 + 60 / max(m, 30), 11) * SR)
    k = np.arange(1, int(min(34, 9000 / f0)) + 1)
    inh = 1.2e-4 * 2 ** ((m - 48) / 14)
    f = k * f0 * np.sqrt(1 + inh * k * k)
    a = np.abs(np.sin(np.pi * k * .127)) / k ** .55 * np.exp(-f / (700 + 2600 * v * (1.25 - felt)))
    t60 = t * 15 * 2 ** (-(m - 40) / 15) / (1 + (f / 1500) ** 1.1) + .15
    ff = np.concatenate([f, f * 2 ** (.7 / 1200), f * 2 ** (-.5 / 1200)])
    aa, tt = np.concatenate([a, .5 * a, .25 * a]), np.concatenate([t60 * .33, t60, t60 * 1.2])
    place = (m - 64) / 60
    x = _modes(n, ff, aa * v ** .8, tt, r.uniform(-.3, .3, len(ff)), np.full(len(ff), 1 - place), np.full(len(ff), 1 + place))
    e = np.ones(n, F32)
    g = int(d * SR)
    if g < n:
        e[g:] = np.exp(-np.arange(n - g) / (.16 * SR))
    thump = _modes(n, np.array([68., 112, 181, 260]), np.array([.5, .4, .25, .12]) * .22 * v, np.array([.16, .13, .09, .07]), np.zeros(4), np.ones(4), np.ones(4))
    return fade((x * e + thump) * .5, .0015, .05)


def gut(m, d, v, seed, pos=.21, bright=1.0, length=1.0):
    """A plucked string on a small wooden box, near the listener."""
    f0, r = float(hz(m)), RNG(seed)
    k = np.arange(1, int(min(30, 8500 / f0)) + 1)
    f = k * f0 * np.sqrt(1 + 6e-5 * k * k)
    a = np.abs(np.sin(np.pi * k * (pos + r.uniform(-.02, .02)))) / k * np.exp(-f / (900 + 3200 * v * bright))
    t60 = length * 5.5 * 2 ** (-(m - 45) / 18) / (1 + (f / 900) ** 1.2) + .06
    n = int(min(d + .5, 6) * SR)
    x = _modes(n, np.concatenate([f, f * 1.0006]), np.concatenate([a, .5 * a]) * v, np.concatenate([t60, t60 * .7]), np.zeros(2 * len(k)), np.full(2 * len(k), 1.05), np.full(2 * len(k), .95))
    x += _modes(n, np.array([104., 196, 392]), np.array([.12, .10, .05]) * v, np.array([.14, .1, .06]), np.zeros(3), np.ones(3), np.ones(3))
    g = int(d * SR)
    if g < n:
        x[:, g:] *= np.exp(-np.arange(n - g) / (.07 * SR)).astype(F32)
    return fade(x * .9, .001, .03)


def ping(m, d, v, seed, tail=4.0, metal=.25):
    """The beacon: a clean tone with a trace of glass."""
    f0 = float(hz(m))
    f = f0 * np.array([1, 1.0009, 2.0, 2.756, 5.404, .5])
    a = np.array([1, .6, .12, metal * .5, metal * .16, .10])
    return fade(v * .4 * _modes(int(tail * 1.2 * SR), f, a, tail * np.array([1, .9, .5, .35, .12, .8]), np.zeros(6), np.array([1, .6, 1, .7, 1, 1]), np.array([.6, 1, 1, 1, .7, 1])), .004, .05)


def pluck(m, d, v, seed, cut=9.0, res=.25, dec=.16, square=.6):
    """Short synth note for running figures."""
    n = int((d + .25) * SR)
    t = np.arange(n) / SR
    f = np.full(n, float(hz(m)))
    x = unison(f, np.zeros(n), seed, 2, 9, .5, 0, 5, 1.0) + .6 * unison(f, np.zeros(n), seed + 4, 1, 0, 0, 0, 5, 1.0, square)
    x = _ladder(x, np.clip(f * (1.2 + cut * v * np.exp(-t / dec)), 80, 15000), res, 1.0)
    return fade(x * v * np.exp(-t / (dec * 2.2)).astype(F32) * np.clip((d + .2 - t) / .2, 0, 1).astype(F32), .0015, .02)


def stab(m, d, v, seed, voices=6, cents=16, cut=7.0, dec=.35):
    """A chord note of the synthwave kind, fat and short."""
    n = int((d + .3) * SR)
    t = np.arange(n) / SR
    f = np.full(n, float(hz(m)))
    x = _ladder(unison(f, np.zeros(n), seed, voices, cents, .9, 0, 5, 2.0), np.clip(f * (1.5 + cut * v * np.exp(-t / dec)), 100, 14000), .12, 1.1)
    return fade(x * v * (.35 + .65 * np.exp(-t / dec)).astype(F32) * np.clip((d + .15 - t) / .15, 0, 1).astype(F32), .003, .02)


def spicc(m, d, v, seed, bright=1.0):
    """Strings, short bows."""
    d = min(d, .22)
    c = Ctl([(0, d, m, v)], .025, .16, vib_wait=9)
    return strings(c, seed, 8, .9 * bright, 0, 9)


def bronze(m, d, v, seed, ratios=(.5, 1, 1.183, 1.506, 2, 2.514, 2.662, 3.011, 4.166), tail=7.0, hard=.6):
    """Large bell or plate. Few partials, long tail."""
    r = RNG(seed)
    q = np.repeat(np.array(ratios), 2)
    f = float(hz(m)) * q * (1 + np.tile([0, .0011], len(ratios)) * r.uniform(.5, 1.5, len(q)))
    a = np.exp(-q * (1.1 - .7 * hard)) * r.uniform(.6, 1, len(q))
    pan = r.uniform(-.5, .5, len(q))
    return fade(v * .5 * _modes(int(tail * 1.1 * SR), f, a, tail / (.5 + .5 * q), np.zeros(len(q)), 1 - pan, 1 + pan), .003, .1)


def spectrum(m0, m1, d, seed, r0=(1, 2, 3, 4, 5, 6, 7, 8), r1=None, a=.5, r=.5, tilt=1.0, shiver=0.0, width=.8, v=1.0):
    """Partials that leave their places: from pitch m0 and ratios r0 to pitch m1 and ratios r1. For things that are not people."""
    g = RNG(seed)
    r0, r1 = np.array(r0, float), np.array(r1 if r1 is not None else r0, float)
    k = int(d * SR) // 512 + 2
    u = np.linspace(0, 1, k)
    s = u * u * (3 - 2 * u)
    f = hz(m0 + (m1 - m0) * s)[None] * np.exp(np.log(r0)[:, None] * (1 - s) + np.log(r1)[:, None] * s)
    t = np.arange(k) * 512 / SR
    e = np.clip(t / a, 0, 1) ** 1.5 * np.clip((d - t) / r, 0, 1) ** 1.5
    w = np.arange(1, len(r0) + 1.0) ** -tilt
    al = w[:, None] * e * (1 - shiver * (.5 + .5 * np.sin(2 * np.pi * g.uniform(3, 9, len(r0))[:, None] * t + g.uniform(0, 6, len(r0))[:, None])))
    p = g.uniform(-width, width, len(r0))
    return v * .4 * _bank(f, al * (f < 17000), g.uniform(0, 6.28, len(r0)), 1 - np.clip(p, 0, 1), 1 + np.clip(p, -1, 0))


# ============================================================ drums (m is the pitch of the body)
def _sweep(n, f0, f1, tau, tau2=None):
    t = np.arange(n) / SR
    return np.sin(2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t / tau)) / SR), t


def kick(m, d, v, seed, length=.32, click=.5, top=230, hard=1.6):
    f = float(hz(m))
    x, t = _sweep(int((length * 2.2) * SR), top, f, .021)
    x = x * np.exp(-(t / length) ** 1.6 * 2.2) + click * .35 * np.exp(-t / .0022) * np.sin(2 * np.pi * 2900 * t)
    return fade(np.stack([drive(x.astype(F32) * v, hard)] * 2), .0004, .02)


def snare(m, d, v, seed, crack=1.0, body_=.8, length=.13, tone=.0):
    """Two shell tones and a band of noise that closes fast. No wires that ring on."""
    f, n = float(hz(m)), int(.42 * SR)
    b, t = _sweep(n, f * 1.7, f, .012)
    b2 = np.sin(2 * np.pi * f * 1.58 * t)
    z = RNG(seed).standard_normal((2, n)).astype(F32)
    z = z * .35 + z.mean(0) * .9
    e = np.exp(-t / (length * .42)) + .22 * np.exp(-t / length)
    z = eq(z, ('hp', 1100), ('peak', 2100, 4, 1), ('lp', 9500)) * (e * .55 * crack).astype(F32)
    x = z + (body_ * (b * np.exp(-t / .055) + .35 * b2 * np.exp(-t / .03))).astype(F32)
    return fade(drive(x * v, 1.7), .0003, .03)


def hat(m, d, v, seed, length=.035, bright=1.0):
    n = int(max(length * 7, .05) * SR)
    t = np.arange(n) / SR
    z = eq(RNG(seed).standard_normal((2, n)).astype(F32), ('hp', 6800), ('hp', 6000), ('lp', 13500))
    return fade(v * .6 * bright * z * np.exp(-t / length).astype(F32), .0006, .01)


def crash(m, d, v, seed, length=1.6):
    """A soft burst that falls from bright to dark. No single ringing partials."""
    n = int(length * 2.6 * SR)
    t = np.arange(n) / SR
    z = eq(RNG(seed).standard_normal((2, n)).astype(F32), ('hp', 900))
    return fade(v * .5 * _svf(z, 1200 + 10000 * np.exp(-t / (length * .5)), .7, 0) * np.exp(-t / (length * .5)).astype(F32), .002, .2)


def drum(m, d, v, seed, length=1.1, skin=.35, sag=1.5):
    """A big low drum: a membrane whose pitch drops as it settles."""
    f, n, r = float(hz(m)), int(length * 1.5 * SR), RNG(seed)
    t = np.arange(n) / SR
    p = 2 * np.pi * np.cumsum(f * 2 ** (sag * np.exp(-t / .03) / 12)) / SR
    x = sum(a * np.sin(q * p) * np.exp(-t / (length * .3 * s)) for q, a, s in ((1, 1, 1), (1.594, .5, .5), (2.136, .3, .35), (2.296, .22, .3), (2.653, .16, .22)))
    z = eq(r.standard_normal((2, n)).astype(F32), ('hp', 180), ('lp', 1300 + 2600 * v)) * (skin * v * np.exp(-t / .028)).astype(F32)
    return fade(drive((np.stack([x, x]).astype(F32) * .7 + z) * v, 1.4), .0008, .05)


def boom(m, d, v, seed, length=3.5):
    """The floor drops: one long low tone that sinks."""
    n = int(length * SR)
    t = np.arange(n) / SR
    f = float(hz(m)) * (1 + .9 * np.exp(-t / .12))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (length * .28))
    z = eq(RNG(seed).standard_normal((2, n)).astype(F32), ('lp', 420), ('hp', 60)) * (.5 * np.exp(-t / .12)).astype(F32)
    return fade(drive((np.stack([x, x]).astype(F32) + z) * v, 1.3), .003, .3)


def rise(m, d, v, seed, octaves=1.0, open_=5000):
    """A chord note that climbs and opens into the next section."""
    n = int(d * SR)
    u = np.linspace(0, 1, n)
    x = unison(hz(m + 12 * octaves * u ** 2.5), np.zeros(n), seed, 5, 18, .9)
    return fade(v * _ladder(x, 200 + open_ * u ** 2.2, .3, 1.0) * (u ** 1.8).astype(F32), .01, .012)


# ============================================================ rooms and effects on a ring
def impulse(t60, seed, dark=1.0, pre=.02, build=.03):
    """A room from noise in bands: each band dies at its own speed, and high sound dies first."""
    n = int((t60 * 1.15 + pre) * SR)
    r = RNG(seed)
    X = sf.rfft(r.standard_normal((2, n)))
    f = np.maximum(sf.rfftfreq(n, 1 / SR), 1)
    t = np.arange(n) / SR
    fc = np.array([90, 180, 360, 720, 1440, 2900, 5800, 11600])
    rt = t60 * np.array([.8, 1.0, 1.05, 1.0, .88, .68 / dark ** .4, .42 / dark ** .7, .22 / dark])
    lv = np.array([-9, -3, 0, 0, -1, -3 * dark, -7 * dark, -14 * dark])
    out = np.zeros((2, n))
    for c, q, g in zip(fc, rt, lv):
        w = np.cos(np.clip(np.abs(np.log2(f / c)), 0, 1) * np.pi / 2) ** 2
        out += amp(g) * sf.irfft(X * w, n) * 10 ** (-3 * t / q)
    out *= (1 - np.exp(-t / build))
    for k in range(10):  # first walls
        out[r.integers(2), int(r.uniform(.006, .07) * SR)] += r.choice([-1, 1]) * .05 * n ** .5 * .02
    out = np.concatenate([np.zeros((2, int(pre * SR))), out], 1)
    return (out / np.sqrt((out ** 2).sum(1).mean())).astype(F32)


ROOMS = {'cabin': (.55, 11, 1.0, .004, .004), 'room': (1.3, 12, 1.0, .01, .012), 'hall': (3.2, 13, 1.1, .028, .04), 'nave': (6.5, 14, 1.3, .045, .09), 'void': (11.0, 15, 1.9, .07, .25)}


def convolve(x, room):
    n = x.shape[1]
    ir = impulse(*ROOMS[room])
    w = np.zeros((2, n), F32)
    for i in range(0, ir.shape[1], n):
        w[:, :ir[:, i:i + n].shape[1]] += ir[:, i:i + n]
    y = sf.irfft(sf.rfft(x, workers=4) * sf.rfft(w, workers=4), n, workers=4)
    return ring_eq(y.astype(F32), ('hp', 140))


def echo(x, samples, back=.45, taps=6, tone=2600):
    """Ping-pong on a ring; each repeat is darker."""
    out, y = np.zeros_like(x), x
    for k in range(1, taps + 1):
        y = ring_eq(np.roll(y[::-1], samples, 1), ('lp', tone), ('hp', 220)) * (back if k > 1 else 1)
        out += y
    return out


def _k_weight(x):
    return ring_eq(x, ('hs', 1500, 4, .707), ('hp', 38, 0, .5))


def loudness(x):
    """Loudness (K-weighted, dB) of the parts where the track plays."""
    p = uniform_filter1d((_k_weight(x) ** 2).sum(0).astype(np.float64), int(.4 * SR), mode='wrap')[::4410]
    p = p[p > p.max() * 1e-4]
    return 10 * np.log10(p[p > p.mean() * .1].mean() + 1e-20) - .69


def lufs(x):
    import pyloudnorm
    return pyloudnorm.Meter(SR).integrated_loudness(x.T.astype(np.float64))


def true_peak(x):
    return 20 * np.log10(np.abs(resample_poly(x, 4, 1, axis=1)).max() + 1e-12)


def master(x, target=-16.0, ceiling=-1.9, glue=2.0, air=0.0):
    """High-pass, mono bass, slow glue, level, limiter. Everything is circular."""
    x = ring_eq(x, ('hp', 26), ('hs', 8500, air))
    mid, side = x.mean(0, keepdims=True), (x[:1] - x[1:]) / 2
    side = ring_eq(side, ('hp', 130))
    x = np.concatenate([mid + side, mid - side])
    p = np.maximum(uniform_filter1d((_k_weight(x) ** 2).sum(0).astype(np.float64), int(.12 * SR), mode='wrap'), 0)
    lev = 10 * np.log10(p + 1e-12)
    over = np.clip(lev - (np.percentile(lev, 80) - 3), 0, None)
    g = uniform_filter1d(over * (1 - 1 / glue) * .6, int(.08 * SR), mode='wrap')
    x = (x * 10 ** (-g / 20)).astype(F32)
    for _ in range(4):
        x = x * amp(target - lufs(x))
        pk = np.abs(resample_poly(np.concatenate([x, x[:, :64]], 1), 4, 1, axis=1))[:, :x.shape[1] * 4].reshape(2, -1, 4).max((0, 2))
        need = np.minimum(1, amp(ceiling) / np.maximum(pk, 1e-9))
        w = int(.004 * SR)
        g = uniform_filter1d(minimum_filter1d(need, 2 * w + 1, mode='wrap'), w, mode='wrap')
        slow = -uniform_filter1d(-minimum_filter1d(g, int(.03 * SR), mode='wrap'), int(.03 * SR), mode='wrap')
        x = (x * np.minimum(g, slow)).astype(F32)
        if abs(lufs(x) - target) < .15:
            break
    return x


def selftest():
    lines = dict(strings=strings, solo=solo, horns=horns, choir=choir, creature=creature, pad=pad, lead=lead, growl=growl, reese=reese, sub=sub, drone=drone)
    hits = dict(piano=piano, gut=gut, ping=ping, pluck=pluck, stab=stab, spicc=spicc, bronze=bronze, kick=kick, snare=snare, hat=hat, crash=crash, drum=drum, boom=boom, rise=rise)
    bad = 0
    for name, fn in {**lines, **hits}.items():
        m = 57 if name not in ('kick', 'drum', 'boom', 'sub') else 33
        run = (lambda: fn(Ctl([(0, 2.0, m, .8)], .05), 1)) if name in lines else (lambda: fn(m, 2.0, .8, 1))
        run()
        t = time.time(); x = run(); t = time.time() - t
        y = x.mean(0)
        k = np.abs(np.fft.rfft(y[:SR * 2] * np.hanning(len(y[:SR * 2])), 1 << 19))
        fr = np.arange(len(k)) * SR / (1 << 19)
        band = (fr > hz(m - .6)) & (fr < hz(m + .6))
        near = fr[band][k[band].argmax()]
        pitched = name not in ('snare', 'hat', 'crash', 'kick', 'drum', 'boom', 'rise')
        ok = np.isfinite(x).all() and np.abs(x).max() < 8 and (not pitched or abs(1200 * np.log2(near / hz(m))) < 25) and np.abs(x[:, -1]).max() < .01
        bad += not ok
        print(f'{name:9} {"ok " if ok else "BAD"} peak {np.abs(x).max():.2f} rms {x.std():.3f} pitch {1200 * np.log2(near / hz(m)) if pitched else 0:+6.1f} cents  first {np.abs(x[:, 0]).max():.4f} last {np.abs(x[:, -1]).max():.4f}  {t * 1000:.0f} ms')
    return bad


if __name__ == '__main__':
    if '--selftest' not in sys.argv:
        sys.exit(__doc__)
    sys.exit(1 if selftest() else 0)
