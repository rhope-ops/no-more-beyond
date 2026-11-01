"""One command to check the modular music handoff on a fresh checkout.

python3 tools/music/preflight.py
Requires Node.js 18+, Python 3 and FFmpeg. No npm/pip install or audio model.
This checks the music package only; game smoke/performance remain separate.
"""
from pathlib import Path
import argparse,shutil,subprocess,sys
ROOT=Path(__file__).resolve().parents[2]
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--quick',action='store_true',help='Skip full FFmpeg decoding; run schema/scheduling/lifecycle tests only.');a=p.parse_args()
 required=['node']+([] if a.quick else ['ffmpeg'])
 missing=[name for name in required if not shutil.which(name)]
 if missing:raise SystemExit('Missing required executable(s): '+', '.join(missing))
 print('Music regression tests',flush=True)
 subprocess.run(['node','--test','tests/music/runtime.test.mjs','tests/music/catalog.test.mjs'],cwd=ROOT,check=True)
 if not a.quick:
  print('Full lossless asset verification',flush=True)
  subprocess.run([sys.executable,'tools/music/audit_assets.py'],cwd=ROOT,check=True)
 print('MUSIC PREFLIGHT PASS'+(' (quick; full decoding skipped)' if a.quick else ''),flush=True)
 print('This is not the full game smoke test or an audio-enabled game benchmark.',flush=True)
if __name__=='__main__':main()
