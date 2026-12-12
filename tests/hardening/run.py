"""Isolated lifecycle contracts, repeat stability and exact pre/post behavior traces."""
import argparse,asyncio,json,mimetypes,re,subprocess,sys,tempfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'tools'))
from equiv_scenarios import Server,BROWSER_ARGS,evaluate,INIT,FROZEN_DATE,digest
mimetypes.add_type('text/javascript','.mjs')
PAGES=('index.html','v2.html')
def page_of(text):
 m=re.match(r'\s*//\s*page:\s*(\S+)',text);page=m.group(1) if m else 'index.html'
 assert page in PAGES,'page header must be one of '+', '.join(PAGES)+': '+page
 return page
async def evaluate_v2(b,url,script):
 # v2.html (src/main.js) has no global start(); it is ready when window.__nmb exists. Same frozen date and fresh context.
 ctx=await b.new_context(viewport={'width':640,'height':360});errors=[]
 try:
  pg=await ctx.new_page();pg.on('pageerror',lambda e:errors.append(str(e)))
  await pg.add_init_script(INIT+';\n'+FROZEN_DATE+';')
  await pg.goto(url+'/v2.html',wait_until='load',timeout=120000)
  await pg.wait_for_function("typeof window.__nmb!=='undefined'",timeout=120000)
  await pg.wait_for_timeout(500);phases=await pg.evaluate(script);await pg.wait_for_timeout(20)
  return {'phases':phases,'errors':errors,'digest':digest(phases)}
 except Exception as e:return {'phases':[],'errors':errors+[str(e)],'digest':None}
 finally:await ctx.close()
async def observe(root,script,expected_error=None,page='index.html'):
 from playwright.async_api import async_playwright  # here, so check.py --test imports page_of without Playwright
 with Server(root) as url:
  async with async_playwright() as pw:
   b=await pw.chromium.launch(args=BROWSER_ARGS)
   try:r=await (evaluate_v2 if page=='v2.html' else evaluate)(b,url,script)
   finally:await b.close()
 if expected_error:assert any(expected_error in e for e in r['errors']),r
 else:assert not r['errors'],r['errors']
 if isinstance(r['phases'],dict) and all(isinstance(x,dict) and 'pass' in x for x in r['phases'].values()):assert all(x.get('pass',False) for x in r['phases'].values()),r['phases']
 return r
async def run(a,reference):
 common=(ROOT/'tests/scenarios/common.js').read_text(encoding='utf-8')
 fixture=(ROOT/'tests/hardening/projectile_fixture.js').read_text(encoding='utf-8')
 body=(ROOT/a.dir/a.scenario).read_text(encoding='utf-8');page=page_of(body)
 script='() => {'+common+'\n'+fixture+'\n'+body+'\n}'
 result={}
 for name,root in [('reference',reference),('working',ROOT)]:
  if root is None:continue
  expected=a.reference_error if name=='reference' else None
  first=await observe(root,script,expected,page);repeat=await observe(root,script,expected,page) if a.repeat else first
  assert first==repeat,name+' unstable';result[name]=first;print(name,first['digest'],'STABLE' if a.repeat else 'PASS',flush=True)
 if reference is not None and not a.reference_error:assert result['reference']==result['working'],'behavior trace differs'
 return result
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--scenario',required=True);p.add_argument('--dir',default='tests/hardening',help='scenario folder: tests/hardening (default) or tests/acceptance');p.add_argument('--ref');p.add_argument('--repeat',action='store_true');p.add_argument('--reference-error');p.add_argument('--json',required=True);a=p.parse_args()
 with tempfile.TemporaryDirectory(prefix='nmb-isolated-') as tmp:
  if a.ref:subprocess.run(['git','worktree','add','-q','--detach',tmp,a.ref],check=True)
  try:r=asyncio.run(run(a,Path(tmp) if a.ref else None))
  finally:
   if a.ref:subprocess.run(['git','worktree','remove','--force',tmp],check=True)
 Path(a.json).write_text(json.dumps(r,indent=2)+'\n',encoding='utf-8');print('HARDENING PASS')
