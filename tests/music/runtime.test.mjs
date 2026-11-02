import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import {MusicEngine} from '../../music/engine.mjs';
import {MusicSession} from '../../music/session.mjs';
import {validateTrack,targetsFor,sectionAt,decodedBytes,chooseTake} from '../../music/config.mjs';
import {draftFrom,publishDraft,restoreAsDraft} from '../../music/revisions.mjs';
import {localAssetFetcher} from '../../music/local-assets.mjs';
import {portableSHA256} from '../../music/digest.mjs';
import {createHash} from 'node:crypto';
import {createGameMusic} from '../../music/game-adapter.mjs';
globalThis.crypto??=webcrypto;
const root=new URL('../../',import.meta.url),manifest=JSON.parse(await readFile(new URL('archive/music/data/core-collapse.published.json',root),'utf8'));
const MIB=112; // Two decoded sections. Shipped Core Collapse (one mono layer, six stereo) is 107.7 MiB; old r1 fixture had two mono layers (<100).
const draft=draftFrom(manifest,{revision:'test-draft'}),R=manifest.revision; // Old r2 draft file removed Nov 2; derive a draft from the shipped revision.
class Param{value=0;events=[];cancelScheduledValues(at){this.events.push(['cancel',at])}setTargetAtTime(v,at,tau){this.value=v;this.events.push([v,at,tau])}}
class Node{gain=new Param();pan=new Param();connect(){}disconnect(){this.disconnected=true}start(...args){this.args=args}stop(){this.stopped=true}}
class Context{currentTime=0;sampleRate=44100;destination={};sources=[];resume(){return Promise.resolve()}close(){this.closed=true;return Promise.resolve()}createGain(){return new Node()}createStereoPanner(){return new Node()}createBufferSource(){const s=new Node();this.sources.push(s);return s}async decodeAudioData(bytes){const u=new Uint8Array(bytes);if(u[0]===0x4f){const ch=u[37],pre=u[38]|u[39]<<8;let o=u.length-27;while(o>0&&!(u[o]===0x4f&&u[o+1]===0x67&&u[o+2]===0x67&&u[o+3]===0x53))o--;const g=Number(new DataView(bytes).getBigInt64(o+6,true))-pre,duration=g/48000;return{duration,length:Math.round(duration*this.sampleRate),numberOfChannels:ch}}const v=new DataView(bytes),bits=v.getBigUint64(18),sampleRate=Number(bits>>44n),numberOfChannels=Number((bits>>41n)&7n)+1,length=Number(bits&0xfffffffffn);return{duration:length/sampleRate,length,numberOfChannels}}}
async function fetcher(url){const p=new URL(new URL(url).pathname.slice(1),root);const bytes=await readFile(p);return{ok:true,headers:{get:()=> 'audio/ogg'},arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)}}
function make(options={}){const context=new Context(),events=[];const engine=new MusicEngine({context,fetcher,onStatus:e=>events.push(e),setTimer:()=>1,clearTimer:()=>{},...options});engine.configure(manifest,'http://music.test/archive/music/data/core-collapse.published.json');engine.setTargets(targetsFor(manifest));return{engine,context,events}}

test('schema: reject drafts in game, invalid assets, duplicate layers and section gaps',()=>{
 assert.equal(validateTrack(manifest),manifest);assert.throws(()=>validateTrack(draft,{publishedOnly:true}),/published/);
 for(const edit of [t=>t.layers.push(t.layers[0]),t=>t.sections[1].startFrame++,t=>t.layers[0].gainDb=9,t=>t.sections[0].assets.drums.file='../outside.flac',t=>t.assetBase='javascript:alert(1)',t=>t.layers[0].rules.aggression=[[.7,1],[.2,0]]]){const t=structuredClone(manifest);edit(t);assert.throws(()=>validateTrack(t))}
});
test('portable integrity checks match Node SHA-256 for known and multiblock inputs',()=>{
 for(const value of ['', 'abc', 'a'.repeat(2000), 'abcdefgh'.repeat(8192)]){const bytes=new TextEncoder().encode(value);assert.equal(portableSHA256(bytes.buffer),createHash('sha256').update(bytes).digest('hex'));}
});
test('published/draft share layers and correctly bounded section memory',()=>{
 for(const l of manifest.layers)for(let i=0;i<4;i++)assert.deepEqual(manifest.sections[i].assets[l.id],draft.sections[i].assets[l.id]);
 assert.equal(sectionAt(manifest,0),0);assert.equal(sectionAt(manifest,manifest.frames/manifest.sampleRate),0);assert.ok(decodedBytes(manifest,[0,1])/1048576<MIB);
});
test('one audio clock schedules every layer identically through eight loop cycles',async()=>{
 const {engine:e,context:c}=make();await e.play();const first=c.sources.slice(0,7);assert.equal(first.length,7);assert.ok(first.every(s=>JSON.stringify(s.args)===JSON.stringify(first[0].args)));
 const start=e.startedAt;
 for(let n=0;n<32;n++){
  const index=e.next.index,boundary=e.next.when;await e.loadSection(index);c.currentTime=boundary-.10;e.tick();assert.equal(e.groups.length,2);assert.ok(e.groups[1].sources.every(s=>s.args[0]===boundary));
  c.currentTime=boundary+.001;e.tick();await e.loadSection(e.next.index);assert.ok(e.cache.size<=2);assert.ok(e.diagnostics.decodedBytes/1048576<MIB);
 }
 assert.ok(Math.abs(c.currentTime-start-8*e.duration)<.002);await e.dispose();
});
test('seeking while paused preserves pause; playback seek aligns every source',async()=>{
 const {engine:e,context:c}=make();await e.play();c.currentTime=7;e.pause();await e.seek(70);assert.equal(e.position,70);assert.equal(e.playing,false);await e.play();assert.ok(e.groups[0].sources.every(s=>s.args[1]===e.groups[0].sources[0].args[1]));await e.seek(12);assert.equal(e.playing,true);assert.ok(Math.abs(e.position-12)<.001);await e.dispose();
});
test('pending start cannot resurrect playback after stop/restart',async()=>{
 let release;const gate=new Promise(r=>release=r);const {engine:e}=make({fetcher:async url=>{await gate;return fetcher(url)}});const p=e.play();e.stop();release();assert.equal(await p,false);assert.equal(e.playing,false);await e.play();assert.equal(e.playing,true);await e.dispose();
});
test('asset corruption rejects loading and retry is possible',async()=>{
 let corrupt=true;const {engine:e}=make({fetcher:async url=>{const r=await fetcher(url);if(!corrupt)return r;return{...r,arrayBuffer:async()=>new ArrayBuffer(4)}}});await assert.rejects(e.play(),/size mismatch/);corrupt=false;await e.play();assert.equal(e.playing,true);await e.dispose();
});
test('native-style fetchers are called without the engine as their receiver',async()=>{
 const {engine:e}=make({fetcher:async function(url){assert.equal(this,undefined);return fetcher(url)}});await e.play();assert.equal(e.playing,true);await e.dispose();
});
test('slow next section buffers all layers together and user pause cancels auto-resume',async()=>{
 let release;const gate=new Promise(r=>release=r);const blocked=manifest.sections[1].assets.drums.file;
 const {engine:e,context:c,events}=make({fetcher:async url=>{if(url.endsWith(blocked))await gate;return fetcher(url)}});await e.play();c.currentTime=e.next.when+.01;e.tick();assert.ok(events.some(v=>v.type==='buffering'));assert.equal(e.playing,false);e.pause();release();await e.loadSection(1);await new Promise(r=>setTimeout(r,5));assert.equal(e.playing,false);await e.dispose();
});
function policyEngine(){return{track:manifest,playing:true,wantPlaying:true,context:{currentTime:0},position:0,targets:{},plays:0,pauses:0,setTargets(t){this.targets=t},stop(){this.playing=false;this.wantPlaying=false},play(){this.playing=true;this.wantPlaying=true;this.plays++;return Promise.resolve(true)},pause(){this.playing=false;this.wantPlaying=false;this.pauses++},fadeOut(){this.stop();return Promise.resolve()}}}
test('aggression rises/falls with hold/deadband and bar-quantized changes',()=>{
 const e=policyEngine(),s=new MusicSession(e);s.apply(true);assert.equal(e.targets.aggression,0);
 const update=(time,value)=>{e.context.currentTime=e.position=time;s.update({aggression:value},time)};
 update(0,1);update(1,1);assert.equal(s.accepted,0);update(1.6,1);update(3.2,1);assert.equal(e.targets.aggression,1);
 update(4,0);update(5,0);assert.equal(e.targets.aggression,1);update(5.6,0);update(6.3,0);assert.equal(e.targets.aggression,0);
 assert.throws(()=>s.update({aggression:9},7));
});
test('pause/cards/Chrono change mix without changing audio rate; overrides are independent',()=>{
 const e=policyEngine(),s=new MusicSession(e);s.update({mode:'cards'},1);assert.equal(e.targets.drums,0);assert.ok(e.targets.harmony>0);s.update({mode:'chrono'},2);assert.ok(e.targets.drums>0);s.setOverride('theme',{enabled:false});assert.equal(e.targets.theme,0);assert.ok(e.targets.bass>0);assert.throws(()=>s.setOverride('theme',{gainDb:10}));assert.throws(()=>s.setOverride('missing',{enabled:true}));
});
test('overlapping suspension reasons and boss handoff are idempotent',async()=>{
 const e=policyEngine();let calls=0;const s=new MusicSession(e,{onHandoff:()=>calls++});s.suspend('hidden',true);s.suspend('developer',true);await s.suspend('hidden',false);assert.equal(e.plays,0);await s.suspend('developer',false);assert.equal(e.plays,1);s.spawnComplete();s.spawnComplete();assert.equal(calls,1);assert.equal(e.playing,false);s.update({aggression:1},9);assert.equal(e.playing,false);
});
test('named future modifiers use neutral defaults and explicit normalized inputs',()=>{
 const t=structuredClone(manifest);t.layers[0].rules.modifiers={threat:{defaultInput:0,curve:[[0,1],[1,.4]]}};validateTrack(t);
 assert.equal(targetsFor(t).drums,1);assert.equal(targetsFor(t,{modifiers:{threat:1}}).drums,.4);assert.throws(()=>targetsFor(t,{modifiers:{threat:2}}));
});
test('draft/publish/restore preserve history and reject stale publication',()=>{
 const d=draftFrom(manifest,{revision:'r2-test'});d.layers[0].gainDb=-3;const published=publishDraft(d,manifest,{expectedRevision:R,note:'Reviewed mix'});assert.equal(published.status,'published');assert.equal(manifest.layers[0].gainDb,0);assert.throws(()=>publishDraft(d,manifest,{expectedRevision:'old',note:'wrong'}));assert.throws(()=>publishDraft(d,manifest,{expectedRevision:R}));assert.equal(draftFrom(d).parentRevision,R);assert.equal(restoreAsDraft(manifest,published).parentRevision,'r2-test');
});
test('local asset selection supports the artifact without private site access',async()=>{
 const file={name:'test.flac',type:'audio/flac',arrayBuffer:async()=>new ArrayBuffer(16)};const f=localAssetFetcher([file]);assert.equal((await(await f('https://ignored.invalid/test.flac')).arrayBuffer()).byteLength,16);await assert.rejects(f('https://ignored.invalid/missing.flac'),/Select/);assert.throws(()=>localAssetFetcher([file,file]),/Duplicate/);
});
test('solo is transient and never contaminates saved layer overrides',()=>{
 const e=policyEngine(),s=new MusicSession(e);s.setOverride('theme',{gainDb:-3});s.setSolo('bass');assert.equal(e.targets.theme,0);assert.equal(s.overrides.theme.enabled,undefined);s.setSolo(null);assert.ok(e.targets.theme>0);assert.equal(s.overrides.bass,undefined);
});
test('game adapter handles state immediately, bounds updates and retains the shared effects context',async()=>{
 const context=new Context();const api=await createGameMusic({manifestURL:'http://music.test/archive/music/data/core-collapse.published.json',contextFactory:()=>context,ownsContext:false,fetcher:async url=>url.endsWith('.json')?{ok:true,json:async()=>manifest}:fetcher(url)});
 await api.combatClockStarted('test-run');let calls=0;const update=api.session.update.bind(api.session);api.session.update=(...args)=>{calls++;return update(...args)};
 for(let i=0;i<100;i++)api.update({simulationSeconds:i/100,aggression:null},i/100);assert.ok(calls>=9&&calls<=11);const before=calls;api.update({simulationSeconds:1,cards:true},1);assert.equal(calls,before+1);assert.equal(api.engine.targets.drums,0);
 await api.dispose();assert.ok(!context.closed);
});
test('a previous fade cannot stop a new run',async()=>{
 const {engine:e}=make();await e.play();const old=e.fadeOut(.02);e.stop();e.setTargets(targetsFor(manifest));await e.play();await old;assert.equal(e.playing,true);await e.dispose();
});
test('run end releases decoded buffers and cancels old loads while allowing a new run',async()=>{
 const {engine:e}=make();const s=new MusicSession(e);await s.start('one');await e.loadSection(1);assert.equal(e.cache.size,2);s.end();assert.equal(e.cache.size,0);assert.equal(e.wantPlaying,false);await s.start('two');assert.equal(e.playing,true);await e.dispose();
});
// Claude, Nov 2: per-section layer variants, run-time unlocks, gated layers, serial decoding, per-layer smoothing.
function variantTrack(){const t=structuredClone(manifest),a=t.sections[0].assets.drums,b=t.sections[3].assets.drums;
 t.sections[0].assets.drums={variants:[{...a,id:'base'},{...b,id:'fill'},{...b,id:'late',minSeconds:600}]};return t;}
test('variants validate: frames must match, one take open from the start, at most six',()=>{
 assert.equal(validateTrack(variantTrack()).id,manifest.id);
 for(const edit of [t=>t.sections[0].assets.drums.variants[1].frames++,t=>t.sections[0].assets.drums.variants.forEach(v=>v.minSeconds=5),t=>{const v=t.sections[0].assets.drums.variants;while(v.length<7)v.push({...v[0]})},t=>t.layers[0].load='sometimes',t=>{while(t.layers.length<17)t.layers.push({...t.layers[0],id:'x'+t.layers.length})}]){const t=variantTrack();edit(t);assert.throws(()=>validateTrack(t))}
});
test('takes rotate without immediate repeats and unlock by run time',()=>{
 const entry=variantTrack().sections[0].assets.drums;let prev=null;const early=new Set(),late=new Set();
 for(let i=0;i<40;i++){const a=chooseTake(entry,{seed:7,count:i,section:0,layer:'drums',seconds:30,previous:prev});assert.ok(a.file!==prev);prev=a.file;early.add(a.id)}
 assert.ok(!early.has('late'));
 for(let i=0;i<60;i++)late.add(chooseTake(entry,{seed:7,count:i,section:0,layer:'drums',seconds:700}).id);assert.ok(late.has('late'));
});
test('engine decodes one take per layer, rotates on reload, skips silent gated layers and decodes serially',async()=>{
 const t=variantTrack();t.layers.find(l=>l.id==='space').load='gated';let peak=0,live=0;
 const slow=async url=>{live++;peak=Math.max(peak,live);await new Promise(r=>setTimeout(r,1));const r=await fetcher(url);live--;return r};
 const context=new Context(),e=new MusicEngine({context,fetcher:slow,setTimer:()=>1,clearTimer:()=>{},seed:3});e.configure(t,'http://music.test/archive/music/data/core-collapse.published.json');
 const targets=targetsFor(t);targets.space=0;e.setTargets(targets);e.needed=new Set([0]);
 const first=await e.loadSection(0);assert.equal(first.space,null);assert.equal(peak,1);
 const files=new Set();for(let i=0;i<6;i++){e.cache.clear();await e.loadSection(0);files.add(e.takes.get(0).drums)}assert.ok(files.size>=2);
 e.setTargets({...targets,space:.5});e.cache.clear();const opened=await e.loadSection(0);assert.ok(opened.space);
});
test('per-layer smoothing overrides track smoothing; explicit fades override both',()=>{
 const t=structuredClone(manifest);t.layers[0].smoothingSeconds=.06;const context=new Context(),e=new MusicEngine({context,fetcher,setTimer:()=>1,clearTimer:()=>{}});e.configure(t,'http://music.test/archive/music/data/core-collapse.published.json');e.unlock();e._makeNodes();
 e.setTargets(targetsFor(t));assert.equal(e.nodes.drums.gain.events.at(-1)[2],.02);assert.equal(e.nodes.bass.gain.events.at(-1)[2],t.transition.smoothingSeconds/3);
 e.setTargets(targetsFor(t),{seconds:3});assert.equal(e.nodes.drums.gain.events.at(-1)[2],1);
});
// Claude, Nov 2 (boss score): a held approach section repeats, releaseHold() jumps on the next bar, loopFrom skips the approach.
test('hold repeats a section, release jumps on the next bar line, loopFrom skips the intro on wrap',async()=>{
 const t=structuredClone(manifest);t.loopFrom=1;validateTrack(t);
 const context=new Context(),e=new MusicEngine({context,fetcher,setTimer:()=>1,clearTimer:()=>{}});e.configure(t,'http://music.test/archive/music/data/core-collapse.published.json');e.setTargets(targetsFor(t));e.holdIndex=0;
 await e.play();assert.equal(e.next.index,0);
 await e.loadSection(0);context.currentTime=e.next.when-.1;e.tick();assert.equal(e.groups.at(-1).index,0);assert.equal(e.next.index,0); // held: section 0 again
 await e.loadSection(1);context.currentTime=e.groups.at(-1).start+.5;const bar=240/t.bpm,start=e.groups.at(-1).start;
 assert.equal(e.releaseHold(),true);const g=e.groups.at(-1);assert.equal(g.index,1);assert.ok(g.start>context.currentTime&&g.start-start<=bar+1e-9);
 assert.ok(Math.abs(e.position-(context.currentTime-start))<1e-6); // still inside section 0 until the bar line
 const t2=structuredClone(t),e2=new MusicEngine({context:new Context(),fetcher,setTimer:()=>1,clearTimer:()=>{}});e2.configure(t2,'http://music.test/archive/music/data/core-collapse.published.json');assert.equal(e2._after(3),1);assert.equal(e2._after(0),1);
 for(const bad of [-1,4,1.5]){const x=structuredClone(t);x.loopFrom=bad;assert.throws(()=>validateTrack(x))}
});
