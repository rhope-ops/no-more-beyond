"""Battle songs of three enemies who do not raise their voice: ASI, the Jovian Systems Navy, the Extrasolar Union. westerlund_factions.py makes them; how they are built and why is written there."""
import numpy as np
from westerlund_score import V, Piece, bass, dnb, drum_kit, tune, voices
from westerlund_factions import FREE, GATE, QUIET, SAYS, SNAP, drops, low_end, song, talk
from westerlund_war import brass, chop, hull, skins

SR = V.SR
COLD = dict(attack=.012, release=.22, glide=.05, dip=.3, swell=.1)


def behind(p, names, pts):
    """These tracks stand behind a wall: [(bar, Hz)]."""
    for n in names: p.tracks[n]['sweep'] = pts


def under(p, ch, at, says, v=1.0, cell=8):
    """The sub in short words, the same ones for each chord."""
    p.play('sub', [(b + o + k, min(d, l - o - k), m, q * v) for b, l, m, _ in bass(ch, at) for k in range(0, int(l), cell) for o, d, q in says if o + k < l])


# ================================================================ ASI: it takes a step, reads the result, takes a shorter one
COUNT = (0, 7, 13, 18, 22, 25, 27)  # in steps: 7 long, 6, 5, 4, 3, 2, 1. That is 28, and then four steps of nothing


def square(m, d, v, seed):
    """A voltage that is on or off. No room, no hand, no two that differ."""
    n = int((d + .006) * SR); t = np.arange(n) / SR; f = float(V.hz(m)); x = sum(np.sin(2 * np.pi * f * k * t) / k ** 1.1 for k in range(1, 40, 2) if f * k < 7000)
    return V.fade((np.stack([x, x]) * .6 * v).astype(np.float32), .0006, .0025)


def fall(m, d, v, seed):
    """The floor drops: three octaves in a tenth of a second."""
    n = int((d + .1) * SR); t = np.arange(n) / SR; f = float(V.hz(m)) * (1 + 7 * np.exp(-t / .045)); x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (d * .45))
    return V.fade(V.drive((np.stack([x, x]) * v).astype(np.float32), 2.0), .002, .05)


def razor(m, d, v, seed):
    """A slice of noise, cut on both sides."""
    n = int(max(d, .01) * SR); return V.fade(V.eq(V.RNG(seed).standard_normal((2, n)).astype(np.float32), ('hp', 6200), ('lp', 12000)) * (.4 * v), .0005, .001)


def machine(p, db=-17.0, mass=-24.0, auto=None, low=False):
    """low: the count is said by a cut bass, one octave down, with short hard bows on each start. Where the count stands alone, a bare square sounds like an old computer; under a melody it does not."""
    p.low = low
    if low:
        for n, pan in (('left', -.6), ('right', .6), ('mid', 0)): p.track(n, db - (2.5 if n != 'mid' else 3), V.reese, pan, 'cabin', -20, duck=.2, loose=0, cut=950, move=1.1, rate=7.25, cents=9, sat=1.9, eq=QUIET, bend=GATE, auto=auto)
        p.track('bite', db - 4, chop, 0, 'room', -14, duck=.2, loose=0, players=8, bright=1.2, eq=[('peak', 2600, -4, .7)], auto=auto)
    else:
        for n, pan in (('left', -.9), ('right', .9), ('mid', 0)): p.track(n, db - (4 if n != 'mid' else 2), square, pan, None, None, duck=.2, loose=0, eq=[('hp', 90), ('peak', 2600, -7, .7), ('hs', 5000, -8)], auto=auto)
    p.track('razor', -27, razor, 0, None, None, drum=True, loose=0); p.track('fall', -15, fall, 0, 'cabin', -24, drum=True, loose=0); p.track('mass', mass, V.drone, 0, 'void', -10, dark=1.4, beat=.3, bend=dict(attack=.8, release=1.5, swell=0))


def steps(p, at, ms, unit=.25, v=1.0, back=False, track=None, gate=.55, only=7):
    """The count: seven steps, each one unit shorter than the last. back: each one longer. ms: the notes, in turn. They change sides."""
    s = [28 - x - (7 - i) for i, x in enumerate(COUNT)][::-1] if back else COUNT; ends = [*s[1:], 28]
    for i, (a, b) in enumerate(list(zip(s, ends))[:only]):
        t, d, m, q = at + a * unit, max(.06, (b - a) * unit * gate), ms[i % len(ms)] - 12 * p.low, v * (.8 + .2 * i / 6); p.play(track or ('left', 'right')[i % 2], [(t, max(d, .16) if p.low else d, m, q)])
        if p.low and not track: p.play('bite', [(t, min(d, .3), m, q)])
    return [at + a * unit for a in s[:only]]


def counted(p, bars, fills=()):
    """The drums of the machine: the foot takes the count, two bars long, and the snare is the only thing that stands still."""
    bars = list(bars); p.steps('kick', bars, ['X......X.....X..', '..X...X..X.X....'], 28); p.steps('snare', [b for b in bars if b not in fills], ['....X.......X...', '....X.......X.X.'], 52); p.steps('snare', [b for b in bars if b in fills], 'X.X.X.X.XXXXXXXX', 52, .9); p.steps('ghost', bars, ['..-.....-.-....-', '-.......-.....--'], 55)


@song('asi', 'stalk')
def sample_size():
    """It takes seven steps toward you, each one shorter, and stops. Then it does it again, with what it learned."""
    p = Piece('sample-size', 'Sample Size', 174, 32, 'E minor', FREE, 'Seven steps toward you, each one shorter than the last, then a stop. Then again, with what it learned.', True, target=-16.5)
    p.harmony('Em:16 | Em:16 | F:16 | Em:16 | F:16 | Em:16 | Em:16 | Em:16'.replace(' | ', '\n').replace('\n', ' | '), 0); machine(p, -13.5, -22, [(0, 2), (4, 0), (20, 2), (24, 0)], True); drum_kit(p, -13, -15, -32)
    for i, r in enumerate((52, 52, 53, 52, 53)):
        at = 16 * i; t = steps(p, at, (r, r + 7), .5, .9); steps(p, at + 8, (r + 12,), .25, .5, track='mid', only=6) if i >= 2 else None; p.play('fall', [(at + 14, 1.6, r - 24, .8 + .05 * i)]); p.play('mass', [(at, 13.5, r - 12, .8)])
        if i: p.play('kick', [(b, .3, 28, 1) for b in t]); p.play('snare', [(at + 14, .3, 52, 1)])
        if i >= 2: p.play('razor', [(at + k / 4, .05, 60, .5 + .5 * (k % 7 == 0)) for k in range(56)])
        if i >= 3: p.play('ghost', [(at + k / 4, .1, 55, .3 + .3 * (k % 5 == 0)) for k in range(24, 56, 2)])
    p.track('sub', -13.5, V.sub, 0, None, None, duck=.5, warm=.6, bend=GATE); p.play('sub', [(16 * i + a * .5, .9, r, 1) for i, r in enumerate((28, 28, 29, 28, 29)) if i for a in COUNT[:4]])
    steps(p, 80, (52, 59), .5, .7, back=True); p.play('mass', [(80, 15, 40, 1)])  # and one back: each step longer
    for i, r in enumerate((52, 52, 53, 52)):  # now it is sure: twice as fast
        at = 96 + 8 * i; t = steps(p, at, (r, r + 7)); steps(p, at, (r - 12,), track='mid'); p.play('kick', [(b, .3, 28, 1) for b in t]); p.play('snare', [(at + 3, .3, 52, .8), (at + 7, .3, 52, 1)]); p.play('sub', [(b, .35, r - 24, 1) for b in t]); p.play('fall', [(at + 7, 1.2, r - 24, 1)]); p.play('razor', [(at + k / 4, .05, 60, .5 + .5 * (k % 7 == 0)) for k in range(28)])
    p.cuts = [(4 * i + 3.86, 4 * i + 3.99) for i in range(5)] + [(23.75, 23.99), (31.85, 31.99)]; return p


@song('asi', 'fight')
def recalculating():
    """The count runs through everything: the bass says it, the squares say it from both sides, and it ends on the snare. Every eight bars it tries another rate."""
    p = Piece('recalculating', 'Recalculating', 174, 48, 'E minor', FREE, 'A count that gets one step shorter each time runs through bass and drums, and ends on the snare. Every few bars it tries another rate.', True, target=-14.8)
    I = p.harmony('Em:16', 0); A = p.harmony('Em:16 | F:8 | Em:8'.replace(' | ', ' | '), 4); B = p.harmony('Em:16 | G:8 | F:8', 12); H = p.harmony('Em:16', 20); C = p.harmony('Em:16 | F:8 | Em:8 | C:8 | D:8 | Em:16 | F:8 | G:8 | Em:16', 24)
    machine(p, -17, -24, [(0, 5), (3.9, 5), (4, 0), (19.9, 0), (20, 5), (23.9, 5), (24, 0), (40, 1)], low=True); drum_kit(p, -12.2, -14, -31); p.track('sub', -14, V.sub, 0, None, None, duck=.6, warm=.6, bend=GATE)
    p.track('talk', -15.5, V.reese, 0, 'cabin', -24, duck=.4, cut=620, move=1.3, rate=7.25, cents=6, sat=2.2, eq=QUIET, bend=GATE, auto=[(0, -30), (3.9, -30), (4, 0), (20, -30), (24, 1)])
    root = lambda b: next(c[2] for c in A + B + H + C + I if c[0] <= b < c[0] + c[1]); near = lambda pc, m: min((pc + 12 * o for o in range(10)), key=lambda x: abs(x - m))
    for b in (0, 8): steps(p, b, (52, 59)); p.play('fall', [(b + 7, 1.2, 28, .9)]); p.play('razor', [(b + k / 4, .05, 60, .7) for k in range(28)])
    for i, b in enumerate([*range(16, 80, 8), *range(96, 188, 8)]):
        r = near(root(b), 40); rate = (0, 0, 1, 0, 0, 2, 1, 0)[i % 8]; t = [b + a / 4 for a in COUNT]; p.play('talk', [(x, max(.12, (n - x) * .62), r + (12 if k == 5 else 0), .85 + .05 * k) for k, (x, n) in enumerate(zip(t, [*t[1:], b + 7]))]); p.play('sub', [(x, .42, r - 12, 1) for x in t[:4]] + [(b + 7, .7, r - 12, 1)])
        if rate == 0: steps(p, b, (r + 12, r + 19), .25, .9)
        elif rate == 1: steps(p, b, (r + 12, r + 19), .125, .9); steps(p, b + 4, (r + 19, r + 12), .125, .9)  # twice as fast
        else: steps(p, b, (r + 12, r + 13), .25, .9, back=True)  # the other way round
        p.play('fall', [(b + 7, 1.0, r - 12, .8 if b % 16 else .55)]); p.play('razor', [(b + k / 4, .05, 60, .45 + .55 * (k in COUNT)) for k in range(28)]); p.play('mass', [(b, 7.8, r, .7)])
    counted(p, [*range(4, 20), *range(24, 47)], (19, 39)); p.play('hats', [(b + k / 2, .1, 60, .5) for b in range(128, 186, 2) for k in (1, 3)])
    for i, n in enumerate((0, 6, 10, 13)): p.play(('left', 'right')[i % 2], [(80 + n, .3 + .5 * (i == 0), 40 - i, .9)]); p.play('bite', [(80 + n, .3, 40 - i, .9)])  # it waits for the result
    p.play('mass', [(80, 14, 28, 1)]); L = [(160 + a / 4 + 8 * i, (b - a) / 4 * .9, m, 1) for i, ms in enumerate(((71, 76, 74, 71, 67, 66, 64), (72, 76, 74, 72, 69, 67, 65), (74, 79, 76, 74, 71, 67, 66))) for a, b, m in zip(COUNT, (*COUNT[1:], 28), ms)]
    p.track('cold', -16, V.lead, 0, 'room', -14, melody=True, cut=3.2, bite=.4, square=1.0, res=.12, vib=0, eq=[('peak', 2600, -5, .6)], bend=dict(attack=.004, release=.05, glide=.004, dip=.6, swell=0)); p.play('cold', L)
    drops(p, ((4, .9), (24, 1), (40, .8))); p.tracks['drop']['room'] = 'cabin'; p.cuts = [(3.78, 3.99), (23.7, 23.99), (47.52, 47.99)]; return p


@song('asi', 'end')
def residual():
    """What is left when all is counted. The count becomes a melody: each note one step shorter, and the last one falls through the floor."""
    p = Piece('residual', 'Residual', 174, 48, 'E minor', FREE, 'The count becomes a melody. Each note is one step shorter than the last, and the end of it falls through the floor.', True, target=-14.5)
    I = p.harmony('Em:16', 0); A = p.harmony('Em9:8 | Cmaj7:8 | Am9:8 | Fmaj7#11:8 | Em9:8 | G:8 | Am9:8 | Bm7:8', 4); H = p.harmony('Fmaj7#11:16', 20); C = p.harmony('Em9:8 | Cmaj7:8 | Am9:8 | Fmaj7#11:8 | Em9:8 | G:8 | Am9:8 | Bm7:8 | Cmaj7:8 | D6:8 | Fmaj7#11:8 | Em9:8', 24)
    machine(p, -20, -24, [(0, 4), (4, 0), (20, 3), (24, -1)]); drum_kit(p, -12, -13.8, -30.5); low_end(p, -14, -16, 600, 7.25, [(0, -30), (3.9, -30), (4, 0), (20, -30), (24, 1)]); p.tracks['sub']['room'] = 'cabin'
    lines = ((71, 76, 74, 71, 67, 66, 64), (67, 72, 71, 67, 64, 62, 60), (72, 76, 71, 69, 67, 64, 60), (69, 72, 76, 72, 71, 69, 65), (64, 67, 71, 74, 76, 74, 71), (67, 71, 74, 71, 69, 67, 62), (69, 72, 76, 79, 76, 72, 69), (74, 71, 69, 66, 62, 59, 57))
    more = lines + ((76, 79, 76, 72, 71, 67, 64), (74, 78, 74, 71, 69, 66, 62), (72, 76, 77, 76, 72, 69, 65), (71, 76, 74, 71, 67, 66, 64))
    L = [(b + a / 4, (z - a) / 4 * .92, m, 1 - .03 * k) for i, (b, ms) in enumerate([*zip(range(16, 80, 8), lines), *zip(range(96, 192, 8), more)]) for k, (a, z, m) in enumerate(zip(COUNT, (*COUNT[1:], 28), ms))]
    p.track('cold', -15, V.lead, 0, 'hall', -11, (.75, -14), melody=True, cut=3.8, bite=.6, square=1.0, res=.14, vib=0, eq=[('peak', 2600, -4, .6)], bend=dict(attack=.004, release=.08, glide=.01, dip=.5, swell=0)); p.play('cold', L)
    for i in range(4): steps(p, 4 * i, (52, 59, 64), .125, .6 + .13 * i); p.play('kick', [(4 * i + k * .5 ** (i > 1), .3, 28, .8) for k in range(4 * 2 ** (i > 1) - 1)])
    for i, c in enumerate(A + C):
        b = c[0]; r = min((c[2] + 12 * o for o in range(10)), key=lambda x: abs(x - 40)); t = [b + a / 4 for a in COUNT]; p.play('talk', [(x, max(.12, (n - x) * .6), r, .85 + .05 * k) for k, (x, n) in enumerate(zip(t, [*t[1:], b + 7]))]); p.play('sub', [(x, .42, r - 12, 1) for x in t[:4]] + [(b + 7, .8, r - 12, 1)]); p.play('fall', [(b + 7, 1.1, r - 12, .8)])
        steps(p, b, (r + 12, r + 19), .125, .7); steps(p, b + 4, (r + 19, r + 12), .125, .8); p.play('razor', [(b + k / 4, .05, 60, .45 + .55 * (k in COUNT)) for k in range(28)]); p.play('mass', [(b, 7.8, r, .8)])
    for i in range(7): p.play('mid', [(80 + 2 * i, 1.0 - .13 * i, 53 - 2 * i, 1)]); p.play('fall', [(80 + 2 * i, .9, 41 - 2 * i, .5 + .07 * i)])
    counted(p, [*range(4, 20), *range(24, 47)], (19, 39)); p.steps('ride', [*range(4, 20), *range(24, 47)], 'x...x...x...x...', 60); drops(p, ((4, 1), (20, .9), (24, 1), (32, .8), (40, .9))); p.cuts = [(3.85, 3.99), (23.5, 23.99), (47.52, 47.99)]; return p


# ================================================================ the Navy: a door as large as a hangar. What speaks, speaks behind it
def slam(m, d, v, seed):
    """Steel on steel, with nothing after it."""
    x = hull(m, d, v, seed, 9.0, 2.0, .42); n = x.shape[1]; t = np.arange(n) / SR; f = 38 + 60 * np.exp(-t / .03); b = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .16); return V.fade(V.drive((x * .8 + np.stack([b, b]) * .95 * v).astype(np.float32) * np.exp(-np.maximum(0, t - .30) / .03).astype(np.float32), 1.5), .0005, .02)


def doors(p, at, two=1.5, v=1.0): p.play('slam', [(at, .5, 40, v), (at + two, .5, 38, v * .92)])


def rivets(p, bars, db=-30.0, pattern=('..x...x..x......', '..x...x.....x.xx')):
    """What runs between the blows. Noise only: a small steel tone with a pitch, struck this often, is heard as a machine that beeps."""
    p.tracks['hats']['db'] = db; p.steps('hats', bars, pattern, 60)


def hidden(p, bars, wall, lift=900, beats=((2, .9),)):
    """The fight behind the steel. A snare through a low-pass loses its noise and leaves a bare tone, so nothing with a shell goes through the wall: only the foot, a row of very large drums and the bass, which keeps its growl."""
    behind(p, ('kick',), wall); behind(p, ('talk',), [(b, max(f, lift)) for b, f in wall])
    p.track('wall', -15.5, skins, 0, 'hall', -10, drum=True, length=.8, players=7, stick=.5, eq=[('lp', 900)]); p.play('wall', [(b * 4 + o, 1, 31, v) for b in bars for o, v in beats])


def guard(p, bars, fills=(), v=1.0, quick=False):
    """The drums of the Navy: half as fast as everybody else's, one blow of the snare in each bar, and the hat runs."""
    bars = list(bars); p.steps('kick', bars, ['X..X......X..X..', 'X.....X...X.....'] if not quick else ['X..X..X...X..X..', 'X..X..X.X.X.....'], 29, v); p.steps('snare', [b for b in bars if b not in fills], '........X.......', 50, v); p.steps('snare', [b for b in bars if b in fills], '........X..XX.XX', 50, v); p.steps('ghost', bars, ['....-........-..', '......-......-.-'], 53, v)


def navy(p, sub=-13.8, talks=-15.5, auto=None):
    p.track('slam', -11.5, slam, 0, 'hall', -17, drum=True, loose=0); low_end(p, sub, talks, 520, 2.9, auto); p.tracks['talk'].update(bend=SNAP, sat=1.6); p.tracks['talk']['kw'].update(cents=15, move=1.0)
    p.track('men', -23, V.choir, 0, 'nave', -7, duck=.2, vowel='mm', to='oh', players=8, size=1.3, vib=5, air=.01, eq=[('hp', 90), ('peak', 2600, -8, .6), ('hs', 4000, -8)], bend=dict(attack=.05, release=.12, glide=.03, dip=.4, swell=0))


@song('jsn', 'stalk')
def bulkhead():
    """A door slams twice. Then nothing, real nothing. Then something walks behind the steel. Each time, the wall is thinner."""
    p = Piece('bulkhead', 'Bulkhead', 174, 32, 'F minor', FREE, 'A door slams twice, then real silence. Something walks behind the steel, and each time the wall is thinner.', True, target=-16.5)
    ch = p.harmony('Fm:16 | Dbmaj7:16 | Fm:16 | Bbm:16 | Fm:16 | Db:8 | C7sus4:8 | Fm:16 | Fm:16'.replace(' | ', ' | '), 0); navy(p, -14, -16.5); p.tracks['men']['db'] = -17.5; drum_kit(p, -12.5, -13, -29); p.tracks['ghost']['db'] = -31; wall = [(0, 420), (8, 600), (16, 1100), (20, 420), (24, 2200), (31, 6000), (32, 420)]; rivets(p, [b for b in range(4, 32) if b % 4 and not 20 <= b < 24], -29)
    for b in range(0, 128, 16): doors(p, b, 1.5, 1 if b % 32 == 0 else .9); p.play('slam', [(b + 15, .5, 36, .6)]) if b >= 32 else None
    walk = ((4, .7, 1), (7, .5, .8), (8, .7, 1), (11.5, .3, .7), (12, 1.2, 1)); p.play('sub', [(b + o, d, m, v) for b, l, m, _ in bass(ch, 29) for o, d, v in walk if o < l and b < 80 or o < min(l, 8) and b >= 80]); p.play('talk', [(b + o, d, m, v) for b, l, m, _ in bass(ch, 41) if b >= 16 for o, d, v in ((5.5, .95, .7), (6.5, .9, .9), (9.5, .7, .7), (10.25, 1.2, 1), (13.5, .8, .8)) if o < l])
    p.steps('kick', [b for b in range(32) if b % 4 and not 20 <= b < 24], 'X.........x.....', 29); p.steps('snare', [b for b in range(24, 32) if b % 4], '........X.......', 50, .9); p.steps('ghost', [b for b in range(24, 32) if b % 4], ['...-......-..-..', '..-....-....-.-.'], 53); p.steps('hats', [b for b in range(16, 32) if b % 4 and not 20 <= b < 24], 'x...x...x...x...', 60, .7)
    hidden(p, [b for b in range(8, 20) if b % 4], wall, 1400); p.parts('men', [[(b + o, d, m, v) for b, l, m, _ in ln if b >= 32 for o, d, v in ((4, 3.4, .8), (8, 3.4, .9), (12, 2.4, 1)) if o < l] for ln in voices(ch, 41, 60, 3)]); behind(p, ('men',), [(0, 700), (16, 1200), (24, 3000), (32, 700)])
    p.cuts = [(4 * i + .62, 4 * i + .985) for i in range(8)] + [(4 * i + 3.86, 4 * i + 3.985) for i in range(2, 8)]; return p


@song('jsn', 'fight')
def blast_doors():
    """Two slams, silence, and behind the door the engine room. When the door opens, all of it is there; when it slams, all of it is gone."""
    p = Piece('blast-doors', 'Blast Doors', 174, 48, 'F minor', FREE, 'Two slams, silence, and a fight behind the steel. When the door opens all of it is there, and when it slams all of it is gone.', True, target=-14.8)
    I = p.harmony('Fm9:16', 0); A = p.harmony('Fm9:8 | Dbmaj7:8 | Bbm9:8 | C7sus4:8', 4); B = p.harmony('Fm9:8 | Dbmaj7:8 | Ab:8 | Eb6:8', 12); H = p.harmony('Fm9:16', 20); C = p.harmony('Fm9:8 | Dbmaj7:8 | Bbm9:8 | C7sus4:8 | Fm9:8 | Dbmaj7:8 | Ab:8 | Eb6:8 | Bbm9:8 | C7sus4:8 | Fm9:16', 24)
    navy(p, -14, -15.5, auto=[(0, -4), (4, 0), (20, -30), (24, 1)]); drum_kit(p, -12, -13.8, -30); p.tracks['ghost']['db'] = -30; every = [*range(0, 80, 16), 80, 88, *range(96, 192, 16)]
    for b in every: doors(p, b, 1.5, 1 if b >= 96 or b == 0 else .9)
    says = ((2.75, .3, .8), (3.5, .3, .9), (4.5, .4, .9), (5.25, .2, .7), (5.5, .5, 1), (6.75, .3, .9), (7.5, .3, 1)); full = ((0, .5, .9), (1.5, .4, .8)) + says; hush = lambda b: any(e <= b < e + 3.9 for e in every)
    p.play('sub', [(b + o, d, m, v) for b, l, m, _ in bass(A + B + C, 29) for k in range(0, int(l), 8) for o, d, v in ((k, .6, 1), (k + 1.5, .4, .8), (k + 4.5, .8, 1), (k + 6, 1.2, 1)) if o < l and not hush(b + o)]); p.play('talk', [(b, d, m, v) for b, d, m, v in talk(A + B + C, 41, full) if not hush(b)]); p.play('sub', [(b, 1.2, 29, .8) for b in (4, 8, 11.5, 12)])
    beat = [b for b in [*range(4, 20), *range(24, 47)] if b % 4]; guard(p, [b for b in beat if b >= 12], (19, 31, 39, 43)); rivets(p, beat, -30, ('x.xx..x.x.xx..x.', 'x.xx..x.x.x.xxxx')); p.steps('kick', [1, 2, 3], 'X.........x.....', 29, .8); p.steps('kick', [b for b in beat if b < 12], ['X..X......X..X..', 'X.....X...X.....'], 29); p.steps('snare', [23], '........oxoxXXXX', 51)
    hidden(p, [1, 2, 3, *[b for b in beat if b < 12]], [(0, 240), (3.9, 420), (4, 700), (8, 900), (11.9, 2200), (12, 16000), (19.9, 16000), (20, 300), (23.9, 900), (24, 16000), (48, 16000)])
    line = 'r:2 C5:2 | Ab4:1.5 F4:2.5 | r:2 Db5:2 | C5:1.5 Ab4:2.5 | r:2 F5:2 | Eb5:1.5 Db5:2.5 | C5:4 |'; L = [x for x in tune(line + 'Bb4:4 | r:2 C5:2 | Ab4:1.5 F4:2.5 | r:2 Db5:2 | F5:1.5 Ab4:2.5 | r:2 Eb5:2 | C5:1.5 Bb4:2.5 | G4:2 Bb4:2 | r:4 | r:2 F5:2 | Db5:1.5 Bb4:2.5 | G4:2 C5:2 | Bb4:4 | r:2 Ab4:2 | F4:4 | r:4', 24, 1)]
    p.track('cold', -14.8, V.horns, 0, 'nave', -8, melody=True, players=6, bright=.8, formant=380, edge=1.5, eq=[('peak', 2600, -5, .6)], bend=dict(attack=.03, release=.25, glide=.04, dip=.35, swell=.15)); p.play('cold', L); p.track('under', -20.5, V.strings, 0, 'hall', -10, players=9, bright=.7, vib=4, eq=QUIET, bend=dict(attack=.03, release=.2, glide=.04, dip=.4, swell=.1)); p.play('under', [(b, d, m - 12, v) for b, d, m, v in L])
    p.parts('men', [[(b + o + k, d, m, v) for b, l, m, _ in ln for k in range(0, int(l), 16) for o, d, v in ((4, .9, .9), (5.5, .4, .8), (6, 1.8, 1), (12, .9, .9), (13.5, .4, .8), (14, 1.6, 1)) if o + k < l] for ln in voices(B + H + C, 41, 60, 3, L)])
    drops(p, ((4, .7), (12, 1), (24, 1), (32, .9), (40, .9))); p.cuts = [(b / 4 + .60, b / 4 + .985) for b in every if b not in (0,)] + [(.60, .985), (47.3, 47.99)]; return p


@song('jsn', 'end')
def no_second_warning():
    """The door does not close any more. Two slams on every second bar, with everything running between them, and the horns above it."""
    p = Piece('no-second-warning', 'No Second Warning', 174, 48, 'F minor', FREE, 'The door slams on every second bar, and between the blows everything runs. The horns stand above it and do not move.', True, target=-14.5)
    I = p.harmony('Fm:16', 0); A = p.harmony('Fm9:8 | Ab:8 | Dbmaj7:8 | Eb6:8 | Fm9:8 | Ab:8 | Bbm9:8 | C7sus4:8', 4); H = p.harmony('Dbmaj7:16', 20); C = p.harmony('Fm9:8 | Ab:8 | Dbmaj7:8 | Eb6:8 | Fm9:8 | Ab:8 | Bbm9:8 | C7sus4:8 | Dbmaj7:8 | Eb6:8 | Fm9:16', 24)
    navy(p, -14, -16, auto=[(0, -6), (4, 0), (20, -30), (24, 1)]); drum_kit(p, -12, -13.8, -30)
    for b in [*range(0, 16, 4), *range(16, 80, 8), *range(96, 188, 8)]: doors(p, b, .75 if b >= 16 else 1.5, 1 if b % 16 == 0 else .85)
    p.play('slam', [(80 + x, .5, 40 - i, .7 + .05 * i) for i, x in enumerate((0, 4, 8, 10, 12, 13, 14, 14.5))]); under(p, A + C, 29, ((0, .4, 1), (.75, .4, 1), (2.5, .5, .9), (4.5, .4, .8), (5.25, .4, .8), (6, 1.3, 1))); p.play('talk', talk(A + C, 41, ((1.5, .3, .8), (1.75, .2, .7), (2.5, .5, 1), (3.5, .3, .9), (4.5, .3, .9), (4.75, .2, .7), (5.5, .4, 1), (6.5, .2, .9), (6.75, .2, .9), (7.25, .5, 1))))
    guard(p, [*range(4, 20), *range(24, 47)], (11, 19, 31, 39, 43), 1, True); rivets(p, [*range(4, 20), *range(24, 47)], -29, ('x-x-.xx.x-x-.xx.', 'x-x-.xx.x-x.xxxx')); p.steps('snare', [3], '....x...x.xxXXXX', 51); hidden(p, (1, 2), [(0, 400), (4, 16000), (19.9, 16000), (20, 400), (23.9, 1200), (24, 16000), (48, 16000)])
    line = 'F4:1.5 C5:2.5 | Ab4:4 | Eb5:1.5 C5:2.5 | Bb4:4 | F5:1.5 Db5:2.5 | Ab4:4 | G4:1.5 Bb4:2.5 | Eb5:4 |'; L = tune(line + 'C5:1.5 F5:2.5 | Ab4:4 | Eb5:1.5 C5:2.5 | Ab4:4 | Db5:1.5 F5:2.5 | Bb4:4 | C5:4 | r:4', 4, .9) + tune(line + 'C5:1.5 F5:2.5 | Ab5:4 | Eb5:1.5 C5:2.5 | Ab4:4 | Db5:1.5 F5:2.5 | Bb4:4 | G4:1.5 C5:2.5 | F5:4 | Ab5:1.5 F5:2.5 | Db5:4 | G5:1.5 Eb5:2.5 | Bb4:4 | C5:1.5 Ab4:2.5 | F4:4 | r:4 | r:4', 24, 1)
    p.track('cold', -15.5, brass, 0, 'nave', -8, melody=True, kind='bones', blaze=.8, players=5, eq=[('peak', 2600, -4, .6)], bend=dict(attack=.02, release=.22, glide=.03, dip=.35, swell=.12)); p.play('cold', L); p.track('under', -18.5, V.horns, 0, 'nave', -8, players=7, bright=.7, formant=360, edge=1.3, eq=QUIET, bend=dict(attack=.04, release=.25, glide=.04, dip=.3, swell=.1)); p.play('under', [(b, d, m - 12, v) for b, d, m, v in L])
    p.parts('men', [[(b + o, d, m, v) for b, l, m, _ in ln for k in range(0, int(l), 8) for o, d, v in ((k, .5, 1), (k + .75, .5, 1), (k + 4, 3.4, .8)) if o < l] for ln in voices(A + H + C, 41, 60, 3, L)]); drops(p, ((4, 1), (20, .9), (24, 1), (32, .9), (40, 1))); p.cuts = [(3.85, 3.985), (23.72, 23.985), (47.25, 47.99)]; return p


# ================================================================ the Union: a state on the march. Snares four abreast, horns as wide as the road
ROLL = ('X-o-X-oxX-o-x-ox', 'X-oxX-o-X-oxX-xx', 'X-o-X-oxX-o-x-ox', 'X-oxX-oxXoxxXXXX')


def march(p, db=-19.0, auto=None):
    """Four snares side by side. Each man is almost with the others."""
    for i, (pan, crack) in enumerate(((-.95, .7), (-.35, .85), (.35, .8), (.95, .65))): p.track(f'rank{i}', db - 1.5, V.snare, pan, 'hall', -13, drum=True, loose=.006, crack=crack, length=.07 + .012 * i, eq=[('hp', 160), ('peak', 2400, -4, .7), ('hs', 7000, -6)], auto=auto)


def ranks(p, bars, pattern=ROLL, v=1.0, who=range(4), per=4):
    for i in who: p.steps(f'rank{i}', bars, pattern, (52, 54, 53, 55)[i], v, per)


def bundle(m, at, v=1.0): return [(at + k / 4, .19, m, v * (1 if k in (0, 3) else .85)) for k in range(4)]  # four barrels


def road(p, db, auto=None, blaze=.75):
    """Horns on both sides of the road, a street apart."""
    for n, pan in (('west', -.8), ('east', .8)): p.track(n, db, brass, pan, 'nave', -7, melody=n == 'west', kind='bones', blaze=blaze, players=4, eq=[('peak', 2600, -5, .6)], bend=dict(attack=.05, release=.3, glide=.03, dip=.3, swell=.2), auto=auto)


@song('exu', 'stalk')
def four_abreast():
    """One rank of drums, then two, three, four. They do not run. They come."""
    p = Piece('four-abreast', 'Four Abreast', 174, 32, 'A minor', FREE, 'One rank of drums, then two, then three, then four. They do not run. They come.', True, target=-16.5)
    ch = p.harmony('Am:16 | Am:16 | F:16 | C/E:16 | Am:16 | Dm:16 | F:8 | G:8 | Am:16', 0); march(p, -17, [(0, -3), (16, 0), (20, -9), (24, 1)]); low_end(p, -13.5, -18, 420, 2.4, [(0, -30), (7.9, -30), (8, 0), (20, -30), (24, 1)]); drum_kit(p, -14, -16, -34)
    for i in range(4): ranks(p, range(4 * i, 32), ROLL, .9 - .05 * i, (i,))
    p.track('great', -13, skins, 0, 'nave', -9, drum=True, length=1.0, players=6, stick=.7); p.play('great', [(b * 4 + o, 1, 31, v) for b in range(32) if not 20 <= b < 24 for o, v in ((0, 1), (2, .55))]); p.play('great', [(80, 1, 31, .6), (88, 1, 31, .6), (92, 1, 31, .8), (94, 1, 31, 1)])
    p.play('sub', [(b + k, 1.7, m, v) for b, l, m, _ in bass(ch, 31) for k, v in ((0, 1), (8, .85)) if k < l]); p.play('talk', [x for b, l, m, _ in bass(ch, 45) for k in range(0, int(l), 8) for x in bundle(m, b + k + 3) + bundle(m, b + k + 6.5, .8)])
    road(p, -17.5, [(0, -30), (15.9, -30), (16, 0), (20, 2), (24, 3)], .5); far = tune('A3:6 r:2 E4:8'.replace(' r:2', ' r:2'), 0, .8, 0, 16); p.play('west', [(b + 64, d, m, v) for b, d, m, v in far] + tune('F4:4 | E4:4 | D4:4 | A3:4', 20, .8) + tune('A3:6 C4:2 | F4:6 E4:2 | D4:6 B3:2 | E4:8', 24, 1, 0, 8)[0:0] + [(96, 5.5, 57, 1), (102, 1.5, 60, .9), (104, 5.5, 62, 1), (110, 1.5, 59, .9), (112, 11, 64, 1)])
    p.play('east', [(b, d, m - (5 if m in (64, 62) else 0) - (12 if m == 65 else 0), v) for b, d, m, v in p.tracks['west']['notes']]); drops(p, ((8, .7), (16, .8), (24, 1))); p.cuts = [(23.75, 23.985), (31.8, 31.985)]; return p


@song('exu', 'fight')
def by_right():
    """The ranks never stop. Under them the bass fires four at a time, and the horns come late, from both sides of the road."""
    p = Piece('by-right', 'By Right', 174, 48, 'A minor', FREE, 'Snares four abreast that never stop, a bass that fires four at a time, and wide horns that come late.', True, target=-14.8)
    I = p.harmony('Am:16', 0); A = p.harmony('Am:8 | F:8 | C/E:8 | G:8 | Am:8 | F:8 | Dm:8 | E7sus4:8', 4); H = p.harmony('F:16', 20); C = p.harmony('Am:8 | F:8 | C/E:8 | G:8 | Am:8 | F:8 | Dm:8 | E7sus4:8 | F:8 | G:8 | Am:16', 24)
    march(p, -19.5, [(0, 4), (4, 0), (12, 0), (20, 2), (24, 0)]); ranks(p, [*range(0, 20), *range(24, 47)]); ranks(p, [20, 21], 'X...............', .5); ranks(p, [22, 23], ['o-o-o-o-o-o-o-o-', 'oxoxoxoxxXxXXXXX'], .9); drum_kit(p, -12.2, -14.2, -31); dnb(p, [*range(4, 20), *range(24, 47)], (), 31, 53, .7)
    low_end(p, -14, -15.5, 600, 4.0, [(0, -30), (3.9, -30), (4, 0), (20, -30), (24, 1)]); under(p, A + C, 31, ((0, 1.2, 1), (2.5, .6, .8), (4.5, .5, .8), (6, 1.2, 1))); p.play('talk', [x for b, l, m, _ in bass(A + C, 43) for k in range(0, int(l), 8) for x in bundle(m, b + k + .5, .9) + bundle(m, b + k + 2.75) + bundle(m + 12 if k % 16 else m, b + k + 5.75, .9) + [(b + k + 7.25, .5, m, 1)]])
    p.track('great', -14.5, skins, 0, 'nave', -10, drum=True, length=.9, players=7, stick=.8); p.play('great', [(b * 4, 1, 31, 1 if b % 2 == 0 else .7) for b in [0, 1, 2, 3, *range(4, 20), 20, 22, *range(24, 47)]])
    line = 'r:2 E4:2 | A4:3 G4:1 | F4:4 | r:2 A4:2 | G4:3 E4:1 | C5:4 | B4:2 G4:2 | D4:4 |'; L = tune(line.replace('E4:2 |', 'E4:2 |', 1) + 'r:2 E4:2 | A4:3 C5:1 | A4:2 F4:2 | r:2 C5:2 | D5:3 A4:1 | F4:4 | E4:4 | r:4', 24, 1); L += tune('A4:3 C5:1 | F5:4 | D5:3 B4:1 | G4:4 | A4:4 | E5:4 | r:4 | r:4', 40, 1); L += tune('r:2 E4:2 | A4:3 G4:1 | F4:4 | r:2 A4:2 | D5:3 A4:1 | F4:4 | E4:4 | r:4', 12, .8)
    road(p, -16.5); low = lambda m: {76: 72, 77: 69, 74: 69, 72: 67, 71: 67, 69: 64, 67: 62, 65: 60, 64: 57, 62: 59}.get(m, m - 5); p.play('west', L)
    pcs = lambda b: next((c[3] for c in A + H + C if c[0] <= b < c[0] + c[1]), (9, 0, 4)); p.play('east', [(b, d, next(q for q in range(m - 3, m - 10, -1) if q % 12 in pcs(b)), v) for b, d, m, v in L])
    p.track('state', -21, V.choir, 0, 'void', -6, duck=.2, vowel='ah', to='oh', players=14, vib=9, air=.02, eq=[('hp', 160), ('peak', 2600, -6, .6)], bend=dict(attack=.2, release=.8, glide=.08, dip=.2, swell=.2), auto=[(0, -30), (12, -5), (20, 3), (24, 0), (40, 2)]); p.parts('state', voices(A[4:] + H + C, 52, 70, 4, L)); drops(p, ((4, 1), (20, .7), (24, 1), (32, .8), (40, 1))); p.cuts = [(3.8, 3.985), (23.82, 23.985), (47.4, 47.99)]; return p


@song('exu', 'end')
def the_line_advances():
    """All ranks, double time, and the horns no longer wait. It climbs a step every eight bars."""
    p = Piece('the-line-advances', 'The Line Advances', 174, 48, 'A minor, then B minor', FREE, 'All ranks at double time, and the horns no longer wait. After the quiet it stands one step higher.', True, target=-14.5)
    I = p.harmony('E7sus4:16', 0); A = p.harmony('Am:8 | G:8 | F:8 | C/E:8 | Dm:8 | Am:8 | F:8 | E:8', 4); H = p.harmony('F#7sus4:16', 20); C = p.harmony('Bm:8 | A:8 | G:8 | D/F#:8 | Em:8 | Bm:8 | G:8 | A:8 | Bm:8 | G:8 | Bm:16', 24)
    march(p, -19, [(0, 2), (4, 0), (20, 3), (24, 0)]); fast = ('XoxoXoxxXoxoXxxx', 'XoxxXoxxXoxoXXXX'); ranks(p, [*range(2, 20), *range(24, 47)], fast); ranks(p, [0, 1], 'X-o-X-oxX-oxXoxx', .8); ranks(p, [22, 23], ['----oooooooooooo', 'xxxxxxxxXXXXXXXX'], .9, per=4); drum_kit(p, -12, -14, -31); dnb(p, [*range(4, 20), *range(24, 47)], (), 31, 53, .7, True)
    low_end(p, -14, -16, 640, 5.0, [(0, -30), (3.9, -30), (4, 0), (20, -30), (24, 1)]); under(p, A + C, 31, ((0, .6, 1), (1.5, .4, .8), (2.5, .8, 1), (4.5, .5, .8), (6, 1.2, 1))); p.play('talk', [x for b, l, m, _ in bass(A + C, 43) for k in range(0, int(l), 4) for x in bundle(m, b + k + .5, .9) + bundle(m, b + k + 2.5)])
    p.track('great', -14, skins, 0, 'nave', -10, drum=True, length=.9, players=8, stick=.8); p.play('great', [(b * 4 + o, 1, 31, v) for b in [*range(0, 20), *range(24, 47)] for o, v in ((0, 1), (2.5, .6))] + [(80 + x, 1, 31, .5 + .03 * x) for x in (0, 4, 8, 10, 12, 13, 14, 15)])
    one = 'E4:1.5 A4:2.5 | C5:3 A4:1 | B4:1.5 G4:2.5 | D5:4 | C5:1.5 A4:2.5 | F4:3 A4:1 | G4:1.5 C5:2.5 | E5:4 |'; L = tune(one + 'F5:1.5 D5:2.5 | A4:3 D5:1 | C5:1.5 A4:2.5 | E4:4 | A4:1.5 C5:2.5 | F5:4 | E5:4 | r:4', 4, .9)
    L += [(b + 80, d, m + 2, 1.0) for b, d, m, v in tune(one, 4, 1)] + tune('G5:1.5 E5:2.5 | B4:3 E5:1 | D5:1.5 B4:2.5 | F#4:4 | B4:1.5 D5:2.5 | G5:4 | E5:2 C#5:2 | A4:4 | F#5:1.5 D5:2.5 | B4:3 D5:1 | G5:1.5 D5:2.5 | B4:4 | D5:1.5 F#5:2.5 | B4:4 | r:4 | r:4', 32, 1)
    road(p, -17.5, blaze=.85); p.play('west', L); pcs = lambda b: next((c[3] for c in A + H + C if c[0] <= b < c[0] + c[1]), (9, 0, 4)); p.play('east', [(b, d, next(q for q in range(m - 3, m - 10, -1) if q % 12 in pcs(b)), v) for b, d, m, v in L])
    p.track('state', -20.5, V.choir, 0, 'void', -6, duck=.2, vowel='ah', to='oh', players=16, vib=9, air=.02, eq=[('hp', 160), ('peak', 2600, -6, .6)], bend=dict(attack=.12, release=.6, glide=.06, dip=.25, swell=.2), auto=[(0, 0), (4, -3), (20, 3), (24, 0)]); p.parts('state', voices(I + A + H + C, 52, 70, 4, L)); drops(p, ((4, 1), (20, .8), (24, 1), (32, .9), (40, 1))); p.cuts = [(3.85, 3.985), (23.85, 23.985), (47.3, 47.99)]; return p
