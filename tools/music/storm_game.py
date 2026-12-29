#!/usr/bin/env python3
"""The storm sounds cut for a game: short, close and dry, several takes of each, so that the page can put a fight together from them (previews/westerlund/lock-ears.js).

  python3 tools/music/storm_game.py --out DIR [--only rip,slug] [--jobs 4]      DIR/<name>-<take>.mp3 (48 kHz, 160 kbps)

The weapons are those of their makers (storm_arms.py): exu for the Extrasolar Union, cng for The Congress, each in the size of the gun. The other makers have a sound for each kind of
weapon and each size, `<weapon>-<maker>-<S|M|L>`. The rest is the sound board (westerlund_storm.py), all three versions of each moment ("use all of it", the Maintainer, 2026-12-28). A burst is not one sound: `gun-…` runs as long as the trigger is held, and `roll-…` is the echo after it. DIR/sounds.json says how loud each file is (loudest 400 ms,
LUFS) and, under `lead`, how many seconds a maker needs before the shot; how loud a thing is in the fight stands in the page.
"""
import argparse
import json
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from scipy.signal import fftconvolve
from storm_kit import C, N, SR, T, Panel, blast, bounce, bp, bump, contact, curve, db, disperse, flutter, groan, haystack, hi, hits, lo, noise, nwave, place, rocket, skew, slow, spit, st, steepen, thunder, tint
import storm_fall as F
import storm_hull as H
from storm_arms import CATS, FACTIONS, MAKE, Arm
from westerlund_storm import BANDS, Mix, burst, cabin, chop, edge, fire, ignite, kweight, load as decode, loud, scream, shell, shower, slab, stop, struck, tame, when, whine, write

SOUNDS = {}
LEAD = {}


def sound(takes, dur, goal=-15.0, fade=.12):
    def keep(fn): SOUNDS[fn.__name__.replace('_', '-')] = (fn, takes, dur, goal, fade); return fn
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
arm('missile-exu', 6, 2.4, -15, .6, 'missiles', 'exu', 'M', count=1)
arm('beam-exu', 4, 1.5, -15, .4, 'beam', 'exu', 'M', beam=(.66, .58))
arm('great-exu', 3, 2.6, -14, .7, 'beam', 'exu', 'L', beam=(.74, .62), room=(3.4, -8))
arm('beam-cng', 4, .75, -15, .02, 'beam', 'cng', 'S', beam=(.56, .46))
arm('heavy-cng', 4, .85, -14.5, .02, 'beam', 'cng', 'M', beam=(.62, .50))
# all other makers, all sizes: one shot, or one short burst, as an event of the fight asks for it. They wait until such a ship is in a fight
CUTS = {'gun': dict(S=(1.5, dict(long=.55)), M=(2.0, dict(long=.8)), L=(2.8, dict(long=1.1))), 'rail': dict(S=(1.4, {}), M=(2.0, {}), L=(3.4, {})), 'missiles': dict(S=(1.4, dict(count=1)), M=(2.0, dict(count=1)), L=(2.8, dict(count=1))), 'beam': dict(S=(1.0, dict(beam=(.52, .40))), M=(1.4, dict(beam=(.66, .54))), L=(2.4, dict(beam=(.90, .72))))}
DONE = {('beam', 'exu', 'M'), ('beam', 'exu', 'L'), ('beam', 'cng', 'S'), ('beam', 'cng', 'M'), ('rail', 'exu', 'M'), ('rail', 'exu', 'L'), ('missiles', 'exu', 'M')}  # they have their own names above
FIRST = {'gun': {'jsn': .32, 'nmb': .42, 'xft': .5}, 'rail': {'jsn': .34, 'spc': .55, 'nmb': .55, 'xft': .6, 'uic': .18, 'gfd': .15, 'asi': .02}, 'missiles': {'jsn': .32, 'nmb': .5, 'xft': .5}, 'beam': {'jsn': .32, 'nmb': .45, 'xft': .5}}
PACE = {'spc': dict(pace=.72), 'nmb': dict(warp=.62), 'uic': dict(pace=1.4), 'xft': dict(pace=.8), 'std': dict(pace=.9), 'exu': dict(pace=.62), 'cng': dict(pace=1.15)}  # a burst has the rhythm of its maker
for _c in CATS:
    for _w in FACTIONS:
        for _s, (_d, _cut) in CUTS[_c].items():
            if (_c, _w, _s) in DONE: continue
            lead = FIRST[_c].get(_w, .11 if _c == 'rail' else 0) + (.3 * {'S': .5, 'M': 1, 'L': 2.1}[_s] if (_c, _w) == ('rail', 'nmb') else 0); arm(f'{_c}-{_w}-{_s}', 2, round(_d + lead, 2), {'S': -15.5, 'M': -14.5, 'L': -13.5}[_s], min(.6, _d * .3), _c, _w, _s, **_cut, **(PACE.get(_w, {}) if _c == 'gun' else {})); LEAD[f'{_c}-{_w}-{_s}'] = round(lead, 2)


# ---------------------------------------------------------------- the light guns: beside the barrels (A), down range (B: the rip, and the growl that comes later), the hull that howls (C). As long as the trigger is held
LONG = 2.9
PITCH = ((0, .66), (.30, 1.08), (1.1, 1.24), (LONG, 1.12))


@sound(2, 2.6, -14, .02)
def gun_a(m):
    r = m.r; t = when(LONG, r=r); n = m.n; m.hit('rounds', burst(r, LONG, t, [shell(r) for _ in range(16)]), 2); m.hit('weight', lo(burst(r, LONG, t, [blast(13 * r.uniform(.9, 1.1), .05, 1.6, .002) for _ in range(8)], .38), 160, 1), -8)
    m.bed('scream', scream(r, n, t, PITCH, 22, .0055, .2) * curve(n, (0, .45), (.4, 1), (1.0, 1.25), (n / SR, 1.1)), 1.5); m.bed('whine', whine(r, n, t, ((412, .5), (618, .8), (927, 1), (1390, .6), (2310, .25))), -17); m.bed('floor', lo(noise(r, n, .6), 58, 3) * curve(n, (0, .4), (.3, 1), (n / SR, 1)), -5); return m.deep('weight', 'floor')


@sound(2, 2.6, -15, .02)
def gun_b(m):
    """Down range: the sky rips."""
    r = m.r; t = when(LONG, r=r); cracks = []
    for _ in range(16): y = np.zeros(N(.05)); w = nwave(r.uniform(.8, 1.15), .00005); y[:len(w)] = w; cracks.append(stop(bounce(r, y + .22 * bp(r.standard_normal(len(y)), 1200, 13000, 1) * np.exp(-T(len(y)) / .006), (.0016, .0041, .0083, .015), 8500, -4)[:, :N(.05)], .02))
    m.hit('cracks', burst(r, LONG, t, cracks, .3), 0); m.bed('rip', scream(r, m.n, t, ((0, 1.7), (LONG, 1.3)), 30, .005, .3, .6), 0); return m


@sound(2, 2.6, -15, .02)
def growl(m):
    """And the growl. The page starts it later, and ends it later."""
    r = m.r; t = when(LONG, r=r); g = burst(r, LONG + .1, t, [shell(r, 3.2, 10, 5, (.004, .009, .017), 1.0, .5, 5200) for _ in range(16)], .3); air = np.exp(.3 * slow(r, g.shape[1], 5) + .18 * slow(r, g.shape[1], 14)); g = tint(g, lambda q, s: (1 + .7 * bump(q, 210, .7) + bump(q, 620, .6)) / np.sqrt(1 + (q / 2600) ** 3)); m.hit('growl', g * air, 1); m.bed('weight', lo(noise(r, m.n, .6), 62, 3) * curve(m.n, (0, .3), (.2, 1), (3, 1)), -2); return m.deep('weight', 'growl')


@sound(2, 2.6, -14, .02)
def gun_c(m):
    r = m.r; t = when(LONG, r=r); x = burst(r, LONG, t, [shell(r, 1.6, 7.5, 2.6, (.0006, .0015, .003), 1.0, .7, 7000) for _ in range(16)], .22); k = x.shape[1]; g = np.array(PITCH); howl = tint(x + .10 * noise(r, k, .5) * chop(k, t, .012, .5), lambda q, s: sum(a * bump(q, f * np.interp(s, g[:, 0], g[:, 1]), w) for f, a, w in ((190, 1.0, .28), (430, 1.5, .17), (980, 1.9, .15), (2150, 1.7, .15), (3500, .8, .2))), 1024); m.bed('howl', steepen(howl, 16) * np.exp(.22 * slow(r, k, 6)), 4); m.hit('rounds', x, -4)
    y = np.zeros(k); y[(t * SR).astype(int).clip(0, k - 1)] = np.exp(.2 * r.standard_normal(len(t))); frame = Panel(r, 6, 3.4, .024, .55, 300, 3800, -.2, 30); m.bed('frame', np.stack([fftconvolve(np.convolve(y, contact(1.4)), frame.struck()) for _ in range(2)]), -5); m.hit('weight', lo(burst(r, LONG, t[::2], [blast(17, .07, 1.4, .002)], .2), 130, 2), -2); return m.deep('weight', 'frame')


# ---------------------------------------------------------------- the great railgun. Each version has its own way to load (creep, load, breath); the page cuts that off when the gun speaks
@sound(1, 1.5, -21, .004)
def creep(m):
    """Lightning feels its way."""
    r = m.r; p = np.zeros((2, N(1.5)))
    for i in np.sort((r.random(420) ** .30 * (N(1.5) - 200)).astype(int)): place(p, nwave(r.uniform(.06, .3), .00002), i, (.12 + (i / N(1.5)) ** 2) * np.exp(.6 * r.standard_normal()), r.uniform(-.8, .8))
    n = N(1.5); u = T(n) / 1.5; m.hit('snap', p, -2); m.bed('fry', flutter(r, noise(r, n, .8), BANDS[1:6], (30, 200), .5) * u ** 3, -8); m.bed('air', lo(noise(r, n, .5), 90, 3) * u ** 2.5, -5); m.stems = {k: lo(v, 1900, 2) for k, v in m.stems.items()}; return m


@sound(1, 1.5, -20, .004)
def load(m):
    """The keel takes the load."""
    r = m.r; n = N(1.5); u = T(n) / 1.5; ph = 2 * np.pi * np.cumsum(38 + 44 * u ** 2) / SR; x = sum(np.sin(k * ph + k) / k ** .7 for k in range(1, 9)) * (1 + .12 * slow(r, n, 30)); m.bed('load', st(x) * (.08 + .92 * u ** 2.6), 0); m.bed('load', groan(r, 1.5, ((0, 24), (1.5, 74)), .04) * (.1 + .9 * u ** 2), -1); m.bed('load', tint(noise(r, n, .8), lambda q, s: bump(q, 300 * 6 ** (s / 1.5), .5)) * u ** 3, -4); return m.deep('load')


@sound(2, 4.0, -13, 1.0)
def lance_a(m):
    """Lightning: a snap, a sheet, thunder down the barrel."""
    r = m.r; m.hit('snap', bounce(r, blast(.35, .01), (.0013, .003, .0062, .011), 9000, -3), 0); m.hit('blast', blast(11, .12, 1.3), 0); m.hit('weight', lo(blast(30, .4, 1.0, .003), 120, 1), 1)
    for d, g in ((0, 0), (.041, -4), (.094, -5.5), (.17, -9)): m.bed('sheet', edge(r, 34, 500, 14000, 14), g + 1, d); m.hit('blast', bounce(r, blast(5, .05), (.002, .006)), g - 5, d)
    m.bed('thunder', thunder(r, 3.9, 90, 1500, 2400, .8, (2.5, 24)), 5, .03); m.bed('fire', fire(r, 1.8, .32, 2200, 160), -2); m.far(-15, 3, wait=.1, top=1500, end=160, swell=.7); return m.deep('weight', 'thunder')


@sound(2, 4.0, -13, 1.0)
def lance_b(m):
    """The keel: it slams, and the whole ship rings."""
    r = m.r; m.hit('blast', blast(8, .1, 1.5), 0); m.hit('blast', bounce(r, blast(1.2, .02), (.0009, .0023, .005), 7000), -2); m.hit('weight', lo(blast(38, .5, .9, .004), 100, 1), 2); k = slab(r, 1, 1.7); m.hit('ship', struck(r, k, .8), 0, .002); m.hit('ship', struck(r, slab(r, 1.5, 2.3), 5), -3, .004); m.hit('ship', hi(struck(r, Panel(r, 3.4, 1.7, .016, .9, 320, 8000, 0, 180), .4), 180, 1), -5, .001)
    d = N(.5); m.bed('barrel', steepen(tint(noise(r, d, .5), lambda q, s: bump(q, 700 + 3600 * np.exp(-s / .06), .5)), 18) * np.exp(-T(d) / .11), 4); m.hit('recoil', lo(blast(26, .4, 1.1, .006), 140, 1), -5, .21); m.hit('recoil', struck(r, k, 7), -7, .21); m.bed('settle', groan(r, 2.6, ((0, 58), (.6, 37), (2.6, 21)), .04) * np.exp(-T(N(2.6)) / 1.0), -11, .4); m.far(-15, 2.4, wait=.05, top=1300, end=150); return m.deep('weight', 'recoil', 'ship')


@sound(3, 4.0, -13, 1.0)
def lance(m):
    r = m.r; m.hit('shock', blast(.5, .02), -1); m.hit('shock', blast(7, .1, 1.2), 0); m.hit('weight', lo(blast(55, .7, .8, .003), 95, 1), 2); m.hit('weight', lo(blast(42, .6, .9, .01), 90, 1), -5, .16); m.bed('sheet', edge(r, 26, 700, 15000, 20), 1); m.bed('sheet', edge(r, 34, 500, 9000, 16), -5, .06)
    w = N(3.6); m.bed('wave', steepen(tint(noise(r, w, .8), lambda q, s: haystack(q, 75, 1.4, 1.0)) * np.exp(.5 * slow(r, w, 3) + .3 * slow(r, w, 9)), 10) * np.minimum(1, T(w) / .05) * np.exp(-T(w) / .95), 4, .05); m.hit('ship', struck(r, slab(r, 1.2, 1.7), 2), -6, .003)
    a = N(2.6); m.bed('air', tint(noise(r, a, .9), lambda q, s: haystack(q, 260 + 900 * np.minimum(1, s / 1.2), 1.4, .9)) * np.sin(np.pi * T(a) / 2.6) ** 2, -13, .4); return m.deep('weight', 'wave')


@sound(1, 1.5, -20, .004)
def breath(m):
    """All sound is sucked out. The page cuts it off when the guns speak."""
    r = m.r; n = N(1.5); u = T(n) / 1.5; m.bed('breath', tint(noise(r, n, .8), lambda q, s: haystack(q, 110 * 14 ** (s / 1.5) ** 1.3, 1.2, 1.0)) * (.05 + .95 * u ** 2.2), 0); m.bed('hull', groan(r, 1.5, ((0, 30), (1.5, 90)), .02) * u ** 2.4, -8); return m.deep('hull')


# ---------------------------------------------------------------- one missile: hot (A), cold (B: gas throws it out, it hangs, then it lights), a howler (C)
def missile(m, t=0.0, cry=False):
    r = m.r; side = r.uniform(.3, .7) * r.choice((-1, 1)); m.hit('light', ignite(r, r.uniform(.9, 1.25)), 3, t, side * .5); m.bed('light', edge(r, 13, 700, 12000, 14), 1, t, side * .5); m.hit('weight', lo(blast(24, .3, 1.0, .003), 120, 1), 1, t); x = rocket(r, 2.2, r.uniform(28, 42), r.uniform(3, 6), side, r.uniform(120, 210), 20 if cry else 30); m.bed('motor', x, 4 if not cry else -2, t + .012)
    if cry:
        n = x.shape[1]; te = T(n + N(.4)); way = np.sqrt(25 + (.5 * 28 * 9.81 * te ** 2) ** 2) - 5; f = r.choice((500, 560, 610, 690)) * r.uniform(.96, 1.04) * (1 + .22 * np.minimum(1, te / .25)) * (1 + .035 * slow(r, len(te), 60) + .03 * slow(r, len(te), 9)); ph = np.cumsum(f) / SR; c = (2 * (ph % 1) - 1) + .6 * (2 * ((ph * 1.51) % 1) - 1); c = steepen(bp(c * (1 + .4 * slow(r, len(te), 130)) + .7 * r.standard_normal(len(te)), 380, 5200, 1), 9)
        at = te + way / C; y = lo(np.interp(T(n), at, c) * (5 / (np.interp(T(n), at, way) + 5)) ** .7, 4800, 1) * np.minimum(1, T(n) / .05) * np.minimum(1, (n / SR - T(n)) / .9); m.bed('cry', np.stack([y * np.sqrt(1 - side * .8), y * np.sqrt(1 + side * .8)]), 4, t + .02)
    m.far(-14, 1.4, wait=.06, top=2100, end=220); return m.deep('weight')


@sound(5, 2.4, -15, .6)
def missile_a(m): return missile(m)


@sound(5, 2.7, -15, .6)
def missile_b(m):
    r = m.r; m.hit('thump', lo(blast(15 * r.uniform(.9, 1.1), .2, 1.1, .002), 900, 1), 0); g = N(.32); m.bed('gas', tint(noise(r, g, .6), lambda q, s: haystack(q, 420 + 900 * np.exp(-s / .05), 1, .7)) * np.exp(-T(g) / .07) * np.minimum(1, T(g) / .004), -4); return missile(m, .30)


@sound(5, 2.4, -15, .6)
def missile_c(m): return missile(m, cry=True)


# ---------------------------------------------------------------- one shot of a beam: plasma cutter (A), waterjet (B), lance (C)
@sound(2, 1.5, -15, .4)
def beam_a(m):
    r = m.r; d, k = .70, .56; n = N(d); t = T(n); shut = np.minimum(1, (d - t) / .012); after = t > k; m.hit('strike', bounce(r, blast(.3, .01), (.0008, .002, .0045), 12000, -3), 0); m.bed('strike', edge(r, 14, 1500, 16000, 12), 2); m.hit('weight', lo(blast(16, .25, 1.2, .002), 160, 1), -2); x = hiss(r, n); x = np.where(after, .5 * (x + 1.2 * hi(x, 7000, 2)), x); m.bed('hiss', x * shut, 1); m.bed('spit', spit(r, d, lambda s: 95, (.5, 6), (1800, 14000), 1.0), 2)
    m.bed('back', steepen(tint(noise(r, n, .6), lambda q, s: haystack(q, 700, 1.3, 1.1)) * np.exp(.55 * slow(r, n, 24)), 14) * shut, -6); m.bed('floor', lo(noise(r, n, .6), 85, 3) * shut, -4); m.hit('pop', bounce(r, blast(4, .06), (.002, .005)), 0, k); m.hit('weight', lo(blast(22, .3, 1.1, .003), 130, 1), 0, k); m.far(-14, 1.3, wait=.03, top=3000, end=400); return m.deep('floor', 'weight')


@sound(2, 1.7, -15, .4)
def beam_b(m):
    r = m.r; d, k = .70, .56; n = N(d); t = T(n); shut = np.minimum(1, (d - t) / .012); after = t > k; x = steepen(tint(noise(r, n, .75), lambda q, s: haystack(q, np.where(s < k, 3600, 5200), .75, .45)), 12); m.bed('jet', x * np.minimum(1, .35 + t / .03) * shut, 1); p = [Panel(r, 1.6, 1.1, .004, 1.1, 60, 5200, .1, 500) for _ in range(2)]; w = lo(noise(r, n, .6), 6000, 1) * (1 + .7 * slow(r, n, 28)); m.bed('plate', np.stack([fftconvolve(w[i], p[i].struck())[:n] for i in range(2)]) * np.where(after, np.exp(-(t - k) / .08), .25 + .75 * (t / k) ** 1.5), -4)
    m.bed('water', tint(noise(r, n, .7), lambda q, s: haystack(q, 230, 1.6, 1.2)) * np.exp(.8 * slow(r, n, 13)) * shut, -3); m.bed('floor', lo(noise(r, n, .5), 80, 3) * shut, -3); m.hit('weight', lo(blast(20, .3, 1.1, .004), 150, 1), -2); m.hit('weight', lo(blast(26, .4, 1.0, .003), 120, 1), 1, k); m.hit('give', bounce(r, blast(6, .08), (.003, .007)), 0, k); m.hit('give', struck(r, Panel(r, 2, 1.3, .008, .8, 220, 4500, -.1, 60), 1), -5, k); m.far(-14, 1.5, wait=.04, top=2600, end=300); return m.deep('floor', 'weight')


@sound(2, 2.4, -14.5, .7)
def beam_c(m):
    r = m.r; d, k = .74, .60; n = N(d); t = T(n); shut = np.minimum(1, (d - t) / .012); m.bed('furnace', steepen(skew(tint(noise(r, n, .6), lambda q, s: haystack(q, 85, 1.5, .85)) * np.exp(.35 * slow(r, n, 5) + .3 * slow(r, n, 17)), .4), 26) * np.minimum(1, .4 + t / .15) * shut, 2); m.bed('hiss', flutter(r, noise(r, n, .8), BANDS[2:7], (15, 90), .35) * shut, 1); m.bed('weight', lo(noise(r, n, .5), 60, 3) * shut, 0); m.hit('strike', bounce(r, blast(9, .1, 1.3), (.003, .008, .02)), 0); m.hit('blow', lo(blast(34, .5, .9, .003), 110, 1), 1); m.bed('strike', edge(r, 30, 800, 14000, 14), -1)
    m.hit('part', bounce(r, blast(12, .15, 1.2), (.004, .011, .026)), 1, k); m.hit('blow', lo(blast(44, .6, .9, .003), 100, 1), 2, k); m.hit('part', struck(r, slab(r, .8, 1.2), 1.8), -3, k + .005); m.bed('steel', groan(r, 1.4, ((0, 88), (.4, 44), (1.4, 24)), .08), -5, k + .1); m.far(-14, 1.8, wait=.08, top=1700, end=180, swell=.6); return m.deep('weight', 'blow', 'furnace')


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


@sound(3, 1.4, -16, .4)
def ice(m):
    """The lake of ice: a hit runs through the shield as cracks."""
    r = m.r; u = r.uniform(.3, .7); m.hit('hits', bounce(r, lo(blast(5 + 5 * u, .1, 1.2), 2600 + 2500 * u, 1), (.003, .009, .021)), -1); m.hit('weight', lo(blast(20 + 14 * u, .35, 1.0, .003), 110, 1), 0)
    for j in range(5): c = disperse(np.pad(edge(r, 1.2, 300, 14000, 4)[0], (0, 200)), np.exp(r.uniform(np.log(5), np.log(26))), 1500); m.hit('ice', hi(c, 260, 1), -1.4 * j, j * r.uniform(.004, .05), r.uniform(-.6, .6))
    m.bed('creak', groan(r, .5, ((0, 45), (.5, 90)), .2, Panel(r, 9, 6, .06, .7, 240, 5000, 0, 40), 2), -8, .03); return m.deep('weight')


@sound(2, 3.4, -13.5, .9)
def ice_breaks(m):
    r = m.r; b = .12; m.bed('ice', spit(r, b, lambda s: 200 + 9000 * s, (.3, 2.5), (900, 12000), .8, .9, 20), -4); m.hit('break', bounce(r, blast(.6, .02), (.001, .0024, .005, .009), 10000), 5, b); m.hit('break', blast(11, .12, 1.3), 5, b); m.bed('break', edge(r, 40, 500, 15000, 18), 6, b); m.hit('weight', lo(blast(44, .6, .9, .003), 100, 1), 7, b)
    for j in range(24): m.hit('shards', hi(disperse(edge(r, 1.4, 300, 15000, 4), np.exp(r.uniform(np.log(3), np.log(40))), 1500), 240, 1), -2 - .35 * j + r.normal(0, 2), b + .9 * (j / 24) ** 1.6, r.uniform(-1, 1))
    m.bed('fall', thunder(r, 3.0, 160, 1300, 2000, .5, (2, 18)), 5, b + .04); m.bed('fall', fire(r, 1.4, .35, 3000, 200), 2, b); return m.deep('weight')


@sound(3, 1.2, -16, .3)
def field(m):
    """The overloaded field: the hum jumps, arcs. The page plays it higher when less of the shield is left."""
    r = m.r; a = .30; p = np.zeros((2, N(a))); s = 0.0; n = N(1.1); t = T(n)
    while s < a - .004: place(p, edge(r, .8, 700, 15000, 5), N(s), np.exp(.5 * r.standard_normal()) * (1 - s / a) ** .5, r.uniform(-.6, .6)); s += r.uniform(.0035, .010)
    m.bed('arcs', p, 2, .004); m.hit('hits', bounce(r, lo(blast(8, .1, 1.2), 4000, 1), (.003, .009, .021)), 0); m.hit('weight', lo(blast(28, .35, 1.0, .003), 110, 1), 0); f = 64 * (1 + .30 * np.exp(-t / .09)) * (1 + .003 * slow(r, n, 13)); ph = 2 * np.pi * np.cumsum(f) / SR; m.bed('hum', st(sum(np.sin(q * ph + q * q) / q ** .8 for q in range(1, 25))) * (1 + .3 * slow(r, n, 50)) * np.exp(-t / .30) * np.minimum(1, t / .004), -2); return m.deep('weight')


@sound(2, 3.0, -13.5, .7)
def field_breaks(m):
    r = m.r; b = .12; n = N(b); u = T(n) / b; ph = 2 * np.pi * np.cumsum(96 + 60 * u) / SR; m.bed('hum', st(sum(np.sin(q * ph + q * q) / q ** .5 for q in range(1, 25))) * u, -2); m.hit('break', bounce(r, blast(.4, .015), (.0007, .0017, .004), 13000), 4, b); m.hit('break', blast(13, .14, 1.2), 6, b); m.hit('weight', lo(blast(50, .6, .9, .003), 95, 1), 7, b); m.bed('break', edge(r, 60, 500, 15000, 22), 7, b)
    d = N(2.3); t = T(d); ph = 2 * np.pi * np.cumsum(96 * np.exp(-t / .75) + 9) / SR; m.bed('hum', st(sum(np.sin(q * ph) / q for q in range(1, 14))) * np.exp(-t / .7), -7, b + .1); m.bed('arcs', spit(r, 1.2, lambda s: 70 * np.exp(-s / .25), (.4, 3), (1500, 14000), .8, .9), -5, b + .1); m.far(-14, 2, wait=.08, top=1900, end=190); return m.deep('weight')


@sound(3, 2.0, -14.5, .5)
def armour(m):
    """The own hull holds: heavy hail on a tank."""
    r = m.r; m.hit('blows', cabin(r, bounce(r, blast(9, .12, 1.3), (.003, .008, .017), 4200), .5), 2); m.hit('weight', lo(blast(34, .5, .9, .002), 130, 1), 3); make = lambda: Panel(r, r.uniform(1.8, 3.4), r.uniform(1.2, 2.2), r.uniform(.012, .022), r.uniform(.22, .42), 260, 7500, -.1, 45); x, log = hits(r, 1.1, lambda t: float(np.interp(t, (0, .1, .5, 1.1), (30, 34, 14, 2))), 9, 5, (.2, .55), (.35, 1.9), make); m.bed('plates', cabin(r, x, .5, -8), 2)
    for i, g, pan in log: q = min(1.7, g ** .6); m.hit('blows', lo(blast(4.2 * q, .06, 1.3), 4200, 1), -8 + 5 * np.log2(q + .3), i / SR, pan * .7); m.hit('weight', lo(blast(21 * q ** .5, .28, 1.0, .0015), 170, 1), -7 + 5 * np.log2(q + .3), i / SR, pan * .3)
    m.hit('steel', cabin(r, struck(r, slab(r, 1.0, 1.0), 4), .5), -3, .003); m.far(-14, 1.2, wait=.015, top=1100, end=170, lumps=3); return m.deep('weight')


@sound(3, 2.8, -14.5, .8)
def pierced(m):
    """It goes through the own hull, and the air screams out."""
    r = m.r; m.hit('blow', cabin(r, bounce(r, blast(6, .09, 1.3), (.003, .008, .017), 5200), .3), 0); m.hit('weight', lo(blast(28, .45, .9, .002), 140, 1), 2)
    for s, g in ((0, 0), (r.uniform(.07, .11), -3), (r.uniform(.17, .25), -5)):
        pan = r.uniform(-.8, .8); p = Panel(r, 1.2, .9, .003, .2, 260, 9000, .05, 90); m.hit('punch', cabin(r, struck(r, p, .3), .3), g - 4, s, pan); m.hit('punch', bounce(r, blast(1.8, .03, 1.4), (.002, .005, .009), 7000), g + 1, s, pan * .8); k = N(2.4); u = T(k); f = np.exp(r.uniform(np.log(1900), np.log(5000)))
        air = tint(r.standard_normal(k), lambda q, z, f=f: bump(q, f * (1 - .16 * np.minimum(1, z / 2)), .10) * 1.4 + .55 * haystack(q, f * 1.6, 1.3, .8), 1024) * np.exp(.22 * slow(r, k, 9)) * (.35 + 1.4 * np.exp(-u / .10)) * np.minimum(1, u / .003) * np.exp(-np.maximum(0, u - .5) / .7); m.bed('air', st(air), g - 9, s + .004, pan)
    shower(m, 1.0, lambda t: float(np.interp(t, (0, .1, .5, 1.0), (60, 110, 40, 2))), .02, 0, 1.0, 'roof', 9, -7); return m.deep('weight')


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


@sound(2, 8.0, -12, 1.6)
def keel(m):
    """Blasts walk along a large ship. Then the reactor. The same times as the picture: the break after .62 s."""
    r = m.r; b = .62; k = 8
    for i in range(k): u = i / (k - 1); g = -13 + 8 * u; pan = -.95 + 1.9 * u; t = .52 * (1 - (1 - i / k) ** 1.5); m.hit('blasts', bounce(r, blast(6 + 5 * u, .12, 1.2), (.003, .008, .019), 5600), g, t, pan); m.hit('blasts', blast(.7, .02), g - 4, t, pan); m.hit('weight', lo(blast(24 + 18 * u, .4, 1.0, .003), 120, 1), g, t, pan * .4); m.bed('fire', fire(r, .9, .13 + .1 * u, 1900, 160, 18), g, t, pan); m.hit('steel', struck(r, slab(r, r.uniform(.5, .9), .8), 2), g - 5, t + .004, pan)
    m.duck(list(m.stems), b - .05, 16, .4, .02, .05); m.hit('reactor', bounce(r, blast(1, .03), (.0012, .003, .007), 11000), 1, b); m.hit('reactor', blast(18, .25, 1.0), 2, b); m.hit('weight', lo(blast(75, 1.1, .8, .004), 85, 1), 4, b); m.bed('fire', edge(r, 90, 400, 15000, 26), 5, b); m.bed('fire', fire(r, 3.6, .8, 2400, 80, 28), 7, b); m.bed('steel', groan(r, 3.4, ((0, 44), (1.2, 27), (3.4, 18)), .05, slab(r, 1.4, 1.8)) * np.exp(-T(N(3.4)) / 1.5), -6, b + .7)
    m.bed('roll', thunder(r, 6.3, 260, 2600, 3300, .3, (6, 48), .5, 1.6), 6, b + .15); m.far(-12, 3.6, wait=.15, top=1100, end=130, swell=.7); return m.deep('weight', 'roll', 'steel')


@sound(2, 8.0, -12, 1.6)
def silence(m):
    """Its power dies. Nothing. Then one blow at .62 s, and its pieces rain on your hull."""
    r = m.r; b = .62; n = N(.42); ph = 2 * np.pi * np.cumsum(118 * np.exp(-T(n) / .2) + 12) / SR; m.bed('power', st(sum(np.sin(q * ph + q) / q for q in range(1, 12))) * np.exp(-T(n) / .16) * np.minimum(1, T(n) / .01) * np.minimum(1, (T(n)[-1] - T(n)) / .05), -11); m.hit('blow', blast(24, .35, 1.0), 2, b); m.hit('blow', bounce(r, blast(2, .04), (.004, .010, .022, .041), 7000, -3), 0, b); m.hit('weight', lo(blast(90, 1.3, .8, .004), 80, 1), 4, b); m.bed('fire', edge(r, 50, 400, 12000, 24), 2, b)
    w = N(3.4); m.bed('wave', steepen(tint(noise(r, w, .8), lambda q, s: haystack(q, 70, 1.5, 1)) * np.exp(.55 * slow(r, w, 3)), 14) * np.minimum(1, T(w) / .04) * np.exp(-T(w) / .8), 6, b + .04); shower(m, 4.4, lambda t: float(np.interp(t, (0, .3, 1.2, 2.4, 3.6, 4.4), (1, 10, 75, 90, 22, 1))), b + 1.25, 0, 1.5, 'pieces', 1.6, -5)
    for s, q in ((1.9, 1.2), (2.75, 1.0), (3.3, 1.5)): m.hit('wreck', struck(r, slab(r, .7, 1.1), 3), -8 + 2 * q, b + s, r.uniform(-.7, .7)); m.hit('weight', lo(blast(30 * q, .5, 1, .003), 110, 1), -6 + 2 * q, b + s)
    m.bed('thunder', thunder(r, 6.0, 900, 3300, 2600, .5, (8, 55), .6, 1.7), 3, b + .5); m.far(-15, 3.4, wait=.2, top=900, end=130, swell=.7); return m.deep('weight', 'wave')


# ---------------------------------------------------------------- the own ship moves
@sound(3, 1.3, -16, .5)
def boost(m):
    """A short hard push of the side engines."""
    r = m.r; n = N(1.2); t = T(n); m.hit('light', ignite(r, 1.3), 1); m.hit('weight', lo(blast(26, .35, 1.0, .003), 120, 1), 1); m.bed('jet', steepen(tint(noise(r, n, .7), lambda q, s: haystack(q, 180 + 520 * np.exp(-s / .15), 1.2, .8)) * np.exp(.35 * slow(r, n, 14)), 20) * np.minimum(1, t / .012) * np.exp(-np.maximum(0, t - .22) / .17), 5); m.bed('frame', groan(r, .9, ((0, 44), (.9, 29)), .06), -9, .06); return m.deep('weight', 'jet')


@sound(2, 3.6, -14, 1.0)
def burn(m):
    """The emergency burn: every engine, and the frame complains."""
    r = m.r; n = N(3.4); t = T(n); m.hit('light', ignite(r, 2), 2); m.hit('weight', lo(blast(48, .7, .9, .004), 95, 1), 3); m.bed('jet', steepen(tint(noise(r, n, .7), lambda q, s: haystack(q, 90 + 420 * np.exp(-s / .5), 1.2, .8)) * np.exp(.35 * slow(r, n, 9) + .2 * slow(r, n, 23)), 24) * np.minimum(1, t / .03) * np.exp(-np.maximum(0, t - 1.0) / .55), 6); m.bed('frame', groan(r, 2.6, ((0, 32), (.8, 74), (2.6, 24)), .08), -2, .1); return m.deep('weight', 'jet', 'frame')


# ---------------------------------------------------------------- signs. No notes: bolts, breeches and steel under load, so that they belong to the ship (the Maintainer, 2026-12-28: a high chord like a piano "is the only part sounding not thematically aligned")
def bolt(r, big=1.0, t60=.10, top=1300, ms=2.6):
    """One heavy part comes to its stop: thick steel, damped at once, dark. The middle carries it, so that a small speaker has it too."""
    x = struck(r, Panel(r, 1.1 * big, .6 * big, .05, t60, 90, 2 * top, -.2, 120), .6 * ms); n = x.shape[1]; g = np.exp(-T(n) / (.020 * big ** .5)); y = steepen(tint(noise(r, n, .4), lambda q, s: haystack(q, top * .55, 1.0, .7)), 10) * g; y = y / np.abs(y).max() * np.abs(x).max(); return hi(lo(x + .8 * y, 1.7 * top, 2), 110, 1)


@sound(3, .14, -23, .04)
def tick(m): m.hit('bolt', bolt(m.r, .55, .035, 1500, 1.4), 0); m.hit('weight', lo(blast(5, .05, 1.3), 500, 1), -9); return m


@sound(2, .22, -20, .06)
def tock(m):
    for a, g in ((0, 0), (.055, 2)): m.hit('bolt', bolt(m.r, .8, .05, 1300, 2), g, a); m.hit('weight', lo(blast(9, .08, 1.2), 320, 1), g - 8, a)
    return m


@sound(2, .8, -17, .25)
def solved(m):
    """The guns went at the perfect moment: a breech falls shut, and its weight sits."""
    r = m.r; m.hit('bolt', bolt(r, 1.0, .07), -2); m.hit('bolt', bolt(r, 1.7, .14, 1000, 4), 4, .075); m.hit('weight', lo(blast(24, .35, 1.0, .002), 150, 1), -2, .075); m.hit('blow', lo(blast(6, .08, 1.3), 1500, 1), 0, .075); return m.deep('weight')


@sound(1, .5, -18, .1)
def dry(m):
    """The trigger, and nothing."""
    m.hit('bolt', struck(m.r, Panel(m.r, .5, .3, .012, .09, 120, 5000, 0, 170), 1.2), 0); m.hit('bolt', struck(m.r, Panel(m.r, .4, .3, .012, .07, 120, 5000, 0, 150), 1.6), -4, .07); return m


@sound(1, 1.0, -18, .02)
def flare(m):
    """An enemy is about to fire: a charge that climbs for .85 s and then stands."""
    r = m.r; n = N(1.0); t = T(n); u = np.minimum(1, t / .85); f = 170 * 5.2 ** u ** 1.3 * (1 + .006 * slow(r, n, 30)); ph = 2 * np.pi * np.cumsum(f) / SR; m.bed('charge', st(sum(np.sin(q * ph + q * q) / q ** 1.1 for q in range(1, 9))) * (.1 + .9 * u ** 1.6) * (1 + .35 * u * np.sign(np.sin(2 * np.pi * np.cumsum(14 + 46 * u ** 2) / SR))), 0); m.bed('fry', flutter(r, noise(r, n, .8), BANDS[1:6], (30, 200), .5) * u ** 3, -5); return m


@sound(1, 1.2, -16, .3)
def opens(m):
    """A chain opens: the air is drawn in, two locking rings let go, and something heavy moves."""
    r = m.r; n = N(.42); u = T(n) / .42; m.bed('in', tint(noise(r, n, .8), lambda q, s: haystack(q, 200 * 9 ** (s / .42), 1.2, 1)) * u ** 2.4, -4); m.hit('bolt', bolt(r, 1.2, .09, 1200), 1, .34); m.hit('bolt', bolt(r, 2.0, .2, 900, 5), 5, .42); m.hit('weight', lo(blast(34, .5, .9, .003), 120, 1), 0, .42); m.bed('strain', groan(r, .7, ((0, 27), (.7, 46)), .05, slab(r, .8, .6)), -7, .46); return m.deep('weight', 'strain')


@sound(6, .85, -15, .2)
def lock(m):
    """One lock of a chain. Six takes, and each is a step: the breech slams with more mass, the pawl goes one tooth further and faster, and the frame under it is under more load. No take is higher."""
    r = m.r; k = m.take; u = k / 5; m.hit('slam', lo(bounce(r, blast(4 + 6 * u, .10 + .05 * u, 1.3), (.002, .005, .011), 3600), 3000, 1), 0); m.hit('slam', bolt(r, 1.2 + 1.1 * u, .16 + .10 * u, 1200 - 250 * u, 3 + 2 * u), 4); m.hit('weight', lo(blast(20 + 28 * u, .3 + .3 * u, 1.0, .002), 150 - 45 * u, 1), -6 + 6 * u)
    for i in range(1, k + 1): t = .10 + (i - 1) * (.085 - .009 * k); m.hit('pawl', bolt(r, .9 + .12 * i, .06, 1200, 2), -3 + .8 * i, t); m.hit('pawl', lo(blast(9, .07, 1.2), 420, 1), -9 + .8 * i, t)
    m.bed('strain', groan(r, .7, ((0, 26 + 3 * k), (.7, 34 + 5 * k)), .06, slab(r, .7, .5)) * np.minimum(1, T(N(.7)) / .03), -13 + 7 * u, .04); return m.deep('weight', 'strain')


@sound(1, 3.0, -21, 0)
def strain(m):
    """Steel under load, as long as a chain lasts. No beginning and no end: the page repeats it and leans on it with each lock."""
    r = m.r; n = m.n; m.bed('strain', steepen(tint(noise(r, n, .7), lambda q, s: haystack(q, 62, 1.3, .8) + .6 * bump(q, 118, .22) + .35 * bump(q, 214, .18)) * np.exp(.45 * slow(r, n, 7) + .25 * slow(r, n, 21)), 12)); return m.deep('strain')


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


# ---------------------------------------------------------------- no rifle: what cracks like one is heard through the ship (storm_hull.py). name: (maker of the metal, size of the gun, how)
BEAM = dict(crack=-20, blow=-2, ring=-5, back=-16, least=.50)  # a beam has one blow, at its start
HISS = BEAM | dict(crack=-10, blow=-6, ring=-9, knocks=-8, least=.25)  # and the hiss of the cutter stays on top
SHIELD = dict(ring=-7, back=-60)  # a field, with the ship under it
HULL = {
    'slug-exu': ('exu', 1.0, dict(knocks=0)), 'gun-exu': ('exu', .6, dict(crack=-8, knocks=0)), 'gun-a': ('exu', .6, dict(crack=-6, knocks=1)), 'gun-b': ('exu', .6, dict(crack=-9, knocks=2)), 'lance-a': ('exu', 2.1, dict(crack=-9, blow=-5, ring=-6)), 'beam-exu': ('exu', 1.0, HISS), 'heavy-cng': ('cng', 1.0, BEAM | dict(crack=-9, blow=-5, ring=-8)), 'great-exu': ('exu', 2.1, HISS), 'beam-a': ('exu', 1.0, HISS), 'beam-b': ('exu', 1.0, BEAM), 'beam-c': ('exu', 1.4, BEAM),
    'missiles-cng-S': ('cng', 1.0, dict(crack=-24, blow=6, ring=3, least=.12)), 'missile-a': ('exu', .8, dict(crack=-10, blow=-3, ring=-6)), 'missile-b': ('exu', .8, dict(crack=-10, blow=-3, ring=-6)), 'missile-c': ('exu', .8, dict(crack=-8, blow=-3, ring=-6)),
    'bite': ('std', 1.4, dict(back=-60, knocks=1)), 'patter': ('std', .5, dict(back=-60)), 'wall': ('std', 1.4, SHIELD), 'ice': ('std', 1.2, SHIELD | dict(crack=-10)), 'field': ('std', 1.2, SHIELD | dict(crack=-20, knocks=0)), 'tear': ('std', 2.0, SHIELD | dict(crack=-9)), 'ice-breaks': ('std', 2.0, SHIELD | dict(crack=-8, least=.5)), 'field-breaks': ('std', 2.0, SHIELD | dict(crack=-9)),
    'roof': ('exu', 1.4, dict(crack=-12, back=-60, knocks=2)), 'pierced': ('exu', 1.4, dict(crack=-13, back=-60)), 'snap': ('exu', .8, dict(back=-60, ring=-6)), 'tock': ('exu', .5, dict(back=-60, ring=-8, blow=-4)), 'tick': ('exu', .5, dict(back=-60, ring=-10, blow=-6)), 'dry': ('exu', .8, dict(back=-60, ring=-6, blow=-4)),
}
F.join(sound, HULL)
ALWAYS = ('gun-asi-M', 'missiles-exu-S')  # they crack on a phone
SMALL, LIMIT = {'S': .55, 'M': 1.0, 'L': 2.1}, (.30, .50, .70)
TWIST = {'gun': -1, 'rail': 0, 'missiles': 0, 'beam': -3}  # dB: how loud a maker's own load and rest is, against its shot
COLOUR = {'gun-nmb': 1.0, 'gun-cng': .8, 'gun-uic': 1.6, 'rail-nmb': 1.1, 'beam-nmb': .6}  # the bright makers, or they crack again
RAIL = {'S': .07, 'M': .10, 'L': .20}  # s: the rails fill before the shot


def raw(name, take):
    fn, _, dur, goal, fade = SOUNDS[name]; more = 1.0 if name == 'strain' else .3; m = Mix(f'game.{name}', dur + more, take); m.dur, m.take, m.ready = dur, take, None; fn(m); x = (m.out() if m.ready is None else m.ready)[:, :N(dur)]
    if name == 'strain': w = m.out(); k = N(.6); a = np.sqrt(np.linspace(0, 1, k)); x = w[:, :N(dur)].copy(); x[:, :k] = x[:, :k] * a + w[:, N(dur):N(dur) + k] * a[::-1]  # its end runs into its beginning
    return x


def ship(name, take, x):
    """The hull, and for a railgun the current: the rails fill, and what is left in them goes to ground. A weapon that is no rifle stays as it is; its worst take decides for all."""
    r = np.random.default_rng([ord(c) for c in name] + [take, 77]); how = HULL.get(name)
    if name in LEAD and not how:
        cat, who, size = name.split('-'); looks = [tame(raw(name, k), SOUNDS[name][3], -1.5)[0] for k in range(SOUNDS[name][1])]; a = [(*H.both(q)[:2], H.judge(H.phone(q))[0]) for q in looks]
        if name not in ALWAYS and all(u <= v for q in a for u, v in zip(q, LIMIT)): return x, LEAD[name]
        how = (who, SMALL[size], BEAM if cat == 'beam' else dict(crack=-14, blow=-1, ring=-3, least=.12, knocks=-5) if cat == 'missiles' else dict(crack=-9, blow=-7, ring=-1) if cat == 'gun' else dict(crack=-13, blow=-6, ring=-2, knocks=0))
        if who == 'exu' and cat == 'gun': how = (*how[:2], how[2] | dict(knocks=0 if size == 'S' else 3, twist=4))  # or the largest guns of the Union are gone on a phone
        if cat == 'beam' and who in ('spc', 'nmb'): how = (*how[:2], how[2] | dict(crack=-30, blow=1))
        if who in ('cng', 'uic', 'nmb', 'asi', 'xft'): o = how[2]; how = (who, how[1], o | {'crack': o['crack'] - 6, 'blow': o['blow'] + 3, 'least': min(.25, o.get('least', .3))} | ({'ring': o['ring'] + 6, 'blow': o['blow'] + 6 + 4 * (cat == 'missiles')} if who == 'cng' else {'crack': -26} if who == 'asi' else {'crack': -28, 'blow': o['blow'] + 7, 'ring': o['ring'] + 3} if cat != 'beam' and who == 'uic' else {'crack': -36, 'blow': o['blow'] + 10, 'ring': o['ring'] + 7} if cat == 'rail' and who == 'nmb' else {'crack': -34, 'blow': o['blow'] + 9, 'ring': o['ring'] + 5} if who == 'nmb' and cat != 'beam' else {}))  # they are the bright ones
    if name == 'rail-cng-S': how[2].update(knocks=-4, crack=-26)
    if name.startswith('death-'): return F.coat(name, x), 0
    if not how: return x, 0
    who, k, o = how; x = H.through(x, r, who, k, **({'twist': TWIST[name.split('-')[0]], 'once': name[:4] == 'rail' or (who == 'spc' and name[:3] != 'gun'), 'air': 0 if name[:7] == 'gun-uic' else 5, 'colour': COLOUR.get('-'.join(name.split('-')[:2]), 1.6 if name[:3] == 'gun' else 1.5 if name[:4] == 'rail' else 1.0)} if name in LEAD else {}) | o); first = LEAD.get(name, 0)
    if name == 'slug-exu' or name.startswith('rail-'):
        c = N(RAIL['M' if name == 'slug-exu' else name[-1]]); at = N(first) if name in LEAD else 0; y = np.pad(x, ((0, 0), (c, 0))); top = np.abs(x).max(); q = H.charge(r, (c + at) / SR, k); y[:, :c + at] += db(-13) * top * q; z = H.discharge(r, k); m = min(z.shape[1], y.shape[1] - c - at); y[:, c + at:c + at + m] += db(-9) * top * z[:, :m]; x = y; first += c / SR
    return x, first


def make(name, take):
    _, _, dur, goal, fade = SOUNDS[name]; x, lead = ship(name, take, raw(name, take))
    if fade: q = min(N(fade), x.shape[1]); x[:, -q:] *= np.cos(np.linspace(0, np.pi / 2, q)) ** 2
    if name.split('-')[0] in F.KINDS and '-' in name: x = F.trim(F.ahead(name, x))
    x = x / np.abs(x).max(); y, down = tame(x, goal, -1.5)
    while down > 6 and goal > -26: goal -= 1.5; y, down = tame(x, goal, -1.5)  # a blow keeps its punch
    return y, down, round(lead, 2)


def job(a):
    name, take, out = a; x, down, lead = make(name, take); write(x, Path(out) / f'{name}-{take + 1}.mp3', 128 if name in LEAD else 160); return name, take, x.shape[1] / SR, down, loud(x), lead


def whole(x):
    """Loudness of a whole piece (LUFS, blocks of 400 ms, the quiet ones left out as in BS.1770)."""
    p = (kweight(x) ** 2).sum(axis=0); w = N(.4); b = np.add.reduceat(p, np.arange(0, len(p) - w, w))[:-1] / w; b = b[b > 1e-7]; return -.691 + 10 * np.log10(b[b > .1 * b.mean()].mean())


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0]); ap.add_argument('--out', required=True); ap.add_argument('--only', default=''); ap.add_argument('--music', default='', help='folder with music-<id>.mp3: write how loud each piece is into sounds.json, make no sound'); ap.add_argument('--jobs', type=int, default=4); a = ap.parse_args(); Path(a.out).mkdir(parents=True, exist_ok=True); only = [o for o in a.only.split(',') if o]
    if set(only) - set(SOUNDS): ap.error(f'no such sound: {set(only) - set(SOUNDS)}')
    new, leads = {}, {}
    if a.music: new = {p.stem: [round(float(whole(decode(p))), 1)] for p in sorted(Path(a.music).glob('music-*.mp3'))}; SOUNDS.clear()
    with ProcessPoolExecutor(a.jobs) as ex:
        for name, take, sec, down, lufs, lead in ex.map(job, [(n, k, a.out) for n in SOUNDS if not only or n in only for k in range(SOUNDS[n][1])]): new[name] = [*new.get(name, []), round(float(lufs), 1)]; leads[name] = lead; print(f'{name}-{take + 1:<3}{sec:5.2f} s, highest peak {down:4.1f} dB down, {lufs:5.1f} LUFS')
    book = Path(a.out) / 'sounds.json'; old = json.loads(book.read_text()) if book.exists() else {}; lead = old.get('lead', {}) | leads; both = {k: v for k, v in (old | new).items() if k != 'lead'}; book.write_text(json.dumps(dict(sorted(both.items())) | {'lead': {k: v for k, v in lead.items() if v > .03}}, indent=1) + '\n')


if __name__ == '__main__':
    main()
