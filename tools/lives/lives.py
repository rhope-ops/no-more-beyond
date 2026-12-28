#!/usr/bin/env python3
"""Pictures of the lives that a new captain can have (previews/westerlund/stills/lives/), drawn with the ships and people of the game.

  python lives.py officer|volunteer|surveyor|tow|delegate|custom|room|sky --work DIR --three FILE [--size 2560x1440] [--spp 96] [--again]

Steps: the scene (this file, kit.py), models of the game (export.mjs), light (trace.c), noise out (quiet.c), film (kit.py). --again: only the film step of the last render.
Needs numpy, Pillow, gcc, node. --three: a module with the maths of three 0.187 (its own three.module.js will do). DIR stays outside this repo. Output: DIR/<name>.jpg
"""
import argparse
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image

import kit
from kit import Scene, f3, planet, rays, rot, stars, turn

HERE = Path(__file__).resolve().parent
rng = np.random.default_rng


def display(S, at, R, w, h, side, c, r, kind=0):
    """a screen with its glowing rows: a list, a curve or a round chart. side: the way it looks along z"""
    k = f'show{c.round(2)}'
    for n, q in ((k, .30), (k + 'low', .012), (k + 'mid', .11)):
        if n not in S.names:
            S.mat(n, (.01, .01, .01), 'plain', .2, e=c * q)
    S.box(at, (w, h, .02), k + 'low', .006, R=R)

    def bar(x, y, a, b, n):
        S.quad(*[np.asarray(at) + R @ np.array([u, v, side * .013]) for u, v in ((x, y), (x + a, y), (x + a, y + b), (x, y + b))], n)
    L, B = -w / 2 + .02, -h / 2 + .02
    W, H = w - .04, h - .04
    bar(L, B + H - .018, W * .45, .010, k)
    bar(L, B + H - .030, W, .002, k + 'mid')
    if kind == 0:
        for i in range(15):
            y = B + H - .055 - i * .030
            bar(L, y, W * .16, .008, k + 'mid')
            bar(L + W * .22, y, W * (.15 + .5 * r.random()), .008, k if r.random() < .3 else k + 'mid')
            bar(L + W * .86, y, W * .12, .008, k)
    elif kind == 1:
        y = .4
        for i in range(60):
            y = np.clip(y + .10 * (r.random() - .5), .08, .8)
            bar(L + W * i / 60, B, W / 85, H * .84 * y, k + 'mid')
            bar(L + W * i / 60, B + H * .84 * y, W / 60, .005, k)
    else:
        for q, n in ((.95, 'mid'), (.62, 'mid'), (.30, '')):
            for t in np.linspace(0, 2 * np.pi, 72, endpoint=False):
                bar(np.cos(t) * q * W * .46, np.sin(t) * q * W * .46 - .01, .006, .005, k + n)
        for _ in range(9):
            t, q = r.random() * 6.3, r.random() * .9
            bar(np.cos(t) * q * W * .46, np.sin(t) * q * W * .46 - .01, .014, .014, k)


def officer(S):
    """The night watch on the bridge: warships hang outside the window, and somebody stands there and looks after them."""
    S.look((-6.6, 1.62, .35), (4, 1.80, .1), 36, lens=.012, focus=8.6)
    steel = S.mat('steel', (.10, .105, .115), 'paint', .5, .4, scale=1.4, bump=.5, wear=.6)
    dark = S.mat('dark', (.035, .038, .043), 'paint', .45, .3, scale=.8, bump=.4, wear=.8)
    S.mat('floor', (.05, .052, .057), 'floor', .34, .2, scale=1.2)
    S.mat('rubber', (.012, .012, .013), 'cloth', .7, scale=.3, bump=.3)
    teal, amber, red = np.array([.28, .95, 1.]), np.array([1., .55, .2]), np.array([1., .07, .03])
    S.quad((-12, 0, 9), (6.2, 0, 9), (6.2, 0, -9), (-12, 0, -9), 'floor')
    for e in (-1, 1):
        S.quad((-12, -1, 9 * e), (6.2, -1, 9 * e), (6.2, 6, 9 * e), (-12, 6, 9 * e), dark)
    S.quad((-12, -1, 9), (-12, -1, -9), (-12, 6, -9), (-12, 6, 9), dark)
    # the window: a deep frame in the hull, with four leaning posts
    X, top, half = 5.2, 4.15, 6.9
    for z in (-half, -2.75, 2.75, half):
        lean = .16 * z
        w = .20 if abs(z) < 5 else .5
        a, b = np.array([X, .55, z]), np.array([X - .9, top + .1, z - lean * .5])
        d = b - a
        R = np.stack([np.cross(d / np.linalg.norm(d), [0, 0, 1]), d / np.linalg.norm(d), np.array([0, 0, 1.])], 1)
        S.box((a + b) / 2, (.62, np.linalg.norm(d), w), dark, .03, R=R)
        S.box((a + b) / 2 - [.34, 0, 0], (.05, np.linalg.norm(d) * .98, w + .10), steel, .015, R=R)
        for k in np.linspace(.08, .92, 9):
            for e in (-1, 1):
                S.ball(a + d * k - [.37, 0, e * (w / 2 + .01)], .016, steel, 6)
    S.box((X + .1, .28, 0), (.9, .62, 15), dark, .05)
    S.box((X - .25, .62, 0), (1.1, .07, 15), steel, .02)
    S.box((X - 1.1, top + .33, 0), (1.5, .55, 16), dark, .06)
    S.box((X - 1.75, top + .12, 0), (.22, .16, 15.4), steel, .03)
    for e in (-1, 1):
        S.box((X - .6, 2.4, e * 8.3), (1.6, 5, 2.4), dark, .05)
    # the ceiling: ribs, ducts and cables run to the window
    S.box((-3, 4.75, 0), (18, .3, 18), dark, .01)
    for x in np.arange(-6.5, 4, 1.75):
        S.box((x, 4.42, 0), (.22, .42, 18), steel, .04)
        for e in (-1, 1):
            S.box((x, 3.6, e * 6.6), (.26, 1.5, .5), steel, .04, R=rot((1, 0, 0), e * 32))
    r = rng(4)
    for z, q in ((-3.4, .17), (-2.95, .1), (3.1, .21), (3.62, .08), (3.85, .06), (1.2, .05), (1.33, .05)):
        S.pipe([(x, 4.12 - q * .3 + .012 * np.sin(x * 2 + z), z) for x in np.linspace(-8, 4, 14)], q, dark if q > .09 else 'rubber', 14)
    # two rows of desks beside the way. Their screens are the light of the room
    for e in (-1, 1):
        for i, x in enumerate((-2.6, .1, 2.6)):
            z = e * (2.95 + .28 * i)
            S.box((x, .42, z + e * .5), (1.9, .84, .8), dark, .04)
            S.box((x, .90, z + e * .35), (2.0, .06, 1.0), steel, .02, R=rot((1, 0, 0), e * 8))
            S.box((x, 1.36, z + e * .82), (1.8, .82, .09), dark, .03, R=rot((1, 0, 0), e * 14))
            c = amber if (i, e) in ((1, 1), (2, -1)) else teal
            for k in range(3):
                w = (.62, .44, .36)[k]
                display(S, (x - .52 + k * .56, 1.36 + .02 * k, z + e * .765), rot((1, 0, 0), e * 14), w, .52, -e, c * (.8, 1.2, .5)[(k + i) % 3], r, (k + i) % 3)
            S.pane((x, 1.36, z + e * .74), (0, .25, -e), (.8, .26), c * .55)
            for k in range(26):
                n = 'led' + 'ar'[int(r.random() < .3)]
                if n not in S.names:
                    S.mat(n, (0, 0, 0), e=(red if n[-1] == 'r' else amber) * .5)
                S.box((x - .85 + 1.7 * r.random(), .945 + .02 * (1 - 2 * 0), z + e * (.0 + .52 * r.random())), (.02 + .03 * r.random(), .012, .014), n, .002)
            S.box((x + .1, .45, z - e * .42), (.5, .09, .5), 'rubber', .04)
            S.box((x + .1, .86, z - e * .66), (.46, .72, .08), 'rubber', .04)
            S.pipe([(x + .1, 0, z - e * .42), (x + .1, .42, z - e * .42)], .05, steel, 10)
    # a rail before the window
    for y in (.98, .62):
        S.pipe([(3.72, y, z) for z in np.linspace(-6.4, 6.4, 5)], .026 if y > .9 else .014, steel, 12)
    for z in np.linspace(-6.4, 6.4, 9):
        S.pipe([(3.72, 0, z), (3.72, .98, z)], .02, steel, 10)
    for z in np.arange(-6, 6.1, .75):
        S.box((3.9, .02, z), (.05, .02, .30), 'ledr' if 'ledr' in S.names else 'leda', .004)
    # people
    S.man('m1', 'standE', .4, at=(2.35, 0, .12), yaw=2, tint=(.045, .055, .075), tall=1, hands=[dict(p=[-.17, .93, .03], d=[-.1, -.45, -.9], n=[-1, .1, 0], k=1, out=[-.6, .1, 1]), dict(p=[-.19, .97, -.04], d=[-.1, -.35, .9], n=[-1, .1, 0], k=1, out=[-.6, .1, -1])], look=[40, 3.4, 5])
    S.man('w4', 'standB', 1.2, at=(.05, 0, 2.62), yaw=-90, tint=(.05, .06, .075), look=[.7, .95, 0], hands=[dict(p=[.40, .97, .18], d=[.9, -.2, -.2], n=[0, -1, 0], k=1), dict(p=[.40, .97, -.18], d=[.9, -.2, .2], n=[0, -1, 0], k=1)])
    S.man('m5', 'standA', 2.2, at=(2.5, 0, -2.7), yaw=100, tint=(.05, .058, .07), look=[.8, 1.1, .1], hands=[dict(p=[.38, 1.0, .2], d=[.9, -.2, -.2], n=[0, -1, 0], k=1), dict(p=[.40, 1.02, -.15], d=[.9, -.2, .2], n=[0, -1, 0], k=1)])
    # outside: the line of ships, lit from the right and from behind it
    way = np.array([.42, -.20, -.88])
    S.sun(way, np.array([1., .93, .84]) * 2.0, .006, haze=False)
    S.sun((.3, .8, .5), np.array([.16, .30, .45]) * .06, .3, haze=False)
    S.sun((.25, 1, .1), np.array([.30, .55, .85]) * .16, .5, haze=False)  # the world below them shines up
    for ident, at, yaw, roll in (('exu/P/ship2', (760, 105, 95), 206, 5), ('exu/P/role5', (1500, 215, 560), 200, 3), ('exu/P/role4', (2350, 330, -330), 200, 3), ('exu/P/ship2', (3300, 640, 900), 200, 3), ('exu/P/role1', (300, 34, -62), 214, 8), ('exu/P/role3', (720, 150, -290), 200, 3)):
        S.ship(ident, R=turn(yaw, 0, roll), at=at, plate=7 if 'role1' not in ident else 3, tint=2.3, glow=1.3, lit=.6)
    S.spot((-3.5, 4.1, .2), (-3.4, 0, .2), (3.2, 2.2, 1.4), 60, .9, .06)
    S.lamp((-5.6, .5, 7.5), red * 1.6, .05)
    S.lamp((-5.6, .5, -7.5), red * 1.2, .05)
    S.pane((4.6, 1.9, 0), (-1, .12, 0), (6.2, 1.5), np.array([.30, .60, 1.]) * .05, haze=False)
    S.env = (.002, .003, .004, .003, .005, .008)
    S.mist(.012, (.85, .95, 1), .45, reach=14)

    def sky(W, H):
        D = rays(S.cam, W, H)
        c, a = planet(D, (52000, -30500, 6000), 33500, -way, [(.016, .026, .036), (.03, .05, .06), (.09, .10, .10), (.42, .44, .45)], air=(.15, .30, .48), seed=8)
        s = stars(W, H, 7, .8, .8)
        neb = kit.fbm((H, W), W / 2.2, 5)[..., None] * np.array([.010, .016, .026])
        return ((s + neb) * (1 - a[..., None]) + c * 1.9) / 5
    return sky, dict(ex=8, glow=.16, sat=1.1, dark=.55)


def volunteer(S):
    """The port burns, and one person with a bag walks towards it."""
    S.look((-7.2, 1.35, .5), (12, 1.95, -.2), 38, lens=.012, focus=8.)
    S.mat('ground', (.045, .045, .048), 'floor', .30, .1, scale=3.4)
    dark = S.mat('dark', (.03, .031, .034), 'paint', .6, .3, scale=2., bump=.4, wear=.6)
    r = rng(12)
    S.quad((-30, 0, 160), (260, 0, 160), (260, 0, -160), (-30, 0, -160), 'ground')
    for i, c in enumerate(((.16, .045, .03), (.045, .07, .085), (.11, .085, .04), (.06, .065, .06), (.14, .13, .12))):
        S.mat(f'crate{i}', c, 'paint', .62, .25, scale=1.8, bump=.5, wear=.9)

    def crate(x, z, y, yaw, i):
        R = rot((0, 1, 0), yaw)
        S.box((x, y + 1.3, z), (6.1, 2.6, 2.44), f'crate{i}', .04, R=R)
        for k in np.linspace(-2.75, 2.75, 14):
            for e in (-1, 1):
                S.box(np.array([x, y + 1.3, z]) + R @ np.array([k, 0, e * 1.235]), (.17, 2.3, .06), f'crate{i}', .01, R=R)
        for e in (-1, 1):
            for w in (-.6, -.2, .2, .6):
                S.box(np.array([x, y + 1.3, z]) + R @ np.array([e * 3.07, 0, w]), (.05, 2.3, .05), dark, .01, R=R)
    for e in (-1, 1):  # stacks on both sides make a way to the fire
        for j, x in enumerate((5.5, 13, 20.5, 29, 37, 46)):
            for k in range((2, 3, 3, 2, 3, 1)[(j + (e > 0)) % 6]):
                crate(x + r.normal(0, .25), e * (6.1 + .55 * j) + r.normal(0, .12), 2.62 * k, r.normal(0, 2) + (90 if j == 3 and e > 0 else 0), int(r.integers(5)))
    # a hall whose roof has gone, and cranes
    for x in np.arange(58, 118, 7.5):
        for e in (-1, 1):
            S.box((x, 9, e * 21), (.7, 18, .9), dark, .05)
        if x not in (73, 80.5):
            S.box((x, 18.2, 0), (.6, 1.1, 43), dark, .05)
            for z in np.arange(-20, 20, 4):
                S.pipe([(x, 18.6, z), (x, 21.6 - abs(z + 2) * .12, z + 2), (x, 18.6, z + 4)], .14, dark, 6)
    for y in (6, 12, 17.6):
        for e in (-1, 1):
            S.box((88, y, e * 21), (60, .5, .4), dark, .03)
    for x, z, h, a in ((66, -36, 44, 24), (92, 39, 52, -33)):
        for i in range(4):
            u, w = (i & 1) * 5 - 2.5, (i >> 1) * 5 - 2.5
            S.pipe([(x + u, 0, z + w), (x + u * .8, h, z + w * .8)], .36, dark, 6)
        for y in np.arange(3, h, 5):
            for i in range(4):
                p = np.array([(-2.5, -2.5), (2.5, -2.5), (2.5, 2.5), (-2.5, 2.5)])
                a0, a1 = p[i], p[(i + 1) % 4]
                S.pipe([(x + a0[0], y, z + a0[1]), (x + a1[0], y + 5, z + a1[1])], .13, dark, 5)
        R = rot((0, 1, 0), a)
        S.box(np.array([x, h + 1, z]) + R @ np.array([0, 0, -np.sign(z) * 12]), (2.2, 2., 62), dark, .1, R=R)
        q = np.array([x, h, z]) + R @ np.array([0, 0, -np.sign(z) * 34])
        S.pipe([q, q - [0, 21, 0]], .12, dark, 5)
        S.box(q - [0, 22, 0], (6, 1, 2.4), dark, .05)
        S.lamp(q + [0, 3.4, 0], np.array([1, .06, .03]) * 90, .35, seen=f'top{x}', haze=False)
    fire = np.array([1., .36, .085])
    for x, z, a, h, k, y in ((74, -4, 9, 27, 1.2, 0), (84, 11, 8, 30, 1.1, 0), (66, 9, 4.4, 12, 1.2, 0), (96, -13, 9, 25, 1., 2), (52, -13.5, 2.4, 7, 1.2, 0), (43, 13.2, 1.5, 4.3, 1.2, 2.6)):
        S.flame((x, y, z), a, h, k * .55, r.random() * 9, 1.7)
        S.lamp((x, y + h * .30, z), fire * a * a * 21, a * .42, skip=a * .5)
    # the lamps of the port still burn on one side
    S.spot((30, 11.5, 11), (22, 0, 1.5), np.array([.62, .80, 1.]) * 130, 70, .6, .15)
    S.pipe([(30, 0, 11.6), (30, 11.6, 11.6), (29.4, 11.8, 11)], .10, dark, 8)
    # the person, with all that is theirs in one bag
    S.man('m2', 'standB', .8, at=(.2, 0, .1), yaw=2, tint=(.075, .065, .052), look=[40, 6, -3], hands=[dict(p=[.03, .80, .31], d=[.05, -1, .02], n=[0, 0, -1], k=1), dict(p=[.02, .78, -.30], d=[.05, -1, -.02], n=[0, 0, 1], k=1)])
    S.mat('bag', (.050, .048, .036), 'cloth', .9, scale=.5, bump=.9)
    bag(S, (.20, .36, .50), 48, 'bag', (.12, .72, .40))
    for i, (x, z, yaw, w, c) in enumerate(((21, -1.6, 184, 'w1', 'walkB'), (23.2, -2.4, 176, 'm4', 'walkA'), (27, 2.2, 181, 'w2', 'walkC'), (33, .3, 178, 'm6', 'walkA'))):
        S.man(w, c, .3 + .27 * i, at=(x, 0, z), yaw=yaw, tint=(.07, .06, .055))
    S.ship('exu/P/craft4', R=turn(158, 4, -5), at=(70, 33, -47), plate=2, tint=1.6, glow=2.2)
    S.spot((64, 31, -44), (47, 0, -12), np.array([.75, .88, 1.]) * 2600, 15, .4, .3)
    S.env = (.0035, .0022, .0015, .004, .0025, .002)
    S.mist(.0030, (1, .88, .78), .45, high=34, size=17, patchy=1., even=(.010, .0042, .0018))

    def sky(W, H):
        D = rays(S.cam, W, H)
        y = np.clip(D[..., 1], 0, 1)
        n = kit.fbm((H, W), W / 2.6, 9)
        glow = np.exp(-y * 5.) * np.exp(-(D[..., 2] / .5) ** 2) * (.35 + 1.3 * np.clip(n - .3, 0, 1))
        return glow[..., None] * np.array([.30, .092, .026]) + (n * .012)[..., None] * np.array([1, .72, .62])
    return sky, dict(ex=1.1, glow=.10, sat=1.02, dark=.55)


def bag(S, at, yaw, m, hand=None):
    """a sailor's bag with two straps. hand: where the grip hangs"""
    R = rot((0, 1, 0), yaw)
    at = np.array(at, float)
    x = np.array([-.36, -.35, -.32, -.24, -.12, 0, .12, .24, .32, .35, .36])
    S.pipe([at + R @ np.array([q, -.012 * np.sin(q * 9), 0]) for q in x], np.array([.02, .10, .145, .165, .160, .166, .158, .165, .145, .10, .02]), m, 28)
    for q in (-.18, .18):
        S.pipe([at + R @ np.array([q + .003 * np.sin(5 * a), .171 * np.cos(a), .171 * np.sin(a)]) for a in np.linspace(0, 2 * np.pi, 22)], .009, m, 6)
    h = np.array(hand, float) if hand is not None else at + R @ np.array([.03, .20, .12])
    for q in (-.18, .18):
        a = at + R @ np.array([q, .165, 0])
        S.pipe([a, a + (h - a) * .5 + [0, .012, 0], h], .010, m, 7)


def surveyor(S):
    """A small person with a walking machine on a moon that nobody has named, under a world with rings."""
    S.look((-7.6, 1.75, 1.2), (14, 2.95, -.4), 41, lens=.01, focus=8.)
    x, z = np.concatenate([np.linspace(-14, 30, 330), np.linspace(30.5, 420, 210)]), np.concatenate([np.linspace(-260, -31, 90), np.linspace(-30, 30, 360), np.linspace(31, 260, 90)])
    X, Z = np.meshgrid(x, z)
    q = np.stack([X / 21, X * 0, Z / 21], -1)
    y = (f3(q, 7, 3) - .5) * 3.6 + (f3(q * 7, 5, 9) - .5) * .24
    y += np.clip((X - 60) / 200, 0, 1) ** 1.3 * 46 * np.clip(f3(np.stack([X / 95, X * 0, Z / 70], -1), 6, 21) - .34, 0, 1) * 2
    r = rng(5)
    for _ in range(70):  # small holes and a few large ones
        a, b, c = r.uniform(-8, 90), r.uniform(-45, 45), .35 + 4.5 * r.random() ** 5
        d = np.hypot(X - a, Z - b) / c
        y += c * .22 * (np.where(d < 1, d * d - 1, 0) + .34 * np.exp(-((d - 1.02) / .24) ** 2))
    flat = np.exp(-((X - .5) ** 2 + (Z + .5) ** 2) / 40)
    y = y * (1 - .8 * flat)
    high = lambda a, b: float(y[np.abs(z - b).argmin(), np.abs(x - a).argmin()])
    S.mat('dust', (.175, .175, .182), 'stone', .95, scale=1.1, bump=.13)
    S.mat('rock', (.15, .15, .158), 'stone', .9, scale=.5, bump=.55)
    S.land(x, z, y, 'dust')
    for _ in range(230):  # stones
        a, b = r.uniform(-7, 48), r.uniform(-24, 24)
        k = .05 + .5 * r.random() ** 6
        if np.hypot(a - .3, b) > 1.2:
            S.rock((a, high(a, b) + k * .12, b), k, 'rock', r)
    S.ship('surv', R=turn(-14), at=(.2, high(.2, .1), .1), plate=.3, tint=1.05, made=('suit', 'surv:exu:suit:stand:.3'))
    S.ship('exu-rig1', R=turn(36), at=(6.4, high(6.4, -4.7) - .03, -4.7), plate=.5, tint=1.0, glow=1.4, made=('rig', 'exu:rig1'))
    S.spot((7.8, high(6.4, -4.7) + 1.05, -5.4), (15, high(15, -9), -10.4), np.array([1, .90, .74]) * 14, 48, .5, .05)
    pole = S.mat('pole', (.35, .35, .36), 'paint', .35, .8, scale=.3)
    for i, (a, b) in enumerate(((3.4, 1.9), (9.5, 3.1), (19, 4.9), (33, 7.2), (54, 10.5), (84, 14.5))):  # their marks go on to the hills
        h = high(a, b)
        S.pipe([(a, h - .1, b), (a, h + 1.35, b)], .016, pole, 8)
        S.lamp((a, h + 1.40, b), np.array([1, .17, .05]) * (.9 + .012 * a * a), .035 + .0016 * a, seen=f'mark{i}')
        for t in range(3):
            S.pipe([(a, h + .55, b), (a + .34 * np.cos(t * 2.1), h - .02, b + .34 * np.sin(t * 2.1))], .009, pole, 6)
    way = np.array([.34, -.125, .93])
    S.sun(way, np.array([1., .93, .84]) * 7.5, .005, haze=False)
    S.sun((-.75, -.42, .1), np.array([.95, .74, .50]) * .075, .35, haze=False)
    S.env = (.0012, .0013, .0016, .0018, .002, .0026)

    def sky(W, H):
        D = rays(S.cam, W, H)
        far = np.array([.46, -.14, .86])  # up there the light may come from a kinder side
        c, rad = (5600, 1500, 640), 1240
        w, a = planet(D, c, rad, -far, [(.17, .125, .085), (.36, .27, .18), (.52, .43, .31), (.64, .57, .46)], air=(.24, .20, .15), bands=9., seed=6, tilt=17)
        n = rot((1, 0, 0), 24) @ rot((0, 0, 1), 9) @ np.array([0, 1, 0])
        g, ga, front = kit.rings(D, c, rad, n, -far, (.62, .54, .44), k=1.1)
        s = stars(W, H, 3, 1.4, .8)
        o = s * (1 - a[..., None])
        back = ~front
        o = o * (1 - (ga * back * (1 - a))[..., None]) + g * (back * (1 - a))[..., None]
        o = o + w * .95
        return o * (1 - (ga * front)[..., None]) + g * front[..., None]
    return sky, dict(ex=1.05, glow=.10, sat=1.08, dark=.5)


def tow(S):
    """A small tug pulls half of a warship home."""
    S.look((-44, 5.5, 3), (60, 13, 2.5), 34)
    b = np.array([0., 5.5, -4.2])
    S.ship('exu/P/craft3', R=turn(112, 3, 9), at=b, plate=1.1, tint=1.5, glow=2.4, size=1.0)
    # the wreck: the stern half of the Standing Order, broken open towards us
    r = rng(3)
    W = turn(71, 9, 22)
    at = np.array([300., 66, 74])
    edge = lambda c: c[:, 0] < 62 + 20 * np.sin(c[:, 1] * .21) + 13 * np.sin(c[:, 2] * .37 + 1) + 9 * np.sin(c[:, 1] * .83 + c[:, 2] * .6)
    hull = S.ship('exu/P/ship2', R=W, at=at, plate=10, tint=1.6, glow=0, cut=edge, lit=.0, skin='paint')
    S.mat('torn', (.075, .070, .066), 'paint', .6, .6, scale=5, bump=.4, wear=.45)
    S.mat('ember', (.02, .02, .02), e=(3.4, .80, .12))
    for _ in range(150):  # decks, ribs and beams at the break
        q = np.array([66 + r.normal(0, 13), r.uniform(-22, 26), r.uniform(-36, 36)])
        S.box(at + W @ q, (r.uniform(5, 26), r.uniform(.3, .9), r.uniform(.5, 9)), 'torn', .1, R=W @ turn(*r.normal(0, 17, 3)))
    for _ in range(60):
        q = np.array([64 + r.normal(0, 9), r.uniform(-18, 20), r.uniform(-30, 30)])
        S.box(at + W @ q, (r.uniform(.5, 5), .5, .5), 'ember', .1, R=W @ turn(*r.normal(0, 25, 3)))
    for _ in range(900):  # what still drifts beside it: torn sheets and beams, most of them small
        q = at + W @ np.array([62 + abs(r.normal(0, 75)), r.normal(0, 30), r.normal(0, 44)])
        k = .25 + 6.5 * r.random() ** 7
        S.box(q, k * (np.array([1.6, .07, .9]) if r.random() < .7 else np.array([2.8, .16, .16])) * r.uniform(.5, 1.5, 3), 'torn', .01, R=turn(*r.uniform(0, 360, 3)))
    # four lines go from the tug to the wreck. Each is made fast at a point of its near side
    line = S.mat('line', (.30, .29, .27), 'paint', .4, .7, scale=1)
    skin = hull[:, :, :3].reshape(-1, 3) @ W.T + at
    for (y, z), (h, k) in zip(((1.0, 1.4), (1.0, -1.4), (-.4, 1.2), (-.4, -1.2)), ((42, 34), (30, 62), (20, 30), (12, 58))):
        a = b + turn(112, 3, 9) @ np.array([-6.6, y, z])
        near = np.hypot(skin[:, 1] - (at[1] - 40 + h), skin[:, 2] - (at[2] - 74 + k))
        c = skin[near < 14]
        c = c[c[:, 0].argmin()]
        S.pipe([a + (c - a) * t - [0, 7 * t * (1 - t), 0] for t in np.linspace(0, 1, 24)], np.linspace(.05, .42, 24), line, 7)
        S.box(c, (2.6, 2.6, 2.6), 'torn', .3, R=W)
    for e in (-1, 1):
        S.mat('jet', (0, 0, 0), e=(3.5, 6.5, 10))
        S.ball(b + turn(112, 3, 9) @ np.array([-7.45, .1, e * .8]), .26, 'jet', 12)
    way = np.array([.26, -.50, -.70])
    S.sun(way, np.array([1., .92, .82]) * 14, .006, haze=False)
    S.sun((.8, .62, .1), np.array([.62, .42, .28]) * 1.1, .4, haze=False)
    for q, k in (((74, 6, 12), 9000), ((70, -9, -16), 7000), ((80, 16, -6), 6000)):  # it still burns inside
        S.lamp(at + W @ np.array(q, float), np.array([1, .30, .07]) * k, 2, haze=False)
    S.lamp(b + turn(112, 3, 9) @ np.array([-9.5, .3, 0]), np.array([.45, .75, 1.]) * 60, .5, haze=False)
    S.env = (.002, .0025, .004, .001, .0015, .002)

    def sky(w, h):
        D = rays(S.cam, w, h)
        n = kit.fbm((h, w), w / 1.9, 31)
        m = kit.fbm((h, w), w / 3.1, 12)
        cloud = np.clip(n * 1.7 - .62, 0, 1)[..., None] * np.array([.030, .040, .050]) + np.clip(m * 1.8 - .85, 0, 1)[..., None] * np.array([.085, .040, .022])
        c, a = planet(D, (9000, -6500, 2600), 5600, -way, [(.02, .018, .016), (.07, .05, .036), (.13, .095, .07)], air=(.42, .24, .12), seed=15)
        return (stars(w, h, 11, 1.3, .8) + cloud) * (1 - a[..., None]) + c * 1.1
    return sky, dict(ex=1.2, glow=.16, sat=1.05, dark=.5)


def delegate(S):
    """The hall after the vote: the lamps of the seats still show who wanted the war."""
    S.look((-9.4, 1.7, .4), (9, 2.1, 0), 40, lens=.012, focus=9.7)
    wood = S.mat('wood', (.16, .085, .05), 'paint', .42, 0, scale=1.6, bump=.3, wear=.1)
    dark = S.mat('dark', (.085, .085, .095), 'paint', .5, .2, scale=2, bump=.3, wear=.3)
    brass = S.mat('brass', (.36, .24, .11), 'paint', .32, .9, scale=.6, wear=.2)
    S.mat('floor', (.060, .058, .060), 'floor', .22, 0, scale=1.5)
    S.mat('seat', (.14, .03, .025), 'cloth', .8, scale=.4, bump=.5)
    S.mat('drape', (.16, .03, .026), 'cloth', .9, scale=2, bump=.4)
    S.quad((-16, 0, 30), (34, 0, 30), (34, 0, -30), (-16, 0, -30), 'floor')
    r = rng(8)
    war, peace = np.array([1., .36, .08]), np.array([.10, .85, 1.])
    S.mat('war', (0, 0, 0), e=war * 3.2)
    S.mat('peace', (0, 0, 0), e=peace * 3.0)
    S.mat('off', (.02, .02, .02))
    for i in range(8):  # rows of desks around the floor, each one higher
        R, y = 8.2 + 2.05 * i, .46 * i
        n = int(R * 1.75)
        A = np.linspace(-82, 82, n + 1)
        for j in range(n):
            a = (A[j] + A[j + 1]) / 2
            if min(abs(a), abs(abs(a) - 41)) < 26 / R:
                for k in range(2):  # the ways up between the blocks
                    S.box(rot((0, 1, 0), a) @ np.array([R - .3 + .62 * k, y - .23 * (1 - k), 0]) if i else (99, -9, 0), (.8, .23, R * np.radians(A[1] - A[0]) + .02), dark, .01, R=rot((0, 1, 0), a))
                continue
            T = rot((0, 1, 0), a)
            w = R * np.radians(A[1] - A[0])
            S.box(T @ np.array([R + .55, y / 2 - .02, 0]), (2.1, y + .04, w + .03), dark, .01, R=T)
            S.box(T @ np.array([R - .10, y + .43, 0]), (.07, .86, w - .015), wood, .012, R=T)
            S.box(T @ np.array([R + .12, y + .875, 0]), (.52, .045, w - .006), wood, .012, R=T @ rot((0, 0, 1), 5))
            S.box(T @ np.array([R - .145, y + .80, 0]), (.02, .022, w), brass, .004, R=T)
            S.box(T @ np.array([R + .92, y + .47, 0]), (.50, .10, w * .72), 'seat', .04, R=T)
            S.box(T @ np.array([R + 1.16, y + .86, 0]), (.11, .78, w * .72), 'seat', .04, R=T @ rot((0, 0, 1), -9))
            q = r.random()
            c = 'war' if q < .74 else 'peace' if q < .90 else 'off'
            S.box(T @ np.array([R - .145, y + .60, 0]), (.03, .055, .20), c, .006, R=T)
            if c != 'off' and (j + i) % 3 == 0:
                S.lamp(T @ np.array([R - .30, y + .60, 0]), (war if c == 'war' else peace) * .16, .06, haze=False)
    for a in np.arange(-84, 85, 12):  # the wall: tall piers with cloth between them
        T = rot((0, 1, 0), a)
        S.box(T @ np.array([25.6, 7, 0]), (1.1, 15, 1.0), dark, .08, R=T)
        T = rot((0, 1, 0), a + 6)
        for k in np.linspace(-1.55, 1.55, 11):
            S.pipe([T @ np.array([26.0 + .1 * np.sin(k * 9), h, k]) for h in (3.7, 9, 13.5)], .17, 'drape', 10)
    for q, h, w in ((25.8, 14.2, 1.2), (19.5, 15.3, .9), (13, 16.2, .8), (6.4, 16.7, .7)):
        for a in np.arange(-88, 89, 4):
            S.box(rot((0, 1, 0), a) @ np.array([q, h, 0]), (.7, w, q * .072), dark, .02, R=rot((0, 1, 0), a))
    for a in np.arange(-84, 85, 12):
        T = rot((0, 1, 0), a)
        S.pipe([T @ np.array(p) for p in ((25.6, 14, 0), (19.5, 15.2, 0), (13, 16.1, 0), (6.4, 16.6, 0))], .22, dark, 8)
    # one person at the stand, in the only light
    S.box((1.15, .55, 0), (.42, 1.1, .74), wood, .03)
    S.box((1.05, 1.13, 0), (.60, .05, .92), wood, .015, R=rot((0, 0, 1), 9))
    S.box((.76, 1.09, 0), (.02, .025, .92), brass, .004)
    for k in (0, 1, 2):
        S.pipe([(.25 + .0 * k, .012 + .02 * k, 0), (.25, .03 + .02 * k, 0)], 1.9 - .3 * k, dark, 64)
    S.man('w3', 'standA', 1.1, at=(.42, .07, 0), yaw=0, tint=(.034, .036, .045), look=[9, 2.4, .4], hands=[dict(p=[.34, 1.03, .30], d=[.95, -.1, -.15], n=[0, -1, 0], k=1), dict(p=[.34, 1.03, -.30], d=[.95, -.1, .15], n=[0, -1, 0], k=1)])
    S.spot((3.4, 16.5, -2.2), (.35, 0, .1), np.array([1., .90, .76]) * 3600, 13, .35, .22)
    S.spot((12, 16, 0), (17, 2, 0), np.array([.40, .55, .80]) * 900, 150, .8, .4, haze=False)
    S.env = (.004, .004, .005, .005, .006, .009)
    S.mist(.013, (.95, .95, 1), .30, reach=40)
    return (lambda W, H: np.zeros((H, W, 3))), dict(ex=2.2, glow=.15, sat=1.05, dark=.5)


def custom(S):
    """Nobody yet: a suit waits on its hook under one lamp."""
    S.look((-4.4, 1.35, .25), (4, 1.02, .1), 34, lens=.014, focus=6.2)
    steel = S.mat('steel', (.10, .105, .112), 'paint', .5, .4, scale=1.3, bump=.5, wear=.7)
    dark = S.mat('dark', (.034, .037, .042), 'paint', .5, .3, scale=.9, bump=.4, wear=.8)
    S.mat('floor', (.055, .057, .062), 'floor', .30, .2, scale=1.1)
    S.mat('bag', (.085, .076, .052), 'cloth', .9, scale=.5, bump=.3)
    S.quad((-8, 0, 9), (3, 0, 9), (3, 0, -9), (-8, 0, -9), 'floor')
    S.box((-2, 3.55, 0), (12, .2, 18), dark, .01)
    S.box((2.55, 1.7, 0), (.2, 3.6, 18), dark, .02)
    r = rng(6)
    for i in range(-4, 5):  # a row of open places for suits
        z = i * 1.42
        for e in (-1, 1):
            S.box((1.75, 1.45, z + e * .68), (1.4, 2.9, .07), steel, .02)
        S.box((1.75, 2.86, z), (1.4, .10, 1.42), steel, .02)
        S.box((1.75, .07, z), (1.4, .14, 1.30), dark, .02)
        S.box((2.38, 1.45, z), (.08, 2.7, 1.28), dark, .02)
        for q in (-.36, .36):
            S.box((2.30, 1.5, z + q), (.06, 2.5, .07), steel, .01)
        S.pipe([(2.3, 2.42, z), (1.62, 2.42, z), (1.58, 2.30, z)], .024, steel, 10)
        S.box((1.03, 2.86, z), (.03, .13, .62), 'steel', .006)
        for k in range(3):
            S.pipe([(2.2, .3 + .02 * k, z - .5 + .04 * k), (2.24, 1.4, z - .52 + .05 * k), (2.2, 2.7, z - .48 + .05 * k)], .014, dark, 7)
        c = np.array([1, .10, .04]) if i else np.array([.25, 1., .55])
        S.mat(f'l{i}', (0, 0, 0), e=c * (1.0 if i else 2.4))
        S.box((1.02, 1.55, z + .68), (.02, .05, .022), f'l{i}', .003)
    S.ship('a', R=turn(180), at=(1.62, .33, 0), plate=.3, tint=1.0, made=('suit', 'a:exu:suit:stand:.2'))
    S.box((1.78, 1.45, 0), (.10, .10, 1.2), steel, .02)
    S.mat('neck', (.20, .195, .18), 'cloth', .75, scale=.2, bump=.1)  # the neck of the suit: folds of cloth and one ring, so that the helmet sits on it
    S.pipe([(1.608, 1.825 + .0125 * k, -.008) for k in range(11)], [.128 if k % 2 else .114 for k in range(11)], 'neck', 28)
    S.pipe([(1.608, 1.938, -.008), (1.608, 1.962, -.008)], .131, steel, 28)
    S.box((-.05, .24, 1.05), (.42, .05, 1.5), steel, .015)
    for e in (-1, 1):
        S.box((-.05, .12, 1.05 + e * .6), (.36, .24, .05), steel, .01)
    bag(S, (-.02, .43, 1.00), 84, 'bag')
    for y in (3.32, 3.2):
        S.pipe([(.9 if y > 3.3 else -.8, y, q) for q in np.linspace(-9, 9, 5)], .07 if y > 3.3 else .045, steel, 12)
    for x in np.arange(-6, 1, 1.5):
        S.box((x, 3.40, 0), (.12, .16, 18), steel, .02)
    S.box((.62, 3.24, 0), (.30, .10, .56), steel, .02)
    S.mat('bulb', (0, 0, 0), e=(5.4, 4.7, 3.7))
    S.box((.62, 3.185, 0), (.20, .02, .44), 'bulb', .004)
    S.spot((.62, 3.15, 0), (1.32, 0, 0), np.array([1., .88, .70]) * 48, 84, .6, .10)
    S.lamp((-4.5, 2.6, -5), np.array([.20, .42, .70]) * 34, .5, haze=False)
    S.lamp((-2.2, 2.7, 2.8), np.array([1., .62, .34]) * 1.6, .2, haze=False)
    S.env = (.004, .005, .0065, .004, .005, .007)
    S.mist(.022, (.95, .96, 1), .35, reach=14)
    return (lambda W, H: np.zeros((H, W, 3))), dict(ex=1.6, glow=.14, sat=1.05, dark=.55)


SCENES = dict(officer=officer, volunteer=volunteer, surveyor=surveyor, tow=tow, delegate=delegate, custom=custom)


def room(S):
    """The dark hall where a job is chosen: a great window (a hole, the page shows the job in it), one person who looks up at it. The page lets a ship float on each side.
    Its light is white: the page gives it the colour of the picture. 2560 x 1080; the middle 1920 are the page"""
    S.look((-8, 2.35, 0), (0, 2.35, 0), 44.2)
    wall = S.mat('wall', (.10, .105, .115), 'plain', .5, .3)
    trim = S.mat('trim', (.24, .25, .27), 'plain', .34, .5)
    S.mat('floor', (.05, .052, .058), 'floor', .27, .2, scale=2.4)
    y0, y1, z1, c = .78, 6.42, 5.79, .95  # the window, with cut corners
    hole = [(y0, -z1 + c), (y0, z1 - c), (y0 + c, z1), (y1 - c, z1), (y1, z1 - c), (y1, -z1 + c), (y1 - c, -z1), (y0 + c, -z1)]

    def ring(x0, k0, x1, k1, m, square=False):  # from one outline to a larger one
        m0 = np.array(hole)
        mid = m0.mean(0)
        a, b = mid + (m0 - mid) * (1 + np.array(k0) / (m0.max(0) - mid)), mid + (m0 - mid) * (1 + np.array(k1) / (m0.max(0) - mid))
        for i in range(8):
            j = (i + 1) % 8
            S.quad((x0, *a[i]), (x0, *a[j]), (x1, *b[j]), (x1, *b[i]), m)
    ring(7.0, (0, 0), 6.86, (.05, .05), trim)
    ring(6.86, (.05, .05), 6.30, (.30, .30), wall)
    ring(6.30, (.30, .30), 6.30, (.38, .38), trim)
    ring(6.30, (.38, .38), 6.42, (.50, .50), wall)
    ring(6.42, (.50, .50), 6.42, (30, 30), wall)
    S.quad((-12, 0, 24), (6.5, 0, 24), (6.5, 0, -24), (-12, 0, -24), 'floor')
    for z in (-13.4, -10.6, -7.7, 7.7, 10.6, 13.4):
        S.box((6.1, 4.5, z), (.7, 9, .42), wall, .06)
    S.man('m2', 'standA', .6, at=(0, 0, 0), yaw=-34, tint=(.05, .05, .055), tall=1, flex=dict(neck=.35, head=.5))  # the chin goes up
    S.pane((9.5, 3.9, 0), (-1, 0, 0), (7.4, 3.6), np.array([1, 1, 1.]) * 2.6, haze=False)
    S.spot((.9, 8.5, 0), (.05, 1.6, 0), np.array([1, 1, 1.]) * 130, 9, .8, .25, haze=False)  # an edge of light on head and shoulders
    S.env = (.003, .003, .0035, .004, .0045, .005)
    return None, dict(ex=1.0, glow=.05, sat=1., dark=0, grain=0)


SCENES['room'] = room


def sky(work, W=2560, H=1440):
    """space alone, with the edge of a world below: what the window shows before there is a job. No light to compute"""
    D = rays([0, 0, 0, 1, 0, 0, 0, 1, 0, 40], W, H)
    n, m = kit.fbm((H, W), 900, 4), kit.fbm((H, W), 520, 9)
    cloud = np.clip((n - .47) * 3.2, 0, 1)[..., None] * np.array([.030, .013, .010]) + np.clip((m - .5) * 3, 0, 1)[..., None] * np.array([.006, .015, .028])
    p, c = planet(D, (9, -10.05, 0), 7.35, (.93, .52, -.12), ((.010, .013, .018), (.03, .035, .042)), air=(.20, .42, .78), seed=6, night=0)
    kit.film((stars(W, H, 11, 1.9, 1.5) + cloud) * (1 - c[..., None]) + p, work / 'sky.png', ex=1.25, glow=.22, sat=1.05, dark=.25, grain=.008)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('names', nargs='+', choices=[*SCENES, 'sky', 'all'])
    p.add_argument('--work', type=Path, required=True)
    p.add_argument('--three', type=Path, required=True)
    p.add_argument('--size', default='2560x1440')
    p.add_argument('--spp', type=int, default=96)
    p.add_argument('--again', action='store_true')
    p.add_argument('--out')
    o = p.parse_args()
    w = o.work.resolve()
    w.mkdir(parents=True, exist_ok=True)
    W, H = (int(x) for x in o.size.split('x'))
    for c, n in (('trace', '-lm -lpthread'), ('quiet', '-lm -lpthread')):
        if not (w / c).exists() or (w / c).stat().st_mtime < (HERE / f'{c}.c').stat().st_mtime:
            subprocess.run(['gcc', '-O3', '-march=native', '-ffast-math', '-w', '-o', w / c, HERE / f'{c}.c', *n.split()], check=True)
    if {'sky', 'all'} & set(o.names):
        sky(w)
    for n in SCENES if 'all' in o.names else [n for n in o.names if n != 'sky']:
        S = Scene(w, o.three.resolve())
        back, look = SCENES[n](S)
        raw, still = w / f'{n}-{W}.raw', w / f'{n}-{W}.f32'
        if not o.again:
            S.write(w / n)
            subprocess.run([w / 'trace', w / n, str(W), str(H), str(o.spp), raw], check=True)
            subprocess.run([w / 'quiet', raw, str(W), str(H), still], check=True)
            raw.unlink()
        a = np.fromfile(still, 'f4').reshape(H, W, 4)
        if back:
            kit.film(a[..., :3] + a[..., 3:] * back(W, H), o.out or w / f'{n}.jpg', **look)
        else:
            k = 1 - a[..., 3:].clip(0, 1)
            p = kit.film(a[..., :3] / np.maximum(k, .02), w / f'{n}.jpg', **look)
            Image.fromarray((np.concatenate([p, k], -1) * 255 + .5).astype('u1')).save(o.out or w / f'{n}.webp', quality=88, method=6)


if __name__ == '__main__':
    main()
