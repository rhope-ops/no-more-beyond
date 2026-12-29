#!/usr/bin/env python3
"""What is hit, by its maker: a shield takes a blow, a shield breaks, a hull takes a blow, a ship dies. For each of the ten makers. storm_game.py renders them (`--only shield-asi,death-asi`).

Every maker has one idea, and it goes through all four sounds, so that you know whom you hit. The field of a shield hums (FIELD), the hull has the steel of storm_hull.py, and what flies off is LOOSE.
The Maintainer (2026-12-28): "yes, all factions". The limits are those of the weapons: no rifle's crack, no high struck tone (nothing that rings lies over 1.5 kHz), and it must carry on a phone.
The times of a death are those of the picture (lock-stage.js, dies): blasts from 0, the ship breaks after .62 s. A shield breaks .12 s after its sound begins.
"""
import numpy as np
from scipy.ndimage import uniform_filter1d
import storm_hull as H
from storm_arms import FACTIONS
from storm_kit import N, SR, T, Panel, blast, bounce, bp, bump, db, disperse, flutter, groan, haystack, hi, hits, lo, noise, place, slow, spit, st, steepen, thunder, tint
from westerlund_storm import BANDS, edge, fire, kweight, struck

WHO = [w for w in FACTIONS if w != 'std']
BREAK, DIES = .12, .62
IDEA = {
    'exu': 'As wide as a state: a wall of storm, and the hall behind it answers.', 'jsn': 'A door as thick as a wall. A dull blow, then nothing.', 'spc': 'Patched together: the field stutters, scrap flies, the frame groans.', 'nmb': 'The air goes in instead of out. It swells backwards, then it shuts.',
    'uic': 'Glass under strain. Cracks run away on both sides, exactly timed.', 'gfd': 'Bronze. Everything twice, the second like an order repeated.', 'mma': 'A hide, not a wall. It bellows, and what is wet lets go.', 'cng': 'Five magnets, one thought. It stops as if cut with a knife.',
    'asi': 'It counts the blow and steps down, level by level.', 'xft': 'It runs the wrong way: after the blow the ring comes backwards, louder and louder, and breaks off.',
}


def even(x): return x / (np.abs(x).max() + 1e-9)


def hum(r, n, f, bright=1.0, rough=.01, parts=22):
    """The current of a field. f: Hz for each sample. Nothing of it lies over 1.7 kHz."""
    ph = 2 * np.pi * np.cumsum(f * (1 + rough * slow(r, n, 13))) / SR; return lo(sum(np.sin(q * ph + q * q) / q ** (1.15 - .35 * bright) for q in range(1, parts)), 1700, 2)


def field(who, r, n, big=1.0): return ring(who, r, n, big) * np.minimum(1, (n / SR - T(n)) / .12)
def flames(r, d, *a): return fire(r, d, *a) * np.minimum(1, (d - T(N(d))) / (.3 * d))


def ring(who, r, n, big):
    """The shield of this maker while a blow runs through it. It begins at once and is over within n samples. big: 1 a blow, 2 its end."""
    t = T(n); v = lambda d, up=.004: np.minimum(1, t / up) * np.exp(-t / (d * big)); wind = lambda f, d=1.2, w=.9: st(tint(noise(r, n, w), lambda q, s: haystack(q, f(s), d, .9)))
    if who == 'exu': return even(steepen(wind(lambda s: 150 + 900 * np.exp(-s / .06)), 12)) * v(.30) * np.exp(.35 * slow(r, n, 9)) + .5 * hum(r, n, 46 * (1 + .25 * np.exp(-t / .1))) / 3 * v(.45)
    if who == 'jsn': return even(np.pad(lo(struck(r, Panel(r, 4.2, 2.9, .13, .30, 38, 620, -.4, 60), 7), 620, 2), ((0, 0), (0, n)))[:, :n]) * np.interp(t, (0, .17 * big, .20 * big), (1, 1, .015)) + .35 * even(hum(r, n, 41 + 0 * t, .4)) * np.interp(t, (0, .004, .17 * big, .20 * big), (0, 1, .7, 0))
    if who == 'spc': g = np.repeat(r.random(n // N(.021) + 1) > .42, N(.021))[:n]; g = np.convolve(g, np.ones(N(.002)) / N(.002), 'same'); return even(steepen(st(hum(r, n, 61 * (1 + .12 * slow(r, n, 9)), 1.3, .04)), 12)) * g * v(.22) + .9 * even(bp(spit(r, n / SR, lambda s: 90 * np.exp(-s / .3), (2, 12), (700, 2600), 1.0, .9)[:, :n], 600, 2600, 1)) * v(.5, .02)
    if who == 'nmb': top = .30 * big ** .5; u = np.minimum(1, t / top); return even(wind(lambda s: 170 * 6 ** np.minimum(1, s / top), 1.6)) * u ** 1.6 * np.clip((top + .03 - t) / .03, 0, 1) + .6 * even(hum(r, n, 44 * 2 ** (1.2 * u), .8)) * u ** 1.2 * np.clip((top + .02 - t) / .02, 0, 1) + even(np.pad(lo(blast(26 * big, .3, 1.0, .003), 260, 1), (N(top), n)))[:n] * 1.1
    if who == 'uic':
        y = np.zeros((2, n)); k = int(5 * big)
        for i in range(k): w = lo(disperse(np.pad(bp(r.standard_normal(N(.007)) * np.hanning(N(.007)), 200, 3200), (0, 300)), 16 + 9 * i, 640), 1500 + 900 * (i == 0), 2); place(y, even(w), N(.045 * i), .9 ** i, (-1) ** i * min(.9, .3 + .15 * i))
        return y + .55 * even(st(np.sin(2 * np.pi * 98 * t) + .7 * np.sin(2 * np.pi * 147 * t) + .5 * np.sin(2 * np.pi * 294.6 * t) + .3 * np.sin(2 * np.pi * 441.3 * t))) * v(.36, .02)
    if who == 'gfd':
        y = np.zeros((2, n))
        for s, g in ((0, 1), (.19, .85)): y_ = even(lo(struck(r, Panel(r, 2.4 * big ** .4, 2.0 * big ** .4, .06, 2.4, 55, 1200, -.15, 60), 5), 1200, 2)); place(y, y_, N(s), g)
        return y * v(.7, .003) + .4 * even(st(np.sin(2 * np.pi * 73 * t) + .6 * np.sin(2 * np.pi * 109.8 * t) + .5 * np.sin(2 * np.pi * 146.9 * t))) * v(.8, .02)
    if who == 'mma':
        f = 58 * np.interp(t, (0, .07, .5 * big), (.8, 1.25, .5)) * np.exp(.12 * slow(r, n, 28)); ph = np.cumsum(f) / SR; x = st(2 * (ph % 1) - 1) + .7 * noise(r, n, .7); return even(steepen(tint(x, lambda q, s: bump(q, np.interp(s, (0, .1, .45 * big), (470, 360, 190)), .3) + .7 * bump(q, np.interp(s, (0, .1, .45 * big), (900, 640, 400)), .2) + .5 * bump(q, 110, .5)), 8)) * v(.42, .03) * (1 + .6 * np.sin(2 * np.pi * 11 * t + slow(r, n, 6)))
    if who == 'cng':
        y = np.zeros((2, n)); step = .030 * big ** .5
        for i in range(5): m = N(step * .82); u = T(m); place(y, even(steepen(st(np.sign(np.sin(2 * np.pi * (330 - 38 * i) * u)) * .6 + np.sin(2 * np.pi * (165 - 19 * i) * u)), 8)) * np.minimum(1, np.minimum(u, m / SR - u) / .004), N(step * i), .8 + .07 * i, -.9 + .45 * i)
        end = 5 * step + .06; return lo(y, 1500, 2) + .6 * even(st(hum(r, n, 110 + 0 * t, .9, 0))) * np.interp(t, (0, .004, end, end + .006), (0, 1, .8, 0))
    if who == 'asi':
        y = np.zeros(n); at = 0
        for i, f in enumerate((492, 328, 328, 219, 146, 97, 65)): m = N(.036 * big ** .5 * (1 + .35 * i)); m = min(m, n - at); u = T(m); y[at:at + m] = np.sign(np.sin(2 * np.pi * f * u)) * (1 + .4 * np.sign(np.sin(2 * np.pi * 61 * u))) * np.minimum(1, np.minimum(u, m / SR - u) / .0015) * .93 ** i; at += m + N(.007); at = min(at, n - 2)
        return st(lo(y, 1500, 2)) * .8 + .7 * even(st(np.sin(2 * np.pi * 48 * t))) * v(.3)
    top = .26 * big ** .5; g = even(lo(struck(r, Panel(r, 1.9 * big ** .4, 1.0, .035, .9, 95, 1400, 0, 40), 4), 1400, 2)[:, :N(top)][:, ::-1]); m = g.shape[1]; a = np.linspace(0, 1, m); at = np.clip((m - 1) * (a + .09 * np.sin(2 * np.pi * 1.5 * a)), 0, m - 1); y = np.zeros((2, n)); g = np.stack([np.interp(at, np.arange(m), c) for c in g]) * np.minimum(1, (1 - a) / .02); place(y, g, 0, 1); return y + .6 * even(hum(r, n, 58 * (1 + .35 * np.sin(2 * np.pi * 2.1 * t)), .8)) * v(.4, .1)  # xft


def loose(who, r, dur, thick=1.0):
    """What flies off a hull of this maker and falls on what is left of it. thick: how much of it."""
    n = N(dur); t = T(n); y = np.zeros((2, n + N(2)))
    def rain(rate, size, ms, make, tau): return hits(r, dur, lambda s: rate * thick * np.exp(-s / tau) * min(1, s / .02 + .2), 7, 3, size, ms, make)[0]
    if who == 'exu': y = rain(34, (.1, .6), (.6, 3.0), lambda: Panel(r, r.uniform(2, 3.6), r.uniform(1.2, 2.2), r.uniform(.014, .024), .35, 160, 3600, -.2, 45), .35 * dur)
    elif who == 'jsn': [place(y, even(lo(struck(r, Panel(r, 2.6, 1.8, .11, .20, 60, 700, -.4, 60), 6), 700, 2)), N(s), g, r.uniform(-.4, .4)) for s, g in ((.10, 1), (.27, .55))]
    elif who == 'spc': y = rain(90, (-.3, .9), (.8, 3.5), lambda: Panel(r, r.uniform(.6, 1.7), r.uniform(.4, .9), r.uniform(.004, .009), r.uniform(.08, .25), 220, 3400, -.15, 60), .45 * dur); g = even(groan(r, dur, ((0, 70), (.25 * dur, 36), (dur, 20)), .16)); place(y, g, 0, 1.1)
    elif who == 'nmb': u = np.minimum(1, t / (.7 * dur)); y[:, :n] = even(tint(noise(r, n, .9), lambda q, s: haystack(q, 150 * 7 ** np.minimum(1, s / (.7 * dur)), 1.5, 1.3))) * u ** 1.4 * np.clip((.76 * dur - t) / (.05 * dur), 0, 1); place(y, even(lo(struck(r, Panel(r, 2.4, 1.8, .07, .6, 60, 800, -.3, 60), 6), 800, 1)), N(.74 * dur), .9)
    elif who == 'uic':
        for i in range(int(16 * thick * dur ** .5)): s = dur * .8 * (i / (16 * thick * dur ** .5)) ** 1.5; w = lo(disperse(np.pad(edge(r, 1.6, 260, 3800, 4)[0], (0, 200)), np.exp(r.uniform(np.log(6), np.log(38))), 700), 2400, 2); place(y, even(w), N(s), .95 ** i * r.uniform(.5, 1), r.uniform(-1, 1))
    elif who == 'gfd':
        for s in np.cumsum(r.uniform(.16, .30, int(3 + 2 * thick))): place(y, even(lo(struck(r, Panel(r, r.uniform(1.2, 2.2), r.uniform(1, 1.8), .05, 1.8, 70, 1300, -.1, 60), 4), 1300, 2)), N(s), np.exp(-s / dur), r.uniform(-.5, .5)); place(y, even(lo(struck(r, Panel(r, 1.3, 1.1, .05, 1.2, 90, 1300, -.1, 60), 4), 1300, 2)), N(s + .07), .5 * np.exp(-s / dur), r.uniform(-.5, .5))
    elif who == 'mma':
        for s in np.sort(dur * .8 * r.random(int(26 * thick)) ** 1.6): m = N(r.uniform(.014, .05)); u = T(m) / (m / SR); z = np.sin(2 * np.pi * np.cumsum(r.uniform(190, 420) * (1 + 1.3 * u ** 2)) / SR) * np.sin(np.pi * u) ** 2 + .3 * lo(r.standard_normal(m), 900, 1) * np.sin(np.pi * u) ** 2; place(y, even(z), N(s), np.exp(.5 * r.standard_normal() - s / dur), r.uniform(-.9, .9))
        for s in dur * np.array((.08, .22, .30)): place(y, even(lo(struck(r, Panel(r, .5, .14, .006, .05, 260, 2400, 0, 50), 1.6), 2400, 2)), N(s), .9, r.uniform(-.5, .5))  # bone
    elif who == 'cng': [place(y, even(lo(struck(r, Panel(r, 1.2, .8, .04, .10, 140, 1700, -.1, 60), 2.5), 1700, 2)), N(.05 + .055 * i), .95 ** i, -.9 + .45 * (i % 5)) for i in range(int(5 * max(1, round(dur))))]
    elif who == 'asi':
        s, d = .06, .055
        while s < .85 * dur: place(y, even(lo(struck(r, Panel(r, 1.6, 1.1, .06, .12, 90, 1300, -.3, 60), 3), 1300, 2)), N(s), np.exp(-s / dur), .5 if len(str(int(s * 100))) % 2 else -.5); s += d; d *= 1.17
    else:
        x = even(rain(26, (0, .7), (.6, 3.0), lambda: Panel(r, r.uniform(1.2, 2.6), r.uniform(.6, 1.1), .02, .5, 120, 2300, -.05, 40), .4 * dur))[:, ::-1]; m = x.shape[1]; a = np.linspace(0, 1, m); at = np.clip((m - 1) * (a + .05 * np.sin(2 * np.pi * 2.5 * a)), 0, m - 1); place(y, np.stack([np.interp(at, np.arange(m), c) for c in x]) * np.minimum(1, (1 - a) / .06), 0, 1)
    return even(y[:, :n]) * np.minimum(1, (dur - t) / .05)


# ================================================================ the four sounds
MIDDLE = {'jsn': 4, 'gfd': -2, 'asi': -1}  # dB: a dull knock at 450 to 900 Hz, or a phone has nothing of them


def middle(m, who, at, k=1.0, g=0.0):
    if who in MIDDLE: m.hit('middle', lo(hi(H.knock(m.r, 'spc', k), 380, 1), 1500, 1), MIDDLE[who] + g, at)


def shield(who):
    def fn(m):
        r = m.r; u = r.uniform(.3, .7); m.bed('field', field(who, r, N(1.15)), 0 if who in ('nmb', 'xft') else 3, .003); late = 0  # the picture shows the hit at once
        m.hit('hits', bounce(r, lo(blast(6 + 4 * u, .1, 1.2), 2600, 1), (.003, .008, .019), 3600), {'nmb': 0, 'xft': 0, 'cng': -6}.get(who, -3), late); m.hit('weight', lo(blast((22 + 12 * u) * (1.5 if who in ('jsn', 'exu') else .8 if who in ('uic', 'cng') else 1), .35, 1.0, .003), 130, 1), 0, late); middle(m, who, 0); return m.deep('weight')
    fn.__doc__ = 'The shield takes a blow. ' + IDEA[who]; return fn


def broken(who):
    def fn(m):
        r = m.r; b = BREAK; k = N(b); u = T(k) / b; m.bed('strain', st(even(hum(r, k, 70 + 130 * u, 1.2)) + .5 * even(tint(noise(r, k), lambda q, s: haystack(q, 300 + 900 * s / b, 1.2, .8)))) * u ** 1.5 * np.minimum(1, (b - T(k)) / .003), -5); sharp = who in ('uic', 'spc', 'cng', 'asi')
        m.hit('break', bounce(r, lo(blast(13, .2, 1.1), 3800, 1), (.004, .011, .027), 4200), 4, b); m.hit('weight', lo(blast(52 * (1.25 if who in ('exu', 'jsn') else .85 if sharp else 1), .7, .8, .003), 100, 1), 6, b); m.bed('tear', lo(edge(r, 45, 300, 6000, 20), 5200 if sharp else 3200, 1), 3, b)
        m.bed('field', field(who, r, N(2.6), 2.2), 6, b + .012); m.bed('loose', loose(who, r, 1.5, .7), 0, b + (.05 if who != 'cng' else .22))
        middle(m, who, b, 1.6, 4)
        if who == 'exu': m.bed('wind', thunder(r, 2.9, 300, 1600, 2200, .5, (4, 26)), 3, b + .05)
        if who in ('exu', 'gfd', 'spc', 'mma', 'nmb'): m.far(-13, 2, wait=.07, top=1500, end=190)
        return m.deep('weight')
    fn.__doc__ = 'The shield breaks. ' + IDEA[who]; return fn


def hull(who):
    def fn(m):
        r = m.r; q = r.uniform(1.0, 1.5); lx, ly, h, t60, low, high, tilt, modes = H.STEEL[who]; late = 0
        m.hit('pops', bounce(r, lo(blast(4.5 * q, .12, 1.3), 3600, 1), (.003, .008, .016, .031), 3800), 0, late); m.hit('weight', lo(blast(19 * q * (1.4 if who in ('exu', 'jsn') else 1), .4, 1.0, .002), 150, 1), 1, late); m.hit('steel', struck(r, Panel(r, lx, ly, h, t60, low, high, tilt, modes), 3), -2, late + .003)
        m.bed('fire', lo(flames(r, .8, .08, 1500, 200, 12), 2600, 1), -4 if who not in ('mma', 'jsn') else -12, late); m.bed('loose', loose(who, r, 1.2), 0, .035)
        middle(m, who, 0, 1.2, 1)
        if who in ('exu', 'gfd'): m.far(-13, 1.6, wait=.05, top=1500, end=210)
        return m.deep('weight')
    fn.__doc__ = 'A blow goes into the hull. ' + IDEA[who]; return fn


# the blasts before the break: when (share of the time until it) and how loud (dB)
ROW = {'exu': [(1 - (1 - i / 6) ** 1.7, -12 + 1.9 * i) for i in range(6)], 'jsn': [(0, -7), (.55, -4)], 'spc': [(0, -10), (.13, -13), (.20, -6), (.47, -9), (.55, -12), (.80, -3)], 'nmb': [(0, -9)], 'uic': [(1 - .62 ** i, -12 + 1.3 * i) for i in range(7)], 'gfd': [(0, -7), (.18, -9), (.50, -4), (.68, -6)],
       'mma': [(0, -9), (.35, -6)], 'cng': [(i / 5, -9 + i) for i in range(5)], 'asi': [(0, -8), (.25, -8), (.5, -8), (.75, -8)], 'xft': []}


def death(who):
    def fn(m):
        r = m.r; b = DIES; n = m.n; heavy = who in ('exu', 'jsn'); thin = who in ('uic', 'cng')
        for i, (s, g) in enumerate(ROW[who]): q = .9 + .22 * i; pan = (-.8 + 1.6 * i / max(1, len(ROW[who]) - 1)) if who in ('cng', 'exu') else r.uniform(-.6, .6); m.hit('row', bounce(r, lo(blast(4 * q, .12, 1.3), 3400, 1), (.003, .008, .017), 3600), g, s * b, pan); m.hit('row', lo(blast(17 * q, .4, 1, .002), 150, 1), g + 1, s * b, pan * .5); m.bed('row', lo(flames(r, .6, .06 * q, 1700, 200, 14), 2800, 1), g - 1, s * b, pan)
        lead = N(b - .02); u = T(lead) / (b - .02); end = np.minimum(1, (b - .02 - T(lead)) / .008)  # what is only there before the end of this maker
        if who == 'nmb': m.bed('before', even(tint(noise(r, lead, .8), lambda q, s: haystack(q, 90 * 16 ** (s / b), 1.4, 1.1))) * u ** 1.8 * end, 0); m.bed('before', st(even(hum(r, lead, 40 * 2 ** (1.7 * u), 1))) * u ** 1.5 * end, -3)
        if who == 'xft': x = thunder(r, b, 120, 900, 1200, .5, (4, 26))[:, ::-1][:, :lead]; m.bed('before', even(x) * u ** .8 * end, -1); m.bed('before', field('xft', r, lead, 2.0)[:, :lead] * end, -3)
        if who == 'mma': m.bed('before', field('mma', r, lead, 2.4) * (.4 + .6 * u) * end, 0)
        if who == 'asi': m.bed('before', field('asi', r, lead, 1.0) * end, -3)
        if who == 'spc': m.bed('before', even(groan(r, b - .02, ((0, 30), (b, 85)), .14)) * u * end, -6)
        if who == 'uic': m.bed('before', st(even(hum(r, lead, 98 * 1.5 ** (2 * u), .9, 0))) * u ** 2 * end, -4)
        m.duck(list(m.stems), b - .05, 16, .3, .02, .05); twice = (.34, -6) if who == 'gfd' else None
        for s, g in ((0, 0), twice) if twice else ((0, 0),):
            m.hit('break', bounce(r, lo(blast(14, .22, 1.1), 4200, 1), (.004, .011, .024, .05), 4400, -3), 2 + g, b + s); m.hit('weight', lo(blast(66 * (1.2 if heavy else .8 if thin else 1), 1.0, .8, .003), 95, 1), 5 + g, b + s); m.bed('fire', lo(edge(r, 60, 350, 7000, 22), 3000 if who == 'uic' else 3600, 1), (0 if who == 'uic' else 3) + g, b + s)
        lx, ly, h, t60, low, high, tilt, modes = H.STEEL[who]; m.hit('steel', struck(r, Panel(r, 1.5 * lx, 1.5 * ly, h, 1.6 * t60, low, high, tilt, modes), 5), -3, b + .004); m.bed('own', H.own(r, who, 3.2), {'nmb': -4, 'exu': 0, 'uic': -2, 'spc': -1, 'mma': 0, 'gfd': 0}.get(who, 3), b + .12); m.bed('fire', lo(flames(r, 3.0, .30 if who in ('jsn', 'cng', 'nmb') else .7, 1500, 90, 22), 4200, 1), 5, b)
        middle(m, who, b, 2.0, 4); middle(m, who, b + .02, 3.0, 2)
        if who == 'cng':  # all five tips at once, then the current is off
            m.bed('loose', loose(who, r, 1.0), -2, b + .16); m.bed('roll', thunder(r, 5.6, 700, 2400, 2000, .5, (10, 50)), -6, b + .5); off = np.interp(T(n), (0, b + 1.30, b + 1.312), (1, 1, 0)); m.stems = {s: x * (1 if s == 'roll' else off) for s, x in m.stems.items()}
        elif who == 'jsn':  # the door shuts on it: everything stops, and under the floor it goes on
            m.stems = {s: x * np.interp(T(n), (0, b + .55, b + .62), (1, 1, .03)) for s, x in m.stems.items()}; m.bed('roll', lo(thunder(r, 6.6, 500, 2600, 2600, .4, (8, 60)), 700, 1), 5, b + .10); m.hit('door', lo(blast(60, .7, .9, .006), 200, 1), 0, b + .66); m.hit('door', lo(struck(r, Panel(r, 5, 3.4, .14, .4, 36, 520, -.4, 60), 8), 520, 2), -1, b + .66); middle(m, who, b + .66, 2.4, -3)
        else:
            m.bed('loose', loose(who, r, {'spc': 5.4, 'uic': 4.2, 'asi': 4.6, 'mma': 4.0, 'gfd': 3.0, 'xft': 3.4, 'nmb': 2.8}.get(who, 4.0), 2.0), {'spc': -3, 'uic': 1, 'asi': 1, 'mma': 1, 'gfd': 1, 'xft': 0, 'nmb': -3}.get(who, 0), b + .30)
            close, high0, body, g = {'exu': (300, 4200, (5, 46), 6), 'gfd': (500, 3200, (6, 40), 5), 'spc': (350, 2600, (4, 34), 4), 'uic': (900, 2200, (2, 14), 0), 'mma': (500, 2600, (9, 50), 4), 'nmb': (600, 3000, (8, 50), 4), 'asi': (700, 2600, (12, 60), 3)}.get(who, (450, 3000, (6, 44), 4)); m.bed('roll', thunder(r, 6.3, close, high0, 3000, .5, body, .6, 1.5), g, b + .18)
            if who == 'mma': m.bed('own', field('mma', r, N(3.0), 5.0), -4, b + .35)  # the last bellow
            if who == 'gfd': [m.hit('steel', lo(struck(r, Panel(r, 3.4, 3.0, .07, 4.0, 40, 900, -.2, 60), 6), 900, 2), g1, b + s) for s, g1 in ((.34, 0), (1.25, -4), (2.16, -8))]  # it tolls
            if who == 'nmb': m.bed('own', st(flutter(r, noise(r, N(2.6), .6), [(q, w, v) for q, w, v in BANDS if q < 2600] or BANDS, (6, 30), .5))[:, :N(2.6)] * np.sin(np.pi * T(N(2.6)) / 2.6) ** 2, -8, b + 2.2)
            m.far(-13, 3.2, wait=.2, top=900, end=125, swell=.7)
        return m.deep('weight', 'roll')
    fn.__doc__ = 'The ship dies. ' + IDEA[who]; return fn


# how each goes through the ship (storm_hull.through). Some makers are brighter than others, so their crack falls more
SOFT = {'spc': 4, 'uic': 8, 'cng': 14, 'nmb': 9, 'asi': 5, 'xft': 3}
KINDS = {'shield': (shield, 3, 1.3, -16, .3, 1.2, dict(crack=-14, blow=-1, ring=-9, knocks=-4, twist=-2, colour=1.3, least=.45)), 'broken': (broken, 2, 3.2, -13.5, .9, 2.0, dict(crack=-12, blow=0, ring=-6, knocks=-1, twist=-3, colour=1.2, least=.5, once=True)), 'hull': (hull, 3, 1.7, -15, .5, 1.4, dict(crack=-13, blow=0, ring=-1, knocks=1, twist=-1, colour=1.4, least=.45, once=True)), 'death': (death, 2, 8.0, -12, 1.6, 2.1, None)}


def join(sound, hull_of):
    """Into the tables of storm_game.py: its register, and the way through the hull."""
    for kind, (make, takes, dur, goal, fade, big, how) in KINDS.items():
        for who in WHO:
            name = f'{kind}-{who}'; fn = make(who); fn.__name__ = name.replace('-', '_'); sound(takes, dur, goal, fade)(fn)
            if how: hull_of[name] = (who, big, how | dict(crack=how['crack'] - SOFT.get(who, 0)) | (dict(colour=.6, knocks=how['knocks'] + 5) if who == 'jsn' else {}))


def coat(name, x):
    """A death does not go through one hull but ends it: only the maker's colour lies on it. Its highest peaks are pressed, so that all takes come out equally loud."""
    who = name[6:]; y = H.voice(x, who, 2.1, {'uic': .9, 'jsn': .5}.get(who, 1.3), H.SPEAKS[who]); y = y / np.abs(y).max(); return np.tanh(1.7 * y) / np.tanh(1.7)


def ahead(name, x):
    """The blow is the loudest moment, by 1.5 dB or more: what comes after it steps back."""
    b = {'death': DIES, 'broken': BREAK}.get(name.split('-')[0], 0); w = N(.1); e = np.sqrt(np.maximum(0, uniform_filter1d((kweight(x) ** 2).sum(axis=0), w, mode='constant'))); a, z = max(0, N(b) - N(.02)), N(b + .17); over = e[z:].max(initial=0) / (e[a:z].max() * db(-1.5))
    return x if over <= 1 else x * np.interp(np.arange(x.shape[1]), (z - w // 2, z), (1, 1 / over))


def trim(x):
    """No step at the start, and nothing after the sound is gone (-60 dB): a game keeps every second in memory."""
    e = np.abs(x).max(axis=0); last = np.flatnonzero(e > .001 * e.max())[-1]; x = x[:, :min(x.shape[1], last + N(.03))].copy(); k = N(.0015); x[:, :k] *= np.linspace(0, 1, k); k = N(.03); x[:, -k:] *= np.linspace(1, 0, k); return x
