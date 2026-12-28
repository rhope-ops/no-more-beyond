"""The bar of the Spacers Guild: an old fuel tank. The far wall is the plate that once kept the fuel from sloshing, with round holes in it. The counter
is a wing of a dead ship, bottles stand in the rack of a gun, and the fire under a copper still gives the light. The people stand at the counter: talk is
short here. x: along the counter, the eye at x > 0, y < 0, the keeper at y > 0. Metres. Plan: docs/plans/2026-12-28-westerlund-bar.md"""
import numpy as np

import hall
import kit
import mat

R, MID = 2.95, 1.02  # the tank: its radius, and how high its axis is over the floor
TOP = 1.05  # the counter


def shell(rng, paint, bare):
    """the tank in rings, each welded a little out of line, with ribs outside of the light"""
    x0 = -4.6
    b = kit.Bag()
    for i in range(7):
        x1 = x0 + rng.choice([1.15, 1.3, 1.5])
        a, h = np.meshgrid(np.linspace(-.62, np.pi + .62, 90), np.linspace(x0, x1, 6), indexing='ij')
        r = R + rng.normal() * .012 + .010 * np.sin(a * 5 + i) + .006 * np.sin(h * 9 + a * 3)  # dents
        o = kit.grid(f'ring{i}', h, np.cos(a) * r, MID + np.sin(a) * r, bare if i % 3 else paint[(i * 2) % len(paint)])
        s = o.modifiers.new('thick', 'SOLIDIFY')
        s.thickness = .012
        t = np.linspace(-.6, np.pi + .6, 60)  # the seam, a bead of weld
        for p, q in zip(t[:-1], t[1:]):
            b.rod((x1, np.cos(p) * (R - .012), MID + np.sin(p) * (R - .012)), (x1 + rng.normal() * .002, np.cos(q) * (R - .012), MID + np.sin(q) * (R - .012)), .011 + .003 * rng.random(), n=6, cap=False)
        x0 = x1
    b.make('welds', bare, smooth=True)


def baffle(x, m, rng):
    """the plate across the tank: a ring of round holes with turned edges. Built from sectors, because a hole needs no cutter then"""
    b = kit.Bag()
    holes = [(0., 1.55, .52)] + [(np.cos(a) * 1.85, MID + np.sin(a) * 1.80, .36) for a in np.radians([12, 52, 128, 168])]
    n = 150  # a fine raster of the plate: every cell that is not in a hole
    y, z = np.meshgrid(np.linspace(-R, R, n), np.linspace(-.05, MID + R, n), indexing='ij')
    ok = np.hypot(y, z - MID) < R
    for hy, hz, hr in holes:
        ok &= np.hypot(y - hy, z - hz) > hr - .01
    P = np.concatenate([np.stack([np.full(y.size, x + e), y.ravel(), z.ravel()], 1) for e in (-.006, .006)])
    F = []
    for i in range(n - 1):
        for j in range(n - 1):
            q = [i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1]
            if all(ok.ravel()[k] for k in q):
                F += [q, [k + n * n for k in q[::-1]]]
    kit.mesh('baffle', P, F, m, True)
    for hy, hz, hr in holes:  # the turned edge hides the raster
        b.lathe((x - .03, hy, hz), (1, 0, 0), [(0, hr + .05), (.02, hr + .055), (.055, hr + .045), (.075, hr), (.07, hr - .012), (.03, hr - .004), (0, hr + .03)], 64, lids=False)
    b.lathe((x - .05, 0, MID), (1, 0, 0), [(0, R - .075), (.03, R - .10), (.075, R - .10), (.105, R - .075), (.11, R + .02), (0, R + .02)], 160, lids=False)  # the ring that holds the plate, over its raster
    b.make('edges', m, smooth=True)


def counter(paint, steel, rng):
    """a wing, 60 cm deep, its front edge round and rubbed bare by elbows; numbers of a ship nobody remembers are under the polish"""
    u, v = np.meshgrid(np.linspace(-2.75, 2.35, 120), np.linspace(0, 2 * np.pi, 72), indexing='ij')
    c = np.cos(v)
    y = 1.05 - .33 * c * (1 + .04 * u / 2.5)
    z = TOP - .045 + .045 * np.sign(np.sin(v)) * np.abs(np.sin(v)) ** .45 * (1 - .35 * np.clip(-c, 0, 1))
    kit.grid('wing', u, y, z, paint)
    b = kit.Bag()
    for x in np.arange(-2.6, 2.3, .42):  # rivets in two rows
        for e in (.86, 1.24):
            b.lathe((x, e, TOP - .001), (0, 0, 1), [(0, .009), (.0025, .007), (.004, .003)], 10)
    for x in (-2.2, -.75, .7, 2.0):  # legs: the struts of a landing gear
        b.rod((x, 1.05, 0), (x, 1.05, TOP - .06), .055, .045, n=20)
        b.rod((x, 1.05, .32), (x + .30, 1.05, TOP - .07), .020, n=12)
        b.lathe((x, 1.05, 0), (0, 0, 1), [(0, .13), (.02, .13), (.03, .07)], 24)
    b.make('legs', steel, smooth=True)
    b = kit.Bag()  # the rail for a boot
    b.rod((-2.6, .78, .19), (2.2, .78, .19), .022, n=16)
    for x in (-2.2, -.75, .7, 2.0):
        b.rod((x, .78, .19), (x, 1.05, .19), .013, n=10)
    b.make('rail', steel, smooth=True)
    void = rng.random()
    return void


def still(copper, steel, frame, g):
    """the pot, its neck and its coil. The door of the fire is open, and that is the light of the room"""
    at = np.array([-1.05, 2.02, 0.])
    b = kit.Bag()
    b.lathe(at + [0, 0, .62], (0, 0, 1), [(0, .30), (.02, .36), (.22, .42), (.46, .40), (.62, .30), (.72, .17), (.78, .125), (.80, .14), (.83, .14), (.85, .115), (1.10, .085), (1.30, .07)], 64)
    b.make('pot', copper, smooth=True)
    kit.tube('neck', [at + [0, 0, 1.88], at + [.05, -.02, 2.12], at + [.32, -.05, 2.26], at + [.72, -.05, 2.18], at + [1.00, 0, 1.96]], .055, copper)
    t = np.linspace(0, 7 * 2 * np.pi, 220)
    kit.tube('coil', [(at[0] + 1.02 + .17 * np.cos(k), at[1] + .17 * np.sin(k), 1.93 - .105 * k / (2 * np.pi)) for k in t], .017, copper, 2)
    kit.tube('drip', [(at[0] + 1.19, at[1], 1.19), (at[0] + 1.24, at[1] - .10, 1.12), (at[0] + 1.24, at[1] - .16, 1.02)], .013, copper)
    b = kit.Bag()
    for q, size in [((0, .35, .30), (.86, .08, .60)), ((-.37, .06, .30), (.12, .66, .60)), ((.37, .06, .30), (.12, .66, .60)), ((0, .06, .57), (.86, .66, .06)), ((0, .06, .05), (.86, .66, .10))]:
        b.box(at + q, size)  # a real opening, so that the fire lies in the dark
    for e in (-.36, .36):  # the frame of the door
        b.box(at + [e, -.30, .33], (.10, .08, .42))
    b.box(at + [0, -.30, .57], (.82, .08, .08))
    b.make('stove', frame, .012)
    b = kit.Bag()
    b.box(at + [-.62, -.52, .33], (.44, .03, .38), (0, 0, .95))
    b.make('door', steel, .008)
    b = kit.Bag()
    rng = np.random.default_rng(5)
    for i in range(170):  # what burns: a heap of coal, higher in the middle
        x = rng.uniform(-.29, .29)
        y = rng.uniform(-.24, .24)
        b.box(at + [x, y, .12 + rng.random() * (.17 - .8 * x * x) * (.6 + y)], rng.uniform(.035, .075, 3), rng.normal(size=3) * 1.5)
    b.make('embers', mat.embers(1.8), .009)
    f = kit.area('fire', at + [0, -.36, .36], at + [.5, -2.4, 1.25], (.58, .34), 92 * g('fire'), (1., .50, .20), 165)
    o, l = hall.lamp('POINT', 'on the copper', 26 * g('fire'), (1., .56, .26))
    o.location, l.shadow_soft_size = tuple(at + [.25, -.55, .75]), .10
    f.data.volume_factor = l.volume_factor = .12  # or the smoke right before the door is brighter than the fire in it


def rack(at, steel, glass, rng):
    """the rack of a gun, five by three. Bottles stand in it where rounds stood, and three places are empty"""
    b, c = kit.Bag(), [kit.Bag() for _ in glass]
    for i in range(7):
        for j in range(3):
            q = np.asarray(at) + [i * .155, 0, j * .36]
            b.lathe(q - [0, 0, .01], (0, 0, 1), [(0, .062), (.10, .062), (.10, .056), (.012, .056)], 26)
            if rng.random() < .82:
                r, h = rng.uniform(.034, .047), rng.uniform(.19, .28)
                c[rng.integers(len(glass))].lathe(q + [0, 0, .008], (0, 0, 1), [(0, r * .9), (.01, r), (h * .62, r), (h * .74, r * .42), (h * .95, r * .34), (h * .96, r * .45), (h, r * .45), (h, .002)], 26)
    for j in range(3):
        b.box(np.asarray(at) + [.465, .08, j * .36 + .03], (1.12, .03, .05))
    for e in (-.09, 1.02):
        b.rod(np.asarray(at) + [e, .08, -.4], np.asarray(at) + [e, .08, 1.1], .018, n=12)
    b.make('rack', steel, smooth=True)
    for k, m in zip(c, glass):
        if k.n:
            k.make('bottles', m, smooth=True)


def bottle(name, c, rough=.06):
    """old thick glass. It has a skin of dirt, so it does not look new"""
    t = mat.Tree(name)
    d = t.noise(t.n('NewGeometry', 0), 40, 5)
    g = t.n('BsdfPrincipled', Base_Color=c, Roughness=t.mix(d, (rough,) * 3, (.35,) * 3), IOR=1.48, Transmission_Weight=.92)
    return t.end(g)


def build(shot, opt):
    g = lambda k, d=1.: float(opt.get(k, shot.get(k, d)))
    rng = np.random.default_rng(31)
    steel = mat.metal('steel', (.24, .235, .23), rough=.36, wear=.6, paint=False)
    frame = mat.metal('frame', (.022, .021, .020), rough=.55, wear=.4)
    M = dict(steel=steel, frame=frame, screen=mat.screen())
    old = [(.070, .036, .020), (.030, .044, .046), (.095, .070, .030), (.040, .038, .034)]
    paint = [mat.metal(f'paint{i}', c, bare=(.26, .23, .20), rough=.56, wear=1.1, dirt=1.1, scale=.8 + .2 * i) for i, c in enumerate(old)]
    bare = mat.metal('tank', (.055, .050, .046), bare=(.24, .22, .20), rough=.50, wear=.9, dirt=1.3, scale=.6)
    wing = mat.metal('wing', (.085, .080, .070), bare=(.46, .43, .39), rough=.27, wear=1.4, dirt=.5, scale=1.1, grain=(.08, 1, 1))
    copper = mat.metal('copper', (.44, .175, .080), bare=(.80, .38, .22), rough=.27, wear=.8, paint=False, dirt=.9)
    wood = mat.metal('wood', (.046, .032, .021), bare=(.12, .085, .055), rough=.44, wear=.9, dirt=.7, grain=(.05, 1, 1))
    cup = mat.metal('cup', (.20, .19, .18), rough=.30, wear=.9, paint=False)
    M['cup'] = cup
    glass = [bottle('green', (.10, .20, .11)), bottle('brown', (.26, .10, .03)), bottle('clear', (.62, .66, .62)), bottle('red', (.30, .035, .02))]
    shell(rng, paint, bare)
    baffle(-3.95, bare, rng)
    b = kit.Bag()  # the floor: boards on the round bottom, with gaps
    for i, y in enumerate(np.arange(-2.6, 2.6, .20)):
        for x in np.arange(-5.4 + (i % 3) * .8, 5.6, 2.4):
            b.box((x + 1.2, y, -.02 + .003 * rng.normal()), (2.38, .19, .04))
    b.make('boards', wood, .004)
    counter(wing, steel, rng)
    still(copper, steel, frame, g)
    rack((.62, 2.18, 1.22), steel, glass, rng)
    b = kit.Bag()  # the low bench behind the counter with what a keeper needs
    b.box((.95, 2.12, .84), (1.75, .42, .05))
    b.box((.95, 2.20, .42), (1.70, .30, .78))
    b.make('bench', paint[1], .008)
    b = kit.Bag()  # cups: on the bench, and three that somebody left on the counter
    for x, y, z in [(.30 + .11 * i, 2.02 + .03 * rng.normal(), .866) for i in range(7)] + [(-2.25, 1.02, TOP), (.18, 1.10, TOP), (1.62, .95, TOP), (1.74, 1.06, TOP)]:
        b.lathe((x, y, z), (0, 0, 1), [(0, .030), (.004, .033), (.085, .038), (.086, .036), (.008, .030), (.008, .001)], 32)
    b.make('cups', cup, smooth=True)
    b = kit.Bag()  # a bottle on the counter for the two who talk
    b.lathe((.42, 1.13, TOP), (0, 0, 1), [(0, .040), (.01, .045), (.17, .045), (.205, .020), (.265, .016), (.265, .020), (.275, .020), (.275, .001)], 32)
    b.make('open bottle', glass[1], smooth=True)
    for i in range(9):  # fuel lines along the roof, long empty
        y = rng.uniform(-1.6, 1.7)
        z = MID + np.sqrt(R * R - y * y) - .10
        kit.tube(f'line{i}', [(x, y + .03 * np.sin(x * 1.1 + i), z - .03 * rng.random()) for x in np.linspace(-3.9, 5, 12)], rng.choice([.014, .022, .040]), paint[rng.integers(len(paint))])
    # lamps of sheet metal, low over the counter: one for the two who talk, a weaker one for the one who stands alone. The first is weaker than the fire
    for k, (x, y, z, w) in enumerate([(.25, .92, 2.10, 120), (-2.02, .74, 2.02, 62)]):
        b = kit.Bag()
        b.lathe((x, y, z), (0, 0, 1), [(0, .17), (.015, .165), (.10, .05), (.17, .04), (.17, .028), (.09, .036), (.004, .160)], 48)
        b.make(f'shade{k}', paint[2 - k], smooth=True)
        kit.hang(f'wire{k}', (x, y, z + .16), (x + .35, y + .28, 3.60), .0, .007, frame, rng)
        b = kit.Bag()
        b.lathe((x, y, z - .025), (0, 0, 1), [(0, .016), (.010, .034), (.035, .045)], 20)
        b.make(f'bulb{k}', mat.light(f'bulb{k}', (1., .68, .38), 20.), smooth=True)
        hall.shaft((x, y, z - .035), (x - .10, y - .20, 0), w * g('lamp'), (1., .70, .42), 150, .5, .03)
    # the next room of the tank is cold and empty: its light falls through the holes and past the one who stands there
    kit.area('cold', (-5.6, -1.2, 2.5), (-3.2, -.4, 1.1), (1.8, 1.8), 130 * g('cold'), (.34, .66, .78), 120)
    b = kit.Bag()
    b.box((-6.4, 0, 1.6), (.05, 7, 5))
    b.make('far wall', mat.light('next room', (.16, .46, .56), .045))
    b = kit.Bag()  # its pipes and a ladder stand black before that light
    for y, w in [(-1.9, .07), (-1.55, .03), (-1.42, .03), (.10, .05), (.95, .11), (1.7, .04), (2.2, .08)]:
        b.rod((-5.7, y, -1), (-5.7, y + .05, 5), w, n=12)
    for z in np.arange(.2, 4, .34):
        b.rod((-5.7, -1.55, z), (-5.7, -1.42, z), .015, n=8)
        b.rod((-5.9, -2.6, z * 2.1), (-5.9, 2.6, z * 2.1 + .2), .035, n=8)
    b.make('next pipes', frame, smooth=True)
    for k, q in enumerate([(-5.1, .9, 2.7), (-5.0, -1.5, 1.2)]):  # the next room has its own lamps: the holes are not black
        o, l = hall.lamp('POINT', f'beyond{k}', 34 * g('cold'), (.30, .64, .74))
        o.location, l.shadow_soft_size = q, .25
    kit.area('door', (4.6, -1.7, 2.3), (-.8, .2, 1.3), (.7, 1.5), 30 * g('fill'), (.46, .66, .78), 110)  # behind the eye, so that a back is not a hole
    hall.haze((-6.3, -2.9, -.1), (5., 2.9, 3.9), g('haze', .010), g=.35)
    return M


EYE = ((3.05, -2.25, 1.60), (-.62, .72, 1.20), 29, 2.4, (-.2, .6, 1.35))
FOLK = [('b-gun', -2.05, .60, 118, 0, dict(jacket=(.030, .040, .034), trousers=(.030, .030, .028))),   # Tamune, alone, an elbow on the counter
        ('b-raein', -.28, .40, 66, 0, dict(jacket=(.085, .050, .026), trousers=(.034, .034, .036))),   # Raein, a cup in the hand
        ('b-dam', 1.08, .40, -12, 0, dict(jacket=(.028, .036, .046), trousers=(.030, .030, .034))),     # Brenwyn, arms folded, the counter at the back
        ('b-keep', -.42, 1.76, 10, 0, dict(jacket=(.075, .066, .050), trousers=(.03, .03, .03)))]     # the keeper, behind the counter
KOA = ('b-koa', -3.02, -1.02, 66, 0, dict(jacket=(.022, .023, .026), trousers=(.020, .020, .022)))
# bar-empty: the same without the stranger. Only the corner of it is needed: --crop, then `rooms.py patch`
SHOTS = {'bar': dict(cam=EYE, people=[*FOLK, KOA], expo=1.05), 'bar-empty': dict(cam=EYE, people=FOLK, expo=1.05)}
