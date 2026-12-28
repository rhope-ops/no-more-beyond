#!/usr/bin/env python3
"""Two short pieces for the storm set: one for a fight, one for flying close to your own ship. New melodies; the engine and the voices are those of
westerlund_score.py and westerlund_voices.py (native tools only).

  python3 tools/music/westerlund_storm_score.py --out DIR [--only nothing-between-us] [--pics DIR]     DIR/music/<piece>.mp3 and DIR/music.json
  python3 tools/music/westerlund_storm_score.py --score | --check                                      the notes only | the melodies against every older theme

Why they differ from the older music (the Maintainer, 2026-12-28: the music does not fit the theme): few and large sounds in place of a full band, most of
the energy under 200 Hz, and a hole at 1 to 5 kHz, because that is where the guns and the beams speak. The fight piece has a gap of four bars at
28.6 s, where storm_fight.py holds its breath.
"""
import westerlund_score as W
from westerlund_score import V, Piece, bass, tune, voices

QUIET = [('peak', 2300, -7, .5), ('hs', 5200, -5)]  # the place of the guns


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
    p.track('far', -29, V.ping, .3, 'void', -2, tail=6, metal=.1, loose=.05); p.play('far', [(b, 3, m, v) for b, m, v in ((13.5, 83, .6), (29, 78, .5), (30.5, 83, .4), (47, 86, .5), (61.5, 78, .4))])
    return p


W.PIECES.clear(); W.PIECES.update({'nothing-between-us': nothing_between_us, 'through-the-dust': through_the_dust})

if __name__ == '__main__':
    W.main()
