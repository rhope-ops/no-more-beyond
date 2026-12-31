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


# ================================================================ flying
@piece
def through_the_dust():
    """One low note that opens like light, and cellos that take wide, slow steps. The light is violas, soft pipes and glass, and it comes twice."""
    p, notes, lines, old = R.song('through_the_dust', 'Dust Lane Transit', 'One low note that opens like light through dust, and cellos that take wide, slow steps.')
    p.name = 'through-the-dust-recorded'
    song, light, sang = notes('cello'), lines('light'), lines('voices')
    slow = dict(attack=.28, release=1.4, glide=.04, dip=.14, swell=.5)
    p.track('cello', -12.5, held('cellos', 1), -.06, 'nave', -7, melody=True, loose=.01, bend=slow, eq=[('hp', 58), ('hs', 4200, -4)])
    p.play('cello', song)
    p.track('bassoon', -21, held('bassoon', 1, .2), .10, 'nave', -5, melody=True, loose=.02, bend=slow, eq=[('hp', 60)])
    p.play('bassoon', [n for n in song if n[1] >= 2])
    opens = [(0, -10), (4, -4), (7, 3), (10, -2), (12, 4), (16, -12)]
    far(p, 'violas', 'violas', -20, light, .35, opens, eq=[('hs', 3500, -4)])
    far(p, 'pipes', 'soft_organ', -22.5, light, 0, opens, STILL, eq=[('lp', 2600)])
    far(p, 'violins', 'violins', -23, sang[-2:], -.40, [(0, -14), (4, -5), (8, 0), (13, 1), (16, -12)], eq=[('hs', 3200, -5)])
    far(p, 'horns', 'horns', -24, sang[:1], -.25, [(0, -12), (4, -4), (8, 0), (13, 0), (16, -12)], eq=[('hs', 2400, -4)])
    far(p, 'glass', 'glass', -30, [O.shifted(ln, 12) for ln in sang[:2]], .2, [(0, -14), (6, 0), (13, 1), (16, -12)], STILL)
    space(p, old.harm, -15)
    return p


@piece
def twilight_lane():
    """A slow machine of light. Harp and a soft vibraphone hand a figure around, and it echoes. A clarinet glides above it, with one violin behind."""
    p, notes, lines, old = R.song('twilight_lane', 'Twilight Passage', 'Harp and a soft vibraphone hand a figure of light around, and a clarinet glides above it.')
    p.name = 'twilight-lane-recorded'
    song, lamps, sky = notes('glide'), notes('lamps'), lines('sky')
    slow = dict(attack=.16, release=1.2, glide=.05, dip=.10, swell=.4)
    p.track('clarinet', -13.5, held('clarinet', 1, .2), -.06, 'void', -5, melody=True, loose=.01, bend=slow, eq=[('hp', 125), ('hs', 1700, -7), ('hs', 3500, -5)])
    p.play('clarinet', song)
    p.track('violin', -19, held('fiddle', 1, .35), .15, 'void', -3, melody=True, loose=.02, bend=dict(slow, attack=.4), eq=[('hp', 180), ('hs', 2000, -7), ('hs', 4000, -6)])
    p.play('violin', song)
    here = [(0, -6), (4, 0), (14, 1), (22, -4), (24, -6)]
    p.track('harp', -17, Q.harp(), .35, 'nave', -7, (.75, -9), auto=here, loose=.006)
    p.play('harp', [n for i, n in enumerate(lamps) if i % 2 == 0])
    p.track('vibraphone', -19, P.vibes(3200, 1.6), -.35, 'nave', -7, (.75, -9), auto=here, loose=.006)
    p.play('vibraphone', [n for i, n in enumerate(lamps) if i % 2])
    breath = [(0, -9), (6, 0), (10, -3), (16, 3), (22, -5), (24, -10)]
    far(p, 'violas', 'violas', -21, sky[:2], .30, breath, eq=[('hs', 3500, -4)])
    far(p, 'violins', 'violins', -22, sky[2:], -.40, breath, eq=[('hs', 3500, -5)])
    far(p, 'pipes', 'soft_organ', -24.5, sky, 0, breath, STILL, eq=[('lp', 2200)])
    far(p, 'bowed', 'bowed', -29, [O.shifted(ln, 12) for ln in sky[1:3]], .1, breath, STILL)
    space(p, old.harm, -17)
    return p


@piece
def hull_song():
    """The ship hums to itself. Cellos, close and dark; a second desk with a bassoon under them; and far bells that answer."""
    p, notes, lines, old = R.song('hull_song', 'Engine Watch', 'The ship hums to itself: cellos, close and dark, a second row under them, and far bells that answer.')
    p.name = 'hull-song-recorded'
    song, high = notes('cello'), lines('strings')
    slow = dict(attack=.22, release=1.2, glide=.04, dip=.16, swell=.5)
    p.track('cello', -11, held('cellos', 1), .08, 'nave', -7, melody=True, loose=.01, bend=slow, eq=[('hp', 58), ('hs', 4000, -4)])
    p.play('cello', song)
    p.track('second', -19.5, held('cellos', 1, .3), -.30, 'nave', -5, loose=.02, bend=TIDE, eq=[('hp', 58), ('hs', 3000, -5)], auto=[(0, -4), (6, 0), (16, -2), (18, -6)])
    p.parts('second', lines('second'))
    p.track('bassoon', -22, held('bassoon', 1, .3), -.10, 'nave', -5, loose=.02, bend=TIDE, eq=[('hp', 52)], auto=[(0, -8), (6, 0), (16, -2), (18, -8)])
    p.parts('bassoon', lines('second'))
    mute = [(0, -8), (6, 0), (12, 2), (18, -9)]
    far(p, 'violas', 'violas', -21.5, high[:2], .40, mute, eq=[('hs', 2800, -6)])
    far(p, 'violins', 'violins', -23.5, high[2:], -.40, mute, eq=[('hs', 2800, -7)])
    space(p, old.harm, -15.5)
    p.track('bells', -23, P.tolls(2200, 8.0), .30, 'void', -2, loose=0)
    p.play('bells', [(b, 6, m + 12, v) for b, d, m, v in notes('bells')])
    p.track('plate', -25, O.drum('gong', length=8), .2, 'void', -3, drum=True, loose=0, eq=[('lp', 1800)])
    p.play('plate', [(b, 6, m, .22) for b, d, m, v in notes('bells')])
    return p


@piece
def gold_and_dust():
    """The star comes up through the dust. Four far horns, wide and calm, over slow strings; at bar eleven the violins open and the light is there."""
    p, notes, lines, old = R.song('gold_and_dust', 'Cluster Sunrise', 'The star comes up through the dust. Far horns, wide and calm, over slow strings.')
    p.name = 'gold-and-dust-recorded'
    song, high, light = notes('horns'), lines('strings'), lines('light')
    p.track('horns', -12, held('horns', 3), -.10, 'void', -5, melody=True, loose=.012, bend=dict(attack=.25, release=1.4, glide=.03, dip=.10, swell=.55), eq=[('hp', 70), ('hs', 3000, -3)])
    p.play('horns', song)
    p.track('horn behind', -21, held('mutedhorn', 1), .40, 'void', -1, loose=.02, bend=CALM, eq=[('hp', 70)])  # the hills say the ends again
    p.play('horn behind', [(b + 4, d, m, v * .6) for b, d, m, v in song if d >= 4 and b < 60])
    up = [(0, -10), (6, 0), (10, 3), (14, 1), (18, -11)]
    far(p, 'violas', 'violas', -19.5, high[:2], .35, up, eq=[('hs', 5000, -2)])
    far(p, 'violins', 'violins', -20.5, high[2:], -.40, up, eq=[('hs', 5000, -3)])
    far(p, 'cellos', 'cellos', -21, [[n for n in high[0]]], .20, up)
    dawn = [(0, -16), (6, -6), (8, -2), (11, 4), (15, -4), (18, -16)]
    far(p, 'pipes', 'soft_organ', -23, light, 0, dawn, STILL, eq=[('lp', 4200)])
    far(p, 'glass', 'glass', -28, [light[1], light[2]], .15, dawn, STILL)
    far(p, 'flutes', 'flute', -25, [[n for n in light[2] if n[0] >= 24], [n for n in light[1] if n[0] >= 32]], -.10, dawn)
    space(p, old.harm, -16)
    p.track('cymbal', -31, O.swell('Percussion/susCymb1-cresc-Long_v1'), .1, 'void', -4, drum=True, loose=0, eq=[('hs', 6000, -5)])
    p.play('cymbal', [(36, 8, 60, .8)])
    return p


@piece
def far_from_every_star():
    """Almost nothing: a pulse like a slow heart, one violin low on its darkest string, and a hum with no breath in it."""
    p, notes, lines, old = R.song('far_from_every_star', 'Interstellar Space', 'Almost nothing: a pulse like a slow heart, one dark string, and a hum that has no breath in it.')
    p.name = 'far-from-every-star-recorded'
    song, hum = notes('bend'), lines('air')
    slow = dict(attack=.6, release=2.0, glide=.06, dip=.10, swell=.6)
    p.track('viola', -11.5, held('violas', 1), .10, 'void', -5, melody=True, loose=.012, bend=slow, eq=[('hp', 115), ('hs', 1800, -4), ('hs', 3200, -5)])
    p.play('viola', song)
    p.track('violin', -17.5, held('fiddle', 1, .35), .02, 'void', -3, melody=True, loose=.02, bend=slow, eq=[('hp', 180), ('hs', 1900, -5), ('hs', 3400, -7)])
    p.play('violin', song)
    p.struck('heart', 'great', -15.5, [(b, d, m, v * .55) for b, d, m, v in notes('heart')], 0, 'void', -8, length=2.0, loose=0, eq=[('lp', 420), ('ls', 70, 4)])
    here = [(0, -10), (5, 0), (13, 0), (18, -11)]
    far(p, 'pipes', 'soft_organ', -21, hum, 0, here, STILL, eq=[('lp', 1500)])
    far(p, 'horns', 'horns', -23.5, hum[:2], -.30, here, eq=[('hs', 2000, -5)])
    far(p, 'cellos', 'cellos', -22.5, hum[:1], .30, here, eq=[('hs', 2400, -5)])
    far(p, 'bowed', 'bowed', -30, [O.shifted(hum[-1], 12)], -.1, [(0, -14), (6, -2), (12, 0), (18, -10)], STILL)
    space(p, old.harm, -15)
    return p


# ================================================================ the loss
@piece
def no_carrier():
    """Signal Lost. A wet finger goes round a glass and holds one note; that is the radio. A grand piano lets a tune fall, a violin says it again. The glass stops. The tune comes back
    with notes missing, and nobody fills the gaps."""
    p, notes, lines, old = R.song('no_carrier', 'Signal Lost', 'One glass note holds while a tune falls. Then the glass stops. The tune comes back with notes missing, and nobody fills the gaps.', target=-18.0)
    p.name = 'no-carrier-recorded'
    p.track('carrier', -28.5, held('glass', 1), 0, 'room', -14, loose=0, bend=dict(attack=1.5, release=.05, glide=.01, dip=0, swell=0), auto=[(0, 0), (10, 2), (18, 3), (36, 3)])
    p.play('carrier', notes('carrier'))
    p.track('piano', -14.5, P.grand(3600, 1.6, 1), .05, 'hall', -8, melody=True, loose=.012)
    p.play('piano', notes('piano'))
    p.track('left', -20.5, P.grand(1800, 1.2), -.15, 'hall', -8, loose=.014)
    p.play('left', notes('left'))
    p.track('violin', -13.5, held('fiddle', 1, .2), .10, 'hall', -7, melody=True, loose=.01, bend=dict(attack=.10, release=.55, glide=.03, dip=.15, swell=.35), eq=[('hp', 180), ('hs', 4500, -5)])
    p.play('violin', notes('violin'))
    p.track('cello', -13.5, held('cellos', 1), -.10, 'nave', -8, melody=True, loose=.012, bend=dict(attack=.14, release=.8, glide=.03, dip=.15, swell=.4), eq=[('hp', 58), ('hs', 3800, -5)])
    p.play('cello', notes('cello'))
    rows = lines('strings')
    here = [(6, -9), (10, 0), (15, 3), (17.9, 3), (18, -2), (20, -3), (28, -6), (36, -8)]
    soft = dict(attack=.5, release=1.8, glide=.02, dip=.12, swell=.25)
    p.track('strings', -21, held('violas', 2), .30, 'hall', -7, auto=here, loose=.012, bend=soft, eq=[('hp', 115), ('hs', 3500, -5)])
    p.parts('strings', [O.fit('violas', ln) for ln in rows[:2] + rows[4:6]])
    p.track('strings high', -22.5, held('violins', 2), -.40, 'hall', -7, auto=here, loose=.012, bend=soft, eq=[('hp', 170), ('hs', 3500, -6)])
    p.parts('strings high', [O.fit('violins', ln) for ln in rows[2:4]])
    p.track('strings low', -22, held('cellos', 2), .15, 'hall', -7, auto=here, loose=.012, bend=soft, eq=[('hp', 58), ('hs', 3500, -5)])
    p.parts('strings low', [O.fit('cellos', ln) for ln in rows[6:]])
    p.track('basses', -19.5, held('basses', 2), .10, 'hall', -9, auto=[(10, 0), (17, 2), (20, -2), (28, -4), (36, -6)], loose=.01, bend=soft, eq=[('hp', 34)])
    p.play('basses', notes('basses'))
    p.track('horn', -20, held('horns', 1), .25, 'nave', -7, loose=.012, bend=CALM, eq=[('hp', 70)])
    p.play('horn', notes('horn'))
    p.struck('fall', 'great', -17, notes('fall'), 0, 'void', -6, players=2, length=4.0, loose=0, eq=[('lp', 900)])
    p.struck('fall plate', 'gong', -25, [(b, 6, 24, .5) for b, *_ in notes('fall')], .1, 'void', -4, length=8, loose=0)
    return p


if __name__ == '__main__':
    R.PIECES.clear()
    R.PIECES.update(PIECES)
    R.main()
