"""Things for the pictures of lives.py: a scene of triangles, lamps, people and ships, and the film step. Metres; y is up. numpy and Pillow only."""
import json
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
KIND = dict(plain=0, paint=1, hull=2, rooms=3, stone=4, floor=5, cloth=6, dress=7)


def rot(ax=(0, 1, 0), deg=0.):
    a = np.asarray(ax, float) / np.linalg.norm(ax)
    t = np.radians(deg)
    K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K


def turn(yaw=0., pitch=0., roll=0.):
    return rot((0, 1, 0), yaw) @ rot((0, 0, 1), pitch) @ rot((1, 0, 0), roll)


class Scene:
    def __init__(self, work, three):
        self.work, self.three = Path(work), three
        self.tris, self.mats, self.names, self.lights, self.fires, self.tex = [], [], {}, [], [], []
        self.fog, self.env, self.cam = None, (0,) * 6, None
        self.men = []

    # ---- materials: rgb is linear. e: light that it gives. through: share of rays that go through it (glass)
    def mat(self, name, rgb=(.5, .5, .5), kind='plain', rough=.6, metal=0., scale=1., bump=0., wear=.5, e=(0, 0, 0), tex=-1, nrm=-1, through=0., cut=0):
        self.names[name] = len(self.mats)
        self.mats.append([KIND[kind], scale, rough, metal, *rgb, *e, bump, wear, tex, nrm, through, cut])
        return name

    def add(self, P, m, N=None, U=None, C=None, R=None, at=(0, 0, 0)):
        """P: n x 3 x 3 corners. R, at: turn and place"""
        P = np.asarray(P, 'f8').reshape(-1, 3, 3)
        if not len(P):
            return
        if N is None:
            n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])
            N = np.repeat((n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-20))[:, None], 3, 1)
        if R is not None:
            P, N = P @ R.T, N @ R.T
        t = np.zeros((len(P), 28), 'f4')
        t[:, :9] = (P + np.asarray(at, 'f8')).reshape(-1, 9)
        t[:, 9:18] = N.reshape(-1, 9)
        if U is not None:
            t[:, 18:24] = U.reshape(-1, 6)
        t[:, 24:27] = 1 if C is None else C
        t[:, 27] = self.names[m] if isinstance(m, str) else m
        self.tris.append(t)

    # ---- forms
    def box(self, c, s, m, bevel=.02, R=None, tone=1.):
        """a box with cut edges: an edge catches light"""
        h = np.asarray(s, float) / 2
        b = min(bevel, *(h * .45))
        Q = []
        for a in range(3):
            u, w = (a + 1) % 3, (a + 2) % 3
            for e in (-1, 1):
                p = np.zeros((4, 3))
                p[:, a] = e * h[a]
                p[:, u] = np.array([-1, 1, 1, -1]) * (h[u] - b)
                p[:, w] = np.array([-1, -1, 1, 1]) * (h[w] - b)
                Q.append(p if e > 0 else p[::-1])
        if b > 1e-5:
            for a in range(3):
                u, w = (a + 1) % 3, (a + 2) % 3
                for i in (-1, 1):
                    for j in (-1, 1):
                        p = np.zeros((4, 3))
                        p[:, a] = np.array([-1, 1, 1, -1]) * (h[a] - b)
                        p[:, u] = i * (h[u] - np.array([0, 0, b, b]))
                        p[:, w] = j * (h[w] - np.array([b, b, 0, 0]))
                        Q.append(p if i * j > 0 else p[::-1])
            for sx in (-1, 1):
                for sy in (-1, 1):
                    for sz in (-1, 1):
                        g = np.array([sx, sy, sz])
                        p = np.array([g * (h - [0, b, b]), g * (h - [b, 0, b]), g * (h - [b, b, 0]), g * (h - [b, b, 0])])
                        Q.append(p if sx * sy * sz > 0 else p[::-1])
        Q = np.array(Q)
        self.add(np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]), m, R=R, at=c, C=np.full(3, tone))

    def quad(self, a, b, c, d, m, tone=1.):
        P = np.array([a, b, c, d], float)
        self.add([P[[0, 1, 2]], P[[0, 2, 3]]], m, C=np.full(3, tone))

    def pipe(self, pts, r, m, n=12, cap=True, tone=1.):
        """a round bar through points. r: one number or one for each point"""
        P = np.asarray(pts, float)
        r = np.broadcast_to(np.asarray(r, float), (len(P),))
        T = np.gradient(P, axis=0) if len(P) > 2 else np.repeat((P[1:] - P[:-1]), 2, 0)
        T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-12
        x = np.cross(T[0], [0, 1, 0] if abs(T[0][1]) < .9 else [1, 0, 0])
        rings, nor = [], []
        for i in range(len(P)):
            x = x - T[i] * (x @ T[i])
            x /= np.linalg.norm(x)
            y = np.cross(T[i], x)
            a = np.arange(n) * 2 * np.pi / n
            d = np.cos(a)[:, None] * x + np.sin(a)[:, None] * y
            nor.append(d)
            rings.append(P[i] + d * r[i])
        rings, nor = np.array(rings), np.array(nor)
        j = np.roll(np.arange(n), -1)
        A, B, C, D = rings[:-1], rings[:-1][:, j], rings[1:][:, j], rings[1:]
        a, b, c, d = nor[:-1], nor[:-1][:, j], nor[1:][:, j], nor[1:]
        self.add(np.concatenate([np.stack([A, B, C], 2).reshape(-1, 3, 3), np.stack([A, C, D], 2).reshape(-1, 3, 3)]), m, N=np.concatenate([np.stack([a, b, c], 2).reshape(-1, 3, 3), np.stack([a, c, d], 2).reshape(-1, 3, 3)]), C=np.full(3, tone))
        if cap:
            for e, s in ((0, -1), (-1, 1)):
                k = rings[e]
                self.add(np.stack([np.repeat(P[e][None], n, 0), k, k[j]], 1), m, C=np.full(3, tone))

    def ball(self, c, r, m, n=24, squash=(1, 1, 1), tone=1.):
        u, w = np.meshgrid(np.linspace(0, 2 * np.pi, n * 2 + 1), np.linspace(0, np.pi, n + 1))
        d = np.stack([np.sin(w) * np.cos(u), np.cos(w), np.sin(w) * np.sin(u)], -1)
        A, B, C, D = d[:-1, :-1], d[:-1, 1:], d[1:, 1:], d[1:, :-1]
        n3 = np.concatenate([np.stack([A, B, C], 2).reshape(-1, 3, 3), np.stack([A, C, D], 2).reshape(-1, 3, 3)])
        self.add(n3 * r * np.asarray(squash), m, N=n3, at=c, C=np.full(3, tone))

    def rock(self, c, r, m, rng, n=9):
        """a broken stone: a ball cut by random planes, with flat sides"""
        u, w = np.meshgrid(np.linspace(0, 2 * np.pi, n * 2 + 1), np.linspace(0, np.pi, n + 1))
        d = np.stack([np.sin(w) * np.cos(u), np.cos(w), np.sin(w) * np.sin(u)], -1)
        k = np.ones(d.shape[:2])
        for _ in range(11):
            q = rng.normal(0, 1, 3)
            q /= np.linalg.norm(q)
            e = np.maximum(d @ q, 1e-3)
            k = np.minimum(k, np.where(d @ q > .1, rng.uniform(.52, .92) / e, 9))
        p = d * k[..., None] * rng.uniform([.8, .5, .8], [1.3, .85, 1.2])
        A, B, C, D = p[:-1, :-1], p[:-1, 1:], p[1:, 1:], p[1:, :-1]
        self.add(np.concatenate([np.stack([A, B, C], 2).reshape(-1, 3, 3), np.stack([A, C, D], 2).reshape(-1, 3, 3)]) * r, m, R=turn(rng.uniform(0, 360), rng.uniform(-20, 20)), at=c)

    def land(self, x, z, y, m, tone=None):
        """ground: x and z are the lines, y[z, x] the height"""
        X, Z = np.meshgrid(x, z)
        P = np.stack([X, y, Z], -1)
        gx, gz = np.gradient(y, x, axis=1), np.gradient(y, z, axis=0)
        n = np.stack([-gx, np.ones_like(y), -gz], -1)
        n /= np.linalg.norm(n, axis=-1, keepdims=True)
        f = lambda q: np.concatenate([np.stack([q[:-1, :-1], q[1:, 1:], q[:-1, 1:]], 2).reshape(-1, 3, 3), np.stack([q[:-1, :-1], q[1:, :-1], q[1:, 1:]], 2).reshape(-1, 3, 3)])
        self.add(f(P), m, N=f(n))

    # ---- lamps
    def lamp(self, p, rgb, r=.05, seen=None, haze=True, skip=None):
        """a small ball of light. rgb: strength. seen: a name for its glowing ball"""
        self.lights.append([0, *p, *rgb, r, 0, -1, 0, 0, 0, 0, 0 if haze else 1, r * 1.3 if skip is None else skip])
        if seen:
            k = np.asarray(rgb, float)
            self.mat(seen, (0, 0, 0), e=k / k.max() * 9)
            self.ball(p, r, seen, 10)

    def spot(self, p, to, rgb, deg=30., soft=.5, r=.05, haze=True, skip=0.):
        d = np.asarray(to, float) - p
        d /= np.linalg.norm(d)
        a = np.radians(deg / 2)
        self.lights.append([1, *p, *rgb, r, *d, np.cos(a * (1 - soft)), np.cos(a), 0, 0 if haze else 1, skip])

    def sun(self, way, rgb, r=.005, haze=True):
        d = np.asarray(way, float) / np.linalg.norm(way)
        self.lights.append([2, 0, 0, 0, *rgb, r, *d, 0, 0, 0, 0 if haze else 1, 0])

    def pane(self, p, way, half, rgb, haze=True, skip=.02):
        """a flat lamp. half: half sizes (side, up)"""
        d = np.asarray(way, float) / np.linalg.norm(way)
        self.lights.append([3, *p, *rgb, .02, *d, 0, half[0], half[1], 0 if haze else 1, skip])

    def flame(self, foot, r, h, k=1., seed=0., smoke=1.):
        self.fires.append([*foot, r, h, k, seed, smoke])

    # ---- things of the game
    def ship(self, ident, R=None, at=(0, 0, 0), size=1., plate=3., tint=1., glow=1., cut=None, rooms=2.4, lit=.55, rough=0., made=('ship',), skin='hull'):
        """made: ('suit', 'a:exu:suit:stand:.2') or ('rig', 'exu:rig1') for the other things of export.mjs"""
        f = self.work / f"{ident.replace('/', '-')}.f32"
        if not f.exists() or made[0] == 'suit':
            subprocess.run(['node', HERE / 'export.mjs', self.work, self.three, made[0], made[1] if len(made) > 1 else ident], check=True)
        a = np.fromfile(f, 'f4').reshape(-1, 3, 13).astype('f8')
        if cut is not None:
            a = a[cut(a[:, :, :3].mean(1))]
        k = np.round(a[:, 0, 9:13], 3)
        for q in np.unique(k, axis=0):
            t = a[(k == q).all(1)]
            n = f"{ident}{q}{size}{glow}{tint}{lit}{rough}{skin}"
            if n not in self.names:
                kind = 'cloth' if made[0] == 'suit' and q[3] == 3 else 'rooms' if q[3] == 7 else 'plain' if q[2] > .5 else skin if q[3] in (1, 6, 5) else 'paint'
                self.mat(n, np.full(3, tint), kind, max(.2, q[0] + rough), min(q[1], .55), scale=(rooms if q[3] == 7 else plate) * size, bump=1. if kind == 'hull' else .10 if kind == 'cloth' else 0, wear=1 - lit if q[3] == 7 else .35)
                if q[2] > 0:
                    self.mats[-1][7:10] = [1, 1, 1]
            i = self.names[n]
            if q[2] > 0:  # what glows has the colour of its paint
                for c in np.unique(np.round(t[:, 0, 6:9], 3), axis=0):
                    g = t[(np.round(t[:, 0, 6:9], 3) == c).all(1)]
                    e = f'{n}{c}'
                    if e not in self.names:
                        self.mats.append([*self.mats[i][:4], .02, .02, .02, *(c * q[2] * glow * (5 if q[3] != 7 else 7)), *self.mats[i][10:]])
                        self.names[e] = len(self.mats) - 1
                    self.add(g[:, :, :3] * size, e, N=g[:, :, 3:6], R=R, at=at)
            else:
                self.add(t[:, :, :3] * size, i, N=t[:, :, 3:6], C=t[:, 0, 6:9], R=R, at=at)
        return a

    def man(self, who, clip='standA', t=.3, at=(0, 0, 0), yaw=0., tint=(.2, .2, .2), hair=None, **o):
        """a person of the game. yaw 0 looks along +x. o: see Rig.solve() in human-act.js"""
        self.men.append((who, clip, t, dict(o, at=[float(x) for x in at], yaw=float(np.radians(yaw))), tint))

    def people(self):
        if not self.men:
            return
        out = self.work / 'men'
        subprocess.run(['node', HERE / 'export.mjs', out, self.three, 'man', *[f'{w}:{c}:{t}:{json.dumps(o)}' for w, c, t, o, _ in self.men]], check=True, stdout=subprocess.DEVNULL)
        for i, (*_, tint) in enumerate(self.men):
            a = np.fromfile(out / f'man-{i}.f32', 'f4').reshape(-1, 3, 15).astype('f8')
            col = np.asarray(Image.open(out / f'man-{i}-col.webp').convert('RGB'))
            hair = np.asarray(Image.open(out / f'man-{i}-hair.webp').convert('L').resize((256, 256)))
            px = np.dstack([col, np.full(col.shape[:2], 255, 'u1')])
            px[512:768, 512:768, 3] = hair
            rest = np.asarray(Image.open(out / f'man-{i}-nrm.webp').convert('RGB').resize((1024, 1024), Image.BICUBIC)).astype('f8') / 127.5 - 1
            nrm = np.zeros((1024, 1024, 4), 'u1')
            nrm[..., :3] = 128
            uv = a[:, :, 12:14] * 1024
            M = a[:, :, 3:12].reshape(-1, 3, 3, 3)
            for u, m in zip(uv, M):  # the folds lie in a picture of the rest pose; here they turn with the bones
                x0, y0 = np.floor(u.min(0) - 1).astype(int).clip(0, 1023)
                x1, y1 = np.ceil(u.max(0) + 1).astype(int).clip(1, 1024)
                X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5)
                d = (u[1, 0] - u[0, 0]) * (u[2, 1] - u[0, 1]) - (u[2, 0] - u[0, 0]) * (u[1, 1] - u[0, 1])
                if abs(d) < 1e-9:
                    continue
                b = ((X - u[0, 0]) * (u[2, 1] - u[0, 1]) - (u[2, 0] - u[0, 0]) * (Y - u[0, 1])) / d
                c = ((u[1, 0] - u[0, 0]) * (Y - u[0, 1]) - (X - u[0, 0]) * (u[1, 1] - u[0, 1])) / d
                e = 1.5 / np.sqrt(abs(d)) if abs(d) > 0 else 0
                ok = (b > -e) & (c > -e) & (b + c < 1 + e)
                if not ok.any():
                    continue
                n = np.einsum('ij,kj->ki', m[0] * .34 + m[1] * .33 + m[2] * .33, rest[y0:y1, x0:x1][ok])
                n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
                nrm[y0:y1, x0:x1][ok] = np.c_[(n * 127.5 + 127.5).clip(0, 255), np.full(len(n), 255)].astype('u1')
            k = len(self.tex)
            self.tex += [px, nrm]
            part = a[:, 0, 14].round().astype(int)
            g = np.cross(a[:, 1, :3] - a[:, 0, :3], a[:, 2, :3] - a[:, 0, :3])
            N = np.repeat((g / (np.linalg.norm(g, axis=1, keepdims=True) + 1e-20))[:, None], 3, 1)
            for p, (kind, rgb, ro) in {0: ('plain', (1, 1, 1), .55), 1: ('dress', np.asarray(tint) * 2.1, .88), 2: ('plain', (.9, .9, .9), .85), 3: ('plain', (.5, .5, .5), .55), 4: ('plain', (1, 1, 1), .7), 5: ('plain', (.95, .95, .95), .15)}.items():
                q = part == p
                if q.any():
                    self.mat(f'man{i}-{p}', rgb, kind, ro, tex=k, nrm=k + 1, cut=int(p == 4))
                    self.add(a[q][:, :, :3], f'man{i}-{p}', N=N[q], U=a[q][:, :, 12:14])

    # ---- the picture
    def look(self, eye, aim, deg=40., up=(0, 1, 0), lens=0., focus=10.):
        self.cam = [*eye, *aim, *up, deg, lens, focus]

    def write(self, d):
        d.mkdir(parents=True, exist_ok=True)
        for f in d.glob('*'):
            f.unlink()
        s = lambda n, a: np.asarray(a, 'f4').tofile(d / n)
        self.people()
        s('cam.f32', self.cam)
        s('mats.f32', self.mats)
        s('tris.f32', np.concatenate(self.tris))
        s('lights.f32', self.lights)
        s('env.f32', self.env)
        if self.fires:
            s('fire.f32', self.fires)
        if self.fog:
            s('fog.f32', self.fog + [0] * (16 - len(self.fog)))
        for i, t in enumerate(self.tex):
            with open(d / f'tex{i}.bin', 'wb') as f:
                np.array([t.shape[1], t.shape[0]], 'i4').tofile(f)
                t.astype('u1').tofile(f)

    def mist(self, k, rgb=(.9, .95, 1), g=.35, floor=0., high=0., size=0., patchy=0., even=(0, 0, 0), reach=0.):
        self.fog = [k, *rgb, g, floor, high, size, patchy, *even, reach]


# ---------- the film
def wide(a, s):
    """a wide soft copy: made small, blurred there, made large again"""
    H, W = a.shape[:2]
    k = max(1, int(s / 3))
    h, w = H // k, W // k
    b = np.stack([np.asarray(Image.fromarray(a[..., c].astype('f4')).resize((w, h), Image.BOX)) for c in range(3)], -1)
    r = int(np.ceil(s / k * 3))
    g = np.exp(-.5 * (np.arange(-r, r + 1) / (s / k)) ** 2)
    g /= g.sum()
    for ax in (0, 1):
        q = np.pad(b, [(r, r) if i == ax else (0, 0) for i in range(3)], 'edge')
        b = sum(g[i] * np.take(q, np.arange(i, i + b.shape[ax]), ax) for i in range(2 * r + 1))
    return np.stack([np.asarray(Image.fromarray(b[..., c].astype('f4')).resize((W, H), Image.BICUBIC)) for c in range(3)], -1)


def curve(x):
    """light to picture: soft in the bright part, true black, bright colours go pale"""
    m = np.array([[.842, .078, .080], [.042, .878, .080], [.042, .078, .880]])
    y = np.maximum(x @ m.T, 1e-9)
    y = np.clip((np.log2(y) + 10.) / 13.6, 0, 1)
    y2 = y * y
    y = 15.5 * y2 * y2 * y2 - 40.14 * y2 * y2 * y + 31.96 * y2 * y2 - 6.868 * y2 * y + .4298 * y2 + .1191 * y - .00232
    y = y @ np.linalg.inv(m).T
    return np.clip(y, 0, 1)


def film(c, out, ex=1., glow=.12, sat=1.12, dark=.5, grain=.012, seed=3, crush=.0, tint=(1, 1, 1), deep=(0, 0, 0)):
    H, W = c.shape[:2]
    c = np.maximum(c, 0) * ex * np.asarray(tint)
    hot = np.minimum(np.maximum(c - .7, 0), 14)
    c = c + glow * (.55 * wide(hot, W / 420) + .3 * wide(hot, W / 110) + .15 * wide(hot, W / 30)) + glow * .09 * wide(c, W / 16)
    y, x = np.mgrid[0:H, 0:W]
    r = np.hypot((x / W - .5) * 1.0, (y / H - .5) * .75)
    c = c * (1 - dark * np.clip(r * 1.45, 0, 1) ** 2.4)[..., None]
    p = curve(c)
    p = np.clip((p - crush) / (1 - crush), 0, 1)
    p = p * p * (3 - 2 * p) * .35 + p * .65
    l = (p @ [.2126, .7152, .0722])[..., None]
    p = np.clip(l + (p - l) * sat, 0, 1) + np.asarray(deep) * (1 - l) ** 6
    n = np.random.default_rng(seed).normal(0, 1, (H, W, 1))
    p = np.clip(p + n * grain * (.35 + .65 * np.sqrt(l)) * (1 - .6 * l), 0, 1)
    Image.fromarray((p * 255 + np.random.default_rng(1).random(p.shape)).clip(0, 255).astype('u1')).save(out, quality=93, subsampling=0)
    g = p @ [.2126, .7152, .0722]
    print(Path(out).name, f'under 5 %: {(g < .05).mean():.0%}, under 20 %: {(g < .2).mean():.0%}, over 80 %: {(g > .8).mean():.1%}, middle {g.mean():.3f}', flush=True)
    return p


# ---------- the sky behind: plates that stand where no ray found a thing
def fbm(shape, size, seed=0, octaves=6):
    H, W = shape
    r = np.random.default_rng(seed)
    a, k, w = np.zeros(shape), .5, 0
    for o in range(octaves):
        s = size / 2 ** o
        if s < 1.5:
            break
        g = r.random((int(H / s) + 4, int(W / s) + 4)).astype('f4')
        q = np.asarray(Image.fromarray(g).resize((int(g.shape[1] * s), int(g.shape[0] * s)), Image.BICUBIC))
        oy, ox = r.integers(0, max(1, q.shape[0] - H)), r.integers(0, max(1, q.shape[1] - W))
        a += k * q[oy:oy + H, ox:ox + W]
        w += k
        k *= .5
    return a / w


def stars(W, H, seed=5, many=1., k=1.):
    r = np.random.default_rng(seed)
    a = np.zeros((H, W, 3))
    n = int(1500 * many)
    x, y = r.random(n) * (W - 4) + 2, r.random(n) * (H - 4) + 2
    i = .02 / (r.random(n) ** .62 + .012)
    t = r.random(n)[:, None]
    col = (1 - t) * np.array([1, .86, .70]) + t * np.array([.75, .87, 1.15])
    s = W / 2560
    for px, py, b, c in zip(x, y, i, col):
        R = int(np.ceil(2.4 * s)) + 1
        X, Y = np.meshgrid(np.arange(int(px) - R, int(px) + R + 1), np.arange(int(py) - R, int(py) + R + 1))
        ok = (X >= 0) & (Y >= 0) & (X < W) & (Y < H)
        g = np.exp(-((X - px) ** 2 + (Y - py) ** 2) / (2 * (.62 * s + .28) ** 2))
        a[Y[ok], X[ok]] += (g[ok] * b)[:, None] * c * k
    return a


def rays(cam, W, H):
    """the way of the ray of each point"""
    e, a, u, deg = np.array(cam[:3]), np.array(cam[3:6]), np.array(cam[6:9]), cam[9]
    f = (a - e) / np.linalg.norm(a - e)
    r = np.cross(f, u)
    r /= np.linalg.norm(r)
    u = np.cross(r, f)
    t = np.tan(np.radians(deg) / 2)
    y, x = np.mgrid[0:H, 0:W] + .5
    d = f + ((2 * x / W - 1) * t * W / H)[..., None] * r + ((1 - 2 * y / H) * t)[..., None] * u
    return d / np.linalg.norm(d, axis=-1, keepdims=True)


def n3(p, seed=0):
    """soft noise in space, 0 to 1"""
    i = np.floor(p).astype(np.int64)
    f = p - i
    f = f * f * (3 - 2 * f)
    o = 0.
    for q in range(8):
        d = np.array([q & 1, (q >> 1) & 1, q >> 2])
        c = i + d
        h = (c[..., 0] * 374761393 + c[..., 1] * 668265263 + c[..., 2] * 2147483647 + seed * 97) & 0xffffffff
        h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff
        h = ((h ^ (h >> 16)) & 0xffffff) / 16777216.
        o = o + h * np.prod(np.where(d == 1, f, 1 - f), -1)
    return o


def f3(p, n=6, seed=0):
    a, k, w = 0., .5, 0
    for o in range(n):
        a = a + k * n3(p, seed + o)
        w += k
        k *= .5
        p = p * 2.03 + 7.7
    return a / w


def planet(D, c, r, sun, base, e=(0, 0, 0), air=None, bands=0., seed=1, night=.0015, tilt=0.):
    """a world as seen along the rays D from e. gives colour and how much it covers. base: two or three colours"""
    c, e, sun = np.array(c, float), np.array(e, float), np.array(sun, float) / np.linalg.norm(sun)
    o = e - c
    b = D @ o
    q = b * b - (o @ o - r * r)
    H, W = q.shape
    near = np.sqrt(np.maximum((o @ o) - b * b, 0)) / r  # 1 at the edge of the disc
    px = np.abs(np.diff(near, axis=1)).max() + 1e-9
    cover = np.clip((1 - near) / px + .5, 0, 1) * (b < 0)
    t = -b - np.sqrt(np.maximum(q, 0))
    n = (o + D * t[..., None]) / r
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    R = rot((0, 0, 1), tilt)
    m = n @ R
    if bands:
        w = f3(m * [3, 9, 3], 5, seed)
        x = f3(np.stack([m[..., 1] * bands + (w - .5) * 1.5, w * .4, w * 0 + seed], -1), 5, seed + 3)
        fine = f3(m * [6, 40, 6] + w[..., None] * 2.5, 5, seed + 9)
        x = np.clip(.5 + (x - .5) * 2.1 + (fine - .5) * .5, 0, 1)
    else:
        w = f3(m * 2.2, 7, seed)
        x = np.clip(.5 + (f3(m * 3.4 + w[..., None] * 1.8, 8, seed + 5) - .5) * 2.8, 0, 1)
    B = np.array(base)
    k = x * (len(B) - 1)
    i = np.minimum(k.astype(int), len(B) - 2)
    col = B[i] + (B[i + 1] - B[i]) * (k - i)[..., None]
    mu = n @ sun
    lit = np.clip(mu, 0, 1) ** .9
    out = col * (lit[..., None] * 1.0 + night)
    if air is not None:
        rim = np.clip(1 - np.abs(np.einsum('ijk,ijk->ij', n, D)), 0, 1)
        out = out * (1 - .55 * rim[..., None] ** 3) + np.array(air) * (rim ** 3.2 * np.clip(mu * 1.6 + .25, 0, 1))[..., None] * 1.5
        halo = np.clip(1 - (near - 1) / .028, 0, 1) ** 3 * (near > 1) * (b < 0)
        p = o + D * (-b)[..., None]
        p /= np.linalg.norm(p, axis=-1, keepdims=True)
        out = out * cover[..., None] + np.array(air) * (halo * np.clip((p @ sun) * 1.3 + .2, 0, 1))[..., None] * .9
        return out, np.maximum(cover, 0)
    return out * cover[..., None], cover


def rings(D, c, r, n, sun, col, r1=1.35, r2=2.4, seed=4, k=1.):
    """rings of a world at c with radius r, seen from the eye at 0. gives colour, cover and which part lies in front of the world"""
    c, n = np.array(c, float), np.array(n, float) / np.linalg.norm(n)
    sun = np.array(sun, float) / np.linalg.norm(sun)
    q = D @ n
    t = (c @ n) / np.where(np.abs(q) < 1e-6, 1e-6, q)
    p = D * t[..., None] - c
    d = np.linalg.norm(p, axis=-1) / r
    x = np.clip((d - r1) / (r2 - r1), 0, 1)
    g = np.random.default_rng(seed)
    line = np.zeros(4000)
    for m in (9, 23, 61, 170, 460, 1300):
        line += np.interp(np.linspace(0, 1, 4000), np.linspace(0, 1, m), g.random(m)) * (1 / m ** .28)
    line = np.clip((line - line.min()) / np.ptp(line) * 1.9 - .45, 0, 1)
    line[2350:2480] *= .06
    a = line[(x * 3999).astype(int)] * np.clip((d - r1) * 14, 0, 1) * np.clip((r2 - d) * 9, 0, 1) * (t > 0)
    s = p @ sun  # the shadow of the world lies over a part
    off = np.linalg.norm(p - s[..., None] * sun, axis=-1) / r
    dark = np.where(s < 0, np.clip((off - .985) * 40, 0, 1), 1)
    return (np.array(col) * (a * k * (.02 + .98 * dark))[..., None]), a * .85, t < c @ c / np.maximum(D @ c, 1e-6)
