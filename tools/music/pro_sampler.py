"""Multisample playback for the pro renders: nearest recorded note, repitched by resampling; long notes extend by
crossfaded loops. Sample packs (CC0) are fetched by tools/music/setup_pro.sh into $NMB_SAMPLES (default ~/nmb-samples)."""
import os, re, glob, numpy as np, soundfile as sf
SR = 44100
ROOT = next((p for p in (os.environ.get('NMB_SAMPLES'), os.path.expanduser('~/nmb-samples'), '/home/claude') if p and os.path.isdir(p)), '.')
PIANO = 'smp-VCSL/Chordophones/Zithers/Grand Piano, Steinway B/Sus/'
STRINGS = 'smp-VSCO-2-CE/Strings/'
NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def name_to_midi(n, octave_shift=0):
    m = re.match(r'([A-G])(#|b)?(-?\d+)$', n)
    return 12 * (int(m.group(3)) + 1 + octave_shift) + NOTE[m.group(1)] + {'#': 1, 'b': -1, None: 0}[m.group(2)]
def f0(x):
    x = x.mean(0) if x.ndim == 2 else x
    seg = x[int(0.3 * SR):int(1.3 * SR)]
    n = len(seg); S = np.abs(np.fft.rfft(seg * np.hanning(n), 8 * n)); f = np.fft.rfftfreq(8 * n, 1 / SR)
    L = len(S) // 4; h = S[:L].copy()
    for k in (2, 3, 4): h *= S[::k][:L]
    lo, hi = np.searchsorted(f, 30), np.searchsorted(f, 2000)
    return f[lo + np.argmax(h[lo:hi])]
class Bank:
    def __init__(self, files_with_names, octave_shift=0, trim_db=-50):
        self.s = []
        for path, note in files_with_names:
            x, sr = sf.read(path, always_2d=True, dtype='float32'); x = x.T
            if x.shape[0] == 1: x = np.repeat(x, 2, 0)
            env = np.abs(x).max(0); i0 = int(np.argmax(env > env.max() * 10 ** (trim_db / 20)))
            x = x[:, max(0, i0 - 32):]
            self.s.append((name_to_midi(note, octave_shift), x))
        self.s.sort(key=lambda t: t[0])
    def check(self, k=3):
        out = []
        for m, x in self.s[::max(1, len(self.s) // k)]:
            got = 12 * np.log2(f0(x) / (440 * 2 ** ((m - 69) / 12)))
            out.append((m, round(float(got), 2)))
        return out
    def note(self, m, dur_s, release=1.0, xfade=0.6):
        base, x = min(self.s, key=lambda t: (abs(t[0] - m), t[0] < m))
        r = 2 ** ((m - base) / 12)
        if r != 1:
            idx = np.arange(0, x.shape[1] - 1, r); i = idx.astype(int); fr = (idx - i).astype(np.float32)
            x = x[:, i] * (1 - fr) + x[:, i + 1] * fr
        need = int((dur_s + release) * SR)
        if x.shape[1] < need:  # extend: crossfade a loop of the body (sustained instruments only)
            body = x[:, int(0.4 * x.shape[1]):int(0.85 * x.shape[1])]; f = int(xfade * SR)
            while x.shape[1] < need and body.shape[1] > 2 * f:
                ramp = np.linspace(0, 1, f, dtype=np.float32)
                x = np.concatenate([x[:, :-f], x[:, -f:] * (1 - ramp) + body[:, :f] * ramp, body[:, f:]], 1)
        y = x[:, :need].copy()
        g = int(dur_s * SR); rl = need - g
        if rl > 0: y[:, g:] *= np.linspace(1, 0, rl, dtype=np.float32) ** 2
        return y
def bank_from_glob(pattern, regex, octave_shift=0):
    files = []
    for p in sorted(glob.glob(pattern)):
        m = re.search(regex, p.split('/')[-1])
        if m: files.append((p, m.group(1)))
    return Bank(files, octave_shift)


_banks = {}
def bank(name):
    """Named banks used by claude_pro.py. VSCO names its octaves one lower than scientific pitch (octave_shift=1)."""
    if name not in _banks:
        r = ROOT + '/'
        spec = {'piano': (r + PIANO + '*_vl2_rr1.wav', r'Close_([A-G]#?-?\d)_vl', 0),
                'piano-mf': (r + PIANO + '*_vl3_rr1.wav', r'Close_([A-G]#?-?\d)_vl', 0),
                'violins': (r + STRINGS + 'Violin Section/susVib/*_v1.wav', r'susVib_([A-G]#?\d)_v', 1),
                'violas': (r + STRINGS + 'Viola Section/susvib/*_v1_1.wav', r'susvib_([A-G]#?\d)_v', 1),
                'cellos': (r + STRINGS + 'Cello Section/susvib/*_v1_1.wav', r'susvib_([A-G]#?\d)_v', 1)}[name]
        _banks[name] = bank_from_glob(*spec)
        assert _banks[name].s, f'no samples for {name} under {ROOT} (run tools/music/setup_pro.sh)'
    return _banks[name]
