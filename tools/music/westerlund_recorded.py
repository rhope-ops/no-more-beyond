#!/usr/bin/env python3
"""The Navy, ASI and the Golden Federation, played by an orchestra of recordings. The notes come from the songs themselves (westerlund_factions_cold.py, westerlund_score.py).

  python3 tools/music/westerlund_recorded.py --bank SAMPLES --out DIR [--only blast-doors-recorded]     DIR/music/<piece>.mp3 and DIR/music.json
  python3 tools/music/westerlund_recorded.py --bank SAMPLES --score                                     the notes only

Order (the Maintainer, 2026-12-31): "i want it to be all with the new recorded instruments. remake the ones that arent". SAMPLES: see westerlund_orchestra.py; never in this
repository. Besides the orchestra: the upright piano of Versilian Studios and the organ of Ivy Audio (Simon Dalzell), both from the same library.

The library has no choir. Where men sang, trombones, bassoon and cellos hold the chord. ASI stays a machine by the way the players play: nobody is early or late, nothing
swells, nothing shakes, a hammered piano doubles the bows, and an organ, which never breathes, holds the floor. No tone here comes out of a computer.
"""
import re
import sys
import numpy as np
import westerlund_calm as C  # takes --bank out of the command line
import westerlund_factions as F
import westerlund_factions_cold as cold
import westerlund_orchestra as O
import westerlund_players as P
import westerlund_quiet as Q  # adds flute, oboe and bassoon to the tables of players
import westerlund_score as W
import westerlund_storm_score as S
import westerlund_war as WAR
from westerlund_calm import F32, SR, V, stretch
from westerlund_orchestra import FLOOR, HELD, NEW, OLD, SHORT, SILK, SPAN, TREM, Band, beside, between, drum, held, kettles, placed, shifted, short, slide, stroke, swell
from westerlund_score import near, voices

PIECES = {}
STRICT = dict(attack=.006, release=.03, glide=.001, dip=0, swell=0)  # a machine: on, off
FIRM = dict(attack=.03, release=.18, glide=.01, dip=.12, swell=.10)

HELD.update(muted='Brass/Trumpet/straightM-sus', organ='organ', pedal='pedal', fiddle='Strings/Solo Violin/Arco Vib', mutedhorn='Brass/F Horn/mute')
SHORT.update(fiddle='Strings/Solo Violin/spic', mutedhorn='Brass/F Horn/stac')
SPAN.update(muted=(56, 84), organ=(36, 96), pedal=(24, 54), fiddle=(55, 93), mutedhorn=(35, 74))
FLOOR.update(muted=150, organ=60, pedal=26, fiddle=180, mutedhorn=70)


# ================================================================ more players
def shelf():
    """Players whose files carry other names. The library numbers the organ by its keys: manual 1 is C2, pedal 1 is C1."""
    for who, stop, zero, hall in (('organ', 'Man3Open', 35, 'Loud'), ('pedal', 'Pedal', 23, 'Loud')):
        if who not in C.MEMORY:
            C.MEMORY[who] = [(zero + int(re.search(r'_(\d+)\.wav', f.name)[1]), 1, f) for f in sorted((C.BANK / 'Keys/Organ' / hall).glob(f'Rode_{stop}_*.wav'))]
    if HELD['fiddle'] not in C.MEMORY:  # one violin; its octaves are written as they are, and its layers are called p and f
        C.MEMORY[HELD['fiddle']] = [(C.KEYS[f.name.split('_')[2][0]] + 12 * int(f.name.split('_')[2][-1]) + 12, 1 + f.stem.endswith('_f'), f) for f in sorted((C.BANK / HELD['fiddle']).glob('*.wav'))]


def piano(dark=5000, ring=.5):
    """An upright piano, struck. The hammer is the point; `ring`: how long the string sounds after the written end (s)."""
    rows = []
    for f in sorted((C.BANK / 'Keys/Upright Nr1').glob('*.wav')):
        k = f.name.split('_')
        rows.append((C.KEYS[k[1][0]] + 12 * int(k[1][1]) + 12, ('pp', 'mf', 'f').index(k[2]), f))

    def play(m, d, v, seed, **_):
        want = 0 if v < .4 else (1 if v < .72 else 2)
        root, _, f = min(rows, key=lambda r: (abs(r[0] - m), abs(r[1] - want), str(r[2]) if seed % 2 else str(r[2])[::-1]))
        x, half, _ = stroke(f)
        q = 2 ** ((m - root) / 12)
        n = min(int(x.shape[1] / q), int((d + ring) * SR))
        return V.fade(V.eq(placed(stretch(x, q, 0, n), int(half / q)), ('lp', dark, 0, .7)) * v ** 1.3, .0004, ring * .8)
    return play


# A hangar door: great drum and tenors under a gong that a hand stops, an anvil two octaves down and a low cluster of the piano. (file, level, semitones, seconds)
DOOR = ((OLD + 'drums/bass/bdrum_fff_1', 1.0, -3, .55), (OLD + 'drums/tenor/tenor_lower/tenor_fff_1', .55, -5, .40), (OLD + 'varMetal/Gong/gong_hit_ff', .50, -4, .42),
        (NEW + 'Anvil_Hit1_v3_Sum', .20, -22, .30), (NEW + 'BrakeDrum1_Hammer_v3_Sum', .16, -17, .28), ('Keys/Upright Nr1/UR1_C1_f_RR1', .55, 0, .45), ('Keys/Upright Nr1/UR1_C1_f_RR2', .45, 1, .45))


def door(m, d, v, seed, **_):
    """Steel on steel, with nothing after it."""
    out = np.zeros((2, int(.8 * SR)), F32)
    for name, g, up, last in DOOR:
        x, half, _ = stroke(C.BANK / f'{name}.wav')
        q = 2 ** ((up + (m - 40) * .5) / 12)
        n = min(int(x.shape[1] / q), int(last * SR))
        y = placed(V.fade(stretch(x, q, 0, n) * g, .0004, last * .7), int(half / q))[:, :out.shape[1]]
        out[:, :y.shape[1]] += y
    return V.fade(out * v ** 1.3, .0004, .1)


def recorded(fn):
    PIECES[fn.__name__.replace('_', '-') + '-recorded'] = fn
    return fn


def song(name, title, idea, key=None, **kw):
    """The song as it is, and an empty band with its tempo, bars, chords and breaths."""
    shelf()
    P.shelf()
    here = name.replace('-', '_')
    old = kw.pop('old', None) or (F.PIECES.get(name) or next(getattr(m, here) for m in (W, S, WAR) if hasattr(m, here)))()
    p = Band(name, title + ', recorded', old.bpm, old.bars, key or old.key, old.scale, idea, old.combat, beats=old.bar, target=kw.pop('target', min(old.target, -16.0)), air=kw.pop('air', 3.0))
    p.harm, p.stops = old.harm, old.cuts
    return p, (lambda t: sorted(old.tracks[t]['notes'])), (lambda t: [sorted(ln) for ln in old.tracks[t]['split']]), old


def strict(p, *names):
    """These players are a machine: no two strokes differ in time."""
    for n in names:
        p.tracks[n]['loose'] = 0


# ================================================================ the Navy
def fleet(p, notes, db=0.0, taps=-25.0):
    """What all three songs share: the door, the drums, the low end that speaks between the drums."""
    p.track('door', -9.5 + db, door, 0, 'hall', -15, drum=True, loose=0)
    p.play('door', notes('slam'))
    p.struck('foot', 'foot', -13.5 + db, notes('kick'), 0, 'room', -13, length=.9, eq=[('ls', 75, 5)])
    p.struck('snare', 'backbeat', -14 + db, [(b, d, m, v * .85) for b, d, m, v in notes('snare')], .05, 'room', -9, length=.8, eq=[('hs', 6000, -2)])
    p.struck('taps', 'snare2', taps - 1, notes('ghost'), .2, 'room', -10, length=.4)
    p.struck('rivets', 'snare3', taps, [(b, d, m, v * .62) for b, d, m, v in notes('hats')], -.25, 'room', -11, length=.22, eq=[('hp', 300), ('hs', 6000, -3)])  # wood on skin, where a small steel tone was
    if 'wall' in p.old.tracks:
        p.struck('wall', 'great', -15.5 + db, notes('wall'), 0, 'hall', -10, players=3, length=1.6, eq=[('lp', 900), ('ls', 70, 4)])
    talk = notes('talk')
    p.sing('cellos', 'cellos', -17 + db, [(b, max(d, .2), m, v) for b, d, m, v in talk], .35, 'room', -10, bite=1.5, least=.17, curve=FIRM)
    p.bows('basses', 'basses', -17 + db, shifted(talk, -12), .15, 'room', -11, players=3, ring=.12, eq=[('ls', 85, 4)])
    p.bows('low brass', 'trombones', -19.5 + db, [(b, d, m, v * .9) for b, d, m, v in talk], .40, 'hall', -12, players=2, ring=.10)
    low = notes('sub')
    p.sing('bottom', 'basses', -16 + db, [(b, d, near(m % 12, 33), v * .9) for b, d, m, v in low], .10, 'room', -11, bite=-1, least=.15, eq=[('ls', 85, 4)])
    p.sing('tuba', 'tuba', -19 + db, [(b, d, near(m % 12, 40), v * .85) for b, d, m, v in low], .05, 'hall', -12, players=1, bite=-3, least=.15)
    p.track('kettledrums', -17 + db, kettles(), -.15, 'hall', -10, drum=True, loose=.002)
    p.play('kettledrums', [(b, .5, near(m % 12, 43), .85 if d >= .6 else .66) for b, d, m, _ in low])
    if 'drop' in p.old.tracks:
        p.struck('gong', 'gong', -21 + db, [(b, d, m, v * .9) for b, d, m, v in notes('drop')], .3, 'hall', -10, length=6)


def crew(p, lines, db, auto=None):
    """Where men sang behind the steel: trombones, bassoon and cellos, one voice each."""
    for (who, pan, up), ln in zip((('cellos', .30, 0), ('trombones', .10, 0), ('horns', -.25, 0)), lines):
        p.sing(f'crew {who}', who, db, [(b, d, m, v * .75) for b, d, m, v in ln], pan, 'nave', -6, players=2, bite=None, auto=auto, curve=dict(attack=.05, release=.25, glide=.02, dip=.12, swell=.12))
    p.sing('crew bassoon', 'bassoon', db - 3, [(b, d, m, v * .8) for b, d, m, v in lines[0]], -.1, 'nave', -6, players=1, bite=None, auto=auto)


def navy(name, title, idea, **kw):
    p, notes, lines, old = song(name, title, idea, **kw)
    p.old = old
    return p, notes, lines


@recorded
def bulkhead():
    """A door slams twice, then nothing. What walks behind the steel is a row of great drums and low bows; each time the wall is thinner."""
    p, notes, lines = navy('bulkhead', 'Bulkhead', 'A door slams twice, then real silence. Drums and low bows walk behind the steel, and each time the wall is thinner.')
    fleet(p, notes, taps=-26)
    wall = [(0, 420), (8, 700), (16, 1300), (20, 420), (24, 2600), (31, 7000), (32, 420)]
    cold.behind(p, ('foot',), wall)
    cold.behind(p, ('cellos', 'cellos bite', 'basses', 'low brass'), [(b, max(f, 1500)) for b, f in wall])
    p.shape = [(0, 0), (4, -1), (20, -1), (24, 0), (32, .5)]
    crew(p, lines('men'), -19)
    cold.behind(p, ('crew cellos', 'crew trombones', 'crew horns', 'crew bassoon'), [(0, 800), (16, 1400), (24, 3500), (32, 800)])
    # one voice of its own: from bar 8 a horn far behind the wall holds the fifth over each silence, a step nearer each time
    p.sing('watch', 'horns', -21, [(32 + 16 * i + 6, 8, m, .45 + .07 * i) for i, m in enumerate((60, 61, 60, 56, 60, 60))], -.35, 'void', -2, players=1, bite=None, melody=True, curve=dict(attack=.8, release=1.2, glide=.02, dip=.1, swell=.4))
    return p


@recorded
def blast_doors():
    """The door opens and the whole engine room is there; it slams, and all of it is gone. Horns sing over it, low strings double them an octave down."""
    p, notes, lines = navy('blast-doors', 'Blast Doors', 'Two slams, silence, and a fight behind the steel. When the door opens all of it is there, and when it slams all of it is gone.')
    fleet(p, notes)
    p.shape = [(0, -1), (3.9, -1), (4, -4), (11.9, -2.5), (12, -.5), (19.9, 0), (20, -4), (23.9, -1), (24, 0), (40, .5), (48, .5)]
    wall = [(0, 260), (3.9, 420), (4, 700), (8, 900), (11.9, 2200), (12, 16000), (19.9, 16000), (20, 300), (23.9, 900), (24, 16000), (48, 16000)]
    cold.behind(p, ('foot', 'wall'), wall)
    cold.behind(p, ('cellos', 'cellos bite', 'basses', 'low brass'), [(b, max(f, 1600)) for b, f in wall])
    song_ = notes('cold')
    late = [n for n in song_ if n[0] >= 128]
    p.sing('horns', 'horns', -12.5, song_, -.20, 'nave', -8, players=3, melody=True, bite=-2)
    p.sing('trombones above', 'trombones', -17, shifted(late, -12), .25, 'nave', -9, soft=.1, bite=-4)
    p.sing('trumpets', 'trumpets', -18.5, [(b, d, m, v * .82) for b, d, m, v in late], .15, 'nave', -9, melody=True, bite=-4, eq=SILK)
    p.sing('violas', 'violas', -20, notes('under'), .20, 'hall', -9)
    p.sing('violins', 'violins', -20, late, -.50, 'hall', -9, eq=SILK)
    crew(p, lines('men'), -21.5)
    # high strings shake while the door is open
    A, Z = [c for c in p.harm if 48 <= c[0] < 80], [c for c in p.harm if c[0] >= 96]
    p.carpet('shake', 'violins', -24.5, beside(voices(A + Z, 60, 76, 3, song_), song_), -.35)
    p.tracks['shake']['eq'] = [('hp', FLOOR['violins']), *SILK]
    p.carpet('shake low', 'violas', -24, beside(voices(A + Z, 50, 64, 2, song_), song_), .30)
    p.track('cymbal roll', -25, swell(NEW + 'susCymb1-cresc-Long_v1'), -.2, 'hall', -10, drum=True, loose=0, eq=[('hs', 6000, -4)])
    p.play('cymbal roll', [(40, 8, 60, .7), (88, 8, 60, .9)])
    p.struck('cymbals', 'cymbals', -25, [(48, 1, 60, .7), (96, 1, 60, .9), (128, 1, 60, .7)], -.3, 'hall', -10, length=3)
    return p


@recorded
def no_second_warning():
    """The door does not close any more. Trombones and horns stand over it an octave apart; trumpets join when it comes back."""
    p, notes, lines = navy('no-second-warning', 'Final Warning', 'The door slams on every second bar, and between the blows everything runs. Trombones and horns stand above it and do not move.')
    fleet(p, notes)
    p.shape = [(0, -2), (3.8, -1), (4, -2.5), (12, -2), (19.9, -1), (20, -4), (23.9, 0), (24, 0), (39, 0), (40, .8), (48, .8)]
    cold.behind(p, ('foot', 'wall'), [(0, 400), (3.9, 1200), (4, 16000), (19.9, 16000), (20, 400), (23.9, 1200), (24, 16000), (48, 16000)])
    song_ = notes('cold')
    late = [n for n in song_ if n[0] >= 96]
    p.sing('trombones above', 'trombones', -14.5, [(b, d, m if m <= 69 else m - 12, v * .9) for b, d, m, v in song_], .20, 'nave', -8, melody=True, soft=.12, bite=-4)
    p.sing('horns', 'horns', -13, song_, -.25, 'nave', -8, players=3, melody=True, bite=-2)
    p.sing('trumpets', 'trumpets', -17, [(b, d, m, v * .84) for b, d, m, v in late], .10, 'nave', -9, melody=True, bite=-4, eq=SILK)
    p.sing('violins', 'violins', -20, late, -.50, 'hall', -9, eq=SILK)
    p.sing('violas', 'violas', -21, notes('under'), .30, 'hall', -9)
    crew(p, lines('men'), -21)
    A, Z = [c for c in p.harm if 16 <= c[0] < 80], [c for c in p.harm if c[0] >= 96]
    # the strings run under it: violas and violins in turn, on the chord
    left, right = [], []
    for b, d, r, pcs, _ in A + Z:
        up = [m for m in range(50, 80) if m % 12 in pcs]
        for k in range(int(d * 4)):
            (right if k % 2 else left).append((b + k / 4, .2, up[(0, 2, 1, 3, 2, 4, 1, 3)[k % 8] + (k % 2)], .72 if k % 8 == 0 else .5))
    p.bows('run left', 'violas', -23, left, -.6, ring=.07, wet=-11)
    p.bows('run right', 'violins', -24.5, right, .6, ring=.07, wet=-11, eq=SILK)
    p.track('cymbal roll', -25, swell(NEW + 'susCymb1-cresc-Long_v1'), -.2, 'hall', -10, drum=True, loose=0, eq=[('hs', 6000, -4)])
    p.play('cymbal roll', [(88, 8, 60, .9)])
    p.struck('cymbals', 'cymbals', -25, [(16, 1, 60, .7), (96, 1, 60, .9), (160, 1, 60, .8)], -.3, 'hall', -10, length=3)
    return p


# ================================================================ ASI
def count(p, notes, db=-16.0, auto=None):
    """The count on two sides: dark low bows, trombones, bassoon, and warm low-passed piano body — exact as a machine, with zero high pings or beeps."""
    left, right, mid = notes('left'), notes('right'), notes('mid')
    hard = lambda x: [(b, min(d, .45), m, min(1, v)) for b, d, m, v in x]
    low_only = lambda x: [(b, d, m - 12 if m >= 55 else m, v) for b, d, m, v in hard(x)]
    p.bows('count left', 'cellos', db, low_only(left), -.55, 'room', -12, players=3, ring=.06, auto=auto)
    p.bows('count right', 'violas', db - .5, hard([(b, d, m + 12 * (m < 48), v) for b, d, m, v in right]), .55, 'room', -12, players=3, ring=.06, auto=auto, eq=[('lp', 2800)])
    p.bows('count brass', 'trombones', db - 3.5, low_only(right + left), .15, 'room', -13, players=1, ring=.05, auto=auto, eq=SILK)
    p.bows('count wood', 'bassoon', db - 4.0, low_only(left), -.25, 'room', -13, players=1, ring=.05, auto=auto)
    if mid:
        p.bows('count middle', 'basses', db - 1, hard([(b, d, near(m % 12, 40), v) for b, d, m, v in mid]), 0, 'room', -12, players=2, ring=.06, auto=auto, eq=[('ls', 85, 3)])
    p.track('hammers', db - 2.5, piano(1350, .10), 0, 'cabin', -16, auto=auto, loose=0)
    p.play('hammers', [(b, d, near(m % 12, 40), v * .85) for b, d, m, v in hard(left + right + mid)])
    strict(p, 'count left', 'count right', 'count brass', 'count wood', 'hammers', *(['count middle'] if mid else []))


def engine(p, notes, db=0.0, taps=-31.0):
    """The drums and the floor of the machine. No high-pitched razor ticks or beeps: muted skin percussion and low bows keep the exact grid."""
    p.struck('foot', 'foot', -13.5 + db, notes('kick'), 0, 'room', -14, length=.7, eq=[('ls', 75, 5)], loose=0)
    p.struck('snare', 'backbeat', -14 + db, [(b, d, m, v * .84) for b, d, m, v in notes('snare')], .05, 'room', -11, length=.6, loose=0, eq=[('hs', 5200, -3)])
    # downsampled muffled low-skin ticks on strong steps only — zero computer-beep tick trains
    razor_down = [(b, d, m, v * .48) for b, d, m, v in notes('razor') if v >= .95]
    p.struck('taps', 'low_tom', taps + 4, razor_down, .25, 'cabin', -14, length=.16, loose=0, eq=[('lp', 1400)])
    p.struck('taps far', 'snare1', taps - 2, notes('ghost'), -.3, 'room', -12, length=.18, loose=0, eq=[('lp', 2200)])
    low = notes('sub')
    p.sing('bottom', 'basses', -15.5 + db, [(b, d, near(m % 12, 33), v * .9) for b, d, m, v in low], 0, 'room', -12, bite=0, least=.15, curve=FIRM, eq=[('ls', 85, 4)])
    p.bows('tuba', 'tuba', -19 + db, [(b, d, near(m % 12, 40), v) for b, d, m, v in low], 0, 'room', -12, players=1)
    p.track('kettledrums', -17.5 + db, kettles(), 0, 'room', -10, drum=True, loose=0)
    p.play('kettledrums', [(b, .4, near(m % 12, 43), .85 if d > .5 else .68) for b, d, m, _ in low])
    p.track('organ floor', -21 + db, held('pedal', 1), 0, 'nave', -9, loose=0, bend=dict(attack=.01, release=.05, glide=.001, dip=0, swell=0))
    p.play('organ floor', [(b, d, near(m % 12, 33), .8) for b, d, m, _ in notes('mass')])
    p.track('fall', -20 + db, slide('cellos'), 0, 'hall', -10, drum=True, loose=0, eq=[('hp', 40)])
    p.play('fall', [(b, d, near(m % 12, 43), v) for b, d, m, v in notes('fall')])
    p.struck('floor drum', 'great', -15 + db, [(b, d, 40, v) for b, d, _, v in notes('fall')], 0, 'hall', -11, players=2, length=2.0, loose=0)


@recorded
def sample_size():
    """It takes seven steps toward you, each one shorter, and stops. Low bows, trombones and a hammered piano take them together, and nobody is late."""
    p, notes, _, old = song('sample-size', 'Countdown Sequence', 'Seven steps toward you, each one shorter than the last, then a stop. Low bows, trombones and a hammered piano take them together.')
    count(p, notes, -14)
    engine(p, notes, 0, -26)
    p.shape = [(0, -2), (4, -1.5), (8, -1), (20, -4), (23.7, -2), (24, 1), (32, 1)]
    # what it learns: from the third time on, horns and trombones hold the note of each step a little longer than the count needs
    ends = (*cold.COUNT[1:], 28)
    hold = [(16 * i + 8 + a / 4, (z - a) / 4 * .95, m, .55 + .08 * i) for i, ms in ((2, (65, 64, 60, 57, 53, 52, 48)), (3, (64, 62, 59, 55, 52, 50, 47)), (4, (65, 69, 65, 60, 57, 53, 52))) for a, z, m in zip(cold.COUNT, ends, ms) if a < 27]
    twice = [(96 + 8 * i + a / 4, (z - a) / 4 * .9, m, .88) for i, ms in enumerate(((64, 71, 67, 64, 59, 55, 52), (64, 67, 71, 67, 64, 62, 59), (65, 69, 72, 69, 65, 60, 57), (64, 71, 76, 71, 67, 64, 59))) for a, z, m in zip(cold.COUNT, ends, ms)]
    p.sing('horns', 'horns', -15.5, hold + twice, -.25, 'hall', -10, players=2, melody=True, bite=-1, curve=FIRM)
    p.sing('trombones hold', 'trombones', -19, shifted(twice, -12, .9), .25, 'hall', -11, bite=-3, curve=FIRM)
    p.sing('muted', 'muted', -22, twice, .45, 'hall', -11, bite=None, curve=STRICT)
    p.track('organ', -24, held('organ', 1), 0, 'nave', -8, loose=0, bend=dict(attack=.01, release=.04, glide=.001, dip=0, swell=0), eq=[('lp', 2500)])
    p.parts('organ', [[(80, 13.5, m, .8)] for m in (52, 59, 64)])
    p.carpet('shiver', 'violas', -23, [[(80, 14.5, m, .8)] for m in (52, 59, 65)], .2, auto=[(0, 0), (20, -8), (23.6, 2), (24, 2), (32, 0)])
    return p


@recorded
def recalculating():
    """The count runs through everything. The bass says it, bows and piano say it from both sides, and it ends on the snare. The melody at the end is the count again."""
    p, notes, _, old = song('recalculating', 'Recalculation', 'A count that gets one step shorter each time runs through basses, bows and a hammered piano, and ends on the snare. Every few bars it tries another rate.')
    count(p, notes, -17.5, [(0, 3), (3.9, 3), (4, 0), (19.9, 0), (20, 3), (23.9, 3), (24, 0), (48, 1)])
    engine(p, notes)
    p.shape = [(0, -2), (3.8, -1.5), (4, -2.5), (12, -2), (19.9, -1), (20, -4), (23.7, -1), (24, 0), (39, 0), (40, 1), (48, 1)]
    talk = notes('talk')
    p.sing('cellos', 'cellos', -16.5, [(b, max(d, .2), m, v) for b, d, m, v in talk], .30, 'room', -11, bite=1.5, least=.17, curve=FIRM)
    p.bows('basses', 'basses', -16.5, shifted(talk, -12), .10, 'room', -12, players=3, ring=.10, eq=[('ls', 85, 4)])
    p.bows('low brass', 'trombones', -19, talk, .35, 'hall', -12, players=2, ring=.08)
    # the melody of Residual is the count with other notes; here only its long steps sound from bar 24 on, in the horns, so that the ear has something to hold
    song_ = notes('cold')
    ends = (*cold.COUNT[1:], 28)
    calls = [(96 + 8 * i + a / 4, (z - a) / 4 * .92, m, .85) for i, ms in enumerate(((71, 67, 64, 59), (64, 67, 71, 74), (72, 69, 65, 60), (71, 67, 64, 67), (72, 67, 64, 60), (74, 69, 66, 62), (71, 76, 71, 67), (76, 71, 67, 64))) for a, z, m in zip(cold.COUNT, ends, ms)]
    p.sing('horns', 'horns', -14.5, calls + song_, -.25, 'hall', -10, players=2, melody=True, bite=-1, curve=FIRM)
    p.sing('trumpets', 'trumpets', -18, [(b, d, m, v * .82) for b, d, m, v in song_], .15, 'hall', -11, melody=True, bite=-4, curve=FIRM, eq=SILK)
    p.sing('violins', 'violins', -20, [n for n in calls if n[0] >= 128] + song_, -.50, 'hall', -10, curve=FIRM, eq=SILK)
    p.sing('trombones above', 'trombones', -20, shifted(song_, -12, .9), .35, 'hall', -11, bite=-4, curve=FIRM)
    A, Z = [c for c in p.harm if 16 <= c[0] < 80], [c for c in p.harm if c[0] >= 96]
    p.carpet('carpet', 'violas', -24, beside(voices(A + Z, 50, 67, 3, calls + song_), calls + song_), .25, auto=[(0, -4), (12, 0), (24, 0), (48, 1)])
    p.carpet('shiver', 'violas', -22, [[(80, 14.6, m, .8)] for m in (52, 59, 64)], -.1, auto=[(0, 0), (20, -8), (23.6, 2), (24, 2), (48, 0)])
    p.struck('gong', 'gong', -21, [(b, d, m, v * .85) for b, d, m, v in notes('drop')], .3, 'hall', -10, length=5)
    p.track('cymbal roll', -26, swell(NEW + 'susCymb1-cresc-Long_v1'), -.2, 'hall', -10, drum=True, loose=0, eq=[('hs', 6000, -4)])
    p.play('cymbal roll', [(86, 8.7, 60, .9)])
    return p


@recorded
def theme_asi():
    """Sixteen notes in each bar, and it takes away one after another until only the necessary one is left. It makes a friendly offer, cut off when it stops being useful. Then it
    strikes, each time after half the wait."""
    p, notes, lines, old = song('theme-asi', 'Aggregated Synthetic Intelligence', 'It plays sixteen notes and removes each one that it does not need. It makes you a friendly offer. Then it has finished with you.', target=-16.0)
    grid, bows = notes('grid'), notes('bows')
    grow = [(0, -5), (12, 0), (24, 2), (27.9, 2), (36, 0), (52, 1), (64, -4)]
    p.bows('grid', 'cellos', -14.5, grid, .30, 'room', -12, players=3, ring=.05, auto=grow)
    p.bows('grid high', 'violas', -17, bows, -.30, 'room', -12, players=3, ring=.05, auto=grow)
    p.track('hammers', -15.5, piano(3600, .07), 0, 'cabin', -16, auto=grow, loose=0)
    p.play('hammers', grid)
    p.bows('grid low', 'basses', -19, [(b, d, m - 12 * (m > 47), v) for b, d, m, v in grid if v > .9 or b >= 144], 0, 'room', -12, players=2, ring=.06, auto=grow, eq=[('ls', 85, 4)])
    p.bows('grid brass', 'trombones', -21, [(b, d, m, v * .8) for b, d, m, v in grid if b >= 144], .5, 'hall', -12, players=1, ring=.05, auto=grow)
    p.bows('grid wood', 'bassoon', -21, [n for n in grid if n[0] < 112], -.5, 'room', -12, players=1, ring=.05, auto=grow)
    p.struck('edge', 'snare2', -30, [(b, d, m, v * .55) for b, d, m, v in notes('edge')], -.1, 'cabin', -14, length=.10, loose=0, eq=[('hp', 250), ('hs', 6000, -3)], auto=grow)
    p.struck('second', 'snare1', -36, notes('second'), -.6, 'room', -10, length=.10, loose=0)
    strict(p, 'grid', 'grid high', 'grid low', 'grid brass', 'grid wood')
    p.track('organ floor', -21, held('pedal', 1), 0, 'nave', -8, loose=0, bend=dict(attack=.4, release=.3, glide=.001, dip=0, swell=0), auto=[(0, -9), (8, -4), (24, 0), (28, -8), (36, 0), (64, 0)])
    p.play('organ floor', [(b, d, near(m % 12, 33) if m > 24 else 36, .8) for b, d, m, _ in notes('mass')])
    floor = notes('floor')
    p.sing('bottom', 'basses', -16.5, [(b, d, near(m % 12, 33), .9) for b, d, m, _ in floor], 0, 'room', -12, bite=0, curve=FIRM, eq=[('ls', 80, 4)])
    p.track('kettledrums', -17, kettles(), 0, 'room', -10, drum=True, loose=0)
    p.play('kettledrums', [(b, .5, near(m % 12, 43), .75) for b, d, m, _ in floor])
    # from bar 36 on it rises by a third every four bars: horns and tuba say so
    up = [(144 + 16 * i + o, d, 48 + 3 * i + k, .7 + .07 * i) for i in range(4) for o, d, k in ((0, 7.5, 0), (8, 5.5, 6), (14, 1.8, 3))]
    p.sing('horns', 'horns', -16, up, -.25, 'hall', -9, players=2, bite=-1, curve=FIRM, melody=True)
    p.sing('tuba', 'tuba', -19, shifted(up, -12), .1, 'hall', -11, players=1, bite=-2, curve=FIRM)
    p.carpet('shiver', 'violas', -24, [[(144 + 16 * i, 15.8, m + 3 * i, .8) for i in range(4)] for m in (54, 60)], .35, auto=[(0, 0), (36, -6), (51.9, 3), (52, 0), (64, 0)])
    # the offer: eight bars of flawless, friendly music
    line = notes('offer')
    p.sing('offer', 'flute', -15.5, line, -.15, 'nave', -8, players=1, melody=True, bite=None, curve=dict(attack=.03, release=.10, glide=.01, dip=.05, swell=.05))
    p.sing('offer low', 'clarinet', -18, shifted(line, -12), .15, 'nave', -8, players=1, bite=None, melody=True, curve=dict(attack=.03, release=.10, glide=.01, dip=.05, swell=.05))
    p.track('smile', -23, held('organ', 1), 0, 'nave', -8, loose=0, bend=dict(attack=.03, release=.06, glide=.001, dip=0, swell=0), eq=[('lp', 2200)])
    p.parts('smile', lines('smile'))
    p.track('smile strings', -21, held('violins', 2), -.35, 'hall', -8, loose=0, bend=dict(attack=.06, release=.12, glide=.01, dip=0, swell=.05), eq=[('hp', 170), *SILK])
    p.parts('smile strings', [ln for ln in lines('smile')][-2:])
    p.track('picked', -19, short(O.PLUCK['cellos'], 2, .7), .3, 'hall', -9, loose=0)
    p.play('picked', [(b + k, 1, m, v) for b, d, r, pcs, _ in old.harm if b < 142 for k, m, v in ((0, near(r, 43), .7), (1, near(pcs[1], 55), .45), (2, near(pcs[2], 55), .5), (3, near(pcs[1], 55), .45)) if k < d])
    # the strike: everybody at once
    strike = sorted({n[0] for n in notes('strike')})
    hit = lambda ms, v=1.0: [(b, .35, m, v) for b in strike for m in ms]
    for name, who, db, ms, pan in (('strike horns', 'horns', -17, (48, 54, 60), -.4), ('strike bones', 'trombones', -17, (42, 48, 54), .4), ('strike trumpets', 'trumpets', -19, (57, 63, 66), .1), ('strike violins', 'violins', -19, (63, 66, 75), -.6),
                                   ('strike cellos', 'cellos', -17, (36, 42, 54), .5), ('strike basses', 'basses', -17, (30, 36), 0), ('strike tuba', 'tuba', -18, (30, 36), 0)):
        p.bows(name, who, db, hit(ms, .92), pan, 'hall', -10, players=2, ring=.14)
        strict(p, name)
    p.track('strike hammers', -16, piano(6000, .25), 0, 'hall', -12, loose=0)
    p.play('strike hammers', hit((24, 25, 36, 42, 48)))
    p.struck('blow', 'great', -12.5, notes('blow'), 0, 'hall', -13, players=2, length=1.2, loose=0, eq=[('ls', 70, 4)])
    p.struck('blow snare', 'backbeat', -17, [(b, .3, 50, .95) for b in strike], 0, 'hall', -10, length=.8, loose=0)
    # it sends a part of itself down, and the part does not come back
    p.track('dive', -19, slide('cellos', 24, 3.6), -.2, 'hall', -8, drum=True, loose=0, eq=[('hp', 40)])
    p.track('dive low', -20, slide('basses', 17, 3.8), .2, 'hall', -8, drum=True, loose=0, eq=[('hp', 32)])
    p.play('dive', [(b, 7.6, m, .9) for b in (104, 200) for m in (55, 61)])
    p.play('dive low', [(b, 7.6, 43, .9) for b in (104, 200)])
    p.track('left', -21, piano(2500, 1.2), 0, 'void', -5, loose=0)
    p.play('left', notes('left'))
    p.struck('dark', 'gong', -20, [(224, 4, 24, .6)], 0, 'void', -6, length=7.5, loose=0)
    p.struck('dark drum', 'great', -18, [(224, 1, 24, .9)], 0, 'void', -6, length=4.0, loose=0)
    return p


# ================================================================ the Golden Federation
@recorded
def theme_federation():
    """A gong, and the whole hall stands: brass, organ, strings, field drums. Everything is said twice, the second time with twice as many, and it comes home one step higher."""
    p, notes, lines, old = song('theme-federation', 'Golden Federation', 'A gong, and the whole hall stands: brass, organ, strings. Everything is said twice, the second time with twice as many, and the march comes home one step higher.')
    p.shape = [(0, 0), (3.95, 0), (4, -4), (11.9, -3), (12, -.8), (19.9, -.3), (20, -4), (26, -2.5), (27.9, 0), (28, .3), (36, .6), (44, 1.5), (48, 1.5)]
    tr, hn, vl = notes('trumpets'), notes('horns'), notes('violins')
    big, wide = dict(attack=.03, release=.35, glide=.01, dip=.10, swell=.20), dict(attack=.08, release=.5, glide=.02, dip=.10, swell=.25)
    p.sing('trumpets', 'trumpets', -13, [(b, d, m, min(1, v * .92)) for b, d, m, v in tr], .15, 'nave', -9, players=3, melody=True, bite=-5, curve=big, eq=[('peak', 3300, -2, .8), ('hs', 6500, -3)])
    p.sing('horns', 'horns', -13, hn, -.25, 'nave', -8, players=3, melody=True, bite=-3, curve=big)
    p.sing('violins', 'violins', -16, vl, -.45, 'hall', -8, players=2, melody=True, bite=None, curve=wide, eq=[('hs', 6500, -3)])
    p.sing('violas', 'violas', -18.5, [(b, d, m - 12, v) for b, d, m, v in vl], .20, 'hall', -8, players=2, bite=None, curve=wide)
    p.track('trombones', -17.5, held('trombones', 2, .12), .35, 'nave', -9, bend=big, eq=[('hp', 60)], loose=.004)
    p.parts('trombones', [O.fit('trombones', ln) for ln in lines('bones')])
    p.track('trombones bite', -23, short('trombones', 1, .12), .35, 'nave', -9, loose=.004, eq=[('hp', 60)])
    p.play('trombones bite', [n for ln in lines('bones') for n in ln])
    p.sing('tuba', 'tuba', -17.5, notes('tuba'), .05, 'hall', -11, players=1, bite=-4, curve=big)
    # the organ is the hall itself: pedal from the first bar, the full stop where a choir stood
    p.track('organ pedal', -18.5, held('pedal', 1), 0, 'nave', -8, loose=0, bend=dict(attack=.05, release=.5, glide=.005, dip=0, swell=0))
    p.play('organ pedal', [(b, d, near(m % 12, 33), v) for b, d, m, v in notes('basses')])
    p.track('organ', -20, held('organ', 1), 0, 'nave', -7, loose=0, bend=dict(attack=.05, release=.6, glide=.005, dip=0, swell=0), eq=[('hs', 5000, -3)])
    p.parts('organ', lines('men') + lines('choir'))
    p.track('strings', -22, held('violas', 2), .3, 'hall', -8, bend=wide, eq=[('hp', 115)])
    p.parts('strings', [O.fit('violas', ln) for ln in lines('strings')])
    p.track('cellos', -20, held('cellos', 2), .45, 'hall', -9, bend=wide, eq=[('hp', 58)])
    p.parts('cellos', [O.fit('cellos', ln) for ln in lines('men')[:2]])
    p.sing('basses', 'basses', -17, notes('basses'), .15, 'hall', -10, bite=None, curve=wide, eq=[('ls', 85, 3)])
    # drums
    p.struck('great', 'great', -12.5, notes('great'), 0, 'nave', -11, players=3, length=2.2, eq=[('ls', 70, 4)])
    p.struck('tenors', 'tenors', -19, notes('great'), .1, 'hall', -10, players=2, length=1.3)
    for i, pan in enumerate((-.45, .45)):
        p.struck(f'field {i + 1}', f'snare{i + 2}', -23.5, notes('field'), pan, 'nave', -9, length=.4, loose=.005, eq=[('hp', 130), ('peak', 2400, -2, .7)])
    p.track('kettledrums', -15.5, kettles(), -.15, 'nave', -10, drum=True)
    bass_ = notes('basses')
    p.play('kettledrums', [(b + o, 1, near(m % 12, 43), w) for b, d, m, _ in bass_ if b < 80 or b >= 112 for o, w in ((0, .9), (1.5, .6), (2, .75)) if o < d] + [(108 + k / 4, .3, 50 if k < 12 else 52, .35 + .035 * k) for k in range(16)] + [(b, 2, 45, 1) for b in (176, 180)])
    p.struck('gong', 'gong', -17.5, notes('gong'), .2, 'void', -7, length=7.5)
    p.struck('cymbals', 'cymbals', -21.5, [(b, d, m, min(.99, v)) for b, d, m, v in notes('crash')], -.2, 'nave', -8, length=4, eq=[('hs', 7000, -2)])
    p.track('cymbal roll', -22, swell(NEW + 'susCymb1-cresc-Long_v1'), -.1, 'nave', -9, drum=True, loose=0, eq=[('hs', 6000, -3)])
    p.play('cymbal roll', [(42, 6, 60, .8), (104, 8, 60, 1), (170, 6, 60, .9)])
    # bells of the hall: the harp and the high piano strike them together
    p.track('bells', -25, piano(9000, 2.5), .4, 'nave', -5, loose=.004)
    p.play('bells', [(b, d, near(m % 12, 74), v * .8) for b, d, m, v in notes('bells')])
    p.track('gold', -23, Q.harp(), .5, 'nave', -7, loose=.005)
    p.play('gold', [(b, d, m, min(1, v * 1.05)) for b, d, m, v in notes('gold')])
    p.carpet('blaze', 'violins', -24, voices([c for c in p.harm if c[0] >= 144 and c[0] < 176], 69, 86, 3, tr), -.5)
    p.tracks['blaze']['eq'] = [('hp', 170), *SILK]
    return p


def main():
    if not C.BANK:
        sys.exit('These songs need recordings: --bank SAMPLES')
    W.PIECES.clear()
    W.PIECES.update(PIECES)
    W.main()


if __name__ == '__main__':
    main()
