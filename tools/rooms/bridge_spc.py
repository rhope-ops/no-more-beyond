"""The bridge of the Spacers Guild: a balcony inside the round bow. The bow is made of windows from forty dead ships, no two alike, with patches of hull in the
colours of the four families between them. They bring the ship along an enemy hull by eye: one at the helm lever, one with a sight, one who points and calls,
one who leans on the rail. A planet gives all the light. The bow is part of a ball round 0, 0; a is the angle along it. Metres."""
import numpy as np

import bridge_kit as bk
import hall
import kit
import mat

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
        n, r, res = len(q), min(w, h) * rng.uniform(.06, .20), []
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
        hole[near] |= inside(q[near], o + c)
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
        wide, deep = rng.uniform(.05, .10), rng.uniform(.05, .13)
        cen = o.mean(0)
        rings = []
        for grow, r in ((.02, .0), (-wide * .2, -deep), (wide * .6, -deep * 1.05), (wide, -deep * .6), (wide * 1.1, .02)):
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
    for e, lean in ((-.07, .34), (.07, .06)):
        d_ = np.array([0, 0, 1]) * np.cos(lean) - n * np.sin(lean)
        a0 = h + t * e + [0, 0, .78]
        b.rod(a0, a0 + d_ * .62, .012, n=12)
        k.lathe(a0 + d_ * .52, d_, [(0, .012), (.01, .020), (.12, .022), (.14, .016), (.142, .001)], 18)
    for e in (-.115, 0., .115):
        ar = [h + t * e + [0, 0, .80] + (np.array([0, 0, 1]) * np.cos(u) + n * -np.sin(u)) * .27 for u in np.linspace(-.7, .8, 14)]
        kit.tube('arc', ar, .007, M['brass'])
    b.make('helm levers', M['steel'], smooth=True)
    k.make('helm grips', M['grip'], smooth=True)
    bk.bundle('feed', [h + [0, 0, .5] - n * .1, h - n * .35 + [0, 0, .25], h - n * .8 + [0, 0, .02], pol(ha - .05, 4.2, .05)], 6, .016, M['rubber'], rng, .025)
    # ---- outside: the planet, the star behind the ship, and the hull they are after
    o = kit.mesh('planet', [(-150, 130, -90), (150, 130, -90), (150, 130, 110), (-150, 130, 110)], [[0, 1, 2, 3]], mat.planet(1.5 * g('sky'), (38., -74.), 92., 'x'))
    o.visible_diffuse = o.visible_volume_scatter = o.visible_shadow = False
    P, F = bk.warship()
    o = kit.mesh('enemy', P * g('prey', 46), F, m('enemy', (.055, .052, .048), bare=(.3, .27, .23), rough=.5, wear=1.3, dirt=0, scale=.12))
    kit.recalc(o)
    kit.bevel(o, .05)
    o.location, o.rotation_euler = shot['prey_at'], tuple(np.radians(shot['prey_turn']))
    hall.sun((.93, .20, -.26), 11 * g('star'), (1., .86, .70), .5)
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


def on(a, r, turn=0., ahead=0.):
    """a person on the balcony at angle a who looks out"""
    return float(np.sin(a) * r), float(np.cos(a) * r), float(180 - np.degrees(a) + turn)


HELM = (-.13, 6.95)
SHOTS = {'b-spc': dict(cam=((-6.45, .95, 1.60), (-.85, 7.9, 2.02), 26, 3.2, (-1.2, 6.8, 1.4)), helm=HELM, lamp=.25, prey_at=(32., 47, 10.), prey_turn=(14, -6, 158),
                       people=[('q-rail', *on(-.62, 7.28), 0, dict(jacket=(.07, .032, .018))), ('q-helm', *on(HELM[0], HELM[1] - .42), 0, dict(jacket=(.045, .055, .035))), ('q-sight', *on(.10, 7.20, 14), 0, dict(jacket=(.09, .055, .022))), ('q-point', *on(.36, 7.25, 10), 0, dict(jacket=(.06, .08, .08)))], expo=.3)}
