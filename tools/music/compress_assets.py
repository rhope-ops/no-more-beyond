#!/usr/bin/env python3
"""Encode music section FLACs to Ogg Opus and update every manifest that points at them.

  python3 tools/music/compress_assets.py SRC_DIR [--bitrate 128k]

SRC_DIR mirrors repo paths (e.g. SRC_DIR/audio/music/<song>/x.flac). Each FLAC is encoded to the
same repo path with a .opus extension; manifests under data/music/ get file, bytes and sha256
updated. FLACs are never committed (repo size); keep masters outside git.
"""
import argparse, hashlib, json, subprocess, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
a = argparse.ArgumentParser(); a.add_argument('src'); a.add_argument('--bitrate', default='96k'); a = a.parse_args()
src = Path(a.src); done = {}
for f in sorted(src.rglob('*.flac')):
    rel = f.relative_to(src); out = ROOT / rel.with_suffix('.opus'); out.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(f), '-c:a', 'libopus', '-b:a', a.bitrate, '-vbr', 'on',
                    '-application', 'audio', '-map_metadata', '-1', str(out)], check=True)
    b = out.read_bytes(); done[rel.name] = (out.name, len(b), hashlib.sha256(b).hexdigest())
def fix(x):
    if isinstance(x, dict):
        if isinstance(x.get('file'), str) and x['file'] in done and 'sha256' in x:
            x['file'], x['bytes'], x['sha256'] = done[x['file']]
        for v in x.values(): fix(v)
    elif isinstance(x, list):
        for v in x: fix(v)
n = 0
for m in sorted((ROOT / 'data/music').glob('*.json')):
    t = m.read_text(encoding='utf-8')
    if '.flac' not in t: continue
    d = json.loads(t); fix(d); s = json.dumps(d, indent=2) + '\n'
    s = s.replace('.flac"', '.opus"')  # remaining plain paths (workshop downloads)
    if '.flac' in s: sys.exit(f'unmapped .flac left in {m}')
    m.write_text(s, encoding='utf-8'); n += 1
print(f'encoded {len(done)} files, updated {n} manifests')
