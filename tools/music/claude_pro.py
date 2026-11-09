"""Usage: python3 tools/music/claude_pro.py [--revision claude-pro1] [--only LAYER] [--no-encode]

Perihelion with real instruments: Surge XT patches, CC0 drum samples, zita reverb and bus dynamics.
Same notes, structure, rules and gains as claude_tracks.perihelion(); only the sounds and the mix change.
Audition draft: the hook, answer, arp, pad and kick layers carry one take per candidate sound (pin a take in the
Music Studio to compare); the other layers keep their musical takes.
Each audition take is RMS-matched, so takes compare at equal loudness. --only LAYER renders one layer and prints its
levels (no files written). Check loudness after a build with tools/music/mixcheck.py."""
import sys, numpy as np
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import claude_tracks as T, claude_synth as S, pro_kit as kit, pro_fx as fx
from surge_render import render as surge
SR = T.SR
PLAN, HARM, SHIFT = T.PLAN, T.HARM, T.SHIFT
TARGET = -20.0

def rms_to(x, db=TARGET):
    r = np.sqrt(np.mean(x.astype(np.float64) ** 2)) + 1e-12
    return (x * (10 ** (db / 20) / r)).astype(np.float32)

def loopfx(b, fn):
    """Apply a time effect circularly: process two loops, keep the second (its start holds the first loop's tail)."""
    n = b.shape[-1]
    y = fn(np.concatenate([b, b], axis=-1))
    return y[..., n:2 * n]

def build_song():
    song = T.perihelion()
    B = song.beat
    beats = lambda ev: [(song.s(t), m, song.s(d), v) for t, m, d, v in ev]
    # kick positions (same rule as the original) for the sidechain duck
    kb = [b for b in range(48 * 4) if not (PLAN[b // 32] == 'tense' and (b % 32) // 4 < 4 and b % 4 % 2) and b % 32 != 31]
    ks = song.kicks(kb)
    duck = S.duck(song.loop_n + song.tail_n, ks, 0.55, release=0.16)[:song.loop_n]
    duck_hard = S.duck(song.loop_n + song.tail_n, ks, 0.8, release=0.13)[:song.loop_n]

    def place_kit(b, key, starts, gain=1.0, pan=0.0, semis=0):
        x = kit.pitched(key, semis)
        x = S.stereo(x.mean(0), pan) if b.ndim == 2 else x.mean(0)
        for st in starts:
            S.place(b, x * (gain if np.isscalar(gain) else 1), st)

    def synth(patch, ev, ch=2):
        x = surge(patch, beats(ev), song.loop_n, tail=song.tail_n)
        return T.finish(song, x, 2) if ch == 2 else T.finish(song, x, 2).mean(0)

    # ---------------- drums (CC0 samples)
    KICKS = {'snappy': 'kick-snappy', 'deep': 'kick-deep', 'synth': 'kick-synth', 'x0x': 'kick-x0x'}
    def v_kick(take):
        b = song.buf(1)
        k = kit.get(KICKS[take]).mean(0)
        for x in ks: S.place(b, k, x)
        b = T.finish(song, b, 1)
        return rms_to(fx.bus(b, hp=28, comp=(-14, 3, 8, 90)))

    def v_clap(_):
        b = song.buf(2)
        c = kit.get('clap-synth'); sn = kit.get('snare-sdb') * 0.55
        for b4 in range(48 * 4):
            sec, bar = b4 // 32, (b4 % 32) // 4
            if b4 % 2 == 1 and not (PLAN[sec] == 'tense' and bar < 4) and b4 % 32 != 31:
                S.place(b, c, song.s(b4)); S.place(b, sn, song.s(b4))
        roll = kit.get('snare-x0x')
        for k in range(16):
            S.place(b, roll * (0.2 + 0.8 * (k / 15) ** 1.5), song.s(4 * 32 + 28 + k / 4))
        b = T.finish(song, b, 2)
        b = fx.bus(b, hp=160, comp=(-16, 3, 3, 120))
        return loopfx(b, lambda x: fx.zita(x, 0.2, 1.3, 6500, 12, 300))

    def v_hats(version):
        b = song.buf(2)
        oh, ch = kit.get('hat-open'), kit.get('hat-closed')
        for st in range(48 * 16):
            beat, sub = st // 4, st % 4
            if sub == 2:
                S.place(b, S.stereo(oh.mean(0) * 0.75, 0.15), song.s(st / 4))
            elif PLAN[beat // 32] != 'tense' or (beat % 32) >= 16:
                v = (0.5 if sub == 0 else 0.32) * (1.0 if sub != 3 else 0.7)
                S.place(b, S.stereo(ch.mean(0) * v, -0.25), song.s(st / 4))
                if version == 'shuffle' and sub == 3 and st % 8 == 7:
                    S.place(b, S.stereo(ch.mean(0) * 0.22, -0.3), song.s(st / 4 + 0.125))
        b = fx.bus(T.finish(song, b, 2), hp=450, comp=(-18, 2, 2, 60))
        return loopfx(b, lambda x: fx.zita(x, 0.1, 0.9, 9000, 8, 2000))

    def v_break(version):
        b = song.buf(2)
        sn = kit.get('snare-acoustic').mean(0)
        gh = fx.bus(sn, lp=4500) * 1.0
        ride = kit.get('ride').mean(0)
        pat = T.__dict__.get('BREAKS') or {
            'base': [(4, 1), (7, .35), (10, .5), (12, 1), (14, .3), (20, 1), (23, .4), (26, .55), (28, 1), (30, .35), (31, .25)],
            'alt': [(4, 1), (6, .3), (9, .45), (12, 1), (15, .4), (18, .3), (20, 1), (22, .35), (25, .5), (28, 1), (29, .3)]}
        p = pat['alt' if version == 'alt' else 'base']
        toms = ['tom-hi', 'tom-hi', 'tom-mid', 'tom-mid', 'tom-lo', 'tom-lo', 'tom-lo', 'tom-lo']
        for sec in range(6):
            if PLAN[sec] == 'tense': continue
            for half in range(4):
                base = sec * 32 + half * 8
                for st, v in p:
                    S.place(b, S.stereo((sn if v > .9 else gh) * v, 0.1 if v > .9 else -0.2), song.s(base + st / 4))
                for st in range(0, 32, 2):
                    S.place(b, S.stereo(ride * (0.22 if st % 4 else 0.33), 0.35), song.s(base + st / 4))
            if version == 'fills':
                for k, t in enumerate(toms):
                    S.place(b, S.stereo(kit.pitched(t, -2 * (k % 2)).mean(0) * 0.8, -0.4 + k * 0.1), song.s(sec * 32 + 28 + k / 2))
        b = fx.bus(T.finish(song, b, 2), hp=120, comp=(-18, 4, 2, 80), sat=4)
        return loopfx(b, lambda x: fx.zita(x, 0.14, 1.1, 7000, 10, 400))

    # ---------------- synths (Surge XT)
    chords = lambda sec: HARM[PLAN[sec]]
    DRIVE = {'roll': 'Basses/Lord Sawtooth.fxp', 'step': 'Basses/Dist Bass 1.fxp'}
    orig_drive = next(L for L in song.layers if L['id'] == 'drive')['versions']
    reese_fn = next(fn for t, *_, fn in orig_drive if t == 'reese')
    roll_fn = next(fn for t, *_, fn in orig_drive if t == 'roll')
    _db = lambda x: 20 * np.log10(np.sqrt(np.mean(x.astype(np.float64) ** 2)) + 1e-12)
    reese_rel = {}
    def v_drive(version):
        if version == 'reese':  # keep the original reese sound, at its original level relative to the roll
            r = reese_fn('reese')
            if 'd' not in reese_rel: reese_rel['d'] = _db(r) - _db(roll_fn('roll'))
            return rms_to(r, TARGET + reese_rel['d'])
        ev = []
        for sec in range(6):
            for c, (root, _) in enumerate(chords(sec)):
                base = sec * 32 + c * 8
                if version == 'roll':
                    for st in range(32):
                        if st % 4 == 0: continue
                        ev.append((base + st / 4, root + (12 if st % 8 == 6 else 0), 0.2, 0.9 if st % 2 else 0.72))
                else:
                    for st, oc in [(0, 0), (3, 0), (6, 12), (10, 0), (11, 7), (14, 0), (16, 0), (19, 12), (22, 0), (26, 10), (27, 12), (30, 0)]:
                        ev.append((base + st / 4, root + oc, 0.45, 1.0))
        x = synth(DRIVE[version], ev, 1)
        x = fx.bus(x, hp=35, lp=5000, comp=(-18, 4, 5, 70))
        return rms_to(x) * duck_hard

    PADS = {'mks70': 'Pads/MKS-70 Warm Pad.fxp', 'sawteeth': 'Pads/Sawteeth.fxp', 'pad5': 'Pads/Pad 5.fxp', 'legacy': 'Pads/Legacy.fxp'}
    def v_pad(take):
        ev = [(sec * 32 + c * 8, m, 7.9, 0.75) for sec in range(6) for c, (_, notes) in enumerate(chords(sec)) for m in notes]
        x = fx.bus(synth(PADS[take], ev), hp=180, lp=9000)
        x = loopfx(x, lambda y: fx.zita(y, 0.32, 3.4, 5000, 25, 300))
        return rms_to(x) * duck

    PLUCKS = {'nice2': 'Plucks/Nice Pluck 2.fxp', 'the1980s': 'Plucks/The 1980s.fxp', 'vhs': 'Plucks/VHS Soundtrack.fxp', 'trancy': 'Plucks/Trancy.fxp'}
    def v_arp(take):
        pat = [0, 1, 2, 3, 2, 1, 0, 2]
        ev = []
        for sec in range(6):
            for c, (_, notes) in enumerate(chords(sec)):
                tones = [m + 12 for m in notes]
                for st in range(32):
                    ev.append((sec * 32 + c * 8 + st / 4, tones[pat[(sec * 32 + c * 8 + st) % 8] % 4], 0.18, 0.85 if st % 4 == 0 else 0.6))
        x = fx.bus(synth(PLUCKS[take], ev), hp=300)
        x = loopfx(x, lambda y: fx.zita(S.delay(y, B, 0.75, 0.38, 0.26), 0.18, 2.0, 7000, 15, 500))
        return rms_to(x) * duck

    LEADS = {'classic2': 'Leads/Classic Lead 2.fxp', 'anthem': 'Polysynths/Anthemish 3.fxp', 'jupiter': 'Polysynths/Super Jupiter.fxp',
             'uni': 'Polysynths/Uni 1.fxp', 'sawoct': 'Leads/Saw Octaves.fxp'}
    def v_hook(take):
        x = fx.bus(synth(LEADS[take], T.hook_events('base')), hp=220, comp=(-20, 3, 8, 140))
        x = loopfx(x, lambda y: fx.zita(S.delay(y, B, 0.75, 0.3, 0.2), 0.22, 2.6, 6500, 20, 400))
        return rms_to(x) * duck ** 0.5

    ANSWERS = {'vhs': 'Plucks/VHS Soundtrack.fxp', 'simplepw': 'Plucks/Simple PW.fxp', 'pulsii': 'Plucks/Pulsii.fxp', 'trancy': 'Plucks/Trancy.fxp'}
    def v_answer(take):
        x = fx.bus(synth(ANSWERS[take], T.answer_events('base')), hp=250)
        x = loopfx(x, lambda y: fx.zita(S.delay(y, B, 0.5, 0.33, 0.24), 0.15, 2.0, 7000, 12, 400)).mean(0)
        return rms_to(x)

    def v_heavy(_):
        ev = [(t, m - 12, d, v) for t, m, d, v in T.hook_events('base') if int(t // 32) in (2, 3, 5)]
        x = synth('Leads/Classic Lead 1.fxp', ev)
        x = fx.bus(x, hp=90, comp=(-18, 4, 5, 100), sat=14) + 0.35 * fx.bus(synth(LEADS['classic2'], [(t, m + 24, d, v) for t, m, d, v in ev]), hp=400)
        x = loopfx(x, lambda y: fx.zita(y, 0.16, 1.8, 7000, 10, 300))
        return rms_to(x) * duck ** 0.7

    def v_tension(_):
        ev, rub = [], []
        for sec in range(6):
            dom = (T.E2 if PLAN[sec] != 'lift' else T.G2) + 12
            for st in range(0, 128, 2):
                ev.append((sec * 32 + st / 4, dom, 0.36, 0.55 + 0.45 * ((st // 2) % 2)))
            for c in range(4):
                five = dom + 24
                rub += [(sec * 32 + c * 8 + 6.5, five - 1, 0.25, 0.5), (sec * 32 + c * 8 + 6.75, five, 1.0, 0.6)]
        x = fx.bus(synth('Basses/Bass 1.fxp', ev, 1), hp=50, comp=(-18, 3, 5, 80))
        y = fx.bus(synth(ANSWERS['vhs'], rub, 1), hp=300) * 0.5
        return loopfx(rms_to(x) + rms_to(y, TARGET - 6), lambda z: fx.zita(z, 0.22, 2.0, 3500, 15, 200)).mean(0)

    def v_fx(_):
        b = song.buf(2)
        cr = kit.get('crash-big') * 0.8
        for sec in range(6):
            if sec in (0, 2, 5): S.place(b, cr, song.s(sec * 32))
        S.place(b, S.riser(8 * B, 70), song.s(1 * 32 + 24))
        S.place(b, S.riser(8 * B, 71, 200, 11000), song.s(4 * 32 + 24))
        S.place(b, S.downlifter(), song.s(4 * 32))
        S.place(b, S.impact(), song.s(5 * 32))
        b = T.finish(song, b, 2)
        return loopfx(b, lambda x: fx.zita(x, 0.25, 2.6, 6000, 20, 300))

    NEW = {
        'kick': [(k, 0, 1, v_kick) for k in KICKS],
        'clap': [('base', 0, 1, v_clap)],
        'hats': [('base', 0, 1, v_hats), ('shuffle', 240, 1, v_hats)],
        'break': [('base', 0, 1, v_break), ('alt', 240, 1, v_break), ('fills', 400, 1, v_break)],
        'drive': [('roll', 0, 1, v_drive), ('step', 180, 1, v_drive), ('reese', 480, 1, v_drive)],
        'pad': [(k, 0, 1, v_pad) for k in PADS],
        'arp': [(k, 0, 1, v_arp) for k in PLUCKS],
        'hook': [(k, 0, 1, v_hook) for k in LEADS],
        'answer': [(k, 0, 1, v_answer) for k in ANSWERS],
        'heavy': [('base', 0, 1, v_heavy)],
        'tension': [('base', 0, 1, v_tension)],
        'fx': [('base', 0, 1, v_fx)],
    }
    for L in song.layers:
        if L['id'] in NEW: L['versions'] = NEW[L['id']]
    return song

if __name__ == '__main__':
    import argparse, json
    a = argparse.ArgumentParser(); a.add_argument('--revision', default='claude-pro1'); a.add_argument('--only'); a.add_argument('--no-encode', action='store_true')
    a = a.parse_args()
    song = build_song()
    if a.only:
        for L in song.layers:
            if L['id'] == a.only:
                for t, ms, w, fn in L['versions']:
                    x = fn(t); print(L['id'], t, x.shape, 'rms', round(20*np.log10(np.sqrt((x**2).mean())+1e-12),1), 'pk', round(float(np.abs(x).max()),2))
        sys.exit()
    m = T.build(song, str(T.ROOT / '.venv/claude-music-masters'), not a.no_encode, revision=a.revision)
    m['revision'] = a.revision
    m['note'] = 'Draft (sound test). Perihelion notes and structure with real instruments: Surge XT patches, CC0 drum samples, zita reverb, bus compression. Hook, answer, arp, pad and kick hold one take per candidate sound.'
    p = T.ROOT / 'data/music' / f'{song.id}.{a.revision}.json'
    p.write_text(json.dumps(m, indent=2) + '\n'); print('wrote', p)
