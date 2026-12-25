"""The bridge of No More Beyond. One long blade of black stone; on it lies black liquid that stands up into the fleet. Over it hangs the
loom: a thousand needles of Xenoform metal with nevenite behind them, which hold the liquid in its shape. All light comes from one slit
in the bow wall, where a star stands. x: to the bow, the crew stands at y > 0 and looks to -y. Metres.
SHOTS: camera, people and light of each picture. build(shot) makes the scene, shoot.py renders it."""
import bpy
import numpy as np

import kit
import mat
from crew_nmb import EDGE, TOP

sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
X0, X1 = -4.4, 4.7
WIDE = lambda x: 1.30 * np.clip((x - X0) / 4.6, 0, 1) ** .72 * (1 - .50 * sm(1.8, X1, x))
SLIT = dict(x=8.8, y=-.75, w=.40, z0=.55, z1=4.05)
# x, y, height over the table, length, turn (degrees), kind
FLEET = [(.62, -.60, .150, 1.55, 7, 'flag'), (1.98, -.42, .10, .60, 10, 'escort'), (-.72, -.40, .085, .52, 5, 'escort'), (1.72, -.88, .09, .55, 4, 'escort'), (-.42, -.78, .06, .34, 9, 'escort'),
         (3.30, -.42, .10, .46, 186, 'foe'), (3.05, -.72, .075, .34, 193, 'foe'), (3.85, -.55, .08, .36, 178, 'foe')]


def shell(M):
    """frames, panels, floor, ceiling"""
    half = [(3.35, 0), (3.62, .95), (3.60, 1.9), (3.22, 2.95), (2.45, 3.75), (1.35, 4.25), (0, 4.42)]
    path = np.array(half + [(-y - .9, z) for y, z in half[::-1][1:]])
    path[:, 0] -= .0
    # one point more in each bend, so that light runs round it
    q = [path[0]]
    for a, b, c in zip(path[:-2], path[1:-1], path[2:]):
        q += [b + (a - b) * .16, b + (a - b) * .04 + (c - b) * .04, b + (c - b) * .16]
    path = np.array(q + [path[-1]])
    xs = np.arange(-7.6, 8.6, 1.35)
    places = []
    for i, x in enumerate(xs):
        kit.band(f'frame{i}', path, 0, .30, 0, x - .035, x + .035, M['frame'], .008)
        kit.band(f'flange{i}', path, .0, .045, 0, x - .13, x + .13, M['frame'], .008)
        kit.band(f'back{i}', path, -.28, -.20, 0, x - .20, x + .20, M['frame'], .010)
        d = np.gradient(path, axis=0)
        L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
        for s in np.arange(.12, L[-1], .19):
            y, z = np.interp(s, L, path[:, 0]), np.interp(s, L, path[:, 1])
            t = np.array([np.interp(s, L, d[:, 0]), np.interp(s, L, d[:, 1])])
            t /= np.linalg.norm(t)
            for e in (-.095, .095):
                places.append(((x + e, y - t[1] * .045, z + t[0] * .045), (0, -t[1], t[0])))
    b = kit.Bag()
    for p, ax in places:
        b.lathe(p, ax, [(0, .011), (.005, .011), (.007, .009), (.007, .005), (.003, .005)], 10)
    b.make('bolts', M['steel'])
    kit.band('hull', path, -.62, -.52, 0, -8.6, 8.9, M['hull'], None)
    # panels between the frames: plates with a gap, two depths, some open with pipes behind
    rng = np.random.default_rng(4)
    seg = np.linspace(0, 1, 15)
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
    at = lambda s: np.array([np.interp(s, L, path[:, 0]), np.interp(s, L, path[:, 1])])
    pb, fb = kit.Bag(), kit.Bag()
    for i, x in enumerate(xs[:-1]):
        for j in range(len(seg) - 1):
            a, c = at(seg[j] * L[-1] + .012), at(seg[j + 1] * L[-1] - .012)
            t = (c - a) / np.linalg.norm(c - a)
            nrm = np.array([-t[1], t[0]])
            ang = np.arctan2(t[1], t[0])
            kind = rng.random()
            depth = -.30 - (.05 if kind > .55 else 0)
            m = (a + c) / 2 + nrm * depth
            ln = np.linalg.norm(c - a)
            if kind < .16:  # open: a tray with pipes
                for k in range(5):
                    y = a + (c - a) * (k + .5) / 5 + nrm * -.42
                    fb.rod((x + .14, *y), (x + 1.21, *y), .014 + .012 * rng.random(), n=12)
                continue
            split = rng.choice([1, 1, 2, 3])
            for k in range(split):
                w = 1.03 / split
                cx = x + .675 + (k - (split - 1) / 2) * w
                pb.box((cx, *m), (w - .014, ln, .03), (ang, 0, 0))
                if kind > .7:  # cooling ribs
                    for r in range(int(ln / .035)):
                        y = a + (c - a) * (r + .5) / int(ln / .035) + nrm * (depth + .024)
                        fb.box((cx, *y), (w - .10, .008, .034), (ang, 0, 0))
                elif kind > .45:
                    for e in (-1, 1):
                        for g in (.12, .88):
                            y = a + (c - a) * g + nrm * (depth + .017)
                            fb.rod((cx + e * (w / 2 - .05), *y), (cx + e * (w / 2 - .05), *(y + nrm * .006)), .009, n=8)
    pb.make('panels', M['panel'], .005)
    fb.make('ribs', M['steel'])
    # the floor: slabs, and along the wall a raised edge with cable ducts
    kit.mesh('floor', [(-9, -4.6, 0), (9, -4.6, 0), (9, 3.9, 0), (-9, 3.9, 0)], [[0, 1, 2, 3]], M['floor'])
    b = kit.Bag()
    for x in np.arange(-7.6, 8.4, .675):
        for y in (3.03, -3.93):
            b.box((x + .3375, y, .055), (.655, .46, .11))
    b.make('kerb', M['frame'], .008)
    # rail along the far wall
    for y in (2.72, -3.62):
        kit.tube('rail', [(x, y, .98) for x in np.linspace(-7.4, 8.2, 24)], .019, M['brass'])
        b = kit.Bag()
        for x in np.arange(-7.2, 8.3, 1.35):
            b.rod((x, y, .11), (x, y, .96), .012, n=12)
            b.lathe((x, y, .11), (0, 0, 1), [(0, .045), (.008, .045), (.012, .02)], 16)
            b.lathe((x, y, .945), (0, 0, 1), [(0, .017), (.05, .024), (.06, .024)], 14)
        b.make('posts', M['steel'])


def bow(M, k):
    """the thick wall with the slit"""
    s = SLIT
    x, y, w, z0, z1 = s['x'], s['y'], s['w'] / 2, s['z0'], s['z1']
    b = kit.Bag()
    for a, c in ((-5.2, y - w), (y + w, 4.4)):
        b.box((x + .35, (a + c) / 2, 2.4), (.7, c - a, 5.4))
    b.box((x + .35, y, z0 / 2 - .1), (.7, 2 * w, z0 + .2))
    b.box((x + .35, y, z1 + .8), (.7, 2 * w, 1.6))
    b.make('bow', M['stone'], .02)
    b = kit.Bag()  # leaves of the shutter in the depth of the slit
    for i, e in enumerate(np.linspace(z0 + .25, z1 - .25, 7)):
        b.box((x + .42, y, e), (.30, 2 * w, .010))
    for d in (-1, 1):
        b.box((x - .012, y + d * (w + .055), (z0 + z1) / 2), (.05, .07, z1 - z0 + .2))
        for z in np.arange(z0, z1, .22):
            b.lathe((x - .037, y + d * (w + .055), z), (-1, 0, 0), [(0, .014), (.007, .014), (.009, .010)], 10)
    b.make('shutter', M['steel'], .003)
    o = kit.mesh('star', [(x + .9, y - 1.2, z0 - .5), (x + .9, y + 1.2, z0 - .5), (x + .9, y + 1.2, z1 + .5), (x + .9, y - 1.2, z1 + .5)], [[0, 1, 2, 3]], M['star'])
    o.visible_diffuse = o.visible_glossy = o.visible_volume_scatter = False
    g = o.copy()  # what the black mirror sees: the same slit, weak enough to stay clean
    del g


def hull(kind, n=150, m=72):
    """a ship as a skin of cuts from bow (v = 0) to stern: length 1, x forward. Steps, decks and slots are in the cuts"""
    v, u = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 2 * np.pi, m, endpoint=False), indexing='ij')
    end = (1 - np.clip(v, 0, 1) ** 16) ** .5
    s, c = np.sin(u), np.cos(u)
    pw = lambda a, e: np.sign(a) * np.abs(a) ** e
    if kind == 'foe':
        w = .19 * np.sin(np.pi * v ** .75) ** .6 * (1 - .35 * np.exp(-((v - .52) / .07) ** 2))
        h, d, e, f = .115 * np.sin(np.pi * v ** .8) ** .7, .10 * np.sin(np.pi * v ** .8) ** .8, .8, .9
    else:
        w = (.004 + .080 * sm(0, .8, v) ** 1.2) * end * (1.25 if kind == 'escort' else 1)
        h = (.002 + .030 * sm(0, .7, v) + .042 * sm(.56, .66, v) * sm(1.02, .84, v)) * end
        d, e, f = (.002 + .045 * sm(0, .55, v) * sm(1.25, .6, v)) * end, 1.5, 1.05
    P = np.stack([.5 - v, -pw(c, f) * w, np.where(s > 0, pw(s, e) * h, -np.abs(s) ** e * d)], -1)
    rng = np.random.default_rng(len(kind))
    # panel steps: cuts across and along, each field a little higher or lower
    a, b = np.floor(v * 26).astype(int), np.floor(u / (2 * np.pi) * 14).astype(int)
    f1 = rng.random((40, 20))[a, b]
    f2 = rng.random((90, 40))[np.floor(v * 70).astype(int), np.floor(u / (2 * np.pi) * 30).astype(int)]
    line = np.minimum(np.abs((v * 26) % 1 - .5), np.abs((u / (2 * np.pi) * 14) % 1 - .5))
    k = 1 + (.10 * f1 + .06 * f2 - .10 * (line > .46)) * sm(.04, .2, v)
    P[..., 1:] *= k[..., None]
    F = [[i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j] for i in range(n - 1) for j in range(m)]
    F += [[(n - 1) * m + j for j in range(m)], [j for j in range(m)][::-1]]
    b = kit.Bag()
    b.add(P.reshape(-1, 3), F)
    if kind != 'foe':
        for x, z, l, w_, h_ in ((-.16, .066, .13, .030, .020), (-.20, .080, .075, .020, .018), (-.225, .094, .035, .012, .012), (.05, .034, .10, .020, .008)):
            b.box((x, 0, z), (l, w_, h_))
        for i in range(9 if kind == 'flag' else 3):
            b.rod((-.14 - .013 * i, .004 * (-1) ** i, .07), (-.14 - .013 * i, .004 * (-1) ** i, .125 - .004 * i), .0012, .0004, n=5)
        for e in (-1, 1):
            b.box((-.30, e * .088, -.004), (.20, .030, .022))
            b.box((-.28, e * .118, -.010), (.12, .040, .007))
            for i in range(6):
                b.box((.10 - .05 * i, e * (.030 + .006 * i), .020 + .002 * i), (.018, .010, .010))
    else:
        for e, y in ((.10, .10), (.10, -.10), (.2, 0)):
            b.rod((.05, y * .8, .06), (.36, y * 1.7, .06 + e * .5), .022, .010, n=10)
            b.rod((.36, y * 1.7, .06 + e * .5), (.60, y * 1.1, .02 + e * .6), .010, .002, n=10)
    return np.concatenate(b.P), b.F


def field(x, y):
    """how strongly the loom pulls at the liquid: 1 at a ship, 0 far from all"""
    p = np.zeros(np.broadcast(x, y).shape)
    for a, b, h, l, t, kind in FLEET:
        c, s = np.cos(np.radians(t)), np.sin(np.radians(t))
        u, v = (x - a) * c + (y - b) * s, -(x - a) * s + (y - b) * c
        q = np.hypot(np.maximum(0, np.abs(u + .05 * l) - .36 * l) / (.16 * l + .03), v / (.075 * l + .035))
        p = np.maximum(p, np.exp(-q ** 1.35) * min(1., h / .12) ** .5)
    return p


def table(M):
    n, k = 220, 26
    x = np.linspace(X0, X1, n)
    w = np.maximum(WIDE(x), .012)
    # cut through the blade, from the blunt side over the top to the edge and back under it
    d = np.minimum(1, w / .5)[:, None]
    top = np.array([[0, -.040], [0, -.014], [.004, -.004], [.014, 0], [.10, 0], [.35, 0], [.65, 0], [.93, 0], [.985, -.001], [1, -.007]])
    low = np.array([[1, -.011], [.62, -.22], [.34, -.33], [.16, -.27], [.05, -.12], [.015, -.06]])
    P = []
    for q, under in ((top, 0), (low, 1)):
        for a, z in q:
            y = (np.minimum(a, w) if a < .05 else a * w) * np.ones(n)
            P.append(np.stack([x, -y, TOP + z * (d[:, 0] if under and z < -.02 else np.ones(n))], 1))
    P = np.stack(P, 1)
    k = P.shape[1]
    F = [[i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j] for i in range(n - 1) for j in range(k)] + [list(range(k)), [(n - 1) * k + j for j in range(k)][::-1]]
    o = kit.mesh('blade', P.reshape(-1, 3), F, M['table'], True)
    kit.recalc(o)
    # a steel lip along the blunt side with joints, and the rail of the clamps under it
    b = kit.Bag()
    for a in np.arange(X0 + .9, X1 - .1, .60):
        b.box((a + .30, .006, TOP - .040), (.594, .012, .030))
        for e in (.06, .30, .54):
            b.lathe((a + e, .012, TOP - .040), (0, 1, 0), [(0, .0055), (.003, .0055), (.004, .004), (.0015, .0025)], 10)
    b.box((.4, .012, TOP - .115), (7.6, .024, .012))
    b.make('lip', M['brass'], .002)
    # the foot
    b = kit.Bag()
    for a, l in ((-1.6, .55), (1.1, 1.3), (3.4, .4)):
        b.box((a, -.34, .36), (l, .16, .72))
        b.box((a, -.34, .02), (l + .22, .42, .04))
    b.make('foot', M['frame'], .012)
    # ---- the liquid
    gx, gy = np.meshgrid(np.arange(-2.6, 4.35, .0052), np.linspace(0, 1, 230), indexing='ij')
    wv = WIDE(gx)
    lo = .13
    room_ = np.maximum(.001, wv - lo - .05) * sm(-2.6, -1.9, gx) ** .5 * sm(4.35, 4.0, gx) ** .5
    wob = .012 * np.sin(gx * 5.1 + 1) + .008 * np.sin(gx * 11.7)
    Y = -(lo + wob + gy * room_)
    f = field(gx, Y)
    # needles of liquid stand on a six-sided grid, higher where the pull is strong
    s = .0235
    a, b_ = gx / s, (Y / s) / (3 ** .5 / 2)
    best = np.full(gx.shape, 9.)
    row = np.floor(b_)
    for r in (row, row + 1):
        off = (r % 2) * .5
        c0 = np.floor(a - off)
        for c in (c0, c0 + 1):
            best = np.minimum(best, np.hypot(a - (c + off), (b_ - r) * (3 ** .5 / 2)))
    ring = sm(.05, .30, f) * sm(.97, .62, f)
    spike = np.maximum(0, 1 - best / .56) ** 1.55 * ring * (.010 + .040 * f)
    rim = (1 - (2 * gy - 1) ** 12) ** .5 * (1 - np.clip((2 * (gx + 2.6) / 6.95 - 1), -1, 1) ** 60) ** .5
    swell = .055 * f ** 2.4 + .0012 * np.sin(gx * 9 + Y * 14) + .0010 * np.sin(gx * 23 - Y * 31)
    Z = TOP + .0008 + (.0095 + swell + spike) * rim
    kit.grid('liquid', gx, Y, Z, M['liquid'])
    for i, (a, b, h, l, t, kind) in enumerate(FLEET):
        P, F = hull(kind, *((190, 96) if kind == 'flag' else (110, 56)))
        o = kit.mesh(f'ship{i}', P * l, F, M['liquid'])
        kit.recalc(o)
        o.location = (a, b, TOP + h)
        o.rotation_euler = (0, np.radians(-2.5), np.radians(t))
        r = o.modifiers.new('one', 'REMESH')
        r.mode, r.voxel_size, r.use_smooth_shade = 'VOXEL', max(.0011, l * .0019), True
        # threads of liquid that still hold the ship
        c, s = np.cos(np.radians(t)), np.sin(np.radians(t))
        g = kit.Bag()
        rng = np.random.default_rng(i)
        for q in np.linspace(-.34, .30, 9 if kind == 'flag' else 5):
            q += rng.uniform(-.02, .02)
            pr = [(e, (.0022 + .013 * ((1 - e / h) ** 5 + .55 * (e / h) ** 6)) * (l ** .5)) for e in np.linspace(0, h * .97, 14)]
            g.lathe((a + q * l * c, b + q * l * s, TOP + .022), (0, 0, 1), pr, 14)
        g.make(f'thread{i}', M['liquid'], smooth=True)


def loom(M):
    """the needles over the table and the body that holds them"""
    rng = np.random.default_rng(9)
    zc = 2.62
    out = [(-.30, 0), (-.46, .10), (-.50, .30), (-.34, .62), (-.12, .74), (.12, .74), (.34, .62), (.50, .30), (.46, .10), (.30, 0), (.30, .10), (-.30, .10)]
    for i, x in enumerate(np.arange(-3.0, 4.2, .72)):
        kit.extrude(f'loom{i}', [(y - .52, z + zc) for y, z in out], 0, x + .012, x + .70, M['hull'], .012)
        kit.extrude(f'loomband{i}', [((y * 1.05) - .52, (z - .31) * 1.05 + .31 + zc) for y, z in out[1:-3]], 0, x - .035, x + .035, M['frame'], .006)
    b, tips, c = kit.Bag(), kit.Bag(), kit.Bag()
    for x in np.arange(-2.9, 4.05, .068):
        for j, y in enumerate(np.linspace(-.25, .25, 8)):
            xx, yy = x + (j % 2) * .034, y - .52
            f = float(field(np.array(xx), np.array(yy * 1.0)))
            z = 1.98 - .30 * f + .03 * rng.normal() + .25 * sm(1.4, 3.4, abs(xx - .7))
            b.rod((xx, yy, zc + .10), (xx, yy, z + .10), .0062, n=8, cap=False)
            tips.rod((xx, yy, z + .10), (xx, yy, z), .0062, .0008, n=8)
            c.lathe((xx, yy, zc - .012), (0, 0, 1), [(0, .012), (.05, .013), (.11, .016)], 10)
            if rng.random() < .5:
                c.lathe((xx, yy, z + .16 + .4 * rng.random()), (0, 0, 1), [(0, .009), (.018, .009)], 8)
    b.make('needles', M['needle'], smooth=True)
    tips.make('tips', M['needle'], smooth=True)
    c.make('collars', M['brass'])
    kit.mesh('ore', [(-2.95, -.52 - .285, zc + .098), (4.15, -.52 - .285, zc + .098), (4.15, -.52 + .285, zc + .098), (-2.95, -.52 + .285, zc + .098)], [[3, 2, 1, 0]], M['ore'])
    # struts to the ceiling, and cables
    b = kit.Bag()
    for x in np.arange(-2.6, 4.2, 1.44):
        for e in (-1, 1):
            b.rod((x, -.52 + e * .30, zc + .60), (x + .12, -.45 + e * 1.15, 4.15), .024, n=14)
            b.rod((x, -.52 + e * .30, zc + .60), (x, -.52 + e * .40, zc + .72), .040, n=14)
    b.make('struts', M['steel'])
    for i in range(34):
        x = rng.uniform(-2.8, 4.0)
        e = rng.choice([-1, 1])
        kit.hang(f'cable{i}', (x, -.52 + e * .36, zc + .60), (x + rng.uniform(-1.1, 1.1), -.45 + e * rng.uniform(1.7, 2.9), rng.uniform(3.25, 3.9)), rng.uniform(.15, .65), rng.choice([.007, .010, .015]), M['rubber'], rng)
    for i in range(7):
        y = -.52 + (i - 3) * .052
        kit.tube(f'trunk{i}', [(x, y + .010 * rng.normal(), zc + .775 + .008 * rng.normal()) for x in np.linspace(-6.5, 5.5, 22)], .021, M['rubber'])


def things(M):
    """what people left: cups, slates, a tool roll, a coat on the rail, cases by the wall"""
    b, r = kit.Bag(), kit.Bag()
    for x, y in ((-1.93, -.085), (1.02, -.075), (2.46, -.10)):
        b.lathe((x, y, TOP), (0, 0, 1), [(0, .034), (.004, .037), (.085, .040), (.088, .039), (.086, .036), (.02, .034), (.018, .001)], 40)
        r.lathe((x, y, TOP + .062), (0, 0, 1), [(0, .0355), (.0005, .001)], 40)
    b.make('cups', M['cup'], smooth=True)
    r.make('drink', M['liquid'])
    for i, (x, y, a) in enumerate(((-.52, -.10, .22), (1.95, -.105, -.35), (-2.45, -.09, .1))):
        slate(M, (x, y, TOP + .006), (0, 0, a), i)
    b = kit.Bag()
    rng = np.random.default_rng(2)
    for i in range(6):
        x = -.02 + i * .022
        b.rod((x, -.06, TOP + .010), (x + .008, -.20 + .02 * rng.random(), TOP + .008), .0035, .0022, n=10)
    b.make('tools', M['steel'], smooth=True)
    b, h = kit.Bag(), kit.Bag()
    for x, y, z, sx, sy, sz, a in ((-5.4, 2.25, .24, .80, .46, .46, .06), (-5.35, 2.28, .62, .62, .40, .28, -.08), (3.1, 2.3, .22, .9, .44, .42, .03), (6.6, -3.0, .30, .9, .5, .58, .1), (5.0, 2.32, .20, .55, .42, .38, -.12)):
        b.box((x, y, z), (sx, sy, sz), (0, 0, a))
        for e in (-.4, 0, .4):
            h.box((x + e * sx, y, z), (.035, sy + .016, sz + .012), (0, 0, a))
        h.box((x, y - sy / 2 - .012, z + sz * .1), (.16, .02, .03), (0, 0, a))
    b.make('cases', M['panel'], .014, 3)
    h.make('straps', M['steel'], .003)


def slate(M, at, turn, seed=0):
    """a thin display of glass in a worn frame"""
    b = kit.Bag()
    b.box((0, 0, 0), (.255, .180, .009))
    o = b.make(f'slate{seed}', M['frame'], .0035, 3)
    s = kit.mesh(f'glass{seed}', [(-.118, -.081, .0048), (.118, -.081, .0048), (.118, .081, .0048), (-.118, .081, .0048)], [[0, 1, 2, 3]], M['screen'])
    s.data.uv_layers.new(name='UVMap')
    for l, uv in zip(s.data.uv_layers[0].data, ((0, 0), (1, 0), (1, 1), (0, 1))):
        l.uv = uv
    for q in (o, s):
        q.location, q.rotation_euler = at, turn
    return o, s


def materials():
    m = mat
    return dict(frame=m.metal('frame', (.020, .020, .022), rough=.40, wear=.55), panel=m.metal('panel', (.030, .030, .032), rough=.50, wear=.45, dirt=.8), hull=m.metal('hull', (.014, .014, .016), rough=.36, wear=.35, dirt=.7),
                steel=m.metal('steel', (.30, .29, .28), rough=.34, wear=.5, paint=False), brass=m.metal('brass', (.23, .19, .145), rough=.30, wear=.7, paint=False), needle=m.metal('needle', (.36, .35, .37), rough=.18, wear=.2, paint=False, dirt=.2),
                floor=m.stone('floor', slab=(1.35, 1.35)), stone=m.stone('stone', (.030, .029, .030), rough=.5, wet_=.2), table=m.table(), liquid=m.liquid(), ore=m.nevenite(5.), star=m.light('star', (1., .97, .93), 40.),
                rubber=m.metal('rubber', (.012, .012, .012), rough=.55, wear=.1), cup=m.metal('cup', (.05, .048, .045), rough=.35, wear=.8), screen=m.screen(power=1.1))


# people: name, x, y, turn in degrees (0: looks to -y, over the table). cam: place, look at, lens, stop, what is sharp
OVER = -EDGE
SHOTS = {
    # behind the shoulder: down the whole table, into the light
    'room': dict(cam=((-4.75, .02, 1.78), (1.5, -.12, 1.30), 47, 2.2, (-.9, .10, 1.45)),
                 people=[('slate', -2.75, EDGE + .02, -14), ('lead', -1.32, EDGE, 0), ('hand', .22, EDGE, 0), ('wait', 1.75, -1.62, 168), ('walk', 6.3, .25, 104)],
                 key=1., star=1., loom=1.),
    # over the edge of the blade: the crew leans over its fleet, the star behind them
    'over': dict(cam=((-3.75, -2.20, 1.62), (1.35, -.52, 1.22), 45, 2.0, (.25, -.05, 1.4)),
                 people=[('lead', -.62, EDGE, 0), ('hand', .36, EDGE, 0), ('slate', 1.50, EDGE + .05, 10), ('wait', 2.35, -1.95, 195), ('walk', 6.4, 1.0, 104)],
                 key=1., star=1., loom=1.),
    # from the other side of the edge, low: faces over the fleet
    'across': dict(cam=((1.9, -3.55, 1.12), (-.45, .1, 1.28), 60, 2.4, (-.4, .15, 1.5)),
                   people=[('slate', -2.35, EDGE + .02, 6), ('lead', -1.05, EDGE, 0), ('hand', .22, EDGE, 0), ('wait', 1.30, EDGE + .35, -28), ('walk', 5.6, 1.6, 100)],
                   key=1., star=1.5, loom=10., expo=1.2),
    # from the gallery: one lamp over the work, the rest is floor and dark
    'gallery': dict(cam=((-5.6, 2.55, 3.55), (.6, -.45, .85), 55, 4., (0, 0, 1.)),
                    people=[('slate', -2.75, EDGE + .02, -14), ('lead', -1.32, EDGE, 0), ('hand', .22, EDGE, 0), ('wait', 1.75, -1.62, 168), ('walk', 5.4, 1.5, 104)],
                    key=.12, star=.35, loom=1., top=1.),
}


def build(shot, opt):
    M = materials()
    shell(M)
    bow(M, shot)
    table(M)
    loom(M)
    things(M)
    s = SLIT
    g = lambda k, d=1.: float(opt.get(k, shot.get(k, d)))
    zc = (s['z0'] + s['z1']) / 2
    # the star: one hard beam through the slit, and the glow of the slit itself
    a = kit.area('slit', (s['x'] + .05, s['y'], zc), (-4, .6, 1.3), (s['w'], s['z1'] - s['z0']), 420 * g('star'), (1., .955, .90), 95)
    a.visible_glossy = True
    l = bpy.data.lights.new('sun', 'SUN')
    l.energy, l.angle, l.color = 55 * g('key'), np.radians(.7), (1., .93, .85)
    o = bpy.data.objects.new('sun', l)
    d = np.array([-1, g('sy', .135), g('sz', -.165)])
    import mathutils
    o.rotation_euler = mathutils.Vector(d).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(o)
    v = kit.area('ore', (.6, -.52, 2.69), (.6, -.52, 0), (7.0, .5), 7 * g('loom'), (.36, .16, 1.), 150)
    v.visible_glossy = False
    if g('top', 0):
        kit.area('lamp', (.2, -.45, 2.5), (.2, -.35, 0), (1.6, .3), 260 * g('top'), (1., .93, .84), 80)
    b = kit.Bag()
    b.box((0.2, -.45, 2.4), (18.4, 9.2, 5.2))
    h = b.make('haze', mat.haze(g('haze', .009)))
    h.visible_shadow = True
    return M
