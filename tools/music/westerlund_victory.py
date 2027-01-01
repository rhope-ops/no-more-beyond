#!/usr/bin/env python3
"""The short sound after a won fight: one call for each faction and one for everybody, each in three grades. On the engine of westerlund_score.py, native tools only.

  python3 tools/music/westerlund_victory.py --out DIR [--only navy]     DIR/<who>-<grade>.mp3, DIR/<who>.mp3 (the three, one after the other) and DIR/victory.json

A call is the first three notes of the theme of that faction, in its rhythm, and then one long note. The call never changes. The grade follows the Combat Efficiency of the fight:
  low        few voices; the long note is the ground note
  good       a section, chords and drums; the long note is the third
  excellent  everybody; the long note is the fifth, and then it leaps to the octave
So the grade is heard in three ways at once: how many, how high, how long. The neutral call is from The Long Way Down, the music of the menu. Times are in seconds. victory.json holds the moments for the page: the last note and the leap.
No short pitched tone anywhere, no struck note over E5.
"""
import argparse, json, sys
from pathlib import Path
import numpy as np
import westerlund_score as W
from scipy.ndimage import minimum_filter1d, uniform_filter1d
from westerlund_score import V, Piece, voices
from westerlund_war import brass, skins
from westerlund_factions_cold import slam

SR = V.SR
GRADES = ('low', 'good', 'excellent')
LONG = (3.0, 4.2, 6.0)     # seconds
TAIL = (1.0, 1.0, 1.5)     # of which the room alone
LOUD = (-19.0, -17.0, -15.0)  # loudest 400 ms
#        the three notes, their lengths, then ground, third, fifth and octave; the chords under the call and under the end (bass, notes)
CALLS = {
    'neutral': ((50, 57, 60), (.46, .24, .46), (62, 66, 69, 74), (('D', 'm'), ('C', ''), ('Bb', 'maj7')), ('D', '')),
    'union': ((53, 58, 61), (.48, .16, .48), (61, 65, 68, 73), (('Bb', 'm'), ('Gb', ''), ('Ab', '')), ('Db', '')),
    'navy': ((60, 59, 62), (.48, .16, .50), (60, 64, 67, 72), (('F', ''), ('F', '#11'), ('G', '')), ('C', '')),
    'nmb': ((54, 61, 63), (.44, .28, .52), (66, 70, 73, 78), (('D#', 'm'), ('B', ''), ('C#', '')), ('F#', '')),
    'spacers': ((63, 59, 58), (.32, .32, .60), (59, 63, 66, 71), (('G#', 'm'), ('E', ''), ('F#', '')), ('B', 'add9')),
    'reach': ((50, 51, 50), (.60, .42, .18), (50, 53, 57, 62), (('D', '5'), ('Eb', ''), ('D', '5')), ('D', 'm')),
    'uic': ((54, 52, 57), (.48, .16, .48), (62, 66, 69, 74), (('G', ''), ('A', ''), ('A', '')), ('D', '')),
}
NAMES = {'neutral': 'Any faction', 'union': 'Extrasolar Union', 'navy': 'Jovian Systems Navy', 'nmb': 'No More Beyond', 'spacers': 'Spacers Guild', 'reach': "Perdition's Reach", 'uic': 'Ultramarine Interstellar Combine'}
HORN = dict(attack=.02, release=.45, glide=.018, dip=.5, swell=.12, vib_wait=.5)
WIDE = dict(attack=.05, release=.7, glide=.03, dip=.3, swell=.15, vib_wait=.5)


def moments(who):
    """Seconds of the last note and of the leap (only in the best grade)."""
    end = sum(CALLS[who][1]); return end, end + .62


def note_times(who):
    """All five note timestamps (seconds) aligned to the five Combat Efficiency readout lines."""
    lens = CALLS[who][1]
    end, leap = moments(who)
    return [0.0, round(lens[0], 2), round(lens[0] + lens[1], 2), round(end, 2), round(leap, 2)]


def cue(who, g):
    three, lens, ends, under, home = CALLS[who]; end, leap = moments(who); full = LONG[g]; stop = full - TAIL[g]
    p = Piece(f'victory-{who}-{GRADES[g]}', NAMES[who], 60, 15, '', [(0, 'free', '')], '', beats=1)
    t = [0, *np.cumsum(lens)[:2]]; call = [(a, d, m, .85 + .05 * i) for i, (a, d, m) in enumerate(zip(t, lens, three))]
    last = [(end, stop - end, ends[g], 1)] if g < 2 else [(end, leap - end, ends[2], 1), (leap, stop - leap, ends[3], 1.1)]; L = call + last
    ch = [(a, d, W.pc(r), tuple((W.pc(r) + x) % 12 for x in W.QUAL[q]), r + q) for a, d, (r, q) in zip(t, lens, under)] + [(end, last[-1][0] + last[-1][1] - end, W.pc(home[0]), tuple((W.pc(home[0]) + x) % 12 for x in W.QUAL[home[1]]), ''.join(home))]
    p.harm = ch; up = lambda k, w=1.0: [(b, d, m + k, v * w) for b, d, m, v in L]; low = [(b, d, W.near(r, 38), 1) for b, d, r, *_ in ch]; hits = [end] + ([leap, stop] if g == 2 else [])
    held = lambda lo, hi, n: [[(b, d, m, .9 if b >= end else .55) for b, d, m, _ in ln] for ln in voices(ch, lo, hi, n)]
    # the chords stay back under the call. What all have: a floor under the first and the last note. The body grows with the grade
    p.track('sub', -17 + g, V.sub, 0, 'cabin', None, warm=.6, bend=dict(attack=.01, release=.5, glide=.02, dip=.3, swell=0)); p.play('sub', [(b, d, m - (12 if m > 35 else 0), v) for b, d, m, v in low])
    p.track('great', -15 + 1.0 * g, skins, 0, 'nave', -10, drum=True, players=4 + 3 * g, length=.9, stick=.8); p.play('great', [(0, 1, 32, .75)] + [(b, 1, 31, 1) for b in hits])
    if g: p.track('sky', -25 + 2 * g, V.crash, 0, 'nave', -8, drum=True, length=1.6 + .5 * g); p.play('sky', [(b, 1, 60, 1) for b in hits])
    if g == 2: p.track('roll', -24, V.snare, .1, 'nave', -8, drum=True, crack=.7, body_=.7, length=.09, loose=.004); p.play('roll', [(leap - .48 + .08 * i, .1, 53, .35 + .11 * i) for i in range(6)])

    if who in ('neutral', 'union', 'navy', 'uic'):
        p.track('horns', -13.5, V.horns, -.1, 'nave', -9, melody=True, players=(2, 5, 8)[g], bright=.95, formant=420, edge=1.1, bend=HORN); p.play('horns', L)
    if who in ('neutral', 'union'):
        for n, pan in (('west', -.7), ('east', .7)) if g else (): p.track(n, -20 + g, brass, pan, 'nave', -9, kind='bones', players=3 + g, blaze=.75, bend=HORN)
        if g: k = held(44, 67, 4); p.parts('west', k[::2]); p.parts('east', k[1::2])
        if g == 2: p.track('trumpets', -17, brass, .15, 'nave', -8, melody=True, kind='trumpets', players=5, blaze=.8, eq=[('hs', 6000, -4)], bend=HORN); p.play('trumpets', up(12 if who == 'neutral' else 0))  # a trumpet stops at Bb5
    if who == 'union':
        if g == 2: p.track('violins', -17, V.strings, -.2, 'hall', -8, melody=True, players=14, bright=1.05, bend=HORN); p.play('violins', up(12))
        for i, pan in enumerate((-.9, -.3, .3, .9)[:(1, 2, 4)[g]]): p.track(f'rank{i}', -23, V.snare, pan, 'hall', -12, drum=True, loose=.006, crack=.75, length=.08, eq=[('hs', 7000, -6)]); p.play(f'rank{i}', [(b + x, .1, 53 + i % 2, v) for b in (0, end) for x, v in ((0, 1), (.12, .5), (.24, .6), (.36, .9))] + ([(end + .48 + .12 * k, .1, 53, .5 + .06 * k) for k in range(8)] if g else []))
    if who == 'neutral' and g: p.track('sun', -15.5, V.horns, .2, 'nave', -9, melody=True, players=3 + 2 * g, bright=1.0, formant=520, bend=HORN); p.play('sun', up(12)); p.track('strings', -20 + g, V.strings, 0, 'hall', -8, players=14, bright=.95, bend=WIDE); p.parts('strings', held(59, 78, 4))
    if who == 'navy':
        p.track('door', -14 + .5 * g, slam, 0, 'hall', -15, drum=True, loose=0); p.play('door', [(0, .5, 40, .8)] + [(b, .5, 38, 1) for b in hits])
        p.track('men', -20 + 2 * g, V.choir, 0, 'nave', -7, vowel='oh', to='ah', players=(4, 9, 16)[g], size=1.15, vib=8, air=.03, bend=WIDE); p.parts('men', held(48, 65, (1, 3, 4)[g]))
        if g == 2: p.track('high', -18, V.choir, 0, 'nave', -7, melody=True, vowel='ah', players=14, vib=12, air=.04, bend=WIDE); p.play('high', up(12)); p.track('bones', -18, brass, 0, 'nave', -9, kind='bones', players=5, blaze=.8, bend=HORN); p.parts('bones', held(46, 62, 3))
    if who == 'uic':
        p.track('cello', -15.5, V.solo, .15, 'hall', -9, melody=True, low=True, wood=8, bright=.6, bend=HORN); p.play('cello', L)
        if g: p.track('strings', -18 + g, V.strings, 0, 'hall', -8, players=8 + 5 * g, bright=1.0, bend=WIDE); p.parts('strings', held(55, 76, 4))
        if g == 2: p.track('violins', -15.5, V.strings, -.2, 'hall', -8, melody=True, players=14, bright=1.1, bend=HORN); p.play('violins', up(12)); p.track('choir', -19.5, V.choir, 0, 'nave', -7, vowel='ah', players=14, vib=11, bend=WIDE); p.parts('choir', held(60, 74, 3))
    if who == 'nmb':
        p.track('voice', -13.5, V.lead, 0, 'hall', -9, melody=True, cut=2.8 + .8 * g, bite=.5, square=.6, res=.13, vib=8, bend=dict(attack=.015, release=.5, glide=.05, dip=.3, swell=.1)); p.play('voice', L)
        p.track('wall', -20 + 2 * g, V.reese, 0, 'hall', -14, cut=420 + 260 * g, cents=15, sat=1.6, bend=dict(attack=.02, release=.4, glide=.03, dip=.3, swell=0)); p.play('wall', [(b, d, W.near(r, 44), v) for (b, d, m, v), (_, _, r, *_) in zip(low, ch)])
        if g: p.track('glass', -19 + g, V.pad, 0, 'nave', -7, voices=9, cents=11, cut=1700, bend=dict(attack=.03, release=.9, glide=.02, dip=.3, swell=0)); p.parts('glass', held(56, 74, 4)); p.track('suck', -21, None, 0, 'cabin', None, drum=True); p.raw('suck', 0, lambda s: V.crash(60, 1, 1, s, length=(end - .02) / 2.6)[:, ::-1])  # the air goes in, and then it falls
        if g == 2: p.track('high', -16.5, V.horns, 0, 'nave', -8, melody=True, players=7, bright=1.0, formant=640, bend=HORN); p.play('high', up(12)); p.track('minds', -19, V.choir, 0, 'nave', -7, vowel='ah', players=12, vib=6, bend=WIDE); p.parts('minds', held(59, 75, 3))
    if who == 'spacers':
        p.track('fiddle', -14.5, V.solo, .2, 'room', -8, melody=True, wood=31, bright=.7, vib=12, eq=[('hs', 4500, -4)], bend=HORN); p.play('fiddle', L)
        p.track('gut', -17, V.gut, -.25, 'room', -9, loose=.007); p.play('gut', [(b + .018 * i, 1.6, m, .9) for b, d, _, pcs, _ in ch for i, m in enumerate([m for m in range(45, 70) if m % 12 in pcs][:5])] + ([(end + .42 * k + .015 * i, 1.0, m, .7) for k in range(1, 3 + 2 * (g > 1)) for i, m in enumerate((57, 61, 64, 69))] if g else []))
        if g: p.track('deck', -15.5 + g, V.choir, 0, 'room', -7, melody=True, vowel='oh', to='ah', players=5 + 7 * (g > 1), cents=14, vib=10, bend=WIDE); p.play('deck', up(-12)); p.track('hands', -22, V.snare, .1, 'room', -8, drum=True, body_=.15, length=.05, crack=.8, loose=.012); p.play('hands', [(end + .42 * k + x, .1, 62, .9) for k in range(1, 3 + 2 * (g > 1)) for x in (0, .012)])
        if g == 2: p.track('all', -15, V.choir, .1, 'hall', -8, melody=True, vowel='ah', players=14, cents=14, vib=11, bend=WIDE); p.play('all', L); p.track('low', -19, V.horns, -.2, 'hall', -9, players=5, bright=.8, formant=430, bend=HORN); p.parts('low', held(50, 66, 3))
    if who == 'reach':
        wail = dict(attack=.05, release=.6, glide=.07, dip=.15, swell=.25, scoop=1.5, vib_wait=.4)
        p.track('throat', -13, V.creature, 0, 'nave', -8, melody=True, size=.82, rough=.5, bend=wail, eq=[('hs', 1500, 6)]); p.play('throat', L); p.track('heart', -15, V.drum, 0, 'hall', -13, drum=True, loose=0, length=.9, skin=.15, sag=3); p.play('heart', [(0, 1, 34, .9), (.3, 1, 31, .6), (end, 1, 33, 1), (end + .3, 1, 31, .7)] + ([(end + .8 + .5 * k, 1, 33, .8) for k in range(1 + 2 * (g > 1))] if g else []))
        if g: p.track('crowd', -17 + g, V.choir, 0, 'nave', -7, melody=True, vowel='oh', to='ah', players=8 * g, size=.86, cents=20, bend=wail); p.play('crowd', up(12) if g == 2 else L); p.track('jaw', -19 + g, V.horns, 0, 'nave', -9, players=3 + 2 * g, bright=.8, formant=560, edge=1.6, bend=HORN); p.parts('jaw', held(38, 62, 3))
        if g == 2: p.track('pack', -16, V.creature, .3, 'nave', -8, melody=True, size=.95, rough=.7, bend=wail, eq=[('hs', 1500, 5)]); p.play('pack', up(12)); p.track('plate', -21, V.bronze, .1, 'void', -5, drum=True, tail=6, hard=.4); p.play('plate', [(end, 3, 38, 1)])
    return p


def finish(x, g, end):
    """One shot. The long note strikes, steps back and grows again (in the low grade it only fades); the best grade ends on a last stroke. Then cut, faded, at the loudness of its grade, with a peak under -1.5 dB."""
    n = int(LONG[g] * SR); x = x[:, :n].copy(); k = int(TAIL[g] * .95 * SR); stop = LONG[g] - TAIL[g]; mid = end + .4 * (stop - end)
    x *= V.amp(np.interp(np.arange(n) / SR, *(((end + .3, stop), (0, -5)) if not g else ((end + .75, mid + .4, stop - .05, stop), (0, -4 - g, 1, 1))))).astype(np.float32); x[:, -k:] *= (np.cos(np.linspace(0, np.pi / 2, k)) ** 2).astype(np.float32); x = V.eq(x, ('hp', 28)); w = int(.004 * SR)
    for _ in range(4):
        x = x * V.amp(LOUD[g] - peak400(x)); need = np.minimum(1, V.amp(-1.9) / np.maximum(np.abs(x).max(0), 1e-9)); x = (x * uniform_filter1d(minimum_filter1d(need, 2 * w + 1), w)).astype(np.float32)
    return x


def peak400(x):
    y = V.eq(x, ('hs', 1500, 4, .707), ('hp', 38, 0, .5)); return float(10 * np.log10(uniform_filter1d((y ** 2).sum(0).astype(float), int(.4 * SR), mode='constant').max() + 1e-12) - .69)


def main():
    a = argparse.ArgumentParser(description=__doc__.split('\n')[0]); a.add_argument('--out', required=True); a.add_argument('--only', default=''); a = a.parse_args(); out = Path(a.out); out.mkdir(parents=True, exist_ok=True); rows = {}
    for who in a.only.split(',') if a.only else CALLS:
        three = []
        for g, name in enumerate(GRADES):
            p = cue(who, g); p.fixed = 0; x = finish(p.render(), g, moments(who)[0]); W.encode(x, out / f'{who}-{g + 1}-{name}.mp3', f'{NAMES[who]}, {name}'); three += [x, np.zeros((2, int(.9 * SR)), np.float32)]
        W.encode(np.concatenate(three[:-1], 1), out / f'{who}.mp3', f'{NAMES[who]}: low, good, excellent'); end, leap = moments(who); rows[who] = dict(name=NAMES[who], last=round(end, 2), leap=round(leap, 2), notes=note_times(who), seconds=LONG); print(who, flush=True)
    f = out / f'at-{"-".join(rows)}.json' if a.only else out / 'victory.json'; f.write_text(json.dumps(rows, indent=1) + '\n')


if __name__ == '__main__':
    main()
