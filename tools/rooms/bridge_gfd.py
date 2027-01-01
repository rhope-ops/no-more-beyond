"""The bridge of the Golden Federation, a long narrow room under the ridge of the spine. On one side the officers sit upright, each with one black machine arm
that hangs from the ridge. An officer never touches the ship: the hands lie on two small master arms and a board of hexagon keys, and the large arm pulls and
sets the cells of the ship's nerve in the wall across as they say.
The nearest arm carries the only lamp. Dark metal; gold is an edge, never a surface. y: along the room. Metres."""
import numpy as np

import bridge_kit as bk
import hall
import kit
import mat
import stations as st

STEP = 1.70
RIDGE = 3.35
WALL = 1.85  # the wall with the cells: x at its foot


def arm(M, base, elbow, wrist, tool, lamp=False, k=1.):
    """a machine arm: a drum on the rail, an upper and a fore link of box plate with open ribs, a wrist, three fingers. Gold only in the seams of the joints"""
    b, j, s, gd = kit.Bag(), kit.Bag(), kit.Bag(), kit.Bag()
    base, elbow, wrist, tool = (np.asarray(p, float) for p in (base, elbow, wrist, tool))
    side = np.cross(elbow - base, wrist - elbow)
    side = side / np.linalg.norm(side)

    def joint(p, r, w):
        j.lathe(p - side * w / 2, side, [(0, r * .7), (.0, r * .92), (.012, r), (w - .012, r), (w, r * .92), (w, r * .7)], 36)
        for e in (-1, 1):
            gd.lathe(p + side * e * (w / 2 + .001), side * e, [(0, r * .74), (.006, r * .74), (.006, r * .64), (0, r * .64)], 36, lids=False)
            s.lathe(p + side * e * w / 2, side * e, [(0, r * .40), (.022, r * .38), (.026, r * .30), (.026, .001)], 24)
            for i in range(8):
                a = i * np.pi / 4
                u = (elbow - base) / np.linalg.norm(elbow - base)
                v = np.cross(side, u)
                s.lathe(p + side * e * w / 2 + (u * np.cos(a) + v * np.sin(a)) * r * .54, side * e, [(0, .010), (.008, .010), (.010, .006)], 6)

    def link(p, q, w0, w1, t):
        d = (q - p) / np.linalg.norm(q - p)
        n = np.cross(side, d)
        for e in (-1, 1):  # two cheeks
            P = [p + n * w0, p - n * w0, q - n * w1, q + n * w1]
            P = [c + side * e * f * t for f in (1., .72) for c in P]
            b.add(P, [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]])
        L = np.linalg.norm(q - p)
        for f in np.arange(.16, .9, .11):
            c, w = p + d * L * f, w0 + (w1 - w0) * f
            b.rod(c - side * t * .8, c + side * t * .8, w * .34, n=12)
        s.rod(p + n * w0 * 1.25 + d * .12, p + n * w0 * 1.25 + d * L * .52, .024 * k, n=16)  # the ram
        s.rod(p + n * w0 * 1.25 + d * L * .5, p + n * w1 * 1.1 + d * L * .86, .013 * k, n=12)
        for e in (-.35, 0, .35):
            kit.tube('hose', [p - n * w0 * .8 + side * e * t, p - n * (w0 + .05) + d * L * .3 + side * e * t, p - n * (w0 + .035) + d * L * .7 + side * e * t, q - n * w1 * .8 + side * e * t], .008 * k, M['rubber'])
    j.lathe(base + [0, 0, .02], (0, 0, 1), [(0, .13 * k), (.05, .17 * k), (.20, .17 * k), (.24, .21 * k)], 32)
    gd.lathe(base + [0, 0, .155], (0, 0, 1), [(0, .172 * k), (.010, .172 * k)], 32, lids=False)
    joint(base, .145 * k, .23 * k)
    joint(elbow, .115 * k, .20 * k)
    joint(wrist, .072 * k, .13 * k)
    link(base, elbow, .100 * k, .078 * k, .085 * k)
    link(elbow, wrist, .074 * k, .048 * k, .062 * k)
    d = (tool - wrist) / np.linalg.norm(tool - wrist)
    j.lathe(wrist, d, [(0, .045 * k), (.07 * k, .050 * k), (.10 * k, .062 * k), (.13 * k, .055 * k)], 24)
    gd.lathe(wrist + d * .072 * k, d, [(0, .052 * k), (.008, .052 * k)], 24, lids=False)
    u = np.cross(d, side)
    for i in range(3):  # fingers with two joints
        a = i * 2 * np.pi / 3 + .4
        r = side * np.cos(a) + u * np.sin(a)
        p0, p1, p2 = wrist + d * .12 * k + r * .045 * k, wrist + d * .20 * k + r * .085 * k, tool + r * .045 * k
        s.rod(p0, p1, .013 * k, .011 * k, n=10)
        s.rod(p1, p2, .011 * k, .007 * k, n=10)
        j.lathe(p1 - side * .014, side, [(0, .017 * k), (.028, .017 * k)], 14)
    kit.recalc(b.make('arm links', M['arm'], .006))
    j.make('arm joints', M['arm'], .003)
    s.make('arm steel', M['steel'], smooth=True)
    gd.make('arm gold', M['gold'], smooth=True)
    return wrist, d, side


def console(M, q, i, plate, g):
    """the place of one officer: a narrow foot, a board of keys in the order of the wall, a pane with the number of the cell, a small arm for each hand that steers"""
    b, gd = kit.Bag(), kit.Bag()
    out = [(.385, .815), (.375, .842), (.625, .965), (.650, .960), (.700, 1.150), (.728, 1.150), (.735, .93), (.700, .80), (.660, .40), (.720, .06), (.720, .0), (.46, .0), (.46, .05), (.575, .10), (.545, .40), (.560, .74)]
    st.prism(b, q, out, -.075, .075)  # the spine of the foot
    st.prism(b, q, [(.385, .815), (.375, .842), (.625, .965), (.668, .955), (.690, .84), (.600, .800)], -.275, .275)
    for e in (-1, 1):
        st.prism(b, q, [(.372, .812), (.360, .848), (.622, .980), (.655, .985), (.700, 1.165), (.735, 1.165), (.742, .92), (.700, .795), (.600, .785)], e * .275, e * .298)
        gd.rod(q.p(.362, e * .2865, .851), q.p(.622, e * .2865, .982), .0032, n=6)
        gd.rod(q.p(.656, e * .2865, .987), q.p(.700, e * .2865, 1.167), .0032, n=6)
        st.prism(b, q, [(.62, .86), (.62, .93), (.72, .97), (.80, .95), (.80, .88), (.70, .84)], e * .29, e * .375)  # the shoulder that carries the master arm
    b.make('console', plate, .006, 3)
    gd.make('console gold', M['gold'], smooth=True)
    top = st.Plane(q, .375, .836, .625, .959, .27)
    st.hexboard(M, top, 10, 6, .046, .032, 30 + i)
    pn = st.Plane(q, .652, .968, .698, 1.146, .25)
    st.pane(M, pn, .255, .012, .172, 60 + i)
    for h, v in q.hand.items():
        e = -1 if h == 'L' else 1
        if v[0] == 'stick':
            st.master(M, q, v, (.735, e * .335, .935), (.80, e * .30, 1.20))
        elif v[0] == 'bar':
            x, y = st.bar(M, [v], (.070, .070), .014)
            st.rods(M, [(x, q.p(.70, e * .16, .97)), (y, q.p(.72, e * .32, .95))], .008)
        elif v[0] == 'knob':
            st.knob(M, v, top, .022)
    kit.area('answer', pn.at(0, .09, .02), q.p(.05, 0, 1.25), (.5, .16), 6.5 * g('answer'), (1., .72, .38), 150).visible_glossy = False


def build(shot, opt):
    g = lambda k, d=1.: float(opt.get(k, shot.get(k, d)))
    rng = np.random.default_rng(21)
    m = mat.metal
    M = dict(steel=m('steel', (.30, .29, .28), rough=.30, wear=.5, paint=False), frame=m('frame', (.018, .019, .024), rough=.38, wear=.4), pad=mat.leather((.022, .024, .040)), web=m('web', (.05, .045, .035), rough=.9, wear=.1),
             rubber=m('rubber', (.012, .012, .012), rough=.55, wear=.1), screen=mat.screen(power=.6), arm=m('arm', (.020, .021, .025), bare=(.26, .25, .23), rough=.30, wear=.55, dirt=.5), gold=m('gold', (.62, .40, .13), rough=.24, wear=.3, paint=False, dirt=.3), grip=m('grip', (.02, .02, .02)))
    plate = m('plate', (.022, .025, .036), bare=(.20, .19, .18), rough=.40, wear=.5, dirt=.8, scale=.6)
    cell = m('cell', (.030, .030, .034), bare=(.3, .28, .24), rough=.34, wear=.7, dirt=.6)
    y0, y1 = -4.6, 15.
    # ---- the room: a wedge. The left side leans over the officers, the right side carries the cells
    lean = np.arctan2(1.05, RIDGE)
    bk.plates(plate, M['steel'], (-1.62, y0, 0), (0, 1, 0), (np.sin(lean) * 1.0, 0, np.cos(lean)), y1 - y0, 3.4, 13, 3, rng, .05, name='left')
    b, gd = kit.Bag(), kit.Bag()
    for i_, y in enumerate(np.arange(y0, y1, 1.55)):  # frames: thin deep blades that meet in the ridge
        for e, x0, x1 in ((-1, -1.66, -.34), (1, WALL + .30, .40))[:1 + (i_ % 2)]:
            p0, p1 = np.array([x0, y, 0]), np.array([x1, y, RIDGE + .18])
            d = (p1 - p0) / np.linalg.norm(p1 - p0)
            n = np.array([-d[2], 0, d[0]]) * (1 if e > 0 else -1)
            P = [p0, p1, p1 + n * .10, p0 + n * .17]
            q = [np.asarray(c) + [0, s, 0] for s in (-.035, .035) for c in P]
            b.add(q, [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]])
            gd.rod(p0 + n * .173, p1 + n * .103, .0055, n=6)
    for e in (-1, 1):  # the rail of the arms: a deep beam under the ridge
        b.box((e * .16, (y0 + y1) / 2, RIDGE + .04), (.06, y1 - y0, .20))
    b.box((0, (y0 + y1) / 2, RIDGE + .20), (.8, y1 - y0, .10))
    for y in np.arange(y0, y1, .31):
        b.box((0, y, RIDGE + .10), (.30, .05, .08))
    b.box((-2.2, 5, 1.6), (.2, 21, 4.2))
    b.box((WALL + 1.2, 5, 1.6), (.2, 21, 4.2))
    b.box((0, 5, RIDGE + .7), (5, 21, .2))
    b.box((0, y0 - .1, 1.6), (5, .2, 4.4))
    b.box((0, y1 + .1, 1.6), (5, .2, 4.4))
    b.box((0, 5, -.16), (5, 21, .2))
    o = b.make('frames', M['frame'], .006)
    kit.recalc(o)
    gd.make('gold edges', M['gold'])
    b = kit.Bag()
    for y in np.arange(y0, y1, STEP / 2):
        for x, w in ((-1.15, .95), (-.10, 1.12), (1.0, .82)):
            b.box((x, y + STEP / 4, -.03 + rng.normal() * .0015), (w - .012, STEP / 2 - .012, .05))
    b.make('floor', m('floor', (.026, .027, .031), bare=(.22, .21, .19), rough=.26, wear=1., dirt=.8, scale=.6), .004)
    # ---- the wall of cells: flush-seated cylindrical armored nerve-cartridge canisters in a heavy slotted rack, each with locking lugs, a thin gold collar, and a T-bar pull handle
    c, r, h, f, dark = kit.Bag(), kit.Bag(), kit.Bag(), kit.Bag(), kit.Bag()
    out = {tuple(k_) for k_ in shot['out']}
    pitch = .262
    rows = 8
    a_ = np.arctan2(1.0, 3.2)  # the wall leans over too
    up, nr = np.array([-np.sin(a_) * .55, 0, 1]), np.array([-1, 0, -.18])
    up, nr = up / np.linalg.norm(up), nr / np.linalg.norm(nr)
    place = lambda i, j: np.array([WALL, y0 + .3 + i * pitch, .42]) + up * j * pitch
    for i in range(int((y1 - y0 - .4) / pitch)):
        for j in range(rows):
            p = place(i, j)
            if (i, j) in out or rng.random() < .05:
                dark.lathe(p + nr * .010, nr, [(0, .092), (.002, .092)], 16)
                continue
            # cylindrical armored cartridge canister seated cleanly flush (only 1-2 actively unlocked sit slightly proud)
            d = .012 if rng.random() < .08 else 0.
            c.lathe(p - nr * .06, nr, [(0, .106), (.072 + d, .106), (.082 + d, .096), (.092 + d, .092), (.092 + d, .062), (.078 + d, .058), (.078 + d, .001)], 16)
            # thin machined gold collar ring on active/armed canisters
            if rng.random() < .42:
                r.lathe(p + nr * (.028 + d), nr, [(0, .098), (.005, .098), (.005, .088), (0, .088)], 16, lids=False)
            # twin horizontal locking lugs and recessed steel T-bar extraction handle
            for e_ in (-1, 1):
                h.box(p + nr * (.026 + d) + up * e_ * .078, (.014, .036, .014), (0, -.18, 0))
            q = np.array([0., 1., 0.])
            h.rod(p + nr * (.032 + d) - q * .044, p + nr * (.032 + d) + q * .044, .0085, n=10)
            for e_ in (-.036, .036):
                h.rod(p + nr * (.016 + d) + q * e_, p + nr * (.032 + d) + q * e_, .0065, n=8)
    for j in range(rows + 1):
        p = np.array([WALL, (y0 + y1) / 2, .42]) + up * (j - .5) * pitch
        f.box(p + nr * .0, (.09, y1 - y0, .030), (0, 0, 0))
    for i in range(int((y1 - y0 - .4) / pitch) + 1):
        p = np.array([WALL, y0 + .3 + (i - .5) * pitch, .42]) + up * (rows - 1) / 2 * pitch
        f.box(p, (.07, .024, rows * pitch), (0, -.30, 0))
    f.box((WALL + .16, (y0 + y1) / 2, 1.3), (.04, y1 - y0, 3.0), (0, -.17, 0))
    f.box((WALL + .02, (y0 + y1) / 2, .14), (.30, y1 - y0, .28))
    c.make('cells', cell, smooth=True)
    r.make('rings', M['gold'], smooth=True)
    h.make('bars', M['steel'], smooth=True)
    f.make('cell frame', M['frame'], .004)
    dark.make('holes', m('hole', (.003, .003, .003), rough=.8, wear=0))
    # ---- arms, one for each officer; what they hold is a cylindrical canister on its way
    c, r = kit.Bag(), kit.Bag()
    for i, (y, el, wr, to, holds) in enumerate(shot['arms']):
        w, d, side = arm(M, (0, y, RIDGE - .14), el, wr, to, i == 0)
        if holds:
            t = np.asarray(to, float)
            c.lathe(t - d * .02, d, [(0, .062), (.012, .094), (.03, .106), (.42, .106), (.44, .092), (.44, .001)], 16)
            r.lathe(t + d * .06, d, [(0, .108), (.012, .108)], 16, lids=False)
        if i == 0:  # the lamp: a hood on the fore link
            L = np.asarray(shot['lamp_at'], float)
            to_ = np.asarray(shot['lamp_to'], float)
            n = (to_ - L) / np.linalg.norm(to_ - L)
            b = kit.Bag()
            b.lathe(L - n * .10, n, [(0, .03), (.02, .055), (.10, .085), (.13, .09), (.125, .080), (.06, .05)], 32, lids=False)
            b.rod(L - n * .08, (np.asarray(el, float) * .35 + np.asarray(wr, float) * .65), .012, n=10)
            b.make('hood', M['arm'], smooth=True)
            b = kit.Bag()
            b.lathe(L, n, [(0, .055), (.002, .055)], 28)
            b.make('bulb', mat.light('bulb', (1., .86, .62), 40.)).visible_shadow = False
            hall.shaft(L + n * .02, to_, 900 * g('key'), (1., .82, .55), 118, .7, .05)
            o, l = hall.lamp('POINT', 'spill', 46 * g('spill'), (1., .82, .55))
            o.location, l.shadow_soft_size = tuple(L + n * .16), .06
    if c.n:
        c.make('held', cell, smooth=False)
        r.make('held rings', M['gold'], smooth=True)
    for p, x, y, t_, *_ in shot['people']:
        bk.seat(M, x, y, t_, high=.80, wide=.46, lean=6)
    M.update(key=m('key', (.018, .018, .021), bare=(.24, .22, .18), rough=.26, wear=.5, dirt=.3), keylit=mat.light('keylit', (1., .62, .22), 1.5 * g('lines')), pane=m('pane', (.005, .005, .006), rough=.06, wear=0, dirt=.1),
             line=mat.light('line', (1., .66, .28), 2.2 * g('lines')), linehot=mat.light('linehot', (1., .86, .58), 7. * g('lines')))
    for i, (p, x, y, t_, *_) in enumerate(shot['people']):
        console(M, st.Post(p, x, y, t_), i, plate, g)
    for i in range(7):
        kit.tube(f'line{i}', [(-.50 - .07 * i, y, RIDGE - .10 - .20 * i + .015 * np.sin(y * 2 + i)) for y in np.linspace(y0, y1, 30)], rng.choice([.010, .016, .024]), M['rubber'])
    # ---- the far end stays a little lighter, so that the row can be counted
    kit.area('end', (.4, y1 - .3, 2.2), (0, 6, .8), (.5, 1.6), 95 * g('end'), (.55, .66, .95), 120)
    kit.area('ridge', (-.2, 5, RIDGE - .02), (.4, 5, 0), (.06, 16), 160 * g('fill'), (.60, .70, 1.), 160)
    kit.area('row', (.30, 4.2, 2.45), (-.62, 4.2, .95), (.10, 9.5), 34 * g('row'), (1., .84, .62), 95).visible_glossy = False  # a line of light that belongs to the desks
    kit.area('front', (.62, -.45, 2.48), (-.68, .42, 1.15), (.18, .18), 4.2 * g('front'), (1., .82, .58), 55).visible_glossy = False  # high raking key so eye sockets and brow sculpt cleanly
    hall.haze((-2.1, y0, 0), (2.5, y1, RIDGE + .3), g('haze', .009), g=.4)
    return M


Y = lambda i: .35 + i * STEP
SHOTS = {'b-gfd': dict(cam=((-.10, -2.05, 1.86), (.56, 3.0, 1.42), 26, 4.8, (-.5, .9, 1.25)), near='f-twin', headset=('f-hex',), out=[(23, 4), (29, 5), (34, 2), (41, 3)],
                       lamp_at=(.30, 1.05, 2.28), lamp_to=(1.45, 2.3, 1.25),
                       arms=[(Y(0) + 1.35, (-.12, Y(0) + .35, 2.42), (.62, Y(0) + 1.15, 1.70), (.95, Y(0) + 1.42, 1.56), 1), (Y(1) + .75, (.10, Y(1) + .15, 2.35), (1.0, Y(1) + .95, 1.92), (1.30, Y(1) + 1.05, 1.80), 0),
                             (Y(2) + .75, (.35, Y(2) + 1.2, 2.40), (.75, Y(2) + .75, 1.62), (1.05, Y(2) + .70, 1.40), 1), (Y(3) + .7, (.05, Y(3) + .2, 2.4), (.70, Y(3) + .5, 1.75), (1.0, Y(3) + .6, 1.6), 0), (Y(4) + .7, (.3, Y(4) + 1.1, 2.4), (.6, Y(4) + .6, 1.8), (.95, Y(4) + .6, 1.6), 1), (Y(5) + .7, (.1, Y(5) + .2, 2.4), (.6, Y(5) + .6, 1.7), (.95, Y(5) + .6, 1.5), 0)],
                       people=[('f-twin', -.74, Y(0), 116), ('f-hex', -.74, Y(1), 112), ('f-sel', -.74, Y(2), 118), ('f-wide', -.74, Y(3), 113), ('f-hex', -.74, Y(4), 0 + 117, 0, dict(jacket=(.024, .028, .058))), ('f-sel', -.74, Y(5), 114, 0, dict(jacket=(.024, .028, .058), vest=(.020, .022, .040)))], expo=.5)}
