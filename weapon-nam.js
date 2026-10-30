/* NAM: the weapon's live behavior in one place (consolidated from layered legacy files).
   Path ranks and milestones come from drafting.js / GAME.paths. */
function throwNab(){nabAim=false;if(state==='play'&&!developerPaused)return castConvergenceNAM(true);}
function applyNabPull(e){if(!liveVortices||e.hp<=0||e.captured)return false;const bucket=ringCoreGrid.get(Math.floor(e.x/128)*65536+Math.floor(e.y/128));if(!bucket||ringNabImmune(e))return false;for(const n of bucket)if((e.x-n.b.x)**2+(e.y-n.b.y)**2<=n.radius*n.radius)return captureRingProbe(e,n);return false;}
function drawNabIntake(){
 if(!liveVortices)return;let budget=signalQuiet?48:128;ctx.save();
 for(const q of namIntake){if(q.life<=0||budget<=0)continue;let n=null;for(const core of namCores)if(core.id===q.castId&&core.stage==='vortex'){n=core;break;}if(!n)continue;
  const t=1-q.life/q.duration;if(t>.91)continue;budget--;const ease=1-Math.pow(1-t,2.2),dx=q.x-n.b.x,dy=q.y-n.b.y,twist=Math.sin(t*Math.PI)*q.turn*.35,x=n.b.x+dx*(1-ease)-dy*twist,y=n.b.y+dy*(1-ease)+dx*twist,s=screenPoint(x,y),end=screenPoint(n.b.x,n.b.y),c=(q.giant?giantAtlas:projectedAtlas)[q.type]?.[(q.id%12)*4];if(!c)continue;
  const scale=q.scale*(c.renderScale||1)*(1-t*.85),stretch=1+t*1.6;ctx.save();ctx.translate(s.x,s.y);ctx.rotate(Math.atan2(end.y-s.y,end.x-s.x)+Math.PI/2);ctx.globalAlpha=Math.min(1,q.life*15);ctx.drawImage(c,-c.anchorX*scale/Math.sqrt(stretch),-c.anchorY*scale*stretch,c.width*scale/Math.sqrt(stretch),c.height*scale*stretch);ctx.restore();
 }ctx.restore();
}
function autoEnabled(k){return !!p?.automation?.[k];}
function captureRingNAM(){const n=nab;if(!n||n.stage!=='vortex')return;if(!gridReady&&enemies.length)rebuildEnemyGrid();const noFields=!auraSources.length,r=n.radius,a=Math.floor((n.b.x-r)/32),b=Math.floor((n.b.x+r)/32),c=Math.floor((n.b.y-r)/32),d=Math.floor((n.b.y+r)/32);for(let xx=a;xx<=b;xx++)for(let yy=c;yy<=d;yy++){const bucket=enemyGrid.get(xx*65536+yy);if(!bucket)continue;for(let j=bucket.length-1;j>=0;j--){const e=bucket[j];if(e.hp<=0||e.captured||(e.x-n.b.x)**2+(e.y-n.b.y)**2>r*r||(noFields?(e.bossKind>=0||e.type===2&&e.shieldHP>0):ringNabImmune(e)))continue;captureRingProbe(e,n);}}}
function detonateConvergenceNAM(){
 const n=nab;if(!n)return;captureNab();const N=GAME.abilities.nab,damage=n.damage+Math.pow(n.captured,p.massExponent||N.massExponent)*N.massDamage*n.perUnit;
 damageSpireCircle(n.b.x,n.b.y,n.radius,damage,'nab');
 // Captured, unprotected guaranteed kills need one accounting update, not a full
 // defense/weapon dispatch per probe. Survivors and defended targets use normal damage.
 const batchKills=!auraSources.length&&!shieldEnemies.length,critChance=Math.min(1,p.NAMCrit||0),random=Math.random;let batchDamage=0;
 for(let e=n.firstUnit;e;){const next=e.nabNext;e.nabNext=null;if(e.hp>0&&e.captured&&e.nabOwner===n.id){e.captured=false;e.nabOwner=0;if(batchKills&&damage>=e.hp){batchDamage+=e.hp;e.hp=0;if(critChance>0&&random()<critChance){p.resonance=Math.min(N.resonance.max,(p.resonance||0)+1);p.resonanceUntil=time+N.resonance.duration;}}else damageEnemy(e,damage,'nab',n.b.x,n.b.y);e.lastHit='nab';e.hit=.15;if(e.hp>0){const K=N.knock.captured,dx=e.nabDirX,dy=e.nabDirY;e.x=n.b.x+dx*K.offset;e.y=n.b.y+dy*K.offset;e.knockX=dx*K.speed;e.knockY=dy*K.speed;e.knockTime=K.time;markGridDirty(e);}}e=next;}
 damagePending+=batchDamage;weaponTotals[3]+=batchDamage;
 for(const e of ringList(n.b.x,n.b.y,n.radius+44)){if(e.emerge>0||(e.x-n.b.x)**2+(e.y-n.b.y)**2>(n.radius+e.r)**2)continue;damageEnemy(e,damage,'nab',n.b.x,n.b.y);e.lastHit='nab';if(e.hp>0&&e.bossKind<0){const dx=e.x-n.b.x,dy=e.y-n.b.y,d=Math.hypot(dx,dy)||1;e.knockX=dx/d*N.knock.nearby.speed;e.knockY=dy/d*N.knock.nearby.speed;e.knockTime=N.knock.nearby.time;}}
 const fx={x:n.b.x,y:n.b.y,radius:n.radius,life:N.burst.life};if(namBursts.length>=N.burst.limit)namBursts.shift();namBursts.push(fx);nabFx=fx;
 const i=namCores.indexOf(n);if(i>=0)namCores.splice(i,1);nab=namCores[0]||null;liveVortices=namCores.filter(q=>q.stage==='vortex').length;ringCoreCount=-1;
 if(p.namMythic&&(n.cycle||0)<N.mythic.cycles)scheduleCast({type:'namRepeat',x:n.b.x,y:n.b.y,radius:n.radius*N.mythic.radius,auto:n.auto,damage:n.damage,perUnit:n.perUnit,mass:n.captured,cycle:(n.cycle||0)+1,delay:N.mythic.delay});
 if(ringRank('thermal6'))withCast(n,()=>{const oldSource=damageSource;damageSource='nab';const J=N.thermalJets;for(let i=0;i<J.count;i++){const a=i*Math.PI*2/J.count;addFire(n.b,{x:n.b.x+Math.cos(a)*n.radius,y:n.b.y+Math.sin(a)*n.radius},J.width*(n.auto?CONVERGENCE.namRadius:1),J.duration,J.damage*castFactor(n.auto));}damageSource=oldSource;});
 shake=Math.max(shake,n.auto?N.shake.auto:N.shake.manual);playWeaponSound('nabBoom');
}

function drawPilotAboveNAM(){if(!p||!liveVortices)return;let overlap=false;for(const n of namCores)if(n.stage==='vortex'&&(p.x-n.b.x)**2+(p.y-n.b.y)**2<n.radius*n.radius){overlap=true;break;}if(!overlap)return;ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.translate(W/2+viewShakeX,H/2+viewShakeY);ctx.scale(cameraZoom,cameraZoom);ctx.transform(.866,.5,-.866,.5,0,0);ctx.translate(-p.x,-p.y);drawMachine();ctx.restore();}

function drawSiegeNAM(){
 if(!p)return;ctx.save();if(nabAim){const q=nabTarget(),a=screenPoint(p.x,p.y),b=screenPoint(q.x,q.y),z=1/cameraZoom;relicRadius(b,p.nabRadius,'');ctx.strokeStyle='#b3e2e1';ctx.lineWidth=1.5*z;ctx.beginPath();ctx.moveTo(a.x,a.y-8);ctx.quadraticCurveTo((a.x+b.x)/2,(a.y+b.y)/2-95,b.x,b.y);ctx.stroke();}
 const step=Math.max(1,Math.ceil(namCores.length/(signalQuiet?4:12)));
 for(let i=0;i<namCores.length;i+=step){const n=namCores[i];if(!visible(n.b.x,n.b.y,n.radius+100))continue;
  if(n.stage==='flight'){const t=Math.min(1,n.t/GAME.abilities.nab.flight),s=screenPoint(n.a.x+(n.b.x-n.a.x)*t,n.a.y+(n.b.y-n.a.y)*t);s.y-=Math.sin(t*Math.PI)*(70+(i%3)*22);s.x+=(n.arc||0)*Math.sin(t*Math.PI)*13;ctx.drawImage(relicGlow,s.x-22,s.y-22,44,44);ctx.fillStyle='#dffff4';ctx.beginPath();ctx.arc(s.x,s.y,2.8,0,Math.PI*2);ctx.fill();continue;}
  const s=screenPoint(n.b.x,n.b.y),size=Math.min(190,n.radius*1.5)*(1+Math.sin(elapsed*17+n.id)*.012),lens=relicLensFrames[(Math.floor(elapsed*16)+i*3)%16];ctx.globalAlpha=.85;ctx.drawImage(lens,s.x-n.radius*1.225,s.y-n.radius*.707,n.radius*2.45,n.radius*1.414);ctx.globalAlpha=1;
  const frame=siegeHoleFrames[(Math.floor(elapsed*24)+i*5)%24];ctx.drawImage(frame,s.x-size/2,s.y-size*.49,size,size);const r=n.radius,z=1/cameraZoom;ctx.strokeStyle='#88bfc24a';ctx.lineWidth=z;ctx.beginPath();for(let j=0;j<8;j++){const a=j*Math.PI/4;ctx.ellipse(s.x,s.y,r*1.225,r*.707,0,a,a+.15);}ctx.stroke();
 }
 for(let i=0;i<Math.min(namBursts.length,signalQuiet?2:GAME.abilities.nab.burst.limit);i++){const b=namBursts[i],s=screenPoint(b.x,b.y),t=1-b.life/GAME.abilities.nab.burst.life,r=b.radius*Math.sqrt(Math.max(0,t));ctx.globalAlpha=Math.max(0,1-t);ctx.strokeStyle='#b9e9e4';ctx.lineWidth=Math.max(1,7*(1-t))/cameraZoom;ctx.beginPath();ctx.ellipse(s.x,s.y,r*1.225,r*.707,0,0,Math.PI*2);ctx.stroke();if(t<.23){const d=100*(1-t*3);ctx.drawImage(relicGlow,s.x-d,s.y-d,d*2,d*2);}}
 ctx.restore();
}
function nabTarget(){let q=mouseWorld(mouse.x,mouse.y),dx=q.x-p.x,dy=q.y-p.y,len=Math.hypot(dx,dy),range=p.nabRange*overScale()*weaponReach();if(len>range){q.x=p.x+dx/len*range;q.y=p.y+dy/len*range}return q}
function namPullDuration(){return 2+milestoneSum('NAM','recurrence','pull')+(p?.designNamDuration||0);}
function rebuildRingCores(){const first=namCores[0]?.id??-1;if(ringCoreCount===namCores.length&&ringCoreFirst===first&&ringCoreLive===liveVortices)return;ringCoreCount=namCores.length;ringCoreFirst=first;ringCoreLive=liveVortices;ringCoreGrid.clear();for(const n of namCores){if(n.stage!=='vortex')continue;for(let x=Math.floor((n.b.x-n.radius)/128);x<=Math.floor((n.b.x+n.radius)/128);x++)for(let y=Math.floor((n.b.y-n.radius)/128);y<=Math.floor((n.b.y+n.radius)/128);y++){const key=x*65536+y;let bucket=ringCoreGrid.get(key);if(!bucket)ringCoreGrid.set(key,bucket=[]);bucket.push(n);}}}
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
 const N=GAME.abilities.nab;if(namCores.length>=SIEGE.coreLimit||namCores.filter(n=>!!n.auto===auto).length>=N.coresPerSide)return false;const boost=1+(p.accretionCharge||0),factor=castFactor(auto),radius=p.nabRadius*(auto?CONVERGENCE.namRadius:1),n={stage:'flight',a:{x:p.x,y:p.y},b:ringClampPoint({x:end.x,y:end.y},N.wallInset),t:0,radius,baseRadius:radius,auto,damage:p.nabDamage*combatScale()*boost*factor,perUnit:p.nabPerUnit*combatScale()*boost*factor,captured:mass,cycle,firstUnit:null,linkedCapture:true,id:++nabCastId};namCores.push(n);nab=namCores[0];return true;
}
function updateNabIntake(dt){for(const q of namIntake)if(q.life>0)q.life=Math.max(0,q.life-dt)}
function captureNab__Convergence(){captureRingNAM();const n=nab;if(!n||n.stage!=='vortex')return;if(legendRank('eventHorizon')){const r=Math.min(n.baseRadius*1.45,n.baseRadius*(1+Math.sqrt(n.captured)*.015));if(r>n.radius){n.radius=r;ringCoreCount=-1;}}if(legendRank('tidalLock'))for(let i=hostile.length-1;i>=0;i--){const b=hostile[i];if((b.x-n.b.x)**2+(b.y-n.b.y)**2<=n.radius**2){n.captured+=2;recycle(hostile,i);}}}
function captureNab(){const n=nab;if(!n||n.stage!=='vortex')return;const tidal=p.legendRanks.tidalLock,horizon=p.legendRanks.eventHorizon;p.legendRanks.tidalLock=p.legendRanks.eventHorizon=0;try{captureNab__Convergence();}finally{p.legendRanks.tidalLock=tidal;p.legendRanks.eventHorizon=horizon;}if(tidal){let caught=0;for(let i=hostile.length-1;i>=0;i--){const b=hostile[i];if((b.x-n.b.x)**2+(b.y-n.b.y)**2<=n.radius**2){caught++;recycle(hostile,i);}}if(caught){n.projectileGrowth=(n.projectileGrowth||0)+caught;const g=1+n.projectileGrowth*GAME.legends.tidalLock.growthPerProjectile;n.radius=n.baseRadius*g;n.damage=(n.originalDamage??=n.damage)*g;n.perUnit=(n.originalPerUnit??=n.perUnit)*g;ringCoreCount=-1;}}}
function castConvergenceNAM__base(manual=false){
 if(!hasWeapon('NAM')||manual&&p.nabCd>0)return 0;const N=GAME.abilities.nab,count=Math.min(N.castLimit,p.namCasts||1),base=manual?nabTarget():null,range=p.nabRange*(manual?1:CONVERGENCE.namReach);let fired=0;const targets=[];
 for(let i=0;i<count&&namCores.length<SIEGE.coreLimit;i++){
  let q;if(manual){const M=N.manualSpread,angle=i*M.angle,r=i?Math.min(p.nabRadius*M.maxRadius,Math.sqrt(i)*p.nabRadius*M.step):0;q={x:base.x+Math.cos(angle)*r,y:base.y+Math.sin(angle)*r};}
  else{const prior=p.nabRange;p.nabRange=range;q=denseNamTarget(0);p.nabRange=prior;}
  targets.push(q);const dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy);if(d>range){q.x=p.x+dx/d*range;q.y=p.y+dy/d*range;}if(spawnNam(q,!manual))fired++;
 }
 if(fired){if(manual){p.nabCd=p.nabCooldown;p.accretionCharge=0;ringManualCast('NAM');}playWeaponSound('nabThrow');}return fired;
}
function castConvergenceNAM(manual=false){if(!manual||state!=='play'||drop>0||!p||p.nabCd>0||!nvnCan('NAM')){if(manual&&p&&p.nabCd<=0&&!nvnCan('NAM'))nvnFailure=.6;return 0;}const fired=castConvergenceNAM__base(true);if(fired)nvnPay('NAM');return fired;}
function detonateNab(){const n=nab;if(!n)return;const final=!p.namMythic||n.cycle>=2;detonateConvergenceNAM();if(final&&designNode('namTidalWake')){const N=GAME.abilities.nab;hitCircle(n.b.x,n.b.y,n.radius*N.tidalWake.radius,(n.damage+Math.pow(n.captured,p.massExponent)*N.massDamage*n.perUnit)*N.tidalWake.damage,'nab');}}
function repeatConvergenceNAM__base(j){const N=GAME.abilities.nab;if(namCores.length>=SIEGE.coreLimit||namCores.filter(n=>!!n.auto===j.auto).length>=N.coresPerSide)return;const n={stage:'vortex',a:{x:j.x,y:j.y},b:{x:j.x,y:j.y},t:N.repeat.age,radius:Math.min(j.radius,p.nabRadius*(j.auto?CONVERGENCE.namRadius:1)*N.repeat.radiusCap),baseRadius:j.radius,auto:j.auto,damage:j.damage,perUnit:j.perUnit,captured:j.mass,cycle:j.cycle,firstUnit:null,linkedCapture:true,id:++nabCastId};namCores.push(n);const old=nab;nab=n;captureNab();nab=old||n;ringCoreCount=-1;}
function repeatConvergenceNAM(j){const before=namCores.length;repeatConvergenceNAM__base(j);if(namCores.length>before){const n=namCores.at(-1);n.b.x=j.x;n.b.y=j.y;n.t=0;}}
function drawArsenal(){drawSiegeNAM();drawConvergencePickups();}
