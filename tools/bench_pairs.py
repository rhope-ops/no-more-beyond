"""Canonical benchmarks, alternating reference/current, exactly one browser job.

python3 tools/bench_pairs.py --ref main --jobs 1 --json docs/audit/pairs.json
python3 tools/bench_pairs.py --ref REF --nodes all --scenarios bmr-4000 swp-4000 --json out.json   (REF's bench must accept --nodes)
Headless sim/draw CPU comparisons only; not device FPS. Every sample is retained.
"""
import argparse,hashlib,json,pathlib,statistics,subprocess,sys,tarfile,tempfile
ROOT=pathlib.Path(__file__).resolve().parents[1]
if len(sys.argv)>1 and sys.argv[1]=='--once':
    # Identical startup adapter for old/new trees; measured warm-up/window unchanged.
    import http.server,runpy
    from playwright.sync_api import Page
    http.server.ThreadingHTTPServer.request_queue_size=64
    original=Page.goto
    def goto(self,*args,**kwargs):
        kwargs.setdefault('timeout',120000)
        return original(self,*args,**kwargs)
    Page.goto=goto
    sys.argv=['tools/bench.py']+sys.argv[2:]
    runpy.run_path('tools/bench.py',run_name='__main__')
    sys.exit(0)
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--ref',required=True);p.add_argument('--scenarios',nargs='+',default=['bmr-4000','mixed-4000']);p.add_argument('--jobs',type=int,choices=[1],default=1);p.add_argument('--json',required=True);p.add_argument('--nodes',choices=['all'],help='Pass --nodes to both trees (every permanent node owned)')
a=p.parse_args()
def fingerprint():
    return hashlib.sha256(b''.join(f.name.encode()+f.read_bytes() for f in sorted([*ROOT.glob('*.js'),*ROOT.glob('*.mjs'),ROOT/'index.html']))).hexdigest()
fixed=fingerprint();runs=[]
with tempfile.TemporaryDirectory(prefix='nmb-perf-pairs-') as tmp:
    base=pathlib.Path(tmp)/'base';base.mkdir();archive=pathlib.Path(tmp)/'base.tar'
    with archive.open('wb') as out:subprocess.run(['git','archive',a.ref],cwd=ROOT,stdout=out,check=True)
    with tarfile.open(archive) as tf:tf.extractall(base,filter='data')
    for scenario in a.scenarios:
        for pair in range(1,4):
            for label,tree in [('base',base),('current',ROOT)]:
                tag=f'perf-{pathlib.Path(tmp).name}-{scenario}-{pair}-{label}'
                subprocess.run([sys.executable,str(pathlib.Path(__file__).resolve()),'--once',scenario,'--label',tag,*(['--nodes',a.nodes] if a.nodes else [])],cwd=tree,check=True)
                files=list((tree/'bench/results').glob(tag+'-v*.json'));assert len(files)==1,files
                data=json.loads(files[0].read_text());assert not data['meta']['pageErrors'],data
                assert len(data['results'])==1 and data['results'][0]['id']==scenario,data
                r=data['results'][0];assert r['simMs']>0 and r['drawMs']>0 and r['probes']==4000 and r['quality']==100 and r['renderer']=='WebGL2',r
                runs.append({'scenario':scenario,'pair':pair,'tree':label,'meta':data['meta'],'result':r,'attempts':data.get('attempts',data['results'])})
                pathlib.Path(a.json).write_text(json.dumps({'complete':False,'reference':a.ref,'sourceFingerprint':fixed,'jobs':a.jobs,'runs':runs},indent=2)+'\n')
                files[0].unlink();print(scenario,pair,label,r['simMs'],r['drawMs'],flush=True)
                assert fingerprint()==fixed,'Runtime sources changed during measurements'
summary={}
for scenario in a.scenarios:
    summary[scenario]={tree:{k:statistics.mean(r['result'][k] for r in runs if r['scenario']==scenario and r['tree']==tree) for k in ('simMs','drawMs')} for tree in ('base','current')}
    for k in ('simMs','drawMs'):summary[scenario][k+'ChangePercent']=(summary[scenario]['current'][k]/summary[scenario]['base'][k]-1)*100
out={'complete':True,'reference':a.ref,'nodes':a.nodes,'sourceFingerprint':fixed,'jobs':a.jobs,'startupAdapter':{'queue':64,'navigationTimeoutMs':120000},'runs':runs,'means':summary}
pathlib.Path(a.json).write_text(json.dumps(out,indent=2)+'\n');print(json.dumps(summary),flush=True)
