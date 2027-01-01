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
    kit.tube('neck', [at + [0, 0, 1.88], at + [.05, -.02, 2.12], at + [.32, -.05, 2.26], at + [.72, -.05, 2.18], at + [1.02, 0, 2.04], at + [1.19, 0, 1.93]], .046, copper)
    t = np.linspace(0, 7 * 2 * np.pi, 220)
    kit.tube('coil', [(at[0] + 1.02 + .17 * np.cos(k), at[1] + .17 * np.sin(k), 1.93 - .105 * k / (2 * np.pi)) for k in t], .017, copper, 2)
    b = kit.Bag()
    b.rod(at + [1.02, .18, 1.02], at + [1.02, .18, 2.00], .014, n=12)
    b.rod(at + [1.02, .18, 1.93], at + [1.19, 0, 1.93], .010, n=10)
    b.rod(at + [1.02, .18, 1.24], at + [1.19, 0, 1.24], .010, n=10)
    b.make('coil-stand', steel, smooth=True)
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
    f = kit.area('fire', at + [0, -.36, .36], at + [.4, -2.4, .45], (.58, .34), 52 * g('fire'), (1., .44, .14), 145)
    o, l = hall.lamp('POINT', 'on the copper', 26 * g('fire'), (1., .52, .22))
    o.location, l.shadow_soft_size = tuple(at + [.25, -.55, .75]), .10
    f.data.volume_factor = l.volume_factor = .12  # or the smoke right before the door is brighter than the fire in it


def shelves(at, wood, steel, glass, rng):
    """three boards between two struts, each with a rail that keeps the bottles there when the tank is moved. No two bottles are alike, and some lean"""
    at = np.asarray(at, float)
    b, r, c = kit.Bag(), kit.Bag(), [kit.Bag() for _ in glass]
    for j in range(3):
        b.box(at + [.60, .0, j * .37 - .015], (1.42, .20, .028), (0, .006 * rng.normal(), 0))
        for y, z in ((-.105, .055), (-.105, .10)):
            r.rod(at + [-.10, y, j * .37 + z], at + [1.30, y, j * .37 + z], .0055, n=8)
        for x in (-.10, .37, .84, 1.30):
            r.rod(at + [x, -.105, j * .37 - .02], at + [x, -.105, j * .37 + .105], .006, n=8)
        x = -.04
        while x < 1.22:
            w, h = rng.uniform(.030, .050), rng.uniform(.17, .29)
            if rng.random() < .86:
                k, neck, y = rng.integers(len(glass)), rng.uniform(.28, .42), rng.uniform(-.045, .05)
                lean = np.array([rng.normal() * .035, rng.normal() * .02, 1.])
                sh = rng.uniform(.50, .74)
                c[k].lathe(at + [x, y, j * .37], lean / np.linalg.norm(lean), [(0, w * .9), (.008, w), (h * sh, w), (h * (sh + .12), w * neck), (h * .95, w * neck * .8), (h * .96, w * neck * 1.1), (h, w * neck * 1.1), (h, .002)], 26)
            x += w * 2 + rng.uniform(.004, .05)
    for e in (-.115, 1.315):
        r.rod(at + [e, .09, -.45], at + [e, .09, 1.15], .018, n=12)
    b.make('shelves', wood, .003)
    r.make('rails', steel, smooth=True)
    for k, m in zip(c, glass):
        if k.n:
            k.make('bottles', m, smooth=True)


def drum(at, h, wood, steel, cup, glass, rng, load=3):
    """a cable drum on its side: the table of whoever finds no place at the counter. What was eaten and drunk still stands on it"""
    at = np.asarray(at, float)
    b = kit.Bag()
    for z in (.02, h - .045):
        for k in range(7):  # boards, sawn round
            y = -.33 + k * .11
            half = np.sqrt(max(.01, .385 ** 2 - max(abs(y) - .02, 0) ** 2))
            b.box(at + [0, y, z + .02 + .002 * rng.normal()], (2 * half, .104, .040))
    b.make('drum', wood, .005)
    b = kit.Bag()
    b.lathe(at + [0, 0, .06], (0, 0, 1), [(0, .16), (h - .1, .16)], 40)
    b.lathe(at + [0, 0, h - .006], (0, 0, 1), [(0, .05), (.008, .05), (.008, .025), (0, .022)], 24)
    b.make('drum core', steel, smooth=True)
    c, p, g = kit.Bag(), kit.Bag(), kit.Bag()
    for k in range(load):
        a = rng.uniform(0, 6.28)
        q = at + [np.cos(a) * .20, np.sin(a) * .20, h]
        c.lathe(q, (0, 0, 1), [(0, .030), (.004, .033), (.085, .038), (.086, .036), (.008, .030), (.008, .001)], 28)
    for k in range(2):
        a = rng.uniform(0, 6.28)
        p.lathe(at + [np.cos(a) * .16, np.sin(a) * .16, h + k * .012], (rng.normal() * .03, 0, 1), [(0, .05), (.004, .07), (.014, .105), (.017, .105), (.007, .068), (.006, .001)], 40)
    g.lathe(at + [.02, .05, h], (0, 0, 1), [(0, .036), (.01, .040), (.15, .040), (.19, .016), (.25, .014), (.255, .018), (.265, .018), (.265, .001)], 28)
    c.make('drum cups', cup, smooth=True)
    p.make('plates', steel, smooth=True)
    g.make('drum bottle', glass, smooth=True)


def stool(at, h, steel, wood):
    at = np.asarray(at, float)
    b, w = kit.Bag(), kit.Bag()
    for a in np.radians([45, 135, 225, 315]):
        b.rod(at + [np.cos(a) * .20, np.sin(a) * .20, 0], at + [np.cos(a) * .12, np.sin(a) * .12, h - .03], .013, n=12)
    b.rod(at, at + [0, 0, .01], .01, n=8)
    for k in np.linspace(0, 2 * np.pi, 25)[:-1]:
        r = .20 - .08 * .27 / h
        b.rod(at + [np.cos(k) * r, np.sin(k) * r, .27], at + [np.cos(k + .27) * r, np.sin(k + .27) * r, .27], .010, n=8)
    w.lathe(at + [0, 0, h - .035], (0, 0, 1), [(0, .150), (.005, .165), (.028, .165), (.036, .150), (.034, .001)], 40)
    b.make('stool', steel, smooth=True)
    w.make('seat', wood, smooth=True)


def coat(at, turn, m, rng):
    """a coat that somebody threw over the back of a chair: cloth that falls over a bar and hangs"""
    import bpy
    at = np.asarray(at, float)
    c, s = np.cos(turn), np.sin(turn)
    T = lambda P: at + np.stack([P[..., 0] * c - P[..., 1] * s, P[..., 0] * s + P[..., 1] * c, P[..., 2]], -1)
    U, W = np.meshgrid(np.linspace(-.27, .27, 26), np.linspace(-.50, .42, 44), indexing='ij')
    P = T(np.stack([U * (1 + .22 * np.abs(W)) + .015 * np.sin(W * 9), W, .99 + .012 * np.sin(U * 21) + .010 * np.sin(W * 13 + U * 6)], -1))
    o = kit.grid('coat', P[..., 0], P[..., 1], P[..., 2], m)
    a = o.data.attributes.new('rest', 'FLOAT_VECTOR', 'POINT')
    a.data.foreach_set('vector', np.stack([U, W * 0 + .1, W], -1).reshape(-1, 3).astype(np.float32).ravel())
    walls = [kit.tube('chair back', [T(np.array([x, .02 * np.cos(x * 6), .96 - .02 * np.cos(x * 6)])) for x in np.linspace(-.21, .21, 7)], .020, m)]
    bpy.context.view_layer.update()
    b = kit.Bag()
    for x, y in ((-.21, 0), (.21, 0), (-.19, -.40), (.19, -.40)):
        b.rod(T(np.array([x, y, 0.])), T(np.array([x, y * .98, .96 if y == 0 else .46])), .013, n=12)
    b.box(T(np.array([0, -.20, .465])), (.44, .44, .03), (0, 0, turn))
    seat = b.make('chair', m, .004)
    bar = kit.Bag()
    bar.rod(T(np.array([-.25, 0, .955])), T(np.array([.25, 0, .955])), .024, n=16)
    solid = bar.make('bar', m)
    for w in (solid, seat):
        w.modifiers.new('c', 'COLLISION')
        w.collision.thickness_outer, w.collision.cloth_friction = .006, 30
    k = o.modifiers.new('cloth', 'CLOTH')
    q = k.settings
    q.quality, q.mass, q.tension_stiffness, q.bending_stiffness, q.air_damping = 5, .5, 15, 1.2, 2.
    k.collision_settings.distance_min = .006
    k.point_cache.frame_end = 50
    sc = bpy.context.scene
    for f in range(1, 51):
        sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    n = np.empty(len(o.data.vertices) * 3, np.float32)
    o.evaluated_get(dg).data.vertices.foreach_get('co', n)
    o.modifiers.clear()
    o.data.vertices.foreach_set('co', n)
    for w in (solid, seat):
        w.modifiers.clear()
    sc.frame_set(1)
    k = o.modifiers.new('thick', 'SOLIDIFY')
    k.thickness = .006
    k = o.modifiers.new('fine', 'SUBSURF')
    k.levels = k.render_levels = 2
    del walls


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
    shelves((.42, 2.22, 1.24), wood, steel, glass, rng)
    drum((-2.44, -1.28, 0), .74, wood, frame, cup, glass[1], rng, 1)
    drum((-3.22, -.02, 0), .74, wood, frame, cup, glass[0], rng, 4)
    stool((-3.02, -1.02, 0), .45, steel, wood)
    stool((-2.72, -.36, 0), .45, steel, wood)
    stool((1.27, .30, 0), .74, steel, wood)
    coat((2.02, .28, 0), 2.75, mat.knit('thrown', (.050, .040, .028), .4), rng)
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
    for k, (x, y, z, w) in enumerate([(.10, 1.34, 2.08, 120), (-2.12, 1.02, 2.00, 70)]):  # behind the heads: they get a rim of light, the faces stay in half shadow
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
    kit.area('door', (4.6, -1.7, 2.3), (-.8, .2, 1.3), (.7, 1.5), 34 * g('fill'), (.46, .66, .78), 110)  # behind the eye, so that a back is not a hole
    kit.area('corner-rim', (-4.2, -.4, 2.05), (-2.9, -.65, 1.05), (.6, .7), 18 * g('cold'), (.48, .74, .86), 100).visible_glossy = False  # cold window rim separating Koa and the corner group
    hall.haze((-6.3, -2.9, -.1), (5., 2.9, 3.9), g('haze', .0045), g=.35)
    return M


EYE = ((3.05, -2.25, 1.60), (-.62, .72, 1.20), 29, 5.6, (-.2, .55, 1.42))
FOLK = [('b-gun', -2.74, .46, 82, 0, dict(jacket=(.034, .046, .036), trousers=(.030, .030, .028), dust=.16, rub=.25)),   # Tamune, over the counter to
        ('b-mate', -1.62, .46, 258, 0, dict(jacket=(.060, .034, .020), trousers=(.022, .022, .026), dust=.20, rub=.30)),     # one of her gunners, his back to us
        ('b-raein', -.34, .42, 98, 0, dict(jacket=(.052, .036, .022), trousers=(.026, .026, .030), dust=.15, rub=.30)),     # Raein in natural 3/4 profile toward Brenwyn
        ('b-dam', 1.27, .34, 196, 0, dict(jacket=(.020, .030, .044), trousers=(.024, .022, .022), dust=.14, rub=.30)),      # Brenwyn on her stool
        ('b-keep', -.30, 1.82, -34, 0, dict(jacket=(.090, .080, .062), trousers=(.03, .03, .03), dust=.10, rub=.2)),
        ('b-laugh', -3.52, .30, 40, 0, dict(jacket=(.040, .024, .020), trousers=(.02, .02, .02))),
        ('b-lean', -3.60, -.30, 112, 0, dict(jacket=(.026, .030, .026), trousers=(.02, .02, .02))),
        ('b-low', -2.72, -.36, 236, 0, dict(jacket=(.030, .030, .036), trousers=(.02, .02, .02)))]
KOA = ('b-koa', -3.02, -1.02, 66, 0, dict(jacket=(.024, .025, .028), trousers=(.020, .020, .022), dust=.12))
# bar-empty: the same without the stranger. Only the corner of it is needed: --crop, then `rooms.py patch`
SHOTS = {'bar': dict(cam=EYE, people=[*FOLK, KOA], expo=1.05), 'bar-empty': dict(cam=EYE, people=FOLK, expo=1.05)}
