#!/usr/bin/env python3
"""Three battle songs for each faction, played while you fight it: one while you stalk each other, one for the full fight, one for the end. On the engine of westerlund_score.py, native tools only.

  python3 tools/music/westerlund_factions.py --out DIR [--only quorum] [--pics DIR]     DIR/music/<piece>.mp3 and DIR/music.json
  python3 tools/music/westerlund_factions.py --score | --check                           the notes only | the melodies against every older theme

The measure is No Quarter (westerlund_storm_score.py): "i love No Quarter" (the Maintainer, 2026-12-28). What it does: 174 beats a minute, but the sub moves at half that speed; a broken beat; a bass that talks between the
drums and is silent on them; six or seven layers, no more; one cold line that arrives late, on the third beat; four bars with almost nothing, then all of it at once. So: speed over weight, holes, one idea on top.
What makes a faction is not the key. It is a figure that you know after two bars, its own sounds, and the way it moves and stops. SET says which song is for what.
"""
import sys
import westerlund_score as W
from westerlund_score import V, Piece, bass, drum_kit, dnb, tune, voices

QUIET = [('peak', 2300, -6, .5), ('hs', 5200, -5)]  # the place of the guns
FREE = [(0, 'free', '')]
SNAP = dict(attack=.006, release=.05, glide=.02, dip=.35, swell=0)
GATE = dict(attack=.004, release=.012, glide=.004, dip=.95, swell=0)  # it stops as if cut with a knife
PIECES, SET = {}, {}


def song(who, job):
    def keep(fn): n = fn.__name__.replace('_', '-'); PIECES[n] = fn; SET.setdefault(who, {})[job] = n; return fn
    return keep


# ================================================================ The Congress: people who live on as one machine. Five tips, one thought
TIPS = (-.85, .85, -.45, .45, 0)  # where the five stand


def tips(p, db=-19.0, room='room', wet=-13, cut=5.0, dec=.10, auto=None):
    """Five short voices, each with its own place. Together they are one pulse that runs around your head."""
    for i, pan in enumerate(TIPS): p.track(f'tip{i}', db - 4.5, V.stab, pan, room, wet, duck=.15, voices=3, cents=6, cut=cut, dec=dec, loose=0, eq=[('hp', 170), ('peak', 2600, -4, .6), ('hs', 6500, -5)], auto=auto)


def five(p, at, chord, v=1.0, turn=0, last=0):
    """Five sixteenths, one from each tip, then nothing. last: the fifth goes on for so many beats. Nothing over E5: he wants no high struck note."""
    chord = [m - 12 if m > 76 else m for m in chord]
    for i in range(5): p.play(f'tip{(i + turn) % 5}', [(at + i / 4, last if last and i == 4 else .16, chord[i], v * (1 if i in (0, 4) else .8))])


def vote(p, at, chord, d=.18, v=1.0):
    """All five at once."""
    for i, m in enumerate(chord): p.play(f'tip{i}', [(at, d, m, v)])


def minds(p, db, wet=-9, room='nave', vowel='eh', to=None, auto=None):
    """A choir without breath or vibrato: five minds that say one thing."""
    p.track('minds', db, V.choir, 0, room, wet, duck=.2, vowel=vowel, to=to, players=5, size=1.12, vib=0, cents=3, air=.0, eq=[('hp', 180), ('peak', 2600, -5, .6), ('hs', 5000, -6)], bend=GATE, auto=auto)


def talk(ch, around, says):
    """The bass speaks between the drums. says: (beat, beats, loudness) in two bars."""
    return [(b + o + k, min(d, l - o - k), m, v) for b, l, m, _ in bass(ch, around) for k in range(0, int(l), 8) for o, d, v in says if o + k < l]


def low_end(p, sub=-14.5, talks=-15.5, cut=560, rate=5.0, auto=None):
    p.track('sub', sub, V.sub, 0, 'cabin', None, duck=.6, warm=.55, bend=SNAP); p.track('talk', talks, V.reese, 0, 'cabin', -20, duck=.45, cut=cut, move=1.1, rate=rate, cents=9, sat=1.9, eq=QUIET, bend=GATE, auto=auto)


def drops(p, at): p.track('drop', -14, V.boom, 0, 'void', -9, drum=True, length=3.2); p.play('drop', [(b * 4, 1, 26, v) for b, v in at])


SAYS = ((.5, .22, .8), (.75, .22, .7), (1.5, .4, 1), (2.75, .5, .9), (3.5, .2, .7), (3.75, .2, .8), (4.5, .3, .9), (5.75, .2, .7), (6, .2, .8), (6.25, .2, .9), (6.5, .2, 1), (6.75, .35, 1))


@song('cng', 'stalk')
def quorum():
    """They count who is there. One voice, two, three, four, five. Nothing hurries, and each time it stops dead."""
    p = Piece('quorum', 'Quorum', 174, 32, 'D minor', FREE, 'They count who is there: one voice, two, three, four, five. Nothing hurries, and each time it stops dead.', True, target=-16.5)
    A = p.harmony('Dm9:16', 0); B = p.harmony('Dm9:8 | Bbmaj7:8 | Ebmaj7:8 | Dm9:8', 4); C = p.harmony('Gm9:8 | Bbmaj7:8 | Ebmaj7:8 | A7sus4:8', 12); D = p.harmony('Dm9:16', 20); E = p.harmony('Dm9:8 | Bbmaj7:8 | Ebmaj7:8 | Dm9:8', 24)
    tips(p, -18.5, 'hall', -9, cut=3.4, dec=.09); c1, c2, c3, c4, c5 = (62, 69, 64, 72, 77), (62, 70, 65, 72, 77), (62, 70, 67, 74, 79), (62, 70, 65, 74, 81), (64, 69, 62, 74, 79)
    for b in range(4): [p.play(f'tip{i}', [(b * 4 + i / 4, .16, c1[i], .95)]) for i in range(b + 1)]  # the count
    for b, c in zip(range(4, 20, 2), (c1, c2, c3, c1, c4, c2, c3, c5)): five(p, b * 4, c, .9, b // 2); five(p, b * 4 + 6.5, c, .55, b // 2 + 2) if b >= 8 else None
    for b, c in zip(range(24, 32, 2), (c1, c2, c3, c1)): five(p, b * 4, c, 1, b // 2); five(p, b * 4 + 2.5, c, .6, b // 2 + 1); five(p, b * 4 + 6.5, c, .8, b // 2 + 3)
    low_end(p, -14, -18, 420, 3.0, [(0, -30), (4, -30), (8, 0), (20, -30), (24, 1)]); p.play('sub', [(b + o, d, m, v) for b, l, m, _ in bass(A + B + C + D + E, 26) for k in range(0, int(l), 8) for o, d, v in ((k, 1.6, 1), (k + 5.5, .9, .7))]); p.play('talk', talk(B[2:] + C + E, 38, ((1.5, .4, .9), (2.75, .3, .7), (6, .2, .8), (6.25, .2, .8), (6.5, .5, 1))))
    minds(p, -21, -6, 'void', 'mm', 'oh', [(0, -30), (8, -4), (12, 0), (20, 3), (24, -1)]); lines = voices(C + D + E, 50, 69, 5); [p.play('minds', [(b + (0 if b >= 96 or b < 80 else 2.0 * i), d - .5 - (2.0 * i if 80 <= b < 96 else 0), m, v) for b, d, m, v in ln]) for i, ln in enumerate(lines)]; p.tracks['minds']['split'] = [[(b + (0 if b >= 96 or b < 80 else 2.0 * i), d - .5 - (2.0 * i if 80 <= b < 96 else 0), m, v) for b, d, m, v in ln] for i, ln in enumerate(lines)]
    drum_kit(p, -13, -16, -31); half = [*range(4, 20), *range(24, 32)]; p.steps('kick', half, ['X...............', '..........x.....'], 29); p.steps('snare', [b for b in range(12, 20)] + [*range(24, 32)], ['................', 'X...............'], 53, .85); p.steps('ghost', half, ['....-..-........', '......-..-.-....'], 56); p.steps('hats', half, '....x.......x...', 60, .8)
    drops(p, ((0, .8), (4, 1), (12, .8), (20, 1), (24, 1))); p.cuts = [(3.5, 3.98), (11.7, 11.98), (19.35, 19.98), (23.6, 23.98), (31.7, 31.98)]; return p


@song('cng', 'fight')
def the_ayes_have_it():
    """Five short notes run around your head and stop. Under them the broken beat and a bass that talks. A cold line comes late, and at the end the five speak it together."""
    p = Piece('the-ayes-have-it', 'The Ayes Have It', 174, 48, 'D minor', FREE, 'Five short notes run around your head and stop. A broken beat, a bass that talks between the drums, one cold line that comes late.', True, target=-15.0)
    I = p.harmony('Dm9:16', 0); A = p.harmony('Dm9:8 | Bbmaj7:8 | Ebmaj7:8 | C6:8', 4); B = p.harmony('Gm9:8 | Am7:8 | Bbmaj7:8 | C6:8', 12); H = p.harmony('Bbmaj9:16', 20); C = p.harmony('Dm9:8 | Bbmaj7:8 | Ebmaj7:8 | C6:8', 24); D = p.harmony('Gm9:8 | Am7:8 | Bbmaj7:8 | Ebmaj7:8 | Gm9:8 | Am7:8 | Dm9:16', 32)
    line = 'r:2.5 D5:1.5 | C5:1 A4:3 | r:2 C5:1 E5:1 | G4:4 | r:2.5 F5:1.5 | D5:1 A4:3 |'; L = tune(line + 'G4:1.5 A4:2.5 | r:4', 12, .85) + tune(line + 'G5:1.5 D5:2.5 | Bb4:3 r:1 | r:2.5 D5:1.5 | F5:1 A5:3 | r:2 G5:1 E5:1 | C5:4 | A4:1.5 D5:2.5 | D5:4 | r:4 | r:4', 32, 1.0)
    F = {'Dm': (62, 69, 64, 72, 77), 'Bb': (62, 70, 65, 72, 77), 'Eb': (63, 70, 67, 74, 79), 'C': (60, 67, 64, 69, 76), 'Gm': (62, 70, 65, 74, 81), 'Am': (60, 69, 64, 72, 79)}; tips(p, -17.5, cut=5.5, dec=.085, auto=[(0, 2), (4, 0), (12, -2.5), (20, -30), (24, 1), (32, -2), (46, 1)])
    for b, k in enumerate(('Dm', 'Dm')): five(p, b * 8, F[k]); five(p, b * 8 + 2, F[k], .7, 1); five(p, b * 8 + 4.5, F[k], .9, 2, .5)
    for at, ks in ((4, 'Dm Bb Eb C'), (12, 'Gm Am Bb C'), (24, 'Dm Bb Eb C'), (32, 'Gm Am Bb Eb Gm Am Dm Dm')):
        for i, k in enumerate(ks.split()): b = (at + 2 * i) * 4; five(p, b, F[k], 1, i); five(p, b + 2.75, F[k], .75, i + 1); five(p, b + 6.75, F[k], .85, i + 3) if at != 12 else None; vote(p, b + 5.5, F[k], .16, .8) if at >= 24 else None
    low_end(p, -14.5, -16.5, auto=[(0, -30), (3.9, -30), (4, 0), (20, -30), (24, 1)]); p.play('sub', bass(I, 26, 8, .5) + [(b + o + k, d, m, v) for b, l, m, _ in bass(A + B + C + D, 26) for k in range(0, int(l), 8) for o, d, v in ((0, .5, 1), (1.5, .4, .8), (2.75, 1.0, .9), (4.5, .4, .8), (6, 1.3, 1))] + bass(H, 34)); p.play('talk', talk(A + B + C + D, 38, SAYS))
    p.track('cold', -16, V.lead, .05, 'nave', -9, (.75, -12), melody=True, cut=3.4, bite=.5, square=.8, res=.16, vib=4, eq=[('peak', 2600, -4, .6)], bend=dict(attack=.012, release=.22, glide=.05, dip=.3, swell=.1)); p.play('cold', L)
    minds(p, -21, auto=[(0, -30), (12, -3), (20, 3), (24, 0), (32, 2)]); roll = voices(H, 50, 69, 5); parts = voices(C + D, 50, 70, 4, L)
    p.parts('minds', [[(b + 2.0 * i, d - 2.0 * i - 1, m, .9) for b, d, m, v in ln] for i, ln in enumerate(roll)] + [[(b + o, d, m, v) for b, l, m, _ in ln for k in range(0, int(l), 8) for o, d, v in ((k + 1.5, .9, .9), (k + 5.5, .4, .7), (k + 6.25, 1.2, 1)) if o < l] for ln in parts])
    drum_kit(p, -12.5, -14.5, -30); dnb(p, [*range(4, 20), *range(24, 47)], (11, 19, 31, 39), 29, 53); p.steps('kick', [0, 2, 20, 22], 'X...............', 29, .6); drops(p, ((0, .7), (4, 1), (12, .7), (20, .9), (24, 1), (32, .9), (47, 1))); p.cuts = [(3.45, 3.98), (11.8, 11.98), (23.5, 23.98), (31.8, 31.98), (47.55, 47.99)]; return p


@song('cng', 'end')
def motion_to_adjourn():
    """The vote is over. Five blows and silence, again and again, each time one step higher; between them everything runs. The cold line comes back with all five voices under it."""
    p = Piece('motion-to-adjourn', 'Motion to Adjourn', 174, 48, 'D minor, one step higher each time', FREE, 'Five blows and silence, again and again, each time one step higher. Between them everything runs.', True, target=-14.5)
    steps = ('Dm', 'Ebmaj7', 'Fm', 'Gb', 'Gm', 'A7sus4'); A = [p.harmony(f'{c}:16', 4 * i) for i, c in enumerate(steps[:4])]; H = p.harmony('Gm9:16', 16); B = p.harmony('Dm9:8 | Bbmaj7:8 | Gm9:8 | A7sus4:8 | Bbmaj7:8 | C6:8 | Dm9:8 | Ebmaj7:8 | Bbmaj7:8 | C6:8 | A7sus4:8 | Dm9:8', 20 + 4); H2 = p.harmony('A7sus4:16', 20)
    hit = [(50, 57, 62, 65, 69), (51, 58, 63, 67, 70), (53, 56, 60, 65, 72), (54, 58, 61, 66, 73)]; tips(p, -16.5, cut=6.5, dec=.10, auto=[(0, 1), (16, -2), (20, 0), (24, -1)]); drum_kit(p, -12, -14, -29); low_end(p, -14, -16, 700, 5.8, [(0, 0), (16, -30), (20, -8), (24, 1)])
    minds(p, -18.5, auto=[(0, 1), (16, -4), (24, 0)]); chants = []
    for i, c in enumerate(hit):  # five blows, then silence; then two bars and a half that run
        b = 16 * i; r = c[0]; [vote(p, b + k * .75, c, .2, .85 + .03 * k) for k in range(5)]; p.play('kick', [(b + k * .75, .3, 29, 1) for k in range(5)]); p.play('snare', [(b + 3, .3, 52, 1)]); p.play('sub', [(b + k * .75, .34, r - 24, 1) for k in range(5)] + [(b + 6 + o, d, r - 24, v) for o, d, v in ((0, .5, 1), (1.5, .4, .8), (2.75, .8, .9), (4.5, .4, .8), (6, .5, 1), (7.5, 1.6, 1))]); p.play('talk', [(b + 6 + o, d, r - 12, v) for o, d, v in SAYS if o < 7] + [(b + 13 + k / 4, .2, r - 12, .8 + .02 * k) for k in range(11)])
        chants += [[(b + k * .75, .4, m, 1) for k in range(5)] for m in c]; [five(p, b + 6 + 2.5 * k, tuple(m + 12 for m in c), .6 + .08 * k, k) for k in range(4)]; p.steps('kick', [4 * i + 2, 4 * i + 3], ['X.....x...x.....', 'X.....x...X.X.X.'], 29); p.steps('snare', [4 * i + 2, 4 * i + 3], ['....X.......X...', '....X..oxoxxXXXX'], 53); p.steps('hats', [4 * i + 2, 4 * i + 3], 'x-o-x-o-x-o-x-ox', 60); p.play('kick', [(b + 6, .3, 29, .9)]); p.play('snare', [(b + 7, .3, 53, .9)])
    p.parts('minds', chants + [[(b + 1.6 * i, d - 1.6 * i - .8, m, .8) for b, d, m, v in ln] for i, ln in enumerate(voices(H + H2, 50, 69, 5))])
    for i in range(8): five(p, 64 + 4 * i, (62, 70, 65, 69, 74) if i < 4 else (62, 69, 64, 74, 79), .35 + .08 * i, i)
    p.play('sub', bass(H + H2, 31)); p.steps('kick', [16, 18], 'X...............', 29, .6); p.play('kick', [(80 + k * .75, .3, 29, .5 + .025 * k) for k in range(20)])  # it counts down
    line = 'D5:1.5 A5:2.5 | G5:1 F5:3 | r:1 D5:1 F5:2 | C5:4 | Bb4:1.5 D5:2.5 | F5:1 A5:3 | G5:1.5 E5:2.5 | D5:4 | r:1 F5:1 D5:2 | G5:1 E5:3 | A5:1.5 F5:2.5 | E5:3 r:1 |'; L = tune(line + 'D5:1.5 A5:2.5 | G5:1 F5:3 | r:1 Bb4:1 D5:2 | Bb4:4 | r:1 D5:1 F5:2 | A5:4 | G5:1.5 C5:2.5 | E5:4 | D5:1.5 E5:2.5 | A4:4 | D5:4 | r:4', 24, 1.0)
    p.track('cold', -15, V.lead, .05, 'nave', -9, (.75, -13), melody=True, cut=4.2, bite=.8, square=.8, res=.16, vib=4, eq=[('peak', 2600, -3, .6)], bend=dict(attack=.010, release=.2, glide=.04, dip=.35, swell=.1)); p.play('cold', L)
    p.play('sub', [(b + o + k, d, m, v) for b, l, m, _ in bass(B, 26) for k in range(0, int(l), 8) for o, d, v in ((0, .5, 1), (1.5, .4, .8), (2.75, 1.0, .9), (4.5, .4, .8), (6, 1.3, 1))]); p.play('talk', talk(B, 38, SAYS)); dnb(p, range(24, 47), (31, 39), 29, 53, 1.0, True)
    for b, d, r, pcs, _ in B: c = [m for m in range(60, 82) if m % 12 in pcs][:5]; c = tuple(c + [c[-1] + 5] * (5 - len(c))); five(p, b, c, 1, int(b) // 8); five(p, b + 2.75, c, .75, int(b) // 8 + 1); five(p, b + 6.75, c, .85, int(b) // 8 + 3)
    p.parts('minds', [[(b + o, d, m, v) for b, l, m, _ in ln for o, d, v in ((0, 1.2, .8), (1.5, .9, .9), (5.5, .4, .7), (6.25, 1.2, 1))] for ln in voices(B, 50, 70, 4, L)])
    drops(p, ((0, .9), (4, .9), (8, 1), (12, 1), (16, .8), (24, 1), (32, .9), (40, .9), (46, 1))); p.cuts = [(4 * i + .97, 4 * i + 1.48) for i in range(4)] + [(15.85, 15.98), (23.75, 23.98), (47.1, 47.99)]; return p


def main():
    import importlib
    import westerlund_factions as F  # the same file, but as a module: the other two add their songs to its list
    for m in ('cold',): importlib.import_module(f'westerlund_factions_{m}')
    W.PIECES.clear(); W.PIECES.update(F.PIECES); W.main()


if __name__ == '__main__':
    main()
