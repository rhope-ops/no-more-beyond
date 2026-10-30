/* Pressure: bounded range, earned progression, directional armor, fixed telemetry. */
function openBank(){
 // Steps run in the order the former wrapper layers ran.
 openBankBeforeDesign();
 openBankBase();
}

function updatePressure(dt){
 // Steps run in the order the former wrapper layers ran.
 updatePressureBeforeAstral(dt);
 updatePressureBeforeDesign(dt);
 updatePressureBase(dt);
 updatePressureAfterRing(dt);
 updatePressureAfterRelic(dt);
 updatePressureAfterSiege(dt);
 updatePressureAfterConvergence(dt);
 updatePressureAfterMemory(dt);
}

function initPressureUI(){
 // Steps run in the order the former wrapper layers ran.
 initPressureUIBase();
 initPressureUIAfterRing();
 initPressureUIAfterRelic();
 initPressureUIAfterSiege();
 initPressureUIAfterConvergence();
 initPressureUIAfterMemory();
 initPressureUIAfterAdaptiveSwarm();
 initPressureUIAfterDesign();
 initPressureUIAfterAstral();
}

const ledgerNames=['BLK','SWP','SLC','NAM','DRN','CLR','DISCHARGE'],weaponTotals=new Float64Array(7),shieldEnemies=[];
let damageSource='block',pendingUpgrades=0,ledgerVisible=false,ledgerClock=0,pressureCamera=1,pressureStage=0;
const LEVEL_CURVE=[[0,1,2],[60,6,12],[180,13,35],[360,22,70],[540,31,100],[720,40,160],[900,50,200]];
const RANGE_CAPS={nabRange:420,nabRadius:180,sweepRange:700,sweepWidth:42,dashRange:480,dashWidth:18,blastRadius:135,pathRange:620,drnRange:350};
const DAMAGE_INDEX={block:0,sweep:1,slice:2,nab:3,drn:4,clr:5,path:5,fire:1,cataclysm:6};
function weaponIndex(k){return DAMAGE_INDEX[k]??0;}

function levelCost(l){return Math.round(24+8*(l-1)+1.8*Math.pow(Math.max(0,l-1),1.5));}
function xpDropScale(t=roundElapsed()){const a=progressionAt(t);return levelCost(a.level)*a.rate/(a.kills*1.3);}
function boundArsenal(){for(const key in RANGE_CAPS)p[key]=Math.min(p[key],RANGE_CAPS[key]);p.count=Math.min(32,p.count);p.pierce=Math.min(12,p.pierce);p.armor=Math.min(10,p.armor);p.regen=Math.min(5,p.regen);p.drnCount=Math.min(8,p.drnCount);}



function bankLevels(){let n=0;while(xp>=need&&Number.isFinite(need)&&n++<100){xp-=need;level++;pendingUpgrades++;need=levelCost(level)*(p.learning||1);}updateBank();}
function updateBank(){const b=$('upgrade-bank');b.textContent=upgradeKeyLabel()+' · '+pendingUpgrades+' UPGRADE'+(pendingUpgrades===1?'':'S')+' READY';b.classList[pendingUpgrades>0&&state==='play'?'remove':'add']('hidden');}
function openBankBase(){if(state!=='play'||developerPaused||drop>0)return;bankLevels();if(!pendingUpgrades)return;levelQueueActive=true;pendingUpgrades--;state='upgrade';cancelAim();mouse.down=false;currentOffers=[];buildOffers();$('up').classList.remove('hidden');updateBank();tone(650,.35,.07);}
function toggleLedger(){if(!p||state==='menu')return;ledgerVisible=!ledgerVisible;$('weapon-ledger').classList[ledgerVisible?'remove':'add']('hidden');renderLedger();}
function renderLedger(){const seconds=Math.max(1,roundElapsed()),order=[0,1,2,3,4,5,6].sort((a,b)=>weaponTotals[b]-weaponTotals[a]);$('weapon-ledger-rows').innerHTML=order.filter(i=>i<6||weaponTotals[i]>0).map((i,n)=>'<div class="weapon-row"><b>'+String(n+1).padStart(2,'0')+' '+ledgerNames[i]+'</b><span>'+formatDps(weaponTotals[i]/seconds)+'<small>AVG DPS</small></span><span>'+formatDps(weaponTotals[i])+'<small>TOTAL DAMAGE</small></span></div>').join('');}
function initPressureUIBase(){$('setting-defer').checked=!!meta.settings.deferUpgrades;$('setting-defer').onchange=e=>{meta.settings.deferUpgrades=e.target.checked;saveMeta();};$('upgrade-bank').onclick=openBank;}
function updatePressureBase(dt){if(drop>0)return;for(let i=shieldEnemies.length-1;i>=0;i--){const e=shieldEnemies[i];if(e.hp<=0||!e.reflector){shieldEnemies.splice(i,1);continue;}const target=Math.atan2(p.y-e.y,p.x-e.x),delta=Math.atan2(Math.sin(target-e.shieldAngle),Math.cos(target-e.shieldAngle));e.shieldAngle+=Math.max(-dt*.55,Math.min(dt*.55,delta));e.shieldFlash=Math.max(0,(e.shieldFlash||0)-dt);}ledgerClock+=dt/timeScale();if(ledgerClock>=.25){ledgerClock=0;if(ledgerVisible)renderLedger();updateBank();}if(xp>=need)levelUp();}

function installPressure(){
 $('start').onclick=start;$('again').onclick=start;
 
 
 
 beginUpgrade=openBank;levelUp=function(){bankLevels();if(!meta.settings.deferUpgrades)openBank();};
 
 const rarity=rollRarity;rollRarity=function(){const tier=rarity(),i=RARITIES.indexOf(tier),cap=level<12?2:level<25?3:level<38?4:5;return RARITIES[Math.min(i,cap)];};
 
 for(const i of [0,1,4,5,7,8])UPGRADE_STATS[i][1]*=.5;
 weaponReach=()=>1;clrScale=()=>1;
 const desc=rarityDescription;rarityDescription=function(i,t){const key=UPGRADE_STATS[i][0];return desc(i,t)+(RANGE_CAPS[key]?' Maximum '+RANGE_CAPS[key]+' units.':'');};
 for(const [id,key] of [['drnRange','drnRange'],['pathReach','pathRange']]){const card=EXTRA_UPGRADES.find(u=>u.id===id);const prior=card.requires;card.requires=()=>p[key]<RANGE_CAPS[key]&&(!prior||prior());}
 const ds=EXTRA_UPGRADES.find(u=>u.id==='drnWidth');ds.nick='DRN Divergence';ds.description='Hunter beam widens by 1° on each side per card; starts at barrel width. Maximum 12° per side. Wall thickness +1.';ds.requires=()=>p.drnSpread<12;ds.apply=()=>{p.drnSpread=Math.min(12,p.drnSpread+1);p.drnWidth=Math.min(17,p.drnWidth+1);};
 WEAPON_INFO.SWP[2]='Autocasts a finite-damage 420-unit sweep. Width and power upgrades improve penetration. Maximum 700-unit length.';WEAPON_INFO.SLC[2]='Slice up to 300 units through a narrow path; an 85-radius arrival blast clears breathing room.';WEAPON_INFO.NAM[2]='Autocast a short-range gravitic core: 260 throw range, 110 capture radius. Shield elites are immune. Captured mass strengthens the blast with diminishing returns.';WEAPON_INFO.DRN[2]='Autocast sniper shots hunt ranged enemies. Orbiting drones form a continuous laser wall around you.';WEAPON_INFO.CLR[2]='Double-click and hold to charge a 40° rupture, up to 360 units. Early release trades range and damage for speed.';
 
 
 // Disjoint pieces of one orbit wall. Drone count strengthens the wall without multiplying collisions.
 setDroneRays=function(){const count=Math.min(8,p.drnCount||1),r=wallRadius();for(let n=0;n<count;n++){const a=droneAngle+n*Math.PI*2/count,k=n*8;droneRays[k]=p.x+Math.cos(a)*r;droneRays[k+1]=p.y+Math.sin(a)*r;droneRays[k+2]=p.x+Math.cos(a+Math.PI*2/count)*r;droneRays[k+3]=p.y+Math.sin(a+Math.PI*2/count)*r;}};
 
 
 installPressureArt();
}
function wallRadius(){return Math.min(210,p.drnRange*.62)*Math.min(1,droneAge/.4);}
function installPressureArt(){
 
 
 
 
 
 
}
// Preview-only controls; never available on the hosted game.

/* start() steps from this module (formerly a wrapper layer); called in order by start(). */
function startAfterPressure(){pendingUpgrades=0;weaponTotals.fill(0);shieldEnemies.length=0;damageSource='block';ledgerVisible=false;ledgerClock=0;pressureCamera=1;pressureStage=0;need=levelCost(1)*(p.learning||1);p.drnSpread=0;boundArsenal();$('weapon-ledger').classList.add('hidden');updateBank();}

/* makeEnemy() step from this module: decorate the enemy just created. Called by makeEnemy() in index.html. */
function makeEnemyAfterPressure(e,boss,source){e.reflector=false;e.shieldFlash=0;if(!boss&&!e.giant&&roundElapsed()>=60&&kills>=120&&shieldEnemies.length<64&&Math.random()<.025){e.reflector=true;e.elite=true;e.hp*=3;e.maxHp=e.hp;e.r=Math.max(13,e.r);e.speed*=.7;e.shieldAngle=Math.atan2(p.y-e.y,p.x-e.x);shieldEnemies.push(e);}}
