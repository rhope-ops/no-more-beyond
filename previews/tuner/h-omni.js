/* ================= Omniversal runtime: live game frame, sparse params, inspector, SFX pad, snapshots, boot ================= */
const OMNI={win:null,frame:null,loaded:false,pending:null,applied:{},cssBase:{},textBase:{},missing:new Set(),screen:LS.get('screen')||'hud',inspect:false,sel:null,
  size:LS.get('fsize')||'1600x900',pq:'',navq:'',pchg:false,ctx:null,mode:'working',working:null,snaps:[],notes:{}};
window.OMNI=OMNI;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const pathOf=k=>k.split('.').slice(1);
function setPath(o,p,v){for(let i=0;i<p.length-1;i++){if(o==null)return false;o=o[p[i]]}if(o==null||typeof o!=='object'||!(p[p.length-1] in o))return false;o[p[p.length-1]]=v;return true}
const effVal=(it,k)=>{const v=state.vals[it.key];return v&&k in v?v[k]:it.base[k]};
const usesFrame=it=>it.kind==='game'||it.kind==='theme'||it.kind==='screen';
const gev=s=>{try{return OMNI.win.eval(s)}catch(e){return undefined}};
// GAME is a top-level const in catalog.js: it lives in the frame's script scope, not on its window object.
const gameObj=w=>{try{return w.eval('typeof GAME=="object"?GAME:null')}catch(e){return null}};

/* ---------- applying values: live game frame, and the page's own SFX engine ---------- */
OMNI.onCatalog=win=>{const G=gameObj(win);if(!G)return;for(const it of ITEMS){if(!it.sparse)continue;for(const[k,v]of Object.entries(state.vals[it.key]||{}))if(k.startsWith('GAME.'))setPath(G,pathOf(k),v)}};
function sheetFile(sh){return sh.href?decodeURIComponent(sh.href.split('?')[0].split('/').pop()):'index.html'}
function walkRules(rules,fn,W){for(const r of rules){if(r.cssRules&&!r.selectorText){if(r.media&&W&&!W.matchMedia(r.media.mediaText||'all').matches)continue;walkRules(r.cssRules,fn,W)}else if(r.style)fn(r)}}
function cssKey(k){const a=k.split('|');return{file:a[1],sel:a.slice(2,-1).join('|'),prop:a[a.length-1]}}
function cssRule(file,sel,prop){const doc=OMNI.win&&OMNI.win.document;if(!doc)return null;let hit=null,any=null;
  for(const sh of doc.styleSheets){if(sheetFile(sh)!==file)continue;let rules;try{rules=sh.cssRules}catch(e){continue}walkRules(rules,r=>{if(r.selectorText===sel){any=r;if(r.style.getPropertyValue(prop))hit=r}})}return hit||any}
function applyCss(it,k,val){const{file,sel,prop}=cssKey(k),r=cssRule(file,sel,prop);if(!r){OMNI.missing.add(k);return}OMNI.missing.delete(k);
  if(!(k in OMNI.cssBase))OMNI.cssBase[k]={v:r.style.getPropertyValue(prop).trim(),p:r.style.getPropertyPriority(prop)};const b=OMNI.cssBase[k];if(!(k in it.base))it.base[k]=b.v;
  if(val==null||val===b.v){if(b.v)r.style.setProperty(prop,b.v,b.p);else r.style.removeProperty(prop)}else r.style.setProperty(prop,val,b.p)}
function textNode(k){const a=k.split('|'),idx=+a.pop(),sel=a.slice(1).join('|');let el=null;try{el=OMNI.win.document.querySelector(sel)}catch(e){}const n=el&&el.childNodes[idx];return n&&n.nodeType===3?n:null}
function applyText(k,val){const n=OMNI.win&&textNode(k);if(!n){OMNI.missing.add(k);return}OMNI.missing.delete(k);if(!(k in OMNI.textBase))OMNI.textBase[k]=n.nodeValue;n.nodeValue=val&&val.to!=null?val.to:OMNI.textBase[k]}
function gameSfxDef(){return OMNI.loaded?gev('typeof SFX_DEF==="object"?SFX_DEF:null'):null}
function applyKey(it,k,val){
  if(k.startsWith('GAME.')){const p=pathOf(k);const G=OMNI.loaded&&gameObj(OMNI.win);if(G){if(setPath(G,p,val))OMNI.missing.delete(k);else OMNI.missing.add(k)}
    if(p[0]==='sfx'){setPath(SFXE.GAME,p,val);if(p[1]==='trim'&&OMNI.ctx)try{SFXE.sfxEffectsVolume(.8)}catch(e){}}}
  else if(k.startsWith('SFX_DEF.')){const p=pathOf(k);setPath(SFXE.SFX_DEF,p,val);const d=gameSfxDef();if(d)setPath(d,p,val)}
  else if(!OMNI.loaded)return;else if(k.startsWith('css|'))applyCss(it,k,val);else if(k.startsWith('text|'))applyText(k,val)}
function omniChanged(it){const v=state.vals[it.key]||{},keys=new Set([...Object.keys(v),...(OMNI.applied[it.key]||[])]);
  for(const k of keys)applyKey(it,k,k in v?v[k]:k.startsWith('css|')||k.startsWith('text|')?null:it.base[k]);OMNI.applied[it.key]=new Set(Object.keys(v))}
function omniApplyAll(){for(const it of ITEMS)if(it.sparse)omniChanged(it)}
function applyAllText(){if(!OMNI.loaded)return;for(const it of ITEMS)if(it.kind==='screen'||it.kind==='theme')for(const[k,v]of Object.entries(state.vals[it.key]||{}))if(k.startsWith('text|'))applyText(k,v)}

/* ---------- the live game frame ---------- */
function ensureFrame(){if(OMNI.frame)return;const f=document.createElement('iframe');f.id='gf';f.title='Live game';f.src='game/index.html';f.setAttribute('allow','autoplay');
  f.addEventListener('load',async()=>{OMNI.win=f.contentWindow;OMNI.cssBase={};OMNI.textBase={};OMNI.missing.clear();for(const k in OMNI.applied)OMNI.applied[k]=new Set();
    await wait(250);OMNI.loaded=true;omniApplyAll();if(OMNI.inspect)inspectAttach();$('gf-status').textContent='';const next=OMNI.pending||OMNI.screen;OMNI.pending=null;goScreen(next);renderChecks()});
  $('stage').appendChild(f);OMNI.frame=f;layoutFrame()}
function reloadGame(next){if(!OMNI.frame)return ensureFrame();OMNI.loaded=false;OMNI.pending=next||OMNI.screen;OMNI.sel=null;$('gf-status').textContent='Loading the game…';try{OMNI.frame.contentWindow.location.reload()}catch(e){OMNI.frame.src='game/index.html'}}
function layoutFrame(){const f=OMNI.frame;if(!f)return;const r=$('stage').getBoundingClientRect();if(OMNI.size==='stage'){Object.assign(f.style,{width:'100%',height:'100%',transform:'none',left:'0',top:'0'});return}
  const[w,h]=OMNI.size.split('x').map(Number),s=Math.min(r.width/w,r.height/h);Object.assign(f.style,{width:w+'px',height:h+'px',transform:`scale(${s})`,left:((r.width-w*s)/2)+'px',top:((r.height-h*s)/2)+'px'})}
new ResizeObserver(()=>layoutFrame()).observe($('stage'));
async function goScreen(id){OMNI.screen=id;LS.set('screen',id);$('v-screen').value=id;const tok=OMNI.nav=(OMNI.nav||0)+1;if(!OMNI.loaded){OMNI.pending=id;return}
  const W=OMNI.win,click=i=>{const b=W.document.getElementById(i);if(b)b.click()};
  if(gev('state')!=='menu')return reloadGame(id);
  for(const b of['skills-back','history-back','settings-back']){const e=W.document.getElementById(b);if(e&&e.offsetParent)e.click()}
  if(id==='skills')click('open-skills');else if(id==='history')click('open-history');else if(id==='settings')click('open-settings');
  else if(id!=='menu'){gev('start();drop=0');await wait(700); // drop=0 skips the landing intro so the screen opens at once
    if(tok!==OMNI.nav)return; // a newer screen request took over
    if(id==='pause'||id==='end'){gev('togglePause()');await wait(300);if(id==='end')click('retire')}
    if(id==='draft')gev('xp=Math.max(xp,need);openBank()')}
  setTimeout(applyAllText,400);setTimeout(applyAllText,1500)}

/* ---------- inspector: click an element in the game to tune it ---------- */
const PROPS=['color','background-color','background','border-color','font-size','font-weight','letter-spacing','line-height','opacity','padding','margin','gap','border-radius','text-shadow','box-shadow','width','max-width'];
const BASIC=new Set(['color','background-color','font-size','letter-spacing','opacity','padding','margin']);
function splitSel(s){const out=[];let d=0,cur='';for(const c of s){if(c==='('||c==='[')d++;if(c===')'||c===']')d--;if(c===','&&!d){out.push(cur.trim());cur=''}else cur+=c}if(cur.trim())out.push(cur.trim());return out}
function specificity(sel){const s=sel.replace(/:(not|is|has)\(([^)]*)\)/g,' $2 ').replace(/:where\([^)]*\)/g,''),a=(s.match(/#[\w-]+/g)||[]).length,b=(s.match(/\.[\w-]+|\[[^\]]+\]|:(?!:)[\w-]+/g)||[]).length,
  c=(s.replace(/#[\w-]+|\.[\w-]+|\[[^\]]+\]|::?[\w-]+/g,' ').match(/(^|[\s>+~])[a-z][\w-]*/gi)||[]).length;return a*1e4+b*100+c}
function matchedRules(el){const W=OMNI.win,out=[];let order=0;for(const sh of W.document.styleSheets){let rules;try{rules=sh.cssRules}catch(e){continue}const file=sheetFile(sh);
  walkRules(rules,r=>{order++;if(!r.selectorText)return;let best=-1;for(const part of splitSel(r.selectorText)){try{if(el.matches(part))best=Math.max(best,specificity(part))}catch(e){}}if(best>=0)out.push({r,file,sel:r.selectorText,spec:best,order})},W)}return out}
function winning(el,prop,rules){let w=null;for(const m of rules){const v=m.r.style.getPropertyValue(prop);if(!v)continue;const imp=m.r.style.getPropertyPriority(prop)==='important'?1:0,score=[imp,m.spec,m.order];
  if(!w||score[0]>w.score[0]||(score[0]===w.score[0]&&(score[1]>w.score[1]||(score[1]===w.score[1]&&score[2]>w.score[2]))))w={m,v:v.trim(),score}}
  const inl=el.style.getPropertyValue(prop);if(inl)return{inline:true,v:inl.trim()};return w}
function cssPath(el){const W=OMNI.win,parts=[];while(el&&el.nodeType===1&&el.tagName!=='HTML'&&el.tagName!=='BODY'){if(el.id){parts.unshift('#'+W.CSS.escape(el.id));break}let s=el.tagName.toLowerCase();const p=el.parentElement;
  if(p){const sib=[...p.children].filter(c=>c.tagName===el.tagName);if(sib.length>1)s+=`:nth-of-type(${sib.indexOf(el)+1})`}parts.unshift(s);el=p}return parts.join(' > ')}
let hl=null,hlSel=null;
function hlBox(doc,col){const d=doc.createElement('div');d.style.cssText=`position:fixed;pointer-events:none;z-index:2147483647;outline:1px solid ${col};background:${col}1a;transition:all .05s`;doc.body.appendChild(d);return d}
function place(d,el){const r=el.getBoundingClientRect();Object.assign(d.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px',display:'block'})}
const inspectEv={move(e){if(!hl)hl=hlBox(e.target.ownerDocument,'#41e6ff');if(e.target!==hl)place(hl,e.target)},
  click(e){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();pickElement(e.target)},stop(e){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation()}};
function inspectAttach(){const d=OMNI.win&&OMNI.win.document;if(!d)return;d.addEventListener('mousemove',inspectEv.move,true);d.addEventListener('click',inspectEv.click,true);for(const t of['mousedown','mouseup','pointerdown','pointerup','dblclick','contextmenu'])d.addEventListener(t,inspectEv.stop,true)}
function inspectDetach(){const d=OMNI.win&&OMNI.win.document;if(!d)return;d.removeEventListener('mousemove',inspectEv.move,true);d.removeEventListener('click',inspectEv.click,true);for(const t of['mousedown','mouseup','pointerdown','pointerup','dblclick','contextmenu'])d.removeEventListener(t,inspectEv.stop,true);if(hl){hl.remove();hl=null}}
function setInspect(on){OMNI.inspect=on;$('v-inspect').setAttribute('aria-pressed',on);if(on)inspectAttach();else inspectDetach();$('hint').textContent=on?'Inspect is on: click any element in the game to tune it. The game ignores clicks until you turn Inspect off.':frameHint()}
function pickElement(el){OMNI.sel=el;if(!hlSel||hlSel.ownerDocument!==el.ownerDocument)hlSel=hlBox(el.ownerDocument,'#f4c35a');place(hlSel,el);renderElement();$('s-el').scrollIntoView({block:'nearest'})}
function cssValInput(val,onset){const w=document.createElement('span');w.className='cssv';const t=document.createElement('input');t.type='text';t.value=val||'';t.spellcheck=false;w.appendChild(t);
  const hx=toHex(val);if(hx){const c=document.createElement('input');c.type='color';c.value=hx;c.oninput=()=>{t.value=c.value;onset(c.value)};w.appendChild(c);t.addEventListener('change',()=>{const h=toHex(t.value);if(h)c.value=h})}
  t.addEventListener('change',()=>onset(t.value.trim()));return w}
function renderElement(){const box=$('el-body'),el=OMNI.sel,it=BYKEY[state.cur];if(!el||!el.isConnected){box.innerHTML='<div class="empty">Turn on Inspect above the stage, then click an element in the game.</div>';return}
  const W=OMNI.win,sel=cssPath(el),rules=matchedRules(el),cs=W.getComputedStyle(el),v=state.vals[it.key]||(state.vals[it.key]={});box.innerHTML='';
  const h=document.createElement('div');h.className='elh';h.innerHTML=`<b>${esc(el.tagName.toLowerCase())}${el.id?'#'+esc(el.id):''}${el.classList.length?'.'+esc([...el.classList].join('.')):''}</b><small>${esc(sel)}</small>`;box.appendChild(h);
  const up=document.createElement('button');up.className='b';up.textContent='Select parent';up.onclick=()=>{if(el.parentElement&&el.parentElement.tagName!=='BODY')pickElement(el.parentElement)};h.appendChild(up);
  // text
  [...el.childNodes].forEach((n,i)=>{if(n.nodeType!==3||!n.nodeValue.trim())return;const k=`text|${sel}|${i}`,from=k in OMNI.textBase?OMNI.textBase[k]:n.nodeValue,row=document.createElement('div');row.className='row o txt'+(v[k]&&v[k].to!==from?' changed':'');
    row.innerHTML=`<label>Text</label>`;const t=document.createElement('textarea');t.rows=2;t.value=n.nodeValue;t.oninput=()=>{v[k]={from,to:t.value};row.classList.toggle('changed',t.value!==from);changed(it);buildParams()};row.appendChild(t);box.appendChild(row)});
  // styles
  const sub=document.createElement('div');sub.className='sub';sub.textContent='Styles (the rule that wins)';box.appendChild(sub);
  const target=rules.filter(m=>m.file).sort((a,b)=>b.spec-a.spec||b.order-a.order)[0];
  for(const prop of PROPS){const w=winning(el,prop,rules);if(!w&&!BASIC.has(prop))continue;const row=document.createElement('div');row.className='row o css';
    const src=w&&!w.inline?w.m:target,k=src?`css|${src.file}|${src.sel}|${prop}`:null,cur=k&&k in v?v[k]:w?w.v:'';if(k&&k in v)row.classList.add('changed');
    row.innerHTML=`<label title="${esc(prop)}">${esc(prop)}</label>`;
    if(w&&w.inline){row.innerHTML+=`<span class="note">${esc(w.v)} · set inline by markup or code: not exportable here</span>`;box.appendChild(row);continue}
    if(!k){row.innerHTML+=`<span class="note">no CSS rule matches this element</span>`;box.appendChild(row);continue}
    row.appendChild(cssValInput(cur||'',val=>{if(!(k in it.base)){const r=src.r;it.base[k]=r.style.getPropertyValue(prop).trim()}if(val===''||val===it.base[k])delete v[k];else v[k]=val;changed(it);buildParams();renderElement()}));
    const s=document.createElement('small');s.className='src';s.textContent=(w?'':'adds to ')+src.file+' › '+src.sel+(w?'':' · now '+cs.getPropertyValue(prop));row.appendChild(s);
    const vr=(cur||'').match(/var\((--[\w-]+)/);if(vr){const a=document.createElement('button');a.className='lnk';a.textContent='Theme: '+vr[1];a.onclick=()=>{select('ui-theme');$('pq').value=vr[1];OMNI.pq=vr[1];filterRows()};s.appendChild(a)}
    box.appendChild(row)}}
function toHex(s){if(!s)return null;s=String(s).trim();if(HEXC.test(s)){return s.length===4?'#'+s.slice(1).split('').map(c=>c+c).join(''):s.toLowerCase()}
  const m=s.match(/^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/);if(m)return'#'+[m[1],m[2],m[3]].map(x=>(+x).toString(16).padStart(2,'0')).join('');return null}

/* ---------- params panel for sparse items ---------- */
function omniRow(it,p,v){const id='p-'+it.key+'-'+p.k.replace(/[^\w]/g,'_'),row=document.createElement('div'),val=p.k in v?v[p.k]:p.def;row.className='row o'+(same(val,it.base[p.k])?'':' changed');
  row.dataset.q=(p.label+' '+p.k+' '+(p.desc||'')).toLowerCase();row.dataset.k=p.k;
  const set=x=>{if(same(x,it.base[p.k]))delete v[p.k];else v[p.k]=x;row.classList.toggle('changed',!same(x,it.base[p.k]));changed(it)};
  const lab=`<label for="${id}" title="${esc(p.k)}">${esc(p.label)}</label>`;
  if(p.type==='num'){const lo=Math.min(p.min,val),hi=Math.max(p.max,val);row.innerHTML=lab+`<input type="range" id="${id}" min="${lo}" max="${hi}" step="${p.step}" value="${val}"><input type="number" class="num" step="${p.step}" value="${val}" aria-label="${esc(p.label)} value">`;
    const r=row.querySelector('[type=range]'),n=row.querySelector('.num');r.oninput=()=>{n.value=r.value;set(parseFloat(r.value))};n.onchange=()=>{const x=parseFloat(n.value);if(!isFinite(x))return;if(x>+r.max)r.max=x;if(x<+r.min)r.min=x;r.value=x;set(x)}}
  else if(p.type==='bool'){row.innerHTML=lab+`<input type="checkbox" id="${id}"${val?' checked':''}><span></span>`;row.querySelector('input').onchange=e=>set(e.target.checked)}
  else if(p.type==='select'){row.innerHTML=lab+`<select id="${id}">${p.opts.map(([a,b])=>`<option value="${esc(a)}"${a===val?' selected':''}>${esc(b)}</option>`).join('')}</select><span></span>`;row.querySelector('select').onchange=e=>set(e.target.value)}
  else if(p.type==='color'){row.innerHTML=lab+`<input type="color" id="${id}" value="${toHex(val)||'#000000'}"><input type="text" class="num" value="${esc(val)}">`;const c=row.querySelector('[type=color]'),t=row.querySelector('.num');c.oninput=()=>{t.value=c.value;set(c.value)};t.onchange=()=>{const h=toHex(t.value);if(h)c.value=h;set(t.value.trim())}}
  else if(p.type==='css'){row.innerHTML=lab;row.appendChild(cssValInput(val,x=>set(x===''?it.base[p.k]:x)))}
  else{row.innerHTML=lab+`<input type="text" id="${id}" class="wide" value="${esc(val)}">`;row.querySelector('input').onchange=e=>set(e.target.value)}
  const rs=document.createElement('button');rs.className='rs';rs.title='Back to the game\'s current value: '+String(it.base[p.k]);rs.textContent='↺';rs.onclick=()=>{delete v[p.k];changed(it);buildParams()};row.appendChild(rs);
  if(p.desc){const d=document.createElement('small');d.className='desc'+(p.desc.endsWith('(unclear)')?' unclear':'');d.textContent=p.desc.length>160?p.desc.slice(0,157)+'…':p.desc;d.title=p.desc;row.appendChild(d)}
  else if(it.kind==='game'){const d=document.createElement('small');d.className='desc none';d.textContent='No description yet.';row.appendChild(d)}
  return row}
function buildOmniParams(it,box){const v=state.vals[it.key]||(state.vals[it.key]={}),n=it.params.filter(p=>p.k).length;
  const bar=document.createElement('div');bar.className='pbar';bar.innerHTML=`<input type="search" id="pq" placeholder="${it.kind==='screen'?'Filter overrides':'Filter '+n+' values'}"><label class="lock"><input type="checkbox" id="pchg">Changed only</label>`;box.appendChild(bar);
  $('pq').value=OMNI.pq;$('pchg').checked=OMNI.pchg;$('pq').oninput=()=>{OMNI.pq=$('pq').value;filterRows()};$('pchg').onchange=()=>{OMNI.pchg=$('pchg').checked;filterRows()};
  if(it.kind==='screen'){const keys=Object.keys(v);if(!keys.length){const e=document.createElement('div');e.className='empty';e.textContent='No changes on this screen yet. Turn on Inspect and click an element in the game.';box.appendChild(e)}
    for(const k of keys.sort()){const row=document.createElement('div');row.className='row o changed';row.dataset.q=k.toLowerCase();row.dataset.k=k;
      if(k.startsWith('text|')){row.innerHTML=`<label title="${esc(k)}">Text</label><span class="note">“${esc(v[k].from.trim())}” → “${esc(v[k].to.trim())}”</span>`}
      else{const{file,sel,prop}=cssKey(k);row.innerHTML=`<label title="${esc(file+' › '+sel)}">${esc(prop)}</label>`;row.appendChild(cssValInput(v[k],x=>{if(x===''||x===it.base[k])delete v[k];else v[k]=x;changed(it);buildParams()}));
        const s=document.createElement('small');s.className='src';s.textContent=file+' › '+sel;row.appendChild(s)}
      const rs=document.createElement('button');rs.className='rs';rs.title='Remove this change';rs.textContent='↺';rs.onclick=()=>{delete v[k];changed(it);buildParams();renderElement()};row.appendChild(rs);box.appendChild(row)}
    filterRows();return}
  const frag=document.createDocumentFragment();let head=null;
  for(const p of it.params){if(p.type==='head'){head=document.createElement('div');head.className='sub';head.textContent=p.label;if(p.desc)head.title=p.desc;
      if(p.play){const b=document.createElement('button');b.className='play';b.textContent='▶ Play';b.onclick=()=>playSfx(p.play);head.appendChild(b)}frag.appendChild(head);continue}
    frag.appendChild(omniRow(it,p,v))}
  box.appendChild(frag);collapseHeads(box,it.key);filterRows()}
function filterRows(){const q=(OMNI.pq||'').trim().toLowerCase(),nq=OMNI.navq,box=$('params');let lastHead=null,headShow=false;
  for(const el of box.children){if(el.classList.contains('sub')){if(lastHead)lastHead.hidden=!headShow;lastHead=el;headShow=false;continue}if(!el.dataset.k)continue;
    const show=(!q||el.dataset.q.includes(q))&&(!nq||el.dataset.q.includes(nq)||BYKEY[state.cur].name.toLowerCase().includes(nq))&&(!OMNI.pchg||el.classList.contains('changed'));el.hidden=!show;if(show)headShow=true}
  if(lastHead)lastHead.hidden=!headShow}
/* Every sub-heading in the panel folds the rows under it; folded state is remembered per item. */
function collapseHeads(box,key){let shut={};try{shut=JSON.parse(LS.get('shut')||'{}')}catch(e){}
  const heads=[...box.children].filter(e=>e.classList.contains('sub'));
  const apply=h=>{const on=!!shut[key+'|'+h.dataset.label];h.classList.toggle('shut',on);h.setAttribute('aria-expanded',String(!on));let n=h.nextElementSibling;while(n&&!n.classList.contains('sub')){n.classList.toggle('folded',on);n=n.nextElementSibling}};
  for(const h of heads){if(!h.nextElementSibling||h.nextElementSibling.classList.contains('sub'))continue;h.dataset.label=h.firstChild?h.firstChild.textContent:h.textContent;h.classList.add('fold');h.tabIndex=0;h.setAttribute('role','button');
    const tog=e=>{if(e.target.closest('button'))return;const k=key+'|'+h.dataset.label;shut[k]=!shut[k];if(!shut[k])delete shut[k];LS.set('shut',JSON.stringify(shut));apply(h)};
    h.addEventListener('click',tog);h.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();tog(e)}});apply(h)}}
function omniParamFilter(q){OMNI.navq=q;if(BYKEY[state.cur].sparse)filterRows()}

/* ---------- selection: which stage shows ---------- */
const frameHint=()=>'Live game. Click inside to play (` is the dev pause). Values apply at once; press Restart for values read only at load.';
function ensureCards(){if(OMNI.cards)return;const f=document.createElement('iframe');f.id='cf';f.title='Card Editor';f.src='cards/index.html';$('stage').appendChild(f);OMNI.cards=f}
function omniSelect(it){const fr=usesFrame(it),sx=it.kind==='sfx',cd=it.kind==='cards';document.body.classList.toggle('cards-mode',cd);if(cd)ensureCards();if(OMNI.cards)OMNI.cards.hidden=!cd;$('cv').hidden=!!it.sparse||cd;document.querySelectorAll('.omni-ctl').forEach(e=>e.hidden=!fr);$('c-inspect').hidden=!(it.kind==='screen'||it.kind==='theme');
  if(fr){ensureFrame();OMNI.frame.hidden=false;if(it.screen&&it.screen!==OMNI.screen)goScreen(it.screen);$('hint').textContent=OMNI.inspect?'Inspect is on: click any element in the game to tune it.':frameHint()}else if(OMNI.frame){if(!OMNI.frame.hidden&&OMNI.loaded&&gev('state')==='play')gev('togglePause()');OMNI.frame.hidden=true;if(OMNI.inspect)setInspect(false)} // a hidden run pauses (no sound, no CPU)
  $('s-el').hidden=!(it.kind==='screen'||it.kind==='theme');renderElement();
  $('sfxpad').hidden=!sx;if(sx){buildPad(it);$('hint').textContent='Sounds play with the game\'s own SFX engine and the values in the panel.'}
  $('perf').textContent='';$('note-claude').value=(OMNI.notes[it.key]||{}).note||''}

/* ---------- SFX pad ---------- */
async function ensureSfx(){if(!OMNI.ctx){OMNI.ctx=new AudioContext({sampleRate:44100});SFXE.setCtx(OMNI.ctx);SFXE.sfxInit()}await OMNI.ctx.resume();await SFXE.loading}
async function playSfx(id){await ensureSfx();const size=+$('pad-size').value;
  if(id==='@chrono'){const a=SFXE.sfx('chronoIn'),h=SFXE.sfx('chronoHold',{loop:true,delay:.9,fadeIn:1.2});setTimeout(()=>{SFXE.sfxStop(a,.06);SFXE.sfxStop(h,.08);SFXE.sfx('chronoOut')},3000);return}
  if(id==='@siphon'){let k=0;const iv=setInterval(()=>{SFXE.sfx('namSiphon');if(++k>=6)clearInterval(iv)},350);return}
  if(id==='@rapid12'||id==='@rapid33'){const per=id==='@rapid12'?12:33;let k=0;const iv=setInterval(()=>{SFXE.sfx('bmr');if(k%2)SFXE.sfx('bmrHit');if(++k>=per*2)clearInterval(iv)},1000/per);return}
  if(id==='@deaths'){let k=0;const iv=setInterval(()=>{for(let j=0;j<4;j++)SFXE.sfx('death');if(++k>=15)clearInterval(iv)},66);return}
  SFXE.sfx(id,{size})}
function buildPad(it){const pad=$('pad-grid'),ids=it.key==='sfx-bus'?Object.keys(SFXE.SFX_DEF):it.sounds;
  const tests=it.key==='sfx-weapons'||it.key==='sfx-bus'?[['@rapid12','BMR rapid fire 2 s (12/s)'],['@rapid33','BMR swarm fire 2 s (33/s)'],['@chrono','Chrono: in, hold 3 s, out'],['@siphon','NAM siphon 2 s']]:it.key==='sfx-enemies'?[['@deaths','Mass kill: 60 deaths in 1 s']]:[];
  pad.innerHTML=tests.map(([id,l])=>`<button class="pb test" data-fx="${id}">${esc(l)}</button>`).join('')+ids.map(id=>`<button class="pb" data-fx="${id}"><b>${esc(SFX_LABEL[id]||id)}</b><small>${esc(SFXE.SFX_DEF[id].c)} · gain ${(+SFXE.SFX_DEF[id].g).toFixed(2)}</small></button>`).join('');
  pad.querySelectorAll('[data-fx]').forEach(b=>b.onclick=()=>playSfx(b.dataset.fx))}
setInterval(()=>{if($('sfxpad').hidden)return;const C=SFXE.GAME.sfx.categories;$('pad-voices').innerHTML=Object.entries(C).map(([k,c])=>{const n=(SFXE.sfxVoices[k]||[]).filter(v=>!v.done).length;return`<span class="vm"><i style="width:${Math.min(100,n/c.voices*100)}%"></i><em>${k} ${n}/${c.voices}</em></span>`}).join('')+`<span class="vm"><em>${SFXE.sfxBuffers.size} samples loaded</em></span>`},250);

/* ---------- checks for sparse items ---------- */
const INVARIANTS=[['GAME.shared.chrono.scale','Chrono aiming time scale is 0.5% (the Administrator, Nov 2; design.md §3)'],['GAME.nevenite.manualNAM','NAM needs NVN and is never automated (CLAUDE.md)']];
function parseCol(s){const h=toHex(s);return h?hexRgb(h):null}
function omniChecks(it){const v=norm(it.key,state.vals[it.key]),keys=Object.keys(v),out=[];
  out.push(chk(keys.length?'warn':'pass',keys.length?'Values that differ from the game\'s source (they export when approved)':'Matches the game\'s source',String(keys.length)));
  for(const[k,txt]of INVARIANTS)if(k in v)out.push(chk('fail',txt+'. Changing it needs the Administrator\'s explicit decision',String(v[k])));
  const miss=keys.filter(k=>OMNI.missing.has(k));if(miss.length)out.push(chk('warn','Not found in the running game (code may build it at run time); sync will report these',String(miss.length)));
  if(usesFrame(it)&&!OMNI.loaded)out.push(chk('warn','Live game is still loading','—'));
  const texts=keys.filter(k=>k.startsWith('text|')),lower=texts.filter(k=>v[k].to!==v[k].to.toUpperCase());if(texts.length)out.push(chk(lower.length?'warn':'pass','In-game text is all caps (CLAUDE.md; the opening cinematic and unit suffixes are the only exceptions)',lower.length?lower.length+' not caps':'all caps'));
  const D=hexRgb(LOCKED.danger),reds=keys.filter(k=>{const c=typeof v[k]==='string'&&parseCol(v[k]);return c&&Math.min(dE(c,D),dE(c,D,'protan'),dE(c,D,'deutan'))<30});
  if(it.kind!=='sfx'&&keys.some(k=>typeof v[k]==='string'&&parseCol(v[k])))out.push(chk(reds.length?'warn':'pass','Red is reserved for danger: changed colours vs danger (ΔE < 30 = too close)',reds.length?reds.length+' close to red':'clear'));
  if(it.kind==='sfx'){const loud=Object.entries(SFXE.SFX_DEF).filter(([,d])=>d.g>1.2).map(([k])=>k);out.push(chk(loud.length?'warn':'pass','Gains above 1.2 can clip under the bus limiter',loud.length?loud.join(', '):'none'));
    const tv=Object.values(SFXE.GAME.sfx.categories).reduce((a,c)=>a+c.voices,0);out.push(chk(grade(tv,48,64,false),'Total voice cap across categories (FPS and mix budget; source 40)',String(tv)))}
  return out}

/* ---------- snapshots: whole-tuner versions for A/B comparison ---------- */
function allVals(src){const o={};for(const it of ITEMS){if(it.kind==='combat'||it.kind==='cards')continue;const x=src(it);o[it.key]=norm(it.key,x==null?defaults(it):x)}return o}
const PSEUDO={working:['Working (unsaved edits)',()=>allVals(it=>OMNI.mode==='working'?state.vals[it.key]:(OMNI.working||state.vals)[it.key])],
  source:['Game source (defaults)',()=>allVals(it=>defaults(it))],saved:['Latest saved versions',()=>allVals(it=>state.saved[it.key]&&state.saved[it.key].params)],
  approved:['Approved versions',()=>allVals(it=>state.saved[it.key]&&state.saved[it.key].approvedParams)]};
function snapVals(id){if(PSEUDO[id])return PSEUDO[id][1]();const s=OMNI.snaps.find(x=>x.id===id);return s?allVals(it=>s.vals[it.key]):null}
function snapName(id){return PSEUDO[id]?PSEUDO[id][0]:((OMNI.snaps.find(x=>x.id===id)||{}).name||id)}
function fillSnapSelects(){for(const[sid,def]of[['snap-a','source'],['snap-b','working']]){const s=$(sid),cur=s.value||LS.get(sid)||def;
  s.innerHTML=Object.entries(PSEUDO).map(([k,[l]])=>`<option value="${k}">${esc(l)}</option>`).join('')+(OMNI.snaps.length?'<optgroup label="Snapshots">'+OMNI.snaps.map(x=>`<option value="${x.id}">${esc(x.name)} · ${new Date(x.savedAt).toLocaleDateString()}</option>`).join('')+'</optgroup>':'');
  s.value=[...s.options].some(o=>o.value===cur)?cur:def}}
function loadVals(vals){for(const it of ITEMS){if(it.kind==='combat'||it.kind==='cards')continue;state.vals[it.key]=it.sparse?Object.assign({},vals[it.key]||{}):norm(it.key,vals[it.key])}applyPalette();state.ver++;omniApplyAll();buildParams();refreshNav();renderChecks();renderElement()}
function showAB(which){const id=which==='working'?null:$(which==='A'?'snap-a':'snap-b').value;
  if(which==='working'||id==='working'){if(OMNI.mode!=='working'&&OMNI.working){loadVals(OMNI.working);OMNI.working=null}OMNI.mode='working'}
  else{const vals=snapVals(id);if(!vals)return;if(OMNI.mode==='working')OMNI.working=JSON.parse(JSON.stringify(state.vals));loadVals(vals);OMNI.mode=which}
  for(const[b,m]of[['ab-a','A'],['ab-b','B'],['ab-w','working']])$(b).setAttribute('aria-pressed',OMNI.mode===m);document.body.classList.toggle('viewing',OMNI.mode!=='working');$('btn-save').disabled=OMNI.mode!=='working'||!state.db;
  $('ab-status').textContent=OMNI.mode==='working'?'Showing your working values. Press X to flip A and B.':`Showing ${OMNI.mode}: ${snapName(id)}. Edits here are not kept; press "Working" to go back.`}
function renderDiff(){const a=snapVals($('snap-a').value),b=snapVals($('snap-b').value),box=$('diff-body');LS.set('snap-a',$('snap-a').value);LS.set('snap-b',$('snap-b').value);if(!a||!b){box.innerHTML='';return}
  const rows=[];for(const it of ITEMS){if(it.kind==='combat'||it.kind==='cards')continue;const A=a[it.key]||{},B=b[it.key]||{},keys=new Set([...Object.keys(A),...Object.keys(B)]);
    for(const k of keys){const dv=it.sparse?it.base[k]:undefined,x=k in A?A[k]:dv,y=k in B?B[k]:dv;if(same(x,y))continue;const p=it.params.find(q=>q.k===k);rows.push([it,p?p.label:k,x,y])}}
  const f=x=>x==null?'—':typeof x==='object'?(x.to!=null?x.to:JSON.stringify(x)):typeof x==='number'?String(+x.toFixed(4)):String(x);
  $('diff-n').textContent=rows.length+' different';
  box.innerHTML=rows.length?`<table><thead><tr><th>Item</th><th>Value</th><th>A</th><th>B</th></tr></thead><tbody>${rows.slice(0,400).map(([it,l,x,y])=>`<tr data-key="${it.key}"><td>${esc(it.name)}</td><td>${esc(l)}</td><td>${esc(f(x))}</td><td>${esc(f(y))}</td></tr>`).join('')}</tbody></table>${rows.length>400?'<div class="empty">First 400 shown.</div>':''}`:'<div class="empty">A and B are the same.</div>';
  box.querySelectorAll('tr[data-key]').forEach(tr=>tr.onclick=()=>select(tr.dataset.key))}
async function saveSnap(){if(!state.db)return;const name=$('snap-name').value.trim()||'Snapshot '+new Date().toLocaleString(),id='s'+Date.now(),vals=PSEUDO.working[1]();
  try{await state.db.doc('snapshots/'+id).set({name,savedAt:new Date().toISOString(),vals});$('snap-name').value='';$('ab-status').textContent=`Saved snapshot "${name}" (every item). Pick it as A or B to compare.`}
  catch(e){$('ab-status').textContent='Snapshot failed: '+(e.message||e.code)}}
function omniConnect(db){db.collection('snapshots').onSnapshot(s=>{OMNI.snaps=s.docs.map(d=>Object.assign({id:d.id},d.data())).sort((a,b)=>b.savedAt<a.savedAt?-1:1);fillSnapSelects();renderDiff()},()=>{});
  db.collection('notes').onSnapshot(s=>{for(const d of s.docs)OMNI.notes[d.id]=d.data();const it=BYKEY[state.cur];if(document.activeElement!==$('note-claude'))$('note-claude').value=(OMNI.notes[it.key]||{}).note||''},()=>{});$('btn-snap').disabled=false}
let noteTimer=0;$('note-claude').addEventListener('input',()=>{const key=state.cur,txt=$('note-claude').value;clearTimeout(noteTimer);$('note-saved').textContent='';noteTimer=setTimeout(async()=>{if(!state.db)return;
  try{await state.db.doc('notes/'+key).set({note:txt.slice(0,2000),at:new Date().toISOString()});OMNI.notes[key]={note:txt};$('note-saved').textContent='Saved'}catch(e){$('note-saved').textContent='Not saved'}},800)});

/* ---------- boot ---------- */
buildNav();bindView();$('btn-save').onclick=save;
$('btn-revert').onclick=()=>{const it=BYKEY[state.cur];state.vals[it.key]=norm(it.key,state.saved[it.key]?state.saved[it.key].params:defaults(it));changed(it);buildParams();setStatus(state.saved[it.key]?'Reverted to the last saved version.':'Nothing saved yet; showing defaults.')};
$('btn-default').onclick=()=>{const it=BYKEY[state.cur];state.vals[it.key]=defaults(it);changed(it);buildParams();renderElement();setStatus(it.sparse?'Back to the game\'s source values (not saved).':'Reset to the starting defaults (not saved).')};
$('note').addEventListener('keydown',e=>{if(e.key==='Enter')save()});
$('v-screen').innerHTML=SCREENS.map(([id,n])=>`<option value="${id}">${n}</option>`).join('');$('v-screen').value=OMNI.screen;$('v-screen').onchange=()=>goScreen($('v-screen').value);
$('v-fsize').value=OMNI.size;$('v-fsize').onchange=()=>{OMNI.size=$('v-fsize').value;LS.set('fsize',OMNI.size);layoutFrame()};
/* play bar: Start (new run, or resume), Pause / Resume, Stop (end the run, back to the main menu), Restart (reload with every current value) */
$('pb-start').onclick=()=>{if(!OMNI.loaded)return;const st=gev('state');if(st==='pause')gev('togglePause()');else if(st==='menu'){OMNI.screen='hud';$('v-screen').value='hud';LS.set('screen','hud');gev('start()')}else reloadAndRun()};
$('pb-pause').onclick=()=>{if(!OMNI.loaded)return;const st=gev('state');if(st==='play'||st==='pause')gev('togglePause()')};
$('pb-stop').onclick=()=>{OMNI.screen='menu';reloadGame('menu')};
$('pb-restart').onclick=()=>reloadAndRun();
function reloadAndRun(){OMNI.screen='hud';$('v-screen').value='hud';reloadGame('hud')}
setInterval(()=>{if(!OMNI.frame||OMNI.frame.hidden)return;const st=OMNI.loaded?gev('state'):'loading',t=OMNI.loaded?gev('typeof roundElapsed==="function"?roundElapsed():0'):0,
  lbl={play:'Playing',pause:'Paused',menu:'Main menu',upgrade:'Drafting',end:'Run over',loading:'Loading',settings:'Settings'}[st]||String(st||'');
  $('pb-state').textContent=lbl+(st==='play'||st==='pause'||st==='upgrade'?' · '+Math.floor((t||0)/60)+':'+String(Math.floor((t||0)%60)).padStart(2,'0'):'');
  $('pb-pause').textContent=st==='pause'?'Resume':'Pause';$('pb-pause').disabled=!(st==='play'||st==='pause');$('pb-start').textContent=st==='pause'?'Resume':'Start';$('pb-start').disabled=st==='play'||st==='upgrade'},500);$('v-inspect').onclick=()=>setInspect(!OMNI.inspect);
$('btn-snap').onclick=saveSnap;$('ab-a').onclick=()=>showAB('A');$('ab-b').onclick=()=>showAB('B');$('ab-w').onclick=()=>showAB('working');
$('snap-a').onchange=$('snap-b').onchange=()=>{renderDiff();if(OMNI.mode==='A'||OMNI.mode==='B')showAB(OMNI.mode)};$('diff').addEventListener('toggle',renderDiff);
addEventListener('keydown',e=>{if(e.target.closest&&e.target.closest('input,select,textarea'))return;if(e.key==='x'||e.key==='X'){showAB(OMNI.mode==='A'?'B':'A');e.preventDefault()}
  if(e.key==='Escape'&&OMNI.inspect)setInspect(false)});
fillSnapSelects();
const start=LS.get('cur');select(start&&BYKEY[start]?start:'enemy-shiver');resize();requestAnimationFrame(frame);connect();
