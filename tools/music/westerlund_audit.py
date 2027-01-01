#!/usr/bin/env python3
"""Quantitative DSP audio auditor and likeness checker for Westerlund music and victory calls.

  python3 tools/music/westerlund_audit.py FILE [FILE ...]                   measure one or more audio files (MP3/WAV)
  python3 tools/music/westerlund_audit.py --pair OLD NEW                    measure before vs after and likeness
  python3 tools/music/westerlund_audit.py --dir DIR [--before OLD_DIR] --out metrics.json

Measures without needing ears:
  lufs         integrated loudness (ITU-R BS.1770, LUFS)
  rms_db       integrated RMS level (dBFS)
  tp_db        4x oversampled true peak (dBTP)
  clicks       sample-derivative discontinuity clicks + HF transient spikes
  dc           maximum absolute DC offset across channels
  harsh_db     2.5-9 kHz energy relative to 200-2500 Hz midrange (dB; lower is warmer)
  peak_hf_db   loudest 100 ms window in 2.5-9 kHz (dBFS; catches scratchy peaks)
  beep_db      strongest narrowband tonal peak over local median in 1.2-8 kHz (dB; catches beeps/thin tones)
  seam         boundary jump between end and start relative to 99.9th-percentile step
  likeness     0-100% envelope + 8-band spectral contour similarity between two recordings
"""
import argparse
import json
import subprocess
import sys
from pathlib import Path
import numpy as np
import pyloudnorm as pyln
from scipy.ndimage import median_filter, uniform_filter1d
from scipy.signal import butter, resample_poly, sosfiltfilt

SR = 44100


def decode(path):
    """Decode any MP3/WAV/OGG via ffmpeg into stereo float32 at 44.1 kHz."""
    cmd = ['ffmpeg', '-v', 'error', '-i', str(path), '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-']
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    if not raw:
        return np.zeros((2, SR), np.float32)
    return np.frombuffer(raw, '<f4').reshape(-1, 2).T.copy()


def _db(x):
    return float(10.0 * np.log10(max(float(x), 1e-14)))


def _band_sos(lo, hi, order=4):
    nyq = SR * 0.5
    return butter(order, [lo / nyq, min(hi / nyq, 0.99)], btype='bandpass', output='sos')


_SOS_HARSH = _band_sos(2500.0, 9000.0, 4)
_SOS_MID = _band_sos(200.0, 2500.0, 4)
_SOS_BEEP = _band_sos(1200.0, 8000.0, 4)


def analyze(y):
    """Return quantitative DSP metrics dict for stereo float32 array y (2, N)."""
    if y.ndim == 1:
        y = np.stack([y, y])
    n = y.shape[1]
    dur = n / SR
    mono = y.mean(0).astype(np.float64)

    # Integrated LUFS (pad short victory calls slightly if < 0.5s)
    meter = pyln.Meter(SR)
    if n < int(0.5 * SR):
        yp = np.concatenate([y, np.zeros((2, int(0.5 * SR) - n), np.float32)], 1)
    else:
        yp = y
    try:
        lufs = float(meter.integrated_loudness(yp.T.astype(np.float64)))
        if not np.isfinite(lufs):
            lufs = -70.0
    except Exception:
        lufs = -70.0

    rms_db = _db(np.mean(y.astype(np.float64) ** 2))
    tp = float(np.abs(resample_poly(y, 4, 1, axis=1)).max())
    tp_db = float(20.0 * np.log10(max(tp, 1e-12)))
    dc = float(np.abs(y.astype(np.float64).mean(1)).max())

    # Click detection: isolated step jumps AND single-sample impulses (opposite-sign adjacent derivative pair)
    sd = np.diff(y, axis=1)
    d = np.abs(sd).max(0)
    step999 = float(np.percentile(d, 99.9)) + 1e-9
    base = median_filter(d, size=min(441, max(3, (len(d) // 2) * 2 + 1)))
    prev_d = np.concatenate([[0.0], d[:-1]])
    next_d = np.concatenate([d[1:], [0.0]])
    step_clicks = int(((d > 12.0 * base + 0.025) & (prev_d < 0.25 * d) & (next_d < 0.25 * d)).sum())
    # single-sample spike creates a sharp second-difference peak (2x impulse height vs tiny smooth curvature)
    imp_clicks = 0
    if y.shape[1] >= 5:
        d2 = np.abs(np.diff(y, n=2, axis=1)).max(0)
        b2 = median_filter(d2, size=min(441, max(3, (len(d2) // 2) * 2 + 1)))
        p2 = np.concatenate([[0.0], d2[:-1]])
        n2 = np.concatenate([d2[1:], [0.0]])
        imp_clicks = int(((d2 > 24.0 * b2 + 0.05) & (p2 < 0.65 * d2) & (n2 < 0.65 * d2)).sum())
    iso_clicks = step_clicks + imp_clicks

    # Also detect sharp splice discontinuities (step > 0.14 with low surrounding slope)
    splice_clicks = int(((d > 0.14) & (d > 18.0 * base) & (prev_d < 0.35 * d)).sum())
    clicks = max(iso_clicks, splice_clicks)

    seam = float(np.abs(y[:, 0] - y[:, -1]).max() / step999)

    # High-frequency harshness (2.5-9 kHz vs 200-2500 Hz) + peak 100 ms HF burst
    if n > 64:
        hf = sosfiltfilt(_SOS_HARSH, mono)
        mid = sosfiltfilt(_SOS_MID, mono)
        harsh_db = _db(np.mean(hf ** 2)) - _db(np.mean(mid ** 2))
        w100 = max(1, int(0.1 * SR))
        hf_pow = uniform_filter1d(hf ** 2, w100, mode='constant')
        peak_hf_db = _db(float(hf_pow.max()))
    else:
        harsh_db, peak_hf_db = -40.0, -70.0

    # Narrowband beep/thin-tone score: max peak over local spectral median in 1.2-8 kHz
    win = 4096
    hop = 2048
    beep_peaks = []
    if n >= win:
        w = np.hanning(win)
        freqs = np.fft.rfftfreq(win, 1.0 / SR)
        band = (freqs >= 1200.0) & (freqs <= 8000.0)
        for i in range(0, n - win + 1, hop):
            seg = mono[i:i + win]
            if np.sqrt(np.mean(seg ** 2)) < 0.015:
                continue
            spec = np.abs(np.fft.rfft(seg * w))[band] ** 2
            med = median_filter(spec, size=25) + 1e-14
            ratio = float(np.max(spec / med))
            beep_peaks.append(10.0 * np.log10(max(ratio, 1.0)))
    beep_db = float(np.percentile(beep_peaks, 95)) if beep_peaks else 0.0

    return {
        'seconds': round(dur, 2),
        'lufs': round(lufs, 2),
        'rms_db': round(rms_db, 2),
        'tp_db': round(tp_db, 2),
        'clicks': int(clicks),
        'dc': round(dc, 6),
        'harsh_db': round(harsh_db, 2),
        'peak_hf_db': round(peak_hf_db, 2),
        'beep_db': round(beep_db, 2),
        'seam': round(seam, 3),
    }


def _profile(y, frames=64):
    """64-frame RMS envelope + 8-band spectral distribution for likeness comparison."""
    mono = y.mean(0).astype(np.float64)
    chunks = np.array_split(mono, frames)
    env = np.array([np.sqrt(np.mean(c ** 2) + 1e-14) for c in chunks])
    env = env / (np.linalg.norm(env) + 1e-12)

    S = np.abs(np.fft.rfft(mono)) ** 2
    fr = np.fft.rfftfreq(len(mono), 1.0 / SR)
    edges = (30, 80, 180, 400, 900, 2000, 4500, 9000, 16000)
    bands = np.array([S[(fr >= a) & (fr < b)].sum() for a, b in zip(edges, edges[1:])], dtype=np.float64)
    bands = np.log1p(bands / (bands.sum() + 1e-14) * 100.0)
    bands = bands / (np.linalg.norm(bands) + 1e-12)
    return env, bands


def likeness(y_old, y_new):
    """Return 0-100% likeness score (envelope contour 50% + spectral band profile 50%)."""
    e1, b1 = _profile(y_old)
    e2, b2 = _profile(y_new)
    env_sim = float(np.clip(np.dot(e1, e2), 0.0, 1.0))
    spec_sim = float(np.clip(np.dot(b1, b2), 0.0, 1.0))
    dur_ratio = min(y_old.shape[1], y_new.shape[1]) / max(y_old.shape[1], y_new.shape[1], 1)
    score = 100.0 * (0.45 * env_sim + 0.45 * spec_sim + 0.10 * dur_ratio)
    return round(score, 1)


def measure_file(path):
    y = decode(path)
    return analyze(y), y


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('files', nargs='*')
    ap.add_argument('--pair', nargs=2, metavar=('OLD', 'NEW'))
    ap.add_argument('--dir', help='Directory of new MP3/WAV files to audit')
    ap.add_argument('--before', help='Optional directory of old MP3/WAV files for before/after comparison')
    ap.add_argument('--out', help='Write JSON report to this path')
    args = ap.parse_args()

    out = {}
    if args.pair:
        m_old, y_old = measure_file(args.pair[0])
        m_new, y_new = measure_file(args.pair[1])
        res = {'old': m_old, 'new': m_new, 'likeness': likeness(y_old, y_new)}
        print(json.dumps(res, indent=2))
        if args.out:
            Path(args.out).write_text(json.dumps(res, indent=2) + '\n')
        return

    if args.dir:
        new_dir = Path(args.dir)
        old_dir = Path(args.before) if args.before else None
        for f in sorted(list(new_dir.glob('*.mp3')) + list(new_dir.glob('*.wav'))):
            m_new, y_new = measure_file(f)
            row = {'after': m_new}
            if old_dir:
                base = f.stem[:-9] if f.stem.endswith('-recorded') else f.stem
                cands = [old_dir / f.name, old_dir / f'{base}{f.suffix}', old_dir / f'{base}-old{f.suffix}', old_dir / f'{base}-before{f.suffix}', old_dir / f'{f.stem}-old{f.suffix}', old_dir / f'{f.stem}-before{f.suffix}']
                cand = next((p for p in cands if p.exists()), None)
                if cand:
                    m_old, y_old = measure_file(cand)
                    row['before'] = m_old
                    row['likeness'] = likeness(y_old, y_new)
                else:
                    print(f'WARN no before match for {f.stem}', file=sys.stderr)
            out[f.stem] = row
            print(f"{f.stem:34} LUFS {m_new['lufs']:6.2f}  TP {m_new['tp_db']:6.2f}  clicks {m_new['clicks']:3d}  harsh {m_new['harsh_db']:+6.2f}  pkHF {m_new['peak_hf_db']:6.2f}  beep {m_new['beep_db']:5.1f}" + (f"  like {row['likeness']:5.1f}%" if 'likeness' in row else ''), flush=True)
    else:
        for p in args.files:
            m, _ = measure_file(p)
            out[Path(p).stem] = m
            print(f"{Path(p).stem:34} LUFS {m['lufs']:6.2f}  TP {m['tp_db']:6.2f}  clicks {m['clicks']:3d}  dc {m['dc']:.5f}  harsh {m['harsh_db']:+6.2f}  pkHF {m['peak_hf_db']:6.2f}  beep {m['beep_db']:5.1f}", flush=True)

    if args.out:
        Path(args.out).parent.mkdir(parents=True, exist_ok=True)
        Path(args.out).write_text(json.dumps(out, indent=2) + '\n')


if __name__ == '__main__':
    main()
