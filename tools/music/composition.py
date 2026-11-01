"""Portable original synthesis; extracted without arithmetic changes from the reviewed Site sources."""
import numpy as np
from scipy import signal
SR=44100
LAYER_IDS=['drums', 'bass', 'harmony', 'theme', 'aggression', 'drive', 'space']
EVENTS=[]

def filt(x, freq, kind='lowpass'):
    return signal.sosfilt(signal.butter(2, freq, btype=kind, fs=SR, output='sos'), x, axis=0).astype(np.float32)

def note_hz(note):
    return 440 * 2 ** ((note - 69) / 12)

def envelope(t, dur, attack=0.03, release=0.12):
    return np.minimum(1, t / attack) * np.clip((dur - t) / release, 0, 1)

def string_voice(note, duration, dark=False):
    t = np.arange(round(duration * SR)) / SR
    f = note_hz(note)
    x = np.zeros(len(t))
    for cents, phase in [(-4, 0.1), (0, 1.2), (4, 2.1)]:
        p = 2 * np.pi * f * 2 ** (cents / 1200) * t
        for h, a in [(1, 0.48), (2, 0.23), (3, 0.13), (4, 0.065), (5, 0.035), (6, 0.02), (7, 0.012)]:
            x += a * np.sin(h * p + phase * h) / 3
    x = filt(x, 1500 if dark else 2450)
    return x * envelope(t, duration, 0.11 if dark else 0.026, 0.24 if dark else 0.09)

def rounded_voice(note, duration):
    t = np.arange(round(duration * SR)) / SR
    p = 2 * np.pi * note_hz(note) * t
    x = 0.62 * np.sin(p) + 0.26 * np.sin(2 * p + 0.2) + 0.12 * np.sin(3 * p) + 0.04 * np.sin(5 * p)
    return filt(np.tanh(x * 1.25) / 1.25, 1700) * envelope(t, duration, 0.018, 0.08)

class Mix:

    def __init__(self, bpm, bars):
        self.bpm = bpm
        self.beat = 60 / bpm
        self.bars = bars
        self.n = round(bars * 4 * self.beat * SR)
        self.stems = {k: np.zeros((self.n, 2), np.float32) for k in LAYER_IDS}

    def put(self, layer, x, beat, amp=1, pan=0):
        start = round(beat * self.beat * SR) % self.n
        gains = np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)])
        stereo = np.asarray(x[:, None] * gains[None, :] * amp, np.float32)
        for offset in range(0, len(stereo), self.n):
            block = stereo[offset:offset + self.n]
            a = (start + offset) % self.n
            b = min(len(block), self.n - a)
            self.stems[layer][a:a + b] += block[:b]
            if b < len(block):
                self.stems[layer][:len(block) - b] += block[b:]

    def note(self, layer, note, beat, beats, amp=0.2, pan=0, voice='string', echo=False, allowed=None):
        if allowed is not None:
            assert note % 12 in {x % 12 for x in allowed}, (note, allowed)
        dur = beats * self.beat + (0.28 if voice == 'dark' else 0.07)
        x = rounded_voice(note, dur) if voice == 'rounded' else string_voice(note, dur, voice == 'dark')
        self.put(layer, x, beat, amp, pan)
        if echo:
            for delay, g, p in [(0.12, 0.14, -pan), (0.37, 0.09, pan), (0.75, 0.045, -pan)]:
                self.put(layer, filt(x, 1300), beat + delay / self.beat, amp * g, p)
        EVENTS.append({'layer': layer, 'note': note, 'beat': beat, 'beats': beats, 'voice': voice, 'allowedChord': allowed})

def set_rms(x, db):
    x = x - x.mean(axis=0)
    rms = np.sqrt(np.mean(x * x))
    assert rms > 0
    return np.asarray(x * (10 ** (db / 20) / rms), np.float32)

def tidal_dominion():
    mix = Mix(168, 48)
    rng = np.random.default_rng(61103)
    b = mix.beat
    chords = [(30, [54, 57, 61, 68]), (26, [54, 57, 61, 64]), (35, [54, 57, 61, 64]), (28, [52, 57, 59, 66]), (33, [52, 56, 59, 61]), (25, [49, 54, 56, 59])]

    def kick():
        t = np.arange(round(0.34 * SR)) / SR
        phase = 2 * np.pi * (42 * t + 110 * 0.021 * (1 - np.exp(-t / 0.021)))
        return np.tanh(np.sin(phase) * 1.8) * np.exp(-t / 0.105) * envelope(t, 0.34, 0.001, 0.045) * 0.67

    def snare():
        t = np.arange(round(0.25 * SR)) / SR
        noise = filt(rng.normal(size=len(t)), [650, 8000], 'bandpass')
        x = noise * np.exp(-t / 0.058) * 0.25 + np.sin(2 * np.pi * 166 * t) * np.exp(-t / 0.05) * 0.18
        return np.tanh(x * 1.6) * envelope(t, 0.25, 0.001, 0.05) * 0.65

    def spray(opened=False):
        dur = 0.18 if opened else 0.055
        t = np.arange(round(dur * SR)) / SR
        x = filt(rng.normal(size=len(t)), [4500, 14000], 'bandpass')
        return x * np.exp(-t / (0.052 if opened else 0.016)) * envelope(t, dur, 0.001, 0.012) * 0.17
    for bar in range(48):
        chapter = bar // 12
        local = bar % 12
        root, chord = chords[local // 2]
        base = bar * 4
        for pos in [0, 1, 2, 3]:
            mix.put('drums', kick(), base + pos, 0.86 if pos % 2 else 1)
        if bar % 4 == 3:
            mix.put('drums', kick(), base + 3.5, 0.45)
        for pos in [1, 3]:
            mix.put('drums', snare(), base + pos, 0.94)
        for j in range(8):
            mix.put('drums', spray(j % 4 == 3), base + j / 2, 0.62 if j % 2 else 0.9, (-1) ** j * 0.28)
        for step in range(16):
            if step in (5, 13):
                continue
            pitch = root + (12 if step % 8 == 6 else 7 if step % 8 == 3 else 0)
            dur = b * 0.27
            t = np.arange(round(dur * SR)) / SR
            p = 2 * np.pi * note_hz(pitch) * t
            x = np.sin(p) + 0.32 * np.sin(2 * p) + 0.14 * np.sin(3 * p) + 0.05 * np.sin(5 * p)
            x = filt(np.tanh(x * 1.4) / 1.4, 1500) * envelope(t, dur, 0.006, 0.035)
            accent = 1 if step % 8 in (0, 3, 6) else 0.72
            duck = 0.42 if step % 4 == 0 else 0.88
            mix.put('bass', x, base + step * 0.25, 0.36 * accent * duck)
        if bar % 2 == 0:
            for i, pitch in enumerate(chord):
                mix.note('harmony', pitch, base, 7.75, 0.085, (i - 1.5) * 0.35, 'dark', True, chord)
        if local in (0, 4, 8):
            route = [chord[0], chord[1], chord[2], chord[1]]
            if chapter == 3:
                route[-1] = chord[0]
            for pos, pitch, length, amp in [(0.5, route[0], 1.4, 0.19), (2.25, route[1], 1.1, 0.17), (4, route[2], 2.3, 0.21), (6.5, route[3], 1.0, 0.16)]:
                mix.note('theme', pitch, base + pos, length, amp, 0.06, 'string', True, chord)
        for pos, pitch, length in [(0.75, chord[0], 0.65), (2.5, chord[2] if chord[2] < 64 else chord[2] - 12, 0.8), (3.5, chord[1], 0.35)]:
            mix.note('aggression', pitch, base + pos, length, 0.15 if local not in (0, 1, 4, 5, 8, 9) else 0.07, -0.1, 'rounded', False, chord)
        for j in range(16):
            if j % 4 == 0:
                continue
            mix.put('drive', spray(), base + j / 4, 0.25 if j % 4 == 3 else 0.13, (-1) ** j * 0.6)
        if bar % 4 == 3:
            for j in range(3):
                mix.put('drive', snare(), base + 3 + j * 0.25, 0.09 + j * 0.035, (-1) ** j * 0.3)
        if bar % 2 == 0:
            duration = 8 * b + 0.6
            t = np.arange(round(duration * SR)) / SR
            air = filt(rng.normal(size=len(t)), [150, 1500], 'bandpass') * 0.05
            body = sum((np.sin(2 * np.pi * note_hz(pitch - 12) * t) * 0.025 for pitch in chord[:3]))
            swell = 0.5 + 0.5 * np.sin(np.pi * np.clip(t / (8 * b), 0, 1)) ** 2
            x = (air + body) * envelope(t, duration, 0.5, 0.65) * swell
            mix.put('space', x, base, 0.65, -0.4)
            mix.put('space', filt(x, 950), base + 0.35, 0.48, 0.4)
    full = sum(mix.stems.values())
    gain = 0.82 / np.max(abs(full))
    return ({k: np.asarray(v * gain, np.float32) for k, v in mix.stems.items()}, mix)

def bass_locked_aggression(bass):
    mono = np.mean(bass, axis=1)
    up = signal.resample_poly(mono, 2, 1)
    grit = np.tanh(up * 8) - 0.6 * np.tanh(up * 2)
    grit = signal.resample_poly(grit, 1, 2)[:len(mono)]
    ext = np.concatenate([grit[-2 * SR:], grit])
    grit = filt(ext, [190, 1450], 'bandpass')[2 * SR:]
    beat = 60 / 156
    gate = np.zeros(len(mono), np.float32)
    events = []
    grids = [[(0, 0.55), (1.5, 0.4), (2.5, 0.35)], [(0, 0.65), (0.75, 0.3), (2, 0.45), (3.25, 0.35)], [(0, 0.75), (1.5, 0.35), (2.5, 0.6)], [(0, 0.55), (1.25, 0.35), (2.5, 0.35), (3.5, 0.25)]]
    for bar in range(64):
        pattern = grids[bar // 16]
        if bar % 8 == 7:
            pattern = pattern[:-1] + [(3, 0.72)]
        for pos, source_length in pattern:
            seconds = min(source_length * 0.85, 0.42) * beat
            t = np.arange(round(seconds * SR)) / SR
            env = envelope(t, seconds, 0.004, 0.025)
            gain = 0.6 if 8 <= bar % 16 < 12 else 1
            start = round((bar * 4 + pos) * beat * SR)
            end = min(len(mono), start + len(env))
            gate[start:end] = np.maximum(gate[start:end], env[:end - start] * gain)
            events.append({'bar': bar, 'beat': pos, 'durationBeats': seconds / beat, 'pitchSource': 'the existing bass audio at the same frame'})
    x = grit * gate
    x = np.repeat(x[:, None], 2, axis=1) / np.sqrt(2)
    return (set_rms(x, -32), events)

def root_fifth_theme():
    beat = 60 / 160
    mix = Mix(160, 32)
    events = []
    for bar in range(32):
        actual_root = [38, 38, 38, 38, 39, 39, 38, 33][bar // 2 % 8]
        chord = [actual_root + 12, actual_root + 19, actual_root + 25] if bar % 8 < 6 else [45, 50, 58]
        root = 51 if actual_root == 39 and bar % 8 < 6 else 50
        fifth = root + 7
        assert root % 12 in {n % 12 for n in chord} and fifth % 12 in {n % 12 for n in chord}
        for pos, note, length, amp in [(0, root, 0.78, 0.18), (1, fifth, 0.58, 0.14), (2, root, 0.78, 0.18)]:
            duration = length * beat
            x = string_voice(note, duration, dark=False)
            mix.put('theme', x, bar * 4 + pos, amp, 0)
            events.append({'bar': bar, 'beat': pos, 'midi': note, 'durationBeats': length, 'backingChord': chord})
    return (set_rms(mix.stems['theme'], -33.5), events)

def collapse_surge(stems):
    beat = 60 / 156
    bar = 4 * beat
    n = len(stems['harmony'])
    donor = stems['harmony']
    ext = np.concatenate([donor[-2 * SR:], donor], axis=0)
    body = filt(filt(np.tanh(ext * 5) / 5, 220, 'highpass'), 1900)[2 * SR:]
    contour = np.zeros(n, np.float32)
    score = []
    for chapter in range(4):
        for local, length, weight in [(4, 4, 1), (12, 3.5, 0.7)]:
            start = round((chapter * 16 + local) * bar * SR)
            frames = round(length * bar * SR)
            u = np.arange(frames) / max(1, frames - 1)
            rise = 0.5 - 0.5 * np.cos(np.pi * np.clip(u / 0.72, 0, 1))
            release = 0.5 - 0.5 * np.cos(np.pi * np.clip((1 - u) / 0.28, 0, 1))
            envelope = rise * release * weight
            end = min(n, start + frames)
            contour[start:end] += envelope[:end - start]
            score.append({'startBar': chapter * 16 + local, 'bars': length, 'relativeLevel': weight, 'shape': 'slow pressure rise, rounded release', 'pitchSource': 'existing harmonic body at the same frame'})
    t = np.arange(n) / SR
    pulse = 0.92 + 0.08 * np.cos(2 * np.pi * t / beat)
    energy = signal.lfilter([1 / 2205], [1, -(1 - 1 / 2205)], np.max(abs(stems['drums']), axis=1))
    duck = np.clip(1 - energy, 0.82, 1)
    x = body * (contour * pulse * duck)[:, None]
    return (set_rms(x, -32.5), score)
