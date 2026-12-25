"""The chamber of The Congress. A pit cut from one dark stone, seen from the last row, high up. Rings of benches; in each place stands one
digital person, a body of light. The Speaker stands alone at the bottom, in the one blade of light. Centre at 0, 0. Metres."""
import numpy as np

import hall
import kit
import mat

ROWS, RISE, DEEP, INNER = 11, .92, 1.75, 7.0
GAP = .30  # half of the cut in the rings, where the light comes in (radians), at the angle AT
AT = np.radians(78)
FULL = (AT + GAP, AT + 2 * np.pi - GAP)


def arc(b, r0, r1, z0, z1, a0, a1, n):
    """a piece of a ring with square edges, as many short stones"""
    t = np.linspace(a0, a1, n + 1)
    for p, q in zip(t[:-1], t[1:]):
        P = [[np.cos(a) * r, np.sin(a) * r, z] for a in (p, q) for r in (r0, r1) for z in (z0, z1)]
        b.add(P, kit.SIDES)


def seats():
    """the places in all rows: x, y, z, turn to the middle; the ways down stay free"""
    out = []
    for i in range(ROWS):
        r, z = INNER + DEEP * i, RISE * (i + 1)
        for a in np.linspace(FULL[0] + .03, FULL[1] - .03, int((FULL[1] - FULL[0]) * (r + .95) / 1.25)):
            if abs((a - AT + np.pi / 2) % (np.pi / 2) - np.pi / 4) >= .035 + .10 / (i + 2):
                out.append((np.cos(a) * (r + .85), np.sin(a) * (r + .85), z, np.degrees(np.arctan2(-np.cos(a), np.sin(a))) + 9 * np.sin(a * 91)))
    rng = np.random.default_rng(3)
    return [q for q in out if rng.random() > .10]


def build(shot, opt):
    g = lambda k, d=1.: float(opt.get(k, shot.get(k, d)))
    M = dict(steel=mat.metal('steel', (.30, .29, .28), rough=.34, wear=.5, paint=False), frame=mat.metal('frame', (.02, .02, .022), rough=.4), screen=mat.screen())
    stone = mat.stone('stone', (.040, .039, .040), rough=.48, wet_=.25)
    floor = mat.stone('floor', (.034, .033, .034), rough=.30, wet_=.4)
    b = kit.Bag()
    for i in range(ROWS):
        r, z = INNER + DEEP * i, RISE * (i + 1)
        arc(b, r, r + DEEP + (30 if i == ROWS - 1 else .1), -.5, z, *FULL, 90 + 6 * i)
        arc(b, r + .03, r + .30, z + .002, z + .98, *FULL, 90 + 6 * i)  # the low wall before each row
    b.make('rings', stone, .012)
    # the round floor with cut rings and the place of the Speaker
    b = kit.Bag()
    b.lathe((0, 0, -.5), (0, 0, 1), [(0, INNER + .2), (.5, INNER + .2), (.5, 5.2), (.46, 5.18), (.46, 5.06), (.5, 5.04), (.5, 1.75), (.62, 1.74), (.62, .01)], 200)
    b.make('floor', floor, .006)
    # the wall behind the cut, and the cut itself: two tall leaves of stone, open by a hand
    c = np.array([np.cos(AT), np.sin(AT)])
    s = np.array([-c[1], c[0]])
    b = kit.Bag()
    for e in (-1, 1):
        b.box((*(c * 27 + s * e * 10.65), 17), (3., 20.0, 36), (0, 0, AT))
        for k in range(3):
            b.box((*(c * (24 - k * .7) + s * e * (12.2 + 2.4 * k)), 17), (3., 20.0, 36), (0, 0, AT))
    b.make('leaves', stone, .04)
    b = kit.Bag()  # the shell round all
    for a in np.linspace(AT + .62, AT + 2 * np.pi - .62, 34):
        b.box((np.cos(a) * 31, np.sin(a) * 31, 17), (2., 5.4, 36), (0, 0, a))
    b.make('shell', stone, .04)
    # light: the star comes in flat through the cut; a little cold sky with it
    d = np.array([-c[0], -c[1], -.40])
    hall.sun(d, 95 * g('key'), (1., .88, .72), .5)
    kit.area('sky', (*(c * 28.6), 19), (0, 0, 4), (1.2, 30), 5500 * g('fill'), (.48, .68, 1.), 150)
    hall.haze((-29, -29, -.4), (29, 30, 33), g('haze', .0034), g=.4)
    return M


ALL = seats()
STANCE = ('r-sleeve', 'r-down', 'r-bow', 'r-turn', 'r-lean', 'court')
WHO = np.random.default_rng(11).choice(6, len(ALL), p=(.26, .22, .16, .14, .16, .06))
SOME = [[q for q, w in zip(ALL, WHO) if w == k] for k in range(6)]
SHOTS = {'cng': dict(cam=((9.5, -21.6, 16.2), (-.5, 1.0, 2.2), 33, 5.6, (0, 0, 1.4)),
                     people=[('oath', 0, 0, 168, .12, dict(jacket=(.075, .073, .070), trousers=(.03, .03, .03)))]
                     + [(n, *q[0][:2], q[0][3], q[0][2], dict(ghost=1.9), q) for n, q in zip(STANCE, SOME)], expo=.55)}
