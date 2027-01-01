#!/usr/bin/env python3
"""The last pieces that had only computed players, for recorded players: two themes of factions, one of the Xenoform, three short pieces for exploration, two battle songs.
The notes come from the pieces themselves. And one new piece: Boarding.

  python3 tools/music/westerlund_rest_recorded.py --bank SAMPLES --out DIR [--only boarding-recorded]     DIR/music/<piece>.mp3 and DIR/music.json

Order (the Maintainer, 2026-12-31): "i want it to be all with the new recorded instruments. remake the ones that arent, and keep making the rest of the music". The old Boarding was a
no on 2026-12-30, so it is not remade here: this one has other notes, other drums and no synthesizer. SAMPLES: see westerlund_players.py; never in this repository.
"""
import numpy as np
import westerlund_congress as congress
import westerlund_music as M
import westerlund_orchestra as O
import westerlund_players as P
import westerlund_quiet as Q
import westerlund_recorded as R
from westerlund_fights_recorded import BROAD, FIRM, crash, fall, men, turns
from westerlund_flight_recorded import CALM, STILL, TIDE, far, space
from westerlund_orchestra import FLOOR, SILK, Band, beside, between, held, shifted, short
from westerlund_score import bass, near, run, tune, voices

PIECES = {}
P.DRUMS['claves'] = [tuple(f'Percussion/Claves1_Hit_v{v}_rr{r}_Sum' for r in (1, 2)) for v in (1, 2)]


def piece(fn):
    PIECES[fn.__name__.replace('_', '-') + '-recorded'] = fn
    return fn


def band(name, title, idea, bpm, bars, key, scale, combat=False, beats=4, **kw):
    R.shelf()
    P.shelf()
    return Band(name, title + ', recorded', bpm, bars, key, scale, idea, combat, beats=beats, target=kw.pop('target', -17.0), air=kw.pop('air', 3.0))


# ================================================================ themes
@piece
def theme_union():
    """An old power states its claim three times, each time from a higher step: low horns alone, then violins, then everybody. Field snares, few and exact. The last chord stays open."""
    p, notes, lines, _ = R.song('theme-union', 'Extrasolar Union', 'An old power states its claim three times, each time from a higher step, and the last chord leaves the question open.', target=-16.5)
    song, claim = notes('violins'), notes('horns')
    p.shape = [(0, -4), (4, -3), (12, -1.5), (20, -2), (24, 0), (32, .8), (40, .8), (41, -3), (44, -5)]
    p.sing('horns', 'horns', -11.5, claim, -.20, 'nave', -8, players=4, melody=True, bite=-3, curve=BROAD)
    p.sing('trombones claim', 'trombones', -17, shifted([n for n in claim if 96 <= n[0] < 160], -12), .25, 'nave', -9, soft=.1, bite=-4, curve=BROAD)
    p.sing('violins', 'violins', -13, song, -.45, 'hall', -8, players=4, melody=True, bite=-6, curve=BROAD, eq=SILK)
    p.sing('violas', 'violas', -17.5, shifted([n for n in song if n[0] < 80], -12), .35, 'hall', -8, melody=True, bite=None, curve=BROAD)
    p.sing('trumpets', 'trumpets', -14.5, [(b, d, m, v * .88) for b, d, m, v in notes('trumpets')], .15, 'nave', -8, players=3, melody=True, bite=-3, curve=BROAD, eq=SILK)
    here = [(4, -6), (12, 0), (20, -1), (24, 2), (39, 3), (41, -4)]
    rows = lines('strings')
    for i, (who, pan) in enumerate((('cellos', .25), ('cellos', .15), ('violas', .45), ('violas', .35))):
        p.sing(f'strings {i}', who, -21.5, rows[i], pan, 'hall', -8, bite=None, auto=here, curve=TIDE)
    p.track('pipes', -24, held('organ', 1), 0, 'nave', -8, auto=[(0, -30), (20, -30), (24, -4), (32, 2), (40, 2), (44, -10)], loose=0, bend=STILL)
    p.parts('pipes', rows)
    for i, ln in enumerate(lines('trombones')):
        p.sing(f'low brass {i}', ('trombones', 'trombones', 'horns')[i], -20.5, ln, (.10, .30, -.35)[i], 'nave', -9, players=1, soft=.15, bite=None, auto=[(4, -8), (12, -4), (24, 0)], curve=BROAD)
    low = notes('basses')
    p.sing('basses', 'basses', -16, low, .10, 'hall', -10, players=3, bite=None, curve=TIDE, auto=[(0, -4), (12, 0), (24, 2)], eq=[('ls', 85, 3)])
    p.sing('tuba', 'tuba', -19.5, [(b, d, P.tone(m, 40), v) for b, d, m, v in low if b >= 96], 0, 'hall', -10, players=1, bite=None)
    p.track('pedal', -20, held('soft_pedal', 1), 0, 'nave', -8, loose=0, bend=STILL)
    p.play('pedal', [(b, d, 34, v) for b, d, m, v in notes('hull')] + [(b, d, P.tone(m, 30), v) for b, d, m, v in low if b >= 96])
    p.struck('great', 'great', -16, notes('drum'), 0, 'nave', -8, players=2, length=2.2, eq=[('lp', 1400), ('ls', 70, 4)])
    P.kettle(p, [(b, 1, m, v) for b, d, m, v in low if b >= 48 and b % 8 == 0], -18)
    field, on = notes('field'), [(4, -8), (12, -2), (24, 2)]
    for i, pan in enumerate((-.45, .45)):  # the snares of the Union: one drum, then a second, exactly together
        p.struck(f'field {i + 1}', f'snare{2 + i}', -23.5, [(b, d, m, v * .72) for b, d, m, v in field if i == 0 or b >= 96], pan, 'hall', -7, length=.35, auto=on, loose=.002, eq=[('hs', 7000, -3)])
    fall(p, notes('fall'), -14.5)
    crash(p, ((24, .75), (32, .95)), ((24, 2, .8), (32, 2, .9)), -23)
    return p


@piece
def theme_congress():
    """Many minds speak as one, very politely. Every player starts and stops at the same moment, and the same calm sentence stands one octave taller each time. One cello is still a person;
    at the end it says what the others say."""
    parts, chord = congress.score()
    p = band('theme-congress', 'The Congress', 'Many minds speak as one, very politely: the same calm sentence stands one octave taller each time, until the only human voice says it too.', congress.BPM, congress.BEATS // 4,
             'C minor; each sentence ends in C major', [(0, 'free', '')])
    p.harm = [(b, d, near(low % 12, 41) % 12, tuple(sorted(q)), '') for b, d, low, q in chord]
    say = lambda k: [(b, d, m, v) for b, m, d, v, _ in parts[k]]
    exact = dict(attack=.10, release=.16, glide=.01, dip=0, swell=.05)
    p.shape = [(0, -3), (4, -2.5), (12, -1.5), (20, -3), (28, -.5), (36, .8), (44, .5), (45, -4), (48, -5)]
    one, tower = say('one'), say('tower')
    for name, who, db, pan, line in (('one cellos', 'cellos', -13, .30, [n for n in one if n[2] <= 69]), ('one horns', 'horns', -15.5, -.25, [n for n in one if 48 <= n[2] <= 74]), ('one low', 'trombones', -17.5, .15, [n for n in one if n[0] >= 112 and n[2] < 60]),
                                     ('tower violas', 'violas', -14.5, .40, [n for n in tower if n[2] <= 79]), ('tower violins', 'violins', -15, -.40, tower), ('tower trumpets', 'trumpets', -20, .10, [n for n in tower if n[0] >= 144 and n[2] <= 82])):
        p.track(name, db, held(who, 3, .15 if who == 'trumpets' else 0), pan, 'nave', -7, melody=True, loose=0, bend=exact, eq=[('hp', FLOOR[who]), ('hs', 5000, -4)])
        p.play(name, line)
    p.track('person', -11.5, held('cellos', 1), -.10, 'hall', -9, melody=True, loose=.012, bend=CALM, eq=[('hp', 58), ('hs', 4500, -3)])
    p.play('person', O.fit('cellos', say('person')))
    p.track('person high', -15.5, held('fiddle', 1, .3), -.05, 'hall', -9, melody=True, loose=.012, bend=CALM, eq=[('hp', 180), ('hs', 3500, -5)])
    p.play('person high', [n for n in say('person') if n[2] >= 60])
    level = [(b / 4, v) for b, v in congress.PARTS['pipes'][3].items()]
    for name, how, db in (('pipes low', 'low', -20), ('pipes soft', '', -21), ('pipes full', 'full', -19)):
        p.track(name, db, held('organ' if how == 'full' else 'soft_organ', 1), 0, 'nave', -7, auto=level, loose=0, bend=dict(attack=.05, release=.15, glide=.01, dip=0, swell=0), eq=[('lp', 5000 if how == 'full' else 2600)])
        p.play(name, [(b, d, m, v) for b, m, d, v, h in parts['pipes'] if h == how])
    p.track('floor', -17, held('soft_pedal', 1), 0, 'nave', -9, loose=0, bend=exact)
    p.play('floor', say('floor'))
    p.track('floor bows', -18, held('basses', 2), .1, 'hall', -10, loose=0, bend=exact, eq=[('hp', 34)])
    p.play('floor bows', say('floor'))
    here = [(b / 4, v) for b, v in congress.PARTS['pulse'][3].items()]
    for name, who, pan, k in (('pulse left', 'violas', -.5, 0), ('pulse right', 'cellos', .5, 1)):
        p.track(name, -22, short(O.PLUCK[who], 2, .35), pan, 'hall', -8, auto=here, loose=0, eq=[('hp', FLOOR[who])])
        p.play(name, O.fit(who, [n for i, n in enumerate(say('pulse')) if i % 2 == k]))
    p.track('glass', -25, P.chimes(4200, 4.0), .2, 'void', -3, loose=0)
    p.play('glass', say('glass'))
    p.struck('gate', 'great', -14, say('gate'), 0, 'nave', -8, players=2, length=1.8, loose=0, eq=[('lp', 900), ('ls', 70, 4)])
    p.track('gate skin', -17, O.kettles(), -.15, 'nave', -8, drum=True, loose=0)
    p.play('gate skin', [(b, .5, m + 12 * (m < 40), v * .8) for b, d, m, v in say('gate')])
    crash(p, ((28, .5), (36, .8)), ((36, 2, .8),), -25)
    return p


@piece
def theme_xenoform_first():
    """The first form of the Xenoform theme. Far away players hold one quiet chord. Something knocks with gaps that are wrong; it plays the chord back too slowly, so that it sinks; then it comes. At the
    end one player is left and tries the chord alone. The chord, the gaps and the steps are those of the computed piece."""
    p = band('theme-xenoform-first', 'Xenoform Threats', 'Far away players hold one quiet chord; something hears it, bends it, plays it back too slowly, and then comes to look for the players.', 60, 39,
             'none; one D minor chord, taken apart', [(0, 'free', '')], target=-17.0, air=4)
    p.name = 'theme-xenoform-first-recorded'
    chord, who = (50, 57, 62, 65), ('cellos', 'horns', 'violas', 'violins')
    p.shape = [(0, -2), (17, 0), (19, 0), (28, 1.2), (28.2, -2), (39, -2)]
    hold = dict(attack=1.4, release=1.6, glide=.02, dip=0, swell=.5)
    for i, (m, w) in enumerate(zip(chord, who)):
        p.track(f'people {w}', -17, held(w, 2), (.3, -.3, .4, -.45)[i], 'void', -3, loose=.02, bend=hold, eq=[('hp', FLOOR[w]), ('hs', 3000, -5)])
        p.play(f'people {w}', [(b, d, m, v) for b, d, v in ((4, 6, .7), (21, 5, .7), (38, 5.5, .85))])
        # it sings the chord back, too slowly: the tape sinks, and each note falls almost an octave
        p.track(f'bent {w}', -17, P.gliding(w, 2), (-.3, .3, -.4, .45)[i], 'void', -3, loose=0, bend=dict(attack=.4, release=1.2, glide=8, dip=0, swell=.3), eq=[('hp', 45), ('hs', 2600, -5)])
        p.parts(f'bent {w}', [[(44.6, 1, m, .85), (45.6, 7.5, m - 10.3, .85)], [(54.2, 1, m - 3.9, .85), (55.2, 8, m - 17.7 + 12 * (m < 57), .85)]])
        p.track(f'comes {w}', -17, P.gliding(w, 2), (.3, -.3, .4, -.45)[i], 'nave', -5, loose=0, bend=dict(attack=5, release=.04, glide=8, dip=0, swell=.6), eq=[('hp', 45), ('hs', 4000, -4)])
        p.parts(f'comes {w}', [[(103, .5, m - 12 * (m > 57), .8), (103.5, 8.4, m + 7, .85)]])
    p.track('pipes', -23, held('soft_organ', 1), 0, 'void', -4, loose=0, bend=hold, eq=[('lp', 2000)])
    for m in chord:
        p.play('pipes', [(b, d, m, .8) for b, d in ((4, 6), (21, 5), (38, 5.5))])
    # the signature: five knocks, and each time another gap is wrong
    knock, r = [], np.random.default_rng(77)
    for b, gaps, v in ((13.5, (1.0, 1.31, .62, 2.1), .5), (31.3, (1.0, .55, 1.31, 1.7), .7), (57.4, (.62, .62, 2.4, .31), .9), (136.5, (.4, 1.9, .4, .2), .55)):
        knock += [(b + a, 1, 29, min(1, v * (.7 + .08 * j))) for j, a in enumerate((0, *np.cumsum(gaps)))]
    p.struck('knock', 'great', -11.5, knock, 0, 'nave', -6, length=1.8, loose=0, eq=[('lp', 700), ('ls', 70, 4)])
    p.struck('knock wood', 'bones', -21, knock, .2, 'void', -4, length=.6, loose=0)
    # one tone that turns out to be two
    for i, (b, d, m, wide) in enumerate(((24, 9, 74, 1.7), (47, 20.9, 81.3, 2.6))):
        for k, side in enumerate((-1, 1)):
            t = f'parting {i}{k}'
            p.track(t, -22, P.gliding(('fiddle', 'bowed')[k], 1), .5 * side, 'nave', -5, loose=0, bend=dict(attack=d * .3, release=.08, glide=d * .7, dip=0, swell=.2), eq=[('hp', 200), ('hs', 4500, -5)])
            p.parts(t, [[(b, d * .25, m, .8), (b + d * .25, d * .75, m + side * wide, .8)]])
    # it stutters: pieces of the chord, closer and closer, each a little lower
    bits = (60.1, 60.6, 61.4, 61.62, 62.9, 63.05, 63.2, 64.6, 65.9, 66.05, 66.2, 66.35, 66.5, 66.65, 66.8)
    for i, w in enumerate(('violas', 'violins')):
        p.track(f'stutter {w}', -17, short(w, 2, .06), .6 * (-1) ** i, 'nave', -7, loose=0, eq=[('hp', FLOOR[w]), ('hs', 5000, -5)])
        p.play(f'stutter {w}', [(b, .18, m - .5 * k, .55 + .03 * k) for k, b in enumerate(bits) for m in chord[2:] if k % 2 == i])
    press = lambda b, d, m, a, z, v: (b, d, m, a, z, v)
    for i, (b, d, m, a, z, v) in enumerate((press(1, 28, 37, 8, 3, .5), press(37, 31, 35.5, 7, .15, .7), press(77, 35, 35, 5, .05, .9), press(121, 24, 38, 9, .1, .5), press(148.5, 7, 37, 3.5, 3, .5))):
        for w, db, up in (('basses', -15, 0), ('soft_pedal', -17, -.4), ('trombones', -20, 12.3)):
            t = f'press {w} {i}'
            p.track(t, db + 20 * np.log10(v), P.gliding(w, 2), (.2 if up else -.2) * (w != 'soft_pedal'), 'nave', -8, loose=0, bend=dict(attack=a, release=z, glide=d - 1, dip=0, swell=.2), eq=[('hp', 28), ('lp', 1500)])
            p.parts(t, [[(b, .5, m + up, .8), (b + .5, d - .5, m + up + .8, .8)]])
    # it comes. The steps are heavy, they are never where the last ones promised, and the space between them runs out
    at, gap = [77.0], 5.2
    while at[-1] + gap * .8 < 111.5:
        at.append(at[-1] + gap * float(r.uniform(.72, 1.22)))
        gap *= .865
    at = [a for a in at if a < 111.4]
    steps = [(b, 1, 40, .6 + .4 * i / len(at)) for i, b in enumerate(at)]
    p.track('steps door', -13, R.door, 0, 'hall', -9, drum=True, loose=0)
    p.play('steps door', steps)
    p.struck('steps', 'great', -12, steps, 0, 'nave', -7, players=3, length=2.4, loose=0, eq=[('lp', 800), ('ls', 65, 4)])
    p.struck('steps metal', 'gong', -21, [(b, 4, 60, v * .8) for b, d, m, v in steps], .2, 'nave', -5, length=5, loose=0)
    p.track('throat', -15, P.breather(), .1, 'nave', -7, loose=0, eq=[('hp', 32)])
    p.play('throat', [(b, min(3.2, .62 * ((at[i + 1] if i + 1 < len(at) else 112) - b) + .1), 33 + (i * 2.3) % 3.7 + 3 * i / len(at), .6 + .4 * i / len(at)) for i, b in enumerate(at)])
    p.track('growl', -17, held('trombones', 2), -.2, 'nave', -7, loose=0, bend=dict(attack=.05, release=.2, glide=.01, dip=0, swell=.5), eq=[('hp', 60), ('hs', 4000, -4)])
    for q in (0, 1.5, 6.4):
        p.play('growl', [(b, d, m + 5 + q, v) for b, d, m, v in p.tracks['throat']['notes']])
    # what was a swarm of voices: twelve bows that start as one cloud and open upward until it stops
    rng = np.random.default_rng(5)
    for i in range(12):
        q, w = i / 11, ('cellos', 'violas', 'violins', 'fiddle')[i // 3]
        t = f'swarm {i}'
        p.track(t, -26, P.gliding(w, 1), 1.4 * (((i * .618) % 1) - .5), 'nave', -7, loose=0, bend=dict(attack=14, release=.03, glide=25, dip=0, swell=.5), eq=[('hp', 60), ('hs', 5000, -4)])
        p.parts(t, [[(85, 1, 44 + 10 * q + float(rng.uniform(-.4, .4)) + 12 * (i >= 6), .7), (86, 25.9, 50 + 33 * q + float(rng.uniform(-.5, .5)), .9)]])
    # it has gone past. A soft low glass tone stays in the ear (no piercing high pitch), and one player tries the chord alone
    p.track('ear', -34, held('glass', 1), .3, 'hall', -8, loose=0, bend=dict(attack=.15, release=6, glide=.01, dip=0, swell=0), eq=[('lp', 2200)])
    p.play('ear', [(112.6, 7, 81, .55)])
    p.track('alone', -15, held('violas', 1), .1, 'void', -4, melody=True, loose=.02, bend=dict(attack=.5, release=1.4, glide=.02, dip=.1, swell=.4), eq=[('hp', 115), ('hs', 3000, -5)])
    p.play('alone', [(119.5, 2.4, 62, .6), (122.6, 2.2, 65, .6), (125.6, 3.4, 57, .6)])
    p.track('beside you', -15, P.gliding('fiddle', 1), .8, 'cabin', -16, loose=0, bend=dict(attack=.3, release=.5, glide=1.2, dip=0, swell=.4), eq=[('hp', 180), ('hs', 2600, -7)])
    p.parts('beside you', [[(132, 1.2, 62.2, .7), (133.2, 1.3, 60.1, .7)]])
    for i in range(6):
        t = f'near {i}'
        p.track(t, -19, P.gliding(('cellos', 'trombones', 'violas')[i % 3], 1), .3 * (i - 2.5), 'room', -10, loose=0, bend=dict(attack=2.6, release=.02, glide=3, dip=0, swell=.6), eq=[('hp', 60), ('hs', 5000, -3)])
        p.parts(t, [[(141.6, .3, 44 + .8 * i, .8), (141.9, 3.1, 50 + 2.1 * i, .95)]])
    return p


# ================================================================ three short pieces for exploration
def look(starts, per, up=0):
    """The tune of the sketches: up a step, down a tritone."""
    return [(b, d, m, v) for b, m, d, v in M.stretch(M.EX, starts, per, up)]


@piece
def exploration_drift():
    """You drift alone past something old. Somebody plucks a steel string, listens to the echo, and plucks again. The computed string was drawn; this one is a zither of sixteen strings."""
    p = band('exploration-drift', 'Exploration, drifting', 'You drift alone past something old; someone plucks a string, listens to the echo, and plucks again.', 50, 20, 'F-sharp Dorian', [(0, 'F#', 'dorian')], target=-19.0)
    p.harm = [(20 * q + b, 10 if b < 30 else 10, r % 12, tuple(m % 12 for m in ms), '') for q in (0, 2) for b, (r, ms) in zip((0, 10, 20, 30), M.EXH)]
    line = look([.5, 10.5, 20.5, 30.5], .25)
    second = [(b + 40, d, m, v) for b, d, m, v in line]
    p.track('string', -13.5, P.zither(4800, 5.5), .05, 'void', -4, melody=True, loose=.02)
    p.play('string', [(b, d, m - 12, .75) for b, d, m, v in line + second])
    p.track('string high', -19, P.zither(3600, 4.5), .15, 'void', -3, melody=True, loose=.02)
    p.play('string high', [(b + .02, d, m, .5) for b, d, m, v in line + second if d >= 3])
    p.track('viola', -17.5, held('violas', 1), -.25, 'void', -3, melody=True, loose=.02, bend=dict(attack=1.0, release=2.2, glide=.04, dip=.1, swell=.6), eq=[('hp', 115), ('hs', 2600, -5)])
    p.play('viola', [(b + .5, d, m - 12, .7) for b, d, m, v in second if d >= 2])  # the second time somebody hums along
    low = [(20 * q + b, r, ms) for q in (0, 2) for b, (r, ms) in zip((0, 10, 20, 30), M.EXH)]
    p.track('low', -18, P.zither(2400, 6.0), -.1, 'void', -4, loose=.01)
    p.play('low', [(b, 6, r + 12 * (r < 40), .6) for b, r, _ in low] + [(b + 8, 4, r + 7 + 12 * (r < 33), .4) for b, r, _ in low])
    p.track('low bows', -20, short(O.PLUCK['basses'], 2, 1.4), .15, 'nave', -6, loose=.01, eq=[('hp', 34)])
    p.play('low bows', [(b, 2, r, .6) for b, r, _ in low])
    p.track('glass', -26, held('glass', 1), .3, 'void', -2, loose=0, bend=STILL)
    p.play('glass', [(b + 3, 5, ms[3] + 12 * (ms[3] < 66), .7) for i, (b, r, ms) in enumerate(low) if i % 4 != 1])
    here = [(0, -12), (9, -10), (11, 0), (18, 0), (20, -12)]
    for i, (w, pan) in enumerate((('cellos', .3), ('violas', .45), ('violins', -.4))):
        far(p, f'far {w}', w, -24, [[(b, 10, ms[i + 1], .8) for b, r, ms in low]], pan, here, eq=[('hs', 2800, -6)])
    p.track('air', -21, held('soft_pedal', 1), 0, 'void', -7, loose=0, bend=STILL)
    p.play('air', [(b, 9.8, near(r % 12, 30), .8) for b, r, _ in low])
    return p


@piece
def exploration_convoy():
    """A convoy moves out in good order. Low bows turn over like engines, one horn calls, and the second time the whole fleet of brass answers with the organ."""
    p = band('exploration-convoy', 'Exploration, the convoy', 'A convoy moves out in good order: engines turn over below, and a horn call becomes a whole fleet of brass.', 76, 32, 'F-sharp Dorian', [(0, 'F#', 'dorian')])
    grid = [(q * 32 + c * 8, *M.EXH[c]) for q in range(4) for c in range(4)]
    p.harm = [(b, 8, r % 12, tuple(m % 12 for m in ms), '') for b, r, ms in grid]
    call = look([0, 8, 16, 24], .25, -12)
    turn = lambda q: [(b + 32 * q, d, m, v) for b, d, m, v in call]
    p.shape = [(0, -5), (8, -3), (15.9, -1), (16, 0), (24, 1), (31, 0), (32, -5)]
    fig = [(b + s / 2, .42, x, .9 if s % 4 == 0 else .62) for b, r, ms in grid for s in range(16) for x in ((r, r + 7, r + 12, r + 7, r, r + 7, ms[1] - 12, r + 7)[s % 8],)]
    p.bows('engine', 'cellos', -17, [(b, d, m if m >= 38 else m + 12, v) for b, d, m, v in fig], .35, 'hall', -10, players=3, ring=.14)
    p.bows('engine low', 'basses', -19, [n for n in fig if round(n[0] * 2) % 2 == 0], .10, 'hall', -10, players=2, ring=.2)
    p.bows('engine high', 'violas', -22, shifted([n for n in fig if n[0] >= 64], 12), -.40, 'hall', -10, players=2, ring=.12, auto=[(16, -4), (20, 0), (31, 0), (32, -10)])
    p.sing('horn', 'horns', -12.5, turn(0), -.15, 'nave', -7, players=1, melody=True, bite=None, curve=CALM)
    p.sing('horns', 'horns', -13, turn(1) + turn(2) + turn(3), -.25, 'nave', -7, players=3, melody=True, bite=-5, curve=BROAD)
    p.sing('clarinet', 'clarinet', -18.5, O.fit('clarinet', turn(1)), .30, 'nave', -6, players=1, melody=True, bite=None, curve=CALM)
    p.sing('trumpets', 'trumpets', -15.5, [(b, d, m + 12, v * .85) for b, d, m, v in turn(2) + turn(3)], .15, 'nave', -8, players=2, melody=True, bite=-5, curve=BROAD, eq=SILK)
    p.sing('trombones', 'trombones', -17, shifted(turn(2) + turn(3), -12), .30, 'nave', -8, soft=.1, melody=True, bite=-5, curve=BROAD)
    p.sing('violins', 'violins', -16.5, shifted(turn(3), 12), -.50, 'nave', -8, players=3, melody=True, bite=None, curve=BROAD, eq=SILK)
    grow = [(0, -14), (8, -5), (15, -1), (16, 0), (30, 1), (32, -14)]
    rows = voices(p.harm, 54, 74, 4, [n for q in range(4) for n in turn(q)])
    far(p, 'violas held', 'violas', -21, rows[:2], .4, grow, wet=-6)
    far(p, 'violins held', 'violins', -22, rows[2:], -.4, grow, wet=-6, eq=[('hs', 4000, -4)])
    p.track('organ', -20.5, held('organ', 1), 0, 'nave', -7, loose=0, bend=STILL, auto=[(0, -30), (15, -30), (16, -1), (31, 0), (32, -20)])
    p.parts('organ', rows)
    space(p, p.harm, -17)
    P.kettle(p, [(b + o, 1, r, v) for b, r, _ in grid for o, v in ((0, 1), (6.5, .5)) if b >= 32], -17)
    p.struck('great', 'great', -18, [(b, 1, 40, .8) for b, r, _ in grid if b >= 64], 0, 'nave', -8, players=2, length=2.4, eq=[('lp', 900)])
    crash(p, ((16, .7), (24, .8)), ((16, 3, .8),), -24)
    return p


@piece
def exploration_mirror():
    """The ruin answers every phrase with the same phrase upside down. Hand chimes and a tubular bell ask; bowed metal, a quarter tone off, answers from the other side."""
    p = band('exploration-mirror', 'Exploration, the ruin', 'The ruin answers every phrase you play with the same phrase upside down, in a voice made of metal.', 60, 24, 'F-sharp Dorian against its own mirror', [(0, 'free', '')], target=-19.0)
    ev = look([0, 12, 24, 36], .1875) + look([48, 60, 72, 84], .1875)
    p.track('bell', -14, P.chimes(4600, 5.0), .15, 'nave', -5, melody=True, loose=.01)
    p.play('bell', [(b, d, m, .8) for b, d, m, v in ev])
    p.track('bell low', -18, P.tolls(3200, 6.0), .05, 'nave', -5, melody=True, loose=.01)
    p.play('bell low', [(b, d, m - 12 * (m > 66), .7) for b, d, m, v in ev])
    p.track('clarinet', -18, held('clarinet', 1, .2), -.10, 'nave', -5, melody=True, loose=.01, bend=dict(attack=.5, release=1.0, glide=.03, dip=.1, swell=.5), eq=[('hp', 125), ('hs', 2200, -6)])
    p.play('clarinet', [(b, d, m - 12, v * .8) for b, d, m, v in ev if b >= 48])
    back = [(b + 6, d, 125.5 - m, .8) for b, d, m, v in ev]
    p.track('mirror', -18.5, held('bowed', 1), -.45, 'void', -1, loose=.01, bend=dict(attack=.25, release=2.0, glide=.02, dip=0, swell=.3))
    p.play('mirror', [(b, d, m + 12 * (m < 53), v) for b, d, m, v in back])
    p.track('mirror strings', -20, P.gliding('violas', 1), -.6, 'void', -2, loose=0, bend=dict(attack=.3, release=1.4, glide=.25, dip=0, swell=.4), eq=[('hp', 115), ('hs', 2600, -6)])
    p.play('mirror strings', [n for n in back if n[0] >= 48])
    hum = [(0, 0), (10, -3), (14, 2), (22, -6), (24, 0)]
    p.track('drone', -17, P.gliding('basses', 2), .1, 'nave', -7, auto=hum, loose=0, bend=dict(attack=3, release=3, glide=6, dip=0, swell=.2), eq=[('hp', 28), ('lp', 1400)])
    p.track('drone wood', -20, P.breather(), -.1, 'nave', -7, auto=hum, loose=0, eq=[('hp', 32), ('lp', 900)])
    for c in range(8):
        p.parts('drone', [[(c * 12, 5, 30, .8), (c * 12 + 5, 7, 30.6 if c % 2 else 29.4, .8)]])
        p.play('drone wood', [(c * 12 + 1 + 4.2 * k, 4.3, 30 + .25 * k, .5) for k in range(2)])
        r = M.EXH[c % 4][0]
        for i, (up, w) in enumerate(((12, 'cellos'), (18.5, 'violas'), (23.5, 'violins'))):
            t = f'slide {w}'
            if t not in p.tracks:
                p.track(t, -25, P.gliding(w, 2), (.4, .1, -.4)[i], 'void', -3, auto=[(0, -12), (7, 0), (18, 3), (22, -10), (24, -12)], loose=0, bend=dict(attack=3, release=3, glide=8, dip=0, swell=.4), eq=[('hp', FLOOR[w]), ('hs', 3500, -5)])
            m = r + up + 12 * (w == 'violins' and r + up < 57)
            p.parts(t, [[(c * 12 + 1, 2, m, .8), (c * 12 + 3, 9, m + (.5 if c % 2 else -.75), .8)]])
    p.struck('gong', 'gong', -25, [(c * 24, 8, 60, .35) for c in range(4)], 0, 'void', -4, length=8, loose=0, eq=[('lp', 1500)])
    return p


# ================================================================ two battle songs
@piece
def every_engine_lit():
    """Full Burn. The bass climbs one step in each bar and never stops, and every round lights one more part. In the middle the drums stop, and trombones and horns say the tune at half speed."""
    p, notes, lines, _ = R.song('every-engine-lit', 'Full Burn', 'Large ships at full burn. The bass climbs one step in each bar and never stops climbing, and every round lights another engine.')
    song, high, slow = notes('horns'), notes('high'), notes('choir')
    p.shape = [(0, -6), (7.9, -2), (8, -2), (24, -.5), (31.9, 0), (32, -4), (44, -2), (47.9, 0), (48, 0), (56, .8), (64, .5), (68, -4), (72, -8)]
    p.sing('horns', 'horns', -12.5, song, -.20, 'nave', -8, players=4, melody=True, bite=-2, curve=BROAD)
    p.sing('trumpets', 'trumpets', -15, [(b, d, m, v * .87) for b, d, m, v in high], .15, 'hall', -9, players=2, melody=True, bite=-3, curve=BROAD, eq=SILK)
    p.sing('violins', 'violins', -15, notes('violins'), -.45, 'hall', -9, players=4, melody=True, bite=-4, curve=BROAD, eq=SILK)
    p.sing('slow horns', 'horns', -14, slow, -.25, 'nave', -7, players=3, melody=True, bite=None, curve=TIDE)
    p.sing('slow violas', 'violas', -16, slow, .35, 'nave', -7, players=3, melody=True, bite=None, curve=TIDE)
    p.sing('slow low', 'trombones', -17.5, notes('choir8'), .20, 'nave', -7, players=2, soft=.15, bite=None, curve=TIDE)
    p.track('slow pipes', -21, held('organ', 1), 0, 'nave', -7, loose=0, bend=STILL)
    p.play('slow pipes', slow)
    for i, ln in enumerate(lines('trombones')):
        p.sing(f'low brass {i}', 'trombones', -20, ln, (.1, .3, .45)[i], 'hall', -10, players=1, bite=-3, auto=[(16, -3), (24, 0), (48, 2), (64, -6)], curve=FIRM)
    men(p, beside(lines('crowd'), song), -20)
    held_ = [(8, -3), (24, 0), (32, 1), (48, 1), (64, -5), (68, -20)]
    pad = lines('pad')
    far(p, 'violas pad', 'violas', -22, pad[:2], .35, held_, wet=-8)
    far(p, 'violins pad', 'violins', -24, pad[2:], -.35, held_, wet=-8, eq=[('hs', 4000, -5)])
    engine, on = notes('engine'), [(0, 1), (8, 0), (32, -5), (47, 0), (64, 0), (72, -2)]
    turns(p, 'engine', [(b, d, m + 12 * (m < 48), v) for b, d, m, v in engine], -17.5, ('cellos', 'violas'), .45, on, .08)
    p.bows('engine low', 'basses', -17, [n for n in engine if round(n[0] * 4) % 4 == 0], .10, 'room', -11, players=3, ring=.12, auto=on, eq=[('ls', 85, 4)])
    turns(p, 'bows', notes('bows'), -20, ('violas', 'violins'), .7, [(16, -2), (24, 0), (32, -20), (40, -4), (48, 1), (64, -30)])
    P.low(p, notes('sub'))
    P.kettle(p, notes('sub'), -18)
    P.kit(p, lambda k: [] if k == 'ghost' else notes(k), 0, -28)
    toms = notes('toms')
    p.struck('toms low', 'low_tom', -18.5, toms[::2], .45, 'hall', -10, players=2, length=.8)
    p.struck('toms high', 'high_tom', -18.5, toms[1::2], -.45, 'hall', -10, players=2, length=.7)
    p.struck('war', 'great', -14, notes('war'), 0, 'nave', -8, players=3, length=2.0, eq=[('lp', 1400), ('ls', 70, 4)])
    fall(p, notes('drop'), -14.5)
    crash(p, tuple((b, .9) for b in (8, 24, 32, 48, 56, 64)), ((8, 2, .7), (32, 1, .6), (48, 2, 1)), -22.5)
    return p


@piece
def battle_asi():
    """Optimal Strike. One cell of five notes moves by exact quarters of the octave. Three times the machine throws a part of itself at you: every bow slides up, one blow, nothing. The players
    keep a machine's time: nobody is early or late."""
    p, notes, lines, old = R.song('battle-asi', 'Optimal Strike', 'It reads how you fight and changes every few seconds. Three times it throws a part of itself at you: a rise, a blow, and silence.')
    cell, deep = notes('cell'), notes('bass')
    p.shape = [(0, -4), (7.7, -1), (8, -1.5), (40, -.5), (56, -5), (71.4, -1), (72, .5), (96, .5), (104, -3)]
    p.sing('cell trumpets', 'trumpets', -13.5, [(b, d, m, v * .85) for b, d, m, v in cell], .10, 'hall', -11, players=2, melody=True, bite=-1, curve=R.STRICT, eq=SILK)
    p.sing('cell violins', 'violins', -14.5, cell, -.40, 'hall', -11, players=3, melody=True, bite=-1, curve=R.STRICT, eq=SILK)
    p.sing('cell horns', 'horns', -16.5, shifted(cell, -12), .30, 'hall', -10, players=2, melody=True, bite=-1, curve=R.STRICT)
    talk = [(b, .2, m if m >= 38 else m + 12, v) for b, d, m, v in deep]
    p.bows('left', 'cellos', -14.5, talk, -.45, 'room', -11, players=3, ring=.05)
    p.bows('right', 'violas', -17, shifted(talk, 12), .45, 'room', -11, players=3, ring=.05)
    p.bows('brass', 'trombones', -18, talk, .15, 'room', -12, players=2, ring=.05)
    p.bows('under', 'basses', -16, [(b, d, P.tone(m, 34), v) for b, d, m, v in talk], 0, 'room', -12, players=3, ring=.06, eq=[('ls', 85, 4)])
    p.track('hammers', -20.5, R.piano(1400, .08), 0, 'cabin', -16, loose=0)
    p.play('hammers', [(b, d, P.tone(m, 40), v * .85) for b, d, m, v in talk])
    low = notes('sub')
    p.bows('floor', 'basses', -15.5, [(b, d, P.tone(m, 33), v) for b, d, m, v in low], 0, 'room', -12, players=3, ring=.12, eq=[('ls', 85, 4)])
    p.bows('tuba', 'tuba', -18, [(b, d, P.tone(m, 40), v) for b, d, m, v in low], 0, 'room', -12, players=1, ring=.1)
    p.track('kettledrums', -17.5, O.kettles(), 0, 'room', -10, drum=True, loose=0)
    p.play('kettledrums', [(b, .4, P.tone(m, 43), .8) for b, d, m, _ in low])
    grid, here = notes('grid'), [(0, 4), (8, 0), (56, 4), (72, 0), (100, 4)]
    for i, (who, pan) in enumerate((('violins', -.6), ('violas', .6))):  # a dry tone from a machine stood here; plucked strings now
        p.track(f'grid {who}', -23, short(O.PLUCK[who], 2, .12), pan, 'room', -12, auto=here, loose=0, eq=[('hp', FLOOR[who]), ('hs', 4200, -6)])
        p.play(f'grid {who}', O.fit(who, [(b, d, m - 12 * i, v) for k, (b, d, m, v) in enumerate(grid) if k % 2 == i]))
    stab = notes('stab')
    p.bows('stab horns', 'horns', -18, stab, -.30, 'hall', -11, players=2, ring=.08)
    p.bows('stab trombones', 'trombones', -19, shifted([n for n in stab if n[2] <= 70], 0), .35, 'hall', -11, players=2, ring=.08, eq=SILK)
    for i, (ln, who) in enumerate(zip(lines('pad'), ('cellos', 'violas', 'violas', 'violins'))):
        p.track(f'pad {i}', -20.5, held(O.TREM[who], 2), (.3, .45, -.2, -.45)[i], 'hall', -9, loose=0, bend=STILL, eq=[('hp', FLOOR[who]), *SILK])
        p.parts(f'pad {i}', [O.fit(who, ln)])
    p.track('organ', -22, held('pedal', 1), 0, 'nave', -9, loose=0, bend=STILL)
    p.play('organ', [(b, d, P.tone(r, 33), .8) for b, d, r, *_ in p.harm if 224 <= b < 288])
    p.struck('foot', 'foot', -13, notes('kick'), 0, 'room', -14, length=.6, eq=[('ls', 75, 5)], loose=0)
    p.struck('snare', 'backbeat', -14, [(b, d, m, v * .85) for b, d, m, v in notes('snare')], .05, 'room', -11, length=.5, loose=0, eq=[('hs', 5500, -3)])
    p.struck('taps', 'low_tom', -27, [(b, d, m, v * .45) for b, d, m, v in notes('hats') if v >= .6], .3, 'cabin', -14, length=.14, loose=0, eq=[('lp', 1600)])
    # the throw: everybody slides up five octaves in six beats, one group hands the tone to the next, and it stops
    climb = (('basses', 0, 2.6, 34, 48), ('cellos', 1.0, 3.6, 41, 63), ('violas', 2.2, 4.8, 53, 77), ('violins', 3.4, 5.75, 65, 91), ('fiddle', 3.9, 5.75, 72, 93))
    for who, a, z, m0, m1 in climb:
        end = z > 5
        p.track(f'throw {who}', -15.5, P.gliding(who, 3 if who != 'fiddle' else 1), (0, .4, .2, -.4, -.1)[[c[0] for c in climb].index(who)], 'hall', -11, loose=0, bend=dict(attack=.6, release=.02 if end else .5, glide=(z - a) * p.sec, dip=0, swell=.8), eq=[('hp', FLOOR[who]), ('hs', 5000, -4)])
        p.parts(f'throw {who}', [[(bar * 4 + a, .1, m0, .7), (bar * 4 + a + .1, z - a - .1, m1, 1)] for bar in (30, 54, 94)])
    fall(p, notes('blow'), -11.5, -18)
    p.track('blow door', -13, R.door, 0, 'hall', -10, drum=True, loose=0)
    p.play('blow door', [(b, .5, 40, 1) for b, *_ in notes('blow')])
    crash(p, tuple((b, .85) for b in (8, 40, 72, 88)), ((8, 2, .7), (72, 2, .9)), -23)
    return p


# ================================================================ the new one
@piece
def boarding():
    """Boarding. Boots on a deck that is not yours. Three doors: at each one everything stops, somebody breathes, and the next corridor is louder. The tune is two steps and a crooked leap
    (E flat, D, up to G flat); a viola has it first, low and alone, and at the end the whole boarding party, one step higher than they started."""
    p = band('boarding', 'Boarding', 'Boots on a deck that is not yours. Three doors: at each one everything stops, somebody breathes, and the next corridor is louder.', 168, 64, 'E-flat minor, then F minor',
             [(0, 'Eb', 'harmonic'), (52, 'F', 'harmonic'), (60, 'Eb', 'harmonic')], True, target=-16.0)
    p.name = 'boarding-recorded'
    walk, tale = 'Ebm:16 | B:8 | Bb:8', 'Ebm:4 | Gb/Db:4 | B:4 | Abm:4 | Ebm/Bb:4 | B:4 | Abm:4 | Bb:4'
    up = 'Fm:4 | Ab/Eb:4 | Db:4 | Bbm:4 | Fm/C:4 | Db:4 | Bbm:4 | C:4'
    H0, H1, H2, H3 = p.harmony('Ebm:32', 0), p.harmony(walk, 8), p.harmony(tale, 16), p.harmony(tale, 24)
    H4, HD = p.harmony('Abm:8 | Ebm:8 | B:8 | Bb:8', 32), p.harmony('Bb:16', 40)
    H5, H6, H7 = p.harmony(tale, 44), p.harmony(up, 52), p.harmony('Ebm:16', 60)
    T = 'Eb5:1.5 D5:.5 Gb5:2 | F5:1.5 Eb5:.5 Bb4:2 | Gb5:1.5 F5:.5 Ab5:1 Gb5:1 | Eb5:3 r:1 | Eb5:1.5 D5:.5 Bb5:2 | Ab5:1.5 Gb5:.5 Eb5:2 | B4:1 Eb5:1 Ab5:2 | F5:1 D5:1 r:2'
    t2, t3, t5, t6 = tune(T, 16, .8), tune(T, 24, .95), tune(T, 44, 1), tune(T, 52, 1, 2)
    low = tune('Ab3:3 Bb3:1 | B3:2 Ab3:1 F3:1 | Gb3:3 F3:1 | Eb3:3 r:1 | Eb3:1.5 D3:.5 Gb3:2 | F3:1.5 Eb3:.5 B3:2 | Bb3:3 Ab3:1 | F3:2 D3:2', 32, .95)
    p.stops = [(7.55, 7.98), (23.55, 23.98), (39.8, 39.98), (43.75, 43.98)]
    p.shape = [(0, -6), (7.5, -4), (8, -3.5), (16, -2.5), (23.5, -1.5), (24, -.8), (32, -1), (39.7, 0), (40, -7), (43.7, -1), (44, 0), (52, .8), (60, .6), (61, -4), (64, -6)]
    fight = [*range(8, 40), *range(44, 60)]
    # the tune
    p.sing('viola', 'violas', -12, shifted(t2, -12), .10, 'hall', -9, players=1, melody=True, bite=-5, curve=CALM)
    p.sing('viola behind', 'cellos', -15, shifted(t2, -12), .30, 'hall', -9, players=2, melody=True, bite=-5, curve=CALM)
    p.sing('horns', 'horns', -12, shifted(t3 + t5 + t6, -12), -.25, 'hall', -9, players=4, melody=True, bite=-1, curve=FIRM)
    p.sing('trumpets', 'trumpets', -13.5, [(b, d, m, v * .87) for b, d, m, v in t5 + t6], .12, 'hall', -9, players=2, melody=True, bite=-2, curve=FIRM, eq=SILK)
    p.sing('violins', 'violins', -14, t3 + t5 + t6, -.50, 'hall', -9, players=4, melody=True, bite=-3, curve=FIRM, eq=SILK)
    p.sing('answer', 'trombones', -12.5, low, .25, 'hall', -10, players=3, soft=.1, melody=True, bite=-2, curve=FIRM)
    p.sing('answer horns', 'horns', -14.5, low, -.25, 'hall', -10, players=2, melody=True, bite=-3, curve=FIRM)
    # the corridor: low bows run in short steps and look around the corner on the last beat
    step = ((0, 0, 1), (.5, 0, .7), (1, 0, .85), (1.5, 1, .8), (2, 0, .95), (2.75, 0, .7), (3, 3, .85), (3.5, -1, .8))
    chase = [(c[0] + q + o, .22, near(c[2], 41) + k, v) for c in H1 + H2 + H3 + H4 + H5 + H6 for q in range(0, int(c[1]), 4) for o, k, v in step]
    chase = [(b, d, m if m >= 37 else m + 12, v) for b, d, m, v in chase]
    p.bows('chase', 'cellos', -14, chase, .40, 'room', -11, players=3, ring=.08)
    p.bows('chase brass', 'trombones', -18.5, [n for n in chase if n[0] >= 96], .45, 'room', -12, players=2, ring=.07)
    p.bows('chase low', 'basses', -15, shifted(chase, -12), .10, 'room', -12, players=3, ring=.10, eq=[('ls', 85, 4)])
    P.low(p, [(c[0] + q, 1.6, c[2], .9) for c in H1 + H2 + H3 + H4 + H5 + H6 for q in range(0, int(c[1]), 4)], db=-1)
    P.kettle(p, [(c[0], 1, c[2], 1) for c in H1 + H2 + H3 + H4 + H5 + H6] + [(172 + i / 2, .5, 46, .3 + .05 * i) for i in range(6)], -17)
    # behind the walls
    rows = voices(H3 + H4 + H5 + H6, 58, 76, 3, t3 + t5 + t6)
    turns(p, 'walls', run([c for c in H3 + H5 + H6], (0, 2, 1, 3, 2, 4, 3, 1), .25, 58, 79, (1, .5, .65, .5)), -20, ('violas', 'violins'), .7)
    p.carpet('shake', 'violas', -21.5, beside(voices(H2 + H4, 54, 70, 2, t2), t2), .35)
    p.carpet('shake high', 'violins', -24, voices(H4 + HD, 68, 82, 2), -.35, auto=[(32, -4), (39, 0), (40, 0), (43.7, 6), (44, -40)])
    men(p, rows, -20.5, [(24, -4), (32, 0), (44, 1), (60, 0)])
    p.bows('late', 'horns', -18, [(b + q + o, .3, m, .85) for ln in voices(H1 + H3, 55, 68, 2, t3) for b, d, m, _ in ln for q in range(0, int(d), 4) for o in (1.5, 3.5)], -.35, 'hall', -10, players=2, ring=.1)
    # drums: boots first, then four hands in a small room
    boots = [(4 * b + o, 1, 40, v) for b in (*range(0, 8), *range(60, 64)) for o, v in ((0, .8), (2, .6))]
    p.struck('boots', 'low_tom', -16, boots + [(b + .06, 1, 40, v * .7) for b, _, _, v in boots], 0, 'hall', -7, players=2, length=.7, eq=[('lp', 2200)])
    p.struck('boots deck', 'bones', -25, [(b + .03, 1, 60, v * .5) for b, _, _, v in boots], .2, 'hall', -6, length=.4, eq=[('lp', 3500)])
    for name, what, db, pan, bars, pat, m, room, wet, kw in (
            ('foot', 'foot', -12.5, 0, fight, ('X.....x...X.....', 'X..x......X..x..'), 36, 'room', -13, dict(length=.8, eq=[('ls', 75, 5)])),
            ('snare', 'backbeat', -13.5, .05, [b for b in fight if b % 8 != 7], '....X.......X...', 38, 'room', -9, dict(length=.7, eq=[('hs', 6000, -2)])),
            ('snare fill', 'backbeat', -14, .05, [b for b in fight if b % 8 == 7], '....X..x..x.X.xX', 38, 'room', -9, dict(length=.6, eq=[('hs', 6000, -2)])),
            ('taps', 'snare2', -25, .25, fight, ('..-.-..-.-....--', '..--...-.-.-..-.'), 38, 'room', -11, dict(length=.25)),
            ('sticks', 'snare3', -24, -.30, [*range(24, 40), *range(44, 60)], 'x.oox.oox.oox.oo', 38, 'room', -11, dict(length=.2, eq=[('hs', 6500, -3)])),
            ('hats', 'hat', -28, .3, [*range(16, 40), *range(44, 60)], 'x.o.x.o.x.o.x.oo', 60, 'room', -13, dict(length=.25, eq=[('hp', 400), ('hs', 9000, -3)]))):
        p.struck(name, what, db, [], pan, room, wet, **kw)
        p.steps(name, bars, pat, m, .9)
    p.struck('roll', 'snare2', -17, [(168 + i / 4, .2, 38, .18 + .5 * i / 28) for i in range(28)], 0, 'hall', -9, length=.35)
    p.struck('great', 'great', -14.5, [(4 * b, 1, 40, .95) for b in (8, 24, 32, 44, 48, 52, 56)] + [(160 + 2 * i, 1, 40, .55) for i in range(6)], 0, 'hall', -10, players=3, length=1.8, eq=[('lp', 1300), ('ls', 70, 4)])
    # the doors
    p.track('door', -10.5, R.door, 0, 'hall', -10, drum=True, loose=0)
    p.play('door', [(4 * b, .5, m, v) for b, m, v in ((8, 40, .85), (24, 41, .95), (40, 38, 1), (44, 42, 1))])
    # somebody breathes: a bowed high tone in the dark before the last door
    p.track('breath', -21, P.gliding('violins', 2), -.2, 'void', -4, loose=0, bend=dict(attack=2.0, release=.1, glide=4, dip=0, swell=.7), eq=[('hp', 200), ('hs', 4500, -5)])
    p.parts('breath', [[(160, 7, 70, .7), (167, 7.9, 74, .9)], [(160, 7, 65, .7), (167, 7.9, 70, .9)]])
    p.track('first breath', -20, held(O.TREM['violas'], 2), .3, 'nave', -5, loose=.01, bend=TIDE, eq=[('hp', 115), ('hs', 4000, -5)])
    p.parts('first breath', [[(0, 15, 63, .7), (15, 15, 66, .8)], [(8, 11, 58, .7), (19, 11, 62, .8)]])
    p.sing('hum', 'cellos', -17, [(4, 3, 51, .5), (7, 1, 50, .5), (8, 5, 54, .6), (20, 3, 51, .6), (23, 1, 50, .6), (24, 5, 58, .7)], -.1, 'nave', -7, players=1, bite=None, curve=CALM)
    space(p, H0 + HD + H7, -17)
    crash(p, ((8, .6), (24, .8), (32, .8), (44, 1), (52, .95)), ((8, 1.5, .6), (24, 1, .6), (44, 3, 1)), -23)
    return p


if __name__ == '__main__':
    R.PIECES.clear()
    R.PIECES.update(PIECES)
    R.main()
