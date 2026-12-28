#!/usr/bin/env python3
"""Pictures of the lives that a new captain can have (previews/westerlund/stills/lives/), drawn with the ships and people of the game.

  python lives.py officer|volunteer|surveyor|tow|delegate|custom --work DIR --three FILE [--size 2560x1440] [--spp 96] [--again]

Steps: the scene (this file, kit.py), models of the game (export.mjs), light (trace.c), noise out (quiet.c), film (kit.py). --again: only the film step of the last render.
Needs numpy, Pillow, gcc, node. --three: a module with the maths of three 0.187 (its own three.module.js will do). DIR stays outside this repo. Output: DIR/<name>.jpg
"""
import argparse
import subprocess
from pathlib import Path

import numpy as np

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
    S.look((-6.6, 1.62, .35), (4, 2.02, .1), 36, lens=.012, focus=8.6)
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


SCENES = dict(officer=officer)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('names', nargs='+', choices=[*SCENES, 'all'])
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
    for n in SCENES if 'all' in o.names else o.names:
        S = Scene(w, o.three.resolve())
        sky, look = SCENES[n](S)
        raw, still = w / f'{n}-{W}.raw', w / f'{n}-{W}.f32'
        if not o.again:
            S.write(w / n)
            subprocess.run([w / 'trace', w / n, str(W), str(H), str(o.spp), raw], check=True)
            subprocess.run([w / 'quiet', raw, str(W), str(H), still], check=True)
            raw.unlink()
        a = np.fromfile(still, 'f4').reshape(H, W, 4)
        kit.film(a[..., :3] + a[..., 3:] * sky(W, H), o.out or w / f'{n}.jpg', **look)


if __name__ == '__main__':
    main()
