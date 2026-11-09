"""Render note events through the Surge XT synthesizer (surgepy, the Python build of Surge XT) with no audio device.

Setup once per machine: tools/music/setup_pro.sh (builds surgepy from github.com/surge-synthesizer/surge and copies the
factory data to /usr/local/share/surge-xt). SURGEPY_PATH points at the folder holding surgepy*.so.
render() plays a whole layer through one Surge instance, so polyphony, release tails and the patch's own effects
behave as in a DAW. Timing is quantized to Surge's 32-sample block (0.7 ms at 44.1 kHz).
Rendered audio is ours to use: Surge XT is GPL-3, which covers the program, not the sound it makes."""
import os, sys, numpy as np
for _p in (os.environ.get('SURGEPY_PATH'), os.path.expanduser('~/surge-src/build/src/surge-python'), '/home/claude/surge-src/build/src/surge-python'):
    if _p and os.path.isdir(_p): sys.path.insert(0, _p); break
import surgepy
FACT = '/usr/local/share/surge-xt/patches_factory/'
SR = 44100

def octave_offset(s):
    """Semitones that undo the patch's built-in octave shift (scene octave + median octave of the unmuted
    oscillators), so a note plays at its written register."""
    sc = s.getPatch()['scene'][0]
    o = [int(float(s.getParamDisplay(sc['osc'][i]['octave']))) for i in range(3) if s.getParamDisplay(sc[f'mute_o{i + 1}']) == 'Off']
    so = int(float(s.getParamDisplay(sc['octave'])))
    return -12 * (so + (int(np.median(o)) if o else 0))

def render(patch, events, total_n, sr=SR, tail=0, setup=None, warm=2048, keep_octave=False):
    """events: list of (start_sample, midi, dur_samples, vel 0..1). Returns (2, total_n+tail) float32."""
    s = surgepy.createSurge(sr)
    s.loadPatch(patch if patch.startswith('/') else FACT + patch)
    if setup: setup(s)
    if not keep_octave:
        off = octave_offset(s)
        events = [(st, m + off, d, v) for st, m, d, v in events]
    B = s.getBlockSize()
    n = total_n + tail
    nb = (n + B - 1) // B + 1
    # warm-up so the patch settles (some patches have slow init LFO/FX)
    wb = s.createMultiBlock(warm // B); s.processMultiBlock(wb, 0, warm // B)
    on = sorted([(int(st), 1, m, v) for st, m, d, v in events] + [(int(st + d), 0, m, v) for st, m, d, v in events], key=lambda e: (e[0], e[1]))
    out = s.createMultiBlock(nb)
    blk = 0; i = 0
    while blk < nb:
        t = blk * B
        while i < len(on) and on[i][0] < t + B:
            _, kind, m, v = on[i]
            if kind: s.playNote(0, int(m), max(1, min(127, int(round(v * 127)))), 0)
            else: s.releaseNote(0, int(m), 0)
            i += 1
        # process until next event block
        nxt = (on[i][0] // B) if i < len(on) else nb
        cnt = max(1, min(nb, nxt) - blk)
        s.processMultiBlock(out, blk, cnt)
        blk += cnt
    return np.asarray(out, np.float32)[:, :n]
