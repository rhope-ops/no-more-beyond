"""The bridge of the Extrasolar Union: an armoured box with sloped walls in the citadel. No robots and no AI: people do each sum. At the far end two ratings
write each contact by hand on a wall of glass. An aisle runs to it; on both sides each person has another trade and another tool: the chart table with
dividers, the round tube with its hood, the plug board, the wheel, the quadrant of throttles, the switchboard. The commander holds a bar in the roof.
Shaded amber lamps give the light. y: to the glass. Metres."""
import numpy as np

import bridge_kit as bk
import hall
import kit
import mat
import stations as st

GLASS = dict(y=3.55, x0=-2.62, x1=1.72, z0=.98, z1=2.60)


def build(shot, opt):
    g = lambda k, d=1.: float(opt.get(k, shot.get(k, d)))
    rng = np.random.default_rng(12)
    m = mat.metal
    M = dict(steel=m('steel', (.30, .29, .28), rough=.34, wear=.6, paint=False), frame=m('frame', (.030, .029, .026), rough=.42, wear=.9, dirt=.8), pad=mat.leather((.045, .032, .022)), web=m('web', (.10, .085, .055), rough=.9, wear=.1),
             rubber=m('rubber', (.012, .012, .012), rough=.55, wear=.1), grip=m('grip', (.16, .025, .014), rough=.42, wear=.8), screen=mat.screen(power=.8), brass=m('brass', (.26, .18, .09), rough=.32, wear=.7, paint=False),
             mark=mat.light('mark', (1., .66, .32), .9), label=m('label', (.34, .30, .22), rough=.6, wear=.3), lamp=mat.light('lamp', (1., .42, .10), 5.), lampoff=m('lampoff', (.06, .02, .01), rough=.2, wear=.1), cable=m('cable', (.20, .045, .020), rough=.6, wear=.2),
             pencil=m('pencil', (.55, .50, .42), rough=.5, wear=.1, dirt=.1), paper=m('paper', (.62, .55, .42), rough=.9, wear=.0, dirt=.5), inkline=m('inkline', (.10, .09, .08), rough=.9, wear=0), inkred=m('inkred', (.30, .025, .015), rough=.9, wear=0))
    wall = m('wall', (.085, .080, .062), rough=.55, wear=.9, dirt=1.1, scale=.7)
    beam = m('beam', (.055, .050, .040), rough=.5, wear=1., dirt=1., scale=.8)
    paint = M['paint'] = m('paint', (.12, .105, .075), rough=.5, wear=1.1, dirt=1., scale=.9)
    t = mat.Tree('face')
    M['face'] = t.end(t.bsdf(Base_Color=(.02, .018, .015), Roughness=.25, Emission_Color=(1., .55, .2), Emission_Strength=.05))
    # ---- the box: walls lean in, half a metre of plate, a frame each metre
    y0, y1 = -5.6, 5.4
    lo, hi, top = 3.95, 2.85, 2.92
    k = np.array([-(lo - hi), 0, top]) / np.hypot(lo - hi, top)
    for e in (-1, 1):
        u, v = np.array([0, -e, 0]) * -1., np.array([e * k[0], 0, k[2]])
        o = np.array([e * lo, y0 if u[1] > 0 else y1, 0.])
        # the normal has to look in
        if np.cross(u, v)[0] * e > 0:
            u = -u
            o[1] = y1 if u[1] < 0 else y0
        bk.plates(wall, M['steel'], o, u, v, y1 - y0, np.hypot(lo - hi, top), 11, 3, rng, .05, name='side')
        b = kit.Bag()
        b.box((e * (lo + hi) / 2 + e * .35, (y0 + y1) / 2, top / 2), (.3, y1 - y0, 3.4), (0, -e * np.arctan2(lo - hi, top), 0))
        b.make('armour', beam)
    bk.plates(wall, M['steel'], (-hi, y1, top), (0, -1, 0), (1, 0, 0), y1 - y0, 2 * hi, 9, 3, rng, .05, name='roof')
    b = kit.Bag()
    for y in np.arange(y0 + .5, y1, 1.15):
        for e in (-1, 1):
            a = np.arctan2(lo - hi, top)
            c = np.array([e * ((lo + hi) / 2 - .09), y, top / 2])
            b.box(c, (.20, .09, 3.15), (0, -e * a, 0))
            b.box(c - [e * .11, 0, 0], (.025, .22, 3.15), (0, -e * a, 0))
            b.box((e * (hi - .16), y, top - .16), (.42, .03, .42), (0, np.pi / 4, 0))
        b.box((0, y, top - .10), (2 * hi, .09, .20))
        b.box((0, y, top - .205), (2 * hi, .22, .022))
    b.box((0, y1 + .1, 1.4), (9, .2, 3.6))
    b.box((0, y0 - .1, 1.4), (9, .2, 3.6))
    b.box((0, 0, -.2), (9, 12, .3))
    b.box((0, 0, top + .2), (7, 12, .3))
    b.make('frames', beam, .008)
    b = kit.Bag()  # floor plates with raised bars
    for x in np.arange(-4.5, 4.5, .75):
        for y in np.arange(y0, y1, 1.1):
            b.box((x + .375, y + .55, -.035 + rng.normal() * .002), (.742, 1.092, .05))
    b.make('floor', m('floor', (.050, .046, .038), bare=(.24, .22, .18), rough=.36, wear=1.3, dirt=1., scale=.8), .004)
    # ---- the roof: trunks, the bar that everybody has held
    for x, r, mm in ((-2.52, .075, paint), (-2.32, .05, M['brass']), (-2.19, .03, M['steel']), (2.40, .09, wall), (2.18, .035, M['steel']), (2.08, .022, paint)):
        kit.tube('pipe', [(x + .004 * np.sin(y * 3), y, top - .33 + .01 * np.sin(y)) for y in np.linspace(y0, y1, 24)], r, mm)
    bk.bundle('trunk', [(-.62 + .02 * np.sin(y * 2), y, top - .27) for y in np.linspace(y0, y1, 7)], 11, .013, M['rubber'], rng, .022)
    # ---- the glass: a thick sheet in a heavy frame; range rings and a cross are cut in it, the rest is written
    G = GLASS
    w, h = G['x1'] - G['x0'], G['z1'] - G['z0']
    b = kit.Bag()
    for x in (G['x0'] - .06, G['x1'] + .06):
        b.box((x, G['y'], (G['z0'] + G['z1']) / 2), (.12, .16, h + .24))
    for z in (G['z0'] - .06, G['z1'] + .06):
        b.box(((G['x0'] + G['x1']) / 2, G['y'], z), (w + .24, .16, .12))
    for x in np.linspace(G['x0'], G['x1'], 4):
        b.box((x, G['y'], .44), (.09, .12, .88))
    b.make('glass frame', paint, .010)
    b = kit.Bag()
    for z in (G['z0'] - .06, G['z1'] + .06):
        for x in np.arange(G['x0'], G['x1'], .17):
            b.lathe((x, G['y'] - .08, z), (0, -1, 0), [(0, .012), (.008, .012), (.011, .007)], 6)
    b.make('glass bolts', M['steel'])
    t = mat.Tree('glass')
    wpos = t.n('NewGeometry', 0)
    smear = t.math('MULTIPLY', t.step(.46, .74, t.noise(t.scale(t.n('VectorRotate', Vector=wpos, Angle=.5, Axis=(0, 1, 0)), (1, 1, 4)), 3.2, 7, .66)), .16)
    s = t.n('MixShader', i0=t.math('ADD', .02, smear), i1=t.n('BsdfTransparent'), i2=t.bsdf(Base_Color=(.55, .42, .26), Roughness=.5, Transmission_Weight=.3))
    s = t.n('MixShader', i0=t.math('MULTIPLY', t.n('Fresnel', IOR=1.45), .6), i1=s, i2=t.n('BsdfAnisotropic', Roughness=.05))
    t.put(t.out.inputs[0], t.n('AddShader', i0=s, i1=t.n('Emission', Color=(1., .55, .20), Strength=t.math('MULTIPLY', smear, .28 * g('smear')))))
    o = kit.mesh('glass', [(G['x0'], G['y'], G['z0']), (G['x1'], G['y'], G['z0']), (G['x1'], G['y'], G['z1']), (G['x0'], G['y'], G['z1'])], [[0, 1, 2, 3]], t.m)
    o.visible_shadow = False
    cut, ink, hot = kit.Bag(), kit.Bag(), kit.Bag()

    def line(bag, pts, r, dy=.0):
        for a, c in zip(pts[:-1], pts[1:]):
            if np.linalg.norm(np.subtract(a, c)) > 1e-5 and all(G['x0'] < p[0] < G['x1'] and G['z0'] < p[1] < G['z1'] for p in (a, c)):
                bag.rod((a[0], G['y'] + dy, a[1]), (c[0], G['y'] + dy, c[1]), r, n=5)
    c = np.array([-.62, 1.80])
    for r in (.30, .60, .90, 1.25, 1.65):
        a = np.linspace(0, 2 * np.pi, 140)
        line(cut, np.stack([c[0] + np.cos(a) * r, c[1] + np.sin(a) * r], 1), .0013)
    for a in np.radians(np.arange(0, 180, 30)):
        d = np.array([np.cos(a), np.sin(a)])
        line(cut, [c + d * s for s in np.linspace(-2.6, 2.6, 160)], .0009)
    posts = {p: st.Post(p, x, y, t, *(z[:1])) for p, x, y, t, *z in shot['people']}
    taken = []
    for p in ('u-write', 'u-write2'):  # the two who write: a pencil from the fingers to the glass, and beside it the number that is just made
        hand = posts[p].hand['R']
        tip = np.array([hand[1][0] - .012, G['y'] - .003, hand[1][2] + .014])
        st.pencil(M, hand, tip)
        q = np.array([tip[0], tip[2]])
        for line_ in bk.hand_text(''.join(rng.choice(list('0123456789'), 2)), q[0] - .105, q[1] - .012, .055, rng):
            line(ink, line_, .0024, -.004)
        line(ink, [q + [-.020, .030], q + [-.012, .004], q], .0024, -.004)
        taken.append(q)
    # tracks: old places, a line, the present place, numbers. Each gets a free place: no line and no number runs through a number
    pr = np.random.default_rng(int(g('tracks', 5)))
    boxes = [(q[0] - .13, q[0] + .04, q[1] - .04, q[1] + .07) for q in taken] + [(1.00, 2., .7, 2.7)] + [(x_ - w_, x_ + w_, .8, z_) for x_, w_, z_ in shot['heads']]  # the table, and the two who stand before the glass
    clear = []
    ways = []
    hit = lambda pts, b_: any(b_[0] < u[0] < b_[1] and b_[2] < u[1] < b_[3] for u in pts)
    for k_ in range(8):
        for _ in range(4000):
            p = c + np.array([pr.uniform(-1.90, 1.45), pr.uniform(-.68, .68)])
            d = (c - p) * pr.uniform(.08, .15) + pr.normal(size=2) * .06
            pts = [p - d * j + pr.normal(size=2) * .010 for j in range(4)][::-1]
            fine = np.concatenate([np.linspace(a, e_, 12) for a, e_ in zip(pts[:-1], pts[1:])])
            mine = (p[0] - .06, p[0] + .30, p[1] - .07, p[1] + .13)
            text = (p[0] + .055, p[0] + .30, p[1] - .05, p[1] + .13)
            apart = all(mine[1] < b_[0] or b_[1] < mine[0] or mine[3] < b_[2] or b_[3] < mine[2] for b_ in boxes + clear)
            inside = G['x0'] + .08 < fine[:, 0].min() and G['z0'] + .08 < fine[:, 1].min() and fine[:, 1].max() < G['z1'] - .08 and mine[3] < G['z1'] - .06
            if apart and inside and not hit(fine, text) and not any(hit(fine, b_) for b_ in boxes) and not any(hit(w, mine) for w in ways):
                break
        else:
            continue
        boxes.append(mine)
        ways.append(fine)
        line(ink, pts, .0024, .004)
        b_ = hot if k_ in (2, 5) else ink
        for q in pts[:-1]:
            line(ink, [q + [-.013, 0], q + [.013, 0]], .0022, .004)
        s_ = .032
        line(b_, [p + [-s_, -s_], p + [s_, s_]], .0036, .004)
        line(b_, [p + [-s_, s_], p + [s_, -s_]], .0036, .004)
        for ln in bk.hand_text(''.join(pr.choice(list('0123456789'), 3)), p[0] + .070, p[1] + .020, .072, pr, slant=.04):
            line(b_, ln, .0034, .004)
    for r in range(5):  # the table at the edge: crisp upright rows of numbers with a checkmark tick beside cleared rows
        z = 2.40 - r * .235
        for q, n in ((1.08, 2), (1.30, 3)):
            for ln in bk.hand_text(''.join(rng.choice(list('0123456789'), n)), q, z, .074, rng, slant=.03):
                line(ink, ln, .0032, .004)
        if r in (1, 3):
            line(hot, [(1.60, z + .02), (1.63, z + .005), (1.68, z + .055)], .0032, .004)
    line(cut, [(1.02, 2.58), (1.02, 1.0)], .0016)
    amber = (1., .60, .22)
    for bag, name, c_, p_ in ((cut, 'cut', (1., .52, .18), .45), (ink, 'ink', (1., .78, .48), 5.8), (hot, 'hot', (1., .16, .05), 9.5)):
        o = bag.make(name, mat.light(name, c_, p_ * g('ink')))
        o.visible_shadow = False
    # ---- light: a lamp in the foot of the frame, one over the heads of the two who write
    mid, wide = (G['x0'] + G['x1']) / 2, G['x1'] - G['x0']
    kit.area('lamp', (mid, G['y'] + .16, G['z0'] - .10), (mid, G['y'] + .28, 2.6), (wide * .9, .07), 80 * g('key'), amber, 170)
    kit.area('sheet', (mid, G['y'] - .03, 1.85), (mid, 0, 1.25), (wide * .95, 1.45), 110 * g('sheet'), amber, 165)  # what the lit smears give to the room
    for x in (-1.9, .35):
        kit.area('over', (x, 2.35, top - .30), (x - .05, 3.2, 1.5), (.5, .12), 16 * g('over'), (1., .74, .42), 110)
    kit.area('plotter-legs', (-.55, 1.55, 1.35), (-.65, 3.05, .45), (1.2, .35), 22 * g('over'), (1., .78, .50), 100).visible_glossy = False  # keeps both plotters' dark legs and boots solid against the board glow
    kit.area('hatch', (1.7, y0 + .3, 2.4), (0, 1.5, .9), (.7, .9), 12 * g('back'), (.62, .72, 1.), 120).visible_glossy = False  # the open hatch behind us
    b = kit.Bag()  # the ledge before the glass, for the pencils and for the free hand
    lp = posts['u-write'].hand['L'][1]
    b.rod((G['x0'] - .02, lp[1], lp[2]), (G['x1'] + .02, lp[1], lp[2]), .0135, n=18)
    for x in np.linspace(G['x0'] + .02, G['x1'] - .02, 6):
        b.rod((x, lp[1], lp[2]), (x, G['y'] - .07, lp[2] - .03), .008, n=10)
    b.make('ledge', M['steel'], smooth=True)
    st.handset(M, posts['u-write2'], 'L', (posts['u-write2'].o[0] - .42, G['y'] - .10, 1.02))
    crew(M, posts, g, rng, top, paint)
    for p in ('u-scope', 'u-helm', 'u-gun', 'u-phone'):
        q = posts[p]
        bk.seat(M, q.o[0], q.o[1], q.turn, high=.46, wide=.44)
    # breakers on the walls, and cases tied down
    for e in (-1, 1):
        for y in (-2.6, -1.45, -.30, .85, 2.0, 3.1):
            b = kit.Bag()
            x = e * ((lo + hi) / 2 - .05)
            b.box((x, y + .55, 1.45), (.16, .62, .72), (0, -e * .38, 0))
            b.make('box', paint, .010)
            bk.breakers(M, (x, y + .55, 1.45), -e * .38, e, .08, int(y * 10 + 50))
            bk.bundle('drop', [(x + e * .0, y + .4, 1.8), (x - e * .16, y + .4, 2.2), (x - e * .45, y + .42, 2.6)], 3, .011, M['rubber'], rng, .02)
    hall.haze((-4, y0, 0), (4, y1, top), g('haze', .0055), g=.35)
    return M


def glow(q, a, b, power, size=(.5, .03), far=.16, c=(1., .74, .42)):
    """a hooded strip lamp along the top of an instrument face: it lights the face and the hands"""
    p = q.at(a, q.long + .015, .055)
    kit.area('strip', p, q.at(a, b, -.0), size, power, c, 140).visible_glossy = False


def hood(M, q, w):
    """the hood of the strip lamp"""
    b = kit.Bag()
    b.box(q.at(0, q.long + .030, .050), (2 * w, .012, .10), q.rot)
    b.box(q.at(0, q.long + .008, .098), (2 * w, .050, .010), q.rot)
    b.make('hood', M['paint'], .003)


def crew(M, posts, g, rng, top, paint):
    k = g('desk')
    # the round tube: she turns the bearing knob and holds the frame of the hood
    q = posts['u-scope']
    t, p = st.desk(M, q, .44, (.37, .76, .62, .81), (.64, .83, .80, 1.15))
    st.scope(M, p, 0, .19, .125, .05, 3)
    st.knob(M, q.hand['R'], t, .024)
    e = st.bar(M, [q.hand['L']], (.07, .07), .012)
    st.rods(M, [(x, p.foot(x, q.d(1, 0, -.35))) for x in e], .007)
    st.switches(M, t, -.34, .06, .16, 9, 4)
    st.counter(M, t, .30, .20, 5, 2)
    st.dial(M, p, -.33, .10, .046, 7)
    st.counter(M, p, .32, .27, 4, 9)
    st.switches(M, p, .25, .39, .12, 4, 6)
    hood(M, p, .42)
    glow(p, .0, .05, 3.2 * k)
    kit.area('tube glow', p.at(0, .19, .10), q.p(.12, 0, 1.24), (.16, .16), 3.2 * k, (1., .66, .30), 120).visible_glossy = False
    # the plug board: a plug in each hand, one goes in as the other comes out
    q = posts['u-phone']
    t, p = st.desk(M, q, .46, (.36, .76, .55, .80), (.565, .82, .74, 1.24))
    st.patch(M, p, -.36, .36, .10, .37, 19, 8, 9, 3)
    for k_, e in (('R', 1), ('L', -1)):
        h = q.hand[k_][1]
        s = p.foot(h, -p.n)
        b = kit.Bag()
        b.rod(s, h + (h - s) * .25, .0052, n=12)
        b.make('plug', M['grip'], smooth=True)
        kit.tube('plug cable', [h + (h - s) * .2, h + (h - s) * .8 - q.u * .03, h - q.f * .02 - q.u * .16 + q.r * .06 * e, t.at(.26 * e, .10, .01), t.at(.32 * e, .16, .006)], .0042, M['cable'])
    st.switches(M, p, -.36, .36, .042, 16, 8)
    st.paper('log', t, -.05, .09, .21, .15, M['paper'], turn=.08)
    hood(M, p, .44)
    glow(p, 0, .1, 3.6 * k)
    # the wheel: compass, two counters, a row of lamps
    q = posts['u-helm']
    t, p = st.desk(M, q, .36, (.44, .70, .70, .76), (.72, .78, .84, 1.00))
    st.yoke(M, [q.hand['L'], q.hand['R']], t, ring=True)
    st.scope(M, p, 0, .13, .088, 0, 11, power=1.2)
    st.counter(M, p, -.24, .17, 4, 4)
    st.counter(M, p, .24, .17, 4, 5)
    st.switches(M, p, -.29, -.15, .07, 4, 2)
    st.switches(M, p, .15, .29, .07, 4, 3)
    hood(M, p, .34)
    glow(p, 0, .1, 2.6 * k)
    # the quadrant: thrust for four engines, and the clutch switches
    q = posts['u-gun']
    t, p = st.desk(M, q, .46, (.36, .74, .64, .79), (.68, .82, .84, 1.12))
    st.throttles(M, [q.hand['L'], q.hand['R']], t, seed=4)
    for i, (a, c, r) in enumerate(((-.32, .24, .058), (-.17, .24, .058), (.32, .20, .075))):
        st.dial(M, p, a, c, r, 20 + i)
    st.switches(M, p, -.38, .10, .09, 11, 12)
    st.counter(M, p, .02, .26, 6, 8, .024)
    hood(M, p, .44)
    glow(p, 0, .08, 3.4 * k)
    # the switchboard: he throws the breakers of the main bus, each a bar on two arms
    q = posts['u-break']
    b, s, r, cu = kit.Bag(), kit.Bag(), kit.Bag(), kit.Bag()
    f = .665
    st.prism(b, q, [(f, .10), (f, 1.98), (f + .06, 2.04), (f + .30, 2.04), (f + .30, .10)], -.62, .62)
    for e in (-1, 1):
        st.prism(b, q, [(f - .03, .08), (f - .03, 2.0), (f + .03, 2.07), (f + .1, 2.07), (f + .1, .08)], e * .62 - .02, e * .62 + .02)
    P = st.Plane(q, f, .10, f - .0001, 1.98, .6)
    got = {}
    for h in 'LR':
        c = q.local(q.hand[h][1])
        got[h] = c
    cells = [(got['R'][1] + i * .33, got['R'][2]) for i in (-1, 0, 1)] + [(got['L'][1] + i * .33, got['L'][2]) for i in (-1, 0, 1, 2)] + [(got['R'][1] + i * .33, 1.76) for i in (-1, 0, 1)]
    for x, z in cells:
        if abs(x) > .50:
            continue
        mine = next((h for h in 'LR' if np.hypot(x - got[h][1], z - got[h][2]) < .02), None)
        n = -q.f
        if mine:
            c = q.hand[mine][1]
        else:
            c = q.p(f - .085, x, z + rng.choice([-.075, .075]))
        base = q.p(f, x, z - .02 if mine else z)
        r.rod(c - q.r * .075, c + q.r * .075, .0145, n=18)
        for e in (-.062, .062):
            s.rod(base + q.r * e, c + q.r * e, .0065, n=10)
            cu.box(base + q.r * e + n * .012 + q.u * .055, (.016, .020, .050), q.euler())
            cu.box(base + q.r * e + n * .012 - q.u * .055, (.016, .020, .050), q.euler())
        b.box(base + n * .004, (.22, .012, .26), q.euler())
    b.make('switchboard', paint, .008)
    s.make('switch arms', M['steel'], smooth=True)
    r.make('switch bars', M['rubber'], smooth=True)
    cu.make('switch copper', M['brass'], .002)
    st.switches(M, P, -.5, .5, .74, 18, 5, size=1.2)
    kit.area('board', q.p(.22, 0, 2.15), q.p(.66, 0, 1.2), (.7, .05), 9 * k, (1., .74, .42), 150).visible_glossy = False
    # the chart table: paper, a steel ruler, dividers walk along the course; one shaded lamp on an arm
    q = posts['u-chart']
    t = st.Plane(q, .20, .905, 1.02, .925, .62)
    b, s = kit.Bag(), kit.Bag()
    b.box(t.at(0, .41, -.022), (1.24, .84, .040), t.rot)
    b.box(t.at(0, .41, -.075), (1.12, .72, .070), t.rot)
    for e in (-1, 1):
        for y in (.32, .90):
            s.rod(q.p(y, e * .50, 0), q.p(y, e * .50, .86), .022, n=14)
        s.rod(q.p(.32, e * .50, .16), q.p(.90, e * .50, .16), .014, n=12)
    s.rod(q.p(.62, -.50, .16), q.p(.62, .50, .16), .014, n=12)
    for i in range(3):  # drawers for charts
        for e in (-1, 1):
            s.rod(q.p(.235, e * .30 - .05, .80), q.p(.235, e * .30 + .05, .80), .006, n=8)
    b.make('chart table', paint, .008)
    s.make('chart legs', M['steel'], smooth=True)
    st.paper('chart', t, .02, .44, 1.02, .66, M['paper'], .003, .02, .02)
    st.paper('sheet two', t, -.44, .20, .26, .20, M['paper'], .006, -.3, .03)
    L, N = kit.Bag(), kit.Bag()
    cr = np.random.default_rng(8)
    put = lambda a, c, h=.0062: t.at(a, c, h)
    for r_ in (.10, .20, .30, .42):  # range circles round a star, the course, fixes
        z = np.linspace(0, 2 * np.pi, 70)
        for i, j in zip(z[:-1], z[1:]):
            x, y = np.array([.22 + np.cos(i) * r_, .46 + np.sin(i) * r_]), np.array([.22 + np.cos(j) * r_, .46 + np.sin(j) * r_])
            if all(-.46 < v[0] < .50 and .14 < v[1] < .74 for v in (x, y)):
                L.rod(put(*x), put(*y), .0007, n=4)
    for a in np.arange(-.45, .5, .10):
        L.rod(put(a, .14), put(a, .74), .0004, n=4)
    for c in np.arange(.16, .75, .10):
        L.rod(put(-.46, c), put(.50, c), .0004, n=4)
    d0 = t.ab(q.hand['R'][1])
    way = [np.array([-.42, .30]), np.array([-.22, .30]), d0 + [0, .0], np.array([.24, .55]), np.array([.46, .64])]
    for x, y in zip(way[:-1], way[1:]):
        N.rod(put(*x), put(*y), .0014, n=5)
    for x in way:
        z = np.linspace(0, 2 * np.pi, 16)
        for i, j in zip(z[:-1], z[1:]):
            N.rod(put(x[0] + np.cos(i) * .012, x[1] + np.sin(i) * .012), put(x[0] + np.cos(j) * .012, x[1] + np.sin(j) * .012), .0011, n=4)
        for ln in bk.hand_text(''.join(cr.choice(list('0123456789'), 4)), 0, 0, .022, cr):
            for i, j in zip(ln[:-1], ln[1:]):
                if np.linalg.norm(i - j) > 1e-6:
                    N.rod(put(x[0] + .02 + i[0], x[1] + .012 + i[1]), put(x[0] + .02 + j[0], x[1] + .012 + j[1]), .0009, n=4)
    L.make('chart lines', M['inkline'])
    N.make('chart course', M['inkred'])
    st.dividers(M, q.hand['R'], t)
    b = kit.Bag()
    b.box(t.at(-.10, .60, .0075), (.50, .034, .003), (t.rot[0], t.rot[1], t.rot[2] + .28))
    b.make('ruler', M['steel'], .0006)
    foot, head = q.p(.64, -.04, top - .30), q.p(.62, -.02, 2.12)
    st.rods(M, [(foot + q.u * .3, head)], .008)
    b = kit.Bag()
    n = st.unit(q.p(.56, .02, .92) - head)
    b.lathe(head - n * .09, n, [(0, .020), (.03, .030), (.05, .060), (.12, .105), (.13, .108), (.125, .100), (.055, .052)], 32, lids=False)
    b.make('chart lamp', M['paint'], smooth=True)
    o, l = hall.lamp('SPOT', 'chart light', 60 * k, (1., .74, .42))
    o.location = tuple(head + n * .02)
    import mathutils
    o.rotation_euler = mathutils.Vector(n).to_track_quat('-Z', 'Y').to_euler()
    l.shadow_soft_size, l.spot_size, l.spot_blend = .05, np.radians(84), .5
    # the commander: a hand at the post beside the helm, and the hand microphone with its cord
    q = posts['u-boss']
    x = q.hand['R'][1]
    st.rods(M, [(x * [1, 1, 0], x * [1, 1, 0] + [0, 0, top])], .017)
    c, ax = q.hand['L'][1], q.hand['L'][2]
    ax = ax if ax[2] > 0 else -ax
    b = kit.Bag()
    b.lathe(c - ax * .055, ax, [(0, .012), (.006, .018), (.09, .020), (.105, .029), (.135, .031), (.146, .024), (.150, .004)], 24)
    b.make('microphone', M['rubber'], smooth=True)
    st.cord(M, c - ax * .055, q.p(.10, -.55, top - .35), .35)


T = 180
SHOTS = {'b-exu': dict(cam=((-.32, -3.75, 2.06), (-.40, 3.5, 1.42), 25.5, 6.3, (0, 2.1, 1.4)), heads=((-1.92, .30, 1.78), (.28, .36, 1.92)), headset=('u-write', 'u-scope', 'u-helm', 'u-phone'), smear=1.1,
                       people=[('u-write', -2.05, 3.05, T), ('u-write2', .18, 3.045, T), ('u-scope', -1.70, 1.12, 250), ('u-phone', -2.0, 2.55, 246), ('u-helm', -.40, 1.72, 176, 0, dict(jacket=(.022, .028, .018), yoke=(.012, .014, .010))), ('u-gun', 1.38, -.05, 112),
                               ('u-break', 2.22, 1.80, 108), ('u-chart', -2.14, -1.08, 90), ('u-boss', 1.42, 1.02, 236)], expo=.5)}
