"""Controlled DRN allocation profile. Never a player FPS or capacity benchmark."""
import argparse,asyncio,hashlib,json,mimetypes,statistics,subprocess,sys,tempfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'tools'));sys.path.insert(0,str(ROOT/'bench'))
from equiv_scenarios import Server,BROWSER_ARGS,INIT,FROZEN_DATE
from profile import summarize_allocations,summarize_samples
from playwright.async_api import async_playwright
mimetypes.add_type('text/javascript','.mjs')
async def observe(browser,url,stress):
 context=await browser.new_context(viewport={'width':1280,'height':720});page=await context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 try:
  await page.add_init_script('window.__hardNow=performance.now.bind(performance);'+INIT+';'+FROZEN_DATE)
  await page.goto(url+'/index.html',timeout=120000);await page.wait_for_function("typeof start==='function'&&document.readyState==='complete'&&relicReady&&siegeArtReady",timeout=120000)
  script='stress=>{'+(ROOT/'tests/scenarios/common.js').read_text(encoding='utf-8')+'\n'+(ROOT/'tests/hardening/projectile_fixture.js').read_text(encoding='utf-8')+'\nwindow.__fixture=setupProjectileFixture(stress);}'
  await page.evaluate(script,stress);await page.evaluate('__fixture.step(240,false)')
  cdp=await context.new_cdp_session(page);await cdp.send('Profiler.enable');await cdp.send('Profiler.start');await cdp.send('HeapProfiler.startSampling',{'samplingInterval':8192,'includeObjectsCollectedByMajorGC':True,'includeObjectsCollectedByMinorGC':True})
  for _ in range(30):await page.evaluate('__fixture.step(60,true)')
  cpu=(await cdp.send('Profiler.stop'))['profile'];heap=(await cdp.send('HeapProfiler.stopSampling'))['profile'];r=await page.evaluate('__fixture.result()');times=r.pop('times');ordered=sorted(times)
  assert not errors,errors;assert r['emitted']>0 and r['peak']>0 and r['sniperPeak']>0,r
  return {'meanMs':statistics.mean(times),'p95Ms':ordered[int(.95*len(times))],'behavior':r,'digest':hashlib.sha256(json.dumps(r,sort_keys=True).encode()).hexdigest()[:16],'allocationTop15':summarize_allocations(heap),'cpuTop15':summarize_samples(cpu,len(times))[0],'errors':errors}
 finally:await context.close()
async def run(trees):
 from contextlib import ExitStack
 out={}
 with ExitStack() as stack:
  urls={k:stack.enter_context(Server(v)) for k,v in trees.items()}
  async with async_playwright() as pw:
   b=await pw.chromium.launch(args=BROWSER_ARGS)
   try:
    for name,stress in [('nominal',False),('dense-diagnostic',True)]:
     out[name]={k:[] for k in trees}
     for repeat in range(2):
      for k in (list(trees) if repeat==0 else list(reversed(trees))):
       r=await observe(b,urls[k],stress);out[name][k].append(r);print(name,k,repeat+1,round(r['meanMs'],4),r['digest'],flush=True)
     digests={r['digest'] for group in out[name].values() for r in group};assert len(digests)==1,(name,digests)
   finally:await b.close()
 return out
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--ref');p.add_argument('--json',required=True);a=p.parse_args()
 with tempfile.TemporaryDirectory(prefix='nmb-drn-profile-') as tmp:
  trees={'working':ROOT}
  if a.ref:subprocess.run(['git','worktree','add','-q','--detach',tmp,a.ref],check=True);trees={'reference':Path(tmp),**trees}
  try:r=asyncio.run(run(trees))
  finally:
   if a.ref:subprocess.run(['git','worktree','remove','--force',tmp],check=True)
 Path(a.json).write_text(json.dumps({'reference':a.ref,'sourceHashes':{p:hashlib.sha256((ROOT/p).read_bytes()).hexdigest() for p in ['weapon-drn.js','design.js','index.html']},'note':'DRN subsystem, actual Diffraction unlock, twelve Conclave pulse sources and 600 fixed-health targets. Nominal pulses follow 3.4s cadence; dense diagnostic forces 120 fireConclave calls from those twelve sources per .5s, retaining existing hostile/reflection budgets. 240 warmup + 1800 measured ticks, no drawing measured. Headless CPU/allocation only.','results':r},indent=2)+'\n',encoding='utf-8')
