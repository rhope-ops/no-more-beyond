import {MusicEngine} from './engine.mjs';
import {MusicSession} from './session.mjs';

export async function createGameMusic({manifestURL,context=null,fetcher=fetch,onStatus=()=>{},onBossScoreRequested=()=>{}}){
 const r=await fetcher(manifestURL,{credentials:'same-origin'});if(!r.ok)throw Error('Music manifest unavailable');
 const engine=new MusicEngine({context,fetcher,onStatus});engine.configure(await r.json(),manifestURL,{publishedOnly:true});
 const session=new MusicSession(engine,{onHandoff:onBossScoreRequested});
 return {engine,session,
  unlock:()=>engine.unlock(), // Synchronously call from the trusted New Game click.
  combatClockStarted:runId=>session.start(runId),
  update:({simulationSeconds,aggression=null,chrono=false,paused=false,cards=false,emerging=false,volume=.65},wallSeconds)=>{engine.setMaster(volume);session.update({simulationSeconds,aggression,mode:cards?'cards':paused?'pause':emerging?'emergence':chrono?'chrono':'running'},wallSeconds)},
  developerPaused:active=>session.suspend('developer',active),visibilityChanged:hidden=>session.suspend('visibility',hidden),
  bossSpawnComplete:()=>session.spawnComplete(),runEnded:()=>session.end(),dispose:()=>engine.dispose()
 };
}
