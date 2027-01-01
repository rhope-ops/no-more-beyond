#!/usr/bin/env python3
"""Places and moments of the game, played by recorded players: the gate, hiding, exploration, the capital city. The notes come from the pieces themselves (westerlund_score.py).

  python3 tools/music/westerlund_places_recorded.py --bank SAMPLES --out DIR [--only scene-gate-recorded]     DIR/music/<piece>.mp3 and DIR/music.json

Order (the Maintainer, 2026-12-31): "i want it to be all with the new recorded instruments ... keep making the rest of the music". SAMPLES: see westerlund_players.py; never in
this repository.
"""
import westerlund_orchestra as O
import westerlund_players as P
import westerlund_quiet as Q
import westerlund_recorded as R
import westerlund_score as W
from westerlund_fights_recorded import fall
from westerlund_flight_recorded import CALM, STILL, TIDE, far, space
from westerlund_orchestra import FLOOR, SILK, beside, held, shifted, short
from westerlund_score import HIDE, five

PIECES = {}
P.DRUMS['claves'] = [tuple(f'Percussion/Claves1_Hit_v{v}_rr{r}_Sum' for r in (1, 2)) for v in (1, 2)]
# one long rise, handed from the lowest bows to the highest: who, start and end (s), steps of the scale at start and end
RISE = (('basses', 0, 9, -2, 5.5), ('cellos', 5, 14, 2.2, 9.7), ('violas', 11, 19.5, 7.2, 14.3), ('violins', 16.5, 24, 11.8, 18))


def piece(name):
    def keep(fn):
        PIECES[name + '-recorded'] = fn
        return fn
    return keep


# ================================================================ the gate
def bells(p, notes, db=-15.5):
    """Bells for a scale of five equal steps. A hand chime is almost one pure tone, so it fits a scale that no other bell fits; a gong stands under the lowest ones."""
    p.track('chimes', db, P.chimes(5200, 7.0), 0, 'void', -5, loose=0)
    p.play('chimes', notes('toll'))
    p.track('tubes', db - 5, P.tolls(4200, 7.0), .25, 'void', -4, loose=0)  # the edge of the stroke, which a chime does not have
    p.play('tubes', notes('toll'))
    p.track('chimes low', db - 4, P.chimes(3000, 8.0), -.25, 'void', -4, loose=0)
    p.play('chimes low', [(b, d, m - 12, v) for b, d, m, v in notes('toll') if m < 62])
    deep = {}
    for b, d, m, v in notes('toll'):
        if m < 53:
            deep[b] = max(v, deep.get(b, 0))
    p.struck('metal', 'gong', db - 8, [(b, 6, 60, .30 * v) for b, v in sorted(deep.items())], .2, 'void', -4, length=8, loose=0, eq=[('lp', 1600)])


def drone(p, a, z, db, steps=(-5, 0, 2, 4, 6)):
    """The hum of the thing: organ pipes that never breathe, on steps of its own scale, and two basses."""
    p.track('hum', db, held('soft_organ', 1), 0, 'void', -6, loose=0, bend=dict(attack=5, release=5, glide=.01, dip=0, swell=.1), eq=[('lp', 1500)])
    p.parts('hum', [[(b, min(20, z - b), five(k), .8 - .06 * i) for b in range(a, z, 20)] for i, k in enumerate(steps) if five(k) >= 33])
    p.track('hum low', db + 2, held('soft_pedal', 1), 0, 'void', -7, loose=0, bend=dict(attack=5, release=5, glide=.01, dip=0, swell=0), eq=[('lp', 500)])
    p.parts('hum low', [[(b, min(20, z - b), five(k), .8) for b in range(a, z, 20)] for k in (-5, 0)])
    p.track('hum bows', db - 1, held('basses', 2), .1, 'nave', -7, loose=.01, bend=dict(attack=4, release=5, glide=.01, dip=0, swell=.3), eq=[('hp', 34), ('lp', 1200)])
    p.play('hum bows', [(b, min(18, z - b), five(0), .8) for b in range(a, z, 20)])


def wakes(p, notes, o):
    """The gate opens: each bell wakes the next step, and what it wakes stays. Glass, bowed metal, pipes, violins."""
    slow = dict(attack=5, release=1.5, glide=.01, dip=0, swell=.5)
    for i in range(16):
        k, long = i + 10, 32 - i * 2
        who = ('soft_organ', 'bowed', 'violins', 'glass')[i % 4]
        m = five(k) if who != 'glass' or five(k) >= 66 else five(k + 5)
        p.track(f'wakes {i}', -27 - .25 * i, held(who, 1 if who != 'violins' else 2), (-.6 + .08 * i) * (-1) ** i, 'void', -4, loose=0, bend=dict(slow, attack=min(8, long * .6)), eq=[('hp', 150), ('hs', 4200, -5)])
        p.play(f'wakes {i}', [(o + i * 2, long, m, .8)])
    p.track('roots', -17, held('trombones', 2), .2, 'void', -6, loose=0, bend=dict(attack=20, release=2, glide=.01, dip=0, swell=.6), eq=[('hp', 60), ('hs', 2500, -5)])
    p.parts('roots', [[(o, 32, five(k), .8)] for k in (0, 3, 5)])
    fall(p, [n for n in notes('blow') if o <= n[0] < o + 32], -13)


def rises(p, o, n):
    """Tones that rise all the time and never arrive. No player can climb so far, so each hands the tone to the next; a new one starts every four seconds."""
    for who, a, z, k0, k1 in RISE:
        for lane in range(3):  # tones that sound together stand on tracks of their own
            t = f'{who} rise {lane}'
            p.track(t, -21.5, P.gliding(who, 2), (-.5, 0, .5)[lane], 'void', -5, loose=0, bend=dict(attack=(z - a) * .42, release=(z - a) * .42, glide=z - a - .5, dip=0, swell=.2), eq=[('hp', FLOOR[who]), ('hs', 4500, -4)])
            p.parts(t, [[(o + i + a, .25, five(k0), .8), (o + i + a + .25, (z - a) * .75, five(k1), .8)] for i in range(lane * 4, n, 12)])


def passage(p, notes, lines, o, n):
    rises(p, o, n)
    p.struck('great', 'great', -14, [x for x in notes('beat') if x[0] >= o], 0, 'void', -9, length=2.0, loose=0, eq=[('lp', 700), ('ls', 70, 4)])
    p.struck('skin', 'low_tom', -20, [(b, d, m, v * .7) for b, d, m, v in notes('beat') if b >= o], -.15, 'void', -7, length=1.4, loose=0, eq=[('lp', 1800)])
    slow = dict(attack=2.5, release=3, glide=1.2, dip=.05, swell=.4)
    for i, (who, pan) in enumerate((('horns', -.35), ('horns', .35), ('violas', .1))):
        p.track(f'people {i}', -21, P.gliding(who, 2), pan, 'void', -4, loose=0, bend=slow, eq=[('hp', FLOOR[who]), ('hs', 3000, -4)])
        p.parts(f'people {i}', [lines('people')[i]])
    p.track('people pipes', -24, P.gliding('soft_organ', 1), 0, 'void', -4, loose=0, bend=slow, eq=[('lp', 2400)])
    p.parts('people pipes', lines('people'))


def waking_drum(p, notes, z):
    p.struck('waking drum', 'great', -15, [x for x in notes('beat') if x[0] < z], 0, 'void', -9, length=2.0, loose=0, eq=[('lp', 700), ('ls', 70, 4)])


@piece('scene-gate')
def gate():
    """Four bells toll every 3, 4, 5 and 6 seconds. Once a minute they fall together, and that is when it opens. Idle (0:00), opening (1:00), passage (1:32)."""
    p, notes, lines, _ = R.song('scene-gate', 'Demiurge Gate', 'Four bells older than people count at four speeds. Once a minute they strike together, and then the gate opens.', air=4)
    p.shape = [(0, -3), (14.5, -3), (15, 0), (35, 0)]
    bells(p, notes)
    drone(p, 0, 60, -23.5)
    wakes(p, notes, 60)
    waking_drum(p, notes, 92)
    passage(p, notes, lines, 92, 48)
    return p


@piece('scene-gate-idle')
def gate_idle():
    p, notes, _, _ = R.song('scene-gate-idle', 'Demiurge Gate', 'Idle, a loop. Four bells at four speeds. Nobody is here.', target=-20, air=4)
    bells(p, notes)
    drone(p, 0, 60, -23)
    return p


@piece('scene-gate-opening')
def gate_opening():
    p, notes, _, _ = R.song('scene-gate-opening', 'Demiurge Gate', 'Opening, a loop. Each bell wakes the next.', air=4)
    bells(p, notes)
    wakes(p, notes, 0)
    waking_drum(p, notes, 32)
    return p


@piece('scene-gate-passage')
def gate_passage():
    p, notes, lines, _ = R.song('scene-gate-passage', 'Demiurge Gate', 'Passage, a loop. Inside. Everything rises and nothing arrives.', air=4)
    bells(p, notes, -17)
    passage(p, notes, lines, 0, 48)
    return p


# ================================================================ hiding
def hides(only=None):
    """Engines cold, lights off, a rock between you and them. Three layers with the same length and beat, made to be added: safe, near, seen."""
    title = dict(safe='Two chords that breathe, and you.', near='An engine goes past, and your heart.', seen='They turn toward you.')
    p, notes, lines, old = R.song('scene-hiding' + (f'-{only}' if only else ''), 'Hiding', f'{only.capitalize()}, a layer to add. {title[only]}' if only else
                                  'Engines cold, lights off, a rock between you and them. Two chords breathe in and out. Then something passes, stops, and turns toward you.', target=old_level(only), air=3, old=W.hiding('scene-hiding', only))
    tell = (lambda x: x) if only is None else (lambda x: None)
    if only in (None, 'safe'):
        calm = tell([(0, 2), (8, 0), (18, -6), (27.5, -8), (28, 3), (36, 2)])
        breath = dict(attack=2.0, release=2.8, glide=.02, dip=.05, swell=.5)
        rows = lines('breath')
        for i, (who, pan) in enumerate((('cellos', .25), ('mutedhorn', -.30), ('violas', .40), ('violins', -.40))):
            p.track(f'breath {i}', -21.5 - (i == 3) * 2, held(who, 2), pan, 'nave', -6, auto=calm, loose=.015, bend=breath, eq=[('hp', FLOOR[who]), ('hs', 2200, -7)])
            p.parts(f'breath {i}', [O.fit(who, rows[i])])
        p.track('breath pipes', -24, held('soft_organ', 1), 0, 'nave', -6, auto=calm, loose=0, bend=breath, eq=[('lp', 1300)])
        p.parts('breath pipes', rows)
        floor = [(0, 34, 25, .8), (36, 34, 25, .8), (72, 34, 25, .8), (108, 2.6, 25, .8), (112, 30, 25, .8)] if only is None else [(b, 34, 25, .8) for b in (0, 36, 72, 108)]
        p.track('floor', -19, held('soft_pedal', 1), 0, 'void', -9, auto=calm, loose=0, bend=dict(attack=3, release=4, glide=.01, dip=0, swell=0), eq=[('lp', 500)])
        p.play('floor', floor)
        p.track('keys', -15.5, P.grand(1900, 3.0), .1, 'nave', -5, melody=True, auto=calm, loose=.014)
        p.play('keys', notes('keys'))
        p.track('rock', -25, short(O.PLUCK['basses'], 1, .9), -.4, 'void', -2, auto=calm, loose=0, eq=[('hp', 34)])
        p.play('rock', notes('rock'))
    if only in (None, 'near'):
        near_ = tell([(0, -60), (7, -40), (9, -8), (14, 0), (26, 2), (27.5, 2), (28, -14), (32, -40), (36, -60)])
        # it comes near, passes, and drops in pitch as it leaves: low bows, trombones and a wooden tube
        by = dict(attack=13, release=12, glide=22, dip=0, swell=.2)
        for who, up, db, pan in (('basses', 0, -18, -.3), ('basses', .18, -19, .3), ('trombones', 12, -23, .2), ('cellos', 12.2, -22, -.2), ('soft_pedal', 0, -20, 0)):
            t = f'engine {who} {up}'
            p.track(t, db, P.gliding(who, 2), pan, 'hall', -9, auto=near_, loose=0, bend=by, eq=[('hp', 30), ('lp', 1300)])
            p.parts(t, [[(i * 36 + 4, 5, 33.2 + up, .8), (i * 36 + 9, 25, 31.4 + up, .8)] for i in range(4)])
        p.track('tube', -22, P.breather(), 0, 'hall', -8, auto=near_, loose=0, eq=[('hp', 32), ('lp', 900)])
        p.play('tube', [(i * 36 + 13 + 4 * k, 4.2, 33 - .4 * k, .5) for i in range(4) for k in range(3)])
        p.struck('heart', 'great', -15.5, notes('heart'), 0, 'room', -14, length=.7, auto=near_, loose=0, eq=[('lp', 380), ('ls', 70, 4)])
        p.track('low', -20, held('basses', 2), 0, 'nave', -11, auto=near_, loose=.01, bend=dict(attack=1, release=1.5, glide=.02, dip=0, swell=.1), eq=[('hp', 34), ('lp', 900)])
        p.play('low', O.fit('basses', notes('low')))
    if only in (None, 'seen'):
        seen = tell([(0, -60), (15, -60), (16.2, -3), (17.5, 0), (24, 1.5), (27.6, 4.5), (28, -60), (36, -60)])
        # Busted! Sudden gut-drop low-brass + gong + great-drum shock stabs every 16 beats
        stabs = [(b, 1.2, 37, .96) for b in range(0, 144, 16)]
        p.struck('busted drum', 'great', -11.5, stabs, 0, 'hall', -10, players=3, length=2.4, auto=seen, loose=0, eq=[('lp', 1000), ('ls', 70, 5)])
        p.struck('busted door', 'tenors', -15.0, [(b, .8, 40, .92) for b in range(0, 144, 16)], -.15, 'hall', -9, players=3, length=1.2, auto=seen, loose=0)
        p.struck('busted gong', 'gong', -18.5, [(b, 4.0, 42, .85) for b in range(0, 144, 32)], .20, 'void', -6, length=6.5, auto=seen, loose=0, eq=[('lp', 1800)])
        # Urgent double-time panic heartbeat + tight dry lock-on percussion (no beeps)
        panic = [(b + o, .4, m, v) for b in range(0, 144, 2) for o, m, v in ((0, 38, .92), (.35, 35, .68), (1.0, 38, .85), (1.35, 35, .62))]
        p.struck('panic heart', 'great', -13.0, panic, 0, 'room', -13, length=.55, auto=seen, loose=0, eq=[('lp', 420), ('ls', 70, 5)])
        p.struck('lock rim', 'snare3', -20.0, [(b + o, .15, 52, v) for b in range(0, 144, 4) for o, v in ((0, .82), (.75, .58), (1.5, .75), (2.25, .62), (3.0, .88), (3.5, .72))], .25, 'room', -11, length=.22, auto=seen, loose=0, eq=[('lp', 2800)])
        # Terrifying dissonant minor-2nd bowed cluster that tightens upward like a searchlight lock
        tight = dict(attack=.55, release=.45, glide=3.5, dip=0, swell=.75)
        for i, (who, m0, m1, pan) in enumerate((('cellos', 49, 55, .35), ('violas', 56, 63, -.35), ('violas', 57, 64, .45), ('violins', 68, 74, -.45))):
            t = f'vise {i}'
            p.track(t, -18.5 - (who == 'violins') * 2.5, P.gliding(who, 3), pan, 'hall', -7, auto=seen, loose=0, bend=tight, eq=[('hp', FLOOR[who]), *SILK])
            p.parts(t, [[(b, 2.0, m0, .75), (b + 2.0, 13.5, m1, .95)] for b in range(0, 144, 16)])
        p.track('vise shakes', -20.5, held(O.TREM['violas'], 2), .30, 'hall', -7, auto=seen, loose=.008, bend=tight, eq=[('hp', 115), *SILK])
        p.parts('vise shakes', [[(b, 15.2, 61, .85) for b in range(0, 144, 16)], [(b, 15.2, 62, .85) for b in range(0, 144, 16)]])
        # Aggressive low-brass alarm swells (tuba + trombones + horns leaning into minor 2nd)
        alarm = dict(attack=.35, release=.6, glide=.04, dip=0, swell=.85)
        hits = [(b + o, d, m, v) for b in range(0, 144, 16) for o, d, m, v in ((0, 3.2, 37, .95), (4.0, 3.5, 38, .98), (8.0, 3.2, 37, .95), (11.5, 3.8, 38, 1.0))]
        p.sing('alarm tuba', 'tuba', -15.5, hits, 0, 'nave', -8, players=1, bite=-1, auto=seen, curve=alarm)
        p.sing('alarm bones', 'trombones', -15.0, shifted(hits, 12, .88), .28, 'nave', -8, players=2, soft=.12, bite=-1, auto=seen, curve=alarm, eq=SILK)
        p.sing('alarm horns', 'horns', -14.5, shifted(hits, 12, .92), -.28, 'nave', -8, players=3, bite=-1, auto=seen, curve=alarm)
        p.bows('alarm cellos', 'cellos', -15.5, [(b + k * .5, .28, 37 + (k % 4 == 3), .9 if k % 2 == 0 else .68) for b in range(0, 144, 4) for k in range(8)], -.20, 'room', -11, players=3, ring=.08, auto=seen)
    return p


def old_level(only):
    return {None: -16, 'safe': -21, 'near': -20, 'seen': -18}[only]


for _k in (None, *HIDE):
    PIECES['scene-hiding' + (f'-{_k}' if _k else '') + '-recorded'] = lambda k=_k: hides(k)


# ================================================================ exploration
@piece('exploration')
def exploration():
    """You call into the dark and your own echo comes back from far away. After the warm middle you call again, and the echo has one wrong note. The next one starts before you have
    finished."""
    p, notes, lines, old = R.song('exploration', 'Exploration', 'You call into the dark and only your echo answers. Later you call again, and the echo has one wrong note.', target=-17)
    bow = dict(attack=.16, release=.9, glide=.04, dip=.2, swell=.45)
    call, echo, mid = notes('call'), notes('echo'), notes('violins')
    p.track('call', -12.5, held('cellos', 1), .05, 'hall', -9, melody=True, loose=.01, bend=bow, eq=[('hp', 80), ('hs', 4200, -4)])
    p.play('call', [n for n in call if n[2] <= 72])
    p.track('call high', -13.5, held('violas', 1), .08, 'hall', -9, melody=True, loose=.01, bend=bow, eq=[('hp', 115), ('hs', 4200, -4)])
    p.play('call high', call)
    p.track('echo', -17.5, held('cellos', 1), -.3, 'void', 1, melody=True, loose=.02, bend=bow, eq=[('hp', 240), ('lp', 2600)])
    p.play('echo', [n for n in echo if n[2] <= 72])
    p.track('echo horn', -21, held('mutedhorn', 1), -.45, 'void', 1, melody=True, loose=.02, bend=bow, eq=[('hp', 200), ('lp', 2200)])
    p.play('echo horn', echo)
    p.sing('violins', 'violins', -11, mid, -.30, 'hall', -8, players=3, melody=True, bite=None, curve=dict(attack=.2, release=1.0, glide=.02, dip=.08, swell=.35), eq=SILK)
    p.sing('clarinet', 'clarinet', -17.5, O.fit('clarinet', shifted(mid, -12)), .30, 'hall', -8, players=1, melody=True, bite=None, curve=CALM)
    here = [(4, -8), (12, -4), (20, 1), (27, 1), (29, -5), (34, -10)]
    rows = lines('strings')
    for i, (who, pan) in enumerate((('cellos', .25), ('cellos', .10), ('violas', .45), ('violas', .35))):
        p.track(f'strings {i}', -23.5, held(who, 2), pan, 'hall', -6, auto=here, loose=.015, bend=TIDE, eq=[('hp', FLOOR[who]), ('hs', 3000, -6)])
        p.parts(f'strings {i}', [O.fit(who, rows[i])])
    p.track('basses', -19, held('basses', 2), .1, 'hall', -9, auto=[(8, -4), (20, 1), (28, -2)], loose=.01, bend=TIDE, eq=[('hp', 34)])
    p.play('basses', O.fit('basses', notes('basses')))
    hull = [(0, 1), (8, -3), (20, -8), (28, -3), (33, 2), (40, 1)]
    p.track('hull', -17, held('soft_pedal', 1), 0, 'void', -9, auto=hull, loose=0, bend=dict(attack=3, release=4, glide=.01, dip=0, swell=0), eq=[('lp', 500)])
    p.play('hull', [(b, d, 33, v) for b, d, m, v in notes('hull')])
    p.track('tube', -24, P.breather(), .1, 'void', -6, auto=hull, loose=0, eq=[('hp', 32), ('lp', 700)])
    p.play('tube', [(b, 5, 33, .6) for b in (2, 10, 114, 126, 135, 146)])
    p.track('stars', -28, held('bowed', 1), .2, 'void', -2, loose=.02, bend=dict(attack=.6, release=3, glide=.01, dip=0, swell=.3))
    p.play('stars', notes('stars'))
    p.track('harp', -25, Q.harp(), -.30, 'hall', -7, (.75, -9), auto=[(8, -8), (14, 0), (28, 0), (31, -20)], loose=.006)
    p.play('harp', notes('arp'))
    fall(p, notes('dark'), -15)
    return p


# ================================================================ the capital city
@piece('scene-capital')
def capital():
    """The lift goes up. The key climbs by a step at each stop, and the figures of the city start one after another; then the doors open on the widest tune of the score."""
    p, notes, lines, _ = R.song('scene-capital', 'Capital City', 'The lift goes up through a city of ten million people. At each stop there is more light. Then the doors open.', air=2.5)
    p.shape = [(0, -4), (8, -3), (16, -2), (23.9, -.5), (24, 0), (48, 0), (50, -2), (60, -4)]
    tune = notes('violins')
    wide = dict(attack=.10, release=.5, glide=.02, dip=.08, swell=.3)
    p.sing('violins', 'violins', -10, tune, -.40, 'nave', -9, players=4, melody=True, bite=-6, curve=wide, eq=SILK)
    p.sing('violas', 'violas', -16, shifted([n for n in tune if n[0] >= 128], -12), .35, 'nave', -9, players=2, melody=True, bite=None, curve=wide)
    p.sing('horns', 'horns', -13.5, notes('horns'), -.15, 'nave', -8, players=4, melody=True, bite=-3, curve=wide)
    p.sing('trumpets', 'trumpets', -18.5, [(b, d, m, v * .8) for b, d, m, v in tune if b >= 160], .15, 'nave', -9, players=2, melody=True, bite=-4, curve=wide, eq=SILK)
    p.track('grand', -14.5, P.grand(3600, 2.0, 1), 0, 'hall', -8, melody=True, loose=.012)
    p.play('grand', notes('piano'))
    city = notes('city')
    here = [(0, 0), (24, -3), (48, 0), (56, 0)]
    p.track('city harp', -18.5, Q.harp(), -.35, 'hall', -9, auto=here, loose=.005)
    p.play('city harp', [n for i, n in enumerate(city) if i % 2 == 0])
    p.track('city vibraphone', -21, P.vibes(4200, .9), .35, 'hall', -9, auto=here, loose=.005)
    p.play('city vibraphone', [n for i, n in enumerate(city) if i % 2])
    trams, grow = notes('trams'), [(8, -7), (16, 0), (24, 1), (48, -2), (56, -12)]
    for who, k, pan in (('violins', 0, -.45), ('violas', 1, .45)):
        p.track(f'trams {who}', -23.5, short(O.PLUCK[who], 2, .25), pan, 'hall', -9, auto=grow, loose=.004, eq=[('hp', FLOOR[who]), ('hs', 5000, -4)])
        p.play(f'trams {who}', O.fit(who, [n for i, n in enumerate(trams) if i % 2 == k]))
    rows, lift = lines('strings'), [(0, -14), (4, -8), (16, -2), (24, 1), (48, -1), (56, -8)]
    far(p, 'cellos', 'cellos', -20, rows[:2], .25, lift, wet=-7)
    far(p, 'violas held', 'violas', -21, rows[2:], .40, lift, wet=-7, eq=[('hs', 4000, -3)])
    sang, light = lines('choir'), [(0, -20), (16, -6), (23, 1), (32, 1), (48, -4), (58, -12)]
    far(p, 'pipes', 'soft_organ', -21, sang, 0, light, STILL, wet=-6)
    far(p, 'flutes', 'flute', -24, [beside(sang, tune)[-1]], -.20, light, wet=-6)
    p.sing('open horns', 'trombones', -20.5, [n for ln in sang[:1] for n in ln if n[0] >= 92], .25, 'nave', -8, players=2, bite=None, auto=light, curve=TIDE)
    low = notes('basses')
    p.sing('basses', 'basses', -15.5, low, .10, 'hall', -10, players=3, bite=None, curve=dict(attack=.3, release=1.0, glide=.02, dip=.05, swell=.15), auto=[(0, -4), (16, -2), (24, 1), (48, -2)], eq=[('ls', 85, 3)])
    p.track('pedal', -20, held('soft_pedal', 1), 0, 'nave', -8, loose=0, bend=STILL, auto=[(0, -4), (16, -2), (24, 2), (48, -2)])
    p.play('pedal', [(b, d, P.tone(m, 30), v) for b, d, m, v in low])
    p.sing('tuba', 'tuba', -20, [(b, d, P.tone(m, 40), v) for b, d, m, v in low if 96 <= b < 192], 0, 'hall', -10, players=1, bite=None)
    drums = notes('drum')
    p.struck('great', 'great', -16, drums, 0, 'nave', -9, players=2, length=1.8, loose=.002, eq=[('ls', 70, 3)])
    P.kettle(p, [(b, 1, near_root(p, b), v) for b, d, m, v in drums if b % 4 == 0 and b >= 96], -18)
    p.track('bell', -21, P.tolls(3600, 6.0), .2, 'nave', -5, loose=0)
    p.play('bell', notes('bell'))
    p.track('bell high', -27, P.chimes(5000, 4.0), -.2, 'void', -4, loose=0)
    p.play('bell high', shifted(notes('bell'), 12))
    p.struck('cymbals', 'cymbals', -23, [(96, 1, 60, .85), (160, 1, 60, .8)], -.25, 'nave', -8, length=3.5)
    p.track('cymbal roll', -24, O.swell('Percussion/susCymb1-cresc-Long_v1'), .2, 'hall', -9, drum=True, loose=0, eq=[('hs', 6000, -4)])
    p.play('cymbal roll', [(88, 8, 60, .9), (152, 8, 60, .7)])
    p.struck('fall', 'great', -16, [(96, 1, 40, .9), (160, 1, 40, .8)], 0, 'nave', -9, players=3, length=3.0, loose=0, eq=[('lp', 700), ('ls', 65, 4)])
    return p


def near_root(p, b):
    return next((r for a, d, r, *_ in p.harm if a <= b < a + d), 43)


if __name__ == '__main__':
    R.PIECES.clear()
    R.PIECES.update(PIECES)
    R.main()
