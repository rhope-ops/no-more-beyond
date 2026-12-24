#!/usr/bin/env python3
"""Pack stills/<element>-<version>.jpg (960 x 540) into one sheet for each element, for the page.

One artifact version holds at most 512 files, so the page loads sheets, not single stills.
Writes stills/sheets/<element>.jpg (3 x 3 cells, order IDS) and sheets.js (which cells are filled).
A cell that is not listed is drawn by the page itself. Needs ImageMagick. Run it after a still changes.
Only stills that git tracks go in: an old picture on the disk does not come back."""
import argparse, os, subprocess
IDS = ['c1', 'l1', 'a1', 'c2', 'l2', 'a2', 'c3', 'l3', 'a3']
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument('--quality', type=int, default=82, help='JPEG quality (default 82)')
a = ap.parse_args(); here = os.path.dirname(os.path.abspath(__file__)); st = os.path.join(here, 'stills'); os.makedirs(os.path.join(st, 'sheets'), exist_ok=True)
have = {}
for f in sorted(subprocess.run(['git', 'ls-files', '.'], cwd=st, capture_output=True, text=True, check=True).stdout.split()):
    e, _, v = f[:-4].rpartition('-')
    if f.endswith('.jpg') and v in IDS and '/' not in e: have.setdefault(e, []).append(v)
jobs = []
for e, vs in have.items():
    cells = [os.path.join(st, f'{e}-{v}.jpg') if v in vs else 'xc:black' for v in IDS]
    jobs.append(subprocess.Popen(['montage', *cells, '-tile', '3x3', '-geometry', '960x540!+0+0', '-quality', str(a.quality), os.path.join(st, 'sheets', f'{e}.jpg')]))
    if len(jobs) == 3: [j.wait() for j in jobs]; jobs = []
[j.wait() for j in jobs]
body = ',\n'.join(f"  {e!r}: {' '.join(v for v in IDS if v in vs)!r}" for e, vs in have.items())
open(os.path.join(here, 'sheets.js'), 'w').write(f'// Which cells of stills/sheets/<element>.jpg are filled. Written by sheets.py\nexport const SHEETS = {{\n{body},\n}};\n')
print(len(have), 'sheets')
