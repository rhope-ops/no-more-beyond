"""The bridge of the Extrasolar Union: an armoured box with sloped walls in the citadel. No robots and no AI: people do each sum. Behind a wall of glass two
ratings write each contact by hand, mirrored, so that the others can read it. In front of them two rows sit shoulder to shoulder at breakers and dials.
The commander stands and holds the bar in the roof. One shaded lamp at the foot of the glass gives the light. y: to the glass. Metres."""
import numpy as np

import bridge_kit as bk
import hall
import kit
import mat
import view

GLASS = dict(y=3.55, x0=-2.05, x1=2.05, z0=.82, z1=2.42)


def desk(M, rng, y, x0, x1, bags):
    """a long bench with a sloped face: dials, breaker levers, plates with names; hands have rubbed its front edge"""
    rim, face, mark, plate, knob, dots = bags
    t = .62
    for x in np.arange(x0, x1 - .01, .5):
        plate.box((x + .25, y + .20, .80), (.492, .40, .030), (t * .45, 0, 0))
        plate.box((x + .25, y + .43, .985), (.492, .030, .30), (-.35, 0, 0))
        plate.box((x + .25, y + .30, .40), (.492, .34, .74))
        n = np.array([0, -np.cos(.35), np.sin(.35)])
        for i in range(3):
            if rng.random() < .85:
                bk.dial(M, (x + .10 + i * .15, y + .410 + .0, .985 + .02 * (i % 2)), n, rng.choice([.040, .052, .060]), rim, face, mark, int(rng.integers(1e6)))
        for i in range(5):
            dots.lathe((x + .08 + i * .08, y + .372, .885), n, [(0, .007), (.010, .006), (.012, .001)], 10)
        a = rng.random()
        if a < .7:
            bk.levers(M, x + .25, y + .20, 180, .825, int(rng.integers(3, 7)), .058, .15, int(rng.integers(1e6)))
        else:
            for i in range(3):
                knob.lathe((x + .1 + i * .14, y + .18, .82), (0, -.25, 1), [(0, .030), (.018, .028), (.022, .016), (.040, .014), (.042, .001)], 20)
    plate.box(((x0 + x1) / 2, y - .005, .775), (x1 - x0, .045, .05))


def build(shot, opt):
    g = lambda k, d=1.: float(opt.get(k, shot.get(k, d)))
    rng = np.random.default_rng(12)
    m = mat.metal
    M = dict(steel=m('steel', (.30, .29, .28), rough=.34, wear=.6, paint=False), frame=m('frame', (.030, .029, .026), rough=.42, wear=.9, dirt=.8), pad=mat.leather((.045, .032, .022)), web=m('web', (.10, .085, .055), rough=.9, wear=.1),
             rubber=m('rubber', (.012, .012, .012), rough=.55, wear=.1), grip=m('grip', (.16, .025, .014), rough=.42, wear=.8), screen=mat.screen(power=.8), brass=m('brass', (.26, .18, .09), rough=.32, wear=.7, paint=False))
    wall = m('wall', (.085, .080, .062), rough=.55, wear=.9, dirt=1.1, scale=.7)
    beam = m('beam', (.055, .050, .040), rough=.5, wear=1., dirt=1., scale=.8)
    paint = m('paint', (.12, .105, .075), rough=.5, wear=1.1, dirt=1., scale=.9)
    # ---- the box: walls lean in, half a metre of plate, a frame each metre
    y0, y1 = -5.2, 5.4
    lo, hi, top = 3.05, 1.95, 2.72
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
            b.box(c, (.20, .09, 2.95), (0, -e * a, 0))
            b.box(c - [e * .11, 0, 0], (.025, .22, 2.95), (0, -e * a, 0))
            b.box((e * (hi - .16), y, top - .16), (.42, .03, .42), (0, np.pi / 4, 0))
        b.box((0, y, top - .10), (2 * hi, .09, .20))
        b.box((0, y, top - .205), (2 * hi, .22, .022))
    b.box((0, y1 + .1, 1.4), (7, .2, 3.4))
    b.box((0, y0 - .1, 1.4), (7, .2, 3.4))
    b.box((0, 0, -.2), (7, 12, .3))
    b.box((0, 0, top + .2), (5, 12, .3))
    b.make('frames', beam, .008)
    b = kit.Bag()  # floor plates with raised bars
    for x in np.arange(-3, 3, .75):
        for y in np.arange(y0, y1, 1.1):
            b.box((x + .375, y + .55, -.035 + rng.normal() * .002), (.742, 1.092, .05))
    b.make('floor', m('floor', (.050, .046, .038), bare=(.24, .22, .18), rough=.36, wear=1.3, dirt=1., scale=.8), .004)
    # ---- the roof: trunks, the bar that everybody has held
    for x, r, mm in ((-1.62, .075, paint), (-1.42, .05, M['brass']), (-1.29, .03, M['steel']), (1.50, .09, wall), (1.28, .035, M['steel']), (1.18, .022, paint)):
        kit.tube('pipe', [(x + .004 * np.sin(y * 3), y, top - .33 + .01 * np.sin(y)) for y in np.linspace(y0, y1, 24)], r, mm)
    bk.bundle('trunk', [(-.62 + .02 * np.sin(y * 2), y, top - .27) for y in np.linspace(y0, y1, 7)], 11, .013, M['rubber'], rng, .022)
    for y in shot['bars']:
        kit.tube('bar', [(x, y, 1.84 + .012 * np.sin(x * 2)) for x in np.linspace(-1.9, 1.9, 12)], .019, M['steel'])
        b = kit.Bag()
        for x in (-1.6, -.55, .55, 1.6):
            b.rod((x, y, 1.84), (x, y, top - .1), .012, n=10)
            b.lathe((x, y, top - .22), (0, 0, 1), [(0, .035), (.02, .035)], 14)
        b.make('bar posts', M['steel'])
    # ---- the glass: a thick sheet in a heavy frame; range rings and a cross are cut in it, the rest is written
    G = GLASS
    w, h = G['x1'] - G['x0'], G['z1'] - G['z0']
    b = kit.Bag()
    for x in (G['x0'] - .06, G['x1'] + .06):
        b.box((x, G['y'], (G['z0'] + G['z1']) / 2), (.12, .16, h + .24))
    for z in (G['z0'] - .06, G['z1'] + .06):
        b.box((0, G['y'], z), (w + .24, .16, .12))
    for x in (-1.9, -.7, .7, 1.9):
        b.box((x, G['y'], .36), (.09, .12, .72))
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
    c = np.array([-.45, 1.56])
    for r in (.30, .60, .90, 1.25, 1.65):
        a = np.linspace(0, 2 * np.pi, 140)
        line(cut, np.stack([c[0] + np.cos(a) * r, c[1] + np.sin(a) * r], 1), .0013)
    for a in np.radians(np.arange(0, 180, 30)):
        d = np.array([np.cos(a), np.sin(a)])
        line(cut, [c + d * s for s in np.linspace(-2.6, 2.6, 160)], .0009)
    taken, pens = [], kit.Bag()
    for p, x, y, *_ in shot['people'][:2]:  # the two who write: a pencil from the fingers to the glass, and under it the number that is just made
        N, ix = (lambda d: (view.tob(d['N']), {b_: i for i, b_ in enumerate(d['bones'])}))(np.load(f'cast/{p}.npz'))
        grip = (N[ix['f13R']] + N[ix['f23R']]) / 2 + [x, y, 0]
        tip = np.array([grip[0] - .012, G['y'] + .005, grip[2] + .016])
        ax = (grip - tip) / np.linalg.norm(grip - tip)
        pens.rod(tip, tip + ax * .014, .0010, .0048, n=10)
        pens.rod(tip + ax * .014, tip + ax * .150, .0048, n=10)
        q = np.array([tip[0], tip[2]])
        for st in bk.hand_text(''.join(rng.choice(list('0123456789'), 2)), q[0] - .105, q[1] - .012, .055, rng):
            line(ink, st, .0024, .004)
        line(ink, [q + [-.020, .030], q + [-.012, .004], q], .0024, .004)
        taken.append(q)
    pens.make('pencils', mat.metal('pencil', (.55, .50, .42), rough=.5, wear=.1, dirt=.1), smooth=True)
    # tracks: old places, a line, the present place, numbers. Each gets a free place: no line and no number runs through a number
    pr = np.random.default_rng(int(g('tracks', 5)))
    boxes = [(q[0] - .13, q[0] + .04, q[1] - .04, q[1] + .07) for q in taken] + [(1.24, 2., .7, 2.5)] + [(x_ - .13, x_ + .13, 1.40, 1.76) for x_ in shot['faces']]  # the table, and the faces behind the glass
    clear = [(-3, 3, 1.88, 1.97), (-.59, -.51, 1.9, 2.6), (.72, 1.36, .7, 1.95)]  # numbers stay off the bar, its hanger and the officer
    ways = []
    hit = lambda pts, b_: any(b_[0] < u[0] < b_[1] and b_[2] < u[1] < b_[3] for u in pts)
    for k_ in range(10):
        for _ in range(4000):
            p = c + np.array([pr.uniform(-1.42, 1.42), pr.uniform(-.24, .74)])
            d = (c - p) * pr.uniform(.08, .16) + pr.normal(size=2) * .07
            pts = [p - d * j + pr.normal(size=2) * .012 for j in range(4)][::-1]
            fine = np.concatenate([np.linspace(a, e_, 12) for a, e_ in zip(pts[:-1], pts[1:])])
            mine = (p[0] - .05, p[0] + .23, p[1] - .09, p[1] + .10)
            text = (p[0] + .035, p[0] + .23, p[1] - .09, p[1] + .10)
            apart = all(mine[1] < b_[0] or b_[1] < mine[0] or mine[3] < b_[2] or b_[3] < mine[2] for b_ in boxes + clear)
            inside = G['x0'] + .06 < fine[:, 0].min() and G['z0'] + .06 < fine[:, 1].min() and fine[:, 1].max() < G['z1'] - .06 and mine[3] < G['z1'] - .04
            if apart and inside and not hit(fine, text) and not any(hit(fine, b_) for b_ in boxes) and not any(hit(w, mine) for w in ways):
                break
        else:
            continue
        boxes.append(mine)
        ways.append(fine)
        line(ink, pts, .0022, .004)
        b_ = hot if k_ in (2, 5) else ink
        for q in pts[:-1]:
            line(ink, [q + [-.013, 0], q + [.013, 0]], .0020, .004)
        s_ = .030
        line(b_, [p + [-s_, -s_], p + [s_, s_]], .0032, .004)
        line(b_, [p + [-s_, s_], p + [s_, -s_]], .0032, .004)
        for st in bk.hand_text(''.join(pr.choice(list('0123456789'), 3)), p[0] + .05, p[1] + .015, .055, pr):
            line(b_, st, .0024, .004)
        for st in bk.hand_text(''.join(pr.choice(list('0123456789'), 2)) + '-' + pr.choice(list('123456789')), p[0] + .05, p[1] - .06, .042, pr):
            line(ink, st, .0019, .004)
    for r in range(9):  # the table at the edge: rows of numbers, some struck out
        z = 2.30 - r * .115
        for q, n in ((1.38, 2), (1.58, 4)):
            for st in bk.hand_text(''.join(rng.choice(list('0123456789'), n)), q, z, .055, rng):
                line(ink, st, .0021, .004)
        if r in (1, 2, 5):
            line(ink, [(1.35, z + .03), (1.84, z + .024)], .0024, .004)
    line(cut, [(1.30, 2.42), (1.30, .82)], .0016)
    amber = (1., .60, .22)
    for bag, name, c_, p_ in ((cut, 'cut', (1., .52, .18), 1.1), (ink, 'ink', (1., .74, .40), 5.), (hot, 'hot', (1., .16, .05), 9.)):
        o = bag.make(name, mat.light(name, c_, p_ * g('ink')))
        o.visible_shadow = False
    # ---- the lamp at the foot of the glass: a tin trough that hides it from the rows
    b = kit.Bag()
    b.box((0, G['y'] - .13, G['z0'] - .02), (3.9, .02, .20), (.25, 0, 0))
    b.box((0, G['y'] - .05, G['z0'] - .13), (3.9, .16, .02))
    b.make('trough', paint, .004)
    kit.area('lamp', (0, G['y'] + .16, G['z0'] - .10), (0, G['y'] + .28, 2.6), (3.6, .07), 170 * g('key'), amber, 170)
    kit.area('lamp front', (0, G['y'] - .06, G['z0'] + .02), (0, G['y'] - 1.6, 2.0), (3.6, .05), 90 * g('front'), amber, 170)
    kit.area('sheet', (0, G['y'] - .03, 1.62), (0, 0, 1.2), (3.9, 1.5), 120 * g('sheet'), amber, 170)  # what the lit smears give to the room
    kit.area('hatch', (1.7, y0 + .3, 2.2), (0, 1.5, .9), (.5, .9), 16 * g('back'), (.62, .72, 1.), 120).visible_glossy = False  # the open hatch behind us
    # ---- the rows
    bags = [kit.Bag() for _ in range(6)]
    for y, x0, x1 in shot['desks']:
        desk(M, rng, y, x0, x1, bags)
    rim, face, mark, plate, knob, dots = bags
    rim.make('rims', M['brass'], smooth=True)
    t = mat.Tree('face')
    face.make('faces', t.end(t.bsdf(Base_Color=(.02, .018, .015), Roughness=.25, Emission_Color=(1., .55, .2), Emission_Strength=.05)))
    mark.make('marks', mat.light('marks', (1., .66, .32), .9))
    plate.make('desk', paint, .006)
    if knob.n:
        knob.make('knobs2', M['rubber'], smooth=True)
    dots.make('dots', M['steel'], smooth=True)
    for p, x, y, t_, *_ in shot['people']:
        if p in ('q-lever', 'q-bent', 'q-order', 'q-slab2', 'q-slab3'):
            bk.seat(M, x, y, t_, high=.78, wide=.44)
    # breakers on the walls, and cases tied down
    for e in (-1, 1):
        for y in np.arange(-2.6, 3.2, 1.15):
            b = kit.Bag()
            b.box((e * 2.45, y + .55, 1.35), (.16, .62, .72), (0, -e * .38, 0))
            b.make('box', paint, .010)
            bk.breakers(M, (e * 2.45, y + .55, 1.35), -e * .38, e, .08, int(y * 10 + 50))
            bk.bundle('drop', [(e * 2.40, y + .4, 1.7), (e * 2.24, y + .4, 2.1), (e * 1.95, y + .42, 2.42)], 3, .011, M['rubber'], rng, .02)
    hall.haze((-3, y0, 0), (3, y1, top), g('haze', .016), g=.35)
    return M


T = 180
SHOTS = {'b-exu': dict(cam=((-.55, -3.1, 1.72), (.12, 3.5, 1.30), 31, 2.8, (0, 1.6, 1.3)), desks=((1.95, -2.1, -.05), (1.95, .45, 2.1), (.10, -2.4, -.30), (.10, .70, 2.6)), bars=(.98,), faces=(-1.16, -.14), headset=('q-lever', 'q-bent', 'q-slab2'),
                       people=[('q-write', -1.20, 4.07, 0, 0, dict(jacket=(.12, .07, .035))), ('q-write2', -.12, 4.105, 0, 0, dict(jacket=(.10, .08, .05))),
                               ('q-lever', -1.62, 1.50, T + 4, 0, dict(jacket=(.12, .06, .025))), ('q-slab2', -.98, 1.50, T - 8, 0, dict(jacket=(.10, .065, .035))), ('q-order', -.36, 1.50, T - 6, 0, dict(jacket=(.11, .06, .03))),
                               ('q-bent', .92, 1.50, T + 6, 0, dict(jacket=(.12, .06, .025))), ('q-lever', 1.56, 1.50, T - 4, 0, dict(jacket=(.09, .06, .04))),
                               ('q-lever', -1.30, -.35, T - 3, 0, dict(jacket=(.10, .06, .03))), ('q-slab3', -.62, -.35, T + 5, 0, dict(jacket=(.12, .06, .025))), ('q-order', 1.62, -.35, T + 8, 0, dict(jacket=(.10, .06, .035))),
                               ('q-bar', .36, .74, T + 34, 0, dict(jacket=(.05, .045, .04)))], expo=.6)}
