#!/usr/bin/env python3
"""Westerlund round 7 music: seven faction themes, four scenes, one battle of two themes, and the cold Perihelion again.

  python3 tools/music/westerlund_themes.py --only theme-union,theme-federation [--jobs 1] [--out DIR]   render, measure, add to DIR/music.json
  python3 tools/music/westerlund_themes.py --score --only theme-union [--pics DIR]                      check the notes only (seconds, no sound)
  python3 tools/music/westerlund_themes.py --motifs                                                     the table of motifs, and how alike they are
  python3 tools/music/westerlund_themes.py --list

Writes DIR/music/<piece>.mp3 (44.1 kHz stereo, under 2 MB so that the content check can scan it) and replaces or adds the rows of
these files in DIR/music.json; other rows stay. DIR is previews/westerlund/audio (git ignores it). --pics writes a piano roll, a
spectrogram and measure.json to that folder. Voices, engine and mastering come from westerlund_music.py and westerlund_full.py.

Score check, from the notes that every pitched part plays (drum bodies too): `rub` = two parts a semitone or a minor ninth apart on a
beat for a quarter beat or more; `out` = melody notes outside the declared scale; `chords` = bars whose sounding notes contain the
declared chord (share); `leap` = share of melody steps of a third or more (near 1 is an arpeggio, not a tune). Sound check: as
westerlund_music.measure, plus `mel` (melody over the rest in its own band, dB, in each eighth of the piece), `parts` (share of the
energy of each part per band), `arc` (loudness in 16 parts), `clicks` (steps in one sample that stand far out of their surroundings).
None of these numbers shows that a piece sounds good. Needs numpy, scipy, numba, pyloudnorm, Pillow and ffmpeg.
"""
import argparse, json, os, re, subprocess, sys, zlib
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parent))
import westerlund_full as X
from westerlund_full import W, S, T, F, SR, RNG, db, env, sf
from westerlund_music import (glass, bell, ebow, string_pluck, spectral, creature, swarm, pressure, timpani, saw_lead, long_brass, breakbeat,
                              roll, swell_in, KICK, GHOST, P_HOOK)

DRY = False  # True: write down the notes, make no sound


# ============================================================ notation: "D4:1 A4:2 .:1" and "Em:4 Am:2 Bm/D:2"
PC = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
QUAL = {'': (0, 4, 7), 'm': (0, 3, 7), '7': (0, 4, 7, 10), 'm7': (0, 3, 7, 10), 'M7': (0, 4, 7, 11), 'mM7': (0, 3, 7, 11), 'dim': (0, 3, 6), 'm7b5': (0, 3, 6, 10),
        'sus2': (0, 2, 7), 'sus4': (0, 5, 7), 'add9': (0, 4, 7, 2), 'madd9': (0, 3, 7, 2), '6': (0, 4, 7, 9), 'm6': (0, 3, 7, 9), '5': (0, 7), '7sus': (0, 5, 7, 10), 'lyd': (0, 7, 2, 6), 'aug': (0, 4, 8)}
MODE = {'major': (0, 2, 4, 5, 7, 9, 11), 'minor': (0, 2, 3, 5, 7, 8, 10), 'harmonic': (0, 2, 3, 5, 7, 8, 10, 11), 'melodic': (0, 2, 3, 5, 7, 8, 9, 10, 11), 'dorian': (0, 2, 3, 5, 7, 9, 10),
        'phrygian': (0, 1, 3, 5, 7, 8, 10), 'lydian': (0, 2, 4, 6, 7, 9, 11), 'mixolydian': (0, 2, 4, 5, 7, 9, 10)}


def pc(s):
    return (PC[s[0]] + s.count('#') - s[1:].count('b')) % 12


def midi(s):
    k = re.match(r'([A-G][#b]*)(-?\d)', s)
    return PC[k[1][0]] + k[1].count('#') - k[1][1:].count('b') + 12 * (int(k[2]) + 1)


def tune(text, at=0.0, v=1.0, shift=0):
    """Events (beat, midi, beats, velocity). '.' is a rest, '|' only helps the eye, '!' after a length is an accent."""
    out, b = [], at
    for w in text.replace('|', ' ').split():
        n, d = w.split(':')
        acc, d = '!' in d, float(d.rstrip('!'))
        if n != '.':
            out.append((b, midi(n) + shift, d, v * (1.15 if acc else 1)))
        b += d
    return out


def changes(text, at=0.0):
    """[(beat, beats, name, root pitch class, bass pitch class, pitch classes)]"""
    out, b = [], at
    for w in text.replace('|', ' ').split():
        n, d = w.split(':')
        head, _, bass = n.partition('/')
        k = re.match(r'([A-G][#b]?)(.*)', head)
        r = pc(k[1])
        out.append((b, float(d), n, r, pc(bass) if bass else r, [(r + q) % 12 for q in QUAL[k[2]]]))
        b += float(d)
    return out


def near(p, lo):
    """The pitch of class p at lo or above."""
    return lo + (p - lo) % 12


def voicing(ch, lo=52, hi=74, n=3):
    """Close chords that move as little as possible from one to the next. A chord of four notes loses its root (the bass has it)."""
    out, last = [], None
    for _, _, _, r, _, pcs in ch:
        q = [x for x in pcs if x != r] if len(pcs) == 4 and n == 3 else pcs[:n]
        best = None
        for m0 in range(lo, lo + 12):
            for inv in range(len(q)):
                ms, m = [], m0
                for k in range(n):
                    ms.append(near(q[(inv + k) % len(q)], m))
                    m = ms[-1] + 1
                if ms[-1] > hi:
                    continue
                cost = sum(abs(a - b) for a, b in zip(ms, last)) if last else abs(np.mean(ms) - (lo + hi) / 2)
                if best is None or cost < best[0]:
                    best = (cost, ms)
        last = best[1]
        out.append(last)
    return out


def scale_of(name, extra=()):
    t, mode = name.split()
    return {(pc(t) + q) % 12 for q in MODE[mode]} | {pc(x) for x in extra}


class Piece(X.Piece):
    """Adds a log of every pitched note, scales for the check, and voices that are made once for a repeated note."""

    def __init__(self, bpm, beats, key, idea, combat=False, bar=4, scales=(), carries='', **more):
        super().__init__(bpm, beats, key, idea, combat)
        self.bar, self.log, self.scales, self.harm, self.more = bar, [], [(a, b, scale_of(*s)) for a, b, *s in scales], [], {**({'carries': carries} if carries else {}), **more}

    def n(self, stem, events, voice, pan=0.0, var=3, late=0.0):
        """voice(midi, seconds, velocity, seed). late: random timing in seconds, for players who are people."""
        rng = RNG(zlib.crc32(stem.encode()) + len(self.log))
        for i, (b, m, d, v) in enumerate(events):
            self.log.append((stem, b % self.beats, m, d))
            if DRY:
                continue
            b = b + rng.uniform(-.7, 1.3) * late / self.beat if late else b
            if self.stems[stem]['lead']:
                x = voice(m, d * self.beat, 1.0, i)
                x = x if x.ndim == 2 else S.stereo(x, pan)
                self.put(stem, x * (.1 * v / (W.level(x) + 1e-9)), b)
                self.notes.append((b, m, d))
            elif d * self.beat < 1.5:
                self.put(stem, self.once((stem, id(voice), m, round(d, 3), i % var), lambda: voice(m, d * self.beat, 1.0, i % var)), b, v, pan)
            else:
                self.put(stem, voice(m, d * self.beat, 1.0, i), b, v, pan)

    def drum(self, stem, x, beats, v=1.0, pan=0.0, tone=None):
        for b in beats if tone else ():
            self.log.append((stem, b % self.beats, tone, .25))
        if not DRY:
            self.hits(stem, x, beats, v, pan)

    def bd(self, stem, x, beats, v=1.0):
        self.ks += [self.s(b) for b in beats]
        self.drum(stem, x, beats, v)

    def roll(self, *a, **k):
        if not DRY:
            roll(self, *a, **k)

    def raw(self, stem, make, beat, v=1.0, pan=0.0):
        """A sound without a pitch that the check can use."""
        if not DRY:
            self.put(stem, make(), beat, v, pan)

    def chords(self, text, at=0.0):
        ch = changes(text, at)
        for b, d, name, r, bass, pcs in ch:
            self.chord(b, d, [*pcs, bass])
            self.harm.append((b, d, name, r, bass, pcs))
        return ch


# ============================================================ voices as (midi, seconds, velocity, seed)
def sub(m, d, v, i):
    n = int((d + .04) * SR)
    t = np.arange(n) / SR
    return ((np.sin(2 * np.pi * S.hz(m) * t) + .2 * np.sin(4 * np.pi * S.hz(m) * t) + .06 * np.sin(6 * np.pi * S.hz(m) * t)) * env(n, .012, .06)).astype(np.float32)


def soft_low(cut=160, a=1.0, r=1.2):
    """A soft low saw under everything."""
    return lambda m, d, v, i: S.lp(S.mono_saw(m, d + r * .5, i, unison=1), cut) * env(int((d + r * .5) * SR), a, r)


horn = lambda bright=.8, a=.18, r=.9: lambda m, d, v, i: long_brass(m, d, i, bright, a, r)
brass = lambda bright=1.3, sw=.05: lambda m, d, v, i: S.brass_section(m, d, i, 4, bright, sw)
choir = lambda vow='ah', count=5, a=.25, r=1.0, vib=1.0: lambda m, d, v, i: F.singers(m, d, vow, 100 + i, count, a, r, '', vib)[0]
bow = lambda a=.12, bright=1.0: lambda m, d, v, i: F.strings(m, d, 1.0, i, a, bright)
cello = lambda bright=1.0, a=.15: lambda m, d, v, i: S.cello(m, d, i, bright, a)
organ = lambda stops='principal', a=.12, r=1.0: lambda m, d, v, i: S.organ([m], d, stops, i, a, r)
felt = lambda bright=.6, tail=1.5: lambda m, d, v, i: F.piano([m], d + tail, 1.0, i, bright=bright)
wire = lambda dur=4.0, damp=1.0, bright=1.0, pos=.19: lambda m, d, v, i: string_pluck(m, max(.3, min(dur, d + dur * .6)), i, damp, pos, bright)
ice = lambda a=1.5, r=2.0: lambda m, d, v, i: glass(m, d, i, a, r)
pad = lambda cut=1200: lambda m, d, v, i: F.brass_pad([m], d, 1, i, cut)
feedback = lambda a=.1, r=.6: lambda m, d, v, i: ebow(m, d, i, a, r)


def seq(m, d, v, i, cut=2200, width=.3):
    """A short dry sequencer note."""
    n = int((d + .12) * SR)
    f = np.full(n, S.hz(m))
    o = S.pulse_osc(f, width, 0.0) * .6 + S.saw_osc(f * 1.002, .3) * .4
    return S.lp(o * S.adsr(n, .003, .08, .3, .06, gate=d) * env(n, .002, .04), 350 + cut * np.exp(-np.arange(n) / SR / .07), 1.1)


def struck(m, d, v, i, ratios=(1, 2.0, 3.0, 4.2, 5.4), dur=3.0):
    """A bar of metal tuned to the chord, like a bell without its wrong notes."""
    return bell(m, dur, i, ratios, 0, .8)


def clear(m, d, v, i):
    """Felt piano and glass as one instrument."""
    return S.mix(F.piano([m], d + 2, 1.0, i, bright=.6), glass(m, d, i, .02, 1.2) * .35)


# ============================================================ the motifs. One table: theme -> (key, tune, what it does)
MOTIF = {
    'theme-union': ('E minor', 'E4:.5 F#4:.5 G4:1 D5:2 | C5:1.5 A4:.5 B4:2', 'climbs, leaps for the octave and falls one step short of it'),
    'theme-federation': ('D minor', 'D4:1 A4:2 | Bb4:1 F4:2 | G4:1 A4:2', 'short, LONG: three stately steps in three-time that open on the fifth'),
    'theme-navy': ('F Lydian', 'C5:1.5 D5:1.5 G5:1 | E5:1 B4:3', 'even steps, then it rests on the one cold note of the scale'),
    'theme-corporation': ('C# minor, raised seventh', 'E5:1.5 D#5:.5 B#4:1 C#5:1 | G#4:4', 'slides down past the home note, touches it from below and sinks'),
    'theme-spacers': ('G major, five notes', 'D4:.5 E4:.5 | G4:1 B4:2 | A4:2 E4:1', 'a walking song that starts before the bar'),
    'theme-reach': ('F# Phrygian', 'F#4:.75 A4:.75 G4:.5 F#4:2 | C#5:.75 B4:1.25', 'bites three times round one note, then jumps at you'),
}


def steps(ev):
    return [y[1] - x[1] for x, y in zip(ev, ev[1:])]


def motifs():
    import originality as O
    refs = {}
    for song, fn in T.originality_lines().items():
        for k, v in fn().items():
            refs[f'{song}/{k}'] = steps([(0, int(m)) for _, m, *_ in v])
    for name, cells in (('exploration', W.EX), ('turn-planning', [W.TP, W.TP2]), ('fleet-battle', W.FB)):
        refs[name] = steps([(0, m) for c in cells for _, m, _ in c])
    mine = {k: steps(tune(v[1])) for k, v in MOTIF.items()}
    for k, (key, text, why) in MOTIF.items():
        run, where = max((O.longest_common_run(mine[k], r), n) for n, r in refs.items())
        own, o2 = max((O.longest_common_run(mine[k], r), n) for n, r in mine.items() if n != k)
        print(f'{k:18} {key:26} {text}\n{"":18} {why}\n{"":18} semitone steps {mine[k]} | longest run shared with a repo tune: {run} of {len(mine[k])} ({where}); with another motif: {own} ({o2})')
    print('theme-xenoform      none that can be sung: five knocks whose gaps are wrong each time, and two tones that part')


# ============================================================ 1. Extrasolar Union
def union():
    """The leap in the motif reaches for the octave and gets the seventh. In the last statement it arrives, once."""
    p = Piece(84, 208, 'E minor', 'An old power walks through its own halls: a lone horn reaches for the top note and misses, until the whole fleet lifts it there once.', scales=[(0, 208, 'E harmonic')], carries='Motif: E F# G D, C A B.')
    sw = [(0, -8), (14, -8), (18, -3), (46, 0), (80, 1), (84, -4), (112, -2), (116, -3), (142, 0), (146, -2), (174, -1), (180, -8), (208, -8)]
    p.stem('horn', -17, 'nave', .35, lead=True); p.stem('top', -17.5, 'hall', .35, lead=True); p.stem('cello', -18, 'hall', .4, lead=True)
    p.stem('low', -21, 'hall', .25, auto=sw); p.stem('pad', -25, 'nave', .4, auto=sw); p.stem('counter', -25, 'hall', .45); p.stem('sub', -23, auto=sw)
    p.stem('steel', -27, 'nave', .5); p.stem('drum', -20, 'hall', .35); p.stem('field', -29, 'hall', .35); p.stem('choir', -26, 'nave', .5)
    A = 'Em:4 | Am:2 Bm:2 | C:4 | G:2 D:2 | G:4 | Am:4 | B7:4 | Em:4'
    B = 'C:4 | D:4 | Bm:4 | Em:4 | Am:4 | G/B:4 | Am/C:4 | B7:4'
    TA = 'E4:.5 F#4:.5 G4:1 D5:2 | C5:1.5 A4:.5 B4:2 | E4:.5 F#4:.5 G4:1 D5:1 C5:1 | B4:1.5 G4:.5 A4:2 | G4:.5 A4:.5 B4:1 D5:1.5 C5:.5 | C5:1.5 B4:.5 A4:2 | F#4:.5 G4:.5 A4:1 D#5:2! | '
    TB = 'G4:2 E4:1 G4:1 | A4:3 F#4:1 | B4:2 F#4:1 B4:1 | G4:4 | C5:2 A4:1 C5:1 | B4:2 G4:1 D4:1 | A4:1.5 B4:.5 C5:1 A4:1 | B4:2 D#5:2'
    ch = {b: p.chords(t, b) for b, t in ((0, 'Em:16'), (16, A), (48, A), (80, B), (112, 'Em:8 | G:8 | Am:8 | B7:8'), (144, A), (176, 'Em:8 | Am:2 Em:6 | Am:4 Bm:4 | Em:8'))}
    # the lone horn, twice; the second time it stops at the leap
    p.n('horn', tune('E4:.5 F#4:.5 G4:1 D5:2 | C5:1.5 A4:.5 B4:3', 2, .7, -12), horn(.55, .2, 1.4)); p.n('horn', tune('E4:.5 F#4:.5 G4:1 D5:3', 11, .6, -12), horn(.5, .2, 1.4))
    p.n('horn', tune(TA + 'B4:4', 16, .8, -12), horn(.75))
    p.n('horn', tune(TA + 'B4:4', 48, 1, -12), brass(1.1, .07)); p.n('top', tune(TA + 'B4:4', 48, .7), bow(.06, 1.0))
    p.n('cello', tune(TB, 80, .9, -12), cello(1.0, .16), -.1); p.n('horn', tune('B3:4 | E4:2 C4:2', 92, .35) + tune('B3:2 F#4:2', 108, .5), horn(.5, .4, 1.2))
    # the yard: the climb of the motif, forged one step higher each time
    for k, t in enumerate(('E4:.5 F#4:.5 G4:1 B4:2 | G4:4', 'G4:.5 A4:.5 B4:1 D5:2 | B4:4', 'A4:.5 B4:.5 C5:1 E5:2 | C5:1.5 B4:.5 A4:2', 'F#4:.5 G4:.5 A4:1 D#5:2 | F#4:.5 A4:.5 B4:1 D#5:2')):
        p.n('horn', tune(t, 112 + 8 * k, .75 + .08 * k, -12), brass(1.0 + .1 * k, .05))
    full = TA + 'E5:4'
    p.n('horn', tune(full, 144, 1.0, -12), brass(1.4, .05)); p.n('top', tune(full, 144, .9), bow(.05, 1.2)); p.n('top', tune(full, 144, .5), brass(1.2, .05)); p.n('horn', tune(full, 144, .5, -24), brass(.7, .05))
    p.n('horn', tune('E4:.5 F#4:.5 G4:1 D5:2 | C5:1.5 A4:.5 B4:3', 180, .65, -12), horn(.55, .2, 1.4)); p.n('cello', tune('E4:2 | A4:2 C5:2 | B4:2 F#4:2', 190, .5, -12), cello(.8, .3)); p.n('horn', tune('G4:.5 F#4:.5 E4:5', 200, .55, -12), horn(.45, .25, 1.6))
    lo, tk, fd = S.taiko(1.4, 41.2, 8), S.taiko(.8, 61.7, 5), S.snare(.12, 220, .9, 6, 5200)
    engine, engine_low = bow(.012, .9), cello(.7, .4)
    for b0, c in ch.items():
        for (b, d, name, r, bass, pcs), notes in zip(c, voicing(c, 52, 69)):
            quiet = b0 in (0, 176)
            p.n('sub', [(b, near(bass, 28), d - .1, 1)], sub)
            if b0 == 0:
                p.n('pad', [(b, m, d, .6) for m in (40, 28)], soft_low(300, 3, 3))
                continue
            p.n('pad', [(b, m, d, .9) for m in notes], bow(.5 if quiet or b0 == 80 else .25, .8) if b0 != 144 else pad(1500))
            if b0 in (48, 144):
                p.n('choir', [(b, m, d, .6 if b0 == 144 else .45) for m in notes], choir('ah' if b0 == 144 else 'oo', 5, .3, .9))
            if quiet:
                continue
            per = .25 if b0 in (112, 144) else .5  # the engine: eighths in the low strings, sixteenths when the yard works
            root, fifth = near(bass, 40), near(next(q for q in (pcs[2], pcs[0]) if q != bass), 41)
            fig = [root, root, fifth if fifth > root else fifth + 12, root, root + 12, root, fifth if fifth > root else fifth + 12, root]
            if b0 != 80:
                p.n('low', [(b + s * per, fig[s % 8] if per == .5 else fig[(s // 2) % 8], per * .8, 1.0 if s % (4 if per == .25 else 2) == 0 else .55) for s in range(int(d / per))], engine, -.1)
            else:
                p.n('low', [(b, root, d, .8)], engine_low, .15)
    for b in (48, 56, 64, 72, 112, 120, 128, 136, 144, 152, 160, 168):  # a struck beam on the bar; no small metal
        p.n('steel', [(b, near(next(c[4] for c in p.harm if c[0] <= b < c[0] + c[1]), 52), 4, 1)], struck, .25)
    for b0, L, g in ((48, 28, .7), (112, 32, .85), (144, 32, 1)):
        p.drum('drum', lo, [b0 + q for q in range(0, L, 4)], g); p.drum('drum', tk, [b0 + q + o for q in range(0, L, 4) for o in (2.5, 3, 3.5)], [.45, .6, .4], .2)
    for b0 in (60, 76, 108, 124, 140, 156):
        p.roll('field', b0 + 2, 2, .15, .8, fd, 4)
    p.roll('field', 136, 8, .05, .9, fd, 4); p.roll('drum', 140, 4, .1, .8, timpani(35, .8), 4)
    # answers in the held notes of the last statement: down the chord while the tune waits
    p.n('counter', tune('.:2 B5:.5 G5:.5 E5:1 | .:2 F#5:.5 D5:.5 B4:1 | .:2 G5:.5 E5:.5 G5:1 | .:2 F#5:.5 D5:.5 F#5:1 | .:2 B5:.5 G5:.5 D5:1 | .:2 E5:.5 C5:.5 E5:1 | .:2 F#5:.5 A5:.5 B5:1 | B5:.5 G5:.5 E5:.5 G5:.5 B5:2', 144, .9), bow(.03, 1.2), .3)
    p.n('counter', tune('.:2 E5:1 B4:1 | .:4 | .:2 G5:1 E5:1 | .:4 | .:2 D5:1 B4:1 | .:4 | .:4 | .:1 G4:1 B4:2', 16, .6), ice(.1, 1.5), .3)
    p.air, p.glue = 3.0, .25
    return p


# ============================================================ 2. Golden Federation
def federation():
    """A court dance slowed to the weight of a throne: short, LONG. Every bar leans on its second beat."""
    p = Piece(66, 168, 'D minor, gilded to D major', 'You stand in a hall the size of a moon while the empire enters, one heavy step at a time, and each cadence turns to gold.', bar=3,
              scales=[(0, 168, 'D melodic', ('F#', 'Eb'))], carries='Motif: D A, B-flat F, G A, always short and then long.')  # F sharp: the golden cadence; E flat: one distant chord
    sw = [(0, -9), (11, -7), (14, -5), (34, -3), (38, 0), (59, 1), (61, -6), (84, -6), (88, -4), (106.6, 2), (107.1, -14), (107.9, -14), (108, 2), (110, 2), (132, 4), (143, 4), (147, -8), (168, -9)]
    p.stem('tune', -16, 'nave', .35, lead=True); p.stem('high', -19, 'nave', .4, lead=True); p.stem('organ', -21, 'nave', .4, auto=sw); p.stem('pedal', -22, auto=sw)
    p.stem('choir', -20, 'nave', .5, lead=True); p.stem('voices', -24, 'nave', .5); p.stem('timp', -20, 'nave', .35); p.stem('gold', -25, 'nave', .5); p.stem('strings', -23, 'hall', .4); p.stem('bell', -27, 'void', .5)
    TT = 'D4:1 A4:2! | Bb4:1 F4:2! | G4:1 A4:2! | F4:1 D4:2 | F4:1 C5:2! | D5:1 Bb4:2! | C#5:1 E5:2! | D5:3'
    H = 'Dm:3 | Bb:3 | A7:3 | Dm:3 | F:3 | Gm:3 | A7:3 | D:3'
    M = 'D5:2 C5:1 | C5:1 A4:2 | Bb4:2 A4:1 | A4:1 F4:2 | G4:2 Bb4:1 | Bb4:1 F4:2 | E4:1 G4:2 | A4:3'
    ch = {b: p.chords(t, b) for b, t in ((0, 'Dm:12'), (12, H), (36, H), (60, 'Bb:3 | F:3 | Gm:3 | Dm:3 | Eb:3 | Bb/D:3 | A7/C#:3 | A7:3'), (84, 'Gm:6 | A7/G:6 | Dm/F:6 | A7:6'), (108, H),
                                         (132, 'Bb:3 | C:3 | D:6'), (144, 'Dm:3 | Bb:3 | A7:3 | Dm:3 | Gm:3 | Dm:3 | A7:3 | Dm:3'))}
    p.n('tune', tune(TT, 12, .75, -12), horn(.6, .14, 1.0))
    p.n('tune', tune(TT, 36, 1, -12), brass(1.1, .05)); p.n('high', tune(TT, 36, .6), horn(1.0, .08, .8)); p.n('tune', tune(TT, 36, .6, -24), brass(.7, .05))
    p.n('choir', tune(M, 60, .9), choir('oo', 7, .2, 1.1)); p.n('choir', tune(M, 60, .6, -12), choir('oh', 6, .2, 1.1))
    # the procession comes nearer: the first two notes of the motif, one step higher each time
    for k, t in enumerate(('G4:1 D5:2 | Bb4:1 G4:2', 'A4:1 E5:2 | C#5:1 A4:2', 'A4:1 F5:2 | D5:1 A4:2', 'E4:1 A4:2 | C#5:1 E5:2')):
        p.n('tune', tune(t, 84 + 6 * k, .7 + .1 * k, -12), brass(.9 + .12 * k, .06))
    p.n('tune', tune(TT, 108, 1, -12), brass(1.4, .04)); p.n('high', tune(TT, 108, .8), brass(1.4, .04)); p.n('tune', tune(TT, 108, .7, -24), brass(.8, .04)); p.n('choir', tune(TT, 108, .7), choir('ah', 7, .12, .9))
    p.n('tune', tune('F4:1 Bb4:2 | G4:1 C5:2 | A4:1 D5:5', 132, 1, -12), brass(1.4, .05)); p.n('high', tune('D5:1 F5:2 | E5:1 G5:2 | F#5:1 A5:5', 132, .9), brass(1.3, .05)); p.n('choir', tune('Bb4:3 | C5:3 | D5:6', 132, .8), choir('ah', 7, .2, 1.6))
    p.n('tune', tune('D4:1 A4:2 | Bb4:1 F4:2 | G4:1 A4:2 | F4:1 D4:2', 144, .6, -12), horn(.5, .16, 1.3)); p.n('choir', tune('Bb4:1 G4:2 | A4:1 F4:2 | E4:1 C#4:2 | D4:3', 156, .5), choir('oo', 6, .25, 1.4))
    harp, run, answer, skin = wire(3.0, 1.1, 1.0), bow(.01, 1.0), bow(.02, 1.2), lambda m, d, v, i: timpani(m, 2.2, i)
    for b0, c in ch.items():
        for (b, d, name, r, bass, pcs), notes, up in zip(c, voicing(c, 50, 67), voicing(c, 57, 73)):
            soft = b0 in (0, 12, 60, 144)
            p.n('pedal', [(b, near(bass, 26), d - .05, 1)], sub)
            p.n('organ', [(b, near(bass, 38), d, .9)] + [(b, m, d, .7) for m in notes if b0], organ('flute' if b0 == 60 else 'principal' if soft or b0 == 84 else 'full', .1, 1.2))
            if b0 in (36, 108, 132):
                p.n('voices', [(b, m, d, .8) for m in up], choir('ah', 5, .25, 1.0))
            tm = near(bass, 36) if near(bass, 36) < 47 else 35
            g = {0: .5, 12: .45, 36: .85, 60: 0, 84: .7, 108: 1, 132: 1, 144: .35}[b0]
            for q in range(0, int(d) if g else 0, 3):  # the drum leans on beat two as the tune does
                p.n('timp', [(b + q, tm, 1, g * .6), (b + q + 1, tm, 1, g)], skin)
            if b0 in (60, 108, 144):  # harp of gold: up the chord in eighths, open strings only
                hs = sorted({near(pcs[0], 50), near(pcs[2], 53), near(pcs[1], 59), near(pcs[0], 62), near(pcs[2], 65), near(pcs[1], 69)})
                p.n('gold', [(b + s * .5, hs[s % len(hs)], min(1.5, d - s * .5), .8 if s % 6 else 1) for s in range(int(d * 2))], harp, .25, late=.008)
            if b0 == 84:
                lo = sorted(near(q, 50) for q in pcs[:3])
                p.n('strings', [(b + s / 3, lo[(0, 1, 2, 1, 2, 1)[s % 6]] + (12 if s >= 9 else 0), .28, .9 if s % 3 == 0 else .55) for s in range(int(d * 3))], run, -.1)
            if b0 in (108, 132):  # an inner line in quavers answers in each long beat
                q = sorted(near(x, 62) for x in pcs[:3])
                for t in range(0, int(d), 3):
                    p.n('strings', [(b + t + 1.5, q[2], .5, .7), (b + t + 2, q[1], .5, .7), (b + t + 2.5, q[0], .5, .8)], answer, .3)
    p.n('bell', [(b, m, 3, v) for b, m, v in ((0, 50, .9), (6, 50, .6), (36, 50, .8), (57, 62, .7), (108, 50, 1), (138, 62, 1), (138, 66, .6), (144, 50, .7), (165, 50, .5))], lambda m, d, v, i: struck(m, d, v, i, dur=6.0))
    p.roll('timp', 102, 6, .06, .9, timpani(45, .8), 6); p.roll('timp', 34.5, 1.5, .1, .5, timpani(45, .8), 6)
    p.air, p.glue = 3.0, .2
    return p


# ============================================================ 3. Jovian Systems Navy
def navy():
    """Machines that keep perfect time and never raise their voice; then the hull opens and the same five notes turn to iron."""
    p = Piece(92, 240, 'F Lydian; D minor when the hull opens', 'A calm, clean signal from ships you cannot see; halfway through you learn what was behind the calm.',
              scales=[(112, 176, 'D melodic', ('Eb',)), (0, 240, 'F lydian')], carries='Motif: C D G, E B.')
    p.stem('tone', -18, 'hall', .5, lead=True, echo=(1.5, .3, .2)); p.stem('voice', -20, 'nave', .5, lead=True); p.stem('iron', -14, 'hall', .3, lead=True)
    p.stem('clock', -28, 'hall', .35, auto=[(0, -3), (48, 0), (80, 0), (84, -5), (108, 2), (112, 0), (240, -4)]); p.stem('air', -26, 'nave', .5); p.stem('sub', -21, duck=.35); p.stem('bass', -21, duck=.4, lp=2600)
    p.stem('kick', -17); p.stem('hit', -23.5, 'hall', .35); p.stem('tops', -34, 'dry', .3); p.stem('scan', -31, 'void', .7); p.stem('emp', -22, 'nave', .45)
    TT = 'C5:1.5 D5:1.5 G5:1 | E5:1 B4:3 | A4:1.5 B4:1.5 E5:1 | C5:1 G4:3 | C5:1.5 D5:1.5 F5:1 | E5:1 D5:3 | B4:1.5 D5:1.5 E5:1 | C5:4'
    H = 'F:4 | Em:4 | Asus2:4 | C:4 | Dm:4 | G:4 | Em:4 | F:4'
    BR = 'E5:3 D5:1 | C5:4 | D5:3 B4:1 | A4:4 | G4:2 B4:2 | D5:4 | C5:2 E5:2 | B4:4'
    D1 = 'A4:1.5 D5:1.5 G5:1 | F5:1 C5:3 | Bb4:1.5 D5:1.5 F5:1 | G5:1 D5:3 | G4:1.5 C5:1.5 E5:1 | G5:1 E5:3 | A4:1.5 C#5:1.5 G5:1 | E5:4'
    D2 = 'A4:1.5 D5:1.5 G5:1 | F5:1 C5:3 | Bb4:1.5 D5:1.5 G5:1 | F5:1 D5:3 | G4:1.5 Bb4:1.5 D5:1 | Eb5:1 Bb4:3 | A4:1.5 C#5:1.5 G5:1 | E5:4'
    ch = {b: p.chords(t, b) for b, t in ((0, 'F:16'), (16, H), (48, H), (80, 'Am:4 | F:4 | G:4 | Dm:4 | Em:4 | G/B:4 | Am:4 | Em:4'), (112, 'Dm:8 | Bb:4 Gm:4 | C:8 | A7:8'), (144, 'Dm:8 | Bb:8 | Gm:4 Eb:4 | A7:8'),
                                         (176, H), (208, 'F:4 | Em:4 | Asus2:4 | C:4 | F:16'))}
    p.n('tone', tune('C5:1.5 D5:1.5 G5:3', 8, .6), clear); p.n('tone', tune(TT, 16, .8), clear)
    p.n('tone', tune(TT, 48, .8), clear); p.n('voice', tune(TT, 48, .8), choir('oo', 6, .1, .9, .5))
    p.n('voice', tune(BR, 80, .8, -12), cello(.9, .2)); p.n('voice', tune(BR, 80, .4), choir('oo', 5, .3, 1.2, .5))
    iron = lambda m, d, v, i: S.mix(F.darksaw(m - 12, d, 1, i, cut=600, env=1800) * .8, S.brass_section(m - 12, d, i, 4, 1.0, .03))
    p.n('iron', tune(D1, 112, .85), iron); p.n('iron', tune(D2, 144, 1), iron); p.n('iron', tune(D2, 144, .5), feedback(.03, .4))
    p.n('tone', tune(TT, 176, .9), clear); p.n('voice', tune(TT, 176, .8), choir('ah', 6, .1, .9, .5)); p.n('iron', tune(TT, 176, .4, -12), horn(.7, .1, .8))
    p.n('tone', tune('C5:1.5 D5:1.5 G5:1 | E5:1 B4:3 | A4:1.5 B4:1.5 E5:1 | C5:1 G4:3', 208, .6), clear); p.n('tone', tune('C5:1.5 D5:1.5 G5:4', 226, .5), clear)
    ks, sn, ht = S.kick(1.1, .4, 49, .4, 1.8), F.dnb_snare(4, 196, 5200), S.hat(.035, 5, 10500, .15)
    reese = lambda m, d, v, i: F.reese(m, d, 1, i, tear=0)
    for b0, c in ch.items():
        opened = b0 in (112, 144)
        for (b, d, name, r, bass, pcs), notes in zip(c, voicing(c, 55, 72)):
            p.n('air', [(b, m, d, .8) for m in notes], ice(.8, 1.6) if not opened else pad(600))
            if not opened:
                p.n('sub', [(b + q, near(bass, 29), 2.4, 1) for q in range(0, int(d), 4)] + [(b + q + 3, near(bass, 29), .8, .7) for q in range(0, int(d), 4) if b0 in (48, 176)], sub)
            order = [notes[0], notes[2], notes[1], notes[2], notes[0] + 12, notes[2], notes[1], notes[2]] if b0 != 80 else [notes[0], notes[1], notes[2], notes[1]] * 2
            if b0 != 80 or b >= 96:  # exact eighths, then sixteenths. It never swings
                per = .25 if b0 in (112, 144, 176) else .5
                p.n('clock', [(b + s * per, order[s % 8], per * .55, 1 if s % 8 == 0 else .55) for s in range(int(d / per)) if not (b0 == 0 and b + s * per < 4)], seq, .3)
            for q in range(0, int(d) if opened else 0, 4):  # the bass walks in the rhythm of the motif
                for o, ln in ((0, 1.4), (1.5, 1.4), (3, .9)):
                    p.n('sub', [(b + q + o, near(bass, 28), ln, 1)], sub); p.n('bass', [(b + q + o, near(bass, 40), ln, 1)], reese)
    p.bd('kick', ks, [b + o for b in range(48, 80, 4) for o in (0, 3)] + [b + o for b in range(176, 208, 4) for o in (0, 1.5, 3)], .7); p.bd('kick', ks, [b + o for b in range(112, 172, 4) for o in (0, 1.5, 3)])
    p.drum('hit', sn, [b + 2 for b in range(112, 172, 4)], 1, tone=55); p.drum('hit', S.lp(sn, 2600), [b + 2 for b in range(48, 80, 4)] + [b + 2 for b in range(176, 208, 4)], .4)
    p.drum('tops', ht, [b * .5 for b in range(96, 160)] + [b * .5 for b in range(352, 416)], [.5, .9], .2); p.drum('tops', ht, [b * .25 for b in range(448, 688)], [.6, .3, .9, .3], .2)
    for b, m in ((112, 38), (128, 36), (144, 38), (160, 43), (172, 45)):  # the strike: a pulse that empties the room
        p.n('emp', [(b, m, 3, 1)], lambda m, d, v, i: F.braam(m, d, i))
    ping = lambda m, d, v, i: (np.sin(2 * np.pi * S.hz(m) * np.arange(int(1.2 * SR)) / SR) * S.expdec(int(1.2 * SR), .22) * env(int(1.2 * SR), .004, .2)).astype(np.float32)
    p.n('scan', [(b, 81 if b in (4, 84, 236) else 83, 1, v) for b, v in ((4, 1), (22, .5), (38, .5), (84, .7), (98, .7), (214, .6), (236, .6))], ping, .5)  # one ping, far out
    p.roll('hit', 172, 4, .06, .7)
    p.air, p.glue = 2.5, .25
    return p


# ============================================================ 4. No More Beyond Corporation
def drop(m, d, v, i, top=20):
    """A weight let go: a sine that falls to its note, for a gravity weapon."""
    n = int((d + .1) * SR)
    t = np.arange(n) / SR
    f = S.hz(m) * 2 ** (top / 12 * np.exp(-t / .11))
    return (np.tanh(1.8 * np.sin(2 * np.pi * np.cumsum(f) / SR)) * env(n, .004, d * .6)).astype(np.float32)


def corporation():
    """Expensive, quiet, exact. In the middle the same five notes come back at half speed with the weight of a collapsing star."""
    p = Piece(76, 192, 'C-sharp minor with a raised seventh', 'Cold luxury: a glass of something rare in a room with no windows; then the people who own the room show what they can do.',
              scales=[(0, 192, 'C# harmonic', ('B', 'F', 'D'))], carries='Motif: E D# B# C#, G#.')
    p.stem('glass', -18, 'nave', .5, lead=True, echo=(1.5, .3, .22)); p.stem('voice', -17, 'nave', .45, lead=True); p.stem('mass', -12.5, 'hall', .35, lead=True)
    p.stem('pad', -25, 'nave', .45, duck=.45, auto=[(0, -6), (16, -2), (48, 0), (80, -8), (96, 1), (144, 0), (176, -4), (192, -6)]); p.stem('pluck', -27, 'hall', .35, echo=(.75, .35, .25)); p.stem('sub', -18, duck=.5)
    p.stem('reese', -22, duck=.6, lp=2200); p.stem('fall', -17, 'hall', .25); p.stem('kick', -14); p.stem('snare', -20, 'hall', .3); p.stem('hats', -33, 'dry', .3); p.stem('bow', -22, 'hall', .4); p.stem('choir', -27, 'nave', .5)
    H = 'C#mM7:3 C#m:5 | AM7:3 A:5 | F#mM7:3 F#m:5 | G#7:8'
    TT = 'E5:1.5 D#5:.5 B#4:1 C#5:1 | G#4:4 | C#5:1.5 B4:.5 G#4:1 A4:1 | E4:4 | A5:1.5 G#5:.5 E#5:1 F#5:1 | C#5:4 | F#5:1.5 E5:.5 D#5:1 B#4:1 | D#5:2 B#4:2'
    ch = {b: p.chords(t, b) for b, t in ((0, 'C#mM7:11 C#m:5'), (16, H), (48, H), (80, 'C#mM7:10 C#m:6'), (96, 'C#mM7:6 C#m:2 | DM7:6 D:2 | F#mM7:6 F#m:2 | G#7:8 | C#mM7:6 C#m:2 | D:4 G#7:4'), (144, H), (176, 'C#mM7:3 C#m:5 | AM7:3 A:5'))}
    crystal = lambda m, d, v, i: S.mix(glass(m, d, i, .015, 1.6), F.piano([m], d + 2, .8, i, bright=.75))
    p.n('glass', tune('E5:1.5 D#5:.5 B#4:1 C#5:3', 8, .6), crystal); p.n('glass', tune(TT, 16, .85), crystal)
    p.n('voice', tune(TT, 48, .85), choir('oo', 3, .06, .8, .8)); p.n('glass', tune(TT, 48, .5), crystal)
    p.n('glass', tune('E5:1.5 D#5:.5 B#4:3 .:3 C#5:4', 82, .6), crystal)
    low = lambda b=1.1: lambda m, d, v, i: S.mix(S.brass_section(m, d, i, 5, b, .03), S.brass_section(m - 12, d, i + 40, 4, .7, .03) * .8)
    p.n('mass', tune('E4:3 D#4:1 B#3:2 C#4:2 | F#4:3 E4:1 C#4:2 D4:2 | A4:3 G#4:1 E#4:2 F#4:2 | B#4:3 C#5:1 D#5:4 | E5:3 D#5:1 B#4:2 C#5:2 | F#5:2 D5:2 F#5:2 D#5:2', 96, 1, -12), low(1.3))
    p.n('voice', tune('E5:3 D#5:1 B#4:2 C#5:2 | F#5:3 E5:1 C#5:2 D5:2 | A5:3 G#5:1 E#5:2 F#5:2 | D#5:8 | E5:3 D#5:1 B#4:2 C#5:2 | F#5:2 D5:2 F#5:2 D#5:2', 96, .6), choir('ah', 6, .08, .8))
    p.n('voice', tune(TT, 144, .9), choir('ah', 4, .06, .8)); p.n('mass', tune(TT, 144, .7, -12), low(1.0)); p.n('glass', tune(TT, 144, .5), crystal)
    p.n('glass', tune('E5:1.5 D#5:.5 B#4:1 C#5:1 | G#4:4 | C#5:1.5 B4:.5 G#4:1 A4:1 | E4:4', 176, .6), crystal)
    # what the held notes leave open: a cello line that moves only then
    p.n('bow', tune('.:4 | E4:1.5 D#4:.5 C#4:2 | .:4 | C#4:1.5 B3:.5 A3:2 | .:4 | A3:1.5 G#3:.5 F#3:2 | .:4 | G#3:2 F#3:2', 16, .8), cello(.9, .15), -.2)
    p.n('bow', tune('.:4 | G#4:1 C#5:1 E5:2 | .:4 | A4:1 C#5:1 E5:2 | .:4 | A4:1 C#5:1 F#5:2 | .:4 | G#4:1 B#4:1 F#5:2', 48, .8) + tune('.:4 | G#4:1 C#5:1 E5:2 | .:4 | A4:1 C#5:1 E5:2 | .:4 | A4:1 C#5:1 F#5:2 | .:4 | G#4:1 B#4:1 F#5:2', 144, 1), bow(.05, 1.1), -.2)
    air, saws, ree, voices = ice(1.2, 1.8), pad(1100), lambda m, d, v, i: F.reese(m, d, 1, i, tear=.2), choir('ah', 5, .2, .9)
    for b0, c in ch.items():
        for (b, d, name, r, bass, pcs), notes in zip(c, voicing(c, 54, 71)):
            p.n('pad', [(b, m, d, .9) for m in notes], saws if b0 in (96, 144) else air)
            if b0 == 96:
                p.n('choir', [(b, m, d, .8) for m in notes], voices)
            root = near(bass, 25)
            if b0 not in (96,):
                p.n('sub', [(b, root, d - .1, 1)] if b0 in (0, 80, 176, 16) else [(b + q, root, l, 1) for q in range(0, int(d), 1) for o, l in ((0, 1.6),) if (b + q) % 4 in (0, 2.5, 3)], sub)
            if b0 in (48, 144):
                p.n('sub', [(b + q, root, .4, .8) for q in np.arange(0, d, .5) if (b + q) % 4 in (1.5, 2.5)], sub)
            if b0 in (16, 48, 144):  # a clockwork of glass: groups of three over the four
                p.n('pluck', [(b + s * .5, notes[(int((b + s * .5 - b0) * 2)) % 3] + 12, .3, 1 if s % 3 == 0 else .6) for s in range(int(d * 2))], seq, .35)
    for b, m, L in ((96, 25, 8), (104, 26, 8), (112, 30, 8), (120, 32, 8), (128, 25, 8), (136, 26, 4), (140, 32, 4)):  # the weapon: it falls, and everything leans toward it
        p.n('fall', [(b, m, 3.2, 1)] + ([(b + 5.5, m, 1.4, .6)] if L == 8 else []), drop)
        for o, l in ((0, 1.4), (1.5, .9), (2.5, 1.4), (4, 1.4), (5.5, .9), (6.5, 1.4)):
            if o < L:
                up = 7 if o in (4, 5.5) and L == 8 else 0  # the fifth, where the tune has the raised seventh
                p.n('reese', [(b + o, m + 12 + up, l, 1)], ree); p.n('sub', [(b + o, m + up, l, .9)], sub)
    ks, sn, ht = S.kick(1.2, .5, 48, .5, 2.0), S.mix(F.dnb_snare(6, 185, 5600), S.clap(.3)), S.hat(.03, 5, 11000, .1)
    for b0, L, g in ((48, 32, .8), (96, 48, 1.1), (144, 32, .95)):
        for b in range(b0, b0 + L, 4):
            p.bd('kick', ks, [b, b + 1.5, b + 2.5] if (b - b0) % 8 == 0 else [b, b + 2.5, b + 3.75], g); p.drum('snare', sn, [b + 1, b + 3] if b0 != 96 else [b + 2], g, tone=54)
            p.drum('hats', ht, [b + s / 4 for s in range(16)], [.8, .35, .6, .35], .2)
    p.bd('kick', S.lp(ks, 160), [80, 82.5, 84, 86.5, 88, 90.5, 92], .7); p.roll('snare', 94, 2, .05, .6)
    p.air, p.glue, p.drive = 3.0, .3, .5
    return p


# ============================================================ 5. Spacers
def spacers():
    """Three-time, plucked by hand, sung with a closed mouth. It walks; it does not march."""
    p = Piece(108, 252, 'G major', 'People who were born between the stars sing an old walking song in a greenhouse, far from any ground to walk on.', bar=3, scales=[(0, 252, 'G major')], carries='Motif: D E, G B, A E.')
    p.stem('string', -18, 'hall', .3, lead=True); p.stem('fiddle', -18, 'hall', .4, lead=True); p.stem('hum', -19, 'nave', .4, lead=True); p.stem('cello', -19, 'hall', .4, lead=True)
    p.stem('hand', -23, 'hall', .3, auto=[(0, -4), (12, -1), (60, 0), (108, -3), (156, 2), (204, -2), (252, -4)]); p.stem('bass', -21, 'room', .3); p.stem('reed', -27, 'hall', .4); p.stem('drum', -22, 'room', .4); p.stem('leaf', -31, 'nave', .6); p.stem('under', -24, 'hall', .4)
    H = 'G:3 | Am:3 | C:3 | D:3 | G:3 | G/B:3 | Am:3 | D:3 | Em:3 | C:3 | G/B:3 | D:3 | Em:3 | Am:3 | D:3 | G:3'
    TT = 'D4:.5 E4:.5 | G4:1 B4:2 | A4:2 E4:1 | G4:1 E4:2 | D4:2 D4:.5 E4:.5 | G4:1 B4:2 | D5:2 B4:1 | C5:1 A4:2 | A4:2 B4:.5 C5:.5 | D5:1 E5:2 | E5:1 C5:2 | D5:1 B4:2 | A4:2 D4:.5 E4:.5 | G4:1 B4:2 | A4:2 C5:1 | A4:1 F#4:2 | G4:2'
    T2 = 'D4:.5 E4:.5 | G4:1 B4:2 | A4:2 E4:1 | G4:1 E4:1 G4:1 | D4:2 D4:.5 E4:.5 | G4:1 B4:2 | D5:2 E5:.5 D5:.5 | C5:1 A4:2 | A4:2 B4:.5 C5:.5 | D5:1 E5:2 | G5:1 E5:1 C5:1 | D5:1 B4:2 | A4:2 D4:.5 E4:.5 | G4:1 B4:2 | A4:1.5 B4:.5 C5:1 | A4:1 F#4:2 | G4:2'
    BR = 'B4:3 | A4:2 F#4:1 | G4:3 | D4:2 G4:1 | A4:1 C5:2 | B4:3 | G4:1 E4:2 | F#4:2 A4:1 | B4:2 E5:1 | D5:2 A4:1 | C5:3 | B4:2 G4:1 | C5:1 E5:2 | E5:1 C5:2 | D5:3 | A4:2'
    ch = {b: p.chords(t, b) for b, t in ((0, 'G:3 | C/G:3 | G:3 | C/G:3'), (12, H), (60, H), (108, 'Em:3 | D:3 | C:3 | G:3 | Am:3 | Em:3 | C:3 | D:3 | Em:3 | D:3 | C:3 | G/B:3 | Am:3 | C:3 | D:6'), (156, H), (204, 'G:3 | Am:3 | C:3 | D:3 | G:3 | Am:3 | C:3 | G:3 | Em:3 | C:3 | G/B:3 | D:3 | G:3 | C/G:3 | G:6'))}
    pick, soft, thumb = wire(4.0, .9, 1.05), wire(3.0, 1.2, .8, .3), wire(4.0, 1.0, .7, .32)
    p.n('string', tune(TT, 11, .85), pick, late=.012)
    p.n('fiddle', tune(T2, 59, .8), bow(.07, .9), .1, late=.012); p.n('hum', tune(T2, 59, .6, -12), choir('oo', 6, .12, .8), late=.012)
    p.n('cello', tune(BR, 108, .8, -12), cello(.9, .18), -.15); p.n('hum', tune(BR, 108, .45), choir('oo', 5, .25, 1.0))
    p.n('fiddle', tune(T2, 155, .9), bow(.05, 1.1), .1, late=.01); p.n('hum', tune(T2, 155, .9), choir('ah', 7, .1, .8), late=.012); p.n('string', tune(T2, 155, .6), pick, late=.01); p.n('hum', tune(T2, 155, .6, -12), choir('oh', 6, .1, .8), late=.012)
    p.n('hum', tune('D4:.5 E4:.5 | G4:1 B4:2 | A4:2 E4:1 | G4:1 E4:2 | D4:2', 203, .7), choir('oo', 4, .15, 1.0), late=.012); p.n('string', tune('D4:.5 E4:.5 | G4:1 B4:2 | A4:2 E4:1 | G4:1 E4:2 | D4:2', 215, .7), pick, late=.012)
    p.n('fiddle', tune('B4:1 E5:2 | C5:3 | D5:1 B4:2 | A4:3 | B4:3', 228, .45), bow(.3, .8), .1); p.n('string', tune('D4:.5 E4:.5 | G4:5', 239, .5) + tune('D4:.5 E4:.5 | B3:4', 245, .4), pick, late=.012)
    # a second voice below the tune: the next chord note at least a third down
    for b, m, d, v in tune(T2, 155):
        c = next((h for h in p.harm if h[0] <= b < h[0] + h[1]), None)
        if d >= 1 and c:
            p.n('under', [(b, max(x for x in range(m - 9, m - 2) if x % 12 in c[5]), d, .9)], fiddle2, -.35)
    reed, water = organ('flute', .3, .6), lambda m, d, v, i: glass(m, .25, i, .004, .9)
    for b0, c in ch.items():
        for k, ((b, d, name, r, bass, pcs), notes) in enumerate(zip(c, voicing(c, 55, 69))):
            for q in range(0, int(d), 3):
                low = near(bass, 43) if b0 != 108 else near(bass, 40)
                fig = [notes[0], notes[1], notes[2], notes[1], notes[2]] if k % 2 else [notes[1], notes[0], notes[2], notes[1], notes[0]]
                p.n('hand', [(b + q, low, 2.6, 1)] + [(b + q + .5 + s * .5, fig[s], 2.4 - s * .5, (.5, .75, .5, .7, .45)[s]) for s in range(5)], soft, .25, late=.012)
                if b0 in (60, 156):
                    p.n('bass', [(b + q, near(bass, 31), 1.8, 1), (b + q + 2, near(pcs[2], 31), .9, .6)], thumb)
                elif b0 == 108:
                    p.n('bass', [(b + q, near(bass, 31), 2.8, .8)], thumb)
            if b0 in (60, 108, 156, 204):
                p.n('reed', [(b, m, d, .9 if b0 == 156 else .6) for m in notes], reed)
    skin, tap = S.lp(S.taiko(.7, 73.4, 5), 700), S.lp(S.taiko(.35, 146.8, 7), 1600)
    p.drum('drum', skin, [b for b in range(60, 108, 3)] + [b for b in range(156, 204, 3)], .9); p.drum('drum', tap, [b + o for b in range(60, 108, 3) for o in (1.5, 2)] + [b + o for b in range(156, 204, 3) for o in (1, 1.5, 2, 2.5)], [.3, .5], .2)
    rng = RNG(12)  # water in the greenhouse: single drops on the notes of the chord
    for b0 in list(range(2, 12, 5)) + list(range(108, 156, 6)) + list(range(206, 250, 7)):
        c = next(h for h in p.harm if h[0] <= b0 < h[0] + h[1])
        p.n('leaf', [(b0 + float(rng.uniform(0, .6)), near(c[5][int(rng.integers(0, 3))], 79), .24, .8)], water, float(rng.uniform(-.7, .7)))
    p.air, p.glue = 4.5, .15
    return p


fiddle2 = bow(.07, .9)


# ============================================================ 6. Perdition's Reach
def two_step(p, bars, kicks, tone, fill=(), hats=1.0):
    """Drum and bass whose snare body is tuned to the key. Stems: kick, snare, tops."""
    sn, gh = X.drum_kit(p, tone)
    ks, ch, oh = S.kick(**KICK), S.hat(.04, 5, 10000, .2), S.hat(.18, 4, 8500, .3)
    mt = round(69 + 12 * np.log2(tone / 440))
    for i, b in enumerate(bars):
        p.bd('kick', ks, [b + s / 4 for s in kicks[i % len(kicks)]]); p.drum('snare', sn, [b + 1, b + 3] if b not in fill else [b + 1, b + 2.5, b + 3, b + 3.5], [1, 1] if b not in fill else [1, .6, .8, .9], tone=mt)
        for s, v in GHOST:
            p.drum('tops', gh[(s + i) % len(gh)], [b + s / 4], v * .7, .3 * np.sin(s))
        p.drum('tops', ch, [b + s / 4 for s in range(16) if s != 14], [.8 * hats, .3 * hats], .2); p.drum('tops', oh, [b + 3.5], .45 * hats, .2)


def tether(p, stem, b, beats, m, start=-17):
    """The hook bites and the line comes tight: a tone of sinew pulled up to its note, where it holds."""
    def make():
        d = beats * p.beat
        u = np.linspace(0, 1, 40)
        path = m + start * (1 - u) ** 2.2
        return S.mix(creature(path, d, 5, 3, .5, .15, 1.1, .3, .04), spectral(path, d, 3, 1.0, .3, .04, 1.7, .6, 18) * .7)
    p.log.append((stem, (b + beats * .8) % p.beats, m, beats * .2))
    p.raw(stem, make, b)


def reach():
    """174 beats a minute and it does not breathe with you. Muscle, breath and a pulse under the drums; a chant that wants you to kneel."""
    p = Piece(174, 448, 'F-sharp Phrygian', 'Something that was human runs at you and does not slow down: a pulse, a breath, a hook in the hull, and then all of them.', True,
              scales=[(352, 416, 'A phrygian'), (0, 448, 'F# phrygian')], carries='Motif: F# A G F#, C# B.')
    act = [(0, -10), (30, -2), (32, 0), (448, -8)]
    p.stem('kick', -11.5); p.stem('snare', -14.5, 'room', .25); p.stem('tops', -26, 'dry', .2); p.stem('sub', -14, duck=.6); p.stem('flesh', -17, duck=.6, auto=act)
    p.stem('lead', -14, 'hall', .3, lead=True); p.stem('cry', -17, 'nave', .35, lead=True); p.stem('chant', -18, 'nave', .4, lead=True); p.stem('run', -25.5, 'room', .25, duck=.3); p.stem('pad', -26, 'nave', .4, duck=.4)
    p.stem('heart', -17, 'room', .2); p.stem('breath', -30, 'hall', .3); p.stem('hook', -18, 'hall', .3); p.stem('hit', -16, 'nave', .4)
    H, HU = 'F#m:8 | G:8 | D:8 | Em:4 C#dim:4', 'Am:8 | Bb:8 | F:8 | Gm:4 Edim:4'  # the last 16 bars stand a minor third higher
    TT = 'F#4:.75 A4:.75 G4:.5 F#4:2 | C#5:.75 B4:1.25 A4:2 | G4:.75 B4:.75 A4:.5 G4:2 | D5:.75 B4:1.25 G4:2 | F#4:.75 A4:.75 G4:.5 F#4:2 | D5:.75 B4:1.25 A4:2 | E4:.75 G4:.75 F#4:.5 E4:2 | C#5:.75 E5:1.25 G4:2'
    T2 = 'F#4:.75 A4:.75 G4:.5 F#4:2 | C#5:.75 B4:1.25 A4:2 | G4:.75 B4:.75 A4:.5 G4:2 | D5:.75 E5:1.25 D5:2 | F#5:.75 A5:.75 G5:.5 F#5:2 | D5:.75 B4:1.25 A4:2 | E5:.75 G5:.75 F#5:.5 E5:2 | C#5:.75 B4:.75 C#5:.5 E5:2'
    ch = {b: p.chords(t, b) for b, t in ((0, 'F#m:32'), (32, H), (64, H), (96, H), (128, H), (160, H), (192, 'F#m:16 | G:16 | F#m:16 | Em:8 G:8'), (256, 'F#m:16 | G:8 | C#dim:8'), (288, H), (320, H), (352, HU), (384, HU), (416, 'F#m:32'))}
    bite = lambda m, d, v, i: S.mix(saw_lead(m, d, i, .7), F.darksaw(m, d, 1, i, cut=800, env=2400) * .6)
    throat = lambda m, d, v, i: S.mix(creature([m, m, m - .1], d, i, 3, .35, .08, .9, .015, .2), spectral(m, d, i, 1.0, .012, .25, 1.4, .6, 20) * .7)
    p.n('lead', [e for e in tune(TT, 32, .6) if e[0] < 48], throat); p.n('lead', [e for e in tune(TT, 32, .8) if e[0] >= 48], throat)
    p.n('lead', tune(TT, 64), bite); p.n('lead', tune(TT, 96), bite); p.n('cry', tune(TT, 96, .5, -12), throat)
    p.n('lead', tune(T2, 128), bite); p.n('cry', tune(T2, 128, .7, -12), throat); p.n('lead', tune(T2, 160), bite); p.n('cry', tune(T2, 160, .7, -12), brass(1.4, .03))
    # the congregation: one note, the rhythm of the motif, then the step up that hurts
    K = '{0}3:.75 {0}3:.75 {0}3:.5 {0}3:2 .:4 | {0}3:.75 {0}3:.75 {0}3:.5 {0}3:2 {1}3:3 .:1'
    for k, (a, z) in enumerate((('F#', 'A'), ('G', 'B'), ('F#', 'A'))):
        p.n('chant', tune(K.format(a, z), 192 + 16 * k, .9), lambda m, d, v, i: S.male_choir(m, d, 'oh', i, 7, .04, .35, .3)); p.n('chant', tune(K.format(a, z), 192 + 16 * k, .6, -12), lambda m, d, v, i: S.male_choir(m, d, 'oh', 20 + i, 6, .04, .35, .3))
    p.n('chant', tune('E3:.75 E3:.75 E3:.5 G3:2 B3:4 | G3:.75 B3:.75 A3:.5 G3:6', 240, 1), lambda m, d, v, i: S.male_choir(m, d, 'ah', i, 8, .04, .4, .3))
    p.n('cry', tune('.:4 C#5:3 A4:1 | .:4 C#5:2 A4:1 C#5:1 | .:4 D5:4 | .:4 B4:4 | .:4 C#5:3 F#5:1 | .:4 F#5:4', 192, .7), choir('ah', 1, .1, .8, 1.4))
    p.n('lead', tune('F#4:.75 A4:.75 G4:.5 F#4:2 .:4 | F#4:.75 A4:.75 G4:.5 F#4:2 C#5:4 | G4:.75 B4:.75 A4:.5 G4:2 D5:4 | E5:.75 G5:.75 F#5:.5 E5:2 C#5:.75 E5:.75 G5:.5 E5:2', 256, .8), throat)
    # the end: tune in front, its answer behind it in every held note
    ANS = '.:2 F#5:.5 G5:.5 F#5:1 | .:2 C#5:.5 B4:.5 C#5:1 | .:2 D5:.5 E5:.5 D5:1 | .:2 B4:.5 A4:.5 B4:1 | .:2 A4:.5 B4:.5 A4:1 | .:2 F#4:.5 G4:.5 A4:1 | .:2 G4:.5 F#4:.5 G4:1 | .:2 C#5:.5 D5:.5 E5:1'
    for b in (288, 320, 352, 384):
        up = 3 if b >= 352 else 0
        p.n('lead', tune(TT if b in (288, 320) else T2, b, 1, up), bite)
        p.n('cry', tune(ANS if b in (288, 320) else (TT if b == 352 else T2), b, .7, 0 if b in (288, 320) else up - 12), throat if b != 384 else brass(1.5, .03))
        if b >= 352:
            p.n('chant', tune('A4:8 | Bb4:8 | C5:8 | Bb4:8', b, .6), choir('ah', 7, .1, .6))
    growl = lambda m, d, v, i: F.growl(m, d * .94, (1 + i % 3) / max(d, .1), 1, i, 260, 1100)
    muscle = lambda m, d, v, i: string_pluck(m, max(.25, d * 1.2), i, 7, .1, 1.3)  # a tendon, not a string
    saws = pad(900)
    for b0, c in ch.items():
        dropped = b0 in (64, 96, 128, 160, 288, 320, 352, 384)
        for (b, d, name, r, bass, pcs), notes in zip(c, voicing(c, 49, 65)):
            root = near(bass, 28)
            if b0 not in (0, 416):
                p.n('pad', [(b, m, d, .8) for m in notes], saws)
            if dropped:
                for q in range(0, int(d), 4):
                    for o, l in ((0, 1.4), (1.5, .9), (2.5, 1.4)):
                        p.n('sub', [(b + q + o, root, l, 1)], sub); p.n('flesh', [(b + q + o, root + 12, l, 1)], growl)
            else:
                p.n('sub', [(b + q, root, 7.6, .8) for q in range(0, int(d), 8)], sub)
            if b0 not in (0, 192, 416):
                rn = [near(r, 54), near(r, 54), near(pcs[1], 55), near(r, 54), near(pcs[2], 57), near(r, 54), near(pcs[1], 55), near(r, 54)]
                p.n('run', [(b + s / 4, rn[(s * 3 if b0 >= 288 else s) % 8], .22, 1 if s % 4 == 0 else .6) for s in range(int(d * 4))], muscle, .3)
    ht = S.lp(S.heartbeat(.8, 14), 320)
    p.drum('heart', ht, list(range(0, 24, 4)) + list(range(24, 32, 2)) + list(range(32, 60, 2)) + list(range(192, 256, 4)) + list(range(256, 280, 2)) + list(range(416, 448, 4)), 1)

    def lungs(sec, seed):
        n = int(sec * SR)
        u, x = np.arange(n) / n, RNG(seed).standard_normal((2, n)).astype(np.float32)
        return np.stack([S.bp(q, 500 + 900 * np.sin(np.pi * u) ** 2, 1.2) for q in x]) * (np.sin(np.pi * u) ** 2).astype(np.float32)
    for b in list(range(4, 64, 8)) + list(range(196, 288, 8)) + list(range(420, 448, 8)):
        p.raw('breath', lambda: lungs(5.4 * p.beat, b), b)
    v1, v2 = ((0, 10), (0, 10, 11), (0, 10), (0, 7, 10)), ((0, 6, 10), (0, 3, 10), (0, 6, 10), (0, 7, 10, 13))
    two_step(p, [b for b in range(64, 192, 4)], v1, 246.9, (92, 124, 156, 188)); two_step(p, [b for b in range(288, 352, 4)], v2, 246.9, (316, 348)); two_step(p, [b for b in range(352, 416, 4)], v2, 293.7, (380, 412))
    p.bd('kick', S.kick(**KICK), [b + o for b in range(48, 60, 4) for o in (0, 2)] + [b + o for b in range(192, 256, 8) for o in (0, 3)] + [b for b in range(256, 280, 2)]); p.drum('snare', X.drum_kit(p, 246.9)[0], [b + 4 for b in range(192, 256, 8)], .9, tone=59)
    p.roll('snare', 56, 6, .05, .9); p.roll('snare', 272, 14, .04, 1.0)
    tether(p, 'hook', 56, 7.5, 52); tether(p, 'hook', 184, 7.5, 52); tether(p, 'hook', 276, 11.5, 52, -24); tether(p, 'hook', 344, 7.5, 55); tether(p, 'hook', 408, 7.6, 55)
    for b, m in ((64, 42), (128, 42), (192, 42), (288, 42), (352, 45), (416, 42)):
        p.n('hit', [(b, m, 6, 1)], lambda m, d, v, i: F.braam(m, d, i))
    p.cuts = [(63.5, 64, -50), (287.5, 288, -60)]
    p.drive, p.glue = .8, .4
    return p


# ============================================================ 7. Xenoform Threats
def xenoform():
    """Beats are seconds. Nothing here can be sung or counted: five knocks with wrong gaps, two tones that part, and people who sing until their time is bent."""
    p = Piece(60, 156, 'None; one D minor chord, taken apart', 'Far away people sing one quiet chord; something hears it, bends it, plays it back too slowly, and then comes to look for the singers.')
    p.stem('press', -20, auto=[(0, -8), (30, -4), (68, 0), (69, -20), (76, -6), (112, 3), (113, -20), (126, -8), (156, -8)]); p.stem('knock', -15, 'nave', .5); p.stem('people', -20, 'void', .6); p.stem('part', -25, 'nave', .5)
    p.stem('mass', -12, 'hall', .35); p.stem('hull', -20, 'nave', .5); p.stem('swarm', -18, 'nave', .35, auto=[(0, -20), (84, -14), (100, -4), (112, 3), (113, -20), (156, -20)]); p.stem('near', -13, 'room', .15); p.stem('ear', -33, 'hall', .3); p.stem('far', -26, 'void', 1.2, lp=1100)
    rng = RNG(77)
    kn = S.mix(S.lp(S.taiko(1.6, 36, 3), 260), bell(31.4, 3, 4, sag=1.5) * .35)

    def knocks(b, k, v):  # the signature: 1, 1.31, 0.62, 2.1; each time another gap is wrong
        gaps = [(1.0, 1.31, .62, 2.1), (1.0, .55, 1.31, 1.7), (.62, .62, 2.4, .31), (.4, 1.9, .4, .2)][k]
        at = np.concatenate([[0], np.cumsum(gaps)])
        for j, a in enumerate(at):
            p.raw('knock', lambda: kn, b + a, v * (.65 + .09 * j), (-.5, .5, -.2, .2)[k])
        return b + at[-1]

    def parting(b, d, m, wide, v=1.0):  # one tone that turns out to be two
        def make():
            n = int(d * SR)
            t = np.arange(n) / SR
            u = np.clip(t / d - .25, 0, 1) ** 1.6
            tone = lambda s: sum(np.sin(2 * np.pi * q * np.cumsum(S.hz(m + s * wide * u)) / SR + q) / q ** 1.6 for q in (1, 2, 3, 5))
            return (np.stack([tone(1) + .3 * tone(-1), tone(-1) + .3 * tone(1)]) * env(n, d * .3, .05)).astype(np.float32)
        p.raw('part', make, b, v)

    def bent(x, start, end, curve=1.0):
        """Tape: play x at a speed that slides from start to end."""
        n = x.shape[1]
        sp = np.interp(np.linspace(0, 1, int(n / min(start, end))), (0, 1), (1, 0)) ** curve
        pos = np.cumsum(end + (start - end) * sp)
        pos = pos[pos < n - 2]
        return np.stack([np.interp(pos, np.arange(n), c) for c in x]).astype(np.float32) * env(len(pos), .02, .3)
    song = lambda vow, d, k: F.choir_chord([50, 57, 62, 65], d, vow, k, 5, 1.4, 1.6)[0]
    # I. people, and something that listens
    p.raw('press', lambda: pressure(36.7, 37.6, 28, 8, 3), 1); p.raw('people', lambda: song('oo', 6, 1), 4, .8); knocks(13.5, 0, .5); p.raw('people', lambda: song('oo', 5, 2), 21, .8)
    parting(24, 9, 74.0, 1.7, .8); knocks(31.3, 1, .7)
    # II. it sings the chord back, too slow; the repeats fall in the wrong places
    p.raw('press', lambda: pressure(34.1, 36.9, 31, 7, .15), 37); p.raw('people', lambda: song('ah', 5.5, 3), 38, .9)
    p.raw('people', lambda: bent(song('ah', 5.5, 3), 1.0, .55, 1.4), 44.6, .9); p.raw('people', lambda: bent(song('ah', 4.5, 3)[:, ::-1], .8, .36), 54.2, .9)
    grain = lambda k: song('ah', 5.5, 3)[:, int((1.5 + .37 * k) * SR):int((1.5 + .37 * k + .21) * SR)] * env(int((1.5 + .37 * k + .21) * SR) - int((1.5 + .37 * k) * SR), .012, .05)
    for k, b in enumerate((60.1, 60.6, 61.4, 61.62, 62.9, 63.05, 63.2, 64.6, 65.9, 66.05, 66.2, 66.35, 66.5, 66.65, 66.8)):
        p.raw('people', lambda: bent(grain(k % 5), 1, .97 - .03 * k), b, .55 + .05 * k, .7 * (-1) ** k)
    parting(47, 20.9, 81.3, 2.6, 1.0); p.raw('far', lambda: creature(56.2 + np.array([0, 3.5, 3.6, 3.4, 1.0, -5.2]), 4.2, 2, 1.2, .35, .2, 1.1, .5, .8), 50.5, .9, -.6); knocks(57.4, 2, .9)
    # III. it comes. The steps are heavy, they are never where the last ones promised, and the space between them runs out
    at, gap = [77.0], 5.2
    while at[-1] + gap * .8 < 111.5:
        at.append(at[-1] + gap * float(rng.uniform(.72, 1.22)))
        gap *= .865
    at = [a for a in at if a < 111.4]
    for i, b in enumerate(at):
        g = i / len(at)
        d = min(3.2, .62 * ((at[i + 1] if i + 1 < len(at) else 112) - b) + .1)
        base = 29 + (i * 2.3) % 3.7 + 3 * g
        p.raw('mass', lambda: sum(spectral([base + q + .7, base + q, base + q - .5, base + q - 1.8], d, i * 9 + j, 1.05 + .014 * j, .04, min(.9, d * .5), 1.5, .45, 20) for j, q in enumerate((0, .6, 1.5, 6.4, 7.2))), b, .55 + .45 * g)
        p.raw('knock', lambda: kn, b, .7 + .5 * g); p.raw('hull', lambda: bell(27 + (i * 5) % 7, 4, i, hard=1.05), b + .04, .4 + .4 * g, .5 * (-1) ** i)
    p.raw('press', lambda: pressure(33.5, 36.4, 35, 5, .05), 77); p.raw('swarm', lambda: swarm(np.linspace(40, 52, 14) + rng.uniform(-.4, .4, 14), np.linspace(47, 83, 14) + rng.uniform(-.5, .5, 14), 27, 5, 'voice', 6, .03, .3), 85)
    p.raw('swarm', lambda: swarm([33 + .7 * k for k in range(10)], [48 + 1.45 * k for k in range(10)], 14, 4, 'bow', 4, .03), 98, .9); p.raw('people', lambda: bent(song('ah', 7, 4), .5, 1.5, .7), 103, .8)
    # IV. it has gone past. One person is still there and tries the chord alone
    p.raw('ear', lambda: (np.sin(2 * np.pi * S.hz(98.3) * np.arange(9 * SR) / SR) * env(9 * SR, .02, 8)).astype(np.float32), 112.6)
    one = lambda m, d, k: F.singers(m, d, 'oo', 40 + k, 1, .4, .9, '', 1.2)[0]
    p.raw('people', lambda: one(62, 2.4, 0), 119.5, .5); p.raw('people', lambda: one(65, 2.2, 1), 122.6, .5); p.raw('people', lambda: one(57, 3.4, 2), 125.6, .5)
    p.raw('press', lambda: pressure(37.1, 38.9, 24, 9, .1), 121)
    p.raw('near', lambda: S.mix(one(62, 2.4, 0) * .5, creature([61.4, 62.2, 61.9, 60.1], 2.5, 61, 1.0, .35, .2, 1.0, .5, .5) * .5), 132.0, .32, .5)  # the same note, from beside you
    knocks(136.5, 3, .55)
    p.raw('near', lambda: creature(np.linspace(37.4, 45.9, 8), 3.4, 5, 7, 1.0, .45, 1.45, 1.7, .02), 141.6, 1.0); p.raw('near', lambda: swarm([38 + .55 * k for k in range(9)], [44 + 1.3 * k for k in range(9)], 3.4, 8, 'bow', 2.2, .02), 141.6, .7)
    p.raw('press', lambda: pressure(36.7, 37.4, 7, 3.5, 3), 148.5)
    p.cuts = [(68.0, 76.0, -34), (112.0, 112.5, -75), (145.0, 148.2, -75)]
    return p


# ============================================================ 8. Precursor Gate: three parts that loop, and one file that plays them in order
GATE = 34.0  # B-flat 1, about 58 Hz. Every note in the gate is a whole multiple of a low note: in tune with itself, and not with a piano


def over(n, base=GATE):
    return base + 12 * np.log2(n)


GATE_CALL = ((0, 6, 3), (3, 9, 3), (6, 8, 2), (8, 11, 6))  # (beat, partial, beats): two steps you know, and one that no human scale has
HARM = (1, 2, 3, 4, 5, 6)


def tolls(m, d, v, i):
    """A struck body with whole-number overtones, so that it joins the chord of the gate."""
    return bell(m, max(3.0, d), i, HARM, 0, .72)


def gate_stems(p, auto=None):
    p.stem('floor', -19, auto=auto); p.stem('halo', -26, 'void', .7); p.stem('call', -20, 'void', .7, lead=True); p.stem('body', -20, 'nave', .5); p.stem('ring', -28, 'nave', .5)
    p.stem('voice', -19, 'nave', .5, lead=True); p.stem('run', -24, 'hall', .3, echo=(.375, .35, .3), duck=.35); p.stem('kick', -15); p.stem('hit', -19, 'nave', .4); p.stem('bass', -19, duck=.5, lp=2400)


def gate_idle(p, o=0):
    """48 seconds. It has been here for longer than anyone: a floor tone, overtones that wake and sleep, and a call that nobody taught it."""
    p.raw('floor', lambda: pressure(S.hz(GATE - 12), S.hz(GATE - 12) + .11, 48, 6, 6) * .9, o)  # 54 seconds: the end lies under the start of the next part, or of the loop
    for b, n, d, v in ((2, 3, 14, .7), (9, 5, 13, .5), (14, 7, 13, .55), (19, 4, 16, .6), (24, 9, 12, .4), (30, 6, 12, .55), (33, 11, 9, .35), (17, 16, 12, .3), (39, 20, 9, .22)):
        p.n('halo', [(o + b, over(n) + (12 if n < 5 else 0), d - 4, v)], ice(3.5, 4.0), .6 * (-1) ** n)
    p.n('call', [(o + 11 + b, over(n), d, .8) for b, n, d in GATE_CALL], tolls); p.n('call', [(o + 33 + b, over(n), d, .5) for b, n, d in GATE_CALL[:3]], tolls)
    p.n('body', [(o + 6, over(1), 6, .8), (o + 27, over(1.5), 6, .6)], lambda m, d, v, i: spectral(m, d, i, 1.0, 2.0, 3.0, 2.6, 1.5, 14))


def gate_opening(p, o=0):
    """40 seconds. The overtones come in from the bottom, one for each step, and the steps close up. Then it is open, and it is quiet."""
    b, step, n = 0.0, 3.4, 1
    at = []
    while n <= 16:
        at.append((b, n))
        b, step, n = b + step, step * .885, n + 1
    end = 33.5
    for b, n in at:
        L = end - b
        p.n('body', [(o + b, over(n) - (12 if n > 8 else 0), L, .9 / n ** .45)], lambda m, d, v, i: swell(spectral(m, d, i, 1.0, .25, .9, 2.4, .9, 14), .45), .7 * np.sin(n * 2.2))
        p.n('call', [(o + b, over(n) if n > 3 else over(n) + 12, 2.0, .5 + .03 * n)], tolls)
    p.raw('floor', lambda: pressure(S.hz(GATE - 12), S.hz(GATE - 12) + .4, 32.5, 5, 1.2), o + .5)
    k, b, gap = 0, 8.0, 2.0
    while b < end - .1:  # the mechanism turns, twice as fast every few seconds, always a clean division of the beat
        p.n('ring', [(o + b, over((8, 12, 10, 9)[k % 4]), min(gap, 1) * .8, .4 + .5 * b / end)], tolls_short, .6 * (-1) ** k)
        b, k = b + gap, k + 1
        gap = 2.0 if b < 12 else 1.0 if b < 20 else .5 if b < 27 else .25
    for q in np.arange(16, end, 2):
        p.drum('hit', S.lp(S.taiko(1.6, 58.3, 8), 500), [o + q], .3 + .7 * q / end)
    p.n('voice', [(o + 21, over(6), 4, .5), (o + 25, over(8), 4, .7), (o + 29, over(9), 4.4, .9)], choir('ah', 7, .8, .8, .4))
    p.raw('floor', lambda: drop(GATE - 12, 4.5, 1, 0, 24), o + end, 1.3); p.n('halo', [(o + end, over(12), 2.5, .5), (o + end, over(9), 2.5, .5)], ice(.05, 3.0))


tolls_short = lambda m, d, v, i: bell(m, max(.5, d * 1.6), i, HARM, 0, .7)


def swell(x, at=.5):
    """A held tone that leans forward: soft at first, full at `at` of its length."""
    u = np.arange(x.shape[-1]) / x.shape[-1]
    return x * (.25 + .75 * np.clip(u / at, 0, 1) ** 1.5).astype(np.float32)


def gate_passage(p, o=0, leave=False):
    """64 seconds at two steps to a second. Inside: immense speed that you do not feel, and a choir that you do."""
    base = (GATE, GATE - 4, GATE + 3, GATE - 2, GATE, GATE - 4, GATE + 5, GATE + 7 - 12)  # the floor moves by human steps, the notes above it do not
    tune_ = (((0, 6, 1.5), (1.5, 9, 1.5), (3, 8, 1), (4, 10, 4)), ((0, 10, 1.5), (1.5, 12, 1.5), (3, 9, 1), (4, 8, 4)), ((0, 6, 1.5), (1.5, 8, 1.5), (3, 9, 1), (4, 10, 2), (6, 9, 2)), ((0, 8, 3), (3, 9, 1), (4, 11, 4)),
             ((0, 9, 1.5), (1.5, 12, 1.5), (3, 10, 1), (4, 9, 4)), ((0, 10, 1.5), (1.5, 12, 1.5), (3, 15, 1), (4, 12, 4)), ((0, 9, 1.5), (1.5, 10, 1.5), (3, 9, 1), (4, 8, 4)), ((0, 8, 1.5), (1.5, 9, 1.5), (3, 8, 1), (4, 6, 3)))
    ks = S.kick(1.1, .4, 58, .3, 1.8)
    for k, f in enumerate(base):
        b, last = o + 8 * k, leave and k == 7
        n = 8 if not last else 6
        p.n('body', [(b, over(q, f), n - .1, v) for q, v in ((2, .9), (3, .7), (4, .5))], lambda m, d, v, i: spectral(m, d, i, 1.0, .3, .5, 2.2, 1.1, 12))
        pat = (8, 12, 10, 16, 9, 12, 10, 15) if k % 2 == 0 else (8, 10, 12, 9, 16, 12, 9, 10)
        p.n('run', [(b + s / 8, over(pat[s % 8], f) - (0 if k > 3 else 12), .11, (1 if s % 8 == 0 else .7 if s % 2 == 0 else .5) * (1 if not last else 1 - s / 52)) for s in range(int(n * 8))], seq, .35)
        p.n('bass', [(b + q, over(1, f), .42, 1 if q % 1 == 0 else .7) for q in np.arange(0, n, .5)], lambda m, d, v, i: F.round_bass(m, d, 'analog', i)); p.n('floor', [(b, over(.5, f) if f > 32 else over(1, f), n - .1, 1)], sub)
        p.n('voice', [(b + t, over(q, f), d, .85 if k > 1 else .65) for t, q, d in tune_[k]], choir('ah' if k > 3 else 'oo', 7, .12, .8, .5))
        if k > 3:
            p.n('voice', [(b + t, over(q, f) - 12, d, .7) for t, q, d in tune_[k]], horn(1.0, .1, .7))
        p.n('ring', [(b + 4.5 + j * .5, over(q, f), .5, .8) for j, q in enumerate((16, 15, 12, 10, 9))] if not last else [], tolls_short, .5)
        if k:
            p.bd('kick', ks, [b + q for q in np.arange(0, n, 1)], .9 if k > 1 else .6)
        if k > 1:
            p.drum('hit', S.lp(S.snare(.3, 174.8, .7, 3, 4200), 3800), [b + q for q in np.arange(.5, n, 1)], .5 if k < 4 else .8, tone=None)
        if k in (2, 4, 6):
            p.n('call', [(b, over(4, f), 4, .8)], tolls)


def gate_part(fn, beats, version, trim, idea):  # the page needs a version for each file of one cue
    part = fn.__name__.split('_')[1].capitalize()
    idea = f'{part}, a loop. {idea}'
    def build():
        p = Piece(60, beats, 'overtones of B-flat', idea, cue='scene-gate', form='full', part=part, version=version)
        gate_stems(p)
        fn(p)
        p.air, p.solo, p.trim = 1.5, True, trim  # the loops keep the levels that they have in the full track
        return p
    return build


def gate():
    p = Piece(60, 152, 'overtones of B-flat, in no human scale', 'Something older than people stands in the dark and hums to itself; it wakes one overtone at a time; then you are inside, and moving.', carries='Three parts: idle (0:00), opening (0:48), passage (1:28). Each is also a loop of its own.')
    gate_stems(p)
    gate_idle(p); gate_opening(p, 48); gate_passage(p, 88, True)
    p.air, p.glue = 1.5, .15
    return p


# ============================================================ 9. Capital
def capital():
    """Many small patterns of different lengths, one long tune over them: millions of people, one place."""
    p = Piece(104, 256, 'A-flat major; C major for the view', 'You come out of the lift and it is all there at once: ten million people at work under a glass sky, and it is beautiful.', scales=[(124, 208, 'C major'), (0, 256, 'Ab major')], carries='')
    sw = [(0, -8), (32, -4), (64, -1), (96, 0), (128, 2), (190, 2), (194, -8), (220, -5), (226, 1), (250, 0), (256, -8)]
    p.stem('song', -17, 'nave', .4, lead=True); p.stem('glow', -19, 'nave', .45, lead=True); p.stem('keys', -23, 'hall', .3, auto=sw); p.stem('hands', -26, 'hall', .35, auto=sw, echo=(.75, .3, .2)); p.stem('bows', -25, 'hall', .35, auto=sw)
    p.stem('pad', -25, 'nave', .45, duck=.25); p.stem('sub', -19, duck=.35, auto=sw); p.stem('low', -21, 'room', .2, auto=sw); p.stem('kick', -17); p.stem('beat', -25, 'hall', .35); p.stem('tops', -34, 'dry', .3); p.stem('spark', -29, 'void', .6); p.stem('timp', -21, 'nave', .4); p.stem('high', -23, 'nave', .5)
    H = 'Ab:4 | Eb/G:4 | Fm:4 | Db:4 | Ab/C:4 | Db:4 | Bbm:4 | Eb:4'
    HC = 'C:4 | G/B:4 | Am:4 | F:4 | C/E:4 | F:4 | Dm:4 | G:4'
    M1 = 'Eb4:3 F4:1 | G4:2 Bb4:2 | C5:3 Ab4:1 | F4:4 | C5:2 Eb5:2 | F5:3 Eb5:1 | Db5:2.5 C5:.5 Bb4:1 | Bb4:4'
    M2 = 'Eb4:3 F4:1 | G4:2 Bb4:2 | C5:3 Eb5:1 | Db5:3 Ab4:1 | C5:2 Eb5:2 | F5:2 Ab5:2 | F5:2 Eb5:1 Db5:1 | Eb5:4'
    C1 = 'G4:3 A4:1 | B4:2 D5:2 | E5:3 C5:1 | A4:4 | E5:2 G5:2 | A5:3 G5:1 | F5:2.5 E5:.5 D5:1 | D5:4'
    C2 = 'G4:3 A4:1 | B4:2 D5:2 | E5:3 G5:1 | F5:3 C5:1 | E5:2 G5:2 | A5:2 C6:2 | A5:2 G5:1 F5:1 | G5:4'
    ch = {b: p.chords(t, b) for b, t in ((0, 'Ab:16 | Db/Ab:16'), (32, H), (64, H), (96, 'Fm:4 | Db:4 | Ab/C:4 | Eb:4 | Fm:4 | Db:4 | Bbm:4 | G7sus:2 G7:2'), (128, HC), (160, HC), (192, 'Am:4 | F:4 | C/E:4 | G/D:4 | Fm:4 | Db:4 | Bbm:4 | Eb:4'), (224, H))}
    p.n('song', tune(M1, 32, .8), clear); p.n('glow', tune(M1, 32, .45), feedback(.1, .6))
    p.n('song', tune(M2, 64, .9), bow(.07, 1.0)); p.n('song', tune(M2, 64, .7, -12), horn(.8, .12, .9))
    p.n('glow', tune('C5:4 | Ab4:4 | C5:2 Eb5:2 | Bb4:4 | C5:4 | F5:3 Eb5:1 | Db5:4 | C5:2 D5:2', 96, .7), choir('oo', 7, .25, 1.0))
    p.n('song', tune(C1, 128, 1), bow(.06, 1.2)); p.n('song', tune(C1, 128, .8, -12), brass(1.2, .06)); p.n('glow', tune(C1, 128, .6), choir('ah', 7, .1, .9))
    p.n('song', tune(C2, 160, 1), bow(.06, 1.2)); p.n('song', tune(C2, 160, .9, -12), brass(1.4, .05)); p.n('glow', tune(C2, 160, .8), choir('ah', 7, .1, .9)); p.n('song', tune(C2, 160, .5, -24), brass(.8, .05))
    p.n('glow', tune('E5:4 | C5:2 A4:2 | G4:2 C5:2 | B4:4 | C5:2 Ab4:2 | F4:2 Ab4:2 | Db5:2 F5:2 | Eb5:4', 192, .7), choir('oo', 4, .3, 1.2)); p.n('song', tune('.:16 | C5:4 | Ab4:4 | F4:4 | G4:4', 192, .4, -12), horn(.5, .4, 1.2))
    p.n('song', tune(M2, 224, .9), bow(.07, 1.0)); p.n('song', tune(M2, 224, .7, -12), horn(.9, .1, .9)); p.n('glow', tune(M2, 224, .5), choir('ah', 6, .1, .9))
    keys, hands, bows, walk, saws, air = felt(.8, .5), wire(.7, 4.5, 1.1, .12), bow(.012, 1.0), lambda m, d, v, i: F.round_bass(m, d, 'analog', i), pad(1300), ice(.8, 1.6)
    for b0, c in ch.items():
        for (b, d, name, r, bass, pcs), v3, v4 in zip(c, voicing(c, 55, 70), voicing(c, 62, 79)):
            still, g = b0 == 192, 1
            p.n('pad', [(b, m, d, .9) for m in v3], saws if b0 in (128, 160, 224) else air)
            p.n('sub', [(b, near(bass, 27), d - .1, 1)], sub)
            n = int(d)
            for s in range(n * 2):  # four crews, four rhythms: 3 3 2, fives, threes, and even eighths
                t = b + s / 2
                if s % 8 in (0, 3, 6) and not (b0 == 0 and t < 0) and not still:
                    p.n('keys', [(t, m, .5, 1 if s % 8 == 0 else .75) for m in v3], keys)
                if (int(t * 2) % 5 in (0, 2)) and (b0 >= 32 or t >= 8) and not still:
                    p.n('hands', [(t, v4[int(t * 2) % 3], .4, .9)], hands, .5)
                if b0 >= 64 and not still:
                    p.n('low', [(t, near(bass, 39) + (12 if s % 8 in (3, 6) else 0), .42, 1 if s % 4 == 0 else .7)], walk)
            if b0 in (64, 96, 128, 160, 224) or b0 == 0 and b >= 16:
                p.n('bows', [(b + s / 4, (v4[0], v4[1], v4[2], v4[1], v4[0], v4[2])[s % 6], .2, 1 if s % 4 == 0 else .5) for s in range(n * 4)], bows, -.4)
            if still:
                p.n('hands', [(b + s / 2, (v4[0], v4[1], v4[2], v4[1])[s % 4], .5, .6) for s in range(n * 2)], hands, .4)
            if b0 == 160:
                p.n('high', [(b, v4[2] + (12 if v4[2] < 74 else 0), d, .8), (b, v4[1] + 12, d, .6)], bow(.4, 1.1))
            if b0 in (128, 160):
                p.n('timp', [(b, near(bass, 36), 1.5, 1), (b + 3.5, near(bass, 36), .5, .4)], lambda m, d, v, i: timpani(m, 2.0, i))
    ks, cl, ht = S.kick(1.0, .35, 52, .3, 1.7), S.lp(S.snare(.16, 233, .8, 6, 5200), 5000), S.hat(.03, 5, 11000, .1)
    p.bd('kick', ks, [b + q for b in range(64, 124, 4) for q in (0, 2.5)] + [b + q for b in range(224, 256, 4) for q in (0, 2.5)], .8); p.bd('kick', ks, [b + q for b in range(128, 192, 4) for q in range(4)])
    p.drum('beat', cl, [b + q for a, z in ((64, 124), (128, 192), (224, 256)) for b in range(a, z, 4) for q in (1, 3)], .8); p.drum('tops', ht, [b * .25 for a, z in ((256, 496), (512, 768), (896, 1024)) for b in range(a, z)], [.6, .3, .9, .3], .2)
    p.roll('beat', 124, 4, .05, .9, cl)
    rng = RNG(4)
    lamp = lambda m, d, v, i: glass(m, .4, i, .005, 1.2)
    for b in list(range(3, 32, 4)) + list(range(194, 224, 3)) + list(range(130, 190, 6)):  # windows that light up
        c = next(h for h in p.harm if h[0] <= b < h[0] + h[1])
        p.n('spark', [(b + .5 * int(rng.integers(0, 2)), near(c[5][int(rng.integers(0, 3))], 80), .5, .8)], lamp, float(rng.uniform(-.8, .8)))
    p.air, p.glue = 4.5, .25
    return p


# ============================================================ 10. Boarding
def boarding():
    """Everything is one arm's length away: almost no room on the drums, short notes, and one stop where you hear your own blood."""
    p = Piece(160, 384, 'F minor', 'Your side of the door, their side of the door: dry drums in a steel corridor, a lamp that turns, and a tune that runs with you.', True, scales=[(0, 384, 'F harmonic')], carries='')
    p.stem('kick', -11.5); p.stem('snare', -16, 'dry', .3); p.stem('tops', -26.5, 'dry', .2, auto=[(0, 0), (271, 0), (272, -9), (287, -9), (304, 0), (384, 0)]); p.stem('bass', -16, duck=.6, lp=4200, auto=[(0, -4), (48, -3), (80, 0), (271, 0), (272, -7), (303, -2), (304, 1), (384, 0)]); p.stem('sub', -15, duck=.6); p.stem('stab', -21, 'dry', .3, duck=.3)
    p.stem('lead', -15, 'room', .3, lead=True, echo=(.75, .3, .15)); p.stem('horns', -16, 'room', .35, lead=True); p.stem('bows', -22, 'room', .25, auto=[(0, -6), (80, 0), (384, 0)]); p.stem('lamp', -29, 'room', .5); p.stem('heart', -16, 'dry', .2); p.stem('keys', -20, 'room', .4, lead=True)
    p.stem('metal', -20, 'hall', .35); p.stem('pad', -26, 'hall', .4, duck=.4)
    H = 'Fm:8 | Db:8 | Bbm:8 | C7:8'
    TT = 'F4:.75 Ab4:.75 C5:2.5 | C5:.5 Bb4:.5 Ab4:3 | F4:.75 Ab4:.75 Db5:2.5 | Eb5:.5 Db5:.5 Ab4:3 | F4:.75 Bb4:.75 Db5:2.5 | F5:.5 Eb5:.5 Db5:3 | E4:.75 G4:.75 C5:2.5 | Bb4:.5 C5:.5 Bb4:1 G4:2'
    T2 = 'C5:.75 Ab4:.75 F5:2.5 | Eb5:.5 Db5:.5 C5:3 | Db5:.75 Ab4:.75 F5:2.5 | F5:.5 Eb5:.5 Ab5:3 | F5:.75 Db5:.75 Bb5:2.5 | Ab5:.5 F5:.5 Db5:3 | E5:.75 C5:.75 G5:2.5 | Bb5:.5 Ab5:.5 G5:1 E5:2'
    LOW = 'F3:.5 .:.25 F3:.5 .:.25 Ab3:.5 F3:2 | .:4 | Db3:.5 .:.25 Db3:.5 .:.25 F3:.5 Ab3:2 | .:4 | Bb3:.5 .:.25 Bb3:.5 .:.25 Db4:.5 Bb3:2 | .:4 | C4:.5 .:.25 C4:.5 .:.25 E4:.5 G3:2 | E3:.5 .:.25 G3:.5 .:.25 C4:2'
    ch = {b: p.chords(t, b) for b, t in ((0, 'Fm:16'), (16, H), (48, H), (80, H), (112, H), (144, 'Fm:16 | Db:8 | C7:8'), (176, H), (208, H), (240, H), (272, H), (304, H), (336, H), (368, 'Fm:16'))}
    lead = lambda m, d, v, i: saw_lead(m, d, i, .75)
    hard = brass(1.5, .02)
    p.n('horns', tune(LOW, 48, .8), hard); p.n('lead', tune(TT, 80, .9), lead); p.n('lead', tune(TT, 112), lead); p.n('horns', tune(LOW, 112, .7), hard)
    p.n('keys', tune('.:4 F4:.75 Ab4:.75 C5:5.5 | .:4 F4:.75 Ab4:.75 Db5:3.5 | .:3 C5:1 Bb4:1 G4:1 E4:2', 145, .7), lambda m, d, v, i, make=felt(.5, 1.5): soft_start(make(m, d, v, i)))
    p.n('horns', tune(LOW, 176, .9), hard); p.n('lead', tune(TT, 208), lead)
    p.n('lead', tune(T2, 240), lead); p.n('horns', tune(T2, 240, .7, -12), hard)
    p.n('horns', tune(LOW, 272, .9), hard); p.n('lead', tune('.:4 | F5:.5 Eb5:.5 C5:1 Ab4:2 | .:4 | F5:.5 Eb5:.5 Db5:1 Ab4:2 | .:4 | F5:.5 Db5:.5 Bb4:1 F4:2 | .:4 | G5:.5 E5:.5 C5:1 G4:2', 272, .9), lead)
    p.n('lead', tune(TT, 304), lead); p.n('horns', tune(TT, 304, .8, -12), hard); p.n('lead', tune(T2, 336), lead); p.n('horns', tune(T2, 336, .8, -12), hard); p.n('horns', tune(T2, 336, .5, -24), brass(.9, .02))
    drive = lambda m, d, v, i: T.bass_note(p, m, d / p.beat, 1, i, 480, 2000, 2.6)
    stab, saws, run = lambda m, d, v, i: F.stab_chord([m], d, 1, i, 3600), pad(1000), bow(.006, 1.1)
    for b0, c in ch.items():
        full = b0 not in (0, 144, 368)
        for (b, d, name, r, bass, pcs), v3, v4 in zip(c, voicing(c, 53, 67), voicing(c, 60, 76)):
            root = near(bass, 29)
            if full:
                for s in range(int(d * 4)):
                    if s % 4 and s % 32 < 28:
                        p.n('bass', [(b + s / 4, root + 12 + (12 if s % 16 in (6, 11) else 0), .22, 1 if s % 2 == 0 else .7)], drive)
                p.n('sub', [(b + q, root, .9, 1) for q in range(int(d))], sub)
            else:
                p.n('sub', [(b, root, d - .2, .7)], sub)
            if b0 >= 80 and full:
                p.n('pad', [(b, m, d, .8) for m in v3], saws)
                p.n('stab', [(b + q, m, .2, v) for q, v in ((1.5, .8), (2.75, .6), (5.5, .8), (6.75, .6)) for m in v3], stab)
            if b0 in (112, 208, 240, 304, 336):
                p.n('bows', [(b + s / 4, (v4[0], v4[2], v4[1], v4[2])[s % 4], .18, 1 if s % 4 == 0 else .55) for s in range(int(d * 4))], run, -.3)
            if b0 in (16, 48, 176, 272):
                p.n('bows', [(b + s / 2, v3[0] if s % 4 != 2 else v3[1], .2, .8) for s in range(int(d * 2))], run, -.3)
    v = ((0, 6, 10), (0, 3, 10), (0, 6, 10, 11), (0, 7, 10))
    two_step(p, range(16, 48, 4), ((0, 10), (0, 10)), 233.1, (44,), .7)
    for a in (48, 80, 112, 176, 208, 240, 272, 304, 336):
        two_step(p, range(a, a + 32, 4), ((0,), (0, 10)) if a == 272 else v if a % 64 else ((0, 10), (0, 10, 11), (0, 6, 10), (0, 7, 10)), 233.1, (a + 28,))
    p.bd('kick', S.kick(**KICK), [0, 4, 8, 12, 368, 372, 376, 380], .7)
    p.drum('heart', S.lp(S.heartbeat(.7, 14), 340), [b for b in range(144, 160, 2)] + [b for b in np.arange(160, 176, 1.5)] + [370, 374, 378, 382], 1)
    beam = lambda m, d, v, i: (np.sin(2 * np.pi * np.cumsum(S.hz(m) * (1 + .12 * np.sin(np.linspace(0, np.pi, int(d * SR)))) / SR)) * env(int(d * SR), .12, .2)).astype(np.float32)
    p.n('lamp', [(b, 72 if k % 2 == 0 else 68, 1.8, .9) for k, b in enumerate(list(range(0, 16, 4)) + list(range(144, 160, 4)) + list(range(368, 384, 4)))], beam, .4)  # the lamp turns
    for b, v_ in ((0, 1), (80, .7), (176, 1), (240, .8), (304, .9)):  # the ram bites: one blow and the hull that carries it
        p.raw('metal', lambda: S.mix(F.braam(41, 2.6, int(b)), bell(41, 3.0, int(b), (1, 2.0, 3.0, 4.2), 0, .8) * .6), b, v_)
    p.roll('snare', 172, 4, .1, 1.0)
    p.cuts = [(143.5, 144, -45), (175.6, 176, -45)]
    p.drive, p.glue = .8, .4
    return p


# ============================================================ 11. Hiding: three layers with the same length and beat, made to be added
HIDE = {'safe': ('floor', 'glass', 'keys', 'air', 'wall'), 'near': ('pulse', 'trem', 'cello', 'clock', 'engine'), 'seen': ('drum', 'run', 'brass', 'cry', 'deep', 'alarm')}


def hiding():
    """160 seconds at 60 beats a minute. Safe: you, the rock and your breath. Near: their engine goes by. Seen: they turn."""
    p = Piece(60, 160, 'G minor', 'Lights off, engines cold, a rock between you and them. Safe, then near, then seen, and then, if you are lucky, safe again.', scales=[(0, 160, 'G harmonic')],
              carries='The full file walks through the layers: safe, near (0:36), seen (1:20), near (1:56), safe (2:20). Each layer is also a loop of its own; add them.')
    p.stem('floor', -21); p.stem('glass', -27, 'void', .6); p.stem('keys', -24.5, 'void', .45, lead=True); p.stem('air', -35, 'dry', .3); p.stem('wall', -28, 'nave', .5)
    p.stem('pulse', -16, 'dry', .3); p.stem('trem', -22, 'hall', .4); p.stem('cello', -16.5, 'hall', .4); p.stem('clock', -31, 'room', .4); p.stem('engine', -18)
    p.stem('drum', -12, 'hall', .3); p.stem('run', -19, 'hall', .25); p.stem('brass', -12, 'hall', .35); p.stem('cry', -21, 'nave', .5); p.stem('deep', -15, lp=2600); p.stem('alarm', -27, 'hall', .4)
    H = 'Gm:8 | Eb:8 | Cm:8 | D7:8 | Gm:8 | Bb/F:8 | Cm/Eb:8 | D:8 |'
    ch = p.chords(H + H + 'Gm:8 | Eb:8 | Cm:8 | D7:8')
    A, B = 'D5:1 C5:1 Bb4:4', 'C5:1 F#4:1 A4:4'
    p.n('keys', [e for b, t, v in ((2, A, .8), (10, 'Bb4:1 F4:1 G4:4', .6), (26, B, .7), (34, 'D5:1 C5:1 D5:4', .8), (42, 'F5:1 C5:1 D5:4', .6), (58, 'A4:1 C5:1 D5:4', .7), (66, A, .8), (82, 'C5:1 G4:1 Eb5:4', .6), (90, B, .7), (98, 'D5:1 G4:1 Bb4:4', .7), (114, 'Eb5:1 G4:1 C5:4', .6),
                                      (122, 'D5:1 C5:1 A4:4', .6), (130, A, .8), (138, 'Bb4:1 F4:1 G4:4', .6), (154, 'C5:1 F#4:1 A4:3', .6)) for e in tune(t, b, v)], lambda m, d, v, i, make=felt(.45, 3): soft_start(make(m, d, v, i)))
    line = ('G3:3.5 A3:.5 Bb3:4 | G3:6 F3:2 | Eb3:3 F3:1 G3:4 | A3:4 F#3:4 | Bb3:3.5 A3:.5 G3:4 | F3:3 G3:1 Bb3:4 | C4:3 Bb3:1 G3:4 | A3:4 D4:4 | ')
    p.n('cello', tune(line + line + 'G3:3.5 A3:.5 Bb3:4 | G3:6 F3:2 | Eb3:3 F3:1 G3:4 | A3:4 F#3:4', 0, .8), cello(.8, .3), -.1)
    war = 'G3:.5 G3:.5 Bb3:1 D4:2 C4:1 Bb3:1 A3:2 | G3:.5 G3:.5 Bb3:1 Eb4:2.5 D4:.5 Bb3:1 G3:2 | C4:.5 C4:.5 Eb4:1 G4:2 F4:1 Eb4:1 C4:2 | D4:.5 D4:.5 F#4:1 A4:2.5 G4:.5 F#4:1 D4:2 | '
    war2 = 'G3:.5 G3:.5 Bb3:1 D4:2 C4:1 Bb3:1 G3:2 | F3:.5 F3:.5 Bb3:1 D4:2 F4:1 D4:1 Bb3:2 | G3:.5 G3:.5 C4:1 Eb4:2 G4:1 Eb4:1 C4:2 | A3:.5 A3:.5 D4:1 F#4:2 A4:1 F#4:1 D4:2 | '
    war = war.replace('A3:2 | G3', 'G3:2 | G3', 1)
    p.n('brass', tune(war + war2 + war + war2 + war, 0, .9), brass(1.2, .03)); p.n('brass', tune(war + war2 + war + war2 + war, 0, .5, -12), brass(.8, .03))
    trem, run, saw, skin, ghost = bow(.02, .8), bow(.008, 1.1), lambda m, d, v, i: F.reese(m, d, 1, i, tear=0), S.lp(S.taiko(1.2, 49, 8), 900), choir('oo', 6, .6, 1.2)
    for k, ((b, d, name, r, bass, pcs), v3, v4) in enumerate(zip(ch, voicing(ch, 58, 72), voicing(ch, 66, 81))):
        p.n('floor', [(b, near(bass, 26), 7.9, 1)], sub); p.n('glass', [(b, m, 6, .8) for m in v3[:2 + k % 2]], ice(2.5, 3.0))
        p.n('trem', [(b + s / 4, v4[(s // 16 + (s % 2)) % 3], .2, (.35 + .65 * np.sin(np.pi * (s % 32) / 32)) * (1 if s % 2 == 0 else .7)) for s in range(32)], trem, .3)
        p.n('pulse', [(b + q, near(bass, 38), .35, v) for q in range(8) for o, v in ((0, 1),)] + [(b + q + .28, near(bass, 38), .3, .5) for q in range(8)], lambda m, d, v, i: S.lp(timpani(m, .7, i), 420))
        p.n('run', [(b + s / 4, near((r, pcs[1], r, pcs[2])[(s + s // 8) % 4], 55), .18, 1 if s % 4 == 0 else .55) for s in range(32)], run, -.3)
        p.n('deep', [(b + q, near(bass, 38), .42, 1 if q % 1 == 0 else .75) for q in np.arange(0, 8, .5)], saw)
        p.n('cry', [(b, m, 7.4, .8) for m in v3], choir('ah', 5, .5, .9))
        p.n('alarm', [(b + q, m, .45, .8) for q, m in ((4, near(pcs[2], 74)), (4.5, near(pcs[1], 72)), (6, near(pcs[2], 74)), (6.5, near(pcs[1], 72)))], seq, .4)
        p.drum('drum', skin, [b + q for q in (0, 1.5, 2, 3.5, 4, 5.5, 6, 6.5, 7, 7.5)], [1, .5, .8, .5, 1, .5, .8, .5, .6, .7])
        p.drum('drum', S.lp(S.snare(.25, 220, .8, 4, 5000), 4500), [b + q for q in (1, 3, 5, 7)], .55)
    p.drum('clock', S.lp(S.tick(.08, 1500, 3), 3200), [q + o for q in range(160) for o in (0, .5)], [.9, .4], -.3)
    rng = RNG(3)

    def breath(d, k):
        n = int(d * SR)
        u = np.arange(n) / n
        x = S.bp(RNG(k).standard_normal(n).astype(np.float32), 700 + 500 * np.sin(np.pi * u), 1.0)
        return x * (np.sin(np.pi * u) ** 2).astype(np.float32)
    for k in range(32):
        p.raw('air', lambda: breath(2.0, k), k * 5, .8); p.raw('air', lambda: breath(2.4, 50 + k), k * 5 + 2.3, .55)
    for b, m in ((7, 43), (31, 38), (55, 38), (73, 43), (97, 43), (127, 38), (145, 36)):  # the hull cools and complains, in tune
        p.raw('wall', lambda: spectral([m, m + .3, m], 2.6, int(b), 1.0, .5, 1.4, 2.0, 1.2, 12), b + float(rng.uniform(0, .5)), .8, float(rng.uniform(-.5, .5)))

    def pass_by(d, f, k):  # their engine goes past: louder, across, and lower as it leaves
        n = int(d * SR)
        t, u = np.arange(n) / SR, np.linspace(-1, 1, n)
        fall = 2 ** (-(np.tanh(u * 4) + 1) * 1.0 / 12 / 2)
        ph = 2 * np.pi * np.cumsum(f * fall) / SR
        x = np.tanh(sum(np.sin(q * ph + q) / q ** 1.1 for q in range(1, 9)) * (1 + .25 * np.sin(2 * np.pi * 5 * t))) * np.exp(-(u * 2.4) ** 2)
        pan = .5 + .45 * np.tanh(u * 3)
        return (np.stack([x * np.sqrt(1 - pan), x * np.sqrt(pan)]) * env(n, 1, 1)).astype(np.float32)
    for b in (4, 44, 84, 124):
        p.raw('engine', lambda: pass_by(32, S.hz(31), b), b)
    p.air = 1.5
    return p


def make_hiding(p, out, title):
    """Three layers with one common gain, so that they can be added without a limiter, and the walk through them."""
    _, info, st = p.render()

    def finish(x):
        x = X.shaped(x, W.high(24, 3))
        x = X.shaped(x, lambda f: db(p.air * (f / 900) ** 2 / (1 + (f / 900) ** 2)))
        side, mid = X.shaped((x[0] - x[1])[None] / 2, W.high(110))[0], (x[0] + x[1]) / 2
        return np.stack([mid + side, mid - side])
    lay = {k: finish(sum(st[s] for s in names)) for k, names in HIDE.items()}
    rise = {'safe': [(0, 0), (76, 0), (84, -5), (116, -5), (126, 0), (160, 0)], 'near': [(0, -70), (28, -70), (40, -3), (60, 0), (132, 0), (150, -30), (156, -70), (160, -70)], 'seen': [(0, -70), (74, -70), (80, -2), (84, 0), (112, 0), (124, -30), (130, -70), (160, -70)]}
    t = np.arange(p.loop_n) / SR / p.beat
    walk = sum(x * db(np.interp(t, *zip(*rise[k]))).astype(np.float32) for k, x in lay.items())
    every = sum(lay.values())
    g = min(db(-15 - W.lufs(every)), db(-2.4) / float(W.peaks4(every).max()), db(-5.4) / float(W.peaks4(walk).max()))  # the walk is a demo and stands 3 dB higher
    rows, got = [], {}
    base = dict(cue='scene-hiding', title=title, direction='cold-frontier', bpm=p.bpm, key=p.key, seconds=round(p.loop_n / SR, 2), combat=False)
    for i, (k, x) in enumerate((('full', walk), *lay.items())):
        file = 'scene-hiding.mp3' if k == 'full' else f'scene-hiding.{k}.mp3'
        got[k] = encode(x * g * db(3 if k == 'full' else 0), Path(out) / 'music' / file, title)
        rows.append(base | (dict(form='full', file=f'music/{file}', idea=p.idea) | p.more if k == 'full' else
                            dict(form='full', version=i + 1, part=k.capitalize(), layer=True, file=f'music/{file}', idea=f'{k.capitalize()}, a layer to add. ' + {'safe': 'You, the rock, and your own breath.', 'near': 'Add this when they come close: their engine goes past, and your pulse.', 'seen': 'Add this when they turn toward you.'}[k])))
    lv = {k: (round(float(W.lufs(v)), 1), round(float(20 * np.log10(W.peaks4(v).max())), 1)) for k, v in got.items()}
    for k, v in (('safe + near', got['safe'] + got['near']), ('all three', got['safe'] + got['near'] + got['seen'])):
        lv[k] = (round(float(W.lufs(v)), 1), round(float(20 * np.log10(W.peaks4(v).max())), 1))
    return rows, got['full'], info, st, dict(layers_lufs_and_peak=lv)


# ============================================================ 12. Battle of two factions
def battle():
    """The proof: both motifs at the same time, over one set of chords. The Federation holds where the Union moves."""
    p = Piece(140, 144, 'D minor', 'The Federation comes in heavy steps, the Union climbs over it, and then both tunes are in the air at once and neither gives way.', True,
              scales=[(0, 144, 'D harmonic', ('C', 'C#'))], cue='battle-two-factions', carries='Federation motif in low brass; Union motif in the high lead; together from 0:35.')
    p.stem('kick', -11); p.stem('snare', -15, 'hall', .3); p.stem('hats', -28); p.stem('tops', -27, 'dry', .2); p.stem('bass', -15.5, duck=.75, lp=5000); p.stem('sub', -15, duck=.6); p.stem('organ', -26, 'nave', .4, duck=.3)
    p.stem('fed', -14.5, 'hall', .35, lead=True); p.stem('uni', -15.5, 'hall', .3, lead=True, echo=(.75, .3, .15)); p.stem('arp', -26, 'room', .25, echo=(.75, .4, .3)); p.stem('choir', -25, 'nave', .5); p.stem('hit', -16, 'nave', .5); p.stem('taiko', -18, 'hall', .4)
    H = 'Dm:4 | Bb:2 F/A:2 | A7:4 | Dm:4 | F:4 | Gm:4 | A7:4 | Dm:4'
    FED = 'D4:1 A4:3! | Bb4:1 F4:3! | G4:1 A4:3! | F4:1 D4:3 | F4:1 C5:3! | D5:1 Bb4:3! | C#5:1 E5:3! | D5:4'
    UNI = 'D5:.5 E5:.5 F5:1 C6:2 | Bb5:1.5 G5:.5 A5:2 | E5:.5 F5:.5 G5:1 C#6:2 | D6:1.5 A5:.5 F5:2 | F5:.5 G5:.5 A5:1 C6:2 | Bb5:1.5 G5:.5 D5:2 | E5:.5 F5:.5 G5:1 A5:2 | F5:1.5 E5:.5 D5:2'
    UNA = 'D4:.5 E4:.5 F4:1 C5:2 | Bb4:1.5 G4:.5 A4:2 | E4:.5 F4:.5 G4:1 C#5:2 | D5:1.5 A4:.5 F4:2 | F4:.5 G4:.5 A4:1 C5:2 | Bb4:1.5 G4:.5 D4:2 | E4:.5 F4:.5 G4:1 A4:2 | F4:1.5 E4:.5 D4:2'
    ch = {b: p.chords(t, b) for b, t in ((0, 'Dm:4 | Bb:2 F/A:2 | A7:4 | Dm:4'), (16, H), (48, H), (80, H), (112, H))}
    blade = lambda m, d, v, i: S.mix(saw_lead(m, d, i, .8), S.brass_section(m, d, i, 3, 1.5, .02) * .6)
    heavy = lambda m, d, v, i: S.mix(S.brass_section(m, d, i, 5, 1.3, .03), S.brass_section(m - 12, d, i + 30, 4, .8, .03) * .8)
    p.n('fed', tune('D4:1 A4:3! | Bb4:1 F4:3!', 0, .8, -12), heavy); p.n('uni', tune('E4:.5 F4:.5 G4:1 C#5:2 | D5:1.5 A4:.5 F4:2', 8, .8), horn(1.0, .06, .5))
    p.n('fed', tune(FED, 16, 1, -12), heavy); p.n('uni', tune(UNA, 48), blade); p.n('fed', tune('D3:4 | D3:2 C3:2 | A2:4 | D3:4 | F3:4 | G3:4 | A3:4 | D3:4', 48, .5), brass(.8, .04))
    for b in (80, 112):
        p.n('fed', tune(FED, b, 1, -12), heavy); p.n('uni', tune(UNI, b, .9, -12 if b == 80 else 0), blade)
    p.n('uni', tune(UNI, 112, .6, -12), blade); p.n('fed', tune(FED, 112, .5), choir('ah', 7, .06, .5))
    ks, sn, oh, tk = S.kick(1.25, .4, 46, .7, 2.4), S.mix(F.dnb_snare(5, 196, 5200), S.clap()), S.hat(.18, 4, 8000, .3), S.taiko(1.3, 36.7 * 2, 8)
    for b0, c in ch.items():
        for (b, d, name, r, bass, pcs), v3 in zip(c, voicing(c, 53, 68)):
            root = near(bass, 33)
            if b0:
                p.n('bass', [(b + s / 2, root + (12 if s % 2 else 0), .42, .95 if s % 2 else .8) for s in range(int(d * 2))], drive_bass(p))
                p.n('sub', [(b + q, near(bass, 26), .9, 1) for q in range(int(d))], sub)
            else:
                p.n('sub', [(b, near(bass, 26), d - .1, .8)], sub)
            p.n('organ', [(b, m, d, .8) for m in v3] + [(b, near(bass, 38), d, .8)], organ('full' if b0 >= 80 else 'principal', .05, .4))
            if b0 != 16:
                p.n('arp', [(b + s / 4, (v3[0], v3[2], v3[1], v3[2])[s % 4] + 12, .2, .9 if s % 4 == 0 else .5) for s in range(int(d * 4))], seq, .4)
            if b0 >= 80:
                p.n('choir', [(b, m, d, .7) for m in v3], choir('ah', 5, .1, .5))
        L = sum(q[1] for q in c)
        if b0:
            n4 = [b0 + q for q in range(int(L)) if q < L - 2]
            p.bd('kick', ks, n4); p.drum('snare', sn, [q for q in n4 if q % 2], 1, tone=55); p.drum('hats', oh, [q + .5 for q in n4], .8, .15); p.roll('snare', b0 + L - 2, 2, .2, 1.0)
            p.drum('taiko', tk, [b0 + q + o for q in range(0, int(L), 8) for o in (0, 6.5, 7.5)], [1, .5, .7])
            if b0 != 16:
                gh = X.drum_kit(p, 196)[1]
                for q in range(b0, b0 + int(L) - 2, 4):
                    for s, v in GHOST:
                        p.drum('tops', gh[s % 3], [q + s / 4], v, .3 * np.sin(s))
    p.bd('kick', ks, [0, 4, 8, 12, 14, 15], .9); p.roll('snare', 14, 2, .15, .9)
    p.n('hit', [(b, 38, 3, 1) for b in (0, 16, 48, 80, 112)], lambda m, d, v, i: F.braam(m, d, i))
    p.drive, p.glue = .8, .4
    return p


def drive_bass(p):
    if 'drive' not in p.memo:
        p.memo['drive'] = lambda m, d, v, i: T.bass_note(p, m, d / p.beat, 1, i, 520, 2400, 2.6)
    return p.memo['drive']


def soft_start(x, sec=.004):
    """The piano sample starts at full height, which is a click when nothing else sounds."""
    n = int(sec * SR)
    x = x.copy()
    x[..., :n] *= np.sin(np.linspace(0, np.pi / 2, n)) ** 2
    return x


# ============================================================ 13. Perihelion, cold frontier: version 2, repaired
def perihelion_cold():
    """The round 2 sketch without the faults that a note check found in it: C over the B of the pad with a kick under it, D sharp held
    against E, and an echo of three beats that carried each phrase into the next chord. Same tune, tempo, form and beat."""
    p = Piece(170, 128, 'A minor', 'The same lonely string, now in step: the drums strike in the holes of the melody, then vanish and leave it alone.', True, scales=[(0, 128, 'A harmonic')],
              cue='perihelion', direction='cold-frontier', version=2)
    p.stem('kick', -13); p.stem('snare', -17, 'room', .3); p.stem('tops', -27, 'dry', .2); p.stem('sub', -17.5, duck=.5); p.stem('pad', -27, 'nave', .6)
    p.stem('hook', -16.5, 'nave', .3, lead=True, echo=(1.5, .16, .15)); p.stem('piano', -18.5, 'nave', .45, lead=True)
    sn, gh = X.drum_kit(p, 164.81)
    ks, ch, oh = S.kick(1.15, .34, 55, .9, 2.4), S.hat(.04, 5, 10000, .3), S.hat(.2, 4, 8000, .5)
    for b in list(range(16, 64, 8)) + list(range(96, 128, 8)):
        p.bd('kick', ks, [b, b + 3, b + 6.5] if b % 16 == 0 else [b, b + 3, b + 7]); p.drum('snare', sn, [b + 4], tone=52)
        for s, v in ((7, .3), (11, .25), (18, .4), (23, .3), (29, .45), (31, .3)):
            p.drum('tops', gh[s % 3], [b + s / 4], v * .7, .3 * np.sin(s))
        p.drum('tops', ch, [b + s / 2 for s in range(16)], [.9, .4, .6, .4]); p.drum('tops', oh, [b + 5.5], .4, .2)
    p.bd('kick', ks, [0, 3, 8, 11]); p.drum('tops', ch, [k + .5 for k in range(16)], .6, .2)
    A, Fr, G, E = ('E5:1.5 A5:1.5 B5:1 .:1 C6:1.5 B5:1.5 | A5:1.5 E5:2 .:4.5', 'E5:1.5 A5:1.5 C6:1 .:1 E6:1.5 D6:1.5 | C6:1.5 A5:1.5 G5:1 .:.5 A5:1 C6:2.5',
                   'D5:1.5 G5:1.5 A5:1 .:1 B5:1.5 A5:1.5 | G5:1.5 D5:2 .:4.5', 'E5:1.5 G#5:1.5 B5:1 .:1 D6:1.5 C6:1.5 | B5:3 G#5:1 .:.5 B5:1 G#5:1 E5:1.5')
    voice = lambda m, d, v, i: S.mix(ebow(m, d, i, .012, .35), string_pluck(m, min(d + .6, 3), i, 1.5, .19, 1.1) * .9)
    keys = lambda m, d, v, i: soft_start(F.piano([m], d + .8, 1, i, bright=.6))
    for b, t in ((0, A), (16, Fr), (32, G), (48, E), (96, G), (112, E)):
        p.n('hook', tune(t, b, .9), voice)
    p.n('piano', tune(A, 64, .8, -12), keys); p.n('piano', tune(Fr, 80, .8, -12), keys)
    p.n('piano', tune('.:12.5 D5:.5 E5:1 .:.5 G5:.5 E5:1', 0, .5), keys); p.n('piano', tune('.:12.5 C5:.5 D5:1 .:.5 F5:.5 D5:1', 32, .5), keys)
    c = p.chords('Am:16 | FM7:16 | G:16 | E:16 | Am:16 | FM7:16 | G:16 | E:16')
    held = {'Am': (69, 76), 'FM7': (69, 72), 'G': (67, 74), 'E': (68, 76)}  # two notes that agree with every long note of the tune
    for i, (b, d, name, r, bass, pcs) in enumerate(c):
        if i not in (4, 5):
            for q, l in ((0, 2.8), (3, 3.3), (6.5, 1.3), (8, 2.8), (11, 4.6)):
                p.n('sub', [(b + q, near(bass, 28), l, 1)], lambda m, d, v, i: T.sub_note(p, m, d / p.beat))
        p.n('pad', [(b, m, 15.5, 1) for m in held[name]], lambda m, d, v, i: glass(m, d, i))
    p.glue, p.drive = .35, .5
    return p


PIECES = {  # name -> (title, function)
    'theme-union': ('Extrasolar Union', union), 'theme-federation': ('Golden Federation', federation), 'theme-navy': ('Jovian Systems Navy', navy),
    'theme-corporation': ('No More Beyond Corporation', corporation), 'theme-spacers': ('Spacers', spacers), 'theme-reach': ("Perdition's Reach", reach), 'theme-xenoform': ('Xenoform Threats', xenoform),
    'scene-gate': ('Precursor Gate', gate), 'scene-gate.idle': ('Precursor Gate', gate_part(gate_idle, 48, 2, -5, 'It hums to itself. Nobody is here.')), 'scene-gate.opening': ('Precursor Gate', gate_part(gate_opening, 40, 3, -1, 'One overtone after another wakes, faster and faster, and then it is open.')),
    'scene-gate.passage': ('Precursor Gate', gate_part(gate_passage, 64, 4, 0, 'Inside, at a speed that has no name.')), 'scene-capital': ('Capital', capital), 'scene-boarding': ('Boarding', boarding), 'scene-hiding': ('Hiding', hiding),
    'battle-two-factions': ('Battle of two factions', battle), 'perihelion.cold-frontier.2': ('Perihelion', perihelion_cold),
}


# ============================================================ checks on the notes
def score(p):
    bad, seen = [], set()
    leads = {k for k, v in p.stems.items() if v['lead']}
    log = [x for x in p.log if x[3] >= .24]
    for t in np.arange(0, p.beats, 1.0):
        now = [(s, m) for s, b, m, d in log if b <= t + .01 and b + d > t + .24]
        pcs = next((set(c[5]) | {c[4]} for c in p.harm if c[0] <= t + .01 < c[0] + c[1]), set())
        for i, (s1, m1) in enumerate(now):
            for s2, m2 in now[i + 1:]:
                gap, k = abs(m1 - m2), (float(t), *sorted((m1 % 12, m2 % 12)))
                if gap % 12 in (1, 11) and k not in seen and not (gap > 13 and {m1 % 12, m2 % 12} <= pcs):
                    seen.add(k)
                    bad.append((float(t), s1, m1, s2, m2))
    out = [(s, round(b, 2), m) for s, b, m, d in p.log if s in leads and p.scales and m % 12 not in next((q for a, z, q in p.scales if a <= b < z), set(range(12)))]
    hit, odd = 0, []
    for b, d, name, r, bass, pcs in p.harm:
        got = {m % 12 for s, x, m, l in p.log if x < b + d - .1 and x + l > b + .1}
        ok = set(pcs[:3]) <= got
        hit += ok
        if not ok:
            odd.append((b, name))
    line = sorted((b, -m) for s, b, m, d in p.log if s in leads)
    mel = [-m for k, (b, m) in enumerate(line) if k == 0 or line[k - 1][0] < b - .01]
    st = np.abs(np.diff(mel)) if len(mel) > 2 else np.zeros(1)
    return dict(notes=len(p.log), rub=bad, out=out, chords=round(hit / len(p.harm), 2) if p.harm else None, odd=odd[:8], leap=round(float((st >= 3).mean()), 2), clash=p.clash())


NAMES = ('C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B')
INK = [(255, 196, 84), (110, 200, 255), (255, 120, 120), (140, 230, 150), (200, 150, 255), (255, 160, 220), (170, 180, 190), (90, 220, 210), (230, 220, 130), (150, 150, 255), (255, 150, 90), (120, 160, 120)]


def picture(p, path):
    """Piano roll: one color per part, melody parts thick, chords and bars on top."""
    from PIL import Image, ImageDraw
    rows = 2 if p.beats > 80 else 1
    per, w, h, lo, hi = p.beats / rows, 1800, 440, 24, 96
    im = Image.new('RGB', (w, h * rows + 20), (16, 18, 24))
    dr = ImageDraw.Draw(im)
    names = [k for k in p.stems if any(x[0] == k for x in p.log)]
    for r in range(rows):
        y = lambda m: h * r + h - 8 - (m - lo) * (h - 30) / (hi - lo)
        x = lambda b: (b - r * per) * w / per
        for m in range(24, 97, 12):
            dr.line([(0, y(m)), (w, y(m))], fill=(44, 48, 60)); dr.text((2, y(m) - 11), f'C{m // 12 - 1}', fill=(120, 120, 130))
        for b in np.arange(r * per, (r + 1) * per, p.bar):
            dr.line([(x(b), h * r), (x(b), h * r + h - 6)], fill=(38, 42, 52))
        for b, d, name, *_ in p.harm:
            if r * per <= b < (r + 1) * per:
                dr.text((x(b) + 2, h * r + 2), name, fill=(220, 220, 220))
        for lead in (False, True):
            for s, b, m, d in p.log:
                if p.stems[s]['lead'] == lead and r * per <= b < (r + 1) * per:
                    q = 3 if lead else 1
                    dr.rectangle([x(b), y(m) - q, max(x(b) + 1, x(b + d) - 1), y(m) + q], fill=INK[names.index(s) % len(INK)])
    for i, k in enumerate(names):
        dr.text((8 + i * 110, h * rows + 4), k + (' *' if p.stems[k]['lead'] else ''), fill=INK[i % len(INK)])
    im.save(path)


def spectrum_picture(y, path):
    """Spectrogram, 30 Hz to 14 kHz on a log scale, 80 dB, with the level (60 dB) below."""
    from PIL import Image
    m, N, w, h = y.mean(axis=0), 8192, 1700, 520
    at = np.linspace(0, len(m) - N - 1, w).astype(int)
    mag = np.stack([np.abs(np.fft.rfft(m[a:a + N] * np.hanning(N))) for a in at], 1)
    f = np.geomspace(14000, 30, h) * N / SR
    im = 20 * np.log10(np.stack([mag[int(q):max(int(q) + 1, int(q * 1.012) + 1)].max(axis=0) for q in f]) + 1e-6)
    v = np.clip((im - im.max() + 80) / 80, 0, 1)
    rgb = np.stack([np.clip(v * 2.2 - .5, 0, 1), np.clip(v * 1.8 - .75, 0, 1), np.clip(np.where(v < .5, v * 1.4, 1.2 - v), 0, 1)], -1)
    e = 20 * np.log10(np.array([np.sqrt((y[:, a:a + N] ** 2).mean()) for a in at]) + 1e-6)
    lv = np.zeros((120, w, 3))
    for i, q in enumerate(np.clip((e + 60) / 60 * 119, 0, 119).astype(int)):
        lv[119 - q:, i] = (.35, .7, .9)
    Image.fromarray((np.concatenate([rgb, lv]) * 255).astype(np.uint8)).save(path)


def sound(p, y, st):
    """Checks on the decoded file and on the stems."""
    out = {}
    d = np.abs(np.diff(y, axis=1)).max(axis=0)
    out['clicks'] = int(((d > (W.uniform_filter1d(d, 881) + 1e-4) * 14) & (d > .05)).sum())
    out['arc'] = [round(float(10 * np.log10((q ** 2).mean() + 1e-9)), 1) for q in np.array_split(y, 16, axis=1)]
    leads = [k for k, v in p.stems.items() if v['lead'] and v['buf'].any()]
    if leads:
        lead, rest = sum(st[k] for k in leads), sum(v for k, v in st.items() if k not in leads)
        keep, out['mel'] = p.notes, []
        for q in range(8):
            p.notes = [n for n in keep if q * p.beats / 8 <= n[0] % p.beats < (q + 1) * p.beats / 8 and n[2] >= .4]
            out['mel'].append(round(float(np.median(p.mel_ratio(lead, rest))), 1) if p.notes else None)
        p.notes = keep
    f, spec = np.fft.rfftfreq(p.loop_n, 1 / SR), {k: np.abs(sf.rfft(v.mean(axis=0))) ** 2 for k, v in st.items()}
    out['parts'] = {}
    for b, (lo, hi) in W.BANDS.items():
        e = {k: float(v[(f >= lo) & (f < hi)].sum()) for k, v in spec.items()}
        out['parts'][b] = {k: round(v / sum(e.values()), 2) for k, v in sorted(e.items(), key=lambda q: -q[1]) if v > .08 * sum(e.values())}
    return out


# ============================================================ write files
def encode(x, path, title):
    """MP3 at the highest average rate that keeps the file under 2 MB, never over 192 kbps."""
    path.parent.mkdir(parents=True, exist_ok=True)
    for drop in (0, .4, .8, 1.2, 1.8, 2.4):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-abr', '1', '-b:a', f'{min(184, int(14800 / (x.shape[1] / SR)))}k',
                        '-metadata', f'title={title}', str(path)], input=(x * db(-drop)).T.astype('<f4').tobytes(), check=True)
        y = W.decode(path)
        if 20 * np.log10(W.peaks4(y).max()) < -1.05:
            break
    return y


def merge(out, rows):
    """Replace or add these rows in music.json, by file. Every other row stays as it is."""
    path = Path(out) / 'music.json'
    old = json.loads(path.read_text()) if path.exists() else []
    for r in rows:
        k = next((i for i, o in enumerate(old) if o['file'] == r['file']), None)
        if k is None:
            old.append(r)
        else:
            old[k] = r
    tmp = path.with_suffix('.tmp')
    tmp.write_text(json.dumps(old, indent=1, ensure_ascii=False) + '\n')
    os.replace(tmp, path)


def make(name, out, pics, score_only):
    global DRY
    title, fn = PIECES[name]
    np.random.seed(zlib.crc32(name.encode()))
    DRY = score_only
    p = fn()
    m = dict(piece=name, **score(p))
    if pics:
        Path(pics).mkdir(parents=True, exist_ok=True)
        picture(p, f'{pics}/{name}.roll.png')
    if score_only:
        return [], m
    path, rows = Path(out) / 'music' / f'{name}.mp3', None
    if name == 'scene-hiding':
        rows, y, info, st, extra = make_hiding(p, out, title)
        m |= extra
    else:
        x, info, st = p.render()
        y = encode(x * db(getattr(p, 'trim', 0)), path, title)
    m |= {**info, **W.measure(y), **sound(p, y, st), 'extra_samples': y.shape[1] - p.loop_n, 'mb': round(path.stat().st_size / 1e6, 2)}
    if pics:
        spectrum_picture(y, f'{pics}/{name}.spec.png')
    form = {} if p.beats * p.beat < 80 else {'form': 'full'}  # a short piece is a sketch
    return rows or [dict(cue=name, title=title, direction='line-of-battle' if p.combat else 'cold-frontier', **form, file=f'music/{name}.mp3', bpm=p.bpm, key=p.key, seconds=round(p.loop_n / SR, 2), combat=p.combat, idea=p.idea) | p.more], m


def show(m):
    r = dict(m)
    r['rub'] = f"{len(m['rub'])}: " + ' '.join(f'{t:g}:{a}/{NAMES[x % 12]}{x // 12 - 1}-{b}/{NAMES[y % 12]}{y // 12 - 1}' for t, a, x, b, y in m['rub'][:30])
    print('\n'.join(f'  {k}: {v}' for k, v in r.items()), flush=True)


def main():
    a = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    a.add_argument('--only', default='', help='comma-separated piece names'); a.add_argument('--out', default=str(W.ROOT / 'previews' / 'westerlund' / 'audio')); a.add_argument('--jobs', type=int, default=1)
    a.add_argument('--pics', default='', help='folder for piano rolls, spectrograms and measure.json'); a.add_argument('--score', action='store_true', help='check the notes only')
    a.add_argument('--motifs', action='store_true'); a.add_argument('--list', action='store_true')
    a = a.parse_args()
    if a.motifs:
        return motifs()
    if a.list:
        return print('\n'.join(PIECES))
    names = a.only.split(',') if a.only else list(PIECES)
    if set(names) - set(PIECES):
        sys.exit(f'No such piece: {", ".join(set(names) - set(PIECES))}. Pieces: {", ".join(PIECES)}')
    with ProcessPoolExecutor(max(1, a.jobs), max_tasks_per_child=1) as ex:
        for name, job in [(n, ex.submit(make, n, a.out, a.pics, a.score)) for n in names]:
            rows, m = job.result()
            if rows:
                merge(a.out, rows)
            if a.pics:
                (Path(a.pics) / f'{name}.measure.json').write_text(json.dumps(m, default=float) + '\n')
            show(m)


if __name__ == '__main__':
    main()
