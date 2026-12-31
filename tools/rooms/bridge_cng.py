"""The place from which a ship of The Congress is run. The decisions give it no bridge in the human sense: one mind sits in seven machine bodies, each at
another post on another face of a cut stone, so there is no floor and no up. No air, so no haze and hard shadows. In the middle a dark cut stone takes one
blade of starlight apart and gives a piece to each body. The bodies: our own smooth shells over the MakeHuman form, without a face. Metres."""
import bpy
import mathutils
import numpy as np
from scipy.spatial import ConvexHull

import body
import cloth
import crew
import kit
import mat
import source as mh
import view
from body import WT
from pose import solve

D = dict
FLAT = [(4, 6, 4)] * 5
HOLD = [(26, 34, 20), (52, 58, 30), (56, 60, 32), (58, 62, 34), (60, 64, 36)]
REST = [(8, 12, 8), (10, 18, 12), (12, 20, 13), (14, 22, 14), (16, 25, 16)]
POSES = dict(
    kneel=D(shift=(-.02, -.42, 0), hips=(28, 0, 0), back=(24, 6, 0), head=(-10, 10, 0), footL=(.26, -.16, -14, 0, 0), footR=(-.34, .15, 10, .06, 42),
            handL=((.62, .16, -.22), (.8, -.35, .2), (0, -1, 0), (-.3, .2, -1)), handR=((.60, .52, .16), (.8, -.35, -.2), (.1, -1, -.2), (-.3, -.4, 1)), curlL=FLAT, curlR=REST),
    reach=D(shift=(-.02, -.10, .04), hips=(12, 4, 3), back=(10, 8, -4), head=(-16, 12, 0), footL=(-.24, -.16, -10, .04, 24), footR=(.22, .15, 12, 0, 0),
            handL=((.40, 1.12, -.24), (.6, .2, .4), (.3, -.9, 0), (-.3, -.6, -1)), handR=((.36, 1.78, .16), (.45, .85, -.1), (.85, -.45, 0), (-.1, -.7, 1)), curlL=REST, curlR=HOLD),
    bend=D(shift=(-.16, -.16, 0), hips=(38, 0, 0), back=(26, -6, 2), head=(-6, -8, 0), footL=(-.04, -.15, -10, 0, 0), footR=(.16, .15, 12, 0, 0),
           handL=((.66, .66, -.20), (.75, -.5, .2), (0, -1, 0), (-.3, .1, -1)), handR=((.64, .78, .18), (.8, -.4, -.2), (0, -1, 0), (-.3, -.2, 1)), curlL=REST, curlR=HOLD),
    stand=D(shift=(0, -.02, .03), hips=(2, 0, 3), back=(6, 4, -3), head=(6, 6, 0), footL=(.10, -.14, -12, 0, 0), footR=(-.12, .13, 12, 0, 0),
            handL=((.38, 1.18, -.16), (.7, .2, .5), (.2, -.9, 0), (-.3, -.8, -1)), handR=((.40, 1.28, .14), (.7, .3, -.5), (.2, -.9, 0), (-.3, -.8, 1)), curlL=HOLD, curlR=REST))


def ceramic():
    """a hard shell: pale, matt, with dark gaps where the parts meet and wear at the edges"""
    t = mat.Tree('ceramic')
    p = t.attr('rest', 1)
    x, y, z = t.xyz(p)
    arm, leg = t.attr('arm'), t.attr('leg')
    n = t.noise(p, 12, 6, .6)
    gap = 0.
    for v, k, places in ((arm, .30, (.02, .74, 1.02, 1.80)), (leg, .42, (.06, .78, 1.04, 1.86))):
        for a in places:
            d = t.math('ABSOLUTE', t.math('MULTIPLY', t.math('SUBTRACT', v, a), k))
            gap = t.math('MAXIMUM', gap, t.step(.016, .010, d))
    for h in (.925, 1.13, 1.435, 1.52):
        gap = t.math('MAXIMUM', gap, t.math('MULTIPLY', t.step(.006, .003, t.math('ABSOLUTE', t.math('SUBTRACT', z, h))), t.step(.02, -.02, arm)))
    gap = t.math('MAXIMUM', gap, t.math('MULTIPLY', t.step(.0035, .0015, t.math('ABSOLUTE', x)), t.step(.93, .96, z)))
    col = t.mix(t.step(.35, .7, n), (.046, .049, .055), (.080, .082, .088))
    col = t.mix(t.math('MULTIPLY', t.step(.58, .70, t.noise(p, 60, 6, .7)), .5), col, (.085, .086, .09))
    col = t.mix(gap, col, (.006, .006, .007))
    h = t.math('SUBTRACT', t.math('MULTIPLY', t.noise(p, 90, 4), .1), t.math('MULTIPLY', gap, 1.))
    return t.end(t.bsdf(Base_Color=col, Roughness=t.math('ADD', .30, t.math('MULTIPLY', n, .2)), Normal=t.bump(h, .004, 1.), Coat_Weight=.15, Coat_Roughness=.2))


def cut(P, c, planes):
    """flat faces like those of the stone: what stands over a plane is pressed on it"""
    for n, d in planes:
        n = np.asarray(n, float) / np.linalg.norm(n)
        P = P - np.maximum(0, (P - c) @ n - d)[:, None] * n
    return P


def machine(pose, m, seed=1, tall=1.84):
    """one body: a dark core with ribs, and over it plates of ceramic that stand apart at each joint. The head is a cut stone without a face"""
    Q, H = crew.figure(D(seed=seed, tall=tall, shape=D(sex=1, age=30, muscle=.60, weight=.36, race=(.33, .33, .34))))
    G, N = solve(H, POSES[pose])
    arm, leg = cloth.coords(Q, WT, H)
    top = H[body.B['neck']][1]
    F = mh.G['body']
    ids = np.unique([i for f in F for i in f])
    ix = -np.ones(len(Q), int)
    ix[ids] = np.arange(len(ids))
    f2 = [[int(ix[i]) for i in f] for f in F]
    arm, leg, W = arm[ids], leg[ids], WT[ids]
    head = Q[ids][:, 1] > top + .015
    S = cloth.relax(Q[ids], f2, 60, .5)
    c = np.array([Q[ids][head][:, 0].mean() + .004, top + .150, 0])
    d = S[head] - c
    r = (np.abs(d / np.array([.112, .140, .088])) ** 2.3).sum(1) ** (1 / 2.3)
    k = np.clip((Q[ids][head][:, 1] - top - .03) / .05, 0, 1)[:, None]
    X = Q[ids].copy()
    stone_ = cut(c + d / np.maximum(r, .2)[:, None], c, [((1, .10, .55), .066), ((1, .10, -.55), .066), ((.85, .95, 0), .092), ((.8, -1, 0), .082), ((-1, .35, .5), .080), ((-1, .35, -.5), .080), ((0, 1, .8), .098), ((0, 1, -.8), .098), ((.1, .1, 1), .066), ((.1, .1, -1), .066)])
    X[head] = S[head] * (1 - k) + stone_ * k
    trunk = (arm < 1.75) & (leg < 1.75) & ~head  # no anatomy: a relaxed form
    Y = cloth.relax(X, f2, 16, .5)
    nr = cloth.normals(Y, f2)
    core = np.where(head[:, None], X, Y) - nr * np.where(head | (arm > 1.86) | (leg > 1.9), .004, .013)[:, None]
    X[trunk] = Y[trunk] + nr[trunk] * .010
    foot = leg > 1.90  # a closed shoe of plate, no toes
    X[foot] = S[foot] + cloth.normals(S, f2)[foot] * .010
    body_ = trunk & (arm < .05) & (leg < .04)  # breast, back and hips are cut flat
    mid = np.array([0., 0, 0])
    for lo, hi, planes in ((1.20, 1.60, [((1, .25, .62), .118), ((1, .25, -.62), .118), ((-1, .1, .45), .128), ((-1, .1, -.45), .128)]), (.84, 1.02, [((1, -.35, .7), .105), ((1, -.35, -.7), .105), ((-1, 0, .6), .125), ((-1, 0, -.6), .125)])):
        q = body_ & (X[:, 1] > lo * tall / 1.8) & (X[:, 1] < hi * tall / 1.8)
        mid = np.array([X[q][:, 0].mean(), (lo + hi) / 2 * tall / 1.8, 0])
        X[q] = cut(X[q], mid, planes)
    y = X[:, 1] / tall * 1.84
    off = np.zeros(len(X), bool)  # where no plate is: the joints
    for v, places in ((arm, ((-.04, .07), (.84, 1.13), (1.80, 1.93))), (leg, ((-.03, .10), (.86, 1.12), (1.78, 1.92)))):
        for a0, a1 in places:
            off |= (v > a0) & (v < a1)
    off |= body_ & (((y > 1.045) & (y < 1.175)) | ((y > 1.50) & (y < 1.585)))
    off |= (y > 1.545) & (y < 1.60) & ~(arm > -.5)
    off |= trunk & (np.abs(X[:, 2]) < .006) & (X[:, 0] < mid[0]) & (arm < 0)
    M2 = dark()
    out = []
    for name, P, faces, mm in (('core', core, f2, M2), ('machine', X, [f for f in f2 if not any(off[i] for i in f)], m)):
        put = body.skin(P, W, H, G, N)
        use = np.unique([i for f in faces for i in f])
        n = -np.ones(len(P), int)
        n[use] = np.arange(len(use))
        me = bpy.data.meshes.new(name)
        me.from_pydata(view.tob(put[use]).tolist(), [], [[int(n[i]) for i in f] for f in faces])
        me.shade_smooth()
        o = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(o)
        me.materials.append(mm)
        crew.keep_rest(o, P[use])
        crew.value(o, 'arm', arm[use])
        crew.value(o, 'leg', leg[use])
        t = o.modifiers.new('fine', 'SUBSURF')
        t.levels = t.render_levels = 2
        if name == 'machine':
            t = o.modifiers.new('thick', 'SOLIDIFY')
            t.thickness, t.offset = .0085, -1
            t = o.modifiers.new('bevel', 'BEVEL')
            t.width, t.segments, t.limit_method, t.angle_limit = .0018, 2, 'ANGLE', .9
        out.append(o)
    out[1].parent = out[0]
    return out[0]


def dark():
    """the core under the plates: dark metal in rings, like a bellows"""
    t = mat.Tree('core')
    p = t.attr('rest', 1)
    x, y, z = t.xyz(p)
    arm, leg = t.attr('arm'), t.attr('leg')
    along = t.math('ADD', t.math('MULTIPLY', t.math('MAXIMUM', arm, 0.), .30), t.math('ADD', t.math('MULTIPLY', t.math('MAXIMUM', leg, 0.), .42), z))
    ring = t.math('SINE', t.math('MULTIPLY', along, 520.))
    return t.end(t.bsdf(Base_Color=(.045, .046, .050), Metallic=.8, Roughness=.36, Normal=t.bump(ring, .0022, .9)))


def stone(points, seed, squash):
    rng = np.random.default_rng(seed)
    i = np.arange(points) + .5
    ph, th = np.arccos(1 - 2 * i / points), np.pi * (1 + 5 ** .5) * i
    P = np.stack([np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)], 1) + rng.normal(size=(points, 3)) * .13
    P = P / np.linalg.norm(P, axis=1, keepdims=True) * np.asarray(squash)
    h = ConvexHull(P)
    return P, h.simplices, h.equations


def build(shot, opt):
    g = lambda k, d=1.: float(opt.get(k, shot.get(k, d)))
    rng = np.random.default_rng(2)
    m = mat.metal
    M = dict(steel=m('steel', (.24, .245, .26), rough=.30, wear=.5, paint=False), frame=m('frame', (.022, .023, .026), rough=.4))
    face_m = m('facet', (.075, .078, .085), bare=(.25, .25, .26), rough=.34, wear=.3, dirt=.15, scale=.6)
    sill = m('sill', (.030, .031, .035), rough=.40, wear=.4, dirt=.1)
    # ---- the hollow stone: each face is a thick plate with a gap round it, a step, and a port or a field of slots
    P, T, E = stone(int(g('faces', 22)), int(g('seed', 5)), (4.6, 6.4, 4.2))
    b, s, dark = kit.Bag(), kit.Bag(), kit.Bag()
    faces = []
    for t, e in zip(T, E):
        n = -e[:3]
        q = P[t]
        if np.dot(np.cross(q[1] - q[0], q[2] - q[0]), n) < 0:
            q = q[::-1]
        c = q.mean(0)
        faces.append((c, n, q))

        def layer(bag, k, z0, z1):
            r = c + (q - c) * k
            bag.add(np.concatenate([r + n * z0, r + n * z1]), [[2, 1, 0], [3, 4, 5], [0, 1, 4, 3], [1, 2, 5, 4], [2, 0, 3, 5]])
        layer(b, .985, -.40, -.02)
        layer(b, .86, -.02, .035)
        u = (q[1] - q[0]) / np.linalg.norm(q[1] - q[0])
        v = np.cross(n, u)
        r_ = np.array(mathutils.Matrix(np.stack([u, v, n], 1).tolist()).to_euler())
        a = np.linalg.norm(np.cross(q[1] - q[0], q[2] - q[0])) / 2
        for j in range(int(a * 2.2)):  # slots and low blocks in the order of the face
            w = rng.dirichlet([1.6, 1.6, 1.6]) * .72 + .28 / 3
            p = w @ (c + (q - c) * .80)
            p = p - u * (np.dot(p - c, u) % .16)
            if np.linalg.norm(p - c) < .35:
                continue
            s.box(p + n * (.036 + rng.random() * .006), (rng.choice([.30, .46, .72]), rng.choice([.022, .034, .055]), .020), tuple(r_))  # low ledges to hook a hand or a foot in: nothing that could look like a loose block
        for i in range(3):  # a rail along each edge, to hold on
            p0, p1 = c + (q[i] - c) * .80, c + (q[(i + 1) % 3] - c) * .80
            l = np.linalg.norm(p1 - p0)
            if l > 1.0:
                x0, x1 = p0 + (p1 - p0) * .12, p1 - (p1 - p0) * .12
                s.rod(x0 + n * .15, x1 + n * .15, .018, n=10)
                for f in np.linspace(0, 1, max(2, int(l / .8))):
                    s.rod(x0 + (x1 - x0) * f, x0 + (x1 - x0) * f + n * .15, .012, n=8)
    b.make('faces', face_m, .012, 2)
    s.make('sills', sill, .004)
    # ---- the dark stone in the middle, in thin arms
    p, t, e = stone(15, 3, (.46, .46, .82))
    f = [list(map(int, i if np.dot(np.cross(p[i[1]] - p[i[0]], p[i[2]] - p[i[0]]), eq[:3]) > 0 else i[::-1])) for i, eq in zip(t, e)]
    q = mat.Tree('gem')
    gem = q.end(q.bsdf(Base_Color=(.012, .013, .017), Roughness=.035, Specular_IOR_Level=.9, Coat_Weight=1., Coat_Roughness=.02, Thin_Film_Thickness=420., Thin_Film_IOR=1.6))
    o = kit.mesh('gem', p, f, gem)
    kit.bevel(o, .010, 2, .1)
    s = kit.Bag()
    for i in range(6):
        a = p[int(i * 2.4) % len(p)]
        c, n, _ = faces[(i * 7 + 2) % len(faces)]
        s.rod(a * .98, c + n * .05, .014, .030, n=12)
        s.lathe(c, n, [(0, .16), (.05, .16), (.07, .06)], 24)
    s.make('arms', M['steel'], smooth=True)
    # ---- the bodies: on faces that look at the camera from all sides
    cam = np.array(shot['cam'][0], float)
    to = np.array(shot['cam'][1], float) - cam
    to /= np.linalg.norm(to)
    shell = ceramic()
    right = np.cross(to, [0, 0, 1.])
    right /= np.linalg.norm(right)
    upw = np.cross(right, to)
    frame = lambda p: np.array([np.dot(p - cam, right) / np.dot(p - cam, to), np.dot(p - cam, upw) / np.dot(p - cam, to)]) * shot['cam'][2] / 18
    seen = sorted((i for i, (c, n, q) in enumerate(faces) if np.dot(c - cam, to) > 2.4 and np.abs(frame(c + n * .8) * [1, 16 / 9]).max() < .98), key=lambda i: np.arctan2(*frame(faces[i][0])))
    for j, i in enumerate(seen):
        print(j, np.round(frame(faces[i][0]), 2), np.round(np.linalg.norm(faces[i][0] - cam), 1))
    print('faces', len(faces), 'seen', len(seen))
    bodies = []
    for j, (k, pose, turn, off) in enumerate(shot['bodies']):
        c, n, q = faces[seen[k % len(seen)]]
        u = np.cross(n, to)
        u /= np.linalg.norm(u)
        v = np.cross(n, u)
        a = np.radians(turn)
        fwd = u * np.cos(a) + v * np.sin(a)  # it looks along the face
        left = np.cross(n, fwd)
        o = machine(pose, shell, 11 + j)
        # the body looks to -y, up is z, its left is +x
        R = mathutils.Matrix(np.stack([left, -fwd, n], 1).tolist())
        o.matrix_world = R.to_4x4()
        o.location = c + n * .04 + u * off[0] + v * off[1]
        bodies.append(np.asarray(o.location) + n * .95)
    # ---- light: one blade comes in from outside, the stone gives each body a piece
    src = np.array(shot['from'], float)
    kit.area('blade', src, (0, 0, 0), (.10, 1.5), 900 * g('key'), (.95, .97, 1.), 9, roll=shot.get('roll', 20))
    tint = [(1., .93, .84), (.84, .92, 1.), (.94, .97, 1.), (1., .96, .90), (.82, .90, 1.), (.96, .97, 1.), (1., .92, .82)]
    for i, c in enumerate(bodies):  # each piece goes through a cut hole: a hard patch with straight edges, no round spot
        if i == 1:  # this one turns its dark side to us: a weak light from our side draws its edge
            kit.area('edge', c + (cam - c) * .30 + right * 1.3, c - upw * .1, (.3, .3), 26 * g('pieces'), tint[1], 34).visible_glossy = False
        d = c / np.linalg.norm(c)
        at = d * .95
        kit.area(f'piece{i}', at, c, (.05, .05), 50 * g('pieces') * (np.linalg.norm(c) / 3) ** 2, tint[i % 7], 70)
        r = np.random.default_rng(40 + i)
        u = np.cross(d, [0, 0, 1.])
        u /= np.linalg.norm(u)
        v = np.cross(d, u)
        far = np.linalg.norm(c - at)
        a0 = r.uniform(0, 6.3)
        w, h = 1.45 * r.uniform(.9, 1.15), .62 * r.uniform(.9, 1.2)
        hole = np.array([(-w, -h * .55), (w * .55, -h), (w, -h * .10), (w * .35, h), (-w * .75, h * .75)]) @ np.array([[np.cos(a0), np.sin(a0)], [-np.sin(a0), np.cos(a0)]]) * (.30 / far) * (1.5 if i == 1 else 1)
        out = hole / np.linalg.norm(hole, axis=1, keepdims=True) * .8
        ring = lambda q: at + d * .30 + q[:, :1] * u + q[:, 1:] * v
        o = kit.mesh(f'mask{i}', np.concatenate([ring(hole), ring(out)]), [[j, (j + 1) % 5, 5 + (j + 1) % 5, 5 + j] for j in range(5)], sill)
        o.visible_camera = o.visible_glossy = o.visible_diffuse = False
    k = kit.area('fill', cam + to * .2 + [0, 0, .5], (0, 0, 0), (1.6, 1.6), 150 * g('fill'), (.45, .60, 1.), 170)
    k.visible_glossy = False
    return M


SHOTS = {'b-cng': dict(cam=((.75, -5.0, .45), (-.05, 0, .05), 23, 4., (0, 0, 0)), roll=24, people=[], expo=.5, **{'from': (2.4, -2.6, 2.6)},
                       bodies=[(7, 'stand', 20, (0, 0)), (11, 'reach', 150, (0, 0)), (16, 'kneel', 200, (0, 0)), (15, 'reach', 100, (-.3, 0)), (3, 'bend', 0, (-.45, .1)), (1, 'kneel', 40, (0, 0)), (0, 'bend', 200, (0, 0)), (19, 'bend', 330, (-.2, 0))])}

__all__ = ['SHOTS', 'build']
