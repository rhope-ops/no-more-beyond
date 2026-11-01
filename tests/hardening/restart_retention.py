"""Repeated active-run restarts with native WebGL allocation accounting and post-GC heap samples."""
import asyncio,json,mimetypes,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'tools'))
from equiv_scenarios import Server,BROWSER_ARGS,INIT
from playwright.async_api import async_playwright
mimetypes.add_type('text/javascript','.mjs')
TRACK='''window.__glLive={};for(const name of ['Buffer','Texture','Program','Shader','VertexArray']){const list=new Set(),p=WebGL2RenderingContext.prototype,create=p['create'+name],remove=p['delete'+name];__glLive[name]=list;p['create'+name]=function(...args){const v=create.apply(this,args);if(v)list.add(v);return v;};p['delete'+name]=function(v){list.delete(v);return remove.call(this,v);};}'''
SETUP='''() => {sound=false;meta.settings.sound=false;start();drop=0;for(const k of RING_WEAPONS)acquireWeapon(k);p.loadoutChosen=true;p.inv=1e9;
 for(let i=0;i<10;i++)takeOffer({...RING_CARDS.find(c=>c.id==='DRN_generation'),tier:RARITIES[0]});for(let i=0;i<2;i++)takeOffer({...RING_CARDS.find(c=>c.id==='diffraction'),tier:RARITIES[4]});
 for(let i=0;i<128;i++){const e=makeEnemy();configureProbe(e,i<12?6:i%5===0?2:0,false,false);Object.assign(e,{x:p.x+30+(i%12)*10,y:p.y+(i%7)*7,emerge:0,hp:10000,maxHp:10000});markGridDirty(e);if(i<12)fireConclave(e);}rebuildEnemyGrid();droneLife=10;droneAge=2;designIntercept();convergenceHunter();draw();
 const active=new Set(enemies);for(const list of [responseBrains,responseRanged,shieldEnemies,primeUnits])if(list.some(e=>!active.has(e)))throw Error('restart retained stale registry owner');
 if(designReflections.length===0||designSnipers.length===0)throw Error('restart fixture did not leave active DRN shots');
 return {resources:Object.fromEntries(Object.entries(__glLive).map(([k,v])=>[k,v.size])),enemies:enemies.length,reflections:designReflections.length,snipers:designSnipers.length,pool:drnProjectilePool.length,atlasUploads:gpuAtlasUploads};}'''
async def main():
 out=[]
 with Server(ROOT) as url:
  async with async_playwright() as pw:
   b=await pw.chromium.launch(args=BROWSER_ARGS);page=await b.new_page(viewport={'width':640,'height':360});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   try:
    await page.add_init_script(INIT+';'+TRACK);await page.goto(url+'/index.html',timeout=120000);await page.wait_for_function("typeof start==='function'&&relicReady&&siegeArtReady&&convergenceProbeReady",timeout=120000);cdp=await page.context.new_cdp_session(page)
    baseline=None
    for i in range(60):
     r=await page.evaluate(SETUP)
     if baseline is None:baseline=r['resources']
     assert r['resources']==baseline,(i,baseline,r)
     if i%5==4:
      await cdp.send('HeapProfiler.collectGarbage');r['heap']=await cdp.send('Runtime.getHeapUsage');r['restart']=i+1;out.append(r);print('restart',i+1,r,flush=True)
    assert not errors,errors
   finally:await b.close()
 return {'note':'Sixty active-run restarts in one headless browser/context; no scene reload. Native GL create/delete handles tracked, post-GC JS/backing heap sampled. Stable handles do not establish real-device driver memory or universal leak freedom.','samples':out,'errors':errors}
if __name__=='__main__':
 r=asyncio.run(main());Path(sys.argv[1]).write_text(json.dumps(r,indent=2)+'\n',encoding='utf-8');print('RESTART RETENTION PASS')
