"""Readback call-site audit and sampled allocations during the canonical benchmark."""
import argparse,json,pathlib,sys
ROOT=pathlib.Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'tools'))
from equiv_scenarios import Server,BROWSER_ARGS
from playwright.sync_api import sync_playwright
HOOKS='''(() => {
 const report=window.__readbacks={stage:'load',counts:{},sites:[]};
 for(const [proto,key] of [[CanvasRenderingContext2D.prototype,'getImageData'],[HTMLCanvasElement.prototype,'toDataURL'],[WebGLRenderingContext.prototype,'readPixels'],[WebGL2RenderingContext.prototype,'readPixels']]){
  const original=proto[key];proto[key]=function(...args){const id=report.stage+'/'+key;report.counts[id]=(report.counts[id]||0)+1;if(report.sites.length<32&&!report.sites.some(s=>s.id===id))report.sites.push({id,stack:new Error().stack});return original.apply(this,args);};
 }
})()'''
def allocations(profile):
 totals={}
 def visit(n):
  f=n['callFrame'];key=f['url']+':'+str(f['lineNumber']+1)+' '+(f['functionName'] or '(anonymous)');totals[key]=totals.get(key,0)+n.get('selfSize',0)
  for child in n.get('children',[]):visit(child)
 visit(profile['head']);return sorted(((k,v) for k,v in totals.items() if v),key=lambda p:-p[1])[:30]
p=argparse.ArgumentParser();p.add_argument('--scenario',default='bmr-4000');p.add_argument('--json',required=True);p.add_argument('--cpu',action='store_true');a=p.parse_args()
with Server(ROOT) as url,sync_playwright() as pw:
 browser=pw.chromium.launch(args=BROWSER_ARGS);page=browser.new_page(viewport={'width':1280,'height':720});errors=[];warnings=[]
 page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda m:warnings.append(m.text) if 'ReadPixels' in m.text else None)
 page.add_init_script(HOOKS);page.goto(url+'/index.html#bench='+a.scenario,timeout=120000)
 page.evaluate("async()=>{await NMBLoad.after(['probes','terrain','terrain-detail']);__readbacks.stage='warm';}")
 page.wait_for_function("document.getElementById('bench-panel')?.textContent.includes('measuring')",timeout=120000)
 page.evaluate("__readbacks.stage='measurement'");cdp=page.context.new_cdp_session(page)
 if a.cpu:cdp.send('Profiler.enable');cdp.send('Profiler.start')
 cdp.send('HeapProfiler.startSampling',{'samplingInterval':32768,'includeObjectsCollectedByMajorGC':True,'includeObjectsCollectedByMinorGC':True})
 page.wait_for_function('window.NMB_BENCH',timeout=600000,polling=1000)
 cpu=cdp.send('Profiler.stop')['profile'] if a.cpu else None
 heap=cdp.send('HeapProfiler.stopSampling')['profile'];result=page.evaluate('({bench:NMB_BENCH,readbacks:__readbacks})');result.update(errors=errors,readPixelsMessages=warnings[:16],allocationSamples=allocations(heap),note='Sampling includes collected allocations and adds overhead; not canonical timing evidence. Readback wrappers are test-only. Samples attribute stacks, not exact byte counts.')
 if cpu:
  nodes={n['id']:n for n in cpu['nodes']};parents={child:n['id'] for n in cpu['nodes'] for child in n.get('children',[])};own={};inclusive={}
  for sample,delta in zip(cpu.get('samples',[]),cpu.get('timeDeltas',[])):
   own[sample]=own.get(sample,0)+delta/1000
   while sample in nodes:
    inclusive[sample]=inclusive.get(sample,0)+delta/1000
    sample=parents.get(sample)
  def rows(cost):return sorted([{'function':nodes[i]['callFrame']['functionName'],'url':nodes[i]['callFrame']['url'],'ms':v} for i,v in cost.items()],key=lambda r:-r['ms'])
  result['cpuSelfMs']=rows(own)[:40];result['cpuResponseInclusiveMs']=[r for r in rows(inclusive) if r['function'].startswith('response') or r['function'] in ('updateResponse','updateSiegeSwarm','fireConclave')]
 browser.close()
 pathlib.Path(a.json).write_text(json.dumps(result,indent=2)+'\n');assert not errors,errors
 print(json.dumps({'readbacks':result['readbacks'],'allocations':result['allocationSamples'][:12],'messages':len(warnings)},indent=2))
