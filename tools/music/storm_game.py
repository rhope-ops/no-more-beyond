#!/usr/bin/env python3
"""The storm sounds cut for a game: short, close and dry, several takes of each, so that the page can put a fight together from them (previews/westerlund/lock-ears.js).

  python3 tools/music/storm_game.py --out DIR [--only rip,slug] [--jobs 4]      DIR/<name>-<take>.mp3 (48 kHz, 160 kbps)

The weapons are those of their makers (storm_arms.py): exu for the Extrasolar Union, cng for The Congress, each in the size of the gun. The rest is the sound board (westerlund_storm.py): the held breath,
the storm wall, the tin roof and the storm. A burst is not one sound: `gun-…` runs as long as the trigger is held, and `roll-…` is the echo after it. DIR/sounds.json says how loud each file is (loudest 400 ms,
LUFS); how loud a thing is in the fight stands in the page.
"""
import argparse
import json
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from storm_kit import N, SR, T, Panel, blast, bounce, curve, flutter, groan, haystack, hi, lo, noise, slow, spit, st, steepen, thunder, tint
from storm_arms import MAKE, Arm
from westerlund_storm import BANDS, Mix, cabin, edge, fire, ignite, loud, shower, slab, struck, tame, write

SOUNDS = {}


def sound(takes, dur, goal=-15.0, fade=.12):
    def keep(fn): SOUNDS[fn.__name__.strip('_')] = (fn, takes, dur, goal, fade); return fn
    return keep


def pop(m, q, g, t=0.0, pan=0.0, flame=True):
    """One blast of a storm. q: its size."""
    r = m.r; m.hit('pops', bounce(r, blast(3.2 * q, .1 * max(1, q ** .5), 1.3), (.002, .006, .014, .03), 6500), g, t, pan); m.hit('pops', blast(.5, .02), g - 3, t, pan); m.hit('weight', lo(blast(15 * q, .4 * max(1, q ** .5), 1.0, .002), 150 / max(1, q) ** .3, 1), g + 1, t)
    if flame: m.bed('fire', fire(r, .5 + .4 * q, .06 * q, 2600, 220, 14), g - 1, t, pan)
    return m


# ---------------------------------------------------------------- the weapons of a maker, cut for the game: hardly any echo, so that ten of them stay clear
def arm(name, takes, dur, goal, fade, cat, who, size, skip=0.0, echo=None, **cut):
    def fn(m):
        a = Arm(cat, who, size, dur + skip + .3, m.take, **{'room': (1.6, -13)} | cut); MAKE[cat](a)
        if echo: a.stems = {'echo': a.stems['echo'] * (np.arange(a.n) >= N(echo))}  # only what comes back
        m.ready = a.out()[:, N(skip):] if skip else a.out(); return m
    SOUNDS[name] = (fn, takes, dur, goal, fade)


arm('gun-exu', 3, 2.6, -14, .02, 'gun', 'exu', 'S', long=2.9)
arm('roll-exu', 3, 3.0, -18, .6, 'gun', 'exu', 'S', skip=.80, echo=.78, room=(4.4, 0))
arm('slug-exu', 4, 2.0, -14, .7, 'rail', 'exu', 'M', skip=.08, room=(3.0, -9))
arm('siege-exu', 3, 4.6, -13, 1.2, 'rail', 'exu', 'L', skip=.06, room=(5.0, -6))
arm('missile-exu', 4, 2.4, -15, .6, 'missiles', 'exu', 'M', count=1)
arm('beam-exu', 4, 1.5, -15, .4, 'beam', 'exu', 'M', beam=(.66, .58))
arm('great-exu', 3, 2.6, -14, .7, 'beam', 'exu', 'L', beam=(.74, .62), room=(3.4, -8))
arm('beam-cng', 4, .75, -15, .02, 'beam', 'cng', 'S', beam=(.56, .46))
arm('heavy-cng', 4, .85, -14.5, .02, 'beam', 'cng', 'M', beam=(.62, .50))


# ---------------------------------------------------------------- the great railgun, the held breath
@sound(3, 4.0, -13, 1.0)
def lance(m):
    r = m.r; m.hit('shock', blast(.5, .02), -1); m.hit('shock', blast(7, .1, 1.2), 0); m.hit('weight', lo(blast(55, .7, .8, .003), 95, 1), 2); m.hit('weight', lo(blast(42, .6, .9, .01), 90, 1), -5, .16); m.bed('sheet', edge(r, 26, 700, 15000, 20), 1); m.bed('sheet', edge(r, 34, 500, 9000, 16), -5, .06)
    w = N(3.6); m.bed('wave', steepen(tint(noise(r, w, .8), lambda q, s: haystack(q, 75, 1.4, 1.0)) * np.exp(.5 * slow(r, w, 3) + .3 * slow(r, w, 9)), 10) * np.minimum(1, T(w) / .05) * np.exp(-T(w) / .95), 4, .05); m.hit('ship', struck(r, slab(r, 1.2, 1.7), 2), -6, .003)
    a = N(2.6); m.bed('air', tint(noise(r, a, .9), lambda q, s: haystack(q, 260 + 900 * np.minimum(1, s / 1.2), 1.4, .9)) * np.sin(np.pi * T(a) / 2.6) ** 2, -13, .4); return m.deep('weight', 'wave')


@sound(1, 1.5, -20, .004)
def breath(m):
    """All sound is sucked out. The page cuts it off when the guns speak."""
    r = m.r; n = N(1.5); u = T(n) / 1.5; m.bed('breath', tint(noise(r, n, .8), lambda q, s: haystack(q, 110 * 14 ** (s / 1.5) ** 1.3, 1.2, 1.0)) * (.05 + .95 * u ** 2.2), 0); m.bed('hull', groan(r, 1.5, ((0, 30), (1.5, 90)), .02) * u ** 2.4, -8); return m.deep('hull')


# ---------------------------------------------------------------- the beam in the hand of the player
def hiss(r, n): x = flutter(r, noise(r, n, .55), BANDS, (22, 170), .30); return x * (1 + .28 * np.sign(np.sin(2 * np.pi * 300 * T(n) + .6 * slow(r, n, 9))))


@sound(1, 2.0, -17, 0)
def cut(m):
    """The beam while it is held on a hull. It has no beginning and no end: the page repeats it."""
    r = m.r; n = N(2.5); x = hiss(r, n) * np.exp(.2 * slow(r, n, 5)); b = steepen(tint(noise(r, n, .6), lambda q, s: haystack(q, 650, 1.3, 1.1)) * np.exp(.5 * slow(r, n, 22)), 14); y = x / x.std() + .6 * b / b.std(); p = spit(r, 2.4, lambda s: 95, (.5, 6), (1800, 14000), 1.0)[:, :n]; y[:, :p.shape[1]] += .9 * p / (p.std() + 1e-9)
    k = n - m.n; w = np.sqrt(np.linspace(0, 1, k)); y[:, :k] = y[:, :k] * w + y[:, m.n:] * w[::-1]; m.bed('cut', y[:, :m.n]); return m


# ---------------------------------------------------------------- what is hit
@sound(4, 1.8, -15, .5)
def bite(m):
    """A shot goes into a hull out there."""
    r = m.r; q = r.uniform(1.0, 1.5); pop(m, q, 0); m.hit('steel', struck(r, slab(r, r.uniform(.4, .7), .6), 2), -7, .004); m.bed('spit', spit(r, .5, lambda s: 80 * np.exp(-s / .15), (.5, 5), (1500, 12000), 1.0), -8, .03); m.far(-12, 1.6, wait=.05, top=1900, end=220); return m.deep('weight')


@sound(3, .9, -17, .2)
def patter(m):
    """The light guns arrive: small, quick blasts."""
    r = m.r; s = 0.0
    while s < .55: q = r.uniform(.25, .5); m.hit('pops', bounce(r, blast(3.2 * q, .05, 1.3), (.002, .006, .012), 6000), r.normal(-3, 3), s, r.uniform(-.4, .4)); s += r.uniform(.03, .09)
    m.far(-12, .9, wait=.03, top=2200, end=300); return m.deep()


@sound(4, 1.3, -16, .4)
def wall(m):
    """The storm wall: a shield takes a hit."""
    r = m.r; u = r.uniform(.2, .6); n = N(1.0); m.hit('hits', bounce(r, blast(4 + 5 * u, .08, 1.2), (.002, .006, .013), 5000), 0); m.hit('weight', lo(blast(20 + 14 * u, .3, 1.0, .002), 150, 1), -1); m.bed('wall', tint(noise(r, n, .8), lambda q, s: haystack(q, 160 + 500 * u + 900 * np.exp(-s / .05), 1.2, .9)) * np.exp(-T(n) / (.10 + .16 * u)) * np.exp(.4 * slow(r, n, 12)), 2, .004); m.bed('sheet', edge(r, 9, 900, 12000, 10), -4); return m.deep('weight')


@sound(2, 3.4, -13.5, .9)
def tear(m):
    """The storm wall breaks, and the wind comes in."""
    r = m.r; q0 = N(.12); m.bed('tear', steepen(tint(noise(r, q0, .8), lambda q, s: haystack(q, 1500 + 9000 * s, 1, .6)), 30) * (T(q0) / .12) ** 1.5, -4); b = .12; m.hit('break', bounce(r, blast(14, .2, 1.1), (.004, .011, .027)), 6, b); m.hit('weight', lo(blast(52, .7, .8, .003), 95, 1), 6, b); m.bed('break', edge(r, 50, 400, 12000, 20), 5, b); d = N(3.0); t = T(d)
    m.bed('wind', steepen(tint(noise(r, d, .95), lambda q, s: haystack(q, 220 + 900 * np.exp(-((s - .4) / .5) ** 2), 1.1, .6)) * np.exp(.5 * slow(r, d, 2.6) + .3 * slow(r, d, 8)), 14) * np.minimum(1, t / .05) * np.exp(-np.maximum(0, t - .4) / .6), 3, b + .02); return m.deep('weight')


@sound(4, 2.2, -14.5, .5)
def roof(m):
    """A beam bites the own hull: a blow, then what it tears off rains on the metal roof."""
    r = m.r; m.hit('blow', cabin(r, bounce(r, blast(7, .1, 1.2), (.003, .008, .017), 4200), .4), 1); m.hit('weight', lo(blast(30, .5, .9, .003), 120, 1), 2); m.hit('steel', cabin(r, struck(r, slab(r, .8, .9), 2.5), .5), -4, .003); shower(m, 1.7, lambda t: float(np.interp(t, (0, .10, .45, 1.1, 1.7), (260, 420, 220, 60, 4))), .02, 0, 1.0, 'roof', 2.2, 0); m.far(-17, .8, wait=.01, top=1500, end=260, lumps=2); return m.deep('weight')


@sound(3, 2.4, -14, .7)
def piece(m):
    """A part of a ship goes: three blasts, each louder."""
    r = m.r; t = .0
    for i in range(3): pop(m, .8 + .5 * i, -7 + 3.5 * i, t, r.uniform(-.4, .4)); t += r.uniform(.09, .16)
    m.bed('steel', groan(r, 1.2, ((0, 90), (1.2, 34)), .1, None, 1.6), -9, t); m.far(-11, 2, wait=.06, top=1600, end=200); return m.deep('weight')


@sound(3, 8.0, -12, 1.6)
def death(m):
    """Pops, each louder and sooner. The break. Thunder rolls. The times are those of the picture (lock-stage.js, dies): six blasts, the break after .62 s, then small ones out of both halves."""
    r = m.r; b = .62
    for i in range(6): pop(m, .9 + .3 * i, -13 + 2.2 * i, b * (1 - (1 - i / 6) ** 1.7), r.uniform(-.6, .6))
    m.stems = {s: x * (np.arange(m.n) < N(b)) for s, x in m.stems.items()}; m.duck(list(m.stems), b - .05, 22, .3, .01, .05)
    for i in range(7): pop(m, r.uniform(.8, 1.3), -11 - 1.2 * i, b + .5 + i * .55 + r.uniform(0, .3), r.uniform(-.7, .7))
    m.hit('break', blast(.8, .03), 1, b); m.hit('break', bounce(r, blast(13, .2, 1.1), (.004, .011, .024, .05), 5000, -3), 2, b); m.hit('weight', lo(blast(62, .9, .8, .003), 100, 1), 4, b); m.hit('weight', lo(blast(48, .8, .9, .008), 90, 1), -1, b + .23); m.bed('fire', edge(r, 60, 500, 14000, 22), 5, b); m.bed('fire', fire(r, 3.0, .6, 1700, 95, 24), 7, b)
    m.bed('thunder', thunder(r, 6.4, 420, 3600, 3400, .5, (4, 42), .6, 1.4), 7, b + .22); m.far(-12, 3.6, wait=.2, top=900, end=120, swell=.8); return m.deep('weight', 'thunder')


# ---------------------------------------------------------------- the own ship moves
@sound(3, 1.3, -16, .5)
def boost(m):
    """A short hard push of the side engines."""
    r = m.r; n = N(1.2); t = T(n); m.hit('light', ignite(r, 1.3), 1); m.hit('weight', lo(blast(26, .35, 1.0, .003), 120, 1), 1); m.bed('jet', steepen(tint(noise(r, n, .7), lambda q, s: haystack(q, 180 + 520 * np.exp(-s / .15), 1.2, .8)) * np.exp(.35 * slow(r, n, 14)), 20) * np.minimum(1, t / .012) * np.exp(-np.maximum(0, t - .22) / .17), 5); m.bed('frame', groan(r, .9, ((0, 44), (.9, 29)), .06), -9, .06); return m.deep('weight', 'jet')


@sound(2, 3.6, -14, 1.0)
def burn(m):
    """The emergency burn: every engine, and the frame complains."""
    r = m.r; n = N(3.4); t = T(n); m.hit('light', ignite(r, 2), 2); m.hit('weight', lo(blast(48, .7, .9, .004), 95, 1), 3); m.bed('jet', steepen(tint(noise(r, n, .7), lambda q, s: haystack(q, 90 + 420 * np.exp(-s / .5), 1.2, .8)) * np.exp(.35 * slow(r, n, 9) + .2 * slow(r, n, 23)), 24) * np.minimum(1, t / .03) * np.exp(-np.maximum(0, t - 1.0) / .55), 6); m.bed('frame', groan(r, 2.6, ((0, 32), (.8, 74), (2.6, 24)), .08), -2, .1); return m.deep('weight', 'jet', 'frame')


# ---------------------------------------------------------------- signs. Few tones, all of steel and air, so that they belong to the ship
def plate(m, tones, ring, g=0.0, at=0.0, soft=.25):
    n = N(ring * 1.6); t = T(n); x = sum(a * np.sin(2 * np.pi * f * (1 + .0006 * slow(m.r, n, 5)) * t + i) * np.exp(-t / (ring * .22 * (tones[0][0] / f) ** .5)) for i, (f, a) in enumerate(tones)); m.hit('plate', x * np.minimum(1, t / .0008), g, at); k = N(.01); m.hit('click', hi(m.r.standard_normal(k), 1800, 1) * np.exp(-T(k) / .0016), g - 20 * np.log10(1 / soft), at); return m


@sound(1, .12, -22, .03)
def tick(m): return plate(m, ((1650, 1), (2710, .5)), .09, soft=.8)


@sound(1, .16, -20, .04)
def tock(m): plate(m, ((1240, 1), (2050, .5)), .1, soft=.9); return plate(m, ((1860, 1), (3090, .4)), .1, 0, .035, .6)


@sound(1, .9, -18, .3)
def solved(m):
    """The guns went at the perfect moment: two notes of a steel bar."""
    plate(m, ((523.3, 1), (523.3 * 2.756, .35), (523.3 * 5.4, .12)), .8); return plate(m, ((784, 1), (784 * 2.756, .3), (784 * 5.4, .1)), .8, 0, .075)


@sound(1, .5, -18, .1)
def dry(m):
    """The trigger, and nothing."""
    m.hit('bolt', struck(m.r, Panel(m.r, .5, .3, .012, .09, 120, 5000, 0, 170), 1.2), 0); m.hit('bolt', struck(m.r, Panel(m.r, .4, .3, .012, .07, 120, 5000, 0, 150), 1.6), -4, .07); return m


@sound(1, 1.0, -18, .02)
def flare(m):
    """An enemy is about to fire: a charge that climbs for .85 s and then stands."""
    r = m.r; n = N(1.0); t = T(n); u = np.minimum(1, t / .85); f = 170 * 5.2 ** u ** 1.3 * (1 + .006 * slow(r, n, 30)); ph = 2 * np.pi * np.cumsum(f) / SR; m.bed('charge', st(sum(np.sin(q * ph + q * q) / q ** 1.1 for q in range(1, 9))) * (.1 + .9 * u ** 1.6) * (1 + .35 * u * np.sign(np.sin(2 * np.pi * np.cumsum(14 + 46 * u ** 2) / SR))), 0); m.bed('fry', flutter(r, noise(r, n, .8), BANDS[1:6], (30, 200), .5) * u ** 3, -5); return m


@sound(1, 1.1, -17, .3)
def opens(m):
    """A chain opens: the air is drawn in, and a bar of steel answers."""
    r = m.r; n = N(.42); u = T(n) / .42; m.bed('in', tint(noise(r, n, .8), lambda q, s: haystack(q, 200 * 14 ** (s / .42), 1.2, 1)) * u ** 2.4, -2); plate(m, ((392, 1), (392 * 2.756, .4), (587.3, .6)), .9, 0, .42); m.hit('weight', lo(blast(30, .4, 1.0, .003), 120, 1), 0, .42); return m.deep('weight')


@sound(1, .62, -17, .15)
def lock(m):
    """One lock of a chain. The page plays it higher and shorter each time."""
    plate(m, ((587.3, 1), (587.3 * 2.0, .3), (587.3 * 2.756, .4), (587.3 * 5.4, .15)), .55, 0, 0, .7); m.hit('bolt', struck(m.r, Panel(m.r, .6, .3, .014, .1, 160, 7000, .05, 190), .7), -4); return m


@sound(1, .5, -19, .12)
def slip(m): m.hit('bolt', struck(m.r, Panel(m.r, .8, .5, .012, .12, 90, 2400, -.2, 90), 3), 0); n = N(.35); ph = 2 * np.pi * np.cumsum(190 * np.exp(-T(n) / .22)) / SR; m.bed('down', st(np.sin(ph) + .5 * np.sin(2 * ph) + .3 * np.sin(3 * ph)) * np.exp(-T(n) / .1), -2, .02); return m


@sound(1, 1.3, -16, .3)
def slows(m):
    """Time gets thick."""
    r = m.r; n = N(1.2); t = T(n); f = 190 * np.exp(-t / .28) + 27; ph = 2 * np.pi * np.cumsum(f) / SR; m.bed('down', st(sum(np.sin(q * ph) / q ** 1.2 for q in range(1, 8))) * np.exp(-t / .5) * np.minimum(1, t / .01), 0); m.bed('air', tint(noise(r, n, .9), lambda q, s: haystack(q, 2600 * np.exp(-s / .2) + 120, 1.2, .8)) * np.exp(-t / .3), -4); return m.deep('down')


@sound(1, .5, -15, .1)
def snap(m):
    """And comes back."""
    r = m.r; n = N(.16); u = T(n) / .16; m.bed('in', tint(noise(r, n, .9), lambda q, s: haystack(q, 260 * 22 ** (s / .16), 1.1, .9)) * u ** 2.2, -2); m.hit('crack', bounce(r, blast(.6, .02), (.0014, .004), 9000), 0, .16); m.hit('weight', lo(blast(18, .25, 1.1, .002), 170, 1), 0, .16); return m.deep('weight')


def make(name, take):
    fn, _, dur, goal, fade = SOUNDS[name]; m = Mix(f'game.{name}', dur + .3, take); m.dur, m.take, m.ready = dur, take, None; fn(m); x = (m.out() if m.ready is None else m.ready)[:, :N(dur)]
    if fade: q = min(N(fade), x.shape[1]); x[:, -q:] *= np.cos(np.linspace(0, np.pi / 2, q)) ** 2
    x = x / np.abs(x).max(); y, down = tame(x, goal, -1.5)
    while down > 6 and goal > -26: goal -= 1.5; y, down = tame(x, goal, -1.5)  # a blow keeps its punch
    return y, down


def job(a):
    name, take, out = a; x, down = make(name, take); write(x, Path(out) / f'{name}-{take + 1}.mp3', 160); return name, take, x.shape[1] / SR, down, loud(x)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0]); ap.add_argument('--out', required=True); ap.add_argument('--only', default=''); ap.add_argument('--jobs', type=int, default=4); a = ap.parse_args(); Path(a.out).mkdir(parents=True, exist_ok=True); only = [o for o in a.only.split(',') if o]
    if set(only) - set(SOUNDS): ap.error(f'no such sound: {set(only) - set(SOUNDS)}')
    new = {}
    with ProcessPoolExecutor(a.jobs) as ex:
        for name, take, sec, down, lufs in ex.map(job, [(n, k, a.out) for n in SOUNDS if not only or n in only for k in range(SOUNDS[n][1])]): new[name] = [*new.get(name, []), round(float(lufs), 1)]; print(f'{name}-{take + 1:<3}{sec:5.2f} s, highest peak {down:4.1f} dB down, {lufs:5.1f} LUFS')
    book = Path(a.out) / 'sounds.json'; old = json.loads(book.read_text()) if book.exists() else {}; book.write_text(json.dumps(dict(sorted((old | new).items())), indent=1) + '\n')


if __name__ == '__main__':
    main()
