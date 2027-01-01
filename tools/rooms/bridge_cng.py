"""The place from which a ship of The Congress is run. The decisions give it no bridge in the human sense: one mind sits in seven machine bodies, each at
another post on another face of a cut stone, so there is no floor and no up. No air, so no haze and hard shadows. In the middle a dark cut stone takes one
blade of starlight apart and gives a piece to each body. The bodies are working machines without a face (bridge_cng_body.py). Metres."""
import bpy
import mathutils
import numpy as np
from scipy.spatial import ConvexHull

import crew
import kit
import mat
from bridge_cng_body import stand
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


def metals():
    """worn dark plates, a darker frame, steel at the joints, polished rods"""
    m = mat.metal
    t = mat.Tree('lens')
    return dict(plate=m('plate', (.082, .084, .090), bare=(.40, .40, .41), rough=.42, wear=1.1, dirt=.35, scale=1.6), core=m('core', (.020, .021, .024), bare=(.24, .24, .25), rough=.46, wear=.6, dirt=.3), joint=m('joint', (.20, .20, .21), rough=.34, wear=.5, paint=False, dirt=.4),
                rod=m('rod', (.55, .55, .56), rough=.12, wear=.2, paint=False, dirt=.1), cable=m('cable', (.014, .014, .015), rough=.58, wear=.1), lens=t.end(t.bsdf(Base_Color=(.004, .005, .010), Roughness=.05, Coat_Weight=1., Coat_Roughness=.02)))


def machine(pose, M, seed, kind, lean=0., tall=1.84):
    """one body in its pose with the work it holds (bridge_cng_body.py)"""
    _, H = crew.figure(D(seed=seed, tall=tall, shape=D(sex=1, age=30, muscle=.60, weight=.36, race=(.33, .33, .34))))
    G, N = solve(H, POSES[pose])
    return stand(H, G, N, M, seed, kind, lean)


def stone(points, seed, squash):
    rng = np.random.default_rng(seed)
    i = np.arange(points) + .5
    ph, th = np.arccos(1 - 2 * i / points), np.pi * (1 + 5 ** .5) * i
    P = np.stack([np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)], 1) + rng.normal(size=(points, 3)) * .13
    P = P / np.linalg.norm(P, axis=1, keepdims=True) * np.asarray(squash)
    h = ConvexHull(P)
    return P, h.simplices, h.equations


def basis(n):
    u = np.cross(n, [0, 0, 1.])
    u /= np.linalg.norm(u)
    return u, np.cross(n, u), n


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
    # ---- the dark crystal prism stone in the middle, in thin arms: visible faceted edges and internal refraction
    p, t, e = stone(15, 3, (.50, .50, .88))
    f = [list(map(int, i if np.dot(np.cross(p[i[1]] - p[i[0]], p[i[2]] - p[i[0]]), eq[:3]) > 0 else i[::-1])) for i, eq in zip(t, e)]
    q = mat.Tree('gem')
    gem = q.end(q.bsdf(Base_Color=(.16, .20, .26), Roughness=.08, IOR=1.68, Transmission_Weight=.62, Specular_IOR_Level=.95, Coat_Weight=1., Coat_Roughness=.02, Thin_Film_Thickness=440., Thin_Film_IOR=1.6))
    o = kit.mesh('gem', p, f, gem)
    kit.bevel(o, .016, 2, .1)
    # thin machined silver-steel prism ribs along the stone edges so every facet silhouette reads cleanly
    es = kit.Bag()
    seen_e = set()
    for tri in f:
        for a_, b_ in ((tri[0], tri[1]), (tri[1], tri[2]), (tri[2], tri[0])):
            key = (min(a_, b_), max(a_, b_))
            if key not in seen_e:
                seen_e.add(key)
                es.rod(p[a_] * 1.005, p[b_] * 1.005, .0045, n=6)
    es.make('gem-edges', M['steel'], smooth=True)
    s = kit.Bag()
    for i in range(6):
        a = p[int(i * 2.4) % len(p)]
        c, n, _ = faces[(i * 7 + 2) % len(faces)]
        c = c + shot['ends'].get(i, (0, 0, 0)) @ np.array(basis(n))  # an end can move on its face, so that no arm runs over a body
        s.rod(a * .98, c + n * .05, .014, .030, n=12)
        s.lathe(c, n, [(0, .16), (.05, .16), (.07, .06)], 24)
    s.make('arms', M['steel'], smooth=True)
    # ---- the bodies: on faces that look at the camera from all sides
    cam = np.array(shot['cam'][0], float)
    to = np.array(shot['cam'][1], float) - cam
    to /= np.linalg.norm(to)
    shell = metals()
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
        parts = machine(pose, shell, 11 + j, 'module' if pose in ('bend', 'kneel') else 'lever', shot['lean'].get(j, 0.))
        # the body looks to -y, up is z, its left is +x
        R = mathutils.Matrix(np.stack([left, -fwd, n], 1).tolist())
        at = c + n * .04 + u * off[0] + v * off[1]
        for o in parts:
            o.matrix_world = mathutils.Matrix.Translation(at.tolist()) @ R.to_4x4()
        bodies.append(at + n * .95)
    # ---- light: one controlled blade enters the prism stone without clipping white, and splits to each body
    src = np.array(shot['from'], float)
    kit.area('blade', src, (0, 0, 0), (.12, 1.5), 240 * g('key'), (.92, .96, 1.), 16, roll=shot.get('roll', 20))
    kit.area('prism-rim', (-2.0, -2.4, -1.6), (0, 0, 0), (.45, .45), 65 * g('key'), (.62, .78, 1.), 50)
    kit.area('prism-core', (0, .25, .15), (0, -2, 0), (.16, .28), 32 * g('key'), (.82, .92, 1.), 120)
    tint = [(1., .93, .84), (.84, .92, 1.), (.94, .97, 1.), (1., .96, .90), (.82, .90, 1.), (.96, .97, 1.), (1., .92, .82)]
    for i, c in enumerate(bodies):  # each piece goes through a cut hole: a hard patch with straight edges, no round spot
        if i == 1:  # this one turns its dark side to us: a weak light from our side draws its edge
            kit.area('edge', c + (cam - c) * .30 + right * 1.3, c - upw * .1, (.3, .3), 26 * g('pieces'), tint[1], 34).visible_glossy = False
        d = c / np.linalg.norm(c)
        at = d * .95
        kit.area(f'piece{i}', at, c, (.05, .05), (27 if i == 0 else 50) * g('pieces') * (np.linalg.norm(c) / 3) ** 2, tint[i % 7], 70)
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
    k = kit.area('fill', cam + to * .2 + [0, 0, .5], (0, 0, 0), (2.2, 2.2), 230 * g('fill'), (.45, .60, 1.), 170)
    k.visible_glossy = False
    return M


SHOTS = {'b-cng': dict(cam=((.75, -5.0, .45), (-.05, 0, .05), 23, 4., (0, 0, 0)), roll=24, people=[], expo=.5, **{'from': (2.4, -2.6, 2.6)},
                       lean={3: .75}, ends={0: (0, .45, 0), 4: (0, .42, 0)}, bodies=[(7, 'stand', 20, (0, 0)), (11, 'reach', 150, (0, 0)), (16, 'kneel', 200, (0, 0)), (15, 'reach', 100, (-.3, 0)), (3, 'bend', 0, (-.45, .1)), (1, 'kneel', 40, (-.26, -.35)), (0, 'bend', 200, (0, 0)), (19, 'bend', 330, (-.2, 0))])}

__all__ = ['SHOTS', 'build']
