#!/usr/bin/env python3
"""Seeded CPU profiles of max-path weapons using the existing #bench fixture.

python3 bench/profile.py --json docs/audit/profile-data.json
60 simulated seconds, 4,000 enemies, 2 runs per weapon and all weapons by default.
CPU work/submission only; headless results are not player FPS. No game files change.
"""
import argparse
import hashlib
import asyncio
from collections import defaultdict
import json
from pathlib import Path
import statistics
import subprocess
import sys
import time

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
from equiv_scenarios import Server,BROWSER_ARGS,FROZEN_DATE
from equiv import INIT
from playwright.async_api import async_playwright

SETUP=r'''({weapon,population}) => {
 Math.random=__auditRandom;__equivReset();aiTick=0;enemyId=0;sound=false;meta.settings.sound=false;
 __auditBench.setup({enemies:population,fire:false,arsenal:false});sound=false;drop=0;need=Infinity;
 const owned=weapon==='ALL'?RING_WEAPONS:[weapon];
 for(const k of owned)acquireWeapon(k);
 for(const k of RING_WEAPONS)p.unlocked[k]=owned.includes(k);
 p.loadoutChosen=true;p.inv=1e9;
 for(const k of owned)for(const family of GAME.paths.order)for(let rank=0;rank<10;rank++){
  const card=RING_CARDS.find(u=>u.id===k+'_'+family);if(!takeOffer({...card,tier:RARITIES[0]}))throw Error('max rank refused '+k+' '+family);
 }
 const updateTimes=[],drawTimes=[],populations=[],casts=Object.fromEntries(owned.map(k=>[k,0]));
 let collecting=false;const peaks={},arrays=()=>({bullets,bulletPool,enemies,enemyPool,particles,particlePool,hostile,gems,gemPool,nvnLoot,nvnPool,
  namCores,castJobs,sweepEchoes,designSnipers,designFragments,rifleEchoes,designReflections,ringShadows,artilleryShells});
 const sample=()=>{for(const [key,list] of Object.entries(arrays()))peaks[key]=Math.max(peaks[key]||0,list.length);};
 for(const [key,list] of Object.entries(arrays())){const push=list.push;list.push=function(...items){const size=push.apply(this,items);if(collecting)peaks[key]=Math.max(peaks[key]||0,size);return size;};}
 let frame=0,refills=0;
 const targets=()=>{let guard=0;while(enemies.length<population&&guard++<population){const before=enemies.length;makeEnemy();if(before===enemies.length)throw Error('refill refused');const e=enemies.at(-1),i=e.id,a=i*2.399,r=260+Math.sqrt((i%population)/population)*900;Object.assign(e,{x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r,emerge:0,hp:1e12,maxHp:1e12});markGridDirty(e);refills++;}};
 targets();rebuildEnemyGrid();
 window.__auditStep=(count,measured)=>{
  collecting=measured;
  for(let j=0;j<count;j++,frame++){
   __equivAdvance(1000/60);elapsed+=1/60;sound=false;
   __auditBench.hold({enemies:population,fire:owned.includes('BLK')});p.nvn=1e6;p.inv=1e9;p.hp=p.max;
   perf.simMs=perf.drawMs=0;fps=60;qualityScale=1;state='play';
   const before=__auditNow();
   if(owned.includes('SLC')&&p.sliceCharges>0){dashAim=true;if(releaseSlice())casts.SLC++;}
   if(owned.includes('NAM')&&p.nabCd<=0){if(castConvergenceNAM(true))casts.NAM++;}
   if(owned.includes('DRN')&&p.drnCd<=0){if(deployDrone())casts.DRN++;}
   if(owned.includes('SWP')&&laserEnergy>=100){rightDown({clientX:W/2,clientY:H/2});const n=sweepEchoes.length;rightUp({clientX:W/2+160,clientY:H/2+30});if(sweepEchoes.length>n)casts.SWP++;}
   if(owned.includes('CLR')&&p.pathCd<=0){if(fireCLR(1))casts.CLR++;}
   update(1/60);updateCamera(1/60);
   const updated=__auditNow();draw();const drawn=__auditNow();
   if(measured){updateTimes.push(updated-before);drawTimes.push(drawn-updated);populations.push(enemies.length);sample();}
   // NAM capture removes enemies even with invulnerable benchmark HP. Replenish
   // only the test population, outside the measured update/draw intervals.
   targets();
  }
  return {frame,population:enemies.length};
 };
 window.__auditResult=()=>({updateTimes,drawTimes,peaks,casts,populationMin:Math.min(...populations),populationMax:Math.max(...populations),refills,
  ranks:Object.fromEntries(owned.map(k=>[k,p.pathRanks[k]])),damage:Object.fromEntries(ledgerNames.map((k,i)=>[k,weaponTotals[i]])),userAgent:navigator.userAgent,renderer:gpuSwarm&&!gpuSwarm.isContextLost()?'WebGL2':'Canvas',quality:qualityScale});
 return {owned,population:enemies.length};
}
//# sourceURL=audit-profile-setup.js
'''


def summarize_samples(profile,frames):
    nodes={n['id']:n for n in profile['nodes']};totals=defaultdict(float)
    for node_id,delta in zip(profile.get('samples',[]),profile.get('timeDeltas',[])):
        cf=nodes[node_id]['callFrame'];key=(cf['functionName'] or '(anonymous)',cf.get('url',''),cf.get('lineNumber',-1)+1)
        totals[key]+=delta/1000
    total=sum(totals.values())
    return [{'function':k[0],'file':k[1],'line':k[2],'selfMs':round(ms,3),'msPerFrame':round(ms/frames,5),'percent':round(100*ms/max(total,1),3)} for k,ms in sorted(totals.items(),key=lambda x:-x[1])[:15]],total


def summarize_allocations(profile):
    totals=defaultdict(int)
    def visit(node):
        cf=node['callFrame'];key=(cf['functionName'] or '(anonymous)',cf.get('url',''),cf.get('lineNumber',-1)+1)
        totals[key]+=node.get('selfSize',0)
        for child in node.get('children',[]):visit(child)
    visit(profile['head'])
    return [{'function':k[0],'file':k[1],'line':k[2],'sampledBytes':v} for k,v in sorted(totals.items(),key=lambda x:-x[1])[:15]]


def stats(values):
    ordered=sorted(values)
    return {'meanMs':round(statistics.mean(values),5),'p95Ms':round(ordered[min(len(ordered)-1,int(.95*len(ordered)))],5),'frames':len(values)}


async def run(args):
    bench=(ROOT/'bench.js').read_text()
    anchor="  addEventListener('load', () => setTimeout(next, 500));"
    if bench.count(anchor)!=1:raise RuntimeError('bench.js hook anchor changed; update the test-only exposure.')
    # Expose the exact existing fixture helpers in the served response. The
    # original benchmark scheduler is disabled only for this profiling URL.
    exposed=bench.replace(anchor,"  window.__auditBench={setup,hold};")
    output=[]
    with Server(ROOT) as url:
        async with async_playwright() as pw:
            browser=await pw.chromium.launch(args=BROWSER_ARGS)
            try:
                for weapon in args.scenario or ['BLK','SLC','SWP','NAM','DRN','CLR','ALL']:
                    for repeat in range(1,args.repeats+1):
                        started=time.monotonic();context=await browser.new_context(viewport={'width':640,'height':360});page=await context.new_page();errors=[]
                        page.on('pageerror',lambda e:errors.append(str(e)))
                        await page.route('**/bench.js*',lambda route:route.fulfill(status=200,content_type='application/javascript',body=exposed))
                        await page.add_init_script('window.__auditNow=performance.now.bind(performance);'+INIT.replace('20261029','0x4e4d42')+';window.__auditRandom=Math.random;'+FROZEN_DATE+';')
                        await page.goto(url+'/index.html#bench=profile',wait_until='load')
                        await page.wait_for_function("typeof start==='function'&&relicReady&&siegeArtReady",timeout=120000)
                        await page.evaluate(SETUP,{'weapon':weapon,'population':args.enemies})
                        await page.evaluate('(n)=>__auditStep(n,false)',180)
                        cdp=await context.new_cdp_session(page)
                        await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{'interval':1000})
                        allocation_error=None
                        try:await cdp.send('HeapProfiler.startSampling',{'samplingInterval':32768,'includeObjectsCollectedByMajorGC':True,'includeObjectsCollectedByMinorGC':True})
                        except Exception as e:allocation_error=str(e)
                        heap_before=await cdp.send('Runtime.getHeapUsage');await cdp.send('Profiler.start')
                        frames=round(args.seconds*60)
                        for offset in range(0,frames,60):await page.evaluate('(n)=>__auditStep(n,true)',min(60,frames-offset))
                        profile=(await cdp.send('Profiler.stop'))['profile'];heap_after=await cdp.send('Runtime.getHeapUsage')
                        allocations=[]
                        if not allocation_error:
                            try:allocations=summarize_allocations((await cdp.send('HeapProfiler.stopSampling'))['profile'])
                            except Exception as e:allocation_error=str(e)
                        state=await page.evaluate('__auditResult()');top,total=summarize_samples(profile,frames)
                        if any(state['damage'].get(k,0)<=0 for k in state['ranks']):raise RuntimeError('A profiled weapon dealt no damage: '+str(state['damage']))
                        if args.raw_dir:
                            args.raw_dir.mkdir(parents=True,exist_ok=True);(args.raw_dir/f'{weapon}-{repeat}.cpuprofile').write_text(json.dumps(profile))
                        if errors:raise RuntimeError(errors)
                        state_digest=hashlib.sha256(json.dumps({k:v for k,v in state.items() if k not in ['updateTimes','drawTimes']},sort_keys=True,allow_nan=False).encode()).hexdigest()[:16]
                        row={'stateDigest':state_digest,'scenario':weapon,'repeat':repeat,'seconds':round(time.monotonic()-started,3),'simulatedSeconds':args.seconds,'update':stats(state.pop('updateTimes')),'draw':stats(state.pop('drawTimes')),'profileWallMs':round(total,3),'top15':top,'allocationTop15':allocations,'allocationError':allocation_error,'heapBefore':heap_before,'heapAfter':heap_after,'pageErrors':errors,**state}
                        output.append(row);print(weapon,repeat,'update',row['update'],'draw',row['draw'],'wall',row['seconds'],flush=True)
                        await context.close()
            finally:await browser.close()
    for weapon in dict.fromkeys(r['scenario'] for r in output):
        if len({r['stateDigest'] for r in output if r['scenario']==weapon})!=1:raise RuntimeError('Unstable deterministic workload: '+weapon)
    return output


def write_report(data,path):
    results=data['results'];baseline=statistics.mean(r['update']['meanMs']+r['draw']['meanMs'] for r in results if r['scenario']=='BLK') if any(r['scenario']=='BLK' for r in results) else 1
    lines=['# Performance profile','',f"Source commit: `{data['commit']}`. Browser: {data['browser']}. Seed: `0x4e4d42`.",'',
     'Run `python3 bench/profile.py --json docs/audit/profile-data.json`. Default: seven scenarios, two independent contexts each, 60 simulated seconds at 60 ticks/s after three simulated seconds of warm-up, 4,000 invulnerable probes, 640×360 viewport. All three paths are taken to rank 10 at Planetary rarity; no advanced cards.','',
     'Uses the actual #bench setup/hold functions exposed through a test-only served response, with the automatic benchmark scheduler disabled. Game files are unchanged. RAF and time are deterministic; CPU intervals use a saved native performance clock. Active weapons commit manual casts whenever naturally ready; BLK fires continuously without CLR holding. Enemy refills needed after NAM capture occur outside update/draw timing (still visible to the CPU profiler). Player invulnerability, NVN supply and upgrade suppression follow the fixed workload intent.','',
     'Update includes manual cast admission, update and updateCamera; draw is CPU drawing/submission, not GPU completion. No frame pacing, display/compositing FPS or real-device capability is inferred. The profiler includes harness, refills and browser idle time; top self-time percentages are of all sampled time and are not causal savings. Sampled allocations include collected objects when Chromium supports those flags, not every allocation; heap delta is not a leak verdict. Quality is frozen, so adaptive cosmetic shedding does not mask cost.','',
     'RNG is restored/reset to the same seed immediately before each setup, independent of asset initialization. Append observers track transient pool peaks inside update as well as frame samples; their small overhead is included in all timings. Repeat state digests (damage, casts, peaks, population and ranks) must match or the runner fails. Native Canvas functions have no JavaScript source location.','',
     '## Timing and run-to-run spread','', '| Scenario | Repeat | Update mean / p95 ms | Draw mean / p95 ms | Combined / BLK | Enemy min–max | Wall s |','|---|---|---|---|---|---|---|']
    for r in results:
        lines.append(f"| {r['scenario']} | {r['repeat']} | {r['update']['meanMs']:.3f} / {r['update']['p95Ms']:.3f} | {r['draw']['meanMs']:.3f} / {r['draw']['p95Ms']:.3f} | {(r['update']['meanMs']+r['draw']['meanMs'])/baseline:.2f}× | {r['populationMin']}–{r['populationMax']} | {r['seconds']} |")
    lines+=['','| Scenario | Combined mean range ms | Relative spread |','|---|---|---|']
    for s in dict.fromkeys(r['scenario'] for r in results):
        values=[r['update']['meanMs']+r['draw']['meanMs'] for r in results if r['scenario']==s]
        lines.append(f'| {s} | {min(values):.3f}–{max(values):.3f} | {100*(max(values)-min(values))/statistics.mean(values):.1f}% |')
    for r in results:
        lines+=['',f"## {r['scenario']} / repeat {r['repeat']}",'',f"Peaks (active and pooled separately, append observers plus frame samples): `{json.dumps(r['peaks'],sort_keys=True)}`.",'',f"Manual activations: `{json.dumps(r['casts'])}`. Damage ledger: `{json.dumps(r['damage'])}`. Renderer: {r['renderer']}.",'', '| Function | File:line | Self ms | ms / measured frame | % sampled time |','|---|---|---|---|---|']
        for x in r['top15']:lines.append(f"| {x['function']} | {(x['file'].split('/')[-1]+':'+str(x['line'])) if x['file'] else '(native/runtime)'} | {x['selfMs']} | {x['msPerFrame']} | {x['percent']} |")
        lines+=['','Sampled allocations:','', '| Function | File:line | Sampled bytes |','|---|---|---|']
        for x in r['allocationTop15']:lines.append(f"| {x['function']} | {(x['file'].split('/')[-1]+':'+str(x['line'])) if x['file'] else '(native/runtime)'} | {x['sampledBytes']} |")
        if r['allocationError']:lines.append('Allocation sampling unavailable: '+r['allocationError'])
    # Static review/optimization conclusions are maintained separately from the
    # generated measurements so rerunning never overwrites reviewer reasoning.
    notes=ROOT/'docs/audit/performance-notes.md'
    lines+=['','## Static allocation review and optimization estimates','',notes.read_text() if notes.exists() else 'Static review pending. Do not treat timing completion as audit completion.']
    path.parent.mkdir(parents=True,exist_ok=True);path.write_text('\n'.join(lines).rstrip()+'\n')


def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--json',type=Path,default=ROOT/'docs/audit/profile-data.json');p.add_argument('--report',type=Path,default=ROOT/'docs/audit/performance.md');p.add_argument('--scenario',action='append',choices=['BLK','SLC','SWP','NAM','DRN','CLR','ALL']);p.add_argument('--seconds',type=float,default=60);p.add_argument('--enemies',type=int,default=4000);p.add_argument('--repeats',type=int,default=2);p.add_argument('--raw-dir',type=Path);a=p.parse_args()
    if not 0<a.seconds<=60 or not 1<=a.repeats<=2 or not 1<=a.enemies<=4000:p.error('bounded workload: seconds (0,60], repeats 1–2, enemies 1–4000')
    started=time.monotonic();results=asyncio.run(asyncio.wait_for(run(a),570))
    data={'commit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT).decode().strip(),'browser':'headless Chromium / SwiftShader; see userAgent','userAgent':results[0]['userAgent'] if results else None,'seconds':round(time.monotonic()-started,3),'settings':{'seed':'0x4e4d42','enemies':a.enemies,'simulatedSeconds':a.seconds,'repeats':a.repeats,'viewport':[640,360]},'results':results}
    write_report(data,a.report);a.json.parent.mkdir(parents=True,exist_ok=True);a.json.write_text(json.dumps(data,indent=2,allow_nan=False)+'\n');print('PROFILE COMPLETE',data['seconds'],'s');return 0

if __name__=='__main__':sys.exit(main())
