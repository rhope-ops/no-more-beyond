"""The bridge of the Jovian Systems Navy, sunk into the black hull: one trench as wide as one person. Eight cybernetic sailors sit one behind the other, each at
a desk of black slabs with light in the joints, a lever or a slide for the hand, and a pane that answers. The deck beside them carries the plot of all. Two lids of black plate, two metres thick, close over them before the fight, and
the last light falls through the gap. The captain sits in the line like all others. y: ahead. Metres."""
import bpy
import numpy as np

import bridge_kit as bk
import hall
import kit
import mat
import stations as st

W, STEP = .60, 1.34  # half the width of the trench; from seat to seat
DECK = 1.02


def station(M, q, i, slab, g):
    """one desk across the trench: slabs in steps, keys, a pane that leans back"""
    b = kit.Bag()
    w = W - .025
    st.prism(b, q, [(.315, .770), (.305, .800), (.325, .838), (.565, .858), (.575, .880), (.660, .880), (.690, .800), (.690, .60), (.655, .50), (.655, .0), (.600, .0), (.600, .52), (.560, .700), (.36, .745)], -w, w)
    for e in (-1, 1):  # the cheeks stand a little higher and carry the ends of the pane
        st.prism(b, q, [(.40, .78), (.42, .872), (.56, .885), (.592, .915), (.626, 1.120), (.665, 1.120), (.690, .90), (.690, .72)], e * (w - .10), e * (w - .135))
    b.make('desk', slab, .007, 3)
    top = st.Plane(q, .325, .838, .565, .858, w)
    pn = st.Plane(q, .588, .905, .652, 1.275, w - .14)
    st.pane(M, pn, w - .145, .012, .212, 50 + i)
    kinds = {h: v[0] for h, v in q.hand.items()}
    free = {'L': (-.36, -.03), 'R': (.03, .36)}
    for h, (a0, a1) in free.items():
        e = -1 if h == 'L' else 1
        if kinds[h] in ('keys', 'flat'):
            st.slabkeys(M, top, a0 - (.10 if h == 'L' else 0), a1 + (.10 if h == 'R' else 0), .045, .205, 10, 3, 9 * i + e + 1)
        elif kinds[h] == 'stick':
            a, y = st.lever(M, q.hand[h], top, head='steel', slot=.17, w=.06)
            for d in (-1, 1):  # keys beside the lever
                lo, hi = (a - .235, a - .075) if d < 0 else (a + .075, a + .235)
                lo, hi = max(lo, -.46 if h == 'L' else .02), min(hi, -.02 if h == 'L' else .46)
                if hi - lo > .08:
                    st.slabkeys(M, top, lo, hi, .045, .205, max(2, int((hi - lo) / .042)), 3, 7 * i + d + 1)
    for h, v in q.hand.items():
        if v[0] == 'knob':  # a large turning head with a scale of light round it
            st.knob(M, v, top, .030)
            st.slabkeys(M, top, *((-.46, -.27) if h == 'L' else (.27, .46)), .045, .205, 5, 3, 90 + i)
    if kinds['L'] == kinds['R'] == 'bar':  # a slide on two rails: one move for the whole ship
        x, y = st.bar(M, [q.hand['L'], q.hand['R']], (.10, .10), .014)
        r = kit.Bag()
        for p in (x, y):
            f = q.local(p)
            r.rod(p, q.p(f[0], f[1], .868), .009, n=14)
            r.rod(q.p(.345, f[1], .862), q.p(.560, f[1], .880), .008, n=12)
            r.box(q.p(f[0], f[1], .874), (.040, .060, .022), q.euler())
        r.make('slide', M['steel'], .002)
        st.slabkeys(M, top, -.20, .20, .045, .205, 10, 3, 70 + i)
    kit.area('answer', pn.at(0, .11, .02), q.p(.1, 0, .95), (.7, .18), 6. * g('answer'), (.55, .78, 1.), 150).visible_glossy = False


def plot(M, g):
    """the plot of the whole row, set flush in the deck at their left hand: orbits, tracks, the names as marks"""
    rng = np.random.default_rng(14)
    m, h = kit.Bag(), kit.Bag()
    z = DECK + .0022
    c = np.array([-2.15, 3.1])
    inside = lambda p: -3.35 < p[0] < -.78 and -1.2 < p[1] < 9.4
    seg = lambda bag, p, q, r: bag.box(((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, z), (np.hypot(*(q - p)) + r * .2, r, .0012), (0, 0, np.arctan2(*(q - p)[::-1]))) if inside(p) and inside(q) else None
    for r, w in ((.42, .004), (.95, .004), (1.7, .005), (2.7, .005), (4.1, .006)):
        t = np.linspace(0, 2 * np.pi, 180)
        P = c + np.stack([np.cos(t) * r * .62, np.sin(t) * r], 1)
        for p, q in zip(P[:-1], P[1:]):
            seg(m, p, q, w)
    for y in np.arange(-1.1, 9.4, .5):
        for x in (-3.3, -.83):
            seg(m, np.array([x - .02, y]), np.array([x + .02, y]), .004)
    for i in range(9):  # tracks: a line of dashes, a bright head, marks beside it
        p = np.array([rng.uniform(-3.1, -1.1), rng.uniform(-.7, 7.6)])
        a = rng.uniform(.9, 2.2)
        for _ in range(8):
            d = np.array([np.cos(a), np.sin(a)]) * .11
            seg(m, p, p + d * .7, .0065)
            p, a = p + d, a + rng.normal() * .07
        for e in (-1, 1):
            n = np.array([np.cos(a + e * 2.5), np.sin(a + e * 2.5)]) * .075
            seg(h, p, p + n, .009)
        for r in range(3):
            x = p + [.08, -.02 - r * .034]
            for _ in range(rng.integers(2, 5)):
                d = rng.choice([.014, .028, .042])
                seg(m, x, x + [d, 0], .009)
                x = x + [d + .012, 0]
    m.make('plot', M['plot'])
    h.make('plot hot', M['plothot'])


def build(shot, opt):
    g = lambda k, d=1.: float(opt.get(k, shot.get(k, d)))
    rng = np.random.default_rng(6)
    m = mat.metal
    M = dict(steel=m('steel', (.24, .24, .25), rough=.34, wear=.5, paint=False), frame=m('frame', (.020, .021, .023), rough=.40, wear=.5), pad=mat.leather((.014, .015, .018)), web=m('web', (.030, .034, .040), rough=.9, wear=.1),
             rubber=m('rubber', (.012, .012, .012), rough=.55, wear=.1), screen=mat.screen(power=.5), grip=m('grip', (.02, .02, .02)))
    slab = m('slab', (.022, .024, .027), bare=(.16, .17, .18), rough=.24, wear=.35, dirt=.6, scale=.6)
    deck = m('deck', (.026, .028, .031), bare=(.12, .13, .14), rough=.36, wear=.40, dirt=.25, scale=.5, rub=.22)
    lid = m('lid', (.018, .019, .021), bare=(.15, .16, .17), rough=.34, wear=.3, dirt=.4, scale=.35)
    y0, y1 = -4.6, 13.5
    # ---- the deck on both sides of the trench: very large plates, thin joints, a worn way along the edge
    b, c = kit.Bag(), kit.Bag()
    for e in (-1, 1):
        for y in np.arange(y0, y1, 2 * STEP):
            b.box((e * (W + 1.55), y + STEP, DECK - .20), (3.09, 2 * STEP - .010, .40))
            c.box((e * (W + 3.6), y + STEP, DECK + .30 + .12 * (int(y * 3) % 2)), (.98, 2 * STEP - .02, 1.3))
        for y in np.arange(y0, y1, STEP):  # the wall of the trench: slabs that lie on each other
            for z, h in ((.24, .46), (.61, .26)):
                b.box((e * (W + .11), y + STEP / 2, z), (.20, STEP - .012, h))
        for y in np.arange(y0, y1, STEP / 2):
            for x in (W + .09, W + 2.9):
                c.lathe((e * x, y + .1, DECK), (0, 0, 1), [(0, .016), (.003, .016), (.004, .012), (-.004, .009), (-.004, .001)], 6)
    b.make('deck', deck, .010)
    c.make('blocks', slab, .008)
    b = kit.Bag()
    for y in np.arange(y0, y1, STEP):
        b.box((0, y + STEP / 2, -.03), (2 * W, STEP - .01, .06))
        for x in (-.2, 0, .2):
            b.box((x, y + STEP / 2, .004), (.05, STEP - .2, .012))
    b.make('floor', deck, .004)
    M.update(key=m('key', (.016, .017, .020), bare=(.12, .13, .14), rough=.22, wear=.4, dirt=.3), under=mat.light('under', (.42, .68, 1.), 1.5 * g('lines')), keylit=mat.light('keylit', (.55, .78, 1.), .8 * g('lines')), mark=mat.light('mark', (.6, .82, 1.), 2.4 * g('lines')), pane=m('pane', (.004, .005, .007), rough=.06, wear=0, dirt=.1),
             line=mat.light('line', (.55, .78, 1.), 1.9 * g('lines')), linehot=mat.light('linehot', (.92, .97, 1.), 6. * g('lines')), plot=mat.light('plot', (.45, .70, 1.), .34 * g('lines')), plothot=mat.light('plothot', (.85, .94, 1.), 1.5 * g('lines')))
    for i, (p, x, y, t_, *_) in enumerate(shot['people']):
        station(M, st.Post(p, x, y, t_), i, slab, g)
    plot(M, g)
    # ---- the lids: thick, in steps like a safe, with teeth that grip each other; the gap runs ahead and gets narrow
    z0 = 3.05
    b = kit.Bag()
    for e in (-1, 1):
        for y in np.arange(y0, y1, 2.72):
            gap = shot['gap'] * g('open')
            for j, (d, z, h) in enumerate(((.0, .28, .56), (.22, .80, .46), (.44, 1.32, .56), (.66, 1.95, .68))):
                b.box((e * (gap / 2 + d + 3.0), y + 1.36, z0 + z), (6.0, 2.70, h))
            for t in range(4):
                q = .34 if (t % 2 == 0) == (e > 0) else .10
                b.box((e * (gap / 2 + .0 - q / 2 + .02), y + .34 + t * .68, z0 + .30), (q, .60, .34))
    b.make('lids', lid, .016, 3)
    b = kit.Bag()
    for e in (-1, 1):
        b.box((e * 4.9, 4, 2.1), (.3, 20, 2.6))
        for y in np.arange(y0, y1, 2.72):  # rams that move the lids
            b.rod((e * 4.6, y + 1.36, DECK + .9), (e * 2.6, y + 1.36, z0 + .1), .085, n=20)
            b.rod((e * 3.6, y + 1.36, (DECK + .9 + z0 + .1) / 2), (e * 2.6, y + 1.36, z0 + .1), .055, n=20)
            b.box((e * 4.6, y + 1.36, DECK + .9), (.34, .30, .34))
            b.box((e * 2.6, y + 1.36, z0 - .02), (.40, .24, .08))
    b.box((0, y1 + .1, 2.4), (11, .3, 6))
    b.box((0, y0 - .1, 2.4), (11, .3, 6))
    b.box((0, 4, -.2), (11, 20, .2))
    b.make('hull', lid, .010)
    for p, x, y, t_, *_ in shot['people']:
        bk.seat(M, x, y, t_, high=.66, wide=.44, lean=7)
    M['implant'] = mat.metal('implant', (.30, .31, .33), rough=.24, wear=.3, paint=False)
    # ---- light: far above the gap, cold
    kit.area('gap', (.0, 4.4, z0 + 2.75), (g('slant', -.55), 4.4, 0), (g('w', .9), 18.5), 13000 * g('key'), (.62, .80, 1.), 130)
    b = kit.Bag()
    b.box((0, 4.4, z0 + 3.5), (2.6, 19, .01))
    b.make('above', mat.light('above', (.55, .76, 1.), 5.)).visible_shadow = False
    kit.area('low', (-4.2, -1.5, 2.6), (0, 3., .9), (.12, 3), 130 * g('fill'), (.42, .62, .95), 150)
    hall.haze((-4.7, y0, 0), (4.7, y1, z0 + 2.4), g('haze', .012), g=.3)
    return M


L = lambda i, t=0.: (0, i * STEP, 180 + t)
SHOTS = {'b-jsn': dict(cam=((-1.95, -2.25, 2.66), (.20, 3.0, 1.20), 28, 4., (0, 1.4, 1.1)), gap=1.1, worn='implant', headset=('j-keys', 'j-lever', 'j-touch', 'j-two', 'j-lean'), near='j-keys',
                       people=[('j-keys', *L(0)), ('j-touch', *L(1)), ('j-lever', *L(2)), ('j-lean', *L(3)), ('j-two', *L(4)), ('j-touch', *L(5), 0, dict(jacket=(.050, .058, .072), vest=(.018, .021, .028))),
                               ('j-keys', *L(6), 0, dict(jacket=(.070, .082, .10), yoke=None, rank=None)), ('j-lean', *L(7), 0, dict(jacket=(.020, .024, .032)))], expo=.7)}
