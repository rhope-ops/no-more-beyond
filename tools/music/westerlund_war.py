#!/usr/bin/env python3
"""The combat score of Westerlund: the main battle piece in two versions, to pick from. New melodies on the engine of westerlund_score.py, with a new
brass, low strings that bite and a group of large drums. Native tools only.

  python3 tools/music/westerlund_war.py --out DIR [--only break-their-line] [--pics DIR]     DIR/music/<piece>.mp3 and DIR/music.json
  python3 tools/music/westerlund_war.py --score | --check                                    the notes only | the melodies against every older theme
  python3 tools/music/westerlund_war.py --parts                                              where each part begins (seconds), as JSON

Order (the Maintainer, 2026-12-28): "devise the game's ultimate combat soundtrack" from a recording he sent, and "just make the song as you would without my
input, and one with". So `break-their-line` follows no earlier wish: large, dense, everything runs. `the-weight-comes-down` keeps to all of them: few and huge
groups, dread, never crowded, no high piano, room for the guns. The recording was measured and is not in this
repository; nothing of it is used: no notes, no accents, no sound. Taken over is the feel: a meter that limps forward, a hard motor under a slow wide theme,
broad parts that hit at full weight, a centre that does not stay.

Positions are in beats, not bars: the first piece has bars of 11 eighths, 6 beats and none at all (the kill chain).
"""
import json
import sys
import numpy as np
from numba import njit
from scipy.signal import resample_poly
import westerlund_score as W
from storm_kit import Panel, blast, lo as low_pass, hi as high_pass
from westerlund_score import V, Piece, tune

SR, F32 = V.SR, np.float32


# ================================================================ brass from its physics
@njit(nogil=True, cache=True, fastmath=True)
def _tube(f, bend, phase, wob):
    """One player. The air column bends the wave by its own height: y = s(t + bend * y). Soft it is round, loud its front stands up and tears."""
    n = len(f); out = np.zeros(n * 2, np.float32); p = phase; y = 0.0
    for i in range(n):
        dp = 6.283185 * f[i] * wob[i >> 9] / 88200; b = bend[i]
        for o in range(2):
            p += dp
            for _ in range(14):
                q = p + b * y; z = (np.sin(q) + .42 * np.sin(2 * q + .3) + .2 * np.sin(3 * q + .5) + .08 * np.sin(4 * q)) * .72; y = .35 * y + .65 * z
            out[2 * i + o] = y
        if p > 6283185.0: p -= 6283185.0
    return out


#        players, bell (Hz), top (Hz), how far the wave bends, body tone (Hz, dB)
BRASS = {'horns': (6, 330, 3200, .38, 460, 3), 'bones': (5, 420, 9000, .46, 640, 3), 'tuba': (3, 150, 1900, .34, 240, 3), 'trumpets': (4, 760, 11000, .46, 1250, 2)}


def brass(c, seed, kind='bones', blaze=1.0, players=0):
    """A section. Loudness opens the tone, not a filter; each player has an own pitch, start and place."""
    count, bell, top, most, tone, gain = BRASS[kind]; count = players or count; r = V.RNG(seed); out = np.zeros((2, c.n), F32); a = np.clip(c.a, 0, 1.25); age = c.age
    for k in range(count):
        late = int(r.uniform(0, .016) * SR); walk = np.cumsum(r.standard_normal(c.n // 512 + 2)) * .5; walk = walk - np.convolve(walk, np.ones(60) / 60, 'same') if len(walk) > 60 else walk * 0
        lip = -34 * np.exp(-age / .022) + 9 * np.exp(-((age - .07) / .03) ** 2)  # the note is found from below, then settles
        f = c.f * 2 ** ((r.normal(0, 4.5) + lip * r.uniform(.6, 1.4)) / 1200); wob = 2 ** (walk * 1.1 / 1200); push = 1 + .45 * np.exp(-age / .06) + .06 * np.interp(np.arange(c.n), np.arange(0, c.n + 2048, 2048), r.standard_normal(len(np.arange(0, c.n + 2048, 2048))))
        bend = most * np.clip(blaze * a ** 1.4 * push * (c.f / 200) ** .15, 0, 1.06); x = _tube(f, bend, r.uniform(0, 6), wob); x = resample_poly(x, 1, 2).astype(F32)[:c.n] * (a ** 1.05).astype(F32); x = np.roll(x, late); x[:late] = 0; pan = r.uniform(-.55, .55); out += np.stack([x * (1 - pan), x * (1 + pan)]) / count ** .5
        wall = int(r.uniform(.007, .031) * SR); out[int(r.integers(2)), wall:] += .22 * x[:-wall]
    spit = V.breath(c.n, seed + 5, 900, 5000) * (.05 * np.exp(-age / .018) * a + .004 * a).astype(F32)
    return V.eq(out + spit, ('hp', bell, 0, .75), ('peak', tone, gain, 1.0), ('lp', top, 0, .6), ('ls', bell * .7, 3))


brass.line = True


# ================================================================ low strings that bite
def chop(m, d, v, seed, players=8, bright=1.0):
    """Short hard bows, close to the bridge. Down bows are heavier than up bows (the seed decides)."""
    r = V.RNG(seed); n = int((min(d, .13) + .16) * SR); t = np.arange(n) / SR; out = np.zeros((2, n), F32); down = v > .75; stop = min(d, .105)
    for _ in range(players):
        at = int(max(0, r.normal(.006, .004)) * SR); f = np.full(n, float(V.hz(m)) * 2 ** (r.normal(0, 7) / 1200)) * (1 + .012 * np.exp(-t / .012)); x = V.unison(f, np.zeros(n), int(r.integers(1 << 30)), 1, 0, 0, 0, 5, 1.0)[0]
        e = np.minimum(1, t / .005) * np.where(t < stop, .62 + .38 * np.exp(-t / .03), (.62 + .38 * np.exp(-stop / .03)) * np.exp(-(t - stop) / .028)); x = x * e.astype(F32); x = np.roll(x, at); x[:at] = 0; pan = r.uniform(-.7, .7); out += np.stack([x * (1 - pan), x * (1 + pan)]) / players ** .5
    grit = V.breath(n, seed + 1, 1100, 4200) * (.5 * np.exp(-t / .011) * v).astype(F32); x = V._svf(out, np.clip(float(V.hz(m)) * (5 + 17 * bright * v * np.exp(-t / .06)), 500, 5200), .7, 0) + (.10 if down else .06) * grit
    return V.fade(V.eq(x, *V.body(23, 12, 110, 3000, 5), ('peak', 240, 3, 1), ('peak', 900, 2.5, 1)) * v, .001, .02)


# ================================================================ a group of large drums
def skins(m, d, v, seed, players=8, length=.9, wide=.8, stick=1.0):
    """Drums as wide as a man is tall, struck by a row of players who are not quite together (closer when they strike hard)."""
    r = V.RNG(seed); n = int(length * 1.7 * SR); t = np.arange(n) / SR; out = np.zeros((2, n), np.float64); f0 = float(V.hz(m))
    for _ in range(players):
        w = v * r.uniform(.75, 1.1); f = f0 * 2 ** (r.normal(0, 1.1) / 12); at = int(np.clip(r.normal(.010, .009 * (1.5 - v)), 0, .03) * SR); ph = 2 * np.pi * np.cumsum(f * (1 + .16 * w * np.exp(-t / .028))) / SR
        x = sum(g * np.sin(q * ph + r.uniform(0, 1)) * np.exp(-t / (length * s)) for q, g, s in ((1, 1, .22), (1.59, .62, .13), (2.14, .42, .09), (2.65, .25, .07), (3.16, .18, .05))); x += .5 * np.sin(2 * np.pi * r.uniform(138, 180) * t) * np.exp(-t / .045)
        z = r.standard_normal(n); x += w * stick * (.55 * V.eq(np.stack([z, z]).astype(F32), ('hp', 700), ('lp', 3800))[0] * np.exp(-t / .006) * np.minimum(1, t / .0008) * w + .5 * V.eq(np.stack([z, z]).astype(F32), ('hp', 160), ('lp', 900))[1] * np.exp(-t / .030)); x = np.roll(x * w, at); x[:at] = 0
        pan = r.uniform(-wide, wide); out += np.stack([x * (1 - pan), x * (1 + pan)]) / players ** .6
        wall = int(r.uniform(.009, .04) * SR); out[int(r.integers(2)), wall:] += .25 * x[:-wall]
    return V.fade(V.drive(out.astype(F32) * .5, 1.25), .0004, .05)


def hull(m, d, v, seed, ms=6.0, size=1.0, tail=1.6):
    """A steel wall of a ship is struck by something heavy: dark, dense, no single tone that stays."""
    r = V.RNG(seed); p = Panel(r, 5.2 * size, 3.1 * size, .05, tail, 45, 1700, -.35, 90); y = np.stack([np.convolve(p.struck(), np.hanning(int(ms * 48)))[:int(tail * 2.2 * 48000)] for _ in range(2)]); b = blast(9 * size, .3); y = y / np.abs(y).max(); y[:, :len(b)] += .6 * low_pass(b, 900, 1); y = resample_poly(high_pass(low_pass(y, 2100, 1), 50, 1), 147, 160, axis=1)
    return V.fade((y / np.abs(y).max() * v).astype(F32), .0004, .1)


# ================================================================ writing
def seq(at, text, v=.9, up=0): return tune(text, int(round(at * 2)), v, up, .5)
def shifted(line, by, v=1.0): return [(b, d, m + by, q * v) for b, d, m, q in line]
def held(chords): return [[(b, d, m, v) for b, d, ms, v in chords for i, m in enumerate(ms) if i == k] for k in range(max(len(c[2]) for c in chords))]


WIDE = dict(attack=.05, release=.45, glide=.014, dip=.55, swell=.30, vib_wait=.5)
BLOW = dict(attack=.012, release=.14, glide=.005, dip=.9, swell=0.0)
ROOM = [('peak', 3200, -3, .6), ('hs', 6500, -4)]  # the place of the guns
SHINE = [('peak', 2500, 3.5, .7), ('hs', 7000, -1)]  # and of the brass, where nothing has to give way
PIECES, PARTS = {}, {}


def piece(fn): PIECES[fn.__name__.replace('_', '-')] = fn; return fn


def orchestra(p, place=ROOM, low='cabin'):
    """The roles of both pieces. Nothing plays that has no name here. `place` is the dip (or, in the large version, the shine) at the guns."""
    p.track('basses', -17.5, chop, .1, low, -14, duck=.15, bright=.7, players=5, eq=[('lp', 1500)]); p.track('cellos', -16, chop, -.15, low, -12, duck=.15, players=8, bright=1.25, eq=[('ls', 120, -4), ('peak', 1200, 3, .8), *place]); p.track('violas', -21, chop, .3, 'room', -11, duck=.15, players=8, bright=.9, eq=place)
    p.track('horns', -13, V.horns, .05, 'hall', -9, melody=True, players=8, bright=.95, formant=390, edge=1.2, eq=[('ls', 260, -3), ('peak', 1300, 3, .8), *place], bend=WIDE); p.track('tear', -14.5, brass, .12, 'hall', -9, melody=True, kind='bones', players=6, eq=[('hp', 240), ('peak', 1500, 3, .8), *place], bend=WIDE)
    p.track('bones', -15, brass, -.2, 'hall', -11, kind='bones', eq=[('ls', 220, -3), ('peak', 1400, 3, .8), *place], bend=BLOW); p.track('tuba', -18, brass, 0, 'room', -13, kind='tuba', bend=BLOW); p.track('trumpets', -17, brass, .25, 'hall', -9, melody=True, kind='trumpets', eq=[('peak', 1500, 1, .8), *place], bend=WIDE)
    p.track('choir', -18, V.choir, 0, 'nave', -7, vowel='oh', to='ah', players=14, size=1.12, vib=12, air=.03, eq=[('peak', 2700, -5, .6)], bend=dict(attack=.16, release=.8, glide=.05, dip=.3, swell=.35)); p.track('bed', -21, V.strings, 0, 'hall', -8, players=14, bright=.7, eq=place, bend=dict(attack=.12, release=.6, glide=.03, dip=.3, swell=.3))
    p.track('three', -17, skins, -.1, 'room', -11, drum=True, players=3, length=.36, stick=1.2, eq=[('ls', 75, -4), ('peak', 420, 3, .8)]); p.track('small', -24, skins, .25, 'room', -10, drum=True, players=3, length=.28, stick=1.3, eq=[('hp', 110)]); p.track('kick', -14, skins, 0, 'hall', -11, drum=True, players=8, length=.8, stick=1.3); p.track('floor', -20, V.boom, 0, 'hall', -12, drum=True, length=2.6); p.track('hull', -16, hull, 0, 'hall', -9, drum=True)


def more(p):
    """What only the large version has: violins that run, a low piano that hammers, trumpet calls, a choir that chants, snares and cymbals."""
    p.track('fiddles', -19.5, chop, .35, 'hall', -10, duck=.1, players=12, bright=1.15, eq=[('hp', 200), ('peak', 3000, -3, .6), ('hs', 7000, -3)]); p.track('hammers', -20, V.piano, -.1, 'room', -12, drum=False, felt=.15, eq=[('lp', 3200)]); p.track('calls', -20, brass, .4, 'hall', -8, kind='trumpets', players=3, eq=[('peak', 3200, -4, .7), ('hs', 7000, -5)], bend=BLOW)
    p.track('chant', -19, V.choir, 0, 'nave', -8, vowel='ah', players=16, size=1.1, vib=6, air=.05, eq=[('peak', 2700, -5, .6)], bend=dict(attack=.03, release=.18, glide=.01, dip=.8, swell=0)); p.track('snare', -23, V.snare, -.2, 'hall', -10, drum=True, length=.16, crack=.9, eq=[('peak', 3200, -4, .7), ('hs', 7000, -5)]); p.track('cymbal', -25, V.crash, .2, 'hall', -8, drum=True, length=1.7, eq=[('peak', 3200, -4, .7)])


def fly(p, at, beats, pcs, lo, hi, v=.8, wave=9):
    """Violins in sixteenths through the notes given: up, over the top and down again, each wave from a new place."""
    pool = [m for m in range(lo, hi + 1) if m % 12 in pcs]; n = len(pool) - 1
    for i in range(int(round(beats * 4))): x = (i + (i // wave) * 2) % (2 * n); p.play('fiddles', [(at + i / 4, .22, pool[x if x <= n else 2 * n - x], v * (1 if i % 3 == 0 else .72))])


# ================================================================ version 1
@piece
def break_their_line():
    """The fleet charges. Eleven eighths, three heavy steps and a short one, so it always falls forward. Low strings on one note, and a theme that leaps up out of
    them, each time one step farther, until it reaches the octave."""
    B = 5.5; p = Piece('break-their-line', 'Break Their Line', 160, 228, 'C, C#, E minor, C', [(0, 'free', '')], 'The fleet charges. It always falls forward, and a theme leaps up out of it, each time one step farther.', True, beats=1, target=-14.5); orchestra(p, SHINE); more(p)
    t0, t1, t2, t3, t4, t5, t6, t7 = 0, 22, 66, 99, 129, 140, 168, 212; PARTS[p.name] = [(t0, 'Charge'), (t1, 'Theme'), (t2, 'Half a step up'), (t3, 'Broad'), (t4, 'Hush'), (t5, 'Kill chain'), (t6, 'Full theme'), (t7, 'Last blow')]
    def motor(at, bars, root, v=1.0, high=True, tail=(1, -1)):
        steps = [(0, 0, 0), (0, 1, 0), (0, 0, 3), tail]; alt = [(0, 0, 0), (0, 0, 1), (3, 1, 0), tail]
        for k in range(bars):
            i = 0
            for g, cell in enumerate(alt if k % 4 == 3 else steps):
                for j, s in enumerate(cell):
                    b = at + k * B + i * .5; w = (1.0 if j == 0 else .66 if j == 1 else .74) * v * (1.05 if i == 0 else .95); p.play('cellos', [(b, .3, root + 12 + s, w)]); p.play('basses', [(b, .3, root + s, w)] if j == 0 or g == 3 else [])
                    if high and j != 1: p.play('violas', [(b, .3, root + 24 + s, w * .9)])
                    i += 1
    def march(at, bars, v=1.0, big=2, fill=True):
        for k in range(bars):
            b = at + k * B; p.play('three', [(b, .5, 43, v), (b + 1.5, .5, 41, .62 * v), (b + 3, .5, 43, .78 * v), (b + 4.5, .5, 38, .95 * v)]); p.play('small', [(b + i * .5, .2, 50, (.34 if i % 3 else .5) * v) for i in range(11)])
            if k % big == 0: p.play('kick', [(b, .5, 33, v)])
            if fill and k % 4 == 3: p.play('three', [(b + x, .3, 45, q * v) for x, q in ((3.5, .55), (4, .7), (5, .8))]); p.play('kick', [(b + 4.5, .5, 35, .8 * v)])
    def stabs(at, bars, chord, v=.95):
        for k in range(bars):
            for x, q in ((0, 1), (4.5, .85)) if k % 2 == 0 else ((3, .8), (4.5, 1)): b = at + k * B + x; p.parts('bones', [[(b, .42, m, q * v)] for m in chord]); p.play('tuba', [(b, .42, chord[0] - 12, q * v)])
    def rattle(at, bars, v=.7):
        for k in range(bars): p.play('snare', [(at + k * B + i * .25, .2, 55, (.75 if i in (0, 6, 12, 18) else .3 if i % 2 else .42) * v) for i in range(22) if i not in (1, 7, 13, 21)])
    def hammer(at, bars, root, v=.9): p.play('hammers', [(at + k * B + x, .45, root + o, q * v) for k in range(bars) for x, q in ((0, 1), (1.5, .75), (3, .8), (4.5, .95)) for o in (0, 12)])
    def call(at, m, v=.85): p.play('calls', [(at + x, .2, m, q * v) for x, q in ((0, .8), (.25, .7), (.5, .95))])
    # the charge
    motor(t0, 4, 24); march(t0, 4, .95); stabs(t0, 2, (48, 55, 60)); stabs(t0 + 2 * B, 2, (48, 54, 61)); p.play('hull', [(t0, 2, 40, 1), (t0 + 2 * B, 2, 40, .7)]); p.play('floor', [(t0, 4, 27, .9)])
    hammer(t0, 4, 24); rattle(t0 + 2 * B, 2, .8); fly(p, t0 + 2 * B, 2 * B, (0, 1, 3, 5, 6, 8, 10), 55, 72, .62); p.play('cymbal', [(t0, 2, 60, .9), (t1, 2, 60, .8), (t2, 2, 60, 1), (t3, 2, 60, 1), (t6, 2, 60, 1), (t6 + 4 * B, 2, 60, .8), (t7, 3, 60, 1)])
    # the Reach: a 4th, a tritone, a 5th, and what is left hangs over the edge
    L = seq(t1, 'C4:1.5 F4:4 Eb4:1.5 Db4:1.5 C4:2.5 C4:1.5 F#4:4 F4:1.5 Eb4:1.5 Db4:2.5 C4:1.5 G4:4 Ab4:4.5 r:1 G4:1.5 F4:1.5 Eb4:2.5 D4:3 B3:1.5 r:1', .92)
    motor(t1, 8, 24, .92, False); march(t1, 8, .88); p.harm += [(t1, B, 5, (5, 8, 0), 0), (t1 + B, B, 0, (0, 1, 3, 5), 0), (t1 + 2 * B, B, 6, (6, 9, 0), 0), (t1 + 3 * B, B, 1, (1, 5, 3), 0), (t1 + 4 * B, B, 0, (0, 3, 7), 0), (t1 + 5 * B, B, 8, (8, 0, 3), 0), (t1 + 6 * B, B, 5, (5, 8, 0, 3, 7), 0), (t1 + 7 * B, B, 7, (7, 11, 2), 0)]
    for k, ms in ((1, (48, 53)), (3, (49, 53)), (5, (48, 56)), (7, (47, 55))): p.parts('bones', [[(t1 + k * B + x, .42, m, .8)] for m in ms for x in (3, 4.5)])
    p.play('tuba', [(t1 + k * B, 2.6, m, .75) for k, m in enumerate((29, 36, 30, 37, 36, 32, 29, 31))]); p.play('floor', [(t1, 4, 27, .8), (t1 + 4 * B, 4, 27, .8)])
    for k, pcs in ((4, (0, 2, 3, 5, 7)), (5, (8, 10, 0, 3)), (6, (5, 7, 8, 0, 3)), (7, (7, 11, 2, 5))): fly(p, t1 + k * B, B, pcs, 67, 84, .5 + .05 * (k - 4))
    hammer(t1 + 4 * B, 4, 24, .75); rattle(t1 + 4 * B, 4, .6); call(t1 + B + 3, 60); call(t1 + 3 * B + 3, 61); call(t1 + 5 * B + 3, 63); call(t1 + 7 * B + 3, 65); call(t1 + 7 * B + 4.5, 67)
    # half a step up, trumpets on top
    motor(t2, 6, 25); march(t2, 6, 1, 1); stabs(t2, 2, (49, 56, 61)); p.play('hull', [(t2, 2, 41, .9)]); p.play('floor', [(t2, 4, 28, 1)]); q = t2 + 2 * B
    M = seq(q, 'C#4:1.5 G#4:4 F#4:1.5 E4:1.5 D#4:2.5 C#4:1.5 A4:4 B4:5', 1.12); p.play('trumpets', [n for n in shifted(M, 0, .85) if n[0] >= q + 2 * B]); p.harm += [(t2, 4 * B, 1, (1, 4, 8, 6, 3), 0), (t2 + 4 * B, B, 6, (6, 9, 1), 0), (t2 + 5 * B, B, 11, (11, 3, 6), 0)]
    p.parts('bones', [[(q + k * B + x, .42, m, .85)] for k, ms in ((1, (51, 56)), (3, (54, 59))) for m in ms for x in (3, 4.5)]); p.play('tuba', [(q + k * B, 2.6, m, .8) for k, m in enumerate((37, 36, 33, 35))])
    hammer(t2, 6, 25); rattle(t2, 6, .85); p.parts('chant', [[(t2 + k * B + x, .5, m, .9 if k < 2 else .6)] for k in range(4) for x in (0, 1.5, 3, 4.5) for m in ((49, 56, 61) if k % 2 == 0 else (49, 57, 61))])
    for k, pcs in enumerate(((1, 3, 4, 8), (1, 3, 4, 8), (1, 4, 6, 8), (1, 4, 6, 9), (6, 9, 1, 4), (11, 3, 6, 9))): fly(p, t2 + k * B, B, pcs, 68, 88, .7 + .04 * k)
    # broad: one blow a bar, everything long
    H = [(0, (40, 52, 59, 64, 67), 4), (6, (36, 52, 60, 64, 67), 0), (12, (41, 53, 60, 65, 69), 5), (18, (43, 55, 59, 62, 67), 7), (24, (35, 54, 57, 63, 66), 11)]; N = seq(t3, 'G4:4 B4:2 E5:4 D5:2 C5:4 A4:2 B4:3 D5:3 F#4:3 A4:2 r:1', 1.0)
    p.harm += [(t3 + b, 6, ms[0] % 12, tuple({m % 12 for m in ms}), 0) for b, ms, _ in H]; p.parts('choir', held([(t3 + b, 5.7, ms[1:4], .9) for b, ms, _ in H])); p.parts('bed', held([(t3 + b, 5.8, ms[1:], .85) for b, ms, _ in H])); p.play('tuba', [(t3 + b, 5.4, ms[0], .95) for b, ms, _ in H]); p.parts('bones', held([(t3 + b, 2.6, ms[1:3], .9) for b, ms, _ in H]))
    p.play('kick', [(t3 + b, 1, 31, 1) for b, *_ in H]); p.play('floor', [(t3 + b, 4, 26 + (i % 2), 1) for i, (b, *_) in enumerate(H)]); p.play('hull', [(t3 + b, 3, 38, .9) for b, *_ in H]); p.play('three', [(t3 + b + x, .4, 40, v) for b, *_ in H for x, v in ((4.5, .5), (5, .6), (5.5, .75))]); p.play('trumpets', shifted(N, 0, .7))
    for i, (b, ms, _) in enumerate(H): fly(p, t3 + b, 6, {m % 12 for m in ms}, 64, 88, .42, 11); call(t3 + b + 5.25, ms[-1] if ms[-1] < 70 else 67, .7)
    # hush: only the pulse
    motor(t4, 2, 24, .42, False); p.play('three', [(t4 + b, .5, 38, v) for b, v in ((0, .5), (4.5, .3), (5.5, .4), (10, .4))])
    # the kill chain: the brass climbs, the bass falls, the gaps close, the drums become rain
    chain(p, t5, (5, 5, 4, 4, 3, 3, 2, 2), [(36, (48, 51, 55)), (35, (50, 53, 56)), (34, (53, 58, 61 - 12)), (33, (53, 57, 60)), (32, (54, 60, 62)), (31, (55, 60, 63)), (30, (57, 60, 66)), (31, (59, 65, 68))], True)
    # the full theme, home, with the octave
    Z = seq(t6, 'C4:1.5 C5:4 Bb4:1.5 Ab4:1.5 G4:2.5 C4:1.5 G4:4 Ab4:1.5 F4:1.5 D4:2.5 C4:1.5 Ab4:4 Bb4:1.5 C5:1.5 Eb5:2.5 D5:4.5 r:1 B4:4.5 r:1', 1.0)
    J = [(0, (36, 48, 55, 60, 63)), (1, (39, 51, 58, 63, 67)), (2, (36, 48, 55, 60, 63)), (3, (38, 50, 56, 60, 65)), (4, (41, 53, 56, 60, 65)), (5, (32, 51, 56, 60, 63)), (6, (31, 50, 55, 62, 67)), (7, (31, 50, 55, 59, 65))]
    p.harm += [(t6 + k * B, B, ms[0] % 12, tuple({m % 12 for m in ms}), 0) for k, ms in J]; motor(t6, 6, 24, .95); motor(t6 + 6 * B, 2, 31, .95, True, (1, 0)); march(t6, 8, 1, 1); p.parts('choir', held([(t6 + k * B, 5.2, ms[1:3], .7) for k, ms in J])); p.play('tuba', [(t6 + k * B, 2.8, ms[0], .9) for k, ms in J]); p.parts('bones', [[(t6 + k * B + x, .5, m, .85)] for k, ms in J for m in ms[1:3] for x in (0, 4.5)]); p.play('trumpets', shifted(Z, 0, .95))
    p.play('floor', [(t6 + k * B, 4, 26, .95) for k in (0, 2, 4, 6)]); p.play('hull', [(t6 + k * B, 2, 40, .8) for k in (0, 4, 6)])
    hammer(t6, 6, 24); hammer(t6 + 6 * B, 2, 31); rattle(t6, 8); p.parts('bed', held([(t6 + k * B, 5.3, [m + 12 for m in ms[3:]], .55) for k, ms in J]))
    for k, ms in J: fly(p, t6 + k * B, B, {m % 12 for m in ms} | ({2, 5} if k in (0, 2) else set()), 70, 91, .72 + .03 * k); call(t6 + k * B + 4.75, [m for m in ms if m <= 67][-1], .9)
    end(p, t7, 24, (48, 55, 60, 67, 72), True); p.play('horns', L + M + N + shifted(Z, 0, 1.12)); p.play('tear', shifted(L, -12) + shifted(M, -12) + shifted(N, -12) + shifted(Z, -12, 1.12)); return p


def chain(p, at, gaps, blows, large=False):
    """Blow after blow, one step higher each time. Between them the drums fill in more and more, and the strings climb with them."""
    b = at
    for k, (gap, (bass, chord)) in enumerate(zip(gaps, blows)):
        v = .72 + .04 * k; p.harm.append((b, gap, bass % 12, tuple({m % 12 for m in (bass, *chord)}), 0)); long = min(gap - .35, 1.6); p.parts('bones', [[(b, long, m, v)] for m in chord]); p.play('tuba', [(b, long, bass, v)]); p.play('horns', [(b, long, chord[-1], v)]); p.play('tear', [(b, long, chord[-1] - 12, v)])
        if large:
            p.play('trumpets', [(b, long, chord[-1], v * .95)] if k >= 2 else []); p.play('snare', [(b + i / 4, .2, 55, (.12 + .7 * i / (gap * 4)) * v) for i in range(2, int(gap * 4))]); p.play('cymbal', [(b, 2, 60, .5 + .06 * k)]); p.play('hammers', [(b + x, .5, bass - 12 + o, v) for x in (0, .5) for o in (0, 12)]); p.parts('chant', [[(b, .6, m, v)] for m in chord])
            if k >= 2: fly(p, b, gap, {m % 12 for m in chord}, 62 + 2 * k, 79 + 2 * k, .4 + .06 * k, 7)
        if k >= 5: p.parts('choir', [[(b, gap - .1, m, v)] for m in chord])
        p.play('kick', [(b, 1, 33 - (k % 2), v)]); p.play('hull', [(b, 2, 38, .6 + .055 * k)]); p.play('floor', [(b, 3, 27, .7 + .04 * k)] if k % 2 == 0 or k > 5 else []); step = .5 if k < 4 else .25
        for i in range(1, int(gap / step)):
            u = i / (gap / step); p.play('three' if i % 2 == 0 else 'small', [(b + i * step, .2, 41 + min(6, k), (.25 + .06 * k) * (.55 + .6 * u))])
        for i in range(int(gap * 2)): p.play('cellos', [(b + i * .5, .3, bass + 12 + (0 if i % 3 else 1 if i else 0), .55 + .05 * k)]); p.play('violas', [(b + i * .5, .3, chord[i % len(chord)] , .45 + .05 * k)] if k >= 2 and large else [])
        b += gap


def end(p, at, root, chord, large=False):
    p.harm.append((at, 8, root % 12, tuple({m % 12 for m in chord}), 0)); p.parts('bones', [[(at, 3.2, m, 1.0)] for m in chord[:3]]); p.play('tuba', [(at, 3.4, root + 12, 1.0)]); p.play('horns', [(at, 3.6, chord[-1], 1.0)]); p.play('tear', [(at, 3.6, chord[-1] - 12, 1.0)]); p.play('trumpets', [(at, 3.0, chord[-2], .95)] if large else []); p.parts('choir', [[(at, 3.8, m, 1.0)] for m in chord[1:4]]); p.play('kick', [(at, 1, 30, 1.0)]); p.play('hull', [(at, 3, 36, 1.0)]); p.play('floor', [(at, 4, 25, 1.0)]); p.play('basses', [(at, .3, root, 1)]); p.play('cellos', [(at, .3, root + 12, 1)])


# ================================================================ version 2
@piece
def the_weight_comes_down():
    """Something enormous falls on them. One blow and near silence, then a slow gallop as heavy as a hull, and a theme that comes from the top down in steps, over one low D
    that does not move while the chords turn against it."""
    p = Piece('the-weight-comes-down', 'The Weight Comes Down', 92, 124, 'D, the chords turn against it', [(0, 'free', '')], 'Something enormous falls on them: one blow, near silence, then a gallop as heavy as a hull.', True, beats=1, target=-14.5); orchestra(p); T = 1 / 3
    t0, t1, t2, t3, t4, t5, t6 = 0, 12, 24, 56, 72, 92, 116; PARTS[p.name] = [(t0, 'One blow'), (t1, 'Gallop'), (t2, 'Theme'), (t3, 'Broad'), (t4, 'Kill chain'), (t5, 'Full theme'), (t6, 'Last blow')]
    p.track('engine', -24, V.reese, 0, 'cabin', -18, duck=.5, cut=330, move=.9, rate=.8, cents=15, sat=1.6, eq=[*ROOM, ('hp', 70)], bend=dict(attack=.03, release=.12, glide=.02, dip=.3, swell=.1)); p.track('air', -27, V.drone, 0, 'nave', -8, dark=1.4, partials=12, beat=.12, bend=dict(attack=1.0, release=1.5, glide=.3, dip=0, swell=.2))
    def gallop(at, beats, root, v=1.0, moves=None):
        for k in range(beats):
            b = at + k; r0 = root + (moves[k % len(moves)] if moves else 0); p.play('cellos', [(b, .3, r0 + 12, v), (b + T, .2, r0 + 12, .55 * v), (b + 2 * T, .2, r0 + 12 + (1 if k % 4 == 3 else 0), .8 * v)]); p.play('basses', [(b, .3, r0, v), (b + 2 * T, .2, r0, .7 * v)])
    def drums(at, bars, v=1.0, full=False):
        for k in range(bars):
            b = at + 4 * k; p.play('kick', [(b, 1, 31, v), (b + 2, 1, 33, .72 * v)] + ([(b + 3 + 2 * T, .5, 33, .6 * v)] if full else [])); p.play('three', [(b + i + 2 * T, .3, 40, (.72, .6, .72, .9)[i] * v) for i in range(4)] + [(b + i, .3, 38, (.0, .8, .0, .85)[i] * v) for i in (1, 3)]); p.play('small', [(b + i + T, .2, 49, .4 * v) for i in range(4)])
            if k % 2 == 1: p.play('three', [(b + 3 + T, .3, 43, .85 * v)]); p.play('hull', [(b + 1, 1.5, 40, .55 * v)])
    # one blow, then almost nothing
    p.play('hull', [(0, 4, 34, 1.0)]); p.play('kick', [(0, 1, 28, 1.0), (4, 1, 28, .34), (6, 1, 28, .22), (8, 1, 28, .42), (10, 1, 28, .30), (11 + 2 * T, 1, 30, .5)]); p.play('floor', [(0, 4, 26, 1.0)]); p.parts('bones', [[(0, 1.6, m, 1)] for m in (50, 57, 63)]); p.play('tuba', [(0, 1.8, 38, 1)]); p.play('air', [(1.5, 9.5, 38, .8)]); p.play('horns', [(5, 3, 57, .30), (9, 2.6, 56, .34)])
    # the gallop takes hold
    gallop(t1, 12, 26, .85, (0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1)); drums(t1, 3, .85); p.play('engine', [(t1 + 4, 8, 38, .7)]); p.parts('bones', [[(t1 + b, .5, m, .85)] for b in (4, 8, 10 + 2 * T) for m in (50, 57)])
    # the Fall
    L = seq(t2, 'D4:3 C4:1 Bb3:2 F#3:2 G3:3 A3:1 Eb3:3.5 r:.5 D4:3 Eb4:1 C4:2 Ab3:2 Bb3:2 A3:1.5 r:.5 D3:3 r:1', .95)
    G = [(0, 4, (50, 57, 65)), (4, 4, (50, 58, 66)), (8, 4, (50, 58, 67)), (12, 4, (51, 58, 67)), (16, 4, (50, 57, 65)), (20, 4, (51, 60, 68)), (24, 2, (50, 58, 67)), (26, 2, (49, 55, 64)), (28, 4, (50, 57, 62))]
    p.harm += [(t2 + b, d, 2, tuple({m % 12 for m in ms} | {2}), 0) for b, d, ms in G]; gallop(t2, 32, 26, .9); drums(t2, 8, .92, True); p.play('engine', [(t2, 32, 38, .75)]); p.parts('bones', [[(t2 + b, .55, m, .75)] for b, d, ms in G if b % 8 == 4 for m in ms[:2]]); p.play('floor', [(t2 + b, 4, 26, .85) for b in (0, 16)]); p.play('tuba', [(t2 + b, 1.8, 38, .7) for b in range(0, 32, 4)])
    # broad: motor and engine out
    H = [(0, (38, 53, 57, 62)), (4, (34, 53, 58, 61)), (8, (30, 54, 57, 61)), (12, (33, 52, 57, 64))]; N = seq(t3, 'A4:3 G4:1 Bb4:2 Db5:2 C#5:3 A4:1 E5:2 C#5:1.5 r:.5', 1.0)
    p.harm += [(t3 + b, 4, ms[0] % 12, tuple({m % 12 for m in ms}), 0) for b, ms in H]; p.parts('choir', held([(t3 + b, 3.9, ms[1:], .95) for b, ms in H])); p.play('tuba', [(t3 + b, 3.6, ms[0], 1) for b, ms in H]); p.parts('bones', held([(t3 + b, 2.6, ms[1:3], .95) for b, ms in H]))
    p.play('kick', [(t3 + b, 1, 29, 1) for b, _ in H]); p.play('floor', [(t3 + b, 4, 25 + i % 2, 1) for i, (b, _) in enumerate(H)]); p.play('hull', [(t3 + b, 3, 36, 1) for b, _ in H]); p.play('three', [(t3 + 12 + 2 + i * T, .3, 40, .4 + .1 * i) for i in range(6)])
    # the kill chain
    chain(p, t4, (4, 3, 3, 3, 2, 2, 2, 1), [(38, (50, 53, 57)), (37, (52, 55, 58)), (36, (51, 55, 60)), (34, (53, 58, 62)), (33, (57, 60, 63)), (32, (56, 61, 65)), (31, (58, 63, 67)), (33, (61, 67, 69))])
    # the full theme, from an octave higher
    Z = seq(t5, 'D5:3 C5:1 Bb4:2 F#4:2 G4:3 A4:1 Eb4:4 D5:2 Eb5:2 C#5:3.5 r:.5', 1.0); K = [(0, 4, (38, 50, 57, 65)), (4, 4, (38, 50, 58, 66)), (8, 4, (38, 50, 58, 62)), (12, 4, (39, 51, 58, 67)), (16, 2, (38, 50, 57, 65)), (18, 2, (36, 51, 60, 67)), (20, 4, (33, 52, 57, 64))]
    p.harm += [(t5 + b, d, ms[0] % 12, tuple({m % 12 for m in ms}), 0) for b, d, ms in K]; gallop(t5, 24, 26, 1); drums(t5, 6, 1, True); p.play('engine', [(t5, 20, 38, .9), (t5 + 20, 4, 33, .9)]); p.parts('choir', held([(t5 + b, d - .1, ms[1:], .9) for b, d, ms in K])); p.parts('bones', [[(t5 + b + x, .8, m, .9)] for b, d, ms in K for m in ms[1:3] for x in ((0, 2 + 2 * T) if d == 4 else (0,))]); p.play('tuba', [(t5 + b, d * .6, ms[0], .9) for b, d, ms in K]); p.play('floor', [(t5 + b, 4, 26, 1) for b in (0, 8, 16)]); p.play('hull', [(t5 + b, 2, 38, .85) for b in (0, 8, 16, 20)])
    end(p, t6, 26, (50, 57, 62, 69, 74)); p.play('horns', L + N + Z); p.play('tear', L + shifted(N, -12) + shifted(Z, -12)); return p


def main():
    if '--parts' in sys.argv: print(json.dumps({n: [(round(b * p.sec, 2), t) for b, t in PARTS[n]] for n, fn in PIECES.items() for p in [fn()]}, indent=1)); return
    W.PIECES.clear(); W.PIECES.update(PIECES); W.main()


if __name__ == '__main__':
    main()
