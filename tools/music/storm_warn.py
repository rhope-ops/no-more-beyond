#!/usr/bin/env python3
"""The four warning sounds of the firing solution (previews/westerlund/lock-ears.js): what no dodge answers. Made by code, no recording in them.

  python3 tools/music/storm_warn.py OUT      writes OUT/<name>-<take>.mp3 and prints their loudness as JSON, for sounds/sounds.json

An ordinary shot is a charge that climbs from 180 to 890 Hz ("flare"). So none of these climbs, and each has a form of its own:
  seeks   one tooth of a ratchet, hard and bright (1 to 4 kHz). Missiles are on their way. The game repeats it faster the nearer they are
  nears   two teeth and a hiss. The same missiles, from the moment on when decoys work
  spools  a deep growl that rolls three times in a second (45 to 300 Hz), without an end. A great gun charges
  bears   the same metal, loud and torn, ten beats in a second, without an end. Its aim stands
The numbers are the loudest 400 ms in LUFS (ffmpeg, ebur128). They say nothing about how it sounds: that is for the ear. Needs numpy, scipy and ffmpeg."""
import argparse, json, re, subprocess, tempfile, wave
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000


def t(s): return np.arange(round(s * SR)) / SR
def band(x, a, b, order=2): return sosfilt(butter(order, [a, b], 'band', fs=SR, output='sos'), x)
def put(out, x, at=0.0, k=1.0): i = round(at * SR); n = min(len(x), len(out) - i); out[i:i + n] += k * x[:n]


def tooth(r, low, high, ring, weight):
    """A piece of hard steel falls into its place: modes of a small plate, the click of the contact, and a little weight under it."""
    x = t(.16); f = np.exp(r.uniform(np.log(low), np.log(high), 42)); y = sum((q / low) ** -.35 * np.sin(2 * np.pi * q * x + r.uniform(0, 6.28)) * np.exp(-6.9 * x / (ring * (low / q) ** .4)) for q in f) / 3
    click = band(r.standard_normal(len(x)), 2200, 7000) * np.exp(-x / .0022); thump = np.sin(2 * np.pi * 210 * x * np.exp(-x / .09)) * np.exp(-x / .016)
    y = (y + .7 * click + weight * thump) * np.minimum(1, x / .0006); return y / np.abs(y).max()


def seeks(r): out = np.zeros(round(.2 * SR)); put(out, tooth(r, 1100, 4200, .055, .2)); return out


def nears(r):
    out = np.zeros(round(.32 * SR)); put(out, tooth(r, 1100, 4200, .05, .2), 0, .7); put(out, tooth(r, 850, 3600, .08, .4), .062)
    x = t(.2); put(out, band(r.standard_normal(len(x)), 1500, 5200) * np.exp(-x / .05) * np.minimum(1, x / .01), .07, .5); return out


def growl(r, secs, base, beats, deep, middle, torn, hard):
    """Overtones of one shaft that runs uneven. Everything in it fits a whole number of times into the loop, so it has no end."""
    x = t(secs); k0 = round(base * secs); wob = sum(a * np.sin(2 * np.pi * n * x / secs + r.uniform(0, 6.28)) for n, a in ((1, .5), (2, .35), (5, .15))); y = np.zeros(len(x))
    for h in range(1, int(middle * 6 / base)):
        q = h * base; a = 1 / ((middle / q) ** 1.1 + (q / middle) ** 1.5); n1, n2 = r.integers(1, 9, 2); y += a * (1 + .5 * np.sin(2 * np.pi * n1 * x / secs + r.uniform(0, 6.28)) * np.sin(2 * np.pi * n2 * x / secs)) * np.sin(2 * np.pi * h * k0 * x / secs + h * .5 * wob + r.uniform(0, 6.28))
    roll = .5 + .5 * np.cos(2 * np.pi * beats * x); y = y / y.std() * (1 - deep + deep * roll ** hard); y = np.tanh(torn * y) if torn else y; return y / np.abs(y).max()


# middle: the overtones are loudest here, high enough for a small speaker
SOUNDS = {'seeks': (3, seeks), 'nears': (3, nears), 'spools': (1, lambda r: growl(r, 3.0, 47, 3, .55, 170, 0, 1)), 'bears': (1, lambda r: growl(r, 2.0, 94, 10, .8, 520, .9, 1.6))}


def loud(path):
    """The loudest 400 ms. A short sound gets silence round it, and a loop its own repeat."""
    s = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(path), '-af', 'apad=pad_dur=1,ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return max(float(q) for q in re.findall(r'M:\s*(-?[\d.]+)', s))


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); p.add_argument('out', type=Path); p.add_argument('--wav', action='store_true', help='keep the wav files too'); o = p.parse_args(); o.out.mkdir(parents=True, exist_ok=True); has = {}
    for i, (name, (takes, make)) in enumerate(SOUNDS.items()):
        for k in range(takes):
            y = make(np.random.default_rng(100 * i + k + 7)) * .7; mp3 = o.out / f'{name}-{k + 1}.mp3'
            with tempfile.TemporaryDirectory() as d:
                w = (o.out if o.wav else Path(d)) / f'{name}-{k + 1}.wav'
                with wave.open(str(w), 'wb') as q: q.setnchannels(1); q.setsampwidth(2); q.setframerate(SR); q.writeframes((np.clip(y, -1, 1) * 32767).astype('<i2').tobytes())
                subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(w), '-c:a', 'libmp3lame', '-b:a', '128k', '-map_metadata', '-1', '-fflags', '+bitexact', str(mp3)], check=True)
            has.setdefault(name, []).append(round(loud(mp3), 1))
    print(json.dumps(has))


if __name__ == '__main__': main()
