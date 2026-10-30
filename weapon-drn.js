/* DRN: the weapon's live behavior in one place (consolidated from layered legacy files).
   Path ranks and milestones come from drafting.js / GAME.paths. */
function beginDroneAim(){cancelAim();mouse.down=false;return deployDrone();}
function buildDroneArt(){if(droneSprite)return;droneSprite=document.createElement('canvas');droneSprite.width=droneSprite.height=80;let g=droneSprite.getContext('2d');g.translate(40,40);for(let i=0;i<4;i++){g.save();g.rotate(i*Math.PI/2);g.fillStyle='#516e78';g.fillRect(10,-4,21,8);g.fillStyle='#bcddd6';g.fillRect(24,-7,7,14);g.fillStyle='#75f8df';g.fillRect(30,-3,4,6);g.restore()}g.fillStyle='#152c36';g.strokeStyle='#a8ded7';g.lineWidth=2;g.beginPath();g.moveTo(0,-15);g.lineTo(15,0);g.lineTo(0,15);g.lineTo(-15,0);g.closePath();g.fill();g.stroke();g.fillStyle='#b9fff4';g.fillRect(-4,-4,8,8);landingScorch=document.createElement('canvas');landingScorch.width=landingScorch.height=200;g=landingScorch.getContext('2d');g.translate(100,100);g.fillStyle='#07070ae0';g.beginPath();for(let i=0;i<16;i++){let a=i*Math.PI/8,r=35+hash(i,91)*12;g.lineTo(Math.cos(a)*r,Math.sin(a)*r)}g.closePath();g.fill();for(let i=0;i<12;i++){let a=i*2.399;g.strokeStyle=i%3?'#492b26':'#b46738';g.lineWidth=i%3?2:1;g.beginPath();g.moveTo(Math.cos(a)*24,Math.sin(a)*24);g.lineTo(Math.cos(a+.1)*55,Math.sin(a+.1)*55);g.lineTo(Math.cos(a)*90,Math.sin(a)*90);g.stroke()}}
function designDroneDamage(dt,micro=false){
 const r=wallRadius()*(micro?.55/(p.designOrbitRadius||1):1),count=Math.max(1,p.drnCount||1),rings=p.drnMythic&&!micro?3:1;
 const damage=p.drnDamage*combatScale()*dt*5*(micro?.5:1)*(micro?p.designMicroPower:p.designOrbitPower);
 const list=ringListInto(drnScratch,p.x,p.y,r*1.65+60),a=(micro?-time*2.5:droneAngle);
 for(let i=0;i<list.length;i++){const e=list[i];if(e.hp<=0||e.captured||e.emerge>0)continue;let hits=0;const theta=Math.atan2(e.y-p.y,e.x-p.x)-a,near=Math.abs(Math.atan2(Math.sin(theta*count),Math.cos(theta*count)))/count,dist=Math.hypot(e.x-p.x,e.y-p.y);for(let j=0;j<rings;j++){const rr=r*(1+j*.32);if(Math.abs(dist-rr)<p.drnWidth+e.r+8&&near<Math.min(Math.PI/count,.15+e.r/Math.max(30,rr)))hits++;}if(hits)damageEnemy(e,damage*hits,'drn',p.x,p.y);}
 list.length=0;
}
function convergenceHunter(){
 const target=selectConvergenceTargets('hp',1,p.drnRange*1.7)[0];if(!target)return false;const a=time*.5+((p.hunterIndex=(p.hunterIndex||0)+1)%Math.max(1,p.drnCount))*Math.PI*2/Math.max(1,p.drnCount),x=p.x+Math.cos(a)*28,y=p.y+Math.sin(a)*28,d=Math.hypot(target.x-x,target.y-y)||1;
 designSnipers.push({x,y,vx:(target.x-x)/d*1000,vy:(target.y-y)/d*1000,life:Math.min(1.5,(d+50)/1000),damage:p.drnDamage*5*combatScale()*p.designSniperPower,hits:new Set()});return true;
}
function designIntercept(){
 if(!p)return;const manual=droneLife>0,micro=autoEnabled('DRN'),rank=designShieldRank(),radius=manual?wallRadius()*(p.drnMythic?1.64:1):wallRadius()*.55/(p.designOrbitRadius||1),enabled=manual&&time<(p.projectileNullUntil||0)||rank&&(manual||micro);
 if(!enabled)return;for(let i=hostile.length-1;i>=0;i--){const b=hostile[i],r=radius+6,inside=(b.x-p.x)**2+(b.y-p.y)**2<=r*r;if(!inside)continue;
  if(rank>=2){const d=Math.hypot(b.vx,b.vy)||1;designReflections.push({x:b.x,y:b.y,vx:-b.vx/d*460,vy:-b.vy/d*460,life:1.5,damage:p.drnDamage*combatScale()*(manual?1:.5),hits:new Set()});if(designReflections.length>1800)designReflections.shift();}recycle(hostile,i);
 }
}
function updateDrone(dt){
 p.drnCd=Math.max(0,p.drnCd-liveCooldownDt(dt));if(droneLife>0){const was=droneLife,active=Math.min(dt,was);droneLife=Math.max(0,was-dt);droneAge+=active;droneAngle+=active*Math.PI*2/2;droneTick+=active;if(droneTick>=.05){designDroneDamage(droneTick);droneTick=0;}if(!droneLife&&designNode('drnConvergentOrbit')){hitCircle(p.x,p.y,wallRadius(),p.drnDamage*combatScale()*.35,'drn');p.designClosingLife=.3;}}
 if(autoEnabled('DRN')){p.microTick=(p.microTick||0)+dt;if(p.microTick>=.08){designDroneDamage(p.microTick,true);p.microTick=0;}}
 designIntercept();
}
function drawAutoDrone(){}

function drawConvergenceDronePreview(){}

function drawDrone(){
 if(!p)return;const modes=[];if(hasWeapon('DRN')&&droneLife<=0)modes.push([28,time*.5,1,.8,false]);if(droneLife>0)modes.push([wallRadius(),droneAngle,p.drnMythic?3:1,1]);if(p.designClosingLife>0)modes.push([wallRadius()*p.designClosingLife/.3,droneAngle,1,1]);if(autoEnabled('DRN'))modes.push([wallRadius()*.55/(p.designOrbitRadius||1),-time*2.5,1,.62]);const z=1/cameraZoom;
 ctx.save();for(const [r,angle,rings,scale,laser=true] of modes){const count=Math.max(1,Math.min(24,p.drnCount||1));for(let j=0;j<rings;j++)for(let i=0;i<count;i++){const a=angle+i*Math.PI*2/count,rr=r*(1+j*.32),q=screenPoint(p.x+Math.cos(a)*rr,p.y+Math.sin(a)*rr),size=19*z*scale;ctx.fillStyle='#e2faff';ctx.beginPath();ctx.ellipse(q.x,q.y,8*z*scale,4*z*scale,0,0,Math.PI*2);ctx.fill();if(laser)siegeBeam(q.x,q.y-22*z*scale,q.x,q.y,2*z*scale);ctx.drawImage(siegeDroneBody,q.x-size/2,q.y-size/2-22*z*scale,size,size);}}ctx.restore();
}




function drnOrbits(){return milestoneValue('DRN','recurrence','orbits',2);}

function resetDrone(){entryHeard=false;const d=GAME.abilities.drone;droneLife=droneAge=droneAngle=droneTick=droneFireTick=0;p.drnDamage=d.damage*(1+.2*rank('drnCore'))*(rank('overclock')?1.5:1);p.drnRange=d.range*(1+.12*rank('drnOptics'))*(1+.04*rank('horizon'))*(rank('autonomy')?1.5:1);p.drnWidth=d.width;p.drnCooldown=d.cooldown*(1-.08*rank('drnCycle'))*(1-.04*rank('convergence'));p.drnCd=0;p.drnDuration=d.duration;p.drnFire=rank('drnPyre')?16:0;p.drnFireDuration=3;buildDroneArt()}



function deployDrone(){if(!hasWeapon('DRN')||state!=='play'||drop>0||p.drnCd>0)return false;drnAim=false;droneLife=drnOrbits()*2;droneAge=droneAngle=droneTick=0;p.drnCd=p.drnCooldown;p.projectileNullUntil=time+.25;designIntercept();playWeaponSound('drnLaunch');return true;}
// Reused candidate buffer for orbit damage (it ran every tick over the whole orbit area and allocated a new array each time).
const drnScratch=[];
