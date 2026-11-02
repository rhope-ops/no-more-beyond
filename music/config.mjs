// Shared contract: the game and Music Editor consume these same data and rules.
export const MODES=['running','pause','cards','chrono','emergence'];
export const dbToGain=db=>10**(db/20);
function number(v,min,max,name){if(!Number.isFinite(v)||v<min||v>max)throw Error(`Invalid ${name}`)}
export function validateTrack(t,{publishedOnly=false}={}){
 if(t?.schemaVersion!==1||!/^[a-z0-9-]+$/.test(t.id||'')||!t.title||typeof t.revision!=='string')throw Error('Invalid music identity/schema');
 if(!['draft','published'].includes(t.status)||(publishedOnly&&t.status!=='published'))throw Error('Music revision is not published');
 number(t.bpm,40,240,'tempo');number(t.sampleRate,8000,96000,'sample rate');
 if(!Number.isInteger(t.frames)||!Number.isInteger(t.bars)||t.frames<=0||t.bars<=0||Math.abs(t.frames/t.sampleRate-t.bars*240/t.bpm)>.002)throw Error('Invalid loop length');
 if(typeof t.assetBase!=='string'||/^(javascript|data|file|blob):/i.test(t.assetBase))throw Error('Invalid asset base');
 if(!Array.isArray(t.layers)||t.layers.length<1||t.layers.length>12||!Array.isArray(t.sections)||t.sections.length<1||t.sections.length>32)throw Error('Invalid music structure');
 const ids=new Set();for(const l of t.layers){
  if(!/^[a-z][a-z0-9-]*$/.test(l.id)||ids.has(l.id)||!l.label||!l.role||typeof l.enabled!=='boolean')throw Error('Invalid/duplicate layer');ids.add(l.id);
  number(l.gainDb,-60,3,'layer level');number(l.pan,-1,1,'pan');number(l.peak,0,1,'asset peak');
  if(![1,2].includes(l.channels)||(l.channels===2&&l.pan!==0))throw Error('Invalid layer channel layout');
  if(Object.keys(l.rules?.modifiers||{}).length>8)throw Error('Too many modifiers');for(const [name,m] of Object.entries(l.rules?.modifiers||{})){if(!/^[a-z][a-z0-9-]*$/.test(name))throw Error('Invalid modifier name');number(m.defaultInput,0,1,'modifier default');if(!Array.isArray(m.curve)||m.curve.length<2||m.curve.length>32)throw Error('Invalid modifier curve');let previous=-1;for(const point of m.curve){number(point[0],0,1,'modifier input');number(point[1],0,1,'modifier gain');if(point[0]<=previous)throw Error('Unordered modifier curve');previous=point[0];}}if(!l.rules?.modes)throw Error('Missing layer rules');for(const mode of MODES)number(l.rules.modes[mode],0,1,'mode gain');
  for(const [name,max] of [['aggression',1],['progress',3600]]){const c=l.rules[name];if(!Array.isArray(c)||c.length<2||c.length>32)throw Error('Invalid curve');let last=-1;for(const p of c){if(!Array.isArray(p)||p.length!==2)throw Error('Invalid curve point');number(p[0],0,max,'curve input');number(p[1],0,1,'curve gain');if(p[0]<=last)throw Error('Unordered curve');last=p[0];}}
 }
 let end=0;for(const s of t.sections){if(s.startFrame!==end||!Number.isInteger(s.endFrame)||s.endFrame<=end||Object.keys(s.assets||{}).length!==ids.size)throw Error('Section gap/overlap');end=s.endFrame;for(const id of ids){const a=s.assets[id];if(!a||!/^[-a-zA-Z0-9_.]+\.(flac|opus)$/.test(a.file)||a.frames!==s.endFrame-s.startFrame||!Number.isInteger(a.bytes)||a.bytes<128||!/^([a-f0-9]{64})$/.test(a.sha256))throw Error('Invalid section asset');}}
 if(end!==t.frames)throw Error('Incomplete loop');
 if(!t.transition)throw Error('Missing transitions');for(const [k,a,b] of [['fadeInSeconds',.02,20],['fadeOutSeconds',.02,20],['smoothingSeconds',.05,10],['quantizeBeats',0,16],['deadband',0,.5],['holdSeconds',0,20]])number(t.transition[k],a,b,k);
 return t;
}
export function curveAt(c,x){if(x<=c[0][0])return c[0][1];for(let i=1;i<c.length;i++)if(x<=c[i][0]){const [a,b]=[c[i-1],c[i]];return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);}return c.at(-1)[1]}
export function targetsFor(track,{mode='running',aggression=0,simulationSeconds=0,modifiers={}}={},overrides={}){
 if(!MODES.includes(mode))throw Error('Invalid music mode');
 return Object.fromEntries(track.layers.map(l=>{const o=overrides[l.id]||{};let modifierGain=1;for(const [name,rule] of Object.entries(l.rules.modifiers||{})){const value=modifiers[name]??rule.defaultInput;number(value,0,1,'modifier input');modifierGain*=curveAt(rule.curve,value);}return[l.id,(o.enabled??l.enabled)?modifierGain*dbToGain(o.gainDb??l.gainDb)*l.rules.modes[mode]*curveAt(l.rules.aggression,Math.max(0,Math.min(1,aggression??0)))*curveAt(l.rules.progress,Math.max(0,simulationSeconds)):0]}));
}
export function sectionAt(t,seconds){const duration=t.frames/t.sampleRate,frame=Math.floor(((seconds%duration+duration)%duration)*t.sampleRate);return Math.max(0,t.sections.findIndex(s=>frame>=s.startFrame&&frame<s.endFrame))}
export function decodedBytes(t,indices){return [...new Set(indices)].reduce((n,i)=>n+(t.sections[i].endFrame-t.sections[i].startFrame)*t.layers.reduce((n,l)=>n+l.channels,0)*4,0)}
