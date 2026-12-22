#!/usr/bin/env python3
"""Combat sound effects for the Westerlund experiment: 14 sounds x 2 worlds x 3 design ideas = 84 MP3 files.

  python3 tools/music/westerlund_sfx.py --out DIR [--only railgun-fire,ship-death.B] [--jobs 2] [--list]

Writes DIR/<sound>.<A|B>.<1|2|3>.mp3 (48 kHz stereo, 160 kbps) and DIR/../sfx.json, a list of {sound, title, world,
version, file, seconds, idea}. A partial run replaces only its own rows; rows of other worlds (for example "AG",
the renders it is compared with) stay. Decisions: docs/specs/westerlund-decisions.md, rows 14, 17, 18, 27.

World A "hull": what the crew hears through the ship's structure. World B "film": loud, clear and wide. Each layer
has two levels (A, B), so A is a different mix with other layers, and then goes through a steel hull path; it is not
a filtered copy of B. ship-death is the one remote event: in A it arrives faint, late and spread out. Folder and
Xenoform sounds skip the hull path in A, because they do not obey it: they are dry and close instead.
Versions 1 to 3 are different source models and gestures.

Original synthesis only: numpy and scipy, no samples, no numba (so it does not import claude_synth). Methods: modal
banks with stiffened-plate mode ratios and per-mode damping, contact-force exciters, stick-slip friction trains,
dispersive bending-wave paths, skewed jet noise, debris grains, a glottal source with free formants, and noise
impulse responses with frequency-dependent decay. Output is deterministic: each file has its own seed.
"""
import argparse, json, subprocess, sys, tempfile, zlib
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from scipy.signal import butter, fftconvolve, istft, sosfilt, sosfiltfilt, stft

SR = 48000
PEAK = 10 ** (-2.6 / 20)  # room for the MP3 encoder's overshoot under -1 dBFS


# ---------------------------------------------------------------- basics
def N(sec):
    return max(1, int(sec * SR))


def T(n):
    return np.arange(n) / SR


def db(x):
    return 10 ** (x / 20)


def st(x, pan=0.0):
    """Mono to stereo with constant-power pan (-1 to 1; a number or a curve). Stereo passes through."""
    if x.ndim == 2:
        return x
    a = (np.asarray(pan) + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)])


def flt(x, f, kind, order=2):
    return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x, axis=-1)


def lo(x, f, order=2):
    return flt(x, f, 'lowpass', order)


def hi(x, f, order=2):
    return flt(x, f, 'highpass', order)


def conv(x, ir, dur=None):
    """Convolve mono or stereo x with a mono or stereo impulse response; result is stereo."""
    x, ir = st(x), st(ir)
    y = np.stack([fftconvolve(x[c], ir[c]) for c in (0, 1)])
    return y if dur is None else y[:, :N(dur)]


def sat(x, drive=2.0, bias=0.0):
    """Soft saturation relative to the signal's own peak; bias adds even harmonics."""
    p = np.abs(x).max() + 1e-9
    return (np.tanh(x / p * drive + bias) - np.tanh(bias)) / np.tanh(drive) * p


def smooth_noise(n, rate, rng):
    """Slow random curve, about unit variance, changing roughly `rate` times a second."""
    k = max(4, int(n / SR * rate) + 4)
    return np.interp(np.linspace(0, k - 3, n), np.arange(k), rng.standard_normal(k))


def curve(n, *pts):
    """Breakpoint curve in seconds: (t, value), ..."""
    return np.interp(T(n), [p[0] for p in pts], [p[1] for p in pts])


def shaped(x, gain, win=1024):
    """Time-varying spectral shaping: gain(f, t) gives the magnitude at each frequency and time."""
    f, t, z = stft(x, SR, nperseg=win, noverlap=win * 3 // 4, axis=-1)
    _, y = istft(z * gain(f[:, None], t[None, :]), SR, nperseg=win, noverlap=win * 3 // 4, freq_axis=-2, time_axis=-1)
    y = y[..., :x.shape[-1]]
    return np.pad(y, [(0, 0)] * (y.ndim - 1) + [(0, x.shape[-1] - y.shape[-1])])


def G_lp(f, fc, slope=2):
    return 1 / np.sqrt(1 + (f / fc) ** (2 * slope))


def G_bp(f, fc, octaves=0.7):
    return np.exp(-0.5 * (np.log2(np.maximum(f, 1) / fc) / octaves) ** 2)


def norm(x):
    """Scale so the loudest 50 ms has RMS 1. Layer levels in the mixes are relative to this."""
    e = uniform_filter1d((np.atleast_2d(x) ** 2).mean(axis=0), N(0.05), mode='constant')
    return x / np.sqrt(e.max() + 1e-12)


# ---------------------------------------------------------------- resonators
BEAM = np.array([1, 2.756, 5.404, 8.933, 13.34, 18.64])      # free-free steel bar
MEMBRANE = np.array([1, 1.594, 2.136, 2.296, 2.653, 2.918, 3.156, 3.501, 3.600, 4.06])


def ring(freqs, t60, amps, dur, phase=None):
    n = N(dur)
    y = np.zeros(n)
    for k, (f, d, a) in enumerate(zip(freqs, t60, amps)):
        if f > SR * 0.45 or abs(a) < 1e-5:
            continue
        m = min(n, N(d * 1.25))
        t = T(m)
        y[:m] += a * np.exp(-6.91 * t / d) * np.sin(2 * np.pi * f * t + (0 if phase is None else phase[k]))
    return y


def plate(rng, f0, dur, t60=1.5, aspect=1.7, fmax=6000, tilt=0.5, damp=900, limit=170):
    """Stereo impulse response of a stiffened steel plate, heard at two places and struck at a third.
    Modes (m^2 + (a n)^2) with a few percent of scatter for ribs and welds; high modes die sooner."""
    m, n = np.meshgrid(np.arange(1, 40), np.arange(1, 40))
    f = f0 * (m ** 2 + (aspect * n) ** 2) / (1 + aspect ** 2)
    keep = f < fmax
    m, n, f = m[keep], n[keep], f[keep]
    o = np.argsort(f)
    if len(o) > limit:  # keep all the low modes and thin the dense high ones
        o = np.concatenate([o[:limit // 2], np.sort(rng.choice(o[limit // 2:], limit - limit // 2, replace=False))])
    m, n, f = m[o], n[o], f[o] * (1 + 0.025 * rng.standard_normal(len(o)))
    d = t60 / (1 + (f / damp) ** 1.1) * rng.uniform(0.55, 1.3, len(f))
    x, y = rng.uniform(0.12, 0.45, 2)
    a = np.sin(m * np.pi * x) * np.sin(n * np.pi * y) * (f / f0) ** -tilt
    out = []
    for px, py in ((rng.uniform(.1, .4), rng.uniform(.1, .9)), (rng.uniform(.6, .9), rng.uniform(.1, .9))):
        out.append(ring(f, d, a * np.sin(m * np.pi * px) * np.sin(n * np.pi * py), dur))
    out = np.stack(out)
    return out / np.sqrt((out ** 2).sum() / 2 + 1e-12)


def pulse(ms, rng=None, rough=0.0):
    """Contact force of a blow: a short contact is hard and bright, a long one is heavy and dull."""
    n = max(3, N(ms / 1000))
    p = np.sin(np.pi * (np.arange(n) + 0.5) / n) ** 1.5
    return p * (1 + rough * rng.standard_normal(n)) if rough else p


def train(n, times, amps, ms, rng, rough=0.4):
    """Blows at the given times (s)."""
    y = np.zeros(n)
    for t, a in zip(times, amps):
        p = pulse(ms, rng, rough) * a
        i = int(t * SR)
        if 0 <= i < n:
            y[i:i + len(p)] += p[:n - i]
    return y


def chatter(t0, gap, ratio, count):
    """Bounce times: the gaps shrink (ratio < 1) or grow."""
    return t0 + np.concatenate([[0], np.cumsum(gap * ratio ** np.arange(count - 1))])


def friction(n, rate, rng, jitter=0.25):
    """Stick-slip: metal grips, loads and slips. rate = slips a second (curve). Impulses with irregular gaps."""
    y = np.zeros(n)
    t = 0.0
    while t < n / SR:
        i = int(t * SR)
        r = max(rate[i], 1)
        y[i] = rng.uniform(0.4, 1) * (1 if rng.random() > 0.08 else 2.2)
        t += max(0.0004, (1 + jitter * rng.standard_normal()) / r)
    return y


def sub(rng, dur, f=34, tau=0.5, drop=0.6, tdrop=0.05):
    """Weight: a cluster of low inharmonic modes that sag as the load comes off, with rumble. Not one sine."""
    n = N(dur)
    t = T(n)
    y = np.zeros(n)
    for r, a, d in ((1, 1, 1), (1.47, .7, .7), (1.93, .5, .5), (2.71, .35, .35), (3.6, .2, .25)):
        ph = np.cumsum(f * r * rng.uniform(.98, 1.02) * (1 + drop * np.exp(-t / tdrop))) / SR
        y += a * np.sin(2 * np.pi * ph) * np.exp(-t / (tau * d))
    r = lo(rng.standard_normal(n), 70, 3)
    return y * np.minimum(1, t / 0.002) + r / r.std() * 0.6 * np.exp(-t / tau) * np.minimum(1, t / 0.004)


# ---------------------------------------------------------------- noise bodies
def wide(n, rng, side=0.6):
    """Stereo noise with a shared centre."""
    m, a, b = rng.standard_normal((3, n))
    return np.stack([m + side * a, m + side * b])


def blast(rng, dur, f0=6000, f1=90, tf=0.12, tau=0.5, flutter=0.5, drive=3, side=0.6, attack=0.0008):
    """Explosion body: turbulent noise whose top closes as the gas cools, torn by slow flutter, driven hard."""
    n = N(dur)
    t = T(n)
    x = shaped(wide(n, rng, side), lambda f, t: G_lp(f, f1 + (f0 - f1) * np.exp(-np.maximum(t, 0) / tf), 1.6)
               / (1 + (f / 250)) ** 0.35, 512)
    e = np.minimum(1, t / attack) * (0.65 * np.exp(-t / (tau * 0.25)) + 0.35 * np.exp(-t / tau))
    fl = np.exp(flutter * (0.6 * smooth_noise(n, 11, rng) + 0.5 * smooth_noise(n, 43, rng)))
    return sat(x * e * fl, drive, 0.15)


def crack(rng, ms=6, f=2500):
    """Shock front: an N-wave followed by a very short burst of torn noise."""
    n = N(max(0.03, ms / 1000 * 6))
    t = T(n)
    k = N(0.0011)
    y = hi(rng.standard_normal((2, n)), f, 1) * np.exp(-t / (ms / 1000)) * 0.6
    y[:, :k] += np.linspace(1.6, -1.6, k)
    return y


def crackle(rng, n, rate, f=(900, 7000), ms=1.2, tail=1.5):
    """Electric or thermal crackle: random discharges with heavy-tailed sizes. rate per second (number or curve)."""
    hit = rng.random(n) < np.broadcast_to(rate, (n,)) / SR
    y = np.zeros((2, n))
    for i in np.nonzero(hit)[0]:
        a = min(6, rng.pareto(tail) + 0.15)
        m = N(ms / 1000 * rng.uniform(1, 6))
        g = np.exp(-np.arange(m) / (m / 5)) * rng.standard_normal(m)
        g = g if m < 40 else np.convolve(g, np.ones(rng.integers(1, 7)), 'same')
        y[:, i:i + m] += st(g * a, rng.uniform(-.9, .9))[:, :n - i]
    return flt(y, f, 'bandpass', 1)


def jet(rng, n, f, skew=1.0, octaves=1.3, side=0.7):
    """Rocket or gas jet: broad mixing noise with the positive pressure spikes that make real rockets crackle."""
    x = lo(wide(n, rng, side), 9000, 1)
    x = x / x.std()
    x = np.exp(skew * np.clip(x, -4, 3.2)) if skew else x
    x = x - x.mean()
    x = shaped(x, lambda ff, t: G_bp(ff, np.interp(t, T(n)[::480], np.broadcast_to(f, (n,))[::480]), octaves), 1024)
    return x / x.std()


def grains(rng, dur, count, when, f=(300, 4000), t60=(0.03, 0.25), ratios=BEAM, spread=0.95, tilt=0.6, hard=0.25):
    """Debris: many small struck pieces, each with its own size, damping, place and tumbling re-hits.
    when(rng) returns one time in seconds; small pieces are quieter."""
    y = np.zeros((2, N(dur)))
    for _ in range(count):
        f0 = np.exp(rng.uniform(np.log(f[0]), np.log(f[1])))
        d = np.exp(rng.uniform(np.log(t60[0]), np.log(t60[1])))
        k = rng.integers(2, len(ratios) + 1)
        fr = f0 * ratios[:k] * (1 + 0.04 * rng.standard_normal(k))
        g = ring(fr, d / (1 + np.arange(k) * 0.5), rng.uniform(.3, 1, k) / (1 + np.arange(k)) ** 0.4, d * 1.2)
        m = min(len(g), N(0.004))
        g[:m] += hard * rng.standard_normal(m) * np.linspace(1, 0, m)
        g *= (f0 / f[0]) ** -tilt * rng.uniform(.25, 1)
        p, t0 = rng.uniform(-spread, spread), when(rng)
        for j, tj in enumerate(chatter(t0, rng.uniform(.03, .16), 0.72, rng.integers(1, 5))):
            i = int(tj * SR)
            if 0 <= i < y.shape[1]:
                y[:, i:i + len(g)] += (st(g, p) * 0.6 ** j)[:, :y.shape[1] - i]
    return y


def scrape(rng, n, body, grit=120, f=1800):
    """A heavy part dragged over plate: rough contact noise through the plate's own modes."""
    x = flt(rng.standard_normal(n), (f / 4, min(f * 3, 20000)), 'bandpass', 1)
    x = x * np.exp(1.1 * smooth_noise(n, grit, rng))
    return conv(x, body)[:, :n]


def voice(rng, f0, formants, breath=0.15, rough=0.4, rough_hz=70, sub_h=0.3, open_q=0.6, win=1024):
    """A throat: glottal pulses with jitter, subharmonics and rough amplitude (30 to 150 Hz roughness is what makes a
    scream alarming), through formants (centre curve or number, level, width in octaves). f0 is a curve in Hz."""
    n = len(f0)
    wob = 1 + 0.012 * smooth_noise(n, 9, rng) + 0.02 * rough * smooth_noise(n, 90, rng)
    ph = np.cumsum(f0 * wob) / SR + rng.random()
    u = ph % 1
    g = np.where(u < open_q, np.sin(np.pi * u / open_q) ** 2 * (u / open_q), 0)
    g = np.diff(g, prepend=0) * SR / 2000
    g *= 1 - sub_h * (np.floor(ph) % 2) - 0.3 * rough * (np.floor(ph) % 3 == 1)
    g *= 1 + rough * np.sin(2 * np.pi * np.cumsum(rough_hz * (1 + 0.15 * smooth_noise(n, 7, rng))) / SR)
    x = g / (g.std() + 1e-9) + breath * rng.standard_normal(n) * (0.4 + u)
    grid = T(n)[::480]

    def gain(f, t):
        s = 0.004
        for fc, a, w in formants:
            c = np.interp(t, grid, np.broadcast_to(fc, (n,))[::480])
            s = s + a * G_bp(f, c, w)
        return s
    return shaped(x, gain, win)


# ---------------------------------------------------------------- spaces
def space(rng, t60, bright=6000, pre=0.012, dur=None):
    """Stereo reverberation: noise in octave bands, each band with its own decay; the top dies first."""
    n = N(dur or t60 * 1.1)
    t = T(n)
    x = rng.standard_normal((2, n))
    y = np.zeros((2, n))
    for fc in (60, 125, 250, 500, 1000, 2000, 4000, 8000):
        d = t60 / (1 + (fc / bright) ** 1.2)
        band = flt(x, (fc / 1.42, min(fc * 1.42, SR * 0.45)), 'bandpass', 2)
        y += band / band.std() * np.exp(-6.91 * t / d) * (fc / 500) ** -0.12
    y *= np.minimum(1, t / 0.02) ** 0.5
    y = np.pad(y, ((0, 0), (N(pre), 0)))
    return y / np.sqrt((y ** 2).sum(axis=1, keepdims=True))


def disperse(x, metres, thick=0.03):
    """Travel through plate as a bending wave: group speed rises with the root of frequency, so a sharp blow
    far away arrives as a short smear, high parts first. The fixed delay is removed."""
    pad = N(metres * 0.02 + 0.2)
    x = np.pad(x, [(0, 0)] * (x.ndim - 1) + [(0, pad)])
    n = x.shape[-1]
    f = np.fft.rfftfreq(n, 1 / SR)
    ff = np.maximum(f, 25)
    delay = metres / (2 * np.sqrt(1.8 * 5200 * thick * ff))
    delay -= delay[-1]
    ph = 2 * np.pi * np.cumsum(delay) * (f[1] - f[0])
    return np.fft.irfft(np.fft.rfft(x) * np.exp(-1j * ph), n)


# ---------------------------------------------------------------- mix and master
class Mix:
    """Layers with a level in dB for each world: (A, B), None = not heard there."""

    def __init__(self, world, rng):
        self.A, self.rng, self.layers = world == 'A', rng, []

    def ab(self, a, b):
        return a if self.A else b

    def add(self, x, level, at=0.0, pan=0.0, cut=False):
        """cut = the layer is meant to stop dead (3 ms fade); others get a soft end."""
        g = level[0 if self.A else 1] if isinstance(level, tuple) else level
        if g is not None:
            x = st(norm(x), pan) * db(g)
            k = min(N(0.003 if cut else 0.09), x.shape[1] // 3)
            x[:, x.shape[1] - k:] *= np.cos(np.linspace(0, np.pi / 2, k)) ** 2
            self.layers.append((x, N(at) if at > 0 else 0))
        return self

    def sum(self):
        y = np.zeros((2, max(i + x.shape[1] for x, i in self.layers)))
        for x, i in self.layers:
            y[:, i:i + x.shape[1]] += x
        return y

    @staticmethod
    def wet(y, ir, amount):
        """Add y through ir; the wet part's loudest 50 ms is `amount` of the dry peak. The tail is kept."""
        w = norm(conv(y, ir)) * np.abs(y).max() * amount
        w[:, :y.shape[1]] += y
        return w

    def out(self, room=(2.0, 5000, -12), hull=(8, 1100), dur=None, remote=False, fade=0.25):
        """room = (T60, brightness, wet dB) for the film world; hull = (metres of plate, cut-off Hz) for A."""
        y, rng = self.sum(), self.rng
        if self.A:
            metres, fc = hull
            y = disperse(y, metres)
            body = plate(rng, 41, 1.1, 0.8, 1.35, 1500, 0.35, 350)
            y = self.wet(y, body, 0.16)
            y = self.wet(y, space(rng, 0.45, 700, 0.004), 0.05)
            y = lo(y, fc, 2)
            y = 0.72 * y + 0.28 * y[::-1]  # structure has no left and right; keep a little width
            if remote:
                y = lo(y, fc * 0.8, 2)
        else:
            t60, bright, wet = room
            y = self.wet(y, space(rng, t60, bright, 0.018), 0.35 * db(wet))
        return self.close(y, dur, fade)

    def alien(self, room=(3.0, 5000, -10), close=5200, dur=None, fade=0.25):
        """Folder and Xenoform: no hull path. A = dry, narrow, inside the room with you; B = huge."""
        y = self.sum()
        if self.A:
            y = lo(y, close, 1)
            m = y.mean(axis=0)
            y = 0.65 * m + 0.35 * y
        else:
            t60, bright, wet = room
            y = self.wet(y, space(self.rng, t60, bright, 0.03), 0.35 * db(wet))
        return self.close(y, dur, fade)

    @staticmethod
    def close(y, dur, fade):
        if dur:
            y = y[:, :N(dur)]
        k = min(N(fade), y.shape[1])
        y[:, -k:] *= np.cos(np.linspace(0, np.pi / 2, k)) ** 2
        return y


def punch(x, amount=0.5):
    """Multiband transient shaping: each band is lifted where its fast envelope leads its slow one."""
    a = sosfiltfilt(butter(2, 180, fs=SR, output='sos'), x)
    b = sosfiltfilt(butter(2, 2200, fs=SR, output='sos'), x) - a
    out = 0
    for band, amt, ms in ((a, 0.6, 14), (b, 1.0, 5), (x - a - b, 0.8, 3)):
        p = (band ** 2).mean(axis=0)
        fast = np.sqrt(uniform_filter1d(p, N(ms / 1000)) + 1e-10)
        slow = np.sqrt(uniform_filter1d(p, N(ms * 14 / 1000)) + 1e-10)
        out = out + band * np.clip((fast / slow) ** (amount * amt), 0.5, 2.2)
    return out


KW = None


def kweight(x):
    """ITU-R BS.1770 K-weighting at 48 kHz."""
    y = sosfilt([[1.53512485958697, -2.69169618940638, 1.19839281085285, 1, -1.69065929318241, 0.73248077421585]], x)
    return sosfilt([[1, -2, 1, 1, -1.99004745483398, 0.99007225036621]], y)


def loud(x):
    """Loudest 400 ms, K-weighted (momentary maximum, LUFS). Works on clips of any length."""
    p = (kweight(np.pad(x, ((0, 0), (N(0.2), N(0.2))))) ** 2).sum(axis=0)
    return -0.691 + 10 * np.log10(uniform_filter1d(p, N(0.4)).max() + 1e-12)


def limit(x, ceil):
    p = np.abs(x).max(axis=0)
    g = np.minimum(1, ceil / (maximum_filter1d(p, N(0.004)) + 1e-9))
    return np.clip(x * uniform_filter1d(g, N(0.003), mode='nearest'), -ceil, ceil)


def tone(y, *shelves):
    """Zero-phase shelves: (frequency, dB, +1 above / -1 below)."""
    f = np.maximum(np.fft.rfftfreq(y.shape[1] + SR, 1 / SR), 1)
    g = sum(d / (1 + (f / fc) ** (-3 * side)) for fc, d, side in shelves)
    return np.fft.irfft(np.fft.rfft(y, y.shape[1] + SR) * db(g), y.shape[1] + SR)[:, :y.shape[1]]


def master(y, target, drive, shelves, ceil=PEAK):
    """Remove DC and infrasound, balance, shape transients, drive, then set loudness under a true ceiling."""
    y = tone(hi(np.pad(y, ((0, 0), (1, 0))), 19, 2), *shelves)
    y = punch(y, 0.45)
    y = sat(y, drive)
    for _ in range(4):
        y = limit(y * db(np.clip(target - loud(y), -60, 60)), ceil)
    n = N(0.0006)
    y[:, :n] *= np.linspace(0, 1, n)
    y[:, -N(0.02):] *= np.linspace(1, 0, N(0.02))
    return np.pad(y, ((0, 0), (N(0.006), 0)))  # MP3 smears the first samples; give them somewhere to go


# ---------------------------------------------------------------- the sounds
# SOUNDS[name] = (title, (loudness A, loudness B), [idea functions]); a function's docstring is its idea sentence.
SOUNDS = {}


def sound(name, title, loudness):
    def reg(f):
        SOUNDS.setdefault(name, (title, loudness, []))[2].append(f)
        return f
    return reg


# ---- railgun
def _rail(f):
    return sound('railgun-fire', 'Railgun fire', (-14, -11))(f)


@_rail
def rail_slam(m, r):
    """Capacitor slam: the whole charge dumps at once, the rails kick apart and a thick breech block rings under one huge blow."""
    m.add(crack(r, 5, 1800), (None, 3))
    m.add(conv(pulse(m.ab(4, 1.2), r, .4), plate(r, m.ab(29, 83), 3.2, m.ab(2.2, 1.6), 1.6, m.ab(1800, 7000), m.ab(.3, .1), 700)), (3, 4))
    m.add(conv(pulse(.6, r, .6), plate(r, 214, 1.8, .9, 2.3, 9000, .1, 1800)), (-13, 2))
    m.add(sub(r, 2.2, 31, .4), (2, -4))
    m.add(blast(r, .6, 9000, 120, .04, .1, .4, 4), (-14, -1))
    m.add(crackle(r, N(.5), 900 * np.exp(-T(N(.5)) / .1)), (-22, -7), .01)
    g = friction(N(1.6), curve(N(1.6), (0, 70), (1.6, 18)), r) * np.exp(-T(N(1.6)) / .6)
    m.add(conv(g, plate(r, 52, 1, .6, 1.9, 1500)), (-7, -13), .16)
    return m.out((2.8, 4500, -5), (6, 1200), 3.6)


@_rail
def rail_tear(m, r):
    """Plasma tear: no bell at all; the slug rips the air plasma like cloth, and a second deep boom follows the rip."""
    n = N(.42)
    rip = friction(n, curve(n, (0, 900), (.12, 420), (.42, 110)), r, .5)
    rip = conv(rip, blast(r, .03, 12000, 900, .008, .008, .2, 2))[:, :n] * np.exp(-T(n) / .16)
    m.add(rip, (None, 6), 0, curve(n, (0, -.7), (.42, .8)))
    m.add(shaped(rip, lambda f, t: G_lp(f, 260 + 900 * np.exp(-t / .1))), (3, None))
    m.add(crack(r, 9, 900), (-10, 2))
    m.add(blast(r, 2.6, m.ab(700, 5200), m.ab(55, 170), .3, .7, .8, 4), (-1, 3), .10)
    m.add(sub(r, 2.6, 26, .8, 1.2, .09), (3, -2), .11)
    m.add(jet(r, N(1.2), 2600, .6) * np.exp(-T(N(1.2)) / .3), (None, -11), .05)
    return m.out((3.6, 3200, -4), (9, 600), 3.6)


@_rail
def rail_carriage(m, r):
    """Recoil carriage: two breech locks clack, the gun fires, tons of steel slide back on rails, and the carriage slams home a second later."""
    lock = plate(r, 260, .5, .3, 2.1, 8000, 0, 2500)
    m.add(conv(train(N(.2), (0, .085), (.6, 1), 1.0, r), lock), (-7, -7), 0, -.2)
    m.add(crack(r, 4, 2500), (None, 5), .27)
    m.add(blast(r, .7, 9000, 260, .05, .12, .4, 4), (-9, 4), .27)
    m.add(sub(r, .8, 41, .16), (1, -6), .27)
    m.add(conv(pulse(3, r, .4), plate(r, 64, 1.6, .8, 1.4, 4000, .4, 500)), (1, 0), .27)
    n = N(.75)
    slide = scrape(r, n, plate(r, 95, .4, .25, 1.8, 6000), 60, 900) * curve(n, (0, 1), (.2, .8), (.55, .5), (.75, .25))
    m.add(slide, (-1, 2), .33, curve(n, (0, -.1), (.75, .3)))
    home = conv(train(N(.3), chatter(0, .07, .5, 4), (1, .4, .2, .1), m.ab(6, 1.2), r), plate(r, m.ab(55, 131), 1.8, 1.1, 1.5, 8000, m.ab(.4, 0), m.ab(800, 1500)))
    m.add(home, (3, 3), 1.12)
    m.add(sub(r, .8, 44, .14), (-1, -8), 1.12)
    n = N(.7)
    m.add(jet(r, n, 4200, .2, .8) * np.minimum(1, T(n) / .05) * np.exp(-T(n) / .2), (-26, -14), 1.3)
    return m.out((2.0, 5500, -9), (4, 1000), 3.4)


# ---- autocannon
def _auto(f):
    return sound('autocannon-burst', 'Autocannon burst', (-15, -12))(f)


@_auto
def auto_slow(m, r):
    """Five heavy rounds, slow enough to count: each has its own bolt slam, muzzle blow and a big case that falls on deck plate."""
    bolt, big = plate(r, 180, .5, .3, 2.2, 7000, .2, 1500), plate(r, 58, 1.0, .5, 1.6, 3500, .4, 500)
    for k, t in enumerate(np.arange(5) * .152 + np.r_[0, r.normal(0, .005, 4)]):
        g = -1.2 + .3 * k
        m.add(crack(r, 4, 1500), (None, 1 + g), t)
        m.add(blast(r, .5, m.ab(900, 5500) * r.uniform(.8, 1.2), 110, .05, .1, .4, 4), (-7 + g, 1 + g), t, r.uniform(-.1, .1))
        m.add(conv(pulse(m.ab(3, 1.5), r, .5), big), (2 + g, -3 + g), t)
        m.add(sub(r, .5, 43, .11), (4 + g, 2 + g), t)
        m.add(conv(train(N(.05), (0, .03), (1, .6), .8, r), bolt), (-5 + g, -7 + g), t + .055, .25)
    m.add(grains(r, 1.6, 9, lambda q: .25 + q.uniform(0, .8), (900, 2200), (.08, .25), hard=.1), (-14, -13), .05)
    return m.out((1.6, 5000, -10), (5, 1300), 2.4)


@_auto
def auto_rotary(m, r):
    """Rotary: a geared motor spins up, thirty rounds fuse into one ripping roar, then the barrels grind to a stop."""
    n = N(1.35)
    gaps = 1 / np.interp(np.arange(34), (0, 6, 34), (17, 31, 33)) * (1 + .05 * r.standard_normal(34))
    t = np.cumsum(gaps) - gaps[0]
    amps = r.uniform(.75, 1.1, 34)
    shot = blast(r, .16, m.ab(1100, 8000), 180, .02, .035, .3, 4)
    m.add(conv(train(n, t, amps, .3, r, 0), shot), (-4, 5))
    m.add(conv(train(n, t, amps, 2.5, r), plate(r, 73, .7, .35, 1.9, m.ab(1500, 5000), .3, 700)), (3, -3))
    e = np.minimum(1, T(n) / .15) * (T(n) < t[-1] + .03)
    m.add(lo(wide(n, r), 90, 3) * e * (1 + .5 * smooth_noise(n, 30, r)), (-2, -5))
    k = N(2.3)
    spin = curve(k, (0, 40), (.25, 260), (1.2, 270), (2.3, 18))
    gear = conv(friction(k, spin, r, .06) * curve(k, (0, .6), (.2, 1), (1.2, 1), (2.3, 0)), plate(r, 310, .25, .12, 2.6, 6000, .1, 2500))
    m.add(gear, (-6, -7))
    return m.out((1.5, 5500, -9), (4, 1200), 2.6)


@_auto
def auto_twin(m, r):
    """Twin mounts answer each other left and right in a limping rhythm; each barrel is a tube that honks, and the belt rattles between shots."""
    def tube(f, q):
        d = int(SR / f)
        ir = np.zeros(N(.25))
        ir[::d] = q ** np.arange(len(ir[::d])) * np.where(np.arange(len(ir[::d])) % 2, -1, 1)
        return lo(ir, 3000, 1)
    L, R = tube(163, .80), tube(118, .82)
    t = 0
    for k, gap in enumerate((.075, .19, .075, .19, .075, .11, .075, .075, 0)):
        left = k % 2 == 0
        x = conv(blast(r, .06, m.ab(1200, 3200), 300, .012, .012, .2, 2), L if left else R)
        m.add(x, (3, 5), t, -.75 if left else .75)
        m.add(crack(r, 2, 2500), (None, -7), t, 0)
        m.add(sub(r, .25, 61 if left else 53, .04), (-4, -6), t)
        m.add(conv(pulse(2, r, .5), plate(r, 188 if left else 141, .5, .25, 1.5, 3000, .3, 900)), (-2, -8), t)
        t += gap
    m.add(grains(r, 1.5, 70, lambda q: q.uniform(0, 1.15), (1100, 5200), (.015, .05), hard=.6), (-12, -8))
    return m.out((2.4, 3800, -7), (7, 900), 2.5)


# ---- laser
def _laser(f):
    return sound('laser-beam', 'Laser beam', (-17, -13))(f)


@_laser
def laser_coolant(m, r):
    """Heat, not light: a capacitor thud, then coolant flashes to steam and hammers through the pipes until the valve shuts."""
    n = N(1.7)
    e = curve(n, (0, 0), (.03, .5), (.5, .8), (1.35, 1), (1.4, .12), (1.7, 0))
    pipe = plate(r, 235, .5, .3, 3.8, 6000, 0, 1500)
    m.add(conv(pulse(2, r, .5), plate(r, 61, 1, .6, 1.6, 4000)), (1, 0))
    m.add(sub(r, .8, 40, .12), (-1, 0))
    boil = conv(crackle(r, n, curve(n, (0, 60), (.5, 380), (1.35, 900)), (200, 3500), 3, 2.2) * e, pipe)
    m.add(boil, (7, 1), .03)
    m.add(jet(r, n, curve(n, (0, 900), (1.35, 3800), (1.7, 1500)), .3, .9) * e * (1 + .35 * smooth_noise(n, 24, r)), (-9, 3), .02)
    m.add(lo(wide(n, r), 110, 3) * e * np.exp(.5 * smooth_noise(n, 13, r)), (-5, -9))
    m.add(conv(train(N(.2), (0, .06), (1, .35), 1.5, r), plate(r, 150, .8, .5, 2.2, 5000)), (-1, -3), 1.38)
    return m.out((1.6, 6000, -9), (5, 1100), 2.6)


@_laser
def laser_ablate(m, r):
    """Pulsed drill: each light pulse blows a pop of plasma off the target; the pops speed up, bite deeper and spit molten metal."""
    n = N(1.5)
    rate = curve(n, (0, 17), (.5, 31), (1.4, 58))
    p = friction(n, rate, r, .13) * curve(n, (0, .8), (1.35, 1.1), (1.42, 0))
    pop = blast(r, .06, m.ab(1300, 5000), 250, .006, .010, .3, 5)
    x = conv(p, pop)[:, :n]
    m.add(shaped(x, lambda f, t: .25 + G_bp(f, 500 * 2 ** (1.7 * np.clip(t, 0, 1.4)), 1.0)), (0, 3))
    m.add(conv(p, plate(r, m.ab(44, 84), .5, .22, 1.9, m.ab(900, 1700), .3, 600)), (3, 0))
    m.add(crackle(r, N(1.9), curve(N(1.9), (0, 200), (1.3, 1100), (1.9, 20)), (1800, 9000), 1, 1.4), (-24, -11))
    m.add(blast(r, .5, 2500, 90, .05, .1, .5, 3), (-1, 0))
    m.add(lo(p, 120, 2), (6, 3))
    m.add(blast(r, .9, m.ab(500, 3000), 80, .1, .22, .7, 4), (-1, -1), 1.42)
    return m.out((2.0, 6500, -9), (9, 1000), 2.6)


@_laser
def laser_strain(m, r):
    """Transformer strain: the emitter's coils buzz against their mounts, the load swells until loose plates rattle, then a breaker cuts it dead."""
    n = N(1.75)
    e = curve(n, (0, .35), (.12, .5), (.9, .75), (1.7, 1.1), (1.712, 0), (1.75, 0))
    t = T(n)
    ph = np.cumsum(47 * (1 + .006 * smooth_noise(n, 6, r))) / SR
    buzz = np.tanh(5 * np.sin(2 * np.pi * ph) + 3 * np.sin(4 * np.pi * ph + .7)) + .35 * r.standard_normal(n)
    buzz = np.diff(buzz, prepend=0) * (1 + .3 * smooth_noise(n, 35, r))
    core = conv(buzz, plate(r, 119, .25, .12, 1.4, 5500, .1, 1800))[:, :n]
    m.add(shaped(core, lambda f, t: G_lp(f, m.ab(230, 500) + m.ab(700, 2600) * np.clip(t / 1.7, 0, 1) ** 1.5)) * e, (3, 4), 0, 0, True)
    slap = friction(n, np.full(n, 47.0), r, .05) * (r.random(n) < np.clip(t / 1.7, .15, .9)) * e
    m.add(conv(slap, plate(r, 260, .2, .1, 2.7, 8000, .1, 2500)), (-7, -3))
    m.add(conv(pulse(1.5, r, .5), plate(r, 128, .6, .3, 2.1, 5000)), (-1, -1))
    m.add(crackle(r, n, 500 * e ** 3, (1500, 9000), 1.5, 1.3), (None, -13))
    m.add(conv(train(N(.12), (0, .02), (1, .5), 1.2, r), plate(r, 74, 1.2, .8, 1.7, 5000)), (2, 2), 1.705)
    m.add(sub(r, .8, 37, .15), (0, -2), 1.705)
    return m.out((1.3, 5000, -12), (3, 1300), 2.7)


@_laser
def laser_burn(m, r):
    """Slow burn: a heavy shutter opens, one low tone leans in and climbs, the metal at the far end sings and ticks, and the shutter drops."""
    n = N(1.9)
    t = T(n)
    e = curve(n, (0, 0), (.10, 0), (.16, .7), (1.0, .85), (1.62, 1), (1.64, 0), (1.9, 0))
    ph = 2 * np.pi * np.cumsum(curve(n, (0, 58), (.5, 60), (1.62, 87)) * (1 + .002 * smooth_noise(n, 5, r))) / SR
    hum = sum(a * np.sin(k * ph + r.random() * 6) for k, a in ((1, 1), (2, .8), (3, .5), (4, .32), (6, .2), (9, .1))) * (1 + .12 * smooth_noise(n, 11, r))
    m.add(sat(hum * e, 2), (4, 2), 0, 0, True)
    sing = conv(r.standard_normal(n) * e, plate(r, m.ab(310, 420), .9, .7, 1.9, m.ab(2200, 5200), .2, 2600))[:, :n]
    m.add(shaped(sing, lambda f, t: G_bp(f, 700 * 2 ** (1.3 * np.clip(t, 0, 1.7)), .8)) * e, (-10, -4), .03)
    m.add(crackle(r, N(2.4), curve(N(2.4), (0, 0), (.15, 120), (1.6, 520), (1.7, 160), (2.4, 6)), (1500, 7500), 1.6, 1.8), (-18, -10))
    m.add(conv(train(N(.1), (0, .035), (1, .6), 1.6, r), plate(r, 96, .7, .4, 1.8, 4200)), (2, 0))
    m.add(conv(pulse(2.2, r, .4), plate(r, 71, 1.1, .7, 1.6, 3500)), (3, 2), 1.63)
    m.add(sub(r, .9, 38, .18), (1, 1), 1.63)
    m.add(grains(r, 1.0, 14, lambda q: q.gamma(1.3, .22), (1800, 5200), (.05, .2), hard=.6), (-22, -15), 1.7)  # the target cools and ticks
    return m.out((1.6, 5200, -10), (4, 1250), 3.0, fade=.5)


# ---- missile launch
def _launch(f):
    return sound('missile-launch', 'Missile launch', (-16, -12))(f)


@_launch
def launch_cold(m, r):
    """Cold launch: gas kicks the missile up the tube, metal slides on metal, half a second of nothing, then the motor lights outside and leaves."""
    m.add(blast(r, .5, m.ab(700, 2200), 90, .06, .1, .3, 3), (1, 0))
    m.add(sub(r, .8, 36, .2), (3, 1))
    n = N(.3)
    m.add(scrape(r, n, plate(r, 88, .4, .25, 3.1, 5000), 80, 1500) * curve(n, (0, .3), (.2, 1), (.3, .2)), (0, -3), .03, curve(n, (0, -.4), (.3, .1)))
    m.add(conv(pulse(3, r, .4), plate(r, 57, 1.2, .8, 1.6, 2500)), (1, -5), .33)
    n = N(3.0)
    t = T(n)
    mot = jet(r, n, curve(n, (0, 1500), (.2, 900), (1.2, 420), (3, 160)), 1.3, 1.5)
    mot = shaped(mot * np.minimum(1, t / .006) * (np.exp(-t / .5) + .45 * np.exp(-t / 1.4)), lambda f, t: G_lp(f, 400 + 9000 * np.exp(-t / .45)))
    m.add(mot, (-8, 4), .84, curve(n, (0, 0), (2.5, .85)))
    m.add(blast(r, .8, m.ab(500, 6000), 80, .06, .2, .5, 4), (-3, 2), .84)
    m.add(sub(r, 1.2, 30, .35), (-1, 1), .84)
    return m.out((3.0, 4000, -7), (8, 900), 4.0, fade=.6)


@_launch
def launch_hot(m, r):
    """Hot launch: the motor fires inside the cell, exhaust slams the deflector and the crackling roar tears away across the bow."""
    n = N(2.7)
    t = T(n)
    e = np.minimum(1, t / .02) * np.exp(-t / .75)
    x = jet(r, n, curve(n, (0, 700), (.25, 1700), (1, 1000), (2.7, 260)), 1.7, 1.6) * e
    x = x * (1 + .5 * smooth_noise(n, 28, r))
    m.add(sat(shaped(x, lambda f, t: G_lp(f, 700 + 12000 * np.exp(-t / .55))), 3, .3), (-12, 4), 0, curve(n, (0, -.6), (.5, -.1), (1.8, .95)))
    m.add(crack(r, 7, 1200), (None, 1))
    m.add(conv(pulse(2, r, .4), plate(r, 74, .8, .5, 1.7, 3000)), (2, -4))
    m.add(conv(lo(x, 500, 1).mean(axis=0), plate(r, 33, 1.5, 1.0, 1.5, 1300, .25, 400))[:, :n], (4, -4))
    m.add(lo(wide(n, r), 75, 3) * e * np.exp(.6 * smooth_noise(n, 9, r)), (5, 4))
    m.add(crackle(r, n, 700 * np.exp(-t / .5), (500, 6000), 3, 1.5), (-16, -4))
    m.add(conv(train(N(.6), chatter(.05, .05, 1.12, 8), np.linspace(1, .3, 8), 2, r), plate(r, 130, .5, .3, 2.4, 3500)), (-4, -9))
    return m.out((2.6, 5000, -9), (4, 1000), 3.4, fade=.7)


@_launch
def launch_ripple(m, r):
    """Ripple of four: magnetic clamps let go one after another, and four small birds spit out of their racks left to right."""
    for k in range(4):
        at, p = .27 * k + (0, .02, -.015, .03)[k], (-.8, -.25, .3, .85)[k]
        m.add(conv(train(N(.1), (0, .022), (1, .5), 1, r), plate(r, 165 + 23 * k, .5, .3, 2.0, 5500, .1, 1800)), (2, 1), at, p)
        m.add(conv(pulse(4, r, .3), plate(r, 48, .8, .5, 1.5, 1500)), (2, -9), at)
        n = N(.95)
        t = T(n)
        f = (2100, 1700, 2500, 1500)[k]
        x = jet(r, n, f * (.35 + 1.2 * np.exp(-((t - .1) / .12) ** 2) + .4 * np.exp(-t / .3)), .7, .75)
        m.add(x * np.minimum(1, t / .035) * np.exp(-t / .22), (-11, 2), at + .05, np.clip(p + curve(n, (0, 0), (.9, -.6 * np.sign(p))), -1, 1))
        m.add(sub(r, .5, 50 + 4 * k, .1), (-3, -6), at + .05)
        m.add(blast(r, .3, m.ab(800, 5000), 200, .03, .05, .3, 3), (-4, -1), at + .05, p)
    return m.out((2.2, 4500, -10), (6, 1100), 2.9)


@_launch
def launch_rail(m, r):
    """Catapult: magnets grab the missile one after another, faster and faster along the tube past you, a short nothing, then its motor catches far outside."""
    at, gap = 0.0, .105
    hits = []
    while gap > .016:
        hits.append(at)
        at, gap = at + gap, gap * .855
    for k, a in enumerate(hits):
        u = k / (len(hits) - 1)
        m.add(conv(pulse(3.2 - 1.6 * u, r, .3), plate(r, 62 + 60 * u, .5, .22, 1.7, m.ab(1500, 4200), .2, 1100)), (-6 + 7 * u, -7 + 6 * u), a, -.8 + 1.6 * u)
    n = N(at + .06)
    m.add(scrape(r, n, plate(r, 104, .4, .2, 2.6, 4200), 90, 1400) * curve(n, (0, .05), (at, 1), (at + .06, 0)), (-6, -6), 0, curve(n, (0, -.8), (at, .8)))
    m.add(blast(r, .5, m.ab(420, 2600), 70, .05, .12, .3, 3), (2, 2), at, .5)
    m.add(sub(r, 1.0, 34, .24), (4, 2), at)
    b = at + .42
    k = N(2.3)
    t = T(k)
    mot = jet(r, k, curve(k, (0, 900), (.25, 700), (2.3, 190)), 1.1, 1.3) * np.minimum(1, t / .03) * (np.exp(-t / .45) + .35 * np.exp(-t / 1.2))
    m.add(shaped(mot, lambda f, t: G_lp(f, 350 + 6500 * np.exp(-t / .5))), (-9, 3), b, curve(k, (0, .3), (2.0, .95)))
    m.add(sub(r, .9, 29, .3), (-3, -1), b)
    return m.out((2.8, 4500, -8), (5, 1150), 3.7, fade=.7)


# ---- missile impact
def _boom(f):
    return sound('missile-impact', 'Missile impact', (-13, -10))(f)


@_boom
def boom_jet(m, r):
    """Shaped charge: one razor crack, a molten jet punches the plate, and sparks of liquid metal spray and tick as they freeze."""
    m.add(crack(r, 3, 3500), (-12, 5))
    m.add(conv(pulse(m.ab(1.5, .5), r, .6), plate(r, 92, 2.2, 1.4, 1.9, m.ab(2500, 9000), .1, 1300)), (2, 0))
    m.add(blast(r, .5, 12000, 300, .025, .06, .3, 5), (-9, 3))
    m.add(sub(r, .9, 44, .14, 1.0, .03), (3, 0))
    n = N(.55)
    m.add(jet(r, n, curve(n, (0, 6500), (.55, 1800)), .8, .6) * np.exp(-T(n) / .13), (-20, -1), .012)
    m.add(crackle(r, N(1.8), 1500 * np.exp(-T(N(1.8)) / .35), (2500, 13000), .8, 1.6), (None, -5), .04)
    m.add(grains(r, 2.2, 45, lambda q: .08 + q.exponential(.4), (1500, 7500), (.02, .12), hard=.2), (-15, -8))
    return m.out((1.7, 7500, -11), (4, 1500), 2.8)


@_boom
def boom_fireball(m, r):
    """Fireball: a slow, wide pressure wave that rolls and tears for seconds, sags in pitch, then lets wreckage rain down."""
    m.add(crack(r, 12, 500), (-8, 1))
    m.add(blast(r, 3.6, m.ab(260, 2400), 50, .45, 1.1, 1.1, 5), (1, 4))
    m.add(blast(r, 2.4, m.ab(180, 1800), 60, .3, .6, .9, 4), (1, 0), .13)
    m.add(sub(r, 3.4, 23, 1.1, 1.3, .16), (5, 5))
    m.add(conv(pulse(9, r, .3), plate(r, 24, 3, 2.2, 1.4, 400, .7, 200)), (6, -4), .02)
    m.add(grains(r, 3.6, 70, lambda q: .7 + q.gamma(2.2, .45), (350, 3500), (.03, .2), hard=.4), (-13, -9))
    return m.out((4.0, 2800, -5), (6, 420), 4.6, fade=.8)


@_boom
def boom_inside(m, r):
    """Late fuze: it punches in with a thud, grinds through a deck, and only then goes off inside, bursting compartments in turn."""
    m.add(conv(pulse(2.2, r, .6), plate(r, 79, 1.2, .7, 1.7, 4500, .3, 900)), (1, 1))
    m.add(crack(r, 3, 2000), (None, -1))
    m.add(sub(r, .5, 55, .09), (0, -2))
    n = N(.24)
    m.add(scrape(r, n, plate(r, 140, .3, .2, 2.3, 5000), 45, 1200) * curve(n, (0, .5), (.24, 1)), (-3, -4), .02)
    box = plate(r, m.ab(83, 127), 1.4, .7, 1.2, m.ab(2200, 5000), .05, 900)
    for at, g, f in ((.27, 0, 3200), (.47, -4, 2000), (.61, -6, 2600), (.92, -8, 1500)):
        x = blast(r, 1.3, m.ab(f * .2, f), m.ab(75, 150), .14, .28, .8, 5)
        m.add(x, (-3 + g, 0 + g), at, r.uniform(-.4, .4))
        m.add(conv(x.mean(axis=0) * .1, box), (2 + g, 4 + g), at)
        m.add(conv(x.mean(axis=0) * .1, plate(r, m.ab(140, 190) * r.uniform(.85, 1.2), .8, .4, 2.3, 4000, 0, 1500)), (1 + g, 2 + g), at)
        m.add(sub(r, 1.3, 33 + 40 * (at - .27), .28), (0 + g, -4 + g), at)
        m.add(conv(train(N(.15), chatter(0, .02, 1.3, 5), r.uniform(.4, 1, 5), .8, r), plate(r, 230, .4, .25, 2.6, 6000)), (-8 + g, -5 + g), at + .03, r.uniform(-.7, .7))
    m.add(grains(r, 2.6, 34, lambda q: .5 + q.gamma(2, .4), (250, 1800), (.05, .3)), (-12, -10))
    return m.out((2.2, 3500, -9), (5, 1000), 3.6, fade=.5)


# ---- armour hit
def _armor(f):
    return sound('armor-hit', 'Armour hit', (-14, -12))(f)


@_armor
def armor_bell(m, r):
    """Struck slab: a slug stops dead on thick plate and the whole belt of armour tolls, long, low and out of tune with itself."""
    m.add(crack(r, 2, 3000), (None, 0))
    m.add(conv(pulse(m.ab(2.5, .9), r, .4), plate(r, m.ab(43, 67), 4.2, m.ab(3.4, 3.0), 1.27, m.ab(1600, 6500), .3, 700)), (3, 3))
    m.add(conv(pulse(1.2, r, .4), plate(r, 171, 2.4, 1.5, 1.9, 7000, .3, 1500)), (-9, -5))
    m.add(sub(r, 1.2, 39, .2), (2, 0))
    m.add(blast(r, .3, 5000, 300, .02, .04, .3, 4), (-9, -1))
    return m.out((2.4, 6000, -14), (3, 1300), 4.2, fade=.8)


@_armor
def armor_skid(m, r):
    """Glancing blow: the slug skips and gouges along the hull from one side to the other, screeches and spins off."""
    n = N(1.15)
    t = T(n)
    path = curve(n, (0, -.9), (1.0, .9))
    m.add(conv(pulse(1.5, r, .5), plate(r, 83, 1, .5, 1.8, 5000, .3, 900)), (1, 1), 0, -.5)
    m.add(crack(r, 3, 2500), (None, 1), 0)
    m.add(sub(r, .5, 50, .1), (2, 0))
    hop = chatter(.05, .13, .84, 9)
    m.add(conv(train(n, hop, .9 ** np.arange(9), 1.2, r, .8), plate(r, 118, .5, .28, 2.2, 6500, .1, 1500)), (1, 0), 0)
    gouge = scrape(r, n, plate(r, 240, .3, .15, 2.9, 9000, 0, 3000), 150, 2600)
    stick = conv(friction(n, curve(n, (0, 520), (.6, 900), (1.1, 1500)), r, .18), plate(r, 370, .3, .2, 2.4, 9000, 0, 3000))[:, :n]
    e = np.minimum(1, t / .02) * np.exp(-t / .5) * np.exp(.5 * smooth_noise(n, 18, r))
    m.add((gouge / gouge.std() + .7 * stick / stick.std()).mean(axis=0) * e, (-9, 2), .03, path)
    m.add(conv(friction(n, curve(n, (0, 130), (1.1, 45)), r, .3) * np.exp(-t / .5), plate(r, 52, .6, .4, 1.5, 1300)), (0, -8), .04)
    m.add(crackle(r, n, 900 * np.exp(-t / .4), (3000, 13000), .7, 1.6), (None, -9), .03, 0)
    return m.out((1.8, 6500, -10), (6, 1500), 2.2)


@_armor
def armor_crush(m, r):
    """Crushed ceramic: the tile powders and swallows the blow, dry and close with no ring; spall patters on the inside wall."""
    n = N(.45)
    t = T(n)
    m.add(blast(r, .35, m.ab(1200, 6000), 150, .03, .045, .2, 6), (-1, 3))
    m.add(sub(r, .5, 47, .075, .9, .02), (4, 2))
    crunch = crackle(r, n, 3200 * np.exp(-t / .07) + 250 * np.exp(-t / .2), (350, 6500), 2.2, 1.2)
    m.add(sat(crunch, 4), (-3, 2), .003)
    m.add(conv(pulse(7, r, .3), plate(r, 63, .4, .16, 1.6, 900, .3, 900)), (3, -4))
    m.add(grains(r, 1.5, 85, lambda q: .10 + q.gamma(1.6, .17), (700, 6000), (.006, .03), np.array([1, 1.83, 2.61, 3.9]), hard=1.0), (-9, -9))
    return m.out((.7, 5000, -15), (3, 1400), 1.7)


@_armor
def armor_buckle(m, r):
    """Two beats: the slug lands with a flat, heavy knock, the plate holds for a moment, then a frame behind it bends and lets go."""
    m.add(crack(r, 4, 1800), (None, 0))
    m.add(conv(pulse(m.ab(5, 2), r, .3), plate(r, m.ab(52, 78), .8, .4, 1.6, m.ab(1300, 5200), .3, 900)), (4, 4))
    m.add(sub(r, .9, 42, .16), (4, 2))
    m.add(blast(r, .25, m.ab(900, 4500), 200, .02, .05, .2, 4), (-3, 0))
    n = N(.5)
    m.add(scrape(r, n, plate(r, 91, .7, .4, 1.5, 3200, .3, 900), 46, 700) * curve(n, (0, 0), (.1, .4), (.42, 1), (.5, 0)), (0, -4), .22, curve(n, (0, -.3), (.5, .3)))
    m.add(conv(train(N(.1), (0, .03), (1, .4), 2.2, r), plate(r, 58, 1.6, 1.1, 1.45, 3000, .3, 700)), (2, 0), .70, .3)
    m.add(grains(r, 1.2, 28, lambda q: q.gamma(1.5, .16), (600, 4500), (.02, .09), hard=.8), (-15, -9), .74)
    return m.out((1.6, 5000, -12), (4, 1300), 2.7, fade=.5)


# ---- shield hit
def _shit(f):
    return sound('shield-hit', 'Shield hit', (-17, -13))(f)


@_shit
def shield_skin(m, r):
    """Drum skin: the field is a stretched membrane the size of the ship; the blow dents it, it bounces back and the ripple circles round."""
    n = N(2.0)
    t = T(n)
    y = np.zeros((2, n))
    for k, q in enumerate(np.concatenate([MEMBRANE, MEMBRANE[2:] * 1.93])):
        f = m.ab(43, 58) * q * (1 + .5 * np.exp(-t / .07) + .06 * np.exp(-t / .5) * np.sin(2 * np.pi * 3.7 * t))
        s = np.sin(2 * np.pi * np.cumsum(f) / SR + r.uniform(0, .6)) * np.exp(-t / (.55 / (1 + .16 * k))) * (.93 ** k)
        y += st(s, .8 * np.sin(2 * np.pi * (1.3 + .17 * k) * t + k))
    m.add(y, (1, 0))
    rip = shaped(wide(n, r), lambda f, t: G_bp(f, 420 + 700 * np.exp(-t / .3), .5)) * np.exp(-t / .4) * (.55 + .45 * np.sin(2 * np.pi * np.cumsum(19 * np.exp(-t / .9)) / SR))
    m.add(rip, (-9, -1))
    m.add(blast(r, .3, m.ab(700, 4000), 150, .03, .05, .3, 3), (-2, 1))
    m.add(sub(r, .8, 35, .18, 1.2, .05), (2, 1))
    return m.out((2.0, 4500, -9), (5, 1000), 2.6, fade=.6)


@_shit
def shield_arcs(m, r):
    """Lightning net: no pitch; the energy lands as a flat smack and crawls outward in branching arcs that spit and die."""
    n = N(1.5)
    t = T(n)
    m.add(blast(r, .25, 11000, 500, .015, .03, .2, 6), (-8, 3))
    m.add(crack(r, 2, 4000), (None, 1))
    burst = np.zeros(n)
    for k, at in enumerate(chatter(.0, .035, 1.22, 11)):
        i = N(at)
        if i < n:
            burst[i:] += np.exp(-(t[:n - i]) / r.uniform(.012, .05)) * .88 ** k
    m.add(crackle(r, n, 7000 * burst, (700, 12000), .7, 1.5), (-10, 2), .002)
    buzz = friction(n, np.full(n, 118.0), r, .3) * burst
    m.add(conv(buzz, blast(r, .02, 9000, 1500, .005, .005, .2, 3))[:, :n], (-9, -1))
    m.add(conv(lo(burst * r.standard_normal(n), 400), plate(r, 61, .5, .22, 2.6, 1600, 0, 700)), (2, -8))
    m.add(sub(r, .5, 44, .09), (2, 0))
    return m.out((1.2, 8000, -11), (4, 1300), 1.9)


@_shit
def shield_brake(m, r):
    """Magnetic brake: the field catches the slug and drags it to a stop; a groan climbs in strain for half a second, then lets go with a thump."""
    n = N(.62)
    t = T(n)
    m.add(conv(pulse(3, r, .4), plate(r, 97, .5, .25, 1.6, 2500)), (-3, -2))
    m.add(blast(r, .2, 3000, 200, .02, .035, .2, 3), (-6, 0))
    s = friction(n, curve(n, (0, 48), (.62, 205)), r, .07)
    grip = conv(s, blast(r, .03, 2600, 300, .01, .008, .1, 3))[:, :n]
    grip = shaped(grip, lambda f, t: .2 + G_bp(f, 260 * 2 ** (2.6 * np.clip(t / .6, 0, 1)), .45) + .6 * G_bp(f, 900 * 2 ** (1.4 * np.clip(t / .6, 0, 1)), .3))
    e = curve(n, (0, .25), (.55, 1), (.61, .9), (.62, 0))
    m.add(sat(grip * e, 3), (1, 2), .01)
    m.add(lo(wide(n, r), 140, 3) * e ** 1.5, (1, -1), .01)
    m.add(blast(r, 1.4, m.ab(500, 2400), 70, .12, .3, .5, 4), (-1, 1), .63)
    m.add(sub(r, 1.6, 29, .4, 1.0, .08), (4, 3), .63)
    return m.out((2.6, 3000, -7), (7, 800), 2.7, fade=.5)


# ---- shield collapse
def _coll(f):
    return sound('shield-collapse', 'Shield collapse', (-15, -11))(f)


@_coll
def coll_glass(m, r):
    """Frozen dome: the field sets hard as glass, cracks run across it, and the whole dome drops in sheets of heavy shards."""
    glass = np.array([1, 2.32, 4.25, 6.63, 9.38])
    n = N(.5)
    run = train(n, chatter(0, .11, .74, 12), np.linspace(.6, 1, 12), .35, r, 1)
    m.add(conv(run, plate(r, 340, .3, .18, 2.7, 11000, 0, 4000)), (-7, -2))
    m.add(conv(run, plate(r, 71, .5, .3, 1.7, 1300)), (1, -8))
    m.add(crack(r, 4, 2500), (-12, 3), .42)
    m.add(blast(r, .9, m.ab(900, 9000), 150, .06, .15, .5, 4), (0, 1), .42)
    m.add(sub(r, 1.5, 33, .4), (4, 2), .42)
    m.add(grains(r, 2.8, 230, lambda q: .42 + q.gamma(1.5, .28), (700, 7000), (.03, .3), glass, hard=.5, tilt=.45), (-9, 2))
    m.add(grains(r, 2.6, 26, lambda q: .45 + q.gamma(1.5, .3), (210, 800), (.08, .4), glass, hard=.6), (-2, -3))
    return m.out((2.8, 7500, -9), (5, 1400), 3.6, fade=.6)


@_coll
def coll_winddown(m, r):
    """Power loss: breakers trip one by one, the generator's heavy rotor loses its load, slows, wobbles and stops, and nothing replaces it."""
    n = N(3.0)
    t = T(n)
    rate = 150 * np.exp(-t / .95) + 5
    rot = friction(n, rate, r, .05)
    e = curve(n, (0, 1), (1.2, .8), (2.5, .45), (3.0, .1))
    m.add(conv(rot * e, plate(r, 109, .35, .2, 1.8, 3500, .2, 900)), (0, 1))
    m.add(shaped(conv(rot, blast(r, .06, 4000, 400, .02, .02, .1, 3))[:, :n] * e, lambda f, t: G_lp(f, 300 + 2500 * np.exp(-t / .6))), (-5, 2))
    m.add(lo(wide(n, r), 85, 3) * e * (1 + .8 * np.sin(2 * np.pi * np.cumsum(rate / 9) / SR)), (2, 0))
    for at, g, p in ((0, 2, -.6), (.31, -1, .5), (.53, 0, -.2), (1.02, 1, .7)):
        m.add(conv(train(N(.08), (0, .013), (1, .6), .8, r), plate(r, 126, .9, .5, 2.0, 7000, .1, 1500)), (0 + g, 0 + g), at, p)
        m.add(sub(r, .5, 45, .1), (1 + g, -1 + g), at)
        m.add(crackle(r, N(.18), 2500 * np.exp(-T(N(.18)) / .04), (900, 9000), 1.5, 1.3), (-12 + g, -8 + g), at, p)
    m.add(conv(pulse(9, r, .3), plate(r, 37, 1.5, 1.0, 1.4, 900)), (1, -2), 2.86)
    return m.out((2.4, 3500, -10), (4, 1000), 4.0, fade=.5)


@_coll
def coll_implode(m, r):
    """Implosion: the first crack turns inward, arcs race to the centre and drag the air with them, a dead beat, then the pressure comes back."""
    n = N(.95)
    t = T(n)
    m.add(blast(r, .3, m.ab(900, 6000), 200, .03, .05, .3, 4), (-1, 0))
    rise = (t / t[-1]) ** 2.2
    arcs = crackle(r, n, 100 + 6500 * rise, (600, 11000), .9, 1.6) * (.15 + rise)
    m.add(arcs, (-11, 1), 0, 0, True)
    suck = shaped(wide(n, r, 1.2), lambda f, t: G_bp(f, 170 * 2 ** (4.0 * np.clip(t / .95, 0, 1) ** 1.6), .8)) * (.05 + rise)
    m.add(suck, (-3, 1), 0, 0, True)
    m.add(conv(friction(n, 30 + 240 * rise, r, .2) * (.1 + rise), plate(r, 85, .4, .2, 1.6, 2500)), (1, -6))
    m.add(crack(r, 6, 1200), (-8, 3), 1.06)
    m.add(blast(r, 2.6, m.ab(500, 4500), 60, .25, .7, .9, 5), (1, 3), 1.06)
    m.add(sub(r, 2.6, 25, .8, 1.4, .1), (4, 3), 1.06)
    return m.out((3.6, 3500, -6), (9, 850), 4.2, fade=.8)


# ---- module break
def _mod(f):
    return sound('module-break', 'Module break', (-15, -12))(f)


@_mod
def mod_shear(m, r):
    """Shear: rivets pop one, two, then all at once, the mount screams as it bends, and the module tears loose and tumbles off."""
    tp = np.r_[0, .21, .37, .49, .58, .65, .70, .745, .78, .81, .835, .86]
    pop = train(N(.95), tp, r.uniform(.6, 1, 12), .6, r, .8)
    m.add(conv(pop, plate(r, 147, .7, .4, 2.1, 7500, .1, 1800)), (0, 1))
    m.add(conv(pop, plate(r, 49, .8, .5, 1.5, 900)), (2, -5))
    n = N(1.5)
    t = T(n)
    f = curve(n, (0, 55), (.7, 190), (1.0, 330), (1.5, 60))
    e = curve(n, (0, .1), (.6, .6), (.95, 1), (1.05, .5), (1.5, 0))
    m.add(conv(friction(n, f, r, .16) * e, plate(r, 104, .6, .4, 2.6, 5000, 0, 1500)), (1, 3), .1)
    m.add(blast(r, 1.0, m.ab(700, 4500), 110, .08, .2, .5, 5), (0, 2), 1.04)
    m.add(sub(r, 1.4, 34, .3), (3, 2), 1.04)
    m.add(grains(r, 2.6, 34, lambda q: 1.08 + q.gamma(1.6, .3), (220, 2600), (.05, .4)), (-8, -5))
    return m.out((2.0, 5500, -10), (5, 1300), 3.4, fade=.5)


@_mod
def mod_seize(m, r):
    """Seizure: a pump the size of a room loses a bearing; it knocks, grinds, wobbles slower and slower and locks solid with a bang."""
    n = N(2.1)
    t = T(n)
    rate = curve(n, (0, 23), (1.0, 13), (1.9, 5), (2.1, 4))
    knock = friction(n, rate, r, .12)
    m.add(conv(knock, plate(r, m.ab(37, 68), .7, .4, 1.5, m.ab(700, 3500), .4, 500)), (6, 2))
    ph = np.cumsum(rate) / SR
    w = np.clip(np.sin(2 * np.pi * ph), 0, 1) ** 1.5
    grind = scrape(r, n, plate(r, 190, .3, .15, 2.5, 7500, .1, 2000), 200, 1700)
    m.add(grind * w * curve(n, (0, .4), (1.3, 1), (2.0, .9), (2.1, 0)), (-8, 1))
    m.add(lo(wide(n, r), 85, 3) * (.35 + w), (2, 0))
    m.add(blast(r, .25, m.ab(900, 6000), 250, .02, .04, .3, 4), (-3, 1))
    m.add(conv(train(N(.2), chatter(0, .045, .6, 4), (1, .5, .3, .2), 2, r), plate(r, 53, 1.7, 1.0, 1.6, 5000, .3, 700)), (4, 3), 2.0)
    m.add(sub(r, 1.2, 36, .22), (3, 2), 2.0)
    n = N(1.0)
    m.add(jet(r, n, 2400, .3, .7) * np.minimum(1, T(n) / .1) * np.exp(-T(n) / .25), (-22, -10), 2.15)
    return m.out((1.5, 4500, -11), (4, 1100), 3.7, fade=.5)


@_mod
def mod_cables(m, r):
    """Snap: a main strut breaks with one sharp report, loaded cables whip past with a dead twang, and cut power lines spit."""
    m.add(crack(r, 3, 2200), (-13, 4))
    m.add(conv(pulse(.8, r, .5), plate(r, 133, 1, .5, 2.8, 8000, 0, 1800)), (1, 1))
    m.add(sub(r, .8, 48, .13), (2, 0))
    m.add(blast(r, .3, 7000, 250, .02, .05, .3, 5), (-7, 2))
    for k, (at, f, p) in enumerate(((.03, 61, -.8), (.16, 83, .7), (.29, 47, .1))):
        # stiff cable: partials stretch upward, tension drops as it whips free
        n = N(1.3)
        t = T(n)
        y = sum(np.sin(2 * np.pi * np.cumsum(f * j * np.sqrt(1 + .004 * j * j) * (.8 + .5 * np.exp(-t / .12))) / SR + r.uniform(0, 6))
                * np.exp(-t / (.32 / (1 + .12 * j))) / j ** .6 for j in range(1, 19))
        y = y + .4 * r.standard_normal(n) * np.exp(-t / .03)
        m.add(sat(y, 3), (2 - k, 4 - k), at, p)
        w = N(.16)
        m.add(jet(r, w, curve(w, (0, 700), (.08, 3400), (.16, 900)), 0, .5) * np.hanning(w), (-18, -3), at + .05, curve(w, (0, p), (.16, -p)))
    n = N(1.9)
    gate = (smooth_noise(n, 14, r) > .35) * np.exp(-T(n) / .9)
    m.add(crackle(r, n, 2600 * gate, (900, 11000), 1, 1.4), (-14, -4), .22, .3)
    m.add(conv(friction(n, np.full(n, 97.0), r, .1) * gate, plate(r, 215, .1, .05, 2, 6000, 0, 3000)), (-6, -6), .22, .3)
    return m.out((1.6, 6500, -11), (5, 1400), 2.6)


# ---- hull breach
def _vent(f):
    return sound('hull-breach-venting', 'Hull breach venting', (-15, -12))(f)


@_vent
def vent_blowout(m, r):
    """Blowout: a panel goes with a bang and the air follows in one roar that grows thin and small as the room runs out of pressure."""
    n = N(4.2)
    t = T(n)
    press = np.exp(-t / 1.35)
    m.add(conv(pulse(2, r, .5), plate(r, 59, 1.4, .8, 1.7, 4500)), (3, 1))
    m.add(crack(r, 6, 1200), (None, 3))
    m.add(sub(r, 1.2, 35, .28), (3, 2))
    x = jet(r, n, 500 + 900 * press, .8, 1.9) * np.minimum(1, t / .012) * press * np.exp(.35 * smooth_noise(n, 17, r))
    x = shaped(x, lambda f, t: G_lp(f, 180 + 9000 * np.exp(-t / 1.1), 1.5) / (1 + (90 * (1 + 2 * np.clip(t, 0, 9)) / np.maximum(f, 5)) ** 2))
    m.add(x, (-2, 4))
    m.add(lo(wide(n, r), 90, 3) * press ** 2 * np.exp(.8 * smooth_noise(n, 8, r)), (4, 3))
    m.add(grains(r, 2.6, 26, lambda q: .1 + q.exponential(.5), (250, 2200), (.04, .2)), (-7, -7))
    return m.out((1.1, 5000, -14), (3, 1500), 4.3, fade=.7)


@_vent
def vent_crack(m, r):
    """Hairline: a crack opens with a tick and a thin screech, jumps wider three times, then a pressure door slams and cuts the air dead."""
    n = N(3.0)
    t = T(n)
    step = np.interp(t, (0, .7, .72, 1.45, 1.47, 2.1, 2.12, 3), (.12, .16, .4, .45, .7, .75, 1, 1))
    y = np.zeros((2, n))
    for k, f in enumerate((3900, 2750, 5300, 1500)):  # edge tones: narrow unstable noise, never a clean whistle
        fc = f * (1.25 - .55 * step) * (1 + .05 * smooth_noise(n, 6, r) + .03 * smooth_noise(n, 31, r))
        y += jet(r, n, fc, 0, .10 + .22 * step.mean()) * (.8 ** k) * np.exp(.5 * smooth_noise(n, 12, r))
    e = step ** .8 * (t < 2.93)
    m.add(y * e, (-3, 4), .01)
    m.add(jet(r, n, 700 + 1400 * step, .5, 1.2) * e ** 1.6, (-1, -3), .01)
    m.add(lo(wide(n, r), 120, 3) * e ** 1.5, (-5, -12), .01)
    tk = train(n, (0, .7, 1.45, 2.1), (.6, .8, .9, 1), .6, r, .8)
    m.add(conv(tk, plate(r, 112, .7, .4, 2.5, 7500, .1, 1500)), (1, 1))
    for at in (.95, 1.62, 1.8, 2.3, 2.5, 2.62):
        m.add(conv(pulse(1, r, .5), plate(r, r.uniform(180, 420), .4, .25, 2.2, 6000)), (-7, -8), at, r.uniform(-.8, .8))
    m.add(conv(train(N(.2), (0, .05), (1, .35), 4, r), plate(r, 45, 1.6, 1.0, 1.4, 3000, .35, 500)), (5, 3), 2.92)
    m.add(sub(r, 1.0, 38, .18), (3, 2), 2.92)
    return m.out((1.4, 6000, -13), (4, 1500), 4.0, fade=.5)


@_vent
def vent_buckle(m, r):
    """Buckling bulkheads: the walls pop in and out like oil cans as the pressure swings, and wind gulps through the gap in hollow gusts."""
    n = N(3.8)
    t = T(n)
    pops = np.r_[0, .34, .55, .98, 1.3, 1.52, 2.05, 2.7]
    can = plate(r, 38, 1.3, .7, 1.25, 1600, .35, 500)
    for k, at in enumerate(pops):
        x = conv(np.concatenate([pulse(6, r, .2), np.zeros(N(.03)), -.7 * pulse(8, r, .2)]), can)
        m.add(x, (3 - .8 * k, 1 - .8 * k), at, r.uniform(-.6, .6))
        m.add(sub(r, .8, 30 + 3 * (k % 3), .2, .9, .06), (2 - .8 * k, 2 - .8 * k), at)
        m.add(blast(r, .15, 3500, 300, .02, .02, .2, 3), (-9 - .8 * k, -1 - .8 * k), at)
    gust = sum(np.exp(-np.maximum(0, t - a) / .22) * (1 - np.exp(-np.maximum(0, t - a) / .05)) * .9 ** k for k, a in enumerate(pops))
    x = wide(n, r, .9)
    x = shaped(x, lambda f, t: sum(a * G_bp(f, c * (1 + .12 * np.sin(5.1 * t + c)), .16) for c, a in ((165, 1), (410, .8), (730, .5), (1250, .35))) + .12 * G_lp(f, 1800), 2048)
    m.add(x * gust, (-1, 3), .02)
    m.add(conv(friction(n, 38 + 30 * gust, r, .3) * gust, plate(r, 77, .6, .4, 2, 2500)), (-3, -6), .05)
    return m.out((2.6, 3500, -9), (7, 1000), 4.2, fade=.8)


# ---- ship death (remote in A)
def _death(f):
    return sound('ship-death', 'Ship death', (-20, -11))(f)


@_death
def death_keel(m, r):
    """Broken back: the keel groans under a load it cannot hold, snaps once, and the two halves tear apart plate by plate."""
    n = N(2.3)
    f = curve(n, (0, 21), (.8, 46), (1.3, 30), (2.3, 118)) * (1 + .1 * smooth_noise(n, 5, r))
    e = curve(n, (0, .5), (.7, .7), (1.2, .4), (2.2, 1), (2.3, .6))
    body = plate(r, 31, 1.6, 1.1, 1.8, m.ab(700, 3000), .1, 700)
    m.add(conv(pulse(2, r, .6), plate(r, 88, 1.2, .7, 2.1, 5000, .1, 1200)), (-4, -4))
    m.add(conv(friction(n, f, r, .2) * e, body), (0, 3))
    m.add(crack(r, 8, 900), (None, 4), 2.25)
    m.add(blast(r, 1.6, m.ab(400, 4000), 60, .12, .35, .8, 5), (-3, 1), 2.25)
    m.add(sub(r, 2.2, 27, .5, 1.3, .12), (0, 0), 2.25)
    m.add(conv(pulse(4, r, .5), plate(r, 27, 4, 3, 1.5, m.ab(1600, 4000), .1, 500)), (4, 4), 2.25)
    n = N(3.6)
    tear = friction(n, curve(n, (0, 95), (1.2, 40), (2.2, 62), (3.6, 14)), r, .4) * np.exp(.9 * smooth_noise(n, 4, r)) * np.exp(-T(n) / 1.5)
    m.add(conv(tear, plate(r, 58, 1.0, .7, 2.4, 3500, .1, 900)), (0, 3), 2.6, .2)
    for at in (3.1, 3.75, 4.7):
        m.add(blast(r, 1.2, m.ab(300, 1800), 60, .15, .3, .6, 4), (-5, -4), at, r.uniform(-.6, .6))
    m.add(grains(r, 4.5, 60, lambda q: 2.4 + q.gamma(2, .55), (180, 2400), (.05, .5)), (-14, -9))
    return m.out((4.5, 3000, -7), (30, 950), 7.5, remote=True, fade=1.5)


@_death
def death_chain(m, r):
    """Magazine chain: small thuds walk along the ship, faster and closer, until they merge in one blast and the wreck rains."""
    at = chatter(0, .52, .78, 9)
    for k, t in enumerate(at):
        g, p = -7 + .8 * k, np.interp(k, (0, 8), (-.9, .5))
        f = 1200 + 420 * k
        m.add(blast(r, 1.0, m.ab(260 + 20 * k, f), 80, .07, .16, .6, 5), (1 + g, 3 + g), t, p)
        m.add(sub(r, .8, 50 - 2 * k, .14), (3 + g, 2 + g), t)
        m.add(crack(r, 3, 1500), (None, 1 + g), t)
        m.add(conv(pulse(2.5, r, .5), plate(r, 71 - 3 * k, .8, .5, 1.8, 2500)), (1 + g, -3 + g), t)
    end = at[-1] + .16
    m.add(crack(r, 10, 700), (None, 4), end)
    m.add(blast(r, 4.0, m.ab(400, 8000), 65, .35, .9, 1.0, 6), (2, 5), end)
    m.add(blast(r, 2.0, m.ab(300, 2500), 60, .3, .5, 1.0, 5), (-2, 1), end + .19)
    m.add(sub(r, 3.6, 24, 1.1, 1.5, .15), (5, 4), end)
    m.add(grains(r, 4.6, 120, lambda q: .5 + q.gamma(2.2, .55), (300, 5000), (.03, .25), hard=.5), (-14, -6), end)
    m.add(crackle(r, N(3), 260 * np.exp(-T(N(3)) / 1.1), (500, 6000), 3, 1.5), (None, -8), end + .2)
    return m.out((3.8, 3800, -8), (36, 330), 7.0, remote=True, fade=1.3)


@_death
def death_reactor(m, r):
    """Reactor out: the engines die away to nothing, a full beat of silence, then one white blow and a wreck that tolls alone for a long time."""
    n = N(1.7)
    t = T(n)
    rate = 74 * np.exp(-(t / 1.25) ** 2) + 6
    run = conv(friction(n, rate, r, .12) * np.exp(-(t / 1.05) ** 3), plate(r, 90, .3, .2, 1.6, 2500, .2, 900))
    m.add(run, (-6, -5))
    m.add(lo(wide(n, r), 110, 3) * np.exp(-(t / 1.05) ** 3), (-3, -4))
    m.add(crack(r, 16, 300), (None, 5), 2.2)
    m.add(blast(r, 1.6, m.ab(500, 9000), 50, .07, .3, .3, 9, 1.0), (1, 5), 2.2)
    m.add(blast(r, 4.5, m.ab(200, 320), 35, .8, 1.4, .8, 4), (0, 3), 2.25)
    m.add(sub(r, 4.5, 19.5, 1.5, 1.8, .2), (4, 4), 2.2)
    toll = plate(r, 36, 6, 6, 1.33, 900, .5, 260, 60)
    m.add(conv(train(N(3.4), (0, 1.35, 3.0), (1, .5, .28), 6, r, .3), toll), (4, 2), 2.75)
    return m.out((6.0, 2200, -7), (45, 420), 8.8, remote=True, fade=2.2)


# ---- Folder drive breach
def back(x):
    return x[..., ::-1].copy()


def cluster(r, n, base, ratios, glide, side=.8, soft=.5):
    """Bowed-glass cluster: each partial is a narrow band of noise, not a sine. glide(k, t) multiplies its pitch."""
    t = T(n)
    y = np.zeros((2, n))
    for k, q in enumerate(ratios):
        f = np.clip(base * q * glide(k, t), 20, 15000)
        am = lo(r.standard_normal((2, n)), 14, 2)
        ph = 2 * np.pi * np.cumsum(f) / SR
        wob = lo(r.standard_normal(n), 24, 2)
        c = np.sin(ph + 1.8 * wob / wob.std() + r.uniform(0, 6))
        y += st(c, side * np.sin(k * 2.4)) * (1 + .7 * am / am.std()) / (1 + k) ** soft
    return y


WRONG = np.array([1, 1.37, 1.89, 2.61, 3.05, 4.33, 5.13, 6.97, 9.21])  # no octave, fifth or third anywhere


def _breach(f):
    return sound('folder-drive-breach', 'Folder Drive breach', (-12, -9))(f)


@_breach
def breach_reverse(m, r):
    """Tail first: the wreck's long echo and rain of fragments play before the blast that causes them, suck together into it, and nothing comes after."""
    rng = np.random.default_rng(r.integers(1 << 30))
    hall = space(rng, 3.4, 3500, 0)
    seed = blast(rng, .5, 9000, m.ab(80, 300), .08, .12, .5, 5)
    pre = back(conv(seed, hall))[:, -N(3.0):]
    k = N(3.0)
    m.add(pre * (T(k) / 3.0) ** 1.2, (1, 3), 0, 0, True)
    stone = np.array([1, 1.41, 1.73, 2.89])
    g = back(grains(r, 2.6, 170, lambda q: q.gamma(1.5, .45), (180, 3800), (.03, .3), stone, hard=.3))
    m.add(g, (-1, 3), .4, 0, True)
    m.add(cluster(r, k, 74, WRONG, lambda j, t: 2 ** (-1.4 * (1 - t / 3) * (1 + .22 * j))) * (T(k) / 3) ** 2.4, (-1, 0), 0, 0, True)
    m.add(back(sub(r, 2.6, 27, .9, 1.0, .3)), (1, -6), .4, 0, True)
    m.add(crack(r, 6, 800), (-6, 4), 3.0)
    m.add(blast(r, .28, 9000, 60, .05, .1, .1, 8), (2, 5), 3.0)
    m.add(sub(r, .30, 31, .4, .3, .05), (5, 5), 3.0)
    y = m.sum()
    y[:, N(3.27):] = 0  # the sound is gone with the space it was in
    y[:, N(3.262):N(3.27)] *= np.linspace(1, 0, N(3.27) - N(3.262))
    late = lo(back(y[:, N(2.4):N(3.2)]), 500) * .05
    y = np.concatenate([y[:, :N(3.27)], np.zeros((2, N(.75))), late * np.hanning(late.shape[1])], axis=1)
    if m.A:
        y = lo(.65 * y.mean(axis=0) + .35 * y, 4200, 1)
    return m.close(y, None, .05)


@_breach
def breach_fold(m, r):
    """Time folds: one blow repeats, each copy closer than the last and bent to a wrong pitch, until the copies fuse into a howl that sinks for ever."""
    base = np.zeros((2, N(.5)))
    for x, g in ((blast(r, .5, m.ab(1500, 6000), 90, .06, .12, .5, 5), 0), (sub(r, .5, 37, .16), 2)):
        base += st(norm(x)) * db(g)
    at = chatter(0, .55, .80, 44)
    for k, t in enumerate(at[:40]):
        s = 1.37 ** ((k * 5 % 7 - 3) * .5) * (1 + .012 * k)
        i = np.arange(0, base.shape[1] - 1, s)
        cp = np.stack([np.interp(i, np.arange(base.shape[1]), c) for c in (back(base) if k % 3 == 2 else base)])
        cp *= np.exp(-T(cp.shape[1]) / (.35 * .93 ** k + .03))
        m.add(cp, (6 * (k == 0) + 2 - .16 * k, 7 * (k == 0) + 3 - .16 * k), t, 0)
    n = N(3.6)
    t = T(n)
    y = np.zeros((2, n))
    for k in range(9):  # endless descent with a stretched "octave" of 2.27
        pos = (k + .34 * t) % 9
        f = 28 * 2.27 ** (8 - pos)
        w = np.exp(-.5 * ((pos - 5.6) / 1.2) ** 2)
        wob = lo(r.standard_normal(n), 30, 2)
        ph = 2 * np.pi * np.cumsum(np.minimum(f, 16000)) / SR + 2.4 * wob / wob.std()
        y += st((np.sin(ph) + .4 * np.sin(1.89 * ph)) * w * (f < 15000), .9 * np.sin(k * 2.1 + t))
    e = curve(n, (0, 0), (.8, .5), (1.6, 1), (3.1, .8), (3.6, 0))
    m.add(sat(y * e, 2.5), (0, 1), 1.0)
    m.add(shaped(wide(n, r), lambda f, t: G_bp(f, 420 * 2.27 ** (-.55 * t), .5)) * e * (1 + .8 * np.sin(2 * np.pi * np.cumsum(31 * np.exp(-t / 3)) / SR)), (-6, -2), 1.0)
    m.add(lo(wide(n, r), 60, 3) * e, (3, 6), 1.0)
    return m.alien((4.5, 3000, -9), 3800, 5.6, fade=1.0)


@_breach
def breach_throat(m, r):
    """The hole speaks: a chorus opens its mouth from closed to far too wide, the vowels slide the wrong way, and the opening swallows the sound mid-word."""
    n = N(3.7)
    t = T(n)
    m.add(blast(r, .5, m.ab(900, 4000), 70, .06, .12, .3, 5), (0, 1))
    m.add(sub(r, 1.2, 33, .3), (2, 1))
    for k, (f, d) in enumerate(((41, 0), (56.2, .1), (77.5, .22), (105.9, .3), (199, .5))):
        f0 = f * (1 + .03 * smooth_noise(n, 2, r)) * 2 ** (np.interp(t, (0, 1.2, 2.6, 3.7), (.5, 0, .25 - .1 * k, -.9)))
        fm = [(curve(n, (0, 240), (1.8, 900), (3.0, 1650), (3.7, 300)), 1, .16),
              (curve(n, (0, 2300), (1.8, 1300), (3.7, 700)), .7, .13), (curve(n, (0, 3100), (3.7, 5200)), .35, .15)]
        v = voice(r, f0, fm, .25, .55, 38 + 9 * k, .4)
        e = np.clip((t - d) / 1.1, 0, 1) ** 1.5 * (1 - .75 * np.exp(-((t - 2.15) / .10) ** 2))
        m.add(v * e, (0 - k, 1 - k), 0, (-.8, .6, -.3, .85, 0)[k])
    pul = sum(np.exp(-((t - a) / .06) ** 2) for a in (.62, 1.05, 1.31, 1.9, 2.02, 2.7, 3.2))
    m.add(lo(wide(n, r), 65, 3) * (pul + .2), (4, 3))
    m.add(back(blast(r, .9, 5000, 100, .15, .3, .4, 4)), (-3, 1), 2.8)
    y = m.alien((4.0, 4000, -7), 4200, 3.72, fade=.008)
    return np.concatenate([y, np.zeros((2, N(.35)))], axis=1)


# ---- Folder jump
def _jump(f):
    return sound('folder-jump', 'Folder jump', (-15, -12))(f)


@_jump
def jump_echoes(m, r):
    """Echoes first: faint copies of the departure arrive before it happens, each nearer and larger, then the snap itself, already cut short."""
    ev = np.zeros((2, N(.42)))
    x = shaped(wide(N(.42), r), lambda f, t: G_bp(f, 4200 * 1.9 ** (-3.2 * t / .42), .55)) * np.exp(-T(N(.42)) / .11)
    ev += norm(x) + norm(cluster(r, N(.42), 311, WRONG[:7], lambda k, t: 2 ** (-t * (1 + k * .4)))) * np.exp(-T(N(.42)) / .13)
    at = 2.35 - chatter(0, .085, 1.33, 8)
    for k, t in enumerate(at):
        if t < 0:
            continue
        c = back(ev) if k else ev
        c = lo(c, max(500, 9000 * .66 ** k), 1)
        m.add(c, (-2.4 * k, 1 - 2.4 * k), t, .9 * np.sin(k * 1.9))
    n = N(2.4)
    m.add(shaped(wide(n, r), lambda f, t: G_bp(f, 90 * 2.9 ** np.clip(t / 2.4, 0, 1), .5)) * (T(n) / 2.4) ** 2.6, (2, 0), 0, 0, True)
    m.add(crack(r, 3, 1500), (-7, 3), 2.4)
    m.add(sub(r, .5, 43, .12, 1.5, .03), (4, 4), 2.4)
    y = m.alien((1.2, 6000, -14), 5000, 2.78, fade=.03)
    n = N(.9)
    res = lo(cluster(r, n, 231, WRONG[:5], lambda k, t: 1 + .03 * t), 1800) * np.hanning(n)
    return np.concatenate([y, norm(res) * np.abs(y).max() * .012], axis=1)


@_jump
def jump_inhale(m, r):
    """Inhale: something breathes the ship in through glass lungs, holds, and the ship is simply not there; one soft blow lands far away."""
    n = N(2.0)
    t = T(n)
    u = t / 2.0
    fm = [(300 * 3.4 ** u, 1, .22), (1100 * 2.3 ** u, .8, .16), (3300 - 900 * u, .5, .14), (6200, .25, .3)]
    br = shaped(wide(n, r, 1.0), lambda f, tt: sum(a * G_bp(f, np.interp(tt, t[::480], np.broadcast_to(c, (n,))[::480]), w) for c, a, w in fm))
    e = (.06 + u ** 1.8) * (1 + .15 * smooth_noise(n, 15, r))
    m.add(br * e, (-2, 3), 0, 0, True)
    m.add(cluster(r, n, 208, WRONG, lambda k, t: 2 ** ((t / 2) ** 2 * (.9 + .25 * np.sin(k * 3)))) * u ** 2.6, (-3, -2), 0, 0, True)
    m.add(lo(wide(n, r), 90, 3) * u ** 2, (3, 1), 0, 0, True)
    y = np.concatenate([np.zeros((2, 1)), m.sum()], axis=1)
    y[:, -N(.004):] *= np.linspace(1, 0, N(.004))
    far = lo(st(blast(r, .9, 900, 60, .1, .2, .4, 3)), m.ab(260, 520)) + .8 * st(sub(r, .9, 33, .2))
    m.layers = [(y, 0), (st(norm(far)) * db(m.ab(-1, 0)), N(2.42))]
    return m.alien((1.0, 1200, -16), 5200, 3.5, fade=.4)


@_jump
def jump_twoplaces(m, r):
    """Two places at once: left ear and right ear hear the same hum drift apart by a sour interval, tremble, and fall into one point that shuts."""
    n = N(2.7)
    t = T(n)
    det = np.interp(t, (0, .5, 1.6, 2.35, 2.45, 2.7), (0, .1, 1, .9, 0, 0))
    out = []
    for s in (-1, 1):
        f0 = 66 * 1.47 ** (s * det * .5)
        x = voice(r, f0 * np.interp(t, (0, 2.3, 2.45, 2.7), (1, 1.15, 3.1, 3.1)), [(420 * 1.47 ** (s * det), 1, .2), (1270 / 1.47 ** (s * det), .7, .15), (2900, .3, .3)], .3, .25, 23 + 6 * s, .1, .45)
        g = cluster(r, n, 151, WRONG[:6], lambda k, t: 1.47 ** (s * np.interp(t, (0, .5, 1.6, 2.35, 2.45), (0, .1, 1, .9, 0)) * (1 if k % 2 else -.6)), 0).mean(axis=0)
        out.append(norm(x) + .8 * norm(g))
    e = curve(n, (0, .3), (.3, .45), (1.7, .7), (2.42, 1.2), (2.5, 0))
    e = e * (1 + .55 * np.clip((t - .7) / 1.6, 0, 1) * np.sin(2 * np.pi * np.cumsum(6 + 22 * np.clip(t / 2.4, 0, 1) ** 3) / SR))
    y = np.stack(out) * e
    m.add(y, (1, 2))
    m.add(lo(wide(n, r), 80, 3) * e, (2, 0))
    m.add(shaped(wide(n, r), lambda f, t: G_bp(f, 5200 * 2.0 ** (-1.7 * np.clip(t / 2.4, 0, 1)), .35)) * e * np.clip(t - .3, 0, 2), (-12, -5))
    m.add(crack(r, 2, 2500), (-9, 2), 2.47)
    m.add(blast(r, .14, 5000, 80, .02, .04, .1, 6), (1, 2), 2.47)
    m.add(sub(r, .7, 29, .2, 2.2, .05), (3, 3), 2.47)
    return m.alien((2.4, 3000, -13), 4800, 3.6, fade=.5)


# ---- Xenoform attack
def _xeno(f):
    return sound('xenoform-attack', 'Xenoform attack', (-13, -10))(f)


@_xeno
def xeno_throats(m, r):
    """Many throats: one mouth opens, then nine, all screaming one phrase out of step; they stop at the same instant, then scream again, louder."""
    n = N(2.7)
    t = T(n)
    m.add(blast(r, .2, 3500, 200, .02, .035, .2, 5), (-2, 0))
    for k in range(9):
        d = 0 if k == 0 else r.uniform(.10, .5)
        w = r.uniform(.8, 1.3)
        base = (212, 158, 291, 118, 402, 84, 547, 241, 67)[k]
        tt = np.maximum(t - d, 0) * w
        f0 = base * np.interp(tt, (0, .12, .5, .9, 1.3, 2.7), (.55, 1.5, 1.9, 1.35, 2.2, .6)) * (1 + .05 * smooth_noise(n, 13, r))
        fm = [(np.interp(tt, (0, .2, 1.0, 2.7), (350, 1150, 1500, 500)), 1, .15), (np.interp(tt, (0, .2, 1.2, 2.7), (900, 2050, 3300, 1300)), .9, .12),
              (np.interp(tt, (0, .3, 2.7), (2600, 4100, 3000)), .6, .13), (6400, .25, .25)]
        v = voice(r, f0, fm, .3, .85, r.uniform(45, 110), .55, .5)
        e = np.clip((t - d) / .035, 0, 1) * np.interp(tt, (0, .3, 1.1, 1.7, 2.4), (.7, .8, .9, .6, 0))
        e = e * (1 - .97 * np.clip(1.6 * np.exp(-((t - 1.13) / .10) ** 4), 0, 1)) * (1 + .6 * (t > 1.2))  # all stop at once, then louder
        m.add(sat(v * e, 3), (1 if k == 0 else -3, 2 if k == 0 else -2), 0, 0 if k == 0 else (-1) ** k * r.uniform(.4, .95))
    m.add(lo(wide(n, r), 70, 3) * np.exp(-t / 1.1) * (1 + .7 * np.sin(2 * np.pi * 7.3 * t)), (3, 1))
    m.add(sub(r, 1.4, 39, .3, 1.0, .05), (2, 2))
    return m.alien((3.2, 4500, -8), 5600, 3.6, fade=.8)


@_xeno
def xeno_swarm(m, r):
    """Clicks in the dark: something counts in dry clicks, others answer from every side, the count runs together into a chitter, and it bites."""
    n = N(2.75)
    t = T(n)
    shell = np.array([1, 1.62, 2.35, 3.71])
    y = np.zeros((2, n))
    for k in range(7):
        rate = np.interp(t, (0, .5, 1.3, 1.9, 2.1), (3 + k * .7, 5, 21 + 4 * k, 95 + 13 * k, 130 + 17 * k)) * (1 if k else 1.3)
        tr = friction(n, rate, r, .22) * (t < 2.12) * np.interp(t, (0, .3 * k, .3 * k + .05, 2.1), (0 if k else 1, 0 if k else 1, .6, 1))
        d = r.uniform(.018, .04)
        body = ring(r.uniform(480, 1700) * shell, d / np.arange(1, 5), (1, .8, .6, .5), .06)
        body[:N(.0015)] += .6 * r.standard_normal(N(.0015))
        x = fftconvolve(tr, body)[:n]
        x = shaped(x, lambda f, tt, c=r.uniform(700, 1500): .25 + G_bp(f, c * (1 + .9 * np.sin(2.7 * tt + k)) + 400, .35), 512)
        y += st(norm(x), np.clip(.95 * np.sin(k * 2.3 + (1.2 + .4 * k) * t), -1, 1)) * (.9 if k else 1.2)
    m.add(y, (0, 2))
    m.add(lo(wide(n, r), 75, 3) * np.interp(t, (0, 1, 2.1, 2.13, 2.75), (.03, .15, 1, 0, 0)), (2, 0))
    wet = N(.5)
    tw = T(wet)
    squelch = shaped(wide(wet, r), lambda f, tt: G_bp(f, 350 + 2100 * np.abs(np.sin(17 * tt + 3 * np.sin(23 * tt))), .2)) * np.exp(-tw / .11)
    m.add(sat(squelch, 4), (1, 3), 2.17)
    m.add(blast(r, .3, m.ab(1500, 6000), 150, .03, .05, .2, 6), (0, 3), 2.17)
    m.add(sub(r, 1.0, 36, .22, 1.4, .04), (4, 4), 2.17)
    k = N(1.2)
    g = voice(r, curve(k, (0, 93), (.25, 61), (1.2, 34)), [(520, 1, .2), (1330, .6, .15), (2700, .3, .2)], .4, .9, 27, .6)
    m.add(g * curve(k, (0, 1), (.4, .8), (1.2, 0)), (-1, 0), 2.2)
    return m.alien((1.8, 5500, -13), 6000, 3.8, fade=.5)


@_xeno
def xeno_breath(m, r):
    """Behind you: a slow pulse and a wet breath drawn in backwards, a stop, and then a shriek like bent glass from much too close."""
    n = N(2.0)
    t = T(n)
    u = t / 2
    m.add(lo(wide(n, r), 55, 3) * (np.exp(-((t - .1) / .06) ** 2) + np.exp(-((t - .33) / .05) ** 2) * .7 + np.exp(-((t - 1.15) / .06) ** 2) + np.exp(-((t - 1.34) / .05) ** 2) * .7 + .04), (-3, -5))
    wh = shaped(wide(n, r, .9), lambda f, tt: G_bp(f, 480 + 700 * np.clip(tt / 2, 0, 1), .16) + .8 * G_bp(f, 1650 - 500 * np.clip(tt / 2, 0, 1), .13) + .4 * G_bp(f, 3900, .25))
    rat = .55 + .45 * np.sign(np.sin(2 * np.pi * np.cumsum(17 + 15 * u) / SR))
    m.add(wh * u ** 1.5 * lo(rat, 300, 1), (-10, -9), 0, 0, True)
    v = back(voice(r, np.full(n, 71.0) * (1 + .06 * smooth_noise(n, 3, r)), [(380, 1, .18), (1010, .7, .13), (2450, .4, .15)], .8, .6, 21, .5))
    m.add(v * u ** 2.5, (-9, -11), 0, .5, True)
    n = N(1.7)
    t = T(n)
    bend = lambda k, t: 1.0 + .55 * np.exp(-t / .05) * (-1) ** k + .09 * np.sin(2 * np.pi * (5.3 + .7 * k) * t) * np.clip(t * 2, 0, 1) - .22 * t
    sh = cluster(r, n, 517, np.array([1, 1.06, 1.49, 1.58, 2.23, 2.37, 3.31, 3.52, 4.9, 5.2, 7.3]), bend, .9, .15)
    e = np.minimum(1, t / .004) * np.exp(-t / .6) * (1 + .75 * np.sin(2 * np.pi * np.cumsum(73 + 20 * np.sin(9 * t)) / SR))
    m.add(sat(sh * e, 4), (1, 3), 2.12)
    f0 = 330 * np.interp(t, (0, .08, .6, 1.7), (.6, 1.7, 1.4, .5))
    m.add(voice(r, f0, [(1250, 1, .18), (2700, .9, .14), (4600, .6, .2)], .4, .9, 88, .5) * e, (0, 1), 2.12, -.3)
    m.add(blast(r, .4, m.ab(1500, 5000), 90, .03, .07, .2, 6), (0, 1), 2.12)
    m.add(sub(r, 1.6, 31, .5, .8, .06), (4, 3), 2.12)
    return m.alien((3.6, 5000, -10), 6000, 4.4, fade=.9)


# ---------------------------------------------------------------- render
def render(name, world, version, seed_extra='', ceil=PEAK):
    title, loudness, ideas = SOUNDS[name]
    rng = np.random.default_rng(zlib.crc32(f'{name}.{world}.{version}{seed_extra}'.encode()))
    y = ideas[version - 1](Mix(world, rng), rng)
    if world == 'A':  # less of what only a subwoofer plays, so the hull still speaks on small speakers
        return master(y, loudness[0], 1.15, ((62, -6, -1), (110, 2, 1)), ceil)
    return master(y, loudness[1], 1.6, ((85, -8, -1), (1300, 4, 1)), ceil)


def encode(y, path):
    with tempfile.TemporaryDirectory() as d:
        wav = Path(d) / 'x.wav'
        wavfile.write(wav, SR, y.T.astype(np.float32))
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-c:a', 'libmp3lame', '-b:a', '160k',
                        '-map_metadata', '-1', '-fflags', '+bitexact', path], check=True)


def mp3_peak(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    return np.abs(np.frombuffer(raw, np.float32)).max()


def job(a):
    name, world, version, out = a
    f = f'{name}.{world}.{version}.mp3'
    ceil = PEAK
    for _ in range(4):  # the encoder can overshoot: lower the limiter until the decoded file peaks at -1.2 dBFS or less
        y = render(name, world, version, ceil=ceil)
        encode(y, Path(out) / f)
        over = mp3_peak(Path(out) / f) / db(-1.2)
        if over <= 1:
            break
        ceil *= 0.97 / over
    title, _, ideas = SOUNDS[name]
    return dict(sound=name, title=title, world=world, version=version, file=f, seconds=round(y.shape[1] / SR, 2),
                idea=' '.join(ideas[version - 1].__doc__.split()))


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--out', help='folder for the MP3 files; sfx.json goes in its parent')
    ap.add_argument('--only', default='', help='comma list of name prefixes: railgun-fire or railgun-fire.A or railgun-fire.A.2')
    ap.add_argument('--jobs', type=int, default=2, help='parallel processes (default 2)')
    ap.add_argument('--list', action='store_true', help='print the ideas and stop')
    a = ap.parse_args()
    if a.list:
        for name, (_, _, ideas) in SOUNDS.items():
            for v, f in enumerate(ideas, 1):
                print(f'{name}.{v}: {f.__doc__}')
        return
    if not a.out:
        ap.error('--out is required')
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    only = [o.strip() for o in a.only.split(',') if o.strip()]
    todo = [(s, w, v, str(out)) for s, d in SOUNDS.items() for w in 'AB' for v in range(1, len(d[2]) + 1)
            if not only or any(f'{s}.{w}.{v}.'.startswith(o + '.') for o in only)]
    if not todo:
        sys.exit(f'nothing matches --only {a.only}')
    with ProcessPoolExecutor(a.jobs) as ex:
        rows = list(ex.map(job, todo))
    manifest = out.parent / 'sfx.json'
    old = json.loads(manifest.read_text()) if manifest.exists() else []
    new = {(x['sound'], x['world'], x['version']) for x in rows}
    rows += [x for x in old if (x['sound'], x['world'], x['version']) not in new]
    order = list(SOUNDS)
    rows.sort(key=lambda x: (order.index(x['sound']), x['world'] == 'AG', x['world'], x['version']))
    manifest.write_text(json.dumps(rows, indent=1) + '\n')
    print(f'{len(todo)} files -> {out}; {len(rows)} rows in {manifest}')


if __name__ == '__main__':
    main()
