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


def arp_layer(song, chs, pattern, per_beat=4, octave=12, skip=(), width=0.25, vel=(0.85, 0.6)):
    b = song.buf(2)
    for ch in chs:
        if ch['kind'] in skip:
            continue
        tones = [m + octave for m in ch['notes']]
        steps = int(ch['len'] * per_beat)
        for st in range(steps):
            m = tones[pattern[st % len(pattern)] % len(tones)] + (12 if pattern[st % len(pattern)] >= len(tones) else 0)
            v = vel[0] if st % per_beat == 0 else vel[1]
            S.place(b, S.stereo(T.pluck(song, m, 0.8 / per_beat * 4 / 4, v, st, width), 0.3 * np.sin(st * 1.7)), song.s(ch['beat'] + st / per_beat))
    return b


def cells_to_events(cells, base_beat, shift=0, vel=1.0, up=0):
    return [(base_beat + s / 4, m + shift + up, l / 4, vel * (0.95 if s % 4 else 1.0)) for s, m, l in cells]


def third_below(m, pcs):
    below = [x for x in range(m - 5, m - 2) if x % 12 in pcs]
    return below[-1] if below else m - 3


# ============================================================ Indivisible (boss score)
# 175 BPM, D minor. s0 approach (held until Indivisible is fully emerged), then a 40-bar fight loop (54.9 s):
# Colossus -> Defiance -> Onslaught -> Breach -> Last Stand (+2) -> back to Colossus. Indivisible's motif is fixed in
# pitch (D, E-flat, D, G-sharp: half step and tritone) and never follows the chords; the hero line climbs in fourths and
# trades phrases with it. Layers enter at each deadline warning (each sixth of T), so a 60 s fight still hears everything.
D2 = 38
B_PLAN = ['approach', 'colossus', 'defiance', 'onslaught', 'breach', 'laststand']
B_HARM = {
    'approach': [(D2, [50, 57, 62])] * 4,
    'colossus': [(D2, [62, 65, 69]), (D2 - 4, [58, 62, 65]), (D2 + 5, [55, 58, 62]), (D2 + 7, [57, 61, 64])],
    'defiance': [(D2, [62, 65, 69]), (D2 - 4, [58, 62, 65]), (D2 + 3, [57, 60, 65]), (D2 - 2, [55, 60, 64])],
    'onslaught': [(D2 + 5, [55, 58, 62]), (D2 + 1, [55, 58, 63]), (D2 - 4, [58, 62, 65]), (D2 + 7, [57, 61, 64])],
    'breach': [(D2 + 7, [57, 62, 65]), (D2 + 7, [58, 62, 65]), (D2 + 7, [55, 58, 62]), (D2 + 7, [57, 61, 64])],
    'laststand': [(D2 + 2, [64, 67, 71]), (D2 - 2, [60, 64, 67]), (D2 + 5, [59, 62, 67]), (D2, [62, 66, 69])],
}
# Hero cells (16th step, midi, length in 16ths) over Dm Bb F C. A and C leave steps 22..31 for Indivisible's answer.
HERO = [
    [(0, 69, 2), (2, 74, 3), (5, 79, 5), (10, 77, 2), (12, 74, 2), (14, 76, 2), (16, 74, 6)],
    [(0, 74, 2), (2, 77, 3), (5, 82, 3), (8, 81, 2), (10, 77, 3), (13, 79, 3), (16, 81, 2), (18, 82, 4), (22, 84, 3), (25, 81, 2), (27, 77, 5)],
    [(0, 72, 2), (2, 77, 3), (5, 82, 5), (10, 81, 2), (12, 77, 2), (14, 79, 2), (16, 77, 6)],
    [(0, 76, 2), (2, 79, 3), (5, 84, 3), (8, 83, 2), (10, 79, 3), (13, 84, 3), (16, 88, 6), (22, 86, 2), (24, 84, 3), (27, 81, 5)],
]
FOE_ANSWER = [(22, 50, 2), (24, 51, 2), (26, 50, 2), (28, 44, 4)]       # D3 Eb3 D3 G#2: fixed, immovable
FOE_PHRASE = [(0, 50, 2), (2, 51, 2), (4, 50, 4), (8, 44, 8), (16, 50, 2), (18, 51, 2), (20, 56, 4), (24, 44, 8)]
D_MINOR = [2, 4, 5, 7, 9, 10, 0]
# Chant (r2, Tyler: "a chorus of voices like Halo CE's main theme" - the style, not its notes): male voices in unison
# octaves with a fifth on long notes, slow and stepwise. (beat in section, midi, beats).
CHANT = {
    'colossus': [(0, 50, 4), (4, 53, 2), (6, 52, 2), (8, 50, 4), (12, 53, 4), (16, 55, 4), (20, 58, 2), (22, 57, 2), (24, 57, 8)],
    'defiance': [(0, 57, 8), (8, 58, 8), (16, 57, 8), (24, 55, 8)],
    'onslaught': [(0, 55, 4), (4, 58, 4), (8, 58, 2), (10, 57, 2), (12, 55, 4), (16, 53, 4), (20, 55, 2), (22, 53, 2), (24, 52, 8)],
    'breach': [(0, 57, 8), (8, 58, 8), (16, 60, 8), (24, 61, 8)],
    'laststand': [(0, 52, 4), (4, 55, 2), (6, 54, 2), (8, 52, 4), (12, 55, 4), (16, 55, 4), (20, 59, 2), (22, 57, 2), (24, 57, 8)],
}


def chant_events():
    return [(sec * 32 + bt, m, d, 1.0) for sec, kind in enumerate(B_PLAN) for bt, m, d in CHANT.get(kind, [])]


def hero_events(version):
    ev = []
    for sec, kind in enumerate(B_PLAN):
        shift = {'defiance': 0, 'laststand': 2}.get(kind)
        if shift is not None:
            for c, cell in enumerate(HERO):
                cells = cell
                if version == 'vary' and c in (1, 3):
                    cells = [(s - 1 if s else s, m, l) for s, m, l in cell]
                ev += cells_to_events(cells, sec * 32 + c * 8, shift)
                if version == 'harmony' or kind == 'laststand':
                    pcs = [(p + shift) % 12 for p in D_MINOR] + ([(11 + shift) % 12] if c == 3 else [])
                    ev += [(t, third_below(m, pcs), d, v * 0.5) for t, m, d, v in cells_to_events(cells, sec * 32 + c * 8, shift)]
        elif kind == 'breach':  # stacked fourths climbing a semitone every bar
            for bar in range(8):
                base = 69 + bar
                for s, m in [(0, base), (3, base + 5), (6, base + 10)]:
                    ev.append((sec * 32 + bar * 4 + s / 4, m, 0.75 if s < 6 else 1.5, 0.8 + 0.025 * bar))
    return ev


def foe_events():
    ev = []
    for sec, kind in enumerate(B_PLAN):
        for c in range(4):
            base = sec * 32 + c * 8
            if kind in ('colossus', 'onslaught'):
                if c % 2 == 0:
                    ev += cells_to_events(FOE_PHRASE, base, vel=1.0)
            elif kind in ('defiance', 'laststand') and c in (0, 2):
                ev += cells_to_events(FOE_ANSWER, base)
            elif kind == 'breach':
                ev += cells_to_events([(0, 50, 2), (2, 51, 2), (4, 44, 4)], base) + cells_to_events([(0, 50, 2), (2, 51, 2), (4, 44, 4)], base + 4)
    return ev


def indivisible():
    song = T.Song('indivisible', 'Indivisible', 175, 48)
    song.loop_from = 1
    B = song.beat
    chs = chords(B_PLAN, B_HARM)
    fight = lambda kind: kind != 'approach'
    kick_beats, snare_beats = [], []
    for sec, kind in enumerate(B_PLAN):
        for bar in range(8):
            b0 = sec * 32 + bar * 4
            if kind == 'approach':
                continue
            if kind == 'breach':
                kick_beats += [b0]
                snare_beats += [b0 + 2] if bar < 6 else []
            else:
                kick_beats += [b0, b0 + 2.5] + ([b0 + 1.75] if kind in ('onslaught', 'laststand') and bar % 2 else [])
                snare_beats += [b0 + 1, b0 + 3]
    ks = [song.s(b) for b in kick_beats]
    duck = S.duck(song.loop_n + song.tail_n, ks, 0.6, release=0.15)
    duck_soft = S.duck(song.loop_n + song.tail_n, ks, 0.35, release=0.15)

    def v_kick(_):
        return hits(song, S.kick(1.1, 0.38, 44, 0.8, 2.4), kick_beats, ch=1)

    def v_snare(_):
        b = song.buf(1)
        sn = S.snare(0.3, 185, 1.1, 2, 5000)
        for bt in snare_beats:
            S.place(b, sn, song.s(bt))
        for k in range(32):  # breach build: 16th roll over its last two bars
            S.place(b, sn * (0.2 + 0.8 * k / 31) * 0.8, song.s(4 * 32 + 24 + k / 4))
        return T.finish(song, b, 1, lambda x: S.reverb(x, 0.25, 1.6, 6000).mean(axis=0))

    def v_toms(_):
        b = song.buf(2)
        tk = S.taiko(0.9, 56)
        hi = S.taiko(0.6, 92, 15)
        for sec, kind in enumerate(B_PLAN):
            for bar in range(8):
                b0 = sec * 32 + bar * 4
                if kind in ('colossus', 'laststand'):
                    for bt, smp, p in [(0, tk, -.3), (0.75, tk, .3), (1.5, hi, -.2), (2, tk, .2), (3, hi, -.3), (3.5, hi, .3)]:
                        S.place(b, S.stereo(smp, p), song.s(b0 + bt))
                elif kind == 'defiance' and bar % 2 == 0:
                    S.place(b, S.stereo(tk, 0), song.s(b0))
                elif kind == 'breach':
                    for k in range(bar // 2 + 1):  # thickening as the climb rises
                        S.place(b, S.stereo(tk * (0.6 + 0.1 * k), (-1) ** k * .3), song.s(b0 + k * 0.5))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.3, 2.4, 3500))

    def v_break(version):
        b = song.buf(2)
        gh = S.snare(0.1, 240, 0.8, 22, 7000)
        ride = S.hat(0.25, 23, 6500, 0.8)
        hat = S.hat(0.05, 24, 9500, 0.3)
        pat = [(1.75, .35), (2.25, .3), (3.5, .45), (3.75, .25)] if version == 'base' else [(0.75, .3), (1.5, .3), (2.75, .4), (3.25, .3), (3.75, .3)]
        for sec, kind in enumerate(B_PLAN):
            if not fight(kind) or kind == 'breach':
                continue
            for bar in range(8):
                b0 = sec * 32 + bar * 4
                for bt, v in pat:
                    S.place(b, S.stereo(gh * v, -0.2), song.s(b0 + bt))
                for k in range(8):
                    S.place(b, S.stereo(ride * (0.4 if k % 2 == 0 else 0.25), 0.35), song.s(b0 + k / 2))
                for k in range(16):
                    if k % 4 != 0:
                        S.place(b, S.stereo(hat * 0.25, -0.35), song.s(b0 + k / 4))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.15, 1.0, 8000))

    def v_sub(_):
        return sub_layer(song, chs, pattern=[k / 2 for k in range(16)], length=0.45, skip=('approach',)) * duck[: song.loop_n]

    def v_drive(version):
        b = song.buf(1)
        for ch in chs:
            if not fight(ch['kind']):
                continue
            n = song.s(ch['len'])
            if version == 'roll' and ch['kind'] != 'breach':  # driven cello section in 16ths (r2: was a synth bass roll)
                for st in range(int(ch['len'] * 4)):
                    m = ch['root'] + 12 + (12 if st % 8 == 6 else 0)
                    S.place(b, S.sat(S.cello(m, 0.2 * B, st, 0.9, 0.008) * (1.5 if st % 4 == 0 else 1.1), 2.2), song.s(ch['beat'] + st / 4))
                continue
            r = ch['root']
            if version == 'reese' or ch['kind'] == 'breach':
                o = S.mono_saw(r, n / SR, seed=ch['c'], unison=4, detune=0.35)
                t = np.arange(n) / SR
                cut = 300 + 700 * (0.5 + 0.5 * np.sin(2 * np.pi * t / (2 * B)))
                S.place(b, S.sat(S.lp(o, cut, 2.2) * S.adsr(n, 0.01, 0.3, 0.9, 0.05), 2.8), song.s(ch['beat']))
            else:  # rolling 16ths with octave kicks on the off-beats
                for st in range(int(ch['len'] * 4)):
                    if st % 4 == 0:
                        continue
                    m = r + (12 if st % 4 == 2 else 0)
                    S.place(b, T.bass_note(song, m, 0.2, 0.95 if st % 2 else 0.8, st, 600, 3000, 3.0), song.s(ch['beat'] + st / 4))
        return T.finish(song, b, 1) * duck[: song.loop_n]

    def v_choir(_):  # the chant
        b = song.buf(2)
        vowels = ['ah', 'oh', 'oo', 'ah', 'eh', 'oh']
        for i, (bt, m, d, v) in enumerate(chant_events()):
            dur, vw = d * B, vowels[i % len(vowels)]
            x = S.male_choir(m, dur, vw, 500 + i, 6, 0.25, 0.7) + S.male_choir(m - 12, dur, vw, 600 + i, 6, 0.25, 0.7) * 0.8
            if d >= 4:
                x = x[:, :] + np.pad(S.male_choir(m + 7, dur, vw, 700 + i, 4, 0.5, 0.7), ((0, 0), (0, 0)))[:, : x.shape[1]] * 0.35
            S.place(b, x, song.s(bt))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.5, 5.5, 4500)) * duck_soft[: song.loop_n] ** 0.5

    def v_strings(version):
        pat = [0, 1, 2, 1, 0, 1, 2, 3] if version == 'base' else [0, 2, 1, 3, 2, 4, 3, 1]
        b = arp_layer(song, chs, pat, per_beat=4, octave=12, skip=('approach', 'breach'), width=0.45, vel=(0.8, 0.55))
        for ch in chs:  # breach: rising 8ths on the pedal
            if ch['kind'] == 'breach':
                for k in range(int(ch['len'] * 2)):
                    m = ch['notes'][k % 3] + 12 + (12 if k >= ch['len'] else 0)
                    S.place(b, S.stereo(T.pluck(song, m, 0.4, 0.5 + 0.03 * k, k, 0.45), 0.2 * (-1) ** k), song.s(ch['beat'] + k / 2))
        return T.finish(song, b, 2, lambda x: S.reverb(S.delay(x, B, 0.75, 0.3, 0.18), 0.2, 1.8, 6000)) * duck_soft[: song.loop_n]

    def v_hero(version):
        return line(song, hero_events(version), lambda s, m, d, v, seed: np.stack([S.brass(m, d * s.beat, seed, 1.3) * 0.75 + S.brass(m - 12, d * s.beat, seed + 50, 0.8) * 0.4,
                                                                                   S.brass(m, d * s.beat, seed + 99, 1.3) * 0.75 + S.brass(m - 12, d * s.beat, seed + 150, 0.8) * 0.4]) * 1.3 * v,
                    fx=lambda x: S.reverb(S.delay(x, B, 0.75, 0.3, 0.2), 0.3, 2.8, 7000), duck=duck_soft)

    def v_foe(_):
        return line(song, foe_events(), lambda s, m, d, v, seed: S.brass(m, d * s.beat, seed, 0.8), ch=1,
                    fx=lambda x: S.reverb(x, 0.25, 2.6, 2500).mean(axis=0))

    def v_heavy(_):
        ev = [(t, m - 12, d, v) for t, m, d, v in hero_events('base') if B_PLAN[int(t // 32)] in ('defiance', 'laststand') and v > .6]
        return line(song, ev, lambda s, m, d, v, seed: S.stereo(S.sat(S.brass(m, d * s.beat, seed, 1.0) * 1.5 + S.brass(m - 12, d * s.beat, seed + 7, 0.7), 2.6) * v),
                    fx=lambda x: S.reverb(x, 0.2, 1.8, 7000), duck=duck)

    def v_alarm(_):
        b = song.buf(2)
        for sec, kind in enumerate(B_PLAN):
            if not fight(kind):
                continue
            for k in range(0, 32, 8):
                S.place(b, S.stereo(S.siren(2 * B * 4 * 0.5, 740, 1110, 4 * B) * 0.5, 0.4 * (-1) ** (k // 8)), song.s(sec * 32 + k))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.3, 2.0, 5000))

    def v_window(_):  # shield broken: impact + brass chord stab on every bar
        b = song.buf(2)
        imp = S.impact(1.2, 16) * 0.6
        for ch in chs:
            if not fight(ch['kind']):
                continue
            for k in range(0, int(ch['len']), 4):
                S.place(b, imp, song.s(ch['beat'] + k))
                for m in ch['notes']:
                    S.place(b, S.stereo(S.brass(m, 0.3, k, 1.0) * 0.35, 0), song.s(ch['beat'] + k))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.25, 1.8, 6000))

    def v_hope(_):  # bright counter-line that grows with the damage dealt, and carries the victory
        b = song.buf(2)
        for ch in chs:
            if ch['kind'] not in ('onslaught', 'laststand', 'defiance'):
                continue
            tones = sorted(ch['notes'])
            seq = [tones[2] + 12, tones[1] + 12, tones[0] + 12, tones[1] + 12]
            for k in range(int(ch['len'] / 0.75)):
                m = seq[k % 4] + 12
                S.place(b, S.stereo(T.pluck(song, m, 0.5, 0.55, k, 0.12), 0.35 * (-1) ** k), song.s(ch['beat'] + k * 0.75))
        return T.finish(song, b, 2, lambda x: S.reverb(S.delay(x, B, 0.75, 0.4, 0.3), 0.35, 3.0, 9000))

    def v_approach(_):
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
        cr = S.crash()
        for sec, kind in enumerate(B_PLAN):
            if fight(kind):
                S.place(b, cr, song.s(sec * 32))
        S.place(b, S.impact(), song.s(32))            # the fight starts
        S.place(b, S.riser(8 * B, 76), song.s(32 + 24))
        S.place(b, S.downlifter(), song.s(4 * 32))
        S.place(b, S.riser(8 * B, 77, 200, 12000), song.s(4 * 32 + 24))
        S.place(b, S.impact(2.6, 18), song.s(5 * 32))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.3, 2.6, 6000))

    R = T.rules
    E0 = dict(pause=0, cards=0, emergence=0)
    defeat_out = ((0, 1), (1, 0))
    song.layer('kick', 'Kick', 'Two-step kick; half-time in the Breach', 1, R(modes=E0, mods={'boss-defeat': (0, ((0, 1), (1, .6)))}), [('base', 0, 1, v_kick)], gainDb=1)
    song.layer('snare', 'Snare', 'Backbeat; snare-roll build into the Last Stand', 1, R(modes=E0, mods={'boss-defeat': (0, ((0, 1), (1, .6)))}), [('base', 0, 1, v_snare)], gainDb=-5)
    song.layer('toms', 'War drums', 'Taiko-style toms; full from the CRITICAL warning', 2, R(modes=E0, mods={'boss-time': (0, step(4 / 6, .45))}), [('base', 0, 1, v_toms)], gainDb=-6)
    song.layer('break', 'Break', 'Drum-and-bass ghost snares and ride; enters at the first warning', 2, R(modes=E0, mods={'boss-time': (0, step(1 / 6, 0))}), [('base', 0, 1, v_break), ('alt', 0, 1, v_break)], gainDb=-8, smoothing=.3)
    song.layer('sub', 'Sub', 'Sub pulse on the chord roots', 1, R(modes=dict(pause=.6, cards=.6, emergence=0)), [('base', 0, 1, v_sub)], gainDb=-1)
    song.layer('drive', 'Drive bass', 'Driven cellos in 16ths, or reese; full from the first warning', 1, R(modes=E0, mods={'boss-time': (0, step(1 / 6, .6))}), [('roll', 0, 1, v_drive), ('reese', 0, 1, v_drive)], gainDb=-6)
    song.layer('choir', 'Chant', 'Male voices chanting in octaves (Halo-style); there from the first bar of the fight', 2, R(modes=dict(pause=.8, cards=.8, emergence=0)), [('base', 0, 1, v_choir)], gainDb=-6)
    song.layer('strings', 'Ostinato', 'Driving 16th ostinato; full from the third warning', 2, R(modes=E0, mods={'boss-time': (0, step(3 / 6, .2))}), [('base', 0, 1, v_strings), ('turn', 0, 1, v_strings)], gainDb=-13)
    song.layer('hero', 'Hero', 'The defiant theme in brass, climbing in fourths; full from the first warning', 2, R(modes=E0, mods={'boss-time': (0, step(1 / 6, .55))}),
               [('base', 0, 1, v_hero), ('vary', 0, 1, v_hero), ('harmony', 0, 1, v_hero)], gainDb=-7)
    song.layer('foe', 'Indivisible', "Indivisible's fixed motif (D, E♭, D, G♯); silenced when it falls", 1, R(modes=E0, mods={'boss-defeat': (0, defeat_out)}), [('base', 0, 1, v_foe)], gainDb=-6, smoothing=1.2)
    song.layer('heavy', 'Heavy hero', 'Driven low brass doubling the hero; enters at SUPERCRITICAL', 2, R(modes=E0, mods={'boss-time': (0, step(5 / 6, 0))}), [('base', 0, 1, v_heavy)], gainDb=-9)
    song.layer('alarm', 'Alarm', 'Siren sweeps from CRITICAL; silenced on victory', 2, R(modes=E0, mods={'boss-time': (0, step(4 / 6, 0)), 'boss-defeat': (0, defeat_out)}), [('base', 0, 1, v_alarm)], gainDb=-15)
    song.layer('window', 'Shield broken', 'Impacts and brass stabs while the shield is down (3× damage window)', 2, R(modes=E0, mods={'boss-vulnerable': (0, ((0, 0), (1, 1)))}), [('base', 0, 1, v_window)], gainDb=-9, smoothing=.12)
    song.layer('hope', 'Hope', 'Bright counter-line that grows with damage dealt and carries the victory', 2,
               R(modes=E0, mods={'boss-health': (0, ((0, 0), (.3, 0), (.7, 1)))}), [('base', 0, 1, v_hope)], gainDb=-13, smoothing=1.0)
    song.layer('approach', 'Approach', 'Drone, heartbeat and the NULL ping while the Needle emerges; swells as it rises', 2,
               R(modes=dict(running=0, pause=0, cards=0, chrono=0, emergence=1), mods={'boss-approach': (0, ((0, .35), (1, 1)))}), [('base', 0, 1, v_approach)], gainDb=-4, smoothing=1.5)
    song.layer('fx', 'FX', 'Crashes, impacts and risers at section changes', 2, R(modes=E0), [('base', 0, 1, v_fx)], gainDb=-10)
    return song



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

    def v_clap(_):
        b = song.buf(1)
        c = S.clap() if spec['drums'] == 'four' else S.snare(0.28, 190, 1.1, 2, 5200)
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
            x = S.choir(ch['notes'], ch['len'] * B, 'oh', seed=i) if spec.get('pad') == 'choir' else T.pad_chord(song, ch['notes'], ch['len'], seed=i, cutoff=cut)
            S.place(b, x, song.s(ch['beat']))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.35, 3.2, 4500)) * duck[: song.loop_n]

    def v_arp(version):
        pat, per = next((p, pb) for n, p, pb, _ in spec['arps'] if n == version)
        b = arp_layer(song, chs, pat, per_beat=per, octave=12, width=0.22)
        return T.finish(song, b, 2, lambda x: S.reverb(S.delay(x, B, 0.75, 0.42, 0.3), 0.2, 2.0, 6000)) * duck[: song.loop_n]

    def voice(s, m, d, v, seed):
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
        return line(song, answer_ev(version), lambda s, m, d, v, seed: T.pluck(s, m, d, v, seed, 0.45), ch=1,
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
ORIGINALITY = {'indivisible': lambda: {'chant': chant_events(), 'hero': [e for e in hero_events('base') if e[3] > .6], 'hero-vary': [e for e in hero_events('vary') if e[3] > .6], 'foe': foe_events()}}
