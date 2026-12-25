"""The hall of oaths of the Golden Federation. A nave of dark lacquer, 46 m high; at its end a black disc as high as a house with a thin rim
of gold. One officer stands in the only light. The court stands in two lines at its edge. y: into the hall. Metres."""
import numpy as np

import hall
import kit
import mat

END, R = 56., 9.9  # where the disc hangs, and how large it is
STEPS = 7


def ring(name, r, w, d, y, z, m, n=256):
    """a flat ring that looks down the hall"""
    t = np.arange(n) * 2 * np.pi / n
    P = np.concatenate([np.stack([np.cos(t) * q, np.full(n, h), np.sin(t) * q + z], 1) for q, h in ((r, y), (r, y - d), (r + w, y - d), (r + w, y))])
    F = [[a * n + i, a * n + (i + 1) % n, ((a + 1) % 4) * n + (i + 1) % n, ((a + 1) % 4) * n + i] for a in range(4) for i in range(n)]
    o = kit.mesh(name, P, F, m)
    kit.recalc(o)
    return kit.bevel(o, .02)


def build(shot, opt):
    g = lambda k, d=1.: float(opt.get(k, shot.get(k, d)))
    M = dict(steel=mat.metal('steel', (.30, .29, .28), rough=.34, wear=.5, paint=False), frame=mat.metal('frame', (.02, .02, .022), rough=.4, wear=.5), screen=mat.screen())
    wall = mat.stone('wall', (.020, .017, .017), rough=.42, wet_=.25)
    floor = mat.stone('floor', (.016, .014, .014), rough=.17, slab=(2.9, 2.9), wet_=.35)
    gold = mat.metal('gold', (.78, .47, .15), rough=.26, wear=.3, paint=False, dirt=.4)
    dark = mat.metal('disc', (.020, .017, .016), rough=.33, wear=.15, dirt=.6, scale=.12)
    kit.mesh('floor', [(-30, -20, 0), (30, -20, 0), (30, 75, 0), (-30, 75, 0)], [[0, 1, 2, 3]], floor)
    b = kit.Bag()
    # piers: huge leaning slabs, with a dark gap between two of them
    for s in (-1, 1):
        for i in range(9):
            y = -9 + 8.2 * i
            b.box((s * 14.2, y, 23), (5.6, 6.5, 50), (0, s * np.radians(4.2), 0))
            b.box((s * 11.0, y, .55), (1.3, 7.1, 1.1))
        b.box((s * 19.5, 28, 23), (1, 90, 50))
    b.box((0, END + 6, 23), (60, 2, 50))
    b.make('piers', wall, .05)
    b = kit.Bag()  # steps to the disc
    for i in range(STEPS):
        b.box((0, (40 + 1.5 * i + 75) / 2, .17 * i + .085), (19.6 - .0 * i, 75 - 40 - 1.5 * i, .17))
    b.make('steps', floor, .012)
    z = R + 3.0
    b = kit.Bag()  # the disc: a shallow dish of plates
    b.lathe((0, END, z), (0, -1, 0), [(0, R), (.5, R), (.35, R * .985), (.30, R * .70), (.52, R * .695), (.44, R * .40), (.70, R * .395), (.62, .02)], 256)
    b.make('disc', dark, .02)
    ring('rim', R + .02, .20, .75, END, z, gold)
    ring('rim2', R * .695, .035, .56, END, z, gold)
    b = kit.Bag()  # one thin line of gold in the floor leads to the steps
    b.box((0, 10, .003), (.05, 60, .008))
    b.make('line', gold)
    y = shot['spot']
    hall.shaft((0, y + 7, 46), (0, y, 0), 1500000 * g('key'), (1., .86, .66), 7.4, .10, .12)
    kit.area('rimlight', (0, END - 9, 44), (0, END, z + R), (10, .6), 9000 * g('rim'), (1., .74, .42), 60)
    kit.area('cold', (0, END - 1.5, 46), (0, 20, 0), (18, 1.5), 5200 * g('fill'), (.50, .66, 1.), 140)
    kit.area('side', (-13, 12, 34), (12, 30, 6), (.5, 16), 2600 * g('fill'), (.55, .68, 1.), 90)
    for e in (-1, 1):  # an edge of light on the heads and shoulders of the court
        hall.shaft((e * 3.4, 49, 24), (e * 4.7, 27, 0), 65000 * g('edge'), (.62, .74, 1.), 19, .8, .5)
    hall.haze((-19, -19, -.1), (19, END + 1, 47), g('haze', .0026), g=.35)
    return M


ROBE = dict(jacket=(.055, .010, .010), trousers=(.02, .012, .012), rub=.05, dust=.03)
LINE = [(s * (4.6 + .12 * np.sin(i * 7.)), 20.5 + 1.55 * i, 0, s * 90 + 8 * np.sin(i * 5. + s)) for s in (-1, 1) for i in range(11)]
SHOTS = {
    'gfd': dict(cam=((-1.7, 9.5, 1.25), (.55, 40, 9.6), 26, 4., (0, 27.5, 1.5)), spot=27.5,
                people=[('oath', 0, 27.5, 180, 0, dict(jacket=(.10, .095, .09)))]
                + [(n, q[0][0], q[0][1], q[0][3], 0, ROBE, q[1:]) for n, q in ((n, LINE[k::4]) for k, n in enumerate(('r-sleeve', 'r-down', 'r-bow', 'r-turn')))], expo=.4),
}
