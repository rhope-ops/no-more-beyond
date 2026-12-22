#!/usr/bin/env python3
"""Westerlund sounds, round 8: the films that had no sound (sky, planets, endless space, hex grid, system map, Ship Hub, station dock).

Each of these elements is one sound here with 9 versions, in the order of the page: 1 c1, 2 c2, 3 c3, 4 l1, 5 l2, 6 l3, 7 a1, 8 a2, 9 a3.
So sky.A.3 belongs to the film "sky-c3". A film also has a bed under it (bed-ship, bed-console, bed-far: 1 = c, 2 = l, 3 = a).
Space is silent: each sound is the hull, the cabin, an instrument or the radio. A = through the hull, B = film, as in westerlund_sfx.py.
The methods, the mix and the MP3 format come from westerlund_sfx_arms.py. armor-hit-new is a new form of armor-hit B3.

  python3 tools/music/westerlund_sfx_world.py --list
  python3 tools/music/westerlund_sfx_world.py --out previews/westerlund/audio/sfx [--only sky,hex.B.2] [--jobs 4]
  python3 tools/music/westerlund_sfx_world.py --measure previews/westerlund/audio/sfx/*.mp3

Writes the MP3 files and their rows in sfx-new.json in the parent of DIR (never sfx.json). Which film plays what: previews/westerlund/sound-world.js.

--measure decodes each MP3: seconds, peak (dBFS), loud (loudest 400 ms, LUFS), clip (samples at full scale), and buzz with its rate.
buzz: the depth (0 to 1) of the strongest regular pulse between 15 and 60 Hz in what is above 200 Hz. A line counts only when it stands 5
times over its surroundings. Below 0.10 there is no regular rattle; a 30 Hz pulse of half depth reads about 0.5. grains: how
often a small loose hit stands out after the main hit (an irregular rattle, which buzz does not see); two blows that are meant to be
there count too, and the dark A files have little above 2 kHz to count in. No number here says that a sound is good. Needs numpy, scipy and ffmpeg.
"""
import argparse
import json
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from scipy.signal import butter, hilbert, sosfiltfilt

import westerlund_sfx_arms as arms
from westerlund_sfx import SR, G_bp, N, T, blast, crack, curve, db, lo, loud, norm, ring, shaped, st, sub, wide
from westerlund_sfx_arms import air, blow, env, fall, key, panel, tones

ROUND, SOUNDS = 8, {}
FILMS = 'c1 c2 c3 l1 l2 l3 a1 a2 a3'.split()


def sound(name, title, group, loudness):
    def reg(f):
        SOUNDS.setdefault(name, (title, loudness, [], group))[2].append(f)
        return f
    return reg


# ---------------------------------------------------------------- shared instruments
# Rule for every chord here: above 200 Hz two partials are less than 9 Hz or more than 62 Hz apart, so no pair beats as a buzz.
COLD, NAVY, WRONG = (73.4, 146.8, 220, 293.7, 440), (82.4, 123.5, 164.8, 247, 329.6), (69.3, 138.6, 207.7, 294, 415.3)


def chord(r, dur, fs, up, hold, tilt=.6, wob=.0007, spread=.7):
    """Steady soft notes that rise and fall together."""
    n = N(dur)
    return tones(r, n, [(f, (f / fs[0]) ** -tilt) for f in fs], wob, 1, spread) * env(n, up, hold, dur - up - hold)


def bend(r, dur, f, parts=((1, 1), (2, .3), (3, .12))):
    """One voice whose pitch is a curve of (second, Hz)."""
    n = N(dur)
    c = np.exp(curve(n, *[(t, np.log(q)) for t, q in f]))
    return tones(r, n, [(c * k, a) for k, a in parts], .0006, 1, .3)


def glow(r, f, tau, soft=.012, parts=((1, 1), (2.003, .22), (3.01, .07))):
    """A struck note with a round start, like glass under a soft hammer."""
    n = N(tau * 5)
    return tones(r, n, [(f * k, a) for k, a in parts], .0003, 1, .4) * fall(n, tau, soft)


def wash(r, dur, f, up, hold, octaves=.8, side=.6):
    """Gas or dust along the hull. f: number or points (second, Hz)."""
    n = N(dur)
    return air(r, n, f if np.isscalar(f) else np.exp(curve(n, *[(t, np.log(q)) for t, q in f])), octaves, side) * env(n, up, hold, dur - up - hold)


def bump(r, f=52, tau=.16, dur=.9):
    """Weight with a soft skin: no edge, no ring."""
    n = N(dur)
    return sub(r, dur, f, tau, .25, .04) * np.minimum(1, T(n) / .012)


def far(m, dur, wet=-5, t60=3.4, fade=.6):
    """Radio and the inside of the ear: no hull path."""
    return m.alien((t60, 4200, wet), 4200, dur, fade)


def hull(m, dur, metres=6, fc=1200, fade=.4, wet=-9):
    return m.out((2.2, 4200, wet), (metres, fc), dur, fade=fade)


# ================================================================ beds: steady in the middle, so that the page can repeat them
def _bed(name, title):
    return sound(name, title + ' (bed)', 'world', (-25, -23))


@_bed('bed-ship', 'Cabin of a ship')
def bed_ship_c(m, r):
    """A small ship at night: thin air in one duct and a pump far behind the wall. (bed)"""
    n = N(13); m.add(air(r, n, 320, .9), (-4, -3)); m.add(air(r, n, 1300, .6), (None, -15)); m.add(tones(r, n, [(73.4, 1), (146.8, .35), (220, .1)], .002, .6), (0, -2)); return m.out((1.4, 3000, -12), (4, 1300), 13)


@_bed('bed-ship', 'Cabin of a ship')
def bed_ship_l(m, r):
    """A ship of the line: the drive stands under the deck like a building, with wide slow air. (bed)"""
    n = N(13); m.add(tones(r, n, [(55, 1), (82.4, .7), (164.8, .3), (247, .1)], .0015, .5), (0, 0)); m.add(air(r, n, 210, .8), (-5, -4)); m.add(air(r, n, 900, .7), (None, -15)); return m.out((2.0, 2600, -10), (6, 1100), 13)


@_bed('bed-ship', 'Cabin of a ship')
def bed_ship_a(m, r):
    """The same cabin with nobody in it: the air is there, and one note under it is a little too low. (bed)"""
    n = N(13); m.add(air(r, n, 260, .7), (-4, -3)); m.add(tones(r, n, [(69.3, 1), (138.6, .3), (207.7, .1), (294, .1)], .004, .3, .8), (0, 0)); return m.out((3.0, 2400, -7), (7, 1000), 13)


@_bed('bed-console', 'Console')
def bed_console_c(m, r):
    """One screen in a dark room: a quiet even tone, and the breath of the machine. (bed)"""
    n = N(11); m.add(tones(r, n, [(146.8, 1), (220, .5), (440, .12)], .0006, .5), (0, 0)); m.add(air(r, n, 620, .7), (-5, -5)); return far(m, 11, -10, 1.2)


@_bed('bed-console', 'Console')
def bed_console_l(m, r):
    """A plotting room: low machines behind the wall, a wide floor, no voices. (bed)"""
    n = N(11); m.add(tones(r, n, [(82.4, 1), (164.8, .5), (247, .25), (329.6, .1)], .001, .5), (0, 0)); m.add(air(r, n, 380, .8), (-3, -3)); return far(m, 11, -7, 1.8)


@_bed('bed-console', 'Console')
def bed_console_a(m, r):
    """The console listens: two tones that almost agree, and they lean apart very slowly. (bed)"""
    n = N(11); m.add(tones(r, n, [(138.6, 1), (139.3, .7), (207.7, .4), (294, .22)], .0004, .4, .9), (0, 0)); m.add(air(r, n, 480, .5), (-7, -6)); return far(m, 11, -5, 2.6)


@_bed('bed-far', 'Far space')
def bed_far_c(m, r):
    """An open fifth that nobody plays, very far out, with a little frost on it. (bed)"""
    n = N(15); m.add(tones(r, n, [(110, 1), (220, .6), (330, .35), (440, .16)], .0012, .35, .9), (0, 0)); m.add(air(r, n, 1500, .7), (None, -13)); return far(m, 15, -2, 5)


@_bed('bed-far', 'Far space')
def bed_far_l(m, r):
    """Deep horns without a player: a low chord as wide as a fleet, which only breathes. (bed)"""
    n = N(15); m.add(tones(r, n, [(82.4, 1), (123.5, .7), (164.8, .5), (247, .3), (329.6, .14)], .0015, .35, .9), (0, 0)); m.add(air(r, n, 170, .6), (-6, -7)); return far(m, 15, -3, 4)


@_bed('bed-far', 'Far space')
def bed_far_a(m, r):
    """A chord with one note that does not belong, held for longer than a chest can hold it. (bed)"""
    n = N(15); m.add(tones(r, n, [(69.3, 1), (138.6, .6), (207.7, .4), (294, .35), (415.3, .14)], .0025, .3, .9), (0, 0)); m.add(air(r, n, 240, .4), (-9, -8)); return far(m, 15, -1, 5)


# ================================================================ sky
_sky = sound('sky', 'Sky', 'world', (-21, -18))


@_sky
def sky_c1(m, r):
    """The cluster on the receiver: a warm hiss rises out of nothing, with three steady notes in it, and sinks back."""
    m.add(wash(r, 6, 700, 2.4, .8, .8), (-6, -5)); m.add(chord(r, 6, (146.8, 220, 440), 2.8, .6), (0, 0)); return far(m, 6, -4)


@_sky
def sky_c2(m, r):
    """The dust wall: fine dust strokes the whole length of the hull, one time, from bow to stern."""
    n = N(5.5); x = wash(r, 5.5, [(0, 420), (2.6, 1250), (5.5, 330)], 2.2, .6, .7).mean(axis=0); m.add(x, (0, 0), 0, curve(n, (0, -.8), (5.5, .8))); m.add(chord(r, 5.5, (73.4, 146.8), 2.2, .8), (-2, -7)); return hull(m, 5.5, 4, 1700)


@_sky
def sky_c3(m, r):
    """The lamp of the post: one round radio note, a long nothing, and the same note back, very small."""
    m.add(glow(r, 587, .28, .04, ((1, 1), (2, .2))), (0, 0)); m.add(glow(r, 587, .24, .04, ((1, 1),)), (-13, -12), 2.7, .4); return far(m, 5, -2, 4)


@_sky
def sky_l1(m, r):
    """A hundred suns: light loads one side of the hull, and the steel grows warm in one slow note that rises."""
    m.add(bend(r, 6, [(0, 82.4), (3, 82.8), (6, 87.3)], ((1, 1), (2, .5), (3, .3), (4, .14))) * env(N(6), 2.6, 1.2, 2.2), (0, 0)); m.add(wash(r, 6, [(0, 500), (3.5, 1500), (6, 900)], 3, .5, .6), (-13, -9)); return hull(m, 6, 5, 1300)


@_sky
def sky_l2(m, r):
    """The shock front goes through the fleet: a low wall of pressure, wide and slow, and only one time."""
    m.add(wash(r, 5.5, [(0, 80), (1.7, 330), (5.5, 90)], 1.6, .2, .9), (0, 0)); m.add(sub(r, 3.2, 44, .9, .3, .3) * np.minimum(1, T(N(3.2)) / .35), (1, 1), 1.3); m.add(chord(r, 5.5, NAVY, 1.9, .4), (-8, -7)); return hull(m, 5.5, 9, 900)


@_sky
def sky_l3(m, r):
    """The red giant turns over: one swell, so low and slow that you feel it before you hear it."""
    m.add(bend(r, 7, [(0, 55), (3.2, 73.4), (7, 58)], ((1, 1), (2, .6), (3, .3), (5, .08))) * env(N(7), 3, .6, 3.2), (0, 0)); m.add(wash(r, 7, [(0, 120), (3.4, 420), (7, 140)], 3, .4, .8), (-5, -3)); return hull(m, 7, 10, 900)


@_sky
def sky_a1(m, r):
    """The gap: the quiet air of the ship loses its middle, as if the sound goes into a hole."""
    n = N(5.5); g, w = T(n)[::480], curve(n, (0, .01), (3.6, 1.5), (4.6, 1.7), (5.5, .1))[::480]; x = shaped(wide(n, r, .6), lambda f, t: G_bp(f, 420, 1.5) * (1 - .985 * G_bp(f, 420, .02 + np.interp(t, g, w) * .6)), 2048)
    m.add(x * env(n, .8, 3.6, 1.1), (0, 0)); m.add(bend(r, 5.5, [(0, 138.6), (4.4, 69.3), (5.5, 69.3)], ((1, 1), (2, .2))) * env(n, 2, 1.8, 1.7), (-4, -4)); return far(m, 5.5, -6)


@_sky
def sky_a2(m, r):
    """The beam of Neven crosses the ship: every wire in it sings one time, and you hear the dark again."""
    n = N(3.6); e = np.exp(-((T(n) - .7) / .26) ** 2) + .25 * np.exp(-np.maximum(T(n) - .7, 0) / .8) * (T(n) > .7); e = lo(e, 14)
    m.add(tones(r, n, [(138.6, 1), (277.2, .8), (415.8, .6), (554.4, .45), (831.6, .3), (1247, .16)], .0008, 2, .9) * e, (0, 0)); m.add(air(r, n, 1900, .5) * e, (-16, -11)); m.add(bump(r, 58, .2), (-2, -3), .62); return far(m, 3.6, -3)


@_sky
def sky_a3(m, r):
    """Threads: one thin string after the other answers from farther away, and all of them have the same length."""
    for i, (f, p) in enumerate(((415.3, -.6), (294, .5), (698.5, -.2), (207.7, .7), (415.3, 0))):
        m.add(glow(r, f, .62, .05, ((1, 1), (2, .3))), (-2.5 * i, -2.5 * i), .62 * i, p)
    return far(m, 6, 0, 4.5)


# ================================================================ planets and moons
_planets = sound('planets', 'Planets and moons', 'world', (-20, -17))


@_planets
def planets_c1(m, r):
    """The radio of a cold giant: two long whistles fall and fall, sent by lightning far below."""
    for at, a, p in ((0, 0, -.4), (1.9, -4, .5)):
        n = N(3.4); m.add(tones(r, n, [(180 + 2100 / (1 + 3.4 * T(n)) ** 1.3, 1)], .001, 2, .1) * env(n, .25, .8, 2.3), (a, a), at, p)
    m.add(wash(r, 5.6, 260, 1.5, 2, .7), (-4, -7)); return far(m, 5.8, -2, 4)


@_planets
def planets_c2(m, r):
    """The ice opens: one deep crack, and then its chirp runs away through nine kilometres of ice."""
    m.add(blow(r, 88, 5, 1.2, .3, 1600, .5, 450), (2, 2)); m.add(bump(r, 48, .22, 1.2), (3, 2))
    for at, a in ((.05, -4), (.82, -11), (1.75, -17)):
        n = N(.7); m.add(tones(r, n, [(150 + 2300 * np.exp(-T(n) / .085), 1)], .0005, 1, .4) * fall(n, .16, .006), (a - 2, a), at)
    return m.out((3.2, 4200, -5), (8, 1500), 4, fade=.8)


@_planets
def planets_c3(m, r):
    """One piece of ice meets the hull: a dull knock, and the long quiet answer of the steel."""
    m.add(blow(r, 122, 4, .5, .1, 2200, .5, 600), (0, 1)); m.add(bump(r, 66, .09, .5), (0, -1)); m.add(st(ring([196, 331, 517, 760], [1.9, 1.3, .8, .5], [1, .55, .3, .15], 2.2)) * np.minimum(1, T(N(2.2)) / .008), (-8, -9), .004); return hull(m, 2.6, 5, 1500, .5)


@_planets
def planets_l1(m, r):
    """The storm on the radio: one far roll, smooth as cloth, with the deep of the planet under it."""
    n = N(4.6); e = np.interp(T(n), (0, .5, .9, 1.5, 2.1, 4.6), (0, 1, .5, .8, .4, 0)); e = lo(e, 5)
    m.add(air(r, n, 190 + 420 * e, .8) * e, (0, 0)); m.add(sub(r, 3.5, 46, .8, .3, .2) * np.minimum(1, T(N(3.5)) / .15), (0, 0), .3); return hull(m, 4.8, 9, 1100, .8, -5)


@_planets
def planets_l2(m, r):
    """Sunrise on the radio: the carrier waves of two billion people join, one after the other, in one warm chord."""
    for i, f in enumerate((82.4, 164.8, 247, 329.6, 415.3, 493.9)):
        d = 6.5 - .55 * i; m.add(tones(r, N(d), [(f, 1), (f * 2, .16)], .0012, 1.5, .8) * env(N(d), 1.7, 1.2, d - 2.9), (-1.6 * i, -1.6 * i), .55 * i)
    m.add(wash(r, 6.5, [(0, 500), (4, 1500), (6.5, 800)], 3.5, .5, .5), (-15, -12)); return far(m, 6.8, -3, 4)


@_planets
def planets_l3(m, r):
    """A warhead falls on a world: the radio goes thin for a moment, and then the ground comes up through the hull."""
    m.add(wash(r, .8, 1700, .06, .1, .5), (-12, -7)); m.add(blast(r, 2.6, 900, 70, .25, .7, .15, 2, attack=.05), (0, 0), .5); m.add(sub(r, 2.8, 42, .7, .5, .12) * np.minimum(1, T(N(2.8)) / .03), (3, 3), .5); return hull(m, 4, 12, 800, .9, -4)


@_planets
def planets_a1(m, r):
    """A planet is cut: rock goes loose somewhere below you, sinks slowly, and is taken before it lands."""
    m.add(wash(r, 5, [(0, 420), (3.4, 120), (5, 100)], .5, 2, .7), (0, 0)); m.add(bend(r, 5, [(0, 110), (3.6, 69.3), (3.9, 66), (5, 34)], ((1, 1), (1.5, .5), (3, .3), (4.2, .15))) * env(N(5), .9, 2.4, .9), (0, 0)); m.add(bump(r, 50, .3, 1.2), (2, 1), .25); return hull(m, 5, 9, 1000, .15, -5)


@_planets
def planets_a2(m, r):
    """The seams part: a perfect surface opens with one breath in, and there is no grind at all."""
    n = N(5.5); m.add(air(r, n, 300 + 700 * (T(n) / 5.5) ** 2, .5) * np.sin(np.pi * np.minimum(1, T(n) / 5.2) ** 2) ** 2, (-3, -2)); m.add(chord(r, 5.5, (69.3, 138.6, 207.7), 3.2, .6), (0, 0)); m.add(chord(r, 3.2, (554.4, 831.6), 1.8, .2), (-15, -13), 2.0); return far(m, 5.6, -2, 4.5)


@_planets
def planets_a3(m, r):
    """The lights count: a swell runs below the plates in four steps, and the fourth step comes too early."""
    for i, (at, f) in enumerate(((0, 138.6), (.9, 207.7), (1.8, 294), (2.35, 196))):
        m.add(tones(r, N(1.7), [(f, 1), (f * 2, .3), (f * 3, .1)], .001, 1, .5) * env(N(1.7), .22, .1, 1.35), (0, 0), at, (-.6, -.2, .2, .6)[i])
    m.add(bump(r, 52, .25, 1), (0, -2), 2.4); return far(m, 5, -2, 3.6)


# ================================================================ endless space
_wild = sound('wild', 'Endless space', 'world', (-21, -18))


@_wild
def wild_c1(m, r):
    """Inside the ring: loose stone and ice go past below the deck, as one long soft brush and one touch."""
    m.add(wash(r, 4.6, [(0, 260), (2, 780), (4.6, 240)], 1.7, .4, .6), (0, 0)); m.add(blow(r, 105, 7, .6, .14, 1300, .6, 400), (-3, -4), 2.0, .3); m.add(bump(r, 60, .12, .6), (-2, -4), 2.0); return hull(m, 4.8, 5, 1500)


@_wild
def wild_c2(m, r):
    """Light in the ice: three clear notes hang in the cold and do not go anywhere."""
    for i, f in enumerate((440, 660, 880)):
        m.add(glow(r, f, .8, .03, ((1, 1), (2.76, .1))), (-2 * i, -2 * i), .5 * i, (-.5, .5, 0)[i])
    m.add(chord(r, 5, (110, 220), 1.4, .5), (-6, -7)); return far(m, 5.4, 0, 5)


@_wild
def wild_c3(m, r):
    """The tail of a comet: thin gas flies past the glass, bends, and is gone."""
    n = N(5); x = wash(r, 5, [(0, 900), (2.2, 2300), (5, 700)], 2, .3, .45).mean(axis=0); m.add(x, (-2, 0), 0, curve(n, (0, .7), (5, -.7))); m.add(bend(r, 5, [(0, 246), (2.4, 220), (5, 165)], ((1, 1), (2, .2))) * env(n, 1.8, .5, 2.7), (0, -4)); return far(m, 5, -5, 3)


@_wild
def wild_l1(m, r):
    """A world gives way: one low tear that takes its time, and the weight that moves after it."""
    n = N(3.6); e = env(n, 1.3, .3, 2.0); m.add(air(r, n, 130 + 330 * e, .7) * e, (0, 0)); m.add(bend(r, 3.6, [(0, 98), (1.4, 87), (3.6, 58)], ((1, 1), (2.42, .4), (3.7, .2))) * e, (0, -1)); m.add(sub(r, 2.6, 40, .7, .3, .2) * np.minimum(1, T(N(2.6)) / .08), (3, 3), 1.45); return hull(m, 4.8, 10, 900, .8, -4)


@_wild
def wild_l2(m, r):
    """Gas falls from sun to sun: a river of low fire that swells when it lands."""
    m.add(wash(r, 6, [(0, 150), (3.4, 520), (6, 170)], 2.8, .8, .9), (0, 0)); m.add(chord(r, 6, (61.7, 123.5, 247), 3, .7), (0, 0)); m.add(wash(r, 6, [(0, 700), (3.4, 1700), (6, 800)], 3, .5, .5), (-15, -10)); return hull(m, 6, 8, 1100, .8, -5)


@_wild
def wild_l3(m, r):
    """Night lightning: a glow, no crack, and the roll that comes through the deck much later."""
    m.add(chord(r, 1.4, (329.6, 493.9), .06, .1), (-9, -8)); m.add(wash(r, 1.2, 1500, .05, .1, .6), (-13, -9)); n = N(3.6); e = lo(np.interp(T(n), (0, .4, .8, 1.3, 3.6), (0, 1, .55, .75, 0)), 5); m.add(air(r, n, 120 + 260 * e, .8) * e, (0, 0), .9); m.add(sub(r, 2.8, 48, .6, .3, .1) * np.minimum(1, T(N(2.8)) / .1), (1, 1), 1.0); return hull(m, 5, 9, 1300, .8, -4)


@_wild
def wild_a1(m, r):
    """The lighthouse: a heavy sweep of light goes over you, bent and late, and turns away."""
    n = N(4.4); e = np.exp(-((T(n) - 1.9) / .75) ** 2); f = 138.6 * 2 ** (.04 * np.tanh((1.9 - T(n)) / .5)); m.add(tones(r, n, [(f, 1), (f * 2, .6), (f * 3, .35), (f * 5, .15)], .0005, 1, .2).mean(axis=0) * e, (0, 0), 0, curve(n, (0, -.9), (1.2, -.7), (2.6, .7), (4.4, .9))); m.add(air(r, n, 900 + 900 * e, .5) * e, (-14, -9)); return far(m, 4.6, -8, 2)


@_wild
def wild_a2(m, r):
    """Time runs thick: a note sinks and sinks, a new one always takes its place, and it never lands."""
    n = N(6.5); parts = []
    for k in range(4):
        p = (T(n) / 6.5 * .9 + k / 4 * 4) / 4.9; parts.append((880 * 2 ** (-4 * p), np.sin(np.pi * np.clip(p, 0, 1)) ** 2))
    m.add(tones(r, n, parts, .0006, .6, .7) * env(n, 1.4, 3, 2.1), (0, 0)); m.add(wash(r, 6.5, [(0, 300), (6.5, 95)], 2, 2, .6), (-4, -5)); return far(m, 6.6, -10, 2)


@_wild
def wild_a3(m, r):
    """No sun: in the cold, the only warm thing is the slow pulse of your own reactor."""
    for at, a in ((0, 0), (1.5, -1), (3.0, -2)):
        m.add(tones(r, N(1.4), [(73.4, 1), (146.8, .5), (220, .22)], .001, 1, .3) * env(N(1.4), .3, .1, 1.0), (a, a), at)
    m.add(wash(r, 5, 900, 2, 1, .5), (-17, -12)); return hull(m, 5, 4, 900, .8, -3)


# ================================================================ hex grid
_hex = sound('hex', 'Hex grid', 'interface', (-20, -18))


@_hex
def hex_c1(m, r):
    """The searchlight of the scout goes over the rock: the tone is bright, then the stone takes it, and you are in the dark."""
    n = N(2.4); e = env(n, .5, .3, .6); m.add(tones(r, n, [(440, 1), (880, .4), (1320, .2)], .0006, 1, .2).mean(axis=0) * e, (0, 0), 0, curve(n, (0, -.8), (1.3, .3))); m.add(chord(r, 1.9, (110, 220), .25, .4), (-2, -1), 1.0); return far(m, 2.9, -6, 1.8)


@_hex
def hex_c2(m, r):
    """No brakes: one short push of the engine against a mass that goes on, whatever you want."""
    m.add(wash(r, 1.3, [(0, 260), (.2, 620), (1.3, 200)], .06, .35, .8), (0, 0)); m.add(bend(r, 1.7, [(0, 82), (.5, 98), (1.7, 93)], ((1, 1), (2, .4), (3, .2))) * env(N(1.7), .07, .5, 1.1), (1, 1)); return hull(m, 1.9, 4, 1500, .3)


@_hex
def hex_c3(m, r):
    """A sounding: one soft ping goes down, and the floor of it answers lower and later."""
    m.add(glow(r, 660, .16), (0, 0), 0, -.2); m.add(glow(r, 440, .22), (-6, -6), .62, .3); m.add(glow(r, 220, .4, .03), (-7, -7), .66); return far(m, 2.6, -3, 2.6)


@_hex
def hex_l1(m, r):
    """The battery trains round: a heavy electric drive turns, slows down, and locks on the line."""
    n = N(1.25); f = curve(n, (0, 90), (.25, 165), (.95, 165), (1.2, 96)); m.add(tones(r, n, [(f, 1), (f * 2, .5), (f * 3, .25)], .002, 3, .3) * env(n, .12, .9, .2), (-2, -3)); m.add(blow(r, 96, 7, .7, .18, 1700, .5, 450), (2, 2), 1.18); m.add(bump(r, 58, .12, .6), (1, 1), 1.18); return panel(m, 2.0, .3)


@_hex
def hex_l2(m, r):
    """An order goes out: one firm stroke on the turn, and three ships answer it as one."""
    m.add(bump(r, 62, .13, .6), (1, 1)); m.add(blow(r, 130, 6, .4, .12, 1700, .5, 500), (-1, -1)); m.add(chord(r, 1.4, (164.8, 247, 329.6), .03, .2), (-3, -2), .1); return panel(m, 1.7, .3)


@_hex
def hex_l3(m, r):
    """Two fronts lean on each other: two deep notes push, and one of them gives way."""
    n = N(2.6); e = env(n, .5, 1.0, 1.1); m.add(bend(r, 2.6, [(0, 82.4), (2.6, 82.4)], ((1, 1), (4, .25))).mean(axis=0) * e, (0, 0), 0, -.4); m.add(bend(r, 2.6, [(0, 123.5), (1.1, 123.5), (1.7, 110), (2.6, 110)], ((1, 1), (2, .4))).mean(axis=0) * e, (-1, -1), 0, .4); m.add(bump(r, 50, .25, 1), (1, 1), 1.35); return far(m, 2.9, -6, 2)


@_hex
def hex_a1(m, r):
    """The count is wrong: four notes that must climb, and the last three are the same."""
    for i, f in enumerate((165, 207.7, 207.7, 207.7)):
        m.add(glow(r, f, .2, .008, ((1, 1), (2, .4), (3, .15))), (-i, -i), .36 * i, .1 * i)
    m.add(chord(r, 1.9, (69.3, 294), .9, .1), (-7, -7), .8); return far(m, 2.9, -4, 2.4)


@_hex
def hex_a2(m, r):
    """A cell goes blind: the sensor calls, and the call is cut in the middle, with no answer."""
    n = N(.42); m.add(tones(r, n, [(415.3, 1), (830.6, .3)], .0004, 1, .2) * env(n, .06, .28, .08), (0, 0)); m.add(bend(r, 1.7, [(0, 98), (1.7, 58)], ((1, 1), (2, .4), (3, .15))) * env(N(1.7), .02, .3, 1.3), (0, 0), .42); return far(m, 2.2, -8, 1.2)


@_hex
def hex_a3(m, r):
    """It is there before it moves: the end of the sound comes first, and the step comes after it."""
    n = N(1.1); e = (np.exp((T(n) - 1.1) / .28)) * np.minimum(1, (1.1 - T(n)) / .02); m.add(tones(r, n, [(138.6, 1), (207.7, .6), (415.3, .3)], .001, 2, .7) * e, (0, 0)); m.add(air(r, n, 800, .6) * e, (-9, -7)); m.add(bump(r, 56, .2, .9), (3, 3), 1.16); m.add(blow(r, 78, 9, .6, .16, 900, .6, 350), (0, 0), 1.16); return far(m, 2.4, -6, 2)


# ================================================================ system map
_map = sound('map', 'System map', 'interface', (-20, -18))


@_map
def map_c1(m, r):
    """A battle seen from a window: a faint light far off, and one low note that says how far."""
    m.add(chord(r, 2.2, (440, 660), .15, .2), (-8, -7)); m.add(chord(r, 3, (110, 220), .5, .4), (0, 0)); return far(m, 3.2, 0, 4)


@_map
def map_c2(m, r):
    """One hop, one world: a soft step up to the next note of the row."""
    m.add(glow(r, 220, .14), (-2, -2)); m.add(glow(r, 330, .26), (0, 0), .15); m.add(bump(r, 73, .08, .4), (-3, -4), .15); return far(m, 1.6, -5, 1.6)


@_map
def map_c3(m, r):
    """You step back: the ship, the planet and the system slide away below you, and the room gets wider."""
    n = N(3.4); e = env(n, 1.3, .8, 1.3); x = shaped(wide(n, r, .9), lambda f, t: G_bp(f, 180 * 2 ** (1.7 * np.clip(t / 3.0, 0, 1)), .7), 2048); m.add(x / x.std() * e, (-2, -2)); m.add(bend(r, 3.4, [(0, 146.8), (2.8, 73.4), (3.4, 73.4)], ((1, 1), (2, .4), (3, .2))) * e, (0, 0)); return far(m, 3.7, -11, 2)


@_map
def map_l1(m, r):
    """A counter goes down on the plot table: wood on paper on oak, set by a hand that is sure."""
    m.add(blow(r, 176, 5, .3, .05, 2200, .5, 900), (0, 0)); m.add(bump(r, 92, .05, .35), (0, 0)); m.add(wash(r, .3, 1400, .08, .06, .6), (-13, -11)); return panel(m, .8, .2)


@_map
def map_l2(m, r):
    """You cross a border: a low line, a step over it, and the hum on the other side is different."""
    m.add(chord(r, 1.1, (123.5, 247), .2, .5), (0, 0)); m.add(bump(r, 64, .1, .5), (1, 1), .9); m.add(chord(r, 1.5, (110, 220, 329.6), .15, .5), (-1, -1), .95); return far(m, 2.6, -7, 1.6)


@_map
def map_l3(m, r):
    """A ship leaves the list: one muted drum in a large hall, and the place where it stood."""
    m.add(bump(r, 69, .16, .8), (2, 2)); m.add(blow(r, 98, 9, .5, .12, 900, .6, 350), (0, 0)); m.add(chord(r, 1.8, (82.4, 164.8), .1, .2), (-7, -7), .05); return far(m, 2.2, -3, 2.6)


@_map
def map_a1(m, r):
    """You go to the edge of the light: a warm note, and the dark that begins one step after it."""
    m.add(chord(r, 1.4, (207.7, 415.3), .1, .3), (0, 0)); m.add(bend(r, 2.2, [(0, 104), (2.2, 69.3)], ((1, 1),)) * env(N(2.2), .5, .5, 1.2), (1, 1), .5); return far(m, 2.9, -5, 2.6)


@_map
def map_a2(m, r):
    """A wound in the tree: old wood gives way deep inside, one time, and it does not close."""
    n = N(1.7); e = env(n, .5, .3, .9); m.add(bend(r, 1.7, [(0, 98), (.7, 131), (1.7, 82)], ((1, 1), (2.3, .5), (3.6, .25))) * e, (0, 0)); m.add(air(r, n, 520, .5) * e, (-5, -4)); m.add(blow(r, 84, 8, .7, .2, 1200, .6, 400), (2, 2), .72); return far(m, 2.6, -5, 2)


@_map
def map_a3(m, r):
    """A ring answers another ring: the same three old notes, first here, then there."""
    for at, p, a in ((0, -.7, 0), (.95, .7, -4)):
        for i, f in enumerate((108, 162, 243)):
            m.add(tones(r, N(1.7), [(f, 1), (f * 3, .16)], .0004, 1, .1).mean(axis=0) * env(N(1.7), .15, .2, 1.35), (a - i, a - i), at, p)
    return far(m, 3.4, -2, 3.6)


# ================================================================ Ship Hub: one answer of the screen for each choice
_hub = sound('hub', 'Ship Hub', 'interface', (-22, -20))


@_hub
def hub_c1(m, r):
    """A part of your ship comes to the light: one low note of the hull itself, and quiet."""
    m.add(glow(r, 146.8, .24, .01, ((1, 1), (2, .4), (3, .12))), (0, 0)); m.add(bump(r, 73, .08, .4), (-2, -3)); return panel(m, 1.2, .25)


@_hub
def hub_c2(m, r):
    """Weight goes on the scale: a soft load, and the needle settles in one slow swing."""
    n = N(1.1); m.add(bump(r, 58, .12, .6), (2, 2)); m.add(tones(r, n, [(196 + 26 * np.exp(-T(n) / .22) * np.cos(2 * np.pi * 3.2 * T(n)), 1)], .0003, 1, .1) * env(n, .05, .4, .6), (-2, -2), .05); return panel(m, 1.3, .3)


@_hub
def hub_c3(m, r):
    """One small lamp in a cold cabin: a quiet high note over the breath of the ship."""
    m.add(glow(r, 587, .16), (-3, -3)); m.add(wash(r, .9, 420, .15, .2, .7), (-3, -4)); return panel(m, 1.1, .25)


@_hub
def hub_l1(m, r):
    """The drawing is opened on the next sheet: heavy paper slides once and lies flat."""
    n = N(.42); m.add(wash(r, .42, [(0, 900), (.3, 1900), (.42, 1100)], .22, .06, .7).mean(axis=0), (0, 0), 0, curve(n, (0, -.4), (.42, .4))); m.add(bump(r, 105, .035, .3), (-2, -2), .4); m.add(glow(r, 164.8, .12), (-5, -5), .4); return panel(m, .9, .2)


@_hub
def hub_l2(m, r):
    """A station reports: one short low tone from the deck, and one more from the person or the machine that answers."""
    m.add(glow(r, 247, .09), (0, 0), 0, -.3); m.add(glow(r, 185, .15), (0, 0), .2, .3); return panel(m, .95, .2)


@_hub
def hub_l3(m, r):
    """The frame grows: a steel measure slides out and stops hard at the limit."""
    n = N(.55); f = curve(n, (0, 110), (.5, 165)); m.add(tones(r, n, [(f, 1), (f * 2, .5), (f * 3, .2)], .001, 2, .2) * env(n, .1, .38, .07), (-2, -2)); m.add(blow(r, 120, 5, .5, .1, 1900, .5, 500), (1, 1), .52); m.add(bump(r, 66, .08, .4), (0, 0), .52); return panel(m, 1.2, .25)


@_hub
def hub_a1(m, r):
    """Something in the ship turns to look at you: a low note that bends up at its end, like a question."""
    n = N(1.0); m.add(bend(r, 1.0, [(0, 138.6), (.55, 138.6), (1.0, 155)], ((1, 1), (2, .4), (3, .15))) * env(n, .12, .45, .4), (0, 0)); return panel(m, 1.2, .3)


@_hub
def hub_a2(m, r):
    """A part of the ship speaks without words: a closed mouth, one breath, far inside the wall."""
    n = N(1.3); f = np.exp(curve(n, (0, np.log(118)), (.4, np.log(131)), (1.3, np.log(104)))); x = shaped(tones(r, n, [(f * k, k ** -.8) for k in range(1, 9)], .003, 5, .1), lambda q, t: G_bp(q, 330, .5) + .35 * G_bp(q, 840, .25) + .05, 1024); m.add(x * env(n, .18, .4, .7), (0, 0)); m.add(wash(r, 1.3, 700, .3, .3, .6), (-13, -11)); return panel(m, 1.6, .4)


@_hub
def hub_a3(m, r):
    """A nerve carries it: one thin note runs from one side to the other, and the far end twitches."""
    n = N(.5); m.add(bend(r, .5, [(0, 415), (.5, 208)], ((1, 1), (2, .3))).mean(axis=0) * env(n, .03, .3, .15), (-1, -1), 0, curve(n, (0, -.8), (.5, .8))); m.add(bump(r, 74, .07, .4), (2, 2), .47, .5); return panel(m, 1.1, .3)


# ================================================================ station dock
_dock = sound('dock', 'Station dock', 'interface', (-21, -19))


@_dock
def dock_c1(m, r):
    """A deal at the window: a container is let down on the scale, and the price is good."""
    m.add(bump(r, 62, .1, .5), (1, 1)); m.add(blow(r, 140, 6, .4, .08, 1500, .5, 450), (-2, -2)); m.add(glow(r, 293.7, .12), (-4, -4), .16); m.add(glow(r, 440, .16), (-4, -4), .28); return panel(m, 1.2, .25)


@_dock
def dock_c2(m, r):
    """A yard hand hangs up the tool: one low clear strike of steel, and the wide empty hall."""
    m.add(blow(r, 165, 4, .6, .16, 2200, .5, 700), (0, 0)); m.add(st(ring([311, 498], [.7, .4], [1, .4], .9)) * np.minimum(1, T(N(.9)) / .004), (-8, -8)); return far(m, 1.8, -2, 2.6)


@_dock
def dock_c3(m, r):
    """A stamp on a paper: a dull press on a thick book."""
    m.add(bump(r, 88, .06, .35), (1, 1)); m.add(wash(r, .16, 700, .02, .04, .8), (-4, -4)); return panel(m, .7, .2)


@_dock
def dock_l1(m, r):
    """The harbour master answers: a short horn below the deck, one time."""
    n = N(.8); m.add(np.tanh(1.3 * tones(r, n, [(164.8, 1), (329.6, .5), (494.4, .3)], .001, 2, .2)) * env(n, .06, .35, .38), (0, 0)); return far(m, 1.8, -4, 2.2)


@_dock
def dock_l2(m, r):
    """The crane takes a container: the brake lets go, the motor takes the load, and the floor is lighter."""
    m.add(blow(r, 92, 8, .5, .14, 1300, .5, 400), (0, 0)); n = N(1.7); f = curve(n, (0, 82), (.5, 131), (1.7, 131)); m.add(tones(r, n, [(f, 1), (f * 2, .5), (f * 3, .2)], .0015, 2, .3) * env(n, .25, .8, .65), (0, 0), .08); m.add(wash(r, .5, 900, .03, .1, .7), (-10, -8)); return far(m, 2.4, -5, 2.4)


@_dock
def dock_l3(m, r):
    """The surveyor knocks on the plate next to the wound: two dull blows, and the second one is hollow."""
    m.add(blow(r, 150, 4, .4, .1, 2000, .5, 600), (0, 0)); m.add(blow(r, 98, 7, .6, .22, 1200, .6, 400), (1, 1), .42); m.add(bump(r, 60, .1, .5), (-1, -1), .42); return far(m, 1.6, -6, 1.8)


@_dock
def dock_a1(m, r):
    """The answer comes before your question ends: a soft low voice of the wall, cut where a person would breathe."""
    n = N(1.2); f = curve(n, (0, 112), (.7, 124), (1.2, 110)); x = shaped(tones(r, n, [(f * k, k ** -.7) for k in range(1, 9)], .002, 4, .1), lambda q, t: G_bp(q, 290, .5) + .3 * G_bp(q, 1050, .25) + .04, 1024); m.add(x * env(n, .03, .85, .05), (0, 0)); return far(m, 2.0, -5, 2)


@_dock
def dock_a2(m, r):
    """Something is put on the counter from the other side: a soft wet weight, and nobody lets go of it."""
    m.add(bump(r, 70, .14, .7), (1, 1)); m.add(wash(r, .8, [(0, 520), (.8, 220)], .04, .15, .6), (-3, -3)); m.add(chord(r, 1.4, (138.6, 207.7), .4, .3), (-6, -6), .2); return far(m, 1.9, -7, 1.6)


@_dock
def dock_a3(m, r):
    """The other thread moves toward you: two strings under load, and one of them gives a little."""
    n = N(2.0); m.add(bend(r, 2.0, [(0, 138.6), (2, 138.6)], ((1, 1), (2, .4))).mean(axis=0) * env(n, .4, .7, .9), (0, 0), 0, -.6); m.add(bend(r, 2.0, [(0, 207.7), (.8, 207.7), (1.5, 200), (2, 200)], ((1, 1), (2, .5), (3, .25))).mean(axis=0) * env(n, .4, .7, .9), (0, 0), 0, .6); return far(m, 2.6, -4, 2.4)


# ================================================================ armor-hit B3 again
_armor = sound('armor-hit-new', 'Armor hit, new form', 'weapons', (-14, -12))


@_armor
def armor_mass(m, r):
    """The plate holds: one hard, heavy blow on armor as thick as a door, and the mass behind it moves and stops. Dry, with no ring and no grit."""
    m.add(crack(r, 2.5, 1500), (None, -1)); m.add(blow(r, m.ab(76, 92), m.ab(5, 2.2), .6, .17, m.ab(1400, 4200), .45, 520), (3, 4)); n = N(.9); m.add(sub(r, .9, 49, .15, .7, .03), (4, 4)); m.add(st(np.sin(2 * np.pi * np.cumsum(98 + 80 * np.exp(-T(n) / .02)) / SR) * fall(n, .11, .002)), (2, 2)); m.add(blast(r, .3, m.ab(900, 3600), 160, .025, .05, .1, 3), (-4, 0)); return m.out((1.0, 3600, -13), (3, 1400), 1.7, fade=.4)


# ================================================================ measure
def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ar', str(SR), '-ac', '2', '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, '<f4').reshape(-1, 2).T.astype(float)


def buzz(y):
    """(depth, rate) of the strongest regular pulse of 15 to 60 Hz above 200 Hz."""
    x = sosfiltfilt(butter(3, 200, 'high', fs=SR, output='sos'), y, axis=-1); e = np.sqrt((np.abs(hilbert(x, axis=-1)) ** 2).mean(axis=0))
    low = lambda q, f: sosfiltfilt(butter(2, f, fs=SR, output='sos'), q)
    e = np.maximum(low(low(e, 90), 90), 0)[::120]; slow = np.maximum(sosfiltfilt(butter(2, 7, fs=400, output='sos'), e), 0); live = slow > slow.max() * db(-30); d = np.where(live, e / (slow + 1e-9) - 1, 0)
    w = min(400, len(d)); h = np.hanning(w); best = (0.0, 0.0)
    for a in range(0, len(d) - w + 1, max(1, w // 4)):
        if live[a:a + w].mean() < .7:
            continue
        q = d[a:a + w]; s = 2 * np.abs(np.fft.rfft((q - q.mean()) * h, 1600)) / h.sum(); f = np.fft.rfftfreq(1600, 1 / 400); k = (f >= 15) & (f <= 60); i = np.argmax(np.where(k, s, 0))
        if s[i] > 5 * np.median(s[k]) and s[i] > best[0]:
            best = (float(s[i]), float(f[i]))
    return best


def grains(y):
    """Loose small hits after the main hit: the level in 2 to 8 kHz jumps up by 9 dB inside 15 ms, to at most 36 dB under the loudest moment of the whole sound."""
    w = N(.004); level = lambda q: 10 * np.log10(np.convolve((q ** 2).mean(axis=0), np.ones(w) / w, 'same')[::48] + 1e-12)
    e, top = level(sosfiltfilt(butter(3, (2000, 8000), 'band', fs=SR, output='sos'), y, axis=-1)), level(y).max()
    n, i = 0, int(np.argmax(e > e.max() - 3)) + 60
    while i < len(e):
        if e[i] > top - 36 and e[i] - e[max(0, i - 15):i].min() > 9:
            n += 1; i += 15
        i += 1
    return n


def measure(path):
    y = decode(path); p = np.abs(y).max(); depth, rate = buzz(y)
    return dict(file=Path(path).name, seconds=round(y.shape[1] / SR, 2), kb=round(Path(path).stat().st_size / 1000), peak=round(float(20 * np.log10(p + 1e-9)), 1), loud=round(float(loud(y)), 1), clip=int((np.abs(y) >= .999).sum()), buzz=round(depth, 2), rate=round(rate), grains=grains(y))


def table(rows):
    print('| file | s | kB | peak dBFS | loud LUFS | clipped | buzz | at Hz | grains |\n|---|---|---|---|---|---|---|---|---|')
    for m in rows:
        print(f"| {m['file']} | {m['seconds']} | {m['kb']} | {m['peak']} | {m['loud']} | {m['clip']} | {m['buzz']} | {m['rate'] or '-'} | {m['grains']} |")


# ================================================================ files
def job(a):
    sounds, name, world, version, out = a
    arms.SOUNDS, arms.ROUND = sys.modules[sounds].SOUNDS, ROUND  # arms.job renders, limits and encodes; it only gets another list
    return arms.job((name, world, version, out))


def run(doc, module, more=''):
    """The command line of this file and of westerlund_congress.py. module: the name of the module that holds SOUNDS."""
    sounds = sys.modules[module].SOUNDS
    ap = argparse.ArgumentParser(description=doc.split('\n')[0], epilog=more)
    ap.add_argument('--out', help='folder for the MP3 files; the rows go into sfx-new.json in its parent')
    ap.add_argument('--only', default='', help='comma list: sky or sky.A or sky.A.2')
    ap.add_argument('--jobs', type=int, default=1, help='parallel processes (default 1)')
    ap.add_argument('--list', action='store_true', help='print the ideas and stop')
    ap.add_argument('--measure', nargs='+', metavar='MP3', help='measure these files and stop')
    a = ap.parse_args()
    if a.list:
        for name, (_, _, ideas, group) in sounds.items():
            for v, f in enumerate(ideas, 1):
                print(f'{group}: {name}.{v}: {f.__doc__}')
        return
    if a.measure:
        with ProcessPoolExecutor(a.jobs) as ex:
            return table(ex.map(measure, a.measure))
    if not a.out:
        ap.error('--out is required')
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    only = [o.strip() for o in a.only.split(',') if o.strip()]
    todo = [(module, s, w, v, str(out)) for s, d in sounds.items() for w in 'AB' for v in range(1, len(d[2]) + 1) if not only or any(f'{s}.{w}.{v}.'.startswith(o + '.') for o in only)]
    if not todo:
        sys.exit(f'nothing matches --only {a.only}')
    with ProcessPoolExecutor(a.jobs) as ex:
        rows = list(ex.map(job, todo))
    manifest = out.parent / 'sfx-new.json'
    old = json.loads(manifest.read_text()) if manifest.exists() else []
    k = lambda x: (x['sound'], x['world'], x['version'])
    new = {k(x): x for x in rows}
    rows = [new.pop(k(x), x) for x in old] + list(new.values())
    manifest.write_text(json.dumps(rows, indent=1) + '\n')
    print(f'{len(todo)} files -> {out}; {len(rows)} rows in {manifest}')


if __name__ == '__main__':
    sys.modules.setdefault('westerlund_sfx_world', sys.modules['__main__'])
    run(__doc__, 'westerlund_sfx_world')
