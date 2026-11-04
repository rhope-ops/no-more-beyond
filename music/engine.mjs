import {validateTrack,sectionAt,chooseTake} from './config.mjs';
import {sha256} from './digest.mjs';

// A bounded section cache and one audio clock for every independently mixed stem.
export class MusicEngine{
 constructor({context=null,contextFactory=()=>new AudioContext({sampleRate:44100}),ownsContext=null,fetcher=(...args)=>globalThis.fetch(...args),onStatus=()=>{},verifyHashes=true,decodeConcurrency=1,seed=(Math.random()*4294967296)>>>0,setTimer=(...args)=>globalThis.setInterval(...args),clearTimer=(...args)=>globalThis.clearInterval(...args)}={}){
  Object.assign(this,{context,contextFactory,fetcher,onStatus,verifyHashes,setTimer,clearTimer,decodeConcurrency:Math.max(1,decodeConcurrency|0),seed});this.variantContext={seconds:0};this.forceTakes={};this.holdIndex=null;this.loadCount=0;this.lastTake=new Map();this.takes=new Map();this.fetcher=(...args)=>fetcher(...args);this.ownsContext=ownsContext??!context;this.cache=new Map();this.pending=new Map();this.groups=[];this.nodes={};this.targets={};this.needed=new Set();this.epoch=0;this.offset=0;this.startedAt=0;this.playing=false;this.wantPlaying=false;this.masterLevel=.75;this.loop=true;this.track=null;this.work=[];this.inflight=0;this.retryAfter=new Map();
 }
 configure(track,manifestURL,{publishedOnly=true}={}){
  validateTrack(track,{publishedOnly});this.stop();this.abort?.abort();this.abort=new AbortController();this.cache.clear();this.pending.clear();this.needed.clear();this.retryAfter.clear();this.lastTake.clear();this.takes.clear();this.loadCount=0;this.track=structuredClone(track);this.assetBase=new URL(track.assetBase,new URL(manifestURL,globalThis.location?.href||'http://localhost/'));return this;
 }
 unlock(){if(!this.context)this.context=this.contextFactory();if(!this.context)throw Error('Audio context unavailable; unlock from New Game first');if(!this.master){this.master=this.context.createGain();this.master.gain.value=this.masterLevel;this.master.connect(this.context.destination)}return this.context.resume()}
 get duration(){return this.track?this.track.frames/this.track.sampleRate:0}
 // Position follows the section actually playing (holds and jumps make the timeline non-linear).
 get position(){if(!this.playing)return this.offset;const now=this.context.currentTime,g=this.groups.find(g=>g.start<=now&&g.end>now);if(g)return this.track.sections[g.index].startFrame/this.track.sampleRate+(g.offset||0)+(now-g.start);const p=this.offset+Math.max(0,now-this.startedAt);return this.loop?p%this.duration:Math.min(p,this.duration)}
 // Next section after i: a held section repeats; after the last section the loop restarts at loopFrom (default 0).
 _after(i){if(this.holdIndex===i)return i;return i+1<this.track.sections.length?i+1:(this.track.loopFrom??0)}
 get diagnostics(){return{playing:this.playing,position:this.position,cache:[...this.cache.keys()],decodedBytes:[...this.cache.values()].reduce((n,b)=>n+Object.values(b).reduce((n,b)=>n+(b?b.length*b.numberOfChannels*4:0),0),0),sourceGroups:this.groups.length,inflight:this.inflight,takes:Object.fromEntries(this.takes)}}
 _limited(fn){return new Promise((resolve,reject)=>{this.work.push({fn,resolve,reject});this._drain()})}
 // Opus decoding runs off the main thread but is CPU-bound (~1.9 s CPU per 7-stem, 25 s section on a 2-core host).
 // One decode at a time leaves a core for the game: worst load-frame 467-733 ms (3 parallel) -> 117-217 ms (serial).
 _drain(){while(this.inflight<this.decodeConcurrency&&this.work.length){const j=this.work.shift();this.inflight++;Promise.resolve().then(j.fn).then(j.resolve,j.reject).finally(()=>{this.inflight--;this._drain()})}}
 async _asset(a,channels,signal,track){
  if(signal.aborted)throw new DOMException('Cancelled','AbortError');
  const r=await this.fetcher(new URL(a.file,this.assetBase).href,{credentials:'same-origin',signal});if(!r.ok||r.headers?.get('content-type')?.includes('text/html'))throw Error('Music file unavailable: '+a.file);
  const bytes=await r.arrayBuffer();if(signal.aborted)throw new DOMException('Cancelled','AbortError');if(bytes.byteLength!==a.bytes)throw Error('Music file size mismatch');
  if(this.verifyHashes&&await sha256(bytes)!==a.sha256)throw Error('Music checksum mismatch');
  if(signal.aborted)throw new DOMException('Cancelled','AbortError');const context=this.context;if(!context)throw new DOMException('Cancelled','AbortError');const b=await context.decodeAudioData(bytes);if(signal.aborted)throw new DOMException('Cancelled','AbortError');if(b.numberOfChannels!==channels||Math.abs(b.duration-a.frames/track.sampleRate)>.003)throw Error('Music channel/duration mismatch');return b;
 }
 // Decode a section ahead of play and keep it: loadSection alone drops sections play() has not marked as needed.
 prefetch(i=0){this.needed.add(i);return this.loadSection(i)}
 loadSection(i){
  if(this.cache.has(i))return Promise.resolve(this.cache.get(i));if(this.pending.has(i))return this.pending.get(i);if(!this.context)return Promise.reject(Error('Unlock music first'));
  const track=this.track,signal=this.abort.signal;
  // One take per layer is chosen here (variants rotate between loads; run time unlocks more). Gated layers that are
  // silent now are skipped: they cost no decode and can enter at the next section boundary.
  const takes={},count=this.loadCount++;for(const l of track.layers){if(l.load==='gated'&&!(this.targets[l.id]>.001)){takes[l.id]=null;continue}const key=i+':'+l.id,entry=track.sections[i].assets[l.id],forced=this.forceTakes[l.id]&&entry.variants?.find(v=>v.id===this.forceTakes[l.id]),a=forced||chooseTake(track.sections[i].assets[l.id],{seed:this.seed,count,section:i,layer:l.id,seconds:this.variantContext.seconds,previous:this.lastTake.get(key)});this.lastTake.set(key,a.file);takes[l.id]=a}
  const promise=Promise.all(track.layers.map(l=>takes[l.id]?this._limited(async()=>[l.id,await this._asset(takes[l.id],l.channels,signal,track)]):[l.id,null])).then(pairs=>{this.takes.set(i,Object.fromEntries(Object.entries(takes).map(([k,a])=>[k,a?.id??a?.file??null])));if(track!==this.track||signal.aborted)throw new DOMException('Cancelled','AbortError');const buffers=Object.fromEntries(pairs);if(this.needed.has(i))this.cache.set(i,buffers);return buffers}).finally(()=>{if(this.pending.get(i)===promise)this.pending.delete(i)});
  this.pending.set(i,promise);return promise;
 }
 _preload(i){if(!this.context||this.cache.has(i)||this.pending.has(i)||this.context.currentTime<(this.retryAfter.get(i)||0))return;const token=this.abort;this.loadSection(i).catch(e=>{if(this.context&&this.abort===token&&!token.signal.aborted&&e.name!=='AbortError'){this.retryAfter.set(i,this.context.currentTime+3);this.onStatus({type:'load-error',message:e.message})}})}
 _makeNodes(){for(const l of this.track.layers){if(this.nodes[l.id])continue;const g=this.context.createGain();g.gain.value=0;if(l.channels===1){const p=this.context.createStereoPanner();p.pan.value=l.pan;g.connect(p);p.connect(this.master);g.panNode=p}else g.connect(this.master);this.nodes[l.id]=g;}}
 setMaster(v){if(!Number.isFinite(v))throw Error('Invalid music volume');v=Math.max(0,Math.min(1,v));if(Math.abs(v-this.masterLevel)<.0001)return;this.masterLevel=v;if(this.master)this.master.gain.setTargetAtTime(this.masterLevel,this.context.currentTime,.04)}
 setTargets(values,{seconds}={}){for(const l of this.track?.layers||[]){const tau=seconds??l.smoothingSeconds??this.track.transition.smoothingSeconds??.5;const v=values[l.id]??0;if(!Number.isFinite(v)||v<0||v>1.413)throw Error('Invalid layer gain');this.targets[l.id]=v;const p=this.nodes[l.id]?.gain;if(p){p.cancelScheduledValues(this.context.currentTime);p.setTargetAtTime(v,this.context.currentTime,Math.max(.01,tau/3));}}}
 _schedule(index,when,offset=0){
  const s=this.track.sections[index],duration=(s.endFrame-s.startFrame)/this.track.sampleRate,b=this.cache.get(index);if(!b)throw Error('Section not loaded');const sources=[];
  for(const l of this.track.layers){if(!b[l.id])continue;const src=this.context.createBufferSource();src.buffer=b[l.id];src.connect(this.nodes[l.id]);src.start(when,offset,duration-offset);sources.push(src)}
  this.groups.push({index,start:when,end:when+duration-offset,offset,sources});this.next={index:this._after(index),when:when+duration-offset,last:index===this.track.sections.length-1};
 }
 async play(){
  if(!this.track)throw Error('No track configured');if(this.playing)return true;this.wantPlaying=true;const epoch=++this.epoch;await this.unlock();if(this.offset>=this.duration)this.offset=0;
  const index=sectionAt(this.track,this.offset);this.needed=new Set([index,(index+1)%this.track.sections.length]);this.onStatus({type:'loading'});
  try{await this.loadSection(index);if(epoch!==this.epoch||!this.wantPlaying)return false;this._stopSources();this._makeNodes();const when=this.context.currentTime+.045;this.startedAt=when;this.playing=true;this._schedule(index,when,this.offset-this.track.sections[index].startFrame/this.track.sampleRate);this.setTargets(this.targets,{seconds:this.track.transition.fadeInSeconds});this.interval=this.setTimer(()=>this.tick(),50);this._preload(this.next.index);this.onStatus({type:'playing'});return true;
  }catch(e){if(epoch!==this.epoch||e.name==='AbortError')return false;this.wantPlaying=false;this.playing=false;this.onStatus({type:'error',message:e.message});throw e;}
 }
 _disposeGroup(g,stop=false){for(const s of g.sources){s.onended=null;if(stop)try{s.stop()}catch{}s.disconnect()}}
 tick(){
  if(!this.playing)return;const now=this.context.currentTime;
  for(const g of this.groups)if(g.end<=now)this._disposeGroup(g);this.groups=this.groups.filter(g=>g.end>now);
  const current=sectionAt(this.track,this.position),released=this.holdIndex!==null?this._afterRelease(this.holdIndex):null;this.needed=new Set([current,this.next.index,...this.groups.map(g=>g.index),...(released!==null?[released]:[])]);
  for(const i of this.cache.keys())if(!this.needed.has(i))this.cache.delete(i);
  // Do not decode a third section while the previous boundary is still queued.
  if(this.groups.length<=1&&this.cache.size<2)this._preload(this.next.index);
  if(released!==null&&this.groups.length<=1&&!this.cache.has(released))this._preload(released); // ready for releaseHold()
  if(!this.loop&&this.next.last&&now>=this.next.when){this.pause();this.offset=this.duration;this.onStatus({type:'ended'});return;}
  if(now<this.next.when-.18||(!this.loop&&this.next.last))return;
  if(this.cache.has(this.next.index)){
   if(now>this.next.when+.025){const p=this.position;this.pause();this.offset=p;this.play().catch(()=>{});this.onStatus({type:'resync'});return;}
   this._schedule(this.next.index,this.next.when);
  }else if(now>=this.next.when){
   const i=this.next.index;this.pause();this.offset=this.track.sections[i].startFrame/this.track.sampleRate;this.wantPlaying=true;const epoch=this.epoch;this.onStatus({type:'buffering'});
   this.loadSection(i).then(()=>{if(this.epoch===epoch&&this.wantPlaying)this.play().catch(()=>{})}).catch(e=>{if(this.epoch===epoch){this.wantPlaying=false;this.onStatus({type:'error',message:e.message})}});
  }
 }
 _stopSources(){for(const g of this.groups)this._disposeGroup(g,true);this.groups=[];if(this.interval){this.clearTimer(this.interval);this.interval=null}}
 _afterRelease(i){return i+1<this.track.sections.length?i+1:(this.track.loopFrom??0)}
 // Stop repeating the held section and move on at the next bar line (or the section end, if sooner).
 releaseHold(){
  const h=this.holdIndex;this.holdIndex=null;if(h===null||!this.playing)return false;const target=this._afterRelease(h),now=this.context.currentTime,bar=240/this.track.bpm;
  const g=this.groups.find(g=>g.index===h&&g.start<=now+.001&&g.end>now);
  if(!g||!this.cache.has(target)){if(this.next.index===h)this.next.index=target;return false;}
  const when=Math.min(g.end,g.start+Math.ceil((now+.06-g.start)/bar)*bar);
  for(const x of this.groups)if(x!==g&&x.start>=when-.001)this._disposeGroup(x,true);this.groups=this.groups.filter(x=>x===g||x.start<when-.001);
  for(const s of g.sources)try{s.stop(when)}catch{}g.end=when;this._schedule(target,when);return true;
 }
 pause(){this.offset=this.position;this.playing=false;this.wantPlaying=false;this.epoch++;this._stopSources();this.onStatus({type:'paused'})}
 async seek(seconds){if(!Number.isFinite(seconds))throw Error('Invalid seek');const resume=this.wantPlaying;this.pause();this.offset=Math.max(0,Math.min(this.duration,seconds));const i=sectionAt(this.track,this.offset);this.needed=new Set([i,(i+1)%this.track.sections.length]);for(const k of this.cache.keys())if(!this.needed.has(k))this.cache.delete(k);return resume?this.play():true}
 stop(){this.pause();this.offset=0;for(const g of Object.values(this.nodes)){g.disconnect();g.panNode?.disconnect()}this.nodes={};this.targets={}}
 release(){this.stop();this.abort?.abort();this.abort=new AbortController();this.cache.clear();this.pending.clear();this.needed.clear();this.retryAfter.clear()}
 async fadeOut(seconds=this.track?.transition.fadeOutSeconds??.2){const token=this.epoch;this.setTargets(Object.fromEntries((this.track?.layers||[]).map(l=>[l.id,0])),{seconds});await new Promise(r=>setTimeout(r,seconds*1000));if(token===this.epoch)this.stop()}
 async dispose(){this.stop();this.abort?.abort();this.cache.clear();this.pending.clear();this.master?.disconnect();if(this.ownsContext&&this.context)await this.context.close();this.context=null;this.master=null;this.track=null}
}
