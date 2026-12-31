"""The bridge of the Spacers Guild: a balcony inside the round bow. The bow is made of windows from forty dead ships, no two alike, with patches of hull in the
colours of the four families between them. They bring the ship along an enemy hull by eye: one at the helm levers, one at a telescope, one who hauls the chain of the
boat hook, one who passes orders by telephone. A planet gives all the light. The bow is part of a ball round 0, 0; a is the angle along it. Metres."""
import bpy
import numpy as np

import bridge_kit as bk
import hall
import kit
import mat
import stations as st

R, LOW, HIGH = 9.2, -.9, 6.4
MIDZ = 1.6  # the height of the middle of the ball


def skin(a, z, r=R):
    """a place on the bow. a: 0 is straight ahead (+y)"""
    q = np.sqrt(np.maximum(.05, 1 - ((z - MIDZ) / (R * 1.02)) ** 2)) * r
    return np.stack([np.sin(a) * q, np.cos(a) * q, z + 0 * a], -1)


def windows(rng):
    """outlines in (metres along the bow, height): boxes, rounds, wedges, slots, packed without order"""
    out = []

    def poly(k, w, h):
        if k == 'round':
            t = np.linspace(0, 2 * np.pi, 40, endpoint=False)
            return np.stack([np.cos(t) * w / 2, np.sin(t) * min(w, h) / 2], 1)
        if k == 'wedge':
            c = rng.uniform(.12, .34) * w
            s = rng.choice([-1, 1])
            q = np.array([(-w / 2 + c * (s > 0), h / 2), (w / 2 - c * (s < 0), h / 2), (w / 2, -h / 2), (-w / 2, -h / 2)])
        elif k == 'six':
            e = min(w, h) * .26
            q = np.array([(-w / 2 + e, h / 2), (w / 2 - e, h / 2), (w / 2, h / 2 - e), (w / 2, -h / 2 + e), (w / 2 - e, -h / 2), (-w / 2 + e, -h / 2), (-w / 2, -h / 2 + e), (-w / 2, h / 2 - e)])
        else:
            q = np.array([(-w / 2, h / 2), (w / 2, h / 2), (w / 2, -h / 2), (-w / 2, -h / 2)])
        # round corners
        n, r, res = len(q), min(w, h) * min(rng.uniform(.06, .20), .175 if k == 'six' else 1), []  # two round corners of a six share a short side
        for i in range(n):
            p, a, b = q[i], q[i - 1] - q[i], q[(i + 1) % n] - q[i]
            a, b = a / np.linalg.norm(a) * r, b / np.linalg.norm(b) * r
            for u in np.linspace(0, 1, 6):
                res.append(p + a * (1 - u) ** 2 + b * u ** 2)
        return np.array(res)
    s0 = -15.
    rows = [(-.55, 1.05), (1.35, 2.5), (3.35, 1.25), (4.95, 1.5)]
    for z0, hh in rows:
        s = s0 + rng.uniform(0, .8)
        while s < 13.5:
            w = rng.uniform(.9, 2.7) if hh < 2 else rng.uniform(1.5, 3.6)
            h = hh * rng.uniform(.74, 1.02)
            k = rng.choice(['box', 'box', 'round', 'wedge', 'six'])
            if k == 'round':
                w = h = min(w, h) * rng.uniform(.9, 1.)
            if rng.random() > .09:
                out.append((np.array([s + w / 2, z0 + rng.normal() * .06]), poly(k, w, h), k, w, h))
            s += w + rng.uniform(.20, .46)
    return out


def inside(P, q):
    n = np.zeros(len(P), bool)
    for a, b in zip(q, np.roll(q, -1, 0)):
        c = (a[1] > P[:, 1]) != (b[1] > P[:, 1])
        x = (b[0] - a[0]) * (P[:, 1] - a[1]) / (b[1] - a[1] + 1e-12) + a[0]
        n ^= c & (P[:, 0] < x)
    return n


def prey(rng):
    """the hull they bring the ship along, length 1, bow to +x: one long armoured body with sloped flanks, all of it in plates of uneven size; a sunk
    band with pipes and vents along the side, gun houses, a citadel in steps. Nothing on it is a plain box that stands off the hull"""
    X = np.array([-.50, -.44, -.30, .02, .20, .36, .47, .50])
    WI, HI = np.array([.050, .078, .086, .090, .082, .060, .026, .010]), np.array([.036, .052, .056, .058, .052, .040, .022, .010])
    ring = np.array([(1, -.10), (1, .16), (.86, .52), (.52, .92), (.30, 1.), (-.30, 1.), (-.52, .92), (-.86, .52), (-1, .16), (-1, -.10), (-.80, -.62), (-.42, -1), (.42, -1), (.80, -.62), (1, -.10)])
    L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(ring * [1.6, 1], axis=0).T))])
    L /= L[-1]

    def at(x, q, lift=0.):
        w, h = np.interp(x, X, WI), np.interp(x, X, HI)
        c = np.array([np.interp(q % 1., L, ring[:, 0]) * w, np.interp(q % 1., L, ring[:, 1]) * h])
        return np.array([x, *(c * (1 + lift / np.hypot(*c)))])
    b, f = kit.Bag(), kit.Bag()
    xs, qs = np.linspace(-.5, .5, 90), np.linspace(0, 1, 57)[:-1]
    P = np.array([[at(x, q) for q in qs] for x in xs])
    n = len(qs)
    b.add(P.reshape(-1, 3), [[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(89) for j in range(n)] + [list(range(n)), [89 * n + j for j in range(n)][::-1]])

    def plate(x0, x1, q0, q1, z0, z1, k=.0012):
        v = [at(x, q, z) for z in (z0, z1) for x, q in ((x0 + k * (z > z0), q0 + k * (z > z0)), (x1 - k * (z > z0), q0 + k * (z > z0)), (x1 - k * (z > z0), q1 - k * (z > z0)), (x0 + k * (z > z0), q1 - k * (z > z0)))]
        b.add(v, [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]])
    band = lambda q: abs(q - L[1] * .55) < .016 or abs(q - (L[8] + L[9]) / 2) < .016  # the sunk band on each flank
    rows = np.unique(np.concatenate([L, (L[1:] + L[:-1]) / 2]))
    for q0, q1 in zip(rows[:-1], rows[1:]):
        x = -.495
        while x < .485:
            l = rng.choice([.012, .030, .060, .105, .170], p=[.14, .20, .28, .24, .14])
            x1 = min(x + l, .49)
            if not band((q0 + q1) / 2):
                z = rng.choice([.0005, .0010, .0022], p=[.5, .35, .15])
                cut = rng.random()
                if cut < .35:
                    m_ = q0 + (q1 - q0) * rng.uniform(.3, .7)
                    plate(x, x1 - .0004, q0 + .0004, m_ - .0004, -.002, z)
                    plate(x, x1 - .0004, m_ + .0004, q1 - .0004, -.002, z * rng.uniform(.4, 1.4))
                elif cut < .95:
                    plate(x, x1 - .0004, q0 + .0004, q1 - .0004, -.002, z)
                for _ in range(int(min(6, rng.integers(0, 4) * l / .03))):  # hatches, vents, feet of ladders
                    a, c = rng.uniform(x, x1), rng.uniform(q0, q1)
                    plate(a, a + rng.choice([.002, .004, .007]), c, c + rng.choice([.002, .004]), 0, z + rng.uniform(.0008, .0024), .0002)
            x = x1
    for e in (L[1] * .55, (L[8] + L[9]) / 2):  # the band: pipes, ribs, small dark mouths
        for d in (-.010, -.003, .005, .011):
            pts = [at(x, e + d, .0012) for x in np.linspace(-.44, .40, 40)]
            for a, c in zip(pts[:-1], pts[1:]):
                f.rod(a, c, .0009, n=6)
        for x in np.arange(-.44, .40, .0125):
            if rng.random() < .8:
                plate(x, x + .0022, e - .015, e + .015, -.001, .0036, .0003)
    top = (L[4] + L[5]) / 2
    for x0, x1, w, z in ((-.24, .06, .055, .014), (-.21, .00, .042, .026), (-.17, -.05, .030, .040), (-.13, -.09, .016, .054)):  # the citadel in steps, each with its own plates
        for j in range(5):
            q0 = top - w + j * w * .4
            for x in np.arange(x0, x1, .021):
                if rng.random() < .93:
                    plate(x, min(x + .0200, x1), q0, q0 + w * .39, 0, z + rng.uniform(-.0014, .0014), .0016)
    for x, q in ((.14, top), (.24, top), (-.32, top), (-.40, top), (.08, L[2] * 1.05), (-.06, L[2] * 1.05), (-.28, L[2] * 1.05), (.08, 1.03 - L[2] + .02 - .32), (.30, L[2] * 1.05)):
        p = at(x, q)
        u = at(x, q, .01) - p
        u /= np.linalg.norm(u)
        f.lathe(p, u, [(0, .0125), (.004, .0125), (.005, .0105), (.009, .0095), (.0105, .006)], 14)
        for e in (-.0032, .0032):
            c = p + u * .0068 + np.cross(u, [1, 0, 0]) * e
            f.rod(c, c + np.array([.034, 0, 0]) + u * .003, .0011, n=6)
    for a in np.linspace(0, 2 * np.pi, 6)[:-1]:  # engines
        f.lathe((-.498, np.cos(a) * .026, np.sin(a) * .018), (-1, 0, 0), [(0, .010), (.012, .010), (.022, .0125), (.022, .011), (.004, .006), (.004, .0005)], 16)
    for x, q, h in ((-.11, top, .092), (-.08, top + .01, .078), (.02, top, .040)):  # masts
        p = at(x, q)
        f.rod(p, p + np.array([0, 0, h]), .0010, n=6)
    P1, P2 = np.concatenate(b.P), np.concatenate(f.P)
    return np.concatenate([P1, P2]), list(b.F) + [[i + len(P1) for i in t] for t in f.F]


def build(shot, opt):
    g = lambda k, d=1.: float(opt.get(k, shot.get(k, d)))
    rng = np.random.default_rng(int(g('seed', 4)))
    m = mat.metal
    M = dict(steel=m('steel', (.30, .29, .28), rough=.34, wear=.6, paint=False), frame=m('frame', (.05, .048, .044), rough=.45, wear=1., dirt=1.), pad=mat.leather((.07, .035, .022)), web=m('web', (.09, .075, .05), rough=.9, wear=.1),
             rubber=m('rubber', (.012, .012, .012), rough=.55, wear=.1), grip=m('grip', (.14, .06, .03), rough=.45, wear=1.), screen=mat.screen(power=.8), brass=m('brass', (.30, .20, .09), rough=.32, wear=.8, paint=False))
    fam = [m('halloran', (.115, .042, .020), rough=.55, wear=1.2, dirt=1.), m('cream', (.17, .15, .11), rough=.6, wear=1.1, dirt=1.), m('adeyemi', (.028, .060, .034), rough=.55, wear=1.2, dirt=1.), m('varga', (.15, .095, .020), rough=.55, wear=1.2, dirt=1.),
           m('castellane', (.025, .065, .072), rough=.5, wear=1.2, dirt=1.), m('bare', (.12, .115, .105), rough=.45, wear=.9, paint=False, dirt=1.), m('soot', (.030, .029, .028), rough=.6, wear=1., dirt=1.)]
    W = windows(rng)
    # ---- the wall between the windows: a fine raster, in plates of many colours; the frames hide the raster
    ns, nz = 1500, 420
    s, z = np.meshgrid(np.linspace(-15.2, 14.2, ns), np.linspace(LOW, HIGH, nz), indexing='ij')
    q = np.stack([s.ravel(), z.ravel()], 1)
    hole = np.zeros(len(q), bool)
    for c, o, *_ in W:
        near = np.abs(q - c).max(1) < 2.6
        u = o - o.mean(0)
        hole[near] |= inside(q[near], o + u / np.linalg.norm(u, axis=1, keepdims=True) * .044 + c)  # the steps of the raster end behind the frame
    hole = hole.reshape(ns, nz)
    seeds = np.stack([rng.uniform(-15.2, 14.2, 90), rng.uniform(LOW, HIGH, 90)], 1)
    kind = rng.integers(0, len(fam), 90)
    own = np.zeros(len(q), int)
    best = np.full(len(q), 1e9)
    for i, p in enumerate(seeds):  # square plates: the longest distance decides
        d = np.abs(q - p).max(1) * rng.uniform(.8, 1.2)
        own[d < best] = i
        best = np.minimum(best, d)
    own = own.reshape(ns, nz)
    lift = (rng.uniform(-.018, .018, 90))[own]
    P = skin(s / R, z, R + lift).reshape(-1, 3)
    for k in range(len(fam)):
        F = []
        ok = ~(hole[:-1, :-1] & hole[1:, :-1] & hole[:-1, 1:] & hole[1:, 1:]) & (kind[own[:-1, :-1]] == k)
        i, j = np.nonzero(ok)
        F = np.stack([i * nz + j, (i + 1) * nz + j, (i + 1) * nz + j + 1, i * nz + j + 1], 1)
        if len(F):
            o = kit.mesh(f'wall{k}', P, F, fam[k])
            t = o.modifiers.new('thick', 'SOLIDIFY')
            t.thickness, t.offset = .05, -1
    # ---- a frame for each window: a fat turned edge, some with bars, clamps or a second ring of bolts
    edge, bars, bolt = [kit.Bag() for _ in fam], kit.Bag(), kit.Bag()
    for n, (c, o, k, w, h) in enumerate(W):
        lo = np.concatenate([o, o[:1]])
        f = int(rng.integers(0, len(fam)))
        wide, deep = rng.uniform(.06, .105), rng.uniform(.05, .13)
        cen = o.mean(0)
        rings = []
        for grow, r in ((.008, .11), (-wide * .2, -deep), (wide * .6, -deep * 1.05), (wide, -deep * .6), (wide * 1.15, .02)):
            d = lo - cen
            u = d / np.linalg.norm(d, axis=1, keepdims=True)
            v = lo + u * grow + c
            rings.append(skin(v[:, 0] / R, v[:, 1], R + r))
        L = len(lo)
        X = np.concatenate(rings)
        edge[f].add(X, [[a * L + i, a * L + i + 1, ((a + 1) % 5) * L + i + 1, ((a + 1) % 5) * L + i] for a in range(5) for i in range(L - 1)])
        if w > 1.7 or rng.random() < .25:  # bars
            nb = 1 + int(w > 2.4)
            for x in np.linspace(-w / 2, w / 2, nb + 2)[1:-1]:
                zs = np.linspace(-h / 2, h / 2, 8)
                pts = skin((c[0] + x + 0 * zs) / R, c[1] + zs, R - .02)
                for a, b in zip(pts[:-1], pts[1:]):
                    bars.rod(a, b, .022, n=8)
        if h > 1.6 and rng.random() < .6:
            xs = np.linspace(-w / 2, w / 2, 10)
            pts = skin((c[0] + xs) / R, c[1] + h * .12 + 0 * xs, R - .02)
            for a, b in zip(pts[:-1], pts[1:]):
                bars.rod(a, b, .018, n=8)
        for i in range(0, len(o), 3):
            v = o[i] + (o[i] - cen) / np.linalg.norm(o[i] - cen) * wide * .72 + c
            p = skin(v[0] / R, v[1], R - deep * .95)
            ax = np.array([0, 0, MIDZ]) - p
            bolt.lathe(p, ax / np.linalg.norm(ax), [(0, .017), (.012, .017), (.016, .011)], 6)
    for k, b in enumerate(edge):
        if b.n:
            kit.recalc(b.make(f'edge{k}', fam[k], smooth=True))
    bars.make('bars', M['steel'], smooth=True)
    bolt.make('bolts', M['steel'])
    # ---- ribs of the ball: old hull frames, welded where they broke
    for a in np.arange(-1.55, 1.5, .39):
        zz = np.linspace(LOW, HIGH, 30)
        for off in (-.05, .05):
            pts = skin(a + rng.normal() * .01 + 0 * zz, zz, R - .17)
            t = np.array([np.cos(a), -np.sin(a), 0])
            b = kit.Bag()
            for p, r in zip(pts[:-1], pts[1:]):
                b.rod(p + t * off, r + t * off, .030, n=8, cap=False)
            b.make('rib', fam[6], smooth=True)
        b = kit.Bag()
        pts = skin(a + 0 * zz, zz, R - .17)
        for i in range(0, 29, 1):
            b.rod(pts[i] + t * .05 * (-1) ** i, pts[i + 1] - t * .05 * (-1) ** i, .012, n=6)
        b.make('lace', M['steel'])
    # ---- the balcony: a curved floor of odd gratings and planks, a rail of odd pipes
    r0, r1 = 5.3, 7.75
    b, c, d = kit.Bag(), kit.Bag(), kit.Bag()
    for a in np.arange(-1.9, 1.7, .118):
        mid = (r0 + r1) / 2
        k = rng.random()
        t = (rng.normal() * .003, rng.normal() * .003, -(a + .059))
        w = .118 * mid
        if k < .55:
            for i in range(4):
                x = (i - 1.5) * w / 4
                p = np.array([np.sin(a + .059) * mid + np.cos(a + .059) * x, np.cos(a + .059) * mid - np.sin(a + .059) * x, -.03 + rng.normal() * .003])
                b.box(p, (w / 4 - .008, r1 - r0, .045), t)
        else:
            for i in range(14):
                x = (i - 6.5) * w / 14
                c.box((np.sin(a + .059) * mid + np.cos(a + .059) * x, np.cos(a + .059) * mid - np.sin(a + .059) * x, -.03), (.008, r1 - r0, .045), t)
            for r in np.linspace(r0 + .05, r1 - .05, 7):
                c.box((np.sin(a + .059) * r, np.cos(a + .059) * r, -.03), (w, .010, .045), t)
    b.make('planks', m('plank', (.10, .062, .036), rough=.6, wear=.9, dirt=1.), .004)
    c.make('grating', M['steel'])
    pol = lambda a, r, z: np.array([np.sin(a) * r, np.cos(a) * r, z])
    for z, r_, mm in ((1.02, .026, M['brass']), (.55, .016, M['steel']), (.12, .020, fam[4])):
        kit.tube('rail', [pol(a, r1 - .04, z + .008 * np.sin(a * 9)) for a in np.linspace(-1.9, 1.7, 60)], r_, mm)
    b = kit.Bag()
    for i, a in enumerate(np.arange(-1.88, 1.7, .165)):
        b.rod(pol(a, r1 - .04, -.03), pol(a, r1 - .04, 1.02), .017 + .006 * (i % 3 == 0), n=10)
        b.rod(pol(a, r0, -.05), pol(a, r1, -.08), .035, n=8)
        b.rod(pol(a, r1 - .1, -.08), pol(a, R - .2, -.75), .028, n=8)
    b.make('posts', M['steel'], smooth=True)
    # ---- behind: the bulkhead with hoses, lockers, what a family leaves on a bridge
    b = kit.Bag()
    for a in np.arange(-1.9, 1.7, .22):
        b.box(pol(a + .11, 3.7, 2.6), (.84, .12, 5.6), (0, 0, -(a + .11)))
    b.make('back', fam[6], .01)
    b = kit.Bag()  # the ship behind the bow: no sun from there
    b.box((0, -3.4, 2), (30, .2, 14))
    b.box((0, 3, 7.6), (30, 14, .2))
    for e in (-1, 1):
        b.box((e * 10.6, -.6, 2), (.2, 6, 14))
    b.make('ship', fam[6])
    for i in range(9):
        z = 2.35 + .11 * i + rng.normal() * .03
        kit.tube(f'hose{i}', [pol(a, 3.95 + .05 * rng.random(), z + .05 * np.sin(a * 7 + i)) for a in np.linspace(-1.9, 1.7, 30)], rng.choice([.018, .028, .045]), rng.choice([M['rubber'], fam[0], fam[4], M['brass']]))
    for i in range(12):  # cables that swing across under the ribs
        a0, a1 = rng.uniform(-1.6, 1.2, 2)
        kit.hang(f'cable{i}', pol(a0, 3.9, rng.uniform(3.4, 5.2)), skin(np.array(a1), np.array(rng.uniform(4.6, 6.)), R - .2), rng.uniform(.3, 1.1), rng.choice([.008, .013, .018]), M['rubber'], rng, 14)
    # ---- the helm: the column of an older ship, two tall levers in a slotted box, an arc of brass with notches
    ha, hr = shot['helm']
    h = pol(ha, hr, 0)
    n = np.array([np.sin(ha), np.cos(ha), 0])
    t = np.array([np.cos(ha), -np.sin(ha), 0])
    turn = -np.degrees(ha)
    b = kit.Bag()
    b.lathe(h, (0, 0, 1), [(0, .24), (.03, .24), (.05, .14), (.62, .10), (.66, .19), (.80, .21), (.84, .18)], 32)
    b.make('column', M['frame'], smooth=True)
    b, k = kit.Bag(), kit.Bag()
    posts = {p[0]: st.Post(*p[:4]) for p in shot['people']}
    for e, side in ((-.07, 'L'), (.07, 'R')):  # each lever ends in the hand that has it
        a0, c = h + t * e + [0, 0, .78], posts['s-helm'].hand[side][1]
        d_ = st.unit(c - a0)
        b.rod(a0, c, .012, n=12)
        k.lathe(c - d_ * .062, d_, [(0, .012), (.01, .018), (.12, .019), (.14, .016), (.142, .001)], 18)
    glass(M, posts['s-glass'], pol, r1)
    c_ = kit.Bag()  # a compass under glass on the column, lit from inside: it shows the hands and the face of the one who steers
    c_.lathe(h + [0, 0, .845], (0, 0, 1), [(0, .085), (.012, .085), (.016, .001)], 32)
    c_.make('compass', mat.light('compass', (1., .66, .32), 2.2))
    kit.area('compass light', h - n * .16 + [0, 0, .98], h - n * .42 + [0, 0, 1.45], (.12, .12), 5.5 * g('compass'), (1., .66, .34), 150).visible_glossy = False
    kit.area('hands light', h + n * .16 - t * .42 + [0, 0, 1.30], h - n * .18 + [0, 0, 1.36], (.12, .12), 13. * g('compass'), (1., .70, .40), 100).visible_glossy = False
    q = posts['s-radio']
    kit.area('radio light', q.p(.60, -.55, 1.95), q.p(.05, -.05, 1.35), (.12, .12), 11. * g('compass'), (1., .66, .34), 100).visible_glossy = False
    q = posts['s-sext']
    kit.area('watch light', q.p(.35, -.75, 1.95), q.p(.05, 0, 1.55), (.12, .12), 6. * g('compass'), (1., .70, .40), 100).visible_glossy = False
    M['chain'] = m('chain', (.42, .41, .39), rough=.30, wear=.4, paint=False)
    hoist(M, posts['s-sext'], pol)
    q = posts['s-radio']
    box = q.p(.50, .50, 1.17)
    st.handset(M, q, 'L')
    e, mouth, _ = q.ear['L']
    st.cord(M, mouth, box + q.f * -.06 + [0, 0, -.06], .20, .0048, .016, 30, m('cord', (.24, .19, .12), rough=.5, wear=.1))
    c_ = kit.Bag()  # the field telephone is clamped to the top of the rail
    c_.box(box, (.15, .30, .22), (0, 0, np.radians(q.turn - 90)))
    c_.make('telephone', fam[2], .014, 3)
    c_ = kit.Bag()
    c_.box(box + [0, 0, .118], (.10, .20, .018), (0, 0, np.radians(q.turn - 90)))
    for e in (-1, 1):
        c_.rod(box + q.r * e * .10 + [0, 0, .11], box + q.r * e * .10 + [0, 0, .27] + q.f * .08, .006, n=8)
    c_.make('telephone steel', M['steel'], .003)
    for e in (-.115, 0., .115):
        ar = [h + t * e + [0, 0, .80] + (np.array([0, 0, 1]) * np.cos(u) + n * -np.sin(u)) * .27 for u in np.linspace(-.7, .8, 14)]
        kit.tube('arc', ar, .007, M['brass'])
    b.make('helm levers', M['steel'], smooth=True)
    k.make('helm grips', M['grip'], smooth=True)
    bk.bundle('feed', [h + [0, 0, .5] - n * .1, h - n * .35 + [0, 0, .25], h - n * .8 + [0, 0, .02], pol(ha - .05, 4.2, .05)], 6, .016, M['rubber'], rng, .025)
    # ---- outside: the planet, the star behind the ship, and the hull they are after
    o = kit.mesh('planet', [(-150, 130, -90), (150, 130, -90), (150, 130, 110), (-150, 130, 110)], [[0, 1, 2, 3]], mat.planet(1.5 * g('sky'), (38., -74.), 92., 'x'))
    o.visible_diffuse = o.visible_volume_scatter = o.visible_shadow = False
    P, F = prey(np.random.default_rng(8))
    o = kit.mesh('enemy', P * g('prey', 46), F, m('enemy', (.055, .052, .048), bare=(.3, .27, .23), rough=.5, wear=.9, dirt=0, scale=.12))
    kit.recalc(o)
    o.location, o.rotation_euler = shot['prey_at'], tuple(np.radians(shot['prey_turn']))
    ship = o
    room, only = (bpy.data.collections.new(n) for n in ('all but the enemy', 'the enemy alone'))
    for c in (room, only):
        c.objects.link(ship)
    room.collection_objects[0].light_linking.link_state = 'EXCLUDE'
    hall.sun((.93, .20, -.26), 11 * g('star'), (1., .86, .70), .5).light_linking.receiver_collection = room
    # the same star for the hull outside, turned a little: it rakes over the back, and the flank and the belly fall into shade
    hall.sun(shot['prey_sun'], 15 * g('star'), (1., .86, .70), .5).light_linking.receiver_collection = only
    hall.sun((.10, .55, .80), 1.1 * g('star'), (.34, .54, 1.), 40).light_linking.receiver_collection = only  # the planet lights the belly
    # ---- light: the planet through the bow; a tin lamp far off
    kit.area('planet light', (5., 24, -1), (0, 4, 1.2), (22, 16), 9500 * g('key'), (.50, .76, .95), 170)
    lx = pol(shot['lamp'], 5.7, 2.35)
    b = kit.Bag()
    b.lathe(lx, (0, 0, 1), [(-.02, .13), (.0, .13), (.07, .05), (.11, .03)], 24, lids=False)
    b.rod(lx + [0, 0, .1], lx + [0, 0, 1.6], .006, n=6)
    b.make('shade', fam[2], smooth=True)
    b = kit.Bag()
    b.lathe(lx + [0, 0, -.01], (0, 0, 1), [(0, .001), (.01, .035), (.04, .035), (.06, .01)], 14)
    b.make('bulb', mat.light('bulb', (1., .62, .28), 26.), smooth=True).visible_shadow = False
    hall.shaft(lx + [0, 0, -.02], lx + [0, 0, -2], 75 * g('lamp_power'), (1., .60, .28), 130, .5, .04)
    hall.haze((-10, -3, -1.2), (10, 9.4, 7), g('haze', .0045), g=.55)
    return M


def glass(M, q, pol, r1):
    """a brass telescope on a fork that is clamped to the rail; it runs from the eye through the hand that carries it"""
    e, f, u, half = q.eye
    eye = e + half * .55
    c = q.hand['L'][1] + q.u * .034
    d = st.unit(c - eye - f * .0)
    a = eye + d * .030
    b, r, s = kit.Bag(), kit.Bag(), kit.Bag()
    b.lathe(a, d, [(0, .012), (.004, .017), (.022, .017), (.028, .013), (.10, .013), (.104, .019), (.26, .019), (.264, .026), (.52, .026), (.524, .034), (.84, .034), (.848, .039), (.90, .040), (.905, .036), (.88, .034), (.88, .001)], 32)
    k = q.hand['R'][1]
    p = a + d * float((k - a) @ d)
    r.lathe(p, st.unit(k - p), [(0, .010), (np.linalg.norm(k - p) - .008, .010), (np.linalg.norm(k - p) - .006, .017), (np.linalg.norm(k - p) + .008, .017), (np.linalg.norm(k - p) + .010, .001)], 20)
    m = a + d * .60
    az = np.arctan2(m[0], m[1])
    foot = pol(az, r1 - .04, 1.02)
    for g in (-1, 1):
        s.rod(m + q.r * g * .046, m + q.r * g * .046 - [0, 0, .09], .007, n=10)
        s.rod(m + q.r * g * .046 - [0, 0, .09], (m * [1, 1, 0] + foot * [1, 1, 0]) / 2 + [0, 0, m[2] - .16], .007, n=10)
        s.rod(m + q.r * g * .034, m + q.r * g * .054, .010, n=12)
    s.rod(foot, (m * [1, 1, 0] + foot * [1, 1, 0]) / 2 + [0, 0, m[2] - .155], .013, n=14)
    s.lathe(foot - [0, 0, .045], (0, 0, 1), [(0, .030), (.004, .036), (.085, .036), (.09, .026)], 20)
    b.make('telescope', M['brass'], smooth=True)
    r.make('focus', M['steel'], smooth=True)
    s.make('fork', M['steel'], smooth=True)


def link(at, along, side, long=.034, wide=.0115, r=.0040, n=14, k=8):
    """one link of a chain: a round bar bent to a long ring. Points and faces for a Bag"""
    along, side = st.unit(along), st.unit(side - along * (side @ along))
    up = np.cross(along, side)
    t = np.linspace(0, 2 * np.pi, n, endpoint=False)
    c = np.stack([np.cos(t) * wide + 0 * t, np.sin(t) * wide + np.sign(np.sin(t)) * (long / 2 - wide)], 1)
    o = np.stack([np.cos(t), np.sin(t)], 1)
    a = np.linspace(0, 2 * np.pi, k, endpoint=False)
    P = [at + side * (c[i, 0] + o[i, 0] * np.cos(b) * r) + along * (c[i, 1] + o[i, 1] * np.cos(b) * r) + up * np.sin(b) * r for i in range(n) for b in a]
    return P, [[i * k + j, i * k + (j + 1) % k, (i + 1) % n * k + (j + 1) % k, (i + 1) % n * k + j] for i in range(n) for j in range(k)]


def hoist(M, q, pol):
    """the chain of the boat hook: it comes down from a wheel under the ribs, both hands haul on it, the slack goes back up in a loop"""
    hi, lo = q.hand['L'][1], q.hand['R'][1]
    d = st.unit(hi - lo)
    top = lo + d * (3.55 - lo[2]) / d[2]
    back = top + q.f * .26 + q.u * .02
    end = lo - q.u * .52
    path = [top, hi, lo, lo * .5 + end * .5 + q.f * .01, end + q.f * .05, end + q.f * .13 - q.u * .06, end + q.f * .21 + q.u * .02, back * .35 + end * .65 + q.f * .12, back]
    fine = []
    for a, c in zip(path[:-1], path[1:]):
        fine += [a + (c - a) * t for t in np.linspace(0, 1, 30, endpoint=False)]
    fine = np.array(fine + [path[-1]])
    run = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(fine, axis=0), axis=1))])
    b, w, h = kit.Bag(), kit.Bag(), kit.Bag()
    for i, s in enumerate(np.arange(.015, run[-1], .0265)):
        at = np.array([np.interp(s, run, fine[:, k]) for k in range(3)])
        to = np.array([np.interp(s + .01, run, fine[:, k]) for k in range(3)])
        b.add(*link(at, to - at, q.r if i % 2 else q.f + q.u * .3))
    b.make('chain', M['chain'], smooth=True)
    m = (top + back) / 2 + q.u * .02
    w.lathe(m - q.r * .025, q.r, [(0, .02), (0, .150), (.008, .150), (.018, .126), (.032, .126), (.042, .150), (.050, .150), (.050, .02)], 40)
    w.lathe(m - q.r * .055, q.r, [(0, .001), (0, .030), (.110, .030), (.110, .001)], 20)
    for g in (-1, 1):
        h.box(m + q.r * g * .045 + q.u * .16, (.012, .07, .44), q.euler())
    h.box(m + q.u * .38, (.11, .09, .03), q.euler())
    a = np.arctan2(m[0], m[1])  # the bracket runs out to the next rib
    out = skin(np.array(a), np.array(m[2] + .55), R - .20)
    for g in (-.06, .06):
        h.rod(m + q.u * .38 + q.r * g, out + q.r * g, .022, n=12)
    w.make('chain wheel', M['frame'], smooth=True)
    h.make('hoist', M['steel'], .004)


def on(a, r, turn=0., ahead=0.):
    """a person on the balcony at angle a who looks out"""
    return float(np.sin(a) * r), float(np.cos(a) * r), float(180 - np.degrees(a) + turn)


HELM = (-.13, 6.95)
SHOTS = {'b-spc': dict(cam=((-6.45, .95, 1.60), (-.85, 7.9, 2.02), 26, 3.2, (-1.2, 6.8, 1.4)), near='s-glass', helm=HELM, lamp=.25, prey_at=(32., 47, 10.), prey_turn=(14, -6, 158), prey_sun=(.66, .07, -.75),
                       people=[('s-glass', *on(-.62, 7.18, 6)), ('s-helm', *on(HELM[0], HELM[1] - .42)), ('s-sext', *on(.10, 7.20, 14)), ('s-radio', *on(.36, 7.38, 110.6))], expo=.3)}
