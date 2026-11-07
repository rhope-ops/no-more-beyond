"""Scripted earned-run and early-curve diagnostics; not human playability or FPS.

python3 tests/rebuild/earned.py OUTPUT.json                   # original 0.1s legacy run
python3 tools/balance_sim.py OUTPUT.json --curve --seeds 11 29 47 --seconds 180 --slc
python3 tools/balance_sim.py OUTPUT.json --curve --immortal --policy focused

Curve mode prints one progress line per 30 simulated seconds to stderr
(seed, sim clock, wall seconds, level, kills, alive), so long --seconds 900 runs can be timed.
Curve mode drives actual update() at 1/60s by default, draws no frames, uses earned
real offers, and logs 30-second family/HP/EXP/NVN windows. Optional healing is
explicitly diagnostic; natural deaths censor later windows. No balance retuning.
"""
import argparse, hashlib, json, mimetypes, subprocess, sys, time
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'tools'))
from equiv import INIT
from equiv_scenarios import Server, BROWSER_ARGS
from playwright.sync_api import sync_playwright
mimetypes.add_type('text/javascript','.mjs')
LEGACY_SCRIPT = r'''ranks=>{sound=false;start();drop=0;
    for(const c of RING_CARDS.filter(c=>c.weapon&&c.family))for(let i=0;i<ranks;i++)takeOffer({...c,tier:RARITIES[0]});
    const samples=[],sim=[],drawing=[];let spent=0,income=0,damage=0,lastNVN=p.nvn,lastHP=p.hp,peak=0,peakTier=0;
    const pay=nvnPay,collect=nvnUpdate;nvnPay=function(k){const before=p.nvn,ok=pay(k);spent+=Math.max(0,before-p.nvn);return ok;};nvnUpdate=function(dt){const before=p.nvn;collect(dt);income+=Math.max(0,p.nvn-before);};
    const initialNVN=p.nvn;for(let i=0;i<1800&&state!=='end';i++){
     __equivAdvance(100);sound=false;
     if(state==='upgrade'){const b=currentOfferButtons[0];if(b)b.click();else break;}
     if(state==='finale'){updateFinale(.1);continue;}if(state!=='play')break;
     let target=null,best=Infinity;for(const e of enemies){const d=(e.x-p.x)**2+(e.y-p.y)**2;if(e.hp>0&&d<best){best=d;target=e;}}
     if(target){const s=screenPoint(target.x,target.y);mouse.x=s.x;mouse.y=s.y;}
     mouse.down=true;keys.KeyD=Math.cos(i*.015)>0;keys.KeyA=!keys.KeyD;keys.KeyS=Math.sin(i*.015)>0;keys.KeyW=!keys.KeyS;
     if(i%30===0){deployDrone(true);castConvergenceNAM(true);}
     const before=__cpuNow();update(.1);sim.push(__cpuNow()-before);
     damage+=Math.max(0,lastHP-p.hp);lastNVN=p.nvn;lastHP=p.hp;
     peak=Math.max(peak,enemies.length);peakTier=Math.max(peakTier,RESPONSE.tier);
     if(i%100===0){const before=__cpuNow();draw();drawing.push(__cpuNow()-before);}
     if(i%600===0)samples.push({clock:runClock,hp:p.hp,level,kills,enemies:enemies.length,nvn:p.nvn,tier:RESPONSE.tier,average:RESPONSE.integral/Math.max(1,RESPONSE.seconds)});
    }
    sim.sort((a,b)=>a-b);drawing.sort((a,b)=>a-b);return {state,win:meta.runs.at(-1)?.win??null,clock:runClock,hp:p.hp,level,kills,peak,peakTier,initialNVN,finalNVN:p.nvn,nvnLedgerError:initialNVN+income-spent-p.nvn,paths:p.pathRanks,owned:RING_WEAPONS.filter(hasWeapon),collectedNVN:income,spentNVN:spent,damage,samples,boss:designFinalBoss?{hp:designFinalBoss.hp,average:RESPONSE.average}:null,p95SimMs:sim[Math.floor(sim.length*.95)],p95DrawMs:drawing[Math.floor(drawing.length*.95)]};}'''

def fingerprint(root):
    files=sorted([*root.glob('*.js'),*root.glob('*.mjs'),root/'index.html'])
    return hashlib.sha256(b''.join(f.name.encode()+f.read_bytes() for f in files)).hexdigest()

def print_curve_windows(run):
    seed=run['seed']
    print('seed '+str(seed)+' | window seconds | births/s | '+' | '.join(e['nick'] for e in run['configuration']['probes']),flush=True)
    for row in run['windows']:
        if row['interval']<=0:continue
        print(f"{seed} | {row['clock']-row['interval']:.2f}–{row['clock']:.2f} | {row['spawnPerSecond']:.3f} | "+' | '.join(str(n) for n in row['intervalBorn']),flush=True)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output',type=Path)
    parser.add_argument('--root',type=Path,default=ROOT)
    parser.add_argument('--report-only',action='store_true',help='Print the 30-second family windows from an existing curve JSON without running a browser')
    parser.add_argument('--curve',action='store_true')
    parser.add_argument('--progress',action='store_true',help='Stream curve clock/population progress every 30 simulation seconds')
    parser.add_argument('--seeds',type=int,nargs='+',default=[11,29,47])
    parser.add_argument('--seconds',type=float,default=180)
    parser.add_argument('--dt',type=float,default=1/60)
    parser.add_argument('--immortal',action='store_true')
    parser.add_argument('--slc',action='store_true',help='Cast earned SLC when charged/affordable at nearest live target')
    parser.add_argument('--movement',choices=['loop','loot'],default='loop')
    parser.add_argument('--policy',choices=['first','focused'],default='first')
    args=parser.parse_args()
    if args.report_only:
        report=json.loads(args.output.read_text())
        if not report.get('options',{}).get('curve'):parser.error('--report-only needs a curve report')
        for run in report['runs']:print_curve_windows(run)
        return
    if not 0<args.seconds<=900 or not 0<args.dt<=.1:parser.error('seconds must be (0,900], dt (0,0.1]')  # 900 = full 15-minute run (T26 Echo income)
    if not args.curve and (args.immortal or args.slc or args.policy!='first' or args.movement!='loop'):parser.error('diagnostic options require --curve')
    root=args.root.resolve();fixed=fingerprint(root)
    revision=subprocess.check_output(['git','-C',str(root),'rev-parse','HEAD'],text=True).strip()
    script=(ROOT/'tests/rebuild/curve.js').read_text() if args.curve else LEGACY_SCRIPT
    results=[]
    with Server(root) as url, sync_playwright() as pw:
        browser=pw.chromium.launch(args=BROWSER_ARGS)
        try:
            for seed in (args.seeds if args.curve else [None]):
                page=browser.new_page(viewport={'width':1280,'height':720});errors=[]
                page.on('pageerror',lambda e,errors=errors:errors.append(str(e)))
                began=time.time()
                def progress(m,began=began):
                    if m.text.startswith('__progress '):
                        r=json.loads(m.text[11:]);print(f"progress seed={r['seed']} sim={r['clock']}s wall={time.time()-began:.0f}s level={r['level']} kills={r['kills']} alive={r['alive']} hp={r['hp']}",file=sys.stderr,flush=True)
                page.on('console',progress)
                if args.progress:page.on('console',lambda m:print(m.text,flush=True) if m.text.startswith('NMB_CURVE_PROGRESS ') else None)
                page.add_init_script('window.__cpuNow=performance.now.bind(performance);'+INIT)
                page.goto(url+'/index.html',timeout=120000)
                page.wait_for_function("typeof start==='function' && document.readyState==='complete'",timeout=120000)
                page.wait_for_function("(typeof relicReady==='undefined'||relicReady)&&(typeof siegeArtReady==='undefined'||siegeArtReady)",timeout=120000)
                options={'progress':args.progress,'seed':seed,'seconds':args.seconds,'dt':args.dt,'immortal':args.immortal,'slc':args.slc,'policy':args.policy,'movement':args.movement}
                result=page.evaluate(script,options if args.curve else 0)
                assert not errors,errors
                if not args.curve:
                    assert abs(result['nvnLedgerError'])<1e-6,result
                    result['build']='earned'
                result['errors']=errors;results.append(result)
                print(json.dumps({k:result.get(k) for k in ['seed','policy','immortal','state','clock','level','kills','firstTorrent','deposited','collected','spent','budgetTicks','ledgerError','dropLedgerError','nvnLedgerError']}),flush=True)
                if args.curve:print_curve_windows(result)
                page.close()
        finally:browser.close()
    assert fingerprint(root)==fixed,'Runtime sources changed during observation'
    note=('Curve: actual update, fixed world timestep, no RAF/drawing, empty permanent skills, earned drafts, nearest emerged target with held BMR, movement=loop rotates inputs at 0.15 rad/s; movement=loot heads to nearest un-attracted EXP or nearest target if none, using 8-direction WASD; optional SLC only, other manual weapons unused. Landing retained; runClock excludes landing but precedes first hostile. Optional healing restores health after accepted hits; never use it as survival/competence evidence. No FPS/CPU-performance claim. Natural deaths censor remaining windows.' if args.curve else 'Legacy scripted earned run, first offers, no invulnerability/refills, 0.1s steps, up to 180 seconds. CPU not real-device FPS.')
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text(json.dumps({'note':note,'revision':revision,'sourceFingerprint':fixed,'fixtureFingerprint':hashlib.sha256(script.encode()).hexdigest(),'options':{'curve':args.curve,'seconds':args.seconds if args.curve else 180,'dt':args.dt if args.curve else .1,'policy':args.policy,'movement':args.movement,'immortal':args.immortal,'slc':args.slc},'runs':results},indent=2)+'\n')
    print('saved',args.output,flush=True)

if __name__=='__main__':main()
