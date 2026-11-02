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

JOVIAN_H = [(26, [50, 57, 60, 65]), (34, [53, 58, 62, 69]), (31, [50, 55, 58, 65]), (27, [51, 58, 62, 67]), (24, [52, 55, 62, 67]), (33, [49, 55, 61, 64])]

JOVIAN_THEME = [[(0.5, 62, 2.7)], [(1, 65, 1.3), (3, 69, 0.65)], [(0, 67, 2.7)], [(1.5, 64, 1.7)], [(0, 65, 1.5), (2.5, 62, 1.2)], [(1, 61, 2.2)]]

RED_H = [(30, [54, 57, 61, 68]), (28, [52, 59, 63, 66]), (35, [54, 58, 61, 66]), (38, [54, 57, 61, 64])]

RED_THEME = [[(0.75, 61, 1.3), (2.75, 68, 0.8)], [(0.5, 66, 2)], [(1.5, 63, 1.7)], [(0, 64, 1), (2.25, 59, 1.3)], [(0.75, 61, 2.1)], [(1, 56, 1.5), (3, 61, 0.7)]]

MAJOR_H = [(38, [54, 57, 62, 66]), (35, [54, 57, 62, 66]), (31, [55, 59, 62, 66]), (33, [57, 61, 64, 69]), (40, [55, 59, 62, 66]), (33, [57, 61, 64, 69])]

IDS = ['drums', 'bass', 'harmony', 'theme', 'aggression', 'drive', 'space']

def legacy_piano(note, duration):
    t = np.arange(round(duration * SR)) / SR
    p = 2 * np.pi * note_hz(note) * t
    x = sum((a * np.sin(p * h + 0.0003 * h * np.sin(2 * np.pi * 3 * t)) * np.exp(-t / (1.8 / h ** 0.75)) for h, a in [(1, 0.65), (2, 0.25), (3, 0.11), (4, 0.045), (5, 0.018), (7, 0.006)]))
    e = np.minimum(1, t / 0.004) * (0.85 + 0.15 * np.exp(-t / 0.1)) * np.clip((duration - t) / 0.16, 0, 1)
    return filt(x * e, 4200)

def layered_song(kind):
    assert kind in ['jovian-mass', 'great-red-silence', 'celestial-ascendant']
    hopeful = kind == 'celestial-ascendant'
    red = kind == 'great-red-silence'
    bpm = 170 if hopeful else 192 if red else 160
    mix = Mix(bpm, 48)
    beat = mix.beat
    rng = np.random.default_rng({'jovian-mass': 61111, 'great-red-silence': 61112, 'celestial-ascendant': 61113}[kind])
    events = []

    def kick():
        dur = 0.35
        t = np.arange(round(dur * SR)) / SR
        p = 2 * np.pi * (43 * t + 100 * 0.024 * (1 - np.exp(-t / 0.024)))
        return np.tanh(1.65 * np.sin(p)) * np.exp(-t / 0.105) * envelope(t, dur, 0.001, 0.045) * 0.63

    def snare():
        dur = 0.24
        t = np.arange(round(dur * SR)) / SR
        n = filt(rng.normal(size=len(t)), [650, 8500], 'bandpass')
        x = 0.28 * n * np.exp(-t / 0.055) + 0.16 * np.sin(2 * np.pi * 174 * t) * np.exp(-t / 0.042)
        return np.tanh(x * 1.5) * envelope(t, dur, 0.001, 0.04) * 0.64

    def hat(opened=False):
        dur = 0.16 if opened else 0.052
        t = np.arange(round(dur * SR)) / SR
        return filt(rng.normal(size=len(t)), [5000, 14000], 'bandpass') * np.exp(-t / (0.047 if opened else 0.014)) * envelope(t, dur, 0.001, 0.012) * 0.15

    def tone(layer, note, at, beats, amp, pan=0, piano=False, dark=False, ref=None):
        dur = beats * beat + (0.12 if piano else 0.18)
        x = legacy_piano(note, dur) if piano else string_voice(note, dur, dark)
        mix.put(layer, x, at, amp, pan)
        if layer in ['theme', 'harmony']:
            mix.put(layer, filt(x, 1800), at + 0.23 / beat, amp * 0.1, -pan)
        events.append({'layer': layer, 'midi': note, 'beat': at, 'beats': beats, 'voice': 'original-round7-piano' if piano else 'soft-string-ensemble', 'sourcePhrase': ref})
    route = [0, 0, 1, 1, 2, 2, 3, 3, 0, 0, 4, 4, 1, 1, 5, 5, 2, 3, 5, 0, 2, 3, 5, 0]
    for bar in range(48):
        logical = bar // 2
        chapter = bar // 12
        base = bar * 4
        if hopeful:
            root, chord = MAJOR_H[bar % 12 // 2]
        elif red:
            root, chord = RED_H[logical // 3 % 4]
        else:
            root, chord = JOVIAN_H[route[logical]]
        kicks = [0, 1, 2, 3] if hopeful or not red else [0, 0.75, 2, 3.25]
        for pos in kicks:
            mix.put('drums', kick(), base + pos, 0.86 if pos in (1, 3) else 1)
        for pos in [1, 3] if hopeful else [2]:
            mix.put('drums', snare(), base + pos, 0.92)
        for j in range(8):
            mix.put('drums', hat(j % 4 == 3), base + j * 0.5, 0.82 if j % 2 else 0.64, (-1) ** j * 0.28)
        bass_root = root if hopeful else root + 12
        pattern = [(0, 0, 0.34), (1, 0, 0.28), (1.75, 7, 0.28), (2.5, 0, 0.38), (3.25, 12, 0.28)] if hopeful else [(0, 0, 0.62), (0.75, 0, 0.35), (1.5, 7, 0.45), (2.5, 0, 0.65), (3.5, 0, 0.28)]
        for pos, offset, beats in pattern:
            note = bass_root + offset
            dur = beats * beat
            t = np.arange(round(dur * SR)) / SR
            p = 2 * np.pi * note_hz(note) * t
            wave = np.sin(p) + 0.28 * np.sin(2 * p) + 0.1 * np.sin(3 * p)
            wave = filt(np.tanh(wave * 1.3) / 1.3, 1300) * envelope(t, dur, 0.006, 0.045)
            mix.put('bass', wave, base + pos, 0.33 * (0.52 if pos == 0 else 1))
        if bar % 2 == 0:
            for j, note in enumerate(chord):
                tone('harmony', note, base, 7.7, 0.068 if hopeful else 0.08, (j - 1.5) * 0.32, dark=True)
        if not hopeful and bar % 2 == 0:
            if red:
                active = 6 <= logical < 12 or logical >= 16
                phrase = RED_THEME[(logical - 6) % 6] if active else RED_THEME[logical % 6][:1] if logical in (2, 4) else []
                for pos, note, beats in phrase:
                    tone('theme', note, base + pos * 2, beats * 2, 0.24 if logical >= 18 else 0.2, 0.12, piano=True, ref='RED_THEME')
            else:
                active = 4 <= logical < 10 or 14 <= logical < 20
                phrase = JOVIAN_THEME[(logical - 4) % 6] if active else JOVIAN_THEME[logical % 6] if logical in (3, 7) else []
                for pos, note, beats in phrase:
                    tone('theme', note, base + pos * 2, beats * 2, 0.22 if logical >= 14 else 0.2, -0.04, piano=logical < 14, dark=logical >= 14, ref='JOVIAN_THEME')
        if hopeful and bar % 12 in (0, 8):
            notes = [62, 66, 69, 66, 62] if bar % 12 == 0 else [64, 67, 71, 69, 64]
            for pos, note, length, amp in zip([0, 2, 4, 8, 10], notes, [1.5, 1.5, 3, 1.5, 3], [0.17, 0.18, 0.22, 0.17, 0.18]):
                tone('theme', note, base + pos, length, amp, 0.03, ref='triumph-arch')
        theme_busy = hopeful and bar % 12 in (0, 1, 2, 3, 8, 9, 10, 11) or (not hopeful and (logical >= 14 or 4 <= logical < 10))
        amp = 0.075 if theme_busy else 0.13
        for pos, note, length in [(0.5, chord[0], 0.4), (2.75, chord[0] + (7 if (chord[0] + 7) % 12 in {n % 12 for n in chord} else 0), 0.5)]:
            mix.put('aggression', rounded_voice(note, length * beat + 0.03), base + pos, amp, -0.06)
        for j in range(16):
            if j % 4 == 0:
                continue
            mix.put('drive', hat(), base + j * 0.25, 0.22 if j % 4 == 3 else 0.11, (-1) ** j * 0.5)
        if bar % 4 == 3:
            for j in range(3):
                mix.put('drive', snare(), base + 3 + j * 0.25, 0.08 + j * 0.035, (-1) ** j * 0.3)
        if bar % 2 == 0:
            dur = 8 * beat + 0.6
            t = np.arange(round(dur * SR)) / SR
            floor = sum((np.sin(2 * np.pi * note_hz(note - 12) * t) * 0.019 for note in chord[:3]))
            air = filt(rng.normal(size=len(t)), [2400, 7600] if hopeful else [140, 1100], 'bandpass') * (0.012 if hopeful else 0.035)
            wave = (floor + air) * envelope(t, dur, 0.45, 0.65) * (0.75 + 0.25 * np.sin(np.pi * np.clip(t / (8 * beat), 0, 1)) ** 2)
            mix.put('space', wave, base, 0.75, -0.35)
            mix.put('space', filt(wave, 4800 if hopeful else 1500), base + 0.3, 0.55, 0.35)
            if hopeful:
                for pos in [1.5, 4.5, 6.25]:
                    d = 0.24
                    u = np.arange(round(d * SR)) / SR
                    glitter = filt(rng.normal(size=len(u)), [3800, 9500], 'bandpass') * envelope(u, d, 0.06, 0.12) * 0.018
                    mix.put('space', glitter, base + pos, 0.75, 0.45 if pos < 4 else -0.45)
    full = sum(mix.stems.values())
    gain = 0.82 / np.max(abs(full))
    return ({k: np.asarray(x * gain, np.float32) for k, x in mix.stems.items()}, mix, events)

def despair_song():
    mix = Mix(104, 32)
    beat = mix.beat
    rng = np.random.default_rng(61121)
    events = []
    route = [(24, [48, 51, 55]), (20, [44, 48, 51]), (17, [41, 48, 53]), (19, [43, 50, 55])]

    def veil(note, dur, attack=0.7, release=1.3):
        t = np.arange(round(dur * SR)) / SR
        f = note_hz(note)
        x = sum((a * np.sin(2 * np.pi * f * 2 ** (c / 1200) * t + p) for c, p in [(-3, 0.2), (3, 1.1)] for a in [0.28]))
        x += 0.12 * np.sin(4 * np.pi * f * t + 0.4) + 0.035 * np.sin(6 * np.pi * f * t)
        return filt(x, 1050) * envelope(t, dur, attack, release)

    def note(layer, n, at, length, amp, pan=0):
        mix.put(layer, veil(n, length * beat + 1.5), at, amp, pan)
        events.append({'layer': layer, 'midi': n, 'beat': at, 'beats': length})
    for bar in range(32):
        at = bar * 4
        root, chord = route[bar // 2 % 4]
        if bar % 2 == 0:
            for pos, amp in [(0, 0.55), (0.8, 0.25)]:
                d = 0.95
                t = np.arange(round(d * SR)) / SR
                p = 2 * np.pi * (33 * t + 29 * 0.09 * (1 - np.exp(-t / 0.09)))
                x = (np.sin(p) * np.exp(-t / 0.24) + 0.15 * filt(rng.normal(size=len(t)), [80, 450], 'bandpass') * np.exp(-t / 0.08)) * envelope(t, d, 0.008, 0.3)
                mix.put('drums', x, at + pos, amp)
            note('bass', root, at, 6.5, 0.43)
            for j, n in enumerate(chord):
                note('harmony', n, at - 0.5, 7.7, 0.22, (j - 1) * 0.55)
        if bar % 4 == 3:
            d = 1.2
            t = np.arange(round(d * SR)) / SR
            x = filt(rng.normal(size=len(t)), [180, 1700], 'bandpass') * envelope(t, d, 0.12, 0.65) * np.exp(-t / 0.65)
            mix.put('drums', x, at + 2, 0.075, -0.2)
        if bar % 2 == 1:
            note('aggression', root + 12, at - 0.25, 3.8, 0.18, -0.18)
            note('aggression', root + 19, at + 0.25, 3.1, 0.08, 0.18)
        if bar % 4 == 0:
            d = 16 * beat + 2
            t = np.arange(round(d * SR)) / SR
            air = filt(rng.normal(size=len(t)), [100, 900], 'bandpass')
            swell = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 2
            mix.put('space', air * swell, at - 2, 0.09, -0.55)
            mix.put('space', filt(air, 500) * swell, at - 0.4, 0.07, 0.55)
        if bar % 2 == 1:
            d = 2.2
            t = np.arange(round(d * SR)) / SR
            drag = filt(rng.normal(size=len(t)), [700, 2300], 'bandpass') * envelope(t, d, 0.65, 0.9)
            mix.put('drive', drag, at + 1, 0.035, (-1) ** (bar // 2) * 0.5)
    for base in [0, 32, 64, 96]:
        for pos, n, length, amp in [(2, 67, 3, 0.18), (6, 63, 4, 0.23), (12, 60, 5, 0.24), (20, 60, 3, 0.16), (24, 56, 3, 0.2), (28, 55, 3, 0.18)]:
            note('theme', n, base + pos, length, amp, 0.05)
    full = sum(mix.stems.values())
    gain = 0.8 / np.max(abs(full))
    return ({k: np.asarray(x * gain, np.float32) for k, x in mix.stems.items()}, mix, events)

def boss_proposal(proposal):
    assert proposal in ['sovereign', 'siege-mind', 'fracture-unison']
    ix = ['sovereign', 'siege-mind', 'fracture-unison'].index(proposal)
    mix = Mix([172, 176, 180][ix], 24)
    b = mix.beat
    rng = np.random.default_rng(61200 + ix)
    events = []
    routes = [[(26, [50, 53, 57]), (22, [46, 50, 53]), (19, [43, 50, 55]), (21, [45, 52, 57])], [(27, [51, 54, 58]), (23, [47, 51, 54]), (20, [44, 51, 56]), (22, [46, 53, 58])], [(24, [48, 51, 55]), (24, [48, 53, 55]), (20, [44, 48, 55]), (19, [43, 50, 55])]]

    def drum(kind):
        d = {'kick': 0.4, 'snare': 0.24, 'hat': 0.06, 'metal': 0.19}[kind]
        t = np.arange(round(d * SR)) / SR
        if kind == 'kick':
            p = 2 * np.pi * (39 * t + 73 * 0.028 * (1 - np.exp(-t / 0.028)))
            x = np.tanh(1.6 * np.sin(p)) * np.exp(-t / 0.12) * 0.65
        elif kind == 'snare':
            x = (filt(rng.normal(size=len(t)), [800, 6500], 'bandpass') * 0.3 + np.sin(2 * np.pi * 160 * t) * 0.2) * np.exp(-t / 0.055)
        else:
            x = filt(rng.normal(size=len(t)), [4500, 10500] if kind == 'hat' else [1100, 4300], 'bandpass') * np.exp(-t / (0.016 if kind == 'hat' else 0.055)) * 0.11
        return x * envelope(t, d, 0.002, 0.03)

    def note(layer, n, at, length, amp, pan=0, voice='string'):
        d = length * b + 0.13
        if voice == 'bass':
            t = np.arange(round(d * SR)) / SR
            p = 2 * np.pi * note_hz(n) * t
            x = filt(np.tanh((np.sin(p) + 0.3 * np.sin(2 * p) + 0.09 * np.sin(3 * p)) * 1.35), 950) * envelope(t, d, 0.009, 0.07)
        elif voice == 'rounded':
            x = rounded_voice(n, d)
        else:
            x = string_voice(n, d, layer in ['harmony', 'space'])
        mix.put(layer, x, at, amp, pan)
        if layer in ['theme', 'aggression']:
            mix.put(layer, filt(x, 1400), at + 0.375, amp * 0.12, -pan)
        events.append({'layer': layer, 'midi': n, 'beat': at, 'beats': length})
    for bar in range(24):
        base = bar * 4
        section = bar // 6
        root, chord = routes[ix][bar // 2 % 4]
        exposed = section == 2 and bar % 6 < 2
        if ix == 0:
            kicks = [0, 1.5, 2.75] if bar % 2 == 0 else [0, 0.75, 2.5, 3.5]
            back = [2]
        elif ix == 1:
            kicks = [0, 0.75, 1.5, 2.5, 3.25] if bar % 2 == 0 else [0.25, 1, 2, 2.75]
            back = [1.5, 3.5]
        else:
            kicks = [p for p in [0, 0.75, 1.5, 2.25, 3] if (base + p) % 3 < 0.01 or section == 3]
            back = [2.75] if bar % 3 == 2 else [1.75]
            if section == 3:
                kicks = [0, 1, 2, 3]
                back = [2]
        if section == 0 and bar < 2:
            kicks = [0]
            back = []
        if exposed:
            kicks = [0] if bar % 2 == 0 else []
            back = []
        for pos in kicks:
            mix.put('drums', drum('kick'), base + pos, 0.85)
        for pos in back:
            mix.put('drums', drum('snare'), base + pos, 0.9)
        if not exposed and bar >= 2:
            for j in range(8):
                mix.put('drums', drum('hat'), base + j * 0.5, 0.48 if j % 2 else 0.32, (-1) ** j * 0.25)
        pattern = [(0, 0, 0.7), (1, 0, 0.32), (1.75, 7, 0.42), (2.5, 0, 0.6), (3.5, 0, 0.25)] if ix == 0 else [(0, 0, 0.4), (0.75, 0, 0.42), (1.5, 7, 0.65), (2.5, 0, 0.4), (3.25, 0, 0.4)] if ix == 1 else [(0, 0, 1.15), (1.5, 0, 0.65), (3, 7, 0.65)]
        for pos, offset, length in pattern:
            if not exposed or pos == 0:
                note('bass', root + offset, base + pos, length, 0.32 if pos == 0 else 0.24, voice='bass')
        if bar % 2 == 0:
            for j, n in enumerate(chord):
                note('harmony', n, base - 0.1, 7.8, 0.14, (j - 1) * 0.42)
        if bar >= 4 and (not exposed):
            if ix < 2:
                for j in [1, 3, 6, 9, 11, 14] if ix == 1 else [3, 7, 11, 15]:
                    mix.put('drive', drum('metal' if ix else 'hat'), base + j * 0.25, 0.3 if section == 3 else 0.17, (-1) ** j * 0.55)
            else:
                for j in range(8):
                    if (bar * 8 + j) % 5 == 0:
                        mix.put('drive', drum('metal'), base + j * 0.5, 0.4, (-1) ** j * 0.5)
        if bar % 2 == 0:
            d = 8 * b + 0.8
            t = np.arange(round(d * SR)) / SR
            air = filt(rng.normal(size=len(t)), [180, 1100], 'bandpass') * 0.018
            body = sum((np.sin(2 * np.pi * note_hz(n - 12) * t) * 0.024 for n in chord))
            x = (body + air) * envelope(t, d, 0.4, 0.6)
            mix.put('space', x, base, 0.8, -0.35)
            mix.put('space', x, base + 0.4, 0.5, 0.35)
    if ix == 0:
        for base in [0, 32, 64]:
            for p, n, d in [(2, 62, 1.5), (4, 69, 2.5), (8, 65, 2.5), (12, 64, 1.5), (14, 62, 3.5)]:
                note('theme', n, base + p, d, 0.22)
        for base in [24, 56, 80]:
            for p, n, d in [(0, 57, 1.5), (2, 60, 1.5), (4, 62, 3)]:
                note('aggression', n, base + p, d, 0.16, -0.12)
    elif ix == 1:
        for base in [0, 16, 32, 48, 64, 80]:
            for p, n, d in [(0, 63, 0.9), (1.5, 66, 0.9), (3, 65, 0.9), (5, 63, 1.8), (8, 58, 2.8)]:
                note('theme', n, base + p, d, 0.22, -0.1)
            if base >= 16:
                for p, n, d in [(0, 51, 1), (1.5, 54, 1), (3, 53, 1), (5, 51, 2)]:
                    note('aggression', n, base + 9 + p, d, 0.13, 0.16, voice='rounded')
    else:
        for base in range(0, 72, 12):
            for p, n, d in [(0, 60, 0.8), (1, 67, 0.8), (2, 63, 1.5), (6, 60, 2.4)]:
                note('theme', n, base + p, d, 0.21, -0.08)
            if base not in [0, 48]:
                for p, n in [(0, 48), (2.5, 55), (5, 51)]:
                    note('aggression', n, base + 3 + p, 1.8, 0.13, 0.18, voice='rounded')
        for base in [72, 84]:
            for p, n, d in [(0, 60, 2.6), (3, 67, 2.6), (6, 63, 2.6), (9, 60, 2.5)]:
                note('theme', n, base + p, d, 0.28)
                note('aggression', n - 12, base + p, d, 0.14)
    full = sum(mix.stems.values())
    gain = 0.82 / np.max(abs(full))
    return ({k: np.asarray(x * gain, np.float32) for k, x in mix.stems.items()}, mix, events)
