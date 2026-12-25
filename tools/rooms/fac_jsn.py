"""The magazine of a ship of the Jovian Systems Navy. Black rounds, each as long as three people, lie in cradles in rows that go into nothing.
One sailor counts them with a hand lamp, and that lamp is the only light. Low roof, narrow way. y: down the way. Metres."""
import bpy
import numpy as np

import hall
import kit
import mat

STEP, ROWS, DECKS = 1.02, 44, 5


def build(shot, opt):
    g = lambda k, d=1.: float(opt.get(k, shot.get(k, d)))
    rng = np.random.default_rng(6)
    M = dict(steel=mat.metal('steel', (.30, .29, .28), rough=.34, wear=.5, paint=False), frame=mat.metal('frame', (.02, .02, .022), rough=.4), screen=mat.screen(power=.5))
    shell = mat.metal('shell', (.050, .055, .062), rough=.44, wear=.8, dirt=1.1, scale=1.3)
    nose = mat.metal('nose', (.05, .05, .052), rough=.24, wear=.3, paint=False, dirt=.3)
    rack = mat.metal('rack', (.040, .043, .046), rough=.46, wear=.9, dirt=.8)
    wall = mat.metal('wall', (.028, .030, .033), rough=.5, wear=.5, dirt=.9, scale=.5)
    white = mat.metal('mark', (.34, .34, .32), rough=.6, wear=1.3, dirt=1., scale=2.)
    # ---- one round, pointing at the way (its axis along x), then many that share the mesh
    r, L = .335, 5.4
    prof = [(0, .012), (.02, .055), (.10, .115), (.26, .185), (.46, .245), (.70, .295), (.95, .325), (1.15, r), (1.16, r - .007), (1.175, r - .007), (1.185, r), (2.2, r), (2.21, r - .006), (2.225, r - .006), (2.235, r), (L, r)]
    b = kit.Bag()
    b.lathe((0, 0, 0), (1, 0, 0), prof[3:], 40)
    for i in range(4):
        a = i * np.pi / 2 + .5
        b.box((2.7, r * np.cos(a), r * np.sin(a)), (1.5, .05, .05), (a, 0, 0))
    body = b.make('round', shell, smooth=False)
    kit.bevel(body, .004)
    b = kit.Bag()
    b.lathe((0, 0, 0), (1, 0, 0), prof[:4], 40)
    tip = b.make('tip', nose, smooth=True)
    b = kit.Bag()  # a narrow pale ring and a row of small marks, half worn off
    b.lathe((1.36, 0, 0), (1, 0, 0), [(0, r + .0012), (.045, r + .0012)], 40)
    for i in range(7):
        a = 2.65 + i * .085
        b.box((1.55, (r + .001) * np.cos(a), (r + .001) * np.sin(a)), (.09 if i % 3 else .05, .016, .002), (a - np.pi / 2, 0, 0))
    mark = b.make('mark', white)
    places = []
    for i in range(ROWS):
        for d in range(DECKS):
            for s in (-1, 1):
                if (i, d, s) in ((3, 2, 1), (9, 1, -1), (9, 2, -1), (6, 3, 1), (2, 1, -1), (5, 3, -1), (13, 2, 1)):  # empty cradles: some are gone
                    continue
                places.append((s * (1.02 + .012 * rng.normal()), -1.5 + i * STEP, .47 + d * .86, 0 if s > 0 else np.pi, rng.uniform(-.25, .25)))
    for o in (body, tip, mark):
        o.location, o.rotation_euler = places[0][:3], (0, 0, places[0][3])
        for x, y, z, t, roll in places[1:]:
            c = bpy.data.objects.new('copy', o.data)
            for m in o.modifiers:
                n = c.modifiers.new(m.name, m.type)
                n.width, n.segments, n.limit_method, n.angle_limit = m.width, 1, m.limit_method, m.angle_limit
            bpy.context.collection.objects.link(c)
            c.location, c.rotation_euler = (x, y, z), (roll if t == 0 else -roll, 0, t)
    # ---- cradles: a post between two rounds, a hoop with a claw at each
    b, c = kit.Bag(), kit.Bag()
    for i in range(ROWS + 1):
        y = -1.5 + (i - .5) * STEP
        for s in (-1, 1):
            for x in (1.62, 3.6):
                b.box((s * x, y, 2.3), (.10, .13, 4.6))
            for z in np.arange(.04, 4.4, .86):
                b.box((s * 2.6, y, z), (2.1, .06, .06))
            for z in np.arange(.2, 4.3, .22):
                c.lathe((s * 1.565, y, z), (-s, 0, 0), [(0, .014), (.008, .014), (.010, .008)], 6)
    for x, y, z, t, _ in places[:200]:
        s = 1 if t == 0 else -1
        for a in np.linspace(np.pi * .95, np.pi * 2.05, 9):
            b.box((s * 1.62, y + (r + .035) * np.cos(a), z + (r + .035) * np.sin(a)), (.12, .13, .035), (a + np.pi / 2, 0, 0))
    b.make('rack', rack, .004)
    c.make('bolts', M['steel'])
    # ---- the way: a floor of worn plates with a rail for the loader, a low roof with ducts
    b = kit.Bag()
    for y in np.arange(-3, 44, 1.02):
        b.box((0, y, -.02 + .002 * rng.normal()), (1.86, 1.005, .04))
    b.make('floor', mat.metal('floor', (.050, .052, .054), bare=(.24, .24, .23), rough=.30, wear=1.2, dirt=.8, scale=.6), .005)
    b = kit.Bag()
    for e in (-1, 1):
        b.box((e * .62, 20, .012), (.045, 50, .03))
    b.make('rail', M['steel'], .004)
    b = kit.Bag()
    b.box((0, 20, 4.85), (9, 52, .3))
    b.box((0, 20, -.2), (9, 52, .25))
    for e in (-1, 1):
        b.box((e * 6.5, 20, 2.3), (.2, 52, 5))
    for y in np.arange(-2.5, 44, 2.04):
        b.box((0, y, 4.52), (7.6, .14, .36))
    b.make('hull', wall, .012)
    for i, (x, q) in enumerate(((-.55, .10), (-.28, .06), (.62, .13), (.30, .045), (.12, .03))):
        kit.tube(f'duct{i}', [(x, y, 4.24 + .02 * np.sin(y)) for y in np.linspace(-3, 44, 20)], q, wall if i % 2 else rack)
    # ---- the lamp in the hand of the sailor, and what little comes back
    x, y = shot['who']
    at = np.array([x + .33, y + .10, 1.24])
    b = kit.Bag()
    b.lathe(at, (.80, .52, .30), [(-.13, .016), (0, .018), (.02, .034), (.06, .036)], 24)
    b.make('lamp', M['frame'], smooth=True)
    b = kit.Bag()
    d = np.array([.80, .52, .30]) / np.linalg.norm([.80, .52, .30])
    b.lathe(at + d * .061, d, [(0, .030), (.001, .030)], 24)
    b.make('glass', mat.light('glass', (.86, .94, 1.), 60.))
    hall.shaft(at + d * .07, at + d * 3 + [0, 0, .25], 1500 * g('key'), (.84, .93, 1.), 84, .75, .03)
    o, l = hall.lamp('POINT', 'spill', 75 * g('spill'), (.80, .90, 1.))
    o.location, l.shadow_soft_size = at + d * .10, .05
    kit.area('end', (0, 43, 2.4), (0, 0, 1.6), (.10, 3.2), 420 * g('end'), (.40, .62, .85), 140)  # a gap of a door, far away
    kit.area('left', (.5, .6, 4.2), (-2.4, 2.2, 1.6), (.10, 2.6), 34 * g('left'), (.42, .62, .85), 120)
    kit.area('roof', (0, 9, 4.3), (0, 9, 0), (.12, 14), 60 * g('fill'), (.42, .62, .85), 170)
    hall.haze((-4.5, -3, -.1), (4.5, 44, 4.7), g('haze', .010), g=.45)
    return M


SHOTS = {'jsn': dict(cam=((-.42, -2.35, 1.62), (.16, 5.2, 1.66), 34, 2.0, (.0, 3.7, 1.5)), who=(-.18, 3.55),
                     people=[('wait', -.18, 3.55, 128, 0, dict(jacket=(.022, .026, .034), trousers=(.016, .018, .022)))], expo=1.15)}
