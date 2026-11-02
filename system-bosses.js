/* BOSSES system: live behavior consolidated from layered legacy files.
   Functions named X__Module are former wrapper layers, called in their original nesting order by X. */
function bossWarningDamage(e){const C=GAME.bossCombat;if(p.inv>0||e.bossHit)return;let hit=false;
 if(e.bossKind===0)hit=(p.x-e.x)**2+(p.y-e.y)**2<(e.r*C.chargeHitRadius+p.radius)**2;
 else if(e.bossKind===1){const d=Math.hypot(p.x-e.x,p.y-e.y);hit=d>C.annulusInner-p.radius&&d<C.annulusOuter+p.radius;}
 else for(let i=0;i<C.faultCount;i++){const a=e.bossAngle+i*Math.PI*2/C.faultCount,x=e.x+Math.cos(a)*C.faultRange,y=e.y+Math.sin(a)*C.faultRange;if(segmentDistSq(p.x,p.y,e.x,e.y,x,y)<(C.faultHalfWidth+p.radius)**2)hit=true;}
 if(hit){receivePlayerDamage(e.bossKind===0?C.chargeDamage:C.fieldDamage,false,e.x,e.y);p.inv=C.attackInvulnerable;e.bossHit=true;shake=Math.max(shake,C.hitShake);if(p.hp<=0)finish(false);}
}
function updateSiegeBosses(dt){const C=GAME.bossCombat;
 for(let i=siegeBosses.length-1;i>=0;i--){const e=siegeBosses[i];if(e.hp<=0||e.bossKind<0){siegeBosses.splice(i,1);continue;}if(e.captured)continue;
  if(e.emerge>0){e.emerge=Math.max(0,e.emerge-dt/e.crawlDuration);if(e.emerge===0&&e.hive)e.hive.crawlers=Math.max(0,e.hive.crawlers-1);continue;}
  const dx=p.x-e.x,dy=p.y-e.y,d=Math.hypot(dx,dy)||1;e.hit=Math.max(0,e.hit-dt);e.bossTimer-=dt;markGridDirty(e);
  if(e.bossState==='hunt'){if(d>(e.bossKind===1?C.crownStandOff:C.standOff)){e.x+=dx/d*e.speed*dt;e.y+=dy/d*e.speed*dt;resolveRocks(e,e.r*C.collisionRadius);}if(e.bossTimer<=0&&d<C.attackRange){e.bossState='warn';e.bossTimer=GAME.bosses[e.bossKind].windup;e.bossAngle=Math.atan2(dy,dx);e.bossAX=e.x;e.bossAY=e.y;const q=ringExitPoint(e.x,e.y,e.x+dx/d*C.chargeRange,e.y+dy/d*C.chargeRange);e.bossBX=q.x;e.bossBY=q.y;e.bossHit=false;e.bossAttackId++;}}
  else if(e.bossState==='warn'&&e.bossTimer<=0){e.bossState='strike';e.bossTimer=e.bossKind===0?C.chargeStrikeSeconds:C.strikeSeconds;bossWarningDamage(e);if(e.bossKind===1){for(let j=0;j<C.radialShots&&hostile.length<GAME.enemyCombat.hostileLimit;j++){const a=j*Math.PI/(C.radialShots/2)+e.bossAngle;hostile.push({x:e.x+Math.cos(a)*C.radialOrigin,y:e.y+Math.sin(a)*C.radialOrigin,vx:Math.cos(a)*C.radialSpeed,vy:Math.sin(a)*C.radialSpeed,life:C.radialLife,age:0});}}if(e.bossKind===2){for(let j=0;j<C.replicationCount&&!designFinalBoss&&spawnBudget>0&&enemies.length<SWARM_LIMIT;j++){makeEnemy();const q=enemies.at(-1),a=j*C.replicationAngle;Object.assign(q,{x:e.x+Math.cos(a)*C.replicationRadius,y:e.y+Math.sin(a)*C.replicationRadius,emerge:0});markGridDirty(q);spawnBudget--;}}}
  else if(e.bossState==='strike'){if(e.bossKind===0){const f=Math.max(0,Math.min(1,1-e.bossTimer/C.chargeStrikeSeconds));e.x=e.bossAX+(e.bossBX-e.bossAX)*f;e.y=e.bossAY+(e.bossBY-e.bossAY)*f;}bossWarningDamage(e);if(e.bossTimer<=0){e.bossState='recover';e.bossTimer=e.bossKind===0?C.chargeRecovery:C.recovery;}}
  else if(e.bossState==='recover'&&e.bossTimer<=0){e.bossState='hunt';e.bossTimer=C.huntDelay;}
  if(d<e.r+p.radius&&p.inv<=0){receivePlayerDamage(C.contactDamage,false,e.x,e.y);p.inv=C.contactInvulnerable;if(p.hp<=0)finish(false);}
 }
}



function spawnSiegeBoss(kind=0,source=null){
 if(siegeBosses.filter(e=>e.hp>0).length>=SIEGE.bossLimit||enemies.length>=SWARM_LIMIT)return null;
 const n=enemies.length;makeEnemy(true,source);if(enemies.length===n)return null;const e=enemies.at(-1);e.bossKind=kind;e.elite=false;e.reflector=false;e.auraMask=0;e.ringAuraMask=0;e.ringImmune='';const def=GAME.bosses[kind];e.r=def.radius;e.hp=e.maxHp=def.hp*enemyHealthScale();e.speed=e.baseSpeed=def.speed;e.bossState='hunt';e.bossTimer=GAME.bossCombat.initialDelay;e.bossAngle=0;e.bossHit=false;e.bodyScale=1;e.giant=0;e.bossAttackId=0;
 if(source){e.x=source.x+GAME.bossCombat.spawnX;e.y=source.y+GAME.bossCombat.spawnY;e.hive=hives.get(hiveKey(source));e.emerge=1;e.crawlDuration=GAME.bossCombat.emergeSeconds;e.crawlSide=0;if(e.hive)e.hive.crawlers++;}
 siegeBosses.push(e);bossSpawned=true;pickupNotice=['BREAKER / HEAVY CONTACT','CROWN / SIEGE CONTACT','WEAVER / REPLICATION CONTACT'][kind];pickupNoticeUntil=elapsed+GAME.bossCombat.noticeSeconds;markGridDirty(e);
 e.prime=false;e.reflector=true;e.shieldAngle=Math.atan2(p.y-e.y,p.x-e.x);e.shieldMax=e.shieldHP=e.maxHp*(kind===1?GAME.bossCombat.crownShield:GAME.bossCombat.shield);e.shieldLastHit=GAME.bossCombat.initialShieldLastHit;e.shieldBrokenUntil=-1;shieldEnemies.push(e);allowCommander=true;assignAuraBase(e,kind===2?AURA.INTERDICT|AURA.SANCTUM|(roundElapsed()>=GAME.round.watcherAt?AURA.NULL:0):roundElapsed()>=GAME.round.watcherAt?AURA.ANCHOR|AURA.SANCTUM|AURA.NULL:AURA.FRENZY|AURA.SANCTUM);allowCommander=false;e.elite=false;
  const count=Math.min(GAME.bossCombat.escortLimit,GAME.bossCombat.escortBase+Math.floor(roundElapsed()/GAME.bossCombat.escortGrowthSeconds)*GAME.bossCombat.escortGrowth);spawningEscort=true;for(let i=0;i<count&&enemies.length<SWARM_LIMIT;i++){const n=enemies.length;makeEnemy();if(enemies.length===n)break;const q=enemies.at(-1);configureProbe(q,GAME.bossCombat.escortTypes[i%GAME.bossCombat.escortTypes.length],true,i<Math.min(GAME.bossCombat.primeEscorts,Math.floor(roundElapsed()/GAME.bossCombat.primeEscortSeconds))&&primeUnits.length<CONVERGENCE.primeLimit);const a=i*GAME.bossCombat.replicationAngle,r=GAME.bossCombat.escortRadius+Math.sqrt(i)*GAME.bossCombat.escortSpacing;q.x=e.x+Math.cos(a)*r;q.y=e.y+Math.sin(a)*r;q.emerge=0;markGridDirty(q);}spawningEscort=false;
 if(bossMusicStinger){bossStingerActive=true;bossMusicStinger.currentTime=0;bossMusicStinger.volume=.28*(meta.settings.musicVolume??.8);bossMusicStinger.play()?.catch(()=>{});}return e;}

function beginCataclysm(){
 if(!designFinalDefeated)return false;$('upgrade-bank').classList.add('hidden');$('upgrade-bank').disabled=true;levelQueueActive=false;offerSerial++;
 if(state==='play')settleSiegeDeaths(Infinity);
 if(state!=='play')return false;
 buildRingFinale();for(const [id,loot] of ringNabLoot)if(loot.value>0)ringBaseGem(loot.x,loot.y,loot.value,id,loot.units);ringNabLoot.clear();
 let entered=false;
 if(state==='play'){
  cancelAim();droneLife=0;clrBeam=null;swpAutoFx=drnAutoFx=0;mouse.down=false;for(const k of Object.keys(keys))keys[k]=false;finaleKills=0;finaleXP=0;cachePlanetSwarm();for(const e of enemies){if(e.hp<=0)continue;damageEnemy(e,Infinity,'cataclysm');finaleKills++;finaleXP+=enemyXP(e);e.captured=false}kills+=finaleKills;absorbExperience(finaleXP+gems.reduce((v,g)=>v+g.value,0));while(enemies.length)enemyPool.push(enemies.pop());while(bullets.length)bulletPool.push(bullets.pop());while(particles.length)particlePool.push(particles.pop());while(gems.length)gemPool.push(gems.pop());hostile.length=0;gemCells.clear();clearSpatialGrid();fireZones.length=0;pathField=nab=nabFx=strike=sliceEffect=null;finaleTime=0;finaleStage=0;state='finale';sceneDirty=true;for(const id of ['hud','foot','notice','pause','up','paused','ability-dock'])$(id).classList.add('hidden');floorCtx.save();floorCtx.setTransform(1,0,0,1,0,0);floorCtx.fillStyle='#02050c';floorCtx.fillRect(0,0,floorCanvas.width,floorCanvas.height);floorCtx.restore();giantCount=0;showPerf=false;$('performance').classList.add('hidden');if(gpuSwarm)gpuSwarm.clear(gpuSwarm.COLOR_BUFFER_BIT);playWeaponSound('nabLand');
  entered=true;
 }
 ringShadows.length=ringAftershocks.length=ringPulses.length=0;
 return entered;
}

function buildRingFinale(){
 if(siegeFinalSurface)return;siegeFinalSurface=relicCanvas(1400,1000);const g=siegeFinalSurface.getContext('2d');g.translate(700,340);g.scale(.37,.37);g.transform(.866,.43,-.866,.43,0,0);
 // Oblique exterior, with depth beneath the machine platform.
 g.drawImage(siegeExterior,-5000,-5000,10000,10000);g.save();g.translate(95,95);g.fillStyle='#1a3037';g.beginPath();g.arc(0,0,1370,0,Math.PI*2);g.fill();g.restore();g.drawImage(siegeSurface,-1400,-1400,2800,2800);g.drawImage(ringArt[3],-1500,-1500,3000,3000);
 // Irregular fracture cells follow nearest-seed regions; no rectangular tile grid.
 const seeds=[];for(let i=0;seeds.length<44&&i<500;i++){const q=[24+hash(i+901,17)*1352,20+hash(i+407,71)*960];if(seeds.every(a=>(a[0]-q[0])**2+(a[1]-q[1])**2>10000))seeds.push(q);}
 for(let index=0;index<seeds.length;index++){
  const seed=seeds[index];let hull=[[0,0],[1400,0],[1400,1000],[0,1000]];
  for(let k=0;k<seeds.length&&hull.length;k++){if(k===index)continue;const other=seeds[k],nx=other[0]-seed[0],ny=other[1]-seed[1],mx=(seed[0]+other[0])/2,my=(seed[1]+other[1])/2,next=[];
   for(let j=0;j<hull.length;j++){const a=hull[j],b=hull[(j+1)%hull.length],da=(a[0]-mx)*nx+(a[1]-my)*ny,db=(b[0]-mx)*nx+(b[1]-my)*ny;if(da<=0)next.push(a);if((da<=0)!==(db<=0)){const t=da/(da-db);next.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}}hull=next;
  }
  if(hull.length<3)continue;const pts=[];
  for(let edge=0;edge<hull.length;edge++){const a=hull[edge],b=hull[(edge+1)%hull.length],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1;for(const f of [.04,.38,.66,.96]){const cut=2+(f===.38||f===.66?hash(index,edge*4+f)*12:0);pts.push([a[0]+dx*f-dy/len*cut,a[1]+dy*f+dx/len*cut]);}}
  const left=Math.max(0,Math.floor(Math.min(...pts.map(q=>q[0])))),top=Math.max(0,Math.floor(Math.min(...pts.map(q=>q[1])))),right=Math.min(1400,Math.ceil(Math.max(...pts.map(q=>q[0])))),bottom=Math.min(1000,Math.ceil(Math.max(...pts.map(q=>q[1])))),c=relicCanvas(right-left+2,bottom-top+2),cg=c.getContext('2d');cg.translate(-left,-top);siegePolygon(cg,pts);cg.clip();cg.drawImage(siegeFinalSurface,0,0);siegeFinalChunks.push({art:c,x:left,y:top,cx:(left+right)/2,cy:(top+bottom)/2,points:pts,seed:hash(index,71)});
 }
}
function drawCataclysm(){
 ctx=mainCtx;ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);ctx.drawImage(starArt,0,0,W,H);
 const t=finaleTime,launch=Math.max(0,t-3.2),pull=Math.min(1,t/3.2),zoom=t<3.2?1.12-.055*t:Math.max(.24,.944/(1+launch*.35)),worldY=H*.26+launch*H*.095,worldX=W*.51-launch*W*.018,worldW=W*1.15*zoom,worldH=worldW/1.4;
 ctx.save();ctx.globalAlpha=Math.max(0,1-Math.max(0,t-6.3)/3.5);if(t<3.2)ctx.drawImage(siegeFinalSurface,worldX-worldW/2,worldY,worldW,worldH);else{
  const scale=worldW/1400;for(const piece of siegeFinalChunks){const dx=piece.cx-700,dy=piece.cy-340,d=Math.hypot(dx,dy)||1,push=launch*(15+piece.seed*45)+launch*launch*18,x=worldX-worldW/2+piece.cx*scale+dx/d*push,y=worldY+piece.cy*scale+dy/d*push*.45+launch*launch*(10+piece.seed*13);ctx.save();ctx.translate(x,y);ctx.rotate((piece.seed-.5)*launch*.38);ctx.scale(1,Math.max(.25,1-launch*.07*(.5+piece.seed)));const depth=(55+piece.seed*70)*scale;for(let edge=0;edge<piece.points.length;edge++){const a=piece.points[edge],b=piece.points[(edge+1)%piece.points.length],ax=(a[0]-piece.cx)*scale,ay=(a[1]-piece.cy)*scale,bx=(b[0]-piece.cx)*scale,by=(b[1]-piece.cy)*scale;siegePolygon(ctx,[[ax,ay],[bx,by],[bx,by+depth],[ax,ay+depth]],edge%3?'#253d45':'#526369','#101f27');if(edge%3===0)line(ax,ay+depth*.6,bx,by+depth*.6,'#7faeac88',Math.max(.5,scale));}ctx.drawImage(piece.art,(piece.x-piece.cx)*scale,(piece.y-piece.cy)*scale,piece.art.width*scale,piece.art.height*scale);if(launch<1.8){ctx.globalAlpha*=Math.max(0,1-launch/1.8);ctx.lineWidth=1.5;siegePolygon(ctx,piece.points.map(q=>[(q[0]-piece.cx)*scale,(q[1]-piece.cy)*scale]),null,'#c3eee3');}ctx.restore();}
 }ctx.restore();
 const originX=W*.5,originY=H*.55,px=t<3.2?originX:originX+Math.min(W*.32,launch*launch*W*.018),py=t<3.2?originY:originY-Math.min(H*.66,launch*launch*H*.024);
 // Power is visibly drawn into the pilot from every part of the machine.
 if(t<3.7){ctx.save();for(let j=0;j<36;j++){const a=j*2.399,cycle=(elapsed*.8+j*.071)%1,r=(1-cycle)*(160+hash(j,801)*Math.min(W,H)*.5),x=originX+Math.cos(a)*r,y=originY+Math.sin(a)*r*.48;ctx.globalAlpha=(.25+pull*.6)*cycle;line(x,y,originX+(x-originX)*.75,originY+(y-originY)*.75,'#aee5e3',1+pull*2);}ctx.restore();}
 const radius=t<3.2?40+Math.pow(pull,3)*155:Math.max(28,170-launch*34);ctx.globalAlpha=t<3.2?.5+pull*.5:1;ctx.drawImage(relicGlow,px-radius,py-radius,radius*2,radius*2);ctx.globalAlpha=1;
 if(launch>0){const worldOriginY=originY+launch*H*.1,thickness=Math.max(6,30-launch*3);const trailX=originX-px,trailY=worldOriginY-py,trailLength=Math.hypot(trailX,trailY)||1;ctx.save();ctx.translate(px,py+7);ctx.rotate(Math.atan2(trailY,trailX));ctx.drawImage(siegeBeamStamp,0,-thickness*2.5,trailLength,thickness*5);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(trailLength,-thickness*1.2);ctx.lineTo(trailLength,thickness*1.2);ctx.closePath();const jet=ctx.createLinearGradient(0,0,trailLength,0);jet.addColorStop(0,'#e3fff3d9');jet.addColorStop(.3,'#8bdde99c');jet.addColorStop(1,'#397ba311');ctx.fillStyle=jet;ctx.fill();ctx.restore();ctx.drawImage(relicGlow,originX-150,worldOriginY-90,300,180);
  // Structural fragments are individually oblique, irregular, and move in depth.
  let budget=signalQuiet?24:56;for(let j=0;j<budget;j++){const a=j*2.399,speed=30+hash(j,924)*180,r=launch*speed,x=worldX+Math.cos(a)*r,y=worldY+worldH*.35+Math.sin(a)*r*.35+launch*launch*(12+hash(j,643)*7),size=(9+hash(j,61)*24)*Math.max(.3,zoom);ctx.save();ctx.translate(x,y);ctx.rotate(a+launch*(j%2?1:-1)*.35);ctx.globalAlpha=Math.max(0,1-launch/6);ctx.drawImage(rockChip,-size,-size*.5,size*2,size);ctx.restore();}
  const rr=launch*Math.max(W,H)*.32;ctx.save();ctx.globalAlpha=Math.max(0,1-launch/2.3);ctx.strokeStyle='#b7ede3';ctx.lineWidth=Math.max(1,12-launch*4);ctx.beginPath();ctx.ellipse(worldX,worldY+worldH*.35,rr,rr*.34,0,0,Math.PI*2);ctx.stroke();ctx.restore();
 }
 const body=machineFrames[0];if(body){const scale=t<3.2?1.15:Math.max(.35,1.15-launch*.11);ctx.save();ctx.translate(px,py);ctx.rotate(launch>0?.42:0);ctx.scale(scale,scale);ctx.drawImage(body,-38,-90,76,100);ctx.restore();}
 if(t>=3.2&&t<3.42){ctx.globalAlpha=(1-(t-3.2)/.22)*.7;ctx.fillStyle='#d9fff4';ctx.fillRect(0,0,W,H);ctx.globalAlpha=1;}
 ctx.textAlign='left';ctx.font='600 12px NMB';ctx.fillStyle='#bcdfd8';ctx.fillText(t<3.2?'ACCUMULATED ENERGY / CRITICAL':t<6?'MACHINE INTEGRITY / LOST':'TRAJECTORY / BEYOND',W*.07,H*.12);ctx.font='500 10px NMB';ctx.fillStyle='#7bacae';ctx.fillText(t<3.2?'THE STRUCTURE RESPONDS.':'ORIGIN UNKNOWN. PURPOSE UNKNOWN.',W*.07,H*.12+22);ctx.restore();
}
function updateFinale(dt){finaleTime+=dt;if(finaleTime>=3.2&&finaleStage===0){finaleStage=1;playWeaponSound('nabBoom');}if(finaleTime>=3.5&&finaleStage===1){finaleStage=2;playWeaponSound('slice');}if(finaleTime>=GAME.round.finaleSeconds&&!finaleComplete){finaleComplete=true;finish(true);$('endtag').textContent='ASCENSION COMPLETE';}}
function updateRound(dt){runClock+=dt;if(designFinalDefeated){beginCataclysm();return true;}if(runClock>=GAME.round.duration&&!designFinalBoss)designSpawnFinal();return false;}
