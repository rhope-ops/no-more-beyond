"""Materials of the rooms and people, all made from numbers (no picture files). Each one has wear, dust and an uneven gloss.
`Tree` is a short way to write shader nodes: every call gives back a socket that the next call can take."""
import bpy

CLAY = False  # the grey studies: everything gets one grey, except light


class Tree:
    def __init__(s, name):
        s.m = bpy.data.materials.new(name)
        s.m.use_nodes = True
        s.t = s.m.node_tree
        s.t.nodes.clear()
        s.out = s.t.nodes.new('ShaderNodeOutputMaterial')

    def put(s, sock, v):
        if v is None:
            return
        if hasattr(v, 'is_output'):
            s.t.links.new(v, sock)
        elif sock.type == 'RGBA' and not hasattr(v, '__len__'):
            sock.default_value = (v, v, v, 1)
        elif sock.type == 'RGBA' and len(v) == 3:
            sock.default_value = (*v, 1)
        elif sock.type == 'VECTOR' and not hasattr(v, '__len__'):
            sock.default_value = (v, v, v)
        else:
            sock.default_value = v

    def n(s, kind, out=0, props=None, **inputs):
        q = s.t.nodes.new('ShaderNode' + kind)
        for k, v in (props or {}).items():
            setattr(q, k, v)
        for k, v in inputs.items():
            s.put(q.inputs[int(k[1:])] if k[0] == 'i' and k[1:].isdigit() else q.inputs[k.replace('_', ' ')], v)
        return q.outputs[out]

    def math(s, op, a, b=0., c=None, clamp=False):
        q = s.t.nodes.new('ShaderNodeMath')
        q.operation = op
        q.use_clamp = clamp
        for i, v in enumerate((a, b, c)):
            if v is not None:
                s.put(q.inputs[i], v)
        return q.outputs[0]

    def step(s, a, b, x):
        """0 at a, 1 at b, smooth between"""
        return s.n('MapRange', props={'interpolation_type': 'SMOOTHSTEP'}, Value=x, From_Min=a, From_Max=b)

    def attr(s, name, out=2):
        """out 0 colour, 1 vector, 2 number"""
        return s.n('Attribute', out, {'attribute_name': name})

    def noise(s, vec, scale, detail=4., rough=.55, out=0, warp=0.):
        return s.n('TexNoise', out, Vector=vec, Scale=scale, Detail=detail, Roughness=rough, Distortion=warp)

    def cells(s, vec, scale, feature='F1', out=0, rnd=1.):
        return s.n('TexVoronoi', out, {'feature': feature}, Vector=vec, Scale=scale, Randomness=rnd)

    def scale(s, vec, k):
        return s.n('VectorMath', 0, {'operation': 'MULTIPLY'}, i0=vec, i1=k)

    def xyz(s, vec):
        q = s.t.nodes.new('ShaderNodeSeparateXYZ')
        s.put(q.inputs[0], vec)
        return q.outputs

    def mix(s, f, a, b, blend='MIX'):
        q = s.t.nodes.new('ShaderNodeMix')
        q.data_type = 'RGBA'
        q.blend_type = blend
        s.put(q.inputs[0], f)
        s.put(q.inputs[6], a)
        s.put(q.inputs[7], b)
        return q.outputs[2]

    def bump(s, h, dist, strength=1., normal=None):
        return s.n('Bump', Height=h, Distance=dist, Strength=strength, Normal=normal)

    def bsdf(s, **k):
        return s.n('BsdfPrincipled', **k)

    def end(s, surface, volume=None):
        s.put(s.out.inputs[0], surface)
        if volume is not None:
            s.put(s.out.inputs[1], volume)
        if CLAY and volume is None:
            s.put(s.out.inputs[0], s.bsdf(Base_Color=(.18, .18, .18), Roughness=.6))
        return s.m


def edge(t, x, at, w):
    """1 on the line x = at, 0 at the distance w"""
    return t.step(w, w * .2, t.math('ABSOLUTE', t.math('SUBTRACT', x, at)))


def skin(L, glove=None):
    t = Tree('skin')
    p = t.attr('rest', 1)
    lip, nail, hand, ear = t.attr('lip'), t.attr('nail'), t.attr('hand'), t.attr('ear')
    col = t.attr('Col', 0)
    pore = t.cells(p, 620)
    cell = t.cells(p, 900, 'DISTANCE_TO_EDGE')
    fine = t.cells(p, 1700, 'DISTANCE_TO_EDGE')
    big = t.noise(p, 38, 5)
    mid = t.noise(p, 170, 4)
    # blood near the surface, and paler or yellower places between
    col = t.mix(t.math('MULTIPLY', t.step(.50, .72, big), .20), col, t.mix(1., col, (1.12, .74, .70), 'MULTIPLY'))
    col = t.mix(t.math('MULTIPLY', t.step(.52, .36, big), .25), col, t.mix(1., col, (1.02, 1.04, .84), 'MULTIPLY'))
    col = t.mix(t.math('MULTIPLY', t.step(.56, .74, mid), .28), col, t.mix(1., col, (.86, .66, .60), 'MULTIPLY'))
    spots = t.math('MULTIPLY', t.step(.16, .05, t.cells(p, 95)), t.step(.62, .70, t.cells(p, 95, out=1)))
    col = t.mix(t.math('MULTIPLY', spots, .45), col, t.mix(1., col, (.55, .38, .30), 'MULTIPLY'))
    col = t.mix(t.math('MULTIPLY', t.step(.30, .02, pore), .22), col, t.mix(1., col, (.6, .45, .4), 'MULTIPLY'))
    col = t.mix(t.math('MULTIPLY', nail, .55), col, (.52, .33, .27) if sum(L['skin']) > .6 else (.30, .17, .13))
    h = t.math('ADD', t.math('MULTIPLY', t.step(0, .22, cell), .55), t.math('MULTIPLY', t.step(0, .25, fine), .22))
    h = t.math('SUBTRACT', h, t.math('MULTIPLY', t.step(.36, .05, pore), .65))
    h = t.math('ADD', h, t.math('MULTIPLY', mid, .45))
    crease = t.noise(t.scale(p, (1, 1, .12)), 900, 3)
    h = t.math('ADD', h, t.math('MULTIPLY', t.math('MULTIPLY', crease, lip), 2.2))
    h = t.math('MULTIPLY', h, t.math('SUBTRACT', 1., t.math('MULTIPLY', nail, .93)))
    rough = t.math('ADD', .36, t.math('MULTIPLY', t.noise(p, 60, 4), .22))
    rough = t.math('ADD', rough, t.math('MULTIPLY', hand, .08))
    rough = t.math('SUBTRACT', rough, t.math('ADD', t.math('MULTIPLY', lip, .13), t.math('MULTIPLY', nail, .22)))
    wet = t.math('MULTIPLY', t.step(.44, .66, t.noise(p, 26, 3)), .30)
    s = t.bsdf(Base_Color=col, Roughness=rough, Specular_IOR_Level=.42, Subsurface_Weight=t.math('SUBTRACT', 1., t.math('MULTIPLY', ear, .0)),
               Subsurface_Radius=(1., .46, .29), Subsurface_Scale=.0005 + .0021 * L['skin'][0], Normal=t.bump(h, .00022, .8), Coat_Weight=wet, Coat_Roughness=.30)
    if glove:
        q = t.noise(p, 420, 5)
        g = t.math('ADD', t.math('MULTIPLY', q, .5), t.step(0, .2, t.cells(p, 520, 'DISTANCE_TO_EDGE')))
        gl = t.bsdf(Base_Color=t.mix(t.noise(p, 40), (.010, .009, .009), (.030, .027, .025)), Roughness=t.math('ADD', .34, t.math('MULTIPLY', q, .3)), Normal=t.bump(g, .0004, .7))
        s = t.n('MixShader', i0=t.attr('glove'), i1=s, i2=gl)
    return t.end(s)


def hair(L):
    t = Tree('hair')
    c = L.get('hair', (.02, .015, .01))
    k = t.attr('tint')
    col = t.mix(k, [v * .55 for v in c], [min(1, v * 1.7) for v in c])
    g = L.get('grey', 0)
    if g:
        col = t.mix(t.step(g + .03, g - .03, t.math('FRACT', t.math('MULTIPLY', k, 7.31))), col, (.50, .48, .45))
    if CLAY:
        return t.end(t.bsdf(Base_Color=.1))
    s = t.n('BsdfHairPrincipled', props={'model': 'CHIANG', 'parametrization': 'COLOR'}, Color=col, Roughness=.28, Radial_Roughness=.45, Coat=.05, IOR=1.55, Random_Roughness=.3)
    return t.end(s)


def eye(L):
    t = Tree('eye')
    q = t.attr('iris', 1)
    r = t.n('VectorMath', 1, {'operation': 'LENGTH'}, i0=q)
    d = t.n('VectorMath', 0, {'operation': 'NORMALIZE'}, i0=q)
    fib = t.noise(t.n('VectorMath', 0, {'operation': 'ADD'}, i0=t.scale(d, 9.), i1=t.scale(q, .7)), 2.6, 5, .65)
    c = L.get('iris', (.09, .05, .025))
    col = t.mix(t.step(.35, .68, fib), [v * .30 for v in c], [min(1, v * 2.6) for v in c])
    col = t.mix(t.math('MULTIPLY', t.step(.62, .36, r), .55), col, t.mix(1., col, (1.7, 1.15, .7), 'MULTIPLY'))
    col = t.mix(t.step(.80, 1.0, r), col, (.012, .010, .010))
    col = t.mix(t.step(.40, .36, r), col, (.0012, .001, .001))
    v = t.step(.030, .0, t.cells(t.n('VectorMath', 0, {'operation': 'ADD'}, i0=q, i1=t.scale(t.noise(q, 2.2, 3, out=1), .8)), 2.1, 'DISTANCE_TO_EDGE'))
    white = t.mix(t.math('MULTIPLY', t.math('MULTIPLY', v, t.step(1.2, 2.4, r)), .45), (.50, .455, .42), (.42, .13, .10))
    white = t.mix(t.step(1.5, 2.6, r), white, (.42, .29, .25))
    col = t.mix(t.step(.97, 1.10, r), col, white)
    return t.end(t.bsdf(Base_Color=col, Roughness=.5, Subsurface_Weight=t.math('MULTIPLY', t.step(1., 1.2, r), .6), Subsurface_Radius=(1, .5, .35), Subsurface_Scale=.0015, Specular_IOR_Level=.2))


def wet():
    t = Tree('wet')
    g = t.bsdf(Base_Color=(1, 1, 1), Transmission_Weight=1., Roughness=.02, IOR=1.36)
    m = t.n('MixShader', i0=t.math('MAXIMUM', t.n('LightPath', 1), t.n('LightPath', 2)), i1=g, i2=t.n('BsdfTransparent'))
    if CLAY:
        m = t.n('BsdfTransparent')
        t.put(t.out.inputs[0], m)
        return t.m
    return t.end(m)


def cloth(kind, W, at):
    """heavy twill or wool: weave, seams with stitches, dust, rubbed edges. at: heights of neck, hip, knee, belt at rest"""
    t = Tree(kind)
    p = t.attr('rest', 1)
    x, y, z = t.xyz(p)
    arm, leg, hollow = t.attr('arm'), t.attr('leg'), t.attr('hollow')
    front = t.step(-.01, -.04, y)
    body = t.step(.02, -.02, arm)
    base = W.get(kind, (.020, .020, .023))
    # twill: ribs that run at a slant, crossed by the weft
    u = t.math('ADD', t.math('ADD', x, y), t.math('MULTIPLY', z, 1.))
    k = W.get('rib', 520) * 6.283
    rib = t.math('SINE', t.math('MULTIPLY', u, k))
    weft = t.math('SINE', t.math('MULTIPLY', t.math('SUBTRACT', t.math('ADD', x, y), z), k * .9))
    weave = t.math('ADD', t.math('MULTIPLY', rib, .5), t.math('MULTIPLY', t.math('MULTIPLY', rib, weft), .35))
    fuzz = t.noise(p, 1400, 3)
    L = []  # seams: (a number that is 0 on the line, in metres; where it counts)
    side = t.math('ABSOLUTE', x)
    if kind == 'jacket':
        L += [(t.math('SUBTRACT', t.math('ABSOLUTE', t.math('SUBTRACT', x, .012)), .030), t.math('MULTIPLY', front, body)),
              (t.math('SUBTRACT', z, t.math('ADD', at['top'] - .125, t.math('MULTIPLY', side, -.12))), body),
              (t.math('MULTIPLY', t.math('SUBTRACT', arm, .06), .28), 1.), (t.math('MULTIPLY', t.math('SUBTRACT', arm, .80), .28), 1.), (t.math('MULTIPLY', t.math('SUBTRACT', arm, 1.24), .28), 1.), (t.math('MULTIPLY', t.math('SUBTRACT', arm, 1.86), .28), 1.),
              (t.math('SUBTRACT', z, at['belt'] - .01), body), (t.math('SUBTRACT', side, .115), t.math('MULTIPLY', body, t.step(at['top'] - .13, at['top'] - .15, z)))]
    else:
        L += [(t.math('MULTIPLY', t.math('SUBTRACT', leg, .74), .42), 1.), (t.math('MULTIPLY', t.math('SUBTRACT', leg, 1.22), .42), 1.), (y, 1.)]
    seam = 0.
    stitch = 0.
    run = t.math('SINE', t.math('MULTIPLY', t.math('ADD', t.math('ADD', x, z), y), 1150.))
    for d, on in L:
        a = t.math('ABSOLUTE', d)
        seam = t.math('MAXIMUM', seam, t.math('MULTIPLY', t.step(.0030, .0004, a), on))
        s = t.step(.0011, .0004, t.math('ABSOLUTE', t.math('SUBTRACT', a, .0065)))
        stitch = t.math('MAXIMUM', stitch, t.math('MULTIPLY', t.math('MULTIPLY', s, on), t.step(-.2, .2, run)))
    big = t.noise(p, 9, 5, .6)
    pucker = t.noise(t.scale(p, (1, 1, 1)), 70, 3)
    h = t.math('ADD', t.math('MULTIPLY', weave, .00016), t.math('MULTIPLY', fuzz, .00018))
    h = t.math('SUBTRACT', h, t.math('MULTIPLY', seam, .0016))
    h = t.math('ADD', h, t.math('MULTIPLY', stitch, .0005))
    h = t.math('ADD', h, t.math('MULTIPLY', pucker, .0011))
    # small creases that the drape is too coarse to give
    for size, deep, warp in ((11, .0042, .5), (26, .0011, .8)):
        ridge = t.math('SUBTRACT', 1., t.math('ABSOLUTE', t.math('SUBTRACT', t.math('MULTIPLY', t.noise(t.scale(p, (1, 1, .55)), size, 3, warp=warp), 2.), 1.)))
        h = t.math('ADD', h, t.math('MULTIPLY', t.math('POWER', ridge, 2.2), deep))
    col = t.mix(t.step(.35, .7, big), [v * .85 for v in base], [v * 1.15 for v in base])
    if kind == 'jacket':  # parts of another cloth: a vest over a shirt, a shoulder piece, a band on the arm, rank as one wide and some thin bars high on the arm
        two = lambda c: t.mix(t.step(.35, .7, big), [v * .85 for v in c], [v * 1.15 for v in c])
        if W.get('vest'):  # the vest is the jacket colour, the sleeves of the shirt get this one
            col = t.mix(t.step(.055, .065, arm), col, two(W['vest']))
        if W.get('yoke'):
            col = t.mix(t.math('MULTIPLY', t.step(-.002, .002, t.math('SUBTRACT', z, t.math('ADD', at['top'] - .125, t.math('MULTIPLY', side, -.12)))), body), col, two(W['yoke']))
        within = lambda a, b: t.math('MULTIPLY', t.step(a - .004, a + .004, arm), t.step(b + .004, b - .004, arm))
        if W.get('band'):
            col = t.mix(within(.40, .62), col, two(W['band']))
        if W.get('rank'):
            for i in range(W['rank'][0]):
                a = .36 if i == 0 else .44 + i * .055
                col = t.mix(within(a, a + (.090 if i == 0 else .018)), col, W['rank'][1])
    col = t.mix(t.math('MULTIPLY', t.step(-.2, 1., weave), .5), col, t.mix(1., col, (1.6, 1.6, 1.6), 'MULTIPLY'))
    dust = t.math('MULTIPLY', t.math('MULTIPLY', t.step(.42, .75, t.noise(p, 23, 6, .7)), t.step(-.35, .5, hollow)), W.get('dust', .07))
    col = t.mix(dust, col, (.17, .155, .14))
    rub = t.math('MULTIPLY', t.math('MULTIPLY', t.step(-.12, -.6, hollow), t.step(.35, .65, t.noise(p, 130, 4))), W.get('rub', .12))
    col = t.mix(rub, col, [min(1, v * 3.2 + .02) for v in base])
    col = t.mix(t.math('MULTIPLY', stitch, .5), col, [v * 2.5 + .015 for v in base])
    col = t.mix(t.math('MULTIPLY', seam, .6), col, (.004, .004, .004))
    rough = t.math('SUBTRACT', W.get('rough', .92), t.math('MULTIPLY', rub, .5))
    return t.end(t.bsdf(Base_Color=col, Roughness=rough, Specular_IOR_Level=.35, Sheen_Weight=W.get('sheen', .25), Sheen_Roughness=.45, Sheen_Tint=(.8, .8, .85, 1), Normal=t.bump(h, 1., .9)))


def knit(name, c, fine=1.):
    """wool: ribs that run up, loops, fuzz, and pale dust in the hollows"""
    t = Tree(name)
    p = t.attr('rest', 1)
    x, y, z = t.xyz(p)
    turn = t.math('ARCTAN2', x, y)
    rib = t.math('SINE', t.math('MULTIPLY', turn, 74 * fine))
    loop = t.math('SINE', t.math('ADD', t.math('MULTIPLY', z, 1500 * fine), t.math('MULTIPLY', t.math('ABSOLUTE', rib), 2.4)))
    fuzz, big = t.noise(p, 1100, 4), t.noise(p, 30, 5)
    h = t.math('ADD', t.math('ADD', rib, t.math('MULTIPLY', loop, .35)), t.math('MULTIPLY', fuzz, .9))
    col = t.mix(t.step(-.9, .6, rib), [v * .45 for v in c], c)
    col = t.mix(t.math('MULTIPLY', t.step(.45, .75, big), .35), col, (.15, .135, .12))
    return t.end(t.bsdf(Base_Color=col, Roughness=.96, Specular_IOR_Level=.2, Sheen_Weight=.45, Sheen_Roughness=.5, Normal=t.bump(h, .0011, .9)))


def leather(c=(.02, .017, .015)):
    t = Tree('leather')
    p = t.attr('rest', 1)
    e = t.step(0, .2, t.cells(p, 1500, 'DISTANCE_TO_EDGE'))
    n = t.noise(p, 45, 5)
    return t.end(t.bsdf(Base_Color=t.mix(t.step(.5, .75, n), c, [v * 3 + .02 for v in c]), Roughness=t.math('ADD', .36, t.math('MULTIPLY', n, .35)), Normal=t.bump(t.math('ADD', e, t.math('MULTIPLY', n, 2.)), .00016, .6)))


def metal(name, base=(.03, .03, .033), bare=(.42, .40, .37), rough=.42, wear=.5, paint=True, dirt=.5, grain=(1, 1, 1), scale=1., rub=.45):
    """a painted or oxidised metal: rubbed bare at its edges, scratches, grease, dust from above. rub: how far the shine changes from spot to spot"""
    t = Tree(name)
    p = t.n('TexCoord', 3)
    geo = t.n('NewGeometry', 1)
    world = t.n('NewGeometry', 0)
    bev = t.n('Bevel', props={'samples': 4}, Radius=.006)
    e = t.math('SUBTRACT', 1., t.n('VectorMath', 1, {'operation': 'DOT_PRODUCT'}, i0=bev, i1=geo))
    n1, n2 = t.noise(world, 6 * scale, 6, .62), t.noise(world, 55 * scale, 5, .65)
    worn = t.step(.10, .30, t.math('ADD', t.math('MULTIPLY', e, 1.6 * wear), t.math('MULTIPLY', t.math('SUBTRACT', n2, .62), 1.1 * min(1., rub / .45))))
    chips = t.math('MULTIPLY', t.step(.70, .76, t.noise(world, 34 * scale, 8, .72)), t.math('MULTIPLY', t.step(.50, .68, n1), wear * min(1., rub / .45)))
    worn = t.math('MAXIMUM', worn, chips) if paint else t.math('MULTIPLY', worn, .4)
    lines = t.step(.018, .0, t.cells(t.scale(t.n('VectorRotate', Vector=world, Angle=.6, Axis=(.3, .5, .8)), (1, 9, 5)), 2.3 * scale, 'DISTANCE_TO_EDGE'))
    scratch = t.math('MULTIPLY', lines, t.step(.52, .66, t.noise(world, 3.1, 3)))
    col = t.mix(t.step(.3, .7, n1), [v * .7 for v in base], [v * 1.3 for v in base])
    col = t.mix(t.math('MULTIPLY', scratch, .5 * wear), col, [v * 2 + .03 for v in base])
    up = t.xyz(geo)[2]
    dust = t.math('MULTIPLY', t.math('MULTIPLY', t.step(.35, 1., up), t.step(.35, .75, t.noise(world, 14, 6, .7))), .42 * dirt)
    col = t.mix(worn, col, bare)
    col = t.mix(dust, col, (.13, .12, .11))
    grease = t.step(.52, .72, t.noise(t.scale(world, (1, 1, .35)), 4.2, 6, .6))
    r = t.math('ADD', rough, t.math('MULTIPLY', t.math('SUBTRACT', n2, .5), rub))
    r = t.math('SUBTRACT', r, t.math('MULTIPLY', grease, .16 * dirt))
    r = t.math('ADD', r, t.math('MULTIPLY', dust, .7))
    fine = t.noise(t.scale(p, grain), 380, 3)
    h = t.math('ADD', t.math('MULTIPLY', fine, min(.25, rub * .56)), t.math('ADD', t.math('MULTIPLY', n2, min(.5, rub * 1.12)), t.math('MULTIPLY', worn, -.6)))
    h = t.math('SUBTRACT', h, scratch)
    return t.end(t.bsdf(Base_Color=col, Metallic=t.math('MULTIPLY', worn, .95) if paint else .92, Roughness=t.math('MAXIMUM', r, .08), Normal=t.bump(h, .0006, .5)))


def stone(name='stone', base=(.022, .022, .025), rough=.30, slab=None, wet_=.5):
    """dark basalt: pores, pale veins, worn paths, joints between slabs"""
    t = Tree(name)
    w = t.n('NewGeometry', 0)
    x, y, z = t.xyz(w)
    n1, n2, n3 = t.noise(w, 1.3, 7, .6), t.noise(w, 24, 6, .65), t.noise(w, 160, 3)
    pit = t.math('MULTIPLY', t.step(.22, .08, t.cells(w, 130)), t.step(.5, .62, n2))
    col = t.mix(t.step(.35, .72, n2), [v * .75 for v in base], [v * 1.4 for v in base])
    col = t.mix(t.math('MULTIPLY', t.step(.45, .8, t.noise(w, 9, 7, .7)), .25), col, (.055, .050, .046))
    dust = t.math('MULTIPLY', t.step(.42, .85, t.noise(w, 13, 8, .74)), .15)
    col = t.mix(dust, col, (.10, .092, .085))
    smear = t.math('ADD', t.math('MULTIPLY', t.noise(t.scale(w, (.8, 7, 1)), 3.1, 7, .68), .6), t.math('MULTIPLY', t.noise(w, 19, 6, .7), .4))
    r = t.math('ADD', rough, t.math('MULTIPLY', t.math('SUBTRACT', .56, smear), wet_ * 1.6))
    r = t.math('ADD', r, t.math('ADD', t.math('MULTIPLY', dust, .6), t.math('MULTIPLY', n3, .08)))
    h = t.math('SUBTRACT', t.math('ADD', t.math('MULTIPLY', n2, .5), t.math('MULTIPLY', n3, .12)), t.math('MULTIPLY', pit, .8))
    if slab:
        a = t.math('ABSOLUTE', t.math('SUBTRACT', t.math('FRACT', t.math('DIVIDE', x, slab[0])), .5))
        b = t.math('ABSOLUTE', t.math('SUBTRACT', t.math('FRACT', t.math('DIVIDE', y, slab[1])), .5))
        j = t.math('MAXIMUM', t.step(.5 - .0035 / slab[0] * 2, .5 - .001 / slab[0], a), t.step(.5 - .0035 / slab[1] * 2, .5 - .001 / slab[1], b))
        h = t.math('SUBTRACT', h, t.math('MULTIPLY', j, 5.))
        col = t.mix(t.math('MULTIPLY', j, .85), col, (.004, .004, .004))
        idx = t.n('TexWhiteNoise', 0, {'noise_dimensions': '2D'}, Vector=t.n('VectorMath', 0, {'operation': 'FLOOR'}, i0=t.n('VectorMath', 0, {'operation': 'DIVIDE'}, i0=w, i1=(*slab, 1.))))
        r = t.math('ADD', r, t.math('MULTIPLY', t.math('SUBTRACT', idx, .5), .10))
        col = t.mix(t.math('MULTIPLY', idx, .35), col, t.mix(1., col, (1.7, 1.7, 1.8), 'MULTIPLY'))
    return t.end(t.bsdf(Base_Color=col, Roughness=t.math('MAXIMUM', r, .10), Specular_IOR_Level=.5, Normal=t.bump(h, .0012, .55)))


def table():
    """the blade: black stone, polished by hands along its blunt side; prints, rings of cups, fine scratches, dust in the light"""
    t = Tree('table')
    w = t.n('NewGeometry', 0)
    n2, n3 = t.noise(w, 26, 6, .65), t.noise(w, 5, 6, .6)
    col = t.mix(t.step(.4, .75, n2), (.006, .006, .007), (.020, .020, .022))
    smear = t.noise(t.scale(t.n('VectorRotate', Vector=w, Angle=.5), (1, 5, 1)), 8, 6, .66)
    prints = t.math('MULTIPLY', t.step(.028, .012, t.cells(w, 27)), t.step(.55, .75, t.cells(w, 27, out=1)))
    ridge = t.math('SINE', t.math('MULTIPLY', t.cells(w, 27), 260.))
    prints = t.math('MULTIPLY', prints, t.math('ADD', .6, t.math('MULTIPLY', ridge, .4)))
    c = t.cells(w, 1.9)
    ring = t.math('MULTIPLY', t.step(.004, .0012, t.math('ABSOLUTE', t.math('SUBTRACT', t.math('DIVIDE', c, 1.9), .040))), t.step(.4, .6, n2))
    hair_ = t.step(.010, .0, t.cells(t.scale(t.n('VectorRotate', Vector=w, Angle=1.1), (1, 16, 1)), 3.1, 'DISTANCE_TO_EDGE'))
    hair2 = t.step(.008, .0, t.cells(t.scale(t.n('VectorRotate', Vector=w, Angle=-.35), (1, 19, 1)), 4.3, 'DISTANCE_TO_EDGE'))
    scr = t.math('MULTIPLY', t.math('MAXIMUM', hair_, hair2), t.step(.46, .62, n3))
    dust = t.math('MULTIPLY', t.step(.60, .74, t.noise(w, 520, 2, .7)), t.step(.35, .65, n3))
    col = t.mix(t.math('MULTIPLY', dust, .55), col, (.22, .20, .18))
    r = t.math('ADD', .13, t.math('MULTIPLY', t.step(.40, .72, smear), .20))
    r = t.math('ADD', r, t.math('ADD', t.math('MULTIPLY', prints, .30), t.math('MULTIPLY', ring, .30)))
    r = t.math('ADD', r, t.math('ADD', t.math('MULTIPLY', scr, .25), t.math('MULTIPLY', dust, .4)))
    h = t.math('SUBTRACT', t.math('MULTIPLY', n2, .15), t.math('MULTIPLY', scr, .8))
    return t.end(t.bsdf(Base_Color=col, Roughness=r, Specular_IOR_Level=.55, Normal=t.bump(h, .0003, .5)))


def liquid(rough=.055, metal=.85):
    """the black liquid metal of the table; rougher where it has set to the form of a ship"""
    t = Tree('liquid')
    w = t.n('NewGeometry', 0)
    n = t.noise(w, 40, 4)
    pull = t.attr('pull')  # nevenite under the liquid: it shows where the loom pulls and the film is thin
    vein = t.math('ADD', .35, t.math('MULTIPLY', t.step(.35, .70, t.noise(w, 60, 4)), .9))
    c = (.045, .044, .050) if rough < .1 else (.20, .195, .21) if rough < .35 else (.22, .21, .195)  # under .35: a form that is still wet metal
    return t.end(t.bsdf(Base_Color=c, Emission_Color=(.50, .25, 1.), Emission_Strength=t.math('MULTIPLY', t.math('MULTIPLY', pull, vein), .30), Metallic=metal if rough < .35 else .15, Roughness=t.math('ADD', rough, t.math('MULTIPLY', t.step(.5, .8, n), .09)), Coat_Weight=.6 if rough < .35 else .15, Coat_Roughness=.02 if rough < .1 else .08))


def light(name, c, power):
    t = Tree(name)
    e = t.n('Emission', Color=c, Strength=power)
    t.put(t.out.inputs[0], e)
    return t.m


def embers(power=.55):
    """coal that burns: black where it is cold, deep red in the cracks, orange in the few hottest spots"""
    t = Tree('embers')
    at = t.n('TexCoord', 3)
    a = t.noise(at, 11., 5., .62)
    hot = t.math('POWER', t.step(.42, .74, a), 1.6)
    c = t.n('MixRGB', Fac=hot, Color1=(.9, .035, .004), Color2=(1., .30, .045))
    glow = t.n('Emission', Color=c, Strength=t.math('MULTIPLY_ADD', hot, power, .012))
    t.put(t.out.inputs[0], t.n('AddShader', i0=glow, i1=t.n('BsdfPrincipled', Base_Color=(.012, .010, .009), Roughness=.9)))
    return t.m


def planet(power=3.4, mid=(22., -33.5), size=45., across='y'):
    """the near planet behind the glass, on a plane 70 m away: a tilted horizon, a thin bright band of air, clouds with shadows"""
    t = Tree('planet')
    x, y, z = t.xyz(t.n('NewGeometry', 0))
    y = x if across == 'x' else y
    # height over the horizon in metres on the plane; the horizon is part of a circle, so it runs steeply through a narrow opening
    cy, cz = mid
    d = t.math('SUBTRACT', t.n('VectorMath', 1, {'operation': 'LENGTH'}, i0=t.n('CombineXYZ', X=t.math('SUBTRACT', y, cy), Y=t.math('SUBTRACT', z, cz))), size)
    far = t.math('MULTIPLY', d, -1.)
    sq = t.math('POWER', t.math('MAXIMUM', far, .001), .55)  # near the horizon the clouds lie closer together
    p = t.n('CombineXYZ', X=t.math('MULTIPLY', y, .16), Y=t.math('MULTIPLY', sq, 1.25), Z=0.)
    n = t.noise(p, 1.5, 9, .62, warp=.6)
    n2 = t.noise(t.n('VectorMath', 0, {'operation': 'ADD'}, i0=p, i1=(.05, .035, 0)), 1.5, 9, .62, warp=.6)
    cloud = t.step(.50, .66, n)
    lit = t.math('ADD', .62, t.math('MULTIPLY', t.math('SUBTRACT', n, n2), 5.), clamp=True)
    sea = t.mix(t.step(0, 13, far), (.20, .46, .78), (.018, .085, .20))
    col = t.mix(cloud, sea, t.mix(lit, (.10, .20, .36), (.95, .93, .88)))
    col = t.mix(t.step(.8, 7.5, far), col, t.mix(1., col, (.045, .055, .09), 'MULTIPLY'))  # the line of night
    air = t.math('MULTIPLY', t.step(1.3, 0., far), .85)
    col = t.mix(air, col, (.50, .78, 1.))
    out = t.math('EXPONENT', t.math('MULTIPLY', t.math('MAXIMUM', d, 0.), -2.2))
    space = t.mix(out, (0., 0., 0.), (.22, .52, 1.))
    col = t.mix(t.step(-.05, .05, d), col, space)
    t.put(t.out.inputs[0], t.n('Emission', Color=col, Strength=power))
    t.m.cycles.emission_sampling = 'NONE'
    return t.m


def nevenite(power=6.):
    """violet ore behind glass: bright veins, dark between"""
    t = Tree('nevenite')
    w = t.n('NewGeometry', 0)
    v = t.step(.10, .0, t.cells(t.n('VectorMath', 0, {'operation': 'ADD'}, i0=w, i1=t.scale(t.noise(w, 9, 3, out=1), .15)), 16, 'DISTANCE_TO_EDGE'))
    e = t.math('ADD', .16, t.math('MULTIPLY', v, t.step(.35, .65, t.noise(w, 5, 4))))
    m = t.n('Emission', Color=t.mix(v, (.28, .09, 1.), (.62, .36, 1.)), Strength=t.math('MULTIPLY', e, power))
    t.put(t.out.inputs[0], m)
    return t.m


def ghost(power=1., c=(.50, .78, 1.)):
    """a digital person: light at the edges of the body, fine lines, much of it lets the room through. Each place has its own strength"""
    t = Tree('ghost')
    at = t.n('ObjectInfo', 0)
    seed = t.n('TexWhiteNoise', 0, Vector=at)
    z = t.xyz(t.n('NewGeometry', 0))[2]
    rim = t.math('POWER', t.n('LayerWeight', 1, Blend=.5), 1.6)
    line = t.math('ADD', .65, t.math('MULTIPLY', t.math('SINE', t.math('MULTIPLY', z, 210.)), .35))
    part = t.step(.30, .62, t.noise(t.n('VectorMath', 0, {'operation': 'ADD'}, i0=t.n('NewGeometry', 0), i1=at), 2.6, 3))
    e = t.math('MULTIPLY', t.math('MULTIPLY', t.math('ADD', .10, rim), line), t.math('MULTIPLY', t.math('ADD', .25, part), t.math('POWER', seed, 2.6)))
    e = t.math('MULTIPLY', e, t.math('ADD', .16, t.math('MULTIPLY', t.step(9., 19., t.n('CameraData', 2)), .84)))  # near the camera it is dim
    s = t.n('MixShader', i0=.45, i1=t.n('Emission', Color=c, Strength=t.math('MULTIPLY', e, power)), i2=t.n('BsdfTransparent'))
    t.put(t.out.inputs[0], s)
    t.m.cycles.emission_sampling = 'NONE'
    return t.m


def haze(density, g=.55, c=(1, 1, 1)):
    t = Tree('haze')
    t.put(t.out.inputs[1], t.n('VolumeScatter', Color=c, Density=density, Anisotropy=g))
    return t.m


def screen(c=(.75, .85, 1.), power=1.6, seed=0., scale=1.):
    """a working display: rows of figures, a curve, dark between. Reads the UV map"""
    t = Tree('screen')
    u, v, _ = t.xyz(t.n('TexCoord', 2))
    rows = t.math('FLOOR', t.math('MULTIPLY', v, 34. * scale))
    cols = t.math('FLOOR', t.math('MULTIPLY', u, 60. * scale))
    vec = t.n('CombineXYZ', X=cols, Y=rows, Z=seed)
    on = t.math('GREATER_THAN', t.n('TexWhiteNoise', 0, Vector=vec), .52)
    word = t.math('GREATER_THAN', t.n('TexWhiteNoise', 0, Vector=t.n('CombineXYZ', X=t.math('FLOOR', t.math('MULTIPLY', u, 9.)), Y=rows, Z=seed + 3.)), .55)
    line = t.math('LESS_THAN', t.math('ABSOLUTE', t.math('SUBTRACT', t.math('FRACT', t.math('MULTIPLY', v, 34. * scale)), .5)), .24)
    txt = t.math('MULTIPLY', t.math('MULTIPLY', on, word), t.math('MULTIPLY', line, t.math('GREATER_THAN', u, .52)))
    wave = t.math('ADD', .45, t.math('MULTIPLY', t.math('SUBTRACT', t.noise(t.n('CombineXYZ', X=t.math('MULTIPLY', u, 5.), Y=seed), 2.2, 6), .5), .9))
    cur = t.math('MULTIPLY', t.step(.012, .003, t.math('ABSOLUTE', t.math('SUBTRACT', v, wave))), t.math('LESS_THAN', u, .47))
    e = t.math('ADD', .05, t.math('MAXIMUM', t.math('MULTIPLY', txt, .55), cur))
    s = t.n('AddShader', i0=t.n('Emission', Color=c, Strength=t.math('MULTIPLY', e, power)), i1=t.bsdf(Base_Color=(.004, .004, .005), Roughness=.12))
    t.put(t.out.inputs[0], s)
    return t.m
