"""The reading basin of the UIC. An old white vault with one opening above a round of dark water; the water stands up into a small planet that people
read. White, but in shade: the day comes in at one place only, and the walls carry the marks of age. Metres; the basin is at 0, 0."""
import numpy as np

import hall
import kit
import mat
from head import fbm, noise3

R, HIGH, EYE = 15., 17.5, 2.3  # the vault: radius, height, radius of the opening
POOL = 6.2


def lime(name, base, slab=None, cracks=1.):
    """old white stone: water marks that run down, hair cracks, grey at the floor, thin lichen"""
    t = mat.Tree(name)
    w = t.n('NewGeometry', 0)
    x, y, z = t.xyz(w)
    n1, n2 = t.noise(w, .5, 7, .62), t.noise(w, 5., 7, .65)
    run = t.noise(t.scale(w, (1.5, 1.5, .05)), 1., 8, .72)
    col = t.mix(t.step(.36, .70, n1), [v * .72 for v in base], base)
    col = t.mix(t.math('MULTIPLY', t.step(.50, .74, run), .62), col, (.10, .100, .090))
    col = t.mix(t.math('MULTIPLY', t.step(1.6, .0, t.math('ADD', z, t.math('MULTIPLY', n2, 1.1))), .60), col, (.085, .085, .070))
    crack = t.math('MULTIPLY', cracks, t.math('MULTIPLY', t.step(.0035, .0, t.cells(t.n('VectorMath', 0, {'operation': 'ADD'}, i0=w, i1=t.scale(t.noise(w, .7, 6, .7, out=1), 1.9)), .115, 'DISTANCE_TO_EDGE')), t.step(.44, .52, t.noise(w, .16, 2))))  # few and long: a crack runs over the whole wall
    col = t.mix(crack, col, (.03, .03, .028))
    h = t.math('SUBTRACT', t.math('ADD', t.math('MULTIPLY', n2, .5), t.math('MULTIPLY', t.noise(w, 40, 5), .2)), t.math('MULTIPLY', crack, .9))
    return t.end(t.bsdf(Base_Color=col, Roughness=t.math('ADD', .52, t.math('MULTIPLY', n2, .25)), Normal=t.bump(h, .012, .6)))


def build(shot, opt):
    g = lambda k, d=1.: float(opt.get(k, shot.get(k, d)))
    M = dict(steel=mat.metal('steel', (.30, .29, .28), rough=.34, wear=.5, paint=False), frame=mat.metal('frame', (.10, .10, .10), rough=.4), screen=mat.screen(power=.8))
    white, floor = lime('lime', (.62, .61, .57)), lime('floor', (.33, .325, .30))
    # ---- the vault: thin shells that lie one over the other like the leaves of a bud, turned a little
    N = 9
    for k in range(N):
        a0 = k * 2 * np.pi / N
        u, v = np.meshgrid(np.linspace(-.62, .62, 90), np.linspace(0, 1, 130), indexing='ij')
        th = v * (np.pi / 2 - EYE / R * .92)
        a = a0 + u * (1 - .22 * v) + .95 * v ** 1.4
        r = R * np.cos(th) ** .82 + EYE * v ** 4 + .55 * (u + .62) / 1.24 * (1 - v ** 3)
        P = np.stack([np.cos(a) * r, np.sin(a) * r, HIGH * np.sin(th) ** .92 + .0 * u], -1)
        o = kit.grid(f'leaf{k}', P[..., 0], P[..., 1], P[..., 2], white)
        s = o.modifiers.new('thick', 'SOLIDIFY')
        s.thickness, s.offset = .22, 0
        b = o.modifiers.new('bevel', 'BEVEL')
        b.width, b.segments, b.limit_method = .05, 2, 'ANGLE'
    b = kit.Bag()  # the outer dark, so that light comes only from above
    b.lathe((0, 0, -1), (0, 0, 1), [(0, R + 5), (24, R + 5), (24, R + 4.9), (0, R + 4.9)], 64)
    # ---- the floor: wide steps go down to the water; low round seats are part of the stone
    prof = [(-1.6, R + 2), (.0, R + 2), (.0, 10.6), (-.02, 10.58), (-.26, 10.55), (-.26, 8.6), (-.28, 8.58), (-.52, 8.55), (-.52, POOL + .1), (-.55, POOL), (-1.6, POOL - .1)]
    b = kit.Bag()
    t = np.arange(200) * 2 * np.pi / 200
    P = np.concatenate([np.stack([np.cos(t) * r, np.sin(t) * r, np.full(200, h)], 1) for h, r in prof])
    b.add(P, [[j * 200 + i, j * 200 + (i + 1) % 200, (j + 1) * 200 + (i + 1) % 200, (j + 1) * 200 + i] for j in range(len(prof) - 1) for i in range(200)])
    o = b.make('floor', floor)
    kit.recalc(o)
    b = kit.Bag()
    for a in (.35, 1.25, 2.3, 3.5, 5.35):
        for d in np.linspace(-.16, .16, 9):
            b.box((np.cos(a + d) * 9.55, np.sin(a + d) * 9.55, -.06), (.52, .40, .42), (0, 0, a + d))
    b.make('seats', white, .03, 3)
    # ---- the water: calm, dark; rings run out from the place where it rises
    w = mat.Tree('water')
    gm = w.n('NewGeometry', 0)
    water = w.end(w.bsdf(Base_Color=(.010, .017, .019), Roughness=.03, Specular_IOR_Level=.6, Normal=w.bump(w.noise(gm, 1.5, 3), .010, .5)))
    r, a = np.meshgrid(np.linspace(.001, POOL + .05, 420), np.linspace(0, 2 * np.pi, 361), indexing='ij')
    z = -.78 + .016 * np.sin(r * 9.5) * np.exp(-r * .42) + .95 * np.exp(-(r / .34) ** 1.15)
    kit.grid('water', np.cos(a) * r, np.sin(a) * r, z, water)
    # the planet: one drop with land that stands out of it, and thin water that still falls back
    u, v = np.meshgrid(np.linspace(0, np.pi, 420), np.linspace(0, 2 * np.pi, 840), indexing='ij')
    n = np.stack([np.sin(u) * np.cos(v), np.sin(u) * np.sin(v), np.cos(u)], -1)
    q = n.reshape(-1, 3)
    h = (fbm(q + .4 * np.stack([noise3(q, 1.7, i) for i in range(3)], 1), 1.5, 7, 4) + .05).reshape(u.shape)
    land = np.clip(h, 0, None)
    rad = 1.42 * (1 + .16 * land ** .85 + .004 * np.sin(v * 30) * (h < 0))
    c = np.array([0, 0, 1.95])
    e = mat.Tree('planet-water')
    hh = e.attr('high')
    wet = e.step(.035, .0, hh)
    col = e.mix(wet, e.mix(e.step(.05, .5, hh), (.055, .062, .058), (.33, .33, .31)), (.008, .020, .024))
    pm = e.end(e.bsdf(Base_Color=col, Roughness=e.math('ADD', .04, e.math('MULTIPLY', e.math('SUBTRACT', 1., wet), .34)), Specular_IOR_Level=.6, Coat_Weight=.5, Coat_Roughness=.04))
    o = kit.grid('planet', c[0] + n[..., 0] * rad, c[1] + n[..., 1] * rad, c[2] + n[..., 2] * rad, pm)
    at = o.data.attributes.new('high', 'FLOAT', 'POINT')
    at.data.foreach_set('value', land.astype(np.float32).ravel())
    b = kit.Bag()
    rng = np.random.default_rng(1)
    b.lathe((0, 0, -.35), (0, 0, 1), [(0, .30), (.10, .12), (.26, .045), (.55, .020), (.80, .038), (.98, .20)], 40)
    for i in range(130):
        a, r_ = rng.uniform(0, 6.28), rng.uniform(.1, 1.3) ** 1.2
        s = rng.uniform(.005, .022)
        b.lathe((np.cos(a) * r_, np.sin(a) * r_, rng.uniform(-.7, .55) - .15 * r_), (0, 0, 1), [(-s, .001), (-s * .7, s * .7), (0, s), (s * .7, s * .7), (s * 1.3, .001)], 8)
    b.make('drops', water, smooth=True)
    # ---- the day: from the opening, a little to one side
    hall.sun((-.105, .075, -1), 30 * g('key'), (1., .93, .83), 1.2)
    kit.area('sky', (0, 0, HIGH + 1.2), (0, 0, 0), (EYE * 2.1,), 800 * g('fill'), (.62, .77, 1.), None, 'DISK')
    b = kit.Bag()
    b.lathe((0, 0, HIGH + 2), (0, 0, 1), [(0, 6), (.01, 6)], 64)
    o = b.make('above', mat.light('above', (.70, .84, 1.), 2.2))
    o.visible_shadow = o.visible_diffuse = False
    hall.haze((-R - 1, -R - 1, -1.2), (R + 1, R + 1, HIGH + .6), g('haze', .0058), g=.3)
    return M


PALE = dict(jacket=(.16, .155, .14), trousers=(.09, .088, .08), rub=.05)
SHOTS = {'uic': dict(cam=((-2.4, -13.2, .95), (.35, 0, 5.6), 18.5, 4., (0, -2, 1.7)),
                     people=[('wait', -3.9, -5.6, 148, -.52, PALE), ('slate', 3.3, -6.2, 208, -.52, PALE), ('court', 6.6, 1.2, -98, -.52, dict(jacket=(.05, .055, .06), trousers=(.05, .05, .05))), ('walk', -8.2, 4.5, 60, 0, dict(jacket=(.09, .08, .065))),
                             ('lead', -5.6, 3.9, 120, -.52, PALE)], expo=.4)}
