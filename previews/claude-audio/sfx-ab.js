/* SFX A/B (Claude, Nov 2): three effects, each made two ways.
   (a) live: Web Audio synthesis per trigger (oscillators, shared noise buffer, filters, envelopes).
   (b) hybrid: a rendered sample (audio/sfx/samples.json) plus a small live layer for variation.
   Voice manager: per-category voice caps (oldest voice is faded and stolen), per-frame trigger budgets and a
   minimum retrigger gap. This is the policy the full catalog will use in game; Tyler picks the method. */
(function(){
const CATS={weapon:{max:10,perFrame:3},explosion:{max:4,perFrame:1},ui:{max:3,perFrame:2}};
const MIN_GAP={bmr:.028,nam:.12,hover:.035};
let ctx=null,bus=null,bmrBus=null,bmrHP=null,bmrRate=0,bmrLast=0,noise=null,samples={},stats={triggers:0,dropped:0,stolen:0,nodes:0};
const voices={weapon:[],explosion:[],ui:[]},frameCount={weapon:0,explosion:0,ui:0},last={};
let frameStamp=-1;

function init(context,destination){
 ctx=context;if(bus)return;
 bus=ctx.createGain();bus.gain.value=.8;const lim=ctx.createDynamicsCompressor();
 lim.threshold.value=-12;lim.knee.value=12;lim.ratio.value=10;lim.attack.value=.002;lim.release.value=.12;
 bus.connect(lim);lim.connect(destination||ctx.destination);
 // BMR v2 bus: a high-pass that rises with fire rate keeps dense fire out of the kick/sub range of the music.
 bmrHP=ctx.createBiquadFilter();bmrHP.type='highpass';bmrHP.frequency.value=60;bmrHP.Q.value=.6;bmrBus=ctx.createGain();bmrBus.connect(bmrHP);bmrHP.connect(bus);
 noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);const d=noise.getChannelData(0);let s=7;for(let i=0;i<d.length;i++){s=(s*1664525+1013904223)>>>0;d[i]=s/2147483648-1;}
}
async function loadSamples(base){
 const man=await (await fetch(base+'samples.json')).json();
 await Promise.all(Object.entries(man).map(async([k,a])=>{const b=await (await fetch(base+a.file)).arrayBuffer();samples[k]=await ctx.decodeAudioData(b);}));
 return Object.keys(samples);
}
// Budget gate: false = dropped (over this frame's budget or retriggered too fast). Steals the oldest voice at the cap.
function admit(cat,name){
 const now=ctx.currentTime,f=Math.floor(performance.now()/16.7);if(f!==frameStamp){frameStamp=f;for(const k in frameCount)frameCount[k]=0;}
 if(now-(last[name]??-1)<MIN_GAP[name]||frameCount[cat]>=CATS[cat].perFrame){stats.dropped++;return false;}
 last[name]=now;frameCount[cat]++;const list=voices[cat];
 for(let i=list.length-1;i>=0;i--)if(list[i].end<=now)list.splice(i,1);
 if(list.length>=CATS[cat].max){const v=list.shift();v.out.gain.cancelScheduledValues(now);v.out.gain.setTargetAtTime(0,now,.008);stats.stolen++;}
 stats.triggers++;return true;
}
function voice(cat,dur,level=1,dest=bus){const out=ctx.createGain();out.gain.value=level;out.connect(dest);const v={out,end:ctx.currentTime+dur};voices[cat].push(v);return out;}
function env(param,t,peak,attack,decay,floor=.0001){param.setValueAtTime(floor,t);param.linearRampToValueAtTime(peak,t+attack);param.exponentialRampToValueAtTime(floor,t+attack+decay);}
function noiseSrc(t,dur,rate=1){const s=ctx.createBufferSource();s.buffer=noise;s.playbackRate.value=rate;s.start(t,Math.random()*1.5,dur);return s;}
const jit=a=>1+(Math.random()*2-1)*a;

// ---------- (a) live synthesis ----------
const live={
 bmr(o={}){if(!admit('weapon','bmr'))return 0;const t=ctx.currentTime,p=jit(.04),out=voice('weapon',.2,.9*(o.level??1));
  const body=ctx.createOscillator(),bg=ctx.createGain();body.frequency.setValueAtTime(210*p,t);body.frequency.exponentialRampToValueAtTime(52*p,t+.055);env(bg.gain,t,.9,.002,.07);body.connect(bg).connect(out);body.start(t);body.stop(t+.12);
  const n=noiseSrc(t,.09),bp=ctx.createBiquadFilter(),ng=ctx.createGain();bp.type='bandpass';bp.Q.value=1.3;bp.frequency.setValueAtTime(4200*p,t);bp.frequency.exponentialRampToValueAtTime(1100,t+.03);env(ng.gain,t,.8,.001,.028);n.connect(bp).connect(ng).connect(out);
  const ring=ctx.createOscillator(),rg=ctx.createGain();ring.type='triangle';ring.frequency.value=2470*p;env(rg.gain,t,.07,.001,.03);ring.connect(rg).connect(out);ring.start(t);ring.stop(t+.06);
  return 9;},
 nam(o={}){if(!admit('explosion','nam'))return 0;const size=o.size??.5,t=ctx.currentTime,len=1.2+size*1.4,out=voice('explosion',len+.2,.95);
  const boom=ctx.createOscillator(),bg=ctx.createGain();boom.frequency.setValueAtTime(90-size*25,t);boom.frequency.exponentialRampToValueAtTime(24,t+.5+size*.5);env(bg.gain,t,1,.004,len*.55);boom.connect(bg).connect(out);boom.start(t);boom.stop(t+len);
  const n=noiseSrc(t,len,.8),lp=ctx.createBiquadFilter(),ng=ctx.createGain();lp.type='lowpass';lp.Q.value=.7;lp.frequency.setValueAtTime(6500,t);lp.frequency.exponentialRampToValueAtTime(120,t+len*.8);env(ng.gain,t,.9,.003,len*.6);
  const sh=ctx.createWaveShaper();sh.curve=SHAPE;n.connect(lp).connect(sh).connect(ng).connect(out);
  const c=noiseSrc(t,.03,1.4),hp=ctx.createBiquadFilter(),cg=ctx.createGain();hp.type='highpass';hp.frequency.value=2600;env(cg.gain,t,.9,.0005,.012);c.connect(hp).connect(cg).connect(out);
  const pan=ctx.createStereoPanner(),d=ctx.createDelay(.1),dg=ctx.createGain();d.delayTime.value=.017;dg.gain.value=.5;pan.pan.value=.6;ng.connect(d).connect(dg).connect(pan).connect(out);
  return 16;},
 hover(o={}){if(!admit('ui','hover'))return 0;const t=ctx.currentTime,p=jit(.02),out=voice('ui',.1,.45*(o.level??1));
  for(const [f,a] of [[2793,.6],[4410,.3]]){const s=ctx.createOscillator(),g=ctx.createGain();s.frequency.value=f*p;env(g.gain,t,a,.001,.022);s.connect(g).connect(out);s.start(t);s.stop(t+.06);}
  const c=noiseSrc(t,.004),hp=ctx.createBiquadFilter(),cg=ctx.createGain();hp.type='highpass';hp.frequency.value=5000;cg.gain.value=.25;c.connect(hp).connect(cg).connect(out);
  return 9;}
};
const SHAPE=(()=>{const c=new Float32Array(1024);for(let i=0;i<1024;i++){const x=i/511.5-1;c[i]=Math.tanh(2.2*x)/Math.tanh(2.2);}return c;})();

// ---------- (b) hybrid: sample + live layer ----------
function play(buf,t,rate,out){const s=ctx.createBufferSource();s.buffer=buf;s.playbackRate.value=rate;s.connect(out);s.start(t);return s;}
const hybrid={
 bmr(o={}){if(!samples['bmr-shot']||!admit('weapon','bmr'))return 0;const t=ctx.currentTime,p=jit(.05),out=voice('weapon',.24,.9*(o.level??1));play(samples['bmr-shot'],t,p,out);
  const body=ctx.createOscillator(),bg=ctx.createGain();body.frequency.setValueAtTime(140*p,t);body.frequency.exponentialRampToValueAtTime(48,t+.04);env(bg.gain,t,.35,.002,.04);body.connect(bg).connect(out);body.start(t);body.stop(t+.08);
  return 4;},
 nam(o={}){if(!samples['nam-detonation']||!admit('explosion','nam'))return 0;const size=o.size??.5,t=ctx.currentTime,out=voice('explosion',3.4,.95);play(samples['nam-detonation'],t,1.08-size*.16,out);
  const boom=ctx.createOscillator(),bg=ctx.createGain(),len=.8+size*1.2;boom.frequency.setValueAtTime(70-size*20,t);boom.frequency.exponentialRampToValueAtTime(22,t+len*.7);env(bg.gain,t,.4+size*.6,.004,len*.6);boom.connect(bg).connect(out);boom.start(t);boom.stop(t+len);
  return 4;},
 hover(o={}){if(!samples['ui-hover']||!admit('ui','hover'))return 0;const t=ctx.currentTime,out=voice('ui',.1,.5*(o.level??1));play(samples['ui-hover'],t,jit(.03),out);return 2;}
};
// BMR v2 (Tyler: hybrid wins; the thud must harmonize with itself under dense fire and not swamp the music).
// Unpitched sample, no pitch jitter (filter variation instead), per-shot level and bus high-pass follow the fire rate.
function bmrDensity(){const now=ctx.currentTime,dt=Math.max(0,now-bmrLast);bmrLast=now;bmrRate=bmrRate*Math.exp(-dt/.5)+2;return bmrRate;} // ~shots per second
const hybridV2={bmr(o={}){if(!samples['bmr-shot-v2']||!admit('weapon','bmr'))return 0;const t=ctx.currentTime,rate=bmrDensity(),level=(o.level??1)/Math.sqrt(1+rate/10);
  bmrHP.frequency.setTargetAtTime(60+Math.min(320,rate*9),t,.08);const out=voice('weapon',.2,.95*level,bmrBus);
  const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=5200*jit(.18);f.Q.value=.5;const s=ctx.createBufferSource();s.buffer=samples['bmr-shot-v2'];s.connect(f).connect(out);s.start(t);return 3;}};
function voiceCounts(){const now=ctx?.currentTime??0,o={};for(const k in voices){voices[k]=voices[k].filter(v=>v.end>now);o[k]=voices[k].length+'/'+CATS[k].max;}return o;}
window.NMBSfxAB={init,loadSamples,live,hybrid,hybridV2,bmrRate:()=>bmrRate,stats,voiceCounts,CATS,MIN_GAP};
})();
