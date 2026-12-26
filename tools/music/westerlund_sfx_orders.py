#!/usr/bin/env python3
"""Westerlund sounds, round 10: the playable fight, debris, intelligence, the screens, and two new factions (UIC and ASI).

defense-order: 1 dodge, 2 roll, 3 overcharge, 4 flak barrage, 5 decoys, 6 sand, 7 vent heat, 8 shield down, 9 shield up, 10 seal the doors.
fight-state: 1 fight, 2 auto, 3 flee, 4 time runs, 5 time stops, 6 victory, 7 defeat, 8 a ship comes into sight.
gun-load (the light runs together at the mouth; the shot is at the end): 1 railgun 1.1 s, 2 laser 0.8 s, 3 spine gun 1.8 s, 4 beam 1.6 s.
debris-bounce: 1 plate, 2 frame, 3 pipe, 4 a large piece. intel-desk: 1 report, 2 refit ready, 3 a fleet leaves to hunt, 4 false trail.
screen-tap: 1 builder, 2 research, 3 crew, 4 fleet, 5 menu, 6 flight display, 7 manual combat.
UIC (Ultramarine Interstellar Combine): calm and exact, people and no machines that think. Open fifths on A, and each weapon asks first.
uic-arms: 1 siege beam, 2 spine gun, 3 missile cells, 4 guard guns, 5 cutter. uic-drive: 1 Folder jump, 2 probe or tug.
ASI (Aggregated Synthetic Intelligence): slivers of black. Almost nothing, then the blow, then nothing again; it has no room round it.

  python3 tools/music/westerlund_sfx_orders.py --list
  python3 tools/music/westerlund_sfx_orders.py --out previews/westerlund/audio/sfx [--only asi-weapon] [--jobs 4]

The rows go into sfx-new.json. Measure with westerlund_sfx_world.py --measure. Needs numpy, scipy and ffmpeg; takes nothing from the first game.
"""
import sys

import numpy as np

from westerlund_sfx import N, T, blast, crack, curve, st, sub
from westerlund_sfx_arms import air, blow, env, fall, panel, tones
from westerlund_sfx_world import bend, bump, chord, far, glow, run, wash

SOUNDS = {}


def sound(name, title, group, loudness):
    def reg(f):
        SOUNDS.setdefault(name, (title, loudness, [], group))[2].append(f)
        return f
    return reg


def motor(r, dur, f, up=.1, down=.2, parts=((1, 1), (2, .4), (3, .18))):
    """An even drive without teeth. f: points (second, Hz)."""
    return bend(r, dur, f, parts) * env(N(dur), up, dur - up - down, down)


# ================================================================ defense orders
_d = sound('defense-order', 'Defense order', 'defenses', (-17, -15))


@_d
def dodge(m, r):
    """Dodge: the side jets push hard two times, and the whole ship slides under your feet."""
    for t, p in ((0, -.6), (.62, .5)):
        m.add(wash(r, .7, [(0, 380), (.12, 1100), (.7, 300)], .03, .16, .8), (-3, 0), t, p); m.add(bump(r, 52, .16, .8), (3, 1), t, p)
    return m.out((1.6, 4600, -10), (4, 1400), 1.7, fade=.3)


@_d
def roll(m, r):
    """Roll: the ship turns round its long axis, so that each hit meets a fresh plate."""
    n = N(2.0); a = np.sin(np.pi * T(n) / 2.0) ** 2; m.add(motor(r, 2.0, [(0, 73), (1.0, 110), (2.0, 73)], .4, .6).mean(axis=0), (0, 0), 0, -.8 + 1.6 * T(n) / 2.0); m.add(air(r, n, 260 + 300 * a, .8) * a, (-3, -2)); return m.out((1.8, 3800, -9), (6, 1200), 2.2, fade=.3)


@_d
def overcharge(m, r):
    """Overcharge: the shield takes more than it is made for. The chord is pushed up and held tight."""
    n = N(1.8); u = np.minimum(1, T(n) / 1.0); m.add(tones(r, n, [(f * (1 + .06 * u), a) for f, a in ((110, 1), (220, .7), (330, .5), (495, .3), (660, .2))], .0006, 1, .8) * env(n, .7, .6, .5), (0, 0)); m.add(bump(r, 58, .14, .7), (2, 1), .95); return m.out((2.0, 5000, -8), (4, 1500), 2.1, fade=.4)


@_d
def barrage(m, r):
    """Flak barrage: the belts are free. A heavy cover goes up and the guns stand at full pressure."""
    m.add(blow(r, 92, 7, .6, .15, 1500, .6, 420), (2, 2)); m.add(motor(r, .9, [(0, 82), (.7, 196)], .06, .15), (-1, -1), .1); m.add(blow(r, 118, 5, .5, .12, 1800, .6, 480), (1, 1), 1.0); m.add(bump(r, 60, .1, .5), (2, 1), 1.0); return m.out((1.4, 4600, -11), (3, 1500), 1.7, fade=.3)


@_d
def decoy(m, r):
    """Decoys: a soft breath sends them out, and two false ships begin to sound like you."""
    m.add(wash(r, .6, [(0, 1400), (.6, 500)], .02, .1, .7), (-4, -2)); m.add(bump(r, 66, .08, .5), (1, 0))
    for t, p in ((.3, -.7), (.48, .7)):
        m.add(chord(r, 1.4, (146.8, 220, 440), .15, .3), (-3, -3), t, p)
    return m.out((2.2, 4600, -7), (4, 1500), 2.1, fade=.4)


@_d
def sand(m, r):
    """Sand: a cloud of fine grains leaves the ship in one long smooth stream and dims the light."""
    m.add(wash(r, 2.0, [(0, 700), (.4, 2100), (2.0, 600)], .15, .6, .6), (0, 0)); m.add(motor(r, 1.6, [(0, 98), (1.6, 82)], .1, .6), (-3, -5)); return m.out((1.6, 4600, -10), (3, 1700), 2.2, fade=.4)


@_d
def vent(m, r):
    """Vent heat: the valves open, the coolant leaves white and loud, and the ship is quiet and cold."""
    m.add(blow(r, 130, 5, .4, .1, 1700, .6, 500), (0, 0)); m.add(wash(r, 2.2, [(0, 3000), (.5, 1900), (2.2, 400)], .02, .7, .8), (-2, 0), .04); m.add(bend(r, 2.2, [(0, 147), (2.0, 73)], ((1, 1), (2, .3))) * env(N(2.2), .1, .8, 1.3), (-1, -4), .05); return m.out((2.0, 4800, -8), (3, 1800), 2.5, fade=.5)


@_d
def drop(m, r):
    """Shield down: you take it off yourself. The chord lies down from the top, and the hull is naked."""
    for i, f in enumerate((660, 440, 330, 220, 110)):
        k = .22 + .2 * i; m.add(tones(r, N(k + .12), [(f, 1)], .0005, 1, .6) * env(N(k + .12), .02, k - .02, .12), (-3 + .6 * i, -3 + .6 * i))
    m.add(bump(r, 50, .16, .8), (1, 0), 1.0); return m.out((1.6, 4400, -10), (4, 1500), 1.7, fade=.3)


@_d
def raise_(m, r):
    """Shield up: it stands up from the bottom, note on note, and closes over you with one soft push."""
    n = N(1.8)
    for i, f in enumerate((110, 220, 330, 440, 660)):
        k = N(1.8 - .16 * i); m.add(tones(r, k, [(f, 1)], .0005, 1, .6) * env(k, .12, .7, k / 48000 - .82), (-.6 * i, -.6 * i), .16 * i)
    m.add(air(r, n, 600 + 900 * T(n), .5) * env(n, .7, .1, .9), (-14, -9)); m.add(bump(r, 56, .14, .7), (2, 1), .7); return m.out((2.0, 4800, -8), (4, 1500), 2.1, fade=.4)


@_d
def seal(m, r):
    """Seal the doors: three heavy doors shut, each one nearer, and the ship is in rooms."""
    for i, (t, p) in enumerate(((0, -.6), (.42, .4), (.84, 0))):
        m.add(blow(r, 104 - 10 * i, 8, .6, .15, 1300, .6, 400), (-3 + 2 * i, -3 + 2 * i), t, p); m.add(bump(r, 58 - 3 * i, .12, .6), (-1 + 2 * i, -2 + 2 * i), t, p)
    return m.out((2.0, 3600, -7), (4, 1400), 1.8, fade=.4)


# ================================================================ states of the fight
_f = sound('fight-state', 'State of the fight', 'interface', (-19, -17))


@_f
def choose_fight(m, r):
    """Fight: you take the command. Two firm low steps, and the room stands up."""
    m.add(glow(r, 110, .2, .01, ((1, 1), (2, .5), (3, .25))), (0, 0)); m.add(glow(r, 165, .34, .01, ((1, 1), (2, .5), (3, .25))), (1, 1), .2); m.add(bump(r, 55, .16, .8), (1, 1), .2); return panel(m, 1.4, .3)


@_f
def choose_auto(m, r):
    """Auto: you give the ship to the crew. One even tone goes over from your side to theirs."""
    n = N(.9); m.add(tones(r, n, [(220, 1), (440, .3)], .0004, 1, .1).mean(axis=0) * env(n, .08, .4, .42), (0, 0), 0, curve(n, (0, -.8), (.7, .8))); return panel(m, 1.1, .25)


@_f
def choose_flee(m, r):
    """Flee: the Folder engine is asked for a jump. A low note runs away under you and does not come back."""
    m.add(bend(r, 1.5, [(0, 110), (1.4, 165)], ((1, 1), (2, .4), (3, .2))) * env(N(1.5), .5, .3, .7), (0, 0)); m.add(wash(r, 1.4, [(0, 400), (1.4, 1500)], .7, .1, .5), (-9, -8)); return panel(m, 1.7, .3)


@_f
def time_runs(m, r):
    """Run: time starts again. The held breath is let go, and the first second is heavy."""
    m.add(wash(r, .5, [(0, 300), (.4, 1200), (.5, 1200)], .4, .02, .6), (-7, -6)); m.add(bump(r, 58, .14, .7), (3, 2), .42); m.add(glow(r, 147, .16), (-2, -2), .42); return panel(m, 1.1, .25)


@_f
def time_stops(m, r):
    """Time stands still: all that moved is drawn into one soft low point, and then you can think."""
    n = N(.75); m.add(bend(r, .75, [(0, 196), (.7, 98)], ((1, 1), (2, .3))) * env(n, .04, .3, .4), (0, 0)); m.add(wash(r, .7, [(0, 1100), (.7, 260)], .03, .1, .6), (-7, -6)); return panel(m, 1.1, .3)


@_f
def victory(m, r):
    """Victory, and no fanfare: the chord opens wide, one low weight goes down, and it is quiet out there."""
    for i, f in enumerate((82.4, 164.8, 247, 370, 494)):
        m.add(tones(r, N(2.6), [(f, 1), (f * 2, .15)], .0008, 1, .7) * env(N(2.6), .15 + .1 * i, .7, 1.4), (-.9 * i, -.9 * i), .09 * i)
    m.add(bump(r, 48, .3, 1.2), (2, 2)); return far(m, 3.2, -4, 3)


@_f
def defeat(m, r):
    """Defeat: the same chord without its light. It goes down one step and stays there."""
    m.add(bend(r, 2.8, [(0, 82.4), (.9, 82.4), (1.4, 73.4), (2.8, 73.4)], ((1, 1), (2, .5), (3, .3), (4.76, .15))) * env(N(2.8), .1, 1.2, 1.5), (0, 0)); m.add(bump(r, 44, .35, 1.4), (3, 3)); m.add(wash(r, 2.4, [(0, 500), (2.4, 150)], .3, .5, .7), (-7, -7)); return far(m, 3.2, -4, 3)


@_f
def in_sight(m, r):
    """A ship comes into sight: one call goes out, and this time something answers."""
    m.add(glow(r, 440, .12), (-2, -2), 0, -.3); m.add(glow(r, 330, .24, .02, ((1, 1), (2, .4))), (1, 1), .3, .4); m.add(bump(r, 62, .1, .5), (0, 0), .3); return far(m, 1.6, -6, 1.8)


# ================================================================ guns that load, and flying pieces
_g = sound('gun-load', 'A gun loads', 'weapons', (-19, -17))


def load(m, r, dur, notes, low, gas):
    """The light runs together: a wide chord closes to one note, faster and faster, and it is full in the last tenth."""
    n = N(dur); u = T(n) / dur; to = notes[-1]; m.add(tones(r, n, [(f * (to / f) ** (u ** 3 * .9), 1) for f in notes], .0004, 1, .8) * u ** 1.4 * env(n, .04, dur - .08, .04), (0, 0)); m.add(tones(r, n, [(low, 1), (low * 2, .3)], .0006) * u * env(n, .04, dur - .08, .04), (0, -2)); m.add(air(r, n, 500 + gas * u ** 2, .5) * u ** 2 * env(n, .04, dur - .08, .04), (-12, -8)); return m.out((1.0, 5000, -14), (3, 1600), dur + .03, fade=.03)


@_g
def load_rail(m, r):
    """Railgun: the coils fill in one second, and it is ready at the end."""
    return load(m, r, 1.1, (110, 220, 440), 73.4, 1500)


@_g
def load_laser(m, r):
    """Laser: short, bright and dry."""
    return load(m, r, .8, (220, 440, 880), 110, 2600)


@_g
def load_spine(m, r):
    """Spine gun: the whole ship leans into it."""
    return load(m, r, 1.8, (73.4, 146.8, 293.7), 55, 1200)


@_g
def load_beam(m, r):
    """Beam: a hollow pull that has no bottom."""
    return load(m, r, 1.6, (98, 294, 588), 65, 2000)


_b = sound('debris-bounce', 'A flying piece hits a hull', 'world', (-18, -16))


@_b
def bounce_plate(m, r):
    """A torn plate touches the hull and flies on: one flat dull slap."""
    m.add(blow(r, 142, 5, .35, .07, 1900, .7, 520), (1, 1)); m.add(bump(r, 74, .06, .4), (0, 0)); return m.out((.9, 3800, -14), (3, 1600), .8, fade=.2)


@_b
def bounce_frame(m, r):
    """A piece of frame comes in with one corner: a hard deep knock."""
    m.add(blow(r, 108, 4, .45, .1, 1700, .6, 480), (1, 1)); m.add(bump(r, 60, .1, .5), (2, 1)); return m.out((1.0, 3600, -13), (3, 1500), .9, fade=.2)


@_b
def bounce_pipe(m, r):
    """A pipe touches with its side: two notes of hollow steel that stop at once."""
    m.add(st(np.stack([np.sin(2 * np.pi * f * T(N(.4))) * np.exp(-T(N(.4)) / q) for f, q in ((233, .07), (412, .045), (655, .03))]).sum(axis=0)) * np.minimum(1, T(N(.4)) / .003), (0, 0)); m.add(bump(r, 70, .06, .4), (0, 0)); return m.out((1.0, 4000, -13), (3, 1600), .8, fade=.2)


@_b
def bounce_large(m, r):
    """A piece as large as a house leans on the ship, turns, and goes: slow, and with all its weight."""
    m.add(blow(r, 74, 12, .9, .22, 1100, .7, 340), (2, 2)); m.add(bump(r, 44, .28, 1.2), (4, 3)); m.add(motor(r, 1.1, [(0, 98), (1.0, 73)], .1, .7, ((1, 1), (2.4, .35), (3.8, .15))), (-3, -3), .12); return m.out((1.6, 3000, -11), (6, 1100), 1.8, fade=.4)


# ================================================================ intelligence and the screens
_i = sound('intel-desk', 'Intelligence', 'interface', (-20, -18))


@_i
def report(m, r):
    """A report comes home: a small far note, and one page is laid on the others."""
    m.add(glow(r, 494, .12, .015, ((1, 1), (2, .15))), (-3, -3), 0, -.5); m.add(wash(r, .3, [(0, 800), (.2, 1700), (.3, 1200)], .12, .06, .6), (-5, -4), .18); m.add(bump(r, 96, .04, .3), (0, 0), .42); return panel(m, .9, .2)


@_i
def refit(m, r):
    """The yard answers: a heavy part goes into its place, and the paper has a stamp."""
    m.add(bump(r, 62, .1, .5), (1, 1)); m.add(blow(r, 112, 7, .4, .09, 1300, .6, 420), (-1, -1)); m.add(glow(r, 165, .16), (-3, -3), .16); return panel(m, 1.0, .25)


@_i
def hunt(m, r):
    """A fleet leaves to hunt: two low notes that lean forward, one after the other."""
    m.add(motor(r, .7, [(0, 98), (.6, 110)], .08, .35), (0, 0)); m.add(motor(r, .9, [(0, 147), (.7, 165)], .1, .5), (0, 0), .3); return panel(m, 1.4, .3)


@_i
def lie(m, r):
    """The false trail: a warm call that anybody would believe, and under it one note that does not agree."""
    m.add(chord(r, 1.8, (220, 330, 440), .3, .5), (0, 0)); m.add(chord(r, 1.8, (69.3, 138.6), .7, .3), (-3, -3), .2); return far(m, 2.2, -5, 2.2)


_t = sound('screen-tap', 'A choice on a screen', 'interface', (-22, -20))


@_t
def tap_build(m, r):
    """Builder: a part is set down on the frame, and it fits."""
    m.add(blow(r, 132, 6, .3, .06, 1500, .7, 460), (0, 0)); m.add(bump(r, 70, .07, .4), (1, 1)); m.add(glow(r, 196, .08), (-5, -5), .05); return panel(m, .6, .15)


@_t
def tap_research(m, r):
    """Research: an exact note, and something behind the glass that is not on the list."""
    m.add(glow(r, 440, .07), (0, 0)); m.add(glow(r, 138.6, .22, .05), (-6, -6), .06); return panel(m, .8, .2)


@_t
def tap_crew(m, r):
    """Crew: a door in a warm deck, two rooms away."""
    m.add(bump(r, 84, .06, .35), (0, 0)); m.add(wash(r, .4, 420, .05, .1, .8), (-5, -5)); return panel(m, .6, .15)


@_t
def tap_fleet(m, r):
    """Fleet: a ship takes its place in the line."""
    m.add(glow(r, 123.5, .12, .01, ((1, 1), (2, .5), (3, .2))), (0, 0)); m.add(glow(r, 247, .1), (-3, -3), .08); return panel(m, .7, .2)


@_t
def tap_menu(m, r):
    """Menu: one dark glass note in a very large room."""
    m.add(glow(r, 220, .16, .012), (0, 0)); m.add(glow(r, 330, .2, .03), (-6, -6), .07); return far(m, 1.2, -5, 2.2)


@_t
def tap_flight(m, r):
    """Flight display: a switch with a firm end, close to the hand."""
    m.add(blow(r, 190, 3, .2, .035, 2300, .6, 900), (0, 0)); m.add(glow(r, 262, .05), (-2, -2)); return panel(m, .4, .1)


@_t
def tap_combat(m, r):
    """Manual combat: a mark is set on the line of time, low and exact."""
    m.add(glow(r, 175, .06, .006, ((1, 1), (2, .5), (3, .25))), (0, 0)); m.add(bump(r, 80, .05, .3), (0, 0)); return panel(m, .5, .12)


# ================================================================ UIC: calm and exact
CALM = (110, 220, 330, 440, 660)
_uw = sound('uic-weapon', 'UIC: weapon', 'weapons', (-14, -12))


@_uw
def uic_pulse(m, r):
    """It asks first: two quiet even notes, and then one clean pulse that hits exactly what it named."""
    m.add(glow(r, 330, .1), (-9, -9)); m.add(glow(r, 330, .1), (-9, -9), .28); m.add(crack(r, 2, 2400), (None, -4), .62); n = N(1.1); m.add(tones(r, n, [(f, .8 ** i) for i, f in enumerate(CALM)], .0003, 1, .6) * fall(n, .2, .003), (1, 1), .62); m.add(sub(r, .9, 52, .17, .5, .03), (3, 2), .62); return m.out((1.8, 5400, -9), (4, 1600), 2, fade=.5)


@_uw
def uic_lance(m, r):
    """The survey laser at full power: a straight beam of one note, opened, held for the time it needs, and closed."""
    n = N(1.7); e = env(n, .05, 1.35, .25); m.add(tones(r, n, [(220, 1), (440, .7), (660, .35), (1320, .12)], .0003, .5, .5) * e, (0, 0)); m.add(air(r, n, 1500, .4) * e, (-13, -8)); m.add(bump(r, 58, .12, .6), (2, 1)); m.add(bump(r, 64, .08, .5), (-1, -2), 1.45); return m.out((1.8, 5400, -9), (3, 1700), 2.1, fade=.4)


@_uw
def uic_rail(m, r):
    """The gun that they do not like: one slug, no echo of pride, and the breech is shut again."""
    m.add(crack(r, 3, 1900), (None, 0)); m.add(blast(r, .7, 4200, 130, .04, .11, .08, 3), (-3, 1)); m.add(sub(r, 1.0, 47, .2, .7, .04), (4, 4)); m.add(blow(r, 98, 4, .6, .14, 2200, .5, 480), (1, 0)); m.add(blow(r, 128, 6, .4, .09, 1500, .6, 460), (-6, -6), .75); return m.out((1.6, 5000, -11), (4, 1500), 1.8, fade=.4)


_ue = sound('uic-engine', 'UIC: engine', 'world', (-20, -18))


@_ue
def uic_idle(m, r):
    """A research ship on station: a warm open fifth and clean air, so even that people sleep well in it. (bed)"""
    n = N(8); m.add(tones(r, n, [(110, 1), (220, .5), (330, .28), (440, .1)], .0006, .4, .5), (0, 0)); m.add(air(r, n, 480, .8), (-6, -6)); return m.out((1.6, 3800, -10), (4, 1400), 8)


@_ue
def uic_burn(m, r):
    """It gets under way: the fifth fills from below, the gas is smooth, and nothing in the ship moves that must not."""
    m.add(bend(r, 3.2, [(0, 82.4), (1.4, 110), (3.2, 110)], ((1, 1), (2, .5), (3, .3), (4, .15))) * env(N(3.2), .9, 1.2, 1.1), (0, 0)); m.add(wash(r, 3.2, [(0, 260), (1.3, 850), (3.2, 420)], .9, .9, .8), (-5, -1)); return m.out((2.0, 4400, -9), (5, 1400), 3.6, fade=.5)


@_ue
def uic_survey(m, r):
    """The survey: five notes go out in a slow fan, and each one is listened to until its end."""
    for i, f in enumerate((330, 440, 495, 660, 880)):
        m.add(glow(r, f, .34, .02, ((1, 1), (2, .15))), (-i, -i), .42 * i, -.8 + .4 * i)
    m.add(chord(r, 3.4, (110, 220), .8, 1.2), (-7, -8)); return far(m, 4, -3, 3)


_ua = sound('uic-alarm', 'UIC: alarm', 'interface', (-19, -17))


@_ua
def uic_attention(m, r):
    """Attention: two notes, a fifth apart, that a person can follow without fear."""
    m.add(glow(r, 330, .2, .012, ((1, 1), (2, .3))), (0, 0)); m.add(glow(r, 495, .3, .012, ((1, 1), (2, .3))), (0, 0), .28); return panel(m, 1.4, .3)


@_ua
def uic_danger(m, r):
    """Danger: the same two notes turned round, two times, with weight under them. It does not shout."""
    for t in (0, .8):
        m.add(glow(r, 495, .16, .008, ((1, 1), (2, .4), (3, .15))), (0, 0), t); m.add(glow(r, 330, .26, .008, ((1, 1), (2, .4), (3, .15))), (1, 1), t + .24); m.add(bump(r, 62, .1, .5), (0, 0), t + .24)
    return panel(m, 2.1, .3)


@_ua
def uic_clear(m, r):
    """All clear: the fifth comes back with its octave, and the room breathes out."""
    m.add(chord(r, 1.9, (220, 330, 440), .15, .5), (0, 0)); m.add(wash(r, 1.4, [(0, 700), (1.4, 300)], .2, .2, .7), (-10, -10)); return panel(m, 2.1, .4)


_ux = sound('uic-arms', 'UIC: large weapon', 'weapons', (-14, -12))


@_ux
def uic_beam(m, r):
    """The siege beam: the fifth stands up from below in one second, holds dead level on the rock, and is laid down again."""
    n = N(2.9); e = env(n, .35, 1.75, .8); m.add(tones(r, n, [(55, 1), (110, .9), (220, .55), (330, .4), (660, .14)], .0003, .5, .5) * e, (0, 0)); m.add(air(r, n, 900, .5) * e, (-12, -9)); m.add(bump(r, 49, .2, 1.0), (3, 2)); m.add(bump(r, 58, .12, .6), (-3, -4), 2.2); return m.out((2.0, 5000, -9), (6, 1500), 3.4, fade=.5)


@_ux
def uic_spine(m, r):
    """The gun along the keel: one deep clean stroke through the whole length of the ship, and one even note that shows it is straight."""
    m.add(crack(r, 3, 1700), (None, -2)); m.add(blast(r, .9, 3600, 110, .05, .14, .1, 3), (-3, 0)); m.add(sub(r, 1.5, 41, .32, .8, .05), (5, 5)); n = N(1.9); m.add(tones(r, n, [(110, 1), (220, .6), (330, .3)], .0003, .8, .5) * fall(n, .45, .01), (-3, -4), .03); return m.out((2.2, 4800, -9), (8, 1400), 2.7, fade=.5)


@_ux
def uic_cells(m, r):
    """The missile cells: one soft push of cold gas for the whole salvo, and it goes away in a straight line."""
    m.add(bump(r, 55, .16, .9), (3, 1)); m.add(wash(r, 1.7, [(0, 420), (.18, 1250), (1.7, 480)], .05, .3, .8), (-2, 0), 0, -.2); m.add(glow(r, 330, .22, .02, ((1, 1), (2, .2))), (-9, -10), .04); return m.out((1.7, 5000, -10), (4, 1600), 2.1, fade=.4)


@_ux
def uic_guard(m, r):
    """The guard guns: one short dry pulse, small and exact, and what flew there is gone."""
    m.add(crack(r, 2, 2200), (None, -5)); m.add(bump(r, 92, .06, .4), (2, 1)); n = N(.5); m.add(tones(r, n, [(220, 1), (440, .6), (660, .3)], .0003, 1, .5) * fall(n, .08, .003), (0, 0)); return m.out((1.0, 5000, -12), (3, 1700), .8, fade=.25)


@_ux
def uic_cutter(m, r):
    """The cutter of a sampling suit: a small steady light on stone, two even notes and a little dust, and off."""
    n = N(1.8); e = env(n, .06, 1.44, .3); m.add(tones(r, n, [(330, 1), (495, .45), (660, .25)], .0003, .5, .4) * e, (0, 0)); m.add(air(r, n, 1100, .6) * e, (-16, -13)); m.add(bump(r, 74, .07, .4), (-2, -3)); return m.out((1.2, 5000, -11), (2, 1800), 2.1, fade=.3)


_uj = sound('uic-drive', 'UIC: Folder and small drive', 'world', (-18, -16))


@_uj
def uic_jump(m, r):
    """The Folder of a research ship: the fifth is drawn slowly to one point, there is half a breath of nothing, and it opens in another place."""
    m.add(bend(r, 1.9, [(0, 110), (1.9, 220)], ((1, 1), (2, .45), (3, .25))) * env(N(1.9), 1.3, .45, .15), (0, 0)); m.add(wash(r, 1.9, [(0, 300), (1.9, 1100)], 1.4, .35, .7), (-7, -5)); m.add(bump(r, 44, .3, 1.4), (5, 4), 2.3); m.add(chord(r, 2.2, (110, 220, 330, 440), .06, .5), (0, 0), 2.32); return m.out((2.6, 4600, -7), (7, 1500), 4.9, fade=.7)


@_uj
def uic_probe(m, r):
    """A remote probe or a tug: a small even motor and a thread of gas. It goes, it stops, and a person did both."""
    m.add(motor(r, 2.0, [(0, 147), (.4, 165), (1.6, 165), (2.0, 147)], .25, .5, ((1, 1), (2, .5), (3, .2))), (0, 0)); m.add(wash(r, 2.0, [(0, 500), (.5, 900), (2.0, 450)], .2, 1.2, .7), (-14, -12)); return m.out((1.2, 4400, -11), (2, 1600), 2.3, fade=.3)


# ================================================================ ASI: almost nothing, then the blow
def dead(m, dur, fade=.01):
    """No room round it: the sound stops, and nothing stays in the air."""
    return m.out((.12, 5000, -26), (2, 1700), dur, fade=fade)


_aw = sound('asi-weapon', 'ASI: weapon', 'weapons', (-12, -10))


@_aw
def asi_needle(m, r):
    """A needle from the dark: no charge, no warning. One stroke, thin on top and very deep below, and then it was never there."""
    m.add(crack(r, 1.6, 3000), (None, 1)); n = N(.55); m.add(st(np.sin(2 * np.pi * np.cumsum(62 + 700 * np.exp(-T(n) / .012)) / 48000) * fall(n, .13, .001)), (4, 4)); m.add(blow(r, 104, 1.2, .3, .05, 5200, .1, 1400), (2, 5)); m.add(air(r, N(.12), 3800, .5) * fall(N(.12), .018, .001), (None, 1)); return dead(m, .62, .06)


@_aw
def asi_cut(m, r):
    """It takes the sound away first. Half a second of nothing, then an edge goes through the whole ship from one side to the other."""
    n = N(.5); m.add(air(r, n, 700, 1.2) * np.linspace(1, 0, n) ** 3, (-12, -12)); k = N(.8); x = tones(r, k, [(69.3, 1), (207.7, .6), (622, .45), (1244, .2)], .0004, 1, .1).mean(axis=0) * env(k, .004, .52, .03 + .2); m.add(x, (2, 3), .85, curve(k, (0, -.9), (.5, .9))); m.add(sub(r, .8, 38, .22, .8, .03), (5, 5), .85); m.add(crack(r, 3, 2200), (None, 1), .85); return dead(m, 1.75, .1)


@_aw
def asi_volley(m, r):
    """Many slivers as one: they are all in the plate at the same instant, and the instant is very heavy."""
    m.add(blast(r, .5, 7000, 140, .02, .07, .05, 5), (-2, 3)); m.add(blow(r, 82, 1.4, .5, .1, 4200, .25, 800), (3, 4)); m.add(sub(r, .9, 40, .2, 1.4, .03), (5, 5)); m.add(chord(r, .7, (207.7, 294, 622), .004, .3), (-4, -3), .02); return dead(m, .95, .15)


@_aw
def asi_strike(m, r):
    """The strike that does not come back: a thin line of sound comes straight at you, does not get louder in time, and ends in all of it."""
    n = N(1.6); u = T(n) / 1.6; m.add(tones(r, n, [(622 * (1 + .5 * u ** 4), 1), (69.3, .8)], .0003, 1, .1) * (.12 + .88 * u ** 7) * env(n, .3, 1.29, .01), (-4, -4)); m.add(crack(r, 6, 1400), (None, 4), 1.62); m.add(blast(r, 1.6, 6500, 60, .1, .34, .25, 5), (0, 4), 1.62); m.add(sub(r, 2.0, 33, .5, 1.5, .06), (7, 7), 1.62); return m.out((1.2, 4200, -16), (4, 1300), 3.6, fade=.3)


_ae = sound('asi-engine', 'ASI: engine', 'world', (-32, -30))


@_ae
def asi_idle(m, r):
    """You are not sure that you hear it: the quiet of your own ship is a little lower than it was. (bed)"""
    n = N(8); m.add(tones(r, n, [(69.3, 1), (138.6, .25), (207.7, .1)], .001, .25, .3), (0, 0)); m.add(air(r, n, 190, .5), (-8, -9)); return m.out((.8, 1800, -18), (6, 900), 8)


@_ae
def asi_turn(m, r):
    """It changes its mind: a line of dark tone breaks off, stands at a new place in the same moment, and is still."""
    k = N(.9); m.add(tones(r, k, [(138.6, 1), (294, .4)], .0004, 1, .1).mean(axis=0) * env(k, .3, .57, .03), (0, 0), 0, -.8); m.add(tones(r, k, [(207.7, 1), (415.3, .35)], .0004, 1, .1).mean(axis=0) * env(k, .02, .3, .55), (0, 0), .92, .8); return dead(m, 1.9, .2)


@_ae
def asi_near(m, r):
    """It is beside you: the air is pulled flat, for one second, and nothing follows. That is the worst part."""
    n = N(1.8); e = env(n, 1.2, .3, .02 + .28); m.add(air(r, n, 900 - 600 * T(n) / 1.8, .6) * e, (-3, -2)); m.add(tones(r, n, [(69.3, 1), (73.4, .0), (207.7, .3)], .0005, .5, .3) * e, (1, 1)); return dead(m, 1.9, .06)


_aa = sound('asi-alarm', 'ASI: signal', 'interface', (-20, -18))


@_aa
def asi_offer(m, r):
    """It makes an offer: three perfect notes, much too friendly, cut at the end as with a knife."""
    for i, f in enumerate((277.2, 349.2, 415.3)):
        n = N(.26); m.add(tones(r, n, [(f, 1), (f * 2, .2)], .0001, 1, .1) * env(n, .01, .24, .01), (0, 0), .27 * i)
    return dead(m, .84)


@_aa
def asi_target(m, r):
    """You are chosen: one note, no change, no feeling, and it stops in the middle of itself."""
    n = N(.7); m.add(tones(r, n, [(207.7, 1), (622, .5), (1244, .15)], .0001, 1, .1) * env(n, .003, .69, .006), (0, 0)); m.add(tones(r, n, [(69.3, 1)], .0001) * env(n, .003, .69, .006), (2, 2)); return dead(m, .74)


@_aa
def asi_verdict(m, r):
    """The deal is over: the friendly notes come again, all at one time, and one of them is wrong."""
    n = N(1.1); m.add(tones(r, n, [(277.2, 1), (370, .9), (466.2, .8), (554.4, .4)], .0001, 1, .4) * env(n, .003, .5, .59), (0, 0)); m.add(bump(r, 46, .3, 1.0), (4, 4)); return dead(m, 1.2, .1)


if __name__ == '__main__':
    sys.modules.setdefault('westerlund_sfx_orders', sys.modules['__main__'])
    run(__doc__, 'westerlund_sfx_orders')
