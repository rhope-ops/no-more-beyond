"""Canonical benchmarks, alternating reference/current, exactly one browser job.

python3 tools/bench_pairs.py --ref main --jobs 1 --json docs/audit/pairs.json
python3 tools/bench_pairs.py --ref REF --nodes all --scenarios bmr-4000 swp-4000 --json out.json   (REF's bench must accept --nodes)
python3 tools/bench_pairs.py --report-only pairs.json --json valid-summary.json
Only fully valid matched pairs contribute to means; no valid pair yields null timings.
Headless sim/draw CPU comparisons only; not device FPS. Every sample is retained.
"""
import argparse,hashlib,json,pathlib,statistics,subprocess,sys,tarfile,tempfile
ROOT=pathlib.Path(__file__).resolve().parents[1]

def summarize_runs(runs, scenarios):
    """Compare only pairs with valid reference AND current observations."""
    summary = {}
    for scenario in scenarios:
        rows = [r for r in runs if r['scenario'] == scenario]
        pairs = sorted({r['pair'] for r in rows})
        valid, excluded = [], []
        for pair in pairs:
            group = [r for r in rows if r['pair'] == pair]
            if len(group) == 2 and {r['tree'] for r in group} == {'base', 'current'} and all(r['result'].get('valid', False) for r in group):
                valid.extend(group)
            else:
                excluded.append({'pair': pair, 'statuses': {r['tree']: r['result'].get('status', 'validity unavailable') for r in group}})
        entry = {'attemptedPairs': len(pairs), 'fullyValidPairs': len(valid) // 2, 'excludedPairs': excluded,
                 'base': None, 'current': None, 'simMsChangePercent': None, 'drawMsChangePercent': None}
        if valid:
            for tree in ('base', 'current'):
                entry[tree] = {k: statistics.mean(r['result'][k] for r in valid if r['tree'] == tree) for k in ('simMs', 'drawMs')}
            for key in ('simMs', 'drawMs'):
                entry[key + 'ChangePercent'] = (entry['current'][key] / entry['base'][key] - 1) * 100
        summary[scenario] = entry
    return summary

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
p.add_argument('--ref');p.add_argument('--report-only',type=pathlib.Path,help='Recompute valid matched-pair summaries from a completed report; no browser');p.add_argument('--scenarios',nargs='+',default=['bmr-4000','mixed-4000']);p.add_argument('--jobs',type=int,choices=[1],default=1);p.add_argument('--json',required=True);p.add_argument('--nodes',choices=['all'],help='Pass --nodes to both trees (every permanent node owned)')
a=p.parse_args()
if a.report_only:
    report=json.loads(a.report_only.read_text())
    if not report.get('complete'):p.error('--report-only requires a completed report')
    report['means']=summarize_runs(report['runs'],sorted({r['scenario'] for r in report['runs']}))
    report['summaryPolicy']='fully-valid-matched-pairs'
    pathlib.Path(a.json).write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps(report['means']),flush=True)
    sys.exit(0)
if not a.ref:p.error('--ref is required unless --report-only is used')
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
summary=summarize_runs(runs,a.scenarios)
out={'complete':True,'summaryPolicy':'fully-valid-matched-pairs','reference':a.ref,'nodes':a.nodes,'sourceFingerprint':fixed,'jobs':a.jobs,'startupAdapter':{'queue':64,'navigationTimeoutMs':120000},'runs':runs,'means':summary}
pathlib.Path(a.json).write_text(json.dumps(out,indent=2)+'\n');print(json.dumps(summary),flush=True)
