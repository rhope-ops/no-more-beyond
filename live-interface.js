/* Production bindings for the approved HUD and the separate world/player clocks. */
const liveOVR={capacity:GAME.abilities.overdrive.capacity,elapsed:0,recharge:0,active:false,ready:true,breakAge:10,clock:0,speed:1,ticking:false,x:0,y:0,dx:0,dy:0};
function liveWorldSpeed(){if(chronoActive())return .001;if(!liveOVR.active)return 1;const x=Math.min(1,liveOVR.elapsed/liveOVR.capacity)**8;return .01+.99*(1-(1-x)**2);}
function livePlayerDt(dt){return liveOVR.active&&!chronoActive()?dt/Math.max(.001,liveOVR.speed):dt;}
function liveCooldownDt(dt){return liveOVR.active?dt/Math.max(.001,liveOVR.speed):dt;}
function liveActivateOVR(){if(!p||state!=='play'||drop>0||developerPaused||!liveOVR.ready||!nvnCan('OVR'))return false;if(!nvnPay('OVR'))return false;liveOVR.active=true;liveOVR.ready=false;liveOVR.elapsed=liveOVR.recharge=0;sceneDirty=true;return true;}
const liveBulletTravel={dt:0,x:0,y:0};
function liveBulletStep(b,dt){
 const result=liveBulletTravel;result.dt=dt;result.x=result.y=0;
 if(!b.liveOvr||!liveOVR.active||b.liveExited)return result;
 const dx=b.x-p.x,dy=b.y-p.y,scale=liveHUDScale(),r=306*scale/Math.max(.01,cameraZoom);
 if(Math.hypot(.866*(dx-dy),.5*(dx+dy))>=r){b.liveExited=true;return result;}
 result.dt=livePlayerDt(dt);if(!chronoActive()){result.x=p.x-liveOVR.x;result.y=p.y-liveOVR.y;}return result;
}
function liveHUDScale(){return Math.min(.66,(W-30)/1040,(H-150)/730);}
function liveSnapshot(){
 if(!p)return null;const o=liveOVR,charge=o.active?Math.max(0,1-o.elapsed/o.capacity):o.ready?1:Math.min(1,o.recharge/(o.capacity*3)),speed=liveWorldSpeed();
 return{visible:['play','upgrade','paused','pause','finale'].includes(state),x:W/2,y:H/2,scale:liveHUDScale(),opacity:.53+.47*Math.max(0,Math.min(1,(2.35-cameraZoom)/1.93)),clock:o.clock,nvn:100*(p.nvn||0)/NVN.capacity,hp:Math.max(0,p.hp),max:p.max,shield:p.shellHP||0,level,xp:Math.min(1,xp/Math.max(1,need)),slcSeconds:p.dashCooldown,slcCharges:p.sliceCharges||0,slcMax:Math.min(2,p.sliceMaxCharges||1),slcCooldown:p.sliceRecharge||0,costs:NVN.costs,capacity:NVN.capacity,
 ovr:{capacity:o.capacity,ready:o.ready,charge,barOpacity:o.ready?1:.09+.91*charge**.72,readout:o.ready?'RDY':(o.active?o.capacity-o.elapsed:o.capacity*charge).toFixed(2),speed,strength:1-speed}};
}
function liveDrawResource(){
 if(!p||!['play','upgrade','paused','pause','finale'].includes(state))return;
 ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#b99cf2';ctx.beginPath();let budget=160;
 for(const g of nvnLoot){if(!budget)break;const q=ringProject(g.x,g.y);if(q.x<-8||q.x>W+8||q.y<-8||q.y>H+8)continue;budget--;const z=Math.max(.7,cameraZoom);ctx.moveTo(q.x,q.y-3*z);ctx.lineTo(q.x+2*z,q.y);ctx.lineTo(q.x,q.y+3*z);ctx.lineTo(q.x-2*z,q.y);ctx.closePath();}ctx.fill();
 const o=liveOVR,strength=1-liveWorldSpeed(),radius=306*liveHUDScale();
 if(globalThis.NMBOpticsDraw?.({strength,radius,x:W/2,y:H/2,width:W,visible:state==='play',decorative:!signalQuiet&&meta.settings.flourishes!==false,active:o.active,elapsed:o.elapsed,breakAge:o.breakAge,clock:o.clock},[floorCanvas,swarmCanvas,canvas])){ctx.restore();return;}
 if(strength>.001){for(let i=0;i<3;i++){ctx.globalAlpha=strength*(i===1?.3:.17);ctx.strokeStyle=['#e6a6fa','#c5eeff','#80baf5'][i];ctx.lineWidth=i===1?1.5:3;ctx.beginPath();ctx.arc(W/2+(i-1)*3*strength,H/2,radius+(i-1)*2,0,Math.PI*2);ctx.stroke();}}
 if(o.breakAge<.85){const t=o.breakAge/.85;ctx.globalAlpha=(1-t)**1.5*.65;ctx.strokeStyle='#c0e8ff';ctx.lineWidth=2+8*(1-t);ctx.beginPath();ctx.arc(W/2,H/2,radius*(1+t*.9),0,Math.PI*2);ctx.stroke();ctx.lineWidth=1;for(let i=0;i<24;i++){const a=i*Math.PI/12,r=radius*(1+t*.9);ctx.beginPath();ctx.moveTo(W/2+Math.cos(a)*r,H/2+Math.sin(a)*r);ctx.lineTo(W/2+Math.cos(a)*(r+12+30*t),H/2+Math.sin(a)*(r+12+30*t));ctx.stroke();}}
 ctx.restore();
}
function installLiveInterface(){
 NVN.costs={SLC:30,CLR:50,NAM:75,OVR:100};
 const begin=start;start=function(){begin();Object.assign(liveOVR,{capacity:2,elapsed:0,recharge:0,active:false,ready:true,breakAge:10,clock:0,speed:1,ticking:false});};$('start').onclick=start;$('again').onclick=start;
 timeScale=()=>liveOVR.ticking?liveOVR.speed:liveWorldSpeed();
 const emit=emitRingBullets;emitRingBullets=function(...args){const n=bullets.length;emit(...args);for(let i=n;i<bullets.length;i++){bullets[i].liveOvr=liveOVR.active;bullets[i].liveExited=false;}};
 const tick=update;update=function(dt){
  if(!p||state!=='play'||drop>0)return tick(dt);
  const o=liveOVR;o.speed=liveWorldSpeed();const real=dt/Math.max(.001,o.speed);o.ticking=true;o.x=p.x;o.y=p.y;
  try{tick(dt);}finally{o.ticking=false;}
  o.clock+=real;o.breakAge+=real;
  if(o.active){o.elapsed=Math.min(o.capacity,o.elapsed+real*(chronoActive()?.001:1));if(o.elapsed>=o.capacity-1e-8){o.active=false;o.recharge=0;o.breakAge=0;}}
  else if(!o.ready){o.recharge=Math.min(o.capacity*3,o.recharge+real);if(o.recharge>=o.capacity*3-1e-8)o.ready=true;}
  if(o.lastAim&&!chronoActive()&&!o.active)o.breakAge=0;o.lastAim=chronoActive();
 };
 fidelityDrawHud=liveDrawResource;nvnDraw=liveDrawResource;
 globalThis.NMBHUDSnapshot=liveSnapshot;
 if(typeof addEventListener==='function')addEventListener('keydown',e=>{if(e.code==='KeyO'&&!e.repeat&&!e.target?.closest?.('input,select,textarea')){if(liveActivateOVR())e.preventDefault?.();}});
 if(typeof document.querySelectorAll==='function'){
  const host=$('cards');let scale=()=>{const s=Math.max(.2,Math.min(1,(innerWidth-90-48)/1800,(innerHeight-240)/680));host.style.setProperty('--card-scale',s);};scale();addEventListener('resize',scale);
 }

 if(typeof location!=='undefined'&&location.hostname==='terminal.local'&&location.hash==='#qa'){
  const qa=document.createElement('nav');qa.style.cssText='position:fixed;right:10px;top:40px;z-index:110;display:flex;gap:6px';
  for(const label of ['FIVE CARDS','OVR FIELD']){const b=document.createElement('button');b.textContent=label;b.onclick=()=>{if(developerPaused)toggleDeveloperPause();start();drop=0;openingDraftPending=false;need=Infinity;p.inv=1e6;for(const k of RING_WEAPONS)acquireWeapon(k);p.loadoutChosen=true;runClock=550;
   if(label==='FIVE CARDS'){state='upgrade';p.cardChoices=5;currentOffers=['BLK_force','shortDivision','postcognition','sunshard','eventHorizon'].map((id,i)=>({...designCard(id),tier:RARITIES[[0,4,5,5,4][i]]}));renderOffers();$('up').classList.remove('hidden');}
   else{rocks=[];rockGrid.clear();hives.clear();p.nvn=100;liveActivateOVR();liveOVR.elapsed=.25;liveOVR.clock=.25;cameraZoom=cameraTarget=1;draw();toggleDeveloperPause();}
   sceneDirty=true;};qa.append(b);}document.body.append(qa);
 }
 GAME.uiVersion=41;
 GAME.presentation.hud='Approved native radial instruments / OVR';
}
