"""Small motion of a finished person: breath, a hand that works, a head that follows. The draped cloth is not simulated again: each point
moves with the bones it lies on, by the difference between two poses. Good for a few degrees and centimetres, not for a new pose."""
import copy

import bpy
import mathutils
import numpy as np

import crew
import crew_nmb
import view
from body import B, WT
from cloth import sm
from pose import solve


def pose_at(pose, t, much):
    """t: 0 to 1 round the loop"""
    q = copy.deepcopy(pose)
    w = np.sin(2 * np.pi * t)
    v = np.sin(2 * np.pi * t + 1.1)
    add = lambda k, d: q.__setitem__(k, tuple(np.array(q.get(k, (0,) * len(d)), float) + np.array(d) * much))
    add('back', (-1.1 * w, .4 * v, 0))
    for s in 'LR':
        add('shoulder' + s, (1.6 * w, 0))
    add('head', (1.4 * v, 1.2 * np.sin(2 * np.pi * t + 2.2), .3 * w))
    T, f, p, e = q['handR']
    q['handR'] = (tuple(np.array(T) + np.array([.010 * v, .012 * np.sin(2 * np.pi * t + .5), .006 * w]) * much), f, p, e)
    if 'curlR' in q:
        q['curlR'] = [tuple(np.array(c) + 4 * v * much) for c in q['curlR']]
    return q


class Alive:
    def __init__(s, name, much=1.):
        s.name, s.much = name, much
        s.spec, s.pose, _ = crew_nmb.CREW[name]
        s.Q, s.H = crew.figure(s.spec)
        s.G, s.N = solve(s.H, s.pose)
        s.inv = np.linalg.inv(s.G)
        on = np.nonzero(WT.sum(1) > .5)[0]
        k = mathutils.kdtree.KDTree(len(on))
        for i in on:
            k.insert(s.Q[i], i)
        k.balance()
        s.parts = []
        for o in bpy.data.objects:
            held = {'probe': 'handR', 'slate9': 'handL', 'glass9': 'handL'}.get(o.name.removeprefix(name + '-').split('.')[0])  # things in the hands (shoot.held)
            if not (o.name.startswith(name + '-') or held) or o.type not in ('MESH', 'CURVES'):
                continue
            d = o.data
            n = len(d.vertices) if o.type == 'MESH' else len(d.points)
            P = np.empty(n * 3, np.float32)
            (d.attributes['position']).data.foreach_get('vector', P)
            P = P.reshape(-1, 3).astype(float)
            if held:  # a slate has its own place and turn: put them into its points
                m = np.array(o.matrix_basis)
                P = P @ m[:3, :3].T + m[:3, 3]
                o.matrix_basis = mathutils.Matrix()
            P = view.fromb(P)
            swell = np.zeros((n, 1))
            if o.type == 'MESH' and 'rest' in d.attributes:
                R = np.empty(n * 3, np.float32)
                d.attributes['rest'].data.foreach_get('vector', R)
                R = view.fromb(R.reshape(-1, 3).astype(float))
                W = np.empty((n, WT.shape[1]))
                for i, p in enumerate(R):
                    f = k.find_n(p, 4)
                    c = np.array([1 / (e + .004) for _, _, e in f])
                    W[i] = (WT[[j for _, j, _ in f]] * c[:, None]).sum(0) / c.sum()
                low = R[:, 1] < s.H[B['thighL']][1] + .02
                if 'jacket' in o.name:
                    W[low] *= .35
                    W[low, B['hips']] += .65
                W /= W.sum(1, keepdims=True)
                y = R[:, 1] - s.H[B['chest']][1]
                swell = (np.exp(-(y / .13) ** 2) * sm(.26, .16, np.abs(R[:, 2])))[:, None]
                if 'skin' in o.name:
                    swell *= 0
            else:
                W = np.zeros((n, WT.shape[1]))
                W[:, B[held or 'head']] = 1
            s.parts.append((o, P, W, swell))

    def move(s, t):
        g, m = solve(s.H, pose_at(s.pose, t, s.much))
        A = g @ s.inv
        b = m - np.einsum('bij,bj->bi', A, s.N)
        c = s.N[B['chest']]
        for o, P, W, swell in s.parts:
            q = np.einsum('vb,bij,vj->vi', W, A, P, optimize=True) + W @ b
            out = (P - c) * [1, 0, 1]
            q = q + out * swell * .022 * np.sin(2 * np.pi * t) * s.much
            o.data.attributes['position'].data.foreach_set('vector', view.tob(q).astype(np.float32).ravel())
            o.data.update_tag()
