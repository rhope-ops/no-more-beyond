/* ================= state, UI, checks, shared save ================= */
const state={vals:{},saved:{},approved:{},ver:0,cur:'enemy-shiver',db:null,dbReady:false,lastBake:null,lastMach:0};
const view={version:'pick',terrain:'lunar',zoom:1,time:240,count:160,cvd:'',tier:1,nvn:0,shield:0,links:4,camX:0,camY:-900};
const $=id=>document.getElementById(id);
const LS={get(k){try{return localStorage.getItem('nmbt-'+k)}catch(e){return null}},set(k,v){try{localStorage.setItem('nmbt-'+k,v)}catch(e){}}};
for(const it of ITEMS)state.vals[it.key]=defaults(it);
function applyPalette(){PAL=Object.assign({},LOCKED,state.vals.palette)}
applyPalette();
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const isDirty=k=>{const base=state.saved[k]?state.saved[k].params:defaults(BYKEY[k]);return!same(norm(k,state.vals[k]),norm(k,base))};
function norm(k,v){const it=BYKEY[k];if(it.sparse){const o={};for(const x of Object.keys(v||{}).sort()){const y=v[x];if(y==null)continue;if(y&&typeof y==='object'&&'to' in y){if(y.to!==y.from)o[x]=y;continue}if(!(x in it.base)||!same(y,it.base[x]))o[x]=y}return o}
  const d=defaults(it);return Object.fromEntries(Object.keys(d).map(x=>[x,v&&x in v?v[x]:d[x]]))}

/* ---------- nav ---------- */
const SECTION=it=>it.sparse?it.group:'Visuals';
function buildNav(){const nav=$('nav-items');const secs={};for(const it of ITEMS){const s=SECTION(it);(secs[s]=secs[s]||{});(secs[s][it.group]=secs[s][it.group]||[]).push(it)}
  let open={};try{open=JSON.parse(LS.get('open')||'{}')}catch(e){}
  for(const[sec,groups]of Object.entries(secs)){const sd=document.createElement('details');sd.className='sec';sd.open=open[sec]!==false;sd.dataset.sec=sec;
    sd.innerHTML=`<summary>${sec}<em class="st" hidden></em></summary>`;sd.addEventListener('toggle',()=>{open[sec]=sd.open;LS.set('open',JSON.stringify(open))});
    for(const[name,list]of Object.entries(groups)){const gk=sec+'/'+name,gd=document.createElement(name!==sec?'details':'div');gd.className='group';
      if(name!==sec){gd.open=open[gk]!==false;gd.innerHTML=`<summary class="cap">${name}</summary>`;gd.addEventListener('toggle',()=>{open[gk]=gd.open;LS.set('open',JSON.stringify(open))})}
      for(const it of list){if(PICK_OF[it.key])continue;const b=document.createElement('button');b.className='item';b.id='nav-'+it.key;b.dataset.key=it.key;b.dataset.q=(it.name+' '+it.group+' '+it.key+' '+(it.sparse?it.params.filter(p=>p.k).map(p=>p.k+' '+p.label).join(' '):'')).toLowerCase();
        b.innerHTML=`<i class="sw"></i><span>${it.name}</span><em class="st" hidden></em>`;b.onclick=()=>select(VERSION_PAIRS[it.key]&&view.version==='game'?VERSION_PAIRS[it.key]:it.key);gd.appendChild(b)}sd.appendChild(gd)}nav.appendChild(sd)}
  $('nav-q').addEventListener('input',()=>{const q=$('nav-q').value.trim().toLowerCase();for(const b of nav.querySelectorAll('.item'))b.hidden=!!q&&!b.dataset.q.includes(q);
    for(const g of nav.querySelectorAll('.group')){const any=[...g.querySelectorAll('.item')].some(b=>!b.hidden);g.hidden=!any;if(q&&any&&g.tagName==='DETAILS')g.open=true}for(const d of nav.querySelectorAll('details.sec')){const any=[...d.querySelectorAll('.item')].some(b=>!b.hidden);d.hidden=!any;if(q&&any)d.open=true}
    omniParamFilter(q)})}
function refreshNav(){for(const it of ITEMS){const b=$('nav-'+it.key);if(!b)continue;b.setAttribute('aria-current',it.key===state.cur||PICK_OF[state.cur]===it.key?'true':'false');const sw=b.querySelector('.sw'),st=b.querySelector('.st');
  const v=state.vals[it.key];sw.style.color=it.sparse?({game:'#9aa6b3',theme:LOCKED.sys,screen:LOCKED.sys,sfx:LOCKED.amber}[it.kind]):it.kind==='states'?LOCKED.nvn:it.kind==='enemy'?P()[v.role]:it.kind==='fx'||it.kind==='module'?(it.swatch||LOCKED.sys):it.kind==='terrain'?v.high:it.kind==='palette'?P().bone:'#9aa6b3';
  if(it.kind==='combat'){st.hidden=true;continue}const d=isDirty(it.key),ap=state.approved[it.key];st.hidden=!(d||ap);st.className='st'+(d?' dirty':ap?' ap':'');st.textContent=d?'Edited':ap?'v'+ap+' ✓':''}
  for(const sd of document.querySelectorAll('details.sec')){const n=[...sd.querySelectorAll('.item')].filter(b=>isDirty(b.dataset.key)).length,st=sd.querySelector('summary .st');st.hidden=!n;st.className='st dirty';st.textContent=n+' edited'}}

/* ---------- params panel ---------- */
function buildParams(){const it=BYKEY[state.cur],box=$('params');box.innerHTML='';if(it.sparse){$('s-save').hidden=false;buildOmniParams(it,box);return}const v=state.vals[it.key],base=state.saved[it.key]?state.saved[it.key].params:defaults(it);
  if(it.kind==='palette'){const lk=document.createElement('div');lk.className='checks';lk.innerHTML='<div class="sub">Locked by the style rules</div>'+[['sys','Player and friendly'],['danger','Danger: shots, telegraphs'],['nvn','NVN resource and links'],['ovr','OVR']].map(([k,l])=>`<div class="lock"><i style="background:${LOCKED[k]}"></i>${l} <span style="margin-left:auto;font-variant-numeric:tabular-nums">${LOCKED[k]}</span></div>`).join('');box.appendChild(lk)}
  if(it.kind==='combat'){box.innerHTML='<div class="empty">Nothing to tune here. Use the view controls above the stage; every item\'s current values are used.</div>';$('s-save').hidden=true;return}
  $('s-save').hidden=false;
  for(const p of it.params){if(p.type==='head'){const h=document.createElement('div');h.className='sub';h.textContent=p.label;box.appendChild(h);continue}
    const id=`p-${it.key}-${p.k}`,row=document.createElement('div');row.className='row'+(same(v[p.k],base[p.k])?'':' changed');
    if(p.type==='color')row.innerHTML=`<label for="${id}">${p.label}</label><input type="color" id="${id}" value="${v[p.k]}"><output>${v[p.k].slice(1)}</output>`;
    else if(p.type==='select')row.innerHTML=`<label for="${id}">${p.label}</label><select id="${id}">${p.opts.map(([a,b])=>`<option value="${a}"${a===v[p.k]?' selected':''}>${b}</option>`).join('')}</select><output></output>`;
    else row.innerHTML=`<label for="${id}">${p.label}</label><input type="range" id="${id}" min="${p.min}" max="${p.max}" step="${p.step}" value="${v[p.k]}"><output>${fmt(v[p.k],p.step)}</output>`;
    const inp=row.querySelector('input,select'),out=row.querySelector('output'),dflt=p.def;
    const undo=document.createElement('button');undo.type='button';undo.className='undo';undo.title='Reset '+p.label+' to default';undo.setAttribute('aria-label',undo.title);undo.textContent='\u21BA';row.appendChild(undo);
    const sync=()=>{undo.disabled=same(v[p.k],dflt)};
    const show=val=>{if(p.type==='color')out.textContent=val.slice(1);else if(!p.type)out.textContent=fmt(val,p.step);row.classList.toggle('changed',!same(val,base[p.k]));sync()};
    inp.addEventListener('input',()=>{const val=p.type==='color'||p.type==='select'?inp.value:parseFloat(inp.value);v[p.k]=val;show(val);changed(it)});
    undo.addEventListener('click',()=>{v[p.k]=dflt;inp.value=dflt;show(dflt);changed(it)});
    sync();box.appendChild(row)}
  collapseHeads(box,it.key)}
const fmt=(v,s)=>s>=1?String(Math.round(v)):s>=.1?v.toFixed(1):v.toFixed(2);
let checkTimer=0;
function changed(it){if(it.sparse)omniChanged(it);if(it.kind==='palette')applyPalette();if(it.kind==='enemy'||it.kind==='palette'||it.kind==='states')state.ver++;refreshNav();clearTimeout(checkTimer);checkTimer=setTimeout(renderChecks,180)}

/* ---------- style checks ---------- */
const chk=(lvl,text,val)=>`<div class="chk"><b class="${lvl}">${lvl==='pass'?'PASS':lvl==='warn'?'WATCH':'FAIL'}</b><span>${text}</span><em>${val}</em></div>`;
const grade=(v,pass,warn,up=true)=>up?(v>=pass?'pass':v>=warn?'warn':'fail'):(v<=pass?'pass':v<=warn?'warn':'fail');
const TERRS=['lunar','volcanic','earth','venusian'],TNAME={lunar:'Lunar',volcanic:'Volcanic',earth:'Earth-like',venusian:'Venusian'};
function groundOf(k){const p=state.vals['terrain-'+k],b=bakeTerrain(k,p);let m=b.mean.slice(),hi=b.hi.slice();if(p.haze>0){const hz=hexRgb(p.hazeCol),a=p.haze*.7;m=m.map((v,i)=>lerp(v,hz[i],a));hi=hi.map((v,i)=>lerp(v,hz[i],a))}return{m,hi,b,p}}
function renderChecks(){const it=BYKEY[state.cur],el=$('checks'),c=P(),out=[];
  const D=hexRgb(c.danger),bone=hexRgb(c.bone),vio=hexRgb(c.violet),hull=hexRgb(c.obsidian);
  if(it.kind==='palette'){for(const[n,col]of[['Bone',bone],['Violet',vio]]){const w=Math.min(dE(col,D),dE(col,D,'protan'),dE(col,D,'deutan'));out.push(chk(grade(w,45,35),`${n} vs danger, worst of normal / red-weak / green-weak (ΔE)`,w.toFixed(0)))}
    const sy=hexRgb(LOCKED.sys),bv=Math.min(dE(bone,vio),dE(bone,vio,'protan'),dE(bone,vio,'deutan'));out.push(chk(grade(bv,30,20),'Bone vs violet, worst vision (ΔE): role groups must stay apart',bv.toFixed(0)));
    for(const[n,col]of[['Bone',bone],['Violet',vio]]){const w=Math.min(dE(col,sy),dE(col,sy,'protan'),dE(col,sy,'deutan'));out.push(chk(grade(w,40,25),`${n} vs player cyan, worst vision (ΔE)`,w.toFixed(0)))}
    const nv=dE(vio,hexRgb(LOCKED.nvn));out.push(chk(grade(nv,25,12),'Violet rim vs NVN purple (ΔE). Low is known: pickups differ by shape and motion',nv.toFixed(0)));
    for(const k of TERRS){const{m}=groundOf(k);out.push(chk(grade(ratio(hull,m),1.8,1.5),`Hull vs ${TNAME[k]} ground (contrast)`,ratio(hull,m).toFixed(2)+':1'))}}
  if(it.kind==='enemy'){const v=state.vals[it.key],rim=hexRgb(c[v.role]);for(const k of TERRS){const{m,hi}=groundOf(k),rr=ratio(rim,hi),hr=ratio(hull,m);out.push(chk(rr>=4.5&&hr>=1.8?'pass':rr>=3&&hr>=1.5?'warn':'fail',`${TNAME[k]}: rim vs bright ground · hull vs ground`,`${rr.toFixed(1)} · ${hr.toFixed(1)}`))}
    const w=Math.min(...TERRS.map(k=>ratio(rim,groundOf(k).hi)));out.push(chk(grade(v.rim*1.5,1.25,1),'Rim line at close zoom (px; style §4 asks 1.5)',(v.rim*1.5).toFixed(2)));
    out.push(chk('pass','Sensors use the danger colour (locked)','—'));if(it.fam==='hierarch')out.push(chk(grade(v.linkAlpha,.35,.2),'Links readable enough to aim NAM at',v.linkAlpha.toFixed(2)))}
  if(it.kind==='fx'||it.kind==='module'){const v=state.vals[it.key],sy=hexRgb(LOCKED.sys),w=Math.min(dE(sy,D),dE(sy,D,'protan'),dE(sy,D,'deutan'));out.push(chk(grade(w,45,35),'Friendly cyan vs danger, worst vision (ΔE)',w.toFixed(0)));
    if(it.fx==='drn'){const lc=hexRgb(mixHex(LOCKED.sys,LOCKED.nvn,v.linkHue)),wv=Math.min(dE(lc,vio),dE(lc,vio,'protan'),dE(lc,vio,'deutan'));out.push(chk(grade(wv,30,18),'Barrier link vs violet enemy rim, worst vision (ΔE)',wv.toFixed(0)));const wd=Math.min(dE(lc,D),dE(lc,D,'protan'),dE(lc,D,'deutan'));out.push(chk(grade(wd,45,35),'Barrier link vs danger (ΔE)',wd.toFixed(0)))}
    const add={chrono:2,bmr:v.glow*20,clr:v.glow*10,swp:v.glow*v.missiles,drn:v.glow*v.drones*2,nam:v.glow*6,ovr:3,slc:v.glow*3,dsh:0,swpm:v.glow*Math.min(120,state.vals['fx-swp'].missiles)}[it.fx]||0;if(it.fx==='swpm'){out.push(chk(grade(v.len,8,6),'Body length at 1× zoom (px; readable silhouette)',v.len.toFixed(1)));out.push(chk('pass','Pre-baked stamps: 2 drawImage per missile, no per-frame paths','2'));const hb=hexRgb('#c9d6de');out.push(chk(grade(dE(hb,D),45,35),'Hull vs danger (never reads as red)',dE(hb,D).toFixed(0)))}if(it.fx==='chrono')out.push(chk(grade(v.desat,.6,.8,false),'World stays readable while aiming (desaturation)',v.desat.toFixed(2)));out.push(chk(grade(add,24,48,false),'Additive glow stamps per frame (rough budget)',Math.round(add)));
    if(it.fx==='ovr')out.push(chk('warn','Canvas approximation. The game uses one WebGL pass (art-style §9a); match the feel, not the pixels','—'))}
  if(it.kind==='terrain'){const{m,hi,b,p}=groundOf(it.biome),Lm=Lstar(m);out.push(chk(grade(ratio(hull,m),1.8,1.5),'Enemy hull vs ground (contrast; lunar baseline 2.1)',ratio(hull,m).toFixed(2)+':1'));
    out.push(chk(grade(ratio(bone,hi),4.5,3),'Bone rim vs bright ground (90th percentile)',ratio(bone,hi).toFixed(1)+':1'));out.push(chk(grade(ratio(vio,hi),4.5,3),'Violet rim vs bright ground (approved lunar: 3.0)',ratio(vio,hi).toFixed(1)+':1'));
    for(const[kind,n]of[['','normal'],['protan','red-weak'],['deutan','green-weak']]){const e=dE(D,m,kind);out.push(chk(grade(e,45,35),`Danger vs ground, ${n} (ΔE)`,e.toFixed(0)))}
    out.push(chk(grade(Lm,22,16)==='pass'&&Lm<=42?'pass':Lm>48||Lm<16?'fail':'warn','Ground lightness L* (target 24–40)',Lm.toFixed(0)));
    const mc=b.machHi.map((x,i)=>lerp(m[i],x,p.machMax)),ml=Lstar(mc),mb=Math.min(dE(mc,bone),dE(mc,vio));out.push(chk(grade(ml,55,62,false),'Machinery at full reveal: brightest L* (rims are 85+)',ml.toFixed(0)));out.push(chk(grade(mb,30,20),'Machinery vs enemy rims (ΔE): never read as an enemy',mb.toFixed(0)));
    if(it.biome==='volcanic'){const E=hexRgb(p.ember),ec=m.map((x,i)=>clamp(x*.15+12+E[i]*p.emberGlow,0,255)),el=Lstar(ec),ed=Math.min(dE(ec,D),dE(ec,D,'protan'),dE(ec,D,'deutan'));out.push(chk(grade(el,30,38,false),'Brightest ember L* (danger is 62): stays dim',el.toFixed(0)));out.push(chk(grade(ed,40,30),'Brightest ember vs danger, worst vision (ΔE)',ed.toFixed(0)))}
    out.push(chk(grade(b.ms,600,1200,false),'Load-time bake: 6 detail hexes, regions, whole-arena landmarks',Math.round(b.ms)+' ms'));out.push(chk('pass','Repetition: detail variants never touch a twin (3-colour hex grid × 2 × 12 orientations); landmarks placed once',b.lm.length+' landmarks'));out.push(chk(grade(b.chunks.size*.5+8.4+3.4,24,32,false),'Terrain memory now (MB): detail + regions + chunks',(b.chunks.size*.5+8.4+3.4).toFixed(1)))}
  if(it.kind==='states'){const v=state.vals[it.key],nv=hexRgb(LOCKED.nvn),wv=Math.min(dE(nv,vio),dE(nv,vio,'protan'),dE(nv,vio,'deutan'));out.push(chk(grade(v.s3,1.3,1.15),'Prime is visibly bigger than Standard (scale)','×'+v.s3.toFixed(2)));out.push(chk(v.s3<=1.6?'pass':'warn','Prime stays under 1.6× so swarms keep their spacing','×'+v.s3.toFixed(2)));
    out.push(chk(grade(.24*(1+v.flareLen*3)/2.5,.2,.3,false),'Tier 3 sensor slit vs body height (red stays a small detail)',Math.round(.24*(1+v.flareLen*3)/2.5*100)+'%'));out.push(chk('warn','NVN purple vs violet rim, worst vision (ΔE). NVN only ever appears as light, motes and shells, never as an edge',wv.toFixed(0)));
    const sc=hexRgb(v.shieldCol),sy2=hexRgb(LOCKED.sys),ws=Math.min(dE(sc,sy2),dE(sc,sy2,'protan'),dE(sc,sy2,'deutan')),wvv=Math.min(dE(sc,vio),dE(sc,vio,'protan'),dE(sc,vio,'deutan')),wd=Math.min(dE(sc,D),dE(sc,D,'protan'),dE(sc,D,'deutan'));out.push(chk(grade(ws,30,20),'Shield blue vs player cyan, worst vision (ΔE)',ws.toFixed(0)));out.push(chk(grade(wvv,25,15),'Shield blue vs violet rim, worst vision (ΔE)',wvv.toFixed(0)));out.push(chk(grade(wd,45,35),'Shield blue vs danger (ΔE)',wd.toFixed(0)));
    out.push(chk(grade(v.hgBase,.25,.12),'Hierarch halo readable with no links',v.hgBase.toFixed(2)));out.push(chk(grade(v.hgBase+v.hgPer*12,1,1.3,false),'Halo at 12 links (1.0 = full strength)',(v.hgBase+v.hgPer*12).toFixed(2)));out.push(chk('pass','Rings, glows and NVN draw live only for ranks 2+, Hierarchs and units with NVN; bodies stay cached sprites','—'))}
  if(it.kind==='combat'){const{m,hi}=groundOf(view.terrain);out.push(chk(grade(ratio(hull,m),1.8,1.5),`Hull vs ${TNAME[view.terrain]} ground`,ratio(hull,m).toFixed(2)+':1'));out.push(chk(grade(dE(D,m,'protan'),45,35),'Danger vs ground, red-weak (ΔE)',dE(D,m,'protan').toFixed(0)));out.push(chk('pass','Amber/green interception flashes are feedback, not warnings (§6 SWP)','—'))}
  if(it.sparse)out.push(...omniChecks(it));
  el.innerHTML=out.join('')||'<div class="empty">No checks for this item.</div>'}

/* ---------- selection and view controls ---------- */
function select(key){state.cur=key;LS.set('cur',key);const it=BYKEY[key];$('title').textContent=it.name;$('role').textContent=it.role;
  $('c-terrain').hidden=!!PICK_OF[key]||!(it.kind==='enemy'||it.kind==='fx'||it.kind==='combat'||it.kind==='palette'||it.kind==='states');document.querySelectorAll('.st-ctl').forEach(e=>e.hidden=!(it.kind==='enemy'));$('c-zoom').hidden=!!PICK_OF[key]||!(it.kind==='terrain'||it.kind==='fx'||it.kind==='combat');$('c-time').hidden=!(it.kind==='terrain'||it.kind==='combat'||it.kind==='enemy');$('c-count').hidden=it.kind!=='combat';
  if(it.kind==='terrain'&&view.terrain!==it.biome){}
  $('hint').textContent={enemy:'Ranks: Standard · Numeral · Innumeral · Prime. Bottom: true game size at three zooms.',fx:'Loops automatically. Ground is dimmed 25% so effects read.',terrain:'Drag to pan. Zoom out and move run time to see the machinery surface. Map shows the whole arena.',palette:'Palette changes apply to every enemy.',combat:'Everything together. Aggression, NVN and shields rise with run time. Change ground, zoom, run time and crowd size above.',states:'Rows: rank, aggression tier, external NVN and shield, Hierarch links. Values apply to every family.'}[it.kind]||'';
  {const pair=VERSION_PAIRS[key]||PICK_OF[key];$('c-ver').hidden=!pair;if(pair){const isGame=!!PICK_OF[key];view.version=isGame?'game':'pick';document.querySelectorAll('#c-ver button').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.v==='game')===isGame)))}}
  if(PICK_OF[key])$('hint').textContent='Last version: the effect as it is in the game now. Press V to compare with Current.';else if(VERSION_PAIRS[key])$('hint').textContent='Current: the new pick. Press V to compare with the last version.';
  omniSelect(it);buildParams();refreshNav();renderChecks();loadHistory()}
function swapVersion(v){const k=state.cur,pick=PICK_OF[k]||k,game=VERSION_PAIRS[pick];if(!game)return;const want=v||(view.version==='game'?'pick':'game');if((want==='game')!==!!PICK_OF[k])select(want==='game'?game:pick)}
function bindView(){document.querySelectorAll('#c-ver button').forEach(b=>b.onclick=()=>swapVersion(b.dataset.v));
  addEventListener('keydown',e=>{if((e.key==='v'||e.key==='V')&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement&&document.activeElement.tagName||''))swapVersion()});
const tsel=$('v-terrain');TERRS.forEach(k=>{const o=document.createElement('option');o.value=k;o.textContent=TNAME[k];tsel.appendChild(o)});
  [['v-tier','tier',1],['v-nvn','nvn',100],['v-shield','shield',100],['v-links','links',1]].forEach(([id,k,sc])=>$(id).value=Math.round(view[k]*sc));
  const saved=LS.get('view');if(saved)try{Object.assign(view,JSON.parse(saved))}catch(e){}
  tsel.value=view.terrain;$('v-tier').value=view.tier;$('v-nvn').value=Math.round(view.nvn*100);$('v-shield').value=Math.round(view.shield*100);$('v-links').value=view.links;$('v-zoom').value=view.zoom;$('v-time').value=view.time;$('v-count').value=view.count;$('v-cvd').value=view.cvd;
  const sync=()=>{view.terrain=tsel.value;view.zoom=+$('v-zoom').value;view.time=+$('v-time').value;view.count=+$('v-count').value;view.cvd=$('v-cvd').value;view.tier=+$('v-tier').value;view.nvn=+$('v-nvn').value/100;view.shield=+$('v-shield').value/100;view.links=+$('v-links').value;$('o-tier').textContent=view.tier;$('o-nvn').textContent=Math.round(view.nvn*100)+'%';$('o-shield').textContent=Math.round(view.shield*100)+'%';$('o-links').textContent=view.links;
    $('o-zoom').textContent=view.zoom.toFixed(2)+'×';$('o-time').textContent=Math.floor(view.time/60)+':'+String(view.time%60).padStart(2,'0');$('o-count').textContent=view.count;
    $('cv').style.filter=view.cvd?`url(#cvd-${view.cvd})`:'none';LS.set('view',JSON.stringify(view));renderChecks()};
  ['v-terrain','v-zoom','v-time','v-count','v-cvd','v-tier','v-nvn','v-shield','v-links'].forEach(id=>$(id).addEventListener('input',sync));sync()}

/* ---------- shared save (db capability) ---------- */
const setStatus=(t,err)=>{const s=$('status');s.textContent=t;s.classList.toggle('err',!!err)};
async function connect(){let db=null;try{db=window.claude&&window.claude.use?await window.claude.use('db'):null}catch(e){db=null}
  if(!db){setStatus('Shared save is unavailable in this view. You can still tune; open the artifact on claude.ai while signed in to save.',true);$('btn-save').disabled=true;return}
  state.db=db;omniConnect(db);let first=true;const timer=setTimeout(()=>{if(first)setStatus('Shared save is slow to answer. Tuning still works; try saving in a moment.',true)},10000);
  db.collection('items').onSnapshot(snap=>{clearTimeout(timer);for(const d of snap.docs){const x=d.data();if(!x||!BYKEY[d.id])continue;const wasDirty=isDirty(d.id);state.saved[d.id]=x;state.approved[d.id]=x.approved||0;
      if(first||!wasDirty){state.vals[d.id]=norm(d.id,x.params)}}
    if(first){applyPalette();state.ver++;const n=snap.size;setStatus(n?`Loaded ${n} saved item${n>1?'s':''}.`:'Connected. Nothing saved yet: these are the defaults.');first=false;state.dbReady=true;buildParams();renderChecks();loadHistory()}omniApplyAll();refreshNav()},
    e=>{clearTimeout(timer);setStatus('Could not read saved items: '+(e.message||e.code),true)})}
let histKey=null;
async function loadHistory(){const it=BYKEY[state.cur],h=$('hist');if(it.kind==='combat'||it.kind==='cards')return;if(!state.db){h.innerHTML='<div class="empty">History appears here once the shared save connects.</div>';return}
  histKey=it.key;try{const snap=await state.db.collection('items/'+it.key+'/versions').orderBy('n','desc').limit(30).get();if(histKey!==it.key)return;
    if(snap.empty){h.innerHTML='<div class="empty">No saved versions yet. Save one to start the history; mark one Approved for Claude to port into the game.</div>';return}
    const ap=state.approved[it.key];h.innerHTML='';for(const d of snap.docs){const x=d.data(),row=document.createElement('div');row.className='hv'+(x.n===ap?' ap':'');
      row.innerHTML=`<span class="n">v${x.n}</span><span class="t">${esc(x.note||'No note')}<small>${new Date(x.savedAt).toLocaleString()}${x.n===ap?' · Approved':''}</small></span><span class="a"><button data-a="load">Load</button>${x.n===ap?'':'<button data-a="ap">Approve</button>'}</span>`;
      row.querySelector('[data-a=load]').onclick=()=>{state.vals[it.key]=norm(it.key,x.params);changed(it);buildParams();setStatus(`Loaded v${x.n} into the sliders (not saved).`)};
      const apb=row.querySelector('[data-a=ap]');if(apb)apb.onclick=()=>approve(it.key,x);h.appendChild(row)}}
  catch(e){h.innerHTML=`<div class="empty">Could not load history: ${esc(e.message||e.code)}</div>`}}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let saving=false;
async function save(){const it=BYKEY[state.cur];if(!state.db||saving||it.kind==='combat')return;saving=true;$('btn-save').disabled=true;
  const cur=state.saved[it.key],n=((cur&&cur.version)||0)+1,note=$('note').value.trim(),params=norm(it.key,state.vals[it.key]),now=new Date().toISOString();
  try{await state.db.doc(`items/${it.key}/versions/v${String(n).padStart(4,'0')}`).set({n,params,note,savedAt:now,kind:it.kind});
    await state.db.doc('items/'+it.key).set({key:it.key,kind:it.kind,name:it.name,params,version:n,note,updatedAt:now,approved:(cur&&cur.approved)||0,approvedParams:(cur&&cur.approvedParams)||null});
    state.saved[it.key]=Object.assign({},cur,{params,version:n,note});$('note').value='';setStatus(`Saved ${it.name} as v${n}.`);buildParams();refreshNav();loadHistory()}
  catch(e){setStatus('Save failed: '+(e.message||e.code)+'. Your sliders are unchanged; try again.',true)}finally{saving=false;$('btn-save').disabled=false}}
async function approve(key,x){try{await state.db.doc('items/'+key).update({approved:x.n,approvedParams:x.params,approvedAt:new Date().toISOString()});state.approved[key]=x.n;setStatus(`${BYKEY[key].name} v${x.n} marked Approved. Claude ports approved versions into the game on "sync tuner".`);refreshNav();loadHistory()}
  catch(e){setStatus('Approve failed: '+(e.message||e.code),true)}}

/* ---------- loop ---------- */
const cv=$('cv'),g=cv.getContext('2d');let W=0,Hh=0,dpr=1,last=performance.now(),acc=0,frames=0;
function resize(){const r=cv.getBoundingClientRect();dpr=Math.min(2,window.devicePixelRatio||1);W=Math.max(1,Math.round(r.width));Hh=Math.max(1,Math.round(r.height));cv.width=W*dpr;cv.height=Hh*dpr}
new ResizeObserver(resize).observe($('stage'));
let drag=null;cv.addEventListener('pointerdown',e=>{if(BYKEY[state.cur].kind!=='terrain')return;drag={x:e.clientX,y:e.clientY,cx:view.camX,cy:view.camY};cv.setPointerCapture(e.pointerId)});
cv.addEventListener('pointermove',e=>{if(!drag)return;view.camX=clamp(drag.cx-(e.clientX-drag.x)/view.zoom,-RA-200,RA+200);view.camY=clamp(drag.cy-(e.clientY-drag.y)/view.zoom,-RA-200,RA+200)});
for(const ev of['pointerup','pointercancel'])cv.addEventListener(ev,()=>{if(drag){drag=null;LS.set('view',JSON.stringify(view))}});
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
function frame(now){const dt=Math.min(.05,(now-last)/1000);last=now;const t=window.__T!=null?window.__T:reduced?2.2:now/1000;const it=BYKEY[state.cur],t0=performance.now();
  g.setTransform(dpr,0,0,dpr,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';g.filter='none';
  if(it.sparse||it.kind==='cards'){requestAnimationFrame(frame);return}
  try{if(it.kind==='enemy'||it.kind==='palette')sceneEnemy(g,W,Hh,t,it.kind==='palette'?BYKEY['enemy-shiver']:it);else if(it.kind==='fx')sceneFX(g,W,Hh,t,it);else if(it.kind==='module')sceneModule(g,W,Hh,t,it,state.vals[it.key],dt);else if(it.kind==='states')sceneStates(g,W,Hh,t);else if(it.kind==='terrain'){const r=sceneTerrain(g,W,Hh,t,it);$('perf').dataset.mach=r.mach.toFixed(2)}else sceneCombat(g,W,Hh,t,dt)}
  catch(e){g.setTransform(dpr,0,0,dpr,0,0);g.fillStyle='#000';g.fillRect(0,0,W,Hh);label(g,'Render error: '+e.message,16,30,'#ff8a6a',13);console.error(e)}
  if(it.kind==='palette'){g.setTransform(dpr,0,0,dpr,0,0);paletteRow(g,W,Hh,t)}
  acc+=performance.now()-t0;frames++;if(frames>=20){const ms=acc/frames,ex=it.kind==='terrain'?` · machinery ${Math.round(+$('perf').dataset.mach*100)}%`:'';$('perf').textContent=`draw ${ms.toFixed(1)} ms${ex}`;acc=0;frames=0}
  requestAnimationFrame(frame)}
function paletteRow(g,W,H,t){const n=FAMS.length,y=H*.29,r=Math.min(W/n/6.5,H*.035);g.save();g.beginPath();g.rect(0,0,W,H*.58);g.clip();g.fillStyle='#000';g.fillRect(0,0,W,H*.58);drawGround(g,W,H*.58,view.terrain,state.vals['terrain-'+view.terrain],1.4,view.time,0,0,{edge:false,dim:.35});g.restore();label(g,'Every family with the current palette',16,24,'#c4ced8',12);
  FAMS.forEach((f,i)=>{const x=W*(i+.5)/n,p=enemyVals(f);drawEnemy(g,f,p,1,x,y+Math.sin(t*1.4+i)*r*.08,r,Math.max(1,r*.16),t*.4);label(g,BYKEY['enemy-'+f].name,x,H*.52,'#8d99a6',10,'center')})}

