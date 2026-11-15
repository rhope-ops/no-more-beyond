"""Shared layer builders for Claude's tracks after Perihelion, plus the track definitions themselves.

Each track is a function returning a claude_tracks.Song. Builders take a chord list: one entry per chord with
(section, start beat, length in beats, bass root, chord notes). Perihelion keeps its own code in claude_tracks.py so
its approved audio stays reproducible.
"""
import numpy as np
import claude_synth as S
import claude_tracks as T

SR = S.SR


def chords(plan, harm, beats_per_section=32):
    out = []
    for sec, kind in enumerate(plan):
        prog = harm[kind]
        span = beats_per_section / len(prog)
        for c, (root, notes) in enumerate(prog):
            out.append(dict(sec=sec, kind=kind, c=c, beat=sec * beats_per_section + c * span, len=span, root=root, notes=notes))
    return out


def step(at, lo=0.0, hi=1.0, w=0.012):
    """Curve that jumps from lo to hi at input `at` (used for the deadline warnings at each sixth of T)."""
    return ((0, lo), (max(.001, at - w), lo), (min(.999, at + w), hi), (1, hi))


def hits(song, sample, beats, ch=2, pan=0.0, vel=None, fx=None):
    b = song.buf(ch)
    s = S.stereo(sample, pan) if ch == 2 else sample
    for i, bt in enumerate(beats):
        S.place(b, s * (vel[i] if vel else 1.0), song.s(bt))
    return T.finish(song, b, ch, fx)


def line(song, events, voice, ch=2, fx=None, duck=None):
    b = T.render_notes(song, events, voice, ch=ch)
    out = T.finish(song, b, ch, fx)
    return out * duck[: song.loop_n] if duck is not None else out


def sub_layer(song, chs, pattern=(0, 1, 2, 3, 4, 5, 6, 7), octave=-12, length=0.9, skip=()):
    b = song.buf(1)
    for ch in chs:
        if ch['kind'] in skip:
            continue
        for k in pattern:
            if k < ch['len']:
                S.place(b, T.sub_note(song, ch['root'] + 12 + octave, length), song.s(ch['beat'] + k))
    return T.finish(song, b, 1)


def pad_layer(song, chs, cutoff=1800, kind='saw', vowel='ah', skip=(), octave=0):
    b = song.buf(2)
    for i, ch in enumerate(chs):
        if ch['kind'] in skip:
            continue
        notes = [m + octave for m in ch['notes']]
        dur = ch['len'] * song.beat
        x = S.choir(notes, dur, vowel, seed=i) if kind == 'choir' else T.pad_chord(song, notes, ch['len'], seed=i, cutoff=cutoff)
        S.place(b, x, song.s(ch['beat']))
    return T.finish(song, b, 2, lambda x: S.reverb(x, 0.4, 3.4, 4500))


def arp_layer(song, chs, pattern, per_beat=4, octave=12, skip=(), width=0.25, vel=(0.85, 0.6), pluck=None):
    b = song.buf(2)
    for ch in chs:
        if ch['kind'] in skip:
            continue
        tones = [m + octave for m in ch['notes']]
        steps = int(ch['len'] * per_beat)
        for st in range(steps):
            m = tones[pattern[st % len(pattern)] % len(tones)] + (12 if pattern[st % len(pattern)] >= len(tones) else 0)
            v = vel[0] if st % per_beat == 0 else vel[1]
            S.place(b, S.stereo((pluck or T.pluck)(song, m, 0.8 / per_beat * 4 / 4, v, st, width), 0.3 * np.sin(st * 1.7)), song.s(ch['beat'] + st / per_beat))
    return b


def cells_to_events(cells, base_beat, shift=0, vel=1.0, up=0):
    return [(base_beat + s / 4, m + shift + up, l / 4, vel * (0.95 if s % 4 else 1.0)) for s, m, l in cells]


def third_below(m, pcs):
    below = [x for x in range(m - 5, m - 2) if x % 12 in pcs]
    return below[-1] if below else m - 3


# ============================================================ Indivisible (boss score, r3: rebuilt from the ground up)
# The Administrator: "too much going on, clashing sounds; a war-like call to power; no counter-motifs". One theme only: a brass call
# built on the fifth (D-A-D), answered by nothing. Palette is small and shares one key: war drums, martial snare, a
# galloping low-string ostinato, a brass section, a male chant, sub. 140 BPM, D minor with a Phrygian E-flat for menace.
# s0 Approach (held while the Needle emerges; kept from r1/r2), then a 40-bar fight loop (68.6 s):
# Call -> March -> Charge -> Siege -> Call (climax) -> back to Call. Layers step in at each deadline warning.
D2 = 38
B_PLAN = ['approach', 'call', 'march', 'charge', 'siege', 'climax']
B_HARM = {
    'approach': [(D2, [50, 57, 62])] * 4,
    'call': [(D2, [62, 65, 69]), (D2, [62, 65, 69]), (D2 - 4, [58, 62, 65]), (D2 - 2, [60, 64, 67])],
    'march': [(D2, [62, 65, 69]), (D2 - 4, [58, 62, 65]), (D2 + 5, [55, 58, 62]), (D2 + 7, [57, 61, 64])],
    'charge': [(D2, [62, 65, 69]), (D2 + 1, [58, 63, 67]), (D2, [62, 65, 69]), (D2 - 2, [60, 64, 67])],
    'siege': [(D2 - 4, [58, 62, 65]), (D2 - 2, [60, 64, 67]), (D2, [62, 65, 69]), (D2, [62, 65, 69])],
    'climax': [(D2, [62, 65, 69]), (D2, [62, 65, 69]), (D2 - 4, [58, 62, 65]), (D2 - 2, [60, 64, 67])],
}
# The call: (beat in section, midi, beats). Over Dm Dm Bb C.
CALL = [(0, 62, 1.5), (1.5, 62, 0.5), (2, 69, 2), (4, 74, 3), (7, 72, 1), (8, 70, 1.5), (9.5, 69, 0.5), (10, 67, 2), (12, 69, 4),
        (16, 62, 1.5), (17.5, 62, 0.5), (18, 65, 2), (20, 74, 2), (22, 77, 2), (24, 76, 1.5), (25.5, 74, 0.5), (26, 72, 2), (28, 74, 4)]
# Chant: long notes under the call (never a second tune); Halo-style unison octaves.
CHANT = {
    'call': [(0, 50, 8), (8, 57, 8), (16, 53, 8), (24, 52, 8)],
    'march': [(0, 50, 8), (8, 53, 8), (16, 55, 8), (24, 57, 8)],
    'charge': [(0, 50, 8), (8, 51, 8), (16, 50, 8), (24, 48, 8)],
    'siege': [(0, 53, 8), (8, 55, 8), (16, 57, 8), (24, 57, 8)],
    'climax': [(0, 50, 8), (8, 57, 8), (16, 53, 8), (24, 52, 8)],
}


def call_events():
    return [(sec * 32 + bt, m, d, 1.0) for sec, kind in enumerate(B_PLAN) if kind in ('call', 'climax') for bt, m, d in CALL]


def chant_events():
    return [(sec * 32 + bt, m, d, 1.0) for sec, kind in enumerate(B_PLAN) for bt, m, d in CHANT.get(kind, [])]


def indivisible():
    song = T.Song('indivisible', 'Indivisible', 140, 48)
    song.loop_from = 1
    B = song.beat
    chs = chords(B_PLAN, B_HARM)
    fight = lambda kind: kind != 'approach'
    WAR = [(0, 1.0), (0.75, .55), (1.5, .8), (2, .9), (3, .8), (3.5, .5), (3.75, .45)]
    kick_beats = []
    for sec, kind in enumerate(B_PLAN):
        if not fight(kind):
            continue
        for bar in range(8):
            b0 = sec * 32 + bar * 4
            kick_beats += [b0, b0 + 1.5, b0 + 3] if kind != 'siege' or bar < 6 else [b0 + k * 0.5 for k in range(8)]
    ks = [song.s(b) for b in kick_beats]
    duck = S.duck(song.loop_n + song.tail_n, ks, 0.45, release=0.18)

    def v_kick(_):
        return hits(song, S.kick(1.2, 0.55, 40, 0.5, 2.6), kick_beats, ch=1)

    def v_war(_):  # taiko ensemble: one big pattern, every bar of the fight
        b = song.buf(2)
        big, mid = S.taiko(1.1, 48, 71), S.taiko(0.8, 66, 72)
        for sec, kind in enumerate(B_PLAN):
            if not fight(kind):
                continue
            for bar in range(8):
                b0 = sec * 32 + bar * 4
                for bt, v in WAR:
                    S.place(b, S.stereo((big if v > .75 else mid) * v, 0.35 * np.sin(bt * 3)), song.s(b0 + bt))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.35, 3.0, 3000))

    def v_snare(_):  # martial snare: flams and 16th drags on the march, a roll into the climax
        b = song.buf(2)
        sn, gh = S.snare(0.25, 210, 1.2, 73, 6500), S.snare(0.1, 240, 0.9, 74, 7000) * 0.35
        for sec, kind in enumerate(B_PLAN):
            if not fight(kind):
                continue
            for bar in range(8):
                b0 = sec * 32 + bar * 4
                if kind == 'siege' and bar >= 6:  # two-bar roll into the climax
                    if bar == 6:
                        for k in range(32):
                            S.place(b, S.stereo(sn * (0.25 + 0.75 * k / 31)), song.s(b0 + k / 4))
                    continue
                for bt in (1, 3):
                    S.place(b, S.stereo(gh, -0.1), song.s(b0 + bt) - int(0.025 * SR))
                    S.place(b, S.stereo(sn, 0.05), song.s(b0 + bt))
                if kind in ('march', 'climax'):
                    for bt in (0.5, 0.75, 2.5, 2.75, 3.75):
                        S.place(b, S.stereo(gh * 1.4, -0.2), song.s(b0 + bt))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.25, 1.8, 6000))

    def v_sub(_):
        return sub_layer(song, chs, pattern=[0, 1.5, 3, 4, 5.5, 7], length=1.2, skip=('approach',)) * duck[: song.loop_n]

    def v_ostinato(version):  # galloping low strings: eighth + two sixteenths, on the root
        b = song.buf(1)
        for ch in chs:
            if not fight(ch['kind']):
                continue
            r = ch['root'] + 12
            for beat in range(int(ch['len'])):
                up = 12 if version == 'octave' and beat % 2 else 0
                for k, (off, d, a) in enumerate([(0, 0.45, 1.4), (0.5, 0.22, 1.0), (0.75, 0.22, 1.1)]):
                    S.place(b, S.sat(S.cello(r + up, d * B, beat * 3 + k, 0.8, 0.006) * a, 2.2), song.s(ch['beat'] + beat + off))
        return T.finish(song, b, 1) * duck[: song.loop_n] ** 0.7

    def v_brass(_):  # the call, and sustained power fifths elsewhere (no second melody)
        b = song.buf(2)
        for i, (bt, m, d, v) in enumerate(call_events()):
            S.place(b, S.mix(S.brass_section(m - 12, d * B, 10 + i, 4, 1.1), S.brass_section(m - 24, d * B, 300 + i, 3, 0.7) * 0.6) * v, song.s(bt))
        for ch in chs:
            if ch['kind'] in ('march', 'charge', 'siege'):
                r = ch['root'] + 12
                for k in range(0, int(ch['len']), 4 if ch['kind'] != 'charge' else 2):
                    dur = 3.5 if ch['kind'] != 'charge' else 0.5
                    S.place(b, S.mix(S.brass_section(r, dur * B, 600 + k, 3, 0.9), S.brass_section(r + 7, dur * B, 700 + k, 3, 0.9)) * 0.55, song.s(ch['beat'] + k))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.3, 2.8, 4500)) * duck[: song.loop_n] ** 0.4

    def v_lift(_):  # the call an octave up for the climax and the last warnings
        b = song.buf(2)
        for i, (bt, m, d, v) in enumerate(call_events()):
            S.place(b, S.brass_section(m, d * B, 900 + i, 4, 1.4) * 0.8, song.s(bt))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.3, 2.8, 6000)) * duck[: song.loop_n] ** 0.4

    def v_chant(_):
        b = song.buf(2)
        vowels = ['ah', 'oh', 'ah', 'oo']
        for i, (bt, m, d, v) in enumerate(chant_events()):
            dur, vw = d * B, vowels[i % 4]
            x = S.mix(S.male_choir(m, dur, vw, 500 + i, 6, 0.3, 0.8), S.male_choir(m - 12, dur, vw, 600 + i, 6, 0.3, 0.8) * 0.8,
                      S.male_choir(m + 7, dur, vw, 700 + i, 4, 0.5, 0.8) * 0.3)
            S.place(b, x, song.s(bt))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.45, 5.0, 4500)) * duck[: song.loop_n] ** 0.4

    def v_window(_):  # shield broken: impacts and brass stabs on every half bar
        b = song.buf(2)
        imp = S.impact(1.0, 16) * 0.5
        for ch in chs:
            if not fight(ch['kind']):
                continue
            for k in range(0, int(ch['len']), 2):
                S.place(b, imp, song.s(ch['beat'] + k))
                S.place(b, S.brass_section(ch['root'] + 12, 0.35 * B, 800 + k, 3, 1.3) * 0.6, song.s(ch['beat'] + k))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.25, 1.8, 5000))

    def v_approach(_):  # kept from r1/r2 (the Administrator: "Approach is amazing")
        b = song.buf(2)
        n = song.s(32)
        t = np.arange(n) / SR
        drone = S.mono_saw(D2 - 12, n / SR, seed=1, unison=5, detune=0.4) + 0.6 * S.mono_saw(D2 - 5, n / SR, seed=2, unison=3, detune=0.3)
        drone = S.lp(drone, 120 + 900 * (t / t[-1]) ** 2, 1.4) * np.clip(t / 2.0, 0, 1)
        S.place(b, S.stereo(drone * 0.7), 0)
        hb = S.heartbeat()
        for k in range(0, 32, 2):
            S.place(b, S.stereo(hb * (0.6 + 0.4 * k / 32)), song.s(k))
        for k in range(0, 32, 8):  # NULL ping: high D with a tritone shadow
            ping = (S.sine_osc(np.full(SR, S.hz(86)), 0) * S.expdec(SR, 0.5) + 0.5 * S.sine_osc(np.full(SR, S.hz(80)), 0) * S.expdec(SR, 0.35)) * 0.4
            S.place(b, S.stereo(ping, 0.3 * (-1) ** (k // 8)), song.s(k))
        S.place(b, S.riser(8 * B, 75, 150, 7000) * 0.8, song.s(24))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.45, 4.0, 4000))

    def v_fx(_):
        b = song.buf(2)
        for sec, kind in enumerate(B_PLAN):
            if fight(kind):
                S.place(b, S.crash(3.0, 81), song.s(sec * 32))
        S.place(b, S.impact(), song.s(32))
        S.place(b, S.riser(8 * B, 82, 200, 10000), song.s(5 * 32 - 8))
        S.place(b, S.impact(2.6, 83), song.s(5 * 32))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.3, 2.6, 6000))

    R = T.rules
    E0 = dict(pause=0, cards=0, emergence=0)
    win = {'boss-defeat': (0, ((0, 1), (1, .5)))}
    song.layer('kick', 'Kick', 'Deep kick under the war drums', 1, R(modes=E0, mods=win), [('base', 0, 1, v_kick)], gainDb=-2)
    song.layer('war', 'War drums', 'Taiko ensemble on every bar; full from the CRITICAL warning', 2, R(modes=E0, mods={'boss-time': (0, step(4 / 6, .7)), **win}), [('base', 0, 1, v_war)], gainDb=-6)
    song.layer('snare', 'Snare', 'Martial snare with flams and drags; enters at the first warning', 2, R(modes=E0, mods={'boss-time': (0, step(1 / 6, 0)), **win}), [('base', 0, 1, v_snare)], gainDb=-8)
    song.layer('sub', 'Sub', 'Sub on the chord roots', 1, R(modes=dict(pause=.6, cards=.6, emergence=0)), [('base', 0, 1, v_sub)], gainDb=-4)
    song.layer('ostinato', 'Strings', 'Galloping low strings; octave take for variety', 1, R(modes=E0), [('base', 0, 1, v_ostinato), ('octave', 0, 1, v_ostinato)], gainDb=-6)
    song.layer('brass', 'Brass', 'The call (D, A, D) and power fifths; the only theme', 2, R(modes=E0), [('base', 0, 1, v_brass)], gainDb=-3.5)
    song.layer('chant', 'Chant', 'Male voices in octaves holding long notes under the call', 2, R(modes=dict(pause=.8, cards=.8, emergence=0)), [('base', 0, 1, v_chant)], gainDb=-4.5)
    song.layer('lift', 'High brass', 'The call an octave up; from the second warning, full at SUPERCRITICAL', 2, R(modes=E0, mods={'boss-time': (0, ((0, 0), (2 / 6 - .012, 0), (2 / 6 + .012, .5), (5 / 6 - .012, .5), (5 / 6 + .012, 1), (1, 1)))}),
               [('base', 0, 1, v_lift)], gainDb=-7.5)
    song.layer('window', 'Shield broken', 'Impacts and brass stabs while the shield is down (3x damage window)', 2, R(modes=E0, mods={'boss-vulnerable': (0, ((0, 0), (1, 1)))}), [('base', 0, 1, v_window)], gainDb=-9, smoothing=.12)
    song.layer('approach', 'Approach', 'Drone, heartbeat and the NULL ping while the Needle emerges; swells as it rises', 2,
               R(modes=dict(running=0, pause=0, cards=0, chrono=0, emergence=1), mods={'boss-approach': (0, ((0, .35), (1, 1)))}), [('base', 0, 1, v_approach)], gainDb=-4, smoothing=1.5)
    song.layer('fx', 'FX', 'Crashes, the fight-start impact and the climax riser', 2, R(modes=E0), [('base', 0, 1, v_fx)], gainDb=-10)
    return song


# ============================================================ palettes (r2: each run track gets its own instruments)
def lead_metal(song, m, d, v, seed):
    """Core Collapse: FM lead folded for grit; inharmonic edge, no supersaw."""
    dur = d * song.beat
    n = int((dur + 0.3) * SR)
    t = np.arange(n) / SR
    f = S.hz(m)
    mod = S.sine_osc(np.full(n, f * 2.01), 0) * (2.2 * np.exp(-t / 0.25) + 0.6)
    car = np.sin(2 * np.pi * np.cumsum(np.full(n, f)) / SR + mod)
    x = S.fold(car * 1.2 * S.adsr(n, 0.004, 0.15, 0.7, 0.18, gate=dur), 1.6)
    x = S.lp(x, 2400 + 2500 * np.exp(-t / 0.12), 1.0)
    return np.stack([x, np.roll(x, 220)]) * v * 0.9


def lead_bell(song, m, d, v, seed):
    """Heliopause: FM bell attack over a short gated saw body: crystalline, not a supersaw anthem."""
    dur = d * song.beat
    n = int((dur + 0.8) * SR)
    t = np.arange(n) / SR
    f = S.hz(m)
    bell = np.sin(2 * np.pi * f * t + 2.4 * np.exp(-t / 0.4) * np.sin(2 * np.pi * f * 3.5 * t)) * np.exp(-t / 0.7)
    body = S.lp(S.saw_osc(np.full(n, f), 0.1) * S.adsr(n, 0.01, 0.2, 0.4, 0.15, gate=dur), 2200)
    x = (bell * 0.7 + body * 0.35) * v
    return np.stack([x, np.roll(x, 400)]).astype(np.float32)


def lead_square(song, m, d, v, seed):
    """Null Grid: a darker square lead with a sub octave (no bright chip edge)."""
    x = S.pulse_lead(m, d * song.beat, seed, 0.42, 0.45)
    sub = S.sine_osc(np.full(x.shape[1], S.hz(m - 12)), 0) * S.adsr(x.shape[1], 0.003, 0.1, 0.6, 0.12, gate=d * song.beat) * 0.25
    return (x + sub) * v


def pad_drone(song, notes, length, seed, cutoff):
    """Core Collapse: no chord bed, a grinding low fifth drone."""
    dur = length * song.beat
    n = int((dur + 0.6) * SR)
    r = min(notes) - 12
    x = S.mono_saw(r, n / SR, seed, unison=3, detune=0.3) + 0.7 * S.mono_saw(r + 7, n / SR, seed + 1, unison=3, detune=0.3)
    x = S.sat(S.lp(x, min(cutoff, 900), 1.6), 1.8) * S.adsr(n, 0.3, 0.3, 0.9, 0.5, gate=dur) * 0.7
    return S.stereo(x)


def pad_gate(song, notes, length, seed, cutoff):
    """Heliopause: trance-gated chord (16th chop with a long tail)."""
    x = T.pad_chord(song, notes, length, seed, max(cutoff, 2400))
    n = x.shape[1]
    t = np.arange(n) / SR
    ph = (t / (song.beat / 4)) % 1
    gate = np.where(ph < 0.55, 1.0, 0.15) * (1 if True else 0)
    gate = S.lp(gate.astype(np.float32), 120)
    return x * gate


def pad_square(song, notes, length, seed, cutoff):
    dur = length * song.beat
    n = int((dur + 0.5) * SR)
    acc = sum(S.pulse_osc(np.full(n, S.hz(m)), 0.5, 0.1 * k) for k, m in enumerate(notes)) / len(notes)
    return S.stereo(S.lp(acc, min(cutoff, 1100), 0.8) * S.adsr(n, 0.2, 0.3, 0.8, 0.4, gate=dur) * 0.8)


def pluck_metal(song, m, dur_b, vel=1.0, seed=0, width=0.3):
    n = int((dur_b * song.beat + 0.3) * SR)
    t = np.arange(n) / SR
    f = S.hz(m)
    x = np.sin(2 * np.pi * f * t + 3 * np.exp(-t / 0.05) * np.sin(2 * np.pi * f * 1.41 * t)) * np.exp(-t / 0.09)
    return (x * vel * 0.8).astype(np.float32)


def pluck_square(song, m, dur_b, vel=1.0, seed=0, width=0.3):
    n = int((dur_b * song.beat + 0.2) * SR)
    o = S.pulse_osc(np.full(n, S.hz(m)), 0.5, 0.0)
    return S.lp(o * S.adsr(n, 0.002, 0.08, 0.2, 0.08, gate=dur_b * song.beat), 1800, 1.0) * vel * 0.6


def pluck_dark(song, m, dur_b, vel=1.0, seed=0, width=0.3):
    """Core Collapse r3 answer: a low, round saw pluck (no metallic FM edge), filter closing fast. Mono."""
    n = int((dur_b * song.beat + 0.35) * SR)
    t = np.arange(n) / SR
    o = S.saw_osc(np.full(n, S.hz(m)), 0.2) + 0.5 * S.pulse_osc(np.full(n, S.hz(m - 12)), 0.4, 0.1)
    x = S.lp(o, 500 + 1800 * np.exp(-t / 0.12), 1.1) * S.adsr(n, 0.004, 0.25, 0.45, 0.2, gate=dur_b * song.beat)
    return (S.sat(x * 1.2, 1.6) * vel).astype(np.float32)


def lead_square_dark(song, m, d, v, seed):
    """Null Grid r3: angrier, heavier, darker. The square lead with a saw an octave down under it, a short pitch
    scoop on each note, a lower filter and hard drive. Same notes as r2."""
    dur = d * song.beat
    n = int((dur + 0.25) * SR)
    t = np.arange(n) / SR
    f = S.hz(m) * 2 ** (-1.0 * np.exp(-t / 0.025) / 12)
    a = S.pulse_osc(f, 0.32, 0.1) + 0.8 * S.saw_osc(f * 0.5 * 2 ** (6 / 1200), 0.3) + 0.4 * S.saw_osc(f * 0.5 * 2 ** (-6 / 1200), 0.7)
    x = S.sat(S.lp(a * S.adsr(n, 0.002, 0.15, 0.75, 0.1, gate=dur), 700 + 2600 * np.exp(-t / 0.14), 1.3) * 1.6, 3.2) * 0.6
    return np.stack([x, np.roll(x, int(0.009 * SR))]).astype(np.float32) * v


PALETTES = {
    'metal': dict(lead=lead_metal, pad=pad_drone, pluck=pluck_metal),
    'bell': dict(lead=lead_bell, pad=pad_gate),
    'square': dict(lead=lead_square, pad=pad_square, pluck=pluck_square),
    'square_dark': dict(lead=lead_square_dark, pad=pad_square, pluck=pluck_square),
}


# ============================================================ generic run track (Perihelion's structure, no elite alarm)
def run_track(spec):
    """spec: id, title, bpm, plan (6 kinds, 8 bars each), harm {kind: 4 x (root, notes)}, hook(kind, cell, version) ->
    [(step16, midi, len16)] or [], answer(kind, cell, version) -> same, hook_sections, heavy_sections, dom {kind: midi},
    rub (two midi offsets from dom+24), drums 'four'|'twostep', basses [(name, minSeconds)], arps [(name, pattern, minSeconds)],
    lead 'saw'|'pulse', pad 'saw'|'choir', pad_cutoff {kind: Hz}, rises (section indexes a riser leads into), impact_at, tense kinds."""
    song = T.Song(spec['id'], spec['title'], spec['bpm'], 48)
    B = song.beat
    plan, chs = spec['plan'], chords(spec['plan'], spec['harm'])
    tense = set(spec.get('tense', ('tense',)))
    kick_beats = []
    for sec, kind in enumerate(plan):
        for bar in range(8):
            b0 = sec * 32 + bar * 4
            last = bar == 7
            if spec['drums'] == 'four':
                for k in range(4):
                    if kind in tense and bar < 4 and k % 2 or last and k == 3:
                        continue
                    kick_beats.append(b0 + k)
            else:  # two-step
                kick_beats += [b0] if kind in tense and bar < 4 else [b0, b0 + 2.5] + ([b0 + 1.75] if bar % 2 and not last else [])
    ks = [song.s(b) for b in kick_beats]
    duck = S.duck(song.loop_n + song.tail_n, ks, 0.55, release=0.16)
    duck_hard = S.duck(song.loop_n + song.tail_n, ks, 0.8, release=0.13)

    def v_kick(_):
        return hits(song, S.kick(**spec.get('kick', dict(punch=1.0, length=0.42, tone=47, click=0.7, drive=2.0))), kick_beats, ch=1)

    pal = PALETTES.get(spec.get('palette'), {})

    def v_clap(_):
        b = song.buf(1)
        c = S.clap() if spec['drums'] == 'four' else S.snare(0.28, 190, 1.1, 2, 5200)
        if spec.get('palette') == 'metal':  # industrial clank: snare body plus a struck-metal ring
            c = S.snare(0.35, 170, 1.2, 2, 4000) + S.bp(S.snare(0.35, 400, 1.0, 3, 9000), 1800, 10) * 1.2
        for sec, kind in enumerate(plan):
            for bar in range(8):
                if kind in tense and bar < 4:
                    continue
                for k in (1, 3):
                    if not (bar == 7 and k == 3):
                        S.place(b, c, song.s(sec * 32 + bar * 4 + k))
            if kind in tense:
                sn = S.snare(0.18, 220)
                for k in range(16):
                    S.place(b, sn * (0.25 + 0.75 * k / 15), song.s(sec * 32 + 28 + k / 4))
        return T.finish(song, b, 1, lambda x: S.reverb(x, 0.22, 1.4, 6000).mean(axis=0))

    def v_hats(version):
        b = song.buf(2)
        oh, chh = S.hat(0.22, 4, 7500, 0.5), S.hat(0.05, 5, 9500, 0.3)
        if spec.get('palette') == 'metal':
            oh, chh = S.bp(S.hat(0.12, 4, 6000, 0.9), 3200, 3) * 1.5, S.bp(S.hat(0.04, 5, 7000, 0.9), 5200, 4) * 1.3
        for st in range(48 * 16):
            beat, sub = st // 4, st % 4
            kind = plan[beat // 32]
            if sub == 2:
                S.place(b, S.stereo(oh * 0.75, 0.15), song.s(st / 4))
            elif kind not in tense or (beat % 32) >= 16:
                S.place(b, S.stereo(chh * (0.55 if sub == 0 else 0.33), -0.25), song.s(st / 4))
                if version == 'shuffle' and sub == 3 and st % 8 == 7:
                    S.place(b, S.stereo(chh * 0.25, -0.3), song.s(st / 4 + 0.125))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.12, 0.9, 8000))

    PAT = {'base': [(4, 1), (7, .35), (10, .5), (12, 1), (14, .3), (20, 1), (23, .4), (26, .55), (28, 1), (30, .35), (31, .25)],
           'alt': [(4, 1), (6, .3), (9, .45), (12, 1), (15, .4), (18, .3), (20, 1), (22, .35), (25, .5), (28, 1), (29, .3)]}

    def v_break(version):
        b = song.buf(2)
        sn, gh, ride = S.snare(0.26, 200, 1.0, 21, 5500), S.snare(0.12, 240, 0.8, 22, 7000), S.hat(0.3, 23, 6000, 0.8)
        pat = PAT['alt' if version == 'alt' else 'base']
        for sec, kind in enumerate(plan):
            if kind in tense:
                continue
            for half in range(4):
                base = sec * 32 + half * 8
                for st, v in pat:
                    S.place(b, S.stereo((sn if v > .9 else gh) * v * (0.6 if spec['drums'] == 'twostep' and v > .9 else 1), 0.1 if v > .9 else -0.2), song.s(base + st / 4))
                for st in range(0, 32, 2):
                    S.place(b, S.stereo(ride * (0.3 if st % 4 else 0.45), 0.35), song.s(base + st / 4))
            if version == 'fills':
                for k, m in enumerate([55, 55, 52, 52, 50, 50, 47, 45]):
                    S.place(b, S.stereo(S.tom(m, 0.3, 30 + k), -0.4 + k * 0.1), song.s(sec * 32 + 28 + k / 2))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.18, 1.2, 7000))

    def v_sub(_):
        pat = range(8) if spec['drums'] == 'four' else [k / 2 for k in range(16)]
        return sub_layer(song, chs, pattern=list(pat), length=0.95 if spec['drums'] == 'four' else 0.45) * duck[: song.loop_n]

    def v_drive(version):
        b = song.buf(1)
        for ch in chs:
            r, base, n8 = ch['root'] + spec.get('bass_octave', 0), ch['beat'], int(ch['len'] * 4)
            if version == 'roll':
                for st in range(n8):
                    if st % 4:
                        S.place(b, T.bass_note(song, r + (12 if st % 8 == 6 else 0), 0.22, 0.9 if st % 2 else 0.75, st, 700, 2600), song.s(base + st / 4))
            elif version == 'step':
                prev = None
                for st, oc in [(0, 0), (3, 0), (6, 12), (10, 0), (11, 7), (14, 0), (16, 0), (19, 12), (22, 0), (26, 10), (27, 12), (30, 0)]:
                    if st < n8:
                        S.place(b, T.bass_note(song, r + oc, 0.5, 1.0, st, 500, 3400, 3.2, glide_from=prev), song.s(base + st / 4))
                        prev = r + oc
            elif version == 'tide':  # swelling dotted pulses: the tide pulling in and out
                for st in range(0, n8, 6):
                    S.place(b, T.bass_note(song, r + (12 if (st // 6) % 3 == 2 else 0), 1.3, 1.0, st, 350, 1800, 2.6), song.s(base + st / 4))
            elif version == 'pedal':  # 8ths on one pedal note (the section's first root)
                pr = spec['pedal'][ch['kind']] + spec.get('bass_octave', 0)
                for st in range(0, n8, 2):
                    S.place(b, T.bass_note(song, pr + (12 if st % 8 == 6 else 0), 0.45, 0.95 if st % 4 else 0.8, st, 600, 2800, 2.8), song.s(base + st / 4))
            else:  # reese
                n = song.s(ch['len'])
                o = S.mono_saw(r, n / SR, seed=ch['c'], unison=4, detune=0.32)
                t = np.arange(n) / SR
                S.place(b, S.sat(S.lp(o, 380 + 520 * (0.5 + 0.5 * np.sin(2 * np.pi * t / (4 * B))), 2.0) * S.adsr(n, 0.02, 0.3, 0.9, 0.1), 2.6), song.s(base))
        return T.finish(song, b, 1) * duck_hard[: song.loop_n]

    def v_pad(_):
        b = song.buf(2)
        for i, ch in enumerate(chs):
            cut = spec.get('pad_cutoff', {}).get(ch['kind'], 1600)
            if 'pad' in pal:
                x = pal['pad'](song, ch['notes'], ch['len'], i, cut)
            else:
                x = S.choir(ch['notes'], ch['len'] * B, 'oh', seed=i) if spec.get('pad') == 'choir' else T.pad_chord(song, ch['notes'], ch['len'], seed=i, cutoff=cut)
            S.place(b, x, song.s(ch['beat']))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.35, 3.2, 4500)) * duck[: song.loop_n]

    def v_arp(version):
        pat, per = next((p, pb) for n, p, pb, _ in spec['arps'] if n == version)
        b = arp_layer(song, chs, pat, per_beat=per, octave=12, width=0.22, pluck=pal.get('pluck'))
        return T.finish(song, b, 2, lambda x: S.reverb(S.delay(x, B, 0.75, 0.42, 0.3), 0.2, 2.0, 6000)) * duck[: song.loop_n]

    def voice(s, m, d, v, seed):
        if 'lead' in pal:
            return pal['lead'](s, m, d, v, seed)
        if spec.get('lead') == 'pulse':
            return S.pulse_lead(m, d * s.beat, seed, 0.25, 1.0)
        return T.lead_note(s, m, d, v, seed, spec.get('bright', 1.0))

    def hook_ev(version):
        ev = []
        for sec, kind in enumerate(plan):
            if sec not in spec['hook_sections']:
                continue
            for c in range(4):
                cells = spec['hook'](kind, c, version) or []
                if version == 'vary' and c in spec.get('vary_cells', (2, 3)):
                    cells = [(s - 1 if s else s, m, l) for s, m, l in cells]
                up = 12 if version == 'soar' and c in (1, 3) and sec == spec['hook_sections'][-1] else 0
                ev += cells_to_events(cells, sec * 32 + c * 8, up=up)
                if version == 'soar' and sec in spec['hook_sections'][-2:]:
                    pcs = {n % 12 for n in spec['harm'][kind][c][1]} | set(spec.get('scale_pcs', {}).get(kind, []))
                    ev += [(t, third_below(m, pcs), d, v * 0.5) for t, m, d, v in cells_to_events(cells, sec * 32 + c * 8, up=up)]
        return ev

    def answer_ev(version):
        ev = []
        for sec, kind in enumerate(plan):
            for c in range(4):
                ev += cells_to_events(spec['answer'](kind, c, version, sec in spec['hook_sections']) or [], sec * 32 + c * 8, vel=0.85)
        return ev

    def v_hook(version):
        return line(song, hook_ev(version), voice, fx=lambda x: S.reverb(S.delay(x, B, 0.75, 0.33, 0.22), 0.28, 2.6, 6500)) * duck[: song.loop_n] ** 0.5

    def v_answer(version):
        return line(song, answer_ev(version), lambda s, m, d, v, seed: (spec.get('answer_pluck') or pal.get('pluck', T.pluck))(s, m, d, v, seed, 0.45), ch=1,
                    fx=lambda x: S.delay(x, B, 0.5, 0.35, 0.25).mean(axis=0))

    def v_heavy(_):
        ev = [(t, m - 12, d, v) for t, m, d, v in hook_ev('base') if int(t // 32) in spec['heavy_sections']]
        b = line(song, ev, lambda s, m, d, v, seed: S.sat(voice(s, m, d, v, seed) * 1.2, 2.8))
        b2 = line(song, [(t, m + 24, d, v * 0.35) for t, m, d, v in ev], voice)
        return S.reverb(b + b2, 0.2, 1.8, 7000)[:, : song.loop_n] * duck[: song.loop_n] ** 0.7

    def v_tension(_):
        b = song.buf(1)
        for sec, kind in enumerate(plan):
            dom = spec['dom'][kind] + 12
            for st in range(0, 128, 2):
                S.place(b, T.bass_note(song, dom, 0.4, 0.55 + 0.45 * ((st // 2) % 2), st, 300, 1200 + 25 * (st % 64), 3.0), song.s(sec * 32 + st / 4))
            for c in range(4):
                a, z = spec['rub']
                S.place(b, T.pluck(song, dom + 24 + a, 0.25, 0.5, c, 0.1), song.s(sec * 32 + c * 8 + 6.5))
                S.place(b, T.pluck(song, dom + 24 + z, 1.0, 0.6, c + 9, 0.1), song.s(sec * 32 + c * 8 + 6.75))
        return T.finish(song, b, 1, lambda x: S.reverb(x, 0.25, 2.0, 3000).mean(axis=0))

    def v_chrono(_):
        b = song.buf(2)
        for ch in chs:
            n = song.s(ch['len'])
            t = np.arange(n) / SR
            acc = sum(S.sine_osc(np.full(n, S.hz(m + 24)), k * .2) + 0.3 * S.sine_osc(np.full(n, S.hz(m + 24) * 3.01), k * .1) for k, m in enumerate(ch['notes']))
            S.place(b, S.stereo(acc * (t / t[-1]) ** 2.2 * 0.25, 0.3 * (-1) ** ch['c']), song.s(ch['beat']))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.6, 5.0, 7000))

    def v_ovr(_):
        b = song.buf(2)
        rng = np.random.default_rng(5)
        tick = S.hat(0.03, 40, 4000, 0.9)
        for sec in range(6):
            root = chs[sec * 4]['root']
            n = song.s(32)
            t = np.arange(n) / SR
            drone = S.mono_saw(root - 12, n / SR, seed=sec, unison=3, detune=0.5)
            S.place(b, S.stereo(S.lp(drone, 220 + 160 * np.sin(2 * np.pi * t / (8 * B)) ** 2, 1.5) * 0.6), song.s(sec * 32))
            for st in range(0, 128, 2):
                S.place(b, S.stereo(tick * (0.6 if st % 8 == 0 else 0.3), rng.uniform(-.6, .6)), song.s(sec * 32 + st / 4 + (0.06 if st % 4 else 0)))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.4, 3.0, 3000))

    def v_fx(_):
        b = song.buf(2)
        for sec in spec.get('crash_at', (0, 2, 5)):
            S.place(b, S.crash(), song.s(sec * 32))
        for k, sec in enumerate(spec.get('rises', (2, 5))):
            S.place(b, S.riser(8 * B, 70 + k, 250, 9000 + 2000 * k), song.s(sec * 32 - 8))
        for sec, kind in enumerate(plan):
            if kind in tense:
                S.place(b, S.downlifter(), song.s(sec * 32))
        S.place(b, S.impact(), song.s(spec.get('impact_at', 5) * 32))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.3, 2.6, 6000))

    R = T.rules
    quiet = dict(pause=0, cards=0)
    song.layer('kick', 'Kick', 'Main pulse; half-time at the tension section', 1, R(((0, .8), (.3, 1)), ((0, .7), (20, 1)), quiet), [('base', 0, 1, v_kick)], gainDb=1)
    song.layer('clap', 'Backbeat', 'Clap or snare on 2 and 4; snare-roll build', 1, R(((0, 0), (.1, 0), (.25, 1)), ((0, 0), (30, 0), (45, 1)), quiet), [('base', 0, 1, v_clap)], gainDb=-6)
    song.layer('hats', 'Hats', 'Off-beat open hats, 16th closed hats; shuffle take after 4:00', 2, R(((0, .35), (.4, 1)), ((0, .4), (60, 1)), quiet), [('base', 0, 1, v_hats), ('shuffle', 240, 1, v_hats)], gainDb=-6)
    song.layer('break', 'Break', 'Ghost-snare break; fills unlock at 6:40', 2, R(((0, 0), (.45, 0), (.7, 1)), ((0, 0), (150, 0), (210, 1)), quiet, {'kills': (0, ((0, .75), (1, 1)))}),
               [('base', 0, 1, v_break), ('alt', 240, 1, v_break), ('fills', 400, 1, v_break)], gainDb=-8)
    song.layer('sub', 'Sub', 'Sine sub on chord roots; the quiet bed', 1, R(modes=dict(pause=.7, cards=.7)), [('base', 0, 1, v_sub)], gainDb=0)
    song.layer('drive', 'Drive bass', 'Distorted bass; takes change at ' + ', '.join(f"{n} ({m // 60}:{m % 60:02d})" for n, m in spec['basses']), 1,
               R(((0, 0), (.15, .45), (.5, 1)), ((0, 0), (25, 0), (55, 1)), quiet), [(n, m, 1, v_drive) for n, m in spec['basses']], gainDb=-5)
    song.layer('pad', 'Pad', 'Chord bed; thins as aggression rises', 2, R(((0, 1), (1, .7)), modes=dict(pause=1, cards=1)), [('base', 0, 1, v_pad)], gainDb=-10)
    song.layer('arp', 'Arp', 'Arpeggio; second pattern later in the run', 2, R(((0, .5), (.5, 1)), ((0, 0), (80, 0), (120, 1)), dict(pause=.45, cards=.45), {'chrono': (0, ((0, 1), (1, .5)))}),
               [(n, m, 1, v_arp) for n, _, _, m in spec['arps']], gainDb=-13)
    song.layer('hook', 'Hook', 'Main melody; anticipation take after 2:00, soaring harmony after 7:00; muffles at low health', 2,
               R(((0, 0), (.18, 0), (.35, 1)), ((0, 0), (40, 0), (70, 1)), quiet, {'health': (1, ((0, .55), (.35, 1)))}),
               [('base', 0, 1, v_hook), ('vary', 120, 1, v_hook), ('soar', 420, 1, v_hook)], gainDb=-7)
    song.layer('answer', 'Answer', 'Call-and-response; leads the sections without the hook; kill bursts lift it', 1,
               R(((0, .4), (.4, 1)), ((0, .6), (30, 1)), quiet, {'kills': (0, ((0, .7), (.5, 1)))}), [('base', 0, 1, v_answer), ('rise', 200, 1, v_answer)], pan=.25, gainDb=-9, smoothing=.2)
    song.layer('heavy', 'Heavy hook', 'Distorted octave doubling of the hook; kill bursts and high health', 2,
               R(((0, 0), (.55, 0), (.85, 1)), ((0, 0), (300, 0), (360, 1)), quiet, {'kills': (0, ((0, .45), (.6, 1))), 'health': (1, ((0, .3), (.6, .8), (.9, 1)))}),
               [('base', 0, 1, v_heavy)], gainDb=-9, smoothing=.18)
    song.layer('tension', 'Tension', 'Dominant pedal and the identity rub; rises as health falls', 1, R(modes=quiet, mods={'health': (1, ((0, 1), (.3, .85), (.5, 0), (1, 0)))}), [('base', 0, 1, v_tension)], gainDb=-8, smoothing=1.0)
    song.layer('chrono', 'Chrono', 'Glass swells while aiming in slowed time', 2, R(modes=quiet, mods={'chrono': (0, ((0, 0), (1, 1)))}), [('base', 0, 1, v_chrono)], gainDb=-10, smoothing=.25)
    song.layer('ovr', 'Overdrive', 'Low drone and clock ticks during OVR', 2, R(modes=quiet, mods={'ovr': (0, ((0, 0), (1, 1)))}), [('base', 0, 1, v_ovr)], gainDb=-9, smoothing=.25)
    song.layer('fx', 'FX', 'Crashes, risers, downlifter and impact at section changes', 2, R(((0, .4), (.6, 1)), ((0, .5), (60, 1)), quiet), [('base', 0, 1, v_fx)], gainDb=-9)
    song.hook_events, song.answer_events = hook_ev, answer_ev
    return song


SONGS = {'indivisible': indivisible}
ORIGINALITY = {'indivisible': lambda: {'call': call_events(), 'chant': chant_events()}}
