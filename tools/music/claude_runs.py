"""Claude's run tracks after Perihelion (generic builder in claude_song.run_track) and the start-screen theme.

All melodies, progressions and rhythms are original. Re-imaginings take only the concept and name from GPT's archived
songs (new melodies, Tyler Nov 2). The Geometry Wars-inspired track borrows techniques only (pedal-point bass under moving
chords, fast arpeggiated square leads, deep breakdowns), pulled darker; it is checked against that reference too.
"""
import numpy as np
import claude_synth as S
import claude_tracks as T
from claude_song import run_track, chords, cells_to_events, line, hits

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
                          dom={'home': 47, 'fall': 43, 'tense': 47}, rub=(1, 0), drums='four',
                          basses=[('roll', 0), ('step', 180), ('reese', 480)],
                          arps=[('up', [0, 1, 2, 1, 0, 2, 1, 2], 4, 0), ('three', [0, 2, 1], 4, 300)],
                          vary_cells=(1, 3), pad_cutoff={'fall': 1200}, scale_pcs={'home': [4, 6, 7, 9, 11, 0, 2], 'fall': [0, 2, 3, 5, 7, 8, 10]}))


# ---------------------------------------------------------------- Kaleidoscope (re-imagined)
# 144 BPM on G. Concept: the same shape seen through turning glass. The hook is written in scale degrees and rendered in
# each section's mode: Dorian (home), Lydian (bright lift), Phrygian (dark turn), so one melody changes colour.
MODES = {'dorian': [0, 2, 3, 5, 7, 9, 10], 'lydian': [0, 2, 4, 6, 7, 9, 11], 'phrygian': [0, 1, 3, 5, 7, 8, 10], 'tense': [0, 1, 3, 5, 7, 8, 10]}
K_HARM = {
    'dorian': [(43, [55, 58, 62]), (36, [60, 64, 67]), (43, [55, 58, 62]), (41, [57, 60, 65])],
    'lydian': [(43, [55, 59, 62]), (45, [57, 61, 64]), (47, [59, 62, 66]), (45, [57, 61, 64])],
    'phrygian': [(43, [55, 58, 62]), (44, [56, 60, 63]), (43, [55, 58, 62]), (41, [56, 60, 65])],
    'tense': [(38, [57, 62, 66]), (38, [55, 58, 63]), (38, [57, 62, 66]), (38, [55, 60, 63])],
}
K_DEG = [
    [(0, 0, 2), (2, 4, 3), (5, 7, 3), (8, 6, 2), (10, 4, 2), (12, 5, 4), (16, 4, 3), (19, 2, 3)],
    [(0, 2, 2), (2, 5, 3), (5, 9, 3), (8, 8, 2), (10, 7, 2), (12, 5, 4), (16, 7, 2), (18, 9, 2), (20, 11, 4), (24, 9, 2), (26, 7, 2), (28, 6, 4)],
    [(0, 0, 2), (2, 4, 3), (5, 7, 3), (8, 6, 2), (10, 4, 2), (12, 2, 4), (16, 4, 3), (19, 1, 3)],
    [(0, 4, 2), (2, 7, 3), (5, 11, 3), (8, 9, 2), (10, 7, 2), (12, 8, 4), (16, 7, 3), (19, 5, 2), (21, 6, 3), (24, 2, 2), (26, 4, 6)],
]


def deg(d, mode, base=67):
    sc = MODES[mode]
    return base + sc[d % 7] + 12 * (d // 7)


def k_hook(kind, c, version):
    return [(s, deg(d, kind), l) for s, d, l in K_DEG[c]] if kind != 'tense' else []


def k_answer(kind, c, version, hooked):
    motif = [(24, 7, 1), (25, 9, 1), (26, 11, 2), (29, 9, 1), (30, 7, 2)] if version == 'base' else [(24, 11, 1), (25, 9, 1), (26, 8, 2), (29, 9, 1), (30, 11, 2)]
    if hooked and c not in (0, 2):
        return []
    return [(s, deg(d, kind, 67 if hooked else 55), l) for s, d, l in motif]


def kaleidoscope():
    return run_track(dict(id='kaleidoscope', title='Kaleidoscope', bpm=144, plan=['dorian', 'dorian', 'lydian', 'phrygian', 'tense', 'dorian'], harm=K_HARM,
                          hook=k_hook, answer=k_answer, hook_sections=[1, 2, 3, 5], heavy_sections={2, 5},
                          dom={'dorian': 38, 'lydian': 38, 'phrygian': 38, 'tense': 38}, rub=(1, 0), drums='four',
                          basses=[('roll', 0), ('step', 200), ('reese', 500)],
                          arps=[('three', [0, 2, 1], 4, 0), ('wide', [0, 1, 2, 3, 2, 3, 1, 3], 4, 300)],
                          pad_cutoff={'lydian': 2600, 'phrygian': 1100}, rises=(2, 5),
                          scale_pcs={k: [(7 + p) % 12 for p in v] for k, v in MODES.items()}))


# ---------------------------------------------------------------- Tidal Lock (re-imagined; renamed from Tidal Dominion)
# 140 BPM, B minor. Concept: one face held to a giant forever; ebb and flood. Long swelling hook notes over a dotted
# "tide" bass; the flood sections rise a fifth (F# minor area) like a bulge pulled around the planet.
TL_HARM = {
    'ebb': [(47, [59, 62, 66]), (43, [55, 59, 62]), (38, [57, 62, 66]), (45, [57, 61, 64])],
    'flood': [(42, [61, 64, 69]), (38, [62, 66, 69]), (45, [61, 64, 69]), (40, [59, 64, 68])],
    'tense': [(42, [54, 61, 66]), (42, [55, 59, 62]), (42, [54, 58, 61]), (42, [55, 59, 64])],
}
TL_HOOK = [
    [(0, 74, 6), (6, 73, 2), (8, 71, 6), (14, 69, 2), (16, 66, 4), (20, 69, 2)],
    [(0, 74, 4), (4, 76, 2), (6, 78, 6), (12, 76, 2), (14, 74, 2), (16, 71, 6), (22, 74, 3), (25, 76, 3), (28, 74, 4)],
    [(0, 78, 6), (6, 76, 2), (8, 74, 6), (14, 73, 2), (16, 69, 4), (20, 73, 2)],
    [(0, 76, 4), (4, 78, 2), (6, 81, 6), (12, 79, 2), (14, 78, 2), (16, 76, 6), (22, 73, 3), (25, 74, 3), (28, 73, 4)],
]


def tl_hook(kind, c, version):
    return TL_HOOK[c] if kind == 'ebb' else shifted(TL_HOOK[c], -5) if kind == 'flood' else []


def tl_answer(kind, c, version, hooked):
    m = [(24, 66, 2), (26, 69, 1), (27, 71, 5)] if version == 'base' else [(24, 71, 2), (26, 69, 1), (27, 66, 5)]
    k = -5 if kind == 'flood' else 0
    if hooked:
        return shifted(m, k) if c in (0, 2) else []
    return shifted(m, k - 12 + (5 if kind == 'tense' else 0))


def tidal_lock():
    return run_track(dict(id='tidal-lock', title='Tidal Lock', bpm=140, plan=['ebb', 'ebb', 'flood', 'flood', 'tense', 'ebb'], harm=TL_HARM,
                          hook=tl_hook, answer=tl_answer, hook_sections=[1, 2, 3, 5], heavy_sections={3, 5},
                          dom={'ebb': 42, 'flood': 37, 'tense': 42}, rub=(1, 0), drums='four',
                          basses=[('tide', 0), ('roll', 200), ('reese', 450)],
                          arps=[('up', [0, 1, 2, 3, 2, 1], 4, 0), ('three', [0, 2, 1], 4, 320)],
                          pad='choir', bright=0.8,
                          scale_pcs={'ebb': [11, 1, 2, 4, 6, 7, 9], 'flood': [6, 8, 9, 11, 1, 2, 4]}))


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
                          dom={'home': 37, 'lift': 39, 'tense': 37}, rub=(1, 0), drums='twostep',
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
                          dom={'home': 38, 'lift': 41, 'tense': 38}, rub=(2, 0), drums='four', bright=1.2,
                          basses=[('roll', 0), ('step', 220), ('reese', 480)],
                          arps=[('up', [0, 1, 2, 3, 2, 1, 2, 3], 4, 0), ('three', [0, 2, 1], 4, 300)],
                          pad_cutoff={'lift': 2600}, scale_pcs={'home': [7, 9, 10, 0, 2, 3, 5, 6], 'lift': [10, 0, 2, 3, 5, 7, 9]}))


# ---------------------------------------------------------------- Null Grid (Geometry Wars: Retro Evolved-inspired, darker)
# 180 BPM, C minor. Techniques taken from the reference: a pedal bass that holds while chords move above it, fast square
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
    return run_track(dict(id='null-grid', title='Null Grid', bpm=180, plan=['grid', 'grid', 'surge', 'surge', 'void', 'grid'], harm=NG_HARM,
                          hook=ng_hook, answer=ng_answer, hook_sections=[1, 2, 3, 5], heavy_sections={3, 5}, tense=('void',),
                          dom={'grid': 43, 'surge': 36, 'void': 43}, rub=(-6, 0), drums='four', lead='pulse', pedal=NG_PEDAL,
                          kick=dict(punch=0.9, length=0.32, tone=50, click=0.9, drive=2.6),
                          basses=[('pedal', 0), ('roll', 200), ('reese', 460)],
                          arps=[('chip', [0, 1, 2, 3, 2, 1], 4, 0), ('chip2', [0, 2, 3, 1, 3, 2], 4, 300)],
                          pad_cutoff={'grid': 1300, 'surge': 1500, 'void': 900},
                          scale_pcs={'grid': [0, 2, 3, 5, 7, 8, 10, 11, 1], 'surge': [5, 7, 8, 10, 0, 1, 3, 4]}))


# ---------------------------------------------------------------- No More Beyond (start-screen theme)
# 84 BPM, 24 bars = 68.6 s. Not dynamic: three layers that simply loop. E with a raised fourth (Lydian wonder) that
# turns to a flat sixth (dread): what waits out there is beautiful and not on our side. The "beyond" motif reaches up a
# fifth and a major seventh and never resolves; a slow signal pulse ticks underneath like a distant beacon.
NMB_PROG = [(40, [64, 68, 71, 75, 78]), (40, [64, 68, 70, 75]), (36, [60, 64, 67, 71]), (36, [60, 63, 67, 70]),
            (45, [57, 60, 64, 71]), (47, [59, 63, 66, 69]), (40, [64, 66, 71, 76]), (40, [64, 68, 71, 75])]
NMB_MOTIF = [(0, 76, 4), (4, 83, 4), (8, 87, 8), (16, 85, 4), (20, 83, 12)]  # E5 B5 D#6 ... C#6 B5: reach, hang, fall back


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
        return T.finish(song, b, 2, lambda x: S.reverb(x, 0.55, 6.0, 5000))

    def v_motif(version):
        ev = []
        for k in range(3):
            base = k * 32
            cells = NMB_MOTIF if k != 1 else [(0, 76, 4), (4, 83, 4), (8, 86, 8), (16, 84, 4), (20, 83, 12)]
            ev += cells_to_events(cells, base, vel=0.9)
            ev += cells_to_events([(s, m - 12, l) for s, m, l in cells], base + 16, vel=0.45)  # echo an octave down
        b = line(song, ev, lambda s, m, d, v, seed: S.choir([m], d * s.beat, 'ah', seed, 0.25, 1.2) * 0.7 * v)
        return S.reverb(S.delay(b, B, 1.5, 0.5, 0.35), 0.5, 6.0, 7000)[:, : song.loop_n]

    def v_stars(_):
        b = song.buf(2)
        rng = np.random.default_rng(9)
        for k in range(24 * 4 * 2):  # sparse twinkles on chord tones, random placement in 8ths
            if rng.random() < 0.35:
                ch = chs[min(len(chs) - 1, int(k / 2 // 8))]
                m = int(rng.choice(ch['notes'])) + 24
                S.place(b, S.stereo(T.pluck(song, m, 0.3, 0.3 * rng.random() + 0.15, k, 0.1), rng.uniform(-.8, .8)), song.s(k / 2))
        beacon = S.sine_osc(np.full(int(0.5 * SR), S.hz(88)), 0) * S.expdec(int(0.5 * SR), 0.12) * 0.25
        for k in range(0, 96, 8):  # distant signal every two bars
            S.place(b, S.stereo(beacon, 0.5 * (-1) ** (k // 8)), song.s(k))
        return T.finish(song, b, 2, lambda x: S.reverb(S.delay(x, B, 0.75, 0.55, 0.4), 0.6, 6.0, 9000))

    R = T.rules
    always = dict(pause=1, cards=1, chrono=1, emergence=1)
    song.layer('bed', 'Bed', 'Choir and dark pad over a deep drone', 2, R(modes=always), [('base', 0, 1, v_bed)], gainDb=-4)
    song.layer('motif', 'Motif', 'The "beyond" motif: reaches up a fifth and a seventh, echoes below, never resolves', 2, R(modes=always), [('base', 0, 1, v_motif)], gainDb=-8)
    song.layer('stars', 'Stars', 'Sparse high plucks and a distant beacon', 2, R(modes=always), [('base', 0, 1, v_stars)], gainDb=-12)
    return song


SONGS = {'core-collapse': core_collapse, 'kaleidoscope': kaleidoscope, 'tidal-lock': tidal_lock, 'redshift': redshift,
         'heliopause': heliopause, 'null-grid': null_grid, 'no-more-beyond': menu_theme}


def _lines(fn):
    def get():
        s = fn()
        return {'hook': [e for e in s.hook_events('base')], 'hook-vary': s.hook_events('vary'), 'answer': s.answer_events('base'), 'answer-rise': s.answer_events('rise')}
    return get


ORIGINALITY = {k: _lines(v) for k, v in SONGS.items() if k != 'no-more-beyond'}
ORIGINALITY['no-more-beyond'] = lambda: {'motif': cells_to_events(NMB_MOTIF, 0) + cells_to_events(NMB_MOTIF, 32)}
