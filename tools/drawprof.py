#!/usr/bin/env python3
"""Where does a bench frame go? Per-function draw cost, sim/draw totals, population mix and terrain bake state.

  python3 tools/drawprof.py bmr-4000 mixed-4000                 # this checkout, 1706x842 @1x
  python3 tools/drawprof.py mixed-4000 --view 2560x1263@1.5      # the Administrator's window size
  python3 tools/drawprof.py bmr-4000 --root ../other-tree        # compare another checkout (e.g. a PR worktree)
  python3 tools/drawprof.py mixed-4000 --canonical --allocations --readbacks --cpu --json report.json
  python3 tools/drawprof.py arsenal-4000 --cpu                   # add a CDP sampling profile (top self-time functions)

The optional --canonical mode samples CPU/allocations and traces readbacks over the whole canonical measured window; its overhead means these timings are diagnostic, not acceptance evidence.

Wraps every global draw* function for --seconds after the bench's own warm-up (nested calls overlap, so totals exceed
drawMs), then restores them. Headless uses CPU raster: it shows CPU and fill cost but hides GPU cost; only the Administrator's
Shift+B / Shift+P count for player FPS. Use it for code-change comparisons and to find hot draw functions.
"""
import argparse, asyncio, collections, json, socket, subprocess, sys, time
from pathlib import Path
from playwright.async_api import async_playwright
sys.path.insert(0, str(Path(__file__).resolve().parent))
from equiv_scenarios import BROWSER_ARGS  # same software-GPU flags as bench/smoke; without them canvas falls back to CPU raster (~10x ground cost)

ROOT = Path(__file__).resolve().parents[1]
READBACK_HOOKS = "(() => {\n const report=window.__readbacks={stage:'load',counts:{},sites:[]};\n for(const [proto,key] of [[CanvasRenderingContext2D.prototype,'getImageData'],[HTMLCanvasElement.prototype,'toDataURL'],[WebGLRenderingContext.prototype,'readPixels'],[WebGL2RenderingContext.prototype,'readPixels']]){\n  const original=proto[key];proto[key]=function(...args){const id=report.stage+'/'+key;report.counts[id]=(report.counts[id]||0)+1;if(report.sites.length<32&&!report.sites.some(s=>s.id===id))report.sites.push({id,stack:new Error().stack});return original.apply(this,args);};\n }\n})()"

def allocation_sites(profile):
 totals={}
 def visit(n):
  f=n['callFrame'];key=f['url']+':'+str(f['lineNumber']+1)+' '+(f['functionName'] or '(anonymous)');totals[key]=totals.get(key,0)+n.get('selfSize',0)
  for child in n.get('children',[]):visit(child)
 visit(profile['head']);return sorted(((k,v) for k,v in totals.items() if v),key=lambda p:-p[1])[:30]


PROBE = """(sec)=>new Promise(res=>{const names=Object.getOwnPropertyNames(window).filter(n=>/^draw[A-Z]/.test(n)&&typeof window[n]==='function'),t={},o={};
 for(const n of names){const f=window[n];o[n]=f;t[n]=0;window[n]=function(){const s=performance.now();try{return f.apply(this,arguments)}finally{t[n]+=performance.now()-s}}}
 const f0=perf.frames,b0=typeof TERRAIN!=='undefined'?TERRAIN.stats():null;
 setTimeout(()=>{for(const k in o)window[k]=o[k];const n=Math.max(1,perf.frames-f0);
  res({frames:n,simMs:+perf.simMs.toFixed(2),drawMs:+perf.drawMs.toFixed(2),enemies:enemies.length,
   types:enemies.reduce((m,e)=>(m[e.type]=(m[e.type]||0)+1,m),{}),elites:enemies.filter(e=>e.elite).length,
   links:enemies.reduce((s,e)=>s+((e.response&&e.response.links)||0),0),externalNVN:enemies.filter(e=>e.response&&e.response.externalMax>0).length,
   terrainBefore:b0,terrainAfter:typeof TERRAIN!=='undefined'?TERRAIN.stats():null,
   draw:Object.fromEntries(Object.entries(t).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]).slice(0,16).map(([k,v])=>[k,+(v/n).toFixed(2)]))})},sec*1000)})"""


def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0))
        return s.getsockname()[1]


async def run(root, scenario, view, wait, seconds, cpu, canonical=False, allocations=False, readbacks=False):
    w, rest = view.split('x')
    h, dpr = (rest.split('@') + ['1'])[:2]
    port = free_port()
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(port), '-d', str(root)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(.8)
    try:
        async with async_playwright() as pw:
            b = await pw.chromium.launch(args=BROWSER_ARGS)
            pg = await b.new_page(viewport={'width': int(w), 'height': int(h)}, device_scale_factor=float(dpr))
            errors = []
            pg.on('pageerror', lambda e: errors.append(str(e)))
            messages=[]
            pg.on('console',lambda m:messages.append(m.text) if 'ReadPixels' in m.text and len(messages)<16 else None)
            if readbacks:await pg.add_init_script(READBACK_HOOKS)
            await pg.goto(f'http://127.0.0.1:{port}/index.html#bench={scenario}',timeout=120000 if canonical else 30000)
            if canonical:
                # Same whole canonical measurement window as the original allocation/readback audit.
                await pg.evaluate("async()=>{await NMBLoad.after(['probes','terrain','terrain-detail']);if(window.__readbacks)__readbacks.stage='warm';}")
                await pg.wait_for_function("document.getElementById('bench-panel')?.textContent.includes('measuring')",timeout=120000)
                if readbacks:await pg.evaluate("__readbacks.stage='measurement'")
                session=await pg.context.new_cdp_session(pg)
                if cpu:await session.send('Profiler.enable');await session.send('Profiler.start')
                if allocations:await session.send('HeapProfiler.startSampling',{'samplingInterval':32768,'includeObjectsCollectedByMajorGC':True,'includeObjectsCollectedByMinorGC':True})
                await pg.wait_for_function('window.NMB_BENCH',timeout=600000,polling=1000)
                profile=(await session.send('Profiler.stop'))['profile'] if cpu else None
                heap=(await session.send('HeapProfiler.stopSampling'))['profile'] if allocations else None
                out=await pg.evaluate('({bench:NMB_BENCH,readbacks:window.__readbacks||null})')
                out.update(errors=errors,readPixelsMessages=messages,note='Canonical-window diagnostics add sampling/API-hook overhead; not canonical timing acceptance. Readback hooks are test-only; sampled bytes include collected objects and are approximate. No temporary draw wrappers in this mode.')
                if heap:out['allocationSamples']=allocation_sites(heap)
                if profile:
                    nodes={n['id']:n for n in profile['nodes']};parents={child:n['id'] for n in profile['nodes'] for child in n.get('children',[])};own={};inclusive={}
                    for sample,delta in zip(profile.get('samples',[]),profile.get('timeDeltas',[])):
                        own[sample]=own.get(sample,0)+delta/1000
                        while sample in nodes:
                            inclusive[sample]=inclusive.get(sample,0)+delta/1000;sample=parents.get(sample)
                    def rows(cost):return sorted([{'function':nodes[i]['callFrame']['functionName'],'url':nodes[i]['callFrame']['url'],'ms':v} for i,v in cost.items()],key=lambda r:-r['ms'])
                    out['cpuSelfMs']=rows(own)[:40];out['cpuResponseInclusiveMs']=[r for r in rows(inclusive) if r['function'].startswith('response') or r['function'] in ('updateResponse','updateSiegeSwarm','fireConclave')]
                await b.close()
                return out
            await pg.wait_for_timeout(wait * 1000)
            cdp = None
            if cpu:
                cdp = await pg.context.new_cdp_session(pg)
                await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', {'interval': 200}); await cdp.send('Profiler.start')
            out = await pg.evaluate(PROBE, seconds)
            if cdp:
                prof = (await cdp.send('Profiler.stop'))['profile']
                nodes = {n['id']: n for n in prof['nodes']}
                counts = collections.Counter(prof['samples'])
                self_t = collections.Counter()
                for nid, c in counts.items():
                    cf = nodes[nid]['callFrame']
                    self_t[f"{cf['functionName'] or '(anon)'} {cf['url'].split('/')[-1].split('?')[0]}:{cf['lineNumber']}"] += c
                total = sum(counts.values()) or 1
                out['cpuSelfPct'] = {k: round(100 * v / total, 1) for k, v in self_t.most_common(15)}
            out['errors'] = errors[:3]
            await b.close()
            return out
    finally:
        srv.terminate()


def main():
    a = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    a.add_argument('scenarios', nargs='+')
    a.add_argument('--root', default=str(ROOT), help='checkout to serve (default: this repo)')
    a.add_argument('--view', default='1706x842@1', help='WxH@dpr (the Administrator: 2560x1263@1.5)')
    a.add_argument('--wait', type=float, default=8, help='seconds before measuring (bench warm-up included)')
    a.add_argument('--seconds', type=float, default=8, help='measurement window')
    a.add_argument('--cpu', action='store_true', help='also record a CDP sampling profile')
    a.add_argument('--json', help='write all results to this file')
    a.add_argument('--canonical',action='store_true',help='Profile the complete canonical measurement window, without draw wrappers')
    a.add_argument('--allocations',action='store_true',help='Canonical mode: sample allocated/collected heap stacks')
    a.add_argument('--readbacks',action='store_true',help='Canonical mode: trace canvas/WebGL pixel readbacks by load/warm/measurement stage')
    o = a.parse_args()
    if (o.allocations or o.readbacks) and not o.canonical:a.error('--allocations/--readbacks require --canonical')
    results = {}
    for s in o.scenarios:
        r = asyncio.run(run(Path(o.root), s, o.view, o.wait, o.seconds, o.cpu, o.canonical, o.allocations, o.readbacks))
        results[s] = r
        if o.canonical:
            row=r['bench']['results'][0];print(s,'canonical diagnostics',json.dumps({k:row.get(k) for k in ('simMs','drawMs','gpuMs')}),'readbacks',r['readbacks']['counts'] if r['readbacks'] else None,'errors',r['errors']);continue
        tb, ta = r['terrainBefore'] or {}, r['terrainAfter'] or {}
        print(f"\n== {s}  ({r['frames']} frames)  sim {r['simMs']} ms  draw {r['drawMs']} ms  enemies {r['enemies']}  elites {r['elites']}  links {r['links']}  extNVN {r['externalNVN']}")
        print(f"   terrain chunks {tb.get('chunks')} -> {ta.get('chunks')}, bakes during window {(ta.get('bakes') or 0) - (tb.get('bakes') or 0)}  types {r['types']}")
        for k, v in r['draw'].items():
            print(f'   {v:7.2f} ms  {k}')
        for k, v in (r.get('cpuSelfPct') or {}).items():
            print(f'   {v:5.1f}% self  {k}')
        if r['errors']:
            print('   page errors:', r['errors'])
    if o.json:
        Path(o.json).write_text(json.dumps(results, indent=1))


if __name__ == '__main__':
    main()
