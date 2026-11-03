"""Claude's offline synthesis toolkit for No More Beyond stems (numpy + numba).

Original sound design only: band-limited oscillators, a TPT state-variable filter with per-sample cutoff,
synthesized drums, ducking, delay and convolution reverb. Everything renders at 44.1 kHz float32.
Stems are rendered as complete loops with their tails wrapped back to the start, then cut into sections,
so sample-exact section playback is seamless.
"""
import numpy as np
from numba import njit
from scipy.signal import fftconvolve, butter, sosfilt

SR = 44100
RNG = np.random.default_rng


def hz(m):
    return 440.0 * 2.0 ** ((np.asarray(m, dtype=np.float64) - 69.0) / 12.0)


# ---------- oscillators ----------
@njit(cache=True)
def _blep(t, dt):
    if t < dt:
        t /= dt
        return t + t - t * t - 1.0
    if t > 1.0 - dt:
        t = (t - 1.0) / dt
        return t * t + t + t + 1.0
    return 0.0


@njit(cache=True)
def saw_osc(freq, phase0):
    """Band-limited (polyBLEP) saw; freq is a per-sample array in Hz."""
    n = freq.shape[0]
    out = np.empty(n, np.float32)
    ph = phase0
    for i in range(n):
        dt = freq[i] / 44100.0
        out[i] = 2.0 * ph - 1.0 - _blep(ph, dt)
        ph += dt
        if ph >= 1.0:
            ph -= 1.0
    return out


@njit(cache=True)
def pulse_osc(freq, width, phase0):
    n = freq.shape[0]
    out = np.empty(n, np.float32)
    ph = phase0
    for i in range(n):
        dt = freq[i] / 44100.0
        v = 1.0 if ph < width else -1.0
        v += _blep(ph, dt)
        p2 = ph - width
        if p2 < 0.0:
            p2 += 1.0
        v -= _blep(p2, dt)
        out[i] = v
        ph += dt
        if ph >= 1.0:
            ph -= 1.0
    return out


@njit(cache=True)
def sine_osc(freq, phase0):
    n = freq.shape[0]
    out = np.empty(n, np.float32)
    ph = phase0
    for i in range(n):
        out[i] = np.sin(2.0 * np.pi * ph)
        ph += freq[i] / 44100.0
        if ph >= 1.0:
            ph -= 1.0
    return out


# ---------- filters ----------
@njit(cache=True)
def svf(x, cutoff, q, mode):
    """Zavalishin TPT state-variable filter. mode 0 low, 1 band, 2 high. cutoff per sample (Hz)."""
    n = x.shape[0]
    out = np.empty(n, np.float32)
    ic1 = 0.0
    ic2 = 0.0
    k = 1.0 / q
    for i in range(n):
        c = cutoff[i]
        if c > 18000.0:
            c = 18000.0
        if c < 20.0:
            c = 20.0
        g = np.tan(np.pi * c / 44100.0)
        a1 = 1.0 / (1.0 + g * (g + k))
        a2 = g * a1
        a3 = g * a2
        v3 = x[i] - ic2
        v1 = a1 * ic1 + a2 * v3
        v2 = ic2 + a2 * ic1 + a3 * v3
        ic1 = 2.0 * v1 - ic1
        ic2 = 2.0 * v2 - ic2
        if mode == 0:
            out[i] = v2
        elif mode == 1:
            out[i] = v1
        else:
            out[i] = x[i] - k * v1 - v2
    return out


def lp(x, cutoff, q=0.707):
    return svf(np.ascontiguousarray(x, np.float32), _arr(cutoff, len(x)), q, 0)


def bp(x, cutoff, q=1.0):
    return svf(np.ascontiguousarray(x, np.float32), _arr(cutoff, len(x)), q, 1)


def hp(x, cutoff, q=0.707):
    return svf(np.ascontiguousarray(x, np.float32), _arr(cutoff, len(x)), q, 2)


def _arr(v, n):
    if np.isscalar(v):
        return np.full(n, float(v), np.float64)
    return np.ascontiguousarray(v, np.float64)


def hp_static(x, f, order=2):
    sos = butter(order, f, 'highpass', fs=SR, output='sos')
    return sosfilt(sos, x, axis=-1).astype(np.float32)


def lp_static(x, f, order=2):
    sos = butter(order, f, 'lowpass', fs=SR, output='sos')
    return sosfilt(sos, x, axis=-1).astype(np.float32)


# ---------- envelopes ----------
def adsr(n, a=0.005, d=0.1, s=0.7, r=0.1, gate=None):
    """n samples total; gate = held seconds (defaults to n - release)."""
    t = np.arange(n) / SR
    gate = (n / SR - r) if gate is None else gate
    env = np.where(t < a, t / max(a, 1e-5), s + (1 - s) * np.exp(-(t - a) / max(d, 1e-5)))
    rel = t > gate
    if rel.any():
        g = env[np.argmax(rel)] if rel.argmax() > 0 else env[0]
        env = np.where(rel, g * np.exp(-(t - gate) / max(r / 4, 1e-5)), env)
    return env.astype(np.float32)


def expdec(n, tau):
    return np.exp(-np.arange(n) / SR / tau).astype(np.float32)


# ---------- voices ----------
def supersaw(midi, dur, voices=7, detune=0.16, seed=0, glide_from=None, glide=0.0, vib=0.0):
    """Stereo detuned saw stack. Returns (2, n)."""
    n = int(dur * SR)
    rng = RNG(seed)
    f = np.full(n, hz(midi))
    if glide_from is not None and glide > 0:
        g = int(min(glide, dur) * SR)
        f[:g] = hz(glide_from) * (hz(midi) / hz(glide_from)) ** (np.arange(g) / g)
    if vib:
        t = np.arange(n) / SR
        f = f * (1 + vib * np.sin(2 * np.pi * 5.2 * t) * np.clip((t - 0.25) / 0.3, 0, 1))
    out = np.zeros((2, n), np.float32)
    offs = np.linspace(-1, 1, voices)
    for j, o in enumerate(offs):
        cents = o * detune * 100 * (1 + 0.15 * rng.standard_normal())
        s = saw_osc(f * 2 ** (cents / 1200), rng.random())
        pan = 0.5 + 0.45 * o
        amp = 1.0 if j == voices // 2 else 0.75
        out[0] += s * amp * np.sqrt(1 - pan)
        out[1] += s * amp * np.sqrt(pan)
    return out / voices * 1.6


def mono_saw(midi, dur, seed=0, sub=0.0, glide_from=None, glide=0.0, unison=2, detune=0.08):
    n = int(round(dur * SR))  # round: callers pass n/SR back in and expect n samples
    rng = RNG(seed)
    f = np.full(n, hz(midi))
    if glide_from is not None and glide > 0:
        g = int(min(glide, dur) * SR)
        f[:g] = hz(glide_from) * (hz(midi) / hz(glide_from)) ** (np.arange(g) / g)
    out = np.zeros(n, np.float32)
    for o in np.linspace(-1, 1, unison) if unison > 1 else [0.0]:
        out += saw_osc(f * 2 ** (o * detune * 100 / 1200), rng.random())
    out /= max(1, unison)
    if sub:
        out += sub * sine_osc(f / 2, 0.0)
    return out


def sat(x, drive=2.0):
    return (np.tanh(x * drive) / np.tanh(drive)).astype(np.float32)


def fold(x, amount=1.5):
    return np.sin(np.clip(x, -4, 4) * amount * np.pi / 2).astype(np.float32)


# ---------- drums ----------
def kick(punch=1.0, length=0.42, tone=46.0, click=0.6, drive=1.8, seed=1):
    n = int(length * SR)
    t = np.arange(n) / SR
    f = tone + (tone * 5.2) * np.exp(-t / 0.032) + 60 * np.exp(-t / 0.006)
    body = sine_osc(f, 0.0) * expdec(n, 0.19 * punch)
    rng = RNG(seed)
    cl = hp(rng.standard_normal(n).astype(np.float32), 3500) * expdec(n, 0.004) * click
    out = sat(body * 1.2 + cl, drive)
    return out * np.clip(1 - (t - (length - 0.03)) / 0.03, 0, 1)


def snare(length=0.32, tone=190.0, noise=1.0, seed=2, bright=6500):
    n = int(length * SR)
    t = np.arange(n) / SR
    rng = RNG(seed)
    body = sine_osc(np.full(n, tone) * (1 + 0.5 * np.exp(-t / 0.01)), 0.1) * expdec(n, 0.06)
    nz = bp(rng.standard_normal(n).astype(np.float32), bright, 0.8) * expdec(n, 0.11) * noise
    return sat(body * 0.8 + nz * 1.1, 1.4)


def clap(length=0.45, seed=3):
    n = int(length * SR)
    rng = RNG(seed)
    src = bp(rng.standard_normal(n).astype(np.float32), 1600, 1.2)
    env = np.zeros(n, np.float32)
    for k, d in enumerate([0.0, 0.009, 0.018, 0.027]):
        i = int(d * SR)
        env[i:] += expdec(n - i, 0.008 if k < 3 else 0.09) * (0.8 if k < 3 else 1.0)
    return sat(src * env * 1.4, 1.3)


def hat(length=0.06, seed=4, bright=9000, metal=0.4):
    n = int(length * SR)
    rng = RNG(seed)
    nz = rng.standard_normal(n).astype(np.float32)
    m = np.zeros(n, np.float32)
    for f in (317, 423, 552, 711, 863, 1051):
        m += pulse_osc(np.full(n, f * 2.3), 0.5, rng.random())
    x = hp(nz * (1 - metal) + m / 6 * metal, bright, 0.9)
    return x * expdec(n, length / 3.5)


def tom(midi=50, length=0.35, seed=5):
    n = int(length * SR)
    t = np.arange(n) / SR
    f = hz(midi) * (1 + 0.6 * np.exp(-t / 0.03))
    rng = RNG(seed)
    return sat(sine_osc(f, 0) * expdec(n, 0.14) + 0.2 * bp(rng.standard_normal(n).astype(np.float32), 900, 1) * expdec(n, 0.03), 1.5)


def crash(length=2.6, seed=6):
    n = int(length * SR)
    rng = RNG(seed)
    x = hp(rng.standard_normal((2, n)).astype(np.float32).reshape(-1), 5000).reshape(2, n)
    return x * expdec(n, 0.7) * 0.5


def riser(length, seed=7, start=300, end=9000):
    n = int(length * SR)
    rng = RNG(seed)
    f = start * (end / start) ** (np.arange(n) / n) ** 2
    x = np.stack([bp(rng.standard_normal(n).astype(np.float32), f, 2.5) for _ in range(2)])
    return x * (np.arange(n) / n) ** 1.6


def downlifter(length=1.6, seed=8):
    n = int(length * SR)
    x = riser(length, seed, 9000, 200)[:, ::-1].copy()
    return x * expdec(n, length / 3)


def impact(length=2.2, seed=9):
    n = int(length * SR)
    t = np.arange(n) / SR
    boom = sine_osc(32 + 70 * np.exp(-t / 0.08), 0) * expdec(n, 0.6)
    rng = RNG(seed)
    nz = lp(rng.standard_normal(n).astype(np.float32), 900 * np.exp(-t / 0.4) + 80) * expdec(n, 0.5)
    m = sat(boom + nz * 0.6, 1.6)
    return np.stack([m, m])


# ---------- effects ----------
def stereo(x, pan=0.0):
    if x.ndim == 2:
        return x
    a = (pan + 1) / 2
    return np.stack([x * np.sqrt(1 - a), x * np.sqrt(a)]).astype(np.float32)


def reverb_ir(seconds=2.4, damp=5000, seed=11, predelay=0.012):
    n = int(seconds * SR)
    rng = RNG(seed)
    ir = rng.standard_normal((2, n)).astype(np.float32) * expdec(n, seconds / 6.9)
    ir = np.stack([lp(ir[c], damp * np.exp(-np.arange(n) / n * 1.6) + 400) for c in range(2)])
    pd = int(predelay * SR)
    ir = np.pad(ir, ((0, 0), (pd, 0)))
    return ir / np.sqrt((ir ** 2).sum(axis=1, keepdims=True))


def reverb(x, mix=0.25, seconds=2.4, damp=5000, seed=11):
    x = stereo(x)
    ir = reverb_ir(seconds, damp, seed)
    wet = np.stack([fftconvolve(x[c], ir[c])[: x.shape[1]] for c in range(2)]).astype(np.float32)
    wet = hp_static(wet, 180)
    return x * (1 - mix * 0.5) + wet * mix


def delay(x, beat_s, time_beats=0.75, fb=0.38, mix=0.28, pingpong=True, damp=4500):
    x = stereo(x)
    d = int(beat_s * time_beats * SR)
    wet = np.zeros_like(x)
    tap = x.copy()
    g = 1.0
    for k in range(1, 7):
        g *= fb
        tap = np.stack([lp_static(tap[c], damp, 1) for c in range(2)])
        sh = np.zeros_like(x)
        sh[:, d * k:] = tap[:, : x.shape[1] - d * k]
        if pingpong and k % 2:
            sh = sh[::-1]
        wet += sh * g
    return x + wet * mix


def duck(n, kick_samples, depth=0.6, attack=0.004, release=0.17):
    """Sidechain gain curve: dips by depth at each kick, recovers over release."""
    env = np.ones(n, np.float32)
    seg = int(release * 4 * SR)
    t = np.arange(seg) / SR
    shape = 1 - depth * np.where(t < attack, t / attack, np.exp(-(t - attack) / release))
    for k in kick_samples:
        k = int(k)
        if k >= n:
            continue
        m = min(seg, n - k)
        env[k:k + m] = np.minimum(env[k:k + m], shape[:m])
    return env


def place(buf, sig, start):
    """Add sig into buf at sample start; buf (2,n) or (n,). Clips at buffer end (caller wraps tails)."""
    start = int(start)
    if start >= buf.shape[-1]:
        return
    if buf.ndim == 2 and sig.ndim == 1:
        sig = np.stack([sig, sig]) * 0.7071
    if buf.ndim == 1 and sig.ndim == 2:
        sig = sig.mean(axis=0)
    m = min(sig.shape[-1], buf.shape[-1] - start)
    if start < 0:
        sig = sig[..., -start:]
        m = min(sig.shape[-1], buf.shape[-1])
        start = 0
    buf[..., start:start + m] += sig[..., :m]


def wrap(buf, loop_n):
    """Fold the tail past loop_n back onto the start (loop is periodic)."""
    out = buf[..., :loop_n].copy()
    tail = buf[..., loop_n:]
    k = 0
    while k < tail.shape[-1]:
        m = min(loop_n, tail.shape[-1] - k)
        out[..., :m] += tail[..., k:k + m]
        k += m
    return out


# ---------- added for the boss score and later tracks ----------
FORMANTS = {'ah': [(730, 1.0), (1090, .5), (2440, .25)], 'oh': [(570, 1.0), (840, .45), (2410, .2)], 'eh': [(530, 1.0), (1840, .4), (2480, .2)]}


def choir(midi_notes, dur, vowel='ah', seed=0, attack=0.4, release=0.8):
    """Wordless choir-like pad: detuned saw stacks through vowel formant band-passes. Returns (2, n)."""
    n = int((dur + release) * SR)
    src = np.zeros((2, n), np.float32)
    for k, m in enumerate(midi_notes):
        src += supersaw(m, n / SR, voices=5, detune=0.12, seed=seed + k, vib=0.006)
    out = np.zeros_like(src)
    for f, a in FORMANTS[vowel]:
        out += np.stack([bp(src[c], f, 4.0) for c in range(2)]) * a
    env = adsr(n, attack, 0.5, 0.9, release, gate=dur)
    return out * env / max(1, len(midi_notes)) * 2.2


def brass(midi, dur, seed=0, bright=1.0, swell=0.08):
    """Low synth brass: unison saws, filter swell, slight pitch scoop."""
    n = int((dur + 0.25) * SR)
    t = np.arange(n) / SR
    f = hz(midi) * (1 - 0.012 * np.exp(-t / 0.05))
    rng = RNG(seed)
    o = sum(saw_osc(f * 2 ** (d / 1200), rng.random()) for d in (-9, 0, 7)) / 3
    env = adsr(n, swell, 0.3, 0.85, 0.2, gate=dur)
    cut = 250 + (900 + 2200 * bright) * (1 - np.exp(-t / 0.12)) * (0.7 + 0.3 * np.exp(-t / 0.6))
    return sat(lp(o * env, cut, 1.2), 1.8)


def taiko(length=0.9, tone=58.0, seed=12):
    n = int(length * SR)
    t = np.arange(n) / SR
    body = sine_osc(tone * (1 + 0.8 * np.exp(-t / 0.02)), 0) * expdec(n, 0.28)
    rng = RNG(seed)
    skin = lp(rng.standard_normal(n).astype(np.float32), 1200 * np.exp(-t / 0.05) + 150) * expdec(n, 0.08)
    return sat(body * 1.2 + skin * 0.7, 1.6)


def siren(length, low=880.0, high=1320.0, period=0.8, seed=13):
    n = int(length * SR)
    t = np.arange(n) / SR
    f = low + (high - low) * (0.5 - 0.5 * np.cos(2 * np.pi * t / period))
    x = sine_osc(f, 0) * 0.6 + pulse_osc(f * 0.5, 0.3, 0) * 0.15
    return lp(x, 3000)


def heartbeat(length=0.7, seed=14):
    n = int(length * SR)
    t = np.arange(n) / SR
    one = sine_osc(42 + 30 * np.exp(-t / 0.03), 0) * expdec(n, 0.09)
    two = np.zeros(n, np.float32)
    k = int(0.2 * SR)
    two[k:] = one[: n - k] * 0.7
    return sat(one + two, 1.4)


def pulse_lead(midi, dur, seed=0, width=0.25, bright=1.0, glide_from=None):
    """Square/pulse lead for chip-flavoured lines: two detuned pulses, filter envelope. Returns (2, n)."""
    n = int((dur + 0.25) * SR)
    f = np.full(n, hz(midi))
    if glide_from is not None:
        g = int(0.03 * SR)
        f[:g] = hz(glide_from) * (hz(midi) / hz(glide_from)) ** (np.arange(g) / g)
    rng = RNG(seed)
    a = pulse_osc(f * 2 ** (-6 / 1200), width, rng.random())
    b = pulse_osc(f * 2 ** (6 / 1200), width + 0.1, rng.random())
    env = adsr(n, 0.002, 0.12, 0.6, 0.12, gate=dur)
    cut = 900 + 5000 * bright * np.exp(-np.arange(n) / SR / 0.09)
    return np.stack([lp(a * env, cut, 1.2), lp(b * env, cut, 1.2)]) * 0.7


# ---------- Nov 2 (session 4): instruments for Kaleidoscope, Tidal Lock and the Indivisible chant ----------
MALE = {'ah': [(700, 1.0, 7), (1150, .45, 8), (2600, .2, 10), (3300, .12, 12)], 'oh': [(480, 1.0, 7), (800, .5, 8), (2550, .15, 10), (3300, .1, 12)],
        'oo': [(320, 1.0, 6), (780, .35, 7), (2300, .1, 10), (3300, .06, 12)], 'eh': [(520, 1.0, 7), (1700, .4, 9), (2500, .2, 10), (3300, .1, 12)]}


def male_choir(midi, dur, vowel='ah', seed=0, singers=6, attack=0.18, release=0.5, scoop=0.6):
    """Low male voices singing one pitch together: each singer is a glottal-ish saw with his own vibrato, drift and onset
    scoop; formants are male (lower than choir()), with a little breath. Returns (2, n)."""
    n = int((dur + release) * SR)
    t = np.arange(n) / SR
    rng = RNG(seed)
    src = np.zeros((2, n), np.float32)
    for k in range(singers):
        rate, depth = rng.uniform(4.6, 5.8), rng.uniform(0.004, 0.009)
        drift = rng.uniform(-8, 8) / 1200
        f = hz(midi) * 2 ** (drift - scoop * 0.03 * np.exp(-t / 0.07)) * (1 + depth * np.sin(2 * np.pi * rate * t + rng.uniform(0, 6.3)) * np.clip((t - 0.3) / 0.4, 0, 1))
        s = saw_osc(f, rng.random()) * (0.85 + 0.15 * sine_osc(np.full(n, rng.uniform(0.2, 0.6)), rng.random()))
        pan = 0.5 + 0.4 * (k / max(1, singers - 1) - 0.5)
        src[0] += s * np.sqrt(1 - pan)
        src[1] += s * np.sqrt(pan)
    src /= singers
    src += np.stack([hp(rng.standard_normal(n).astype(np.float32), 1500) for _ in range(2)]) * 0.04
    out = np.zeros_like(src)
    for f0, a, q in MALE[vowel]:
        out += np.stack([bp(src[c], f0, q) for c in range(2)]) * a
    return (out * adsr(n, attack, 0.4, 0.92, release, gate=dur) * 2.4).astype(np.float32)


ORGAN_STOPS = {'full': [(0.5, .5), (1, 1), (2, .8), (3, .45), (4, .5), (6, .3), (8, .3), (16, .12)],
               'flute': [(1, 1), (2, .35), (4, .15)], 'principal': [(0.5, .35), (1, 1), (2, .6), (4, .3), (8, .12)]}


def organ(notes, dur, stops='principal', seed=0, attack=0.06, release=0.35):
    """Pipe organ: additive ranks per note, a short chiff at the onset, slow chorus between the left and right ranks."""
    n = int((dur + release) * SR)
    t = np.arange(n) / SR
    rng = RNG(seed)
    out = np.zeros((2, n), np.float32)
    for m in notes:
        for ratio, a in ORGAN_STOPS[stops]:
            f = hz(m) * ratio
            if f > 12000:
                continue
            for c, cents in enumerate((-2.5, 2.5)):
                out[c] += sine_osc(np.full(n, f * 2 ** (cents / 1200) * (1 + 0.0007 * np.sin(2 * np.pi * 0.4 * t))), rng.random()) * a
        chiff = bp(rng.standard_normal(n).astype(np.float32), hz(m) * 4, 3) * expdec(n, 0.03) * 0.25
        out += chiff
    env = adsr(n, attack, 0.2, 1.0, release, gate=dur)
    return (out * env / (len(notes) * 2.5)).astype(np.float32)


def cello(midi, dur, seed=0, bright=1.0, attack=0.25):
    """Bowed low string: saw with delayed vibrato, bow noise and a body resonance. Returns mono."""
    n = int((dur + 0.4) * SR)
    t = np.arange(n) / SR
    rng = RNG(seed)
    f = hz(midi) * (1 + 0.006 * np.sin(2 * np.pi * 5.1 * t + rng.uniform(0, 6)) * np.clip((t - 0.35) / 0.5, 0, 1))
    o = saw_osc(f, rng.random()) * 0.7 + saw_osc(f * 1.003, rng.random()) * 0.3
    bow = bp(rng.standard_normal(n).astype(np.float32), hz(midi) * 3, 2) * 0.12
    x = o + bow
    x = bp(x, 280, 1.2) * 0.8 + bp(x, 1100 * bright, 1.5) * 0.6 + lp(x, 2600 * bright) * 0.4
    return (x * adsr(n, attack, 0.3, 0.9, 0.35, gate=dur)).astype(np.float32)


def radio(x, seed=0, low=420, high=2900, hiss=0.05):
    """Through a helmet radio: band-limited, driven, with static under it. Works on mono or stereo."""
    rng = RNG(seed)
    def one(y):
        y = sat(lp(hp(y, low, 0.9), high, 1.2) * 1.8, 2.2)
        st = bp(rng.standard_normal(len(y)).astype(np.float32), 3200, 0.8) * hiss * (0.6 + 0.4 * rng.random(len(y)).astype(np.float32))
        return (y + st * (np.abs(y) > 0.002)).astype(np.float32)
    return np.stack([one(c) for c in x]) if x.ndim == 2 else one(x)


def squelch(length=0.18, seed=0):
    """Radio key-up / key-down: a burst of filtered static with a pitched chirp."""
    n = int(length * SR)
    t = np.arange(n) / SR
    rng = RNG(seed)
    noise = bp(rng.standard_normal(n).astype(np.float32), 2600, 1.2) * expdec(n, 0.06)
    chirp = sine_osc(1400 + 900 * np.exp(-t / 0.02), 0) * expdec(n, 0.03) * 0.4
    return sat(noise + chirp, 1.5)


def tick(length=0.08, tone=2400.0, seed=0):
    """Dry mechanical clock tick: a woody click with a short metallic ring."""
    n = int(length * SR)
    rng = RNG(seed)
    click = hp(rng.standard_normal(n).astype(np.float32), 1800) * expdec(n, 0.0015) * 1.5
    ring = bp(rng.standard_normal(n).astype(np.float32), tone, 25) * expdec(n, 0.012) * 2.0
    wood = sine_osc(np.full(n, tone / 3.1), 0) * expdec(n, 0.006) * 0.6
    return (click + ring + wood).astype(np.float32)


def swell(length, seed=0, peak_at=0.85, low=200, high=9000):
    """A wave building: filtered noise wash and rumble rising to a peak, then falling away fast."""
    n = int(length * SR)
    u = np.arange(n) / n
    rng = RNG(seed)
    shape = np.where(u < peak_at, (u / peak_at) ** 2.2, np.exp(-(u - peak_at) / 0.05))
    cut = low + (high - low) * shape
    wash = np.stack([lp(rng.standard_normal(n).astype(np.float32), cut, 0.9) for _ in range(2)])
    rumble = lp(rng.standard_normal(n).astype(np.float32), 120) * 3
    return ((wash + rumble) * shape * 0.5).astype(np.float32)


def mix(*xs):
    """Sum signals of different lengths (mono or stereo; mono is centred), padding to the longest."""
    xs = [stereo(x) if x.ndim == 1 else x for x in xs]
    n = max(x.shape[-1] for x in xs)
    out = np.zeros((2, n), np.float32)
    for x in xs:
        out[:, : x.shape[-1]] += x
    return out


def brass_section(midi, dur, seed=0, players=4, bright=1.0, swell=0.06, growl=1.0):
    """A section of low brass on one pitch: players a few cents and milliseconds apart, spread in stereo, with
    a shared driven edge. Fuller and steadier than one brass() voice. Returns (2, n)."""
    rng = RNG(seed)
    n = int((dur + 0.3) * SR)
    out = np.zeros((2, n), np.float32)
    for k in range(players):
        x = brass(midi + rng.uniform(-0.07, 0.07), dur, seed * 7 + k, bright, swell + rng.uniform(0, 0.03))
        off = int(rng.uniform(0, 0.012) * SR)
        x = x[: n - off]
        pan = 0.5 + 0.6 * (k / max(1, players - 1) - 0.5)
        out[0, off:off + len(x)] += x * np.sqrt(1 - pan)
        out[1, off:off + len(x)] += x * np.sqrt(pan)
    return sat(out / players * 1.6 * growl, 1.5)
