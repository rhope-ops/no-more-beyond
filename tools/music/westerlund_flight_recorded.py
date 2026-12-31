#!/usr/bin/env python3
"""The quiet pieces of the game, played by recorded players: flying, the main menu, the long dark between two places. The notes come from the pieces themselves.

  python3 tools/music/westerlund_flight_recorded.py --bank SAMPLES --out DIR [--only the-long-way-down-recorded]     DIR/music/<piece>.mp3 and DIR/music.json

Order (the Maintainer, 2026-12-31): "i want it to be all with the new recorded instruments ... keep making the rest of the music". On The Long Way Down (its name in the game is Deep
Transit): "this is absolutely excellent. i want this to be the main menu music". SAMPLES: see westerlund_players.py; never in this repository.
"""
import westerlund_orchestra as O
import westerlund_players as P
import westerlund_quiet as Q
import westerlund_recorded as R
from westerlund_orchestra import FLOOR, held
from westerlund_quiet import alone, strings
from westerlund_score import near, voices

PIECES = {}
TIDE = dict(attack=1.6, release=2.6, glide=.02, dip=.08, swell=.45)  # comes and goes like water
STILL = dict(attack=2.2, release=3.0, glide=.01, dip=0, swell=.10)
CALM = dict(attack=.18, release=1.2, glide=.02, dip=.08, swell=.45)


def piece(fn):
    PIECES[fn.__name__.replace('_', '-') + '-recorded'] = fn
    return fn


def space(p, H, db=-17.0, auto=None):
    """What is under everything: the quiet pedal of an organ, which never breathes, and two basses, which do."""
    floor = [(b, d, r, .8) for b, d, r, *_ in H]
    p.track('pedal', db, held('soft_pedal', 1), 0, 'void', -7, auto=auto, bend=STILL, loose=0, eq=[('lp', 700)])
    p.play('pedal', [(b, d, near(r % 12, 27), v) for b, d, r, v in floor])
    p.track('basses', db - 1.5, held('basses', 2), .1, 'nave', -8, auto=auto, bend=TIDE, loose=.01, eq=[('hp', FLOOR['basses']), ('lp', 1800)])
    p.play('basses', [(b, d, near(r % 12, 34), v) for b, d, r, v in floor])


def far(p, name, who, db, lines, pan, auto=None, curve=None, wet=-3, eq=()):
    """A group at the far end of a space without walls."""
    p.track(name, db, held(who, 2), pan, 'void', wet, auto=auto, bend=curve or TIDE, loose=.015, eq=[('hp', FLOOR[who]), ('hp', FLOOR[who]), *eq])
    p.parts(name, [O.fit(who, ln) for ln in lines])


# ================================================================ the main menu
@piece
def the_long_way_down():
    """Deep Transit, as the game plays it: one violin and dark violas have the tune, with no hurry at all. Where women sang: soft organ pipes, flutes, violins, and a wet finger on the rim of a glass.
    Where men sang: horns and cellos."""
    p, notes, lines, old = R.song('long_way_down', 'Deep Transit', 'One dark string voice sings into a space without walls. Soft pipes, far strings, horns and glass stand where the voices were.')
    p.name = 'the-long-way-down-recorded'
    song, high, deep = notes('drops'), lines('women'), lines('men')
    rise = [(0, -8), (4, 0), (10, 2), (16, -8)]
    slow = dict(attack=.55, release=2.2, glide=.05, dip=.12, swell=.55)
    p.track('violin', -14.5, held('fiddle', 1, .35), .06, 'void', -4, melody=True, loose=.01, bend=slow, eq=[('hp', 180), ('hs', 2600, -7), ('ls', 420, 2)])
    p.play('violin', song)
    p.track('viola behind', -13.5, held('violas', 2), .12, 'void', -5, melody=True, loose=.012, bend=slow, eq=[('hp', FLOOR['violas']), ('hs', 2600, -5)])
    p.play('viola behind', song)
    far(p, 'pipes', 'soft_organ', -22.5, high, 0, rise, STILL, eq=[('lp', 2400)])
    far(p, 'glass', 'glass', -28, [O.shifted(ln, 12) for ln in high[:2]], .25, [(0, -6), (4, 0), (10, 1), (16, -5)], STILL)
    far(p, 'violins', 'violins', -22.5, high[-2:], -.45, [(0, -14), (4, -3), (10, 2), (14, 0), (16, -12)], eq=[('hs', 3200, -6)])
    far(p, 'violas', 'violas', -22, high[:2], .35, rise, eq=[('hs', 3200, -5)])
    far(p, 'flutes', 'flute', -25, [[n for n in ln if 16 <= n[0] < 56] for ln in high[-2:]], -.15, eq=[('hs', 3500, -5)])
    far(p, 'cellos', 'cellos', -20.5, deep, .20, [(0, -12), (6, 0), (14, 0), (16, -12)], eq=[('hs', 2600, -5)])
    far(p, 'horns', 'horns', -22, deep[-2:], -.30, [(0, -16), (6, 0), (10, 1.5), (14, 0), (16, -14)], eq=[('hs', 2400, -5)])
    space(p, old.harm, -14)
    p.track('drops', -26, P.grand(1800, 6.0), -.1, 'void', -2, loose=.012)  # the first form of the song had a piano; it stays as the ground of each new chord
    p.play('drops', [(b, 4, near(r % 12, 42), .6) for b, _, r, *_ in old.harm])
    return p


if __name__ == '__main__':
    R.PIECES.clear()
    R.PIECES.update(PIECES)
    R.main()
