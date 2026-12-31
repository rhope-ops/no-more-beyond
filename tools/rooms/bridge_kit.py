"""Parts that the bridges share (bridge_*.py): seats with straps, headsets, levers, small instruments, cables, plates. Blender space, metres, z up.
A person who sits (crew_nmb.py, q-*) has the hips over x = 0, y = 0 of its root and looks to -y at turn 0; its right side is then at -x."""
import os

import json

import bpy
import mathutils
import numpy as np

import kit
import mat
import view


def at(x, y, turn, p, z=0.):
    """a place in the space of a person (ahead, left, up) in the room"""
    a = np.radians(turn - 90)
    return np.array([x + p[0] * np.cos(a) - p[1] * np.sin(a), y + p[0] * np.sin(a) + p[1] * np.cos(a), z + p[2]])


def seat(M, x, y, turn, z=0., high=.92, wide=.50, pan='pad', shell='frame', lean=8., post=True, arms=False):
    """a working seat: a shell of bent plate, two pads, a post with a shock tube, straps with a buckle"""
    turn = turn - 90
    e = mathutils.Euler((0, 0, np.radians(turn)))
    q = np.array(e.to_matrix())
    b, p, s, w = kit.Bag(), kit.Bag(), kit.Bag(), kit.Bag()
    t = np.radians(lean)
    put = lambda bag, c, size, r=(0, 0, 0): bag.box(q @ np.asarray(c, float) + [x, y, z], size, (mathutils.Euler((0, 0, np.radians(turn))).to_matrix() @ mathutils.Euler(r).to_matrix()).to_euler())
    put(b, (.06, 0, .385), (.50, wide, .035))
    for g in (-1, 1):
        put(b, (.06, g * (wide / 2 + .012), .415), (.46, .022, .11))
    k = np.array([-np.sin(t), 0, np.cos(t)])
    c0 = np.array([-.205, 0, .44])
    put(b, c0 + k * high * .42 + [-.045, 0, 0], (.030, wide * .94, high * .80), (0, -t, 0))
    for i in range(3):  # pads in the back, each its own cushion
        put(p, c0 + k * (.10 + i * high * .25) + [-.012, 0, 0], (.05, wide * (.82 - .05 * i), high * .235), (0, -t, 0))
    put(p, (.07, 0, .425), (.46, wide * .88, .055))
    put(p, c0 + k * high * .87 + [-.015, 0, 0], (.060, wide * .52, high * .16), (0, -t, 0))
    if arms:
        for g in (-1, 1):
            put(b, (.10, g * (wide / 2 + .055), .665), (.40, .070, .030))
            put(s, (-.05, g * (wide / 2 + .055), .54), (.035, .030, .24))
    if post:
        v = lambda c: q @ np.asarray(c, float) + [x, y, z]
        s.rod(v((.04, 0, 0)), v((.04, 0, .37)), .045, n=20)
        s.rod(v((.04, 0, .02)), v((.04, 0, .20)), .066, n=20)
        s.lathe(v((.04, 0, 0)), (0, 0, 1), [(0, .17), (.014, .17), (.020, .15)], 28)
        for i in range(6):
            a = i * np.pi / 3
            s.lathe(v((.04 + .14 * np.cos(a), .14 * np.sin(a), .014)), (0, 0, 1), [(0, .013), (.010, .013), (.012, .009)], 6)
    b.make('seat', M[shell], .010, 3)
    p.make('pads', M[pan], .020, 4)
    if s.n:
        s.make('post', M['steel'], .002)
    for g in (-1, 1):  # straps from the top of the back that hang down behind it
        top = c0 + k * high * .74 + [-.07, g * .10, 0]
        pts = [top + [.075, 0, .035], top + [.03, 0, .055], top + [-.015, 0, .02], top + [-.02, 0, -.12], top + [-.018, g * .01, -.34]]
        ribbon('strap', [q @ v_ + [x, y, z] for v_ in pts], q @ [0, 1, 0], .045, .004, M['web'])


def ribbon(name, pts, across, width, thick, m, n=24):
    """a flat band along points"""
    p = np.asarray(pts, float)
    u = np.linspace(0, len(p) - 1, n)
    P = np.stack([np.interp(u, np.arange(len(p)), p[:, i]) for i in range(3)], 1)
    for _ in range(4):
        P[1:-1] = P[1:-1] * .5 + (P[:-2] + P[2:]) * .25
    d = np.gradient(P, axis=0)
    a = np.asarray(across, float)
    a = a / np.linalg.norm(a)
    up = np.cross(d, a)
    up /= np.maximum(np.linalg.norm(up, axis=1, keepdims=True), 1e-9)
    R = np.concatenate([P + a * s * width / 2 + up * h * thick / 2 for s, h in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    k = n
    F = [[j * k + i, ((j + 1) % 4) * k + i, ((j + 1) % 4) * k + i + 1, j * k + i + 1] for j in range(4) for i in range(k - 1)]
    o = kit.mesh(name, R, F, m)
    kit.recalc(o)
    return o


def over(M, root, name, kind='set'):
    """worn on the head: a headset with two cups and a thin arm for the mouth. It follows the pose"""
    d = np.load(f'cast/{name}.npz')
    ix = {b: i for i, b in enumerate(d['bones'])}
    G, N = d['G'][ix['head']], d['N'][ix['head']]
    H = d['H']
    tall = float(H[ix['head']][1])
    k = tall / 1.60
    c = np.array([.018, .085, 0]) * k  # the middle between the ears over the head bone, page space
    put = lambda p: view.tob(((np.atleast_2d(np.asarray(p, float)) * k + c) @ G.T + N))
    if kind == 'implant':  # metal where the skull was opened: a plate behind each ear, three small plates down the neck
        b, r = kit.Bag(), kit.Bag()
        for s in (-1, 1):
            a0, a1 = put([[-.046, -.004, s * .064], [-.058, .000, s * .088]])
            ax = (a1 - a0) / np.linalg.norm(a1 - a0)
            b.lathe(a0, ax, [(0, .026), (.012, .026), (.016, .021), (.013, .017), (.013, .001)], 6)
            r.lathe(a0 + ax * .013, ax, [(0, .010), (.007, .009), (.009, .001)], 16)
        for i in range(4):
            c0, up, out = put([[-.088 + .004 * i, -.052 - .021 * i, 0], [-.088 + .004 * i, -.032 - .021 * i, 0], [-.108 + .004 * i, -.054 - .021 * i, 0]])
            n = (out - c0) / np.linalg.norm(out - c0)
            v = up - c0
            v = v - n * (v @ n)
            v /= np.linalg.norm(v)
            R = mathutils.Matrix(np.stack([np.cross(v, n), v, n], 1).tolist()).to_euler()
            b.box(c0 + n * .004, (.030 - .003 * i, .015, .012), R)
        for o in (b.make('implant', M['implant'], .002), r.make('implant pin', M['frame'])):
            o.parent = root
        return
    t = np.linspace(-.10, np.pi + .10, 30)
    path = np.stack([-.004 + 0 * t, .122 * np.sin(t) - .012, .088 * np.cos(t)], 1)
    b = kit.Bag()
    new = [ribbon('band', put(path), put([1, 0, 0])[0] - put([0, 0, 0])[0], .024, .007, M['rubber'], 40)]
    for s in (-1, 1):
        a0, a1 = put([[0, -.020, s * .072], [0, -.020, s * .108]])
        ax = a1 - a0
        b.lathe(a0, ax / np.linalg.norm(ax), [(0, .034), (.010, .037), (.022, .036), (.032, .030), (.036, .018)], 24)
    new.append(b.make('cups', M['rubber'], smooth=True))
    arm = put([[.012, -.035, -.100], [.055, -.075, -.085], [.092, -.095, -.045]])
    new.append(kit.tube('mouth', arm, .0028, M['rubber']))
    for o in new:
        o.parent = root


def cuff(root, name, side='R'):
    """the long cuff of a shirt under the sleeve, for an arm that is stretched so far that the sleeve slides back"""
    d = np.load(f'cast/{name}.npz')
    ix = {b: i for i, b in enumerate(d['bones'])}
    a, c = view.tob(d['N'][[ix['farm' + side], ix['hand' + side]]])
    ax = (c - a) / np.linalg.norm(c - a)
    long = np.linalg.norm(c - a)
    rng = np.random.default_rng(3)
    b = kit.Bag()
    b.lathe(a + ax * long * .52, ax, [(long * t, r + rng.uniform(-.0012, .0012)) for t, r in zip(np.linspace(0, .37, 12), np.linspace(.043, .0335, 12))] + [(long * .375, .0315), (long * .36, .029)], 40, lids=False)
    o = b.make('cuff', next(q for q in root.children if q.name.split('.')[0].endswith('jacket')).material_slots[0].material, smooth=True)
    o.parent = root


def levers(M, x, y, turn, z, n=5, gap=.055, long=.16, seed=0, box=True):
    """a bank of breaker levers in a slotted plate; each stands as it was left"""
    rng = np.random.default_rng(seed)
    b, s, k = kit.Bag(), kit.Bag(), kit.Bag()
    q = lambda p: at(x, y, turn, p, z)
    if box:
        b.box(q((0, 0, -.05)), (.20, n * gap + .05, .10), (0, 0, np.radians(turn - 90)))
    for i in range(n):
        c = (i - (n - 1) / 2) * gap
        a = rng.choice([-.45, -.40, .42, .48])
        p0, p1 = q((0, c, 0)), q((np.sin(a) * long, c, np.cos(a) * long))
        s.rod(p0, p1, .0055, n=10)
        k.lathe(p1 - (p1 - p0) * .06, (p1 - p0) / np.linalg.norm(p1 - p0), [(0, .008), (.006, .012), (.040, .013), (.050, .009), (.052, .002)], 14)
    if box:
        b.make('lever box', M['frame'], .006)
    s.make('levers', M['steel'], smooth=True)
    k.make('knobs', M['grip'], smooth=True)


def breakers(M, c, tilt, e, out, seed=0, n=6, gap=.082):
    """heavy breakers on the face of a wall box (centre c, turned by tilt about y): a slotted plate and short thick handles that stand out of it, up or down"""
    rng = np.random.default_rng(seed)
    R = np.array(mathutils.Euler((0, tilt, 0)).to_matrix())
    o, u, t = R @ [-e, 0, 0], R @ [0, 0, 1.], np.array([0, 1., 0])
    f = np.asarray(c, float) + o * out
    b, k, s = kit.Bag(), kit.Bag(), kit.Bag()
    b.box(f + o * .004, (.014, n * gap + .05, .24), (0, tilt, 0))
    for i in range(n):
        p = f + t * (i - (n - 1) / 2) * gap
        s.box(p + o * .0125, (.004, .020, .17), (0, tilt, 0))
        d = o * .80 + u * rng.choice([.60, .60, .60, -.60])
        d /= np.linalg.norm(d)
        b.rod(p, p + d * .045, .010, n=12)
        k.lathe(p + d * .040, d, [(0, .010), (.004, .0165), (.060, .0185), (.072, .015), (.076, .004)], 18)
    b.make('breaker plate', M['frame'], .003)
    s.make('slots', M['rubber'])
    k.make('handles', M['rubber'], smooth=True)


def dial(M, c, normal, r, b, f, g, seed=0):
    """a round instrument with a needle: b rims, f faces, g marks (bags)"""
    n = np.asarray(normal, float) / np.linalg.norm(normal)
    c = np.asarray(c, float)
    b.lathe(c, n, [(0, r * 1.16), (.012, r * 1.16), (.016, r * 1.08), (.012, r), (.004, r)], 28, lids=False)
    f.lathe(c, n, [(.003, r), (.004, r), (.0042, .001)], 28)
    q = np.array(mathutils.Vector((0, 0, 1)).rotation_difference(mathutils.Vector(n)).to_matrix())
    rng = np.random.default_rng(seed)
    v = lambda a, s: c + n * .006 + q @ np.array([np.cos(a) * s, np.sin(a) * s, 0])
    for i in range(11):
        a = -.6 + i * .43
        g.rod(v(a, r * .80), v(a, r * .94), .0009 if i % 5 else .0016, n=4)
    a = rng.uniform(-.4, 3.4)
    g.rod(v(a + np.pi, r * .15), v(a, r * .76), .0014, .0005, n=4)


def bundle(name, pts, n, r, m, rng, spread=.03):
    """cables that run together, not quite parallel"""
    p = np.asarray(pts, float)
    for i in range(n):
        o = rng.normal(size=3) * spread
        kit.tube(f'{name}{i}', p + o + rng.normal(size=p.shape) * r * .8, r * rng.uniform(.6, 1.3), m)


def plates(m, bolts, o, u, v, w, h, nu, nv, rng, depth=.03, gap=.008, name='plates', out=None, skip=.0):
    """a wall of plates: corner o, directions u and v (unit), size w x h; plates of uneven length, some deeper; bolts at the corners"""
    o, u, v = (np.asarray(a, float) for a in (o, u, v))
    n = np.cross(u, v)
    R = mathutils.Matrix(np.stack([u, v, n], 1).tolist()).to_euler()
    b, c = kit.Bag(), kit.Bag()
    for j in range(nv):
        cuts = np.sort(np.concatenate([[0, 1], (np.arange(1, nu) + rng.uniform(-.28, .28, nu - 1)) / nu]))
        for a0, a1 in zip(cuts[:-1], cuts[1:]):
            if rng.random() < skip:
                continue
            d = rng.choice([0, 0, 0, .012, -.012])
            ww, hh = (a1 - a0) * w - gap, h / nv - gap
            mid = o + u * (a0 + a1) / 2 * w + v * (j + .5) * h / nv + n * d
            b.box(mid, (ww, hh, depth), R)
            for e in (-1, 1):
                for f in (-1, 1):
                    c.lathe(mid + u * e * (ww / 2 - .035) + v * f * (hh / 2 - .035) + n * depth / 2, n, [(0, .010), (.004, .010), (.006, .007)], 6)
    b.make(name, m, .005)
    c.make(name + '-bolts', bolts)


DIGIT = {'0': [[(0, .2), (0, .8), (.3, 1), (.6, .8), (.6, .2), (.3, 0), (0, .2)]], '1': [[(.1, .75), (.35, 1), (.35, 0)]], '2': [[(0, .8), (.3, 1), (.6, .75), (.05, .02), (.62, 0)]],
         '3': [[(.02, .95), (.55, .95), (.25, .58), (.6, .32), (.3, 0), (0, .12)]], '4': [[(.45, 0), (.45, 1), (0, .32), (.66, .32)]], '5': [[(.58, 1), (.08, 1), (.05, .58), (.45, .6), (.6, .3), (.3, 0), (0, .08)]],
         '6': [[(.5, 1), (.08, .45), (.1, .1), (.35, 0), (.58, .2), (.5, .45), (.1, .38)]], '7': [[(0, 1), (.62, 1), (.2, 0)], [(.12, .5), (.48, .5)]], '8': [[(.3, .55), (.05, .78), (.3, 1), (.55, .78), (.3, .55), (0, .25), (.3, 0), (.6, .25), (.3, .55)]], '9': [[(.55, .62), (.25, .5), (.05, .75), (.28, 1), (.55, .8), (.5, .3), (.35, 0)]], '-': [[(.05, .45), (.5, .48)]]}


def hand_text(text, x, z, high, rng, slant=.12):
    """what a person writes in a hurry: strokes as lists of points (x, z)"""
    out = []
    for c in text:
        k = high * rng.uniform(.88, 1.1)
        for st in DIGIT.get(c, []):
            p = np.array(st, float) + rng.normal(size=(len(st), 2)) * .035
            u = np.linspace(0, len(p) - 1, 5 * len(p))
            q = np.stack([np.interp(u, np.arange(len(p)), p[:, i]) for i in (0, 1)], 1)
            for _ in range(2):
                q[1:-1] = q[1:-1] * .5 + (q[:-2] + q[2:]) * .25
            out.append(np.stack([x + (q[:, 0] + slant * q[:, 1]) * k, z + q[:, 1] * k], 1))
        x += high * rng.uniform(.70, .86)
        z += rng.normal() * high * .03
    return out



def game_hull(name, m, length=1.):
    """a hull of the game from the work folder: hulls/NAME.bin and .json, written by the kit of the game (make and save of the ships' lib.mjs). n triangles: 9n places,
    9n normals, 9n colours, 12n of roughness, metal, light, kind. Bow to +x, up is z. The colours and the roughness come along as attributes col and rme"""
    n = json.load(open(f'hulls/{name}.json'))['n']
    D = np.fromfile(f'hulls/{name}.bin', np.float32)
    P, C, R = D[:9 * n].reshape(-1, 3), D[18 * n:27 * n].reshape(-1, 3), D[27 * n:39 * n].reshape(-1, 4)[:, :3]
    lo, hi = P.min(0), P.max(0)
    P = (P - (lo + hi) / 2 * [1, 0, 1]) * (length / (hi[0] - lo[0]))
    P = np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1)
    me = bpy.data.meshes.new(name)
    me.from_pydata(P.tolist(), [], np.arange(3 * n).reshape(-1, 3).tolist())
    for k, v in (('col', C), ('rme', R)):
        me.attributes.new(k, 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', v.astype(np.float32).ravel())
    me.materials.append(m)
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return o, P


def wet_hull(pearl):
    """the game's plates as the black liquid carries them: dark metal, wet. pearl: the film of colours on the hulls of No More Beyond; the keel stays halfway to white"""
    t = mat.Tree('wet-hull')
    c, r = t.attr('col', 1), t.attr('rme', 1)
    rough, metal, _ = t.xyz(r)
    w = t.n('TexCoord', 3)
    keel = t.math('MULTIPLY', t.step(.95, .96, rough), pearl)
    grey = t.n('VectorMath', 1, {'operation': 'DOT_PRODUCT'}, i0=c, i1=(.3, .59, .11))
    base = t.mix(t.math('MINIMUM', t.math('MULTIPLY', grey, 1.4), 1.), (.026, .026, .030) if pearl else (.045, .044, .042), (.095, .093, .100) if pearl else (.19, .185, .175))
    base = t.mix(.35, base, t.scale(c, (.30, .30, .30)))
    base = t.mix(keel, base, (.30, .29, .30))
    n = t.noise(w, 7., 5, .6)
    return t.end(t.bsdf(Base_Color=base, Metallic=.78 if pearl else .62, Roughness=t.math('ADD', .20, t.math('MULTIPLY', t.noise(w, 40., 4), .20)),
                        Thin_Film_Thickness=t.math('MULTIPLY', t.math('ADD', 300., t.math('MULTIPLY', n, 330.)), pearl), Thin_Film_IOR=1.40, Coat_Weight=.35, Coat_Roughness=.04))


def warship(kind='union'):
    """an enemy hull of slabs, length 1, bow to +x: a flat armoured wedge, a citadel with sloped sides, a gun in the spine, a block of engines"""
    b = kit.Bag()

    def slab(x0, x1, w0, w1, z0, z1, k=.72, k1=None):
        k1 = k if k1 is None else k1
        P = [(x0, -w0, z0), (x0, w0, z0), (x1, w1, z0), (x1, -w1, z0), (x0, -w0 * k, z1), (x0, w0 * k, z1), (x1, w1 * k1, z1), (x1, -w1 * k1, z1)]
        b.add(P, [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]])
    slab(-.40, .30, .095, .080, -.008, .040)
    slab(.30, .47, .080, .040, -.006, .022, .6)
    slab(-.40, .30, -.095, -.080, .008, -.040, .66)
    slab(.30, .45, -.080, -.045, .006, -.020, .6)
    slab(-.26, .10, .066, .040, .036, .062, .55)
    slab(-.30, .02, -.060, -.040, -.036, -.060, .55)
    for g in (-1, 1):
        for x in (-.32, -.14, .04, .20):
            b.box((x, g * .094, 0), (.13, .016, .044))
        b.box((.12, g * .046, .046), (.12, .020, .014))
        for z in (-.018, .020):
            b.lathe((-.40, g * .050, z), (-1, 0, 0), [(0, .017), (.035, .017), (.060, .022), (.060, .018), (.03, .012), (.03, .001)], 16)
    rng = np.random.default_rng(4)
    for x in np.arange(-.38, .40, .031):  # armour tiles of uneven size on every side: nothing large stays flat
        w = np.interp(x, [-.40, .30, .47], [.095, .080, .040])
        for y in np.arange(-w * .82, w * .82, .034):
            for s, z in ((1, .041), (-1, -.041)):
                if rng.random() < .62 and (abs(x) < .28 or rng.random() < .5):
                    zz = z if x < .30 else z * .55
                    b.box((x + rng.normal() * .003, y, zz + s * rng.uniform(-.002, .004)), (rng.choice([.012, .022, .028]), rng.choice([.014, .024, .030]), .006))
        for s in (-1, 1):
            if rng.random() < .8:
                b.box((x, s * (w + .012), rng.uniform(-.014, .014)), (rng.uniform(.010, .028), .012, rng.uniform(.012, .032)))
    for x, y, s in ((.20, .030, 1), (.20, -.030, 1), (-.33, .045, 1), (-.33, -.045, 1), (.14, .034, -1), (.14, -.034, -1), (-.34, 0, -1)):
        b.lathe((x, y, s * .040), (0, 0, s), [(0, .015), (.008, .014), (.012, .008)], 8)
        for e in (-.004, .004):
            b.rod((x, y + e, s * .047), (x + .045, y + e, s * .050), .0018, n=5)
    b.rod((.10, 0, .030), (.56, 0, .014), .0085, n=10)
    b.box((.16, 0, .045), (.10, .030, .022))
    return np.concatenate(b.P), b.F


__all__ = ['os']
