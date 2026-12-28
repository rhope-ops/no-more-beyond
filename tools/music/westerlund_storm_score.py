#!/usr/bin/env python3
"""Twelve short pieces for the storm set: six for a fight, six for flying close to your own ship. New melodies; the engine and the voices are those of
westerlund_score.py and westerlund_voices.py (native tools only).

  python3 tools/music/westerlund_storm_score.py --out DIR [--only nothing-between-us] [--pics DIR]     DIR/music/<piece>.mp3 and DIR/music.json
  python3 tools/music/westerlund_storm_score.py --score | --check                                      the notes only | the melodies against every older theme

Why they differ from the older music (the Maintainer, 2026-12-28: the music does not fit the theme): few and large sounds in place of a full band, most of
the energy under 200 Hz, and a hole at 1 to 5 kHz, because that is where the guns and the beams speak. The fight piece has a gap of four bars at
28.6 s, where storm_fight.py holds its breath. The ten later ones follow his word that this is the direction ("plus more battle music and flight music").
"""
import sys

import westerlund_score as W
from westerlund_score import V, Piece, bass, dnb, drum_kit, run, tune, voices

QUIET = [('peak', 2300, -7, .5), ('hs', 5200, -5)]  # the place of the guns

# --game: the pieces as the fight plays them. No high struck note: "a very high pitched piano like chord ... is the only part sounding not thematically aligned" (the Maintainer, 2026-12-28). The sound board keeps the first form
GAME = '--game' in sys.argv
if GAME: sys.argv.remove('--game')


def nothing_between_us():
    """A machine breathes. Drums as large as rooms walk in half time under a torn bass. Four low horns say one theme of seven notes. Then nearly nothing, one
    held note, and the last blow."""
    p = Piece('nothing-between-us', 'Nothing Between Us', 168, 28, 'D Phrygian', [(0, 'free', '')], 'Drums as large as rooms, a torn bass, four low horns with one theme. Then nearly nothing, and the last blow.', True, target=-15.0)
    I = p.harmony('Dm:16', 0); A = p.harmony('Dm:8 | Eb/D:4 | Dm:4 | Bb/D:8 | Eb/D:4 | A5:4', 4); T = p.harmony('Dm:4 | Eb/D:4 | Bb/D:4 | A5:4 | Dm:4 | Fm/Ab:4 | Eb/G:4 | D5:4', 12); G = p.harmony('D5:16', 20); E = p.harmony('Dm:4 | Eb/D:4 | D5:8', 24)
    theme = tune('D4:3 F4:1 | Eb4:4 | D4:2 Bb3:2 | A3:4 | D4:3 F4:1 | Ab4:4 | G4:2 Eb4:2 | D4:4', 12, 1.0)
    p.track('sub', -14, V.sub, 0, 'cabin', None, duck=.55, warm=.55, bend=dict(attack=.02, release=.12, glide=.05, dip=.2, swell=0), auto=[(0, -5), (4, 0), (19.9, 1), (20, -12), (23.9, -8), (24, 2)])
    p.play('sub', bass(I, 26, 2, .7, .7) + bass(A + T, 26, 4, .96) + bass(G, 26) + bass(E, 26, 4, .96))
    p.track('engine', -18, V.reese, 0, 'cabin', -16, duck=.5, cut=300, move=.9, rate=.7, cents=16, sat=1.6, eq=QUIET, bend=dict(attack=.05, release=.1, glide=.06, dip=.25, swell=.1), sweep=[(0, 160), (4, 420), (12, 900), (19.8, 1500), (20, 130), (23.9, 420), (24, 1500), (28, 200)], auto=[(0, -3), (4, 0), (20, -24), (23.9, -14), (24, 1)])
    p.play('engine', bass(I, 38, 4) + bass(A, 38, 2, .82) + bass(T, 38, 1, .8) + bass(G, 38) + bass(E, 38, 2, .9))
    p.track('throat', -19, V.growl, 0, 'cabin', -17, duck=.4, vowels=(260, 760), rate=1.4, dirt=2.8, eq=QUIET, bend=dict(attack=.03, release=.12, glide=.08, dip=.3, swell=.2), auto=[(4, -4), (12, 0), (24, 1)])
    p.play('throat', [(b + o, d, m, v) for x in (A, T, E) for b, l, m, _ in bass(x, 38, 4) for o, d, v in ((1.5, .9, .8), (2.75, 1.0, 1))])
    p.track('horns', -13.5, V.horns, .05, 'nave', -8, melody=True, players=6, bright=.62, formant=330, edge=1.3, eq=[('peak', 2600, -6, .6), ('ls', 180, 2)], bend=dict(attack=.10, release=.5, glide=.07, dip=.25, swell=.35)); p.play('horns', [(b, d, m - 12, v) for b, d, m, v in theme] + tune('D3:3 F3:1 | Eb3:4 | D3:7 r:1', 24, 1.0))
    p.track('men', -19, V.choir, -.05, 'void', -6, vowel='oh', to='ah', players=8, size=1.3, vib=7, air=.015, eq=[('peak', 2600, -5, .6)], bend=dict(attack=.25, release=.9, glide=.1, dip=.2, swell=.3), auto=[(4, -8), (12, 0), (20, -30), (24, 1)]); p.parts('men', voices(A + T, 45, 62, 3, theme)); p.parts('men', voices(E, 45, 62, 3))
    p.track('wires', -24, V.spicc, .2, 'hall', -11, duck=.3, bright=.55, eq=QUIET, auto=[(4, -6), (8, 0), (12, 1), (20, -30), (24, 1)])
    p.play('wires', [(b + k / 2, .4, W.near((r, r, p5)[k % 3], 50), (1, .55, .7, .55)[k % 4]) for x in (A, T, E[:2]) for b, d, r, pcs, _ in x for p5 in (pcs[-1],) for k in range(int(d * 2))])
    p.track('one', -26, V.solo, 0, 'void', -5, low=True, wood=8, bright=.4, eq=[('hs', 3000, -6)], bend=dict(attack=1.2, release=1.2, glide=.2, dip=.1, swell=.6)); p.play('one', [(80, 14, 50, .9)])
    p.track('kick', -12.5, V.drum, 0, 'hall', -13, drum=True, length=1.3, skin=.5, sag=5); p.track('wall', -13, V.drum, 0, 'nave', -8, drum=True, length=1.9, skin=.8, sag=3); p.track('small', -22, V.drum, .3, 'hall', -10, drum=True, length=.35, skin=.6, sag=2, eq=[('hp', 90)])
    p.track('floor', -13.5, V.boom, 0, 'void', -9, drum=True, length=3.6); p.track('steel', -23, V.bronze, -.2, 'void', -6, drum=True, tail=5, eq=[('peak', 2300, -6, .5)])
    on = [*range(4, 20), *range(24, 27)]
    p.steps('kick', on, ['X.....x...X.....', 'X.....x.......x.'], 28); p.steps('wall', on, '........X.......', 35); p.steps('small', range(8, 20), ['..-.-.o...-.-.o.', '..-.-.o.-.o.x.o.'], 45); p.steps('small', range(24, 27), 'o.o.x.o.o.x.x.X.', 45)
    p.steps('kick', [0, 2], 'X...............', 28, .6); p.play('kick', [(b, .5, 28, v) for b in range(82, 94, 4) for v in (.3,)] + [(b + .5, .5, 28, .18) for b in range(82, 94, 4)])
    p.play('floor', [(b * 4, 4, 26, v) for b, v in ((4, .9), (12, 1), (24, 1), (27, 1))]); p.play('steel', [(b * 4, 4, 38, v) for b, v in ((0, .5), (12, .8), (20, .6), (24, 1))])
    p.cuts = [(11.76, 11.98), (23.62, 23.98)]
    return p


def through_the_dust():
    """Your own ship, close. One low note that opens like light through dust. A cello that takes wide, slow steps and waits between them. Men and women very far
    away. No drums, no pulse."""
    p = Piece('through-the-dust', 'Through the Dust', 52, 16, 'E minor, open', [(0, 'free', '')], 'One low note that opens like light through dust, and a cello that takes wide, slow steps.', target=-19.0)
    H = p.harmony('Em:8 | Em9:8 | G/B:8 | Cmaj7:8 | D6:8 | Em9:8 | Cmaj9:8 | Em:8', 0); L = tune('E3:2 B3:2 | F#4:4 | r:1 E4:2 D4:1 | B3:4 | C4:2 G4:2 | F#4:3 E4:1 | D4:4 | r:4 | E3:2 B3:2 | G4:4 | r:1 F#4:2 D4:1 | E4:4', 2, .9)
    p.track('deep', -15, V.drone, 0, 'void', -9, dark=1.35, partials=12, beat=.10, bend=dict(attack=2.5, release=3, glide=.5, dip=0, swell=.1)); p.play('deep', bass(H, 28))
    p.track('sub', -21, V.sub, 0, 'cabin', None, warm=.4, bend=dict(attack=2, release=3, glide=.6, dip=0, swell=.1)); p.play('sub', bass(H, 28))
    p.track('light', -21, V.pad, 0, 'void', -5, cut=900, voices=9, cents=11, spread=1.0, swing=.5, rate=.07, bend=dict(attack=2.2, release=3.5, glide=.4, dip=.05, swell=.3), sweep=[(0, 260), (4, 700), (7, 2600), (10, 1100), (12, 3400), (16, 260)]); p.parts('light', voices(H, 47, 67, 3, L))
    p.track('cello', -14.5, V.solo, -.06, 'nave', -6, melody=True, low=True, wood=8, bright=.5, vib=13, eq=[('hs', 4200, -4)], bend=dict(attack=.32, release=1.5, glide=.14, dip=.3, swell=.5, vib_wait=.5)); p.play('cello', L)
    p.track('voices', -23, V.choir, .1, 'void', -3, vowel='oo', to='ah', players=12, size=1.1, vib=9, air=.05, eq=[('hs', 3000, -5)], bend=dict(attack=2.5, release=4, glide=.3, dip=.1, swell=.5), auto=[(0, -12), (4, -4), (8, 0), (13, 0), (16, -12)]); p.parts('voices', voices(H[1:7], 55, 71, 3, L))
    if not GAME: p.track('far', -29, V.ping, .3, 'void', -2, tail=6, metal=.1, loose=.05); p.play('far', [(b, 3, m, v) for b, m, v in ((13.5, 83, .6), (29, 78, .5), (30.5, 83, .4), (47, 86, .5), (61.5, 78, .4))])
    return p


FREE = [(0, 'free', '')]
SLOW = dict(attack=2.2, release=3.2, glide=.4, dip=.05, swell=.3)
SNAP = dict(attack=.006, release=.06, glide=.03, dip=.35, swell=0)


def shifted(line, by, v=1.0, beats=0): return [(b + beats, d, m + by, q * v) for b, d, m, q in line]


# ================================================================ fight
def no_quarter():
    """Fast. A broken beat, a bass that talks between the drums, one cold synth line that arrives late."""
    p = Piece('no-quarter', 'No Quarter', 174, 40, 'C minor', FREE, 'Fast and cold. A broken beat, a bass that talks between the drums, and one synth line that arrives late.', True, target=-15.0)
    I = p.harmony('Cm9:16', 0); A = p.harmony('Cm9:8 | Abmaj7:8 | Fm9:8 | Gm7:8', 4); B = p.harmony('Abmaj7:8 | Bb6:8 | Cm9:8 | Eb/G:8', 12); H = p.harmony('Fm9:16', 20); C_ = p.harmony('Cm9:8 | Abmaj7:8 | Fm9:8 | Gm7:8 | Abmaj7:8 | Bb6:8 | Cm9:16', 24)
    top = 'r:2 G4:2 | Bb4:1.5 Ab4:2.5 | r:2 F4:2 | D5:3 C5:1 | r:2 Eb5:2 | C5:1.5 G4:2.5 | Bb4:4 | r:4'; L = tune(top, 12, .9) + tune(top, 32, 1.0); talk = ((0, .6, 1), (1.5, .35, .7), (2.25, .6, .9), (3.5, .4, .8), (4.75, .5, .8), (5.5, 1.1, 1), (7.25, .5, .7))
    say = lambda ch, at: [(b + o, d, m, v) for b, l, m, _ in bass(ch, at) for o, d, v in talk if o < l]
    p.track('sub', -14.5, V.sub, 0, 'cabin', None, duck=.6, warm=.5, bend=SNAP); p.play('sub', bass(I, 30) + say(A + B + C_, 30) + bass(H, 29))
    p.track('talk', -17, V.reese, 0, 'cabin', -18, duck=.45, cut=520, move=1.0, rate=2.9, cents=15, sat=1.6, eq=QUIET, bend=SNAP, auto=[(0, -30), (4, 0), (20, -30), (24, 1)]); p.play('talk', say(A + B + C_, 42))
    p.track('cold', -16.5, V.lead, .06, 'nave', -9, (.75, -11), melody=True, cut=3.2, bite=.5, square=.7, res=.15, eq=[('peak', 2600, -4, .6)], bend=dict(attack=.03, release=.4, glide=.09, dip=.25, swell=.2)); p.play('cold', L)
    p.track('late', -22, V.stab, .12, 'hall', -9, (.75, -12), duck=.35, voices=5, cut=4, dec=.35, eq=[('hp', 200), *QUIET], auto=[(4, -2), (12, 0), (20, -30), (24, 1)])
    for ln in voices(A + B + C_, 53, 72, 4, L): p.play('late', [(b + k + o, l, m, v) for b, d, m, _ in ln for k in range(0, int(d), 8) for o, l, v in ((1.5, .5, .9), (4.5, .4, .7), (6.75, .9, .85))])
    p.track('air', -25, V.pad, 0, 'void', -6, duck=.4, cut=1100, eq=[('hp', 220)], bend=SLOW, auto=[(0, 3), (4, -4), (12, 0), (20, 4), (24, -2)]); p.parts('air', voices(I + A + B + H + C_, 55, 72, 4, L))
    drum_kit(p, -12.5, -14.5, -30); dnb(p, [*range(4, 20), *range(24, 40)], (11, 19, 31, 39), 29, 53)
    p.track('drop', -14, V.boom, 0, 'void', -9, drum=True, length=3.4); p.play('drop', [(b * 4, 1, 27, v) for b, v in ((0, .6), (4, 1), (12, .7), (20, .9), (24, 1), (32, .8))]); p.steps('kick', [0, 2, 20, 22], 'X...............', 29, .6); p.cuts = [(3.76, 3.98), (23.6, 23.98)]
    return p


def black_doors():
    """Slow and heavy. Something very large walks. Brass answers from behind a wall."""
    p = Piece('black-doors', 'Black Doors', 92, 20, 'F# minor', FREE, 'Slow and heavy. Something very large walks, and brass answers from behind a wall.', True, target=-15.0)
    I = p.harmony('F#m:8', 0); A = p.harmony('F#m:8 | D/F#:4 | Bm/F#:4 | F#m:8 | G/B:4 | C#m:4', 2); B = p.harmony('D:4 | Bm:4 | G:4 | C#sus4:4 | F#m:8', 10); E = p.harmony('F#m:4 | G/F#:4 | F#m:8', 16)
    L = tune('F#3:3 C#4:1 | A3:4 | B3:2 F#3:2 | r:4 | F#3:3 D4:1 | C#4:4 | B3:2 G3:2 | G#3:4', 2, 1) + tune('A3:2 D4:2 | F#4:3 D4:1 | D4:2 B3:2 | C#4:2 F#3:2 | A3:4 | r:4', 10, 1)
    p.track('sub', -13.5, V.sub, 0, 'cabin', None, duck=.5, warm=.6, bend=dict(attack=.02, release=.2, glide=.05, dip=.2, swell=0)); p.play('sub', bass(I + E, 30) + bass(A + B, 30, 4, .9))
    p.track('doors', -16.5, V.reese, 0, 'hall', -14, duck=.45, cut=240, move=.5, rate=.25, cents=18, sat=2.0, eq=QUIET, bend=dict(attack=.03, release=.2, glide=.05, dip=.25, swell=.2), sweep=[(0, 130), (2, 300), (10, 760), (16, 200), (20, 130)]); p.play('doors', bass(I, 30) + bass(A + B + E, 42, 2, .7))
    p.track('brass', -14, V.horns, 0, 'nave', -5, melody=True, players=8, bright=.5, formant=300, edge=1.5, eq=[('peak', 2400, -7, .6)], bend=dict(attack=.12, release=.7, glide=.08, dip=.25, swell=.4)); p.play('brass', L)
    p.track('men', -20, V.choir, 0, 'void', -4, vowel='oo', to='oh', players=9, size=1.35, vib=6, air=.02, eq=[('peak', 2600, -6, .6)], bend=SLOW, auto=[(0, -6), (10, 1), (16, -3)]); p.parts('men', voices(A + B + E, 42, 60, 3, L))
    p.track('foot', -11.5, V.drum, 0, 'nave', -9, drum=True, length=1.7, skin=.6, sag=5); p.track('wall', -14, V.drum, -.15, 'void', -7, drum=True, length=1.4, skin=.9, sag=2); p.track('hands', -23, V.drum, .3, 'hall', -10, drum=True, length=.3, skin=.7, sag=1, eq=[('hp', 100)])
    p.steps('foot', range(2, 16), ['X.....X.........', 'X.....X...x.....'], 27); p.steps('wall', range(2, 16), '....X.......X...', 36); p.steps('hands', range(6, 16), ['--o---o---o-o-x-', '--o---o-x-o-x-xx'], 47); p.steps('foot', [0, 1, 16, 17, 18, 19], 'X...............', 27, .7)
    p.track('bell', -20, V.bronze, .2, 'void', -4, drum=True, tail=7, hard=.4, eq=[('peak', 2300, -6, .5)]); p.play('bell', [(b * 4, 6, 42, v) for b, v in ((0, .7), (2, 1), (6, .7), (10, 1), (14, .7), (16, .9))]); p.track('floor', -14, V.boom, 0, 'void', -8, drum=True, length=4); p.play('floor', [(b * 4, 4, 25, v) for b, v in ((2, 1), (10, 1), (16, .8))]); p.cuts = [(1.72, 1.98), (9.7, 9.98)]
    return p


def teeth():
    """For the enemies that are not human. A limping beat of three, three, two. A throat. Strings that crawl."""
    p = Piece('teeth', 'Teeth', 138, 28, 'around B, no safe note', FREE, 'For enemies that are not human. A limping beat, a throat that speaks, and strings that crawl.', True, target=-15.0)
    I = p.harmony('Bm:16', 0); A = p.harmony('Bm:8 | C/B:8 | Bm:8 | Fdim/B:8', 4); B = p.harmony('Em/B:8 | C/B:8 | Fdim/B:8 | Bm:8', 12); H = p.harmony('Bmb6:16', 20); E = p.harmony('Bm:8 | C/B:8', 24)
    p.track('sub', -14, V.sub, 0, 'cabin', None, duck=.55, warm=.6, bend=dict(attack=.01, release=.1, glide=.12, dip=.2, swell=0)); limp = ((0, 1.3, 1), (1.5, 1.3, .9), (3, .9, 1)); p.play('sub', bass(I + H, 23) + [(b * 4 + o, d, m, v) for b, m in ((b, 23 if b % 8 < 6 else 24) for b in [*range(4, 20), *range(24, 28)]) for o, d, v in limp])
    p.track('throat', -15.5, V.creature, 0, 'nave', -9, melody=False, size=1.5, rough=.8, under=1.0, vowel='oh', to='ah', eq=[('peak', 2600, -5, .6)], bend=dict(attack=.05, release=.3, glide=.25, dip=.2, swell=.5, fall=2)); p.play('throat', [(b * 4 + o, d, m, v) for b in (4, 6, 8, 10, 12, 14, 16, 18, 24, 26) for o, d, m, v in ((1.5, 2.2, 35, .9), (6, 1.6, 36 if b % 4 else 41, 1))] + [(82, 9, 30, .6)])
    p.track('jaw', -18, V.growl, 0, 'cabin', -14, duck=.4, vowels=(210, 980), rate=2.3, dirt=3.2, eq=QUIET, bend=dict(attack=.01, release=.08, glide=.06, dip=.3, swell=.2), auto=[(0, -30), (8, -30), (8.1, 0), (20, -30), (24, 1)]); p.play('jaw', [(b * 4 + o, d * .8, 35 + (b % 4 == 3), v) for b in [*range(8, 20), *range(24, 28)] for o, d, v in limp])
    p.track('crawl', -21, V.strings, .1, 'nave', -6, players=11, bright=.7, vib=20, cents=22, eq=[('peak', 2500, -5, .6)], bend=dict(attack=.8, release=.4, glide=1.4, dip=0, swell=.8), auto=[(0, -8), (4, -3), (19.9, 3), (20, -12), (24, 2)])
    p.parts('crawl', [[(0, 16, 59, .5), (16, 8, 60, .6), (24, 8, 61.5, .7), (32, 8, 63, .8), (40, 8, 65, .8), (48, 8, 66.5, .9), (56, 12, 68, .9), (68, 12, 71, 1)], [(0, 16, 59, .5), (16, 8, 58.4, .6), (24, 8, 57, .7), (32, 8, 56, .7), (40, 8, 54.5, .8), (48, 8, 53, .8), (56, 12, 52.4, .9), (68, 12, 50, 1)], [(80, 16, 59, .7), (96, 8, 65, .9), (104, 8, 66, 1)]])
    p.track('one', -11.5, V.drum, 0, 'hall', -11, drum=True, length=1.1, skin=.5, sag=6); p.track('two', -15, V.drum, .1, 'nave', -8, drum=True, length=.8, skin=1.0, sag=3); p.track('bones', -23, V.drum, -.3, 'room', -9, drum=True, length=.16, skin=1.0, sag=.5, eq=[('hp', 160)])
    on = [*range(4, 20), *range(24, 28)]; p.steps('one', on, ['X.....x.........', 'X.....x.....x...'], 26); p.steps('two', on, '............X...', 38); p.steps('bones', range(8, 20), ['--.o--.o--.o-o--', '-o.--o.--o.-oxox'], 57); p.steps('one', [0, 2, 20, 22], 'X..x............', 26, .6)
    p.track('floor', -13.5, V.boom, 0, 'void', -8, drum=True, length=3.6); p.play('floor', [(b * 4, 4, 24, v) for b, v in ((0, .6), (4, 1), (12, 1), (20, .8), (24, 1))]); p.cuts = [(11.62, 11.98), (19.7, 20.0), (23.7, 23.98)]
    return p


def every_gun():
    """The whole line fires. Horns and a choir climb one step at a time over drums that never rest."""
    p = Piece('every-gun', 'Every Gun', 150, 32, 'G minor', FREE, 'The whole line fires. Horns and a choir climb one step at a time over drums that never rest.', True, target=-15.0)
    I = p.harmony('Gm:16', 0); A = p.harmony('Gm:8 | Eb/G:8 | Cm/G:8 | D7sus4:8', 4); B = p.harmony('Eb:8 | F:8 | Gm:8 | Bb/D:8 | Eb:8 | Cm:8 | D7sus4:8 | D:8', 12); E = p.harmony('Gm:8 | Eb/G:8', 28)
    L = tune('G3:3 D4:1 | Bb3:4 | G3:3 Eb4:1 | C4:4 | C4:3 G4:1 | Eb4:4 | D4:2 G4:2 | A4:4', 4, .9) + tune('Bb4:3 G4:1 | Eb4:2 G4:2 | C5:3 A4:1 | F4:4 | D5:3 Bb4:1 | G4:2 A4:2 | Bb4:4 | r:2 F4:2 | G4:3 Bb4:1 | Eb5:4 | C5:2 D5:2 | Eb5:4 | D5:4 | r:2 C5:2 | A4:4 | r:4', 12, 1)
    p.track('sub', -14.5, V.sub, 0, 'cabin', None, duck=.55, warm=.55, bend=SNAP); p.play('sub', bass(I, 31) + bass(A + B + E, 31, 1, .7)); p.track('engine', -18, V.reese, 0, 'cabin', -16, duck=.5, cut=420, move=.8, rate=1.2, cents=16, sat=1.5, eq=QUIET, bend=SNAP, sweep=[(0, 160), (4, 420), (12, 900), (27.8, 1700), (28, 300), (32, 160)]); p.play('engine', bass(I, 43, 4) + bass(A + B + E, 43, .5, .75))
    p.track('horns', -14, V.horns, .05, 'nave', -7, melody=True, players=8, bright=.7, formant=380, edge=1.2, eq=[('peak', 2600, -5, .6)], bend=dict(attack=.07, release=.5, glide=.06, dip=.25, swell=.35)); p.play('horns', L); p.track('low horns', -18, V.horns, -.1, 'nave', -7, players=5, bright=.5, formant=280, edge=1.5, eq=QUIET, bend=dict(attack=.08, release=.5, glide=.06, dip=.25, swell=.35)); p.play('low horns', shifted([n for n in L if n[0] >= 48], -12))
    p.track('choir', -18.5, V.choir, 0, 'void', -5, vowel='oh', to='ah', players=12, size=1.1, vib=12, air=.03, eq=[('peak', 2700, -5, .6)], bend=dict(attack=.3, release=1, glide=.1, dip=.2, swell=.4), auto=[(4, -10), (12, 0), (28, 1), (30, -6)]); p.parts('choir', voices(A + B + E, 50, 70, 4, L))
    p.track('wires', -24, V.spicc, .2, 'hall', -11, duck=.3, bright=.6, eq=QUIET, auto=[(0, -10), (4, 0), (28, 0), (32, -10)]); p.play('wires', run(I + A + B + E, (0, 1, 2, 1, 3, 2, 1, 2), .5, 43, 62, (1, .5, .7, .5), .6))
    p.track('kick', -12.5, V.drum, 0, 'hall', -13, drum=True, length=1.0, skin=.5, sag=5); p.track('snare', -15.5, V.snare, 0, 'nave', -8, drum=True, crack=.7, body_=1.2, length=.2); p.track('toms', -18, V.drum, .25, 'hall', -10, drum=True, length=.5, skin=.6, sag=2, eq=[('hp', 70)])
    on = [*range(4, 28)]; p.steps('kick', on, ['X..x..X.....x...', 'X..x..X...x...x.'], 29); p.steps('snare', on, '....X.......X...', 50); p.steps('toms', range(8, 28), ['..o.-.o.--o.-.ox', '..o.-.o.o-x.o.xX'], 43); p.steps('toms', [30, 31], ['o...o...o.o.o.o.', 'ooooxxxxXXXXXXXX'], 43); p.steps('kick', [0, 1, 2, 3, 28, 29, 30, 31], 'X.......x.......', 29, .8)
    p.track('floor', -14, V.boom, 0, 'void', -9, drum=True, length=3.5); p.play('floor', [(b * 4, 4, 26, v) for b, v in ((0, .7), (4, .9), (12, 1), (20, 1), (28, 1))]); p.cuts = [(27.76, 27.98)]
    return p


def blackout_run():
    """Run dark, run fast. A synth engine of sixteenths, a wide bass, a tune like a light on wet steel."""
    p = Piece('blackout-run', 'Blackout Run', 126, 28, 'B minor', FREE, 'Run dark, run fast. A synth engine that never lets go, a wide bass, and a tune like a light on wet steel.', True, target=-15.0)
    I = p.harmony('Bm9:16', 0); A = p.harmony('Bm9:8 | Gmaj7:8 | Em9:8 | F#m7:8', 4); B = p.harmony('Gmaj7:8 | A6:8 | Bm9:8 | F#m7:8', 12); C_ = p.harmony('Em9:8 | Gmaj7:8 | Bm9:16', 20)
    L = tune('F#4:3 D4:1 | r:1 B4:3 | C#5:3 A4:1 | E4:4 | D5:3 C#5:1 | r:1 F#4:3 | A4:2 C#5:2 | E5:4 | D5:3 B4:1 | r:1 G4:3 | F#4:4', 12, .95)
    p.track('sub', -14.5, V.sub, 0, 'cabin', None, duck=.65, warm=.5, bend=SNAP); p.play('sub', bass(I + A + B + C_, 30, .5, .7)); p.track('wide', -18, V.reese, 0, 'hall', -14, duck=.5, cut=460, move=.6, rate=.5, cents=20, sat=1.3, eq=QUIET, bend=dict(attack=.02, release=.2, glide=.05, dip=.2, swell=.1), sweep=[(0, 180), (4, 380), (12, 1000), (20, 1600), (24, 500), (28, 180)]); p.play('wide', bass(I + A + B + C_, 42))
    p.track('engine', -20.5, V.pluck, .15, 'hall', -10, (.75, -10), duck=.45, cut=5, dec=.14, res=.22, eq=[('hp', 150), *QUIET], auto=[(0, -4), (4, 0), (12, -1), (20, 1), (28, -5)]); p.play('engine', run(I + A + B + C_, (0, 2, 1, 3, 2, 4, 1, 3, 0, 3, 2, 5, 1, 4, 2, 3), .25, 47, 68, (1, .5, .7, .45), .7))
    p.track('light', -15.5, V.lead, -.05, 'nave', -7, (.75, -10), melody=True, cut=3.6, bite=.6, square=.4, res=.18, vib=15, eq=[('peak', 2700, -4, .6)], bend=dict(attack=.06, release=.8, glide=.12, dip=.2, swell=.25)); p.play('light', L)
    p.track('sky', -23, V.pad, 0, 'void', -5, duck=.5, cut=1500, voices=9, eq=[('hp', 200), ('peak', 2600, -5, .6)], bend=SLOW, auto=[(0, 2), (4, -4), (12, 0), (20, 2), (24, 1)]); p.parts('sky', voices(I + A + B + C_, 54, 71, 4, L))
    p.track('kick', -12, V.kick, 0, 'cabin', -20, drum=True, length=.36, loose=0); p.track('snare', -15.5, V.snare, 0, 'nave', -7, drum=True, crack=.7, body_=1.1, length=.24, loose=.001); p.track('hats', -31, V.hat, .2, 'cabin', -14, drum=True); p.track('toms', -19, V.drum, -.25, 'nave', -8, drum=True, length=.5, skin=.4, sag=3)
    p.steps('kick', range(4, 24), 'X...X...X...X...', 30); p.steps('snare', range(4, 24), '....X.......X...', 51); p.steps('hats', range(8, 24), '..x...x...x...xo', 60); p.steps('toms', (11, 19, 23), '........x.xoX.X.', 41); p.steps('kick', [0, 1, 2, 3, 24, 25, 26, 27], 'X.......x.......', 30, .7)
    p.track('floor', -14.5, V.boom, 0, 'void', -9, drum=True, length=3.2); p.play('floor', [(b * 4, 4, 26, v) for b, v in ((0, .5), (4, 1), (12, 1), (20, .9), (24, .8))]); p.cuts = [(11.76, 11.98)]
    return p


# ================================================================ flight
def under(p, H, deep=-15.0, low=28):
    p.track('deep', deep, V.drone, 0, 'void', -9, dark=1.3, partials=12, beat=.09, bend=dict(attack=2.5, release=3, glide=.6, dip=0, swell=.1)); p.play('deep', bass(H, low)); p.track('sub', deep - 6, V.sub, 0, 'cabin', None, warm=.4, bend=dict(attack=2, release=3, glide=.6, dip=0, swell=.1)); p.play('sub', bass(H, low))


def twilight_lane():
    """A slow machine of light: a figure of soft plucks that echoes, and one gliding voice above it."""
    p = Piece('twilight-lane', 'Twilight Lane', 72, 24, 'A minor', FREE, 'A slow machine of light: soft plucks that echo, and one gliding voice above them.', target=-19.0)
    H = p.harmony('Am9:16 | Fmaj7:8 | Cmaj9:8 | Dm9:8 | Em7:8 | Fmaj7:8 | G6:8 | Am9:16 | Fmaj7:8 | Am9:8', 0); L = tune('E4:3 C5:1 | B4:4 | r:1 G4:3 | A4:2 F4:2 | E4:4 | r:2 D4:2 | G4:3 E4:1 | B4:4', 6, .85) + tune('r:2 C5:2 | A4:4 | B4:3 D5:1 | G4:4 | C5:4 | r:1 B4:2 G4:1 | E4:4', 14, .9); under(p, H, -16, 31)
    p.track('lamps', -20, V.pluck, .2, 'nave', -5, (.75, -6), cut=3.2, dec=.4, res=.14, eq=[('peak', 2500, -4, .6)], auto=[(0, -6), (4, 0), (14, 1), (22, -4), (24, -6)]); p.play('lamps', run(H, (0, 2, 4, 1, 3, None, 2, 5), .5, 45, 69, (.9, .5, .7, .5), .8))
    p.track('glide', -16, V.lead, -.06, 'void', -4, melody=True, cut=2.4, bite=.3, square=.6, res=.1, vib=16, eq=[('hs', 3200, -5)], bend=dict(attack=.25, release=1.6, glide=.22, dip=.2, swell=.35)); p.play('glide', L)
    p.track('sky', -21, V.pad, 0, 'void', -4, cut=900, voices=9, cents=11, swing=.5, rate=.07, bend=SLOW, sweep=[(0, 300), (6, 1300), (10, 800), (16, 2600), (22, 700), (24, 300)]); p.parts('sky', voices(H, 48, 68, 4, L)); return p


def long_way_down():
    """Voices in a space without walls. A piano drops one note at a time."""
    p = Piece('the-long-way-down', 'The Long Way Down', 48, 16, 'C# minor', FREE, 'Voices in a space without walls, and a piano that drops one note at a time.', target=-19.0)
    H = p.harmony('C#m9:8 | Amaj7:8 | F#m9:8 | G#m7:8 | Amaj7:8 | B6:8 | C#m9:8 | C#m:8', 0); L = tune('G#4:4 | r:2 E4:2 | C#5:4 | r:2 G#4:2 | A4:4 | r:1 G#4:1 C#4:2 | B4:4 | r:4 | E5:4 | C#5:2 G#4:2 | F#4:4 | r:2 D#4:2 | E4:4', 1, .7); under(p, H, -15, 25)
    p.track('women', -18.5, V.choir, .1, 'void', -2, vowel='oo', to='ah', players=14, size=1.0, vib=10, air=.07, eq=[('hs', 3200, -5)], bend=dict(attack=2.5, release=4, glide=.4, dip=.1, swell=.6), auto=[(0, -8), (4, 0), (10, 2), (16, -8)]); p.parts('women', voices(H, 56, 74, 3, L)); p.track('men', -21, V.choir, -.1, 'void', -3, vowel='oo', to='oh', players=9, size=1.3, vib=6, air=.04, eq=[('hs', 2600, -6)], bend=SLOW, auto=[(0, -12), (6, 0), (14, 0), (16, -12)]); p.parts('men', voices(H, 40, 57, 3))
    if GAME: p.track('drops', -16.5, V.solo, .06, 'void', -2, melody=True, wood=12, bright=.32, vib=14, eq=[('hs', 2800, -6)], bend=dict(attack=.6, release=2.2, glide=.3, dip=.15, swell=.6, vib_wait=.6))  # a dark string has the tune
    else: p.track('drops', -16.5, V.piano, 0, 'void', -1, (1.5, -10), melody=True, felt=.75, loose=.015)
    p.play('drops', L); return p


def hull_song():
    """The ship hums to itself. A cello, a second one under it, and the metal that answers."""
    p = Piece('hull-song', 'Hull Song', 54, 18, 'G minor', FREE, 'The ship hums to itself: two cellos, close and dark, and far bells that answer.', target=-19.0)
    H = p.harmony('Gm:8 | Ebmaj7:8 | Cm9:8 | Gm/Bb:8 | Ebmaj7:8 | F6:8 | Dm7:8 | Gm:8 | Gm:8', 0); L = tune('D3:3 G3:1 | F3:4 | r:1 G3:1 Bb3:2 | Eb4:3 D4:1 | C4:4 | r:2 G3:2 | A3:3 Bb3:1 | D4:4 | r:1 C4:1 G3:2 | Bb3:4 | A3:3 C4:1 | F4:4 | r:1 D4:1 C4:1 A3:1 | G3:4', 2, .9); under(p, H, -17, 31)
    p.track('cello', -14.5, V.solo, .08, 'nave', -6, melody=True, low=True, wood=8, bright=.5, vib=14, eq=[('hs', 4000, -4)], bend=dict(attack=.3, release=1.4, glide=.14, dip=.3, swell=.5, vib_wait=.5)); p.play('cello', L); p.track('second', -20, V.solo, -.2, 'nave', -5, low=True, wood=11, bright=.35, vib=10, eq=[('hs', 3000, -5)], bend=dict(attack=.7, release=2, glide=.3, dip=.15, swell=.4), auto=[(0, -4), (6, 0), (16, -2)]); p.parts('second', voices(H, 43, 60, 3, L)[:1])
    p.track('strings', -23, V.strings, 0, 'void', -5, players=9, bright=.35, vib=6, mute=True, bend=SLOW, auto=[(0, -8), (6, 0), (12, 2), (18, -8)]); p.parts('strings', voices(H, 50, 69, 4, L)); p.track('bells', -25, V.bronze, .3, 'void', -1, drum=True, tail=9, hard=.2, eq=[('hs', 2500, -6)]); p.play('bells', [(b, 6, m, v) for b, m, v in ((0, 43, .7), (22, 50, .5), (40, 43, .6), (62, 46, .5))]); return p


def gold_and_dust():
    """The star comes up through the dust. Far horns, wide and calm."""
    p = Piece('gold-and-dust', 'Gold and Dust', 58, 18, 'D, bright and open', FREE, 'The star comes up through the dust. Far horns, wide and calm, over slow strings.', target=-19.0)
    H = p.harmony('Dsus2:8 | Dmaj7:8 | Bm7:8 | Gmaj9:8 | Em9:8 | A7sus4:8 | Bm7:8 | Gmaj9:8 | Dsus2:8', 0); L = tune('D3:2 A3:2 | E4:4 | r:2 D4:2 | F#3:4 | G3:2 D4:2 | B3:4 | r:1 E4:3 | D4:2 A3:2 | F#4:4 | r:2 E4:1 D4:1 | B3:4 | A3:4', 3, .9); under(p, H, -16, 26)
    p.track('horns', -14.5, V.horns, -.05, 'void', -3, melody=True, players=6, bright=.42, formant=330, edge=.7, eq=[('hs', 2400, -5)], bend=dict(attack=.4, release=1.6, glide=.12, dip=.2, swell=.5)); p.play('horns', L)
    p.track('strings', -19.5, V.strings, 0, 'void', -5, players=14, bright=.55, vib=9, bend=dict(attack=1.6, release=3, glide=.2, dip=.1, swell=.5), auto=[(0, -10), (6, 0), (10, 3), (14, 1), (18, -10)]); p.parts('strings', voices(H, 52, 74, 4, L))
    if not GAME: p.track('dust', -28, V.ping, .3, 'void', -1, (.75, -6), tail=5, metal=.1, loose=.05); p.play('dust', [(b, 3, m, v) for b, m, v in ((4, 81, .5), (9.5, 78, .4), (19, 86, .5), (30.5, 81, .4), (43, 88, .4), (51.5, 81, .5), (66, 78, .4))])
    p.track('light', -23, V.pad, 0, 'void', -5, cut=1200, voices=9, cents=9, bend=SLOW, sweep=[(0, 260), (8, 1500), (11, 4200), (15, 1200), (18, 260)]); p.parts('light', voices(H, 57, 76, 3, L)); return p


def far_from_every_star():
    """Almost nothing: a pulse like a slow heart, one low string, and a tone that bends."""
    p = Piece('far-from-every-star', 'Far From Every Star', 60, 18, 'F minor', FREE, 'Almost nothing: a pulse like a slow heart, one low string, and a tone that bends.', target=-20.0)
    H = p.harmony('Fm:16 | Dbmaj7:8 | Bbm9:8 | Fm/Ab:8 | Cm7:8 | Dbmaj7:8 | Fm:16', 0); L = tune('F4:4 | r:1 Ab4:2 G4:1 | C4:4 | r:4 | F4:3 Db5:1 | C5:4 | r:2 Bb4:2 | G4:4 | r:4 | Ab4:3 F4:1 | Eb4:2 C4:2 | F4:4', 4, .75); under(p, H, -15, 29)
    p.track('bend', -17, V.solo, .1, 'void', -1, melody=True, wood=21, bright=.3, vib=20, eq=[('hs', 2800, -6)], bend=dict(attack=.9, release=2.4, glide=.5, dip=.1, swell=.6, vib_wait=.8)); p.play('bend', L)
    p.track('heart', -17, V.drum, 0, 'void', -7, drum=True, length=1.2, skin=.15, sag=3, eq=[('lp', 500)]); p.steps('heart', range(0, 18, 1), 'X..o............', 26, .8); p.track('air', -22, V.choir, 0, 'void', -2, vowel='mm', to='oo', players=8, size=1.2, vib=5, air=.12, eq=[('hs', 2500, -5)], bend=SLOW, auto=[(0, -10), (5, 0), (13, 0), (18, -10)]); p.parts('air', voices(H, 48, 66, 3, L))
    return p


FIGHT = [nothing_between_us, no_quarter, black_doors, teeth, every_gun, blackout_run]
FLIGHT = [through_the_dust, twilight_lane, long_way_down, hull_song, gold_and_dust, far_from_every_star]
W.PIECES.clear(); W.PIECES.update({fn().name: fn for fn in FIGHT + FLIGHT})

if __name__ == '__main__':
    W.main()
