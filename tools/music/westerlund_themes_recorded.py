#!/usr/bin/env python3
"""The themes of the factions, played by recorded players. The notes come from the themes themselves (westerlund_score.py, westerlund_themes.py).

  python3 tools/music/westerlund_themes_recorded.py --bank SAMPLES --out DIR [--only theme-navy-recorded]     DIR/music/<piece>.mp3 and DIR/music.json

Order (the Maintainer, 2026-12-31): "i want it to be all with the new recorded instruments. remake the ones that arent". ASI and the Golden Federation are in
westerlund_recorded.py. SAMPLES: see westerlund_players.py; never in this repository.
"""
import westerlund_orchestra as O
import westerlund_players as P
import westerlund_quiet as Q
import westerlund_recorded as R
import westerlund_score as W
from westerlund_fights_recorded import BROAD, FIRM, crash, fall, men, turns
from westerlund_flight_recorded import CALM, STILL, TIDE, far, space
from westerlund_orchestra import FLOOR, SILK, beside, held, shifted, short, slide
from westerlund_score import near, voices

PIECES = {}


def theme(fn):
    PIECES[fn.__name__.replace('_', '-') + '-recorded'] = fn
    return fn


def within(notes, a, z, bar=4):
    return [n for n in notes if a * bar <= n[0] < z * bar]


@theme
def theme_navy():
    """A kind, calm signal from ships that nobody can see: a soft grand piano over pipes and far strings, with a plucked count of seven under it. For sixteen bars the hull opens and the
    same count is there with the whole fleet behind it. Then the calm returns as if nothing had happened."""
    p, notes, lines, old = R.song('theme-navy', 'Jovian Systems Navy', 'A kind, calm signal from ships you cannot see. For a few seconds you learn what the calm was hiding. Then it is calm again.', target=-17.0)
    p.name = 'theme-navy-recorded'
    calm, storm, count = notes('glass'), notes('blade'), notes('count')
    p.shape = [(0, 0), (20, 0), (23.7, 1), (24, 0), (39.9, 1), (40, 0), (56, 0)]
    p.track('piano', -14.5, P.grand(3400, 2.6, 1), .05, 'nave', -7, melody=True, loose=.012)
    p.play('piano', calm)
    here = [(4, -8), (12, 0), (20, -4), (24, -6), (39.9, -6), (40, -2), (52, -10), (56, -12)]
    sang = lines('oo')
    far(p, 'pipes', 'soft_organ', -22, sang, 0, here, STILL, eq=[('lp', 2600)])
    far(p, 'violas', 'violas', -22, sang[:2], .35, here, eq=[('hs', 3500, -4)])
    far(p, 'violins', 'violins', -23.5, sang[2:], -.40, here, eq=[('hs', 3500, -5)])
    far(p, 'glass', 'glass', -30, [shifted(ln, 12) for ln in sang[1:2]], .15, here, STILL)
    quiet, loud = [n for n in count if not 96 <= n[0] < 160], within(count, 24, 40)
    p.track('count', -25, short(O.PLUCK['violins'], 2, .25), .40, 'hall', -9, (.75, -11), loose=.002, eq=[('hp', 170), ('hs', 5000, -5)], auto=[(0, 0), (20, 1), (23.9, 5), (24, 0), (40, 0), (56, -2)])
    p.play('count', O.fit('violins', quiet))
    p.track('count harp', -25, Q.harp(), -.35, 'hall', -9, (.75, -11), loose=.002, auto=[(0, 0), (20, 1), (23.9, 5), (24, 0), (56, -2)])
    p.play('count harp', [n for i, n in enumerate(quiet) if i % 7 in (0, 3, 5)])
    turns(p, 'run', [(b, d, m, min(1, v * 1.1)) for b, d, m, v in loud], -17.5)
    # the hull opens
    p.sing('horns', 'horns', -12, shifted(storm, -12), -.20, 'nave', -8, players=4, melody=True, bite=-1, curve=FIRM)
    p.sing('trumpets', 'trumpets', -14.5, [(b, d, m, v * .88) for b, d, m, v in storm], .15, 'nave', -9, players=2, melody=True, bite=-3, curve=FIRM, eq=SILK)
    p.sing('violins storm', 'violins', -16, storm, -.50, 'hall', -9, players=3, melody=True, bite=-4, curve=FIRM, eq=SILK)
    reese = notes('reese')
    p.sing('low bows', 'cellos', -15.5, reese, .35, 'room', -10, players=3, bite=1.5, curve=FIRM)
    p.bows('low bows two', 'basses', -15.5, shifted(reese, -12), .10, 'room', -11, players=3, ring=.12, eq=[('ls', 85, 4)])
    p.bows('low brass', 'trombones', -18, reese, .45, 'hall', -12, players=2, ring=.10)
    stab = notes('stab')
    p.bows('blows', 'trombones', -18, [n for n in stab if n[2] <= 69], .30, 'hall', -9, players=2, ring=.12)
    p.bows('blows high', 'horns', -18, stab, -.40, 'hall', -9, players=2, ring=.12)
    low = notes('low')
    P.low(p, within(low, 24, 40))
    P.kettle(p, [n for n in within(low, 24, 40) if n[0] % 4 == 0], -16)
    p.track('floor', -21, held('soft_pedal', 1), 0, 'nave', -8, loose=0, bend=STILL, auto=[(0, -4), (24, 0), (40, 0), (41, -4)])
    p.play('floor', [(b, d, P.tone(m, 30), v) for b, d, m, v in low])
    P.kit(p, notes, 0, -29)
    p.track('door', -11, R.door, 0, 'hall', -12, drum=True, loose=0)
    p.play('door', [(96, .5, 38, 1), (128, .5, 40, .8)])
    fall(p, [n for n in notes('drop') if n[0] < 150], -14)
    crash(p, ((24, .95), (32, .8)), ((24, 1.5, .9),), -23)
    return p


@theme
def theme_corporation():
    """No More Beyond: elite human faction with peerless technology. Architectural, sovereign, and disciplined. Opens on F#3-C#4-D#4 (matching the new NMB victory call), with
    broad horns and low brass over crisp string ostinati, organ pedal, and a restrained glass/vibraphone harmonic halo. Zero thin high tones, zero computer beeps."""
    R.shelf()
    P.shelf()
    p = O.Band('theme-corporation', 'No More Beyond, recorded', 88, 48, 'D-sharp minor to F-sharp major', [(0, 'D#', 'minor'), (24, 'F#', 'dorian'), (36, 'F#', 'major')],
               'Peerless engineering, cold confidence, and architectural weight. Broad sovereign brass over disciplined strings, organ, and restrained glass light.', False, target=-16.5, air=2.0)
    p.name = 'theme-corporation-recorded'
    H0 = p.harmony('D#m9:8 | Bmaj7:8 | C#sus4:4 C#:4 | D#m9:8', 0)
    H1 = p.harmony('D#m9:8 | Bmaj7:8 | G#m9:8 | A#m7:4 C#:4', 8)
    H2 = p.harmony('D#m9:8 | F#/A#:8 | Bmaj7:8 | C#sus4:4 C#:4', 16)
    H3 = p.harmony('F#maj7:8 | C#/F:8 | D#m9:8 | Bmaj7:8', 24)
    H4 = p.harmony('G#m9:8 | D#m9/F#:8 | Bmaj7:8 | C#sus4:4 C#:4', 32)
    H5 = p.harmony('F#add9:8 | Bmaj7:8 | F#add9:16', 40)
    H = H0 + H1 + H2 + H3 + H4 + H5
    # Opens on F#3-C#4-D#4 (the exact 3-note call of victory-nmb), 100% original melody
    call_a = W.tune('F#3:1.5 C#4:1 D#4:1.5 | A#3:3 F#4:1 | D#4:2 C#4:2 | A#3:3 r:1 | B3:1.5 F#4:1 D#4:1.5 | G#4:3 C#4:1 | F#4:2 D#4:2 | A#3:3 r:1', 8, .85)
    call_b = W.tune('F#4:1.5 C#5:1 D#5:1.5 | B4:3 G#4:1 | A#4:2 F#4:2 | C#5:3 r:1 | D#5:1.5 B4:1 A#4:1.5 | F#4:3 G#4:1 | B4:2 A#4:2 | F#4:3 r:1', 24, .95)
    call_c = W.tune('F#4:2 C#5:2 | D#5:3 B4:1 | A#4:2 F#4:2 | F#4:4 | r:4', 40, .75)
    mel = call_a + call_b + call_c
    p.shape = [(0, -4), (8, -2), (16, -1), (24, .5), (32, 1.2), (40, .5), (44, -3), (48, -6)]
    # Sovereign brass & strings melody
    p.sing('horns', 'horns', -11.5, call_a + call_b + call_c, -.18, 'nave', -8, players=4, melody=True, bite=-2, curve=BROAD)
    p.sing('trombones lead', 'trombones', -15.5, shifted(call_b, -12, .88), .28, 'nave', -9, players=2, soft=.12, bite=-3, curve=BROAD, eq=SILK)
    p.sing('trumpets', 'trumpets', -16.5, [(b, d, m, v * .84) for b, d, m, v in call_b if b >= 112], .12, 'nave', -9, players=2, melody=True, bite=-4, curve=BROAD, eq=SILK)
    p.sing('violins', 'violins', -15.0, call_b + call_c, -.42, 'hall', -8, players=3, melody=True, bite=-5, curve=BROAD, eq=SILK)
    p.sing('cello counter', 'cellos', -15.5, shifted(call_a, -12, .9), .25, 'hall', -8, players=2, melody=True, bite=None, curve=CALM)
    # Disciplined 8th-note architectural pulse in cellos/violas (bars 4-40)
    grid = [(b + k * .5, .36, near(r, 42) + (0, 7, 12, 7, 0, 7, 10, 7)[k % 8], .85 if k % 4 == 0 else .52) for b, d, r, *_ in H0[2:] + H1 + H2 + H3 + H4 for k in range(int(d * 2))]
    p.bows('pulse cellos', 'cellos', -16.5, [(b, d, m if m >= 38 else m + 12, v) for b, d, m, v in grid], .35, 'room', -10, players=3, ring=.10)
    p.bows('pulse violas', 'violas', -20.5, [(b, d, m + 12, v * .8) for b, d, m, v in grid if b >= 64], -.40, 'room', -10, players=2, ring=.08, eq=[('lp', 3000)])
    # Architectural organ + warm strings + restrained bowed vibraphone/glass halo
    rows = beside(voices(H, 48, 69, 4, mel), mel)
    here = [(0, -6), (8, -2), (16, 0), (24, 1.5), (36, 1), (42, -4), (48, -10)]
    far(p, 'pipes', 'soft_organ', -20.5, rows, 0, here, STILL, wet=-6, eq=[('lp', 2400)])
    far(p, 'organ full', 'organ', -24.0, rows[:3], 0, [(0, -30), (23, -12), (24, 0), (38, 1), (42, -14), (48, -20)], STILL, wet=-6, eq=[('lp', 3200)])
    far(p, 'violas pad', 'violas', -21.0, rows[1:3], .35, here, wet=-7, eq=[('hs', 3200, -4)])
    far(p, 'bowed halo', 'bowed', -27.5, [rows[-1]], -.20, [(0, -4), (8, -2), (24, 0), (40, -2), (48, -8)], STILL, wet=-4, eq=[('lp', 3200)])
    # Deep floor + disciplined low drums
    space(p, H, -16.0)
    p.sing('tuba', 'tuba', -18.5, [(b, d, near(r, 40), .85) for b, d, r, *_ in H2 + H3 + H4], 0, 'hall', -10, players=1, bite=-3, curve=BROAD)
    P.kettle(p, [(b, 1.0, near(r, 43), .85) for b, d, r, *_ in H1 + H2 + H3 + H4], -17.0)
    p.struck('great', 'great', -14.5, [(b, 1.5, 36, .88) for b, d, r, *_ in H1 + H2 + H3 + H4 if b % 8 == 0], 0, 'nave', -9, players=2, length=2.2, eq=[('lp', 1200), ('ls', 70, 4)])
    p.struck('toms', 'low_tom', -19.5, [(b + o, .5, 42, v) for b in range(32, 160, 4) for o, v in ((0, .75), (1.5, .45), (3.0, .60))], -.25, 'hall', -10, players=2, length=.8)
    crash(p, ((24, .75), (32, .85)), ((24, 2, .75), (32, 2, .85)), -24.5)
    return p


@theme
def theme_spacers():
    """Spacers Guild: formerly the No More Beyond theme (moved here; old corny fiddle/claps Guild theme retired). Cool, lived-in noir groove: muted trumpet, clarinet,
    vibraphone, grand piano, and plucked bass over steady brushes and room drums."""
    p, notes, lines, old = R.song('theme-corporation', 'Spacers Guild', 'A lived-in station bar with good glass and quiet deals. Muted trumpet, vibraphone, grand piano, and plucked bass.', target=-17.0)
    p.name = 'theme-spacers-recorded'
    song, keys = notes('lead'), notes('keys')
    p.shape = [(0, -1), (8, -1), (24, 0), (31.5, .5), (32, 1.2), (47.9, 1.2), (48, -2), (56, -3)]
    sly = dict(attack=.05, release=.4, glide=.03, dip=.10, swell=.25)
    p.track('muted', -10.5, held('muted', 1, .2), .08, 'hall', -8, (.75, -13), melody=True, loose=.012, bend=sly, eq=[('hp', 150), ('peak', 1000, 2, .8), ('hs', 2200, -8), ('hs', 5000, -6)])
    p.play('muted', song)
    p.track('clarinet', -16, held('clarinet', 1, .2), -.20, 'hall', -8, melody=True, loose=.015, bend=sly, eq=[('hp', 125), ('hs', 3500, -5)])
    p.play('clarinet', O.fit('clarinet', shifted(song, -12)))
    p.track('vibraphone', -19.5, P.vibes(3800, 1.2), -.35, 'hall', -8, loose=.006)
    p.play('vibraphone', keys)
    p.track('grand', -21, P.grand(2400, .8, 1), .25, 'hall', -10, loose=.006)
    p.play('grand', keys)
    pad = lines('pad')
    here = [(16, -4), (24, 0), (40, 2), (48, -3), (56, -8)]
    far(p, 'violas', 'violas', -21.5, pad[:2], .35, here, eq=[('hs', 3500, -4)])
    far(p, 'violins', 'violins', -23.5, beside(pad[2:], song), -.40, here, eq=[('hs', 3500, -5)])
    sub = notes('sub')
    p.track('plucked', -13.5, short(O.PLUCK['basses'], 2, .8), 0, 'room', -13, loose=.004, eq=[('hp', 34), ('ls', 90, 4)])
    p.play('plucked', O.fit('basses', sub))
    p.sing('bowed low', 'basses', -18, [n for n in sub if n[1] > 1], .1, 'room', -12, bite=None, curve=FIRM, eq=[('ls', 85, 4)], auto=[(8, -4), (32, 1), (48, 0)])
    p.track('chimes', -28, P.chimes(3200, 2.8), .45, 'nave', -5, (.75, -10), loose=.01)
    p.play('chimes', [(b, d, m - 12, v * .8) for b, d, m, v in notes('glass')])
    weight = notes('weight')
    p.sing('weight', 'cellos', -17, weight, .35, 'hall', -11, players=3, bite=0, curve=BROAD)
    p.sing('weight brass', 'trombones', -20, weight, -.35, 'hall', -11, players=2, bite=-2, soft=.2, curve=BROAD)
    p.struck('foot', 'foot', -15, notes('kick'), 0, 'room', -14, length=.8, eq=[('ls', 75, 5)])
    p.struck('snare', 'snare1', -18, [(b, d, m, min(.99, v * .8)) for b, d, m, v in notes('snare')], .05, 'room', -11, length=.5, eq=[('hs', 5500, -3)])
    p.struck('ghost', 'snare2', -29, notes('ghost'), .2, 'room', -11, length=.3)
    p.struck('hats', 'hat', -29, notes('hats'), .25, 'room', -13, length=.25, eq=[('hp', 500), ('hs', 8000, -4)])
    p.struck('door', 'great', -14.5, notes('door'), 0, 'nave', -8, players=2, length=2.2, eq=[('lp', 1600), ('ls', 70, 4)])
    p.struck('plate', 'gong', -26, [(b, d, m, .35) for b, d, m, v in notes('door') if v >= 1], .2, 'void', -6, length=6)
    p.struck('cymbals', 'cymbals', -29, [(b, 1, 60, .3) for b, *_ in notes('crash')], -.25, 'hall', -9, length=3)
    return p


@theme
def theme_reach():
    """Perdition's Reach (revised from bland): organic dread with real movement and terror. Accelerating heartbeat, bone knocks, didgeridoo throat resonance,
    a haunting bending cello + muted horn Phrygian lament that fractures into a dissonant low-brass and tremolo-string swarm, then cuts to dead silence and a lone heart."""
    p, notes, lines, old = R.song('theme-reach', "Perdition's Reach", 'An accelerating heart, cracking wood and bone, a throat that bends into a swarm of low brass and trembling strings, then dead silence.', target=-16.5)
    p.name = 'theme-reach-recorded'
    voice, crowd = notes('voice'), lines('crowd')
    p.shape = [(0, -2), (8, -1), (16, 0), (24, .8), (31.4, 2.0), (32, -2), (36, -3)]
    throat = dict(attack=.28, release=1.0, glide=.38, dip=.12, swell=.42, scoop=1.4, fall=1.6)
    here = [(0, 3), (8, 2), (16, 0), (24, -2), (31.9, -2), (32, 3), (36, 3)]
    p.track('throat', -12.0, P.gliding('cellos', 1), .05, 'nave', -7, melody=True, bend=throat, auto=here, loose=0, eq=[('hp', 58), ('hs', 3200, -3)])
    p.play('throat', voice)
    p.track('throat horn', -15.5, P.gliding('mutedhorn', 1), -.12, 'nave', -6, melody=True, bend=throat, auto=here, loose=0, eq=[('hp', 70)])
    p.play('throat horn', voice)
    p.track('throat wood', -17.5, P.breather(), .12, 'nave', -7, loose=0, eq=[('hp', 34), ('lp', 1400)], auto=[(0, -4), (8, 0), (24, 2), (31.5, 3), (32, -6), (36, -6)])
    p.play('throat wood', [(b, max(d, 1.5), m - 12 if m >= 48 else m, v * .85) for b, d, m, v in voice if d >= 2])
    # Ritual rhythmic pulse that tightens as the piece builds: bone knocks + frame drum in 3s
    bones_ev = [(b + o, .25, 50, v) for b in range(16, 124, 4) for o, v in ((0, .75), (1.5, .52), (2.75, .68)) if b >= 32 or o == 0]
    p.struck('bones', 'bones', -21.0, bones_ev, -.35, 'hall', -8, length=.35, loose=.008, eq=[('lp', 3600)])
    p.struck('frame', 'frame', -17.5, [(b + o, .4, 42, v) for b in range(32, 124, 4) for o, v in ((0, .82), (1.5, .55), (3.0, .72))], .30, 'hall', -9, length=.9, loose=.006)
    # Rising predatory cello/viola ostinato (bars 16-31)
    stalk = [(b + o, .32, m, v) for b in range(64, 124, 4) for o, m, v in ((0, 38, .9), (1.0, 39, .75), (1.5, 38, .65), (2.5, 44, .88), (3.0, 43, .80))]
    p.bows('stalk cellos', 'cellos', -15.5, stalk, .40, 'room', -10, players=3, ring=.09)
    p.bows('stalk basses', 'basses', -16.0, shifted([n for n in stalk if n[3] >= .8], -12), .10, 'room', -11, players=2, ring=.12, eq=[('ls', 85, 4)])
    many = dict(attack=.35, release=.9, glide=.32, dip=.15, swell=.35)
    grow = [(16, -4), (22, 0), (24, 2), (31, 4.5), (36, 4.5)]
    for name, who, db, ln, pan in (('crowd bones', 'trombones', -16.5, crowd[0], .35), ('crowd low', 'cellos', -17.0, crowd[1], .50), ('crowd horns', 'horns', -16.0, crowd[2], -.35), ('crowd bones two', 'trombones', -17.5, crowd[3], .20),
                                   ('crowd violas', 'violas', -17.5, crowd[2], -.55)):
        p.track(name, db, P.gliding(who, 3), pan, 'nave', -7, melody=True, bend=many, auto=grow, loose=.012, eq=[('hp', FLOOR[who]), *SILK])
        p.play(name, O.fit(who, ln))
    rows = lines('men')
    p.track('men', -21.5, held(O.TREM['violas'], 2), .30, 'nave', -7, auto=[(16, -3), (24, 1.5), (31, 3.5), (36, 3.5)], bend=BROAD, eq=[('hp', 115), *SILK])
    p.parts('men', [O.fit('violas', ln) for ln in rows])
    p.track('men low', -20.5, held(O.TREM['cellos'], 2), -.20, 'nave', -7, auto=[(16, -3), (24, 1.5), (31, 3.5), (36, 3.5)], bend=BROAD, eq=[('hp', 58)])
    p.parts('men low', [O.fit('cellos', ln) for ln in rows[:2]])
    low, deep = notes('low'), notes('deep')
    p.sing('low horns', 'tuba', -15.0, low, .05, 'nave', -9, players=1, bite=-2, auto=[(24, -3), (30, 2.5), (36, 2.5)])
    p.sing('low bones', 'trombones', -16.5, low, -.15, 'nave', -9, players=2, bite=-2, soft=.1, auto=[(24, -3), (30, 2.5), (36, 2.5)], eq=SILK)
    p.sing('deep', 'basses', -15.0, [(b, d, P.tone(m, 33), v) for b, d, m, v in deep], .10, 'hall', -10, players=3, bite=None, curve=BROAD, eq=[('ls', 85, 4)])
    p.track('hull', -19.5, held('soft_pedal', 1), 0, 'void', -8, loose=0, bend=STILL, auto=[(0, -2), (8, 0), (24, -3), (36, -3)])
    p.play('hull', notes('hull'))
    p.track('hull rub', -22.5, held(O.TREM['basses'], 2), .10, 'void', -7, loose=0, bend=STILL, auto=[(0, -6), (8, 0), (24, 2), (31, 3.5), (32, -8), (36, -10)], eq=[('hp', 34), ('lp', 900)])
    p.play('hull rub', [(b, d, 38, v) for b, d, m, v in notes('hull')])
    heart = notes('heart')
    p.struck('heart', 'great', -11.0, [(b, d, m, v * .76) for b, d, m, v in heart], 0, 'hall', -13, length=1.4, loose=0, eq=[('lp', 700), ('ls', 70, 5)], auto=[(0, 4), (8, 3), (16, 1), (24, 0), (31.9, 0), (32, 4), (36, 4)])
    p.struck('plate', 'gong', -18.0, notes('plate'), .20, 'void', -4, length=8)
    p.struck('blow', 'great', -13.5, [n for n in notes('plate') if n[3] >= .9], 0, 'void', -7, players=3, length=3)
    return p



@theme
def theme_uic():
    """Knowledge that is handed on. A piano asks, a cello answers; a horn asks, violins answer; each time more people know. When somebody attacks, the same people stand up and hold the
    line, and then go back to work."""
    p, notes, lines, old = R.song('theme-uic', 'Ultramarine Interstellar Combine', 'Somebody asks a question and somebody else answers it. Each time more people know the answer. Once they have to stand up for it.', target=-17.0)
    p.name = 'theme-uic-recorded'
    p.track('piano', -13.5, P.grand(4200, 2.2, 1), .05, 'hall', -7, melody=True, loose=.010)
    p.play('piano', notes('piano'))
    p.track('cello', -12, held('cellos', 1), -.15, 'hall', -8, melody=True, loose=.01, bend=dict(CALM, attack=.14), eq=[('hp', 58), ('hs', 4500, -4)])
    p.play('cello', notes('cello'))
    horn, violins = notes('horn'), notes('violins')
    stand = [n for n in horn if 80 <= n[0] < 112]
    p.track('horn', -11.5, held('horns', 2), .20, 'nave', -8, melody=True, loose=.01, bend=dict(CALM, attack=.10, release=.6), eq=[('hp', 70)])
    p.play('horn', horn)
    p.sing('horns stand', 'horns', -15, stand, -.35, 'nave', -8, players=3, bite=-1, curve=BROAD)
    p.track('violins', -12.5, held('violins', 3), -.20, 'hall', -8, melody=True, loose=.01, bend=dict(CALM, attack=.12, release=.7), eq=[('hp', 170), ('hs', 6500, -3)])
    p.play('violins', violins)
    high = [n for n in violins if 80 <= n[0] < 144]
    p.sing('trumpets', 'trumpets', -18.5, [(b, d, m, v * .7) for b, d, m, v in high if b < 112], .30, 'nave', -8, players=2, bite=-4, curve=BROAD, eq=SILK)
    p.sing('violas', 'violas', -17, shifted([n for n in high if n[2] >= 60], -12), .40, 'hall', -8, players=2, bite=None, curve=BROAD)
    p.sing('oboe', 'oboe', -20, [n for n in violins if n[0] < 80 or n[0] >= 144], .10, 'nave', -7, players=1, bite=None, curve=CALM)
    p.track('harp', -20, Q.harp(), -.35, 'nave', -7, (.75, -13), loose=.006, auto=[(0, 2), (4, -2), (20, -4), (28, 0), (44, 2), (48, 2)])
    p.play('harp', [(b, d, m, min(1, v * 1.1)) for b, d, m, v in notes('light')])
    rows = lines('strings')
    here = [(4, -10), (8, -4), (12, -1), (20, 1), (28, 2), (36, -4), (44, -8), (48, -10)]
    far(p, 'strings low', 'cellos', -20.5, rows[:1], .30, here, BROAD, -5)
    far(p, 'strings', 'violas', -20.5, rows[1:3], .25, here, BROAD, -5, eq=[('hs', 4000, -4)])
    far(p, 'strings high', 'violins', -23, rows[3:], -.40, here, BROAD, -5, eq=[('hs', 4000, -5)])
    sang = lines('choir')
    glow = [(20, -3), (28, 2), (36, -8), (48, -10)]
    far(p, 'pipes', 'soft_organ', -21.5, sang, 0, glow, dict(STILL, attack=.5, release=1.4), -5)
    far(p, 'organ', 'organ', -26, sang, 0, [(20, -12), (27, -6), (28, 2), (35, 2), (36, -20), (48, -20)], dict(STILL, attack=.5, release=1.4), -5, eq=[('hs', 4500, -4)])
    far(p, 'flutes', 'flute', -25, sang[1:], -.10, glow, BROAD, -5)
    p.sing('basses', 'basses', -16.5, notes('basses'), .10, 'hall', -10, players=2, bite=None, curve=BROAD, auto=[(8, -4), (16, 0), (20, 2), (36, -3), (48, -6)], eq=[('ls', 85, 3)])
    p.struck('drum', 'low_tom', -16, notes('drum'), 0, 'nave', -8, players=3, length=1.4)
    p.struck('great', 'great', -15, [n for n in notes('drum') if n[3] > .6], 0, 'nave', -9, players=2, length=2.0)
    P.kettle(p, [(b, d, m, v) for b, d, m, v in notes('basses') if 80 <= b < 144], -18)
    fall(p, notes('fall'), -16, -22)
    crash(p, ((28, .6),), ((28, 2, .7),), -26)
    return p



@theme
def theme_xenoform():
    """One warm chord, taken apart. Strings, horns and pipes hold D minor. Something moves the notes one at a time, very slowly, by less than a hand can feel; then it lets go, and the
    chord comes back on another note, with one voice too many."""
    p, notes, lines, old = R.song('theme-xenoform', 'Xenoform Threats', 'An orchestra holds one warm chord. Something moves the notes, one at a time, by less than a hand can feel. When it lets go there is one voice too many.', target=-17.0)
    p.name = 'theme-xenoform-recorded'
    rows = lines('choir')
    creep = dict(attack=2, release=3, glide=9, dip=0, swell=.15)
    here = [(0, 0), (8, 0), (16, -3), (20, -8), (28, -2), (36, 0)]
    chord = [rows[i:i + 2] for i in range(0, 12, 2)]
    who = ('basses', 'cellos', 'horns', 'violas', 'violins', 'violins')
    for i, (pair, name) in enumerate(zip(chord, who)):
        p.track(f'voice {i + 1}', -18 - (i == 5), P.gliding(name, 3), (0, .35, -.25, .45, -.45, -.10)[i], 'nave', -6, auto=here, bend=creep, loose=0, eq=[('hp', FLOOR[name]), ('hs', 4000, -4)])
        p.parts(f'voice {i + 1}', [O.fit(name, ln) for ln in pair])
        p.track(f'pipe {i + 1}', -24, P.gliding('soft_organ', 1), 0, 'nave', -5, auto=here, bend=creep, loose=0, eq=[('lp', 2200)])
        p.parts(f'pipe {i + 1}', pair)
    p.track('one too many', -19, P.gliding('fiddle', 1), .10, 'void', -4, bend=creep, loose=0, eq=[('hp', 180), ('hs', 3000, -6)])
    p.parts('one too many', rows[12:])
    # what the thing thinks: the same notes on the rim of a glass and on bowed metal, bent further than the strings
    mind = dict(attack=7, release=3, glide=30, dip=0, swell=.2)
    for i, (m, off) in enumerate(zip((62, 69, 74, 77, 81), (.7, -1.1, .9, -2.1, 1.3))):
        t = 14 + 5.5 * (((i + 1) * 2 + 1) % 6)
        name = f'mind {i + 1}'
        p.track(name, -24, P.gliding('glass' if i in (2, 4) else 'bowed', 1), (-.6, .6, 0, .3, -.3)[i], 'void', -3, bend=mind, loose=0)
        p.parts(name, [[(t, 4, m, .7), (t + 4, 88 - t, m + off, .8)]])
    # many thin bows that start apart and close on one pitch
    for i in range(12):
        q = (i * .618) % 1 - .5
        name = f'swarm {i + 1}'
        p.track(name, -29, P.gliding(('violins', 'fiddle', 'violas')[i % 3], 1), 1.6 * q, 'hall', -7, bend=dict(attack=10, release=.05, glide=18, dip=0, swell=.3), loose=0, eq=[('hp', 200), ('hs', 5000, -5)])
        p.parts(name, [[(66 + 6 * (q + .5), 1, 71 + 20 * q, .7), (67 + 6 * (q + .5), 22 - 6 * (q + .5), 77 + .5 * q, .8)]])
    p.struck('knock', 'great', -12.5, [(b, d, m, v * .75) for b, d, m, v in notes('knock')], 0, 'void', -6, length=1.8, loose=0, eq=[('lp', 900), ('ls', 70, 4)])
    p.struck('knock wood', 'bones', -24, [n for n in notes('knock') if n[3] > .7], .2, 'void', -4, length=.6, loose=0)
    throat = notes('throat')
    p.track('throat', -13, P.gliding('basses', 3), 0, 'nave', -8, bend=dict(attack=.8, release=1.0, glide=1.5, dip=.05, swell=.6, scoop=4, fall=9), loose=0, eq=[('hp', 30)])
    p.play('throat', [(b, d, m + 12 * (m < 30), v) for b, d, m, v in throat])
    p.track('throat wood', -15.5, P.breather(), .10, 'nave', -8, loose=0, eq=[('hp', 32)])
    p.play('throat wood', throat)
    p.track('throat brass', -18, P.gliding('trombones', 2), -.20, 'nave', -8, bend=dict(attack=.8, release=1.0, glide=1.5, dip=.05, swell=.6, scoop=4, fall=9), loose=0, eq=[('hp', 60)])
    p.play('throat brass', [(b, d, m + 12, v) for b, d, m, v in throat])
    fall(p, notes('blow'), -13, -18)
    return p


if __name__ == '__main__':
    R.PIECES.clear()
    R.PIECES.update(PIECES)
    R.main()
