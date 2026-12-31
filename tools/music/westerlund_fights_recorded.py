#!/usr/bin/env python3
"""The battle songs that have no recording yet, played by recorded players: seven for any fight, three for the Congress. The notes come from the songs themselves.

  python3 tools/music/westerlund_fights_recorded.py --bank SAMPLES --out DIR [--only every-gun-recorded]     DIR/music/<piece>.mp3 and DIR/music.json

Order (the Maintainer, 2026-12-31): "i want it to be all with the new recorded instruments. remake the ones that arent". SAMPLES: see westerlund_players.py; never in this repository.
What a synthesizer did, a group does here. A pulse of sixteenths is two rows of bows in turn. Chords that come late are short brass. A choir is trombones, horns and low strings.
"""
import westerlund_factions as F
import westerlund_orchestra as O
import westerlund_players as P
import westerlund_recorded as R
from westerlund_orchestra import FLOOR, NEW, SILK, beside, between, held, shifted, short, slide, swell
from westerlund_score import near, voices

PIECES = {}
FIRM = R.FIRM
BROAD = dict(attack=.10, release=.45, glide=.02, dip=.10, swell=.25)


def fight(fn):
    PIECES[fn.__name__.replace('_', '-') + '-recorded'] = fn
    return fn


def late(line, bar):
    return [n for n in line if n[0] >= bar * 4]


def fall(p, notes, db=-15.0, gong=-21.0):
    """Where the computed song had one deep blow: the great drum, a gong, and a slide of the cellos."""
    p.struck('floor drum', 'great', db, [(b, d, 40, v) for b, d, _, v in notes], 0, 'hall', -11, players=2, length=2.4)
    p.struck('gong', 'gong', gong, [(b, d, m, v * .9) for b, d, m, v in notes], .3, 'hall', -10, length=6)


def crash(p, at, rolls=(), db=-24.0):
    if at:
        p.struck('cymbals', 'cymbals', db, [(4 * b, 1, 60, v) for b, v in at], -.3, 'hall', -10, length=3.2)
    if rolls:
        p.track('cymbal roll', db - 1, swell(NEW + 'susCymb1-cresc-Long_v1'), -.2, 'hall', -10, drum=True, loose=0, eq=[('hs', 6000, -4)])
        p.play('cymbal roll', [(4 * (b - n), 4 * n, 60, v) for b, n, v in rolls])


def turns(p, name, notes, db, pair=('violas', 'violins'), wide=.6, auto=None, ring=.07):
    """Sixteenths: two groups in turn, one on each side, so that every hand has the time it needs."""
    notes = sorted(notes)
    for i, who in enumerate(pair):
        p.bows(f'{name} {"left right".split()[i]}', who, db - i, [n for n in notes if round(n[0] * 4) % 2 == i], (-wide, wide)[i], 'room', -11, ring=ring, auto=auto, eq=SILK if who == 'violins' else ())


def men(p, lines, db, auto=None, room='nave', wet=-6, curve=None):
    """A choir's chord in the hands of cellos, trombones, horns and violas, a desk for each voice."""
    desks = (('cellos', .30), ('trombones', .10), ('horns', -.25), ('violas', .35), ('violins', -.45))
    for (who, pan), ln in zip(desks, lines):
        p.sing(f'men {who}', who, db - 2 * (who == 'trombones'), [(b, d, m, v * .75) for b, d, m, v in ln], pan, room, wet, players=2, bite=None, auto=auto, curve=curve or BROAD, eq=SILK if who == 'violins' else ())


# ================================================================ any fight
@fight
def no_quarter():
    """Fast and cold. The bass talks between the drums; muted and open trumpets with violins have the line that comes late; short brass answers between the beats."""
    p, notes, lines, old = R.song('no-quarter', 'No Quarter', 'Fast and cold. A broken beat, low bows that talk between the drums, and one line that arrives late.')
    song, chords = notes('cold'), notes('late')
    p.shape = [(0, -3), (3.9, -1), (4, -2.5), (12, -.5), (19.9, 0), (20, -4), (23.9, 0), (24, 0), (31.9, 0), (32, 1), (40, 1)]
    p.sing('trumpets', 'trumpets', -14.5, [(b, d, m, v * .86) for b, d, m, v in song], .10, 'hall', -10, melody=True, bite=-3, eq=SILK)
    p.sing('violins', 'violins', -16, song, -.45, 'hall', -9, melody=True, eq=SILK)
    p.sing('horns', 'horns', -17, shifted(late(song, 32), -12, .95), -.20, 'hall', -10, melody=True)
    p.sing('muted', 'muted', -19, song, .30, 'nave', -6, players=1, bite=None)
    P.low(p, notes('sub'), notes('talk'), talk_from=48)
    P.kettle(p, notes('sub'))
    P.kit(p, notes)
    p.struck('taps left', 'snare3', -28, [(b, d, m, v * .6) for b, d, m, v in notes('hats')], -.3, 'room', -12, length=.18, eq=[('hp', 300), ('hs', 6000, -3)])
    for who, db, pan, up in (('horns', -19, -.35, 0), ('trombones', -20.5, .40, -12), ('violas', -20, .30, 0)):
        p.bows(f'late {who}', who, db, O.fit(who, [(b, d, m + (up if m > 64 else 0), v) for b, d, m, v in chords]), pan, 'hall', -10, players=2, ring=.10, auto=[(4, -2), (12, 0), (20, -30), (24, .5)])
    p.carpet('air', 'violas', -22.5, beside(lines('air')[:2], song), .30, auto=[(0, 3), (4, -5), (12, -2), (20, 4), (24, -3), (40, -2)])
    p.carpet('air high', 'violins', -25, beside(lines('air')[-1:], song), -.30, trem=False, auto=[(0, 2), (4, -6), (12, -3), (20, 3), (24, -4)])
    fall(p, notes('drop'))
    crash(p, ((24, .9), (32, .8)), ((4, 1.5, .7), (24, 3, .9)))
    return p


@fight
def every_gun():
    """The whole line fires. Horns, then horns and trumpets climb; low horns and trombones double them an octave down; four rows of bows never rest."""
    p, notes, lines, old = R.song('every-gun', 'Full Broadside', 'The whole line fires. Horns climb one step at a time, a second row of brass stands under them, and the drums never rest.')
    song, under = notes('horns'), notes('low horns')
    p.shape = [(0, -5), (3.9, -3), (4, -2.5), (12, -.5), (20, .5), (27.7, 1), (28, -1), (32, -4)]
    p.sing('horns', 'horns', -12, song, -.25, 'nave', -8, players=3, melody=True, bite=-2, curve=BROAD)
    p.sing('trumpets', 'trumpets', -16, [(b, d, m, v * .88) for b, d, m, v in late(song, 12)], .15, 'nave', -9, melody=True, bite=-3, curve=BROAD, eq=SILK)
    p.sing('violins', 'violins', -18.5, shifted(late(song, 20), 12, .9), -.50, 'hall', -9, curve=BROAD, eq=SILK)
    p.sing('trombones', 'trombones', -16.5, under, .30, 'nave', -9, soft=.08, bite=-3, curve=BROAD)
    men(p, beside(lines('choir')[:4], song), -19.5, [(4, -10), (12, 0), (28, 1), (30, -6)])
    P.low(p, notes('sub'))
    engine = notes('engine')
    p.bows('engine', 'cellos', -16.5, engine, .35, 'room', -10, players=3, ring=.10, auto=[(0, -4), (4, 0), (28, 0), (32, -8)])
    p.bows('engine low', 'basses', -17, shifted(engine, -12), .15, 'room', -11, players=3, ring=.12, eq=[('ls', 85, 4)], auto=[(0, -4), (4, 0), (32, -8)])
    p.bows('engine brass', 'trombones', -21, late(engine, 12), .45, 'hall', -12, players=1, ring=.08)
    wires = notes('wires')
    p.bows('wires left', 'violas', -19.5, wires, -.60, 'room', -11, ring=.10, auto=[(0, -9), (4, 0), (28, 0), (32, -10)])
    p.bows('wires right', 'violins', -21.5, shifted([n for n in wires if n[0] >= 48], 12), .60, 'room', -11, ring=.10, auto=[(12, -3), (20, 0), (28, 0), (32, -12)], eq=SILK)
    P.kettle(p, [n for n in notes('sub') if round(n[0] * 2) % 4 == 0])
    p.struck('foot', 'foot', -13.5, notes('kick'), 0, 'room', -13, length=.9, eq=[('ls', 75, 5)])
    p.struck('great', 'great', -16, [n for n in notes('kick') if n[0] % 4 == 0], 0, 'hall', -11, players=3, length=1.8)
    p.struck('snare', 'backbeat', -13.5, [(b, d, m, v * .9) for b, d, m, v in notes('snare')], .05, 'hall', -9, length=.9, eq=[('hs', 6000, -2)])
    toms = notes('toms')
    p.struck('toms low', 'low_tom', -19, toms[::2], .45, 'hall', -10, players=2, length=.8)
    p.struck('toms high', 'high_tom', -19, toms[1::2], -.45, 'hall', -10, players=2, length=.7)
    fall(p, notes('floor'), -15.5)
    crash(p, ((4, .7), (12, .95), (20, .95), (28, .9)), ((12, 2, .8), (28, 2, 1)), -22.5)
    return p


@fight
def blackout_run():
    """Run dark, run fast. The engine is four rows of short bows that hand the sixteenths around; violins and one horn carry the light."""
    p, notes, lines, old = R.song('blackout-run', 'Night Interception', 'Run dark, run fast. Four rows of bows hand an engine around that never lets go, and above them goes a tune like a light on wet steel.')
    song, run = notes('light'), notes('engine')
    p.shape = [(0, -5), (3.9, -3), (4, -2), (11.7, -1), (12, 0), (20, .5), (24, -1), (28, -5)]
    p.sing('violins', 'violins', -13.5, song, -.35, 'nave', -8, players=3, melody=True, bite=-4, curve=BROAD, eq=[('hs', 6500, -3)])
    p.sing('horn', 'horns', -16.5, shifted(song, -12), .20, 'nave', -8, players=2, melody=True, bite=-4, curve=BROAD)
    p.sing('fiddle', 'fiddle', -19, song, .10, 'nave', -7, players=1, bite=None, melody=True, curve=BROAD, eq=SILK)
    turns(p, 'engine', run, -16.5, ('violas', 'violins'), .65, [(0, -3), (4, 0), (12, -1.5), (20, 1), (28, -5)])
    turns(p, 'engine low', shifted([n for n in run if n[0] >= 16], -12), -18.5, ('cellos', 'violas'), .30, [(4, -2), (12, 0), (20, 1), (28, -5)])
    p.track('hammers', -23, R.piano(3000, .10), 0, 'cabin', -15, loose=0, auto=[(0, 0), (4, -3), (28, -3)])
    p.play('hammers', [n for n in run if round(n[0] * 4) % 4 == 0])
    P.low(p, notes('sub'))
    p.sing('wide', 'cellos', -19.5, notes('wide'), .35, 'hall', -10, bite=None, auto=[(0, -8), (4, -3), (12, 0), (20, 2), (24, -2), (28, -8)], curve=BROAD)
    p.carpet('sky', 'violas', -21.5, beside(lines('sky')[:2], song), .35, trem=False, auto=[(0, 2), (4, -3), (12, 0), (20, 2), (28, 0)])
    p.carpet('sky high', 'violins', -24.5, beside(lines('sky')[2:], song), -.35, auto=[(0, -2), (4, -6), (12, -2), (20, 1), (24, -2), (28, -6)])
    P.kettle(p, [n for n in notes('sub') if n[0] % 4 == 0], -18)
    p.struck('foot', 'foot', -12.5, notes('kick'), 0, 'room', -14, length=.7, eq=[('ls', 75, 5)])
    p.struck('snare', 'backbeat', -14.5, [(b, d, m, v * .85) for b, d, m, v in notes('snare')], .05, 'hall', -9, length=.8, eq=[('hs', 6000, -2)])
    p.struck('hats', 'hat', -28, notes('hats'), .25, 'room', -13, length=.3, eq=[('hp', 400), ('hs', 9000, -3)])
    p.struck('toms', 'low_tom', -18, notes('toms'), -.3, 'hall', -9, players=2, length=.9)
    fall(p, notes('floor'), -16)
    crash(p, ((12, .8), (20, .9)), ((12, 2, .8), (20, 1.5, .8)))
    return p


@fight
def teeth():
    """For enemies that are not human. Three, three, two. The throat is a didgeridoo with tuba and low trombones; strings crawl by quarter tones; bones are wood on rims."""
    p, notes, lines, old = R.song('teeth', 'Hostile Contact', 'For enemies that are not human. A limping beat, a throat of wood and brass that speaks, and strings that crawl.')
    throat, jaw, crawl = notes('throat'), notes('jaw'), lines('crawl')
    p.shape = [(0, -4), (4, -2.5), (12, -.5), (19.6, .5), (20, -5), (23.6, -1), (24, .5), (28, .5)]
    p.track('didgeridoo', -13.5, P.breather(), -.10, 'hall', -10, loose=.004, eq=[('hp', 45)], melody=True)
    p.play('didgeridoo', throat)
    p.sing('throat brass', 'trombones', -17, [(b, d, m + 12 * (m < 34), v * .95) for b, d, m, v in throat], .25, 'hall', -10, players=2, bite=0, curve=dict(attack=.05, release=.2, glide=.02, dip=.1, swell=.5), melody=True)
    p.sing('throat tuba', 'tuba', -17.5, throat, -.25, 'hall', -11, players=1, bite=-1, curve=dict(attack=.05, release=.2, glide=.02, dip=.1, swell=.5))
    p.track('throat falls', -20, slide('cellos', 5, .8), .2, 'hall', -9, drum=True, loose=0, eq=[('hp', 45)])
    p.play('throat falls', [(b + d - .5, 1, m + 12, v) for b, d, m, v in throat])
    on = [(0, -30), (8, -30), (8.1, 0), (20, -30), (24, 1), (28, 1)]
    p.bows('jaw', 'cellos', -16.5, [(b, d, m, v) for b, d, m, v in shifted(jaw, 12)], .40, 'room', -11, players=3, ring=.10, auto=on)
    p.bows('jaw low', 'basses', -16.5, jaw, .15, 'room', -12, players=3, ring=.12, auto=on, eq=[('ls', 85, 4)])
    p.bows('jaw brass', 'trombones', -19.5, [(b, d, m, v) for b, d, m, v in shifted(jaw, 12)], .50, 'room', -12, players=2, ring=.06, auto=on)
    rise = [(0, -8), (4, -3), (19.9, 3), (20, -8), (24, 2), (28, 2)]
    creep = dict(attack=.6, release=.4, glide=.8, dip=0, swell=.6)
    p.track('crawl', -19, held(O.TREM['violas'], 2), .35, 'nave', -7, auto=rise, bend=creep, eq=[('hp', 115), *SILK])
    p.parts('crawl', crawl[:2])
    p.track('crawl high', -21, held('violins', 3), -.45, 'nave', -6, auto=rise, bend=creep, eq=[('hp', 170), *SILK])
    p.parts('crawl high', [crawl[0], crawl[2], shifted(crawl[0], .5, .8)])
    p.track('crawl low', -20, held('cellos', 2), .15, 'nave', -7, auto=rise, bend=creep, eq=[('hp', 58)])
    p.parts('crawl low', [shifted(crawl[1], 0)])
    p.track('rim', -27, held('glass', 1), 0, 'void', -4, auto=[(0, 0), (4, -4), (19, 0), (20, 3), (24, -6), (28, -6)], bend=creep)
    p.parts('rim', [[(0, 16, 71, .7)], [(0, 16, 71.5, .6)], [(80, 14, 78, .7)], [(80, 14, 77.4, .7)]])
    P.low(p, [n for n in notes('sub') if n[1] < 8])
    p.sing('dark', 'basses', -19, [(b, d, near(m % 12, 35), v) for b, d, m, v in notes('sub') if d >= 8], .1, 'nave', -8, bite=None, curve=dict(attack=1.2, release=1.0, glide=.02, dip=0, swell=.4))
    p.struck('one', 'great', -12.5, notes('one'), 0, 'hall', -11, players=2, length=1.3, eq=[('ls', 70, 4)])
    p.struck('one skin', 'low_tom', -17, notes('one'), 0, 'hall', -11, players=2, length=.8)
    p.struck('two', 'tenors', -14.5, notes('two'), .1, 'nave', -8, players=3, length=1.0)
    p.struck('two rim', 'backbeat', -20, notes('two'), .1, 'nave', -7, length=.7, eq=[('hs', 5000, -5)])
    p.struck('bones', 'bones', -23, notes('bones'), -.35, 'room', -9, length=.25, eq=[('hs', 6000, -4)])
    fall(p, notes('floor'), -15)
    return p


@fight
def black_doors():
    """Slow and heavy. A foot falls, a wall answers. Eight horns speak from behind it; low bows grow under them until the doors are open."""
    p, notes, lines, old = R.song('black-doors', 'Heavy Advance', 'Slow and heavy. Something very large walks, and brass answers from behind a wall.')
    song = notes('brass')
    p.shape = [(0, -4), (1.7, -3), (2, -2.5), (6, -1.5), (9.7, -.5), (10, .8), (15.9, 1), (16, -2), (20, -5)]
    p.sing('horns', 'horns', -11.5, song, -.20, 'nave', -6, players=4, melody=True, bite=-2, curve=BROAD)
    p.sing('trombones', 'trombones', -14.5, [(b, d, m, v * .9) for b, d, m, v in late(song, 10)], .30, 'nave', -7, players=2, melody=True, soft=.1, bite=-3, curve=BROAD)
    p.sing('trumpets far', 'trumpets', -21, shifted(late(song, 10), 12, .7), .10, 'void', -4, players=2, bite=None, curve=BROAD, eq=SILK)
    men(p, lines('men'), -18.5, [(0, -6), (10, 1), (16, -3), (20, -6)], 'void', -5)
    doors = notes('doors')
    p.sing('doors', 'cellos', -15, doors, .35, 'hall', -10, players=3, bite=0, curve=dict(attack=.05, release=.25, glide=.02, dip=.15, swell=.35), auto=[(0, -4), (2, -2), (10, 1.5), (16, -2), (20, -4)])
    p.sing('doors low', 'basses', -15, shifted(doors, -12), .10, 'hall', -11, players=3, bite=0, curve=dict(attack=.05, release=.25, glide=.02, dip=.15, swell=.35), eq=[('ls', 85, 4)], auto=[(0, -2), (10, 1), (20, -2)])
    p.sing('doors brass', 'trombones', -20, [n for n in doors if 40 <= n[0] < 64], .45, 'hall', -11, bite=-1, curve=FIRM)
    P.low(p, notes('sub'))
    p.track('pedal', -21, held('soft_pedal', 1), 0, 'nave', -9, loose=0, bend=dict(attack=.3, release=.6, glide=.01, dip=0, swell=0))
    p.play('pedal', [(b, d, P.tone(m, 30), v) for b, d, m, v in notes('sub') if d >= 1])
    p.struck('foot', 'great', -11, notes('foot'), 0, 'nave', -9, players=3, length=2.6, eq=[('ls', 70, 5)])
    p.struck('foot skin', 'low_tom', -17, notes('foot'), 0, 'nave', -10, players=2, length=1.2)
    p.struck('wall', 'tenors', -14.5, notes('wall'), -.15, 'void', -7, players=4, length=1.6)
    p.struck('wall rim', 'backbeat', -21, notes('wall'), -.15, 'void', -4, length=.8, eq=[('hs', 5000, -5)])
    p.struck('hands', 'high_tom', -23, notes('hands'), .35, 'hall', -10, players=2, length=.5)
    P.kettle(p, [n for n in notes('sub') if n[0] % 4 == 0], -16.5)
    p.track('bell', -21, P.tolls(2600, 6.0), .2, 'void', -4, loose=0)
    p.play('bell', [(b, 5, P.tone(m, 54), v) for b, d, m, v in notes('bell')])
    p.struck('gong', 'gong', -19, notes('bell'), .25, 'void', -6, length=7)
    p.struck('floor', 'great', -14, notes('floor'), 0, 'void', -8, players=3, length=3.5)
    crash(p, ((10, .8),), ((2, 1, .6), (10, 1, .9)), -25)
    return p


@fight
def nothing_between_us():
    """A machine breathes. Drums as large as rooms walk in half time under torn low brass. Four low horns say one theme of seven notes. Then one held note, and the last blow."""
    p, notes, lines, old = R.song('nothing-between-us', 'Nothing Between Us', 'Drums as large as rooms, torn low brass, four low horns with one theme. Then nearly nothing, and the last blow.')
    song, throat = notes('horns'), notes('throat')
    p.shape = [(0, -5), (4, -2), (11.7, -1), (12, .3), (19.8, 1), (20, -8), (23.6, -4), (24, 1.5), (28, 1.5)]
    p.sing('horns', 'horns', -11.5, song, -.25, 'nave', -8, players=4, melody=True, bite=-1, curve=BROAD)
    p.sing('tuba horns', 'tuba', -17, song, .10, 'nave', -9, players=1, melody=True, bite=-3, curve=BROAD)
    p.sing('trombones above', 'trombones', -16.5, shifted(song, 12, .9), .35, 'nave', -8, soft=.05, bite=-3, curve=BROAD, melody=True)
    p.sing('throat', 'trombones', -16.5, [(b, d, m, v) for b, d, m, v in throat], .45, 'hall', -12, players=2, bite=0, curve=dict(attack=.03, release=.12, glide=.02, dip=.2, swell=.4))
    p.track('throat falls', -21, slide('cellos', 7, .6), .3, 'hall', -10, drum=True, loose=0, eq=[('hp', 45)])
    p.play('throat falls', [(b, d, m + 12, v) for b, d, m, v in throat if v >= 1])
    grow = [(0, -3), (4, 0), (20, -20), (23.9, -10), (24, 1), (28, 1)]
    engine = notes('engine')
    p.sing('engine', 'cellos', -15.5, engine, .35, 'room', -11, players=3, bite=1.5, auto=grow, curve=FIRM, least=.3)
    p.bows('engine low', 'basses', -15.5, shifted(engine, -12), .10, 'room', -12, players=3, ring=.14, auto=grow, eq=[('ls', 85, 4)])
    P.low(p, notes('sub'))
    men(p, lines('men')[:3], -18.5, [(4, -8), (12, 0), (20, -30), (24, 1), (28, 1)], 'void', -6)
    wires = notes('wires')
    p.bows('wires', 'violas', -20.5, wires, -.55, 'room', -11, ring=.10, auto=[(4, -6), (8, 0), (12, 1), (20, -30), (24, 1)])
    p.bows('wires high', 'violins', -22.5, shifted([n for n in wires if n[0] >= 48], 12), .55, 'room', -11, ring=.09, auto=[(12, 0), (20, -30), (24, 1)], eq=SILK)
    p.sing('one', 'cellos', -20, notes('one'), 0, 'void', -5, players=1, bite=None, curve=dict(attack=1.2, release=1.2, glide=.02, dip=.1, swell=.6))
    p.struck('foot', 'great', -12, notes('kick'), 0, 'hall', -12, players=3, length=1.6, eq=[('ls', 70, 5)])
    p.struck('wall', 'tenors', -12.5, notes('wall'), 0, 'nave', -8, players=4, length=1.6)
    p.struck('wall low', 'great', -14, notes('wall'), 0, 'nave', -9, players=2, length=2.0)
    p.struck('wall rim', 'backbeat', -18, notes('wall'), .05, 'nave', -7, length=.9, eq=[('hs', 6000, -3)])
    small = notes('small')
    p.struck('small high', 'high_tom', -20, small[::2], -.4, 'hall', -10, players=2, length=.5)
    p.struck('small low', 'low_tom', -20, small[1::2], .4, 'hall', -10, players=2, length=.6)
    P.kettle(p, [n for n in notes('sub') if n[1] > 1], -16.5)
    fall(p, notes('floor'), -14)
    p.struck('steel', 'gong', -21, notes('steel'), -.2, 'void', -6, length=6)
    crash(p, ((12, .8), (24, .95)), ((12, 2, .8), (24, 2, 1)))
    return p


@fight
def the_weight_comes_down():
    """One blow and near silence. Then a gallop as heavy as a hull, and a theme that comes from the top down, over one low D that does not move while the chords turn against it."""
    p, notes, lines, old = R.song('the-weight-comes-down', 'Bombardment', 'Something enormous falls on them: one blow, near silence, then a gallop as heavy as a hull.')
    song = notes('horns')
    main = [n for n in song if n[0] >= 24]
    p.sing('horns', 'horns', -12, song, -.20, 'nave', -8, players=4, melody=True, bite=-2, curve=BROAD)
    p.sing('tear', 'trombones', -14, notes('tear'), .30, 'nave', -8, players=2, melody=True, bite=-2, curve=BROAD)
    p.sing('trumpets', 'trumpets', -16, [(b, d, m, v * .85) for b, d, m, v in main if b >= 56 and m >= 60], .10, 'nave', -8, players=2, melody=True, bite=-4, curve=BROAD, eq=SILK)
    p.sing('violins', 'violins', -18, [n for n in main if n[0] >= 56], -.50, 'hall', -8, players=3, bite=None, curve=BROAD, eq=SILK)
    if notes('trumpets'):
        p.sing('calls', 'trumpets', -17, notes('trumpets'), .25, 'nave', -9, bite=-2, eq=SILK)
    p.bows('cellos', 'cellos', -13.5, notes('cellos'), .30, 'room', -10, players=3, ring=.10)
    p.bows('violas', 'violas', -17.5, shifted([n for n in notes('cellos') if n[0] >= 24], 12), -.35, 'room', -10, players=3, ring=.08)
    p.bows('basses', 'basses', -14, notes('basses'), .10, 'room', -11, players=3, ring=.14, eq=[('ls', 85, 5)])
    if notes('violas'):
        p.bows('violas two', 'violas', -18, notes('violas'), -.5, 'room', -11, players=3, ring=.08)
    p.sing('engine', 'basses', -20, notes('engine'), 0, 'hall', -10, bite=None, curve=BROAD)
    p.track('air', -23, held('soft_pedal', 1), 0, 'nave', -7, loose=0, bend=dict(attack=1.0, release=1.5, glide=.01, dip=0, swell=.2))
    p.play('air', notes('air'))
    blow = dict(attack=.02, release=.20, glide=.01, dip=.35, swell=0)
    p.sing('bones', 'trombones', -15, notes('bones'), .45, 'hall', -10, players=2, bite=1, curve=blow)
    p.sing('bones horns', 'horns', -18, notes('bones'), -.45, 'hall', -10, players=2, bite=0, curve=blow)
    p.sing('tuba', 'tuba', -15, [(b, d, m, v) for b, d, m, v in notes('tuba')], .05, 'hall', -11, players=1, bite=0, curve=blow)
    p.sing('tuba low', 'basses', -17, [(b, d, m - 12 * (m >= 40), v) for b, d, m, v in notes('tuba')], .1, 'hall', -11, bite=0, curve=BROAD, eq=[('ls', 85, 4)])
    choir = beside(lines('choir'), song) if lines('choir') else []
    men(p, choir[:3], -18, None, 'nave', -7)
    p.struck('kick', 'great', -11.5, notes('kick'), 0, 'hall', -11, players=3, length=1.8, eq=[('ls', 70, 5)])
    three, small = notes('three'), notes('small')
    p.struck('three', 'low_tom', -15.5, three, -.15, 'hall', -11, players=3, length=.7)
    p.struck('three skin', 'tenors', -18, three, .15, 'hall', -11, players=2, length=.7)
    p.struck('small', 'snare3', -24, small, .30, 'room', -10, players=2, length=.3, eq=[('hs', 6000, -3)])
    p.track('hull', -13, R.door, 0, 'hall', -10, drum=True, loose=0)
    p.play('hull', [(b, d, m, v) for b, d, m, v in notes('hull')])
    P.kettle(p, [n for n in notes('basses') if n[0] % 2 == 0] + notes('tuba'), -16.5)
    fall(p, notes('floor'), -14.5, -19.5)
    crash(p, ((14, .9), (23, .95), (29, .95)), ((14, 1, .8), (23, 1, 1), (29, 1, .9)), -23)
    return p


# ================================================================ the Congress: five who speak as one
def pulse(p, notes, db, room='room', wet=-12, auto=None, ring=.06):
    """Five short voices, each with its own place around your head. They are five different players now, and all five pluck the same string."""
    for i, (pan, who) in enumerate(zip(F.TIPS, ('clarinet', 'violas', 'oboe', 'violins', 'clarinet'))):
        n = notes(f'tip{i}')
        p.bows(f'mind {i + 1}', who, db - 1 * (who == 'oboe'), n, pan, room, wet, players=1 if who in ('clarinet', 'oboe') else 2, ring=ring, auto=auto, eq=SILK if who in ('violins', 'oboe') else ())
        p.track(f'pluck {i + 1}', db - 3, short(O.PLUCK['violas'], 2, .22), pan, room, wet, auto=auto, loose=.001, eq=[('hp', 115)])
        p.play(f'pluck {i + 1}', O.fit('violas', n))
        p.tracks[f'mind {i + 1}']['loose'] = .001


def assembly(p, lines, db, auto=None, wet=-8, room='nave'):
    """Five minds that say one thing. An organ has no breath and no shake; low brass and violas give it a body."""
    gate = dict(attack=.02, release=.08, glide=.002, dip=0, swell=0)
    p.track('minds', db - 2, held('soft_organ', 1), 0, room, wet, auto=auto, loose=0, bend=gate, eq=[('hs', 4000, -3)])
    p.parts('minds', lines)
    p.track('minds open', db - 5, held('organ', 1), 0, room, wet, auto=auto, loose=0, bend=gate, eq=[('lp', 2600)])
    p.parts('minds open', lines)
    for (who, pan), ln in zip((('cellos', .35), ('trombones', .15), ('horns', -.25), ('violas', .45), ('horns', -.45)), lines):
        name = f'minds {who}' + (' two' if pan == -.45 else '')
        p.sing(name, who, db - 1.5 * (who == 'trombones'), [(b, d, m, v * .8) for b, d, m, v in ln], pan, room, wet, players=2, bite=-3, auto=auto, curve=FIRM)


@fight
def quorum():
    """One player, two, three, four, five. Nothing hurries, and each time it stops dead. The five long voices enter one after the other in the quiet part."""
    p, notes, lines, old = R.song('quorum', 'Roll Call', 'They count who is there: one player, two, three, four, five. Nothing hurries, and each time it stops dead.')
    p.shape = [(0, -4), (4, -3), (12, -1), (19.3, 0), (20, -3), (23.6, -.5), (24, 1), (32, 1)]
    pulse(p, notes, -15.5, 'hall', -9, ring=.10)
    assembly(p, lines('minds'), -19, [(0, -30), (8, -4), (12, 0), (20, 3), (24, -1), (32, -1)], -6, 'void')
    P.low(p, notes('sub'))
    talk = notes('talk')
    p.sing('cellos', 'cellos', -17.5, talk, .35, 'room', -10, bite=1, least=.17, curve=FIRM)
    p.bows('basses', 'basses', -18, shifted(talk, -12), .15, 'room', -11, players=3, ring=.10, eq=[('ls', 85, 3)])
    P.kettle(p, notes('sub'), -17)
    P.kit(p, notes, 0, -29)
    p.struck('rim', 'snare1', -27, notes('ghost'), -.3, 'hall', -9, length=.3)
    fall(p, notes('drop'), -14.5, -20)
    p.track('toll', -24, P.tolls(3000, 4.0), 0, 'void', -4, loose=0)  # the chair opens each count
    p.play('toll', [(4 * b, 3, 62, v) for b, v in ((0, .5), (4, .6), (12, .6), (20, .7), (24, .7))])
    return p


@fight
def the_ayes_have_it():
    """Five short notes run around your head and stop. The broken beat and the low bows talk under them. Muted trumpets and violins have the cold line, and at the end five speak it together."""
    p, notes, lines, old = R.song('the-ayes-have-it', 'Majority Vote', 'Five short notes run around your head and stop. A broken beat, low bows that talk between the drums, and one cold line that comes late.')
    song = notes('cold')
    p.shape = [(0, -2), (3.8, -1), (4, -2), (12, -1), (19.9, -.5), (20, -3), (23.4, -1), (24, 0), (32, .5), (40, 1), (48, 1)]
    pulse(p, notes, -16.5, auto=[(0, 2), (4, 0), (12, -2.5), (20, -30), (24, 1), (32, -1.5), (46, 1)])
    p.sing('violins', 'violins', -14.5, song, -.35, 'nave', -9, players=2, melody=True, bite=-3, curve=FIRM, eq=[('hs', 6500, -3)])
    p.sing('muted', 'muted', -16.5, song, .15, 'nave', -8, players=2, melody=True, bite=None, curve=FIRM, eq=SILK)
    p.sing('trumpets', 'trumpets', -17.5, [(b, d, m, v * .84) for b, d, m, v in late(song, 32)], .25, 'nave', -9, melody=True, bite=-4, curve=FIRM, eq=SILK)
    p.sing('horns', 'horns', -17, shifted(late(song, 32), -12), -.15, 'nave', -9, melody=True, bite=-3, curve=FIRM)
    assembly(p, lines('minds'), -19.5, [(0, -30), (12, -3), (20, 3), (24, 0), (32, 1), (48, 1)])
    P.low(p, notes('sub'), notes('talk'), talk_from=48, curve=FIRM)
    P.kettle(p, notes('sub'))
    P.kit(p, notes)
    fall(p, notes('drop'))
    crash(p, ((24, .8), (32, .8), (47, .9)), ((24, 3, .8),), -25)
    return p


@fight
def motion_to_adjourn():
    """The vote is over. Five blows of everybody and silence, each time one step higher; between them everything runs."""
    p, notes, lines, old = R.song('motion-to-adjourn', 'Final Session', 'Five blows and silence, again and again, each time one step higher. Between them everything runs.')
    song = notes('cold')
    chants = [ln for ln in lines('minds')]
    blows = [n for ln in chants for n in ln if n[0] < 64 and n[1] < .6]
    p.shape = [(0, 0), (4, 0), (12, .5), (15.8, .5), (16, -4), (23.7, -1), (24, -.5), (36, .3), (48, 1)]
    pulse(p, notes, -16.5, auto=[(0, 1), (16, -2), (20, 0), (24, -1), (48, -1)])
    for name, who, db, pan, low_, high_ in (('blow horns', 'horns', -16, -.40, 50, 70), ('blow bones', 'trombones', -16, .40, 48, 62), ('blow trumpets', 'trumpets', -18, .15, 60, 80), ('blow violas', 'violas', -17, .55, 50, 75), ('blow violins', 'violins', -18.5, -.60, 62, 80)):
        hit = [(b, .3, m, v) for b, d, m, v in blows if low_ <= m <= high_]
        p.bows(name, who, db, hit, pan, 'hall', -10, players=2, ring=.12, eq=SILK if who in ('violins', 'trumpets') else ())
        p.tracks[name]['loose'] = .001
    p.track('blow hammers', -18, R.piano(5000, .2), 0, 'hall', -12, loose=0)
    p.play('blow hammers', [(b, .3, m, v) for b, d, m, v in blows] + [(b, .3, m - 24, v) for b, d, m, v in blows if m < 56])
    p.sing('violins', 'violins', -14, song, -.40, 'nave', -9, players=3, melody=True, bite=-3, curve=FIRM, eq=[('hs', 6500, -3)])
    p.sing('trumpets', 'trumpets', -15.5, [(b, d, m, v * .88) for b, d, m, v in song], .15, 'nave', -9, melody=True, bite=-3, curve=FIRM, eq=SILK)
    p.sing('horns', 'horns', -16, shifted(song, -12), -.15, 'nave', -9, melody=True, bite=-3, curve=FIRM)
    p.sing('muted', 'muted', -19, late(song, 36), .45, 'nave', -8, players=1, bite=None, curve=FIRM, eq=SILK)
    assembly(p, [[n for n in ln if n[0] >= 64 or n[1] >= .6] for ln in chants if any(n[0] >= 64 or n[1] >= .6 for n in ln)], -19.5, [(0, 0), (16, -4), (24, 0), (48, 1)])
    P.low(p, notes('sub'), notes('talk'), talk_from=0, curve=FIRM)
    P.kettle(p, notes('sub'))
    P.kit(p, notes)
    if notes('ride'):
        p.struck('ride', 'open_hat', -31, notes('ride'), -.35, 'hall', -12, length=.5, eq=[('hp', 500), ('hs', 8000, -4)])
    fall(p, notes('drop'))
    crash(p, ((24, .95), (36, .9), (46, .95)), ((24, 3, 1),), -24)
    return p


if __name__ == '__main__':
    R.PIECES.clear()
    R.PIECES.update(PIECES)
    R.main()
