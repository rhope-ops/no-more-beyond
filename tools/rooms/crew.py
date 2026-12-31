"""One person in a pose, as a Blender file: skin, eyes, hair as strands, heavy clothes that the cloth simulation drapes
while the body moves from rest into the pose. Shape, skin tone and rest pose come from tools/people. See rooms.py."""
import hashlib
import os
import time

import bpy
import numpy as np

import body
import cast
import cloth
import hair
import head
import mat
import source as mh
import view
from body import B, BONES, WT
from cloth import pos, sel, sm
from head import fbm, noise3
from grips import ear, settle
from pose import between

SOLE = .026


def keep_rest(o, P):
    """the place of each point at rest: textures and seams hang on it"""
    a = o.data.attributes.new('rest', 'FLOAT_VECTOR', 'POINT')
    a.data.foreach_set('vector', view.tob(P).astype(np.float32).ravel())


def value(o, name, v):
    a = o.data.attributes.get(name) or o.data.attributes.new(name, 'FLOAT', 'POINT')
    a.data.foreach_set('value', np.asarray(v, np.float32))


def weights(o):
    names = [g.name for g in o.vertex_groups]
    ix = [B.get(n, -1) for n in names]
    W = np.zeros((len(o.data.vertices), len(BONES)))
    for v in o.data.vertices:
        for g in v.groups:
            if ix[g.group] >= 0:
                W[v.index, ix[g.group]] = g.weight
    return W / np.maximum(W.sum(1, keepdims=True), 1e-9)


def boundary(o):
    """the open edges as closed rings of point numbers"""
    n = {}
    count = {}
    for p in o.data.polygons:
        for k in p.edge_keys:
            count[k] = count.get(k, 0) + 1
    for (a, b), c in count.items():
        if c == 1:
            n.setdefault(a, []).append(b)
            n.setdefault(b, []).append(a)
    rings, seen = [], set()
    for s in n:
        if s in seen:
            continue
        r, prev, cur = [s], None, s
        seen.add(s)
        while True:
            nx = [x for x in n[cur] if x != prev and x not in seen]
            if not nx:
                break
            prev, cur = cur, nx[0]
            r.append(cur)
            seen.add(cur)
        rings.append(r)
    return rings


def grow(o, W, ring, steps):
    """adds rows of points under or over a ring. steps: list of functions (P of the ring) -> new points. Gives the new weights"""
    me = o.data
    P = pos(o)
    base = P[ring]
    n0, m = len(P), len(ring)
    F = [tuple(p.vertices) for p in me.polygons]
    a = me.polygons[0]
    del a
    rows = [np.array(ring)]
    out = [P]
    for i, f in enumerate(steps):
        out.append(f(base))
        rows.append(np.arange(m) + n0 + i * m)
    # which way round: as the faces at the ring
    dirs = {(f[i], f[(i + 1) % len(f)]) for f in F for i in range(len(f))}
    fwd = (ring[0], ring[1]) in dirs
    for a, b in zip(rows[:-1], rows[1:]):
        for i in range(m):
            j = (i + 1) % m
            q = (int(a[j]), int(a[i]), int(b[i]), int(b[j]))
            F.append(q if fwd else q[::-1])
    P = np.concatenate(out)
    new = bpy.data.meshes.new(o.name)
    new.from_pydata(view.tob(P).tolist(), [], F)
    new.shade_smooth()
    o.data = new
    o.vertex_groups.clear()
    return np.concatenate([W] + [W[ring]] * len(steps))


def simulate(o, R, W, wall, wallR, wallW, H, G, N, pin, move=34, rest=26, **kw):
    """the cloth o (points R, weights W) falls and folds while the body goes into the pose"""
    key = hashlib.md5(b''.join(np.round(np.asarray(a, np.float64), 5).tobytes() for a in (R, wallR, G, N, pin)) + repr((move, rest, sorted(kw.items()), 1)).encode()).hexdigest()
    os.makedirs('cache', exist_ok=True)
    kept = f'cache/{key}.npy'
    if os.path.exists(kept):
        return cloth.put(o, np.load(kept))
    keys = 9
    for ob, P, w in ((wall, wallR, wallW), (o, R, W)):
        ob.shape_key_clear()
        ob.shape_key_add(name='rest')
        for k in range(1, keys + 1):
            t = k / keys
            t = t * t * (3 - 2 * t)
            g, n = between(H, G, N, t)
            Q = body.skin(P, w, H, g, n)
            s = ob.shape_key_add(name=f'k{k}')
            s.data.foreach_set('co', view.tob(Q).astype(np.float32).ravel())
            f = 3 + move * k / keys
            d = move / keys
            for fr, v in ((f - d, 0), (f, 1), (f + d, 0 if k < keys else 1)):
                s.value = v
                s.keyframe_insert('value', frame=fr)
        act = ob.data.shape_keys.animation_data.action
        for layer in act.layers:
            for strip in layer.strips:
                for bag in strip.channelbags:
                    for c in bag.fcurves:
                        for p in c.keyframe_points:
                            p.interpolation = 'LINEAR'
    sel(wall)
    if not wall.collision:
        bpy.ops.object.modifier_add(type='COLLISION')
    wall.collision.thickness_outer = kw.get('thick', .004)
    wall.collision.cloth_friction = 12
    g = o.vertex_groups.new(name='pin')
    for i in np.nonzero(pin > 1e-3)[0]:
        g.add([int(i)], float(min(1, pin[i])), 'REPLACE')
    m = o.modifiers.new('cloth', 'CLOTH')
    s = m.settings
    s.quality = kw.get('quality', 6)
    s.mass = kw.get('mass', .45)
    s.tension_stiffness = s.compression_stiffness = kw.get('stiff', 25)
    s.shear_stiffness = 12
    s.bending_stiffness = kw.get('bend', .5)
    s.tension_damping = s.compression_damping = 12
    s.air_damping = 1.5
    s.shrink_min = kw.get('more', -.045)  # more cloth than body: it has to fold
    s.vertex_group_mass = 'pin'
    s.pin_stiffness = 1
    c = m.collision_settings
    c.distance_min = .003
    c.collision_quality = 2
    c.use_self_collision = kw.get('selfc', False)
    c.self_distance_min = .003
    end = 3 + move + rest
    m.point_cache.frame_start, m.point_cache.frame_end = 1, end
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end = 1, end
    for f in range(1, end + 1):
        sc.frame_set(f)
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    a = np.empty(len(e.data.vertices) * 3, np.float32)
    e.data.vertices.foreach_get('co', a)
    o.modifiers.remove(m)
    o.shape_key_clear()
    cloth.put(o, view.fromb(a.reshape(-1, 3).astype(float)))
    wall.shape_key_clear()
    sc.frame_set(1)
    np.save(kept, pos(o))
    return None


def curves(name, path, radius, material, tint=None):
    """path (n,k,3) in page space, radius (n,k): real strands"""
    n, k, _ = path.shape
    c = bpy.data.hair_curves.new(name)
    c.add_curves([k] * n)
    c.attributes['position'].data.foreach_set('vector', view.tob(path.reshape(-1, 3)).astype(np.float32).ravel())
    r = c.attributes.get('radius') or c.attributes.new('radius', 'FLOAT', 'POINT')
    r.data.foreach_set('value', np.broadcast_to(radius, (n, k)).astype(np.float32).ravel())
    if tint is not None:
        t = c.attributes.new('tint', 'FLOAT', 'CURVE')
        t.data.foreach_set('value', tint.astype(np.float32))
    o = bpy.data.objects.new(name, c)
    bpy.context.collection.objects.link(o)
    c.materials.append(material)
    return o


def lines(K, P, N, deep):
    """wrinkles of a face that has worked: how far each point moves along its normal (metres)"""
    e, mo = K.eye, K.mouth
    x, y, z = P[:, 0], P[:, 1], np.abs(P[:, 2])
    face = sm(K.c[0] + .015, K.c[0] + .05, x)
    d = np.zeros(len(P))
    w = .0022 * noise3(P, 24, 5) + .0009 * noise3(P, 90, 6)
    for i, h in enumerate((.040, .049, .0585, .067)):
        q = y - e[1] - h - w * (1.6 + i * .3) + .10 * z
        d -= .00055 * np.exp(-(q / .0011) ** 2) * sm(.052, .030, z + .006 * noise3(P, 60, 11 + i)) * (.5 + .5 * noise3(P, 45, 21 + i))
    ex = .046
    r = np.hypot(z - ex, y - e[1])
    a = np.arctan2(y - e[1] - .001, z - ex)
    d -= .00040 * np.exp(-((np.sin(a * 7.5 + 2 + 90 * w) - 1) / .35) ** 2) * sm(.003, .008, r) * sm(.027, .014, r) * (z > ex)
    for i, h in enumerate((.0125, .0165, .021)):
        q = y - e[1] + h - .22 * (z - .030) - w * .5
        d -= .00032 * np.exp(-(q / .0008) ** 2) * sm(.014, .022, z) * sm(.047, .038, z)
    for s in (.0045, ):
        q = z - s - w * .6
        d -= .0005 * np.exp(-(q / .0011) ** 2) * sm(e[1] + .004, e[1] + .012, y) * sm(e[1] + .034, e[1] + .022, y)
    neck = sm(mo[1] - .045, mo[1] - .07, y)
    for h in (.085, .108):
        q = y - mo[1] + h + .3 * z * z / .05 - w * 2
        d -= .0008 * np.exp(-(q / .0014) ** 2) * neck
    return d * np.maximum(face, neck) * deep


def figure(spec):
    """the body of one person at rest and the heads of its bones"""
    dif = np.random.default_rng(spec.get('seed', 1) + 500)
    own = {k: 1 + .03 * dif.uniform(-1, 1) for k in body.GOAL}
    own['forearm'] = own['upperarm'] * .5 + own['forearm'] * .5
    own['shin'] = own['thigh'] * .5 + own['shin'] * .5
    own['head'] = 1 - .18 * (spec['tall'] - 1.72)
    own['shoulderwidth'] = 1 + (.028 if spec['shape']['sex'] else -.030)
    Q, H, _ = body.rest(mh.human(**spec['shape']), {k: v * own[k] for k, v in body.GOAL.items()})
    f = spec['tall'] / Q[head.BODY][:, 1].max()
    Q, H = Q * f, H * f
    Q[:, 1] += SOLE
    H[:, 1] += SOLE
    return Q, H


def make(name, spec, pose, out, wear, div=2, quick=False):
    view.scene()
    t0 = time.time()
    log = lambda *a: print(f'{name} {time.time() - t0:6.1f}', *a, flush=True)
    rng = np.random.default_rng(spec.get('seed', 1))
    Q, H = figure(spec)
    G, N, hold = settle(H, pose)
    short = wear.get('sleeve', 2.02)  # where the sleeve ends: 1 at the elbow, 2 at the wrist
    put = lambda P, W: body.skin(P, W, H, G, N)
    objs = {}
    # ---- skin
    K = head.Head(Q, H, spec['look'])
    arm, leg = cloth.coords(Q, WT, H)
    top = H[B['neck']][1]
    keep = (leg < -.5) & ((arm > short - .32) | (arm < 0) & (Q[:, 1] > top - .06) & (np.abs(Q[:, 2]) < .11))
    bag = np.zeros(len(Q), bool)
    for fc, t in zip(mh.G['body'], mh.GT['body']):
        u = mh.VT[t].mean(0)
        if u[0] > .75 and u[1] < .14:
            bag[fc] = 1
    bag &= WT[:, [B['head'], B['jaw']]].sum(1) > .5
    K.bag = bag * 1.
    K.bag[K.lips > .35] = 0
    skin = K.mesh(keep, div)
    W = weights(skin)
    # head.py adds pores of 2 mm for small baked pictures; near the camera they look like clay, so most of them go (mat.skin has real ones)
    K.P = K.P - K.N * (.85 * (.00022 * noise3(K.P, 520, 1) + .00012 * noise3(K.P, 1100, 2)))[:, None]
    P = K.P + K.N * lines(K, K.P, K.N, spec.get('deep', .5))[:, None]
    keep_rest(skin, P)
    for k in ('lip', 'ear', 'lid'):
        value(skin, k, head.group(skin, '_' + k))
    hand = W[:, [i for i, b in enumerate(BONES) if b[:4] == 'hand' or b[0] == 'f' and b[1].isdigit()]].sum(1)
    value(skin, 'hand', hand)
    nail = np.zeros(len(P))
    for s, k in (('L', -1), ('R', 1)):
        h = B['hand' + s]
        p0 = np.cross(H[B['f21' + s]] - H[h], H[B['f51' + s]] - H[h])
        p0 = p0 / np.linalg.norm(p0) * np.sign(np.dot(p0, [0, 0, -k]))
        for a in range(1, 6):
            i = B[f'f{a}3{s}']
            d = H[i] - H[B[f'f{a}2{s}']]
            L = np.linalg.norm(d)
            d /= L
            side = np.cross(d, p0)
            q = P - H[i]
            u, v = q @ d / L, q @ side / L
            on = (W[:, i] > .5) & (K.N @ -p0 > (.45 if a > 1 else -.2))
            nail = np.maximum(nail, on * sm(.36, .42, u) * sm(.36, .30, np.abs(v)))
    value(skin, 'nail', nail)
    glove = wear.get('glove')
    cloth.put(skin, put(P, W))
    skin.data.materials.clear()
    skin.data.materials.append(mat.skin(spec['look'], glove))
    value(skin, 'glove', sm(.30, .5, hand) if glove else np.zeros(len(P)))
    objs['skin'] = skin
    log('skin', len(P))
    # ---- everything that is fixed to the head
    hb = B['head']
    onhead = lambda X: (X.reshape(-1, 3) - H[hb]) @ G[hb].T + N[hb]
    near = hair.Near(P, K.N)
    objs['eyes'] = eyes(K, H, G, N, spec)
    n, look = spec['look'].get('n', 30000) // (3 if quick else 1), spec['look']
    if look.get('style'):
        path, r = strands(K, near, rng, n)
        if wear.get('cap') or wear.get('fieldcap'):  # what the wool covers isn't there
            on = (brim(K, path[:, 0]) if wear.get('cap') else band_at(K, path[:, 0])) < -.002
            path, r = path[on], r[on]
        objs['hair'] = curves('hair', onhead(path).reshape(path.shape), r, mat.hair(look), rng.random(len(path)))
    if wear.get('cap'):
        objs['cap'] = cap(K, skin, W, put, wear['cap'])
    if wear.get('fieldcap'):
        objs['fieldcap'] = fieldcap(K, put, wear['fieldcap'])
    if wear.get('scarf'):
        objs['scarf'] = scarf(H, put, wear['scarf'], rng)
    path, r = brows(K, near, rng)
    objs['brow'] = curves('brow', onhead(path).reshape(path.shape), r, mat.hair({**look, 'grey': look.get('grey', 0) * .5}), rng.random(len(path)))
    path, r = lashes(K, rng)
    objs['lash'] = curves('lash', onhead(path).reshape(path.shape), r, mat.hair({'hair': (.01, .008, .007)}), rng.random(len(path)))
    if not quick:
        path, r = down(K, near, rng, look)
        objs['down'] = curves('down', onhead(path).reshape(path.shape), r, mat.hair(look), rng.random(len(path)))
    log('hair')
    # ---- clothes
    S = cloth.Suit(Q, H)
    wall, _ = view.mesh('wall', Q, mh.G['helper-tights'])
    wall_ids = np.unique([i for fc in mh.G['helper-tights'] for i in fc])
    wR, wW = Q[wall_ids], WT[wall_ids]
    belt, hip = H[B['spineA']][1], H[B['thighL']][1]
    hz = abs(H[B['thighL']][2])
    dv = 1 if quick else 2
    o = cloth.garment('trousers', S, lambda s: (s.leg > -.5) & (s.leg < 2.4) | (s.arm < -.5) & (s.P[:, 1] < S.waist + .08),
                      lambda s: .012 + .022 * sm(0, .5, s.leg) + .012 * sm(.9, 1.3, s.leg) - .040 * sm(1.48, 1.64, s.leg),  # full over the knee, tight in the boot
                      cuts=[lambda P, a, l: l - 1.74, lambda P, a, l: np.where(l < .2, P[:, 1] - (belt + .02), -1)], div=dv)
    R, Wt = pos(o), weights(o)
    _, l = cloth.coords(R, Wt, H)
    dress(o, R, Wt, wall, wR, wW, H, G, N, np.maximum(sm(belt - .05, belt - .01, R[:, 1]), sm(1.56, 1.64, l)), .0022, 'trousers', wear, objs, quick)
    log('trousers', len(R))
    top_cut = lambda P: P[:, 1] - (top + .022) + .22 * np.maximum(P[:, 0] - H[B['neck']][0], 0)
    slack = wear.get('slack', 0)
    o = cloth.garment('jacket', S, lambda s: (s.arm < 2.4) & (s.leg < .5),
                      lambda s: .020 + slack * .5 + (.022 + slack) * sm(top - .05, top - .28, s.P[:, 1]) * (s.arm < 0) + (.014 + slack * .6) * sm(.0, .5, s.arm) - (.024 + slack * .6) * (sm(1.55, 1.92, s.arm) if short > 1.9 else .75 * sm(short - .30, short - .05, s.arm)) - (.024 + slack) * np.exp(-((s.P[:, 1] - belt) / .035) ** 2) * (s.arm < 0),
                      cuts=[lambda P, a, l: a - short, lambda P, a, l: np.where(a < 0, hip + .015 - P[:, 1], -1), lambda P, a, l: np.where(a < .3, top_cut(P), -1)], div=dv)
    R, Wt = pos(o), weights(o)
    rings = sorted((r for r in boundary(o) if len(r) > 20), key=lambda r: R[r][:, 1].mean())
    waist = max((r for r in rings if abs(R[r][:, 1].mean() - hip) < .06), key=len)
    neck = rings[-1]
    mid = R[waist].mean(0)
    long = wear.get('long', .20)
    rows = 5 if quick else max(5, int(long / .013))

    def skirt(k):
        def f(b):
            q = (b - mid) * [1, 0, 1]
            r = np.linalg.norm(q, axis=1, keepdims=True)
            d = long * k / rows
            # the ring of two legs becomes one round ring
            th = np.arctan2(q[:, 2] / .20, q[:, 0] / .145)
            rnd = np.stack([np.cos(th) * .150, 0 * th, np.sin(th) * .205], 1) * (np.percentile(r, 85) / .185)
            e = sm(0, .35, k / rows)
            return mid * [1, 0, 1] + [0, hip + .015 - d, 0] + (q * (1 - e) + rnd * e) * (1 + .10 * k / rows)
        return f
    Wt = grow(o, Wt, waist, [skirt(k) for k in range(1, rows + 1)])
    R = pos(o)
    nc = R[neck].mean(0)
    tall = wear.get('collar', .042)

    def collar(k):
        return lambda b: b + (nc - b) * [1, 0, 1] * (.10 * min(k, 2) / 2 - .05 * max(0, k - 2) / 3) + [0, 0, 0] + np.stack([0 * b[:, 0] + .004 * k / 5, tall * k / 5 * (1 - .05 * sm(nc[0] + .02, nc[0] + .07, b[:, 0])), 0 * b[:, 0]], 1)
    Wt = grow(o, Wt, neck, [collar(k) for k in range(1, 6)])
    R = pos(o)
    a, l = cloth.coords(R, Wt, H)
    down_ = R[:, 1] < hip + .02
    # the skirt of the jacket follows the hips more than the legs
    Wt[down_ & (a < 0)] *= .35
    Wt[down_ & (a < 0), B['hips']] += .65
    pin = np.maximum.reduce([sm(top - .035, top + .005, R[:, 1] + .30 * np.maximum(R[:, 0] - H[B['neck']][0], 0)) * (a < .2), .8 * sm(short - .09, short - .02, a), .02 * np.ones(len(R)), .10 * sm(top - .16, top - .08, R[:, 1]) * (a < .15), .55 * np.exp(-((R[:, 1] - belt) / .016) ** 2) * (a < 0)])
    dress(o, R, Wt, wall, wR, wW, H, G, N, pin, .0034, 'jacket', wear, objs, quick)
    log('jacket', len(R))
    if not wear.get('plain'):
        harness(objs['jacket'], R, Wt, H, wear, rng)
    # ---- boots
    o = cloth.garment('boot', S, lambda s: s.leg > 1.35, lambda s: .008 + .003 * sm(.08, .04, s.P[:, 1]) + .010 * sm(1.80, 1.62, s.leg), smooth=.35, cuts=[lambda P, a, l: 1.58 - l], div=2)
    P, Wt = pos(o), weights(o)
    Y = P[:, 1] - SOLE
    F = [tuple(p.vertices) for p in o.data.polygons]
    M = cloth.normals(P, F)
    flat = M * [1, 0, 1]
    for e in (-1, 1):  # the toe is a low round cap: each point goes out to a smooth dome around the ball of the foot
        s = P[:, 2] * e > 0
        c = np.array([P[s][:, 0].max() - .088, SOLE + .010, 0])
        ball = s & (abs(P[:, 0] - c[0]) < .012) & (Y < .10)
        lo, hi = P[ball][:, 2].min(), P[ball][:, 2].max()
        c[2] = (lo + hi) / 2
        ax = np.array([.088, min(.050, P[ball][:, 1].max() - c[1]), (hi - lo) / 2 * .97])
        d = P - c
        up = d * [1, 0, 1] + np.maximum(d[:, 1:2], 0) * [0, 1, 0]  # what lies under the edge of the sole only gets its outline
        r = (np.abs(up / ax) ** 2.35).sum(1) ** (1 / 2.35)
        far = np.where(d[:, 1] > 0, 1 / np.maximum(r, .25), np.minimum(1, 1 / np.maximum(r, 1e-3)))
        k = (sm(0, .035, d[:, 0]) * s)[:, None]
        P = P + (c + up * far[:, None] + np.minimum(d[:, 1:2], 0) * [0, 1, 0] - P) * k
    Y = P[:, 1] - SOLE
    # a sole with an edge, two straps, a cuff, and creases where the ankle bends
    P = P + flat * (.0035 * sm(.032, .024, Y) * sm(-.004, .004, Y))[:, None]
    band = lambda a, b: sm(a, a + .003, Y) * sm(b, b - .003, Y)
    lift = .0040 * (band(.112, .140) + band(.205, .233)) + .0030 * band(.300, .345)
    crease = -.0032 * sm(.075, .095, Y) * sm(.20, .16, Y) * np.maximum(0, np.sin(Y * 330 + 9 * noise3(P, 14, 3) + 40 * P[:, 0])) ** 2 * (lift < .001)
    P = P + M * (lift + crease + .0012 * noise3(P, 30, 4))[:, None]
    P[:, 1] = np.where(Y < .010, np.maximum(0, Y) * .3, P[:, 1])
    keep_rest(o, P)
    cloth.put(o, put(P, Wt))
    o.data.materials.clear()
    o.data.materials.append(mat.leather((.012, .011, .011)))
    m = o.modifiers.new('fine', 'SUBSURF')
    m.levels = m.render_levels = 1
    objs['boot'] = o
    bpy.data.objects.remove(wall)
    tris = 0
    dg = bpy.context.evaluated_depsgraph_get()
    for ob in objs.values():
        if ob.type == 'MESH':
            tris += sum(len(p.vertices) - 2 for p in ob.evaluated_get(dg).data.polygons)
    bpy.context.scene['tris'] = tris
    for ob in list(bpy.data.objects):
        ob.name = f'{name}-{ob.name}'
    if short < 1.9:
        objs['roll'] = roll(short, objs['jacket'])
        objs['roll'].name = f'{name}-roll'
    np.savez(os.path.splitext(out)[0] + '.npz', H=H, N=N, G=G, bones=BONES, **{f'hold{s}': np.stack([v[1], v[2], v[3]]) for s, v in hold.items()}, **{f'kind{s}': v[0] for s, v in hold.items()}, sight=np.stack([(N[B['eyeL']] + N[B['eyeR']]) / 2, G[B['head']] @ [1, 0, 0], G[B['head']] @ [0, 1, 0], (N[B['eyeR']] - N[B['eyeL']]) / 2]),
             **{f'ear{s}': np.stack(ear(H, G, N, s)) for s, v in hold.items() if v[0] == 'ear'})
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=out, compress=True)
    log('saved', out, 'triangles', tris)


def brim(K, P):
    """height over the edge of a cap: low at the back, over the ears, free of the brow"""
    q = P - K.c
    return q[:, 1] - .020 - .34 * q[:, 0] - .004 * np.sin(q[:, 2] * 40 + 1)


def cap(K, skin, W, put, c):
    """a knitted cap that has sat on this head for years: loose at the crown, a rolled edge"""
    F = [tuple(p.vertices) for p in skin.data.polygons]
    up = brim(K, K.P)
    on = up > 0
    F = [f for f in F if all(on[i] for i in f)]
    ids = np.unique([i for f in F for i in f])
    m = {int(i): k for k, i in enumerate(ids)}
    F = [[m[i] for i in f] for f in F]
    P = cloth.relax(K.P[ids] + K.N[ids] * .007, F, 30, .5)
    N = cloth.normals(P, F)
    h = up[ids]
    P = P + N * (.007 + .006 * sm(.03, .09, h) + .0035 * noise3(P, 38, 3) + .0016 * noise3(P, 90, 4))[:, None] + np.array([-.030, .010, .004]) * sm(.055, .125, h)[:, None]
    o, _ = view.mesh('cap', P, F)
    for v in o.data.polygons:
        v.use_smooth = True
    keep_rest(o, P)
    ring = max(boundary(o), key=len)
    w = np.zeros((len(P), len(BONES)))
    w[:, B['head']] = 1
    R = P[ring]
    for _ in range(12):
        R = R * .5 + (np.roll(R, 1, 0) + np.roll(R, -1, 0)) * .25
    out = hair.unit((R - R.mean(0)) * [1, 0, 1])
    t = np.linspace(0, 2 * np.pi, 13)[:-1]
    roll = np.stack([R + out * (.0045 + .0075 * np.cos(a)) + [0, .010 + .019 * np.sin(a), 0] for a in t], 1)
    n, k = roll.shape[:2]
    G = [[i * k + j, i * k + (j + 1) % k, ((i + 1) % n) * k + (j + 1) % k, ((i + 1) % n) * k + j] for i in range(n) for j in range(k)]
    e, _ = view.mesh('cap-edge', roll.reshape(-1, 3), G)
    keep_rest(e, roll.reshape(-1, 3))
    wool = mat.knit('wool', c)
    we = np.zeros((n * k, len(BONES)))
    we[:, B['head']] = 1
    import kit
    for ob, X, ww in ((o, P, w), (e, roll.reshape(-1, 3), we)):
        cloth.put(ob, put(X, ww))
        ob.data.materials.clear()
        ob.data.materials.append(wool)
        kit.recalc(ob)
    sel(o)
    e.select_set(True)
    import bpy as b_
    b_.ops.object.join()
    s = o.modifiers.new('fine', 'SUBSURF')
    s.levels = s.render_levels = 1
    return o


def band_at(K, P):
    """height over the lower edge of a field cap: straight round the head, a little lower at the back"""
    q = P - K.c
    return q[:, 1] - .040 - .10 * q[:, 0]


def fieldcap(K, put, c):
    """a soft work cap with a stiff band, a low crown that has lost its form, and a short peak"""
    import kit
    n = 72
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    q = K.P - K.c
    h = band_at(K, K.P)
    near = (h > -.004) & (h < .030) & (np.hypot(q[:, 0], q[:, 2]) < .14)
    mid = np.array([(q[near, 0].max() + q[near, 0].min()) / 2, 0, 0])
    ang, rad = np.arctan2(q[near, 2], q[near, 0] - mid[0]), np.hypot(q[near, 0] - mid[0], q[near, 2])
    r0 = np.array([np.quantile(rad[np.abs((ang - x + np.pi) % (2 * np.pi) - np.pi) < .14], .9) for x in a])
    for _ in range(6):
        r0 = r0 * .5 + (np.roll(r0, 1) + np.roll(r0, -1)) * .25
    r0 = r0 + .007
    top = float(q[(np.hypot(q[:, 0] - mid[0], q[:, 2]) < .05), 1].max()) + .010
    low = lambda x: .040 + .10 * x
    wob = lambda k, s: 1 + s * np.sin(a * 3 + k) + s * .7 * np.sin(a * 5 + k * 2.3)
    rows = [(1.0, 0., .0), (1.03, .002, 0.), (1.03, .034, 0.), (1.0, .036, .004), (1.03, .044, .006), (1.03, .054, .012), (.93, top - .040 - .026, .020), (.74, top - .040 - .010, .018), (.42, top - .040 - .004, .010), (.03, top - .040 - .004, 0)]
    X = []
    for i, (k, up, w) in enumerate(rows):
        r = r0 * k * wob(i * .8, w * 1.4)
        x, z = mid[0] + np.cos(a) * r, np.sin(a) * r
        y = low(x) * (1 if up < .05 else .7) + (.012 if up >= .05 else 0) + up + w * .35 * np.sin(a * 2 + i)
        X.append(np.stack([x, np.minimum(y, top + .02), z], 1))
    P = np.concatenate(X) + K.c
    m = len(rows)
    F = [[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(m - 1) for j in range(n)] + [[(m - 1) * n + j for j in range(n)]]
    t = np.linspace(-1, 1, 25)
    e = np.interp(t * 1.02, np.linspace(-np.pi, np.pi, n, endpoint=False), np.roll(r0, n // 2)) * 1.02
    inner = np.stack([mid[0] + np.cos(t * 1.02) * e, 0 * t, np.sin(t * 1.02) * e], 1)
    inner[:, 1] = low(inner[:, 0]) + .004
    s = np.cos(t * np.pi / 2) ** .55
    outer = inner + np.stack([.062 * s, -.030 * s - .006 * t ** 2, .010 * t * s], 1)
    half = (inner + outer) / 2 + [0, .006, 0] * s[:, None]
    Q = np.concatenate([inner, half, outer, outer - [0, .004, 0], half - [0, .004, 0], inner - [0, .004, 0]]) + K.c
    b, k = len(P), len(t)
    F += [[b + i * k + j, b + i * k + j + 1, b + (i + 1) * k + j + 1, b + (i + 1) * k + j] for i in range(5) for j in range(k - 1)]
    P = np.concatenate([P, Q])
    o, _ = view.mesh('fieldcap', P, F)
    keep_rest(o, P)
    w = np.zeros((len(P), len(BONES)))
    w[:, B['head']] = 1
    cloth.put(o, put(P, w))
    o.data.materials.clear()
    o.data.materials.append(mat.knit('capcloth', c, 2.4))
    kit.recalc(o)
    s_ = o.modifiers.new('fine', 'SUBSURF')
    s_.levels = s_.render_levels = 1
    return o


def roll(at, jacket):
    """the thick turned-up edge of a rolled sleeve, laid round the open end of the cloth"""
    P = pos(jacket)
    a = np.empty(len(P), np.float32)
    jacket.data.attributes['arm'].data.foreach_get('value', a)
    X, F, base = [], [], 0
    for r in boundary(jacket):
        if len(r) < 12 or np.mean(a[r]) < .5:
            continue
        E = P[r]
        for _ in range(6):
            E = E * .5 + (np.roll(E, 1, 0) + np.roll(E, -1, 0)) * .25
        c = E.mean(0)
        n = np.linalg.svd(E - c)[2][2]
        s = np.sign((P[(a > at - .35) & (np.linalg.norm(P - c, axis=1) < .16)].mean(0) - c) @ n) or 1.
        n = n * s  # up the arm
        out = (E - c) - np.outer((E - c) @ n, n)
        out /= np.linalg.norm(out, axis=1, keepdims=True)
        prof = [(-.004, -.002), (-.006, .004), (.002, .009), (.024, .010), (.046, .009), (.052, .004), (.050, -.003)]
        k = len(r)
        X += [E + n * u + out * v for u, v in prof]
        q = len(prof)
        F += [[base + i * k + j, base + i * k + (j + 1) % k, base + ((i + 1) % q) * k + (j + 1) % k, base + ((i + 1) % q) * k + j] for i in range(q) for j in range(k)]
        base += q * k
    P = np.concatenate(X)
    import kit
    o, _ = view.mesh('roll', P, F)
    keep_rest(o, P)
    o.data.materials.clear()
    o.data.materials.append(jacket.material_slots[0].material)
    kit.recalc(o)
    return o


def scarf(H, put, c, rng):
    """a long scarf wound round the neck two times, in folds"""
    import kit
    nk = H[B['neck']]
    X, F, base = [], [], 0
    for r, (dy, wide, thick) in enumerate(((.022, .036, .020), (.052, .030, .017), (.038, .034, .022))):
        a = np.linspace(0, 2 * np.pi, 97)[:-1]
        b = np.linspace(0, 2 * np.pi, 33)[:-1]
        A, C = np.meshgrid(a, b, indexing='ij')
        slope = .016 * np.sin(A + r * 2.1)
        fold = 1 + .30 * np.sin(C * 4 + 2.2 * np.sin(A * 2 + r) + r) * (.6 + .4 * np.sin(A * 3 + r * 1.7)) + .10 * np.sin(C * 9 + A * 5)
        rx, rz = .070 + .010 * r, .072 + .010 * r
        q = thick * np.cos(C) * fold
        P = np.stack([nk[0] + .012 + (rx + q) * np.cos(A), nk[1] + dy + slope + wide * .62 * np.sin(C) * fold - .020 * np.cos(A), (rz + q) * np.sin(A)], -1)
        n, k = A.shape
        F += [[base + i * k + j, base + i * k + (j + 1) % k, base + ((i + 1) % n) * k + (j + 1) % k, base + ((i + 1) % n) * k + j] for i in range(n) for j in range(k)]
        X.append(P.reshape(-1, 3))
        base += n * k
    P = np.concatenate(X)
    o, _ = view.mesh('scarf', P, F)
    keep_rest(o, P)
    w = np.zeros((len(P), len(BONES)))
    t = sm(nk[1] - .01, nk[1] + .09, P[:, 1])
    w[:, B['neck']], w[:, B['chest']] = .25 + .55 * t, .75 - .55 * t
    cloth.put(o, put(P, w))
    o.data.materials.clear()
    o.data.materials.append(mat.knit('scarf', c, .7))
    kit.recalc(o)
    s = o.modifiers.new('fine', 'SUBSURF')
    s.levels = s.render_levels = 1
    return o


def harness(o, R, W, H, wear, rng):
    """a belt and two straps that lie on the draped cloth, with buckles, loops and pouches"""
    import kit
    import mathutils
    top, belt = H[B['neck']][1], H[B['spineA']][1] - .005
    arm, _ = cloth.coords(R, W, H)
    on = np.nonzero((arm < .05) & (R[:, 1] > belt - .10) & (R[:, 1] < top + .01))[0]
    D, F = pos(o), [tuple(p.vertices) for p in o.data.polygons]
    Nn = cloth.normals(D, F)
    t = mathutils.kdtree.KDTree(len(on))
    for i in on:
        t.insert(R[i], i)
    t.balance()

    tree = mathutils.kdtree.KDTree(len(D))
    for i, p in enumerate(D):
        tree.insert(p, i)
    tree.balance()

    def at(p):
        w = [(i, 1 / (d + .004) ** 2) for _, i, d in t.find_n(p, 6)]
        k = sum(x for _, x in w)
        return sum(D[i] * x for i, x in w) / k, sum(Nn[i] * x for i, x in w) / k
    cx = R[on][:, 0].mean()
    leather, steel = mat.leather((.016, .013, .011)), mat.metal('buckle', (.30, .28, .25), rough=.3, wear=.6, paint=False)

    def ribbon(name, path, across, width, thick, closed):
        n = len(path)
        X, Y = [], []
        for p, a in zip(path, across):
            q = [at(p + a * width * e) for e in (-.5, -.25, 0, .25, .5)]
            X.append([v[0] for v in q])
            m = sum(v[1] for v in q)
            Y.append(m / np.linalg.norm(m))
        X, Y = np.array(X), np.array(Y)
        for _ in range(10):  # a strap is stiffer than cloth: it runs over the small folds
            a, b = (np.roll(X, 1, 0), np.roll(X, -1, 0)) if closed else (np.concatenate([X[:1], X[:-1]]), np.concatenate([X[1:], X[-1:]]))
            c, d = (np.roll(Y, 1, 0), np.roll(Y, -1, 0)) if closed else (np.concatenate([Y[:1], Y[:-1]]), np.concatenate([Y[1:], Y[-1:]]))
            X, Y = X * .5 + (a + b) * .25, Y * .5 + (c + d) * .25
        for _ in range(3):  # never under the cloth, at its middle and both edges
            for j in range(5):
                for i in range(n):
                    near_ = tree.find_n(X[i, j], 5)
                    q = max(((D[v] - X[i, j]) @ Y[i]) for _, v, _ in near_) + .001
                    if q > 0:
                        X[i] += Y[i] * q
            a, b = (np.roll(X, 1, 0), np.roll(X, -1, 0)) if closed else (np.concatenate([X[:1], X[:-1]]), np.concatenate([X[1:], X[-1:]]))
            X = X * .6 + (a + b) * .2
        mid = X.mean(1)
        side = X[:, -1] - X[:, 0]
        side /= np.linalg.norm(side, axis=1, keepdims=True)
        up = Y - side * (Y * side).sum(1, keepdims=True)
        up /= np.linalg.norm(up, axis=1, keepdims=True)
        lift = np.maximum(.0060, ((X - mid[:, None]) * up[:, None]).sum(2).max(1) * .7 + .0035)[:, None]
        sec = [(-.5, 0), (-.5, 1), (-.44, 1.15), (.44, 1.15), (.5, 1), (.5, 0)]
        P = np.stack([mid + side * a * width + up * (lift + b * thick) for a, b in sec], 1)
        k = len(sec)
        Fq = [[i * k + j, i * k + (j + 1) % k, ((i + 1) % n) * k + (j + 1) % k, ((i + 1) % n) * k + j] for i in range(n if closed else n - 1) for j in range(k)]
        me, _ = view.mesh(name, P.reshape(-1, 3), Fq)
        me.data.materials.clear()
        me.data.materials.append(leather)
        r = np.repeat(np.asarray(path), k, 0)
        keep_rest(me, r + np.tile(np.array([a for a, _ in sec])[:, None] * width, (n, 1)) * [0, 1, 0])
        kit.recalc(me)
        return mid + up * (lift + thick), side, up
    b = kit.Bag()

    def block(c, side, up, along, up_, across):
        f = np.cross(side, up)
        P = (kit.CUBE * [along, up_, across]) @ np.stack([f, up, side])
        b.add(view.tob(c + P), kit.SIDES)
    th = np.linspace(-np.pi, np.pi, 90, endpoint=False)
    ring = np.stack([cx + .20 * np.cos(th), np.full(90, belt), .24 * np.sin(th)], 1)
    c, side, up = ribbon('belt', ring, np.tile([0., 1, 0], (90, 1)), .044, .0035, True)
    m = 45
    for e in (-1, 1):
        block(c[m] + side[m] * e * .022, side[m], up[m], .040, .006, .006)
        f = np.cross(side[m], up[m])
        block(c[m] + f * e * .019, side[m], up[m], .005, .006, .048)
    for i in (12, 24, 36, 54, 66, 78):
        block(c[i], side[i], up[i], .014, .003, .052)
    pouch = kit.Bag()
    for i, w in wear.get('pouches', ((61, .085), (22, .10), (29, .07))):
        f = np.cross(side[i], up[i])
        P = (kit.CUBE * [w, .034, .105]) @ np.stack([f, up[i], side[i]])
        pouch.add(view.tob(c[i] + up[i] * .015 - side[i] * .020 + P), kit.SIDES)
        P = (kit.CUBE * [w + .004, .038, .045]) @ np.stack([f, up[i], side[i]])
        pouch.add(view.tob(c[i] + up[i] * .017 + side[i] * .014 + P), kit.SIDES)
        block(c[i] + up[i] * .038 - side[i] * .002, side[i], up[i], .012, .004, .016)
    q = pouch.make('pouch', leather, .007, 3)
    keep_rest(q, pos(q))
    for e in (-1, 1):
        v = np.linspace(0, 1, 40)[:, None]
        z = e * (.078 + .012 * np.cos(v * np.pi))
        y = np.where(v < .5, belt + .02 + (top - belt) * np.sin(np.clip(v * 2, 0, 1) * np.pi / 2), belt + .02 + (top - belt) * np.sin(np.clip(2 - 2 * v, 0, 1) * np.pi / 2))
        x = cx + .16 * np.cos(v * np.pi)
        path = np.concatenate([x, y, z], 1)
        c, side, up = ribbon(f'strap{e}', path, np.tile([0., 0, 1], (40, 1)), .030, .0028, False)
        for i in (9, 13):
            block(c[i], side[i], up[i], .026 if i == 9 else .008, .005, .038)
    b.make('buckles', steel, .0012)


def dress(o, R, Wt, wall, wR, wW, H, G, N, pin, thick, kind, wear, objs, quick):
    a, l = cloth.coords(R, Wt, H)
    simulate(o, R, Wt, wall, wR, wW, H, G, N, pin, **({'quality': 4, 'move': 18, 'rest': 10} if quick else {}), **wear.get('sim', {}))
    F = [tuple(p.vertices) for p in o.data.polygons]
    P = cloth.relax(pos(o), F, 1, .3)
    cloth.put(o, P)
    keep_rest(o, R)
    value(o, 'arm', a)
    value(o, 'leg', l)
    # how hollow the cloth is: dust and wear follow it
    value(o, 'hollow', ((cloth.relax(P, F, 12, .5) - P) * cloth.normals(P, F)).sum(1) / .004)
    o.data.materials.clear()
    o.data.materials.append(mat.cloth(kind, wear, {k: float(v) for k, v in dict(top=H[B['neck']][1], hip=H[B['thighL']][1], knee=H[B['shinL']][1], belt=H[B['spineA']][1]).items()}))
    m = o.modifiers.new('thick', 'SOLIDIFY')
    m.thickness = thick
    m.offset = 1
    m = o.modifiers.new('fine', 'SUBSURF')
    m.levels = 0 if quick else 1
    m.render_levels = 1
    o.data.shade_smooth()
    objs[kind] = o


def eyes(K, H, G, N, spec):
    """two shells for each eye: the ball with the iris behind, and a clear wet shell with the bulge of the cornea"""
    parts = []
    for s in 'LR':
        P = K.Q[np.unique([i for f in mh.G[f'helper-{s.lower()}-eye'] for i in f])]
        c, r = (P.max(0) + P.min(0)) / 2, np.ptp(P[:, 1]) / 2
        i = B['eye' + s]
        for wet in (0, 1):
            nu, nv = 96, 128
            a = np.linspace(0, np.pi, nv)[:, None] ** 1.0
            t = np.linspace(0, 2 * np.pi, nu, endpoint=False)[None]
            ir = .52  # half the angle of the iris
            if wet:
                R = r * (1.006 + .085 * np.clip(1 - (a / (ir * 1.12)) ** 2, 0, 1) ** 1.2)
            else:
                R = r * np.ones_like(a)
            X = np.stack([np.cos(a) * R * np.ones_like(t), np.sin(a) * np.sin(t) * R, np.sin(a) * np.cos(t) * R], -1)
            if not wet:
                X[..., 0] -= (r * .16 * np.clip(1 - (a / ir) ** 2, 0, 1) ** .6)  # the iris lies like a shallow dish
            X = X.reshape(-1, 3) + c
            F = [[u * nu + v, u * nu + (v + 1) % nu, (u + 1) * nu + (v + 1) % nu, (u + 1) * nu + v] for u in range(nv - 1) for v in range(nu)]
            o, _ = view.mesh('wet' if wet else 'ball', X, F)
            q = np.stack([(X - c)[:, 2], (X - c)[:, 1]], 1) / (r * np.sin(ir))
            q[(X - c)[:, 0] < 0] *= 50
            at = o.data.attributes.new('iris', 'FLOAT_VECTOR', 'POINT')
            at.data.foreach_set('vector', np.c_[q, np.zeros(len(q))].astype(np.float32).ravel())
            g = G[i] @ body.turn([0, 1, 0], (.0 if s == 'L' else -.0))
            cloth.put(o, (X - H[i]) @ g.T + N[i])
            o.data.materials.clear()
            o.data.materials.append(mat.wet() if wet else mat.eye(spec['look']))
            parts.append(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    parts[0].name = 'eyes'
    return parts[0]


def strands(K, near, rng, n):
    """hair as strands in locks: each strand leans to the guide of its lock"""
    L = K.look
    st = L['style']
    ln_ = K.line(near.P)
    ids = np.nonzero((ln_ > -.002) & (K.A_head > .5) & (K.A_ear < .6))[0]
    pr = .04 + .96 * sm(0, L.get('soft', .013), ln_[ids])
    i = rng.choice(ids, n, p=pr / pr.sum())
    r = near.P[i] + rng.normal(size=(n, 3)) * .0006
    k = 9
    ln = L.get('strand', .05) * (.7 + .45 * rng.random(n))
    hh = .10 + .90 * rng.random(n) ** .8
    wob = hair.unit(rng.normal(size=(n, 3)))
    p, path = r, [r - near.N[i] * .0015]
    for j in range(1, k):
        q = near(p)
        M = near.N[q]
        d = hair.flow(K, p, st)
        d = d - M * (d * M).sum(1, keepdims=True)
        d = hair.unit(d) + .22 * np.stack([noise3(r, 55, s) for s in (4, 5, 6)], 1) * L.get('wild', 1) + .10 * wob * L.get('wild', 1)
        p = p + hair.unit(d) * (ln / (k - 1))[:, None]
        q = near(p)
        s0, M = near.P[q], near.N[q]
        h = hair.coat(K, near, s0) * hh * sm(0, .45, j / (k - 1)) + .0006 + (.004 * np.sin(j * 1.9 + hh * 20) if st == 'curly' else 0)
        p = p + M * (h - ((p - s0) * M).sum(1))[:, None]
        path.append(p)
    path = np.stack(path, 1)
    if st == 'curly':  # short coils that stand up from the skin
        tt = np.linspace(0, 1, k)[None, :, None]
        M = near.N[i][:, None]
        lk = np.stack([noise3(r, 160, s) for s in (1, 2, 3)], 1) * 1.6 + .35 * wob
        a = hair.unit(np.cross(near.N[i], lk + 1e-6))[:, None]
        b = np.cross(near.N[i], a[:, 0])[:, None]
        ph = 6.283 * (noise3(r, 220, 9)[:, None, None] + .12 * rng.random((n, 1, 1)))
        turns = 2.1 * 6.283 * tt
        tall = (hair.coat(K, near, r) * (.55 + .6 * rng.random(n)))[:, None, None]
        path = r[:, None] - M * .001 + M * tall * tt ** .8 + (a * np.cos(turns + ph) + b * np.sin(turns + ph) - a * np.cos(ph) - b * np.sin(ph)) * .0021 * tt ** .3 + hair.unit(lk)[:, None] * tall * .5 * tt
    # locks
    g = rng.choice(n, max(1, n // 26), replace=False)
    import mathutils
    t = mathutils.kdtree.KDTree(len(g))
    for a, b in enumerate(g):
        t.insert(r[b], a)
    t.balance()
    w = g[[t.find(x)[1] for x in r]]
    pull = L.get('clump', .25 if st == 'curly' else .55) * np.linspace(0, 1, k)[None, :, None] ** 1.3 * (.4 + .6 * rng.random((n, 1, 1)))
    path = path + (path[w] - path) * pull
    fly = rng.random(n) < L.get('fly', .07)
    path[fly] += (np.linspace(0, 1, k)[None, :, None] ** 2) * rng.normal(size=(fly.sum(), 1, 3)) * .008
    if st == 'tied':
        c = K.c + np.array([-.105, .026, 0])
        m, kk, rad = n // 5, k, L.get('knot', .03)
        a, b = rng.random(m) * 6.283, rng.normal(size=m) * .5
        pp = []
        for j in range(kk):
            u = a + 1.9 * j / (kk - 1)
            rr = rad * (1 + .06 * np.sin(b * 9 + u * 2)) * (.80 + .22 * rng.random(m))
            pp.append(c + np.stack([-.35 * rad + np.sin(b) * rr * .72, np.sin(u) * np.cos(b * .9) * rr, np.cos(u) * np.cos(b * .9) * rr], 1))
        path = np.concatenate([path, np.stack(pp, 1)])
    return path, np.linspace(1, .35, k)[None] * L.get('fibre', .000055) * np.ones((len(path), 1))


def brows(K, near, rng):
    L, O = K.look, []
    e = K.eye
    for z in (-1, 1):
        n = int(420 * L.get('brow', 1))
        u = rng.random(n) ** .9
        zz = .0125 + .044 * u
        yy = e[1] + .0165 + .0075 * np.sin(np.clip(u * 1.25, 0, 1) * np.pi * .62) - .010 * np.clip(u - .62, 0, 1) ** 1.3 / .38 ** 1.3 * .8
        yy = yy + (rng.random(n) - .5) * .0085 * (1 - .72 * u ** 1.7) * L.get('browwide', 1)
        r = near.P[near(np.stack([np.full(n, e[0] + .03), yy, z * zz], 1))]
        for _ in range(3):
            r = near.P[near(np.stack([r[:, 0], yy, z * zz], 1))]
        d = hair.unit(np.stack([np.full(n, -.10), (.75 - 1.05 * u ** .55) + .5 * (rng.random(n) - .5), z * (.62 + .7 * u)], 1))
        ln = (.0060 + .0045 * rng.random(n)) * (1 - .35 * u)
        t = np.linspace(0, 1, 5)
        path = r[:, None] + d[:, None] * (ln[:, None] * t[None])[..., None]
        flat = path.reshape(-1, 3)
        i = near(flat)
        h = ((flat - near.P[i]) * near.N[i]).sum(1)
        flat = flat - near.N[i] * (h - (.0003 + .0011 * np.tile(np.sin(t * 2.6), n)))[:, None]
        O.append(flat.reshape(path.shape))
    O = np.concatenate(O)
    return O, np.linspace(1, .25, 5)[None] * .000045 * np.ones((len(O), 1))


def lashes(K, rng):
    """along the rim of each lid"""
    O = []
    H, Q = K.H, K.Q
    for s, z in (('L', -1), ('R', 1)):
        c = H[B['eye' + s]]
        d = np.linalg.norm(Q - c, axis=1)
        for lid, up, n, L in (('lidU', 1, 150, .0085), ('lidD', -1, 80, .0045)):
            on = np.nonzero((WT[:, B[lid + s]] > .3) & (d < d[WT[:, B[lid + s]] > .3].min() * 1.12))[0]
            if len(on) < 4:
                continue
            P = Q[on]
            P = P[np.argsort(P[:, 2])]
            t = np.linspace(P[0, 2], P[-1, 2], 40)
            f = np.stack([np.interp(t, P[:, 2], P[:, a]) for a in range(3)], 1)
            u = rng.random(n)
            r = np.stack([np.interp(u * 39, np.arange(40), f[:, a]) for a in range(3)], 1)
            out = (r - c) / np.linalg.norm(r - c, axis=1, keepdims=True)
            side = (u - .5)[:, None] * [0, 0, 1.1]
            ln = L * (.7 + .5 * rng.random(n))
            v = np.linspace(0, 1, 6)
            path = r[:, None] + out[:, None] * (ln[:, None] * v)[..., None] * .95 + (np.array([0, up, 0]) * .75)[None, None] * (ln[:, None] * v ** 2)[..., None] + side[:, None] * (ln[:, None] * v)[..., None]
            O.append(path)
    if not O:
        O = [np.zeros((1, 6, 3))]
    O = np.concatenate(O)
    return O, np.linspace(1, .15, 6)[None] * .00005 * np.ones((len(O), 1))


def down(K, near, rng, look):
    """the soft down of the cheek, and stubble where the person has a beard"""
    on = np.nonzero((K.A_head > .5) & (K.A_ear < .5) & (near.P[:, 0] > K.c[0] - .02) & (K.line(near.P) < 0))[0]
    i = rng.choice(on, 26000)
    r = near.P[i]
    d = hair.unit(np.stack([np.full(len(r), .1), np.full(len(r), -.9), np.sign(r[:, 2]) * .4], 1) + rng.normal(size=(len(r), 3)) * .25)
    M = near.N[i]
    d = hair.unit(d - M * (d * M).sum(1, keepdims=True) + M * .45)
    st = look.get('stubble', 0)
    mo, ear = K.mouth, K.ear
    a = np.degrees(np.arctan2(np.abs(r[:, 2]), r[:, 0] - K.c[0]))
    cheek = np.interp(a, [0, 20, 35, 55, 75, 95], [mo[1] + .026, mo[1] + .022, mo[1] + .004, mo[1] + .006, ear[1] - .015, ear[1] + .02])
    lip = np.array([K.lips[j] for j in [0]])[0] * 0
    beard = (r[:, 1] < cheek) & (r[:, 1] > mo[1] - .085) & (rng.random(len(r)) < st * 1.6) & (np.hypot((r[:, 1] - mo[1]) / .010, r[:, 2] / .026) > 1)
    del lip
    ln = np.where(beard, .0011 + .0012 * rng.random(len(r)), .0012 + .0010 * rng.random(len(r)))
    path = r[:, None] + d[:, None] * (ln[:, None] * np.linspace(0, 1, 3))[..., None]
    rad = np.where(beard, .000050, .0000085)[:, None] * np.array([1, .9, .4])[None]
    return path, rad


__all__ = ['make', 'cast', 'fbm']
