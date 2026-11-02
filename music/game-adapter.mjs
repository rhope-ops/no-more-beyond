import {MusicEngine} from './engine.mjs';
import {MusicSession} from './session.mjs';

export async function createGameMusic({manifestURL,context=null,contextFactory,ownsContext,fetcher=(...args)=>globalThis.fetch(...args),onStatus=()=>{},onBossScoreRequested=()=>{},engineOptions={}}){
 const r=await fetcher(manifestURL,{credentials:'same-origin'});if(!r.ok)throw Error('Music manifest unavailable');
 const engine=new MusicEngine({context,contextFactory,ownsContext,fetcher,onStatus,...engineOptions});engine.configure(await r.json(),manifestURL,{publishedOnly:true});
 const session=new MusicSession(engine,{onHandoff:onBossScoreRequested});let lastWall=-Infinity,lastMode=null;
 return {engine,session,
  unlock:()=>engine.unlock(), // Synchronously call from the trusted New Game click.
  combatClockStarted:runId=>session.start(runId),
  update:({simulationSeconds,aggression=null,chrono=false,paused=false,cards=false,emerging=false,volume=.65,modifiers={}},wallSeconds)=>{engine.setMaster(volume);const mode=cards?'cards':paused?'pause':emerging?'emergence':chrono?'chrono':'running';if(mode===lastMode&&wallSeconds-lastWall<.1)return;lastWall=wallSeconds;lastMode=mode;session.update({simulationSeconds,aggression,modifiers,mode},wallSeconds)},
  developerPaused:active=>session.suspend('developer',active),visibilityChanged:hidden=>session.suspend('visibility',hidden),
  bossSpawnComplete:()=>session.spawnComplete(),runEnded:()=>session.end(),dispose:()=>engine.dispose()
 };
}
