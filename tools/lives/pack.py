#!/usr/bin/env python3
"""The files that the page takes (previews/westerlund/stills/lives/), from the pictures of lives.py.

  python pack.py WORK OUT       WORK/<life>-2560.png (or <life>.jpg) -> OUT/<life>-480, -1280, -1920, -2560.jpg; WORK/ship-*.webp are copied
"""
import shutil
import sys
from pathlib import Path

from PIL import Image

work, out = Path(sys.argv[1]), Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
for n in ('officer', 'volunteer', 'surveyor', 'tow', 'delegate', 'custom'):
    f = work / f'{n}-2560.png'
    im = Image.open(f if f.exists() else work / f'{n}.jpg').convert('RGB')
    for w, q in ((480, 80), (1280, 82), (1920, 82), (2560, 80)):
        im.resize((w, w * 9 // 16), Image.LANCZOS).save(out / f'{n}-{w}.jpg', quality=q, optimize=True, progressive=True)
    print(n, 'full' if f.exists() else 'DRAFT', *[f'{(out / f"{n}-{w}.jpg").stat().st_size // 1024} KB' for w in (480, 1280, 1920, 2560)])
for f in work.glob('ship-*.webp'):
    shutil.copy(f, out / f.name)
