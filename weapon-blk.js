/* BLK: the weapon's live behavior in one place (consolidated from layered legacy files).
   Path ranks and milestones come from drafting.js / GAME.paths. */
function emitRingBullets(x,y,count,angle,spread,power=1){
 // One volley: capped by the shot budget, then each round gets rifle, fracture and OVR state.
 const n=bullets.length;count=Math.max(0,Math.floor(Math.min(16,count,Math.max(0,SIEGE.shotLimit-n))));
 for(let i=0;i<count;i++){const a=angle+(i-(count-1)/2)*(count>1?spread/(count-1):0),b=bulletPool.pop()||{hits:new Set()};b.hits.clear();
  bullets.push(Object.assign(b,{x,y,vx:Math.cos(a)*720*(p.designSlugSpeed||1),vy:Math.sin(a)*720*(p.designSlugSpeed||1),life:.65*(p.blkReach||1),reflected:false,damage:p.damage*combatScale()*power,pierce:p.pierce,width:Math.min(2.5,p.blkWidth*.45),
   age:0,startX:x,startY:y,generation:0,fractured:false,noFracture:false,ricocheted:false,liveOvr:liveOVR.active,liveExited:false}));}
}
function fireRingRifle(){
 const m=siegeMuzzle(),rail=p.vectorRailCharge?2.5:1,start=bullets.length,every=blkExtraRoundEvery(),count=p.count+(every&&(p.blkShots=(p.blkShots||0)+1)%every===0?1:0);emitRingBullets(m.x,m.y,count,aim,Math.min(.5,.055*Math.max(0,count-1)),rail*(p.over>0?2:1));
 for(let i=start;i<bullets.length;i++){bullets[i].pierce=p.pierce+(rail>1?2:0);bullets[i].echo=false;}
 p.vectorRailCharge=false;p.rifleFlash=.045;
 if(p.blkMythic&&rifleEchoes.length<CONVERGENCE.echoLimit)rifleEchoes.push({due:convergenceClock+GAME.paths.postcognitionDelay,angle:aim,count:p.count,spread:Math.min(.5,.055*Math.max(0,p.count-1)),damage:p.damage*combatScale()*rail*(p.over>0?2:1),pierce:p.pierce,width:p.blkWidth});
}
function updateRifleEchoes(real){
 convergenceClock+=real;for(let i=0;i<rifleEchoes.length;){const e=rifleEchoes[i];if(e.due>convergenceClock){i++;continue;}rifleEchoes.splice(i,1);const x=p.x-Math.sin(e.angle)*13,y=p.y+Math.cos(e.angle)*13,start=bullets.length;emitRingBullets(x,y,e.count,e.angle,e.spread,1);for(let j=start;j<bullets.length;j++){const b=bullets[j];b.damage=e.damage;b.pierce=e.pierce;b.echo=true;}p.echoAim=e.angle;p.echoFlash=.07;}
 p.echoFlash=Math.max(0,(p.echoFlash||0)-real);
}
function hitRifle(e,b,x,y){if(b.reflected)return;const before=e.hp;damageEnemy(e,b.damage*(b.hits.size&&designNode('blkPenetrator')?1.2:1),'block',x,y);if(before>e.hp||lastShieldBlocked)designQueueFracture(e,b);}
function designRicochet(b){if(!p||!designNode('blkRicochetLattice')||b.generation||b.ricocheted||b.reflected||b.hits.size<=b.pierce)return;let best=null,d2=250**2;for(const e of ringList(b.x,b.y,250)){const d=(e.x-b.x)**2+(e.y-b.y)**2;if(e.hp>0&&!b.hits.has(e.id)&&d<d2){best=e;d2=d;}}if(!best)return;const d=Math.sqrt(d2)||1;b.vx=(best.x-b.x)/d*720;b.vy=(best.y-b.y)/d*720;b.damage*=.35;b.life=.4;b.pierce=b.hits.size;b.ricocheted=true;b.noFracture=true;}
function designQueueFracture(e,b){
 const r=legendRank('shortDivision'),depth=[0,0,1,2][r],generation=b.generation||0;
 if(designFragments.length>=1600||!r||b.noFracture||b.fractured||generation>depth)return;
 b.fractured=true;const ids=[...(b.hits||[])];ids.push(e.id);
 designFragments.push({x:e.x,y:e.y,angle:Math.atan2(b.vy,b.vx),count:[0,2,3,5][r],damage:b.damage*[0,.25,.5,.75][r],generation:generation+1,ids,echo:b.echo,next:0});
}
function designFlushFragments(){
 let budget=120;while(designFragments.length&&budget>0&&bullets.length<SIEGE.shotLimit){const j=designFragments[0];while(j.next<j.count&&budget-->0&&bullets.length<SIEGE.shotLimit){const a=j.angle+(j.next-(j.count-1)/2)*.32,b=bulletPool.pop()||{hits:new Set()};b.liveOvr=liveOVR.active;b.liveExited=false;b.hits.clear();for(const id of j.ids)b.hits.add(id);Object.assign(b,{x:j.x,y:j.y,vx:Math.cos(a)*720,vy:Math.sin(a)*720,life:.5,damage:j.damage,pierce:0,width:p.blkWidth,generation:j.generation,echo:j.echo,fractured:false,noFracture:false,reflected:false,ricocheted:true,age:0,startX:j.x,startY:j.y});bullets.push(b);j.next++;}if(j.next>=j.count)designFragments.shift();else break;}
}
function bulletRockHit(r,ax,ay,bx,by,damage){if(isSpentSpire(r))return false;const h=liveSpire(r);if(h){if(!hitsSpire(r,ax,ay,bx,by,3))return false;hurtSpire(h,damage);return true}return segmentDistSq(r.x,r.y,ax,ay,bx,by)<(solidRadius(r)*.85)**2}
function liveBulletStep(b,dt){
 const result=liveBulletTravel;result.dt=dt;result.x=result.y=0;
 if(!b.liveOvr||!liveOVR.active||b.liveExited)return result;
 const dx=b.x-p.x,dy=b.y-p.y,scale=liveHUDScale(),r=306*scale/Math.max(.01,cameraZoom);
 if(Math.hypot(.866*(dx-dy),.5*(dx+dy))>=r){b.liveExited=true;return result;}
 result.dt=livePlayerDt(dt);if(!chronoActive()){result.x=p.x-liveOVR.x;result.y=p.y-liveOVR.y;}return result;
}
function siegeMuzzle(){const pose=siegePose(),m=relicMuzzles[pose.dir],scale=GAME.presentation.pilotScale*.24,bob=pose.bob*scale;let sx=(m[0]-128)*scale+pose.lean*scale,sy=(m[1]-360)*scale+bob;siegePilotMuzzle.x=p.x+sy+sx/1.73205;siegePilotMuzzle.y=p.y+sy-sx/1.73205;siegePilotMuzzle.sx=sx;siegePilotMuzzle.sy=sy;siegePilotMuzzle.dir=pose.dir;return siegePilotMuzzle;}
function blkExtraRoundEvery(){return milestoneValue('BLK','recurrence','extraRoundEvery',0);}
