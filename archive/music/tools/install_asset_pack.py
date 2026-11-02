"""Install the separately delivered Core Collapse audio pack, validating every file.

python3 tools/music/install_asset_pack.py /path/to/Core_Collapse_Integration_Audio.zip
Does not upload, publish, or modify any Git branch. Only manifests' content-hashed
audio files are installed, and existing different files are never overwritten.
"""
from pathlib import Path
import argparse,hashlib,json,zipfile
ROOT=Path(__file__).resolve().parents[2]
def main():
 p=argparse.ArgumentParser();p.add_argument('archive',type=Path);args=p.parse_args();expected={}
 for rev in ['published','draft']:
  m=json.loads((ROOT/f'data/music/core-collapse.{rev}.json').read_text())
  for section in m['sections']:
   for a in section['assets'].values():expected['audio/music/core-collapse/'+a['file']]=a
 with zipfile.ZipFile(args.archive) as z:
  checked=[]
  for path,a in expected.items():
   b=z.read(path)
   if len(b)!=a['bytes'] or hashlib.sha256(b).hexdigest()!=a['sha256']:raise ValueError('Invalid asset: '+path)
   target=ROOT/path
   if target.exists() and target.read_bytes()!=b:raise ValueError('Existing different asset: '+path)
   checked.append((target,b))
  for target,b in checked:target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(b)
 print(f'Installed and SHA-256 verified {len(checked)} assets. No publication performed.')
if __name__=='__main__':main()
