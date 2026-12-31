"""What a hand does. A pose names for each hand the thing it holds and the place of that thing (holdL, holdR); settle() moves the wrist until the
closed hand is really there, and tells the room where the thing has to stand. So no hand holds air. Space of the page: x ahead, y up, z to the right."""
import numpy as np
from body import B
from pose import solve, unit

FIST = [(26, 34, 26), (50, 62, 36), (54, 64, 38), (56, 66, 40), (58, 66, 42)]
PINCH = [(16, 26, 20), (38, 42, 20), (44, 48, 22), (56, 60, 30), (62, 64, 34)]
FLAT = [(8, 8, 6), (5, 8, 5), (4, 7, 5), (5, 8, 5), (7, 10, 7)]
KEYS = [(12, 14, 10), (16, 26, 16), (14, 26, 16), (16, 28, 17), (20, 30, 18)]
CUP = [(18, 24, 18), (30, 36, 22), (32, 38, 24), (34, 40, 26), (38, 42, 28)]
HANG = [(10, 14, 10), (16, 24, 14), (18, 26, 16), (20, 28, 17), (24, 30, 18)]
# kind: (fingers, palm, side of the elbow, curl) for the right hand; z changes its sign for the left one
KIND = {
    'stick': ((.88, .02, -.30), (-.20, .0, -1), (-.2, -.8, .6), FIST),     # a lever that stands
    'bar': ((.92, .08, -.06), (.22, -.97, 0), (-.2, -.7, .8), FIST),       # a bar that lies across, held from above
    'pull': ((.90, .10, -.10), (.10, .97, 0), (-.2, -.8, .5), FIST),       # the same bar held from below
    'over': ((.35, .90, -.05), (.90, -.35, 0), (.2, -.6, 1), FIST),        # a bar over the head
    'knob': ((.86, -.30, -.18), (.12, -.92, -.35), (-.2, -.7, .8), PINCH), # a knob or a small switch between thumb and finger
    'pen': ((.62, -.40, -.48), (-.10, -.75, -.60), (-.3, -.6, 1), PINCH),  # a pencil or dividers on a table
    'chalk': ((.55, .75, -.20), (.45, -.40, -.70), (-.1, -.8, 1), PINCH),  # a pencil on a sheet of glass
    'flat': ((.96, -.05, -.10), (0, -1, 0), (-.4, -.3, 1), FLAT),
    'keys': ((.93, -.16, -.08), (0, -1, -.05), (-.4, -.5, 1), KEYS),
    'touch': ((.80, .45, -.12), (.42, -.85, -.1), (-.2, -.8, .8), [(14, 20, 14), (4, 8, 6), (22, 30, 18), (32, 40, 22), (40, 46, 26)]),  # one finger on a pane
    'ear': ((.52, .84, -.12), (.12, .0, -1), (.10, -1, .55), FIST),        # a handset at the head
    'cup': ((.90, .0, -.35), (-.25, .05, -1), (-.2, -.8, .6), CUP),        # round a thicker thing that stands
    'hang': ((.10, -1, -.02), (0, 0, -1), (-1, 0, .25), HANG),
}


def joints(N, s):
    """for each finger the four points from the knuckle to the tip"""
    out = []
    for a in range(1, 6):
        p = [N[B[f'f{a}{q}{s}']] for q in (1, 2, 3)]
        out.append(p + [p[2] + (p[2] - p[1]) * .85])
    return np.array(out)


def measure(kind, N, s):
    """the place of the held thing, its long axis, and where the palm looks"""
    J = joints(N, s)
    k = 1 if s == 'R' else -1
    palm = unit(np.cross(J[1, 0] - N[B['hand' + s]], J[4, 0] - N[B['hand' + s]])) * -k
    c = J[1:].mean(1)
    if kind in ('stick', 'bar', 'pull', 'over', 'ear', 'cup'):
        ax = unit(c[0] - c[3])
        return c.mean(0) + palm * (.004 if kind != 'cup' else .012), ax, palm
    if kind in ('knob', 'pen', 'chalk'):
        a, b = J[0, 3], J[1, 3]
        g = (a + b) / 2
        back = J[1, 0] + palm * -.004
        return g, unit(g - back), palm
    if kind == 'touch':
        return J[1, 3] + palm * .008, unit(J[1, 3] - J[1, 2]), palm
    tips = J[1:, 3]
    return tips.mean(0) + palm * .009, unit(tips[0] - tips[3]), palm


def ear(H, G, N, s):
    """the line of a handset from the ear to the mouth, page space: (cup at the ear, cup at the mouth, middle of the handle)"""
    i = B['head']
    k = float(H[i][1]) / 1.60
    e = 1 if s == 'R' else -1
    put = lambda p: (np.array(p) * k + [0, 0, 0]) @ G[i].T + N[i]
    return put((.030, .078, .088 * e)), put((.108, -.018, .050 * e)), put((.074, .038, .118 * e))


def eye(G, N, at):
    """a place before the eyes, in the axes of the head: at = ('eye', ahead, up, right) from the middle between them"""
    return (N[B['eyeL']] + N[B['eyeR']]) / 2 + G[B['head']] @ np.array(at[1:], float)


def settle(H, pose):
    """the pose with the hands at their things: G, N, and for each hand (kind, place, axis, palm)"""
    pose = dict(pose)
    want = {}
    for s, k in (('L', -1), ('R', 1)):
        h = pose.get('hold' + s)
        if not h:
            continue
        kind, at, opt = h[0], h[1], (h[2] if len(h) > 2 else {})
        f, p, e, curl = KIND[kind]
        m = np.array([1, 1, k])
        f, p, e = (np.array(opt.get(n, v), float) * m for n, v in (('fingers', f), ('palm', p), ('elbow', e)))
        head = isinstance(at, tuple) and at[0] == 'eye'
        want[s] = (kind, at if head or at is None else np.array(at, float))
        at = None if head else at
        pose.setdefault('curl' + s, opt.get('curl', curl))
        t0 = np.array(at if at is not None else (.05, H[B['head']][1], .15 * k), float)
        pose['hand' + s] = (t0 - unit(f) * .09, f, p, e)
    def goal(kind, at, s):
        if isinstance(at, tuple):
            return eye(G, N, at)
        return ear(H, G, N, s)[2] if kind == 'ear' and at is None else at
    G, N = solve(H, pose)
    for _ in range(14):
        for s, (kind, at) in want.items():
            t = goal(kind, at, s)
            T, *rest = pose['hand' + s]
            pose['hand' + s] = (T + (t - measure(kind, N, s)[0]) * .9, *rest)
        G, N = solve(H, pose)
    out = {}
    for s, (kind, at) in want.items():
        t = goal(kind, at, s)
        c, ax, palm = measure(kind, N, s)
        miss = np.linalg.norm(c - t)
        if miss > .012:
            print(f'hand {s} {kind}: {miss * 100:.0f} cm too far', flush=True)
        out[s] = (kind, c, ax, palm)
    return G, N, out


__all__ = ['settle', 'measure', 'ear']
