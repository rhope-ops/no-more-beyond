#!/usr/bin/env python3
"""Rendered sample layers for hybrid SFX (sample + live synth). Original synthesis only.

  python3 tools/music/claude_sfx.py [--out audio/sfx]

Each sample is the expensive, detailed part of a sound (room, debris, metallic ring) rendered once; the game adds
a cheap live layer (pitch/size variation) on top. Encoded as Ogg Opus 96 kbps; a manifest records bytes and SHA-256.
"""
import argparse, hashlib, json, subprocess, sys
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parent))
import claude_synth as S

ROOT = Path(__file__).resolve().parents[2]
SR = S.SR


def trim(x, db=-60):
    m = np.abs(x).max(axis=0) if x.ndim == 2 else np.abs(x)
    idx = np.nonzero(m > 10 ** (db / 20) * m.max())[0]
    end = idx[-1] + int(0.01 * SR) if len(idx) else m.size
    x = x[..., :end]
    fade = min(int(0.008 * SR), x.shape[-1])
    x[..., -fade:] *= np.linspace(1, 0, fade)
    return x


def peak(x, p=0.89):
    return (x * p / (np.abs(x).max() + 1e-9)).astype(np.float32)


def bmr_shot():
    """Mechanical slug: chamber thump, metal crack, short spring ring and a small room."""
    n = int(0.22 * SR)
    t = np.arange(n) / SR
    rng = np.random.default_rng(31)
    thump = S.sine_osc(55 + 160 * np.exp(-t / 0.018), 0) * S.expdec(n, 0.045)
    crack = S.bp(rng.standard_normal(n).astype(np.float32), 3200 * np.exp(-t / 0.02) + 900, 1.4) * S.expdec(n, 0.012)
    ring = np.zeros(n, np.float32)
    for f, a in [(1830, .5), (2470, .35), (3910, .2)]:
        ring += S.sine_osc(np.full(n, f), rng.random()) * a
    ring *= S.expdec(n, 0.03) * 0.25
    x = S.sat(thump * 1.1 + crack * 1.3 + ring, 1.8)
    x = S.reverb(x, 0.14, 0.35, 7000, seed=32)
    return peak(trim(x))


def nam_detonation():
    """Large implosion-explosion: pressure crack, layered rumble, debris crackle and a long dark tail."""
    n = int(3.2 * SR)
    t = np.arange(n) / SR
    rng = np.random.default_rng(41)
    crack = S.hp(rng.standard_normal(n).astype(np.float32), 2500) * S.expdec(n, 0.006) * 1.4
    body = S.lp(rng.standard_normal(n).astype(np.float32), 5000 * np.exp(-t / 0.12) + 140, 0.9) * S.expdec(n, 0.55)
    boom = S.sine_osc(26 + 80 * np.exp(-t / 0.09), 0) * S.expdec(n, 0.7)
    debris = np.zeros(n, np.float32)
    for k in range(70):  # crackle grains thinning out over 1.8 s
        at = int(SR * (0.05 + rng.exponential(0.45)))
        if at >= n - 2000:
            continue
        g = S.bp(rng.standard_normal(1500).astype(np.float32), rng.uniform(1500, 6000), 3) * S.expdec(1500, 0.004)
        debris[at:at + 1500] += g * rng.uniform(0.2, 0.7) * np.exp(-at / SR / 0.9)
    mono = S.sat(crack + body * 1.2 + boom * 1.3, 1.5)
    st = np.stack([mono + debris * 0.8, np.roll(mono, 37) + np.roll(debris, 211) * 0.8])
    st = S.reverb(st, 0.35, 2.8, 2500, seed=42)
    return peak(trim(st, -55))


def hover_tick():
    """Glassy metallic tick: two inharmonic partials and a 1 ms click."""
    n = int(0.09 * SR)
    t = np.arange(n) / SR
    x = (S.sine_osc(np.full(n, 2793.0), 0) * 0.6 + S.sine_osc(np.full(n, 4410.0), 0.3) * 0.35
         + S.sine_osc(np.full(n, 6150.0), 0.1) * 0.15) * S.expdec(n, 0.018)
    click = np.zeros(n, np.float32)
    click[:44] = np.hanning(88)[44:] * 0.5
    x = S.hp(x + click, 900)
    x = S.reverb(x, 0.12, 0.25, 9000, seed=51)
    return peak(trim(x), 0.7)


def bmr_shot_v2():
    """Unpitched BMR: band-limited noise thump (no sine body, no ringing partials), crack and a tiny room.
    Many overlapping shots stay a texture instead of stacking into a pitched drone under the music."""
    n = int(0.16 * SR)
    t = np.arange(n) / SR
    rng = np.random.default_rng(61)
    thump = S.bp(rng.standard_normal(n).astype(np.float32), 150 * np.exp(-t / 0.03) + 70, 0.9) * S.expdec(n, 0.03) * 2.2
    crack = S.bp(rng.standard_normal(n).astype(np.float32), 3600 * np.exp(-t / 0.015) + 1100, 1.2) * S.expdec(n, 0.01)
    grit = S.hp(rng.standard_normal(n).astype(np.float32), 5500) * S.expdec(n, 0.004) * 0.5
    x = S.sat(thump + crack * 1.2 + grit, 1.6)
    x = S.reverb(x, 0.1, 0.25, 6000, seed=62)
    return peak(trim(x))


SAMPLES = {'bmr-shot-v2': bmr_shot_v2, 'bmr-shot': bmr_shot, 'nam-detonation': nam_detonation, 'ui-hover': hover_tick}


def main():
    a = argparse.ArgumentParser()
    a.add_argument('--out', default=str(ROOT / 'audio/sfx'))
    a.add_argument('--only', default='')
    a = a.parse_args()
    import soundfile as sf
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    tmpdir = ROOT / '.venv/claude-sfx-masters'
    tmpdir.mkdir(parents=True, exist_ok=True)
    man_path = out / 'samples.json'
    manifest = json.loads(man_path.read_text()) if man_path.exists() else {}
    for name, fn in SAMPLES.items():
        if a.only and name not in a.only.split(','):
            continue
        x = fn()
        wav = tmpdir / f'{name}.wav'
        sf.write(wav, x.T if x.ndim == 2 else x, SR, subtype='PCM_24')
        tmp = out / f'{name}.tmp.opus'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(wav), '-c:a', 'libopus', '-b:a', '96k', '-vbr', 'on',
                        '-application', 'audio', '-map_metadata', '-1', str(tmp)], check=True)
        data = tmp.read_bytes()
        h = hashlib.sha256(data).hexdigest()
        for old in out.glob(f'{name}-*.opus'):
            old.unlink()
        final = out / f'{name}-{h[:10]}.opus'
        tmp.replace(final)
        manifest[name] = dict(file=final.name, bytes=len(data), sha256=h, seconds=round(x.shape[-1] / SR, 3), channels=1 if x.ndim == 1 else 2)
        print(f'{name}: {manifest[name]["seconds"]} s, {len(data)} bytes')
    man_path.write_text(json.dumps(manifest, indent=2) + '\n')


if __name__ == '__main__':
    main()
