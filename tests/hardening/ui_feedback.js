// Feedback the player gets when something fails (improvement sweep 2026-12-03):
// the perf snapshot panel still closes on a click outside after a click inside it (NMB-06),
// its copy label says whether the copy worked (NMB-07), and failed sound samples are reported (NMB-08).
const fire=t=>t.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,composed:true}));
const settle=()=>new Promise(r=>setTimeout(r,0));
const panel=()=>document.getElementById('perf-snapshot');
const exec=document.execCommand,fetchBefore=window.fetch,warnBefore=console.warn,warns=[];
const clip=value=>Object.defineProperty(navigator,'clipboard',{configurable:true,value});
return (async()=>{
 const out={};
 try{
  clip({writeText:()=>Promise.reject(Error('denied'))});document.execCommand=()=>false;
  showPerfSnapshot();await settle();check(panel(),'panel missing');
  out.failedLabel=panel().querySelector('.perf-copy').textContent;
  check(out.failedLabel==='SELECT AND COPY BY HAND','failed copy shows '+out.failedLabel);
  fire(panel().querySelector('textarea'));check(panel(),'a click inside closed the panel');
  fire(document.body);check(!panel(),'a click outside after a click inside left the panel open');
  clip({writeText:()=>Promise.resolve()});
  showPerfSnapshot();await settle();
  out.copiedLabel=panel().querySelector('.perf-copy').textContent;
  check(out.copiedLabel==='COPIED TO CLIPBOARD','copy shows '+out.copiedLabel);
  fire(document.body);check(!panel(),'a click outside left the second panel open');
  console.warn=m=>warns.push(String(m));
  window.fetch=u=>String(u).endsWith('samples.json')?Promise.resolve({json:()=>Promise.resolve({one:{file:'one.ogg'},two:{file:'two.ogg'}})}):Promise.reject(Error('offline'));
  audioCtx??=new AudioContext();sfxLoading=null;sfxInit();await sfxLoading;
  out.sampleWarn=warns.find(w=>w.startsWith('[sfx]'))||'';
  check(out.sampleWarn.startsWith('[sfx] 2 of 2 samples failed to load: one (offline)'),'no sample warning: '+out.sampleWarn);
  warns.length=0;window.fetch=()=>Promise.reject(Error('no manifest'));sfxLoading=null;sfxInit();await sfxLoading;
  out.manifestWarn=warns.find(w=>w.startsWith('[sfx]'))||'';
  check(out.manifestWarn==='[sfx] samples.json failed to load: no manifest','no manifest warning: '+out.manifestWarn);
 }finally{
  delete navigator.clipboard;document.execCommand=exec;window.fetch=fetchBefore;console.warn=warnBefore;panel()?.remove();
 }
 return out;
})();
