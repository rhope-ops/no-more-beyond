"""Scripted full-run diagnostics. No invulnerability, resource refill, or human-playability claim."""
import json,mimetypes,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'tools'))
from smoke import serve
from equiv import INIT
from playwright.sync_api import sync_playwright
mimetypes.add_type('text/javascript','.mjs')
srv=serve()
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(args=['--mute-audio','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  results=[]
  for build,ranks in [('weak',0),('typical',3),('strong',9)]:
   page=browser.new_page(viewport={'width':1280,'height':720});page.add_init_script('window.__cpuNow=performance.now.bind(performance);'+INIT)
   page.goto(f'http://127.0.0.1:{srv.server_address[1]}/index.html');page.wait_for_function("() => {try{return typeof sound==='boolean' && typeof state==='string'}catch{return false}}")
   page.wait_for_function("(typeof relicReady==='undefined'||relicReady)&&(typeof siegeArtReady==='undefined'||siegeArtReady)",timeout=120000)
   result=page.evaluate('''ranks=>{sound=false;start();drop=0;p.loadoutChosen=true;for(const k of RING_WEAPONS)acquireWeapon(k);
    for(const c of RING_CARDS.filter(c=>c.weapon&&c.family))for(let i=0;i<ranks;i++)takeOffer({...c,tier:RARITIES[0]});
    RESPONSE.seconds=900;RESPONSE.integral=900*(ranks===0?.1:ranks===3?.5:.9);runClock=900;updateRound(0);designFinalBoss.emerge=0;const samples=[],sim=[],drawing=[];let spent=0,income=0,damage=0,lastNVN=p.nvn,lastHP=p.hp,peak=0,peakTier=0;
    for(let i=0;i<2100&&state!=='end';i++){
     __equivAdvance(100);sound=false;
     if(state==='upgrade'){const b=currentOfferButtons[0];if(b)b.click();else break;}
     if(state==='finale'){updateFinale(.1);continue;}if(state!=='play')break;
     let target=null,best=Infinity;for(const e of enemies){const d=(e.x-p.x)**2+(e.y-p.y)**2;if(e.hp>0&&d<best){best=d;target=e;}}
     if(target){const s=screenPoint(target.x,target.y);mouse.x=s.x;mouse.y=s.y;}
     mouse.down=true;keys.KeyD=Math.cos(i*.015)>0;keys.KeyA=!keys.KeyD;keys.KeyS=Math.sin(i*.015)>0;keys.KeyW=!keys.KeyS;
     if(i%30===0){deployDrone(true);castConvergenceNAM(true);}
     const before=__cpuNow();update(.1);sim.push(__cpuNow()-before);
     income+=Math.max(0,p.nvn-lastNVN);spent+=Math.max(0,lastNVN-p.nvn);damage+=Math.max(0,lastHP-p.hp);lastNVN=p.nvn;lastHP=p.hp;
     peak=Math.max(peak,enemies.length);peakTier=Math.max(peakTier,RESPONSE.tier);
     if(i%100===0){const before=__cpuNow();draw();drawing.push(__cpuNow()-before);}
     if(i%600===0)samples.push({clock:runClock,hp:p.hp,level,kills,enemies:enemies.length,nvn:p.nvn,tier:RESPONSE.tier,average:RESPONSE.integral/Math.max(1,RESPONSE.seconds)});
    }
    sim.sort((a,b)=>a-b);drawing.sort((a,b)=>a-b);return {state,win:meta.runs.at(-1)?.win??null,clock:runClock,hp:p.hp,level,kills,peak,peakTier,incomeNetSamples:income,expenditureNetSamples:spent,damage,samples,boss:designFinalBoss?{hp:designFinalBoss.hp,average:RESPONSE.average}:null,p95SimMs:sim[Math.floor(sim.length*.95)],p95DrawMs:drawing[Math.floor(drawing.length*.95)]};}''',ranks)
   result['build']=build;results.append(result);print(build,json.dumps(result),flush=True);page.close()
  browser.close()
 Path(sys.argv[1]).write_text(json.dumps({'note':'Staged boss diagnostic: forced encounter at 900s with declared average .1/.5/.9; all weapons granted, initial path ranks 0/3/9, earned drafts first offer, 0.1s steps. Net NVN samples undercount simultaneous income/spend. Natural deaths terminate runs. CPU not real-device FPS.','runs':results},indent=2)+'\n')
finally:srv.shutdown()
