#!/usr/bin/env python3
"""Orchestral music for the hours outside a fight, on the engine of westerlund_score.py. Each piece can be played twice from the same notes: with the engine's
own instruments, and with recorded ones.

  python3 tools/music/westerlund_calm.py --out DIR [--only plotted-course]                 DIR/music/<piece>.mp3 and DIR/music.json, own instruments
  python3 tools/music/westerlund_calm.py --bank SAMPLES --out DIR [--only NAME-recorded]   the same pieces, played by recordings
  python3 tools/music/westerlund_calm.py --score | --check                                 the notes only | the melodies against the older themes

Order (the Maintainer, 2026-12-29): "composing some music for use outside of combat. orchestral in nature", and "try with and without the recorded instruments".

A track asks for a player by the name of the chair (CHAIRS), not for an instrument. SAMPLES is a copy of VSCO 2 Community Edition by Versilian Studios (CC0,
https://versilian-studios.com/vsco-community/). It is never in this repository. Without --bank nothing is read from outside.

The pieces have a beginning and an end: the last bars are empty, so that the room can fade out and the ring of the engine starts in silence.
"""
import re
import sys
from pathlib import Path
import numpy as np
from scipy.io import wavfile
import westerlund_score as W
import westerlund_war as war
from westerlund_score import V, Piece, tune

SR, F32 = V.SR, np.float32
FREE = [(0, 'free', '')]
BANK = None
if '--bank' in sys.argv:
    at = sys.argv.index('--bank')
    BANK = Path(sys.argv[at + 1])
    del sys.argv[at:at + 2]


# ================================================================ own instruments that the engine did not have
def clarinet(c, seed, breath=.010):
    """A closed pipe: odd partials lead, and the tone opens with the loudness. Hardly any vibrato."""
    r = V.RNG(seed)
    n = c.n
    walk = np.interp(np.arange(n), np.arange(0, n + 4096, 4096), r.normal(0, 1.6, len(np.arange(0, n + 4096, 4096))))
    onset = -18 * np.exp(-c.age / .025)
    phase = 2 * np.pi * np.cumsum(c.f * 2 ** ((walk + onset) / 1200)) / SR
    e = np.clip(c.a, 0, 1.2)
    parts = (1, .025, .52, .05, .30, .07, .17, .09, .10, .06, .06, .04, .03)
    out = np.zeros(n)
    for h, g in enumerate(parts, 1):
        if h * c.f.min() < 9000:
            out += g * np.exp(-(h - 1) * .42 * (1.05 - e)) * np.sin(h * phase + .4 * h)
    x = np.stack([out, out]).astype(F32) * .6 + breath * V.breath(n, seed, 900, 5000) * (1 + 5 * np.exp(-c.age / .04)).astype(F32)
    return V.eq(x, ('peak', 1500, 2, 1), ('hs', 4500, -4)) * c.a.astype(F32)


def bowed(c, seed, players=12, desks=4, late=.030, **kw):
    """A string group. Each pair of desks starts a little apart and leans into the bow in its own time; one block of players would sound like an organ."""
    r = V.RNG(seed)
    out = np.zeros((2, c.n), F32)
    for k in range(desks):
        x = V.strings(c, seed + 17 * k, players=max(2, players // desks), **kw)
        lean = np.interp(np.arange(c.n), np.arange(0, c.n + 22050, 22050), r.normal(0, 1, len(np.arange(0, c.n + 22050, 22050))))
        x = x * (10 ** (np.clip(lean, -1.6, 1.6) * .9 / 20)).astype(F32)
        shift = int(r.uniform(0, late) * SR)
        x = np.roll(x, shift, 1)
        x[:, :shift] = 0
        out += x / desks ** .5
    return out


def skin(m, d, v, seed):
    """One very large drum, struck softly in the middle, far away."""
    n = max(V.drum(m, d, v, seed, length=2.4, skin=.10, sag=.8), V.boom(m, d, v * .5, seed + 1, length=3.0), key=lambda y: y.shape[1]).shape[1]
    out = np.zeros((2, n), F32)
    for y in (V.drum(m, d, v, seed, length=2.4, skin=.10, sag=.8), V.boom(m, d, v * .5, seed + 1, length=3.0)):
        out[:, :y.shape[1]] += y
    return out


for fn in (clarinet, bowed):
    fn.line = True


# ================================================================ recorded instruments
KEYS = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
MEMORY = {}


def recordings(folder):
    """[(midi, layer, path)] of a folder. The library counts its octaves one lower than usual."""
    if folder not in MEMORY:
        rows = []
        for f in sorted((BANK / folder).glob('*.wav')):
            m = re.search(r'_([A-G])(#?)(\d)_v(\d)', f.name)
            if m:
                rows.append((KEYS[m[1]] + len(m[2]) + 12 * int(m[3]) + 24, int(m[4]), f))
        if not rows:
            sys.exit(f'No recordings in {BANK / folder}')
        MEMORY[folder] = rows
    return MEMORY[folder]


def take(f, midi):
    """One recording: stereo, from its first sound on, its sustained part at one loudness, with its own error of pitch in cents."""
    if f not in MEMORY:
        rate, x = wavfile.read(f)
        x = (x.astype(np.float64) / np.iinfo(x.dtype).max if x.dtype.kind == 'i' else x.astype(np.float64))
        x = (np.stack([x, x]) if x.ndim == 1 else x.T[:2])
        if rate != SR:
            sys.exit(f'{f.name}: {rate} Hz')
        e = np.sqrt(np.convolve((x ** 2).mean(0), np.ones(441) / 441, 'same'))
        first = max(0, int(np.argmax(e > .08 * e.max())) - int(.012 * SR))
        x, e = x[:, first:], e[first:]
        end = len(e) - int(np.argmax(e[::-1] > .12 * e.max()))
        s = x.mean(0)[int(.15 * SR):min(end, int(4.2 * SR))]
        z = np.abs(np.fft.rfft(s * np.hanning(len(s)), 1 << 19)) ** 2
        fr = np.arange(len(z)) * SR / (1 << 19)
        cents = []  # where the centre of each partial lies; the middle one of five counts, because a group of players spreads
        for h in range(1, 6):
            q = (fr > h * V.hz(midi - .6)) & (fr < h * V.hz(midi + .6))
            near = q & (z > .1 * z[q].max())
            cents.append(1200 * np.log2((fr[near] * z[near]).sum() / z[near].sum() / (h * V.hz(midi))))
        MEMORY[f] = (V.fade((x / np.sqrt((x[:, int(.2 * SR):int(1.4 * SR)] ** 2).mean() + 1e-12) * .25).astype(F32), .002, .004), end, float(np.median(cents)))
    return MEMORY[f]


def stretch(x, ratio, start, n):
    """Read x at another speed, cubic between the samples."""
    t = start + np.arange(n) * ratio
    i = np.clip(t.astype(int), 1, x.shape[1] - 3)
    u = np.where(t < x.shape[1] - 3, t - i, 0).astype(F32)
    a, b, c, d = (x[:, i + k] for k in (-1, 0, 1, 2))
    y = b + .5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)))
    return y * (t < x.shape[1] - 4)


def pick(folder, m, v, far=0, turn=0):
    """The nearest recorded pitch (or the second nearest), and the layer that fits the loudness."""
    rows = recordings(folder)
    pitches = sorted({r[0] for r in rows}, key=lambda q: (abs(q - m), q))
    root = pitches[far] if far < len(pitches) and abs(pitches[far] - m) <= 4 else pitches[0]
    layers = sorted({r[1] for r in rows if r[0] == root})
    layer = layers[min(len(layers) - 1, int(np.clip(v, 0, .999) * len(layers)))]
    same = [r for r in rows if r[0] == root and r[1] == layer]
    return root, same[turn % len(same)][2]


def recorded(folder, players=1, soft=0.0, join=.085):
    """A line instrument from recordings. Notes that touch are joined: the next one comes in past its own attack while the last one leaves."""
    def play(c, seed, **_):
        r = V.RNG(seed)
        out = np.zeros((2, c.n), F32)
        for k in range(players):
            for i, (t, d, m, v) in enumerate(c.notes):
                touch = i > 0 and m != c.notes[i - 1][2] and t - c.notes[i - 1][0] - c.notes[i - 1][1] < .03
                last = i == len(c.notes) - 1
                root, f = pick(folder, m, v - soft, k)
                x, end, off = take(f, root)
                ratio = 2 ** ((m - root - off / 100 + r.normal(0, .03) * (players > 1)) / 12)
                n = c.n - int(t * SR) if last else int((d + join) * SR)
                if n <= 0:
                    continue
                lag = int(r.uniform(0, .022) * SR) if players > 1 else 0
                y = stretch(x, ratio, int(.10 * SR) if touch else 0, n)
                have = int((end - .15 * SR) / ratio)
                if n > have and have > int(.2 * SR):  # the recording is too short: its middle goes on, cross-faded
                    a = int(.45 * have)
                    w = min(int(.35 * SR), max(1, (have - a) // 2))
                    part = y[:, a:have].copy()
                    if part.shape[1] > w:
                        fade = np.linspace(0, 1, w, dtype=F32)
                        at = have - w
                        while at < n:
                            m_ = min(part.shape[1], n - at)
                            if m_ <= 0:
                                break
                            new = part[:, :m_].copy()
                            fw = min(w, m_)
                            f_ = fade[:fw] if fw == w else np.linspace(0, 1, fw, dtype=F32)
                            new[:, :fw] = new[:, :fw] * f_ ** .5 + y[:, at:at + fw] * (1 - f_) ** .5
                            y[:, at:at + m_] = new
                            if m_ < part.shape[1]:
                                break
                            at += part.shape[1] - w
                if touch:
                    w = min(n, int(join * SR))
                    y[:, :w] *= np.sin(np.linspace(0, np.pi / 2, w)).astype(F32)
                else:
                    w = min(n, int(.0025 * SR))
                    y[:, :w] *= np.sin(np.linspace(0, np.pi / 2, w)).astype(F32)
                if not last:
                    w = min(n, int(join * SR))
                    y[:, -w:] *= np.cos(np.linspace(0, np.pi / 2, w)).astype(F32)
                else:
                    w = min(n, int(.005 * SR))
                    y[:, -w:] *= np.cos(np.linspace(0, np.pi / 2, w)).astype(F32)
                a = min(int(t * SR) + lag, c.n)
                b = min(c.n, a + n)
                if b > a:
                    out[:, a:b] += y[:, :b - a] / players ** .5
        return out * c.a.astype(F32)
    play.line = True
    return play


def plucked(folder, players=1):
    def play(m, d, v, seed, **_):
        n = int(2.6 * SR)
        out = np.zeros((2, n), F32)
        for k in range(players):
            root, f = pick(folder, m, v, k, seed)
            x, _, off = take(f, root)
            y = stretch(x / np.abs(x).max(), 2 ** ((m - root - np.clip(off, -50, 50) / 100) / 12), 0, n)
            lag = (seed >> k) % 500 * (k > 0)
            out[:, lag:] += y[:, :n - lag] * v / players ** .5
        return V.fade(out, .0005, .2)
    return play


def struck(names):
    """A drum from recordings, soft to loud."""
    def play(m, d, v, seed, **_):
        f = BANK / names[min(len(names) - 1, int(v * len(names)))]
        rate, x = wavfile.read(f)
        x = (x.astype(np.float64) / np.iinfo(x.dtype).max)
        x = np.stack([x, x]) if x.ndim == 1 else x.T[:2]
        return V.fade((x[:, :int(4 * SR)] / np.abs(x).max() * v).astype(F32), .0005, .3)
    return play


# ================================================================ the chairs: who plays when the page asks for them
SING = dict(attack=.16, release=.7, glide=.05, dip=.30, swell=.30, vib_wait=.35)
BREATHE = dict(attack=.09, release=.40, glide=.02, dip=.45, swell=.28)
STILL = dict(attack=1.0, release=2.0, glide=.18, dip=.10, swell=.30, vib_wait=.8)
LOW = dict(attack=.12, release=.55, glide=.02, dip=.45, swell=.25)

#            own instrument, its settings, its curve | recorded instrument, the lowest sound it makes (Hz: under it is only the noise of the room)
CHAIRS = {
    'violins': (bowed, dict(players=14, bright=.60, vib=12, cents=8), SING, lambda: recorded('Strings/Violin Section/susVib'), 170),
    'violas': (bowed, dict(players=10, bright=.50, vib=11, cents=8), SING, lambda: recorded('Strings/Viola Section/susvib'), 115),
    'cellos': (bowed, dict(players=8, bright=.50, vib=11, cents=7), SING, lambda: recorded('Strings/Cello Section/susvib'), 60),
    'basses': (bowed, dict(players=6, bright=.45, vib=5, cents=6), SING, lambda: recorded('Strings/Solo Contrabass/SusVib', players=2), 34),
    'clarinet': (clarinet, {}, BREATHE, lambda: recorded('Woodwinds/Clarinet/susLong'), 125),
    'horn': (V.horns, dict(players=1, bright=.55, formant=390, edge=.8), BREATHE, lambda: recorded('Brass/F Horn/sus'), 95),
    'horns': (V.horns, dict(players=4, bright=.50, formant=370, edge=.9), LOW, lambda: recorded('Brass/F Horn/sus', players=2), 95),
    'trombones': (war.brass, dict(kind='bones', players=2, blaze=.42), LOW, lambda: recorded('Brass/Tenor Trombone/sus', players=1, soft=.12), 62),
    'tuba': (war.brass, dict(kind='tuba', players=1, blaze=.42), LOW, lambda: recorded('Brass/Tuba/sus', soft=.15), 38),
    'plucked cellos': (V.gut, dict(bright=.55, length=.8), None, lambda: plucked('Strings/Cello Section/pizzT'), 60),
    'plucked basses': (V.gut, dict(bright=.40, length=1.1, pos=.28), None, lambda: plucked('Strings/Solo Contrabass/Pizz'), 34),
    'great drum': (skin, {}, None, lambda: struck([f'VSCO 1 Percussion/drums/bass/{n}.wav' for n in ('bdrum3_ppp_1', 'bdrum_ppp_2', 'bdrum3_p_1', 'bdrum3_mp_1')]), 24),
}


def seat(p, name, chair, db, pan=0.0, room='hall', wet=-9, bend=None, tone=(), **kw):
    """A player takes a chair. Place, room and level are the same for both kinds. tone: a filter for the engine's own instrument only."""
    own, settings, curve, rec, floor = CHAIRS[chair]
    curve = dict(curve or {}, **(bend or {}))
    if p.recorded:
        if curve:
            curve.update(dip=min(.10, curve['dip']), attack=curve['attack'] * .5 if curve['attack'] < .5 else curve['attack'])
        p.track(name, db, rec(), pan, room, wet, bend=curve, eq=[('hp', floor), ('hp', floor)], **kw)
    else:
        p.track(name, db, own, pan, room, wet, bend=curve, eq=list(tone), **settings, **kw)
    return name


def sheet(name, title, recorded_, *a, **kw):
    p = Piece(name + ('-recorded' if recorded_ else ''), title, *a, **kw)
    p.recorded = recorded_
    return p


# ================================================================ navigation
def plotted_course(rec=False):
    """The ship knows where it goes. Low strings walk in five, three steps and two. A clarinet asks. A horn answers with the same words, higher up. Then the
    strings take both along."""
    p = sheet('plotted-course', 'Plotted Course', rec, 96, 21, 'D dorian', FREE, 'Low strings walk in five. A clarinet asks, a horn answers, then the strings take both along.', beats=5, target=-19.0)
    A = p.harmony('Dm:5 | Dm:5 | Dm:5 | G/D:5 | Am/C:5 | Dm:5 | F:5 | C/E:5 | Dm7:5 | G:5', 0)
    B = p.harmony('Bbmaj7:5 | F/A:5 | C/G:5 | Gm7:5 | Bbmaj7:5 | C:5 | Dm:5', 10)
    E = p.harmony('G/D:5 | Dm:5', 17)
    ask = tune('A3:3 D4:2 | B3:3 A3:1 G3:1 | A3:2 C4:1 E4:2 | D4:4 r:1', 2, .62, beats=5)
    answer = tune('C4:3 F4:2 | E4:3 D4:1 C4:1 | D4:2 F4:1 A4:2 | G4:4 r:1', 6, .68, beats=5)
    along = tune('F4:3 A4:2 | C5:3 A4:1 F4:1 | G4:2 E4:1 G4:2 | Bb4:3 A4:1 G4:1 | A4:3 F4:1 D4:1 | E4:2 G4:1 E5:2 | D5:4 r:1', 10, .82, beats=5)
    seat(p, 'cello steps', 'plucked cellos', -20.5, -.25, 'hall', -10)
    seat(p, 'bass steps', 'plucked basses', -20.5, .15, 'hall', -12)
    for b, _, root, pcs, _ in A + B + E:
        low = W.near(root, 40)
        up = [m for m in range(low + 5, low + 20) if m % 12 in pcs]
        loud = .62 if b < 50 else (.80 if b < 85 else .5)
        if b < 90:
            p.play('cello steps', [(b + k, .9, m, loud * v) for k, m, v in ((0, low, 1), (1, up[0], .66), (2, up[2], .78), (3, up[1], .9), (4, up[2], .66))])
            p.play('bass steps', [(b, 1.8, W.near(root, 33), loud), (b + 3, 1.2, W.near(root, 33), loud * .7)])
    p.play('cello steps', [(90, 2, 38, .5)])
    p.play('bass steps', [(90, 3, 38, .5)])
    seat(p, 'clarinet', 'clarinet', -16.5, -.12, 'nave', -8, melody=True)
    p.play('clarinet', ask)
    p.play('clarinet', [(b, d, m - 12, v * .8) for b, d, m, v in along if b < 80])
    p.play('clarinet', tune('A3:3 G3:2 | A3:5', 17, .48, beats=5))
    seat(p, 'horn', 'horn', -16, .22, 'nave', -6, melody=True, tone=[('hs', 3000, -4)])
    p.play('horn', answer + tune('D4:5 | C4:5 | C4:5 | D4:5 | D4:5 | C4:3 E4:2 | F4:4 r:1', 10, .55, beats=5))
    seat(p, 'violins', 'violins', -16, -.35, 'nave', -7, melody=True, tone=[('hs', 5000, -3)])
    p.play('violins', along)
    seat(p, 'violas', 'violas', -21, .30, 'nave', -7, auto=[(0, -4), (6, -3), (10, 0), (16, 0), (17, -4), (21, -4)])
    seat(p, 'cellos', 'cellos', -21, .40, 'nave', -8, auto=[(0, -4), (6, -3), (10, 0), (16, 0), (17, -4), (21, -4)])
    p.play('violas', tune('C4:5 | C4:5 | D4:5 | Bb3:5 | A3:5 | G3:5 | F3:5 | A3:5 | C4:5 | A3:5 | B3:5 | A3:4 r:1', 7, .55, beats=5))
    p.play('cellos', tune('G3:5 | A3:5 | B3:5 | F3:5 | F3:5 | E3:5 | D3:5 | D3:5 | G3:5 | F3:5 | G3:5 | F3:4 r:1', 7, .55, beats=5))
    return p


# ================================================================ mourning
def for_those_adrift(rec=False):
    """Strings alone, four lines. Each time one of them holds on a moment too long, leans on the next chord and then gives way."""
    p = sheet('for-those-adrift', 'For Those Adrift', rec, 54, 15, 'B minor', FREE, 'Strings alone. One line after the other holds on too long, then gives way.', target=-19.5)
    p.harmony('Bm:4 | D/A:4 | G:4 | F#sus4:2 F#:2 | Em:2 G:2 | F#sus4:2 F#:2 | Gmaj7:4 | A7sus4:2 A:2 | D:2 A/C#:2 | Bm:2 G:2 | Em7:2 F#:2 | Bsus4:2 Bm:2 | Bm:4', 0)
    lines = {
        'violins': 'F#4:3!.7 G4:1!.7 | A4:4!.75 | A4:2!.75 G4:1!.7 F#4:1!.65 | B4:2!.8 A#4:2!.7 | B4:3!.8 C#5:1!.8 | C#5:3.5!.85 r:.5 | B4:2!.8 D5:2!.9 | D5:2!.95 C#5:2!.9 | F#5:2!1.1 E5:2!1 | D5:3!.95 B4:1!.8 | G4:2!.75 B4:1!.75 A#4:1!.65 | B4:3!.7 A4:1!.55 | F#4:4!.5',
        'violas': 'D4:4!.6 | D4:4!.6 | D4:3!.6 E4:1!.6 | C#4:4!.65 | E4:2!.7 D4:2!.7 | F#4:3!.75 E4:1!.7 | D4:2!.75 F#4:2!.8 | E4:2!.8 G4:2!.9 | A4:4!.95 | F#4:2!.85 G4:2!.75 | D4:2!.65 C#4:2!.6 | E4:2!.6 D4:2!.5 | D4:4!.45',
        'cellos': 'F#3:4!.65 | F#3:4!.65 | B3:4!.7 | F#3:4!.7 | G3:2!.75 B3:2!.75 | B3:2!.8 A#3:2!.7 | B3:4!.8 | G3:2!.85 A3:2!.85 | F#3:2!.95 A3:2!.9 | B3:4!.85 | B3:2!.7 F#3:2!.65 | F#3:4!.55 | F#3:4!.45',
        'basses': 'B2:4!.7 | A2:4!.65 | G2:4!.65 | F#2:4!.7 | E2:2!.75 G2:2!.75 | F#2:4!.75 | G2:4!.8 | A2:4!.85 | D3:2!.95 C#3:2!.9 | B2:2!.85 G2:2!.8 | E2:2!.75 F#2:2!.7 | B2:4!.6 | B1:4!.5'}
    slow = dict(attack=.34, release=1.3, dip=.18, swell=.32)
    arch = [(0, -5), (3, -3), (5.8, -1), (6, -2.5), (8, 3.5), (9.5, 1), (11, -4), (13, -7), (15, -7)]
    for name, db, pan in (('violins', -13.0, -.40), ('violas', -19.0, .15), ('cellos', -18.0, .35), ('basses', -20.0, .20)):
        seat(p, name, name, db, pan, 'nave', -7.5, bend=slow, auto=arch, melody=name == 'violins', tone=[('hs', 4500, -3)])
        p.play(name, tune(lines[name], 0, .95))
    seat(p, 'deep', 'basses', -24, .1, 'nave', -9, bend=slow, auto=arch, tone=[('hs', 1500, -6)])
    p.play('deep', [(b, d, m - 12 if m >= 40 else m, v * .8) for b, d, m, v in tune(lines['basses'], 0, .9)])
    return p


# ================================================================ the Jovian Systems Navy
def never_again(rec=False):
    """Two blows, far away, then silence. Low brass says one sentence and stops. Two blows. A second sentence. Two blows. The third sentence finds a major chord.
    Then one blow. The second one does not come."""
    p = sheet('never-again', 'Never Again', rec, 60, 17, 'C# minor to E major', FREE, 'Two far blows and silence. Low brass speaks. At the end the second blow does not come.', target=-19.5)
    grow = [(0, -3.5), (3, -2.5), (5, -1.5), (8, -1), (9, -1), (11.5, 2.5), (12.5, 1), (13.5, -2), (15, -3), (17, -3.5)]
    p.harmony('C#m:4 | A:2 E/B:2', 1)
    p.harmony('F#m:4 | G#sus4:2 G#:2', 5)
    p.harmony('A:4 | B:4 | E/G#:3 F#m7/A:1 | B:4 | E:8', 9)
    top = [('E4:3!.62 D#4:1!.6 | C#4:2!.62 B3:2!.55', 1), ('A3:1!.66 C#4:2!.7 F#4:1!.74 | D#4:4!.62', 5), ('E4:3!.72 F#4:1!.74 | D#4:2!.74 B3:2!.7 | E4:1!.78 G#4:2!.86 F#4:1!.8 | F#4:3!.72 D#4:1!.66 | E4:6!.6 r:2', 9)]
    two = [('G#3:4 | A3:2 G#3:2', 1), ('F#3:1 A3:3 | G#3:4', 5), ('C#4:4 | B3:2 F#3:2 | B3:3 C#4:1 | B3:4 | B3:6 r:2', 9)]
    three = [('E3:4 | E3:4', 1), ('C#3:4 | C#3:2 C3:2', 5), ('A3:4 | F#3:2 D#3:2 | E3:4 | D#3:2 F#3:2 | G#3:6 r:2', 9)]
    four = [('C#3:4 | A2:2 B2:2', 1), ('F#2:4 | G#1:4', 5), ('A2:4 | B2:2 A2:2 | G#2:3 A2:1 | B2:4 | E2:6 r:2', 9)]
    line = lambda rows, v: [n for text, at in rows for n in tune(text, at, v)]
    seat(p, 'horns', 'horns', -14.5, -.12, 'hall', -8, auto=grow, melody=True, tone=[('hs', 2600, -5)])
    p.play('horns', line(top, 1.0))
    seat(p, 'first trombone', 'trombones', -19.5, .18, 'hall', -9, auto=grow, tone=[('hs', 2200, -6)])
    p.play('first trombone', line(two, .52))
    seat(p, 'second trombone', 'trombones', -19.5, .34, 'hall', -9, auto=grow, tone=[('hs', 2200, -6)])
    p.play('second trombone', line(three, .52))
    seat(p, 'tuba', 'tuba', -18.5, .05, 'hall', -10, auto=grow, tone=[('hs', 1500, -6)])
    p.play('tuba', line(four, .55))
    seat(p, 'cellos', 'cellos', -23, .4, 'hall', -7, bend=STILL, tone=[('hs', 3500, -5)])
    p.play('cellos', tune('E3:4 | F#3:2 D#3:2 | B3:3 A3:1 | F#3:4 | G#3:7 r:1', 9, .5))
    seat(p, 'basses', 'basses', -22, .25, 'hall', -8, bend=STILL, tone=[('hs', 1500, -6)])
    p.play('basses', tune('A2:4 | B2:2 A2:2 | G#2:3 A2:1 | B2:4 | E2:7 r:1', 9, .5))
    seat(p, 'drum', 'great drum', -15, 0, 'nave', -9, drum=True)
    p.play('drum', [(b, 2, 31, v) for b, v in ((0, .74), (1.5, .60), (16, .70), (17.5, .56), (32, .66), (33.5, .52), (60, .62))])
    return p


PIECES = [plotted_course, for_those_adrift, never_again]
W.PIECES.clear()
for make in PIECES:
    if BANK:
        W.PIECES[make().name + '-recorded'] = lambda make=make: make(True)
    else:
        W.PIECES[make().name] = make

if __name__ == '__main__':
    W.main()
