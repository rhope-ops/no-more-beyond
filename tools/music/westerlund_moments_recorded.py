#!/usr/bin/env python3
"""Music for the moments of Westerlund that had none, played by recorded instruments only.

  python3 tools/music/westerlund_moments_recorded.py --bank SAMPLES --out DIR [--only port-berth-recorded]
  python3 tools/music/westerlund_moments_recorded.py --bank SAMPLES --score | --check

Every piece uses original melodies, CC0/public-domain VSCO 2 CE + VCSL recordings (never in this repo),
no thin high tones, no computer beeps, and carries an explicit TAGS entry naming when it plays.
"""
import westerlund_orchestra as O
import westerlund_players as P
import westerlund_quiet as Q
import westerlund_recorded as R
from westerlund_fights_recorded import BROAD, FIRM, crash, fall, men, turns
from westerlund_flight_recorded import CALM, STILL, TIDE, far, space
from westerlund_orchestra import FLOOR, SILK, Band, beside, held, shifted, short, slide
from westerlund_score import near, tune, voices

PIECES = {}
TAGS = {
    'port-berth-recorded':     {'moment': 'port',      'tags': ['port', 'shipyard', 'dock', 'refit'],            'when': 'Docked at a station, shipyard, or refit berth'},
    'ship-hub-recorded':       {'moment': 'hub',       'tags': ['hub', 'crew', 'quarters', 'bar'],               'when': 'Inside your ship hub, crew quarters, or Market Street bar'},
    'war-map-recorded':        {'moment': 'map',       'tags': ['war-map', 'planning', 'briefing', 'intel'],     'when': 'Strategic war map, mission briefing, and route planning'},
    'wreck-aftermath-recorded': {'moment': 'aftermath', 'tags': ['aftermath', 'salvage', 'wrecks', 'repairs'],   'when': 'Floating among wrecks after a fight, cutting modules and repairing'},
    'folder-chase-recorded':   {'moment': 'chase',     'tags': ['chase', 'retreat', 'folder-spool', 'ambush'],   'when': 'Pursuit or retreat while the folder spools up under fire'},
    'parley-hail-recorded':    {'moment': 'parley',    'tags': ['parley', 'hail', 'mercy', 'negotiation'],       'when': 'Enemy hails for mercy, pirate demand, or tense parley'},
    'defeat-adrift-recorded':  {'moment': 'defeat',    'tags': ['defeat', 'ship-lost', 'eject'],                 'when': 'Your ship breaks up or you eject after a lost fight'},
}


def moment(fn):
    PIECES[fn.__name__.replace('_', '-') + '-recorded'] = fn
    return fn


def band(name, title, idea, bpm, bars, key, scale, combat=False, beats=4, target=-18.5, air=2.0):
    R.shelf()
    P.shelf()
    p = Band(name, title + ', recorded', bpm, bars, key, scale, idea, combat, beats=beats, target=target, air=air)
    p.name = name + '-recorded'
    return p


@moment
def port_berth():
    """Drydock & Berth: steady, grounded station harbor music. Warm cellos and soft horns over plucked bass and calm piano chords."""
    p = band('port-berth', 'Drydock & Berth', 'Gantries turn overhead and welders work along the hull. Warm low strings, horn, and quiet grand piano.',
             74, 24, 'G Dorian', [(0, 'G', 'dorian')], target=-19.0)
    H = (p.harmony('Gm9:4 | C9:4 | Dm7:4 | Gm9:4 | Bbmaj7:4 | F6:4 | Dm7:4 | Gm9:4', 0) +
         p.harmony('Gm9:4 | Bbmaj7:4 | C9:4 | Dm7:4 | Bbmaj7:4 | F6:4 | C/E:4 | Dm7:4', 8) +
         p.harmony('Gm9:4 | C9:4 | Bbmaj7:4 | Dm7:4 | Gm9:8 | Gm9:8', 16))
    a = tune('G3:2 D4:1 C4:1 | A3:2 G3:2 | F3:1.5 A3:.5 D4:2 | C4:3 r:1 | Bb3:2 F4:1 D4:1 | C4:2 G3:2 | A3:3 C4:1 | G3:3 r:1', 2, .72)
    b = tune('D4:2 G4:1 E4:1 | F4:2 C4:2 | E4:1.5 C4:.5 A3:2 | D4:3 r:1 | F4:2 G4:1 D4:1 | C4:2 F4:2 | E4:2 C4:2 | D4:3 r:1', 10, .80)
    c = tune('G3:2 D4:1 C4:1 | Bb3:2 A3:2 | G3:4 | r:4', 18, .55)
    mel = a + b + c
    p.shape = [(0, -4), (2, -2), (10, 0), (16, .5), (18, -2), (22, -6), (24, -8)]
    p.sing('cello', 'cellos', -13.5, a + c, .12, 'hall', -8, players=2, melody=True, bite=None, curve=CALM)
    p.sing('horn', 'horns', -14.0, b, -.18, 'nave', -8, players=2, melody=True, bite=-5, curve=BROAD)
    p.sing('clarinet', 'clarinet', -18.0, [n for n in b if n[0] >= 56], .25, 'hall', -7, players=1, melody=True, bite=None, curve=CALM)
    p.track('grand', -19.5, P.grand(2100, 2.2, 0), -.15, 'hall', -8, loose=.010)
    for ln in beside(voices(H[:18], 48, 65, 3, mel), mel):
        p.play('grand', [(b0, min(d0, 3.6), m0, .52) for b0, d0, m0, _ in ln])
    p.track('plucked', -17.0, short(O.PLUCK['basses'], 2, 1.0), .05, 'room', -11, loose=.006, eq=[('hp', 34)])
    p.play('plucked', [(b0 + o, 1.5, near(r, 34), .75 if o == 0 else .48) for b0, d0, r, *_ in H[:20] for o in ((0, 2) if d0 >= 4 else (0,))])
    rows = beside(voices(H[4:20], 50, 68, 3, mel), mel)
    far(p, 'violas', 'violas', -21.5, rows[:2], .35, [(2, -6), (10, 0), (18, -4), (24, -10)], wet=-6, eq=[('hs', 3200, -5)])
    far(p, 'cellos bed', 'cellos', -21.0, rows[2:], -.35, [(2, -6), (10, 0), (18, -4), (24, -10)], wet=-6)
    space(p, H, -17.5)
    p.track('harp', -24.0, Q.harp(), .45, 'nave', -6, loose=.008)
    p.play('harp', [(b0 + 2, 2.2, near(r, 60), .45) for b0, d0, r, pcs, _ in H[8:18]])
    return p


@moment
def ship_hub():
    """Off Watch: intimate ship hub and Market Street bar music. Felt piano, clarinet, solo cello, light frame drum, and plucked bass."""
    p = band('ship-hub', 'Off Watch', 'Off shift in the hub and along Market Street. Solo cello, warm clarinet, felt grand piano, and a quiet frame drum.',
             82, 24, 'A Dorian', [(0, 'A', 'dorian')], target=-19.0)
    H = (p.harmony('Am9:4 | D9:4 | Gmaj7:4 | Em7:4 | Am9:4 | G6:4 | Dm9:4 | E7sus4:4', 0) +
         p.harmony('Am9:4 | Cmaj7:4 | D9:4 | Gmaj7:4 | Bm7:4 | Em7:4 | G6:4 | Em7:4', 8) +
         p.harmony('Am9:4 | D9:4 | Gmaj7:4 | Em7:4 | Am9:8 | Am9:8', 16))
    m1 = tune('E4:1.5 D4:.5 C4:1 A3:1 | B3:2.5 A3:1.5 | D4:1.5 E4:.5 G4:1 E4:1 | F#4:3 r:1 | E4:1.5 G4:.5 A4:1 E4:1 | D4:2 C4:2 | B3:2 A3:2 | B3:3 r:1', 2, .70)
    m2 = tune('A4:1.5 G4:.5 E4:1 D4:1 | E4:2.5 C4:1.5 | F#4:1.5 E4:.5 D4:1 C4:1 | G4:3 r:1 | F#4:2 E4:1 D4:1 | B3:2 E4:2 | D4:2 B3:2 | A3:3 r:1', 10, .76)
    m3 = tune('E4:2 D4:1 C4:1 | B3:2 A3:2 | A3:4 | r:4', 18, .52)
    mel = m1 + m2 + m3
    p.shape = [(0, -4), (2, -1.5), (10, 0), (16, 0), (18, -3), (22, -7), (24, -9)]
    p.sing('clarinet', 'clarinet', -14.0, m1 + m3, -.18, 'room', -8, players=1, melody=True, bite=None, curve=CALM, eq=[('hs', 3200, -4)])
    p.sing('cello', 'cellos', -13.5, shifted(m2, -12), .20, 'room', -8, players=1, melody=True, bite=None, curve=CALM)
    p.sing('viola', 'violas', -17.5, [n for n in m2 if n[0] >= 56], -.30, 'hall', -8, players=1, melody=True, bite=None, curve=CALM)
    p.track('grand', -18.5, P.grand(1950, 1.9, 0), .10, 'room', -9, loose=.012)
    for ln in beside(voices(H[:20], 48, 66, 3, mel), mel):
        p.play('grand', [(b0 + o, 1.6, m0, .55 if o == 0 else .38) for b0, d0, m0, _ in ln for o in ((0, 2.5) if d0 >= 4 else (0,))])
    p.track('vibes', -22.5, P.vibes(2800, 1.8), -.35, 'room', -7, loose=.008)
    p.play('vibes', [(b0 + 1.5, 1.8, near(r, 62), .45) for b0, d0, r, pcs, _ in H[4:18]])
    p.track('plucked', -16.0, short(O.PLUCK['basses'], 2, .9), 0, 'room', -12, loose=.006, eq=[('hp', 34), ('ls', 85, 3)])
    p.play('plucked', [(b0 + o, 1.2, near(r, 35), .78 if o == 0 else .52) for b0, d0, r, *_ in H[:20] for o in ((0, 2.5) if d0 >= 4 else (0,))])
    p.struck('frame', 'frame', -21.5, [(b0 * 4 + o, .5, 42, v) for b0 in range(4, 18) for o, v in ((0, .62), (1.5, .36), (2.5, .48))], .15, 'room', -9, length=.9, loose=.008)
    space(p, H, -19.5)
    return p


@moment
def war_map():
    """The Operational Chart: strategic map & turn planning. Disciplined plucked low pulse, muted horns, organ floor, and measured timpani."""
    p = band('war-map', 'The Operational Chart', 'Fleets moving across hexes while supply lines tighten. Disciplined plucked strings, muted horns, and quiet timpani.',
             92, 28, 'C minor', [(0, 'C', 'minor')], target=-18.5)
    H = (p.harmony('Cm:8 | Ab/C:8 | Fm/C:8 | Gsus4:4 G:4', 0) +
         p.harmony('Cm:8 | Eb/Bb:8 | Abmaj7:8 | G7sus4:8', 8) +
         p.harmony('Fm9:8 | Cm/Eb:8 | Bb:8 | Gsus4:4 G:4', 16) +
         p.harmony('Cm:16', 24))
    a = tune('C4:2 G4:1 F4:1 | Eb4:3 C4:1 | F4:2 C4:1 Ab4:1 | G4:3 r:1 | Eb4:2 Bb4:1 G4:1 | F4:3 Eb4:1 | D4:2 G4:1 F4:1 | C4:3 r:1', 4, .76)
    b = tune('C5:2 G4:1 Bb4:1 | Ab4:3 Eb4:1 | F4:2 Ab4:1 C5:1 | G4:3 r:1 | Bb4:2 F4:1 G4:1 | Eb4:3 C4:1 | D4:2 F4:1 D4:1 | C4:3 r:1', 16, .82)
    mel = a + b
    p.shape = [(0, -4), (4, -1.5), (12, 0), (16, .6), (23.5, 0), (24, -4), (28, -8)]
    pulse = [(b0 + k * .5, .4, near(r, 40) + (7 if k % 4 == 2 else 0), .76 if k % 4 == 0 else .46) for b0, d0, r, *_ in H[:12] for k in range(int(d0 * 2))]
    p.track('pulse cellos', -17.5, short(O.PLUCK['cellos'], 2, .5), -.30, 'hall', -10, loose=.003, eq=[('hp', 58)])
    p.play('pulse cellos', pulse)
    p.track('pulse basses', -16.5, short(O.PLUCK['basses'], 2, .7), .15, 'hall', -11, loose=.003, eq=[('hp', 34), ('ls', 85, 3)])
    p.play('pulse basses', [(b0, d0, m0 - 12, v0) for b0, d0, m0, v0 in pulse if round(b0 * 2) % 4 == 0])
    p.sing('muted horn', 'mutedhorn', -14.0, a, -.12, 'nave', -8, players=2, melody=True, bite=None, curve=FIRM)
    p.sing('horns', 'horns', -13.5, b, .15, 'nave', -8, players=3, melody=True, bite=-3, curve=BROAD)
    p.sing('bassoon', 'bassoon', -18.5, shifted(a, -12), .28, 'hall', -8, players=1, melody=True, bite=None, curve=CALM)
    rows = beside(voices(H[1:13], 50, 68, 3, mel), mel)
    far(p, 'violas', 'violas', -21.5, rows[:2], .40, [(4, -6), (12, 0), (20, 1), (24, -6), (28, -10)], wet=-7, eq=[('hs', 3200, -4)])
    far(p, 'pipes', 'soft_organ', -23.0, rows, 0, [(4, -8), (16, 0), (24, -8), (28, -12)], STILL, wet=-6, eq=[('lp', 2000)])
    space(p, H, -17.5)
    P.kettle(p, [(b0, 1, r, .68) for b0, d0, r, *_ in H[2:12]], -18.5)
    return p


@moment
def wreck_aftermath():
    """Cold Iron Drift: floating among broken hulls after battle, cutting parts while listening for approaching contacts."""
    p = band('wreck-aftermath', 'Cold Iron Drift', 'Drifting between broken hulls while crew cut modules free. Sparse dark strings, muted horn, bowed metal, and distant hull knocks.',
             56, 22, 'F minor', [(0, 'F', 'minor')], target=-19.5, air=2.5)
    H = p.harmony('Fm:8 | Db/F:8 | Bbm/F:8 | Fm:8 | Cm/G:8 | Dbmaj7:8 | Bbm7:8 | Fm:8 | Fm:16 | Fm:8', 0)
    m1 = tune('C4:3 Ab3:1 | Db4:2 C4:2 | Bb3:3 F3:1 | G3:3 r:1 | Ab3:2 C4:2 | Bb3:3 G3:1 | F3:4 | r:4', 2, .66)
    m2 = tune('F4:3 C4:1 | Db4:2 Bb3:2 | Ab3:3 C4:1 | G3:3 r:1 | Ab3:3 G3:1 | F3:4 | r:4', 12, .72)
    mel = m1 + m2
    p.shape = [(0, -4), (4, -1), (12, 0), (18, -3), (22, -8)]
    p.sing('viola', 'violas', -13.0, mel, .12, 'void', -5, players=1, melody=True, bite=None, curve=dict(CALM, attack=.30, release=1.4), eq=[('hs', 3000, -5)])
    p.sing('cello', 'cellos', -15.5, shifted(m2, -12), -.22, 'void', -5, players=1, melody=True, bite=None, curve=dict(CALM, attack=.35, release=1.6))
    p.sing('muted horn', 'mutedhorn', -19.0, [(b0, d0, m0, v0 * .7) for b0, d0, m0, v0 in m1 if d0 >= 3], -.35, 'void', -3, players=1, bite=None, curve=TIDE)
    rows = beside(voices(H[:8], 46, 65, 3, mel), mel)
    far(p, 'cellos bed', 'cellos', -21.0, rows[:1], .30, [(0, -6), (6, 0), (16, 0), (22, -10)], wet=-5)
    far(p, 'violas bed', 'violas', -22.0, rows[1:], -.35, [(0, -6), (6, 0), (16, 0), (22, -10)], wet=-5, eq=[('hs', 2800, -5)])
    far(p, 'bowed', 'bowed', -28.0, [rows[-1]], .25, [(4, -10), (12, -1), (18, -6), (22, -14)], STILL, wet=-3)
    space(p, H, -17.0)
    p.struck('knocks', 'great', -17.0, [(b0, 1.5, 34, v0) for b0, v0 in ((0, .48), (16, .42), (32, .52), (48, .56), (60, .62), (72, .45))], 0, 'void', -6, length=2.2, eq=[('lp', 650), ('ls', 70, 4)])
    p.struck('gong', 'gong', -24.5, [(0, 6, 48, .35), (48, 6, 48, .45)], .2, 'void', -4, length=7.0, eq=[('lp', 1400)])
    return p


@moment
def folder_chase():
    """Spooling Under Fire: running for a jump while the folder charges. Tight accelerating string engine, pounding low drums, and climbing brass."""
    p = band('folder-chase', 'Spooling Under Fire', 'Engines at full burn while the folder charges under pursuit. Relentless low bows, pounding drums, and rising brass.',
             158, 32, 'D Phrygian', [(0, 'D', 'phrygian')], combat=True, target=-16.0, air=2.5)
    H = (p.harmony('Dm:8 | Eb/D:8 | Dm:8 | C/D:8', 0) +
         p.harmony('Dm:8 | Bb:8 | Gm:8 | A5:8', 8) +
         p.harmony('Dm:8 | Eb:8 | C:8 | A5:8', 16) +
         p.harmony('Dm:8 | Bb:8 | Eb:8 | A5:4 Dm:4', 24))
    p.shape = [(0, -4), (4, -2), (8, -1), (16, 0), (24, .8), (30.5, 1.4), (32, -4)]
    ost = [(b0 + k * .5, .32, near(r, 40) + (0, 0, 1, 0, 0, 3, 1, 0)[k % 8], .92 if k % 4 == 0 else .64) for b0, d0, r, *_ in H for k in range(int(d0 * 2))]
    p.bows('motor cellos', 'cellos', -14.5, ost, .35, 'room', -11, players=3, ring=.08)
    p.bows('motor basses', 'basses', -15.0, shifted([n for n in ost if round(n[0] * 2) % 2 == 0], -12), .10, 'room', -12, players=3, ring=.10, eq=[('ls', 85, 4)])
    turns(p, 'motor high', shifted([n for n in ost if n[0] >= 32], 12), -19.0, ('violas', 'violins'), .60, ring=.07)
    call1 = tune('D4:1.5 A3:.5 F4:2 | D4:2 Eb4:2 | Bb3:1.5 D4:.5 G4:2 | C4:3 r:1 | D4:1.5 G4:.5 F4:2 | A3:2 Eb4:2 | G4:2 C4:2 | A3:3 r:1', 8, .92)
    call2 = tune('A4:1.5 D5:.5 Bb4:2 | A4:2 F4:2 | G4:1.5 Bb4:.5 Eb5:2 | A4:3 r:1 | D5:1.5 A4:.5 C5:2 | Bb4:2 G4:2 | Eb4:2 F4:2 | A4:3 r:1', 16, .98)
    p.sing('horns', 'horns', -12.0, call1 + call2, -.20, 'nave', -8, players=4, melody=True, bite=-2, curve=FIRM)
    p.sing('trombones', 'trombones', -15.5, shifted(call2, -12, .9), .30, 'hall', -9, players=2, soft=.1, bite=-3, curve=FIRM)
    p.sing('trumpets', 'trumpets', -16.5, [(b0, d0, m0, v0 * .84) for b0, d0, m0, v0 in call2 if b0 >= 80], .12, 'hall', -9, players=2, melody=True, bite=-4, curve=FIRM, eq=SILK)
    p.track('spool violas', -19.5, P.gliding('violas', 3), -.35, 'hall', -8, loose=0, bend=dict(attack=2.0, release=.2, glide=10.0, dip=0, swell=.7), eq=[('hp', 115), *SILK])
    p.parts('spool violas', [[(96, 1.0, 50, .7), (97, 29.0, 62, .95)]])
    p.track('spool cellos', -19.0, P.gliding('cellos', 3), .35, 'hall', -8, loose=0, bend=dict(attack=2.0, release=.2, glide=10.0, dip=0, swell=.7), eq=[('hp', 58)])
    p.parts('spool cellos', [[(96, 1.0, 38, .7), (97, 29.0, 50, .95)]])
    on = list(range(0, 32))
    p.struck('foot', 'foot', -12.5, [], 0, 'room', -13, length=.8, eq=[('ls', 75, 5)])
    p.steps('foot', on, ('X..x..X...x.....', 'X..x..X...x.x...'), 36, .92)
    p.struck('snare', 'backbeat', -14.0, [], .05, 'room', -10, length=.6, eq=[('hs', 6000, -3)])
    p.steps('snare', range(4, 32), '....X.......X...', 38, .86)
    p.struck('toms', 'low_tom', -17.0, [], -.30, 'hall', -10, players=2, length=.7)
    p.steps('toms', range(8, 32), '..o...o...o.x.x.', 42, .85)
    p.struck('great', 'great', -14.0, [(b0 * 4, 1, 38, .92) for b0 in (0, 8, 16, 24, 30)], 0, 'nave', -9, players=3, length=2.0, eq=[('lp', 1300), ('ls', 70, 4)])
    P.kettle(p, [(b0, .8, r, .85) for b0, d0, r, *_ in H], -16.5)
    crash(p, ((8, .75), (16, .85), (24, .95)), ((8, 2, .7), (24, 2, .9)), -23.5)
    return p


@moment
def parley_hail():
    """Open Channel: tense stand-off when a losing enemy hails for mercy or a faction demands tribute."""
    p = band('parley-hail', 'Open Channel', 'Weapons still hot while a voice comes across the open channel. Low horns, sustained organ pedal, and sparse bassoon and viola.',
             60, 20, 'E Phrygian', [(0, 'E', 'phrygian')], target=-19.0)
    H = p.harmony('Em:8 | F/E:8 | Em:8 | Dm/E:8 | Em:8 | F/E:8 | B5:8 | Em:8 | Em:16', 0)
    a = tune('E3:3 G3:1 | E3:4 | A3:2 G3:2 | E3:3 r:1 | B3:3 G3:1 | A3:2 F3:2 | E3:4 | r:4', 2, .72)
    b = tune('B3:3 D4:1 | B3:2 G3:2 | A3:3 G3:1 | E3:4', 12, .76)
    mel = a + b
    p.shape = [(0, -4), (4, -1), (12, 0), (16, -2), (20, -8)]
    p.sing('bassoon', 'bassoon', -14.5, a, -.18, 'nave', -7, players=1, melody=True, bite=None, curve=CALM)
    p.sing('horn', 'horns', -13.5, b, .15, 'nave', -7, players=2, melody=True, bite=-4, curve=BROAD)
    p.sing('viola', 'violas', -16.5, [(b0, d0, m0 + 12, v0 * .85) for b0, d0, m0, v0 in b], -.30, 'hall', -7, players=2, melody=True, bite=None, curve=CALM)
    rows = beside(voices(H[:8], 47, 64, 3, mel), mel)
    far(p, 'pipes', 'soft_organ', -21.5, rows, 0, [(0, -6), (4, 0), (14, 1), (18, -6), (20, -10)], STILL, wet=-6, eq=[('lp', 1800)])
    far(p, 'cellos', 'cellos', -20.5, rows[:2], .30, [(0, -6), (4, 0), (14, 1), (18, -6), (20, -10)], TIDE, wet=-6)
    space(p, H, -16.5)
    p.struck('heart', 'great', -17.5, [(b0 * 4, 1.5, 34, .52) for b0 in range(0, 18, 2)], 0, 'hall', -10, length=1.8, eq=[('lp', 550), ('ls', 70, 4)])
    return p


@moment
def defeat_adrift():
    """Hull Lost: brief, solemn, serious defeat cue when your ship breaks up or you eject."""
    p = band('defeat-adrift', 'Hull Lost', 'The lights go out across the bridge. A low gong, descending horns and trombones, and a solo cello fading into silence.',
             54, 6, 'D minor', [(0, 'D', 'minor')], target=-18.5, air=1.5)
    H = p.harmony('Dm:4 | Bb/D:4 | Gm/D:4 | A5:4 | Dm:8', 0)
    line = tune('A3:2 F3:2 | G3:2 D3:2 | F3:2 G3:2 | E3:3 r:1 | D3:4 | r:4', 0, .82)
    p.shape = [(0, 0), (2, 0), (4, -3), (6, -12)]
    p.sing('horns', 'horns', -13.0, line, -.15, 'nave', -7, players=3, melody=True, bite=-4, curve=BROAD)
    p.sing('trombones', 'trombones', -15.5, shifted(line, -12, .85), .25, 'nave', -7, players=2, soft=.15, bite=None, curve=BROAD)
    p.sing('cello', 'cellos', -14.5, line, .10, 'void', -5, players=1, melody=True, bite=None, curve=dict(CALM, attack=.20, release=1.8))
    rows = beside(voices(H, 45, 62, 3, line), line)
    far(p, 'violas', 'violas', -21.0, rows[1:], .30, [(0, -2), (3, 0), (5, -6), (6, -14)], wet=-5, eq=[('hs', 2800, -5)])
    space(p, H, -16.0)
    p.struck('gong', 'gong', -18.5, [(0, 6, 40, .72)], .15, 'void', -5, length=7.5, eq=[('lp', 1800)])
    p.struck('great', 'great', -14.0, [(0, 2, 34, .85), (16, 2, 34, .65)], 0, 'nave', -8, players=2, length=3.0, eq=[('lp', 900), ('ls', 70, 4)])
    return p


if __name__ == '__main__':
    R.PIECES.clear()
    R.PIECES.update(PIECES)
    R.main()
