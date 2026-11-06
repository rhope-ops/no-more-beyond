"""Bounded high-intelligence workload, measured as CPU time, not device FPS."""
import argparse,json,mimetypes,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'tools'))
from smoke import serve
from equiv import INIT
from playwright.sync_api import sync_playwright
mimetypes.add_type('text/javascript','.mjs')
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--enemies',type=int,choices=[1500,4000],default=4000)
parser.add_argument('--json',type=Path)
options=parser.parse_args()
srv=serve()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(args=['--mute-audio','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  page=b.new_page(viewport={'width':1280,'height':720});page.add_init_script('window.__cpuNow=performance.now.bind(performance);'+INIT)
  page.goto(f'http://127.0.0.1:{srv.server_address[1]}/index.html',timeout=120000);page.wait_for_function('typeof start==="function"');page.wait_for_timeout(500)
  page.wait_for_function("(typeof relicReady==='undefined'||relicReady)&&(typeof siegeArtReady==='undefined'||siegeArtReady)",timeout=120000)
  cdp=page.context.new_cdp_session(page)
  result=page.evaluate('''count => {sound=false;meta.skills={namActivation:1};start();drop=0;need=Infinity;p.inv=1e9;SWARM_LIMIT=count;for(const k of RING_WEAPONS)acquireWeapon(k);p.loadoutChosen=true;
   for(let i=0;i<count;i++){const e=makeEnemy(),a=i*2.399,r=80+Math.sqrt(i/count)*700;configureProbe(e,i<20?6:i<52?7:i<116?4:i<180?2:i%2,i<180);Object.assign(e,{x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r,emerge:0,hp:100000,maxHp:100000});e.response.attackAt=0;markGridDirty(e);}rebuildEnemyGrid();
   RESPONSE.score=4.5;RESPONSE.tier=6;RESPONSE.intelligence=1;artilleryClock=0;for(let i=0;i<4;i++){spawnNam({x:p.x+(i-2)*70,y:p.y},false);namCores.at(-1).stage='vortex';}liveVortices=4;rebuildRingCores();for(let i=0;i<300;i++)fireRingRifle();}''',options.enemies)
  page.evaluate('() => {for(const e of enemies)responseInitEnemy(e);}')
  cdp.send('HeapProfiler.startSampling',{'samplingInterval':32768})
  result=page.evaluate('''() => {const timings=[],drawTimings=[];let peakTelegraphs=0,peakCells=0,peakCores=0,peakLinks=0;
   for(let i=0;i<240;i++){__equivAdvance(1000/60);p.inv=1e9;need=Infinity;dps=expectedDps()*30;kills+=6;const before=__cpuNow();update(1/60);timings.push(__cpuNow()-before);if(i%4===0){const drawStart=__cpuNow();draw();drawTimings.push(__cpuNow()-drawStart);}peakTelegraphs=Math.max(peakTelegraphs,responseTelegraphs.length);peakCells=Math.max(peakCells,artilleryShells.length);peakCores=Math.max(peakCores,namCores.length);peakLinks=Math.max(peakLinks,responseBrains.reduce((n,b)=>n+b.response.links,0));}
   timings.sort((a,b)=>a-b);drawTimings.sort((a,b)=>a-b);const invalid=enemies.some(e=>!Number.isFinite(e.x)||!Number.isFinite(e.y)||e.captured);return {enemies:enemies.length,medianSimMs:timings[120],p95SimMs:timings[228],p95DrawMs:drawTimings[Math.floor(drawTimings.length*.95)],heapBytes:performance.memory?.usedJSHeapSize??null,links:peakLinks,telegraphs:peakTelegraphs,artilleryCells:peakCells,cores:peakCores,invalid,limits:{telegraphs:GAME.response.elite.limit,cells:GAME.enemyCombat.artillery.cellLimit,cores:SIEGE.coreLimit}};
  }''')
  profile=cdp.send('HeapProfiler.stopSampling')['profile'];totals={}
  def visit(node):
   name=node['callFrame']['functionName'] or '(anonymous)';totals[name]=totals.get(name,0)+node.get('selfSize',0)
   for child in node.get('children',[]):visit(child)
  visit(profile['head']);result['sampledAllocationBytes']=sorted(totals.items(),key=lambda pair:-pair[1])[:12];page.screenshot(path=str(ROOT/'docs/audit/combat-response/busy-combat.png'))
  result['massDeathCleanup']=page.evaluate('''() => {
   const before=enemies.length;p.nvn=NVN.capacity;hives.clear();rocks=[];nextKillEruption=Infinity;
   for(const e of enemies)damageEnemy(e,1e12,'clr',p.x,p.y);
   for(let i=0;i<20;i++){__equivAdvance(1000/60);update(1/60);}
   const remaining=enemies.length,pickups=nvnLoot.length;nvnUpdate(GAME.nevenite.lifetime+1);
   return {before,remaining,pickups,limit:NVN.limit,afterExpiry:nvnLoot.length,recycled:nvnPool.length};
  }''')
  b.close()
 result['harness']=f'Allocation sampling excludes initial spawn setup. Deterministic 240-step CPU workload, {options.enemies} enemies, 300 initial rifle casts, high intelligence, elite telegraphs and enhanced NAM fields; not device FPS.'
 print(json.dumps(result,indent=2))
 if options.json:options.json.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8')
 assert result['massDeathCleanup']['remaining']==0 and result['massDeathCleanup']['pickups']<=result['massDeathCleanup']['limit'] and result['massDeathCleanup']['afterExpiry']==0,result
 assert result['links']>0 and result['telegraphs']>0 and result['artilleryCells']>0 and result['cores']>0 and not result['invalid'] and result['enemies']<=options.enemies and result['telegraphs']<=result['limits']['telegraphs'] and result['artilleryCells']<=result['limits']['cells'] and result['cores']<=result['limits']['cores']
 print('RESPONSE STRESS PASS')
finally:srv.shutdown()
