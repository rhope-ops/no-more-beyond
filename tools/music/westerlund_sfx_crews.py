#!/usr/bin/env python3
"""Westerlund sounds, round 9: fighters and swarms, mining and boarding machines, and the hidden weapons of the Jovian Navy.

The fighters differ by who flies. 1 pilot: a person in a machine (Union, Navy, Spacers). 2 robots: machines in formation (Golden
Federation). 3 bodies: machine bodies of The Congress. 4 brood: living bodies of Perdition's Reach. NMB flies all kinds and takes any of
them. So fighter-launch.B.4 is a brood that leaves its bay, heard as film. The machines and the lids have 3 ideas each.
Space is silent: A is what the hull and the crew feel, B is the film version. No radio voice, no scream, no animal voice.

  python3 tools/music/westerlund_sfx_crews.py --list
  python3 tools/music/westerlund_sfx_crews.py --out previews/westerlund/audio/sfx [--only fighter-pass.B] [--jobs 4]

The rows go into sfx-new.json. Measure with westerlund_sfx_world.py --measure. A swarm is one sound for the whole group and never one for
each craft: many small sounds close together make a rattle. Needs numpy, scipy and ffmpeg; it takes nothing from the first game.
"""
import sys

import numpy as np

from westerlund_sfx import SR, N, T, blast, crack, curve, smooth_noise, st, sub
from westerlund_sfx_arms import air, blow, env, sinew, tones
from westerlund_sfx_world import bend, bump, chord, glow, run, wash

SOUNDS = {}


def sound(name, title, group, loudness):
    def reg(f):
        SOUNDS.setdefault(name, (title, loudness, [], group))[2].append(f)
        return f
    return reg


def past(r, dur, at, f, near=.3, parts=((1, 1), (2, .5), (3, .28)), octaves=.7, gas=1.0, side=1):
    """One craft (or one group as one craft) goes past: it swells, its pitch falls as it crosses, and it moves from one side to the other."""
    n = N(dur); x = (T(n) - at) / near; e = 1 / (1 + x ** 2); sweep = 2 ** (-.16 * np.tanh(x)); f = np.asarray(f) * sweep
    y = tones(r, n, [(f * k, a) for k, a in parts], .001, 3, .1).mean(axis=0); w = air(r, n, 5.5 * f * (.6 + .6 * e), octaves).mean(axis=0) * gas
    return st((y / y.std() + w / w.std()) * e ** 1.2 * env(n, .1, dur - .3, .2), np.clip(side * np.tanh(x * .6), -.9, .9))


def push(r, dur, f0, f1, up=.05):
    """An engine that is let go: gas with weight, one swell."""
    return wash(r, dur, [(0, f0), (dur * .25, f1), (dur, f0 * .8)], up, dur * .2, .85)


# ================================================================ fighters
_l = sound('fighter-launch', 'Fighters leave the bay', 'weapons', (-16, -13))


@_l
def launch_pilot(m, r):
    """A person in a machine: the clamp lets go, the rail throws the craft out, and its engine lights outside."""
    m.add(blow(r, 96, 7, .5, .13, 1500, .6, 420), (2, 1)); m.add(bump(r, 56, .12, .6), (2, 1)); n = N(.75); f = curve(n, (0, 90), (.7, 260)); m.add(tones(r, n, [(f, 1), (f * 2, .4), (f * 3, .2)], .001, 3, .2).mean(axis=0) * env(n, .06, .62, .06), (0, -1), .16, curve(n, (0, -.2), (.75, .5)))
    m.add(sub(r, 1.2, 44, .25), (4, 3), .9); m.add(push(r, 1.7, 260, 950), (-5, 2), .9, .5); return m.out((2.2, 4600, -8), (5, 1300), 3, fade=.6)


@_l
def launch_robots(m, r):
    """Machines in formation: four rails throw at one time, in one exact chord, and four engines are one engine."""
    m.add(bump(r, 60, .1, .5), (2, 2)); m.add(blow(r, 110, 6, .4, .1, 1500, .6, 450), (0, 0)); n = N(.8); u = T(n) / .8; m.add(tones(r, n, [(q * 2 ** u, a) for q, a in ((110, 1), (165, .7), (220, .6), (330, .3))], .0003, 1, .8) * env(n, .05, .7, .05), (1, 0), .12); m.add(sub(r, 1.2, 49, .22), (4, 3), .92); m.add(push(r, 1.5, 330, 1200, .02), (-6, 1), .92); return m.out((2.4, 5000, -7), (5, 1400), 2.9, fade=.6)


@_l
def launch_bodies(m, r):
    """The Congress: a seam opens from the lower to the upper end, and the bodies fall out of it without an engine, in good order."""
    n = N(.7); m.add(bend(r, .7, [(0, 98), (.6, 147)], ((1, 1), (2, .15))) * env(n, .08, .45, .17), (0, 0)); m.add(bump(r, 58, .1, .5), (2, 1), .55)
    for i, f in enumerate((146.8, 220, 293.7, 440, 587.3)):
        m.add(glow(r, f, .26, .03), (-1.2 * i, -1.2 * i), .75 + .17 * i, -.6 + .3 * i)
    m.add(wash(r, 1.8, [(0, 500), (.9, 1500), (1.8, 700)], .5, .3, .5), (-13, -7), .7); return m.out((2.6, 4600, -6), (5, 1400), 3, fade=.7)


@_l
def launch_brood(m, r):
    """Perdition's Reach: a sac tears along its seam, and a warm wet mass of bodies slides out into the cold."""
    n = N(1.1); e = env(n, .5, .25, .35); m.add(sinew(r, n, .3 + .7 * e, 62) * e, (-3, -3)); m.add(bump(r, 48, .3, 1.2), (3, 3), .72); m.add(wash(r, 1.7, [(0, 900), (.3, 420), (1.7, 170)], .03, .35, .8), (0, 2), .72); m.add(bend(r, 1.9, [(0, 98), (.5, 74), (1.9, 66)], ((1, 1), (3, .25), (4, .12))) * env(N(1.9), .15, .5, 1.2), (0, -2), .75); return m.out((2.0, 3000, -8), (5, 1000), 3, fade=.7)


_p = sound('fighter-pass', 'A fighter goes past', 'weapons', (-17, -13))


@_p
def pass_pilot(m, r):
    """A person flies it: the engine leans, corrects one time, and is gone. Close enough to feel it in the plate."""
    n = N(1.9); f = 165 * (1 + .03 * np.exp(-((T(n) - .55) / .12) ** 2)); m.add(past(r, 1.9, .8, f, .22), (0, 0)); m.add(bump(r, 52, .16, .8), (2, 0), .74); return m.out((1.6, 5000, -11), (4, 1400), 2.1, fade=.3)


@_p
def pass_robots(m, r):
    """Machines: a wedge of them goes past as one hard chord, and not one of them is a finger wide out of line."""
    m.add(past(r, 1.7, .75, 220, .16, ((.5, .7), (1, 1), (1.5, .6), (2, .4), (3, .2)), .5, .8), (0, 0)); m.add(bump(r, 58, .12, .7), (2, 0), .7); return m.out((1.6, 5600, -11), (4, 1500), 1.9, fade=.3)


@_p
def pass_bodies(m, r):
    """The Congress: no engine at all. Something thin and tall cuts past, and the air of the room moves after it."""
    m.add(past(r, 1.8, .8, 293.7, .13, ((.5, .6), (1, 1), (2, .5)), .35, 1.6), (0, 0)); m.add(wash(r, 1.0, [(0, 700), (1, 220)], .15, .1, .8), (-5, -4), .85); return m.out((2.2, 5000, -8), (4, 1500), 2.2, fade=.4)


@_p
def pass_brood(m, r):
    """Perdition's Reach: a body pulls itself past with one stroke, heavy and wet, and too near."""
    n = N(1.8); f = 82 * 2 ** (.5 * np.exp(-((T(n) - .7) / .2) ** 2)); m.add(past(r, 1.8, .75, f, .24, ((1, 1), (3, .5), (4, .25)), .8, 1.3), (0, 0)); k = N(.7); m.add(sinew(r, k, env(k, .3, .1, .3), 64) * env(k, .3, .1, .3), (-7, -7), .4); m.add(bump(r, 46, .2, .9), (3, 1), .72); return m.out((1.6, 3200, -10), (4, 1100), 2.1, fade=.4)


_s = sound('fighter-swarm', 'A swarm attacks', 'weapons', (-15, -12))


def waves(m, r, dur, f, turns, parts, near=.35, gas=1.0, octaves=.7, a=0):
    """A few wide passes that overlap: the whole group turns round you."""
    for i, (at, p) in enumerate(turns):
        m.add(past(r, dur, at, f * p, near, parts, octaves, gas, (-1) ** i), (a - 1 + .5 * i, a - 1 + .5 * i))


@_s
def swarm_pilot(m, r):
    """People: three pilots come in from three sides, each in their own time, and one heavy burst lands between them."""
    waves(m, r, 4.2, 147, ((.9, 1), (1.9, 1.13), (3.0, .89)), ((1, 1), (2, .5), (3, .25)))
    m.add(blast(r, 1.0, 4200, 110, .06, .18, .15, 3), (-3, 1), 2.35); m.add(sub(r, 1.4, 42, .3), (4, 3), 2.35); return m.out((2.2, 4800, -9), (5, 1300), 4.6, fade=.6)


@_s
def swarm_robots(m, r):
    """Machines: the formation comes in on one beat, opens like a hand, strikes from four sides in the same moment, and closes again."""
    n = N(2.0); u = T(n) / 2; m.add(tones(r, n, [(165 * 2 ** (u ** 2 * k), 1) for k in (-.5, 0, .585, 1)], .0004, 1, .9) * env(n, 1.3, .62, .08), (0, 0)); m.add(crack(r, 4, 1500), (None, 0), 2.0); m.add(blast(r, 1.0, 4800, 120, .05, .16, .1, 3), (-3, 2), 2.0); m.add(sub(r, 1.5, 44, .3), (4, 4), 2.0); m.add(past(r, 2.2, .5, 220, .25, ((.5, .7), (1, 1), (1.5, .5)), .5, .8), (-4, -4), 2.1); return m.out((2.4, 5200, -8), (5, 1400), 4.4, fade=.6)


@_s
def swarm_bodies(m, r):
    """The Congress: hundreds of bodies close in from all heights. The chord fills from the bottom and stops when they touch the hull, all at one time."""
    n = N(3.1); y = np.zeros((2, n))
    for i, f in enumerate((73.4, 146.8, 220, 293.7, 440, 587.3, 880)):
        k = N(.36 * i) if i else 0; y[:, k:] += tones(r, n - k, [(f, (i + 1) ** -.35)], .0006, 1, .2 + .1 * i) * env(n - k, .9, 5, .01)
    m.add(y * env(n, .1, 2.95, .05), (0, 0)); m.add(wash(r, 3.1, [(0, 300), (3, 1700), (3.1, 1700)], 2.7, .3, .5), (-12, -6)); m.add(bump(r, 52, .26, 1.2), (5, 5), 3.12); m.add(blow(r, 84, 10, .7, .18, 1100, .6, 380), (2, 2), 3.12); return m.out((2.4, 4600, -8), (5, 1300), 4.4, fade=.6)


@_s
def swarm_brood(m, r):
    """Perdition's Reach: the brood finds you. A warm mass turns round the ship, comes nearer with each turn, and closes over it."""
    n = N(4.0); u = T(n) / 4; e = env(n, 2.9, .5, .6); turn = np.sin(2 * np.pi * np.cumsum(.5 + .5 * u) / SR); m.add(air(r, n, 200 + 420 * u, .8).mean(axis=0) * e * (1 + .35 * turn), (0, 1), 0, .8 * turn); m.add(tones(r, n, [(69.3 * (1 + .3 * u ** 2), 1), (207.7 * (1 + .3 * u ** 2), .5), (294 * (1 + .3 * u ** 2), .4)], .006, 2, .8) * e, (1, 0)); m.add(sinew(r, n, u ** 2 * e, 63) * e * u, (-7, -7)); m.add(bump(r, 44, .35, 1.4), (4, 4), 3.35); return m.out((2.2, 3000, -8), (6, 1000), 4.8, fade=.8)


_d = sound('fighter-landing', 'Fighters come home', 'world', (-17, -15))


@_d
def land_pilot(m, r):
    """A person lands: the engine comes down, the skids touch, a little hard, and a clamp takes the weight."""
    n = N(1.5); m.add(tones(r, n, [(curve(n, (0, 196), (1.4, 98)) * k, a) for k, a in ((1, 1), (2, .4), (3, .2))], .002, 3, .3) * env(n, .2, .8, .5), (-2, -3)); m.add(wash(r, 1.4, [(0, 900), (1.4, 300)], .2, .5, .7), (-8, -4)); m.add(bump(r, 54, .16, .8), (3, 3), 1.2); m.add(blow(r, 88, 9, .6, .16, 1300, .6, 400), (1, 1), 1.2); m.add(blow(r, 128, 6, .4, .1, 1600, .6, 480), (-3, -3), 1.85); return m.out((2.2, 4200, -7), (4, 1400), 3, fade=.6)


@_d
def land_robots(m, r):
    """Machines land: four at one time, soft and exact, and the deck takes them like a drawer."""
    n = N(1.2); u = T(n) / 1.2; m.add(tones(r, n, [(q * 2 ** -u, a) for q, a in ((220, 1), (330, .6), (440, .5))], .0003, 1, .8) * env(n, .2, .75, .25), (-2, -2)); m.add(bump(r, 60, .13, .7), (3, 3), 1.15); m.add(bend(r, .8, [(0, 131), (.7, 98)], ((1, 1), (2, .3))) * env(N(.8), .08, .5, .2), (-4, -4), 1.35); m.add(bump(r, 66, .08, .5), (0, 0), 2.05); return m.out((2.2, 4400, -7), (4, 1400), 2.9, fade=.6)


@_d
def land_bodies(m, r):
    """The Congress: the bodies fold into their racks from the top to the bottom, and then the seam is not there any more."""
    for i, f in enumerate((587.3, 440, 293.7, 220, 146.8)):
        m.add(glow(r, f, .24, .03), (-4 + i, -4 + i), .2 * i, .6 - .3 * i)
    n = N(.7); m.add(bend(r, .7, [(0, 147), (.6, 98)], ((1, 1), (2, .15))) * env(n, .08, .45, .17), (0, 0), 1.15); m.add(bump(r, 54, .16, .8), (3, 2), 1.75); return m.out((2.6, 4200, -6), (5, 1400), 3, fade=.7)


@_d
def land_brood(m, r):
    """Perdition's Reach: the bodies press back into the warm hull, one weight after the other, and the flesh shuts over them."""
    for i, t in enumerate((0, .55, 1.25)):
        m.add(bump(r, 58 - 5 * i, .16 + .04 * i, .9), (1 + i, 1 + i), t, (-.4, .4, 0)[i]); m.add(wash(r, .7, [(0, 520), (.7, 190)], .04, .12, .7), (-3, -2), t, (-.4, .4, 0)[i])
    n = N(1.3); e = env(n, .5, .2, .6); m.add(sinew(r, n, .2 + .6 * e, 62) * e, (-6, -6), 1.4); return m.out((1.6, 2800, -9), (5, 1000), 3, fade=.6)


# ================================================================ mining and boarding machines
_g = sound('legs-grip', 'Legs take hold', 'boarding', (-16, -14))


@_g
def grip_rock(m, r):
    """A mining machine on rock: four legs, two and two, press into stone until it gives a little, and then they hold."""
    for t, p, a in ((0, -.4, 0), (.48, .4, 1)):
        m.add(bump(r, 60, .1, .5), (a + 2, a + 1), t, p); m.add(blow(r, 122, 8, .3, .06, 1400, .8, 420), (a - 1, a - 1), t, p); m.add(wash(r, .45, [(0, 950), (.45, 380)], .02, .1, .7), (a - 7, a - 4), t + .03, p)
    n = N(.8); m.add(tones(r, n, [(curve(n, (0, 98), (.7, 73)) * k, q) for k, q in ((1, 1), (2, .3), (3, .15))], .002, 3, .3) * env(n, .15, .4, .25), (-1, -2), .85); m.add(bump(r, 48, .18, .8), (3, 2), 1.55); return m.out((1.2, 3800, -11), (3, 1500), 2.4, fade=.4)


@_g
def grip_hull(m, r):
    """The same machine on your hull: the feet lie down flat, one low note says that the field is on, and it does not let go."""
    for t, p in ((0, -.4), (.42, .4)):
        m.add(blow(r, 92, 7, .7, .2, 1400, .6, 400), (1, 1), t, p); m.add(bump(r, 62, .1, .5), (2, 1), t, p)
    n = N(1.5); m.add(tones(r, n, [(98, 1), (196, .5), (294, .25)], .0006, 1, .3) * env(n, .12, .8, .58), (0, -1), .75); return m.out((1.8, 4000, -8), (3, 1500), 2.6, fade=.5)


@_g
def grip_flesh(m, r):
    """Living legs: they feel the plate first, softly, and then every tendon pulls tight at one time."""
    m.add(bump(r, 78, .07, .4), (-4, -4), 0, -.5); m.add(bump(r, 72, .07, .4), (-3, -3), .4, .5); n = N(1.1); e = env(n, .45, .2, .45); m.add(sinew(r, n, .3 + .7 * e, 63) * e, (-2, -2), .75); m.add(bump(r, 50, .2, .9), (3, 3), 1.2); m.add(wash(r, .7, [(0, 600), (.7, 220)], .03, .1, .7), (-5, -3), 1.2); return m.out((1.4, 2800, -10), (3, 1300), 2.3, fade=.5)


_c = sound('crew-laser', 'Cutting laser of a machine (bed)', 'boarding', (-20, -18))


@_c
def cut_rock(m, r):
    """In rock: a steady low burn, and the stone beside it goes soft and hisses. (bed)"""
    n = N(6); m.add(tones(r, n, [(110, 1), (220, .5), (330, .3)], .001, .6, .3), (0, -1)); m.add(air(r, n, 520, .8), (-3, 0)); m.add(air(r, n, 2100, .5) * (1 + .15 * smooth_noise(n, 1.2, r)), (None, -10)); return m.out((1.2, 4600, -12), (3, 1500), 6)


@_c
def cut_plate(m, r):
    """In plate: a thin even note, high and clean, and the metal under it sings one octave below. (bed)"""
    n = N(6); m.add(tones(r, n, [(146.8, 1), (293.7, .8), (587.3, .3), (1174.7, .1)], .0008, .5, .4), (0, 0)); m.add(air(r, n, 1700, .5) * (1 + .12 * smooth_noise(n, 1.5, r)), (-13, -7)); return m.out((1.6, 5200, -10), (3, 1600), 6)


@_c
def cut_pack(m, r):
    """The backpack of the NMB suit: far too much power for one person, held very quietly. (bed)"""
    n = N(6); m.add(tones(r, n, [(73.4, 1), (146.8, .7), (440, .3), (660, .15)], .0006, .4, .5), (0, 0)); m.add(air(r, n, 900, .5), (-9, -6)); return m.out((1.8, 5000, -9), (3, 1500), 6)


_m = sound('module-torn', 'A module is torn off', 'boarding', (-14, -11))


@_m
def torn_pulled(m, r):
    """Pulled out by the legs: the load climbs, the last frame gives way in one deep break, and the pipes behind it let go of their gas."""
    n = N(1.5); u = T(n) / 1.5; m.add(tones(r, n, [(82 * (1 + .5 * u ** 2) * k, a) for k, a in ((1, 1), (2.4, .4), (3.7, .2))], .004, 5, .3) * env(n, .5, .95, .05), (-1, -2)); m.add(crack(r, 5, 900), (None, 0), 1.5); m.add(blow(r, 74, 6, 1.2, .35, 1900, .5, 420), (4, 4), 1.5); m.add(sub(r, 1.4, 42, .28), (4, 3), 1.5); m.add(wash(r, 1.8, [(0, 2300), (1.8, 500)], .01, .25, .7), (-6, -1), 1.53); return m.out((2.2, 4600, -8), (4, 1400), 3.8, fade=.7)


@_m
def torn_cut(m, r):
    """Cut out and taken: the last bolt goes, the module leaves its bed with one push, and the ship is lighter."""
    m.add(blow(r, 118, 5, .5, .12, 1800, .6, 480), (0, 0)); m.add(bump(r, 58, .13, .7), (3, 2), .34); m.add(wash(r, 1.1, [(0, 1500), (1.1, 420)], .02, .2, .7), (-6, -2), .36); m.add(bend(r, 1.7, [(0, 73), (1.5, 98)], ((1, 1), (2, .4), (3, .2))) * env(N(1.7), .3, .6, .8), (0, -2), .5); return m.out((2.0, 4200, -8), (4, 1400), 2.8, fade=.6)


@_m
def torn_eaten(m, r):
    """Living arms take it: the metal bends without a break for a long time, and then it is only not there any more."""
    n = N(2.1); u = T(n) / 2.1; e = env(n, .9, 1.1, .1); m.add(sinew(r, n, .3 + .7 * u, 63) * e, (-3, -3)); m.add(tones(r, n, [(98 - 25 * u, 1), (235 - 60 * u, .5), (363 - 92 * u, .25)], .005, 4, .4) * e, (0, 0)); m.add(bump(r, 44, .35, 1.4), (5, 5), 2.1); m.add(wash(r, 1.2, [(0, 800), (1.2, 180)], .02, .2, .8), (-2, 0), 2.1); return m.out((1.8, 3000, -9), (5, 1100), 3.7, fade=.7)


# ================================================================ hidden weapons of the Jovian Navy
_o = sound('navy-lid-open', 'Jovian Navy: a hidden weapon comes out', 'weapons', (-17, -15))
_x = sound('navy-lid-shut', 'Jovian Navy: a hidden weapon goes back', 'weapons', (-18, -16))


def slab(m, r, at, dur, f0, f1, a=0, back=False):
    """A slab of black stone moves on a field: a low even note and the weight of the slab. No bearing, no motor."""
    n = N(dur); m.add(tones(r, n, [(curve(n, (0, f0), (dur * .85, f1)) * k, q) for k, q in ((1, 1), (2, .3), (4, .08))], .0008, 1, .3) * env(n, .12, dur - .32, .2), (a, a), at); m.add(wash(r, dur, [(0, 900 if back else 240), (dur, 240 if back else 900)], .2, dur - .5, .6), (a - 11, a - 7), at); m.add(bump(r, 50, .18, .9), (a + 3, a + 2), at + dur * .92)


@_o
def lid_open(m, r):
    """The monolith opens: one slab slides away without a grind, and behind it something is already awake."""
    slab(m, r, 0, 1.2, 73, 98); m.add(chord(r, 1.5, (196, 294, 392), .5, .3), (-7, -6), 1.05); return m.out((2.4, 4000, -7), (5, 1300), 2.9, fade=.6)


@_o
def slit_open(m, r):
    """A slit as thin as a hand: pressure leaves the hull in one cold breath, and a rail stands in the dark behind it."""
    m.add(wash(r, .9, [(0, 1900), (.9, 600)], .02, .2, .6), (-5, -1)); m.add(bend(r, .8, [(0, 98), (.6, 131)], ((1, 1), (2, .3))) * env(N(.8), .06, .5, .24), (0, -1)); m.add(blow(r, 104, 6, .5, .13, 1500, .6, 440), (1, 1), .68); m.add(bump(r, 60, .11, .6), (2, 1), .68); return m.out((2.0, 4600, -8), (4, 1500), 2.2, fade=.5)


@_o
def all_open(m, r):
    """Talk has failed: every door of the ship opens in the same second, from the bow to the stern, and it is a different ship."""
    for i in range(3):
        slab(m, r, .22 * i, 1.1, 65 + 8 * i, 98 + 12 * i, -2 + i)
    m.add(chord(r, 2.2, (98, 196, 294, 440), 1.0, .4), (-3, -3), .9); m.add(sub(r, 1.8, 40, .5, .3, .1), (4, 4), 1.5); return m.out((3.0, 4000, -6), (6, 1200), 3.8, fade=.8)


@_x
def lid_shut(m, r):
    """The slab comes back, and the last hand's width is slow: it shuts like a book, and the hull is one stone again."""
    slab(m, r, 0, 1.3, 98, 73, 0, True); return m.out((2.2, 3600, -8), (5, 1200), 2.4, fade=.5)


@_x
def slit_shut(m, r):
    """The slit shuts: a short glide down, one soft stop, and no line stays where it was."""
    m.add(bend(r, .6, [(0, 131), (.5, 98)], ((1, 1), (2, .3))) * env(N(.6), .05, .4, .15), (0, 0)); m.add(bump(r, 56, .13, .7), (3, 2), .5); m.add(blow(r, 96, 8, .4, .1, 1200, .6, 420), (-1, -1), .5); return m.out((1.8, 4000, -9), (4, 1400), 1.7, fade=.4)


@_x
def all_shut(m, r):
    """The talk goes on: all doors shut from the stern to the bow, and the calm that comes after it is a threat."""
    for i in range(3):
        slab(m, r, .22 * i, 1.1, 122 - 12 * i, 81 - 8 * i, -i, True)
    m.add(chord(r, 2.0, (98, 196, 294), .3, .5), (-9, -9), 1.4); return m.out((2.8, 3600, -7), (6, 1200), 3.4, fade=.8)


if __name__ == '__main__':
    sys.modules.setdefault('westerlund_sfx_crews', sys.modules['__main__'])
    run(__doc__, 'westerlund_sfx_crews')
