#!/usr/bin/env python3
"""Westerlund sounds and theme of The Congress: digital humans in machine bodies, in ships that stand upright like blades.

Sounds: the weapon behind the slit (build-up, slit, shot, close, and all four in one file), the electromagnetic pulse, the relay, the
drive slits, machine bodies in order, and docking. Every sound is built upright: notes stand on each other in fifths and octaves and
come in from the lowest to the highest. No sound here has a voice, a breath or a step of a person. A = hull, B = film.

  python3 tools/music/westerlund_congress.py --list
  python3 tools/music/westerlund_congress.py --out previews/westerlund/audio/sfx [--only congress-shot] [--jobs 4]
  python3 tools/music/westerlund_congress.py --theme previews/westerlund/audio      renders music/theme-congress.mp3
  python3 tools/music/westerlund_congress.py --score                                checks the notes of the theme only (seconds, no sound)

The sounds add rows to sfx-new.json and the theme writes music-new.json, never sfx.json or music.json. Measure the sounds with
westerlund_sfx_world.py --measure. Numbers of the theme: rub = two parts a semitone apart on a beat, drums included; line_over_rest = the
sung and bowed line over all the rest between 180 and 2500 Hz, dB, in 12 parts of the piece; biggest_step = the largest step from one
sample to the next (a click is near 1); octaves = level in each octave, dB. No number says that a piece sounds good.
Needs numpy, scipy and ffmpeg. Voices, drum, room and mixer are made here and in westerlund_sfx.py; nothing comes from the first game.
"""
import argparse
import json
import subprocess
import sys
import zlib
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfiltfilt

from westerlund_sfx import SR, G_bp, N, T, blast, crack, curve, db, kweight, limit, space, st, sub, tone
from westerlund_sfx_arms import air, blow, env, fall, tones
from westerlund_sfx_world import bend, bump, buzz, chord, decode, far, glow, run, wash

SOUNDS = {}
SPIRE = (73.4, 146.8, 220, 293.7, 440, 587.3, 880)  # D and A only: one voice in many heights


def sound(name, title, group, loudness):
    def reg(f):
        SOUNDS.setdefault(name, (title, loudness, [], group))[2].append(f)
        return f
    return reg


def spire(r, dur, gap, up, notes=SPIRE, tilt=.45, stop=.12):
    """The notes stand on each other: each one comes `gap` seconds after the one below it, and all of them end together."""
    n = N(dur); y = np.zeros((2, n))
    for i, f in enumerate(notes):
        k = N(gap * i) if i else 0
        if k < n:
            y[:, k:] += tones(r, n - k, [(f, (i + 1) ** -tilt)], .0004, 1, .15 + .1 * i) * env(n - k, up, dur, .01)
    return y * env(n, .01, dur - stop - .01, stop)


# ================================================================ the weapon behind the slit
def charge(m, r, at, dur, a=0):
    """The build-up: the spire fills from the lower tip to the upper tip, and the hull goes tight."""
    m.add(spire(r, dur, dur / 9, dur * .3), (a, a), at); n = N(dur); e = (T(n) / dur) ** 2 * env(n, .1, dur - .15, .05); m.add(air(r, n, 300 + 1700 * e, .6) * e, (a - 14, a - 9), at)


def slit(m, r, at, a=0, back=False):
    """Two faces of a crystal part (or meet) with no grind: air pressure, one low glide, one soft stop."""
    n = N(.75); f = curve(n, (0, 98), (.6, 147)); f = f[::-1] if back else f
    m.add(tones(r, n, [(f, 1), (f * 2, .12)], .0008, 1, .3) * env(n, .08, .5, .15), (a, a - 1), at); m.add(air(r, n, curve(n, (0, 1500 if back else 500), (.7, 450 if back else 1700)), .5) * env(n, .12, .3, .3), (a - 11, a - 6), at)
    m.add(bump(r, 58, .11, .6), (a + 2, a + 1), at + .62); m.add(blow(r, 94, 8, .5, .14, 1300, .6, 420), (a - 3, a - 3), at + .62)


def shot(m, r, at, kind, a=0):
    if kind == 1:  # a blade of light: the complete spire at one time, hard and even
        m.add(crack(r, 3, 1800), (None, a - 2), at); n = N(1.5); m.add(tones(r, n, [(f, (i + 1) ** -.3) for i, f in enumerate(SPIRE)], .0004, 2, .8) * fall(n, .3, .003), (a + 2, a + 2), at); m.add(sub(r, 1.4, 41, .3, .8, .05), (a + 4, a + 4), at); m.add(blast(r, .8, 4200, 120, .06, .14, .1, 3), (a - 4, a), at)
    elif kind == 2:  # a slug from the long tip: one stroke from below to above
        m.add(crack(r, 4, 1400), (None, a), at); m.add(blast(r, 1.0, 5200, 90, .05, .2, .12, 4), (a, a + 3), at); m.add(sub(r, 1.8, 37, .4, 1.1, .05), (a + 5, a + 5), at); n = N(1.2); m.add(tones(r, n, [(150 * (1 + 5 * (1 - np.exp(-T(n) / .09))), 1)], .0004, 1, .2) * fall(n, .16, .003), (a - 4, a - 3), at)
    else:  # radiation: no blow. All the air is taken away, and a flat tone stands where it was
        n = N(1.7); m.add(tones(r, n, [(110, 1), (220, .8), (330, .6), (554.4, .5), (831.6, .3)], .0003, 1, .9) * env(n, .015, .8, .85), (a + 2, a + 2), at); m.add(bump(r, 44, .4, 1.6), (a + 4, a + 4), at); m.add(wash(r, 1.4, [(0, 2600), (1.4, 500)], .01, .1, .5), (a - 13, a - 8), at)


_c = sound('congress-charge', 'The Congress: weapon fills', 'weapons', (-18, -16))


@_c
def charge_spire(m, r):
    """The notes of the ship stand on each other, one by one, until the whole blade sounds."""
    charge(m, r, 0, 2.6); return m.out((2.4, 5000, -7), (5, 1300), 2.7, fade=.05)


@_c
def charge_draw(m, r):
    """Light runs from the border of the mouth to one point: a wide chord draws together into one note."""
    n = N(2.6); u = T(n) / 2.6; m.add(tones(r, n, [(f * (293.7 / f) ** (u ** 3), 1) for f in (146.8, 220, 440, 587.3, 880)], .0004, 1, .8) * u ** 1.3 * env(n, .1, 2.4, .1), (0, 0)); m.add(tones(r, n, [(73.4, 1)], .001) * env(n, 1.2, 1.3, .1), (0, -1)); return m.out((2.4, 5000, -9), (5, 1300), 2.7, fade=.05)


@_c
def charge_silent(m, r):
    """The polite one: it gets quieter while it fills, because the ship gives all its power to one place."""
    n = N(2.6); m.add(tones(r, n, [(110, 1), (220, .6), (330, .4), (440, .2)], .0005, 1, .6) * curve(n, (0, 0), (.3, 1), (2.3, .22), (2.6, 0)), (0, 0)); m.add(bend(r, 2.6, [(0, 660), (2.6, 880)], ((1, 1),)) * env(n, 2.3, .2, .1), (-10, -8)); return m.out((2.0, 5000, -8), (5, 1300), 2.7, fade=.05)


_o = sound('congress-slit', 'The Congress: a slit opens and shuts', 'weapons', (-18, -16))


@_o
def slit_open(m, r):
    """A seamless face parts: one breathless glide upward, and it stands open."""
    slit(m, r, 0); return m.out((1.8, 4600, -8), (4, 1500), 1.9, fade=.3)


@_o
def slit_shut(m, r):
    """The two faces meet again, and nobody can say where the door was."""
    slit(m, r, 0, back=True); return m.out((1.6, 4200, -10), (4, 1400), 1.8, fade=.3)


@_o
def slit_relays(m, r):
    """The mouth is open, and four thin blades come forward out of the dark in one movement."""
    slit(m, r, 0)
    for i, f in enumerate((220, 293.7, 440, 587.3)):
        m.add(glow(r, f, .3, .05), (-5 - i, -4 - i), .8 + .07 * i, (-.6, -.2, .2, .6)[i])
    return m.out((2.0, 5000, -6), (4, 1500), 2.6, fade=.4)


_f = sound('congress-shot', 'The Congress: the shot', 'weapons', (-13, -11))


@_f
def shot_blade(m, r):
    """A blade of light: every height of the ship sounds at the same moment, hard and perfectly even."""
    shot(m, r, 0, 1); return m.out((2.4, 6000, -7), (5, 1500), 2.6, fade=.7)


@_f
def shot_long(m, r):
    """The long tip fires one slug: a stroke from the bottom of the ship to the top."""
    shot(m, r, 0, 2); return m.out((2.6, 5500, -7), (5, 1400), 2.8, fade=.8)


@_f
def shot_empty(m, r):
    """Radiation: no blow and no fire. The sound of the room is taken away, and one flat chord stands where it was."""
    shot(m, r, 0, 3); return m.out((3.0, 4500, -5), (6, 1300), 3.0, fade=.9)


_w = sound('congress-weapon', 'The Congress: build-up, slit, shot, close', 'weapons', (-13, -11))


def whole(m, r, kind):
    charge(m, r, 0, 2.5, -9); slit(m, r, 1.35, -8); shot(m, r, 2.62, kind); slit(m, r, 4.4, -10, True); return m.out((2.4, 5200, -8), (5, 1400), 6, fade=.6)


@_w
def weapon_blade(m, r):
    """The whole act with the blade of light: it fills at 0, the slit opens at 1.35, the shot is at 2.62, it is shut at 5.0."""
    return whole(m, r, 1)


@_w
def weapon_long(m, r):
    """The whole act with the slug from the long tip, at the same seconds."""
    return whole(m, r, 2)


@_w
def weapon_empty(m, r):
    """The whole act with radiation, at the same seconds: the quietest one, and the worst."""
    return whole(m, r, 3)


# ================================================================ pulse, relay, drive
_p = sound('congress-pulse', 'The Congress: electromagnetic pulse', 'weapons', (-14, -12))


@_p
def pulse_column(m, r):
    """A column of field goes out: a round low blow, and every machine near it forgets its note."""
    m.add(sub(r, 1.8, 46, .4, .9, .06), (3, 3)); n = N(1.8); m.add(tones(r, n, [(f * (1 - .5 * np.clip(T(n) / 1.5, 0, 1) ** .7), a) for f, a in ((880, .5), (587, .7), (440, 1))], .0006, 1, .8) * fall(n, .5, .004), (0, 0)); m.add(wash(r, .7, [(0, 3200), (.7, 500)], .005, .05, .6), (-12, -5)); return m.out((2.6, 5000, -6), (6, 1500), 2.8, fade=.8)


@_p
def pulse_hush(m, r):
    """It takes the sound first: a swell runs backward into a hole, then one deep knock says that it is done."""
    n = N(1.0); e = np.exp((T(n) - 1) / .25) * np.minimum(1, (1 - T(n)) / .012); m.add(tones(r, n, [(146.8, 1), (293.7, .7), (587.3, .5), (880, .3)], .0005, 2, .8) * e, (0, 0)); m.add(air(r, n, 1500, .7) * e, (-9, -5)); m.add(sub(r, 1.5, 40, .32, .6, .05), (4, 4), 1.12); return m.out((1.8, 4500, -9), (6, 1400), 2.6, fade=.6)


@_p
def pulse_three(m, r):
    """Three waves in good order, each one lower: a polite warning, a request, and the end of the talk."""
    for i, f in enumerate((440, 293.7, 146.8)):
        n = N(1.2); m.add(tones(r, n, [(f, 1), (f * 2, .4), (f * 3, .15)], .0005, 1, .7) * fall(n, .22 + .08 * i, .006), (i, i), .42 * i); m.add(sub(r, .9, 52 - 5 * i, .15 + .06 * i, .6, .04), (i, i), .42 * i)
    return m.out((2.4, 4800, -7), (6, 1400), 3, fade=.8)


_r = sound('congress-relay', 'The Congress: relay', 'world', (-19, -17))


@_r
def relay_joined(m, r):
    """A mind takes a new body: three notes stand up, and the fourth one is already there."""
    for i, f in enumerate((146.8, 220, 293.7)):
        m.add(glow(r, f, .3, .02), (-i, -i), .13 * i, -.3 + .3 * i)
    m.add(chord(r, 1.8, (440, 587.3), .3, .3), (-6, -6)); return far(m, 2.2, -5, 2.2)


@_r
def relay_pass(m, r):
    """One thought goes from ship to ship: the same note, exact, first left and then right."""
    for i in range(3):
        m.add(glow(r, 440, .14, .008), (-2 * i, -2 * i), .24 * i, -.8 + .8 * i)
    m.add(chord(r, 1.4, (110, 220), .2, .4), (-3, -4)); return far(m, 1.9, -6, 2)


@_r
def relay_cut(m, r):
    """The relay is hit: the tower of notes falls from the top to the bottom, and a hundred bodies go limp at one time."""
    for i, f in enumerate((880, 587.3, 440, 293.7, 146.8)):
        n = N(.24 + .2 * i); m.add(tones(r, n, [(f, 1)], .0005, 1, .5) * env(n, .01, .15 + .2 * i, .08), (-4 + i, -4 + i))
    m.add(bump(r, 50, .3, 1.3), (4, 4), 1.02); m.add(blow(r, 78, 12, .8, .22, 800, .7, 320), (1, 1), 1.02); return m.out((2.0, 4000, -8), (5, 1500), 2.5, fade=.6)


_d = sound('congress-drive', 'The Congress: drive slits (bed)', 'world', (-20, -18))


@_d
def drive_thin(m, r):
    """One thin slit along the whole back edge: a tall, flat, steady light that you hear as a held chord of fifths. (bed)"""
    n = N(8); m.add(tones(r, n, [(73.4, 1), (146.8, .7), (220, .4), (293.7, .25), (440, .16), (880, .06)], .0008, .5, .6), (0, 0)); m.add(air(r, n, 1100, .6), (-16, -10)); return m.out((1.6, 4500, -11), (5, 1300), 8)


@_d
def drive_tower(m, r):
    """A sovereign on its way: the floor of the world moves, and there is no engine in it, only height. (bed)"""
    n = N(8); m.add(tones(r, n, [(36.7, .8), (73.4, 1), (146.8, .6), (293.7, .25), (587.3, .08)], .0012, .4, .6), (0, 0)); m.add(air(r, n, 150, .7), (-3, -3)); m.add(air(r, n, 800, .6), (None, -14)); return m.out((2.6, 3600, -8), (9, 1000), 8)


@_d
def drive_sprint(m, r):
    """A blade that turns harder than a person could live through: the chord is strained upward and does not shake. (bed)"""
    n = N(8); m.add(tones(r, n, [(110, 1), (220, .7), (330, .45), (440, .3), (660, .2), (990, .1)], .0012, .8, .7), (0, 0)); m.add(air(r, n, 1700, .6), (-14, -7)); m.add(air(r, n, 260, .6), (-4, -6)); return m.out((1.4, 5000, -12), (4, 1500), 8)


# ================================================================ bodies and docking
_b = sound('congress-bodies', 'The Congress: machine bodies in order', 'boarding', (-18, -16))
STEP = .8  # seconds between two steps


@_b
def bodies_march(m, r):
    """A hundred feet, one step: soft, heavy and exact, five times, and not one of them is late."""
    for i in range(5):
        m.add(bump(r, 56, .13, .6), (2, 2), STEP * i); m.add(blow(np.random.default_rng(7), 104, 11, .3, .07, 800, .8, 320), (-5, -4), STEP * i)
    m.add(chord(r, 4.4, (73.4, 146.8), 1, 2.4), (-9, -10)); return m.out((1.6, 3600, -8), (4, 1400), 4.6, fade=.6)


@_b
def bodies_wake(m, r):
    """The racks open from the floor to the roof: row above row, a body lifts its arms, each row one note higher."""
    for i, f in enumerate((73.4, 110, 146.8, 220, 293.7, 440)):
        m.add(glow(r, f, .3, .03), (-.8 * i, -.8 * i), .42 * i, .3 * (-1) ** i); m.add(bump(r, 62, .08, .4), (-2, -3), .42 * i)
    return m.out((2.4, 4200, -6), (4, 1500), 4, fade=.8)


@_b
def bodies_turn(m, r):
    """All of them turn to you at the same moment: one short servo, one stop, and then nothing moves."""
    n = N(.5); f = curve(n, (0, 130), (.15, 196), (.4, 196), (.5, 147)); m.add(tones(r, n, [(f, 1), (f * 2, .4), (f * 3, .2)], .0008, 2, .9) * env(n, .06, .34, .08), (-1, -1)); m.add(bump(r, 58, .12, .6), (3, 3), .47); m.add(blow(r, 110, 7, .5, .12, 1300, .6, 450), (0, 0), .47); return m.out((2.2, 4000, -6), (4, 1500), 2.4, fade=.7)


_k = sound('congress-dock', 'The Congress: docking', 'world', (-18, -16))


@_k
def dock_merge(m, r):
    """Two crystals touch along one edge, and their two notes become one note. No clamp, no door, no greeting."""
    n = N(3.6); f = 220 + 27 * (1 - np.clip(T(n) / 2.2, 0, 1)) ** 2 * (T(n) < 2.2); m.add(tones(r, n, [(146.8, 1), (293.7, .5)], .0004, 1, .1).mean(axis=0) * env(n, .5, 2.2, .9), (0, 0), 0, -.4); m.add(tones(r, n, [(f * 2, .6)], .0003, 1, .1).mean(axis=0) * env(n, .9, 1.8, .9), (-2, -2), 0, .4); m.add(bump(r, 46, .4, 1.4), (3, 3), 2.15); return m.out((2.8, 4400, -6), (6, 1300), 4, fade=.8)


@_k
def dock_flow(m, r):
    """The bodies cross over: a long quiet stream of machines through the open seam, all at one speed."""
    m.add(wash(r, 4.4, [(0, 320), (2.2, 760), (4.4, 320)], 1.4, 1.2, .6), (-2, -1)); m.add(chord(r, 4.4, (110, 220, 440), 1.4, 1.2), (0, 0)); m.add(bump(r, 54, .2, .9), (2, 1), .2); m.add(bump(r, 54, .2, .9), (2, 1), 3.5); return m.out((2.4, 4200, -7), (6, 1400), 4.6, fade=.8)


@_k
def dock_leave(m, r):
    """It lets go: the one note parts into two again, the seam is shut, and the hull has no mark."""
    n = N(2.8); u = np.clip((T(n) - .4) / 1.8, 0, 1); m.add(tones(r, n, [(293.7 * 2 ** (-u * 7 / 12), 1)], .0003, 1, .1).mean(axis=0) * env(n, .15, 1.4, 1.2), (0, 0), 0, -.5); m.add(tones(r, n, [(293.7 * 2 ** (u * 7 / 12), .7)], .0003, 1, .1).mean(axis=0) * env(n, .15, 1.4, 1.2), (0, 0), 0, .5); m.add(bump(r, 52, .25, 1), (3, 2), .3); return m.out((2.6, 4600, -6), (6, 1400), 3.2, fade=.8)


# ================================================================ the theme: notes
# Everything below is made here: no voice, drum, mixer or tune of the first game (the owner, 2026-12-22).
BPM, BEATS = 66, 192
STEPS = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
SCALE = {0, 2, 3, 4, 5, 7, 8, 10, 11}  # C minor with both sevenths, and the E of the last chord of each sentence
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
at_least = lambda pc, low: low + (pc - low) % 12


def pitch(s):
    """'Eb4' -> 63"""
    return STEPS[s[0]] + s.count('#') - s.count('b') + 12 * (int(s[-1]) + 1)


def line(text, at, v=1.0, shift=0):
    """'C4:2 .:1' -> [(beat, midi, beats, level)]. '.' is a rest, '|' only helps the eye."""
    out = []
    for w in text.replace('|', ' ').split():
        n, d = w.split(':'); d = float(d)
        if n != '.':
            out.append((at, pitch(n) + shift, d, v))
        at += d
    return out


def harmony(text, at):
    """'Cm/G:4' -> [(beat, beats, bass, (root, third, fifth))]"""
    out = []
    for w in text.replace('|', ' ').split():
        n, d = w.split(':'); head, _, bass = n.partition('/'); minor = head.endswith('m'); root = pitch(head.rstrip('m') + '4') % 12
        out.append((at, float(d), pitch(bass + '4') % 12 if bass else root, (root, (root + (3 if minor else 4)) % 12, (root + 7) % 12))); at += float(d)
    return out


def score():
    """{part: [(beat, midi, beats, level, how)]} and the chords."""
    P = {k: [] for k in ('one', 'tower', 'person', 'pipes', 'floor', 'pulse', 'glass', 'gate')}
    add = lambda part, notes, how='': P[part].extend((*n, how) for n in notes)
    H = 'Cm:4 | Gm:4 | Ab:4 | Eb:4 | Fm:4 | Cm/G:4 | G:4 | C:4'
    TT = 'C4:2 G4:2 | D5:2 C5:1 Bb4:1 | C5:3 Eb5:1 | Bb4:3 G4:1 | Ab4:2 Bb4:1 C5:1 | G5:2 F5:1 Eb5:1 | D5:3 B4:1 | C5:1 D5:1 E5:2'
    ch = {b: harmony(t, b) for b, t in ((0, 'Cm:16'), (16, H), (48, H), (80, 'Ab:4 | Eb/G:4 | Fm:4 | C/E:4 | Ab:4 | Eb/G:4 | G:4 | C:4'), (112, H), (144, H), (176, 'C:16'))}
    add('one', [(b, m, 15.5 - b, v) for b, m, v in ((0, 48, .8), (3, 60, .7), (6, 67, .6), (9, 72, .6), (12, 79, .5))], 'oo')  # the spire stands up. No sung fifth below middle C: it would buzz
    for at, parts in ((16, (('one', -12, .8, 'oo'),)), (48, (('one', -12, .9, 'oh'), ('tower', 0, .6, 'oo'))), (112, (('one', -24, .7, 'oh'), ('one', -12, 1, 'ah'), ('tower', 0, .8, 'ah'))),
                      (144, (('one', -24, .8, 'oh'), ('one', -12, 1, 'ah'), ('tower', 0, 1, 'ah'), ('tower', 12, .4, 'oo'), ('person', -12, .8, '')))):  # one octave taller each time
        for part, shift, v, how in parts:
            add(part, line(TT, at, v, shift), how)
    # the talk: a person asks in broken phrases, and the answer comes at once, complete and kind
    add('person', line('.:1 Eb4:1.5 D4:.5 C4:1 | .:4 | .:1 Ab4:1.5 G4:.5 F4:1 | .:4 | .:1 C5:1.5 Bb4:.5 Ab4:1 | .:4 | .:1 G4:1 F4:1 D4:1 | .:4', 80, .9))
    add('one', line('.:4 | Bb3:2 Eb4:2 | .:4 | C4:2 E4:2 | .:4 | Bb3:2 Eb4:2 | .:4 | C4:2 E4:2', 80, .8), 'oo'); add('tower', line('.:4 | .:4 | .:4 | C5:2 E5:2 | .:4 | Bb4:2 Eb5:2 | .:4 | C5:2 E5:2', 80, .5), 'oo')
    for m, d in ((48, 6), (60, 8), (67, 10), (72, 12), (76, 14)):  # it goes from the bottom to the top. The smile is last
        add('one' if m < 60 else 'tower', [(176, m, d, .7)], 'oo')
    for b0, c in ch.items():
        for b, d, bass, pcs in c:
            add('floor', [(b, at_least(bass, 28), d - .1, 1)]); add('pipes', [(b, at_least(bass, 40), d, .9)], 'low')
            if b0:
                add('pipes', [(b, at_least(q, 58), d, .7) for q in pcs], 'full' if b0 in (112, 144) else '')
            if b0 in (48, 112, 144):  # exact, quiet, always the same: up the chord
                up = [at_least(pcs[0], 48), at_least(pcs[2], 55), at_least(pcs[0], 60), at_least(pcs[1], 63)]
                add('pulse', [(b + i / 2, up[i % 4], .4, .6 if i % 4 else 1) for i in range(int(d * 2))])
            if b0 in (80, 112, 144) and int(b) % 8 == 4:
                add('glass', [(b + 2, at_least(pcs[2], 79), 2, .7)])
    for b0, g in ((48, .6), (112, .9), (144, 1)):  # the gate shuts. Its skin is tuned to C or G, and it plays only where the chord holds that note
        add('gate', [(b0 + q, 36, .5, g) for q in (0, 20, 28)] + [(b0 + q, 43, .5, g * .7) for q in (4, 12, 24)])
    return P, [c for l in ch.values() for c in l]


def check(P, chords):
    """What the notes say, without sound."""
    notes = [(k, b, m, d) for k, l in P.items() for b, m, d, *_ in l]; rub = []
    for t in range(BEATS):
        now = [(k, m) for k, b, m, d in notes if b <= t + .01 and b + d > t + .24]
        rub += [(t, *x, *y) for i, x in enumerate(now) for y in now[i + 1:] if abs(x[1] - y[1]) % 12 in (1, 11)]
    full = sum(set(q) <= {m % 12 for _, x, m, l in notes if x < b + d - .1 and x + l > b + .1} for b, d, _, q in chords)
    return dict(notes=len(notes), rub=rub, out_of_scale=[n for n in notes if n[2] % 12 not in SCALE], full_chords=f'{full} of {len(chords)}')


# ================================================================ the theme: voices. Each one gets (midi, seconds, how, random numbers) and gives stereo
VOWEL = dict(oo=((310, 1, .45), (800, .22, .3), (2500, .02, .3)), oh=((440, 1, .45), (820, .5, .3), (2600, .05, .3)), ah=((690, 1, .4), (1120, .7, .3), (2700, .16, .25), (3500, .08, .25)))


def wave(f, level, top=7000):
    """One turn of a sound with the harmonics level(frequency, number), as a table."""
    h = np.arange(1, max(2, int(top / f)) + 1); a = level(f * h, h); ph = h * h * 2.4  # spread phases: no sharp peak in the turn
    return np.sum(a[:, None] * np.sin(2 * np.pi * h[:, None] * np.arange(2048) / 2048 + ph[:, None]), axis=0) / np.sqrt((a ** 2).sum())


def turn(table, f):
    """Plays a table at the frequency f (a curve)."""
    x = np.cumsum(f) / SR % 1 * 2048; i = x.astype(int); return table[i] + (table[(i + 1) % 2048] - table[i]) * (x - i)


def drift(r, n, cents, rate):
    return 2 ** (cents / 1200 * np.interp(np.linspace(0, n / SR * rate + 2, n), np.arange(int(n / SR * rate) + 4), r.standard_normal(int(n / SR * rate) + 4)))


def many(m, d, how, r):
    """Seven throats with one will: they start together, hardly waver, and stop together."""
    n = N(d + .7); f = hz(m); t = wave(f, lambda q, h: h ** -.9 * (.02 + sum(a * G_bp(q, c, w) for c, a, w in VOWEL[how]))); y = np.zeros((2, n))
    for i in range(7):
        y += st(turn(t, f * 2 ** (r.normal(0, 4) / 1200) * drift(r, n, 3, 3)), (i - 3) / 4)
    return y * env(n, .16, d - .16, .66)


def pipe(m, d, how, r):
    n = N(d + .9); f = hz(m); a = {'low': {1: 1, 2: .3}, '': {1: 1, 2: .5, 4: .22, 8: .06}, 'full': {1: 1, 2: .8, 3: .4, 4: .5, 6: .2, 8: .25, 12: .06}}[how]
    t = wave(f, lambda q, h: np.array([a.get(int(k), 0) for k in h])); return np.stack([turn(t, f * 2 ** (c / 1200) * drift(r, n, 1, 1)) for c in (-2, 2)]) * env(n, .22, d - .2, .85)


def person(m, d, how, r):
    """One bowed string, played by a hand: it leans into the note, it trembles late, and it is never quite still."""
    n = N(d + .45); x = T(n); f = hz(m) * (1 - .012 * np.exp(-x / .05)) * (1 + .005 * np.clip((x - .25) / .5, 0, 1) * np.sin(2 * np.pi * 5.3 * x + r.random() * 6)) * drift(r, n, 5, 4)
    t = wave(hz(m), lambda q, h: h ** -1.1 * (.35 + G_bp(q, 240, .5) + .8 * G_bp(q, 520, .4) + .5 * G_bp(q, 1500, .5))); y = turn(t, f) * (1 + .1 * drift(r, n, 600, 5)); return st(y, -.2) * env(n, .13, d - .12, .4) + .04 * air(r, n, 1800, .6) * env(n, .05, d - .05, .3)


def floor(m, d, how, r):
    n = N(d + .15); x = 2 * np.pi * hz(m) * T(n); return st(np.sin(x) + .25 * np.sin(2 * x) + .07 * np.sin(3 * x)) * env(n, .03, d, .1)


def pulse(m, d, how, r):
    n = N(.6); f = hz(m); return st(sum(np.sin(2 * np.pi * f * h * T(n)) * np.exp(-T(n) * h / .16) / h ** 1.3 for h in range(1, 7)), .25) * np.minimum(1, T(n) / .004) * env(n, .001, .4, .19)


def glass(m, d, how, r):
    return tones(r, N(4), [(hz(m), 1), (hz(m) * 2.76, .12)], .0003, 1, .5) * fall(N(4), 1.1, .03)


def gate(m, d, how, r):
    """A skin as wide as a door: its pitch settles on the note, and there is felt between the stick and the skin."""
    n = N(1.8); x = T(n); f = hz(m); y = sum(a * np.sin(2 * np.pi * np.cumsum(f * k * (1 + .35 * np.exp(-x / .018))) / SR) * np.exp(-x / q) for k, a, q in ((1, 1, .42), (1.594, .35, .2), (2.136, .22, .13), (2.653, .12, .09)))
    return st(y) * np.minimum(1, x / .003) + .5 * air(r, n, 420, .8) * np.exp(-x / .03) * np.minimum(1, x / .004)


# part: (voice, level in dB, room in dB, {beat: dB})
PARTS = dict(one=(many, 0, -5, {}), tower=(many, -2.5, -4, {}), person=(person, -1, -9, {}), pipes=(pipe, -8, -6, {0: -4, 16: -2, 48: 0, 80: -4, 108: -3, 112: 0, 144: 2, 174: 1, 180: -6, 192: -6}), floor=(floor, -5, None, {}),
             pulse=(pulse, -13, -8, {0: -8, 48: -2, 80: -6, 112: 0, 192: -4}), glass=(glass, -12, -1, {}), gate=(gate, -4, -7, {}))


def play(k, notes):
    """One part on a ring as long as the piece: what rings after the end is heard at the start, so the piece can repeat."""
    voice, level, wet, auto = PARTS[k]; L = N(BEATS * 60 / BPM); y, r, made = np.zeros((2, L)), np.random.default_rng(zlib.crc32(k.encode())), {}
    for b, m, d, v, how in notes:
        q = (m, d, how)
        if q not in made:
            x = voice(m, d * 60 / BPM, how, r); made[q] = x / np.sqrt((x ** 2).mean(axis=0).max() + 1e-9) if voice in (pulse, glass, gate) else x / (x.std() + 1e-9)
        x = made[q]; i = N(b * 60 / BPM) if b else 0; e = min(L - i, x.shape[1]); y[:, i:i + e] += v * x[:, :e]
        if e < x.shape[1]:
            y[:, :x.shape[1] - e] += v * x[:, e:]
    y *= db(level) * (db(np.interp(np.arange(L) * BPM / 60 / SR, list(auto), list(auto.values()))) if auto else 1)
    return y if wet is None else y + db(wet) * np.fft.irfft(np.fft.rfft(y) * np.fft.rfft(space(np.random.default_rng(5), 4.2, 3800, .03, 4.6), L), L)


def loudness(y):
    """Integrated loudness, ITU-R BS.1770 with both gates."""
    p = (kweight(y) ** 2).sum(axis=0); c = np.concatenate([[0], np.cumsum(p)]); i = np.arange(0, len(p) - N(.4), N(.1)); q = (c[i + N(.4)] - c[i]) / N(.4); f = lambda z: -.691 + 10 * np.log10(z.mean()); q = q[q > 10 ** (-6.9309)]; return f(q[q > 10 ** ((f(q) - 10 + .691) / 10)])


def theme(out, notes_only):
    P, chords = score(); m = check(P, chords)
    if not notes_only:
        with ProcessPoolExecutor(4) as ex:
            parts = dict(zip(P, ex.map(play, P, P.values())))
        y = sum(parts.values()); y = tone(y - y.mean(axis=1, keepdims=True), (45, -6, -1), (1500, 4, 1))
        for _ in range(3):
            y = limit(y * db(-16 - loudness(y)), db(-2))
        path = Path(out) / 'music' / 'theme-congress.mp3'; path.parent.mkdir(parents=True, exist_ok=True); title = 'The Congress'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-ar', '44100', '-c:a', 'libmp3lame', '-abr', '1', '-b:a', '80k', '-metadata', f'title={title}', path], input=y.T.astype('<f4').tobytes(), check=True)
        z = decode(path); lead = parts['one'] + parts['tower'] + parts['person']; band = lambda q: (sosfiltfilt(butter(2, (180, 2500), 'band', fs=SR, output='sos'), q) ** 2).mean(axis=0); a, c = band(lead), band(sum(parts.values()) - lead); jump = np.abs(np.diff(z, axis=1)).max(axis=0)
        m |= dict(seconds=round(y.shape[1] / SR, 2), mb=round(path.stat().st_size / 1e6, 2), lufs=round(float(loudness(z)), 1), peak=round(float(20 * np.log10(np.abs(z).max())), 1), clipped=int((np.abs(z) >= .999).sum()), biggest_step=round(float(jump.max()), 3), buzz=[round(q, 2) for q in buzz(z)],
                  line_over_rest=[round(float(10 * np.log10(p.mean() / q.mean())), 1) for p, q in zip(np.array_split(a, 12), np.array_split(c, 12))], level_12=[round(float(10 * np.log10((q ** 2).mean())), 1) for q in np.array_split(z, 12, axis=1)],
                  octaves={f: round(float(10 * np.log10((sosfiltfilt(butter(2, (f / 1.41, f * 1.41), 'band', fs=SR, output='sos'), z) ** 2).mean())), 1) for f in (45, 90, 180, 360, 720, 1440, 2880, 5760)})
        row = dict(cue='theme-congress', title=title, direction='cold-frontier', form='full', file='music/theme-congress.mp3', bpm=BPM, key='C minor; each sentence ends in C major', seconds=m['seconds'], combat=False,
                   idea='Many minds speak as one, very politely: the same calm line stands one octave taller each time, until the only human voice in the room plays it too.', carries='Motif: C G, D C B-flat: two fifths that stand on each other.')
        (Path(out) / 'music-new.json').write_text(json.dumps([row], indent=1, ensure_ascii=False) + '\n')
    print('\n'.join(f'{k}: {v}' for k, v in m.items()))


if __name__ == '__main__':
    sys.modules.setdefault('westerlund_congress', sys.modules['__main__'])
    ap = argparse.ArgumentParser(add_help=False)
    ap.add_argument('--theme', metavar='DIR'); ap.add_argument('--score', action='store_true')
    a, rest = ap.parse_known_args()
    if a.theme or a.score:
        theme(a.theme or '.', a.score)
    else:
        run(__doc__, 'westerlund_congress', 'also: --theme DIR renders the theme, --score checks its notes')
