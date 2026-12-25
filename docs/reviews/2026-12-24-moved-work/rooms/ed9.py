exec(open('/tmp/claude-0/s/709436638306/scratchpad/dark/ed7.py').read().split("go('mat.py'")[0])
s=open(R+'nmb.py').read()
def r(a,b):
    global s
    assert a in s,a
    s=s.replace(a,b,1)
r("""which hold the liquid in its shape. All light comes from one slit
in the bow wall, where a star stands.""","""which hold the liquid in its shape. The hall is high, plain and dark. One tall
opening in the bow wall lets in all the light: a hard warm beam of the star, and the soft cold light of the planet below.""")
r("SLIT = dict(x=8.8, y=-.75, w=.50, z0=.55, z1=4.05)","SLIT = dict(x=9.6, y=-1.05, w=1.30, z0=.42, z1=7.4)")
# the shell
a=s.index("    half = [(3.35, 0)");b=s.index("    # one point more in each bend")
s=s[:a]+"""    half = [(4.1, 0), (4.42, 1.15), (4.42, 6.1), (3.5, 7.9), (0, 8.5)]
    path = np.array(half + [(-y - .9, z) for y, z in half[::-1][1:]])
"""+s[b:]
r("xs = np.arange(-7.6, 8.6, 1.35)","xs = np.arange(-7.6, 9.4, 2.7)")
r("np.arange(.12, L[-1], .19)","np.arange(.12, L[-1], .38)")
r("kit.band('hull', path, -.62, -.52, 0, -8.6, 8.9,","kit.band('hull', path, -.62, -.52, 0, -8.6, 9.7,")
r("    seg = np.linspace(0, 1, 15)\n","")
r("    pb, fb = kit.Bag(), kit.Bag()\n    for i, x in enumerate(xs[:-1]):","""    pb, fb, big = kit.Bag(), kit.Bag(), kit.Bag()
    # large calm plates on the wall; all small parts stand together in one low belt
    low = [0, .32, .62, .92, 1.19]
    seg = np.array(low + [1.19 + 2.45, 1.19 + 4.95, 8.3, L[-1] / 2])
    seg = np.concatenate([seg, (L[-1] - seg)[::-1][1:]]) / L[-1]
    for i, x in enumerate(np.repeat(xs[:-1], 2)):
        x = x + 1.35 * (i % 2)""")
r("            m = (a + c) / 2 + nrm * depth\n            ln = np.linalg.norm(c - a)\n","""            ln = np.linalg.norm(c - a)
            if ln > .5:
                if i % 2 == 0:
                    big.box((x + 1.35, *((a + c) / 2 + nrm * -.30)), (2.66, ln, .05), (ang, 0, 0))
                continue
            m = (a + c) / 2 + nrm * depth
""")
r("    pb.make('panels', M['panel'], .005)","    pb.make('panels', M['panel'], .005)\n    big.make('plates', M['plate'], .008)")
r("(9, -4.6, 0), (9, 3.9, 0), (-9, 3.9, 0)], [[0, 1, 2, 3]], M['floor'])","""(9.7, -5.6, 0), (9.7, 4.7, 0), (-9, 4.7, 0)], [[0, 1, 2, 3]], M['floor'])
    # a grated channel in the floor, with the light of the deck below in it
    b = kit.Bag()
    for x in np.arange(-6.0, 9.4, .036):
        b.box((x, -3.35, .012), (.007, .60, .024))
    for y in (-3.655, -3.5, -3.35, -3.2, -3.045):
        b.box((1.7, y, .010), (15.4, .010, .020))
    for x in np.arange(-6.0, 9.4, 1.35):
        b.box((x, -3.35, .015), (.040, .66, .030))
    b.make('grate', M['steel'])
    kit.mesh('below', [(-6, -3.65, .003), (9.4, -3.65, .003), (9.4, -3.05, .003), (-6, -3.05, .003)], [[0, 1, 2, 3]], M['below'])""")
r("(-9, -4.6, 0)","(-9, -5.6, 0)")
r("for y in (3.03, -3.93):","for y in (3.86, -4.76):");r("for y in (2.72, -3.62):","for y in (3.55, -4.45):")
r("np.arange(-7.6, 8.4, .675)","np.arange(-7.6, 9.3, .675)")
# bow
a=s.index("    b = kit.Bag()\n    for a, c in ((-5.2, y - w)");b=s.index("def hull(kind")
s=s[:a]+"""    b = kit.Bag()
    for a, c in ((-6.4, y - w), (y + w, 5.5)):
        for z0_, z1_ in ((-.2, 2.9), (2.914, 5.9), (5.914, 9.4)):  # courses of stone, each as high as two people
            b.box((x + .55, (a + c) / 2, (z0_ + z1_) / 2), (1.1, c - a, z1_ - z0_))
    b.box((x + .55, y, z0 / 2 - .1), (1.1, 2 * w - .01, z0 + .2))
    b.box((x + .55, y, z1 + 1.2), (1.1, 2 * w - .01, 2.4))
    b.make('bow', M['stone'], .012)
    b = kit.Bag()  # the frame of the glass, deep in the wall
    for d in (-1, 1):
        b.box((x + .80, y + d * (w - .035), (z0 + z1) / 2), (.16, .07, z1 - z0))
    for z in (z0 + .04, 2.55, 5.0, z1 - .04):
        b.box((x + .80, y, z), (.12, 2 * w, .055))
    b.box((x + .82, y + .0, (z0 + z1) / 2), (.07, .035, z1 - z0))
    b.make('window', M['frame'], .006)
    o = kit.mesh('planet', [(70, -45, -30), (70, 45, -30), (70, 45, 45), (70, -45, 45)], [[0, 1, 2, 3]], M['planet'])
    o.visible_diffuse = o.visible_volume_scatter = o.visible_shadow = False


"""+s[b:]
r("(x + .12, -.45 + e * 1.15, 4.15), .024, n=14)","(x + .12, -.45 + e * 1.7, 8.2), .020, n=14)")
r("(x + rng.uniform(-1.1, 1.1), -.45 + e * rng.uniform(1.7, 2.9), rng.uniform(3.25, 3.9)), rng.uniform(.15, .65)","(x + rng.uniform(-1.6, 1.6), -.45 + e * rng.uniform(2.2, 3.9), rng.uniform(5.6, 7.6)), rng.uniform(.15, .9)")
r("for i in range(34):","for i in range(16):")
r("star=m.light('star', (1., .90, .76), 9.)","planet=m.planet(), below=m.light('below', (1., .62, .30), .35), plate=m.metal('plate', (.034, .035, .037), rough=.46, wear=.12, dirt=.5, scale=.35)")
# lights
r("190 * g('star')","0 * g('star')") if "190 * g('star')" in s else None
a=s.index("    # the star: one hard beam");b=s.index("    l = bpy.data.lights.new('sun', 'SUN')")
s=s[:a]+"""    # the planet: soft and cold, from the opening; the star: one hard warm beam through it
    a = kit.area('sky', (s['x'] + .62, s['y'], zc), (-4, .6, .9), (s['w'], s['z1'] - s['z0']), 330 * g('star'), (.42, .68, 1.), 120)
    a.visible_glossy = False
"""+s[b:]
r("55 * g('key')","42 * g('key')");r("g('sy', .060), g('sz', -.165)","g('sy', .095), g('sz', -.19)");r("(1., .85, .69)","(1., .80, .58)")
r("b.box((0.2, -.45, 2.4), (18.4, 9.2, 5.2))","b.box((.55, -.45, 4.2), (18.2, 9.6, 8.8))")
r("cam=((-3.75, -2.20, 1.80), (1.35, -.52, 1.20), 45,","cam=((-4.30, -2.45, 1.62), (1.45, -.62, 1.62), 38,")
open(R+'nmb.py','w').write(s)
s=open(R+'mat.py').read()
r("def nevenite(power=6.):",'''def planet(power=3.4):
    """the near planet behind the glass, on a plane 70 m away: a tilted horizon, a thin bright band of air, clouds with shadows"""
    t = Tree('planet')
    x, y, z = t.xyz(t.n('NewGeometry', 0))
    # height over the horizon in metres on the plane; the horizon is part of a circle of 90 m
    cy, cz = 14., -78.5
    d = t.math('SUBTRACT', t.n('VectorMath', 1, {'operation': 'LENGTH'}, i0=t.n('CombineXYZ', X=t.math('SUBTRACT', y, cy), Y=t.math('SUBTRACT', z, cz))), 90.)
    far = t.math('MULTIPLY', d, -1.)
    sq = t.math('POWER', t.math('MAXIMUM', far, .001), .55)  # near the horizon the clouds lie closer together
    p = t.n('CombineXYZ', X=t.math('MULTIPLY', y, .16), Y=t.math('MULTIPLY', sq, 1.25), Z=0.)
    n = t.noise(p, 1.5, 9, .62, warp=.6)
    n2 = t.noise(t.n('VectorMath', 0, {'operation': 'ADD'}, i0=p, i1=(.05, .035, 0)), 1.5, 9, .62, warp=.6)
    cloud = t.step(.50, .66, n)
    lit = t.math('ADD', .62, t.math('MULTIPLY', t.math('SUBTRACT', n, n2), 5.), clamp=True)
    sea = t.mix(t.step(0, 13, far), (.20, .46, .78), (.018, .085, .20))
    col = t.mix(cloud, sea, t.mix(lit, (.10, .20, .36), (.95, .93, .88)))
    air = t.math('MULTIPLY', t.step(2.4, 0., far), .85)
    col = t.mix(air, col, (.50, .78, 1.))
    out = t.math('EXPONENT', t.math('MULTIPLY', t.math('MAXIMUM', d, 0.), -2.2))
    space = t.mix(out, (0., 0., 0.), (.22, .52, 1.))
    col = t.mix(t.step(-.05, .05, d), col, space)
    t.put(t.out.inputs[0], t.n('Emission', Color=col, Strength=power))
    t.m.cycles.emission_sampling = 'NONE'
    return t.m


def nevenite(power=6.):''')
open(R+'mat.py','w').write(s)
s=open(R+'shoot.py').read();r("('star', 'haze',","('planet', 'below', 'haze',");open(R+'shoot.py','w').write(s)
