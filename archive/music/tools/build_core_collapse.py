"""Prepare Core Collapse's sectioned lossless assets and revised aggression.

python3 tools/music/build_core_collapse.py --source PATH_TO_LOOP_PACK/audio/core-loops
Requires numpy, scipy, ffmpeg and libsndfile (or Python soundfile).
No reference recordings or third-party samples are used.
"""
from pathlib import Path
import argparse,ctypes,ctypes.util,hashlib,json,subprocess
import numpy as np
from scipy import signal
SR=44100;BPM=156;BEAT=60/BPM;N=4342154
ROOT=Path(__file__).resolve().parents[2]
ROUTE=['Cm','Cm','Ab','Ab','Fm','Fm','Bb','G','Cm','Eb','Ab','Fm','Db','Fm','Ddim','G','Cm','Ab','Eb','Bb','Fm','Ab','Ddim','G','Cm','Cm','Ab','Eb','Fm','Db','G','G']
ROOTS={'Cm':36,'Ab':32,'Fm':29,'Bb':34,'G':31,'Eb':39,'Db':37,'Ddim':38}
LAYERS=[('drums','Ground pulse','foundation'),('bass','Core bass','foundation'),('harmony','Harmonic body','foundation'),('theme','Core theme','theme'),('aggression','Aggression engine','aggression'),('drive','Percussion pressure','pressure'),('space','Machine depth','atmosphere')]
def decode(p):
 raw=subprocess.check_output(['ffmpeg','-v','error','-xerror','-i',str(p),'-f','f32le','-ac','2','-ar',str(SR),'pipe:1'])
 x=np.frombuffer(raw,np.float32).reshape(-1,2);assert len(x)==N;return x
def filt(x,hz,kind='lowpass'):
 return signal.sosfilt(signal.butter(2,hz,fs=SR,btype=kind,output='sos'),x,axis=0).astype(np.float32)
def write_flac(x,path):
 pcm=np.ascontiguousarray(np.round(np.clip(x,-1,1)*32767).astype(np.int16));channels=1 if pcm.ndim==1 else pcm.shape[1]
 try:
  import soundfile as sf
  sf.write(path,pcm,SR,format='FLAC',subtype='PCM_16')
 except ImportError:
  class Info(ctypes.Structure):
   _fields_=[('frames',ctypes.c_longlong),('samplerate',ctypes.c_int),('channels',ctypes.c_int),('format',ctypes.c_int),('sections',ctypes.c_int),('seekable',ctypes.c_int)]
  lib=ctypes.CDLL(ctypes.util.find_library('sndfile'));lib.sf_open.argtypes=[ctypes.c_char_p,ctypes.c_int,ctypes.POINTER(Info)];lib.sf_open.restype=ctypes.c_void_p
  lib.sf_writef_short.argtypes=[ctypes.c_void_p,ctypes.POINTER(ctypes.c_short),ctypes.c_longlong];lib.sf_writef_short.restype=ctypes.c_longlong;lib.sf_close.argtypes=[ctypes.c_void_p]
  info=Info(0,SR,channels,0x170000|2,0,0);handle=lib.sf_open(str(path).encode(),0x20,ctypes.byref(info));assert handle
  count=lib.sf_writef_short(handle,pcm.ctypes.data_as(ctypes.POINTER(ctypes.c_short)),len(pcm));status=lib.sf_close(handle);assert count==len(pcm) and status==0
 # Verify complete decode, including silent frames; FFmpeg's own FLAC encoder had errors.
 raw=subprocess.check_output(['ffmpeg','-v','error','-xerror','-i',str(path),'-f','s16le','pipe:1']);assert raw==pcm.tobytes(),path
def aggression():
 out=np.zeros((N,2),np.float32);events=[]
 for bar in range(64):
  root=ROOTS[ROUTE[bar//2]];grids=[[(.5,1.25),(2.75,.9)],[(1,1.5),(3.25,.65)],[(0,1.9),(3,.7)],[(.25,1.8)]]
  theme_active=8<=bar%16<12;grid=grids[bar%4][:1] if theme_active else grids[bar%4]
  for j,(pos,beats) in enumerate(grid):
   pitch=root+12;duration=beats*BEAT+.07;t=np.arange(round(duration*SR))/SR;p=2*np.pi*440*2**((pitch-69)/12)*t
   # Midrange grit from restrained harmonics, no saw stack, brass sweep or whistle.
   body=sum(a*np.sin(h*p+.07*h) for h,a in [(2,.12),(3,.43),(4,.16),(5,.21),(6,.08),(7,.09),(9,.025)])
   rng=np.random.default_rng(27000+bar*2+j);grain=filt(rng.normal(size=len(t)),[480,1900],'bandpass')*.028
   x=(np.tanh(body*1.55)/1.55+grain)*(.90+.10*np.sin(2*np.pi*3.25*t))
   env=np.minimum(1,t/.032)*(.84+.16*np.exp(-t/.35))*np.minimum(1,np.maximum(0,(duration-t)/.095))
   x=filt(filt(x*env,320,'highpass'),2350)*(.72 if theme_active else 1)
   start=round((bar*4+pos)*BEAT*SR);end=min(N,start+len(x));out[start:end]+=x[:end-start,None]*np.sqrt(np.array([.46,.54]))[None,:]
   events.append({'bar':bar,'beat':pos,'pitch':pitch,'duration':duration,'voice':'fracture_texture'})
 out-=out.mean(axis=0);out*=10**(-27/20)/np.sqrt(np.mean(out*out));return out,events
def export_mp3(x,path,title):
 raw=np.round(np.clip(x,-1,1)*32767).astype(np.int16)
 subprocess.run(['ffmpeg','-y','-v','error','-f','s16le','-ar',str(SR),'-ac','2','-i','pipe:0','-codec:a','libmp3lame','-b:a','256k','-metadata','title='+title,str(path)],input=raw.tobytes(),check=True)
def main():
 global ROOT
 parser=argparse.ArgumentParser();parser.add_argument('--source',type=Path,required=True);parser.add_argument('--output-root',type=Path);args=parser.parse_args()
 if args.output_root:ROOT=args.output_root.resolve()
 if (ROOT/'data/music/core-collapse.published.json').exists():raise SystemExit('Published manifests are immutable. Choose a fresh --output-root for regeneration.')
 out=ROOT/'audio/music/core-collapse';out.mkdir(parents=True,exist_ok=True);(ROOT/'data/music').mkdir(parents=True,exist_ok=True);reports=ROOT/'docs/music';reports.mkdir(parents=True,exist_ok=True)
 stems={k:decode(args.source/f'Core_Collapse_Loop_A_{k}.flac') for k,_,_ in LAYERS};new,events=aggression();old=stems['aggression'];mix=sum(v for k,v in stems.items() if k!='aggression')+new
 assert np.max(abs(mix))<.88
 # Original six supporting stems retain their decoded content. Mono is used only
 # for two fixed-pan stems, reconstructed through an equal-power stereo panner.
 mono_pan=float(2*np.arcsin(.08)/np.pi)
 boundaries=[round(i*N/4) for i in range(5)];assets={};peaks={};packed={}
 for name,x in list(stems.items())+[('aggression-v2',new)]:
  mono=name in ['bass','aggression','aggression-v2'];pan=mono_pan if name.startswith('aggression') else 0
  y=x[:,0]/np.sqrt(.46 if name.startswith('aggression') else .5) if mono else x
  peaks[name]=float(np.max(abs(y)));packed[name]=[]
  for i,(a,b) in enumerate(zip(boundaries,boundaries[1:])):
   temp=out/f'{name}-{i}.flac';write_flac(y[a:b],temp);digest=hashlib.sha256(temp.read_bytes()).hexdigest();path=out/f'{name}-{i}-{digest[:12]}.flac';temp.replace(path)
   packed[name].append({'file':path.name,'frames':b-a,'bytes':path.stat().st_size,'sha256':digest})
 def manifest(revised):
  layers=[]
  for k,label,role in LAYERS:
   name='aggression-v2' if revised and k=='aggression' else k
   modes={mode:1 for mode in ['running','pause','cards','chrono','emergence']}
   modes.update(pause=.20 if k in ['harmony','space','bass'] else 0,cards=.20 if k in ['harmony','space','bass'] else 0,chrono=.60 if k in ['drums','drive'] else .85)
   curve=[[0,1],[1,1]]
   if k=='aggression':curve=[[0,0],[.25,.25],[.5,.65],[1,1]]
   if k=='drive':curve=[[0,0],[.5,0],[.75,.55],[1,1]]
   layers.append({'id':k,'label':label,'role':role,'enabled':True,'gainDb':0,'channels':1 if k in ['bass','aggression'] else 2,'pan':mono_pan if k=='aggression' else 0,'peak':peaks[name],'rules':{'modes':modes,'aggression':curve,'progress':[[0,1],[900,1]]}})
  sections=[{'id':f'section-{i}','startFrame':a,'endFrame':b,'assets':{k:packed['aggression-v2' if revised and k=='aggression' else k][i] for k,_,_ in LAYERS}} for i,(a,b) in enumerate(zip(boundaries,boundaries[1:]))]
  return {'schemaVersion':1,'id':'core-collapse','title':'Core Collapse','revision':'r2-aggression-draft' if revised else 'r1','parentRevision':'r1' if revised else None,'status':'draft' if revised else 'published','bpm':BPM,'bars':64,'sampleRate':SR,'frames':N,'assetBase':'../../audio/music/core-collapse/','layers':layers,'sections':sections,'transition':{'fadeInSeconds':.35,'fadeOutSeconds':.20,'smoothingSeconds':1.25,'quantizeBeats':4,'deadband':.05,'holdSeconds':1.5},'notes':'A is omitted in game. Revised aggression remains a reviewable draft; other six layers are preserved.'}
 for revised,name in [(False,'core-collapse.published.json'),(True,'core-collapse.draft.json')]:
  (ROOT/'data/music'/name).write_text(json.dumps(manifest(revised),indent=2)+'\n')
 (ROOT/'data/music/index.json').write_text(json.dumps({'schemaVersion':1,'defaultTrack':'core-collapse','tracks':[{'id':'core-collapse','published':'core-collapse.published.json','draft':'core-collapse.draft.json'}]},indent=2)+'\n')
 # Audition files do not need to be preloaded by the game.
 audition=ROOT/'audio/music/audition';audition.mkdir(parents=True,exist_ok=True)
 export_mp3(new,audition/'Core_Collapse_Aggression_Reworked.mp3','Core Collapse — revised aggression alone')
 export_mp3(mix,audition/'Core_Collapse_Reworked_Mix.mp3','Core Collapse — revised aggression mix')
 write_flac(new,audition/'Core_Collapse_Aggression_Reworked.flac')
 report={'frames':N,'sampleRate':SR,'durationSeconds':N/SR,'originalAggressionRmsDbfs':float(20*np.log10(np.sqrt(np.mean(old*old)))),'revisedAggressionRmsDbfs':float(20*np.log10(np.sqrt(np.mean(new*new)))),'revisedFullPeak':float(np.max(abs(mix))),'unchangedSupportingLayers':[k for k in stems if k!='aggression'],'sectionedAssets':sum(len(v) for v in packed.values()),'decodedWholeTrackMiB':N*14*4/1048576,'decodedTwoSectionsMiB':max(boundaries[i+2]-boundaries[i] for i in range(3))*12*4/1048576,'method':'All FLAC outputs decoded and compared byte-for-byte with their intended PCM. Loudness is RMS, not LUFS; this is not a perceptual audition.'}
 (reports/'core-collapse-audio-audit.json').write_text(json.dumps(report,indent=2)+'\n');(reports/'aggression-score.json').write_text(json.dumps(events,indent=2)+'\n')
 print(json.dumps(report),flush=True)
if __name__=='__main__':main()
