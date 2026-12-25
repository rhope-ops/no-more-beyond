"""The root of the nerves in a ship of Perdition's Reach. The pilot is the ship, so nobody is here: a wet throat of ribs, skin between them
that glows from outside, and the nerves that run together into one knot. No torn bodies, no blood. y: down the throat. Metres."""
import bpy
import numpy as np

import hall
import kit
import mat
from head import fbm, noise3

LONG = 34.


def axis(y):
    """the middle of the throat: it bends like a gut"""
    y = np.asarray(y, float)
    return np.stack([1.5 * np.sin(y * .115 + .2), y, 2.9 + .8 * np.sin(y * .16 + 1.) + .02 * y], -1)


def radius(y, a):
    """distance from the middle to the skin. a: 0 is the floor side"""
    r = 3.0 + .5 * np.sin(y * .33) + 1.3 * np.exp(-((y - 19) / 4.2) ** 2)
    return r * (1 + .10 * np.cos(2 * a) + .05 * np.sin(3 * a + y * .2))


def flesh(name, c, rough, glow=0., wet=.8, deep=.012, size=1., veins=1.):
    """living material: thin skin with vessels, a wet film, light that comes through"""
    t = mat.Tree(name)
    w = t.n('NewGeometry', 0)
    big, mid = t.noise(w, .9 * size, 6, .6), t.noise(w, 7 * size, 6, .62)
    bend = t.n('VectorMath', 0, {'operation': 'ADD'}, i0=w, i1=t.scale(t.noise(w, 1.3 * size, 4, out=1), 1.1))
    v1 = t.step(.055, .0, t.cells(bend, 1.15 * size, 'DISTANCE_TO_EDGE'))
    v2 = t.step(.040, .0, t.cells(bend, 3.7 * size, 'DISTANCE_TO_EDGE'))
    vein = t.math('MAXIMUM', v1, t.math('MULTIPLY', v2, .6))
    col = t.mix(t.step(.35, .7, big), [v * .5 for v in c], [min(1, v * 1.5) for v in c])
    col = t.mix(t.math('MULTIPLY', vein, .75 * veins), col, (.030, .006, .012))
    h = t.math('ADD', t.math('MULTIPLY', mid, 1.), t.math('ADD', t.math('MULTIPLY', vein, 1.3 * veins), t.math('MULTIPLY', t.noise(w, 46 * size, 4), .22)))
    nrm = t.bump(h, deep, .9)
    r = t.math('ADD', rough, t.math('MULTIPLY', t.math('SUBTRACT', mid, .5), .5))
    s = t.bsdf(Base_Color=col, Roughness=t.math('MAXIMUM', r, .08), Subsurface_Weight=.6, Subsurface_Radius=(1., .25, .12), Subsurface_Scale=.05, Normal=nrm, Coat_Weight=wet, Coat_Roughness=.07, Coat_Normal=nrm)
    if glow:
        s = t.n('MixShader', i0=glow, i1=s, i2=t.n('BsdfTranslucent', Color=t.mix(t.math('MULTIPLY', vein, .9), t.mix(big, (.40, .15, .085), (.80, .44, .27)), (.05, .006, .004)), Normal=nrm))
    return t.end(s)


def sweep(name, path, r, m, n=18, rough=.0, seed=0, flat=1.):
    """a living strand along a path (k,3); r: one number for each point"""
    path = np.asarray(path, float)
    d = np.gradient(path, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    u = np.cross(d, [.13, .31, .94])
    u /= np.linalg.norm(u, axis=1, keepdims=True)
    v = np.cross(d, u)
    t = np.linspace(0, 2 * np.pi, n, endpoint=False)
    P = path[:, None] + (np.cos(t)[None, :, None] * u[:, None] + np.sin(t)[None, :, None] * v[:, None] * flat) * np.asarray(r)[:, None, None]
    if rough:
        q = P.reshape(-1, 3)
        P = P + (P - path[:, None]) * (rough * fbm(q, 1.7, 3, seed)).reshape(len(path), n, 1)
    k = len(path)
    F = [[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(k - 1) for j in range(n)]
    return kit.mesh(name, P.reshape(-1, 3), F, m, True)


def build(shot, opt):
    g = lambda k, d=1.: float(opt.get(k, shot.get(k, d)))
    rng = np.random.default_rng(5)
    skin = flesh('skin-wall', (.20, .085, .075), .34, glow=.62, deep=.05)
    bone = flesh('bone', (.42, .36, .29), .36, wet=.9, deep=.012, size=2.2, veins=.16)
    nerve = flesh('nerve', (.62, .47, .43), .24, wet=1., deep=.0022, size=4., veins=.3)
    # ---- the skin, drawn in between the ribs
    ribs = np.arange(-3.4, LONG, 1.62) + rng.uniform(-.16, .16, len(np.arange(-3.4, LONG, 1.62)))
    y, a = np.meshgrid(np.linspace(-4, LONG, 560), np.linspace(0, 2 * np.pi, 260), indexing='ij')
    near = np.abs(y[..., None] - ribs).min(-1)
    r = radius(y, a) + .34 * (1 - np.exp(-(near / .42) ** 2))
    q = np.stack([np.cos(a) * 2.4, y * .8, np.sin(a) * 2.4], -1).reshape(-1, 3)
    r = r + .22 * fbm(q, .9, 4, 2).reshape(r.shape) - .10 * np.abs(noise3(q, 2.2, 7)).reshape(r.shape)
    c = axis(y)
    kit.grid('wall', c[..., 0] + np.sin(a) * r, y + .18 * np.sin(a * 2), c[..., 2] - np.cos(a) * r, skin)
    # ---- the ribs: two on each side, thick at the back, thin at the throat; they do not meet
    for i, yr in enumerate(ribs):
        for s in (-1, 1):
            t = np.linspace(.36, np.pi - .16 - .25 * rng.random(), 60)
            c0 = axis(yr + .5 * np.sin(t) + .12 * rng.normal())
            rr = radius(yr, s * t) - .02
            P = np.stack([c0[:, 0] + s * np.sin(t) * rr, c0[:, 1] - .55 * np.cos(t) * .6, c0[:, 2] - np.cos(t) * rr], 1)
            w = (.085 + .13 * np.sin((t - .36) / (np.pi - .52) * np.pi) ** .6) * rng.uniform(.8, 1.2)
            sweep(f'rib{i}{s}', P, w, bone, 20, .35, i, 1.5)
    # ---- the knot, and the nerves that run to it along the walls
    k0 = axis(19.) + [0, 0, .25]
    n = 46
    for i in range(n):
        s = i / n * 2 * np.pi + rng.normal() * .1
        out = i % 3 == 0
        y0 = rng.uniform(-3.5, 9) if not out else rng.uniform(25, 33)
        u = np.linspace(0, 1, 90)[:, None]
        yy = y0 + (19 - y0) * u[:, 0]
        wall = axis(yy) + np.stack([np.sin(s + .3 * np.sin(yy * .3 + i)), 0 * yy, -np.cos(s + .3 * np.sin(yy * .3 + i))], 1) * (radius(yy, s)[:, None] - .40 + 1.3 * np.clip(1 - u / .16, 0, 1) ** 1.5)  # it grows out of the wall and lies over the ribs
        pull = np.clip((u - .55) / .45, 0, 1) ** 1.6
        P = wall * (1 - pull) + (k0 + rng.normal(size=3) * .35) * pull
        P[:, 2] -= .22 * np.sin(np.clip(u[:, 0] - .5, 0, 1) * 2 * np.pi)
        P += .05 * np.stack([noise3(P, 1.4, j + i) for j in range(3)], 1)
        w = (.022 + .075 * rng.random() ** 2) * (1 + 1.9 * pull[:, 0]) * (1 + 1.2 * np.clip(1 - u[:, 0] / .22, 0, 1))
        P += .10 * np.sin(u * 22 + i) * (1 - pull) * np.array([.6, 0, 1.])
        sweep(f'nerve{i}', P, w, nerve, 12, .25, i)
        for b in range(i % 2):  # thin side branches
            j = rng.integers(8, 60)
            e = P[j] + np.array([rng.normal() * .8, rng.uniform(1, 2.6), rng.normal() * .8])
            t = np.linspace(0, 1, 24)[:, None]
            B = P[j] * (1 - t) + e * t + .16 * np.sin(t * np.pi) * rng.normal(size=3)
            B += .04 * np.stack([noise3(B, 3., 40 + jj + i) for jj in range(3)], 1)
            sweep(f'twig{i}{b}', B, .011 * (1 - .8 * t[:, 0]), nerve, 7)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=6, radius=1, location=(0, 0, 0))
    o = bpy.context.object
    P = np.empty(len(o.data.vertices) * 3)
    o.data.vertices.foreach_get('co', P)
    P = P.reshape(-1, 3)
    fold = 1 - np.abs(noise3(P * [1, 1, 1.2] + .35 * np.stack([noise3(P, 1.8, j) for j in range(3)], 1), 3.4, 3)) ** .55
    P = P * (.92 + .20 * noise3(P, 1.2, 1) - .16 * fold)[:, None] * [1.0, .95, 1.22] + k0
    o.data.vertices.foreach_set('co', P.ravel())
    o.data.materials.append(nerve)
    o.data.shade_smooth()
    # ---- water that stands in the low part
    t = mat.Tree('wetness')
    w = t.n('NewGeometry', 0)
    kit.mesh('pool', [(-7, -5, .0), (7, -5, .0), (7, LONG, .0), (-7, LONG, .0)], [[0, 1, 2, 3]], t.end(t.bsdf(Base_Color=(.012, .004, .004), Roughness=.04, Specular_IOR_Level=.7, Normal=t.bump(t.noise(w, 1.6, 4), .02, .5)))).location.z = shot.get('pool', .62)
    # ---- light from outside, through the skin: a near one on the right, a strong one behind the knot
    for i, (yy, s, e, p, c) in enumerate(((21.5, 1, .5, 4200, (1., .70, .50)), (9.5, -1, .9, 1500, (1., .62, .42)), (27.5, -1, -.2, 3000, (1., .74, .56)))):
        c0 = axis(yy)
        rr = float(radius(yy, 1.5)) + 2.4
        kit.area(f'out{i}', c0 + [s * rr * np.cos(e), 0, rr * np.sin(e)], c0, (3.4, 2.4), p * g('through'), c)
    hall.shaft(axis(18.) + [.6, 0, 3.4], k0, 1500 * g('key'), (.62, .80, 1.), 60, .6, .25)
    kit.area('wet', axis(6.) + [1.9, 0, 2.2], axis(9.) + [-.6, 0, -.5], (.5, 3.), 34 * g('wet'), (.55, .78, 1.), 160)  # a cold edge on the near wet things
    kit.area('wet2', axis(1.) + [-1.2, -1.5, 2.2], axis(7.) + [1.5, 0, 0], (.4, 1.6), 16 * g('wet'), (.55, .78, 1.), 160)
    hall.haze((-9, -5, -3), (11, LONG, 11), g('haze', .012), g=.45)
    return dict(steel=bone)


SHOTS = {'mma': dict(cam=((-.55, 1.0, 2.15), (1.55, 19, 3.5), 26, 2.2, (1.4, 17.8, 3.3)), people=[], expo=.5)}
