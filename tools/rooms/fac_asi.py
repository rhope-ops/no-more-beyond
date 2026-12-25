"""The inside of a thought of the ASI. A canyon of dark blocks from the size of a hand to the size of a house; they move to a new order, and where
it thinks a line of light runs between them. One visitor is allowed on a narrow plate. Nothing is made for people. y: into the canyon. Metres."""
import bpy
import numpy as np

import hall
import kit
import mat


def split(rng, x0, y0, x1, y1, least, chance):
    """cuts a field into smaller and smaller fields, not evenly"""
    w, h = x1 - x0, y1 - y0
    if max(w, h) < least * 2 or rng.random() > chance:
        return [(x0, y0, x1, y1)]
    f = rng.choice([.25, .5, .5, .75])
    if w > h:
        m = x0 + w * f
        return split(rng, x0, y0, m, y1, least, chance * .93) + split(rng, m, y0, x1, y1, least, chance * .93)
    m = y0 + h * f
    return split(rng, x0, y0, x1, m, least, chance * .93) + split(rng, x0, m, x1, y1, least, chance * .93)


def thought(s):
    """the line of light: a way through the canyon, s from 0 (near) to 1 (far). y, z on the wall"""
    return np.stack([2 + 62 * s, 7.5 + 5.5 * np.sin(s * 5.2 + .4) - 5 * s], -1)


def build(shot, opt):
    g = lambda k, d=1.: float(opt.get(k, shot.get(k, d)))
    rng = np.random.default_rng(shot.get('seed', 23))
    M = dict(steel=mat.metal('steel', (.30, .29, .28), rough=.34, wear=.5, paint=False), frame=mat.metal('frame', (.02, .02, .022), rough=.4), screen=mat.screen())
    dark = mat.metal('dark', (.040, .041, .044), rough=.36, wear=.18, paint=False, dirt=.25, grain=(.04, 1, 1), scale=.5)
    fine = mat.metal('fine', (.085, .086, .090), rough=.26, wear=.1, paint=False, dirt=.1, grain=(1, .04, 1))
    line = mat.light('line', (1., .80, .56), 5. * g('line'))
    way = thought(np.linspace(0, 1, 400))
    near = lambda y, z: np.sqrt(((way - [y, z]) ** 2).sum(1)).min()
    b, f, e = kit.Bag(), kit.Bag(), kit.Bag()
    # ---- both walls: fields with their own depth; near the thought they are small and stand out in an exact order
    for s in (-1, 1):
        for y0, z0, y1, z1 in split(rng, -8, -16, 88, 32, 1.1, 1.):
            y, z, w, h = (y0 + y1) / 2, (z0 + z1) / 2, y1 - y0, z1 - z0
            d = near(y, z)
            wide = 5.6 + 1.2 * np.sin(y * .10 + s)
            big = max(w, h)
            out = rng.normal() * .22 * big + rng.choice([0, 0, 0, -1.3, 1.1])
            if d < 1.2 + big * .5:
                n = int(np.ceil(big / .42))
                nw, nh = max(1, int(round(w / (big / n)))), max(1, int(round(h / (big / n))))
                for i in range(nw):
                    for j in range(nh):
                        yy, zz = y0 + (i + .5) * w / nw, z0 + (j + .5) * h / nh
                        dd = near(yy, zz)
                        step = np.round((1.5 * np.exp(-(dd / 1.5) ** 2) + .35 * np.sin(yy * 1.7) * np.sin(zz * 1.9)) * 5) / 5
                        q = .955 if dd > .5 else .90
                        f.box((s * (wide + 4 - step + .5), yy, zz), (8, w / nw * q, h / nh * q))
                if d < 1.8:
                    e.box((s * (wide + 4.75), y, z), (6.0, w * .97, h * .97))  # light that lies behind the small blocks
                continue
            b.box((s * (wide + 4 - out + .5), y, z), (8, w - .05, h - .05))
            if big > 4 and rng.random() < .8:  # a second, smaller order on the face of a large block
                for a in split(rng, y0 + .3, z0 + .3, y1 - .3, z1 - .3, .5, .9):
                    if rng.random() < .33:
                        t = rng.uniform(.03, .22)
                        b.box((s * (wide - out + .5 - t / 2), (a[0] + a[2]) / 2, (a[1] + a[3]) / 2), (t, a[2] - a[0] - .04, a[3] - a[1] - .04))
    # ---- blocks that travel: they hang in the gap, on their way to a new place
    for i in range(74):
        s = rng.uniform(.05, 1)
        c = thought(np.array(s))
        z = rng.uniform(.18, 1.) ** 1.6 * 2.4
        x, y, h = rng.normal() * 2.0, c[0] + rng.normal() * 5, c[1] + rng.normal() * 5.5
        if h - z < 2.6 and abs(x) < 2.2 or y < 12 and abs(x) < 2.5:
            continue
        f.box((x, y, h), (z * rng.choice([.5, 1, 1]), z * rng.choice([.5, 1, 2]), z * rng.choice([.5, 1])), (0, 0, 0))
    b.make('blocks', dark, .018)
    f.make('small', fine, .010)
    e.make('behind', line)
    # ---- the end: one block that closes the canyon, and a cold gap round it
    b = kit.Bag()
    b.box((.6, 92, 8), (9, 4, 22))
    b.make('end', dark, .05)
    kit.area('gap', (0, 97, 8), (0, 0, 6), (22, 46), 9000 * g('end'), (.42, .62, .85), 150)
    # ---- the plate for the visitor: it ends in the air
    b = kit.Bag()
    for i in range(16):
        b.box((0, -4 + i * 1.24, -.09), (1.5 - .0 * i, 1.215, .18))
    b.make('plate', fine, .008)
    # ---- light: the thought itself, and a little cold from above
    p = np.array([-4.2, 9.0, 1.1])  # it turns only at right angles, and never twice in the same way
    pts, k = [p.copy()], 1
    while p[1] < 86:
        to = thought(np.array(min(1, (p[1] - 2) / 62)))
        if k == 1:
            p[1] += rng.uniform(3, 11)
        elif k == 0:
            p[0] = rng.uniform(1.2, 3.8) * (-np.sign(p[0]) or 1)
        else:
            p[2] = max(.6, to[1] + rng.uniform(-3, 3.4))
        pts.append(p.copy())
        k = (1, 0, 1, 2)[(len(pts) - 1) % 4]
    b = kit.Bag()
    for u, v in zip(pts[:-1], pts[1:]):
        lo, hi = np.minimum(u, v), np.maximum(u, v)
        b.box((lo + hi) / 2, hi - lo + .055)
        n = max(1, int(np.linalg.norm(v - u) / 2.5))
        for q in np.linspace(0, 1, n + 1)[1:]:
            o, l = hall.lamp('POINT', 'glow', 62 * g('key') * np.linalg.norm(v - u) / n / 2.5, (1., .76, .48))
            o.location, l.shadow_soft_size = u + (v - u) * q, .10
    b.make('thread', mat.light('thread', (1., .80, .56), 16. * g('line'))).visible_shadow = False
    kit.area('top', (0, 30, 34), (0, 30, 0), (5, 70), 4200 * g('fill'), (.46, .62, .86), 80)
    kit.area('left', (2.5, 3, 12), (-6, 9, 3), (.6, 9), 420 * g('left'), (.46, .62, .86), 110)
    hall.haze((-9, -8, -16), (9, 96, 33), g('haze', .0050), g=.35)
    return M


SHOTS = {'asi': dict(cam=((-.95, -3.9, 2.2), (.35, 20, 5.0), 24, 4., (0, 10, 2)), people=[('wait', .12, 13.4, 176, 0, dict(jacket=(.05, .045, .04), trousers=(.02, .02, .02)))], expo=.5)}
