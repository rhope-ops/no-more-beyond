"""A machine body of The Congress and the thing it works on. Not a person in a shell: each part carries a load that one can see. Side plates and pins make
the limbs, a cylinder with a polished rod moves each joint, cables run past it, three jaws hold the work and claws hold the ledge. Metres, z up, it looks to -y."""
import bpy
import numpy as np
from scipy.spatial import ConvexHull

import body
import kit
import view

unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)


def across(v, d):
    """the part of v that stands square on d"""
    d = unit(d)
    return unit(np.asarray(v, float) - d * np.dot(v, d))


def ring_plate(bag, a, b, h, w0, w1, off, t, holes=2):
    """a side plate of a limb from pin a to pin b, flat across the pin axis h, with round ends and long holes that save weight"""
    d = unit(b - a)
    c = np.cross(h, d)
    long = np.linalg.norm(b - a)
    k = 14
    half = lambda s: w0 + (w1 - w0) * s
    q = [(-np.cos(x) * w0, np.sin(x) * w0) for x in np.linspace(-np.pi / 2, np.pi / 2, k)]
    q += [(long * s, half(s) * (.72 if .15 < s < .85 else 1)) for s in (.14, .24, .76, .86)]
    q += [(long + np.cos(x) * w1, np.sin(x) * w1) for x in np.linspace(np.pi / 2, -np.pi / 2, k)]
    q += [(long * s, -half(s) * (.72 if .15 < s < .85 else 1)) for s in (.86, .76, .24, .14)]
    q = np.array(q)
    m = np.array([long / 2, 0])
    r = (q - m) * [1 - 2.2 * max(w0, w1) / long, .46] + m  # the hole follows the outline
    n = len(q)
    put = lambda s, z: a + s[:, :1] * d + s[:, 1:] * c + h * z
    P = np.concatenate([put(q, off - t / 2), put(q, off + t / 2), put(r, off - t / 2), put(r, off + t / 2)])
    F = []
    for i in range(n):
        j = (i + 1) % n
        F += [[i, j, n + j, n + i], [2 * n + j, 2 * n + i, 3 * n + i, 3 * n + j], [n + i, n + j, 3 * n + j, 3 * n + i], [j, i, 2 * n + i, 2 * n + j]]
    bag.add(P, F)
    for s in np.linspace(0, 1, holes + 2)[1:-1]:  # webs between the holes
        p = a + d * long * s + h * off
        bag.rod(p - c * half(s) * .5, p + c * half(s) * .5, t * .9, n=6)


def pin(B, p, h, r, wide):
    """a joint: a dark drum, two steel caps with bolts"""
    B['core'].lathe(p - h * wide / 2, h, [(0, r * .86), (wide * .1, r), (wide * .9, r), (wide, r * .86)], 28)
    for s in (-1, 1):
        q = p + h * s * wide / 2
        B['steel'].lathe(q, h * s, [(0, r * .74), (.006, r * .74), (.010, r * .62), (.010, r * .34), (.016, r * .30), (.016, .001)], 24)
        u = across([.3, .5, .8], h)
        v = np.cross(h, u)
        for x in np.linspace(0, 2 * np.pi, 7)[:-1]:
            B['rod'].lathe(q + (u * np.cos(x) + v * np.sin(x)) * r * .52 + h * s * .008, h * s, [(0, .0042), (.005, .0042), (.006, .002)], 6)


def ram(B, a, b, r, share=.56, clevis=True):
    """a cylinder at a with a polished rod to b"""
    d = unit(b - a)
    m = a + (b - a) * share
    B['steel'].lathe(a, d, [(0, r * .7), (.006, r), (np.linalg.norm(m - a) - .02, r), (np.linalg.norm(m - a) - .018, r * 1.18), (np.linalg.norm(m - a), r * 1.18), (np.linalg.norm(m - a) + .004, r * .7)], 20)
    B['rod'].rod(m, b, r * .46, n=16)
    if clevis:
        for p in (a, b):
            h = across([.2, 1., .3], d)
            B['core'].rod(p - h * r * 1.3, p + h * r * 1.3, r * .72, n=14)


def cover(B, a, b, c, h, r0, r1, s0=.18, s1=.80):
    """a bent guard plate of flat faces over the outer side of a limb. c: the side where it lies"""
    d = unit(b - a)
    long = np.linalg.norm(b - a)
    t = np.radians([-74, -42, -14, 14, 42, 74])
    rows = []
    for s, k in ((s0, .82), (s0 + .06, 1.), (s1 - .10, 1.), (s1, .80)):
        r = (r0 + (r1 - r0) * s) * k
        rows.append(a + d * long * s + (np.cos(t)[:, None] * c + np.sin(t)[:, None] * h * 1.05) * r)
    n = len(t)
    P = np.concatenate(rows)
    ax = np.repeat([a + d * long * s for s in (s0, s0 + .06, s1 - .10, s1)], n, 0)
    Q = ax + (P - ax) * (1 - .007 / np.linalg.norm(P - ax, axis=1, keepdims=True))
    k = len(P)
    F = [[i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j] for i in range(3) for j in range(n - 1)]
    F += [[k + x for x in f[::-1]] for f in F]
    edge = list(range(n)) + [n * i + n - 1 for i in range(1, 4)] + list(range(4 * n - 2, 3 * n - 1, -1)) + [n * i for i in (2, 1)]
    F += [[edge[(i + 1) % len(edge)], edge[i], k + edge[i], k + edge[(i + 1) % len(edge)]] for i in range(len(edge))]
    B['plate'].add(np.concatenate([P, Q]), F)


def hull(bag, P):
    h = ConvexHull(P)
    P = np.asarray(P, float)
    F = [list(map(int, t if np.dot(np.cross(P[t[1]] - P[t[0]], P[t[2]] - P[t[0]]), e[:3]) > 0 else t[::-1])) for t, e in zip(h.simplices, h.equations)]
    bag.add(P, F)


def block(bag, c, l, f, u, rows):
    """a cast block with cut corners. rows: (height, half width, front, back, cut)"""
    P = []
    for z, w, y1, y0, e in rows:
        P += [c + u * z + l * x + f * y for x, y in ((w - e, y1), (w, y1 - e), (w, y0 + e), (w - e, y0), (e - w, y0), (-w, y0 + e), (-w, y1 - e), (e - w, y1))]
    n = 8
    F = [list(range(n)), list(range((len(rows) - 1) * n, len(rows) * n))[::-1]] + [[i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n] for i in range(len(rows) - 1) for j in range(n)]
    bag.add(np.array(P), F)


def jaws(B, wrist, d, grip, bar):
    """a turning wrist and three jaws of two links that close round a bar"""
    c = across(np.cross(bar, d), d)
    B['core'].lathe(wrist - d * .035, d, [(0, .026), (.02, .034), (.045, .034), (.05, .028), (.075, .040), (.095, .040), (.10, .030)], 24)
    B['steel'].lathe(wrist + d * .004, d, [(0, .036), (.010, .036)], 24)
    base = wrist + d * .058
    for s, z in ((1, .022), (1, -.022), (-1, 0)):
        p0 = base + c * s * .030 + bar * z
        p1 = grip + c * s * .052 - d * .012 + bar * z
        p2 = grip + c * s * .020 + d * .034 + bar * z
        B['plate'].rod(p0, p1, .0135, .0115, n=6)
        B['plate'].rod(p1, p2, .0115, .0065, n=6)
        for p in (p0, p1):
            B['steel'].rod(p - bar * .014, p + bar * .014, .0095, n=12)
        B['rod'].rod(base + c * s * .008 + bar * z, p0 + (p1 - p0) * .72 - c * s * .012, .0042, n=8)


def foot(B, ankle, toe, flat):
    """no toes: a steel pad with a ball joint, two claws in front and one behind"""
    g = np.array([ankle[0], ankle[1], .0]) if flat else np.array([toe[0], toe[1], .0])
    f = unit((toe - ankle) * [1, 1, 0])
    s = np.array([-f[1], f[0], 0])
    top = g + [0, 0, .052]
    B['core'].lathe(g + [0, 0, .004], (0, 0, 1), [(0, .062), (.012, .066), (.022, .060), (.030, .034), (.046, .028)], 24)
    B['steel'].lathe(top - [0, 0, .010], (0, 0, 1), [(0, .012), (.006, .024), (.018, .029), (.030, .024), (.036, .012)], 20)
    B['core'].rod(top + [0, 0, .008], ankle, .022, .026, n=14)
    for v in (f * .93 + s * .37, f * .93 - s * .37, -f):
        p0, p1, p2 = g + v * .050 + [0, 0, .022], g + v * .112 + [0, 0, .040], g + v * .150 + [0, 0, .004]
        B['plate'].rod(p0, p1, .017, .014, n=6)
        B['plate'].rod(p1, p2, .014, .006, n=6)
        h = across([0, 0, 1], v)
        h = np.cross(h, v)
        B['steel'].rod(p1 - h * .018, p1 + h * .018, .010, n=12)


def make(H, G, N, M, seed):
    """the body on a posed skeleton; returns its objects and for each hand (grip, direction, bar)"""
    rng = np.random.default_rng(seed)
    J = lambda b: view.tob(np.asarray(N[body.B[b]])[None])[0]
    B = {k: kit.Bag() for k in ('core', 'steel', 'rod', 'plate', 'lens')}
    lines, work = [], []
    lat = unit(J('uarmL') - J('uarmR'))
    hip, chest, neck, head = (J(b) for b in ('hips', 'chest', 'neck', 'head'))
    hl = unit(J('thighL') - J('thighR'))
    up0 = across(J('spineB') - hip, hl)
    f0 = unit(np.cross(hl, up0))
    f0 = f0 if np.dot(f0, J('toeL') - J('footL') + J('toeR') - J('footR')) > 0 else -f0
    up1 = across(neck - chest, lat)
    f1 = np.cross(lat, up1)
    f1 = f1 if np.dot(f1, f0) > 0 else -f1
    # ---- the hip: a cast block that takes both legs, a drum on each side
    pel = (J('thighL') + J('thighR')) / 2 + up0 * .035
    block(B['core'], pel, hl, f0, up0, [(-.075, .055, .045, -.050, .015), (-.045, .078, .070, -.075, .020), (.045, .100, .075, -.085, .022), (.070, .080, .055, -.065, .020)])
    block(B['plate'], pel, hl, f0, up0, [(-.030, .062, .088, .060, .008), (.040, .085, .092, .060, .010), (.058, .070, .080, .060, .008)])
    block(B['plate'], pel, hl, f0, up0, [(-.040, .070, -.070, -.100, .008), (.050, .088, -.070, -.104, .010)])
    # ---- the spine: a stack of drums, four rams beside it carry the chest
    base = chest * .45 + neck * .55 - up1 * .13
    s0, s1 = pel + up0 * .065, base + up1 * .01
    way = lambda t: (1 - t) ** 2 * s0 + 2 * t * (1 - t) * ((s0 + s1) / 2 + (up0 - up1) * .05) + t * t * s1
    for t in np.linspace(.02, .98, 8):
        d = unit(way(min(1, t + .02)) - way(t - .02))
        p = way(t)
        B['core'].lathe(p - d * .013, d, [(0, .038), (.005, .047), (.021, .047), (.026, .038)], 24)
        B['steel'].lathe(p - d * .020, d, [(0, .026), (.040, .026)], 16)
    for x in (-1, 1):
        ram(B, pel + hl * x * .070 + f0 * .045 + up0 * .060, base + lat * x * .085 + f1 * .058 + up1 * .010, .0135)
        ram(B, pel + hl * x * .070 - f0 * .055 + up0 * .060, base + lat * x * .080 - f1 * .062 + up1 * .010, .0160)
    # ---- the chest: a dark frame, worn plates on it, cooling fins behind
    block(B['core'], base, lat, f1, up1, [(-.010, .085, .060, -.065, .015), (.030, .118, .078, -.085, .020), (.170, .135, .080, -.090, .025), (.215, .085, .050, -.060, .020)])
    for x in (-1, 1):
        for z0, z1, w0, w1, y in ((.022, .098, .104, .122, .094), (.106, .196, .124, .108, .096)):
            c = base + lat * x * (w0 + w1) * .25
            P = [c + up1 * z + lat * x * u + f1 * v for z, w, k in ((z0, w0, 1), (z1, w1, .94)) for u, v in ((-w * .47, y * k), (w * .22, y * k), (w * .50, y * k - .030), (w * .50, y * k - .044), (w * .20, y * k - .013), (-w * .47, y * k - .013))]
            hull(B['plate'], P)
    for z in np.arange(.030, .19, .0145):
        B['steel'].add(*fin(base + up1 * z - f1 * .100, lat, f1, up1, .088, .024, .004))
    block(B['plate'], base, lat, f1, up1, [(.012, .012, -.070, -.128, .004), (.200, .012, -.070, -.128, .004)])
    # ---- the neck and the head: a cut stone without a face, three dark lenses in a slot
    n0 = base + up1 * .205
    hu = unit(unit(head - neck) + up1)
    hf = across(across((J('eyeL') + J('eyeR')) / 2 - head, lat), hu)
    hs = np.cross(hu, hf)
    n1 = n0 + hu * .062 + hf * .018
    B['core'].rod(n0 - up1 * .02, n1, .050, .044, n=20)
    for x, y in ((-1, .6), (1, .6), (-1, -.8), (1, -.8)):
        ram(B, n0 + lat * x * .080 + f1 * y * .050 - up1 * .012, n1 + hs * x * (1 if np.dot(hs, lat) > 0 else -1) * .062 + hf * y * .040 + hu * .006, .0100, .5, False)
    c = n1 + hu * .050 + hf * .020
    P = [c + hf * a + hs * b_ + hu * z for a, b_, z in ((.118, .050, -.036), (.118, -.050, -.036), (.132, .056, .006), (.132, -.056, .006), (.070, .050, .054), (.070, -.050, .054), (.030, .092, -.040), (.030, -.092, -.040), (.020, .100, .010), (.020, -.100, .010), (-.110, .074, -.030), (-.110, -.074, -.030), (-.150, .050, .022), (-.150, -.050, .022), (-.080, .046, .066), (-.080, -.046, .066))]
    hull(B['plate'], P)
    block(B['core'], c + hf * .122 - hu * .008, hs, hf, hu, [(-.014, .058, .004, -.050, .004), (.012, .060, .011, -.050, .004)])
    for x, r in ((-.036, .0080), (0, .0110), (.036, .0080)):
        B['lens'].lathe(c + hf * .129 - hu * .008 + hs * x, hf, [(0, r), (.003, r), (.005, r * .5), (.0055, .0005)], 16)
    for x in (-1, 1):  # a collar of two plates in front of the neck and behind it
        for y, z in ((1, .040), (-1, .058)):
            q = base + up1 * .195 + f1 * y * .062 + lat * x * .048
            hull(B['plate'], [q + lat * a * .044 + f1 * y * (b_ + .010 * k) + up1 * (z * k) for a in (-1, 1) for b_ in (0, .009) for k in (0, 1)])
    # ---- the limbs
    for S, x in (('L', 1), ('R', -1)):
        a, e, w = J('uarm' + S), J('farm' + S), J('hand' + S)
        tip = J('f31' + S)
        d = unit(e - a) * .15 + unit(w - e)
        h = np.cross(unit(e - a), unit(w - e))
        h = unit(h) if np.linalg.norm(h) > .12 else across(lat, e - a)
        limb(B, a, e, w, h, (.056, .046, .035), .064, lines)
        B['core'].lathe(a - lat * x * .075, lat * x, [(0, .030), (.01, .048), (.055, .048), (.06, .056), (.112, .056), (.120, .044)], 28)
        B['steel'].lathe(a + lat * x * .045, lat * x, [(0, .046), (.006, .046), (.010, .030), (.010, .001)], 24)
        cap = a + up1 * .012
        hull(B['plate'], [cap + lat * x * u + f1 * v + up1 * z for u, v, z in ((-.035, .058, .030), (-.035, -.058, .030), (.052, .050, .034), (.052, -.050, .034), (.078, .040, -.006), (.078, -.040, -.006), (-.030, .030, .058), (-.030, -.030, .058), (.040, .028, .056), (.040, -.028, .056))])
        d = unit(tip - w)
        grip = w + d * .118
        bar = across(across(h, d) + rng.normal(size=3) * .06, d)
        jaws(B, w, d, grip, bar)
        work.append((grip, d, bar))
        a, e, w = J('thigh' + S), J('shin' + S), J('foot' + S)
        h = np.cross(unit(e - a), unit(w - e))
        h = unit(h) if np.linalg.norm(h) > .12 else hl
        limb(B, a, e, w, h, (.080, .064, .042), .090, lines, True)
        pin(B, a, hl, .076, .135)
        foot(B, w, J('toe' + S), w[2] < .135)
    # ---- the line of the mind: a thick cable from the back into the face
    p = base + up1 * .10 - f1 * .125
    q = np.array([p[0], p[1], 0.]) - f1 * [1, 1, 0] * .55 + [rng.uniform(-.2, .2), rng.uniform(-.1, .1), 0]
    lines.append(([p + f1 * .02, p - f1 * .10, p * .5 + q * .5 - f1 * .22 + [0, 0, .12], q + [0, 0, .22], q + [0, 0, -.02]], .021))
    B['steel'].lathe(p + f1 * .02, -f1, [(0, .034), (.035, .034), (.04, .026)], 20)
    B['core'].lathe(q, (0, 0, 1), [(0, .055), (.03, .055), (.045, .030)], 20)
    return B, lines, work


def fin(c, l, f, u, w, deep, t):
    P = [c + l * a * w + f * b * deep + u * z * t / 2 for z in (-1, 1) for a, b in ((-1, -.6), (1, -.6), (1, 1), (-1, 1))]
    return np.array(P), [[3, 2, 1, 0], [4, 5, 6, 7]] + [[i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i] for i in range(4)]


def limb(B, a, e, w, h, r, wide, lines, leg=False):
    """two links: side plates on pins, a ram for the middle joint, guard plates on the outer side, a cable that hangs loose past the joint"""
    d0, d1 = unit(e - a), unit(w - e)
    c0, c1 = np.cross(h, d0), np.cross(h, d1)
    if np.dot(c0, d1) > 0:  # c points to the outside of the bend
        c0, c1 = -c0, -c1
    for s in (-1, 1):
        ring_plate(B['plate'], a, e, h, r[0], r[1], s * wide * .50, .011, 2)
        ring_plate(B['plate'], e, w, h, r[1] * .92, r[2], s * wide * .32, .009, 2)
    B['core'].rod(a + d0 * .04, e - d0 * .03, wide * .21, wide * .17, n=14)
    B['core'].rod(e + d1 * .02, w - d1 * .01, wide * .17, wide * .14, n=14)
    pin(B, e, h, r[1] * .94, wide * 1.32)
    long = np.linalg.norm(w - e)
    ram(B, a + d0 * np.linalg.norm(e - a) * .14 - c0 * r[0] * .95, e + d1 * long * .30 - c1 * r[1] * .95, wide * .20, .60)
    ram(B, e + d1 * long * .22 + c1 * r[1] * .75, w - d1 * .035 + c1 * r[2] * .7, wide * .13, .62)
    cover(B, a, e, c0, h, r[0] * 1.24, r[1] * 1.22)
    cover(B, e, w, c1, h, r[1] * 1.20, r[2] * 1.35, .16, .74)
    if leg:  # a guard over the knee
        k = unit(c0 + c1)
        d = np.cross(k, h)
        hull(B['plate'], [e + k * x + h * y + d * z for x, y, z in ((r[1] * 1.18, .026, .035), (r[1] * 1.18, -.026, .035), (r[1] * 1.18, .026, -.035), (r[1] * 1.18, -.026, -.035), (r[1] * .80, .046, .060), (r[1] * .80, -.046, .060), (r[1] * .80, .046, -.060), (r[1] * .80, -.046, -.060))])
    for s, q in ((1, .0065), (-1, .0050)):
        o = h * s * wide * .80
        lines.append(([a + o * .8 + d0 * .05, a + d0 * np.linalg.norm(e - a) * .55 + o, e + o * 1.25 + c0 * r[1] * .9, e + d1 * long * .35 + o, w - d1 * .03 + o * .45], q))


def station(kind, work, M, rng, lean=0.):
    """what the hands hold: it stands on the face, so that each body has a job. kind: lever or module. lean: how far the posts lean to the left of the body"""
    b, s, k = kit.Bag(), kit.Bag(), kit.Bag()
    lines = []
    for i, (g, d, bar) in enumerate(work):
        s.rod(g - bar * .085, g + bar * .085, .0125, n=16)
        root = g + d * .16
        for e in (-1, 1):  # a bow that carries the bar
            s.rod(g + bar * e * .080, root + bar * e * .060, .009, n=12)
        v = np.cross(d, bar)
        block(b, root + d * .035, bar, v, d, [(-.045, .070, .040, -.040, .012), (-.030, .092, .056, -.056, .016), (.045, .092, .056, -.056, .016), (.060, .070, .040, -.040, .012)])
        g0 = np.array([root[0], root[1], 0.]) + d * [1, 1, 0] * .50 + [lean, 0, 0]
        p = root + d * .040
        b.rod(g0, p, .030, .024, n=8)
        b.lathe(g0, (0, 0, 1), [(0, .095), (.025, .095), (.040, .050)], 8)
        lines.append(([p + d * .02, p + d * .12 + [0, 0, -.05], g0 + d * [1, 1, 0] * .10 + [0, 0, .30], g0 + d * [1, 1, 0] * .22 + [0, 0, -.02]], .013))
    a, c = work[0][0] + work[0][1] * .20, work[1][0] + work[1][1] * .20
    if kind == 'module':  # an open drawer of the ship between the hands: ribs, a row of cells, a cover that hangs on its hinge
        m, u = (a + c) / 2, unit(across([0, 0, 1], a - c))
        l = unit(a - c)
        f = np.cross(l, u)
        f = f if np.dot(f, work[0][1]) > 0 else -f
        w = np.linalg.norm(a - c) / 2 + .06
        for x in (-1, 1):
            b.add(*slab(m + l * x * w + f * .10, f, l, u, .11, .009, .060))
            for z in (-1, 1):
                b.add(*slab(m + f * (.10 + x * .10) + u * z * .055, l, f, u, w, .008, .008))
        for x in np.linspace(-w * .74, w * .74, 4):  # cells with a grip, one is half out
            q = m + l * x + f * (.03 if abs(x) > w * .5 or x < 0 else -.05)
            s.lathe(q, f, [(-.020, .014), (.0, .014), (.004, .030), (.020, .036), (.130, .036), (.136, .028), (.150, .028)], 20)
            s.rod(q - f * .026 - u * .024, q - f * .026 + u * .024, .007, n=10)
        k.lathe(m + f * .19 - l * w * .8, l, [(0, .016), (w * 1.6, .016)], 12)
    return b, s, k, lines


def slab(c, l, f, u, w, t, h):
    P = [c + l * x * w + f * y * t + u * z * h for z in (-1, 1) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    return np.array(P), [[3, 2, 1, 0], [4, 5, 6, 7]] + [[i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i] for i in range(4)]


def stand(H, G, N, M, seed, kind, lean=0.):
    """the body and its work as objects; the caller sets their place"""
    rng = np.random.default_rng(100 + seed)
    B, lines, work = make(H, G, N, M, seed)
    b, s, k, more = station(kind, work, M, rng, lean)
    out = []
    for name, bag, m, bev, smooth in (('core', B['core'], 'core', .0025, False), ('joint', B['steel'], 'joint', .0015, False), ('rod', B['rod'], 'rod', None, True), ('guard', B['plate'], 'plate', .0030, False), ('lens', B['lens'], 'lens', None, True), ('post', b, 'core', .004, False), ('grips', s, 'joint', .0015, False), ('cell', k, 'joint', None, True)):
        if bag.n:
            o = bag.make('cng ' + name, M[m], bev, 2, smooth)
            kit.recalc(o)
            if not smooth:
                o.data.shade_smooth()
                o.data.set_sharp_from_angle(angle=.6)
            out.append(o)
    out += [kit.tube('cng line', p, r, M['cable']) for p, r in lines + more]
    return out


__all__ = ['stand']
