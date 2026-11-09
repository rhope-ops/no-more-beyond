"""Three run tracks made with the pro sound tools (claude-pro1 drafts, Nov 9): Corona, Ecliptic, Zenith.

  python3 tools/music/claude_pro.py corona|ecliptic|zenith [--only LAYER] [--no-encode]

Brief (Tyler, Nov 9): synthwave identity with a hint of drum and bass, like the Nov 8 tracks he liked (Syzygy,
Quasar r3, Barycenter r2, Roche Limit's Break and Build). Less is more: one sound and one job per layer; the hook
and its answer take turns and never sound together; no busy bass under the hook (round low notes only). One track
(Corona) carries the haunting held choir of Roche Limit's Break.

Structure, kick grid and game rules come from claude_fusion.fusion_track; this file swaps the sound sources:
  - drums: CC0 one-shots (pro_kit), bus compression, zita room;
  - hook and pad: 2-3 candidate sounds each as takes, RMS-matched (pin a take in the Music Studio to compare):
    our own synth voices (supersaw, synth brass, massed choir) and recorded string sections (pro_sampler, VSCO-2 CE);
  - answer: one sound per track (recorded grand piano, FM pluck or dark saw), below the hook, only in its gaps;
  - Surge XT factory patches only as quiet texture (Corona's Break air), never lead or pad.
Every time effect runs through claude_pro.loopfx, so the loop seam keeps its tail.
Theme data has no audio imports, so tools/music/originality.py can read it without the pro toolchain.
"""
import numpy as np
import claude_synth as S
import claude_tracks as T
import claude_fusion as F
from claude_song import cells_to_events

SR = S.SR

# ---------------------------------------------------------------- Corona (choir): B minor, 168 BPM
# The light that shows only when the sun is covered. Break (held high choir, strings, no drums) -> Build (snare roll)
# -> drop, twice; the second Break runs over half-time drums so the song does not repeat Roche Limit's frame.
# Home Bm G Em F# (i VI iv V): the F# major chord pulls back into B minor at every 8 bars and at the loop seam.
# Break Gmaj7 D/F# Em9 F#: the bass walks G F# E, then F# again (the same V).
CO_HARM = {
    'home': [(35, [59, 62, 66]), (43, [59, 62, 67]), (40, [59, 64, 67]), (42, [58, 61, 66])],
    'break': [(43, [55, 59, 62, 66]), (42, [57, 62, 66]), (40, [55, 59, 62, 66]), (42, [58, 61, 66])],
}
CO_THEME = [  # long sung notes; cells 0 and 2 leave steps 24-31 open for the piano answer
    [(0, 78, 8), (8, 83, 8), (16, 81, 4), (20, 78, 4)],
    [(0, 79, 6), (6, 81, 2), (8, 83, 12), (20, 86, 4), (24, 83, 8)],
    [(0, 76, 8), (8, 79, 8), (16, 78, 4), (20, 74, 4)],
    [(0, 78, 8), (8, 82, 8), (16, 85, 8), (24, 82, 4), (28, 78, 4)],
]
CO_ANSWER = {0: [(24, 74, 2), (26, 73, 2), (28, 71, 4)], 2: [(24, 67, 2), (26, 66, 2), (28, 64, 4)]}

# ---------------------------------------------------------------- Ecliptic: G-sharp minor, 175 BPM
# Two bodies on one path: the hook falls, then leaps a sixth; a low pluck answers in its gaps. Home is the falling
# Andalusian walk G#m F# E D# (i VII VI V); the lift plays the first three chords a minor third up (Bm A G) and
# keeps the home V (D#), so it falls straight back into G# minor.
EC_HARM = {
    'home': [(44, [63, 68, 71]), (42, [61, 66, 70]), (40, [59, 64, 68]), (39, [58, 63, 67])],
    'lift': [(35, [62, 66, 71]), (45, [61, 64, 69]), (43, [62, 67, 71]), (39, [58, 63, 67])],
}
EC_THEME = [
    [(0, 80, 6), (6, 78, 2), (8, 75, 8), (16, 83, 4), (20, 82, 4)],
    [(0, 82, 6), (6, 80, 2), (8, 78, 8), (16, 85, 6), (22, 83, 2), (24, 82, 8)],
    [(0, 80, 6), (6, 78, 2), (8, 76, 8), (16, 83, 4), (20, 80, 4)],
    [(0, 79, 6), (6, 82, 2), (8, 87, 8), (16, 85, 4), (20, 82, 4), (24, 79, 4), (28, 75, 4)],
]
EC_ANSWER = {0: [(24, 63, 2), (26, 66, 2), (28, 68, 4)], 2: [(24, 59, 2), (26, 63, 2), (28, 64, 4)]}

# ---------------------------------------------------------------- Zenith: E-flat minor, 160 BPM
# The highest point: each cell climbs in a dotted 3-3-4 figure to a held peak, then steps down. Home Ebm Cb Gb Bb
# (i VI III V); the low sections walk the bass down Eb Db Cb Bb under held chords (no hook; the answer leads).
ZE_HARM = {
    'home': [(39, [58, 63, 66]), (35, [59, 63, 66]), (42, [58, 61, 66]), (34, [58, 62, 65])],
    'low': [(39, [58, 63, 66]), (37, [58, 63, 66]), (35, [59, 63, 66]), (34, [58, 62, 65])],
}
ZE_THEME = [
    [(0, 75, 3), (3, 77, 3), (6, 78, 4), (10, 82, 8), (18, 80, 2), (20, 78, 4)],
    [(0, 75, 3), (3, 78, 3), (6, 80, 4), (10, 83, 8), (18, 82, 2), (20, 80, 4), (24, 75, 8)],
    [(0, 73, 3), (3, 75, 3), (6, 78, 4), (10, 85, 8), (18, 82, 2), (20, 78, 4)],
    [(0, 74, 3), (3, 77, 3), (6, 82, 4), (10, 86, 10), (20, 82, 4), (24, 77, 4), (28, 74, 4)],
]
ZE_ANSWER = {0: [(24, 63, 2), (26, 61, 2), (28, 58, 4)], 2: [(24, 61, 2), (26, 58, 2), (28, 54, 4)]}


def _theme(table, kinds, lift=None):
    def f(kind, c, version):
        if kind in kinds:
            return table[c]
        if lift and kind == lift[0]:
            return F.sh(table[c], lift[1]) if c < 3 else table[c]
        return []
    return f


def _answer(table, lift=None):
    def f(kind, c, notes, hooked):
        if lift and kind == lift[0]:  # moves with the hook in the lift
            return F.sh(table.get(c, []), lift[1])
        return table.get(c, [])
    return f


SPECS = {
    'corona': dict(
        id='corona', trim=0.8, title='Corona', bpm=168, plan=['break', 'break', 'home', 'home', 'break', 'break', 'home', 'home'], harm=CO_HARM,
        drums=['none', 'build', 'roll', 'dnb', 'half', 'build', 'roll', 'dnb'], theme=_theme(CO_THEME, {'home'}), theme_sections=[2, 3, 6, 7],
        answer=_answer(CO_ANSWER), answer_in_silence=True, voice_sections={0, 1, 4, 5}, low=31, dom={'home': 42, 'break': 42},
        bass=[('deep', 0)], arp=[('up', [0, 1, 2, 3, 2, 1], 4, 12, 'pluck', 0)], arp_gain=-16,
        hooks=['choir', 'strings', 'brass'], pads=['strings', 'brass'], answer_voice='piano', kick='kick-deep', braam=True,
        syllables=['ah', 'oh', 'ah', 'eh', 'oh', 'oo'], scale_pcs={'home': [11, 1, 2, 4, 6, 7, 9, 10]}),
    'ecliptic': dict(
        id='ecliptic', trim=1.1, title='Ecliptic', bpm=175, plan=['home', 'home', 'home', 'home', 'home', 'home', 'lift', 'home'], harm=EC_HARM,
        drums=['half', 'dnb', 'roll', 'dnb', 'none', 'build', 'roll', 'dnb'], theme=_theme(EC_THEME, {'home'}, ('lift', 3)), theme_sections=[1, 2, 3, 6, 7],
        answer=_answer(EC_ANSWER, ('lift', 3)), dom={'home': 39, 'lift': 39},
        bass=[('analog', 0)], arp=[('up', [0, 1, 2, 1], 4, 12, 'fm', 0)], arp_gain=-16,
        hooks=['supersaw', 'brass', 'strings'], pads=['brass', 'strings', 'gate'], answer_voice='fm', kick='kick-snappy'),
    'zenith': dict(
        id='zenith', trim=1.0, title='Zenith', bpm=160, plan=['home', 'home', 'home', 'home', 'low', 'low', 'home', 'home'], harm=ZE_HARM,
        drums=['half', 'roll', 'dnb', 'roll', 'half', 'build', 'dnb', 'roll'], theme=_theme(ZE_THEME, {'home'}), theme_sections=[1, 2, 3, 6, 7],
        answer=_answer(ZE_ANSWER), dom={'home': 34, 'low': 34}, low=31,
        bass=[('deep', 0)], arp=[('up', [0, 2, 1, 2], 4, 12, 'pluck', 0)], arp_gain=-16,
        hooks=['brass', 'supersaw', 'strings'], pads=['strings', 'brass'], answer_voice='darksaw', kick='kick-synth', braam=True),
}
NOTES = {
    'corona': 'Draft (claude-pro1). 168 BPM, B minor. Break (held high choir, strings, no drums) -> Build (snare roll) -> drop, twice; '
              'the second Break runs over half-time drums. Hook takes: choir / strings / brass. Pad takes: strings / brass. Answer: recorded grand piano.',
    'ecliptic': 'Draft (claude-pro1). 175 BPM, G-sharp minor, falling bass G#m F# E D#; lift a minor third up that falls back home. '
                'Hook takes: supersaw / brass / strings. Pad takes: brass / strings / gate. Answer: soft FM pluck below the hook.',
    'zenith': 'Draft (claude-pro1). 160 BPM, E-flat minor; each hook cell climbs to a held peak. Low sections walk the bass down with no hook. '
              'Hook takes: brass / supersaw / strings. Pad takes: strings / brass. Answer: low dark saw.',
}


def theme_events(name):
    """(beat, midi, dur_beats, vel) of the hook over the whole loop, as the lead layer plays it."""
    sp = SPECS[name]
    ev = []
    for sec, kind in enumerate(sp['plan']):
        if sec in sp['theme_sections']:
            for c in range(4):
                ev += cells_to_events(sp['theme'](kind, c, 'base') or [], sec * 32 + c * 8)
    return ev


def answer_events(name):
    sp = SPECS[name]
    ev = []
    for sec, kind in enumerate(sp['plan']):
        if sp['drums'][sec] == 'none' and not sp.get('answer_in_silence'):
            continue
        for c in range(4):
            notes = sp['harm'][kind][c][1]
            ev += cells_to_events(sp['answer'](kind, c, notes, sec in sp['theme_sections']) or [], sec * 32 + c * 8, vel=0.85)
    return ev


def overlaps(name):
    """Hook and answer notes that sound at the same time (must be empty: they take turns)."""
    hk, an = theme_events(name), answer_events(name)
    return [(a, h) for a in an for h in hk if a[0] < h[0] + h[2] - 1e-6 and h[0] < a[0] + a[2] - 1e-6]


ORIGINALITY = {k: (lambda k=k: {'theme': theme_events(k), 'answer': answer_events(k)}) for k in SPECS}


# ================================================================= rendering (needs tools/music/setup_pro.sh)
def build_song(name):
    import pro_kit as kit, pro_fx as fx, pro_sampler as PS
    from claude_pro import loopfx, loopbus, rms_to
    sp = dict(SPECS[name])
    hooks, pads, av, kick_key = sp.pop('hooks'), sp.pop('pads'), sp.pop('answer_voice'), sp.pop('kick')
    voice_secs = sp.pop('voice_sections', None)
    sp.pop('answer_in_silence', None)
    sp.update(lead='brass', chords='brass', heavy=None)
    if voice_secs:
        sp['voice'] = lambda s, c, m, v: None  # placeholder; replaced below
    song = F.fusion_track(sp)
    B = song.beat
    plan, modes = sp['plan'], sp['drums']
    from claude_song import chords as mk_chords
    chs = mk_chords(plan, sp['harm'])
    nsec = len(plan)
    orig = {L['id']: L['versions'] for L in song.layers}

    # kick grid (the same rule as fusion_track) for the sidechain duck
    kick_beats = []
    for sec in range(nsec):
        md = modes[sec]
        for bar in range(8):
            b0 = sec * 32 + bar * 4
            if md == 'none':
                continue
            if md == 'build':
                if bar < 4 or bar % 2 == 0:
                    kick_beats.append(b0)
                continue
            steps = list(F.KICK['dnb' if md == 'roll' and bar % 2 == 0 else md])
            if md in ('dnb', 'roll') and bar % 4 == 3:
                steps = [0, 7, 10]
            if bar == 7 and md in ('dnb', 'roll') and sec + 1 < nsec and modes[sec + 1] in ('dnb', 'roll'):
                steps = [0, 10]
            kick_beats += [b0 + s / 4 for s in steps]
    ks = [song.s(b) for b in kick_beats]
    D = S.duck(song.loop_n + song.tail_n, ks, 0.55, release=0.13)[: song.loop_n]
    drop = lambda md: md in ('dnb', 'roll')

    def mono(k, g=1.0, pan=0.0):
        return S.stereo(kit.get(k).mean(0) * g, pan)

    # ---------------------------------------------------------------- drums (CC0 one-shots)
    def v_kick(_):
        b = song.buf(1)
        k = kit.get(kick_key).mean(0)
        for bt in kick_beats:
            S.place(b, k, song.s(bt))
        return rms_to(loopbus(T.finish(song, b, 1), hp=28, comp=(-14, 3, 8, 90)))

    def v_snare(_):
        b = song.buf(2)
        sn, cl = kit.get('snare-sdb'), kit.get('clap-synth') * 0.5
        roll = kit.get('snare-x0x')
        for sec in range(nsec):
            md = modes[sec]
            for bar in range(8):
                b0 = sec * 32 + bar * 4
                for st in F.SNARE.get(md, []):
                    S.place(b, sn, song.s(b0 + st / 4)); S.place(b, cl, song.s(b0 + st / 4))
            if md == 'build':  # 8ths, then 16ths, then 32nds in the last bar, rising in level and pitch
                for st in range(64):
                    if st < 32 and st % 2:
                        continue
                    lvl = 0.18 + 0.82 * (st / 63) ** 1.4
                    S.place(b, S.stereo(kit.pitched('snare-x0x', 5 * st / 63).mean(0) * lvl, 0.1 * (-1) ** st), song.s(sec * 32 + 16 + st / 4))
                for st in range(8):
                    S.place(b, S.stereo(roll.mean(0) * (0.55 + st / 14), -0.1), song.s(sec * 32 + 31 + st / 8))
            if md in ('dnb', 'roll', 'half') and drop(modes[(sec + 1) % nsec]):  # fill into the next drop
                for k, st in enumerate((10, 11, 13, 14, 15)):
                    S.place(b, S.stereo(sn.mean(0) * (0.5 + 0.1 * k), -0.2 + 0.1 * k), song.s(sec * 32 + 28 + st / 4))
        b = loopbus(T.finish(song, b, 2), hp=150, comp=(-16, 3, 3, 120))
        return loopfx(b, lambda x: fx.zita(x, 0.2, 1.4, 6500, 12, 300))

    def v_break(_):
        b = song.buf(2)
        gh = fx.bus(kit.get('snare-acoustic').mean(0), lp=4500)  # one-shot, not a loop
        pat = [(2, .35), (5, .3), (7, .5), (9, .3), (13, .35), (15, .45)]
        for sec in range(nsec):
            if not drop(modes[sec]):
                continue
            for bar in range(8):
                for st, v in pat:
                    S.place(b, S.stereo(gh * v, 0.35 * np.sin(st * 1.3)), song.s(sec * 32 + bar * 4 + st / 4))
        b = loopbus(T.finish(song, b, 2), hp=140, comp=(-18, 4, 2, 80), sat=3)
        return loopfx(b, lambda x: fx.zita(x, 0.14, 1.0, 7000, 10, 400))

    def v_hats(version):
        b = song.buf(2)
        ch, oh, ride = kit.get('hat-closed').mean(0), kit.get('hat-open').mean(0), kit.get('ride').mean(0)
        for sec in range(nsec):
            md = modes[sec]
            for bar in range(8):
                b0 = sec * 32 + bar * 4
                for st in range(16):
                    t = b0 + st / 4
                    if drop(md):
                        if st % 4 == 2:
                            S.place(b, S.stereo(oh * 0.5 if st == 14 else ch * 0.75, 0.2), song.s(t))
                        elif st % 2 == 1:
                            S.place(b, S.stereo(ch * (0.3 + 0.12 * (st % 4 == 3)), -0.3), song.s(t))
                        if version == 'ride' and st % 4 == 0:
                            S.place(b, S.stereo(ride * 0.28, 0.45), song.s(t))
                    elif md == 'half':
                        S.place(b, S.stereo(ch * (0.55 if st % 4 == 2 else 0.3 if st % 2 else 0.2), -0.15 + 0.3 * (st % 2)), song.s(t))
                    elif md == 'build' and bar >= 4:
                        S.place(b, S.stereo(ch * (0.15 + 0.45 * (bar - 4 + st / 16) / 4), 0.2 * (-1) ** st), song.s(t))
        b = loopbus(T.finish(song, b, 2), hp=450, comp=(-18, 2, 2, 60))
        return loopfx(b, lambda x: fx.zita(x, 0.1, 0.9, 9000, 8, 2000))

    def v_fx(_):
        b = song.buf(2)
        cr = kit.get('crash-big') * 0.8
        for sec in range(nsec):
            md, prev, nxt = modes[sec], modes[sec - 1], modes[(sec + 1) % nsec]
            if drop(md) and not drop(prev):
                S.place(b, cr, song.s(sec * 32))
                S.place(b, S.impact(), song.s(sec * 32))
                if sp.get('braam'):
                    S.place(b, F.braam(sp['harm'][plan[sec]][0][0] % 12 + 36, 3.0, sec) * 0.7, song.s(sec * 32))
            if drop(nxt) and not drop(md):
                S.place(b, F.shepard(8 * B, 70 + sec) * 0.7 if sp.get('braam') else S.riser(8 * B, 70 + sec, 250, 10000), song.s(sec * 32 + 24))
            if md in ('none', 'half', 'build') and drop(prev):
                S.place(b, S.downlifter(), song.s(sec * 32))
            if drop(md) and sec % 2:
                S.place(b, kit.get('crash') * 0.5, song.s(sec * 32 + 16))
        return loopfx(T.finish(song, b, 2), lambda x: fx.zita(x, 0.25, 2.6, 6000, 20, 300))

    # ---------------------------------------------------------------- hook: candidate sounds, same notes
    ev = theme_events(name)
    pcs = set(sp.get('scale_pcs', {}).get('home', []))
    chord_at = lambda t: next(c for c in chs if c['beat'] <= t + 1e-6 < c['beat'] + c['len'])
    sylls = sp.get('syllables', ['ah', 'oh', 'ah', 'eh'])

    def hook_dry(take):
        b = song.buf(2)
        if take == 'choir':  # the full choir: melody, a chord tone below, the men an octave down
            for i, (t, m, d, v) in enumerate(ev):
                con, vw = F.syllable(sylls[i % len(sylls)])
                h = F.chord_third(m, chord_at(t)['notes'])
                top, a = F.singers(m, d * B, vw, i, 6, 0.06, 0.5, con)
                mid, _ = F.singers(h, d * B, vw, i + 500, 5, 0.06, 0.5, con)
                low, _ = F.singers(m - 12, d * B, vw, i + 900, 6, 0.06, 0.5, con)
                n = max(x.shape[1] for x in (top, mid, low))
                out = np.zeros((2, n), np.float32)
                for x, g in ((top, 1.0), (mid, 0.55), (low, 0.75)):
                    out[:, : x.shape[1]] += x * g
                S.place(b, out * v * 0.8, song.s(t) - a)
        elif take == 'strings':  # recorded violin section, violas an octave under (VSCO-2 CE, CC0)
            vn, va = PS.bank('violins'), PS.bank('violas')
            for t, m, d, v in ev:
                S.place(b, S.stereo(vn.note(m, d * B, 0.5).mean(0) * v, 0.15), song.s(t) - int(0.03 * SR))
                S.place(b, S.stereo(va.note(m - 12, d * B, 0.5).mean(0) * v * 0.45, -0.2), song.s(t) - int(0.03 * SR))
        elif take == 'brass':
            for i, (t, m, d, v) in enumerate(ev):
                S.place(b, F.synth_brass(m, d * B, v, i), song.s(t))
        elif take == 'supersaw':
            for i, (t, m, d, v) in enumerate(ev):
                S.place(b, T.lead_note(song, m, d, v, i, 0.7), song.s(t))
        return T.finish(song, b, 2)

    def v_lead(take):
        x = loopbus(hook_dry(take), hp=200, comp=(-20, 3, 8, 140))
        if take == 'choir':
            x = loopfx(x, lambda y: fx.zita(y, 0.45, 4.2, 6000, 25, 300))
        else:
            x = loopfx(x, lambda y: fx.zita(S.delay(y, B, 0.75, 0.28, 0.18), 0.28, 2.8, 6500, 20, 400))
        return rms_to(x) * D ** 0.4

    # ---------------------------------------------------------------- pad: candidate sounds, same chords
    def v_pad(take):
        b = song.buf(2)
        if take == 'strings':
            vc, va, vn = PS.bank('cellos'), PS.bank('violas'), PS.bank('violins')
            for ch in chs:
                d = ch['len'] * B
                S.place(b, S.stereo(vc.note(ch['root'] + 12 if ch['root'] + 12 >= 43 else ch['root'] + 24, d, 1.2).mean(0) * 0.8, -0.3), song.s(ch['beat']))
                for k, m in enumerate(ch['notes'][:3]):
                    S.place(b, S.stereo(va.note(m, d, 1.2).mean(0) * 0.5, -0.1 + 0.15 * k), song.s(ch['beat']))
                S.place(b, S.stereo(vn.note(ch['notes'][-1] + 12, d, 1.2).mean(0) * 0.25, 0.35), song.s(ch['beat']))
            x = loopbus(T.finish(song, b, 2), hp=70, lp=7500)
        elif take == 'gate':  # trance gate: 16th chop with a 3-step accent cycle (synthwave)
            for i, ch in enumerate(chs):
                y = F.brass_pad(ch['notes'], ch['len'] * B, 1.0, i, 2600)
                t = np.arange(y.shape[1]) / SR
                st, ph = (t / (B / 4)).astype(int), (t / (B / 4)) % 1
                g = np.where(ph < 0.5, np.where(st % 3 == 0, 1.0, 0.6), 0.08).astype(np.float32)
                S.place(b, y * S.lp(g, 150), song.s(ch['beat']))
            x = loopbus(T.finish(song, b, 2), hp=150, lp=9000)
        else:  # our synthwave brass pad
            for i, ch in enumerate(chs):
                S.place(b, F.brass_pad(ch['notes'], ch['len'] * B, 1.0, i, 1600), song.s(ch['beat']))
            x = loopbus(T.finish(song, b, 2), hp=120, lp=9000)
        x = loopfx(x, lambda y: fx.zita(y, 0.3, 3.2, 5000, 25, 300))
        return rms_to(x) * D

    # ---------------------------------------------------------------- answer: one sound, below the hook, in its gaps
    aev = answer_events(name)

    def v_answer(_):
        b = song.buf(2)
        if av == 'piano':
            pn = PS.bank('piano')
            for i, (t, m, d, v) in enumerate(aev):
                S.place(b, S.stereo(pn.note(m, d * B, 1.2).mean(0) * v, 0.2 * (-1) ** i), song.s(t))
        for i, (t, m, d, v) in enumerate(aev if av != 'piano' else []):
            x = S.stereo(F._fm_pluck(m, d * B + 0.25, v, i), 0.3 * (-1) ** i) if av == 'fm' else F.darksaw(m, d * B, v, i, cut=1000, env=2600)
            S.place(b, x, song.s(t))
        x = loopbus(T.finish(song, b, 2), hp=90 if av == 'darksaw' else 140, comp=(-20, 2.5, 6, 120))
        x = loopfx(x, lambda y: fx.zita(S.delay(y, B, 0.75, 0.3, 0.2), 0.3, 2.8, 6000, 20, 300))
        return rms_to(x) * D ** 0.5

    def v_bass(version):  # fusion's round bass, through a bus (one round note per kick or per chord)
        fn = orig['bass'][0][3]
        return rms_to(loopbus(fn(version), hp=30, lp=2500, comp=(-18, 3, 10, 90)))

    # ---------------------------------------------------------------- Corona's Break voices: held high choir + Surge air
    def v_voice(_):
        b = song.buf(2)
        for i, ch in enumerate(chs):
            if ch['sec'] not in voice_secs:
                continue
            x, _ = F.choir_chord([m + 12 for m in ch['notes']], ch['len'] * B, 'ah', i, 5, 0.6, 1.2, '', 0.9)
            S.place(b, x, song.s(ch['beat']))
        choir = T.finish(song, b, 2)
        try:  # quiet Surge XT texture under the choir (factory patch, -14 dB): air, not a pad
            from surge_render import render as surge
            evs = [(song.s(ch['beat']), ch['root'] + 36, song.s(ch['len']), 0.6) for ch in chs if ch['sec'] in voice_secs]
            air = loopbus(T.finish(song, surge(AIR_PATCH, evs, song.loop_n, tail=song.tail_n), 2), hp=900, lp=9000)
            choir = rms_to(choir, -20) + rms_to(air, -34)
        except ImportError:
            pass
        return rms_to(loopfx(choir, lambda y: fx.zita(y, 0.55, 5.5, 5500, 30, 250)))

    NEW = {
        'kick': [('base', 0, 1, v_kick)], 'snare': [('base', 0, 1, v_snare)], 'break': [('base', 0, 1, v_break)],
        'hats': [('base', 0, 1, v_hats), ('ride', 180, 1, v_hats)], 'fx': [('base', 0, 1, v_fx)],
        'lead': [(k, 0, 1, v_lead) for k in hooks], 'chords': [(k, 0, 1, v_pad) for k in pads],
        'answer': [('base', 0, 1, v_answer)], 'bass': [(n, m, 1, v_bass) for n, m in sp['bass']],
    }
    if voice_secs:
        NEW['voice'] = [('base', 0, 1, v_voice)]
    LABEL = {'lead': ('Hook', 'The one theme; takes = candidate sounds (' + ', '.join(hooks) + '); muffles at low health'),
             'chords': ('Pad', 'Held chords; takes = candidate sounds (' + ', '.join(pads) + ')'),
             'answer': ('Answer', {'piano': 'Recorded grand piano', 'fm': 'Soft FM pluck', 'darksaw': 'Low dark saw'}[av] + ' answers in the hook\'s gaps, below it'),
             'bass': ('Bass', 'One round low note per ' + ('kick' if sp['bass'][0][0] == 'analog' else 'chord') + '; a held reese per chord in Build sections (no hook there)'),
             'break': ('Break', 'Ghost-snare break in the drops (recorded acoustic snare)'),
             'voice': ('Break voices', 'Held high choir in the Breaks, with a quiet air texture')}
    for L in song.layers:
        if L['id'] in NEW:
            L['versions'] = NEW[L['id']]
        if L['id'] in LABEL:
            L['label'], L['role'] = LABEL[L['id']]
    song.hook_events = lambda v='base': ev
    song.answer_events = lambda v='base': aev
    return song


AIR_PATCH = 'Pads/Ghost Pad.fxp'  # high-passed single notes: air, 14 dB under the choir
