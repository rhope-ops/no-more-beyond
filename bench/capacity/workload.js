/* Benchmark only. Loaded before the game inside capacity.html's isolated iframe.
   No saved progression writes persist beyond this browser context. */
(() => {
 const nativeRAF=requestAnimationFrame.bind(window);let hudFrame=null;window.requestAnimationFrame=cb=>{if(String(cb).includes('drawRing(st'))hudFrame=cb;return 0;};
 let seed=20261031;Math.random=()=>{seed=(seed+0x6d2b79f5)|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
 const C=window.CAPACITY_CONFIG||{},counts=(C.counts||'0,250,500,1000,2000,4000,8000,16000,32000').split(',').map(Number),multipliers=(C.multipliers||'1,2').split(',').map(Number),rows=[];
 const warm=Number(C.warm||3),seconds=Number(C.seconds||8),target=Number(C.target||60),frame=()=>new Promise(nativeRAF);
 const q=(a,p)=>{const s=a.slice().sort((a,b)=>a-b);return s[Math.min(s.length-1,Math.floor(s.length*p))]||0;};
 const progress=t=>parent.postMessage({progress:t},'*');
 async function ready(){while(!(typeof relicReady!=='undefined'&&relicReady&&typeof siegeArtReady!=='undefined'&&siegeArtReady))await new Promise(r=>setTimeout(r,100));}
 function maxBuild(){
  // These changes are confined to the benchmark's iframe/localStorage context.
  for(const node of SKILLS)meta.skills[node.id]=node.max;
  meta.settings.sound=false;meta.settings.musicVolume=0;meta.settings.effectsVolume=0;sound=false;start();if(!p)throw Error('Game did not start');drop=0;need=Infinity;runClock=600;
  for(const k of RING_WEAPONS)acquireWeapon(k);p.loadoutChosen=true;
  let applied=0;const tier=RARITIES.filter(t=>t.power>0).reduce((a,b)=>a.power>b.power?a:b);
  for(const card of RING_CARDS.filter(c=>c.weapon&&c.family))for(let i=0;i<GAME.paths.ranks;i++)if(takeOffer({...card,tier}))applied++;
  for(let pass=0;pass<8;pass++)for(const card of RING_CARDS.filter(c=>c.weaponLegend||c.mythic||c.automation))if(takeOffer({...card,tier}))applied++;
  p.inv=1e100;p.hp=p.max;p.nvn=1e100;
  RESPONSE.frozen=true;RESPONSE.intelligence=1;RESPONSE.tier=6;RESPONSE.average=1;
  return {applied,permanentNodes:SKILLS.length,paths:JSON.parse(JSON.stringify(p.pathRanks)),legends:{...p.legendRanks},mythics:{...p.mythics},automation:{...p.automation},rarity:tier.name};
 }
 // Save defaults so each population uses the same doubled budgets, never compounds.
 let defaults,extraDefaults;
 function doubleWork(mult){
  const sets=[SIEGE,GAME.abilities.block,GAME.abilities.drone,GAME.abilities.sweep,GAME.abilities.nab,GAME.abilities.slice.shadows,GAME.abilities.block.fragments];
  defaults||=sets.map(o=>Object.fromEntries(Object.entries(o).filter(([k,v])=>typeof v==='number'&&/limit|maxVolley|coresPerSide|castLimit/i.test(k))));
  extraDefaults||={paths:GAME.legends.refraction.mythicPaths,repeats:GAME.abilities.path.mythicRepeats,slc:GAME.paths.milestones.SLC.generation.echoes.slice(),swp:GAME.paths.milestones.SWP.generation.recasts.slice()};
  GAME.legends.refraction.mythicPaths=extraDefaults.paths*mult;GAME.abilities.path.mythicRepeats=extraDefaults.repeats*mult;GAME.paths.milestones.SLC.generation.echoes=extraDefaults.slc.map(v=>v*mult);GAME.paths.milestones.SWP.generation.recasts=extraDefaults.swp.slice();
  sets.forEach((o,i)=>{for(const [k,v]of Object.entries(defaults[i]))o[k]=v*mult;});
  for(const key of ['count','namCasts','drnCount','clrAftershocks','slcShadows','swpAutoLinks'])if(Number.isFinite(p[key]))p[key]*=mult;
 }
 function stats(){return Object.fromEntries(['count','namCasts','drnCount','clrAftershocks','slcShadows','swpCasts','rate','dashCooldown','sweepCooldown','nabCooldown','drnCooldown','pathCooldown'].map(k=>[k,p[k]]));}
 function population(n){
  SWARM_LIMIT=n;swarmGovernor.ceiling=n;
  // Factory bypass is only its global count gate; entities retain normal AI/art.
  for(let i=0;i<n;i++){const e=makeEnemy();if(!e)throw Error('Factory stopped at '+i);const a=i*2.399963,r=60+Math.sqrt((i+.5)/Math.max(1,n))*520;
   configureProbe(e,i%40===0?6:i%20===0?7:i%13===0?2:i%11===0?4:i%2,i%25===0);
   Object.assign(e,{x:Math.cos(a)*r,y:Math.sin(a)*r,hp:1e12,maxHp:1e12,emerge:0});e.capacityHP=e.hp;Object.defineProperty(e,'hp',{configurable:true,enumerable:true,get(){return this.capacityHP;},set(value){if(value<=0){healthFloorEvents++;this.capacityHP=1;}else this.capacityHP=value;}});responseInitEnemy(e);markGridDirty(e);}
  rebuildEnemyGrid();
 }
 const castCounts={};let timers,healthFloorEvents=0;
 function trigger(k,interval,fn,dt){timers[k]-=dt;if(timers[k]<=0){const ok=fn();const fired=ok!==false&&ok!==0;if(fired)castCounts[k]=(castCounts[k]||0)+1;timers[k]+=fired?Math.max(1/60,interval):1/60;}}
 function step(mult,paint=true){
  const begin=performance.now();
  for(const e of enemies){if(e.hp<=0)throw Error("Enemy died during capacity test");e.hp=e.maxHp;}
  const dt=1/60;p.inv=1e100;p.hp=p.max;p.nvn=1e100;need=Infinity;state='play';drop=0;
  lastQualityChange=performance.now();qualityScale=1;swarmGovernor.cosmeticsTried=true;mouse.down=false;clrHolding=false;
  const a=time*.8;aim=a;mouse.x=W/2+Math.cos(a)*180;mouse.y=H/2+Math.sin(a)*100;
  trigger('BMR',Math.max(.018,p.rate),()=>{fireRingRifle();return true;},dt);
  trigger('SLC',1/60,()=>{const x=p.x,y=p.y;designReturn=null;const ok=releaseSlice();p.x=x;p.y=y;return ok;},dt);
  trigger('SWP',p.sweepCooldown,()=>{laserEnergy=swpCapacity();drag={x:p.x-200,y:p.y};return convergenceSweepVolley(true);},dt);
  trigger('NAM',p.nabCooldown,()=>castConvergenceNAM(true),dt);
  trigger('DRN',p.drnCooldown,()=>deployDrone(),dt);if(mult===2)trigger('EXTRA_SNIPER',Math.max(.35,p.drnCooldown*.18*p.designSniperCycle),()=>convergenceHunter(),dt);
  trigger('CLR',p.pathCooldown+clrChargeTime(),()=>fireCLR(1),dt);
  // Normal automation, sniper/echo/repeat jobs run inside update. OVR is omitted
  // from the capacity sweep: slowing enemy clocks would understate busy AI cost.
  update(dt);p.x=p.y=0;cameraZoom=Number(C.zoom||.55);sceneDirty=true;const middle=performance.now();if(paint){draw();if(hudFrame)hudFrame(performance.now());}return {sim:middle-begin,draw:performance.now()-middle};
 }
 addEventListener('load',async()=>{try{
  await ready();if(C.raw!=='0')prepareRenderTiles=()=>{renderTileSize=8;renderTileW=renderTileH=0;perf.drawn=perf.culled=0;};const info={version:GAME.version,viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,hardwareConcurrency:navigator.hardwareConcurrency,renderer:'',targetFPS:target,densityCulling:C.raw==='0',warmSeconds:warm,measureSeconds:seconds,notes:['60 Hz fixed-step accumulator with a 50 ms catch-up cap, production 90 Hz presentation gate, HUD included; all manual weapons overlap deliberately; SLC camera position restored.','All implemented weapon paths at highest current rarity, all weapon legends/mythics/automation and permanent nodes.','Doubled mode doubles count stats and selected effect budgets, not enemy AI or canvas draw calls. Existing singleton effects still replace one another.','Enemies start at 1e12 HP and replenish each simulation tick, preserving floating-point damage detection for on-hit effects. A positive health floor prevents all deaths; floor event counts identify overflow hits that may suppress subsequent same-tick health-change effects. No kill/pickup churn. Fixed high intelligence. OVR excluded to avoid understating AI cost.','Density culling disabled by default to measure actual submitted sprites; raw=0 restores it. Enemy count is total live population; on-screen count is recorded separately.']};
  const gl=document.createElement('canvas').getContext('webgl2');if(gl){const ext=gl.getExtension('WEBGL_debug_renderer_info');info.renderer=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);}
  for(const mult of multipliers){let misses=0;for(const n of counts){seed=20261031;const build=maxBuild();doubleWork(mult);healthFloorEvents=0;population(n);build.effectiveStats=stats();timers=Object.fromEntries(['BMR','SLC','SWP','NAM','DRN','CLR','EXTRA_SNIPER'].map(k=>[k,0]));for(const k in castCounts)delete castCounts[k];
    for(let warmTick=0;warmTick<240;warmTick++){step(mult,false);if(warmTick%30===0)await new Promise(r=>setTimeout(r,0));}
    const cpu=[],sim=[],drawing=[],frames=[],visibleCounts=[],drawnCounts=[],culledCounts=[];let begun=performance.now(),last=await frame(),accumulator=0,measured=0,peakShots=0,peakJobs=0,peakCores=0;
    while(performance.now()-begun<(warm+seconds)*1000){const now=await frame();if(now-last<1000/90-.5)continue;const elapsed=(now-begun)/1000,before=performance.now();accumulator=Math.min(.05,accumulator+(now-last)/1000);let simCost=0;while(accumulator>=1/60){const costs=step(mult,false);simCost+=costs.sim;accumulator-=1/60;}const drawStart=performance.now();draw();if(hudFrame)hudFrame(now);const costs={sim:simCost,draw:performance.now()-drawStart};const cost=performance.now()-before;
     peakShots=Math.max(peakShots,bullets.length+hostile.length+designSnipers.length+designReflections.length);peakJobs=Math.max(peakJobs,castJobs.length);peakCores=Math.max(peakCores,namCores.length);
     if(elapsed>warm){drawnCounts.push(perf.drawn);culledCounts.push(perf.culled);cpu.push(cost);sim.push(costs.sim);drawing.push(costs.draw);frames.push(now-last);visibleCounts.push(enemies.reduce((sum,e)=>sum+Number(visible(e.x,e.y,e.r)),0));measured++;}last=now;
     progress('MAX-UPGRADE CAPACITY · '+mult+'× EFFECT COUNTS\n'+n+' ENEMIES · '+elapsed.toFixed(1)+'s\n'+rows.map(r=>r.multiplier+'× / '+r.enemies+' enemies: p95 '+r.p95FrameMs.toFixed(1)+' ms; CPU '+r.p95CpuMs.toFixed(1)+' ms').join('\n'));
    }
    const row={multiplier:mult,healthFloorEvents,enemies:n,actual:enemies.length,onScreen:Math.round(visibleCounts.reduce((a,b)=>a+b,0)/Math.max(1,measured)),spritesDrawn:Math.round(drawnCounts.reduce((a,b)=>a+b,0)/Math.max(1,measured)),spritesCulled:Math.round(culledCounts.reduce((a,b)=>a+b,0)/Math.max(1,measured)),samples:measured,avgFPS:1000/(frames.reduce((a,b)=>a+b,0)/Math.max(1,measured)),p95FrameMs:q(frames,.95),p99FrameMs:q(frames,.99),p95CpuMs:q(cpu,.95),p95SimMs:q(sim,.95),p95DrawMs:q(drawing,.95),peakShots,peakJobs,peakCores,casts:{...castCounts},build};rows.push(row);
    parent.postMessage({partial:{info,rows}},'*');if((C.cpu==='1'?row.p95CpuMs:row.p95FrameMs)>1000/target*1.15)misses++;else misses=0;if(misses>=2&&C.all!=='1')break;
   }}parent.postMessage({result:{info,rows}},'*');
 }catch(e){parent.postMessage({result:{error:String(e),stack:e.stack,rows}},'*');}});
})();
