/* v28 / Siege. Bounded boss simulation, earned progression and run controls. */
function openRunSettings(){
 // Steps run in the order the former wrapper layers ran.
 openRunSettingsBase();
 openRunSettingsAfterAdaptiveSwarm();
}

const SIEGE=GAME.shared.limits; // Live alias: engine budgets have one tunable owner.
const siegeBosses=[],siegeBreachBands=new Float64Array(8),siegeNamTargets=[];
const siegeLootNear=new Array(4096),siegeLootNearKeys=new Int32Array(4096);
let levelQueueActive=false,bindingUpgrade=false,settingsReturn='menu',siegeBossIndex=0;
let siegeXpIssued=0,siegeKillsAt=0,siegeKillRate=2,siegePressureClock=0,siegeBreachClock=0,siegeBossKills=0,siegeBreachBirths=0;
const siegeLevelCurve=[[0,1],[60,4],[180,10],[360,19],[540,29],[720,39],[900,50]];
function upgradeKeyLabel(){return (meta.settings.upgradeKey||'KeyC').replace(/^Key/,'').replace(/^Digit/,'');}
function captureUpgradeBinding(e){
 if(!bindingUpgrade)return false;e.preventDefault();if(e.repeat)return true;
 if(e.code==='Escape'){bindingUpgrade=false;$('setting-upgrade-key').textContent=upgradeKeyLabel();return true;}
 if(!/^(Key[A-Z]|F[12456789]|F1[012])$/.test(e.code)||['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyR'].includes(e.code)){$('setting-upgrade-key').textContent='CHOOSE AN UNUSED LETTER';return true;}
 meta.settings.upgradeKey=e.code;bindingUpgrade=false;saveMeta();$('setting-upgrade-key').textContent=upgradeKeyLabel();updateBank();updateSiegeControlCopy();return true;
}
function updateSiegeControlCopy(){
 const k=upgradeKeyLabel();$('foot').children[0]&&($('foot').children[0].textContent='WASD MOVE · LMB BMR · RMB POINT SWP · SPACE SLC · Q NAM · DOUBLE LMB + HOLD CLR · R DRN · '+k+' UPGRADES · TAB DAMAGE · ` DEV PAUSE · ESC SETTINGS');
 $('upgrade-bank').setAttribute('aria-label','Press '+k+' to choose all '+pendingUpgrades+' banked upgrades');
}
function openRunSettingsBase(){settingsReturn=['play','pause'].includes(state)?'pause':'menu';if(settingsReturn==='pause'){state='settings';cancelAim();mouse.down=false;$('paused').classList.add('hidden');}openScreen('settings-screen');$('setting-upgrade-key').textContent=upgradeKeyLabel();$('setting-sound').checked=meta.settings.sound;$('setting-shake').checked=meta.settings.shake;$('setting-flourishes').checked=meta.settings.flourishes;}
function closeRunSettings(){bindingUpgrade=false;$('settings-screen').classList.add('hidden');if(settingsReturn==='pause'){state='pause';$('paused').classList.remove('hidden');}else goHome();sceneDirty=true;}







function updateSiegeProgress(dt){
 // Kill-rate telemetry is used only for breach pressure, never for XP rewards.
 siegePressureClock+=dt;if(siegePressureClock>=.5){const rate=(kills-siegeKillsAt)/siegePressureClock;siegeKillRate+=(rate-siegeKillRate)*(1-Math.exp(-siegePressureClock/2));siegeKillsAt=kills;siegePressureClock=0;}
}
function siegeEnemyXP(e){
 const reward=GAME.progression.killReward,t=Math.min(1,roundElapsed()/GAME.round.duration),weight=e.bossKind>=0?12:e.elite?1.8:e.type===2?1.25:1;
 const result=(reward.base+(reward.atEnd-reward.base)*t)*weight*responseReward()*(p.xpBonus||1)*(ringRank('assim4')&&Math.hypot((e.nabOriginX??e.x)-p.x,(e.nabOriginY??e.y)-p.y)>350?1.3:1);
 siegeXpIssued+=result;return result;
}



function criticalSiege(key){const c=(p[key+'Crit']??.05)+(ringRank('reson1')?(p.resonance||0)*.002:0),power=(p[key+'CritDamage']??2)+Math.max(0,c-1)*SIEGE.critOverflow;return Math.random()<Math.min(1,c)?power:1;}
function erodeCommandField(e,amount,key){
 const sanctum=e.ringSanctumSource,nullifier=e.ringNullSource?.nullWeapon===key?e.ringNullSource:null;let changed=false;
 for(let i=0;i<2;i++){const a=i?nullifier:sanctum;if(!a||i&&a===sanctum)continue;a.fieldLastHit=time;if(time<(a.fieldBrokenUntil??-1)||a.fieldHP<=0)continue;a.fieldHP=Math.max(0,(a.fieldHP??a.fieldMax??100)-amount*(i?1:.35));if(a.fieldHP===0){a.fieldBrokenUntil=time+5;a.fieldHP=0;auraEpoch++;changed=true;}}
 if(changed){e.auraEpoch=-1;auraAt(e);}
}



function ringExitPoint(ax,ay,bx,by){const dx=bx-ax,dy=by-ay,a=dx*dx+dy*dy,r=RING.radius;if(a<1e-8)return{x:ax,y:ay};const b=ax*dx+ay*dy,c=ax*ax+ay*ay-r*r,disc=b*b-a*c;if(disc<0)return{x:bx,y:by};const t=Math.min(1,Math.max(0,(-b+Math.sqrt(disc))/a));return{x:ax+dx*t,y:ay+dy*t};}


// Same pursuit, emitter, knockback and separation rules as the small-swarm path.
// Constants and spatial buckets are local to this loop; distant AI remains staggered.


// Damage and disappearance are immediate. Loot and pool cleanup are amortized after
// extreme mass kills, preserving every crystal and settling all statistics at run end.
function settleSiegeDeaths(budget){
 const list=enemies,pool=enemyPool,gem=addGem,award=enemyXP,release=recycle;
 for(let i=list.length-1;i>=0&&budget>0;i--){const e=list[i];if(e.hp>0)continue;budget--;kills++;if(typeof nvnDrop==='function')nvnDrop(e);
  if(e.giant)giantCount=Math.max(0,giantCount-1);if(e.emerge>0&&e.hive)e.hive.crawlers=Math.max(0,e.hive.crawlers-1);
  if(fxBudget>0)burst(e.x,e.y,e.type===2?'#cc9e79':'#93ac95',2);
  gem(e.lastHit==='nab'?(e.nabOriginX??e.x):e.x,e.lastHit==='nab'?(e.nabOriginY??e.y):e.y,award(e));
  const kind=e.bossKind,type=e.type;release(list,i,pool);
  if(kind>=0){watcherDefeated=true;pickupNotice=GAME.bosses[kind].nick.toUpperCase()+' / SILENCED';pickupNoticeUntil=elapsed+2;}
  else if(type===3){watcherDefeated=true;pickupNotice='THE WATCHER IS SILENT · KEEP ACCUMULATING';pickupNoticeUntil=elapsed+3;}
 }
}

function initSiegeUI(){
 $('pause-settings').onclick=openRunSettings;$('open-settings').onclick=openRunSettings;$('settings-back').onclick=closeRunSettings;$('setting-upgrade-key').onclick=()=>{bindingUpgrade=true;$('setting-upgrade-key').textContent='PRESS A KEY / ESC CANCEL';};$('reset-skills').onclick=resetSiegeSkills;$('retire').onclick=()=>{if(state!=='pause')return;$('paused').classList.add('hidden');finish(false);const last=meta.runs.at(-1);if(last){last.retired=true;saveMeta();}$('endtag').textContent='SIGNAL RECALLED';};updateSiegeControlCopy();
 $('pause').onclick=togglePause;$('resume').onclick=togglePause;
}
function installSiege(){

 

 $('start').onclick=start;$('again').onclick=start;

 // Existing boss objects are references into the enemy pool; release before re-use.

 
 addNabGem=addGem;

 

 
 enemyXP=siegeEnemyXP;

 
 RING_CARDS.push({key:'convergence',id:'convergence',name:'Convergence',nick:'ALL / CONVERGENCE',family:'overflow',description:'All weapons gain 8–25.6% damage by rarity. Available after mastering an adaptation. Repeatable.'});

 

 

 

 

 

 installSiegeArt();
}

/* start() steps from this module (formerly a wrapper layer); called in order by start(). */
function startBeforeSiege(){if(!siegeArtReady){$('start').disabled=true;$('start').innerHTML='PREPARING FIELD<small>Loading surface and optical geometry</small>';return false;}return true;}
function startAfterSiege(){if(state!=='play')return;siegeBosses.length=0;siegeBossIndex=siegeBossKills=siegeBreachBirths=0;siegeXpIssued=siegePressureClock=siegeBreachClock=0;siegeKillRate=2;siegeKillsAt=0;levelQueueActive=false;p.firing=p.running=false;p.gaitPhase=0;p.moveX=p.moveY=0;p.masteredFamily=false;p.globalConvergence=1;normalizeSiegeBuild(p);ringTerrain?.forEach((r,i)=>{if(!r.opening&&!r.ringRidge&&!r.spawnRole&&i%6===4)r.spawnRole='elite';});updateSiegeControlCopy();}

/* initPressureUI() steps from this module (formerly a wrapper layer); called in order by initPressureUI(). */
function initPressureUIAfterSiege(){initSiegeUI();}

/* updatePressure() steps from this module (formerly a wrapper layer); called in order by updatePressure(). */
function updatePressureAfterSiege(dt){if(state==='play'&&drop<=0){updateSiegeProgress(dt);for(const a of auraSources){if(time>=(a.fieldBrokenUntil??-1)&&time-a.fieldLastHit>4)a.fieldHP=Math.min(a.fieldMax,a.fieldHP+dt*a.fieldMax*.08);}}}

/* recycle() steps from this module (formerly a wrapper layer); called in order by recycle(). */
function recycleBeforeSiege(list,i,pool){const e=list[i];if(list===enemies&&e.bossKind>=0){if(e.hp<=0)siegeBossKills++;const j=siegeBosses.indexOf(e);if(j>=0)siegeBosses.splice(j,1);e.bossKind=-1;}}
function recycleBeforeSiegeGems(list,i,pool){if(list===gems)list[i].siegeGemAlive=false;}

/* resetRelicLoot() steps from this module (formerly a wrapper layer); called in order by resetRelicLoot(). */
function resetRelicLootAfterSiege(){siegeLootNear.fill(null);siegeLootNearKeys.fill(0);}

/* addRingShadow() steps from this module (formerly a wrapper layer); called in order by addRingShadow(). */



/* makeEnemy() step from this module: decorate the enemy just created. Called by makeEnemy() in index.html. */
function makeEnemySiegeStep(e,boss,source){e.bossKind=-1;e.nabNext=null;e.breach=false;e.siegeLabel='';if(!e.auraMask){e.fieldHP=e.fieldMax=0;e.fieldBrokenUntil=-1;}if(source?.spawnRole==='elite'&&!e.elite){e.elite=true;e.hp*=4;e.maxHp=e.hp;e.r*=GAME.elites.scale;if(!e.ringTracked){e.ringTracked=true;ringEliteCasters.push(e);}if(auraSources.length<RING.auraLimit&&Math.random()<.25)assignAura(e);}return;}
