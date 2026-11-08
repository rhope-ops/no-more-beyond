/* ================= Omniversal items: game values, menus and screens, sound effects =================
   Built from OMNI_DATA (tools/build_tuner.py embeds GAME as catalog.js leaves it, SFX_DEF and the :root theme vars).
   These items are "sparse": their saved params hold only the values that differ from the game's current source, keyed by
   path (GAME.a.b, SFX_DEF.bmr.g, css|file|selector|prop, text|selector|node). tools/sync_tuner.py writes approved ones back. */
const OMNI_GROUPS={game:'Game values',ui:'Menus & screens',sfx:'Sound effects'};
const HEXC=/^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
function leafParam(k,label,v){const t=typeof v;
  if(t==='boolean')return{k,label,type:'bool',def:v};
  if(t==='string')return{k,label,type:HEXC.test(v)?'color':'str',def:v};
  if(t!=='number'||v===null)return null;
  const dec=Number.isInteger(v)?0:Math.min(3,(String(v).split('.')[1]||'').length),step=dec?Math.pow(10,-dec):1,a=Math.abs(v);
  const hi=v===0?1:Math.max(dec?1:10,a*3);return{k,label,type:'num',def:v,min:v<0?-hi:0,max:hi,step}}
function walkLeaves(obj,prefix,label,out,depth){for(const[k,v]of Object.entries(obj)){const p=prefix+'.'+k,l=label?label+'.'+k:k;
  if(v&&typeof v==='object'){if(depth<1&&!Array.isArray(v)&&Object.keys(v).length>3)out.push({type:'head',label:l});walkLeaves(v,p,l,out,depth+1)}
  else{const q=leafParam(p,l,v);if(q)out.push(q)}}return out}
const OMNI_ITEMS=[];
/* Game values: one item per top-level GAME branch (sound has its own group). */
const GAME_ROLES={hud:'HUD ring, notices, phases.',camera:'Camera zoom and follow.',palette:'Game palette (the Visuals palette item is the art-direction view of it).',art:'Drawer tunables (art-style).',
  fx:'Weapon effect tunables.',terrain:'Terrain bakes and reveal.',abilities:'Weapon numbers.',shared:'Shared rules: chrono and more.',probes:'Enemy families.',bosses:'Bosses.',player:'Player.',nevenite:'NVN resource.',drafting:'Drafting rules.',progression:'Levels and EXP.'};
for(const[k,v]of Object.entries(OMNI_DATA.game)){if(k==='version'||k==='sfx')continue;
  const params=v&&typeof v==='object'?walkLeaves(v,'GAME.'+k,'',[],0):[leafParam('GAME.'+k,k,v)].filter(Boolean);if(!params.some(p=>p.k))continue;
  OMNI_ITEMS.push({key:'game-'+k,group:OMNI_GROUPS.game,name:k,kind:'game',sparse:true,params,
    role:(GAME_ROLES[k]||'catalog.js GAME.'+k+'.')+' Changes apply to the live game at once; values read only at load need "Restart game". Approved versions are written into catalog.js.'})}
/* Menus and screens */
OMNI_ITEMS.push({key:'ui-theme',group:OMNI_GROUPS.ui,name:'Theme colours',kind:'theme',sparse:true,screen:'menu',
  role:'Every CSS colour variable the menus and HUD use (:root). Pick a screen above to see it. Approved versions are written into the stylesheet that declares each variable.',
  params:(()=>{const out=[];let f='';for(const t of OMNI_DATA.theme){if(t.file!==f){f=t.file;out.push({type:'head',label:f})}out.push({k:`css|${t.file}|:root|${t.name}`,label:t.name,type:'css',def:t.value})}return out})()});
const SCREENS=[['menu','Main menu','The start screen: title, copy, menu buttons, legend.'],['skills','Skills','Permanent architecture: weapon pyramids and the utility tree.'],['history','History','Recent runs and personal records.'],
  ['settings','Settings','Signal settings.'],['hud','HUD (in a run)','The in-run HUD. The run starts at once; play it to see live states.'],['draft','Draft cards','The adaptation draft (a level-up opens it).'],
  ['pause','Pause','Signal held.'],['end','Results','The end screen after a run.']];
for(const[id,name,role]of SCREENS)OMNI_ITEMS.push({key:'ui-'+id,group:OMNI_GROUPS.ui,name,kind:'screen',sparse:true,screen:id,params:[],
  role:role+' Turn on Inspect, then click any element to edit its colours, type, spacing or text. Approved versions are written into the CSS rule and index.html text they came from.'});
/* Sound effects: the bus (GAME.sfx) and one item per group of SFX_DEF sounds. */
const SFX_PROPS=[['g','Gain',0,1.5,.01],['gap','Retrigger gap s',0,2,.005],['p','Pitch jitter',0,.2,.005],['f','Low-pass jitter',0,.5,.01],['size','Size',0,1,.05]];
const SFX_ITEM_GROUPS=[['Weapons',['bmr','bmrHit','chronoIn','chronoHold','chronoOut','slcRelease','slcBlast','swpFire','swpCounter','namThrow','namPull','namSiphon','namDetonation','drnDeploy','drnLaser','drnSniper','clrCharge','clrRelease','ovrOn','ovrCollapse','dsh']],
  ['Enemies',['telegraph','artilleryWarn','artilleryImpact','spireDoor','spireSpawn','bulwarkHit','bulwarkBreak','conclaveLink','indivisibleEmerge','death','deathElite','deathBoss']],
  ['Interface',['hoverGlass','hoverSheen','hoverCrystal','hoverGlint','cardHover','uiTick','uiClick','purchase','keystone','ready','disabled','alert','pickup','hurt','landing']]];
const SFX_LABEL={bmr:'BMR fire',bmrHit:'BMR hit',chronoIn:'Chrono in',chronoHold:'Chrono hold',chronoOut:'Chrono out',slcRelease:'SLC release',slcBlast:'SLC blast',swpFire:'SWP missiles',swpCounter:'SWP counter',namThrow:'NAM throw',namPull:'NAM pull',namSiphon:'NAM siphon',namDetonation:'NAM detonation',
  drnDeploy:'DRN deploy',drnLaser:'DRN laser',drnSniper:'DRN sniper',clrCharge:'CLR charge',clrRelease:'CLR release',ovrOn:'OVR on',ovrCollapse:'OVR collapse',dsh:'DSH',telegraph:'Threat alert',artilleryWarn:'Artillery warning',artilleryImpact:'Artillery impact',spireDoor:'Needle doors',spireSpawn:'Needle wakes',
  bulwarkHit:'Shield hit',bulwarkBreak:'Shield break',conclaveLink:'Conclave link',indivisibleEmerge:'Indivisible emerges',death:'Death (ordinary)',deathElite:'Death (elite)',deathBoss:'Death (boss)',hoverGlass:'Hover: glass',hoverSheen:'Hover: sheen',hoverCrystal:'Hover: crystal',hoverGlint:'Hover: glint',
  cardHover:'Card hover',uiTick:'Scroll tick',uiClick:'Click',purchase:'Purchase',keystone:'Keystone',ready:'Weapon ready',disabled:'"Disabled" alert',alert:'Danger alert',pickup:'Power-up',hurt:'Player hit',landing:'Landing'};
{const bus=walkLeaves(OMNI_DATA.game.sfx,'GAME.sfx','',[],0).filter(p=>!p.k||!/\.(base|ui)$/.test(p.k)),hv=bus.find(p=>p.k==='GAME.sfx.hover');
  if(hv)Object.assign(hv,{type:'select',opts:Object.keys(OMNI_DATA.sfxdef||{}).filter(k=>/^hover/.test(k)).map(k=>[k,SFX_LABEL[k]||k])});
  OMNI_ITEMS.push({key:'sfx-bus',group:OMNI_GROUPS.sfx,name:'Mix & voices',kind:'sfx',sparse:true,sounds:[],params:bus,
    role:'The SFX bus (GAME.sfx): trim under the player\'s slider, the hover sound, voice caps and per-frame budgets per category, BMR density control. Approved versions are written into catalog.js.'})}
const SFX_KNOWN=new Set();
for(const[g,list]of SFX_ITEM_GROUPS){const ids=list.filter(id=>OMNI_DATA.sfxdef&&OMNI_DATA.sfxdef[id]);ids.forEach(i=>SFX_KNOWN.add(i));const params=[];
  for(const id of ids){const d=OMNI_DATA.sfxdef[id];params.push({type:'head',label:SFX_LABEL[id]||id,play:id});
    for(const[p,l,mn,mx,st]of SFX_PROPS)if(p in d)params.push({k:`SFX_DEF.${id}.${p}`,label:l,type:'num',def:d[p],min:mn,max:Math.max(mx,d[p]),step:st});
    if(Array.isArray(d.body))['Body start Hz','Body end Hz','Body seconds','Body level'].forEach((l,i)=>params.push(Object.assign(leafParam(`SFX_DEF.${id}.body.${i}`,l,d.body[i]),{})))}
  OMNI_ITEMS.push({key:'sfx-'+g.toLowerCase(),group:OMNI_GROUPS.sfx,name:g,kind:'sfx',sparse:true,sounds:ids,params,
    role:'Per-sound gain, retrigger gap and jitter (system-sfx.js SFX_DEF). Press a sound to hear it with the game\'s engine; the pad has stress tests. Approved versions are written into system-sfx.js.'})}
{const rest=Object.keys(OMNI_DATA.sfxdef||{}).filter(k=>!SFX_KNOWN.has(k));if(rest.length){const it=OMNI_ITEMS.find(i=>i.key==='sfx-interface');
  for(const id of rest){const d=OMNI_DATA.sfxdef[id];it.sounds.push(id);it.params.push({type:'head',label:id,play:id});for(const[p,l,mn,mx,st]of SFX_PROPS)if(p in d)it.params.push({k:`SFX_DEF.${id}.${p}`,label:l,type:'num',def:d[p],min:mn,max:Math.max(mx,d[p]),step:st})}}}
for(const it of OMNI_ITEMS){it.base={};for(const p of it.params)if(p.k)it.base[p.k]=p.def;ITEMS.push(it);BYKEY[it.key]=it}
