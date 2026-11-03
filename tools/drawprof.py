#!/usr/bin/env python3
"""Where does a bench frame go? Per-function draw cost, sim/draw totals, population mix and terrain bake state.

  python3 tools/drawprof.py bmr-4000 mixed-4000                 # this checkout, 1706x842 @1x
  python3 tools/drawprof.py mixed-4000 --view 2560x1263@1.5      # Tyler's window size
  python3 tools/drawprof.py bmr-4000 --root ../other-tree        # compare another checkout (e.g. a PR worktree)
  python3 tools/drawprof.py arsenal-4000 --cpu                   # add a CDP sampling profile (top self-time functions)

Wraps every global draw* function for --seconds after the bench's own warm-up (nested calls overlap, so totals exceed
drawMs), then restores them. Headless uses CPU raster: it shows CPU and fill cost but hides GPU cost; only Tyler's
Shift+B / Shift+P count for player FPS. Use it for code-change comparisons and to find hot draw functions.
"""
import argparse, asyncio, collections, json, socket, subprocess, sys, time
from pathlib import Path
from playwright.async_api import async_playwright
sys.path.insert(0, str(Path(__file__).resolve().parent))
from equiv_scenarios import BROWSER_ARGS  # same software-GPU flags as bench/smoke; without them canvas falls back to CPU raster (~10x ground cost)

ROOT = Path(__file__).resolve().parents[1]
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


async def run(root, scenario, view, wait, seconds, cpu):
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
            await pg.goto(f'http://127.0.0.1:{port}/index.html#bench={scenario}')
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
    a.add_argument('--view', default='1706x842@1', help='WxH@dpr (Tyler: 2560x1263@1.5)')
    a.add_argument('--wait', type=float, default=8, help='seconds before measuring (bench warm-up included)')
    a.add_argument('--seconds', type=float, default=8, help='measurement window')
    a.add_argument('--cpu', action='store_true', help='also record a CDP sampling profile')
    a.add_argument('--json', help='write all results to this file')
    o = a.parse_args()
    results = {}
    for s in o.scenarios:
        r = asyncio.run(run(Path(o.root), s, o.view, o.wait, o.seconds, o.cpu))
        results[s] = r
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
