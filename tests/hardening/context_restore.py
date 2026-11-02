"""Actual WebGL loss/restoration lifecycle; counts handlers and atlas uploads."""
import argparse,asyncio,json,mimetypes,subprocess,sys,tempfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'tools'))
from equiv_scenarios import Server,BROWSER_ARGS,INIT
from playwright.async_api import async_playwright
mimetypes.add_type('text/javascript','.mjs')
TRACK='''window.__listeners={webglcontextlost:new Set(),webglcontextrestored:new Set()};window.__nativeEventAdd=EventTarget.prototype.addEventListener;EventTarget.prototype.addEventListener=function(type,fn,...args){if(this.id==='swarm'&&__listeners[type])__listeners[type].add(fn);return __nativeEventAdd.call(this,type,fn,...args);};'''
async def observe(root):
 with Server(root) as url:
  async with async_playwright() as pw:
   b=await pw.chromium.launch(args=BROWSER_ARGS);page=await b.new_page(viewport={'width':640,'height':360});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   try:
    await page.add_init_script(INIT+';'+TRACK);await page.goto(url+'/index.html',timeout=120000);await page.wait_for_function("typeof start==='function'&&relicReady&&siegeArtReady&&convergenceProbeReady",timeout=120000)
    before=await page.evaluate('''() => {sound=false;meta.settings.sound=false;start();drop=0;window.__lost=0;window.__restored=0;__nativeEventAdd.call(swarmCanvas,'webglcontextlost',()=>__lost++);__nativeEventAdd.call(swarmCanvas,'webglcontextrestored',()=>__restored++);if(!gpuSwarm)throw Error('WebGL baseline unavailable');window.__ext=gpuSwarm.getExtension('WEBGL_lose_context');if(!__ext)throw Error('WEBGL_lose_context unavailable');return {uploads:gpuAtlasUploads,lost:__listeners.webglcontextlost.size,restored:__listeners.webglcontextrestored.size};}''')
    cycles=[];last=before['uploads']
    for i in range(1,6):
     await page.evaluate('__ext.loseContext()');await page.wait_for_function(f'__lost==={i}&&gpuSwarm===null',timeout=30000);await page.evaluate('draw()');await page.wait_for_timeout(300)
     await page.evaluate('__ext.restoreContext()');await page.wait_for_function(f'__restored==={i}&&gpuSwarm&&!gpuSwarm.isContextLost()',timeout=60000);await page.wait_for_timeout(100)
     r=await page.evaluate('''() => {draw();return {lost:__listeners.webglcontextlost.size,restored:__listeners.webglcontextrestored.size,uploads:gpuAtlasUploads,state,visible:swarmCanvas.style.visibility,error:gpuSwarm.getError()};}''');r['uploadsThisRestore']=r['uploads']-last;last=r['uploads'];cycles.append(r);print('restore',i,r,flush=True)
    assert not errors,errors
    return {'before':before,'cycles':cycles,'errors':errors}
   finally:await b.close()
async def run(a,reference):
 out={}
 if reference:out['reference']=await observe(reference)
 out['working']=await observe(ROOT)
 if a.expect_fixed:
  assert all(c['lost']==1 and c['restored']==1 and c['uploadsThisRestore']==1 and c['error']==0 and c['visible']=='visible' for c in out['working']['cycles']),out
  if reference:assert out['reference']['cycles'][-1]['restored']>1 and out['reference']['cycles'][-1]['uploadsThisRestore']>1,out
 return out
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--ref');p.add_argument('--expect-fixed',action='store_true');p.add_argument('--json',required=True);a=p.parse_args()
 with tempfile.TemporaryDirectory(prefix='nmb-context-') as tmp:
  if a.ref:subprocess.run(['git','worktree','add','-q','--detach',tmp,a.ref],check=True)
  try:r=asyncio.run(run(a,Path(tmp) if a.ref else None))
  finally:
   if a.ref:subprocess.run(['git','worktree','remove','--force',tmp],check=True)
 Path(a.json).write_text(json.dumps(r,indent=2)+'\n',encoding='utf-8');print('CONTEXT LIFECYCLE COMPLETE')
