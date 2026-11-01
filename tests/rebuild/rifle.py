"""Alternating exact built-in bmr-4000 samples; CPU comparison only."""
import asyncio,json,mimetypes,subprocess,sys,tempfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'tools'))
from equiv_scenarios import Server,BROWSER_ARGS
from playwright.async_api import async_playwright
mimetypes.add_type('text/javascript','.mjs')
async def run(reference):
 from contextlib import ExitStack
 out=[]
 with ExitStack() as stack:
  urls={label:stack.enter_context(Server(root)) for label,root in [('reference',reference),('working',ROOT)]}
  async with async_playwright() as pw:
   b=await pw.chromium.launch(args=BROWSER_ARGS)
   try:
    for label in ['reference','working','working','reference']:
     context=await b.new_context(viewport={'width':1280,'height':720});page=await context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
     await page.goto(urls[label]+'/index.html#bench=bmr-4000',timeout=120000);await page.wait_for_function('window.NMB_BENCH',timeout=600000,polling=1000)
     result=await page.evaluate('window.NMB_BENCH');assert not errors,errors;out.append({'tree':label,'result':result,'errors':errors});r=result['results'][0];print(label,'sim',r['simMs'],'draw',r['drawMs'],flush=True);await context.close()
   finally:await b.close()
 return out
if __name__=='__main__':
 ref=sys.argv[sys.argv.index('--ref')+1];out=sys.argv[sys.argv.index('--json')+1]
 with tempfile.TemporaryDirectory(prefix='nmb-rifle-pair-') as tmp:
  subprocess.run(['git','worktree','add','-q','--detach',tmp,ref],check=True)
  try:r=asyncio.run(run(Path(tmp)))
  finally:subprocess.run(['git','worktree','remove','--force',tmp],check=True)
 Path(out).write_text(json.dumps({'reference':ref,'note':'Exact built-in bmr-4000, one reused muted headless browser, fresh contexts in reference/working/working/reference order. Only simMs and drawMs compare CPU work, never displayed FPS.','samples':r},indent=2)+'\n',encoding='utf-8')
