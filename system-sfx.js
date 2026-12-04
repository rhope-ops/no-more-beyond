/* Sound effects owner (Claude, Nov 2 2026). Replaces arsenal.js synthesizeSound/warmSounds/soundBank and
   system-combat.js playWeaponSound/blockSoundCache.
   Hybrid (the Administrator's pick): each sound is a small rendered sample (audio/sfx/, built by tools/music/claude_sfx.py, listed in
   samples.json) plus a cheap live layer: filter or pitch variation and, for explosions, a size-scaled sine body.
   FPS first: per-category voice caps (the oldest voice is faded and stolen), per-frame trigger budgets, minimum retrigger
   gaps, and BMR/hit density control (each shot gets quieter and a rising high-pass keeps dense fire out of the music's
   kick and sub range). Samples decode once, off the main thread, when the audio context first exists. */
// s: sample key; c: category; g: gain; gap: min seconds between triggers of this sound; p: pitch jitter (0 = unpitched,
// never shifted); f: low-pass jitter; d: density bus; body: [startHz, endHz, seconds, level] scaled by opts.size.
const SFX_DEF={
 bmr:{s:'bmr',c:'weapon',g:.9,gap:.028,f:.18,d:1},bmrHit:{s:'bmr-hit',c:'hit',g:.45,gap:.03,f:.25,d:1},
 slcRelease:{s:'slc-release',c:'weapon',g:.95,gap:.08,p:.03},slcBlast:{s:'slc-blast',c:'blast',g:.9,gap:.08,body:[140,40,.25,.5]},
 // Chrono: every aiming skill (SLC, NAM, BMR laser, CLR, path) shares it; played by sfxTick on chronoActive() changes.
 chronoIn:{s:'chrono-in',c:'time',g:.8,gap:.15},chronoHold:{s:'chrono-hold',c:'time',g:.45,gap:.15},chronoOut:{s:'chrono-out',c:'time',g:.7,gap:.1},
 swpFire:{s:'swp-fire',c:'weapon',g:.85,gap:.12},swpCounter:{s:'swp-counter',c:'weapon',g:.5,gap:.12,p:.04}, // swpCounter: for player counter-missiles; not hooked yet
 namThrow:{s:'nam-throw',c:'weapon',g:.85,gap:.1},namPull:{s:'nam-pull',c:'blast',g:.8,gap:.2},namSiphon:{s:'nam-siphon',c:'hit',g:.35,gap:.35,p:.04},
 namDetonation:{s:'nam-detonation',c:'blast',g:1,gap:.12,size:1,body:[70,22,1.2,.6]},
 drnDeploy:{s:'drn-deploy',c:'weapon',g:.75,gap:.4},drnLaser:{s:'drn-laser',c:'hit',g:.4,gap:.09,f:.2},drnSniper:{s:'drn-sniper',c:'weapon',g:.65,gap:.06,p:.03},
 clrCharge:{s:'clr-charge',c:'weapon',g:.6,gap:.2},clrRelease:{s:'clr-release',c:'blast',g:1,gap:.12},
 ovrOn:{s:'ovr-on',c:'time',g:.9,gap:.3},ovrCollapse:{s:'ovr-collapse',c:'blast',g:.9,gap:.3},
 dsh:{s:'dsh',c:'weapon',g:.7,gap:.08,p:.04},
 spireDoor:{s:'spire-door',c:'enemy',g:.7,gap:.25},spireSpawn:{s:'spire-spawn',c:'enemy',g:.35,gap:.12,f:.2},
 // Deaths: one shared shatter for every ordinary enemy; elites and Hierarch brains; bosses.
 death:{s:'death',c:'death',g:.45,gap:.03,p:.08,f:.2},deathElite:{s:'death-elite',c:'blast',g:.8,gap:.12,p:.04},deathBoss:{s:'death-boss',c:'blast',g:1,gap:2},
 telegraph:{s:'telegraph',c:'alert',g:.85,gap:.35},
 artilleryWarn:{s:'artillery-warn',c:'alert',g:.8,gap:.8},artilleryImpact:{s:'artillery-impact',c:'blast',g:.9,gap:.3},
 bulwarkHit:{s:'bulwark-hit',c:'hit',g:.35,gap:.06,p:.05},bulwarkBreak:{s:'bulwark-break',c:'enemy',g:.8,gap:.1},
 conclaveLink:{s:'conclave-link',c:'enemy',g:.4,gap:.2,p:.04},indivisibleEmerge:{s:'indivisible-emerge',c:'blast',g:1,gap:5},
 // Hover proposals (the Administrator picks one on the Desk; uiHover plays GAME.sfx.hover).
 hoverGlass:{s:'hover-glass',c:'ui',g:.27,gap:.035,p:.02},hoverSheen:{s:'hover-sheen',c:'ui',g:.4,gap:.035,p:.02},
 hoverCrystal:{s:'hover-crystal',c:'ui',g:.4,gap:.035,p:.02},hoverGlint:{s:'hover-glint',c:'ui',g:.4,gap:.035,p:.02},
 cardHover:{s:'card-hover',c:'ui',g:.5,gap:.06},uiTick:{s:'ui-tick',c:'ui',g:.35,gap:.04},uiClick:{s:'ui-click',c:'ui',g:.55,gap:.05},
 purchase:{s:'purchase',c:'ui',g:.75,gap:.1},keystone:{s:'keystone',c:'ui',g:.9,gap:.3},
 disabled:{s:'disabled',c:'alert',g:.7,gap:.3},alert:{s:'alert',c:'alert',g:.7,gap:.5},ready:{s:'ready',c:'ui',g:.5,gap:.25},
 pickup:{s:'pickup',c:'ui',g:.6,gap:.08},hurt:{s:'hurt',c:'hit',g:.7,gap:.12},landing:{s:'landing',c:'blast',g:.9,gap:1}
};
let sfxSeed=12345;const sfxRand=()=>((sfxSeed=(Math.imul(sfxSeed,1664525)+1013904223)>>>0)/4294967296); // own RNG: sound never shifts gameplay's Math.random
let audioMaster=null,sfxDensityBus=null,sfxDensityHP=null,sfxLoading=null,sfxFrame=-1;
const sfxBuffers=new Map(),sfxLast=new Map(),sfxVoices={},sfxFrameCount={},sfxRate={};
// Bus and sample loading. Called whenever audioCtx exists (New Game, or the menu's first click); idempotent.
function sfxInit(){
 if(!audioCtx)return false;
 if(!audioMaster){audioMaster=audioCtx.createGain();audioMaster.gain.value=(meta.settings.effectsVolume??.8)*(GAME.sfx.trim??1);const lim=audioCtx.createDynamicsCompressor();
  lim.threshold.value=-15;lim.knee.value=18;lim.ratio.value=8;lim.attack.value=.002;lim.release.value=.14;audioMaster.connect(lim);lim.connect(audioCtx.destination);
  sfxDensityHP=audioCtx.createBiquadFilter();sfxDensityHP.type='highpass';sfxDensityHP.frequency.value=60;sfxDensityHP.Q.value=.6;sfxDensityBus=audioCtx.createGain();sfxDensityBus.connect(sfxDensityHP);sfxDensityHP.connect(audioMaster);}
 if(!sfxLoading)NMBLoad.track('sfx','LOADING SOUND',sfxLoading=fetch(GAME.sfx.base+'samples.json').then(r=>r.json()).then(async man=>{const failed=[];for(const [k,a] of Object.entries(man)){try{const b=await (await fetch(GAME.sfx.base+a.file)).arrayBuffer();sfxBuffers.set(k,await audioCtx.decodeAudioData(b));}catch(e){failed.push(k+' ('+(e?.message||e)+')');}}if(failed.length)console.warn('[sfx] '+failed.length+' of '+Object.keys(man).length+' samples failed to load: '+failed.join(', '));}).catch(e=>console.warn('[sfx] samples.json failed to load: '+(e?.message||e))));
 return true;
}
function sfxReset(){sfxChronoOn=false;sfxChronoIn=sfxChronoHold=null;for(const c in sfxVoices)for(const v of sfxVoices[c])sfxRelease(v,true);sfxLast.clear();for(const k in sfxRate)sfxRate[k]=0;sfxInit();}
function sfxRelease(v,stop=false,fade=.008){if(v.done)return;v.done=true;if(stop){try{const t=audioCtx.currentTime;v.out.gain.cancelScheduledValues(t);v.out.gain.setTargetAtTime(0,t,fade);v.src.stop(t+fade*6)}catch{}}const list=sfxVoices[v.c],i=list?list.indexOf(v):-1;if(i>=0)list.splice(i,1);}
// Play a sound. opts: size 0..1 (explosions), level (gain multiplier), loop (until sfxStop), delay and fadeIn (seconds). Returns the voice (for sfxStop) or null.
function sfx(name,opts={}){
 if(!sound||!audioCtx)return null;if(!audioMaster)sfxInit();
 if(name==='uiHover')name=GAME.sfx.hover;const D=SFX_DEF[name],buf=D&&sfxBuffers.get(D.s);if(!buf)return null;const C=GAME.sfx.categories[D.c],now=audioCtx.currentTime;
 const frame=Math.floor(performance.now()/16.7);if(frame!==sfxFrame){sfxFrame=frame;for(const k in sfxFrameCount)sfxFrameCount[k]=0;}
 if(now-(sfxLast.get(name)??-1)<D.gap||(sfxFrameCount[D.c]||0)>=C.perFrame)return null;
 const list=sfxVoices[D.c]??=[];for(let i=list.length-1;i>=0;i--)if(list[i].end<=now)sfxRelease(list[i]);
 if(list.length>=C.voices)sfxRelease(list[0],true);
 sfxLast.set(name,now);sfxFrameCount[D.c]=(sfxFrameCount[D.c]||0)+1;
 let level=D.g*(opts.level??1),dest=audioMaster;
 if(D.d){const dt=Math.max(0,now-(sfxRate[name+'t']??now));sfxRate[name+'t']=now;const r=sfxRate[name]=(sfxRate[name]||0)*Math.exp(-dt/.5)+2; // ~triggers per second
  level/=Math.sqrt(1+r/GAME.sfx.densityPerShot);sfxDensityHP.frequency.setTargetAtTime(60+Math.min(GAME.sfx.densityHighPass,r*9),now,.08);dest=sfxDensityBus;}
 const at=now+(opts.delay||0),out=audioCtx.createGain();if(opts.fadeIn){out.gain.setValueAtTime(0,at);out.gain.linearRampToValueAtTime(level,at+opts.fadeIn);}else out.gain.value=level;out.connect(dest);const src=audioCtx.createBufferSource();src.buffer=buf;
 const size=Math.max(0,Math.min(1,opts.size??.5));if(D.p)src.playbackRate.value=1+(sfxRand()*2-1)*D.p;if(D.size)src.playbackRate.value=1.08-size*.16;
 let head=src;if(D.f){const f=audioCtx.createBiquadFilter();f.type='lowpass';f.frequency.value=6000*(1+(sfxRand()*2-1)*D.f);f.Q.value=.5;src.connect(f);head=f;}head.connect(out);src.loop=!!opts.loop;src.start(at);
 if(D.body){const [f0,f1,len,lv]=D.body,o=audioCtx.createOscillator(),g=audioCtx.createGain(),L=len*(.6+.8*size);o.frequency.setValueAtTime(f0*(1-.3*size),now);o.frequency.exponentialRampToValueAtTime(f1,now+L*.7);
  g.gain.setValueAtTime(.0001,now);g.gain.linearRampToValueAtTime(lv*(.4+.6*size),now+.004);g.gain.exponentialRampToValueAtTime(.0001,now+L);o.connect(g).connect(out);o.start(now);o.stop(now+L);}
 const v={src,out,c:D.c,end:opts.loop?Infinity:at+buf.duration/src.playbackRate.value+.05,done:false};list.push(v);src.onended=()=>sfxRelease(v);return v;
}
function sfxStop(v,fade){if(v&&!v.done)sfxRelease(v,true,fade);}
// Chrono: time slows as any aim starts (in, then a held drone fading in), and snaps back on release (out).
let sfxChronoOn=false,sfxChronoIn=null,sfxChronoHold=null;
function sfxTick(){const on=state==='play'&&chronoActive();if(on===sfxChronoOn)return;sfxChronoOn=on;
 if(on){sfxChronoIn=sfx('chronoIn');sfxChronoHold=sfx('chronoHold',{loop:true,delay:.9,fadeIn:1.2});}
 else{sfxStop(sfxChronoIn,.06);sfxStop(sfxChronoHold,.08);sfxChronoIn=sfxChronoHold=null;sfx('chronoOut');}}
function sfxEffectsVolume(v){if(audioMaster)audioMaster.gain.setTargetAtTime(v*(GAME.sfx.trim??1),audioCtx.currentTime,.03);}
// UI: hover, click and scroll ticks for every button and scroll area, from one delegated listener each.
if(typeof document!=='undefined'&&GAME.sfx.ui!==false){ // the Music Desk turns these off
 let lastHover=null;
 document.addEventListener('pointerover',e=>{const b=e.target.closest?.('button,.skill-node,[role=button]');if(b&&b!==lastHover&&!b.disabled){lastHover=b;sfx(b.classList.contains('card')?'cardHover':'uiHover');}else if(!b)lastHover=null;},true);
 document.addEventListener('click',e=>{const b=e.target.closest?.('button,[role=button]');if(b&&!b.disabled)sfx('uiClick');},true);
 document.addEventListener('wheel',e=>{if(state!=='play'&&e.target.closest?.('.overlay,.panel'))sfx('uiTick');},{capture:true,passive:true});
}
