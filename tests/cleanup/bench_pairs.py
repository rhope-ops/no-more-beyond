"""Paired headless measurements; run without competing browser/check/build jobs."""
import argparse, json, pathlib, subprocess, tempfile, tarfile, statistics, sys, hashlib
if len(sys.argv)>1 and sys.argv[1]=='--once':
 import http.server,runpy
 from playwright.sync_api import Page
 http.server.ThreadingHTTPServer.request_queue_size=64
 original_goto=Page.goto
 def goto(self,*args,**kwargs):
  kwargs.setdefault('timeout',120_000)
  return original_goto(self,*args,**kwargs)
 Page.goto=goto
 sys.argv=['tools/bench.py']+sys.argv[2:]
 runpy.run_path('tools/bench.py',run_name='__main__')
 sys.exit(0)
parser=argparse.ArgumentParser(description='Three alternating canonical benchmark pairs; startup adapter identical in both trees.')
parser.add_argument('--ref',required=True)
parser.add_argument('--label',default='block-0-final')
args=parser.parse_args()
root=pathlib.Path(__file__).resolve().parents[2];base_ref=args.ref
label=args.label
def fingerprint():
 return hashlib.sha256(b''.join(p.name.encode()+p.read_bytes() for p in sorted(list(root.glob('*.js'))+list(root.glob('*.mjs'))+[root/'index.html']))).hexdigest()
source_fingerprint=fingerprint()
with tempfile.TemporaryDirectory(prefix='nmb-block0-bench-') as tmp:
 base=pathlib.Path(tmp)/'base';base.mkdir()
 archive=pathlib.Path(tmp)/'base.tar'
 with archive.open('wb') as out:subprocess.run(['git','archive',base_ref],cwd=root,stdout=out,check=True)
 with tarfile.open(archive) as tf:tf.extractall(base,filter='data')
 runs=[]
 for pair in range(1,4):
  for name,tree in [('base',base),('current',root)]:
   tag=f'{label}-{pair}-{name}'
   subprocess.run([sys.executable,str(pathlib.Path(__file__).resolve()),'--once','bmr-4000','--label',tag],cwd=tree,check=True)
   files=list((tree/'bench/results').glob(tag+'-v*.json'));assert len(files)==1
   data=json.loads(files[0].read_text());assert not data['meta']['pageErrors'],data['meta']['pageErrors']
   assert len(data['results'])==1 and data['results'][0]['id']=='bmr-4000'
   r=data['results'][0];assert r['simMs']>0 and r['drawMs']>0
   assert r['probes']==4000 and r['quality']==100 and r['renderer']=='WebGL2',r
   runs.append({'pair':pair,'tree':name,'simMs':r['simMs'],'drawMs':r['drawMs'],'meta':data['meta'],'result':r})
   if tree==root:files[0].unlink()
   print(name,pair,r['simMs'],r['drawMs'],flush=True)
 assert fingerprint()==source_fingerprint, 'Runtime sources changed during measurement'
 result={'base':base_ref,'target':label,'sourceFingerprint':source_fingerprint,'startupOverrides':{'requestQueue':64,'navigationTimeoutMs':120000},'runs':runs,'means':{}}
 for name in ('base','current'):
  result['means'][name]={k:statistics.mean(r[k] for r in runs if r['tree']==name) for k in ('simMs','drawMs')}
 for k in ('simMs','drawMs'):result['means'][k+'ChangePercent']=(result['means']['current'][k]/result['means']['base'][k]-1)*100
 target=root/'docs/audit'/f'{label}-bench.json';target.write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result['means']),flush=True)
