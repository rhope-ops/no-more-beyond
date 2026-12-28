"""Parts for rooms: plates with real bevels, swept frames, tubes, hanging cables, bolts. Blender space, metres, z up."""
import bpy
import mathutils
import numpy as np


def link(name, me, m=None, col=None):
    o = bpy.data.objects.new(name, me)
    (col or bpy.context.collection).objects.link(o)
    if m:
        me.materials.append(m)
    return o


def mesh(name, P, F, m=None, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata(np.asarray(P, float).tolist(), [], [list(map(int, f)) for f in F])
    if smooth:
        me.shade_smooth()
    me.validate()
    return link(name, me, m)


def bevel(o, w=.006, n=2, angle=.6):
    b = o.modifiers.new('bevel', 'BEVEL')
    b.width, b.segments, b.limit_method, b.angle_limit = w, n, 'ANGLE', angle
    b.harden_normals = True
    o.data.shade_smooth()
    return o


CUBE = np.array([[x, y, z] for x in (-.5, .5) for y in (-.5, .5) for z in (-.5, .5)])
SIDES = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]


class Bag:
    """many simple solids in one mesh"""
    def __init__(s):
        s.P, s.F, s.n = [], [], 0

    def add(s, P, F):
        s.P.append(np.asarray(P, float))
        s.F += [[i + s.n for i in f] for f in F]
        s.n += len(P)

    def box(s, at, size, turn=None):
        P = CUBE * size
        if turn is not None:
            P = P @ np.array(mathutils.Euler(turn).to_matrix()).T
        s.add(P + np.asarray(at, float), SIDES)

    def rod(s, a, b, r, r2=None, n=8, cap=True):
        a, b = np.asarray(a, float), np.asarray(b, float)
        d = (b - a) / np.linalg.norm(b - a)
        u = np.cross(d, [0, 0, 1] if abs(d[2]) < .9 else [1, 0, 0])
        u /= np.linalg.norm(u)
        v = np.cross(d, u)
        t = np.arange(n) * 2 * np.pi / n
        c = np.cos(t)[:, None] * u + np.sin(t)[:, None] * v
        s.add(np.concatenate([a + c * r, b + c * (r if r2 is None else r2)]), [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)] + ([list(range(n))[::-1], list(range(n, 2 * n))] if cap else []))

    def lathe(s, at, axis, prof, n=16, lids=True):
        """prof: (distance along the axis, radius) rows. lids: both ends are closed"""
        q = np.array(mathutils.Vector((0, 0, 1)).rotation_difference(mathutils.Vector(axis)).to_matrix())
        t = np.arange(n) * 2 * np.pi / n
        P = np.concatenate([np.stack([np.cos(t) * r, np.sin(t) * r, np.full(n, h)], 1) for h, r in prof])
        k = len(prof)
        s.add(P @ q.T + np.asarray(at, float), [[j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i] for j in range(k - 1) for i in range(n)] + ([list(range(n))[::-1], [(k - 1) * n + i for i in range(n)]] if lids else []))

    def make(s, name, m, w=None, n=2, smooth=False):
        o = mesh(name, np.concatenate(s.P), s.F, m, smooth)
        if w:
            bevel(o, w, n)
        return o


def extrude(name, outline, axis, a, b, m, w=.006):
    """a flat outline (points in the plane across the axis) between a and b"""
    n = len(outline)
    q = np.asarray(outline, float)
    put = lambda v: np.insert(q, axis, v, axis=1)
    F = [list(range(n))[::-1], list(range(n, 2 * n))] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
    o = mesh(name, np.concatenate([put(a), put(b)]), F, m)
    recalc(o)
    return bevel(o, w) if w else o


def recalc(o):
    import bmesh
    b = bmesh.new()
    b.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    b.to_mesh(o.data)
    b.free()


def band(name, path, inner, outer, axis, a, b, m, w=.006):
    """a frame: the strip between two offsets of a path (in the plane across the axis), from a to b along the axis"""
    p = np.asarray(path, float)
    d = np.gradient(p, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    nrm = np.stack([-d[:, 1], d[:, 0]], 1)
    return extrude(name, np.concatenate([p + nrm * inner, (p + nrm * outer)[::-1]]), axis, a, b, m, w)


def tube(name, pts, r, m, res=3, cyclic=False):
    c = bpy.data.curves.new(name, 'CURVE')
    c.dimensions, c.bevel_depth, c.bevel_resolution, c.resolution_u, c.use_fill_caps = '3D', r, res, 6, True
    s = c.splines.new('NURBS')
    s.points.add(len(pts) - 1)
    for q, p in zip(s.points, pts):
        q.co = (*p, 1)
    s.use_endpoint_u, s.order_u, s.use_cyclic_u = True, 3, cyclic
    c.materials.append(m)
    o = bpy.data.objects.new(name, c)
    bpy.context.collection.objects.link(o)
    return o


def hang(name, a, b, sag, r, m, rng=None, n=9):
    """a cable that hangs between two points"""
    a, b = np.asarray(a, float), np.asarray(b, float)
    t = np.linspace(0, 1, n)[:, None]
    P = a + (b - a) * t - np.array([0, 0, sag]) * (1 - (2 * t - 1) ** 2)
    if rng is not None:
        P[1:-1] += rng.normal(size=(n - 2, 3)) * r * 1.2
    return tube(name, P, r, m)


def bolts(name, places, axis, r, m):
    """round heads with a six-sided hole"""
    b = Bag()
    for p in places:
        b.lathe(p, axis, [(0, r), (r * .45, r), (r * .62, r * .82), (r * .62, r * .48), (r * .30, r * .46)], 12)
    return b.make(name, m)


def grid(name, X, Y, Z, m, smooth=True):
    nx, ny = X.shape
    i = np.arange(nx * ny).reshape(nx, ny)
    F = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
    return mesh(name, np.stack([X, Y, Z], -1).reshape(-1, 3), F, m, smooth)


def area(name, at, to, size, power, c=(1, 1, 1), spread=None, shape='RECTANGLE', roll=0.):
    l = bpy.data.lights.new(name, 'AREA')
    l.shape, l.size, l.energy, l.color = shape, size[0], power, c
    if len(size) > 1:
        l.size_y = size[1]
    if spread:
        l.spread = np.radians(spread)
    o = bpy.data.objects.new(name, l)
    o.location = at
    o.rotation_euler = (mathutils.Vector(to) - mathutils.Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    if roll:
        o.rotation_euler.rotate_axis('Z', np.radians(roll))
    bpy.context.collection.objects.link(o)
    o.visible_camera = False
    return o
