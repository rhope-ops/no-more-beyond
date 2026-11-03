/* Live tuning panel (developer tool). Shift+T opens it.
   - Lists every number, text and on/off value in GAME by its path (e.g. abilities.block.damage).
   - An edit changes GAME right away and is saved in this browser (localStorage 'nmb-tuning-v1').
   - Values the game reads every time take effect immediately. Values copied once at load take effect after RELOAD.
   - COPY DIFF puts the changes on the clipboard as text to paste into chat.
   Saved values are applied twice: right after catalog.js (before other scripts copy GAME values), and again after the
   install sequence (some installers overwrite GAME values; see tuningApplyLate in the index.html core).
   No per-frame work: the panel is plain DOM and only reacts to input events. */
const TUNING_KEY='nmb-tuning-v1';
let tuningOverrides={},tuningDefaults=new Map(),tuningPanel=null,tuningFilter='',tuningOnlyChanged=false;

function tuningGet(path){let o=GAME;for(const k of path.split('.')){if(o==null)return undefined;o=o[k];}return o;}
function tuningSet(path,value){const keys=path.split('.'),last=keys.pop();let o=GAME;for(const k of keys){if(o==null||typeof o!=='object')return false;o=o[k];}if(o==null||typeof o!=='object'||!(last in o))return false;o[last]=value;return true;}
function tuningLeaves(o=GAME,prefix='',out=[]){
 for(const k of Object.keys(o)){const v=o[k],path=prefix?prefix+'.'+k:k;
  if(v&&typeof v==='object')tuningLeaves(v,path,out);
  else if(typeof v==='number'||typeof v==='string'||typeof v==='boolean')out.push(path);}
 return out;
}
function tuningLoad(){try{const raw=localStorage.getItem(TUNING_KEY);tuningOverrides=raw?JSON.parse(raw).values||{}:{};if('swarmTuning.clrCharge' in tuningOverrides){if(!('paths.baseChargeTime' in tuningOverrides))tuningOverrides['paths.baseChargeTime']=tuningOverrides['swarmTuning.clrCharge'];delete tuningOverrides['swarmTuning.clrCharge'];}if('commandAuras.maximumSources' in tuningOverrides){if(!('enclosure.auraLimit' in tuningOverrides))tuningOverrides['enclosure.auraLimit']=tuningOverrides['commandAuras.maximumSources'];delete tuningOverrides['commandAuras.maximumSources'];}if('abilities.drone.nodes.fireDuration' in tuningOverrides){if(!('abilities.drone.fireDuration' in tuningOverrides))tuningOverrides['abilities.drone.fireDuration']=tuningOverrides['abilities.drone.nodes.fireDuration'];delete tuningOverrides['abilities.drone.nodes.fireDuration'];}}catch{tuningOverrides={};}}
function tuningSave(){try{localStorage.setItem(TUNING_KEY,JSON.stringify({version:GAME.version,values:tuningOverrides}));}catch{}}
// Remember the value a path had before the first override, so the panel can show "default" and reset it.
function tuningRemember(path){if(!tuningDefaults.has(path))tuningDefaults.set(path,tuningGet(path));}
function tuningApply(){for(const path in tuningOverrides){tuningRemember(path);if(!tuningSet(path,tuningOverrides[path]))delete tuningOverrides[path];}}
// Called once from the index.html core after all install*() steps.
function tuningApplyLate(){
 for(const path in tuningOverrides){const now=tuningGet(path);if(now!==tuningOverrides[path])tuningDefaults.set(path,now);} // an installer overwrote it: that is the real default
 tuningApply();
}
function tuningDiffText(){
 const rows=Object.keys(tuningOverrides).sort().map(p=>p+': '+JSON.stringify(tuningDefaults.get(p))+' -> '+JSON.stringify(tuningOverrides[p]));
 return 'NMB TUNING DIFF  v'+GAME.version+'  ('+rows.length+' change'+(rows.length===1?'':'s')+')\n'+(rows.join('\n')||'(no changes)');
}
function tuningParse(input,old){
 if(typeof old==='boolean')return input.checked;
 if(typeof old==='number'){const n=Number(input.value);return input.value.trim()!==''&&Number.isFinite(n)?n:undefined;}
 return input.value;
}
function tuningEdit(path,value){
 tuningRemember(path);const def=tuningDefaults.get(path);
 if(value===def)delete tuningOverrides[path];else tuningOverrides[path]=value;
 tuningSet(path,value);tuningSave();tuningStatus();
}
function tuningStatus(){if(!tuningPanel)return;const n=Object.keys(tuningOverrides).length;tuningPanel.querySelector('.tn-count').textContent=n+' CHANGED';}
const TUNING_ROW_LIMIT=250; // bound the DOM: narrow the search to see more
function tuningRender(){
 if(!tuningPanel)return;const list=tuningPanel.querySelector('.tn-list'),f=tuningFilter.toLowerCase();
 const paths=tuningLeaves().filter(p=>(!f||p.toLowerCase().includes(f))&&(!tuningOnlyChanged||p in tuningOverrides));
 const frag=document.createDocumentFragment();
 for(const path of paths.slice(0,TUNING_ROW_LIMIT)){
  const v=tuningGet(path),row=document.createElement('label'),changed=path in tuningOverrides;row.className='tn-row'+(changed?' tn-changed':'');
  const name=document.createElement('span');name.textContent=path;name.title=changed?'default: '+JSON.stringify(tuningDefaults.get(path)):'';
  const input=document.createElement('input');
  if(typeof v==='boolean'){input.type='checkbox';input.checked=v;}else{input.type=typeof v==='number'?'number':'text';input.step='any';input.value=String(v);}
  input.addEventListener('change',()=>{const nv=tuningParse(input,tuningGet(path));if(nv===undefined){input.value=String(tuningGet(path));return;}tuningEdit(path,nv);row.classList.toggle('tn-changed',path in tuningOverrides);name.title=path in tuningOverrides?'default: '+JSON.stringify(tuningDefaults.get(path)):'';});
  const reset=document.createElement('button');reset.type='button';reset.textContent='↺';reset.title='Reset to default';
  reset.addEventListener('click',e=>{e.preventDefault();if(!(path in tuningOverrides))return;tuningEdit(path,tuningDefaults.get(path));tuningRender();});
  row.append(name,input,reset);frag.append(row);
 }
 list.replaceChildren(frag);
 tuningPanel.querySelector('.tn-more').textContent=paths.length>TUNING_ROW_LIMIT?'SHOWING '+TUNING_ROW_LIMIT+' OF '+paths.length+' · NARROW THE SEARCH':paths.length+' VALUES';
 tuningStatus();
}
function tuningCopy(){const text=tuningDiffText();try{navigator.clipboard?.writeText(text).catch(()=>{});}catch{}const area=tuningPanel.querySelector('.tn-diff');area.value=text;area.classList.remove('hidden');area.select();try{document.execCommand('copy');}catch{}}
function tuningBuild(){
 const box=document.createElement('div');box.id='tuning-panel';
 box.innerHTML='<style>#tuning-panel{position:fixed;right:12px;top:12px;bottom:12px;width:min(460px,94vw);z-index:10001;display:flex;flex-direction:column;gap:6px;padding:10px;background:#06131af5;border:1px solid #3c6b66;color:#cfeee8;font:12px/1.35 ui-monospace,Menlo,Consolas,monospace}'
  +'#tuning-panel .tn-bar{display:flex;gap:6px;flex-wrap:wrap;align-items:center}#tuning-panel input[type=search]{flex:1;min-width:140px}'
  +'#tuning-panel input,#tuning-panel button,#tuning-panel textarea{background:#020a0e;color:#e4fff7;border:1px solid #2b4d4a;font:inherit;padding:3px 5px}#tuning-panel button{cursor:pointer}'
  +'#tuning-panel .tn-list{overflow:auto;flex:1;border-top:1px solid #2b4d4a}#tuning-panel .tn-row{display:grid;grid-template-columns:1fr 110px 26px;gap:6px;align-items:center;padding:2px 0}'
  +'#tuning-panel .tn-row span{overflow-wrap:anywhere}#tuning-panel .tn-changed span{color:#f2c46b}#tuning-panel .tn-diff{height:7em;resize:vertical}#tuning-panel .hidden{display:none}</style>'
  +'<div class="tn-bar"><b>LIVE TUNING</b><span class="tn-count"></span><span style="flex:1"></span><button type="button" class="tn-close">CLOSE · SHIFT+T</button></div>'
  +'<div class="tn-bar"><input type="search" placeholder="SEARCH, E.G. BLOCK.DAMAGE" class="tn-search"><label><input type="checkbox" class="tn-only"> CHANGED ONLY</label></div>'
  +'<div class="tn-bar"><button type="button" class="tn-copy">COPY DIFF</button><button type="button" class="tn-reload">RELOAD (APPLY ALL)</button><button type="button" class="tn-reset">RESET ALL</button></div>'
  +'<div class="tn-more"></div><div class="tn-list"></div><textarea readonly class="tn-diff hidden"></textarea>'
  +'<div>EDITS APPLY NOW WHERE THE GAME READS GAME LIVE; VALUES READ ONCE AT LOAD NEED RELOAD. SAVED IN THIS BROWSER.</div>';
 box.querySelector('.tn-close').onclick=tuningToggle;
 box.querySelector('.tn-search').oninput=e=>{tuningFilter=e.target.value;tuningRender();};
 box.querySelector('.tn-only').onchange=e=>{tuningOnlyChanged=e.target.checked;tuningRender();};
 box.querySelector('.tn-copy').onclick=tuningCopy;
 box.querySelector('.tn-reload').onclick=()=>location.reload();
 box.querySelector('.tn-reset').onclick=()=>{if(!confirm('RESET ALL TUNING CHANGES?'))return;for(const p of Object.keys(tuningOverrides))tuningSet(p,tuningDefaults.get(p));tuningOverrides={};tuningSave();tuningRender();};
 return box;
}
function tuningToggle(){
 if(tuningPanel){tuningPanel.remove();tuningPanel=null;return;}
 if(typeof state!=='undefined'&&state==='play'&&typeof togglePause==='function')togglePause();
 tuningPanel=tuningBuild();document.body.append(tuningPanel);tuningRender();tuningPanel.querySelector('.tn-search').focus();
}
// Registered before the game's own key listeners (this file loads early), so typing in the panel never reaches the game.
addEventListener('keydown',e=>{
 if(tuningPanel&&tuningPanel.contains(e.target)){if(e.code==='Escape')tuningToggle();e.stopImmediatePropagation();return;}
 if(e.shiftKey&&e.code==='KeyT'&&!e.repeat&&!(e.target instanceof HTMLInputElement)){e.preventDefault();e.stopImmediatePropagation();tuningToggle();}
},true);
addEventListener('keyup',e=>{if(tuningPanel&&tuningPanel.contains(e.target))e.stopImmediatePropagation();},true);
tuningLoad();tuningApply();
