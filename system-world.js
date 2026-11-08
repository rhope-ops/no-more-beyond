/* WORLD system: live behavior consolidated from layered legacy files.
   Functions named X__Module are former wrapper layers, called in their original nesting order by X. */
function spireHeight(r){if(r.ringRidge)return r.h;let h=hives.get(hiveKey(r));return h?12+(r.h-12)*smooth(Math.min(1,h.rise/(h.opening?2.4:GAME.spires.riseTime))):8+r.seed*10}

// One authored spawn-age curve; world timers, combat stats and rewards keep their clocks.
function spawnScheduleClock(t=roundElapsed()){
 const points=GAME.spires.schedule;t=Math.max(0,t);
 for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i];if(t<=b[0])return a[1]+(t-a[0])*((b[1]-a[1])/(b[0]-a[0]));}
 const last=points.at(-1);return last[1]+t-last[0];
}
// Reserve part of this Needle's existing hatch admission, never add extra births.
function earlyTorrentGroupSize(h,available){
 const C=GAME.spires.earlyTorrents,t=roundElapsed(),left=C.limit-(p.earlyTorrentBorn||0);
 if(t<C.first||t>=C.until||t<(p.earlyTorrentNextAt??C.first)||available<C.min||left<C.min||h.r.spawnRole==='boss'||h.r.finalSpire||!designRoster(h.r).includes(7))return 0;
 const max=Math.min(C.max,available,left),count=C.min+Math.floor(Math.random()*(max-C.min+1));
 p.earlyTorrentBorn=(p.earlyTorrentBorn||0)+count;p.earlyTorrentNextAt=t+C.interval;return count;
}
function spawnDensity(t){const C=GAME.spires.spawn;return 1+C.densityGain*Math.min(1,Math.max(0,(t-C.densityStart)/C.densitySeconds));}
function updateHives(dt){
 if(designFinalBoss)return;
 const S=GAME.spires,C=S.spawn,scheduled=spawnScheduleClock(),cap=Math.min(S.maxLive,1+Math.floor(scheduled/S.liveEvery)),live=[...hives.values()].filter(h=>!h.destroyed).length,threshold=nextKillEruption;
 if(live>=cap)nextKillEruption=Infinity;
 swarmBirthScale=spawnDensity(scheduled);
 if(kills>=nextKillEruption){
  let choices=rocks.filter(r=>!hives.has(hiveKey(r))&&!isSpentSpire(r)&&Math.hypot(r.x-p.x,r.y-p.y)<1500/cameraZoom);
  if(choices.length){choices.sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y));awakenSpire(choices[Math.floor(Math.random()*Math.min(3,choices.length))]);nextKillEruption+=S.baseThresholdStep+hives.size*S.stepPerHive;}
 }
 activeHiveCount=0;
 for(const h of hives.values()){
  if(h.destroyed)continue;h.rise+=dt;
  if(!h.broken&&h.rise>=(h.opening?2.4:S.riseTime)){h.broken=true;h.brokenAt=time;if(visible(h.r.x,h.r.y,h.r.h+100)){shake=Math.max(shake,14);sfx('spireDoor');}}
  if(!h.broken||time-h.brokenAt<spireDoorDelay(h.r)||Math.hypot(h.r.x-p.x,h.r.y-p.y)>1900/cameraZoom)continue;
  activeHiveCount++;h.pulse-=dt;
  if(h.pulse<=0){
   h.pulse=Math.max(C.pulseMin,C.pulseBase-scheduled*C.pulseDecay);
   const n=h.burst||Math.floor(Math.min(C.pulseMax,C.pulseBaseSize+Math.floor(scheduled*C.pulseGrowth))*spawnDensity(scheduled));h.burst=0;h.pending=Math.min(C.pendingLimit,h.pending+n);
   if(visible(h.r.x,h.r.y,h.r.h+100))burst(h.r.x+h.r.r*.25,h.r.y+h.r.r*.25,'#839ba0',1);
  }
  h.hatchTimer-=dt;
  const allowed=h.hatchTimer<=0?Math.min(Math.min(S.hatchBatch,C.hatchBase+Math.floor(C.hatchGain*Math.min(1,Math.max(0,(scheduled-C.densityStart)/C.densitySeconds))*(1+C.hatchLateGain*Math.min(1,Math.max(0,(scheduled-C.hatchLateStart)/C.hatchLateSeconds))))),h.pending,spawnBudget,Math.max(0,GAME.shared.limits.crawlersPerHive-h.crawlers),SWARM_LIMIT-enemies.length):0;
  if(allowed)h.hatchTimer=S.hatchInterval;
  const torrents=earlyTorrentGroupSize(h,allowed);
  for(let i=0;i<allowed;i++)makeEnemy(false,h.r,i<torrents?7:null);
  h.pending-=allowed;spawnBudget-=allowed;
 }
 if(live>=cap)nextKillEruption=threshold;
}

function wallRadius(){const D=GAME.abilities.drone;return D.radius*Math.min(1,droneAge/D.grow)*(p?.designOrbitRadius||1);}
function closestRelicLoot__base(x,y){
 const cx=Math.floor(x/64),cy=Math.floor(y/64);let best=null,bestD=Infinity;
 for(let xx=cx-1;xx<=cx+1;xx++)for(let yy=cy-1;yy<=cy+1;yy++){
  const b=relicLootGrid.get(xx*65536+yy);if(!b)continue;
  for(const g of b){const d=(g.x-x)**2+(g.y-y)**2;if(d<bestD){bestD=d;best=g;}}
 }
 if(best)return best;
 // Rare capacity fallback; only 768 entries, no repeated growing allocation.
 for(const g of gems){const d=(g.x-x)**2+(g.y-y)**2;if(d<bestD){bestD=d;best=g;}}
 return best;
}
function closestRelicLoot(x,y){const cx=Math.floor(x/64),cy=Math.floor(y/64),slot=(cx&63)*64+(cy&63),key=cx*65536+cy,old=siegeLootNear[slot];if(siegeLootNearKeys[slot]===key&&old?.siegeGemAlive)return old;const q=closestRelicLoot__base(x,y);siegeLootNearKeys[slot]=key;siegeLootNear[slot]=q;return q;}
function addGem(...args){const n=gems.length;addRelicGem(...args);if(gems.length>n)gems.at(-1).siegeGemAlive=true;}

function relicRadius(s,r,label){ctx.save();
 const z=1/cameraZoom;ctx.fillStyle='#0c58721a';ctx.strokeStyle='#a5e4e9';ctx.lineWidth=2*z;ctx.beginPath();ctx.ellipse(s.x,s.y,r*1.225,r*.707,0,0,Math.PI*2);ctx.fill();ctx.stroke();
 ctx.strokeStyle='#a8e8e9';ctx.lineWidth=1.2*z;ctx.beginPath();for(let i=0;i<12;i++){const a=i*Math.PI/6;ctx.moveTo(s.x+Math.cos(a)*r*1.225,s.y+Math.sin(a)*r*.707);ctx.lineTo(s.x+Math.cos(a)*(r*1.225+5*z),s.y+Math.sin(a)*(r*.707+5*z));}ctx.stroke();
ctx.restore();}
function buildProjected(){if(!projectedAtlas.length&&!buildRelicProbes())buildProjected__base();}

function buildMachineArt(){if(!machineFrames.length&&!buildRelicPilot())buildPilotFrames();}
// Probe sprites: procedural Tactical Neon families (neon-art.js), baked once into the atlas contract the swarm renderers read.
function buildRelicProbes(){return NEON.buildProbeAtlas(projectedAtlas,giantAtlas);}


function terrain(){const base=makeRingTerrain().filter(r=>!r.ringRidge),keys=new Set(base.map(hiveKey));for(const h of hives.values())if(!h.r.designTransformed&&!keys.has(hiveKey(h.r))){base.push(h.r);keys.add(hiveKey(h.r));}return base;}

function spireStyle(r){let style=r.style;if(!style||r.styleSeed!==r.seed){let v=Math.floor(hash(r.seed*31,17)*5);r.styleSeed=r.seed;style=r.style=GAME.spireTypes[v];}if(r.mega)return {...style,color:'#ffffff'};const roster=r.roster;if(roster)return {...style,color:GAME.probes[roster[1]]?.color||style.color};return style;}


// Screen direction from the player to a world point, as the HUD names it (NORTH = up on screen).
function screenHeading(x,y){const dx=x-p.x,dy=y-p.y,sx=.866*(dx-dy),sy=.5*(dx+dy),a=(Math.atan2(-sy,sx)*180/Math.PI+360)%360;return ['EAST','NORTH-EAST','NORTH','NORTH-WEST','WEST','SOUTH-WEST','SOUTH','SOUTH-EAST'][Math.round(a/45)%8];}
function awakenSpire(r,...args){if(designFinalBoss)return;const fresh=r&&!hives.has(hiveKey(r))&&!isSpentSpire(r);if(!r.mega&&!r.finalSpire&&!r.designSized){r.designSized=true;r.r*=.78;r.h*=.86;}if(!r.ringRidge&&!hives.has(hiveKey(r))&&!isSpentSpire(r)){const opening=args[0]===undefined?false:args[0];let h={r,opened:time,rise:0,broken:false,brokenAt:0,pulse:0,burst:opening?12:Math.min(80,28+Math.floor(kills*.08)),opening,crawlers:0,pending:0,hatchTimer:0};initSpireHull(h);hives.set(hiveKey(r),h);if(visible(r.x,r.y,r.h+100)){shake=Math.max(shake,opening?18:5);sfx('spireSpawn')}}const h=hives.get(hiveKey(r));if(h&&r.spawnRole==='boss'&&!h.siegeHull){h.hp=h.maxHp*=2;h.siegeHull=true;}
 // critical alerts (art-style §5a): a boss Spire releases its boss when it breaks open; a Mega Spire waking outside the ring
 if(fresh&&hives.has(hiveKey(r))){if(r.spawnRole==='boss'){const b=GAME.bosses[r.bossKind||0];NMBHUD.critical('BOSS SPAWN IMMINENT',(b?b.nick.toUpperCase():'BOSS')+' · '+screenHeading(r.x,r.y)+' · '+GAME.spires.riseTime.toFixed(0)+' S',true);}
  else if(r.mega)NMBHUD.critical('MEGA NEEDLE AWAKENED',screenHeading(r.x,r.y)+(r.x*r.x+r.y*r.y>RING.radius*RING.radius?' · OUTSIDE THE RING':''),false,GAME.palette.omni);}
 return;}

function drawCrawlers(){
 let budget=signalQuiet?32:RELIC.crawlerBudget;ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);
 for(const e of relicCrawlers){
  if(budget<=0)break;if(e.emerge<=0||e.hp<=0||!e.hive||e.hive.destroyed)continue;const hive=e.hive;
  if(hive.relicDrawFrame!==relicRenderFrame){hive.relicDrawFrame=relicRenderFrame;hive.relicDrawCount=0;}if(hive.relicDrawCount>=(signalQuiet?4:12))continue;
  const q=relicCrawlPose(e);if(!visible(q.x,q.y,55))continue;const c=(e.giant?giantAtlas:projectedAtlas)[e.type]?.[(e.id%12)*4+(Math.floor(time*15)+e.id)%4];if(!c)continue;
  hive.relicDrawCount++;budget--;const dx=q.x-p.x,dy=q.y-p.y,x=W/2+.866*(dx-dy)*cameraZoom+viewShakeX,y=H/2+.5*(dx+dy)*cameraZoom+viewShakeY,scale=cameraZoom*(c.renderScale||1)*(e.bodyScale||1)/(e.giant?3:1)*(.75+.25*smooth(Math.max(0,Math.min(1,(1-e.emerge-.65)/.35))));ctx.globalAlpha=q.alpha;ctx.drawImage(c,x-c.anchorX*scale,y-c.anchorY*scale,c.width*scale,c.height*scale);
 }ctx.restore();
}
// Floor (owner): Ashen relic tile inside the ring, the existing exterior cliffs graded down to the dark lunar palette, then the ring reveal art.
function drawNeonGround(){
 const extent=(W+H)/cameraZoom,x=p?.x||0,y=p?.y||0;ctx.fillStyle='#24262a';ctx.fillRect(x-extent,y-extent,extent*2,extent*2);
 if(siegeExterior){ctx.drawImage(siegeExterior,-5000,-5000,10000,10000);ctx.save();ctx.globalCompositeOperation='multiply';ctx.fillStyle='#5b5f66';ctx.fillRect(x-extent,y-extent,extent*2,extent*2);ctx.restore();}
 // Level terrain (terrain.js) inside the ring, culled to the visible world box of the iso floor view.
 ctx.save();ctx.beginPath();ctx.arc(0,0,RING.radius+12,0,Math.PI*2);ctx.clip();{const z=cameraZoom,ax=W/2/(.866*z),ay=H/2/(.5*z),hx=(ax+ay)/2+40;TERRAIN.draw(ctx,x-hx,y-hx,x+hx,y+hx,z,time);}ctx.restore();
 drawRingGround();
}
// Player: Innate diamond placeholder until the 3D model arrives (docs/art-style.md §3). Muzzle sits at the diamond's centre.
function drawNeonPilot(){
 ctx.save();ctx.translate(p.x,p.y);ctx.transform(.57735,-.57735,1,1,0,0);const altitude=landingAltitude();ctx.translate(-altitude*.24,-altitude);drawEnergyAura();
 if(p.inv>0)ctx.globalAlpha=.85+.15*Math.sin(time*45);NEON.drawPlayer(ctx,GAME.art.playerSize,time);ctx.restore();
}
function neonMuzzle(){const h=GAME.art.playerSize*1.4,m=siegePilotMuzzle;m.x=p.x-h;m.y=p.y-h;m.sx=0;m.sy=-h;m.dir=siegePose().dir;return m;}
function drawExpansionGround(){
 drawRingGroundFX();for(const f of fireZones){const dx=f.b.x-f.a.x,dy=f.b.y-f.a.y,len=Math.hypot(dx,dy)||1,n=Math.min(signalQuiet?12:22,Math.max(3,Math.ceil(len/22))),nx=-dy/len,ny=dx/len;ctx.save();ctx.globalAlpha=Math.min(.8,f.life*.65);ctx.beginPath();for(let i=0;i<n;i++){const t=i/(n-1),w=(hash(i+3,Math.floor(f.a.x))-.5)*f.width*.7,x=f.a.x+dx*t+nx*w,y=f.a.y+dy*t+ny*w;if(!i)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.strokeStyle='#17425080';ctx.lineWidth=Math.max(2,2/cameraZoom);ctx.stroke();ctx.strokeStyle='#91cbd28a';ctx.lineWidth=.8/cameraZoom;ctx.stroke();for(let i=0;i<n;i++){const t=(i+.3)/n,x=f.a.x+dx*t,y=f.a.y+dy*t,size=9+((i+Math.floor(elapsed*9))%3)*3;if(visible(x,y,20)){ctx.globalAlpha=.35+((i%3)*.1);ctx.drawImage(relicGlow,x-size,y-size*.8,size*2,size*1.6);}}ctx.restore();}
}
let needleDustLeft=0;
function drawRocks(front){
 const depth=p?p.x+p.y:0;if(!front)needleDustLeft=GAME.art.needle.budget;
 for(const r of rocks){const h=hives.get(hiveKey(r)),z=spireHeight(r);if(r.designTransformed||z<12||r.ringRidge||isSpentSpire(r)||h?.destroyed||(r.x+r.y>depth)!==front||!visible(r.x-z*.15,r.y-z*.7,z+180))continue;
  const role=r.spawnRole==='boss'?2:r.spawnRole==='elite'?1:0,age=h?.broken?time-h.brokenAt:-1,rise=h?Math.min(1,h.rise/(h.opening?2.4:GAME.spires.riseTime)):0,opened=h?.broken?smooth(Math.min(1,Math.max(0,age)/.85)):0;
  ctx.save();if(z>25){ctx.globalAlpha=Math.min(.3,z/r.h*.3);ctx.fillStyle='#1d2a2a';ctx.beginPath();ctx.ellipse(r.x,r.y,r.r*1.5,r.r,0,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;}ctx.translate(r.x,r.y);ctx.transform(.57735,-.57735,1,1,0,0);if(r.finalSpire){const age=time-r.designBorn;ctx.translate(0,-Math.max(0,age-1)*45);ctx.globalAlpha=Math.max(0,Math.min(1,3.4-age));}
  const sw=r.r*(role===2?GAME.art.spireWidth.boss:GAME.art.spireWidth.normal),riseFor=h?.opening?2.4:GAME.spires.riseTime;
  if(h&&!r.mega)needleDustLeft-=NEON.needleDust(ctx,sw,h.rise,riseFor,true,needleDustLeft);
  // Complete isometric base and sides stay fixed; crown panels physically separate.
  ctx.save();ctx.beginPath();ctx.rect(-r.r*3,-r.h-60,r.r*6,r.h+68);ctx.clip();
  {const roster=h?(r.mega?[0,0,0]:designRoster(r)).map(id=>NEON.familyOf(id).rim):null;ctx.save();ctx.translate(h&&!h.broken?Math.sin(time*63)*sw*.05*GAME.art.needle.shake:0,r.h-z);NEON.drawSpire(ctx,sw,r.h,{mega:!!r.mega,open:h?.broken?Math.max(.35,opened):0,doorAge:age,doorTiming:spireDoorSettings(r),roster});ctx.restore();}
  // T17: no rocks fall from the top any more; debris and smoke come from the base while the Needle rises (NEON.needleDust).
  ctx.restore();if(h&&!r.mega)needleDustLeft-=NEON.needleDust(ctx,sw,h.rise,riseFor,false,needleDustLeft);ctx.restore();
  if(h&&(!h.broken||age<1.2)){ctx.strokeStyle='#4c56504a';ctx.lineWidth=2;ctx.beginPath();for(let j=0;j<5;j++){const a=j*2.399,rr=r.r*(1+rise*.3);ctx.moveTo(r.x+Math.cos(a)*rr,r.y+Math.sin(a)*rr);ctx.lineTo(r.x+Math.cos(a+.1)*rr*1.6,r.y+Math.sin(a+.1)*rr*1.6);}ctx.stroke();}
 }
}

function hurtSpire(){return 0;}
function initSpireHull(h){h.maxHp=h.hp=Infinity;h.pressure=0;h.lastDamage=-10;h.destroyed=false;indexSpireBody(h);}
function updateCollisionRadii(){for(const r of rocks)r.collisionRadius=isSpentSpire(r)?0:spireHeight(r)<30?r.r*.28:r.r;}


function landingAltitude(){return drop>0?(H+180)*Math.pow(Math.max(0,drop/1.05),.82):0;}
function drawLandingSky(){
 if(drop<=0&&impact<=0)return;const s=screenPoint(p.x,p.y);ctx.save();
 if(drop>0){const t=1-drop/1.05,h=landingAltitude(),x=s.x-h*.24,y=s.y-h,z=1/cameraZoom;ctx.strokeStyle='#246e982b';ctx.lineWidth=18*z;ctx.beginPath();ctx.moveTo(s.x-W*.55/cameraZoom,s.y-H*.8/cameraZoom);ctx.quadraticCurveTo(s.x-W*.2/cameraZoom,s.y-H*.75/cameraZoom,x,y);ctx.stroke();ctx.strokeStyle='#69cbdca0';ctx.lineWidth=4*z;ctx.stroke();ctx.strokeStyle='#e5ffff';ctx.lineWidth=1.1*z;ctx.stroke();ctx.globalAlpha=.65+t*.35;ctx.drawImage(relicGlow,x-20*z,y-25*z,40*z,50*z);}
 else{const t=1-impact,z=1/cameraZoom;for(let i=0,n=signalQuiet?4:10;i<n;i++){const a=i*2.399,r=t*(60+i*8),x=s.x+Math.cos(a)*r,y=s.y+Math.sin(a)*r*.5-Math.sin(t*Math.PI)*(15+i*3);ctx.globalAlpha=impact*.8;ctx.drawImage(rockChip,x-3*z,y-3*z,6*z,6*z);}if(impact>.86&&!signalQuiet&&meta.settings.flourishes!==false&&!signalMedia?.matches){ctx.globalAlpha=(impact-.86)*1.2;ctx.fillStyle='#d7f4ef';ctx.fillRect(0,0,W,H);}}
 ctx.restore();
}
function updateConvergenceWorld(dt){
 updateResponse(dt);
 const C=GAME.enemyCombat;if(!designFinalBoss&&time>=nextCommanderAt){const M=C.commanders;if(auraSources.filter(e=>e.hp>0&&e.bossKind<0).length<M.max){const candidate=enemies.find(e=>e.hp>0&&e.elite&&e.emerge<=0&&e.bossKind<0&&!e.auraMask);if(candidate){allowCommander=true;assignAura(candidate);allowCommander=false;}}nextCommanderAt=time+(time<M.lateAt?M.earlyInterval:M.lateInterval)+Math.random()*M.jitter;}

 shieldFieldClock-=dt;if(shieldFieldClock<=0){shieldFieldClock=C.shields.rebuildEvery;rebuildShieldFields();}
 for(const e of shieldEnemies){if(e.hp<=0||e.indivisible)continue;if(e.shieldHP<e.shieldMax&&time>=e.shieldBrokenUntil&&(e.elite||e.prime||time-e.shieldLastHit>GAME.response.shield.regenDelay))e.shieldHP=Math.min(e.shieldMax,e.shieldHP+e.shieldMax*GAME.response.shield.regenFraction*dt);}
 primeClock+=dt;if(primeClock>=C.primeTick){const d=primeClock;primeClock=0;for(let i=primeUnits.length-1;i>=0;i--){const e=primeUnits[i];if(e.hp<=0)primeUnits.splice(i,1);else reactPrime(e,d);}}
 updateArtillery(dt);
}
function updateSiegeWorld(dt){
 updateSiegeBosses(dt);if(designFinalBoss){const r=rocks.find(r=>r.finalSpire);if(r){const h=hives.get(hiveKey(r));if(h)h.rise=Math.min(GAME.spires.riseTime,(time-r.designBorn)*GAME.spires.riseTime/1.6);if(time-r.designBorn>3.4&&!r.designTransformed){r.designTransformed=true;r.r=0;r.h=0;if(h)for(const key of h.bodyCells||[]){const bucket=spireBodyGrid.get(key);if(bucket){const i=bucket.indexOf(r);if(i>=0)bucket.splice(i,1);}}floorDirty=true;}}return;}
 const t=roundElapsed(),at=[180,420,660,810];if(siegeBossIndex<at.length&&t>=at[siegeBossIndex]){const a=siegeBossIndex*2.399+1.4,q={x:Math.cos(a)*700,y:Math.sin(a)*700,r:40,h:270,seed:.98-siegeBossIndex*.011,spawnRole:'boss',bossKind:siegeBossIndex%3};rocks.push(q);awakenSpire(q);siegeBossIndex++;}
 if(spawnScheduleClock(t)>=GAME.spires.megaAt&&!p.megaCreated){p.megaCreated=true;for(let i=0;i<6;i++){const a=i*Math.PI/3,q={x:Math.cos(a)*(RING.wall+180),y:Math.sin(a)*(RING.wall+180),r:110,h:460,seed:.81+i*.01,mega:true};rocks.push(q);awakenSpire(q);const h=hives.get(hiveKey(q));if(h){h.rise=4;h.broken=true;h.brokenAt=time-2;}}floorDirty=true;}
}
// Torrent planning uses a coarse spatial snapshot, built lazily only when a Torrent
// actually thinks. Buckets/anchors are reused to the population high-water mark;
// no per-Torrent all-enemy scan, persistent owner pointers or new frame objects.
const torrentCells=new Map(),torrentCellPool=[],torrentAnchors=[];
let torrentCellUsed=0,torrentAnchorCount=0,torrentFieldNext=0,torrentPlans=0;
const torrentMove={x:0,y:0};
function resetTorrentField(){torrentCells.clear();torrentCellUsed=torrentAnchorCount=0;torrentFieldNext=0;for(const b of torrentCellPool){b.units.length=b.torrents.length=0;}}
function rebuildTorrentField(){
 torrentCells.clear();torrentCellUsed=0;torrentAnchorCount=0;
 const size=GAME.enemyCombat.artillery.swarmRadius;
 for(const e of enemies){
  if(e.hp<=0||e.emerge>0||e.captured||e.bossKind>=0)continue;
  const x=Math.floor(e.x/size),y=Math.floor(e.y/size),key=x*65536+y;
  let b=torrentCells.get(key);
  if(!b){b=torrentCellPool[torrentCellUsed];if(!b)torrentCellPool[torrentCellUsed]={units:[],torrents:[],x:0,y:0};b=torrentCellPool[torrentCellUsed++];b.units.length=b.torrents.length=0;b.x=b.y=0;torrentCells.set(key,b);}
  if(e.type===7)b.torrents.push(e);else{b.units.push(e);b.x+=e.x;b.y+=e.y;}
 }
 for(let i=torrentCellUsed;i<torrentCellPool.length;i++){torrentCellPool[i].units.length=0;torrentCellPool[i].torrents.length=0;}
 // A cell centroid is a cheap group candidate; exact circular membership below
 // includes adjacent cells. Singleton cells can therefore identify boundary groups.
 // Validate each projected band candidate once for this planning snapshot, not
 // once per Torrent (dense support cells otherwise repeat the same failed scan).
 for(let i=0;i<torrentCellUsed;i++){
  const b=torrentCellPool[i];if(!b.units.length)continue;
  const x=b.x/b.units.length,y=b.y/b.units.length;
  if(!torrentInSwarm(x,y))continue;
  let a=torrentAnchors[torrentAnchorCount];if(!a)torrentAnchors[torrentAnchorCount]={x:0,y:0,bandX:0,bandY:0,band:false};a=torrentAnchors[torrentAnchorCount++];a.x=x;a.y=y;
  const A=GAME.enemyCombat.artillery,dx=x-p.x,dy=y-p.y,r=Math.hypot(dx,dy),clamp=Math.max(A.bandMin,Math.min(A.range,r));
  a.bandX=p.x+(r?dx/r:1)*clamp;a.bandY=p.y+(r?dy/r:0)*clamp;a.band=torrentInSwarm(a.bandX,a.bandY);
 }
}
// Centre cell first: it holds most units within R, so the usual true answer exits
// after a few checks (mixed-4000: 53 → ~5 units scanned per call). Same boolean result.
const torrentRing=[0,0,-1,-1,-1,0,-1,1,0,-1,0,1,1,-1,1,0,1,1];
function torrentInSwarm(x,y){
 const A=GAME.enemyCombat.artillery,R=A.swarmRadius,R2=R*R,need=A.swarmCount,cx=Math.floor(x/R),cy=Math.floor(y/R);let count=0;
 for(let k=0;k<18;k+=2){
  const b=torrentCells.get((cx+torrentRing[k])*65536+cy+torrentRing[k+1]);if(!b)continue;
  const u=b.units;
  for(let n=0;n<u.length;n++){const q=u[n];if(q.hp>0&&!q.captured&&q.emerge<=0&&(q.x-x)**2+(q.y-y)**2<=R2&&++count>=need)return true;}
 }
 return false;
}
// plan=false reuses this Torrent's last target, separation and cover choice (no swarm scans);
// updateSiegeSwarm replans each Torrent at most every planInterval, plansPerFrame at a time.
function steerTorrent(e,step,plan=true){
 const A=GAME.enemyCombat.artillery,dx=e.x-p.x,dy=e.y-p.y,d=Math.hypot(dx,dy),ux=d?dx/d:Math.cos(e.phase),uy=d?dy/d:Math.sin(e.phase);
 if(e.torrentPlanId!==e.id)plan=true;
 let tx,ty,sx=0,sy=0;
 if(plan){
 const radius=Math.max(A.bandMin,Math.min(A.range,d));tx=p.x+ux*radius;ty=p.y+uy*radius;
 // Prefer the closest supported band point. If none is available, go to the
 // nearest known group rather than park alone on an unsupported range ring.
 if(!torrentInSwarm(tx,ty)){
  let best=Infinity,any=Infinity,bandX=0,bandY=0,group=null;
  for(let i=0;i<torrentAnchorCount;i++){
   const a=torrentAnchors[i],dist=(a.x-e.x)**2+(a.y-e.y)**2;
   if(dist<any){any=dist;group=a;}
   const bd=(a.bandX-e.x)**2+(a.bandY-e.y)**2;
   if(a.band&&bd<best){best=bd;bandX=a.bandX;bandY=a.bandY;}
  }
  if(best<Infinity){tx=bandX;ty=bandY;}else if(group){tx=group.x;ty=group.y;}
 }
 const R=A.swarmRadius,S2=(A.spacing*1.000001)**2,cx=Math.floor(e.x/R),cy=Math.floor(e.y/R);
 for(let i=cx-1;i<=cx+1;i++)for(let j=cy-1;j<=cy+1;j++){
  const b=torrentCells.get(i*65536+j);if(!b)continue;
  for(const q of b.torrents){
   const x=e.x-q.x,y=e.y-q.y;
   // Squared pre-reject (padded so float rounding never drops a pair hypot would keep).
   if(x*x+y*y>=S2||q===e||q.hp<=0||q.captured||q.emerge>0)continue;
   const n=Math.hypot(x,y);
   if(n<A.spacing){const a=n?0:(e.id<q.id?0:Math.PI),f=(A.spacing-n)/A.spacing;sx+=(n?x/n:Math.cos(a))*f;sy+=(n?y/n:Math.sin(a))*f;}
  }
 }
 e.torrentPlanId=e.id;e.torrentPlanAt=time;e.torrentTx=tx;e.torrentTy=ty;e.torrentSx=sx;e.torrentSy=sy;
 }else{tx=e.torrentTx;ty=e.torrentTy;sx=e.torrentSx;sy=e.torrentSy;}
 let mx=tx-e.x,my=ty-e.y,len=Math.hypot(mx,my);
 const speed=(d<A.bandMin?A.retreatSpeed*p.speed:e.speed)*(time<e.stasisUntil?e.stasisFactor:1),travel=speed*step;
 if(len){const f=Math.min(1,travel/len);mx*=f;my*=f;}
 // Soft local separation, bounded by the same movement budget. Project it back
 // into the band when already there; it cannot cancel the radial chase/retreat.
 len=Math.hypot(sx,sy);if(len){const f=travel/Math.max(1,len);sx*=f;sy*=f;
  // Radial motion has priority outside the band; spacing is tangential there.
  const radial=sx*ux+sy*uy;if(d<A.bandMin||d>A.range){sx-=radial*ux;sy-=radial*uy;}
  let x=e.x+mx+sx,y=e.y+my+sy;
  if(d>=A.bandMin&&d<=A.range){const r=Math.hypot(x-p.x,y-p.y),clamp=Math.max(A.bandMin,Math.min(A.range,r));if(r){x=p.x+(x-p.x)*clamp/r;y=p.y+(y-p.y)*clamp/r;}}
  // Do not leave valid cover solely to improve spacing.
  if(plan)e.torrentSpace=!torrentInSwarm(e.x+mx,e.y+my)||torrentInSwarm(x,y);
  if(e.torrentSpace){mx=x-e.x;my=y-e.y;}
 }
 len=Math.hypot(mx,my);if(len>travel&&len){mx*=travel/len;my*=travel/len;}
 torrentMove.x=e.x+mx;torrentMove.y=e.y+my;
}
function updateSiegeSwarm(dt){
 const list=enemies,player=p,px=p.x,py=p.y,tick=aiTick,sqrt=Math.sqrt,mark=markGridDirty,resolve=resolveRocks,shots=hostile,now=time,sine=swarmSine,live=liveVortices,pull=applyNabPull;
 const huge=list.length>30000,dense=list.length>10000;let torrentFieldReady=false;torrentPlans=GAME.enemyCombat.artillery.plansPerFrame;
 // OVR: enemies inside the bubble keep real time; everything outside runs on the dilated world clock.
 const bubbleOn=liveOVR.active&&!chronoActive(),bubbleBoost=bubbleOn?1/Math.max(.001,liveOVR.speed):1;
 // Tunables hoisted out of the per-enemy loop.
 const C=GAME.enemyCombat,fireRange=C.fireRange,hostileLimit=C.hostileLimit,SN=C.sniper,CO=C.conclave,AR=C.artillery,OR=C.orbitRange,CD=C.contactDamage,gap=GAME.swarmTuning.separationGap,push=C.separationForce,knockDrag=C.knockDrag;
 for(let i=0;i<list.length;i++){
  const e=list[i];if(e.hp<=0||e.captured||e.bossKind>=0)continue;
  const dx=px-e.x,dy=py-e.y,d2=dx*dx+dy*dy,stride=huge?(d2>1000000?32:d2>250000?16:d2>30000?8:4):dense?(d2>1000000?16:d2>250000?8:4):d2>1000000?8:d2>250000?4:list.length>1000?2:1;
  if((e.id&(stride-1))!==(tick&(stride-1)))continue;const step=dt*stride*(bubbleOn&&liveBubbleContains(-dx,-dy)?bubbleBoost:1);
  if(e.emerge>0){e.emerge=e.hive?.destroyed?0:Math.max(0,e.emerge-step/e.crawlDuration);if(e.emerge===0){mark(e);if(e.hive)e.hive.crawlers=Math.max(0,e.hive.crawlers-1);}continue;}
  let moveX=e.x,moveY=e.y;
  if(RESPONSE.intelligence||e.response.intelligence||e.response.link||e.type===6||e.reflector||e.elite||e.prime){
   // Ordinary linked I=0 units have no intervening attack/recruit callbacks. Fuse the two
   // position writes with movement; preserve the original floating-point operation order.
   if(e.type!==7&&responseDeferMove(e,step)){moveX=responseMove.x;moveY=responseMove.y;}
   else{responseSteer(e,step);if(e.type===7){e.x=moveX;e.y=moveY;}else{moveX=e.x;moveY=e.y;}}
  }
  if(e.knockTime>0){e.knockTime=Math.max(0,e.knockTime-step);e.x+=e.knockX*step;e.y+=e.knockY*step;const drag=Math.exp(-step*knockDrag);e.knockX*=drag;e.knockY*=drag;}
  else{
   const d=sqrt(d2)||1;let ux=dx/d,uy=dy/d,stutter=.85+Math.max(0,sine[((now*5+e.phase)*325.949)&2047])*.3;
   if(e.type===7){if(!torrentFieldReady){torrentFieldReady=true;if(now>=torrentFieldNext){rebuildTorrentField();torrentFieldNext=now+GAME.enemyCombat.artillery.planInterval;}}const plan=e.torrentPlanId!==e.id||torrentPlans>0&&now-e.torrentPlanAt>=GAME.enemyCombat.artillery.planInterval;if(plan)torrentPlans--;steerTorrent(e,step,plan);}
   else if(e.prime&&e.primeState==='evade'){ux=e.evadeX;uy=e.evadeY;stutter=1.6;}
   else if(e.formation){const g=e.formation,fx=g.x+e.formationOffsetX-e.x,fy=g.y+e.formationOffsetY-e.y,fd=sqrt(fx*fx+fy*fy)||1;if(g.type===1){ux=dx/d+fx/fd*.35;uy=dy/d+fy/fd*.35;}else{ux=fx/fd;uy=fy/fd;stutter*=Math.min(1,fd/18);}}
   else if(e.type===4&&d<OR[4]||e.type===6&&d<OR[6]){const sign=e.id%2?1:-1,tx=ux;ux=-uy*.85*sign-tx*.25;uy=tx*.85*sign-uy*.25;}
   if(e.type===1){const z=sine[((now*7+e.phase)*325.949)&2047]*.8,ox=ux;ux-=uy*z;uy+=ox*z;}if(e.type===1||e.type===5)stutter*=1.2;
   const speed=e.speed*(now<e.stasisUntil?e.stasisFactor:1);if(e.type===7){e.x=torrentMove.x;e.y=torrentMove.y;}else{e.x=moveX+ux*speed*stutter*step;e.y=moveY+uy*speed*stutter*step;}e.fire-=step;
   if(d<fireRange&&e.fire<=0){
    if(e.type===4&&shots.length<hostileLimit){shots.push({x:e.x,y:e.y,vx:(dx+RESPONSE.vx*e.response.intelligence*.5)/Math.max(1,Math.hypot(dx+RESPONSE.vx*e.response.intelligence*.5,dy+RESPONSE.vy*e.response.intelligence*.5))*SN.speed,vy:(dy+RESPONSE.vy*e.response.intelligence*.5)/Math.max(1,Math.hypot(dx+RESPONSE.vx*e.response.intelligence*.5,dy+RESPONSE.vy*e.response.intelligence*.5))*SN.speed,life:SN.life,age:0,kind:'sniper',sourceId:e.id,responseDamage:responseDamageFactor(e)});e.fire=(SN.interval+(e.id%5)*SN.jitter)/(e.elite||e.prime?GAME.response.elite.fireRate:1);}
    else if(e.type===6){fireConclave(e);e.fire=(e.formation?Math.max(CO.minInterval,CO.formationInterval-(time-e.formation.born)%CO.formationInterval):CO.interval)/(e.elite||e.prime?GAME.response.elite.fireRate:1);}
    else if(e.type===7)e.fire=AR.interval; // Batteries fire only on the shared volley beat (updateArtillery)
   }
  }
  if(live&&pull(e,step))continue;
  resolve(e,e.r*.7);
  // A couple of stable neighbors, rather than an all-pairs repulsion pass.
  const b=e.gridBucket;if(b&&b.length>1){for(let k=0;k<2;k++){const q=b[(e.id+k*7)%b.length];if(q===e||q.hp<=0||q.captured)continue;const x=e.x-q.x,y=e.y-q.y,d=x*x+y*y,min=e.r+q.r+gap;if(d>0&&d<min*min){const len=sqrt(d),force=(min-len)*step*push/len;e.x+=x*force;e.y+=y*force;}}}
  if(!e.gridBucket||e.x<e.cellX||e.x>=e.cellX+32||e.y<e.cellY||e.y>=e.cellY+32)mark(e);
  if(e.hit>0)e.hit=Math.max(0,e.hit-step);
  if(d2<(e.r+player.radius)**2&&player.inv<=0){receivePlayerDamage((e.giant?CD.giant:e.prime?CD.prime:e.elite?CD.elite:CD.normal)*responseDamageFactor(e),false,e.x,e.y);player.inv=C.contactInvulnerable+(0);shake=C.contactShake;if(player.hp<=0){finish(false);return false;}}
 }
 return true;
}

// Enemy shots: one pass sorts visible shots into three paths (sniper streaks, pulse dots, other streaks), then each path
// gets a soft halo stroke and a bright core stroke. Above GAME.presentation.hostileGlowLimit shots the halo is skipped:
// it is a 2.6x-wide stroke, the main pixel cost at 4K with ~1,800 shots (FPS first; the red core stays).
function drawConvergenceHostiles(){
 const n=hostile.length;if(!n)return;
 const glow=n<=GAME.presentation.hostileGlowLimit,z=cameraZoom,px=p?.x||0,py=p?.y||0,hw=W/2+40,hh=H/2+40;
 const sniper=new Path2D(),pulse=new Path2D(),other=new Path2D();let ns=0,np=0,no=0;
 const T=GAME.presentation.hostileTail,I=Math.max(0,Math.min(1,RESPONSE.intelligence||0)),ts=T.min+(T.sniper-T.min)*I,to=T.min+(T.other-T.min)*I;
 for(let i=0;i<n;i++){const b=hostile[i],dx=b.x-px,dy=b.y-py;
  if(Math.abs(.866*(dx-dy)*z)>=hw||Math.abs(.5*(dx+dy)*z)>=hh)continue; // same test as visible(x,y,40)
  if(b.kind==='pulse'){pulse.moveTo(b.x+3,b.y);pulse.arc(b.x,b.y,3,0,Math.PI*2);np++;continue;}
  const d=Math.hypot(b.vx,b.vy)||1,ux=b.vx/d,uy=b.vy/d;
  if(b.kind==='sniper'){sniper.moveTo(b.x-ux*ts,b.y-uy*ts);sniper.lineTo(b.x+ux*3,b.y+uy*3);ns++;}
  else{other.moveTo(b.x-ux*to,b.y-uy*to);other.lineTo(b.x+ux*3,b.y+uy*3);no++;}
 }
 ctx.save();
 const P=GAME.palette,pass=(path,count,width)=>{if(!count)return;const core=width/z;if(glow){ctx.strokeStyle=P.danger+'55';ctx.lineWidth=core*2.6;ctx.stroke(path);}ctx.strokeStyle=P.danger;ctx.lineWidth=core;ctx.stroke(path);ctx.strokeStyle=P.dangerCore;ctx.lineWidth=core*GAME.presentation.hostileCore;ctx.stroke(path);};
 pass(sniper,ns,2.5);pass(pulse,np,2);pass(other,no,2);
 ctx.restore();
}
/* ---------- Synchronized artillery (design §11, values GAME.enemyCombat.artillery) ----------
   Every emerged Torrent inside its artillery range attacks on one shared beat; each volley is one flat-top hex field centred on the player.
   Cells live in artilleryShells as {x,y,radius,age,duration,hit,volley}; age runs on the world clock (real time inside the OVR bubble).
   Damage tests the exact hexagon the player stands in, once per volley. */
const HEXDIR=[[1,0],[1,-1],[0,-1],[-1,0],[-1,1],[0,1]],artilleryVolleys=[],artilleryDanger=new Map();
let artilleryClock=0,artilleryVolleyId=0,artilleryLastAlert=0;
function hexDist(q,r){return (Math.abs(q)+Math.abs(r)+Math.abs(q+r))/2}

const artilleryCellPool=[],artilleryVolleyPool=[];
function resetResponseArtillery(){resetTorrentField();resetSwpCounters();if(typeof document!=='undefined')warmArtilleryGPU();while(artilleryShells.length)artilleryCellPool.push(artilleryShells.pop());while(artilleryVolleys.length){const v=artilleryVolleys.pop();v.bats.length=v.batIds.length=0;artilleryVolleyPool.push(v);}artilleryClock=artilleryInterval();}
function artilleryCell(v,x,y,duration){if(artilleryShells.length>=GAME.enemyCombat.artillery.cellLimit)return false;const s=artilleryCellPool.pop()||{};Object.assign(s,{x,y,radius:GAME.enemyCombat.artillery.hex,age:0,duration,hit:false,volley:v.id,cut:-1});artilleryShells.push(s);return true;}
function fireArtilleryVolley(){
 if(artilleryShells.length||artilleryVolleys.length)return;const A=GAME.enemyCombat.artillery,C=GAME.response.artillery,I=RESPONSE.intelligence;
 const v=artilleryVolleyPool.pop()||{bats:[],batIds:[]};v.bats.length=v.batIds.length=0;let count=0,elites=0;
 for(const e of enemies)if(e.type===7&&e.hp>0&&e.emerge<=0&&!e.captured&&(e.x-p.x)**2+(e.y-p.y)**2<=A.range*A.range){count++;if(e.elite||e.prime)elites++;if(v.bats.length<24){v.bats.push(e);v.batIds.push(e.id);}}
 if(!count){artilleryVolleyPool.push(v);return;}
 const warning=Math.max(I>=C.highIntelligence?C.escapeWarning:C.fastWarning,A.telegraph*(1-I*.55)*(1-Math.min(.35,elites/count*.35))),probe=I>.15&&Math.random()<I*(1-RESPONSE.learning*.5);
 Object.assign(v,{id:++artilleryVolleyId,cx:p.x,cy:p.y,age:0,struck:false,count,intelligence:I,damageFactor:1+(GAME.response.elite.damageMultiplier-1)*elites/count,warning,probe,followed:!probe,followAt:Math.min(C.probeDelay,warning*.4),life:warning+A.impact});artilleryVolleys.push(v);
 if(probe)artilleryCell(v,p.x,p.y,warning);else fireArtilleryField(v);sfx('artilleryWarn');
 if(count>=A.alertAt)NMBHUD.notice('ARTILLERY BARRAGE',count+' BATTERIES SYNCHRONIZED','danger');
}
// Validate the same Interdict stop and solid terrain used by SLC arrival.
function artilleryEscapeReachable(x,y,warning){
 const distance=Math.hypot(x-p.x,y-p.y);let dash=(p.sliceCharges>0)&&nvnCan('SLC')&&distance<=p.dashRange;
 if(dash){const end=ringStop(p.x,p.y,x,y,p.radius);dash=!end.blocked&&Math.hypot(end.x-x,end.y-y)<=1;}
 if(!dash&&distance>p.speed*.82*Math.max(0,warning-GAME.response.artillery.reactionTime))return false;
 for(const r of nearbyRocks(x,y))if(!isSpentSpire(r)&&Math.hypot(x-r.x,y-r.y)<solidRadius(r)+p.radius)return false;
 // A walk can cross a rock in a middle grid cell even when both endpoints are clear.
 if(!dash)for(const r of rocks)if(!isSpentSpire(r)&&segmentDistSq(r.x,r.y,p.x,p.y,x,y)<(solidRadius(r)+p.radius)**2)return false;
 for(const q of responseTelegraphs)if(!q.hit&&(q.line?segmentDistSq(x,y,q.fromX,q.fromY,q.x,q.y)<(q.radius+p.radius)**2:Math.hypot(x-q.x,y-q.y)<q.radius+p.radius))return false;
 return true;
}
// No design cap on rings: the field grows with the Battery count. Only the pooled cell budget bounds it, as the largest
// full hex field (3K²+3K+1 cells) that fits in the cells still free, so a volley always fires and never over-allocates.
function artilleryBudgetRings(){const free=GAME.enemyCombat.artillery.cellLimit-artilleryShells.length;return Math.max(1,Math.floor((Math.sqrt(Math.max(0,12*free-3))-3)/6));}
function fireArtilleryField(v){
 const A=GAME.enemyCombat.artillery,C=GAME.response.artillery,I=v.intelligence,S=A.hex,step=S*Math.sqrt(3),high=I>=C.highIntelligence;
 const duration=Math.max(high?C.escapeWarning:0,v.probe?(Math.random()<I?Math.max(.18,v.warning-v.age):v.warning):v.warning),lead=I*C.prediction*(.5+.5*RESPONSE.learning),cx=p.x+RESPONSE.vx*lead,cy=p.y+RESPONSE.vy*lead;
 const walk=Math.max(1,Math.floor(p.speed*.82*duration/step)),liveDash=Math.min(Math.max(2,Math.floor(p.dashRange/step)),A.pocketBase+Math.floor(v.count/A.pocketEvery)),K=Math.min(artilleryBudgetRings(),Math.max(A.ringsBase+Math.ceil(v.count/2),high?liveDash+2:0)),dash=Math.min(Math.max(2,K-2),liveDash);
 const D=artilleryDanger,key=(q,r)=>q*1024+r;D.clear();const density=high?1:Math.min(A.densityCap,A.densityBase+A.densityPerBattery*v.count+I*.25);
 for(let q=-K;q<=K;q++)for(let r=-K;r<=K;r++)if(hexDist(q,r)<=K)D.set(key(q,r),high||q===0&&r===0||Math.random()<density);
 const heading=Math.atan2(RESPONSE.vy,RESPONSE.vx),preferred=(Math.round(heading/(Math.PI/3))+6)%6;let tq=0,tr=0;
 const arena=Math.max(1,responseArenaRadius()-p.radius),anchorX=high?p.x:cx,anchorY=high?p.y:cy;
 searchPocket:for(let distance=dash;distance>=1;distance--)for(let j=0;j<6;j++){const dir=HEXDIR[(preferred+j)%6],q=dir[0]*distance,r=dir[1]*distance,x=anchorX+S*1.5*q,y=anchorY+S*Math.sqrt(3)*(r+q/2);if(x*x+y*y<=arena*arena&&artilleryEscapeReachable(x,y,duration)){tq=q;tr=r;break searchPocket;}}
 if(high&&tq===0&&tr===0&&!artilleryEscapeReachable(p.x,p.y,duration)){v.followed=true;return;}
 // High intelligence leaves exactly one hole inside the impact field; its centre is
 // selected relative to the player's actual position so it remains in live SLC reach.
 const px=p.x+S*1.5*tq,py=p.y+S*Math.sqrt(3)*(tr+tq/2),offsetX=px-(cx+S*1.5*tq),offsetY=py-(cy+S*Math.sqrt(3)*(tr+tq/2));
 const originX=high?cx+offsetX:cx,originY=high?cy+offsetY:cy;D.set(key(tq,tr),false);
 if(!high){D.set(key(0,Math.min(walk,K)),false);D.set(key(1,Math.min(walk,K)),false);D.set(key(tq+1,tr),false);}
 let needed=0;for(const danger of D.values())if(danger)needed++;if(artilleryShells.length+needed>A.cellLimit){v.followed=false;v.followAt=v.age+.05;v.life=Math.max(v.life,v.followAt+duration+A.impact);return;}
 for(const [k,danger] of D){if(!danger)continue;const q=Math.round(k/1024),r=k-q*1024;artilleryCell(v,originX+S*1.5*q,originY+S*Math.sqrt(3)*(r+q/2),duration);}
 for(let i=artilleryShells.length-1;i>=0;i--){const cell=artilleryShells[i];if(cell.volley===v.id&&designInsideHex(px-cell.x,py-cell.y,cell.radius)){artilleryShells.splice(i,1);artilleryCellPool.push(cell);}}
 swpInterceptField(v); // T54: SWP counter-missiles answer the field as it appears
 v.cx=originX;v.cy=originY;v.safeX=originX+S*1.5*tq;v.safeY=originY+S*Math.sqrt(3)*(tr+tq/2);v.life=Math.max(v.life,v.age+duration+A.impact);v.followed=true;
}
function artilleryInterval(){const A=GAME.enemyCombat.artillery;return A.interval-A.intervalIntelligence*Math.max(0,Math.min(1,RESPONSE.intelligence));}
function updateArtillery(dt){
 const A=GAME.enemyCombat.artillery;updateSwpCounters(dt);artilleryClock-=dt;if(artilleryClock<=0){artilleryClock=artilleryInterval();fireArtilleryVolley();}
 for(const v of artilleryVolleys){v.age+=dt;if(!v.followed&&v.age>=v.followAt)fireArtilleryField(v);}
 for(let i=artilleryShells.length-1;i>=0;i--){const s=artilleryShells[i],step=liveOVR.active?liveBubbleBoost(s.x-p.x,s.y-p.y)*dt:dt;s.age+=step;
  if(!s.hit&&s.age>=s.duration&&s.cut>=0&&s.age>=s.cut)s.hit=true; // T54: an intercepted site never strikes
  if(!s.hit&&s.age>=s.duration){s.hit=true;sfx('artilleryImpact');const v=artilleryVolleys.find(v=>v.id===s.volley);if(v&&!v.struck&&p.inv<=0&&designInsideHex(p.x-s.x,p.y-s.y,s.radius)){v.struck=true;receivePlayerDamage(A.damage*(1+v.intelligence*GAME.response.artillery.damageScale)*v.damageFactor,true,v.cx,v.cy);p.inv=A.invulnerable;if(p.hp<=0)finish(false);}}
  if(s.age>=s.duration+A.impact){artilleryShells.splice(i,1);artilleryCellPool.push(s);}}
 for(let i=artilleryVolleys.length-1;i>=0;i--){const v=artilleryVolleys[i];if(v.followed&&v.age>v.life&&!artilleryShells.some(s=>s.volley===v.id)){RESPONSE.learning+=(Number(v.struck)-RESPONSE.learning)*GAME.response.artillery.learningRate;artilleryVolleys.splice(i,1);v.bats.length=v.batIds.length=0;artilleryVolleyPool.push(v);}}
}
const artilleryHex=(path,x,y,R)=>{for(let i=0;i<6;i++){const a=i*Math.PI/3,qx=x+Math.cos(a)*R,qy=y+Math.sin(a)*R;if(i)path.lineTo(qx,qy);else path.moveTo(qx,qy);}path.closePath();};
/* GPU hex cells. A barrage is up to cellLimit hexes; as Canvas 2D paths (4-5 fills/strokes over hundreds of contours at
   full resolution) their raster cost lands in the GPU process, outside perf.drawMs. Here each cell is one instanced
   hexagon on its own WebGL2 canvas (#artillery, above #swarm, below #c, outside the Chrono CSS filter so the red stays
   red), and fill, progress fill, rim, centre dot and impact run are computed per fragment: one draw call per frame,
   cost flat in cell count. Hidden when no cell is live. Falls back to the 2D paths if WebGL2 is unavailable or lost. */
const ARTY_GPU={canvas:null,gl:null,program:null,vao:null,buffer:null,u:null,data:null,shown:false,failed:false};
function artilleryGPU(){
 const G=ARTY_GPU;if(G.failed)return null;if(G.gl&&!G.gl.isContextLost())return G;if(G.gl)return null; // lost: 2D until restored
 try{
  const c=document.createElement('canvas');c.id='artillery';c.setAttribute('aria-hidden','true');
  c.style.cssText='position:absolute;inset:0;display:block;width:100vw;height:100vh;z-index:1;pointer-events:none;visibility:hidden';
  swarmCanvas.after(c);
  const gl=c.getContext('webgl2',{alpha:true,antialias:false,depth:false,stencil:false,premultipliedAlpha:true,preserveDrawingBuffer:false});
  if(!gl){c.remove();G.failed=true;return null;}
  const vs=`#version 300 es
layout(location=0) in vec2 corner;layout(location=1) in vec4 cell;layout(location=2) in float q;
uniform vec2 resolution,centre;uniform float zoom;
out vec2 local;out float vpr;out float vq;
void main(){float r=cell.z+4./zoom;vec2 w=cell.xy+corner*r;vec2 s=centre+vec2(.8660254*(w.x-w.y),.5*(w.x+w.y))*zoom;
gl_Position=vec4(s/resolution*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);local=corner*r/cell.z;vpr=cell.w;vq=q;}`;
  const fs=`#version 300 es
precision highp float;
in vec2 local;in float vpr;in float vq;
uniform float pulse,px,tri;uniform vec3 danger,core;out vec4 color;
float hexd(vec2 p){p=abs(p);return max(p.x*.8660254+p.y*.5,p.y)/.8660254;}
vec4 over(vec4 top,vec4 c){return top+c*(1.-top.a);}
float edgeFn(vec2 p,vec2 u,vec2 v){vec2 d=v-u;return (d.x*(p.y-u.y)-d.y*(p.x-u.x))/length(d);}
void main(){float h=hexd(local),fw=max(fwidth(h),1e-5),edge=abs(h-1.)/fw;vec4 c=vec4(0.);
 if(vq<0.){
  float inside=1.-smoothstep(1.-.5*fw,1.+.5*fw,h);
  float a=(.08+.10*vpr)*inside;c=vec4(danger*a,a);
  a=vpr>.02?(1.-smoothstep(vpr-.5*fw,vpr+.5*fw,h))*.22*pulse*inside:0.;c=over(vec4(danger*a,a),c);
  a=(1.-smoothstep(.8*px-.5,.8*px+.5,edge))*pulse;c=over(vec4(danger*a,a),c);
  vec2 ta=vec2(0.,-4.)*tri,tb=vec2(3.5,2.5)*tri,tc=vec2(-3.5,2.5)*tri; // same centre mark as the 2D path (world units / hex)
  float m=min(min(edgeFn(local,ta,tb),edgeFn(local,tb,tc)),edgeFn(local,tc,ta)),mw=max(fwidth(m),1e-5);a=smoothstep(-.5*mw,.5*mw,m);c=over(vec4(core*a,a),c);
 }else{
  float pz=.5+.5*cos(vq*12.566371),fade=(1.-vq)*(1.-vq);h/=.97;fw/=.97;edge=abs(h-1.)/fw;
  float inside=1.-smoothstep(1.-.5*fw,1.+.5*fw,h);
  float a=.22*fade*pz*inside;c=vec4(danger*a,a);
  float half1=(.8+1.1*pz)*px;a=(1.-smoothstep(half1-.5,half1+.5,edge))*fade;c=over(vec4(danger*a,a),c);
  float half2=(.4+.5*pz)*px,run=fract(atan(local.y,local.x)/6.2831853+vq);
  a=(1.-smoothstep(half2-.5,half2+.5,edge))*step(run,.2)*fade*pz;c=over(vec4(core*a,a),c);
 }
 if(c.a<.003)discard;color=c;}`;
  const sh=(type,s)=>{const o=gl.createShader(type);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));return o;};
  const prog=gl.createProgram();gl.attachShader(prog,sh(gl.VERTEX_SHADER,vs));gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
  const fan=[];for(let i=0;i<6;i++){const a=i*Math.PI/3,b=(i+1)*Math.PI/3;fan.push(0,0,Math.cos(a),Math.sin(a),Math.cos(b),Math.sin(b));}
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(fan),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  const limit=GAME.enemyCombat.artillery.cellLimit,buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,limit*5*4,gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.FLOAT,false,20,0);gl.vertexAttribDivisor(1,1);
  gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,1,gl.FLOAT,false,20,16);gl.vertexAttribDivisor(2,1);
  gl.useProgram(prog);const u={};for(const k of ['resolution','centre','zoom','pulse','px','tri','danger','core'])u[k]=gl.getUniformLocation(prog,k);
  const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);gl.uniform3fv(u.danger,rgb(GAME.palette.danger));gl.uniform3fv(u.core,rgb(GAME.palette.dangerCore));
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  c.addEventListener('webglcontextlost',e=>{e.preventDefault();c.style.visibility='hidden';G.shown=false;});
  c.addEventListener('webglcontextrestored',()=>{c.remove();Object.assign(G,{canvas:null,gl:null,program:null});});
  Object.assign(G,{canvas:c,gl,program:prog,vao,buffer,u,data:new Float32Array(limit*5)});return G;
 }catch(e){G.failed=true;G.canvas?.remove();console.warn('artillery GPU off:',e.message||e);return null;}
}
// Size the drawing buffer to the main canvas. Allocation is the expensive step (~700 ms headless at 1280x720 the first
// time), so it runs at run start and while hidden, alongside the other canvases' resize, never inside a barrage.
function sizeArtilleryGPU(G){const c=G.canvas,w=Math.round(W*dpr),h=Math.round(H*dpr);if(c.width!==w||c.height!==h){c.width=w;c.height=h;}return [w,h];}
// Compile, size and run the hex program once, invisibly, at run start: the first barrage would otherwise pay canvas
// creation, buffer allocation, shader compile and pipeline setup in its first frame.
function warmArtilleryGPU(){const G=artilleryGPU();if(!G)return;const gl=G.gl;sizeArtilleryGPU(G);gl.useProgram(G.program);gl.bindVertexArray(G.vao);G.data.fill(0,0,5);G.data[2]=1;
 gl.bindBuffer(gl.ARRAY_BUFFER,G.buffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,G.data,0,5);gl.viewport(0,0,1,1);gl.drawArraysInstanced(gl.TRIANGLES,0,18,1);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);}
function hideArtilleryGPU(){const G=ARTY_GPU;if(G.gl&&!G.gl.isContextLost())sizeArtilleryGPU(G);if(!G.shown)return;G.shown=false;G.canvas.style.visibility='hidden';}
// Returns false when the caller must draw the cells with Canvas 2D instead.
function drawArtilleryGPU(){
 const G=artilleryGPU();if(!G)return false;const gl=G.gl,c=G.canvas,A=GAME.enemyCombat.artillery,imp=A.impact||.35,data=G.data,px0=p.x,py0=p.y;let n=0;
 for(const s of artilleryShells){if(!visible(s.x,s.y,s.radius+10)||s.cut>=0&&(s.age||0)>=s.cut)continue;const dur=s.duration||1,age=s.age||0,o=n*5; // T54: intercepted cells draw in the 2D pass
  data[o]=s.x-px0;data[o+1]=s.y-py0;data[o+2]=s.radius;
  if(!s.hit&&age<dur){data[o+3]=Math.min(1,age/dur);data[o+4]=-1;}else{data[o+3]=1;data[o+4]=Math.min(1,(age-dur)/imp);}n++;}
 if(!n){hideArtilleryGPU();return true;}
 const [w,h]=sizeArtilleryGPU(G);
 gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.useProgram(G.program);gl.bindVertexArray(G.vao);
 const u=G.u;gl.uniform2f(u.resolution,W,H);gl.uniform2f(u.centre,W/2+viewShakeX,H/2+viewShakeY);gl.uniform1f(u.zoom,cameraZoom);
 gl.uniform1f(u.pulse,.7+.3*Math.sin(performance.now()/1000*Math.PI*4));gl.uniform1f(u.px,dpr);gl.uniform1f(u.tri,1/A.hex);
 gl.bindBuffer(gl.ARRAY_BUFFER,G.buffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,n*5);gl.drawArraysInstanced(gl.TRIANGLES,0,18,n);
 if(!G.shown){G.shown=true;c.style.visibility='visible';}
 return true;
}
// Telegraph: faint fill, a progress fill that grows to the rim, a pulsing vermilion rim and a white-hot centre mark; threat lines from each Battery.
// Impact: the rim pulses twice with a white-hot run round the edge, then fades in place (never expands or fragments).
// Cells render on the GPU (drawArtilleryGPU); the batched Path2D code below is the fallback. Threat lines stay on Canvas 2D (at most 24).
function drawConvergenceArtillery(){if(!artilleryShells.length){hideArtilleryGPU();return;}const A=GAME.enemyCombat.artillery,P=GAME.palette,z=cameraZoom,TAU=Math.PI*2,t=performance.now()/1000;
 const gpu=drawArtilleryGPU();
 const base=gpu?null:new Path2D(),grow=gpu?null:new Path2D(),tri=gpu?null:new Path2D(),hit=gpu?null:new Path2D();let tele=0,hitQ=-1,meanP=0;
 const safe=[];for(const s of artilleryShells){if(!visible(s.x,s.y,s.radius+10))continue;const dur=s.duration||1,age=s.age||0;
  if(s.cut>=0&&age>=s.cut){if(age<dur&&safe.length<16)safe.push(s);continue;}
  if(!s.hit&&age<dur){tele++;if(gpu)continue;const pr=Math.min(1,age/dur);artilleryHex(base,s.x,s.y,s.radius);if(pr>.02)artilleryHex(grow,s.x,s.y,s.radius*pr);
   tri.moveTo(s.x,s.y-4);tri.lineTo(s.x+3.5,s.y+2.5);tri.lineTo(s.x-3.5,s.y+2.5);tri.closePath();meanP+=pr;}
  else if(!gpu){artilleryHex(hit,s.x,s.y,s.radius*.97);hitQ=Math.max(hitQ,Math.min(1,(age-dur)/(A.impact||.35)));}}
 ctx.save();
 // T54 intercepted sites: amber, bright green, then faint green until their scheduled impact (design §6 SWP, O-45/O-50)
 if(safe.length){const C=GAME.abilities.sweep.counters;for(const s of safe){const k=s.age-s.cut,col=k<C.amber?'255,176,46':'93,255,138',hot=k<C.amber+C.green,pth=new Path2D();artilleryHex(pth,s.x,s.y,s.radius);
   ctx.fillStyle='rgba('+col+','+(hot?.22:.07)+')';ctx.fill(pth);ctx.strokeStyle='rgba('+col+','+(hot?.9:.35)+')';ctx.lineWidth=(hot?2:1.2)/z;ctx.stroke(pth);}}
 // interceptor launches: short streaks climbing off the player's back, gone offscreen within the travel time
 if(swpCounter.launches.length){ctx.strokeStyle='rgba(157,255,176,.85)';ctx.lineWidth=1.6/z;ctx.beginPath();for(const l of swpCounter.launches){const u=Math.min(1,l.t/.25),c=Math.cos(l.a),sn=Math.sin(l.a),dx=-.7071*c+.7071*sn,dy=-.7071*c-.7071*sn,r0=20+u*260,r1=r0+34;
   ctx.moveTo(p.x+dx*r0,p.y+dy*r0);ctx.lineTo(p.x+dx*r1,p.y+dy*r1);}ctx.stroke();}
 if(tele){if(!gpu){meanP/=tele;const pulse=.7+.3*Math.sin(t*TAU*2);
   ctx.fillStyle='rgba(255,77,31,'+(.08+.10*meanP).toFixed(3)+')';ctx.fill(base);ctx.fillStyle='rgba(255,77,31,'+(.22*pulse).toFixed(3)+')';ctx.fill(grow);
   ctx.globalAlpha=pulse;ctx.strokeStyle=P.danger;ctx.lineWidth=1.6/z;ctx.stroke(base);ctx.globalAlpha=1;ctx.fillStyle=P.dangerCore;ctx.fill(tri);}
  ctx.strokeStyle='rgba(255,77,31,.4)';ctx.lineWidth=1/z;ctx.setLineDash([6/z,5/z]);ctx.lineDashOffset=-t*30/z;ctx.beginPath();
  for(const v of artilleryVolleys){if(v.age>A.telegraph)continue;for(let i=0;i<v.bats.length;i++){const b=v.bats[i];if(b.hp<=0||b.id!==v.batIds[i])continue;ctx.moveTo(b.x,b.y);ctx.lineTo(v.cx,v.cy);}}ctx.stroke();ctx.setLineDash([]);}
 if(hitQ>=0){const q=hitQ,pz=.5+.5*Math.cos(q*TAU*2),fade=(1-q)*(1-q),R=A.hex;
  ctx.fillStyle='rgba(255,77,31,'+(.22*fade*pz).toFixed(3)+')';ctx.fill(hit);ctx.strokeStyle='rgba(255,77,31,'+fade.toFixed(3)+')';ctx.lineWidth=(1.6+2.2*pz)/z;ctx.stroke(hit);
  ctx.strokeStyle='rgba(255,241,232,'+(fade*pz).toFixed(3)+')';ctx.lineWidth=(.8+pz)/z;ctx.setLineDash([R*1.2,R*4.8]);ctx.lineDashOffset=-q*R*6;ctx.stroke(hit);ctx.setLineDash([]);}
 ctx.restore();}
function drawShields(){drawConvergenceShields();drawEnemyStates();}
// Enemy state overlays (owner of enemy drawing; art in NEON.enemyOverlay): Prime rank ring, Hierarch eye-halo by link count, external NVN glow.
// Screen space over the GPU swarm; budgeted by GAME.art.states.overlayBudget (full overlays) and dotBudget (wide-zoom NVN dots).
const enemyStateScratch={rank:0,links:0,nvn:0,shield:0,hierarch:false,height:2.4,rim:''};
function drawEnemyStates(){if(!p)return;const S=GAME.art.states,K=GAME.art.probeSize,z=cameraZoom,st=enemyStateScratch,t=elapsed;let full=signalQuiet?S.overlayBudget>>1:S.overlayBudget,dots=S.dotBudget;
 ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);
 for(const e of enemies){if(e.hp<=0||e.emerge>0||e.captured||e.bossKind>=0)continue;const R=e.response,nv=R&&R.externalMax>0?Math.max(0,R.externalNVN)/R.externalMax:0,hier=e.type===6||e.type===3;if(!(nv>.02||e.prime||hier))continue;
  const q=ringProject(e.x,e.y);if(q.x<-80||q.x>W+80||q.y<-120||q.y>H+60)continue;const rs=K.normal*e.r*z*(e.elite?GAME.elites.scale:1)*(e.bodyScale||1)/(e.giant?3:1)/2.6;
  if(rs<S.dotZoom){if(nv>.02&&dots-->0){ctx.fillStyle=GAME.palette.nvn;ctx.fillRect(q.x-1,q.y-rs*1.6-1,2,2)}continue}if(full--<=0)continue;
  const f=NEON.familyOf(e.type);st.rank=e.prime?3:e.elite?1:0;st.links=R?R.links||0:0;st.nvn=nv;st.shield=0;st.hierarch=hier;st.height=f.p.height;st.rim=f.rim;NEON.enemyOverlay(ctx,q.x+viewShakeX,q.y+viewShakeY,rs,t,st)}
 ctx.restore();}
function shieldBlocks(e,source,x=p.x,y=p.y){return source!=='cataclysm'&&!!findBlockingShield(e,x,y);}
function timeScale(){return liveOVR.ticking?liveOVR.speed:liveWorldSpeed();}

function spireDoorSettings(r){return r.mega?GAME.spires.doors.mega:r.spawnRole==='boss'?GAME.spires.doors.boss:GAME.spires.doors.normal;}
function spireDoorDelay(r){const D=spireDoorSettings(r);return D.split+D.hold+D.retract;}
