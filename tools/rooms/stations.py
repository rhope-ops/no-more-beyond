"""Stations for the bridges: working places that are built round the hands of the person who sits there. The cast file says where each hand is and what
it holds (grips.py); the control goes exactly there, and its shaft, slot or panel goes from there into the desk. Room space: metres, z up."""
import mathutils
import numpy as np

import bridge_kit as bk
import kit
import mat
import view

unit = lambda v: np.asarray(v, float) / max(1e-9, np.linalg.norm(v))


class Post:
    """the place of one person: root (x, y, z) and turn in degrees. p(ahead, right, up) gives a point, d(...) a direction, in the room"""
    def __init__(s, name, x, y, turn, z=0.):
        s.name, s.o, s.turn = name, np.array([x, y, z], float), turn
        a = np.radians(turn)
        s.f, s.r, s.u = np.array([np.sin(a), -np.cos(a), 0]), np.array([-np.cos(a), -np.sin(a), 0]), np.array([0, 0, 1.])
        s.hand = {}
        s.ear = {}
        q = np.load(f'cast/{name}.npz')
        R = np.array([[np.cos(a), -np.sin(a), 0], [np.sin(a), np.cos(a), 0], [0, 0, 1]])
        for h in 'LR':
            if f'hold{h}' in q:
                c, ax, palm = view.tob(q[f'hold{h}']) @ R.T
                s.hand[h] = (str(q[f'kind{h}']), c + s.o, ax, palm)
            if 'sight' in q:
                e = view.tob(q['sight']) @ R.T
                s.eye = (e[0] + s.o, e[1], e[2], e[3])
            if f'ear{h}' in q:
                s.ear[h] = view.tob(q[f'ear{h}']) @ R.T + s.o

    def p(s, f, r, u):
        return s.o + s.f * f + s.r * r + s.u * u

    def d(s, f, r, u):
        return s.f * f + s.r * r + s.u * u

    def local(s, q):
        q = np.asarray(q, float) - s.o
        return np.array([q @ s.f, q @ s.r, q[2]])

    def euler(s, pitch=0.):
        """a turn for boxes: x to the right of the person, y ahead, tilted so that the far side goes up by pitch"""
        y, z = s.f * np.cos(pitch) + s.u * np.sin(pitch), s.u * np.cos(pitch) - s.f * np.sin(pitch)
        return mathutils.Matrix(np.stack([s.r, y, z], 1).tolist()).to_euler()


class Plane:
    """a sloped face of a desk in the space of a Post: from (f0, u0) up to (f1, u1), half width w. at(a, b): a across -1..1 in metres, b up the slope in metres"""
    def __init__(s, post, f0, u0, f1, u1, w):
        s.post, s.w = post, w
        s.o = post.p(f0, 0, u0)
        s.a, s.b = post.r, unit(post.d(f1 - f0, 0, u1 - u0))
        s.n = np.cross(s.a, s.b)
        s.n = s.n if s.n[2] > 0 or s.n @ post.f < 0 else -s.n
        s.long = float(np.hypot(f1 - f0, u1 - u0))
        s.rot = mathutils.Matrix(np.stack([s.a, s.b, s.n], 1).tolist()).to_euler()

    def at(s, a, b, h=0.):
        return s.o + s.a * a + s.b * b + s.n * h

    def foot(s, p, along):
        """where a line from p along a direction meets the face"""
        along = unit(along)
        t = ((s.o - p) @ s.n) / (along @ s.n)
        return p + along * t

    def ab(s, p):
        return np.array([(p - s.o) @ s.a, (p - s.o) @ s.b])


def prism(bag, post, outline, r0, r1):
    """a plate or a body with a side outline [(ahead, up)] from r0 to r1 across"""
    n = len(outline)
    P = [post.p(f, r, u) for r in (r0, r1) for f, u in outline]
    F = [list(range(n))[::-1], list(range(n, 2 * n))] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
    bag.add(np.array(P), F)


def desk(M, post, w, face=(.36, .76, .62, .81), panel=(.64, .83, .80, 1.10), body='paint', cheek=None, knee=.52, foot=.80, name='desk'):
    """a working desk: two cheeks with a cut outline, a thin top, a raised instrument face in a frame, a round front edge worn by arms, a foot rail. Gives the two faces"""
    b, s, k = kit.Bag(), kit.Bag(), kit.Bag()
    f0, u0, f1, u1 = face
    g0, v0, g1, v1 = panel
    side = [(f0 - .015, u0 - .075), (f0 - .005, u0 + .012), (f1, u1 + .014), (g0 - .005, v0 + .012), (g1 - .01, v1 + .020), (g1 + .055, v1 + .012), (g1 + .075, v1 - .10), (foot + .055, .42), (foot + .055, .0), (foot - .20, .0), (foot - .17, .10), (knee + .05, .42), (knee - .02, u0 - .13)]
    for e in (-1, 1):
        prism(b, post, side, e * w, e * (w - .028))
    top = Plane(post, *face, w)
    pan = Plane(post, *panel, w)
    b.box(top.at(0, top.long / 2, -.014), (2 * w - .058, top.long + .02, .028), top.rot)
    b.box(pan.at(0, pan.long / 2, -.020), (2 * w - .058, pan.long, .030), pan.rot)
    prism(b, post, [(g1 + .050, v1 - .02), (g1 + .058, v1 - .10), (foot + .045, .42), (foot + .045, .05), (foot + .030, .05), (foot + .030, .42), (g1 + .040, v1 - .10), (g1 + .034, v1 - .02)], -w + .03, w - .03)
    prism(b, post, [(g1 - .012, v1 - .005), (g1 - .008, v1 + .012), (g1 + .050, v1 + .006), (g1 + .052, v1 - .03)], -w + .03, w - .03)
    k.rod(post.p(f0 - .004, -w + .02, u0 - .012), post.p(f0 - .004, w - .02, u0 - .012), .019, n=18)
    s.rod(post.p(foot - .16, -w + .02, .16), post.p(foot - .16, w - .02, .16), .016, n=14)
    for e in (-1, 1):  # screws in the frame of the instrument face
        for t in (.06, .5, .94):
            s.lathe(pan.at(e * (w - .045), pan.long * t, -.004), pan.n, [(0, .0065), (.003, .0065), (.0045, .004)], 8)
    b.make(name, M[body], .006)
    k.make(name + ' edge', M['pad'], smooth=True)
    s.make(name + ' steel', M['steel'], smooth=True)
    return top, pan


# ---- controls at the hand
def lever(M, hand, plane, long=None, head='grip', slot=.16, w=.05, k=1.):
    """a lever from the hand down through a slot in the desk; the slot runs where the lever can go"""
    _, c, ax, _ = hand
    ax = ax if ax[2] > 0 else -ax
    foot = plane.foot(c, -ax)
    s, g, b, d = kit.Bag(), kit.Bag(), kit.Bag(), kit.Bag()
    s.rod(foot - ax * .05, c, .0095 * k, n=14)
    g.lathe(c - ax * .062, ax, [(0, .010), (.004, .0155 * k), (.050, .0175 * k), (.095, .0170 * k), (.122, .0195 * k), (.136, .017 * k), (.142, .006)], 24)
    a, y = plane.ab(foot)
    y = np.clip(y, slot / 2 + .012, max(slot / 2 + .012, plane.long - slot / 2 - .012))
    b.box(plane.at(a, y, .003), (w + .030, slot + .040, .010), plane.rot)
    d.box(plane.at(a, y, .0078), (w * .36, slot, .002), plane.rot)
    for i in range(7):  # marks beside the slot
        s.box(plane.at(a + w * .42, y + slot * (i / 6 - .5), .0086), (.010, .0022, .001), plane.rot)
    s.make('lever', M['steel'], smooth=True)
    g.make('lever grip', M[head], smooth=True)
    b.make('gate', M['frame'], .002)
    d.make('slot', M['rubber'])
    return a, y


def throttles(M, hands, plane, n=4, gap=.062, seed=0):
    """a quadrant: a drum with arcs, and levers side by side; the ones in the hands stand where the hands are, the others where they were left"""
    rng = np.random.default_rng(seed)
    post = plane.post
    b, s, g, d = kit.Bag(), kit.Bag(), kit.Bag(), kit.Bag()
    got = [post.local(h[1]) for h in hands]
    r0, r1 = min(q[1] for q in got) - gap * .9, max(q[1] for q in got) + gap * .9
    f = np.mean([q[0] for q in got])
    hub = np.array([f + .01, 0, plane.foot(post.p(f, 0, 2.), [0, 0, -1])[2] - .02])
    R = .115
    k = max(3, int(round((r1 - r0) / gap)))
    rows = np.linspace(r0, r1, k + 1)
    for i, r in enumerate(rows):  # curved plates with gaps: the levers run between them
        q = [post.p(hub[0] - np.cos(t) * R, 0, hub[2] + np.sin(t) * R) for t in np.linspace(-.1, np.pi + .1, 18)]
        out = [(hub[0] - np.cos(t) * R, hub[2] + np.sin(t) * R) for t in np.linspace(-.1, np.pi + .1, 18)]
        prism(b, post, out, r - (gap * .36 if 0 < i < k else .006), r + (gap * .36 if 0 < i < k else .006))
        del q
    prism(d, post, [(hub[0] - np.cos(t) * R * .93, hub[2] + np.sin(t) * R * .93) for t in np.linspace(-.1, np.pi + .1, 18)], r0, r1)
    mids = (rows[:-1] + rows[1:]) / 2
    used = set()
    ways = []
    for q in got:
        i = int(np.argmin(np.abs(mids - q[1])))
        used.add(i)
        ways.append((q, i))
    for i, r in enumerate(mids):
        if i not in used:
            t = rng.choice([.75, 1.0, 1.9, 2.2])
            ways.append((np.array([hub[0] - np.cos(t) * .27, r, hub[2] + np.sin(t) * .27]), i))
    for q, i in ways:
        r = mids[i]
        a, t = post.p(hub[0], r, hub[2]), post.p(*q)
        ax = unit(t - a)
        s.rod(a, t, .0075, n=12)
        x = post.r
        g.lathe(t - x * .034, x, [(0, .006), (.003, .013), (.030, .0155), (.038, .0155), (.065, .013), (.068, .006)], 22) if i not in used else g.lathe(t - ax * .055, ax, [(0, .010), (.004, .015), (.050, .0175), (.095, .017), (.118, .020), (.130, .017), (.136, .006)], 24)
    b.make('quadrant', M['paint'], .003)
    d.make('quadrant core', M['rubber'], .002)
    s.make('quadrant levers', M['steel'], smooth=True)
    g.make('quadrant grips', M['grip'], smooth=True)


def yoke(M, hands, plane, col='steel', ring=False):
    """a wheel of two horns on a column; ring: a full ring through both hands with three flat arms"""
    post = plane.post
    c = [h[1] for h in hands]
    m = sum(c) / 2
    hub = m + post.f * .055 - post.u * .055
    s, g, b = kit.Bag(), kit.Bag(), kit.Bag()
    for h in hands:
        ax = h[2] if h[2][2] > 0 else -h[2]
        g.lathe(h[1] - ax * .066, ax, [(0, .012), (.004, .017), (.060, .0185), (.125, .0175), (.134, .010)], 24)
        e = np.sign((h[1] - m) @ post.r)
        if ring:
            continue
        kit.tube('horn', [h[1] + ax * .050, h[1] + ax * .085 - post.r * e * .02, hub + post.r * e * .11 + post.u * .085, hub + post.r * e * .03 + post.u * .02], .0125, M[col])
        kit.tube('horn', [h[1] - ax * .055, h[1] - ax * .085 - post.r * e * .02, hub + post.r * e * .10 - post.u * .045, hub + post.r * e * .03 - post.u * .01], .0125, M[col])
        s.lathe(h[1] + ax * .066 - post.f * .010, unit(ax * .7 - post.f * .7), [(0, .008), (.006, .008), (.008, .005)], 12)
    if ring:
        up = unit(sum(h[2] if h[2][2] > 0 else -h[2] for h in hands))
        up = unit(up - post.r * (up @ post.r))
        R = abs(float((c[1] - c[0]) @ post.r)) / 2
        kit.tube('rim', [m + (post.r * np.cos(t) + up * np.sin(t)) * R for t in np.linspace(0, 2 * np.pi, 48, endpoint=False)], .0135, M[col], cyclic=True)
        for t in (0, np.pi, -np.pi / 2):
            kit.tube('arm', [m + (post.r * np.cos(t) + up * np.sin(t)) * R, m + (post.r * np.cos(t) + up * np.sin(t)) * R * .5 + post.f * .02, hub], .010, M[col])
    b.lathe(hub + post.f * .035, -post.f, [(0, .050), (.05, .056), (.070, .052), (.078, .030), (.080, .001)], 28)
    foot = plane.foot(hub + post.f * .02, post.d(.18, 0, -1))
    d = unit(foot - hub)
    s.rod(hub, foot, .024, n=20)
    b.lathe(foot + d * .02, -d, [(0, .060), (.03, .058), (.045, .044), (.075, .038), (.09, .030)], 24)
    s.make('yoke steel', M['steel'], smooth=True)
    g.make('yoke grips', M['rubber'], smooth=True)
    b.make('yoke hub', M['paint'], .002)


def bar(M, hands, ends=None, r=.0145, sleeve=True, col='steel', name='bar'):
    """a straight bar through one or two hands; ends: how far it goes on past them. Gives its two ends"""
    if len(hands) == 2:
        a, b = hands[0][1], hands[1][1]
        ax = unit(b - a)
    else:
        a = b = hands[0][1]
        ax = hands[0][2]
    e = ends or (.075, .075)
    p, q = a - ax * e[0], b + ax * e[1]
    s, g = kit.Bag(), kit.Bag()
    s.rod(p, q, r * .82, n=18)
    if sleeve:
        for h in hands:
            g.lathe(h[1] - ax * .060, ax, [(0, r * .8), (.003, r * 1.12), (.117, r * 1.12), (.120, r * .8)], 22)
    s.make(name, M[col], smooth=True)
    if sleeve:
        g.make(name + ' grip', M['rubber'], smooth=True)
    return p, q


def rods(M, pairs, r=.012, col='steel'):
    s = kit.Bag()
    for a, b in pairs:
        s.rod(a, b, r, n=14)
    s.make('stays', M[col], smooth=True)


def knob(M, hand, plane, r=.020, scale=True):
    """a knob between thumb and finger, with a round scale under it"""
    c = hand[1]
    foot = plane.foot(c, -plane.n)
    h = max(.012, float((c - foot) @ plane.n))
    b, s, d = kit.Bag(), kit.Bag(), kit.Bag()
    b.lathe(foot + plane.n * .004, plane.n, [(0, r * 1.25), (.004, r * 1.2), (.007, r * .95), (h + .006, r * .90), (h + .009, r * .72), (h + .0095, .001)], 24)
    if scale:
        s.lathe(foot, plane.n, [(0, r * 2.3), (.003, r * 2.3), (.004, r * 2.1)], 36)
        for t in np.linspace(-2.3, 2.3, 13):
            u = plane.b * np.cos(t) + plane.a * np.sin(t)
            d.rod(foot + u * r * 1.55 + plane.n * .0046, foot + u * r * 2.0 + plane.n * .0046, .0009, n=4)
        s.make('knob scale', M['frame'], smooth=True)
        d.make('knob marks', M['mark'] if 'mark' in M else M['steel'])
    b.make('knob', M['rubber'], smooth=True)


def handset(M, post, h, cradle=None):
    """a telephone handset from the ear to the mouth through the closed hand; a coiled cord hangs down to the cradle"""
    e, m, _ = post.ear[h]
    c = post.hand[h][1]
    head = post.p(*(post.local((e + m) / 2) * [1, 0, 1]))
    b = kit.Bag()
    for q in (e, m):
        n = unit(head - q) if q is e else unit(head - q + post.u * .02)
        n = unit(n - unit(m - e) * (n @ unit(m - e)))
        b.lathe(q - n * .022, n, [(0, .012), (.004, .024), (.020, .027), (.028, .026), (.030, .020), (.026, .001)], 24)
    t = kit.tube('handset', [e + (e - head) * .10, e + (c - e) * .45 + (c - head) * .10, c, m + (c - m) * .45 + (c - head) * .10, m + (m - head) * .15], .0125, M['rubber'], 4)
    b.make('handset cups', M['rubber'], smooth=True)
    if cradle is not None:
        cord(M, m + (m - head) * .2, cradle)
    return t


def cord(M, a, b, sag=.16, r=.0032, coil=.009, turns=46, m=None):
    a, b = np.asarray(a, float), np.asarray(b, float)
    t = np.linspace(0, 1, turns * 8)
    P = a + (b - a) * t[:, None] - np.array([0, 0, sag]) * (4 * t * (1 - t))[:, None]
    d = np.gradient(P, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    u = np.cross(d, [.3, .9, .1])
    u /= np.linalg.norm(u, axis=1, keepdims=True)
    v = np.cross(d, u)
    k = 2 * np.pi * turns * t
    env = np.clip(np.minimum(t, 1 - t) * 14, 0, 1)
    return kit.tube('cord', P + (u * np.cos(k)[:, None] + v * np.sin(k)[:, None]) * (coil * env)[:, None], r, m or M['rubber'], 2)


def pencil(M, hand, tip, long=.15, r=.0042, name='pencil', m=None):
    """from the tip on the paper or the glass through thumb and finger"""
    g = hand[1]
    ax = unit(g - tip)
    b = kit.Bag()
    b.rod(tip, tip + ax * .016, .0008, r, n=10)
    b.rod(tip + ax * .016, tip + ax * long, r, n=10)
    b.make(name, m or M['pencil'], smooth=True)


def dividers(M, hand, plane, spread=.11):
    """two steel legs from a hinge under the fingers to two points on the chart"""
    c = hand[1]
    foot = plane.foot(c, -plane.n)
    hinge = c + plane.n * .045
    s, g = kit.Bag(), kit.Bag()
    d = unit(plane.a * .8 + plane.b * .6)
    low = foot - unit(plane.b) * 0
    k = max(.06, float((c - foot) @ plane.n))
    for e in (-1, 1):
        p = low + d * e * spread / 2 + plane.n * .001
        s.rod(p, hinge, .0016, .0060, n=8)
    g.lathe(hinge - d * .006, d, [(0, .010), (.012, .010)], 16)
    g.rod(hinge, hinge + plane.n * .024, .0045, n=12)
    del k
    s.make('dividers', M['steel'], smooth=True)
    g.make('dividers head', M['brass'] if 'brass' in M else M['steel'], smooth=True)


# ---- instruments
def scope(M, plane, a, b, r=.105, hood=.0, seed=0, colour=(1., .62, .22), power=2.2):
    """a round tube with a bearing ring and a bright sweep, blips behind it. hood: a rubber shade, that long"""
    rng = np.random.default_rng(seed)
    c = plane.at(a, b, .0)
    f, s, m, h = kit.Bag(), kit.Bag(), kit.Bag(), kit.Bag()
    s.lathe(c, plane.n, [(0, r * 1.34), (.012, r * 1.34), (.018, r * 1.26), (.018, r * 1.08), (.010, r * 1.0), (.004, r * .99)], 48, lids=False)
    f.lathe(c, plane.n, [(.003, r), (.006, r * .7), (.0075, .001)], 48)
    put = lambda t, q: c + plane.n * .0088 + (plane.b * np.cos(t) + plane.a * np.sin(t)) * r * q
    for q in (.33, .66, .97):
        t = np.linspace(0, 2 * np.pi, 49)
        for x, y in zip(t[:-1], t[1:]):
            m.rod(put(x, q), put(y, q), .0005, n=4)
    for t in np.arange(0, 2 * np.pi, np.pi / 18):
        s.rod(c + plane.n * .0185 + (plane.b * np.cos(t) + plane.a * np.sin(t)) * r * 1.10, c + plane.n * .0185 + (plane.b * np.cos(t) + plane.a * np.sin(t)) * r * 1.20, .0010, n=4)
    t0 = rng.uniform(0, 6.3)
    hot = kit.Bag()
    hot.rod(put(0, 0), put(t0, .97), .0013, n=4)
    for _ in range(11):
        t, q = t0 - rng.uniform(.05, 3.2), rng.uniform(.25, .92)
        e = rng.uniform(.03, .08)
        hot.rod(put(t - e, q), put(t + e, q), .0021, n=5)
    n = 40
    for i in range(n):  # the light that the sweep leaves behind
        q0, q1 = t0 - i * .026, t0 - (i + 1) * .026
        if i % 2 == 0:
            m.rod(put(q0, .05), put(q0, .96), .0012 * (1 - i / n), n=4)
    f.make('tube', M['tube'] if 'tube' in M else mat.light('tube', colour, .10), smooth=True)
    s.make('tube ring', M['frame'], smooth=True)
    m.make('tube marks', mat.light('tube marks', colour, power * .28))
    hot.make('tube sweep', mat.light('tube sweep', colour, power))
    if hood:
        h.lathe(c, plane.n, [(0, r * 1.30), (hood * .6, r * 1.26), (hood * .9, r * 1.02), (hood, r * 1.0), (hood * .99, r * .92), (hood * .6, r * 1.12), (.02, r * 1.20)], 40, lids=False)
        h.make('hood', M['rubber'], smooth=True)


def switches(M, plane, a0, a1, b, n=8, seed=0, lamps=True, guard=.2, size=1.):
    """a row of toggle switches on a strip with name plates and a lamp over each"""
    rng = np.random.default_rng(seed)
    b0, s, l, g, d = kit.Bag(), kit.Bag(), kit.Bag(), kit.Bag(), kit.Bag()
    b0.box(plane.at((a0 + a1) / 2, b, .002), (a1 - a0 + .03, .060 * size, .005), plane.rot)
    for i, a in enumerate(np.linspace(a0, a1, n)):
        s.lathe(plane.at(a, b - .006, .004), plane.n, [(0, .0068), (.004, .0066), (.005, .004)], 10)
        t = rng.choice([-.5, .5], p=[.35, .65])
        q = unit(plane.n + plane.b * t)
        s.rod(plane.at(a, b - .006, .006), plane.at(a, b - .006, .006) + q * .017 * size, .0021, .0034, n=10)
        g.box(plane.at(a, b - .024 * size, .0052), (.016, .006, .001), plane.rot)
        if lamps:
            (l if rng.random() < .42 else d).lathe(plane.at(a, b + .018 * size, .004), plane.n, [(0, .0052), (.003, .0050), (.0056, .003), (.0062, .0005)], 12)
        if rng.random() < guard:
            b0.box(plane.at(a - .010, b - .004, .012), (.0016, .030, .018), plane.rot)
            b0.box(plane.at(a + .010, b - .004, .012), (.0016, .030, .018), plane.rot)
    b0.make('switch strip', M['frame'], .001)
    s.make('switches', M['steel'], smooth=True)
    g.make('name plates', M['label'])
    if l.n:
        l.make('lamps lit', M['lamp'], smooth=True)
    if d.n:
        d.make('lamps dark', M['lampoff'], smooth=True)


def counter(M, plane, a, b, digits=5, seed=0, high=.020):
    """a mechanical counter: number wheels behind a slot"""
    rng = np.random.default_rng(seed)
    w = digits * high * .78 + .012
    f, k, t = kit.Bag(), kit.Bag(), kit.Bag()
    f.box(plane.at(a, b, .003), (w + .016, high * 1.9, .010), plane.rot)
    k.box(plane.at(a, b, .0082), (w, high * 1.35, .001), plane.rot)
    for i in range(digits):
        for st in bk.hand_text(str(rng.integers(10)), 0, 0, high, np.random.default_rng(5), 0.):
            q = [plane.at(a - w / 2 + .008 + i * high * .78 + x, b - high / 2 + z, .0092) for x, z in st]
            for x, y in zip(q[:-1], q[1:]):
                if np.linalg.norm(x - y) > 1e-5:
                    t.rod(x, y, high * .045, n=4)
    f.make('counter', M['frame'], .001)
    k.make('counter slot', M['rubber'])
    t.make('counter numbers', M['mark'])


def dial(M, plane, a, b, r, seed=0):
    bags = [kit.Bag() for _ in range(3)]
    bk.dial(M, plane.at(a, b, .0), plane.n, r, *bags, seed)
    bags[0].make('rim', M['brass'], smooth=True)
    bags[1].make('face', M['face'])
    bags[2].make('marks', M['mark'])


def patch(M, plane, a0, a1, b0, b1, nu, nv, cables=5, seed=0):
    """a plug board: rows of sockets, some joined by cables"""
    rng = np.random.default_rng(seed)
    b, s, d = kit.Bag(), kit.Bag(), kit.Bag()
    b.box(plane.at((a0 + a1) / 2, (b0 + b1) / 2, .002), (a1 - a0 + .03, b1 - b0 + .03, .006), plane.rot)
    q = [(a, c) for a in np.linspace(a0, a1, nu) for c in np.linspace(b0, b1, nv)]
    for a, c in q:
        s.lathe(plane.at(a, c, .005), plane.n, [(0, .0062), (.003, .0060), (.0032, .0036), (.001, .0036)], 10, lids=False)
        d.lathe(plane.at(a, c, .0052), plane.n, [(0, .0036), (.0004, .0036)], 8)
    ix = rng.permutation(len(q))
    for i in range(cables):
        x, y = plane.at(*q[ix[2 * i]], .006), plane.at(*q[ix[2 * i + 1]], .006)
        n = plane.n
        kit.tube('patch cable', [x, x + n * .035, x + n * .06 - plane.b * .03, (x + y) / 2 + n * .06 - plane.b * rng.uniform(.04, .09), y + n * .06 - plane.b * .03, y + n * .035, y], .0032, M['cable'] if 'cable' in M else M['rubber'], 2)
        s.rod(x, x + n * .028, .0050, n=10)
        s.rod(y, y + n * .028, .0050, n=10)
    b.make('patch board', M['frame'], .001)
    s.make('sockets', M['steel'], smooth=True)
    d.make('socket holes', M['rubber'])


def paper(name, plane, a, b, w, h, m, up=.0025, turn=0., curl=.0):
    """a sheet that does not lie quite flat"""
    x, y = np.meshgrid(np.linspace(-.5, .5, 14), np.linspace(-.5, .5, 10), indexing='ij')
    c, s = np.cos(turn), np.sin(turn)
    X, Y = x * w * c - y * h * s, x * w * s + y * h * c
    Z = up + curl * np.maximum(0, np.abs(x) - .36) * w * 1.2 + .0012 * np.sin(x * 9 + y * 5)
    P = plane.o + plane.a * (a + X)[..., None] + plane.b * (b + Y)[..., None] + plane.n * Z[..., None]
    o = kit.grid(name, P[..., 0], P[..., 1], P[..., 2], m)
    kit.recalc(o)
    return o


def held_things(M, name, at, turn):
    """for a look at one person alone: plain bars and balls where the hands hold"""
    p = Post(name, at[0], at[1], turn)
    b = kit.Bag()
    for h, (kind, c, ax, palm) in p.hand.items():
        if kind in ('stick', 'bar', 'pull', 'over'):
            b.rod(c - ax * .10, c + ax * .10, .015, n=16)
        elif kind == 'ear':
            handset(M, p, h)
        elif kind in ('knob', 'pen', 'chalk', 'touch'):
            b.lathe(c - [0, 0, .008], (0, 0, 1), [(0, .002), (.004, .008), (.012, .008), (.016, .002)], 12)
        else:
            b.box(c - palm * -.006, (.22, .18, .012), mathutils.Vector((0, 0, 1)).rotation_difference(mathutils.Vector(-palm)).to_euler())
    if b.n:
        b.make('things', M['grip'], smooth=False)


# ---- cold slabs and panes (Navy), hexagon boards and master arms (Federation)
def slabkeys(M, plane, a0, a1, b0, b1, nu, nv, seed=0, lit=.12, high=.008):
    """flat keys of black plate over a pane of light: the light stands in the joints, and a few keys are lit themselves"""
    rng = np.random.default_rng(seed)
    b, l, k, u = kit.Bag(), kit.Bag(), kit.Bag(), kit.Bag()
    b.box(plane.at((a0 + a1) / 2, (b0 + b1) / 2, -.002), (a1 - a0 + .026, b1 - b0 + .026, .006), plane.rot)
    u.box(plane.at((a0 + a1) / 2, (b0 + b1) / 2, .0016), (a1 - a0, b1 - b0, .001), plane.rot)
    da, db = (a1 - a0) / nu, (b1 - b0) / nv
    for j in range(nv):
        i = 0
        while i < nu:
            w = 2 if rng.random() < .22 and i < nu - 1 else 1
            c = plane.at(a0 + (i + w / 2) * da, b0 + (j + .5) * db, .002 + high / 2)
            (l if w == 1 and rng.random() < lit else k).box(c, (da * w - .0035, db - .0035, high), plane.rot)
            i += w
    b.make('key bed', M['frame'], .002)
    u.make('key light', M['under'])
    k.make('keys', M['key'], .0012)
    if l.n:
        l.make('keys lit', M['keylit'], .0012)


def pane(M, plane, w, b0, b1, seed=0, light='line', back=True, course=True):
    """a pane of dark glass with thin lines: columns of marks as a machine writes them, a course with its places, a level at the side"""
    rng = np.random.default_rng(seed)
    if back:
        b, f = kit.Bag(), kit.Bag()
        b.box(plane.at(0, (b0 + b1) / 2, -.006), (2 * w, b1 - b0, .006), plane.rot)
        for e in (-1, 1):
            f.box(plane.at(e * (w + .004), (b0 + b1) / 2, -.008), (.008, b1 - b0 + .012, .016), plane.rot)
        f.box(plane.at(0, b0 - .004, -.008), (2 * w + .016, .008, .016), plane.rot)
        b.make('pane', M['pane'])
        f.make('pane frame', M['frame'], .002)
    m, h = kit.Bag(), kit.Bag()
    put = lambda a, c: plane.at(a, c, -.0018)
    left = -w + .02
    long = b1 - b0
    for r in range(int((long - .03) / .017)):  # marks in rows, in two columns
        y = b1 - .018 - r * .017
        for x0, n in ((left, 5), (left + w * .55, 4)):
            if rng.random() < .85:
                x = x0
                for _ in range(n):
                    d = rng.choice([.004, .008, .013])
                    (h if rng.random() < .10 else m).rod(put(x, y), put(x + d, y), .0011, n=4)
                    x += d + .004
    if course:
        c = np.array([w * .20, b0 + long * .46])
        for q in (.032, .060, .088):
            t = np.linspace(rng.uniform(0, 1), rng.uniform(4.2, 6.2), 40)
            for x, y in zip(t[:-1], t[1:]):
                p, r_ = c + np.array([np.cos(x), np.sin(x) * .72]) * q, c + np.array([np.cos(y), np.sin(y) * .72]) * q
                if abs(p[0]) < w - .01 and abs(r_[0]) < w - .01 and b0 + .01 < min(p[1], r_[1]) and max(p[1], r_[1]) < b1 - .01:
                    m.rod(put(*p), put(*r_), .0007, n=4)
        a = c + [-.06, -.05]
        for i in range(5):
            e = a + np.array([.026, .018 + .004 * i])
            h.rod(put(*a), put(*e), .0012, n=4)
            h.rod(put(e[0] - .004, e[1]), put(e[0] + .004, e[1]), .0016, n=4)
            a = e
    m.make('pane marks', M[light])
    h.make('pane marks hot', M[light + 'hot'])


def hexboard(M, plane, nu, nv, pitch=.044, b0=.03, seed=0, lit=.14):
    """a board of six-sided keys in the order of the wall: a lit key is a cell that the arm goes to"""
    rng = np.random.default_rng(seed)
    k, l, g, b = kit.Bag(), kit.Bag(), kit.Bag(), kit.Bag()
    for j in range(nv):
        for i in range(nu):
            a = (i - (nu - 1) / 2 + (.5 if j % 2 else 0)) * pitch - pitch * .25
            c = b0 + j * pitch * .87
            q = plane.at(a, c)
            h = .0055 + rng.choice([0, 0, .0022])
            (l if rng.random() < lit else k).lathe(q, plane.n, [(0, pitch * .50), (h, pitch * .50), (h + .002, pitch * .43), (h + .0021, .001)], 6)
            if rng.random() < .30:
                g.lathe(q + plane.n * (h + .0022), plane.n, [(0, pitch * .40), (.0008, .40 * pitch), (.0008, .35 * pitch), (0, .35 * pitch)], 6, lids=False)
    b.box(plane.at(0, b0 + (nv - 1) * pitch * .435, -.005), (nu * pitch + .05, nv * pitch * .87 + .04, .010), plane.rot)
    b.make('hex bed', M['frame'], .003)
    k.make('hex keys', M['key'])
    if l.n:
        l.make('hex keys lit', M['keylit'])
    if g.n:
        g.make('hex rings', M['gold'])


def master(M, post, hand, base, elbow, trigger=True):
    """a small arm with the joints of the large one: what the hand does here, the arm at the wall does there"""
    c, ax = hand[1], hand[2]
    ax = ax if ax[2] > 0 else -ax
    j, l, g, s = kit.Bag(), kit.Bag(), kit.Bag(), kit.Bag()
    base, elbow = post.p(*base), post.p(*elbow)
    wrist = c + post.f * .085 - post.u * .02
    side = unit(np.cross(elbow - base, wrist - elbow))
    side = side if abs(side @ post.r) < .3 else side * np.sign(side @ post.r)

    def drum(p, d, r, w):
        j.lathe(p - d * w / 2, d, [(0, r * .8), (.003, r), (w - .003, r), (w, r * .8)], 26)
        for e in (-1, 1):
            g.lathe(p + d * e * (w / 2 + .0004), d * e, [(0, r * .70), (.0022, r * .70), (.0022, r * .56), (0, r * .56)], 26, lids=False)
            s.lathe(p + d * e * w / 2, d * e, [(0, r * .34), (.004, r * .32), (.006, r * .2)], 6)

    def link(p, q, w):
        d = unit(q - p)
        n = np.cross(side, d)
        for e in (-1, 1):
            o = side * e * .013
            P = [p + n * w + o, p - n * w + o, q - n * w * .72 + o, q + n * w * .72 + o]
            P += [v + side * e * .006 for v in P]
            l.add(P, [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]])
        for f in (.25, .5, .75):
            m = p + (q - p) * f
            l.rod(m - side * .013, m + side * .013, w * .30, n=10)
    drum(base, side, .036, .052)
    drum(elbow, side, .030, .048)
    drum(wrist, side, .022, .040)
    link(base, elbow, .022)
    link(elbow, wrist, .017)
    kit.tube('hose', [base - post.f * .03, base * .5 + elbow * .5 + post.f * .055, elbow + post.f * .045 + post.u * .02, elbow * .5 + wrist * .5 + post.u * .045, wrist + post.u * .02], .0045, M['rubber'])
    # a fork from the wrist holds the grip at both ends
    for e in (-1, 1):
        s.rod(wrist + ax * e * .012, wrist + ax * e * .070 - post.f * .012, .0055, n=10)
        s.rod(wrist + ax * e * .070 - post.f * .012, c + ax * e * .074, .0055, n=10)
        j.lathe(c + ax * e * .078, -ax * e, [(0, .010), (.004, .018), (.012, .019), (.016, .012)], 20)
    j.lathe(c - ax * .066, ax, [(0, .0135), (.02, .0165), (.045, .0155), (.075, .0170), (.11, .0160), (.132, .0135)], 22)
    if trigger:
        s.rod(c + ax * .052 + post.f * .012, c + ax * .052 - post.f * .022, .006, n=10)
    kit.recalc(l.make('master links', M['arm'], .0015))
    j.make('master joints', M['arm'], smooth=True)
    g.make('master gold', M['gold'], smooth=True)
    s.make('master steel', M['steel'], smooth=True)
