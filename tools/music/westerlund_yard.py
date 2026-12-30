#!/usr/bin/env python3
"""Put the new sounds and songs onto the shipyard page, beside the old ones. It adds; it takes nothing away and renames nothing, so each mark keeps its key.

  python3 tools/music/westerlund_yard.py --page DIR --old DIR --new DIR --songs DIR --out DIR

--page   audio/pack.json and audio/music.json of the page as it is
--old    the packs of the page that hold the sounds that are replaced (audio/pack/*.mp3); the script says which ones are missing
--new    the sounds of the fight (tools/music/storm_game.py, storm_fall.py), <name>-<take>.mp3, and its sounds.json (leads)
--songs  <id>.mp3 of each song in tools/music/yard_songs.json
Writes OUT/audio/pack/new-<n>.mp3, OUT/audio/pack.json (the old rows unchanged, then the new ones), OUT/audio/music/song-<id>.mp3, OUT/audio/music.json, and OUT/sound-now.js.

sound-now.js: which old file of a film or a ship is played as which new one: old file -> [new file, how much louder, seconds to leave out of its start (below 0: to wait)].
A new sound is as loud as the old one at its loudest 400 ms, and its blow comes at the same moment, so films keep their timing and their mix.
From far away, through the hull, and a beam that goes on: made here from the new sound, because the fight makes these three by itself while it plays.
"""
import argparse
import json
import pathlib
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from scipy.signal import butter, fftconvolve, lfilter, sosfilt

SR = 48000
KINDS = {"rail": "rail-{}-M", "spine": "rail-{}-L", "laser": "beam-{}-S", "beam": "beam-{}-L", "cells": "missiles-{}-M"}
NAMED = {"beam-exu-M": "beam-exu", "beam-exu-L": "great-exu", "beam-cng-S": "beam-cng", "beam-cng-M": "heavy-cng", "rail-exu-M": "slug-exu", "rail-exu-L": "siege-exu", "missiles-exu-M": "missile-exu"}  # as in lock-ears.js
# old family -> new sounds that take turns
SWAP = {
    "rail": ["rail-std-M"], "spine": ["rail-std-L"], "laser": ["beam-std-S"], "siege": ["beam-std-L"], "launch": ["missiles-std-M"], "cold": ["missile-b"], "auto": ["gun-std-M"], "flak": ["gun-std-S"],
    "shield": ["wall", "ice", "field"], "fall": ["tear", "ice-breaks", "field-breaks"], "hull": ["bite"], "impact": ["bite"], "tear": ["piece"], "death": ["death", "silence"], "reactor": ["keel"],
    "uiclance": ["beam-uic-L"], "asineedle": ["rail-asi-S"], "asicut": ["beam-asi-M"], "asivolley": ["missiles-asi-M"], "cngshot": ["beam-cng-L"], "cngslug": ["rail-cng-L"],
    **{f + k: [n.format(f)] for f in ("exu", "jsn", "spc", "nmb", "uic", "gfd", "mma", "cng") for k, n in KINDS.items()},
}
BEAT = 1.3333  # s: the flak of the films (sound-cues.js)


def read(b):
    x = subprocess.run(["ffmpeg", "-v", "error", "-i", "pipe:0", "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], input=b, capture_output=True, check=True).stdout
    return np.frombuffer(x, "f4").reshape(-1, 2).T.astype(float)


def write(x, path, rate="160k"):
    x = x * min(1, .89 / max(1e-9, np.abs(x).max()))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "pipe:0", "-map_metadata", "-1", "-b:a", rate, str(path)], input=x.T.astype("f4").tobytes(), check=True)


def loud(x):
    """The loudest 400 ms in LUFS (BS.1770 weighting)."""
    y = lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585], x); y = lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], y); p = (y ** 2).sum(0); n = int(.4 * SR)
    c = np.concatenate([[0], np.cumsum(np.pad(p, (0, max(0, n - p.size))))]); return -.691 + 10 * np.log10(max(1e-9, (c[n:] - c[:-n]).max() / n))


def blow(x):
    """The second when the sound really comes: the first 10 ms that are within 8 dB of the loudest 10 ms."""
    n = int(.01 * SR); p = (x ** 2).sum(0); p = p[:p.size // n * n].reshape(-1, n).mean(1); return float(np.argmax(p > p.max() * 10 ** -.8) * .01)


def band(x, f, kind, order=2): return sosfilt(butter(order, f, kind, fs=SR, output="sos"), x)


def far(x, seed):
    """Kilometres away: dull, and its echo is longer than itself."""
    r = np.random.default_rng(seed); n = int(1.8 * SR); tail = r.standard_normal((2, n)) * np.exp(-np.arange(n) / SR / .42); tail = band(tail, 700, "lowpass"); tail /= np.sqrt((tail ** 2).sum(1, keepdims=True))
    y = band(x, 1100, "lowpass", 1); y = np.pad(y, ((0, 0), (0, n))); y = y + .8 * fftconvolve(y, tail, axes=1)[:, :y.shape[1]]; k = int(.4 * SR); y[:, -k:] *= np.linspace(1, 0, k); return band(y, 35, "highpass")


def inside(x):
    """Through the hull: no air, only what the frame carries, and two notes of the frame."""
    y = band(x, 650, "lowpass", 2); ring = sum(g * band(x, (f * .94, f * 1.06), "bandpass", 1) for f, g in ((118, .9), (236, .6), (505, .35))); return band(y + ring, 32, "highpass")


def steady(x, a, b, sec, seed):
    """A beam that goes on: pieces from the even part, in changing order, each over the end of the one before."""
    r = np.random.default_rng(seed); k = int(.12 * SR); e = np.sqrt(fftconvolve((x ** 2).sum(0), np.ones(k) / k, "same").clip(1e-9)); x = x / np.maximum(e, e.max() * .02) * .12  # as loud at each moment, or it throbs
    g = int(.62 * SR); half = g // 2; w = np.sin(np.linspace(0, np.pi, g, endpoint=False)); y = np.zeros((2, int(sec * SR) + g)); lo, hi = int(a * SR), int(b * SR) - g; was = -9e9
    for at in range(0, y.shape[1] - g, half):
        s = max((int(r.integers(lo, hi + 1)) for _ in range(4)), key=lambda q: min(abs(q - was), half)); was = s; y[:, at:at + g] += x[:, s:s + g] * w
    return y[:, half:int(sec * SR)]


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    for k in ("page", "old", "new", "songs", "out"):
        p.add_argument(f"--{k}", required=True, type=pathlib.Path)
    p.add_argument("--beams", type=pathlib.Path, help="folder with a long beam-std-S.mp3 and beam-std-L.mp3 (storm_arms.py), for the beam that goes on")
    p.add_argument("--mb", type=float, default=1.0)
    a = p.parse_args(); here = pathlib.Path(__file__).parent
    rows = json.loads((a.page / "audio/pack.json").read_text("utf-8")); at = {r["file"]: r for r in rows}; tmp = a.out / "made"; tmp.mkdir(parents=True, exist_ok=True); (a.out / "audio/pack").mkdir(parents=True, exist_ok=True); (a.out / "audio/music").mkdir(exist_ok=True)
    if any(r["file"].startswith("new/") for r in rows): sys.exit("the page has the new sounds already: take its pack.json from before")
    names = {}  # name: its takes
    for f in sorted(a.new.glob("*.mp3")):
        n, _, t = f.stem.rpartition("-")
        if not n.startswith("music") and t.isdigit(): names.setdefault(n, []).append(f)
    lead = json.loads((a.new / "sounds.json").read_text())["lead"]; real = lambda n: NAMED.get(n, n)
    want = [r["file"][:-4] for r in rows if r["sound"].startswith("heavy-") and r["sound"][6:].replace("-far", "").replace("-hold", "") in SWAP]
    lost = sorted({at[f"{f}.mp3"]["pack"] for f in want if not (a.old / f"{at[f'{f}.mp3']['pack']}.mp3").is_file()})
    if lost: sys.exit(f"--old lacks {' '.join(lost)}")
    packs = {q: (a.old / f"{q}.mp3").read_bytes() for q in {at[f"{f}.mp3"]["pack"] for f in want}}
    def old(f): r = at[f"{f}.mp3"]; return read(packs[r["pack"]][r["at"][0]:r["at"][0] + r["at"][1]])
    cache = {}
    def new(f):
        if f not in cache: cache[f] = read(f.read_bytes())
        return cache[f]
    now, takes = {}, {}
    def one(f):
        fam, world, i = f.split("-", 1)[1].split("."); i = int(i) - 1; far_, hold = fam.endswith("-far"), fam.endswith("-hold"); fam = fam.replace("-far", "").replace("-hold", ""); k = sorted(SWAP); seed = [k.index(fam), i, ord(world)]
        l = [t for n in SWAP[fam] for t in names[real(n)]]
        if fam in ("shield", "fall", "death"): l = [names[n][q] for q in range(3) for n in SWAP[fam] if q < len(names[n])][:4]  # the kinds take turns
        if fam == "impact": l = l[2:] + l[:2]
        if world == "A" and not hold: l = l[:2]
        src = l[i % len(l)]; x = old(f); n = src.stem.rpartition("-")[0]
        if not (far_ or hold or world == "A"):
            y = new(src); first = lead.get(n, blow(y)); return f, f"new/{src.stem}", loud(x) - loud(y), first - blow(x), len(l)
        name = f"{fam}{'-far' if far_ else '-on' if hold else ''}{'-inside' if world == 'A' else ''}-{i + 1}"
        if hold and fam == "flak": y = np.zeros((2, int(5 * BEAT * SR))); [y.__setitem__((slice(None), slice(int(q * BEAT * SR), int(q * BEAT * SR) + min(z.shape[1], y.shape[1] - int(q * BEAT * SR)))), y[:, int(q * BEAT * SR):int(q * BEAT * SR) + z.shape[1]] + z[:, :y.shape[1] - int(q * BEAT * SR)]) for q in range(5) for z in [new(l[q % len(l)])]]
        elif hold: b = read((a.beams / f"{SWAP[fam][0]}.mp3").read_bytes()); y = steady(b, *((.06, .74) if fam == "laser" else (.3, 1.6)), 6.2, seed)
        else: y = new(src)
        if world == "A": y = inside(y)
        if far_: y = far(y, seed)
        write(y, tmp / f"{name}.mp3"); z = read((tmp / f"{name}.mp3").read_bytes()); return f, f"new/{name}", loud(x) - loud(z), 0 if hold or far_ else blow(z) - blow(x), len(l)
    with ThreadPoolExecutor(8) as ex:
        for f, n, db, cut, k in ex.map(one, want):
            top = np.abs(new(a.new / f"{n[4:]}.mp3") if (a.new / f"{n[4:]}.mp3").is_file() else read((tmp / f"{n[4:]}.mp3").read_bytes())).max(); now[f] = [n, round(min(10 ** (db / 20), 1.3 / top), 3), round(cut, 2) if abs(cut) >= .02 else 0]
            if f.endswith(".B.1") and "-far" not in f and "-hold" not in f: takes[f[6:-4]] = min(k, sum(q.startswith(f[:-1]) for q in want))
    # ---------- the packs. What belongs together lies together, so that one ship asks for few files
    order = [f for n in sorted(names, key=lambda q: (q.split("-")[1] if q.count("-") and q.split("-")[1] in WHO else "", q)) for f in names[n]] + sorted(tmp.glob("*.mp3")); out, buf, k = [], bytearray(), 1
    for f in order:
        b = f.read_bytes(); n, _, t = f.stem.rpartition("-")
        if buf and len(buf) + len(b) > a.mb * 1e6: (a.out / f"audio/pack/new-{k}.mp3").write_bytes(buf); buf = bytearray(); k += 1
        out.append({"sound": f"new-{n}", "title": n, "world": "B", "version": int(t), "file": f"new/{f.stem}.mp3", "seconds": round((cache[f] if f in cache else read(b)).shape[1] / SR, 2), "idea": "", "group": "new", "made": f.parent == tmp, "pack": f"new-{k}", "at": [len(buf), len(b)]}); buf += b
    (a.out / f"audio/pack/new-{k}.mp3").write_bytes(buf); text = "[\n" + ",\n".join(json.dumps(r, ensure_ascii=False) for r in rows + out) + "\n]\n"; (a.out / "audio/pack.json").write_text(text, "utf-8")
    js = ["// Made by tools/music/westerlund_yard.py: do not change it here. Which new sound the shipyard plays in the place of an old one: old file -> [new file, how much louder, seconds left out of its start (below 0: it waits)].", "// The old files stay in the pack: the Sounds tab plays them in its archive.", "export const NOW = {"]
    js += [f"  '{f}': ['{v[0]}', {v[1]:g}, {v[2]:g}]," for f, v in now.items()] + ["};", "// versions of a sound in a film, where it is not the number of the old set", "export const TAKES = { " + ", ".join(f"{k}: {v}" for k, v in takes.items()) + " };", ""]
    (a.out / "sound-now.js").write_text("\n".join(js), "utf-8")
    # ---------- the songs
    M = json.loads((a.page / "audio/music.json").read_text("utf-8"))
    for s in json.loads((here / "yard_songs.json").read_text("utf-8")):
        b = (a.songs / f"{s['id']}.mp3").read_bytes(); (a.out / f"audio/music/song-{s['id']}.mp3").write_bytes(b); M.append({"cue": f"song-{s['id']}", "title": s["title"], "direction": "line-of-battle" if s["combat"] else "cold-frontier", "file": f"music/song-{s['id']}.mp3", "bpm": s["bpm"], "key": s["key"], "seconds": round(read(b).shape[1] / SR, 2), "combat": s["combat"], "idea": s["idea"], "form": "full", "shelf": s["shelf"], "said": s["said"]})
    (a.out / "audio/music.json").write_text("[\n" + ",\n".join(json.dumps(m, ensure_ascii=False) for m in M) + "\n]\n", "utf-8")
    print(f"{len(names)} new sounds, {len(out)} files in {k} packs, {sum(r['at'][1] for r in out) / 1e6:.1f} MB; {len(now)} old files play as new ones; {len(M)} tracks")


WHO = {"std", "exu", "jsn", "spc", "nmb", "uic", "gfd", "mma", "cng", "asi", "xft"}
if __name__ == "__main__":
    main()
