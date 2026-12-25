"""A freight lock of the Extrasolar Union. The large door is open, the low sun comes in, and a shift takes a load off the hook. Worn paint, grated
floor, chains, honest weight; humans only. The eye stands on the floor behind the shift. y: to the door. Metres."""
import numpy as np

import hall
import kit
import mat

DOOR = 27.
CART = (1.75, 7.0)


def build(shot, opt):
    g = lambda k, d=1.: float(opt.get(k, shot.get(k, d)))
    rng = np.random.default_rng(8)
    M = dict(steel=mat.metal('steel', (.30, .29, .28), rough=.34, wear=.5, paint=False), frame=mat.metal('frame', (.02, .02, .022), rough=.4), screen=mat.screen())
    wall = mat.metal('wall', (.060, .062, .058), rough=.55, wear=.7, dirt=1., scale=.5)
    beam = mat.metal('beam', (.045, .040, .034), rough=.5, wear=.9, dirt=1., scale=.6)
    rust = mat.metal('rust', (.115, .050, .022), bare=(.20, .13, .09), rough=.62, wear=.9, dirt=1., scale=.7)
    blue = mat.metal('blue', (.030, .060, .085), bare=(.22, .19, .16), rough=.5, wear=1.2, dirt=.9, scale=.6)
    ochre = mat.metal('ochre', (.21, .125, .030), bare=(.20, .17, .14), rough=.5, wear=1.3, dirt=.9, scale=.8)
    floor = mat.metal('floor', (.050, .048, .044), bare=(.20, .19, .17), rough=.40, wear=1.1, dirt=1.2, scale=.4)
    grate = mat.metal('grate', (.060, .058, .054), bare=(.26, .25, .23), rough=.4, wear=1., dirt=.6)
    # ---- floor: plates, and two grated lanes over a dark pit
    b = kit.Bag()
    for x in np.arange(-13, 13, 2.6):
        for y in np.arange(-7, DOOR + 8, 3.1):
            if abs(abs(x + 1.3) - 3.9) < 1.2:
                continue
            b.box((x + 1.3, y + 1.55, -.03 + .004 * rng.normal()), (2.585, 3.085, .06), (rng.normal() * .002, 0, 0))
    b.make('deck', floor, .006)
    b = kit.Bag()
    for e in (-1, 1):
        for x in np.arange(-1.25, 1.27, .05):
            b.box((e * 3.9 + x, 10, -.02), (.008, 34, .04))
        for y in np.arange(-7, DOOR, .16):
            b.box((e * 3.9, y, -.018), (2.55, .007, .025))
        for x in (-1.29, 1.29):
            b.box((e * 3.9 + x, 10, -.005), (.06, 34, .05))
    b.make('grate', grate)
    kit.mesh('pit', [(-14, -8, -1.4), (14, -8, -1.4), (14, 36, -1.4), (-14, 36, -1.4)], [[0, 1, 2, 3]], beam)
    # ---- portal frames, thick, with gussets; panels between
    b, c, p, q = kit.Bag(), kit.Bag(), kit.Bag(), kit.Bag()
    for y in np.arange(-5, DOOR + 1, 4.6):
        for e in (-1, 1):
            b.box((e * 10.6, y, 5.4), (.9, .16, 10.8))
            for d in (-.42, .42):
                b.box((e * 10.6 + d, y, 5.4), (.05, .62, 10.8))
            b.box((e * 8.6, y, 11.6), (5.0, .16, .9), (0, e * .42, 0))
            for d in (-.42, .42):
                b.box((e * 8.6 + d * e * .40, y, 11.6 + d), (5.0, .62, .05), (0, e * .42, 0))
            b.box((e * 10.0, y, 10.3), (1.5, .10, 1.5), (0, np.pi / 4, 0))
            for z in np.arange(.4, 10.4, .55):
                c.lathe((e * 10.14, y - .2, z), (-e, 0, 0), [(0, .035), (.03, .035), (.035, .02)], 8)
                c.lathe((e * 10.14, y + .2, z), (-e, 0, 0), [(0, .035), (.03, .035), (.035, .02)], 8)
        b.box((0, y, 12.65), (13, .16, .9))
        for z in np.arange(0, 11, 1.8):
            for e in (-1, 1):
                p.box((e * (11.2 + .06 * rng.random()), y + 2.3, z + .9), (.08, 4.3, 1.77))
        for e in (-1, 1):
            q.box((e * 9.0, y + 2.3, 12.15), (6.6, 4.56, .08), (0, e * .42, 0))
        for x in np.arange(-6.5, 6.5, 2.6):
            q.box((x + 1.3, y + 2.3, 13.3), (2.57, 4.5, .08))
    for e in (-1, 1):  # the outer skin: no light through the gaps
        b.box((e * 11.9, 10, 6), (.2, 40, 16))
        b.box((e * 9.2, 10, 12.7), (7.4, 40, .1), (0, e * .42, 0))
    b.box((0, 10, 14.1), (15, 40, .1))
    b.make('frames', beam, .010)
    c.make('rivets', M['steel'])
    p.make('panels', wall, .012)
    q.make('roof', wall, .012)
    # ---- the door wall: two leaves on rails, open; thick edges with worn stripes
    b = kit.Bag()
    for e in (-1, 1):
        b.box((e * 9.6, DOOR + .6, 6.5), (6.8, .9, 14))
        for z in np.arange(.8, 10, 1.5):
            b.box((e * 9.4, DOOR + .1, z), (6.2, .12, .22))
    b.box((0, DOOR + .6, 11.2), (26, .9, 3.6))
    b.make('leaves', rust, .03)
    b = kit.Bag()
    for e in (-1, 1):
        b.box((e * 6.15, DOOR + .55, 4.7), (.28, 1.25, 9.4))
    b.box((0, DOOR + .55, 9.45), (12.5, 1.25, .28))
    b.make('edge', ochre, .02)
    # ---- outside: a pad, far masts and a hill of slag in the sun; sky of dust
    kit.mesh('pad', [(-90, DOOR + 1, -.05), (90, DOOR + 1, -.05), (90, 260, -.05), (-90, 260, -.05)], [[0, 1, 2, 3]], mat.stone('pad', (.17, .115, .080), rough=.8, wet_=.05))
    b = kit.Bag()
    for x, y, h in ((-9, 95, 31), (-5, 118, 40), (13, 150, 56), (3.6, 88, 17)):
        for dx, dy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            b.rod((x + dx * 1.8, y + dy * 1.8, 0), (x + dx * .5, y + dy * .5, h), .22, n=6)
        for z in np.arange(3, h, 4):
            w = 1.8 - 1.3 * z / h
            b.rod((x - w, y - w, z), (x + w, y - w, z + 3.4), .12, n=5)
            b.rod((x + w, y - w, z), (x - w, y - w, z), .12, n=5)
        b.box((x - 6, y, h * .93), (17, 1., 1.))
    b.make('masts', beam)
    t = mat.Tree('dust-sky')
    z = t.xyz(t.n('NewGeometry', 0))[2]
    t.put(t.out.inputs[0], t.n('Emission', Color=t.mix(t.step(-4, 78, z), (1., .60, .33), (.26, .29, .36)), Strength=.62 * g('sky')))
    o = kit.mesh('sky', [(-260, 259, -30), (260, 259, -30), (260, 259, 170), (-260, 259, 170)], [[0, 1, 2, 3]], t.m)
    o.visible_shadow = False
    # ---- the load on the hook: a container that hangs with a small turn; others in a stack on both sides
    def crate(b, r, at, s, a):
        at, s = np.asarray(at, float), np.asarray(s, float)
        c_, s_ = np.cos(a), np.sin(a)
        put = lambda v: at + [v[0] * c_ - v[1] * s_, v[0] * s_ + v[1] * c_, v[2]]
        b.box(at, s * .97, (0, 0, a))
        for i in np.linspace(-.46, .46, int(s[0] / .16)):
            for e in (-1, 1):
                b.box(put((i * s[0], e * s[1] * .487, 0)), (.075, .04, s[2] * .90), (0, 0, a))
        for i in np.linspace(-.46, .46, int(s[1] / .16)):
            for e in (-1, 1):
                b.box(put((e * s[0] * .487, i * s[1], 0)), (.04, .075, s[2] * .90), (0, 0, a))
        for e in (-1, 1):
            for f in (-1, 1):
                r.box(put((e * s[0] / 2, f * s[1] / 2, 0)), (.14, .14, s[2]), (0, 0, a))
                r.box(put((e * s[0] / 2, 0, f * s[2] / 2)), (.13, s[1], .13), (0, 0, a))
                r.box(put((0, e * s[1] / 2, f * s[2] / 2)), (s[0], .13, .13), (0, 0, a))
        return put
    load, r = kit.Bag(), kit.Bag()
    at, s = (-.35, 14.6, 4.15), (5.2, 2.5, 2.6)
    put = crate(load, r, at, s, .22)
    load.make('load', blue, .008)
    top = np.array([at[0], at[1], 8.7])
    for e in (-1, 1):
        for f in (-1, 1):
            r.rod(put((e * s[0] / 2, f * s[1] / 2, s[2] / 2)), top, .022, n=8)
    r.lathe(top - [0, 0, .1], (0, 0, 1), [(0, .1), (.1, .2), (.5, .24), (.7, .12)], 20)
    for e in (-.12, .12):
        r.rod(top + [e, 0, .5], top + [e, 0, 4], .025, n=8)
    r.box((0, at[1], 12.2), (17, .8, .7))
    r.make('hook', M['frame'], .008)
    for i, (x, y, z, a, m) in enumerate(((7.6, 11.5, 1.35, 1.62, rust), (7.5, 12., 4.0, 1.52, blue), (7.7, 18.4, 1.35, 1.55, ochre), (-7.8, 17.5, 1.35, 1.6, rust), (-7.7, 17.9, 4.0, 1.5, wall), (-7.7, 10.6, 1.35, 1.57, blue))):
        l, r = kit.Bag(), kit.Bag()
        crate(l, r, (x, y, z), s, a)
        l.make(f'crate{i}', m, .008)
        r.make(f'corner{i}', m, .008)
    b, w = kit.Bag(), kit.Bag()  # near things: a cart, drums, a chain on the floor
    b.box((*CART, .42), (1.5, .9, .07))
    for dx in (-.55, .55):
        for dy in (-.35, .35):
            w.lathe((CART[0] + dx, CART[1] + dy, .16), (0, 1, 0), [(-.03, .06), (-.03, .13), (-.025, .16), (.025, .16), (.03, .13), (.03, .06)], 24)
    for dy in (-.36, .36):
        b.rod((CART[0] + .72, CART[1] + dy, .45), (CART[0] + .9, CART[1] + dy, 1.0), .02, n=8)
    b.rod((CART[0] + .9, CART[1] - .36, 1.0), (CART[0] + .9, CART[1] + .36, 1.0), .02, n=8)
    for dx in (-.55, .55):
        b.box((CART[0] + dx, CART[1], .28), (.10, .62, .20))
    b.make('cart', ochre, .008)
    w.make('wheels', M['frame'], .004)
    b, c = kit.Bag(), kit.Bag()  # its load: two cases with straps and a coil of hose
    for x, y, z, sx, sy, sz, a in ((-.36, -.02, .66, .62, .70, .40, .06), (.24, .06, .60, .46, .56, .30, -.10), (-.33, .02, .98, .48, .50, .22, .16)):
        b.box((CART[0] + x, CART[1] + y, z), (sx, sy, sz), (0, 0, a))
        for e in (-.3, .3):
            c.box((CART[0] + x + e * sx, CART[1] + y, z), (.04, sy + .014, sz + .014), (0, 0, a))
        c.box((CART[0] + x, CART[1] + y - sy / 2 - .012, z + sz * .12), (.13, .02, .03), (0, 0, a))
    b.make('cases', rust, .012, 3)
    c.make('straps', M['steel'], .003)
    b = kit.Bag()
    for x, y in ((-5.0, 4.4), (-5.7, 4.9), (-5.2, 5.3)):
        b.lathe((x, y, 0), (0, 0, 1), [(0, .29), (.02, .30), (.29, .30), (.30, .315), (.32, .30), (.60, .30), (.61, .315), (.63, .30), (.88, .30), (.90, .29), (.90, .27), (.88, .26)], 40)
    b.make('drums', rust, .004)
    for i in range(5):
        kit.hang(f'cable{i}', (-10, 3 + 4.6 * i, 9.6), (10, 1 + 4.6 * i, 10.2), 1.4 + rng.random(), .028, M['frame'], rng, 14)
    # ---- light: the low sun, the sky behind it, one weak work lamp inside
    hall.sun((.16, -1, -.205), 15 * g('key'), (1., .64, .36), .6)
    kit.area('open', (0, DOOR + 1.3, 5), (0, 0, 2), (12, 9), 700 * g('fill'), (1., .72, .50), 150)
    kit.area('inside', (-6, -3, 9.5), (0, 8, 0), (3, 1), 900 * g('back'), (.55, .74, 1.), 120)
    hall.haze((-11.1, -7, -1.3), (11.1, DOOR + .5, 13.2), g('haze', .0036), g=.6)
    return M


SHOTS = {'exu': dict(cam=((-2.1, -3.2, 1.25), (.25, 14, 3.35), 30, 3.2, (0, 8.5, 1.4)),
                     people=[('walk', -1.5, 15.6, 25, 0, dict(jacket=(.10, .06, .03))), ('lead', CART[0] + 1.24, CART[1], -90, 0, dict(jacket=(.05, .055, .06))), ('wait', -3.35, 8.6, 118, 0, dict(jacket=(.12, .055, .02))),
                             ('slate', 4.1, 11.4, -128, 0, dict(jacket=(.05, .05, .045))), ('wait', 1.0, 17.5, 60, 0, dict(jacket=(.08, .07, .05)))], expo=.0)}
