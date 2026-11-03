"""Claude's run tracks after Perihelion (generic builder in claude_song.run_track) and the start-screen theme.

All melodies, progressions and rhythms are original. Re-imaginings take only the concept and name from GPT's archived
songs (new melodies, Tyler Nov 2). The Geometry Wars-inspired track borrows techniques only (pedal-point bass under moving
chords, fast arpeggiated square leads, deep breakdowns), pulled darker; it is checked against that reference too.
"""
import numpy as np
import claude_synth as S
import claude_tracks as T
from claude_song import run_track, chords, cells_to_events, line, hits, sub_layer

SR = S.SR


def shifted(cells, k):
    return [(s, m + k, l) for s, m, l in cells]


# ---------------------------------------------------------------- Core Collapse (re-imagined)
# 160 BPM, E minor with the harmonic-minor V. Concept: gravity. The hook falls in leaps and claws back up; the "fall"
# sections drop the whole key a major third (C minor); the answer is a four-note chromatic slide (G F# F E): falling in.
CC_HARM = {
    'home': [(40, [64, 67, 71]), (36, [60, 64, 67]), (45, [57, 60, 64]), (47, [59, 63, 66])],
    'fall': [(36, [60, 63, 67]), (44, [56, 60, 63]), (41, [56, 60, 65]), (43, [55, 59, 62])],
    'tense': [(47, [59, 66, 71]), (47, [60, 64, 67]), (47, [59, 63, 66]), (47, [57, 60, 64])],
}
CC_HOOK = [
    [(0, 83, 2), (2, 79, 2), (4, 76, 3), (7, 71, 3), (10, 74, 2), (12, 76, 4), (16, 79, 3), (19, 78, 3)],
    [(0, 84, 2), (2, 79, 2), (4, 76, 3), (7, 72, 3), (10, 74, 2), (12, 76, 4), (16, 79, 2), (18, 81, 3), (21, 79, 3), (24, 76, 2), (26, 74, 2), (28, 76, 4)],
    [(0, 81, 2), (2, 76, 2), (4, 72, 3), (7, 69, 3), (10, 71, 2), (12, 72, 4), (16, 76, 3), (19, 74, 3)],
    [(0, 83, 2), (2, 78, 2), (4, 75, 3), (7, 71, 3), (10, 75, 2), (12, 78, 4), (16, 83, 3), (19, 81, 3), (22, 79, 2), (24, 78, 3), (27, 75, 5)],
]


def cc_hook(kind, c, version):
    return shifted(CC_HOOK[c], -4) if kind == 'fall' else CC_HOOK[c] if kind == 'home' else []


def cc_answer(kind, c, version, hooked):
    k = -4 if kind == 'fall' else 0
    slide = [(24, 79, 1), (25, 78, 1), (26, 77, 1), (27, 76, 3)] if version == 'base' else [(24, 76, 1), (25, 77, 1), (26, 78, 1), (27, 79, 3)]
    if c == 2:
        slide = shifted(slide, -3)
    if hooked:
        return shifted(slide, k) if c in (0, 2) else []
    return shifted(slide, k - 12)


def core_collapse():
    return run_track(dict(id='core-collapse', title='Core Collapse', bpm=160, plan=['home', 'home', 'fall', 'fall', 'tense', 'home'], harm=CC_HARM,
                          hook=cc_hook, answer=cc_answer, hook_sections=[1, 2, 3, 5], heavy_sections={2, 3, 5},
                          dom={'home': 47, 'fall': 43, 'tense': 47}, rub=(1, 0), drums='four', palette='metal',
                          kick=dict(punch=1.2, length=0.5, tone=42, click=0.5, drive=3.2),
                          basses=[('roll', 0), ('step', 180), ('reese', 480)],
                          arps=[('up', [0, 1, 2, 1, 0, 2, 1, 2], 4, 0), ('three', [0, 2, 1], 4, 300)],
                          vary_cells=(1, 3), pad_cutoff={'fall': 1200}, scale_pcs={'home': [4, 6, 7, 9, 11, 0, 2], 'fall': [0, 2, 3, 5, 7, 8, 10]}))


# ---------------------------------------------------------------- shared rules for bespoke run tracks
# Same game-signal behaviour as run_track (claude_song.py), keyed by role, so a bespoke track reacts like the others.
def run_rules():
    R = T.rules
    q = dict(pause=0, cards=0)
    return {
        'pulse': R(((0, .8), (.3, 1)), ((0, .7), (20, 1)), q),
        'backbeat': R(((0, 0), (.1, 0), (.25, 1)), ((0, 0), (30, 0), (45, 1)), q),
        'time': R(((0, .6), (.4, 1)), modes=dict(pause=.5, cards=.5)),
        'perc': R(((0, 0), (.45, 0), (.7, 1)), ((0, 0), (150, 0), (210, 1)), q, {'kills': (0, ((0, .75), (1, 1)))}),
        'bed': R(modes=dict(pause=.7, cards=.7)),
        'drive': R(((0, 0), (.15, .45), (.5, 1)), ((0, 0), (25, 0), (55, 1)), q),
        'pad': R(((0, 1), (1, .7)), modes=dict(pause=1, cards=1)),
        'arp': R(((0, .5), (.5, 1)), ((0, 0), (80, 0), (120, 1)), dict(pause=.45, cards=.45), {'chrono': (0, ((0, 1), (1, .5)))}),
        'hook': R(((0, 0), (.18, 0), (.35, 1)), ((0, 0), (40, 0), (70, 1)), q, {'health': (1, ((0, .55), (.35, 1)))}),
        'answer': R(((0, .4), (.4, 1)), ((0, .6), (30, 1)), q, {'kills': (0, ((0, .7), (.5, 1)))}),
        'heavy': R(((0, 0), (.55, 0), (.85, 1)), ((0, 0), (300, 0), (360, 1)), q, {'kills': (0, ((0, .45), (.6, 1))), 'health': (1, ((0, .3), (.6, .8), (.9, 1)))}),
        'tension': R(modes=q, mods={'health': (1, ((0, 1), (.3, .85), (.5, 0), (1, 0)))}),
        'chrono': R(modes=q, mods={'chrono': (0, ((0, 0), (1, 1)))}),
        'ovr': R(modes=q, mods={'ovr': (0, ((0, 0), (1, 1)))}),
        'fx': R(((0, .4), (.6, 1)), ((0, .5), (60, 1)), q),
    }


def place_events(song, b, events, voice, pan=0.0):
    for i, (bt, m, d, v) in enumerate(events):
        x = voice(m, d * song.beat, v, i)
        S.place(b, S.stereo(x, pan) if x.ndim == 1 and b.ndim == 2 else x, song.s(bt))
    return b


def tension_layer(song, plan, dom, rub):
    b = song.buf(1)
    for sec, kind in enumerate(plan):
        d = dom[kind] + 12
        for st in range(0, 128, 2):
            S.place(b, T.bass_note(song, d, 0.4, 0.55 + 0.45 * ((st // 2) % 2), st, 300, 1200 + 25 * (st % 64), 3.0), song.s(sec * 32 + st / 4))
        for c in range(4):
            S.place(b, T.pluck(song, d + 24 + rub[0], 0.25, 0.5, c, 0.1), song.s(sec * 32 + c * 8 + 6.5))
            S.place(b, T.pluck(song, d + 24 + rub[1], 1.0, 0.6, c + 9, 0.1), song.s(sec * 32 + c * 8 + 6.75))
    return T.finish(song, b, 1, lambda x: S.reverb(x, 0.25, 2.0, 3000).mean(axis=0))


def ovr_layer(song, roots):
    b = song.buf(2)
    rng = np.random.default_rng(5)
    tk = S.hat(0.03, 40, 4000, 0.9)
    B = song.beat
    for sec, root in enumerate(roots):
        n = song.s(32)
        t = np.arange(n) / SR
        drone = S.mono_saw(root - 12, n / SR, seed=sec, unison=3, detune=0.5)
        S.place(b, S.stereo(S.lp(drone, 220 + 160 * np.sin(2 * np.pi * t / (8 * B)) ** 2, 1.5) * 0.6), song.s(sec * 32))
        for st in range(0, 128, 2):
            S.place(b, S.stereo(tk * (0.6 if st % 8 == 0 else 0.3), rng.uniform(-.6, .6)), song.s(sec * 32 + st / 4 + (0.06 if st % 4 else 0)))
    return T.finish(song, b, 2, lambda x: S.reverb(x, 0.4, 3.0, 3000))


# ---------------------------------------------------------------- Kaleidoscope (r2: Bradbury)
# Ray Bradbury's "Kaleidoscope": the rocket bursts and the crew fall apart through space, talking by radio until the
# voices fade one by one; Hollis falls into the atmosphere and burns as a shooting star a boy wishes on.
# r3 (Tyler: r2 "sounds like end-credit music"): 150 BPM, full-time drums, driven 16th cellos, a rhythmic theme. E-flat minor. A solo cello is Hollis; wordless radio voices answer him from different directions
# and drop out through "Apart" (the bass line falls chromatically underneath); "Burn" is re-entry over a B-flat pedal;
# "Star" turns to G-flat major with the theme an octave up, and loops back into the dark.
KA_PLAN = ['drift', 'voices', 'voices', 'apart', 'burn', 'star']
KA_HARM = {
    'drift': [(39, [63, 66, 70]), (35, [59, 63, 66]), (44, [56, 59, 63]), (46, [58, 63, 65])],
    'voices': [(39, [63, 66, 70]), (42, [61, 66, 70]), (37, [61, 65, 68]), (35, [59, 63, 66])],
    'apart': [(39, [63, 66, 70]), (38, [62, 66, 70]), (37, [61, 65, 68]), (36, [60, 63, 66])],
    'burn': [(34, [58, 62, 65]), (34, [59, 63, 66]), (34, [58, 62, 65]), (34, [59, 62, 65])],
    'star': [(42, [61, 66, 70]), (37, [61, 65, 68]), (39, [63, 66, 70]), (35, [59, 63, 66])],
}
KA_HOOK = {  # Hollis (r3, combat): repeated-note stabs and syncopated climbs; (16th step, midi, length in 16ths)
    'voices': [[(0, 63, 2), (2, 63, 1), (3, 70, 2), (6, 66, 3), (10, 68, 2), (12, 66, 2), (14, 68, 2), (16, 70, 4), (20, 73, 2), (22, 70, 2), (24, 68, 3), (28, 66, 4)],
               [(0, 66, 2), (2, 66, 1), (3, 70, 2), (6, 73, 3), (10, 75, 2), (12, 73, 2), (14, 70, 2), (16, 73, 6), (22, 70, 2), (24, 68, 4), (28, 66, 4)],
               [(0, 65, 2), (2, 65, 1), (3, 72, 2), (6, 68, 3), (10, 73, 2), (12, 72, 2), (14, 68, 2), (16, 65, 4), (20, 68, 2), (22, 72, 2), (24, 73, 4), (28, 72, 4)],
               [(0, 66, 2), (2, 66, 1), (3, 71, 2), (6, 75, 3), (10, 73, 2), (12, 71, 2), (14, 70, 2), (16, 66, 6), (22, 63, 2), (24, 65, 4), (28, 63, 4)]],
}
KA_HOOK['apart'] = [[(s, m, l) for s, m, l in cell if s < 16] for cell in KA_HOOK['voices']]  # the phrases break off
KA_HOOK['star'] = [[(s, m + 12, l) for s, m, l in KA_HOOK['voices'][c]] for c in (1, 2, 0, 3)]  # same chords, reordered for G-flat major
KA_VOICE = [[(18, 75, 2), (20, 73, 2), (22, 70, 6)], [(17, 78, 3), (20, 77, 2), (22, 73, 6)], [(18, 77, 2), (20, 80, 4), (24, 77, 6)], [(17, 75, 3), (20, 71, 2), (22, 70, 8)]]
KA_PANS = [-0.7, 0.65, -0.3, 0.35]


def ka_hook(version='base'):
    ev = []
    for sec, kind in enumerate(KA_PLAN):
        if kind not in KA_HOOK:
            continue
        for c in range(4):
            cells = KA_HOOK[kind][c]
            if version == 'vary' and c % 2:
                cells = [(s - 1 if s else s, m, l) for s, m, l in cells]
            ev += cells_to_events(cells, sec * 32 + c * 8)
    return ev


def ka_voices(version='base'):
    """Radio voices answering Hollis; in Apart they drop out one per chord (4, 3, 2, 1... then none)."""
    ev = []
    for sec, kind in enumerate(KA_PLAN):
        if kind not in ('voices', 'apart', 'star'):
            continue
        for c in range(4):
            if kind == 'apart' and c >= 3 - (version == 'rise'):
                continue
            cell = KA_VOICE[c] if version == 'base' else [(s, m + (2 if k == 1 else 0), l) for k, (s, m, l) in enumerate(KA_VOICE[(c + 1) % 4])]
            if kind == 'star':
                cell = [(s, m - 12, l) for s, m, l in cell]
            fade = 1.0 if kind != 'apart' else 1 - 0.28 * c
            ev += [(t, m, d, v * fade, c) for t, m, d, v in cells_to_events(cell, sec * 32 + c * 8)]
    return ev


def kaleidoscope():
    song = T.Song('kaleidoscope', 'Kaleidoscope', 150, 48)
    B = song.beat
    chs = chords(KA_PLAN, KA_HARM)
    kick_beats, snare_beats = [], []
    for sec, kind in enumerate(KA_PLAN):
        for bar in range(8):
            b0 = sec * 32 + bar * 4
            if kind == 'drift' and bar < 2:
                kick_beats += [b0, b0 + 2]
                continue
            if kind == 'burn':
                kick_beats += [b0 + k for k in range(4)] if bar >= 2 else [b0, b0 + 2]
                snare_beats += [b0 + 1, b0 + 3] if bar >= 4 else [b0 + 2]
                continue
            if kind == 'apart' and bar < 4:  # the crew scatter: half-time for four bars
                kick_beats += [b0, b0 + 2.5]
                snare_beats += [b0 + 2]
                continue
            kick_beats += [b0, b0 + 1.5, b0 + 2] + ([b0 + 3.5] if bar % 2 else [b0 + 2.75])
            snare_beats += [b0 + 1, b0 + 3]
    ks = [song.s(b) for b in kick_beats]
    duck = S.duck(song.loop_n + song.tail_n, ks, 0.5, release=0.2)

    def v_kick(_):
        k = S.kick(1.2, 0.6, 41, 0.5, 2.2)
        return hits(song, k, kick_beats, ch=1, fx=lambda x: S.reverb(x, 0.12, 1.2, 1500).mean(axis=0))

    def v_snare(_):
        b = song.buf(2)
        sn = S.snare(0.5, 170, 1.2, 31, 4200)
        metal = S.bp(S.snare(0.5, 300, 1.0, 32, 9000), 2100, 6) * 0.8
        for bt in snare_beats:
            S.place(b, S.stereo(sn + metal, 0), song.s(bt))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.42, 3.8, 5000))

    def v_clicks(version):  # radio data: dry bandpassed ticks with dropouts, never a hi-hat groove
        b = song.buf(2)
        rng = np.random.default_rng(7 if version == 'base' else 8)
        clk = S.bp(S.hat(0.03, 33, 9000, 0.2), 3800, 4) * 1.4
        for st in range(48 * 16):
            beat = st / 4
            kind = KA_PLAN[int(beat // 32)]
            p = {'drift': .25, 'apart': .35, 'burn': .9}.get(kind, .6)
            if rng.random() < p:
                S.place(b, S.stereo(clk * (0.9 if st % 4 == 0 else rng.uniform(.3, .7)), rng.uniform(-.8, .8)), song.s(beat))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.15, 1.0, 9000))

    def v_debris(_):  # tumbling metal: sparse struck-hull hits that turn over in the stereo field
        b = song.buf(2)
        rng = np.random.default_rng(12)
        for sec, kind in enumerate(KA_PLAN):
            if kind == 'drift':
                continue
            for bar in range(8):
                for bt in (0.75, 1.5, 3.25) if bar % 2 else (1.25, 3.75):
                    m = S.bp(S.snare(0.4, 120, 1.0, int(rng.integers(100)), 3000), rng.uniform(700, 1600), 9) * 1.4 * rng.uniform(.5, 1)
                    S.place(b, S.stereo(m, rng.uniform(-.9, .9)), song.s(sec * 32 + bar * 4 + bt))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.35, 2.6, 4000))

    def v_sub(_):
        return sub_layer(song, chs, pattern=[0, 2.5, 4, 6.5], length=1.4) * duck[: song.loop_n]

    def v_drive(version):  # driven cello section in 16ths, accents on the off-beats
        b = song.buf(1)
        acc = {0: 1.5, 3: 1.3, 6: 1.4, 10: 1.3, 12: 1.5} if version == 'base' else {0: 1.5, 2: 1.2, 5: 1.4, 8: 1.4, 11: 1.3, 14: 1.3}
        for ch in chs:
            r = ch['root'] + 12
            for st in range(int(ch['len'] * 4)):
                oc = 12 if version == 'busy' and st % 8 == 7 else 7 if st % 16 == 14 else 0
                S.place(b, S.sat(S.cello(r + oc, 0.2 * B, st, 0.9, 0.006) * acc.get(st % 16, 0.9), 2.4), song.s(ch['beat'] + st / 4))
        return T.finish(song, b, 1) * duck[: song.loop_n]

    def v_drone(_):  # string ensemble sustains, low and close
        b = song.buf(2)
        for i, ch in enumerate(chs):
            for k, m in enumerate(ch['notes']):
                x = S.cello(m - 12, ch['len'] * B, i * 7 + k, 0.6, 0.9) * 0.35
                S.place(b, S.stereo(x, (k - 1) * 0.5), song.s(ch['beat']))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.5, 5.0, 3500))

    def v_sonar(version):  # a ping every 3 eighths against the 4/4: the turning glass
        b = song.buf(2)
        step = 1.5 if version == 'base' else 0.75
        n = int(1.2 * SR)
        t = np.arange(n) / SR
        k = 0
        bt = 0.0
        while bt < 192:
            ch = chs[min(len(chs) - 1, int(bt // 8))]
            m = ch['notes'][k % 3] + 12
            ping = (S.sine_osc(np.full(n, S.hz(m)), 0) + 0.25 * S.sine_osc(np.full(n, S.hz(m) * 2.76), 0)) * S.expdec(n, 0.35) * 0.35
            S.place(b, S.stereo(ping, 0.8 * np.sin(k * 0.9)), song.s(bt))
            k += 1
            bt += step
        return T.finish(song, b, 2, lambda x: S.reverb(S.delay(x, B, 1.5, 0.45, 0.35), 0.4, 4.0, 6000)) * duck[: song.loop_n] ** 0.5

    def v_hook(version):
        b = song.buf(2)
        place_events(song, b, ka_hook(version), lambda m, d, v, i: S.sat(S.cello(m, d, i, 1.5, 0.02) * 1.5, 1.8) * v, 0.0)
        return T.finish(song, b, 2, lambda x: S.reverb(S.delay(x, B, 0.75, 0.25, 0.15), 0.2, 2.2, 7000)) * duck[: song.loop_n] ** 0.4

    def v_voices(version):
        b = song.buf(2)
        for i, (bt, m, d, v, c) in enumerate(ka_voices(version)):
            x = S.male_choir(m - 12, d * B, ['ah', 'oh', 'eh', 'oo'][c], 70 + i, singers=1, attack=0.05, release=0.25)
            x = S.radio(x, i, hiss=0.08 + 0.06 * c)
            S.place(b, S.stereo(x.mean(axis=0) * v, KA_PANS[c]), song.s(bt))
            sq = S.squelch(0.16, i) * 0.4 * v
            S.place(b, S.stereo(sq, KA_PANS[c]), song.s(bt) - int(0.1 * SR))
            S.place(b, S.stereo(sq * 0.7, KA_PANS[c]), song.s(bt + d + 0.1))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.3, 3.0, 5000))

    def v_heavy(_):  # re-entry: the theme an octave down through a burning, driven cello section, plus a roar
        b = song.buf(2)
        ev = [(t, m - 12, d, v) for t, m, d, v in ka_hook('base') if KA_PLAN[int(t // 32)] in ('voices', 'star')]
        place_events(song, b, ev, lambda m, d, v, i: S.sat(S.cello(m, d, 200 + i, 1.4, 0.04) * 1.6, 3.0) * v)
        S.place(b, S.swell(32 * B, 41, 0.97, 150, 6000) * 0.9, song.s(4 * 32))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.25, 2.2, 5000)) * duck[: song.loop_n] ** 0.6

    def v_chrono(_):
        b = song.buf(2)
        for ch in chs:
            for k, m in enumerate(ch['notes']):
                x = S.male_choir(m, ch['len'] * B, 'oo', 300 + k, singers=3, attack=1.5, release=1.0) * 0.4
                S.place(b, x, song.s(ch['beat']))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.6, 6.0, 5000))

    def v_fx(_):
        b = song.buf(2)
        for sec in (1, 5):
            S.place(b, S.crash(3.2, 51), song.s(sec * 32))
        S.place(b, S.downlifter(2.4, 52), song.s(3 * 32))
        S.place(b, S.riser(8 * B, 53, 200, 7000), song.s(4 * 32 - 8))
        n = int(4.5 * SR)  # the falling star: a high streak that bends down and burns out
        t = np.arange(n) / SR
        streak = S.sine_osc(S.hz(100) * 2 ** (-2.5 * (t / t[-1]) ** 1.5), 0) * np.exp(-t / 1.6) * 0.35
        sparks = S.hp(np.random.default_rng(54).standard_normal(n).astype(np.float32), 6000) * np.exp(-t / 0.8) * 0.15
        S.place(b, np.stack([streak + sparks, np.roll(streak + sparks, 900)]), song.s(5 * 32))
        S.place(b, S.impact(2.6, 55), song.s(5 * 32))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.4, 4.0, 7000))

    RR = run_rules()
    L = song.layer
    L('kick', 'Kick', 'Driving kick; half-time while the crew scatter, four-on-the-floor during re-entry', 1, RR['pulse'], [('base', 0, 1, v_kick)], gainDb=1)
    L('snare', 'Snare', 'Backbeat snare with a metal tail', 2, RR['backbeat'], [('base', 0, 1, v_snare)], gainDb=-6)
    L('clicks', 'Radio clicks', 'Dry radio data ticks instead of hats; second pattern after 4:00', 2, RR['time'], [('base', 0, 1, v_clicks), ('scatter', 240, 1, v_clicks)], gainDb=-12)
    L('debris', 'Debris', 'Struck hull fragments tumbling through the stereo field; kill bursts lift it', 2, RR['perc'], [('base', 0, 1, v_debris)], gainDb=-10)
    L('sub', 'Sub', 'Sine sub on the chord roots', 1, RR['bed'], [('base', 0, 1, v_sub)], gainDb=-1)
    L('drive', 'Cello ostinato', 'Driven cellos in 16ths; octave-leap take after 3:20', 1, RR['drive'], [('base', 0, 1, v_drive), ('busy', 200, 1, v_drive)], gainDb=-6)
    L('drone', 'Strings', 'Close string sustains; the bass falls chromatically as the crew drift apart', 2, RR['pad'], [('base', 0, 1, v_drone)], gainDb=-9)
    L('sonar', 'Sonar', 'Pings every three eighths against the beat: the turning glass; doubles speed after 2:00', 2, RR['arp'], [('base', 0, 1, v_sonar), ('fast', 120, 1, v_sonar)], gainDb=-12)
    L('hook', 'Hollis', "Solo cello: Hollis's theme, stabbing and climbing; phrases break off as the voices fade, then rise an octave as he burns", 2, RR['hook'],
      [('base', 0, 1, v_hook), ('vary', 120, 1, v_hook)], gainDb=-6)
    L('voices', 'Radio voices', 'Wordless voices answering by radio from four directions; they drop out one by one', 2, RR['answer'],
      [('base', 0, 1, v_voices), ('rise', 200, 1, v_voices)], gainDb=-9, smoothing=.2)
    L('heavy', 'Re-entry', 'Burning octave doubling of the theme and the re-entry roar', 2, RR['heavy'], [('base', 0, 1, v_heavy)], gainDb=-10, smoothing=.18)
    L('tension', 'Tension', 'B-flat pedal and a C-flat rub; rises as health falls', 1, RR['tension'],
      [('base', 0, 1, lambda _: tension_layer(song, KA_PLAN, {k: 34 for k in KA_HARM}, (1, 0)))], gainDb=-9, smoothing=1.0)
    L('chrono', 'Chrono', 'Distant held voices while aiming in slowed time', 2, RR['chrono'], [('base', 0, 1, v_chrono)], gainDb=-10, smoothing=.25)
    L('ovr', 'Overdrive', 'Low drone and clock ticks during OVR', 2, RR['ovr'], [('base', 0, 1, lambda _: ovr_layer(song, [chs[s * 4]['root'] for s in range(6)]))], gainDb=-9, smoothing=.25)
    L('fx', 'FX', 'Crashes, the drift-apart downlifter, re-entry riser and the falling star', 2, RR['fx'], [('base', 0, 1, v_fx)], gainDb=-8)
    song.hook_events = ka_hook
    song.answer_events = lambda v: [(t, m, d, vv) for t, m, d, vv, _ in ka_voices(v)]
    return song


# ---------------------------------------------------------------- Tidal Lock (r2: "Mountains" techniques)
# Concept: a world held with one face to a giant forever; its oceans pulled into waves; time running differently.
# Techniques studied from Hans Zimmer's "Mountains" (Interstellar), not its notes: a clock tick that never stops, pipe
# organ, a slow ostinato that keeps adding weight, and swells that rise like waves and break. 126 BPM, C-sharp minor.
# The bass never leaves C# (the locked face); only the chords above it move. The tick doubles as time compresses.
TL_PLAN = ['still', 'tide', 'tide', 'surge', 'wave', 'tide']
TL_HARM = {
    'still': [(37, [56, 61, 64, 68]), (37, [57, 61, 64, 69]), (37, [57, 61, 66, 69]), (37, [56, 61, 63, 68])],
    'tide': [(37, [56, 61, 64, 68]), (37, [57, 61, 64, 68]), (37, [56, 59, 64, 71]), (37, [59, 63, 66, 71])],
    'surge': [(37, [57, 61, 66, 69]), (37, [57, 62, 66, 69]), (37, [59, 62, 66, 71]), (37, [56, 60, 63, 68])],
    'wave': [(37, [56, 61, 63, 64, 68]), (37, [57, 61, 63, 64, 69]), (37, [57, 62, 64, 69]), (37, [56, 60, 63, 68])],
}
TL_HOOK = {
    'tide': [[(0, 68, 8), (8, 71, 4), (12, 73, 12), (24, 71, 4), (28, 68, 4)], [(0, 69, 8), (8, 68, 4), (12, 64, 12), (24, 66, 8)],
             [(0, 68, 8), (8, 71, 8), (16, 76, 12), (28, 75, 4)], [(0, 75, 8), (8, 73, 4), (12, 71, 12), (24, 73, 8)]],
    'surge': [[(0, 73, 8), (8, 76, 4), (12, 78, 12), (24, 76, 4), (28, 73, 4)], [(0, 74, 8), (8, 73, 4), (12, 69, 12), (24, 71, 8)],
              [(0, 74, 8), (8, 78, 8), (16, 83, 12), (28, 81, 4)], [(0, 80, 8), (8, 78, 4), (12, 75, 12), (24, 72, 8)]],
}
TL_HORN = [(16, 61, 4), (20, 64, 4), (24, 68, 8)]


def tl_hook(version='base'):
    ev = []
    for sec, kind in enumerate(TL_PLAN):
        if kind not in TL_HOOK:
            continue
        for c in range(4):
            cells = TL_HOOK[kind][c]
            if version == 'vary' and c in (1, 3):
                cells = [(s + 2 if 0 < s < 24 else s, m, l - 2 if 0 < s < 24 else l) for s, m, l in cells]
            ev += cells_to_events(cells, sec * 32 + c * 8)
    return ev


def tl_horn(version='base'):
    ev = []
    for sec, kind in enumerate(TL_PLAN):
        for c in range(4):
            if kind in ('still', 'wave') or c in (1, 3):
                cell = TL_HORN if version == 'base' else [(16, 68, 4), (20, 66, 4), (24, 64, 8)]
                ev += cells_to_events(cell, sec * 32 + c * 8, shift=-12 if kind in TL_HOOK else 0, vel=0.85)
    return ev


def tidal_lock():
    song = T.Song('tidal-lock', 'Tidal Lock', 126, 48)
    B = song.beat
    chs = chords(TL_PLAN, TL_HARM)
    kick_beats = []
    for sec, kind in enumerate(TL_PLAN):
        for bar in range(8):
            b0 = sec * 32 + bar * 4
            if kind == 'still':
                kick_beats += [b0] if bar % 2 == 0 else []
            elif kind == 'wave':
                kick_beats += [b0 + k for k in range(4)] if bar >= 4 else [b0, b0 + 2]
            else:
                kick_beats += [b0, b0 + 1.5, b0 + 2.75]  # surge rhythm: a pull and a fall
    ks = [song.s(b) for b in kick_beats]
    duck = S.duck(song.loop_n + song.tail_n, ks, 0.45, release=0.22)

    def v_kick(_):
        return hits(song, S.kick(1.1, 0.7, 38, 0.4, 1.8), kick_beats, ch=1, fx=lambda x: S.reverb(x, 0.15, 1.6, 1200).mean(axis=0))

    def v_snare(_):
        b = song.buf(2)
        sn = S.snare(0.6, 150, 1.0, 61, 3800)
        for sec, kind in enumerate(TL_PLAN):
            if kind == 'still':
                continue
            for bar in range(8):
                S.place(b, sn, song.s(sec * 32 + bar * 4 + 3) if kind != 'wave' or bar < 4 else song.s(sec * 32 + bar * 4 + 1))
                if kind == 'wave' and bar >= 4:
                    S.place(b, sn, song.s(sec * 32 + bar * 4 + 3))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.45, 4.5, 4000))

    def v_tick(version):  # the clock: never stops; 8ths, 16ths in the wave (time compressing)
        b = song.buf(2)
        tk, tok = S.tick(0.08, 2600, 1), S.tick(0.08, 2100, 2)
        for sec, kind in enumerate(TL_PLAN):
            per = 1 if kind == 'still' else 4 if kind == 'wave' and version == 'base' else 2
            for k in range(32 * per):
                acc = 1.0 if k % per == 0 else 0.55
                S.place(b, S.stereo((tk if (k // per) % 2 == 0 else tok) * acc * 0.8, 0.35), song.s(sec * 32 + k / per))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.2, 2.0, 7000))

    def v_toms(_):  # timpani-like toms on every crest
        b = song.buf(2)
        tk = S.taiko(1.4, 44, 62)
        for sec, kind in enumerate(TL_PLAN):
            for bar in range(0, 8, 4 if kind != 'wave' else 1):
                S.place(b, S.stereo(tk, 0), song.s(sec * 32 + bar * 4))
                if kind in ('surge', 'wave'):
                    for k in range(6):
                        S.place(b, S.stereo(S.taiko(0.6, 70 + 4 * k, 63 + k) * (0.3 + 0.1 * k), (-1) ** k * .3), song.s(sec * 32 + bar * 4 - 1.5 + k / 4))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.4, 3.6, 3000))

    def v_pedal(_):  # the locked face: C# held for the whole song, breathing with the tide
        n = song.loop_n + song.tail_n
        t = np.arange(n) / SR
        tide = 0.75 + 0.25 * np.sin(2 * np.pi * t / (16 * B))
        x = (S.sine_osc(np.full(n, S.hz(25)), 0) + 0.5 * S.sine_osc(np.full(n, S.hz(37)), 0) + 0.12 * S.sine_osc(np.full(n, S.hz(49)), 0)) * tide * 0.6
        return T.finish(song, x.astype(np.float32), 1) * duck[: song.loop_n] ** 0.5

    def v_drive(version):  # 8th pulse on C# with an octave lift; the pull of the tide
        b = song.buf(1)
        for st in range(48 * 8):
            beat = st / 2
            kind = TL_PLAN[int(beat // 32)]
            if kind == 'still':
                continue
            oc = 12 if (version == 'lift' and st % 4 == 3) or st % 8 == 6 else 0
            S.place(b, T.bass_note(song, 37 + oc, 0.45, 0.95 if st % 2 else 0.8, st, 420, 1800, 2.6), song.s(beat))
        return T.finish(song, b, 1) * duck[: song.loop_n]

    def v_organ(_):
        b = song.buf(2)
        for i, ch in enumerate(chs):
            S.place(b, S.organ(ch['notes'], ch['len'] * B, 'full' if ch['kind'] in ('surge', 'wave') else 'principal', i, 0.4, 1.2), song.s(ch['beat']))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.55, 6.5, 5000)) * duck[: song.loop_n] ** 0.4

    def v_ostinato(version):  # organ flute 8ths: two-note rocking that climbs a step each bar of the 2-bar chord
        b = song.buf(2)
        for ch in chs:
            tones = sorted(ch['notes'])[-3:]
            for k in range(int(ch['len'] * 2)):
                hi = tones[(k // 4) % 3] + 12
                m = tones[0] + 12 if k % 2 == 0 else hi
                if version == 'climb' and k >= ch['len']:
                    m += 12
                S.place(b, S.organ([m], 0.45 * B, 'flute', k, 0.005, 0.2) * (1.0 if k % 2 else 0.75), song.s(ch['beat'] + k / 2))
        return T.finish(song, b, 2, lambda x: S.reverb(S.delay(x, B, 0.75, 0.3, 0.2), 0.35, 4.0, 6000)) * duck[: song.loop_n] ** 0.6

    def v_hook(version):  # organ principal with a horn underneath
        b = song.buf(2)
        place_events(song, b, tl_hook(version), lambda m, d, v, i: S.mix(S.organ([m], d, 'principal', i, 0.08, 0.5) * 1.6 * v, S.brass(m - 12, d, i, 0.6) * 0.35 * v))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.45, 5.0, 6000)) * duck[: song.loop_n] ** 0.4

    def v_horn(version):
        b = song.buf(1)
        for i, (bt, m, d, v) in enumerate(tl_horn(version)):
            S.place(b, S.brass(m, d * B, i, 0.7, 0.2) * v, song.s(bt))
        return T.finish(song, b, 1, lambda x: S.reverb(x, 0.35, 3.5, 3000).mean(axis=0))

    def v_heavy(_):  # full organ and low brass doubling the hook
        b = song.buf(2)
        ev = [(t, m, d, v) for t, m, d, v in tl_hook('base') if TL_PLAN[int(t // 32)] == 'surge' or int(t // 32) == 5]
        place_events(song, b, ev, lambda m, d, v, i: S.mix(S.organ([m - 12, m], d, 'full', 400 + i, 0.05, 0.4) * 1.4 * v, S.sat(S.brass(m - 24, d, i, 1.0), 2.2) * 0.5 * v))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.35, 4.0, 5000)) * duck[: song.loop_n] ** 0.6

    def v_chrono(_):
        b = song.buf(2)
        for ch in chs:
            S.place(b, S.organ([m + 24 for m in ch['notes'][-2:]], ch['len'] * B, 'flute', ch['c'], 2.0, 1.5) * 0.6, song.s(ch['beat']))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.7, 7.0, 6000))

    def v_waves(_):  # a swell every 4 bars that breaks on the downbeat; bigger in the surge and the wave
        b = song.buf(2)
        for sec, kind in enumerate(TL_PLAN):
            for half in (0, 1):
                start = sec * 32 + half * 16 - 12
                big = kind in ('surge', 'wave')
                S.place(b, S.swell(14 * B, 70 + sec * 2 + half, 12 / 14, 150, 9000 if big else 5000) * (1.0 if big else 0.6), song.s(max(0, start)))
                S.place(b, S.crash(3.6, 80 + sec) * (0.8 if big else 0.4), song.s(sec * 32 + half * 16))
        S.place(b, S.impact(3.0, 90), song.s(5 * 32))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.4, 4.5, 6000))

    RR = run_rules()
    L = song.layer
    L('kick', 'Kick', 'Deep kick in a pull-and-fall rhythm; four-on-the-floor as the wave arrives', 1, RR['pulse'], [('base', 0, 1, v_kick)], gainDb=1)
    L('snare', 'Snare', 'Huge snare on 4; doubles as the wave arrives', 2, RR['backbeat'], [('base', 0, 1, v_snare)], gainDb=-7)
    L('tick', 'Clock', 'The clock tick that never stops; 16ths in the wave, steady 8ths in the later take', 2, RR['time'], [('base', 0, 1, v_tick), ('steady', 300, 1, v_tick)], gainDb=-10)
    L('toms', 'Timpani', 'Toms on every crest, rolling in the surge and the wave; kill bursts lift them', 2, RR['perc'], [('base', 0, 1, v_toms)], gainDb=-7)
    L('pedal', 'Locked pedal', 'C# held for the whole song, breathing with the tide', 1, RR['bed'], [('base', 0, 1, v_pedal)], gainDb=-2)
    L('drive', 'Tide bass', '8th pulse on C#; octave lifts in the later take', 1, RR['drive'], [('base', 0, 1, v_drive), ('lift', 240, 1, v_drive)], gainDb=-7)
    L('organ', 'Organ', 'Pipe organ chords over the pedal; full stops in the surge and the wave', 2, RR['pad'], [('base', 0, 1, v_organ)], gainDb=-7)
    L('ostinato', 'Ostinato', 'Rocking organ-flute 8ths; climbs an octave in the later take', 2, RR['arp'], [('base', 0, 1, v_ostinato), ('climb', 150, 1, v_ostinato)], gainDb=-12)
    L('hook', 'Theme', 'Slow organ theme with a horn underneath; delayed-note take after 2:00', 2, RR['hook'], [('base', 0, 1, v_hook), ('vary', 120, 1, v_hook)], gainDb=-6)
    L('horn', 'Horn', 'Rising horn call between the theme phrases', 1, RR['answer'], [('base', 0, 1, v_horn), ('fall', 200, 1, v_horn)], pan=-.2, gainDb=-9, smoothing=.2)
    L('heavy', 'Full organ', 'Full organ and driven low brass doubling the theme', 2, RR['heavy'], [('base', 0, 1, v_heavy)], gainDb=-9, smoothing=.18)
    L('tension', 'Tension', 'G# pedal and an A rub; rises as health falls', 1, RR['tension'],
      [('base', 0, 1, lambda _: tension_layer(song, TL_PLAN, {k: 44 for k in TL_HARM}, (1, 0)))], gainDb=-9, smoothing=1.0)
    L('chrono', 'Chrono', 'High organ flutes held while aiming in slowed time', 2, RR['chrono'], [('base', 0, 1, v_chrono)], gainDb=-11, smoothing=.25)
    L('ovr', 'Overdrive', 'Low drone and clock ticks during OVR', 2, RR['ovr'], [('base', 0, 1, lambda _: ovr_layer(song, [37] * 6))], gainDb=-9, smoothing=.25)
    L('waves', 'Waves', 'A swell every 4 bars that breaks on the downbeat', 2, RR['fx'], [('base', 0, 1, v_waves)], gainDb=-8)
    song.hook_events = tl_hook
    song.answer_events = tl_horn
    return song


# ---------------------------------------------------------------- Redshift (original)
# 168 BPM drum and bass, F# minor. Everything receding at speed: two-step drums, reese, a hook that sprints up and
# lands short; the lift moves up a whole step (G# minor) like a shift in frequency.
RS_HARM = {
    'home': [(42, [57, 61, 66]), (38, [57, 62, 66]), (40, [56, 59, 64]), (37, [56, 61, 64])],
    'lift': [(44, [59, 63, 68]), (40, [59, 64, 68]), (42, [58, 61, 66]), (39, [58, 63, 66])],
    'tense': [(37, [56, 61, 68]), (37, [57, 62, 66]), (37, [56, 61, 65]), (37, [54, 57, 61])],
}
RS_HOOK = [
    [(0, 73, 2), (2, 76, 2), (4, 78, 3), (7, 81, 2), (9, 80, 2), (11, 78, 3), (14, 76, 2), (16, 78, 6)],
    [(0, 74, 2), (2, 78, 2), (4, 81, 3), (7, 83, 2), (9, 81, 2), (11, 78, 3), (14, 81, 2), (16, 85, 4), (20, 83, 2), (22, 81, 3), (25, 78, 3), (28, 76, 4)],
    [(0, 71, 2), (2, 76, 2), (4, 80, 3), (7, 83, 2), (9, 81, 2), (11, 80, 3), (14, 78, 2), (16, 76, 6)],
    [(0, 73, 2), (2, 76, 2), (4, 80, 3), (7, 85, 2), (9, 83, 2), (11, 80, 3), (14, 78, 2), (16, 76, 4), (20, 77, 2), (22, 78, 6)],
]


def rs_hook(kind, c, version):
    return RS_HOOK[c] if kind == 'home' else shifted(RS_HOOK[c], 2) if kind == 'lift' else []


def rs_answer(kind, c, version, hooked):
    m = [(24, 69, 1), (25, 71, 1), (26, 73, 2), (28, 66, 4)] if version == 'base' else [(24, 73, 1), (25, 76, 1), (26, 78, 2), (28, 73, 4)]
    k = 2 if kind == 'lift' else 0
    if hooked:
        return shifted(m, k) if c in (0, 2) else []
    return shifted(m, k - 12)


def redshift():
    return run_track(dict(id='redshift', title='Redshift', bpm=168, plan=['home', 'home', 'lift', 'lift', 'tense', 'home'], harm=RS_HARM,
                          hook=rs_hook, answer=rs_answer, hook_sections=[1, 2, 3, 5], heavy_sections={2, 3, 5},
                          dom={'home': 37, 'lift': 39, 'tense': 37}, rub=(1, 0), drums='twostep', palette='doppler',
                          kick=dict(punch=1.1, length=0.36, tone=45, click=0.85, drive=2.4),
                          basses=[('reese', 0), ('step', 150), ('roll', 420)],
                          arps=[('up', [0, 1, 2, 1], 4, 0), ('three', [0, 2, 1], 4, 280)],
                          scale_pcs={'home': [6, 8, 9, 11, 1, 2, 4, 5], 'lift': [8, 10, 11, 1, 3, 4, 6, 7]}))


# ---------------------------------------------------------------- Heliopause (original)
# 147 BPM trance anthem, G minor turning to B-flat major: the edge where the sun's wind stops and interstellar space
# begins. The lift reuses the hook cells in a new order over a major progression, so the same tune turns hopeful.
HP_HARM = {
    'home': [(43, [55, 58, 62]), (39, [55, 58, 63]), (34, [58, 62, 65]), (41, [57, 60, 65])],
    'lift': [(34, [58, 62, 65]), (41, [57, 60, 65]), (43, [55, 58, 62]), (39, [55, 58, 63])],
    'tense': [(38, [57, 62, 66]), (38, [55, 58, 63]), (38, [57, 62, 66]), (38, [55, 60, 63])],
}
HP_HOOK = [
    [(0, 74, 3), (3, 79, 3), (6, 81, 2), (8, 82, 4), (12, 81, 2), (14, 79, 2), (16, 77, 4), (20, 74, 2)],
    [(0, 75, 3), (3, 79, 3), (6, 82, 2), (8, 86, 4), (12, 84, 2), (14, 82, 2), (16, 79, 4), (20, 82, 2), (22, 84, 3), (25, 82, 3), (28, 79, 4)],
    [(0, 74, 3), (3, 77, 3), (6, 81, 2), (8, 82, 4), (12, 84, 2), (14, 79, 2), (16, 74, 4), (20, 72, 2)],
    [(0, 72, 3), (3, 77, 3), (6, 81, 2), (8, 84, 4), (12, 82, 2), (14, 81, 2), (16, 77, 4), (20, 81, 2), (22, 79, 3), (25, 78, 3), (28, 79, 4)],
]
HP_LIFT_ORDER = [2, 3, 0, 1]


def hp_hook(kind, c, version):
    return HP_HOOK[c] if kind == 'home' else HP_HOOK[HP_LIFT_ORDER[c]] if kind == 'lift' else []


def hp_answer(kind, c, version, hooked):
    m = [(24, 70, 1), (25, 72, 1), (26, 74, 2), (28, 67, 4)] if version == 'base' else [(24, 74, 1), (25, 72, 1), (26, 70, 2), (28, 74, 4)]
    if hooked:
        return m if (c in (0, 2) and kind == 'home') or (c in (0, 2) and kind == 'lift') else []
    return shifted(m, -12)


def heliopause():
    return run_track(dict(id='heliopause', title='Heliopause', bpm=147, plan=['home', 'home', 'lift', 'lift', 'tense', 'home'], harm=HP_HARM,
                          hook=hp_hook, answer=hp_answer, hook_sections=[1, 2, 3, 5], heavy_sections={2, 3, 5},
                          dom={'home': 38, 'lift': 41, 'tense': 38}, rub=(2, 0), drums='four', bright=1.2, palette='bell',
                          basses=[('roll', 0), ('step', 220), ('reese', 480)],
                          arps=[('up', [0, 1, 2, 3, 2, 1, 2, 3], 4, 0), ('three', [0, 2, 1], 4, 300)],
                          pad_cutoff={'lift': 2600}, scale_pcs={'home': [7, 9, 10, 0, 2, 3, 5, 6], 'lift': [10, 0, 2, 3, 5, 7, 9]}))


# ---------------------------------------------------------------- Null Grid (Geometry Wars: Retro Evolved-inspired, darker)
# 140 BPM (r2; r1 was 180, "like the game at 3x speed"), C minor. Techniques taken from the reference: a pedal bass that holds while chords move above it, fast square
# arpeggios, a hook of short bursts, and a deep breakdown ("void") that drops the drums. Darker than the reference:
# minor harmony with a flat-two shadow, filtered pads, no major brightness.
NG_HARM = {
    'grid': [(36, [60, 63, 67]), (36, [60, 63, 68]), (36, [58, 62, 65]), (36, [59, 62, 67])],
    'surge': [(41, [60, 65, 68]), (41, [61, 65, 68]), (41, [60, 63, 67]), (41, [60, 64, 67])],
    'void': [(36, [60, 63, 67]), (36, [61, 65, 68]), (36, [60, 63, 67]), (36, [59, 62, 67])],
}
NG_PEDAL = {'grid': 36, 'surge': 41, 'void': 36}
NG_HOOK = [
    [(0, 72, 1), (1, 75, 1), (2, 79, 2), (4, 84, 3), (8, 82, 2), (10, 79, 2), (12, 80, 4), (16, 79, 2), (18, 75, 2), (20, 77, 2)],
    [(0, 72, 1), (1, 75, 1), (2, 80, 2), (4, 84, 3), (8, 87, 2), (10, 84, 2), (12, 82, 4), (16, 80, 2), (18, 79, 2), (20, 77, 2), (22, 75, 2), (24, 74, 4), (28, 75, 4)],
    [(0, 70, 1), (1, 74, 1), (2, 77, 2), (4, 82, 3), (8, 80, 2), (10, 77, 2), (12, 79, 4), (16, 77, 2), (18, 74, 2), (20, 75, 2)],
    [(0, 71, 1), (1, 74, 1), (2, 79, 2), (4, 83, 3), (8, 86, 2), (10, 83, 2), (12, 79, 4), (16, 77, 2), (18, 74, 2), (20, 71, 2), (22, 73, 2), (24, 72, 8)],
]


def ng_hook(kind, c, version):
    return NG_HOOK[c] if kind == 'grid' else shifted(NG_HOOK[c], 5) if kind == 'surge' else []


def ng_answer(kind, c, version, hooked):
    m = [(24, 60, 1), (25, 63, 1), (26, 61, 2), (28, 60, 2)] if version == 'base' else [(24, 67, 1), (25, 68, 1), (26, 67, 2), (28, 63, 2)]
    k = 5 if kind == 'surge' else 0
    if hooked:
        return shifted(m, k + 12) if c in (0, 2) else []
    return shifted(m, k + 12)


def null_grid():
    return run_track(dict(id='null-grid', title='Null Grid', bpm=140, plan=['grid', 'grid', 'surge', 'surge', 'void', 'grid'], harm=NG_HARM,
                          hook=ng_hook, answer=ng_answer, hook_sections=[1, 2, 3, 5], heavy_sections={3, 5}, tense=('void',),
                          dom={'grid': 43, 'surge': 36, 'void': 43}, rub=(-6, 0), drums='four', lead='pulse', pedal=NG_PEDAL, palette='square',
                          kick=dict(punch=1.2, length=0.5, tone=43, click=0.6, drive=2.8),
                          basses=[('pedal', 0), ('roll', 200), ('reese', 460)],
                          arps=[('chip', [0, 1, 2, 3, 2, 1], 4, 0), ('chip2', [0, 2, 3, 1, 3, 2], 4, 300)],
                          pad_cutoff={'grid': 1300, 'surge': 1500, 'void': 900},
                          scale_pcs={'grid': [0, 2, 3, 5, 7, 8, 10, 11, 1], 'surge': [5, 7, 8, 10, 0, 1, 3, 4]}))


# ---------------------------------------------------------------- No More Beyond (start-screen theme)
# 84 BPM, 24 bars = 68.6 s. Not dynamic: three layers that simply loop. E with a raised fourth (Lydian wonder) that
# turns to a flat sixth (dread): what waits out there is beautiful and not on our side. The "beyond" motif reaches up a
# fifth and a major seventh and never resolves; a slow signal pulse ticks underneath like a distant beacon.
# r2 (Tyler: darker, a hint of vague threats waiting; softer stars): E minor with a flat-five shadow, a Cm7 turn and an
# unresolved minor-major seventh; a low swell every 8 bars; the motif reaches a ninth and falls back onto a dissonance.
NMB_PROG = [(40, [64, 67, 71, 78]), (40, [64, 67, 70, 74]), (36, [60, 64, 67, 71]), (36, [60, 63, 67, 70]),
            (45, [57, 60, 64, 71]), (47, [59, 62, 65, 69]), (40, [64, 66, 71, 76]), (40, [64, 67, 71, 75])]
NMB_MOTIF = [(0, 76, 4), (4, 83, 4), (8, 86, 8), (16, 84, 4), (20, 83, 12)]  # E5 B5 D6 ... C6 B5: reach, hang, fall back


def menu_theme():
    song = T.Song('no-more-beyond', 'No More Beyond', 84, 24, section_bars=8)
    B = song.beat
    chs = chords(['a', 'b', 'c'], {'a': NMB_PROG[:4] * 1, 'b': NMB_PROG[4:8], 'c': NMB_PROG[:4]}, 32)

    def v_bed(_):
        b = song.buf(2)
        for i, ch in enumerate(chs):
            n = song.s(ch['len'])
            x = S.choir(ch['notes'], ch['len'] * B, 'oh', seed=i, attack=1.5, release=2.0) * 0.8
            pad = T.pad_chord(song, [m - 12 for m in ch['notes'][:3]], ch['len'], seed=50 + i, cutoff=900)
            m = min(x.shape[1], pad.shape[1])
            x = x[:, :m] + pad[:, :m]
            S.place(b, x, song.s(ch['beat']))
            drone = S.mono_saw(ch['root'] - 12, n / SR + 1, seed=i, unison=4, detune=0.25)
            S.place(b, S.stereo(S.lp(drone, 160, 0.9) * S.adsr(len(drone), 1.0, 1, 1, 1.0) * 0.5), song.s(ch['beat']))
        for k in range(0, 96, 32):  # something vast moving far below: a low swell every 8 bars
            S.place(b, S.swell(14 * B, 120 + k, 0.7, 60, 500) * 0.5, song.s(k + 12))
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.55, 6.0, 5000))

    def v_motif(version):
        ev = []
        for k in range(3):
            base = k * 32
            cells = NMB_MOTIF if k != 1 else [(0, 76, 4), (4, 83, 4), (8, 84, 8), (16, 82, 4), (20, 83, 12)]
            ev += cells_to_events(cells, base, vel=0.9)
            ev += cells_to_events([(s, m - 12, l) for s, m, l in cells], base + 16, vel=0.45)  # echo an octave down
        b = line(song, ev, lambda s, m, d, v, seed: S.choir([m], d * s.beat, 'ah', seed, 0.25, 1.2) * 0.7 * v)
        return S.reverb(S.delay(b, B, 1.5, 0.5, 0.35), 0.5, 6.0, 7000)[:, : song.loop_n]

    def v_stars(_):
        b = song.buf(2)
        rng = np.random.default_rng(9)
        for k in range(24 * 4 * 2):  # sparse twinkles on chord tones, random placement in 8ths
            if rng.random() < 0.2:
                ch = chs[min(len(chs) - 1, int(k / 2 // 8))]
                m = int(rng.choice(ch['notes'])) + 12
                S.place(b, S.stereo(S.lp(T.pluck(song, m, 0.3, 0.2 * rng.random() + 0.1, k, 0.1), 2500), rng.uniform(-.8, .8)), song.s(k / 2))
        beacon = S.sine_osc(np.full(int(0.5 * SR), S.hz(88)), 0) * S.expdec(int(0.5 * SR), 0.12) * 0.25
        for k in range(0, 96, 8):  # distant signal every two bars
            S.place(b, S.stereo(beacon, 0.5 * (-1) ** (k // 8)), song.s(k))
        return T.finish(song, b, 2, lambda x: S.reverb(S.delay(x, B, 0.75, 0.55, 0.4), 0.6, 6.0, 9000))

    R = T.rules
    always = dict(pause=1, cards=1, chrono=1, emergence=1)
    song.layer('bed', 'Bed', 'Choir and dark pad over a deep drone', 2, R(modes=always), [('base', 0, 1, v_bed)], gainDb=-4)
    song.layer('motif', 'Motif', 'The "beyond" motif: reaches up a fifth and a seventh, echoes below, never resolves', 2, R(modes=always), [('base', 0, 1, v_motif)], gainDb=-8)
    song.layer('stars', 'Stars', 'Sparse, softened plucks and a distant beacon', 2, R(modes=always), [('base', 0, 1, v_stars)], gainDb=-16)
    return song


SONGS = {'core-collapse': core_collapse, 'kaleidoscope': kaleidoscope, 'tidal-lock': tidal_lock, 'redshift': redshift,
         'heliopause': heliopause, 'null-grid': null_grid, 'no-more-beyond': menu_theme}


def _lines(fn):
    def get():
        s = fn()
        out = {'hook': [e for e in s.hook_events('base')], 'hook-vary': s.hook_events('vary'), 'answer': s.answer_events('base')}
        try:
            out['answer-rise'] = s.answer_events('rise')
        except Exception:
            pass
        return out
    return get


ORIGINALITY = {k: _lines(v) for k, v in SONGS.items() if k != 'no-more-beyond'}
ORIGINALITY['no-more-beyond'] = lambda: {'motif': cells_to_events(NMB_MOTIF, 0) + cells_to_events(NMB_MOTIF, 32)}
