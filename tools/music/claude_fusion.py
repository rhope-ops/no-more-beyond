"""Claude's Nov 8 batch: ten drum-and-bass x synthwave run tracks (two with a massed choir lead, one with a choir chant).

Brief (the Administrator, Nov 8): fast, frenetic, a hint of drum and bass (Pendulum, Matrix & Futurebound), still synthwave.
Inspirations for technique only: Hans Zimmer, Ilan Bluestone, Royksopp, Maduk, Dimension, Koven; the choir tracks take
the technique of Masayoshi Soken's "Away" (rolling drums, organ, a massed choir that turns terror into triumph).
No melody, progression or rhythm is taken from any reference or from Perihelion; tools/music/originality.py compares
every theme with Perihelion's lines (see docs/music/claude-tracks.md).

Lessons from the Administrator's notes that shape every track here:
  - one theme per track and no counter-motifs (Indivisible r2 note); other layers are rhythm, harmony or texture;
  - each track has its own palette, key, progression and groove (Heliopause/Redshift "blend together");
  - combat energy, never mournful or airy (Kaleidoscope r2);
  - no "sped-up" feel (Null Grid r1): at 160-175 BPM the drums run, while chords, voices and the theme move in half
    time, so the harmony breathes;
  - every loop ends on a chord that leads back into its first bar (Perihelion loops cleanly for this reason).

Structure: 64 bars = eight 8-bar sections (groove, call, drop, drop, break, rise, lift, climax are the usual roles).
Layers (max 16) react to the same game signals as the other run tracks (claude_runs.run_rules).

  python3 tools/music/claude_tracks.py magnetar --revision claude-r2   (name@r1 keys rebuild kept first drafts)
"""
import numpy as np
import claude_synth as S
import claude_tracks as T
from claude_song import chords, cells_to_events, line, third_below
from claude_runs import run_rules

SR = S.SR
RNG = np.random.default_rng


# ============================================================ instruments (new for this batch)
def _st(fn, n):
    return np.stack([fn(0), fn(1)]).astype(np.float32)


def growl(m, dur, rate=4.0, v=1.0, seed=0, vowel_lo=450, vowel_hi=1500):
    """Talking FM bass: modulator index and a formant band-pass move with an LFO at `rate` Hz. Mono."""
    n = int((dur + 0.04) * SR)
    t = np.arange(n) / SR
    f = S.hz(m)
    lfo = 0.5 - 0.5 * np.cos(2 * np.pi * rate * t + seed)
    mod = np.sin(2 * np.pi * f * 2.0 * t) * (0.8 + 3.2 * lfo)
    car = np.sin(2 * np.pi * f * t + mod)
    x = S.fold(car * (1.1 + 0.8 * lfo), 1.4)
    form = S.bp(x, vowel_lo + (vowel_hi - vowel_lo) * lfo, 2.2) * 1.6 + S.lp(x, 260) * 0.8
    y = S.sat(form, 2.6) * S.adsr(n, 0.003, 0.08, 0.85, 0.03, gate=dur)
    return (y * v).astype(np.float32)


def reese(m, dur, v=1.0, seed=0, beat=0.35, tear=0.5):
    """Detuned saw reese with a slow filter and a phaser-like comb ("tear"). Mono."""
    n = int(round((dur + 0.03) * SR))
    t = np.arange(n) / SR
    o = S.mono_saw(m, n / SR, seed=seed, unison=4, detune=0.34)
    cut = 330 + 650 * (0.5 + 0.5 * np.sin(2 * np.pi * t / (4 * beat) + seed))
    x = S.lp(o, cut, 2.1)
    if tear:
        d = int(0.0021 * SR + 0.0012 * SR * np.sin(seed))
        x = x + tear * np.concatenate([np.zeros(d, np.float32), x[:-d]])
    return (S.sat(x * S.adsr(n, 0.01, 0.2, 0.9, 0.03, gate=dur), 2.5) * v).astype(np.float32)


def round_bass(m, dur, style='analog', seed=0, beat=0.36):
    """Warm low bass that sits under the mix (Nov 8, the Administrator muted the old growl/reese/gallop basses in Penumbra and
    Quasar): two close saws and a pulse, low-passed near 200-300 Hz with a soft pluck (analog) or a slow swell (deep).
    No fold, no comb, mild drive: it supports the kick and sub instead of competing with the chords. Mono."""
    n = int(round((dur + 0.03) * SR))
    t = np.arange(n) / SR
    rng = RNG(seed)
    f = np.full(n, S.hz(m))
    o = S.saw_osc(f * 2 ** (-4 / 1200), rng.random()) + S.saw_osc(f * 2 ** (4 / 1200), rng.random()) + 0.6 * S.pulse_osc(f, 0.35, rng.random())
    if style == 'deep':
        cut = 150 + 110 * (0.5 - 0.5 * np.cos(2 * np.pi * t / (8 * beat))) + 90 * np.minimum(1, t / 0.4)
        env = S.adsr(n, 0.06, 0.4, 0.95, 0.06, gate=dur)
    else:
        cut = 230 + 700 * np.exp(-t / 0.09)
        env = S.adsr(n, 0.004, 0.25, 0.8, 0.04, gate=dur)
    return (S.sat(S.lp(o / 2.6, cut, 0.9) * env, 1.3)).astype(np.float32)


def octave_bass(song, m, dur_b, v=1.0, seed=0):
    return T.bass_note(song, m, dur_b, v, seed, 520, 2600, 2.6)


def piano(notes, dur, v=1.0, seed=0, roll=0.0, bright=1.0):
    """Felt-hammer piano: inharmonic partials with per-partial decay, hammer noise, optional roll between notes. (2, n)."""
    n = int((dur + 1.2) * SR)
    t = np.arange(n) / SR
    rng = RNG(seed)
    out = np.zeros((2, n), np.float32)
    for k, m in enumerate(sorted(notes)):
        off = int(k * roll * SR)
        f0 = S.hz(m)
        x = np.zeros(n - off, np.float32)
        tt = t[: n - off]
        for p in range(1, 11):
            fp = f0 * p * np.sqrt(1 + 0.00035 * p * p)
            if fp > 15000:
                break
            amp = (1 / p ** 1.15) * (bright if p > 3 else 1)
            tau = 1.6 / (1 + 0.45 * p) * (440 / max(110, f0)) ** 0.3
            x += (amp * np.sin(2 * np.pi * fp * tt + rng.random() * 6) * (0.65 * np.exp(-tt / (tau * 0.18)) + 0.35 * np.exp(-tt / tau))).astype(np.float32)
        x += S.bp(rng.standard_normal(n - off).astype(np.float32), 2500, 0.8) * np.exp(-tt / 0.006).astype(np.float32) * 0.3
        x *= np.where(tt < dur, 1.0, np.exp(-(tt - dur) / 0.12)).astype(np.float32)
        pan = 0.5 + 0.35 * ((m - 66) / 18)
        out[0, off:] += x * np.sqrt(1 - np.clip(pan, 0, 1))
        out[1, off:] += x * np.sqrt(np.clip(pan, 0, 1))
    return (out * v / max(1, len(notes)) ** 0.6 * 0.7).astype(np.float32)


FEMALE = {'ah': [(820, 1.0, 7), (1200, .5, 8), (2900, .25, 10), (3900, .12, 12)], 'oh': [(470, 1.0, 7), (850, .45, 8), (2800, .12, 10), (3600, .08, 12)],
          'oo': [(340, 1.0, 6), (720, .3, 7), (2700, .08, 10), (3500, .05, 12)], 'eh': [(420, 1.0, 7), (1900, .45, 9), (2800, .22, 10), (3700, .1, 12)],
          'ee': [(300, 1.0, 6), (2250, .35, 10), (3000, .25, 11), (3800, .1, 12)]}
MALE = dict(S.MALE, ee=[(280, 1.0, 6), (2050, .3, 10), (2700, .2, 10), (3400, .08, 12)])


def singers(m, dur, vowel='ah', seed=0, count=5, attack=0.12, release=0.45, consonant='', vib=1.0, scoop=0.5):
    """One choir part on one pitch: `count` singers with their own vibrato, drift and onset; female formants from
    G3 (55) up, male below. A consonant ('k', 't', 'd', 'm', 'n', 's', '') shapes the onset. (2, n)."""
    pre = 0.035 if consonant else 0.0
    n = int((pre + dur + release) * SR)
    t = np.arange(n) / SR
    rng = RNG(seed)
    voiced = np.clip((t - pre) / max(attack, 0.004), 0, 1)
    src = np.zeros((2, n), np.float32)
    for k in range(count):
        rate, depth = rng.uniform(4.8, 6.0), rng.uniform(0.004, 0.009) * vib
        drift = rng.uniform(-9, 9) / 1200
        lag = rng.uniform(0, 0.025)
        f = S.hz(m) * 2 ** (drift - scoop * 0.035 * np.exp(-np.maximum(t - pre - lag, 0) / 0.06)) * (1 + depth * np.sin(2 * np.pi * rate * t + rng.uniform(0, 6.3)) * np.clip((t - 0.25) / 0.35, 0, 1))
        s = S.saw_osc(f, rng.random()) * np.clip((t - pre - lag) / max(attack, 0.004), 0, 1)
        pan = 0.5 + 0.7 * (k / max(1, count - 1) - 0.5)
        src[0] += s * np.sqrt(1 - pan)
        src[1] += s * np.sqrt(pan)
    src /= count
    noise = np.stack([rng.standard_normal(n).astype(np.float32) for _ in range(2)])
    src += np.stack([S.hp(noise[c], 1800) for c in range(2)]) * 0.035 * voiced
    bank = (FEMALE if m >= 55 else MALE)[vowel]
    out = np.zeros_like(src)
    for f0, a, q in bank:
        out += np.stack([S.bp(src[c], f0 * (1.06 if m >= 67 else 1.0), q) for c in range(2)]) * a
    env = S.adsr(n, 0.003, 0.4, 0.92, release, gate=pre + dur)
    out *= env
    if consonant in ('k', 't', 's'):
        w = int((0.02 if consonant != 's' else 0.06) * SR)
        burst = np.stack([S.hp(noise[c][:w], 2600 if consonant == 'k' else 4200) for c in range(2)]) * np.linspace(1, 0, w) ** 2
        out[:, :w] += burst * (0.5 if consonant != 's' else 0.25)
    elif consonant in ('d',):
        w = int(0.015 * SR)
        out[:, :w] += np.stack([S.lp(noise[c][:w], 900) for c in range(2)]) * np.linspace(1, 0, w) * 0.4
    elif consonant in ('m', 'n'):  # hummed onset: low-passed source before the vowel opens
        w = int((pre + 0.05) * SR)
        hum = np.stack([S.lp(src[c][:w], 380 if consonant == 'm' else 520, 1.2) for c in range(2)]) * 2.2
        out[:, :w] = out[:, :w] * np.linspace(0, 1, w) + hum * np.linspace(1, 0, w)
    return (out * 2.6).astype(np.float32), int(pre * SR)


def choir_chord(notes, dur, vowel='ah', seed=0, count=5, attack=0.12, release=0.45, consonant='', vib=1.0):
    """Several choir parts at once; returns ((2, n), onset offset in samples)."""
    parts = [singers(m, dur, vowel, seed * 13 + k, count, attack, release, consonant, vib) for k, m in enumerate(notes)]
    n = max(p[0].shape[1] for p in parts)
    out = np.zeros((2, n), np.float32)
    for x, _ in parts:
        out[:, : x.shape[1]] += x
    return out / max(1, len(notes)) ** 0.7, parts[0][1]


def vox(m, dur, v=1.0, seed=0, vowel='ah', glide_from=None):
    """Pitched vocal chop: one bright female voice, short scoop or glide, formants, a breathy edge. (2, n)."""
    n = int((dur + 0.18) * SR)
    t = np.arange(n) / SR
    rng = RNG(seed)
    f = np.full(n, S.hz(m))
    if glide_from is not None:
        g = int(0.04 * SR)
        f[:g] = S.hz(glide_from) * (S.hz(m) / S.hz(glide_from)) ** (np.arange(g) / g)
    else:
        f = f * 2 ** (-0.6 * np.exp(-t / 0.03) / 12)
    src = S.saw_osc(f, rng.random()) * 0.7 + S.pulse_osc(f * 1.003, 0.42, rng.random()) * 0.3
    src = src + S.hp(rng.standard_normal(n).astype(np.float32), 3000) * 0.05
    x = sum(S.bp(src, f0 * 1.08, q) * a for f0, a, q in FEMALE[vowel])
    x = x * S.adsr(n, 0.004, 0.12, 0.8, 0.07, gate=dur) * v * 2.4
    return np.stack([x, np.roll(x, 180)]).astype(np.float32)


VOC_BANDS = np.geomspace(160, 7000, 16)


def vocoder(m, dur, v=1.0, seed=0, vowels=('ah', 'oh')):
    """Robot voice: a saw-plus-noise carrier through a 16-band bank whose gains follow vowel formants, gliding from
    the first vowel to the second over the note. (2, n)."""
    n = int((dur + 0.15) * SR)
    t = np.arange(n) / SR
    rng = RNG(seed)
    f = S.hz(m) * (1 + 0.003 * np.sin(2 * np.pi * 5.5 * t))
    car = S.saw_osc(f, rng.random()) + 0.5 * S.saw_osc(f * 2.005, rng.random()) + 0.08 * rng.standard_normal(n).astype(np.float32)

    def gains(vw):
        g = np.zeros(len(VOC_BANDS))
        for f0, a, _ in MALE[vw]:
            g += a * np.exp(-0.5 * (np.log(VOC_BANDS / f0) / 0.16) ** 2)
        return g + 0.02
    g0, g1 = gains(vowels[0]), gains(vowels[-1])
    w = np.clip(t / max(dur, 0.05), 0, 1)
    x = np.zeros(n, np.float32)
    for k, fb in enumerate(VOC_BANDS):
        x += S.bp(car, fb, 6.0) * (g0[k] * (1 - w) + g1[k] * w).astype(np.float32)
    x = S.sat(x * 2.2, 1.4) * S.adsr(n, 0.006, 0.1, 0.85, 0.08, gate=dur) * v
    return np.stack([x, np.roll(x, 260)]).astype(np.float32)


def strings(m, dur, v=1.0, seed=0, attack=0.02, bright=1.0):
    """A small bowed section on one pitch (3 players), body resonance scaled to the register. (2, n)."""
    n = int((dur + 0.35) * SR)
    t = np.arange(n) / SR
    rng = RNG(seed)
    out = np.zeros((2, n), np.float32)
    f0 = S.hz(m)
    for k in range(3):
        f = f0 * 2 ** (rng.uniform(-6, 6) / 1200) * (1 + 0.005 * np.sin(2 * np.pi * rng.uniform(4.8, 5.6) * t + rng.random() * 6) * np.clip((t - 0.2) / 0.4, 0, 1))
        s = S.saw_osc(f, rng.random())
        s = S.bp(s, f0 * 2.2, 0.9) * 0.9 + S.lp(s, min(9000, f0 * 6 * bright)) * 0.5 + S.bp(rng.standard_normal(n).astype(np.float32), f0 * 3, 2) * 0.06
        pan = 0.2 + 0.3 * k
        out[0] += s * np.sqrt(1 - pan)
        out[1] += s * np.sqrt(pan)
    return (out * S.adsr(n, attack, 0.15, 0.8, 0.25, gate=dur) * v / 2).astype(np.float32)


def darksaw(m, dur, v=1.0, seed=0, glide_from=None, cut=900, env=3800):
    """Distorted mono saw lead (darksynth): two saws an octave apart, filter env, hard drive, short slap delay. (2, n)."""
    n = int((dur + 0.2) * SR)
    t = np.arange(n) / SR
    o = S.mono_saw(m, n / SR, seed=seed, sub=0.0, glide_from=glide_from, glide=0.04, unison=3, detune=0.12)
    o = o + 0.5 * S.mono_saw(m - 12, n / SR, seed=seed + 5, unison=1)
    x = S.sat(S.lp(o, cut + env * np.exp(-t / 0.2), 1.4) * S.adsr(n, 0.003, 0.2, 0.8, 0.1, gate=dur), 3.0) * v * 0.8
    return np.stack([x, np.roll(x, int(0.011 * SR))]).astype(np.float32)


def liquid(m, dur, v=1.0, seed=0, glide_from=None):
    """Liquid lead: three soft saws and a sine an octave down, gentle filter, gliding between notes. (2, n)."""
    n = int((dur + 0.3) * SR)
    t = np.arange(n) / SR
    x = S.supersaw(m, n / SR, voices=3, detune=0.09, seed=seed, glide_from=glide_from, glide=0.06, vib=0.005)
    sub = S.sine_osc(np.full(n, S.hz(m - 12)), 0) * 0.5
    env = S.adsr(n, 0.01, 0.3, 0.75, 0.2, gate=dur)
    y = np.stack([S.lp(x[c] + sub, 2600 + 2400 * np.exp(-t / 0.3), 0.9) * env for c in range(2)])
    return (y * v * 1.2).astype(np.float32)


def trance_pluck(m, dur, v=1.0, seed=0):
    """Progressive-trance lead pluck: two saws and a square, fast filter decay to a soft sustain. (2, n)."""
    n = int((dur + 0.5) * SR)
    t = np.arange(n) / SR
    rng = RNG(seed)
    f = np.full(n, S.hz(m))

    def ch(c):
        o = S.saw_osc(f * 2 ** ((-7 if c else 7) / 1200), rng.random()) + 0.6 * S.pulse_osc(f * 2.0, 0.5, rng.random()) * 0.5
        return S.lp(o, 700 + 7000 * np.exp(-t / 0.11), 1.2)
    x = _st(ch, n) * S.adsr(n, 0.002, 0.35, 0.35, 0.3, gate=dur)
    return (x * v).astype(np.float32)


def synth_brass(m, dur, v=1.0, seed=0, bright=1.6):
    """CS-80-style synth brass lead: the brass section voice, brighter, with a slow swell. (2, n)."""
    return (S.brass_section(m, dur, seed, players=3, bright=bright, swell=0.05, growl=0.9) * v).astype(np.float32)


def stab_chord(notes, dur, v=1.0, seed=0, cutoff=5200):
    """Short bright chord stab (Koven / rave): detuned saws, fast filter decay. (2, n)."""
    n = int((dur + 0.25) * SR)
    t = np.arange(n) / SR
    acc = np.zeros((2, n), np.float32)
    for k, m in enumerate(notes):
        acc += S.supersaw(m, n / SR, voices=5, detune=0.18, seed=seed + k)
    cut = 500 + cutoff * np.exp(-t / 0.09)
    env = S.adsr(n, 0.002, 0.12, 0.25, 0.1, gate=dur)
    return (np.stack([S.lp(acc[c] * env, cut, 1.0) for c in range(2)]) / len(notes) * 1.8 * v).astype(np.float32)


def brass_pad(notes, dur, v=1.0, seed=0, cutoff=1600):
    """Synthwave poly brass pad: saws per note with a filter swell (no supersaw wash). (2, n)."""
    n = int((dur + 0.6) * SR)
    t = np.arange(n) / SR
    rng = RNG(seed)
    acc = np.zeros((2, n), np.float32)
    for k, m in enumerate(notes):
        for c, cents in enumerate((-6, 6)):
            acc[c] += S.saw_osc(np.full(n, S.hz(m) * 2 ** (cents / 1200)), rng.random()) + 0.5 * S.pulse_osc(np.full(n, S.hz(m)), 0.3 + 0.1 * c, rng.random())
    cut = 300 + cutoff * (1 - np.exp(-t / 0.5))
    env = S.adsr(n, 0.25, 0.5, 0.85, 0.5, gate=dur)
    return (np.stack([S.lp(acc[c] * env, cut, 0.9) for c in range(2)]) / len(notes) * 0.9 * v).astype(np.float32)


def power_chord(m, dur, v=1.0, seed=0, mute=False):
    """Guitar-like distorted power chord (root, fifth, octave) through a cabinet-ish band. Mono."""
    n = int((dur + (0.05 if mute else 0.3)) * SR)
    t = np.arange(n) / SR
    rng = RNG(seed)
    o = sum(S.saw_osc(np.full(n, S.hz(m + k) * 2 ** (rng.uniform(-5, 5) / 1200)), rng.random()) for k in (0, 7, 12))
    x = S.sat(o * 3.5, 4.0)
    x = S.bp(x, 1500, 0.6) + S.lp(x, 420) * 0.7
    env = S.adsr(n, 0.002, 0.05 if mute else 0.4, 0.15 if mute else 0.7, 0.05, gate=dur)
    return (S.lp(x, 4200) * env * v * 0.6).astype(np.float32)


def braam(m, dur, seed=0):
    """Film braam: low brass section with a growl, an octave-down saw and a sub. (2, n)."""
    x = S.brass_section(m, dur, seed, players=5, bright=0.7, swell=0.02, growl=1.6)
    n = x.shape[1]
    low = S.lp(S.mono_saw(m - 12, n / SR, seed + 3, unison=3, detune=0.2), 300, 1.2) * S.adsr(n, 0.02, 0.6, 0.6, 0.4, gate=dur)
    sub = S.sine_osc(np.full(n, S.hz(m - 24)), 0) * S.adsr(n, 0.01, 0.8, 0.5, 0.4, gate=dur) * 0.7
    return S.sat(x + S.stereo(low + sub), 1.6)


def shepard(length, seed=0, up=True):
    """Endless-rise tone: six octave-spaced sines gliding up one octave, fading at both register edges. (2, n)."""
    n = int(length * SR)
    u = np.arange(n) / n
    out = np.zeros(n, np.float32)
    for k in range(6):
        pos = (k + (u if up else -u)) % 6 / 6
        f = 55 * 2 ** (pos * 6)
        amp = np.sin(np.pi * pos) ** 2
        out += S.sine_osc(f.astype(np.float64), k * 0.3) * amp
    out *= np.clip(u * 4, 0, 1)
    return S.reverb(S.stereo(out * 0.35), 0.4, 3.0, 6000)


def dnb_snare(seed=0, tone=210, bright=7000):
    """Tight, cracking drum-and-bass snare: short body, clap layer and a bright noise tail. Mono."""
    a = S.snare(0.24, tone, 1.1, seed, bright)
    b = S.clap(0.2, seed + 1)
    n = max(len(a), len(b))
    x = np.zeros(n, np.float32)
    x[: len(a)] += a
    x[: len(b)] += b * 0.55
    return S.sat(x * 1.3, 1.6)


# ============================================================ builder
# Drum modes per section: 'dnb' (two-step), 'roll' (two-step plus ghost kicks), 'half' (half-time), 'build'
# (sparse kick, snare roll in bars 5-8), 'none'. Steps are 16ths inside one bar.
KICK = {'dnb': [0, 10], 'roll': [0, 10, 11], 'half': [0, 11], 'break': [0, 6, 10]}
SNARE = {'dnb': [4, 12], 'roll': [4, 12], 'half': [8], 'break': [4, 12]}


def fusion_track(spec):
    """spec keys: id, title, bpm, plan (8 kinds), harm {kind: [(root, notes)] x4}, drums [mode per section],
    theme(kind, cell, version) -> [(step16, midi, len16)], theme_sections, heavy_sections, lead (voice name),
    chords (instrument), bass [(take, minSeconds)], arp [(take, pattern, per_beat, minSeconds)], dom {kind: midi},
    optional: perc, voice, choir syllables, kick/snare overrides, fx flags."""
    bars = spec.get('bars', 64)
    song = T.Song(spec['id'], spec['title'], spec['bpm'], bars)
    B = song.beat
    plan = spec['plan']
    nsec = len(plan)
    assert nsec * 8 == bars
    chs = chords(plan, spec['harm'])
    modes = spec['drums']
    lo = spec.get('low', 33)

    def fold(m, base=lo):  # bass register: base .. base+11
        while m >= base + 12:
            m -= 12
        while m < base:
            m += 12
        return m

    def bar_beats(sec, bar):
        return sec * 32 + bar * 4

    # ---- kick positions (also the sidechain)
    kick_beats = []
    for sec in range(nsec):
        md = modes[sec]
        for bar in range(8):
            b0 = bar_beats(sec, bar)
            if md == 'none':
                continue
            if md == 'build':
                if bar < 4 or bar % 2 == 0:
                    kick_beats.append(b0)
                continue
            steps = list(KICK['dnb' if md == 'roll' and bar % 2 == 0 else md])
            if md in ('dnb', 'roll') and bar % 4 == 3:
                steps = [0, 7, 10]
            if bar == 7 and md in ('dnb', 'roll') and sec + 1 < nsec and modes[sec + 1] in ('dnb', 'roll'):
                steps = [0, 10]
            kick_beats += [b0 + s / 4 for s in steps]
    ks = [song.s(b) for b in kick_beats]
    duck = S.duck(song.loop_n + song.tail_n, ks, 0.55, release=0.13)
    duck_hard = S.duck(song.loop_n + song.tail_n, ks, 0.8, release=0.11)
    D = duck[: song.loop_n]

    def v_kick(_):
        k = S.kick(**spec.get('kick', dict(punch=1.15, length=0.34, tone=50, click=0.9, drive=2.4)))
        b = song.buf(1)
        for bt in kick_beats:
            S.place(b, k, song.s(bt))
        return T.finish(song, b, 1)

    def v_snare(_):
        b = song.buf(2)
        sn = dnb_snare(2, *spec.get('snare', (210, 7000)))
        for sec in range(nsec):
            md = modes[sec]
            for bar in range(8):
                b0 = bar_beats(sec, bar)
                if md in SNARE:
                    for st in SNARE[md]:
                        S.place(b, S.stereo(sn, 0.05), song.s(b0 + st / 4))
            if md == 'build':  # 8ths, then 16ths, then 32nds in the last bar, rising in level and pitch
                for st in range(64):
                    if st < 32 and st % 2:
                        continue
                    lvl = 0.2 + 0.8 * (st / 63) ** 1.4
                    S.place(b, S.stereo(S.snare(0.14, 210 + 120 * st / 63, 1.0, 40 + st % 5, 6500) * lvl, 0.1), song.s(sec * 32 + 16 + st / 4))
                for st in range(8):
                    S.place(b, S.stereo(S.snare(0.08, 330, 1.0, 50 + st, 7000) * (0.5 + st / 14), -0.1), song.s(sec * 32 + 31 + st / 8))
            nxt = modes[(sec + 1) % nsec]
            if md in ('dnb', 'roll', 'half') and nxt in ('dnb', 'roll'):  # fill into the next drop
                for k, st in enumerate((10, 11, 13, 14, 15)):
                    S.place(b, S.stereo(sn * (0.55 + 0.1 * k), -0.2 + 0.1 * k), song.s(sec * 32 + 28 + st / 4))
        return T.finish(song, b, 2, lambda x: S.reverb(x, spec.get('snare_room', 0.18), 1.3, 7000))

    BRK = {'base': [(2, .35), (5, .3), (7, .5), (9, .3), (13, .35), (15, .45)],
           'chop': [(1, .3), (3, .45), (6, .6), (7, .35), (9, .4), (11, .5), (14, .6), (15, .4)]}

    def v_break(version):
        b = song.buf(2)
        gh = [S.snare(0.09, 260 + 25 * k, 0.8, 20 + k, 7500) for k in range(4)]
        rim = S.bp(S.hat(0.04, 31, 6000, 0.9), 1700, 6) * 2
        for sec in range(nsec):
            if modes[sec] not in ('dnb', 'roll'):
                continue
            for bar in range(8):
                b0 = bar_beats(sec, bar)
                pat = BRK['chop' if version == 'chop' and bar % 2 else 'base']
                for st, v in pat:
                    s = gh[(st + bar) % 4] if v < .5 else rim
                    S.place(b, S.stereo(s * v, 0.35 * np.sin(st * 1.3)), song.s(b0 + st / 4))
                if version == 'chop' and bar % 4 == 3:  # stutter: four 32nd ghosts
                    for k in range(4):
                        S.place(b, S.stereo(gh[k] * (0.3 + 0.1 * k), -0.3), song.s(b0 + 3 + k / 8))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.14, 1.0, 8000))

    def v_hats(version):
        b = song.buf(2)
        chh, ohh, shk = S.hat(0.04, 5, 10000, 0.3), S.hat(0.2, 4, 8000, 0.5), S.hp(S.hat(0.05, 7, 12000, 0.0), 6500)
        ride = S.hat(0.45, 9, 6500, 0.85)
        for sec in range(nsec):
            md = modes[sec]
            for bar in range(8):
                b0 = bar_beats(sec, bar)
                for st in range(16):
                    t = b0 + st / 4
                    if md in ('dnb', 'roll'):
                        if st % 4 == 2:
                            S.place(b, S.stereo(ohh * 0.55 if st == 14 else chh * 0.8, 0.2), song.s(t))
                        elif st % 2 == 1:
                            S.place(b, S.stereo(shk * (0.35 + 0.15 * (st % 4 == 3)), -0.3), song.s(t + (0.02 if version == 'swing' else 0)))
                        if version == 'ride' and st % 4 == 0:
                            S.place(b, S.stereo(ride * 0.3, 0.45), song.s(t))
                    elif md == 'half':
                        S.place(b, S.stereo(chh * (0.6 if st % 4 == 2 else 0.32 if st % 2 else 0.22), -0.15 + 0.3 * (st % 2)), song.s(t))
                    elif md == 'build' and bar >= 4:
                        S.place(b, S.stereo(chh * (0.15 + 0.5 * (bar - 4 + st / 16) / 4), 0.2 * (-1) ** st), song.s(t))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.1, 0.8, 9000))

    def v_perc(_):
        return spec['perc'](song, chs, modes)

    def v_sub(_):
        b = song.buf(1)
        for ch in chs:
            md = modes[ch['sec']]
            m = fold(ch['root'])
            if md in ('none', 'build'):
                S.place(b, T.sub_note(song, m, ch['len'] * 0.95, 0.8), song.s(ch['beat']))
                continue
            ons = sorted({k for k in kick_beats if ch['beat'] <= k < ch['beat'] + ch['len']} | {ch['beat']})
            for i, o in enumerate(ons):
                nx = ons[i + 1] if i + 1 < len(ons) else ch['beat'] + ch['len']
                S.place(b, T.sub_note(song, m, (nx - o) * 0.92), song.s(o))
        return T.finish(song, b, 1)

    def v_bass(version):
        b = song.buf(1)
        style = version
        for ch in chs:
            md, r, base = modes[ch['sec']], fold(ch['root']) + spec.get('bass_octave', 0), ch['beat']
            n16 = int(ch['len'] * 4)
            if md == 'none':
                continue
            if md == 'build' or style == 'reese':
                seg = 4 if md in ('dnb', 'roll') else ch['len']
                for k in range(int(ch['len'] / seg)):
                    S.place(b, reese(r, seg * B * 0.98, 1.0, ch['c'] * 3 + k, B, spec.get('tear', 0.5)), song.s(base + k * seg))
            elif style == 'growl':
                pat = spec.get('growl_pat', [(0, 3), (3, 3), (6, 2), (8, 4), (12, 2), (14, 2)])
                for bar in range(n16 // 16):
                    for st, ln in pat:
                        oc = 12 if (st == 12 and bar % 2) else 0
                        S.place(b, growl(r + oc, ln / 4 * B * 0.95, rate=spec.get('growl_rate', 2.0) / (ln / 4 * B), seed=st + bar), song.s(base + bar * 4 + st / 4))
            elif style == 'octave':  # synthwave: 8ths, root and octave alternating
                for st in range(0, n16, 2):
                    S.place(b, octave_bass(song, r + (12 if st % 4 == 2 else 0), 0.42, 0.95 if st % 4 else 0.8, st), song.s(base + st / 4))
            elif style == 'gallop':  # darksynth: eighth + two sixteenths
                for st in range(n16):
                    if st % 4 in (0, 2, 3):
                        S.place(b, octave_bass(song, r + (12 if st % 16 == 14 else 0), 0.2, 1.0 if st % 4 == 0 else 0.75, st), song.s(base + st / 4))
            elif style in ('analog', 'deep'):  # one round low note per kick (analog) or per chord (deep), under the sub's octave
                ons = [ch['beat']] if style == 'deep' else sorted({k for k in kick_beats if base <= k < base + ch['len']} | {base})
                for i, o in enumerate(ons):
                    nx = ons[i + 1] if i + 1 < len(ons) else base + ch['len']
                    S.place(b, round_bass(r, (nx - o) * B * 0.96, style, ch['c'] * 7 + i, B), song.s(o))
            elif style == 'roll':  # liquid: rolling off-beat 16ths that lift to the fifth every other bar
                for st in range(n16):
                    if st % 4:
                        oc = 7 if (st // 16) % 2 and st % 16 >= 12 else 0
                        S.place(b, T.bass_note(song, r + oc, 0.22, 0.85 if st % 2 else 0.7, st, 650, 2200, 2.2), song.s(base + st / 4))
        return T.finish(song, b, 1) * duck_hard[: song.loop_n]

    def v_chords(_):
        b = song.buf(2)
        for i, ch in enumerate(chs):
            md = modes[ch['sec']]
            notes = ch['notes']
            pal = spec.get('chords_by_kind', {}).get(ch['kind'], spec['chords'])
            if pal == 'stab':  # off-beat 8th stabs in drops, held chord elsewhere
                if md in ('dnb', 'roll'):
                    for st in spec.get('stab_steps', (2, 6, 10, 14, 18, 22, 26, 30)):
                        if st < ch['len'] * 4:
                            S.place(b, stab_chord(notes, 0.18, 0.9, i), song.s(ch['beat'] + st / 4))
                else:
                    S.place(b, brass_pad(notes, ch['len'] * B, 0.8, i, 1400), song.s(ch['beat']))
            elif pal == 'brass':
                S.place(b, brass_pad(notes, ch['len'] * B, 1.0, i, spec.get('pad_cut', 1800)), song.s(ch['beat']))
            elif pal == 'piano':  # rolled chord on the downbeat, then the upper notes on the "and" of 2 and 3
                S.place(b, piano(notes, ch['len'] * B * 0.5, 0.9, i, roll=0.025), song.s(ch['beat']))
                for k, at in enumerate((1.5, 3.5, 5.5)):
                    if at < ch['len']:
                        S.place(b, piano(notes[1:] + [notes[0] + 12], B * 0.8, 0.55, i * 7 + k, roll=0.012), song.s(ch['beat'] + at))
                S.place(b, brass_pad(notes, ch['len'] * B, 0.35, i, 900), song.s(ch['beat']))
            elif pal == 'organ':
                S.place(b, S.organ(notes + [notes[0] - 12], ch['len'] * B, 'full' if md in ('dnb', 'roll') else 'principal', i), song.s(ch['beat']))
            elif pal == 'gate':  # trance gate: 16th chop with a 3-step accent cycle
                x = brass_pad(notes, ch['len'] * B, 1.0, i, 2600)
                t = np.arange(x.shape[1]) / SR
                st = (t / (B / 4)).astype(int)
                ph = (t / (B / 4)) % 1
                g = np.where(ph < 0.5, np.where(st % 3 == 0, 1.0, 0.6), 0.08).astype(np.float32)
                S.place(b, x * S.lp(g, 150), song.s(ch['beat']))
            elif pal == 'strings':  # 16th spiccato ostinato on the chord (Zimmer drive), sustained high strings over it
                for st in range(int(ch['len'] * 4)):
                    m = [notes[0] - 12, notes[0] - 12, notes[1] - 12, notes[0] - 12][st % 4] if md != 'none' else None
                    if m is not None:
                        S.place(b, strings(m, B / 4 * 0.6, 0.9 if st % 4 == 0 else 0.6, i * 31 + st, attack=0.004), song.s(ch['beat'] + st / 4))
                for k, m in enumerate(notes[1:]):
                    S.place(b, strings(m + 12, ch['len'] * B, 0.35, i * 5 + k, attack=0.4, bright=0.8), song.s(ch['beat']))
            elif pal == 'power':  # palm-muted 8ths in drops, held chord on the downbeat elsewhere
                r = ch['root'] + 12
                if md in ('dnb', 'roll'):
                    for st in range(0, int(ch['len'] * 4), 2):
                        S.place(b, S.stereo(power_chord(r, B / 2 * 0.8, 0.9 if st % 8 == 0 else 0.6, st, mute=st % 8 != 0), 0.2 * (-1) ** (st // 2)), song.s(ch['beat'] + st / 4))
                else:
                    S.place(b, S.stereo(power_chord(r, ch['len'] * B * 0.9, 0.8, i), 0.0), song.s(ch['beat']))
                    S.place(b, brass_pad(notes, ch['len'] * B, 0.5, i, 1300), song.s(ch['beat']))
        return T.finish(song, b, 2, lambda x: S.reverb(x, spec.get('chord_room', 0.3), 2.8, 5000)) * D

    def v_arp(version):
        pat, per, oct_, inst = next((p, pb, o, ins) for n, p, pb, o, ins, _ in spec['arp'] if n == version)
        b = song.buf(2)
        for ch in chs:
            if modes[ch['sec']] == 'none' and not spec.get('arp_in_break'):
                continue
            tones = [m + oct_ for m in ch['notes']]
            steps = int(ch['len'] * per)
            for st in range(steps):
                p = pat[st % len(pat)]
                m = tones[p % len(tones)] + 12 * (p // len(tones))
                v = 0.9 if st % per == 0 else 0.6
                if inst == 'squelch':
                    x = S.stereo(T.bass_note(song, m, 1.2 / per, v, st, 400 + 2800 * (0.5 + 0.5 * np.sin(st / 9)), 3600, 2.0), 0.3 * np.sin(st * 1.7))
                elif inst == 'fm':
                    x = S.stereo(_fm_pluck(m, B / per * 1.5, v, st), 0.4 * np.sin(st * 1.3))
                else:
                    x = S.stereo(T.pluck(song, m, 0.8 / per * 4 / 4, v, st, 0.3), 0.3 * np.sin(st * 1.7))
                S.place(b, x, song.s(ch['beat'] + st / per))
        return T.finish(song, b, 2, lambda x: S.reverb(S.delay(x, B, spec.get('arp_delay', 0.75), 0.4, 0.3), 0.2, 2.0, 6500)) * D

    lead_name = spec['lead']

    def lead_voice(s, m, d, v, seed, h=None):
        dur = d * B
        if lead_name == 'vox':
            return vox(m, dur, v, seed, ('ah', 'eh', 'oh', 'ah')[seed % 4])
        if lead_name == 'vocoder':
            syl = spec.get('vocoder_vowels', [('ah', 'oh'), ('eh', 'ah'), ('oo', 'oh'), ('ah', 'eh')])
            return vocoder(m, dur, v, seed, syl[seed % len(syl)])
        if lead_name == 'liquid':
            return liquid(m, dur, v, seed)
        if lead_name == 'pluck':
            return trance_pluck(m, dur, v, seed)
        if lead_name == 'darksaw':
            return darksaw(m, dur, v, seed, cut=spec.get('lead_cut', 900))
        if lead_name == 'saw':  # supersaw lead (Perihelion's voice), darker filter
            return T.lead_note(s, m, d, v, seed, spec.get('bright', 0.7))
        if lead_name == 'brass':
            return synth_brass(m, dur, v, seed)
        if lead_name == 'choir':  # theme sung by the full choir: melody, a third below, and the men an octave down
            con, vw = syllable(spec['syllables'][seed % len(spec['syllables'])])
            top, a = singers(m, dur, vw, seed, 6, 0.06, 0.5, con)
            mid, _ = singers(h if h is not None else spec['third'](m), dur, vw, seed + 500, 5, 0.06, 0.5, con)
            low, _ = singers(m - 12 if m - 12 >= 50 else m - 12, dur, vw, seed + 900, 6, 0.06, 0.5, con)
            n = max(top.shape[1], mid.shape[1], low.shape[1])
            out = np.zeros((2, n), np.float32)
            for x, g in ((top, 1.0), (mid, 0.55), (low, 0.75)):
                out[:, : x.shape[1]] += x * g
            return out * v * 0.8, a
        raise ValueError(lead_name)

    def chord_at(t):
        return next(c for c in chs if c['beat'] <= t + 1e-6 < c['beat'] + c['len'])

    def theme_ev(version):
        ev = []
        for sec, kind in enumerate(plan):
            if sec not in spec['theme_sections']:
                continue
            for c in range(4):
                cells = spec['theme'](kind, c, version) or []
                if version == 'vary' and c in (1, 3):
                    cells = anticipate(cells)
                up = 12 if version == 'soar' and c in (1, 3) and sec == spec['theme_sections'][-1] and lead_name != 'choir' else 0
                ev += cells_to_events(cells, sec * 32 + c * 8, up=up + spec.get('theme_shift', 0))
                if version == 'soar' and sec in spec['theme_sections'][-2:] and lead_name != 'choir':
                    pcs = {n % 12 for n in spec['harm'][kind][c][1]} | set(spec.get('scale_pcs', {}).get(kind, []))
                    ev += [(t, third_below(m, pcs), d, v * 0.5) for t, m, d, v in cells_to_events(cells, sec * 32 + c * 8, up=up + spec.get('theme_shift', 0))]
        return ev

    def v_lead(version):
        fx = lambda x: S.reverb(S.delay(x, B, spec.get('lead_delay', 0.75), 0.3, 0.2), spec.get('lead_room', 0.3), 2.8, 6500)
        if lead_name == 'choir':  # vowels land on the beat; consonants start just before it
            b = song.buf(2)
            ev = theme_ev(version)
            for i, (t, m, d, v) in enumerate(ev):
                h = chord_third(m, chord_at(t)['notes']) if spec.get('chord_thirds') else None
                x, a = lead_voice(song, m, d, v, i, h)
                S.place(b, x, song.s(t) - a)
            if spec.get('descant'):  # sopranos above the theme: chord tones, a half bar each, resting when the theme is too high
                for j, (t, m, d) in enumerate(descant_events(theme_ev('base'), chord_at, spec['theme_sections'])):
                    x, a = singers(m, d * B * 0.97, 'oo', 9000 + j, 5, 0.18, 0.6, '', 1.0)
                    S.place(b, x * spec.get('descant_gain', 0.5), song.s(t) - a)
            if version == 'soar' and not spec.get('descant'):  # a high descant pedal on each cell's first note in the last two theme sections
                for sec in spec['theme_sections'][-2:]:
                    for c in range(4):
                        cells = spec['theme'](plan[sec], c, 'base') or []
                        if cells:
                            m = cells[0][1] + 12 if cells[0][1] + 12 <= 88 else cells[0][1]
                            x, a = singers(m, 8 * B * 0.95, 'ah', 7000 + sec * 4 + c, 6, 0.3, 0.8, '', 1.0)
                            S.place(b, x * 0.45, song.s(sec * 32 + c * 8) - a)
            return T.finish(song, b, 2, lambda x: S.reverb(x, 0.55, 4.5, 6000)) * D ** 0.4
        return line(song, theme_ev(version), lead_voice, fx=fx) * D ** 0.4

    def v_voice(version):
        return spec['voice'](song, chs, modes, version)

    def v_heavy(_):
        ev = [(t, m - 12, d, v) for t, m, d, v in theme_ev('base') if int(t // 32) in spec['heavy_sections']]
        hv = spec.get('heavy', 'saw')
        if hv == 'organ':
            b = song.buf(2)
            for t, m, d, v in ev:
                S.place(b, S.organ([m, m - 12], d * B, 'full', int(t * 4)), song.s(t))
            return S.reverb(b, 0.35, 3.5, 5000)[:, : song.loop_n] * D ** 0.6
        if hv == 'brass':
            b = song.buf(2)
            for i, (t, m, d, v) in enumerate(ev):
                S.place(b, S.brass_section(m, d * B, i, 4, 0.9, 0.03, 1.4) * v, song.s(t))
            return S.reverb(b, 0.3, 2.5, 5000)[:, : song.loop_n] * D ** 0.6
        b = line(song, ev, lambda s, m, d, v, seed: S.sat(darksaw(m, d * B, v, seed) * 1.2, 2.2))
        return S.reverb(b, 0.2, 1.8, 7000)[:, : song.loop_n] * D ** 0.7

    def v_counter(_):  # a second line: moves while the theme holds, holds while it moves, an octave or more away
        ev = []
        for sec, kind in enumerate(plan):
            if sec in spec.get('counter_sections', spec['theme_sections']):
                for c in range(4):
                    ev += cells_to_events(spec['counter'](kind, c) or [], sec * 32 + c * 8, vel=0.9)
        cv = spec.get('counter_voice', 'cello')
        b = song.buf(2)
        for i, (t, m, d, v) in enumerate(ev):
            if cv == 'cello':
                x = S.stereo(S.cello(m, d * B, i, 0.9, 0.06) + 0.35 * S.cello(m - 12, d * B, i + 300, 0.7, 0.08), 0.15 * (-1) ** i)
            elif cv == 'brass':
                x = S.brass_section(m, d * B, i, 4, 1.1, 0.03, 1.3)
            else:
                x = darksaw(m, d * B, v, i, cut=spec.get('counter_cut', 700), env=2400)
            S.place(b, x * v, song.s(t))
        return T.finish(song, b, 2, lambda x: S.reverb(x, spec.get('counter_room', 0.35), 3.0, 5000)) * D ** 0.5

    def v_answer(_):  # call and response: a short figure in the gaps the theme leaves
        ev = []
        for sec, kind in enumerate(plan):
            hooked = sec in spec['theme_sections']
            for c in range(4):
                ch = chs[sec * 4 + c]
                ev += cells_to_events(spec['answer'](kind, c, ch['notes'], hooked) or [], sec * 32 + c * 8, vel=0.85)
        av = spec.get('answer_voice', 'fm')
        b = song.buf(2)
        for i, (t, m, d, v) in enumerate(ev):
            if av == 'fm':
                x = S.stereo(_fm_pluck(m, d * B + 0.25, v, i), 0.35 * (-1) ** i)
            elif av == 'darksaw':
                x = darksaw(m, d * B, v, i, cut=1100, env=3000)
            else:
                x = S.stereo(T.pluck(song, m, d, v, i, 0.4), 0.3 * (-1) ** i)
            S.place(b, x, song.s(t))
        return T.finish(song, b, 2, lambda x: S.reverb(S.delay(x, B, 0.75, 0.35, 0.25), 0.3, 2.6, 6000)) * D ** 0.5

    def v_tension(_):  # low-health layer: the dominant pulsing in 8ths under a slowly widening semitone cluster
        b = song.buf(2)
        for sec, kind in enumerate(plan):
            d = fold(spec['dom'][kind], 40)
            for st in range(0, 128, 2):
                S.place(b, S.stereo(T.bass_note(song, d + 12, 0.35, 0.5 + 0.5 * (st % 8 == 0), st, 260, 900 + 18 * (st % 32), 2.6)), song.s(sec * 32 + st / 4))
            n = song.s(32)
            t = np.arange(n) / SR
            cl = sum(S.sine_osc(np.full(n, S.hz(d + 36 + k) * (1 + 0.002 * k * t / t[-1])), k) for k in (0, 1))
            S.place(b, S.stereo(cl * (0.3 + 0.7 * t / t[-1]) * 0.12, 0.3 * (-1) ** sec), song.s(sec * 32))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.3, 2.4, 3500))

    def v_chrono(_):  # time stretching: each chord frozen, its pitch sagging a little, a slowing pulse beneath
        b = song.buf(2)
        for ch in chs:
            n = song.s(ch['len'])
            t = np.arange(n) / SR
            sag = 2 ** (-0.35 * (t / t[-1]) ** 2 / 12)
            acc = sum(S.sine_osc(S.hz(m + 24) * sag, k * .3) * (0.6 if k else 1) + 0.25 * S.sine_osc(S.hz(m + 31) * sag, k) for k, m in enumerate(ch['notes']))
            env = np.minimum(1, t / 0.6) * np.minimum(1, (t[-1] - t) / 0.4)
            S.place(b, S.stereo(acc * env * 0.18, 0.4 * (-1) ** ch['c']), song.s(ch['beat']))
            gaps = [0, 1.0, 2.25, 3.75, 5.5]  # heartbeat-like pulses spreading apart
            for g in gaps:
                if g < ch['len']:
                    S.place(b, S.stereo(S.heartbeat(0.6, ch['c']) * 0.4), song.s(ch['beat'] + g))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.65, 5.5, 6500))

    def v_ovr(_):  # overdrive: a rising endless tone over a pumping low fifth
        b = song.buf(2)
        for sec, kind in enumerate(plan):
            r = fold(spec['harm'][kind][0][0])
            S.place(b, shepard(32 * B, sec), song.s(sec * 32))
            for st in range(0, 128, 2):
                S.place(b, S.stereo(T.bass_note(song, r + (7 if st % 8 == 6 else 0), 0.4, 0.8, st, 220, 700, 3.0)), song.s(sec * 32 + st / 4))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.3, 2.2, 3500))

    def v_fx(_):
        b = song.buf(2)
        for sec in range(nsec):
            md, prev = modes[sec], modes[sec - 1]
            if md in ('dnb', 'roll') and prev not in ('dnb', 'roll'):
                S.place(b, S.crash(), song.s(sec * 32))
                S.place(b, S.impact(), song.s(sec * 32))
                if spec.get('braam'):
                    S.place(b, braam(fold(spec['harm'][plan[sec]][0][0]) + 12, 3.0, sec) * 0.8, song.s(sec * 32))
            nxt = modes[(sec + 1) % nsec]
            if nxt in ('dnb', 'roll') and md not in ('dnb', 'roll'):
                S.place(b, shepard(8 * B, 70 + sec) * 0.8 if spec.get('braam') else S.riser(8 * B, 70 + sec, 250, 10000), song.s(sec * 32 + 24))
            if md in ('none', 'half', 'build') and prev in ('dnb', 'roll'):
                S.place(b, S.downlifter(), song.s(sec * 32))
            if md in ('dnb', 'roll') and sec % 2:
                S.place(b, S.crash(1.8, 60 + sec) * 0.6, song.s(sec * 32 + 16))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.3, 2.6, 6000))

    RR = run_rules()

    def L(*a, gainDb=0.0, **k):  # -0.5 dB on every layer, with the drum cuts below: peak ~0.8 at Perihelion's loudness
        song.layer(*a, gainDb=gainDb - 0.5 + spec.get('trim', 0.0), **k)
    quiet = dict(pause=0, cards=0)
    L('kick', 'Kick', 'Two-step kick in the drops, half-time elsewhere', 1, RR['pulse'], [('base', 0, 1, v_kick)], gainDb=-1.0)
    L('snare', 'Snare', 'Drum-and-bass backbeat (2 and 4), half-time on 3; snare-roll builds and fills into drops', 2, RR['pulse'], [('base', 0, 1, v_snare)], gainDb=-5.5)
    L('break', 'Break', 'Ghost-snare break in the drops; chopped jungle take from 4:00', 2, RR['perc'], [('base', 0, 1, v_break), ('chop', 240, 1, v_break)], gainDb=-10)
    L('hats', 'Hats', 'Off-beat hats and shakers; ride take from 3:00', 2, RR['time'], [('base', 0, 1, v_hats), ('ride', 180, 1, v_hats)], gainDb=-8)
    if spec.get('perc'):
        L('perc', spec.get('perc_label', 'Percussion'), spec.get('perc_role', 'Rolling toms'), 2, RR['backbeat'], [('base', 0, 1, v_perc)], gainDb=spec.get('perc_gain', -7))
    L('sub', 'Sub', 'Sine sub on the roots, locked to the kick', 1, RR['bed'], [('base', 0, 1, v_sub)], gainDb=0)
    L('bass', 'Bass', 'Bass; takes change at ' + ', '.join(f"{n} ({m // 60}:{m % 60:02d})" for n, m in spec['bass']), 1,
      RR['drive'], [(n, m, 1, v_bass) for n, m in spec['bass']], gainDb=spec.get('bass_gain', -5))
    L('chords', spec.get('chords_label', 'Chords'), spec.get('chords_role', 'Harmony'), 2, RR['pad'], [('base', 0, 1, v_chords)], gainDb=spec.get('chords_gain', -9))
    L('arp', 'Arp', 'Synthwave sequence; second pattern later in the run', 2, RR['arp'], [(n, m, 1, v_arp) for n, _, _, _, _, m in spec['arp']], gainDb=spec.get('arp_gain', -13))
    L('lead', spec.get('lead_label', 'Theme'), spec.get('lead_role', 'The one theme') + '; anticipation take after 2:00, soaring take after 7:00; muffles at low health', 2,
      RR['hook'], [('base', 0, 1, v_lead), ('vary', 120, 1, v_lead), ('soar', 420, 1, v_lead)], gainDb=spec.get('lead_gain', -6))
    if spec.get('voice'):
        L('voice', spec.get('voice_label', 'Voices'), spec.get('voice_role', 'Choir'), 2, spec.get('voice_rules', RR['answer']), [('base', 0, 1, v_voice)], gainDb=spec.get('voice_gain', -6), smoothing=.4)
    if spec.get('counter'):
        late = T.rules(((0, 0), (.3, 0), (.5, 1)), ((0, 0), (300, 0), (330, 1)), quiet)
        L('counter', spec.get('counter_label', 'Counter-line'), spec.get('counter_role', 'Second line against the theme'), 2,
          late if spec.get('counter_late') else RR['hook'], [('base', 0, 1, v_counter)], gainDb=spec.get('counter_gain', -10), smoothing=.3)
    if spec.get('answer'):
        L('answer', spec.get('answer_label', 'Answer'), spec.get('answer_role', 'Call and response in the gaps of the theme'), 2, RR['answer'], [('base', 0, 1, v_answer)],
          gainDb=spec.get('answer_gain', -10), smoothing=.2)
    if spec.get('heavy', 'saw'):
        L('heavy', 'Heavy', 'The theme an octave down, driven; kill bursts and high health', 2, RR['heavy'], [('base', 0, 1, v_heavy)], gainDb=-9, smoothing=.18)
    L('tension', 'Tension', 'Dominant pulse and a widening semitone cluster; rises as health falls', 2, RR['tension'], [('base', 0, 1, v_tension)], gainDb=-9, smoothing=1.0)
    L('chrono', 'Chrono', 'Frozen chords sagging in pitch and spreading heartbeats while aiming in slowed time', 2, RR['chrono'], [('base', 0, 1, v_chrono)], gainDb=-10, smoothing=.25)
    L('ovr', 'Overdrive', 'Endless rising tone over a pumping low fifth during OVR', 2, RR['ovr'], [('base', 0, 1, v_ovr)], gainDb=-10, smoothing=.25)
    L('fx', 'FX', 'Crashes and impacts on each drop, risers into them, downlifters out', 2, RR['fx'], [('base', 0, 1, v_fx)], gainDb=-11)
    assert len(song.layers) <= 16
    song.hook_events = theme_ev
    song.answer_events = lambda v='base': []
    return song


def chord_third(m, notes):
    """Harmony note for the choir's middle part: the nearest chord tone 3-5 semitones below m (2 if nothing else)."""
    pcs = {n % 12 for n in notes}
    for k in (3, 4, 5, 2):
        if (m - k) % 12 in pcs:
            return m - k
    return m - 12


def descant_events(theme, chord_at, sections, top=86, step=2.0):
    """Soprano descant above a theme: one chord tone per half bar, at least a minor third above every theme note
    sounding then, at most `top`, nearest to the previous descant note; rests where no such tone exists. Repeats merge."""
    out, prev = [], None
    for sec in sections:
        for k in range(16):
            t0 = sec * 32 + k * step
            sounding = [m for t, m, d, _ in theme if t < t0 + step and t + d > t0]
            if not sounding:
                prev = None
                continue
            lo = max(sounding) + 3
            pcs = {n % 12 for n in chord_at(t0)['notes']}
            cand = [m for m in range(lo, top + 1) if m % 12 in pcs]
            if not cand:
                prev = None
                continue
            m = min(cand, key=lambda x: abs(x - (prev if prev is not None else cand[0])))
            if out and prev == m and abs(out[-1][0] + out[-1][2] - t0) < 1e-6:
                out[-1] = (out[-1][0], m, out[-1][2] + step)
            else:
                out.append((t0, m, step))
            prev = m
    return out


def anticipate(cells):
    """Anticipation take: the second bar's downbeat note arrives an 8th early (steps 14-15 give way)."""
    out = []
    for s, m, l in cells:
        if 14 <= s < 16:
            continue
        if s == 16:
            s, l = 14, l + 2
        elif s < 14 < s + l:
            l = 14 - s
        out.append((s, m, l))
    return out


def _fm_pluck(m, dur, v=1.0, seed=0):
    n = int((dur + 0.3) * SR)
    t = np.arange(n) / SR
    f = S.hz(m)
    x = np.sin(2 * np.pi * f * t + 2.5 * np.exp(-t / 0.06) * np.sin(2 * np.pi * f * 2 * t)) * np.exp(-t / 0.16)
    return (x * v * 0.8).astype(np.float32)


# ============================================================ shared voice/perc layers
def tom_rolls(song, chs, modes, sections=None, taiko=True):
    """Rolling drums (Away technique): 16th tom rolls rising over the last 2 bars before each drop, taiko on drop downbeats."""
    b = song.buf(2)
    B = song.beat
    n = len(modes)
    toms = [S.tom(m, 0.35, 60 + k) for k, m in enumerate((43, 45, 48, 50, 52, 55))]
    tk = S.taiko(0.9, 52, 3)
    for sec in range(n):
        md, nxt = modes[sec], modes[(sec + 1) % n]
        if nxt in ('dnb', 'roll') and md not in ('dnb', 'roll'):
            for st in range(32):
                S.place(b, S.stereo(toms[min(5, st // 6)] * (0.35 + 0.65 * st / 31), -0.5 + st / 31), song.s(sec * 32 + 24 + st / 4))
        if md in ('dnb', 'roll'):
            for bar in range(8):
                S.place(b, S.stereo(tk * (1.0 if bar % 4 == 0 else 0.6), 0.0), song.s(sec * 32 + bar * 4))
                if bar % 2 == 1:
                    for k, st in enumerate((12, 13, 14, 15)):
                        S.place(b, S.stereo(toms[2 + k % 3] * 0.5, 0.3 - 0.2 * k), song.s(sec * 32 + bar * 4 + st / 4))
        elif md == 'half':  # war-drum ostinato under the half-time groove
            for bar in range(8):
                for st, v in ((0, 1.0), (3, .5), (6, .7), (8, .9), (11, .45), (14, .6)):
                    S.place(b, S.stereo(toms[0 if st in (0, 8) else 1] * v, 0.15 * np.sin(st)), song.s(sec * 32 + bar * 4 + st / 4))
    return T.finish(song, b, 2, lambda x: S.reverb(x, 0.35, 2.8, 5000))


def chant_layer(song, chs, sections, pattern, syllables, count=4, vib=0.6):
    """Choir chant: block chords on syllables in a rhythmic ostinato (no tune of its own: chord tones only)."""
    b = song.buf(2)
    k = 0
    for ch in chs:
        if ch['sec'] not in sections:
            continue
        notes = ch['notes']
        satb = [ch['root'] + 12, notes[0], notes[1], notes[2] + (12 if notes[2] < 64 else 0)]
        bars = int(ch['len'] // 4)
        for bar in range(bars):
            for st, ln, acc in pattern:
                con, vw = syllable(syllables[k % len(syllables)])
                k += 1
                x, a = choir_chord(satb, ln / 4 * song.beat, vw, k, count, 0.025, 0.25, con, vib)
                S.place(b, x * acc, song.s(ch['beat'] + bar * 4 + st / 4) - a)
    return T.finish(song, b, 2, lambda x: S.reverb(x, 0.5, 4.0, 6000))


def held_choir(song, chs, sections, vowel='oo', octave=0, male_drone=False, count=5):
    """Sustained choir chords (the haunting bed); optional low male drone on root and fifth."""
    b = song.buf(2)
    for i, ch in enumerate(chs):
        if ch['sec'] not in sections:
            continue
        notes = [m + octave for m in ch['notes']]
        x, _ = choir_chord(notes, ch['len'] * song.beat, vowel, i, count, 0.6, 1.2, '', 0.9)
        S.place(b, x, song.s(ch['beat']))
        if male_drone:
            y, _ = choir_chord([ch['root'], ch['root'] + 7], ch['len'] * song.beat, 'oh', 100 + i, 6, 0.8, 1.2, '', 0.5)
            S.place(b, y * 0.8, song.s(ch['beat']))
    return T.finish(song, b, 2, lambda x: S.reverb(x, 0.6, 5.5, 5500))


def syllable(syl):
    """'dah' -> ('d', 'ah'); 'oh' -> ('', 'oh'). r and l sound as a soft d."""
    if syl in FEMALE:
        return '', syl
    con, vw = syl[0], syl[1:]
    assert vw in FEMALE, syl
    return ('d' if con in 'rl' else con if con in 'ktdmns' else ''), vw


def third_in(pcs):
    """Diatonic third below in a pitch-class set."""
    def f(m):
        below = [x for x in range(m - 5, m - 2) if x % 12 in pcs]
        return below[-1] if below else m - 3
    return f


def sh(cells, k):
    return [(s, m + k, l) for s, m, l in cells]


# ============================================================ the ten tracks
# ---------------------------------------------------------------- 2. Magnetar (choir; "Away" technique)
# 168 BPM, D minor with the Phrygian E-flat. A dead star's field tearing at everything; the choir is its voice.
# Terror to triumph inside one loop: a chanted dread (Dm Eb Dm C), the theme sung by the full choir over rolling
# drums and organ ("fire": Dm Bb Gm A), then the same theme turned major ("rebirth": F C Bb A) and back.
MG_HARM = {
    'dread': [(38, [62, 65, 69]), (39, [63, 67, 70]), (38, [62, 65, 69]), (36, [64, 67, 72])],
    'fire': [(38, [62, 65, 69]), (34, [62, 65, 70]), (43, [62, 67, 70]), (33, [61, 64, 69])],
    'rebirth': [(41, [60, 65, 69]), (36, [60, 64, 67]), (34, [62, 65, 70]), (33, [61, 64, 69])],
}
MG_THEME = [  # long notes: quarter = 4 sixteenths
    [(0, 74, 4), (4, 69, 4), (8, 74, 2), (10, 75, 2), (12, 77, 8), (20, 75, 4), (24, 74, 8)],
    [(0, 74, 4), (4, 70, 4), (8, 74, 2), (10, 77, 2), (12, 79, 8), (20, 77, 4), (24, 74, 8)],
    [(0, 74, 4), (4, 70, 4), (8, 74, 2), (10, 77, 2), (12, 79, 8), (20, 77, 4), (24, 79, 8)],
    [(0, 81, 8), (8, 79, 4), (12, 77, 4), (16, 76, 4), (20, 73, 4), (24, 76, 8)],
]
MG_REBIRTH = [
    [(0, 77, 4), (4, 72, 4), (8, 77, 2), (10, 79, 2), (12, 81, 8), (20, 79, 4), (24, 77, 8)],
    [(0, 76, 4), (4, 72, 4), (8, 76, 2), (10, 79, 2), (12, 84, 8), (20, 79, 4), (24, 76, 8)],
    [(0, 77, 4), (4, 74, 4), (8, 77, 2), (10, 79, 2), (12, 82, 8), (20, 81, 4), (24, 79, 8)],
    [(0, 81, 8), (8, 79, 4), (12, 77, 4), (16, 76, 4), (20, 73, 4), (24, 76, 8)],
]
MG_THEME[1] = [(0, 74, 4), (4, 70, 4), (8, 74, 2), (10, 77, 2), (12, 82, 8), (20, 81, 4), (24, 77, 8)]  # over Bb: reach to the Bb
MG_THEME[2] = [(0, 74, 4), (4, 70, 4), (8, 74, 2), (10, 77, 2), (12, 79, 8), (20, 77, 4), (24, 79, 8)]  # over Gm


def mg_theme(kind, c, version):
    return MG_THEME[c] if kind == 'fire' else MG_REBIRTH[c] if kind == 'rebirth' else []


# ---------------------------------------------------------------- 6. Barycenter (Koven / Maduk)
# 175 BPM liquid drum and bass, F minor. Two bodies orbiting a point neither occupies. Rolled piano chords, rolling
# liquid bass, bright Koven-style stabs in the drops; the theme is a gliding liquid lead. Fm Eb Db C (the descent
# never stops); the lift Ab Eb Bbm C ends on C into F minor.
BC_HARM = {
    'home': [(41, [56, 60, 63, 67]), (39, [55, 58, 63, 65]), (37, [56, 60, 61, 65]), (36, [55, 60, 64, 67])],
    'lift': [(44, [56, 60, 63, 67]), (39, [55, 58, 63, 67]), (46, [58, 61, 65, 68]), (36, [55, 60, 64, 67])],
}
BC_THEME = [
    [(0, 72, 2), (2, 77, 4), (6, 79, 2), (8, 80, 4), (12, 82, 2), (14, 80, 2), (16, 79, 6), (22, 77, 2), (24, 75, 4), (28, 72, 4)],
    [(0, 70, 2), (2, 75, 4), (6, 77, 2), (8, 79, 4), (12, 82, 2), (14, 79, 2), (16, 77, 6), (22, 75, 2), (24, 77, 8)],
    [(0, 68, 2), (2, 73, 4), (6, 75, 2), (8, 77, 4), (12, 80, 2), (14, 77, 2), (16, 75, 6), (22, 73, 2), (24, 72, 8)],
    [(0, 67, 2), (2, 72, 4), (6, 74, 2), (8, 76, 4), (12, 79, 2), (14, 77, 2), (16, 76, 6), (22, 74, 2), (24, 76, 8)],
]
BC_LIFT = [
    [(0, 75, 2), (2, 80, 4), (6, 82, 2), (8, 84, 4), (12, 87, 2), (14, 84, 2), (16, 82, 6), (22, 80, 2), (24, 79, 8)],
    [(0, 75, 2), (2, 79, 4), (6, 82, 2), (8, 84, 4), (12, 82, 2), (14, 79, 2), (16, 77, 6), (22, 79, 2), (24, 82, 8)],
    [(0, 73, 2), (2, 77, 4), (6, 80, 2), (8, 82, 4), (12, 85, 2), (14, 82, 2), (16, 80, 6), (22, 77, 2), (24, 77, 8)],
    [(0, 72, 2), (2, 74, 4), (6, 76, 2), (8, 79, 4), (12, 77, 2), (14, 76, 2), (16, 74, 6), (22, 72, 2), (24, 76, 8)],
]


def bc_theme(kind, c, version):
    return BC_THEME[c] if kind == 'home' else BC_LIFT[c] if kind == 'lift' else []


def barycenter(**over):
    return fusion_track({**dict(
        id='barycenter', title='Barycenter', bpm=175, plan=['home', 'home', 'home', 'home', 'home', 'lift', 'lift', 'home'], harm=BC_HARM,
        drums=['half', 'roll', 'dnb', 'roll', 'none', 'build', 'roll', 'dnb'], theme=bc_theme, theme_sections=[1, 2, 3, 5, 6, 7], heavy_sections={6, 7},
        lead='liquid', lead_label='Liquid lead', lead_role='Gliding liquid lead', chords='piano', chords_label='Piano', chords_role='Rolled piano chords and off-beat upper notes over a soft pad',
        chords_gain=-8, bass=[('roll', 0), ('reese', 200), ('growl', 480)], growl_rate=0.5, arp_in_break=True,
        arp=[('up', [0, 1, 2, 3, 2, 1, 0, 3], 4, 12, 'fm', 0), ('wide', [0, 3, 1, 2], 4, 24, 'fm', 300)],
        voice=lambda s, c, m, v: _stab_layer(s, c, m), voice_label='Stabs', voice_role='Bright side-chained chord stabs in the drops', voice_rules=run_rules()['drive'], voice_gain=-11,
        dom={'home': 48, 'lift': 48}, scale_pcs={'home': [5, 7, 8, 10, 0, 1, 3, 4], 'lift': [8, 10, 0, 1, 3, 5, 7, 4]}), **over})


def _stab_layer(song, chs, modes, dark=()):
    b = song.buf(2)
    for i, ch in enumerate(chs):
        if modes[ch['sec']] not in ('dnb', 'roll'):
            continue
        for st in (0, 3, 6, 10, 14, 16, 19, 22, 26, 30):
            if st < ch['len'] * 4:
                lift = 0 if ch['kind'] in dark else 12
                S.place(b, stab_chord([m + lift for m in ch['notes'][1:]], 0.14, 0.9 if st % 16 == 0 else 0.7, i * 3 + st, 3200 if ch['kind'] in dark else 7000), song.s(ch['beat'] + st / 4))
    return T.finish(song, b, 2, lambda x: S.reverb(S.delay(x, song.beat, 0.75, 0.3, 0.2), 0.25, 2.2, 7000))


# ---------------------------------------------------------------- 7. Quasar (darksynth x jungle)
# 160 BPM, G minor with a Phrygian A-flat. A galactic core firing a jet. Galloping sequenced bass, chopped jungle
# breaks, a distorted saw riff, brass stabs on the accents. Gm Eb Gm D; the surge is a fourth up (Cm Ab Cm G),
# and the climax's D major leads back into G minor.
QS_HARM = {
    'home': [(43, [55, 58, 62]), (39, [55, 58, 63]), (43, [55, 58, 62]), (38, [54, 57, 62])],
    'phry': [(43, [55, 58, 62]), (44, [56, 60, 63]), (43, [55, 58, 62]), (38, [54, 57, 62])],
    'surge': [(48, [60, 63, 67]), (44, [60, 63, 68]), (48, [60, 63, 67]), (43, [59, 62, 67])],
}
QS_THEME = [
    [(0, 67, 2), (2, 70, 2), (4, 74, 2), (6, 79, 4), (10, 77, 2), (12, 74, 2), (14, 77, 2), (16, 79, 4), (20, 81, 2), (22, 82, 4), (26, 81, 2), (28, 77, 4)],
    [(0, 67, 2), (2, 70, 2), (4, 75, 2), (6, 79, 4), (10, 77, 2), (12, 75, 2), (14, 74, 2), (16, 75, 4), (20, 77, 2), (22, 79, 4), (26, 77, 2), (28, 74, 4)],
    [(0, 67, 2), (2, 70, 2), (4, 74, 2), (6, 79, 4), (10, 77, 2), (12, 74, 2), (14, 77, 2), (16, 79, 4), (20, 82, 2), (22, 86, 4), (26, 84, 2), (28, 82, 4)],
    [(0, 74, 2), (2, 78, 2), (4, 81, 2), (6, 86, 4), (10, 84, 2), (12, 81, 2), (14, 78, 2), (16, 81, 4), (20, 79, 2), (22, 78, 4), (26, 75, 2), (28, 74, 4)],
]


def qs_theme(kind, c, version):
    if kind == 'home':
        return QS_THEME[c]
    if kind == 'phry':
        return QS_THEME[c] if c != 1 else [(0, 67, 2), (2, 72, 2), (4, 75, 2), (6, 80, 4), (10, 79, 2), (12, 75, 2), (14, 72, 2), (16, 75, 4), (20, 79, 2), (22, 80, 4), (26, 79, 2), (28, 75, 4)]
    if kind == 'surge':
        return sh(QS_THEME[(0, 1, 0, 3)[c]], -7 if c == 3 else 5)
    return []


def _brass_hits(song, chs, modes):
    b = song.buf(2)
    for i, ch in enumerate(chs):
        if modes[ch['sec']] not in ('dnb', 'roll'):
            continue
        for st, ln in ((0, 3), (6, 2), (14, 2)):
            for k, m in enumerate(ch['notes'][:2]):
                S.place(b, S.brass_section(m, ln / 4 * song.beat, i * 5 + k + st, 3, 1.3, 0.01, 1.2) * 0.6, song.s(ch['beat'] + st / 4))
    return T.finish(song, b, 2, lambda x: S.reverb(x, 0.3, 2.0, 5000))


def quasar(**over):
    return fusion_track({**dict(
        id='quasar', title='Quasar', bpm=160, plan=['home', 'home', 'home', 'phry', 'surge', 'surge', 'phry', 'home'], harm=QS_HARM,
        drums=['half', 'roll', 'dnb', 'roll', 'build', 'roll', 'dnb', 'roll'], theme=qs_theme, theme_sections=[1, 2, 3, 5, 6, 7], heavy_sections={3, 6, 7},
        lead='darksaw', lead_label='Saw riff', lead_role='Distorted saw riff', chords='brass', pad_cut=1100, chords_label='Dark pad', chords_role='Low synth brass bed',
        bass=[('gallop', 0), ('growl', 240), ('reese', 480)], growl_rate=1.0,
        arp=[('up', [0, 1, 2, 3, 2, 1], 4, 12, 'squelch', 0), ('climb', [0, 1, 2, 3, 4, 5, 4, 3], 4, 12, 'squelch', 300)], arp_gain=-14,
        voice=lambda s, c, m, v: _brass_hits(s, c, m), voice_label='Brass hits', voice_role='Brass stabs on the accents in the drops', voice_rules=run_rules()['drive'], voice_gain=-10,
        dom={'home': 50, 'phry': 50, 'surge': 43}, scale_pcs={'home': [7, 9, 10, 0, 2, 3, 5, 6], 'phry': [7, 8, 10, 0, 2, 3, 5, 6], 'surge': [0, 2, 3, 5, 7, 8, 10, 11]},
        kick=dict(punch=1.3, length=0.42, tone=47, click=0.9, drive=3.0)), **over})


# ---------------------------------------------------------------- 8. Syzygy (Hans Zimmer x drum and bass)
# 168 BPM, C minor. Three bodies falling into line. A 16th string ostinato drives everything; the theme is four
# notes on synth brass, held long; braams and an endless rising tone mark each drop. The bass walks down
# C Bb Ab G under the chords (lament), the rise is Ab Eb Bb G, and every loop ends on G.
SZ_HARM = {
    'home': [(36, [60, 63, 67]), (34, [58, 63, 67]), (32, [60, 63, 68]), (31, [59, 62, 67])],
    'rise': [(44, [60, 63, 68]), (39, [58, 63, 67]), (46, [58, 62, 65]), (43, [59, 62, 67])],
}
SZ_THEME = [
    [(0, 67, 4), (4, 72, 4), (8, 74, 4), (12, 75, 12), (24, 74, 4), (28, 72, 4)],
    [(0, 67, 4), (4, 72, 4), (8, 74, 4), (12, 77, 12), (24, 75, 4), (28, 74, 4)],
    [(0, 68, 4), (4, 72, 4), (8, 75, 4), (12, 79, 12), (24, 77, 4), (28, 75, 4)],
    [(0, 79, 8), (8, 77, 4), (12, 75, 4), (16, 74, 8), (24, 71, 8)],
]
SZ_RISE = [
    [(0, 72, 4), (4, 75, 4), (8, 79, 4), (12, 80, 12), (24, 79, 4), (28, 75, 4)],
    [(0, 70, 4), (4, 75, 4), (8, 79, 4), (12, 82, 12), (24, 79, 4), (28, 77, 4)],
    [(0, 70, 4), (4, 74, 4), (8, 77, 4), (12, 82, 12), (24, 80, 4), (28, 77, 4)],
    [(0, 79, 8), (8, 81, 4), (12, 83, 4), (16, 86, 8), (24, 83, 8)],
]


def sz_theme(kind, c, version):
    return SZ_THEME[c] if kind == 'home' else SZ_RISE[c] if kind == 'rise' else []


def syzygy(**over):
    return fusion_track({**dict(
        id='syzygy', title='Syzygy', bpm=168, plan=['home', 'home', 'home', 'home', 'rise', 'rise', 'home', 'home'], harm=SZ_HARM,
        drums=['half', 'half', 'dnb', 'roll', 'half', 'build', 'dnb', 'roll'], theme=sz_theme, theme_sections=[1, 2, 3, 4, 5, 6, 7], heavy_sections={3, 6, 7},
        lead='brass', lead_label='Synth brass theme', lead_role='Four-note theme held long on CS-80-style synth brass', chords='strings', chords_gain=-7,
        chords_label='String ostinato', chords_role='16th spiccato strings on the chord, held high strings over them', braam=True,
        bass=[('octave', 0), ('reese', 200), ('growl', 460)], growl_rate=0.5,
        arp=[('up', [0, 1, 2, 1], 4, 12, 'fm', 0), ('three', [0, 2, 1], 4, 24, 'fm', 300)], arp_gain=-15,
        perc=lambda s, c, m: _taiko_hits(s, c, m), perc_label='Taiko', perc_role='Taiko on every bar, doubled into the drops', perc_gain=-7,
        heavy='brass', low=31, dom={'home': 43, 'rise': 43}, scale_pcs={'home': [0, 2, 3, 5, 7, 8, 10, 11], 'rise': [8, 10, 0, 1, 3, 5, 7, 2, 11]},
        kick=dict(punch=1.25, length=0.4, tone=46, click=0.7, drive=2.4)), **over})


def _taiko_hits(song, chs, modes):
    b = song.buf(2)
    tk, lo = S.taiko(1.0, 50, 7), S.taiko(1.4, 40, 8)
    for sec, md in enumerate(modes):
        for bar in range(8):
            b0 = sec * 32 + bar * 4
            S.place(b, S.stereo(lo if bar % 4 == 0 else tk * 0.7, -0.2), song.s(b0))
            if md in ('dnb', 'roll') or (md == 'build' and bar >= 4):
                for st, v in ((6, .6), (8, .8), (14, .5)):
                    S.place(b, S.stereo(tk * v, 0.25), song.s(b0 + st / 4))
    return T.finish(song, b, 2, lambda x: S.reverb(x, 0.4, 3.2, 4000))


# ---------------------------------------------------------------- 9. Ergosphere (choir; "Away" technique, haunting)
# 175 BPM, C-sharp minor. Outside a spinning black hole nothing can stand still. A haunting high choir carries the
# theme in long notes; men hold a low drone; sparse piano; tom rolls into each drop, where the full choir and a
# tearing reese take over. C#m G#m A F#m; the lift E B C#m A; the climax turns through G# back to C-sharp minor.
EG_HARM = {
    'home': [(37, [61, 64, 68]), (44, [59, 63, 68]), (45, [61, 64, 69]), (42, [61, 66, 69])],
    'cad': [(37, [61, 64, 68]), (44, [59, 63, 68]), (45, [61, 64, 69]), (44, [60, 63, 68])],
    'lift': [(40, [59, 64, 68]), (35, [59, 63, 66]), (37, [61, 64, 68]), (45, [61, 64, 69])],
}
EG_THEME = [
    [(0, 80, 8), (8, 76, 4), (12, 78, 4), (16, 80, 4), (20, 83, 4), (24, 80, 8)],
    [(0, 80, 8), (8, 75, 4), (12, 71, 4), (16, 75, 8), (24, 78, 8)],
    [(0, 81, 8), (8, 76, 4), (12, 78, 4), (16, 81, 4), (20, 85, 4), (24, 83, 8)],
    [(0, 81, 8), (8, 78, 8), (16, 76, 4), (20, 78, 4), (24, 73, 8)],
]
EG_CAD = [(0, 84, 8), (8, 80, 8), (16, 78, 4), (20, 75, 4), (24, 80, 8)]
EG_LIFT = [
    [(0, 83, 8), (8, 80, 4), (12, 76, 4), (16, 80, 4), (20, 83, 4), (24, 83, 8)],
    [(0, 78, 8), (8, 75, 4), (12, 71, 4), (16, 75, 8), (24, 81, 8)],
    [(0, 85, 8), (8, 80, 4), (12, 76, 4), (16, 80, 4), (20, 85, 4), (24, 83, 8)],
    [(0, 85, 8), (8, 81, 8), (16, 80, 4), (20, 78, 4), (24, 76, 8)],
]


def eg_theme(kind, c, version):
    if kind == 'home':
        return EG_THEME[c]
    if kind == 'cad':
        return EG_THEME[c] if c < 3 else EG_CAD
    if kind == 'lift':
        return EG_LIFT[c]
    return []


def ergosphere(**over):
    pcs = {1, 3, 4, 6, 8, 9, 11, 0}
    return fusion_track({**dict(
        id='ergosphere', title='Ergosphere', bpm=175, plan=['home', 'home', 'home', 'cad', 'home', 'lift', 'lift', 'cad'], harm=EG_HARM,
        drums=['half', 'build', 'roll', 'dnb', 'half', 'build', 'roll', 'dnb'], theme=eg_theme, theme_sections=[1, 2, 3, 5, 6, 7], heavy_sections={3, 6, 7},
        lead='choir', lead_label='Choir theme', lead_role='The theme sung by the full choir in long notes', syllables=['oh', 'ah', 'moh', 'eh', 'nah', 'oo'], third=third_in(pcs),
        chords='piano', chords_label='Piano', chords_role='Sparse rolled piano over a soft pad', chords_gain=-11,
        bass=[('reese', 0), ('roll', 220), ('growl', 470)], tear=1.0, growl_rate=0.5,
        arp=[('up', [0, 1, 2, 1], 2, 24, 'fm', 0), ('fast', [0, 1, 2, 3, 2, 1], 4, 24, 'fm', 300)], arp_gain=-16,
        perc=lambda s, c, m: tom_rolls(s, c, m), perc_label='Rolling drums', perc_role='Tom rolls into each drop, taiko on drop downbeats', perc_gain=-7,
        voice=lambda s, c, m, v: held_choir(s, c, set(range(8)), 'oo', 0, male_drone=True), voice_label='Haunting voices',
        voice_role='Held high choir "oo" and a low male drone under the whole song', voice_rules=run_rules()['pad'], voice_gain=-9,
        heavy='saw', lead_gain=-3, dom={'home': 44, 'cad': 44, 'lift': 47}), **over})


# ============================================================ Nov 8, round 2 (the Administrator's notes on the first drafts)
# The Administrator allowed Perihelion's working parts (a minor-third lift, the answer figure in the theme's gaps, the supersaw
# lead). Counter-lines follow the rules in docs/music/claude-tracks.md: an octave away, opposite rhythm and direction,
# a different sound, quieter than the theme, never on top of another melody.

# ---------------------------------------------------------------- Magnetar r2
# Rebirth discord: the choir's middle part took a fixed D-minor third and sang C-sharp over C major (chord_thirds
# now picks it from the chord). The organ doubling of the theme (full stops add fifths) is gone; in its place, a low
# cello line moves while the choir holds and holds while it moves.
MG_COUNTER = {
    'fire': [
        [(0, 62, 8), (8, 60, 4), (12, 57, 2), (14, 58, 2), (16, 57, 2), (18, 53, 2), (20, 55, 4), (24, 57, 2), (26, 53, 2), (28, 50, 4)],
        [(0, 58, 8), (8, 57, 4), (12, 53, 2), (14, 55, 2), (16, 53, 2), (18, 50, 2), (20, 53, 4), (24, 55, 2), (26, 57, 2), (28, 58, 4)],
        [(0, 55, 8), (8, 57, 4), (12, 58, 2), (14, 57, 2), (16, 55, 2), (18, 53, 2), (20, 50, 4), (24, 52, 2), (26, 53, 2), (28, 55, 4)],
        [(0, 57, 4), (4, 52, 4), (8, 57, 2), (10, 59, 2), (12, 61, 4), (16, 62, 4), (20, 64, 4), (24, 61, 4), (28, 57, 4)]],
    'rebirth': [
        [(0, 53, 8), (8, 55, 4), (12, 57, 2), (14, 55, 2), (16, 53, 2), (18, 52, 2), (20, 50, 4), (24, 48, 2), (26, 50, 2), (28, 52, 4)],
        [(0, 48, 8), (8, 52, 4), (12, 55, 2), (14, 53, 2), (16, 52, 2), (18, 50, 2), (20, 48, 4), (24, 50, 2), (26, 52, 2), (28, 53, 4)],
        [(0, 50, 8), (8, 53, 4), (12, 58, 2), (14, 57, 2), (16, 55, 2), (18, 53, 2), (20, 50, 4), (24, 52, 2), (26, 53, 2), (28, 52, 4)],
        [(0, 57, 4), (4, 52, 4), (8, 57, 2), (10, 59, 2), (12, 61, 4), (16, 62, 4), (20, 64, 4), (24, 61, 4), (28, 57, 4)]],
}


def magnetar():
    pcs = {0, 2, 4, 5, 7, 9, 10, 1}
    return fusion_track(dict(
        id='magnetar', title='Magnetar', bpm=168, plan=['dread', 'dread', 'fire', 'fire', 'dread', 'rebirth', 'rebirth', 'fire'], harm=MG_HARM,
        drums=['half', 'build', 'dnb', 'roll', 'half', 'build', 'dnb', 'roll'], theme=mg_theme, theme_sections=[2, 3, 5, 6, 7], heavy_sections=set(),
        lead='choir', lead_label='Choir theme', lead_role='The theme sung by the full choir (melody, a chord tone below, men an octave down)',
        syllables=['dah', 'mah', 'reh', 'oh', 'nah', 'teh', 'ah', 'kee'], third=third_in(pcs), chord_thirds=True,
        chords='organ', chords_label='Organ', chords_role='Pipe organ: principal in the half-time sections, full organ in the drops', chords_gain=-10,
        bass=[('reese', 0), ('growl', 200), ('octave', 450)], tear=0.7, growl_rate=0.5,
        arp=[('up', [0, 1, 2, 1], 4, 0, 'fm', 0), ('three', [0, 2, 1], 4, 12, 'fm', 300)], arp_gain=-15,
        perc=lambda s, c, m: tom_rolls(s, c, m), perc_label='Rolling drums', perc_role='Tom rolls into each drop, taiko on drop downbeats, war-drum ostinato in half time', perc_gain=-6,
        voice=lambda s, c, m, v: chant_layer(s, c, {0, 1, 4}, [(0, 2, 1.0), (3, 2, .7), (6, 2, .85), (8, 4, 1.0), (14, 2, .7)], ['dah', 'kah', 'mah', 'reh', 'oh']),
        voice_label='Choir chant', voice_role='The choir chanting chord tones on syllables in the dread sections (no tune of its own)', voice_gain=-5,
        counter=lambda kind, c: MG_COUNTER.get(kind, [[]] * 4)[c], counter_voice='cello', counter_gain=-8,
        counter_label='Cello counter-line', counter_role='Low cellos: move while the choir holds, hold while it moves, opposite direction',
        heavy=None, lead_gain=-3, dom={'dread': 45, 'fire': 45, 'rebirth': 45}, snare=(200, 6500),
        kick=dict(punch=1.25, length=0.38, tone=48, click=0.8, drive=2.4)))


# ---------------------------------------------------------------- Roche Limit r3 (the whole song is Break -> Build -> drop)
# The Administrator (r2): Break and Build amazing, "a perfect buildup to an epic explosion"; the minor-third lift jarred into the
# climax. r3 is that cycle twice: Break (unchanged: Cmaj7 Cmaj7 Am B, held high choir, brass pad, pluck sequence,
# no drums), Build (the same chords and voices, snare roll), then two drop sections in E minor with the choir theme,
# a dark-saw answer in its gaps, a braam, impact and crash on each drop. No lift, no key change. E minor, 175 BPM.
RL_HARM = {
    'home': [(40, [59, 64, 67]), (36, [60, 64, 67]), (45, [60, 64, 69]), (35, [59, 63, 66])],
    'break': [(36, [60, 64, 67, 71]), (36, [60, 64, 67, 71]), (45, [60, 64, 69]), (35, [59, 63, 66])],
}
RL_THEME = [  # long sung notes; cells 1 and 3 leave the last bar's second half open for the answer
    [(0, 71, 6), (6, 74, 2), (8, 76, 8), (16, 79, 6), (22, 78, 2)],
    [(0, 76, 6), (6, 79, 2), (8, 83, 8), (16, 81, 4), (20, 79, 4), (24, 76, 8)],
    [(0, 72, 6), (6, 74, 2), (8, 76, 8), (16, 81, 6), (22, 79, 2)],
    [(0, 78, 6), (6, 75, 2), (8, 78, 8), (16, 81, 4), (20, 78, 4), (24, 78, 4), (28, 75, 4)],
]


def rl_theme(kind, c, version):
    return RL_THEME[c] if kind == 'home' else []


def answer_figure(notes, octave=0):
    """Response in the theme's gap (steps 24-31): up through the chord, a short step back, land on the root."""
    a, b, c = sorted(notes)[:3]
    return [(24, a + octave, 2), (26, c + octave, 2), (28, b + octave, 1), (29, a + octave, 3)]


def rl_answer(kind, c, notes, hooked):
    return answer_figure(notes) if kind == 'home' and hooked and c in (0, 2) else []


def roche_limit():
    pcs = {4, 6, 7, 9, 11, 0, 2, 3}
    return fusion_track(dict(
        id='roche-limit', title='Roche Limit', bpm=175, plan=['break', 'break', 'home', 'home', 'break', 'break', 'home', 'home'], harm=RL_HARM,
        drums=['none', 'build', 'roll', 'roll', 'none', 'build', 'roll', 'dnb'], theme=rl_theme, theme_sections=[2, 3, 6, 7], heavy_sections={2, 3, 6, 7},
        lead='choir', lead_label='Choir theme', lead_role='The theme sung by the choir in long notes', syllables=['ah', 'oh', 'ah', 'eh', 'oh', 'oo'],
        third=third_in(pcs), chord_thirds=True, lead_gain=-3, braam=True,
        answer=rl_answer, answer_voice='darksaw', answer_gain=-9, answer_label='Answer', answer_role='A dark saw answers in the gaps of the theme (call and response)',
        chords='brass', pad_cut=1400, chords_label='Brass pad', chords_role='Held synthwave brass, the Break\'s pad, under the whole song',
        bass=[('reese', 0), ('growl', 460)], tear=0.9, growl_rate=0.5, arp_in_break=True,
        arp=[('up', [0, 1, 2, 3], 4, 12, 'pluck', 0), ('down', [3, 2, 1, 0, 2, 1], 4, 12, 'pluck', 320)],
        voice=lambda s, c, m, v: held_choir(s, c, {0, 1, 4, 5}, 'ah', 12), voice_label='Break voices', voice_role='The Break\'s held high choir, through Break and Build', voice_gain=-8,
        dom={'home': 47, 'break': 47}, scale_pcs={'home': [4, 6, 7, 9, 11, 0, 2, 3]}))


# ---------------------------------------------------------------- Parallax r2 (darker; a second lead late)
# The Administrator: r1 sounded like a children's racing game. Now: Bbm Gb Ebm F (minor iv, a real V), a darker supersaw lead,
# dark brass instead of the bright gate, a lower sequence, reese and growl bass. After 5:00 a second lead (a
# distorted saw, an octave under) enters in the last two sections, moving against the theme. The lift is a minor
# third up (C-sharp minor), as in Perihelion. 160 BPM breakbeat.
PX_HARM = {
    'home': [(46, [58, 61, 65]), (42, [58, 61, 66]), (39, [58, 63, 66]), (41, [57, 60, 65])],
}
PX_HARM['break'] = PX_HARM['home']
PX_HARM['lift'] = [(r + 3, [m + 3 for m in n]) for r, n in PX_HARM['home']]
PX_THEME = [
    [(0, 77, 6), (6, 75, 2), (8, 73, 4), (12, 70, 4), (16, 72, 6), (22, 73, 2), (24, 72, 8)],
    [(0, 78, 6), (6, 77, 2), (8, 73, 4), (12, 70, 4), (16, 73, 6), (22, 75, 2), (24, 77, 8)],
    [(0, 75, 6), (6, 73, 2), (8, 70, 4), (12, 66, 4), (16, 70, 6), (22, 73, 2), (24, 75, 8)],
    [(0, 77, 6), (6, 76, 2), (8, 72, 4), (12, 69, 4), (16, 72, 6), (22, 76, 2), (24, 77, 8)],
]
PX_COUNTER = [  # rises while the theme falls; moves in the theme's long notes
    [(0, 58, 4), (4, 61, 4), (8, 65, 2), (10, 63, 2), (12, 61, 4), (16, 65, 4), (20, 68, 4), (24, 65, 8)],
    [(0, 61, 4), (4, 63, 4), (8, 66, 2), (10, 65, 2), (12, 63, 4), (16, 61, 4), (20, 58, 4), (24, 61, 8)],
    [(0, 63, 4), (4, 61, 4), (8, 58, 2), (10, 61, 2), (12, 63, 4), (16, 66, 4), (20, 63, 4), (24, 58, 8)],
    [(0, 60, 4), (4, 57, 4), (8, 60, 2), (10, 64, 2), (12, 65, 4), (16, 64, 4), (20, 60, 4), (24, 57, 8)],
]


def px_theme(kind, c, version):
    return PX_THEME[c] if kind == 'home' else sh(PX_THEME[c], 3) if kind == 'lift' else []


def parallax():
    return fusion_track(dict(
        id='parallax', title='Parallax', bpm=160, plan=['home', 'home', 'home', 'home', 'break', 'lift', 'lift', 'home'], harm=PX_HARM,
        drums=['half', 'roll', 'dnb', 'roll', 'none', 'build', 'roll', 'dnb'], theme=px_theme, theme_sections=[1, 2, 3, 5, 6, 7], heavy_sections={6, 7},
        lead='saw', bright=0.65, lead_label='Saw lead', lead_role='Long line on a dark supersaw lead', lead_delay=0.75,
        chords='brass', pad_cut=1300, chords_label='Dark brass', chords_role='Held synthwave brass', arp_in_break=True,
        bass=[('reese', 0), ('growl', 240), ('octave', 480)], growl_rate=0.5,
        arp=[('three', [0, 1, 2], 4, 0, 'pluck', 0), ('five', [0, 2, 1, 3, 2], 4, 0, 'squelch', 300)], arp_gain=-12, arp_delay=1.0,
        counter=lambda kind, c: PX_COUNTER[c] if kind == 'home' else sh(PX_COUNTER[c], 3) if kind == 'lift' else [], counter_sections=[6, 7],
        counter_voice='saw', counter_cut=800, counter_late=True, counter_gain=-8, counter_label='Second lead (late)',
        counter_role='From 5:00, a distorted saw an octave under the theme in the last two sections, moving against it',
        dom={'home': 41, 'break': 41, 'lift': 44}, scale_pcs={'home': [10, 0, 1, 3, 5, 6, 8, 9], 'lift': [1, 3, 4, 6, 8, 9, 11, 0]},
        kick=dict(punch=1.3, length=0.4, tone=47, click=0.8, drive=2.8)))


# ---------------------------------------------------------------- Penumbra r2 (rebuilt: serious; call and response)
# The Administrator: more serious. F-sharp minor, natural (no bright Dorian fourth): F#m E D E, a darker Bm A D C# section,
# C# at each cadence. A low vocoder voice makes the call in long notes; a dark FM bell answers in the gaps an octave
# and more above (the answer leads the sections without the call). Slow dark 8th-note sequence, reese and growl.
PN_HARM = {
    'home': [(42, [57, 61, 66]), (40, [56, 59, 64]), (38, [57, 62, 66]), (40, [56, 59, 64])],
    'cad': [(42, [57, 61, 66]), (40, [56, 59, 64]), (38, [57, 62, 66]), (37, [56, 61, 65])],
    'low': [(47, [59, 62, 66]), (45, [57, 61, 64]), (38, [57, 62, 66]), (37, [56, 61, 65])],
}
PN_THEME = [
    [(0, 61, 4), (4, 61, 2), (6, 64, 2), (8, 66, 8), (16, 64, 4), (20, 61, 4)],
    [(0, 59, 4), (4, 59, 2), (6, 64, 2), (8, 68, 8), (16, 66, 4), (20, 64, 4), (24, 59, 8)],
    [(0, 57, 4), (4, 57, 2), (6, 62, 2), (8, 66, 8), (16, 64, 4), (20, 62, 4)],
    [(0, 59, 4), (4, 59, 2), (6, 64, 2), (8, 68, 8), (16, 71, 4), (20, 68, 4), (24, 64, 8)],
]
PN_CAD = [(0, 61, 4), (4, 61, 2), (6, 65, 2), (8, 68, 8), (16, 65, 4), (20, 61, 4), (24, 68, 8)]


def pn_theme(kind, c, version):
    if kind == 'home':
        return PN_THEME[c]
    if kind == 'cad':
        return PN_THEME[c] if c < 3 else PN_CAD
    return []


def pn_answer(kind, c, notes, hooked):
    if hooked:
        return answer_figure(notes, 12) if c in (0, 2) else []
    return answer_figure(notes, 12)


def penumbra(**over):
    return fusion_track({**dict(
        id='penumbra', title='Penumbra', bpm=168, plan=['home', 'home', 'home', 'cad', 'low', 'low', 'home', 'cad'], harm=PN_HARM,
        drums=['half', 'half', 'roll', 'roll', 'half', 'build', 'dnb', 'roll'], theme=pn_theme, theme_sections=[1, 2, 3, 6, 7], heavy_sections={6, 7},
        lead='vocoder', vocoder_vowels=[('oh', 'oo'), ('ah', 'oh'), ('oo', 'oh'), ('oh', 'ah')], lead_gain=-4,
        lead_label='Low voice (call)', lead_role='The call: a low vocoder voice in long notes',
        answer=pn_answer, answer_voice='fm', answer_gain=-9, answer_label='Bell (answer)', answer_role='A dark FM bell answers in the gaps, an octave and more above',
        chords='brass', pad_cut=900, chords_label='Dark brass', chords_role='Low synthwave brass with a slow filter swell', snare_room=0.3, snare=(185, 5000),
        bass=[('reese', 0), ('growl', 240), ('octave', 460)], growl_rate=0.5,
        arp=[('pulse', [0, 1, 2, 1], 2, 0, 'pluck', 0), ('pulse2', [0, 2, 1, 3], 2, 0, 'fm', 300)], arp_gain=-12,
        dom={'home': 49, 'cad': 49, 'low': 49}, scale_pcs={'home': [6, 8, 9, 11, 1, 2, 4, 5], 'cad': [6, 8, 9, 11, 1, 2, 4, 5]},
        kick=dict(punch=1.35, length=0.45, tone=45, click=0.6, drive=2.6)), **over})


# ---------------------------------------------------------------- Barycenter r2 (darker build and lift)
# The Administrator: great up to the build; the build and lift were too light. Sections 1-5 are unchanged. The lift is now
# plain minor triads Bbm Fm Db C (no added sevenths or ninths), dark brass in place of the piano there, lower and
# darker stabs, and the lift theme sits in the same register as the home theme (it was up to E-flat 6).
BC_LIFT2 = [
    [(0, 70, 2), (2, 73, 4), (6, 75, 2), (8, 77, 4), (12, 80, 2), (14, 77, 2), (16, 75, 6), (22, 73, 2), (24, 72, 8)],
    [(0, 68, 2), (2, 72, 4), (6, 75, 2), (8, 77, 4), (12, 80, 2), (14, 79, 2), (16, 77, 6), (22, 75, 2), (24, 72, 8)],
    [(0, 68, 2), (2, 73, 4), (6, 77, 2), (8, 80, 4), (12, 82, 2), (14, 80, 2), (16, 77, 6), (22, 75, 2), (24, 73, 8)],
    [(0, 72, 2), (2, 74, 4), (6, 76, 2), (8, 79, 4), (12, 77, 2), (14, 76, 2), (16, 74, 6), (22, 72, 2), (24, 76, 8)],
]


def barycenter_r2():
    harm = dict(BC_HARM, lift=[(46, [58, 61, 65]), (41, [56, 60, 65]), (37, [56, 61, 65]), (36, [55, 60, 64])])
    return barycenter(harm=harm, theme=lambda kind, c, v: BC_THEME[c] if kind == 'home' else BC_LIFT2[c] if kind == 'lift' else [],
                      chords_by_kind={'lift': 'brass'}, pad_cut=1200,
                      voice=lambda s, c, m, v: _stab_layer(s, c, m, dark=('lift',)),
                      scale_pcs={'home': [5, 7, 8, 10, 0, 1, 3, 4], 'lift': [5, 7, 8, 10, 0, 1, 3, 4]})


# ---------------------------------------------------------------- Quasar r2 (darker, heavier)
# Phrygian A-flat in every home phrase (Gm Ab Gm D), the surge in C minor with D-flat; the riff an octave lower on a
# darker saw; palm-muted power chords chug in the drops; growl bass from the start; lower sub; heavier kick; the
# heavy layer doubles the riff on low brass.
def quasar_r2(**over):
    harm = {'home': QS_HARM['phry'], 'phry': QS_HARM['phry'],
            'surge': [(48, [60, 63, 67]), (49, [61, 65, 68]), (48, [60, 63, 67]), (43, [59, 62, 67])]}
    phry = [(0, 67, 2), (2, 72, 2), (4, 75, 2), (6, 80, 4), (10, 79, 2), (12, 75, 2), (14, 72, 2), (16, 75, 4), (20, 79, 2), (22, 80, 4), (26, 79, 2), (28, 75, 4)]
    cells = [QS_THEME[0], phry, QS_THEME[2], QS_THEME[3]]

    def theme(kind, c, version):
        if kind in ('home', 'phry'):
            return cells[c]
        if kind == 'surge':
            return sh(cells[(0, 1, 0, 3)[c]], -7 if c == 3 else 5)
        return []
    return quasar(**{**dict(harm=harm, theme=theme, theme_shift=-12, lead_cut=600, chords='power', chords_label='Power chords',
                  chords_role='Palm-muted power chords in the drops, held chord and low brass elsewhere', chords_gain=-9,
                  bass=[('growl', 0), ('reese', 240), ('gallop', 480)], low=31, heavy='brass',
                  arp=[('up', [0, 1, 2, 3, 2, 1], 4, 0, 'squelch', 0), ('climb', [0, 1, 2, 3, 4, 5, 4, 3], 4, 0, 'squelch', 300)],
                  scale_pcs={'home': [7, 8, 10, 0, 2, 3, 5, 6], 'phry': [7, 8, 10, 0, 2, 3, 5, 6], 'surge': [0, 1, 3, 5, 7, 8, 10, 11]},
                  kick=dict(punch=1.4, length=0.46, tone=44, click=0.9, drive=3.4), trim=1.0), **over})  # +1 dB: peak-state loudness back to r1's


# ---------------------------------------------------------------- Penumbra r3 / Quasar r3: new bass only
# The Administrator: both were better with the bass muted. Only the bass layer changes (every other take renders to the same file).
def penumbra_r3():
    return penumbra(bass=[('analog', 0)], bass_gain=-8)


def quasar_r3():
    return quasar_r2(bass=[('deep', 0)], bass_gain=-8)


# ---------------------------------------------------------------- The Long Fall (second start-screen option)
# Falling, dreaming, staring into the abyss. 70 BPM, D minor, 24 bars = 82.3 s, no dynamic layering. Lessons applied:
# one motif with space; a bass that only falls (D C Bb A G F Eb, then A to turn back to D) so the loop is an endless
# descent; a felt piano drifting down through each chord; a choir "oo" and dark pad as the bed; a very quiet endless
# falling tone (Shepard, downward) under everything. Different from No More Beyond (choir motif, stars, beacon).
LF_PROG = [(38, [62, 65, 69, 76]), (36, [60, 64, 69, 74]), (34, [62, 65, 69, 74]), (33, [62, 64, 69, 76]),
           (31, [62, 65, 70, 74]), (29, [60, 64, 69, 72]), (27, [62, 67, 70, 74]), (33, [61, 64, 67, 73])]
LF_MOTIF = [[(0, 81, 6), (6, 77, 6), (12, 76, 12)], [(0, 79, 6), (6, 76, 6), (12, 74, 12)], [(0, 77, 6), (6, 74, 6), (12, 72, 12)],
            [(0, 76, 6), (6, 74, 6), (12, 69, 12)], [(0, 74, 6), (6, 70, 6), (12, 69, 12)], [(0, 72, 6), (6, 69, 6), (12, 64, 12)],
            [(0, 74, 6), (6, 70, 6), (12, 67, 12)], [(0, 73, 6), (6, 76, 6), (12, 79, 12)]]


def long_fall():
    song = T.Song('the-long-fall', 'The Long Fall', 70, 24, section_bars=8)
    B = song.beat
    chs = [dict(sec=k // 8 * 0, kind='fall', c=k % 4, beat=k * 12, len=12, root=r, notes=n) for k, (r, n) in enumerate(LF_PROG)]

    def v_bed(_):
        b = song.buf(2)
        for i, ch in enumerate(chs):
            x, _ = choir_chord([m - 12 for m in ch['notes'][:3]], ch['len'] * B, 'oo', i, 5, 1.5, 2.0, '', 0.7)
            S.place(b, x * 0.8, song.s(ch['beat']))
            S.place(b, brass_pad([m - 12 for m in ch['notes']], ch['len'] * B, 0.6, 50 + i, 700), song.s(ch['beat']))
            n = song.s(ch['len'])
            drone = S.lp(S.mono_saw(ch['root'], n / SR + 1.5, seed=i, unison=3, detune=0.2), 140, 0.9) * S.adsr(int(round((n / SR + 1.5) * SR)), 1.2, 1, 1, 1.5, gate=n / SR)
            S.place(b, S.stereo(drone * 0.6), song.s(ch['beat']))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.6, 7.0, 4500))

    def v_motif(_):
        b = song.buf(2)
        for i, ch in enumerate(chs):
            for k, (st, m, ln) in enumerate(LF_MOTIF[i]):
                S.place(b, piano([m], ln / 4 * B, 0.8 - 0.12 * k, i * 3 + k, bright=0.7), song.s(ch['beat'] + st / 4))
                S.place(b, piano([m - 12], ln / 4 * B, 0.25, 90 + i * 3 + k, bright=0.5), song.s(ch['beat'] + st / 4 + 6))  # a faint echo an octave below
        return T.finish(song, b, 2, lambda x: S.reverb(S.delay(x, B, 1.5, 0.45, 0.3), 0.55, 6.5, 6000))

    def v_fall(_):
        b = song.buf(2)
        n = song.loop_n
        u = np.arange(n) / n
        tone = np.zeros(n, np.float32)
        for k in range(6):  # six octave-spaced sines, each falling one octave per loop: seamless at the wrap
            pos = (k - u) % 6 / 6
            tone += S.sine_osc((55 * 2 ** (pos * 6)).astype(np.float64), k * 0.3) * np.sin(np.pi * pos) ** 2
        S.place(b, S.stereo(tone * 0.2), 0)
        for k in range(0, 96, 24):  # a slow breath far below, every six bars
            S.place(b, S.swell(18 * B, 200 + k, 0.8, 50, 400) * 0.35, song.s(k + 4))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.5, 6.0, 3000))

    R = T.rules
    always = dict(pause=1, cards=1, chrono=1, emergence=1)
    song.layer('bed', 'Bed', 'Choir "oo", dark pad and a low drone over a bass that only falls', 2, R(modes=always), [('base', 0, 1, v_bed)], gainDb=-4)
    song.layer('motif', 'Piano', 'Felt piano drifting down through each chord, a faint echo below; the last chord turns back up', 2, R(modes=always), [('base', 0, 1, v_motif)], gainDb=-7)
    song.layer('fall', 'Endless fall', 'A very quiet tone that falls forever (Shepard) and a slow breath far below', 2, R(modes=always), [('base', 0, 1, v_fall)], gainDb=-17)
    song.hook_events = lambda v='base': [(i * 12 + st / 4, m, ln / 4, 1.0) for i in range(8) for st, m, ln in LF_MOTIF[i]]
    song.answer_events = lambda v='base': []
    return song


SONGS = {'magnetar': magnetar, 'roche-limit': roche_limit, 'parallax': parallax, 'penumbra': penumbra_r3, 'barycenter': barycenter_r2,
         'quasar': quasar_r3, 'syzygy': syzygy, 'ergosphere': ergosphere, 'the-long-fall': long_fall}


def _lines(fn):
    def get():
        s = fn()
        return {'theme': s.hook_events('base'), 'theme-vary': s.hook_events('vary')}
    return get


ORIGINALITY = {k: _lines(v) for k, v in SONGS.items() if k != 'the-long-fall'}
ORIGINALITY['the-long-fall'] = lambda: {'motif': long_fall().hook_events()}
