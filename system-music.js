/* Game music owner (replaces RingMusic and the 07 boss stinger, Nov 2 2026).
   Score list: data/music/index.json. inRunRotation = one random published track per run; bossScore = Indivisible.
   Engine, mix policy and loading: music/*.mjs (GPT, PR #10). This file only reads game state and calls the adapter.
   Music never blocks gameplay: any load/decode failure logs one warning and the run continues silently. */
const MUSIC={index:'data/music/index.json',tick:.1};
let musicIndexReady=null,musicApis=new Map(),musicRunId=0,musicRun=null,musicBoss=null,musicWaiting=null,musicBossDone=false,musicClock=0,musicWarned=false;

function musicWarn(message){if(musicWarned)return;musicWarned=true;console.warn('[music] '+message);}
function musicStatus(e){if(e?.type==='error')musicWarn(e.message||'error');}
function musicIndex(){return musicIndexReady??=fetch(MUSIC.index,{credentials:'same-origin'}).then(r=>{if(!r.ok)throw Error('music index unavailable');return r.json();});}
// One adapter per track, created on first use and reused across runs (sections are released when a run ends).
function musicApi(id){
 if(!musicApis.has(id))musicApis.set(id,Promise.all([musicIndex(),import('./music/game-adapter.mjs')]).then(([index,m])=>{
  const t=index.tracks.find(x=>x.id===id&&x.published);if(!t)throw Error('no published track '+id);
  return m.createGameMusic({manifestURL:new URL('data/music/'+t.published,location.href).href,contextFactory:()=>audioCtx,ownsContext:false,onStatus:musicStatus,onBossScoreRequested:e=>musicStartBoss(e?.runId)});
 }).catch(e=>{musicWarn(e.message);return null;}));
 return musicApis.get(id);
}
function musicStop(){musicRun?.api.runEnded();musicBoss?.api.runEnded();musicRun=musicBoss=musicWaiting=null;}
// Called once per new run (startAfterRing). The track starts when the combat clock starts (landing complete).
// Music volume 0 = nothing is fetched or decoded (no hidden CPU cost).
function musicMuted(){return !((meta.settings.musicVolume??.8)>0);}
// The first section is decoded during the landing drop, so the decode does not land on the first seconds of combat.
function musicRunStart(){musicStop();musicRunId++;musicBossDone=false;if(musicMuted())return;const id=musicRunId;musicIndex().then(index=>{const pool=index.inRunRotation||[];if(!pool.length||id!==musicRunId)return;const pick=pool[Math.floor(Math.random()*pool.length)];musicWaiting={id:pick,runId:id};return musicApi(pick).then(api=>{if(api&&id===musicRunId)return api.engine.unlock().then(()=>api.engine.loadSection(0));});}).catch(e=>musicWarn(e.message));}
function musicStartBoss(runId){if(runId!==musicRunId||musicBoss||musicMuted())return;const id=musicRunId;musicIndex().then(index=>musicApi(index.bossScore)).then(api=>{if(!api||id!==musicRunId)return;musicBoss={api};api.combatClockStarted(id)?.catch?.(e=>musicWarn(e.message));}).catch(e=>musicWarn(e.message));}
function musicSnapshot(){
 const R=GAME.response,top=R?.thresholds?.at(-1)||1,score=typeof RESPONSE==='object'?RESPONSE.score:0;
 return {simulationSeconds:Math.max(0,roundElapsed()),aggression:Math.max(0,Math.min(1,(score||0)/top)),chrono:chronoActive()||!!liveOVR?.active,
  paused:state==='pause',cards:state==='upgrade',emerging:!!(designFinalBoss&&designFinalBoss.emerge>0),volume:Math.max(0,Math.min(1,meta.settings.musicVolume??.8))};
}
// Per frame from the flourish update; policy work is throttled here and inside the adapter.
function musicUpdate(dt){
 musicClock+=dt;if(musicClock<MUSIC.tick)return;musicClock=0;
 if(state==='menu'||state==='end'||!p){if(musicRun||musicBoss)musicStop();return;}
 if(musicMuted()){if(musicRun||musicBoss)musicStop();return;}
 if(musicWaiting&&state==='play'&&drop<=0){const w=musicWaiting;musicWaiting=null;musicApi(w.id).then(api=>{if(!api||w.runId!==musicRunId)return;musicRun={api,id:w.id};api.combatClockStarted(w.runId)?.catch?.(e=>musicWarn(e.message));});}
 const s=musicSnapshot(),now=performance.now()/1000;
 if(musicRun){try{musicRun.api.update(s,now);}catch(e){musicWarn(e.message);}if(!musicBossDone&&designFinalBoss&&designFinalBoss.emerge<=0){musicBossDone=true;musicRun.api.bossSpawnComplete();}}
 else if(!musicBossDone&&designFinalBoss&&designFinalBoss.emerge<=0){musicBossDone=true;musicStartBoss(musicRunId);} // no run track loaded: still start the boss score
 if(musicBoss){try{musicBoss.api.update({...s,emerging:false},now);}catch(e){musicWarn(e.message);}}
}
function musicDeveloperPaused(active){for(const m of [musicRun,musicBoss])m?.api.developerPaused(active);}
if(typeof document!=='undefined')document.addEventListener('visibilitychange',()=>{for(const m of [musicRun,musicBoss])m?.api.visibilityChanged(document.hidden);});
