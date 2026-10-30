/* Shared tactical optics: hard teal vectors, quiet translucent interiors, local bloom. */
const OPTICS={edge:'#bce7e4',inner:'#54b8ce',back:'#142d38',fill:'#167a9c18',hot:'#effff7',hostile:'#e9624b',artillery:'#ff384f'};
let convergenceProbeArt=null,convergenceProbeReady=typeof Image==='undefined',bossMusicStinger=null,bossStingerActive=false;
function vectorStroke(path,width=2,color=OPTICS.edge){const z=1/cameraZoom;path();ctx.strokeStyle=OPTICS.back;ctx.lineWidth=(width+2.8)*z;ctx.stroke();ctx.strokeStyle=color;ctx.lineWidth=width*z;ctx.stroke();}
function vectorTicks(x,y,r,a=0,half=Math.PI,count=8){const z=1/cameraZoom;ctx.beginPath();for(let i=0;i<=count;i++){const q=a-half+half*2*i/count,c=Math.cos(q),s=Math.sin(q);ctx.moveTo(x+c*(r-4*z),y+s*(r-4*z));ctx.lineTo(x+c*(r+4*z),y+s*(r+4*z));}ctx.strokeStyle=OPTICS.edge;ctx.lineWidth=.9*z;ctx.stroke();}
function drawConvergenceCLRPreview(){
 if(!clrHolding||!p)return;const d=clrDirection(),a=Math.atan2(d.y,d.x),r=p.pathRange,half=clrHalfAngle(),t=Math.min(1,clrWindup/GAME.swarmTuning.clrCharge),z=1/cameraZoom;
 ctx.save();relicConePath(p.x,p.y,r,a,half);ctx.fillStyle='#0b526a0e';ctx.fill();vectorStroke(()=>relicConePath(p.x,p.y,r,a,half),1.5,'#80b7c0');
 if(t>0){relicConePath(p.x,p.y,r*t,a,half);ctx.fillStyle=OPTICS.fill;ctx.fill();vectorStroke(()=>relicConePath(p.x,p.y,r*t,a,half),2.3,OPTICS.hot);}
 vectorTicks(p.x,p.y,r,a,half,6);
 // Sparse square cut endpoints keep the sector readable without radial clutter.
 for(const side of [-1,1]){const q=a+side*half,x=p.x+Math.cos(q)*r,y=p.y+Math.sin(q)*r;ctx.strokeStyle=OPTICS.edge;ctx.lineWidth=z;ctx.strokeRect(x-3*z,y-3*z,6*z,6*z);}ctx.restore();
}
function drawConvergenceCLR(){
 if(!clrBeam)return;const b=clrBeam,t=1-b.life/b.duration,a=Math.atan2(b.uy,b.ux),r=b.range*Math.min(1,.08+t*6),z=1/cameraZoom;
 ctx.save();ctx.globalAlpha=Math.min(1,b.life*5);relicConePath(b.a.x,b.a.y,r,a,b.half);ctx.fillStyle='#127a9e22';ctx.fill();vectorStroke(()=>relicConePath(b.a.x,b.a.y,r,a,b.half),3.2,OPTICS.edge);
 ctx.beginPath();ctx.arc(b.a.x,b.a.y,r*.975,a-b.half,a+b.half);ctx.strokeStyle=OPTICS.hot;ctx.lineWidth=1.1*z;ctx.stroke();vectorTicks(b.a.x,b.a.y,r,a,b.half,6);
 // The advancing pressure front carries the energy; only three fracture traces.
 ctx.strokeStyle='#b2e6e79a';ctx.lineWidth=1.3*z;ctx.beginPath();for(let i=0;i<3;i++){const q=a+(i-1)*b.half*.58,c=Math.cos(q),s=Math.sin(q);ctx.moveTo(b.a.x+c*r*.83,b.a.y+s*r*.83);ctx.lineTo(b.a.x+c*r,b.a.y+s*r);}ctx.stroke();if(t<.17){const size=32*(1-t/.17);ctx.drawImage(relicGlow,b.a.x-size,b.a.y-size,size*2,size*2);}ctx.restore();
}

function drawConvergenceOrbital(){
 if(!sweepEchoes.length&&!swpAutoFx)return;const o=orbitalOrigin(),z=1/cameraZoom;ctx.save();
 const budget=signalQuiet?8:18,step=Math.max(1,Math.ceil(sweepEchoes.length/budget));
 for(let i=0;i<sweepEchoes.length;i+=step){const s=sweepEchoes[i],t=Math.min(1,s.t),tail=Math.max(0,t-.2),a=screenPoint(s.a.x,s.a.y),b=screenPoint(s.b.x,s.b.y),x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t,lx=a.x+(b.x-a.x)*tail,ly=a.y+(b.y-a.y)*tail,fade=Math.max(0,1-(s.t-1)/.45);
  ctx.globalAlpha=fade;ctx.fillStyle='#4cafc416';ctx.beginPath();ctx.moveTo(o.x,o.y);ctx.lineTo(lx,ly);ctx.lineTo(x,y);ctx.closePath();ctx.fill();
  siegeBeam(o.x,o.y,x,y,Math.max(2.4*z,s.width*.35),.9);line(lx,ly,x,y,OPTICS.inner,4*z);line(lx,ly,x,y,OPTICS.hot,1.3*z);
  if(s.t<1.12){const size=28*z;ctx.drawImage(relicGlow,x-size,y-size*.5,size*2,size);}
  // A stationary emitter pivots its barrel. Its origin never translates with the sweep.
  ctx.save();ctx.translate(o.x,o.y);ctx.rotate(Math.atan2(y-o.y,x-o.x));ctx.fillStyle='#314953';ctx.strokeStyle=OPTICS.edge;ctx.lineWidth=z;ctx.fillRect(-8*z,-4*z,21*z,8*z);ctx.strokeRect(-8*z,-4*z,21*z,8*z);line(13*z,0,24*z,0,OPTICS.hot,2*z);ctx.restore();
 }
 if(swpAutoFx>0){ctx.globalAlpha=Math.min(1,swpAutoFx*5);for(let i=0;i<swpAutoCount;i++){const q=screenPoint(swpAutoPoints[i*2],swpAutoPoints[i*2+1]);siegeBeam(o.x,o.y,q.x,q.y,2.2*z);}}
 ctx.restore();
}
function drawConvergenceDrone(){
 if(!p||droneLife<=0)return;const center=screenPoint(p.x,p.y),r=wallRadius(),rings=p.drnMythic?3:1,z=1/cameraZoom,fade=Math.min(1,droneLife*4);
 ctx.save();ctx.globalAlpha=fade;
 for(let j=0;j<rings;j++){const radius=r*(1+j*.32),path=()=>{ctx.beginPath();ctx.ellipse(center.x,center.y,radius*1.225,radius*.707,0,0,Math.PI*2);};path();ctx.strokeStyle='#63b3c72c';ctx.lineWidth=9*z;ctx.stroke();vectorStroke(path,2.3);ctx.strokeStyle=OPTICS.hot;ctx.lineWidth=.8*z;ctx.stroke();}
 const count=Math.min(24,p.drnCount||1);for(let i=0;i<count;i++){const j=p.drnMythic?i%3:0,a=droneAngle+i*Math.PI*2/count,rr=r*(1+j*.32),q=screenPoint(p.x+Math.cos(a)*rr,p.y+Math.sin(a)*rr),size=19*z;ctx.drawImage(siegeDroneBody,q.x-size/2,q.y-size/2-5*z,size,size);}
 ctx.restore();
}

function drawConvergenceHunters(){if(drnAutoFx<=0)return;ctx.save();ctx.globalAlpha=Math.min(1,drnAutoFx*6);const z=1/cameraZoom;for(const r of ringHunterRays){const a=screenPoint(r.x,r.y),b=screenPoint(r.bx,r.by);if(r.half>0){const angle=Math.atan2(r.by-r.y,r.bx-r.x),d=Math.hypot(r.bx-r.x,r.by-r.y),left=screenPoint(r.x+Math.cos(angle-r.half)*d,r.y+Math.sin(angle-r.half)*d),right=screenPoint(r.x+Math.cos(angle+r.half)*d,r.y+Math.sin(angle+r.half)*d);ctx.beginPath();ctx.moveTo(a.x,a.y-7*z);ctx.lineTo(left.x,left.y);ctx.lineTo(right.x,right.y);ctx.closePath();ctx.fillStyle='#2787a01c';ctx.fill();ctx.strokeStyle='#8cc9d0a6';ctx.lineWidth=.85*z;ctx.stroke();}siegeBeam(a.x,a.y-7*z,b.x,b.y,1.2*z);ctx.strokeStyle=OPTICS.hot;ctx.lineWidth=z;ctx.strokeRect(b.x-2*z,b.y-2*z,4*z,4*z);}ctx.restore();}
function drawConvergenceAftermath(){
 const z=1/cameraZoom;for(const q of aftermath){if(q.life<=0||q.kind==='line'||!visible(q.x,q.y,q.size+100))continue;const t=1-q.life/q.duration,fade=(1-t)**2,r=q.size*Math.min(1,.12+Math.sqrt(t));ctx.save();ctx.globalAlpha=fade;vectorStroke(()=>{ctx.beginPath();ctx.arc(q.x,q.y,r,0,Math.PI*2);},2.3);if(t<.2){const d=Math.min(45,q.size*.4)*(1-t*3);ctx.drawImage(relicGlow,q.x-d,q.y-d,d*2,d*2);}ctx.restore();}
}
function drawConvergenceFire(){
 drawRingGroundFX();for(const f of fireZones){const dx=f.b.x-f.a.x,dy=f.b.y-f.a.y,len=Math.hypot(dx,dy)||1,n=Math.min(signalQuiet?12:22,Math.max(3,Math.ceil(len/22))),nx=-dy/len,ny=dx/len;ctx.save();ctx.globalAlpha=Math.min(.8,f.life*.65);ctx.beginPath();for(let i=0;i<n;i++){const t=i/(n-1),w=(hash(i+3,Math.floor(f.a.x))-.5)*f.width*.7,x=f.a.x+dx*t+nx*w,y=f.a.y+dy*t+ny*w;if(!i)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.strokeStyle='#17425080';ctx.lineWidth=Math.max(2,2/cameraZoom);ctx.stroke();ctx.strokeStyle='#91cbd28a';ctx.lineWidth=.8/cameraZoom;ctx.stroke();for(let i=0;i<n;i++){const t=(i+.3)/n,x=f.a.x+dx*t,y=f.a.y+dy*t,size=9+((i+Math.floor(elapsed*9))%3)*3;if(visible(x,y,20)){ctx.globalAlpha=.35+((i%3)*.1);ctx.drawImage(relicGlow,x-size,y-size*.8,size*2,size*1.6);}}ctx.restore();}
}


function drawConvergenceShields(){
 ctx.save();const z=1/cameraZoom;let budget=signalQuiet?20:48;for(const e of shieldEnemies){if(budget<=0||e.hp<=0||e.emerge>0||!visible(e.x,e.y,65))continue;budget--;const broken=e.shieldHP<=0,r=e.r+9,a=e.shieldAngle,path=()=>{ctx.beginPath();ctx.arc(e.x,e.y,r,a-Math.PI*.68,a+Math.PI*.68);};ctx.globalAlpha=broken?.25:.9;vectorStroke(path,e.shieldFlash>0?3:1.7,broken?'#927970':e.shieldFlash>0?'#effff7':'#b6cbd4');if(!broken){ctx.fillStyle='#6c8d9a17';path();ctx.lineTo(e.x,e.y);ctx.closePath();ctx.fill();}ctx.strokeStyle='#e3b889';ctx.lineWidth=1.5*z;ctx.beginPath();ctx.arc(e.x,e.y,r*.7,a+Math.PI-.28,a+Math.PI+.28);ctx.stroke();}ctx.restore();
}

function drawConvergencePickups(){if(!p||!powerups.length)return;const z=1/cameraZoom;ctx.save();for(const q of powerups){if(!visible(q.x,q.y,80))continue;const s=screenPoint(q.x,q.y),size=26*z;ctx.globalAlpha=q.life<5?.6+.3*Math.sin(elapsed*7):1;ctx.fillStyle='#0b202bdc';ctx.strokeStyle=GAME.powerups[q.type].color;ctx.lineWidth=1.5*z;ctx.strokeRect(s.x-size/2,s.y-size/2,size,size);ctx.fillRect(s.x-size/2,s.y-size/2,size,size);ctx.strokeRect(s.x-size/2,s.y-size/2,size,size);ctx.save();ctx.translate(s.x,s.y);ctx.scale(z,z);ctx.lineWidth=2;ctx.beginPath();if(q.type===0){ctx.moveTo(-7,0);ctx.lineTo(7,0);ctx.moveTo(0,-7);ctx.lineTo(0,7);}else if(q.type===1){ctx.moveTo(0,-8);ctx.lineTo(6,0);ctx.lineTo(0,8);ctx.lineTo(-6,0);ctx.closePath();}else if(q.type===2){ctx.moveTo(-6,-6);ctx.lineTo(-6,4);ctx.quadraticCurveTo(0,12,6,4);ctx.lineTo(6,-6);}else{ctx.moveTo(2,-8);ctx.lineTo(-4,1);ctx.lineTo(2,1);ctx.lineTo(-2,9);}ctx.stroke();ctx.restore();}ctx.restore();}
function buildConvergenceProbeAtlas(){
 if(!convergenceProbeArt)return;for(const type of [6,7]){
  projectedAtlas[type]=[];giantAtlas[type]=[];
  for(const giant of [false,true])for(let mirror=0;mirror<2;mirror++)for(let frame=0;frame<4;frame++){
   const h=giant?128:type===7?124:116,w=h,c=relicCanvas(w,h),g=c.getContext('2d'),scale=(h-6)/512,dx=(w-512*scale)/2,dy=2+(frame===1?-.6:frame===3?.6:0);
   g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.save();if(mirror){g.translate(w,0);g.scale(-1,1);}g.drawImage(convergenceProbeArt,(type-6)*512,0,512,512,dx,dy,512*scale,512*scale);g.restore();
   if(type===7){g.globalCompositeOperation='source-atop';g.fillStyle='#a20b294c';g.fillRect(0,0,w,h);g.globalCompositeOperation='source-over';}
   c.anchorX=w/2;c.anchorY=dy+440*scale;c.fullW=giant?128:88;c.fullH=giant?128:56;c.renderScale=giant?.7:.42;
   for(let dir=mirror*6;dir<(mirror+1)*6;dir++)(giant?giantAtlas:projectedAtlas)[type][dir*4+frame]=c;
  }
 }
}
function initConvergenceUI(){
 
 const render=renderOffers;renderOffers=function(){render();for(let i=0;i<currentOffers.length;i++){const u=currentOffers[i],b=currentOfferButtons[i];b.setAttribute('data-kind',u.automation?'automation':u.weaponLegend?'legendary':u.mythic?'mythic':u.hybrid?'hybrid':'ordinary');}$('draft-copy').textContent=p.loadoutChosen?'Shape the instrument. A path at rank 10 unlocks its Legendary.':'BLK and SLC are equipped. Choose another weapon.';};
 
}
function installConvergenceArt(){
 drawCLRPreview=drawConvergenceCLRPreview;drawCLR=drawConvergenceCLR;drawOrbitalSweep=drawOrbital=drawConvergenceOrbital;drawWeaponAftermath=drawConvergenceAftermath;drawExpansionGround=drawConvergenceFire;drawShields=function(){drawConvergenceShields();drawConvergencePrimeMarkers();};
 const radius=relicRadius;relicRadius=function(s,r,label){ctx.save();radius(s,r,'');ctx.restore();};
 const arsenal=drawArsenal;drawArsenal=function(){arsenal();drawConvergencePickups();};
 const probes=buildRelicProbes;buildRelicProbes=function(){const ok=probes();buildConvergenceProbeAtlas();return ok;};
 if(typeof Image!=='undefined'){const img=new Image();img.onload=()=>{convergenceProbeArt=img;convergenceProbeReady=true;buildRelicProbes();initSwarmGPU();sceneDirty=true;};img.onerror=()=>{convergenceProbeReady=true;};img.src='art/probes-v29.webp';}
 maybeDropPowerup=maybeConvergencePowerup;collectPowerup=collectConvergencePowerup;
 overScale=()=>1; // v29 Overcharge doubles damage only, never geometry or count.
 const node=SKILLS.find(q=>q.id==='r_vector1');if(node)node.description='SLC arrival power increases by 20%. Shadows remain exclusive to Legion.';
 $('start').onclick=start;$('again').onclick=start;
 // All manual aiming filters the soundtrack without altering its pitch.
 const music=RingMusic.prototype.sync;RingMusic.prototype.sync=function(dt){music.call(this,dt);if(bossMusicStinger&&bossStingerActive){bossMusicStinger.volume=.28*(meta.settings.musicVolume??.8);if((state==='play'||state==='finale')&&!developerPaused){if(bossMusicStinger.paused)bossMusicStinger.play()?.catch(()=>{});}else bossMusicStinger.pause();}if(this.filter&&audioCtx)this.filter.frequency.setTargetAtTime(chronoActive()?3400:18000,audioCtx.currentTime,.12);};
 if(typeof Audio!=='undefined'){bossMusicStinger=new Audio('audio/07_boss_stinger.ogg');bossMusicStinger.preload='metadata';bossMusicStinger.onended=()=>bossStingerActive=false;}
 const boss=spawnSiegeBoss;spawnSiegeBoss=function(...args){const e=boss(...args);if(e&&bossMusicStinger){bossStingerActive=true;bossMusicStinger.currentTime=0;bossMusicStinger.volume=.28*(meta.settings.musicVolume??.8);bossMusicStinger.play()?.catch(()=>{});}return e;};
}

function drawConvergencePrimeMarkers(){
 if(!p||!primeUnits.length)return;ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.strokeStyle='#e2c29b';ctx.lineWidth=1.1;for(const e of primeUnits){if(e.hp<=0||e.captured||e.emerge>0)continue;const q=ringProject(e.x,e.y),y=q.y-e.r*1.8*cameraZoom-9;if(q.x<-12||q.x>W+12||y<-12||y>H+12)continue;ctx.save();ctx.translate(q.x,y);ctx.rotate(Math.PI/4);ctx.fillStyle='#192a30d9';ctx.fillRect(-4,-4,8,8);ctx.strokeRect(-4,-4,8,8);ctx.strokeRect(-1.5,-1.5,3,3);ctx.restore();}ctx.restore();
}

/* start() steps from this module (formerly a wrapper layer); called in order by start(). */
function startAfterConvergenceArt(){bossStingerActive=false;bossMusicStinger?.pause();if(state==='play'&&ringRank('vector1'))p.slicePower*=1.2;}

/* recycle() steps from this module (formerly a wrapper layer); called in order by recycle(). */
function recycleBeforeConvergenceArt(list,i,pool){if(list===enemies&&list[i].hp<=0)maybeConvergencePowerup(list[i]);}
