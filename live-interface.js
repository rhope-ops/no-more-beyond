/* Production bindings for the approved HUD and the separate world/player clocks. */
const liveOVR={capacity:GAME.abilities.overdrive.capacity,elapsed:0,recharge:0,active:false,ready:true,breakAge:10,clock:0,speed:1,ticking:false,x:0,y:0,dx:0,dy:0};
// World speed: Chrono while aiming (GAME.shared.chrono.scale, 0.5%); during OVR it ramps from minWorldSpeed back to 1 over the charge.
function liveWorldSpeed(){if(chronoActive())return GAME.shared.chrono.scale;if(!liveOVR.active)return 1;const O=GAME.abilities.overdrive,x=Math.min(1,liveOVR.elapsed/liveOVR.capacity)**O.rampExponent;return O.minWorldSpeed+(1-O.minWorldSpeed)*(1-(1-x)**2);}
function livePlayerDt(dt){return liveOVR.active&&!chronoActive()?dt/Math.max(.001,liveOVR.speed):dt;}
function liveCooldownDt(dt){return liveOVR.active?dt/Math.max(.001,liveOVR.speed):dt;}
function liveActivateOVR(){if(!p||!p.ovrOwned||state!=='play'||drop>0||developerPaused||!liveOVR.ready||!nvnCan('OVR'))return false;if(!nvnPay('OVR'))return false;sfx('ovrOn');liveOVR.active=true;liveOVR.ready=false;liveOVR.elapsed=liveOVR.recharge=0;sceneDirty=true;return true;}
const liveBulletTravel={dt:0,x:0,y:0};

// The OVR bubble: one radius drives the visual and the slowing. Everything outside it runs on the dilated world clock;
// enemies, shots and timers inside it keep real time like the player. Screen-space, centred just above the player's feet.
function neonUI(){return Math.max(.42,Math.min(1,W/1100));}
function liveBubbleRadiusPx(){return NMBHUD.ringRadiusPx()*GAME.hud.bubbleRatio;}
function liveBubbleLiftPx(){return 0;} // centred on the HUD ring (art-style §9a)
function liveBubbleContains(dx,dy){const z=cameraZoom,sx=(dx-dy)*.866*z,sy=(dx+dy)*.5*z+liveBubbleLiftPx(),R=liveBubbleRadiusPx();return sx*sx+sy*sy<R*R;}
// dt multiplier that restores real time for something inside the bubble during OVR (1 outside, or when OVR is off)
function liveBubbleBoost(dx,dy){return liveOVR.active&&!chronoActive()&&liveBubbleContains(dx,dy)?1/Math.max(.001,liveOVR.speed):1;}
function liveHUDScale(){return Math.min(.66,(W-30)/1040,(H-150)/730);}
function liveSnapshot(){
 if(!p)return null;const o=liveOVR,charge=o.active?Math.max(0,1-o.elapsed/o.capacity):o.ready?1:Math.min(1,o.recharge/(o.capacity*GAME.abilities.overdrive.rechargeRatio)),speed=liveWorldSpeed();
 return{visible:['play','upgrade','paused','pause','finale'].includes(state),x:W/2,y:H/2,scale:liveHUDScale(),opacity:.53+.47*Math.max(0,Math.min(1,(2.35-cameraZoom)/1.93)),clock:o.clock,nvn:100*(p.nvn||0)/NVN.capacity,hp:Math.max(0,p.hp),max:p.max,shield:p.shellHP||0,level,xp:Math.min(1,xp/Math.max(1,need)),slcSeconds:p.dashCooldown,slcCharges:p.sliceCharges||0,slcMax:Math.min(2,p.sliceMaxCharges||1),slcCooldown:p.sliceRecharge||0,costs:nvnCosts(),capacity:NVN.capacity,
 ovr:{capacity:o.capacity,ready:o.ready,charge,barOpacity:o.ready?1:.09+.91*charge**.72,readout:o.ready?'RDY':(o.active?o.capacity-o.elapsed:o.capacity*charge).toFixed(2),speed,strength:1-speed}};
}
function liveDrawResource(){
 if(!p||!['play','upgrade','paused','pause','finale'].includes(state))return;
 ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#b99cf2';ctx.beginPath();let budget=160;
 for(const g of nvnLoot){if(!budget)break;const q=ringProject(g.x,g.y);if(q.x<-8||q.x>W+8||q.y<-8||q.y>H+8)continue;budget--;const z=Math.max(.7,cameraZoom);ctx.moveTo(q.x,q.y-3*z);ctx.lineTo(q.x+2*z,q.y);ctx.lineTo(q.x,q.y+3*z);ctx.lineTo(q.x-2*z,q.y);ctx.closePath();}ctx.fill();
 const o=liveOVR,strength=o.active?1-liveWorldSpeed():0,radius=liveBubbleRadiusPx(),by=H/2-liveBubbleLiftPx();
 if(globalThis.NMBOpticsDraw?.({strength:o.active?Math.max(.002,strength):0,radius,x:W/2,y:by,width:W,height:H,visible:state==='play',decorative:!signalQuiet&&meta.settings.flourishes!==false,engage:o.active?o.elapsed:-1,breakAge:o.breakAge,clock:o.clock},[floorCanvas,swarmCanvas,canvas])){ctx.restore();return;}
 if(strength>.001){for(let i=0;i<3;i++){ctx.globalAlpha=strength*(i===1?.3:.17);ctx.strokeStyle=['#e6a6fa','#c5eeff','#80baf5'][i];ctx.lineWidth=i===1?1.5:3;ctx.beginPath();ctx.arc(W/2+(i-1)*3*strength,by,radius+(i-1)*2,0,Math.PI*2);ctx.stroke();}}
 if(o.breakAge<.85){const t=o.breakAge/.85;ctx.globalAlpha=(1-t)**1.5*.65;ctx.strokeStyle='#c0e8ff';ctx.lineWidth=2+8*(1-t);ctx.beginPath();ctx.arc(W/2,by,radius*(1+t*.9),0,Math.PI*2);ctx.stroke();ctx.lineWidth=1;for(let i=0;i<24;i++){const a=i*Math.PI/12,r=radius*(1+t*.9);ctx.beginPath();ctx.moveTo(W/2+Math.cos(a)*r,by+Math.sin(a)*r);ctx.lineTo(W/2+Math.cos(a)*(r+12+30*t),by+Math.sin(a)*(r+12+30*t));ctx.stroke();}}
 ctx.restore();
}
function installLiveInterface(){
 
 $('start').onclick=start;$('again').onclick=start;
 
 
 
 fidelityDrawHud=liveDrawResource;nvnDraw=liveDrawResource;
 globalThis.NMBHUDSnapshot=liveSnapshot;NMBHUD.install();
 if(typeof addEventListener==='function')addEventListener('keydown',e=>{if(e.code==='KeyO'&&!e.repeat&&!e.target?.closest?.('input,select,textarea')){if(liveActivateOVR())e.preventDefault?.();}});
 if(typeof document.querySelectorAll==='function'){
  const host=$('cards');let scale=()=>{const s=Math.max(.2,Math.min(1,(innerWidth-90-48)/1800,(innerHeight-240)/680));host.style.setProperty('--card-scale',s);};scale();addEventListener('resize',scale);
 }

 
 GAME.uiVersion=41;
 GAME.presentation.hud='Approved native radial instruments / OVR';
}

/* start() steps from this module (formerly a wrapper layer); called in order by start(). */
function startAfterLiveInterface(){resetResponse();Object.assign(liveOVR,{capacity:2,elapsed:0,recharge:0,active:false,ready:true,breakAge:10,clock:0,speed:1,ticking:false});}

function chronoActive(){return !!(dashAim||nabAim||laser||clrHolding||pathAim);}

// Chrono presentation (design §3 Chrono, GAME.fx.chrono): while aiming, the world layers (floor + swarm canvases) cool and desaturate via a CSS
// filter, a soft vignette closes in and a slowed clock ring ticks around the player at world speed. HUD and effects on the main canvas stay crisp.
let chronoLook=0,chronoLookAt=0,chronoFilterSet='',chronoVig=null;
// The vignette is baked once per screen size at quarter resolution (a soft gradient upscales cleanly) instead of a new full-screen gradient per frame.
function chronoVignette(F){const w=Math.max(1,Math.ceil(W/4)),h=Math.max(1,Math.ceil(H/4)),k=w+'x'+h+'|'+F.vignette;if(chronoVig&&chronoVig.k===k)return chronoVig.c;const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),q=g.createRadialGradient(w/2,h/2,Math.min(w,h)*.35,w/2,h/2,Math.max(w,h)*.75);q.addColorStop(0,'rgba(2,10,14,0)');q.addColorStop(1,NEON.rgba('#02141c',F.vignette));g.fillStyle=q;g.fillRect(0,0,w,h);chronoVig={k,c};return c}
function drawChronoOverlay(){const F=GAME.fx.chrono,now=performance.now()/1000,dt=Math.min(.1,now-(chronoLookAt||now));chronoLookAt=now;const on=!!p&&state==='play'&&chronoActive();
 chronoLook=on?Math.min(1,chronoLook+dt/F.ease):Math.max(0,chronoLook-dt/F.ease);const s=chronoLook;
 const filter=s>0?`saturate(${(1-F.desat*s).toFixed(3)}) brightness(${(1-F.cool*.5*s).toFixed(3)}) hue-rotate(${(-8*F.cool*s).toFixed(1)}deg)`:'';
 if(filter!==chronoFilterSet){chronoFilterSet=filter;floorCanvas.style.filter=filter;swarmCanvas.style.filter=filter;}
 if(s<=0)return;const P=GAME.palette,z=cameraZoom,cx=W/2+viewShakeX,cy=H/2+viewShakeY;ctx.save();
 const vg=chronoVignette(F);if(vg){const al=ctx.globalAlpha;ctx.globalAlpha=al*s;ctx.drawImage(vg,0,0,W,H);ctx.globalAlpha=al}
 const R=F.ringR*z,al=F.ringAlpha*s;ctx.translate(cx,cy);ctx.scale(1.225,.707);ctx.strokeStyle=NEON.rgba(P.sys,al*.5);ctx.lineWidth=1;ctx.beginPath();ctx.arc(0,0,R,0,Math.PI*2);ctx.stroke();
 ctx.strokeStyle=NEON.rgba(P.sys,al);ctx.beginPath();const n=F.ringTicks;for(let i=0;i<n;i++){const a=i/n*Math.PI*2-Math.PI/2,l=i%Math.max(1,Math.round(n/12))===0?6:2.5;ctx.moveTo(Math.cos(a)*R,Math.sin(a)*R);ctx.lineTo(Math.cos(a)*(R-l),Math.sin(a)*(R-l));}ctx.stroke();
 const ha=time*1.5-Math.PI/2;ctx.strokeStyle=NEON.rgba('#ffffff',al);ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.cos(ha)*(R-4),Math.sin(ha)*(R-4));ctx.stroke();ctx.restore();}
