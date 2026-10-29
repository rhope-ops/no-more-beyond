/* v27 / Ashen Relic + Obsidian Array.
   Cached artwork, pooled loot and shared simulation clock. No new animation loop. */
const RELIC={startZoom:2.35,lootLimit:768,lootCell:16,mergeCell:64,crawlerBudget:128,spireDebrisBudget:36};
const relicArt={},relicLootGrid=new Map(),relicCrawlers=[],relicLensFrames=[];
const relicMuzzles=[[243.85,105.54],[238.58,115.82],[146.81,128.64],[90.24,141.32],[12.45,83.92],[43.23,58],[42.05,65.71],[223.47,41.89]];
const relicZoomCounts=[0,1000,3500,8500,17000,26000,30000],relicZoomLevels=[2.35,1.75,1.25,.92,.67,.49,.42],relicZoomTimes=[0,75,165,300,450,630,720];
const relicLootColors=['#b0d9c5','#73d9e7','#75a9e4','#bd9de1','#e8c68c','#edf4d8'];
let relicFallbackPilot=null,relicRenderFrame=0;
let relicReady=false,relicArtApplied=false,relicGlow=null,relicHole=null,relicAbsorb=0,relicMergeSerial=0,relicHUDAt=-1,relicDebrisLeft=36;
const relicMuzzlePose={x:0,y:0,sx:0,sy:0,dir:0};

function relicCanvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function relicPilotDirection(){const a=Math.atan2(.5*(Math.cos(aim)+Math.sin(aim)),.866*(Math.cos(aim)-Math.sin(aim)));return (Math.round(a/(Math.PI/4))+8)%8;}
function relicWalking(){return !!(keys.KeyW||keys.KeyA||keys.KeyS||keys.KeyD||keys.ArrowUp||keys.ArrowDown||keys.ArrowLeft||keys.ArrowRight);}
function relicMuzzle(){
 const dir=relicPilotDirection(),m=relicMuzzles[dir],scale=GAME.presentation.pilotScale*.24;
 const bob=relicWalking()?Math.sin(time*13)*.35:0;
 const sx=(m[0]-128)*scale,sy=(m[1]-360)*scale+bob;
 relicMuzzlePose.x=p.x+sy+sx/1.73205;relicMuzzlePose.y=p.y+sy-sx/1.73205;relicMuzzlePose.sx=sx;relicMuzzlePose.sy=sy;relicMuzzlePose.dir=dir;
 return relicMuzzlePose;
}
function preloadRelicArt(){
 if(typeof Image==='undefined'){relicReady=true;return;}
 let remaining=3;
 for(const [key,file] of [['pilot','pilot.webp'],['probes','probes.webp'],['spire','spire.webp']]){
  const img=new Image();
  img.onload=()=>{relicArt[key]=img;if(--remaining===0)finishRelicLoad();};
  img.onerror=()=>{if(--remaining===0)finishRelicLoad();};
  img.src='art/'+file;
 }
 function finishRelicLoad(){
  relicReady=true;relicArtApplied=false;
  if(state==='menu'){$('start').disabled=false;$('start').innerHTML='01 / NEW GAME<small>Fall into the field</small>';}
  floorDirty=sceneDirty=true;
 }
}
function buildRelicPilot(){
 if(!relicArt.pilot)return false;
 machineFrames.length=0;radiantFrames.length=0;phantomAtlas.length=0;
 for(let dir=0;dir<16;dir++)for(let frame=0;frame<4;frame++){
  const facing=Math.round(dir/2)%8,sx=(facing%4)*256,sy=Math.floor(facing/4)*384;
  const c=relicCanvas(152,200),g=c.getContext('2d'),step=[0,1,0,-1][frame],scale=.48,top=180-360*scale,left=76-128*scale;
  // A small cached gait deformation keeps the torso and muzzle attached.
  const split=225,legY=top+split*scale;
  g.drawImage(relicArt.pilot,sx,sy,256,split,left,top+Math.abs(step)*.5,256*scale,split*scale);
  g.drawImage(relicArt.pilot,sx,sy+split,128,384-split,left-step*.8,legY,128*scale,(384-split)*scale-Math.abs(step)*.4);
  g.drawImage(relicArt.pilot,sx+128,sy+split,128,384-split,left+128*scale+step*.8,legY,128*scale,(384-split)*scale);
  machineFrames.push(c);
  const radiant=relicCanvas(152,200),rg=radiant.getContext('2d');rg.drawImage(c,0,0);rg.globalCompositeOperation='source-atop';rg.fillStyle='#b8f5ee';rg.fillRect(0,0,152,200);radiantFrames.push(radiant);
  const phantom=relicCanvas(48,84),pg=phantom.getContext('2d');pg.drawImage(c,0,0,152,200,0,0,48,84);pg.globalCompositeOperation='source-atop';pg.fillStyle='#8de2ef';pg.fillRect(0,0,48,84);phantomAtlas.push(phantom);
 }
 return true;
}
function buildRelicProbes(){
 if(!relicArt.probes)return false;
 projectedAtlas.length=giantAtlas.length=0;
 for(let type=0;type<GAME.probes.length;type++){
  projectedAtlas[type]=[];giantAtlas[type]=[];
  for(const giant of [false,true])for(let mirror=0;mirror<2;mirror++)for(let frame=0;frame<4;frame++){
   const h=giant?128:type===2?124:112,w=giant?124:type===2?112:104,c=relicCanvas(w,h),g=c.getContext('2d'),scale=(h-8)/256,dx=(w-256*scale)/2,dy=3+(frame===1?-.7:frame===3?.7:0);
   g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.save();if(mirror){g.translate(w,0);g.scale(-1,1);}
   g.drawImage(relicArt.probes,((type%6)%3)*256,Math.floor((type%6)/3)*256,256,256,dx,dy,256*scale,256*scale);g.restore();
   c.anchorX=w/2;c.anchorY=dy+220*scale;c.fullW=giant?128:type===2?114:88;c.fullH=giant?128:type===2?72:56;c.renderScale=giant?.7:.40;
   // The source has two mirrored facings, not twelve independent paintings. Share identical cells.
   for(let dir=mirror*6;dir<(mirror+1)*6;dir++)(giant?giantAtlas:projectedAtlas)[type][dir*4+frame]=c;
  }
 }
 return true;
}
function buildRelicSpireArt(){
 if(!relicArt.spire)return;
 for(let style=0;style<5;style++){
  spireArt[style]=[];
  for(let stage=0;stage<5;stage++){
   const c=relicCanvas(320,640),g=c.getContext('2d'),source=[0,1,2,3,3][stage],width=[1,.86,.72,1.12,.9][style],height=[1,1.03,1.08,.88,1][style];
   g.save();g.translate(160,614);g.scale(width,height);g.drawImage(relicArt.spire,source*320,0,320,640,-160,-614,320,640);g.restore();
   // Distinct silhouette caps, with one restrained type-specific seam.
   const color=['#73b6b9','#9ccdb8','#c7c28a','#d0b08a','#ce9892'][style];
   g.strokeStyle=color;g.globalAlpha=.55;g.lineWidth=2;
   g.beginPath();g.moveTo(160-17*width,480);g.lineTo(160-12*width,440);g.lineTo(160-15*width,405);g.stroke();
   spireArt[style].push(c);
  }
 }
}
function applyRelicArt(){
 if(relicArtApplied)return;
 buildRelicPilot();buildRelicProbes();buildRelicSpireArt();
 relicArtApplied=true;floorDirty=sceneDirty=true;
}

function unlinkRelicLoot(g){
 if(gemCells.get(g.key)===g)gemCells.delete(g.key);
 const b=g.lootBucket;if(!b)return;const last=b.pop();
 if(last!==g){b[g.lootSlot]=last;last.lootSlot=g.lootSlot;}
 if(!b.length)relicLootGrid.delete(g.lootKey);
 g.lootBucket=null;g.lootSlot=-1;
}
function resetRelicLoot(){relicLootGrid.clear();relicMergeSerial=0;relicAbsorb=0;}
function closestRelicLoot(x,y){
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
function addRelicGem(x,y,value){
 if(!(value>0)||!Number.isFinite(value))return;
 const key=Math.floor(x/16)*65536+Math.floor(y/16),old=gemCells.get(key);
 if(old&&!old.attract&&time-old.born>.2&&(old.x-x)**2+(old.y-y)**2<16*16){old.value+=value;old.units++;return;}
 if(gems.length>=RELIC.lootLimit){const near=old&&!old.attract?old:closestRelicLoot(x,y);if(near){near.value+=value;near.units++;return;}}
 const g=gemPool.pop()||{};Object.assign(g,{x,y,value,key,kind:'normal',units:1,born:time,attract:false,flySpeed:0,designTransit:false,lootBucket:null,lootSlot:-1});
 const cell=Math.floor(x/64)*65536+Math.floor(y/64);let bucket=relicLootGrid.get(cell);if(!bucket)relicLootGrid.set(cell,bucket=[]);
 g.lootKey=cell;g.lootSlot=bucket.length;g.lootBucket=bucket;bucket.push(g);gemCells.set(key,g);gems.push(g);
}
function updateRelicLoot(dt){
 const radius=p.magnet*(time<p.collectUntil?2:1),reach2=radius*radius;
 for(let i=gems.length-1;i>=0;i--){
  const g=gems[i],dx=p.x-g.x,dy=p.y-g.y,d2=dx*dx+dy*dy;
  if(!g.attract&&(d2<reach2||p.vacuum>0)){g.attract=true;g.flySpeed=Math.max(620,p.speed*1.8+200);unlinkRelicLoot(g);}
  if(!g.attract)continue;
  const d=Math.sqrt(d2);g.flySpeed=Math.min(Math.max(2500,p.speed*2.2),g.flySpeed+dt*2200);
  const transit=1+(typeof designNode==='function'?.20*designNode('utilityCrystalTransit')+.10*(p.arenaCollection?designNode('utilityCollectionReach'):0):0),step=Math.min(d,g.flySpeed*dt*transit);
  if(d<=step+12){
   xp+=g.value;absorbExperience(g.value);relicAbsorb=Math.min(.3,relicAbsorb+.08);
   unlinkRelicLoot(g);recycle(gems,i,gemPool);
   if(xp>=need){levelUp();break;}
  }else {g.x+=dx/d*step;g.y+=dy/d*step;}
 }
}
function drawRelicLoot(){
 for(let band=0;band<6;band++){
  ctx.fillStyle=relicLootColors[band];ctx.beginPath();
  for(const g of gems){
   const tier=g.value<1?0:g.value<5?1:g.value<20?2:g.value<80?3:g.value<300?4:5;
   if(tier!==band||!visible(g.x,g.y,12))continue;
   const r=2.5+band*.65;ctx.moveTo(g.x,g.y-r*1.5);ctx.lineTo(g.x+r*.75,g.y);ctx.lineTo(g.x,g.y+r);ctx.lineTo(g.x-r*.75,g.y);ctx.closePath();
  }
  ctx.fill();
 }
}

function buildRelicRegolith(){
 const n=256,c=relicCanvas(n,n),g=c.getContext('2d'),im=g.createImageData(n,n),layers=[];
 for(const size of [2,4,8,16,32]){const grid=new Float32Array(size*size);for(let i=0;i<grid.length;i++)grid[i]=hash(i+size*19,size+94);layers.push({size,grid});}
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  let noise=0,total=0,amp=1;
  for(const l of layers){
   const gx=x/(n-1)*l.size,gy=y/(n-1)*l.size,ix=Math.floor(gx),iy=Math.floor(gy),fx=gx-ix,fy=gy-iy,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy),size=l.size;
   const a=l.grid[(iy%size)*size+ix%size],b=l.grid[(iy%size)*size+(ix+1)%size],d=l.grid[((iy+1)%size)*size+ix%size],e=l.grid[((iy+1)%size)*size+(ix+1)%size];
   noise+=((a+(b-a)*sx)*(1-sy)+(d+(e-d)*sx)*sy)*amp;total+=amp;amp*=.48;
  }
  const grain=(((x%(n-1))*73856093)^((y%(n-1))*19349663))>>>0;
  const v=(noise/total-.5)*18+(grain&255)/255*1.5,o=(y*n+x)*4;
  im.data[o]=151+v;im.data[o+1]=148+v;im.data[o+2]=138+v*.9;im.data[o+3]=255;
 }
 g.putImageData(im,0,0);regolithArt=relicCanvas(1024,1024);regolithArt.getContext('2d').drawImage(c,0,0,1024,1024);return regolithArt;
}
function buildRelicRing(){
 ringArt.length=0;ringFinalArt=null;
 for(let stage=0;stage<4;stage++){
  const c=relicCanvas(2048,2048),g=c.getContext('2d');g.translate(1024,1024);g.scale(2048/3000,2048/3000);g.lineJoin='bevel';
  for(let i=0;i<96;i++){
   const a=i*Math.PI/48,b=(i+1)*Math.PI/48,inner=RING.radius,outer=RING.wall;
   g.beginPath();g.moveTo(Math.cos(a)*inner,Math.sin(a)*inner);g.lineTo(Math.cos(b)*inner,Math.sin(b)*inner);g.lineTo(Math.cos(b)*outer,Math.sin(b)*outer);g.lineTo(Math.cos(a)*outer,Math.sin(a)*outer);g.closePath();
   g.fillStyle=['#77766be8','#5d615de8','#3b484be8','#273b42ed'][stage];g.fill();g.strokeStyle='#b4ae9366';g.lineWidth=2;g.stroke();
   // Repeating structural plates are deliberate construction, not rocky noise.
   g.save();g.rotate(a);g.fillStyle=i%4?'#3e4b4c':'#283940';g.fillRect(inner+6,-3,outer-inner-12,6);
   if(i%4===0){g.fillStyle=stage>1?'#b3c6be':'#8b9082';g.fillRect(inner-12,-7,outer-inner+25,14);g.fillStyle='#26373d';g.fillRect(inner+14,-4,outer-inner-28,8);}
   if(stage>1){g.fillStyle='#6aa8a3';g.globalAlpha=stage===3?.65:.25;g.fillRect(inner+35,5,42,2);g.globalAlpha=1;}
   g.restore();
  }
  g.strokeStyle='#232f35';g.lineWidth=14;g.beginPath();g.arc(0,0,RING.radius+18,0,Math.PI*2);g.stroke();
  g.strokeStyle='#d0c4a66b';g.lineWidth=3;g.beginPath();g.arc(0,0,RING.radius+29,0,Math.PI*2);g.stroke();
  if(stage>0)for(let i=0;i<18;i++){
   const a=i*Math.PI/9+.08;g.save();g.rotate(a);g.strokeStyle=stage===1?'#746f6140':'#354d5266';g.lineWidth=stage===1?2:3;
   g.beginPath();g.moveTo(stage===1?800:400,0);g.lineTo(1010,0);g.lineTo(1030,24);g.lineTo(1260,24);g.stroke();
   if(stage>1){g.strokeStyle='#465b5a77';g.strokeRect(1040,30,140,30);g.strokeRect(1100,-32,110,20);}g.restore();
  }
  ringArt.push(c);
 }
}

function updateRelicDps(dt){
 dpsTime+=dt;dpsStep+=dt;
 while(dpsStep>=.1){dpsStep-=.1;dpsSlot=(dpsSlot+1)%damageBins.length;dpsSum-=damageBins[dpsSlot];damageBins[dpsSlot]=0;}
 damageBins[dpsSlot]+=damagePending;dpsSum+=damagePending;damagePending=0;dps=Math.max(0,dpsSum/GAME.camera.dpsWindow);peakDps=Math.max(peakDps,dps);
 displayDps+=(dps-displayDps)*(1-Math.exp(-Math.max(0,dt)*12));
 const counts=relicZoomCounts,zooms=relicZoomLevels,times=relicZoomTimes;
 const advance=roundElapsed()<20?0:60*Math.max(0,Math.log2(Math.max(1,peakDps/expectedDps())));
 let stage=0;for(let i=1;i<counts.length;i++)if(enemies.length>=counts[i]&&roundElapsed()+advance>=times[i])stage=i;
 if(stage>pressureStage){pressureStage=stage;pickupNotice='SWARM HORIZON '+stage+' / '+enemies.length.toLocaleString()+' CONTACTS';pickupNoticeUntil=elapsed+2;}
 pressureCamera=Math.min(pressureCamera,zooms[stage]);cameraTarget=pressureCamera;
 dpsHudClock+=dt;if(dpsHudClock>=1/30){dpsHudClock%=1/30;$('dps-value').textContent=formatDps(displayDps);$('dps-tier').textContent=dpsTier(peakDps).name;}
}
function updateRelicHUD(){
 if(!p||elapsed-relicHUDAt<.1)return;relicHUDAt=elapsed;
 const phase=roundElapsed()<240?'CONTACT':roundElapsed()<480?'ENCIRCLEMENT':roundElapsed()<720?'REVELATION':'DISCHARGE';
 $('run-phase').textContent=phase;
 $('shield-readout').textContent='+'+Math.ceil(p.shellHP||0)+' SHIELD';$('shield-readout').classList[p.shellHP>0?'remove':'add']('hidden');
 $('player-vitals').setAttribute('data-critical',p.hp<p.max*.3?'true':'false');
 $('hp').style.width=Math.max(0,p.hp/p.max*100)+'%';$('xpfill').style.width=Math.min(100,xp/need*100)+'%';
 $('healthlabel').textContent='VIT '+Math.ceil(Math.max(0,p.hp))+' / '+Math.ceil(p.max);
 const pct=Number.isFinite(need)&&need>0?Math.max(0,Math.min(100,Math.floor(xp/need*100))):0;
 const label='<span>LVL '+String(level).padStart(2,'0')+'</span><span>'+pct+'%</span>';
 if($('level').innerHTML!==label)$('level').innerHTML=label;
}
function finishRelic(win){
 if(state==='end')return;
 droneLife=0;clrBeam=null;const earned=recordRun(win),seconds=roundElapsed();
 let bestWeapon=0,total=0;for(let i=0;i<weaponTotals.length;i++){total+=weaponTotals[i];if(i<6&&weaponTotals[i]>weaponTotals[bestWeapon])bestWeapon=i;}
 const lastRun=meta.runs.at(-1);if(lastRun){lastRun.totalDamage=total;lastRun.peakDps=peakDps;lastRun.weaponDamage=Array.from(weaponTotals);saveMeta();}
 cancelAim();state='end';$('end').classList.remove('hidden');$('pause').classList.add('hidden');
 $('endtag').textContent=win?'DISCHARGE COMPLETE':'SIGNAL LOST';$('endtitle').innerHTML=win?'No more.<br>Beyond.':'Signal lost.';
 const rows=[['SURVIVAL',format(seconds)+' / 15:00'],['LVL',String(level)],['ELIMINATED',kills.toLocaleString()],['TOTAL DAMAGE',formatDps(total)],['PEAK DPS',formatDps(peakDps)],['STRONGEST WEAPON',total>0?ledgerNames[bestWeapon]:'-']];
 $('summary').innerHTML='<div class="result-echoes"><strong>+'+earned.toLocaleString()+'</strong><span>ECHOES RECOVERED</span></div><dl class="result-stats">'+rows.map(q=>'<div><dt>'+q[0]+'</dt><dd>'+q[1]+'</dd></div>').join('')+'</dl><div class="result-wallet">'+meta.echoes.toLocaleString()+' ECHOES AVAILABLE</div>';
 best=Math.max(best,kills);try{localStorage.setItem('nmb-best',best);}catch{}
}

/* All optical stamps are baked once. NAM never reads back the live canvas. */
function buildRelicFX(){
 relicGlow=relicCanvas(128,128);let g=relicGlow.getContext('2d'),v=g.createRadialGradient(64,64,0,64,64,64);
 v.addColorStop(0,'#efffff');v.addColorStop(.07,'#ccfaff');v.addColorStop(.18,'#68d7e9b0');v.addColorStop(.42,'#319ebc32');v.addColorStop(1,'#185b7900');g.fillStyle=v;g.fillRect(0,0,128,128);
 relicHole=relicCanvas(192,192);g=relicHole.getContext('2d');v=g.createRadialGradient(96,96,28,96,96,92);
 v.addColorStop(0,'#02080d');v.addColorStop(.17,'#02080d');v.addColorStop(.25,'#a7e7ed');v.addColorStop(.285,'#5bb9ceba');v.addColorStop(.4,'#155a7955');v.addColorStop(.7,'#14374b18');v.addColorStop(1,'#15374b00');g.fillStyle=v;g.fillRect(0,0,192,192);
 const source=regolithArt.getContext('2d').getImageData(0,0,1024,1024).data;
 for(let k=0;k<16;k++){
  const c=relicCanvas(128,128),cg=c.getContext('2d'),image=cg.createImageData(128,128);
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
   const dx=x-64,dy=y-64,r=Math.hypot(dx,dy),a=Math.atan2(dy,dx)+(.5+k/90)*Math.exp(-r/27),rr=r+18*Math.exp(-r/32),sx=(Math.floor(512+Math.cos(a)*rr*7)+1024)%1024,sy=(Math.floor(512+Math.sin(a)*rr*7)+1024)%1024,o=(y*128+x)*4,q=(sy*1024+sx)*4;
   image.data[o]=source[q]*.84;image.data[o+1]=source[q+1]*.88;image.data[o+2]=source[q+2]*.94;image.data[o+3]=r<60?Math.min(215,(60-r)*20):0;
  }
  cg.putImageData(image,0,0);cg.translate(64,64);cg.strokeStyle='#c0d0c44a';cg.lineWidth=.6;
  for(let i=0;i<5;i++){cg.beginPath();for(let j=0;j<20;j++){const t=j/19,a=i*1.256+t*.7+k*.012,r=20+t*40;cg.lineTo(Math.cos(a)*r,Math.sin(a)*r);}cg.stroke();}relicLensFrames.push(c);
 }
 // Rectangular structural chips replace the former volcanic pebble debris.
 rockChip=relicCanvas(28,28);g=rockChip.getContext('2d');g.fillStyle='#253137';g.strokeStyle='#b2aa8b';g.lineWidth=1;g.beginPath();g.moveTo(3,7);g.lineTo(21,3);g.lineTo(25,20);g.lineTo(8,25);g.closePath();g.fill();g.stroke();g.strokeStyle='#576666';g.beginPath();g.moveTo(8,8);g.lineTo(19,7);g.lineTo(21,17);g.stroke();
 rubbleArt=relicCanvas(128,128);g=rubbleArt.getContext('2d');for(let i=0;i<18;i++){g.save();g.translate(64+(hash(i,4)-.5)*100,64+(hash(i,12)-.5)*75);g.rotate(hash(i,29)*6);const d=8+hash(i,43)*16;g.drawImage(rockChip,-d/2,-d/2,d,d);g.restore();}
}
function drawRelicPilot(){
 if(!relicArt.pilot){relicFallbackPilot();return;}
 const dir=relicPilotDirection(),step=relicWalking()?Math.floor(time*12)%4:0,index=dir*8+step,altitude=landingAltitude();
 ctx.save();ctx.translate(p.x,p.y);ctx.transform(.57735,-.57735,1,1,0,0);
 ctx.fillStyle='#14212a63';ctx.beginPath();ctx.ellipse(0,2,6,2.5,0,0,Math.PI*2);ctx.fill();ctx.translate(-altitude*.24,-altitude);drawEnergyAura();
 if(relicAbsorb>0){ctx.globalAlpha=relicAbsorb;ctx.drawImage(relicGlow,-14,-22,28,28);ctx.globalAlpha=1;}
 ctx.scale(GAME.presentation.pilotScale,GAME.presentation.pilotScale);if(p.inv>0)ctx.globalAlpha=.8+.2*Math.sin(time*45);
 ctx.drawImage(machineFrames[index],-38,-90,76,100);const strength=energyStrength();if(strength>0){ctx.globalAlpha=strength*.5;ctx.drawImage(radiantFrames[index],-38,-90,76,100);}ctx.restore();
 if(p.rifleFlash>0&&drop<=0){const m=relicMuzzle();ctx.save();ctx.translate(m.x,m.y);ctx.transform(.57735,-.57735,1,1,0,0);ctx.globalAlpha=p.rifleFlash/.045;ctx.drawImage(relicGlow,-5,-5,10,10);ctx.restore();}
}
function drawRelicLocator(){
 if(!p||drop>0)return;const s=screenPoint(p.x,p.y),z=1/cameraZoom;
 ctx.save();ctx.beginPath();ctx.moveTo(s.x-5*z,s.y+8*z);ctx.lineTo(s.x,s.y+11*z);ctx.lineTo(s.x+5*z,s.y+8*z);ctx.strokeStyle='#152f38';ctx.lineWidth=3.5*z;ctx.stroke();ctx.strokeStyle='#b5e9e9';ctx.lineWidth=1.15*z;ctx.stroke();ctx.restore();
}
function drawRelicGroundJoints(){
 // Very sparse, deterministic traces. Their scale is large enough to avoid a tile-grid appearance.
 if(!p)return;ctx.save();ctx.strokeStyle='#6c6f651c';ctx.lineWidth=1.3;ctx.beginPath();
 const cx=Math.floor(p.x/960),cy=Math.floor(p.y/960);
 for(let i=cx-2;i<=cx+2;i++)for(let j=cy-2;j<=cy+2;j++){if(hash(i+30,j+81)<.77)continue;const x=i*960+140,y=j*960+220;ctx.moveTo(x,y);ctx.lineTo(x+110,y+30);ctx.lineTo(x+135,y+16);ctx.lineTo(x+220,y+34);}ctx.stroke();ctx.restore();
}
function drawRelicSpires(front){
 if(!relicArt.spire){drawNaturalSpires(front);return;}
 const depth=p?p.x+p.y:0;
 for(const r of rocks){
  const h=hives.get(hiveKey(r)),z=spireHeight(r);if(isSpentSpire(r)||h?.destroyed||(r.x+r.y>depth)!==front||!visible(r.x,r.y-z*.7,z+150))continue;
  const style=spireStyle(r).shape,age=h?.broken?time-h.brokenAt:-1,rise=h?Math.min(1,h.rise/(h.opening?2.4:GAME.spires.riseTime)):0,sx=r.r/80,sy=r.h/576;
  let stage=h?.broken?Math.min(3,1+age*3):Math.max(0,(rise-.58)/.42),a=Math.floor(stage),b=Math.min(3,a+1),mix=stage-a;
  ctx.save();if(z>22){ctx.globalAlpha=.38;ctx.drawImage(spireShadow,r.x-r.r*1.4,r.y-r.r*1.4,r.r*2.8,r.r*2.8);ctx.globalAlpha=1;}
  ctx.translate(r.x,r.y);ctx.transform(.57735,-.57735,1,1,0,0);
  ctx.beginPath();ctx.rect(-r.r*2.5,-r.h-90,r.r*5,r.h+98);ctx.clip();const yy=-614*sy+r.h-z;
  ctx.drawImage(spireArt[style][a],-160*sx,yy,320*sx,640*sy);
  if(mix>.01){ctx.globalAlpha=mix;ctx.drawImage(spireArt[style][b],-160*sx,yy,320*sx,640*sy);ctx.globalAlpha=1;}
  // Plates detach from the upper fissure, fall under gravity, and settle at the base.
  if(age>=.1&&age<1.5)for(let k=0;k<6&&relicDebrisLeft>0;k++,relicDebrisLeft--){
   const t=Math.max(0,age-.1-k*.045),side=k%2?1:-1,fall=Math.min(r.h*.65,t*t*r.h*1.05),xx=side*(r.r*.12+t*r.r*(.5+k*.12)),yy=-r.h*.65+fall;
   ctx.save();ctx.translate(xx,yy);ctx.rotate(side*t*(.6+k*.08));ctx.globalAlpha=Math.min(1,(1.5-age)*3);const d=(11+k%3*5)*sx;ctx.drawImage(rockChip,-d/2,-d/2,d,d*1.65);ctx.restore();
  }
  ctx.restore();
  if(h&&(!h.broken||age<1.3)&&visible(r.x,r.y,150)){
   ctx.save();ctx.strokeStyle='#373f3c88';ctx.lineWidth=1;ctx.beginPath();for(let k=0;k<6;k++){const a=k*2.399,dx=Math.cos(a)*r.r,dy=Math.sin(a)*r.r;ctx.moveTo(r.x+dx*.7,r.y+dy*.7);ctx.lineTo(r.x+dx*(1.1+rise*.5),r.y+dy*(1.1+rise*.5));}ctx.stroke();
   if(dustSprite&&!signalQuiet)for(let k=0;k<3;k++){const t=(elapsed*.6+k/3)%1,a=k*2.399;ctx.globalAlpha=(1-t)*.16;const d=40+t*50;ctx.drawImage(dustSprite,r.x+Math.cos(a)*r.r-d/2,r.y+Math.sin(a)*r.r-d/2,d,d);}ctx.restore();
  }
 }
}
const relicCrawlPoint={x:0,y:0,alpha:1};
function relicCrawlPose(e){
 const r=e.hive.r,t=Math.max(0,Math.min(1,1-e.emerge)),side=e.crawlSide||0,sideX=side*r.r*.27,sideY=-side*r.r*.27;
 // Counter-isometric screen height maps equally into world x/y. The body follows the tower face.
 let lift,offset;
 if(t<.2){lift=r.h*(.5-.04*t/.2);offset=t/.2*.14;}
 else if(t<.76){const f=(t-.2)/.56;lift=r.h*(.46*(1-f)+.09*f);offset=.14+.46*f;}
 else{const f=smooth((t-.76)/.24);lift=r.h*.09*(1-f);offset=.6+.4*f;}
 const baseX=r.x+(e.x-r.x)*offset+sideX*(1-t),baseY=r.y+(e.y-r.y)*offset+sideY*(1-t);
 relicCrawlPoint.x=baseX-lift;relicCrawlPoint.y=baseY-lift;relicCrawlPoint.alpha=Math.min(1,t/.065);return relicCrawlPoint;
}
function drawRelicCrawlers(){
 let budget=signalQuiet?32:RELIC.crawlerBudget;ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);
 for(const e of relicCrawlers){
  if(budget<=0)break;if(e.emerge<=0||e.hp<=0||!e.hive||e.hive.destroyed)continue;const hive=e.hive;
  if(hive.relicDrawFrame!==relicRenderFrame){hive.relicDrawFrame=relicRenderFrame;hive.relicDrawCount=0;}if(hive.relicDrawCount>=(signalQuiet?4:12))continue;
  const q=relicCrawlPose(e);if(!visible(q.x,q.y,55))continue;const c=(e.giant?giantAtlas:projectedAtlas)[e.type]?.[(e.id%12)*4+(Math.floor(time*15)+e.id)%4];if(!c)continue;
  hive.relicDrawCount++;budget--;const dx=q.x-p.x,dy=q.y-p.y,x=W/2+.866*(dx-dy)*cameraZoom+viewShakeX,y=H/2+.5*(dx+dy)*cameraZoom+viewShakeY,scale=cameraZoom*(c.renderScale||1)*(e.bodyScale||1)/(e.giant?3:1)*(.75+.25*smooth(Math.max(0,Math.min(1,(1-e.emerge-.65)/.35))));ctx.globalAlpha=q.alpha;ctx.drawImage(c,x-c.anchorX*scale,y-c.anchorY*scale,c.width*scale,c.height*scale);
 }ctx.restore();
}
function relicConePath(x,y,range,angle,half){ctx.beginPath();ctx.moveTo(x,y);ctx.arc(x,y,Math.max(.01,range),angle-half,angle+half);ctx.closePath();}
function drawRelicCLRPreview(){
 if(!clrHolding||!p)return;const d=clrDirection(),a=Math.atan2(d.y,d.x),range=p.pathRange,half=clrHalfAngle(),t=Math.min(1,clrWindup/GAME.swarmTuning.clrCharge),z=1/cameraZoom;
 ctx.save();relicConePath(p.x,p.y,range,a,half);ctx.fillStyle='#064c6021';ctx.fill();ctx.strokeStyle='#123440c9';ctx.lineWidth=5*z;ctx.stroke();ctx.strokeStyle='#a4e2e6';ctx.lineWidth=2.1*z;ctx.stroke();
 if(t>0){relicConePath(p.x,p.y,range*t,a,half);ctx.fillStyle='#1385a64f';ctx.fill();ctx.strokeStyle='#e1fcf8';ctx.lineWidth=2.4*z;ctx.stroke();}
 ctx.strokeStyle='#c8f0ee';ctx.lineWidth=1.15*z;ctx.beginPath();for(let i=0;i<=12;i++){const b=a-half+i*half/6,c=Math.cos(b),s=Math.sin(b);ctx.moveTo(p.x+c*(range-6*z),p.y+s*(range-6*z));ctx.lineTo(p.x+c*(range+5*z),p.y+s*(range+5*z));}ctx.stroke();ctx.restore();
}
function drawRelicCLR(){
 if(!clrBeam)return;const b=clrBeam,t=1-b.life/b.duration,front=Math.min(1,.06+t*5.5),a=Math.atan2(b.uy,b.ux),z=1/cameraZoom,alpha=Math.min(1,b.life*4.5),r=b.range*front;
 ctx.save();ctx.globalAlpha=alpha;relicConePath(b.a.x,b.a.y,r,a,b.half);ctx.fillStyle='#07527180';ctx.fill();ctx.strokeStyle='#7bdded';ctx.lineWidth=4.2*z;ctx.stroke();ctx.strokeStyle='#e4fff8';ctx.lineWidth=1.4*z;ctx.stroke();
 ctx.globalAlpha=alpha*.45;ctx.strokeStyle='#6ebcd4';ctx.lineWidth=1.2*z;ctx.beginPath();ctx.arc(b.a.x,b.a.y,r*.96,a-b.half,a+b.half);ctx.stroke();
 const n=signalQuiet?4:9;ctx.globalAlpha=alpha*.8;ctx.strokeStyle='#9ce5eb';ctx.lineWidth=1.25*z;ctx.beginPath();for(let i=0;i<n;i++){const q=a-b.half+(i+.5)/n*b.half*2,c=Math.cos(q),s=Math.sin(q),lo=.14+(i%3)*.13;ctx.moveTo(b.a.x+c*r*lo,b.a.y+s*r*lo);ctx.lineTo(b.a.x+c*r,b.a.y+s*r);}ctx.stroke();
 if(t<.18){ctx.globalAlpha=(1-t/.18)*.8;ctx.drawImage(relicGlow,b.a.x-23,b.a.y-23,46,46);}ctx.restore();
}
function relicRadius(s,r,label){
 const z=1/cameraZoom;ctx.fillStyle='#0c58721a';ctx.strokeStyle='#a5e4e9';ctx.lineWidth=2*z;ctx.beginPath();ctx.ellipse(s.x,s.y,r*1.225,r*.707,0,0,Math.PI*2);ctx.fill();ctx.stroke();
 ctx.strokeStyle='#a8e8e9';ctx.lineWidth=1.2*z;ctx.beginPath();for(let i=0;i<12;i++){const a=i*Math.PI/6;ctx.moveTo(s.x+Math.cos(a)*r*1.225,s.y+Math.sin(a)*r*.707);ctx.lineTo(s.x+Math.cos(a)*(r*1.225+5*z),s.y+Math.sin(a)*(r*.707+5*z));}ctx.stroke();
 if(label){ctx.fillStyle='#d5f3ef';ctx.font='500 '+11*z+'px NMB';ctx.textAlign='center';ctx.fillText(label,s.x,s.y+r*.707+19*z);}
}
function drawRelicNAM(){
 if(!p)return;ctx.save();
 if(nabAim){const q=nabTarget(),a=screenPoint(p.x,p.y),b=screenPoint(q.x,q.y),z=1/cameraZoom;relicRadius(b,p.nabRadius,'NAM / CAPTURE RADIUS');ctx.strokeStyle='#8fd5e2bb';ctx.lineWidth=1.4*z;ctx.beginPath();ctx.moveTo(a.x,a.y-9);ctx.quadraticCurveTo((a.x+b.x)/2,(a.y+b.y)/2-100,b.x,b.y);ctx.stroke();ctx.drawImage(relicGlow,b.x-10,b.y-10,20,20);}
 const step=Math.max(1,Math.ceil(namCores.length/(signalQuiet?4:12)));
 for(let i=0;i<namCores.length;i+=step){const n=namCores[i];if(n.stage==='flight'){const t=Math.min(1,n.t/GAME.abilities.nab.flight),s=screenPoint(n.a.x+(n.b.x-n.a.x)*t,n.a.y+(n.b.y-n.a.y)*t);s.y-=Math.sin(t*Math.PI)*100;ctx.drawImage(relicGlow,s.x-25,s.y-25,50,50);ctx.fillStyle='#d9ffff';ctx.beginPath();ctx.arc(s.x,s.y,3,0,Math.PI*2);ctx.fill();continue;}
  const s=screenPoint(n.b.x,n.b.y),charge=Math.min(1,n.t/2),core=Math.min(55,n.radius*.28)*(1+Math.log2(1+n.captured)*.012),f=relicLensFrames[Math.floor(elapsed*18)%16];
  if(!visible(n.b.x,n.b.y,n.radius+80))continue;
  ctx.globalAlpha=.7;ctx.drawImage(f,s.x-n.radius*1.225,s.y-n.radius*.707,n.radius*2.45,n.radius*1.414);ctx.globalAlpha=1;
  // The event horizon is dark and opaque; accretion is tight rather than a luminous orb.
  ctx.drawImage(relicHole,s.x-core*1.8,s.y-core*1.8,core*3.6,core*3.6);
  ctx.save();ctx.translate(s.x,s.y);ctx.rotate(-.16);ctx.strokeStyle='#6ebbd6b0';ctx.lineWidth=3/cameraZoom;ctx.beginPath();ctx.ellipse(0,0,core*1.65,core*.38,0,Math.PI,Math.PI*2);ctx.stroke();ctx.strokeStyle='#b8edf0';ctx.lineWidth=1.4/cameraZoom;ctx.beginPath();ctx.ellipse(0,0,core*1.65,core*.38,0,0,Math.PI);ctx.stroke();ctx.restore();
  ctx.strokeStyle='#64a8b252';ctx.lineWidth=1/cameraZoom;ctx.beginPath();ctx.ellipse(s.x,s.y,n.radius*1.225,n.radius*.707,0,0,Math.PI*2);ctx.stroke();
  const z=1/cameraZoom;ctx.strokeStyle='#cff3ee';ctx.lineWidth=2.1*z;ctx.beginPath();ctx.arc(s.x,s.y,core*1.12,-Math.PI/2,-Math.PI/2+charge*Math.PI*2);ctx.stroke();
  if(i===0){ctx.font='600 '+10*z+'px NMB';ctx.fillStyle='#d0e8e3';ctx.textAlign='center';ctx.fillText(n.captured.toLocaleString()+' / COMPRESSED',s.x,s.y+core+18*z);}
 }
 for(let i=0;i<Math.min(namBursts.length,signalQuiet?2:8);i++){const b=namBursts[i],s=screenPoint(b.x,b.y),t=1-b.life/.6,r=b.radius*Math.sqrt(Math.max(0,t));ctx.globalAlpha=Math.max(0,1-t);ctx.strokeStyle='#d0f5f3';ctx.lineWidth=Math.max(1,6*(1-t))/cameraZoom;ctx.beginPath();ctx.ellipse(s.x,s.y,r*1.225,r*.707,0,0,Math.PI*2);ctx.stroke();if(t<.25){const d=70*(1-t*3);ctx.drawImage(relicGlow,s.x-d,s.y-d,d*2,d*2);}}
 ctx.restore();
}
function drawRelicIntake(){
 if(!liveVortices)return;let budget=signalQuiet?48:128;ctx.save();
 for(const q of namIntake){if(q.life<=0||budget<=0)continue;let n=null;for(const core of namCores)if(core.id===q.castId&&core.stage==='vortex'){n=core;break;}if(!n)continue;
  const t=1-q.life/q.duration;if(t>.91)continue;budget--;const ease=1-Math.pow(1-t,2.2),dx=q.x-n.b.x,dy=q.y-n.b.y,twist=Math.sin(t*Math.PI)*q.turn*.35,x=n.b.x+dx*(1-ease)-dy*twist,y=n.b.y+dy*(1-ease)+dx*twist,s=screenPoint(x,y),end=screenPoint(n.b.x,n.b.y),c=(q.giant?giantAtlas:projectedAtlas)[q.type]?.[(q.id%12)*4];if(!c)continue;
  const scale=q.scale*(c.renderScale||1)*(1-t*.85),stretch=1+t*1.6;ctx.save();ctx.translate(s.x,s.y);ctx.rotate(Math.atan2(end.y-s.y,end.x-s.x)+Math.PI/2);ctx.globalAlpha=Math.min(1,q.life*15);ctx.drawImage(c,-c.anchorX*scale/Math.sqrt(stretch),-c.anchorY*scale*stretch,c.width*scale/Math.sqrt(stretch),c.height*scale*stretch);ctx.restore();
 }ctx.restore();
}
function relicBeam(ax,ay,bx,by,width,alpha=1){
 ctx.save();ctx.globalAlpha*=alpha;line(ax,ay,bx,by,'#1d9bc644',width*4);line(ax,ay,bx,by,'#5ed5edb3',width*1.8);line(ax,ay,bx,by,'#e6fffc',Math.max(.9/cameraZoom,width*.35));ctx.restore();
}
function drawRelicSweep(){
 if(!strike&&!sweepEchoes.length&&!swpAutoFx)return;const o=orbitalOrigin(),count=sweepEchoes.length+(strike?1:0),budget=signalQuiet?4:12,step=Math.max(1,Math.ceil(count/budget)),z=1/cameraZoom;ctx.save();
 for(let i=0;i<count;i+=step){const q=strike?(i===0?strike:sweepEchoes[i-1]):sweepEchoes[i],t=Math.min(1,q.t),a=screenPoint(q.a.x,q.a.y),b=screenPoint(q.b.x,q.b.y),x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t,fade=Math.max(0,Math.min(1,(1.35-q.t)*4)),width=Math.max(3*z,(q.width||p.sweepWidth)*.55);
  ctx.globalAlpha=fade;ctx.fillStyle='#1c8fac20';ctx.beginPath();ctx.moveTo(o.x,o.y);const lo=Math.max(0,t-.16);ctx.lineTo(a.x+(b.x-a.x)*lo,a.y+(b.y-a.y)*lo);ctx.lineTo(x,y);ctx.closePath();ctx.fill();
  // All prior-angle trails converge on one orbital origin: the emitter does not translate.
  for(let k=2;k>0;k--){const past=Math.max(0,t-k*.055);line(o.x,o.y,a.x+(b.x-a.x)*past,a.y+(b.y-a.y)*past,'#6ecfe31a',width*.7);}
  relicBeam(o.x,o.y,x,y,width,fade);line(a.x,a.y,x,y,'#152c3db0',Math.max(3*z,(q.width||p.sweepWidth)*1.3));line(a.x,a.y,x,y,'#83e1e5',1.6*z);ctx.drawImage(relicGlow,x-28*z,y-16*z,56*z,32*z);
  ctx.strokeStyle='#d6ffff';ctx.lineWidth=1.4*z;ctx.beginPath();ctx.moveTo(x-10*z,y);ctx.lineTo(x-4*z,y);ctx.moveTo(x+4*z,y);ctx.lineTo(x+10*z,y);ctx.stroke();
 }
 if(swpAutoFx>0)for(let i=0;i<swpAutoCount;i++){const s=screenPoint(swpAutoPoints[i*2],swpAutoPoints[i*2+1]),alpha=Math.min(1,swpAutoFx*8);relicBeam(o.x,o.y,s.x,s.y,3.4*z,alpha);ctx.globalAlpha=alpha;ctx.drawImage(relicGlow,s.x-18*z,s.y-18*z,36*z,36*z);}
 ctx.globalAlpha=1;ctx.strokeStyle='#bde8e5';ctx.lineWidth=z;ctx.strokeRect(o.x-4*z,o.y-4*z,8*z,8*z);ctx.restore();
}
function drawRelicDrone(){
 if(!p||droneLife<=0)return;const r=wallRadius(),deploy=smooth(Math.min(1,droneAge/.35)),fade=Math.min(1,droneLife*4),z=1/cameraZoom,s=screenPoint(p.x,p.y),radius=r*deploy;
 ctx.save();ctx.globalAlpha=fade;ctx.strokeStyle='#147b9852';ctx.lineWidth=11*z;ctx.beginPath();ctx.ellipse(s.x,s.y,radius*1.225,radius*.707,0,0,Math.PI*2);ctx.stroke();ctx.strokeStyle='#71daeb';ctx.lineWidth=3.5*z;ctx.stroke();ctx.strokeStyle='#e2fffa';ctx.lineWidth=1.1*z;ctx.stroke();
 const visible=Math.min(128,p.drnCount),size=16*z;for(let i=0;i<visible;i++){const a=droneAngle+i*Math.PI*2/visible,q=screenPoint(p.x+Math.cos(a)*radius,p.y+Math.sin(a)*radius);ctx.save();ctx.translate(q.x,q.y);ctx.rotate(Math.atan2(Math.cos(a)*.707,-Math.sin(a)*1.225));ctx.drawImage(droneSprite,-size/2,-size/2,size,size);ctx.restore();}
 if(p.drnCount>128){ctx.font='500 '+11*z+'px NMB';ctx.fillStyle='#d6f1e9';ctx.textAlign='center';ctx.fillText('DRN / '+p.drnCount,s.x,s.y-radius*.707-15*z);}ctx.restore();
}
function drawRelicHunters(){
 if(drnAutoFx<=0)return;const alpha=Math.min(1,drnAutoFx*8),z=1/cameraZoom,budget=signalQuiet?12:48,step=Math.max(1,Math.ceil(ringHunterRays.length/budget));ctx.save();
 for(let i=0;i<ringHunterRays.length;i+=step){const r=ringHunterRays[i],a=screenPoint(r.x,r.y),b=screenPoint(r.bx,r.by);a.y-=5*z;relicBeam(a.x,a.y,b.x,b.y,1.3*z,alpha);
  if(r.half>.0001){const angle=Math.atan2(r.by-r.y,r.bx-r.x),len=Math.hypot(r.bx-r.x,r.by-r.y),left=screenPoint(r.x+Math.cos(angle-r.half)*len,r.y+Math.sin(angle-r.half)*len),right=screenPoint(r.x+Math.cos(angle+r.half)*len,r.y+Math.sin(angle+r.half)*len);ctx.globalAlpha=alpha;ctx.fillStyle='#2b879b22';ctx.strokeStyle='#8dd4dfb0';ctx.lineWidth=1.1*z;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(left.x,left.y);ctx.lineTo(right.x,right.y);ctx.closePath();ctx.fill();ctx.stroke();}
  ctx.globalAlpha=alpha;const phase=Math.max(0,1-drnAutoFx/.32),x=a.x+(b.x-a.x)*Math.min(1,phase*5),y=a.y+(b.y-a.y)*Math.min(1,phase*5);ctx.drawImage(relicGlow,x-7*z,y-7*z,14*z,14*z);
 }ctx.restore();
}
function drawRelicAftermath(){
 for(const q of aftermath){if(q.life<=0||!visible(q.x,q.y,q.size+400))continue;const t=1-q.life/q.duration,z=1/cameraZoom;ctx.save();ctx.globalAlpha=(1-t)*.75;
  if(q.kind==='line'){line(q.x,q.y,q.bx,q.by,'#12334188',Math.max(3*z,q.size*.5));line(q.x,q.y,q.bx,q.by,'#78d6df',1.3*z);}
  else{const r=q.size*Math.sqrt(Math.max(.01,t));ctx.strokeStyle='#99dfe7';ctx.lineWidth=Math.max(1,4*(1-t))*z;ctx.beginPath();ctx.arc(q.x,q.y,r,0,Math.PI*2);ctx.stroke();if(t<.2){ctx.globalAlpha=(1-t/.2)*.5;ctx.drawImage(relicGlow,q.x-20,q.y-20,40,40);}}
  ctx.restore();
 }
}
function drawRelicFire(){
 const budget=signalQuiet?3:6,step=Math.max(1,Math.ceil(fireZones.length/budget));for(let i=0;i<fireZones.length;i+=step){const f=fireZones[i],alpha=Math.min(.7,f.life*.8);ctx.save();ctx.globalAlpha=alpha;line(f.a.x,f.a.y,f.b.x,f.b.y,'#132f36bb',f.width*1.8);line(f.a.x,f.a.y,f.b.x,f.b.y,'#51acba99',f.width*.7);line(f.a.x,f.a.y,f.b.x,f.b.y,'#b4e8df',Math.max(1,1.4/cameraZoom));ctx.restore();}
}
function drawRelicDash(){
 if(!p)return;ctx.save();const z=1/cameraZoom;
 if(dashAim){const b=dashTarget(),s=screenPoint(p.x,p.y),e=screenPoint(b.x,b.y),goal=screenPoint(b.intendedX,b.intendedY);line(s.x,s.y,e.x,e.y,'#164f6860',5*z);line(s.x,s.y,e.x,e.y,'#a7edf1',1.8*z);
  if(b.blocked){line(e.x,e.y,goal.x,goal.y,'#c75a6744',2*z);line(e.x-8*z,e.y-8*z,e.x+8*z,e.y+8*z,'#f0a09e',2.4*z);line(e.x+8*z,e.y-8*z,e.x-8*z,e.y+8*z,'#f0a09e',2.4*z);}
  ctx.strokeStyle=b.blocked?'#dd939a':'#a4e8ec';ctx.lineWidth=1.8*z;ctx.beginPath();ctx.ellipse(e.x,e.y,p.blastRadius*1.225,p.blastRadius*.707,0,0,Math.PI*2);ctx.stroke();
  if(!b.blocked){const dir=(Math.round(Math.atan2(e.y-s.y,e.x-s.x)/(Math.PI/8))+16)%16;for(let i=0;i<4;i++){const t=(elapsed*.65+i/4)%1,c=phantomAtlas[dir*4+Math.floor(elapsed*15)%4];ctx.globalAlpha=.1+Math.sin(t*Math.PI)*.6;if(c)ctx.drawImage(c,s.x+(e.x-s.x)*t-5*z,s.y+(e.y-s.y)*t-17*z,10*z,18*z);}ctx.globalAlpha=1;}
  ctx.drawImage(relicGlow,s.x-14*z,s.y-22*z,28*z,28*z);ctx.font='600 '+11*z+'px NMB';ctx.fillStyle=b.blocked?'#f0a09e':'#c9efed';ctx.textAlign='center';ctx.fillText(b.blocked?'SLC / INTERDICTED':'SLC / RELEASE TO TRANSLATE',s.x,s.y+37*z);
 }
 if(sliceEffect){const q=sliceEffect,a=screenPoint(q.a.x,q.a.y),b=screenPoint(q.b.x,q.b.y),t=1-q.life/.4;relicBeam(a.x,a.y,b.x,b.y,4*z,1-t);ctx.globalAlpha=1-t;ctx.strokeStyle='#d0fcf4';ctx.lineWidth=4*(1-t)*z;ctx.beginPath();ctx.ellipse(b.x,b.y,q.blastRadius*1.225*Math.sqrt(t),q.blastRadius*.707*Math.sqrt(t),0,0,Math.PI*2);ctx.stroke();}ctx.restore();
}
function drawRelicArrival(){
 if(drop<=0&&impact<=0)return;const s=screenPoint(p.x,p.y);ctx.save();
 if(drop>0){const t=1-drop/1.05,h=landingAltitude(),x=s.x-h*.24,y=s.y-h,z=1/cameraZoom;ctx.strokeStyle='#246e982b';ctx.lineWidth=18*z;ctx.beginPath();ctx.moveTo(s.x-W*.55/cameraZoom,s.y-H*.8/cameraZoom);ctx.quadraticCurveTo(s.x-W*.2/cameraZoom,s.y-H*.75/cameraZoom,x,y);ctx.stroke();ctx.strokeStyle='#69cbdca0';ctx.lineWidth=4*z;ctx.stroke();ctx.strokeStyle='#e5ffff';ctx.lineWidth=1.1*z;ctx.stroke();ctx.globalAlpha=.65+t*.35;ctx.drawImage(relicGlow,x-20*z,y-25*z,40*z,50*z);}
 else{const t=1-impact,z=1/cameraZoom;for(let i=0,n=signalQuiet?4:10;i<n;i++){const a=i*2.399,r=t*(60+i*8),x=s.x+Math.cos(a)*r,y=s.y+Math.sin(a)*r*.5-Math.sin(t*Math.PI)*(15+i*3);ctx.globalAlpha=impact*.8;ctx.drawImage(rockChip,x-3*z,y-3*z,6*z,6*z);}if(impact>.86&&!signalQuiet&&meta.settings.flourishes!==false&&!signalMedia?.matches){ctx.globalAlpha=(impact-.86)*1.2;ctx.fillStyle='#d7f4ef';ctx.fillRect(0,0,W,H);}}
 ctx.restore();
}
function installRelicQA(){
 if(typeof location==='undefined'||location.hostname!=='terminal.local'||location.hash!=='#qa')return;
 const bar=$('ring-qa');
 function field(){
  start();drop=0;need=Infinity;p.inv=1e6;time=runClock=12;
  for(const key of RING_WEAPONS)acquireWeapon(key);p.autoArsenal=p.castSweep=p.castNam=p.autoDrone=false;
  const r=rocks.find(r=>r.opening);awakenSpire(r,true);const h=hives.get(hiveKey(r));h.rise=2.4;h.broken=true;h.brokenAt=time-1.2;
  for(let i=0;i<220;i++){makeEnemy();const e=enemies.at(-1),a=i*2.399,d=65+Math.sqrt(Math.random())*330;Object.assign(e,{x:Math.cos(a)*d,y:Math.sin(a)*d,emerge:0,type:[0,1,2,4,5][i%5],elite:false,giant:0,bodyScale:1,hp:5000,maxHp:5000,reflector:false,auraMask:0});}
  cameraZoom=cameraTarget=1.35;rebuildEnemyGrid();storedExperience=25;floorDirty=true;
 }
 function freeze(){elapsed+=.2;updateAbilityDock(.1);draw();toggleDeveloperPause();}
 for(const [label,action] of [
  ['QA / NAM',()=>{field();spawnNam({x:120,y:-30});const n=namCores[0];n.stage='vortex';n.t=.7;liveVortices=1;captureNab();for(const q of namIntake)if(q.life>0)q.life=q.duration*.68;freeze();}],
  ['QA / SWP',()=>{field();strike={a:{x:-230,y:30},b:{x:230,y:30},t:.62,last:.5,width:20};freeze();}],
  ['QA / DRN',()=>{field();p.drnCount=5;p.drnCd=0;deployDrone();updateDrone(.4);freeze();}],
  ['QA / SPIRE',()=>{field();const r=rocks.find(r=>r.opening),h=hives.get(hiveKey(r));h.brokenAt=time-.35;for(let i=0;i<20;i++){makeEnemy(false,r);enemies.at(-1).emerge=.1+i*.043;}freeze();}],
  ['QA / RESULT',()=>{field();kills=1234;level=28;runClock=477;weaponTotals[0]=1219000;weaponTotals[1]=530000;weaponTotals[3]=800000;peakDps=165000;finish(false);draw();}]
 ]){const b=document.createElement('button');b.textContent=label;b.onclick=action;bar.append(b);}
}

function installRelic(){
 relicFallbackPilot=drawCompactPilot;
 buildRelicRegolith();groundPattern=null;buildRelicRing();buildRelicFX();
 const oldProjected=buildProjected;buildProjected=function(){if(!projectedAtlas.length&&!buildRelicProbes())oldProjected();};
 const oldPilot=buildMachineArt;buildMachineArt=function(){if(!machineFrames.length&&!buildRelicPilot())oldPilot();};
 const begin=start;start=function(){
  if(!relicReady){$('start').disabled=true;$('start').innerHTML='PREPARING FIELD<small>Loading armor and machine geometry</small>';return;}
  applyRelicArt();begin();resetRelicLoot();relicCrawlers.length=0;relicHUDAt=-1;
  cameraZoom=cameraTarget=pressureCamera=RELIC.startZoom;pressureStage=0;p.rifleFlash=0;
  p.autoArsenal=false;p.failsafeUntil=p.failsafeReadyAt=-1;relicArtApplied=true;floorDirty=sceneDirty=true;updateRelicHUD();
 };
 $('start').onclick=start;$('again').onclick=start;
 addGem=addRelicGem;addNabGem=(x,y,value)=>addRelicGem(x,y,value);updateDps=updateRelicDps;updateRingHUD=updateRelicHUD;finish=finishRelic;
 updateAutomaticArsenal=()=>{};
 const receive=receivePlayerDamage;receivePlayerDamage=function(raw,projectile=false){
  if(time<(p.failsafeUntil??-1))return 0;
  const dealt=receive(raw,projectile),r=ringRank('phase1');
  if(r&&dealt>0&&p.hp>0&&time>=(p.failsafeReadyAt??-1)){
   const duration=1+.25*(r-1);p.failsafeUntil=time+duration;p.failsafeReadyAt=time+30;p.inv=Math.max(p.inv,duration);
   pickupNotice='FAILSAFE / '+duration.toFixed(2)+'s';pickupNoticeUntil=elapsed+1.2;
  }
  return dealt;
 };
 const make=makeEnemy;makeEnemy=function(...args){const n=enemies.length;make(...args);if(enemies.length>n){const e=enemies.at(-1);e.nabOriginX=e.nabOriginY=undefined;if(e.emerge>0&&!e.relicCrawlTracked){e.relicCrawlTracked=true;relicCrawlers.push(e);}}};
 const pressure=updatePressure;updatePressure=function(dt){
  pressure(dt);relicAbsorb=Math.max(0,relicAbsorb-dt);if(p){p.rifleFlash=Math.max(0,(p.rifleFlash||0)-dt);p.inv=Math.max(p.inv,(p.failsafeUntil??-1)-time);}
  for(let i=relicCrawlers.length-1;i>=0;i--){const e=relicCrawlers[i];if(e.hp<=0||e.emerge<=0||!e.hive||e.hive.destroyed){e.relicCrawlTracked=false;relicCrawlers[i]=relicCrawlers.at(-1);relicCrawlers.pop();}}
 };
 const drawBase=draw;draw=function(){relicDebrisLeft=RELIC.spireDebrisBudget;relicRenderFrame++;drawBase();};
 const init=initPressureUI;initPressureUI=function(){init();const r=dockRefs[4];if(r?.root.children[4])r.root.children[4].textContent='2× LMB + HOLD';installRelicQA();};
 fireRingRifle=function(){
  const m=relicMuzzle();emitRingBullets(m.x,m.y,p.count,aim,Math.min(Math.PI*1.6,.075*Math.max(0,p.count-1)));
  p.rifleFlash=.045;p.rifleVolley=(p.rifleVolley||0)+1;
  if(p.blkMythic&&p.rifleVolley%5===0)emitRingBullets(p.x,p.y,p.count,aim,Math.PI*2,.7);
 };
 WEAPON_INFO.CLR[1]='2× LMB + HOLD';WEAPON_INFO.SWP[2]='A fixed orbital emitter angles a destructive beam across the ground. Random automatic sweeps accompany manual RMB drag / release.';WEAPON_INFO.CLR[2]='Double-click LMB and hold the second click to charge a 40° rupture fan. Release early for a shorter blast; upgrades widen its arc to 170°.';WEAPON_INFO.DRN[2]='Press R to deploy the connected orbiting laser wall. Automatic sniper shots prioritize ranged probes.';
 for(const u of RING_CARDS)if(u.unlock)u.description=WEAPON_INFO[u.weapon][2];
 const xpValue=enemyXP;enemyXP=function(e){if(e.lastHit!=='nab'||!Number.isFinite(e.nabOriginX))return xpValue(e);const x=e.x,y=e.y;e.x=e.nabOriginX;e.y=e.nabOriginY;const v=xpValue(e);e.x=x;e.y=y;return v;};
 drawCompactPilot=drawRelicPilot;drawPilotLocator=drawRelicLocator;drawRocks=drawRelicSpires;drawCrawlers=drawRelicCrawlers;crawlPose=relicCrawlPose;
 drawCLRPreview=drawRelicCLRPreview;drawCLR=drawRelicCLR;drawArsenal=drawRelicNAM;drawNabIntake=drawRelicIntake;drawOrbitalSweep=drawRelicSweep;
 drawDrone=drawRelicDrone;drawAutoDrone=drawRelicHunters;drawWeaponAftermath=drawRelicAftermath;drawDashVision=drawRelicDash;
 drawLandingSky=drawRelicArrival;landingAltitude=()=>drop>0?(H+180)*Math.pow(Math.max(0,drop/1.05),.82):0;
 const ground=drawGround;drawGround=function(){ground();drawRelicGroundJoints();};
 ringReveal=()=>Math.max(0,Math.min(3,(RELIC.startZoom-cameraZoom)/(RELIC.startZoom-.42)*3));
 const fire=drawExpansionGround;drawExpansionGround=function(){drawRelicFire();drawRingGroundFX();};
 preloadRelicArt();
}
