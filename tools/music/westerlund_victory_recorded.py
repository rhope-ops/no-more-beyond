#!/usr/bin/env python3
"""The short sound after a won fight, played by an orchestra of recordings. The calls, their rhythm, their chords and their three grades come from westerlund_victory.py.

  python3 tools/music/westerlund_victory_recorded.py --bank SAMPLES --out DIR [--only navy]     DIR/<who>-<grade>.mp3, DIR/<who>.mp3 (the three, one after the other)

Order (the Maintainer, 2026-12-31): yes to all seven, and all music with recorded instruments. SAMPLES: see westerlund_orchestra.py; never in this repository.
The library has no choir. Where men and women sang, trombones, horns, bassoon and strings hold the chord, and in the Navy and the Combine the organ stands behind them.
"""
import sys
from pathlib import Path
import numpy as np
import westerlund_calm as C  # takes --bank out of the command line
import westerlund_orchestra as O
import westerlund_quiet as Q
import westerlund_recorded as R
import westerlund_score as W
import westerlund_victory as VV
from westerlund_calm import SR
from westerlund_orchestra import FLOOR, NEW, SILK, TREM, Band, drum, held, kettles, short, slide, swell
from westerlund_score import near, voices

O.DRUMS['hands'] = [(NEW + 'Tumba-HitN_v2_rr1_Sum', NEW + 'Tumba-HitN_v2_rr2_Sum'), (NEW + 'Tumba-HitN_v3_rr1_Sum', NEW + 'Tumba-HitN_v3_rr2_Sum')]
O.DRUMS['tambourine'] = [(NEW + 'Tamb1-Hit_v1_rr1_Sum', NEW + 'Tamb1-Hit_v1_rr2_Sum'), (NEW + 'Tamb1-Hit_v2_rr1_Sum', NEW + 'Tamb1-Hit_v2_rr2_Sum')]
CALL = dict(attack=.02, release=.45, glide=.01, dip=.10, swell=.12)
WIDE = dict(attack=.05, release=.7, glide=.02, dip=.10, swell=.18)
WAIL = dict(attack=.05, release=.5, glide=.05, dip=.10, swell=.25)


def cue(who, g):
    old = VV.cue(who, g)
    R.shelf()
    p = Band(f'victory-{who}-{VV.GRADES[g]}', VV.NAMES[who], 60, 15, '', old.scale, '', beats=1)
    p.harm, p.fixed = old.harm, 0
    end, leap = VV.moments(who)
    stop = VV.LONG[g] - VV.TAIL[g]
    hits = [end] + ([leap, stop] if g == 2 else [])
    notes = lambda t: sorted(old.tracks[t]['notes'])
    ch = p.harm
    chord = lambda lo, hi, n: [[(b, d, m, .9 if b >= end else .5) for b, d, m, _ in ln] for ln in voices(ch, lo, hi, n)]
    first = {'neutral': 'horns', 'union': 'horns', 'navy': 'horns', 'uic': 'horns', 'nmb': 'voice', 'spacers': 'fiddle', 'reach': 'throat'}[who]
    song = notes(first)
    up = lambda k, w=1.0: [(b, d, m + k, min(1, v * w)) for b, d, m, v in song]
    say = lambda name, inst, db, n, pan=0.0, **kw: p.sing(name, inst, db, n, pan, kw.pop('room', 'nave'), kw.pop('wet', -9), melody=kw.pop('melody', True), curve=kw.pop('curve', CALL), least=.1, **kw)

    def lie(name, inst, db, lines, pan=0.0, trem=False, **kw):
        """A chord, one desk to a line."""
        p.track(name, db, held(TREM[inst] if trem else inst, 2 if inst not in ('organ', 'pedal') else 1), pan, 'nave', -8, bend=WIDE, loose=.006, eq=[('hp', FLOOR[inst]), *kw.pop('eq', ())])
        p.parts(name, [O.fit(inst, ln) for ln in lines])
    # what all have: a floor, the great drum, and with the grade kettledrums, cymbals and a roll
    low = [(b, d, near(m % 12, 33), v) for b, d, m, v in notes('sub')]
    say('basses', 'basses', -16 + g, low, .1, melody=False, bite=-1, curve=WIDE, room='hall', wet=-11, eq=[('ls', 85, 4)])
    say('tuba', 'tuba', -19 + g, [(b, d, near(m % 12, 40), v) for b, d, m, v in low], .05, melody=False, bite=-4, curve=WIDE, room='hall', wet=-11, players=1)
    p.struck('great', 'great', -14 + g, [(0, 1, 32, .6)] + [(b, 1, 31, .95) for b in hits], 0, 'nave', -10, players=1 + g, length=2.4, eq=[('ls', 70, 4)])
    p.track('kettledrums', -17 + g, kettles(), -.15, 'nave', -10, drum=True)
    root = near(low[-1][2] % 12, 45)
    p.play('kettledrums', [(b, 1, root, .85) for b in hits])
    if g:
        p.struck('cymbals', 'cymbals', -26 + 2 * g, [(b, 1, 60, .6 + .15 * g) for b in hits], -.2, 'nave', -8, length=2.6, eq=[('hs', 7000, -2)])
    if g == 2:
        p.struck('roll', 'snare2', -24, [(leap - .48 + .08 * i, .1, 53, .35 + .1 * i) for i in range(6)], .1, 'nave', -8, length=.3)
        p.play('kettledrums', [(leap - .48 + .08 * i, .1, root, .3 + .07 * i) for i in range(6)])

    if who in ('neutral', 'union', 'navy', 'uic'):
        say('horns', 'horns', -13.5, song, -.15, players=1 + g, bite=-3)
    if who in ('neutral', 'union') and g:
        k = chord(44, 67, 4)
        lie('west', 'trombones', -20 + g, k[:2], -.6)
        lie('east', 'horns', -20.5 + g, k[2:], .6)
        if g == 2:
            say('trumpets', 'trumpets', -16.5, up(12 if who == 'neutral' else 0, .92), .15, players=3, bite=-5, eq=SILK)
    if who == 'neutral' and g:
        say('violins', 'violins', -16.5, up(12), -.45, bite=None, curve=WIDE)
        lie('strings', 'violas', -21 + g, chord(56, 74, 3), .3)
        if g == 2:
            lie('organ', 'organ', -23, chord(48, 72, 4), eq=[('hs', 5000, -3)])
    if who == 'union':
        if g:
            say('cellos', 'cellos', -18, up(-12), .4, bite=-4, curve=WIDE)
        if g == 2:
            say('violins', 'violins', -17, up(12), -.45, bite=None, curve=WIDE)
        for i in range((1, 2, 4)[g]):
            p.struck(f'rank {i + 1}', f'snare{i + 1}', -22, [(b, d, m, v * .9) for b, d, m, v in notes(f'rank{i}')], (-.9, -.3, .3, .9)[i], 'hall', -12, length=.4, loose=.005, eq=[('hp', 130), ('hs', 7000, -3)])
    if who == 'navy':
        p.track('door', -13 + .5 * g, R.door, 0, 'hall', -14, drum=True, loose=0)
        p.play('door', [(0, .5, 40, .8)] + [(b, .5, 38, 1) for b in hits])
        k = chord(48, 65, (1, 3, 3)[g])
        lie('trombones', 'trombones', -19 + 1.5 * g, k, .3)
        lie('bassoon', 'bassoon', -22 + g, k[:1], -.3)
        lie('cellos', 'cellos', -21 + g, k[:2], .45)
        if g:
            lie('organ', 'organ', -24 + g, chord(48, 67, 3), eq=[('hs', 4000, -4)])
        if g == 2:
            say('trumpets', 'trumpets', -16.5, up(12, .9), .15, players=3, bite=-5, eq=SILK)
            say('violins', 'violins', -18, up(12), -.45, bite=None, curve=WIDE)
    if who == 'uic':
        say('cello', 'cellos', -14.5, song, .2, room='hall', bite=-4)
        if g:
            lie('strings', 'violas', -18.5 + g, chord(55, 74, 3), .3)
            say('oboe', 'oboe', -19, up(12 if g == 2 else 0), .05, players=1, bite=None)
        if g == 2:
            say('violins', 'violins', -15, up(12), -.4, bite=None, curve=WIDE)
            lie('organ', 'organ', -22, chord(57, 76, 4), eq=[('hs', 5000, -3)])
            p.track('harp', -20, Q.harp(), .5, 'nave', -7, loose=.004)
            p.play('harp', [(leap - .4 + .05 * i, 1.5, m, .5 + .05 * i) for i, m in enumerate((50, 54, 57, 62, 66, 69, 74, 78))])
    if who == 'nmb':
        # one voice over a low wall: a trumpet with nobody beside it, and under it bows that shake and trombones held back
        say('voice', 'trumpets', -13.5, [(b, d, m, v * .72) for b, d, m, v in song], 0, room='hall', players=1, bite=-6)
        wall = [(b, d, near(m % 12, 44), v) for b, d, m, v in notes('wall')]
        say('wall', 'trombones', -20 + 1.5 * g, wall, .3, melody=False, soft=.1, bite=-3)
        lie('wall shakes', 'cellos', -21 + 1.5 * g, [wall], -.3, trem=True)
        if g:
            lie('glass', 'violins', -21 + g, chord(62, 78, 3), -.4, trem=True, eq=SILK)
            lie('glass low', 'violas', -20 + g, chord(54, 68, 2), .4)
            p.track('suck', -20, swell(NEW + 'susCymb1-cresc-Short_v1'), 0, 'hall', -10, drum=True, loose=0, eq=[('hs', 6000, -3)])
            p.play('suck', [(0, end, 60, 1)])
        if g == 2:
            say('high', 'horns', -14.5, song, -.25, players=3, bite=-2)
            say('high trumpets', 'trumpets', -17, up(12, .85), .2, players=2, bite=-5, eq=SILK)
            say('violins', 'violins', -18, up(12), -.5, bite=None, curve=WIDE)
    if who == 'spacers':
        say('fiddle', 'fiddle', -14.5, song, .2, room='room', wet=-8, players=1, bite=-5, eq=[('hs', 5000, -2)])
        p.track('gut', -17, short(O.PLUCK['violas'], 2, .9), -.25, 'room', -9, loose=.006, eq=[('hp', 115)])
        p.track('gut low', -18, short(O.PLUCK['cellos'], 2, .9), .25, 'room', -9, loose=.006, eq=[('hp', 58)])
        gut = notes('gut')
        p.play('gut', [n for n in gut if n[2] >= 55])
        p.play('gut low', [n for n in gut if n[2] < 55])
        if g:  # the deck: what can be carried in one hand
            say('clarinet', 'clarinet', -17 + g, up(-12), .1, room='room', wet=-8, players=1, bite=-5)
            say('bassoon', 'bassoon', -18 + g, up(-24), -.15, room='room', wet=-8, players=1, bite=-5)
            say('horn', 'horns', -18 + g, up(-12), -.3, room='room', wet=-8, players=1 + (g > 1), bite=-3)
            beat = [(b, .1, 62, v) for b, _, _, v in notes('hands')][::2]
            p.struck('hands', 'hands', -19, beat, .15, 'room', -8, length=.5)
            p.struck('tambourine', 'tambourine', -25, beat, -.25, 'room', -8, length=.5, eq=[('hs', 7000, -3)])
        if g == 2:
            say('flute', 'flute', -17, up(12 if max(m for _, _, m, _ in song) < 80 else 0), -.1, room='hall', players=1, bite=None)
            say('violins', 'violins', -16, song, -.45, room='hall', bite=-4)
            lie('low', 'violas', -19, chord(50, 66, 3), .35)
            say('trumpet', 'trumpets', -18, [(b, d, m, v * .75) for b, d, m, v in song], .3, room='hall', players=1, bite=-5, eq=SILK)
    if who == 'reach':
        # a throat made of what is lowest and bends: cellos and basses that slide into the note, a horn with a hand in it
        bent = [(b, d, m - 12, v) for b, d, m, v in song]
        say('throat', 'cellos', -13, song, .1, curve=WAIL, bite=None, players=3)
        say('throat low', 'basses', -16, bent, -.1, curve=WAIL, bite=None, players=2)
        say('hand', 'mutedhorn', -15.5, song, .2, curve=WAIL, bite=None, players=2)
        p.struck('heart', 'great', -13.5, [(b, d, m, v * .8) for b, d, m, v in notes('heart')], 0, 'hall', -13, players=1, length=1.2, eq=[('lp', 1200), ('ls', 70, 5)], loose=0)
        p.track('fall', -21, slide('cellos', 7, .6), .3, 'nave', -8, drum=True, loose=0, eq=[('hp', 40)])
        p.play('fall', [(stop - .15, .8, song[-1][2], .9)])
        if g:
            say('crowd', 'trombones', -16 + g, song, -.35, players=3, bite=-2)
            say('crowd high', 'violas', -17 + g, up(12) if g == 2 else song, -.5, curve=WAIL, bite=None)
            lie('jaw', 'trombones', -19 + g, chord(38, 58, 3), .4)
            lie('jaw shakes', 'cellos', -20 + g, chord(38, 58, 2), .5, trem=True)
        if g == 2:
            say('pack', 'horns', -14.5, up(12), .3, players=3, curve=WAIL, bite=-2)
            say('pack trumpets', 'trumpets', -18, up(12, .85), -.2, players=2, curve=WAIL, bite=-5, eq=SILK)
            p.struck('plate', 'gong', -19, [(end, 3, 38, .8)], .1, 'void', -6, length=6)
    return p


def main():
    if not C.BANK:
        sys.exit('These sounds need recordings: --bank SAMPLES')
    a = sys.argv
    out = Path(a[a.index('--out') + 1])
    out.mkdir(parents=True, exist_ok=True)
    for who in a[a.index('--only') + 1].split(',') if '--only' in a else VV.CALLS:
        three = []
        for g, name in enumerate(VV.GRADES):
            x = VV.finish(cue(who, g).render(), g, VV.moments(who)[0])
            W.encode(x, out / f'{who}-{g + 1}-{name}.mp3', f'{VV.NAMES[who]}, {name}')
            three += [x, np.zeros((2, int(.9 * SR)), np.float32)]
            print(who, name, 'peak %.2f' % np.abs(x).max(), 'loudest %.1f' % VV.peak400(x), flush=True)
        W.encode(np.concatenate(three[:-1], 1), out / f'{who}.mp3', f'{VV.NAMES[who]}: low, good, excellent')


if __name__ == '__main__':
    main()
