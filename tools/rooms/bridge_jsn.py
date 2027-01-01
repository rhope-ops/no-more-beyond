"""The bridge of the Jovian Systems Navy: a flush-deck monolithic armored combat information vault deep inside the black hull.
No sunken pit and no single-file trench: six cybernetic watchstanders sit at staggered beveled black-slab consoles arranged in two angled wings around a central freestanding monolithic orbital plot table, where the standing commander marks tracks with a stylus while gripping the edge rail. Ahead stands a three-panel black monolithic tactical status wall with crisp geometric fleet plots. Overhead, heavy coffered armor ribs and hydraulic lock beams frame a cold light well above the central plot. y: ahead. Metres."""
import mathutils
import numpy as np

import bridge_kit as bk
import hall
import kit
import mat
import stations as st

HALF_W = 4.15
Y0, Y1 = -3.4, 6.45
CEIL = 3.25


def station(M, q, i, slab, g):
    """one freestanding monolithic console bolted to the flush deck: beveled black slabs, backlit keys, real hand controls, hooded pane"""
    b, s = kit.Bag(), kit.Bag()
    w = .56
    # heavy beveled slab body with recessed foot plinth so knees fit naturally
    st.prism(b, q, [(.315, .770), (.305, .800), (.325, .838), (.565, .858), (.575, .880), (.665, .880), (.705, .800), (.705, .56), (.670, .46), (.670, .02), (.720, .0), (.560, .0), (.575, .48), (.545, .700), (.36, .745)], -w, w)
    # raised armored side cheeks framing the tilted tactical pane
    for e in (-1, 1):
        st.prism(b, q, [(.40, .78), (.42, .872), (.56, .885), (.592, .915), (.626, 1.125), (.672, 1.125), (.705, .90), (.705, .72)], e * (w - .02), e * (w - .065))
        s.rod(q.p(.60, e * (w - .04), .02), q.p(.60, e * (w - .04), .48), .012, n=10)
    # steel foot rail under the desk
    s.rod(q.p(.54, -w + .05, .14), q.p(.54, w - .05, .14), .014, n=12)
    b.make(f'desk{i}', slab, .007, 3)
    s.make(f'desk-steel{i}', M['steel'], smooth=True)
    top = st.Plane(q, .325, .838, .565, .858, w - .04)
    pn = st.Plane(q, .588, .905, .652, 1.275, w - .07)
    st.pane(M, pn, w - .08, .012, .215, 50 + i)
    kinds = {h: v[0] for h, v in q.hand.items()}
    free = {'L': (-.36, -.03), 'R': (.03, .36)}
    for h, (a0, a1) in free.items():
        e = -1 if h == 'L' else 1
        if kinds[h] in ('keys', 'flat'):
            st.slabkeys(M, top, a0 - (.09 if h == 'L' else 0), a1 + (.09 if h == 'R' else 0), .045, .205, 10, 3, 9 * i + e + 1)
        elif kinds[h] == 'stick':
            a, _ = st.lever(M, q.hand[h], top, head='steel', slot=.17, w=.06)
            for d in (-1, 1):
                lo, hi = (a - .235, a - .075) if d < 0 else (a + .075, a + .235)
                lo, hi = max(lo, -.44 if h == 'L' else .02), min(hi, -.02 if h == 'L' else .44)
                if hi - lo > .08:
                    st.slabkeys(M, top, lo, hi, .045, .205, max(2, int((hi - lo) / .042)), 3, 7 * i + d + 1)
    for h, v in q.hand.items():
        if v[0] == 'knob':
            st.knob(M, v, top, .030)
            st.slabkeys(M, top, *((-.44, -.26) if h == 'L' else (.26, .44)), .045, .205, 5, 3, 90 + i)
    if kinds['L'] == kinds['R'] == 'bar':
        x, y = st.bar(M, [q.hand['L'], q.hand['R']], (.10, .10), .014)
        r = kit.Bag()
        for p in (x, y):
            f = q.local(p)
            r.rod(p, q.p(f[0], f[1], .868), .009, n=14)
            r.rod(q.p(.345, f[1], .862), q.p(.560, f[1], .880), .008, n=12)
            r.box(q.p(f[0], f[1], .874), (.040, .060, .022), q.euler())
        r.make(f'slide{i}', M['steel'], .002)
        st.slabkeys(M, top, -.20, .20, .045, .205, 10, 3, 70 + i)
    kit.area(f'answer{i}', pn.at(0, .11, .02), q.p(.1, 0, .95), (.65, .18), 5.5 * g('answer'), (.55, .78, 1.), 150).visible_glossy = False


def plot_table(M, q, slab, g):
    """central freestanding monolithic orbital plotting block, built around the standing commander's hands"""
    b, s, gl = kit.Bag(), kit.Bag(), kit.Bag()
    # table spans ahead from f0=.48 to f1=1.62, half-width W_T=.76, gently sloped toward the commander
    f0, f1 = .47, 1.62
    u0, u1 = .96, 1.12
    wt = .76
    # stepped monolithic armor pedestal on the flush deck
    st.prism(b, q, [(f0 - .02, u0 - .10), (f0 - .01, u0 + .015), (f1, u1 + .015), (f1 + .04, u1 - .08), (f1 + .04, .74), (f1 - .08, .56), (f1 - .08, .08), (f1, .0), (f0 + .02, .0), (f0 + .10, .08), (f0 + .10, .60), (f0 - .02, .78)], -wt, wt)
    # chamfered side armor flanges
    for e in (-1, 1):
        st.prism(b, q, [(f0 - .02, u0 - .03), (f0 - .01, u0 + .035), (f1, u1 + .035), (f1 + .03, u1 - .03)], e * wt, e * (wt + .055))
    b.make('plot-block', slab, .010, 3)

    top = st.Plane(q, f0, u0 + .016, f1, u1 + .016, wt)
    gl.box(top.at(0, top.long / 2, -.004), (2 * wt - .04, top.long - .04, .010), top.rot)
    gl.make('plot-glass', M['pane'], .002)

    # steel grab-rail passing directly through the commander's left hand
    lh = q.hand['L'][1]
    lf = q.local(lh)
    p0, p1 = q.p(lf[0], -wt + .04, lf[2]), q.p(lf[0], wt - .04, lf[2])
    s.rod(p0, p1, .014, n=18)
    for r_ in (-wt + .08, -.28, .28, wt - .08):
        s.rod(q.p(lf[0], r_, lf[2]), q.p(f0, r_, u0 - .03), .010, n=10)
    s.make('plot-rail', M['steel'], smooth=True)

    # stylus in the commander's right hand touching the glowing orbital plot
    rh = q.hand['R']
    tip = top.foot(rh[1] + q.f * .02, -top.n)
    st.pencil(M, rh, tip + top.n * .003, long=.19, r=.0052, name='cmd-stylus', m=M['steel'])

    # crisp geometric orbital plot flush on the monolith table glass
    rng = np.random.default_rng(19)
    m, h = kit.Bag(), kit.Bag()
    put = lambda a, c: top.at(a, c, .003)
    inside = lambda a, c: abs(a) < wt - .06 and .05 < c < top.long - .05
    seg = lambda bag, a0, c0, a1, c1, r: bag.rod(put(a0, c0), put(a1, c1), r, n=5) if inside(a0, c0) and inside(a1, c1) else None
    cx, cy = .06, top.long * .52
    for rx, ry, w in ((.16, .14, .0022), (.32, .27, .0022), (.50, .42, .0026), (.68, .54, .0030)):
        t = np.linspace(0, 2 * np.pi, 96)
        for t0, t1 in zip(t[:-1], t[1:]):
            seg(m, cx + np.cos(t0) * rx, cy + np.sin(t0) * ry, cx + np.cos(t1) * rx, cy + np.sin(t1) * ry, w)
    # geometric crosshairs and range ticks
    seg(m, -wt + .08, cy, wt - .08, cy, .0016)
    seg(m, cx, .06, cx, top.long - .06, .0016)
    for k in np.arange(-.64, .65, .16):
        seg(m, k, .07, k, .10, .002)
        seg(m, k, top.long - .10, k, top.long - .07, .002)
    # fleet tracks + active target marker right under the commander's stylus
    ta, tb = top.ab(tip)
    for e in (-1, 1):
        seg(h, ta - .032, tb + e * .032, ta + .032, tb - e * .032, .0035)
    for i in range(6):
        a = rng.uniform(-.58, .58)
        c = rng.uniform(.16, top.long - .18)
        ang = rng.uniform(.3, 2.7)
        for _ in range(5):
            da, dc = np.cos(ang) * .055, np.sin(ang) * .055
            seg(m, a, c, a + da * .72, c + dc * .72, .0028)
            a, c = a + da, c + dc
            ang += rng.normal() * .10
        for e in (-1, 1):
            seg(h, a, c, a + np.cos(ang + e * 2.5) * .038, c + np.sin(ang + e * 2.5) * .038, .0038)
        for row in range(2):
            x = a + .04
            for _ in range(3):
                d = rng.choice([.012, .022, .032])
                seg(m, x, c - row * .020, x + d, c - row * .020, .0024)
                x += d + .010
    m.make('table-plot', M['plot'])
    h.make('table-plot-hot', M['plothot'])
    kit.area('table-glow', top.at(0, top.long * .45, .04), q.p(.1, 0, 1.55), (1.35, .95), 22. * g('plot'), (.56, .80, 1.), 140).visible_glossy = False


def tactical_wall(M, slab, g):
    """three monumental canted black obsidian tactical status monoliths across the forward bulkhead"""
    y = Y1 - .42
    b, gl, m, h = kit.Bag(), kit.Bag(), kit.Bag(), kit.Bag()
    rng = np.random.default_rng(27)
    specs = [(-2.32, 1.72, -.16), (0.0, 2.48, 0.0), (2.32, 1.72, .16)]
    for idx, (cx, w, yaw) in enumerate(specs):
        c, s_ = np.cos(yaw), np.sin(yaw)
        # canted slightly downward (8 deg) toward the CIC deck
        tilt = np.radians(8)
        r_ax = np.array([c, s_, 0.])
        u_ax = np.array([s_ * np.sin(tilt), -c * np.sin(tilt), np.cos(tilt)])
        n_ax = np.cross(r_ax, u_ax)
        rot = mathutils.Matrix(np.stack([r_ax, u_ax, n_ax], 1).tolist()).to_euler()
        base = np.array([cx, y - abs(cx) * .12, 1.88])
        # heavy monolithic frame slab
        b.box(base - n_ax * .14, (w + .16, 1.96, .26), rot)
        # recessed dark glass face
        gl.box(base - n_ax * .01, (w - .02, 1.78, .02), rot)
        # side armor pilasters
        for e in (-1, 1):
            b.box(base + r_ax * e * (w / 2 + .07) - n_ax * .06, (.14, 2.02, .34), rot)
        # crisp glowing tactical lines (cyan-blue on deep obsidian glass)
        put = lambda a, v: base + r_ax * a + u_ax * v + n_ax * .012
        hw, hh = w / 2 - .08, .80
        for e in (-1, 1):
            m.rod(put(-hw, e * hh), put(hw, e * hh), .0028, n=4)
            m.rod(put(e * hw, -hh), put(e * hw, hh), .0028, n=4)
        # corner registration brackets
        for sx in (-1, 1):
            for sy in (-1, 1):
                h.rod(put(sx * hw, sy * hh), put(sx * (hw - .10), sy * hh), .0042, n=4)
                h.rod(put(sx * hw, sy * hh), put(sx * hw, sy * (hh - .10)), .0042, n=4)
        if idx == 1:
            # center monolith: strategic orbital engagement plot with range ticks & vector tracks
            for rad in (.18, .36, .56, .78, .96):
                t = np.linspace(0, 2 * np.pi, 96)
                for t0, t1 in zip(t[:-1], t[1:]):
                    a0, v0 = np.cos(t0) * rad * 1.12, np.sin(t0) * rad * .74
                    a1, v1 = np.cos(t1) * rad * 1.12, np.sin(t1) * rad * .74
                    if abs(a0) < hw and abs(a1) < hw and abs(v0) < hh and abs(v1) < hh:
                        m.rod(put(a0, v0), put(a1, v1), .0022, n=4)
            m.rod(put(-hw, 0), put(hw, 0), .0018, n=4)
            m.rod(put(0, -hh), put(0, hh), .0018, n=4)
            for k_ in np.arange(-.9, .91, .18):
                m.rod(put(k_, -.025), put(k_, .025), .0018, n=4)
            for _ in range(9):
                a, v = rng.uniform(-.88, .88), rng.uniform(-.58, .58)
                ang = rng.uniform(0, 2 * np.pi)
                for _ in range(6):
                    da, dv = np.cos(ang) * .065, np.sin(ang) * .048
                    if abs(a + da) < hw - .05 and abs(v + dv) < hh - .05:
                        m.rod(put(a, v), put(a + da * .68, v + dv * .68), .0034, n=4)
                        a, v = a + da, v + dv
                for e in (-1, 1):
                    h.rod(put(a, v), put(a + np.cos(ang + e * 2.5) * .045, v + np.sin(ang + e * 2.5) * .045), .0050, n=4)
                # target tag ticks beside track head
                for tr in range(2):
                    if a + .12 < hw:
                        m.rod(put(a + .04, v - tr * .028), put(a + .04 + rng.uniform(.04, .09), v - tr * .028), .0022, n=4)
        else:
            # wing monoliths: structured Naval telemetry bars above a clear reserved sensor bearing fan
            for row in range(7):
                vv = hh - .10 - row * .125
                x = -hw + .08
                for col_i in range(4):
                    ln = rng.uniform(.05, .20)
                    if x + ln < hw - .08:
                        (h if rng.random() < .18 else m).rod(put(x, vv), put(x + ln, vv), .0042 if col_i == 0 else .0024, n=4)
                    x += .34
            m.rod(put(-hw + .06, -.16), put(hw - .06, -.16), .0022, n=4)
            for rad in (.18, .34, .50):
                t = np.linspace(.15, np.pi - .15, 36)
                for t0, t1 in zip(t[:-1], t[1:]):
                    a0, v0 = np.cos(t0) * rad, -hh + .08 + np.sin(t0) * rad * .76
                    a1, v1 = np.cos(t1) * rad, -hh + .08 + np.sin(t1) * rad * .76
                    if abs(a0) < hw and abs(a1) < hw:
                        m.rod(put(a0, v0), put(a1, v1), .0018, n=4)
            for ang in np.linspace(.2, np.pi - .2, 7):
                m.rod(put(0, -hh + .08), put(np.cos(ang) * .50, -hh + .08 + np.sin(ang) * .38), .0020, n=4)
        kit.area(f'wall-glow{idx}', base + n_ax * .12, base + n_ax * 3.0 - [0, 0, .5], (w * .85, 1.5), (16. if idx == 1 else 10.) * g('wall'), (.42, .70, 1.), 130).visible_glossy = False
    b.make('wall-monoliths', slab, .012, 3)
    gl.make('wall-glass', M['pane'], .003)
    m.make('wall-plot', M['line'])
    h.make('wall-plot-hot', M['linehot'])


def build(shot, opt):
    g = lambda k, d=1.: float(opt.get(k, shot.get(k, d)))
    m = mat.metal
    M = dict(steel=m('steel', (.26, .26, .27), rough=.32, wear=.5, paint=False),
             frame=m('frame', (.016, .017, .020), rough=.40, wear=.5),
             pad=mat.leather((.012, .013, .016)),
             web=m('web', (.026, .030, .036), rough=.9, wear=.1),
             rubber=m('rubber', (.010, .010, .011), rough=.55, wear=.1),
             screen=mat.screen(power=.5),
             grip=m('grip', (.018, .018, .020)),
             implant=m('implant', (.34, .35, .38), rough=.22, wear=.3, paint=False))
    slab = m('slab', (.018, .020, .024), bare=(.15, .16, .18), rough=.22, wear=.35, dirt=.55, scale=.6)
    deck = m('deck', (.020, .022, .026), bare=(.12, .13, .14), rough=.34, wear=.45, dirt=.25, scale=.5, rub=.24)
    lid = m('lid', (.016, .017, .020), bare=(.14, .15, .17), rough=.34, wear=.3, dirt=.4, scale=.35)
    M.update(key=m('key', (.014, .015, .018), bare=(.12, .13, .14), rough=.22, wear=.4, dirt=.3),
             under=mat.light('under', (.38, .66, 1.), 1.8 * g('lines')),
             keylit=mat.light('keylit', (.52, .78, 1.), 1.1 * g('lines')),
             mark=mat.light('mark', (.58, .82, 1.), 2.4 * g('lines')),
             pane=m('pane', (.003, .004, .006), rough=.05, wear=0, dirt=.08),
             line=mat.light('line', (.45, .74, 1.), 2.2 * g('lines')),
             linehot=mat.light('linehot', (.88, .96, 1.), 6.8 * g('lines')),
             plot=mat.light('plot', (.42, .72, 1.), 1.6 * g('lines')),
             plothot=mat.light('plothot', (.86, .96, 1.), 5.2 * g('lines')))

    # ---- continuous flush armor deck (NO sunken trench!)
    b, c = kit.Bag(), kit.Bag()
    step = 1.20
    for x in np.arange(-HALF_W, HALF_W, step):
        for y in np.arange(Y0, Y1, step):
            b.box((x + step / 2, y + step / 2, -.03), (step - .012, step - .012, .06))
    # dark flush deck cable-way strips (subtle gunmetal, not bright tape)
    for x in (-2.6, -1.1, 1.1, 2.6):
        c.box((x, (Y0 + Y1) / 2, .002), (.040, Y1 - Y0 - .4, .006))
    b.make('floor', deck, .005)
    c.make('floor-trim', M['frame'], .002)

    # ---- monolithic armored side walls, stepped pilasters, and coffered ceiling
    b, s = kit.Bag(), kit.Bag()
    for e in (-1, 1):
        b.box((e * (HALF_W + .15), (Y0 + Y1) / 2, CEIL / 2), (.30, Y1 - Y0 + .6, CEIL + .6))
        for y in np.arange(Y0 + .5, Y1, 1.65):
            b.box((e * (HALF_W - .14), y, CEIL / 2), (.34, .32, CEIL + .1))
            b.box((e * (HALF_W - .48), y, CEIL - .24), (.46, .30, .46))
            s.rod((e * (HALF_W - .32), y, CEIL - .58), (e * (HALF_W - 1.18), y, CEIL - .10), .055, n=16)
            s.rod((e * (HALF_W - .75), y, CEIL - .34), (e * (HALF_W - 1.18), y, CEIL - .10), .035, n=14)
        b.box((e * (HALF_W - .05), (Y0 + Y1) / 2, 1.05), (.16, Y1 - Y0, .38))
    for y in np.arange(Y0 + .5, Y1, 1.65):
        b.box((0, y, CEIL + .02), (2 * HALF_W, .32, .38))
    for e in (-1, 1):
        b.box((e * 2.65, (Y0 + Y1) / 2, CEIL + .22), (3.1, Y1 - Y0 + .4, .34))
    b.box((0, Y0 + 2.25, CEIL + .22), (2.5, 4.5, .34))
    b.box((0, Y1 - 1.25, CEIL + .22), (2.5, 2.7, .34))
    for e in (-1, 1):
        b.box((e * 1.22, 2.50, CEIL + .85), (.18, 2.95, 1.2))
    b.box((0, 1.02, CEIL + .85), (2.6, .18, 1.2))
    b.box((0, 3.98, CEIL + .85), (2.6, .18, 1.2))
    b.box((0, Y1 + .15, CEIL / 2), (2 * HALF_W + 1.0, .30, CEIL + 1.0))
    b.box((0, Y0 - .15, CEIL / 2), (2 * HALF_W + 1.0, .30, CEIL + 1.0))
    b.box((0, (Y0 + Y1) / 2, -.20), (2 * HALF_W + 1.0, Y1 - Y0 + 1.0, .20))
    b.make('hull', lid, .012, 2)
    s.make('rams', M['steel'], smooth=True)

    # ---- stations and seats for the six seated watchstanders, plus central monolith plot table for standing commander
    for i, (p, x, y, t_, *_) in enumerate(shot['people']):
        q = st.Post(p, x, y, t_)
        if p == 'j-cmd':
            plot_table(M, q, slab, g)
        else:
            station(M, q, i, slab, g)
            bk.seat(M, x, y, t_, high=.66, wide=.44, lean=7)

    tactical_wall(M, slab, g)

    # ---- lighting: crisp architectural cold shaft over the central monolith plot, dark brooding obsidian vault with legible monolithic ribs
    kit.area('well', (-.15, 2.55, CEIL + 1.25), (.02, 2.55, 0.), (1.35, 1.85), 540 * g('key'), (.62, .82, 1.), 74)
    b = kit.Bag()
    b.box((0, 2.50, CEIL + 1.38), (2.2, 2.7, .02))
    b.make('well-panel', mat.light('well-panel', (.55, .78, 1.), 2.2)).visible_shadow = False
    kit.area('aft-left', (-3.2, -2.2, 2.35), (0.4, 2.2, 1.0), (.55, 1.6), 58 * g('fill'), (.46, .68, .96), 135).visible_glossy = False
    kit.area('aft-right', (3.1, -1.8, 2.25), (-0.6, 2.0, 1.0), (.55, 1.6), 46 * g('fill'), (.48, .70, .96), 135).visible_glossy = False
    for x_ in (-1.65, 1.55):
        kit.area(f'wing-light-{x_:.1f}', (x_, 1.25, CEIL - .25), (x_ * .85, 1.10, .85), (.30, 1.6), 28 * g('wing'), (.66, .84, 1.), 85).visible_glossy = False
    hall.haze((-HALF_W, Y0, 0), (HALF_W, Y1, CEIL + 1.3), g('haze', .0030), g=.35)
    return M


SHOTS = {'b-jsn': dict(
    cam=((0.82, -1.72, 2.04), (-0.16, 2.72, 1.16), 26, 4.5, (-0.20, 1.75, 1.25)),
    worn='implant',
    headset=('j-cmd', 'j-keys', 'j-lever', 'j-touch', 'j-two', 'j-lean'),
    near='j-cmd',
    people=[
        ('j-cmd', -0.44, 1.52, 152),
        ('j-touch', -1.96, 0.72, 146),
        ('j-two', 1.68, 0.62, 214),
        ('j-keys', -2.14, 2.58, 156),
        ('j-lever', 1.98, 2.52, 204),
        ('j-lean', -1.76, 4.25, 166),
        ('j-touch', 1.38, 4.35, 188, 0, dict(jacket=(.075, .088, .108), vest=None, yoke=(.022, .026, .034))),
    ],
    expo=.30,
)}
