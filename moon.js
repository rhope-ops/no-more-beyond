/* Lunar field pass. One shared clock; fixed caps for every activation and effect. */
function toggleDeveloperPause(){
 // Steps run in the order the former wrapper layers ran.
 toggleDeveloperPauseBase();
 toggleDeveloperPauseAfterRing();
}

let developerPaused=false,displayDps=0,dpsHudClock=0,moonHudTick=0,castSweepTimer=0,castNamTimer=0;
const namCores=[],namBursts=[],sweepEchoes=[],readyNotices=[],readyPrevious=new Float64Array(5),dockRefs=[];
const dockValues=new Float64Array(5),dockMaximum=new Float64Array(5),dockNames=['SWP','SLC','NAM','DRN','CLR'];
const clusterBins=new Uint16Array(1024),drnCones=new Float64Array(24),droneVectors=new Float64Array(32),hunterCos2=new Float64Array(6),targetScores=new Float64Array(12);
let automaticBurstUsed=false,liveVortices=0;
let coneCount=0,droneDamageClock=0,droneDamagePhase=0;
function toggleDeveloperPauseBase(){developerPaused=!developerPaused;$('developer-pause').classList[developerPaused?'remove':'add']('hidden');document.documentElement.setAttribute('data-developer-pause',developerPaused?'true':'false');if(!developerPaused){for(const key in keys)keys[key]=false;mouse.down=false;cancelAim();}last=performance.now();frameAccumulator=0;}
function resetMoon(){developerPaused=false;displayDps=dpsHudClock=moonHudTick=castSweepTimer=castNamTimer=0;namCores.length=namBursts.length=sweepEchoes.length=readyNotices.length=0;readyPrevious.fill(0);liveVortices=0;droneDamageClock=droneDamagePhase=0;$('developer-pause').classList.add('hidden');document.documentElement.setAttribute('data-developer-pause','false');}
function inCone(x,y,ax,ay,ux,uy,range,cos2){const dx=x-ax,dy=y-ay,d2=dx*dx+dy*dy,dot=dx*ux+dy*uy;return d2<=range*range&&dot>=0&&dot*dot+1e-8>=d2*cos2;}
function hitCone(ax,ay,ux,uy,range,half,damage,kind){const c=Math.cos(half),c2=c*c,r2=range*range,list=enemies;let hits=0,removed=0;for(let j=0;j<list.length;j++){const e=list[j];if(e.hp<=0||e.captured||e.emerge>0)continue;const x=e.x-ax,y=e.y-ay,d2=x*x+y*y,dot=x*ux+y*uy;if(d2>r2||dot<0||dot*dot+1e-8<d2*c2)continue;damageEnemy(e,damage,kind,ax,ay);e.lastHit=kind;e.hit=.1;hits++;}for(const h of hives.values()){if(h.destroyed)continue;if(inCone(h.r.x,h.r.y,ax,ay,ux,uy,range+h.r.r,c2))hurtSpire(h,damage,kind);}return hits;}
function drawCone(ax,ay,ux,uy,range,half,fill,stroke){const a=Math.atan2(uy,ux);ctx.fillStyle=fill;ctx.strokeStyle=stroke;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(ax,ay);ctx.arc(ax,ay,range,a-half,a+half);ctx.closePath();ctx.fill();ctx.stroke();}
function rarityCopies(t){return Math.max(1,GAME.rarityNicks.indexOf(t.name)+1);}
function addCasts(kind,t){const key=kind==='swp'?'swpCasts':'namCasts';p[key]=Math.min(8,(p[key]||1)+rarityCopies(t));}
EXTRA_UPGRADES.push(
 {id:'castSweep',name:'Stochastic bombardment',nick:'SWP Auto-cast',requires:()=>!p.castSweep||p.swpCasts<8,description:'First card unlocks random periodic sweeps. Further cards add 1–6 simultaneous SWP activations by rarity, up to 8. Manual sweeps share this count. Separate from highest-HP Auto-target.',apply:t=>{if(!p.castSweep){p.castSweep=true;castSweepTimer=.4;}else addCasts('swp',t);}},
 {id:'castNam',name:'Gravitic constellation',nick:'NAM Auto-cast',requires:()=>!p.castNam||p.namCasts<8,description:'First card unlocks periodic throws at dense nearby clusters. Further cards add 1–6 simultaneous NAM activations by rarity, up to 8. Manual throws share this count.',apply:t=>{if(!p.castNam){p.castNam=true;castNamTimer=.5;}else addCasts('nam',t);}},
 {id:'drnCount',name:'Satellite constellation',nick:'DRN Count',requires:()=>p.drnCount<8,description:'Deploy 1–6 additional orbiting drones per R activation by rarity. Maximum 8.',apply:t=>p.drnCount=Math.min(8,p.drnCount+rarityCopies(t))}
);
function updateAbilityDock(dt){if(!p)return;moonHudTick+=dt;const values=dockValues,max=dockMaximum,names=dockNames;values[0]=Math.max(0,100-laserEnergy)/100*p.sweepCooldown;values[1]=p.dash;values[2]=p.nabCd;values[3]=p.drnCd;values[4]=p.pathCd;max[0]=p.sweepCooldown;max[1]=p.dashCooldown;max[2]=p.nabCooldown;max[3]=p.drnCooldown;max[4]=p.pathCooldown;for(let i=0;i<5;i++){if(readyPrevious[i]>.00001&&values[i]<=.00001){if(readyNotices.length>=5)readyNotices.shift();readyNotices.push({name:names[i],life:.85});}readyPrevious[i]=values[i];}for(let i=readyNotices.length-1;i>=0;i--){readyNotices[i].life-=dt;if(readyNotices[i].life<=0)readyNotices.splice(i,1);}if(moonHudTick<.08)return;moonHudTick%=.08;for(let i=0;i<dockRefs.length;i++){const r=dockRefs[i],root=r.root,k=names[i],v=Math.max(0,values[i]),owned=typeof hasWeapon!=='function'||hasWeapon(k),cost=typeof nvnCost==='function'?nvnCost(k):0,afford=typeof nvnCan!=='function'||nvnCan(k),cd=typeof nvnCooldown==='function'?nvnCooldown(k):v,ready=owned&&(typeof nvnUsable==='function'?nvnUsable(k):v<=0),auto=typeof autoEnabled==='function'&&autoEnabled(k);const width=owned?(100*(1-Math.min(1,v/max[i])))+'%':'0%',time=!owned?'LOCK':cost&&!afford&&cd<=0?'NVN '+cost:v>0?v.toFixed(1):'RDY',label=k+' / '+(!owned?'locked':cd>0?cd.toFixed(1)+' seconds':ready?'ready':'insufficient NVN');hudSet(r.bar,'w',width,x=>r.bar.style.width=x);hudSet(r.time,'t',time,x=>r.time.textContent=x);hudSet(root,'locked',owned?'false':'true',x=>root.setAttribute('data-locked',x));hudSet(root,'auto',auto?'true':'false',x=>root.setAttribute('data-auto',x));hudSet(root,'ready',String(ready),x=>root.setAttribute('data-ready',x));hudSet(root,'low',String(owned&&cost>0&&!afford),x=>root.setAttribute('data-resource-low',x));hudSet(root,'aria',label,x=>root.setAttribute('aria-label',x));const hint=root.children[4];if(hint)hudSet(hint,'h',DOCK_HINTS[k]||'',x=>hint.textContent=x);}}const DOCK_HINTS={SWP:'RMB POINT',SLC:'SPACE',NAM:'Q',DRN:'PRESS R',CLR:'2× LMB + HOLD'};


function denseNamTarget(ordinal=0){const range=p.nabRange*weaponReach(),cell=range/16,bins=clusterBins;if(ordinal===0){bins.fill(0);for(const e of enemies){if(e.hp<=0||e.captured||e.emerge>0)continue;const dx=e.x-p.x,dy=e.y-p.y;if(dx*dx+dy*dy>range*range)continue;const x=Math.floor(dx/cell)+16,y=Math.floor(dy/cell)+16;if(x>=0&&x<32&&y>=0&&y<32)bins[y*32+x]++;}}let chosen=528,score=-1;for(let y=1;y<31;y++)for(let x=1;x<31;x++){const dx=(x-15.5)*cell,dy=(y-15.5)*cell;if(dx*dx+dy*dy>range*range)continue;let sum=0;for(let yy=-1;yy<=1;yy++)for(let xx=-1;xx<=1;xx++)sum+=bins[(y+yy)*32+x+xx];if(sum>score){score=sum;chosen=y*32+x;}}const cx=chosen%32,cy=Math.floor(chosen/32),mask=Math.min(16,Math.ceil(p.nabRadius*weaponReach()/cell));for(let yy=-mask;yy<=mask;yy++)for(let xx=-mask;xx<=mask;xx++){const x=cx+xx,y=cy+yy;if(x>=0&&x<32&&y>=0&&y<32)bins[y*32+x]=0;}return{x:p.x+(cx-15.5)*cell,y:p.y+(cy-15.5)*cell};}

const randomSweepTargets=[];
function randomSweepVolley(count){randomSweepTargets.length=0;let seen=0;for(const e of enemies){if(e.hp<=0||e.captured||e.emerge>0||!autoVisible(e))continue;seen++;if(randomSweepTargets.length<count)randomSweepTargets.push(e);else{const slot=Math.floor(Math.random()*seen);if(slot<count)randomSweepTargets[slot]=e;}}for(const target of randomSweepTargets){const range=p.sweepRange*weaponReach(),angle=Math.random()*Math.PI*2,dx=Math.cos(angle)*range/2,dy=Math.sin(angle)*range/2;spawnSweeps({x:target.x-dx,y:target.y-dy},{x:target.x+dx,y:target.y+dy},1);}const fired=randomSweepTargets.length>0;randomSweepTargets.length=0;return fired;}
function updateMoonCasts(dt){for(let i=sweepEchoes.length-1;i>=0;i--){const s=sweepEchoes[i],lo=Math.min(1,s.t);s.last=s.t;s.t+=dt/.12;const hi=Math.min(1,s.t);if(lo===0){hitSegment(s.a.x,s.a.y,s.b.x,s.b.y,s.width,sweepDamage(),'sweep');}if(s.t>1.35){if(p.sweepFire>0)addFire(s.a,s.b,s.width,p.fireDuration,p.sweepFire);sweepEchoes.splice(i,1);}}if(p.castSweep){castSweepTimer-=dt;if(castSweepTimer<=0&&!automaticBurstUsed){const fired=randomSweepVolley(p.swpCasts);castSweepTimer=fired?p.sweepCooldown:.4;if(fired){laserEnergy=0;automaticBurstUsed=true;playWeaponSound('sweep');}}}if(p.castNam){castNamTimer-=dt;if(castNamTimer<=0&&!automaticBurstUsed){if(namCores.length===0){automaticBurstUsed=true;for(let i=0;i<p.namCasts;i++)spawnNam(denseNamTarget(i));p.nabCd=p.nabCooldown;playWeaponSound('nabThrow');}castNamTimer=p.nabCooldown;}}}
function installMoon(){
 $('start').onclick=start;$('again').onclick=start;
 
 const links=EXTRA_UPGRADES.find(u=>u.id==='drnAutoLinks');links.description='One more hunter target and one more drone deployed by R; maximum 6 hunter targets / 8 drones.';links.apply=()=>{p.drnAutoLinks++;p.drnCount=Math.min(8,p.drnCount+1);};
 const swpCard=EXTRA_UPGRADES.find(u=>u.id==='autoSweep');swpCard.nick='SWP Auto-target';swpCard.description='Periodically splits one finite damage budget among the highest-HP visible enemies. Independent of random Auto-cast and its activation count. Manual sweep remains.';
 selectAutoTargets=function(kind,limit){const selected=autoTargets,scores=targetScores,list=enemies,px=p.x,py=p.y,vx=.866*cameraZoom,vy=.5*cameraZoom,hw=W/2,hh=H/2,width=W,height=H;selected.length=0;let ranged=false;if(kind==='drn')for(let j=0;j<list.length;j++){const e=list[j];if(e.type!==4||e.hp<=0||e.captured||e.emerge>0||Math.hypot(e.x-px,e.y-py)>Math.min(500,p.drnRange*1.7))continue;const dx=e.x-px,dy=e.y-py,x=hw+vx*(dx-dy),y=hh+vy*(dx+dy);if(x>=0&&x<=width&&y>=0&&y<=height){ranged=true;break;}}for(let j=0;j<list.length;j++){const e=list[j];if(e.hp<=0||e.captured||e.emerge>0||ranged&&e.type!==4||kind==='drn'&&Math.hypot(e.x-px,e.y-py)>Math.min(500,p.drnRange*1.7))continue;const dx=e.x-px,dy=e.y-py,x=hw+vx*(dx-dy),y=hh+vy*(dx+dy);if(x<0||x>width||y<0||y>height)continue;const score=kind==='swp'?e.hp:-(dx*dx+dy*dy);let i=0;while(i<selected.length&&(score<scores[i]||score===scores[i]&&e.id>selected[i].id))i++;if(i>=limit)continue;for(let k=Math.min(selected.length,limit-1);k>i;k--){selected[k]=selected[k-1];scores[k]=scores[k-1];}selected[i]=e;scores[i]=score;if(selected.length>limit)selected.length=limit;}return selected.length;};
 
 
 const oldPause=togglePause;togglePause=function(){if(!developerPaused)oldPause();};$('pause').onclick=togglePause;$('resume').onclick=togglePause;
 
 cancelCLR=function(){clrWindup=0;};
 
 
 
 
 
 
 
 captureNab=function(){const n=nab;if(!n||n.stage!=='vortex')return;const list=enemies,bx=n.b.x,by=n.b.y,r2=n.radius*n.radius;let count=0;for(let i=0;i<list.length;i++){const e=list[i];if(e.hp<=0||e.captured||e.reflector)continue;const dx=e.x-bx,dy=e.y-by,d2=dx*dx+dy*dy;if(d2>r2)continue;const d=Math.sqrt(d2);e.nabDirX=d>1?dx/d:Math.cos(e.id);e.nabDirY=d>1?dy/d:Math.sin(e.id);snapshotNabIntake(e,n);if(e.emerge>0&&e.hive)e.hive.crawlers=Math.max(0,e.hive.crawlers-1);e.emerge=0;unlinkGrid(e);e.captured=true;e.nabOwner=n.id;e.x=bx;e.y=by;n.captured++;count++;}pullMetrics.captured+=count;};
 
 const oldUpdateArsenal=updateArsenal;
 updateArsenal=function(dt){automaticBurstUsed=false;if(nab&&!namCores.includes(nab))namCores.push(nab);for(let i=namBursts.length-1;i>=0;i--){namBursts[i].life-=dt;if(namBursts[i].life<=0)namBursts.splice(i,1);}nabFx=null;nab=null;oldUpdateArsenal(dt);for(let i=namCores.length-1;i>=0;i--){const n=namCores[i];nab=n;n.t+=dt;if(n.stage==='flight'&&n.t>=GAME.abilities.nab.flight){n.stage='vortex';n.t=0;captureNab();playWeaponSound('nabLand');}else if(n.stage==='vortex'){n.captureTick=(n.captureTick||0)+dt;if(n.captureTick>=.05){n.captureTick%=.05;captureNab();}if(n.t>=GAME.abilities.nab.pullDuration){detonateNab();}}}nab=namCores[0]||null;nabFx=namBursts[0]||null;liveVortices=0;for(const core of namCores)if(core.stage==='vortex')liveVortices++;updateMoonCasts(dt);updateAbilityDock(dt);};
 const oldDetonate=detonateNab;detonateNab=function(){const n=nab;if(!n)return;oldDetonate();if(nabFx){if(namBursts.length>=8)namBursts.shift();namBursts.push(nabFx);}const i=namCores.indexOf(n);if(i>=0)namCores.splice(i,1);nab=namCores[0]||null;};
 
 
 
 
 
 
 
 
 const dock=$('ability-dock');for(const [name,icon,key] of [['SWP','╱','RMB'],['SLC','↗','SPACE'],['NAM','◉','Q'],['DRN','◇','R'],['CLR','◁','LMB']]){const root=document.createElement('div');root.className='ability';const pict=document.createElement('b');pict.textContent=icon;const title=document.createElement('span');title.textContent=name;const track=document.createElement('i'),bar=document.createElement('em');track.append(bar);const time=document.createElement('small');time.textContent='RDY';const hint=document.createElement('label');hint.textContent=key;root.append(pict,title,track,time,hint);dock.append(root);dockRefs.push({root,bar,time});}
}

/* start() steps from this module (formerly a wrapper layer); called in order by start(). */
function startAfterMoon(){p.swpCasts=p.namCasts=1;p.castSweep=p.castNam=false;p.drnCount=1+rank('drnAutoLinks');$('ability-dock').classList.remove('hidden');}

/* resetOrbital() steps from this module (formerly a wrapper layer); called in order by resetOrbital(). */
function resetOrbitalAfterMoon(){p.drnCount=1+rank('drnAutoLinks');}

/* snapshotNabIntake() steps from this module (formerly a wrapper layer); called in order by snapshotNabIntake(). */
function snapshotNabIntakeAfterMoon(e,n){const q=namIntake[(namIntakeCursor+127)%128];if(q&&q.id===e.id)q.castId=n.id;}
