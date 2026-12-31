#!/usr/bin/env python3
"""Westerlund sounds, round 4: weapons, defenses, boarding, places and interface. Original synthesis, numpy and scipy only.

The methods (plates, blasts, rooms, mix, master) come from westerlund_sfx.py. Each sound has three ideas (two have two), each idea
two worlds: A = what the crew hears through the hull or in the cabin, B = the film version. Rules of the Administrator: no rattle
(no bouncing parts, no loose plates, no ticking tails, no random clicks; each blow is one blow) and nothing like a cartoon
(Perdition's Reach is tissue under load: tendons, a slow pulse; no monster voices and no screams).
A sound marked "bed" keeps one level in its middle, so that the page can repeat it.

  python3 tools/music/westerlund_sfx_arms.py --list
  python3 tools/music/westerlund_sfx_arms.py --out previews/westerlund/audio/sfx --only flak-battery --jobs 1
"""
import argparse
import json
import subprocess
import sys
import tempfile
import zlib
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, sosfiltfilt

from westerlund_sfx import (MEMBRANE, PEAK, SR, WRONG, G_bp, G_lp, Mix, N, T, blast, calm, conv, crack, curve, db, jet, lo, master,
                            mp3_peak, norm, plate, pulse, ring, scrape, shaped, smooth_noise, st, sub, wide)

ROUND, SOUNDS = 4, {}
KBPS = {'A': '64k', 'B': '112k'}  # the hull world has little above 2 kHz, so it needs less
MID = -11  # dB: a small speaker plays only what is above 200 Hz, so that part must not be weaker than this against the whole


def sound(name, title, group, loudness=(-15, -12)):
    def reg(f):
        SOUNDS.setdefault(name, (title, loudness, [], group))[2].append(f)
        return f
    return reg


# ---------------------------------------------------------------- shared instruments
def env(n, up, hold, down):
    """Rise, hold, fall in seconds, with round corners."""
    return np.sin(curve(n, (0, 0), (up, 1), (up + hold, 1), (up + hold + down, 0)) * np.pi / 2) ** 2


def fall(n, tau, up=.004):
    t = T(n)
    return np.minimum(1, t / up) * np.exp(-t / tau)


def tones(r, n, parts, wob=.004, rate=3, spread=.5):
    """Steady partials that drift a little: (frequency number or curve, amplitude number or curve). Stereo."""
    y = np.zeros((2, n))
    for f, a in parts:
        ph = 2 * np.pi * np.cumsum(f * (1 + wob * smooth_noise(n, rate, r))) / SR + r.random() * 6.28
        y += st(a * np.sin(ph), r.uniform(-spread, spread))
    return y


def hum(r, n, f, k=8, tilt=1.0, wob=.003):
    """A machine note: harmonics 1..k of f (number or curve)."""
    return tones(r, n, [(f * h, h ** -tilt) for h in range(1, k + 1)], wob)


def air(r, n, f, octaves=.8, side=.6):
    """Smooth noise around f (number or curve): gas, wind, heat. No grains."""
    g, c = T(n)[::480], np.broadcast_to(f, (n,))[::480]
    x = shaped(wide(n, r, side), lambda ff, t: G_bp(ff, np.interp(t, g, c), octaves), 2048)
    return x / x.std()


def blow(r, f0, ms, dur, t60=1.0, fmax=4000, tilt=.4, damp=600, aspect=1.6):
    """One blow on plate."""
    return conv(pulse(ms, r, .15), plate(r, f0, dur, t60, aspect, fmax, tilt, damp))


def beat(n, f, depth=.5, duty=2.0):
    """Smooth pulsing between 1 - depth and 1. f is a number or a curve."""
    p = .5 + .5 * np.sin(2 * np.pi * np.cumsum(np.broadcast_to(f, (n,))) / SR - np.pi / 2)
    return 1 - depth + depth * p ** duty


def groan(r, n, f, body, wild=.8):
    """Stick and slip as one rough low note, not as grains: a bent wave through a body. f = slips a second (number or curve)."""
    x = np.tanh(3 * np.sin(2 * np.pi * np.cumsum(f * (1 + .05 * smooth_noise(n, 7, r))) / SR) + wild * smooth_noise(n, 45, r))
    return conv(x, body)[:, :n]


def sinew(r, n, load, f=36):
    """Perdition's Reach: a tendon under load (0 to 1). It creaks low, it is thick, and it is dry above 900 Hz."""
    body = shaped(st(np.exp(-T(N(.09)) / .02) * r.standard_normal(N(.09))), lambda q, t: G_bp(q, 210, .8) + .5 * G_bp(q, 520, .4), 512)
    y = norm(groan(r, n, f * (1 + 1.1 * load), body, 1.1) * (.25 + load))
    return y + .5 * norm(air(r, n, 170 + 330 * load, .7) * (.3 + load))


def heart(r, n, period, f=44):
    """A slow double pulse, felt more than heard."""
    y = np.zeros((2, n))
    for i in range(int(n / SR / period) + 1):
        for d, a in ((0, 1), (.27 * period, .6)):
            k = N((i * period) + d); q = lo(st(sub(r, .5, f, .11, .25)), 130)[:, :max(0, n - k)]
            y[:, k:k + q.shape[1]] += q * a * np.minimum(1, T(q.shape[1]) / .03)
    return y


# ================================================================ weapons
def _s(f):
    return sound('capacitor-charge', 'Weapon charging', 'weapons', (-18, -16))(f)


@_s
def charge_bank(m, r):
    """Spine gun: a bank of coils fills; a deep note climbs one octave and the whole hull starts to stand under it."""
    n = N(3.3); f = 41 * 2 ** curve(n, (0, 0), (3.1, 1.0)); e = env(n, 2.9, .2, .2)
    m.add(hum(r, n, f, 9, .8) * e, (1, 0))
    m.add(hum(r, n, f * 4.02, 4, 1.2) * e ** 2, (-16, -7))
    m.add(air(r, n, 300 + 1500 * e, .9) * e ** 2, (-16, -10))
    return m.out((1.8, 4000, -9), (6, 1100), 3.3, fade=.08)


@_s
def charge_field(m, r):
    """Union magnet: two notes that do not agree come closer until the beating between them stops."""
    n = N(3.2); g = curve(n, (0, 3.4), (2.9, .3), (3.2, .2)); e = env(n, 2.2, .8, .2)
    m.add(tones(r, n, [(62, 1), (62 + g, 1), (124, .5), (124 + 2 * g, .5), (248, .3), (248 + g, .2)], .001) * e, 0)
    m.add(tones(r, n, [(744 + g, .3), (744, .5), (1116, .25)], .001) * e ** 2, (None, -12))
    return m.out((2.4, 4500, -7), (5, 1000), 3.2, fade=.1)


@_s
def charge_reactor(m, r):
    """Particle beam: the drive goes quiet to feed it, a hollow note of vacuum pumps falls while a pressure rises."""
    n = N(3.2); e = env(n, 2.6, .4, .2)
    m.add(hum(r, n, curve(n, (0, 196), (3, 92)), 5, 1.3) * curve(n, (0, .7), (2.2, .5), (3.1, 0)), (-6, -5))
    m.add(air(r, n, curve(n, (0, 90), (3, 260)), .5) * e, (0, 0)); m.add(air(r, n, 2400 + 900 * e, .8) * e, (None, -11))
    m.add(tones(r, n, [(51, 1), (76.5, .5)], .002) * e, (2, 0))
    return m.out((2.0, 3000, -9), (7, 900), 3.2, fade=.1)


def _s(f):
    return sound('spine-railgun', 'Spine railgun of a capital ship', 'weapons', (-12, -10))(f)


@_s
def spine_hull(m, r):
    """The ship is the barrel: one vast slam, the full length of the hull answers from bow to stern and dies slowly."""
    m.add(crack(r, 8, 1200), (None, 2))
    m.add(blow(r, m.ab(23, 47), 7, 4.4, 3.2, m.ab(900, 3600), .35, 420), (3, 3))
    m.add(sub(r, 3.6, 25, .9, .9, .08), (4, 1))
    m.add(blast(r, 1.6, 5200, 80, .10, .45, .3, 4), (-10, 2))
    n = N(3); m.add(hum(r, n, curve(n, (0, 58), (3, 41)), 6, 1.1) * fall(n, .9, .05), (-6, -10), .12)
    return m.out((4.2, 2600, -4), (12, 800), 4.2, fade=.9)


@_s
def spine_vacuum(m, r):
    """Thrown backwards: a short inward pull of air, a dry break, then only a very deep push that lasts two seconds."""
    k = N(.34); m.add(air(r, k, curve(k, (0, 300), (.34, 2400)), .8) * (T(k) / .34) ** 3, (-14, -7), 0, 0, True)
    m.add(crack(r, 5, 2200), (-6, 4), .34)
    m.add(blast(r, .5, 9000, 160, .03, .09, .2, 5), (-12, 3), .34)
    m.add(sub(r, 3.4, 29, 1.2, 1.4, .06), (4, 3), .345)
    n = N(3); m.add(lo(wide(n, r, .3), 85, 3) * fall(n, 1.0, .02), (0, -2), .36)
    return m.out((3.4, 2200, -7), (9, 700), 3.9, fade=.9)


@_s
def spine_bell(m, r):
    """Union gun: two hammer blows so close that they are one, then the breech, a block of forty tonnes, hums a low fifth."""
    for t, d in ((0, 0), (.055, 1)):
        m.add(blow(r, m.ab(31, 66), 3, 3.4, 2.4, m.ab(1200, 5200), .25, 600), (2 + d, 3 + d), t)
        m.add(sub(r, 2.2, 34, .5), (2, -1), t)
    m.add(blast(r, 1.2, 7000, 110, .06, .3, .3, 4), (-12, 1), .055)
    n = N(3.4); m.add(tones(r, n, [(65, 1), (98, .8), (196, .6), (294, .4)], .002) * fall(n, 1.3, .03), (1, -1), .08)
    return m.out((3.0, 4200, -6), (8, 1000), 3.8, fade=.8)


def _s(f):
    return sound('point-defense-laser', 'Point defense laser (bed)', 'weapons', (-20, -18))(f)


@_s
def pdl_pulse(m, r):
    """Fast laser: a hard electric note chopped sixty times a second into one smooth growl, not into clicks."""
    n = N(3.4); b = beat(n, 60, .7, 1.2)
    m.add(hum(r, n, 240, 7, .8) * b, (-3, 0)); m.add(hum(r, n, 60, 5, .8), (1, -4))
    m.add(air(r, n, 3200, .6) * b, (None, -9))
    return m.out((.9, 6000, -14), (4, 1200), 3.4, fade=.1)


@_s
def pdl_sweep(m, r):
    """Tracking mirror: a thin note glides from target to target and stops for a moment on each of them."""
    n = N(3.6); f = 520 * 2 ** (lo(np.repeat(r.uniform(-.5, .5, 12), n // 12 + 1)[:n], 9) * .9)
    m.add(tones(r, n, [(f, 1), (f * 2.01, .4), (f * 3.02, .2)], .001), (-3, 0)); m.add(hum(r, n, 75, 6, .9), (1, -3))
    m.add(air(r, n, f * 5, .4), (None, -13))
    return m.out((1.2, 6000, -12), (4, 1300), 3.6, fade=.1)


@_s
def pdl_quiet(m, r):
    """Cold laser: almost only the pumps, a wide soft pressure that breathes slowly."""
    n = N(3.4); b = beat(n, 1.4, .4, 1)
    m.add(air(r, n, 420, .9) * b, (-2, 0)); m.add(tones(r, n, [(88, 1), (132, .6), (176, .4), (1410, .12)], .003) * (.5 + .5 * b), (1, 0))
    return m.out((1.4, 5000, -12), (5, 900), 3.4, fade=.1)


def _s(f):
    return sound('heat-lance', 'Heat lance', 'weapons', (-14, -12))(f)


@_s
def lance_furnace(m, r):
    """Spacer lance: a furnace door opens; a wide roar of heat pours out for two seconds and the hull sighs as it cools."""
    n = N(3.0); e = env(n, .12, 1.7, 1.1)
    m.add(jet(r, n, 340 + 500 * e, .35, 1.6) * e, (-4, 1)); m.add(lo(wide(n, r, .4), 110, 2) * e, (2, 0))
    m.add(hum(r, n, curve(n, (0, 72), (1.8, 66), (3, 38)), 7, .9) * e, (0, -5))
    m.add(sub(r, 1.4, 33, .4), (0, 0))
    return m.out((2.4, 3800, -7), (7, 1000), 3.6, fade=.6)


@_s
def lance_choir(m, r):
    """Federation, five ports: five notes of one low organ chord start one after the other and burn together."""
    n = N(3.4)
    for i, f in enumerate((55, 82.4, 110, 164.8, 246.9)):
        k = n - N(i * .11); m.add(hum(r, k, f, 7, .8) * env(k, .05, 1.8, .9), (1 - i * .5, 1 - i * .5), i * .11, (i - 2) * .3)
    e = env(n, .5, 1.6, 1.0); m.add(jet(r, n, 1300, .3, 1.0) * e, (-16, -9)); m.add(sub(r, 1.6, 30, .5), (1, 0))
    return m.out((3.4, 5000, -5), (8, 1100), 3.9, fade=.6)


@_s
def lance_no_heat(m, r):
    """Xenoform lance: heat leaves without a sound of fire. A chord slides down out of the room and takes the warmth with it."""
    n = N(3.2); f = 2 ** -curve(n, (0, 0), (.25, .1), (2.8, 1.7)); e = env(n, .03, .9, 2.2)
    m.add(tones(r, n, [(230 * w * f, w ** -.9) for w in WRONG[:7]], .006, 5, .9) * e, (0, 1))
    m.add(air(r, n, 2600 * f + 60, .7) * e, (-13, -3)); m.add(sub(r, 2.0, 24, .8, .3, .3), (3, 1))
    return m.alien((3.6, 5000, -5), 3600, 3.8, .7)


def _s(f):
    return sound('plasma', 'Plasma weapon', 'weapons', (-13, -11))(f)


@_s
def plasma_drive(m, r):
    """Union, own fire (bed): the drive turned forward. A torn, heavy flame at arm's length that never lets go."""
    n = N(4.2); w = 1 + .16 * smooth_noise(n, 6, r)
    m.add(jet(r, n, 210 * w, .5, 1.5), (-2, 1)); m.add(jet(r, n, 1500 * w, .45, .9), (None, -8))
    m.add(lo(wide(n, r, .3), 75, 3), (3, 1)); m.add(hum(r, n, 47, 6, .8, .01), (0, -4))
    return m.out((1.8, 4500, -10), (7, 1000), 4.2, fade=.12)


@_s
def plasma_ball(m, r):
    """Spacers, five wrecks: coils let go with a deep clap and a ball of burning gas rolls away, lower and lower."""
    m.add(blow(r, m.ab(38, 90), 4, 1.8, 1.0, m.ab(1200, 4200), .4, 500), (1, 1)); m.add(sub(r, 2.4, 36, .7, .8), (3, 1))
    n = N(2.8); e = fall(n, .8, .05); f = curve(n, (0, 1700), (.4, 800), (2.8, 110))
    m.add(jet(r, n, f, .4, 1.1) * e * beat(n, curve(n, (0, 19), (2.8, 6)), .4, 1), (-12, 2), .03, .3)
    return m.out((2.6, 3600, -6), (7, 900), 3.4, fade=.6)


@_s
def plasma_ports(m, r):
    """Federation, nine ports: nine soft heavy bursts run along the side and join into one long roll."""
    for i in range(9):
        a = 1 - abs(i - 4) * .07; m.add(blast(r, 1.1, 2600, 90, .16, .28, .2, 2.5, attack=.03) * a, (-6, 0), i * .115)
        m.add(st(sub(r, .9, 38 - i, .25, .3) * a, -.8 + i * .2), (0, -5), i * .115)
    n = N(2.6); m.add(jet(r, n, 380, .3, 1.5) * env(n, .5, .7, 1.3), (-3, -2))
    return m.out((3.2, 3600, -6), (9, 900), 3.4, fade=.7)


def _s(f):
    return sound('particle-beam', 'Particle beam', 'weapons', (-20, -18))(f)


@_s
def beam_nausea(m, r):
    """No blow (bed). The room is the same, but a low pressure sits in the ear, and two notes turn slowly against each other."""
    n = N(4.4)
    m.add(tones(r, n, [(43, 1), (45.3, 1), (86.7, .4), (91.2, .4)], .004, 2), (2, 0))
    m.add(tones(r, n, [(1870, .5), (1874.5, .5), (2803, .3)], .0004) * beat(n, .9, .5, 1), (-17, -11))
    m.add(air(r, n, 150, .5) * beat(n, 1.3, .4, 1), (-6, -5))
    return m.out((2.6, 3000, -10), (9, 2400), 4.4, fade=.15)


@_s
def beam_water(m, r):
    """Through the pond hall: the water takes the beam. One soft dull breath, then the whole hall sings one glassy note."""
    n = N(3.8); e = fall(n, 1.4, .25)
    m.add(air(r, n, curve(n, (0, 900), (.6, 180), (3.8, 90)), .7) * fall(n, .7, .06), (0, 0))
    m.add(tones(r, n, [(311, 1), (467, .6), (838, .4), (1245, .25)], .002, 2, .8) * e, (-5, -2)); m.add(sub(r, 2.4, 27, .9, .1, .3), (1, -2))
    return m.out((3.2, 4200, -4), (4, 1600), 4.0, fade=.9)


def _s(f):
    return sound('pulse-antenna', 'Pulse that stops machines', 'weapons', (-14, -12))(f)


@_s
def pulse_stop(m, r):
    """Union: a round deep thud with no edge, and all machines in the ship run down together into silence."""
    m.add(sub(r, 2.0, 30, .6, .5, .15), (3, 2)); n = N(3.2); e = curve(n, (0, 1), (.1, 1), (2.6, 0), (3.2, 0)) ** 1.5
    f = curve(n, (0, 1), (.15, .97), (2.6, .28)); m.add(hum(r, n, 120 * f, 8, .7) * e, (0, 0)); m.add(hum(r, n, 311 * f ** 1.3, 5, .9) * e ** 1.6, (-9, -5))
    m.add(air(r, n, 1800 * f, .8) * e ** 2, (-16, -7))
    return m.out((2.0, 4000, -8), (5, 1300), 3.4, fade=.4)


@_s
def pulse_wave(m, r):
    """Jovians: a wide wave comes from the front, passes through you, and behind it nothing hums any more."""
    n = N(3.4); e = np.exp(-((T(n) - .8) / .34) ** 2)
    m.add(air(r, n, curve(n, (0, 160), (.8, 1300), (1.8, 120)), .9) * e, (-3, 2))
    m.add(tones(r, n, [(35, 1), (52, .7), (71, .4)], .004) * np.exp(-((T(n) - .9) / .5) ** 2), (3, 2))
    m.add(hum(r, n, 100, 9, .7) * curve(n, (0, 0), (.05, .8), (.8, 1), (.95, 0), (3.4, 0)), (-3, -6))
    m.add(tones(r, n, [(2093, 1), (2101, .7)], .0005) * np.exp(-((T(n) - 1.5) / .5) ** 2), (None, -19))
    return m.out((3.4, 4000, -5), (8, 1000), 3.6, fade=.8)


@_s
def pulse_choke(m, r):
    """NMB: three falling notes, each lower: the systems are called by name and switched off."""
    for i, f in enumerate((233, 175, 117)):
        n = N(.9); m.add(hum(r, n, f * curve(n, (0, 1), (.1, 1), (.7, .45)), 7, .8) * env(n, .015, .12, .6), (1, 1), i * .42)
        m.add(sub(r, .7, 44 - 6 * i, .16, .2), (0, -2), i * .42)
    return m.out((1.6, 4000, -9), (4, 1300), 2.3, fade=.4)


def _s(f):
    return sound('gravity-charge', 'Gravity weapon charging', 'weapons', (-17, -14))(f)


@_s
def gcharge_well(m, r):
    """NMB projector: everything in the room leans forward. Notes fall and get louder, and the space around them closes."""
    n = N(4.6); u = T(n) / 4.6; e = u ** 1.6 * curve(n, (0, 1), (4.45, 1), (4.6, 0))
    m.add(tones(r, n, [(58 * w * 2 ** (-u * .9), w ** -.7) for w in (1, 1.5, 2.02, 3.03, 4.1, 6.2)], .006) * e, (1, 0))
    m.add(air(r, n, 2400 * (1 - u) ** 1.5 + 90, .7) * e, (-10, -4)); m.add(lo(wide(n, r, .2), 60, 3) * e ** 2, (2, 0))
    return m.alien((3.0, 3500, -7), 2600, 4.6, .1)


@_s
def gcharge_crown(m, r):
    """Federation Crown: a slow choir of machines gives its power away, voice after voice, to one note below hearing."""
    n = N(4.8)
    for i, f in enumerate((392, 294, 220, 147, 98)):
        m.add(hum(r, n, f, 5, 1.0, .004) * curve(n, (0, .3), (.4 + i * .7, 1), (1.1 + i * .7, .05), (4.8, 0)), (-5, -3))
    m.add(tones(r, n, [(33, 1), (49.5, .6), (66, .3)], .004) * (T(n) / 4.8) ** 1.4 * curve(n, (0, 1), (4.6, 1), (4.8, 0)), (3, 3))
    return m.alien((4.0, 4000, -5), 3000, 4.8, .15)


@_s
def gcharge_bone(m, r):
    """Perdition's Reach: tissue round an old engine takes the load. The pulse gets faster, and everything pulls tight."""
    n = N(4.2); u = T(n) / 4.2; e = curve(n, (0, .15), (4, 1), (4.2, 0)); m.add(sinew(r, n, u ** 1.4, 26) * e, (0, 1))
    y = np.zeros((2, n)); t = .1
    while t < 4.0:
        q = lo(st(sub(r, .4, 46, .1, .25)), 130); i = N(t); k = min(q.shape[1], n - i); y[:, i:i + k] += (q * np.minimum(1, T(q.shape[1]) / .03))[:, :k]; t += .9 * (1 - t / 6.5)
    m.add(y * e, (2, 1)); m.add(tones(r, n, [(39 * (1 + u), 1), (55 * (1 + u), .6)], .01) * e * u, (1, 0))
    return m.out((2.4, 2600, -8), (6, 900), 4.2, fade=.12)


def _s(f):
    return sound('gravity-fire', 'Gravity weapon fires', 'weapons', (-13, -11))(f)


@_s
def gfire_drop(m, r):
    """NMB projector: all sound is cut, one tenth of a second of nothing, and then the floor drops three octaves."""
    k = N(.5); m.add(air(r, k, curve(k, (0, 200), (.5, 3000)), .8) * (T(k) / .5) ** 2, (-8, -2), 0, 0, True)
    n = N(3.0); f = 24 + 170 * np.exp(-T(n) / .16)
    m.add(tones(r, n, [(f, 1), (f * 1.5, .6), (f * 2.02, .4), (f * 3.1, .2)], .004) * fall(n, 1.0, .006), (4, 4), .6)
    m.add(blast(r, 1.8, 1600, 60, .2, .5, .3, 3, attack=.01), (-8, 0), .6)
    return m.alien((4.0, 3000, -5), 2400, 3.9, .9)


@_s
def gfire_bell_back(m, r):
    """A blow played from its end: the echo comes first, grows, and ends in the blow itself. Then the room is empty."""
    q = N(.5); x = conv(blow(r, 44, 5, 2.0, 1.6, 3000, .3, 700), np.exp(-T(q) / .2) * r.standard_normal((2, q)))[:, :N(1.7)][:, ::-1]
    m.add(x, (0, 1), 0, 0, True); m.add(sub(r, 2.4, 26, 1.0, 1.0, .1), (4, 3), 1.7); m.add(crack(r, 6, 900), (-9, 0), 1.7)
    return m.alien((3.0, 3000, -9), 2600, 3.9, .9)


@_s
def gfire_xeno(m, r):
    """Xenoforms: no shot. The silence bends and is drawn in from all sides, and it does not come out again."""
    n = N(3.4); u = np.minimum(T(n) / 2.55, 1); e = curve(n, (0, 0), (2.5, 1), (2.62, 0), (3.4, 0)) ** 1.6
    m.add(tones(r, n, [(36 * w * (1 + 1.1 * u ** 2), w ** -.8) for w in WRONG[:8]], .008, 5, .9) * e, (0, 1))
    m.add(air(r, n, curve(n, (0, 120), (2.6, 1700)), .8) * e, (-6, -1)); m.add(sub(r, 1.6, 22, .7, .1, .3), (3, 1), 2.6)
    return m.alien((4.4, 4000, -4), 3000, 4.4, .9)


def _s(f):
    return sound('gravity-pull', 'A hull that is pulled (bed)', 'weapons', (-17, -14))(f)


@_s
def pull_frames(m, r):
    """The hull is drawn out like wire: long steel frames sing under load and never find rest."""
    n = N(5.0); m.add(groan(r, n, 46 * (1 + .10 * smooth_noise(n, 1.2, r)), plate(r, m.ab(39, 58), 1.4, 1.2, 1.9, 1500, .3, 500)), (0, 0))
    m.add(lo(wide(n, r, .3), 70, 3), (2, 0))
    m.add(tones(r, n, [(f * (1 + .05 * smooth_noise(n, .7, r)), .5) for f in (212, 331, 467)], .004), (-9, -5))
    return m.out((3.0, 3000, -6), (8, 900), 5.0, fade=.2)


@_s
def pull_bent(m, r):
    """Bent space: a wide slow turning. Each note is heard two times, once a little too low and once a little too high."""
    n = N(5.0); w = .06 * np.sin(2 * np.pi * T(n) / 1.25)
    for s, q in ((1, -.7), (-1, .7)):
        m.add(st(tones(r, n, [(f * (1 + s * w), f ** -.5) for f in (55, 82, 164, 247, 493)], .002).mean(axis=0), q), (0, 0))
    m.add(air(r, n, 700 * (1 + 4 * w), .5), (-12, -5)); m.add(lo(wide(n, r, .3), 65, 3), (1, -2))
    return m.alien((3.6, 4000, -6), 2600, 5.0, .2)


@_s
def pull_thread(m, r):
    """Xenoform thread: one very low moving note under the steel. It does not hurry. The steel follows it, tone for tone."""
    n = N(5.0); f = 31 * (1 + .12 * smooth_noise(n, .9, r))
    m.add(tones(r, n, [(f * w, w ** -.7) for w in WRONG[:6]], .006), (1, 1)); m.add(tones(r, n, [(f * 6.98, .6), (f * 10.1, .4), (f * 15.2, .2)], .003), (-7, -4))
    m.add(lo(wide(n, r, .3), 60, 3), (1, -1)); m.add(air(r, n, f * 9, .4), (-8, -5))
    return m.alien((4.6, 3000, -4), 2400, 5.0, .2)


def _s(f):
    return sound('gravity-collapse', 'The hole closes', 'weapons', (-12, -10))(f)


@_s
def collapse_shut(m, r):
    """The hole shuts: a rising wind that is cut off, one flat blow with no echo, and the long fall of what is left."""
    k = N(.9); u = T(k) / .9; m.add(air(r, k, 140 * 14 ** u, .8) * u ** 2, (-7, 0), 0, 0, True)
    m.add(blast(r, 2.6, 5000, 70, .12, .6, .3, 5), (-3, 4), .9); m.add(sub(r, 3.2, 27, 1.1, 1.2, .08), (4, 3), .9)
    m.add(blow(r, m.ab(29, 52), 6, 2.8, 2, m.ab(900, 2600), .4, 400), (1, 0), .9)
    return m.out((4.0, 2600, -5), (10, 800), 4.4, fade=1.1)


@_s
def collapse_silence(m, r):
    """The other way round: a huge blow first, then the sound itself is drawn back into one point and is gone."""
    m.add(sub(r, 2.4, 30, .8, 1.0), (4, 2)); m.add(blast(r, 1.6, 7000, 90, .1, .5, .3, 5), (-5, 3))
    n = N(2.0); u = T(n) / 2; m.add(tones(r, n, [(90 * w * 2 ** (2.4 * u ** 2), w ** -.8) for w in (1, 1.5, 2.3, 3.4)], .004) * u ** 1.5 * (1 - u ** 8), (-3, 0), .7)
    return m.alien((2.6, 3600, -9), 3000, 3.2, .3)


def _s(f):
    return sound('mine', 'Mine', 'weapons', (-14, -11))(f)


@_s
def mine_wake(m, r):
    """Jovian stone wakes: a long sleep ends with one low tone, a stone lid turns away, and a breath of cold gas comes out."""
    n = N(2.4); m.add(tones(r, n, [(73, 1), (110, .4), (146, .3)], .002) * fall(n, .7, .02), (1, 0))
    k = N(1.5); m.add(scrape(r, k, plate(r, 88, .5, .3, 1.5, 1600, .6, 500), 9, 420) * env(k, .3, .7, .4), (-3, -3), .35)
    m.add(blow(r, m.ab(52, 96), 9, 1.2, .5, 1800, .6, 400), (1, 1), 1.85); m.add(air(r, N(1.0), 1700, .8) * fall(N(1.0), .3, .05), (None, -9), 1.9)
    return m.out((2.0, 3600, -9), (5, 1000), 3.0, fade=.5)


@_s
def mine_needles(m, r):
    """The field fires: a hundred needles go through the hull as one tearing stroke from bow to stern."""
    n = N(.85); e = env(n, .05, .45, .35)
    x = shaped(wide(n, r, .8), lambda f, t: G_bp(f, 2600 * np.exp(-t / .7) + 200, 1.1)) * e * beat(n, 47, .3, 1)
    m.add(x, (-9, 3)); m.add(lo(x, 420), (3, 0)); m.add(sub(r, 1.8, 37, .5, .4), (3, 1), .05)
    m.add(blow(r, m.ab(47, 104), 5, 1.8, 1.1, m.ab(1300, 4200), .4, 600), (0, 0), .45)
    return m.out((2.4, 4600, -7), (7, 1100), 2.6, fade=.6)


@_s
def mine_drum(m, r):
    """An old fuel tank: a hollow steel drum bursts, wide and low, and burning gas rolls over the hull."""
    m.add(ring(74 * MEMBRANE, [.9 / (1 + i * .3) for i in range(10)], [1 / (1 + i * .5) for i in range(10)], 1.6), (1, 2))
    m.add(blast(r, 2.6, 4200, 85, .22, .6, .3, 4), (-3, 4)); m.add(sub(r, 2.4, 33, .7), (3, 1))
    n = N(2.0); m.add(jet(r, n, curve(n, (0, 900), (2, 160)), .3, 1.3) * fall(n, .7, .12), (-9, -1), .15)
    return m.out((2.8, 3600, -6), (7, 1000), 3.2, fade=.8)


def _s(f):
    return sound('xenoform-take', 'Xenoforms take a piece', 'weapons', (-15, -12))(f)


@_s
def take_gone(m, r):
    """The sound of a place that is no longer there: a soft inward pull, and the room tone behind it is missing."""
    n = N(1.0); u = T(n); m.add(tones(r, n, [(f * np.exp(-u * 3.2), f ** -.4) for f in (420, 610, 930)], .004) * env(n, .10, .12, .5), (0, 1))
    m.add(air(r, n, 1500 * np.exp(-u * 4) + 80, .6) * env(n, .12, .1, .4), (-4, 1)); m.add(sub(r, 1.8, 23, .6, .8, .2), (4, 2), .2)
    k = N(1.6); m.add(tones(r, k, [(61, 1), (87, .5)], .004) * fall(k, .5, .2), (-2, -5), .35)
    return m.alien((3.4, 3600, -5), 2800, 2.6, .8)


@_s
def take_black_line(m, r):
    """The black line: a thin note, too pure, passes from side to side, and everything that it touched stops sounding."""
    n = N(1.8); e = env(n, .4, .7, .5); q = curve(n, (0, -.9), (1.8, .9))
    m.add(st(tones(r, n, [(1244, .5), (1244.7, .5)], .0003, 2, 0).mean(axis=0) * e, q), (-8, -3)); m.add(tones(r, n, [(41, 1), (62.5, .5)], .002) * e, (2, 2))
    m.add(sub(r, 2.0, 25, .8, .3, .2), (3, 2), 1.15); m.add(air(r, N(1.4), 260, .5) * fall(N(1.4), .4, .02), (-2, 1), 1.15)
    return m.alien((4.2, 5000, -4), 3400, 3.4, .9)


@_s
def take_fold(m, r):
    """It closes round the place: the pressure rises on all sides, steel gives way without a break, and the edge is smooth."""
    n = N(1.6); u = T(n) / 1.6; m.add(groan(r, n, 58 * (1 - .5 * u), plate(r, 61, .7, .5, 1.6, 900, .6, 300), .5) * env(n, .7, .4, .45), (0, 0))
    m.add(tones(r, n, [(57 * w * (1 - .35 * u), w ** -.8) for w in WRONG[:7]], .004) * env(n, .8, .4, .35), (1, 2)); m.add(sub(r, 1.8, 27, .6, .2, .2), (3, 1), 1.1)
    return m.alien((3.0, 3400, -6), 2600, 3.0, .7)


def _s(f):
    return sound('world-impact', 'A rock hits a city', 'weapons', (-12, -10))(f)


@_s
def impact_far(m, r):
    """Seen from space: the light first, then a pressure that has no edge and grows for a full second before it breaks."""
    n = N(4.4); e = curve(n, (0, 0), (.9, .8), (1.0, 1), (4.4, 0)) ** 1.4
    m.add(lo(wide(n, r, .5), 95, 2) * e, (3, 3)); m.add(jet(r, n, curve(n, (0, 90), (1, 520), (4.4, 90)), .3, 1.3) * e, (-5, 1)); m.add(sub(r, 3.4, 22, 1.4, .5, .2), (4, 2), .95)
    return m.out((5.0, 1800, -3), (12, 600), 5.0, fade=1.3)


@_s
def impact_city(m, r):
    """In the city: one blow, and then the floors go, one after the other, each deeper than the last."""
    m.add(blast(r, 1.8, 5000, 70, .14, .5, .3, 5), (-3, 3)); m.add(sub(r, 2.4, 31, .8), (4, 2))
    for i in range(4):
        m.add(blow(r, m.ab(34, 60) * .88 ** i, 14, 1.8, .9, 1400, .5, 300), (1 - i, 0 - i), .55 + i * .5); m.add(sub(r, 1.2, 33 - 3 * i, .4), (0 - i, -2 - i), .55 + i * .5)
    return m.out((4.2, 2200, -5), (10, 800), 4.6, fade=1.2)


@_s
def impact_crust(m, r):
    """The ground itself: a groan of stone under all hearing that rises, holds, and settles (also for a distant roll)."""
    n = N(4.6); e = env(n, 1.0, 1.6, 2.0); m.add(groan(r, n, 27 * (1 + .2 * smooth_noise(n, 1.4, r)), plate(r, 34, 1.6, 1.0, 1.4, 700, .5, 250), .9) * e, (2, 2)); m.add(lo(wide(n, r, .5), 120, 2) * e, (0, 1))
    return m.out((4.6, 1500, -4), (12, 600), 4.9, fade=1.0)


# ================================================================ defenses
def _s(f):
    return sound('flak-battery', 'Flak battery (bed)', 'defenses', (-18, -16))(f)


def flak_shot(r, f, top, tau=.09, up=.010):
    n = N(.8); y = st(np.sin(2 * np.pi * np.cumsum(f * (1 + .9 * np.exp(-T(n) / .02))) / SR) * fall(n, tau, .006))
    return norm(y) + .55 * norm(shaped(wide(n, r, .4), lambda q, t: G_lp(q, 90 + top * np.exp(-t / .035), 1.6)) * fall(n, tau * .8, up))


@_s
def flak_four(m, r):
    """Four guns that share one slow rhythm: broad soft pushes from bow to stern that flow into each other."""
    for i in range(12):
        m.add(st((flak_shot(r, (52, 46, 56, 49)[i % 4], m.ab(420, 1100), .17, .045)).mean(axis=0), (i % 4 - 1.5) * .4), (0, 0), i / 3)
    m.add(lo(wide(N(4.2), r, .5), 220, 2), (-8, -9)); return m.out((1.4, 3000, -10), (6, 900), 4.2, fade=.12)


@_s
def flak_heavy(m, r):
    """Two large guns take turns, two rounds a second: a deep one and a deeper one, with a bark of gas on top."""
    for i in range(8):
        m.add(flak_shot(r, (47, 39)[i % 2], m.ab(420, 2000), .19), (1, 1), i / 2)
    m.add(lo(wide(N(4.2), r, .4), 160, 2), (-10, -11)); return m.out((2.0, 2800, -8), (7, 900), 4.2, fade=.12)


@_s
def flak_saw(m, r):
    """One fast gun: sixty rounds a second are no longer rounds, they are one brown, smooth, tearing note."""
    n = N(4.0); b = beat(n, 61 * (1 + .01 * smooth_noise(n, 4, r)), .3, 1); top = m.ab(450, 1900)
    m.add(shaped(wide(n, r, .4), lambda f, t: G_lp(f, top, 1.4)) * b, (0, 0)); m.add(hum(r, n, 61, 6, .7, .006), (2, -1)); return m.out((1.3, 3600, -11), (5, 1000), 4.0, fade=.12)


def _s(f):
    return sound('intercept', 'A missile is shot down', 'defenses', (-17, -14))(f)


@_s
def intercept_puff(m, r):
    """Far out: a round dull burst with no edge, and its own short echo from the hull."""
    m.add(blast(r, 1.2, 1300, 100, .12, .16, .2, 3, attack=.004), (-2, 1)); m.add(sub(r, 1.2, 46, .28), (2, 0)); return m.out((2.0, 2600, -7), (6, 900), 1.9, fade=.5)


@_s
def intercept_near(m, r):
    """Near: a hard burst, then the fuel burns off in one long soft breath."""
    m.add(crack(r, 5, 1500), (None, 0)); m.add(blast(r, 1.0, 5200, 120, .06, .2, .3, 4), (-4, 2)); m.add(sub(r, 1.2, 41, .3), (2, 0)); n = N(1.6)
    m.add(jet(r, n, curve(n, (0, 1100), (1.6, 240)), .25, 1.2) * fall(n, .45, .06), (-12, -3), .05); return m.out((2.2, 3800, -7), (6, 1000), 2.2, fade=.6)


@_s
def intercept_two(m, r):
    """Two at one time: one left and high, one right and low, less than half a second apart."""
    for t, f, q in ((0, 58, -.6), (.42, 34, .6)):
        m.add(blast(r, 1.2, m.ab(30, 75) * (f - 20), 100, .08, .3, .2, 3.5, attack=.002), (-2, 1), t); m.add(st(sub(r, 1.2, f, .3), q), (2, 0), t)
    return m.out((2.4, 3200, -7), (6, 950), 2.2, fade=.6)


def _s(f):
    return sound('sand-screen', 'Sand screen', 'defenses', (-18, -15))(f)


@_s
def sand_throw(m, r):
    """A cloud is thrown out: a deep cough of gas, then a wide fine hiss that spreads and thins until it is only air."""
    m.add(sub(r, 1.0, 43, .2), (2, 0)); m.add(blast(r, .7, 1800, 130, .1, .16, .2, 2.5, attack=.006), (0, 1)); n = N(2.6)
    m.add(air(r, n, curve(n, (0, 1200), (2.6, 4200)), 1.0, .9) * fall(n, .8, .12), (-12, 0), .06); return m.out((1.6, 6500, -10), (5, 1000), 2.9, fade=.7)


@_s
def sand_drag(m, r):
    """A ship goes through it: sand on armour from bow to stern, one long smooth stroke like a hand over cloth."""
    n = N(2.4); e = env(n, .5, .8, 1.0); m.add(air(r, n, curve(n, (0, 1500), (1.2, 2600), (2.4, 900)), .9, .8) * e, (-9, 0))
    m.add(air(r, n, 260, .8) * e, (2, -3)); return m.out((1.2, 6000, -12), (5, 1100), 2.5, fade=.4)


@_s
def sand_beam(m, r):
    """A beam burns in the cloud: the hiss gets a hot soft note that sinks as the sand turns to glass."""
    n = N(2.8); e = env(n, .25, 1.3, 1.1); f = curve(n, (0, 620), (2.8, 350))
    m.add(air(r, n, f * 3, .5) * e, (-10, 0)); m.add(tones(r, n, [(f, 1), (f * 1.5, .5), (f * 2.01, .3)], .01, 9) * e, (-3, -2)); m.add(lo(wide(n, r, .3), 130, 2) * e, (0, -3)); return m.out((1.8, 5000, -9), (5, 1000), 2.9, fade=.5)


def _s(f):
    return sound('decoys', 'Decoys', 'defenses', (-17, -15))(f)


@_s
def decoy_foil(m, r):
    """A foil ship fills with air: one slow stretch of cloth from slack to tight."""
    n = N(2.4); u = T(n) / 2.4; m.add(air(r, n, 220 + 900 * u ** 2, .6) * env(n, .5, 1.1, .7) * beat(n, 7 + 6 * u, .3, 1), (-2, 1)); m.add(tones(r, n, [(60 + 34 * u, 1), (121 + 66 * u, .5)], .01) * u ** 2 * (1 - u ** 12), (1, -1)); return m.out((1.4, 4500, -10), (4, 1100), 2.5, fade=.35)


@_s
def decoy_flares(m, r):
    """Three flares leave the hull, each one a soft thump and a bright breath that falls behind."""
    for i in range(3):
        n = N(1.3); m.add(sub(r, .7, 52 - 4 * i, .14, .3), (2, -1), i * .32); m.add(jet(r, n, curve(n, (0, 2600), (1.3, 700)), .25, .9) * fall(n, .35, .03), (-13, 1), i * .32)
    return m.out((1.6, 5500, -9), (5, 1000), 2.2, fade=.5)


@_s
def decoy_ghost(m, r):
    """A false echo: your own drive note, played back from a place where nobody is, a little out of tune."""
    n = N(2.6); e = env(n, .4, 1.3, .9)
    m.add(st(hum(r, n, 82, 7, .9).mean(axis=0) * e, -.5), (0, 0)); m.add(st(hum(r, n, 82 * 1.028, 7, .9).mean(axis=0) * e, .8), (-2, -1), .17); m.add(air(r, n, 900, .4) * e, (-14, -10)); return m.out((2.8, 3600, -6), (5, 1000), 2.9, fade=.5)


def _s(f):
    return sound('scale-close', 'Scale shield closes', 'defenses', (-16, -13))(f)


@_s
def scales_xeno(m, r):
    """Xenoform scales: a thousand black mirrors turn as one. A dark wind crosses the hull and ends in one shut note."""
    n = N(1.7); u = T(n) / 1.7; m.add(shaped(wide(n, r, .9), lambda f, t: G_bp(f, 500 + 2600 * np.minimum(t / 1.4, 1) ** 2, .7)) * env(n, .9, .35, .3) * beat(n, 24 + 40 * u, .4, 1), (-8, 1))
    m.add(tones(r, n, [(70 * w, w ** -1) for w in WRONG[:5]], .003) * u ** 2, (0, -1)); m.add(tones(r, N(1.6), [(105 * w, w ** -.9) for w in WRONG[:6]], .002) * fall(N(1.6), .5, .004), (2, 2), 1.45); m.add(sub(r, 1.2, 33, .3), (1, 0), 1.45)
    return m.alien((3.0, 5000, -6), 3200, 3.0, .7)


@_s
def scales_machine(m, r):
    """NMB tile wall: rails run, a motor note rises in three exact steps, and one solid lock closes the wall."""
    n = N(1.5); f = 92 * 2 ** (np.floor(np.minimum(T(n) / .45, 2.99)) * 5 / 12); f = lo(f - f[0], 25) + f[0]
    m.add(hum(r, n, f, 9, .8) * env(n, .08, 1.2, .15), (0, -1)); m.add(air(r, n, f * 9, .5) * env(n, .1, 1.1, .2), (-14, -7))
    m.add(blow(r, m.ab(58, 128), 4, 1.2, .5, m.ab(1500, 4200), .5, 700), (2, 3), 1.42); m.add(sub(r, .9, 45, .2), (2, -1), 1.42); return m.out((1.3, 4600, -11), (4, 1300), 2.4, fade=.4)


@_s
def scales_bone(m, r):
    """Perdition's Reach: tendons draw bone plates over the hull, late and heavy, and they shut with a dead sound."""
    n = N(1.6); m.add(sinew(r, n, curve(n, (0, .1), (1.2, 1), (1.55, .6)), 34) * env(n, .3, .95, .3), (0, 1)); m.add(air(r, n, 380, .6) * env(n, .4, .8, .3), (-6, -4))
    m.add(blow(r, m.ab(61, 92), 11, .7, .22, 1200, .7, 260), (3, 4), 1.55); m.add(sub(r, .9, 40, .2), (2, 0), 1.55); return m.out((1.5, 2800, -10), (5, 900), 2.5, fade=.4)


def _s(f):
    return sound('scale-hit', 'Scale shield is hit', 'defenses', (-14, -11))(f)


@_s
def scalehit_glass(m, r):
    """Xenoform scales take a round: a dark glass gong, one note only, and it closes over the wound at once."""
    n = N(2.2); m.add(tones(r, n, [(118 * w, w ** -.8) for w in WRONG], .001, 2, .8) * fall(n, .5, .002), (0, 2)); m.add(crack(r, 4, 2600), (None, 0)); m.add(sub(r, 1.4, 36, .4), (3, 1))
    k = N(.9); m.add(air(r, k, curve(k, (0, 2600), (.9, 300)), .6) * env(k, .1, .2, .5), (-13, -4), .12); return m.alien((2.6, 5500, -7), 3400, 2.6, .7)


@_s
def scalehit_tile(m, r):
    """NMB tile: one tile stops one round. A dry ceramic break and a short thick thud, and nothing after it."""
    n = N(.22); m.add(shaped(wide(n, r, .5), lambda f, t: G_bp(f, 2300 * np.exp(-t / .08) + 300, .9)) * fall(n, .045, .001), (-10, 2)); m.add(blow(r, m.ab(66, 170), 2.4, .8, .22, m.ab(1500, 5200), .4, 900), (2, 2)); m.add(sub(r, .9, 48, .18), (3, 0)); return m.out((1.1, 5000, -12), (5, 1300), 1.3, fade=.4)


@_s
def scalehit_bone(m, r):
    """Bone plate: it bends before it breaks. One thick dull break, with the weight of the round behind it."""
    k = N(.42); m.add(groan(r, k, curve(k, (0, 46), (.4, 118)), plate(r, 97, .4, .3, 1.5, 1400, .5, 450), .8) * env(k, .3, .08, .04), (0, 0)); n = N(.5); m.add(shaped(wide(n, r, .5), lambda f, t: G_bp(f, 900 * np.exp(-t / .16) + 160, .8)) * fall(n, .12, .006), (-3, 3), .38); m.add(blow(r, m.ab(54, 88), 8, .9, .3, 1500, .6, 300), (2, 1), .38); m.add(sub(r, 1.2, 39, .32), (3, 1), .38); return m.out((1.6, 3000, -9), (6, 900), 1.8, fade=.5)


def _s(f):
    return sound('scale-fail', 'Scale shield fails', 'defenses', (-14, -11))(f)


@_s
def scalefail_gap(m, r):
    """A gap that stays: the wall gives with one deep crack, and through the gap comes the wind of space."""
    m.add(blow(r, m.ab(43, 87), 5, 1.6, .7, m.ab(1200, 3800), .4, 500), (2, 2)); m.add(sub(r, 1.6, 36, .4), (3, 1)); n = N(2.4)
    m.add(air(r, n, curve(n, (0, 1800), (2.4, 420)), .5) * env(n, .3, .7, 1.4), (-8, 0), .1); return m.out((2.0, 4000, -8), (6, 1000), 2.7, fade=.8)


@_s
def scalefail_fold(m, r):
    """The plates let go together, in one sliding fall from high to low, like a curtain of slate."""
    n = N(1.8); f = 3200 * np.exp(-T(n) / .55) + 130; m.add(shaped(wide(n, r, .9), lambda q, t: G_bp(q, 3200 * np.exp(-t / .55) + 130, 1.0)) * env(n, .06, .5, 1.2), (-7, 3)); m.add(tones(r, n, [(f * .12 + 30, 1), (f * .2 + 41, .5)], .01) * env(n, .05, .8, .9), (2, 0)); m.add(sub(r, 1.8, 30, .5), (2, 2), 1.0)
    return m.out((2.8, 4600, -6), (7, 1000), 3.0, fade=.8)


@_s
def scalefail_mute(m, r):
    """Xenoform scales die: a wrong chord that was always there, under everything, stops. You hear it only when it is gone."""
    n = N(1.6); m.add(tones(r, n, [(88 * w, w ** -.6) for w in WRONG], .004, 6, .9) * curve(n, (0, 0), (.3, .8), (1.4, 1), (1.46, 0), (1.6, 0)) * beat(n, 11, .3, 1), (0, 1)); m.add(sub(r, 2.0, 27, .7), (3, 2), 1.42); m.add(blast(r, 1.2, 2400, 90, .12, .25, .2, 3, attack=.01), (-5, 1), 1.42)
    return m.alien((3.4, 4600, -5), 3000, 3.2, .9)


def _s(f):
    return sound('shield-overload', 'Shield overload', 'defenses', (-14, -11))(f)


@_s
def overload_break(m, r):
    """The field note climbs, splits in two, and tears. Then the mains hum of the ship is all that is left."""
    n = N(1.5); u = T(n) / 1.5; f = 110 * 2 ** (1.6 * u ** 1.5); m.add(tones(r, n, [(f * k * (1 + s * .003 * u), k ** -.7) for k in (1, 2, 3, 5) for s in (-1, 1)], .002) * (.25 + .75 * u) * (1 - u ** 20), (0, 0))
    m.add(blast(r, 1.6, 7600, 130, .07, .35, .3, 5), (-6, 3), 1.45); m.add(sub(r, 1.8, 37, .5), (3, 1), 1.45); k = N(1.8); m.add(hum(r, k, 50, 5, .9) * fall(k, .9, .05), (-6, -9), 1.5); return m.out((2.4, 5000, -7), (5, 1300), 3.5, fade=.7)


@_s
def overload_drown(m, r):
    """Too much: the field swallows hit after hit until it can only roar, and the roar falls through the floor."""
    n = N(3.0); f = curve(n, (0, 170), (1.6, 760), (3, 90)); e = curve(n, (0, .2), (1.6, 1), (3, 0)); m.add(jet(r, n, f, .35, .9) * e, (-3, 2)); m.add(hum(r, n, f * .25, 6, .8, .012) * e, (1, -1)); m.add(sub(r, 2.0, 27, .8, .5), (3, 2), 1.6); return m.out((2.6, 3600, -7), (6, 1000), 3.6, fade=.8)


@_s
def overload_arc(m, r):
    """The emitter burns: a thick electric arc, sixty cycles, holds for one second and lets go with a soft clap."""
    n = N(1.5); b = beat(n, 120, .8, 1.2); m.add(shaped(wide(n, r, .3), lambda f, t: G_bp(f, 1700, 1.2)) * b * env(n, .03, 1.2, .2), (-9, 1)); m.add(np.tanh(3 * hum(r, n, 60, 7, .7)) * env(n, .03, 1.2, .2), (1, 0)); m.add(blast(r, 1.2, 3000, 100, .08, .25, .2, 3, attack=.005), (-2, 2), 1.38); m.add(sub(r, 1.2, 42, .3), (2, 0), 1.38); return m.out((1.8, 5000, -9), (4, 1200), 2.7, fade=.6)


def _s(f):
    return sound('shield-return', 'Shield comes back', 'defenses', (-17, -14))(f)


@_s
def return_dome(m, r):
    """The field closes over you: from the edge to the top, a warm chord opens, and the outside gets quiet."""
    n = N(2.4)
    for i, f in enumerate((73.4, 110, 146.8, 220, 329.6)):
        k = n - N(i * .16); m.add(hum(r, k, f, 5, 1.2) * env(k, .35, .8, 1.0), (0 - i, 0 - i), i * .16)
    m.add(air(r, n, curve(n, (0, 3400), (1.6, 260)), .7) * env(n, .5, .6, 1.0), (-12, -4)); m.add(sub(r, 1.0, 40, .25), (0, -1), 1.0); return m.out((2.4, 4600, -7), (4, 1300), 2.8, fade=.7)


@_s
def return_catch(m, r):
    """The generator tries once, misses, tries again and holds."""
    for t, d, a in ((0, .42, -3), (.62, 1.7, 0)):
        n = N(d); f = 58 + 42 * np.minimum(T(n) / .3, 1); m.add(hum(r, n, f, 9, .7) * env(n, .12, d * .35, d * .5), (a, a), t); m.add(air(r, n, f * 10, .7) * env(n, .12, d * .3, d * .5), (a - 14, a - 6), t)
    m.add(sub(r, 1.0, 44, .25), (2, 1), .9); return m.out((1.6, 4600, -10), (4, 1300), 2.5, fade=.5)


@_s
def return_breath(m, r):
    """One slow breath in, held: the pressure comes back and the ship stands straight again."""
    n = N(2.5); e = curve(n, (0, 0), (1.3, 1), (1.6, .7), (2.5, 0)); m.add(air(r, n, curve(n, (0, 180), (1.3, 950), (2.5, 500)), .7) * e, (-4, 1)); m.add(tones(r, n, [(49, 1), (73.5, .7), (98, .5), (196, .2)], .003) * e, (2, 0)); return m.out((2.2, 4000, -8), (5, 1000), 2.8, fade=.5)


def _s(f):
    return sound('shield-overcharge', 'Shield overcharged', 'defenses', (-17, -14))(f)


@_s
def over_hard(m, r):
    """More power than it was made for: the note gets hard and bright, and it pushes on the walls of the room."""
    n = N(2.6); u = T(n) / 2.6; m.add(np.tanh((1 + 4 * u) * hum(r, n, 73.4 * 2 ** (u * 7 / 12), 7, .8)) * env(n, .2, 2.0, .35), (0, 0)); m.add(air(r, n, 1200 + 2400 * u, .6) * u * env(n, .2, 2, .35), (-13, -4)); m.add(tones(r, n, [(36.7, 1)], .002) * u, (2, 1)); return m.out((1.8, 5000, -9), (4, 1400), 2.8, fade=.35)


@_s
def over_full(m, r):
    """The store is full: slow waves of heat run round the shield, faster each time, until they join."""
    n = N(2.8); u = T(n) / 2.8; m.add(jet(r, n, 420 + 300 * u, .25, .8) * beat(n, 1.4 + 4 * u ** 2, .7 - .5 * u, 1) * env(n, .2, 2.2, .35), (-3, 1)); m.add(hum(r, n, 55 * (1 + .5 * u), 6, .8) * env(n, .3, 2.1, .35), (1, -1)); return m.out((2.2, 4000, -8), (5, 1100), 3.0, fade=.4)


@_s
def over_glass(m, r):
    """The shield becomes so hard that it rings: a clear high chord over a very deep one, with nothing between them."""
    n = N(2.8); e = env(n, .5, 1.2, 1.0); m.add(tones(r, n, [(880, 1), (1318, .6), (1760, .3), (2217, .2)], .001, 2, .9) * e, (-6, -1)); m.add(tones(r, n, [(41, 1), (55, .8), (82, .4)], .002) * e, (2, 2)); return m.out((3.0, 6500, -5), (3, 2200), 3.1, fade=.6)


# ================================================================ boarding
def _s(f):
    return sound('tether-hit', 'Tether takes hold', 'boarding', (-15, -12))(f)


@_s
def tether_harpoon(m, r):
    """Union: a harpoon and its line. The shot, the line that runs out as one rising note, and the head that goes in deep."""
    m.add(sub(r, .9, 46, .2), (2, 0)); m.add(blast(r, .5, 3600, 150, .05, .1, .2, 3), (-6, 1)); n = N(.75); m.add(air(r, n, curve(n, (0, 500), (.75, 1900)), .4) * env(n, .1, .5, .12), (-9, -2), .05)
    m.add(blow(r, m.ab(45, 88), 6, 1.6, .8, m.ab(1200, 3600), .4, 500), (3, 3), .8); m.add(sub(r, 1.2, 38, .3), (2, 0), .8); return m.out((1.8, 4000, -9), (6, 1000), 2.5, fade=.6)


@_s
def tether_net(m, r):
    """Federation: a brass net opens. A hundred wires unfold in one wide soft stroke and pull straight to one bright chord."""
    n = N(1.6); m.add(shaped(wide(n, r, .9), lambda f, t: G_bp(f, 400 + 1500 * np.minimum(t / 1.2, 1), .8)) * env(n, .5, .6, .4), (-7, 0))
    k = N(2.0); m.add(tones(r, k, [(f, f ** -.4) for f in (147, 220, 294, 441, 587, 882)], .002, 2, .9) * fall(k, .6, .05), (0, 1), .95); m.add(sub(r, 1.0, 42, .22), (2, 0), .98); return m.out((2.4, 5000, -7), (5, 1200), 3.0, fade=.7)


@_s
def tether_hook(m, r):
    """Perdition's Reach: a bone hook goes in, thick tissue closes round the wound, and a slow pulse starts in your own hull."""
    m.add(blow(r, m.ab(41, 74), 9, 1.2, .4, 1400, .6, 300), (3, 3)); m.add(sub(r, 1.2, 36, .3), (3, 1)); n = N(3.0)
    m.add(sinew(r, n, curve(n, (0, .1), (.5, .3), (1.6, .9), (2.4, .7), (3, .4)), 30) * env(n, .4, 1.9, .6), (-1, 1), .25); m.add(heart(r, n, 1.15), (1, 1), .7)
    return m.out((1.8, 2600, -9), (5, 900), 3.8, fade=.7)


def _s(f):
    return sound('tether-strain', 'Tether under load (bed)', 'boarding', (-18, -15))(f)


@_s
def strain_line(m, r):
    """Union line: a steel rope as thick as an arm holds a ship. One low note that bends with every pull."""
    n = N(4.6); f = 52 * (1 + .09 * smooth_noise(n, 1.1, r)); m.add(tones(r, n, [(f * k, k ** -.9) for k in range(1, 9)], .002), (1, 0)); m.add(groan(r, n, f * .5, plate(r, 49, .9, .7, 1.7, 1000, .5, 350), .6), (-3, -3)); return m.out((2.0, 3000, -9), (7, 950), 4.6, fade=.2)


@_s
def strain_wires(m, r):
    """Federation net: many wires share the load; a cluster of thin notes slides, each on its own, over a dark hull."""
    n = N(4.6); m.add(tones(r, n, [(f * (1 + .045 * smooth_noise(n, .8, r)), .6) for f in (173, 211, 262, 329, 401, 523)], .001, 3, .9), (-3, 0)); m.add(tones(r, n, [(44, 1), (66, .5)], .01), (2, 0)); m.add(air(r, n, 900, .5), (None, -13)); return m.out((2.6, 4600, -7), (6, 1200), 4.6, fade=.2)


@_s
def strain_tendon(m, r):
    """Perdition's Reach: hull and tendon creak together. The tendon shortens, waits for one slow pulse, and shortens again."""
    n = N(4.8); u = .55 + .45 * np.sin(2 * np.pi * T(n) / 1.2) * .9; m.add(sinew(r, n, u, 24), (1, 1)); m.add(groan(r, n, 38 + 10 * u, plate(r, m.ab(37, 54), 1.2, .8, 1.7, 900, .5, 300), .6) * (.5 + u / 2), (0, -2)); m.add(heart(r, n, 1.2), (0, 0))
    return m.out((2.0, 2400, -9), (6, 850), 4.8, fade=.2)


def _s(f):
    return sound('tether-cut', 'Tether is cut', 'boarding', (-15, -12))(f)


@_s
def cut_line(m, r):
    """Union line parts: one deep release, the free end goes away as a falling breath, and the ship swings loose."""
    m.add(blow(r, m.ab(47, 96), 3, 1.6, .9, m.ab(1300, 4600), .3, 600), (2, 3)); m.add(sub(r, 1.6, 35, .45, 1), (3, 1)); n = N(1.2); m.add(air(r, n, curve(n, (0, 1800), (1.2, 240)), .5) * fall(n, .35, .03), (-10, 0)); return m.out((2.2, 4200, -7), (6, 1050), 2.4, fade=.7)


@_s
def cut_net(m, r):
    """Net lets go: the wire chord loses its tension and slides down an octave while it fades."""
    n = N(2.2); f = 2 ** -curve(n, (0, 0), (.1, .05), (2, 1.1)); m.add(tones(r, n, [(q * f, q ** -.4) for q in (147, 220, 294, 441, 587)], .003, 3, .9) * fall(n, .7, .004), (0, 1)); m.add(sub(r, 1.2, 40, .3), (2, 1)); m.add(blast(r, .6, 3600, 140, .05, .12, .2, 3), (-7, 0)); return m.out((2.4, 4600, -7), (5, 1200), 2.6, fade=.7)


@_s
def cut_tendon(m, r):
    """Perdition's Reach: the tendon tears from the outside in, thick and slow, then it parts, draws back, and the pulse stops."""
    n = N(.95); m.add(sinew(r, n, curve(n, (0, .6), (.95, 1.3)), 40) * env(n, .12, .75, .06), (0, 2)); m.add(shaped(wide(n, r, .4), lambda f, t: G_bp(f, 480, .7)) * curve(n, (0, .1), (.95, 1)) * beat(n, 17, .4, 1), (-5, 0))
    m.add(sub(r, 1.4, 37, .35, .7), (3, 2), .92); k = N(1.3); m.add(air(r, k, curve(k, (0, 520), (1.3, 130)), .5) * fall(k, .3, .02), (-3, 1), .92); m.add(heart(r, N(.6), 9, 40), (0, 0), 1.9)
    return m.out((1.8, 2600, -9), (5, 900), 2.8, fade=.5)


def _s(f):
    return sound('boarding-ram', 'Ram goes through the hull', 'boarding', (-12, -10))(f)


@_s
def ram_union(m, r):
    """Union ram: 18 g of brakes, then armour gives way in one long bend. The whole deck jumps and stays where it is."""
    n = N(.5); m.add(jet(r, n, 420, .3, 1.2) * env(n, .3, .16, .04), (-8, 0)); m.add(blow(r, m.ab(31, 62), 8, 2.6, 1.6, m.ab(1200, 3600), .35, 450), (3, 4), .48); m.add(sub(r, 2.2, 31, .6), (4, 2), .48)
    k = N(1.3); m.add(groan(r, k, curve(k, (0, 95), (1.3, 28)), plate(r, m.ab(44, 71), .9, .6, 1.6, 1600, .4, 500), .9) * env(k, .02, .5, .75), (0, 1), .55); return m.out((2.4, 3600, -7), (7, 1050), 3.4, fade=.8)


@_s
def ram_line(m, r):
    """Federation, ten at one second: a row of heavy blows from bow to stern that is almost one single blow."""
    for i in range(5):
        m.add(blow(r, m.ab(40, 82) * (1 - .05 * i), 6, 1.6, .8, m.ab(1200, 3400), .4, 500), (2, 2), i * .13); m.add(st(sub(r, 1.2, 39 - 2 * i, .35), -.8 + .4 * i), (2, 0), i * .13)
    m.add(blast(r, 1.6, 3600, 90, .12, .35, .2, 3), (-8, 1), .3); return m.out((2.8, 3400, -6), (8, 1000), 2.9, fade=.8)


@_s
def ram_room(m, r):
    """In the room next to it: the wall itself is the loudspeaker. Paint, plate and air move at one time, then your ears ring."""
    m.add(blast(r, 1.4, m.ab(1400, 6500), 100, .08, .25, .2, 5), (0, 3)); m.add(blow(r, m.ab(52, 112), 4, 1.6, .7, m.ab(1500, 5200), .3, 700), (3, 3)); m.add(sub(r, 1.8, 37, .5), (4, 2)); n = N(2.4)
    m.add(tones(r, n, [(2637, 1), (2637.6, .5)], .0002) * env(n, .5, .4, 1.4), (-24, -20), .2); return m.out((.9, 4000, -10), (3, 2800), 2.9, fade=.7)


def _s(f):
    return sound('silent-seal', 'A seal closes on the hull', 'boarding', (-21, -18))(f)


@_s
def seal_lip(m, r):
    """Jovian seal: something soft and very large lies down on the hull. Only the room tone changes."""
    n = N(3.0); m.add(lo(wide(n, r, .3), 140, 2) * env(n, 1.0, .5, 1.4), (2, 1)); m.add(air(r, n, curve(n, (0, 900), (1.6, 240), (3, 180)), .5) * env(n, .9, .6, 1.4), (-6, -2)); m.add(sub(r, 1.6, 30, .5, .1, .3), (1, 0), 1.3); return m.out((1.4, 3600, -11), (3, 1400), 3.2, fade=.5)


@_s
def seal_air(m, r):
    """The air changes: the hiss of the vents gets a little lower, then a little sweeter, and then you do not mind."""
    n = N(3.6); m.add(air(r, n, curve(n, (0, 1400), (3, 620)), .8) * env(n, .5, 2.2, .8), (-3, 0)); m.add(tones(r, n, [(98, .6), (147, .5), (196, .3), (247, .25)], .002) * curve(n, (0, 0), (2.4, 1), (3.6, 0)), (-2, -3)); return m.out((1.8, 5000, -10), (2, 2200), 3.7, fade=.5)


@_s
def seal_count(m, r):
    """Xenoforms: it lies on the hull and presses, waits, and presses again, each time one step further along."""
    for i in range(4):
        m.add(st(sub(r, 1.0, 33 + 2 * i, .28, .12, .25), -.6 + .4 * i), (3, 2), i * .82); n = N(.8); m.add(tones(r, n, [(74 * w * (1 + .03 * i), w ** -1.1) for w in WRONG[:4]], .003) * env(n, .2, .1, .45), (-4, -2), i * .82)
    return m.alien((2.8, 2800, -7), 2000, 3.8, .6)


def _s(f):
    return sound('hull-cutter', 'A machine cuts the hull (bed)', 'boarding', (-19, -16))(f)


@_s
def cutter_torch(m, r):
    """Federation pods: a plasma torch, close to the plate. A hard blue flame note over a plate that hums."""
    n = N(4.2); w = 1 + .05 * smooth_noise(n, 5, r); m.add(jet(r, n, 1900 * w, .2, .5), (-14, 0)); m.add(hum(r, n, 118 * w, 7, .7), (-1, -3)); m.add(groan(r, n, 59, plate(r, 83, .8, .5, 1.5, 1300, .5, 500), .4), (1, -4)); return m.out((1.2, 5500, -11), (4, 1300), 4.2, fade=.15)


@_s
def cutter_exact(m, r):
    """NMB: one exact circle in one minute. The saw keeps one speed; only the load on the motor moves up and down."""
    n = N(4.4); b = beat(n, .7, .35, 1); m.add(hum(r, n, 87 * (1.02 - .03 * b), 10, .6, .001) * b, (0, 0)); m.add(air(r, n, 2900, .3) * b, (-17, -8)); m.add(lo(wide(n, r, .3), 150, 2), (-6, -9)); return m.out((1.1, 6000, -12), (3, 1500), 4.4, fade=.15)


@_s
def cutter_bone(m, r):
    """Perdition's Reach: bone works through plate the way a root works through a wall. Slow strokes, heavy, patient."""
    n = N(4.8); b = .25 + .75 * np.maximum(0, np.sin(2 * np.pi * T(n) / 1.2)) ** 1.2; m.add(groan(r, n, 44 + 30 * b, plate(r, m.ab(58, 97), .5, .25, 1.5, 1300, .6, 350), 1.1) * b, (1, 1)); m.add(sinew(r, n, b, 28), (-2, -2)); return m.out((1.4, 2600, -10), (4, 950), 4.8, fade=.2)


def _s(f):
    return sound('bone-spear', 'Spear of bone', 'boarding', (-13, -11))(f)


@_s
def spear_through(m, r):
    """It goes through three decks: three dull blows that get closer, and the last one is in your room."""
    for i, (t, a) in enumerate(((0, -6), (.30, -3), (.54, 1))):
        m.add(blow(r, m.ab(42, 71) + 9 * i, 10 - 2 * i, 1.4, .45, 700 + 700 * i, .6, 320), (a + 2, a + 2), t); m.add(sub(r, 1.2, 37, .3), (a + 2, a), t)
    n = N(1.6); m.add(sinew(r, n, curve(n, (0, 1), (1.6, .2)), 27) * env(n, .1, .5, .9), (-4, -3), .62); return m.out((1.6, 2600, -9), (5, 1100), 2.7, fade=.6)


@_s
def spear_root(m, r):
    """It does not stop when it is in. It opens inside the wall, and the plates around it are pressed apart, slowly."""
    m.add(blow(r, m.ab(38, 66), 10, 1.6, .5, 1400, .6, 300), (3, 3)); m.add(sub(r, 1.6, 34, .4), (3, 1)); n = N(2.4); m.add(groan(r, n, curve(n, (0, 34), (1.7, 71), (2.4, 60)), plate(r, m.ab(47, 80), .9, .5, 1.6, 1200, .5, 350), .9) * env(n, .5, 1.1, .7), (0, 1), .35); m.add(heart(r, n, 1.3), (0, -1), .5); return m.out((1.8, 2600, -8), (5, 950), 3.2, fade=.6)


@_s
def spear_breath(m, r):
    """The hole that it made breathes: the blow, and then air that goes out past bone in one long low note."""
    m.add(blow(r, m.ab(44, 78), 8, 1.2, .4, 1700, .5, 350), (3, 3)); m.add(sub(r, 1.4, 38, .35), (3, 1)); n = N(2.6); e = env(n, .15, 1.0, 1.4); m.add(air(r, n, curve(n, (0, 340), (2.6, 190)), .25) * e, (-1, 1), .1); m.add(air(r, n, 1100, .8) * e, (-14, -6), .1); return m.out((2.2, 3400, -7), (4, 1200), 3.0, fade=.7)


def _s(f):
    return sound('hatch-blown', 'Hatch', 'boarding', (-13, -11))(f)


@_s
def hatch_charge(m, r):
    """A charge on the hinges: a hard flat blow in a small room, the door goes down in one piece, and the smoke breathes."""
    m.add(crack(r, 5, 1800), (-8, 3)); m.add(blast(r, .9, 6000, 140, .05, .14, .2, 5), (-2, 3)); m.add(sub(r, 1.2, 43, .28), (3, 1)); m.add(blow(r, m.ab(58, 104), 12, 1.0, .35, 1300, .6, 350), (2, 1), .55); m.add(sub(r, .8, 40, .16), (2, -1), .55); n = N(1.6); m.add(air(r, n, 480, .9) * env(n, .3, .2, 1.0), (-9, -7), .3); return m.out((1.0, 3600, -9), (3, 1500), 2.3, fade=.5)


@_s
def hatch_wheel(m, r):
    """Opened by hand from outside: a wheel turns, heavy grease and steel, three long pulls, and the bolts draw back as one."""
    for i in range(3):
        n = N(.62); m.add(groan(r, n, 98 + 20 * i, plate(r, 168, .4, .25, 1.5, 2200, .4, 900), .5) * env(n, .2, .15, .25), (-1, -1), i * .66)
    m.add(blow(r, m.ab(62, 124), 7, 1.2, .5, m.ab(1400, 2800), .5, 600), (3, 3), 2.0); m.add(sub(r, .9, 44, .18), (1, -1), 2.0); return m.out((1.3, 3600, -10), (3, 1500), 3.1, fade=.5)


@_s
def hatch_air(m, r):
    """The room on the other side has more air: the hatch opens, and the pressure throws it wide with one long breath out."""
    m.add(blow(r, m.ab(50, 92), 7, 1.4, .6, m.ab(1300, 3200), .4, 500), (2, 2)); m.add(sub(r, 1.6, 34, .45), (3, 1)); n = N(2.6); m.add(jet(r, n, curve(n, (0, 900), (.5, 620), (2.6, 200)), .25, 1.3) * fall(n, .8, .04), (-3, 2)); return m.out((1.8, 4000, -8), (4, 1200), 2.9, fade=.7)


def _s(f):
    return sound('boots-inside', 'Boots inside the ship', 'boarding', (-19, -17))(f)


@_s
def boots_deck(m, r):
    """A squad on the deck above you: steps in time, heavy, soft-soled, going from left to right over your head."""
    for i in range(7):
        m.add(st(blow(r, m.ab(61, 84) + 5 * (i % 2), 14, .6, .17, m.ab(700, 1300), .7, 260).mean(axis=0), -.7 + i * .23), (1, 1), i * .46); m.add(sub(r, .4, 50, .07, .2), (0, -3), i * .46)
    return m.out((1.0, 2400, -9), (4, 800), 3.6, fade=.4)


@_s
def boots_fight(m, r):
    """Two rooms away: three dull shots behind doors, one body of sound each, and then nobody shoots."""
    for t, f in ((0, 74), (.62, 68), (1.75, 61)):
        m.add(blast(r, .7, m.ab(420, 900), 110, .05, .10, .15, 3, attack=.004), (2, 2), t); m.add(sub(r, .6, f, .10, .4), (1, 0), t)
    m.add(lo(wide(N(3.0), r, .4), 120, 2) * env(N(3.0), .3, 2.0, .7), (-12, -12)); return m.out((1.8, 1600, -5), (6, 600), 3.0, fade=.5)


@_s
def boots_magnet(m, r):
    """One step on the outer hull in a suit: the magnet takes hold, and you hear your own breath stop."""
    m.add(blow(r, m.ab(70, 108), 9, .9, .3, m.ab(1200, 1900), .6, 400), (2, 2)); m.add(sub(r, .6, 47, .10, .2), (1, 0)); n = N(1.1); m.add(air(r, n, curve(n, (0, 700), (1.1, 420)), .6) * env(n, .3, .1, .5), (-12, -11), .1); return m.out((.7, 2600, -12), (2, 1300), 1.4, fade=.4)


# ================================================================ world
def _s(f):
    return sound('reactor-cold', 'Reactor goes cold', 'world', (-17, -15))(f)


@_s
def cold_slow(m, r):
    """The heart of the ship slows down: a note that you never noticed sinks for four seconds and is not there."""
    n = N(4.2); f = curve(n, (0, 96), (.5, 94), (4, 21)); e = curve(n, (0, 0), (.1, 1), (1, 1), (4.1, 0)) ** 1.2; m.add(hum(r, n, f, 8, .8, .004) * e, (1, 1)); m.add(air(r, n, f * 11 + 60, .7) * e, (-9, -6)); return m.out((2.4, 3400, -8), (6, 1000), 4.3, fade=.5)


@_s
def cold_valve(m, r):
    """The shutdown valve falls: one deep stop, then steam goes out through a tall pipe and gets thin."""
    m.add(blow(r, m.ab(43, 79), 10, 1.8, .8, m.ab(1100, 2200), .5, 400), (3, 3)); m.add(sub(r, 1.4, 36, .35), (3, 1)); n = N(3.0); m.add(air(r, n, curve(n, (0, 1300), (3, 380)), .5) * fall(n, .9, .15), (-7, 1), .1); m.add(hum(r, n, curve(n, (0, 88), (3, 40)), 5, 1) * fall(n, .8, .05), (0, -3)); return m.out((2.8, 3800, -7), (5, 1100), 3.4, fade=.8)


@_s
def cold_frost(m, r):
    """Xenoform cold: heat leaves the hull all at once. Steel draws together with one very long quiet note that gets higher."""
    n = N(3.8); u = T(n) / 3.8; e = env(n, .5, 1.4, 1.8); m.add(tones(r, n, [(f * (1 + .35 * u), f ** -.4) for f in (131, 197, 312, 498, 791)], .003, 3, .9) * e, (0, 0)); m.add(air(r, n, 3800 - 1800 * u, .6, .9) * e, (-19, -8)); m.add(sub(r, 2.2, 25, .8, .1, .3), (1, 0)); return m.alien((3.8, 6500, -5), 3400, 4.2, .9)


def _s(f):
    return sound('power-failure', 'Power fails', 'world', (-15, -13))(f)


@_s
def power_down(m, r):
    """Main breaker: one heavy contact opens, and all fans, pumps and lamps fall down through their notes together."""
    m.add(blow(r, m.ab(57, 118), 5, 1.0, .4, m.ab(1500, 3600), .5, 600), (2, 2)); m.add(sub(r, .9, 46, .18), (2, 0)); n = N(2.8); f = curve(n, (0, 1), (2.6, .16)); e = curve(n, (0, 0), (.01, 1), (2.7, 0)) ** 1.3
    for q, a in ((60, 0), (143, -3), (229, -7)):
        m.add(hum(r, n, q * f ** r.uniform(.8, 1.3), 6, .9) * e, (a, a - 1), .02)
    m.add(air(r, n, 1600 * f, .8) * e, (-13, -7), .02); return m.out((1.8, 4000, -9), (4, 1200), 3.0, fade=.5)


@_s
def power_deck(m, r):
    """Deck after deck: four soft heavy contacts go away from you, and with each one the hum gets thinner."""
    for i in range(4):
        m.add(st(blow(r, m.ab(66, 110) - 6 * i, 8, .9, .35, 1600 - 250 * i, .5, 450).mean(axis=0), -.2 + .25 * i), (2 - 2 * i, 2 - 2 * i), i * .42)
    n = N(2.4); m.add(hum(r, n, 60, 9, .7) * lo(np.maximum(0, 1 - np.ceil(T(n) / .42) * .24), 12), (0, -1)); m.add(air(r, n, 900, .8) * lo(np.maximum(0, 1 - np.ceil(T(n) / .42) * .24), 12), (-9, -7)); return m.out((2.4, 3000, -7), (6, 1000), 2.7, fade=.6)


@_s
def power_flicker(m, r):
    """It fights: the hum drops, comes back two times, weaker, and then it lies down."""
    n = N(3.0); g = curve(n, (0, 1), (.15, .25), (.45, .85), (.7, .2), (1.15, .6), (1.5, .3), (2.8, 0), (3, 0)); m.add(hum(r, n, 45 + 55 * g, 9, .7) * g, (1, 1)); m.add(air(r, n, 300 + 1500 * g, .8) * g, (-9, -5)); m.add(sub(r, .9, 42, .2), (1, 0), .1); m.add(sub(r, 1.1, 34, .3), (1, 0), 1.45); return m.out((1.6, 3800, -10), (4, 1200), 3.1, fade=.5)


def _s(f):
    return sound('emergency-power', 'Emergency power', 'world', (-17, -15))(f)


@_s
def emergency_red(m, r):
    """Batteries take over: one contact closes, a thin note stands in the dark, and one slow fan begins to turn."""
    m.add(blow(r, m.ab(64, 126), 6, .8, .3, 2200, .5, 600), (2, 2)); n = N(2.8); e = env(n, .5, 1.6, .6); m.add(hum(r, n, 100, 5, 1.1) * e, (0, -1), .1); m.add(air(r, n, 520, .8) * e * beat(n, curve(n, (0, .8), (2.8, 3.4)), .55, 1), (-3, -1), .1); return m.out((1.4, 3800, -10), (3, 1300), 3.0, fade=.4)


@_s
def emergency_crank(m, r):
    """By hand: two people pull a flywheel up to speed, stroke by stroke, until it runs on its own."""
    n = N(3.2); f = curve(n, (0, 18), (.5, 34), (.8, 32), (1.3, 50), (1.6, 48), (2.1, 68), (3.2, 82)); m.add(hum(r, n, f, 9, .7, .006) * env(n, .3, 2.4, .4), (1, 1)); m.add(air(r, n, f * 12, .7) * env(n, .4, 2.3, .4), (-9, -5)); return m.out((1.5, 3400, -10), (4, 1200), 3.3, fade=.4)


@_s
def emergency_return(m, r):
    """The systems come back in order: a low note, a fifth above it, the octave, and then the air moves again."""
    for i, f in enumerate((55, 82.4, 110, 220)):
        n = N(2.6 - i * .4); m.add(hum(r, n, f, 5, 1.1) * env(n, .18, 1.4 - i * .3, .8), (1 - 2 * i, 0 - 2 * i), i * .4)
    n = N(1.8); m.add(air(r, n, curve(n, (0, 200), (1, 900), (1.8, 800)), .8) * env(n, .6, .5, .7), (-8, -4), 1.0); m.add(sub(r, .8, 44, .16), (1, 0)); return m.out((1.8, 4200, -9), (4, 1200), 3.0, fade=.5)


def _s(f):
    return sound('hull-bend', 'Hull bends', 'world', (-16, -13))(f)


@_s
def bend_tide(m, r):
    """Tide: a planet pulls on one end of the ship. The keel gives a slow groan, up and down again, and holds."""
    n = N(4.0); u = np.sin(np.pi * T(n) / 4); m.add(groan(r, n, 27 + 24 * u, plate(r, m.ab(33, 52), 1.6, 1.2, 1.8, 1100, .4, 350), .7) * u, (2, 2)); m.add(lo(wide(n, r, .3), 80, 3) * u, (1, -1)); return m.out((3.0, 2400, -6), (9, 800), 4.3, fade=.7)


@_s
def bend_yield(m, r):
    """It bends and it does not come back: a rising note of load, one deep give, and a lower note afterwards."""
    n = N(1.8); m.add(tones(r, n, [(f * (1 + .3 * T(n) / 1.8), f ** -.4) for f in (68, 103, 171, 263)], .006) * curve(n, (0, .1), (1.7, 1), (1.8, 0)), (0, 0)); m.add(blow(r, m.ab(30, 55), 12, 2.4, 1.5, m.ab(900, 1900), .4, 350), (3, 3), 1.72); m.add(sub(r, 1.8, 30, .5), (3, 1), 1.72); k = N(1.8); m.add(tones(r, k, [(48, 1), (77, .6), (121, .3)], .006) * fall(k, .7, .05), (0, -2), 1.75); return m.out((2.8, 2800, -7), (8, 900), 3.7, fade=.8)


@_s
def bend_long(m, r):
    """Heard from the far end: the bend travels the length of the ship and arrives soft, as one long moving bow stroke."""
    n = N(3.6); f = curve(n, (0, 74), (1.4, 51), (3.6, 39)); x = tones(r, n, [(f * k, k ** -.8 * (1 + .4 * smooth_noise(n, 3, r))) for k in range(1, 8)], .01, 6); m.add(x * env(n, .8, 1.2, 1.4), (1, 1)); m.add(air(r, n, 210, .5) * env(n, .8, 1.2, 1.4), (-4, -4)); return m.out((3.6, 2000, -4), (14, 700), 4.0, fade=.8)


def _s(f):
    return sound('ship-collision', 'Two hulls meet', 'world', (-12, -10))(f)


@_s
def collide_slow(m, r):
    """Slow and unstoppable: bow meets side. The blow is low and wide, and the steel goes on giving way long after it."""
    m.add(blow(r, m.ab(27, 49), 16, 3.2, 1.8, m.ab(900, 2400), .4, 350), (3, 3)); m.add(sub(r, 2.8, 27, .9), (4, 2)); m.add(blast(r, 1.8, 2600, 80, .2, .5, .3, 3, attack=.01), (-8, 0)); n = N(3.2); m.add(groan(r, n, curve(n, (0, 83), (3.2, 66)), plate(r, m.ab(39, 61), 1.2, .9, 1.7, 1600, .4, 450), 1.0) * fall(n, 1.2, .1), (1, 2), .1); return m.out((3.6, 2800, -5), (10, 900), 4.3, fade=1.0)


@_s
def collide_glance(m, r):
    """Side along side: two hulls lean on each other and pass. One pressure from bow to stern, no blow at all."""
    n = N(3.4); e = env(n, .7, 1.2, 1.4); m.add(groan(r, n, 62 * (1 + .12 * smooth_noise(n, 2, r)), plate(r, m.ab(48, 77), .9, .7, 1.8, 1800, .4, 600), 1.2) * e, (1, 1)); m.add(air(r, n, curve(n, (0, 500), (1.6, 1100), (3.4, 400)), .7) * e, (-12, -3)); m.add(lo(wide(n, r, .4), 80, 3) * e, (3, 1)); return m.out((2.8, 3000, -6), (8, 950), 3.8, fade=.8)


@_s
def collide_debris(m, r):
    """A wreck part hits: one dead mass against a living hull. It does not bounce; it leans, turns and goes away."""
    m.add(blow(r, m.ab(73, 118), 6, 1.4, .5, m.ab(1500, 3000), .35, 700), (4, 4)); m.add(sub(r, 1.6, 40, .3), (3, 1)); n = N(1.4); m.add(groan(r, n, curve(n, (0, 52), (1.4, 33)), plate(r, 66, .6, .4, 1.6, 1000, .5, 350), .6) * env(n, .15, .3, .9), (-3, -2), .15); return m.out((2.2, 2800, -7), (7, 950), 2.5, fade=.7)


def _s(f):
    return sound('docking-clamp', 'Docking clamps', 'world', (-16, -13))(f)


@_s
def clamp_close(m, r):
    """The clamp closes: hydraulics press with one falling note, and two tonnes of jaw come to rest in one deep contact."""
    n = N(.9); m.add(hum(r, n, curve(n, (0, 131), (.85, 84)), 7, .9) * env(n, .12, .6, .12), (-2, -4)); m.add(air(r, n, 700, .6) * env(n, .12, .6, .12), (-12, -9)); m.add(blow(r, m.ab(49, 91), 8, 1.8, .8, m.ab(1200, 2800), .45, 480), (3, 3), .84); m.add(sub(r, 1.2, 39, .28), (3, 1), .84); return m.out((2.0, 3200, -8), (6, 1050), 2.6, fade=.6)


@_s
def clamp_open(m, r):
    """The clamp lets go: a deep release under your feet, a breath of gas, and the ship weighs nothing."""
    m.add(blow(r, m.ab(55, 97), 6, 1.4, .6, m.ab(1200, 2800), .45, 500), (2, 3)); m.add(sub(r, 1.4, 42, .3, 1.0, .1), (3, 1)); n = N(1.6); m.add(air(r, n, curve(n, (0, 1200), (1.6, 500)), .7) * fall(n, .4, .06), (-10, -2), .06); return m.out((1.8, 3800, -8), (5, 1100), 2.1, fade=.6)


@_s
def clamp_pod(m, r):
    """A pod goes: one hard push of compressed air behind a door, and a small engine that is far away very soon."""
    m.add(sub(r, 1.0, 47, .2), (3, 1)); m.add(blast(r, .7, 2600, 150, .07, .13, .2, 3, attack=.003), (0, 2)); n = N(2.0); m.add(jet(r, n, curve(n, (0, 900), (2, 260)), .25, 1.0) * env(n, .1, .2, 1.6), (-7, -2), .12); return m.out((1.6, 3400, -8), (4, 1100), 2.3, fade=.6)


def _s(f):
    return sound('bay-door', 'Bay door', 'world', (-17, -15))(f)


@_s
def bay_big(m, r):
    """A door as large as a church: motors take the load, it moves without hurry, and it stops with its full weight."""
    n = N(3.0); f = curve(n, (0, 34), (.6, 49), (2.6, 49), (2.95, 30)); m.add(hum(r, n, f, 9, .6, .004) * env(n, .4, 2.2, .3), (1, 0)); m.add(air(r, n, 330, .7) * env(n, .5, 2.0, .4), (-5, -4)); m.add(blow(r, m.ab(35, 62), 14, 2.0, 1.0, m.ab(900, 1800), .5, 380), (3, 3), 2.9); m.add(sub(r, 1.4, 33, .35), (3, 1), 2.9); return m.out((3.0, 2600, -6), (7, 900), 4.2, fade=.9)


@_s
def bay_vacuum(m, r):
    """The air goes first: pumps draw the bay empty, all sound gets thin, and the door opens in silence that you feel."""
    n = N(3.4); f = curve(n, (0, 2400), (2.4, 200)); m.add(air(r, n, f, .8) * curve(n, (0, 0), (.2, 1), (2.4, .15), (3.4, 0)), (-5, 0)); m.add(hum(r, n, curve(n, (0, 146), (2.4, 73)), 5, 1) * curve(n, (0, 0), (.2, 1), (2.6, 0), (3.4, 0)), (-2, -3)); m.add(tones(r, n, [(31, 1), (47, .5)], .004) * curve(n, (0, 0), (2, .3), (2.8, 1), (3.4, .2)), (2, 1)); return m.out((1.8, 3600, -10), (6, 1000), 3.6, fade=.5)


@_s
def bay_hand(m, r):
    """By hand: a big gun or a door is turned with a crank. Four slow strokes, each one ends in the same tooth."""
    for i in range(4):
        n = N(.6); m.add(groan(r, n, curve(n, (0, 44), (.6, 66)), plate(r, 92, .5, .3, 1.6, 1200, .5, 450), .5) * env(n, .2, .2, .18), (0, 0), i * .72); m.add(blow(r, m.ab(96, 142), 5, .6, .2, 1700, .4, 600), (2, 2), i * .72 + .56)
    return m.out((1.6, 2600, -9), (4, 1000), 3.4, fade=.5)


def _s(f):
    return sound('crane-cargo', 'Crane and cargo', 'world', (-17, -15))(f)


@_s
def crane_lift(m, r):
    """The crane takes a container: the rope gets tight, the motor goes deeper under the load, and forty tonnes leave the deck."""
    n = N(3.2); f = curve(n, (0, 118), (.6, 112), (.95, 74), (3, 80)); m.add(hum(r, n, f, 8, .8, .003) * env(n, .15, 2.4, .6), (0, 0)); m.add(tones(r, n, [(curve(n, (0, 90), (.9, 210), (3.2, 204)), 1)], .004) * env(n, .8, 1.6, .7), (-7, -6)); m.add(blow(r, m.ab(52, 89), 12, 1.2, .5, 1400, .6, 350), (1, 1), .95); return m.out((2.2, 3000, -8), (5, 1050), 3.4, fade=.6)


@_s
def crane_set(m, r):
    """A container comes down: the motor slows, a hollow box meets the deck, and its own air sounds inside it."""
    n = N(1.2); m.add(hum(r, n, curve(n, (0, 96), (1.15, 52)), 8, .8) * env(n, .2, .8, .15), (-2, -3)); m.add(ring(67 * np.array([1, 1.42, 1.93, 2.61, 3.4]), [.7, .5, .4, .3, .2], [1, .7, .5, .3, .2], 1.6), (2, 3), 1.12); m.add(blow(r, m.ab(46, 78), 13, 1.4, .5, 1500, .6, 350), (2, 2), 1.12); m.add(sub(r, 1.0, 40, .22), (2, 0), 1.12); return m.out((2.4, 2800, -7), (5, 1000), 2.9, fade=.7)


@_s
def crane_rail(m, r):
    """It drives over your head on its rail: a long rolling weight that comes, is above you, and goes."""
    n = N(3.4); e = np.exp(-((T(n) - 1.6) / .8) ** 2); m.add(st(lo(wide(n, r, .3), 210, 2).mean(axis=0) * e, curve(n, (0, -.8), (3.4, .8))), (2, 1)); m.add(hum(r, n, 71 * (1.03 - .02 * T(n)), 7, .8) * e, (0, -1)); m.add(air(r, n, 640, .5) * e, (-10, -7)); return m.out((2.6, 2800, -7), (5, 1000), 3.5, fade=.6)


def _s(f):
    return sound('gate-idle', 'Precursor Gate waits (bed)', 'world', (-22, -19))(f)


@_s
def gate_wait(m, r):
    """It waits: three very low notes in exact proportion, older than any machine, that never move at all."""
    n = N(6.0); m.add(tones(r, n, [(36, 1), (54, .8), (81, .55), (121.5, .35), (243, .12)], .0004, 1, .8), (1, 0)); m.add(air(r, n, 180, .4), (-9, -8)); return m.alien((5.0, 3600, -3), 1800, 6.0, .3)


@_s
def gate_glass(m, r):
    """A glass bell that was struck before there were people and is still sounding: high, faint, with a slow turn in it."""
    n = N(6.0); m.add(tones(r, n, [(f, a) for f, a in ((432, 1), (433.1, .8), (648, .5), (649.4, .4), (972, .3))], .0002, 1, .9), (-4, -1)); m.add(tones(r, n, [(36, 1), (54, .5)], .001), (2, 0)); return m.alien((5.0, 5200, -3), 2600, 6.0, .3)


@_s
def gate_count(m, r):
    """It counts: a deep note gets a little stronger every second and a half, always the same, and never reaches a number."""
    n = N(6.0); b = beat(n, 2 / 3, .7, 2); m.add(tones(r, n, [(41, 1), (61.5, .7), (92.2, .5), (164, .2)], .001, 1, .8) * b, (2, 1)); m.add(tones(r, n, [(307, .5), (461, .3)], .0006, 1, .9) * (1.2 - b), (-9, -5)); return m.alien((5.0, 3600, -3), 1800, 6.0, .3)


def _s(f):
    return sound('gate-open', 'Precursor Gate opens and shuts', 'world', (-14, -12))(f)


@_s
def gate_opens(m, r):
    """Eight kilometres of black stone part without friction. The chord of the gate unfolds from one note to five."""
    n = N(4.8)
    for i, f in enumerate((36, 54, 81, 121.5, 182.2, 273.4)):
        m.add(tones(r, n, [(f, 1), (f * 2, .25)], .0008, 1, .8) * env(n, .5 + i * .4, 2.0 - i * .2, 1.6), (2 - i, 1 - i * .8))
    m.add(air(r, n, curve(n, (0, 90), (2.6, 900), (4.8, 300)), .7) * env(n, 1.4, 1.2, 2.0), (-9, -2)); m.add(sub(r, 2.4, 26, .9, .1, .3), (2, 1)); return m.alien((5.0, 4600, -3), 2600, 5.2, 1.0)


@_s
def gate_blades(m, r):
    """Blades as long as cities step back, one length after the other: a slow wave of deep soft stops that goes away from you."""
    for i in range(7):
        m.add(sub(r, 1.4, 40 - 1.7 * i, .4, .15, .2), (3 - i * .5, 2 - i * .5), i * .42); k = N(1.6); m.add(tones(r, k, [((54 + 13.5 * i) * q, 1 / q) for q in (1, 1.5, 2.25)], .001, 1, .9) * env(k, .15, .3, 1.0), (-1, -1), i * .42)
    return m.alien((5.0, 3600, -3), 2200, 4.6, 1.0)


@_s
def gate_shuts(m, r):
    """It shuts: the chord folds back into its lowest note, and the last thing is a stop with no weight and no doubt."""
    n = N(3.0); u = T(n) / 3; m.add(tones(r, n, [(36 + (f - 36) * (1 - u ** 2), f ** -.3) for f in (54, 81, 121.5, 182, 273)], .001, 1, .9) * curve(n, (0, 0), (.3, 1), (2.85, .8), (3, 0)), (0, 0)); m.add(sub(r, 2.4, 28, .8, .2, .1), (4, 3), 2.85); m.add(blow(r, 44, 14, 2.0, 1.2, 900, .5, 300), (1, 1), 2.85); return m.alien((4.6, 3000, -4), 2200, 5.0, 1.1)


def _s(f):
    return sound('gate-pass', 'Through the Precursor Gate', 'world', (-13, -11))(f)


@_s
def pass_still(m, r):
    """You go through: everything rises to one clear note, there is a moment with no sound and no time, and you are out."""
    n = N(1.7); u = T(n) / 1.7; m.add(tones(r, n, [(f * 2 ** (u ** 2 * 1.5), f ** -.3) for f in (72, 108, 162, 243)], .001, 2, .9) * u ** 1.5, (0, 0), 0, 0, True); m.add(air(r, n, 200 + 2600 * u ** 2, .7) * u ** 2, (-8, 1), 0, 0, True)
    m.add(sub(r, 2.6, 27, 1.0, 1.2, .12), (4, 3), 1.95); k = N(2.4); m.add(air(r, k, curve(k, (0, 2600), (2.4, 200)), .9) * fall(k, .7, .01), (-8, 2), 1.95); return m.alien((4.4, 4600, -4), 2800, 4.6, 1.2)


@_s
def pass_thread(m, r):
    """The ship becomes a thread of light: your own drive note is drawn out higher and thinner until it snaps to the other side."""
    n = N(1.9); u = T(n) / 1.9; m.add(hum(r, n, 65 * 2 ** (3.2 * u ** 2.2), 5, .9) * (1 - u ** 10) * env(n, .2, 1.6, .1), (0, 1)); m.add(tones(r, n, [(36, 1), (54, .7)], .001) * u, (2, 1)); m.add(blast(r, 1.8, 6000, 90, .1, .4, .2, 4), (-4, 2), 1.86); m.add(sub(r, 2.2, 29, .8), (4, 2), 1.86); return m.alien((4.0, 5000, -4), 3000, 4.0, 1.0)


@_s
def pass_wide(m, r):
    """No blow at all: the room becomes endless for two seconds, a hall without walls, and then it is your cabin again."""
    n = N(3.6); e = np.exp(-((T(n) - 1.6) / .7) ** 2); m.add(tones(r, n, [(f, f ** -.3) for f in (54, 81, 121.5, 182.2, 273.4, 410, 615)], .001, 1, .95) * e, (0, 1)); m.add(air(r, n, 1200, 1.2, .95) * e, (-10, -1)); m.add(lo(wide(n, r, .9), 70, 3) * e, (3, 2)); return m.alien((5.5, 6000, 0), 3000, 4.6, 1.3)


def _s(f):
    return sound('folder-small', 'Folder engine of a small ship', 'world', (-14, -12))(f)


@_s
def folder_small_jump(m, r):
    """A small engine jumps: a quick breath in, the space shuts like a book, and a light warm wave comes back."""
    n = N(.7); u = T(n) / .7; m.add(tones(r, n, [(f * 2 ** (1.4 * u ** 2), f ** -.3) for f in (98, 147, 233)], .003) * u ** 1.6, (-1, -1), 0, 0, True); m.add(air(r, n, 300 + 2400 * u ** 2, .7) * u ** 2, (-9, -1), 0, 0, True); m.add(sub(r, 1.6, 37, .45, 1.4, .06), (4, 3), .7); m.add(blast(r, .8, 6000, 130, .05, .16, .2, 4), (-6, 2), .7); k = N(1.6); m.add(tones(r, k, [(73, 1), (110, .5), (165, .3)], .004) * fall(k, .45, .15), (-1, -2), .75); return m.alien((2.6, 4600, -7), 3000, 2.8, .7)


@_s
def folder_small_stall(m, r):
    """It does not jump: the note climbs, cannot find its place, shakes, and falls down again."""
    n = N(3.0); g = curve(n, (0, 0), (1.5, 1), (1.7, .9), (2.8, -.6)); w = 1 + .05 * np.sin(2 * np.pi * np.cumsum(curve(n, (0, 3), (1.6, 11), (3, 4))) / SR) * curve(n, (0, 0), (1.2, 1), (3, .4)); f = 62 * 2 ** g * w; e = env(n, .5, 1.2, 1.2); m.add(tones(r, n, [(f * k, k ** -.8) for k in (1, 1.5, 2, 3, 4.5)], .003) * e, (1, 1)); m.add(air(r, n, f * 9, .6) * e, (-11, -5)); m.add(sub(r, 1.4, 34, .4), (2, 1), 1.72); return m.alien((2.4, 4000, -8), 2800, 3.3, .6)


@_s
def folder_small_load(m, r):
    """The engine loads: a small bright ring of light runs faster and faster round a dark centre."""
    n = N(2.4); u = T(n) / 2.4; m.add(st(tones(r, n, [(f * 2 ** (.7 * u), f ** -.2) for f in (196, 294, 441)], .002, 3, 0).mean(axis=0) * beat(n, 3 + 16 * u ** 2, .7 - .4 * u, 1), .7 * np.sin(2 * np.pi * np.cumsum(1.5 + 8 * u ** 2) / SR)) * u, (-3, 0)); m.add(tones(r, n, [(49 * 2 ** (.7 * u), 1), (73 * 2 ** (.7 * u), .5)], .003) * u, (2, 0)); return m.alien((2.2, 5000, -8), 3000, 2.5, .12)


def _s(f):
    return sound('folder-large', 'Folder engine of a large ship', 'world', (-12, -10))(f)


@_s
def folder_large_jump(m, r):
    """A capital ship folds: the pressure leaves your ears for one second, then a wall of low sound stands where the ship was."""
    n = N(1.5); u = T(n) / 1.5; m.add(tones(r, n, [(f * 2 ** (-.8 * u), f ** -.4) for f in (55, 82, 131, 208)], .003) * u ** 1.3 * (1 - u ** 14), (1, 0)); m.add(air(r, n, 120 + 1500 * u ** 2, .7) * u ** 2 * (1 - u ** 14), (-7, 0)); m.add(sub(r, 3.4, 23, 1.2, 1.5, .1), (5, 4), 1.55); m.add(blast(r, 2.4, 4600, 65, .14, .6, .3, 5), (-4, 3), 1.55); k = N(2.8); m.add(tones(r, k, [(41, 1), (61.5, .6), (92, .3)], .004) * fall(k, .9, .2), (0, -1), 1.6); return m.alien((4.6, 3000, -4), 2400, 4.8, 1.2)


@_s
def folder_large_arrive(m, r):
    """It arrives: the echo is here before the ship. A dark swell grows out of nothing, and in its middle something has weight."""
    n = N(4.2); e = curve(n, (0, 0), (1.9, 1), (4.2, 0)) ** 1.6; m.add(tones(r, n, [(f, f ** -.4) for f in (31, 46.5, 62, 93, 139.5, 209)], .004, 2, .9) * e, (1, 1)); m.add(air(r, n, curve(n, (0, 90), (1.9, 1200), (4.2, 120)), .8) * e, (-8, 0)); m.add(sub(r, 2.4, 25, .9, .6, .2), (4, 3), 1.85); return m.alien((4.6, 3200, -4), 2200, 4.8, 1.0)


@_s
def folder_large_choir(m, r):
    """Federation state ship: four rings fire one after the other, a cadence of four deep chords, and the last one takes the ship away."""
    for i, f in enumerate((49, 58.3, 65.4, 73.4)):
        k = N(1.5 if i < 3 else 2.8); m.add(tones(r, k, [(f * q, q ** -.8) for q in (1, 1.5, 2, 3, 4)], .002, 2, .9) * fall(k, .4 if i < 3 else .9, .05), (0 + i, i), i * .52); m.add(sub(r, 1.4, f * .6, .4, .4), (1 + i, i), i * .52)
    m.add(blast(r, 1.8, 5200, 80, .12, .45, .3, 4), (-6, 2), 1.56); return m.alien((4.6, 4200, -4), 2600, 4.6, 1.1)


def _s(f):
    return sound('mining-laser', 'Mining laser (bed)', 'world', (-20, -18))(f)


@_s
def mining_seat(m, r):
    """One seat, one laser: a warm steady note behind your back, and stone that starts to answer it."""
    n = N(4.4); m.add(hum(r, n, 98, 6, 1.0, .002), (0, -1)); m.add(tones(r, n, [(392, .4), (588, .25)], .001), (-6, -3)); m.add(air(r, n, 520 + 120 * smooth_noise(n, 2, r), .6), (-7, -4)); return m.out((1.0, 4600, -13), (3, 1500), 4.4, fade=.15)


@_s
def mining_battery(m, r):
    """Union battery: four large lasers with cooling pumps, not quite in tune, so that the hull beats slowly under you."""
    n = N(4.8); m.add(tones(r, n, [(f * k, k ** -.9) for f in (55, 55.6, 56.3, 54.5) for k in (1, 2, 3, 4)], .001), (2, 1)); m.add(air(r, n, 1300, .6), (None, -9)); m.add(lo(wide(n, r, .4), 130, 2), (-2, -5)); return m.out((1.6, 3800, -10), (6, 1100), 4.8, fade=.15)


@_s
def mining_hand(m, r):
    """A cutter in your hands: a rough note that comes up through the gloves and changes when the rock is hard."""
    n = N(4.4); g = 1 + .10 * lo(smooth_noise(n, 2.5, r), 4); m.add(hum(r, n, 71 * g, 9, .6, .008), (1, 0)); m.add(groan(r, n, 35.5 * g, plate(r, 105, .4, .2, 1.5, 1500, .5, 500), .9), (-2, -3)); m.add(air(r, n, 1500 * g, .5), (-16, -9)); return m.out((.7, 4600, -14), (2, 1700), 4.4, fade=.15)


def _s(f):
    return sound('rock-break', 'Rock breaks', 'world', (-13, -11))(f)


@_s
def rock_split(m, r):
    """It gives up: a deep crack goes through the asteroid from one side to the other, and the two halves lean apart."""
    n = N(.5); m.add(shaped(wide(n, r, .6), lambda f, t: G_bp(f, 1500 * np.exp(-t / .12) + 130, 1.0)) * fall(n, .13, .002), (-3, 4)); m.add(sub(r, 2.4, 29, .7, .8, .08), (4, 2)); k = N(2.4); m.add(groan(r, k, curve(k, (0, 47), (2.4, 21)), plate(r, 41, .7, .4, 1.3, 600, .7, 220), 1.1) * env(k, .3, .7, 1.4), (0, 0), .2); return m.out((2.8, 2200, -7), (7, 800), 3.2, fade=.9)


@_s
def rock_load(m, r):
    """Before it breaks: heat works inside the stone; long low complaints that come from deep inside."""
    n = N(3.4); f = 33 + 13 * lo(smooth_noise(n, 1.6, r), 3); m.add(groan(r, n, f, plate(r, 46, .8, .5, 1.3, 700, .7, 240), 1.2) * env(n, .8, 1.3, 1.2), (2, 2)); m.add(lo(wide(n, r, .4), 100, 2) * env(n, .8, 1.3, 1.2), (0, -2)); return m.out((2.4, 1800, -7), (5, 800), 3.6, fade=.6)


@_s
def rock_flower(m, r):
    """Nevenite inside: when the stone opens, a clear violet chord that was locked in it for a billion years gets out."""
    m.add(sub(r, 1.8, 33, .5, .6), (3, 1)); n = N(.4); m.add(shaped(wide(n, r, .5), lambda f, t: G_bp(f, 1100 * np.exp(-t / .1) + 150, .9)) * fall(n, .1, .002), (-4, 2)); k = N(3.2); m.add(tones(r, k, [(f, a) for f, a in ((277, 1), (415, .7), (622, .5), (932, .35), (1398, .2))], .001, 2, .95) * env(k, .5, .7, 1.9), (-3, 0), .1); return m.out((3.2, 5500, -5), (4, 2000), 3.7, fade=.9)


def _s(f):
    return sound('weld', 'Welding', 'world', (-20, -18))(f)


@_s
def weld_seam(m, r):
    """A long seam: a soft blue hiss with a mains note in it, calm, by somebody who has done this for thirty years."""
    n = N(2.8); e = env(n, .12, 2.2, .3); m.add(air(r, n, 2300, .7) * e * beat(n, 100, .5, 1), (-12, 0)); m.add(hum(r, n, 100, 6, .9) * e, (0, -2)); m.add(air(r, n, 300, .6) * e, (-3, -7)); return m.out((1.6, 5000, -10), (3, 1400), 3.0, fade=.4)


@_s
def weld_robot(m, r):
    """Robot welds: three equal strokes, each with a servo that moves to the next place."""
    for i in range(3):
        n = N(.62); m.add(air(r, n, 1800, .6) * env(n, .04, .42, .12) * beat(n, 120, .5, 1), (-10, 0), i * .95); m.add(hum(r, n, 120, 5, .9) * env(n, .04, .42, .12), (0, -3), i * .95); k = N(.32); m.add(hum(r, k, curve(k, (0, 150), (.16, 260), (.32, 170)), 4, 1.1) * env(k, .08, .12, .1), (-5, -6), i * .95 + .62)
    return m.out((1.8, 4600, -9), (3, 1400), 3.0, fade=.4)


@_s
def weld_deep(m, r):
    """Electron beam: thick plates become one plate. Almost only a low press, and at the end the new, larger note of the steel."""
    n = N(2.2); e = env(n, .3, 1.5, .3); m.add(tones(r, n, [(50, 1), (75, .5), (100, .4), (1200, .04)], .002) * e, (2, 1)); m.add(air(r, n, 800, .5) * e, (-8, -5)); k = N(1.8); m.add(tones(r, k, [(62, 1), (93, .6), (171, .4), (257, .2)], .001) * fall(k, .5, .05), (0, 0), 1.9); return m.out((2.0, 3600, -8), (5, 1100), 3.4, fade=.6)


def _s(f):
    return sound('plate-set', 'Plate is set in place', 'world', (-14, -12))(f)


@_s
def plate_home(m, r):
    """Twenty tonnes of armour meet the frame: one full dark contact, exactly parallel, and it is part of the ship."""
    m.add(blow(r, m.ab(39, 68), 11, 2.2, 1.0, m.ab(1100, 2400), .45, 420), (3, 3)); m.add(sub(r, 1.6, 34, .38), (3, 1)); m.add(air(r, N(.5), 420, .8) * fall(N(.5), .08, .01), (-6, -3)); return m.out((2.4, 2800, -7), (6, 1000), 2.5, fade=.7)


@_s
def plate_magnet(m, r):
    """Magnets pull it in: a hum gets louder as the gap closes, then the gap is gone and the hum with it."""
    n = N(1.1); u = T(n) / 1.1; m.add(hum(r, n, 60 + 10 * u, 8, .7) * u ** 2, (0, -1), 0, 0, True); m.add(blow(r, m.ab(46, 83), 8, 1.8, .7, m.ab(1300, 2800), .45, 480), (3, 3), 1.1); m.add(sub(r, 1.2, 38, .28), (3, 1), 1.1); return m.out((1.8, 3200, -8), (5, 1050), 2.8, fade=.6)


@_s
def plate_bolts(m, r):
    """The plate, and then four bolts that a machine drives home, each one a short deep note, each one a little tighter."""
    m.add(blow(r, m.ab(43, 75), 10, 1.4, .6, m.ab(1100, 2300), .5, 400), (3, 3)); m.add(sub(r, 1.2, 36, .28), (2, 0))
    for i in range(4):
        n = N(.34); m.add(hum(r, n, curve(n, (0, 92 + 9 * i), (.3, 62 + 9 * i)), 7, .7) * env(n, .04, .17, .1), (-1, -1), .6 + i * .42)
    return m.out((1.8, 3000, -8), (5, 1050), 2.7, fade=.5)


def _s(f):
    return sound('first-power', 'First power of a new structure', 'world', (-16, -14))(f)


@_s
def first_wake(m, r):
    """The first current: a deep contact, a silence in which everybody listens, and then the whole structure starts to hum."""
    m.add(blow(r, m.ab(50, 94), 7, 1.4, .6, m.ab(1300, 2600), .5, 500), (2, 2)); m.add(sub(r, 1.0, 40, .22), (2, 0)); n = N(3.0)
    for i, f in enumerate((49, 73.5, 98, 147, 196)):
        m.add(hum(r, n, f, 4, 1.2) * env(n, .5 + .3 * i, 1.4 - .2 * i, .9), (1 - i, 0 - i), .7)
    m.add(air(r, n, curve(n, (0, 150), (2, 1100), (3, 900)), .8) * env(n, 1.4, .7, .9), (-10, -5), .7); return m.out((3.0, 3800, -6), (5, 1200), 3.9, fade=.8)


@_s
def first_ring(m, r):
    """A ring starts to turn: one very slow wave, then a second one, and then there is weight under your feet for the first time."""
    n = N(4.0); m.add(lo(wide(n, r, .5), 170, 2) * beat(n, curve(n, (0, .5), (4, 1.6)), .7, 1) * env(n, .8, 2.2, 1.0), (2, 1)); m.add(tones(r, n, [(curve(n, (0, 26), (3.4, 52)), 1), (curve(n, (0, 39), (3.4, 78)), .6), (curve(n, (0, 78), (3.4, 156)), .3)], .003) * env(n, .8, 2.3, .9), (2, 1)); return m.out((3.2, 2600, -6), (7, 900), 4.2, fade=.8)


@_s
def first_lamps(m, r):
    """Section by section the lamps come on: five soft notes that climb, each one further away, and the last one stays."""
    for i, f in enumerate((98, 147, 196, 294, 392)):
        n = N(1.2 if i < 4 else 2.2); m.add(st(hum(r, n, f, 4, 1.3).mean(axis=0) * fall(n, .35 if i < 4 else .8, .03), -.6 + .3 * i), (0 - i, -1 - i * .6), i * .36); m.add(sub(r, .7, 48 - 2 * i, .13, .2), (0 - i, -3 - i), i * .36)
    return m.out((2.8, 4600, -6), (4, 1500), 3.4, fade=.8)


def _s(f):
    return sound('space-fold', 'Space opens and closes', 'world', (-17, -14))(f)


@_s
def fold_in(m, r):
    """A round goes in and does not come out: a short pure swallow of all sound, downward, with a soft edge."""
    n = N(1.3); u = T(n); m.add(tones(r, n, [(f * (1 + 1.6 * np.exp(-u * 4)), f ** -.3) for f in (58, 91, 143, 229)], .003, 3, .9) * env(n, .06, .2, .9), (1, 2)); m.add(air(r, n, 2200 * np.exp(-u * 3) + 90, .6) * env(n, .05, .2, .8), (-8, 0)); m.add(sub(r, 1.4, 27, .4, .2, .15), (2, 1)); return m.alien((3.4, 4200, -5), 2800, 2.2, .8)


@_s
def fold_out(m, r):
    """It comes out at another place: the same sound with its end first, and it stops at its loudest."""
    n = N(1.5); u = T(n) / 1.5; m.add(tones(r, n, [(f * (1 + 1.4 * u ** 3), f ** -.3) for f in (54, 87, 137, 221)], .003, 3, .9) * u ** 2, (0, 1), 0, 0, True); m.add(air(r, n, 100 + 1900 * u ** 3, .6) * u ** 2.5, (-8, 0), 0, 0, True); return m.alien((3.8, 4600, -5), 3000, 2.7, .9)


@_s
def fold_leave(m, r):
    """Something large lets go of the hull and is not there: the pressure that you got used to is lifted off, slowly."""
    n = N(3.0); m.add(lo(wide(n, r, .3), 95, 3) * curve(n, (0, 0), (.6, 1), (2.2, .2), (3, 0)), (3, 2)); m.add(tones(r, n, [(44 * w * 2 ** (.5 * T(n) / 3), w ** -1) for w in WRONG[:6]], .004) * env(n, .7, .6, 1.6), (0, 0)); return m.alien((3.6, 3200, -5), 2000, 3.4, .8)


def _s(f):
    return sound('xenoform-presence', 'Xenoforms are near', 'world', (-20, -17))(f)


@_s
def near_dark(m, r):
    """It is there and it does nothing: a wrong chord under the threshold, and the feeling that the room has one wall less."""
    n = N(4.4); e = env(n, 1.4, 1.4, 1.5); m.add(tones(r, n, [(29 * w * (1 + .02 * smooth_noise(n, .8, r)), w ** -.8) for w in WRONG], .003, 2, .95) * e, (2, 2)); m.add(air(r, n, 240, .4, .9) * e, (-8, -6)); return m.alien((5.0, 3000, -2), 1800, 4.8, 1.0)


@_s
def near_flock(m, r):
    """The flock turns: four hundred bodies, one movement. A wide dark wing goes over the ship and comes back."""
    n = N(3.4); e = .15 + np.exp(-((T(n) - .9) / .4) ** 2) + .8 * np.exp(-((T(n) - 2.3) / .5) ** 2); m.add(shaped(wide(n, r, .95), lambda f, t: G_bp(f, 420 + 500 * np.exp(-((t - .9) / .4) ** 2) + 350 * np.exp(-((t - 2.3) / .5) ** 2), 1.0)) * e * env(n, .2, 2.5, .7), (-2, 1)); m.add(tones(r, n, [(47 * w, w ** -1) for w in WRONG[:4]], .01, 5) * e, (1, -1)); return m.alien((3.6, 4200, -5), 2600, 3.7, .8)


@_s
def near_mend(m, r):
    """It mends: parts find each other again in the dark. Slow low contacts, and each one makes the wrong chord more complete."""
    for i in range(5):
        m.add(sub(r, 1.2, 34 + 2 * i, .3, .15, .2), (2, 1), i * .7); n = N(4.2 - i * .7); m.add(tones(r, n, [(39 * WRONG[i], 1), (78 * WRONG[i], .6), (234 * WRONG[i], .5), (390 * WRONG[i], .2)], .003, 2, .9) * env(n, .25, max(.1, 2.6 - i * .7), 1.1), (-1 - i * .5, -1 - i * .5), i * .7)
    return m.alien((3.8, 3000, -4), 2000, 4.6, .9)


# ================================================================ interface: A = the small speaker of the console, B = the film
def _u(name, title):
    def deco(f):
        return sound(name, title, 'interface', (-22, -20))(f)
    return deco


def key(r, f, dur=.12, soft=.004, parts=((1, 1), (2, .25), (3, .08))):
    """One clean note of a console: round start, no click."""
    n = N(dur * 4); return tones(r, n, [(f * k, a) for k, a in parts], .0003, 2, .15) * fall(n, dur, soft)


def panel(m, dur, fade=.15):
    return m.alien((.9, 5000, -12), 4200, dur, fade)


@_u('ui-select', 'Select')
def ui_select_a(m, r):
    """One short dark note, felt more than heard: a finger on thick glass."""
    m.add(key(r, 330, .035), (0, 0)); m.add(sub(r, .2, 88, .03, .1), (-2, -2)); return panel(m, .3)


@_u('ui-select', 'Select')
def ui_select_b(m, r):
    """A relay in a heavy box: soft, low and exact."""
    m.add(blow(r, 190, 3, .25, .07, 2400, .5, 900), (0, 0)); m.add(key(r, 165, .04), (-3, -3)); return panel(m, .3)


@_u('ui-select', 'Select')
def ui_select_c(m, r):
    """Two quiet notes so close together that they are one with a direction."""
    m.add(key(r, 392, .03), (-1, -1)); m.add(key(r, 523, .045), (0, 0), .035); return panel(m, .35)


@_u('ui-confirm', 'Confirm')
def ui_confirm_a(m, r):
    """A fourth up: the order is taken."""
    m.add(key(r, 294, .09), (0, 0)); m.add(key(r, 392, .16), (0, 0), .11); m.add(sub(r, .3, 73, .06, .1), (-4, -3), .11); return panel(m, .8)


@_u('ui-confirm', 'Confirm')
def ui_confirm_b(m, r):
    """A lock turns and closes: one low contact with a warm note behind it."""
    m.add(blow(r, 120, 5, .4, .12, 1900, .5, 600), (1, 1)); m.add(hum(r, N(.6), 147, 4, 1.4) * fall(N(.6), .14, .02), (-2, -1), .03); return panel(m, .7)


@_u('ui-confirm', 'Confirm')
def ui_confirm_c(m, r):
    """One full note that opens into its own fifth."""
    m.add(key(r, 220, .16, .008), (0, 0)); m.add(key(r, 330, .18, .06), (-3, -2), .05); return panel(m, .9)


@_u('ui-cannot', 'Cannot')
def ui_cannot_a(m, r):
    """The same low note two times: no."""
    for t in (0, .15):
        m.add(key(r, 139, .05, .005, ((1, 1), (2, .5), (3, .3), (5, .1))), (0, 0), t)
    return panel(m, .5)


@_u('ui-cannot', 'Cannot')
def ui_cannot_b(m, r):
    """A handle that does not move: one dull stop with no note in it."""
    m.add(blow(r, 82, 9, .3, .06, 900, .7, 250), (2, 2)); m.add(sub(r, .3, 62, .05, .1), (1, 0)); return panel(m, .4)


@_u('ui-cannot', 'Cannot')
def ui_cannot_c(m, r):
    """A note that starts and is pulled down before it can finish."""
    n = N(.42); m.add(hum(r, n, curve(n, (0, 233), (.35, 147)), 5, 1.1) * env(n, .012, .12, .25), (0, 0)); return panel(m, .55)


@_u('ui-warning', 'Warning')
def ui_warning_a(m, r):
    """Two serious notes, a small second apart, slow enough to think: it says look, it does not scream."""
    for i, f in enumerate((349, 330)):
        n = N(.5); m.add(tones(r, n, [(f * k, k ** -1.1) for k in (1, 2, 3, 4)], .0005, 2, .1) * env(n, .015, .22, .2), (0, 0), i * .34)
    return panel(m, .95)


@_u('ui-warning', 'Warning')
def ui_warning_b(m, r):
    """A deep horn far away in the ship, once, with the corridor behind it."""
    n = N(1.0); m.add(np.tanh(1.6 * hum(r, n, 116, 7, .7)) * env(n, .06, .5, .4), (0, 0)); return m.out((2.0, 3000, -6), (3, 1600), 1.6, fade=.5)


@_u('ui-warning', 'Warning')
def ui_warning_c(m, r):
    """A pressure that rises two times and stops: the body understands it before the head does."""
    for t in (0, .5):
        n = N(.44); u = T(n) / .44; m.add(tones(r, n, [(98 * 2 ** (.4 * u) * k, k ** -.8) for k in (1, 1.5, 2, 3, 4)], .001) * u ** 1.3 * (1 - u ** 16), (0, 0), t)
    return panel(m, 1.1)


@_u('ui-fitted', 'Part fitted')
def ui_fitted_a(m, r):
    """The part goes in: it slides, it seats, and the ship takes it."""
    n = N(.32); m.add(air(r, n, curve(n, (0, 500), (.32, 1100)), .5) * env(n, .1, .16, .05), (-9, -6)); m.add(blow(r, 88, 8, .8, .25, 1800, .5, 450), (2, 2), .3); m.add(sub(r, .5, 55, .1, .2), (2, 1), .3); return panel(m, 1.0, .25)


@_u('ui-fitted', 'Part fitted')
def ui_fitted_b(m, r):
    """Two halves of a lock, left and right, meet in the middle, and a low note says that current flows."""
    m.add(st(blow(r, 104, 6, .4, .12, 1700, .5, 450).mean(axis=0), -.5), (0, 0)); m.add(st(blow(r, 92, 7, .5, .16, 1700, .5, 450).mean(axis=0), .5), (1, 1), .12); m.add(hum(r, N(.8), 98, 5, 1.2) * env(N(.8), .15, .2, .4), (-1, -2), .16); return panel(m, 1.1, .25)


@_u('ui-fitted', 'Part fitted')
def ui_fitted_c(m, r):
    """The drawing answers: a third and a fifth under one soft weight."""
    m.add(sub(r, .5, 58, .1, .2), (1, 0)); m.add(key(r, 196, .12), (-1, -1)); m.add(key(r, 247, .14), (-3, -2), .09); m.add(key(r, 294, .2), (-3, -2), .18); return panel(m, 1.1, .25)


@_u('ui-removed', 'Part removed')
def ui_removed_a(m, r):
    """The lock opens, and the part slides out: the fitted sound the other way round."""
    m.add(blow(r, 97, 6, .5, .15, 1700, .5, 450), (2, 2)); n = N(.42); m.add(air(r, n, curve(n, (0, 1100), (.42, 420)), .5) * env(n, .04, .14, .22), (-8, -5), .06); return panel(m, .8, .2)


@_u('ui-removed', 'Part removed')
def ui_removed_b(m, r):
    """The current stops: a low note falls away and leaves a gap."""
    n = N(.7); m.add(hum(r, n, curve(n, (0, 98), (.6, 55)), 5, 1.1) * env(n, .015, .2, .45), (1, 0)); m.add(blow(r, 110, 6, .3, .1, 1500, .5, 400), (-1, -1)); return panel(m, .85, .2)


@_u('ui-removed', 'Part removed')
def ui_removed_c(m, r):
    """The chord of the fitted part, taken down from the top."""
    for i, f in enumerate((294, 247, 196)):
        m.add(key(r, f, .09), (-1 - i, -1 - i), i * .09)
    return panel(m, .8, .2)


@_u('ui-research', 'Research done')
def ui_research_a(m, r):
    """A long question gets an answer: three open notes, wide apart, that stay together and fade like light."""
    for i, f in enumerate((146.8, 220, 329.6)):
        n = N(2.0); m.add(tones(r, n, [(f, 1), (f * 2, .3), (f * 3, .1)], .0006, 1, .6) * env(n, .05 + .05 * i, .4, 1.4), (0 - i, 0 - i), i * .2)
    return m.alien((2.6, 5000, -6), 4200, 2.7, .8)


@_u('ui-research', 'Research done')
def ui_research_b(m, r):
    """The last number falls into place: a quiet run of machine notes comes to rest on one deep tone."""
    n = N(.8); f = 147 * 2 ** (np.floor(T(n) / .16) * 2 / 12); f = lo(f - f[0], 40) + f[0]; m.add(hum(r, n, f, 4, 1.3) * env(n, .05, .55, .15), (-3, -3)); k = N(1.8); m.add(tones(r, k, [(73.4, 1), (146.8, .6), (220, .35), (440, .12)], .0005, 1, .5) * fall(k, .5, .02), (1, 1), .78); return m.alien((2.0, 4600, -8), 4000, 2.6, .7)


@_u('ui-research', 'Research done')
def ui_research_c(m, r):
    """Something old is understood: the chord of the Precursor Gates, very small, inside your own machine."""
    n = N(2.4)
    for i, f in enumerate((108, 162, 243, 364.5)):
        m.add(tones(r, n, [(f, 1), (f * 2, .15)], .0004, 1, .8) * env(n, .3 + .12 * i, .5, 1.3), (0 - i, 0 - i))
    return m.alien((3.6, 5000, -4), 3600, 3.2, 1.0)


# ================================================================ files
def above(y, f, order=2):
    return sosfiltfilt(butter(order, f, 'high', fs=SR, output='sos'), y)


def trim(y):
    """Cut the end where the tail is 30 dB under the loudest part and nobody hears it, with a round fade."""
    w = N(.05); e = np.sqrt(np.convolve((y ** 2).mean(axis=0), np.ones(w) / w, 'same')); last = np.flatnonzero(e > e.max() * db(-30))[-1]
    k = N(.25); y = y[:, :last + k].copy(); k = min(k, y.shape[1]); y[:, -k:] *= np.cos(np.linspace(0, np.pi / 2, k)) ** 2
    return y


def place(y, world, group):
    """A comes through steel: narrow and dark. The interface in A comes from the small speaker of the console. B is wide."""
    mid, side = y.mean(axis=0), (y[0] - y[1]) / 2; side = side * (.5 if world == 'A' else 1.15); y = np.stack([mid + side, mid - side])
    if world == 'B':
        return y
    return above(sosfilt(butter(1, 2600, fs=SR, output='sos'), y), 230, 1) if group == 'interface' else sosfilt(butter(1, 1900, fs=SR, output='sos'), y)


def render(name, world, version, ceil=PEAK):
    title, loudness, ideas, group = SOUNDS[name]
    rng = np.random.default_rng(zlib.crc32(f'arms.{name}.{world}.{version}'.encode()))
    y = place(ideas[version - 1](Mix(world, rng), rng), world, group)
    if '(bed)' not in ideas[version - 1].__doc__ + title:
        y = trim(y)
    for _ in range(3):
        z = master(y, loudness[0], 1.1, ((62, -6, -1), (110, 2, 1)), ceil) if world == 'A' else master(y, loudness[1], 1.35, ((70, -5, -1), (1300, 3, 1)), ceil)
        lack = MID - 10 * np.log10((above(z, 200) ** 2).sum() / (z ** 2).sum())
        if lack < .5:
            break
        y = y + (db(min(lack, 9)) - 1) * above(y, 200)
    return z


def job(a):
    name, world, version, out = a
    path = Path(out) / f'{name}.{world}.{version}.mp3'
    ceil = PEAK
    for _ in range(4):  # the encoder can overshoot: lower the limiter until the decoded file peaks at -1.2 dBFS or less
        y = calm(render(name, world, version, ceil), ceil)
        with tempfile.TemporaryDirectory() as d:
            wavfile.write(Path(d) / 'x.wav', SR, y.T.astype(np.float32))
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', Path(d) / 'x.wav', '-c:a', 'libmp3lame', '-b:a', KBPS[world],
                            '-map_metadata', '-1', '-fflags', '+bitexact', path], check=True)
        over = mp3_peak(path) / db(-1.2)
        if over <= 1:
            break
        ceil *= .97 / over
    title, _, ideas, group = SOUNDS[name]
    return dict(sound=name, title=title, world=world, version=version, file=path.name, seconds=round(y.shape[1] / SR, 2),
                idea=' '.join(ideas[version - 1].__doc__.split()), group=group, round=ROUND)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--out', help='folder for the MP3 files; the rows go into sfx.json in its parent')
    ap.add_argument('--only', default='', help='comma list: flak-battery or flak-battery.A or flak-battery.A.2')
    ap.add_argument('--jobs', type=int, default=1, help='parallel processes (default 1)')
    ap.add_argument('--list', action='store_true', help='print the ideas and stop')
    a = ap.parse_args()
    if a.list:
        for name, (_, _, ideas, group) in SOUNDS.items():
            for v, f in enumerate(ideas, 1):
                print(f'{group}: {name}.{v}: {f.__doc__}')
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
    order = list(SOUNDS)
    mine = {(x['sound'], x['world'], x['version']): x for x in old if x['sound'] in SOUNDS and x['version'] <= len(SOUNDS[x['sound']][2])}
    mine.update({(x['sound'], x['world'], x['version']): x for x in rows})
    other = [x for x in old if x.get('round') != ROUND or 'group' not in x]  # the rows of the other tool stay as they are and stay first
    manifest.write_text(json.dumps(other + sorted(mine.values(), key=lambda x: (order.index(x['sound']), x['world'], x['version'])), indent=1) + '\n')
    print(f'{len(todo)} files -> {out}; {len(other) + len(mine)} rows in {manifest}')


if __name__ == '__main__':
    main()
