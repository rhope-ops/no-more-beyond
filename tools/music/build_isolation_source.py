"""Original Isolation audition. No samples, horns, or external audio sources.

Requires numpy, scipy, soundfile and FFmpeg. Writes a draft, never publishes.
Usage: python tools/music/build_isolation.py --output-root PATH --ffmpeg PATH
"""
from pathlib import Path
import argparse, hashlib, json, subprocess, zipfile
import numpy as np
from scipy import signal
import soundfile as sf

SR = 44100
BPM = 160
BEAT = 60 / BPM
BARS = 32
N = round(BARS * 4 * BEAT * SR)
SEED = 61101
LAYERS = [('drums','Hull pulse','foundation'),('bass','Stranded engine','foundation'),
          ('harmony','Unresolved horizon','foundation'),('theme','Unanswered signal','theme'),
          ('aggression','Panic current','aggression'),('drive','Pursuit machinery','pressure'),
          ('space','Empty orbit','atmosphere')]

def hz(note): return 440 * 2 ** ((note - 69) / 12)
def filt(x, cutoff, kind='lowpass'):
    return signal.sosfilt(signal.butter(2, cutoff, fs=SR, btype=kind, output='sos'), x).astype(np.float32)
def times(seconds): return np.arange(round(seconds * SR)) / SR
def env(t, duration, attack=.008, release=.05):
    return np.minimum(1,t/attack) * np.clip((duration-t)/release,0,1)

def synth():
    rng = np.random.default_rng(SEED)
    stems = {k:np.zeros((N,2),np.float32) for k,_,_ in LAYERS}
    score=[]
    def put(layer,x,beat,pan=0,amp=1):
        # Modulo placement wraps every tail into the opening: no truncated reverb.
        start=round(beat * BEAT * SR)
        gains=np.array([np.cos((pan+1)*np.pi/4),np.sin((pan+1)*np.pi/4)])
        stereo=np.asarray(x[:,None]*gains[None,:]*amp,np.float32)
        at=np.arange(len(x))+start
        np.add.at(stems[layer],at%N,stereo)
    def echo(layer,x,beat,pan,amp=1):
        put(layer,x,beat,pan,amp)
        for delay,g,p in [(.75,.24,-pan),(1.5,.13,pan),(2.25,.06,-pan)]:
            put(layer,filt(x,1800),beat+delay,p,amp*g)
    def kick():
        t=times(.32);phase=2*np.pi*(43*t+105*.022*(1-np.exp(-t/.022)))
        body=np.sin(phase)*np.exp(-t/ .093)
        click=filt(rng.normal(size=len(t)),2800,'highpass')*np.exp(-t/.006)*.07
        return np.tanh((body+click)*1.9)*env(t,.32,.001,.04)*.62
    def snare():
        t=times(.23);noise=filt(rng.normal(size=len(t)),[700,7200],'bandpass')
        x=noise*np.exp(-t/.052)*.32+np.sin(2*np.pi*177*t)*np.exp(-t/.035)*.19
        return np.tanh(x*1.8)*env(t,.23,.001,.04)*.62
    def hat(opened=False):
        dur=.15 if opened else .045;t=times(dur)
        x=filt(rng.normal(size=len(t)),[5800,13000],'bandpass')
        return x*np.exp(-t/(.045 if opened else .012))*env(t,dur,.0008,.012)*.16
    for bar in range(BARS):
        # D pedal -> Eb shadow -> Bb/D -> Gm -> suspended A. No major resolution.
        roots=[38,38,38,38,39,39,38,33][(bar//2)%8]
        base=bar*4
        for beat in [0,1,2,3]:
            put('drums',kick(),base+beat,0, .94 if beat in (0,2) else .84)
        if bar%4 in (1,3): put('drums',kick(),base+2.75,0,.48)
        for beat in [1,3]: put('drums',snare(),base+beat,.035)
        if bar%4==3: put('drums',snare(),base+3.75,-.12,.28)
        for i in range(8):
            put('drums',hat(i%4==3),base+i*.5,(-1)**i*.23,.68 if i%2 else 1)
        # Dry, rounded motor bass. Harmonics remain in the lower register.
        for step in range(16):
            if step in ([6,14] if bar%2 else [7]): continue
            note=roots-12+([0,0,12,0,0,0,7,0][step%8] if step not in (13,15) else 1)
            dur=BEAT*.22;t=times(dur);p=2*np.pi*hz(note)*t
            x=(np.sin(p)+.27*np.sin(2*p)+.13*np.sin(3*p))
            x=filt(np.tanh(x*1.6),1050)*env(t,dur,.004,.025)
            x*=np.exp(-t/.13)
            # Give kick transients room without a separate runtime sidechain.
            distance=(step*.25)%1;duck=.42 if distance==0 else (.8 if distance==.25 else 1)
            put('bass',x,base+step*.25,0,.36*duck)
        # Slow sine/triangle harmonic bed: no bright saw stack or brass envelope.
        if bar%2==0:
            chord=[roots+12,roots+19,roots+25] if bar%8<6 else [45,50,58]
            dur=8*BEAT+.7;t=times(dur);x=np.zeros(len(t))
            for j,note in enumerate(chord):
                p=2*np.pi*hz(note)*t+.012*np.sin(2*np.pi*.31*t+j)
                x+=(np.sin(p)+.12*np.sin(3*p))/len(chord)
            x=filt(x,1250)*env(t,dur,.32,.7)*(.85+.15*np.cos(2*np.pi*.37*t))
            echo('harmony',x,base,-.38,.105)
        # Low breathy sustained signal. Sparse phrases, no staccato whistle.
        phrases={0:[(1.5,62,1.8),(3.5,65,2.1)],2:[(.75,64,2.5)],
                 4:[(1,62,2.2),(3.5,58,1.6)],6:[(.5,61,2.7)]}
        for pos,note,beats in phrases.get(bar%8,[]):
            # Final quarter rises by a minor third, never into a shrill register.
            if bar>=24: note+=3 if note<64 else 0
            dur=beats*BEAT+.24;t=times(dur)
            p=2*np.pi*hz(note)*t+.026*np.sin(2*np.pi*4.1*t)
            body=np.sin(p)+.19*np.sin(2*p+.3)+.045*np.sin(4*p)
            breath=filt(rng.normal(size=len(t)),[450,1450],'bandpass')*.055
            x=filt(body+breath,1750)*env(t,dur,.065,.25)
            echo('theme',x,base+pos,.12,.155)
            score.append({'layer':'theme','bar':bar,'beat':pos,'midi':note,'beats':beats,'voice':'breathy_sine_signal'})
        # Panic layer: filtered industrial grain and low-mid dissonant motion.
        for j,(pos,length) in enumerate([(.5,.68),(2.25,.94),(3.5,.35)]):
            if bar%4==2 and j==2: continue
            dur=length*BEAT+.08;t=times(dur);p=2*np.pi*hz(roots+12)*t
            grain=filt(rng.normal(size=len(t)),[500,2400],'bandpass')
            x=.32*np.sin(2*p+.7*np.sin(.997*p))+.19*np.sin(3*p)+.11*grain
            x=filt(np.tanh(x*1.5),[340,2300],'bandpass')*env(t,dur,.018,.075)
            echo('aggression',x,base+pos,-.16 if j%2 else .16,.24)
        # High-tempo machinery independently removable at low aggression.
        for step in range(16):
            if step%8 in (3,7): continue
            dur=.065;t=times(dur)
            carrier=np.sin(2*np.pi*720*t)*np.sin(2*np.pi*1133*t)
            tick=filt(rng.normal(size=len(t)),[1700,6500],'bandpass')*.4+carrier*.15
            x=tick*np.exp(-t/.016)*env(t,dur,.001,.014)
            put('drive',x,base+step*.25,(-1)**step*.55,.28 if step%4 else .48)
        if bar%4==3:
            for j in range(4): put('drive',snare(),base+3+j*.25,(-1)**j*.32,.1+j*.025)
    # Periodic spectral atmosphere: exact DFT-bin frequencies permit a true loop.
    t=np.arange(N)/SR;duration=N/SR
    for channel in range(2):
        x=np.zeros(N)
        for freq,amp in [(73,.018),(109.7,.014),(155,.009),(233,.007),(418,.004)]:
            f=round(freq*duration)/duration
            x+=amp*np.sin(2*np.pi*f*t+channel*.8+freq)*(.75+.25*np.cos(2*np.pi*3*t/duration+channel))
        noise=rng.normal(size=N);spec=np.fft.rfft(noise)
        frequencies=np.fft.rfftfreq(N,1/SR)
        spec*=np.exp(-((frequencies-780)/650)**2)*(frequencies>100)
        air=np.fft.irfft(spec,n=N);air*=.012/np.sqrt(np.mean(air*air))
        stems['space'][:,channel]=x+air*(.7+.3*np.cos(2*np.pi*5*t/duration+channel))
    # One shared gain preserves relative levels, even for isolated exports.
    full=sum(stems.values());gain=.82/np.max(np.abs(full))
    for k in stems: stems[k]*=gain
    return stems,score

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--output-root',type=Path,required=True);parser.add_argument('--ffmpeg',required=True);a=parser.parse_args()
    root=a.output_root.resolve();assets=root/'audio/music/isolation';audition=root/'audition/isolation';data=root/'data/music';docs=root/'docs/music'
    manifest_path=data/'isolation.draft.json'
    if manifest_path.exists(): raise SystemExit('Refusing to overwrite a draft. Choose a fresh output root.')
    for p in [assets,audition,data,docs]: p.mkdir(parents=True,exist_ok=True)
    stems,score=synth();boundaries=[round(i*N/4) for i in range(5)];packed={};checks=[]
    def lossless(x,path):
        pcm=np.round(np.clip(x,-1,1)*32767).astype(np.int16)
        sf.write(path,pcm,SR,format='FLAC',subtype='PCM_16')
        raw=subprocess.check_output([a.ffmpeg,'-v','error','-xerror','-i',str(path),'-f','s16le','pipe:1'])
        assert raw==pcm.tobytes(),path
        return pcm
    def mp3(x,name):
        path=audition/name;pcm=np.round(np.clip(x,-1,1)*32767).astype(np.int16)
        subprocess.run([a.ffmpeg,'-y','-v','error','-f','s16le','-ar',str(SR),'-ac','2','-i','pipe:0','-codec:a','libmp3lame','-b:a','256k',str(path)],input=pcm.tobytes(),check=True)
    for k,x in stems.items():
        packed[k]=[]
        for i,(start,end) in enumerate(zip(boundaries,boundaries[1:])):
            path=assets/f'{k}-{i}.flac';lossless(x[start:end],path)
            digest=hashlib.sha256(path.read_bytes()).hexdigest();new=path.with_name(f'{k}-{i}-{digest[:12]}.flac');path.rename(new)
            packed[k].append({'file':new.name,'frames':end-start,'bytes':new.stat().st_size,'sha256':digest})
            checks.append({'file':new.name,'sha256':digest,'frames':end-start,'channels':2})
    full=sum(stems.values());demo=np.zeros_like(full)
    gains={}
    # Audition only: ramp pressure over 32 bars, independent of gameplay policy.
    frame=np.arange(N);phase=frame/(N/4);ease=np.clip((frame-12*BEAT*4*SR)/(8*BEAT*4*SR),0,1);ease=ease*ease*(3-2*ease)
    for k,x in stems.items():
        weight=(.12+.88*ease) if k=='aggression' else ((.18+.82*ease) if k=='drive' else 1)
        demo+=x*(weight[:,None] if hasattr(weight,'shape') else weight)
    lossless(full,audition/'Isolation_Full_Loop.flac')
    mp3(demo,'Isolation_Audition.mp3');mp3(full,'Isolation_Full_Loop.mp3')
    mp3(stems['theme']+stems['space'],'Isolation_Signal_and_Space.mp3')
    mp3(stems['aggression'],'Isolation_Panic_Layer.mp3')
    layers=[]
    for k,label,role in LAYERS:
        modes={m:1 for m in ['running','pause','cards','chrono','emergence']}
        modes.update(pause=.2 if k in ['harmony','space','bass'] else 0,cards=.2 if k in ['harmony','space','bass'] else 0,chrono=.6 if k in ['drums','drive'] else .85)
        curve=[[0,0],[.25,.25],[.5,.65],[1,1]] if k=='aggression' else ([[0,0],[.5,0],[.75,.55],[1,1]] if k=='drive' else [[0,1],[1,1]])
        layers.append({'id':k,'label':label,'role':role,'enabled':True,'gainDb':0,'channels':2,'pan':0,'peak':float(np.max(abs(stems[k]))),'rules':{'modes':modes,'aggression':curve,'progress':[[0,1],[900,1]]}})
    manifest={'schemaVersion':1,'id':'isolation','title':'Isolation','revision':'r1-audition','parentRevision':None,'status':'draft','bpm':BPM,'bars':BARS,'sampleRate':SR,'frames':N,'assetBase':'../../audio/music/isolation/','layers':layers,'sections':[{'id':f'section-{i}','startFrame':start,'endFrame':end,'assets':{k:packed[k][i] for k,_,_ in LAYERS}} for i,(start,end) in enumerate(zip(boundaries,boundaries[1:]))],'transition':{'fadeInSeconds':.35,'fadeOutSeconds':.2,'smoothingSeconds':1.25,'quantizeBeats':4,'deadband':.05,'holdSeconds':1.5},'notes':'48-second original concept audition, no horns or samples. Not published or registered. Audition MP3 ramps pressure; full FLAC is the exact PCM loop.'}
    manifest_path.write_text(json.dumps(manifest,indent=2)+'\n')
    report={'seed':SEED,'bpm':BPM,'bars':BARS,'seconds':N/SR,'frames':N,'sampleRate':SR,'assetsVerified':len(checks),'verification':'Every FLAC fully decoded through FFmpeg and compared byte-for-byte to intended PCM.','fullMixPeak':float(np.max(abs(full))),'fullMixRmsDbfs':float(20*np.log10(np.sqrt(np.mean(full*full)))),'layers':{k:{'rmsDbfs':float(20*np.log10(np.sqrt(np.mean(x*x)))),'peak':float(np.max(abs(x))),'seamStep':float(np.max(abs(x[0]-x[-1])))} for k,x in stems.items()},'assets':checks,'notes':['No horns, samples, reference audio, piano or bright brass patches.','Tails wrap at the cycle boundary; atmosphere uses periodic synthesis.','MP3 is for listening; gapless runtime uses FLAC and frame-aligned scheduling.','Numerical verification is not subjective listening acceptance.']}
    (docs/'isolation-audition-validation.json').write_text(json.dumps(report,indent=2)+'\n');(docs/'isolation-score.json').write_text(json.dumps(score,indent=2)+'\n')
    with zipfile.ZipFile(audition/'Isolation_Layered_Audition.zip','w',zipfile.ZIP_STORED) as z:
        for directory in [assets,data,docs]:
            for path in directory.glob('*'):
                if path.is_file() and ('isolation' in str(path.relative_to(root))): z.write(path,path.relative_to(root))
    print(json.dumps({k:v for k,v in report.items() if k not in ['assets','layers']}))

if __name__=='__main__': main()
