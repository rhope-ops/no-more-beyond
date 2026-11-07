"""Fixed-step mixed simulation diagnostic, independent of live RAF/GPU scheduling.

python3 tools/simprof.py --ref main --json docs/audit/fixed-sim.json
Reports simulation ms/tick on identical seeded scenes, not canonical simMs/frame or FPS.
Strict actor/resource/link signatures must match. Warm-up and GC samples are retained.

python3 tools/simprof.py --ref main --json r.json --loose --time steerTorrent,torrentInSwarm,rebuildTorrentField
--loose skips the state-equality asserts (for branches that change behavior on purpose); its numbers compare cost of
different simulations, not of the same one. --time wraps named global functions in both trees and reports inclusive
ms/tick per function (nested calls overlap; wrapping adds overhead to the wrapped calls).
"""
import argparse,hashlib,json,pathlib,subprocess,sys,tempfile,statistics
ROOT=pathlib.Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/'tools'))
from equiv_scenarios import Server,BROWSER_ARGS,INIT
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser();p.add_argument('--ref',required=True);p.add_argument('--json',required=True);p.add_argument('--warmup-ticks',type=int,default=90);p.add_argument('--ticks',type=int,default=180);p.add_argument('--warmup-runs',type=int,default=2);p.add_argument('--pairs',type=int,default=3);p.add_argument('--loose',action='store_true',help='skip state-equality asserts');p.add_argument('--time',default='',help='comma list of global functions to time');a=p.parse_args();assert a.ticks>0 and a.pairs>0 and a.warmup_ticks>=0 and a.warmup_runs>=0
def fingerprint():return hashlib.sha256(b''.join(f.name.encode()+f.read_bytes() for f in sorted([*ROOT.glob('*.js'),*ROOT.glob('*.mjs'),ROOT/'index.html']))).hexdigest()
fixed=fingerprint()
with tempfile.TemporaryDirectory(prefix='nmb-fixed-sim-') as tmp:
 subprocess.run(['git','worktree','add','-q','--detach',tmp,a.ref],cwd=ROOT,check=True)
 try:
  base=pathlib.Path(tmp);text=(base/'bench.js').read_text();setup='function setup(s) {'+text.split('  function setup(s) {',1)[1].split('  function hold(s) {',1)[0]
  script='''() => {
   const applyLayer=()=>{},allNodes=false,pickupLoad=0,zoomFor=()=>1,holdZoom=()=>{}; // bench.js helpers setup() may call
   SETUP
   __equivReset();aiTick=0;enemyId=0;meta.settings.sound=false;setup({enemies:4000,fire:true,arsenal:true,mixed:true});sound=false;qualityScale=1;fps=60;SWARM_LIMIT=swarmGovernor.ceiling=4000;swarmGovernor.cosmeticsTried=true;
   const step=()=>{__equivAdvance(1000/60);mouse.down=true;mouse.x=W/2+Math.cos(time*.8)*220;mouse.y=H/2+Math.sin(time*.8)*160;p.inv=1e9;p.hp=p.max;need=Infinity;update(1/60);updateCamera(1/60);sfxTick();};
   const primitives=o=>Object.fromEntries(Object.entries(o).filter(([k,v])=>v==null||['number','boolean','string'].includes(typeof v)));
   const signature=()=>JSON.stringify({time,runClock,player:primitives(p),damage:Array.from(weaponTotals),units:enemies.map(e=>({...primitives(e),response:{...primitives(e.response),link:e.response.link&&e.response.link.id,head:e.response.head&&e.response.head.id,next:e.response.next&&e.response.next.id}})),hostile:hostile.map(primitives),bullets:bullets.map(primitives)});
   const __tn=TIMED.filter(n=>typeof window[n]==='function'),__tt={},__to={};for(const n of __tn){const f=window[n];__to[n]=f;__tt[n]=0;window[n]=function(){const s=__nativeNow();try{return f.apply(this,arguments)}finally{__tt[n]+=__nativeNow()-s}}}
   for(let i=0;i<90;i++)step();for(const n of __tn)__tt[n]=0;const before=signature();const samples=new Float64Array(180);
   for(let i=0;i<samples.length;i++){const start=__nativeNow();step();samples[i]=__nativeNow()-start;}
   for(const n of __tn)window[n]=__to[n];const timed={};for(const n of __tn)timed[n]=__tt[n]/samples.length;
   let links=0;for(const b of responseBrains)links+=b.response.links;
   return {timed,before,after:signature(),samplesMs:Array.from(samples),brains:responseBrains.length,links,population:enemies.length};
  }'''.replace('SETUP',setup).replace('i<90;',f'i<{a.warmup_ticks};').replace('Float64Array(180)',f'Float64Array({a.ticks})').replace('TIMED',json.dumps([n for n in a.time.split(',') if n]))
  runs=[]
  with Server(base) as old,Server(ROOT) as current,sync_playwright() as pw:
   browser=pw.chromium.launch(args=BROWSER_ARGS);pages={}
   try:
    for label,url in [('base',old),('current',current)]:
     page=browser.new_page(viewport={'width':1280,'height':720});errors=[];page.on('pageerror',lambda e,errors=errors:errors.append(str(e)));page.add_init_script('window.__nativeNow=performance.now.bind(performance);'+INIT);page.goto(url+'/index.html',timeout=120000);page.wait_for_function("typeof start==='function'&&relicReady&&siegeArtReady",timeout=120000);pages[label]=(page,errors)
    for pair in range(1-a.warmup_runs,a.pairs+1):
     values={}
     for label in ('base','current'):
      page,errors=pages[label];r=page.evaluate(script);assert not errors,errors;assert r['population']==4000,r['population'];values[label]=r
      record={'pair':pair,'warmup':pair<1,'tree':label,'meanMsPerTick':statistics.mean(r['samplesMs']),'samplesMs':r['samplesMs'],'brains':r['brains'],'links':r['links'],'errors':errors.copy(),'timedMsPerTick':r['timed']}
      for key in ('before','after'):record[key+'Digest']=hashlib.sha256(r[key].encode()).hexdigest()
      runs.append(record);print(pair,label,round(record['meanMsPerTick'],3),'ms/tick',record['brains'],record['links'],{k:round(v,3) for k,v in r['timed'].items()},flush=True)
     if not a.loose:
      assert values['base']['before']==values['current']['before'],'warm-up state drift'
      assert values['base']['after']==values['current']['after'],'final state drift'
     assert fingerprint()==fixed,'Runtime changed'
   finally:browser.close()
  means={label:statistics.mean(r['meanMsPerTick'] for r in runs if r['tree']==label and not r['warmup']) for label in ('base','current')}
  result={'reference':a.ref,'sourceFingerprint':fixed,'parameters':{'loose':a.loose,'timed':a.time,'warmupRuns':a.warmup_runs,'warmupTicks':a.warmup_ticks,'measuredTicks':a.ticks,'pairs':a.pairs},'fixture':'Same main canonical mixed setup in both trees; fixed seeded clock/RNG; sound disabled identically; Configured unscored fixture executions per context to warm JIT, all warm-up data retained; then configured warm-up/measured 1/60 ticks; actual update/camera/SFX tick; RAF/draw disabled. Strict full primitive actor/resource/link trace match per pair. Includes every sample/GC outlier. Diagnostic simulation ms/tick, NOT canonical simMs/frame or device FPS.','warmupRuns':[r for r in runs if r['warmup']],'runs':[r for r in runs if not r['warmup']],'means':means,'changePercent':(means['current']/means['base']-1)*100}
  pathlib.Path(a.json).write_text(json.dumps(result,indent=2)+'\n');print(json.dumps({'means':means,'changePercent':result['changePercent']}))
 finally:subprocess.run(['git','worktree','remove','--force',tmp],cwd=ROOT,check=True)
