/* NAM: the weapon's live behavior in one place (consolidated from layered legacy files).
   Path ranks and milestones come from drafting.js / GAME.paths. */
function throwNab(){nabAim=false;if(state==='play'&&!developerPaused)return castConvergenceNAM(true);}
function applyNabPull(e,dt=1/60){if(!liveVortices||e.hp<=0||e.emerge>0)return false;const bucket=ringCoreGrid.get(Math.floor(e.x/128)*65536+Math.floor(e.y/128));if(!bucket)return false;const C=GAME.response.nam;
 for(const n of bucket){const dx=n.b.x-e.x,dy=n.b.y-e.y,d=Math.hypot(dx,dy);if(d>n.radius)continue;const k=n.stage==='horizon'?n.strength:1;const resistance=e.bossKind>=0||e.indivisible||e.type===3?C.bossResistance:e.prime?C.primeResistance:e.elite?C.eliteResistance:Math.max(0,1-C.smallRadius/Math.max(C.smallRadius,e.r));
  // The swarm already moved this step. Undo the slowed fraction, then attract without capture.
  const slow=C.slow*(1-resistance)*k;e.x-=(p.x-e.x)/(Math.hypot(p.x-e.x,p.y-e.y)||1)*e.speed*dt*slow;e.y-=(p.y-e.y)/(Math.hypot(p.x-e.x,p.y-e.y)||1)*e.speed*dt*slow;
  // Event Horizon's after-pull never snaps small units to the core: it moves everything at its share of pull speed.
  const travel=k===1&&e.r<=C.smallRadius?d:Math.min(d,C.pullSpeed*(1-resistance)*k*dt);if(d){e.x+=dx/d*travel;e.y+=dy/d*travel;}markGridDirty(e);break;
 }return false;
}
function drawNabIntake(){
 if(!liveVortices)return;let budget=signalQuiet?48:128;ctx.save();
 for(const q of namIntake){if(q.life<=0||budget<=0)continue;let n=null;for(const core of namCores)if(core.id===q.castId&&core.stage==='vortex'){n=core;break;}if(!n)continue;
  const t=1-q.life/q.duration;if(t>.91)continue;budget--;const ease=1-Math.pow(1-t,2.2),dx=q.x-n.b.x,dy=q.y-n.b.y,twist=Math.sin(t*Math.PI)*q.turn*.35,x=n.b.x+dx*(1-ease)-dy*twist,y=n.b.y+dy*(1-ease)+dx*twist,s=screenPoint(x,y),end=screenPoint(n.b.x,n.b.y),c=(q.giant?giantAtlas:projectedAtlas)[q.type]?.[(q.id%12)*4];if(!c)continue;
  const scale=q.scale*(c.renderScale||1)*(1-t*.85),stretch=1+t*1.6;ctx.save();ctx.translate(s.x,s.y);ctx.rotate(Math.atan2(end.y-s.y,end.x-s.x)+Math.PI/2);ctx.globalAlpha=Math.min(1,q.life*15);ctx.drawImage(c,-c.anchorX*scale/Math.sqrt(stretch),-c.anchorY*scale*stretch,c.width*scale/Math.sqrt(stretch),c.height*scale*stretch);ctx.restore();
 }ctx.restore();
}
function autoEnabled(k){return k!=='SWP'&&!!p?.automation?.[k];}
function captureRingNAM(){const n=nab;if(!n||n.stage!=='vortex'||n.base)return; // D24d: the base form does not siphon
const dt=Math.min(.1,Math.max(0,time-(n.siphonAt??time-.05)));n.siphonAt=time;if(!dt)return;
 const was=n.siphoned||0,r=n.radius,a=Math.floor((n.b.x-r)/32),b=Math.floor((n.b.x+r)/32),c=Math.floor((n.b.y-r)/32),d=Math.floor((n.b.y+r)/32);if(!gridReady)rebuildEnemyGrid();
 for(let xx=a;xx<=b;xx++)for(let yy=c;yy<=d;yy++){const bucket=enemyGrid.get(xx*65536+yy);if(!bucket)continue;for(const e of bucket)if(e.hp>0&&e.emerge<=0&&(e.x-n.b.x)**2+(e.y-n.b.y)**2<=r*r)responseSiphon(e,n,dt,e.type===6);}
 if((n.siphoned||0)>was)sfx('namSiphon');
}
function namExplosionRadius(n){const C=GAME.response.nam;return n.baseRadius*Math.min(C.maxExplosionScale,1+(n.siphoned||0)*C.radiusPerNVN);}
function namExplosionDamage(n){return n.damage+(n.siphoned||0)*GAME.response.nam.damagePerNVN*n.perUnit*(1+designGain('namDenseCore'));} // Dense Core: fuel-to-damage scaling
function detonateConvergenceNAM(){const n=nab;if(!n)return;captureNab();const N=GAME.abilities.nab,radius=namExplosionRadius(n),damage=namExplosionDamage(n);
 hitCircle(n.b.x,n.b.y,radius,damage,'nab');nvnDeposit(n.b.x,n.b.y,n.siphoned||0);
 const fx={x:n.b.x,y:n.b.y,radius,life:N.burst.life};if(namBursts.length>=N.burst.limit)namBursts.shift();namBursts.push(fx);nabFx=fx;
 const i=namCores.indexOf(n);if(i>=0)namCores.splice(i,1);nab=namCores[0]||null;liveVortices=namCores.filter(q=>q.stage==='vortex').length;ringCoreCount=-1;
 // Repeats start empty: previously siphoned fuel cannot be collected or credited twice.
 if(p.namMythic&&(n.cycle||0)<N.mythic.cycles)scheduleCast({type:'namRepeat',x:n.b.x,y:n.b.y,radius:n.baseRadius,auto:false,damage:n.damage,perUnit:n.perUnit,mass:0,cycle:(n.cycle||0)+1,delay:N.mythic.delay});
 shake=Math.max(shake,N.shake.manual);sfx('namDetonation',{size:Math.min(1,(n.siphoned||0)/GAME.sfx.namFullSize)});
}

function drawPilotAboveNAM(){if(!p||!liveVortices)return;let overlap=false;for(const n of namCores)if(n.stage==='vortex'&&(p.x-n.b.x)**2+(p.y-n.b.y)**2<n.radius*n.radius){overlap=true;break;}if(!overlap)return;ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.translate(W/2+viewShakeX,H/2+viewShakeY);ctx.scale(cameraZoom,cameraZoom);ctx.transform(.866,.5,-.866,.5,0,0);ctx.translate(-p.x,-p.y);drawMachine();ctx.restore();}

function drawSiegeNAM(){
 if(!p)return;ctx.save();if(nabAim){const q=nabTarget(),a=screenPoint(p.x,p.y),b=screenPoint(q.x,q.y),z=1/cameraZoom;relicRadius(b,p.nabRadius,'');ctx.strokeStyle='#b3e2e1';ctx.lineWidth=1.5*z;ctx.beginPath();ctx.moveTo(a.x,a.y-8);ctx.quadraticCurveTo((a.x+b.x)/2,(a.y+b.y)/2-95,b.x,b.y);ctx.stroke();}
 const step=Math.max(1,Math.ceil(namCores.length/(signalQuiet?4:12)));
 for(let i=0;i<namCores.length;i+=step){const n=namCores[i];if(!visible(n.b.x,n.b.y,n.radius+100))continue;
  if(n.stage==='flight'){const t=Math.min(1,n.t/GAME.abilities.nab.flight),s=screenPoint(n.a.x+(n.b.x-n.a.x)*t,n.a.y+(n.b.y-n.a.y)*t);s.y-=Math.sin(t*Math.PI)*(70+(i%3)*22);s.x+=(n.arc||0)*Math.sin(t*Math.PI)*13;ctx.drawImage(relicGlow,s.x-22,s.y-22,44,44);ctx.fillStyle='#dffff4';ctx.beginPath();ctx.arc(s.x,s.y,2.8,0,Math.PI*2);ctx.fill();continue;}
  const s=screenPoint(n.b.x,n.b.y);drawNamField(n,s,i);
 }
 for(let i=0;i<Math.min(namBursts.length,signalQuiet?2:GAME.abilities.nab.burst.limit);i++){const b=namBursts[i];drawNamBurst(b,screenPoint(b.x,b.y),1-b.life/GAME.abilities.nab.burst.life,i);}
 ctx.restore();
}
// NAM presentation (design §6 NAM, GAME.fx.nam). Drawn in the iso ground plane: a unit circle is scaled to the 1.225 x 0.707 ground ellipse.
// Field: soft luminous border with suction ripples, inward-spiralling motes, crackling arcs to enemies being siphoned, spinning star core.
function drawNamField(n,s,i){const F=GAME.fx.nam,P=GAME.palette,Z=cameraZoom,R=n.radius,t=elapsed+i*.37,nv=P.nvn,hot=P.nvnText;
 const blastR=namExplosionRadius(n);if(blastR>R){ctx.strokeStyle=NEON.rgba(nv,.6);ctx.lineWidth=1/Z;ctx.beginPath();ctx.ellipse(s.x,s.y,blastR*1.225,blastR*.707,0,0,Math.PI*2);ctx.stroke();}
 ctx.save();ctx.translate(s.x,s.y);ctx.scale(1.225,.707);
 const band=ctx.createRadialGradient(0,0,R*(1-F.edgeW),0,0,R*(1+F.edgeW*.35));band.addColorStop(0,NEON.rgba(nv,0));band.addColorStop(.72,NEON.rgba(nv,.42*F.edgeGlow));band.addColorStop(.86,NEON.rgba(hot,.75*F.edgeGlow));band.addColorStop(1,NEON.rgba(nv,0));
 ctx.fillStyle=NEON.rgba(nv,.07);ctx.beginPath();ctx.arc(0,0,R,0,Math.PI*2);ctx.fill();ctx.fillStyle=band;ctx.beginPath();ctx.arc(0,0,R*(1+F.edgeW*.35),0,Math.PI*2);ctx.fill();
 ctx.strokeStyle=NEON.rgba(hot,.85*F.edgeGlow);ctx.lineWidth=1.6/Z;ctx.beginPath();ctx.arc(0,0,R,0,Math.PI*2);ctx.stroke();
 for(let k=0;k<F.ripples;k++){const ph=((t*F.rippleSpeed+k/F.ripples)%1+1)%1;ctx.strokeStyle=NEON.rgba(nv,(1-ph)*.55*F.edgeGlow);ctx.lineWidth=(1.4-ph)/Z;ctx.beginPath();ctx.arc(0,0,R*(1-ph*.42),0,Math.PI*2);ctx.stroke();}
 const motes=signalQuiet?F.motes>>2:F.motes;ctx.lineWidth=1.3/Z;for(let k=0;k<motes;k++){const h=((k*.6180339)%1),ph=((t+h*.7)/.7)%1,a=h*6.283*7+ph*F.swirl*4,r=R*(1-ph*ph)*(.55+((k*.37)%1)*.45);ctx.strokeStyle=NEON.rgba(nv,.25+.65*ph);ctx.beginPath();ctx.moveTo(Math.cos(a-.35)*r*1.15,Math.sin(a-.35)*r*1.15);ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r);ctx.stroke();}
 ctx.restore();
 if(F.arcs>0&&!signalQuiet&&!n.base){let budget=6;const tick=Math.floor(t*14);for(const e of ringList(n.b.x,n.b.y,R)){if(budget<=0)break;if(e.hp<=0||((e.id*13+tick)%7)>2+F.arcs*3)continue;budget--;const q=screenPoint(e.x,e.y);namBolt(q.x,q.y-6/Z,s.x,s.y,7,14/Z,.85*F.arcs,1.4/Z,tick+e.id);NEON.glow(ctx,q.x,q.y-6/Z,8/Z,nv,.6);}}
 const cr=(3+Math.sin(t*30)*.8)/Z;ctx.fillStyle='#fff';ctx.beginPath();for(let k=0;k<8;k++){const a=k/8*6.283+t*6,r=k%2?cr*.5:cr*1.8;k?ctx.lineTo(s.x+Math.cos(a)*r,s.y+Math.sin(a)*r):ctx.moveTo(s.x+Math.cos(a)*r,s.y+Math.sin(a)*r);}ctx.closePath();ctx.fill();NEON.glow(ctx,s.x,s.y,30/Z,nv,F.glow*1.4);}
function namBolt(x0,y0,x1,y1,seg,amp,al,lw,seed){ctx.strokeStyle=NEON.rgba(GAME.palette.nvnText,al);ctx.lineWidth=lw;ctx.beginPath();ctx.moveTo(x0,y0);const dx=x1-x0,dy=y1-y0,L=Math.hypot(dx,dy)||1,nx=-dy/L,ny=dx/L;for(let i=1;i<seg;i++){const f=i/seg,j=(((Math.sin((i*7.3+seed*1.7))*43758.5453)%1)-.5)*amp*Math.sin(f*Math.PI);ctx.lineTo(x0+dx*f+nx*j,y0+dy*f+ny*j);}ctx.lineTo(x1,y1);ctx.stroke();}
// Detonation: white flash, NVN fill, spiked shockwave and shards.
function drawNamBurst(b,s,t,i){const F=GAME.fx.nam,P=GAME.palette,Z=cameraZoom,R1=b.radius*(.2+Math.pow(Math.max(0,t),.6)*.8),f=Math.max(0,1-t);ctx.save();ctx.translate(s.x,s.y);ctx.scale(1.225,.707);
 if(t<.2){ctx.fillStyle=NEON.rgba('#ffffff',F.flash*(1-t/.2));ctx.beginPath();ctx.arc(0,0,R1*.8,0,Math.PI*2);ctx.fill();}ctx.fillStyle=NEON.rgba(P.nvn,.28*f*F.flash);ctx.beginPath();ctx.arc(0,0,R1,0,Math.PI*2);ctx.fill();
 const n=F.teeth;ctx.beginPath();for(let k=0;k<=n*2;k++){const a=k/(n*2)*6.283,r=R1*(k%2?.88:1.04+((k*.618)%1)*.08);k?ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r):ctx.moveTo(Math.cos(a)*r,Math.sin(a)*r);}ctx.closePath();ctx.strokeStyle=NEON.rgba(P.nvnText,f);ctx.lineWidth=(3-t*2)*1.4/Z;ctx.stroke();
 ctx.lineWidth=1.6/Z;for(let k=0;k<F.shards;k++){const a=((k*2.399+i)%6.283),r0=R1*(.6+((k*.37)%1)*.3),r1=r0+b.radius*.18*f;ctx.strokeStyle=NEON.rgba(k%3?P.nvn:'#ffffff',f*.9);ctx.beginPath();ctx.moveTo(Math.cos(a)*r0,Math.sin(a)*r0);ctx.lineTo(Math.cos(a)*r1,Math.sin(a)*r1);ctx.stroke();}
 ctx.restore();NEON.glow(ctx,s.x,s.y,R1*1.1,P.nvn,F.glow*f);}
function nabTarget(){let q=mouseWorld(mouse.x,mouse.y),dx=q.x-p.x,dy=q.y-p.y,len=Math.hypot(dx,dy),range=p.nabRange*overScale()*weaponReach();if(len>range){q.x=p.x+dx/len*range;q.y=p.y+dy/len*range}return q}
function namPullDuration(){return GAME.abilities.nab.pullDuration+milestoneSum('NAM','recurrence','pull')+(p?.designNamDuration||0);}
function rebuildRingCores(){const first=namCores[0]?.id??-1;if(ringCoreCount===namCores.length&&ringCoreFirst===first&&ringCoreLive===liveVortices)return;ringCoreCount=namCores.length;ringCoreFirst=first;ringCoreLive=liveVortices;ringCoreGrid.clear();for(const n of namCores){if(n.stage!=='vortex'&&n.stage!=='horizon'||n.base)continue; // D24d: the base form does not pull
for(let x=Math.floor((n.b.x-n.radius)/128);x<=Math.floor((n.b.x+n.radius)/128);x++)for(let y=Math.floor((n.b.y-n.radius)/128);y<=Math.floor((n.b.y+n.radius)/128);y++){const key=x*65536+y;let bucket=ringCoreGrid.get(key);if(!bucket)ringCoreGrid.set(key,bucket=[]);bucket.push(n);}}}
function ringNabBlast(a){let xpValue=0,units=0;for(const e of ringList(a.x,a.y,a.radius)){if(e.emerge>0||ringNabImmune(e)||(e.x-a.x)**2+(e.y-a.y)**2>a.radius*a.radius)continue;damageEnemy(e,a.damage,'nab',a.x,a.y);e.lastHit='nab';e.nabOriginX=e.x;e.nabOriginY=e.y;if(e.hp<=0){units++;}}addAftermath('blast',a.x,a.y,0,0,a.radius,'#71bfff',.6);}
function ringNabImmune(e){auraAt(e);return e.bossKind>=0||e.type===2&&e.shieldHP>0||e.ringImmune==='NAM';}
function snapshotNabIntake(e,n){
 // Steps run in the order the former wrapper layers ran.
 snapshotNabIntakeBase(e,n);
 snapshotNabIntakeAfterMoon(e,n);
}
function snapshotNabIntakeAfterMoon(e,n){const q=namIntake[(namIntakeCursor+127)%128];if(q&&q.id===e.id)q.castId=n.id;}
function snapshotNabIntakeBase(e,n){if(n.captured>=128&&n.captured%128!==0)return;if(!visible(e.x,e.y,40))return;const q=namIntake[namIntakeCursor++%128];q.x=e.x;q.y=e.y;q.type=e.type;q.id=e.id;q.giant=e.giant;q.scale=(e.elite?GAME.elites.scale:1)*(e.bodyScale||1)/(e.giant?3:1);q.life=q.duration=.24+(e.id%7)*.018;q.turn=e.id%2?1:-1}
function spawnNam(end,auto=!!castContext?.auto,mass=0,cycle=0){
 const N=GAME.abilities.nab;if(namCores.length>=SIEGE.coreLimit||namCores.filter(n=>!!n.auto===auto).length>=N.coresPerSide)return false;const boost=1+(p.accretionCharge||0),factor=castFactor(auto),radius=p.nabRadius*(auto?GAME.automation.NAM.radius:1),n={stage:'flight',a:{x:p.x,y:p.y},b:ringClampPoint({x:end.x,y:end.y},N.wallInset),t:0,radius,baseRadius:radius,auto,damage:p.nabDamage*combatScale()*boost*factor,perUnit:p.nabPerUnit*combatScale()*boost*factor,captured:0,siphoned:0,cycle,firstUnit:null,linkedCapture:false,base:!nvnEnhanced('NAM'),id:++nabCastId};namCores.push(n);nab=namCores[0];return true;
}
function updateNabIntake(dt){for(const q of namIntake)if(q.life>0)q.life=Math.max(0,q.life-dt)}
// Capture enemies inside the vortex, then Tidal Lock swallows hostile shots (each grows radius and damage).
// Event Horizon's radius gain is applied when the card is taken (drafting.js), not here.
function captureNab(){const n=nab;if(!n||n.stage!=='vortex'||n.base)return;captureRingNAM();if(p.legendRanks.tidalLock){for(let i=hostile.length-1;i>=0;i--){const b=hostile[i];if((b.x-n.b.x)**2+(b.y-n.b.y)**2<=n.radius*n.radius){n.siphoned=(n.siphoned||0)+GAME.response.nvn.internalRate;recycle(hostile,i);}}}}
// Manual NAM throw (NAM is never automated: a non-manual call returns 0). Several cores spread on a golden-angle spiral.
function castConvergenceNAM(manual=false){
 if(!manual||state!=='play'||drop>0||!p||p.nabCd>0||!nvnCan('NAM')){if(manual&&p&&p.nabCd<=0&&!nvnCan('NAM'))nvnFailure=.6;return 0;}
 if(!hasWeapon('NAM'))return 0;
 const N=GAME.abilities.nab,M=N.manualSpread,count=Math.min(N.castLimit,p.namCasts||1),base=nabTarget(),range=p.nabRange;let fired=0;
 for(let i=0;i<count&&namCores.length<SIEGE.coreLimit;i++){
  const angle=i*M.angle,r=i?Math.min(p.nabRadius*M.maxRadius,Math.sqrt(i)*p.nabRadius*M.step):0,q={x:base.x+Math.cos(angle)*r,y:base.y+Math.sin(angle)*r};
  const dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy);if(d>range){q.x=p.x+dx/d*range;q.y=p.y+dy/d*range;}if(spawnNam(q,false))fired++;
 }
 if(fired){p.nabCd=p.nabCooldown;p.accretionCharge=0;sfx('namThrow');nvnPay('NAM');}
 return fired;
}
function detonateNab(){const n=nab;if(!n)return;const final=!p.namMythic||n.cycle>=GAME.abilities.nab.mythic.cycles,radius=namExplosionRadius(n),damage=namExplosionDamage(n);detonateConvergenceNAM();if(final&&designNode('namTidalWake')){const T=GAME.abilities.nab.tidalWake;hitCircle(n.b.x,n.b.y,radius*T.radius,damage*T.damage,'nab');}if(final)namEventHorizon(n);}
// Event Horizon capstone (T25b): after the final explosion the core keeps pulling at reduced strength, with no damage or siphon.
// It is a core in stage 'horizon': the pull grid and field drawing include it; capture, siphon and detonation skip it.
function namEventHorizon(n){if(!designNode('namEventHorizon')||namCores.length>=SIEGE.coreLimit)return;const E=GAME.permanentNodes.effects.namEventHorizon;namCores.push({stage:'horizon',a:n.b,b:{x:n.b.x,y:n.b.y},t:0,life:E.life,strength:E.strength,radius:n.radius,baseRadius:n.baseRadius,auto:n.auto,damage:0,perUnit:0,captured:0,siphoned:0,cycle:n.cycle,firstUnit:null,linkedCapture:false,id:++nabCastId});ringCoreCount=-1;}
// NAM mythic: the vortex re-forms at the same spot; after one capture pass its age restarts at 0.
function repeatConvergenceNAM(j){const N=GAME.abilities.nab;if(namCores.length>=SIEGE.coreLimit||namCores.filter(n=>!!n.auto===j.auto).length>=N.coresPerSide)return;const n={stage:'vortex',a:{x:j.x,y:j.y},b:{x:j.x,y:j.y},t:N.repeat.age,radius:Math.min(j.radius,p.nabRadius*(j.auto?GAME.automation.NAM.radius:1)*N.repeat.radiusCap),baseRadius:j.radius,auto:j.auto,damage:j.damage,perUnit:j.perUnit,captured:0,siphoned:0,cycle:j.cycle,firstUnit:null,linkedCapture:false,base:!nvnEnhanced('NAM'),id:++nabCastId};namCores.push(n);const old=nab;nab=n;captureNab();nab=old||n;ringCoreCount=-1;n.b.x=j.x;n.b.y=j.y;n.t=0;}
function drawArsenal(){drawSiegeNAM();drawConvergencePickups();drawResponseOverlay();}
