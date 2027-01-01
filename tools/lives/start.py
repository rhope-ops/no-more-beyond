"""The views of the new game (previews/westerlund/stills/start/): the home world of a faction, its capital, the bay of the capital with what is outside it, and the six jobs of the Union.

  python start.py NAME ... --work DIR --three FILE [--earth DIR] [--draft] [--out DIR]

NAME: home-F, capital-F, near-F, bay-F (F: exu, spc, mma), job-L (L: officer, volunteer, surveyor, tow, delegate, custom), or all. --three: as in lives.py. --earth: the maps for home-exu, see earth.py.
Steps as in lives.py. DIR stays outside this repo. --out (previews/westerlund/stills/start): writes the files that the page takes. The eye: x forward, y up, z right, 40 degrees high; the same for every view of the sky.
A sky picture is 4:3: its first 9/16 are the page, and the rest is seen when the eye is in the bay.
"""
import argparse
import json
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image

import earth
import kit
import lives
from kit import Scene, f3, rot, turn

HERE = Path(__file__).resolve().parent
rng = np.random.default_rng
FOV, PITCH, ALT = 40, -13.2, .16  # ALT: how high the eye floats over the world, in radii of the world
SUN = (62, -14)  # the sun: to the right of the view, and under the level of the eye
CITY = {'exu': 'exu/K/colony1', 'spc': 'spc/K/colony1', 'mma': 'mma/K/colony1'}
MODELS = [*CITY.values(), 'cng/O/ship1', *(f'exu/P/{n}' for n in ('ship1', 'ship2', 'role1', 'role3', 'craft3', 'craft4'))]


def cam(H):
    """the view of the page: H rows"""
    return [0, 0, 0, 1, np.tan(np.radians(PITCH)), 0, 0, 1, 0, FOV]


def below(W, H):
    """for a picture that goes on below the page: rows of a full picture around the same middle, and its angle"""
    h = W * 9 / 16
    e = int(2 * H - h)
    return e, np.degrees(2 * np.arctan(np.tan(np.radians(FOV / 2)) * e / h))


def sunway(a=SUN[0], b=SUN[1]):
    a, b = np.radians(a), np.radians(b)
    return np.array([np.cos(a) * np.cos(b), np.sin(b), np.sin(a) * np.cos(b)])


WAY = -sunway()


def hexc(h):
    return (np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255) ** 2.2


def extras(S, ident, size=1.0, R=None, at=(0, 0, 0), lamp=1.0, day=1.0, glass=0.82):
    """the land and the glass of a colony, that the game draws with shaders of their own"""
    R = np.eye(3) if R is None else R
    for j, e in enumerate(json.load(open(S.work / f"{ident.replace('/', '-')}.json"))):
        if e['kind'] == 'traffic':
            continue
        M = np.array(e['m']).reshape(4, 4).T
        L = np.array(e['line'] if 'line' in e else [], float)
        if not len(L):
            print('flat', e)
            continue
        n = max(8, int(e.get('n', 60) * e['arc'] * 2))
        A = (e['a0'] + np.linspace(0, 1, n + 1) * e['arc']) * 2 * np.pi
        if e['kind'] == 'land':
            q = []
            for a, b in zip(L[:-1], L[1:]):
                m = max(1, int(np.hypot(*b - a) / 18))
                q += [a + (b - a) * t / m for t in range(m)]
            L = np.array(q + [L[-1]])
        P = np.stack([np.repeat(L[:, 0][:, None], n + 1, 1), L[:, 1][:, None] * np.cos(A), L[:, 1][:, None] * np.sin(A)], -1)
        P = P @ M[:3, :3].T + M[:3, 3]
        f = lambda q: np.concatenate([np.stack([q[:-1, :-1], q[1:, 1:], q[:-1, 1:]], 2).reshape(-1, 3, *q.shape[2:]), np.stack([q[:-1, :-1], q[1:, :-1], q[1:, 1:]], 2).reshape(-1, 3, *q.shape[2:])])
        T = f(P)
        if e['kind'] == 'glass':
            if 'glass' not in S.names:
                S.mat('glass', (0.1, 0.13, 0.15), 'plain', 0.06, 0.2, through=glass)
            S.add(T * size, 'glass', R=R, at=at)
        else:
            k = f'land{j}{ident}'
            h = f3(np.stack([P[..., 0] / e['tile'] * 3, A[None] * np.ones((len(L), 1)) * 4, P[..., 0] * 0 + e['seed']], -1), 5, int(e['seed'] * 7))
            w = f3(np.stack([P[..., 0] / e['tile'] * 7, A[None] * np.ones((len(L), 1)) * 9, P[..., 0] * 0 + e['seed'] + 9], -1), 4, 3)
            c = hexc(e['tone'])[None, None] * (1 - w[..., None]) + hexc(e['wood']) * w[..., None]
            c = np.where((w < 0.42)[..., None], hexc(e['field']), c)
            sea = h < e['sea'] + 0.06
            c = np.where(sea[..., None], np.array([0.02, 0.07, 0.1]), c)
            tc = f(c).mean(1)
            town = f((f3(np.stack([P[..., 0] / e['tile'] * 5, A[None] * np.ones((len(L), 1)) * 7, P[..., 0] * 0 + 3.3], -1), 4, 11) > 0.7 - 0.3 * e['town']) & ~sea).mean(1)
            S.mat(k, (1, 1, 1), 'cloth', 0.9, scale=20, bump=0)
            S.add(T * size, k, R=R, at=at)
            S.tris[-1][:, 24:27] = tc * day
            q = town > 0.5
            if q.any():
                lc = hexc(e['lamp']) * lamp
                S.mat(k + 't', (0.05, 0.05, 0.05), 'plain', 0.8, e=lc)
                lots = rng(j)
                cen = T[q].mean(1)
                nn = np.cross(T[q][:, 1] - T[q][:, 0], T[q][:, 2] - T[q][:, 0])
                nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-09
                ax = T[q].mean(1) * [0, 1, 1] - M[:3, 3] * [0, 1, 1]
                nn *= np.sign(-(nn * ax).sum(1))[:, None]
                out = []
                for _ in range(7):
                    b = lots.dirichlet([1, 1, 1], len(cen))
                    p = (T[q] * b[..., None]).sum(1) + nn * 1.2
                    u = np.cross(nn, [1, 0, 0])
                    u /= np.linalg.norm(u, axis=1, keepdims=True) + 1e-09
                    s = lots.uniform(0.6, 2.4, (len(cen), 1))
                    x = np.array([1, 0, 0.0])
                    out += [np.stack([p - u * s - x * s, p + u * s - x * s, p + x * s * 1.4], 1)]
                S.add(np.concatenate(out) * size, k + 't', R=R, at=at)


def trace(S, n, W, H, spp):
    """light, then the noise out. n: name of the scene. gives colour and what is empty"""
    d = S.work
    S.write(d / n)
    raw, still = d / f'{n}.raw', d / f'{n}.f32'
    subprocess.run([d / 'trace', d / n, str(W), str(H), str(spp), raw], check=True, stdout=subprocess.DEVNULL)
    subprocess.run([d / 'quiet', raw, str(W), str(H), still], check=True, stdout=subprocess.DEVNULL)
    raw.unlink()
    return np.fromfile(still, 'f4').reshape(H, W, 4)


def layer(a, f, ex, solid=False):
    """film on black, then what is dark and empty becomes clear. solid: only what a ray found is there; else a glow keeps its light too"""
    k = 1 - a[..., 3:].clip(0, 1)
    if solid:
        p = kit.film(a[..., :3] / np.maximum(k, .02), f, ex=ex, glow=.12 if ex > 1 else .05, sat=1.05 if ex > 1 else 1., dark=0, grain=0)
    else:
        p = kit.film(a[..., :3], f, ex=ex, glow=.2, sat=1.08, dark=0, grain=0)
        k = np.maximum(k, p.max(-1, keepdims=True))
        k = np.where(k < .012, 0, k)
        p = np.clip(p / np.maximum(k, 1 / 255), 0, 1)
    return Image.fromarray((np.concatenate([p, k], -1) * 255 + .5).astype('u1'))


# ---------- the worlds
def home_exu(S, W, H):
    """Earth at night, with the first sun on its edge"""
    e, t = below(W, H)
    c = cam(W * 9 / 16)
    c[9] = t
    g, a = earth.globe(kit.rays(c, W * 2, e * 2)[(e - H) * 2:], cam(W * 9 / 16), W * 9 // 16, (26, 12), ALT, 350, *SUN)
    return kit.stars(W, H, 11, 1.6, 1.5) * (1 - a[..., None]) + g, dict(ex=1.5, glow=.2, sat=1.05)


def lamps(W0, H0, seed=3, n=9000):
    """the Guild has no home world: its families drift. Lamps of their ships, as low as a world would lie"""
    r = rng(seed)
    H = H0
    h0 = W0 * 9 / 16
    o = np.array([0, 1.16, 0.0])
    a = np.zeros((H, W0, 3))
    q = cam(h0)
    f = np.array(q[3:6]) / np.linalg.norm(q[3:6])
    ri = np.cross(f, [0, 1, 0])
    ri /= np.linalg.norm(ri)
    up = np.cross(ri, f)
    t = np.tan(np.radians(FOV / 2))
    fam = [(r.uniform(-1.1, 1.1), r.uniform(0.05, 0.62), r.uniform(0.02, 0.1)) for _ in range(46)]
    P = []
    for _ in range(n):
        if r.random() < 0.72:
            az, d, s = fam[int(r.integers(46))]
            az += r.normal(0, s)
            d += r.normal(0, s * 0.45)
        else:
            az, d = (r.uniform(-1.5, 1.5), r.uniform(0.02, 0.66))
        P.append((np.sin(d) * np.cos(az), np.cos(d) + abs(r.normal(0, 0.006)), np.sin(d) * np.sin(az)))
    P = np.array(P) - o
    z = P @ f
    ok = z > 0.02
    P = P[ok]
    z = z[ok]
    x = (P @ ri / z / t / (16 / 9) + 1) / 2 * W0
    y = (1 - P @ up / z / t) / 2 * h0
    b = 0.02 / z ** 1.5 * np.exp(r.normal(0, 0.8, len(z)))
    s = W0 / 2560
    col = np.where(r.random(len(z))[:, None] < 0.82, [1.0, 0.6, 0.26], np.where(r.random(len(z))[:, None] < 0.5, [0.35, 0.95, 0.75], [1.0, 0.25, 0.12]))
    for X, Y, B, C, Z in zip(x, y, b, col, z):
        w = (0.8 + 0.055 / Z) * s + 0.25
        K = int(w * 3) + 1
        X0, Y0 = (int(X), int(Y))
        if X0 < K or Y0 < K or X0 >= W0 - K or (Y0 >= H - K):
            continue
        g = np.arange(-K, K + 1)
        e = np.exp(-((g - (X - X0))[None] ** 2 + (g - (Y - Y0))[:, None] ** 2) / (2 * w * w))
        a[Y0 - K:Y0 + K + 1, X0 - K:X0 + K + 1] += e[..., None] * C * B * 9
    return a + kit.wide(a, 60 * s) * 0.8 + kit.wide(a, 200 * s) * 0.4


def home_spc(S, W, H):
    return kit.stars(W, H, 11, 1.6, 1.5) + lamps(W, H) * .8, dict(ex=1.5, glow=.2, sat=1.05)


def home_mma(S, W, H):
    """the Reach has no home world: the back of its living ship, seen as if it were land"""
    e, t = below(W, H)
    R, eye, q = turn(-90), np.array([-650, 1740, 1650.]), cam(1)
    S.ship(CITY['mma'], plate=100, rooms=30, glow=1.0, R=R, at=-R @ eye)
    S.look(q[:3], q[3:6], t)
    S.sun(-sunway(78, 6), np.array([1, .74, .52]) * 8, .01, haze=False)
    S.sun((-.6, -1, -.5), np.array([.7, .25, .12]) * .25, .7, haze=False)
    S.env = (.03, .012, .008, .010, .008, .012)
    a = trace(S, 'home-mma', W, e, 20)[e - H:]
    return a[..., :3] + a[..., 3:] * kit.stars(W, H, 11, 1.6, 1.5), dict(ex=1.3, glow=.15)


# ---------- the capitals: at, turn, tilt to us; k: the sun, fill: the light of the world below, env: the light from everywhere
CAPITAL = {
    'exu': dict(at=(7200, -3130, 0), way=(40, 0, -6), k=1.5, fill=4, env=1.9, lamp=1.2),
    'spc': dict(at=(5300, -2280, 0), way=(35, 0, 0), k=2.6, fill=5, env=3.2, lamp=1.6),
    'mma': dict(at=(5500, -2330, 60), way=(40, 0, 0), k=3.2, fill=4, env=1.4, lamp=1.2, warm=True),  # lit by its own kind, not by a blue world
}
# what can be seen of the capital from its own bay: the eye in the model, its turn, the sun
NEAR = {'exu': ((-1750, -760, 0), (0, -4), 6), 'spc': ((-1580, -110, 440), (0, 6), 15), 'mma': ((1500, 150, 0), (180, -1), 6)}


def city(S, ident, R, at, dark=False, **k):
    """dark: without its lit windows"""
    lit = np.fromfile(S.work / f"{ident.replace('/', '-')}.f32", 'f4').reshape(-1, 3, 13)[:, 0, 11] >= .5
    S.ship(ident, R=R, at=at, cut=(lambda c: ~lit) if dark else None, **k)
    extras(S, ident, R=R, at=at)


def capital(S, f, W, H, spp):
    o, ident = CAPITAL[f], CITY[f]
    a = np.fromfile(S.work / f"{ident.replace('/', '-')}.f32", 'f4').reshape(-1, 13)[:, :3]
    c = (a.max(0) + a.min(0)) / 2
    r = np.linalg.norm(a - c, axis=1).max()
    R = rot((0, 0, 1), -17) @ turn(*o['way'])
    city(S, ident, R, np.array(o['at']) - R @ c, plate=r / 25, rooms=r / 90, glow=o['lamp'])
    q = cam(H)
    S.look(q[:3], q[3:6], q[9])
    S.sun(WAY, np.array([1, .93, .84]) * 9 * o['k'], .01, haze=False)
    low, env = ((.9, .52, .30), (.07, .035, .022, .02, .016, .014)) if o.get('warm') else ((.25, .45, .8), (.02, .035, .07, .012, .016, .024))
    S.sun((.3, -1, .1), np.array(low) * .25 * o['fill'], .7, haze=False)
    if o.get('warm'):
        S.sun((.8, -.35, .5), np.array(low) * 2.2, .1, haze=False)
    S.env = tuple(np.array(env) * o['env'])
    return trace(S, f'capital-{f}', W, H, spp)


def embers(S, ident, R, at):
    """From inside, the windows of the living ship are large plates. Here each one becomes a few small lights that lie deep between the ribs, and together they light the bone"""
    a = np.fromfile(S.work / f"{ident.replace('/', '-')}.f32", 'f4').reshape(-1, 3, 13).astype('f8')
    g = a[a[:, 0, 11] >= .5][::2]
    r = rng(12)
    p = np.concatenate([(g[:, :, :3] * r.dirichlet([1, 1, 1], len(g))[..., None]).sum(1) for _ in range(3)])
    c = np.tile(g[:, 0, 6:9], (3, 1))
    p = p @ R.T + at
    d = np.linalg.norm(p, axis=1)
    ok = (d > 90) & (p[:, 0] > 0) & (r.random(len(p)) < .5)
    p, c, d = p[ok], c[ok], d[ok]
    for i, k in enumerate((1.6, .7, .3)):
        q = p[i::3] - p[i::3] / d[i::3, None] * 1.5
        S.mat(f'ember{i}', (0, 0, 0), e=tuple(np.array([1., .40, .13]) * 7 * k))
        w = r.uniform(.5, 1.25, (len(q), 1))
        y, z = np.array([0, 1., 0]), np.array([0, 0, 1.])
        S.add(np.concatenate([np.stack([q - y * w - z * w * .6, q + y * w - z * w * .6, q + y * w + z * w * .6], 1), np.stack([q - y * w - z * w * .6, q + y * w + z * w * .6, q - y * w + z * w * .6], 1)]), f'ember{i}')
    for x in np.arange(260, 2100, 260):  # what they give together, so that bone and flesh can be seen
        for e in (-1, 1):
            S.lamp((x, 40 - .05 * x, e * (70 + .06 * x)), np.array([1., .42, .17]) * 6.5e4, 24, haze=False, skip=30)


def near(S, f, W, H, spp):
    eye, way, sun = NEAR[f]
    R = turn(*way)
    city(S, CITY[f], R, -R @ np.array(eye, float), plate=100, rooms=30, glow=.22 if f == 'mma' else 1.2, dark=f == 'mma')
    if f == 'mma':
        embers(S, CITY[f], R, -R @ np.array(eye, float))
    S.look((0, 0, 0), (1, 0, 0), 40)
    S.sun(WAY, np.array([1, .93, .84]) * sun, .01, haze=False)
    S.sun((.3, -1, .1), np.array([.25, .45, .8]), .7, haze=False)
    S.env = tuple(np.array((.02, .035, .07, .012, .016, .024)) * 1.6) if f != 'mma' else (.15, .048, .026, .12, .040, .022)
    return trace(S, f'near-{f}', W, H, spp)


# ---------- the bays. White light: the page gives it the colour. 2560 x 1080; the middle 1920 are the page
def bay(S, kind='exu'):
    """The hall where a job is chosen: a bay with one wide opening and two pillars; the page shows space in it. One person looks out. White light: the page gives it the colour"""
    S.look((-8, 2.35, 0), (0, 2.35, 0), 44.2)
    wall = S.mat('wall', (0.1, 0.105, 0.115), 'plain', 0.5, 0.3)
    trim = S.mat('trim', (0.26, 0.27, 0.29), 'plain', 0.32, 0.5)
    S.mat('floor', (0.05, 0.052, 0.058), 'floor', 0.24, 0.2, scale=2.4)
    S.mat('line', (0.3, 0.31, 0.33), 'floor', 0.5, 0.1, scale=1.2)
    y0, y1, c, Z = (0.7, 6.62, 1.5, 13.6)
    for x0, x1, m in ((7.4, 6.5, wall),):
        hole = [(y0, -Z + c), (y0, Z - c), (y0 + c, Z), (y1 - c, Z), (y1, Z - c), (y1, -Z + c), (y1 - c, -Z), (y0 + c, -Z)]

        def ring(a0, g0, a1, g1, m):
            A = [(y + (g0 if y > 3.6 else -g0) * (1 if q in (0, 1, 4, 5) else 0), z + np.sign(z) * (g0 if q in (2, 3, 6, 7) else 0)) for q, (y, z) in enumerate(hole)]
            Bq = [(y + (g1 if y > 3.6 else -g1) * (1 if q in (0, 1, 4, 5) else 0), z + np.sign(z) * (g1 if q in (2, 3, 6, 7) else 0)) for q, (y, z) in enumerate(hole)]
            for i in range(8):
                j = (i + 1) % 8
                S.quad((a0, *A[i]), (a0, *A[j]), (a1, *Bq[j]), (a1, *Bq[i]), m)
        ring(7.4, 0, 7.3, 0.03, trim)
        ring(7.3, 0.03, 6.6, 0.1, wall)
        ring(6.6, 0.1, 6.6, 0.17, trim)
        ring(6.6, 0.17, 6.72, 0.24, wall)
        ring(6.72, 0.24, 6.72, 40, wall)
    S.quad((-14, 0, 30), (6.75, 0, 30), (6.75, 0, -30), (-14, 0, -30), 'floor')
    for e in (-1, 1):
        z = e * 5.05
        f = [(6.35, -0.24), (6.35, 0.24), (6.62, 0.36), (7.7, 0.36), (7.7, -0.36), (6.62, -0.36)]
        for i in range(6):
            a, b = (f[i], f[(i + 1) % 6])
            S.quad((a[0], -0.1, z + a[1]), (b[0], -0.1, z + b[1]), (b[0], 7.4, z + b[1]), (a[0], 7.4, z + a[1]), wall)
        for q in (-0.245, 0.245):
            S.box((6.36, 3.6, z + q), (0.035, 7.6, 0.035), trim, 0.01)
    for z in (-10.1, -5.05, 5.05, 10.1):
        S.box((0, 7.75, z), (13.4, 0.5, 0.46), wall, 0.05)
        S.box((0, 7.49, z), (13.4, 0.03, 0.1), trim, 0.01)
    for z in (-5.05, 5.05):
        S.quad((-9, 0.004, z - 0.05), (-9, 0.004, z + 0.05), (6.2, 0.004, z + 0.05), (6.2, 0.004, z - 0.05), 'line')
    S.quad((6.0, 0.004, -20), (6.0, 0.004, 20), (6.09, 0.004, 20), (6.09, 0.004, -20), 'line')
    if kind == 'spc':
        r = rng(9)
        for z in (-12.6, -9.2, -7.0, -3.1, -0.6, 1.9, 3.6, 7.6, 9.9, 12.4):
            S.box((6.66, 6.98 + r.normal(0, 0.03), z), (0.1, 0.55, 1.1 + 1.2 * r.random()), ('wall', 'trim')[int(r.random() < 0.3)], 0.01)
        for e in (-1, 1):
            for y in (1.7, 4.3):
                S.box((6.33, y + e * 0.25, e * 5.05), (0.05, 0.75 + 0.3 * r.random(), 0.56), 'trim' if y > 3 else 'wall', 0.01)
        for z in np.arange(-13, 13.1, 0.42):
            S.ball((6.6, 6.7, z), 0.028, 'trim', 6)
            S.ball((6.6, 0.62, z), 0.028, 'trim', 6)
        S.mat('bulb', (0, 0, 0), e=(3.4, 3.2, 3.0))
        P = [np.array([6.1, 6.75 - 0.42 * np.sin((z + 5) / 10 * np.pi) ** 2, z]) for z in np.linspace(-5, 5, 40)]
        S.pipe(P, 0.018, 'wall', 6)
        for q in P[3:-2:4]:
            S.ball(q - [0, 0.09, 0], 0.055, 'bulb', 8)
        S.pipe([(5.2, 1.0, z) for z in np.linspace(-13, 13, 9)], 0.03, 'trim', 8)
        for z in np.arange(-12, 12.1, 3):
            S.pipe([(5.2, 0, z), (5.2, 1.0, z)], 0.025, 'trim', 8)
    S.man('m2', 'standA', 0.6, at=(0, 0, 0), yaw=-34, tint=(0.05, 0.05, 0.055), tall=1, flex=dict(neck=0.35, head=0.5))
    S.pane((10.5, 4.4, 0), (-1, -0.12, 0), (12.8, 3.0), np.array([1, 1, 1.0]) * 1.7, haze=False)
    S.spot((0.9, 8.5, 0), (0.05, 1.6, 0), np.array([1, 1, 1.0]) * 130, 9, 0.8, 0.25, haze=False)
    S.env = (0.003, 0.003, 0.0035, 0.004, 0.0045, 0.005)
    return dict(ex=1.0)


def ribs(S):
    """The same place in a living ship: no frame and no people, only ribs, and what grows between them"""
    S.look((-8, 2.35, 0), (0, 2.35, 0), 44.2)
    bone = S.mat('bone', (0.3, 0.285, 0.26), 'stone', 0.55, scale=1.6, bump=0.35)
    flesh = S.mat('flesh', (0.055, 0.045, 0.043), 'stone', 0.42, scale=2.2, bump=0.8)
    gum = S.mat('gum', (0.1, 0.085, 0.08), 'stone', 0.36, scale=1.2, bump=0.6)
    r = rng(4)
    t = np.linspace(0, 2 * np.pi, 161)
    w = lambda t: 1 + 0.035 * np.sin(t * 5 + 1) + 0.02 * np.sin(t * 11)
    e = lambda k, x: np.stack([np.full_like(t, x), 3.66 + np.sign(np.sin(t)) * np.abs(np.sin(t)) ** 0.62 * (2.95 * w(t) + k), np.sign(np.cos(t)) * np.abs(np.cos(t)) ** 0.5 * (13.2 + k)], -1)
    L = [e(0, 7.5), e(0.1, 7.0), e(0.34, 6.6), e(0.8, 6.3), e(2.2, 6.0), e(40, 5.6)]
    for a, b, m in zip(L[:-1], L[1:], (gum, gum, gum, flesh, flesh)):
        q = np.concatenate([np.stack([a[:-1], a[1:], b[1:]], 1), np.stack([a[:-1], b[1:], b[:-1]], 1)])
        S.add(q, m)
    g = np.linspace(-30, 30, 121)
    x = np.linspace(-13, 6.4, 60)
    X, Z = np.meshgrid(x, g, indexing='ij')
    Yf = 0.16 * (f3(np.stack([X * 0.35, Z * 0.35, X * 0], -1), 4, 3) - 0.62) + 0.1 * np.exp(-((np.abs(Z) - 5) / 0.9) ** 2)
    f = lambda q: np.concatenate([np.stack([q[:-1, :-1], q[1:, 1:], q[:-1, 1:]], 2).reshape(-1, 3, 3), np.stack([q[:-1, :-1], q[1:, :-1], q[1:, 1:]], 2).reshape(-1, 3, 3)])
    S.add(f(np.stack([X, Yf - 0.02, Z], -1)), 'flesh')

    def rib(x0, z0, k, m='bone', R0=0.34):
        u = np.linspace(0, 1, 26)
        P = [np.array([x0 - 3.4 * k * v ** 2.2, -0.5 + 9.6 * v - 0.8 * v ** 4, z0 * (1 + 0.16 * np.sin(v * np.pi) - 0.72 * v ** 3.2)]) for v in u]
        S.pipe(P, R0 * (1.18 - 0.5 * u + 0.35 * np.exp(-u * 9)), m, 14)
    for s in (-1, 1):
        rib(6.35, s * 5.05, 0.35)
        rib(1.2, s * 12.2, 0.6, R0=0.5)
    S.pane((10.5, 4.4, 0), (-1, -0.12, 0), (12.8, 3.0), np.array([1, 1, 1.0]) * 1.7, haze=False)
    S.env = (0.003, 0.003, 0.0035, 0.004, 0.0045, 0.005)
    return dict(ex=1.0)


# ---------- the jobs of the Union, outside the middle field
def lights(S, k=1.0, key=(1, 0.93, 0.84), top=(0.25, 0.45, 0.8), t=0.5, env=1.0):
    S.sun(WAY, np.array(key) * 7 * k, 0.008, haze=False)
    S.sun((0.25, 1, 0.15), np.array(top) * t, 0.6, haze=False)
    S.env = tuple(np.array((0.01, 0.018, 0.034, 0.006, 0.008, 0.012)) * env)


def eye(S, deg=22, up=0.0):
    S.look((0, 0, 0), (1, up, 0), deg)


def officer(S):
    eye(S)
    for (x, y, z), yaw, i in (((1560, -70, -128), -118, 2), ((2450, 70, 60), -118, 3), ((3450, 240, 330), -118, 2), ((4800, 430, 700), -118, 3)):
        S.ship('exu/P/ship2', R=turn(yaw, 0, -9), at=(x, y, z), plate=8, tint=1.5, glow=2.2, lit=0.62)
    S.ship('exu/P/role1', R=turn(-122, 2, -12), at=(960, -128, 120), plate=4, tint=1.5, glow=2)
    S.sun((0.8, -0.5, 0.35), np.array([0.75, 0.85, 1.0]) * 1.9, 0.2, haze=False)
    lights(S, 1.3, t=0.55)
    return dict(ex=1.35)


def container(S, at, R, doors=1):
    """a freight container of 6.1 m: frame, ribbed walls, doors with their bars, a pale plate with its marks. doors: the end that they are at"""
    W, H, D = 6.06, 2.59, 2.44
    B = lambda c, s, m: S.box(at + R @ np.array(c, float), s, m, .01, R=R)
    B((0, 0, 0), (W - .14, H - .14, D - .14), 'panel')
    for y in (-1, 1):
        for z in (-1, 1):
            B((0, y * (H / 2 - .08), z * (D / 2 - .06)), (W, .16, .12), 'frame')
        for x in (-1, 1):
            B((x * (W / 2 - .06), y * (H / 2 - .08), 0), (.12, .16, D), 'frame')
    for x in (-1, 1):
        for z in (-1, 1):
            B((x * (W / 2 - .08), 0, z * (D / 2 - .08)), (.16, H, .16), 'frame')
            for y in (-1, 1):
                B((x * (W / 2 - .09), y * (H / 2 - .06), z * (D / 2 - .08)), (.2, .13, .19), 'steel')
    for x in np.arange(-W / 2 + .30, W / 2 - .2, .28):  # the ribs of the walls and of the roof
        for z in (-1, 1):
            B((x, 0, z * (D / 2 - .055)), (.13, H - .3, .05), 'panel')
        B((x, H / 2 - .05, 0), (.13, .04, D - .24), 'panel')
    e = doors * (W / 2 - .05)
    for z in (-.86, -.34, .34, .86):
        B((e + doors * .05, 0, z), (.05, H - .3, .05), 'steel')
        for y in (-.35, .5):
            B((e + doors * .06, y, z), (.05, .07, .22), 'steel')
    B((e, 0, 0), (.05, H - .3, .03), 'dark')
    for z in (-1, 1):
        B((-1.75, .62, z * (D / 2 - .02)), (1.5, .42, .03), 'plate')
        B((2.35, -.55, z * (D / 2 - .02)), (.55, .75, .03), 'plate')


def volunteer(S):
    """A freighter loads at a pier: rows of containers behind it, and a crane that lifts one over"""
    S.look((0, 11.5, 0), (100, -1.5, .4), 22)
    r = rng(5)
    S.mat('steel', (.15, .14, .13), 'paint', .5, .5, scale=1.4, bump=.3, wear=.7)
    S.mat('dark', (.045, .043, .042), 'paint', .6, .3, scale=2, bump=.2, wear=.6)
    S.mat('deck', (.10, .095, .09), 'paint', .5, .3, scale=5, bump=.15, wear=.7)
    S.mat('panel', (.115, .072, .048), 'paint', .62, .25, scale=1.6, bump=.2, wear=.5)
    S.mat('frame', (.075, .050, .035), 'paint', .6, .3, scale=1., bump=.2, wear=.9)
    S.mat('plate', (.30, .28, .24), 'paint', .6, .1, scale=.8, wear=.8)
    R, am = turn(-78), np.array([1., .56, .24])
    P = lambda p: np.array([78., 0, .6]) + R @ np.array(p, float)
    B = lambda c, s, m, b=.05: S.box(P(c), s, m, b, R=R)
    S.ship('exu/P/craft4', R=R, at=P((1.5, 3.3, 0)), plate=4.5, tint=1.15, glow=1.8)
    # the pier behind and below it: deck, edge, and blocks of containers with a way between them
    B((0, -9.2, -21), (150, .8, 24), 'deck')
    B((0, -9.1, -8.9), (150, 1.5, .5), 'steel')
    for x in np.arange(-72, 73, 4.):
        B((x, -8.2, -9.1), (.1, 1.1, .1), 'dark')
    B((0, -7.65, -9.1), (146, .07, .07), 'dark')
    for k, x in enumerate(np.arange(-58.5, 60, 6.5)):
        if k % 4 == 3:
            continue
        for q, z in enumerate((-17.2, -19.9, -22.6, -25.3)):
            for y in range((2, 2, 2, 3)[q] - int(r.random() < .22)):
                container(S, P((x + r.normal(0, .03), -7.5 + 2.62 * y, z + r.normal(0, .02))), R, 1 if r.random() < .5 else -1)
    S.mat('lampA', (0, 0, 0), e=tuple(am * 24))
    for x in np.arange(-52, 60, 13.):
        S.pipe([P((x, -9, -14.2)), P((x, 2.6, -14.2))], .13, 'dark', 8)
        B((x, 2.7, -14.9), (.4, .2, 2.2), 'dark')
        B((x, 2.57, -15.4), (.34, .05, .9), 'lampA', .01)
        S.spot(P((x, 2.4, -15.3)), P((x, -9, -17.5)), am * 720, 118, .8, .2, haze=False)
    # the crane: a portal on the pier with a beam that goes out over the ship
    cx = 9.5
    for e in (-4.4, 4.4):
        for z in (-12.4, -28.5):
            S.pipe([P((cx + e, -9, z)), P((cx + e * .8, 14.2, z))], .42, 'steel', 8)
        S.pipe([P((cx + e, -8, -12.4)), P((cx + e * .8, 13, -28.5))], .16, 'steel', 6)
        B((cx + e * .8, 14.6, -11), (.7, 1.1, 38), 'steel')
        for z in np.arange(-29, 7, 3.):
            S.pipe([P((cx + e * .8, 15.1, z)), P((cx + e * .8, 16.6, z + 1.5)), P((cx + e * .8, 15.1, z + 3))], .08, 'steel', 6)
        S.pipe([P((cx + e * .8, 16.6, -28)), P((cx + e * .8, 16.6, 6))], .1, 'steel', 6)
    B((cx, 14.3, 0), (8.2, .8, 3.4), 'dark')  # the trolley, its lines, the frame that holds the box
    B((cx, 9.55, 0), (6.1, .28, 2.3), 'steel')
    for x in (-2.7, 2.7):
        for z in (-1, 1):
            S.pipe([P((cx + x, 9.6, z)), P((cx + x * .8, 14, z))], .035, 'steel', 5)
    container(S, P((cx, 8.1, 0)), R)
    B((cx, 13.8, 0), (1.4, .06, .5), 'lampA', .01)
    S.spot(P((cx, 13.6, .6)), P((cx - 3, 1, 1)), am * 1500, 80, .8, .2, haze=False)
    for x in (-20, 22):  # lamps of the bay on the side that we see
        S.spot(P((x, 15, 26)), P((x * .4, 1, 0)), np.array([1., .74, .48]) * 4300, 62, .8, .5, haze=False)
    lights(S, .5, t=.3, env=.7)
    return dict(ex=1.35)


def surveyor(S):
    eye(S)
    r = rng(8)
    S.mat('rock', (0.135, 0.128, 0.118), 'stone', 0.95, scale=26, bump=0.9)
    rocky(S, (900, -120, -60), (235, 150, 190), 'rock', 5)
    S.ship('exu/P/role3', R=turn(-128, -4, -8), at=(590, 44, 34), plate=4, tint=1.45, glow=2.2)
    w = np.array([1.0, 0.93, 0.8])
    for p in ((790, 25, -20), (770, 10, -110), (800, 28, -190), (742, -40, -60), (738, -55, 40)):
        S.lamp(p, w * 5200, 1.2, 'lampW', haze=False)
    S.spot((560, 30, 50), (790, 0, -60), w * 220000.0, 24, 0.6, 1, haze=False)
    lights(S, 1.0, t=0.35)
    return dict(ex=1.3)


def rocky(S, c, s, m, seed, n=230):
    u, v = np.meshgrid(np.linspace(0, 2 * np.pi, 2 * n + 1), np.linspace(0, np.pi, n + 1), indexing='ij')
    d = np.stack([np.sin(v) * np.cos(u), np.cos(v), np.sin(v) * np.sin(u)], -1)
    a = f3(d * 1.6 + seed, 4, seed)
    q = f3(d * 4.2, 6, seed + 4)
    k = 0.62 + 0.85 * (a - 0.5) * 2 * 0.6 + 0.32 * (q - 0.5) + 0.4
    g = rng(seed)
    for _ in range(60):
        e = g.normal(0, 1, 3)
        e /= np.linalg.norm(e)
        w = g.uniform(0.05, 0.26) * g.random() ** 0.5 + 0.03
        t = np.linalg.norm(d - e, axis=-1) / w
        k = k - np.where(t < 1, (1 - t ** 2) * w * 0.55, 0) + np.exp(-((t - 1.05) / 0.16) ** 2) * w * 0.12
    P = d * k[..., None] * np.array(s) + np.array(c)
    N = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0))
    N /= np.linalg.norm(N, axis=-1, keepdims=True) + 1e-09
    N *= np.sign((N * d).sum(-1, keepdims=True))
    f = lambda q: np.concatenate([np.stack([q[:-1, :-1], q[1:, 1:], q[:-1, 1:]], 2).reshape(-1, 3, 3), np.stack([q[:-1, :-1], q[1:, :-1], q[1:, 1:]], 2).reshape(-1, 3, 3)])
    S.add(f(P), m, N=f(N))


def tow(S):
    _, look = lives.tow(S)
    S.look((-44, 5.5, 3), (60, 12, 2.5), 30)
    return dict(look, ex=1.7)


def delegate(S):
    eye(S, 22, 0.02)
    S.ship('cng/O/ship1', R=turn(40, 0, 3), at=(900, 14, 112), plate=9, tint=1.8, glow=1.6)
    S.ship('exu/P/ship1', R=turn(-100, 0, 0), at=(740, -8, -92), plate=4, tint=1.5, glow=2.2)
    st = S.mat('steel', (0.2, 0.2, 0.21), 'paint', 0.5, 0.4, scale=2, bump=0.2)
    a, b = (np.array([757, -9, 12.0]), np.array([888, -6, 88.0]))
    S.pipe([a + (b - a) * t for t in np.linspace(0, 1, 12)], 2.0, st, 10)
    S.mat('lampB', (0, 0, 0), e=(9, 7.6, 5.4))
    for t in np.linspace(0.04, 0.96, 12):
        S.box(a + (b - a) * t + [-2.1, 0.4, 0], (0.5, 0.9, 3.2), 'lampB', 0.02, R=turn(0))
    S.sun((0.8, -0.4, 0.2), np.array([0.95, 0.85, 0.85]) * 1.7, 0.2, haze=False)
    lights(S, 1.3, t=0.45)
    return dict(ex=1.35)


def custom(S):
    eye(S)
    st = S.mat('steel', (0.15, 0.155, 0.165), 'paint', 0.5, 0.4, scale=2, bump=0.2, wear=0.6)
    dk = S.mat('dark', (0.05, 0.052, 0.058), 'paint', 0.55, 0.3, scale=2, wear=0.6)
    S.mat('lampG', (0, 0, 0), e=(3.2, 9, 7.6))
    S.mat('lampW', (0, 0, 0), e=(12, 10, 7))
    for i, x in enumerate(np.linspace(70, 260, 8)):
        A = np.radians(np.linspace(-222, 42, 9))
        p = [np.array([x, np.sin(a) * 13 - 1, np.cos(a) * 19]) for a in A]
        for a, b in zip(p[:-1], p[1:]):
            d = b - a
            l = np.linalg.norm(d)
            y = d / l
            R = np.stack([[1, 0, 0], y, np.cross([1, 0, 0], y)], 1)
            S.box((a + b) / 2, (1.6, l + 0.5, 1.3), st, 0.08, R=R)
        for q in p[1:-1:1]:
            S.box(q * [1, 0.93, 0.95] + [-0.9, 0, 0], (0.3, 0.36, 0.36), 'lampG', 0.02)
        for q in (p[0], p[-1]):
            S.box(q + [0, 0.9, 0], (0.8, 0.8, 0.8), 'lampW', 0.05)
            S.lamp(q * [1, 0.9, 0.92] + [-2, 0, 0], np.array([1, 0.85, 0.6]) * 70, 0.3, haze=False)
        S.lamp((x, 2, 0), np.array([0.45, 1, 0.88]) * 42, 0.4, haze=False)
    for a in (-200, -160, -90, -20, 20):
        t = np.radians(a)
        S.pipe([(70, np.sin(t) * 13.6 - 1, np.cos(t) * 19.8), (262, np.sin(t) * 13.6 - 1, np.cos(t) * 19.8)], 0.38, dk, 8)
    lights(S, 0.8, t=0.25)
    return dict(ex=1.4)


JOBS = dict(officer=officer, volunteer=volunteer, surveyor=surveyor, tow=tow, delegate=delegate, custom=custom)
NAMES = [f'{k}-{f}' for f in CITY for k in ('home', 'capital', 'near', 'bay')] + [f'job-{n}' for n in JOBS]


def draw(S, name, o):
    """one picture: DIR/<name>.png"""
    k, n = name.split('-')
    s = 2 if o.draft else 1
    png, film = o.work / f'{name}.png', o.work / f'{name}-film.jpg'
    if k == 'home':
        W, H = 2560 // s, 1920 // s
        c, look = dict(exu=home_exu, spc=home_spc, mma=home_mma)[n](S, W, H)
        kit.film(c, png, dark=0, grain=.006, **look)
    elif k == 'capital':
        W, H = (2560, 1440) if n == 'exu' else (1920, 1080)
        layer(capital(S, n, W // s, H // s, 40 // s), film, 1.5, solid=True).save(png)
    elif k == 'near':
        layer(near(S, n, 1920 // s, 1080 // s, 40 // s), film, 1.1 if n == 'mma' else 1.4).save(png)
    elif k == 'bay':
        look = ribs(S) if n == 'mma' else bay(S, n)
        q = np.asarray(layer(trace(S, name, 2560 // s, 1080 // s, 64 // s), film, look['ex'], solid=True)).copy()
        q[..., :3] = q[..., :3] * .78
        Image.fromarray(q).save(png)
    else:
        look = JOBS[n](S)
        layer(trace(S, name, 1920 // s, 1080 // s, 32 // s), film, look['ex']).save(png)


def pack(name, o):
    """the files that the page takes"""
    k, n = name.split('-')
    im, out = Image.open(o.work / f'{name}.png'), o.out
    if k == 'bay':
        im.save(out / f'{n}-bay.webp', quality=88, method=6)
        return
    sizes = (1280, 2560) if k == 'home' or name == 'capital-exu' else (1280, 1920)
    for w in sizes:
        q = im.resize((w, round(w * im.height / im.width)), Image.LANCZOS)
        if k == 'home':
            q.convert('RGB').save(out / f'{n}-home-{w}.jpg', quality=82, optimize=True, progressive=True)
        else:
            q.save(out / (f'job-{n}-{w}.webp' if k == 'job' else f'{n}-{k}-{w}.webp'), quality=86 if k == 'capital' else 84, alpha_quality=90, method=6)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('names', nargs='+', choices=[*NAMES, 'all'])
    for n in ('--work', '--three'):
        p.add_argument(n, type=Path, required=True)
    p.add_argument('--earth', type=Path)
    p.add_argument('--out', type=Path)
    p.add_argument('--draft', action='store_true')
    o = p.parse_args()
    if o.draft and o.out:
        p.error('--draft does not go with --out: the page would get half-size pictures')
    o.work = o.work.resolve()
    o.work.mkdir(parents=True, exist_ok=True)
    for c in ('trace', 'quiet'):
        if not (o.work / c).exists() or (o.work / c).stat().st_mtime < (HERE / f'{c}.c').stat().st_mtime:
            subprocess.run(['gcc', '-O3', '-march=native', '-ffast-math', '-w', '-o', o.work / c, HERE / f'{c}.c', '-lm', '-lpthread'], check=True)
    todo = [m for m in MODELS if not (o.work / f"{m.replace('/', '-')}.f32").exists()]
    if todo:
        subprocess.run(['node', HERE / 'export.mjs', o.work, o.three, 'yard', *todo], check=True)
    for n in NAMES if 'all' in o.names else o.names:
        if n == 'home-exu':
            if not o.earth:
                p.error('home-exu needs --earth')
            earth.chart(o.earth)
        draw(Scene(o.work, o.three.resolve()), n, o)
        if o.out:
            pack(n, o)


if __name__ == '__main__':
    main()
