/* Game music owner (replaces RingMusic and the 07 boss stinger, Nov 2 2026).
   Score list: data/music/index.json. inRunRotation = one random published track per run. bossRotation = one random boss
   score: it fades in at GAME.music.bossApproachAt (the DELEGATION: NULL alert) on its held approach section while the run
   track fades out, then moves into the fight on the next bar after Indivisible is fully emerged. With no boss score the
   run track simply keeps playing. menuTrack plays on the start screen, its sub-screens and the run-end screen, after the first click or key press.
   Engine, mix policy and loading: music/*.mjs. This file only reads game state and calls the adapter.
   Music never blocks gameplay: any load/decode failure logs one warning and the run continues silently. */
const MUSIC={index:'data/music/index.json',tick:.1};
let musicKills=0,musicBurst=0,musicIndexReady=null,musicApis=new Map(),musicRunId=0,musicRun=null,musicBoss=null,musicWaiting=null,musicBossDone=false,musicBossLive=false,musicClock=0,musicWarned=false,musicMenu=null,musicNext=null,musicAggression=0;

function musicWarn(message){if(musicWarned)return;musicWarned=true;console.warn('[music] '+message);}
function musicStatus(e){if(e?.type==='error')musicWarn(e.message||'error');}
function musicIndex(){return musicIndexReady??=fetch(MUSIC.index,{credentials:'same-origin'}).then(r=>{if(!r.ok)throw Error('music index unavailable');return r.json();});}
// One adapter per track, created on first use and reused across runs (sections are released when a run ends).
function musicApi(id){
 if(!musicApis.has(id))musicApis.set(id,NMBLoad.track('music-'+id,'LOADING MUSIC',Promise.all([musicIndex(),import('./music/game-adapter.mjs')]).then(([index,m])=>{
  const t=index.tracks.find(x=>x.id===id&&x.published);if(!t)throw Error('no published track '+id);
  return m.createGameMusic({manifestURL:new URL('data/music/'+t.published,location.href).href,contextFactory:()=>audioCtx,ownsContext:false,onStatus:musicStatus,onBossScoreRequested:e=>musicStartBoss(e?.runId),engineOptions:{decodeConcurrency:GAME.music.decodeConcurrency}});
 }).catch(e=>{musicWarn(e.message);return null;})));
 return musicApis.get(id);
}
function musicStop(){musicRun?.api.runEnded();musicBoss?.api.runEnded();musicRun=musicBoss=musicWaiting=null;}
// Music volume 0 = nothing is fetched or decoded (no hidden CPU cost).
function musicMuted(){return !((meta.settings.musicVolume??.8)>0);}
function musicVolume(){return Math.max(0,Math.min(1,meta.settings.musicVolume??.8));}
// Called once per new run (startAfterRing). The track starts when the combat clock starts (landing complete);
// the first section is decoded during the landing drop, so the decode does not land on the first seconds of combat.
// The run track is picked and its first section decoded while the menu is up (musicPrefetch), so NEW GAME starts it at once.
function musicPick(index){const pool=index.inRunRotation||[];return pool.length?pool[Math.floor(Math.random()*pool.length)]:null;}
function musicPrefetch(){if(musicNext)return;if(musicRun||musicBoss)musicStop(); // release the last run first: it can share this engine and would clear the prefetched section
 musicNext={id:null};musicIndex().then(index=>{const pick=musicPick(index);if(!pick||!musicNext){musicNext=null;return;}musicNext.id=pick;return musicApi(pick).then(api=>api&&api.engine.unlock().then(()=>api.engine.prefetch(0)));}).catch(e=>{if(musicNext)musicNext.id=null;musicWarn(e.message);});} // failure: no retry; musicRunStart loads as before
function musicRunStart(){const next=musicNext?.id;musicNext=null;musicStop();musicRunId++;musicBossDone=musicBossLive=false;musicKills=kills;musicBurst=0;musicAggression=0;if(musicMuted())return;const id=musicRunId;musicIndex().then(index=>{const pick=next||musicPick(index);if(!pick||id!==musicRunId)return;musicWaiting={id:pick,runId:id};return musicApi(pick).then(api=>{if(api&&id===musicRunId)return api.engine.unlock().then(()=>api.engine.prefetch(0));});}).catch(e=>musicWarn(e.message));}
function musicBossPool(index){return index.bossRotation?.length?index.bossRotation:index.bossScore?[index.bossScore]:[];}
// Boss score: holds its approach section (section 0 when the manifest sets loopFrom > 0) until Indivisible is fully emerged.
function musicStartBoss(runId){if(runId!==musicRunId||musicBoss||musicMuted())return;const id=musicRunId;musicIndex().then(index=>{const pool=musicBossPool(index);if(!pool.length)return null;return musicApi(pool[Math.floor(Math.random()*pool.length)]);}).then(api=>{if(!api||id!==musicRunId||musicBoss)return;
 api.engine.holdIndex=!musicBossLive&&(api.engine.track.loopFrom||0)>0?0:null;musicBoss={api};api.combatClockStarted(id)?.catch?.(e=>musicWarn(e.message));}).catch(e=>musicWarn(e.message));}
function musicBossDeadline(){return RESPONSE.bossDeadline||GAME.response.boss.deadline;} // encounter length T (fixed 180 s until the per-run T formula lands)
// Named modifier inputs (0..1). Each manifest layer maps any of these through its own curve; layers without a curve ignore them.
// Reads owner state only: RESPONSE (aggression, elite count, boss age), p, kills, liveOVR, designFinalBoss. Chrono and OVR stay separate.
function musicModifiers(){
 const M=GAME.music,R=RESPONSE,b=designFinalBoss,C=GAME.response.boss,clamp=v=>Math.max(0,Math.min(1,v||0)),live=R.eliteRun===p;
 return {health:clamp(p.hp/p.max),elites:live?clamp(R.elites/M.elitesFull):0,'elite-spawn':live?clamp(1-(time-R.eliteAt)/M.eliteSpawnHold):0,
  chrono:chronoActive()?1:0,ovr:liveOVR?.active?1:0,kills:clamp(musicBurst),
  'boss-approach':clamp((roundElapsed()-M.bossApproachAt)/Math.max(1,GAME.round.duration-M.bossApproachAt)),
  'boss-time':b&&musicBossLive?clamp(R.bossAge/musicBossDeadline()):0,
  'boss-health':b?clamp(1-b.hp/b.maxHp):0,'boss-vulnerable':b&&time<(b.designVulnerableUntil||0)?1:0,
  'boss-pressure':b&&R.average>=C.highIntelligence?clamp(R.bossAge/C.deadline):0,'boss-defeat':designFinalDefeated||state==='finale'?1:0};
}
function musicSnapshot(){
 const R=GAME.response,top=R?.thresholds?.at(-1)||1,score=typeof RESPONSE==='object'?RESPONSE.score:0;
 return {simulationSeconds:Math.max(0,roundElapsed()),aggression:Math.max(0,Math.min(1,(score||0)/top)),chrono:chronoActive()||!!liveOVR?.active,modifiers:musicModifiers(),
  paused:state==='pause',cards:state==='upgrade',emerging:!!(designFinalBoss&&designFinalBoss.emerge>0),volume:musicVolume()};
}
// Per frame from the flourish update; policy work is throttled here and inside the adapter.
function musicUpdate(dt){
 musicClock+=dt;if(musicClock<MUSIC.tick)return;const span=musicClock;musicClock=0;
 // Kill burst: kills/s since the last tick, decaying envelope (fast rise, GAME.music.killBurstDecay fall).
 musicBurst=Math.max(musicBurst*Math.exp(-span/GAME.music.killBurstDecay),Math.max(0,kills-musicKills)/span/GAME.music.killBurstFull);musicKills=kills;
 if(state==='menu'||state==='end'||!p){if(musicRun||musicBoss)musicStop();return;}
 if(musicMuted()){if(musicRun||musicBoss)musicStop();return;}
 if(musicWaiting&&state==='play'){ // from the first frame of the run (the Administrator, Nov 4); not after the landing
 const w=musicWaiting;musicWaiting=null;musicApi(w.id).then(api=>{if(!api||w.runId!==musicRunId)return;musicRun={api,id:w.id};api.combatClockStarted(w.runId)?.catch?.(e=>musicWarn(e.message));});}
 // Approach (DELEGATION: NULL): the run track fades out and the boss score fades in on its held approach section.
 if(!musicBossDone&&roundElapsed()>=GAME.music.bossApproachAt){musicBossDone=true;const id=musicRunId;musicIndex().then(index=>{if(id!==musicRunId||!musicBossPool(index).length)return; // no boss score: keep the run track
  if(musicRun)musicRun.api.bossSpawnComplete();else musicStartBoss(id);}).catch(e=>musicWarn(e.message));}
 if(!musicBossLive&&designFinalBoss&&designFinalBoss.emerge<=0){musicBossLive=true;musicBoss?.api.engine.releaseHold();}
 // Intensity: gameplay aggression falls with a 1.2 s time constant whenever kills pause (GAME.response.fall), which made the
 // score drop a level after ~3 s without kills. Music follows rises at once and releases slowly (GAME.music.aggressionRelease).
 const s=musicSnapshot(),now=performance.now()/1000;musicAggression=Math.max(s.aggression,musicAggression-span/GAME.music.aggressionRelease);s.aggression=musicAggression;
 if(musicRun){try{musicRun.api.update(s,now);}catch(e){musicWarn(e.message);}}
 if(musicBoss){try{musicBoss.api.update({...s,emerging:!musicBossLive},now);}catch(e){musicWarn(e.message);}}
}
function musicDeveloperPaused(active){for(const m of [musicRun,musicBoss])m?.api.developerPaused(active);}
// Start screen theme (also on the run-end screen). Browsers only allow sound after a click or key press, so the first one on the menu creates the audio
// context (the same one New Game uses). Leaving the menu fades the theme out.
const musicMenuScreen=()=>state==='menu'||state==='end'; // start screen, its sub-screens (they keep state 'menu') and the run-end screen
function musicMenuTick(){
 if(musicMenuScreen()&&audioCtx&&!musicMuted()){
  // the theme is fetched and decoded first; the run track's prefetch waits for it, so the two never share decode slots
  if(musicMenu?.api)musicPrefetch();
  if(!musicMenu){musicMenu={api:null};musicIndex().then(index=>index.menuTrack?musicApi(index.menuTrack):null).then(api=>{if(!api||musicMenu?.api!==null||!musicMenuScreen()){if(!api)musicMenu=null;return;}musicMenu.api=api;api.combatClockStarted('menu')?.catch?.(e=>musicWarn(e.message));}).catch(e=>{musicMenu=null;musicWarn(e.message);});}
  else if(musicMenu.api)try{musicMenu.api.update({simulationSeconds:0,aggression:0,volume:musicVolume()},performance.now()/1000);}catch(e){musicWarn(e.message);}
 }else if(musicMenu){const api=musicMenu.api;musicMenu=null;if(api){api.session.handedOff=true;api.engine.fadeOut(GAME.music.menuFadeSeconds).then(()=>api.engine.release()).catch(()=>api.engine.release());}}
}
if(typeof document!=='undefined'){
 document.addEventListener('visibilitychange',()=>{for(const m of [musicRun,musicBoss,musicMenu])m?.api?.visibilityChanged(document.hidden);});
 const wake=()=>{if(musicMenuScreen()&&!audioCtx&&!musicMuted()){try{audioCtx=new (window.AudioContext||window.webkitAudioContext)();audioCtx.resume();}catch{}musicMenuTick();}}; // start now, not on the next 250 ms tick
 addEventListener('pointerdown',wake,true);addEventListener('keydown',wake,true);setInterval(musicMenuTick,250);
 // warm the index and the engine modules before the first click, so the theme only waits on its own audio
 setTimeout(()=>{if(!musicMuted()){musicIndex().catch(()=>{});import('./music/game-adapter.mjs').catch(()=>{});}},0);
}
