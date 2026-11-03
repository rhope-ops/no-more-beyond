import sys, pathlib, subprocess, tempfile, json, hashlib, statistics
root=pathlib.Path(__file__).resolve().parents[2]; sys.path.insert(0,str(root/'tools'))
from equiv_scenarios import Server, BROWSER_ARGS, INIT
from playwright.sync_api import sync_playwright
setup=(root/'bench.js').read_text().split('  function setup(s) {',1)[1].split('  function hold(s) {',1)[0]
setup='function setup(s) {'+setup
prepare='''() => {
 __equivReset(); enemyId=0; sound=false; meta.settings.sound=false;
 SETUP
 setup({enemies:4000,fire:true}); SWARM_LIMIT=4000;swarmGovernor.ceiling=4000;swarmGovernor.cosmeticsTried=true;
 qualityScale=1; fps=60; updateCamera(1/60);
 const scene=enemies.map(e=>[e.type,e.x,e.y,e.r,!!e.elite]);
 window.__drawTimes={};
 for(const name of Object.getOwnPropertyNames(window).filter(n=>/^draw[A-Z]/.test(n)&&typeof window[n]==='function')){
   const original=window[name];window[name]=function(...args){const t=__nativeNow();try{return original.apply(this,args);}finally{__drawTimes[name]=(__drawTimes[name]||0)+__nativeNow()-t;}};
 }
 return {scene,probes:enemies.length,renderer:gpuSwarm&&!gpuSwarm.isContextLost()?'WebGL2':'Canvas',quality:qualityScale};
}'''.replace('SETUP',setup)
def observe(pw, tree):
 with Server(tree) as url:
  browser=pw.chromium.launch(args=BROWSER_ARGS); page=browser.new_page(viewport={'width':1280,'height':720});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  try:
   page.add_init_script('window.__nativeNow=performance.now.bind(performance);'+INIT)
   page.goto(url+'/index.html',timeout=120000)
   page.wait_for_function("typeof start==='function'&&document.readyState==='complete'&&relicReady&&siegeArtReady",timeout=120000)
   state=page.evaluate(prepare);state['sceneDigest']=hashlib.sha256(json.dumps(state.pop('scene')).encode()).hexdigest()
   for _ in range(10):page.evaluate('draw()')
   page.evaluate('__drawTimes={}')
   values=[page.evaluate('()=>{const t=__nativeNow();draw();return __nativeNow()-t;}') for _ in range(60)]
   totals=page.evaluate('__drawTimes');state.update({'drawSamplesMs':values,'meanMs':statistics.mean(values),'medianMs':statistics.median(values),'functionsMeanMs':sorted([(k,v/60) for k,v in totals.items() if v>0],key=lambda x:-x[1]),'errors':errors})
   assert state['probes']==4000 and state['renderer']=='WebGL2' and state['quality']==1 and not errors,state
   return state
  finally:browser.close()
with tempfile.TemporaryDirectory(prefix='block0-draw-') as tmp:
 subprocess.run(['git','worktree','add','-q','--detach',tmp,'f98368b'],cwd=root,check=True)
 try:
  with sync_playwright() as pw: result={name:observe(pw,tree) for name,tree in [('base',pathlib.Path(tmp)),('current',root)]}
 finally:subprocess.run(['git','worktree','remove','--force',tmp],cwd=root,check=True)
result['sameScene']=result['base']['sceneDigest']==result['current']['sceneDigest']
result['note']='Supplemental frozen 4,000-probe scene using canonical bench setup, deterministic RNG, 10 draw warm-ups and 60 direct draw calls per tree. No simulation, no real frame loop; native CPU timer, nested draw-function instrumentation. Fixed scene and profiler overhead differ from canonical moving BMR workload. Diagnostic only; does not replace or discard the three canonical pairs.'
(root/'docs/audit/block-0-draw-diagnostic.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps({k:{x:v[x] for x in ('meanMs','medianMs','functionsMeanMs','sceneDigest','errors')} for k,v in result.items() if isinstance(v,dict)},indent=2));print('sameScene',result['sameScene'])
