#!/usr/bin/env python3
"""Battle songs of the factions, played by an orchestra of recordings: the same notes as in westerlund_factions_cold.py, arranged for players.

  python3 tools/music/westerlund_orchestra.py --bank SAMPLES --out DIR [--only residual-recorded]     DIR/music/<piece>.mp3 and DIR/music.json
  python3 tools/music/westerlund_orchestra.py --bank SAMPLES --score                                  the notes only

Order (the Maintainer, 2026-12-30): "recorded is better. make more, then rebuild the music you made from the battle music page. let's hear both", and on Residual:
"i want to hear the version with the recorded instruments".

SAMPLES is a copy of VSCO 2 Community Edition by Versilian Studios (CC0, https://versilian-studios.com/vsco-community/). It is never in this repository.

The arrangement takes its notes from the song itself, so a change there arrives here. No sound in these versions is computed: the only machine is the room. What
a synthesizer did alone, a group does here: a bow or a tongue gives the start of the note (`short`), a held recording gives the rest (`held`). Steps that no
hand can play (43 ms) are played at half the speed, or by two groups in turn.
"""
import sys
import numpy as np
import westerlund_calm as C  # takes --bank out of the command line
import westerlund_factions as F
import westerlund_factions_cold  # noqa: F401  puts its songs into F.PIECES
import westerlund_score as W
from westerlund_calm import F32, SR, V, pick, stretch
from westerlund_score import Piece, near, voices

LEAD = int(.045 * SR)  # all sounds arrive this much late, so that a slow bow can start early; render() takes it off again
ST = 'Strings/'
BOWS = dict(violins=ST + 'Violin Section/', violas=ST + 'Viola Section/', cellos=ST + 'Cello Section/', basses=ST + 'Solo Contrabass/')
SHORT = dict(violins=BOWS['violins'] + 'Spic', violas=BOWS['violas'] + 'spic', cellos=BOWS['cellos'] + 'spic', basses=BOWS['basses'] + 'Spic', horns='Brass/F Horn/stac',
             trombones='Brass/Tenor Trombone/stac', trumpets='Brass/Trumpet/stac', tuba='Brass/Tuba/stac', clarinet='Woodwinds/Clarinet/stac', bassoon='Woodwinds/Bassoon/stac')
HELD = dict(violins=BOWS['violins'] + 'susVib', violas=BOWS['violas'] + 'susvib', cellos=BOWS['cellos'] + 'susvib', basses=BOWS['basses'] + 'SusVib', horns='Brass/F Horn/sus',
            trombones='Brass/Tenor Trombone/sus', trumpets='Brass/Trumpet/sus', tuba='Brass/Tuba/sus', clarinet='Woodwinds/Clarinet/susLong', bassoon='Woodwinds/Bassoon/sus')
TREM = dict(violins=BOWS['violins'] + 'Trem', violas=BOWS['violas'] + 'trem', cellos=BOWS['cellos'] + 'trem', basses=BOWS['basses'] + 'Trem')
PLUCK = dict(violins=BOWS['violins'] + 'Pizz', violas=BOWS['violas'] + 'pizz', cellos=BOWS['cellos'] + 'pizzT', basses=BOWS['basses'] + 'Pizz')
FLOOR = dict(violins=170, violas=115, cellos=58, basses=34, horns=70, trombones=62, trumpets=150, tuba=40, clarinet=125, bassoon=52)  # under it is only the noise of the room (Hz)
OLD, NEW = 'VSCO 1 Percussion/', 'Percussion/'
D1, D2, D3 = (OLD + 'drums/snare/' + s for s in ('drum1/snare1_', 'drum2/snare2_', 'drum3_marching/snare3_'))
BD, TN, GG = OLD + 'drums/bass/bdrum_', OLD + 'drums/tenor/tenor_lower/tenor_', OLD + 'varMetal/Gong/gong_hit_'
# soft to loud; each row holds the strokes that take turns
DRUMS = {
    'snare1': [(D1 + 'ppp_1', D1 + 'ppp_2', D1 + 'ppp_3'), (D1 + 'p_1', D1 + 'pp_1'), (D1 + 'mp_1', D1 + 'mp_2'), (D1 + 'f_1', D1 + 'f_2', D1 + 'f_3'), (D1 + 'ff_1', D1 + 'ff_2')],
    'snare2': [(D2 + 'ppp_1', D2 + 'ppp_2', D2 + 'ppp_3'), (D2 + 'p_1', D2 + 'p_2', D2 + 'p_3'), (D2 + 'mp_1', D2 + 'mf_1', D2 + 'mf_2'), (D2 + 'f_1', D2 + 'f_2', D2 + 'f_3'), (D2 + 'ff_1', D2 + 'fff_1')],
    'snare3': [(D3 + 'ppp_1', D3 + 'ppp_2', D3 + 'ppp_3'), (D3 + 'pp_1', D3 + 'pp_2'), (D3 + 'p_1', D3 + 'p_2', D3 + 'p_3'), (D3 + 'mp_1', D3 + 'p_4'), (D3 + 'f_1', D3 + 'f_2', D3 + 'fff_1')],
    'snare4': [(OLD + 'drums/snare/OldSnare/snare_pp', OLD + 'drums/snare/OldSnare/snare_pp2', OLD + 'drums/snare/OldSnare/snare_pp3'), (OLD + 'drums/snare/OldSnare/snare_p', OLD + 'drums/snare/OldSnare/snare_p2'),
               (OLD + 'drums/snare/OldSnare/snare_mf', OLD + 'drums/snare/OldSnare/snare_mf2', OLD + 'drums/snare/OldSnare/snare_mf3'), (OLD + 'drums/snare/OldSnare/snare_f', OLD + 'drums/snare/OldSnare/snare_f2', OLD + 'drums/snare/OldSnare/snare_f3'),
               (OLD + 'drums/snare/OldSnare/snare_ff', OLD + 'drums/snare/OldSnare/snare_ff2')],
    'backbeat': [(D1 + 'f_1', D1 + 'f_2'), (D1 + 'ff_1', D1 + 'ff_2'), (D1 + 'rimshot_f', D2 + 'rimshot_f_1', D2 + 'rimshot_f_2'), (D1 + 'rimshot_fff_1', D2 + 'rimshot_ff_1')],
    'foot': [(BD + 'muted_mp_1', BD + 'muted_mp_2'), (BD + 'muted_mf_1',), (BD + 'muted_ff_1',), (BD + 'muted_fff_1', BD + 'muted_fff_2')],
    'great': [(BD + 'mp_1', BD + 'mp_2'), (BD + 'f_1', BD + 'f_2'), (BD + 'ff_1',), (BD + 'fff_1', BD + 'fff_2')],
    'tenors': [(TN + 'mp_1', TN + 'mf_1'), (TN + 'mf_2', TN + 'mf_3', TN + 'mf_4'), (TN + 'f_1', TN + 'f_2'), (TN + 'ff_1', TN + 'ff_2', TN + 'ff_3'), (TN + 'fff_1', TN + 'fff_2', TN + 'fff_3')],
    'gong': [(GG + 'p',), (GG + 'mp',), (GG + 'mf', GG + 'mf_2'), (GG + 'f',), (GG + 'ff',)],
    'cymbals': [(NEW + 'cymbal-crash1_mp_rr1', NEW + 'cymbal-crash1_mp_rr2'), (NEW + 'cymbal-crash1_mf_rr1', NEW + 'cymbal-crash1_mf_rr2'), (NEW + 'cymbal-crash1_ff_rr1', NEW + 'cymbal-crash1_ff_rr2')],
}
SPAN = dict(violins=(55, 91), violas=(48, 84), cellos=(36, 72), basses=(28, 55), horns=(35, 77), trombones=(34, 69), trumpets=(53, 84), tuba=(28, 60), clarinet=(50, 89), bassoon=(34, 70))  # what a hand can reach
KEPT = {}
TORN = dict(trombones=.68, trumpets=.88)  # keep brass out of its scratchy top velocity layer (the Maintainer, 2026-12-31: "a scratchy peak")
SILK = [('peak', 3200, -4.0, .75), ('hs', 6000, -5.0)]  # takes the scrape off a loud bow and the tear off loud brass


# ================================================================ players
def fit(who, notes):
    """A note outside the reach of an instrument moves by an octave."""
    lo, hi = SPAN[who]
    return [(b, d, m + 12 * (m < lo) - 12 * (m > hi), v) for b, d, m, v in notes]


def comb(s, m, span=70):
    """How far a short sound is off its pitch, in cents: the place where ten partials fit best."""
    n = 1 << 18
    z, c, t = np.abs(np.fft.rfft(s * np.hanning(len(s)), n)), np.arange(-span, span + 1, 2), 0
    for h in range(1, 11):
        f = V.hz(m) * h * 2 ** (c / 1200)
        if f.max() < 8000:
            t = t + np.interp(f * n / SR, np.arange(len(z)), z)
    return float(c[int(np.argmax(t))])


def stroke(f, midi=None):
    """A short sound: stereo, one peak level, (samples from the start to the half of its rise), its error of pitch."""
    if f not in KEPT:
        rate, x = C.wavfile.read(f)
        x = x.astype(np.float64) / np.iinfo(x.dtype).max if x.dtype.kind == 'i' else x.astype(np.float64)
        x = np.stack([x, x]) if x.ndim == 1 else x.T[:2]
        if rate != SR:
            x = np.stack([np.interp(np.arange(0, x.shape[1], rate / SR), np.arange(x.shape[1]), c) for c in x])
        e = np.sqrt(np.convolve((x ** 2).mean(0), np.ones(220) / 220, 'same'))
        first, half = int(np.argmax(e > .04 * e.max())), int(np.argmax(e > .5 * e.max()))
        cut = half - LEAD > first - int(.004 * SR)  # a very slow bow: its first noise is taken off, softly
        first = max(0, first - int(.004 * SR), half - LEAD)
        if cut:
            w = min(int(.014 * SR), x.shape[1] - first)
            x[:, first:first + w] *= np.linspace(0, 1, w) ** 2
        off = comb(x.mean(0)[half:half + int(.45 * SR)], midi) if midi is not None else 0.0
        KEPT[f] = (x[:, first:] / e.max() * .35).astype(F32), half - first, off
    return KEPT[f]


def placed(x, half, n=None):
    """The half of the rise stands at LEAD."""
    pad = max(0, LEAD - half)
    x = np.concatenate([np.zeros((2, pad), F32), x], 1)
    return x if n is None else x[:, :n]


def short(who, players=2, ring=.16, spread=.35):
    """Bow or tongue: short notes. Each player of the group takes another recording. ring: how long the sound goes on after the written end (s)."""
    folder = SHORT.get(who, who)

    def play(m, d, v, seed, **_):
        r = V.RNG(seed)
        out = np.zeros((2, LEAD + int((min(d, .5) + ring + .06) * SR)), F32)
        for k in range(players):
            root, f = pick(folder, m, min(v, TORN.get(who, 1)), k % 2, int(r.integers(8)))
            x, half, off = stroke(f, root)
            ratio = 2 ** ((m - root - np.clip(off, -70, 70) / 100) / 12)
            y = placed(stretch(x, ratio, 0, int(x.shape[1] / ratio)), int(half / ratio))
            lag, pan = int(r.uniform(0, .009) * SR) * (k > 0), spread * (k / max(1, players - 1) - .5) * 2 if players > 1 else 0
            w = min(out.shape[1] - lag, y.shape[1])
            out[:, lag:lag + w] += y[:, :w] * np.array([[1 - max(0, pan)], [1 + min(0, pan)]], F32) / players ** .5
        return V.fade(out * v ** 1.3, .001, ring * .8)
    return play


def held(who, players=2, soft=0.0, join=.06):
    """The same group on long notes (the way of the quiet pieces), as late as all others."""
    inner = C.recorded(HELD.get(who, who), players, soft, join)

    def play(c, seed, **_):
        x, late = inner(c, seed), int(.018 * SR)
        return np.concatenate([np.zeros((2, late), F32), x], 1)
    play.line = True
    return play


def drum(name, players=1, spread=.5, length=4.0, tune_=0.0):
    rows = DRUMS[name]

    def play(m, d, v, seed, **_):
        r, out = V.RNG(seed), np.zeros((2, int(length * SR)), F32)
        row = rows[min(len(rows) - 1, int(np.clip(v, 0, .999) * len(rows)))]
        for k in range(players):
            x, half, _ = stroke(C.BANK / (row[(int(r.integers(8)) + k) % len(row)] + '.wav'))
            q = 2 ** ((tune_ + (r.normal(0, .35) if players > 1 else r.normal(0, .08))) / 12)
            y = placed(stretch(x, q, 0, min(int(x.shape[1] / q), out.shape[1])), int(half / q))
            lag, pan = int(abs(r.normal(0, .006)) * SR) * (k > 0), spread * (k / max(1, players - 1) - .5) * 2 if players > 1 else 0
            w = min(out.shape[1] - lag, y.shape[1])
            out[:, lag:lag + w] += y[:, :w] * np.array([[1 - max(0, pan)], [1 + min(0, pan)]], F32) / players ** .5
        return V.fade(out * v ** 1.5, .0004, length * .4)
    return play


def kettles():
    """Kettledrums. Each recording is one drum; its pitch is measured once, and the nearest drum is tuned to the note."""
    if 'kettles' not in KEPT:
        rows = []
        for f in sorted((C.BANK / 'Percussion/Timpani').glob('Timpani*_Hit_*.wav')):
            x, half, _ = stroke(f)
            s = x.mean(0)[half + int(.08 * SR):half + int(1.2 * SR)]
            z = np.abs(np.fft.rfft(s * np.hanning(len(s)), 1 << 19))
            fr = np.arange(len(z)) * SR / (1 << 19)
            q = (fr > 60) & (fr < 230)
            rows.append((69 + 12 * np.log2(fr[q][z[q].argmax()] / 440), int(f.name.split('_v')[1][0]), f))
        # the second mode of a drum stands a fifth above its note and can be the louder one: the lowest reading of a drum is its note
        KEPT['kettles'] = [(min(q for q, _, g in rows if g.name[:8] == f.name[:8]), layer, f) for _, layer, f in rows]
    rows = KEPT['kettles']

    def play(m, d, v, seed, **_):
        want = 1 if v < .45 else (3 if v < .8 else 4)
        root, _, f = min(rows, key=lambda r: (abs(r[0] - m) + .8 * abs(r[1] - want), str(r[2]) if seed % 2 else str(r[2])[::-1]))
        x, half, _ = stroke(f)
        q = 2 ** ((m - root) / 12)
        n = min(int(x.shape[1] / q), int((max(d, .3) + 1.1) * SR))
        return V.fade(placed(stretch(x, q, 0, n), int(half / q)) * v ** 1.4, .0004, .8)
    return play


def slide(who, down=12, over=.42):
    """The group lets the note fall: a slide of the left hand over the held string, faster and faster."""
    folder = HELD[who]

    def play(m, d, v, seed, **_):
        n = int((max(d, over) + .1) * SR)
        root, f = pick(folder, m, v, 0, seed)
        x, _, off = C.take(f, root)
        u = np.clip(np.arange(n) / (over * SR), 0, 1)
        t = int(.10 * SR) + np.cumsum(2 ** ((m - root - off / 100 - down * u ** 1.8) / 12))
        i = np.clip(t.astype(int), 0, x.shape[1] - 2)
        y = x[:, i] * (1 - (t - i)).astype(F32) + x[:, i + 1] * (t - i).astype(F32)
        e = np.minimum(1, np.arange(n) / (.012 * SR)) * np.exp(-np.maximum(0, u - .35) * 2.2)
        return V.fade(np.concatenate([np.zeros((2, int(.03 * SR)), F32), y * (e * v).astype(F32)], 1), .001, .12)
    return play


def swell(name):
    """A roll that grows: it is placed by its loudest moment, which stands at the END of the written note."""
    def play(m, d, v, seed, **_):
        x, _, _ = stroke(C.BANK / f'{name}.wav')
        e = np.convolve((x ** 2).mean(0), np.ones(4410) / 4410, 'same')
        top, n = int(e.argmax()), int(d * SR)
        y = x[:, max(0, top - n):top + int(1.2 * SR)]
        y = np.concatenate([np.zeros((2, max(0, n - top) + LEAD), F32), y], 1)
        g = np.clip(np.arange(y.shape[1]) / (n + LEAD), 0, 1) ** 2
        return V.fade(y * (g * v).astype(F32), .02, .7)
    return play


class Band(Piece):
    """A piece for recorded players."""
    def __init__(self, name, title, *a, **kw):
        super().__init__(name + '-recorded', title, *a, **kw)
        self.stops = []  # where the song holds its breath, in bars: hands leave the strings, the room rings on
        self.recorded, self.shape = True, None  # shape: [(bar, dB)] for the whole band, so that a song has somewhere to go

    def _finish(self, name, x, pump):
        x = super()._finish(name, x, pump)
        return x * (10 ** (self.curve(self.shape) / 20)).astype(F32) if self.shape else x

    def breathe(self, notes):
        out = []
        for b, d, m, v in notes:
            for a, z in self.stops:
                a, z = a * self.bar, z * self.bar
                if a - .01 <= b < z:
                    break
                if b < a < b + d:
                    d = a - b
            else:
                out.append((b, d, m, v))
        return out

    def render(self):
        for t in self.tracks.values():
            t['notes'] = self.breathe(t['notes'])
            if t.get('split'):
                t['split'] = [self.breathe(ln) for ln in t['split']]
        return np.roll(super().render(), -LEAD, 1)

    def bows(self, name, who, db, notes, pan=0.0, room='room', wet=-9, players=2, ring=.16, auto=None, melody=False, eq=()):
        """Short notes only."""
        notes = fit(who, notes)
        self.track(name, db, short(who, players, ring), pan, room, wet, auto=auto, melody=melody, loose=.003, eq=[('hp', FLOOR[who]), *eq])
        self.play(name, notes)

    def sing(self, name, who, db, notes, pan=0.0, room='hall', wet=-10, players=2, auto=None, melody=False, bite=-3.0, soft=0.0, curve=None, eq=(), least=.20):
        """Start and body of each note: a short take on every note, a held one on those longer than `least` seconds."""
        notes = fit(who, notes)
        curve = curve or dict(attack=.03, release=.22, glide=.01, dip=.06, swell=.22)
        self.track(name, db, held(who, players, soft), pan, room, wet, auto=auto, melody=melody, loose=.003, bend=curve, eq=[('hp', FLOOR[who]), *eq])
        self.play(name, [n for n in notes if n[1] * self.sec >= least])
        if bite is not None:
            self.track(name + ' bite', db + bite, short(who, players, .12), pan, room, wet, auto=auto, melody=melody, loose=.003, eq=[('hp', FLOOR[who]), *eq])
            self.play(name + ' bite', notes)

    def carpet(self, name, who, db, lines, pan=0.0, room='hall', wet=-8, auto=None, trem=True, players=2):
        """Chords held by a group, each line a desk of its own."""
        self.track(name, db, held(TREM[who] if trem else who, players), pan, room, wet, auto=auto, bend=dict(attack=.12, release=.45, glide=.01, dip=.05, swell=.15), eq=[('hp', FLOOR[who])])
        self.parts(name, [fit(who, ln) for ln in lines])

    def struck(self, name, what, db, notes, pan=0.0, room='room', wet=-9, players=1, length=3.0, auto=None, loose=.003, eq=(), tune_=0.0):
        self.track(name, db, drum(what, players, length=length, tune_=tune_), pan, room, wet, drum=True, loose=loose, auto=auto, eq=eq)
        self.play(name, notes)


def shifted(notes, by, v=1.0, lo=0, hi=128):
    return [(b, d, m + by, q * v) for b, d, m, q in notes if lo <= m + by <= hi]


def between(notes, a, z, bar=4):
    return [n for n in notes if a * bar <= n[0] < z * bar]


def beside(lines, other):
    """A held chord never rubs a semitone against the horns: where it would, that desk takes the horn's note."""
    out = []
    for ln in lines:
        new = []
        for b, d, m, v in ln:
            for k in range(int(round(d / 2))):
                t = b + 2 * k
                near_ = {q % 12 for c, e, q, _ in other if c < t + 2 - .01 and c + e > t + .01}
                q = next((m + s for s in (1, -1) if (m + s) % 12 in near_), m) if m % 12 not in near_ else m
                if new and new[-1][2] == q and abs(new[-1][0] + new[-1][1] - t) < .01:
                    new[-1][1] += 2
                else:
                    new.append([t, 2, q, v])
        out.append([tuple(n) for n in new])
    return out


def score_of(name):
    """The song as it is: a function that gives the notes of a track, its harmony and its melody."""
    old = F.PIECES[name]()
    return old, lambda t: sorted(old.tracks[t]['notes']), old.harm


PIECES = {}


def arranged(fn):
    PIECES[fn.__name__.replace('_', '-') + '-recorded'] = fn
    return fn


# ================================================================ ASI
@arranged
def residual():
    """The count stays the count, but people play it: low strings and brass say it, two groups of violins run through it, horns and trumpets carry the melody."""
    old, notes, harm = score_of('residual')
    p = Band('residual', 'Residual, recorded', 174, 48, old.key, old.scale, 'The same count, played by an orchestra: low strings and brass take the steps, horns and trumpets the melody.', True, target=-16.0, air=3.0)
    p.harm, p.stops, p.shape = harm, old.cuts, [(0, -4), (3.9, -1.5), (4, -3), (12, -3), (19.9, -1), (20, -5), (23.9, 0), (24, 0), (39, 0), (40, 1.2), (48, 1.2)]
    song, talk, low = notes('cold'), notes('talk'), notes('sub')
    A, H, Z = [c for c in harm if 16 <= c[0] < 80], [c for c in harm if 80 <= c[0] < 96], [c for c in harm if c[0] >= 96]
    first, second = between(song, 4, 20), between(song, 24, 48)
    # the melody: horns and violas; from bar 12 the violins, from bar 24 the trumpets, from bar 40 all
    p.sing('horns', 'horns', -13, [(b, d, m, v * .86) for b, d, m, v in first] + [(b, d, m, v * .95) for b, d, m, v in second], -.30, 'hall', -10, melody=True, auto=[(0, 0), (19, 0), (24, -3), (48, -3)])
    p.sing('trumpets', 'trumpets', -16.5, [(b, d, m, v * .86) for b, d, m, v in second], .18, 'hall', -12, melody=True, bite=-4, eq=SILK)
    p.sing('violins', 'violins', -18, between(song, 12, 20) + second, -.45, 'hall', -9, melody=True, players=2, eq=SILK)
    p.sing('violas', 'violas', -19, first, .30, 'hall', -9, players=2)
    p.sing('trombones above', 'trombones', -19.5, shifted(between(song, 32, 48), -12, .88), .35, 'hall', -11, soft=.12, eq=SILK)
    # the count in the bass
    p.sing('cellos', 'cellos', -16.5, [(b, max(d, .22), m, v) for b, d, m, v in talk], .35, 'room', -10, bite=1.5, least=.17)
    p.sing('basses', 'basses', -15.5, [(b, max(d, .22), m - 12, v) for b, d, m, v in talk], .15, 'room', -11, bite=0, least=.17, eq=[('ls', 85, 4)])
    p.bows('trombones', 'trombones', -18.5, [(b, d, m, v * (.75 if b < 96 else .86)) for b, d, m, v in talk], .40, 'hall', -12, auto=[(0, -3), (12, -2), (24, 0), (48, 0)], eq=SILK)
    p.bows('tuba', 'tuba', -19.5, [(b, d, near(m % 12, 40), v) for b, d, m, v in low if b >= 96], .10, 'hall', -12)
    # sixteenths: two groups in turn, the loud ones on the count
    left, right = [], []
    for c in A + Z:
        r = near(c[2], 40)
        for k in range(28):
            (right if k % 2 else left).append((c[0] + k / 4, .2, r + (19 if k % 2 else 12), .34 + .60 * (k in westerlund_factions_cold.COUNT)))
    p.bows('run left', 'violas', -19.5, left, -.65, ring=.07, wet=-12)
    p.bows('run right', 'violins', -21.0, right, .65, ring=.07, wet=-12, eq=SILK)
    # the start: the count alone, plucked, then bowed; kettledrums under it
    count = westerlund_factions_cold.COUNT
    ends = (*count[1:], 28)
    for bar, who, db, group in ((0, 'plucked', -15, ('cellos', 'violas')), (2, 'bowed', -14, ('cellos', 'violas', 'violins'))):
        for i, g in enumerate(group):
            n = [(bar * 4 + a / 4, (z - a) / 4 * .6, (52, 59, 64)[k % 3] - (12 if g == 'cellos' else 0), .62 + .05 * k + .08 * (bar > 0)) for k, (a, z) in enumerate(zip(count, ends)) if g != 'violins' or k % 3]
            name = f'{who} {g}'
            if bar:
                p.bows(name, g, db - 1.5, n, (.35, 0, -.4)[i], eq=SILK if g == 'violins' else ())
            else:
                p.track(name, db, short(PLUCK[g], 2, .5), (.35, -.2)[i], 'hall', -9, loose=.003, eq=[('hp', FLOOR[g])])
                p.play(name, n)
    p.track('kettledrums', -15.5, kettles(), -.1, 'hall', -10, drum=True, loose=.002)
    p.play('kettledrums', [(b, .5, 40, .30 + .42 * b / 15) for b, *_ in notes('kick') if b < 16])
    p.play('kettledrums', [(b, .5, near(m % 12, 43), .95 if d > .5 else .74) for b, d, m, _ in low])
    p.play('kettledrums', [(80 + 2 * i, .5, near((53 - 2 * i) % 12, 42), .5 + .05 * i) for i in range(7)])
    # what is under it
    p.sing('floor', 'basses', -22, [(b, d, near(m % 12, 33), v) for b, d, m, v in notes('mass') if d > 1], .1, 'hall', -9, bite=None, curve=dict(attack=.4, release=.8, glide=.01, dip=.05, swell=.1))
    p.carpet('carpet', 'violas', -24, voices(A, 52, 69, 3, song), .25, auto=[(0, 0), (4, -4), (12, 0), (24, 0)])
    p.carpet('carpet low', 'cellos', -22.5, beside(voices(Z, 48, 65, 3, song), song), .30, auto=[(0, 0), (24, -1), (32, 0), (40, 2), (48, 2)])
    # bar 20: a chord that shakes and grows; under it seven steps down. Violas, not violins, and avoid semitone clash with steps down
    fall = [(b, max(d, .3), m, .70) for b, d, m, _ in notes("mid")]
    p.carpet('shiver', 'violas', -22, beside(voices(H, 53, 71, 3), fall), -.3, auto=[(0, 0), (20, -9), (23.8, 1.5), (24, 1.5), (25, 0)])
    p.tracks['shiver']['eq'] = [('hp', FLOOR['violas']), *SILK]
    p.sing('steps down', 'trombones', -16.5, fall, .3, 'hall', -10, soft=.12, bite=-2, eq=SILK)
    p.sing('steps down low', 'basses', -16, shifted(fall, -12), .1, 'hall', -10, bite=0)
    # drums
    p.struck('foot', 'foot', -13.5, [(b, d, m, v * .95) for b, d, m, v in notes('kick') if b >= 16], 0, 'room', -13, length=.9, eq=[('ls', 75, 5)])
    p.struck('snare', 'backbeat', -13.5, [(b, d, m, v * .90) for b, d, m, v in notes('snare')], .1, 'room', -9, length=.8, eq=[('hs', 6000, -3)])
    p.struck('taps', 'snare2', -26, notes('ghost'), .2, 'room', -10, length=.5)
    p.struck('floor drum', 'great', -15, [(b, d, 40, v) for b, d, _, v in notes('fall') if b < 80 or b >= 96], 0, 'hall', -11, players=2, length=2.4)
    p.track('fall', -20, slide('cellos'), .2, 'hall', -10, drum=True, loose=.002, eq=[('hp', 40)])
    p.play('fall', [(b, d, near(m % 12, 43), v) for b, d, m, v in notes('fall') if b < 80 or b >= 96])
    p.struck('gong', 'gong', -21, [(b, d, m, v * .9) for b, d, m, v in notes('drop')], .3, 'hall', -10, length=6)
    p.struck('cymbals', 'cymbals', -25, [(96, 1, 60, .88), (160, 1, 60, .88), (128, 1, 60, .65)], -.3, 'hall', -10, length=3.5, eq=[('hs', 6500, -4)])
    p.track('cymbal roll', -24, swell(NEW + 'susCymb1-cresc-Long_v1'), -.2, 'hall', -10, drum=True, loose=0, eq=[('hs', 6000, -4)])
    p.play('cymbal roll', [(84, 12, 60, 1), (152, 8, 60, .7)])
    return p


# ================================================================ the Extrasolar Union
def road(p, notes, db, loud, late):
    """Horns on both sides of the road; `late`: from this bar on trumpets lead the west side and trombones the east side."""
    west, east = notes('west'), notes('east')
    p.sing('west', 'horns', db, west, -.75, 'hall', -8, melody=True, auto=loud)
    p.sing('east', 'horns', db - 1.5, east, .75, 'hall', -8, auto=loud)
    p.sing('west trumpets', 'trumpets', db - 1.5, between(west, late, 99), -.35, 'hall', -10, melody=True, bite=-1, auto=loud)
    p.sing('east trombones', 'trombones', db - 2, between(east, late, 99), .45, 'hall', -10, soft=.05, auto=loud)


def volleys(p, notes, db, auto=None, brass=0):
    """Four short notes in a row: cellos and basses, with trombones from bar `brass` on. The bows of one group change after each note, so two desks take turns."""
    talk = notes('talk')
    for i, (who, pan) in enumerate((('cellos', .45), ('basses', .20))):
        n = shifted(talk, -12 * i)
        p.bows(who, who, db - i, [(b, d, m, v * .95) for b, d, m, v in n], pan, 'room', -10, players=3, ring=.09, auto=auto, eq=[('ls', 85, 3)] if i else ())
    long = [x for x in talk if x[1] > .3]
    if long:
        p.sing('volley end', 'cellos', db - 3, long, .35, 'room', -10, bite=None, auto=auto)
    p.bows('low brass', 'trombones', db - 3, [(b, d, m, v * .9) for b, d, m, v in talk if b >= brass * 4], .30, 'hall', -13, players=1, ring=.07, auto=auto)


def street(p, notes, db, auto=None, room='hall', wet=-13):
    """Four snare drums side by side, four recordings, four drummers."""
    for i, pan in enumerate((-.9, -.32, .32, .9)):
        p.struck(f'rank {i + 1}', f'snare{i + 1}', db - (0, .5, 0, 1)[i], notes(f'rank{i}'), pan, room, wet, length=.45, loose=.005, auto=auto, eq=[('hp', 130), ('peak', 2400, -2, .7)])


def ground(p, notes, db, players=3, auto=None):
    """The large drums and what stands under the band."""
    p.struck('great drums', 'great', db, notes('great'), 0, 'hall', -12, players=players, length=2.2, auto=auto, eq=[('ls', 70, 5)])
    p.struck('tenors', 'tenors', db - 6, notes('great'), .1, 'hall', -10, players=3, length=1.4, auto=auto)
    low = [n for n in notes('sub')]
    p.sing('bottom', 'basses', db - 3.5, [(b, d, near(m % 12, 33), v * .9) for b, d, m, v in low], .15, 'room', -11, bite=-1, least=.15, auto=auto, eq=[('ls', 85, 4)])
    p.sing('bottom brass', 'tuba', db - 6, [(b, d, near(m % 12, 40), v * .8) for b, d, m, v in low], .05, 'hall', -13, players=1, bite=-3, least=.15, auto=auto)
    p.track('kettledrums', db - 3, kettles(), -.15, 'hall', -11, drum=True, loose=.002, auto=auto)
    p.play('kettledrums', [(b, .5, near(m % 12, 43), .92 if d > .9 else .7) for b, d, m, _ in low])


def crowns(p, notes, at=(), rolls=()):
    p.struck('gong', 'gong', -21, [(b, d, m, v * .92) for b, d, m, v in notes('drop')], .3, 'hall', -10, length=6)
    if at:
        p.struck('cymbals', 'cymbals', -22, [(4 * b, 1, 60, v) for b, v in at], -.3, 'hall', -10, length=3.5)
    if rolls:
        p.track('cymbal roll', -21, swell(NEW + 'susCymb1-cresc-Long_v1'), -.2, 'hall', -10, drum=True, loose=0)
        p.play('cymbal roll', [(4 * (b - n), 4 * n, 60, v) for b, n, v in rolls])


@arranged
def four_abreast():
    """Four snare drums, one after the other. Large drums walk under them, horns stand on both sides of the road. Trumpets come for the last eight bars only."""
    old, notes, harm = score_of('four-abreast')
    p = Band('four-abreast', 'Column of Four, recorded', 174, 32, old.key, old.scale, 'One snare drum, then two, three, four. Large drums walk under them, and horns stand on both sides of the road.', True, target=-16.5, air=3.0)
    p.harm, p.stops, p.shape = harm, old.cuts, [(0, -7), (4, -6), (8, -4), (12, -3), (16, -1.5), (19.9, -1), (20, -4), (23.9, -1), (24, .5), (32, .5)]
    street(p, notes, -17)
    ground(p, notes, -11.5)
    volleys(p, notes, -17, [(0, -4), (8, -3), (16, 0), (32, 0)], brass=12)
    road(p, notes, -12, [(0, 0), (16, .5), (20, 0), (32, 0)], 24)
    A, Z = [c for c in harm if 32 <= c[0] < 80], [c for c in harm if c[0] >= 96]
    song = notes('west')
    horns = song + notes('east')
    p.carpet('carpet', 'cellos', -23, beside(voices(A, 45, 62, 3), horns), .3, auto=[(0, -6), (8, -6), (16, 0), (32, 0)])
    p.carpet('shiver', 'violas', -20.5, [[(80, 16, m, .8)] for m in (50, 57, 62)], .1, auto=[(0, 0), (20, -8), (23.8, 3), (24, 3), (25, 0)])
    p.carpet('wall', 'violins', -20, beside(voices(Z, 64, 81, 3, song), horns), -.4)
    p.carpet('wall low', 'violas', -21, beside(voices(Z, 52, 67, 3, song), horns), .2)
    crowns(p, notes, ((24, .95), (28, .7)), ((24, 3, 1),))
    return p


def full_fight(p, notes, db=-12.0):
    """What Forced March and The Line Advances share: the drums of the fight and the group of strings that sings where the choir sang."""
    p.struck('foot', 'foot', db, notes('kick'), 0, 'room', -13, length=.9, eq=[('ls', 75, 4)])
    p.struck('snare', 'backbeat', db - 2, [(b, d, m, v * .95) for b, d, m, v in notes('snare')], .05, 'room', -10, length=.8)


@arranged
def by_right():
    """The snares never stop. Where a choir sang, the strings sing: four lines, first held, then bowed fast in place."""
    old, notes, harm = score_of('by-right')
    p = Band('by-right', 'Forced March, recorded', 174, 48, old.key, old.scale, 'Four snare drums that never stop, low bows that fire four at a time, and horns that come late from both sides.', True, target=-16.0, air=3.0)
    p.harm, p.stops, p.shape = harm, old.cuts, [(0, -3), (3.9, -2), (4, -3), (12, -2), (19.9, -1.5), (20, -4.5), (23.9, 0), (24, -.3), (39, -.3), (40, 1), (48, 1)]
    street(p, notes, -18)
    ground(p, notes, -12.5)
    full_fight(p, notes)
    volleys(p, notes, -16.5, brass=24)
    road(p, notes, -13, [(0, 0), (11, 0), (12, 3.5), (16, 2), (20, 2), (24, 0), (40, 0), (44, 1.2), (48, 1.2)], 24)
    lines = old.tracks['state']['split']
    for i, (who, pan, db) in enumerate((('cellos', .35, -21), ('violas', .15, -21), ('violas', -.1, -21), ('violins', -.45, -19.5))):
        line = sorted(lines[i])
        p.sing(f'state {i + 1}', who, db, [n for n in line if n[0] < 80], pan, 'hall', -7, bite=None, curve=dict(attack=.16, release=.6, glide=.02, dip=.08, swell=.2))
        p.carpet(f'state shakes {i + 1}', who, db + .5, [[n for n in line if n[0] >= 80]], pan, auto=[(0, 0), (20, -8), (23.8, 3), (24, 1), (40, 2.5), (48, 2.5)])
    p.carpet('state high', 'violins', -20.5, [[(b, d, m + 12, v) for b, d, m, v in sorted(lines[k]) if b >= 160] for k in (2, 3)], -.6)
    crowns(p, notes, ((4, .7), (24, .95), (32, .7), (40, .95)), ((24, 3, 1), (40, 2, .7)))
    return p


@arranged
def the_line_advances():
    """Double time, and nobody waits. After the quiet all stands one step higher, and the trumpets lead."""
    old, notes, harm = score_of('the-line-advances')
    p = Band('the-line-advances', 'The Line Advances, recorded', 174, 48, old.key, old.scale, 'All four snare drums at double time under horns that no longer wait. After the quiet it stands one step higher, with trumpets.', True, target=-16.0, air=3.0)
    p.harm, p.stops, p.shape = harm, old.cuts, [(0, -5), (3.9, -2), (4, -3), (12, -2), (19.9, -1), (20, -5), (23.9, 0), (24, -.3), (39, -.3), (40, 1), (48, 1)]
    street(p, notes, -18)
    ground(p, notes, -12.5)
    full_fight(p, notes)
    volleys(p, notes, -16.5, brass=24)
    road(p, notes, -13, [(0, 0), (11, 0), (12, 2), (20, 2), (24, 0), (40, 0), (44, 1), (48, 1)], 24)
    lines = old.tracks['state']['split']
    for i, (who, pan, db) in enumerate((('cellos', .35, -21), ('violas', .15, -21), ('violas', -.1, -21), ('violins', -.45, -19.5))):
        line = sorted(lines[i])
        p.carpet(f'state shakes {i + 1}', who, db, [[n for n in line if n[0] < 16 or n[0] >= 80]], pan, auto=[(0, -6), (3.8, 3), (4, 0), (20, -8), (23.8, 4), (24, 0), (40, 2), (48, 2)])
        p.sing(f'state {i + 1}', who, db, [n for n in line if 16 <= n[0] < 80], pan, 'hall', -8, bite=None, curve=dict(attack=.12, release=.5, glide=.02, dip=.08, swell=.2))
    song = notes('west')
    p.sing('violins above', 'violins', -17, between(song, 12, 20) + between(song, 32, 48), -.5, 'hall', -9, melody=True, bite=-3)
    crowns(p, notes, ((4, .95), (24, .95), (32, .7), (40, .95)), ((4, 2, .8), (24, 3, 1), (40, 2, .7)))
    return p


def main():
    if not C.BANK:
        sys.exit('These songs need recordings: --bank SAMPLES')
    W.PIECES.clear()
    W.PIECES.update(PIECES)
    W.main()


if __name__ == '__main__':
    main()
