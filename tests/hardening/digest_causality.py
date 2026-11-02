"""Test-only source variants localize intentional late-run digest drift."""
import asyncio,hashlib,json,mimetypes,subprocess,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'tools'))
from equiv import INIT,SCRIPT
from equiv_scenarios import Server,BROWSER_ARGS,first_difference
from playwright.async_api import async_playwright
mimetypes.add_type('text/javascript','.mjs')
def digest(v):return hashlib.sha256(json.dumps(v,sort_keys=True).encode()).hexdigest()[:16]
async def observe(browser,url,body):
 context=await browser.new_context(viewport={'width':640,'height':360});page=await context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 try:
  if body is not None:
   async def serve(route):await route.fulfill(status=200,content_type='application/javascript',body=body)
   await page.route('**/convergence-enemies.js*',serve)
  await page.add_init_script(INIT);await page.goto(url+'/index.html',timeout=120000);await page.wait_for_function("typeof start==='function'&&document.readyState==='complete'&&relicReady&&siegeArtReady",timeout=120000);await page.wait_for_timeout(500)
  phases=await page.evaluate(SCRIPT);assert not errors,errors;return {'digest':digest(phases),'phases':phases,'errors':errors}
 finally:await context.close()
async def main():
 current=(ROOT/'convergence-enemies.js').read_text(encoding='utf-8');legacy=subprocess.check_output(['git','show','f2f52e0:convergence-enemies.js'],cwd=ROOT).decode('utf-8')
 prime=current.replace('syncProbeRegistration(primeUnits,e,prime,CONVERGENCE.primeLimit);','if(prime&&primeUnits.length<CONVERGENCE.primeLimit)primeUnits.push(e);').replace('syncProbeRegistration(primeUnits,e,false,CONVERGENCE.primeLimit);','const pi=primeUnits.indexOf(e);if(pi>=0)primeUnits.splice(pi,1);')
 shield=current.replace('syncProbeRegistration(shieldEnemies,e,e.reflector,192);','if(e.reflector&&!shieldEnemies.includes(e)&&shieldEnemies.length<192)shieldEnemies.push(e);').replace('syncProbeRegistration(shieldEnemies,e,false,192);','const si=shieldEnemies.indexOf(e);if(si>=0)shieldEnemies.splice(si,1);')
 out={}
 with Server(ROOT) as url:
  async with async_playwright() as pw:
   b=await pw.chromium.launch(args=BROWSER_ARGS)
   try:
    for name,body in [('current',None),('current-repeat',None),('legacy-roles',legacy),('legacy-prime-only',prime),('legacy-shield-only',shield)]:
     out[name]=await observe(b,url,body);print(name,out[name]['digest'],flush=True)
   finally:await b.close()
 assert out['current']==out['current-repeat'],'new basic run unstable'
 assert out['legacy-roles']['digest']=='57434db69b158a82','role localization did not restore old digest'
 summary={'note':'Only served convergence-enemies.js is varied in fresh contexts; working tree never mutated. All variants use the exact tools/equiv.py seed/script. Legacy role file is f2f52e0.','variants':out,'primeRestorationSufficient':out['legacy-prime-only']['digest']==out['legacy-roles']['digest'],'shieldRestorationSufficient':out['legacy-shield-only']['digest']==out['legacy-roles']['digest'],'firstDifference':first_difference(out['legacy-roles']['phases'],out['current']['phases'])}
 Path(sys.argv[1]).write_text(json.dumps(summary,indent=2)+'\n',encoding='utf-8');print('DIGEST CAUSALITY PASS')
if __name__=='__main__':asyncio.run(main())
