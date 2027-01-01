"""The place from which a ship of the ASI is run: no room, no crew. It builds the fight out of its own body. Thousands of black slivers close from above and
below on an empty space, and the empty space has the form of the enemy ship. We stand in the gap while it closes. Light comes from behind the form.
y: into the gap; the form lies across it. Metres."""
import numpy as np

import hall
import kit
import mat

LONG = 12.6  # the enemy Union warship in the mould


def form(x):
    """asymmetric side silhouette of a Union battleship (bow to +1, stern to -1): tall stepped dorsal citadel, gun turrets, sharp chisel wedge bow with long protruding spinal railgun barrel, recessed engine block stern, flat ventral belly"""
    x = np.asarray(x, float)
    # (x, dorsal_top_height, ventral_bottom_depth) — sharply asymmetric top vs bottom so it NEVER reads as a reflection
    P = [
        (-1.00, .06, .06),
        (-.97, .24, .18),   # recessed main drive nozzle block
        (-.88, .25, .19),
        (-.85, .16, .12),   # stern engine waist
        (-.74, .28, .22),   # aft armored hull shoulder
        (-.62, .29, .22),
        (-.59, .42, .21),   # aft dorsal turret / deckhouse step
        (-.47, .43, .21),
        (-.44, .64, .20),   # tall armored bridge citadel / conning block (dorsal ONLY)
        (-.24, .64, .20),
        (-.21, .47, .20),   # forward citadel mast step
        (-.10, .46, .19),
        (-.07, .33, .19),   # midships gun deck
        (.06, .33, .24),    # forward ventral keel armor chin
        (.10, .40, .24),    # forward dorsal heavy turret
        (.22, .40, .23),
        (.25, .28, .21),    # sloped chisel wedge foredeck
        (.46, .20, .15),
        (.64, .13, .08),    # sharp chisel bow nose
        (.67, .055, .020),  # protruding spinal railgun barrel (asymmetric offset above center)
        (1.00, .050, .012),
    ]
    X, U, D = np.array(P).T
    return np.interp(x, X, U, 0, 0), -np.interp(x, X, D, 0, 0)


def build(shot, opt):
    g = lambda k, d=1.: float(opt.get(k, shot.get(k, d)))
    rng, pr = np.random.default_rng(31), np.random.default_rng(7)
    M = dict(steel=mat.metal('steel', (.30, .29, .28), rough=.34, wear=.5, paint=False), frame=mat.metal('frame', (.02, .02, .022), rough=.4))
    dark = mat.metal('dark', (.046, .047, .051), rough=.37, wear=.18, paint=False, dirt=.2, grain=(1, 1, .04), scale=.5)
    fine = mat.metal('fine', (.085, .086, .092), rough=.30, wear=.1, paint=False, dirt=.1, grain=(1, 1, .04))
    mid, y_form, half = 1.95, 13.6, 1.9
    k = LONG / 2
    a, b = kit.Bag(), kit.Bag()
    n = 0
    y = 1.1
    while y < 19:
        deep = rng.uniform(.18, .46) * (1 + y * .018)
        x = -13. - rng.random()
        while x < 13:
            in_ship = abs(x) < k * 1.06 and abs(y - y_form) < half + 1.2
            w = rng.choice([.06, .09, .13, .19], p=[.28, .34, .24, .14]) if in_ship else rng.choice([.09, .14, .22, .34], p=[.24, .30, .28, .18]) * (1 + y * .015)
            cx = x + w / 2
            u, d = form(cx / k)
            u, d = float(u) * k * .76, float(d) * k * .76
            t = np.clip((abs(y - y_form) - half) / 4.5, 0, 1)
            near = np.clip((y_form - half - y) / (y_form - half - 1), 0, 1)
            out = np.exp(-((cx) / (k * 1.02)) ** 8)
            # razor-crisp ship mould at y_form; opens toward camera and behind
            clear = .008 + abs(rng.normal()) * .012 + 2.1 * near ** 1.25 + .14 * t
            if not in_ship and rng.random() < .10:
                clear += rng.uniform(.2, 1.0)
            slope = .14 * np.sin(cx * .55 + y * .3) * near
            for s, h in ((1, u), (-1, d)):
                if y > y_form + half:
                    tip = mid + s * (abs(h) + (.26 if out > .5 else .0) + clear * .6 + .25 * (y - y_form - half))
                else:
                    tip = mid + s * (abs(h) + clear + rng.uniform(0, .018 if in_ship else .05)) + slope
                L = rng.uniform(5.5, 9)
                e = rng.uniform(.10, .30)
                q = .94
                X0, Y0 = w * q / 2, deep * q / 2
                off = rng.uniform(-.15, .15, 2) * [w, deep] if in_ship else rng.uniform(-.25, .25, 2) * [w, deep]
                z1, z2 = tip + s * rng.uniform(.45, 1.4), tip + s * L
                cut = s * deep * e * pr.uniform(.7, 2.2)  # angled tips never flash like lit windows
                P = [(cx + i * X0 * e + off[0], y + j * Y0 * e + off[1], tip + (cut if j < 0 else 0)) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
                P += [(cx + i * X0, y + j * Y0, z) for z in (z1, z2) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
                F = [[3, 2, 1, 0], [8, 9, 10, 11]] + [[c * 4 + i, c * 4 + (i + 1) % 4, (c + 1) * 4 + (i + 1) % 4, (c + 1) * 4 + i] for c in (0, 1) for i in range(4)]
                if s < 0:
                    F = [f[::-1] for f in F]
                (b if rng.random() < .13 else a).add(P, F)
                n += 1
            x += w
        y += deep
    print('slivers', n)
    a.make('slivers', dark, .006, 1)
    b.make('slivers fine', fine, .005, 1)
    # ---- the light that it needs to measure: behind the form
    c = kit.Bag()
    c.box((0, 21.5, mid), (30, .05, 9))
    t = mat.Tree('behind')  # brightest low and to one side, so that the form has a depth
    x, _, z = t.xyz(t.n('NewGeometry', 0))
    d = t.math('SQRT', t.math('ADD', t.math('MULTIPLY', t.math('POWER', t.math('SUBTRACT', x, 2.4), 2.), .035), t.math('POWER', t.math('SUBTRACT', z, mid - .4), 2.)))
    t.put(t.out.inputs[0], t.n('Emission', Color=t.mix(t.step(0., 2.6, d), (1., .86, .64), (.95, .50, .22)), Strength=t.math('MULTIPLY', t.math('ADD', .10, t.step(3.0, 0., d)), 1.1 * g('sky'))))
    o = c.make('behind', t.m)
    o.visible_diffuse = o.visible_shadow = o.visible_volume_scatter = False
    kit.area('back', (0, 21.2, mid + .2), (0, 0, mid), (20, 3.4), 800 * g('key'), (1., .78, .52), 100)
    f = kit.area('cold', (-3.4, .3, mid + 1.0), (1.5, 9, mid), (.3, 1.4), 1400 * g('cold'), (.45, .60, .92), 130)
    f.visible_glossy = False
    hall.haze((-13.5, -1.5, -8), (13.5, 21, 12), g('haze', .0016), g=.6)
    return M


SHOTS = {'b-asi': dict(cam=((-1.5, -.9, 1.80), (.25, 13.6, 2.12), 30, 5.6, (0, 9, 2)), people=[], expo=.4)}
