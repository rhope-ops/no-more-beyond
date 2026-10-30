/* v26: finite arena, compound drafting and command auras. One simulation clock. */
function assignAura(e,mask=0){
 // Ordinary units only get auras when a commander is being placed; Interdict is boss-only.
 if(!mask&&!allowCommander)return false;
 if(!(e.bossKind>=0)&&mask&AURA.INTERDICT){mask&=~AURA.INTERDICT;if(!mask)return false;}
 return assignAuraBase(e,mask);
}



const RING={radius:1280,wall:1380,auraLimit:24,auraCell:256,shadowBudget:28,numberBudget:64};
const RING_WEAPONS=['BLK','SLC','SWP','NAM','DRN','CLR'];
const AURA={ANCHOR:1,FRENZY:2,SANCTUM:4,INTERDICT:8,NULL:16};
const AURA_STYLES=[['ANCHOR','#c4a2df',1],['FRENZY','#e2ae79',2],['SANCTUM','#b7c99b',4],['INTERDICT','#e09297',8],['NULL','#89b9d3',16]];
const ringNabLoot=new Map(),ringCoreGrid=new Map(),ringEliteCasters=[],ringShadowElites=[];let ringCoreCount=-1,ringCoreFirst=-1,ringCoreLive=-1;let ringBaseGem=null,ringShadowRefresh=-1;
const auraSources=[],auraGrid=new Map(),ringShadows=[],ringAftershocks=[],ringPulses=[],ringHunterRays=[];
const numberPool=Array.from({length:64},()=>({life:0,id:0}));
let ringTerrain=null,ringArt=[],ringStage=-1,auraClock=0,auraEpoch=0,auraCursor=0,ringFxClock=0,ringLastX=0,ringLastY=0;
let ringAuraSpeedActive=false;
let ringPhase=0,ringHatchClock=0,ringDamageFire=false,ringNumberCursor=0,ringCastSerial=0,ringLastHUD=0,ringLastHealth=100;
let ringLastPlayerHit=-100,ringMusic=null,ringFinalArt=null,ringShadowArt=null;
const ringPower={BLK:'damage',SLC:'slicePower',SWP:'swpAutoPower',NAM:'nabDamage',DRN:'drnDamage',CLR:'pathDamage'};
const ringWidth={BLK:'blkWidth',SLC:'dashWidth',SWP:'sweepWidth',NAM:'nabRadius',DRN:'drnWidth',CLR:'pathWidth'};
const ringReach={BLK:'blkReach',SLC:'dashRange',SWP:'sweepRange',NAM:'nabRange',DRN:'drnRange',CLR:'pathRange'};
const ringCount={BLK:'count',SLC:'slcShadows',SWP:'swpCasts',NAM:'namCasts',DRN:'drnCount',CLR:'clrAftershocks'};
const ringTempo={BLK:'rate',SLC:'dashCooldown',SWP:'sweepCooldown',NAM:'nabCooldown',DRN:'drnCooldown',CLR:'pathCooldown'};
const ringMinimum={BLK:.018,SLC:.7,SWP:1.2,NAM:3,DRN:3,CLR:1.2};
const ringLimits={blkWidth:20,blkReach:2.2,dashWidth:30,dashRange:560,blastRadius:180,sweepWidth:75,sweepRange:920,nabRange:520,nabRadius:280,drnWidth:28,drnRange:420,pathWidth:276.25,pathRange:850};
function ringRank(id){return rank('r_'+id);}
function ringClampPoint(q,r=0){const d2=q.x*q.x+q.y*q.y,limit=RING.radius-r;if(d2>limit*limit){const scale=limit/Math.sqrt(d2);q.x*=scale;q.y*=scale;}return q;}
function ringList(x,y,r){const out=[];const a=Math.floor((x-r)/32),b=Math.floor((x+r)/32),c=Math.floor((y-r)/32),d=Math.floor((y+r)/32);for(let xx=a;xx<=b;xx++)for(let yy=c;yy<=d;yy++){const bucket=enemyGrid.get(xx*65536+yy);if(bucket)for(const e of bucket)if(e.hp>0&&!e.captured)out.push(e);}return out;}
function makeRingTerrain(){if(ringTerrain)return ringTerrain;ringTerrain=[];ringTerrain.push({x:100,y:-40,r:32,h:160,seed:.713,opening:true});for(let i=0;i<28;i++){const a=i*2.399,r=350+hash(i,88)*800;ringTerrain.push({x:Math.cos(a)*r,y:Math.sin(a)*r,r:24+hash(i,7)*25,h:120+hash(i,33)*220,seed:hash(i,157)});}for(let band=0;band<2;band++)for(let i=0;i<18;i++){if(i%6===0||i%6===1)continue;const a=i*Math.PI/9+band*.55,r=band?875:550;ringTerrain.push({x:Math.cos(a)*r,y:Math.sin(a)*r,r:30+hash(i,band)*16,h:32+hash(i,12)*27,seed:hash(i+band*100,211),ringRidge:true});}return ringTerrain;}
function buildRingArt(){if(ringArt.length)return;for(let stage=0;stage<4;stage++){const c=document.createElement('canvas');c.width=c.height=2048;const g=c.getContext('2d'),z=2048/3000;g.translate(1024,1024);g.scale(z,z);g.lineJoin='bevel';const points=[];for(let i=0;i<96;i++){const a=i*Math.PI/48,r=RING.wall+Math.sin(i*2.3)*23+hash(i,9)*25;points.push([Math.cos(a)*r,Math.sin(a)*r]);}g.beginPath();for(const q of points)g.lineTo(q[0],q[1]);for(let i=95;i>=0;i--){const a=i*Math.PI/48,r=RING.radius+Math.sin(i*2.3)*9;g.lineTo(Math.cos(a)*r,Math.sin(a)*r);}g.closePath();g.fillStyle=['#383e3ae8','#333e3ee8','#28393de8','#21383ee8'][stage];g.fill();for(let i=0;i<96;i++){const a=i*Math.PI/48,b=(i+1)*Math.PI/48,r=RING.radius+Math.sin(i*2.3)*9,h=28+hash(i,51)*27;g.beginPath();g.moveTo(Math.cos(a)*r,Math.sin(a)*r);g.lineTo(Math.cos(b)*r,Math.sin(b)*r);g.lineTo(Math.cos(b)*(r+35)-h,Math.sin(b)*(r+35)-h);g.lineTo(Math.cos(a)*(r+35)-h,Math.sin(a)*(r+35)-h);g.closePath();g.fillStyle=i%4===0?'#899183':i%2?'#4b5650':'#5e6961';g.fill();}g.strokeStyle='#b7b3a46b';g.lineWidth=4;g.stroke();for(let i=0;i<96;i++){const a=i*Math.PI/48,inner=RING.radius+(i%3)*9,outer=RING.wall+hash(i,9)*45;g.strokeStyle=i%3?'#171f2544':'#d0cabc66';g.lineWidth=3;g.beginPath();g.moveTo(Math.cos(a)*inner,Math.sin(a)*inner);g.lineTo(Math.cos(a+.006)*outer,Math.sin(a+.006)*outer);g.stroke();}for(let band=0;band<3;band++){const r=[540,870,1160][band];g.strokeStyle=stage?'#2b3e4260':'#514f4940';g.lineWidth=stage?8:12;for(let i=0;i<12;i++){g.beginPath();g.arc(0,0,r,i*Math.PI/6+.13,i*Math.PI/6+.40);g.stroke();}}if(stage){g.lineWidth=stage===1?1.5:3;for(let i=0;i<24;i++){const a=i*Math.PI/12,inner=stage===1?760:360;g.strokeStyle=stage===1?'#45514c35':stage===2?'#2c454b66':'#72b8ad88';g.beginPath();g.moveTo(Math.cos(a)*inner,Math.sin(a)*inner);g.lineTo(Math.cos(a)*1220,Math.sin(a)*1220);g.lineTo(Math.cos(a+.018)*1260,Math.sin(a+.018)*1260);g.stroke();if(stage>1){g.save();g.rotate(a);g.strokeStyle=stage===3?'#b3d6c7bb':'#263f4966';g.lineWidth=3;g.strokeRect(940,-24,105,48);g.strokeRect(1090,-13,80,26);g.restore();}}}if(stage===3){g.strokeStyle='#87bcb899';g.lineWidth=3;for(const r of [340,710,1105,1270]){g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.stroke();}}ringArt.push(c);}ringShadowArt=document.createElement('canvas');ringShadowArt.width=48;ringShadowArt.height=128;const sg=ringShadowArt.getContext('2d');let v=sg.createLinearGradient(0,0,0,128);v.addColorStop(0,'#07121d99');v.addColorStop(1,'#07121d00');sg.fillStyle=v;sg.beginPath();sg.moveTo(4,0);sg.lineTo(44,0);sg.lineTo(28,128);sg.lineTo(20,128);sg.closePath();sg.fill();}

function drawRingGround(){const phase=ringReveal(),a=Math.floor(phase);ctx.save();ctx.drawImage(ringArt[a],-1500,-1500,3000,3000);if(a<3){ctx.globalAlpha=phase-a;ctx.drawImage(ringArt[a+1],-1500,-1500,3000,3000);}ctx.restore();}

function assignAuraBase(e,mask=0){if(auraSources.length>=RING.auraLimit||e.hp<=0)return false;if(!mask){const kinds=roundElapsed()<180?[1,2,4]:[1,2,4,16];mask=kinds[Math.floor(Math.random()*kinds.length)];if(roundElapsed()>=480&&Math.random()<.4){let other=kinds[Math.floor(Math.random()*kinds.length)];if(other===mask)other=kinds[(kinds.indexOf(other)+1)%kinds.length];mask|=other;}}e.auraMask=mask;e.auraRadius=210+Math.min(155,roundElapsed()*.16)+(mask&(mask-1)?55:0);e.elite=true;e.hp*=mask&(mask-1)?2.4:1.6;e.maxHp=e.hp;e.r=Math.max(e.r,13);const owned=RING_WEAPONS.filter(k=>hasWeapon(k));e.nullWeapon=owned[Math.floor(Math.random()*owned.length)]||'BLK';if((mask&AURA.NULL)&&owned.length<3){e.auraMask=(mask&~AURA.NULL)|AURA.FRENZY;}e.fieldMax=Math.max(100,e.maxHp*.22);e.fieldHP=e.fieldMax;e.fieldBrokenUntil=-1;e.fieldLastHit=-10;auraSources.push(e);auraClock=0;return true;}
function rebuildAuras(){auraGrid.clear();for(let i=auraSources.length-1;i>=0;i--){const e=auraSources[i];if(e.hp<=0||!e.auraMask){auraSources.splice(i,1);continue;}const r=e.auraRadius;for(let x=Math.floor((e.x-r)/256);x<=Math.floor((e.x+r)/256);x++)for(let y=Math.floor((e.y-r)/256);y<=Math.floor((e.y+r)/256);y++){const key=x*65536+y;let b=auraGrid.get(key);if(!b)auraGrid.set(key,b=[]);b.push(e);}}auraEpoch++;}
function auraAt(e){if(e.auraEpoch===auraEpoch)return;e.auraEpoch=auraEpoch;e.ringAuraMask=0;e.ringImmune='';e.ringSanctumSource=e.ringNullSource=null;let nearest=Infinity;const b=auraGrid.get(Math.floor(e.x/256)*65536+Math.floor(e.y/256));if(!b)return;for(const a of b){if(a.hp<=0)continue;const dx=e.x-a.x,dy=e.y-a.y,d=dx*dx+dy*dy;if(d>a.auraRadius*a.auraRadius)continue;const mask=time<(a.fieldBrokenUntil??-1)||a.fieldHP<=0?a.auraMask&~(AURA.SANCTUM|AURA.NULL):a.auraMask;e.ringAuraMask|=mask;if(a.auraMask&AURA.SANCTUM)e.ringSanctumSource=a;if((a.auraMask&AURA.NULL)&&d<nearest)e.ringNullSource=a;if((mask&AURA.NULL)&&d<nearest){nearest=d;e.ringImmune=a.nullWeapon;e.ringNullSource=a;}}}
function ringSource(source){return source==='block'?'BLK':source==='slice'?'SLC':source==='sweep'||source==='fire'?'SWP':source==='nab'?'NAM':source==='drn'?'DRN':source==='clr'||source==='path'?'CLR':'';}

function ringStop(ax,ay,bx,by,radius=4){let t=1,owner=null;const dx=bx-ax,dy=by-ay,len2=dx*dx+dy*dy;for(const e of auraSources){if(e.hp<=0||!(e.bossKind>=0)||!(e.auraMask&AURA.INTERDICT))continue;const r=e.auraRadius+radius,x=ax-e.x,y=ay-e.y,c=x*x+y*y-r*r;let v;if(c<=0)v=0;else if(len2>.001){const b=x*dx+y*dy,disc=b*b-len2*c;if(disc<0)continue;v=(-b-Math.sqrt(disc))/len2;}else continue;if(v>=0&&v<=t){t=v;owner=e;}}if(owner&&t>0)t=Math.max(0,t-.5/Math.max(1,Math.sqrt(len2)));const q=ringClampPoint({x:ax+dx*t,y:ay+dy*t},radius);return{x:q.x,y:q.y,t,blocked:!!owner,owner,intendedX:bx,intendedY:by};}


function ringDamage(e,amount,source=damageSource,x=p.x,y=p.y){if(e.hp<=0||amount<=0)return 0;const key=ringSource(source);if(source!=='cataclysm'){auraAt(e);erodeCommandField(e,amount,key);if(e.ringImmune===key||shieldBlocks(e,source,x,y)){e.shieldFlash=.12;return 0;}}let critical=source==='cataclysm'?1:criticalFactor(key);if(source!=='cataclysm'){amount*=critical;if((e.ringAuraMask&AURA.SANCTUM)&&!(critical>1&&ringRank('reson2')))amount*=.65;if(e.burnUntil>time)amount*=1.2;if(ringRank('reprisal6')&&p.hp<p.max*.25)amount*=1.5;if(ringRank('reson6'))amount*=1+.25*(p.mythicCount||0);if(key==='BLK'&&time<p.balletUntil&&(p.vectorBallet||ringRank('vector2')))amount*=2;if(p.resonance>0&&ringRank('reson1'))amount*=1+Math.min(.2,p.resonance*.01);if(ringDamageFire){if(p.slagway)amount*=2;if(ringRank('thermal2'))e.burnUntil=time+1.2;if(ringRank('thermal3')&&e.hp<=amount&&time-(p.thermalHealAt||-9)>.1){p.hp=Math.min(p.max,p.hp+.5);p.thermalHealAt=time;}}}const dealt=Math.min(e.hp,amount);if(!Number.isFinite(dealt))return 0;e.hp-=dealt;damagePending+=dealt;weaponTotals[weaponIndex(source)]+=dealt;if(critical>1){p.resonance=Math.min(20,(p.resonance||0)+1);p.resonanceUntil=time+2;}return dealt;}







function processRingEffects(dt){for(let i=ringShadows.length-1;i>=0;i--){const s=ringShadows[i],clip=ringStop(s.x,s.y,s.b.x,s.b.y,p.radius);if(clip.blocked){s.b.x=clip.x;s.b.y=clip.y;}s.t+=dt;const t=Math.min(1,s.t/s.duration);s.x=s.a.x+(s.b.x-s.a.x)*t;s.y=s.a.y+(s.b.y-s.a.y)*t;if(t>=1){hitSegment(s.a.x,s.a.y,s.b.x,s.b.y,p.dashWidth,GAME.abilities.slice.damage*p.slicePower*combatScale()*.65*s.damage,'slice');hitCircle(s.x,s.y,p.blastRadius,GAME.abilities.slice.blastDamage*p.slicePower*combatScale()*s.damage,'slice');addAftermath('blast',s.x,s.y,0,0,p.blastRadius,'#79b8e2',.55);if(p.vectorBallet||ringRank('vector5'))emitRingBullets(s.x,s.y,Math.max(4,Math.floor(p.count*.5)),Math.random()*Math.PI*2,Math.PI*2,.65);ringShadows.splice(i,1);}}for(let i=ringAftershocks.length-1;i>=0;i--){const a=ringAftershocks[i];a.t-=dt;if(a.t<=0){a.t+=.18;a.index++;if(a.type==='nab'){ringNabBlast(a);}else{const damage=a.damage*(ringRank('reson5')?Math.min(2.5,1+a.index*.1):1);hitCone(a.x,a.y,a.ux,a.uy,a.range,a.half,damage,'clr');}if(ringPulses.length>=32)ringPulses.shift();ringPulses.push({...a,life:.45,duration:.45});a.remaining--;if(a.remaining<=0){if(a.type==='nab'){const loot=ringNabLoot.get(a.castId);if(loot&&loot.value>0)ringBaseGem(loot.x,loot.y,loot.value,a.castId,loot.units);ringNabLoot.delete(a.castId);}ringAftershocks.splice(i,1);}}}for(let i=ringPulses.length-1;i>=0;i--){ringPulses[i].life-=dt;if(ringPulses[i].life<=0)ringPulses.splice(i,1);}for(const q of numberPool)q.life=Math.max(0,q.life-dt);}
function updateRing(dt){if(!p)return;processRingEffects(dt);auraClock-=dt;if(auraClock<=0){auraClock=.2;rebuildAuras();}const moved=Math.hypot(p.x-ringLastX,p.y-ringLastY);p.ringMoving=moved>.15;if(moved>.1){p.stillSince=time;if(ringRank('vector6')){p.travelCredit=(p.travelCredit||0)+moved;if(p.travelCredit>=100){p.dash=Math.max(0,p.dash-.35);p.travelCredit%=100;}}}ringLastX=p.x;ringLastY=p.y;auraAt(p);let speed=p.baseMoveSpeed;if(p.ringAuraMask&AURA.ANCHOR)speed*=.62;if(time<p.slipUntil&&ringRank('phase3'))speed*=1.35;if(p.hp<p.max*.3&&ringRank('bastion4')){speed*=1.2;p.dash=Math.max(0,p.dash-dt*.25);}p.speed=speed;if(p.resonanceUntil<time)p.resonance=0;if(ringRank('bastion1')&&time-ringLastPlayerHit>5)p.hp=Math.min(p.max,p.hp+p.max*.01*dt);if(ringRank('bastion5')&&p.hp>=p.max-1)p.shellHP=Math.min(p.max*.2,(p.shellHP||0)+(p.regen+(ringRank('bastion1')&&time-ringLastPlayerHit>5?p.max*.01:0))*dt*.5);const count=auraSources.length?Math.ceil(enemies.length/8):ringAuraSpeedActive?enemies.length:0;ringAuraSpeedActive=auraSources.length>0;for(let j=0;j<count&&enemies.length;j++){const e=enemies[auraCursor++%enemies.length];if(e.hp<=0||e.captured)continue;if(!auraSources.length)e.auraEpoch=-1;auraAt(e);const slow=0;e.speed=e.baseSpeed*(e.ringAuraMask&AURA.FRENZY?1.25:1)*(1-slow);if(e.ringAuraMask&AURA.FRENZY)e.fire-=dt*8*.2;}ringHatchClock+=dt;if(ringHatchClock>=8){ringHatchClock=0;const live=[...hives.values()].filter(h=>!h.destroyed).length,target=Math.min(24,1+Math.floor(roundElapsed()/55));if(live<target){const dormant=rocks.filter(r=>!r.ringRidge&&!hives.has(hiveKey(r))&&!isSpentSpire(r));if(dormant.length)awakenSpire(dormant[Math.floor(Math.random()*dormant.length)]);else if(roundElapsed()>180){const a=Math.random()*Math.PI*2,r=420+Math.random()*650,q={x:Math.cos(a)*r,y:Math.sin(a)*r,r:30,h:180,seed:hash(ringCastSerial++,318)};rocks.push(q);awakenSpire(q);}}}const stage=Math.floor(ringReveal()*8);if(stage!==ringStage){ringStage=stage;floorDirty=true;}ringFxClock+=dt;}

/* Eight ordinary families. Geometry and cadence have soft overflow conversion;
   activation/projectile counts have no build cap. */
const COMPOUND_FAMILIES={force:['Force','Damage / width / reach'],multi:['Multiplicity','Activations / cadence'],precision:['Precision','Critical chance / critical damage']};
const RING_CARDS=[];
for(const weapon of RING_WEAPONS)for(const family of Object.keys(COMPOUND_FAMILIES))RING_CARDS.push({key:weapon+'_'+family,id:weapon+'_'+family,name:weapon+' '+COMPOUND_FAMILIES[family][0],nick:weapon+' '+COMPOUND_FAMILIES[family][0],weapon,family});
for(const [id,name,description] of [['vitality','Vitality','Maximum health and regeneration.'],['plating','Plating','Percentage armor and flat damage reduction.'],['mobility','Mobility','Movement speed and a wider, stronger enemy-slowing field.'],['assimilation','Assimilation','Experience gained and collection reach.'],['fortune','Precognition','Better odds of valuable upgrade tiers.']])RING_CARDS.push({key:id,id,name,nick:name,family:id,description});
for(const weapon of ['SWP','NAM','DRN','CLR'])RING_CARDS.push({key:'acquire_'+weapon,id:'acquire_'+weapon,name:WEAPON_INFO[weapon][0],nick:weapon+' / ACQUIRE',weapon,unlock:true,once:true,description:WEAPON_INFO[weapon][2]});
const RING_TRANSFORMS=[
 {id:'sunshard',weapon:'SWP',name:'Sunshard',description:'A coordinated barrage replaces each ordinary volley: triple simultaneous sweeps, crossed firing paths, and 2.5× damage.',apply:()=>{p.swpMythic=true;p.swpCasts*=3;p.swpAutoPower*=2.5;}},
 {id:'postcognition',weapon:'BLK',name:'Dense Matter',description:'Rounds deal 2.5× damage and gain two pierces, up to three. Every fifth volley also erupts in a full circle.',apply:()=>{p.blkMythic=true;p.damage*=2.5;p.pierce+=2;}},
 {id:'legion',weapon:'SLC',name:'Legion',description:'Six additional random shadows accompany every SLC. All SLC damage doubles, including their arrival explosions.',apply:()=>{p.slcShadows+=6;p.slicePower*=2;}},
 {id:'singularity',weapon:'NAM',name:'Accretion Engine',description:'NAM damage multiplies by 2.5. Every detonation creates three secondary pressure blasts; captured mass strengthens all four.',apply:()=>{p.namMythic=true;p.nabDamage*=2.5;p.nabPerUnit*=2.5;}},
 {id:'lightcrown',weapon:'DRN',name:'Lightcrown',description:'Triple your drones. Double wall and sniper damage. The deployed crown burns a much stronger perimeter.',apply:()=>{p.drnCount*=3;p.drnAutoLinks*=3;p.drnDamage*=2;p.drnFire=Math.max(48,p.drnFire*2);}},
 {id:'culmination',weapon:'CLR',name:'Culmination',description:'The initial rupture deals double damage. Four additional aftershocks follow, each dealing 85% of the initial blast.',apply:()=>{p.clrMythic=true;p.pathDamage*=2;p.clrAftershocks+=4;}}
];
for(const q of RING_TRANSFORMS)RING_CARDS.push({...q,key:q.id,nick:q.name,mythic:true,once:true});
const RING_HYBRIDS=[
 {id:'ringGate',name:'Event Gate',weapons:['NAM','CLR'],description:'CLR drives surviving probes to the front of its wedge, concentrating them for NAM. Both weapons gain 75% damage.',apply:()=>{p.eventGate=true;p.pathDamage*=1.75;p.nabDamage*=1.75;p.nabPerUnit*=1.75;}},
 {id:'ringSlag',name:'Slagway',weapons:['SWP','CLR'],description:'CLR ignites three broad molten channels across its fan. SWP also leaves fire; all your fire damage doubles.',apply:()=>{p.slagway=true;p.sweepFire=Math.max(48,p.sweepFire);p.fireDuration+=2;p.pathDamage*=1.5;}},
 {id:'ringBallet',name:'Vector Ballet',weapons:['SLC','BLK'],description:'SLC gains three random shadows. Every shadow explosion fires a radial BLK volley; both weapons gain 50% damage.',apply:()=>{p.vectorBallet=true;p.slcShadows+=3;p.slicePower*=1.5;p.damage*=1.5;}},
 {id:'ringWake',name:'Singularity Wake',weapons:['NAM','SLC'],description:'Every NAM detonation readies SLC and makes its next arrival explosion 2.5× wider. NAM also releases two random SLC shadows.',apply:()=>{p.singularityWake=true;p.nabDamage*=1.5;p.nabPerUnit*=1.5;}}
];
for(const q of RING_HYBRIDS)RING_CARDS.push({...q,key:q.id,nick:q.name,hybrid:true,once:true});
RING_CARDS.push({id:'dysonSwarm',key:'dysonSwarm',name:'Dyson Swarm',nick:'Dyson Swarm',legendary:true,once:true,description:'Add one card choice for the remainder of this run. Single acquisition.',apply:()=>p.cardChoices++});




function weightedRingChoice(pool){let total=0;for(const u of pool)total+=ringOfferWeight(u);let roll=Math.random()*total;for(const u of pool){roll-=ringOfferWeight(u);if(roll<=0)return u;}return pool.at(-1);}


function ringOffer(u){return{...u,tier:u.unlock?RARITIES[0]:u.mythic?RARITIES[5]:u.hybrid?RARITIES[4]:u.legendary?RARITIES[4]:ringRarity()};}




function renderRingOffers(){const serial=++offerSerial;currentOfferButtons=[];const root=$('cards');root.replaceChildren();currentOffers.forEach((u,i)=>{const slot=document.createElement('article'),b=document.createElement('button');slot.className='upgrade-slot';b.className='card';b.style.setProperty('--rarity',u.tier.color);b.setAttribute('data-family',u.weapon||'SYSTEM');b.setAttribute('aria-description',(typeof cardCopyText==='function'?cardCopyText(u):ringCardDescription(u))+'\n'+(typeof astralMetricRows==='function'?astralMetricRows(u,u.tier).map(r=>r.label+': '+r.before+' → '+r.after).join('\n'):''));b.setAttribute('data-mythic',u.mythic?'true':'false');b.setAttribute('aria-label',(i+1)+'. '+u.name+'. '+ringCardDescription(u));const rows=u.family?compoundRows(u,u.tier):convergenceCardRows(u);b.innerHTML='<span class="card-top"><span class="rarity-label">'+(u.unlock?'ACQUISITION':u.tier.name.toUpperCase()+(u.hybrid?' / HYBRID':''))+'</span><span class="card-action"><b>INTEGRATE</b><span class="card-key">'+(i+1)+'</span></span></span><span class="card-instrument"><i></i><b>'+cardGlyph(u.weapon)+'</b></span><span class="card-family">'+(u.weapon||u.weapons?.join(' + ')||'SYSTEM')+' / '+(u.unlock?'BLUEPRINT':u.mythic?'TRANSFORMATION':u.hybrid?'CONVERGENCE':'ADAPTATION')+(u.weapon&&u.family?' · '+cardCopyRank(u)+' → '+(cardCopyRank(u)+1)+'/10':u.weaponLegend?' · '+cardCopyRank(u)+' → '+(cardCopyRank(u)+1)+'/'+u.maxRanks:'')+'</span><h3>'+u.name+'</h3><div class="card-values" data-count="'+rows.length+'">'+rows.map(r=>'<div><span>'+r.label+'</span><b>'+r.before+'</b><em>→ '+r.after+'</em></div>').join('')+'</div><p>'+ringCardDescription(u)+'</p><span class="card-bottom"><span class="card-affinity">'+(u.weapon?'<strong>'+weaponInvestment(u.weapon)+'</strong> AFFINITY<span>'+ringOfferWeight(u).toFixed(2)+'× OFFER WEIGHT</span>':'<strong>'+(p.familyRanks[u.key]||0)+'</strong> INTEGRATIONS<span>SHARED SYSTEM</span>')+'</span><b>↗</b></span>';b.onclick=()=>{if(state!=='upgrade'||serial!==offerSerial)return;offerSerial++;takeOffer(u);playWeaponSound('pickup');pickupNotice=u.name.toUpperCase()+' / INTEGRATED';pickupNoticeUntil=elapsed+2;$('up').classList.add('hidden');state='play';mouse.down=false;sceneDirty=true;if((levelQueueActive||!meta.settings.deferUpgrades)&&(pendingUpgrades>0||xp>=need))openBank();else levelQueueActive=false;};slot.append(b);const ban=document.createElement('button');ban.className='banish-card';ban.textContent='BANISH / '+p.banishes;ban.disabled=p.banishes<=0||u.unlock&&!p.loadoutChosen;ban.onclick=()=>{if(serial!==offerSerial||state!=='upgrade'||p.banishes<=0||u.unlock&&!p.loadoutChosen)return;p.banishes--;runBans.add(u.key);const replacement=convergenceDraw(new Set(currentOffers.map(q=>q.key)));if(replacement)currentOffers[i]=replacement;else currentOffers.splice(i,1);renderOffers();};slot.append(ban);root.append(slot);currentOfferButtons.push(b);});$('draft-title').textContent=p.loadoutChosen?'Integrate an adaptation.':'Expand your arsenal.';$('draft-copy').textContent=p.loadoutChosen?'Shape the instrument. The field is held.':'BLK and SLC are equipped. Choose another weapon.';$('draft-info').textContent=p.cardChoices+' CHOICES / '+p.banishes+' BANISHES / '+runBans.size+' EXCLUDED';$('reroll-cards').textContent='REROLL / '+p.rerolls;$('reroll-cards').disabled=p.rerolls<=0;$('reroll-cards').onclick=()=>{if(p.rerolls<=0||state!=='upgrade')return;p.rerolls--;buildOffers();};}

/* 54 permanent nodes: nine paths, each with six deliberate mechanics. */
const RING_PATHS=[
 ['offense','vector',0,[['Residual Motion','Completing SLC leaves a brief visual echo and increases arrival power by 20%.'],['Ballistic Wake','For three seconds after SLC, BLK deals double damage.'],['Short Division','BLK pierces two additional probes; hits after the first deal 35% more damage.'],['Crossing Paths','Every SWP pass also fires a perpendicular crossing pass.'],['Ghost Company','After unlocking Legion, its shadows fire small radial BLK volleys on arrival.'],['Vector Crown','Every 100 units traveled removes 0.35 seconds from SLC cooldown.']]],
 ['offense','thermal',1,[['Ember Memory','Acquired SWP leaves damaging fire from its first activation.'],['White Ash','Fire scorches victims: all subsequent weapon hits deal 20% more damage for 1.2 seconds.'],['Thermal Feedback','Burning kills restore vitality, up to five vitality per second.'],['Deep Seams','SWP inflicts triple structural pressure on Spires.'],['Heat Exchanger','A fully charged CLR empowers SWP damage by 75% for four seconds.'],['Sunless Furnace','NAM detonations leave three burning seams around the core.']]],
 ['offense','reson',2,[['Critical Echo','Critical hits build a short-lived resonance chain, increasing damage up to 20%.'],['Prismatic Break','Critical hits penetrate Sanctum damage reduction.'],['Satellite Focus','DRN hunters prioritize aura commanders after ranged emitters.'],['Mass Spectrometer','NAM captured-mass scaling improves from square root to exponent 0.65.'],['Harmonic Cascade','CLR gains two aftershocks; successive aftershocks grow stronger.'],['Resonance Core','Each Mythic acquired during a run increases all weapon damage by 25%.']]],
 ['defense','phase',0,[['Failsafe Shell','After taking damage, gain 1 second of immunity on a 30-second cooldown. Each further rank adds 0.25 seconds, up to 2 seconds.'],['Phase Buffer','After SLC, the next hit within two seconds deals 40% less damage.'],['Slipstream','After SLC, gain 35% movement speed for two seconds. Aura interdiction still applies.'],['Reentry Armor','Every SLC arrival restores 4% maximum vitality.'],['Evasion Memory','Contact immunity lasts 0.25 seconds longer.'],['Second Descent','Once per run, fatal damage restores 35% vitality, triggers a pressure blast and readies SLC.']]],
 ['defense','reprisal',1,[['Reactive Frame','Taking damage releases eight radial BLK projectiles.'],['Pain Capacitor','Received damage charges the next SLC, up to 90% additional damage.'],['Fault Response','Being hit by a hostile projectile removes one second from CLR cooldown.'],['Borrowed Shell','Elite kills grant a temporary shield; stores up to 25% of maximum vitality.'],['Repulsion','Taking damage throws nearby probes outward.'],['Mutual Ruin','Below 25% vitality, all weapons deal 50% more damage.']]],
 ['defense','bastion',2,[['Recovery Cycle','After five seconds without damage, recover 1% maximum vitality per second.'],['Glancing Impact','While moving, hostile projectiles deal 15% less damage.'],['Mobile Rampart','Receive 30% less damage while charging CLR.'],['Emergency Routing','Below 30% vitality, move 20% faster and recharge SLC 25% faster.'],['Overflow Reservoir','Regeneration at full vitality builds a shield worth up to 20% maximum vitality.'],['Walking Fortress','After standing still for 1.5 seconds, the DRN laser wall deals double damage.']]],
 ['utility','draft',0,[['Possibility','Permanently add exactly one upgrade-card choice.'],['Revision','One reroll per run per rank. Ten ranks.'],['Erasure','One banish per run per rank. Ten ranks.'],['Guided Thought','Weapon affinity grows 35% per invested card, up to three times the original weight.'],['Possibility Engine','Hybrids become eligible one minute earlier. Both participating weapons still require a named Legendary.'],['Mythic Signal','Qualified Mythics receive protected offers from eight minutes instead of nine. Both weapon Legendaries are still required.']]],
 ['utility','assim',1,[['Wake Collector','SLC attracts experience along its route.'],['Tidal Memory','Elite kills double XP attraction reach for two seconds.'],['Experience Vessel','Gaining a level restores 5% maximum vitality.'],['Distant Lessons','Kills more than 350 units away grant 30% additional experience.'],['Conversion Cycle','Every 100 absorbed XP removes 0.5 seconds from the longest ability cooldown.'],['Accretion Halo','Absorbed XP charges the next NAM volley, up to double damage.']]],
 ['utility','command',2,[['Blueprint Reserve','The first draft displays all four blueprints. Your first acquired weapon receives a free Common Force adaptation.'],['Hunter Mandate','After DRN Automation is integrated, add one hunter shot per burst.'],['Orbital Adjudicator','Once SWP Automation is integrated, also split an independent strike budget among the highest-health visible targets.'],['Distributed Fire','Each acquired weapon extends DRN deployment by 0.75 seconds.'],['Echo Orders','Manual SLC, NAM, SWP, DRN and CLR activations shorten other automatic cooldowns by one second.'],['Swarm Architect','Every 250th elite kill adds an activation to your least-invested acquired weapon other than SLC.']]]
];
function makeRingSkills(){const out=[];for(const [branch,path,lane,nodes] of RING_PATHS)nodes.forEach(([name,description],i)=>out.push({id:'r_'+path+(i+1),name,description,branch,ring:i,lane,requires:i?'r_'+path+i:null,max:path==='phase'&&i===0?5:path==='draft'&&(i===1||i===2)?10:1,cost:i===0?3:5+i*3}));return out;}
function initRingPlayer(){Object.assign(p,{blkWidth:4,blkReach:1,slcShadows:0,clrAftershocks:0,baseMoveSpeed:p.speed,mobilityRadius:115,mobilitySlow:0,armorPercent:0,xpBonus:1,luck:1,drnSpread:0,familyRanks:{},mythicCount:0,eliteKills:0,massExponent:.5,pain:0,shellHP:0,resonance:0,stillSince:time,slipUntil:0,balletUntil:0,heatUntil:0,auraEpoch:-1});for(const k of RING_WEAPONS){p[k+'Crit']=.05;p[k+'CritDamage']=2;}p.unlocked={BLK:true,SLC:true};p.loadoutChosen=false;p.cardChoices=3+(ringRank('draft1')?1:0);p.rerolls=ringRank('draft2');p.banishes=ringRank('draft3');p.slcShadows=0;p.sweepFire=0;p.massExponent=ringRank('reson4')?.65:.5;p.clrAftershocks=ringRank('reson5')?2:0;p.inv=0;p.failsafeUntil=-1;p.failsafeReadyAt=-1;p.drnAutoLinks+=ringRank('command2');p.drnDuration=5+(ringRank('command4')?2*.75:0);p.hp=p.max;need=levelCost(1);ringLastX=p.x;ringLastY=p.y;ringLastPlayerHit=-100;ringLastHealth=p.hp;}
function ringMigrateMeta(oldSkills,load){let previous=null;try{previous=JSON.parse(localStorage.getItem('nmb-progression-v1')||'null');}catch{}load();if(previous&&previous.treeSchema!==26&&previous.treeSchema!==30&&previous.treeSchema!==33){let refund=0;for(const n of oldSkills){const ranks=Math.min(n.max,Math.max(0,previous.skills?.[n.id]||0));for(let i=0;i<ranks;i++)refund+=(n.cost??3+n.ring*3)+i*2;}meta.echoes+=refund;meta.skills={};meta.treeSchema=26;meta.version=28;meta.refundNotice=refund;saveMeta();}else{meta.treeSchema=26;meta.version=28;}meta.settings.musicVolume=previous?.settings?.musicVolume??.65;meta.settings.effectsVolume=previous?.settings?.effectsVolume??.8;meta.settings.shadows=previous?.settings?.shadows!==false;}

function captureRingProbe(e,n){e.nabOriginX=e.x;e.nabOriginY=e.y;const dx=e.x-n.b.x,dy=e.y-n.b.y,dist=Math.sqrt(dx*dx+dy*dy);e.nabDirX=dist>1?dx/dist:Math.cos(e.id);e.nabDirY=dist>1?dy/dist:Math.sin(e.id);if(n.captured<128||n.captured%128===0)snapshotNabIntake(e,n);if(e.emerge>0&&e.hive)e.hive.crawlers=Math.max(0,e.hive.crawlers-1);e.emerge=0;unlinkGrid(e);e.captured=true;e.nabOwner=n.id;n.linkedCapture=true;e.nabNext=n.firstUnit||null;n.firstUnit=e;e.x=n.b.x;e.y=n.b.y;n.captured++;pullMetrics.captured++;return true;}





function drawRingAuras(){for(const e of auraSources){if(e.hp<=0||!visible(e.x,e.y,e.auraRadius+70))continue;const styles=AURA_STYLES.filter(q=>e.auraMask&q[2]);for(let k=0;k<styles.length;k++){const color=styles[k][1],r=e.auraRadius-k*7,n=signalQuiet||enemies.length>4000?24:36;ctx.strokeStyle=color+'b0';ctx.lineWidth=1.4/cameraZoom;ctx.beginPath();for(let i=0;i<n;i++){const a=i*Math.PI*2/n,span=e.auraMask&AURA.INTERDICT?.65:.83;ctx.moveTo(e.x+Math.cos(a)*r,e.y+Math.sin(a)*r);ctx.arc(e.x,e.y,r,a,a+Math.PI*2/n*span);if(e.auraMask&AURA.INTERDICT){const b=a+Math.PI/n;ctx.lineTo(e.x+Math.cos(b)*(r-8),e.y+Math.sin(b)*(r-8));}}ctx.stroke();}ctx.save();ctx.translate(e.x,e.y);ctx.rotate(Math.PI/4);ctx.strokeStyle=styles[0]?.[1]||'#bad2cd';ctx.lineWidth=2/cameraZoom;ctx.strokeRect(-13,-13,26,26);ctx.rotate(-Math.PI/4);ctx.restore();}}

function ringProject(x,y){return{x:W/2+.866*((x-p.x)-(y-p.y))*cameraZoom,y:H/2+.5*((x-p.x)+(y-p.y))*cameraZoom};}
function drawRingGroundFX(){drawRingShadows();drawRingAuras();for(let i=0,step=Math.max(1,Math.ceil(ringShadows.length/(signalQuiet?12:32)));i<ringShadows.length;i+=step){const s=ringShadows[i],t=Math.min(1,s.t/s.duration),angle=Math.atan2(s.b.y-s.a.y,s.b.x-s.a.x),dir=(Math.round(angle/(Math.PI/8))+16)%16,frame=phantomAtlas[dir*4+Math.floor(elapsed*15)%4];ctx.save();ctx.globalAlpha=.7;if(frame)ctx.drawImage(frame,s.x-7/cameraZoom,s.y-18/cameraZoom,14/cameraZoom,24/cameraZoom);ctx.restore();}for(let i=0,step=Math.max(1,Math.ceil(ringPulses.length/(signalQuiet?4:12)));i<ringPulses.length;i+=step){const a=ringPulses[i],t=1-a.life/a.duration;if(a.type==='nab'){ctx.strokeStyle='#9ce0e4';ctx.lineWidth=5*(1-t)/cameraZoom;ctx.beginPath();ctx.arc(a.x,a.y,a.radius*t,0,Math.PI*2);ctx.stroke();}else{const angle=Math.atan2(a.uy,a.ux);ctx.globalAlpha=(1-t)*.75;ctx.strokeStyle='#a3e7e9';ctx.lineWidth=6*(1-t)/cameraZoom;ctx.beginPath();ctx.arc(a.x,a.y,a.range*Math.min(1,t*3),angle-a.half,angle+a.half);ctx.stroke();ctx.globalAlpha=1;}}}






function buildRingFinale(){if(ringFinalArt)return;ringFinalArt=document.createElement('canvas');ringFinalArt.width=ringFinalArt.height=1024;const g=ringFinalArt.getContext('2d');g.translate(512,512);g.scale(.31,.31);g.save();g.beginPath();g.arc(0,0,RING.radius,0,Math.PI*2);g.clip();g.fillStyle=g.createPattern(buildRegolith(),'repeat');g.fillRect(-RING.radius,-RING.radius,RING.radius*2,RING.radius*2);g.restore();g.drawImage(ringArt[3],-1500,-1500,3000,3000);g.strokeStyle='#81bdb6';g.lineWidth=8;g.beginPath();g.arc(0,0,1240,0,Math.PI*2);g.stroke();}


class RingMusic{
 constructor(){this.tracks=[];this.phase=-1;this.started=false;this.clock=0;this.sources=[];if(typeof Audio==='undefined')return;for(const file of ['01_descent','02_foundry','03_revelation','04_annihilation','05_overdrive_stem','06_escape']){const a=new Audio('audio/'+file+'.ogg');a.preload='metadata';a.loop=file!=='06_escape';a.volume=0;this.tracks.push(a);}if(audioCtx?.createMediaElementSource){try{this.filter=audioCtx.createBiquadFilter();this.filter.type='lowpass';this.filter.frequency.value=18000;this.filter.connect(audioCtx.destination);for(const a of this.tracks){const source=audioCtx.createMediaElementSource(a);source.connect(this.filter);this.sources.push(source);}}catch{}}}
 reset(){for(const a of this.tracks){a.pause();a.volume=0;try{a.currentTime=0;}catch{}}this.phase=-1;this.started=true;this.sync(.1);}
 play(index,offset){const a=this.tracks[index];if(!a)return;try{a.currentTime=offset;}catch{}const r=a.play();if(r?.catch)r.catch(()=>{});}
 sync(dt){if(!this.started||!this.tracks.length)return;this.clock+=dt;if(this.clock<.1)return;this.clock=0;const playing=(state==='play'||state==='finale')&&!developerPaused,t=roundElapsed(),phase=state==='finale'?5:Math.min(3,Math.floor(t/240));if(!playing){for(const a of this.tracks)a.pause();return;}if(this.phase!==phase){this.phase=phase;this.play(phase,phase===5?finaleTime:t%64);if(phase===3)this.play(4,t%64);}else if(this.tracks[phase].paused)this.play(phase,phase===5?finaleTime:t%64);if(phase===3&&this.tracks[4].paused)this.play(4,t%64);const volume=Math.max(0,Math.min(1,meta.settings.musicVolume??.65)),duck=dashAim||nabAim||clrHolding?.75:1;for(let i=0;i<this.tracks.length;i++){const target=(i===phase?.28:i===4&&phase===3?.17*Math.max(0,Math.min(1,(t-720)/180)):0)*volume*duck,a=this.tracks[i];a.volume+=Math.max(-.014,Math.min(.014,target-a.volume));if(target===0&&a.volume<.001){a.volume=0;a.pause();}}if(this.filter)this.filter.frequency.setTargetAtTime(dashAim||nabAim?1600:18000,audioCtx.currentTime,.12);}
}
function ringIcon(key){const paths={BLK:'M4 8h16v8H4z M8 5v3 M12 5v3 M16 5v3',SLC:'M5 18L19 4 M9 4h10v10 M4 20l4-1-3-3z',SWP:'M3 4h18 M12 4v5 M6 20l6-11 6 11 M3 20h18',NAM:'M12 3v4 M12 17v4 M3 12h4 M17 12h4 M8 8l8 8 M16 8l-8 8',DRN:'M12 3l8 9-8 9-8-9z M7 12h10 M12 7v10',CLR:'M4 12l16-8 M4 12l16 8 M8 10v4 M13 7v10 M18 5v14'};return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(paths[key]||'M5 5h14v14H5z M9 9h6v6H9z')+'"/></svg>';}
function initRingUI(){cardGlyph=ringIcon;const shield=document.createElement('span');shield.id='shield-readout';shield.className='hidden';$('player-vitals').append(shield);for(let i=0;i<dockRefs.length;i++){const r=dockRefs[i],b=r.root.children[0];if(b)b.innerHTML=ringIcon(dockNames[i]);}const blk=document.createElement('div');blk.className='ability rifle-cell';blk.innerHTML='<b>'+ringIcon('BLK')+'</b><span>BLK</span><i><em style="width:100%"></em></i><small>MANUAL</small><label>LMB</label>';$('ability-dock').prepend?.(blk);for(const [id,key] of [['setting-music-volume','musicVolume'],['setting-effects-volume','effectsVolume']]){const el=$(id);el.value=meta.settings[key];el.oninput=e=>{meta.settings[key]=Number(e.target.value);if(key==='effectsVolume'&&audioMaster?.gain)audioMaster.gain.value=meta.settings[key];};el.onchange=()=>saveMeta();}$('setting-shadows').checked=meta.settings.shadows;$('setting-shadows').onchange=e=>{meta.settings.shadows=e.target.checked;saveMeta();};$('tree-refund').textContent=meta.refundNotice?'TREE REBUILT / '+meta.refundNotice+' ECHOES RETURNED':'54 NODES / NINE PATHS';if(document.fonts?.load)Promise.all([document.fonts.load('500 14px NMB'),document.fonts.load('600 18px NMB')]).then(()=>{floorDirty=true;sceneDirty=true;});}
function updateRingHUD(){if(elapsed-ringLastHUD<.12)return;ringLastHUD=elapsed;const phase=roundElapsed()<240?'CONTACT':roundElapsed()<480?'ENCIRCLEMENT':roundElapsed()<720?'REVELATION':'DISCHARGE';$('run-phase').textContent=phase;$('shield-readout').textContent='+'+Math.ceil(p.shellHP||0)+' SHIELD';$('shield-readout').classList[p.shellHP>0?'remove':'add']('hidden');$('player-vitals').setAttribute('data-critical',p.hp<p.max*.3?'true':'false');$('player-vitals').style.setProperty('--health-loss',Math.max(0,ringLastHealth-p.hp));ringLastHealth=p.hp;$('level').textContent='LV '+String(level).padStart(2,'0')+' / '+Math.floor(xp)+' : '+Math.ceil(need);$('healthlabel').textContent='VITALITY / '+Math.ceil(Math.max(0,p.hp))+' : '+Math.ceil(p.max);}

function installRing(){
 buildRingArt();ringLegacySkills=[...SKILLS];SKILLS.splice(0,SKILLS.length,...makeRingSkills());
 GAME.shared.limits.crawlersPerHive=100;GAME.spires.hatchBatch=40;GAME.elites.chance=.025;GAME.elites.maxChance=.07;GAME.elites.chanceStep=.004;GAME.camera.peakDps=1e8;
 
 $('start').onclick=start;$('again').onclick=start;
 
 
 
 
 
 
 
 
 boundArsenal=function(){for(const key in ringLimits)p[key]=Math.min(p[key],ringLimits[key]);};
 
 
 
 
 
 
 
 
 
 
 
 
 const gem=addNabGem;ringBaseGem=gem;
 
 
 
 
 
 
}

/* start() steps from this module (formerly a wrapper layer); called in order by start(). */
function startAfterRing(){initRingPlayer();auraSources.length=ringShadows.length=ringAftershocks.length=ringPulses.length=ringHunterRays.length=0;auraGrid.clear();ringNabLoot.clear();ringCoreGrid.clear();ringCoreCount=ringCoreFirst=ringCoreLive=-1;ringEliteCasters.length=ringShadowElites.length=0;ringShadowRefresh=-1;ringAuraSpeedActive=false;auraClock=auraCursor=ringHatchClock=0;ringStage=-1;for(const q of numberPool)q.life=0;rebuildAuras();if(!ringMusic)ringMusic=new RingMusic();ringMusic.reset();if(audioMaster?.gain)audioMaster.gain.value=meta.settings.effectsVolume??.8;updateAbilityDock(.1);sceneDirty=true;}

/* initPressureUI() steps from this module (formerly a wrapper layer); called in order by initPressureUI(). */
function initPressureUIAfterRing(){initRingUI();}

/* updatePressure() steps from this module (formerly a wrapper layer); called in order by updatePressure(). */
function updatePressureAfterRing(dt){if(state==='play'&&drop<=0)updateRing(dt);}

/* draw() steps from this module (formerly a wrapper layer); called in order by draw(). */
function drawAfterRing(){if(p&&state==='play')updateRingHUD();}

/* recycle() steps from this module (formerly a wrapper layer); called in order by recycle(). */
function recycleBeforeRing(list,i,pool){const e=list[i];if(list===enemies&&e.hp<=0&&e.elite){p.eliteKills++;if(ringRank('reprisal4'))p.shellHP=Math.min(p.max*.25,(p.shellHP||0)+p.max*.1);if(ringRank('assim2'))p.collectUntil=time+2;if(ringRank('command6')&&p.eliteKills%250===0){const owned=RING_WEAPONS.filter(k=>hasWeapon(k)&&k!=='SLC').sort((a,b)=>weaponInvestment(a)-weaponInvestment(b));if(owned.length){p[ringCount[owned[0]]]++;if(owned[0]==='DRN')p.drnAutoLinks++;normalizeSiegeBuild(p);}}}}

/* resolveRocks() steps from this module (formerly a wrapper layer); called in order by resolveRocks(). */
function resolveRocksBeforeRing(o,r){if(o!==p&&o.breach&&o.x*o.x+o.y*o.y>(RING.radius-r-5)**2)return false;o.breach=false;return true;}
function resolveRocksAfterRing(o,r){ringClampPoint(o,r);}

/* absorbExperience() steps from this module (formerly a wrapper layer); called in order by absorbExperience(). */
function absorbExperienceAfterRing(v){if(ringRank('assim5')){p.xpConversion=(p.xpConversion||0)+v;const cuts=Math.floor(p.xpConversion/100)*.5;p.xpConversion%=100;if(cuts){const fields=['dash','nabCd','drnCd','pathCd'].sort((a,b)=>p[b]-p[a]),sweepRemaining=hasWeapon('SWP')?p.sweepCooldown*Math.max(0,100-laserEnergy)/100:0;if(sweepRemaining>p[fields[0]])laserEnergy=Math.min(swpCapacity(),laserEnergy+cuts*100/p.sweepCooldown);else p[fields[0]]=Math.max(0,p[fields[0]]-cuts);}}if(ringRank('assim6'))p.accretionCharge=Math.min(1,(p.accretionCharge||0)+v/1500);}

/* toggleDeveloperPause() steps from this module (formerly a wrapper layer); called in order by toggleDeveloperPause(). */
function toggleDeveloperPauseAfterRing(){if(ringMusic)ringMusic.sync(.2);}

/* addFire() steps from this module (formerly a wrapper layer); called in order by addFire(). */
function addFireAfterRing(args){const z=fireZones.at(-1);if(z)z.source=damageSource==='block'?'sweep':damageSource;}

/* updateExpansion() steps from this module (formerly a wrapper layer); called in order by updateExpansion(). */
function updateExpansionBeforeRing(dt){ringDamageFire=true;}
function updateExpansionAfterRing(dt){ringDamageFire=false;}

/* updateFlourishes() steps from this module (formerly a wrapper layer); called in order by updateFlourishes(). */
function updateFlourishesAfterRing(dt,raw){if(ringMusic)ringMusic.sync(dt);}

/* makeEnemy() step from this module: decorate the enemy just created. Called by makeEnemy() in index.html. */
function makeEnemyAfterRing(e,boss,source){if(e.reflector&&roundElapsed()<180){e.reflector=false;e.hp/=3;e.maxHp=e.hp;e.speed/=.7;}e.auraMask=0;e.ringAuraMask=0;e.ringImmune='';e.auraEpoch=-1;e.burnUntil=0;e.baseSpeed=e.speed;if(e.elite&&!e.ringTracked){ringEliteCasters.push(e);e.ringTracked=true;}ringClampPoint(e,e.r);if(e.elite&&!boss&&roundElapsed()>=90&&auraSources.length<RING.auraLimit&&Math.random()<.24)assignAura(e);}
