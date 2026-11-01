"""Verify the runtime pack without trusting names or decoder exit status alone."""
from pathlib import Path
import hashlib,json,subprocess
ROOT=Path(__file__).resolve().parents[2]
def main():
 checked={}
 for name in ['published','draft']:
  m=json.loads((ROOT/f'data/music/core-collapse.{name}.json').read_text());layers={l['id']:l for l in m['layers']}
  for section in m['sections']:
   for id,a in section['assets'].items():
    if a['file'] in checked:continue
    p=ROOT/'audio/music/core-collapse'/a['file'];raw=p.read_bytes();assert len(raw)==a['bytes'];assert hashlib.sha256(raw).hexdigest()==a['sha256']
    decoded=subprocess.check_output(['ffmpeg','-v','error','-xerror','-i',str(p),'-f','s16le','pipe:1'])
    expected=a['frames']*layers[id]['channels']*2;assert len(decoded)==expected,(p,len(decoded),expected)
    checked[a['file']]={'sha256':a['sha256'],'frames':a['frames'],'channels':layers[id]['channels'],'bytes':a['bytes']}
 assert len(checked)==32
 report={'result':'PASS','verifiedAssets':len(checked),'method':'SHA-256, exact byte count, complete FLAC decode and decoded PCM frame/channel count','assets':checked}
 (ROOT/'docs/music/asset-validation.json').write_text(json.dumps(report,indent=2)+'\n');print('PASS: all 32 runtime assets match hashes and exact decoded frames/channels.')
if __name__=='__main__':main()
