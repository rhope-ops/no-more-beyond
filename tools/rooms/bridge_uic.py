"""The bridge of the UIC. A lens in the hull throws the picture of the star on a long pale slab; an enemy is a small shadow that crosses it, and people mark
its way by hand, with plain tools: they trust no thinking machine. White stone and pale shell in shade; the slab gives the light, from below.
The slab is longer in x and leans up to +y. Metres."""
import numpy as np

import bridge_kit as bk
import hall
import kit
import mat
import nmb
import stations as st
from fac_uic import lime

TOP, LEAN = .95, np.radians(9)
L, D = 3.5, 1.9  # half length, depth of the slab


def on(x, d, h=0.):
    """a place on the slab: d from the near edge"""
    return np.array([x, .27 + 0 - 0 + d * np.cos(LEAN) - .27 - h * np.sin(LEAN), TOP + d * np.sin(LEAN) + h * np.cos(LEAN)])


def star(power, spots):
    """the picture of the star: grains, darker to its rim, spots, and small shadows of ships. Reads the UV map in metres"""
    t = mat.Tree('star-picture')
    uv = t.n('TexCoord', 2)
    u, v, _ = t.xyz(uv)
    c = t.n('CombineXYZ', X=t.math('SUBTRACT', u, -.25), Y=t.math('SUBTRACT', v, .98), Z=0.)
    r = t.math('DIVIDE', t.n('VectorMath', 1, {'operation': 'LENGTH'}, i0=c), 1.62)
    disc = t.step(1.004, .994, r)
    limb = t.math('POWER', t.math('MAXIMUM', t.math('SUBTRACT', 1., t.math('MULTIPLY', r, r)), .001), .32)
    grain = t.step(.0, .42, t.cells(uv, 21, 'DISTANCE_TO_EDGE'))
    big = t.noise(uv, 2.2, 5, .6)
    e = t.math('MULTIPLY', limb, t.math('ADD', .16, t.math('ADD', t.math('MULTIPLY', grain, .42), t.math('MULTIPLY', t.math('POWER', big, 1.6), 1.0))))
    shade = 1.
    for x, y, s in spots:
        d = t.n('VectorMath', 1, {'operation': 'LENGTH'}, i0=t.n('VectorMath', 0, {'operation': 'ADD'}, i0=t.scale(uv, (1, 1.25, 1)), i1=t.n('CombineXYZ', X=t.math('ADD', -x, t.math('MULTIPLY', t.math('SUBTRACT', t.noise(uv, 14, 4), .5), s * 1.3)), Y=-y * 1.25, Z=0.)))
        k = t.math('ADD', t.math('MULTIPLY', t.step(s * .45, s * .6, d), .55), t.math('ADD', .04, t.math('MULTIPLY', t.step(s * .9, s * 1.15, d), .41)))
        e, shade = t.math('MULTIPLY', e, k), t.math('MULTIPLY', shade, k)  # the lamp of the lens is the picture: a spot takes its light too
    fil = t.math('MULTIPLY', t.step(.020, .004, t.cells(t.n('VectorMath', 0, {'operation': 'ADD'}, i0=uv, i1=t.scale(t.noise(uv, 1.4, 4, out=1), .7)), 1.2, 'DISTANCE_TO_EDGE')), t.step(.5, .62, t.noise(uv, 1.1, 2)))
    e = t.math('MULTIPLY', e, t.math('SUBTRACT', 1., t.math('MULTIPLY', fil, .55)))
    ink = t.attr('ink')
    e = t.math('MULTIPLY', t.math('MULTIPLY', e, disc), t.math('SUBTRACT', 1., ink))
    col = t.mix(t.step(.45, 1., r), (1., .965, .90), (1., .80, .58))
    s = t.bsdf(Base_Color=t.mix(shade, (.03, .028, .025), (.52, .51, .48)), Roughness=.42, Emission_Color=col, Emission_Strength=t.math('MULTIPLY', e, power))
    return t.end(s)


def build(shot, opt):
    g = lambda k, d=1.: float(opt.get(k, shot.get(k, d)))
    rng = np.random.default_rng(9)
    m = mat.metal
    M = dict(steel=m('steel', (.34, .33, .31), rough=.34, wear=.5, paint=False), frame=m('frame', (.12, .12, .115), rough=.42, wear=.8, dirt=.8), screen=m('board', (.40, .38, .33), rough=.8, wear=0, dirt=.2), rubber=m('rubber', (.03, .03, .03), rough=.55, wear=.1), pad=mat.leather((.20, .18, .15)), web=m('web', (.2, .18, .15), rough=.9), brass=m('brass', (.36, .26, .13), rough=.30, wear=.7, paint=False))
    white, floor, pale = lime('lime', (.60, .59, .56), cracks=0.), lime('floor', (.30, .30, .29), cracks=0.), m('pale', (.42, .41, .385), bare=(.3, .29, .27), rough=.46, wear=.7, dirt=1., scale=.6)
    pale0 = pale
    # ---- the slab and its picture
    P = [on(-L, 0), on(L, 0), on(L, D), on(-L, D)]
    n = 60
    x, d = np.meshgrid(np.linspace(-L, L, 240), np.linspace(0, D, 80), indexing='ij')
    Q = on(0, 0) + x[..., None] * [1, 0, 0] + d[..., None] * (on(0, 1) - on(0, 0))
    o = kit.grid('picture', Q[..., 0], Q[..., 1], Q[..., 2] + .002, star(.85 * g('key'), [(.34, 1.30, .15), (-1.02, .62, .11), (-.84, .74, .06), (.55, .60, .07)]))
    uv = o.data.uv_layers.new(name='UVMap')
    li = np.empty(len(o.data.loops), int)
    o.data.loops.foreach_get('vertex_index', li)
    uv.data.foreach_set('uv', np.stack([x.ravel(), d.ravel()], 1)[li].astype(np.float32).ravel())
    kit.recalc(o)
    b = kit.Bag()
    R = (LEAN, 0, 0)
    b.box(on(0, D / 2, -.075), (2 * L + .10, D + .10, .15), R)
    b.make('slab', white, .022, 4)
    b = kit.Bag()
    for e in (-1, 1):
        for x_ in (-2.6, 0, 2.6):
            b.box((x_, .55 + e * .0, .42), (.34, .9, .80))
        b.box(on(0, -.035 if e < 0 else D + .035, -.02), (2 * L + .16, .045, .09), R)
        b.box(on(e * (L + .035), D / 2, -.02), (.045, D + .1, .09), R)
    b.make('foot', pale, .012, 3)
    # what people laid on it: long rules of brass on two rails, dividers, sheets, weights; the marks of the ways of three ships
    ink, br = kit.Bag(), kit.Bag()
    dirs = on(0, 1) - on(0, 0)
    nrm = np.array([0, -np.sin(LEAN), np.cos(LEAN)])

    def stroke(pts, r=.003):
        for a, c in zip(pts[:-1], pts[1:]):
            a, c = on(*a, .004), on(*c, .004)
            if np.linalg.norm(a - c) > 1e-5 and max(a[1], c[1]) < on(0, D - .03)[1] and min(a[1], c[1]) > .03:
                ink.rod(a, c, r, n=4)
    for (x0, d0), (x1, d1), bend, name in shot['ways']:
        q = np.linspace(0, 1, 9)
        w = np.stack([x0 + (x1 - x0) * q, d0 + (d1 - d0) * q + bend * np.sin(q * np.pi)], 1)
        for a, c in zip(w[:-1], w[1:]):
            stroke([a, a + (c - a) * .7])
        for i, a in enumerate(w[:-1]):
            stroke([a + [-.018, 0], a + [.018, 0]])
            stroke([a + [0, -.018], a + [0, .018]])
            if i % 2 == 0:
                for ln in bk.hand_text(name[i // 2 * 2:i // 2 * 2 + 2], a[0] + .03, a[1] + .03, .055, rng):
                    stroke([tuple(v) for v in ln], .0022)
        # the shadow itself: a small hull
        P_, F_ = bk.warship()
        P_ = np.asarray(P_) * .34
        k = np.arctan2(*(w[-1] - w[-2])[::-1])
        X = np.stack([P_[:, 0] * np.cos(k) - P_[:, 1] * np.sin(k), P_[:, 0] * np.sin(k) + P_[:, 1] * np.cos(k)], 1) + w[-1]
        kit.mesh('shadow', on(0, 0) + X[:, :1] * [1, 0, 0] + X[:, 1:] * dirs + nrm * (.004 + (P_[:, 2:] + .02) * .05), F_, m('shadow', (.001, .001, .001), rough=1., wear=0, dirt=0))
    posts = {p[0]: st.Post(*p[:4]) for p in shot['people']}
    M['shine'] = .10  # the slate is a plain white board: it gives no light, only a little of the slab's
    M['pencil'] = m('pencil', (.060, .042, .026), rough=.5, wear=.1, dirt=.1)
    slab = st.Plane(posts['c-pen'], .27, TOP, .27 + D * np.cos(LEAN), TOP + D * np.sin(LEAN), L)
    for p in ('c-pen', 'c-mark'):  # a mark is just made under each pencil
        h_ = posts[p].hand['R']
        t_ = slab.foot(h_[1] + posts[p].f * .02 - posts[p].r * .01, -nrm)
        st.pencil(M, h_, t_ + nrm * .003, .17, .0048)
    ink.make('ink', m('ink', (.010, .012, .02), rough=.8, wear=0, dirt=0))
    for x_, a in ((-1.05, .06), (1.95, -.04)):
        c = on(x_, D / 2, .022)
        br.box(c, (.055, D * .98, .006), (LEAN, 0, a))
        br.box(on(x_, D - .04, .03), (.16, .06, .03), R)
        br.box(on(x_, .05, .03), (.16, .06, .03), R)
        for i in range(37):
            ink.box(on(x_ + .012, .08 + i * .048, .0262), (.014 if i % 5 else .028, .0016, .0008), (LEAN, 0, a))
    for p, q in ((on(.62, .34, .012), on(.80, .46, .018)), (on(.62, .34, .012), on(.83, .39, .018))):
        br.rod(p, q, .0022, .0045, n=8)
    br.make('rules', M['brass'], .002)
    s = kit.Bag()  # a rail round the slab for the hands and the hooks of the safety lines, when the ship turns hard
    for d_ in (-.10, D + .10):
        s.rod(on(-L, d_, -.10), on(L, d_, -.10), .016, n=12)
        for x_ in np.arange(-L + .1, L, .85):
            s.rod(on(x_, d_, -.10), on(x_, d_ * .0 + (0 if d_ < 0 else D), -.10), .010, n=8)
    s.make('rail', M['steel'], smooth=True)
    for x_, d_ in ((-.72, -.10), (.72, -.10), (2.05, -.10), (.2, D + .10)):  # each has a line from the belt to the rail
        p = on(x_ + .22, d_, -.10)
        y_ = -.42 if d_ < 0 else 2.2
        kit.hang('line', p, (x_ + .10, y_, .99), .16, .006, M['web'])
    b = kit.Bag()
    for x_, d_, a in ((-2.75, .55, .2), (-2.6, .75, -.15), (2.85, .5, .1), (2.70, 1.2, .5)):
        b.box(on(x_, d_, .003 + rng.random() * .003), (.30, .21, .0015), (LEAN, 0, a))
    b.make('sheets', m('sheet', (.55, .53, .47), rough=.8, wear=0, dirt=.2))
    q = posts['c-watch']  # the old man at the back: a little of what the slab throws up
    kit.area('elder light', q.p(.70, -.25, 1.30), q.p(.10, 0, 1.55), (.40, .25), 5. * g('elder'), (1., .93, .82), 110).visible_glossy = False
    h_ = q.hand['R']  # he pushes a mark with a long pointer
    far = slab.foot(h_[1] + q.f * .55 + q.r * .10, -nrm)
    b = kit.Bag()
    d_ = st.unit(h_[1] - far)
    b.rod(far, h_[1] + d_ * .42, .0045, .0085, n=12)
    b.make('pointer', M['pencil'], smooth=True)
    b = kit.Bag()
    b.box(far + nrm * .006, (.10, .012, .012), (LEAN, 0, .3))
    b.make('pointer head', M['brass'], .002)
    q = posts['c-phone']  # the wall telephone beside the door: a box, a cradle, a lamp with a hood
    bx = kit.Bag()
    w_ = q.p(.66, .16, 1.42)
    bx.box(w_, (.16, .24, .36))
    bx.box(w_ - [.09, 0, -.10], (.02, .15, .06))
    bx.make('telephone', pale0, .014, 3)
    st.handset(M, q, 'R', w_ + [-.08, 0, -.17])
    kit.area('phone lamp', w_ + [-.30, 0, .62], w_ + [-.25, .0, -.3], (.16, .10), 5. * g('phone'), (1., .86, .66), 110).visible_glossy = False
    bx = kit.Bag()
    bx.lathe(w_ + [-.30, 0, .64], (0, 0, 1), [(-.02, .12), (.0, .12), (.06, .05), (.09, .03)], 24, lids=False)
    bx.rod(w_ + [-.30, 0, .72], w_ + [.06, 0, .72], .010, n=10)
    bx.make('phone shade', M['frame'], smooth=True)
    # ---- the room: a low shell of pale leaves that lie over each other, worn; the throat of the lens above
    ys = np.linspace(0, 1, 60)
    for k in range(-5, 6):
        for e in (-1, 1):
            s, w = np.meshgrid(np.linspace(0, 1, 70), np.linspace(-.56, .56, 24), indexing='ij')
            a = s * 1.36
            X = k * 1.45 + w * 1.45 * (1 - .10 * s) + .25 * s
            Y = .95 + e * (4.3 * np.cos(a) ** .75 + .10 * w)
            Z = 3.55 * np.sin(a) ** .85 + .06 * w + .02
            o = kit.grid('leaf', X, Y, Z, white)
            t = o.modifiers.new('thick', 'SOLIDIFY')
            t.thickness, t.offset = .09, 0
            q = o.modifiers.new('bevel', 'BEVEL')
            q.width, q.segments, q.limit_method = .025, 2, 'ANGLE'
    b = kit.Bag()
    b.lathe((-.25, .95, 2.86), (0, 0, 1), [(0, .62), (-.05, .70), (.0, .80), (.30, .84), (1.4, .9), (1.4, .60), (.3, .58)], 72, lids=False)
    b.make('throat', pale, smooth=True)
    b = kit.Bag()
    for r, z in ((.60, 2.95), (.57, 3.12), (.585, 3.3)):
        b.lathe((-.25, .95, z), (0, 0, 1), [(0, r), (.02, r + .02), (.04, r), (.04, r - .03), (0, r - .03)], 72, lids=False)
    b.make('lens rings', M['brass'], smooth=True)
    b = kit.Bag()
    for x_ in np.arange(-7, 7, .95):
        for y in np.arange(-4, 6, .95):
            b.box((x_ + .475, y + .475, -.03 + rng.normal() * .0015), (.942, .942, .06))
    b.make('floor', floor, .006)
    b = kit.Bag()
    b.box((0, 1, 5.2), (18, 14, .2))
    b.box((0, 1, -.2), (18, 14, .2))
    for e in (-1, 1):
        b.box((e * 8.6, 1, 2), (.2, 14, 7))
        b.box((0, 1 + e * 5.6, 2), (18, .2, 7))
    b.make('dark', m('dark', (.05, .05, .05)))
    # ---- the end of the room: a pressure wall with ribs and a thick flush door, shut; pipes beside it. This is a ship that takes hits
    x0 = 7.9
    b, c = kit.Bag(), kit.Bag()
    b.box((x0 + .25, 1, 2), (.3, 10, 5))
    for y in np.arange(-3.4, 5.2, .86):
        if abs(y - 1.5) > 1.0:
            b.box((x0 + .02, y, 2), (.16, .07, 4.4))
            b.box((x0 - .07, y, 2), (.03, .20, 4.4))
    for z in (.42, 2.62):
        b.box((x0 + .0, 1, z), (.14, 9, .09))
    for y0_, y1_, z0_, z1_ in ((.80, .92, .22, 2.28), (2.08, 2.20, .22, 2.28), (.80, 2.20, 2.28, 2.42), (.80, 2.20, .02, .22)):
        b.box((x0 - .02, (y0_ + y1_) / 2, (z0_ + z1_) / 2), (.34, y1_ - y0_, z1_ - z0_))
    b.make('bulkhead', pale, .012, 2)
    b = kit.Bag()
    b.box((x0 - .02, 1.5, 1.25), (.20, 1.14, 2.04))
    b.box((x0 - .14, 1.5, 1.25), (.05, .90, 1.78))
    b.make('hatch', pale, .035, 3)
    d = kit.Bag()  # a flush door: a dark seal all round, flat latches over the gap, hinges on the other side, a pull sunk into the leaf
    for y, z, w, h in ((1.5, 2.155, .94, .014), (1.5, .345, .94, .014), (1.037, 1.25, .014, 1.82), (1.963, 1.25, .014, 1.82)):
        d.box((x0 - .166, y, z), (.006, w, h))
    for z in (.62, 1.25, 1.88):
        c.box((x0 - .168, 1.985, z), (.022, .135, .070))
        d.box((x0 - .181, 1.985, z), (.004, .070, .012))
        c.rod((x0 - .165, 1.000, z - .085), (x0 - .165, 1.000, z + .085), .019, n=16)
        c.box((x0 - .164, 1.055, z), (.012, .110, .120))
    d.box((x0 - .166, 1.80, 1.28), (.006, .085, .30))
    c.rod((x0 - .172, 1.80, 1.16), (x0 - .172, 1.80, 1.40), .010, n=14)
    c.box((x0 - .166, 1.50, 1.93), (.008, .26, .055))
    d.make('seal', M['rubber'], .002)
    c.make('latches', M['steel'], .003)
    for i, (y, r_) in enumerate(((-.42, .06), (-.24, .035), (-.12, .035), (2.62, .05), (2.76, .03))):
        kit.tube(f'main{i}', [(x0 - .16, y + .01 * np.sin(z * 2 + i), z) for z in np.linspace(0, 4, 16)], r_, M['frame'] if i % 2 else pale)
    kit.area('hatch light', (5.9, -1.6, 2.9), (x0, 1.5, 1.2), (.5, .3), 5.5 * g('hatch'), (.66, .80, 1.), 70)
    # ---- the beam of the lens: only the haze shows it
    hall.shaft((-.25, .95, 3.0), (-.25, .95, 1.0), 170 * g('beam'), (1., .95, .86), 78, .15, .02)
    kit.area('cold', (-6.5, -1.5, 2.6), (0, 1, 1.2), (1.2, 1.6), 80 * g('fill'), (.62, .77, 1.), 120)
    kit.area('cold2', (7.2, -1.8, 2.7), (2, 1.2, 1.), (1.2, 1.6), 60 * g('fill'), (.62, .77, 1.), 120)
    hall.haze((-7.6, -3.4, 0), (7.6, 5.2, 3.6), g('haze', .012), g=.2)
    return M


SHOTS = {'b-uic': dict(cam=((-3.55, -1.95, 2.02), (.35, 1.0, .98), 27, 2.8, (-.3, .3, 1.2)),
                       ways=[((-1.0, .30), (.32, .86), .08, '03174228'), ((1.75, 1.62), (.95, .78), -.06, '51604419'), ((-.95, 1.52), (.05, 1.45), .10, '22183507')],
                       people=[('c-lead', -.72, -.27, 180), ('c-pen', .72, -.27, 180), ('c-slate', 2.05, -.34, 172), ('c-mark', .20, 2.24, 4), ('c-watch', 1.55, 2.43, 0), ('c-phone', 7.12, .30, 88)], expo=.3)}
