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
    b, t = b.reshape(-1, 3, 13)[ok], t[ok]
    _, j = np.unique(np.c_[np.sort(t, 1), n.reshape(-1, 3)[ok][:, 0]], axis=0, return_index=True)
    b = b[np.sort(j)]
    g = np.cross(b[:, 1, :3] - b[:, 0, :3], b[:, 2, :3] - b[:, 0, :3])
    l = np.linalg.norm(g, axis=1)
    b = b[l > 1e-9]
    return b.reshape(-1, 13)


def main(work, out, names):
    work, out = Path(work), Path(out)
    load = lambda n: np.fromfile(work / f'exu-{n}.f32', 'f4').reshape(-1, 13)
    if 'capital' in names:
        a, cut = load('K-colony1'), np.cumsum([0, *json.loads((work / 'exu-K-colony1-parts.json').read_text())]) * 3
        s = sky(work, 'capital', a, 48)
        things = {}
        for i, n in enumerate(('frame', 'west', 'east')):
            b, q = a[cut[i]:cut[i + 1]], s[cut[i]:cut[i + 1]]
            things[n] = pack(b, q, scale=10.)
        write(out, 'capital', things, 'Two Rivers, the capital of the Union, in metres')
    if 'ships' in names:
        things = {}
        for n in ('role1', 'ship1', 'role3', 'craft2', 'craft3', 'craft4'):
            a = load(f'P-{n}')
            things[n] = pack(a, sky(work, n, a))
            size = np.ptp(a[:, :3], 0).max()
            b = fewer(a, size / 46)
            things[n + '-far'] = pack(b, sky(work, n, b))
        write(out, 'ships', things, 'Ships of the Union, near and far')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], sys.argv[3:])
