#!/usr/bin/env python3
"""Quiet pieces for recorded players: exploration, dark, hope. The second round of the orchestral sketches; the first is westerlund_calm.py.

  python3 tools/music/westerlund_quiet.py --bank SAMPLES --out DIR [--only past-the-last-chart]     DIR/music/<piece>.mp3 and DIR/music.json
  python3 tools/music/westerlund_quiet.py --bank SAMPLES --score | --check                          the notes only | the melodies against the older themes

Order (the Maintainer, 2026-12-30): "music sketches: recorded is better. make more". SAMPLES: see westerlund_orchestra.py; never in this repository.
Each piece has one idea that you can hum, and it ends: the last two bars are empty, so that the room can fade.
"""
import sys
import westerlund_calm as C
import westerlund_orchestra as O
import westerlund_score as W
from westerlund_calm import BREATHE, SING, V
from westerlund_orchestra import FLOOR, HELD, NEW, SHORT, SPAN, Band, drum, held, kettles, short, swell
from westerlund_score import near, tune, voices

for table, rows in ((HELD, dict(flute='Woodwinds/Flute/susvib', oboe='Woodwinds/Oboe/Vib', bassoon='Woodwinds/Bassoon/vib')), (SHORT, dict(flute='Woodwinds/Flute/stac', oboe='Woodwinds/Oboe/Stacc')),
                    (FLOOR, dict(flute=230, oboe=210)), (SPAN, dict(flute=(60, 96), oboe=(58, 91)))):
    table.update(rows)
FREE = [(0, 'free', '')]
SLOW = dict(attack=.30, release=1.1, glide=.02, dip=.10, swell=.30)
AIR = dict(BREATHE, dip=.10, attack=.05, release=.45)
BOW = dict(SING, dip=.10, attack=.09)
CALL = dict(BREATHE, dip=.06, attack=.05, release=.35, swell=.35)


def harp():
    """The library writes the harp's octaves as they are."""
    rows = [(C.KEYS[f.name.split('_')[1][0]] + 12 * int(f.name.split('_')[1][-1]) + 12, f) for f in sorted((C.BANK / 'Strings/Harp').glob('*.wav'))]

    def play(m, d, v, seed, **_):
        root, f = min(rows, key=lambda r: (abs(r[0] - m), r[0]))
        x, half, off = O.stroke(f, root)
        q = 2 ** ((m - root - off / 100) / 12)
        n = min(int(x.shape[1] / q), int((max(d, .8) + 1.6) * O.SR))
        y = O.placed(O.stretch(x, q, 0, n), int(half / q)) * v ** 1.2
        return V.fade(V.eq(y, ('lp', 1800 + 7000 * v, 0, .6)), .0005, 1.2)  # a soft hand has a darker tone
    return play


def alone(p, name, who, db, notes, pan=0.0, wet=-7, curve=None, room='nave', auto=None, melody=True, players=1, eq=()):
    p.track(name, db, held(who, players), pan, room, wet, auto=auto, melody=melody, loose=.012, bend=curve or AIR, eq=[('hp', FLOOR[who]), ('hp', FLOOR[who]), *eq])
    p.play(name, notes)


def strings(p, name, who, db, lines, pan, auto=None, curve=None, wet=-7, players=2):
    p.track(name, db, held(who, players), pan, 'nave', wet, auto=auto, loose=.012, bend=curve or SLOW, eq=[('hp', FLOOR[who]), ('hp', FLOOR[who])])
    p.parts(name, lines)


def picked(p, name, who, db, notes, pan, wet=-10, ring=.9, auto=None):
    p.track(name, db, short(O.PLUCK[who], 2, ring), pan, 'hall', wet, auto=auto, loose=.006, eq=[('hp', FLOOR[who])])
    p.play(name, notes)


PIECES = {}


def piece(fn):
    PIECES[fn.__name__.replace('_', '-')] = fn
    return fn


# ================================================================ exploration
@piece
def past_the_last_chart():
    """You go one step further out each time. The melody begins on the same low note and leaps: a fifth, a sixth, a seventh, an octave. Then the floor changes under it."""
    p = Band('past-the-last-chart', 'Past the Last Chart', 84, 34, 'D Lydian, B flat in the middle', FREE, 'A flute leaps from the same note four times, each time one step further out. Then the whole sky changes key.', beats=3, target=-19.0, air=4.0)
    p.name = 'past-the-last-chart'
    I = p.harmony('Dadd9:3 | Dadd9:3 | E/D:3 | E/D:3', 0)
    A = p.harmony('D:3 | E/D:3 | D6:3 | E/D:3 | Bm7:3 | A/C#:3 | Gmaj7:3 | A7sus4:3', 4)
    B = p.harmony('A7sus4:3 | D:3 | Gmaj9:3 | E7/G#:3 | A:3 | Em7:3 | Gmaj7:3 | A7sus4:3', 12)
    S = p.harmony('Bbmaj7:3 | C/Bb:3 | Am7:3 | Dm7:3 | Gm7:3 | C6:3 | F:3 | A7sus4:3', 20)
    E = p.harmony('D:3 | E/D:3 | Dadd9:3 | Dadd9:3', 28)
    t = lambda text, bar, v: tune(text, bar, v, beats=3)
    out = t('A4:2!.9 E5:1 | D5:1 B4:2!.85 | A4:2!.8 B4:1!.85 | G#4:3!.8 | A4:2!.9 F#5:1 | E5:1 C#5:2!.9 | B4:1!.85 D5:1!.9 F#5:1 | E5:2.5!.9 r:.5', 4, .74)
    more = t('A4:2!.85 G5:1 | F#5:1 D5:2!.9 | E5:2 F#5:1 | D5:1!.9 B4:2!.85 | A4:2!.9 A5:1!1.1 | G5:1!1.05 E5:2 | F#5:1 E5:1 D5:1!.95 | E5:2.5 r:.5', 12, .78)
    wide = t('D5:2!.95 A5:1!1.1 | G5:1 E5:2!.95 | E5:2!.95 G5:1 | F5:3 | D5:2!.95 Bb5:1!1.15 | A5:1!1.1 G5:2 | A5:2!1.05 F5:1 | E5:3!.9', 20, .86)
    last = t('A4:2 E5:1 | D5:1 B4:2!.9 | A4:3!.85 | E5:3!.8', 28, .60)
    alone(p, 'flute', 'flute', -17, out + last, -.10)
    alone(p, 'oboe', 'oboe', -17, more, .15, eq=[('hs', 4500, -3)])
    p.play('flute', [(b, d, m, v * .75) for b, d, m, v in more if b >= 48])
    alone(p, 'violins', 'violins', -15, wide, -.40, curve=BOW, players=2)
    p.play('flute', [(b, d, m, v * .7) for b, d, m, v in wide])
    # a horn, far away, says the end of each sentence again
    alone(p, 'far horn', 'horns', -21, t('r:1 B3:1 G#3:1 | A3:2 r:1', 7, .5) + t('r:1 D4:1 E4:1 | A3:2 r:1', 11, .52) + t('r:1 D4:1 B3:1 | A3:2 r:1', 15, .55) + t('r:1 E4:1 B3:1 | A3:3', 29, .42), .55, wet=-2, melody=False)
    alone(p, 'horns', 'horns', -19, [(b, d, m - 12, v * .8) for b, d, m, v in wide], .35, curve=dict(AIR, attack=.08), players=2, melody=False)
    # the harp turns
    p.track('harp', -18, harp(), .45, 'hall', -8, loose=.008)
    for b, _, root, pcs, _ in I + A + B + S + E:
        low = near(root, 43)
        up = [m for m in range(low + 5, low + 34) if m % 12 in pcs]
        loud = .50 if b < 36 else (.58 if b < 60 else (.70 if b < 84 else .44))
        shape = (low, up[1], up[2], up[4], up[3], up[2]) if (b // 3) % 2 == 0 else (low, up[0], up[2], up[3], up[5 if len(up) > 5 else -1], up[3])
        if b < 90:
            p.play('harp', [(b + k / 2, .9, m, loud * w) for k, (m, w) in enumerate(zip(shape, (1, .7, .8, .9, .8, .7)))])
    p.play('harp', [(90 + k / 2, 2, m, .40 - .02 * k) for k, m in enumerate((50, 57, 62, 64, 69, 76))])
    # the strings: a shimmer first, then ground, then all of it
    calm = [(0, -5), (4, -3), (11, -3), (12, -1), (19, 0), (20, 2.5), (26, 2.5), (28, -4), (32, -9), (34, -9)]
    tune_ = out + more + wide + last
    strings(p, 'violas', 'violas', -19.5, voices(A + B + S + E, 54, 71, 2, tune_), .15, calm)
    strings(p, 'cellos', 'cellos', -20, voices(B + S + E, 43, 59, 2, tune_), .35, calm)
    p.carpet('shimmer', 'violins', -27, [[(0, 6, 69, .5), (6, 6, 71, .5)], [(0, 12, 76, .5)], [(84, 3, 69, .4), (87, 3, 71, .4), (90, 6, 69, .4)]], -.5, 'nave', -4)
    strings(p, 'basses', 'basses', -21, [[(b, d, near(r, 33), .6) for b, d, r, *_ in I[:1] + A + B + S + E]], .20, calm)
    alone(p, 'bassoon', 'bassoon', -22, [(b, d, near(r, 45), .55) for b, d, r, *_ in S], .30, melody=False)
    p.track('cymbal', -25, swell(NEW + 'susCymb1-cresc-Median_v1'), -.3, 'nave', -8, drum=True, loose=0)
    p.play('cymbal', [(54, 6, 60, .8)])
    p.track('kettledrums', -21, kettles(), -.1, 'nave', -9, drum=True)
    p.play('kettledrums', [(b, 2, near(r, 45), v) for b, r, v in ((60, 10, .62), (69, 2, .5), (72, 7, .6), (81, 9, .55))])
    return p


# ================================================================ dark
@piece
def their_side_of_the_line():
    """You are deep in their space, and nobody has fired. Four low bars go round and never change. A cello says one long sentence over them, narrow steps, no hurry; horns lay a second
    line beside it. It grows once, as far as a hand on a throttle, and it is taken back at once. No call, no answer, no wrong note: the first dark piece was a ghost story
    (the Maintainer, 2026-12-31: "kiddie dark"). What weighs here is the bow, the low brass and the time."""
    p = Band('their-side-of-the-line', 'Their Side of the Line', 60, 28, 'E minor', FREE, 'Deep in their space, and nobody has fired. Four low bars go round and never change, and a cello says one long sentence over them.', target=-19.0, air=1.0)
    p.name = 'their-side-of-the-line'
    ring = 'Em:4 | Cmaj7:4 | Am7:4 | Bm7:4'
    H = [p.harmony(ring, 4 * i) for i in range(4)] + [p.harmony('Em:4 | C:4 | Am7:4 | Bsus4:2 B:2', 16), p.harmony(ring, 20), p.harmony('Em:8', 24)]
    one = 'B3:3 C4:1 | B3:2.5 A3:.5 G3:1 | A3:2 C4:1 E4:1 | D4:3!.9 r:1 | E4:3 F#4:1 | G4:2 E4:2 | D4:1 E4:1 C4:2 | B3:3.5!.85 r:.5'
    two = 'E4:3 F#4:1 | G4:2.5!1.05 F#4:.5 E4:1 | A4:2!1.1 G4:1 E4:1 | F#4:3 r:1 | B4:3!1.15 C5:1 | B4:2!1.1 G4:2 | A4:1.5 G4:.5 F#4:1 E4:1 | F#4:2 D#4:2!.95'
    last = 'B3:3 C4:1 | B3:2.5 A3:.5 G3:1 | A3:4 | r:4'
    a, b_, c = tune(one, 4, .62), tune(two, 12, .78), tune(last, 20, .50)
    lean = dict(BOW, attack=.14, swell=.40)
    alone(p, 'cello', 'cellos', -15.5, a + b_ + c, .22, wet=-9, curve=lean, players=2)
    alone(p, 'violas', 'violas', -18, b_, -.25, wet=-8, curve=lean, players=2)
    alone(p, 'violins low', 'violins', -20, [n for n in b_ if n[0] >= 64], -.45, wet=-8, curve=lean, players=2)
    # a second line: horns, half as fast, from the second time on
    side = tune('G3:4 | G3:4 | E3:2 G3:2 | F#3:4 | G3:4 | E3:4 | A3:2 G3:2 | F#3:4', 8, .55)[8:] + tune('G3:4 | C4:4 | C4:4 | A3:4 | G3:4 | E4:4 | E4:2 C4:2 | B3:4', 12, .72)
    alone(p, 'horns', 'horns', -19, side, -.05, wet=-6, curve=dict(CALL, attack=.12, release=.6), players=2, melody=False)
    # what goes round: basses and cellos, one stroke of the bow to a bar, with the weight on the string
    grow = [(0, -2), (4, -4), (12, 0), (16, 2.5), (19.5, 3), (20, -6), (24, -4), (26, -8), (28, -12)]
    ground = [(b, d, near(r, 33), .8) for h in H for b, d, r, *_ in h]
    low = dict(attack=.20, release=.9, glide=.02, dip=.18, swell=.35)
    strings(p, 'basses', 'basses', -16.5, [ground], .15, grow, low, -9)
    strings(p, 'cellos low', 'cellos', -20.5, [[(b, d, m + 12, v) for b, d, m, v in ground]], .40, grow, low, -9)
    alone(p, 'tuba', 'tuba', -22, [n for n in ground if 48 <= n[0] < 80], .05, wet=-7, curve=dict(attack=.25, release=.7, glide=.02, dip=.1, swell=.3), auto=grow, melody=False)
    # low brass: three soft voices, only while it grows
    p.track('trombones', -21, held('trombones', 1, .15), .30, 'nave', -6, auto=[(0, 0), (12, -6), (16, 1), (19.6, 2), (20, -20), (28, -20)], loose=.012, bend=dict(attack=.30, release=.8, glide=.02, dip=.08, swell=.3), eq=[('hp', 60)])
    p.parts('trombones', voices(H[3] + H[4], 43, 59, 3, b_ + side))
    strings(p, 'inner', 'violas', -24, voices(H[1] + H[2] + H[3] + H[4], 50, 66, 2, a + b_), .45, [(0, 0), (4, -4), (12, 0), (19.5, 2), (20, -20), (28, -20)])
    # one drum, struck softly, never in a row: the third beat of every second bar, and the first one where the ring begins again
    p.track('great drum', -17.5, drum('great', 2, length=4.0), 0, 'nave', -7, drum=True, eq=[('ls', 60, 4), ('lp', 2500)])
    p.play('great drum', [(16 * i, 2, 31, v) for i, v in enumerate((.50, .42, .46, .52, .66, .40, .36))] + [(16 * i + 10, 2, 31, v) for i, v in enumerate((.34, .32, .36, .42, .50, .28))])
    p.track('kettledrums', -23, kettles(), -.15, 'nave', -8, drum=True)
    p.play('kettledrums', [(64 + 4 * i, 3, near(r, 43), .40 + .05 * i) for i, r in enumerate((40, 36, 45, 47))])
    p.track('gong', -29, drum('gong', length=7.5), .2, 'void', -6, drum=True, eq=[('lp', 1800)])
    p.play('gong', [(0, 4, 60, .3), (64, 4, 60, .4)])
    return p


# ================================================================ optimistic
@piece
def someone_kept_the_lights_on():
    """You come home and one window is lit. The violas run and do not stop. Horns say two short sentences, the second one a fourth higher; the woodwinds carry them on, and then the
    whole band has them, quietly. No trumpet and no cymbal: the first version cheered too much (the Maintainer, 2026-12-31). The chords lean to C minor, and it ends without an arrival."""
    p = Band('someone-kept-the-lights-on', 'Someone Kept the Lights On', 112, 40, 'E flat major, leaning to C minor', FREE, 'You come home and one window is lit. Violas run, horns say one short sentence, and then all of them play it, quietly.', target=-18.5, air=3.0)
    p.name = 'someone-kept-the-lights-on'
    I = p.harmony('Eb5:4 | Eb5:4 | Ab/Eb:4 | Eb5:4'.replace('Eb5', 'Ebadd9'), 0)
    A = p.harmony('Cm7:4 | Abmaj7:4 | Fm9:4 | Bb:4 | Eb/G:4 | Ab/C:4 | Cm7:4 | Bbsus4:4', 4)
    B = p.harmony('Cm:4 | Gm:4 | Ab:4 | Eb/G:4 | Fm7:4 | Cm:4 | Ab:4 | Bb7sus4:4', 12)
    D = p.harmony('Cm7:4 | Abmaj7:4 | Fm9:4 | Bb:4 | Eb/G:4 | Ab/C:4 | Cm7:4 | Eb/Bb:4 | Bb7:4 | Cm7:4', 20)
    E = p.harmony('Ab/Eb:4 | Ebadd9:4 | Ab/Eb:4 | Ebadd9:4 | Eb:4', 30)
    say = 'G4:1.5 F4:.5!.9 Bb4:2 | Ab4:1 G4:1 Eb4:2!.9 | C5:1.5 Bb4:.5!.9 Eb5:2 | D5:1 C5:1 F4:2!.9 |'
    horn = tune(say + 'G4:1.5 F4:.5!.9 Bb4:2 | Ab4:1 G4:1 C5:2 | Bb4:1 Eb5:1 F5:1 G5:1 | F5:3.5 r:.5', 4, .72)
    wind = tune('Eb5:3 D5:1!.9 | Bb4:3.5!.9 r:.5 | C5:2 F5:2 | G5:3!1.05 F5:1 | Eb5:2 C5:2 | D5:1 Eb5:1 G5:2 | Ab5:2!1.05 G5:1 F5:1 | F5:4', 12, .76)
    full = tune(say + 'G4:1.5 F4:.5!.9 Bb4:2 | Ab4:1 G4:1 C5:2 | Eb5:1.5!1.05 D5:.5 G5:2!1.1 | F5:1 Eb5:1 Bb4:2 | C5:1 D5:1 F5:2!1.05 | Eb5:4', 20, .74)
    after = tune('r:4 | G4:1.5 F4:.5!.9 Bb4:2 | Ab4:4 | r:4 | G4:4!.8', 30, .50)
    big = dict(AIR, attack=.05, release=.30)
    alone(p, 'horns', 'horns', -16, horn + full, .25, curve=big, room='hall', wet=-8, players=2)
    alone(p, 'clarinet', 'clarinet', -17, [(b, d, m - 12 if m > 77 else m, v * .9) for b, d, m, v in wind] + after, .05, room='hall', wet=-8)
    alone(p, 'flute', 'flute', -19.0, wind + full[-4:], -.15, room='hall', wet=-8, eq=[('hs', 3800, -4)])
    alone(p, 'violins', 'violins', -18.5, [n for n in wind if n[0] >= 64] + full, -.45, curve=BOW, room='hall', wet=-8, eq=[('hs', 3500, -4)])
    alone(p, 'cellos sing', 'cellos', -17.5, [(b, d, m - 12, v) for b, d, m, v in full], .30, curve=BOW, room='hall', wet=-8)
    # the run: violas, then second violins with them; three, three and two
    beat = (1, .55, .62, .92, .55, .62, .88, .6)
    left, right = [], []
    for b, d, root, pcs, _ in I + A + B + D + E[:4]:
        lo = near(root, 50) if near(root, 50) >= 48 else near(root, 50) + 12
        up = [m for m in range(lo, lo + 22) if m % 12 in pcs]
        for k in range(int(d * 2)):
            left.append((b + k / 2, .4, (up[0], up[2], up[3], up[1], up[2], up[3], up[2], up[1])[k % 8], .80 * beat[k % 8]))
            hi = [m for m in range(58, 78) if m % 12 in pcs]
            right.append((b + k / 2, .4, (hi[2], hi[1], hi[0], hi[3], hi[1], hi[0], hi[2], hi[1])[k % 8], .74 * beat[k % 8]))
    run = [(0, -7), (4, -4), (11, -3), (12, -4), (19, -1), (20, 0), (29, 0), (30, -4), (34, -9), (40, -9)]
    p.bows('violas run', 'violas', -17.5, left, .35, 'hall', -10, ring=.12, auto=run)
    p.bows('violins run', 'violins', -21.5, [n for n in right if n[0] >= 48 and n[0] < 120], -.65, 'hall', -10, ring=.12, auto=run, eq=[('hs', 3500, -4)])
    # ground (avoid semitone rub against clarinet G4 at bar 18.3)
    chords = I + A + B + D + E
    picked(p, 'cellos picked', 'cellos', -18.5, [(b + k, 1, near(r, 43), .72 if k == 0 else .55) for b, d, r, *_ in chords if b < 80 or b >= 120 for k in ((0, 1.5, 3) if d == 4 else (0,)) if not (b == 72 and k == 3)], .40)
    picked(p, 'basses picked', 'basses', -18, [(b + k, 1, near(r, 33), .74 if k == 0 else .5) for b, d, r, *_ in chords for k in ((0, 3) if d == 4 else (0,))], .20)
    strings(p, 'cellos', 'cellos', -19, voices(D, 46, 62, 2, full), .45, wet=-9, curve=dict(SLOW, attack=.12, release=.5))
    strings(p, 'low bows', 'basses', -20, [[(b, d, near(r, 33), .75) for b, d, r, *_ in D]], .2, wet=-9, curve=dict(SLOW, attack=.10, release=.4))
    alone(p, 'bassoon', 'bassoon', -22, [(b, d, near(r, 45), .6) for b, d, r, *_ in B], .3, room='hall', wet=-9, melody=False)
    p.track('harp', -21, harp(), .55, 'hall', -9, loose=.006)
    for b, d, root, pcs, _ in B + E:
        up = [m for m in range(near(root, 48), near(root, 48) + 30) if m % 12 in pcs]
        p.play('harp', [(b + k, 1, up[j], .62 - .05 * k) for k, j in enumerate((0, 2, 4, 5)) if k < d])
    p.track('kettledrums', -18, kettles(), -.1, 'hall', -10, drum=True)
    p.play('kettledrums', [(b, 2, near(r, 45), .42) for b, d, r, *_ in D if (b - 80) % 8 == 0])
    return p


def main():
    if not C.BANK:
        sys.exit('These pieces need recordings: --bank SAMPLES')
    W.PIECES.clear()
    W.PIECES.update(PIECES)
    W.main()


if __name__ == '__main__':
    main()
