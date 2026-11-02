import {targetsFor} from './config.mjs';

// Music policy consumes explicit game state; it never implements enemy aggression.
export class MusicSession{
 constructor(engine,{onHandoff=()=>{}}={}){this.engine=engine;this.onHandoff=onHandoff;this.input={mode:'running',aggression:0,simulationSeconds:0};this.accepted=0;this.candidate=0;this.since=0;this.overrides={};this.last='';this.pending=null;this.handedOff=false;this.suspensions=new Set();this.resumeWanted=false;this.solo=null;}
 async start(runId){this.engine.stop();this.runId=runId;this.handedOff=false;this.accepted=0;this.candidate=0;this.since=0;this.last='';this.pending=null;this.input={mode:'running',aggression:0,simulationSeconds:0};this.apply(true);const result=await this.engine.play();if(this.suspensions.size){this.resumeWanted=true;this.engine.pause()}return result}
 update(input,wallSeconds){
  if(this.handedOff)return;if(!Number.isFinite(wallSeconds))throw Error('Monotonic music timestamp required');
  if(input.aggression!==undefined&&input.aggression!==null&&(!Number.isFinite(input.aggression)||input.aggression<0||input.aggression>1))throw Error('Aggression must be normalized 0..1, or null');
  if(input.simulationSeconds!==undefined&&(!Number.isFinite(input.simulationSeconds)||input.simulationSeconds<0))throw Error('Invalid run time');
  const oldMode=this.input.mode;this.input={...this.input,...input};if(this.engine.variantContext)this.engine.variantContext.seconds=this.input.simulationSeconds||0;const t=this.engine.track.transition,value=this.input.aggression??0;
  if(Math.abs(value-this.accepted)<=t.deadband){this.candidate=value;this.since=wallSeconds}
  else{if(Math.abs(value-this.candidate)>t.deadband){this.candidate=value;this.since=wallSeconds}if(wallSeconds-this.since>=t.holdSeconds)this.accepted=value;}
  this.apply(oldMode!==this.input.mode);
 }
 apply(immediate=false){
  if(!this.engine.track||this.handedOff)return;const targets=targetsFor(this.engine.track,{...this.input,aggression:this.accepted},this.overrides);if(this.solo)for(const id of Object.keys(targets))if(id!==this.solo)targets[id]=0;const key=JSON.stringify(targets);if(key===this.last){this.pending=null;return;}
  const q=this.engine.track.transition.quantizeBeats*60/this.engine.track.bpm;
  if(immediate||!this.engine.playing||q===0){this.engine.setTargets(targets);this.last=key;this.pending=null;return;}
  const now=this.engine.context.currentTime;this.pending??={when:now+q-(this.engine.position%q),targets,key};this.pending.targets=targets;this.pending.key=key;
  if(now>=this.pending.when){this.engine.setTargets(this.pending.targets);this.last=this.pending.key;this.pending=null;}
 }
 setOverride(id,change){if(!this.engine.track.layers.some(l=>l.id===id))throw Error('Unknown layer');if(change.gainDb!==undefined&&(!Number.isFinite(change.gainDb)||change.gainDb<-60||change.gainDb>3))throw Error('Layer level must be -60..3 dB');if(change.enabled!==undefined&&typeof change.enabled!=='boolean')throw Error('Invalid enabled state');this.overrides[id]={...this.overrides[id],...change};this.apply(true)}
 setSolo(id){if(id!==null&&!this.engine.track.layers.some(l=>l.id===id))throw Error('Unknown layer');this.solo=id;this.apply(true)}
 clearOverrides(){this.overrides={};this.apply(true)}
 suspend(reason,active){const before=this.suspensions.size;if(active)this.suspensions.add(reason);else this.suspensions.delete(reason);if(!before&&this.suspensions.size){this.resumeWanted=this.engine.wantPlaying;this.engine.pause()}else if(before&&!this.suspensions.size&&this.resumeWanted&&!this.handedOff)return this.engine.play()}
 spawnComplete(){if(this.handedOff)return;this.handedOff=true;const track=this.engine.track,runId=this.runId;this.engine.fadeOut().then(()=>{if(this.handedOff&&this.runId===runId&&this.engine.track===track)this.engine.release?.()}).catch(()=>{if(this.engine.track===track)this.engine.stop()});this.onHandoff({type:'boss-score-requested',trackId:track.id,runId})}
 end(){this.handedOff=true;this.resumeWanted=false;if(this.engine.release)this.engine.release();else this.engine.stop()}
}
