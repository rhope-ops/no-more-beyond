"""Poses for the people of tools/people: turns for each bone from a short description, with two-bone reach for arms and legs.

Space of the page (tools/people/body.py): x ahead of the person, y up, z to the right, metres, soles at y = 0.
"""
import mathutils
import numpy as np
from body import B, BONES, PAR, turn

unit = lambda v: np.asarray(v, float) / max(1e-9, np.linalg.norm(v))
DEG = np.pi / 180


def frame(d, n):
    """a right-handed set of axes: first along d, second as near to n as it can be"""
    d = unit(d)
    n = unit(np.asarray(n, float) - d * np.dot(n, d))
    return np.stack([d, n, np.cross(d, n)], 1)


def mix(a, b, t):
    """the turn between two turns"""
    q = mathutils.Matrix(a).to_quaternion().slerp(mathutils.Matrix(b).to_quaternion(), t)
    return np.array(q.to_matrix())


def euler(pitch=0, yaw=0, roll=0):
    """degrees. pitch: the front goes down; yaw: to the person's right; roll: the top goes to the right"""
    return turn([0, 1, 0], -yaw * DEG) @ turn([0, 0, 1], -pitch * DEG) @ turn([1, 0, 0], roll * DEG)


def reach(a, t, la, lb, pole):
    """the middle joint between a and t (lengths la, lb), on the side of pole; and the end, when t is too far"""
    d = t - a
    r = min(np.linalg.norm(d), (la + lb) * .992)
    d = unit(d)
    t = a + d * r
    x = (la * la - lb * lb + r * r) / (2 * r)
    p = np.asarray(pole, float)
    p = unit(p - d * np.dot(p, d))
    return a + d * x + p * np.sqrt(max(0, la * la - x * x)), t


def solve(H, pose):
    """H: heads of the bones at rest. Gives the turn (n,3,3) and the new head (n,3) of each bone"""
    G = np.tile(np.eye(3), (len(BONES), 1, 1))
    N = H.copy()
    g = pose.get

    def follow(b, L=None):
        p = PAR[b]
        i, j = B[b], B[p]
        N[i] = N[j] + G[j] @ (H[i] - H[j])
        G[i] = G[j] @ (np.eye(3) if L is None else L)

    G[B['hips']] = euler(*g('hips', (0, 0, 0)))
    N[B['hips']] = H[B['hips']] + np.array(g('shift', (0, 0, 0)), float)
    for b, k in (('spineA', .3), ('spineB', .35), ('chest', .35)):
        follow(b, euler(*[v * k for v in g('back', (0, 0, 0))]))
    nk = np.array(g('head', (0, 0, 0)), float)
    follow('neck', euler(*(nk * .4)))
    follow('head', euler(*(nk * .6)))
    follow('jaw', euler(g('jaw', 0)))
    ep, ey = g('gaze', (0, 0))
    lid = g('lids', 0)  # degrees that the upper lid comes down
    for s in 'LR':
        follow('eye' + s, euler(ep, ey))
        follow('lidU' + s, euler(ep * .7 + lid))
        follow('lidD' + s, euler(ep * .35 - lid * .1))
    for s, k in (('L', -1), ('R', 1)):
        up, fwd = g('shoulder' + s, (0, 0))
        follow('clav' + s, turn([1, 0, 0], -k * up * DEG) @ turn([0, 1, 0], k * fwd * DEG))
        u, f, h = B['uarm' + s], B['farm' + s], B['hand' + s]
        follow('uarm' + s)
        ua, fa = H[f] - H[u], H[h] - H[f]
        T, fingers, palm, pole = g('hand' + s)
        E, T = reach(N[u], np.asarray(T, float), np.linalg.norm(ua), np.linalg.norm(fa), pole)
        n0, n1 = np.cross(ua, fa), np.cross(E - N[u], T - E)
        full = frame(E - N[u], n1) @ frame(ua, n0).T
        G[B['uarmT' + s]] = full
        N[B['uarmT' + s]] = N[u] + full @ (H[B['uarmT' + s]] - H[u])
        swing = mathutils.Vector(G[u] @ ua).rotation_difference(mathutils.Vector(E - N[u])).to_matrix()
        G[u] = mix(np.array(swing) @ G[u], full, .5)
        N[f] = E
        G[f] = frame(T - E, n1) @ frame(fa, n0).T
        f0 = H[B['f31' + s]] - H[h]
        p0 = np.cross(H[B['f21' + s]] - H[h], H[B['f51' + s]] - H[h])
        p0 = unit(p0) * np.sign(np.dot(p0, [0, 0, -k]))
        N[h] = T
        G[h] = frame(fingers, palm) @ frame(f0, p0).T
        G[B['farmT' + s]] = mix(G[f], G[h], .5)
        N[B['farmT' + s]] = N[f] + G[f] @ (H[B['farmT' + s]] - H[f])
        curl = g('curl' + s, [12, 14, 16, 18, 22])
        for a in range(1, 6):
            c = curl[a - 1]
            c = c if isinstance(c, (tuple, list)) else (c * .8, c * 1.1, c * .7)
            d0 = unit(H[B[f'f{a}2{s}']] - H[B[f'f{a}1{s}']])
            side = unit(H[B['f51' + s]] - H[B['f21' + s]])
            to = p0 if a > 1 else unit(p0 * .75 + side * .65)
            ax = np.cross(d0, to)
            spread = turn(p0, k * (a - 3) * g('spread' + s, 2) * DEG) if a > 1 else np.eye(3)
            for q in (1, 2, 3):
                follow(f'f{a}{q}{s}', (spread if q == 1 else np.eye(3)) @ turn(ax, c[q - 1] * DEG))
        t, sh, ft = B['thigh' + s], B['shin' + s], B['foot' + s]
        x, z, yaw, lift, toe = g('foot' + s, (.0, k * .1, k * 8, 0, 0))
        follow('thigh' + s)
        G[t] = np.eye(3)
        F = euler(toe, yaw)
        A = np.array([x, H[ft][1] + lift, z])
        th, sn = H[sh] - H[t], H[ft] - H[sh]
        K, A = reach(N[t], A, np.linalg.norm(th), np.linalg.norm(sn), F @ [1, 0, 0])
        hinge = F @ [0, 0, -1]
        for b in ('thigh', 'thighT'):
            G[B[b + s]] = frame(K - N[t], hinge) @ frame(th, [0, 0, -1]).T
        N[B['thighT' + s]] = N[t] + G[t] @ (H[B['thighT' + s]] - H[t])
        N[sh], N[ft] = K, A
        G[sh] = frame(A - K, hinge) @ frame(sn, [0, 0, -1]).T
        G[ft] = F
        follow('toe' + s, euler(-toe * .7))
    return G, N


def between(H, G, N, t):
    """the pose on the way from rest (0) to G, N (1): each joint turns in its parent"""
    g, n = np.tile(np.eye(3), (len(BONES), 1, 1)), H.copy()
    for b in BONES:
        i, p = B[b], PAR[b]
        if p is None:
            g[i], n[i] = mix(np.eye(3), G[i], t), H[i] + t * (N[i] - H[i])
            continue
        j = B[p]
        g[i] = g[j] @ mix(np.eye(3), G[j].T @ G[i], t)
        off = G[j].T @ (N[i] - N[j])
        n[i] = n[j] + g[j] @ ((H[i] - H[j]) * (1 - t) + off * t)
    return g, n
