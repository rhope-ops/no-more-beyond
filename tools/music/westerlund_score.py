#!/usr/bin/env python3
"""Westerlund score, second edition: every piece written new, on the sound engine in westerlund_voices.py.

  python3 tools/music/westerlund_score.py --only last-beacon,knife-range [--out DIR]   render, measure, add to DIR/music.json
  python3 tools/music/westerlund_score.py --score [--only NAME] [--pics DIR]           check the notes only (seconds, no sound)
  python3 tools/music/westerlund_score.py --check                                      compare each melody with every older theme in the repo
  python3 tools/music/westerlund_score.py --list

Writes DIR/music/<piece>.mp3 (44.1 kHz stereo, under 1.8 MB) and replaces or adds the rows of these files in DIR/music.json; other
rows stay. DIR is previews/westerlund/audio (git ignores it). --pics writes a piano roll, a spectrogram and measure.json there.
Needs numpy, scipy, numba, pyloudnorm, Pillow, matplotlib (only for --pics) and ffmpeg. A piece takes about 20 to 40 s on 4 cores.

How music is written here: `tune` text is NOTE:beats with `r` for silence and `|` at each bar line (a wrong bar length is an error).
Chord text is SYMBOL:beats. voices() leads the chord notes from one chord to the next with the least movement, keeps them below the
melody and away from its semitones. Each track has a level in dB that holds while it plays (K-weighted), so the numbers in a piece
are the balance; `auto` moves a track by bar. A piece is a ring: its end runs into its start.

Score check: `rub` = two parts a semitone or a minor ninth apart on a beat for half a beat or more, unless both notes belong to the
chord; `out` = melody notes outside the scale; `strong` = share of melody notes on beats 1 and 3 that belong to the chord; `leap` =
largest melody step in semitones; `range` = lowest and highest melody note. Sound check, from the decoded MP3: `lufs`, `tp` (true
peak), `seam` (jump from the last to the first sample, in units of the 99.9th percentile step), `clicks` (single steps that stand far
out of their surroundings), `bands` (share of the energy in dB: sub <60, low <200, mid <800, high <3000, air above), `mel` (melody
against all other tracks inside the melody's band, dB, in eight parts of the piece), `arc` (loudness in 16 parts). These numbers show
level, balance and mistakes. They do not show that a piece sounds good.
"""
import argparse, itertools, json, os, re, subprocess, sys, zlib
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
from scipy import fft as sf
from scipy.ndimage import median_filter, uniform_filter1d
sys.path.insert(0, str(Path(__file__).resolve().parent))
import westerlund_voices as V

SR, amp, Ctl = V.SR, V.amp, V.Ctl
ROOT = Path(__file__).resolve().parents[2]
PC = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
NAMES = ('C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B')
SCALES = {'minor': (0, 2, 3, 5, 7, 8, 10), 'harmonic': (0, 2, 3, 5, 7, 8, 10, 11), 'dorian': (0, 2, 3, 5, 7, 9, 10), 'phrygian': (0, 1, 3, 5, 7, 8, 10), 'major': (0, 2, 4, 5, 7, 9, 11),
          'lydian': (0, 2, 4, 6, 7, 9, 11), 'mixolydian': (0, 2, 4, 5, 7, 9, 10)}
QUAL = {'': (0, 4, 7), 'm': (0, 3, 7), '5': (0, 7), 'maj7': (0, 4, 7, 11), 'm7': (0, 3, 7, 10), '7': (0, 4, 7, 10), 'maj9': (0, 4, 7, 11, 2), 'm9': (0, 3, 7, 10, 2), 'add9': (0, 4, 7, 2), 'madd9': (0, 3, 7, 2),
        '6': (0, 4, 7, 9), 'm6': (0, 3, 7, 9), 'sus4': (0, 5, 7), 'sus2': (0, 2, 7), '7sus4': (0, 5, 7, 10), 'maj7#11': (0, 4, 6, 11), '#11': (0, 4, 7, 6), 'mmaj7': (0, 3, 7, 11), 'dim': (0, 3, 6), 'dim7': (0, 3, 6, 9),
        'm7b5': (0, 3, 6, 10), 'aug': (0, 4, 8), '7b9': (0, 4, 7, 10, 1), '9': (0, 4, 7, 10, 2), 'mb6': (0, 3, 7, 8)}


# ============================================================ text to notes
def pc(s):
    return (PC[s[0]] + s.count('#') - s[1:].count('b')) % 12


def midi(s):
    m = re.fullmatch(r'([A-G][#b]*)(-?\d)', s)
    return PC[m[1][0]] + m[1].count('#') - m[1][1:].count('b') + 12 * int(m[2]) + 12


def tune(text, bar=0, v=.8, up=0, beats=4):
    """'F#3:1 B3:2 | ...' -> [(beat, beats, midi, vel)]. `!.5` sets a loudness factor."""
    out, t = [], 0.0
    for k, part in enumerate(text.split('|')):
        for tok in part.split():
            name, rest = tok.split(':')
            d, _, w = rest.partition('!')
            if name != 'r':
                out.append((bar * beats + t, float(d), midi(name) + up, v * float(w or 1)))
            t += float(d)
        if abs(t / beats - round(t / beats)) > 1e-6:
            raise ValueError(f'bar line {k + 1} of "{text[:40]}..." stands at beat {t}')
    return out


def chords(text, bar=0, beats=4):
    """'Bm:4 | G/B:4' -> [(beat, beats, bass pitch class, pitch classes, symbol)]"""
    out, t = [], 0.0
    for part in text.split('|'):
        for tok in part.split():
            s, d = tok.rsplit(':', 1)
            m = re.fullmatch(r'([A-G][#b]?)([^/]*)(?:/([A-G][#b]?))?', s)
            r = pc(m[1])
            out.append((bar * beats + t, float(d), pc(m[3]) if m[3] else r, tuple((r + q) % 12 for q in QUAL[m[2]]), s))
            t += float(d)
        if abs(t / beats - round(t / beats)) > 1e-6:
            raise ValueError(f'chord bar line in "{text[:40]}" stands at beat {t}')
    return out


def near(p, m):
    """The note of pitch class p that is nearest to m."""
    return min((p + 12 * o for o in range(10)), key=lambda x: (abs(x - m), x))


def voices(ch, lo, hi, n=4, mel=(), start=None):
    """Voice leading: n parts through the chords. Returns one list of notes for each part; a note that stays is held."""
    states = []
    for b, d, _, pcs, s in ch:
        pool = [m for m in range(lo, hi + 1) if m % 12 in pcs]
        heard = [m for t, e, m, _ in mel if t < b + d and t + e > b and e >= .9]
        low = min(heard) if heard else 200
        opts = []
        for c in itertools.combinations(pool, n):
            g = np.diff(c)
            if len(g) and (g.min() < 2 or g[1:].max(initial=0) > 9 or g[0] > 14 or (c[0] < 50 and g[0] < 6)):
                continue
            have = {m % 12 for m in c}
            cost = 5 * (min(n, len(pcs)) - len(have)) + (6 if len(pcs) > 2 and pcs[1] not in have else 0) + (3 if len(pcs) > 3 and pcs[3] not in have else 0)
            cost += 1.5 * int((g < 3).sum()) + sum(7 for m in c for h in heard if abs(m - h) in (1, 11, 13)) + sum(5 for m in c if m > low) + .08 * abs(sum(c) / n - (lo + hi) / 2)
            opts.append((cost, c))
        if not opts:
            raise ValueError(f'no voicing of {s} with {n} parts in {lo}..{hi}')
        states.append(sorted(opts)[:160])
    cost, back = [np.array([c + (sum(abs(a - b) for a, b in zip(v, start)) if start else 0) for c, v in states[0]])], []
    for s0, s1 in zip(states, states[1:]):
        A, B = np.array([v for _, v in s0]), np.array([v for _, v in s1])
        mv = B[:, None] - A[None]
        w = np.abs(mv).sum(2) + 2.0 * np.clip(np.abs(mv) - 4, 0, None).sum(2)
        for i, j in itertools.combinations(range(n), 2):  # parallel fifths and octaves
            iv = (A[:, j] - A[:, i]) % 12
            same = ((B[:, j] - B[:, i]) % 12)[:, None] == iv[None]
            w = w + 6 * (same & np.isin(iv, (0, 7))[None] & (mv[:, :, i] == mv[:, :, j]) & (mv[:, :, i] != 0))
        tot = w + cost[-1][None] + np.array([c for c, _ in s1])[:, None]
        back.append(tot.argmin(1)); cost.append(tot.min(1))
    k, path = int(cost[-1].argmin()), []
    for i in range(len(states) - 1, -1, -1):
        path.append(states[i][k][1])
        k = int(back[i - 1][k]) if i else 0
    path.reverse()
    parts = []
    for q in range(n):
        line = []
        for (b, d, *_), v in zip(ch, path):
            if line and line[-1][2] == v[q] and abs(line[-1][0] + line[-1][1] - b) < 1e-6:
                line[-1][1] += d
            else:
                line.append([b, d, v[q], .8])
        parts.append([tuple(x) for x in line])
    return parts


def bass(ch, around, every=None, hold=1.0, v=.8):
    """Bass notes under the chords: held, or struck again each `every` beats."""
    return [(b + k, min(every or d, d - k) * hold, near(r, around), v) for b, d, r, *_ in ch for k in (np.arange(0, d, every) if every else (0,))]


def run(ch, order, step, lo, hi, vel=(1,), hold=.9):
    """A figure over the chord notes between lo and hi; `order` picks them by number."""
    out, k = [], 0
    for b, d, _, pcs, _ in ch:
        pool = [m for m in range(lo, hi + 1) if m % 12 in pcs]
        for i in range(int(round(d / step))):
            q = order[i % len(order)]
            if q is not None:
                out.append((b + i * step, step * hold, pool[q % len(pool)], vel[i % len(vel)]))
    return out


# ============================================================ a piece
class Piece:
    def __init__(self, name, title, bpm, bars, key, scale, idea, combat=False, beats=4, carries='', target=-16.0, air=0.0, kind=None):
        self.name, self.title, self.key, self.idea, self.combat, self.carries, self.target, self.air = name, title, key, idea, combat, carries, target, air
        self.bar, self.bars, self.beats, self.scale = beats, bars, bars * beats, scale  # scale: [(from bar, 'F#', 'minor'), ...]
        self.n = sf.next_fast_len(int(self.beats * 60 / bpm * SR), real=True)
        self.spb = self.n / self.beats
        self.bpm, self.sec, self.kind = bpm, self.spb / SR, kind or ('line-of-battle' if combat else 'cold-frontier')
        self.tracks, self.harm, self.cuts, self.hull, self.row, self.fixed, self.beatmap = {}, [], [], None, {}, None, []

    def track(self, name, db, inst=None, pan=0.0, room='hall', wet=-12, echo=None, auto=None, eq=(), duck=0.0, melody=False, sweep=None, chorus=False, width=1.0, drum=False, loose=.008, sat=0.0, bend=None, **kw):
        """bend: options for the phrase curves (attack, release, glide, dip, swell, vib_wait, scoop, fall). kw goes to the instrument."""
        self.tracks[name] = dict(db=db, inst=inst, pan=pan, room=room, wet=wet, echo=echo, auto=auto, eq=eq, duck=duck, melody=melody, sweep=sweep, chorus=chorus, width=width, drum=drum, loose=loose, sat=sat, bend=bend or {}, kw=kw, notes=[])
        return name

    def play(self, track, notes, v=1.0):
        self.tracks[track]['notes'] += [(b % self.beats, d, m, q * v) for b, d, m, q in notes]

    def parts(self, track, lines, v=1.0):
        """Several lines on one track, each a voice of its own."""
        for ln in lines:
            self.play(track, ln, v)
            self.tracks[track].setdefault('split', []).append([(b % self.beats, d, m, q * v) for b, d, m, q in ln])

    def raw(self, track, beat, fn):
        """A sound that is not a note of an instrument: fn(seed) returns it."""
        self.tracks[track].setdefault('raw', []).append((beat % self.beats, fn))

    def harmony(self, text, bar=0):
        c = chords(text, bar, self.bar)
        self.harm += c
        return c

    def steps(self, track, bars, pattern, note, v=1.0, per=4):
        """Drum steps: 'x..o' with X 1.0, x .8, o .5, `-` .3, `.` nothing; one character for each step, `per` steps to the beat."""
        vel = {'X': 1.0, 'x': .8, 'o': .5, '-': .3}
        pats = pattern if isinstance(pattern, (list, tuple)) else [pattern]
        for i, bar in enumerate(bars):
            s = pats[i % len(pats)].replace(' ', '')
            self.play(track, [(bar * self.bar + k / per, .2, note, vel[c] * v) for k, c in enumerate(s) if c in vel])

    # -------------------------------------------------------- sound
    def _track(self, name):
        t, inst = self.tracks[name], self.tracks[name]['inst']
        out, r = np.zeros((2, self.n), np.float32), np.random.default_rng(zlib.crc32(f'{self.name}/{name}'.encode()))
        jobs = []
        if t.get('raw'):
            jobs, make = t['raw'], lambda j, s: j[1](s)
        elif getattr(inst, 'line', False):
            for ln in t.get('split') or [t['notes']]:
                phrase = []
                for x in sorted(ln) + [None]:
                    if phrase and (x is None or abs(phrase[-1][0] + phrase[-1][1] - x[0]) > .02):
                        b0 = phrase[0][0]
                        jobs.append((b0, [((b - b0) * self.sec, d * self.sec, m, v) for b, d, m, v in phrase]))
                        phrase = []
                    if x:
                        phrase.append(x)
            make = lambda j, s: inst(Ctl(j[1], **t['bend']), s, **t['kw'])
        else:
            jobs = [(b, (m, d * self.sec, v)) for b, d, m, v in sorted(t['notes'])]
            make = lambda j, s: inst(*j[1], s, **t['kw'])
        seeds, late = r.integers(1, 1 << 30, len(jobs)), r.normal(0, t['loose'], len(jobs)).clip(-.02, .02)
        with ThreadPoolExecutor(4) as ex:
            for (b, _), lag, x in zip(jobs, late, ex.map(make, jobs, map(int, seeds))):
                i, k = int(b * self.spb + lag * SR) % self.n, 0
                while k < x.shape[1]:
                    m = min(self.n - i, x.shape[1] - k)
                    out[:, i:i + m] += x[:, k:k + m]
                    i, k = 0, k + m
        return out

    def curve(self, pts):
        """[(bar, value), ...] as a curve on the ring."""
        b = np.array([p[0] for p in pts], float) * self.bar * self.spb
        return np.interp(np.arange(0, self.n, 64), b, [p[1] for p in pts], period=self.n + 1).repeat(64)[:self.n].astype(np.float32)

    def _finish(self, name, x, pump):
        t = self.tracks[name]
        if t['eq']:
            x = V.ring_eq(x, *t['eq'])
        if t['sat']:
            x = V.drive(x / (np.abs(x).max() + 1e-9), t['sat'])
        if t['sweep']:
            pre = SR
            f = np.exp(self.curve([(b, np.log(h)) for b, h in t['sweep']])).astype(np.float64)
            x = V._svf(np.concatenate([x[:, -pre:], x], 1), np.concatenate([f[-pre:], f]), .8, 0)[:, pre:]
        if t['chorus']:
            x = V._chorus(x, .45, 130.0, 260.0, len(name))
        if t['width'] != 1:
            m, s = x.mean(0), (x[0] - x[1]) / 2 * t['width']
            x = np.stack([m + s, m - s])
        x = x * np.array([[np.cos((t['pan'] + 1) * np.pi / 4)], [np.sin((t['pan'] + 1) * np.pi / 4)]], np.float32) * 1.414
        x = x * amp(t['db'] - V.loudness(x))
        if t['auto']:
            x = x * (10 ** (self.curve(t['auto']) / 20)).astype(np.float32)
        if t['duck']:
            x = x * (1 - t['duck'] * pump)
        return x.astype(np.float32)

    def render(self):
        """Returns the mastered ring and the finished tracks (dry plus room), for the measurement."""
        pump = np.zeros(self.n, np.float32)
        for b, _, _, v in self.tracks.get('kick', {}).get('notes', []) or self.beatmap:  # a layer without drums gives way to the kick of the core
            i, w = int(b * self.spb), int(.24 * SR)
            k = np.arange(i, i + w) % self.n
            pump[k] = np.maximum(pump[k], min(1, v * 1.1) * (np.linspace(1, 0, w) ** 1.5))
        pump = uniform_filter1d(pump, 180, mode='wrap')
        sends = {}
        def one(name):
            t = self.tracks[name]
            x = self._finish(name, self._track(name), pump)
            return x + amp(t['echo'][1]) * V.echo(x, int(t['echo'][0] * self.spb)) if t['echo'] else x
        live = [k for k, t in self.tracks.items() if t['notes'] or t.get('raw')]
        with ThreadPoolExecutor(3) as ex:
            done = dict(zip(live, ex.map(one, live)))
        for name in live:
            if self.tracks[name]['wet'] is not None:
                sends.setdefault(self.tracks[name]['room'], {})[name] = amp(self.tracks[name]['wet'])
        mel = [k for k in done if self.tracks[k]['melody']]
        wet, own = {}, {}  # the room of the melody belongs to the melody
        for room, s in sends.items():
            for keep, dst in ((False, wet), (True, own)):
                part = [done[k] * g for k, g in s.items() if (k in mel) == keep]
                if part:
                    dst[room] = V.convolve(sum(part), room)
        lead = sum(done[k] for k in mel) + sum(own.values()) if mel else None
        if mel:  # the other pitched tracks step back while the melody sounds
            e = np.maximum(uniform_filter1d((lead ** 2).sum(0).astype(np.float64), int(.25 * SR), mode='wrap'), 0)
            back = np.clip(np.sqrt(e / (np.percentile(e[::100], 90) + 1e-12)), 0, 1).astype(np.float32)
            for k in done:
                if k not in mel and not self.tracks[k]['drum']:
                    done[k] = done[k] * (1 - .26 * back)
            for k in wet:
                wet[k] = wet[k] * (1 - .2 * back)
        rest = sum([done[k] for k in done if k not in mel] + list(wet.values()))
        mix = rest + (lead if mel else 0)
        if self.hull:  # the whole mix through a wall: [(bar, Hz), ...]
            f = np.exp(self.curve([(b, np.log(h)) for b, h in self.hull])).astype(np.float64)
            mix = V._svf(np.concatenate([mix[:, -SR:], mix], 1).astype(np.float32), np.concatenate([f[-SR:], f]), .7, 0)[:, SR:]
        for a, z in self.cuts:  # silence written into the piece, in bars
            i, j, f = int(a * self.bar * self.spb), int(z * self.bar * self.spb), int(.012 * SR)
            g = np.ones(self.n, np.float32)
            g[i:j] = 0
            mix = mix * uniform_filter1d(g, f, mode='wrap')
        self.lead, self.rest, self.stems = lead, rest, done
        if self.fixed is not None:  # a layer: the same gain for all layers, so that their sum is the balance of the full mix
            return V.ring_eq(mix.astype(np.float32) * amp(self.fixed), ('hp', 26), ('hs', 8500, self.air))
        return V.master(mix.astype(np.float32), self.target + .4,  # the MP3 encoder takes .4 dB off
                         air=self.air)

    def in_scale(self, b, m):
        s = [x for x in self.scale if x[0] * self.bar <= b + 1e-6]
        return not s or not s[-1][2] or (m - pc(s[-1][1])) % 12 in SCALES[s[-1][2]]


# ============================================================ checks
def score(p):
    mel = sorted((b, d, m, k) for k, t in p.tracks.items() if t['melody'] for b, d, m, _ in t['notes'])
    log = [(b, d, m, k) for k, t in p.tracks.items() if not t['drum'] for b, d, m, _ in t['notes'] if d >= .45]
    at = lambda t: next((set(c[3]) | {c[2]} for c in p.harm if c[0] <= t + .01 < c[0] + c[1]), set())
    rub, seen = [], set()
    for t in np.arange(0, p.beats, 1.0):
        now = [(m, k) for b, d, m, k in log if b <= t + .01 and b + d >= t + .49]
        cs = at(t)
        for (m1, k1), (m2, k2) in itertools.combinations(now, 2):
            g = abs(m1 - m2)
            if g % 12 in (1, 11) and g < 26 and not (m1 % 12 in cs and m2 % 12 in cs) and (t, m1 % 12, m2 % 12) not in seen:
                seen.add((t, m1 % 12, m2 % 12)); seen.add((t, m2 % 12, m1 % 12))
                rub.append(f'{int(t // p.bar)}.{t % p.bar + 1:g}:{k1}/{NAMES[int(m1) % 12]}{int(m1) // 12 - 1}-{k2}/{NAMES[int(m2) % 12]}{int(m2) // 12 - 1}')
    out = [f'{int(b // p.bar)}.{b % p.bar + 1:g}:{NAMES[m % 12]}{m // 12 - 1}' for b, _, m, _ in mel if not p.in_scale(b, m)]
    strong = [m % 12 in at(b) for b, d, m, _ in mel if abs(b % (p.bar / 2 if p.bar == 4 else p.bar)) < .01]
    leap = 0
    for k, t in p.tracks.items():
        if t['melody']:
            s = sorted(t['notes'])
            leap = max([leap] + [abs(y[2] - x[2]) for x, y in zip(s, s[1:]) if abs(x[0] + x[1] - y[0]) < .02])
    return dict(piece=p.name, rub=rub, out=out, strong=round(float(np.mean(strong)), 2) if strong else None, leap=int(leap), range=f'{min(m for *_, m, _ in mel)}..{max(m for *_, m, _ in mel)}' if mel else None, notes=len(mel))


def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, '<f4').reshape(-1, 2).T.copy()


def db(x):
    return 10 * np.log10(np.maximum(x, 1e-14))


def sound(p, y):
    d = np.abs(np.diff(y, axis=1)).max(0)
    step = np.percentile(d, 99.9)
    base = median_filter(d[::1], 441)
    clicks = int(((d > 12 * base + .02) & (np.concatenate([[0], d[:-1]]) < .25 * d) & (np.concatenate([d[1:], [0]]) < .25 * d)).sum())
    S = (np.abs(np.fft.rfft(y.mean(0))) ** 2)
    fr = np.fft.rfftfreq(y.shape[1], 1 / SR)
    edges = (20, 60, 200, 800, 3000, 16000)
    e = np.array([S[(fr >= a) & (fr < b)].sum() for a, b in zip(edges, edges[1:])])
    arc = [round(float(db((q ** 2).mean())), 1) for q in np.array_split(V._k_weight(y), 16, axis=1)]
    m = dict(lufs=round(V.lufs(y), 2), tp=round(V.true_peak(y), 2), seam=round(float(np.abs(y[:, 0] - y[:, -1]).max() / step), 2), clicks=clicks, dc=round(float(np.abs(y.mean(1)).max()), 5),
             bands=dict(zip(('sub', 'low', 'mid', 'high', 'air'), np.round(db(e / e.sum()), 1).tolist())), arc=arc, seconds=round(y.shape[1] / SR, 2), corr=round(float(np.corrcoef(y)[0, 1]), 2))
    if p.lead is not None:
        L, R = [], []
        w, h = 8192, 4096
        k = np.fft.rfftfreq(w, 1 / SR)
        notes = [(b * p.spb, d * p.spb, V.hz(m)) for t in p.tracks.values() if t['melody'] for b, d, m, _ in t['notes'] if d * p.sec > .15]
        parts = [[] for _ in range(8)]
        for b, d, f in notes:
            i = int(b + min(d * .3, .1 * SR)) % (p.n - w)
            q = (k > f * .9) & (k < f * 4.5)
            a, z = [(np.abs(np.fft.rfft(x[:, i:i + w].mean(0) * np.hanning(w)))[q] ** 2).sum() for x in (p.lead, p.rest)]
            parts[int(b / p.n * 8) % 8].append(db(a) - db(z))
        m['mel'] = [round(float(np.median(x)), 1) if x else None for x in parts]
    m['stems'] = {k: round(float(V.loudness(x)), 1) for k, x in p.stems.items()}
    return m


def pictures(p, y, folder):
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    folder.mkdir(parents=True, exist_ok=True)
    fig, ax = plt.subplots(2 if y is not None else 1, 1, figsize=(20, 11 if y is not None else 6), squeeze=False)
    a = ax[0, 0]
    for i, (k, t) in enumerate((k, t) for k, t in p.tracks.items() if not t['drum']):
        c = 'black' if t['melody'] else plt.cm.tab20(i % 20)
        for b, d, m, v in t['notes']:
            a.plot([b / p.bar, (b + d) / p.bar], [m, m], color=c, lw=3 if t['melody'] else 1.6, alpha=min(1, .3 + .7 * v), solid_capstyle='butt')
        a.plot([], [], color=c, label=k)
    a.legend(ncol=8, fontsize=8); a.set_xlim(0, p.bars); a.set_xticks(range(0, p.bars + 1, 4)); a.grid(alpha=.3); a.set_title(f'{p.title} ({p.name})')
    if y is not None:
        ax[1, 0].specgram(y.mean(0) + 1e-9, NFFT=4096, Fs=SR, noverlap=1024, vmin=-140, vmax=-40, cmap='magma'); ax[1, 0].set_yscale('symlog', linthresh=200); ax[1, 0].set_ylim(20, 18000)
    fig.tight_layout(); fig.savefig(folder / f'{p.name}.png', dpi=70); plt.close(fig)


def originality(names):
    """Each melody against every theme of the older scripts. They are read for their notes only."""
    import claude_tracks as T, originality as O, westerlund_music as W, westerlund_themes as H
    refs = {f'{s}/{k}': [(int(round(b * 4)), int(m)) for b, m, *_ in v] for s, fn in T.originality_lines().items() for k, v in fn().items()}
    for k, cells in (('long-fall', W.LFM), ('no-more-beyond', (W.NM, W.NM2)), ('exploration', W.EX), ('turn-planning', (W.TP, W.TP2)), ('fleet-battle', W.FB)):
        refs[k] = [(i * 32 + s, m) for i, c in enumerate(cells) for s, m, _ in c]
    for k, v in H.MOTIF.items():
        refs[f'motif/{k}'] = [(int(round(b * 4)), m) for b, m, *_ in H.tune(v[1])]
    iv = lambda ev: [y - x for (_, x), (_, y) in zip(ev, ev[1:])]
    fail = False
    for n in names:
        p = PIECES[n]()
        for k, t in p.tracks.items():
            if t['melody'] and len(t['notes']) > 6:
                ev = [(int(round(b * 4)), m) for b, _, m, _ in sorted(t['notes'])]
                got, where = max((O.longest_common_run(iv(ev), iv(sorted(r))), q) for q, r in refs.items())
                both, w2 = max((max((x['both'], f'bar {2 * i} of its windows,') for i, x in enumerate(O.compare(ev, r))), q) for q, r in refs.items() if O.windows(r)) if O.windows(ev) else ((0, ''), '')
                both, w3 = both
                run = next((f'{ev[i][0] // (4 * p.bar)}' for i in range(len(ev) - got) if any(iv(ev)[i:i + got] == iv(sorted(refs[where]))[j:j + got] for j in range(len(refs[where])))), '')
                bad = got >= 6 or both >= 4
                fail |= bad
                print(f'{n:16} {k:8} {len(ev):3} notes, {len(refs)} old lines | longest shared run of intervals {got} (bar {run}, {where}) | pitch and rhythm together {both} ({w3} {w2}) | {"FAIL" if bad else "PASS"}')
    return fail


# ============================================================ the pieces
PIECES = {}


def piece(fn):
    PIECES[fn.__name__.replace('_', '-')] = fn
    return fn


@piece
def last_beacon():
    """Main menu. One beacon sounds the same note every four beats while the harmony under it moves, so the note never changes and always
    means something else. The tune climbs one step further each time; it reaches the beacon's note, then passes it, and the beacon is behind us."""
    p = Piece('last-beacon', 'Last Beacon', 64, 40, 'B minor', [(0, 'B', 'harmonic'), (20, 'free', ''), (24, 'B', 'harmonic')],
              'One beacon at the edge of the map keeps calling the same note. A lone tune climbs toward it, a step further each time, and then goes past it.', air=2)
    H = [p.harmony('Bm:16', 0), p.harmony('Bm:4 | Gmaj7:4 | D/F#:4 | A:4 | Bm:4 | Gmaj7:4 | Em9:4 | F#sus4:4', 4), p.harmony('D:4 | F#m7:4 | Gmaj7:4 | A:4 | Bm:4 | Gmaj7:4 | Em9:4 | F#sus4:2 F#:2', 12),
         p.harmony('Cmaj7#11:8 | Gmmaj7:4 | F#sus4:4', 20), p.harmony('Bm:4 | Gmaj7:4 | D:4 | A:4 | Bm:4 | Gmaj7:4 | Em9:4 | D/F#:4 | Em9:4 | F#sus4:2 F#:2', 24), p.harmony('Bm:4 | Gmaj7:4 | Em9:4 | Bm:12', 34)]
    A1 = 'F#3:1 B3:2 C#4:1 | D4:3 B3:1 | A3:3 D4:1 | C#4:4 | F#3:1 B3:2 C#4:1 | D4:2 E4:1 F#4:1 | G4:2 F#4:1 E4:1 | F#4:3.5 r:.5'
    A2 = 'A3:1 D4:2 E4:1 | F#4:3 E4:1 | D4:2 E4:1 F#4:1 | E4:3.5 r:.5 | F#4:1 B4:2 C#5:1 | D5:3 C#5:.5 B4:.5 | B4:2 G4:2 | B4:2 A#4:2'
    C = 'F#4:1 B4:2 C#5:1 | D5:2 E5:1 F#5:1 | A5:3 F#5:1 | E5:3 C#5:1 | F#5:1 B5:2 A5:1 | B5:2 A5:1 G5:1 | F#5:2 G5:1 E5:1 | F#5:3 D5:1 | E5:2 D5:2 | C#5:4'
    cello, horn, high, keys = tune(A1, 4), tune(A2, 12), tune(C, 24), tune('F#4:1 B4:2 C#5:1 | D5:4 | B4:4 | r:4 | F#4:1 B4:3', 34, .55)
    p.track('beacon', -27, V.ping, .25, 'void', -4, (1.5, -9), [(0, 2), (4, 0), (20, 2), (24, 0), (33, 1), (34, -3)], loose=0, tail=5.0)
    p.play('beacon', [(b, 3, 78, .8) for b in range(0, 136, 4)])
    p.track('cello', -16, V.solo, -.1, 'hall', -9, melody=True, low=True, wood=8, bright=.42, eq=[('hs', 3800, -5)], bend=dict(attack=.22, release=.7, glide=.09, swell=.3))
    p.play('cello', cello + tune('r:4 | G3:1 C4:2 D4:1 | D4:3 Bb3:1 | C#4:4', 20, .95))
    p.track('horn', -15.5, V.horns, .15, 'nave', -8, melody=True, players=3, bright=.75, bend=dict(attack=.16, release=.6, glide=.05, swell=.3), eq=[('hs', 3000, -2)])
    p.play('horn', horn)
    p.track('violins', -14, V.strings, -.15, 'hall', -8, melody=True, players=12, bright=1.0, bend=dict(attack=.2, release=.8, glide=.07, swell=.25))
    p.play('violins', high)
    p.track('horns8', -22.5, V.horns, .3, 'nave', -8, players=5, bright=.9, bend=dict(attack=.2, release=.7, swell=.3))
    p.play('horns8', [(b, d, m - 12, v) for b, d, m, v in high])
    p.track('piano', -18, V.piano, 0, 'hall', -7, (1.5, -14), melody=True, felt=.8)
    p.play('piano', keys)
    p.track('keys', -26, V.piano, -.2, 'hall', -6, felt=.9)
    p.play('keys', [(b + o, 4 - o, near(q, m), .5) for c in H[1] + H[2] for b, q5 in ((c[0], c[3]),) for o, q, m in ((.0, c[2], 42), (1, q5[2 % len(q5)], 52), (2.5, q5[1], 57)) if c[1] == 4])
    p.track('strings', -25, V.strings, .1, 'hall', -7, auto=[(4, -5), (8, -2), (12, 0), (20, -2), (24, 3), (33, 3), (35, -3), (37, -5), (40, -8)], players=8, bright=.5, vib=7, mute=True, bend=dict(attack=.7, release=4, glide=.12, dip=.2, swell=.2))
    mel = cello + horn + high
    p.parts('strings', voices(H[1] + H[2] + H[3] + H[4] + H[5][:3], 50, 69, 4, mel))
    p.track('basses', -21, V.strings, 0, 'hall', -10, auto=[(4, -3), (12, 0), (24, 3), (34, 0)], players=5, bright=.5, vib=5, bend=dict(attack=.5, release=1.4, glide=.1, dip=.25))
    p.play('basses', bass(H[1] + H[2] + H[3] + H[4] + H[5][:3], 38))
    p.track('hull', -22, V.drone, 0, 'void', -10, auto=[(0, 0), (12, -3), (20, 1), (24, -2), (34, 0)], dark=1.25, bend=dict(attack=3, release=4, swell=0))
    p.play('hull', [(0, 76, 35, .8), (76, 4, 30, .8), (80, 8, 36, .9), (88, 4, 31, .9), (92, 4, 30, .9), (96, 36, 35, .8), (132, 4, 30, .8), (136, 24, 35, .8)])
    p.track('choir', -24, V.choir, 0, 'nave', -5, auto=[(20, 0), (24, 1), (29, 3), (34, -4)], vowel='oo', to='ah', bend=dict(attack=1.0, release=2.0, glide=.15, dip=.15))
    p.parts('choir', voices(H[3] + H[4], 55, 72, 3, mel))
    p.track('arp', -29, V.pluck, -.35, 'hall', -8, (.75, -8), auto=[(12, -6), (16, 0), (20, -10), (24, 1), (32, 1), (34, -8)], sweep=[(12, 500), (20, 1400), (24, 1200), (32, 3200), (34, 700)], cut=4, dec=.3, res=.15)
    p.play('arp', run(H[2] + H[4], (0, 2, 4, 3, 5, 3, 4, 2), .5, 47, 74, (.9, .5, .7, .5)))
    p.track('drum', -20, V.drum, 0, 'nave', -6, auto=[(20, -4), (24, 0)], drum=True, length=1.6)
    p.play('drum', [(80, 1, 31, .6), (88, 1, 31, .6), (94, 1, 31, .5), (95, 1, 31, .7)] + [(b + o, 1, 35, v) for b in range(96, 136, 4) for o, v in ((0, 1), (2.5, .45), (3, .6))][:-2])
    p.track('fall', -19, V.boom, 0, 'void', -8, drum=True)
    p.play('fall', [(80, 1, 24, .7), (96, 1, 35 - 12, 1), (136, 1, 35 - 12, .8)])
    return p


BREAK = ('X.........X.....', 'X.........XX....', 'X.........X.....', 'X......X..X.....')


def dnb(p, bars, fills=(), kick_=33, shell=54, hats=1.0, ride=False):
    """Two-step drums. The kick is on 1 and on the second half of 3; the melodies of a piece are written around these places."""
    bars = list(bars)
    p.steps('kick', bars, BREAK, kick_)
    p.steps('snare', [b for b in bars if b not in fills], '....X.......X...', shell)
    p.steps('snare', [b for b in bars if b in fills], '....X..o.oxoX.xx', shell)
    p.steps('ghost', bars, ('.......-.-.....-', '..-....-.-...-..'), shell + 2)
    p.steps('hats', bars, 'x-o-x-o-x-o-x-ox', 60, hats)
    if ride:
        p.steps('ride', bars, 'x...x...x...x...', 60)


def drum_kit(p, k=-13.5, s=-14.5, h=-28, auto=None):
    p.track('kick', k, V.kick, 0, 'cabin', -22, drum=True, loose=0, auto=auto)
    p.track('snare', s, V.snare, 0, 'room', -12, drum=True, loose=.001, auto=auto)
    p.track('ghost', s - 14, V.snare, .15, 'cabin', -12, drum=True, loose=.003, crack=.8, length=.06, auto=auto)
    p.track('hats', h, V.hat, .2, 'cabin', -16, drum=True, loose=.002, auto=auto)
    p.track('ride', h - 1, V.hat, -.25, 'room', -14, drum=True, loose=.002, length=.11, auto=auto)
    p.track('crash', -24, V.crash, -.1, 'hall', -12, drum=True, loose=0)


@piece
def knife_range():
    """The duel. Two voices: a bright lead (you) and a hollow, driven one (the other ship). They trade phrases of four bars, then two, then one,
    as the distance closes; at the end both speak at once, in contrary motion. Each phrase starts with the same thrust: a jump on one-and-a-half beats, then a step."""
    p = Piece('knife-range', 'Knife Range', 172, 104, 'F-sharp minor', [(0, 'F#', 'harmonic')],
              'Two ships, two voices, one knife fight. They answer each other in four bars, then two, then one, until both speak at the same time.', True, air=1.5)
    HI = p.harmony('F#m:32', 0)
    HA = p.harmony('F#m:8 | D:8 | Bm:8 | C#sus4:4 C#:4 | F#m:8 | D:8 | Bm:8 | C#sus4:4 C#7:4', 8)
    HB = p.harmony('A:8 | E/G#:8 | F#m:8 | D:4 E:4 | A:8 | E/G#:8 | F#m:8 | D:4 C#:4', 24)
    HK = p.harmony('Dmaj7:8 | A:8 | Bm:8 | C#sus4:4 C#:4 | Bm:16 | C#sus4:8 | C#:8', 40)
    HC = p.harmony('F#m:8 | D:8 | Bm:8 | C#:8 | F#m:8 | A:8 | D:8 | C#:8', 56)
    HD = p.harmony('F#m:8 | D:8 | A:8 | E:8 | Bm:8 | F#m/A:8 | D:8 | C#sus4:4 C#:4 | Bm:8 | D:8 | E:8 | C#:8', 72)
    HO = p.harmony('F#m:32', 96)
    p.track('you', -16, V.lead, .12, 'hall', -13, (.75, -13), melody=True, bend=dict(attack=.012, release=.16, glide=.035, dip=.35, swell=.1, vib_wait=.28))
    p.track('other', -16.5, V.growl, -.18, 'hall', -14, (.75, -15), melody=True, bend=dict(attack=.02, release=.18, glide=.07, dip=.4, swell=.1), rate=1.43)
    you = tune('C#5:1.5 F#5:1.5 E5:1 | C#5:2.5 B4:.5 A4:1 | A4:1.5 D5:1.5 C#5:1 | A4:3 r:1', 8) + tune('C#5:1.5 F#5:1.5 G#5:1 | A5:2.5 G#5:.5 F#5:1 | F#5:1.5 E5:1.5 D5:1 | A5:3 r:1', 16)
    other = tune('F#4:1.5 B3:1.5 C#4:1 | D4:2.5 E4:.5 F#4:1 | G#4:1.5 F#4:1.5 G#4:1 | E#4:3 r:1', 12) + tune('F#4:1.5 B3:1.5 D4:1 | F#4:2.5 E4:.5 D4:1 | C#4:1.5 F#4:1.5 G#4:1 | B4:3 r:1', 20)
    you += tune('E5:1.5 A5:1.5 G#5:1 | E5:3 r:1', 24) + tune('C#5:1.5 F#5:1.5 G#5:1 | A5:3 r:1', 28) + tune('A5:1.5 E5:1.5 F#5:1 | C#5:3 r:1', 32) + tune('F#5:1.5 C#5:1.5 B4:1 | A4:3 r:1', 36)
    other += tune('B3:1.5 E4:1.5 F#4:1 | G#4:3 r:1', 26) + tune('F#4:1.5 A4:1.5 F#4:1 | E4:3 r:1', 30) + tune('G#4:1.5 E4:1.5 F#4:1 | B3:3 r:1', 34) + tune('F#4:1.5 D4:1.5 F#4:1 | E#4:3 r:1', 38)
    you += tune('C#5:3 F#5:3 E5:2 | C#5:6 B4:2 | D5:3 B4:3 A4:2 | G#4:7 r:1', 40, .7)
    other += tune('F#4:3 B3:3 E4:2 D4:6 r:2 | G#4:3 C#4:3 F#4:2 E#4:5 r:3', 48, .7)
    g = lambda a, b, c: f'{a}:.75 {b}:.75 {c}:1.5 r:1'
    you += [n for i, x in enumerate((('C#5', 'F#5', 'A5'), ('A4', 'D5', 'F#5'), ('B4', 'D5', 'F#5'), ('G#4', 'C#5', 'E#5'), ('F#5', 'C#5', 'A5'), ('E5', 'A5', 'C#6'), ('D5', 'A5', 'F#5'), ('C#5', 'E#5', 'G#5'))) for n in tune(g(*x), 56 + 2 * i)]
    other += [n for i, x in enumerate((('F#4', 'C#4', 'A3'), ('F#4', 'D4', 'A3'), ('F#4', 'D4', 'B3'), ('G#4', 'E#4', 'C#4'), ('C#4', 'F#4', 'A4'), ('E4', 'C#4', 'A4'), ('F#4', 'A4', 'D4'), ('E#4', 'C#4', 'G#4'))) for n in tune(g(*x), 57 + 2 * i)]
    you += tune('C#5:1.5 F#5:1.5 G#5:1 | A5:3 G#5:1 | F#5:1.5 A5:1.5 B5:1 | A5:3 D5:1 | E5:1.5 A5:1.5 B5:1 | C#6:3 A5:1 | B5:1.5 G#5:1.5 F#5:1 | E5:3 r:1 | '
                'D5:1.5 F#5:1.5 G#5:1 | B5:3 A5:1 | A5:1.5 F#5:1.5 G#5:1 | C#5:3 r:1 | D5:1.5 A5:1.5 G#5:1 | F#5:3 E5:1 | F#5:1.5 G#5:1.5 F#5:1 | E#5:3 r:1 | '
                'B4:1.5 F#5:1.5 E5:1 | D5:3 C#5:1 | D5:1.5 A5:1.5 G#5:1 | F#5:3 E5:1 | B5:1.5 G#5:1.5 A5:1 | B5:3 A5:1 | G#5:4 | E#5:3 r:1', 72)
    other += tune('A4:1.5 F#4:1.5 E4:1 | C#4:3 E4:1 | D4:1.5 A3:1.5 G#3:1 | A3:3 D4:1 | C#4:1.5 A3:1.5 G#3:1 | A3:3 C#4:1 | G#3:1.5 B3:1.5 C#4:1 | E4:3 r:1 | '
                  'F#4:1.5 D4:1.5 C#4:1 | B3:3 C#4:1 | C#4:1.5 F#4:1.5 E4:1 | A4:3 r:1 | F#4:1.5 D4:1.5 E4:1 | A4:3 G#4:1 | C#4:1.5 F#4:1.5 G#4:1 | G#4:3 r:1 | '
                  'D4:1.5 B3:1.5 C#4:1 | F#4:3 E4:1 | F#4:1.5 D4:1.5 E4:1 | A3:3 A3:1 | B3:1.5 G#3:1.5 A3:1 | B3:3 C#4:1 | C#4:4 | G#3:3 r:1', 72, .75)
    p.play('you', you); p.play('other', other)
    drum_kit(p)
    drop = [*range(8, 40), *range(56, 96)]
    dnb(p, drop, (15, 23, 31, 39, 63, 71, 79, 87, 95), ride=False)
    p.steps('ride', range(72, 96), 'x...x...x...x...', 60)
    p.steps('hats', range(4, 8), '..o...o...o...o.', 60, .8); p.steps('kick', range(4, 8), 'X.......X.......', 33, .8)
    p.steps('kick', range(48, 55), 'X...............', 33, .8); p.steps('snare', range(52, 54), 'o...o...o...o...', 54, .5); p.steps('snare', [54], 'o.o.o.o.o.o.o.o.', 54, .8); p.steps('snare', [55], 'xxxxxxxx........', 54, .9)
    p.steps('kick', range(96, 100), 'X.........X.....', 33, .8); p.steps('hats', range(96, 102), '..o...o...o...o.', 60, .7)
    p.play('crash', [(b * 4, 1, 60, 1) for b in (8, 24, 40, 56, 72, 88, 96)])
    body_ = HA + HB + HC + HD
    p.track('sub', -18.5, V.sub, 0, 'cabin', None, duck=.65, bend=dict(attack=.012, release=.06, glide=.03, dip=.2, swell=0))
    p.track('reese', -20, V.reese, 0, 'room', -20, duck=.6, auto=[(8, 0), (24, 1), (40, -6), (56, 0), (72, 2), (96, -4)], bend=dict(attack=.012, release=.08, glide=.04, dip=.3, swell=0), sat=1.3)
    cell = lambda c, lo, v: [(b + q + o, d, near(r, lo), v * w) for b, n, r, *_ in c for q in range(0, int(n), 4) for o, d, w in ((0, 1.4, 1), (1.5, .9, .8), (2.5, 1.4, 1))]
    p.play('sub', cell(body_, 31, .9)); p.play('reese', cell(body_, 43, .9))
    p.play('sub', bass(HK, 31, None, .98, .6) + [(b, 3.5, 30, .6) for b in (*range(16, 32, 4), *range(384, 408, 4))]); p.play('reese', bass(HK[-4:], 43, None, .95, .7))
    allh = HI + body_ + HK + HO
    p.track('arp', -25, V.pluck, .3, 'hall', -13, (.75, -10), duck=.35, auto=[(0, 0), (8, 0), (40, -3), (48, 0), (56, 1), (96, 1), (104, 0)], chorus=True,
            sweep=[(0, 350), (7.9, 5000), (8, 3000), (24, 5000), (40, 900), (55, 7000), (56, 4000), (72, 8000), (96, 4000), (104, 350)], cut=7, dec=.13)
    p.play('arp', run(allh, (0, 2, 4, 1, 3, 5, 2, 4, 0, 3, 5, 1, 4, 2, 3, 5), .25, 54, 78, (1, .5, .6, .95, .5, .6, .95, .5, .6, .95, .5, .6, .95, .5, .8, .6)))
    p.track('pad', -25, V.pad, 0, 'nave', -9, duck=.4, auto=[(8, -4), (24, -1), (40, 3), (56, -2), (72, 1), (96, -6)], cut=1500, bend=dict(attack=.25, release=.8, glide=.05, dip=.15, swell=.1), eq=[('hp', 180)])
    p.parts('pad', voices(HA + HB + HK + HC + HD + HO[:1], 54, 71, 4, you))
    p.track('stab', -22, V.stab, 0, 'hall', -11, (.75, -13), duck=.3, eq=[('hp', 200)])
    for ln in voices(HB + HD, 57, 74, 3, you):
        p.play('stab', [(b + q + o, .5, m, v) for b, d, m, _ in ln for q in range(0, int(d), 4) for o, v in ((0, .9), (1.5, .7), (3.5, .6))])
    p.track('rise', -20, V.rise, 0, 'hall', -10, drum=True)
    p.play('rise', [(28, 4, 54, .5), (212, 8, 49, .9), (212, 8, 56, .8), (92, 4, 54, .4)])
    p.track('drop', -17, V.boom, 0, 'hall', -14, drum=True)
    p.play('drop', [(b * 4, 1, 30, 1) for b in (8, 40, 56, 72)])
    p.cuts = [(55.5, 55.98)]
    return p


@piece
def theme_reach():
    """Perdition's Reach: dread, and few parts. A heart, a hull and one voice that knows two notes. The heart beats every eight beats, then four, two,
    one: something closes the distance. The voice becomes a crowd that sings the same two notes. It stops dead; one heart starts again, in a new body."""
    p = Piece('theme-reach', "Perdition's Reach", 54, 36, 'D Phrygian', [(0, 'D', 'phrygian'), (24, 'free', '')],
              'A slow heart in the dark, and one voice that was human once. The heart beats twice as fast each time you look. Then the voice is not alone.', air=3)
    v1 = tune('D3:4 | Eb3:3 D3:1 | D3:3 r:1', 4, .6) + tune('D3:4 | Eb3:3 D3:1 | F3:3 Eb3:1 | D3:3 r:1 | D3:4 | Eb3:3 F3:1 | Ab3:3 G3:1 | D3:3 r:1', 8, .8)
    v2 = tune('D3:3 Eb3:1 | F3:3 Eb3:1 | G3:3 F3:1 | D3:3 r:1 | D3:3 Eb3:1 | F3:2 G3:2 | Ab3:3 G3:1 | A3:3 r:1', 16, .95)
    v3 = tune('D4:3 Eb4:1 | F4:3 Eb4:1 | D4:3 C4:1 | Eb4:3 F4:1 | F4:3 G4:1 | Ab4:3 G4:1 | Bb4:2 G4:2 | A4:2 r:2', 24)
    end = tune('D3:4 | Eb3:3 D3:1 | D3:3 r:1', 32, .5)
    p.harmony('D5:64', 0); H2 = p.harmony('Dm:4 | Dm:4 | Gm/D:4 | D5:4 | Dm:4 | Bb/D:4 | Ab/D:4 | A5:4', 16)
    H3 = p.harmony('Dm:4 | Bb:4 | Gm:4 | Cm/Eb:4 | Bb/D:4 | Ab/C:4 | Gm/Bb:4 | A:4', 24); p.harmony('D5:16', 32)
    beat = [b for a, z, s in ((0, 32, 8), (32, 64, 4), (64, 96, 2), (96, 126, 1), (128, 144, 8)) for b in range(a, z, s)]
    grow = lambda b: .6 if b < 32 or b >= 128 else .7 + .3 * min(1, (b - 32) / 64)
    p.track('heart', -15, V.drum, 0, 'hall', -14, drum=True, loose=0, length=.9, skin=.10, sag=2.5, auto=[(0, 5), (8, 4), (16, 1), (24, 0), (31.9, 0), (32, 5)])
    p.play('heart', [(b, 1, 36, grow(b)) for b in beat] + [(b + (.42 if b < 64 or b >= 128 else .33), 1, 33, .7 * grow(b)) for b in beat])
    p.track('hull', -23, V.drone, 0, 'void', -9, auto=[(0, -2), (8, 0), (24, -3), (31.4, -3), (32, -3)], dark=1.4, partials=10, bend=dict(attack=2.5, release=2.0, swell=0))
    p.play('hull', [(0, 96, 38 - 12, .8), (128, 16, 26, .7)])
    p.track('voice', -15.5, V.creature, 0, 'nave', -7, melody=True, bend=dict(attack=.35, release=1.1, glide=.4, dip=.12, swell=.35, scoop=1.2, fall=1.5, vib_wait=1.2), rough=.35, size=.82, eq=[('hs', 1500, 7)], auto=[(0, 0), (16, 0), (24, -3), (31.9, -3), (32, 0)])
    p.play('voice', v1 + v2 + v3 + end)
    p.track('crowd', -19, V.choir, 0, 'nave', -6, melody=True, vowel='oh', to='ah', players=14, size=.86, cents=20, eq=[('hs', 1500, 5)], bend=dict(attack=.4, release=.9, glide=.3, dip=.15, swell=.3), auto=[(16, -3), (22, 0), (24, 2), (31, 4)])
    p.parts('crowd', [v2, [(b, d, m - 12, v) for b, d, m, v in v2], v3, [(b, d, m - 12, v) for b, d, m, v in v3]])
    p.track('men', -23.5, V.choir, 0, 'nave', -7, vowel='oo', to='oh', players=8, size=.85, bend=dict(attack=.8, release=1.2, glide=.25, dip=.15), auto=[(16, -3), (24, 1), (31, 2)])
    p.parts('men', voices(H2[:3], 48, 65, 2, v2) + voices(H2[4:7], 48, 65, 2, v2) + voices(H3, 50, 68, 3, v3))
    p.track('low', -18, V.horns, 0, 'nave', -9, formant=560, players=4, bright=.8, edge=1.5, bend=dict(attack=.3, release=.7, glide=.12, dip=.3, swell=.4), auto=[(24, -4), (30, 2)])
    p.play('low', bass(H3, 38))
    p.track('deep', -21, V.sub, 0, 'cabin', None, bend=dict(attack=.2, release=.6, glide=.15, dip=.1, swell=.1))
    p.play('deep', bass(H3, 30))
    p.track('plate', -21, V.bronze, .2, 'void', -4, drum=True, hard=.35, tail=9)
    p.play('plate', [(b, 8, 38, v) for b, v in ((64, .6), (80, .7), (96, 1), (112, 1))])
    p.cuts = [(31.5, 31.97)]
    return p


@piece
def no_carrier():
    """The loss. A steady radio tone lies under a falling tune. The tune is whole on the piano, then whole and warm with the strings. The tone stops.
    The tune comes back with notes missing, and the gaps stay open; the last time only the first and the last notes are left."""
    p = Piece('no-carrier', 'No Carrier', 56, 36, 'C minor', [(0, 'C', 'harmonic')],
              'A radio tone holds while a tune falls. Then the tone stops. The tune comes back with notes missing, and nobody fills the gaps.')
    CH = 'Cm:4 | Gm/Bb:4 | Abmaj7:4 | Eb/G:4 | Fm9:4 | Cm/Eb:4 | G7sus4/D:4 | Gsus4:2 G:2'
    T = 'G5:2.5 Eb5:.5 F5:1 | D5:3 Bb4:1 | Eb5:1 C5:1 G5:2 | F5:1 Eb5:1 Bb4:2 | Ab4:1.5 C5:.5 Eb5:2 | D5:1 C5:3 | F5:1.5 Eb5:.5 D5:1 C5:1 | C5:2 B4:2'
    T3 = 'G5:2.5 r:.5 F5:1 | D5:3 r:1 | r:2 G5:2 | r:2 Bb4:2 | Ab4:1.5 C5:.5 r:2 | r:1 C5:3 | F5:1.5 r:.5 D5:1 r:1 | C5:2 B4:2'
    T4 = 'G5:3 r:1 | r:4 | r:2 G5:2 | r:4 | Ab4:3 r:1 | r:4 | r:4 | r:2 B4:2'
    p.harmony('Cm:8', 0); A, B = p.harmony(CH, 2), p.harmony(CH, 10); p.harmony('Cm:8', 18); C, D = p.harmony(CH, 20), p.harmony(CH, 28)
    p.track('carrier', -29, V.sub, 0, 'room', -14, warm=.12, bend=dict(attack=1.5, release=.05, swell=0, vib_wait=99), auto=[(0, 0), (10, 2), (18, 3)])
    p.play('carrier', [(0, 72, 79, .7)])
    p.track('piano', -17, V.piano, .05, 'hall', -8, melody=True, felt=.7, loose=.012)
    p.play('piano', tune(T, 2, .62) + tune(T4, 28, .5))
    p.track('left', -23, V.piano, -.15, 'hall', -8, felt=.85, loose=.014)
    for c, fig in ((A, (0, 1, 2, 3, 4, 3, 2, 1)), (B, (0, 2, 3, 4, 5, 4, 3, 2)), (C, (0, None, 2, None, None, None, 3, None)), (D, (0, None, None, None, None, None, None, None))):
        for x in c:
            pool = [near(x[2], 43)]
            pool += [m for m in range(pool[0] + 5, 68) if m % 12 in x[3]][:5]
            p.play('left', [(x[0] + i * .5, min(x[1] - i * .5, 2.5), pool[k % len(pool)], .62 if i == 0 else .42) for i, k in enumerate(fig[:int(x[1] * 2)]) if k is not None])
    solo_, gone = tune(T, 10, .9), tune(T3, 20, .7)
    p.track('violin', -15.5, V.solo, .1, 'hall', -8, melody=True, wood=21, bright=.55, eq=[('hs', 4500, -4)], bend=dict(attack=.16, release=.6, glide=.10, dip=.3, swell=.35, vib_wait=.25))
    p.play('violin', solo_)
    p.track('cello', -16.5, V.solo, -.1, 'nave', -8, melody=True, low=True, wood=8, bright=.42, eq=[('hs', 3800, -5)], bend=dict(attack=.2, release=.9, glide=.1, dip=.3, swell=.4))
    p.play('cello', [(b, d, m - 12, v) for b, d, m, v in gone])
    p.track('strings', -23, V.strings, 0, 'hall', -7, players=9, bright=.55, vib=8, mute=True, bend=dict(attack=.6, release=2.0, glide=.12, dip=.2, swell=.25), auto=[(6, -9), (10, 0), (15, 3), (17.9, 3), (18, -2), (20, -3), (28, -6)])
    p.parts('strings', voices(A[4:] + B, 52, 70, 4, solo_ + [(0, 72, 79, .7)])); p.parts('strings', voices(C, 48, 67, 3, [(b, d, m - 12, v) for b, d, m, v in gone]))
    p.track('basses', -22, V.strings, 0, 'hall', -10, players=5, bright=.45, vib=5, bend=dict(attack=.5, release=1.8, glide=.1, dip=.25), auto=[(10, 0), (17, 2), (20, -2), (28, -4)])
    p.play('basses', bass(B + C + D, 36))
    p.track('horn', -22, V.horns, .25, 'nave', -7, players=2, bright=.6, bend=dict(attack=.4, release=1.0, swell=.4))
    p.play('horn', voices(B[4:], 55, 67, 1, solo_)[0])
    p.track('fall', -22, V.boom, 0, 'void', -6, drum=True, length=4.5)
    p.play('fall', [(72, 1, 24, .9)])
    return p


@piece
def every_engine_lit():
    """The great fight. The bass climbs one step in each bar, eight steps to the octave, and starts again: engines that light one after another.
    Each round lights one more part. In the middle the drums stop and a choir sings the tune at half speed; the last round is a minor third higher."""
    p = Piece('every-engine-lit', 'Every Engine Lit', 118, 72, 'E minor, then G minor', [(0, 'E', 'harmonic'), (24, 'E', 'harmonic'), (56, 'G', 'harmonic'), (64, 'E', 'harmonic')],
              'Dreadnoughts at full burn. The bass climbs one step in each bar and never stops climbing, and every round lights another engine.', True, air=1.0)
    G = 'Em:4 | D/F#:4 | G:4 | Am7:4 | Em/B:4 | C:4 | D:4 | B/D#:4'
    GU = 'Gm:4 | F/A:4 | Bb:4 | Cm7:4 | Gm/D:4 | Eb:4 | F:4 | D/F#:4'
    T = 'E4:2.5 F#4:.5 G4:1 | A4:3 D4:1 | B4:2.5 A4:.5 G4:1 | E4:3 r:1 | G4:2.5 A4:.5 B4:1 | E5:3 C5:1 | D5:2.5 C5:.5 A4:1 | B4:2 D#5:1.5 r:.5'
    TB = 'G5:3 E5:1 | D5:4 | F#5:3 D5:1 | B4:3 r:1 | E5:2 G5:2 | B5:3 A5:1 | C6:2 A5:2 | B5:3 r:1'
    H0, H1, H2 = (p.harmony(G, b) for b in (0, 8, 16)); H3 = p.harmony('C:4 | G/B:4 | D/A:4 | Em:4 | C:4 | G/B:4 | Am7:4 | B:4', 24)
    H4 = p.harmony('Em:8 | D/F#:8 | G:8 | Am7:8 | Em/B:8 | C:8 | D:8 | B/D#:8', 32); H6, H7, H8 = p.harmony(G, 48), p.harmony(GU, 56), p.harmony(G, 64)
    a1, a2, a6, a7 = tune(T, 8, .85), tune(T, 16, .95), tune(T, 48), tune(T, 56, 1, 3)
    slow = tune('E4:5 F#4:1 G4:2 | A4:6 D4:2 | B4:5 A4:1 G4:2 | E4:7 r:1', 32, .8) + tune('G4:5 A4:1 B4:2 | E5:6 C5:2 | D5:5 C5:1 A4:2 | B4:4 D#5:3 r:1', 40, .95)
    brass_ = dict(bend=dict(attack=.05, release=.3, glide=.04, dip=.4, swell=.25))
    p.track('horns', -15.5, V.horns, -.1, 'hall', -10, melody=True, players=6, bright=1.05, formant=480, **brass_)
    p.play('horns', a1 + a2 + a6 + a7 + tune('r:4 | r:4 | r:4 | r:4 | E4:2.5 F#4:.5 G4:1 | A4:4 | r:4 | r:4', 64, .6))
    p.track('high', -15.5, V.lead, .1, 'hall', -11, (.75, -14), melody=True, cut=4, bite=.7, square=.3, bend=dict(attack=.03, release=.25, glide=.06, dip=.3, swell=.2))
    p.play('high', tune(TB, 24) + [(b, d, m + 12, v) for b, d, m, v in a6 + a7])
    p.track('violins', -17.5, V.strings, .2, 'hall', -9, melody=True, players=12, bright=1.1, bend=dict(attack=.10, release=.4, glide=.05, swell=.2))
    p.play('violins', tune(TB, 24, .8) + slow[-9:] + [(b, d, m + 12, v) for b, d, m, v in a6 + a7])
    p.track('choir', -16, V.choir, 0, 'nave', -7, melody=True, vowel='oh', to='ah', players=14, bend=dict(attack=.25, release=.9, glide=.12, dip=.2, swell=.3))
    p.play('choir', slow); p.track('choir8', -20, V.choir, 0, 'nave', -7, vowel='oh', to='ah', players=10, size=.88, bend=dict(attack=.25, release=.9, glide=.12, dip=.2, swell=.3))
    p.play('choir8', [(b, d, m - 12, v) for b, d, m, v in slow])
    mel = a1 + a2 + a6 + a7 + slow + tune(TB, 24)
    p.track('trombones', -20, V.horns, -.25, 'hall', -12, players=3, bright=1.1, formant=600, edge=1.4, duck=.25, **brass_, auto=[(16, -3), (24, 0), (48, 2), (64, -6)])
    p.parts('trombones', voices(H2 + H3 + H6 + H7, 48, 66, 3, mel))
    p.track('crowd', -21, V.choir, 0, 'nave', -8, vowel='ah', players=12, duck=.2, bend=dict(attack=.2, release=.7, glide=.08, dip=.2))
    p.parts('crowd', voices(H6 + H7, 57, 76, 4, mel))
    p.track('pad', -24, V.pad, 0, 'nave', -9, duck=.45, cut=1300, eq=[('hp', 170)], bend=dict(attack=.2, release=.8, glide=.05, dip=.15), auto=[(8, -3), (24, 0), (32, 1), (48, 1), (64, -5), (68, -20)])
    p.parts('pad', voices(H1 + H2 + H3 + H4 + H6 + H7 + H8[:4], 52, 71, 4, mel))
    p.track('engine', -19, V.pluck, 0, 'cabin', -18, duck=.5, cut=6, dec=.14, res=.2, square=.8, loose=.001, sat=1.5, width=.4,
            sweep=[(0, 160), (7.9, 2600), (8, 1500), (24, 2600), (32, 350), (44, 700), (47.9, 5000), (48, 3500), (64, 3000), (72, 160)], auto=[(0, 3), (8, 0), (32, -4), (47, 0), (64, 0), (72, 3)])
    def climb(cells, lo):
        out = []
        for i, (b, d, r, *_) in enumerate(cells):
            m = near(r, lo) if i % 8 == 0 or cells is H3 else out[-1][2] + (r - out[-1][2]) % 12
            out.append((b, d, m))
        return out
    p.play('engine', [(b + i / 4, .2, m + (12 if i % 8 in (3, 6) else 0), 1 if i % 4 == 0 else .72) for c in (H0, H1, H2, H3, H4, H6, H7, H8) for b, d, m in climb(c, 40) for i in range(int(d * 4))])
    p.track('sub', -19, V.sub, 0, 'cabin', None, duck=.6, bend=dict(attack=.015, release=.08, glide=.03, dip=.2, swell=0), auto=[(0, -6), (8, 0), (32, -3), (48, 0), (64, -2), (72, -6)])
    p.play('sub', [(b + k, 3.88, m, .8) for c in (H0, H1, H2, H3, H4, H6, H7, H8) for b, d, m in climb(c, 28) for k in range(0, int(d), 4)])
    p.track('bows', -24, V.spicc, .3, 'hall', -12, duck=.2, bright=1.1, loose=.006, auto=[(16, -2), (24, 0), (32, -20), (40, -4), (48, 1), (64, -30)])
    p.play('bows', run(H2 + H3, (0, 3, 2, 3, 1, 3, 2, 3), .25, 55, 76, (1, .5, .6, .5, .85, .5, .6, .5)) + run(H4[4:] + H6 + H7, (0, 2, 4, 2, 5, 2, 4, 2), .25, 57, 81, (1, .5, .6, .5, .85, .5, .6, .5)))
    p.track('kick', -14, V.kick, 0, 'cabin', -20, drum=True, loose=0, length=.36, top=200); p.track('snare', -14, V.snare, 0, 'hall', -11, drum=True, loose=.001, length=.24, body_=1.0, crack=1.1)
    p.track('hats', -29, V.hat, .2, 'cabin', -15, drum=True, loose=.002); p.track('toms', -20, V.drum, 0, 'hall', -10, drum=True, loose=.004, length=.7, skin=.3); p.track('war', -16, V.drum, 0, 'nave', -8, drum=True, loose=.004, length=1.6)
    p.track('crash', -23, V.crash, .1, 'hall', -10, drum=True, loose=0, length=2.2)
    drums = [*range(8, 32), *range(48, 68)]
    p.steps('kick', drums, ('X.....x...X.....', 'X.....x...X..x..'), 29); p.steps('snare', [b for b in drums if b % 8 != 7], '....X.......X...', 52); p.steps('snare', [b for b in drums if b % 8 == 7], '....X.....o.X.xX', 52)
    p.steps('hats', drums, 'x.o.x.o.x.o.x.oo', 60)
    for k, pat in ((45, '......o......o..'), (41, '.......o......x.'), (36, '..............-x')):
        p.steps('toms', [*range(16, 32), *range(48, 64)], pat, k)
    p.steps('war', [*range(0, 8, 2), *range(32, 40, 2), *range(40, 48), 48, 52, 56, 60, 64, 68], 'X...............', 31); p.steps('war', range(33, 40, 2), '............o.x.', 31); p.steps('war', range(40, 47), '......o.....o.x.', 33, .8)
    p.steps('snare', [44, 45], 'o...o...o...o...', 52, .5); p.steps('snare', [46], 'o.o.o.o.x.x.x.x.', 52, .7); p.steps('snare', [47], 'xxxxxxxxxxxx....', 52, .9)
    p.play('crash', [(b * 4, 1, 60, 1) for b in (8, 24, 32, 48, 56, 64)])
    p.track('drop', -17, V.boom, 0, 'hall', -12, drum=True); p.play('drop', [(b * 4, 1, m, 1) for b, m in ((8, 28), (32, 28), (48, 28), (56, 31))])
    p.track('rise', -21, V.rise, 0, 'hall', -10, drum=True); p.play('rise', [(184, 7.5, 47, .9), (184, 7.5, 54, .8), (28, 4, 47, .5)])
    return p


@piece
def exploration():
    """Exploration. You call into the dark and your own echo comes back, two bars later, from far away. After the warm middle you call again, and
    the echo has one wrong note. The next one starts before you have finished."""
    p = Piece('exploration', 'Exploration', 66, 40, 'A Dorian', [(0, 'free', ''), (4, 'A', 'dorian'), (12, 'A', 'minor'), (20, 'free', '')],
              'You call into the dark and only your echo answers. Later you call again, and the echo has one wrong note.', air=2)
    H = p.harmony('Am9:16', 0) + p.harmony('Am9:16 | D/F#:16 | Fmaj7:16 | Em7:16', 4)
    M = p.harmony('Am:4 | Em/G:4 | D/F#:4 | Fmaj7:4 | C/E:4 | D:4 | Dm7/F:4 | Esus4:2 E:2', 20)
    R_ = p.harmony('Am9:12 | Bbmaj7/A:4 | D/F#:4 | Ddim/F:4', 28); p.harmony('A5:24', 34)
    calls = [('E4:2 A4:2 | B4:3 r:1', 4), ('D4:2 A4:2 | F#4:3 r:1', 8), ('E4:1 A4:1 C5:2 | B4:1 A4:2 r:1', 12), ('G4:2 B4:2 | D5:3 r:1', 16)]
    call, back = [n for t, b in calls for n in tune(t, b, .8)], [n for t, b in calls for n in tune(t, b + 2, .7)]
    call += tune('E4:2 A4:2 | B4:3 r:1', 28, .8) + tune('D4:2 A4:2', 32, .75)
    wrong = tune('E4:2 A4:2 | Bb4:3 r:1', 30, .85) + tune('D4:2 Ab4:2 | F4:2 r:2', 33, .95)
    mid = tune('C5:2 B4:1 A4:1 | B4:3 G4:1 | A4:2 D5:2 | C5:3 A4:1 | G4:2 C5:1 E5:1 | D5:3 A4:1 | F5:2 E5:1 D5:1 | E5:2 B4:2', 20, .85)
    bow = dict(attack=.2, release=.8, glide=.1, dip=.3, swell=.35)
    p.track('call', -16, V.solo, .05, 'hall', -9, melody=True, wood=21, bright=.5, eq=[('hs', 4200, -4)], bend=bow)
    p.play('call', call)
    p.track('echo', -19, V.solo, -.3, 'void', 1, melody=True, wood=21, bright=.35, eq=[('hp', 260), ('lp', 2600)], bend=bow)
    p.play('echo', back + wrong)
    p.track('violins', -16, V.strings, .1, 'hall', -8, melody=True, players=10, bright=.75, bend=dict(attack=.25, release=1.0, glide=.08, swell=.3))
    p.play('violins', mid)
    p.track('strings', -22, V.strings, 0, 'hall', -6, players=8, bright=.45, vib=7, mute=True, bend=dict(attack=1.0, release=2.4, glide=.15, dip=.15), auto=[(4, -8), (12, -4), (20, 1), (27, 1), (29, -5), (34, -10)])
    p.parts('strings', voices(H[1:] + M + R_, 50, 68, 4, call + mid + back + wrong))
    p.track('basses', -22, V.strings, 0, 'hall', -10, players=4, bright=.4, vib=4, bend=dict(attack=.8, release=2, glide=.15, dip=.2), auto=[(8, -4), (20, 1), (28, -2)])
    p.play('basses', bass(H[1:] + M + R_, 38))
    p.track('hull', -21, V.drone, 0, 'void', -10, dark=1.3, bend=dict(attack=3, release=4, swell=0), auto=[(0, 1), (8, -3), (20, -8), (28, -3), (33, 2), (40, 1)])
    p.play('hull', [(0, 32, 33, .8), (112, 12, 33, .8), (124, 36, 33, .9)])
    p.track('stars', -29, V.piano, .2, 'void', -3, (1.5, -9), felt=.75, auto=[(0, 2), (20, 0), (30, 0), (36, 2)])
    p.play('stars', [(b * 4 + o, 3, m, v) for b, o, m, v in ((0, 0, 76, .6), (1, 2, 71, .4), (3, 1, 83, .4), (6, 3, 76, .4), (10, 3, 78, .4), (14, 3, 76, .4), (18, 3, 79, .4), (37, 0, 76, .5), (38, 2, 71, .4))])
    p.track('arp', -30, V.pluck, -.25, 'hall', -7, (.75, -8), cut=3.5, dec=.35, res=.12, auto=[(8, -8), (14, 0), (28, 0), (31, -20)])
    p.play('arp', run([(b, min(d, 16), *x) for b, d, *x in H[2:] + M + R_[:1]], (0, 3, 1, None, 4, 2, None, 3), .5, 52, 76, (.9, .5, .7, .5)))
    p.track('dark', -20, V.boom, 0, 'void', -5, drum=True, length=4.5)
    p.play('dark', [(124, 1, 33 - 12, .7), (134, 1, 29 - 5, 1)])
    return p


@piece
def turn_planning():
    """Turn planning: time has stopped. Eight notes turn like a clock that does not move on; every two bars one of the eight changes. The chords
    lean forward and do not arrive. It must be easy to think over."""
    p = Piece('turn-planning', 'Turn Planning', 80, 48, 'F minor', [(0, 'free', '')],
              'Time has stopped. Eight notes turn in place, and every few seconds one of them changes. Think as long as you like.', air=5)
    H = p.harmony('Fm9:16 | Dbmaj9:16 | Abmaj7/C:16 | Bbm9:16 | Fm9:16 | Gbmaj7#11:16 | Eb7sus4:16 | C7sus4:16 | Fm9:16 | Dbmaj9:16 | Bbm9:16 | C7sus4:8 C7:8', 0)
    seq, wheel = [0, 2, 4, 3, 5, 4, 2, 3], []
    for k in range(24):
        c = next(x for x in H if x[0] <= k * 8 < x[0] + x[1])
        seq[(k * 5) % 8] = (seq[(k * 5) % 8] + 1 + k % 3) % 7
        wheel += run([(k * 8, 8, *c[2:])], tuple(seq), .5, 56, 80, (.9, .55, .7, .55, .85, .55, .7, .55))
    p.track('wheel', -20, V.pluck, .2, 'hall', -9, (.75, -11), cut=3.2, dec=.22, res=.12, square=.8, chorus=True, sweep=[(0, 1500), (16, 2600), (24, 1300), (36, 3000), (48, 1500)])
    p.play('wheel', wheel)
    p.track('tick', -31, V.ping, -.3, 'room', -8, tail=.12, metal=.6, loose=0)
    p.play('tick', [(b, .2, 96 if b % 4 else 101, .8 if b % 4 == 0 else .5) for b in range(192)])
    line = tune('r:8 | Ab4:6 Eb5:2 | F5:12 r:4 | Eb5:6 C5:2 | G4:8 | C5:6 Db5:2 | C5:7 r:1 | r:8 | C5:4 Eb5:4 | F5:6 Gb5:2 | F5:4 C5:4 | Bb4:12 r:4 | F5:8 | G5:7 r:1 | Ab5:6 G5:2 | F5:4 C5:4 | Eb5:12 r:4 | Db5:6 C5:2 | F5:8 | F5:8 | E5:7 r:1', 0, .7)
    p.track('line', -19, V.pad, -.05, 'nave', -5, melody=True, cut=2600, voices=3, cents=6, spread=.4, bend=dict(attack=.5, release=1.6, glide=.2, dip=.2, swell=.3), eq=[('hp', 200)])
    p.play('line', line)
    p.track('pad', -23, V.pad, 0, 'nave', -7, cut=800, bend=dict(attack=1.2, release=2.5, glide=.3, dip=.1), eq=[('hp', 120)])
    p.parts('pad', voices(H, 51, 69, 4, line))
    p.track('low', -20, V.sub, 0, 'cabin', None, warm=.5, bend=dict(attack=.3, release=.8, glide=.1, dip=.3))
    p.play('low', bass(H, 33, 8, .75))
    p.track('heart', -24, V.drum, 0, 'hall', -12, drum=True, length=.7, skin=.08)
    p.play('heart', [(b, 1, 29 + 12, .7) for b in range(0, 192, 8)] + [(b + .5, 1, 36, .4) for b in range(4, 192, 16)])
    return p


@piece
def fleet_battle():
    """Fleet battle. The first round is heard through your own hull, dull and far. Then the hatch opens. Synthwave: a straight kick, bass on the
    off-beats, one long tune over quick chords; brass takes the answer when the big guns arrive."""
    p = Piece('fleet-battle', 'Fleet Battle', 136, 80, 'G minor', [(0, 'G', 'harmonic')],
              'You hear the battle through your own hull, dull and far. Then the hatch opens and it is all around you.', True, air=1.0)
    A_, B_ = 'Gm:8 | Ebmaj7:8 | Cm7:8 | Dsus4:4 D:4', 'Eb:4 | F:4 | Gm:4 | Bb/D:4 | Eb:4 | Cm7:4 | Dsus4:4 | D/F#:4'
    H0, H1, H2, H3 = p.harmony(A_, 0), p.harmony(A_, 8), p.harmony(A_, 16), p.harmony(B_, 24)
    HB = p.harmony('Cm7:8 | Gm/Bb:8 | Ebmaj7:8 | Dsus4:4 D:4', 32); H4, H5, H6, H7 = p.harmony(B_, 40), p.harmony(A_, 48), p.harmony(B_, 56), p.harmony(B_, 64); H8 = p.harmony(A_, 72)
    T = 'D5:3 C5:.5 Bb4:.5 | G4:3 r:1 | G4:1.5 Bb4:1.5 D5:1 | Bb4:3 r:1 | C5:3 D5:.5 Eb5:.5 | G5:3 Eb5:1 | D5:2 G4:2 | F#4:3 r:1'
    U = 'G5:2 Eb5:1 F5:1 | A5:2 F5:2 | D5:2 G5:1 A5:1 | Bb5:3 F5:1 | G5:2 Bb5:1 G5:1 | Eb5:2 C5:2 | D5:2 G5:2 | F#5:3 r:1'
    ans = 'r:4 | r:2 D4:1 G4:1 | F4:3 r:1 | r:2 G4:1 Bb4:1 | G4:3 r:1 | r:2 C4:1 Eb4:1 | A4:3 r:1 | r:2 F#4:1 A4:1'
    a, u = tune(T, 8, .85) + tune(T, 16) + tune(T, 48), tune(U, 24, .95) + tune(U, 56) + tune(U, 64)
    slow = tune('G4:4 Eb5:4 | D5:6 C5:2 | Bb4:4 D5:4 | A4:7 r:1', 32, .75)
    horn = [n for b in (16, 48) for n in tune(ans, b, .8)] + [(b, d, m - 12, .8) for b, d, m, v in tune(U, 64)]
    p.track('lead', -14.5, V.lead, .1, 'hall', -12, (.75, -13), melody=True, cut=4.5, bend=dict(attack=.015, release=.22, glide=.05, dip=.35, swell=.15))
    p.play('lead', a + u)
    p.track('horns', -16, V.horns, -.2, 'nave', -10, melody=True, players=6, bright=1.05, formant=500, bend=dict(attack=.06, release=.35, glide=.04, swell=.3))
    p.play('horns', horn + slow + tune('D4:3 C4:.5 Bb3:.5 | G3:4', 0, .7) + tune('D4:3 C4:.5 Bb3:.5 | G3:4', 72, .7))
    up = a + u + slow
    p.track('pad', -23, V.pad, 0, 'nave', -9, duck=.5, cut=1700, eq=[('hp', 180)], bend=dict(attack=.15, release=.7, glide=.05, dip=.15), auto=[(0, 1), (8, -2), (24, 0), (32, 3), (40, 0), (72, 0)])
    p.parts('pad', voices(H0 + H1 + H2 + H3 + HB + H4 + H5 + H6 + H7 + H8, 53, 71, 4, up))
    p.track('bass', -19.5, V.pluck, 0, 'cabin', -20, duck=.55, cut=7, dec=.15, res=.22, square=.7, loose=.001, sat=1.5, width=.4, sweep=[(0, 900), (31, 3500), (32, 500), (40, 1200), (47.9, 6000), (48, 3500), (72, 2500), (80, 900)])
    p.play('bass', [(b + i / 4, .2, near(r, 40) + (12 if i % 4 == 2 else 0), .95 if i % 4 == 2 else .6) for b, d, r, *_ in p.harm for i in range(int(d * 4)) if i % 4])
    p.track('sub', -20, V.sub, 0, 'cabin', None, duck=.7, bend=dict(attack=.015, release=.08, glide=.02, dip=.2, swell=0)); p.play('sub', bass(p.harm, 32, 4, .97))
    p.track('arp', -26, V.pluck, .35, 'hall', -12, (.75, -10), duck=.3, chorus=True, cut=7, dec=.12, auto=[(8, -4), (24, 0), (32, -20), (40, -4), (48, 0), (72, -3), (80, -8)])
    p.play('arp', run(p.harm, (0, 2, 4, 5, 3, 4, 2, 3), .25, 58, 82, (.95, .5, .7, .5)))
    p.track('stab', -21, V.stab, -.1, 'hall', -11, (.75, -13), duck=.3, eq=[('hp', 200)])
    for ln in voices(H3 + H6 + H7, 57, 74, 3, up):
        p.play('stab', [(b + q, .4, m, v) for b, d, m, _ in ln for q0 in range(0, int(d), 4) for q, v in ((q0, .9), (q0 + 1.5, .7), (q0 + 3, .75))])
    p.track('crowd', -21, V.choir, 0, 'nave', -8, vowel='ah', players=12, duck=.2, bend=dict(attack=.15, release=.7, glide=.07, dip=.2)); p.parts('crowd', voices(H7, 58, 76, 4, up))
    drum_kit(p, -13.5, -14, -27.5); p.tracks['snare']['kw'] = dict(length=.2, crack=1.05, body_=.95); p.tracks['snare']['room'], p.tracks['snare']['wet'] = 'hall', -12
    on = [*range(0, 32), *range(48, 76)]
    p.steps('kick', on, 'X...X...X...X...', 31); p.steps('snare', [b for b in on if b % 8 != 7], '....X.......X...', 53); p.steps('snare', [b for b in on if b % 8 == 7], '....X...o.x.X.xx', 53)
    p.steps('hats', on, ('o.x-o.x-o.x-o.xo', 'o.x-o.x-o.xoo.x-'), 60); p.steps('ride', [*range(24, 32), *range(56, 72)], '..x...x...x...x.', 60)
    p.track('toms', -18.5, V.drum, 0, 'hall', -9, drum=True, length=.8, skin=.3); p.steps('toms', [7, 15, 23, 55, 63], '..........x.x.x.', 43); p.steps('toms', range(32, 40, 2), 'X.....x.........', 36); p.steps('toms', range(40, 47), 'x..x..x.x..x..x.', 38, .8)
    p.steps('snare', range(44, 46), 'o...o...o...o...', 53, .5); p.steps('snare', [46], 'o.o.o.o.x.x.x.x.', 53, .7); p.steps('snare', [47], 'xxxxxxxx........', 53, .9)
    p.play('crash', [(b * 4, 1, 60, 1) for b in (8, 16, 24, 32, 48, 56, 64, 72)])
    p.track('drop', -17, V.boom, 0, 'hall', -12, drum=True); p.play('drop', [(b * 4, 1, 31, 1) for b in (8, 32, 48, 64)])
    p.track('rise', -21, V.rise, 0, 'hall', -10, drum=True); p.play('rise', [(184, 6, 50, .9), (184, 6, 57, .8), (28, 4, 50, .6)])
    p.hull = [(0, 260), (6, 420), (7.8, 1200), (8, 19000), (74, 19000), (79, 400), (80, 260)]
    p.cuts = [(47.55, 47.98)]
    return p


HUMAN, STEEL = (1, 2, 3, 4, 5, 6, 7, 8, 9, 10), (1, 2.13, 3.41, 4.02, 5.61, 6.27, 7.83, 9.1, 10.9, 12.7)


@piece
def xenoform():
    """Xenoform encounter. People sing one clean fifth. Something sings it back: the first answer is almost right, each later one is nearer, louder
    and more wrong, until the people stop. Silence is used as a part. No drums keep time, because nothing here keeps time."""
    p = Piece('xenoform', 'Xenoform Encounter', 60, 36, 'none; one fifth on D, sung back wrong', [(0, 'free', '')],
              'People sing one clean interval. Something sings it back, and each time it is nearer, louder and more wrong. Then the people stop.', kind='the-aberrant', air=5)
    p.track('people', -22, V.choir, 0, 'nave', -5, vowel='oo', to='oh', players=9, bend=dict(attack=1.4, release=2.0, glide=.3, dip=.1, vib_wait=1))
    p.parts('people', [[(0, 7, 50, .8), (32, 6, 50, .8), (60, 5, 50, .7), (84, 3.2, 50, .9)], [(0, 7, 57, .8), (32, 6, 57, .8), (60, 5, 57, .7), (84, 3.2, 57, .9)]])
    p.track('answer', -17, None, 0, 'void', -5)
    for b, d, gap, warp, v, far in ((14, 11, 7.0, .15, .45, 26), (43, 11, 6.55, .45, .65, 14), (69, 10, 6.2, .8, .85, 7), (88, 10, 5.6, 1.0, 1.0, 3)):
        r1 = [h * (1 - warp) + s * warp for h, s in zip(HUMAN, STEEL)]
        for k, m in enumerate((50, 50 + gap)):
            p.raw('answer', b, lambda s, m=m, d=d, r1=r1, v=v, k=k, w=warp: V.spectrum(m, m - (1.5 + 2 * k) * w, d, s, HUMAN, r1, a=1.2, r=1.5, tilt=1.15 - .5 * w, shiver=.8 * w, v=v))
    p.track('sink', -24, None, 0, 'void', -8, eq=[('lp', 900)], auto=[(0, -14), (2, -14), (6, 0), (7.5, -12), (10, -12), (13, 1), (15, -10), (17, -6), (19, 2), (21, -8), (22, 3), (31, 5), (32, 2), (34, -2), (36, -10)])
    for i in range(18):  # tones that sink all the time and never get lower
        p.raw('sink', i * 8, lambda s, i=i: V.spectrum(62, 26, 40, s, (1, 1.006, 2.0), a=14, r=14, tilt=.7, v=.7))
    p.track('teeth', -20.5, None, 0, 'hall', -8, auto=[(0, 0), (22, 0), (31, 4)])
    for b, d, a0, a1, n in ((26, 5, 88, 76, 9), (55, 6, 91, 74, 12), (99, 11, 98, 71, 22), (118, 8, 74, 97, 22)):
        for k in range(n):
            q = (k * .618) % 1
            p.raw('teeth', b + q * d * .3, lambda s, a0=a0, a1=a1, q=q, d=d: V.spectrum(a0 + 9 * (q - .5), a1 + .9 * (q - .5), d * (.95 - .3 * q), s, (1, 2.03, 3.3), a=d * .55, r=.12, tilt=1.6, shiver=.5, v=.5))
    p.track('throat', -16, V.creature, 0, 'nave', -8, size=.62, rough=.8, under=1.0, eq=[('hs', 1500, 6)], bend=dict(attack=.5, release=.8, glide=1.2, dip=.05, swell=.6, scoop=5, fall=7))
    p.play('throat', [(50, 5, 33, .5), (77, 6, 31, .75), (100, 5, 36, .9), (105, 5, 29, 1.0), (127, 4, 27, 1.0)])
    p.track('blow', -14, V.boom, 0, 'void', -7, drum=True, length=4.5); p.play('blow', [(25, 1, 22, .5), (54, 1, 23, .7), (87.4, 1, 24, .9), (110, 1, 22, 1), (126.5, 1, 21, 1)])
    p.track('brass', -16, V.horns, 0, 'nave', -8, formant=640, players=3, bright=1.3, edge=2.2, bend=dict(attack=.9, release=.25, glide=.5, dip=.1, swell=.7, fall=2))
    p.parts('brass', [[(87.4, 5, m, .8), (110, 6, m - 1, 1.0), (126.5, 4, m + 1, 1.0)] for m in (38, 39, 45, 51.5, 56)])
    p.track('step', -18, V.drum, 0, 'hall', -10, drum=True, loose=0, length=1.0, skin=.12, sag=3); p.play('step', [(b, 1, 31, v) for b, v in ((28, .5), (30.7, .55), (57, .6), (58.4, .65), (60.9, .6), (79, .7), (80.2, .75), (81.1, .8), (82.6, .8), (95, .9), (96.1, .9), (96.9, .95), (97.5, 1), (97.9, 1))])
    p.cuts = [(24.35, 24.75), (31.1, 31.6), (33.2, 33.9)]
    return p


@piece
def theme_union():
    """Extrasolar Union: a claim to rule, stated three times, each time in a higher house. Low horns alone, then strings a minor third up, then
    everybody. The drums are few and exact. The last chord has no third: the claim is not yet true."""
    p = Piece('theme-union', 'Extrasolar Union', 76, 44, 'B-flat minor, D-flat major', [(0, 'Bb', 'harmonic')],
              'An old power states its claim three times, each time from a higher step, and the last chord leaves the question open.', air=2)
    A_, B_ = 'Bbm:4 | Gb:4 | Ebm7:4 | F:4 | Bbm:4 | Db/F:4 | Ebm7:4 | Fsus4:2 F:2', 'Db:4 | Ab/C:4 | Bbm7:4 | Gbmaj7:4 | Db/F:4 | Gb:4 | Ebm7:4 | Ab:4'
    H0, HA, HB = p.harmony('Bbm:16', 0), p.harmony(A_, 4), p.harmony(B_, 12)
    HM = p.harmony('Gbmaj7:4 | Db/F:4 | Ebm7:4 | F:4', 20)
    HC, HD = p.harmony(A_, 24), p.harmony('Gb:4 | Ab:4 | Bbm:4 | Db/F:4 | Gb:4 | Ebm7:4 | Fsus4:4 | F:4', 32); p.harmony('Bb5:16', 40)
    T = 'F3:3 Bb3:1 | Db4:3 Bb3:1 | C4:1 Db4:1 Eb4:2 | C4:3 F3:1 | Bb3:3 Db4:1 | F4:3 Eb4:1 | Db4:1 C4:1 Bb3:2 | Bb3:2 A3:2'
    S_ = 'Ab4:3 Db5:1 | Eb5:3 C5:1 | Db5:1 Eb5:1 F5:2 | Db5:3 Ab4:1 | Ab4:3 Db5:1 | Gb5:3 F5:1 | Eb5:1 Db5:1 Bb4:2 | C5:3 r:1'
    E_ = 'Bb4:3 Db5:1 | C5:3 Eb5:1 | Db5:1 F5:1 Bb5:2 | Ab5:3 F5:1 | Gb5:3 Db5:1 | Bb5:3 Gb5:1 | F5:2 C5:2 | A4:3 r:1'
    t1, t2, t3, t4 = tune(T, 4, .75), tune(S_, 12, .85), tune(T, 24, 1), tune(E_, 32, 1)
    br = dict(attack=.10, release=.5, glide=.04, dip=.45, swell=.3)
    p.track('horns', -15, V.horns, 0, 'nave', -8, melody=True, players=5, bright=.9, formant=440, bend=br)
    p.play('horns', t1 + t3 + t4 + tune('F3:3 Bb3:1 | C4:4', 40, .5)); p.play('horns', tune('r:4 | F3:3 Bb3:1 | Db4:3 r:1', 20, .6))
    p.track('violins', -15.5, V.strings, .15, 'hall', -8, melody=True, players=12, bright=.95, bend=dict(attack=.16, release=.7, glide=.06, swell=.25))
    p.play('violins', t2 + [(b, d, m + 12, v) for b, d, m, v in t3] + t4)
    p.track('trumpets', -18.5, V.horns, .3, 'nave', -8, melody=True, players=3, bright=1.0, formant=1100, bend=br); p.play('trumpets', t4)
    mel = t1 + t2 + [(b, d, m + 12, v) for b, d, m, v in t3] + t4
    p.track('strings', -22, V.strings, -.1, 'hall', -8, players=9, bright=.6, vib=8, bend=dict(attack=.5, release=1.4, glide=.1, dip=.2), auto=[(4, -6), (12, 0), (20, -1), (24, 2), (39, 3), (41, -4)])
    p.parts('strings', voices(HA + HB + HM + HC + HD, 53, 70, 4, mel))
    p.track('trombones', -20.5, V.horns, -.25, 'nave', -9, players=3, formant=600, bright=.8, edge=1.3, bend=dict(attack=.12, release=.6, dip=.35, swell=.3), auto=[(4, -8), (12, -4), (24, 0)])
    p.parts('trombones', voices(HB + HC + HD, 46, 65, 3, mel))
    p.track('basses', -20, V.strings, 0, 'hall', -11, players=6, bright=.6, vib=4, bend=dict(attack=.3, release=1, glide=.06), auto=[(0, -4), (12, 0), (24, 2)]); p.play('basses', bass(HA + HB + HM + HC + HD, 36))
    p.track('hull', -24, V.drone, 0, 'void', -10, dark=1.4, bend=dict(attack=2, release=4, swell=0)); p.play('hull', [(0, 15, 34, .8), (160, 15, 34, .8)])
    p.track('drum', -19, V.drum, 0, 'nave', -8, drum=True, length=1.5, skin=.25); p.steps('drum', range(0, 40), ('X.......', 'x.....o.'), 34, .8, 2); p.steps('drum', range(24, 40), ('....x...', '....x..o'), 34, 1, 2)
    p.track('field', -29, V.snare, .1, 'hall', -6, drum=True, length=.07, body_=.35, crack=.8, auto=[(4, -8), (12, -2), (24, 2)]); p.steps('field', [*range(4, 20), *range(24, 40)], ('x..o x.oo x..o x.-o', 'x..o x.oo xooo x.x.'), 58)
    p.track('fall', -19, V.boom, 0, 'nave', -10, drum=True); p.play('fall', [(96, 1, 34 - 12, .9), (160, 1, 22, 1)])
    return p


@piece
def theme_federation():
    """Golden Federation: mass, and it has already won. A gong and a call of the whole brass open the hall, and everything is said twice, the second time
    with twice as many. G major with the great chords of the lowered steps (F, E flat, B flat). The middle part gathers on one low D; then the
    march comes home one step higher, in A, with everybody."""
    from westerlund_war import brass, skins
    p = Piece('theme-federation', 'Golden Federation', 88, 48, 'G major, then A major', [(0, 'free', '')],
              'A gong, and the whole hall stands. Everything is said twice, the second time with twice as many, and the march comes home one step higher.', air=2)
    HF = p.harmony('G:4 | F/G:2 C/G:2 | G:4 | Eb:2 F:2', 0); A_ = 'G:4 | F:4 | C/E:4 | G/D:4 | Em:4 | C:4 | Dsus4:2 D:2 | G:4'; HA, HB = p.harmony(A_, 4), p.harmony(A_, 12)
    HM = p.harmony('Eb:4 | Bb/D:4 | C:4 | F:4 | Eb:4 | Bb:4 | Dsus4:4 | D:2 E:2', 20); B_ = 'A:4 | G:4 | D/F#:4 | A/E:4 | F#m:4 | D:4 | Esus4:2 E:2 | A:4'
    HC = p.harmony(B_, 28); HD = p.harmony('F:4 | G:4 | A/C#:4 | D:4 | F#m:4 | Bm:2 D:2 | Esus4:4 | E:4', 36); HE = p.harmony('A:2 F:1 G:1 | A:8 D5:4', 44)
    call = 'G4:1.5 G4:.5 D5:2 | C5:1.5 A4:.5 G4:2'; back = 'D4:1.5 G4:.5 B4:2 | Bb4:2 C5:2'
    T = 'D5:2.5 G4:.5 A4:1 | C5:3 A4:1 | G4:1.5 C5:.5 E5:2 | D5:3 G4:1 | E5:1.5 F#5:.5 G5:2 | E5:1 G5:2 E5:1 | D5:1 G5:1 F#5:2 | G5:3 r:1'
    U = 'D5:2.5 G4:.5 A4:1 | C5:3 A4:1 | G4:1.5 C5:.5 E5:2 | D5:3 G4:1 | E5:1.5 F#5:.5 G5:2 | E5:1 G5:1 A5:2 | G5:1 A5:1 F#5:2 | G5:3 r:1'
    M = 'G4:3 Bb4:1 | F4:3 Bb4:1 | E4:2 G4:1 C5:1 | A4:3 C5:1 | Bb4:2 G4:1 Bb4:1 | D5:3 Bb4:1 | G4:2 A4:2 | A4:2 B4:2'
    Z = 'C5:1.5 F5:.5 A5:2 | B5:2 G5:1 D5:1 | E5:1.5 A5:.5 C#6:2 | D6:2 A5:2 | C#6:2 A5:1 F#5:1 | F#5:1 B5:1 A5:2 | B5:3 A5:1 | G#5:2 B5:2'
    end_ = 'C#6:2 C6:1 B5:1 | A5:4 | r:4 | r:4'
    c0, a1, a2, m1, u1, z1, e1 = tune(call + ' | ' + back, 0, .95), tune(T, 4, .9), tune(U, 12, 1), tune(M, 20, .85), tune(U, 28, 1, 2), tune(Z, 36, 1), tune(end_, 44, 1)
    low8 = lambda x, w=1.0: [(b, d, m - 12, v * w) for b, d, m, v in x]; top = a2 + u1 + z1 + e1; mel = c0 + a1 + a2 + m1 + u1 + z1 + e1; every = HF + HA + HB + HM + HC + HD + HE
    br = dict(attack=.035, release=.35, glide=.02, dip=.5, swell=.18)
    p.track('trumpets', -13, brass, .12, 'nave', -9, melody=True, kind='trumpets', players=6, blaze=.85, eq=[('peak', 3200, -3, .7), ('hs', 6500, -3)], bend=br); p.play('trumpets', c0 + a1 + top)
    p.track('horns', -13, V.horns, -.15, 'nave', -8, melody=True, players=8, bright=1.05, formant=430, bend=dict(attack=.05, release=.5, glide=.03, dip=.4, swell=.25)); p.play('horns', low8(c0 + a1 + a2) + m1 + low8(u1 + z1 + e1))
    p.track('violins', -16, V.strings, -.25, 'hall', -8, melody=True, players=16, bright=1.1, bend=dict(attack=.1, release=.5, glide=.04, dip=.4, swell=.2)); p.play('violins', top)
    ch = lambda H, lo, hi, n: voices(H, lo, hi, n, mel)
    p.track('bones', -21.5, brass, -.1, 'nave', -10, kind='bones', players=6, blaze=.8, bend=dict(attack=.03, release=.3, glide=.01, dip=.6, swell=.1))
    beat = lambda H, says: [[(b + o, min(l, d - o), m, v) for b, d, m, _ in ln for k in range(0, int(d), 4) for o, l, v in ((k + x, y, z) for x, y, z in says) if o < d] for ln in ch(H, 46, 65, 3)]
    p.parts('bones', beat(HF, ((0, 1.4, 1), (1.5, .45, .8), (2, 1.8, 1))) + beat(HA, ((0, 2.6, .8), (3, .9, .7))) + beat(HB + HC + HD, ((0, 1.4, 1), (1.5, .45, .85), (2, .9, .9), (3, .9, .95))) + [[(b, d * .96, m, .7) for b, d, m, _ in ln] for ln in ch(HM, 43, 60, 3)] + [[(b, d, m, 1) for b, d, m, _ in ln] for ln in ch(HE[:4], 45, 64, 3)])
    p.track('tuba', -17.5, brass, 0, 'hall', -12, kind='tuba', bend=dict(attack=.03, release=.25, glide=.01, dip=.5, swell=.1)); p.play('tuba', bass(HF + HA + HB + HC + HD, 33, 2, .9) + bass(HM + HE[:4], 33))
    men = dict(attack=.12, release=.8, glide=.05, dip=.3, swell=.2)
    p.track('men', -21, V.choir, 0, 'nave', -7, vowel='oh', to='ah', players=16, size=1.15, vib=9, air=.03, bend=men); p.parts('men', ch(every[:-1], 43, 62, 4))
    p.track('choir', -22.5, V.choir, 0, 'nave', -7, vowel='ah', players=18, vib=13, air=.04, bend=men); p.parts('choir', ch(HB + HC + HD + HE[:4], 60, 77, 4))
    p.track('strings', -25, V.strings, .1, 'hall', -8, players=14, bright=.8, bend=dict(attack=.2, release=.9, glide=.06, dip=.25)); p.parts('strings', ch(every[:-1], 52, 71, 4))
    p.track('basses', -18.5, V.strings, 0, 'hall', -11, players=8, bright=.6, vib=4, bend=dict(attack=.08, release=.6)); p.play('basses', bass(every[:-1], 36, 4, .97)); p.track('floor', -17, V.sub, 0, 'cabin', None, warm=.5, bend=dict(attack=.03, release=.3, glide=.03, dip=.2, swell=0)); p.play('floor', bass(every[:-1], 31, 4, .95))
    p.track('gong', -19, V.bronze, 0, 'void', -5, drum=True, tail=11, hard=.45); p.play('gong', [(b * 4, 6, m, v) for b, m, v in ((0, 31, 1), (4, 43, .7), (12, 31, .9), (20, 27, .9), (28, 33, 1), (36, 29, .8), (44, 33, .9), (45, 33, 1))])
    p.track('bells', -27, V.bronze, .3, 'nave', -6, drum=True, tail=4.5, hard=.75, ratios=(.5, 1, 1.2, 1.5, 2, 2.6, 3.0)); p.play('bells', [(b + k, 2, near(c[3][i], 62), v) for c in HC + HD + HE[:4] for b in (c[0],) for k, i, v in ((0, 0, 1), (2, 2, .7)) if k < c[1]])
    p.track('great', -13.5, skins, 0, 'nave', -11, drum=True, players=8, length=1.0, stick=.8); on = [*range(4, 20), *range(28, 44)]
    p.steps('great', on, ['X.....x.X.......', 'X.....x.X...x.x.'], 33); p.play('great', [(b, 1, 33, v) for b, v in ((0, 1), (2, .8), (3.5, .7), (4, 1), (6, .8), (8, 1), (10, .8), (11.5, .7), (12, 1), (14, 1), (15, .8), (15.5, .9), (176, 1), (178, .9), (179, 1), (180, 1))] + [(80 + 4 * i, 1, 31, .6 + .05 * i) for i in range(8)])
    p.track('field', -23.5, V.snare, .1, 'nave', -9, drum=True, length=.10, body_=.5, crack=.75, loose=.005); march = ('x..xx.x.x..xxxxx', 'x..xx.x.xoxoxxXX'); p.steps('field', range(4, 12), march, 56, .7); p.steps('field', [*range(12, 20), *range(28, 44)], march, 56); p.steps('field', [3], 'ooooxxxxxxxxXXXX', 56, .9); p.steps('field', [24, 25, 26, 27], ('o...o...o...o.o.', 'o.o.o.o.o.o.oooo', 'oooooooooooooooo', 'ooooxxxxxxxxXXXX'), 56)
    p.track('crash', -23, V.crash, -.1, 'nave', -8, drum=True, length=2.2); p.play('crash', [(b * 4, 1, 60, v) for b, v in ((0, 1), (4, .7), (12, 1), (16, .6), (28, 1), (32, .7), (36, 1), (40, .7), (44, 1), (45, 1))])
    p.track('climb', -21, None, 0, 'nave', -8)
    for i, m in enumerate((45, 52, 57)): p.raw('climb', 104, lambda s, m=m: V.rise(m, 8 * p.sec, .8, s, 1.0, 5200))
    p.track('gold', -30, V.pluck, .3, 'nave', -5, cut=6, dec=.3, res=.1); p.play('gold', run(HC + HD, (0, 2, 4, 5, 4, 2, 3, 1), .5, 57, 80, (.9, .6, .7, .6)))
    hall = [(0, 2.5), (3.95, 2.5), (4, -3.5), (11.9, -2), (12, 0), (19.9, .5), (20, -3), (26, -1.5), (27.9, 1), (28, 1.5), (36, 2), (44, 3), (46, 2), (48, 2.5)]  # few, twice as many, one low note, everybody
    for t in p.tracks.values(): t['auto'] = hall
    return p


@piece
def theme_navy():
    """Jovian Systems Navy: a calm, kind signal from ships that nobody can see. A soft count of seven runs under a tune in four. After two rounds the
    hull opens for sixteen bars: the same tune, the same count, now with everything behind it. Then the calm returns as if nothing had happened."""
    p = Piece('theme-navy', 'Jovian Systems Navy', 92, 56, 'F Lydian; D minor when the hull opens', [(0, 'F', 'lydian'), (24, 'D', 'harmonic'), (40, 'F', 'lydian')],
              'A kind, calm signal from ships you cannot see. For a few seconds you learn what the calm was hiding. Then it is calm again.', air=3)
    A_ = 'Fmaj7:4 | G/F:4 | Em7:4 | Am7:4 | Fmaj7:4 | G/F:4 | Am7:4 | G:4'
    H = p.harmony('Fmaj7:16', 0) + p.harmony(A_, 4) + p.harmony('Dm9:4 | G:4 | Cmaj7:4 | Am7:4 | Fmaj7:4 | G/B:4 | Csus2:4 | C:4', 12) + p.harmony('Fmaj7:16', 20)
    HX = p.harmony('Dm:8 | Bb:8 | Gm:8 | A:8 | Dm:8 | Bb:8 | Gm:4 Em7b5:4 | A7:8', 24); HZ = p.harmony(A_, 40) + p.harmony('Fmaj7:32', 48)
    T = 'C5:3 B4:1 | D5:4 | B4:3 G4:1 | E5:3 r:1 | C5:3 A4:1 | D5:2 B4:2 | C5:3 E5:1 | D5:3 r:1'
    T2 = 'F5:3 E5:1 | D5:3 B4:1 | E5:3 D5:1 | C5:3 r:1 | A4:3 C5:1 | B4:2 D5:2 | G5:3 D5:1 | E5:3 r:1'
    X = 'A4:3 G4:1 | D5:3 F5:1 | F5:3 D5:1 | Bb4:3 r:1 | D5:3 C5:1 | Bb4:2 G4:2 | A4:3 C#5:1 | E5:3 r:1 | A5:3 G5:1 | F5:3 D5:1 | D5:3 F5:1 | Bb5:3 A5:1 | G5:2 D5:2 | E5:2 Bb4:2 | A4:3 E5:1 | C#5:3 r:1'
    a, b_, x, z = tune(T, 4, .7), tune(T2, 12, .75), tune(X, 24), tune(T, 40, .6) + tune('C5:3 B4:1 | D5:4', 50, .45)
    p.track('glass', -18.5, V.piano, .05, 'hall', -6, melody=True, felt=.55); p.play('glass', a + b_ + z)
    p.track('oo', -21, V.choir, 0, 'nave', -6, vowel='oo', players=8, bend=dict(attack=.8, release=1.6, glide=.15, dip=.1), auto=[(4, -8), (12, 0), (20, -4), (40, -2), (52, -10)]); p.parts('oo', voices(H[1:] + HZ, 53, 70, 4, a + b_ + z))
    count = lambda cells, v: [(b, .15, m, v * (1 if i % 7 == 0 else (.7 if i % 7 in (3, 5) else .45))) for i, (b, _, m, _) in enumerate(run(cells, (0, 3, 1, 4, 2, 5, 3), .25, 57, 81))]
    p.track('count', -29, V.pluck, .3, 'room', -10, (.75, -8), cut=3, dec=.09, res=.25, loose=0, auto=[(0, 0), (20, 1), (23.9, 4), (24, 7), (40, 7), (40.1, 0), (56, 0)], sweep=[(0, 1200), (20, 1500), (24, 7000), (40, 7000), (40.2, 1300), (56, 1200)]); p.play('count', count(H + HX + HZ, .9))
    p.track('blade', -14.5, V.lead, -.1, 'hall', -11, (.75, -13), melody=True, cut=4.5, bite=1.2, bend=dict(attack=.015, release=.2, glide=.05, dip=.35)); p.play('blade', x)
    p.track('low', -20, V.sub, 0, 'cabin', None, duck=.5, warm=.3, bend=dict(attack=.05, release=.3, glide=.05, dip=.2), auto=[(0, -6), (24, 0), (40, 0), (41, -6)]); p.play('low', bass(H + HX + HZ, 31, 4, .95))
    p.track('reese', -19.5, V.reese, 0, 'room', -20, duck=.6, cut=620, bend=dict(attack=.01, release=.06, dip=.3)); p.play('reese', [(b + q + o, l, near(r, 43), w) for b, d, r, *_ in HX for q in range(0, int(d), 4) for o, l, w in ((0, .7, 1), (.75, .5, .8), (1.75, .5, .8), (2.5, 1.2, 1))])
    p.track('stab', -21, V.stab, 0, 'hall', -10, (.75, -12), duck=.3, eq=[('hp', 220)])
    for ln in voices(HX, 57, 74, 3, x):
        p.play('stab', [(b + q + o, .4, m, .8) for b, d, m, _ in ln for q in range(0, int(d), 4) for o in (.75, 2.5)])
    drum_kit(p, -14, -15, -28); on = range(24, 40)
    p.steps('kick', on, ('X..x......X.....', 'X..x...x..X.....'), 32); p.steps('snare', on, ('....X.......X...', '....X..o.o..X..o'), 55); p.steps('hats', on, 'x-oxx-oxx-oxx-ox', 60)
    p.play('crash', [(96, 1, 60, 1), (128, 1, 60, .8)]); p.track('drop', -17, V.boom, 0, 'hall', -12, drum=True); p.play('drop', [(96, 1, 26, 1), (160, 1, 29, .6)])
    p.cuts = [(23.75, 23.98)]
    return p


@piece
def theme_corporation():
    """No More Beyond Corporation: cold luxury. A slow groove with a lot of air in it, soft seventh chords, a bass that says little, and a tune that
    never hurries and never asks. Everything is exact. In the third part the walls lean in: the same groove, twice the weight."""
    p = Piece('theme-corporation', 'No More Beyond Corporation', 92, 56, 'G-sharp minor', [(0, 'G#', 'harmonic')],
              'A quiet room with no windows, very good glass, and a contract on the table. Nobody raises a voice, because nobody needs to.', air=2.5)
    A_ = 'G#m9:8 | Emaj9:8 | C#m9:8 | D#7sus4:4 D#7:4'
    B_ = 'Emaj7:8 | B/D#:8 | C#m9:8 | D#7sus4:4 D#7:4'
    H0, H1, H2, H3, H4, H5, H6 = p.harmony('G#m9:32', 0), p.harmony(A_, 8), p.harmony(A_, 16), p.harmony(B_, 24), p.harmony(A_, 32), p.harmony(B_, 40), p.harmony('G#m9:32', 48)
    T = 'r:1 D#5:1.5 B4:1.5 | A#4:3 G#4:1 | r:1 G#4:1.5 B4:1.5 | F#4:3 r:1 | r:1 E5:1.5 D#5:1.5 | G#4:3 B4:1 | C#5:2 A#4:2 | G4:3 r:1'
    U = 'G#5:2.5 F#5:1.5 | D#5:3 B4:1 | F#5:2.5 D#5:1.5 | B4:3 r:1 | E5:2.5 G#5:1.5 | D#5:3 C#5:1 | C#5:2 G#4:2 | A#4:3 r:1'
    a, u = tune(T, 8, .75) + tune(T, 16, .8) + tune(T, 32, .95), tune(U, 24, .85) + tune(U, 40)
    p.track('lead', -15.5, V.lead, .08, 'hall', -10, (.75, -11), melody=True, cut=2.6, bite=.5, square=.7, res=.15, bend=dict(attack=.03, release=.3, glide=.07, dip=.3, swell=.2)); p.play('lead', a + u)
    p.track('keys', -20.5, V.stab, -.15, 'hall', -10, (.75, -13), duck=.35, voices=4, cents=8, cut=3.2, dec=.7, chorus=True, eq=[('hp', 160)])
    for ln in voices(H0 + H1 + H2 + H3 + H4 + H5 + H6[:1], 54, 73, 4, a + u):
        p.play('keys', [(b + q + o, l, m, v) for b, d, m, _ in ln for q in range(0, int(d), 4) for o, l, v in ((0, 1.2, .9), (2.75, .8, .65))])
    p.track('pad', -25, V.pad, .1, 'nave', -7, duck=.4, cut=1100, eq=[('hp', 200)], bend=dict(attack=.8, release=1.6, glide=.1, dip=.1), auto=[(16, -4), (24, 0), (40, 2), (48, -3)]); p.parts('pad', voices(H2 + H3 + H4 + H5, 56, 73, 3, a + u))
    p.track('sub', -18, V.sub, 0, 'cabin', None, duck=.55, warm=.45, bend=dict(attack=.02, release=.12, glide=.06, dip=.25, swell=0)); p.play('sub', [(b + q + o, l, near(r, 32), v) for b, d, r, *_ in H1 + H2 + H3 + H4 + H5 for q in range(0, int(d), 4) for o, l, v in ((0, 1.6, 1), (2.5, .5, .8), (3.25, .6, .85))])
    p.track('glass', -27, V.ping, .35, 'nave', -5, (.75, -8), tail=1.6, metal=.4); p.play('glass', [(c[0] + o, 1, near(c[3][i], m), v) for c in p.harm for i, o, m, v in ((1, 1.5, 83, .8), (2, 4.75, 87, .6), (0, 6.5, 80, .5)) if o < c[1]])
    p.track('weight', -21, V.reese, 0, 'room', -16, duck=.55, cut=380, bend=dict(attack=.05, release=.2, dip=.2)); p.play('weight', bass(H4 + H5, 44, 4, .9))
    drum_kit(p, -15, -17, -29); on = range(8, 48)
    p.steps('kick', on, ('X.........x.....', 'X......o..x.....'), 32); p.steps('snare', on, '....x.......x...', 56); p.steps('hats', range(4, 52), ('..x...x-..x...x.', '..x...x...x-..xo'), 60); p.steps('ghost', on, ('.......-.......-', '.........-......'), 58)
    p.play('crash', [(b * 4, 1, 60, .6) for b in (24, 32, 40)])
    p.track('door', -18, V.drum, 0, 'nave', -7, drum=True, length=1.4, skin=.15); p.play('door', [(b * 4, 1, 32, v) for b, v in ((0, .7), (4, .7), (8, .8), (16, .8), (24, .9), (32, 1), (36, 1), (40, 1), (44, 1), (48, .8), (52, .6))])
    p.cuts = [(31.6, 31.97)]
    return p


@piece
def theme_spacers():
    """Spacers: people who never stood on a world sing a road song in a greenhouse. One plucked string and one fiddle; then others sit down and join,
    each with a small part, until the whole deck sings. It is the only piece here that is warm all the way through."""
    p = Piece('theme-spacers', 'Spacers Guild', 104, 80, 'A Mixolydian', [(0, 'A', 'mixolydian')], beats=3,
              idea='A road song of people who never had a road. One string and one fiddle in a greenhouse; then the whole deck sings.', air=2)
    A_ = 'A:3 | A:3 | G:3 | D/F#:3 | A:3 | Em:3 | G:3 | D:3'
    B_ = 'D:3 | A/C#:3 | Bm:3 | G:3 | D:3 | A/C#:3 | G:3 | Esus4:3'
    H0 = p.harmony('A:12 | G:6 D:6', 0); H = [c for b, t in ((8, A_), (16, A_), (24, B_), (32, A_), (40, B_), (48, A_), (56, B_), (64, A_)) for c in p.harmony(t, b)]; H9 = p.harmony('A:12 | G:6 D:6', 72)
    T = 'E4:1.5 A4:.5 B4:1 | C#5:2 A4:1 | B4:1.5 G4:.5 D4:1 | F#4:2 r:1 | A4:1.5 B4:.5 C#5:1 | E5:1 B4:2 | D5:1.5 B4:.5 G4:1 | A4:2 r:1'
    U = 'F#5:2 D5:1 | E5:1.5 C#5:.5 A4:1 | B4:1 D5:1 F#5:1 | D5:2 B4:1 | A4:1 D5:1 F#5:1 | E5:2 C#5:1 | D5:1.5 B4:.5 G4:1 | B4:2 r:1'
    f1, f2 = tune(T, 8, .75, beats=3) + tune(T, 32, .85, beats=3), tune(U, 24, .85, beats=3) + tune(U, 40, .9, beats=3)
    s1 = tune(T, 48, .9, beats=3) + tune(T, 64, .85, beats=3); s2 = tune(U, 56, 1, beats=3)
    p.track('fiddle', -15.5, V.solo, .15, 'room', -8, melody=True, wood=31, bright=.6, vib=12, eq=[('hs', 4500, -4)], bend=dict(attack=.06, release=.3, glide=.05, dip=.35, swell=.2)); p.play('fiddle', f1 + f2 + s2 + tune('E4:1.5 A4:.5 B4:1 | C#5:3', 74, .5, beats=3))
    p.track('voices', -15, V.choir, -.05, 'room', -7, melody=True, vowel='oh', to='ah', players=7, cents=14, vib=10, bend=dict(attack=.07, release=.3, glide=.06, dip=.35)); p.play('voices', s1 + [(b, d, m - 12, v) for b, d, m, v in s2] + [(b, d, m, v * .9) for b, d, m, v in s2])
    p.track('low8', -20, V.choir, .1, 'room', -7, vowel='oh', players=6, size=.88, vib=8, bend=dict(attack=.08, release=.3, dip=.35)); p.play('low8', [(b, d, m - 12, v) for b, d, m, v in s1])
    mel = f1 + f2 + s1 + s2
    p.track('gut', -19, V.gut, -.25, 'room', -9, loose=.007)
    for c in H0 + H + H9:
        for q in range(0, int(c[1]), 3):
            b, top = c[0] + q, [m for m in range(57, 74) if m % 12 in c[3]]
            p.play('gut', [(b, 2.6, near(c[2], 45), .95), (b + 1, 1.5, top[1], .6), (b + 1.5, 1.2, top[2], .5), (b + 2, 1, top[3 % len(top)], .65), (b + 2.5, .6, top[1], .45)])
    p.track('gut2', -23, V.gut, .35, 'room', -9, pos=.12, bright=1.4, auto=[(16, 0)]); p.play('gut2', run([c for c in H if c[0] >= 48 and c[0] < 216], (3, 1, 2, 4, 2, 1), .5, 64, 86, (.8, .5, .65, .8, .5, .6)))
    p.track('bass', -20, V.gut, 0, 'room', -14, length=.8, bright=.4); p.play('bass', [(b, 1.8, near(r, 33), .9) for b, d, r, *_ in H if b >= 72] + [(b + 2, .9, near(c3[2], 40), .6) for b, d, r, c3, _ in H if b >= 96])
    p.track('strings', -24, V.strings, 0, 'hall', -8, players=6, bright=.5, bend=dict(attack=.5, release=1.2, glide=.08, dip=.2), auto=[(24, -4), (40, 0), (56, 2), (72, -6)]); p.parts('strings', voices([c for c in H if c[0] >= 72], 52, 69, 3, mel))
    p.track('frame', -20, V.drum, 0, 'room', -9, drum=True, length=.5, skin=.4, sag=1, loose=.006); p.steps('frame', range(24, 72), ('X..o.o', 'X..oo.'), 43, 1, 2)
    p.track('hands', -24, V.snare, .1, 'room', -7, drum=True, body_=.15, length=.05, crack=.8, loose=.008); p.steps('hands', range(40, 72), ('..x...', '..x..o'), 62, 1, 2)
    p.track('bells', -29, V.ping, .3, 'hall', -5, tail=1.5, metal=.3); p.play('bells', [(b * 3 + o, 1, m, .6) for b in range(48, 72, 2) for o, m in ((0, 88), (3.5, 81))])
    return p


@piece
def theme_xenoform():
    """Xenoform Threats: one warm chord, taken apart. A choir holds D minor. Something moves the notes one at a time, very slowly, by less than a
    semitone; then it lets go, and the choir finds its chord again, but on another note and with one voice too many."""
    p = Piece('theme-xenoform', 'Xenoform Threats', 60, 36, 'D minor, taken apart', [(0, 'free', '')],
              'A choir holds one warm chord. Something moves the notes, one at a time, by less than a hand can feel. When it lets go there is one voice too many.', kind='the-aberrant', air=5)
    chord = (38, 50, 57, 62, 65, 69)
    p.track('choir', -18, V.choir, 0, 'nave', -5, vowel='oo', to='oh', players=8, bend=dict(attack=2, release=3, glide=9, dip=0, swell=.15, vib_wait=1.5), auto=[(0, 0), (8, 0), (16, -3), (20, -8), (28, -2), (36, 0)])
    for i, m in enumerate(chord):  # a glide of nine seconds: the slide itself is the melody
        t = 14 + 5.5 * ((i * 2 + 1) % 6)
        off = (-.35, .45, -.7, .55, -1.3, .8)[i]
        p.parts('choir', [[(0, t, m, .8), (t, 78 - t, m + off, .85)], [(108, 32, m + (1 if i != 3 else 0), .7)]])
    p.parts('choir', [[(114, 24, 71.5, .75)]])
    p.track('mind', -18.5, None, 0, 'void', -4)
    for i, m in enumerate(chord[1:]):
        t = 14 + 5.5 * (((i + 1) * 2 + 1) % 6)
        p.raw('mind', t, lambda s, m=m, i=i, t=t: V.spectrum(m, m + (.45, -.7, .55, -1.3, .8)[i] * 1.6, 92 - t, s, HUMAN[:7], STEEL[:7], a=7, r=3, tilt=1.0, shiver=.35, v=.7))
    p.track('knock', -17, V.drum, 0, 'void', -5, drum=True, loose=0, length=1.2, skin=.1, sag=4); p.play('knock', [(b, 1, 29, v) for b, v in ((10, .4), (24, .5), (25.3, .45), (41, .6), (42.1, .6), (44.4, .55), (60, .8), (60.9, .75), (62.6, .8), (63.2, .8), (76, .9), (77.5, .9), (78.1, .9), (80.8, 1), (81.1, 1), (131, .5))])
    p.track('swarm', -20, None, 0, 'hall', -7)
    for k in range(26):  # many thin tones that start apart and close on one pitch
        q = ((k * .618) % 1) - .5
        p.raw('swarm', 66 + 6 * (q + .5), lambda s, q=q: V.spectrum(76 + 26 * q, 81 + .5 * q, 23 - 6 * (q + .5), s, (1, 2.02, 3.2), a=13, r=.06, tilt=1.5, shiver=.6, v=.5))
    p.track('throat', -12.5, V.creature, 0, 'nave', -8, size=.6, rough=.9, under=1.1, eq=[('hs', 1500, 6)], bend=dict(attack=.8, release=1.0, glide=1.5, dip=.05, swell=.6, scoop=4, fall=9)); p.play('throat', [(46, 6, 30, .5), (83, 6, 26, 1.0), (93, 5, 33, .8), (98, 6, 27, .9)])
    p.track('blow', -15, V.boom, 0, 'void', -6, drum=True, length=4.5); p.play('blow', [(60, 1, 24, .6), (91.2, 1, 21, 1), (107, 1, 25, .5)])
    p.cuts = [(22.25, 22.78)]
    return p


FIVE = tuple(2 ** (k / 5) for k in (-5, 0, 2, 4, 6, 8, 10, 13))  # partials that fit a scale of five equal steps to the octave


def five(k):
    return 34 + 2.4 * k


def gate_tracks(p):
    p.track('toll', -17, V.bronze, 0, 'void', -5, ratios=FIVE, tail=8, hard=.95, loose=0)
    p.track('hum', -25, None, 0, 'void', -9); p.track('light', -19.5, None, 0, 'void', -6); p.track('wind', -19, None, 0, 'void', -7)
    p.track('people', -22, V.choir, 0, 'void', -4, vowel='oo', to='ah', players=9, bend=dict(attack=2.5, release=3, glide=1.0, dip=.05, vib_wait=1))
    p.track('beat', -17, V.drum, 0, 'void', -9, drum=True, loose=0, length=1.3, skin=.1); p.track('blow', -15, V.boom, 0, 'void', -6, drum=True, length=4.5)


def gate_idle(p, o=0):
    for period, k, v, first in ((3, 10, .35, 0), (4, 7, .5, 0), (5, 5, .6, 0), (6, 2, .8, 0)):  # they strike together once a minute
        p.play('toll', [(o + b, 4, five(k) + 12, v) for b in range(first, 60, period)])
    for i in range(5):
        p.raw('hum', o + i * 12, lambda s, i=i: V.spectrum(five(0), five(0), 20, s, FIVE[:6], a=8, r=8, tilt=1.2, shiver=.25, v=.8))


def gate_opening(p, o=0):
    p.play('blow', [(o, 1, 22, 1)])
    for i in range(16):  # each toll wakes the next step of the scale
        p.play('toll', [(o + i * 2, 4, five(i) + 12, .5 + .03 * i), (o + i * 2, 4, five(0) + 12, .5)])
        p.raw('light', o + i * 2, lambda s, i=i: V.spectrum(five(i + 10), five(i + 10), 33 - i * 2, s, FIVE[1:5], a=min(10, 32 - i * 2) * .7, r=1.5, tilt=.8, shiver=.2, v=.5))
    p.play('beat', [(o + b, 1, 29, .4 + .6 * b / 32) for b in range(0, 32, 2)] + [(o + b, 1, 29, .3 + .4 * b / 32) for b in range(17, 32, 2)])
    p.raw('hum', o, lambda s: V.spectrum(five(0), five(0), 34, s, FIVE, a=3, r=3, tilt=1.0, shiver=.2, v=1))


def gate_passage(p, o=0, n=48):
    for i in range(0, n, 4):  # tones that rise all the time and never arrive
        p.raw('wind', o + i, lambda s, i=i: V.spectrum(five(-2), five(18), 24, s, FIVE[1:6], a=9, r=9, tilt=.9, shiver=.15, v=.8))
    p.play('beat', [(o + b, 1, 29, v) for q in range(0, n, 4) for b, v in ((q, 1), (q + 1.6, .6), (q + 3.2, .7))])
    p.play('toll', [(o + b + d, 4, five(k) + 12, v) for q in range(0, n, 8) for b in (q,) for d, k, v in ((0, 0, .9), (1.6, 7, .5), (3.2, 10, .5), (4.8, 12, .5), (6.4, 5, .5))])
    lines = [[(o + b, 7.6, five(k + s), .8) for b, s in zip(range(0, n, 8), (0, 1, 0, 2, 1, 0))] for k in (7, 10, 12)]
    p.parts('people', lines)


GATE_TEXT = 'Four bells older than people count at four speeds. Once a minute they strike together, and then the gate opens.'


@piece
def scene_gate():
    """Precursor Gate: four bells toll every 3, 4, 5 and 6 seconds, in a scale of five equal steps. Once in sixty seconds they fall together, and
    that is when the gate opens. Three parts, and each is also a loop of its own."""
    p = Piece('scene-gate', 'Precursor Gate', 60, 35, 'five equal steps to the octave', [(0, 'free', '')], GATE_TEXT, carries='Three parts: idle (0:00), opening (1:00), passage (1:32). Each is also a loop of its own.', air=4)
    gate_tracks(p); gate_idle(p); gate_opening(p, 60); gate_passage(p, 92)
    return p


def gate_part(part, fn, bars, version, target, text):
    def build():
        p = Piece(f'scene-gate.{part}', 'Precursor Gate', 60, bars, 'five equal steps to the octave', [(0, 'free', '')], f'{part.capitalize()}, a loop. {text}', target=target, air=4)
        gate_tracks(p); fn(p)
        p.row = dict(cue='scene-gate', version=version, part=part.capitalize())
        return p
    PIECES[f'scene-gate.{part}'] = build
    return build


scene_gate_idle = gate_part('idle', gate_idle, 15, 2, -20, 'Four bells at four speeds. Nobody is here.')
scene_gate_opening = gate_part('opening', gate_opening, 8, 3, -16, 'Each bell wakes the next.')
scene_gate_passage = gate_part('passage', gate_passage, 12, 4, -16, 'Inside. Everything rises and nothing arrives.')


@piece
def scene_capital():
    """Capital: the lift goes up. The key climbs by a step at each stop and the figures of the city start one after another; then the doors open on
    the widest tune of the score."""
    p = Piece('scene-capital', 'Capital', 100, 60, 'E-flat, F and G major', [(0, 'Eb', 'major'), (8, 'F', 'major'), (16, 'G', 'major'), (56, 'Eb', 'major')],
              'The lift goes up through a city of ten million people. At each stop there is more light. Then the doors open.', air=2.5)
    H0, H1 = p.harmony('Ebadd9:8 | Ab/Eb:8 | Eb/G:8 | Abmaj7:8', 0), p.harmony('Fadd9:8 | Bb/F:8 | F/A:8 | Bbmaj7:8', 8)
    G_ = 'G:4 | D/F#:4 | Em7:4 | Cmaj7:4 | G/B:4 | C:4 | Am7:4 | Dsus4:2 D:2'
    B_ = 'Cmaj7:4 | D/C:4 | Bm7:4 | Em7:4 | Am7:4 | G/B:4 | C:4 | Dsus4:2 D:2'
    H2 = p.harmony('Gadd9:8 | Cmaj7/G:8 | D:16', 16); H3, H4, H5, H6 = p.harmony(G_, 24), p.harmony(B_, 32), p.harmony(G_, 40), p.harmony('Cmaj7:8 | G/B:8 | Am7:8 | G:8', 48); H7 = p.harmony('Ebadd9:16', 56)
    T = 'B4:3 D5:1 | A5:3 F#5:1 | G5:2 E5:1 B4:1 | E5:3 D5:1 | D5:3 G5:1 | E5:2 G5:1 C6:1 | C6:2 B5:1 A5:1 | G5:2 A5:2'
    U = 'B5:3 G5:1 | A5:2 F#5:2 | D5:1 F#5:1 A5:2 | G5:3 E5:1 | C5:1 E5:1 A5:2 | B5:2 D6:2 | C6:1 B5:1 G5:2 | A5:3 r:1'
    a, u, b2 = tune(T, 24, .9), tune(U, 32, .95), tune(T, 40)
    coda = tune('B4:3 D5:1 | G5:4 | D5:3 B4:1 | G4:4 | C5:3 E5:1 | A4:4 | B4:7 r:1', 48, .6)
    p.track('violins', -15, V.strings, .1, 'nave', -9, melody=True, players=14, bright=1.0, bend=dict(attack=.16, release=.8, glide=.06, swell=.25)); p.play('violins', a + u + b2)
    p.track('horns', -17, V.horns, -.15, 'nave', -8, melody=True, players=5, bright=.9, bend=dict(attack=.14, release=.6, glide=.05, swell=.3)); p.play('horns', [(b, d, m - 12, v) for b, d, m, v in u + b2])
    p.track('piano', -18, V.piano, 0, 'hall', -7, melody=True, felt=.6); p.play('piano', coda)
    mel = a + u + b2 + coda; lift = H0 + H1 + H2; view = H3 + H4 + H5 + H6
    p.track('city', -23, V.piano, -.25, 'hall', -9, felt=.35, loose=.005, auto=[(0, 0), (24, -2), (48, 0), (56, 0)]); p.play('city', run(lift + view + H7, (0, 2, 4, 1, 3, 5, 2, 4), .5, 58, 82, (.7, .45, .55, .45, .65, .45, .55, .45)))
    p.track('trams', -27, V.pluck, .3, 'hall', -9, (.75, -9), cut=5, dec=.12, auto=[(8, -6), (16, 0), (48, -2), (56, -12)], sweep=[(0, 1500), (8, 1500), (23, 6000), (48, 4000), (56, 1500)]); p.play('trams', run(H1 + H2 + view, (0, 3, 5, 2, 4, 6, 3, 5), .25, 60, 90, (.9, .5, .65, .5)))
    p.track('strings', -22, V.strings, 0, 'hall', -8, players=9, bright=.6, bend=dict(attack=.6, release=1.6, glide=.1, dip=.2), auto=[(4, -8), (16, -2), (24, 1), (48, -1), (56, -8)]); p.parts('strings', voices(lift + view, 53, 71, 4, mel))
    p.track('choir', -21.5, V.choir, 0, 'nave', -7, vowel='oo', to='ah', players=12, bend=dict(attack=.7, release=1.6, glide=.1, dip=.15), auto=[(16, -6), (23, 1), (32, 1), (48, -4)]); p.parts('choir', voices(H2 + H3 + H4 + H5 + H6, 58, 76, 3, mel))
    p.track('basses', -20, V.strings, 0, 'hall', -11, players=6, bright=.55, vib=4, bend=dict(attack=.4, release=1.2), auto=[(0, -4), (16, -2), (24, 1), (48, -2)]); p.play('basses', bass(lift + view + H7, 38))
    p.track('drum', -20, V.drum, 0, 'nave', -8, drum=True, length=1.5, skin=.2); p.steps('drum', range(24, 48), ('X...', 'x..o'), 31, .9, 1); p.steps('drum', range(20, 24), ('o...', 'o.o.', 'oxox', 'xxxx'), 38, .8, 1)
    p.track('bell', -25, V.bronze, .2, 'nave', -6, drum=True, hard=.6, ratios=(.5, 1, 1.2, 1.5, 2, 2.5, 3, 4)); p.play('bell', [(b * 4, 3, m, v) for b, m, v in ((0, 63, .5), (8, 65, .6), (16, 67, .7), (24, 55, 1), (32, 60, .8), (40, 55, 1))])
    p.track('crash', -25, V.crash, 0, 'nave', -8, drum=True, length=2.6); p.play('crash', [(96, 1, 60, 1), (160, 1, 60, .9)])
    p.track('fall', -20, V.boom, 0, 'nave', -10, drum=True); p.play('fall', [(96, 1, 31, .9), (160, 1, 31, .8)])
    return p


@piece
def scene_boarding():
    """Boarding: dry drums in a steel corridor and one bass figure that never leaves. Each door is a stop: the music halts, two notes of an alarm lamp
    turn in the dark, and then the figure runs again with one part more."""
    p = Piece('scene-boarding', 'Boarding', 160, 88, 'C minor', [(0, 'C', 'harmonic')],
              'A steel corridor and one bass figure that keeps running. At each door everything stops, a lamp turns, and then you go through.', True, air=1.5)
    A_, B_ = 'Cm:16 | Ab:8 | Fm:4 G:4', 'Fm:8 | Ab:8 | Cm/Eb:8 | G:8'
    H0, H1, H2 = p.harmony('Cm:32', 0), p.harmony(A_, 8), p.harmony(A_, 16); D1 = p.harmony('Cm:8 | Abmaj7:8', 24); H3, H4 = p.harmony(A_, 28), p.harmony(B_, 36); D2 = p.harmony('Fm:8 | Gsus4:8', 44)
    H5, H6, H7, H8 = p.harmony(A_, 48), p.harmony(B_, 56), p.harmony(A_, 64), p.harmony(B_, 72); H9 = p.harmony('Cm:32', 80)
    T = 'G4:1 C5:1.5 Eb5:1.5 | Eb5:1.5 C5:2.5 | G4:1 C5:1.5 G5:1.5 | Eb5:1.5 C5:1.5 r:1 | Eb5:1 C5:1.5 Ab4:1.5 | Eb5:1.5 C5:1.5 Eb5:1 | Ab4:1 C5:1.5 F5:1.5 | D5:1.5 B4:1.5 r:1'
    U = 'C5:1 F5:1.5 Ab5:1.5 | Ab5:1.5 F5:2.5 | Eb5:1 C6:1.5 Ab5:1.5 | C6:1.5 Eb5:1.5 r:1 | C5:1 Eb5:1.5 G5:1.5 | C6:1.5 G5:1.5 Eb5:1 | D5:1 G5:1.5 B4:1.5 | D5:1.5 r:2.5'
    a, u = tune(T, 28, .85) + tune(T, 48, .95) + tune(T, 64), tune(U, 36, .9) + tune(U, 56) + tune(U, 72)
    p.track('run', -15, V.lead, .1, 'room', -12, (.75, -15), melody=True, cut=4, bend=dict(attack=.012, release=.15, glide=.03, dip=.4, vib_wait=.35)); p.play('run', a + u)
    p.track('lamp', -20, V.growl, 0, 'hall', -7, rate=.8, bend=dict(attack=.08, release=.5, glide=.12, dip=.3)); p.play('lamp', [(b * 4 + o, 2, m, .8) for b in (0, 2, 4, 6, 24, 26, 44, 46, 80, 82, 84, 86) for o, m in zip((0, 4), {44: (65, 60), 46: (67, 62), 26: (68, 63)}.get(b, (67, 63)))])
    fig = [(0, 0, 1), (.75, 0, .8), (1.5, 12, .9), (2, 0, .7), (2.75, 7, .85), (3.25, 0, .75), (3.5, 10, .85)]
    body_ = H1 + H2 + H3 + H4 + H5 + H6 + H7 + H8
    p.track('fig', -18.5, V.reese, 0, 'cabin', -16, duck=.45, cut=900, move=.5, rate=2.67, cents=12, bend=dict(attack=.006, release=.05, glide=.015, dip=.4, swell=0), auto=[(4, -8), (8, 0), (80, -4), (88, -12)]); p.track('sub', -19, V.sub, 0, 'cabin', None, duck=.6, bend=dict(attack=.01, release=.05, glide=.02, dip=.3, swell=0))
    third = lambda c, k: k if k != 10 or 'm' in c[4] else 9
    for c in H0[:1] + body_ + H9:
        for q in range(16 if c[0] == 0 else 0, int(c[1]), 4):
            p.play('fig', [(c[0] + q + o, .42, near(c[2], 41) + third(c, k) if c[2] == c[3][0] or k in (0, 12) else near(c[2], 41), v) for o, k, v in fig]); p.play('sub', [(c[0] + q + o, .5, near(c[2], 31), v) for o, k, v in fig if k in (0, 12)])
    p.track('pad', -25, V.pad, 0, 'hall', -9, duck=.35, cut=1300, eq=[('hp', 200)], bend=dict(attack=.2, release=.8, glide=.05, dip=.15), auto=[(24, 3), (28, -2), (36, 0), (44, 3), (48, -1), (72, 1)]); p.parts('pad', voices(D1 + H3 + H4 + D2 + H5 + H6 + H7 + H8, 55, 72, 4, a + u))
    p.track('arp', -27, V.pluck, .35, 'room', -12, (.75, -10), duck=.3, cut=6, dec=.1); p.play('arp', run(H5 + H6 + H7 + H8, (0, 2, 4, 1, 3, 5, 2, 4), .25, 60, 84, (.95, .5, .6, .5)))
    p.track('stab', -21.5, V.stab, 0, 'room', -11, duck=.3, eq=[('hp', 220)])
    for ln in voices(H7 + H8, 57, 74, 3, a + u):
        p.play('stab', [(b + q + o, .4, m, .8) for b, d, m, _ in ln for q in range(0, int(d), 4) for o in (.5, 2.5)])
    drum_kit(p, -13.5, -14, -27); p.tracks['snare']['wet'] = -18; on = [*range(8, 24), *range(28, 44), *range(48, 80)]
    fills = [23, 35, 43, 55, 63, 71, 79]
    p.steps('kick', on, ('X.....x...X.....', 'X..x......X..x..'), 34); p.steps('snare', [b for b in on if b not in fills], '....X.......X...', 56); p.steps('snare', fills, '....X..x..x.X.xX', 56); p.steps('ghost', on, ('.......-.-.....-', '..-....-.-....-.'), 58); p.steps('hats', on, 'x-oox-oox-oox-ox', 60)
    p.track('pipe', -23, V.drum, .3, 'room', -8, drum=True, length=.35, skin=.6, sag=.5); p.steps('pipe', [*range(4, 8), *range(12, 24), *range(48, 80)], ('...x......x.....', '......x......x..'), 55)
    p.track('door', -16, V.boom, 0, 'hall', -10, drum=True, length=2.6); p.play('door', [(b * 4, 1, 31, 1) for b in (0, 8, 24, 28, 44, 48, 64, 80)]); p.play('crash', [(b * 4, 1, 60, 1) for b in (8, 28, 48, 64)])
    p.steps('snare', [47], 'o.o.x.x.xxxx....', 56, .8); p.steps('kick', [25, 26, 45, 46], 'X.x.............', 34, .7)
    p.cuts = [(27.6, 27.98), (47.76, 47.98)]
    return p


HIDE = {'safe': ('breath', 'floor', 'keys', 'rock'), 'near': ('engine', 'heart', 'low'), 'seen': ('wire', 'eye', 'horn')}


def hiding(name='scene-hiding', only=None):
    p = Piece(name, 'Hiding', 60, 36, 'C-sharp minor', [(0, 'C#', 'harmonic')],
              'Engines cold, lights off, a rock between you and them. Two chords breathe in and out. Then something passes, stops, and turns toward you.', target={None: -16, 'safe': -21, 'near': -20, 'seen': -18}[only], air=3)
    H = p.harmony('C#madd9:8 | Amaj7:8 | F#m7/A:8 | G#sus4:8 | C#madd9:8 | Amaj7:8 | F#m7:8 | G#sus4:8 | C#madd9:8 | F#m7/A:8 | Amaj7:8 | G#sus4:8 | C#madd9:8 | Amaj7:8 | F#m7/A:8 | G#sus4:8 | C#madd9:16', 0)
    line = tune('r:4 | G#4:2 C#5:2 | r:2 E5:2 | D#5:4 | r:4 | A4:2 C#5:2 | r:2 B4:2 | G#4:4 | r:4 | G#4:2 C#5:2 | r:2 G#5:2 | E5:4 | r:4 | A4:2 E5:2 | r:2 D#5:2 | C#5:4 | r:4 | G#4:2 C#5:2 | r:2 D#5:2 | C#5:4 | r:4 | A4:2 E5:2 | r:2 C#5:2 | D#5:4 | r:4 | G#4:2 C#5:2 | r:2 A4:2 | C#5:4 | r:4 | F#4:2 A4:2 | r:2 C#5:2 | D#5:4 | r:4 | G#4:2 E5:2 | r:2 D#5:2 | C#5:3 r:1', 0, .6)
    story = (lambda pts: pts) if only is None else (lambda pts: None)
    calm, near_, seen = story([(0, 2), (8, 0), (18, -6), (27.5, -8), (28, 3), (36, 2)]), story([(0, -60), (7, -40), (9, -8), (14, 0), (26, 2), (27.5, 2), (28, -14), (32, -40), (36, -60)]), story([(0, -60), (15, -60), (17, -8), (24, 0), (27.6, 4), (28, -60), (36, -60)])
    p.track('breath', -21, V.pad, 0, 'nave', -7, cut=950, voices=5, auto=calm, bend=dict(attack=2.2, release=3.2, glide=.1, swell=.5, dip=.1), eq=[('hp', 110)])
    p.parts('breath', [[(b + k, 2.6, m, .8) for b, d, m, _ in ln for k in range(0, int(d), 8)] for ln in voices(H, 49, 68, 4, line)])
    p.track('floor', -21, V.drone, 0, 'void', -10, auto=calm, dark=1.4, bend=dict(attack=3, release=4, swell=0)); p.play('floor', [(b * 4, 33, 37, .8) for b in (0, 9, 18, 27)])
    p.track('keys', -19, V.piano, .1, 'nave', -5, melody=True, auto=calm, felt=.85, loose=.014); p.play('keys', line)
    p.track('rock', -27, V.gut, -.4, 'void', -3, auto=calm, length=.5, bright=.4); p.play('rock', [(b, 1, m, v) for b, m, v in ((11, 37, .5), (30, 44, .4), (53, 37, .5), (77, 44, .4), (101, 37, .5), (126, 44, .5))])
    p.track('engine', -20, None, 0, 'hall', -10, auto=near_, eq=[('lp', 1400)])
    for i in range(4):  # it comes near, passes, and drops in pitch as it leaves
        p.raw('engine', i * 36 + 4, lambda s, i=i: V.spectrum(33.2, 31.4, 30, s, (1, 1.01, 2, 2.02, 3, 4.01, 5, 6, 8), a=14, r=13, tilt=.7, shiver=.35, v=1))
    p.track('heart', -18, V.drum, 0, 'room', -14, drum=True, loose=0, length=.6, skin=.08, sag=2, auto=near_); p.play('heart', [(b + o, 1, m, v) for b in range(144) for o, m, v in ((0, 38, .8), (.3, 35, .55))])
    p.track('low', -22, V.sub, 0, 'cabin', None, warm=.4, auto=near_, bend=dict(attack=1, release=1.5, glide=.3)); p.play('low', bass(H, 32))
    p.track('wire', -21, V.strings, 0, 'hall', -7, players=6, bright=.9, vib=3, auto=seen, eq=[('hp', 400)], bend=dict(attack=2.5, release=1.0, glide=1.5, dip=.05, swell=.5)); p.parts('wire', [[(b, 12, m + s, .8) for b, s in zip(range(0, 144, 12), (0, 0, 1, 1, 0, 0, 1, 2, 1, 0, 1, 0))] for m in (80, 81, 87)])
    p.track('eye', -21, V.ping, .2, 'hall', -6, (.75, -8), tail=.5, metal=.5, auto=seen, loose=0); p.play('eye', [(b * .5, .3, 92, .9 if b % 4 == 0 else .5) for b in range(288)])
    p.track('horn', -19, V.horns, -.1, 'nave', -7, players=3, formant=600, bright=.9, edge=1.6, auto=seen, bend=dict(attack=1.6, release=.8, glide=.3, swell=.7, fall=1)); p.play('horn', [(b, 6, 37, .8) for b in range(8, 144, 16)]); p.play('horn', [(b + 6, 3, 38, .9) for b in range(8, 144, 16)])
    if only:
        p.tracks = {k: t for k, t in p.tracks.items() if k in HIDE[only]}
        i = list(HIDE).index(only)
        p.idea = f'{only.capitalize()}, a layer to add. ' + {'safe': 'Two chords that breathe, and you.', 'near': 'Add this when they come close: an engine goes past, and your heart.', 'seen': 'Add this when they turn toward you.'}[only]
        p.row = dict(cue='scene-hiding', version=i + 2, part=only.capitalize(), layer=True)
    else:
        p.carries = 'Three layers with the same length and beat, made to be added: safe, near, seen.'
        p.cuts = [(27.7, 27.97)]
    return p


PIECES['scene-hiding'] = hiding
for _k in HIDE:
    PIECES[f'scene-hiding.{_k}'] = lambda k=_k: hiding(f'scene-hiding.{k}', k)


# ------------------------------------------------------------ battles of two factions, built from layers
# One plan for every fight: 144 beats a minute, D minor, 32 bars. The side called A speaks in bars 0-7, side B in 8-15, then they trade two bars
# each, then both speak at once: A high, B low. So each faction needs two layers (as A, as B), and any A fits any B over the same core.
BATTLE = 'Dm:8 | Bb:8 | Gm:4 | Eb:4 | A:8'
SIDES = {
    'union': dict(name='Extrasolar Union',
        tune='A3:3 D4:1 | F4:3 D4:1 | D4:1 F4:1 Bb4:2 | F4:3 D4:1 | G4:3 Bb4:1 | G4:3 Bb4:1 | A4:1 G4:1 E4:2 | C#4:3 r:1',
        a='A3:3 D4:1 | F4:3 r:1 | r:8 | D4:3 G4:1 | Bb4:3 r:1 | r:8', b='r:8 | F4:3 Bb4:1 | D5:3 r:1 | r:8 | E4:3 A4:1 | C#5:3 r:1',
        high='D5:3 F5:1 | A5:3 F5:1 | Bb5:3 F5:1 | D5:4 | G5:3 D5:1 | G5:3 Bb5:1 | A5:4 | E5:3 r:1', low='D3:3 A3:1 | D4:4 | Bb3:3 F3:1 | D4:4 | G3:3 D4:1 | Eb4:4 | A3:3 E4:1 | C#4:3 r:1'),
    'federation': dict(name='Golden Federation',
        tune='A4:2 D4:1 E4:1 | F4:2 A4:2 | D5:2 F5:1 Eb5:1 | D5:2 Bb4:2 | D5:2 Bb4:1 G4:1 | Bb4:2 G4:2 | A4:2 C#5:1 D5:1 | E5:3 r:1',
        a='A4:2 D4:1 E4:1 | F4:3 r:1 | r:8 | D5:2 G4:1 A4:1 | Bb4:3 r:1 | r:8', b='r:8 | F5:2 Bb4:1 C5:1 | D5:3 r:1 | r:8 | E5:2 A4:1 B4:1 | C#5:3 r:1',
        high='A5:2 F5:2 | D5:4 | D5:2 F5:2 | Bb5:4 | Bb5:2 G5:2 | Eb5:4 | E5:2 A5:2 | C#6:3 r:1', low='D4:2 A3:2 | F4:2 D4:2 | D4:2 Bb3:2 | F4:2 D4:2 | D4:2 G3:2 | G4:2 Eb4:2 | E4:2 A3:2 | C#4:3 r:1'),
    'navy': dict(name='Jovian Systems Navy',
        tune='A4:1.5 G4:.5 D5:2 | F5:3 A5:1 | F5:1.5 Eb5:.5 D5:2 | Bb4:3 r:1 | D5:1.5 C5:.5 Bb4:2 | G5:3 Eb5:1 | E5:1.5 D5:.5 C#5:2 | A4:3 r:1',
        a='A4:1.5 G4:.5 D5:2 | F5:3 r:1 | r:8 | D5:1.5 C5:.5 G5:2 | Eb5:3 r:1 | r:8', b='r:8 | F5:1.5 Eb5:.5 Bb5:2 | D5:3 r:1 | r:8 | E5:1.5 D5:.5 A5:2 | C#5:3 r:1',
        high='A5:4 | F5:3 D5:1 | F5:4 | Bb5:3 F5:1 | D5:4 | G5:3 Eb5:1 | A5:4 | E5:3 r:1', low='D4:4 | A3:4 | F4:4 | D4:4 | Bb3:4 | G4:4 | E4:4 | A3:3 r:1'),
    'reach': dict(name="Perdition's Reach",
        tune='D3:3 Eb3:1 | D3:4 | D3:3 Eb3:1 | F3:4 | G3:3 F3:1 | Eb3:3 G3:1 | A3:3 Bb3:1 | A3:3 r:1',
        a='D3:3 Eb3:1 | D3:3 r:1 | r:8 | G3:3 F3:1 | Eb3:3 r:1 | r:8', b='r:8 | D3:3 Eb3:1 | F3:3 r:1 | r:8 | A3:3 Bb3:1 | A3:3 r:1',
        high='D4:3 Eb4:1 | D4:4 | F4:3 Eb4:1 | D4:4 | G4:3 F4:1 | Eb4:4 | E4:3 F4:1 | E4:3 r:1', low='D3:3 Eb3:1 | D3:4 | D3:3 Eb3:1 | F3:4 | G3:3 F3:1 | Eb3:4 | E3:3 F3:1 | E3:3 r:1'),
    'uic': dict(name='Ultramarine Interstellar Combine',
        tune='F4:3 E4:1 | A4:4 | D5:3 C5:1 | Bb4:3 r:1 | D5:2 Bb4:2 | G4:3 Bb4:1 | C#5:2 E5:2 | A4:3 r:1',
        a='F4:3 E4:1 | A4:3 r:1 | r:8 | Bb4:3 A4:1 | G4:3 r:1 | r:8', b='r:8 | D5:3 C5:1 | F5:3 r:1 | r:8 | C#5:3 B4:1 | E5:3 r:1',
        high='F5:3 E5:1 | A5:4 | D5:3 C5:1 | F5:4 | G5:2 Bb5:2 | G5:4 | A5:3 G5:1 | E5:3 r:1', low='D4:2 F4:2 | A3:4 | Bb3:2 D4:2 | F4:4 | G3:2 D4:2 | Eb4:4 | A3:2 C#4:2 | E4:3 r:1'),
    'asi': dict(name='Aggregated Synthetic Intelligence',
        tune='A4:.75 D4:.75 G#4:.5 A4:2 | F4:3 r:1 | F4:.75 Bb3:.75 E4:.5 F4:2 | D4:3 r:1 | D5:.75 G4:.75 C#5:.5 D5:2 | Bb4:3 r:1 | E5:.75 A4:.75 D#5:.5 E5:2 | C#5:3 r:1',
        a='A4:.75 D4:.75 G#4:.5 A4:2 | F4:3 r:1 | r:8 | D5:.75 G4:.75 C#5:.5 D5:2 | Bb4:3 r:1 | r:8', b='r:8 | F5:.75 Bb4:.75 E5:.5 F5:2 | D5:3 r:1 | r:8 | E5:.75 A4:.75 D#5:.5 E5:2 | C#5:3 r:1',
        high='A5:4 | D5:4 | F5:4 | Bb5:4 | D5:4 | G5:4 | E5:4 | A5:3 r:1', low='D3:4 | A3:4 | Bb3:4 | F3:4 | G3:4 | Eb4:4 | A3:4 | C#4:3 r:1'),
}


def side_lines(f, role, at):
    s = SIDES[f]
    flat = lambda t: t.replace('r:8', 'r:4 | r:4')
    return tune(s['tune'], at + (0 if role == 'a' else 8), .9) + tune(flat(s[role]), at + 16, .95) + tune(s['high' if role == 'a' else 'low'], at + 24)


def side_spans(role, at):
    """The bars in which this side speaks: its own figure plays only there."""
    first = range(0, 8) if role == 'a' else range(8, 16)
    own = (16, 17, 20, 21) if role == 'a' else (18, 19, 22, 23)
    return [at + b for b in (*first, *own, *range(24, 32))]


def side_tracks(p, f, role, starts):
    """Everything that one faction adds to a fight: its tune, and one figure that nobody else has."""
    n = lambda s: f'{f}-{role}-{s}'
    ln = [x for at in starts for x in side_lines(f, role, at)]
    bars = [b for at in starts for b in side_spans(role, at)]
    cells = [(b * 4, 4, *next(c for c in p.harm if c[0] <= b * 4 < c[0] + c[1])[2:]) for b in bars]
    pan = -.15 if role == 'a' else .15
    up = [(b, d, m + 12, v) for b, d, m, v in ln]
    if f == 'union':  # low brass and exact field drums
        p.track(n('tune'), -15, V.horns, pan, 'hall', -10, melody=True, players=6, bright=1.0, formant=460, bend=dict(attack=.06, release=.35, glide=.03, dip=.45, swell=.25)); p.play(n('tune'), ln)
        p.track(n('field'), -25, V.snare, -pan, 'hall', -10, drum=True, length=.07, body_=.35, crack=.8); p.steps(n('field'), bars, ('x..o x.oo x..o x.oo', 'x..o x.oo xooo x.x.'), 57)
        p.track(n('plate'), -20, V.drum, 0, 'nave', -9, drum=True, length=1.3, skin=.3); p.steps(n('plate'), bars, 'X.....x.........', 38)
    elif f == 'federation':  # trumpets that multiply, and gold above them
        p.track(n('tune'), -15.5, V.horns, pan, 'hall', -9, melody=True, players=4, bright=.95, formant=1000, bend=dict(attack=.04, release=.3, glide=.02, dip=.5, swell=.2)); p.play(n('tune'), ln)
        p.track(n('mass'), -21, V.choir, 0, 'nave', -8, vowel='ah', players=12, bend=dict(attack=.12, release=.6, glide=.05, dip=.2)); p.play(n('mass'), [(b, d, m - 12 if role == 'a' else m, v) for b, d, m, v in ln])
        p.track(n('bell'), -24, V.bronze, -pan, 'nave', -7, drum=True, hard=.7, tail=3.5, ratios=(.5, 1, 1.2, 1.5, 2, 2.5, 3, 4)); p.play(n('bell'), [(c[0], 3, near(c[2], 57), .8) for c in cells if (c[0] // 4) % 2 == 0])
        p.track(n('gold'), -26, V.pluck, .3, 'hall', -9, cut=6, dec=.16); p.play(n('gold'), run(cells, (0, 2, 4, 5, 4, 2), 1 / 3, 65, 88, (.9, .6, .7)))
    elif f == 'navy':  # the cold lead, and the count of seven
        p.track(n('tune'), -15.5, V.lead, pan, 'hall', -11, (.75, -14), melody=True, cut=4.2, bite=1.1, bend=dict(attack=.012, release=.18, glide=.05, dip=.35)); p.play(n('tune'), ln)
        k = [(b, d, m, v * (1 if i % 7 == 0 else (.7 if i % 7 in (3, 5) else .42))) for i, (b, d, m, v) in enumerate(run(cells, (0, 3, 1, 4, 2, 5, 3), .25, 62, 86))]
        p.track(n('count'), -23, V.pluck, -pan * 2, 'room', -12, (.75, -9), cut=6, dec=.08, res=.3, loose=0); p.play(n('count'), k)
    elif f == 'uic':  # strings with long bows over a bright, even piano
        p.track(n('tune'), -15, V.strings, pan, 'hall', -9, melody=True, players=12, bright=1.05, bend=dict(attack=.08, release=.4, glide=.05, swell=.25)); p.play(n('tune'), ln)
        p.track(n('light'), -22.5, V.piano, -pan * 2, 'hall', -10, (.75, -12), felt=.15); p.play(n('light'), run(cells, (0, 2, 4, 5, 3, 4, 1, 2), .5, 65, 86, (.9, .6, .75, .6)))
        p.track(n('horn'), -21, V.horns, 0, 'nave', -8, players=4, bright=.8, bend=dict(attack=.1, release=.5, swell=.3)); p.play(n('horn'), [(c[0], 3.8, near(c[3][2], 57), .8) for c in cells])
    elif f == 'asi':  # one dead exact voice, and a clock that counts in fives
        p.track(n('tune'), -15.5, V.lead, pan, 'room', -13, (.75, -13), melody=True, cut=6, bite=1.6, square=1.0, vib=0, res=.3, loose=0, bend=dict(attack=.004, release=.06, glide=.004, dip=.5, swell=0, vib_wait=99)); p.play(n('tune'), ln)
        p.track(n('clock'), -22, exact, -pan * 2, 'room', -14, loose=0, cut=9, dec=.03); p.play(n('clock'), [(c[0] + k / 4, .1, near(c[3][(c[0] // 4 + k) % 3], 74 + 12 * (k % 2)), .9) for c in cells for k in range(16) if (int(c[0]) * 4 + k) % 5 == 0])
        p.track(n('cut'), -19, V.stab, 0, 'room', -13, loose=0, cents=3, cut=12, dec=.08, eq=[('hp', 200)]); p.play(n('cut'), [(c[0] + o, .2, near(q, 60 + 6 * i), .9) for c in cells for i, q in enumerate(c[3]) for o in ((0, 2.75) if int(c[0]) % 8 == 0 else (1.75,))])
    else:  # one throat, a crowd behind it, and a heart at twice the speed
        p.track(n('tune'), -15.5, V.creature, pan, 'nave', -9, melody=True, rough=.45, size=.82, eq=[('hs', 1500, 8)], bend=dict(attack=.05, release=.4, glide=.16, dip=.2, swell=.3, scoop=1.5, fall=2)); p.play(n('tune'), ln)
        p.track(n('crowd'), -18.5, V.choir, 0, 'nave', -8, melody=True, vowel='oh', to='ah', players=12, size=.87, cents=22, eq=[('hs', 1500, 5)], bend=dict(attack=.06, release=.4, glide=.14, dip=.2)); p.play(n('crowd'), ln if role == 'a' else up)
        p.track(n('heart'), -19, V.drum, 0, 'hall', -12, drum=True, loose=0, length=.6, skin=.12, sag=3); p.steps(n('heart'), bars, 'X.x.....X.x.....', 40)
    return ln


def core_tracks(p, starts, mel=()):
    """What every fight shares: drums, bass, and a quiet chord."""
    H = [c for at in starts for c in p.harm if at * 4 <= c[0] < (at + 32) * 4]
    p.track('engine', -20, V.pluck, 0, 'cabin', -20, duck=.5, cut=6.5, dec=.13, res=.2, square=.7, loose=.001, sat=1.5, width=.4); p.play('engine', [(b + i / 4, .2, near(r, 38) + (12 if i % 8 in (3, 6) else 0), 1 if i % 4 == 0 else .7) for b, d, r, *_ in H for i in range(int(d * 4))])
    p.track('sub', -19.5, V.sub, 0, 'cabin', None, duck=.6, bend=dict(attack=.015, release=.07, glide=.03, dip=.2, swell=0)); p.play('sub', bass(H, 31, 4, .97))
    p.track('pad', -26, V.pad, 0, 'nave', -10, duck=.45, cut=1300, eq=[('hp', 190)], bend=dict(attack=.15, release=.7, glide=.05, dip=.15)); p.parts('pad', voices(H, 53, 70, 3, mel))
    drum_kit(p, -13.5, -14.5, -28)
    for at in starts:
        fill = [at + 7, at + 15, at + 23, at + 31]
        dnb(p, range(at, at + 32), fill, 31, 55); p.steps('ride', range(at + 24, at + 32), 'x...x...x...x...', 60)
        p.play('crash', [((at + b) * 4, 1, 60, .9) for b in (0, 8, 16, 24)])


def battle(name, x, y, version):
    """Two rounds: first x is side A and y is side B, then the other way round."""
    p = Piece(name, f'{SIDES[x]["name"]} against {SIDES[y]["name"]}', 144, 80, 'D minor', [(0, 'free', '')], '', True, air=1)
    for b in range(8, 72, 8):
        p.harmony(BATTLE, b)
    p.harmony('Dm:32', 0); p.harmony('Dm:32', 72)
    mel = side_tracks(p, x, 'a', [8]) + side_tracks(p, y, 'b', [8]) + side_tracks(p, y, 'a', [40]) + side_tracks(p, x, 'b', [40])
    core_tracks(p, [8, 40], mel)
    p.play('engine', [(b + i / 4, .2, 38 + (12 if i % 8 in (3, 6) else 0), 1 if i % 4 == 0 else .7) for q in (0, 288) for b in range(q, q + 32, 4) for i in range(16)])
    p.tracks['engine']['sweep'] = [(0, 200), (7.9, 3000), (8, 5000), (72, 5000), (80, 200)]
    p.play('kick', [(b, .2, 31, .8) for b in range(16, 32, 4)]); p.play('sub', [(b, 7.8, 26, .7) for b in (16, 24, 288, 296)])
    p.track('rise', -21, V.rise, 0, 'hall', -10, drum=True); p.play('rise', [(24, 7.8, 50, .8), (24, 7.8, 57, .7)])
    p.track('drop', -17, V.boom, 0, 'hall', -12, drum=True); p.play('drop', [(32, 1, 26, 1), (160, 1, 26, 1), (288, 1, 26, .9)])
    p.idea = 'You hear who fights: each side has its own tune and its own drums. They answer each other, then speak at the same time; in the second round the other side leads.'
    p.carries = 'Built from layers that the game can mix: one core and two layers for each faction.'
    p.row = dict(cue='battle-two-factions', version=version, part=p.title)
    return p


def battle_layer(name, f, role, version):
    """One layer alone, at the level that it has in a mix. Core plus any A plus any B is a fight."""
    p = Piece(name, 'Battle of two factions', 144, 32, 'D minor', [(0, 'free', '')], '', True, air=1)
    for b in range(0, 32, 8):
        p.harmony(BATTLE, b)
    p.fixed = -8.6  # with this gain each core + A + B stands near -16 LUFS with its true peak under -1 dB
    if f == 'core':
        core_tracks(p, [0]); part = 'Core'
        p.idea = 'Core, a layer: drums, bass and a quiet chord. Every fight uses it.'
    else:
        p.beatmap = [(b * 4 + k / 4, .2, 31, 1) for b in range(32) for k, c in enumerate(BREAK[b % 4]) if c == 'X']
        side_tracks(p, f, role, [0]); part = f'{SIDES[f]["name"]}, side {role.upper()}'
        p.idea = f'{part}, a layer to add to the core. ' + ('This side speaks first and takes the high line at the end.' if role == 'a' else 'This side answers and takes the low line at the end.')
    p.row = dict(cue='battle-two-factions', version=version, part=part, layer=True)
    return p


PIECES['battle.navy-reach'] = lambda: battle('battle.navy-reach', 'navy', 'reach', 1)
PIECES['battle.uic-asi'] = lambda: battle('battle.uic-asi', 'uic', 'asi', 16)
PIECES['battle.union-federation'] = lambda: battle('battle.union-federation', 'union', 'federation', 2)
for _i, (_f, _r) in enumerate([('core', '')] + [(f, r) for f in SIDES for r in 'ab']):
    _n = f'battle.{_f}' + (f'-{_r}' if _r else '')
    PIECES[_n] = lambda n=_n, f=_f, r=_r, i=_i: battle_layer(n, f, r, i + 3)


# ------------------------------------------------------------ second versions of two pieces: another idea
def knife_range_2():
    """Combat, second idea: the bass is the tune. A figure of two bars is heard first on a soft piano, slow and pretty; then the drums fall in and the
    same notes are the bass line. There is no long melody: short calls of a cut voice, late chords, and holes. Cool, not heroic."""
    p = Piece('knife-range.2', 'Cold Lock', 174, 104, 'F minor', [(0, 'F', 'minor')],
              'Another idea for combat. A pretty figure on a piano turns out to be the bass line. No big tune: a cut voice, late chords, and holes. Cool, not heroic.', True, air=1.5)
    A_, B_ = 'Fm9:8 | Dbmaj9:8', 'Bbm9:8 | Dbmaj9:8 | Ab/C:8 | Cm7:8'
    H0 = p.harmony(' | '.join([A_] * 2), 0) + p.harmony(' | '.join([A_] * 2), 8); HA = [c for b in range(16, 32, 4) for c in p.harmony(A_, b)]; HB = p.harmony(B_, 32) + p.harmony(B_, 40)
    HK = p.harmony('Dbmaj9:16 | Ab/C:16 | Bbm9:16 | Cm7:16', 48); HC = [c for b in range(64, 80, 4) for c in p.harmony(A_, b)]; HD = p.harmony(B_, 80) + p.harmony(B_, 88); H9 = p.harmony(' | '.join([A_] * 2), 96)
    hook = {'Fm9': 'F2:.75 r:.25 Ab2:.5 C3:.5 r:.5 Eb3:.75 C3:.75 | r:.5 F2:1 r:.25 Ab2:.75 G2:.5 Eb2:1', 'Dbmaj9': 'Db2:.75 r:.25 F2:.5 Ab2:.5 r:.5 C3:.75 Ab2:.75 | r:.5 Db2:1 r:.25 F2:.75 Eb2:.5 C2:1',
            'Bbm9': 'Bb1:.75 r:.25 Db2:.5 F2:.5 r:.5 Ab2:.75 F2:.75 | r:.5 Bb1:1 r:.25 Db2:.75 C2:.5 Ab1:1', 'Ab/C': 'C2:.75 r:.25 Eb2:.5 Ab2:.5 r:.5 C3:.75 Ab2:.75 | r:.5 C2:1 r:.25 Eb2:.75 Db2:.5 C2:1',
            'Cm7': 'C2:.75 r:.25 Eb2:.5 G2:.5 r:.5 Bb2:.75 G2:.75 | r:.5 C2:1 r:.25 Eb2:.75 G2:.5 C2:1'}
    line = lambda cells, up=0, v=.9: [n for b, d, _, _, s in cells for k in range(0, int(d), 8) for n in tune(hook[s], int(b + k) // 4, v, up)]
    p.track('piano', -17.5, V.piano, -.05, 'hall', -7, (.75, -13), felt=.6, auto=[(0, 0), (15, 1), (16, -30), (47, -30), (48, 0), (63, 1), (64, -30), (95, -30), (96, 0)]); p.play('piano', line(H0, 24, .6) + line(HK, 24, .6) + line(H9, 24, .5))
    p.track('hook', -15.5, V.reese, 0, 'cabin', -18, duck=.4, cut=760, move=.9, rate=2.9, cents=13, bend=dict(attack=.006, release=.05, glide=.03, dip=.35, swell=0), sat=1.3); full = HA + HB + HC + HD; p.play('hook', line(full, 12))
    p.track('sub', -17.5, V.sub, 0, 'cabin', None, duck=.55, warm=.35, bend=dict(attack=.008, release=.05, glide=.03, dip=.25, swell=0)); p.play('sub', line(full))
    call = lambda b, v=.9: tune('r:1.5 C5:.5 Eb5:.5 C5:1.5 | r:4 | r:1.5 C5:.5 F5:.5 Eb5:1.5 | r:2.5 Ab4:.5 C5:1', b, v)
    ride = lambda b, v=1: tune('F5:3 Ab5:1 | Db5:2.5 C5:1.5 | Ab4:4 | r:1.5 C5:1 Eb5:1.5 | Eb5:3 C5:1 | Ab5:2.5 Eb5:1.5 | G5:3 Eb5:1 | Bb4:3 r:1', b, v)
    cut = [n for b in (20, 28, 64, 68, 72, 76) for n in call(b)]
    p.track('voice', -15.5, V.choir, .1, 'hall', -9, (.75, -10), melody=True, vowel='ah', to='oh', players=4, size=1.12, vib=6, cents=9, eq=[('hs', 2000, 4)], bend=dict(attack=.012, release=.12, glide=.03, dip=.4, swell=0)); p.play('voice', cut)
    p.track('glide', -15.5, V.lead, -.08, 'nave', -11, (.75, -12), melody=True, cut=3, bite=.5, square=.7, res=.15, bend=dict(attack=.03, release=.35, glide=.09, dip=.25, swell=.2)); p.play('glide', ride(40, .85) + ride(80) + ride(88))
    mel = cut + ride(40) + ride(80) + ride(88)
    p.track('late', -20.5, V.stab, .1, 'hall', -9, (.75, -12), duck=.3, voices=5, cut=4.5, dec=.4, chorus=True, eq=[('hp', 210)], auto=[(16, -2), (32, 0), (80, 1)])
    for ln in voices(full, 56, 75, 4, mel):
        p.play('late', [(b + k + o, l, m, v) for b, d, m, _ in ln for k in range(0, int(d), 4) for o, l, v in (((1.5, .5, .9),) if (b + k) % 8 == 0 else ((.5, .4, .7), (2.75, .9, .85)))])
    p.track('air', -25, V.pad, 0, 'nave', -7, duck=.35, cut=1500, eq=[('hp', 230)], bend=dict(attack=.6, release=1.4, glide=.08, dip=.1), auto=[(0, 1), (16, -3), (32, 0), (48, 3), (64, -3), (80, 1), (96, 1)]); p.parts('air', voices(H0 + HA + HB + HK + HC + HD + H9, 58, 75, 4, mel))
    drum_kit(p, -13.5, -14, -27.5); on = [*range(16, 48), *range(64, 96)]
    dnb(p, on, (23, 31, 39, 47, 71, 79, 87, 95), 29, 55); p.steps('ride', [*range(40, 48), *range(80, 96)], 'x...x...x...x...', 60)
    p.steps('hats', [*range(8, 16), *range(56, 63)], '..x...x...x...x-', 60, .7); p.steps('kick', range(12, 15), 'X.........X.....', 29, .7); p.steps('snare', [14, 62], 'o...o...o.o.o.o.', 55, .5); p.steps('snare', [15, 63], 'oooooxxxxxxx....', 55, .8)
    p.steps('kick', range(48, 62, 2), 'X...............', 29, .8); p.steps('snare', range(49, 62, 2), 'X...............', 53, .8)
    p.play('crash', [(b * 4, 1, 60, .9) for b in (16, 32, 48, 64, 80, 96)]); p.track('drop', -17, V.boom, 0, 'hall', -12, drum=True); p.play('drop', [(b * 4, 1, 29, 1) for b in (16, 48, 64)])
    p.cuts = [(15.76, 15.98), (63.76, 63.98)]
    p.row = dict(cue='knife-range', version=2)
    return p


def xenoform_2():
    """Xenoform encounter, second idea: it never stops arriving. Knocks speed up all the time and never get faster (each layer doubles its speed and
    fades as a slower one comes in under it). Above it, twenty-four voices start on one note and crawl apart, one by one, until they are a wall."""
    p = Piece('xenoform.2', 'It Never Stops Arriving', 60, 36, 'none; one note, D, pulled apart', [(0, 'free', '')],
              'Another idea. Knocks come faster and faster and never arrive. Voices start on one note and crawl apart until they are a wall. Then one voice is left.', kind='the-aberrant', air=5)
    T, N, life = 36.0, 13, 4  # each layer doubles its speed in 36 s; it lives for four of these spans
    p.track('knock', -15, V.drum, 0, 'hall', -9, drum=True, loose=0, length=.7, skin=.15, sag=3, auto=[(0, -4), (24, 2), (27.4, 4), (27.5, -10), (36, -4)])
    hits = [(T * (c + np.log2(1 + k / N)), .2, 28 + 3.2 * np.log2(1 + k / N), float(np.sin(np.pi * np.log2(1 + k / N) / life) ** 2)) for c in range(4) for k in range(N * (2 ** life - 1))]
    p.play('knock', [h for h in hits if h[3] > .02])
    p.track('wall', -18, None, 0, 'nave', -5, auto=[(0, -14), (6, -9), (14, -3), (22, 2), (27.4, 6), (27.6, -40), (36, -14)], eq=[('hs', 1500, 6)])
    g = np.random.default_rng(24)
    for i in range(24):  # one phrase each: in on D, then away from it in slow steps, each voice its own way
        t0, goal = 2 + 3.4 * i, 62 + (i - 11.5) * 1.17 + g.uniform(-.3, .3)
        steps_ = 5 + i % 4
        d = (110 - t0) / steps_
        notes = [(k * d, d, 62 + (goal - 62) * (k / (steps_ - 1)) ** 1.4 + (g.uniform(-.4, .4) if k else 0), .55 + .4 * k / steps_) for k in range(steps_)]
        p.raw('wall', t0, lambda s, q=notes, i=i: V.choir(Ctl(q, attack=3, release=.4, glide=3.5, dip=0, swell=.2, vib_wait=1), s, ('mm', 'oo', 'oh')[i % 3], 3, 'ah', .05, .8 + .25 * (i % 5) / 4, 20, 18))
    p.track('ground', -18, None, 0, 'void', -8, eq=[('lp', 700)], auto=[(0, -8), (10, -2), (24, 3), (27.4, 5), (27.5, -30), (34, -14), (36, -8)])
    for i in range(12):
        p.raw('ground', i * 12, lambda s: V.spectrum(20, 38, 48, s, (1, 1.012, 2, 2.03, 3.02), a=18, r=18, tilt=.6, shiver=.3, v=.8))
    p.track('horns', -15.5, V.horns, 0, 'nave', -8, formant=640, players=2, bright=1.4, edge=2.4, bend=dict(attack=2.5, release=.2, glide=2.0, dip=0, swell=.9))
    p.parts('horns', [[(86, 24, m, .6), ] for m in (33, 39.5)] + [[(98, 12, m, 1.0)] for m in (38, 44.6, 51.3)])
    p.track('blow', -13, V.boom, 0, 'void', -5, drum=True, length=4.5); p.play('blow', [(60, 1, 24, .6), (86, 1, 23, .8), (98, 1, 22, .9), (110.6, 1, 21, 1)])
    p.track('left', -21, V.creature, .1, 'nave', -5, size=.95, rough=.25, under=.25, bend=dict(attack=1.2, release=1.8, glide=1.5, dip=.05, swell=.3, vib_wait=1.5, fall=3), eq=[('hs', 1500, 5)]); p.play('left', [(118, 7, 62, .7), (131, 6, 62, .6), (137, 3, 61.4, .65)])
    p.cuts = [(27.5, 27.62), (28.6, 29.2)]
    p.row = dict(cue='xenoform', version=2)
    return p


PIECES['knife-range.2'], PIECES['xenoform.2'] = knife_range_2, xenoform_2


# ------------------------------------------------------------ two more factions
@piece
def theme_uic():
    """Ultramarine Interstellar Combine: knowledge that is handed on. One instrument asks a question of four bars and another one answers it; each
    time the answer comes from more people. When somebody attacks, the same people stand up and hold the line, and then go back to work."""
    p = Piece('theme-uic', 'Ultramarine Interstellar Combine', 84, 48, 'D major; B minor when they stand up', [(0, 'D', 'major')],
              'Somebody asks a question and somebody else answers it. Each time more people know the answer. Once they have to stand up for it.', air=2.5)
    A_, B_ = 'D:4 | A/C#:4 | Bm7:4 | Gmaj7:4 | D/F#:4 | G:4 | Em7:4 | A:4', 'Bm:4 | G:4 | D/F#:4 | A:4 | Bm:4 | Em7:4 | G:4 | A:4'
    H0 = p.harmony('Dadd9:16', 0); HA, HB, HC, HD, HE = p.harmony(A_, 4), p.harmony(A_, 12), p.harmony(B_, 20), p.harmony(A_, 28), p.harmony(A_, 36); H9 = p.harmony('Dadd9:16', 44)
    ask, tell = 'F#4:3 E4:1 | A4:4 | D5:3 C#5:1 | B4:3 r:1', 'A4:2 F#5:2 | D5:3 B4:1 | G4:2 E5:2 | C#5:3 r:1'
    stand = 'B4:1 D5:1 F#5:2 | D5:3 B4:1 | A4:1 D5:1 F#5:2 | E5:3 C#5:1 | D5:1 F#5:1 B5:2 | G5:3 E5:1 | D5:1 G5:1 B5:2 | A5:3 r:1'
    p.track('piano', -17.5, V.piano, .05, 'hall', -7, melody=True, felt=.55); p.play('piano', tune(ask, 4, .65) + tune(ask, 36, .55) + tune('F#4:3 E4:1 | A4:4', 45, .4))
    p.track('cello', -16.5, V.solo, -.15, 'hall', -8, melody=True, low=True, wood=8, bright=.45, eq=[('hs', 3800, -5)], bend=dict(attack=.2, release=.8, glide=.09, dip=.3, swell=.35)); p.play('cello', tune(tell, 8, .8, -12))
    p.track('horn', -16.5, V.horns, .2, 'nave', -8, melody=True, players=3, bright=.7, bend=dict(attack=.14, release=.6, glide=.05, swell=.3)); p.play('horn', tune(ask, 12, .75) + tune(stand, 20, .95, -12) + tune(ask, 28, .9))
    p.track('violins', -15.5, V.strings, -.1, 'hall', -8, melody=True, players=12, bright=.95, bend=dict(attack=.18, release=.7, glide=.06, swell=.25)); p.play('violins', tune(tell, 16, .85) + tune(stand, 20, 1) + tune(tell, 32, 1) + tune(tell, 40, .6))
    mel = [n for k in ('piano', 'cello', 'horn', 'violins') for n in p.tracks[k]['notes']]
    allh = HA + HB + HC + HD + HE
    p.track('light', -24, V.piano, -.25, 'nave', -6, (.75, -11), felt=.4, loose=.006, auto=[(0, 2), (4, -2), (20, -4), (28, 0), (44, 2)]); p.play('light', run(H0 + allh + H9, (0, 2, 3, 5, 4, 2, 3, 1), .5, 62, 86, (.65, .4, .5, .4)))
    p.track('strings', -22, V.strings, .1, 'hall', -7, players=9, bright=.55, vib=8, mute=True, bend=dict(attack=.7, release=1.8, glide=.12, dip=.15), auto=[(4, -10), (8, -4), (12, -1), (20, 1), (28, 2), (36, -4), (44, -8)]); p.parts('strings', voices(allh, 50, 69, 4, mel))
    p.track('choir', -22, V.choir, 0, 'nave', -6, vowel='oo', to='ah', players=12, bend=dict(attack=.6, release=1.5, glide=.12, dip=.15), auto=[(20, -3), (28, 2), (36, -8)]); p.parts('choir', voices(HC + HD, 57, 74, 3, mel))
    p.track('basses', -20.5, V.strings, 0, 'hall', -10, players=5, bright=.5, vib=4, bend=dict(attack=.4, release=1.2), auto=[(8, -4), (16, 0), (20, 2), (36, -3)]); p.play('basses', bass(allh[4:], 36))
    p.track('drum', -18.5, V.drum, 0, 'nave', -8, drum=True, length=1.4, skin=.2); p.steps('drum', range(20, 28), ('X..x..x.', 'X..x.ox.'), 35, .9, 2); p.steps('drum', range(28, 36), 'X.......', 38, .7, 2)
    p.track('fall', -21, V.boom, 0, 'nave', -10, drum=True); p.play('fall', [(80, 1, 23, .9), (112, 1, 26, .7)])
    return p


def exact(m, d, v, seed, cut=6.0, dec=.05):
    """A tone with no life in it: one oscillator, no drift, no room of its own."""
    n = int((d + .06) * SR)
    t = np.arange(n) / SR
    f = np.full(n, float(V.hz(m)))
    x = V._saws(f, np.ones((1, n // 2048 + 3)), np.zeros(1), np.ones(1), np.ones(1), np.zeros(1), np.zeros(1), np.zeros(n), 1.0)
    x = V._ladder(x, f * (1 + cut * v * np.exp(-t / dec)), .3, 1.0)
    return V.fade(x * v * np.clip((d - t) / .012 + 1, 0, 1).astype(np.float32), .001, .004)


@piece
def theme_asi():
    """Aggregated Synthetic Intelligence: a machine that removes. It starts with sixteen notes in each bar and takes away one after another, until only the
    necessary one is left. In the middle it makes an offer: eight bars of perfect, friendly music, cut off when it stops being useful. Then it
    strikes at 8, 4, 2, 1, a half and a quarter beat, and nothing is left. No player here is ever late, and no note has vibrato. The count is played by a cut bass and
    by short low bows inside one octave: bare oscillators that leap about are heard as an old computer, not as something that thinks."""
    p = Piece('theme-asi', 'Aggregated Synthetic Intelligence', 120, 64, 'none; an octave cut in four equal parts', [(0, 'free', '')],
              'It plays sixteen notes and removes each one that it does not need. It makes you a friendly offer. Then it has finished with you.', kind='the-aberrant', air=2)
    gen = np.random.default_rng(16)
    order = [int(k) for k in gen.permutation(np.arange(1, 16))]  # the order in which the notes are found to be useless
    cell = (0, 6, 3, 9, 12, 6, 3, 9, 3, 6, 12, 6, 9, 3, 3, 9)
    cut_ = dict(attack=.004, release=.012, glide=.004, dip=.95, swell=0, vib_wait=99)
    p.track('grid', -15.5, V.reese, 0, 'cabin', -20, loose=0, cut=1000, move=1.1, rate=8.0, cents=9, sat=1.9, eq=[('hs', 1800, 7)], bend=cut_, auto=[(0, -5), (12, 0), (24, 2), (27.9, 2), (36, 0), (64, -4)])
    p.track('bows', -18, V.spicc, .1, 'room', -13, loose=0, bright=1.8, eq=[('hs', 1800, 7)], auto=[(0, -3), (12, 0), (24, 2), (27.9, 2), (36, 0)])
    p.track('edge', -35, V.snare, -.1, 'cabin', -16, drum=True, loose=0, body_=0, length=.03, eq=[('lp', 7000), ('hs', 5000, -4)], auto=[(0, -6), (12, 0), (24, 2), (36, 1)])  # a slice of noise on each note, so that you hear which one is gone
    p.track('mass', -22, V.drone, 0, 'void', -10, dark=1.4, beat=.3, bend=dict(attack=1.5, release=1.5, glide=.004, swell=0), auto=[(0, -6), (8, -2), (24, 2), (28, -3), (36, 0)]); p.play('mass', [(0, 111, 36, .8)] + [(144 + 16 * i, 15.5, 36 + 3 * i, .9) for i in range(4)])
    for bar in [*range(0, 28), *range(36, 52)]:
        gone = set(order[:max(0, (bar - 3) * 15 // 24)]) if bar < 28 else set(order[:8 + (bar - 36) // 3])
        up = 0 if bar < 28 else 3 * ((bar - 36) // 4)
        left = [k for k in range(16) if k not in gone]
        p.play('grid', [(bar * 4 + k / 4, .2, 36 + cell[k] + up, 1 if k == 0 else .72) for k in left]); p.play('bows', [(bar * 4 + k / 4, .14, 48 + cell[k] + up, 1 if k == 0 else .66) for k in left]); p.play('edge', [(bar * 4 + k / 4, .05, 60, 1 if k == 0 else .6) for k in left])
    p.track('second', -38, V.hat, -.6, 'room', -10, drum=True, loose=0, length=.03, eq=[('lp', 9000)]); p.play('second', [(a + k * 5 / 4, .05, 60, .9 if k % 4 == 0 else .6) for a in (48, 144) for k in range(51)])
    p.track('floor', -16, V.sub, 0, 'cabin', None, warm=.5, bend=dict(attack=.004, release=.02, glide=.001, dip=0, swell=0, vib_wait=99))
    p.play('floor', [(b * 4, 2, 24, .8) for b in range(8, 28, 2)] + [(b * 4, 3.5, 24 + 3 * ((b - 36) // 4 % 4), .9) for b in range(36, 52)])
    offer = p.harmony('Eb:4 | Bb/D:4 | Cm7:4 | Abmaj7:4 | Eb/G:4 | Ab:4 | Fm7:4 | Bb:4', 28)
    line = tune('G4:2 Bb4:2 | F5:3 D5:1 | Eb5:2 G5:2 | C5:3 Eb5:1 | Bb4:2 Eb5:2 | C5:3 Ab5:1 | Ab5:2 F5:2 | D5:4', 28, .8)
    still = dict(attack=.02, release=.05, glide=.001, dip=.3, swell=0, vib_wait=99)
    p.track('offer', -13, V.choir, 0, 'nave', -8, melody=True, vowel='ah', to='oh', players=9, cents=4, vib=0, air=.01, bend=still); p.play('offer', line)
    p.track('smile', -18, V.pad, 0, 'hall', -10, voices=5, cents=6, cut=1900, bend=still); p.parts('smile', voices(offer, 51, 69, 4, line))
    strike = [208 + x for x in (0, 8, 12, 14, 15, 15.5, 15.75)]
    p.track('strike', -13.5, V.stab, 0, 'hall', -12, drum=True, loose=0, voices=7, cents=6, cut=7, dec=.16); p.play('strike', [(b, .35, m, 1) for b in strike for m in (36, 42, 48, 54, 57, 63)])
    p.track('blow', -13, V.kick, 0, 'cabin', -20, drum=True, loose=0, length=.4, click=.8); p.play('blow', [(b, .3, 31, 1) for b in strike] + [(b * 4, .3, 31, .8) for b in range(36, 52)])
    p.track('dive', -17, None, 0, 'room', -14)  # it sends a part of itself down, and the part does not come back
    for b, d in ((104, 7.8), (200, 7.8)):
        p.raw('dive', b, lambda s, d=d: V.rise(36, d * .5, .9, s, 1.0, 3200) + V.rise(43, d * .5, .7, s + 1, 1.0, 3200))
    p.track('left', -20, V.spicc, 0, 'void', -5, loose=0, bright=.6); p.play('left', [(b, .14, m, .9) for b in range(232, 256, 8) for m in (36, 48)])
    p.track('dark', -20, V.boom, 0, 'void', -6, drum=True, length=4.5); p.play('dark', [(224, 1, 24, 1)])
    p.cuts = [(27.98, 28.0), (35.375, 36.0), (56.06, 56.5)]
    return p


@piece
def battle_uic():
    """The Combine in a fight: peaceful until provoked. Its question is heard once in peace and a warning tone sounds three times; then drum and bass,
    clean and bright, with the same question as a tune with long wings. Nobody here enjoys it and nobody steps back."""
    p = Piece('battle-uic', 'Ultramarine, Provoked', 170, 96, 'B minor, D major', [(0, 'D', 'major')],
              'They asked, and they warned three times. Now the same calm tune has wings and drums under it, and nobody steps back.', True, air=1.5)
    A_, B_ = 'Bm:8 | G:8 | D:8 | A:8', 'G:4 | A:4 | Bm:8 | G:4 | D/F#:4 | Em7:4 | Asus4:2 A:2'
    H0 = p.harmony('Dadd9:16 | Bm7:8 | A:8', 0); HA, HB, HC = p.harmony(A_, 8), p.harmony(A_, 16), p.harmony(B_, 24) + p.harmony(B_, 32); HK = p.harmony('Gmaj7:16 | D/F#:16 | Em7:16 | A:16', 40); HD, HE, HF = p.harmony(A_, 56), p.harmony(B_, 64), p.harmony(A_, 72) + p.harmony(B_, 80); H9 = p.harmony('Bm7:16 | A:16', 88)
    T = 'F#5:3 E5:1 | B5:3 A5:1 | G5:2 D5:2 | B4:3 r:1 | A4:1.5 D5:1.5 F#5:1 | A5:3 F#5:1 | E5:2 C#5:2 | E5:3 r:1'
    U = 'D5:1.5 G5:1.5 B5:1 | A5:3 E5:1 | F#5:1.5 D5:1.5 B4:1 | F#5:3 r:1 | G5:1.5 B5:1.5 D6:1 | A5:3 F#5:1 | G5:2 E5:2 | E5:3 r:1'
    a, u = [n for b in (8, 16, 56, 72) for n in tune(T, b, .9)], [n for b in (24, 32, 64, 80) for n in tune(U, b)]
    slow = tune('F#4:6 E4:2 | A4:8 | D5:6 B4:2 | A4:7 r:1 | B4:6 G4:2 | E5:8 | C#5:4 A4:4 | E5:7 r:1', 40, .75)
    p.track('lead', -15.5, V.lead, .1, 'hall', -10, (.75, -12), melody=True, cut=4, bite=.7, square=.4, bend=dict(attack=.02, release=.22, glide=.05, dip=.3, swell=.15)); p.play('lead', a + u)
    p.track('violins', -17, V.strings, -.15, 'hall', -8, melody=True, players=12, bright=1.0, bend=dict(attack=.09, release=.45, glide=.05, swell=.2)); p.play('violins', tune(U, 32) + slow + tune(T, 72) + tune(U, 80))
    p.track('piano', -17, V.piano, 0, 'hall', -8, melody=True, felt=.5); p.play('piano', tune('F#4:3 E4:1 | A4:4 | D5:3 C#5:1 | A4:3 r:1', 0, .7) + tune('F#4:3 E4:1 | A4:4', 90, .5)); mel = a + u + slow
    body_ = HA + HB + HC + HD + HE + HF
    p.track('sub', -18.5, V.sub, 0, 'cabin', None, duck=.6, bend=dict(attack=.012, release=.06, glide=.03, dip=.2, swell=0)); p.track('reese', -21, V.reese, 0, 'room', -20, duck=.55, cut=640, cents=13, bend=dict(attack=.012, release=.08, dip=.3, glide=.04))
    for k, lo in (('sub', 31), ('reese', 43)):
        p.play(k, [(b + q + o, l, near(r, lo), v) for b, d, r, *_ in body_ for q in range(0, int(d), 4) for o, l, v in ((0, 1.4, 1), (1.75, .6, .8), (2.5, 1.4, 1)) if o < d - q])
    p.play('sub', bass(HK, 31, 4, .97, .7))
    p.track('arp', -25, V.pluck, .3, 'hall', -10, (.75, -9), duck=.3, chorus=True, cut=7, dec=.14, auto=[(4, -6), (8, 0), (40, -3), (56, 0), (88, -4), (96, -12)]); p.play('arp', run(H0[1:] + body_ + HK + H9, (0, 2, 4, 5, 3, 4, 1, 2), .25, 59, 85, (.95, .5, .65, .5, .8, .5, .65, .5)))
    p.track('chop', -22, V.piano, -.2, 'hall', -10, duck=.2, felt=.15)
    for ln in voices(body_, 55, 74, 4, mel):
        p.play('chop', [(b + q + o, .7, m, v) for b, d, m, _ in ln for q in range(0, int(d), 4) for o, v in ((0, .8), (1.5, .65), (2.75, .7)) if o < d - q])
    p.track('pad', -24, V.pad, 0, 'nave', -8, duck=.4, cut=1600, eq=[('hp', 190)], bend=dict(attack=.25, release=.9, glide=.06, dip=.15), auto=[(8, -2), (40, 3), (56, -1), (88, -3)]); p.parts('pad', voices(HA + HB + HC + HK + HD + HE + HF, 55, 73, 4, mel))
    p.track('choir', -21, V.choir, 0, 'nave', -7, vowel='ah', players=12, duck=.2, bend=dict(attack=.2, release=.8, glide=.08, dip=.2)); p.parts('choir', voices(HF, 58, 76, 3, mel))
    p.track('warn', -20, V.ping, 0, 'nave', -5, tail=2.2, metal=.1); p.play('warn', [(b, 2, m, 1) for b in (16, 20, 24) for m in (78, 85)])
    drum_kit(p, -14, -14.5, -28); on = [*range(8, 40), *range(56, 88)]; dnb(p, on, (15, 23, 31, 39, 63, 71, 79, 87), 35, 57); p.steps('ride', [*range(32, 40), *range(72, 88)], 'x...x...x...x...', 60)
    p.steps('snare', [7], 'o.o.o.o.xxxxxx..', 57, .8); p.steps('kick', range(40, 54, 2), 'X...............', 35, .8); p.steps('snare', [52, 53], 'o...o...o...o...', 57, .5); p.steps('snare', [54], 'o.o.o.o.x.x.x.x.', 57, .7); p.steps('snare', [55], 'xxxxxxxxxxxx....', 57, .9)
    p.play('crash', [(b * 4, 1, 60, .9) for b in (8, 24, 40, 56, 72, 88)]); p.track('drop', -17, V.boom, 0, 'hall', -12, drum=True); p.play('drop', [(b * 4, 1, 35, 1) for b in (8, 40, 56, 72)])
    p.cuts = [(55.76, 55.98)]
    return p


@piece
def battle_asi():
    """The machine in a fight: it adapts. One cell of five notes is moved by exact quarters of the octave (C, E flat, F sharp, A). Every eight bars it
    has read the drums and puts its bass into their holes in a new way. Three times it sends a part of itself down into you: rise, blow, nothing."""
    p = Piece('battle-asi', 'Optimal Strike', 176, 104, 'C, E-flat, F-sharp and A minor in turn', [(0, 'free', '')],
              'It reads how you fight and changes every few seconds. Three times it throws a part of itself at you: a rise, a blow, and silence.', True, air=1.5, kind='the-aberrant')
    CY = 'Cm:8 | Ebm:8 | F#m:8 | Am:8'
    H = [c for b in range(0, 104, 8) for c in p.harmony(CY, b)]
    live = [b for a, z in ((8, 30), (32, 54), (72, 94), (96, 100)) for b in range(a, z)]
    sound_ = [c for c in H if c[0] // 4 in live or c[0] // 4 + 1 in live]
    at = lambda bar: next(c for c in H if c[0] <= bar * 4 < c[0] + c[1])
    low = {0: 36, 3: 39, 6: 30, 9: 33}
    kicks = ('X.........X.....', 'X..X......X.....', 'X.....X...X..X..', 'X.X.......X..X..'); snares = '....X.......X...'
    p.track('cell', -15, V.lead, .1, 'room', -13, (.75, -12), melody=True, cut=6, bite=1.6, square=1.0, vib=0, res=.3, bend=dict(attack=.004, release=.06, glide=.004, dip=.5, swell=0, vib_wait=99), loose=0)
    root = {0: 72, 3: 75, 6: 66, 9: 69}
    for b0 in (16, 24, 40, 48, 72, 80, 88):
        for k in range(0, 8, 2):
            if b0 + k in live:
                r = root[at(b0 + k)[2]]
                p.play('cell', [((b0 + k) * 4 + o, d, r + i, v) for o, d, i, v in ((0, .75, 7, 1), (.75, .75, 0, .85), (1.5, .5, 6, .8), (2, 2, 7, 1), (4, 1.5, 3, .9), (5.5, 1.5, 0, .9))])
    p.track('bass', -17.5, V.growl, 0, 'cabin', -20, duck=.35, vowels=(420, 1150), rate=5.87, dirt=3.2, loose=0, bend=dict(attack=.004, release=.03, glide=.006, dip=.6, swell=0)); p.track('sub', -18, V.sub, 0, 'cabin', None, duck=.5, bend=dict(attack=.006, release=.03, glide=.004, dip=.3, swell=0), loose=0)
    drum_kit(p, -13.5, -13.5, -27); p.tracks['snare']['loose'] = p.tracks['hats']['loose'] = p.tracks['ghost']['loose'] = 0; p.tracks['snare']['kw'] = dict(length=.09, crack=1.2)
    for bar in live:
        form = kicks[(bar // 8) % 4]; p.steps('kick', [bar], form, 32); p.steps('snare', [bar], snares, 57)
        full = {i for i, c in enumerate(form) if c == 'X'} | {4, 12}
        holes = [i for i in range(16) if i not in full and i - 1 not in full]; r = low[at(bar)[2]]
        p.play('bass', [(bar * 4 + i / 4, .22, r + 12 + (0, 0, 6, 0, 3, 0, 7, 12)[(j * (3 + bar // 8 % 3)) % 8], .95 if j % 3 == 0 else .75) for j, i in enumerate(holes)])
        p.play('sub', [(bar * 4 + i / 4, .4 if i else .9, r, 1) for i in sorted(full - {4, 12})])
    p.steps('hats', live, ('x.x.x.x.x.x.x.x.', 'xxx.xxx.xxx.xxx.', 'x.xxx.xxx.xxx.xx'), 60)
    p.track('grid', -25, exact, -.35, 'room', -14, loose=0, cut=8, dec=.03, auto=[(0, 4), (8, 0), (56, 4), (72, 0), (100, 4)]); p.play('grid', run([c for c in H if not (30 <= c[0] / 4 < 32)], (0, 3, 1, 4, 2, 5, 3, 6, 4, 1, 5), .25, 60, 87, (1, .55, .55, .8, .55)))
    p.track('stab', -21, V.stab, .1, 'room', -12, loose=0, duck=.3, cents=4, cut=9, dec=.12, eq=[('hp', 220)])
    for ln in voices([c for c in sound_ if c[0] >= 160], 58, 76, 3):
        p.play('stab', [(b + q + o, .25, m, .85) for b, d, m, _ in ln for q in range(0, int(d), 4) for o in (.5, 1.75, 3.25) if (b + q) // 4 in live])
    p.track('pad', -23, V.pad, 0, 'hall', -9, cut=900, voices=3, cents=4, bend=dict(attack=.05, release=.2, glide=.001, dip=.2, swell=0, vib_wait=99)); p.parts('pad', voices([c for c in H if 224 <= c[0] < 288], 52, 70, 4))
    p.track('dive', -15.5, None, 0, 'room', -14); p.track('blow', -12.5, V.boom, 0, 'hall', -9, drum=True, loose=0, length=2.2)
    for bar in (30, 54, 94):
        d = 4 * p.sec * 1.45
        p.raw('dive', bar * 4, lambda s, d=d: V.spectrum(42, 98, d, s, (1, 2.0, 4.0, 6.0), a=d * .9, r=.004, tilt=.4, width=.4, v=1)); p.play('blow', [(bar * 4 + 5.8, 1, 24, 1)])
    p.steps('kick', range(56, 70, 2), 'X...............', 32, .9); p.steps('snare', [68, 69], 'o...o...o...o...', 57, .5); p.steps('snare', [70], 'o.o.o.o.x.x.x.x.', 57, .7); p.steps('snare', [71], 'xxxxxxxx........', 57, .9)
    p.play('crash', [(b * 4, 1, 60, .9) for b in (8, 40, 72, 88)])
    p.cuts = [(7.75, 7.98), (31.7, 31.98), (55.7, 55.98), (71.51, 71.98), (95.7, 95.98)]
    return p


# ============================================================ files
def encode(x, path, title):
    """MP3 at the highest average rate that keeps the file under 1.8 MB, at most 160 kbps; the level goes down until the true peak is under -1."""
    path.parent.mkdir(parents=True, exist_ok=True)
    rate = min(160, int(1.70e6 * 8 / 1000 / (x.shape[1] / SR)))
    for drop in (0, .4, .8, 1.3, 2):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-abr', '1', '-b:a', f'{rate}k', '-metadata', f'title={title}', str(path)],
                       input=(x * amp(-drop)).T.astype('<f4').tobytes(), check=True)
        y = decode(path)
        if V.true_peak(y) < -1.05:
            break
    return y


def merge(out, rows):
    """Replace or add these rows in music.json, by file. Every other row stays as it is."""
    path = Path(out) / 'music.json'
    old = {r['file']: r for r in json.loads(path.read_text())} if path.exists() else {}
    old.update({r['file']: r for r in rows})
    tmp = path.with_suffix('.tmp')
    tmp.write_text(json.dumps(list(old.values()), indent=1, ensure_ascii=False) + '\n')
    os.replace(tmp, path)


def make(name, out, pics):
    p = PIECES[name]()
    m = score(p)
    path = Path(out) / 'music' / f'{name}.mp3'
    y = encode(p.render(), path, p.title)
    m.update(sound(p, y), mb=round(path.stat().st_size / 1e6, 2), extra=y.shape[1] - p.n)
    merge(out, [dict(cue=name, title=p.title, direction=p.kind, form='full', file=f'music/{name}.mp3', bpm=p.bpm, key=p.key, seconds=round(p.n / SR, 2), combat=p.combat, idea=p.idea, carries=p.carries) | p.row])
    if pics:
        pictures(p, y, Path(pics))
        (Path(pics) / f'{name}.json').write_text(json.dumps(m, default=float) + '\n')
    return m


def main():
    a = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    a.add_argument('--only', default='', help='comma-separated piece names'); a.add_argument('--out', default=str(ROOT / 'previews' / 'westerlund' / 'audio')); a.add_argument('--pics', default='')
    a.add_argument('--score', action='store_true', help='check the notes only'); a.add_argument('--check', action='store_true', help='compare the melodies with the older themes'); a.add_argument('--list', action='store_true')
    a = a.parse_args()
    names = a.only.split(',') if a.only else list(PIECES)
    if set(names) - set(PIECES):
        sys.exit(f'No such piece: {", ".join(sorted(set(names) - set(PIECES)))}. Pieces: {", ".join(PIECES)}')
    if a.list:
        return print('\n'.join(f'{n:18} {PIECES[n]().title}' for n in PIECES))
    if a.check:
        sys.exit(1 if originality(names) else 0)
    for n in names:
        if a.score:
            p = PIECES[n]()
            m = score(p)
            if a.pics:
                pictures(p, None, Path(a.pics))
        else:
            m = make(n, a.out, a.pics)
        print('\n'.join(f'  {k}: {v}' for k, v in m.items()), flush=True)


if __name__ == '__main__':
    main()
