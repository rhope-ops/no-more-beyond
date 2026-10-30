/* Acquisition, tactile effects and seamless regolith. No extra animation loop. */
const WEAPON_KEYS=['SWP','SLC','NAM','DRN','CLR'];
const WEAPON_INFO={SWP:['Orbital sweep','RMB drag / release','An orbital lance sweeps a 660-unit path. Instantly destroys touched probes.'],SLC:['Phase incision','Hold SPACE / release','Slice 360 units through the swarm, then detonate a 155-radius arrival blast.'],NAM:['Gravitic core','Hold Q / release','Throw a core that instantly captures nearby probes, charges for 2 seconds and detonates.'],DRN:['Satellite array','Press R','Detach your drones. They orbit and spin, cutting through the surrounding swarm.'],CLR:['Channel rupture','Double LMB + hold','Charge a 40° cone up to 650 units. Release early for a shorter blast, or hold for maximum reach.']};
let clrHolding=false,clrChargeRatio=1,lastClrClick=-10,lastClrX=0,lastClrY=0,regolithArt=null;
let aftermathCursor=0;const aftermath=Array.from({length:16},()=>({life:0}));
function hasWeapon(key){return !!p?.unlocked?.[key];}
function acquireWeapon(key){if(!p||!WEAPON_KEYS.includes(key)||hasWeapon(key))return false;p.unlocked[key]=true;p.loadoutChosen=true;if(key==='SWP')p.autoSweep=!!rank('swpControl');if(key==='DRN')p.autoDrone=!!rank('drnControl');return true;}
for(const key of WEAPON_KEYS)EXTRA_UPGRADES.push({id:'unlock'+key,name:WEAPON_INFO[key][0],nick:key+' / ACQUIRE',weapon:key,unlock:true,once:true,requires:()=>!hasWeapon(key),description:WEAPON_INFO[key][2],apply:()=>acquireWeapon(key)});
function offerWeapon(u){if(u.unlock)return u.weapon;if(u.index!==undefined)return u.index<4?'NAM':u.index<7?'SWP':u.index<10?'SLC':u.index<14?'BLK':null;const id=u.id||'';if(id.startsWith('path'))return 'CLR';if(id.startsWith('drn')||id==='autoDrone')return 'DRN';if(id.startsWith('swp')||id==='autoSweep'||id==='castSweep'||id==='fire'||id==='fireTime')return 'SWP';if(id==='castNam')return 'NAM';return null;}

function clrHalfAngle(){return Math.min(170,40*p.pathWidth/65)*Math.PI/360;}
function clrDirection(){const q=mouseWorld(mouse.x,mouse.y),dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy);return d>.01?{x:dx/d,y:dy/d}:{x:Math.cos(aim),y:Math.sin(aim)};}
function releaseCLR(){if(!clrHolding)return;const strength=Math.min(1,clrWindup/GAME.swarmTuning.clrCharge);clrHolding=false;clrWindup=0;if(strength>=.08&&state==='play')fireCLR(strength);}
function addAftermath(kind,x,y,bx,by,size,color,life=.85){const q=aftermath[aftermathCursor++%16];q.kind=kind;q.x=x;q.y=y;q.bx=bx;q.by=by;q.size=size;q.color=color;q.life=q.duration=life;}

function buildRegolith(){if(regolithArt)return regolithArt;const floor=Math.floor,abs=Math.abs,min=Math.min,exp=Math.exp,n=256,c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d'),im=g.createImageData(n,n),pixels=im.data,layers=[];for(let size=2;size<=64;size*=2){const grid=new Float32Array(size*size);for(let i=0;i<grid.length;i++)grid[i]=hash(i+size*13,size*7);layers.push({size,grid});}const craters=[];for(let i=0;i<13;i++)craters.push({x:hash(i,78)*256,y:hash(i,48)*256,r:9+hash(i,91)*25});for(let y=0;y<n;y++)for(let x=0;x<n;x++){const xx=x/(n-1)*256,yy=y/(n-1)*256;let v=0,amp=1,total=0;for(const layer of layers){const size=layer.size,grid=layer.grid,gx=xx/256*size,gy=yy/256*size,ix=floor(gx),iy=floor(gy),fx=gx-ix,fy=gy-iy,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy),a=grid[(iy%size)*size+ix%size],b=grid[(iy%size)*size+(ix+1)%size],d=grid[((iy+1)%size)*size+ix%size],e=grid[((iy+1)%size)*size+(ix+1)%size];v+=((a+(b-a)*sx)*(1-sy)+(d+(e-d)*sx)*sy)*amp;total+=amp;amp*=.52;}let height=0;for(const crater of craters){let dx=abs(xx-crater.x),dy=abs(yy-crater.y);dx=min(dx,256-dx);dy=min(dy,256-dy);const r2=(dx*dx+dy*dy)/(crater.r*crater.r);if(r2<2.1)height+=-14*exp(-r2*2.6)+6*exp(-((r2-.85)**2)*12);}const grain=(((x%(n-1))*73856093)^((y%(n-1))*19349663))>>>0,dust=(grain&255)/255*2.5,base=101+v/total*44+height+dust,offset=(y*n+x)*4;pixels[offset]=base+5;pixels[offset+1]=base+5;pixels[offset+2]=base+1;pixels[offset+3]=255;}g.putImageData(im,0,0);regolithArt=document.createElement('canvas');regolithArt.width=regolithArt.height=768;const out=regolithArt.getContext('2d');out.imageSmoothingEnabled=true;out.drawImage(c,0,0,768,768);return regolithArt;}

function strokeChargeWedge(dir,range,half,color,width,dashed=false){ctx.strokeStyle=color;ctx.lineWidth=width/cameraZoom;if(dashed)ctx.setLineDash([7/cameraZoom,6/cameraZoom]);const angle=Math.atan2(dir.y,dir.x);ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.arc(p.x,p.y,range,angle-half,angle+half);ctx.closePath();ctx.stroke();ctx.setLineDash([]);}

function cardGlyph(key){return {BLK:'▰',SWP:'╱',SLC:'↗',NAM:'◉',DRN:'◇',CLR:'◁'}[key]||'✧';}
function enhanceOfferCards(){for(let i=0;i<currentOffers.length;i++){const u=currentOffers[i],b=currentOfferButtons[i],key=offerWeapon(u),family=key||'SYSTEM',nick=u.index!==undefined?GAME.upgradeNicks[u.name]:u.nick,description=u.index!==undefined?rarityDescription(u.index,u.tier):extraDescription(u),name=displayUpgradeName(u.name);b.setAttribute('data-family',family);b.setAttribute('aria-label',(i+1)+'. '+nick+'. '+description);b.innerHTML='<span class="card-top"><span class="rarity-label">'+(u.unlock?'ACQUISITION':u.tier.name.toUpperCase()+(u.hybrid?' / HYBRID':''))+'</span><span class="card-key">0'+(i+1)+'</span></span><span class="card-emblem" aria-hidden="true">'+cardGlyph(key)+'</span><span class="card-family">'+family+' / '+(u.unlock?'WEAPON BLUEPRINT':u.hybrid?'SYNERGY':'ADAPTATION')+'</span><h3>'+name+'</h3><span class="card-divider"></span><span class="card-nick">'+nick+'</span><p>'+description+'</p><span class="card-bottom"><span>'+(u.unlock?WEAPON_INFO[key][1]:'INTEGRATE MUTATION')+'</span><b>↗</b></span>';}}
function installRefinement(){
 buildRegolith();
 SKILLS.find(n=>n.id==='swpControl').description='After acquiring SWP, enable periodic high-HP auto-target strikes in every run. Manual sweep remains available.';SKILLS.find(n=>n.id==='drnControl').description='After acquiring DRN, enable periodic ranged-hunter shots in every run. Manual R orbit remains available.';
 const baseStart=start;start=function(){baseStart();p.unlocked={BLK:true};p.loadoutChosen=false;p.autoSweep=p.autoDrone=p.castSweep=p.castNam=false;clrHolding=false;clrWindup=0;lastClrClick=-10;for(const q of aftermath)q.life=0;aftermathCursor=0;updateAbilityDock(.1);};$('start').onclick=start;$('again').onclick=start;
 
 const originalDrawOffer=drawOffer;drawOffer=function(...args){const u=originalDrawOffer(...args);if(u?.unlock)u.tier=RARITIES[0];return u;};
 
 const originalRender=renderOffers;renderOffers=function(){originalRender();enhanceOfferCards();$('draft-title').textContent=p.loadoutChosen?'Choose an adaptation.':'Acquire a weapon.';$('draft-copy').textContent=p.loadoutChosen?'The field pauses. Integrate one mutation.':'BLK stays equipped. Select the next tool in your arsenal.';$('draft-info').textContent=p.loadoutChosen?p.cardChoices+' choices · '+p.banishes+' banishes · '+runBans.size+' excluded':'SELECT YOUR FIRST WEAPON · BLK REMAINS EQUIPPED';};
 const oldDescription=extraDescription;extraDescription=function(u){if(u.unlock)return WEAPON_INFO[u.weapon][2];if(u.id==='pathWidth')return 'CLR arc +'+Math.round(25*u.tier.power)+'%. Current '+Math.round(clrHalfAngle()*360/Math.PI)+'°; maximum 170°.';return oldDescription(u);};const arcCard=EXTRA_UPGRADES.find(u=>u.id==='pathWidth');arcCard.nick='CLR Arc';arcCard.requires=()=>clrHalfAngle()<170*Math.PI/360-1e-8;
 
 
 
 
 const oldDeploy=deployDrone;deployDrone=function(){return hasWeapon('DRN')?oldDeploy():false;};
 const oldCancel=cancelCLR;cancelCLR=function(){oldCancel();clrHolding=false;lastClrClick=-10;};
 leftWeaponDown=function(e){if(developerPaused||state!=='play'||drop>0)return;mouse.down=true;mouse.x=e.clientX;mouse.y=e.clientY;const now=Number.isFinite(e.timeStamp)?e.timeStamp/1000:elapsed,dx=e.clientX-lastClrX,dy=e.clientY-lastClrY;if(hasWeapon('CLR')&&p.pathCd<=0&&now-lastClrClick>=0&&now-lastClrClick<=.3&&dx*dx+dy*dy<1600){clrHolding=true;clrWindup=0;lastClrClick=-10;playWeaponSound('nabThrow');}else{lastClrClick=now;lastClrX=e.clientX;lastClrY=e.clientY;}};
 fireCLR=function(strength=1){if(!hasWeapon('CLR')||state!=='play'||drop>0||p.pathCd>0)return false;strength=Math.max(.08,Math.min(1,strength));const dir=clrDirection(),range=p.pathRange*clrScale()*strength,half=clrHalfAngle();hitCone(p.x,p.y,dir.x,dir.y,range,half,p.pathDamage*combatScale()*(1+weaponStage()*.5)*(.35+.65*strength),'clr');clrBeam={a:{x:p.x,y:p.y},b:{x:p.x+dir.x*range,y:p.y+dir.y*range},ux:dir.x,uy:dir.y,range,half,width:p.pathWidth,life:.65,duration:.65};p.pathCd=p.pathCooldown;clrChargeRatio=strength;addAftermath('line',p.x,p.y,clrBeam.b.x,clrBeam.b.y,Math.max(5,p.pathWidth*.12),'#8564ff',1);shake=Math.max(shake,10);playWeaponSound('path');return true;};
 
 
 
 const originalArsenal=updateArsenal;updateArsenal=function(dt){originalArsenal(dt);for(const q of aftermath)if(q.life>0)q.life=Math.max(0,q.life-dt);for(const s of sweepEchoes)if(!s.weighted){s.weighted=true;addAftermath('line',s.a.x,s.a.y,s.b.x,s.b.y,s.width,'#ff6b19',1);}if(strike&&!strike.weighted){strike.weighted=true;addAftermath('line',strike.a.x,strike.a.y,strike.b.x,strike.b.y,strike.width||p.sweepWidth,'#ff6b19',1);}};
 const originalDetonate=detonateNab;detonateNab=function(){const n=nab;if(n)addAftermath('blast',n.b.x,n.b.y,0,0,n.radius,'#247bff',1);originalDetonate();};
 
 
 const originalRandom=randomSweepVolley;randomSweepVolley=function(count){return hasWeapon('SWP')?originalRandom(count):false;};
 
}
