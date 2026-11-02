"""Regenerate current new musical parts without the Site or its Git history.

python tools/music/rebuild_current_parts.py --output FRESH_DIRECTORY
Requires numpy/scipy/soundfile. Compares every quantized sample with repo FLACs.
Writes audition sources only; never overwrites manifests or approved assets.
"""
from pathlib import Path
import argparse,json
import numpy as np
import soundfile as sf
import composition as C
import build_isolation_source as I
ROOT=Path(__file__).resolve().parents[2]

def stems(track):
 result={}
 for layer in track['layers']:
  x=np.concatenate([sf.read(ROOT/'audio/music'/track['id']/s['assets'][layer['id']]['file'],dtype='float32',always_2d=True)[0] for s in track['sections']])
  if layer['channels']==1:x=x*np.array([np.cos((layer['pan']+1)*np.pi/4),np.sin((layer['pan']+1)*np.pi/4)])[None,:]
  result[layer['id']]=x
 return result

def main():
 p=argparse.ArgumentParser();p.add_argument('--output',type=Path,required=True);a=p.parse_args();target=a.output.resolve()
 if target.exists():raise SystemExit('Choose a fresh output directory.')
 target.mkdir(parents=True);catalog=json.loads((ROOT/'data/music/workshop.json').read_text());tracks={s['id']:json.loads((ROOT/s['versions'][0]['manifest']).read_text()) for s in catalog['songs']}
 source=stems(tracks['core-collapse']);tide,_=C.tidal_dominion();kaleidoscope_foundation,_=I.synth()
 generated={'core-collapse-theme':C.collapse_surge(source)[0],'core-collapse-aggression':C.bass_locked_aggression(source['bass'])[0],'kaleidoscope-theme':C.root_fifth_theme()[0],**{'tidal-dominion-'+k:x for k,x in tide.items()},**{'kaleidoscope-'+k:x for k,x in kaleidoscope_foundation.items() if k!='theme'}}
 checks=[]
 for name,x in generated.items():
  id=next(id for id in tracks if name.startswith(id+'-'));layer=name[len(id)+1:];m=tracks[id]
  expected=np.concatenate([sf.read(ROOT/'audio/music'/id/s['assets'][layer]['file'],dtype='int16',always_2d=True)[0] for s in m['sections']])
  pcm=np.round(x*32767).astype(np.int16);assert np.array_equal(pcm,expected),name
  sf.write(target/(name+'.flac'),pcm,C.SR,format='FLAC',subtype='PCM_16');checks.append(name)
 del generated,tide,kaleidoscope_foundation,source
 for id in ['jovian-mass','great-red-silence','celestial-ascendant']:
  if id not in tracks:continue
  current,_,_=C.despair_song() if id=='great-red-silence' else C.layered_song(id)
  for layer,x in current.items():
   m=tracks[id];expected=np.concatenate([sf.read(ROOT/'audio/music'/id/s['assets'][layer]['file'],dtype='int16',always_2d=True)[0] for s in m['sections']])
   pcm=np.round(x*32767).astype(np.int16);assert np.array_equal(pcm,expected),id+'-'+layer
   sf.write(target/(id+'-'+layer+'.flac'),pcm,C.SR,format='FLAC',subtype='PCM_16');checks.append(id+'-'+layer)
 for song in catalog['songs']:
  if song['id']!='indivisible':continue
  for version in song['versions']:
   m=json.loads((ROOT/version['manifest']).read_text());current,_,_=C.boss_proposal(version['id'])
   for layer,x in current.items():
    expected=np.concatenate([sf.read(ROOT/'audio/music/indivisible'/s['assets'][layer]['file'],dtype='int16',always_2d=True)[0] for s in m['sections']])
    pcm=np.round(x*32767).astype(np.int16);assert np.array_equal(pcm,expected),version['id']+'-'+layer
    name='indivisible-'+version['id']+'-'+layer;sf.write(target/(name+'.flac'),pcm,C.SR,format='FLAC',subtype='PCM_16');checks.append(name)
 (target/'validation.json').write_text(json.dumps({'result':'PASS','exactPCMMatches':checks},indent=2)+'\n');print('CURRENT PART REBUILD PASS:',len(checks),'exact PCM matches')
if __name__=='__main__':main()
