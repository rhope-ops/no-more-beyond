"""The places of the living new game: each is built here in metres, gets its light from trace.c for each corner, and goes to the page as previews/westerlund/alive-<place>.js.

  python place.py WORK OUT NAME … [--draft]      NAME: yard, harbour. WORK/exu-*.f32 come from export.mjs

In a place, y is up, the eye looks to -z. Where it stands in the capital, and what moves there, is in alive-place.js. The straight light of the sun is not in the light of the corners: the page adds it, with its shadow.
"""
import subprocess
import sys
from pathlib import Path

import numpy as np

import alive
from kit import Scene, rot, turn

HERE = Path(__file__).resolve().parent
PAGE = {0: 0, 1: 1, 2: 1, 3: 7, 4: 4, 5: 1, 6: 3, 7: 3}  # kinds of kit.py and of the page
A = lambda *x: np.array(x, float)


def unit(v):
    return np.asarray(v, float) / np.linalg.norm(v)


def frame(d, up=(0, 1, 0)):
    """x along d, y as near to up as it can be"""
    x = unit(d)
    u = np.asarray(up, float)
    if abs(x @ unit(u)) > .97:
        u = A(1, 0, 0) if abs(x[0]) < .9 else A(0, 0, 1)
    z = unit(np.cross(x, u))
    return np.stack([x, np.cross(z, x), z], 1)


class Place(Scene):
    def __init__(self, work, seed=5):
        super().__init__(work, None)
        self.rng = np.random.default_rng(seed)
        self.marks = {}
        self.lampy, self.hidden, self.own = [], [], {}
        m = self.mat
        m('steel', (.30, .31, .325), 'paint', .48, .55)
        m('dark', (.060, .064, .072), 'paint', .55, .4)
        m('white', (.62, .61, .58), 'paint', .45, .15)
        m('grey', (.36, .37, .385), 'hull', .5, .3)
        m('deck', (.145, .15, .16), 'floor', .55, .35)
        m('red', (.36, .055, .035), 'paint', .5, .15)
        m('blue', (.045, .13, .27), 'paint', .5, .15)
        m('ochre', (.52, .29, .045), 'paint', .5, .15)
        m('green', (.07, .20, .13), 'paint', .5, .15)
        m('bare', (.42, .40, .37), 'plain', .32, .92)
        m('rubber', (.028, .028, .030), 'plain', .7, 0)
        m('glass', (.035, .045, .055), 'plain', .10, .5)
        m('foil', (.62, .48, .24), 'cloth', .3, .9)
        m('brass', (.55, .40, .20), 'plain', .3, .9)
        m('haz', (.78, .52, .03), 'plain', .55, .1)
        self.kinds = {'haz': 5, 'box': 6}
        m('room', (1, .78, .5), 'rooms', .2, 0)
        for k, c in dict(lampW=(1, .93, .82), lampY=(1, .70, .34), lampC=(.70, .88, 1), lampR=(1, .10, .05), lampG=(.15, 1, .55)).items():
            m(k, c, 'plain', 1, 0, e=np.array(c) * 9)

    # ---- building parts
    def bar(self, a, b, w, m='steel', h=None, bevel=.02, tone=1., up=(0, 1, 0)):
        a, b = np.asarray(a, float), np.asarray(b, float)
        l = np.linalg.norm(b - a)
        if l > 1e-6:
            self.box((a + b) / 2, (l, h or w, w), m, bevel if w > .45 else 0, R=frame(b - a, up), tone=tone)

    def truss(self, a, b, w, h=None, m='steel', step=None, t=None, up=(0, 1, 0)):
        """four long bars, frames and one diagonal in each field"""
        a, b, h = np.asarray(a, float), np.asarray(b, float), h or w
        l = np.linalg.norm(b - a)
        R = frame(b - a, up)
        n = max(1, round(l / (step or w * 1.15)))
        t = t or w * .075
        P = lambda i, j, k: a + R @ A(l * i / n, j * h / 2, k * w / 2)
        for j in (-1, 1):
            for k in (-1, 1):
                self.bar(P(0, j, k), P(n, j, k), t, m, up=R[:, 1])
        s = t * .62
        for i in range(n + 1):
            for p, q in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))):
                self.bar(P(i, *p), P(i, *q), s, m, bevel=.01, up=R[:, 0])
                if i < n:
                    c, d = (p, q) if i % 2 else (q, p)
                    self.bar(P(i, *c), P(i + 1, *d), s * .8, m, bevel=.0, up=R[:, 1])

    def rail(self, pts, up=(0, 1, 0), m='ochre', h=1.1, step=2.4):
        """a handrail: posts and two bars"""
        P = [np.asarray(p, float) for p in pts]
        u = unit(up)
        for a, b in zip(P[:-1], P[1:]):
            l = np.linalg.norm(b - a)
            n = max(1, round(l / step))
            for i in range(n + 1):
                q = a + (b - a) * i / n
                self.bar(q, q + u * h, .055, m, bevel=0)
            for k in (h, h * .55):
                self.bar(a + u * k, b + u * k, .05, m, bevel=0)

    def ladder(self, a, b, side=(1, 0, 0), m='ochre', w=.5):
        a, b, s = np.asarray(a, float), np.asarray(b, float), unit(side) * w / 2
        self.bar(a - s, b - s, .06, m, bevel=0)
        self.bar(a + s, b + s, .06, m, bevel=0)
        n = int(np.linalg.norm(b - a) / .42)
        for i in range(1, n):
            q = a + (b - a) * i / n
            self.bar(q - s, q + s, .035, m, bevel=0)

    def pipes(self, a, b, n=3, r=.22, gap=.62, across=(0, 0, 1), cols=('steel', 'white', 'dark', 'ochre', 'steel', 'blue')):
        a, b, s = np.asarray(a, float), np.asarray(b, float), unit(across)
        l = np.linalg.norm(b - a)
        for i in range(n):
            o, q = s * (i - (n - 1) / 2) * gap, r * self.rng.uniform(.6, 1.25)
            c = cols[(i + self.rng.integers(6)) % len(cols)]
            self.pipe([a + o, b + o], q, c, 8, cap=False)
            for t in np.arange(self.rng.uniform(2, 9), l, 14.):
                p = a + o + (b - a) * t / l
                self.pipe([p, p + (b - a) / l * .35], q * 1.45, 'dark', 8)
        for t in np.arange(3, l, 7.):
            p = a + (b - a) * t / l
            self.bar(p - s * (n * gap / 2 + .2), p + s * (n * gap / 2 + .2), .16, 'dark', up=unit(b - a), bevel=0)

    def hose(self, a, b, r=.16, m='rubber', slack=.18, seed=0, n=18):
        """a loose line without weight: a soft wave between two ends"""
        a, b = np.asarray(a, float), np.asarray(b, float)
        g = np.random.default_rng(seed + 991)
        l = np.linalg.norm(b - a)
        R = frame(b - a)
        t = np.linspace(0, 1, n)
        y = np.sin(t * np.pi) * g.normal(0, .5) + np.sin(t * np.pi * 2) * g.normal(0, .3) + np.sin(t * np.pi * 3) * g.normal(0, .12)
        z = np.sin(t * np.pi) * g.normal(0, .6) + np.sin(t * np.pi * 2) * g.normal(0, .3)
        self.pipe(a + (b - a) * t[:, None] + (R[:, 1] * y[:, None] + R[:, 2] * z[:, None]) * l * slack, r, m, 7)
        for p, q in ((a, 1), (b, -1)):
            d = unit(b - a) * q
            self.pipe([p, p + d * r * 5], r * 1.7, 'bare', 8)

    def flood(self, p, to, rgb=(1, .92, .78), k=900., deg=70., s=.7, m='dark', real=True):
        """a lamp in a housing. k: strength at one metre"""
        p, d = np.asarray(p, float), unit(np.asarray(to, float) - p)
        R = frame(d)
        self.box(p - d * s * .35, (s * .7, s * .8, s * 1.3), m, .04, R=R)
        self.box(p + d * s * .02, (s * .06, s * .62, s * 1.1), 'lampW' if rgb[2] > .6 else 'lampY', 0, R=R)
        for e in (-1, 1):
            self.box(p + R @ A(s * .12, e * s * .45, 0), (s * .5, s * .05, s * 1.4), m, 0, R=R)
        if real:
            self.spot(p + d * s * .12, p + d, np.asarray(rgb, float) * k, deg, .6, r=s * .4, skip=.05)
        self.lampy.append([*(p + d * s * .15), s * .3, *(np.asarray(rgb, float) * min(40, k ** .5 * .5)), 0, *d, 1])

    def tag(self, p, rgb=(1, .1, .05), r=.22, blink=0., k=14., base=True):
        """a position light"""
        if base:
            self.box(np.asarray(p, float) - [0, r * .8, 0], (r * 1.2, r * 1.6, r * 1.2), 'dark', .02)
        self.lampy.append([*p, r, *(np.asarray(rgb, float) * k), blink, self.rng.random(), 0, 0, 0])

    def cabin(self, c, s, R=None, m='white', rows=1, seed=0):
        """a house for the watch: bands of glass that go round it, with rooms behind, and its machines outside"""
        R = np.eye(3) if R is None else R
        c, s = np.asarray(c, float), np.asarray(s, float)
        g = np.random.default_rng(seed)
        self.box(c, s, m, .25, R=R, tone=.85)
        for r in range(rows):
            y = s[1] * (-.5 + (r + .60) / rows)
            h = min(1.15, s[1] / rows * .36)
            self.box(c + R @ A(0, y, 0), s * [1, 0, 1] + [.10, h + .34, .10], 'dark', .05, R=R)
            for ax, e in ((0, 1), (0, -1), (2, 1), (2, -1)):
                w = s[2 - ax] - .7
                n = max(1, round(w / 3.1))
                for i in range(n):
                    q, z = np.zeros(3), np.full(3, .06)
                    q[ax], q[1], q[2 - ax] = e * (s[ax] / 2 + .06), y, -w / 2 + (i + .5) * w / n
                    z[1], z[2 - ax] = h, w / n - .16
                    self.box(c + R @ q, z, 'room' if g.random() < .66 else 'rubber', 0, R=R)
        for e in (-1, 1):
            for f in (-1, 1):
                self.box(c + R @ (A(e, 0, f) * (s / 2 - .12)), (.5, s[1] + .1, .5), 'steel', .05, R=R)
        self.box(c + R @ A(0, s[1] / 2 + .12, 0), s * [1, 0, 1] + [.5, .3, .5], 'dark', .05, R=R)
        for i in range(3):
            z = A(g.uniform(1, 2.2), g.uniform(.6, 1.5), g.uniform(1, 2.2))
            self.box(c + R @ A(g.uniform(-.3, .3) * s[0], s[1] / 2 + .25 + z[1] / 2, g.uniform(-.3, .3) * s[2]), z, ('steel', 'white', 'grey')[i], .1, R=R)

    def crate(self, c, s=(6.1, 2.6, 2.44), m='blue', R=None, tone=1.):
        """a cargo box with frame corners and doors"""
        R = np.eye(3) if R is None else R
        c, s = np.asarray(c, float), np.asarray(s, float)
        self.box(c, s - .12, m, .03, R=R, tone=tone)
        for y in (-1, 1):
            for z in (-1, 1):
                self.box(c + R @ (A(0, y, z) * s / 2), (s[0], .16, .16), m, 0, R=R, tone=tone * .8)
        for x in (-1, 1):
            for z in (-1, 1):
                self.box(c + R @ (A(x, 0, z) * s / 2), (.18, s[1], .18), m, 0, R=R, tone=tone * .8)

    def tank(self, a, b, r, m='white', bands='steel'):
        a, b = np.asarray(a, float), np.asarray(b, float)
        d = unit(b - a)
        l = np.linalg.norm(b - a)
        k = np.linspace(0, np.pi / 2, 6)
        pts = [a + d * r * .5 * (1 - np.sin(q)) for q in k] + [b - d * r * .5 * (1 - np.sin(q)) for q in k[::-1]]
        self.pipe(pts, [r * max(np.cos(np.pi / 2 - q), .02) for q in k] + [r * max(np.cos(np.pi / 2 - q), .02) for q in k[::-1]], m, 20, cap=False)
        for t in np.linspace(.18, .82, max(2, int(l / 4))):
            self.pipe([a + (b - a) * t - d * .12, a + (b - a) * t + d * .12], r * 1.03, bands, 20, cap=True)

    # ---- ships in their berths
    def berth(self, name, model, at, R):
        """a ship of the game at its place; its own thing for the page, with the light of this berth"""
        a = np.fromfile(self.work / f'exu-{model}.f32', 'f4').reshape(-1, 13).astype('f8')
        self.own[name] = (a, np.asarray(at, float), np.asarray(R, float))
        P = (a[:, :3] @ np.asarray(R).T + at).reshape(-1, 3, 3)
        for g in (0, 1):
            q = (a[::3, 11] > .3) == bool(g)
            self.mat(f'{name}{g}', (.8, .8, .8), 'plain', .6, .2, e=(1.5, 1.1, .7) if g else (0, 0, 0))
            self.add(P[q], f'{name}{g}', C=a[::3, 6:9][q])
            self.hidden.append(len(self.tris) - 1)
        return P

    def touch(self, P, o, d):
        """where a way from o along d first meets the triangles P"""
        o, d = np.asarray(o, float), unit(d)
        e1, e2 = P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]
        h = np.cross(d, e2)
        k = np.einsum('ij,ij->i', e1, h)
        ok = np.abs(k) > 1e-9
        k = np.where(ok, 1 / np.where(ok, k, 1), 0)
        s = o - P[:, 0]
        u = k * np.einsum('ij,ij->i', s, h)
        q = np.cross(s, e1)
        v = k * (q @ d)
        t = k * np.einsum('ij,ij->i', e2, q)
        t = np.where(ok & (u >= 0) & (v >= 0) & (u + v <= 1) & (t > 1e-3), t, 1e9)
        return None if t.min() > 1e8 else o + d * t.min()

    # ---- the light
    def trace(self, d, P, N, spp, way):
        np.concatenate([P, N], 1).astype('f4').tofile(d / 'points.f32')
        subprocess.run([alive.tool(self.work, 'trace'), d, '1', '1', str(spp), d / 'light.f32', '3', 'points', str(way)], check=True, stdout=subprocess.DEVNULL)
        return np.fromfile(d / 'light.f32', 'f4').reshape(-1, 4)

    def finish(self, name, out, note, draft=False, least=2.4, most=26., far=0., extra=None):
        d = self.work / f'place-{name}'
        self.cam = [0, 0, 50, 0, 0, 0, 0, 1, 0, 40, 0, 10]
        self.write(d)
        T = np.concatenate([t for i, t in enumerate(self.tris) if i not in self.hidden])
        mats = np.array([m[:16] for m in self.mats])
        names = {v: k for k, v in self.names.items()}
        P, N, C, M = T[:, :9].reshape(-1, 3, 3).astype('f8'), T[:, 9:18].reshape(-1, 3, 3).astype('f8'), T[:, 24:27], T[:, 27].astype(int)
        small = np.linalg.norm(P - np.roll(P, 1, 1), axis=2).max(1)
        print(name, len(T), 'triangles,', len(self.lights), 'lamps', flush=True)

        def light(P, N, spp, way):
            k = np.round(np.concatenate([P.reshape(-1, 3) * 200, N.reshape(-1, 3) * 40], 1)).astype('i8')
            _, i, j = np.unique(k, axis=0, return_index=True, return_inverse=True)
            mid = np.repeat(P.mean(1, keepdims=True), 3, 1).reshape(-1, 3)
            p = P.reshape(-1, 3)
            p = p + (mid - p) * np.minimum(.03 / (np.linalg.norm(mid - p, axis=1, keepdims=True) + 1e-9), .2)  # a little to the inside, so a corner does not lie in its neighbour
            return self.trace(d, p[i], N.reshape(-1, 3)[i], spp, way)[j.ravel()].reshape(-1, 3, 4)
        # long triangles are cut where the light changes; both sides of an edge are cut the same way
        for step in range(3 if draft else 4):
            e = np.roll(P, -1, 1)
            l = np.linalg.norm(e - P, axis=2)
            want = l > most
            if step >= (1 if draft else 2):
                big = (l.max(1) > least * 2) & (np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1) > .35 * l.max(1))
                q = np.where(big)[0]
                if len(q):
                    La = light(P[q], N[q], 12, 0)[..., :3].max(2)
                    m = (P[q] + e[q]) / 2
                    Lm = light(m, N[q], 12, 0)[..., :3].max(2)
                    mean = (La + np.roll(La, -1, 1)) / 2
                    want[q] |= (np.abs(np.sqrt(Lm) - np.sqrt(mean)) > .07 + .10 * np.sqrt(mean)) & (l[q] > least * 2)
            ka, kb = np.round(P * 500).astype('i8'), np.round(e * 500).astype('i8')
            key = (ka + kb).reshape(-1, 3)
            _, j = np.unique(key, axis=0, return_inverse=True)
            j = j.ravel()
            hit = np.zeros(j.max() + 1, bool)
            np.logical_or.at(hit, j, want.ravel())
            s = hit[j].reshape(-1, 3)
            c = s.sum(1)
            if not c.any():
                break
            Pn, Nn, keep = [P[c == 0]], [N[c == 0]], [np.where(c == 0)[0]]
            mid = lambda X, a, b: (X[:, a] + X[:, b]) / 2
            for n in (1, 2, 3):
                for r in range(3):
                    if n == 3 and r:
                        break
                    o = np.roll(np.arange(3), -r)  # edge r is o0-o1
                    q = c == n
                    if n == 1:
                        q &= s[:, r]
                    elif n == 2:
                        q &= ~s[:, r]
                    if not q.any():
                        continue
                    for X, Y in ((P[q][:, o], Pn), (N[q][:, o], Nn)):
                        a, b, cc = X[:, 0], X[:, 1], X[:, 2]
                        ab, bc, ca = mid(X, 0, 1), mid(X, 1, 2), mid(X, 2, 0)
                        t = {1: [(a, ab, cc), (ab, b, cc)], 2: [(a, b, bc), (a, bc, ca), (ca, bc, cc)], 3: [(a, ab, ca), (ab, b, bc), (ca, bc, cc), (ab, bc, ca)]}[n]
                        Y += [np.stack(z, 1) for z in t]
                    keep += [np.where(q)[0]] * {1: 2, 2: 3, 3: 4}[n]
            keep = np.concatenate(keep)
            P, N, C, M = np.concatenate(Pn), np.concatenate(Nn), C[keep], M[keep]
            print('  cut', step, len(P), flush=True)
        E = light(P, N, 40 if draft else 220, 1)
        a = np.zeros((len(P), 3, 13))
        a[:, :, :3], a[:, :, 3:6] = P, N
        q = mats[M]
        a[:, :, 6:9] = (q[:, 4:7] * C)[:, None]
        glow = q[:, 7:10].max(1)
        a[:, :, 9], a[:, :, 10], a[:, :, 11] = q[:, 2:3], q[:, 3:4], np.clip(glow / 9, 0, 1)[:, None]
        k = np.array([self.kinds.get(names.get(i), PAGE[int(m[0])]) for i, m in enumerate(mats)])
        a[:, :, 12] = k[M][:, None]
        room = k[M] == 7
        a[room, :, 11] = .6
        things = {name: alive.pack(a.reshape(-1, 13), E[..., 3].ravel(), E[..., :3].reshape(-1, 3))}
        if far:  # the same with few triangles, for the view from space
            z = alive.fewer(np.concatenate([a.reshape(-1, 13), E.reshape(-1, 4)], 1), far)
            things[name + '-far'] = alive.pack(z[:, :13], z[:, 16], z[:, 13:16])
        for n, (b, at, R) in self.own.items():
            q = b[:, :3] @ R.T + at
            m = b[:, 3:6] @ R.T
            L = light(q.reshape(-1, 3, 3), m.reshape(-1, 3, 3), 24 if draft else 120, 1)
            things[f'{name}-{n}'] = alive.pack(b, L[..., 3].ravel(), L[..., :3].reshape(-1, 3))
        x = {'lamps': [[round(float(v), 2) for v in q] for q in self.lampy], 'ships': {n: {'at': [round(float(v), 3) for v in at], 'turn': np.round(R.T, 5).tolist()} for n, (_, at, R) in self.own.items()}, 'marks': {k: np.round(np.asarray(v, float), 2).tolist() for k, v in self.marks.items()}, **(extra or {})}
        alive.write(out, name, things, note, x)


# ---------- the breakers' yard: two berths between piers, and behind them a dead ship that is taken apart
NOSE = np.array([[0, 0, -1], [0, 1, 0], [1, 0, 0]], float).T.T  # x of the ship to +z


def nose_to(d, up=(0, 1, 0)):
    return frame(d, up)


def mast(S, p, h, aims, k=2600., up=1):
    """a lattice tower with lamps"""
    x, y, z = p
    S.truss((x, y, z), (x, y + h * up, z), 2.2, m='steel', t=.16, up=(1, 0, 0))
    S.ladder((x + 1.3, y, z), (x + 1.3, y + h * up, z), (0, 0, 1))
    S.box((x, y + h * up, z), (5.2, .3, 4.2), 'deck', .02)
    S.rail([(x - 2.5, y + h * up + .15, z - 2), (x + 2.5, y + h * up + .15, z - 2), (x + 2.5, y + h * up + .15, z + 2), (x - 2.5, y + h * up + .15, z + 2), (x - 2.5, y + h * up + .15, z - 2)])
    for i, a in enumerate(aims):
        o = A((i - (len(aims) - 1) / 2) * 2.1, (h + 1.7) * up, 1.4)
        S.bar(A(x, y + h * up, z) + [o[0], 0, 1.4], A(x, y, z) + o, .14, 'steel')
        S.flood(A(x, y, z) + o, a, k=k, deg=62, s=1.25)
    S.tag((x, y + h * up + 4.6, z), (1, .12, .05), .28, .45, 20)
    S.bar((x, y + h * up, z), (x, y + h * up + 4.4, z), .12, 'steel')


def pier(S, x, z0, z1, y=-12., w=15., side=(1, 1), seed=0, cabins=((.2, 1),), crates=True):
    """a pier along z: a truss, a deck with rails, pipes, cabins, cargo"""
    g = np.random.default_rng(seed + 40)
    l = z1 - z0
    S.truss((x, y - 5, z0), (x, y - 5, z1), w - 1.5, 9, 'steel', 11., .62)
    n = int(l / 6)
    for i in range(n):  # deck plates, one of them open now and then
        z = z0 + (i + .5) * l / n
        for j in range(3):
            if g.random() < .03:
                continue
            S.box((x + (j - 1) * w / 3, y, z), (w / 3 - .05, .34, l / n - .05), 'deck', .03, tone=g.uniform(.8, 1.15))
    for e in (-1, 1):
        S.bar((x + e * w / 2, y - .25, z0), (x + e * w / 2, y - .25, z1), .5, 'dark', .9)
        for i in range(int(l / 3)):  # black and yellow along the edge
            S.box((x + e * (w / 2 - .32), y + .19, z0 + 1.5 + i * 3), (.36, .05, 2.9), 'haz', 0)
        S.pipes((x + e * (w / 2 + .7), y - 2.2, z0), (x + e * (w / 2 + .7), y - 2.2, z1), 4, .24, .66, (0, 1, 0))
        a = z0 + 2.
        while a < z1 - 4:  # rails with gaps for the gangways
            b = min(a + g.uniform(22, 38), z1 - 1)
            S.rail([(x + e * (w / 2 - .12), y + .17, a), (x + e * (w / 2 - .12), y + .17, b)])
            a = b + 5.
        for z in np.arange(z0 + 8, z1, 19.):
            S.box((x + e * (w / 2 - .9), y + .55, z), (.7, .9, .7), 'ochre', .1)  # bollards
            S.pipe([(x + e * (w / 2 - .9), y + .9, z), (x + e * (w / 2 - .9), y + 1.35, z)], .5, 'steel', 12)
    for i, z in enumerate(np.arange(z0 + 10, z1 - 4, 21.)):  # lamps on posts
        e = 1 if i % 2 else -1
        p = A(x + e * (w / 2 - .7), y + .1, z)
        S.bar(p, p + [0, 5.4, 0], .16, 'dark')
        S.bar(p + [0, 5.3, 0], p + [-e * 1.6, 5.5, 0], .12, 'dark')
        S.flood(p + [-e * 1.6, 5.3, 0], p + [-e * 2.4, 0, 0], (1, .74, .42), 70, 125, .42)
    for i, (t, m) in enumerate(cabins):
        z = z0 + t * l
        S.cabin((x, y + 3.3 * m, z), (9, 6.2 * m, 8.4), m=('white', 'grey', 'ochre')[i % 3], rows=2 * m, seed=seed + i)
        S.bar((x + 2, y + 6.3 * m, z), (x + 2, y + 6.3 * m + 7, z), .14, 'steel')
        S.tag((x + 2, y + 6.3 * m + 7.2, z), (.2, 1, .55), .16, 0, 10)
        for k in range(3):
            S.pipe([(x - 3 + k * 1.6, y + 6.4 * m, z - 3), (x - 3 + k * 1.6, y + 6.4 * m + .9, z - 3)], .55, 'steel', 12)
    if crates:
        cols = ('red', 'blue', 'ochre', 'white', 'green', 'grey')
        z = z0 + 6
        while z < z1 - 8:
            if all(abs(z - (z0 + t * l)) > 11 for t, _ in cabins) and g.random() < .62:
                h = g.integers(1, 4)
                for k in range(h):
                    S.crate((x + g.uniform(-.2, .2) + (1.7 if g.random() < .5 else -1.7), y + .2 + 1.35 + k * 2.68, z), m=cols[g.integers(6)], R=turn(90 if g.random() < .8 else 0), tone=g.uniform(.4, .8))
            z += g.uniform(6.8, 13)


def gangway(S, a, b, w=2.7, seed=0):
    """a closed bridge of folds from a pier to the skin of a ship"""
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = unit(b - a)
    l = np.linalg.norm(b - a)
    R = frame(d)
    n = max(3, int(l / 2.4))
    for i in range(n):
        p = a + d * (i + .5) * l / n
        S.box(p, (l / n * .72, w, w * .92), 'white' if i % 4 else 'grey', .18, R=R, tone=.92)
        S.box(a + d * i * l / n, (l / n * .3, w * .9, w * .82), 'rubber', .05, R=R)
        if i % 2 == 0:
            for e in (-1, 1):
                S.box(p + R @ A(0, .2, e * w * .465), (l / n * .44, .7, .06), 'room', 0, R=R)
    S.box(b - d * .5, (1.1, w * 1.35, w * 1.25), 'dark', .2, R=R)
    S.box(b - d * 1.2, (.3, w * 1.5, w * 1.4), 'haz', .05, R=R)
    for e in (-1, 1):
        S.truss(a + R @ A(0, -w * .62, e * w * .42), b + R @ A(-1.4, -w * .62, e * w * .42), .7, m='dark', t=.09, step=1.8)
        S.tag(b - d * 1.6 + R @ A(0, w * .85, e * w * .5), (.15, 1, .55), .13, 0, 9, base=False)


def clamp(S, a, b, seed=0, m='ochre'):
    """an arm with a joint and a pad that holds the ship"""
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = unit(b - a)
    side = unit(np.cross(d, (0, 0, 1)) if abs(d[2]) < .9 else (0, 1, 0))
    k = a + (b - a) * .52 + side * np.linalg.norm(b - a) * .20
    for e in (-.75, .75):
        o = A(0, 0, e)
        S.bar(a + o, k + o, .8, m, 1.5, .1)
        S.bar(k + o * .8, b - d * .9 + o * .8, .62, m, 1.1, .1)
    for q, r in ((a, 1.25), (k, 1.05)):
        S.pipe([q - [0, 0, 1.5], q + [0, 0, 1.5]], r, 'dark', 16)
        S.pipe([q - [0, 0, 1.75], q + [0, 0, 1.75]], r * .5, 'bare', 12)
    S.pipe([a + (k - a) * .2 + side * -1.3, k + (b - k) * .45 - side * .3], .34, 'steel', 10)
    S.pipe([a + (k - a) * .55 + side * -.8, k + (b - k) * .48 - side * .3], .2, 'bare', 10)
    S.box(b - d * .55, (.9, 3.0, 4.4), 'dark', .2, R=frame(d))
    S.box(b - d * .12, (.3, 2.6, 4.0), 'rubber', .08, R=frame(d))
    S.tag(k + side * 1.4, (1, .55, .1), .16, 0, 9, base=False)


def crane(S, p, yaw, reach, h=26., m='ochre', load=None):
    """a slewing crane with a lattice jib"""
    p = np.asarray(p, float)
    R = turn(yaw)
    S.pipe([p, p + [0, 2, 0]], 2.6, 'dark', 20)
    S.truss(p + [0, 2, 0], p + [0, h, 0], 3.0, m=m, t=.24, up=(1, 0, 0))
    S.pipe([p + [0, h, 0], p + [0, h + 1.3, 0]], 2.3, 'dark', 20)
    q = p + [0, h + 3, 0]
    S.truss(q + R @ A(-9, 0, 0), q + R @ A(reach, 0, 0), 2.3, 2.6, m, t=.2)
    S.box(q + R @ A(-8, -1.2, 0), (4.5, 3.4, 3.4), 'dark', .15, R=R)
    S.cabin(q + R @ A(2.6, -2.2, 2.4), (2.8, 2.8, 2.2), R=R, m='white', seed=3)
    S.bar(q, q + [0, 8, 0], .5, m)
    for x in (reach * .55, reach * .96, -8):
        S.pipe([q + [0, 8, 0], q + R @ A(x, 1.3, 0)], .07, 'dark', 5)
    t = q + R @ A(reach * .82, -1.6, 0)
    S.box(t, (2.6, .9, 2.6), 'dark', .1, R=R)
    S.flood(t + [0, -.6, 0], t + [0, -20, 0], k=700, deg=80, s=.6)
    S.tag(q + R @ A(reach, 1.9, 0), (1, .12, .05), .24, .6, 18)
    S.tag(q + [0, 8.4, 0], (1, .12, .05), .24, .6, 18)
    if load:
        for e in (-1, 1):
            S.pipe([t + R @ A(0, 0, e * .8), t + R @ A(0, -load, e * .8)], .06, 'dark', 5)
        S.box(t + [0, -load, 0], (1.6, 1.0, 1.6), 'ochre', .15, R=R)
    return t


def hall(S, c, w, h, d, seed=0, shut=0., rgb=(1, .80, .52), k=1500.):
    """a workshop that is open to +z: c is the middle of its front edge on the floor"""
    g = np.random.default_rng(seed + 700)
    c = np.asarray(c, float)
    skin = ('grey', 'white', 'grey', 'steel')[seed % 4]
    S.box(c + [0, -.3, -d / 2], (w, .6, d), 'deck', .02)
    S.box(c + [0, h / 2, -d], (w, h, .5), 'grey', .02, tone=.8)
    S.box(c + [0, h, -d / 2], (w, .7, d), skin, .05)
    for e in (-1, 1):
        S.box(c + [e * w / 2, h / 2, -d / 2], (.6, h, d), skin, .05)
        S.box(c + [e * (w / 2 - .6), h / 2, .2], (1.9, h, 1.4), 'haz' if seed % 3 == 0 else 'dark', .08)
    S.box(c + [0, h - .9, .2], (w, 2.2, 1.5), skin, .1)
    S.box(c + [0, h + .8, -d * .5], (w * .7, 1.4, d * .5), 'dark', .1)
    for i in range(int(w / 5)):  # outside: ribs, and a row of small windows under the roof
        q = -w / 2 + 2.5 + i * 5
        S.box(c + [q, h - .9, 1.0], (3.4, .7, .12), 'room' if g.random() < .7 else 'dark', 0)
        if g.random() < .5:
            S.box(c + [q, h + 1.1, -d * g.uniform(.2, .8)], (g.uniform(2, 4), g.uniform(1.2, 3), g.uniform(2, 5)), ('steel', 'white', 'dark')[g.integers(3)], .1)
    for i in range(0, int(d / 6), 2):  # inside: frames
        q = -3 - i * 6.
        for e in (-1, 1):
            S.box(c + [e * (w / 2 - .7), h / 2, q], (.7, h, .5), 'steel', 0)
        S.truss(c + [-w / 2 + .5, h - 1.8, q], c + [w / 2 - .5, h - 1.8, q], .9, 1.8, 'steel', 4.5, .16)
    if shut:
        n = int(h * shut / 1.4)
        for i in range(n):
            S.box(c + [0, h - 2.4 - i * 1.4, -.6], (w - 2.2, 1.32, .22), 'white', 0, tone=g.uniform(.7, .95))
    if shut < .9:
        for i in range(2):
            q = -w / 2 + (i + .5) * w / 2
            S.flood(c + [q, h - 3.2, -6], c + [q * .9, 0, -d * .55], rgb, k * 1.45, 125, .7)
            S.flood(c + [q, h - 3.2, -d + 6], c + [q, 0, -d * .7], rgb, k * .9, 120, .7, real=False)
        for i in range(max(2, int(w * d / 180))):  # what stands on its floor
            p = c + [g.uniform(-w / 2 + 3.5, w / 2 - 3.5), 0, -g.uniform(5, d - 3)]
            t = g.integers(4)
            if t == 0:
                S.crate(p + [0, 1.4, 0], m=('red', 'blue', 'ochre', 'white', 'green')[g.integers(5)], R=turn(90 * g.integers(2)), tone=g.uniform(.6, 1))
            elif t == 1:
                S.tank(p + [0, .5, 0], p + [0, g.uniform(4, 8), 0], g.uniform(1, 1.9), ('white', 'steel', 'ochre')[g.integers(3)])
            elif t == 2:
                S.box(p + [0, 1.7, 0], (g.uniform(2, 5), 3.4, g.uniform(2, 4)), ('steel', 'grey', 'green')[g.integers(3)], .15)
                S.pipe([p + [0, 3.4, 0], p + [0, h - 2, 0]], .3, 'steel', 8, cap=False)
            else:
                S.pipe([p + [0, .2, 0], p + [0, 1.6, 0], p + [0, 2.2, 0]], [2.1, 1.7, 1.0], 'bare', 24)
        S.truss(c + [-w / 2 + 1, h - 5, -d * .45], c + [w / 2 - 1, h - 5, -d * .45], 1.2, 1.5, 'ochre', 2.4, .16)  # its crane
        q = c + [g.uniform(-w * .3, w * .3), h - 6, -d * .45]
        S.box(q, (2.2, 1.2, 2), 'dark', .1)
        S.pipe([q, q - [0, h * .35, 0]], .06, 'dark', 5)
    S.tag(c + [-w / 2, h + 1.2, .8], (1, .12, .05), .2, .4, 14)


def yard(S):
    g = S.rng
    A1, B1 = A(-62, 4, 0), A(64, 6, 0)
    N = nose_to((0, 0, 1))
    Pa, Pb = S.berth('haul', 'P-craft2', A1, N), S.berth('calm', 'P-role3', B1, N)
    y = -12.
    pier(S, -118, -128, 112, y, 15, seed=1, cabins=((.3, 1), (.78, 2)))
    pier(S, 0, -128, 118, y, 13, seed=2, cabins=((.12, 1), (.9, 1)))
    pier(S, 128, -128, 126, y, 15, seed=3, cabins=((.22, 2), (.7, 1)))
    # what holds and feeds the two ships
    for P, c, sides in ((Pa, A1, ((-110.5, 1), (-6.5, -1))), (Pb, B1, ((6.5, 1), (120.5, -1)))):
        for x, e in sides:
            for i, z in enumerate((-58, -14, 30, 58)):
                for h in (-3.5, 5.5):
                    b = S.touch(P, (x, c[1] + h * 1.0, z), (e, 0, 0))
                    if b is None or abs(b[0] - x) > 46 or (i % 2 and h > 0):
                        continue
                    clamp(S, (x, y + 1.6, z), b, i, 'ochre' if i % 2 else 'steel')
                    break
            for i, z in enumerate((-36, 8, 44)):
                b = S.touch(P, (x, c[1] + 1, z), (e, 0, 0))
                if b is not None and abs(b[0] - x) < 42:
                    if i == 1:
                        S.cabin((x - e * 1.2, y + 4.6, z), (4.2, 9, 5), m='grey', rows=2, seed=int(z + 90))
                        gangway(S, (x + e * .6, b[1], z), b, seed=i)
                    else:
                        for k in range(3):
                            q = S.touch(P, (x, c[1] - 2 + k * 1.5, z + k * 2.2), (e, .05, 0))
                            if q is not None and abs(q[0] - x) < 42:
                                S.box((x - e * .8, y + 1.2, z + k * 2.2), (1.6, 2.2, 1.6), ('red', 'white', 'blue')[k], .1)
                                S.hose((x - e * .4, y + 2.2, z + k * 2.2), q, .17 + .05 * k, 'rubber' if k else 'foil', .16, seed=int(i * 9 + k + z))
    # the spine behind them: a row of open halls, light in each, on a long truss
    z = -146.
    S.truss((-262, y - 6, z), (262, y - 6, z), 24, 16, 'steel', 17., 1.0)
    x, i = -258., 0
    while x < 250:
        w = float(g.choice([30., 38., 46.]))
        hall(S, (x + w / 2, y + .4, z + 13), w, float(g.choice([22., 27., 33.])), 30., i, shut=(.0, .55, .0, .25, 1.)[i % 5])
        x += w + 1.2
        i += 1
    S.pipes((-262, y - 1, z + 15), (262, y - 1, z + 15), 6, .5, 1.5, (0, 1, 0))
    S.box((0, y, z + 19), (520, .4, 10), 'deck', .05)
    S.rail([(-258, y + .2, z + 23.8), (258, y + .2, z + 23.8)])
    # over them: a bridge crane on two rails
    for x in (-118, 128):
        for k in (-88, -40):
            S.truss((x, y, k), (x, 62, k), 5, m='steel', t=.42, up=(1, 0, 0))
        S.truss((x, 60, -96), (x, 60, 60), 4.4, 5, 'steel', t=.4)
        S.truss((x, y, 52), (x, 58, 52), 5, m='steel', t=.42, up=(1, 0, 0))
        S.tag((x, 65, 60), (1, .12, .05), .3, .45, 24)
    for k in (-66, -56):
        S.truss((-124, 67, k), (134, 67, k), 5, 7.5, 'ochre', 8.5, .5)
    S.box((-40, 72, -61), (11, 5, 13), 'grey', .3)
    S.cabin((-40, 61, -61), (6, 4, 6), m='white', seed=8)
    for e in (-1, 1):
        for f in (-1, 1):
            S.pipe([(-28 + e * 3, 64, -61 + f * 3), (-28 + e * 3, 41, -61 + f * 3)], .1, 'dark', 5)
    S.box((-28, 40, -61), (9, 1.4, 8), 'ochre', .2)
    for i in range(3):  # an engine bell that it lifts away
        S.pipe([(-28, 38 - i * 2.4, -61), (-28, 36 - i * 2.4, -61)], [2.4 + i * .8, 3 + i * .8], 'bare', 24)
    crane(S, (0, y, -34), 22, 40, 30, 'white', load=9)
    crane(S, (128, y, 40), 168, 52, 34, 'ochre', load=13)
    crane(S, (-118, y, 74), -14, 46, 30, 'red')
    for x, zz, aims in ((-118, 104, ((-62, 0, 40), (-62, 6, -20), (0, -8, 60))), (0, 108, ((-60, 0, 50), (60, 4, 60), (62, 6, 10))), (128, 116, ((64, 2, 60), (64, 6, 0))), (0, -110, ((-62, 4, -40), (64, 6, -50)))):
        mast(S, (x, y, zz), 30, aims, 15000)
    # ---- the dead ship: 600 m long, half of its skin gone, decks and ribs open
    a = np.fromfile(S.work / 'exu-P-ship2.f32', 'f4').reshape(-1, 3, 13).astype('f8')
    T, C, G = a[:, :, :3], a[:, 0, 6:9], a[:, 0, 11]
    for _ in range(4):
        l = np.linalg.norm(np.roll(T, -1, 1) - T, axis=2)
        i, q = l.argmax(1), l.max(1) > 15
        if not q.any():
            break
        o = np.stack([(i + k) % 3 for k in range(3)], 1)
        X = np.take_along_axis(T, o[:, :, None], 1)
        m = (X[:, 0] + X[:, 1]) / 2
        T = np.concatenate([T[~q], np.stack([X[q, 0], m[q], X[q, 2]], 1), np.stack([m[q], X[q, 1], X[q, 2]], 1)])
        C, G = np.concatenate([C[~q], C[q], C[q]]), np.concatenate([G[~q], G[q], G[q]])
    c = T.mean(1)
    from kit import f3
    gone = np.clip((c[:, 0] + 40) / 230, -.2, 1.1) * .62 + (f3(np.floor(c / [13, 9, 13]) * .73 + 3, 2, 5) - .5) * .9 > .28
    gone &= c[:, 0] < 215
    R, at = turn(4, 3, 14), A(-30, 34, -330)
    keep = ~gone
    S.mat('dead', (.55, .53, .50), 'paint', .62, .3, wear=.9)
    S.mat('dead2', (.30, .22, .16), 'paint', .75, .3, wear=.9)
    soot = np.clip(f3(c / 40, 4, 9) * 1.6 - .3, .12, 1)
    S.add(T[keep], 'dead', C=(C * soot[:, None])[keep], R=R, at=at)
    put = lambda *p: at + R @ A(*p)
    for x in np.arange(-70, 214, 16.):  # ribs and decks
        w = 1 - max(0, (x - 120) / 160) * .5
        ring = [put(x, np.sin(t) * 36 * w, np.cos(t) * 66 * w) for t in np.linspace(0, 2 * np.pi, 17)]
        for i, (p, q) in enumerate(zip(ring[:-1], ring[1:])):
            if g.random() < .86:
                S.bar(p, q, 1.5, 'dead2', 2.6, 0, up=R[:, 0])
        for k, yy in enumerate((-22, -8, 6, 20)):
            ww = 58 * w * np.sqrt(max(0, 1 - (yy / 37) ** 2))
            if g.random() < .8:
                n = 4
                for j in range(n):
                    if g.random() < .72:
                        S.box(put(x + 8., yy, -ww + (j + .5) * 2 * ww / n), (15.4, .5, 2 * ww / n - .3), 'dead2', 0, R=R, tone=g.uniform(.5, 1.3))
            for j in range(2):
                if g.random() < .5:
                    S.bar(put(x, yy, g.uniform(-ww, ww)), put(x, yy + 13.5, g.uniform(-ww, ww)), .8, 'dead2', bevel=0)
        if g.random() < .7:
            S.pipe([put(x, -30, g.uniform(-30, 30)), put(x + 16, -30, g.uniform(-30, 30))], g.uniform(.6, 2), 'steel', 8)
    for x in (-150, -40, 90, 200):  # it is held by long arms from the spine
        b = put(x, -30, 60)
        S.truss((x * .9, y - 2, z - 14), b, 6, m='steel', t=.5)
        S.box(b, (12, 6, 5), 'ochre', .4, R=R)
    for i in range(6):  # lamps on the work
        x = -60 + i * 50
        p = put(x, 52 if i % 2 else -48, 78)
        S.bar(p, put(x, 38 if i % 2 else -34, 60), .4, 'steel')
        S.flood(p, put(x + 8, 0, 10), (1, .9, .74), 7200, 88, 1.6)
        S.lamp(put(x + 14, g.uniform(-20, 24), g.uniform(-20, 30)), A(1, .62, .28) * 1100, .5, seen='lampH')
    S.marks['cuts'] = [put(x, yy, zz) for x, yy, zz in ((196, 22, 40), (120, 36, 20), (60, 30, 46), (12, 37, 6), (150, 2, 60), (90, -20, 58))]
    # ---- plates that were cut off: stacks in frames, and some that still float at their lines
    for i in range(7):
        c = A(206 + (i % 4) * 17, y + 1, -112 + (i // 4) * 26)
        S.truss(c + [-7, -3, 0], c + [7, -3, 0], 16, 3, 'dark', 7, .3)
        for k in range(int(g.integers(4, 11))):
            S.box(c + [g.uniform(-.6, .6), k * .72 - .8, g.uniform(-.6, .6)], (13 + g.uniform(-2, 1), .5, 14 + g.uniform(-3, 1)), ('dead', 'dead2', 'white', 'red')[g.integers(4)], .06, R=turn(g.uniform(-6, 6), g.uniform(-1, 1), g.uniform(-1, 1)), tone=g.uniform(.4, 1))
        for e in (-1, 1):
            for f in (-1, 1):
                S.bar(c + [e * 7.6, -3, f * 8], c + [e * 7.6, 8, f * 8], .4, 'ochre')
    S.truss((128, y - 5, -90), (290, y - 5, -90), 9, 7, 'steel', 10, .5)
    S.box((210, y - 1.2, -98), (160, .4, 22), 'deck', .05)
    S.sun((-.60, -.36, -.71), (0, 0, 0))  # replaced below
    S.lights.pop()


# ---------- the harbour on the axis, inside the cylinder: a cage of white rings round a mast, open on all sides to the land
def ring(S, z, r, w=7., t=5., n=48, lamps=24, gaps=()):
    """a ring round z: a hollow beam with rooms on its inner side"""
    for i in range(n):
        a0, a1 = 2 * np.pi * i / n, 2 * np.pi * (i + 1) / n
        am = (a0 + a1) / 2
        l = 2 * r * np.sin((a1 - a0) / 2)
        u, v = A(np.cos(am), np.sin(am), 0), A(-np.sin(am), np.cos(am), 0)
        R = np.stack([v, u, np.cross(v, u)], 1)
        c = A(0, 0, z) + u * r
        S.box(c, (l + .3, t, w), 'white', .5, R=R)
        S.box(c + u * (t / 2 + .3), (l * .7, .8, w * .5), 'steel', .1, R=R)
        S.box(c - u * (t / 2 + .05), (l - .8, .16, w * .60), 'dark', .02, R=R)
        for e in (-1, 1):
            S.box(c - u * (t / 2 + .16) + A(0, 0, e * w * .15), (l - 1.2, .12, w * .22), 'room', 0, R=R)
            S.box(c - u * (t / 2 - .6) + A(0, 0, e * (w / 2 + .06)), (l + .2, .5, .14), 'brass', 0, R=R)
            S.box(c + u * (t * .22) + A(0, 0, e * (w / 2 + .05)), (l * .82, .9, .1), 'room' if S.rng.random() < .62 else 'dark', 0, R=R)
            S.bar(c - u * (t / 2 + 1.1) + A(0, 0, e * w * .46) - v * l / 2, c - u * (t / 2 + 1.1) + A(0, 0, e * w * .46) + v * l / 2, .1, 'brass')
        if i % (n // lamps) == 0:
            S.tag(c - u * (t / 2 + .5) + A(0, 0, w * .46), (1, .82, .55), .26, 0, 12, base=False)


def harbour(S):
    g = S.rng
    Rg = 132.
    A1, B1 = A(-62, -14, -8), A(64, -12, 0)
    N = nose_to((0, 0, 1))
    Pa, Pb = S.berth('watch', 'P-ship1', A1, N), S.berth('look', 'P-role3', B1, N)
    for z in (150., 0., -150.):
        ring(S, z, Rg)
    for k in range(6):  # six long bridges join the rings
        a = np.radians(30 + 60 * k)
        u = A(np.cos(a), np.sin(a), 0)
        S.truss(u * (Rg + 1) + [0, 0, -330], u * (Rg + 1) + [0, 0, 330], 4.5, 4.5, 'white', 9, .34, up=u)
        S.pipes(u * (Rg - 2.4) + [0, 0, -330], u * (Rg - 2.4) + [0, 0, 330], 3, .3, .8, np.cross(u, (0, 0, 1)), ('white', 'brass', 'steel', 'white', 'blue', 'steel'))
        for z in np.arange(-300, 330, 50.):
            S.tag(u * (Rg - 3.4) + [0, 0, z], (1, .82, .55), .2, 0, 9, base=False)
    # the mast on the axis: a tube with frames, four glass galleries, collars
    S.pipe([(0, 0, -420), (0, 0, 330)], 6.4, 'white', 32)
    S.truss((0, 0, 330), (0, 0, 1040), 11, 11, 'white', 16, .8)
    S.pipe([(0, 0, 330), (0, 0, 1040)], 2.6, 'steel', 14)
    for z in np.arange(-414, 330, 12.):
        S.pipe([(0, 0, z - .5), (0, 0, z + .5)], 7.0, 'steel', 32)
    for z in np.arange(-396, 330, 48.):
        S.pipe([(0, 0, z - 3), (0, 0, z - 2.4), (0, 0, z + 2.4), (0, 0, z + 3)], [8.6, 9.6, 9.6, 8.6], 'white', 32)
        S.pipe([(0, 0, z - .35), (0, 0, z + .35)], 9.75, 'brass', 32)
        for k in range(12):
            a = 2 * np.pi * (k + .5) / 12
            S.box((np.cos(a) * 9.62, np.sin(a) * 9.62, z + 1.4), (1.2, 1.2, .7), 'room', 0, R=rot((0, 0, 1), np.degrees(a)))
    for k in range(4):
        a = np.radians(45 + 90 * k)
        u = A(np.cos(a), np.sin(a), 0)
        v = A(-u[1], u[0], 0)
        R = np.stack([u, v, A(0, 0, 1)], 1)
        for i in range(62):
            z = -410 + i * 12.
            c = u * 11.4 + [0, 0, z]
            S.box(c - u * 1.9, (.4, 5.4, 11.8), 'white', .06, R=R)
            S.box(c - u * 1.62, (.1, 3.2, 11.6), 'deck', 0, R=R)
            S.box(c + u * 1.9, (.3, 4.2, 11.8), 'white', .06, R=R)
            for e in (-1, 1):
                S.box(c + v * e * 2.5, (3.4, .12, 11.4), 'glass', 0, R=R)
                S.box(c + v * e * 2.58 - u * 1.45, (.16, .06, 11.4), 'lampW', 0, R=R)
                for j in range(4):
                    S.box(c + v * e * 2.62 + [0, 0, -4.5 + j * 3], (3.6, .2, .22), 'brass' if j == 0 else 'steel', 0, R=R)
    # the quays to the two ships: arms from the mast, closed bridges, hoses
    for P, c, e in ((Pa, A1, -1), (Pb, B1, 1)):
        for i, z in enumerate((-66, -30, 6, 42)):
            root = A(e * 9, -3.5, z)
            b = S.touch(P, (e * 13, c[1] + (3 if i % 2 else -1), z), (e, 0, 0))
            if b is None:
                continue
            if i in (1, 3):
                q = A(e * 15, -6, z)
                x = A(e, 0, 0)  # a round lock between the mast and the bridge
                S.pipe([q - x * 6, q - x * 5, q + x * 3.4, q + x * 4.6], [2.6, 4.1, 4.1, 2.3], 'white', 28)
                for u, r, m in ((-4.4, 4.45, 'steel'), (-1.6, 4.3, 'steel'), (1.2, 4.3, 'steel'), (2.9, 4.45, 'dark')):
                    S.pipe([q + x * (u - .28), q + x * (u + .28)], r, m, 28)
                for w in range(8):
                    o = 2 * np.pi * (w + .5) / 8
                    S.box(q + [-e * .2, np.cos(o) * 4.06, np.sin(o) * 4.06], (1.7, .5, .9), 'room', 0, R=rot((1, 0, 0), np.degrees(o)))
                gangway(S, A(e * 19.5, -6, z), b, 3.0, seed=i)
            else:
                clamp(S, root, b, i, 'white')
                for k in range(2):
                    w = S.touch(P, (e * 13, c[1] + k * 2, z + 6 + k * 2), (e, 0, 0))
                    if w is not None:
                        S.hose((e * 8, -5, z + 5 + k * 2), w, .2, 'rubber' if k else 'white', .13, seed=k + i * 5)
        for z in (-40, 30):  # and one from the ring side
            o = A(e * 126, c[1] - 30, z)
            b = S.touch(P, (e * 118, c[1], z), (-e, 0, 0))
            if b is not None:
                S.truss(A(e * (Rg - 12), c[1] - 2, z * 1.0 + (0 if abs(z) < 5 else 0)), b + [e * 3, 0, 0], 3.2, 3.2, 'white', 4.4, .26)
                S.box(b + [e * 1.4, 0, 0], (1.6, 4.4, 5.4), 'dark', .3)
        S.truss(A(e * (Rg - 12), c[1] - 2, -150), A(e * (Rg - 12), c[1] - 2, 150), 6, 5, 'white', 9, .36)
        S.box(A(e * (Rg - 12), c[1] + .7, 0), (7, .3, 300), 'deck', .04)
        S.rail([(e * (Rg - 15.4), c[1] + .9, -149), (e * (Rg - 15.4), c[1] + .9, 149)], m='brass')
        for i in range(9):
            z = -132 + i * 33
            if i % 3 == 1:
                S.cabin(A(e * (Rg - 11.4), c[1] + 3.4, z), (5.5, 5, 12), m='white', rows=1, seed=i)
            elif g.random() < .55:
                for k in range(g.integers(1, 3)):
                    S.crate(A(e * (Rg - 12), c[1] + 2.2, z - 6 + k * 3), m=('grey', 'steel')[g.integers(2)], R=turn(0), tone=.7)
        for i in range(5):
            S.flood(A(e * (Rg - 16), c[1] + 8, -120 + i * 60), c + [0, 0, -90 + i * 45], (1, .88, .7), 2600, 70, .7)


# ---------- the way in: twelve parts of the port round the mouth, and rings of the tunnel that repeat
def tunnel(S):
    """120 m of it; z is the axis"""
    r, n = 150., 24
    for i in range(n):
        a = 2 * np.pi * (i + .5) / n
        u, v = A(np.cos(a), np.sin(a), 0), A(-np.sin(a), np.cos(a), 0)
        R = np.stack([v, u, A(0, 0, 1)], 1)
        l = 2 * r * np.tan(np.pi / n)
        for j in range(6):
            S.box(u * (r + 1) + [0, 0, -50 + j * 20], (l - .5, 1.4, 19.4), 'grey' if (i + j) % 3 else 'white', .15, R=R, tone=S.rng.uniform(.7, 1))
            if S.rng.random() < .3:
                S.box(u * (r - .4) + [0, 0, -50 + j * 20], (l * S.rng.uniform(.3, .7), S.rng.uniform(1, 3), S.rng.uniform(5, 14)), ('steel', 'dark', 'white')[S.rng.integers(3)], .2, R=R)
        if i % 3 == 0:
            S.pipes(u * (r - 1.6) + [0, 0, -60], u * (r - 1.6) + [0, 0, 60], 5, .7, 2.0, v)
        if i % 6 == 2:  # a row of rooms, and a track for the cabins
            S.box(u * (r - 2) + [0, 0, 0], (12, 6, 112), 'white', .4, R=R)
            for j in range(26):
                S.box(u * (r - 5.05) + [0, 0, -53 + j * 4.2], (8, .12, 3.2), 'room' if S.rng.random() < .75 else 'dark', 0, R=R)
        for z in (-30, 30):
            S.box(u * (r - 2.6) + [0, 0, z], (l + 1, 5, 5), 'steel', .5, R=R)
            S.box(u * (r - 5.2) + [0, 0, z], (l * .82, .3, 1.5), 'lampW', 0, R=R)
            S.box(u * (r - 5.2) + [0, 0, z + 2], (l + .8, .2, .8), 'haz', 0, R=R)
            S.pane(u * (r - 5.6) + [0, 0, z], -u, (l * .4, .8), A(1, .86, .66) * 34, skip=.2)
            S.lampy.append([*(u * (r - 5.6) + [0, 0, z]), 1.3, *(A(1, .86, .66) * 12), 0, 0, 0, 0, 0])
    S.lights = S.lights[:250]


def port(S):
    """one twelfth of the face of the hub, 30 degrees round z, from the mouth (150 m) out to 1000 m. z is out, to space"""
    g = S.rng
    half_ = np.pi / 12

    def at(r, a, z):
        return A(r * np.sin(a), r * np.cos(a), z)
    # terraces of a stair that goes down to the outside
    steps = [(150, 236, 190), (236, 360, 150), (360, 520, 96), (520, 700, 48), (700, 1000, 0)]
    for k, (r0, r1, z) in enumerate(steps):
        for i in range(3 + k):
            a = -half_ + 2 * half_ * (i + .5) / (3 + k)
            w = 2 * (r0 + r1) / 2 * np.tan(half_ / (3 + k))
            R = rot((0, 0, 1), -np.degrees(a))
            c = at((r0 + r1) / 2, a, z)
            S.box(c - [0, 0, 20], (w * 1.06, r1 - r0, 40), ('grey', 'steel', 'white')[(i + k) % 3], 1.5, R=R, tone=g.uniform(.7, 1))
            S.box(c + [0, 0, .5], (w * .8, (r1 - r0) * .7, 1.2), 'deck', .2, R=R)
            for j in range(1 + k):  # its houses and machines
                q = c + R @ A(g.uniform(-.38, .38) * w, g.uniform(-.38, .38) * (r1 - r0), 0)
                s = A(g.uniform(8, 26), g.uniform(8, 26), g.uniform(5, 22) * (1.5 if k < 2 else 1))
                if g.random() < .55:
                    S.cabin(q + [0, 0, s[2] / 2], s[[0, 2, 1]], R=R @ np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]]).astype(float), m=('white', 'grey')[j % 2], rows=max(1, int(s[2] / 4)), seed=k * 50 + i * 9 + j)
                else:
                    S.tank(q + [0, 0, 2], q + [0, 0, 2 + s[2] * 1.3], s[0] * .3, ('white', 'ochre', 'steel')[g.integers(3)])
                if g.random() < .35:
                    S.tag(q + [0, 0, s[2] + 4], (1, .12, .05), .9, .4, 16)
        # the wall of the step: rows of windows and open bays with light
        n = int(2 * r1 * half_ / 9)
        for i in range(n):
            a = -half_ + 2 * half_ * (i + .5) / n
            R = rot((0, 0, 1), -np.degrees(a))
            for j in range(3):
                S.box(at(r1 + 1.0, a, z - 8 - j * 9), (6.4, .5, 2.2), 'room' if g.random() < .6 else 'dark', 0, R=R)
            if i % 7 == 3:
                S.box(at(r1 + 2, a, z - 20), (24, 3, 18), 'dark', .5, R=R)
                S.box(at(r1 + 3.4, a, z - 20), (20, .4, 14), 'lampY', 0, R=R, tone=.4)
                S.spot(at(r1 + 6, a, z - 16), at(r1 + 40, a, z - 30), A(1, .74, .42) * 6000, 110, r=3)
        for i in range(2):
            a = -half_ + 2 * half_ * (i + .5) / 2
            S.flood(at(r0 + 14, a, z + 26), at(r1, a, z), (1, .84, .6), 22000, 110, 3)
            S.bar(at(r0 + 14, a, z), at(r0 + 14, a, z + 26), 1, 'steel')
    # the arm with its berths
    S.truss(at(700, 0, 10), at(1500, 0, 60), 34, 34, 'steel', 50, 2.4, up=(0, 0, 1))
    S.box(at(1100, 0, 54), (30, 780, 3), 'deck', .3, R=rot((1, 0, 0), 3.6))
    for i, r in enumerate((900, 1060, 1220, 1380)):
        S.cabin(at(r, 0, 70 + i * 7), (26, 18, 26), m='white', rows=3, seed=i)
        for e in (-1, 1):
            S.truss(at(r, 0, 44 + i * 9) + [e * 16, 0, 0], at(r, 0, 44 + i * 9) + [e * 95, 0, 10], 12, 12, 'steel', 20, 1)
            S.tag(at(r, 0, 44 + i * 9) + [e * 97, 0, 12], (.15, 1, .55) if e > 0 else (1, .1, .05), 1.2, 0, 14)
            S.flood(at(r, 0, 80 + i * 9) + [e * 16, 0, 0], at(r, 0, 44 + i * 9) + [e * 70, 0, 0], (1, .84, .6), 15000, 100, 2.4)
    S.tag(at(1505, 0, 80), (1, .12, .05), 1.8, .35, 24)


def _berth_ties(S, P, c, sides, y, clamp_m='ochre'):
    """clamps, gangway and hoses between piers and a docked hull"""
    for x, e in sides:
        for i, z in enumerate((-52, -10, 32)):
            b = S.touch(P, (x, c[1] + (-2.5 if i % 2 else 3.5), z), (e, 0, 0))
            if b is not None and abs(b[0] - x) < 46:
                clamp(S, (x, y + 1.6, z), b, i, clamp_m if i % 2 else 'steel')
        b = S.touch(P, (x, c[1] + 1, 8), (e, 0, 0))
        if b is not None and abs(b[0] - x) < 44:
            S.cabin((x - e * 1.2, y + 4.4, 8), (4.0, 8.4, 4.8), m='grey', rows=2, seed=int(abs(x) + 17))
            gangway(S, (x + e * .6, b[1], 8), b, seed=int(abs(x)))
        for k in range(2):
            q = S.touch(P, (x, c[1] - 1.5 + k * 2.0, -28 + k * 3.0), (e, .04, 0))
            if q is not None and abs(q[0] - x) < 44:
                S.box((x - e * .8, y + 1.2, -28 + k * 3.0), (1.5, 2.0, 1.5), ('blue', 'white')[k], .1)
                S.hose((x - e * .4, y + 2.0, -28 + k * 3.0), q, .18 + .04 * k, 'rubber' if k else 'foil', .15, seed=int(abs(x) + k * 7))


def dock(S):
    """War dock (Watch officer): armoured naval drydock slips, munitions cranes, comms mast, Hellas Planitia and Mare Imbrium"""
    A1, B1 = A(-58, 4, 4), A(64, 5, -4)
    N = nose_to((0, 0, 1))
    Pa, Pb = S.berth('jackal', 'P-role1', A1, N), S.berth('watch', 'P-ship1', B1, N)
    y = -12.
    pier(S, -112, -124, 108, y, 14, seed=11, cabins=((.22, 2), (.74, 1)), crates=False)
    pier(S, 0, -124, 114, y, 13, seed=12, cabins=((.18, 2), (.82, 1)), crates=False)
    pier(S, 126, -124, 118, y, 14, seed=13, cabins=((.28, 1), (.72, 2)), crates=False)
    _berth_ties(S, Pa, A1, ((-105, 1), (-6.5, -1)), y, 'blue')
    _berth_ties(S, Pb, B1, ((6.5, 1), (119, -1)), y, 'blue')
    # armoured naval spine and blast deflectors behind the slips
    z = -138.
    S.truss((-190, y - 5, z), (196, y - 5, z), 20, 14, 'steel', 18., .95)
    S.box((4, y, z + 12), (380, .5, 16), 'deck', .05)
    for cx in (-112, 0, 126):
        S.box((cx, y + 14, z - 2), (42, 28, 4.5), 'dark', .4, R=rot((1, 0, 0), -14))
        S.box((cx, y + 14, z + .4), (36, 22, .6), 'steel', .1, R=rot((1, 0, 0), -14))
        S.cabin((cx, y + 8, z + 10), (14, 14, 9), m='grey', rows=3, seed=int(abs(cx) + 3))
    for cx in (-58, 64):
        S.box((cx, y + 11, z - 8), (64, 22, 5), 'steel', .5, R=rot((1, 0, 0), -18), tone=.75)
        for j in range(5):
            S.box((cx - 24 + j * 12, y + 11, z - 5.2), (1.4, 20, 1.8), 'dark', .08, R=rot((1, 0, 0), -18))
        S.flood((cx, y + 26, z + 2), (cx, 6, 10), (.78, .90, 1.), 14000, 68, 1.4)
    # overhead tactical gantry and radar tower
    for x in (-112, 126):
        S.truss((x, y, -70), (x, 54, -70), 4.6, m='steel', t=.38, up=(1, 0, 0))
        S.truss((x, y, 48), (x, 54, 48), 4.6, m='steel', t=.38, up=(1, 0, 0))
        S.truss((x, 52, -76), (x, 52, 54), 4.2, 4.5, 'steel', 10, .34)
        S.tag((x, 58, 52), (1, .12, .05), .32, .45, 24)
    S.truss((-116, 58, -22), (130, 58, -22), 4.6, 6.2, 'blue', 10, .42)
    S.cabin((4, 52, -22), (11, 5.2, 7), m='grey', rows=1, seed=41)
    # naval comms spire on the central pier
    S.truss((0, y + 14, z + 10), (0, 64, z + 10), 3.4, m='steel', t=.24, up=(1, 0, 0))
    S.pipe([(0, 48, z + 10), (0, 48, z + 14)], [5.2, .8], 'white', 18)
    S.tag((0, 66, z + 10), (1, .12, .05), .36, .4, 28)
    crane(S, (-112, y, 64), -22, 42, 26, 'steel')
    crane(S, (126, y, 36), 162, 44, 28, 'blue')
    # munitions magazines along the piers
    for x in (-112, 0, 126):
        for zz in (-48, 22, 76):
            S.box((x, y + 2.2, zz), (5.4, 3.8, 12), 'dark', .18)
            S.box((x, y + 4.3, zz), (4.6, .3, 10.6), 'haz', 0)
    for x, zz, aims in ((-112, 98, ((-58, 2, 30), (-58, 6, -30))), (0, 104, ((-56, 4, 40), (62, 5, 40))), (126, 108, ((64, 4, 30), (64, 6, -40)))):
        mast(S, (x, y, zz), 28, aims, 13000)


def pier_place(S):
    """Freight pier (Volunteer): commercial cargo trusses, container yards, fuel spheres, Tranquility and Sapper 12"""
    g = S.rng
    A1, B1 = A(-60, 5, 0), A(64, 4, 6)
    N = nose_to((0, 0, 1))
    Pa, Pb = S.berth('calm', 'P-role3', A1, N), S.berth('mine', 'P-craft2', B1, N)
    y = -12.
    pier(S, -116, -128, 114, y, 16, seed=21, cabins=((.18, 1), (.76, 2)), crates=True)
    pier(S, 0, -128, 118, y, 14, seed=22, cabins=((.42, 1), (.88, 1)), crates=True)
    pier(S, 126, -128, 118, y, 16, seed=23, cabins=((.25, 2), (.74, 1)), crates=True)
    _berth_ties(S, Pa, A1, ((-108, 1), (-7, -1)), y, 'ochre')
    _berth_ties(S, Pb, B1, ((7, 1), (118, -1)), y, 'ochre')
    # commercial cargo apron and tank farm behind
    z = -146.
    S.truss((-210, y - 6, z), (214, y - 6, z), 24, 15, 'steel', 18., .95)
    S.box((2, y, z + 14), (420, .5, 24), 'deck', .06)
    for i in range(6):
        tx = -160 + i * 64
        S.tank((tx, y + 1, z - 6), (tx, y + 26, z - 6), 8.2, ('white', 'ochre', 'steel')[i % 3])
        S.tank((tx + 22, y + 1, z - 4), (tx + 22, y + 19, z - 4), 5.6, ('ochre', 'white', 'blue')[i % 3])
        S.tag((tx, y + 28, z - 6), (1, .65, .15), .26, .5, 16)
    # deep stacks of shipping containers on the apron
    cols = ('ochre', 'red', 'blue', 'green', 'white', 'grey')
    for i in range(18):
        cx = -175 + i * 20
        for h in range(int(g.integers(2, 5))):
            S.crate((cx, y + 1.5 + h * 2.7, z + 10 + (i % 2) * 7), m=cols[g.integers(6)], R=turn(0 if i % 3 else 90), tone=g.uniform(.55, .95))
    # bright warm orange-white loading gantries
    for x in (-116, 126):
        S.truss((x, y, -54), (x, 56, -54), 4.8, m='ochre', t=.38, up=(1, 0, 0))
        S.truss((x, y, 52), (x, 56, 52), 4.8, m='ochre', t=.38, up=(1, 0, 0))
        S.truss((x, 54, -64), (x, 54, 62), 4.2, 4.8, 'ochre', 11, .34)
    S.truss((-120, 60, -14), (130, 60, -14), 4.8, 6.4, 'ochre', 10, .42)
    S.cabin((-16, 54, -14), (7, 4.5, 6), m='white', rows=1, seed=52)
    crane(S, (0, y, -22), 34, 42, 28, 'ochre', load=10)
    crane(S, (126, y, 30), 170, 48, 30, 'red', load=12)
    crane(S, (-116, y, 66), -18, 44, 28, 'white')
    for x, zz, aims in ((-116, 104, ((-60, 4, 30), (-60, 6, -30))), (0, 108, ((-58, 4, 40), (62, 4, 40))), (126, 108, ((64, 4, 30), (64, 6, -35)))):
        mast(S, (x, y, zz), 28, aims, 14000)


def survey(S):
    """Survey hangar (Surveyor): open telemetry truss, parabolic dishes, tethered sample rock under work lights, Ranger 16 and Sapper 12"""
    g = S.rng
    A1, B1 = A(-60, 5, 0), A(62, 4, 4)
    N = nose_to((0, 0, 1))
    Pa, Pb = S.berth('look', 'P-role3', A1, N), S.berth('mine', 'P-craft2', B1, N)
    y = -12.
    pier(S, -114, -124, 108, y, 14, seed=31, cabins=((.25, 2), (.75, 1)), crates=False)
    pier(S, 0, -124, 112, y, 13, seed=32, cabins=((.22, 1), (.82, 2)), crates=False)
    pier(S, 122, -124, 112, y, 14, seed=33, cabins=((.30, 1), (.72, 2)), crates=False)
    _berth_ties(S, Pa, A1, ((-107, 1), (-6.5, -1)), y, 'white')
    _berth_ties(S, Pb, B1, ((6.5, 1), (115, -1)), y, 'white')
    # lab spine & open telemetry arches behind
    z = -142.
    S.truss((-185, y - 5, z), (190, y - 5, z), 20, 13, 'white', 18., .85)
    S.box((2, y, z + 11), (370, .4, 16), 'deck', .05)
    for cx in (-108, 112):
        S.cabin((cx, y + 7, z + 6), (26, 13, 12), m='white', rows=3, seed=int(abs(cx) + 7))
        # parabolic sensor dish on a mast
        S.truss((cx, y + 14, z + 4), (cx, y + 40, z + 4), 3.0, m='white', t=.22, up=(1, 0, 0))
        S.pipe([(cx, y + 42, z + 4), (cx, y + 46, z + 16), (cx, y + 48, z + 21)], [2.0, 12.0, 15.0], 'white', 22, cap=False)
        S.pipe([(cx, y + 42, z + 4), (cx, y + 49, z + 25)], .35, 'brass', 8)
        S.tag((cx, y + 50, z + 25), (.2, 1, .65), .28, .5, 18)
    # tethered asteroid sample rock floating in an illuminated survey cradle behind the central pier
    rc = A(2, 24, z - 44)
    S.mat('rock', (.24, .22, .20), 'cloth', .88, .05)
    # faceted irregular rock made from icosahedron-like displaced wedges
    phi = (1 + 5 ** .5) / 2
    V0 = np.array([[-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
                   [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
                   [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1]], float)
    F0 = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8),
          (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    V0 /= np.linalg.norm(V0, axis=1, keepdims=True)
    pts, faces = V0.tolist(), list(F0)
    for _ in range(2):
        mid_cache, nf = {}, []
        for a, b, c in faces:
            def mid(i, j):
                key = (min(i, j), max(i, j))
                if key not in mid_cache:
                    p = (np.array(pts[i]) + np.array(pts[j])) * .5
                    p /= np.linalg.norm(p)
                    mid_cache[key] = len(pts)
                    pts.append(p.tolist())
                return mid_cache[key]
            ab, bc, ca = mid(a, b), mid(b, c), mid(c, a)
            nf += [(a, ab, ca), (b, bc, ab), (c, ca, bc), (ab, bc, ca)]
        faces = nf
    Vp = np.array(pts)
    from kit import f3
    rad = 36. + (f3(Vp * 2.2 + 4.1, 3, 19) - .5) * 20. + (f3(Vp * 5.4, 2, 7) - .5) * 7.
    Vp = Vp * rad[:, None] * [1.35, .82, .95] + rc
    RT = Vp[np.array(faces)]
    S.add(RT, 'rock', C=np.full((len(RT), 3), .9))
    for ex, ey in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        anchor = A(ex * 56, y + (36 if ey > 0 else 2), z + 2)
        S.truss((ex * 56, y, z + 2), anchor, 3.2, m='white', t=.22, up=(1, 0, 0))
        S.pipe([anchor, rc + [ex * 28, ey * 14, 18]], .25, 'steel', 6)
        S.flood(anchor + [0, 2, 4], rc, (.86, .95, 1.), 18000, 62, 1.5)
    crane(S, (-114, y, 52), -20, 40, 26, 'white')
    crane(S, (122, y, 42), 166, 44, 28, 'ochre')
    for x, zz, aims in ((-114, 96, ((-60, 4, 30), (-60, 6, -30))), (0, 102, ((-58, 4, 40), (60, 4, 40))), (122, 102, ((62, 4, 30), (62, 6, -30)))):
        mast(S, (x, y, zz), 26, aims, 13000)


def arrivals(S):
    """Arrivals hall & custom slipway (Someone else): inside the western cylinder near the mouth, with Patrol 21, Hauler 40, Ranger 16 and an open lit build cradle"""
    Rg = 132.
    N = nose_to((0, 0, 1))
    # Three ready ships plus open custom berth cradle in the middle-right
    A1, B1, C1 = A(-66, -12, -14), A(66, -12, 14), A(-66, 36, -54)
    Pa = S.berth('fight', 'P-role1', A1, N)
    Pb = S.berth('haul', 'P-craft2', B1, N)
    Pc = S.berth('look', 'P-role3', C1, N)
    for z in (140., 0., -140.):
        ring(S, z, Rg, n=36, lamps=18)
    for k in range(6):
        a = np.radians(30 + 60 * k)
        u = A(np.cos(a), np.sin(a), 0)
        S.truss(u * (Rg + 1) + [0, 0, -260], u * (Rg + 1) + [0, 0, 260], 4.2, 4.2, 'white', 12, .32, up=u)
    # central axis spine & transit lock
    S.pipe([(0, 0, -320), (0, 0, 280)], 6.0, 'white', 24)
    for z in np.arange(-280, 260, 48.):
        S.pipe([(0, 0, z - 2.6), (0, 0, z + 2.6)], 8.8, 'white', 24)
        S.pipe([(0, 0, z - .3), (0, 0, z + .3)], 9.0, 'brass', 24)
    # open illuminated build slipway cradle (for 'blank' custom hull) on the upper-right axis side
    cradle = A(62, 34, -46)
    for i, zz in enumerate(np.linspace(-62, 62, 6)):
        S.truss(cradle + [-20, -14, zz], cradle + [20, -14, zz], 2.2, 2.2, 'steel', 6, .18)
        for e in (-1, 1):
            S.truss(cradle + [e * 20, -14, zz], cradle + [e * 20, 12, zz], 2.0, 2.0, 'steel', 6, .16, up=(1, 0, 0))
            S.tag(cradle + [e * 18.5, 11.5, zz], (.35, 1, .90), .32, 0, 18, base=False)
            S.tag(cradle + [e * 18.5, -12.5, zz], (.35, 1, .90), .28, 0, 14, base=False)
    for e in (-1, 1):
        S.truss(cradle + [e * 20, -14, -64], cradle + [e * 20, -14, 64], 2.2, 2.2, 'ochre', 10, .18)
        S.flood(cradle + [e * 22, 16, 0], cradle, (.70, .96, .95), 4200, 90, .8)
    # ties to the three ready ships
    for P, c, e in ((Pa, A1, -1), (Pb, B1, 1)):
        for i, z in enumerate((-48, 12)):
            b = S.touch(P, (e * 14, c[1] + 1, z), (e, 0, 0))
            if b is not None:
                if i == 0:
                    clamp(S, A(e * 9, -4, z), b, i, 'white')
                else:
                    gangway(S, A(e * 14, -4, z), b, 2.8, seed=i + 40)
    b3 = S.touch(Pc, (-14, C1[1], -54), (-1, 0, 0))
    if b3 is not None:
        clamp(S, A(-9, 10, -54), b3, 9, 'white')
    for e in (-1, 1):
        S.truss(A(e * (Rg - 12), -14, -140), A(e * (Rg - 12), -14, 140), 5.5, 4.5, 'white', 12, .34)
        S.box(A(e * (Rg - 12), -11.4, 0), (6.5, .3, 280), 'deck', .04)
        for i in range(4):
            S.flood(A(e * (Rg - 16), -4, -90 + i * 60), A(e * 64, -12, -60 + i * 40), (1, .90, .74), 2600, 72, .7)


BUILD = {
    'yard': (yard, 'The breakers\' yard of the capital: two berths, and a dead ship that is taken apart'),
    'harbour': (harbour, 'The harbour on the axis inside the capital: a cage of rings round a mast, with two berths'),
    'dock': (dock, 'The war dock of the capital: armoured naval slips, blast shields and two warships'),
    'pier': (pier_place, 'The freight pier of the capital: cargo stacks, fuel tanks and two berths'),
    'survey': (survey, 'The survey hangar of the capital: telemetry dishes, a sample rock and two berths'),
    'arrivals': (arrivals, 'The arrivals hall inside the capital: three ready ships and an open slipway'),
    'tunnel': (tunnel, 'The way in to the capital: 120 m of its tunnel, which repeat'),
    'port': (port, 'One twelfth of the port round the mouth of the hub'),
}
SUN = {'yard': unit((-.78, .50, .30)), 'dock': unit((-.72, .54, .42)), 'pier': unit((-.62, .48, .62)), 'survey': unit((-.80, .44, .40))}
DAY = {'harbour': (A(.42, .50, .62) * .55, A(.42, .50, .62) * .55), 'arrivals': (A(.42, .50, .62) * .55, A(.42, .50, .62) * .55)}  # light from all round, inside
SUNC = A(3.4, 3.25, 3.0) * np.pi
if __name__ == '__main__':
    work, out = Path(sys.argv[1]), Path(sys.argv[2])
    for n in sys.argv[3:]:
        if n[0] == '-':
            continue
        S = Place(work)
        BUILD[n][0](S)
        if n in SUN:
            S.sun(-SUN[n], SUNC, .0047)
        if n in DAY:
            S.env = [*DAY[n][0], *DAY[n][1]]
        S.finish(n, out, BUILD[n][1], '--draft' in sys.argv, **({'least': 8., 'most': 80.} if n in ('tunnel', 'port') else {'least': 3.2, 'most': 30.} if n == 'yard' else {}), far=14. if n == 'port' else 2.4 if n == 'yard' else 0.)

