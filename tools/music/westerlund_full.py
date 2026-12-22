#!/usr/bin/env python3
"""Westerlund round 2 music: eight full-length tracks grown from the chosen sketches, and four new sketches.

  python3 tools/music/westerlund_full.py [--only syzygy.full,perihelion.cold2] [--out DIR] [--list]

Writes OUT/<cue>.full.mp3 or OUT/<cue>.<direction>.2.mp3 (44.1 kHz stereo; full tracks at most 1.9 MB, 66 to 79 kbps on
average, so that the content check can scan one before an upload; new sketches 128 kbps) and OUT/measure/<piece>.json.
Voices, engine and mastering come from westerlund_music.py. A full track is one ring buffer, so its end runs into its start.
measure: level, peak and balance as westerlund_music.measure, plus `clash` (share of the melody's sounding time, in notes of one
beat or more, that is a semitone from a chord note without being a chord note itself), `gaps` (silences over 1.5 s: [start, length])
and `arc` (loudness in 16 equal parts, dB). The numbers do not show that a piece sounds good.
"""
import argparse, json, subprocess, sys, zlib
from pathlib import Path
import numpy as np
import scipy.fft as sf
sys.path.insert(0, str(Path(__file__).resolve().parent))
import westerlund_music as W
from westerlund_music import (S, T, F, R, SR, RNG, db, env, stretch, moved, roll, breakbeat, glass, bell, ebow, string_pluck, spectral, creature, swarm,
                              pressure, timpani, saw_lead, swell_in, long_brass, v_horn, v_brass, v_choir, v_spiccato, KICK, GHOST,
                              P_HOOK, P_HOME, P_LIFT, LF, LFM, NP, NM, NM2, ZT, ZR, ZH, EX, EXH, TP, TP2, TPF, TPR, FB, FBH, ostinato, shepard_ring)


def shaped(x, gain):
    """As westerlund_music.shaped, in single precision and with a fast transform: a full track has 9 million samples."""
    n = x.shape[-1]
    return sf.irfft(sf.rfft(x.astype(np.float32), axis=-1) * gain(np.fft.rfftfreq(n, 1 / SR)).astype(np.float32), n, axis=-1).astype(np.float32)


def circular_reverb(x, name, hp=170):
    n, ir = x.shape[1], W.room_ir(name)
    ring = np.zeros((2, n), np.float32)
    for k in range(0, ir.shape[1], n):
        seg = ir[:, k:k + n]
        ring[:, :seg.shape[1]] += seg
    g = W.high(hp)(np.fft.rfftfreq(n, 1 / SR)).astype(np.float32)
    return sf.irfft(sf.rfft(x, axis=1) * sf.rfft(ring, axis=1) * g, n, axis=1).astype(np.float32)


W.shaped, W.circular_reverb = shaped, circular_reverb


class Piece(W.Piece):
    def __init__(self, bpm, beats, key, idea, combat=False):
        super().__init__(bpm, beats, key, idea, '', combat)
        self.loop_n, self.ch, self.memo = sf.next_fast_len(self.loop_n, True), [], {}

    def chord(self, beat, length, notes):
        self.ch.append((beat, beat + length, {m % 12 for m in notes}))

    def once(self, key, make):
        """A repeated note is made one time."""
        if key not in self.memo:
            self.memo[key] = make()
        return self.memo[key]

    def mel_ratio(self, lead, rest):
        out, N = [], 1 << 17
        for b, m, d in self.notes[::max(1, len(self.notes) // 160)]:
            a, k = self.s(b) + int(.02 * SR), int(np.clip(self.s(d), 4096, 2.5 * SR))
            idx, f = np.arange(a, a + k) % self.loop_n, np.fft.rfftfreq(N, 1 / SR)
            sel, w = (f > S.hz(m) * .9) & (f < S.hz(m) * 4.4), np.hanning(k)
            pw = [sum((np.abs(sf.rfft(x[c][idx] * w, N)[sel]) ** 2).sum() for c in range(2)) + 1e-12 for x in (lead, rest)]
            out.append(10 * np.log10(pw[0] / pw[1]))
        return np.array(out)

    def clash(self):
        bad = tot = 0.0
        for b, m, d in self.notes:
            if d < 1:
                continue
            for a, z, pcs in self.ch:
                o = min(b + d, z) - max(b, a)
                if o > .5:
                    tot += o
                    bad += o * (m % 12 not in pcs and bool({(m + 1) % 12, (m - 1) % 12} & pcs))
        return round(bad / tot, 3) if tot else None


def pn(bright=.6, tail=1.5):
    return lambda m, d, v, i: F.piano([m], d + tail, v, i, bright=bright)


def hum(p, name, root, b, d, a=2.5, r=3.0, cut=140):
    n = int(d * p.beat * SR)
    p.put(name, S.lp(S.mono_saw(root, n / SR, int(b), unison=1), cut) * env(n, a, r), b)


def drum_kit(p, tone, ghosts=(1, 1.5, 2)):
    """Snare and ghost snares whose bodies ring at `tone` hertz and its harmonics, so the drums stand in the key."""
    return F.dnb_snare(2, tone, 7000), [S.snare(.09, tone * g, .8, 20 + j, 7500) for j, g in enumerate(ghosts)]


# ============================================================ 1. Perihelion, full (from Line of Battle)
P_TENSE = T.TENSE
P_B = [[(0, 71, 8), (8, 72, 4), (12, 71, 12), (24, 68, 8)], [(0, 72, 8), (8, 74, 4), (12, 72, 12), (24, 69, 8)],
       [(0, 71, 8), (8, 74, 4), (12, 76, 12), (24, 80, 8)], [(0, 81, 12), (12, 77, 4), (16, 74, 8), (24, 76, 8)]]


def perihelion_full():
    p = Piece(140, 464, 'A minor, C minor, a dark middle over E, home', 'A duel in seven parts: the engine wakes, brass throws the melody, the floor drops out, and it comes back at double speed.', True)
    p.stem('kick', -11); p.stem('snare', -15, 'hall', .3); p.stem('hats', -27); p.stem('tops', -27, 'dry', .2)
    p.stem('bass', -15, duck=.75, lp=5000); p.stem('sub', -15, duck=.6); p.stem('organ', -23, 'nave', .4, duck=.3, auto=[(0, -4), (30, 0), (232, -6), (262, 0), (440, 0), (464, -4)])
    p.stem('arp', -25, 'room', .25, echo=(.75, .4, .3), auto=[(0, -10), (30, 0), (464, -10)]); p.stem('choir', -22, 'nave', .5); p.stem('hook', -15, 'hall', .35, lead=True)
    p.stem('piano', -19, 'nave', .5, lead=True); p.stem('braam', -15, 'nave', .5); p.stem('taiko', -17, 'hall', .4); p.stem('rise', -27, 'hall', .4)
    ks, sn = S.kick(1.25, .4, 46, .7, 2.4), S.mix(F.dnb_snare(5, 164.8, 5200), S.clap())
    oh, ch, tk = S.hat(.2, 4, 7500, .5), S.hat(.05, 5, 9500, .3), S.taiko(1.3, 44, 8)
    ch4 = [(b0 + i * 16, h[i % 4], kind) for b0, h, kind, n in ((0, P_HOME, 'in', 2), (32, P_HOME, 'A', 4), (96, P_LIFT, 'A2', 4), (160, P_TENSE, 'B', 4), (224, P_HOME, 'low', 3),
                                                              (272, P_HOME, 'fast', 4), (336, P_LIFT, 'top', 4), (400, P_HOME, 'last', 4)) for i in range(n)]
    for i, (b, (root, notes), kind) in enumerate(ch4):
        p.chord(b, 16, notes + [root])
        end = b in (80, 144, 208, 320, 384)
        if kind in ('A', 'A2', 'fast', 'top') or (kind == 'last' and b < 432):
            p.kick('kick', ks, [b + q for q in range(16) if not (end and q > 13)])
            p.hits('snare', sn, [b + q for q in range(1, 16, 2) if not (end and q > 11)])
            p.hits('hats', oh, [b + q + .5 for q in range(16)], pan=.15); p.hits('hats', ch, [b + q + o for q in range(16) for o in (.25, .75)], .4, -.25)
            if end:
                roll(p, 'snare', b + 12, 4, .12, .8)
        elif kind == 'B':  # half time: the weight drops to every fourth beat
            p.kick('kick', ks, [b, b + 2.5, b + 8, b + 9.5, b + 10.5]); p.hits('snare', sn, [b + 4, b + 12], 1.1); p.hits('hats', oh, [b + q for q in (2, 6, 10, 14)], .7, .2)
        elif kind == 'in':
            p.kick('kick', ks, [b + q for q in ((0, 8, 14) if b == 0 else range(0, 14, 2))], .8)
        if kind == 'fast':
            for bar in range(b, b + 16, 4):
                for s, v in GHOST:
                    p.put('tops', S.snare(.09, 330, .8, 20 + s, 7500), bar + s / 4, v, .3 * np.sin(s))
        if kind not in ('low',):
            p.hits('taiko', tk, [b, b + 7.5, b + 8] if kind != 'in' else [b, b + 8], [1, .5, .8])
        if kind in ('A', 'A2', 'fast', 'top', 'last'):
            for s in range(32):
                if end and s > 27 or kind == 'last' and b >= 432 and s % 8:
                    continue
                up = 12 if kind in ('fast', 'top') and s % 8 in (3, 6) else 0  # the bass learns to jump in the second half
                m = root - (0 if s % 2 else 12) + (7 if up and s % 16 == 14 else up)
                p.put('bass', p.once(('b', m, s % 2), lambda: F.octave_bass(p, m, .42, .95 if s % 2 else .8, s)), b + s / 2)
            for q in range(16):
                p.put('sub', p.once(('s', root), lambda: T.sub_note(p, root - 12, .9)), b + q)
        elif kind == 'B':
            for o, d in ((0, 2.3), (2.5, 5), (8, 1.4), (9.5, .9), (10.5, 5)):
                p.put('sub', T.sub_note(p, 28, d), b + o); p.put('bass', F.round_bass(40 + (1 if i % 4 == 1 and o == 10.5 else 0), d * p.beat, 'analog', i), b + o, 1.1)
        else:
            hum(p, 'sub', root - 12 + (12 if root < 41 else 0), b, 15.5, 1, 1)
        for s in range(64):
            if kind in ('in', 'fast', 'top', 'A2') or (kind == 'last' and b < 448):
                m = notes[(0, 2, 1, 3, 2, 1, 3, 0)[s % 8]] + 12
                p.put('arp', p.once(('a', m, s % 4), lambda: T.pluck(p, m, .22, .9 if s % 4 == 0 else .5, s, .2)), b + s / 4, 1, .5 * np.sin(s * .8))
        if kind not in ('fast',):
            p.put('organ', S.organ((notes if kind != 'low' else notes[:3]) + [notes[0] - 12], 15.6 * p.beat, 'full' if kind in ('A', 'A2', 'top') else 'principal' if kind != 'low' else 'flute', i, .2, .8), b)
        if kind in ('A2', 'top', 'low', 'B'):
            p.put('choir', F.choir_chord(notes[:3], 15 * p.beat, 'oo' if kind in ('low', 'B') else 'ah', i, 5, .5, 1.0)[0], b, .6 if kind in ('low', 'B') else 1)
    B2 = lambda m, d, v, i: F.synth_brass(m, d, v, i, 1.8)
    horn, brass, dark = v_horn(.8, .15, .8), v_brass(1.5, .03), lambda m, d, v, i: F.darksaw(m, d, v, i, cut=700, env=2600)
    p.play('hook', stretch([P_HOOK[0][:4]], [16], .5, -12, .6), horn)
    for b0, sh in ((32, -12), (96, -9), (336, -9)):
        ev = stretch(P_HOOK, [b0 + 16 * k for k in range(4)], .5, sh)
        p.play('hook', ev, brass); p.play('hook', moved(ev, 12, .4), dark)
        if b0 != 32:
            p.play('hook', [(b, T.third_below(m - (sh + 12), 3 if (b - b0) >= 48 else 0) + sh + 12, d, .45) for b, m, d, v in ev if d >= 1.5], B2)
    p.play('piano', stretch([T.ANS_A, T.ANS_C], [96, 128], .5, 3, .7), pn(.9)); p.play('piano', stretch([T.ANS_A2, T.ANS_C2], [336, 368], .5, 3, .7), pn(.9))
    p.play('hook', stretch(P_B, [160, 176, 192, 208], .5, -12), horn); p.play('hook', moved(stretch(P_B, [160, 176, 192, 208], .5, -12), -12, .6), v_brass(.8, .08))
    p.play('piano', stretch(P_HOOK[:2], [224, 240], .5, -12), pn(.5, 2)); p.play('piano', [(256, 74, 1.5, .9), (257.5, 79, 1.5, .9), (259, 81, 1, 1), (261, 83, 9, 1)], pn(.5, 2))
    # the hook at its first-game speed, thrown between saw and brass
    p.play('hook', stretch(P_HOOK, [272, 280, 288, 296], .25), lambda m, d, v, i: saw_lead(m, d, i))
    p.play('hook', stretch(P_HOOK, [304, 312, 320, 328], .25, -12), brass); p.play('hook', stretch(P_HOOK, [304, 312, 320, 328], .25, 0, .5), lambda m, d, v, i: saw_lead(m, d, i))
    p.play('hook', stretch(P_HOOK[:3], [400, 416, 432], .5, -12, .8), horn); p.play('piano', [(448, 76, 3, .8), (451, 80, 3, .7), (454, 83, 8, .7)], pn(.5, 3))
    for b, m in ((32, 45), (96, 48), (160, 40), (192, 40), (336, 48), (400, 45)):
        p.put('braam', F.braam(m, 3.2, 4), b)
    roll(p, 'snare', 264, 8, .06, .9)
    p.put('rise', F.shepard(16 * p.beat, 0), 256); p.put('rise', F.shepard(16 * p.beat, 1), 80); p.put('rise', F.shepard(16 * p.beat, 2), 320)
    p.drive, p.glue = .8, .4
    return p


# ============================================================ 2. The Long Fall, full (from Cold Frontier)
def fall_full():
    p = Piece(66, 232, 'D minor; the fall stops once, on F major', 'A piano falls down a shaft, a cello falls with it; for a moment something catches them, and then it lets go.')
    p.solo = True
    p.stem('piano', -18, 'void', .55, lead=True); p.stem('run', -27, 'void', .5); p.stem('cello', -20, 'hall', .5, lead=True); p.stem('bass', -23, 'hall', .4); p.stem('glass', -32, 'void', 1.0); p.stem('floor', -25)
    p.stem('strings', -21, 'nave', .5, auto=[(0, -6), (130, -6), (150, -3), (168, -3), (196, 2), (199, 2), (206, -8), (232, -6)]); p.stem('choir', -24, 'nave', .6); p.stem('timp', -21, 'nave', .4)
    rng = RNG(5)

    def chords(b0, step, lo=0, hi=8):
        return [(b0 + (i - lo) * step, i, *LF[i]) for i in range(lo, hi)]
    hum(p, 'floor', 38, 0, 9)
    p.play('piano', [(2, 57, 5, .5)], pn(.4, 3))
    for b, i, root, notes in chords(8, 8):  # the shaft, alone
        p.chord(b, 8, notes + [root])
        p.play('piano', [(b + o + rng.uniform(-.03, .05) * (o > 0), m, d, v) for (_, m, _), o, d, v in zip(LFM[i], (0, 2, 4), (2, 2, 4), (.85, .7, .6))], lambda m, d, v, s: F.piano([m], d + 2.5, v, i * 3 + s, bright=.5))
        if i > 2:
            p.put('bass', S.cello(root + 12, 6.6 * p.beat, i, .7, 1.2), b + .5, .5 + .06 * i, -.15)
        if i in (4, 6):
            p.put('glass', glass(notes[3], 5 * p.beat, i), b + 2)
        if i in (0, 2, 5):
            hum(p, 'floor', root, b + .5, 7, 1.2, 1.6)
    for b, i, root, notes in chords(72, 8):  # the cello takes the three notes; the piano becomes water
        p.chord(b, 8, notes + [root])
        ev = [(b + o, m - 12, d, v) for (_, m, _), o, d, v in zip(LFM[i], (0, 3, 5), (3.1, 2.1, 3), (.8, .8, 1))]
        p.play('cello', ev, lambda m, d, v, s: S.cello(m, d, i * 3 + s, 1.0, .18), -.1)
        arp = [root + 12, notes[0], notes[1], notes[2], notes[3], notes[2], notes[1], notes[2]]
        for s in range(16):
            if (s + i) % 7 != 6:
                p.put('run', F.piano([arp[s % 8] + (12 if i % 2 and s % 8 == 4 else 0)], 1.6, .55 + .25 * (s % 8 == 0), 200 + i * 16 + s, bright=.5), b + s / 2 + rng.uniform(0, .03), .8, .3)
        p.put('bass', S.cello(root + (12 if root < 34 else 0), 7.2 * p.beat, 30 + i, .7, .6), b, .8, .15)
        if i % 2:
            p.put('glass', glass(notes[2] + 12, 5 * p.beat, 20 + i), b + 2, .7)
        if i in (3, 7):
            p.play('piano', [(b + 5, notes[2] + 12, 1, .5), (b + 6, notes[3] + (12 if notes[3] < 75 else 0), 2, .6)], pn(.5, 2.5))
    # the catch: B-flat, C, F, A. The three notes turn round and climb
    for k, (root, notes, up) in enumerate(((34, [58, 62, 65, 70], (70, 74, 77)), (36, [55, 60, 64, 72], (72, 76, 79)), (41, [57, 60, 65, 72], (77, 79, 81)), (33, [57, 61, 64, 69], (81, 79, 76)))):
        b = 136 + k * 7
        p.chord(b, 7, notes + [root])
        for j, m in enumerate(notes):
            p.put('strings', F.strings(m, 7 * p.beat, 1, 40 + k * 4 + j, 1.0), b, .8, .5 * (j - 1.5) / 1.5)
        p.play('cello', [(b + o, m - 12, d, .8 + .1 * j) for j, (o, m, d) in enumerate(zip((0, 1.5, 3), up, (1.6, 1.6, 3.8)))], lambda m, d, v, s: S.cello(m, d, 90 + k * 3 + s, 1.1, .15), -.1)
        p.play('piano', [(b + 3, up[2], 3, .55)], pn(.55, 3)); p.put('bass', S.cello(root + 12, 6.6 * p.beat, 60 + k, .8, .7), b, .9)
        p.put('choir', F.choir_chord([m - 12 if m > 64 else m for m in notes[:3]], 6.6 * p.beat, 'oo', k, 5, 1.2, 1.6)[0], b, .7)
    for b, i, root, notes in chords(166, 5, 0, 7):  # and lets go: shorter steps, everything together, to the lowest note
        p.chord(b, 5, notes + [root])
        g = .55 + .075 * i
        for j, m in enumerate(notes[:3]):
            p.put('strings', F.strings(m - 12 * (j == 0), 5.1 * p.beat, 1, 70 + i * 4 + j, .4), b, g, .5 * (j - 1)); p.put('strings', F.strings(m, 5.1 * p.beat, 1, 170 + i * 4 + j, .4), b, g * .6, -.5 * (j - 1))
        ev = [(b + o, m, d, .8 + .03 * i) for (_, m, _), o, d in zip(LFM[i], (0, 1.25, 2.5), (1.3, 1.3, 2.5))]
        p.play('cello', moved(ev, -12), lambda m, d, v, s: S.cello(m, d, 120 + i * 3 + s, 1.3, .08), -.1); p.play('piano', ev, lambda m, d, v, s: F.piano([m - 12, m], d + 2, v, 300 + i * 3 + s, bright=.8))
        p.put('bass', S.cello(root + (12 if root < 31 else 0), 5 * p.beat, 160 + i, .9, .2), b)
        p.put('choir', F.choir_chord([m - 12 for m in notes[:3]], 4.8 * p.beat, 'oh' if i < 4 else 'ah', 30 + i, 5, .5, 1.0)[0], b, g + .2)
        p.put('timp', timpani(root + (0 if root > 30 else 12), 2, i), b, g); p.put('timp', timpani(root + (0 if root > 30 else 12), 1.6, i), b + 3.75, g * .5)
        hum(p, 'floor', root + (12 if root < 29 else 0), b, 5, .3, .5)
    b = 204  # one held low note, then the piano, alone again
    p.put('bass', S.cello(39, 6 * p.beat, 200, .6, .5), b - 3, .6); p.chord(208, 8, [38, 62, 65, 69]); p.chord(216, 8, LF[7][1] + [33]); p.chord(224, 8, [38, 62, 69])
    p.play('piano', [(208, 81, 2, .6), (210, 77, 2, .5), (212, 76, 4, .5), (217, 73, 2, .5), (219, 76, 2, .5), (221, 79, 3, .5), (225, 74, 6, .6)], pn(.45, 3.5))
    p.put('glass', glass(69, 9, 77), 216, .8); hum(p, 'floor', 38, 224, 7.5)
    return p


# ============================================================ 3. No More Beyond, full (from Line of Battle)
def beyond_full():
    p = Piece(60, 200, 'E minor, never resolved', 'One voice hums at the edge of the map; the fleet answers with a cathedral; at the end the one voice is still there.')
    p.stem('voice', -21, 'void', .6, lead=True); p.stem('organ', -19, 'nave', .5, auto=[(0, -8), (22, -4), (70, 1), (72, -4), (100, -2), (112, -10), (124, 0), (150, 3), (172, 3), (178, -8), (200, -8)])
    p.stem('choir', -17, 'nave', .5, lead=True); p.stem('brass', -19, 'nave', .4, lead=True); p.stem('timp', -19, 'nave', .4); p.stem('sub', -25); p.stem('glass', -28, 'void', .7)
    p.stem('ost', -24, 'hall', .4, auto=[(0, -6), (72, -6), (100, 2), (110, 0), (124, 0), (172, 2), (200, -6)]); p.stem('beacon', -33, 'void', 1.0); p.stem('high', -24, 'nave', .5)
    ping = S.sine_osc(np.full(int(.7 * SR), S.hz(83)), 0) * S.expdec(int(.7 * SR), .16)
    p.hits('beacon', ping, [4, 14, 113, 119, 182, 190, 198], [.9, .7, .9, .6, .8, .6, .4], .5)

    def bed(b, L, c, stops='principal', drum=True, tr=0):
        root, notes = NP[c][0] + tr, [m + tr for m in NP[c][1]]
        p.chord(b, L, notes + [root])
        if stops:
            p.put('organ', S.organ([m - 12 for m in notes[:3]] + [root if root < 46 else root - 12], (L - .2) * p.beat, stops, int(b), .3, 1.5), b)
        p.put('sub', T.sub_note(p, root - (12 if root > 42 else 0), L - .3), b)
        if drum:
            r = 40 if root % 12 == 4 else root if root < 46 else root - 12
            p.put('timp', timpani(r, 2.2, c), b); p.put('timp', timpani(r, 2, c), b + L - 1, .35); p.put('timp', timpani(r, 2, c), b + L - .5, .4)
        return root, notes
    p.play('voice', stretch([NM], [2], .5, -12), v_choir('oo', 1, .35, 1.0, 1.1))
    hum(p, 'sub', 28, 0, 20)
    for j, m in enumerate((64, 67, 71)):
        p.put('glass', glass(m, 17, j, 4, 4), 1)
    for k, c in enumerate((0, 2, 3, 4, 6, 7)):  # the cathedral: the sketch's two statements
        bed(24 + 8 * k, 8, c, 'full' if k != 2 else 'principal', k != 2)
    ev = stretch([NM, NM2], [24, 48], .5)
    p.play('choir', moved(ev, -12), v_choir('ah', 7, .25, 1.2)); p.play('brass', moved(ev, -24, .8), v_horn(1.1, .3, 1.0)); p.play('choir', moved(ev[5:], 0, .6), v_choir('ah', 6, .25, 1.2))
    # the ships begin to move: a running figure, and the motif climbs by steps in the horns
    for k, (c, L, tr) in enumerate(((4, 10, 0), (5, 10, 0), (2, 10, 0), (4, 5, 2), (5, 5, 0))):
        b = 72 + (0, 10, 20, 30, 35)[k]
        root, notes = bed(b, L, c, 'principal', k > 1, tr)
        fig = [root + 12 if root < 40 else root, notes[0], notes[1], notes[2], notes[1], notes[0]]
        for s in range(int(L * 4)):
            p.put('ost', F.strings(fig[s % 6], .2, .9 if s % 6 == 0 else .55, k * 40 + s, .006), b + s / 4, 1, .3 * np.sin(s))
    p.play('brass', [(72, 69, 2, .7), (74, 76, 2, .8), (76, 79, 5, .9), (82, 71, 2, .8), (84, 78 - 1, 2, .8), (86, 81, 5, .9), (92, 72, 2, .8), (94, 79, 2, .9), (96, 83, 5.5, 1), (102, 78, 2, .9), (104, 74, 2.5, .8), (107, 71, 4, .7)], lambda m, d, v, i: long_brass(m - 12, d, i, 1.0, .2, .9) * v)
    p.play('choir', [(77, 60, 4, .5), (87, 65, 4, .5), (97, 67, 4, .6), (102, 66, 4, .6)], v_choir('oo', 6, .5, 1.2))
    p.play('voice', stretch([NM[:3]], [114], .5, -12), v_choir('oo', 1, .35, 1.6, 1.1)); hum(p, 'sub', 28, 112, 12, 2, 3); p.chord(112, 12, [40, 64, 67, 71])
    roll(p, 'timp', 118, 6, .04, .9, timpani(40, .7), 6)
    for k, c in enumerate((0, 1, 2, 3, 4, 5, 0)):  # everything: both forms of the motif over all the chords, horns a sixth below, strings above
        root, notes = bed(124 + 8 * k, 8, c, 'full')
        fig = [root + 12 if root < 40 else root, notes[0], notes[1], notes[2], notes[1], notes[0], notes[1], notes[2]]
        for s in range(32):
            p.put('ost', F.strings(fig[s % 8], .2, .9 if s % 8 == 0 else .55, 900 + k * 40 + s, .006), 124 + 8 * k + s / 4, 1, .3 * np.sin(s))
        p.put('high', F.strings(notes[2] + 12, 7.8 * p.beat, 1, 60 + k, .8), 124 + 8 * k, .8, .3); p.put('high', F.strings(notes[1] + 12, 7.8 * p.beat, 1, 80 + k, .8), 124 + 8 * k, .7, -.3)
    ev = stretch([NM], [124], .5) + [(140, 76, 2, 1), (142, 83, 2, 1), (144, 84, 4, 1), (148, 82, 3.5, 1), (152, 79, 3.5, 1), (156, 76, 2, 1), (158, 84, 2, 1), (160, 88, 4, 1), (164, 86, 3.5, 1), (168, 81, 3.5, 1), (172, 83, 7, 1)]
    p.play('choir', moved(ev, -12), v_choir('ah', 7, .2, 1.2)); p.play('choir', moved(ev, 0, .7), v_choir('ah', 6, .2, 1.2)); p.play('brass', moved(ev, -12, .8), v_brass(1.1, .1)); p.play('brass', moved(ev, -24, .8), v_horn(1.1, .2, 1.0))
    p.chord(180, 20, [40, 64, 67, 71]); hum(p, 'sub', 28, 180, 18)
    p.play('voice', stretch([NM], [182], .5, -12), v_choir('oo', 1, .35, 1.2, 1.1)); p.put('glass', glass(71, 14, 9, 4, 4), 181); p.put('glass', glass(64, 14, 10, 4, 4), 181)
    return p


# ============================================================ 4. Syzygy, full (from Line of Battle)
def syzygy_full():
    p = Piece(176, 608, 'C minor, up to D minor for the peak', 'Dreadnoughts at full burn: strings run ahead of the drums, the brass melody lands, the engines cut, and it returns a step higher.', True)
    p.stem('kick', -11.5); p.stem('snare', -14.5, 'room', .25); p.stem('tops', -25, 'dry', .2); p.stem('taiko', -17, 'hall', .4)
    p.stem('ost', -23, 'room', .2, duck=.35, auto=[(0, -6), (56, 4), (64, 0), (256, 0), (262, -3), (316, 3), (320, 0), (570, 0), (608, -6)]); p.stem('sub', -14, duck=.6); p.stem('bass', -17, duck=.7); p.stem('growl', -21, duck=.6)
    p.stem('theme', -14, 'hall', .4, lead=True, duck=.15); p.stem('cello', -17, 'hall', .4, lead=True); p.stem('organ', -24, 'nave', .4, duck=.3); p.stem('choir', -21, 'nave', .5); p.stem('desc', -23, 'hall', .4); p.stem('braam', -14, 'nave', .5); p.stem('rise', -29, 'hall', .4)
    H, RS, up = ZH['home'], ZH['rise'], lambda h: [(r + 2, [m + 2 for m in n]) for r, n in h]
    plan = [(0, H, 'in'), (64, H, 'A'), (128, RS, 'rise'), (192, H, 'half'), (256, H, 'low'), (320, H, 'A2'), (384, up(RS), 'top'), (448, up(H), 'top'), (512, H, 'last'), (576, H[2:], 'out')]
    lo, tk = S.taiko(1.4, 40, 8), S.taiko(1.0, 50, 7)
    for b0, harm, kind in plan:
        n = len(harm)
        if kind in ('A', 'rise', 'A2', 'top', 'last'):
            var = ((0, 10), (0, 10, 11), (0, 10), (0, 7, 10)) if kind != 'A2' else ((0, 6, 10), (0, 10, 13), (0, 3, 10), (0, 10))
            breakbeat(p, [b for b in range(b0, b0 + 16 * n, 4) if b < b0 + 16 * n - 4], var)
            p.kick('kick', S.kick(**KICK), [b0 + 16 * n - 4]); roll(p, 'snare', b0 + 16 * n - 4, 4, .3, 1.0)
        if kind == 'half':
            for b in range(b0, b0 + 64, 8):
                p.kick('kick', S.kick(1.25, .42, 46, .9, 2.6), [b, b + 1.5, b + 5.5]); p.hits('snare', F.dnb_snare(5, 196, 5600), [b + 4], 1.15)
                p.hits('tops', S.hat(.05, 5, 9500, .3), [b + s / 2 for s in range(16)], [.8, .4, .6, .4], .2)
        if kind != 'low' and kind != 'out':
            for b in range(b0, b0 + 16 * n, 8):
                p.put('taiko', lo, b, .6 if kind == 'in' else 1); p.hits('taiko', tk, [b + o for o in (3.5, 5.5, 6, 7.5)], [.5, .6, .7, .4], .25)
        for i, (root, notes) in enumerate(harm):
            b, r = b0 + i * 16, root - 12 if root > 42 else root
            p.chord(b, 16, notes + [root])
            for s in range(64):
                if kind == 'half' and s % 16 > 9 or kind == 'low' and i < 2 and s % 2 or kind == 'out' and s > 63 - 32 * i:
                    continue
                m = ostinato(notes, s) + (12 if kind not in ('low', 'in', 'out') else 12 * (s % 8 == 5))
                if kind in ('A2', 'top') and s % 16 in (6, 14):
                    m = notes[2]
                g = .9 if s % 4 == 0 else .6
                p.put('ost', p.once(('o', m, g, s % 3), lambda: v_spiccato(m, .05, g, s)), b + s / 4, 1, .4 * (-1) ** s)
            if kind in ('A', 'rise', 'A2', 'top', 'last'):
                for q in range(0, 16, 4):
                    if q == 12 and i == n - 1:
                        continue
                    for o, d in ((0, 2.35), (2.5, 1.4)) if kind != 'A2' else ((0, 1.4), (1.5, .9), (2.5, 1.4)):
                        p.put('sub', T.sub_note(p, r, d), b + q + o); p.put('bass', F.round_bass(r + 12 + (7 if kind == 'A2' and o == 1.5 else 0), d * p.beat, 'analog', q + i), b + q + o)
                if kind in ('A2', 'top'):
                    for q in (2.75, 6.75, 10.75, 14.5):
                        p.put('growl', F.growl(r + 12, 1.1 * p.beat, 5, 1, i, 300, 1200), b + q)
                p.put('organ', S.organ(notes + [notes[0] - 12], 15.6 * p.beat, 'full', i), b)
            elif kind == 'half':
                for q in (0, 8):
                    for o, d in ((0, 1.3), (1.5, 3.8), (5.5, 2.3)):
                        p.put('sub', T.sub_note(p, r, d), b + q + o); p.put('growl', F.growl(r + 12, d * p.beat * .95, 1.5 + o, 1, i, 280, 900), b + q + o, 1.3)
                p.put('organ', S.organ(notes, 15.6 * p.beat, 'principal', i), b)
            else:
                hum(p, 'sub', r, b, 15.6, .8, .8, 200)
            if kind in ('top', 'last') or kind == 'half' and i > 1:
                p.put('choir', F.choir_chord([m for m in notes[:3]], 15 * p.beat, 'ah', i, 5, .3, .9)[0], b)
            if kind == 'low':
                p.put('choir', F.choir_chord([m - 12 for m in notes[:3]], 15 * p.beat, 'oo', i + 9, 5, 1.0, 1.0)[0], b, .5)
    st = lambda cells, b0, sh, v=1.0, k=.5: stretch(cells, [b0 + 32 * k * c for c in range(len(cells))], k, sh, v)
    br, hi_ = (lambda m, d, v, i: F.synth_brass(m, d, v, i, 2.0)), v_brass(1.6, .04)
    p.play('cello', st([ZT[0]], 32, -12, .7), lambda m, d, v, i: S.cello(m, d, i, 1.1, .12)); p.play('cello', [(48, 72, 6, .8), (54, 71, 6, .9)], lambda m, d, v, i: S.cello(m, d, 9 + i, 1.1, .12))
    for cells, b0, sh in ((ZT, 64, -12), (ZR, 128, -12), (ZT, 320, -12), (ZR, 384, -10), (ZT, 448, -10), (ZT, 512, -12)):
        ev = st(cells, b0, sh)
        p.play('theme', ev, br); p.play('theme', moved(ev, 12, .45 if b0 < 320 else .7), hi_)
        if b0 in (320, 384, 448):  # an answer in the long notes: up through the chord, on high strings
            for c in range(4):
                nn = dict((x[0], x[1]) for x in plan)[b0][c][1]
                for k, m in enumerate((nn[0], nn[1], nn[2], nn[0] + 12)):
                    p.put('desc', F.strings(m + 12, 1.0 * p.beat if k < 3 else 3 * p.beat, 1, c * 4 + k, .02), b0 + 16 * c + 8 + k, .8 + .1 * k, .35)
    p.play('theme', stretch([ZT[0], ZT[3]], [192, 224], 1.0, -24), v_brass(1.3, .06))  # twice as slow, an octave down, over the half-time beat
    p.play('theme', stretch([ZT[0], ZT[3]], [192, 224], 1.0, -12, .5), v_horn(1.2, .1, .6))
    p.play('cello', st(ZT, 256, -12), lambda m, d, v, i: S.cello(m, d, 50 + i, 1.2, .12), -.05)
    p.play('cello', moved(st(ZT[2:], 288, 0, .6), 0), lambda m, d, v, i: F.strings(m, d, 1.0, i, .08, 1.0))
    p.play('cello', [(576, 68, 4, .8), (580, 72, 4, .8), (584, 75, 8, .9), (592, 74, 6, .8), (598, 71, 8, .7)], lambda m, d, v, i: S.cello(m - 12, d, 80 + i, 1.0, .2))
    roll(p, 'snare', 308, 12, .05, 1.0); p.hits('taiko', lo, [304, 308, 312, 314, 316, 317, 318, 319], [.4, .5, .6, .6, .7, .8, .9, 1])
    for b, m in ((64, 48), (128, 44), (192, 48), (224, 44), (320, 48), (384, 46), (448, 50), (512, 48), (576, 44)):
        p.put('braam', F.braam(m, 3.0, b), b)
    for b in (32, 160, 288, 352, 416):
        p.put('rise', F.shepard(32 * p.beat, b % 3), b)
    p.drive, p.glue = .8, .4
    return p


# ============================================================ 5. Exploration, full (from Cold Frontier)
EX_B = [(38, [57, 62, 66, 69], [(0, 78, 12), (12, 76, 4), (16, 73, 16)]), (45, [57, 61, 64, 71], [(0, 73, 12), (12, 76, 4), (16, 71, 16)]),
        (35, [54, 59, 62, 69], [(0, 74, 12), (12, 73, 4), (16, 69, 16)]), (40, [52, 59, 64, 68], [(0, 71, 8), (8, 73, 8), (16, 76, 16)])]


def explore_full():
    p = Piece(50, 188, 'F-sharp Dorian, opening to D and A', 'You drift past something old and pluck one string at it; far out, a light comes over an edge, and then you are alone again.')
    p.solo = True
    p.stem('string', -18, 'void', .6, lead=True); p.stem('low', -23, 'void', .3); p.stem('fig', -26, 'void', .5); p.stem('glass', -30, 'void', .8); p.stem('air', -31)
    p.stem('cello', -20, 'nave', .6, lead=True); p.stem('horn', -20, 'void', .7, lead=True); p.stem('organ', -25, 'nave', .6, auto=[(0, -6), (92, -8), (118, 1), (132, 2), (140, -6), (188, -6)]); p.stem('choir', -26, 'void', .6)
    rng = RNG(8)
    pl = lambda c: (lambda m, d, v, i: string_pluck(m, 7, c * 5 + i, .7, .21, 1.0))

    def floor(b, L, root, v=1.0):
        f = S.hz(root if root < 38 else root - 12)
        p.put('air', pressure(f, f + .22, L * p.beat - 3, 3, 3), b, v)
    floor(0, 12, 42)
    p.put('low', string_pluck(42, 9, 1, .8, .3, .7), .5, .9); p.put('low', string_pluck(49, 8, 2, .9, .3, .7), 7, .5); p.put('glass', glass(61, 8, 70, 2, 3), 2); p.put('glass', glass(68, 6, 71, 2, 3), 5, .7)
    for q, b0 in enumerate((12, 52)):
        for c in range(4):
            root, notes = EXH[c]
            b = b0 + c * 10
            p.chord(b, 10, notes + [root]); floor(b, 10, root, .8)
            ev = [(x + (rng.uniform(-.04, .05) if i else 0), m, d, v) for i, (x, m, d, v) in enumerate(stretch([EX[c]], [b + .5], .25))]
            p.play('string', ev, pl(c + 9 * q))
            p.put('low', string_pluck(root, 9, 50 + c, .8, .3, .7), b); p.put('low', string_pluck(root + 7, 7, 60 + c, .9, .3, .7), b + 8, .45)
            if c != 1:
                p.put('glass', glass(notes[3], 5 * p.beat, c + 9 * q, 3, 3.5), b + 3)
            if q:  # second time a slow figure turns under it, and a cello finds the inner line
                for s in range(20):
                    if s % 5 != 4:
                        p.put('fig', string_pluck([notes[0], notes[2], notes[1], notes[3], notes[2]][s % 5], 4, 300 + c * 20 + s, 1.2, .3, .8), b + s / 2 + rng.uniform(0, .04), .5 + .3 * (s % 5 == 0), .4 * np.sin(s))
                p.play('cello', [(b + 1, notes[1], 4.4, .5), (b + 5.5, notes[2], 4.2, .6)], lambda m, d, v, i: S.cello(m, d, 20 + c * 2 + i, .8, .9), .2)
    for k in range(4):  # the light: a wide new tune over D, A, B minor, E, first the horn far off, then with everything
        root, notes, mel = EX_B[k]
        b = 92 + k * 11
        p.chord(b, 11, notes + [root]); floor(b, 11, root, 1)
        p.put('organ', S.organ(notes + [root], 10.6 * p.beat, 'flute' if k < 2 else 'principal', k, 1.2, 2.0), b)
        p.play('horn', stretch([mel], [b + .5], .3, -12, .7 + .1 * k), v_horn(.8, .5, 1.6))
        if k > 1:
            p.play('cello', stretch([mel], [b + .5], .3, 0, .7), lambda m, d, v, i: F.strings(m, d + .3, 1.0, 70 + k * 3 + i, .4))
        p.put('choir', F.choir_chord([notes[1], notes[2]], 10 * p.beat, 'oo' if k < 3 else 'ah', k, 5, 1.8, 2.2)[0], b, .5 + .2 * k)
        for s in range(22):
            p.put('fig', string_pluck([root + 12, notes[1], notes[2], notes[3], notes[2] + 12, notes[3], notes[2], notes[1]][s % 8], 4, 500 + k * 22 + s, 1.0, .25, .9), b + s / 2 + rng.uniform(0, .03), .55 + .3 * (s % 8 == 0), .5 * np.sin(s * .7))
        p.put('low', string_pluck(root, 9, 80 + k, .8, .3, .7), b)
    for c in range(4):  # home, thinner than before: the horn remembers the tune, the string only answers
        root, notes = EXH[c]
        b = 138 + c * 10
        p.chord(b, 10, notes + [root]); floor(b, 10, root, .7 if c < 3 else .4)
        p.put('low', string_pluck(root, 9, 90 + c, .8, .3, .7), b, .8)
        if c < 2:
            p.play('horn', stretch([EX[c]], [b + .5], .25, -12, .55), v_horn(.6, .5, 1.6)); p.play('string', [(b + 7.5, notes[3], 1, .5), (b + 8.5, notes[2] + 12, 1.5, .5)], pl(40 + c))
        else:
            p.play('string', stretch([EX[c]], [b + .5], .25), pl(44 + c))
        if c % 2 == 0:
            p.put('glass', glass(notes[3], 5 * p.beat, 40 + c, 3, 3.5), b + 3)
    p.chord(178, 10, [42, 54, 61]); p.play('string', [(178.5, 73, 4, .6), (182, 66, 6, .5)], pl(60)); p.put('low', string_pluck(42, 9, 99, .8, .3, .7), 178, .7); floor(178, 9, 42, .6)
    return p


# ============================================================ 6. Turn planning, full (from Cold Frontier)
def plan_full():
    p = Piece(72, 224, 'B-flat minor over a moving floor', 'Time hangs still while you think; the clock goes on, a sequencer starts to count for you, and then the question comes back.')
    p.stem('chord', -27, 'void', .6); p.stem('tick', -28, 'room', .4); p.stem('sub', -23); p.stem('piano', -20, 'void', .6, lead=True); p.stem('cello', -21, 'nave', .5, lead=True)
    p.stem('seq', -25, 'hall', .4, echo=(.75, .4, .3), auto=[(0, -20), (56, -14), (84, -3), (112, 0), (150, 4), (168, 0), (182, -14), (224, -20)])
    p.stem('pulse', -22, 'room', .3, hp=60, auto=[(0, -12), (84, -8), (112, 0), (156, 2), (168, -6), (224, -12)]); p.stem('drum', -26, 'hall', .4, hp=50); p.stem('horn', -20, 'nave', .5, lead=True)
    floors = [TPR, TPR, [44, 41, 39, 37], TPR]  # the third time the floor goes to new places under the same chord
    FR2 = [[56, 61, 65, 72], [56, 60, 65, 72], [58, 61, 65, 70], [56, 61, 65, 68]]
    tk = S.lp(S.tick(.08, 1500, 3), 3200)
    for q in range(4):
        b0 = q * 56
        for i in range(4):
            b, r0 = b0 + i * 14, floors[q][i]
            fr = FR2[i] if q == 2 else TPF
            p.chord(b, 14, fr + ([r0] if q == 2 else []))
            for j, m in enumerate(fr):
                p.put('chord', glass(m, 14.5 * p.beat, 20 + j + 5 * q, 2.5, 3.0), b, .7 if j < 3 else .4)
            r, n = r0 - (12 if r0 > 41 else 0), int(1.3 * SR)
            hit = (np.sin(2 * np.pi * S.hz(r) * np.arange(n) / SR) * env(n, .03, 1.1)).astype(np.float32) + .15 * S.lp(S.mono_saw(r + 12, 1.3, i), 300)[:n] * env(n, .03, 1.1)
            p.hits('sub', hit, [b + o for o in ((0, 7, 10.5) if q != 2 else (0, 3.5, 7, 10.5))], [1, .7, .4] if q != 2 else [1, .5, .8, .5])
            if q in (1, 2) and not (q == 1 and i < 2):
                for s in range(56):
                    if s % 14 not in (6, 13):
                        m = fr[(s * (1 if i % 2 else 2)) % 3] + (12 if s % 7 == 4 else 0)
                        p.put('seq', p.once((m, s % 7 == 0), lambda: S.lp(T.pluck(p, m, .2, .9 if s % 7 == 0 else .5, s, .2), 1500)), b + s / 4, 1, .4 * np.sin(s * .9))
            if q == 2 or q == 1 and i == 3:
                for o, v in ((0, 1), (1.5, .8), (3, .7), (3.5, .9), (5, .7), (6, .5), (6.5, .4)):
                    for h in (0, 7):
                        p.put('pulse', F.strings(r0, .16, v, int(b + o * 2), .005), b + h + o, 1, -.15); p.put('pulse', S.cello(r0 + 12, .14, int(b + o * 4), .8, .01), b + h + o, .5 * v, .2)
            if q == 2:
                for o, v in ((0, 1), (3.5, .5), (7, .8), (10.5, .5), (12.5, .4), (13, .5 * (i == 3))):
                    p.put('drum', S.lp(S.taiko(.9, 52, 7), 700), b + o, v)
                p.hits('drum', S.lp(S.snare(.1, 260, .6, 3, 3500), 3000), [b + 5, b + 12], .22, .3)
        keep = [b for b in range(56) if b % 14 not in (5, 12, 13)] if q < 3 else [b for b in range(56) if b % 7 in (0, 3)]
        p.hits('tick', tk, [b0 + b for b in keep], [1, .45, .6, .4, .7, .4, .5] if q < 3 else [.9, .5], -.2)
    pv = lambda m, d, v, i: F.piano([m], d + 2.5, .8, i, bright=.6)
    p.play('piano', stretch([TP, TP2], [2, 30], .25), pv); p.play('piano', [(46, 41, 6, .6)], lambda m, d, v, i: F.piano([m, m + 12], d + 2, v, 9, bright=.5))
    p.play('cello', stretch([TP, TP2], [58, 86], .25, -12, .8), lambda m, d, v, i: S.cello(m, d, i, .9, .3)); p.play('piano', [(68, 72, 1.5, .5), (69.5, 70, 3, .5), (96, 73, 1.5, .5), (97.5, 72, 4, .5)], pv)
    TP3 = [(0, 65, 6), (6, 68, 6), (12, 73, 20)]
    p.play('horn', stretch([TP, TP3], [114, 128], .25, -12, .8) + stretch([[(0, 70, 6), (6, 73, 6), (12, 77, 20)], [(0, 75, 8), (8, 73, 8), (16, 72, 16)]], [142, 156], .25, -12, 1), v_horn(.8, .25, 1.2))
    p.play('cello', stretch([[(0, 70, 6), (6, 73, 6), (12, 77, 20)], [(0, 75, 8), (8, 73, 8), (16, 72, 16)]], [142, 156], .25, 0, .6), lambda m, d, v, i: F.strings(m, d, 1, 60 + i, .15))
    p.play('piano', stretch([TP, TP2[:2]], [172, 200], .25), pv); p.play('piano', [(203, 72, 5, .6), (212, 41, 8, .5)], pv)
    return p


# ============================================================ 7. Fleet battle, full (from Cold Frontier)
FB_B = [[(0, 70, 12), (12, 72, 4), (16, 75, 12), (28, 70, 4)], [(0, 72, 12), (12, 74, 4), (16, 77, 16)], [(0, 75, 12), (12, 74, 4), (16, 72, 8), (24, 70, 8)], [(0, 69, 12), (12, 72, 4), (16, 74, 16)]]
FBH_B = [(39, [55, 58, 63, 67]), (41, [57, 60, 65, 69]), (36, [55, 60, 63, 67]), (38, [57, 62, 66, 69])]


def fleet_full():
    p = Piece(132, 432, 'G minor, a wide middle on E-flat, a lift to B-flat minor', 'You hear the war through your own hull; the hatch opens; twice it shuts and you are alone with it; the last time you go out to meet it.', True)
    p.stem('far', -14, lp=170, hp=35); p.stem('kick', -12); p.stem('snare', -16, 'room', .3); p.stem('tops', -25, 'dry', .2); p.stem('drums', -18, 'hall', .4)
    p.stem('arp', -25, 'room', .2, echo=(.75, .4, .3)); p.stem('bass', -15.5, duck=.75); p.stem('sub', -15, duck=.6); p.stem('pad', -25, 'hall', .5, duck=.4)
    p.stem('lead', -16, 'hall', .35, lead=True, echo=(.75, .35, .2)); p.stem('low', -17, 'hall', .4, lead=True); p.stem('choir', -22, 'nave', .5); p.stem('rise', -27, 'hall', .4)
    ks, sn, lift = S.kick(1.15, .4, 47, .7, 2.2), F.dnb_snare(4, 196, 6500), [(r + 3, [m + 3 for m in n]) for r, n in FBH]
    plan = [(0, FBH[:2], 'hull'), (32, FBH, 'A'), (96, FBH, 'A2'), (160, FBH_B, 'B'), (224, FBH[:3], 'hull2'), (272, FBH, 'break'), (336, lift, 'top'), (400, FBH[:2], 'out')]
    for b0, harm, kind in plan:
        for i, (root, notes) in enumerate(harm):
            b, last = b0 + i * 16, i == len(harm) - 1
            p.chord(b, 16, notes + [root])
            if kind in ('A', 'A2', 'top', 'B'):
                for bar in range(b, b + 16, 4):
                    fill = last and bar == b + 12
                    if kind == 'B':  # the wide part rides at half weight
                        p.kick('kick', ks, [bar, bar + 2.5]); p.hits('snare', sn, [bar + 2] if not fill else [])
                    else:
                        p.kick('kick', ks, [bar, bar + 1, bar + 2, bar + 3] if not fill else [bar, bar + 1]); p.hits('snare', sn, [bar + 1, bar + 3] if not fill else [bar + 1])
                    for s, v in GHOST:
                        p.put('tops', S.snare(.09, 294, .8, 20 + s, 7500), bar + s / 4, v * .8, .3 * np.sin(s))
                    p.hits('tops', S.hat(.16, 4, 8000, .5), [bar + q + .5 for q in range(4)], .8, .2)
                    if fill:
                        roll(p, 'snare', bar + 2, 2, .3, 1.0)
            if kind == 'break':  # the same chords as drum and bass, with the kick off the grid
                breakbeat(p, [x for x in range(b, b + 16, 4) if not (last and x == b + 12)], ((0, 10), (0, 6, 10)))
                if last:
                    roll(p, 'snare', b + 12, 4, .2, 1.0)
            if kind in ('A', 'A2', 'top'):
                for s in range(64):
                    if s % 4:
                        m = root + 12 + (12 if s % 8 == 6 else 7 if kind == 'top' and s % 16 == 11 else 0)
                        p.put('bass', p.once(('b', m, s % 2), lambda: T.bass_note(p, m, .22, .9 if s % 2 == 0 else .7, s, 600, 2400, 2.3)), b + s / 4)
                for q in range(16):
                    p.put('sub', p.once(('s', root), lambda: T.sub_note(p, root, .9)), b + q)
            elif kind in ('B', 'break'):
                for q in range(0, 16, 4):
                    for o, d in ((0, 2.3), (2.5, 1.4)):
                        p.put('sub', T.sub_note(p, root, d), b + q + o); p.put('bass', F.round_bass(root + 12, d * p.beat, 'analog', q), b + q + o)
            else:
                beat = [q for q in range(16) if q % 4 != 3] if kind != 'hull2' else [0, 1.5, 4, 5.5, 8, 9.5, 12, 13.5]
                p.kick('far', ks, [b + q for q in beat]); p.hits('far', S.taiko(1.2, 44, 3), [b + 6.5, b + 14.5], 1.2)
                if kind != 'hull':
                    p.put('sub', T.sub_note(p, root, 15), b, .7)
            g = {'hull': .5, 'hull2': .45, 'out': .4, 'B': .5}.get(kind, 1)
            for s in range(64):
                m = notes[(0, 2, 1, 3, 2, 1)[s % 6]] + 12
                p.put('arp', p.once(('a', m, s % 4 == 0), lambda: T.pluck(p, m, .2, .9 if s % 4 == 0 else .5, s, .2)), b + s / 4, g, .5 * np.sin(s * .8))
            if kind in ('B', 'top', 'break', 'hull2'):
                p.put('pad', F.brass_pad(notes[:3], 15.5 * p.beat, 1, i, 1100), b, .5 if kind == 'hull2' else 1)
            if kind in ('B', 'top'):
                p.put('choir', F.choir_chord(notes[:3], 15 * p.beat, 'ah', i, 5, .4, .9)[0], b, .7 if kind == 'B' else 1)
            if kind in ('A2', 'top', 'break'):
                p.hits('drums', S.taiko(1.3, 44, 8), [b, b + 6.5, b + 8, b + 14.5], [1, .5, .8, .6])
    sl, br = (lambda m, d, v, i: saw_lead(m, d, i)), v_brass(1.4, .04)
    st = lambda cells, b0, sh=0, v=1.0: stretch(cells, [b0 + 16 * c for c in range(len(cells))], .5, sh, v)
    p.play('low', [(20, 55, 3, .5), (23, 55, 1, .5), (24, 63, 7, .6)], v_horn(.6, .1, .8))
    p.play('lead', st(FB, 32), sl); p.play('lead', st(FB, 96, 0, .8), sl); p.play('low', st(FB, 96, -12), br)
    p.play('low', st(FB_B, 160, -12), v_horn(1.1, .15, .9)); p.play('lead', st(FB_B, 160, 0, .6), lambda m, d, v, i: ebow(m, d, i, .03, .4))
    p.play('low', [(224, 55, 3, .6), (227, 55, 1, .6), (228, 63, 6, .7), (240, 55, 3, .6), (243, 55, 1, .6), (244, 65, 6, .7), (256, 56, 3, .7), (259, 56, 1, .7), (260, 63, 4, .8), (264, 65, 3, .9), (267, 68, 5, 1)], v_horn(.7, .12, .8))
    ev = [e for c in range(4) for e in stretch([FB[c], FB[c][:3]], [272 + 16 * c, 280 + 16 * c], .25)]  # at double speed, each phrase and its broken echo
    p.play('lead', ev, sl); p.play('low', stretch(FB, [272 + 16 * c for c in range(4)], .5, -12, .7), br)
    p.play('lead', st(FB, 336, 3), sl); p.play('low', st(FB, 336, -9), br); p.play('low', st(FB, 336, -21, .5), v_brass(.8, .03))
    p.play('low', [(400, 67, 3, .5), (403, 67, 1, .5), (404, 75, 4, .5), (408, 74, 7, .5), (416, 67, 3, .4), (419, 67, 1, .4), (420, 72, 8, .4)], v_horn(.6, .15, 1.0))
    p.put('rise', F.shepard(16 * p.beat, 0), 16); p.put('rise', F.shepard(24 * p.beat, 1), 248); p.put('rise', F.shepard(16 * p.beat, 2), 320)
    roll(p, 'snare', 264, 8, .05, .9)
    p.glue, p.drive = .35, .6
    return p


# ============================================================ 8. Xenoform, full (from The Aberrant)
def xeno_full():
    p = Piece(60, 189, 'None (one pitch between the keys that splits, hunts and closes again)', 'One voice becomes sixteen; they leave; they come back quietly, on both sides of you; then the big one turns round.')
    act = [(0, -12), (8, -7), (17.9, 1), (19, 3), (31, 3), (33, -8), (60, -10), (96, -6), (112, 2), (126, 3), (128, -10), (160, -8), (176, -4), (184, 2), (189, -12)]
    p.stem('swarm', -16, 'nave', .35, auto=act); p.stem('talk', -20, 'room', .4); p.stem('bones', -21, 'room', .35); p.stem('press', -22, auto=act); p.stem('scrape', -24, 'hall', .4)
    p.stem('far', -26, 'void', 1.3, lp=1000); p.stem('horn', -13, 'hall', .35, auto=[(0, 0), (96, -9), (110, -3), (126, 1), (189, 0)]); p.stem('hull', -20, 'nave', .5); p.stem('heart', -19, lp=400); p.stem('near', -12, 'room', .15); p.stem('high', -31, 'hall', .4)
    rng = RNG(21)
    uni = np.full(16, 57.35)
    wide, low_ = np.linspace(45.2, 74.6, 16) + rng.uniform(-.4, .4, 16), np.linspace(38.3, 47.9, 16) + rng.uniform(-.3, .3, 16)

    def talk(b, d, m, sz, i, rate=8.5, v=1.0):
        x = creature(m + rng.uniform(-3, 3, 9), d, 30 + i, rate, .6, .35, sz, .3, .2)
        p.put('talk', (x[:, ::-1] if i % 2 else x) * np.array([[1.], [.3]] if i % 2 else [[.3], [1.]], np.float32), b, v)

    def bones(b, end, gap, f, lo, hi):
        b0, k = b, 0
        while b < end:
            p.put('bones', p.once(k % 20, lambda: S.mix(bell(68.3 + 2.7 * (k % 4), .16, k), S.hp(S.tick(.05, 1900 + 170 * (k % 5), k), 900) * .7)), b, lo + (hi - lo) * (b - b0) / (end - b0), .8 * np.sin(k * 1.9))
            b, gap, k = b + gap, min(1.6, max(.045, gap * f)), k + 1
    # I. the split (the sketch)
    p.put('swarm', swarm(uni, wide, 18, 1, 'voice', .8, .1, .35), 0); p.put('swarm', swarm(wide + 5.5, low_, 11.8, 2, 'voice', .02, .1, .3), 19.2, 1.1); p.put('swarm', swarm(rng.permutation(wide) - 3.3, uni, 13, 3, 'voice', 1.5, 2.5, .3), 33, .9)
    for i, (b, d, m, sz) in enumerate(((7.0, 2.6, 50.3, 1.0), (9.8, 3.1, 44.7, 1.3), (13.0, 4.8, 53.8, .8), (13.6, 4.2, 41.6, 1.5), (20.3, 4.4, 47.2, 1.1), (23.9, 6.9, 39.4, 1.6), (25.6, 5.2, 55.1, .75))):
        talk(b, d, m, sz, i)
    bones(19.4, 30.9, .62, .955, .4, 1.0)
    p.put('press', pressure(34.4, 37.3, 13, 6, .1), 4.8); p.put('press', pressure(43.0, 46.7, 11.7, .02, .1), 19.2); p.put('press', pressure(36.1, 37.2, 14, 3, 4), 33.5)
    p.put('scrape', spectral(np.linspace(88.2, 79.6, 6) + rng.uniform(-1, 1, 6), 5.0, 3, 1.13, 2.5, .05, 1.6, .5, 8), 13); p.put('scrape', spectral([60.2, 84.7, 83.1], 11.6, 4, 1.11, 6, .05, 2.0, .6, 9), 19.3)
    # II. they are gone. A heart, a call from a long way off, one answer that is closer than it should be
    ht = S.lp(S.heartbeat(.9, 14), 300)
    t, gap = 50.0, 1.32
    while t < 94:
        if not 70.5 < t < 75.5:  # it misses four beats
            p.put('heart', ht, t, .55 + .4 * (t - 50) / 44)
        t, gap = t + gap, gap * .988
    call = np.array([0, 3.5, 3.6, 3.4, 1.0, -5.2])
    p.put('far', creature(57.4 + call, 3.6, 1, 1.2, .3, .15, 1.0, .5, .8), 54); p.put('far', creature(56.1 + call * 1.1, 4.0, 2, 1.2, .35, .2, 1.1, .5, .8), 64, .9, -.6); p.put('far', creature(58.9 + call * .9, 3.0, 5, 1.6, .35, .2, .9, .4, .6), 67.2, .7, .7)
    p.put('near', creature(41.2 + call * .25, 2.4, 6, 3.0, .5, .3, 1.4, .25, .3), 71.6, .22)
    p.put('press', pressure(38.1, 39.0, 18, 6, 3), 56); p.put('press', pressure(35.2, 38.9, 17, 6, .2), 78)
    for a, d, base in ((58, 12, 93.4), (76, 19, 92.7)):
        n = int(d * SR)
        tt = np.arange(n) / SR
        x = sum(np.sin(2 * np.pi * np.cumsum(S.hz(m + (base - m) * (tt / d) ** 2)) / SR + rng.random() * 6) for m in base + rng.uniform(-.7, .7, 7)).astype(np.float32)
        p.put('high', x * np.linspace(0, 1, n).astype(np.float32) ** 1.6 * env(n, 1, .02), a)
    for i, (b, d, m, sz) in enumerate(((78.5, 1.6, 52.3, .8), (80.7, 1.4, 53.8, .75), (83, 2.2, 47.1, 1.1), (85.6, 1.8, 54.7, .7), (87.9, 2.6, 45.2, 1.3), (90.1, 2.4, 55.9, .7), (91.6, 3.0, 42.3, 1.5))):
        talk(b, d, m, sz, 20 + i, 10, .5 + .05 * i)
    # III. mass: horns that come sooner each time, the swarm back above them, until everything stops at once
    at = [96.2, 102.4, 107.6, 112, 115.6, 118.5, 120.8, 122.5, 123.8, 124.8, 125.5]
    for i, b in enumerate(at):
        d, base = min(3.4, (at[i + 1] - b) * .6 if i < 10 else .5), 30 + (i * 1.7) % 4.1 + (i > 6) * 2
        p.put('horn', sum(spectral([base + q + .8, base + q, base + q - .4, base + q - 1.6 - .1 * i], d, i * 7 + j, 1.06 + .012 * j, .06, min(.9, d * .5), 1.5, .45, 20) for j, q in enumerate((0, .55, 1.5, 6.3, 7.1))), b, .7 + .05 * min(i, 8))
        p.put('hull', bell(26.5 + (i * 5) % 7, 5, i, hard=1.05), b, .5 + .05 * i, .5 * (-1) ** i)
    p.put('swarm', swarm(low_, wide + 2.2, 26, 5, 'voice', 6, .05, .3), 100, .8); p.put('swarm', swarm([33 + .7 * k for k in range(10)], [47 + 1.45 * k for k in range(10)], 14, 4, 'bow', 3, .05), 112, .9)
    p.put('press', pressure(33.5, 36.2, 29, 4, .1), 97); bones(108, 125.9, .7, .965, .3, 1.0)
    p.put('scrape', spectral([58.2, 86.7, 90.1], 14, 8, 1.12, 6, .05, 2.0, .6, 9), 112)
    # IV. a bell that sinks, one voice that tries the shape of yours, the sixteen close to one; the last call is behind you
    p.put('hull', bell(38.4, 9, 77, sag=2.5), 130.5, .5); p.put('hull', bell(37.1, 9, 78, sag=3), 141, .4); p.put('far', swarm([74.3, 74.75, 75.6], [73.1, 73.9, 73.5], 9, 6, 'voice', 2.5, 2.5), 133, .6)
    p.put('press', pressure(38.7, 39.6, 22, 6, 4), 134); p.put('press', pressure(36.1, 37.2, 24, 8, .1), 159.8)
    for k, (b, m) in enumerate(((146, 57.35), (150.5, 57.35), (155, 57.0))):  # almost human
        p.put('far', S.mix(F.singers(57.35, 2.6, 'oo', 5 + k, 1, .5, .9, '', .6)[0] * (.8 - .25 * k), creature([m, m, m - .3 - k], 2.8, 60 + k, 1.0, .1 + .3 * k, .1 + .2 * k, .95, .5, .9) * (.15 + .3 * k)), b, 1.2, -.4 + .4 * k)
    p.put('swarm', swarm(wide - 1.1, uni, 22, 9, 'voice', 7, .03, .2), 162); talk(166, 3.2, 49.2, 1.2, 41, 6, .5); talk(170.5, 4, 52.1, .9, 42, 7, .6); bones(168, 183.9, 1.1, .94, .1, .8)
    p.put('near', creature(np.linspace(37.2, 46.7, 8), 3.6, 5, 7, 1.0, .5, 1.4, 1.6, .02), 180.4, 1.0); p.put('near', swarm([38 + .55 * k for k in range(9)], [44 + 1.3 * k for k in range(9)], 3.6, 8, 'bow', 2.4, .02), 180.4, .6)
    p.cuts = [(18.0, 19.2, -75), (31.0, 33.0, -75), (94.4, 96.1, -75), (126.0, 130.4, -75), (184.0, 188.7, -75)]
    return p


# ============================================================ new sketches
def perihelion_cold2():
    """The note on the first one: "clashes terribly with the drums". Measured: the string reached half level 59 ms after the grid (two thirds
    of a sixteenth), 24 of its 76 notes began on a snare, and the snare body rang at 210 Hz, G sharp, against A, F and G chords.
    Here the attack is a pick, the beat is half time so its snare falls in the melody's rests, and the drums are tuned to E."""
    p = Piece(170, 128, 'A minor', 'The same lonely string, now in step: the drums strike in the holes of the melody, then vanish and leave it alone.', True)
    p.stem('kick', -13); p.stem('snare', -17, 'room', .3); p.stem('tops', -27, 'dry', .2); p.stem('sub', -14, duck=.5); p.stem('pad', -29, 'void', .8)
    p.stem('hook', -17, 'void', .35, lead=True, echo=(3, .3, .2)); p.stem('piano', -21, 'void', .6, lead=True)
    sn, gh = drum_kit(p, 164.81)
    ks, ch, oh = S.kick(1.15, .34, 55, .9, 2.4), S.hat(.04, 5, 10000, .3), S.hat(.2, 4, 8000, .5)
    for b in list(range(16, 64, 8)) + list(range(96, 128, 8)):
        p.kick('kick', ks, [b, b + 3, b + 6.5] if b % 16 == 0 else [b, b + 3, b + 7]); p.hits('snare', sn, [b + 4])
        for s, v in ((7, .3), (11, .25), (18, .4), (23, .3), (29, .45), (31, .3)):
            p.put('tops', gh[s % 3], b + s / 4, v * .7, .3 * np.sin(s))
        p.hits('tops', ch, [b + s / 2 for s in range(16)], [.9, .4, .6, .4]); p.hits('tops', oh, [b + 5.5], .4, .2)
    p.kick('kick', ks, [0, 3, 8, 11]); p.hits('tops', ch, [k + .5 for k in range(16)], .6, .2)
    voice = lambda m, d, v, i: S.mix(ebow(m, d, i, .012, .35), string_pluck(m, min(d + .6, 3), i, 1.5, .19, 1.1) * .9)
    p.play('hook', stretch(P_HOOK, [0, 16, 32, 48], .5), voice); p.play('hook', stretch(P_HOOK[2:], [96, 112], .5), voice)
    p.play('piano', stretch(P_HOOK[:2], [64, 80], .5, -12), pn(.5)); p.play('piano', stretch([T.ANS_A, T.ANS_C], [0, 32], .5, 0, .5), pn(.5, 1.2))
    for i in range(8):
        root, notes = P_HOME[i % 4]
        p.chord(i * 16, 16, notes + [root])
        if i not in (4, 5):
            for b, d in ((0, 2.8), (3, 3.3), (6.5, 1.3), (8, 2.8), (11, 4.6)):
                p.put('sub', T.sub_note(p, root - 12, d), i * 16 + b)
        for j, m in enumerate(notes[1:3]):
            p.put('pad', glass(m + 12, 15.5 * p.beat, i * 5 + j), i * 16)
    p.glue = .35
    return p


def whisper(p, name, b, m, d, i, v=1.0):
    p.put(name, creature([m, m + 1, m - .5, m - 3], d, i, 6, .5, .3, 1.1, .08, .3), b, v, .6 * (-1) ** i)


def perihelion_aberrant2():
    """The first one was in 7/4 with a quarter-tone shadow. Here the beat and the tune are solid; what is wrong stands between the phrases."""
    p = Piece(150, 128, 'A minor with an E that leans to F', 'The tune is steady and so is the beat, but every time it stops for breath, something uses the gap.', True)
    p.stem('kick', -11.5); p.stem('snare', -15, 'hall', .3); p.stem('hats', -27); p.stem('metal', -25, 'room', .3); p.stem('bass', -15, duck=.7); p.stem('sub', -15, duck=.6)
    p.stem('hook', -15, 'hall', .35, lead=True); p.stem('gap', -20, 'nave', .5); p.stem('pad', -25, 'nave', .5, duck=.3); p.stem('hit', -17, 'nave', .6)
    ks, sn = S.kick(1.2, .4, 55, .8, 2.6), S.sat(S.mix(F.dnb_snare(3, 164.8, 5200), bell(76, .5, 2) * .5), 1.6)
    harm = P_HOME + [P_HOME[0], P_HOME[1], P_TENSE[3], P_HOME[3]]
    for i, (root, notes) in enumerate(harm):
        b = i * 16
        p.chord(b, 16, notes + [root])
        p.kick('kick', ks, [b + q for q in ((0, 4, 8, 12) if i == 4 else range(16)) if not (i in (3, 7) and q > 13)]); p.hits('snare', sn, [b + q for q in range(1, 16, 2) if i != 4 and not (i in (3, 7) and q > 11)])
        p.hits('hats', S.hat(.18, 4, 7500, .5), [b + q + .5 for q in range(16)], .8, .15)
        for s in range(64):
            if s % 16 in (3, 6, 11, 14):
                p.put('metal', p.once(s % 16, lambda: bell(93 + s % 5, .14, s)), b + s / 4, .7, .6 * np.sin(s))
            if s % 4 and i != 4:
                m = root - 12 + (12 if s % 8 in (3, 6) else 1 if s % 32 == 29 and i % 4 == 3 else 0)
                p.put('bass', p.once((m, s % 2), lambda: T.bass_note(p, m, .22, .9 if s % 2 == 0 else .7, s, 500, 2000, 2.8)), b + s / 4)
        for q in range(16):
            p.put('sub', p.once(('s', root), lambda: T.sub_note(p, root - 12, .9)), b + q)
        p.put('pad', F.choir_chord([m - 12 for m in notes[:3]], 15 * p.beat, 'oh', i, 5, .5, .9)[0], b)
        if i in (0, 2, 4, 6):  # the open bar at the end of the first and third phrase
            whisper(p, 'gap', b + 12.2, 57 if i % 4 == 0 else 55, 3.4 * p.beat, i, 1)
    ev = stretch(P_HOOK, [0, 16, 32, 48], .5, -12) + stretch(P_HOOK[:2], [64, 80], .5, 0) + stretch([[(0, 74, 6), (6, 77, 6), (12, 81, 12), (24, 77, 8)], P_HOOK[3]], [96, 112], .5, 0)
    p.play('hook', ev, lambda m, d, v, i: S.mix(spectral(m, d, i, 1.0, .012, .3, 1.35, .6, 20), F.vocoder(m, d, .7, i, ('oh', 'ah'))))
    p.play('hook', moved([e for e in ev if e[0] >= 64], -12, .6), v_brass(1.2, .04))
    for b in (0, 64):
        p.put('hit', S.mix(bell(33, 6, b, hard=1.0), F.braam(45, 3, b) * .6), b)
    p.drive, p.glue = .7, .4
    return p


def syzygy_aberrant2():
    """The first one ran the theme at three speeds in 5/4. Here one great voice sings it straight, and two others answer only in its long notes."""
    p = Piece(174, 128, 'C minor over a pedal that will not leave C', 'One enormous voice sings the melody over rolling drums; two more circle it, and each time they answer from closer by.', True)
    p.stem('kick', -11.5); p.stem('snare', -14.5, 'room', .25); p.stem('tops', -25, 'dry', .2); p.stem('ost', -23, 'room', .3); p.stem('sub', -14, duck=.6); p.stem('growl', -18, duck=.6)
    p.stem('theme', -14, 'nave', .35, lead=True); p.stem('ans', -21, 'nave', .6, auto=[(0, -6), (60, -1), (120, 3), (128, -6)]); p.stem('pad', -25, 'nave', .5, duck=.3); p.stem('hit', -16, 'nave', .6)
    breakbeat(p, [b for b in range(0, 128, 4) if b not in (60, 124) and not 64 <= b < 72], ((0, 10), (0, 6, 10), (0, 10), (0, 10, 13)))
    p.kick('kick', S.kick(**KICK), [60, 64, 68, 124]); roll(p, 'snare', 60, 4, .2, .9); roll(p, 'snare', 124, 4, .2, .9)
    for i in range(8):
        root, notes = ZH['home'][i % 4]
        b, bass = i * 16, 36 if i in (1, 5) else root
        p.chord(b, 16, notes + [root])
        for s in range(64):
            if s % 16 not in (7, 15):
                m = [notes[0], notes[1], notes[0], notes[2]][(s // 1) % 4]
                p.put('ost', p.once((m, s % 4 == 0), lambda: string_pluck(m, .3, s, 9, .12, 1.3)), b + s / 4, .95 if s % 4 == 0 else .55, .3 * (-1) ** s)
        for q in range(0, 16, 4):
            for o, d in ((0, 2.35), (2.5, 1.4)):
                p.put('sub', T.sub_note(p, bass, d), b + q + o); p.put('growl', F.growl(bass + 12, d * p.beat * .95, 3 + o, 1, q, 260, 1000), b + q + o)
        p.put('pad', swarm([m - 12 for m in notes[:3]] * 2, [m - 12 for m in notes[:3]] * 2, 15 * p.beat, i, 'voice', .5, .8), b)
        hold = 6 if i % 4 != 3 else 4
        lo_, hi_ = (notes[0], notes[1], notes[2]), (notes[2], notes[1], notes[0])
        for k, m in enumerate(lo_ if i % 2 == 0 else hi_):  # chord notes only, inside the held note
            p.put('ans', creature([m, m, m + .1, m - .4], 1.5 * p.beat, 40 + i * 3 + k, 3, .3, .25, 1.0 if i % 2 == 0 else 1.3, .03, .4), b + hold + 1 + k * 1.5, .8 + .1 * k, -.6 if i % 2 == 0 else .6)
    ev = stretch(ZT, [0, 16, 32, 48], .5, -12) + stretch(ZT, [64, 80, 96, 112], .5, -12)
    p.play('theme', ev, lambda m, d, v, i: S.mix(spectral(m, d, i, 1.0, .015, .4, 1.4, .55, 22), spectral(m - 12, d, i + 40, 1.0, .015, .4, 1.6, .8, 16) * .7))
    p.play('theme', moved(ev[len(ev) // 2:], 12, .5), v_choir('ah', 5, .06, .6))
    for b, m in ((0, 36), (64, 36), (96, 32)):
        p.put('hit', S.mix(bell(m, 6, b), F.braam(m + 12, 3, b) * .7), b)
    p.drive, p.glue = .8, .4
    return p


def fleet_aberrant2():
    """The first one dropped a beat in every phrase. Here the machine never misses: a slow march of synthwave, and it does not get tired."""
    p = Piece(120, 112, 'G minor with a flat second (Phrygian)', 'Their fleet does not shout. It advances at one speed, in step, and with every phrase there is one more of them.', True)
    p.stem('kick', -11); p.stem('snare', -15, 'hall', .4); p.stem('hats', -28); p.stem('bass', -14, duck=.75); p.stem('sub', -15, duck=.6); p.stem('pad', -23, 'nave', .5, duck=.4)
    p.stem('theme', -14, 'hall', .4, lead=True); p.stem('more', -20, 'nave', .5, auto=[(0, -12), (32, -5), (64, 0), (100, 3), (112, -12)]); p.stem('hit', -15, 'nave', .6); p.stem('bones', -26, 'room', .4)
    ks, sn = S.kick(1.3, .45, 49, .8, 2.8), S.mix(F.dnb_snare(5, 196, 4800), S.taiko(.6, 98, 4) * .5)
    harm = [FBH[0], (32, [56, 60, 63, 68]), FBH[1], FBH[3], FBH[0], (32, [56, 60, 63, 68]), FBH[3]]
    tune = [FB[0], [(0, 68, 6), (6, 68, 2), (8, 75, 8), (16, 72, 8), (24, 68, 8)], FB[1], FB[3], FB[0], [(0, 68, 6), (6, 68, 2), (8, 80, 8), (16, 75, 8), (24, 72, 8)], FB[3]]
    for i, (root, notes) in enumerate(harm):
        b = i * 16
        p.chord(b, 16, notes + [root])
        p.kick('kick', ks, [b + q for q in range(16) if not (i in (3, 6) and q > 13)]); p.hits('snare', sn, [b + q for q in range(1, 16, 2) if not (i in (3, 6) and q > 13)])
        if i in (3, 6):
            roll(p, 'snare', b + 14, 2, .2, .9)
        p.hits('hats', S.hat(.05, 5, 9500, .3), [b + s / 4 for s in range(64)], [.4, .3, .9, .3])
        for s in range(64):
            if s % 4:
                m = root + 12 - (12 if root > 34 and s % 4 == 1 else 0) + (12 if s % 16 in (6, 14) else 1 if s % 32 == 31 else 0)
                p.put('bass', p.once((m, s % 2), lambda: T.bass_note(p, m, .22, .9 if s % 2 == 0 else .7, s, 420, 1900, 3.0)), b + s / 4)
            if s % 16 in (3, 5, 6, 11, 13):
                p.put('bones', p.once(('t', s % 16), lambda: S.mix(bell(80 + s % 7, .12, s), S.tick(.05, 2100, s) * .6)), b + s / 4, .8, .7 * np.sin(s))
        for q in range(16):
            p.put('sub', p.once(('s', root), lambda: T.sub_note(p, root, .9)), b + q)
        p.put('pad', S.male_choir(notes[0] - 12, 15 * p.beat, 'oh', i, 6, .3, .8), b); p.put('pad', S.male_choir(notes[2] - 12, 15 * p.beat, 'oh', i + 9, 6, .3, .8), b, .7)
        ev = stretch([tune[i]], [b], .5, -12)
        p.play('theme', ev, lambda m, d, v, i: S.mix(spectral(m, d, i, 1.0, .012, .3, 1.3, .5, 22), S.brass_section(m - 12, d, i, 4, .9, .03) * .6))
        for k in range(min(i, 4)):  # one more voice on each phrase, always on the melody's own notes
            p.play('more', moved(ev, (12, 0, 12, 24)[k]), lambda m, d, v, s: creature([m, m], d, 50 + k * 9 + s, 2.5, .25, .15, (.8, 1.2, .7, .6)[k], .02, .25), (-.7, .7, .3, -.3)[k])
        if i in (0, 4):
            p.put('hit', S.mix(bell(31, 7, i), F.braam(43, 3.4, i) * .8), b)
    p.drive, p.glue = .8, .4
    return p


FULL = {'perihelion': ('Perihelion', perihelion_full, 'perihelion.line-of-battle'), 'the-long-fall': ('The Long Fall', fall_full, 'the-long-fall.cold-frontier'),
        'no-more-beyond': ('No More Beyond', beyond_full, 'no-more-beyond.line-of-battle'), 'syzygy': ('Syzygy', syzygy_full, 'syzygy.line-of-battle'),
        'exploration': ('Exploration', explore_full, 'exploration.cold-frontier'), 'turn-planning': ('Turn Planning', plan_full, 'turn-planning.cold-frontier'),
        'fleet-battle': ('Fleet Battle', fleet_full, 'fleet-battle.cold-frontier'), 'xenoform': ('Xenoform', xeno_full, 'xenoform.the-aberrant')}
NEW = {'perihelion.cold-frontier': perihelion_cold2, 'perihelion.the-aberrant': perihelion_aberrant2, 'syzygy.the-aberrant': syzygy_aberrant2, 'fleet-battle.the-aberrant': fleet_aberrant2}
JOBS = {f'{k}.full': (k, f'{k}.full.mp3', 'full', t, fn, base) for k, (t, fn, base) in FULL.items()}
JOBS |= {f'{k}.2': (k.split('.')[0], f'{k}.2.mp3', 'new', FULL[k.split('.')[0]][0], fn, k) for k, fn in NEW.items()}


def make(name, out):
    cue, file, kind, title, fn, base = JOBS[name]
    np.random.seed(zlib.crc32(name.encode()))
    p = fn()
    x, info, _ = p.render()
    path = Path(out) / file
    path.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', *(['-abr', '1', '-b:a', f'{int(15000 / (x.shape[1] / SR))}k'] if kind == 'full' else ['-b:a', '128k']), '-metadata', f'title={title}', str(path)], input=x.T.astype('<f4').tobytes(), check=True)
    y = W.decode(path)
    if 20 * np.log10(W.peaks4(y).max()) > -1 and W.CEILING > -3.5:  # the encoder can overshoot: once more with more room
        W.CEILING -= 1.2
        return make(name, out)
    W.CEILING = -2.2
    e = 20 * np.log10(np.sqrt((y[:, :y.shape[1] // 2205 * 2205] ** 2).mean(axis=0).reshape(-1, 2205).mean(axis=1)) + 1e-7) < -55
    gaps, s = [], None
    for k, q in enumerate(list(e) + [False]):
        if q and s is None:
            s = k
        if not q and s is not None:
            if (k - s) * .05 > 1.5:
                gaps.append([round(s * .05, 1), round((k - s) * .05, 1)])
            s = None
    arc = [round(float(10 * np.log10((q ** 2).mean() + 1e-9)), 1) for q in np.array_split(y, 16, axis=1)]
    row = dict(file=file, cue=cue, kind=kind, base=base, title=title, bpm=p.bpm, key=p.key, seconds=round(p.loop_n / SR, 2), combat=p.combat, idea=p.idea)
    m = dict(piece=name, mb=round(path.stat().st_size / 1e6, 2), clash=p.clash(), gaps=gaps, arc=arc, **info, **W.measure(y))
    (Path(out) / 'measure').mkdir(exist_ok=True)
    (Path(out) / 'measure' / f'{name}.json').write_text(json.dumps(dict(row=row, measure=m), ensure_ascii=False) + '\n')
    print(json.dumps(m), flush=True)


if __name__ == '__main__':
    a = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    a.add_argument('--only', default=''); a.add_argument('--out', default=str(W.ROOT / '.venv' / 'westerlund-full')); a.add_argument('--list', action='store_true')
    a = a.parse_args()
    if a.list:
        sys.exit(print('\n'.join(JOBS)))
    for name in [n for n in JOBS if not a.only or n in a.only.split(',')]:
        make(name, a.out)
