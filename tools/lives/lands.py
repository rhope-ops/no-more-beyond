"""The land inside the capital for the living new game: OUT/lands.webp (three strips of 32.4 by 4.65 km) and its houses, as a module of numbers.

  python lands.py OUT MODULE [WIDTH]
"""
import base64
import subprocess
import sys
import tempfile
import zlib
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
out, module, W = Path(sys.argv[1]), Path(sys.argv[2]), int(sys.argv[3]) if len(sys.argv) > 3 else 8192
H = W * 3 // 8
with tempfile.TemporaryDirectory() as d:
    d = Path(d)
    subprocess.run(['gcc', '-O3', '-march=native', '-ffast-math', '-w', '-o', d / 'lands', HERE / 'lands.c', '-lm', '-lpthread'], check=True)
    print(subprocess.run([d / 'lands', d, str(W * 2), str(H * 2)], check=True, capture_output=True, text=True).stdout.strip())
    im = Image.fromarray(np.fromfile(d / 'rgb.u8', 'u1').reshape(H * 2, W * 2, 3)).resize((W, H), Image.BOX)
    im.save(out / 'lands.webp', quality=70, method=6)
    a = np.fromfile(d / 'houses.f32', 'f4').reshape(-1, 8)
q = np.zeros((len(a), 6), '<u2')
q[:, 0], q[:, 1] = a[:, 0] / 32400 * 65535, (a[:, 1] / 4650 + a[:, 7]) / 3 * 65535
q[:, 2], q[:, 3], q[:, 4], q[:, 5] = a[:, 2] * 1000, a[:, 3] * 1000, a[:, 4] * 200, a[:, 5] * 10000 + a[:, 6]
q = q[np.argsort(q[:, 0])]
z = zlib.compress(np.stack([q[:, k] for k in range(6)]).astype('<u2').tobytes(), 9)
module.write_text(f'// the houses inside the capital, made by tools/lives/lands.py: how many, and six rows of numbers (place along and across, half sizes, height, turn and kind)\nexport default [{len(q)}, \'{base64.b64encode(z).decode()}\'];\n')
print((out / 'lands.webp').stat().st_size // 1024, 'KB', module.stat().st_size // 1024, 'KB')
