#!/usr/bin/env python3
"""Westerlund slice 1 music: 24 short loops = 8 cues x 3 art directions (docs/specs/westerlund-decisions.md rows 10, 24-26).

  python3 tools/music/westerlund_music.py                                  all 24 pieces and music.json
  python3 tools/music/westerlund_music.py --only syzygy                    one cue (three directions)
  python3 tools/music/westerlund_music.py --only xenoform.the-aberrant     one piece (comma-separated list allowed)
  python3 tools/music/westerlund_music.py --out DIR --jobs 2 --stems DIR   other output folder, processes, FLAC stems for a mix check
  python3 tools/music/westerlund_music.py --check                          melody originality against every repo theme (no render)

Writes OUT/music/<cue>.<direction>.mp3 (44.1 kHz stereo, 128 kbps), OUT/music.json (the list a page reads) and
OUT/music-measure.json. The default OUT is .venv/westerlund (git ignores it).

Numbers in music-measure.json come from the decoded MP3 except mel_db: lufs (integrated), tp (true peak, 4x), dc, seam (jump
from the last to the first sample, in units of the 99.9th percentile sample step: above 1 can click), bands (dB per bin relative
to 1-4 kHz, as mixcheck.py), crest, centroid (Hz), onsets per second, mel_db (median over the melody's notes: melody against
everything else inside the band from the note to its 4th harmonic) and mel_p10 (the same, weakest tenth). They show level,
balance and difference. They do not show that a piece sounds good.

How it works: every piece has its own arrange function. Only note data and voices are shared. All buffers are rings of exactly
one loop, and the reverb, delay, ducking, filters and limiter are circular, so the end runs into the start with its tail.
Seeds come from crc32 of the piece name, so a render repeats exactly. Needs numpy, scipy, numba, pyloudnorm and ffmpeg.

Aberrant tuning: old melodies keep their intervals at each note's onset. The wrong tuning is in the harmony, the partials, the
shadow voices and what happens to a note after it starts.
"""
import argparse, json, subprocess, sys, zlib
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from scipy.ndimage import minimum_filter1d, uniform_filter1d
from scipy.signal import butter, resample_poly, sosfilt
sys.path.insert(0, str(Path(__file__).resolve().parent))
import claude_synth as S
import claude_tracks as T
import claude_fusion as F
import claude_runs as R

SR = S.SR
ROOT = Path(__file__).resolve().parents[2]
RNG = np.random.default_rng
np.seterr(over='ignore')  # claude_synth.adsr overflows harmlessly before the release starts
LUFS_QUIET, LUFS_COMBAT = -18.0, -14.0
CEILING, LAME_LOSS = -2.2, .4  # dBTP before the MP3 encoder (it adds up to ~1 dB to peaks), and the level libmp3lame takes off


# ============================================================ engine: a ring buffer per stem, circular effects
def db(x):
    return 10 ** (x / 20)


def shaped(x, gain):
    """Zero-phase circular filter: gain(f) -> linear gain per FFT bin."""
    f = np.fft.rfftfreq(x.shape[-1], 1 / SR)
    return np.fft.irfft(np.fft.rfft(x, axis=-1) * gain(f), x.shape[-1], axis=-1).astype(np.float32)


def low(fc, order=2):
    return lambda f: 1 / np.sqrt(1 + (f / fc) ** (2 * order))


def high(fc, order=2):
    return lambda f: 1 / np.sqrt(1 + (fc / np.maximum(f, 1e-3)) ** (2 * order))


ROOMS = {'dry': (0.5, 7000, .004), 'room': (1.1, 6500, .008), 'hall': (3.6, 4800, .02), 'nave': (6.5, 3600, .03), 'void': (11.0, 2600, .05)}


def room_ir(name, seed=11):
    """Noise reverb tail whose high band decays about three times as fast as its low band."""
    t60, damp, pre = ROOMS[name]
    n = int(t60 * 1.15 * SR)
    t = np.arange(n) / SR
    rng, out = RNG(seed), []
    for _ in range(2):
        x = rng.standard_normal(n)
        lo = sosfilt(butter(1, damp * .35, 'low', fs=SR, output='sos'), x)
        hi = sosfilt(butter(1, damp * 2, 'low', fs=SR, output='sos'), x - lo)
        out.append((lo * np.exp(-6.9 * t / t60) + hi * .8 * np.exp(-6.9 * t / (t60 * .36))) * np.minimum(1, t / .012 + .15))
    ir = np.pad(np.stack(out), ((0, 0), (int(pre * SR), 0)))
    return ir / np.sqrt((ir ** 2).sum(axis=1, keepdims=True))


def circular_reverb(x, name, hp=170):
    n = x.shape[1]
    ir = room_ir(name)
    ring = np.zeros((2, n))
    for k in range(0, ir.shape[1], n):
        seg = ir[:, k:k + n]
        ring[:, :seg.shape[1]] += seg
    g = high(hp)(np.fft.rfftfreq(n, 1 / SR))
    return np.fft.irfft(np.fft.rfft(x, axis=1) * np.fft.rfft(ring, axis=1) * g, n, axis=1).astype(np.float32)


def level(x):
    """RMS over the frames within 22 dB of the loud ones, so a sparse stem is not measured as a quiet one."""
    m = (x ** 2).mean(axis=0)
    fr = m[:len(m) // 4410 * 4410].reshape(-1, 4410).mean(axis=1) + 1e-14
    return float(np.sqrt(fr[fr > np.percentile(fr, 97) * 10 ** -2.2].mean()))


class Piece:
    """One loop. `beats` quarter notes at `bpm`. Stems are declared with stem() and filled with put(), play() or hits()."""

    def __init__(self, bpm, beats, key, idea, carries='', combat=False):
        self.bpm, self.beats, self.key, self.idea, self.carries, self.combat = bpm, beats, key, idea, carries, combat
        self.beat = 60.0 / bpm
        self.loop_n = int(round(beats * self.beat * SR))
        self.stems, self.notes, self.cuts, self.ks = {}, [], [], []
        self.mel, self.solo, self.drive, self.glue, self.air = 4.6, False, 0.0, 0.0, 3.0 if combat else 0.0

    def s(self, beats):
        return int(round(beats * self.beat * SR))

    def stem(self, name, level_db, room=None, wet=0.0, lead=False, duck=0.0, echo=None, lp=None, hp=None, auto=None, sat=0.0):
        """duck: 0..1 sidechain depth from self.ks. echo: (beats, feedback, mix). auto: [(beat, dB)], periodic over the loop."""
        self.stems[name] = dict(buf=np.zeros((2, self.loop_n), np.float32), db=level_db, room=room, wet=wet, lead=lead, duck=duck,
                                echo=echo, lp=lp, hp=hp, auto=auto, sat=sat)

    def put(self, name, sig, beat, v=1.0, pan=0.0):
        buf, n = self.stems[name]['buf'], self.loop_n
        sig = (S.stereo(np.asarray(sig, np.float32), pan) if sig.ndim == 1 else sig) * v
        at, k = self.s(beat) % n, 0
        while k < sig.shape[1]:
            m = min(sig.shape[1] - k, n - at)
            buf[:, at:at + m] += sig[:, k:k + m]
            k, at = k + m, 0

    def play(self, name, events, voice, pan=0.0):
        """events (beat, midi, beats, velocity); voice(midi, seconds, velocity, seed). Notes of a lead stem are kept for the mix check
        and levelled one by one (formants and filters make some pitches much louder than others), so velocity alone sets the phrase."""
        for i, (b, m, d, v) in enumerate(events):
            x = voice(m, d * self.beat, 1.0 if self.stems[name]['lead'] else v, i)
            if self.stems[name]['lead']:
                x = x if x.ndim == 2 else S.stereo(x, pan)
                x = x * (.1 * v / (level(x) + 1e-9))
            self.put(name, x, b, 1.0, pan)
            if self.stems[name]['lead']:
                self.notes.append((b, m, d))

    def hits(self, name, sample, beats, v=1.0, pan=0.0):
        for i, b in enumerate(beats):
            self.put(name, sample, b, v[i % len(v)] if isinstance(v, (list, tuple)) else v, pan)

    def kick(self, name, sample, beats, v=1.0):
        self.ks += [self.s(b) for b in beats]
        self.hits(name, sample, beats, v)

    def _render_stem(self, st):
        n, x = self.loop_n, st['buf']
        if st['hp']:
            x = shaped(x, high(st['hp']))
        if st['lp']:
            x = shaped(x, low(st['lp']))
        x = x * (db(st['db']) / (level(x) + 1e-9))
        if st['sat']:
            x = np.tanh(x * st['sat'] / db(st['db'])) * db(st['db']) / st['sat']
        if st['auto']:
            b, g = zip(*st['auto'])
            x = x * db(np.interp(np.arange(n) / SR / self.beat, b, g, period=self.beats)).astype(np.float32)
        if st['duck'] and self.ks:
            ks = sorted(self.ks)
            x = x * S.duck(2 * n, ks + [k + n for k in ks], st['duck'], release=.12)[n:]
        if st['echo']:
            bt, fb, mx = st['echo']
            wet, tap = np.zeros_like(x), x
            for k in range(1, 7):
                tap = shaped(np.roll(tap, self.s(bt), axis=1), low(3800, 1))[::-1] * fb
                wet = wet + tap
            x = x + wet * mx / fb
        if st['room']:
            x = x * (1 - .3 * min(1, st['wet'])) + circular_reverb(x, st['room']) * st['wet']
        return x.astype(np.float32)

    def mel_ratio(self, lead, rest):
        """Per melody note: lead against the rest in the band 0.9 f .. 4.4 f, in dB."""
        out = []
        for b, m, d in self.notes:
            a = self.s(b) + int(.02 * SR)
            idx = np.arange(a, a + max(4096, min(self.s(d), 3 * SR))) % self.loop_n
            f = np.fft.rfftfreq(len(idx), 1 / SR)
            sel = (f > S.hz(m) * .9) & (f < S.hz(m) * 4.4)
            pw = [sum((np.abs(np.fft.rfft(x[c][idx] * np.hanning(len(idx)))[sel]) ** 2).sum() for c in range(2)) + 1e-12 for x in (lead, rest)]
            out.append(10 * np.log10(pw[0] / pw[1]))
        return np.array(out)

    def render(self):
        """Returns (mix, info, stems). The melody is raised until its notes stand self.mel dB over the rest. Where it stands more
        than 6 dB over, it comes down by at most 4 dB, except in a solo piece (self.solo), where there is nothing to blend with."""
        st = {k: self._render_stem(v) for k, v in self.stems.items()}
        info = {}
        if self.notes:
            leads = [k for k, v in self.stems.items() if v['lead']]
            lead, rest = sum(st[k] for k in leads), sum(v for k, v in st.items() if k not in leads)
            r = self.mel_ratio(lead, rest)
            med = float(np.median(r))
            up = min(self.mel - med, 12) if med < self.mel else 0.0 if self.solo or med < 6 else max(5.8 - med, -4)
            for k in leads:
                st[k] = st[k] * db(up)
            info = dict(mel_db=round(float(np.median(r)) + up, 1), mel_p10=round(float(np.percentile(r, 10)) + up, 1), mel_raised=round(up, 1))
        x = sum(st.values())
        x = shaped(x, high(24, 3))
        if self.air:  # high shelf from about 900 Hz
            x = shaped(x, lambda f: db(self.air * (f / 900) ** 2 / (1 + (f / 900) ** 2)))
        side = shaped((x[0] - x[1])[None] / 2, high(110))[0]  # mono below ~110 Hz
        mid = (x[0] + x[1]) / 2
        x = np.stack([mid + side, mid - side])
        if self.glue:
            env = np.sqrt(uniform_filter1d((x ** 2).mean(axis=0), int(.06 * SR), mode='wrap') + 1e-12)
            x = x * np.minimum(1, (np.sqrt((x ** 2).mean()) * 1.1 / env)) ** self.glue
        if self.cuts:  # sudden silence: applied after the reverb, so the room stops too
            g = np.ones(self.loop_n, np.float32)
            w = int(.006 * SR)
            for a, b, floor in self.cuts:
                g[self.s(a):self.s(b)] = db(floor)
            x = x * uniform_filter1d(g, w, mode='wrap')
        x = x - x.mean(axis=1, keepdims=True)
        return master(x, (LUFS_COMBAT if self.combat else LUFS_QUIET) + LAME_LOSS, self.drive), info, st


def lufs(x):
    import pyloudnorm
    return pyloudnorm.Meter(SR).integrated_loudness(x.T.astype(np.float64))


def peaks4(x):
    """Per-sample true-peak envelope (4x oversampled), circular."""
    pad = np.concatenate([x[:, -64:], x, x[:, :64]], axis=1)
    up = np.abs(resample_poly(pad, 4, 1, axis=1)).max(axis=0)
    return up.reshape(-1, 4).max(axis=1)[64:-64]


def master(x, target, drive=0.0):
    x = x * db(target - lufs(x))
    for _ in range(4):
        y = x
        if drive:
            y = np.tanh(y * drive) / drive
        g = np.minimum(1, db(CEILING) / np.maximum(peaks4(y), 1e-9))
        g = uniform_filter1d(minimum_filter1d(g, int(.006 * SR) | 1, mode='wrap'), int(.006 * SR), mode='wrap')
        y = y * g
        d = target - lufs(y)
        if abs(d) < .1:
            break
        x = x * db(d)
    return y.astype(np.float32)


# ============================================================ voices written for this set (midi, seconds) -> mono or (2, n)
def env(n, a, r, curve=1.0):
    """Raised-cosine attack and release that reach zero at both ends (no truncation click)."""
    e = np.ones(n, np.float32)
    a, r = max(8, min(int(a * SR), n // 2)), max(8, min(int(r * SR), n // 2))
    e[:a] = (.5 - .5 * np.cos(np.pi * np.arange(a) / a)) ** curve
    e[-r:] *= (.5 + .5 * np.cos(np.pi * np.arange(r) / r)) ** 1.5
    return e


def long_brass(m, dur, seed=0, bright=1.0, a=.9, r=1.2):
    """Slow CS-80-like horn: three drifting saws and a pulse per side, a filter that opens over the attack and sinks again."""
    n = int((dur + r) * SR)
    t, rng, out = np.arange(n) / SR, RNG(seed), []
    f0 = S.hz(m)
    cut = f0 * 1.3 + bright * 2300 * (1 - np.exp(-t / a)) * (.45 + .55 * np.exp(-np.maximum(0, t - a) / (dur * .7 + .3)))
    vib = 1 + .0035 * np.sin(2 * np.pi * 4.6 * t + rng.random() * 6) * np.clip((t - 1.0) / 1.5, 0, 1)
    for _ in range(2):
        x = np.zeros(n, np.float32)
        for c in (-7, 0, 6):
            dr = 1 + .0012 * np.sin(2 * np.pi * rng.uniform(.1, .3) * t + rng.random() * 6)
            x += S.saw_osc(f0 * 2 ** ((c + rng.uniform(-1.5, 1.5)) / 1200) * dr * vib, rng.random())
        x += .5 * S.pulse_osc(f0 * vib, .32, rng.random())
        out.append(S.lp(x / 3, cut, 1.15))
    return S.sat(np.stack(out) * env(n, a, r), 1.4)


def ebow(m, dur, seed=0, a=.12, r=.6):
    """A string held by feedback: nearly a sine at first, then the octave and twelfth bloom into it."""
    n = int((dur + r) * SR)
    t, rng, out = np.arange(n) / SR, RNG(seed), []
    bloom = 1 - np.exp(-t / .7)
    for _ in range(2):
        vib = 1 + .004 * np.sin(2 * np.pi * 5 * t + rng.random() * 6) * np.clip((t - .3) / .5, 0, 1)
        ph = 2 * np.pi * np.cumsum(S.hz(m) * vib * 2 ** (rng.uniform(-3, 3) / 1200)) / SR
        x = np.sin(ph) + (.15 + .5 * bloom) * np.sin(2 * ph + 1) + .32 * bloom * np.sin(3 * ph) + .16 * np.sin(4 * ph) + .1 * bloom * np.sin(5 * ph)
        out.append(np.tanh(1.5 * x) * .7)
    return (np.stack(out) * env(n, a, r)).astype(np.float32)


def string_pluck(m, dur=5.0, seed=0, damp=1.0, pos=.19, bright=1.0):
    """Plucked steel string, additive: each partial has its own decay. damp above 6 is a palm mute."""
    n = int(dur * SR)
    t, rng, f0 = np.arange(n) / SR, RNG(seed), S.hz(m)
    out = np.zeros((2, n), np.float32)
    for p in range(1, 34):
        fp = f0 * p * np.sqrt(1 + .00018 * p * p)
        if fp > 11000:
            break
        amp = np.sin(np.pi * p * pos) / p ** (1.15 / bright)
        dec = np.exp(-t * damp * (.45 + .1 * p + .010 * p * p) * (f0 / 220) ** .4)
        for c in range(2):
            out[c] += (amp * dec * np.sin(2 * np.pi * fp * 2 ** ((c - .5) * 2.4 / 1200) * t + rng.random() * 6)).astype(np.float32)
    return out * np.minimum(1, t / .0015).astype(np.float32) * env(n, .001, .15)


def glass(m, dur, seed=0, a=2.0, r=2.5):
    """Bowed glass: a few near-harmonic sines that tremble slowly and separately."""
    n = int((dur + r) * SR)
    t, rng = np.arange(n) / SR, RNG(seed)
    out = np.zeros((2, n), np.float32)
    for ratio, amp in ((1, 1), (2.003, .4), (3.01, .16), (4.23, .06)):
        for c in range(2):
            tr = 1 + .35 * np.sin(2 * np.pi * rng.uniform(.13, .5) * t + rng.random() * 6)
            out[c] += (amp * tr * np.sin(2 * np.pi * S.hz(m) * ratio * 2 ** (rng.uniform(-3, 3) / 1200) * t + rng.random() * 6)).astype(np.float32)
    return out * env(n, a, r) * .5


PLATE = (1, 1.594, 2.136, 2.296, 2.653, 2.918, 3.156, 3.501, 3.6, 4.06, 4.6, 5.13)  # modes of a struck membrane: no harmonic series


def bell(m, dur=6.0, seed=0, ratios=PLATE, sag=0.0, hard=1.0):
    """Struck inharmonic body. sag: semitones the whole bell sinks while it rings (it starts in tune)."""
    n = int(dur * SR)
    t, rng = np.arange(n) / SR, RNG(seed)
    warp = np.cumsum(2 ** (-sag * np.clip((t - .25) / dur, 0, 1) ** 1.3 / 12)) / SR
    out = np.zeros((2, n), np.float32)
    for k, q in enumerate(ratios):
        if S.hz(m) * q > 12000:
            break
        amp, dec = hard ** k / (k + 1) ** .8, np.exp(-t * (.7 + .55 * k) * 5 / dur)
        for c in range(2):
            out[c] += (amp * dec * np.sin(2 * np.pi * S.hz(m) * q * (1 + (c - .5) * .0016) * warp + rng.random() * 6)).astype(np.float32)
    return out * env(n, .002, .3) * .5


def spectral(path, dur, seed=0, k=1.0, a=.5, r=.8, dark=2.4, open_=1.0, parts=22):
    """Additive tone with partials at f * p**k: k = 1 is brass-like, above 1 the overtones spread apart and nothing fits.
    path is a midi number or an array of midi values over the note, so pitch can slide without steps."""
    n = int((dur + r) * SR)
    rng, u = RNG(seed), np.arange(n) / n
    midi = np.full(n, float(path)) if np.isscalar(path) else np.interp(u, np.linspace(0, 1, len(path)), path)
    sw = np.sin(np.pi * np.clip(u * 1.02, 0, 1)) ** .7
    slope = dark - (dark - open_) * sw
    out = np.zeros((2, n), np.float32)
    ph = [2 * np.pi * np.cumsum(S.hz(midi + c)) / SR for c in (-.03, .03)]
    top = S.hz(midi).max()
    for p in range(1, parts + 1):
        if top * p ** k > 11000:
            break
        amp = np.exp(-slope * np.log(p)) * (1 + .3 * np.sin(2 * np.pi * (rng.uniform(.1, .6) * u * dur + rng.random())))
        for c in range(2):
            out[c] += (amp * np.sin(ph[c] * p ** k + rng.random() * 6.3)).astype(np.float32)
    return np.tanh(out * .8) * env(n, a, r)


VOW = [(320, 780, 2300), (700, 1150, 2600), (480, 800, 2550), (300, 2050, 2700), (520, 1700, 2500), (420, 620, 3100)]


def creature(path, dur, seed=0, rate=2.5, rough=.6, ring=.3, size=1.0, a=.15, r=.4):
    """A voice that is not a person: glottal saw with a subharmonic, formants that wander through wrong vowels at `rate`
    changes a second, and ring modulation that breaks its harmonics. size above 1 lowers the formants (a bigger throat)."""
    n = int((dur + r) * SR)
    t, rng, out = np.arange(n) / SR, RNG(seed), []
    midi = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(path)), path)
    jit = np.interp(t, np.arange(0, dur + r + .1, .05), rng.normal(0, .12, len(np.arange(0, dur + r + .1, .05))))
    f0 = S.hz(midi + jit).astype(np.float64)
    src = S.saw_osc(f0, .1) + rough * S.saw_osc(f0 / 2, .4) + rough * .5 * S.pulse_osc(f0 / 3, .3, .2)
    src = src + .12 * rng.standard_normal(n).astype(np.float32)
    knots = np.arange(0, dur + r + 2 / rate, 1 / rate)
    seq = [VOW[k] for k in rng.integers(0, len(VOW), len(knots))]
    for _ in range(2):
        x = np.zeros(n, np.float32)
        for k, amp in enumerate((1, .7, .35)):
            fc = np.interp(t, knots, [v[k] for v in seq]) / size * rng.uniform(.97, 1.03)
            x += S.bp(src, fc, 7.0) * amp
        x = x * (1 - ring) + x * ring * 2 * np.sin(2 * np.pi * (61.7 + 13 * np.sin(2 * np.pi * .21 * t)) * t).astype(np.float32)
        out.append(S.sat(x * 1.6, 1.8))
    return np.stack(out) * env(n, a, r)


def swarm(starts, ends, dur, seed=0, kind='voice', a=1.5, r=1.5, hold=.15):
    """Many singers or bows, each sliding on its own from one pitch to another: a cluster that opens, closes or falls."""
    n = int((dur + r) * SR)
    t, rng = np.arange(n) / SR, RNG(seed)
    out = np.zeros((2, n), np.float32)
    for i, (m0, m1) in enumerate(zip(starts, ends)):
        lag = rng.uniform(0, hold)
        u = np.clip((t / dur - lag) / (1 - hold), 0, 1)
        midi = m0 + (m1 - m0) * (u * u * (3 - 2 * u)) + .12 * np.sin(2 * np.pi * rng.uniform(4.2, 5.8) * t + rng.random() * 6) * (kind == 'voice')
        x = S.saw_osc(S.hz(midi), rng.random()) * (1 + .3 * np.sin(2 * np.pi * rng.uniform(.1, .5) * t + rng.random() * 6)).astype(np.float32)
        p = (i + .5) / len(starts)
        out += np.stack([x * np.sqrt(1 - p), x * np.sqrt(p)]).astype(np.float32)
    if kind == 'voice':
        w = np.interp(t, np.linspace(0, dur + r, 5), rng.uniform(0, 1, 5))
        out = np.stack([S.bp(c, 340 + 420 * w, 4) + .5 * S.bp(c, 780 + 420 * w, 5) + .16 * S.bp(c, 2700.0, 7) for c in out])
    else:
        out = np.stack([S.lp(c, 1900.0, .8) for c in out])
    return out / len(starts) ** .6 * env(n, a, r)


def pressure(f1, f2, dur, a=3.0, r=1.0):
    """Two low sines a few hertz apart: they beat against each other. Weak 2nd and 3rd harmonics keep it alive on small speakers."""
    n = int((dur + r) * SR)
    t = np.arange(n) / SR
    x = sum(np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t) + .16 * np.sin(6 * np.pi * f * t) for f in (f1, f2))
    return (np.tanh(x * .8) * env(n, a, r)).astype(np.float32)


def timpani(m=38, length=1.6, seed=3):
    n = int(length * SR)
    t = np.arange(n) / SR
    x = sum(a * np.sin(2 * np.pi * S.hz(m) * q * (t + .0012 * (1 - np.exp(-t / .02)))) * np.exp(-t * d) for q, a, d in ((1, 1, 2.2), (1.5, .5, 3.2), (1.98, .3, 4.5), (2.44, .16, 6)))
    skin = S.lp(RNG(seed).standard_normal(n).astype(np.float32), 900) * S.expdec(n, .03)
    return S.sat((x + .8 * skin).astype(np.float32) * env(n, .001, .2), 1.4)


def saw_lead(m, dur, seed=0, bright=.8):
    """Perihelion's supersaw lead (claude_tracks.lead_note) for any note length: the filter snaps, then settles."""
    x = S.supersaw(m, dur + .35, voices=7, detune=.14, seed=seed, vib=.004)
    n = x.shape[1]
    cut = (1400 + 5200 * bright) * (.45 + .55 * np.exp(-np.arange(n) / SR / .16)) + 900
    return S.sat(np.stack([S.lp(c, cut, 1.1) for c in x * S.adsr(n, .004, .18, .62, .22, gate=dur)]) * 1.4, 1.6)


def swell_in(sig, tail=.02):
    """Turn a held tone inside out: it grows from nothing and stops dead at its loudest point."""
    n = sig.shape[-1]
    u = np.arange(n) / n
    return sig * (u ** 2.6 * np.minimum(1, (1 - u) * n / SR / tail)).astype(np.float32)


def shepard_ring(p, down=False, octaves=1, base=55):
    """Endless rise or fall that closes exactly on the loop."""
    u = np.arange(p.loop_n) / p.loop_n * octaves
    x = np.zeros(p.loop_n, np.float32)
    for k in range(6):
        pos = ((k + (-u if down else u)) % 6) / 6
        x += S.sine_osc((base * 2 ** (pos * 6)).astype(np.float64), k * .3) * (np.sin(np.pi * pos) ** 2).astype(np.float32)
    return x


# ============================================================ helpers for note data and drums
def stretch(cells, starts, per_step, shift=0.0, vel=1.0, span=None):
    """Repo cells [(sixteenth, midi, length)] to events (beat, midi, beats, velocity). per_step: beats for one old sixteenth."""
    out = []
    for cell, b0 in zip(cells, starts):
        for s, m, l in cell:
            if span and s * per_step >= span:
                continue
            out.append((b0 + s * per_step, m + shift, l * per_step, vel))
    return out


def moved(ev, semis=0.0, vel=None, beats=0.0):
    return [(b + beats, m + semis, d, v if vel is None else vel) for b, m, d, v in ev]


KICK = dict(punch=1.15, length=.34, tone=50, click=.9, drive=2.4)  # the approved Syzygy / Perihelion recipes
GHOST = [(2, .3), (5, .28), (7, .5), (9, .3), (13, .34), (15, .45)]


def breakbeat(p, bars, kick=((0, 10), (0, 10, 11)), snare=(4, 12), ghosts=GHOST, bar=4.0, k=KICK, hats=True, prefix=''):
    """Two-step drum and bass. bars: start beats. Needs the stems kick, snare, tops (with prefix)."""
    ks, sn = S.kick(**k), F.dnb_snare(2, 210, 7000)
    gh = [S.snare(.09, 260 + 25 * j, .8, 20 + j, 7500) for j in range(4)]
    ch, oh, sh = S.hat(.04, 5, 10000, .3), S.hat(.2, 4, 8000, .5), S.hp(S.hat(.05, 7, 12000, 0.), 6500)
    for i, b in enumerate(bars):
        p.kick(prefix + 'kick', ks, [b + s / 4 for s in kick[i % len(kick)]])
        p.hits(prefix + 'snare', sn, [b + s / 4 for s in snare], pan=.05)
        for s, v in ghosts:
            p.put(prefix + 'tops', gh[(s + i) % 4], b + s / 4, v * .8, .35 * np.sin(s * 1.3))
        if hats:
            for s in range(int(bar * 4)):
                if s % 4 == 2:
                    p.put(prefix + 'tops', oh if s == 14 else ch, b + s / 4, .55 if s == 14 else .8, .2)
                elif s % 2:
                    p.put(prefix + 'tops', sh, b + s / 4, .35 + .15 * (s % 4 == 3), -.3)


def roll(p, name, start, beats, lo=.15, hi=1.0, sample=None, per=4):
    n = int(beats * per)
    for k in range(n):
        x = sample if sample is not None else S.snare(.14, 210 + 120 * k / n, 1.0, 40 + k % 5, 6500)
        p.put(name, x, start + k / per, lo + (hi - lo) * (k / n) ** 1.4, .1 * (-1) ** k)


# voices as (midi, seconds, velocity, seed)
def v_horn(bright=1.0, a=.5, r=1.0):
    return lambda m, d, v, i: long_brass(m, d, i, bright, a, r) * v


def v_brass(bright=1.2, swell=.05):
    return lambda m, d, v, i: S.brass_section(m, d, i, 4, bright, swell) * v


def v_choir(vowel='ah', count=5, a=.2, r=.8, vib=1.0):
    return lambda m, d, v, i: F.singers(m, d, vowel, 100 + i, count, a, r, '', vib)[0] * v


def v_spiccato(m, d, v, i):
    return F.strings(m, d, v, i, attack=.004)


# ============================================================ 1. Perihelion (combat: the single-ship duel). Hook at half speed.
P_HOOK, P_HOME, P_LIFT = T.HOOK, T.HOME, T.LIFT


def perihelion_cold():
    """170 BPM drum and bass, thin and dry: one feedback string over a break, then eight bars of almost nothing."""
    p = Piece(170, 128, 'A minor', 'One lonely string sings over fast, dry drums, and then the drums vanish and you hear how empty it is.',
              'The hook, note for note at half speed; the Am F G E chords; the short piano answer.', True)
    p.stem('kick', -13); p.stem('snare', -17, 'dry', .25); p.stem('tops', -26, 'dry', .2)
    p.stem('sub', -14, duck=.5); p.stem('pad', -29, 'void', .8)
    p.stem('hook', -18, 'void', .5, lead=True, echo=(1.5, .35, .25)); p.stem('piano', -21, 'void', .7, lead=True)
    breakbeat(p, [b for b in range(16, 64, 4)] + [b for b in range(96, 128, 4)])
    p.kick('kick', S.kick(**KICK), [0, 4, 8, 10.5, 12]); p.hits('tops', S.hat(.05, 5, 9500, .3), [k + .5 for k in range(16)], .6, .2)
    starts = [0, 16, 32, 48]
    p.play('hook', stretch(P_HOOK, starts, .5), lambda m, d, v, i: ebow(m, d, i))
    p.play('hook', stretch(P_HOOK[2:], [96, 112], .5), lambda m, d, v, i: ebow(m, d, 40 + i))
    p.play('piano', stretch(P_HOOK[:2], [64, 80], .5, -12), lambda m, d, v, i: F.piano([m], d + 1.5, v, i, bright=.5))
    p.play('piano', stretch([T.ANS_A, T.ANS_C], [0, 32], .5, 0, .5), lambda m, d, v, i: F.piano([m], d + 1.2, v, 60 + i, bright=.5))
    for i in range(8):
        root, notes = P_HOME[i % 4]
        if i not in (4, 5):
            for b, d in ((0, 2.4), (2.5, 5), (8, 2.4), (10.5, 5)):
                p.put('sub', T.sub_note(p, root - 12, d), i * 16 + b)
        for j, m in enumerate(notes[1:3]):
            p.put('pad', glass(m + 12, 15.5 * p.beat, i * 5 + j), i * 16)
    p.glue = .35
    return p


def perihelion_line():
    """140 BPM darksynth: four on the floor, octave bass, massed brass on the hook; the second half lifts a minor third."""
    p = Piece(140, 128, 'A minor, lifting to C minor', 'The whole engine room plays: a synthwave march where massed brass throws the melody and the ship answers.',
              'The hook at half speed on brass; Am F G E; the lift a minor third up; the four-on-the-floor kick.', True)
    p.stem('kick', -11); p.stem('snare', -15, 'hall', .3); p.stem('hats', -27)
    p.stem('bass', -15, duck=.75); p.stem('sub', -15, duck=.6); p.stem('organ', -23, 'nave', .4, duck=.3)
    p.stem('choir', -23, 'nave', .5); p.stem('hook', -15, 'hall', .35, lead=True); p.stem('braam', -15, 'nave', .5); p.stem('taiko', -17, 'hall', .4)
    p.kick('kick', S.kick(1.25, .4, 46, .7, 2.4), [b for b in range(128) if b % 32 != 31 and (not 48 <= b < 64 or b % 4 == 0)])
    sn = S.mix(F.dnb_snare(5, 180, 5200), S.clap())
    p.hits('snare', sn, [b for b in range(1, 128, 2) if b % 32 != 31 and not 48 <= b < 64]); roll(p, 'snare', 56, 8, .1, .9)  # the G-to-C turn: engines cut, then a roll into the lift
    p.hits('hats', S.hat(.2, 4, 7500, .5), [b + .5 for b in range(128)], pan=.15)
    p.hits('hats', S.hat(.05, 5, 9500, .3), [b + q for b in range(128) for q in (.25, .75)], .4, -.25)
    p.hits('taiko', S.taiko(1.3, 44, 8), [b for b in range(0, 128, 8)] + [b + 7.5 for b in range(0, 128, 16)] + [62.5, 63, 63.5, 126.5, 127, 127.5])
    for i in range(8):
        root, notes = (P_HOME if i < 4 else P_LIFT)[i % 4]
        for s in range(32):
            if i != 3:
                p.put('bass', F.octave_bass(p, root - (0 if s % 2 else 12), .42, .95 if s % 2 else .8, s), i * 16 + s / 2)
        for s in range(16 if i != 3 else 8):
            p.put('sub', T.sub_note(p, root - 12, .9), i * 16 + s)
        p.put('organ', S.organ(notes + [notes[0] - 12], 15.6 * p.beat, 'full', i), i * 16)
        if i >= 4:
            p.put('choir', F.choir_chord([m for m in notes[:3]], 15 * p.beat, 'ah', i, 5, .4, 1.0)[0], i * 16)
    ev = stretch(P_HOOK, [0, 16, 32, 48], .5, -12) + stretch(P_HOOK, [64, 80, 96, 112], .5, -9)
    p.play('hook', ev, v_brass(1.5, .03))
    p.play('hook', moved(ev, 12, .4), lambda m, d, v, i: F.darksaw(m, d, v, i, cut=700, env=2600))
    for b, m in ((0, 45), (64, 48)):
        p.put('braam', F.braam(m, 3.2, 4), b)
    p.drive, p.glue = .8, .4
    return p


def perihelion_aberrant():
    """150 BPM in 7/4. The hook is in tune, but its overtones are not; a second voice follows a beat late and a quarter tone flat."""
    p = Piece(150, 112, 'A minor, then 3.5 semitones up (between keys)', 'You know this tune, but something is singing it back to you a moment late and slightly wrong.',
              'The hook at half speed with its true intervals; the chord roots; the lift, moved to a wrong height.', True)
    p.stem('kick', -12); p.stem('snare', -16, 'room', .3); p.stem('metal', -23, 'room', .3); p.stem('ghost', -27, 'room', .2)
    p.stem('bass', -14, duck=.6); p.stem('pad', -26, 'hall', .5); p.stem('hook', -16, 'hall', .35, lead=True); p.stem('shadow', -25, 'hall', .7)
    k, sn = S.kick(1.1, .34, 48, 1.0, 3.0), S.sat(S.mix(F.dnb_snare(3, 160, 5200), bell(71, .5, 2) * .7), 1.8)
    for b in range(0, 112, 7):
        odd = b // 7 % 2
        p.kick('kick', k, [b, b + 1.5, b + 3.5] + ([b + 4.25, b + 6.5] if odd else []))
        p.hits('snare', sn, [b + 2, b + 5])
        for s in (3, 7, 10, 13, 17, 22, 25, 27):
            p.put('ghost', S.snare(.09, 260 + 9 * (s % 4), .8, 20 + s % 4, 7000), b + s / 4, .5 + .5 * (s % 3 == 1), .3 * np.sin(s))
        for s in range(28):  # hats in groups of 5 and 7 sixteenths: they never agree with the bar for long
            p.put('metal', bell(96 + (s * 5 % 7), .12, s), b + s / 4, 1.0 if (s % 5 == 0) else .45 if s % 7 == 3 else .22, .6 * np.sin(s))
    cells = [list(c) for c in P_HOOK]
    cells[3] = [(0, 76, 3), (3, 80, 3), (6, 83, 2), (10, 86, 3), (13, 84, 3), (16, 83, 5), (21, 80, 2), (23, 81, 1), (24, 75, 2), (26, 76, 2)]  # cadence pulled in to fit 7/4
    for half, sh in ((0, 0), (56, 3.5)):
        ev = stretch(cells, [half + 14 * c for c in range(4)], .5, sh, span=13.9)
        p.play('hook', ev, lambda m, d, v, i: S.mix(spectral(m, d, i, 1.045, .03, .35, 1.5, .7, 16), .5 * spectral(m - 12, d, i + 9, 1.0, .03, .35, 1.6, .9, 14)))
        p.play('shadow', moved(ev, -12.5, .8, 1.0), lambda m, d, v, i: creature([m, m - .1, m - .5], d, i, 3, .4, .3, 1.1, .04, .3))
        for c in range(4):
            root, notes = P_HOME[c]
            r = root + sh - 12
            t = 14 * p.beat
            path = [r, r, r, r - .3, r - 1]
            p.put('bass', spectral(path, t * .97, c, 1.0, .02, .08, 1.7, 1.0, 14), half + 14 * c)
            p.put('bass', spectral([q + .22 for q in path], t * .97, c + 9, 1.0, .02, .08, 1.7, 1.0, 14), half + 14 * c)
            p.put('pad', swarm([m + sh for m in notes] + [m + sh + .5 for m in notes], [m + sh - .5 for m in notes] + [m + sh + 1 for m in notes], t, c, 'bow', 1.0, .8), half + 14 * c)
    p.cuts = [(55.2, 56, -70), (111.3, 112, -70)]
    p.drive, p.glue = .7, .4
    return p


# ============================================================ 2. The Long Fall: three falling notes over a bass that only falls
LF, LFM = F.LF_PROG, F.LF_MOTIF


def fall_cold():
    """66 BPM: one felt piano, one cello, and a lot of nothing."""
    p = Piece(66, 64, 'D minor', 'A piano drops three notes at a time down a shaft with no floor, and one cello goes down with it.',
              'All eight falling chords and the piano motif, slowed; the last chord that turns back up.')
    p.solo = True
    p.stem('piano', -18, 'void', .55, lead=True); p.stem('cello', -22, 'hall', .45); p.stem('glass', -33, 'void', 1.0); p.stem('floor', -25)
    rng = RNG(5)
    for i, (root, notes) in enumerate(LF):
        ev = [(i * 8 + b + rng.uniform(-.03, .05) * (b > 0), m, d, v) for (_, m, _), b, d, v in zip(LFM[i], (0, 2, 4), (2, 2, 4), (.85, .7, .6))]
        p.play('piano', ev, lambda m, d, v, s: F.piano([m], d + 2.5, v, i * 3 + s, bright=.55))
        if i in (1, 4):
            p.put('piano', F.piano([ev[2][1] - 24], 5, .5, 70 + i, bright=.4), i * 8 + 6)
        if i != 3:
            p.put('cello', S.cello(root + 12, 6.6 * p.beat, i, .7, 1.2), i * 8 + .5, 1, -.15)
            n = int(7 * p.beat * SR)
            p.put('floor', T.sub_note(p, root, 7.2)[:n] * env(n, 1.2, 1.6), i * 8 + .5)
        if i in (2, 3, 5, 6):
            p.put('glass', glass(notes[3], 5 * p.beat, i), i * 8 + 2)
    return p


def fall_line():
    """64 BPM funeral march in 3: organ, horns, timpani, men's choir. It grows down the scale, breaks at the bottom, and turns."""
    p = Piece(64, 48, 'D minor', 'A funeral march for a capital ship: organ, horns and drums sink step by step to the bottom.',
              'The falling bass, the eight chords and the three-note motif, on horns an octave lower.')
    grow = [(0, -5), (12, -3), (24, 0), (34, 2.5), (35.8, 2.5), (36.2, -9), (42, -6), (47.8, -3), (48, -5)]
    p.stem('organ', -19, 'nave', .5, auto=grow); p.stem('horn', -16, 'nave', .4, lead=True, auto=[(0, 0), (34, 2), (36.5, -3), (48, 0)])
    p.stem('timp', -18, 'nave', .4, auto=grow); p.stem('choir', -21, 'nave', .5, auto=[(0, -8), (18, -2), (34, 1), (48, -8)]); p.stem('sub', -26, auto=grow)
    for i, (root, notes) in enumerate(LF):
        b, t = i * 6, 6 * p.beat
        p.put('organ', S.organ([m - 12 for m in notes[:3]] + [root], t * .97, 'flute' if i == 6 else 'full' if 2 < i < 6 else 'principal', i, .15, 1.0), b)
        p.put('sub', T.sub_note(p, root + (12 if root < 29 else 0), 5.9), b)
        ev = [(b + o, m - 12, d, v) for (_, m, _), o, d, v in zip(LFM[i], (0, 1.5, 3), (1.5, 1.5, 2.8), (1, .9, .85))]
        p.play('horn', ev, v_horn(.9, .22, .8))
        if 3 <= i <= 5:
            p.play('horn', moved(ev, -12, .8), v_brass(.7, .08))
        if i >= 2:
            p.put('choir', F.choir_chord([root + 12, notes[0] - 12, notes[1] - 12], t * .9, 'oh', i, 5, .6, 1.2)[0], b)
        if i != 6:
            for o, v in ((0, 1), (2.5, .35), (3, .7), (4.5, .4), (5, .4)):
                p.put('timp', timpani(root + (0 if root > 30 else 12), 1.8, i), b + o, v)
    roll(p, 'timp', 42, 6, .06, .55, timpani(33, .8), 6)
    return p


def fall_aberrant():
    """No pulse. Nothing holds its pitch: bass, voices and bells slide down all the time, for lengths that never repeat."""
    p = Piece(60, 51, 'D minor at each onset, sliding away from it', 'You stop falling and the place around you falls instead: every note melts downward as soon as it starts.',
              'The motif\'s notes strike in tune; the eight roots are there, joined by one endless slide.')
    p.stem('bell', -17, 'void', .5, lead=True); p.stem('bass', -23, 'nave', .3); p.stem('voices', -26, 'void', .6); p.stem('fall', -32, 'void', .5)
    lens = [7, 5, 8, 4, 7, 6, 9, 5]
    b = 0
    low_roots = [38, 36, 34, 33, 31, 29, 27, 26]
    for i, (root, notes) in enumerate(LF):
        L, nx = lens[i], LF[(i + 1) % 8][1]
        gaps = (0, L * .2, L * .44)
        for j, ((_, m, _), o) in enumerate(zip(LFM[i], gaps)):
            p.play('bell', [(b + o, m - 12, L * .5, .95 - .12 * j)], lambda m, d, v, s: bell(m, 6.5, i * 3 + j, (1, 2.01, 2.98, 4.17, 5.43, 6.8), 2.2, .95) * v)
            p.play('bell', [(b + o, m, L * .5, .35)], lambda m, d, v, s: bell(m, 4, i * 3 + j + 40, sag=3.0) * v)
        r0, r1 = low_roots[i], low_roots[i + 1] if i < 7 else 24.5
        p.put('bass', spectral([r0, r0, r0 - .2, (r0 + r1) / 2, r1], L + .3, i, 1.02, .5, .7, 2.3, 1.3, 14), b)
        p.put('voices', swarm([m - 12 for m in notes[:3]] * 2, [m - 12 - (0 if j < 3 else .6) for j, m in enumerate(nx[:3] * 2)], L + .5, i, 'voice', 1.2, 1.5), b)
        b += L
    p.put('fall', shepard_ring(p, True, 2), 0)
    return p


# ============================================================ 3. No More Beyond: the motif that reaches up and never resolves
NP, NM = R.NMB_PROG, R.NMB_MOTIF
NM2 = [(0, 76, 4), (4, 83, 4), (8, 84, 8), (16, 82, 4), (20, 83, 12)]  # second statement in claude_runs.menu_theme


def beyond_cold():
    """52 BPM: a single human voice, glass and one distant signal. The second try stops after three notes."""
    p = Piece(52, 48, 'E minor, unresolved', 'One person hums at the edge of the map; the second time, the voice stops halfway and nothing answers.',
              'The "beyond" motif at half speed, sung an octave lower; its E minor to C to minor-major seventh harmony; the beacon.')
    p.solo = True
    p.stem('voice', -18, 'void', .6, lead=True); p.stem('glass', -28, 'void', .7); p.stem('drone', -29); p.stem('beacon', -34, 'void', 1.0)
    p.play('voice', stretch([NM, NM2[:3]], [0, 24], .5, -12), v_choir('oo', 1, .35, 1.0, 1.1))
    for i, (b, c) in enumerate(((0, 0), (12, 2), (24, 4), (36, 7))):
        root, notes = NP[c]
        for j, m in enumerate(notes[:2] + notes[3:]):
            p.put('glass', glass(m - (12 if m > 71 else 0), 9 * p.beat, i * 7 + j, 3, 3.5), b)
        n = int(11.5 * p.beat * SR)
        p.put('drone', S.lp(S.mono_saw(root - (12 if root > 42 else 0), n / SR, i, unison=1), 130) * env(n, 2.5, 3.0), b)
    ping = S.sine_osc(np.full(int(.7 * SR), S.hz(83)), 0) * S.expdec(int(.7 * SR), .16)
    p.hits('beacon', ping, [6, 18, 30, 42], [1, .8, .9, .6], .5)
    return p


def beyond_line():
    """60 BPM cathedral: full organ, brass and a massed choir state the motif twice, with a drum roll between."""
    p = Piece(60, 48, 'E minor, ending on E minor-major seventh', 'A fleet choir and a cathedral organ sing the motif to the dark, and the dark does not answer.',
              'The motif at half speed on choir and brass; its second form; six of its eight chords.')
    p.stem('organ', -19, 'nave', .5, auto=[(0, -4), (14, -1), (17, -8), (24, 1), (36, 2), (44, -4), (48, -4)])
    p.stem('choir', -17, 'nave', .5, lead=True); p.stem('brass', -20, 'nave', .4, lead=True); p.stem('timp', -19, 'nave', .4); p.stem('sub', -26)
    ev = stretch([NM, NM2], [0, 24], .5)
    p.play('choir', moved(ev, -12), v_choir('ah', 7, .25, 1.2))
    p.play('choir', moved([e for e in ev if e[0] >= 24], 0, .7), v_choir('ah', 6, .25, 1.2))
    p.play('brass', moved(ev, -24), v_horn(1.1, .3, 1.0))
    p.play('brass', moved([e for e in ev if e[0] >= 24], -12, .8), v_brass(1.0, .1))
    for i, c in enumerate((0, 2, 3, 4, 6, 7)):
        root, notes = NP[c]
        p.put('organ', S.organ([m - 12 for m in notes[:3]] + [root if root < 46 else root - 12], 7.8 * p.beat, 'principal' if i == 2 else 'full', i, .3, 1.5), i * 8)
        p.put('sub', T.sub_note(p, root - (12 if root > 42 else 0), 7.7), i * 8)
        for o, v in ((0, 1), (4, .5), (7, .3), (7.5, .35)):
            if i != 2:
                p.put('timp', timpani(28 + 12 if c != 4 else 33, 2.2, i), i * 8 + o, v)
    roll(p, 'timp', 18, 6, .05, .8, timpani(40, .7), 6)
    return p


def beyond_aberrant():
    """60 BPM in groups of 5. Each motif note comes out of nothing, grows, and is cut off at its loudest; the choir splits in two."""
    p = Piece(60, 50, 'E minor in the left ear, up to a quarter tone sharp in the right', 'The signal comes back, but played backward: each note swells out of silence and is cut off, as if something swallowed it.',
              'The motif\'s five notes and its second form; E, C and the minor-major seventh as roots.')
    p.stem('motif', -15, 'nave', .3, lead=True); p.stem('choirs', -24, 'nave', .5); p.stem('sub', -25); p.stem('beacon', -30, 'void', .8)
    t0 = ((0, 3), (3, 3), (6, 5), (11, 3), (14, 6))
    for b0, cell in ((1.5, NM), (26.5, NM2)):
        for (_, m, _), (o, d) in zip(cell, t0):
            m = m - 12
            p.notes.append((b0 + o + d * .5, m, d * .48))
            x = S.mix(spectral([m, m], d - .1, int(b0 + o), 1.0, .3, .05, 1.8, .8, 18), F.vocoder(m, d - .1, 1.2, int(o), ('oo', 'ah')), .5 * spectral(m + 12.0, d - .1, 7, 1.05, .3, .05, 2.2, 1.0, 12))
            p.put('motif', swell_in(x[:, :int((d - .05) * SR)]), b0 + o)
    for i, (b, L, c) in enumerate(((0, 13, 0), (12.5, 13, 2), (25, 13, 4), (37.5, 13, 7))):
        root, notes = NP[c]
        ms = [m - 12 for m in notes[:3]]
        lft, rgt = swarm(ms, ms, L, i, 'voice', 2, 2), swarm(ms, [m + .5 for m in ms] if i % 2 == 0 else [m - .4 for m in ms], L, i + 9, 'voice', 2, 2)
        p.put('choirs', np.stack([lft.mean(axis=0), rgt.mean(axis=0)]), b)
        f = S.hz(root - (12 if root > 42 else 0))
        p.put('sub', pressure(f, f + 1.3 + .5 * i, L - 1, 2, 1.5), b)
    for k, b in enumerate((5, 12, 19, 26, 33, 40, 47)):  # sevens against the fives
        p.put('beacon', bell(88 - k * .5, 2.5, k), b, 1, .7 * (-1) ** k)
    return p


# ============================================================ 4. Syzygy (combat: the big duel). Theme at half speed.
ZT, ZR, ZH = F.SZ_THEME, F.SZ_RISE, F.SZ_HARM


def ostinato(notes, st):
    return [notes[0] - 12, notes[0] - 12, notes[1] - 12, notes[0] - 12][st % 4]


def syzygy_cold():
    """150 BPM. Strings only for the first half: the bows make the speed. The break enters under the second pass and leaves before the end."""
    p = Piece(150, 128, 'C minor', 'A few bowed strings run for their lives while one cello stays calm; halfway through, the drums catch up.',
              'The four-note theme at half speed on solo cello; the sixteenth-note string pattern; the falling C B-flat A-flat G bass.', True)
    p.stem('ost', -21, 'room', .3, auto=[(0, -3), (56, 2), (64, 0), (110, 1), (114, -4), (128, -3)]); p.stem('theme', -16, 'hall', .4, lead=True)
    p.stem('sub', -14, duck=.5); p.stem('kick', -13); p.stem('snare', -18, 'room', .25); p.stem('tops', -28, 'room', .2); p.stem('rim', -25, 'hall', .4)
    ev = stretch(ZT, [0, 16, 32, 48], .5, -12)
    p.play('theme', ev, lambda m, d, v, i: S.cello(m, d, i, 1.2, .12), -.05)
    ev2 = stretch(ZT, [64, 80, 96, 112], .5)
    p.play('theme', [e for e in ev2 if e[0] < 112], lambda m, d, v, i: F.strings(m, d, 1.0, i, .08, 1.0))
    p.play('theme', moved(ev2, -12, .9), lambda m, d, v, i: S.cello(m, d, 50 + i, 1.2, .12), -.05)
    for i in range(8):
        root, notes = ZH['home'][i % 4]
        for s in range(64):
            if i == 7 and s >= 32:
                break
            p.put('ost', v_spiccato(ostinato(notes, s), .055, .9 if s % 4 == 0 else .75 if s % 16 in (6, 14) else .5, i * 64 + s), i * 16 + s / 4, 1, .25 * (-1) ** s)
        for b, d in ((0, 7.5), (8, 7.5)) if i < 4 or i == 7 else ((0, 2.4), (2.5, 5.2), (8, 2.4), (10.5, 5.2)):
            p.put('sub', T.sub_note(p, root, d), i * 16 + b)
    p.kick('kick', S.kick(1.0, .4, 45, .25, 1.6), [b + o for b in range(0, 64, 8) for o in (0, 4, 6.5)], .7)
    rim = S.bp(S.hat(.05, 31, 6000, .9), 1700, 6) * 2
    p.hits('rim', rim, [b + o for b in range(0, 64, 4) for o in (1, 3, 3.75)], [.8, 1, .4], .3)
    breakbeat(p, range(64, 112, 4), ((0, 6, 10), (0, 10)))
    p.glue = .35
    return p


def syzygy_line():
    """176 BPM rolling drum and bass under a full brass section: eight-bar home, then the rise, braams on each turn."""
    p = Piece(176, 128, 'C minor', 'Dreadnoughts at full burn: rolling drums, war drums and a wall of brass that holds one huge melody.',
              'The theme and its rising second half at half speed on synth brass; the string pattern; the braams; both chord sets.', True)
    p.stem('kick', -11.5); p.stem('snare', -14.5, 'room', .25); p.stem('tops', -25, 'dry', .2); p.stem('taiko', -17, 'hall', .4)
    p.stem('ost', -23, 'room', .2, duck=.35); p.stem('sub', -14, duck=.6); p.stem('bass', -17, duck=.7)
    p.stem('theme', -14, 'hall', .4, lead=True, duck=.15); p.stem('organ', -24, 'nave', .4, duck=.3); p.stem('braam', -14, 'nave', .5); p.stem('rise', -29, 'hall', .4)
    breakbeat(p, [b for b in range(0, 128, 4) if not 48 <= b < 64 and b != 124], ((0, 10), (0, 10, 11), (0, 10), (0, 7, 10)))
    p.kick('kick', S.kick(**KICK), [48, 52, 56, 60, 124])  # the drums let go before the rise
    roll(p, 'snare', 56, 8, .1, 1.0); roll(p, 'snare', 124, 4, .3, 1.0)
    lo, tk = S.taiko(1.4, 40, 8), S.taiko(1.0, 50, 7)
    p.hits('taiko', lo, range(0, 128, 8)); p.hits('taiko', tk, [b + o for b in range(0, 128, 8) for o in (3.5, 5.5, 6, 7.5)], [.6, .7, .8, .5], .25)
    ev = stretch(ZT, [0, 16, 32, 48], .5, -12) + stretch(ZR, [64, 80, 96, 112], .5, -12)
    p.play('theme', ev, lambda m, d, v, i: F.synth_brass(m, d, v, i, 2.0))
    p.play('theme', moved(ev, 12, .45), v_brass(1.6, .04))
    for i in range(8):
        root, notes = ZH['home' if i < 4 else 'rise'][i % 4]
        r = root - 12 if root > 42 else root
        for s in range(64):
            p.put('ost', v_spiccato(ostinato(notes, s) + 12, .05, .9 if s % 4 == 0 else .6, i * 64 + s), i * 16 + s / 4, 1, .4 * (-1) ** s)
        for b in range(0, 16, 4):
            for o, d in ((0, 2.35), (2.5, 1.4)) if i != 3 else ((0, 1.6),):
                p.put('sub', T.sub_note(p, r, d), i * 16 + b + o)
                p.put('bass', F.round_bass(r + 12, d * p.beat, 'analog', b + i), i * 16 + b + o)
        p.put('organ', S.organ(notes + [notes[0] - 12], 15.6 * p.beat, 'full', i), i * 16)
    for b, m in ((0, 48), (32, 44), (64, 44), (96, 46)):
        p.put('braam', F.braam(m, 3.0, b), b)
    p.put('rise', F.shepard(32 * p.beat, 0), 32); p.put('rise', F.shepard(32 * p.beat, 1), 96)
    p.drive, p.glue = .8, .4
    return p


def syzygy_aberrant():
    """160 BPM in 5/4. Three bodies that fail to line up: the theme at three speeds at once (3 : 2 : 4), together only at the loop point."""
    p = Piece(160, 120, 'C minor with neutral thirds; the middle pass sits on a bass a quarter tone low', 'Three copies of the melody circle each other at different speeds and only meet once, when the loop begins again.',
              'The four-note theme in tune; the running pattern; the falling bass, bent.', True)
    p.stem('kick', -12); p.stem('snare', -16, 'room', .3); p.stem('tops', -27, 'dry', .2); p.stem('ost', -22, 'room', .25)
    p.stem('bass', -14, duck=.6); p.stem('theme', -15, 'hall', .4, lead=True); p.stem('slow', -25, 'nave', .7); p.stem('fast', -29, 'nave', .7)
    k, sn = S.kick(1.1, .34, 48, 1.0, 3.0), S.sat(F.dnb_snare(3, 170, 5200), 2.0)
    gh, ch = S.snare(.09, 300, .8, 21, 7500), S.hat(.04, 5, 9000, .9)
    for b in range(0, 120, 5):
        odd = b // 5 % 2
        if 40 <= b < 60:  # the second pass starts with the floor gone
            p.kick('kick', k, [b])
            continue
        p.kick('kick', k, [b, b + 2.5] + ([b + 3.25] if odd else [b + 4.5]))
        p.hits('snare', sn, [b + 1, b + 3.5 + .5 * odd])
        for s in range(20):
            p.put('tops', ch, b + s / 4, 1 if s % 5 == 0 else .35, .3 * np.sin(s * 2.1))
            if s % 7 == 3:
                p.put('tops', gh, b + s / 4, .8, -.3)
    ev = [e for q in range(3) for e in stretch(ZT, [q * 40 + c * 10 for c in range(4)], 10 / 32)]
    p.play('theme', moved(ev, -12), lambda m, d, v, i: spectral(m, d, i, 1.0, .05, .4, 1.5, .55, 22) + .6 * spectral(m + 12, d, i + 3, 1.04, .05, .4, 2.0, 1.0, 14))
    ev = [e for q in range(2) for e in stretch(ZT, [q * 60 + c * 15 for c in range(4)], 15 / 32)]
    p.play('slow', moved(ev, -24.5), lambda m, d, v, i: creature([m, m, m - .4], d, i, 1.5, .3, .25, 1.0, .2, .5))
    ev = [e for q in range(4) for e in stretch(ZT, [q * 30 + c * 7.5 for c in range(4)], 7.5 / 32)]
    p.play('fast', moved(ev, .5), lambda m, d, v, i: bell(m, 1.4, i))
    for q in range(3):
        for c in range(4):
            root, notes = ZH['home'][c]
            b, r = q * 40 + c * 10, root - (.5 if q == 1 else 0)
            third = notes[1] - .5 if c != 3 else notes[1] + .5
            pat = [notes[0] - 12, notes[0] - 12, third - 12, notes[0] - 12, notes[2] - 12]
            for s in range(40):
                p.put('ost', string_pluck(pat[s % 5], .3, s, 9, .12, 1.3), b + s / 4, .95 if s % 5 == 0 else .6, .3 * (-1) ** s)
            for x in (0, .25):
                p.put('bass', spectral([r + x, r + x, r + x - .5 * (c < 3)], 9.8 * p.beat, c + int(8 * x), 1.0, .01, .08, 1.7, .9, 14), b)
    p.cuts = [(39.4, 40, -70), (79.25, 80, -70), (119.4, 120, -70)]
    p.drive, p.glue = .7, .4
    return p


# ============================================================ 5. Exploration (new). Look up a step, fall a tritone: F-sharp Dorian.
EX = [[(0, 73, 12), (12, 75, 4), (16, 69, 16)], [(0, 71, 12), (12, 73, 4), (16, 66, 16)],
      [(0, 64, 12), (12, 66, 4), (16, 71, 16)], [(0, 69, 8), (8, 68, 8), (16, 68, 16)]]
EXH = [(42, [54, 57, 61, 68]), (35, [54, 59, 63, 66]), (40, [52, 56, 59, 66]), (37, [52, 56, 61, 64])]


def explore_cold():
    """50 BPM: one steel string, played slowly in a very large space."""
    p = Piece(50, 40, 'F-sharp Dorian', 'You drift alone past something old; someone plucks a string, listens to the echo, and plucks again.')
    p.solo = True
    p.stem('string', -18, 'void', .6, lead=True); p.stem('low', -23, 'void', .3); p.stem('glass', -30, 'void', .8); p.stem('air', -31)
    rng = RNG(8)
    for c in range(4):
        root, notes = EXH[c]
        ev = [(b + (rng.uniform(-.04, .05) if i else 0), m, d, v) for i, (b, m, d, v) in enumerate(stretch([EX[c]], [c * 10 + .5], .25))]
        p.play('string', ev, lambda m, d, v, i: string_pluck(m, 7, c * 5 + i, .7, .21, 1.0))
        p.put('low', string_pluck(root, 9, 50 + c, .8, .3, .7), c * 10)
        p.put('low', string_pluck(root + 7, 7, 60 + c, .9, .3, .7), c * 10 + 8, .45)
        if c != 1:
            p.put('glass', glass(notes[3], 5 * p.beat, c, 3, 3.5), c * 10 + 3)
        n = int(9.8 * p.beat * SR)
        p.put('air', pressure(S.hz(30 if c < 2 else 28 if c == 2 else 25 + 12), S.hz(30 if c < 2 else 28 if c == 2 else 37) + .22, n / SR - 3, 3, 3), c * 10, .8 if c != 3 else .4)
    return p


def explore_line():
    """76 BPM: a steady engine figure in the low strings. A solo horn, then the whole brass section and organ."""
    p = Piece(76, 64, 'F-sharp Dorian', 'A convoy moves out in good order: engines turn over below, and a horn call becomes a whole fleet of brass.')
    p.stem('engine', -21, 'hall', .3, auto=[(0, -2), (30, 0), (34, 2), (58, 1), (64, -2)]); p.stem('horn', -16, 'nave', .45, lead=True)
    p.stem('organ', -23, 'nave', .5); p.stem('timp', -20, 'nave', .4); p.stem('high', -26, 'nave', .5); p.stem('sub', -23)
    for q in range(2):
        for c in range(4):
            root, notes = EXH[c]
            b = q * 32 + c * 8
            fig = [root, root + 7, root + 12, root + 7, root, root + 7, notes[1] - 12, root + 7]
            for s in range(16):
                p.put('engine', F.strings(fig[s % 8] + (12 if root < 38 else 0), .5 * p.beat * .8, .9 if s % 4 == 0 else .6, b * 2 + s, .02), b + s / 2, 1, -.1)
            p.put('sub', T.sub_note(p, root if root < 41 else root - 12, 7.6, .9), b)
            ev = stretch([EX[c]], [b], .25, -12)
            if q == 0:
                p.play('horn', ev, v_horn(.8, .25, 1.0))
            else:
                p.play('horn', ev, v_brass(1.3, .1))
                p.play('horn', moved(ev, -12, .7), v_brass(.8, .1))
                p.put('organ', S.organ(notes + [root], 7.8 * p.beat, 'full', c, .2, 1.0), b)
                p.put('high', F.strings(notes[3] + 12, 7 * p.beat, 1, c, 1.0), b)
            p.put('timp', timpani(root if root > 36 else root + 12, 2, c), b, 1 if q else .5)
            p.put('timp', timpani(root if root > 36 else root + 12, 2, c), b + 6.5, .5 if q else .25)
    roll(p, 'timp', 28, 4, .05, .7, timpani(37, .7), 6)
    return p


def explore_aberrant():
    """60 BPM: bells whose overtones do not fit. The theme, and its mirror image upside down in the gaps."""
    p = Piece(60, 48, 'F-sharp Dorian against its own mirror', 'The ruin answers every phrase you play with the same phrase upside down, in a voice made of metal.')
    p.solo = True
    p.stem('bell', -17, 'nave', .45, lead=True); p.stem('mirror', -24, 'void', .5); p.stem('drone', -28, 'nave', .3, auto=[(0, 0), (20, -3), (28, 2), (44, -8), (48, 0)]); p.stem('slide', -31, 'void', .5, auto=[(0, -10), (14, 0), (36, 3), (45, -10), (48, -10)])
    ev = stretch(EX, [0, 12, 24, 36], .1875)
    p.play('bell', ev, lambda m, d, v, i: S.mix(bell(m, 6, i, (1, 2.0, 2.76, 4.1, 5.4, 7.1), .0, 1.0), spectral(m, d, i, 1.03, .02, .8, 2.2, 1.6, 8) * .3))
    p.play('mirror', [(b + 6, 138 - m - 12.5, d, v) for b, m, d, v in ev], lambda m, d, v, i: bell(m, 3.5, 60 + i, sag=1.0, hard=1.1))
    for c in range(4):
        root = EXH[c][0]
        p.put('drone', spectral([30.0, 30.0, 30.5 if c % 2 else 29.5, 30.0], 12.5, c, 1.045, 2, 2, 2.6, 1.3, 16), c * 12)
        ms = [root + 12, root + 18.5, root + 23.5]
        p.put('slide', swarm(ms, [m + (.5 if c % 2 else -.75) for m in ms], 11, c, 'bow', 3, 3), c * 12 + 1)
    return p


# ============================================================ 6. Turn planning (new). Time has stopped: the upper chord never changes, only the floor moves.
TP = [(0, 65, 6), (6, 66, 6), (12, 72, 20)]
TP2 = [(0, 65, 6), (6, 66, 6), (12, 70, 20)]
TPF, TPR = [58, 61, 65, 72], [46, 42, 39, 41]


def plan_cold():
    """72 BPM in sevens: a held breath. Soft ticks, one frozen chord, a piano that asks one question."""
    p = Piece(72, 56, 'B-flat minor over a moving floor', 'Everything hangs still while you think: one held chord, a quiet clock and a piano that asks a question.')
    p.stem('chord', -27, 'void', .6); p.stem('tick', -28, 'room', .4); p.stem('sub', -23); p.stem('piano', -20, 'void', .6, lead=True)
    for i in range(4):
        for j, m in enumerate(TPF):
            p.put('chord', glass(m, 14.5 * p.beat, 20 + j, 2.5, 3.0), i * 14, .7 if j < 3 else .4)
        r = TPR[i] - (12 if TPR[i] > 41 else 0)
        n = int(1.3 * SR)
        p.hits('sub', (np.sin(2 * np.pi * S.hz(r) * np.arange(n) / SR) * env(n, .03, 1.1)).astype(np.float32) + .15 * S.lp(S.mono_saw(r + 12, 1.3, i), 300)[:n] * env(n, .03, 1.1), [i * 14 + o for o in (0, 7, 10.5)], [1, .7, .4])
    tk = S.lp(S.tick(.08, 1500, 3), 3200)
    p.hits('tick', tk, [b for b in range(56) if b % 14 not in (5, 12, 13)], [1, .45, .6, .4, .7, .4, .5], -.2)
    p.play('piano', stretch([TP, TP2], [2, 30], .25), lambda m, d, v, i: F.piano([m], d + 2.5, .8, i, bright=.6))
    p.play('piano', [(46, 41, 6, .6)], lambda m, d, v, i: F.piano([m, m + 12], d + 2, v, 9, bright=.5))
    return p


def plan_line():
    """96 BPM: muted low strings in 3+3+2, a dark sequencer in threes, soft drums. Five bars to a chord, so it does not square off."""
    p = Piece(96, 80, 'B-flat minor over a moving floor', 'The war room: a low string pulse and a dark sequencer count while officers wait for your order.')
    p.stem('pulse', -19, 'room', .25, hp=70); p.stem('seq', -23, 'hall', .4, echo=(.75, .4, .3), auto=[(0, -4), (30, 1), (50, 3), (68, -3), (80, -4)])
    p.stem('drum', -25, 'hall', .35, hp=55); p.stem('horn', -19, 'nave', .5, lead=True); p.stem('sub', -26); p.stem('bed', -26, 'nave', .4)
    for i in range(4):
        r = TPR[i]
        for bar in range(5):
            b = i * 20 + bar * 4
            for o, v in ((0, 1), (1.5, .8), (3, .85), (3.5, .4)) if bar % 2 == 0 else ((0, 1), (1.5, .8), (2.5, .35), (3, .85)):
                p.put('pulse', F.strings(r, .16, v, b + int(o * 2), .005), b + o, 1, -.15)
                p.put('pulse', S.cello(r + 12, .14, b + int(o * 4), .8, .01), b + o, .5 * v, .2)
            for o, v in ((0, 1), (3, .5)) + (((3.5, .35),) if bar == 4 else ()):
                p.put('drum', S.lp(S.taiko(.9, 52, 7), 700), b + o, v)
            p.put('drum', S.lp(S.snare(.1, 260, .6, 3, 3500), 3000), b + 2, .22, .3)
        for s in range(80):
            if s % 16 not in (7, 15):
                p.put('seq', S.lp(T.pluck(p, TPF[(s * 1) % 3] + (12 if s % 5 == 4 else 0) - 0, .2, .9 if s % 3 == 0 else .5, s, .2), 1500), i * 20 + s / 4, 1, .4 * np.sin(s * .9))
        p.put('sub', T.sub_note(p, r - (12 if r > 41 else 0), 19), i * 20, .9)
        p.put('bed', F.brass_pad([m - 12 for m in TPF[:3]], 19.5 * p.beat, 1, i, 500), i * 20)
    p.play('horn', stretch([TP, TP2], [8, 48], .25, -12), v_horn(.7, .3, 1.4))
    return p


def plan_aberrant():
    """60 BPM on paper: three clocks tick 41, 48 and 55 times in one loop and agree only at its start. A chord that nobody breathes for."""
    p = Piece(60, 48, 'A cluster round F, a quarter tone wide', 'Time has stopped, but not for them: three clocks disagree about how long you have been thinking.')
    p.stem('clocks', -27, 'hall', .4); p.stem('hold', -24, 'nave', .4); p.stem('sub', -26); p.stem('motif', -19, 'nave', .5, lead=True); p.stem('rise', -34, 'hall', .3)
    for n, m, pan, v in ((41, 89, -.7, .7), (48, 84.5, 0, 1), (55, 94.5, .7, .55)):
        tk = S.mix(bell(m, .35, n, hard=.8), S.lp(S.tick(.08, 1700, n), 3500) * .5)
        for k in range(n):
            p.put('clocks', tk * v, k * 48 / n, 1 if k % 5 else 1.3, pan)
    for i in range(4):
        up = [(53, 53), (53.5, 53.3 + .4 * (i % 2)), (54, 54), (60, 60.5 - .5 * (i % 2)), (65, 65), (65.5, 65.2)]
        p.put('hold', swarm([a for a, _ in up], [b for _, b in up], 13, i, 'voice', 2.0, 2.0), i * 12 - .5)
        f = S.hz((29, 27.5, 30, 28)[i])
        p.put('sub', pressure(f, f + (.7, 1.1, .5, 1.6)[i], 10.5, 2, 1.5), i * 12)
    for cell, b in ((TP, 5), (TP2, 29)):
        ev = stretch([cell], [b], .25)
        p.play('motif', ev, lambda m, d, v, i: S.mix(bell(m, 5, i, (1, 2.01, 3.02, 4.3), 1.2, .7), swell_in(spectral(m, min(d, 2.5), i, 1.03, .1, .1, 2.0, 1.2, 10)) * .5))
    p.put('rise', shepard_ring(p, False, 1), 0)
    return p


# ============================================================ 7. Fleet battle (new, combat). Two knocks and a leap: G minor, bass G C A-flat D.
FB = [[(0, 67, 6), (6, 67, 2), (8, 75, 8), (16, 74, 8), (24, 70, 8)], [(0, 67, 6), (6, 67, 2), (8, 77, 8), (16, 75, 8), (24, 72, 8)],
      [(0, 68, 6), (6, 68, 2), (8, 75, 12), (20, 77, 4), (24, 72, 8)], [(0, 69, 6), (6, 69, 2), (8, 78, 8), (16, 75, 4), (20, 74, 12)]]
FBH = [(31, [55, 58, 62, 67]), (36, [55, 60, 63, 67]), (32, [56, 60, 63, 68]), (38, [54, 57, 62, 69])]


def fleet_cold():
    """132 BPM synthwave seen from outside, then from inside: muffled through the hull, then the hatch opens."""
    p = Piece(132, 128, 'G minor', 'You hear the battle through your own hull, dull and far; then the hatch opens and it is all around you.', '', True)
    p.stem('far', -14, lp=170, hp=35); p.stem('kick', -12); p.stem('snare', -16, 'room', .3); p.stem('tops', -25, 'dry', .2)
    p.stem('arp', -25, 'room', .2, echo=(.75, .4, .3)); p.stem('bass', -15.5, duck=.75); p.stem('sub', -15, duck=.6)
    p.stem('lead', -16, 'hall', .35, lead=True, echo=(.75, .35, .2))
    full = [32, 48, 64, 80, 112]
    ks = S.kick(1.15, .4, 47, .7, 2.2)
    for c in range(8):
        b, (root, notes) = c * 16, FBH[c % 4]
        r = root
        if b in full:
            for bar in range(b, b + 16, 4):
                p.kick('kick', ks, [bar, bar + 1, bar + 2, bar + 3]); p.hits('snare', F.dnb_snare(4, 200, 6500), [bar + 1, bar + 3])
                for s, v in GHOST:
                    p.put('tops', S.snare(.09, 280, .8, 20 + s, 7500), bar + s / 4, v * .8, .3 * np.sin(s))
                p.hits('tops', S.hat(.16, 4, 8000, .5), [bar + q + .5 for q in range(4)], .8, .2)
            for s in range(64):
                if s % 4:
                    p.put('bass', T.bass_note(p, r + 12 + (12 if s % 8 == 6 else 0), .22, .9 if s % 2 == 0 else .7, s, 600, 2400, 2.3), b + s / 4)
            for q in range(16):
                p.put('sub', T.sub_note(p, r, .9), b + q)
        elif c < 2:
            p.kick('far', ks, [b + q for q in range(16) if q % 4 != 3]); p.hits('far', S.taiko(1.2, 44, 3), [b + 6.5, b + 14.5], 1.2)
        else:
            p.put('sub', T.sub_note(p, r, 15), b, .9)
        for s in range(64):
            if c != 6:
                p.put('arp', T.pluck(p, notes[(0, 2, 1, 3, 2, 1)[s % 6]] + 12, .2, .9 if s % 4 == 0 else .5, s, .2), b + s / 4, .6 if c < 2 else 1, .5 * np.sin(s * .8))
    roll(p, 'snare', 124, 4, .15, .9)
    ev = [e for q in range(2) for e in stretch(FB, [q * 64 + c * 16 for c in range(4)], .5)]
    p.play('lead', ev, lambda m, d, v, i: saw_lead(m, d, i))
    p.glue, p.drive = .35, .6
    return p


def fleet_line():
    """144 BPM in 12/8: a gallop. War drums, muted guitars-like power chords, brass; the second pass adds choir and high brass."""
    p = Piece(144, 128, 'G minor', 'The line of battle charges: galloping drums and strings, a brass war call, and a choir when the big guns arrive.', '', True)
    p.stem('kick', -12); p.stem('drum', -13.5, 'hall', .3); p.stem('snare', -16, 'hall', .3); p.stem('gallop', -19, 'room', .2, duck=.35)
    p.stem('chug', -21, duck=.4); p.stem('sub', -15, duck=.6); p.stem('theme', -13, 'hall', .4, lead=True); p.stem('choir', -21, 'nave', .5); p.stem('hats', -29)
    T3 = 1 / 3
    ks = S.kick(1.2, .36, 47, .8, 2.4)
    for b in range(0, 128, 4):
        last, thin = b % 64 == 60, b < 32  # the first two phrases ride at half weight; the line closes up at the third
        p.kick('kick', ks, [b, b + 2] if thin else [b, b + 2 * T3, b + 2, b + 2 + 2 * T3] if not last else [b, b + 1, b + 2])
        if not last:
            p.hits('snare', F.dnb_snare(4, 185, 5200), [b + 2] if thin else [b + 1, b + 3])
        p.hits('drum', S.taiko(1.3, 44, 8), [b] if b % 8 == 0 else [b, b + 2 + T3]); p.hits('drum', S.taiko(.7, 62, 5), [b + 3, b + 3 + T3, b + 3 + 2 * T3], [.5, .6, .8], .3)
        p.hits('hats', S.hat(.05, 5, 9000, .4), [b + k * T3 for k in range(12) if not last or k < 7], [.9, .35, .6], -.2)
    p.hits('drum', S.taiko(.8, 55, 6), [60 + k * T3 for k in range(9)] + [124 + k * T3 for k in range(9)], 1.0)
    for c in range(8):
        b, (root, notes) = c * 16, FBH[c % 4]
        for k in range(48):
            if (b + k * T3) % 64 >= 63:
                break
            if k % 3 != 1 or k % 12 > 8:
                p.put('gallop', F.strings(root + 12 + (12 if k % 12 in (5, 11) else 0), .09, .95 if k % 3 == 0 else .65, b + k, .004), b + k * T3, 1, .2 * (-1) ** k)
            if k % 6 in (0, 2, 3) and c > 1:
                p.put('chug', F.power_chord(root + (12 if root < 36 else 0), .12, 1, k, True), b + k * T3)
        for q in range(16):
            p.put('sub', T.sub_note(p, root, .85), b + q)
        ev = stretch([FB[c % 4]], [b], .5)
        p.play('theme', moved(ev, -12), v_brass(1.5, .03))
        if c >= 4:
            p.play('theme', moved(ev, 0, .6), lambda m, d, v, i: F.synth_brass(m, d, v, 30 + i, 1.8))
            p.put('choir', F.choir_chord([notes[0], notes[2], notes[3]], 15 * p.beat, 'ah', c, 5, .2, .8, 'd')[0], b)
        else:
            p.play('theme', moved(ev, -24, .6), v_brass(.8, .03))
    p.drive, p.glue = .8, .4
    return p


def fleet_aberrant():
    """174 BPM. Phrases of 15 beats: just when the drums feel safe, the last beat is missing. Growling bass; everything freezes once."""
    p = Piece(174, 120, 'G minor with a bass that will not hold still', 'Their fleet does not keep formation: every phrase loses a beat, and once in the middle the whole fight freezes.', '', True)
    p.stem('kick', -11.5); p.stem('snare', -14.5, 'room', .25); p.stem('tops', -25, 'dry', .2); p.stem('growl', -16, duck=.6); p.stem('sub', -15, duck=.6)
    p.stem('theme', -15, 'hall', .35, lead=True); p.stem('voices', -26, 'nave', .5); p.stem('freeze', -20, 'void', .4)
    for c in range(8):
        b, (root, notes) = c * 15, FBH[c % 4]
        frozen = c == 3
        r = root
        breakbeat(p, [b, b + 4] if frozen else [b, b + 4, b + 8], ((0, 10, 11), (0, 3, 10), (0, 10)))
        if not frozen:
            p.kick('kick', S.kick(**KICK), [b + 12, b + 13.5]); p.hits('snare', F.dnb_snare(2, 210, 7000), [b + 13, b + 14.25, b + 14.5, b + 14.75], [1, .5, .65, .8])
        for s, ln in ((0, 3), (3, 3), (6, 2), (8, 4), (12, 2), (14, 2)):
            for bar in range(2 if frozen else 4):
                if bar * 16 + s < 60:
                    m = r + 12 + (.5 if (s + bar) % 5 == 4 else 0) + (6 if s == 14 and bar == 1 else 0)
                    p.put('growl', F.growl(m, ln / 4 * p.beat * .93, (1.0 + (s + bar) % 3) / (ln / 4 * p.beat), 1, s + bar, 300, 1300), b + bar * 4 + s / 4)
        for o, d in ((0, 2.4), (2.5, 1.4), (4, 2.4), (6.5, 1.4)) + (() if frozen else ((8, 2.4), (10.5, 1.4), (12, 2.8))):
            p.put('sub', T.sub_note(p, r, d), b + o)
        ev = [(bb, m, min(d, b + 14.8 - bb), v) for bb, m, d, v in stretch([FB[c % 4]], [b], 15 / 32)]
        if frozen:
            ev = ev[:3]
        p.play('theme', moved(ev, -12), lambda m, d, v, i: S.mix(spectral([m, m, m - .15], d, c * 9 + i, 1.0, .02, .25, 1.3, .5, 22), creature([m, m], d, i, 4, .3, .2, .9, .02, .2) * .5))
        p.play('theme', moved(ev, 0, .4), lambda m, d, v, i: spectral(m, d, i, 1.05, .02, .3, 1.8, .9, 12) * v)
        ms = [m for m in notes[:3]]
        if c >= 4:
            p.put('voices', swarm(ms + [m + .5 for m in ms], [m - 1 for m in ms] + [m + 1.5 for m in ms], 14.5 * p.beat, c, 'voice', .5, .8), b)
    fz = [57, 57.5, 62, 62.5, 66, 66.5]
    p.put('freeze', swarm(fz, fz, 7 * p.beat, 5, 'bow', .01, .05), 53)
    p.cuts = [(59.3, 60, -70)]
    p.drive, p.glue = .7, .4
    return p


# ============================================================ 8. Xenoform (new). No melody and no home note. Times are seconds.
def xeno_cold():
    """Almost nothing, three times, each time closer. Then it stops."""
    p = Piece(60, 54, 'None (beating pairs, no home note)', 'Nothing is there; then something calls from far away; then it calls from right behind you, and stops.')
    closer = [(0, -9), (15, -9), (16, -5), (34, -4), (35, 0), (50, 2), (51, 2), (54, -9)]
    p.stem('press', -20, auto=closer); p.stem('high', -32, 'hall', .4, auto=closer); p.stem('far', -26, 'void', 1.3, lp=900); p.stem('mid', -20, 'nave', .6, lp=2200); p.stem('near', -13, 'room', .2)
    p.stem('knock', -20, 'void', .5)
    p.put('press', pressure(37.0, 39.3, 13, 5, .5), 1); p.put('press', pressure(41.3, 42.6, 15, 4, .5), 17.5); p.put('press', pressure(35.2, 38.9, 13.5, 6, .3), 36.3)
    rng = RNG(3)
    for a, d, base in ((5, 9.2, 93.4), (20, 13, 94.1), (40, 10, 92.7)):  # a thin cluster near 1.8 kHz, at the edge of hearing, closing in
        ms = base + rng.uniform(-.7, .7, 7)
        n = int(d * SR)
        t = np.arange(n) / SR
        x = sum(np.sin(2 * np.pi * np.cumsum(S.hz(m + (base - m) * (t / d) ** 2)) / SR + rng.random() * 6) for m in ms).astype(np.float32)
        p.put('high', x * np.linspace(0, 1, n).astype(np.float32) ** 1.6 * env(n, 1, .02), a)
    call = np.array([0, 3.5, 3.6, 3.4, 1.0, -5.2])
    p.put('far', creature(57.4 + call, 3.4, 1, 1.2, .3, .15, 1.0, .5, .8), 8.5)
    p.put('mid', creature(51.1 + call, 4.2, 2, 1.6, .5, .3, 1.2, .4, .8), 23.5, 1, -.4); p.put('mid', creature(55.6 + call * .8, 3.0, 3, 1.4, .4, .3, 1.1, .4, .6), 28.8, .6, .5)
    p.put('near', creature(39.3 + call * .6, 5.0, 4, 2.2, .9, .4, 1.5, .05, .4), 40.5); p.put('near', creature(np.linspace(38.2, 45.7, 8), 3.4, 5, 7, 1.0, .5, 1.3, 1.5, .02), 46.6, 1.2)
    p.put('near', swarm([38 + .55 * k for k in range(9)], [44 + 1.3 * k for k in range(9)], 3.4, 8, 'bow', 2.2, .02), 46.6, .8)
    p.hits('knock', S.lp(S.taiko(1.2, 41, 3), 300), [12.2, 12.9, 31.0, 31.55, 32.4], [.5, .8, .6, .7, 1])
    p.cuts = [(14.0, 17.2, -75), (33.4, 36.1, -75), (50.0, 53.6, -75)]
    return p


def xeno_line():
    """Mass. Metal horns whose overtones are stretched apart, each blow sooner than the last, until the hull gives way."""
    p = Piece(60, 50, 'None (stretched spectra, clusters of quarter tones)', 'Something the size of a moon turns to face you, and every breath it takes comes sooner than the last.')
    near = [(0, -10), (14, -7), (27, -3), (35.5, 1), (39, -4), (49.9, -10)]
    p.stem('horn', -12, 'hall', .35, auto=near); p.stem('hull', -17, 'nave', .4, auto=near); p.stem('grind', -19, 'hall', .3, auto=[(0, -30), (17, -24), (36, 5), (36.2, -30), (50, -30)])
    p.stem('press', -22, auto=near); p.stem('left', -26, 'void', .8)
    at = [0.2, 7.2, 13.2, 18.3, 22.6, 26.2, 29.2, 31.6, 33.4, 34.6, 35.3]
    for i, b in enumerate(at):
        d = min(3.4, (at[i + 1] - b) * .6 if i < 10 else .6)
        base = 30 + (i * 1.7) % 4.1 + (i > 6) * 2
        x = sum(spectral([base + q + .8, base + q, base + q - .4, base + q - 1.6 - .1 * i], d, i * 7 + j, 1.06 + .012 * j, .06, min(.9, d * .5), 1.5, .45, 20)
                for j, q in enumerate((0, .55, 1.5, 6.3, 7.1)))
        p.put('horn', x, b, .75 + .05 * min(i, 8))
        p.put('hull', bell(26.5 + (i * 5) % 7, 5, i, hard=1.05), b + (.0 if i > 5 else d * 1.25), .6 + .04 * i, .5 * (-1) ** i)
    p.put('grind', swarm([33 + .7 * k for k in range(10)], [47 + 1.45 * k for k in range(10)], 19.2, 4, 'bow', 3, .05), 17)
    p.put('press', pressure(33.5, 36.2, 34, 4, .2), 1.2); p.put('press', pressure(38.7, 39.6, 6, 3, .3), 40.5)
    p.put('left', swarm([74.3, 74.75, 75.6], [73.1, 73.9, 73.5], 7, 6, 'voice', 2.5, 1.5), 39.3)
    p.put('hull', bell(38.4, 7, 77, sag=2.5), 39.0, .35)
    p.cuts = [(36.0, 39.0, -75), (47.6, 49.9, -75)]
    return p


def xeno_aberrant():
    """The swarm. One note splits into sixteen that crawl apart; they talk; something clicks faster and faster."""
    p = Piece(60, 46, 'None (one pitch between the keys that splits and closes again)', 'One voice becomes sixteen, and they crawl over each other, whisper about you and tighten again into one.')
    crawl = [(0, -12), (8, -7), (17.9, 1), (19, 3), (31, 3), (33, -6), (46, -12)]
    p.stem('swarm', -16, 'nave', .35, auto=crawl); p.stem('talk', -20, 'room', .4); p.stem('bones', -20, 'room', .35); p.stem('press', -23, auto=crawl); p.stem('scrape', -23, 'hall', .4)
    rng = RNG(21)
    uni = np.full(16, 57.35)
    wide = np.linspace(45.2, 74.6, 16) + rng.uniform(-.4, .4, 16)
    low_ = np.linspace(38.3, 47.9, 16) + rng.uniform(-.3, .3, 16)
    p.put('swarm', swarm(uni, wide, 18, 1, 'voice', .8, .1, .35), 0)
    p.put('swarm', swarm(wide + 5.5, low_, 11.8, 2, 'voice', .02, .1, .3), 19.2, 1.1)
    p.put('swarm', swarm(rng.permutation(wide) - 3.3, uni, 12.6, 3, 'voice', 1.5, .8, .3), 33, .9)
    for i, (b, d, m, sz) in enumerate(((7.0, 2.6, 50.3, 1.0), (9.8, 3.1, 44.7, 1.3), (13.0, 4.8, 53.8, .8), (13.6, 4.2, 41.6, 1.5), (20.3, 4.4, 47.2, 1.1), (23.9, 6.9, 39.4, 1.6), (25.6, 5.2, 55.1, .75))):
        x = creature(m + rng.uniform(-3, 3, 9), d, 30 + i, 8.5, .6, .35, sz, .3, .2)
        p.put('talk', (x[:, ::-1] if i % 2 else x) * np.array([[1.], [.35]] if i % 2 else [[.35], [1.]], np.float32), b)
    b, gap, k = 19.4, .62, 0
    while b < 30.9:  # clicks that accelerate without end, then stop
        p.put('bones', S.mix(bell(68.3 + 2.7 * (k % 4), .16, k), S.hp(S.tick(.05, 1900 + 170 * (k % 5), k), 900) * .7), b, .4 + .6 * (b - 19.4) / 11.5, .8 * np.sin(k * 1.9))
        b, gap, k = b + gap, max(.045, gap * .955), k + 1
    p.put('press', pressure(34.4, 37.3, 13, 6, .1), 4.8); p.put('press', pressure(43.0, 46.7, 11.7, .02, .1), 19.2); p.put('press', pressure(36.1, 37.2, 10, 3, 2.5), 33.5)
    p.put('scrape', spectral(np.linspace(88.2, 79.6, 6) + rng.uniform(-1, 1, 6), 5.0, 3, 1.13, 2.5, .05, 1.6, .5, 8), 13); p.put('scrape', spectral([60.2, 84.7, 83.1], 11.6, 4, 1.11, 6, .05, 2.0, .6, 9), 19.3)
    p.cuts = [(18.0, 19.2, -75), (31.0, 33.0, -75)]
    return p


CUES = {
    'perihelion': ('Perihelion', perihelion_cold, perihelion_line, perihelion_aberrant),
    'the-long-fall': ('The Long Fall', fall_cold, fall_line, fall_aberrant),
    'no-more-beyond': ('No More Beyond', beyond_cold, beyond_line, beyond_aberrant),
    'syzygy': ('Syzygy', syzygy_cold, syzygy_line, syzygy_aberrant),
    'exploration': ('Exploration', explore_cold, explore_line, explore_aberrant),
    'turn-planning': ('Turn Planning', plan_cold, plan_line, plan_aberrant),
    'fleet-battle': ('Fleet Battle', fleet_cold, fleet_line, fleet_aberrant),
    'xenoform': ('Xenoform', xeno_cold, xeno_line, xeno_aberrant),
}
DIRECTIONS = ('cold-frontier', 'line-of-battle', 'the-aberrant')
NAMES = [f'{c}.{d}' for c in CUES for d in DIRECTIONS]


# ============================================================ measure, encode, run
BANDS = {'sub': (20, 60), 'bass': (60, 250), 'lowmid': (250, 1000), 'mid': (1000, 4000), 'high': (4000, 11000)}  # as mixcheck.py


def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).T


def measure(x):
    m = x.mean(axis=0)
    spec, f = np.abs(np.fft.rfft(m * np.hanning(len(m)))) ** 2, np.fft.rfftfreq(len(m), 1 / SR)
    b = {k: 10 * np.log10(spec[(f >= lo) & (f < hi)].mean() + 1e-20) for k, (lo, hi) in BANDS.items()}
    fr = np.lib.stride_tricks.sliding_window_view(m, 2048)[::512] * np.hanning(2048)
    mag = np.log1p(200 * np.abs(np.fft.rfft(fr, axis=1)))
    flux = np.maximum(0, np.diff(mag, axis=0)).mean(axis=1)
    pk = (flux[1:-1] > flux[:-2]) & (flux[1:-1] >= flux[2:]) & (flux[1:-1] > uniform_filter1d(flux, 43)[1:-1] * 1.35 + .012)
    rms = np.sqrt((x ** 2).mean())
    env50 = 20 * np.log10(np.sqrt((x[:, :x.shape[1] // 2205 * 2205] ** 2).mean(axis=0).reshape(-1, 2205).mean(axis=1)) + 1e-7)
    return dict(lufs=round(lufs(x), 1), tp=round(float(20 * np.log10(peaks4(x).max())), 2), clipped=int((np.abs(x) >= 1).sum()), dc=float(f'{np.abs(x.mean(axis=1)).max():.1e}'),
                seam=round(float(np.abs(x[:, 0] - x[:, -1]).max() / np.percentile(np.abs(np.diff(x)), 99.9)), 2),
                bands={k: round(float(v - b['mid']), 1) for k, v in b.items()}, crest=round(float(20 * np.log10(np.abs(x).max() / rms)), 1),
                centroid=int((spec * f).sum() / spec.sum()), onsets=round(float(pk.sum() / (len(m) / SR)), 2),
                range_db=round(float(np.percentile(env50, 95) - np.percentile(env50, 10)), 1), silent_s=round(float((env50 < -60).sum() * .05), 1))


def render_one(name, out, stems):
    cue, direction = name.split('.')
    title, *fns = CUES[cue]
    np.random.seed(zlib.crc32(name.encode()))
    p = fns[DIRECTIONS.index(direction)]()
    mix, info, st = p.render()
    path = Path(out) / 'music' / f'{name}.mp3'
    path.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '128k',
                    '-metadata', f'title={title} ({direction})', str(path)], input=mix.T.astype('<f4').tobytes(), check=True)
    if stems:
        import soundfile
        Path(stems).mkdir(parents=True, exist_ok=True)
        for k, x in st.items():
            soundfile.write(Path(stems) / f'{name}.{k}.flac', np.clip(x.T * .5, -1, 1), SR)
    y = decode(path)
    row = dict(cue=cue, title=title, direction=direction, file=f'music/{name}.mp3', bpm=p.bpm, key=p.key, seconds=round(p.loop_n / SR, 2), combat=p.combat, idea=p.idea, carries=p.carries)
    return row, dict(piece=name, bpm=p.bpm, seconds=row['seconds'], extra_samples=y.shape[1] - p.loop_n, stems=len(st), **info, **measure(y))


def originality():
    """Compares each new theme with every theme in the repo (interval runs and rhythm). It covers repo themes only."""
    import originality as O
    refs = {}
    for song, fn in T.originality_lines().items():
        for k, v in fn().items():
            refs[f'{song}/{k}'] = [(int(round(b * 4)), int(m)) for b, m, *_ in v]
    refs['the-long-fall/motif'] = [(i * 32 + s, m) for i, c in enumerate(LFM) for s, m, _ in c]
    refs['no-more-beyond/motif'] = [(i * 32 + s, m) for i, c in enumerate((NM, NM2)) for s, m, _ in c]
    bad = False
    steps = lambda ev: [y - x for (_, x), (_, y) in zip(sorted(ev), sorted(ev)[1:])]
    for name, cells in (('exploration', EX), ('turn-planning', [TP, TP2]), ('fleet-battle', FB)):
        ev = [(i * 32 + s, m) for i, c in enumerate(cells) for s, m, _ in c]
        run, where = max((O.longest_common_run(steps(ev), steps(ref)), k) for k, ref in refs.items())  # whole lines, across bar groups
        both = max(max(r['both'] for r in O.compare(ev, ref)) for ref in refs.values() if O.windows(ref))
        rng = RNG(1)  # chance level: the same number of notes from a random walk in a minor scale
        scale = [57 + 12 * o + q for o in range(3) for q in (0, 2, 3, 5, 7, 8, 10)]
        rand = []
        for _ in range(100):
            w = np.clip(np.cumsum(rng.integers(-3, 4, len(ev))) + 10, 0, 20)
            rand.append(max(O.longest_common_run(list(np.diff([scale[k] for k in w])), steps(ref)) for ref in refs.values()))
        fail = run >= 6 or both >= 4
        bad |= fail
        print(f'{name}: {len(ev)} notes against {len(refs)} repo lines | longest shared interval run {run} ({where}); random lines: median {np.median(rand):.0f}, 95th {np.percentile(rand, 95):.0f} | '
              f'pitch and rhythm together {both} | {"FAIL" if fail else "PASS"}')
    print('xenoform: no melody, not applicable')
    return bad


def main():
    a = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    a.add_argument('--only', default='', help='comma-separated cues, directions or cue.direction names')
    a.add_argument('--out', default=str(ROOT / '.venv' / 'westerlund'))
    a.add_argument('--jobs', type=int, default=1)
    a.add_argument('--stems', default='', help='also write each stem as FLAC to this folder')
    a.add_argument('--check', action='store_true', help='melody originality check only')
    a = a.parse_args()
    if a.check:
        sys.exit(1 if originality() else 0)
    want = [w for w in a.only.split(',') if w]
    names = [n for n in NAMES if not want or any(w == n or w in n.split('.') for w in want)]
    if not names:
        a_names = ', '.join(NAMES)
        sys.exit(f'No piece matches {a.only!r}. Pieces: {a_names}')
    S.kick(), S.brass(40, .1), S.pulse_lead(60, .1)  # compile the numba cache once before the workers start
    with ProcessPoolExecutor(max(1, a.jobs)) as ex:
        jobs = [ex.submit(render_one, n, a.out, a.stems) for n in names]
        done = []
        for j in jobs:
            row, m = j.result()
            done.append((row, m))
            print(json.dumps(m), flush=True)
    for fname, new, key in (('music.json', [r for r, _ in done], lambda r: f"{r['cue']}.{r['direction']}"), ('music-measure.json', [m for _, m in done], lambda r: r['piece'])):
        path = Path(a.out) / fname
        old = {key(r): r for r in json.loads(path.read_text())} if path.exists() else {}
        old.update({key(r): r for r in new})
        path.write_text(json.dumps([old[n] for n in NAMES if n in old], indent=1, ensure_ascii=False) + '\n')


if __name__ == '__main__':
    main()
