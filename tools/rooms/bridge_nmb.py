"""The bridge of No More Beyond, deep in the hull: a room so low that a tall person bends. In the middle lies a tilted basin of black liquid metal. The pilot
and two gunners draw in it: each hand holds a rod that hangs in a ring on the rim, and the metal climbs the rod and carries the ship along. Light comes down one deep shaft as thin as a line. Violet only where the metal is pulled.
y: over the basin. The basin has its own axes: u across, v up the slope. Metres."""
import bpy
import mathutils
import numpy as np

import bridge_kit as bk
import hall
import kit
import mat
import nmb
import stations as st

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
    for q in ends(shot):  # the metal climbs the arms that are in it, and rings run out from them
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


def lift(p):
    """height of a point over the plane of the liquid, and its place there (u, v)"""
    d = np.asarray(p, float) - LIP
    return float(d @ N), (float(d @ U), float(d @ V))


def wand(M, q, hand):
    """a drawing rod: a grip, a ring with two pins on an arm from the rim, the rod down into the metal"""
    c, ax = hand[1], hand[2]
    ax = ax if ax[2] > 0 else -ax
    d = st.unit(-ax + q.f * .35)  # the rod leans in, away from the person
    h, _ = lift(c)
    t = (h - .015) / -(d @ N)
    low = c + d * t
    s, g, b, l = kit.Bag(), kit.Bag(), kit.Bag(), kit.Bag()
    s.rod(c - ax * .05, low, .0085, .0045, n=16)
    g.lathe(c - ax * .070, ax, [(0, .010), (.006, .0150), (.05, .0178), (.09, .0165), (.130, .0185), (.142, .014), (.146, .004)], 24)
    r = c + d * t * .52
    s.lathe(r - d * .010, d, [(0, .030), (0, .024), (.020, .024), (.020, .030)], 28, lids=False)
    b.lathe(r - d * .006, d, [(0, .052), (0, .044), (.012, .044), (.012, .052), (0, .052)], 32, lids=False)
    for e in (-1, 1):
        s.rod(r + q.r * e * .026, r + q.r * e * .046, .004, n=8)
    root = None  # the arm goes back to the rim: the first place under the person's side where the liquid ends
    for k in np.arange(0, .8, .01):
        p = low - q.f * k
        _, (u, v) = lift(p)
        if v < .0 or abs(u) > edge(np.clip(v, .001, WV)) - .01:
            root = p - q.f * .045 + N * .045
            break
    if root is not None:
        kit.tube('arm', [root, root + N * .06, r - q.f * .09 + N * .01, r - q.f * .050], .0095, M['steel'])
        b.lathe(root - N * .012, N, [(0, .034), (.014, .034), (.022, .018)], 24)
    for x in np.linspace(.12, .95, 14):  # what climbs the rod
        l.rod(low - d * .11 * x, low - d * .11 * (x - .07), .0046 + .020 * (1 - x) ** 3, n=12) if x < .9 else None
    s.make('wand', M['steel'], smooth=True)
    g.make('wand grip', M['pale'], smooth=True)
    b.make('wand ring', M['frame'], smooth=True)
    l.make('wand metal', M['liquid'], smooth=True)


def ends(shot):
    """where the rods stand in the liquid (u, v): the metal rises there"""
    out = []
    for p, x, y, t_, z_, *_ in shot['people']:
        q = st.Post(p, x, y, t_, z_)
        for v in q.hand.values():
            if v[0] == 'stick':
                ax = v[2] if v[2][2] > 0 else -v[2]
                d = st.unit(-ax + q.f * .35)
                h, _ = lift(v[1])
                out.append(lift(v[1] + d * (h - .015) / -(d @ N))[1])
    return out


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
    M['pale'] = m('pale', (.085, .082, .10), rough=.34, wear=.5)
    for p, x, y, t_, z_, *_ in shot['people']:
        q = st.Post(p, x, y, t_, z_)
        if p in ('n-draw', 'n-tune'):
            bk.seat(M, x, y, t_, z=z_, high=.50, wide=.46, lean=14 if p == 'n-draw' else 8)
        if z_ > .05:  # a low step under the seat
            b = kit.Bag()
            b.box((*(q.o + q.f * .12)[:2], z_ / 2), (.62, .95, z_), q.euler())
            b.make('step', M['frame'], .012)
        for h, v in q.hand.items():
            if v[0] == 'stick':
                wand(M, q, v)
            elif v[0] == 'flat':  # a plate on a stem from the rim: it trembles as the metal does
                c = v[1] - [0, 0, .006]
                b, s = kit.Bag(), kit.Bag()
                b.lathe(c - q.f * .035, (0, 0, 1), [(-.016, .050), (-.012, .092), (-.003, .096), (0, .090), (.0005, .001)], 40)
                h, (u, v_) = lift(c)
                s.rod(c - q.f * .035 - [0, 0, .014], c - q.f * .075 - N * (h - .045), .013, .018, n=16)
                b.make('wand plate', M['steel'], smooth=True)
                s.make('wand stem', M['frame'], smooth=True)
    # what stands on the floor behind: cases, a coil; cables from the basin to the wall
    for e in (-1, 1):
        bk.bundle('feed', [(e * .9, 2.2, .35), (e * 1.7, 2.9, .06), (e * 2.6, 3.0, .05), (e * 3.2, 3.4, .5)], 9, .018, M['rubber'], rng, .045)
    # ---- light: the line, and what the pulled metal gives
    tools = bpy.data.collections.new('the rods alone')  # polished rods and their rings: a light that only they get, so that each hand shows what it holds
    for o in bpy.data.objects:
        if o.name.startswith(('wand', 'arm')):
            tools.objects.link(o)
    for a in ((-1.6, -.9, 1.5), (1.2, -.6, 1.9), (.6, 2.2, 2.1)):
        kit.area('rods', a, (.9, .7, .95), (.25, .5), 30 * g('rods'), (.86, .88, 1.), 150).light_linking.receiver_collection = tools
    kit.area('gunners', (1.05, .95, 1.95), (2.6, 1.25, 1.2), (.10, .9), 16 * g('gunners'), (.72, .72, 1.), 100).visible_glossy = False
    h_ = [st.Post(*p[:5]) for p in shot['people'] if p[0] == 'n-draw'][0].hand['R'][1]
    kit.area('pilot hand', h_ + [.10, -.62, .42], h_, (.10, .10), 3.5 * g('gunners'), (.80, .84, 1.), 40).visible_glossy = False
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


SHOTS = {'b-nmb': dict(cam=((-1.05, -2.05, 1.70), (.30, 1.55, 1.0), 24, 3.6, (0, .9, 1.)), headset=(),
                       people=[('n-draw', 0, -.02, 180, 0), ('n-tune', 2.50, .86, 262, .15), ('n-stand', 2.66, 1.78, 272, 0)], expo=.6)}
