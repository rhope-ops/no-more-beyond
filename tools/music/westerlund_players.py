#!/usr/bin/env python3
"""More recorded players for the songs: a concert grand, wine glasses, a vibraphone under a bow, a quiet organ, hi-hats, toms. Imported by the songs; it plays nothing alone.

They come from the second library of Versilian Studios, VCSL (CC0, https://github.com/sgossner/VCSL). A copy of it lies beside SAMPLES, in a folder named `vcsl`.
Neither library is ever in this repository. Neither has a choir. What sang in a space without walls is a wet finger on a glass, a bow on a vibraphone, soft flutes and horns.
"""
import re
import numpy as np
import westerlund_calm as C
import westerlund_orchestra as O
from westerlund_calm import F32, SR, V, stretch
from westerlund_orchestra import DRUMS, FLOOR, HELD, SHORT, SPAN, placed, stroke

MORE = '../vcsl/'
IDIO, SKIN = MORE + 'Idiophones/', MORE + 'Membranophones/Struck Membranophones/'
STRUCK, KEYS = IDIO + 'Struck Idiophones/', MORE + 'Chordophones/Zithers/'
HAT, TOM = STRUCK + 'Hi-Hat Cymbal/HiHat_', SKIN + 'Tom {}/Mallet/Tom{}_HitM_v{}_rr{}_Mid'
# who: folder, letters of the file name before the note, semitones from the name to the sound, reach, what is under its lowest note
LINES = dict(glass=(IDIO + 'Friction Idiophones/Wine Glasses/Sustains/Slow', r'glass\d', 24, (66, 98), 400), bowed=(STRUCK + 'Vibraphone/Bowed', 'Vibes_bowed', 24, (53, 92), 150),
             soft_organ=(MORE + 'Aerophones/Edge-blown Aerophones/Pipe Organ/Quiet', 'NT5_Man3Quiet', 24, (33, 96), 55), harmonica=(MORE + 'Aerophones/Free Aerophones/Harmonica-Hohner-Special20-C/Sustains/Vib', 'Hohner', 24, (59, 97), 200),
             soft_pedal=(MORE + 'Aerophones/Edge-blown Aerophones/Pipe Organ/Quiet Pedal', 'NT5_PedalQuiet', 24, (20, 66), 22))

DRUMS.update(
    tambourine=[tuple(f'Percussion/Tamb1-Hit_v{v}_rr{r}_Sum' for r in (1, 2)) for v in (1, 2)],
    claps=[tuple(STRUCK + f'Claps/Clap_rr{r}' for r in range(1, 7))],
    frame=[tuple(SKIN + f'Frame Drum/HDrumL_Hit_v{v}_rr{r}_Sum' for r in (1, 2)) for v in (2, 3)],
    bones=[(f'Percussion/LogDrumLo_MedM_v{v}_rr1_Sum', f'Percussion/LogDrumHi_MedM_v{v}_rr1_Sum', f'Percussion/LogDrumLo_MedM_v{v}_rr2_Sum') for v in (1, 2, 3)],
    hat=[(HAT + 'HitC_v1_rr1_Mid', HAT + 'HitC_v1_rr2_Mid'), (HAT + 'HitC_v2_rr1_Mid', HAT + 'HitC_v2_rr2_Mid'), (HAT + 'HitC_v3_rr1_Mid', HAT + 'HitC_v3_rr2_Mid'), (HAT + 'HitC_v4_rr1_Mid', HAT + 'HitC_v4_rr2_Mid')],
    open_hat=[(HAT + 'HitLoose_rr1_Mid', HAT + 'HitLoose_rr2_Mid'), (HAT + 'HitO_rr1_Mid', HAT + 'HitO_rr2_Mid')],
    high_tom=[tuple(TOM.format(1, 'H', v, r) for r in (1, 2)) for v in (2, 3, 4)],
    low_tom=[tuple(TOM.format(2, 'L', v, r) for r in (1, 2)) for v in (2, 3, 4)],
    shaker=[(STRUCK + 'Shaker, Large/LShaker_Shake1D_rr2_Mid', STRUCK + 'Shaker, Large/LShaker_Shake1D_rr3_Mid'), (STRUCK + 'Shaker, Large/LShaker_Hit_rr1_Mid', STRUCK + 'Shaker, Large/LShaker_Hit_rr2_Mid')])


def note(name, up):
    m = re.search(r'(?:^|_)([A-G])(#?)(-?\d)', name)
    return C.KEYS[m[1]] + len(m[2]) + 12 * int(m[3]) + up


def shelf():
    """Puts the players of the second library on the list of recordings."""
    for who, (folder, start, up, reach, floor) in LINES.items():
        if who not in C.MEMORY:
            rows = [(note(f.name, up), 1, f) for f in sorted((C.BANK / folder).glob('*.wav')) if re.match(start, f.name)]
            if not rows:
                raise SystemExit(f'No recordings in {C.BANK / folder}')
            C.MEMORY[who] = rows
        HELD[who], SHORT[who], SPAN[who], FLOOR[who] = who, who, reach, floor


def struck_keys(folder, up, layers, dark, ring, most=99):
    """An instrument with one recording for each second or third key. `dark`: nothing above it (Hz). `ring`: how long the string sounds after the written end (s)."""
    rows = []
    for f in sorted((C.BANK / folder).glob('*.wav')):
        k = next(i for i, s in enumerate(layers) if s in f.name) if any(s in f.name for s in layers) else None
        if k is not None and not f.name.startswith('b2_'):  # one file of the zither has its name in small letters; its neighbour does the work
            rows.append((note(f.name, up), k, f))

    def play(m, d, v, seed, **_):
        want = min(most, int(min(v, .999) * len(layers)))
        root, _, f = min(rows, key=lambda r: (abs(r[0] - m), abs(r[1] - want), str(r[2])))
        x, half, _ = stroke(f)
        q = 2 ** ((m - root) / 12)
        n = min(int(x.shape[1] / q), int((d + ring) * SR))
        y = placed(stretch(x, q, 0, n), int(half / q))
        return V.fade(V.eq(y, ('lp', dark, 0, .6)) * v ** 1.2, .0004, min(ring * .85, y.shape[1] / SR * .9))
    return play


def grand(dark=2600, ring=3.0, most=0):
    """A concert grand, played softly. The softest of its layers and a low roof give the sound of felt; `most` lets louder layers in."""
    return struck_keys(KEYS + 'Grand Piano, Steinway B/Sus', 12, ('_vl2_', '_vl3_', '_vl4_'), dark, ring, most)


def vibes(dark=5000, ring=2.5):
    return struck_keys(STRUCK + 'Vibraphone/Soft Mallets', 24, ('_v1_', '_v2_'), dark, ring)


def chimes(dark=5000, ring=5.0):
    """Hand chimes: a bell without its blow."""
    return struck_keys(STRUCK + 'Hand Chimes', 24, ('_main',), dark, ring)


def strum(dark=6000, ring=1.2):
    """A strumstick, plucked with the fingers: three strings on a stick."""
    return struck_keys(MORE + 'Chordophones/Composite Chordophones/Strumstick/Finger', 24, ('_vl1_', '_vl2_', '_vl3_'), dark, ring)


def zither(dark=5200, ring=4.5):
    """A dan tranh: sixteen steel strings on a hollow board."""
    return struck_keys(KEYS + 'Dan Tranh/Normal', 24, ('_mf_', '_f_', '_ff_'), dark, ring)


def tolls(dark=3500, ring=6.0):
    """Tubular bells, far away."""
    return struck_keys(STRUCK + 'Tubular Bells 1', 24, ('_pp', '_p_', '_f'), dark, ring, 1)


def kit(p, notes, db=0.0, hats=-29.0, hat_roof=9000):
    """What a drum machine did: two-step drums on a muted great drum, a snare at its rim, real hi-hats."""
    p.struck('foot', 'foot', -13.5 + db, notes('kick'), 0, 'room', -13, length=.9, eq=[('ls', 75, 5)])
    p.struck('snare', 'backbeat', -14 + db, [(b, d, m, v * .86) for b, d, m, v in notes('snare')], .05, 'room', -9, length=.8, eq=[('hs', 6000, -2)])
    if notes('ghost'):
        p.struck('taps', 'snare2', -26 + db, notes('ghost'), .2, 'room', -10, length=.4)
    if notes('hats'):
        p.struck('hats', 'hat', hats, [(b, d, m, v * .8) for b, d, m, v in notes('hats')], .25, 'room', -13, length=.25, eq=[('hp', 400), ('hs', hat_roof, -4)])


def low(p, sub, talk=(), db=0.0, talk_from=0, curve=None):
    """The low end: basses, tuba and kettledrums say the floor; cellos, basses and trombones speak between the drums."""
    p.sing('bottom', 'basses', -16 + db, [(b, d, tone(m, 33), v * .9) for b, d, m, v in sub], .10, 'room', -11, bite=-1, least=.15, eq=[('ls', 85, 4)])
    p.sing('tuba', 'tuba', -19 + db, [(b, d, tone(m, 40), v * .85) for b, d, m, v in sub], .05, 'hall', -12, players=1, bite=-3, least=.15)
    if talk:
        p.sing('cellos', 'cellos', -16.5 + db, [(b, max(d, .2), m, v) for b, d, m, v in talk], .35, 'room', -10, bite=1.5, least=.17, curve=curve)
        p.bows('basses', 'basses', -16.5 + db, [(b, d, m - 12, v) for b, d, m, v in talk], .15, 'room', -11, players=3, ring=.12, eq=[('ls', 85, 4)])
        p.bows('low brass', 'trombones', -19.5 + db, [(b, d, m, v * .9) for b, d, m, v in talk if b >= talk_from], .40, 'hall', -12, players=2, ring=.10)


def tone(m, around):
    return O.near(int(round(m)) % 12, around)


def kettle(p, notes, db=-17.0):
    p.track('kettledrums', db, O.kettles(), -.15, 'hall', -10, drum=True, loose=.002)
    p.play('kettledrums', [(b, .5, tone(m, 43), .85 if d >= .6 else .66) for b, d, m, _ in notes])


def breather():
    """A didgeridoo: one long breath in a wooden tube, tuned to the note. A bark opens the hard ones."""
    long = [(37.0, 'Sus2'), (37.0, 'Sus3'), (37.5, 'Sus8')]
    folder = C.BANK / (MORE + 'Aerophones/Lip Aerophones/Didgeridoo')

    def play(m, d, v, seed, **_):
        root, name = long[seed % 3]
        x, half, _ = stroke(folder / f'Didgeridoo1_{name}_Main.wav')
        n = int((d + .25) * SR)
        y = stretch(x, 2 ** ((m - root) / 12), int((.2 + .1 * (seed % 7)) * SR), n)
        e = np.minimum(1, np.arange(y.shape[1]) / (.05 * SR)) * (.6 + .4 * np.clip(np.arange(y.shape[1]) / max(1, n), 0, 1))
        return placed(V.fade(y * (e * v).astype(F32), .003, .2), 0)
    return play


def gliding(who, players=1, soft=0.0):
    """One long bow or breath whose pitch moves without a step, as far and as slowly as the phrase asks. The held part of one recording goes round, cross-faded, and is read faster or slower."""
    def play(c, seed, **_):
        r, out = V.RNG(seed), np.zeros((2, c.n), F32)
        middle = float(np.median(69 + 12 * np.log2(c.f / 440)))
        for k in range(players):
            root, f = C.pick(HELD.get(who, who), middle, .55 - soft, k, int(r.integers(8)))
            x, end, off = C.take(f, root)
            a, b = int(.25 * SR), max(int(.35 * SR), int(end - .2 * SR))
            body = x[:, a:min(b, x.shape[1])]
            w = min(int(.3 * SR), max(1, body.shape[1] // 3))
            speed = c.f / V.hz(root + off / 100) * 2 ** (r.normal(0, 4) * (players > 1) / 1200)
            t = np.cumsum(speed) + r.uniform(0, .5) * SR
            loop = max(1, body.shape[1] - w)
            fade = np.linspace(0, 1, w, dtype=F32)
            ring = body[:, :loop].copy()
            if loop >= w:
                ring[:, :w] = body[:, :w] * fade ** .5 + body[:, loop:loop + w] * (1 - fade) ** .5
            q = t % loop
            i = q.astype(int)
            g = (q - i).astype(F32)
            y = ring[:, i] * (1 - g) + ring[:, (i + 1) % loop] * g
            pan = .5 * (k / max(1, players - 1) - .5) * 2 if players > 1 else 0
            out += y * np.array([[1 - max(0, pan)], [1 + min(0, pan)]], F32) / players ** .5
        return V.fade(out * c.a.astype(F32), .0025, .004)
    play.line = True
    return play
