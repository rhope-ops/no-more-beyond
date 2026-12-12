"""Isolated lifecycle contracts, repeat stability and exact pre/post behavior traces."""
import argparse,asyncio,json,mimetypes,subprocess,sys,tempfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'tools'))
from equiv_scenarios import Server,BROWSER_ARGS,evaluate
from playwright.async_api import async_playwright
mimetypes.add_type('text/javascript','.mjs')
async def observe(root,script,expected_error=None):
 with Server(root) as url:
  async with async_playwright() as pw:
   b=await pw.chromium.launch(args=BROWSER_ARGS)
   try:r=await evaluate(b,url,script)
   finally:await b.close()
 if expected_error:assert any(expected_error in e for e in r['errors']),r
 else:assert not r['errors'],r['errors']
 if isinstance(r['phases'],dict) and all(isinstance(x,dict) and 'pass' in x for x in r['phases'].values()):assert all(x.get('pass',False) for x in r['phases'].values()),r['phases']
 return r
async def run(a,reference):
 common=(ROOT/'tests/scenarios/common.js').read_text(encoding='utf-8')
 fixture=(ROOT/'tests/hardening/projectile_fixture.js').read_text(encoding='utf-8')
 script='() => {'+common+'\n'+fixture+'\n'+(ROOT/a.dir/a.scenario).read_text(encoding='utf-8')+'\n}'
 result={}
 for name,root in [('reference',reference),('working',ROOT)]:
  if root is None:continue
  expected=a.reference_error if name=='reference' else None
  first=await observe(root,script,expected);repeat=await observe(root,script,expected) if a.repeat else first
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
