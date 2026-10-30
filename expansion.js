/* Event-driven build drafting; bounded area effects and cached machine art. */
function updateExpansion(dt){
 // Steps run in the order the former wrapper layers ran.
 updateExpansionBeforeRing(dt);
 updateExpansionBase(dt);
 updateExpansionAfterRing(dt);
}

function addFire(a,b,width,duration,damage){
 // Steps run in the order the former wrapper layers ran.
 addFireBase(a,b,width,duration,damage);
 addFireAfterRing(a,b,width,duration,damage);
}

function extraDescription(u){
 if(u.unlock)return WEAPON_INFO[u.weapon][2];
 if(u.id==='pathWidth')return 'CLR arc +'+Math.round(25*u.tier.power)+'%. Current '+Math.round(clrHalfAngle()*360/Math.PI)+'°; maximum 170°.';
 return extraDescriptionBase(u);
}

const MORE_SKILLS=[
 ['focus','offense','Focus',0,2,'BLK pierces one extra target per rank.'],['channel','offense','CLR',1,2,'CLR damage +15% per rank.','focus'],['pyre','offense','Pyre',2,2,'SWP fire lasts 1 second longer per rank.','channel'],
 ['overclock','offense','Overclock',3,0,'Standalone keystone: all weapon damage +50%.',null,1,24],['frenzy','offense','Frenzy',3,1,'BLK firing interval −10% per rank.','focus'],['breach','offense','Breach',3,2,'CLR width +15% per rank.','channel'],
 ['stability','defense','Stability',0,2,'SLC invulnerability +0.1 seconds per rank.'],['anchor','defense','Anchor',1,2,'Damage reduction +2 while inside CLR per rank.','stability'],['thermal','defense','Thermal',2,2,'Maximum vitality +25 per rank.','anchor'],
 ['aegis','defense','Aegis',3,0,'Standalone keystone: +100 vitality and +3 armor.',null,1,24],['restoration','defense','Restoration',3,1,'Regenerate +1 vitality/second per rank.','mending'],['resilience','defense','Resilience',3,2,'Maximum vitality +15% per rank.','thermal'],
 ['choice','utility','Possibility',0,2,'Permanently add one level-up choice. One rank only.',null,1,9],['reroll','utility','Revision',1,2,'One reroll per run per rank. Up to 10.',null,10,5],['banish','utility','Erasure',2,2,'One banish per run per rank. Up to 10.',null,10,5],
 ['autonomy','utility','Autonomy',3,0,'Standalone keystone: ability ranges and radii +50%.',null,1,24],['salvage','utility','Salvage',3,1,'Echo earnings +20% per rank.','memory'],['insight','utility','Insight',3,2,'XP collection radius +100 per rank.','collector']
];
for(const [id,branch,name,ring,lane,description,requires,max=3,cost] of MORE_SKILLS)SKILLS.push({id,branch,name,ring,lane,description,requires,max,cost});
const EXTRA_UPGRADES=[
 {id:'pathReach',name:'Open horizon',nick:'CLR Reach',description:'CLR length +25% per strength.',apply:t=>p.pathRange*=1+.25*t.power},
 {id:'pathWidth',name:'Wide passage',nick:'CLR Width',description:'CLR width +25% per strength.',apply:t=>p.pathWidth*=1+.25*t.power},
 {id:'pathTempo',name:'Passage engine',nick:'CLR Tempo',description:'CLR cooldown −15% per strength (minimum 2 seconds).',apply:t=>p.pathCooldown=Math.max(2,p.pathCooldown*(1-.15*t.power))},
 {id:'fire',name:'Scorched earth',nick:'SWP Fire',description:'SWP leaves burning ground for 4 seconds, dealing 32 damage/second. Further cards add 16 damage/second × strength.',apply:t=>{p.sweepFire+=16*t.power;if(p.sweepFire===16*t.power)p.sweepFire+=16}},
 {id:'fireTime',name:'Long burn',nick:'Fire Time',description:'SWP fire duration +1.5 seconds × strength.',requires:()=>p.sweepFire>0&&p.fireDuration<15,apply:t=>p.fireDuration=Math.min(15,p.fireDuration+1.5*t.power)},
 {id:'choices',name:'Another possibility',nick:'Dyson Swarm',description:'Add exactly one level-up card choice for this run. Can be taken only once.',once:true,legendary:true,apply:()=>p.cardChoices++},
 {id:'afterburn',name:'Afterburn lattice',nick:'Afterburn',description:'HYBRID · SWP Fire + SWP Width. Fire lanes become 70% wider and deal double damage. Funnel pursuit into burning lanes.',once:true,hybrid:true,requires:()=>upgradeCount('Scorched earth')>=1&&upgradeCount('Broad sweep')>=1,apply:()=>{p.afterburn=true}},
 {id:'slagway',name:'Slagway',nick:'Slagway',description:'HYBRID · CLR Reach + SWP Fire. CLR now ignites its entire cleared corridor. Run through the lane while pursuit burns behind you.',once:true,hybrid:true,requires:()=>upgradeCount('Open horizon')>=1&&upgradeCount('Scorched earth')>=1,apply:()=>p.slagway=true},
 {id:'gate',name:'Event gate',nick:'Event Gate',description:'HYBRID · NAM Horizon + CLR Width. CLR gathers nearby probes at its far endpoint, lining them up for NAM or SWP.',once:true,hybrid:true,requires:()=>upgradeCount('Event horizon')>=1&&upgradeCount('Wide passage')>=1,apply:()=>p.eventGate=true},
 {id:'ballet',name:'Vector ballet',nick:'Vector Ballet',description:'HYBRID · Two SLC Reach cards + BLK Split. After SLC, gain +2 BLK projectiles and +2 pierce for 3 seconds.',once:true,hybrid:true,requires:()=>upgradeCount('Longer slice')>=2&&upgradeCount('Split intention')>=1,apply:()=>p.vectorBallet=true},
 {id:'wake',name:'Singularity wake',nick:'Singularity Wake',description:'HYBRID · Two NAM Power cards + SLC Width. NAM detonation readies SLC and enlarges its next arrival blast by 50%.',once:true,hybrid:true,requires:()=>upgradeCount('Critical mass')>=2&&upgradeCount('Wider incision')>=1,apply:()=>p.singularityWake=true},
 {id:'siege',name:'Siege thread',nick:'Siege Thread',description:'HYBRID · Two BLK Pierce cards + CLR Tempo. BLK deals 75% more damage while you stand inside an active CLR.',once:true,hybrid:true,requires:()=>upgradeCount('Hollow point')>=2&&upgradeCount('Passage engine')>=1,apply:()=>p.siegeThread=true}
];
let pathAim=false,pathField=null,pathId=0,fireTick=0,offerSerial=0,currentOffers=[],currentOfferButtons=[];const fireZones=[],runBans=new Set(),runTaken=new Set();let machineFrames=[],fireStamp=null;
function upgradeCount(name){let n=0;for(const m of runMutations)if(m.upgrade===name)n++;return n}
function resetExpansion(){pathAim=false;pathField=null;fireZones.length=0;fireTick=0;runBans.clear();runTaken.clear();currentOffers=[];p.cardChoices=3+(rank('choice')?1:0);p.rerolls=Math.min(10,rank('reroll'));p.banishes=Math.min(10,rank('banish'));p.pathRange=GAME.abilities.path.range;p.pathWidth=65*(1+.15*rank('breach'));p.pathDamage=GAME.abilities.path.damage*(1+.15*rank('channel'));p.pathCooldown=9*(1-.04*rank('convergence'));p.pathCd=0;p.pathDuration=5;p.sweepFire=0;p.fireDuration=4+rank('pyre');p.afterburn=p.slagway=p.eventGate=p.vectorBallet=p.singularityWake=p.siegeThread=false;p.balletTime=0;p.nextBlast=1;p.insidePath=false;p.invBonus=.1*rank('stability');p.pierce+=rank('focus');p.rate*=1-.1*rank('frenzy');p.max+=25*rank('thermal')+(rank('aegis')?100:0);p.max*=1+.15*rank('resilience');p.armor+=rank('aegis')?3:0;p.regen+=rank('restoration');p.hp=p.max;p.magnet+=100*rank('insight');let reach=(1+.04*rank('horizon'))*(rank('autonomy')?1.5:1);p.pathRange*=reach;if(rank('autonomy')){for(const key of ['dashRange','sweepRange','nabRange','nabRadius','blastRadius'])p[key]*=1.5}if(rank('overclock')){p.damage*=1.5;p.nabDamage*=1.5;p.nabPerUnit*=1.5;p.slicePower*=1.5;p.pathDamage*=1.5}buildMachineArt();buildRadiantFrames()}

function drawOffer(excluded=new Set(),allowLegend=Math.random()<.08){let pool=eligibleUpgrades().filter(u=>!excluded.has(u.key)&&(!u.legendary||allowLegend));if(!pool.length)return null;let u=pool[Math.floor(Math.random()*pool.length)],tier=u.legendary?RARITIES[4]:u.hybrid?RARITIES[3]:rollRarity();return{...u,tier}}


function renderOffers(){const serial=++offerSerial;currentOfferButtons=[];$('cards').replaceChildren();currentOffers.forEach((u,i)=>{let slot=document.createElement('article'),b=document.createElement('button');slot.className='upgrade-slot';slot.style.setProperty('--deal',i);b.className='card';b.style.setProperty('--rarity',u.tier.color);const description=u.index!==undefined?rarityDescription(u.index,u.tier):extraDescription(u);const autoNote=p.autoSweep&&['Longer sweep','Broad sweep'].includes(u.name)?' Also increases the SWP auto damage budget.':'';b.innerHTML='<span class="rarity-label">'+u.tier.name.toUpperCase()+(u.hybrid?' / HYBRID':'')+'</span><span class="num">'+(i+1)+' / '+(u.index!==undefined?GAME.upgradeNicks[u.name]:u.nick)+'</span><h3>'+displayUpgradeName(u.name)+'</h3><p>'+description+autoNote+'</p>';b.onclick=()=>{if(state!=='upgrade'||serial!==offerSerial)return;offerSerial++;takeOffer(u);playWeaponSound('pickup');pickupNotice=u.tier.name.toUpperCase()+' · '+displayUpgradeName(u.name).toUpperCase();pickupNoticeUntil=elapsed+2;$('up').classList.add('hidden');state='play';mouse.down=false;if(!meta.settings.deferUpgrades&&(pendingUpgrades>0||xp>=need))levelUp()};slot.append(b);currentOfferButtons.push(b);let ban=document.createElement('button');ban.className='banish-card';ban.textContent='BANISH · '+p.banishes+' LEFT';ban.disabled=p.banishes<=0;ban.onclick=()=>banishOffer(i,serial);slot.append(ban);$('cards').append(slot)});$('reroll-cards').textContent='REROLL · '+p.rerolls+' LEFT';$('reroll-cards').disabled=p.rerolls<=0;$('reroll-cards').onclick=rerollOffers;$('draft-info').textContent=p.cardChoices+' choices · '+p.banishes+' banishes · '+runBans.size+' upgrades banished this run';}
function extraDescriptionBase(u){if(['autoSweep','swpAutoTempo','swpAutoPower','swpAutoLinks','autoDrone','drnAutoTempo','drnAutoPower','drnAutoLinks'].includes(u.id))return autoUpgradeDescription(u);if(u.id.startsWith('drn'))return droneDescription(u);let m=u.tier.power;if(u.id==='pathReach')return 'CLR length +'+Math.round(25*m)+'%.';if(u.id==='pathWidth')return 'CLR width +'+Math.round(25*m)+'%.';if(u.id==='pathTempo')return 'CLR cooldown −'+Math.round(15*m)+'% (minimum 2 seconds).';if(u.id==='fire')return p.sweepFire?'SWP fire +'+formatDps(16*m*combatScale())+' damage/second at current power, before bonuses.':'SWP leaves fire for '+p.fireDuration+' seconds, dealing '+formatDps((16+16*m)*combatScale())+' damage/second at current power, before bonuses.';if(u.id==='fireTime')return 'SWP fire duration +'+(1.5*m).toFixed(1)+' seconds (maximum active duration: 15 seconds).';return u.description+(u.once?' SINGLE ACQUISITION.':'')}

function rerollOffers(){if(state!=='upgrade'||p.rerolls<=0)return false;p.rerolls--;buildOffers();return true}
function banishOffer(i,serial=offerSerial){if(state!=='upgrade'||serial!==offerSerial||p.banishes<=0||!currentOffers[i])return false;p.banishes--;runBans.add(currentOffers[i].key);let u=drawOffer(new Set(currentOffers.map(u=>u.key)));if(u)currentOffers[i]=u;else currentOffers.splice(i,1);renderOffers();return true}
function pathTarget(){let q=mouseWorld(mouse.x,mouse.y),dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy),r=p.pathRange*overScale();if(d>r){q.x=p.x+dx/d*r;q.y=p.y+dy/d*r}return q}

function inPath(x,y){if(!pathField)return false;let f=pathField,x0=x-f.a.x,y0=y-f.a.y,along=x0*f.dx+y0*f.dy;return along>=0&&along<=f.len&&Math.abs(-x0*f.dy+y0*f.dx)<=f.width}
function applyPath(e){let f=pathField;if(!f||e.hp<=0||e.captured||e.emerge>0)return;let x=e.x-f.a.x,y=e.y-f.a.y,along=x*f.dx+y*f.dy,side=-x*f.dy+y*f.dx;if(along<0||along>Math.min(f.len,f.age/.45*f.len)||Math.abs(side)>f.width+e.r)return;if(e.pathHit!==f.id){e.pathHit=f.id;damageEnemy(e,f.damage,'clr',f.a.x,f.a.y);e.lastHit='path';e.hit=.12}if(e.type!==3){let sign=side===0?(e.id%2?1:-1):Math.sign(side),distance=sign*(f.width+e.r+6)-side;e.x-=f.dy*distance;e.y+=f.dx*distance;resolveRocks(e,e.r*.7)}}
function addFireBase(a,b,width,duration,damage){if(fireZones.length>=6)fireZones.shift();fireZones.push({a:{...a},b:{...b},width:Math.min(300,width),life:Math.min(15,duration),damage:damage*combatScale()*overScale(),source:damageSource==='drn'?'drn':damageSource==='clr'?'clr':'sweep'})}
function updateExpansionBase(dt){p.pathCd=Math.max(0,p.pathCd-liveCooldownDt(dt));p.balletTime=Math.max(0,p.balletTime-dt);if(pathField){pathField.life-=dt;pathField.age+=dt;if(pathField.life<=0)pathField=null}p.insidePath=inPath(p.x,p.y);if(strike&&!strike.fireCreated){strike.fireCreated=true;if(p.sweepFire>0)addFire(strike.a,strike.b,(strike.width||p.sweepWidth)*(p.afterburn?1.7:1),p.fireDuration,p.sweepFire*(p.afterburn?2:1))}for(let i=fireZones.length-1;i>=0;i--){fireZones[i].life-=dt;if(fireZones[i].life<=0)fireZones.splice(i,1)}fireTick+=dt;if(fireTick>=.2){const tick=Math.min(.25,fireTick);fireTick=0;for(const z of fireZones)hitSegment(z.a.x,z.a.y,z.b.x,z.b.y,z.width,z.damage*tick,z.source||'sweep')}if(pathField)for(const e of enemies)applyPath(e)}
function drawLane(a,b,width,fill,edge){let dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1,nx=-dy/len*width,ny=dx/len*width;polygon([[a.x+nx,a.y+ny],[b.x+nx,b.y+ny],[b.x-nx,b.y-ny],[a.x-nx,a.y-ny]],fill,edge);ctx.lineWidth=Math.max(1,.8/cameraZoom);ctx.stroke()}

function drawPathAim(){if(!pathAim)return;let a=screenPoint(p.x,p.y),q=pathTarget(),b=screenPoint(q.x,q.y);ctx.save();let dx=q.x-p.x,dy=q.y-p.y,len=Math.hypot(dx,dy)||1,nx=-dy/len*p.pathWidth*overScale(),ny=dx/len*p.pathWidth*overScale(),a1=screenPoint(p.x+nx,p.y+ny),b1=screenPoint(q.x+nx,q.y+ny),a2=screenPoint(p.x-nx,p.y-ny),b2=screenPoint(q.x-nx,q.y-ny);polygon([[a1.x,a1.y],[b1.x,b1.y],[b2.x,b2.y],[a2.x,a2.y]],'#70e4d318','#a6ebd7');line(a.x,a.y,b.x,b.y,'#b8ecdc',1);ctx.fillStyle='#caf5e4';ctx.font='11px NMB';ctx.textAlign='center';ctx.fillText('RELEASE Q · CLR',b.x,b.y+24);ctx.restore()}
function spireStyle(r){if(r.style&&r.styleSeed===r.seed)return r.style;let v=Math.floor(hash(r.seed*31,17)*5);r.styleSeed=r.seed;return r.style=GAME.spireTypes[v]}
function buildMachineArtBase(){if(machineFrames.length)return;fireStamp=document.createElement('canvas');fireStamp.width=40;fireStamp.height=56;let fg=fireStamp.getContext('2d'),glow=fg.createRadialGradient(20,39,0,20,39,20);glow.addColorStop(0,'#ff9c3388');glow.addColorStop(1,'#dd330000');fg.fillStyle=glow;fg.fillRect(0,0,40,56);fg.fillStyle='#e8572b';fg.beginPath();fg.moveTo(10,42);fg.lineTo(15,24);fg.lineTo(19,30);fg.lineTo(24,10);fg.lineTo(28,33);fg.lineTo(25,44);fg.closePath();fg.fill();fg.fillStyle='#ffcf78';fg.beginPath();fg.moveTo(17,43);fg.lineTo(21,28);fg.lineTo(24,43);fg.closePath();fg.fill();}
function drawMachine(){drawCompactPilot()}

function displayUpgradeName(name){return name.replace(/\bsweep\b/g,'SWP').replace(/\bslice\b/g,'SLC')}

function buildMachineArt(){buildPilotFrames()}
