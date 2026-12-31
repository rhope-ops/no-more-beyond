"""The bridge of No More Beyond, deep in the hull: a room so low that a tall person bends. The pilot has both arms in a tilted basin of black liquid metal and
feels the ship through it; two gunners hold the enemies in it. Light comes down one deep shaft as thin as a line. Violet only where the metal is pulled.
y: over the basin. The basin has its own axes: u across, v up the slope. Metres."""
import bpy
import mathutils
import numpy as np

import bridge_kit as bk
import hall
import kit
import mat
import nmb

sm = nmb.sm
TILT = np.radians(24)
LIP = np.array([0, .36, .70])  # the middle of the near edge
WU, WV = 2.35, 2.75  # half width, depth up the slope
U, V, N = np.array([1., 0, 0]), np.array([0, np.cos(TILT), np.sin(TILT)]), np.array([0, -np.sin(TILT), np.cos(TILT)])
# u, v, height, length, turn on the slope, kind
SHIPS = [(-.62, 1.02, .36, 1.35, 28, 'own'), (1.02, 1.62, .24, .95, 196, 'foe'), (-1.02, 2.22, .19, .66, 236, 'foe'), (.18, 2.30, .18, .60, 214, 'foe')]


def put(u, v, h=0.):
    return LIP + np.multiply.outer(u, U) + np.multiply.outer(v, V) + np.multiply.outer(h, N) if np.ndim(u) else LIP + u * U + v * V + h * N


def edge(v):
    """half width of the basin at v: a wide drop, blunt at the pilot, narrow at the far end"""
    t = np.clip(v / WV, 0, 1)
    return WU * np.sqrt(np.clip(1 - (2 * t - .84) ** 2 / 1.42, .02, 1)) * (1 - .10 * t)


def field(u, v):
    p = np.zeros(np.broadcast(u, v).shape)
    for a, b, h, l, t, kind in SHIPS:
        c, s = np.cos(np.radians(t)), np.sin(np.radians(t))
        x, y = (u - a) * c + (v - b) * s, -(u - a) * s + (v - b) * c
        q = np.hypot(np.maximum(0, np.abs(x) - .30 * l) / (.17 * l), y / (.11 * l + .02))
        p = np.maximum(p, np.exp(-q ** 1.3))
    return p


def basin(M, shot, bank):
    n, k = 520, 420
    v, e = np.meshgrid(np.linspace(0, WV, n), np.linspace(-1, 1, k), indexing='ij')
    u = e * (edge(v) - .05)
    f = field(u, v)
    rim = (1 - np.abs(e) ** 14) ** .5 * sm(0, .06, v) * sm(WV, WV - .06, v)
    s = .030
    a, b_ = u / s, (v / s) / (3 ** .5 / 2)
    best, row = np.full(u.shape, 9.), np.floor(b_)
    for r in (row, row + 1):
        off = (r % 2) * .5
        c0 = np.floor(a - off)
        for c in (c0, c0 + 1):
            best = np.minimum(best, np.hypot(a - (c + off), (b_ - r) * (3 ** .5 / 2)))
    ring = sm(.12, .38, f) * sm(.97, .60, f)
    spike = np.maximum(0, 1 - best / .56) ** 1.5 * ring * (.008 + .040 * f)
    h = .012 + .080 * f ** 2.2 + spike
    h = h + .0035 * np.sin(u * 5 + v * 7) + .0022 * np.sin(u * 13 - v * 9)
    for q in shot['arms']:  # the metal climbs the arms that are in it, and rings run out from them
        d = np.hypot(u - q[0], v - q[1])
        h = h + .055 * np.exp(-(d / .075) ** 1.5) + .0055 * np.sin(d * 46) * np.exp(-d * 3.2)
    P = put(u.ravel(), v.ravel(), (h * rim).ravel())
    o = kit.grid('liquid', *(P[:, i].reshape(u.shape) for i in range(3)), M['liquid'])
    at = o.data.attributes.new('pull', 'FLOAT', 'POINT')
    at.data.foreach_set('value', (sm(.10, .55, f) * sm(1., .70, f) * np.exp(-spike / .006) * rim * 1.6).astype(np.float32).ravel())
    # the body of the basin: a thick shell with a lip that hands have worn, on a bent foot with cables in it
    sv = np.linspace(-.0, WV, 90)
    ring_ = np.concatenate([np.stack([edge(sv), sv], 1), np.stack([-edge(sv), sv], 1)[::-1]])
    c = ring_.mean(0)
    L = len(ring_)
    rows = []
    for grow, h_ in ((-.05, -.03), (-.045, .035), (-.02, .052), (.045, .050), (.075, .030), (.080, -.02), (.02, -.16), (-.35, -.34)):
        d = ring_ - c
        r = np.linalg.norm(d, axis=1, keepdims=True)
        q = ring_ + d / r * grow
        rows.append(put(q[:, 0], q[:, 1], np.full(L, h_)))
    X = np.concatenate(rows)
    F = [[a * L + i, a * L + (i + 1) % L, (a + 1) * L + (i + 1) % L, (a + 1) * L + i] for a in range(len(rows) - 1) for i in range(L)] + [[7 * L + i for i in range(L)]]
    o = kit.mesh('basin', X, F, M['shell'], True)
    kit.recalc(o)
    kit.bevel(o, .004)
    b = kit.Bag()
    for x in (-.9, .9):
        b.box((x, 1.75, .45), (.16, .9, .95), (.35, 0, 0))
        b.box((x, 1.65, .02), (.34, 1.5, .05))
    b.make('foot', M['frame'], .012)
    for i, (a, b_, h, l, t, kind) in enumerate(SHIPS):
        own = kind == 'own'
        o, P = bk.game_hull('iridium' if own else 'writ-of-sol', M['cast'] if own else M['foe'], l)  # hulls of the game itself
        q = mathutils.Matrix(np.stack([U, V, N], 1).tolist()) @ mathutils.Euler((0, 0, np.radians(t))).to_matrix() @ mathutils.Euler((np.radians(bank if own else 0), np.radians(-3), 0)).to_matrix()
        o.location, o.rotation_euler = put(a, b_, h), q.to_euler()
        g = kit.Bag()
        rng = np.random.default_rng(i)
        c, s = np.cos(np.radians(t)), np.sin(np.radians(t))
        for z in np.linspace(-.33, .30, 11 if kind == 'own' else 7):
            z += rng.uniform(-.02, .02)
            w = rng.uniform(-.03, .03) * l
            low = P[(np.abs(P[:, 0] - z * l) < .02 * l) & (np.abs(P[:, 1] - w) < .02 * l)][:, 2]  # up to the plate over it, and not through the ship
            if not len(low):
                continue
            top = h + low.min() + .006
            pr = [(e_, (.0028 + .017 * ((1 - e_ / top) ** 5 + .55 * (e_ / top) ** 6)) * (l ** .5)) for e_ in np.linspace(0, top, 14)]
            g.lathe(put(a + z * l * c - w * s, b_ + z * l * s + w * c, .03), N, pr, 14)
        g.make(f'thread{i}', M['liquid'], smooth=True)


def shell(M, rng):
    """the hull inside: flat arches close together, plates of an old and a new kind, a roof one can touch"""
    half = np.array([(3.35, 0.), (3.55, .55), (3.42, 1.35), (2.75, 2.05), (1.6, 2.36), (0, 2.46)])
    path = np.concatenate([half, (half[::-1] * [-1, 1])[1:]])
    q = [path[0]]
    for a, b, c in zip(path[:-2], path[1:-1], path[2:]):
        q += [b + (a - b) * .22, b + (a - b) * .06 + (c - b) * .06, b + (c - b) * .22]
    path = np.array(q + [path[-1]])
    for i, y in enumerate(np.arange(-3.3, 5.6, .86)):
        kit.band(f'arch{i}', path, 0, .17, 1, y - .03, y + .03, M['frame'], .008)
        kit.band(f'arch flange{i}', path, .0, .025, 1, y - .085, y + .085, M['frame'], .006)
    kit.band('hull', path, -.24, -.17, 1, -4.2, 6., M['hull'], None)
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
    at = lambda s: np.array([np.interp(s, L, path[:, 0]), np.interp(s, L, path[:, 1])])
    pb, sb = kit.Bag(), kit.Bag()
    cuts = np.linspace(0, L[-1], 15)
    for y in np.arange(-3.3, 5.2, .86):
        for a, c in zip(cuts[:-1], cuts[1:]):
            p, r = at(a + .02), at(c - .02)
            t = (r - p) / np.linalg.norm(r - p)
            nr = np.array([-t[1], t[0]])
            m = (p + r) / 2 + nr * -.10
            if abs(m[0]) < .8 and m[1] > 2 and y > .6:
                continue
            k = rng.random()
            bag = sb if k < .30 else pb
            ang = np.arctan2(t[1], t[0])
            bag.box((m[0], y + .43, m[1]), (np.linalg.norm(r - p), .80, .035), (0, -ang, 0))
            if k > .72:
                for j in range(9):
                    pb.box((m[0] + nr[0] * .028, y + .10 + j * .083, m[1] + nr[1] * .028), (np.linalg.norm(r - p) * .8, .012, .03), (0, -ang, 0))
    pb.make('panels', M['panel'], .006)
    sb.make('scales', M['sheen'], .010)
    b = kit.Bag()
    for x in np.arange(-3.4, 3.4, .68):
        for y in np.arange(-4, 5.6, .68):
            b.box((x + .34, y + .34, -.03), (.672, .672, .06))
    b.make('floor', M['floor'], .005)
    b = kit.Bag()
    b.box((0, 5.7, 1.2), (7.4, .2, 3))
    b.box((0, -4.1, 1.2), (7.4, .2, 3))
    b.box((0, 1, -.2), (8, 11, .2))
    b.make('ends', M['hull'])
    # the shaft of light: a deep slot between two thick lips
    b = kit.Bag()
    y0 = SLOT[1]
    for e in (-1, 1):
        b.box((0, y0 + e * .20, 2.36), (4.4, .30, .22))
        b.box((0, y0 + e * .075, 2.62), (4.4, .03, .8))
    for x in np.arange(-2.0, 2.1, .5):
        b.box((x, y0, 2.60), (.020, .14, .70))
    b.make('slot', M['frame'], .010)
    for i in range(15):
        x = rng.choice([-1, 1]) * rng.uniform(.9, 2.6)
        z = np.interp(abs(x), half[::-1, 0], half[::-1, 1]) - rng.uniform(.14, .24)
        kit.tube(f'line{i}', [(x + .02 * np.sin(y * 2 + i), y, z + .02 * np.sin(y * 3 + i * 2)) for y in np.linspace(-4, 5.6, 24)], rng.choice([.010, .016, .026]), M['rubber'] if rng.random() < .7 else M['brass'])


SLOT = (0, 1.15)


def build(shot, opt):
    g = lambda k, d=1.: float(opt.get(k, shot.get(k, d)))
    rng = np.random.default_rng(3)
    M = nmb.materials()
    m = mat.metal
    M.update(pad=mat.leather((.020, .018, .020)), web=m('web', (.045, .042, .050), rough=.9, wear=.1), grip=M['rubber'], shell=m('basin', (.020, .020, .023), rough=.26, wear=.8, dirt=.5), liquid=mat.liquid(.05), cast=bk.wet_hull(1.), foe=bk.wet_hull(0.))
    t = mat.Tree('sheen')  # a skin of the outside hull that came in: it shines like dust in space
    w = t.n('NewGeometry', 0)
    n = t.noise(w, 5., 6, .6)
    s = t.bsdf(Base_Color=(.05, .05, .06), Metallic=.9, Roughness=t.math('ADD', .24, t.math('MULTIPLY', t.noise(w, 40, 4), .16)), Thin_Film_Thickness=t.math('ADD', 330., t.math('MULTIPLY', n, 260.)), Thin_Film_IOR=1.7, Normal=t.bump(n, .004, .4))
    M['sheen'] = t.end(s)
    shell(M, rng)
    basin(M, shot, g('bank', -15.))
    for p, x, y, t_, *_ in shot['people']:
        if p[:2] == 'q-' and p not in ('q-bar',):
            bk.seat(M, x, y, t_, high=.74, wide=.46, lean=16 if p == 'q-bowl' else 8)
    # what stands on the floor behind: cases, a coil; cables from the basin to the wall
    for e in (-1, 1):
        bk.bundle('feed', [(e * .9, 2.2, .35), (e * 1.7, 2.9, .06), (e * 2.6, 3.0, .05), (e * 3.2, 3.4, .5)], 9, .018, M['rubber'], rng, .045)
    # ---- light: the line, and what the pulled metal gives
    x, y = SLOT
    kit.area('line', (0, y, 3.0), (0, y + g('lean', .10), 0), (3.9, .05), 2600 * g('key'), (.93, .95, 1.), 60).visible_glossy = False  # its mirror image is the strip below, which keeps its form
    kit.area('line soft', (0, y, 2.34), (0, y - .3, 0), (3.9, .10), 190 * g('fill'), (.80, .88, 1.), 170).visible_glossy = False
    theirs = bpy.data.collections.new('the enemies alone')
    for o in bpy.data.objects:
        if o.name.startswith('writ'):
            theirs.objects.link(o)
    for i, (a, b_, h, l, *_) in enumerate(SHIPS[1:]):  # the enemies stand outside the line: a low hard light rakes over each and touches nothing else, so that the room stays dark
        kit.area(f'foe{i}', put(a - .52, b_ - .42, h + .20), put(a + .06, b_, h), (.34, .07), (12., 22., 22.)[i] * g('foe'), (.75, .84, 1.), 120).light_linking.receiver_collection = theirs
    only = bpy.data.collections.new('the own ship alone')  # what the lit metal under it gives to its keel; the basin itself does not see this light
    for o in bpy.data.objects:
        if o.name.startswith('iridium'):
            only.objects.link(o)
    a, b_, h = SHIPS[0][:3]
    kit.area('keel', put(a + .30, b_ - 1.0, .16), put(a, b_, h - .06), (1.0, .22), 6.5 * g('keel'), (.80, .82, 1.), 110).light_linking.receiver_collection = only
    kit.area('keel edge', put(a - .55, b_ - .62, .10), put(a - .05, b_, h - .20), (.9, .03), 5. * g('keel'), (.86, .80, 1.), 60).light_linking.receiver_collection = only  # a thin low light along the lower edge of the keel
    b = kit.Bag()
    b.box((0, y, 2.338), (3.9, .10, .004))
    t = mat.Tree('sky')  # the strip as the liquid shows it: cross ribs, dust on the glass, darker to its ends
    x_, y_, _ = t.xyz(t.n('NewGeometry', 0))
    e = t.math('MULTIPLY', t.math('ADD', .35, t.math('MULTIPLY', t.noise(t.n('NewGeometry', 0), 5., 5, .6), 1.3)), t.step(2.05, .7, t.math('ABSOLUTE', x_)))
    e = t.math('MULTIPLY', e, t.math('ADD', .25, t.math('MULTIPLY', t.step(.055, .012, t.math('ABSOLUTE', t.math('SUBTRACT', y_, y))), .75)))
    t.put(t.out.inputs[0], t.n('Emission', Color=(.80, .87, 1.), Strength=t.math('MULTIPLY', e, 11. * g('strip'))))
    b.make('sky', t.m).visible_shadow = False
    for a, b_, h, l, t, kind in SHIPS:
        p = put(a, b_, .05)
        v = kit.area('under', p, p + N, (l * .7, l * .20), 3.2 * l * l * g('under'), (.50, .26, 1.), None)
        v.visible_glossy = False
    bk_ = kit.area('back', (-2.9, -2.8, 1.9), (.2, 1.2, .9), (.5, 1.2), 120 * g('back'), (.50, .62, .95), 120)
    s_ = kit.area('side', (3.1, .2, 1.95), (1.6, 1.4, .8), (.12, 1.6), 60 * g('back'), (.60, .70, .95), 130)
    s_.visible_glossy = False
    bk_.visible_glossy = False
    hall.haze((-3.6, -4, 0), (3.6, 5.6, 3.1), g('haze', .011), g=.3)
    return M


SHOTS = {'b-nmb': dict(cam=((-1.05, -2.05, 1.70), (.30, 1.55, 1.0), 24, 2.6, (0, .9, 1.)), arms=[(-.17, .10), (.17, .10), (-1.78, .95), (-1.80, 1.22), (1.72, .60), (1.80, .80)], headset=(),
                       people=[('q-bowl', 0, -.02, 180, 0, dict(jacket=(.040, .038, .048), trousers=(.02, .02, .024))), ('q-lever', -2.38, 1.10, -108, 0, dict(jacket=(.05, .05, .055))), ('q-lever', 2.30, .55, 112, 0, dict(jacket=(.045, .045, .055))),
                               ('q-order', 2.42, 1.72, 88, 0, dict(jacket=(.05, .05, .06)))], expo=.6)}
