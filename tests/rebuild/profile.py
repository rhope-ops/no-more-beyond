"""Paired reproducible mixed-combat CPU/allocation profiles; never device FPS."""
import argparse,asyncio,json,mimetypes,subprocess,sys,tempfile,hashlib
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'tools'))
from equiv_scenarios import Server,BROWSER_ARGS,INIT
from playwright.async_api import async_playwright
mimetypes.add_type('text/javascript','.mjs')
SETUP='''({population,intelligence})=>{
 sound=false;meta.settings.sound=false;__equivReset();aiTick=0;enemyId=0;start();drop=0;need=Infinity;p.inv=1e9;
 for(const k of RING_WEAPONS)acquireWeapon(k);p.loadoutChosen=true;
 for(const k of RING_WEAPONS)for(const family of GAME.paths.order)for(let i=0;i<3;i++)takeOffer({...RING_CARDS.find(c=>c.id===k+'_'+family),tier:RARITIES[0]});
 while(enemies.length<population){const i=enemies.length,e=makeEnemy();if(!e)throw Error('population admission failed');const a=i*2.399,r=90+Math.sqrt(i/population)*700,type=i%100<70?i%2:i%100<85?2:i%100<94?4:i%100<97?6:7;configureProbe(e,type,i%100===95);Object.assign(e,{x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r,emerge:0,hp:1e9,maxHp:1e9});responseInitEnemy(e);markGridDirty(e);}
 rebuildEnemyGrid();RESPONSE.score=intelligence*4.5;RESPONSE.intelligence=intelligence;RESPONSE.tier=intelligence===1?6:3;
 let tick=0;const sim=[],drawing=[],casts={SLC:0,NAM:0,SWP:0,DRN:0,CLR:0};let min=enemies.length,max=min,peakHostile=0,peakLinks=0,peakCores=0;
 window.profileStep=(count,record)=>{for(let i=0;i<count;i++,tick++){
 __equivAdvance(1000/60);sound=false;p.inv=1e9;p.hp=p.max;need=Infinity;state='play';fps=60;qualityScale=1;p.nvn=1e6;dps=expectedDps()*(intelligence===1?30:2);mouse.x=W/2+150;mouse.y=H/2+25;mouse.down=true;
 const before=__nativeNow();
 if(p.sliceCharges>0&&tick%60===0){dashAim=true;if(releaseSlice())casts.SLC++;}
 if(p.nabCd<=0&&castConvergenceNAM(true))casts.NAM++;
 if(p.drnCd<=0&&deployDrone())casts.DRN++;
 if(laserEnergy>=100&&tick%90===0){rightDown({clientX:W/2,clientY:H/2});rightUp({clientX:W/2+150,clientY:H/2+30});casts.SWP++;}
 if(p.pathCd<=0&&fireCLR(1))casts.CLR++;
 update(1/60);const updated=__nativeNow();draw();const drawn=__nativeNow();
 if(record){sim.push(updated-before);drawing.push(drawn-updated);min=Math.min(min,enemies.length);max=Math.max(max,enemies.length);peakHostile=Math.max(peakHostile,hostile.length);peakCores=Math.max(peakCores,namCores.length);let links=0;for(const b of responseBrains)links+=b.response.links;peakLinks=Math.max(peakLinks,links);}
 }return tick;};
 window.profileResult=()=>{const stats=a=>{const sorted=a.slice().sort((a,b)=>a-b);return {mean:a.reduce((s,v)=>s+v,0)/a.length,p95:sorted[Math.floor(a.length*.95)]};};return {sim:stats(sim),draw:stats(drawing),casts,population:[min,max],peakHostile,peakLinks,peakCores,damage:Array.from(weaponTotals),clock:runClock,renderer:gpuSwarm&&!gpuSwarm.isContextLost()?'WebGL2':'Canvas',quality:qualityScale};};
}'''
def allocations(profile):
    totals={}
    def visit(n):
        name=n['callFrame']['functionName'] or '(anonymous)';totals[name]=totals.get(name,0)+n.get('selfSize',0)
        for c in n.get('children',[]):visit(c)
    visit(profile['head']);return sorted(totals.items(),key=lambda p:-p[1])[:15]
async def observe(browser,url,population,intelligence):
    context=await browser.new_context(viewport={'width':1280,'height':720});page=await context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    try:
        await page.add_init_script('window.__nativeNow=performance.now.bind(performance);'+INIT)
        await page.goto(url+'/index.html',timeout=120000);await page.wait_for_function("typeof start==='function'&&document.readyState==='complete'&&relicReady&&siegeArtReady",timeout=120000)
        await page.evaluate(SETUP,{'population':population,'intelligence':intelligence});await page.evaluate('profileStep(180,false)')
        cdp=await context.new_cdp_session(page);await cdp.send('Profiler.enable');await cdp.send('Profiler.start');await cdp.send('HeapProfiler.startSampling',{'samplingInterval':32768,'includeObjectsCollectedByMajorGC':True,'includeObjectsCollectedByMinorGC':True})
        for _ in range(10):await page.evaluate('profileStep(60,true)')
        cpu=(await cdp.send('Profiler.stop'))['profile'];heap=(await cdp.send('HeapProfiler.stopSampling'))['profile'];result=await page.evaluate('profileResult()');result['errors']=errors;result['allocations']=allocations(heap)
        nodes={n['id']:n['callFrame']['functionName'] for n in cpu['nodes']};cost={}
        for n,delta in zip(cpu.get('samples',[]),cpu.get('timeDeltas',[])):
            name=nodes[n] or '(anonymous)';cost[name]=cost.get(name,0)+delta/1000
        result['cpuSelfMs']=sorted(cost.items(),key=lambda p:-p[1])[:15]
        assert not errors,errors
        return result
    finally:await context.close()
async def run(trees):
    from contextlib import ExitStack
    result={}
    with ExitStack() as stack:
        urls={k:stack.enter_context(Server(v)) for k,v in trees.items()}
        async with async_playwright() as pw:
            browser=await pw.chromium.launch(args=BROWSER_ARGS)
            try:
                for scene,population,intelligence in [('mixed',600,.35),('stress',4000,1)]:
                    result[scene]={k:[] for k in trees}
                    for repeat in range(2):
                        for label,url in urls.items():
                            r=await observe(browser,url,population,intelligence);result[scene][label].append(r);print(scene,label,repeat+1,'sim',round(r['sim']['mean'],3),'draw',round(r['draw']['mean'],3),flush=True)
            finally:await browser.close()
    keys=['casts','population','peakHostile','peakLinks','peakCores','damage','clock']
    for scene,trees in result.items():
        runs=[r for group in trees.values() for r in group]
        signature={k:runs[0][k] for k in keys}
        assert all({k:r[k] for k in keys}==signature for r in runs),scene+' behavior drift or unstable fixture'
    return result
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--ref');p.add_argument('--json',required=True);a=p.parse_args()
    with tempfile.TemporaryDirectory(prefix='nmb-profile-') as tmp:
        trees={'working':ROOT}
        if a.ref:subprocess.run(['git','worktree','add','-q','--detach',tmp,a.ref],check=True);trees={'reference':Path(tmp),**trees}
        try:r=asyncio.run(run(trees))
        finally:
            if a.ref:subprocess.run(['git','worktree','remove','--force',tmp],check=True)
    Path(a.json).write_text(json.dumps({'reference':a.ref,'sourceHashes':{p:hashlib.sha256((ROOT/p).read_bytes()).hexdigest() for p in ['index.html','system-world.js','system-response.js','weapon-drn.js','weapon-nam.js','weapon-swp.js']},'note':'Fixed 600 mixed / 4000 stress populations, all paths rank 3 Planetary, 180 warmup + 600 measured ticks, 1280x720 current art, invulnerability and replenished NVN. Not earned-build balance, maximum capacity or real-device FPS. Admissions/spawns remain live; measured min/max populations reported. Timings include manual admissions, update and drawing, with CPU/allocation profiler overhead in both trees.','results':r},indent=2)+'\n',encoding='utf-8')
