"""The family table of the Spacers Guild. A low room made of parts from many ships: no two panels have the same colour or age. A family repairs a
pump on the table where it also eats. One lamp hangs low; cloth hangs all round. x: along the table, the eye at y < 0. Metres."""
import bpy
import numpy as np

import hall
import kit
import mat
from head import fbm

OLD = [(.20, .055, .025), (.045, .075, .070), (.19, .125, .035), (.040, .050, .075), (.10, .095, .080), (.085, .030, .028), (.030, .034, .034), (.13, .070, .040)]


def rag(name, w, h, c, stripe, seed):
    """old woven cloth with a stripe and darker edges"""
    t = mat.Tree(name)
    p = t.n('TexCoord', 3)
    x, y, z = t.xyz(p)
    k = t.math('FRACT', t.math('MULTIPLY', z if seed % 2 else x, stripe))
    big = t.noise(p, 3.5, 6, .65)
    col = t.mix(t.step(.62, .66, k), c, [min(1, v * 2.4 + .02) for v in c])
    col = t.mix(t.step(.40, .75, big), col, t.mix(1., col, (.35, .33, .30), 'MULTIPLY'))
    wv = t.math('MULTIPLY', t.math('SINE', t.math('MULTIPLY', x, 2600.)), t.math('SINE', t.math('MULTIPLY', z, 2600.)))
    s = t.bsdf(Base_Color=col, Roughness=.95, Sheen_Weight=.3, Normal=t.bump(t.math('ADD', wv, t.noise(p, 60, 4)), .0012, .7))
    return t.end(t.n('MixShader', i0=.16, i1=s, i2=t.n('BsdfTranslucent', Color=col)))


def cloth(name, a, b, drop, m, seed, sag=.18):
    """a cloth that hangs from a line between a and b, with folds that grow to its low edge"""
    a, b = np.asarray(a, float), np.asarray(b, float)
    u, v = np.meshgrid(np.linspace(0, 1, 170), np.linspace(0, 1, 70), indexing='ij')
    L = np.linalg.norm(b - a)
    side = np.cross((b - a) / L, [0, 0, 1])
    q = np.stack([u * L * 2.1, v * .35, 0 * u + seed], -1).reshape(-1, 3)
    f = (.085 * fbm(q, 1.6, 3, seed) + .030 * fbm(q, 5., 2, seed + 1)).reshape(u.shape) * (.35 + v)
    P = a + (b - a) * u[..., None] + side * f[..., None]
    P[..., 2] -= sag * (1 - (2 * u - 1) ** 2) + v * drop * (1 + .05 * np.sin(u * 9 + seed))
    o = kit.grid(name, P[..., 0], P[..., 1], P[..., 2], m)
    s = o.modifiers.new('thick', 'SOLIDIFY')
    s.thickness = .004
    return o


def plant(at, m, seed, n=26, tall=.24):
    rng = np.random.default_rng(seed)
    P, F = [], []
    for i in range(n):
        a, l, up = rng.uniform(0, 6.28), tall * rng.uniform(.5, 1.1), rng.uniform(.4, 1.5)
        d = np.array([np.cos(a), np.sin(a), 0])
        s = np.array([-np.sin(a), np.cos(a), 0])
        k = len(P)
        for j, t in enumerate(np.linspace(0, 1, 7)):
            c = np.asarray(at) + d * l * t * .8 + [0, 0, l * (up * t - (up * .9 + .3) * t * t)]
            w = .020 * np.sin(np.pi * min(1, t * .92 + .08)) ** .7
            P += [c - s * w, c + [0, 0, -.004], c + s * w]
            if j:
                q = k + 3 * j
                F += [[q - 3, q, q + 1, q - 2], [q - 2, q + 1, q + 2, q - 1]]
    return kit.mesh('plant', P, F, m, True)


def build(shot, opt):
    g = lambda k, d=1.: float(opt.get(k, shot.get(k, d)))
    rng = np.random.default_rng(12)
    M = dict(steel=mat.metal('steel', (.30, .29, .28), rough=.34, wear=.5, paint=False), frame=mat.metal('frame', (.02, .02, .022), rough=.4), screen=mat.screen())
    paint = [mat.metal(f'paint{i}', c, bare=(.30, .27, .24), rough=.52, wear=1.1, dirt=1., scale=rng.uniform(.7, 1.6)) for i, c in enumerate(OLD)]
    wood = mat.metal('wood', (.050, .034, .022), bare=(.13, .09, .058), rough=.46, wear=.9, dirt=.6, grain=(.05, 1, 1))
    cup = mat.metal('cup', (.09, .08, .07), rough=.4, wear=.8)
    # ---- the shell: plates of all sizes, one over the other, on a round roof
    bags = [kit.Bag() for _ in OLD]
    bolt = []
    path = [(3.3, -.1), (3.45, 1.1), (3.1, 2.1), (2.2, 2.75), (0.4, 3.0), (-2.0, 2.8), (-3.4, 1.8), (-3.6, 0)]
    p = np.array(path)
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    for x in np.arange(-6.2, 6.4, .62):
        s = 0.
        while s < L[-1]:
            w = rng.choice([.45, .7, 1.05, 1.4])
            c = np.array([np.interp(s + w / 2, L, p[:, k]) for k in (0, 1)])
            t = np.array([np.interp(s + w, L, p[:, k]) - np.interp(s, L, p[:, k]) for k in (0, 1)])
            t /= max(1e-6, np.linalg.norm(t))
            nrm = np.array([-t[1], t[0]])
            if nrm @ (np.array([0, 1.2]) - c) < 0:
                nrm = -nrm
            q = c + nrm * rng.uniform(0, .07)
            lx = rng.choice([.62, .62, 1.24])
            bags[rng.integers(len(OLD))].box((x + lx / 2, *q), (lx * .985, w * .99, .035), (np.arctan2(t[1], t[0]), 0, rng.normal() * .006))
            for e in (-1, 1):
                for f in (-1, 1):
                    r = q + t * f * (w / 2 - .05) + nrm * .018
                    bolt.append(((x + lx / 2 + e * (lx / 2 - .05), *r), (0, *nrm)))
            s += w
    for i, b in enumerate(bags):
        b.make(f'plates{i}', paint[i], .006)
    kit.bolts('bolts', [b[0] for b in bolt[::1]], (0, -.4, -.9), .010, M['steel'])
    b = kit.Bag()  # frames that hold it
    for x in (-4.6, -1.7, 1.55, 4.4):
        for q, r in zip(path[:-1], path[1:]):
            b.rod((x, q[0] * .95, q[1] * .97), (x, r[0] * .95, r[1] * .97), .05, n=14)
    b.make('ribs', paint[6], None, smooth=True)
    b = kit.Bag()  # the floor: old deck boards
    for i, y in enumerate(np.arange(-3.5, 3.5, .24)):
        for x in np.arange(-6.4 + (i % 3) * .7, 6.4, 2.1):
            b.box((x + 1.05, y, -.02 + .003 * rng.normal()), (2.09, .232, .04))
    b.make('boards', wood, .004)
    for i in range(16):  # pipes and hoses along the roof
        y = rng.uniform(-2.0, 2.0)
        kit.tube(f'pipe{i}', [(x, y + .05 * np.sin(x * 1.3 + i), 2.72 - .10 * (y / 2) ** 2 - .05 * rng.random()) for x in np.linspace(-6, 6, 15)], rng.choice([.012, .02, .035]), paint[rng.integers(len(OLD))])
    # ---- cloth on lines
    for i, (a, c, d) in enumerate((((-4.4, 2.25, 2.5), (-1.5, 2.55, 2.55), 1.35), ((-1.25, 2.75, 2.45), (1.3, 2.7, 2.5), 1.05), ((1.7, 2.45, 2.5), (4.3, 2.2, 2.4), 1.55), ((-3.4, 1.3, 2.6), (-3.1, 2.3, 2.55), 1.5), ((3.6, 2.3, 2.6), (4.9, 1.2, 2.5), 1.5), ((-4.3, .9, 2.55), (-3.9, -.6, 2.5), 1.6))):
        cloth(f'cloth{i}', a, c, d, rag(f'rag{i}', 1, 1, OLD[(0, 3, 2, 5, 1, 7)[i]], (3.1, 5.3, 2.2, 7., 4.4, 3.7)[i], i), i)
    # ---- the table: a hatch from another ship on trestles
    b = kit.Bag()
    b.box((0, .1, .922), (2.9, 1.15, .055))
    for x in (-1.1, 1.1):
        for e in (-.42, .42):
            b.rod((x, .1 + e, 0), (x, .1 + e * .75, .90), .028, n=12)
        b.rod((x, -.25, .34), (x, .45, .34), .018, n=10)
    b.make('table', wood, .010)
    b = kit.Bag()
    b.box((0, -.485, .922), (2.92, .03, .075))
    for x in np.arange(-1.35, 1.4, .3):
        b.rod((x, -.50, .922), (x, -.51, .922), .011, n=8)
    b.make('rim', M['steel'], .004)
    # the pump, open, and what lies round it
    b, c = kit.Bag(), kit.Bag()
    z = .950
    b.lathe((.14, .02, z + .16), (1, .15, .1), [(-.09, .01), (-.09, .098), (-.24, .102), (-.24, .13), (-.21, .15), (-.19, .15), (-.18, .115), (.02, .115), (.03, .155), (.06, .155), (.07, .10), (.13, .09), (.13, .055), (.09, .05), (.09, .01)], 48)
    for i in range(8):
        a = i * np.pi / 4
        b.lathe((.18, .02 + .135 * np.cos(a), z + .165 + .135 * np.sin(a)), (1, .15, .1), [(0, .012), (.03, .012), (.03, .005), (.055, .005)], 8)
    b.box((.02, .02, z + .025), (.30, .20, .05))
    ax = np.array([1, .15, .1]) / np.linalg.norm([1, .15, .1])
    e1 = np.cross(ax, [0, 0, 1]) / np.linalg.norm(np.cross(ax, [0, 0, 1]))
    e2 = np.cross(e1, ax)
    o = np.array([.14, .02, z + .16])
    for i in range(11):  # the wheel inside, and the bolts of its cover
        a = i * 2 * np.pi / 11
        b.rod(o - ax * .13 + (e1 * np.cos(a) + e2 * np.sin(a)) * .025, o - ax * .15 + (e1 * np.cos(a + .5) + e2 * np.sin(a + .5)) * .092, .006, .009, n=6)
        b.lathe(o - ax * .243 + (e1 * np.cos(a) + e2 * np.sin(a)) * .117, -ax, [(0, .006), (.004, .006)], 6)
    b.lathe(o - ax * .10, -ax, [(0, .03), (.06, .028), (.08, .012)], 20)
    for d, r1 in ((-.10, .034), (-.01, .022)):
        b.lathe(o + ax * d + e2 * .10, e2, [(0, r1), (.07, r1), (.07, r1 * 1.4), (.09, r1 * 1.4), (.09, r1 * .8), (.03, r1 * .75)], 20)
    b.lathe((-.50, -.16, z), (0, 0, 1), [(0, .135), (.012, .14), (.018, .11), (.018, .02), (.03, .02)], 40)  # the cover, taken off
    b.make('pump', M['steel'], .002, smooth=False)
    kit.tube('hose', [o - ax * .01 + e2 * .18, o + e2 * .34 + ax * .08, (.62, .20, z + .20), (.95, .05, z + .02), (1.2, -.25, z + .02), (1.36, -.62, z - .2), (1.3, -.7, .02)], .017, M['frame'])
    kit.tube('hose2', [o - ax * .10 + e2 * .18, o - ax * .22 + e2 * .30, (-.35, .30, z + .06), (-.62, .22, z + .02), (-.9, .42, z + .02)], .022, paint[4])
    for i in range(46):
        a, r = rng.uniform(0, 6.28), rng.uniform(.28, .62)
        q = (.14 + r * np.cos(a) * 1.35, .0 + r * np.sin(a) * .62)
        if rng.random() < .5:
            c.lathe((*q, z), (0, 0, 1), [(0, .012), (.008, .012), (.008, .006), (.001, .006)], 6)
        else:
            c.rod((*q, z + .006), (q[0] + rng.normal() * .05, q[1] + rng.normal() * .05, z + .006), .005, n=8)
    c.make('small', M['steel'])
    b = kit.Bag()
    for x, y, r, h in ((-.95, -.12, .085, .06), (-1.15, .32, .10, .07), (1.12, -.10, .085, .06), (-.62, .42, .04, .09), (.98, .36, .042, .095), (1.25, .28, .04, .085), (-1.28, -.05, .038, .09)):
        b.lathe((x, y, z), (0, 0, 1), [(0, r * .55), (h * .4, r * .88), (h, r), (h, r * .94), (h * .45, r * .82), (.008, r * .5), (.008, .001)], 40)
    b.make('bowls', cup, smooth=True)
    # small green plants in tins: a memory of a home, no more
    leaf = mat.Tree('leaf')
    lc = leaf.mix(leaf.noise(leaf.n('NewGeometry', 0), 30, 3), (.020, .060, .014), (.060, .120, .030))
    lm = leaf.end(leaf.n('MixShader', i0=.3, i1=leaf.bsdf(Base_Color=lc, Roughness=.45), i2=leaf.n('BsdfTranslucent', Color=lc)))
    b = kit.Bag()
    for i, q in enumerate(((1.36, .48, .95), (-2.75, 2.35, 1.42))):
        b.lathe(q, (0, 0, 1), [(0, .055), (.11, .06), (.11, .055), (.09, .052), (.09, .001)], 30)
        plant((q[0], q[1], q[2] + .09), lm, i)
    b.make('tins', paint[0], smooth=True)
    b = kit.Bag()  # a shelf with boxes and jars behind
    for zz in (1.40, .72):
        b.box((-2.2, 2.42, zz), (2.4, .34, .03))
    b.make('shelf', wood, .004)
    for i in range(22):
        b = kit.Bag()
        x = -3.3 + (i % 11) * .21 + rng.normal() * .015
        h = rng.uniform(.09, .30)
        zz = 1.415 if i < 11 else .735
        if abs(x + 2.75) < .1 and i < 11:
            continue
        if rng.random() < .5:
            b.box((x, 2.42, zz + h / 2), (.17, .2, h), (0, 0, rng.normal() * .08))
        else:
            b.lathe((x, 2.40, zz), (0, 0, 1), [(0, .07), (h * .8, .07), (h * .85, .05), (h, .05), (h, .001)], 24)
        b.make(f'box{i}', paint[rng.integers(len(OLD))], .006)
    # ---- the lamp: a cone of old sheet on a hose, low over the table
    b = kit.Bag()
    b.lathe((.10, .08, 2.06), (0, 0, 1), [(0, .24), (.02, .235), (.15, .06), (.24, .05), (.24, .035), (.14, .045), (.005, .228)], 56)
    b.make('shade', paint[1], smooth=True)
    kit.hang('wire', (.10, .08, 2.28), (.75, .5, 2.8), .0, .008, M['frame'], rng)
    hall.shaft((.10, .08, 2.005), (.10, .08, 0), 210 * g('key'), (1., .70, .40), 158, .5, .035)
    b = kit.Bag()
    b.lathe((.10, .08, 2.015), (0, 0, 1), [(0, .02), (.012, .045), (.045, .06)], 24)  # it looks out of the shade, whose underside is closed
    b.make('bulb', mat.light('bulb', (1., .66, .34), 34.), smooth=True)
    for x, y, z, p in ((-2.9, 2.05, 2.25, 26), (2.6, 2.0, 2.35, 22), (4.7, -.4, 2.3, 16)):  # small old lamps at the walls
        b = kit.Bag()
        b.lathe((x, y, z), (0, 0, 1), [(0, .03), (.05, .045), (.10, .03)], 20)
        b.make('small lamp', mat.light('small', (1., .55, .24), 9.), smooth=True).visible_shadow = False
        o, l = hall.lamp('POINT', 'small', p * 1.7 * g('small'), (1., .58, .30))
        o.location, l.shadow_soft_size = (x, y, z + .05), .04
    # far behind: a door to a corridor with a colder light
    kit.area('door', (5.9, .3, 1.6), (0, .3, 1.3), (1.1, 2.0), 46 * g('fill'), (.42, .70, .78), 120)
    kit.area('night', (-5.8, -1.8, 2.2), (0, 1.5, 1.2), (.5, 1.2), 20 * g('fill'), (.45, .68, .80), 120)
    hall.haze((-6.6, -3.7, -.2), (6.6, 3.7, 3.2), g('haze', .012), g=.3)
    return M


SHOTS = {'spc': dict(cam=((-2.55, -3.05, 1.72), (.15, .55, 1.30), 27, 2.2, (.1, .2, 1.1)),
                     people=[('hand', .34, .95, -10, 0, dict(jacket=(.075, .035, .020), trousers=(.04, .04, .035))), ('lead', -1.74, .16, 90, 0, dict(jacket=(.030, .055, .055), trousers=(.05, .04, .03))),
                             ('slate', 1.22, .98, -68, 0, dict(jacket=(.10, .075, .040), trousers=(.03, .03, .04))), ('walk', 3.2, 1.75, -60, 0, dict(jacket=(.03, .035, .04))), ('wait', .10, -1.62, 168, 0, dict(jacket=(.05, .045, .04)))], expo=.75)}
