#!/usr/bin/env python3
"""Quiet pieces for recorded players: exploration, dark, optimistic. The second round of the orchestral sketches; the first is westerlund_calm.py.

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
def do_not_answer():
    """Somebody calls: four notes up, one step down. Something answers with the same words, but the last note is wrong by a hair. Each time the answer comes sooner. In the end
    it speaks first, and the one who called gives the wrong note himself."""
    p = Band('do-not-answer', 'Do Not Answer', 63, 22, 'C minor, and D flat', FREE, 'A clarinet calls into the dark. The answer has one wrong note and comes sooner each time. At the end it speaks first.', target=-19.5, air=1.0)
    p.name = 'do-not-answer'
    call = lambda text, bar, v: tune(text, bar, v)
    one = call('G3:1.5!.9 Ab3:.5!.85 C4:1 Eb4:1!1.05 | D4:3!.95 r:1', 2, .68)
    two = call('C4:1.5!.9 D4:.5!.85 F4:1 Ab4:1!1.05 | G4:3 r:1', 7, .74)
    three = call('Eb4:1.5!.9 F4:.5!.85 Ab4:1 C5:1!1.1 | B4:4 | C5:1 Ab4:1 F4:1!.95 D4:1!.9 | Eb4:3!.85 r:1', 11, .82)
    end = call('G3:1.5!.9 Ab3:.5!.85 C4:1 Eb4:1 | Db4:4!.9', 18, .52)
    alone(p, 'clarinet', 'clarinet', -15.5, one + two + three + end, -.20, curve=CALL, wet=-8)
    alone(p, 'violas call', 'violas', -19, three, -.40, curve=BOW, players=2, wet=-7)
    # the answers: two octaves of low voices; the first waits four beats, the second one, the third does not wait
    ans1 = call('G2:1.5!.9 Ab2:.5!.85 C3:1 Eb3:1!1.05 | Db3:4!.95', 5, .55)
    ans2 = call('C3:1.5!.9 D3:.5!.85 F3:1 Ab3:1!1.05 | Gb3:3!.95 r:1', 9, .66)
    ans3 = [(b + 2, d, m, v) for b, d, m, v in call('Eb3:1.5!.9 F3:.5!.85 Ab3:1 C4:1!1.1 | Bb3:4', 11, .76)]
    loud = call('G2:1.5!.9 Ab2:.5!.9 C3:1 Eb3:1!1.05 | Db3:4!1.05', 15, .92)
    first = call('G2:1.5!.9 Ab2:.5!.85 C3:1 Eb3:1!1.05', 17, .48)
    low = ans1 + ans2 + ans3 + loud + first
    alone(p, 'bassoon', 'bassoon', -17, low, .35, curve=CALL, wet=-5)
    alone(p, 'cellos below', 'cellos', -19, low, .50, curve=BOW, players=2, wet=-5, melody=False)
    alone(p, 'trombones', 'trombones', -18.5, [(b, d, m, v * .85) for b, d, m, v in ans3 + loud], .25, curve=CALL, wet=-7, melody=False)
    alone(p, 'horns', 'horns', -19, [(b, d, m + 12, v * .85) for b, d, m, v in loud], -.1, curve=CALL, players=2, melody=False)
    alone(p, 'tuba', 'tuba', -20, [(b, d, m - (12 if m > 43 else 0), v * .9) for b, d, m, v in loud], .1, curve=CALL, melody=False)
    # what is always there: one low C that breathes, and a drum that is not a heart
    swellz = [(0, -4), (2, 0), (5, 1), (7, 0), (11, 2), (15, 4), (16.9, 4), (17.2, -8), (18, -4), (21, -10), (22, -10)]
    strings(p, 'basses', 'basses', -19, [[(0, 20, 36, .55), (20, 8, 36, .6), (28, 4, 29, .6), (32, 4, 31, .6), (36, 8, 29, .62), (44, 4, 32, .66), (48, 4, 31, .7), (52, 8, 32, .74), (60, 8, 36, .9), (68, 11, 36, .42)]], .2, swellz, dict(attack=1.2, release=2.0, glide=.02, dip=.08, swell=.2))
    # strings that shake, thin, near the bridge; each answer adds a voice
    p.carpet('cold', 'violins', -26.5, [[(8, 8, 67, .5), (20, 8, 67, .5), (28, 4, 68, .55), (32, 4, 67, .55), (36, 8, 66, .6), (44, 4, 68, .66), (48, 4, 67, .7), (52, 8, 65, .75), (60, 8, 67, .85)],
                                        [(24, 4, 73, .5), (36, 8, 73, .6), (48, 4, 74, .7), (60, 4, 72, .8), (64, 4, 73, .85)]], -.55, 'nave', -4, auto=[(0, -4), (8, -2), (14.9, 3), (16.9, 5), (17, -14), (22, -14)])
    p.carpet('cold low', 'violas', -25, [[(44, 4, 56, .6), (48, 4, 55, .7), (52, 8, 56, .75), (60, 4, 60, .85), (64, 4, 61, .9)]], .4, 'nave', -5, auto=[(0, 0), (14.9, 3), (16.9, 5), (17, -14), (22, -14)])
    p.track('great drum', -17, drum('great', 2, length=4.0), 0, 'nave', -7, drum=True, eq=[('ls', 60, 4)])
    p.play('great drum', [(b, 2, 31, v) for b, v in ((0, .50), (1.5, .40), (16, .46), (17.5, .36), (28, .50), (36, .55), (37.5, .42), (44, .56), (46, .60), (48, .64), (52, .60), (54, .66), (56, .72), (58, .78), (60, 1), (64, .92), (76, .34))])
    p.track('gong', -24, drum('gong', length=7.5), -.2, 'nave', -8, drum=True)
    p.play('gong', [(24, 4, 60, .35), (60, 4, 60, .85)])
    p.track('cymbal', -23, swell(NEW + 'susCymb1-cresc-Long_v1'), -.3, 'nave', -8, drum=True, loose=0)
    p.play('cymbal', [(52, 8, 60, .9)])
    return p


# ================================================================ optimistic
@piece
def someone_kept_the_lights_on():
    """The violas run and do not stop. Horns say two short sentences, the second one a fourth higher; the woodwinds carry them on, and then everybody has them."""
    p = Band('someone-kept-the-lights-on', 'Someone Kept the Lights On', 132, 40, 'E flat major', FREE, 'Violas run, horns say one short sentence and then the same one higher. In the end everybody plays it.', target=-18.0, air=4.0)
    p.name = 'someone-kept-the-lights-on'
    I = p.harmony('Eb5:4 | Eb5:4 | Ab/Eb:4 | Eb5:4'.replace('Eb5', 'Ebadd9'), 0)
    A = p.harmony('Eb:4 | Cm7:4 | Abmaj7:4 | Bb:4 | Eb:4 | Ab/C:4 | Eb/G:4 | Bbsus4:2 Bb:2', 4)
    B = p.harmony('Cm:4 | Gm:4 | Ab:4 | Eb/G:4 | Fm7:4 | Cm:4 | Ab:4 | Bb7sus4:4', 12)
    D = p.harmony('Eb:4 | Cm7:4 | Abmaj7:4 | Bb:4 | Eb:4 | Ab/C:4 | Cm7:4 | Eb/Bb:4 | Bb7:4 | Eb:4', 20)
    E = p.harmony('Ab/Eb:4 | Ebadd9:4 | Ab/Eb:4 | Ebadd9:4 | Eb:4', 30)
    say = 'G4:1.5 F4:.5!.9 Bb4:2 | Ab4:1 G4:1 Eb4:2!.9 | C5:1.5 Bb4:.5!.9 Eb5:2 | D5:1 C5:1 F4:2!.9 |'
    horn = tune(say + 'G4:1.5 F4:.5!.9 Bb4:2 | Ab4:1 G4:1 C5:2 | Bb4:1 Eb5:1 F5:1 G5:1 | F5:3.5 r:.5', 4, .72)
    wind = tune('Eb5:3 D5:1!.9 | Bb4:3.5!.9 r:.5 | C5:2 F5:2 | G5:3!1.05 F5:1 | Eb5:2 C5:2 | D5:1 Eb5:1 G5:2 | Ab5:2!1.05 G5:1 F5:1 | F5:4', 12, .76)
    full = tune(say + 'G4:1.5 F4:.5!.9 Bb4:2 | Ab4:1 G4:1 C5:2 | Eb5:1.5!1.05 D5:.5 G5:2!1.1 | F5:1 Eb5:1 Bb4:2 | C5:1 D5:1 F5:2!1.05 | Eb5:4', 20, .92)
    after = tune('r:4 | G4:1.5 F4:.5!.9 Bb4:2 | Ab4:4 | r:4 | G4:4!.8', 30, .50)
    big = dict(AIR, attack=.05, release=.30)
    alone(p, 'horns', 'horns', -16, horn + full, .25, curve=big, room='hall', wet=-8, players=2)
    alone(p, 'clarinet', 'clarinet', -17, [(b, d, m - 12 if m > 77 else m, v * .9) for b, d, m, v in wind] + after, .05, room='hall', wet=-8)
    alone(p, 'flute', 'flute', -17.5, wind + [(b, d, m + 12, v * .8) for b, d, m, v in full], -.15, room='hall', wet=-8)
    alone(p, 'violins', 'violins', -16.5, [n for n in wind if n[0] >= 64] + full, -.45, curve=BOW, room='hall', wet=-8)
    p.sing('trumpets', 'trumpets', -18, [(b, d, m, v * .72) for b, d, m, v in full], .10, 'hall', -10, bite=-3, curve=big)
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
    run = [(0, -7), (4, -4), (11, -3), (12, -4), (19, -1), (20, 1), (29, 1), (30, -4), (34, -9), (40, -9)]
    p.bows('violas run', 'violas', -17.5, left, .35, 'hall', -10, ring=.12, auto=run)
    p.bows('violins run', 'violins', -21, [n for n in right if n[0] >= 48 and n[0] < 120], -.65, 'hall', -10, ring=.12, auto=run)
    # ground
    chords = I + A + B + D + E
    picked(p, 'cellos picked', 'cellos', -18.5, [(b + k, 1, near(r, 43), .72 if k == 0 else .55) for b, d, r, *_ in chords if b < 80 or b >= 120 for k in ((0, 1.5, 3) if d == 4 else (0,))], .40)
    picked(p, 'basses picked', 'basses', -18, [(b + k, 1, near(r, 33), .74 if k == 0 else .5) for b, d, r, *_ in chords for k in ((0, 3) if d == 4 else (0,))], .20)
    strings(p, 'cellos', 'cellos', -19, voices(D, 46, 62, 2, full), .45, wet=-9, curve=dict(SLOW, attack=.12, release=.5))
    strings(p, 'low bows', 'basses', -20, [[(b, d, near(r, 33), .75) for b, d, r, *_ in D]], .2, wet=-9, curve=dict(SLOW, attack=.10, release=.4))
    p.sing('trombones', 'trombones', -21.5, [], .4, 'hall', -10, bite=None, players=1, curve=dict(SLOW, attack=.08, release=.35))
    p.parts('trombones', voices(D, 46, 62, 2, full))
    alone(p, 'bassoon', 'bassoon', -22, [(b, d, near(r, 45), .6) for b, d, r, *_ in B], .3, room='hall', wet=-9, melody=False)
    p.track('harp', -21, harp(), .55, 'hall', -9, loose=.006)
    for b, d, root, pcs, _ in B + E:
        up = [m for m in range(near(root, 48), near(root, 48) + 30) if m % 12 in pcs]
        p.play('harp', [(b + k, 1, up[j], .62 - .05 * k) for k, j in enumerate((0, 2, 4, 5)) if k < d])
    p.track('kettledrums', -18, kettles(), -.1, 'hall', -10, drum=True)
    p.play('kettledrums', [(b + k, 1, near(r, 45), v) for b, d, r, *_ in D if b < 112 and (b - 80) % 8 == 0 for k, v in ((0, .80), (3, .5), (3.5, .6))] + [(76 + k / 2, .4, 46, .30 + .06 * k) for k in range(8)] + [(112, 1, 46, .8), (116, 2, 51, .85)])
    p.track('great drum', -20, drum('great', 2, length=2.5), 0, 'hall', -10, drum=True)
    p.play('great drum', [(b, 1, 31, .75) for b in (80, 96, 104, 116)])
    p.track('cymbals', -25, drum('cymbals', length=3.5), -.3, 'hall', -9, drum=True)
    p.play('cymbals', [(80, 1, 60, .6), (104, 1, 60, .5)])
    p.track('cymbal roll', -24, swell(NEW + 'susCymb1-cresc-Median_v1'), -.3, 'hall', -9, drum=True, loose=0)
    p.play('cymbal roll', [(74, 6, 60, .9)])
    return p


def main():
    if not C.BANK:
        sys.exit('These pieces need recordings: --bank SAMPLES')
    W.PIECES.clear()
    W.PIECES.update(PIECES)
    W.main()


if __name__ == '__main__':
    main()
