"""Drum one-shots (CC0) for the pro renders, trimmed and peak-normalized in tools/music/kit/ (sources: kit/SOURCES.md)."""
import numpy as np, soundfile as sf
from pathlib import Path
from scipy.signal import resample_poly
SR = 44100
KIT_DIR = Path(__file__).resolve().parent / 'kit'  # committed FLACs; prepare() rebuilds them from the source packs
SRC = {
 'kick-snappy': ('ml/Drums - One Shot/Kicks/Snappy/Kickmess Snappy 4.wav', 0.30),
 'kick-deep': ('ml/Drums - One Shot/Kicks/Deep/Kickmess Deep 7.wav', 0.40),
 'kick-synth': ('sg/stargate-sample-pack/fugue-state-audio/drums/kicks/synthkit-kick.wav', 0.45),
 'kick-x0x': ('sg/stargate-sample-pack/fugue-state-audio/drums/kicks/x0xproc1-kick.wav', 0.40),
 'clap-synth': ('sg/stargate-sample-pack/fugue-state-audio/drums/claps/synthkit-clap.wav', 0.30),
 'clap-x0x': ('sg/stargate-sample-pack/fugue-state-audio/drums/claps/x0xproc1-clap.wav', 0.50),
 'snare-sdb': ('sg/stargate-sample-pack/fugue-state-audio/drums/snares/sdbkit-snare.wav', 0.30),
 'snare-x0x': ('sg/stargate-sample-pack/fugue-state-audio/drums/snares/x0xproc2-snare.wav', 0.32),
 'snare-acoustic': ('sg/stargate-sample-pack/karoryfer/snares/snare_10x6.wav', 0.45),
 'hat-closed': ('sg/stargate-sample-pack/fugue-state-audio/drums/hihats/sdbkit-hatclsd.wav', 0.20),
 'hat-closed2': ('sg/stargate-sample-pack/fugue-state-audio/drums/hihats/x0xproc2-hatclsd.wav', 0.12),
 'hat-open': ('sg/stargate-sample-pack/fugue-state-audio/drums/hihats/x0xproc1-hatopen.wav', 0.50),
 'ride': ('sg/stargate-sample-pack/fugue-state-audio/drums/cymbals/synthkit-ride.wav', 1.2),
 'crash': ('sg/stargate-sample-pack/fugue-state-audio/drums/cymbals/synthkit-crash.wav', 1.6),
 'crash-big': ('sg/stargate-sample-pack/karoryfer/cymbals/crash_BRD_17.wav', 4.5),
 'tom-lo': ('sg/stargate-sample-pack/fugue-state-audio/drums/toms/synthkit-lotom.wav', 0.6),
 'tom-mid': ('sg/stargate-sample-pack/fugue-state-audio/drums/toms/synthkit-midtom.wav', 0.6),
 'tom-hi': ('sg/stargate-sample-pack/fugue-state-audio/drums/toms/synthkit-hitom.wav', 0.6),
}
def prepare(root='/home/claude'):
    KIT_DIR.mkdir(exist_ok=True)
    for k, (p, secs) in SRC.items():
        x, sr = sf.read(f'{root}/samples-{p}', always_2d=True, dtype='float32')
        if sr != SR: x = resample_poly(x, SR, sr, axis=0).astype(np.float32)
        x = x.T if x.shape[1] == 2 else np.repeat(x.T, 2, 0)
        i0 = int(np.argmax(np.abs(x).max(0) > 0.02 * np.abs(x).max()))  # trim leading silence
        x = x[:, max(0, i0 - 16):][:, :int(secs * SR)]
        n = x.shape[1]; f = min(n // 3, int(0.03 * SR) if secs < 1 else int(0.4 * SR))
        x[:, n - f:] *= np.linspace(1, 0, f) ** 2
        x /= np.abs(x).max() + 1e-9
        sf.write(KIT_DIR / f'{k}.flac', x.T, SR, subtype='PCM_24')
_cache = {}
def get(k):
    if k not in _cache:
        x, _ = sf.read(KIT_DIR / f'{k}.flac', always_2d=True, dtype='float32'); _cache[k] = x.T.copy()
    return _cache[k]
def pitched(k, semis):
    x = get(k)
    if not semis: return x
    r = 2 ** (semis / 12); idx = np.arange(0, x.shape[1] - 1, r)
    i = idx.astype(int); f = (idx - i).astype(np.float32)
    return x[:, i] * (1 - f) + x[:, i + 1] * f
if __name__ == '__main__':
    prepare(); print(sorted(p.name for p in KIT_DIR.iterdir()))
