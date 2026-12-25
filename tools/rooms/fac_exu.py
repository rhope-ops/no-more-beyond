"""A freight lock of the Extrasolar Union, over a planet. The large door is open; a skin of light keeps the air in. There is no weight here: a shift
draws a module in by hand, on lines, and stands on magnet boots. Worn paint, grated floor; humans only. y: to the door. Metres."""
import mathutils
import numpy as np

import hall
import kit
import mat
import view

DOOR = 27.
CASE = (2.35, 7.0)  # what the woman pushes: it floats


PULL = (('wait', -3.35, 8.6, 150), ('slate', 2.9, 11.2, 196))  # who holds a line: name, x, y, turn


def hand(name, x, y, turn):
    """where the right hand of a person is (rooms.py works in the folder with cast/)"""
    d = np.load(f'cast/{name}.npz')
    p = view.tob(d['N'])[list(d['bones']).index('f21R')]
    a = np.radians(turn)
    return np.array([x + p[0] * np.cos(a) - p[1] * np.sin(a), y + p[0] * np.sin(a) + p[1] * np.cos(a), p[2]])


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
    # ---- outside: the planet close below, the star just over its air
    o = kit.mesh('planet', [(-90, 97, -60), (90, 97, -60), (90, 97, 70), (-90, 97, 70)], [[0, 1, 2, 3]], mat.planet(2.6 * g('sky'), (17., -49.), 60., 'x'))
    o.visible_diffuse = o.visible_volume_scatter = o.visible_shadow = False
    b = kit.Bag()
    b.lathe((-16.6, 96, 20.5), (0, -1, 0), [(0, .8), (.01, .8)], 40)
    o = b.make('star', mat.light('star', (1., .86, .66), 160.))
    o.visible_diffuse = o.visible_volume_scatter = o.visible_shadow = False
    b = kit.Bag()  # the skin that holds the air: only its edge shows
    for e in (-1, 1):
        b.box((e * 5.99, DOOR + .1, 4.65), (.035, .05, 9.3))
    b.box((0, DOOR + .1, 9.29), (12, .05, .035))
    b.box((0, DOOR + .1, .02), (12, .05, .035))
    b.make('skin', mat.light('skin', (.50, .80, 1.), 7.))
    # ---- the load on the hook: a container that hangs with a small turn; others in a stack on both sides
    def crate(b, r, at, s, a):
        at, s = np.asarray(at, float), np.asarray(s, float)
        c_, s_ = np.cos(a), np.sin(a)
        put = lambda v: at + [v[0] * c_ - v[1] * s_, v[0] * s_ + v[1] * c_, v[2]]
        b.box(at, s * .97, (0, 0, a))
        for i in (-.3, 0, .3):  # large plates with a gap, and a round hatch at each end
            for e in (-1, 1):
                b.box(put((i * s[0], e * s[1] * .495, 0)), (s[0] * .27, .06, s[2] * .80), (0, 0, a))
        for e in (-1, 1):
            r.lathe(put((e * s[0] * .485, 0, 0)), (e * c_, e * s_, 0), [(0, .98), (.16, .98), (.20, .92), (.20, .80), (.05, .78), (.05, .30), (.12, .28), (.12, .01)], 48)
            for k in range(12):
                q = k * np.pi / 6
                r.box(put((e * s[0] * .515, .88 * np.cos(q), .88 * np.sin(q))), (.10, .12, .12), (q if abs(c_) > .7 else 0, 0 if abs(c_) > .7 else q, a))
        for e in (-1, 1):
            for f in (-1, 1):
                r.box(put((e * s[0] / 2, f * s[1] / 2, 0)), (.14, .14, s[2]), (0, 0, a))
                r.box(put((e * s[0] / 2, 0, f * s[2] / 2)), (.13, s[1], .13), (0, 0, a))
                r.box(put((0, e * s[1] / 2, f * s[2] / 2)), (s[0], .13, .13), (0, 0, a))
        return put
    load, r = kit.Bag(), kit.Bag()
    at, s = np.array([-.35, 14.6, 4.25]), (5.2, 2.5, 2.6)
    crate(load, r, (0, 0, 0), s, 0.)
    turn = mathutils.Euler((.10, -.15, .24))
    for o in (load.make('load', blue, .02, 3), r.make('hoops', M['frame'], .008)):
        o.location, o.rotation_euler = at, turn
    q = np.array(turn.to_matrix())
    for k, (dx, dy) in enumerate(((-1, -1), (1, -1), (-1, 1), (1, 1))):  # lines from its low corners: two to hands, two to rings in the floor
        a = at + q @ [dx * s[0] / 2, dy * s[1] / 2, -s[2] / 2]
        to = hand(*PULL[k]) if k < 2 else np.array([dx * 4.4, 18.5, .05])
        kit.hang(f'line{k}', a, to, .10 if k < 2 else .02, .014, ochre)
        if k > 1:
            b = kit.Bag()
            b.box(to, (.34, .5, .16))
            b.make(f'winch{k}', rust, .01)
    for i, (x, y, z, a, m) in enumerate(((7.6, 11.5, 1.35, 1.62, rust), (7.5, 12., 4.0, 1.52, blue), (7.7, 18.4, 1.35, 1.55, ochre), (-7.8, 17.5, 1.35, 1.6, rust), (-7.7, 17.9, 4.0, 1.5, wall), (-7.7, 10.6, 1.35, 1.57, blue))):
        l, r = kit.Bag(), kit.Bag()
        crate(l, r, (x, y, z), s, a)
        l.make(f'crate{i}', m, .008)
        r.make(f'corner{i}', m, .008)
    b, c = kit.Bag(), kit.Bag()  # the floating case with a bar for the hands, and smaller ones tied on it
    for e in (-.34, .34):
        c.rod((CASE[0] + .62, CASE[1] + e, 1.0), (CASE[0] + .90, CASE[1] + e, 1.0), .016, n=8)
    c.rod((CASE[0] + .9, CASE[1] - .36, 1.0), (CASE[0] + .9, CASE[1] + .36, 1.0), .02, n=8)
    for x, y, z, sx, sy, sz, a in ((0, 0, .98, 1.3, .86, .62, .0), (-.25, .06, 1.42, .62, .56, .24, .12)):
        b.box((CASE[0] + x, CASE[1] + y, z), (sx, sy, sz), (0, 0, a))
        for e in (-.3, .3):
            c.box((CASE[0] + x + e * sx, CASE[1] + y, z), (.04, sy + .014, sz + .014), (0, 0, a))
        c.box((CASE[0] + x, CASE[1] + y - sy / 2 - .012, z + sz * .12), (.13, .02, .03), (0, 0, a))
    b.make('cases', rust, .012, 3)
    c.make('straps', M['steel'], .003)
    for i in range(5):
        kit.hang(f'cable{i}', (-10, 3 + 4.6 * i, 9.6), (10, 1 + 4.6 * i, 10.2), 1.4 + rng.random(), .028, M['frame'], rng, 14)
    # ---- light: the low sun, the sky behind it, one weak work lamp inside
    hall.sun((.16, -1, -.205), 15 * g('key'), (1., .64, .36), .6)
    kit.area('open', (0, DOOR + 1.3, 5), (0, 0, 2), (12, 9), 700 * g('fill'), (1., .72, .50), 150)
    kit.area('inside', (-6, -3, 9.5), (0, 8, 0), (3, 1), 900 * g('back'), (.55, .74, 1.), 120)
    hall.haze((-11.1, -7, -1.3), (11.1, DOOR + .5, 13.2), g('haze', .0021), g=.6)
    return M


SHOTS = {'exu': dict(cam=((-2.1, -3.2, 1.25), (.25, 14, 3.35), 30, 3.2, (0, 8.5, 1.4)),
                     people=[('walk', -1.5, 17.6, 25, 0, dict(jacket=(.10, .06, .03))), ('lead', CASE[0] + 1.24, CASE[1], -90, 0, dict(jacket=(.05, .055, .06))),
                             (*PULL[0], 0, dict(jacket=(.12, .055, .02))), ('slate', 2.9, 11.2, 196, 0, dict(jacket=(.05, .05, .045)))], expo=.0)}
