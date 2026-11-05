/* BLK: the weapon's live behavior in one place (consolidated from layered legacy files).
   Path ranks and milestones come from drafting.js / GAME.paths. */
function emitRingBullets(x,y,count,angle,spread,power=1){
 // One volley: capped by the shot budget, then each round gets rifle, fracture and OVR state.
 const B=GAME.abilities.block,n=bullets.length;count=Math.max(0,Math.floor(Math.min(B.maxVolley,count,Math.max(0,SIEGE.shotLimit-n))));
 for(let i=0;i<count;i++){const a=angle+(i-(count-1)/2)*(count>1?spread/(count-1):0),b=bulletPool.pop()||{hits:new Set()};b.hits.clear();
  bullets.push(Object.assign(b,{x,y,vx:Math.cos(a)*B.speed*(p.designSlugSpeed||1),vy:Math.sin(a)*B.speed*(p.designSlugSpeed||1),life:B.life*(p.blkReach||1),reflected:false,damage:p.damage*combatScale()*power*(designNode('blkActivation')?1+GAME.permanentNodes.roots.blkActivation.damage:1),pierce:p.pierce,width:Math.min(B.maxWidth,p.blkWidth*B.widthScale),
   age:0,startX:x,startY:y,generation:0,fractured:false,noFracture:false,ricocheted:false,breach:false,liveOvr:liveOVR.active,liveExited:false}));}
}
function fireRingRifle(){
 const B=GAME.abilities.block,over=p.over>0?GAME.shared.overcharge.multiplier:1,m=siegeMuzzle(),rail=p.vectorRailCharge?B.railDamage:1,start=bullets.length,every=blkExtraRoundEvery(),count=p.count+(every&&(p.blkShots=(p.blkShots||0)+1)%every===0?1:0);emitRingBullets(m.x,m.y,count,aim,Math.min(B.maxSpread,B.spreadPerRound*Math.max(0,count-1)),rail*over);
 for(let i=start;i<bullets.length;i++){bullets[i].pierce=p.pierce+(rail>1?B.railPierce:0);bullets[i].echo=false;}
 p.vectorRailCharge=false;p.rifleFlash=B.muzzleFlash;
 if(p.blkMythic&&rifleEchoes.length<CONVERGENCE.echoLimit)rifleEchoes.push({due:convergenceClock+GAME.paths.postcognitionDelay,angle:aim,count:p.count,spread:Math.min(B.maxSpread,B.spreadPerRound*Math.max(0,p.count-1)),damage:p.damage*combatScale()*rail*over,pierce:p.pierce,width:p.blkWidth});
}
function updateRifleEchoes(real){
 convergenceClock+=real;for(let i=0;i<rifleEchoes.length;){const e=rifleEchoes[i];if(e.due>convergenceClock){i++;continue;}rifleEchoes.splice(i,1);const off=GAME.abilities.block.echo.offset,x=p.x-Math.sin(e.angle)*off,y=p.y+Math.cos(e.angle)*off,start=bullets.length;emitRingBullets(x,y,e.count,e.angle,e.spread,1);for(let j=start;j<bullets.length;j++){const b=bullets[j];b.damage=e.damage;b.pierce=e.pierce;b.echo=true;}p.echoAim=e.angle;p.echoFlash=GAME.abilities.block.echo.flash;}
 p.echoFlash=Math.max(0,(p.echoFlash||0)-real);
}
function hitRifle(e,b,x,y){if(b.reflected)return;const before=e.hp;damageEnemy(e,b.damage*(b.hits.size&&designNode('blkPenetrator')?GAME.abilities.block.penetratorDamage:1),'block',x,y);if(before>e.hp||lastShieldBlocked)designQueueFracture(e,b);}
// Materiel Breach capstone (T25b): an original round that exhausts its pierce keeps flying to its full range at reduced
// damage; the hit set still stops it hitting any enemy twice. Short Division children and ricochets never breach.
// A breached round can still ricochet once (Ricochet Lattice) when its range runs out.
function blkBreach(b){if(b.breach)return true;if(b.generation||b.ricocheted||b.reflected||!designNode('blkMaterielBreach'))return false;b.breach=true;b.pierce=Infinity;b.damage*=GAME.permanentNodes.effects.blkMaterielBreach.damage;return true;}
function designRicochet(b){if(!p||!designNode('blkRicochetLattice')||b.generation||b.ricocheted||b.reflected||!b.breach&&b.hits.size<=b.pierce)return;const R=GAME.abilities.block.ricochet;let best=null,d2=R.radius**2;for(const e of ringList(b.x,b.y,R.radius)){const d=(e.x-b.x)**2+(e.y-b.y)**2;if(e.hp>0&&!b.hits.has(e.id)&&d<d2){best=e;d2=d;}}if(!best)return;const d=Math.sqrt(d2)||1;b.vx=(best.x-b.x)/d*GAME.abilities.block.speed;b.vy=(best.y-b.y)/d*GAME.abilities.block.speed;b.damage*=R.damage;b.life=R.life;b.pierce=b.hits.size;b.ricocheted=true;b.breach=false;b.noFracture=true;}
function designQueueFracture(e,b){
 const r=legendRank('shortDivision'),L=GAME.legends.shortDivision,depth=L.extraGenerations[r],generation=b.generation||0;
 if(designFragments.length>=GAME.abilities.block.fragments.limit||!r||b.noFracture||b.fractured||generation>depth)return;
 b.fractured=true;const ids=[...(b.hits||[])];ids.push(e.id);
 designFragments.push({x:e.x,y:e.y,angle:Math.atan2(b.vy,b.vx),count:L.children[r],damage:b.damage*L.parentDamage[r],generation:generation+1,ids,echo:b.echo,next:0});
}
function designFlushFragments(){
 const F=GAME.abilities.block.fragments,speed=GAME.abilities.block.speed;let budget=F.perFrame;while(designFragments.length&&budget>0&&bullets.length<SIEGE.shotLimit){const j=designFragments[0];while(j.next<j.count&&budget-->0&&bullets.length<SIEGE.shotLimit){const a=j.angle+(j.next-(j.count-1)/2)*F.spread,b=bulletPool.pop()||{hits:new Set()};b.liveOvr=liveOVR.active;b.liveExited=false;b.hits.clear();for(const id of j.ids)b.hits.add(id);Object.assign(b,{x:j.x,y:j.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,life:F.life,damage:j.damage,pierce:0,width:p.blkWidth,generation:j.generation,echo:j.echo,fractured:false,noFracture:false,reflected:false,ricocheted:true,breach:false,age:0,startX:j.x,startY:j.y});bullets.push(b);j.next++;}if(j.next>=j.count)designFragments.shift();else break;}
}
function bulletRockHit(r,ax,ay,bx,by,damage){if(isSpentSpire(r))return false;const h=liveSpire(r);if(h){if(!hitsSpire(r,ax,ay,bx,by,3))return false;hurtSpire(h,damage);return true}return segmentDistSq(r.x,r.y,ax,ay,bx,by)<(solidRadius(r)*.85)**2}
function liveBulletStep(b,dt){
 const result=liveBulletTravel;result.dt=dt;result.x=result.y=0;
 if(!b.liveOvr||!liveOVR.active||b.liveExited)return result;
 const dx=b.x-p.x,dy=b.y-p.y,inBubble=liveBubbleContains(dx,dy);
 if(!inBubble){b.liveExited=true;return result;}
 result.dt=livePlayerDt(dt);if(!chronoActive()){result.x=p.x-liveOVR.x;result.y=p.y-liveOVR.y;}return result;
}
function siegeMuzzle(){const pose=siegePose(),m=relicMuzzles[pose.dir],scale=GAME.presentation.pilotScale*.24,bob=pose.bob*scale;let sx=(m[0]-128)*scale+pose.lean*scale,sy=(m[1]-360)*scale+bob;siegePilotMuzzle.x=p.x+sy+sx/1.73205;siegePilotMuzzle.y=p.y+sy-sx/1.73205;siegePilotMuzzle.sx=sx;siegePilotMuzzle.sy=sy;siegePilotMuzzle.dir=pose.dir;return siegePilotMuzzle;}
function blkExtraRoundEvery(){return milestoneValue('BLK','recurrence','extraRoundEvery',0);}
