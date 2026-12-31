#!/usr/bin/env python3
"""The ships that turn on the new game page (previews/westerlund/turn-<ship>.js), from the models of the game.

  python models.py WORK OUT       WORK/exu-P-<ship>.f32 (export.mjs, lives.py writes them) -> OUT/turn-<ship>.js

Each corner has 16 bytes: place 3 x int16 and roughness, metal; normal 3 x int8 and open sky (bake.c); colour 3 x uint8 and glow. Then the triangles, uint32. All bytes of one place in a row, which packs better. Deflate, base64.
"""
import base64
import subprocess
import sys
import zlib
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
work, out = Path(sys.argv[1]), Path(sys.argv[2])
subprocess.run(['gcc', '-O3', '-march=native', '-ffast-math', '-w', '-o', work / 'bake', HERE / 'bake.c', '-lm'], check=True)


def pack(n):
    f = work / f'exu-P-{n}.f32'
    subprocess.run([work / 'bake', f, work / f'{n}.u8', '96'], check=True)
    a, sky = np.fromfile(f, 'f4').reshape(-1, 13), np.fromfile(work / f'{n}.u8', 'u1')
    p = a[:, :3] - (a[:, :3].max(0) + a[:, :3].min(0)) / 2
    r = np.hypot(p[:, 0], p[:, 2]).max()  # the ship turns in a circle with this radius
    v = np.zeros(len(a), [('p', '<i2', 3), ('m', 'u1', 2), ('n', 'i1', 3), ('s', 'i1'), ('c', 'u1', 3), ('g', 'u1')])
    v['p'], v['m'] = np.round(p / r * 32767), np.round(a[:, 9:11].clip(0, 1) * 255)
    v['n'], v['s'] = np.round(a[:, 3:6] * 127), sky // 2
    v['c'], v['g'] = np.round(a[:, 6:9].clip(0, 1) ** (1 / 2.2) * 255), np.round(a[:, 11].clip(0, 1) * 255)
    u, i = np.unique(v, return_inverse=True)
    z = zlib.compress(np.stack([u.view('u1').reshape(-1, 16)[:, k] for k in range(16)]).tobytes() + np.stack([i.astype('<u4').view('u1').reshape(-1, 4)[:, k] for k in range(4)]).tobytes(), 9)
    (out / f'turn-{n}.js').write_text(f'// a ship for the new game page, made by tools/lives/models.py: corners, numbers of triangle corners, data\nexport default [{len(u)}, {len(i)}, \'{base64.b64encode(z).decode()}\'];\n')
    print(n, len(a) // 3, 'triangles', len(u), 'corners', len(z) * 4 // 3 // 1024, 'KB', 'open sky', round(sky.mean() / 255, 2))


with ThreadPoolExecutor(4) as pool:
    list(pool.map(pack, ('role1', 'ship1', 'role3', 'craft2')))
