"""The bridge of the Jovian Systems Navy, sunk into the black hull: one trench as wide as one person. Eight cybernetic sailors sit one behind the other, their
hands on slabs; the ship speaks through the slabs, so there is no screen. Two lids of black plate, two metres thick, close over them before the fight, and
the last light falls through the gap. The captain sits in the line like all others. y: ahead. Metres."""
import bpy
import numpy as np

import bridge_kit as bk
import hall
import kit
import mat

W, STEP = .60, 1.34  # half the width of the trench; from seat to seat
DECK = 1.02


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
    # ---- the slabs under the hands: polished by them, with a thin raised grain that a finger can read
    b, k = kit.Bag(), kit.Bag()
    for i in range(-3, 10):
        y = i * STEP
        for e in (-1, 1):
            b.box((e * (W - .235), y + .30, .640), (.30, .66, .090), (.03, 0, 0))
            b.box((e * (W - .10), y + .25, .52), (.12, .30, .20))
            for r in range(26):
                yy = y + .12 + r * .019
                for x in (-.075, -.02, .035, .085):
                    if rng.random() < .55:
                        k.box((e * (W - .235) + x, yy, .6865 + (yy - y - .30) * .03), (rng.uniform(.012, .042), .006, .004), (.03, 0, 0))
    b.make('hand slabs', slab, .012, 3)
    k.make('grain', M['steel'])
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


L = lambda i, dx=0., t=0.: (dx, i * STEP, 180 + t)
CO = dict(jacket=(.022, .026, .034), trousers=(.016, .018, .022))
SHOTS = {'b-jsn': dict(cam=((-2.35, -2.35, 2.22), (.34, 3.0, 1.22), 29, 2.8, (0, 1.4, 1.2)), gap=1.1, worn='implant', headset=('q-slab', 'q-slab2', 'q-slab3', 'q-order', 'q-lever'), near='q-slab',
                       people=[('q-slab', *L(0), 0, CO), ('q-slab2', *L(1), 0, CO), ('q-slab3', *L(2), 0, CO, [(*L(5)[:2], 0, 181), (*L(7)[:2], 0, 178)]), ('q-order', *L(3), 0, CO), ('q-lever', *L(4), 0, CO, [(*L(6)[:2], 0, 180)])], expo=.7)}
