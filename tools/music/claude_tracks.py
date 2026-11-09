#!/usr/bin/env python3
"""Claude's layered run tracks for No More Beyond: composition, rendering, sectioning, Opus encoding, manifests.

  python3 tools/music/claude_tracks.py perihelion [--masters DIR] [--no-encode]

Writes audio/music/<id>/*.opus and data/music/<id>.draft.json (status "draft"; the game only plays published).
Each layer may have several versions (full-loop renders); every section lists the distinct cuts as variant takes,
so the engine rotates takes between loops and unlocks later ones by run time (minSeconds).
Hooks and patterns are original. tools/music/originality.py checks them before rendering.
"""
import argparse, hashlib, json, subprocess, sys
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parent))
import claude_synth as S

ROOT = Path(__file__).resolve().parents[2]
SR = S.SR


# ---------------------------------------------------------------- song model
class Song:
    def __init__(self, id, title, bpm, bars, section_bars=8, tail=4.0):
        self.id, self.title, self.bpm, self.bars, self.section_bars = id, title, bpm, bars, section_bars
        self.beat = 60.0 / bpm
        self.loop_n = int(round(bars * 4 * self.beat * SR))
        assert abs(self.loop_n / SR - bars * 4 * self.beat) < 1e-9, 'tempo must give integer-sample bars'
        self.tail_n = int(tail * SR)
        self.loop_from = None  # section index the loop returns to (boss approach is played once, then held)
        self.layers = []  # dicts: id,label,role,channels,pan,gainDb,rules,versions:[(take_id,minSeconds,weight,render_fn)]

    def s(self, beats):
        return int(round(beats * self.beat * SR))

    def buf(self, ch=2):
        return np.zeros((2, self.loop_n + self.tail_n) if ch == 2 else self.loop_n + self.tail_n, np.float32)

    def kicks(self, pattern):
        return [self.s(b) for b in pattern]

    def layer(self, id, label, role, channels, rules, versions, pan=0.0, gainDb=0.0, smoothing=None, load=None):
        d = dict(id=id, label=label, role=role, channels=channels, pan=pan, gainDb=gainDb, rules=rules, versions=versions)
        if smoothing: d['smoothingSeconds'] = smoothing
        if load: d['load'] = load
        self.layers.append(d)


def rules(aggr=((0, 1), (1, 1)), prog=((0, 1), (3600, 1)), modes=None, mods=None):
    m = dict(running=1, pause=0, cards=0, chrono=1, emergence=1)
    m.update(modes or {})
    r = dict(aggression=[list(p) for p in aggr], progress=[list(p) for p in prog], modes=m)
    if mods:
        r['modifiers'] = {k: dict(defaultInput=d, curve=[list(p) for p in c]) for k, (d, c) in mods.items()}
    return r


def norm(x, rms_db):
    r = np.sqrt(np.mean(x.astype(np.float64) ** 2)) + 1e-12
    return (x * (10 ** (rms_db / 20) / r)).astype(np.float32)


# ---------------------------------------------------------------- shared instruments
def lead_note(song, m, dur_b, vel=1.0, seed=0, bright=1.0, glide_from=None):
    dur = dur_b * song.beat
    n = int((dur + 0.35) * SR)
    x = S.supersaw(m, n / SR, voices=7, detune=0.14, seed=seed, glide_from=glide_from, glide=0.045, vib=0.004)
    env = S.adsr(n, 0.004, 0.18, 0.62, 0.22, gate=dur)
    cut = (1400 + 5200 * bright) * (0.45 + 0.55 * np.exp(-np.arange(n) / SR / 0.16)) + 900
    y = np.stack([S.lp(x[c] * env, cut, 1.1) for c in range(2)])
    return S.sat(y * vel * 1.4, 1.6)


def pluck(song, m, dur_b, vel=1.0, seed=0, width=0.3):
    dur = dur_b * song.beat
    n = int((dur + 0.3) * SR)
    o = S.pulse_osc(np.full(n, S.hz(m)), width, 0.0) * 0.6 + S.saw_osc(np.full(n, S.hz(m + 12.03)), 0.3) * 0.3
    env = S.adsr(n, 0.002, 0.09, 0.25, 0.12, gate=dur)
    return S.lp(o * env, 600 + 6500 * np.exp(-np.arange(n) / SR / 0.07), 1.6) * vel


def pad_chord(song, notes, dur_b, seed=0, cutoff=1800):
    dur = dur_b * song.beat
    n = int((dur + 0.8) * SR)
    acc = np.zeros((2, n), np.float32)
    for k, m in enumerate(notes):
        acc += S.supersaw(m, n / SR, voices=5, detune=0.22, seed=seed + k)
    env = S.adsr(n, 0.35, 0.6, 0.85, 0.7, gate=dur)
    return np.stack([S.lp(acc[c] * env, cutoff, 0.8) for c in range(2)]) / len(notes) * 1.6


def bass_note(song, m, dur_b, vel=1.0, seed=0, cutoff=900, env_amt=2400, drive=2.4, glide_from=None):
    dur = dur_b * song.beat
    n = int((dur + 0.06) * SR)
    o = S.mono_saw(m, n / SR, seed=seed, sub=0.5, glide_from=glide_from, glide=0.05, unison=2, detune=0.07)
    env = S.adsr(n, 0.002, 0.12, 0.7, 0.04, gate=dur)
    cut = cutoff + env_amt * np.exp(-np.arange(n) / SR / 0.06)
    return S.sat(S.lp(o * env, cut, 1.3) * vel, drive)


def sub_note(song, m, dur_b, vel=1.0):
    dur = dur_b * song.beat
    n = int((dur + 0.03) * SR)
    o = S.sine_osc(np.full(n, S.hz(m)), 0.0) + 0.18 * S.sine_osc(np.full(n, S.hz(m) * 2), 0.0)
    return o * S.adsr(n, 0.004, 0.2, 0.9, 0.03, gate=dur) * vel


def render_notes(song, events, voice, ch=2, **kw):
    """events: (beat, midi, dur_beats, vel). voice(song, m, dur, vel, seed=?, **kw)."""
    b = song.buf(ch)
    prev = None
    for i, (beat, m, d, v) in enumerate(events):
        sig = voice(song, m, d, v, seed=i, **kw)
        S.place(b, sig, song.s(beat))
        prev = m
    return b


def finish(song, b, ch, fx=None):
    if song.loop_from:  # the loop restarts at loop_from, so the overhang belongs there, not on the intro
        start = song.loop_from * (song.loop_n // (song.bars // song.section_bars))
        out = b[..., :song.loop_n].copy()
        tail = b[..., song.loop_n:]
        m = min(tail.shape[-1], song.loop_n - start)
        out[..., start:start + m] += tail[..., :m]
        b = out
        if fx:
            b = fx(b)
    else:
        b = S.wrap(b, song.loop_n)
        if fx:  # circular: process two loops, keep the second, so the seam keeps the effect's tail (Nov 9)
            n = b.shape[-1]
            b = fx(np.concatenate([b, b], axis=-1))[..., n:2 * n]
    if fx:
        if b.ndim == 2 and ch == 1:
            b = b.mean(axis=0)
    return b.astype(np.float32)


# ---------------------------------------------------------------- Perihelion (track 1)
# 150 BPM, 48 bars (76.8 s), six 8-bar sections. A minor with a raised-4th colour: the identity is the
# D#->E rub (sharp four rising into the fifth). Home: Am F G E. Lift: the whole progression a minor third up
# (Cm Ab Bb G). Tension: E pedal. Climax: home with the heavy hook.
A2, F2, G2, E2 = 45, 41, 43, 40
HOME = [(A2, [57, 60, 64, 69]), (F2, [53, 57, 60, 64]), (G2, [55, 59, 62, 67]), (E2, [52, 56, 59, 64])]
LIFT = [(r + 3, [m + 3 for m in v]) for r, v in HOME]
TENSE = [(E2, [52, 59, 64, 71]), (E2, [53, 57, 60, 64]), (E2, [52, 56, 59, 64]), (E2, [50, 53, 57, 62])]
PLAN = ['home', 'home', 'lift', 'lift', 'tense', 'home']  # 8 bars each
HARM = {'home': HOME, 'lift': LIFT, 'tense': TENSE}
SHIFT = {'home': 0, 'lift': 3, 'tense': 0}
HOOK_IN = {1, 2, 3, 5}
# Hook: four 2-bar cells over the four chords, (16th step, midi, length in 16ths). Steps 0..31.
# Anchors root/fifth, colour notes delayed to cell ends, 40-50% of starts on off-16ths; cells A and C leave
# steps 23..31 open for the answer (call and response); C is a sequence of A a step lower; D cadences with G#.
CELL_A = [(0, 76, 3), (3, 81, 3), (6, 83, 2), (10, 84, 3), (13, 83, 3), (16, 81, 3), (19, 76, 4)]
CELL_B = [(0, 76, 3), (3, 81, 3), (6, 84, 2), (10, 88, 3), (13, 86, 3), (16, 84, 3), (19, 81, 3), (22, 79, 2), (25, 81, 2), (27, 84, 5)]
CELL_C = [(0, 74, 3), (3, 79, 3), (6, 81, 2), (10, 83, 3), (13, 81, 3), (16, 79, 3), (19, 74, 4)]
CELL_D = [(0, 76, 3), (3, 80, 3), (6, 83, 2), (10, 86, 3), (13, 84, 3), (16, 83, 6), (22, 80, 2), (25, 81, 2), (27, 75, 2), (29, 76, 3)]
HOOK = [CELL_A, CELL_B, CELL_C, CELL_D]
# Answer (response) in the open steps of cells A and C: sharp-four -> five, then a falling minor third.
ANS_A = [(25, 75, 1), (26, 76, 2), (29, 79, 1), (30, 76, 2)]
ANS_C = [(25, 73, 1), (26, 74, 2), (29, 77, 1), (30, 74, 2)]
ANS_A2 = [(24, 76, 1), (25, 79, 1), (26, 81, 2), (29, 80, 1), (30, 76, 2)]  # later answer: rising, ends on G#
ANS_C2 = [(24, 74, 1), (25, 77, 1), (26, 79, 2), (29, 78, 1), (30, 74, 2)]


def third_below(m, cell):
    """Diatonic third below in A minor (G# over the E chord, cell 3)."""
    pcs = [9, 11, 0, 2, 4, 5, 8 if cell == 3 else 7]
    below = [x for x in range(m - 5, m - 2) if x % 12 in pcs]
    return below[-1] if below else m - 3


def hook_events(version):
    ev = []
    for sec, kind in enumerate(PLAN):
        if sec not in HOOK_IN:
            continue
        sh = SHIFT[kind]
        for c, cell in enumerate(HOOK):
            base = sec * 32 + c * 8  # beats
            notes = list(cell)
            if version == 'vary' and c in (2, 3):  # anticipation: pull C and D one 16th early; neighbour grace on C
                notes = [(s - 1 if s else s, m, l) for s, m, l in notes]
                if c == 2:
                    notes = [(0, notes[0][1], 1), (1, notes[0][1] + 2, 1)] + notes[1:]
            for s, m, l in notes:
                up = 12 if (version == 'soar' and c in (1, 3) and sec == 5) else 0
                ev.append((base + s / 4, m + sh + up, l / 4, 0.95 if s % 4 else 1.0))
                if version == 'soar' and sec in (3, 5):
                    ev.append((base + s / 4, third_below(m + up, c) + sh, l / 4, 0.5))
    return ev


def answer_events(version):
    ev = []
    for sec, kind in enumerate(PLAN):
        sh = SHIFT[kind]
        for c in range(4):
            base = sec * 32 + c * 8
            if sec in HOOK_IN:
                if c in (0, 2):
                    motif = (ANS_A if c == 0 else ANS_C) if version == 'base' else (ANS_A2 if c == 0 else ANS_C2)
                else:
                    continue
            else:  # intro/tension sections: answer motif every cell, octave lower, as the main melodic voice
                motif = [(s, m - 12, l) for s, m, l in (ANS_A if version == 'base' else ANS_A2)]
                motif += [(s - 16, m, l) for s, m, l in motif] if kind == 'tense' and c >= 2 else []
            for s, m, l in motif:
                ev.append((base + s / 4, m + sh, l / 4, 0.85))
    return ev


def perihelion():
    song = Song('perihelion', 'Perihelion', 150, 48)
    B = song.beat
    four = [b for b in range(48 * 4)]
    # Kick: four on the floor; tension section starts half-time for 4 bars, last beat of each section drops out.
    kick_beats = []
    for b in four:
        sec, bar, beat = b // 32, (b % 32) // 4, b % 4
        if PLAN[sec] == 'tense' and bar < 4 and beat % 2:
            continue
        if b % 32 == 31:
            continue
        kick_beats.append(b)
    ks = song.kicks(kick_beats)
    duck = S.duck(song.loop_n + song.tail_n, ks, 0.55, release=0.16)
    duck_hard = S.duck(song.loop_n + song.tail_n, ks, 0.8, release=0.13)

    def v_kick(_):
        b = song.buf(1)
        k = S.kick(1.0, 0.42, 47, 0.7, 2.0)
        for x in ks:
            S.place(b, k, x)
        return finish(song, b, 1)

    def v_clap(_):
        b = song.buf(1)
        c = S.clap()
        for b4 in range(48 * 4):
            sec, bar = b4 // 32, (b4 % 32) // 4
            if b4 % 2 == 1 and not (PLAN[sec] == 'tense' and bar < 4) and b4 % 32 != 31:
                S.place(b, c, song.s(b4))
        # build: 16th snare roll over the last bar of the tension section, rising
        sn = S.snare(0.18, 220)
        for k in range(16):
            S.place(b, sn * (0.25 + 0.75 * k / 15), song.s(4 * 32 + 28 + k / 4))
        return finish(song, b, 1, lambda x: S.reverb(x, 0.22, 1.4, 6000))

    def v_hats(version):
        b = song.buf(2)
        oh, ch = S.hat(0.22, 4, 7500, 0.5), S.hat(0.05, 5, 9500, 0.3)
        for st in range(48 * 16):
            beat, sub = st // 4, st % 4
            if sub == 2:
                S.place(b, S.stereo(oh * 0.8, 0.15), song.s(st / 4))
            elif PLAN[beat // 32] != 'tense' or (beat % 32) >= 16:
                v = (0.55 if sub == 0 else 0.35) * (1.0 if sub != 3 else 0.7)
                S.place(b, S.stereo(ch * v, -0.25), song.s(st / 4))
                if version == 'shuffle' and sub == 3 and st % 8 == 7:
                    S.place(b, S.stereo(ch * 0.25, -0.3), song.s(st / 4 + 0.125))
        return finish(song, b, 2, lambda x: S.reverb(x, 0.12, 0.9, 8000))

    BREAKS = {
        'base': [(4, 1), (7, .35), (10, .5), (12, 1), (14, .3), (20, 1), (23, .4), (26, .55), (28, 1), (30, .35), (31, .25)],
        'alt': [(4, 1), (6, .3), (9, .45), (12, 1), (15, .4), (18, .3), (20, 1), (22, .35), (25, .5), (28, 1), (29, .3)],
    }

    def v_break(version):
        b = song.buf(2)
        sn, gh = S.snare(0.26, 200, 1.0, 21, 5500), S.snare(0.12, 240, 0.8, 22, 7000)
        ride = S.hat(0.3, 23, 6000, 0.8)
        pat = BREAKS['alt' if version == 'alt' else 'base']
        for sec in range(6):
            if PLAN[sec] == 'tense':
                continue
            for half in range(4):  # 2-bar break, four times per section
                base = sec * 32 + half * 8
                for st, v in pat:
                    S.place(b, S.stereo((sn if v > .9 else gh) * v, 0.1 if v > .9 else -0.2), song.s(base + st / 4))
                for st in range(0, 32, 2):
                    S.place(b, S.stereo(ride * (0.3 if st % 4 else 0.45), 0.35), song.s(base + st / 4))
            if version == 'fills':  # tom fill across the last bar of the section
                for k, m in enumerate([55, 55, 52, 52, 50, 50, 47, 45]):
                    S.place(b, S.stereo(S.tom(m, 0.3, 30 + k), -0.4 + k * 0.1), song.s(sec * 32 + 28 + k / 2))
        return finish(song, b, 2, lambda x: S.reverb(x, 0.18, 1.2, 7000))

    def chords_for(sec):
        return HARM[PLAN[sec]]

    def v_sub(_):
        b = song.buf(1)
        for sec in range(6):
            for c, (root, _) in enumerate(chords_for(sec)):
                for k in range(8):  # quarter notes, octave pop on the last
                    m = root - 12 + (12 if k == 7 and PLAN[sec] != 'tense' else 0)
                    S.place(b, sub_note(song, m, 0.95), song.s(sec * 32 + c * 8 + k))
        return finish(song, b, 1) * duck[:song.loop_n]

    def v_drive(version):
        b = song.buf(1)
        for sec in range(6):
            for c, (root, _) in enumerate(chords_for(sec)):
                base = sec * 32 + c * 8
                r = root
                if version == 'roll':  # trance roll: every 16th but the downbeat (kick owns it)
                    for st in range(32):
                        if st % 4 == 0:
                            continue
                        m = r + (12 if st % 8 == 6 else 0)
                        S.place(b, bass_note(song, m, 0.22, 0.9 if st % 2 else 0.75, st, 700, 2600), song.s(base + st / 4))
                elif version == 'step':  # DnB-style syncopation with slides
                    prev = None
                    for st, oc in [(0, 0), (3, 0), (6, 12), (10, 0), (11, 7), (14, 0), (16, 0), (19, 12), (22, 0), (26, 10), (27, 12), (30, 0)]:
                        m = r + oc
                        S.place(b, bass_note(song, m, 0.5, 1.0, st, 500, 3400, 3.2, glide_from=prev), song.s(base + st / 4))
                        prev = m
                else:  # reese: sustained detuned saws, slow filter motion
                    n = song.s(8)
                    o = S.mono_saw(r, n / SR, seed=c, unison=4, detune=0.32)
                    t = np.arange(n) / SR
                    cut = 380 + 520 * (0.5 + 0.5 * np.sin(2 * np.pi * t / (4 * B)))
                    S.place(b, S.sat(S.lp(o, cut, 2.0) * S.adsr(n, 0.02, 0.3, 0.9, 0.1), 2.6), song.s(base))
        return finish(song, b, 1) * duck_hard[:song.loop_n]

    def v_pad(_):
        b = song.buf(2)
        for sec in range(6):
            for c, (_, notes) in enumerate(chords_for(sec)):
                S.place(b, pad_chord(song, notes, 8, seed=sec * 4 + c, cutoff=1500 if PLAN[sec] != 'lift' else 2400), song.s(sec * 32 + c * 8))
        return finish(song, b, 2, lambda x: S.reverb(x, 0.35, 3.2, 4500)) * duck[:song.loop_n]

    ARPS = {'up': [0, 1, 2, 3, 2, 1, 0, 2], 'three': [0, 2, 3]}

    def v_arp(version):
        b = song.buf(2)
        pat = ARPS['three' if version == 'three' else 'up']
        for sec in range(6):
            for c, (_, notes) in enumerate(chords_for(sec)):
                tones = [m + 12 for m in notes]
                for st in range(32):
                    m = tones[pat[(sec * 32 + c * 8 + st) % len(pat)] % len(tones)]
                    v = 0.85 if st % 4 == 0 else 0.6
                    S.place(b, S.stereo(pluck(song, m, 0.2, v, st, 0.22 + 0.2 * (c % 2)), 0.25 * np.sin(st)), song.s(sec * 32 + c * 8 + st / 4))
        return finish(song, b, 2, lambda x: S.reverb(S.delay(x, B, 0.75, 0.42, 0.3), 0.2, 2.0, 6000)) * duck[:song.loop_n]

    def v_hook(version):
        b = render_notes(song, hook_events(version), lambda s, m, d, v, seed: lead_note(s, m, d, v, seed))
        return finish(song, b, 2, lambda x: S.reverb(S.delay(x, B, 0.75, 0.33, 0.22), 0.28, 2.6, 6500)) * duck[:song.loop_n] ** 0.5

    def v_answer(version):
        b = render_notes(song, answer_events(version), lambda s, m, d, v, seed: pluck(s, m, d, v, seed, 0.45), ch=1)
        return finish(song, b, 1, lambda x: S.delay(x, B, 0.5, 0.35, 0.25).mean(axis=0))

    def v_heavy(_):
        ev = [(t, m - 12, d, v) for t, m, d, v in hook_events('base') if int(t // 32) in (2, 3, 5)]
        b = render_notes(song, ev, lambda s, m, d, v, seed: S.sat(lead_note(s, m, d, v, seed, 0.6), 2.8))
        b2 = render_notes(song, [(t, m + 12, d, v * 0.35) for t, m, d, v in ev], lambda s, m, d, v, seed: lead_note(s, m, d, v, seed + 99, 1.0))
        return finish(song, b + b2, 2, lambda x: S.reverb(x, 0.2, 1.8, 7000)) * duck[:song.loop_n] ** 0.7

    def v_tension(_):
        b = song.buf(1)
        for sec in range(6):
            dom = (E2 if PLAN[sec] != 'lift' else G2) + 12  # dominant of the current key area (E in A minor, G in C minor)
            for st in range(0, 32 * 4, 2):  # throbbing 8ths on the dominant
                S.place(b, bass_note(song, dom, 0.4, 0.55 + 0.45 * ((st // 2) % 2), st, 300, 1200 + 25 * (st % 64), 3.0), song.s(sec * 32 + st / 4))
            for c in range(4):  # identity rub up high: sharp four -> five, once per cell
                five = dom + 24
                S.place(b, pluck(song, five - 1, 0.25, 0.5, c, 0.1), song.s(sec * 32 + c * 8 + 6.5))
                S.place(b, pluck(song, five, 1.0, 0.6, c + 9, 0.1), song.s(sec * 32 + c * 8 + 6.75))
        return finish(song, b, 1, lambda x: S.reverb(x, 0.25, 2.0, 3000).mean(axis=0))

    def v_alarm(_):
        b = song.buf(1)
        for sec in range(6):
            root = chords_for(sec)[0][0] + 12
            for c in range(4):
                for st, m in [(2, 0), (3, 6), (10, 0), (11, 6)]:  # tritone stabs on off-beats
                    n = song.s(0.5)
                    x = S.mono_saw(root + m, n / SR, seed=st, unison=3, detune=0.12)
                    S.place(b, S.sat(S.lp(x * S.adsr(n, 0.003, 0.12, 0.4, 0.05), 1400, 2.4), 2.2), song.s(sec * 32 + c * 8 + st / 2))
        return finish(song, b, 1, lambda x: S.reverb(x, 0.3, 1.6, 2500).mean(axis=0))

    def v_chrono(_):
        b = song.buf(2)
        for sec in range(6):
            for c, (_, notes) in enumerate(chords_for(sec)):
                n = song.s(8)
                t = np.arange(n) / SR
                acc = np.zeros(n, np.float32)
                for k, m in enumerate(notes):
                    f = np.full(n, S.hz(m + 24))
                    acc += S.sine_osc(f, k * .2) + 0.3 * S.sine_osc(f * 3.01, k * .1)
                swell = (t / t[-1]) ** 2.2  # reversed swell into each chord change
                S.place(b, S.stereo(acc * swell * 0.25, 0.3 * (-1) ** c), song.s(sec * 32 + c * 8))
        return finish(song, b, 2, lambda x: S.reverb(x, 0.6, 5.0, 7000))

    def v_ovr(_):
        b = song.buf(2)
        rng = np.random.default_rng(5)
        tick = S.hat(0.03, 40, 4000, 0.9)
        for sec in range(6):
            root = chords_for(sec)[0][0]
            n = song.s(32)
            t = np.arange(n) / SR
            drone = S.mono_saw(root - 12, n / SR, seed=sec, unison=3, detune=0.5)
            S.place(b, S.stereo(S.lp(drone, 220 + 160 * np.sin(2 * np.pi * t / (8 * B)) ** 2, 1.5) * 0.6), song.s(sec * 32))
            for st in range(0, 128, 2):  # clock ticks, accelerating feel via alternating gaps
                S.place(b, S.stereo(tick * (0.6 if st % 8 == 0 else 0.3), rng.uniform(-.6, .6)), song.s(sec * 32 + st / 4 + (0.06 if st % 4 else 0)))
        return finish(song, b, 2, lambda x: S.reverb(x, 0.4, 3.0, 3000))

    def v_fx(_):
        b = song.buf(2)
        cr = S.crash()
        for sec in range(6):
            if sec in (0, 2, 5):
                S.place(b, cr, song.s(sec * 32))
        S.place(b, S.riser(8 * B, 70), song.s(1 * 32 + 24))   # into the lift
        S.place(b, S.riser(8 * B, 71, 200, 11000), song.s(4 * 32 + 24))  # into the climax
        S.place(b, S.downlifter(), song.s(4 * 32))
        S.place(b, S.impact(), song.s(5 * 32))
        return finish(song, b, 2, lambda x: S.reverb(x, 0.3, 2.6, 6000))

    R = rules
    quiet = dict(pause=0, cards=0)
    song.layer('kick', 'Kick', 'Four-on-the-floor pulse; half-time at the tension section', 1,
               R(((0, .8), (.3, 1)), ((0, .7), (20, 1)), quiet), [('base', 0, 1, v_kick)], gainDb=1)
    song.layer('clap', 'Clap', 'Backbeat and the snare-roll build', 1,
               R(((0, 0), (.1, 0), (.25, 1)), ((0, 0), (30, 0), (45, 1)), quiet), [('base', 0, 1, v_clap)], gainDb=-6)
    song.layer('hats', 'Hats', 'Off-beat open hats, 16th closed hats; shuffle take after 4:00', 2,
               R(((0, .35), (.4, 1)), ((0, .4), (60, 1)), quiet), [('base', 0, 1, v_hats), ('shuffle', 240, 1, v_hats)], gainDb=-6)
    song.layer('break', 'Break', 'Drum-and-bass ghost-snare break over the pulse; fills unlock at 6:40', 2,
               R(((0, 0), (.45, 0), (.7, 1)), ((0, 0), (150, 0), (210, 1)), quiet, {'kills': (0, ((0, .75), (1, 1)))}),
               [('base', 0, 1, v_break), ('alt', 240, 1, v_break), ('fills', 400, 1, v_break)], gainDb=-8)
    song.layer('sub', 'Sub', 'Sine sub on chord roots; the quiet bed', 1,
               R(modes=dict(pause=.7, cards=.7)), [('base', 0, 1, v_sub)], gainDb=0)
    song.layer('drive', 'Drive bass', 'Distorted bass: trance roll, DnB step (3:00), reese (8:00)', 1,
               R(((0, 0), (.15, .45), (.5, 1)), ((0, 0), (25, 0), (55, 1)), quiet),
               [('roll', 0, 1, v_drive), ('step', 180, 1, v_drive), ('reese', 480, 1, v_drive)], gainDb=-5)
    song.layer('pad', 'Pad', 'Chord bed; thins as aggression rises', 2,
               R(((0, 1), (1, .7)), modes=dict(pause=1, cards=1)), [('base', 0, 1, v_pad)], gainDb=-10)
    song.layer('arp', 'Arp', 'Trance arpeggio; 3-against-4 take after 5:00', 2,
               R(((0, .5), (.5, 1)), ((0, 0), (80, 0), (120, 1)), dict(pause=.45, cards=.45), {'chrono': (0, ((0, 1), (1, .5)))}),
               [('up', 0, 1, v_arp), ('three', 300, 1, v_arp)], gainDb=-13)
    song.layer('hook', 'Hook', 'Main melody; anticipation take after 2:00, soaring harmony after 7:00; muffles at low health', 2,
               R(((0, 0), (.18, 0), (.35, 1)), ((0, 0), (40, 0), (70, 1)), quiet, {'health': (1, ((0, .55), (.35, 1)))}),
               [('base', 0, 1, v_hook), ('vary', 120, 1, v_hook), ('soar', 420, 1, v_hook)], gainDb=-7)
    song.layer('answer', 'Answer', 'Call-and-response pluck; leads the intro and tension sections; kill bursts lift it', 1,
               R(((0, .4), (.4, 1)), ((0, .6), (30, 1)), quiet, {'kills': (0, ((0, .7), (.5, 1)))}),
               [('base', 0, 1, v_answer), ('rise', 200, 1, v_answer)], pan=.25, gainDb=-9, smoothing=.2)
    song.layer('heavy', 'Heavy hook', 'Distorted octave doubling of the hook in the lift and climax; kill bursts and high health', 2,
               R(((0, 0), (.55, 0), (.85, 1)), ((0, 0), (300, 0), (360, 1)), quiet,
                 {'kills': (0, ((0, .45), (.6, 1))), 'health': (1, ((0, .3), (.6, .8), (.9, 1)))}),
               [('base', 0, 1, v_heavy)], gainDb=-9, smoothing=.18)
    song.layer('tension', 'Tension', 'Dominant pedal throb and the sharp-four rub; rises as health falls', 1,
               R(modes=dict(pause=0, cards=0), mods={'health': (1, ((0, 1), (.3, .85), (.5, 0), (1, 0)))}),
               [('base', 0, 1, v_tension)], gainDb=-8, smoothing=1.0)
    # Elite alarm layer cut (Tyler, Desk feedback Nov 2: run tracks don't need an elite alarm).
    song.layer('chrono', 'Chrono', 'Glass swells while aiming in slowed time', 2,
               R(modes=dict(pause=0, cards=0), mods={'chrono': (0, ((0, 0), (1, 1)))}), [('base', 0, 1, v_chrono)], gainDb=-10, smoothing=.25)
    song.layer('ovr', 'Overdrive', 'Low drone and clock ticks during OVR', 2,
               R(modes=dict(pause=0, cards=0), mods={'ovr': (0, ((0, 0), (1, 1)))}), [('base', 0, 1, v_ovr)], gainDb=-9, smoothing=.25)
    song.layer('fx', 'FX', 'Crashes, risers, downlifter and impact at section changes', 2,
               R(((0, .4), (.6, 1)), ((0, .5), (60, 1)), quiet), [('base', 0, 1, v_fx)], gainDb=-9)
    return song


SONGS = {'perihelion': perihelion}
ROLE_RMS = -20.0
MIX_TRIM_DB = -1.5  # loudness parity with the shipped GPT tracks (~-20 dB RMS at peak state), ~0.8 peak headroom  # every stem is normalized to this RMS before its gainDb; manifest gainDb sets the mix


# ---------------------------------------------------------------- build
def build(song, masters, encode=True, bitrate='96k', revision=None):
    import soundfile as sf
    out_dir = ROOT / 'audio/music' / song.id
    out_dir.mkdir(parents=True, exist_ok=True)
    masters = Path(masters) / song.id
    masters.mkdir(parents=True, exist_ok=True)
    nsec = song.bars // song.section_bars
    sec_n = song.loop_n // nsec
    assert sec_n * nsec == song.loop_n
    layers, sections = [], [dict(id=f's{i}', startFrame=i * sec_n, endFrame=(i + 1) * sec_n, assets={}) for i in range(nsec)]
    for L in song.layers:
        renders = []
        for take, min_s, weight, fn in L['versions']:
            x = fn(take)
            if L['channels'] == 1 and x.ndim == 2:
                x = x.mean(axis=0)
            renders.append((take, min_s, weight, x))
        # RMS-normalize the base take, then cap the peak at 0.97 across every take; the level lost to the cap is
        # handed to the manifest gain (dB) so the mix balance set in gainDb is preserved.
        scale = 10 ** (ROLE_RMS / 20) / (np.sqrt(np.mean(renders[0][3].astype(np.float64) ** 2)) + 1e-12)
        raw_peak = max(float(np.abs(x).max()) for *_, x in renders) * scale
        comp_db = 0.0
        if raw_peak > 0.97:
            comp_db = 20 * np.log10(raw_peak / 0.97)
            scale *= 0.97 / raw_peak
        peak = 0.0
        for i in range(nsec):
            takes, seen = [], {}
            for take, min_s, weight, x in renders:
                cut = (x[..., i * sec_n:(i + 1) * sec_n] * scale).astype(np.float32)
                key = hashlib.sha256(np.round(cut * 32767).astype(np.int16).tobytes()).hexdigest()
                if key in seen:
                    continue
                seen[key] = take
                peak = max(peak, float(np.abs(cut).max()))
                name = f"{L['id']}-{i}-{take}"
                flac = masters / f'{name}.flac'
                sf.write(flac, cut.T if cut.ndim == 2 else cut, SR, subtype='PCM_24')
                a = dict(id=take, file=None, frames=sec_n, bytes=0, sha256='0' * 64)
                if min_s:
                    a['minSeconds'] = min_s
                if weight != 1:
                    a['weight'] = weight
                if encode:
                    tmp = out_dir / f'{name}.tmp.opus'
                    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(flac), '-fflags', '+bitexact', '-flags:a', '+bitexact', '-c:a', 'libopus', '-b:a', bitrate, '-vbr', 'on',
                                    '-application', 'audio', '-map_metadata', '-1', str(tmp)], check=True)
                    data = tmp.read_bytes()  # bitexact: no random Ogg serial, so equal audio gives an equal file shared by revisions
                    h = hashlib.sha256(data).hexdigest()
                    final = out_dir / f'{name}-{h[:12]}.opus'
                    tmp.replace(final)
                    a.update(file=final.name, bytes=len(data), sha256=h)
                takes.append(a)
            sections[i]['assets'][L['id']] = takes[0] if len(takes) == 1 else {'variants': takes}
            if len(takes) == 1:
                takes[0].pop('id', None); takes[0].pop('minSeconds', None); takes[0].pop('weight', None)
        layer = {k: L[k] for k in ('id', 'label', 'role', 'channels', 'pan', 'gainDb', 'rules')}
        gain = L['gainDb'] + comp_db + MIX_TRIM_DB
        if gain > 3:
            print(f"  WARNING {L['id']}: needs {gain:.1f} dB, capped at +3")
        layer.update(enabled=True, peak=round(min(1.0, peak), 4), gainDb=round(min(3.0, gain), 2))
        for k in ('smoothingSeconds', 'load'):
            if k in L:
                layer[k] = L[k]
        layers.append(layer)
        print(f"  {L['id']:8s} takes/section {[len(s['assets'][L['id']].get('variants', [0])) for s in sections]} peak {peak:.3f}", flush=True)
    # Remove takes no other revision of this track still uses (r1 and r2 drafts share one folder; equal takes share a file).
    keep = json.dumps([s['assets'] for s in sections])
    for mp in (ROOT / 'data/music').glob(f'{song.id}.*.json'):
        if revision and mp.name == f'{song.id}.{revision}.json':
            continue
        keep += mp.read_text(encoding='utf-8')
    if encode:
        for d in out_dir.glob('*.opus'):
            if d.name not in keep:
                d.unlink()
    manifest = dict(schemaVersion=1, id=song.id, title=song.title, revision='claude-r1', parentRevision=None, status='draft',
                    bpm=song.bpm, bars=song.bars, sampleRate=SR, frames=song.loop_n, assetBase=f'../../audio/music/{song.id}/',
                    layers=layers, sections=sections,
                    transition=dict(fadeInSeconds=1.5, fadeOutSeconds=2.5, smoothingSeconds=.8, quantizeBeats=1, deadband=.05, holdSeconds=1.2),
                    author='Claude', note='Draft. Original composition; see docs/music/claude-tracks.md.')
    if song.loop_from:
        manifest['loopFrom'] = song.loop_from
    return manifest


def all_songs():
    import claude_song, claude_runs, claude_fusion
    return {**SONGS, **claude_song.SONGS, **claude_runs.SONGS, **claude_fusion.SONGS}


def main():
    SONGS.update(all_songs())
    a = argparse.ArgumentParser()
    a.add_argument('song', choices=sorted(SONGS))
    a.add_argument('--masters', default=str(ROOT / '.venv/claude-music-masters'))
    a.add_argument('--no-encode', action='store_true')
    a.add_argument('--revision', default='claude-r1')
    a = a.parse_args()
    song = SONGS[a.song]()
    print(f'{song.title}: {song.bpm} BPM, {song.bars} bars, {song.loop_n / SR:.2f} s, {len(song.layers)} layers', flush=True)
    m = build(song, a.masters, not a.no_encode, revision=a.revision)
    m['revision'] = a.revision
    if not a.no_encode:
        path = ROOT / 'data/music' / f'{song.id}.{a.revision}.json'
        path.write_text(json.dumps(m, indent=2) + '\n', encoding='utf-8')
        print('wrote', path.relative_to(ROOT))


if __name__ == '__main__':
    main()


ORIGINALITY_LINES = {'perihelion': lambda: {
    'hook': hook_events('base'), 'hook-vary': hook_events('vary'), 'hook-soar': [e for e in hook_events('soar') if e[3] > .6],
    'answer': answer_events('base'), 'answer-rise': answer_events('rise')}}


def originality_lines():
    import claude_song, claude_runs, claude_fusion, claude_pro_runs
    return {**ORIGINALITY_LINES, **claude_song.ORIGINALITY, **claude_runs.ORIGINALITY, **claude_fusion.ORIGINALITY, **claude_pro_runs.ORIGINALITY}
