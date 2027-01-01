"""Models for the living new game (previews/westerlund/alive-*.js): takes corners as export.mjs writes them, or a place that place.py built, and packs them small.

  python alive.py WORK OUT NAME …       NAME: capital, ships. WORK/exu-*.f32 come from export.mjs

A corner in the page has 20 bytes: place 3 x int16, roughness and kind, metal; normal 3 x int8 and open sky; colour 3 x uint8 and glow; the light that was worked out before, 3 x uint8 and how strong.
In the file each byte of the corners has its own row, as steps from one corner to the next, and a triangle names its corners by how far back they were last used. Deflate, base64.
"""
import base64
import json
import subprocess
import sys
import zlib
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
RANGE = 16.  # the brightest light of a corner


def pack(a, sky=None, light=None, scale=1.):
    """a: corners x 13 (place 3, normal 3, colour 3, rough, metal, glow, kind). gives (numbers for the page, bytes)"""
    a = np.asarray(a, 'f8')
    p = a[:, :3] * scale
    o = (p.max(0) + p.min(0)) / 2
    r = max(np.abs(p - o).max(), 1e-3)
    n = len(a)
    v = np.zeros((n, 20), 'u1')
    v[:, :6] = np.round((p - o) / r * 32767).astype('<i2').view('u1').reshape(n, 6)
    v[:, 6] = np.round(a[:, 9].clip(0, 1) * 31).astype(int) * 8 + a[:, 12].round().astype(int).clip(0, 7)
    v[:, 7] = np.round(a[:, 10].clip(0, 1) * 255)
    nn = a[:, 3:6] / (np.linalg.norm(a[:, 3:6], axis=1, keepdims=True) + 1e-9)
    v[:, 8:11] = np.round(nn * 127).astype('i1').view('u1').reshape(n, 3)
    v[:, 11] = 127 if sky is None else np.round(np.asarray(sky, float).clip(0, 1) * 127)
    v[:, 12:15] = np.round(a[:, 6:9].clip(0, 1) ** (1 / 2.2) * 255)
    v[:, 15] = np.round(a[:, 11].clip(0, 1) * 255)
    if light is not None:
        q = np.sqrt(np.clip(np.asarray(light, float) / RANGE, 0, 1))  # a root, so that dark places keep their steps
        m = np.maximum(q.max(1), 1 / 255)
        m = np.ceil(m * 63) / 63
        v[:, 16:19] = np.round(q / m[:, None] * 255)
        v[:, 19] = np.round(m * 255)
    u, first, back = np.unique(v.view([('', 'u1')] * 20).ravel(), return_index=True, return_inverse=True)
    order = np.argsort(first)
    rank = np.empty(len(u), 'i8')
    rank[order] = np.arange(len(u))
    ix = rank[back]
    w = v[first[order]]
    # steps: 16 bit for the places, 8 bit for the rest
    P = w[:, :6].copy().view('<u2').reshape(-1, 3)
    dP = np.diff(P, axis=0, prepend=P[:0].reshape(0, 3) if len(P) == 0 else np.zeros((1, 3), '<u2')).astype('<u2').view('u1').reshape(-1, 6)
    dB = np.diff(w[:, 6:].astype('i2'), axis=0, prepend=np.zeros((1, 14), 'i2')).astype('u1')
    top = np.maximum.accumulate(np.r_[-1, ix])[:-1] + 1  # the next new corner at this point
    d = (top - ix).astype('<u4').view('u1').reshape(-1, 4)
    raw = np.concatenate([dP, dB], 1).T.tobytes() + d.T.tobytes()
    return [len(w), len(ix), round(float(r), 4), *[round(float(x), 3) for x in o]], raw


def write(out, name, things, note, extra=None):
    """things: {name: pack()}"""
    head, blob = {}, b''
    for k, (h, raw) in things.items():
        z = zlib.compress(raw, 9)
        head[k] = [*h, len(blob), len(z)]
        blob += z
    f = Path(out) / f'alive-{name}.js'
    f.write_text(f'// {note}. Made by tools/lives/alive.py: for each thing its corners, corners of triangles, size, middle, first byte, bytes\nexport default {{ m: {json.dumps(head)}, x: {json.dumps(extra)}, d: \'{base64.b64encode(blob).decode()}\' }};\n')
    print(f.name, {k: h[1] // 3 for k, h in head.items()}, 'triangles', f.stat().st_size // 1024, 'KB', flush=True)


def tool(work, name):
    if not (work / name).exists() or (work / name).stat().st_mtime < (HERE / f'{name}.c').stat().st_mtime:
        subprocess.run(['gcc', '-O3', '-march=native', '-ffast-math', '-w', '-o', work / name, HERE / f'{name}.c', '-lm', '-lpthread'], check=True)
    return work / name


def sky(work, name, a, rays=64):
    f, g = work / f'{name}-sky.f32', work / f'{name}-sky.u8'
    a.astype('f4').tofile(f)
    subprocess.run([tool(work, 'bake'), f, g, str(rays)], check=True)
    f.unlink()
    return np.fromfile(g, 'u1') / 255.


def fewer(a, cell):
    """the same shape with fewer triangles, for far away: corners in one small cube become one"""
    p = a[:, :3]
    k = np.floor(p / cell).astype('i8')
    n = np.argmax(np.abs(a[:, 3:6]), 1) * 2 + (np.take_along_axis(a[:, 3:6], np.argmax(np.abs(a[:, 3:6]), 1)[:, None], 1)[:, 0] > 0)
    _, i = np.unique(k, axis=0, return_inverse=True)
    i = i.ravel()
    c = np.bincount(i)
    m = np.stack([np.bincount(i, p[:, x]) / c for x in range(3)], 1)
    b = a.copy()
    b[:, :3] = m[i]
    t = i.reshape(-1, 3)
    ok = (t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])
    b, t = b.reshape(-1, 3, a.shape[1])[ok], t[ok]
    _, j = np.unique(np.c_[np.sort(t, 1), n.reshape(-1, 3)[ok][:, 0]], axis=0, return_index=True)
    b = b[np.sort(j)]
    g = np.cross(b[:, 1, :3] - b[:, 0, :3], b[:, 2, :3] - b[:, 0, :3])
    l = np.linalg.norm(g, axis=1)
    b = b[l > 1e-9]
    return b.reshape(-1, a.shape[1])


def skin(R=4000., L=32000., arc=.185 * 2 * np.pi, seed=4):
    """the outside of one strip of land: a city wall of halls, tanks, trenches and rails, 15 to 90 m high. It lies round the x axis, its middle at the top (+y)"""
    rnd, out, W = np.random.default_rng(seed), [], R * arc

    def box(x0, x1, s0, s1, h0, h1, c, m=(.55, .35, 0, 1), slope=0., win=False):
        c = np.asarray(c, 'f8')
        a = [np.array([x, (R + h) * np.cos(s / R), (R + h) * np.sin(s / R)]) for x, s, h in ((x0, s0, h0), (x1, s0, h0), (x1, s1, h0), (x0, s1, h0), (x0 + slope, s0 + slope, h1), (x1 - slope, s0 + slope, h1), (x1 - slope, s1 - slope, h1), (x0 + slope, s1 - slope, h1))]
        for f in ((4, 7, 6, 5), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
            p = [a[i] for i in f]
            n = np.cross(p[1] - p[0], p[2] - p[0])
            n /= np.linalg.norm(n)
            mid = sum(p) / 4 - sum(a) / 8
            if n @ mid < 0:
                n, p = -n, p[::-1]
            for i in (0, 1, 2, 0, 2, 3):
                out.append([*p[i], *n, *c, *m])

    def split(x0, x1, s0, s1, d):
        w, h = x1 - x0, s1 - s0
        if d and (max(w, h) > 420 or (max(w, h) > 130 and rnd.random() < .72)):
            f = rnd.uniform(.34, .66)
            if w > h * rnd.uniform(.8, 1.25):
                split(x0, x0 + w * f, s0, s1, d - 1), split(x0 + w * f, x1, s0, s1, d - 1)
            else:
                split(x0, x1, s0, s0 + h * f, d - 1), split(x0, x1, s0 + h * f, s1, d - 1)
            return
        k, g = rnd.random(), max(2.5, .03 * min(w, h))
        if k < .10:
            return  # a yard between the halls
        v = rnd.normal(0, .016)
        c = np.array([.225, .228, .222]) + v + (np.array([.07, .062, .045]) if k > .90 else np.array([-.09, -.085, -.075]) if k < .22 else 0)
        H = rnd.choice([14, 20, 28, 40, 60], p=[.28, .3, .24, .13, .05]) * rnd.uniform(.8, 1.2)
        box(x0 + g, x1 - g, s0 + g, s1 - g, 0, H, c, slope=H * .22 if k > .5 else 0)
        if min(w, h) > 90 and rnd.random() < .55:  # what stands on the roof
            u = rnd.uniform(.12, .3, 4)
            box(x0 + w * u[0], x1 - w * u[1], s0 + h * u[2], s1 - h * u[3], H, H * 1.25 + 7, c * .82)
        if rnd.random() < .20 and max(w, h) > 120:  # a lit row of windows along the roof edge
            if w > h:
                box(x0 + w * .2, x1 - w * .2, (s0 + s1) / 2 - 1.6, (s0 + s1) / 2 + 1.6, H, H * 1.25 + 9, (1, .76, .43), (.12, 0, .6, 7))
            else:
                box((x0 + x1) / 2 - 1.6, (x0 + x1) / 2 + 1.6, s0 + h * .2, s1 - h * .2, H, H * 1.25 + 9, (1, .76, .43), (.12, 0, .6, 7))
    n = 20
    for i in range(n):  # one street round the wall every 1.6 km, and two long ones
        x0, x1 = -L / 2 + L * i / n + 22, -L / 2 + L * (i + 1) / n - 22
        for j in range(3):
            split(x0, x1, -W / 2 + W * j / 3 + 26, -W / 2 + W * (j + 1) / 3 - 26, 7)
    for s in (-W / 6, W / 6):  # the rails of the wall, on low towers
        box(-L / 2, L / 2, s - 7, s + 7, 6, 13, (.16, .16, .155), (.38, .9, 0, 1))
    for e in (-1, 1):  # the thick edge beside the glass
        for i in range(80):
            box(-L / 2 + L * i / 80, -L / 2 + L * (i + 1) / 80 - 12, *sorted((e * (W / 2 - 34), e * (W / 2 - 4))), 0, 46, (.20, .20, .195), slope=6)
    return np.array(out)


def main(work, out, names):
    work, out = Path(work), Path(out)
    load = lambda n: np.fromfile(work / f'exu-{n}.f32', 'f4').reshape(-1, 13)
    if 'capital' in names:
        a, cut = load('K-colony1'), np.cumsum([0, *json.loads((work / 'exu-K-colony1-parts.json').read_text())]) * 3
        f = work / 'capital-sky.npy'  # slow, so it is kept
        s = np.load(f) if f.exists() else sky(work, 'capital', a, 48)
        np.save(f, s)
        things = {}
        for i, n in enumerate(('frame', 'west', 'east')):
            b, q = a[cut[i]:cut[i + 1]].astype('f8'), s[cut[i]:cut[i + 1]]
            if n == 'frame':  # the lids over the mouths of the two hubs go: there the tunnel is open
                t = b.reshape(-1, 3, 13)
                d = np.minimum(np.hypot(t[:, :, 1], t[:, :, 2] - 1500), np.hypot(t[:, :, 1], t[:, :, 2] + 1500))
                x0, x1 = t[:, :, 0].min(1), t[:, :, 0].max(1)
                ok = ~((d.max(1) < 90) & (((x0 > 1869) & (x1 < 1871)) | ((x0 > 1749) & (x1 < 1831) & ((d.max(1) < 41) | (x1 - x0 < 1)))))
                b, q = t[ok].reshape(-1, 13), q.reshape(-1, 3)[ok].ravel()
            else:  # the large plates of the model are 800 m wide: skin() is there in their place
                t = b.reshape(-1, 3, 13)
                r = np.hypot(t[:, :, 1], t[:, :, 2] - (-1500 if np.median(t[:, :, 2]) < 0 else 1500))
                ok = ~((r.min(1) > 402.5) & (r.max(1) < 440) & (np.abs(t[:, :, 0]).max(1) < 1602) & ((t[:, 0, 12] == 2) | (t[:, 0, 11] > .5)))
                b, q = t[ok].reshape(-1, 13), q.reshape(-1, 3)[ok].ravel()
                print(n, 'plates out', (~ok).sum())
            m = (np.abs(b[:, 9] - .24) < .01) & (np.abs(b[:, 10] - .55) < .01)  # the mirrors: calm, without glitter
            b[m, 6:9], b[m, 9], b[m, 10] = (.30, .33, .37), .46, .3
            k = (b[:, 11] < .05) & (np.abs(b[:, 5]) + np.abs(b[:, 4]) > .2)  # the shell is one city wall and no quilt: its colours come nearer to each other
            b[k, 6:9] = b[k, 6:9] * .14 + np.median(b[k, 6:9], 0) * .86
            things[n] = pack(b, q, scale=10.)
        a = skin()
        things['skin'] = pack(a, sky(work, 'skin', a, 48), scale=1.)
        write(out, 'capital', things, 'Two Rivers, the capital of the Union, in metres')
    if 'crew' in names:  # suits in a few poses each, shown one after another
        things, k = {}, {'walk': ('magnetWalk', 8, ':{"stride":0.5,"hold":0.66,"up":0.055,"sec":1.75}'), 'drift': ('float', 4, ''), 'work': ('work', 4, '')}
        for n, (pose, m, o) in k.items():
            for i in range(m):
                f = work / f'crew-{n}{i}.f32'
                if not f.exists():
                    subprocess.run(['node', HERE / 'export.mjs', work, sys.argv[-1], 'suit', f'crew-{n}{i}:exu:suit:{pose}:{i / m}{o}'], check=True)
                a = np.fromfile(f, 'f4').reshape(-1, 13)
                b = fewer(a, .068)
                things[f'{n}{i}'] = pack(b, sky(work, 'crew', b, 24))
        write(out, 'crew', things, 'Suits of the Union at work')
    if 'ships' in names:
        things = {}
        for n in ('role1', 'ship1', 'role3', 'craft2', 'craft3', 'craft4'):
            a = load(f'P-{n}')
            things[n] = pack(a, sky(work, n, a))
            size = np.ptp(a[:, :3], 0).max()
            b = fewer(a, size / 46)
            things[n + '-far'] = pack(b, sky(work, n, b))
        write(out, 'ships', things, 'Ships of the Union, near and far')
    if 'factions' in names:
        FACS = {
            'spc': ('spc-K-colony1', [('s0', 'spc-P-ship1'), ('s1', 'spc-R-role1'), ('s2', 'spc-B-ship1'), ('s3', 'spc-A-craft3')]),
            'mma': ('mma-K-colony1', [('s0', 'mma-P-ship1'), ('s1', 'mma-P-ship5')]),
            'gfd': ('gfd-K-colony1', [('s0', 'gfd-A-ship1'), ('s1', 'gfd-A-craft3')]),
            'jsn': ('jsn-K-colony1', [('s0', 'jsn-P-ship1'), ('s1', 'jsn-A-craft3')]),
            'nmb': ('nmb-K-colony1', [('s0', 'nmb-P-ship1'), ('s1', 'nmb-P-craft1')]),
            'uic': ('uic-K-colony1', [('s0', 'uic-A-ship1'), ('s1', 'uic-A-ship2')]),
            'cng': ('cng-K-colony1', [('s0', 'cng-O-fighter1'), ('s1', 'cng-A-ship1')]),
            'asi': ('asi-A-station3', [('s0', 'asi-A-ship1'), ('s1', 'asi-R-role3')]),
        }
        for fac, (cap_file, ship_list) in FACS.items():
            things = {}
            a = np.fromfile(work / f'{cap_file}.f32', 'f4').reshape(-1, 13).astype('f8')
            # Normalize capital scale to ~3600m span so every faction capital frames cleanly
            span = np.ptp(a[:, :3], 0).max()
            if len(a) // 3 > 52000:
                cell = span / (260. if fac == 'spc' else 155.)
                a = fewer(a, cell)
            sc = 3200. / max(span, 1.)
            a[:, :3] = (a[:, :3] - (a[:, :3].max(0) + a[:, :3].min(0)) * .5) * sc
            things['cap'] = pack(a, sky(work, f'{fac}-cap', a, 24), scale=1.)
            meta = {'capSpan': round(float(np.ptp(a[:, :3], 0).max()), 1), 'ships': {}}
            for key, sf in ship_list:
                b = np.fromfile(work / f'{sf}.f32', 'f4').reshape(-1, 13).astype('f8')
                b_span = np.ptp(b[:, :3], 0).max()
                if len(b) // 3 > 22000:
                    b = fewer(b, b_span / 120.)
                b[:, :3] -= (b[:, :3].max(0) + b[:, :3].min(0)) * .5
                things[key] = pack(b, sky(work, f'{fac}-{key}', b, 24), scale=1.)
                meta['ships'][key] = {'len': round(float(b_span), 1)}
            write(out, f'f-{fac}', things, f'Capital and ships of {fac}', meta)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], sys.argv[3:])

